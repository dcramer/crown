/**
 * How a good player plays the Night Elms (docs/AI.md, docs/factions/thornwild.md): the ambush in the woods.
 * Whisps resting in the trees near home for aether; an army that waits hidden in a deep wood between the
 * homes and strikes at nightfall; raids from the trees; the Green Warden waking the wood, druids rooting
 * clumps and walling off an advance with thickets; ancients uprooting to meet a rush at home, and the
 * Priestess of the Gloam calling Starfell on a clump with the Warden beside her. The hurt walk to a Moonwell,
 * a Whisp runs in to Detonate among foe casters and summons, druids take bear shape to brawl, and Hippogriffs
 * come once the foe flies.
 */
import { DAY, dayPos } from '../core/Weather';
import { SPELLS, buildingDef, isSeat, unitDef, NEUTRAL, type BuildingKey, type UnitKey } from '../core/defs';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { N, TILE, tc, toTile } from '../world/GameMap';
import { SHADEMELD, treesNear } from '../core/Wild';
import { ELMS } from '../core/Elms';
import { dhypot } from '../core/dmath';
import { count, defineUsage } from '../core/usage';
import { Plan, type Pt } from './People';

/** Aether past this is banked: no Whisps rest in the trees and none crew the Wellsprings (the economy moves them to the veins). */
const AETHER_BANKED = 800;

const USE = {
  nightWaves: defineUsage({ id: 'ai.nightWaves', about: 'pushes a Night Elm AI set out after dark', people: 'wild', after: 12, min: 0.5 }),
  trips: defineUsage({ id: 'ai.moonwellTrips', about: 'hurt soldiers a Night Elm AI walked to a Moonwell', people: 'wild', after: 12, min: 0.15 }),
  priestess: defineUsage({ id: 'ai.priestessRaised', about: 'Priestesses a Night Elm AI raised from its gold reserve', people: 'wild', after: 20, min: 0.25 }),
};

export class WildPlan extends Plan {
  override share = 0.62;
  // (no workshop: the Night Owl comes from the Ancient of Wynd, raised only once the foe flies)
  override tech: [BuildingKey, number][] = [['smith', 1], ['stables', 1], ['barracks', 2], ['tower', 1], ['arcane', 1], ['barracks', 3]];
  private rallyAt: Pt | null = null;
  private rallyT = -1e9;
  private wardenFell = -1e9;
  private pushesSeen = 0;
  /** Hurt soldiers on their way to a Moonwell, and when they went. */
  private trips = new Map<Unit, { t: number; well: Building }>();
  /** A Whisp running in to Detonate, and at whom. */
  private bomber: { w: Unit; at: Unit; since: number } | null = null;
  /** When the Priestess began holding her stars for the Warden (-1: she isn't). */
  private starsHeld = -1;
  /** When an ancient last uprooted to mend (one a minute: a walker that finds no tree roots again). */
  private mendAt = -Infinity;
  /** Night Elms stopped short of a fight to meld into the shade: where they were going, and when they go on. */
  private melding = new Map<Unit, { x: number; z: number; until: number }>();
  /** The Whisp walking behind the army. */
  private escort: Unit | null = null;

  /** A deep patch of wood between home and the enemy: where the army waits, unseen, and falls back to. */
  override rally(hall: Building, enemy: Pt): Pt {
    if (this.g.time - this.rallyT >= 60) {
      this.rallyT = this.g.time;
      const dx = enemy.x - hall.cx,
        dz = enemy.z - hall.cz;
      const d = dhypot(dx, dz) || 1;
      this.rallyAt = this.woodNear(hall.cx + (dx / d) * 22, hall.cz + (dz / d) * 22, 14, hall);
    }
    return this.rallyAt ?? super.rally(hall, enemy);
  }
  /** Waiting in the woods is the plan: hidden, between the foe and home. */
  override holding() {
    return this.rallyAt !== null;
  }

  /**
   * The night belongs to the Night Elms: they go after dark outnumbered, wait for it when it's close,
   * and otherwise strike at their share (from hiding, with roots and woken trees).
   */
  override pushShare() {
    const ph = this.g.phase;
    if (ph === 'night') return this.share * 0.75;
    const p = dayPos(this.g.time);
    const until = DAY.day + DAY.dusk - p;
    return until > 0 && until < 80 ? this.share * 1.6 : this.share;
  }

  /** Uprooted ancients are the plan's own: they defend home and root again. */
  override owns(u: Unit) {
    return u.key === 'ancient';
  }

  override reserve() {
    return (this.wardenDue() ? this.held('warden') : 0) + (this.priestessDue() ? this.held('priestess') : 0);
  }
  /** The Tree of Grudges stands and no Priestess rides: the gold is put by for her. */
  private priestessDue() {
    return this.p.has('castle') && !this.count('priestess');
  }

  // (few dear units, Hauntresses above all: one rolled waits for its gold)
  override waitsForPick = true;

  override mix(b: Building): [UnitKey, number][] {
    if (b.key === 'aviary') return this.foeFlyers() >= 2 ? [['air', 2]] : [];
    return super.mix(b);
  }


  /** The Whisp walking behind the army and the one running in to Detonate stay out of the crews. */
  override errand(u: Unit) {
    return u === this.escort || u === this.bomber?.w;
  }

  override aetherWanted() {
    return !this.banked();
  }

  /** Aether piling up unspent: the Whisps draw it faster than gold can follow it out. */
  private banked() {
    return this.p.oil > AETHER_BANKED;
  }

  private wardenDue() {
    return this.p.has('keep') && !this.count('warden') && this.g.time - this.wardenFell > 240;
  }
  override onDeath(e: Entity) {
    if (e instanceof Unit && e.key === 'warden' && e.team === this.p.team) this.wardenFell = this.g.time;
  }

  override economy() {
    const hall = this.core.hall();
    if (!hall) return;
    this.whispsToTrees(hall);
    this.aviary(hall);
  }

  override think(spells: boolean) {
    const p = this.p,
      g = this.g;
    if (this.wardenDue() && p.gold >= 900 && p.oil >= 100) this.train('warden');
    // a push that sets out after dark goes from the Shademeld line it held at the rally
    if (this.core.pushes > this.pushesSeen) {
      this.pushesSeen = this.core.pushes;
      if (g.phase === 'night') count(g, p.team, USE.nightWaves);
    }
    this.priestess();
    const hall = this.core.hall();
    if (hall) {
      this.uproot(hall);
      this.moonwells(hall);
    }
    this.bears();
    this.shadeLine();
    if (spells) {
      this.spells(hall);
      this.detonate();
    }
  }

  /** The deepest reachable wood tile within `r` tiles of a point (null if there is no wood). */
  woodNear(x: number, z: number, r: number, from: { cx: number; cz: number } | Pt): Pt | null {
    const m = this.g.map;
    const cx = toTile(x),
      cz = toTile(z);
    const fx = 'cx' in from ? from.cx : from.x,
      fz = 'cz' in from ? from.cz : from.z;
    let best: Pt | null = null,
      bs = -1e9;
    for (let dz = -r; dz <= r; dz += 2)
      for (let dx = -r; dx <= r; dx += 2) {
        const tx = cx + dx,
          tz = cz + dz;
        if (!m.hasTree(tx, tz) || !m.woodFree(tx, tz)) continue;
        if (!m.landReachable(toTile(fx), toTile(fz), tx, tz, 1)) continue;
        // deep woods hide a crowd; nearer the aim point is better
        const deep = treesNear(this.g, tx - 1, tz - 1, 3, 1);
        const s = deep * 2 - dhypot(dx, dz) * 0.8;
        if (s > bs) {
          bs = s;
          best = { x: tc(tx), z: tc(tz) };
        }
      }
    return best;
  }

  /** A few Whisps rest in the trees near home for aether (a spare one or two trained for it once the army is going). */
  private whispsToTrees(hall: Building) {
    const p = this.p,
      g = this.g,
      m = g.map;
    // (none while the aether is piling up unspent: those Whisps are better crewing a vein)
    const want = this.banked() ? 0 : Math.min(ELMS.whisp.trees, 2 + Math.floor(g.time / 300));
    const taken = new Set<number>();
    const free: Unit[] = [];
    for (const u of p.units) {
      if (u.dead || !u.isWorker || u.hidden || u === this.escort || u === this.bomber?.w) continue;
      const o = u.order;
      if (o.type === 'move') taken.add(toTile(o.z) * N + toTile(o.x));
      else if (o.type === 'idle' && m.hasTree(toTile(u.pos.x), toTile(u.pos.z))) taken.add(toTile(u.pos.z) * N + toTile(u.pos.x));
      else if (o.type === 'idle' && !u.moving) free.push(u);
    }
    for (const u of free) {
      if (taken.size >= want) break;
      const t = this.treeNear(hall, taken);
      if (t < 0) break;
      taken.add(t);
      u.command({ type: 'move', x: tc(t % N), z: tc(Math.floor(t / N)) });
    }
    if (taken.size < want && !free.length && p.foodUsed < p.foodCap - 1 && this.core.canSpend(unitDef(p.faction, 'worker').cost) && p.units.length > 12) this.train('worker');
  }

  /** The nearest free tree tile within a short walk of the hall (-1: none). */
  private treeNear(hall: Building, taken: Set<number>) {
    const m = this.g.map;
    const cx = toTile(hall.cx),
      cz = toTile(hall.cz);
    for (let r = 3; r <= 13; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx += Math.abs(dz) === r ? 1 : 2 * r) {
          const tx = cx + dx,
            tz = cz + dz;
          if (m.hasTree(tx, tz) && m.woodFree(tx, tz) && !taken.has(tz * N + tx) && m.landReachable(cx, cz, tx, tz, 1)) return tz * N + tx;
        }
    return -1;
  }

  /**
   * The ancients walk when walking pays: a rush at home brings the Ancient of Woes and the Prosecutors out to meet it,
   * an ancient a raid is hitting steps out to fight it, and one left badly hurt with no foe near uproots to eat a tree.
   * Each roots again where it stands once its foes have gone (and its wounds, if it had trees to eat).
   */
  private uproot(hall: Building) {
    const g = this.g,
      p = this.p;
    const near = g.foes(p.team).reduce((n: number, t) => n + this.core.intel.inView(t).filter((s) => !s.u.isWorker && s.u.domain === 'land' && hall.distTo(s.x, s.z) <= 16 * TILE).length, 0);
    const walkers = p.units.filter((u) => !u.dead && u.key === 'ancient');
    if (walkers.length < 2) {
      const idle = (x: Building) => !x.dead && x.built && !x.producing && !isSeat(x.key) && !g.companies.packError(x);
      const b =
        (near >= 4 && p.buildings.find((x) => (x.key === 'barracks' || x.key === 'tower') && idle(x) && x.distTo(hall.cx, hall.cz) < 18 * TILE)) ||
        p.buildings.find((x) => idle(x) && g.time - x.lastHitTime < 3 && this.foes(x.pos, (x.size / 2 + 6) * TILE, p.team) >= 2) ||
        (g.time - this.mendAt > 60 && p.buildings.find((x) => idle(x) && x.hp < x.maxHp * 0.45 && g.time - x.lastHitTime > 10 && treesNear(g, x.tx, x.tz, x.size, 3) > 0 && !this.foes(x.pos, 15 * TILE, p.team)));
      if (b && !g.companies.pack(b) && b.hp < b.maxHp * 0.45 && g.time - b.lastHitTime > 10) this.mendAt = g.time;
    }
    for (const w of walkers) {
      if (w.order.type === 'cast') continue;
      if (w.hp < w.maxHp * 0.5 && w.mana >= g.manaCost(SPELLS.eattree.mana) && this.eat(w, near >= 2 ? 1 : 6)) continue;
      if (near >= 2) {
        if (w.order.type === 'idle') w.command({ type: 'attackMove', x: hall.cx, z: hall.cz });
        continue;
      }
      // (it fights whatever is still beside it: an idle walker takes on foes in reach by itself)
      if (this.foes(w.pos, 8 * TILE, p.team)) continue;
      const key = g.companies.cargo(w);
      if (!key || w.moving) continue;
      const spot = this.core.findSpot(key, w.pos.x, w.pos.z, 2, 10);
      if (spot) g.companies.unpack(w, spot[0], spot[1]);
    }
  }

  /**
   * The Warden keeps by the Priestess while her stars are ready, and when they fall she wakes the wood beside
   * them: the trees hold the clump under the stars.
   */
  private wardenBeside(pr: Unit) {
    const g = this.g;
    const w = this.p.units.find((u) => !u.dead && u.key === 'warden');
    if (!w || w.hidden || w.order.type === 'cast') return;
    const d = w.distTo(pr.pos.x, pr.pos.z);
    if (g.elms.falling(pr)) {
      const trees = treesNear(g, toTile(pr.pos.x) - 3, toTile(pr.pos.z) - 3, 7, 1);
      if (w.mana >= g.manaCost(SPELLS.awaken.mana) && trees >= 2 && d < 8 * TILE) w.command({ type: 'cast', spell: 'awaken', x: pr.pos.x, z: pr.pos.z });
      else if (d > 4 * TILE) w.command({ type: 'attackMove', x: pr.pos.x, z: pr.pos.z });
    } else if (pr.mana >= g.manaCost(SPELLS.starfell.mana) && d > 8 * TILE && !w.target) w.command({ type: 'attackMove', x: pr.pos.x, z: pr.pos.z });
  }

  /**
   * Soldiers badly hurt and out of the fight walk to a Moonwell that has light to give, and so does one of a push
   * near death: a soldier pulled out lives to fight again. At the well it stands to drink, out of the army's
   * orders (it sends idle soldiers off at once); mended, it goes back to the army.
   */
  private moonwells(hall: Building) {
    const g = this.g,
      p = this.p;
    for (const [u, trip] of this.trips) {
      if (u.dead || u.hp >= u.maxHp * 0.9 || g.time - trip.t > 75 || trip.well.dead) {
        this.trips.delete(u);
        if (!u.dead && u.order.type === 'standGround') u.command({ type: 'idle' });
      } else if (u.order.type === 'move' && trip.well.distTo(u.pos.x, u.pos.z) < (ELMS.well.reach + trip.well.size / 2) * TILE) u.command({ type: 'standGround' });
    }
    if (this.trips.size >= 6) return;
    const wells = p.buildings.filter((b) => b.key === 'farm' && b.built && !b.dead && g.elms.wellFill(b) > 0.15 && b.distTo(hall.cx, hall.cz) < 30 * TILE);
    if (!wells.length) return;
    for (const u of p.units) {
      if (this.trips.size >= 6) break;
      if (u.dead || u.hidden || u.isWorker || u.domain !== 'land' || u.key === 'ancient' || u.def.hero || this.trips.has(u)) continue;
      const pulled = this.core.committed(u);
      if (pulled ? u.hp >= u.maxHp * 0.3 || u.order.type === 'move' : u.hp >= u.maxHp * 0.6 || u.target || u.moving || (u.order.type !== 'idle' && u.order.type !== 'attackMove')) continue;
      let best: Building | null = null,
        bd = (pulled ? 60 : 40) * TILE;
      for (const b of wells) {
        const d = b.distTo(u.pos.x, u.pos.z);
        if (d < bd) {
          bd = d;
          best = b;
        }
      }
      if (!best || bd < 3 * TILE) continue;
      u.command({ type: 'move', x: best.cx, z: best.cz + (best.size / 2 + 1.5) * TILE });
      this.trips.set(u, { t: g.time, well: best });
      count(g, p.team, USE.trips);
    }
  }

  /**
   * A Whisp runs in among foe casters, champions or summoned things and Detonates: their aether gone, the summons
   * sent home. Once the foe fields casters, one Whisp walks behind the army to be near when it counts.
   */
  private detonate() {
    const g = this.g,
      p = this.p;
    const b = this.bomber;
    if (b) {
      if (b.w.dead || b.w.hidden || b.at.dead || b.at.hidden || g.time - b.since > 25) {
        this.bomber = null;
        return;
      }
      if (b.w.distTo(b.at.pos.x, b.at.pos.z) <= 1.2 * TILE) {
        b.w.command({ type: 'cast', spell: 'detonate', x: b.w.pos.x, z: b.w.pos.z });
        this.bomber = null;
      } else b.w.command({ type: 'move', x: b.at.pos.x, z: b.at.pos.z });
      return;
    }
    // what a burst there is worth (a Whisp's worth is one): a summoned thing one, aether a sixtieth a point
    const worth = (e: Unit) => (e.dead || e.hidden ? 0 : e.def.lifetime ? 1 : e.mana >= 40 ? e.mana / 60 : 0);
    const r = SPELLS.detonate.radius! * TILE;
    let casters = 0;
    for (const t of g.foes(p.team))
      for (const { u: e } of this.core.intel.unitsOf(t)) {
        // (one out of sight counts by its kind: how much aether it holds now nobody here can tell)
        const fresh = this.core.intel.fresh(e);
        if (fresh ? !worth(e) : !e.def.lifetime && e.maxMana < 40) continue;
        casters++;
        if (!fresh) continue;
        let sum = 0;
        for (const o of g.spatial.query(e.pos.x, e.pos.z, r + 1)) if (o instanceof Unit && o.team === e.team && o.distTo(e.pos.x, e.pos.z) <= r) sum += worth(o);
        if (sum < 1) continue;
        let w: Unit | null = null,
          wd = 30 * TILE;
        for (const u of p.units) {
          if (u.dead || u.hidden || !u.isWorker || (u.order.type !== 'idle' && u !== this.escort)) continue;
          const d = u.distTo(e.pos.x, e.pos.z);
          if (d < wd) {
            wd = d;
            w = u;
          }
        }
        if (!w) continue;
        if (w === this.escort) this.escort = null;
        this.bomber = { w, at: e, since: g.time };
        w.command({ type: 'move', x: e.pos.x, z: e.pos.z });
        return;
      }
    this.escortArmy(casters);
  }

  /** One Whisp follows the soldiers out (a few tiles behind their middle) while the foe fields casters. */
  private escortArmy(casters: number) {
    const p = this.p;
    if (this.escort?.dead) this.escort = null;
    if (!casters || !this.core.pushes) {
      this.escort = null;
      return;
    }
    let n = 0,
      x = 0,
      z = 0;
    for (const u of p.units)
      if (!u.dead && !u.isWorker && u.domain === 'land' && this.core.committed(u)) {
        n++;
        x += u.pos.x;
        z += u.pos.z;
      }
    if (n < 4) return;
    x /= n;
    z /= n;
    const hall = this.core.hall();
    if (!this.escort) {
      // an idle Whisp (one at the trees included), else one out of a crew: late on every hand is at work
      this.escort = p.units.find((u) => !u.dead && !u.hidden && u.isWorker && u.order.type === 'idle' && u !== this.bomber?.w) ?? null;
      if (!this.escort) {
        const crew = p.buildings.find((b) => !b.dead && b.built && b.def.crew && b.inside > 1);
        const w = crew && p.units.find((u) => !u.dead && u.inside === crew);
        if (!w) return;
        w.ejectFrom(crew);
        this.escort = w;
      }
    }
    const e = this.escort;
    // a few tiles back toward home
    const hx = hall ? hall.cx - x : 0,
      hz = hall ? hall.cz - z : 0,
      hd = dhypot(hx, hz) || 1;
    const tx = x + (hx / hd) * 4 * TILE,
      tz = z + (hz / hd) * 4 * TILE;
    if (e.distTo(tx, tz) > 5 * TILE && e.order.type !== 'move') e.command({ type: 'move', x: tx, z: tz });
  }

  /**
   * The Shademeld line: after dark, a Sentinel or Hauntress closing on a foe stops just out of its reach and stands
   * a moment to melt into the shade, so its first shots come out of nowhere; then it goes on where it was going.
   */
  private shadeLine() {
    const g = this.g,
      p = this.p;
    for (const [u, m] of this.melding) {
      if (u.dead || g.time < m.until) continue;
      this.melding.delete(u);
      if (u.order.type === 'standGround' && !u.target) u.command({ type: 'attackMove', x: m.x, z: m.z });
    }
    if (g.phase !== 'night') return;
    for (const u of p.units) {
      if (u.dead || u.hidden || (u.key !== 'ranged' && u.key !== 'cavalry') || u.order.type !== 'attackMove' || u.target || this.melding.has(u) || g.time <= u.revealUntil) continue;
      const foe = g.findTarget(u, (u.def.range + 4) * TILE, false, true);
      if (!foe || foe.distTo(u.pos.x, u.pos.z) <= u.def.range * TILE) continue;
      const o = u.order;
      this.melding.set(u, { x: o.x, z: o.z, until: g.time + SHADEMELD + 1.5 });
      u.command({ type: 'standGround' });
    }
  }

  /** Druids of the Clause take bear shape to brawl once the Tree of Aches stands, and shift back to meld at night when it's quiet. */
  private bears() {
    const g = this.g,
      p = this.p;
    if (!p.has('keep')) return;
    for (const u of p.units) {
      if (u.dead || u.hidden || (u.key !== 'melee' && u.key !== 'bear') || u.order.type === 'cast') continue;
      if (u.key === 'melee') {
        if (u.target && !u.target.dead && u.target.distTo(u.pos.x, u.pos.z) < 5 * TILE) g.elms.shift(u);
        continue;
      }
      // (back to the druid only well after the fight, with no foe near: a bear that changed back mid-fight lost a minute to it)
      if (g.phase !== 'night' || u.order.type !== 'idle' || u.target || g.time - u.lastHitTime < 20 || this.core.committed(u) || this.foes(u.pos, 12 * TILE, p.team) > 0) continue;
      g.elms.shift(u);
    }
  }

  /** The Ancient of Wynd, once the foe has fliers worth an answer: the Hippogriffs (and the Night Owl). */
  private aviary(hall: Building) {
    const p = this.p;
    if (!p.has('castle') || this.foeFlyers() < 3 || p.buildings.some((b) => b.key === 'aviary' && !b.dead) || p.units.some((u) => !u.dead && u.order.type === 'build' && u.order.key === 'aviary')) return;
    if (!this.core.canSpend(buildingDef(p.faction, 'aviary').cost)) return;
    const spot = this.core.findSpot('aviary', hall.cx, hall.cz, 4, 16);
    if (spot) this.core.assignBuilder('aviary', spot);
  }
  /** Foe fliers seen lately (not their scouts). */
  private foeFlyers() {
    let n = 0;
    for (const t of this.g.foes(this.p.team)) for (const { u } of this.core.intel.unitsOf(t)) if (u.domain === 'air' && u.key !== 'scout') n++;
    return n;
  }

  /** Eat a tree beside it, if there is one. */
  private eat(u: Unit, reach = 1) {
    const g = this.g;
    const tx = toTile(u.pos.x),
      tz = toTile(u.pos.z);
    let best = -1,
      bd = Infinity;
    for (let dz = -reach; dz <= reach; dz++)
      for (let dx = -reach; dx <= reach; dx++) {
        const d = Math.abs(dx) + Math.abs(dz);
        if (d < bd && g.map.hasTree(tx + dx, tz + dz)) {
          bd = d;
          best = (tz + dz) * N + tx + dx;
        }
      }
    if (best < 0) return false;
    const x = tc(best % N),
      z = tc(Math.floor(best / N));
    // (a tree a few steps off: walk up to it first)
    if (Math.max(Math.abs(toTile(x) - tx), Math.abs(toTile(z) - tz)) <= 1) u.command({ type: 'cast', spell: 'eattree', x, z });
    else if (!u.moving) u.command({ type: 'move', x, z });
    return true;
  }

  /** The Warden, the druids and the Wild Hunters use what they know. */
  private spells(hall: Building | undefined) {
    const g = this.g,
      p = this.p;
    for (const u of p.units) {
      if (u.dead || u.hidden || u.order.type === 'cast') continue;
      if (u.key === 'warden' && u.mana >= g.manaCost(100)) {
        const foe = g.findTarget(u, 8 * TILE, false, true);
        if (!foe) continue;
        // wake the wood where it is thickest: around her, or around the foe
        const here = treesNear(g, toTile(u.pos.x) - 3, toTile(u.pos.z) - 3, 7, 1);
        const there = treesNear(g, toTile(foe.pos.x) - 3, toTile(foe.pos.z) - 3, 7, 1);
        if (Math.max(here, there) < 2) continue;
        const at = there > here && foe.distTo(u.pos.x, u.pos.z) < 7 * TILE ? foe.pos : u.pos;
        u.command({ type: 'cast', spell: 'awaken', x: at.x, z: at.z });
      } else if (u.key === 'caster' || (u.key === 'cavalry' && u.maxMana)) {
        if (u.key === 'caster' && p.researched.has('spell3') && u.mana >= g.manaCost(110)) {
          // mend a hurt knot of our own
          const hurt = p.units.find((a) => !a.dead && !a.hidden && a.domain === 'land' && a.hp < a.maxHp * 0.6 && dhypot(a.pos.x - u.pos.x, a.pos.z - u.pos.z) < 12 && this.allies(a.pos, 2.4 * TILE) >= 3);
          if (hurt) {
            u.command({ type: 'cast', spell: 'wildgrowth', x: hurt.pos.x, z: hurt.pos.z });
            continue;
          }
        }
        if (u.key === 'caster' && hall && p.researched.has('spell2') && u.mana >= g.manaCost(80) && this.thicketHome(u, hall)) continue;
        if (u.mana < g.manaCost(70)) continue;
        const foe = g.findTarget(u, 8 * TILE, false, true);
        if (foe instanceof Unit && (this.foes(foe.pos, 1.8 * TILE, u.team) >= 3 || foe.key === 'cavalry' || foe.key === 'siege')) u.command({ type: 'cast', spell: 'entangle', x: foe.pos.x, z: foe.pos.z });
      }
    }
  }

  /** An enemy column closing on the hall: grow a thicket across its way. */
  private thicketHome(u: Unit, hall: Building) {
    const g = this.g;
    const near = g.foes(this.p.team).flatMap((t) => this.core.intel.inView(t)).filter((s) => !s.u.isWorker && s.u.domain === 'land' && hall.distTo(s.x, s.z) < 45);
    if (near.length < 5) return false;
    const cx = near.reduce((a, s) => a + s.x, 0) / near.length,
      cz = near.reduce((a, s) => a + s.z, 0) / near.length;

    const dx = hall.cx - cx,
      dz = hall.cz - cz,
      d = dhypot(dx, dz) || 1;
    if (d < 12) return false;
    const x = cx + (dx / d) * 7,
      z = cz + (dz / d) * 7;
    if (dhypot(x - u.pos.x, z - u.pos.z) > 9 * TILE || toTile(x) < 1 || toTile(z) < 1 || toTile(x) >= N - 1 || toTile(z) >= N - 1) return false;
    u.command({ type: 'cast', spell: 'thicket', x, z });
    return true;
  }

  private allies(at: Pt, r: number) {
    return this.g.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && this.g.allied(e.team, this.p.team) && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
  private foes(at: Pt, r: number, team: number) {
    return this.g.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && !this.g.allied(e.team, team) && e.team !== NEUTRAL && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
  /** The Priestess of the Gloam, called at the Tree of Grudges, brings the stars down on a clump; hurt Gaunts eat a tree. */
  private priestess() {
    const p = this.p,
      g = this.g;
    const pr = p.units.find((u) => !u.dead && u.key === 'priestess');
    if (!pr) {
      const c = unitDef(p.faction, 'priestess').cost;
      if (this.priestessDue() && p.gold >= c.gold && p.oil >= c.oil && this.train('priestess')) count(g, p.team, USE.priestess);
    } else if (!pr.hidden && pr.mana >= g.manaCost(SPELLS.starfell.mana) && pr.order.type !== 'cast' && !g.elms.falling(pr)) {
      const r = SPELLS.starfell.radius! * TILE;
      const foes = g.foes(pr.team).reduce((n: number, t) => n + this.core.intel.inView(t).filter((s) => !s.u.isWorker && s.u.domain === 'land' && dhypot(s.x - pr.pos.x, s.z - pr.pos.z) <= r - TILE).length, 0);

      // (the Warden a short walk off: the stars wait a few seconds for her, so her oaks can hold the clump under them)
      const w = p.units.find((u) => !u.dead && !u.hidden && u.key === 'warden');
      const d = w ? w.distTo(pr.pos.x, pr.pos.z) : Infinity;
      // (she shoots from five tiles back, so six foes inside her stars seldom happens: five will do, three once her aether is full)
      const worth = foes >= 5 || (foes >= 3 && pr.mana >= pr.maxMana - 1);
      const wait = worth && w && d > 9 * TILE && d < 24 * TILE && pr.hp > pr.maxHp * 0.5 && (this.starsHeld < 0 || g.time - this.starsHeld < 6);
      if (wait) {
        if (this.starsHeld < 0) this.starsHeld = g.time;
        if (w.order.type !== 'move') w.command({ type: 'move', x: pr.pos.x, z: pr.pos.z });
      } else if (worth) pr.command({ type: 'cast', spell: 'starfell', x: pr.pos.x, z: pr.pos.z });
      if (!wait) this.starsHeld = -1;
    }
    if (pr) this.wardenBeside(pr);
    for (const u of p.units) {
      if (u.dead || u.key !== 'siege' || u.hp >= u.maxHp * 0.5 || u.mana < g.manaCost(SPELLS.eattree.mana) || u.order.type === 'cast') continue;
      const tx = Math.floor(u.pos.x / TILE),
        tz = Math.floor(u.pos.z / TILE);
      let tree: [number, number] | null = null;
      for (let dz = -1; dz <= 1 && !tree; dz++) for (let dx = -1; dx <= 1 && !tree; dx++) if (g.map.hasTree(tx + dx, tz + dz)) tree = [tx + dx, tz + dz];
      if (tree) u.command({ type: 'cast', spell: 'eattree', x: (tree[0] + 0.5) * TILE, z: (tree[1] + 0.5) * TILE });
    }
  }
}
