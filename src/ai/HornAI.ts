/**
 * How a good player plays the Brotherhood of the Gnash (docs/AI.md, docs/factions/tuskborn.md; a Command &
 * Conquer homage): Bitter Blossoms seeded and Hogvesters hauling to Refineries (gnashThink, src/core/Gnash.ts),
 * buildings bought at the Construction Yurt, raids that never stop and pushes that go as a warband. The Old Tusk
 * drums in the thick of it; the Mammoth Tusker, saved for once the Temple stands, leads the late pushes. (Night belongs to the Night Elms alone.)
 */
import { buildingDef, SPELLS, type BuildingKey, type UnitKey } from '../core/defs';
import { Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { TILE } from '../world/GameMap';
import { dhypot } from '../core/dmath';
import { Plan } from './People';
import { gnashOwed, gnashThink } from '../core/Gnash';

/** The most Stealth Boars kept hunting at once, and what a Boar beats (besides hands at work). */
const BOAR_PACK = 4;
const PREY = new Set<UnitKey>(['ranged', 'siege', 'caster', 'wagon']);

export class HornPlan extends Plan {
  override opening: [BuildingKey, number][] = [['barracks', 1], ['mill', 1]];
  override tech: [BuildingKey, number][] = [['smith', 1], ['stables', 1], ['workshop', 1], ['barracks', 3], ['tower', 1], ['arcane', 1], ['barracks', 4]];
  override research = ['melee1', 'armor1', 'ranged1', 'melee2', 'ranger', 'armor2', 'ranged2', 'siege1', 'spell2', 'spell3'] as Plan['research'];
  override share = 0.7;
  override raiders = 5;
  /** A warband, not a trickle: small pushes into a defended line bled them (3–16 against the Rimebound; 10–11 with this). */
  override pushFloor = 4000;
  private tuskFell = -1e9;
  /** The Stealth Boars the plan hunts with (claimed as each is trained after the oath); the wounded go back to the army. */
  private pack = new Set<Unit>();
  private claimed = new WeakSet<Unit>();

  override mix(b: Building): [UnitKey, number][] {
    const out = super.mix(b);
    // a screen of cheap bodies in front of a lot of Rocket Shoulders: the rockets do the killing (4–19 against the
    // Rimebound with the shared mix, 9–11 with this one)
    if (b.key === 'barracks') for (const o of out) if (o[0] === 'ranged') o[1] = 6;
    // once sworn, the Hand trains Boars until the hunting pack is whole
    if (b.key === 'barracks' && this.packShort()) for (const o of out) if (o[0] === 'cavalry') o[1] = 12;
    return out;
  }

  /** An early harass goes out before the sixth minute; after that, the warband at its share. */
  override pushShare() {
    return this.g.time < 360 ? this.share * 0.8 : this.share;
  }

  override reserve() {
    // (and what the Gnash's own errand saves for: a Yak, a Refinery; gnashThink)
    // (and the Mammoth Tusker once the Temple stands: 2400 never piles up while the army spends as it comes)
    return (this.tuskDue() ? 900 : 0) + (this.tuskerDue() ? 2400 : 0) + gnashOwed(this.p);
  }
  private tuskerDue() {
    // (after the Stealth Boars' oath: the saving would starve it)
    return this.p.has('castle') && this.p.researched.has('paladin') && !this.count('tusker');
  }
  private tuskDue() {
    return this.p.has('keep') && !this.count('oldtusk') && this.g.time - this.tuskFell > 240;
  }
  /** A Boar trained after the oath hunts for the plan, not the warband. */
  override owns(u: Unit) {
    if (u.key !== 'cavalry' || !this.p.researched.has('paladin')) return false;
    if (!this.claimed.has(u)) {
      this.claimed.add(u);
      this.pack.add(u);
    }
    return this.pack.has(u);
  }
  override onDeath(e: Entity) {
    if (e instanceof Unit && e.key === 'oldtusk' && e.team === this.p.team) this.tuskFell = this.g.time;
  }

  override think(spells: boolean) {
    const p = this.p;
    // (the opening and the first tech, the Bloodforge and the Boar Pens, go first at the Yurt once they can be bought)
    const waits = [...this.opening, ...this.tech.slice(0, 2)].some(([k, n]) => p.meets(buildingDef('horn', k).requires) && p.buildings.filter((b) => !b.dead && b.key === k).length < n);
    gnashThink(this.g, p, (c) => this.core.canSpend(c), waits);
    if (this.tuskDue() && p.gold >= 900 && p.oil >= 100) this.train('oldtusk');
    // the Great Tusker once the Citadel stands and the stores can carry it
    if (this.tuskerDue() && p.gold >= 2400 && p.oil >= 400) this.train('tusker');
    if (p.researched.has('paladin')) this.boars();
    if (spells) {
      this.drum();
      this.castShared();
    }
  }

  private packShort() {
    if (!this.p.researched.has('paladin')) return false;
    let queued = 0;
    for (const b of this.p.buildings) for (const q of b.queue) if (q.key === 'cavalry') queued++;
    return this.pack.size + queued < BOAR_PACK;
  }

  /**
   * The Stealth Boars hunt as a C&C player runs a stealth pack: a few kept in the field, sent hidden at what a
   * Boar beats (hands at work, Rocket-Shoulder-like shooters, siege, casters, else an unwatched works), never at
   * anything a detector watches, and pulled out when hurt.
   */
  private boars() {
    const p = this.p,
      g = this.g,
      intel = this.core.intel;
    for (const u of this.pack) if (u.dead) this.pack.delete(u);
    const hall = this.core.hall();
    let n = 0,
      x = 0,
      z = 0;
    for (const u of this.pack) {
      if (u.hp < u.maxHp * 0.35) {
        // a hurt Boar is no hunter: back to the warband (it enlists it again)
        this.pack.delete(u);
        if (hall) u.command({ type: 'move', x: hall.cx, z: hall.cz });
        continue;
      }
      n++;
      x += u.pos.x;
      z += u.pos.z;
    }
    if (!n) return;
    x /= n;
    z /= n;
    // what foes' eyes see through the veil: detector buildings and units this side knows of
    const eyes: { x: number; z: number; r: number }[] = [];
    for (const t of g.foes(p.team)) {
      for (const b of intel.buildingsOf(t)) if (!b.dead && b.def.detector) eyes.push({ x: b.cx, z: b.cz, r: (b.sight + 3) * TILE });
      for (const u of intel.armyOf(t)) if (!u.dead && (u.def.detector || u.seer)) eyes.push({ x: u.pos.x, z: u.pos.z, r: (u.sight + 3) * TILE });
    }
    const watched = (x: number, z: number) => eyes.some((o) => dhypot(x - o.x, z - o.z) <= o.r);
    let best: Entity | null = null,
      bestD = Infinity;
    for (const t of g.foes(p.team)) {
      for (const u of intel.unitsOf(t)) {
        if (u.dead || u.hidden || u.domain !== 'land' || !intel.fresh(u) || !(u.isWorker || PREY.has(u.key)) || watched(u.pos.x, u.pos.z)) continue;
        const d = u.distTo(x, z);
        if (d < bestD) (best = u), (bestD = d);
      }
    }
    // no prey in sight: an unwatched works to hit instead (a building scores half as well as a hand)
    if (!best)
      for (const t of g.foes(p.team))
        for (const b of intel.buildingsOf(t)) {
          if (b.dead || b.def.detector || watched(b.cx, b.cz)) continue;
          const d = b.distTo(x, z) * 2;
          if (d < bestD) (best = b), (bestD = d);
        }
    // no prey known: lurk at the edge of the foe's base, just outside every eye, where hands and shooters pass
    const lurk = best ? null : this.lurk(x, z, watched);
    for (const u of this.pack) {
      if (u.order.type === 'attack' && !u.order.target.dead && !(u.order.target instanceof Unit && (watched(u.order.target.pos.x, u.order.target.pos.z) || !intel.fresh(u.order.target)))) continue;
      if (best) u.command({ type: 'attack', target: best });
      else if (lurk && u.distTo(lurk.x, lurk.z) > 3 * TILE && !(u.order.type === 'move' && u.order.x === lurk.x && u.order.z === lurk.z)) u.command({ type: 'move', x: lurk.x, z: lurk.z });
    }
  }

  /** Short of the foe's nearest building, back toward home until no eye sees the spot. */
  private lurk(x: number, z: number, watched: (x: number, z: number) => boolean): { x: number; z: number } | null {
    let near: Building | null = null,
      nd = Infinity;
    for (const t of this.g.foes(this.p.team))
      for (const b of this.core.intel.buildingsOf(t)) {
        const d = b.dead ? Infinity : b.distTo(x, z);
        if (d < nd) (near = b), (nd = d);
      }
    // (none known yet: go and look where the foe should be)
    if (!near) return this.core.enemyBase();
    // (on the side toward home, so the spot holds still while the pack walks to it)
    const hall = this.core.hall();
    if (hall) (x = hall.cx), (z = hall.cz);
    const d = dhypot(x - near.cx, z - near.cz);
    if (d < TILE) return null;
    const ux = (x - near.cx) / d,
      uz = (z - near.cz) / d;
    for (let r = (near.size / 2 + 4) * TILE; r < d; r += 2 * TILE) {
      const pt = { x: Math.round(near.cx + ux * r), z: Math.round(near.cz + uz * r) };
      if (!watched(pt.x, pt.z)) return pt;
    }
    return null;
  }

  /** The Old Tusk drums when her warband is in a fight. */
  private drum() {
    const u = this.p.units.find((x) => !x.dead && x.key === 'oldtusk');
    const g = this.g;
    if (!u || u.order.type === 'cast' || u.mana < g.manaCost(SPELLS.blooddrum.mana)) return;
    let allies = 0,
      foes = 0;
    for (const e of g.spatial.near(u.pos.x, u.pos.z, 4 * TILE)) if (e instanceof Unit && !e.dead && !e.isWorker && e.team === u.team && e.distTo(u.pos.x, u.pos.z) <= 4 * TILE) allies++;
    for (const t of g.foes(u.team)) for (const e of this.core.intel.armyOf(t)) if (!e.dead && e.distTo(u.pos.x, u.pos.z) <= 6 * TILE) foes++;
    if (allies >= 5 && foes >= 3) u.command({ type: 'cast', spell: 'blooddrum', x: u.pos.x, z: u.pos.z });
  }
}
