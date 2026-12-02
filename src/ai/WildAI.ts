/**
 * How a good player plays the Night Elms (docs/AI.md, docs/factions/thornwild.md): the ambush in the woods.
 * Whisps resting in the trees near home for aether; an army that waits hidden in a deep wood between the
 * homes and strikes at nightfall; raids from the trees; the Green Warden waking the wood, druids rooting
 * clumps and walling off an advance with thickets; ancients uprooting to meet a rush at home, and the
 * Priestess of the Gloam calling Starfell on a clump.
 */
import { DAY, dayPos } from '../core/Weather';
import { SPELLS, unitDef, type BuildingKey, NEUTRAL } from '../core/defs';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { N, TILE, tc, toTile } from '../world/GameMap';
import { treesNear } from '../core/Wild';
import { ELMS } from '../core/Elms';
import { dhypot } from '../core/dmath';
import { Plan, type Pt } from './People';

export class WildPlan extends Plan {
  override share = 0.62;
  private rallyAt: Pt | null = null;
  private rallyT = -1e9;
  private wardenFell = -1e9;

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
    return this.wardenDue() ? 900 : 0;
  }
  private wardenDue() {
    return this.p.has('keep') && !this.count('warden') && this.g.time - this.wardenFell > 240;
  }
  override onDeath(e: Entity) {
    if (e instanceof Unit && e.key === 'warden' && e.team === this.p.team) this.wardenFell = this.g.time;
  }

  override economy() {
    const hall = this.core.hall();
    if (hall) this.whispsToTrees(hall);
  }

  override think(spells: boolean) {
    const p = this.p;
    if (this.wardenDue() && p.gold >= 900 && p.oil >= 100) this.train('warden');
    this.priestess();
    const hall = this.core.hall();
    if (hall) this.uproot(hall);
    if (spells) this.spells(hall);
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
    const want = Math.min(ELMS.whisp.trees, 2 + Math.floor(g.time / 300));
    const taken = new Set<number>();
    const free: Unit[] = [];
    for (const u of p.units) {
      if (u.dead || !u.isWorker || u.hidden) continue;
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
   * A rush at home: the Ancient of Wars and the Prosecutors near the seat uproot to meet it, and root again once
   * it has gone. A hurt ancient eats a tree.
   */
  private uproot(hall: Building) {
    const g = this.g,
      p = this.p;
    const near = g.foes(p.team).reduce((n: number, t) => n + this.core.intel.armyOf(t).filter((e) => !e.dead && e.distTo(hall.cx, hall.cz) <= 16 * TILE).length, 0);
    const walkers = p.units.filter((u) => !u.dead && u.key === 'ancient');
    if (near >= 4 && walkers.length < 2) {
      const b = p.buildings.find((x) => (x.key === 'barracks' || x.key === 'tower') && !x.producing && x.distTo(hall.cx, hall.cz) < 18 * TILE && !g.companies.packError(x));
      if (b) g.companies.pack(b);
    }
    for (const w of walkers) {
      if (w.order.type === 'cast') continue;
      if (w.hp < w.maxHp * 0.5 && w.mana >= g.manaCost(SPELLS.eattree.mana) && this.eat(w)) continue;
      if (near >= 2) {
        if (w.order.type === 'idle') w.command({ type: 'attackMove', x: hall.cx, z: hall.cz });
        continue;
      }
      const key = g.companies.cargo(w);
      if (!key || w.moving) continue;
      const spot = this.core.findSpot(key, w.pos.x, w.pos.z, 2, 10);
      if (spot) g.companies.unpack(w, spot[0], spot[1]);
    }
  }

  /** Eat a tree beside it, if there is one. */
  private eat(u: Unit) {
    const g = this.g;
    const tx = toTile(u.pos.x),
      tz = toTile(u.pos.z);
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++)
        if (g.map.hasTree(tx + dx, tz + dz)) {
          u.command({ type: 'cast', spell: 'eattree', x: tc(tx + dx), z: tc(tz + dz) });
          return true;
        }
    return false;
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
    const near = g.foes(this.p.team).flatMap((t) => this.core.intel.unitsOf(t)).filter((e) => !e.dead && !e.hidden && !e.isWorker && e.domain === 'land' && hall.distTo(e.pos.x, e.pos.z) < 45);
    if (near.length < 5) return false;
    const cx = near.reduce((s, e) => s + e.pos.x, 0) / near.length,
      cz = near.reduce((s, e) => s + e.pos.z, 0) / near.length;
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
      if (p.has('castle') && p.gold >= 2300 && p.oil >= 550 && !this.count('priestess')) this.train('priestess');
    } else if (!pr.hidden && pr.mana >= g.manaCost(SPELLS.starfell.mana) && pr.order.type !== 'cast' && !g.elms.falling(pr)) {
      const r = SPELLS.starfell.radius! * TILE;
      const foes = g.foes(pr.team).reduce((n: number, t) => n + this.core.intel.armyOf(t).filter((e) => !e.dead && e.distTo(pr.pos.x, pr.pos.z) <= r - TILE).length, 0);
      if (foes >= 6) pr.command({ type: 'cast', spell: 'starfell', x: pr.pos.x, z: pr.pos.z });
    }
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
