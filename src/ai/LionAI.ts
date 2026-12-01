/**
 * How a good player plays the Lionguard (docs/AI.md, docs/factions/lionguard.md): the slow hammer.
 * A Watchtower and a Wardstone over the approach early, a halberd line with longbows behind it, pushes
 * by day and home at night (their lanterns give them away). The Lion Knight leads and breaches; a
 * Herald walks at the foe's seat; two Friars sing; at the Castle the Colossus is laid and raised.
 */
import { SPELLS, buildingDef, unitDef, type BuildingKey, type Team, type UnitKey } from '../core/defs';
import { Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { TILE } from '../world/GameMap';
import { colossusAllowed, hearsHymn } from '../core/Lionguard';
import { Plan } from './People';

export class LionPlan extends Plan {
  override opening: [BuildingKey, number][] = [['barracks', 1], ['mill', 1], ['tower', 1], ['wardstone', 1]];
  override tech: [BuildingKey, number][] = [['smith', 1], ['stables', 1], ['barracks', 2], ['workshop', 1], ['chapel', 1], ['arcane', 1], ['barracks', 3], ['tower', 2], ['wardstone', 2]];
  override research = ['melee1', 'armor1', 'ranged1', 'ranger', 'melee2', 'armor2', 'ranged2', 'siege1', 'paladin', 'spell2'] as Plan['research'];
  override share = 0.85;
  override raiders = 2;
  private knightFell = -1e9;

  override mix(b: Building): [UnitKey, number][] {
    const out = super.mix(b);
    // the line holds, the bows shoot over it
    if (b.key === 'barracks') for (const o of out) if (o[0] === 'melee') o[1] = 4;
    return out;
  }

  /** By day, at their share; at night only with a clear edge (the lanterns), and dusk is for coming home. */
  override pushShare() {
    const ph = this.g.phase;
    return ph === 'day' ? this.share : ph === 'dawn' ? this.share * 1.1 : this.share * 1.6;
  }
  override holding() {
    return this.g.phase === 'night' || this.g.phase === 'dusk';
  }

  /** At dusk the push comes home to the tower line: lanterns give a night march away. */
  override recall() {
    return this.g.phase === 'dusk';
  }

  override owns(u: Unit) {
    return u.key === 'herald';
  }

  override reserve() {
    return this.knightDue() ? 900 : 0;
  }
  private knightDue() {
    const p = this.p;
    return p.has('keep') && !this.count('lionknight') && this.g.time - this.knightFell > 240;
  }
  override onDeath(e: Entity) {
    if (e instanceof Unit && e.key === 'lionknight' && e.team === this.p.team) this.knightFell = this.g.time;
  }

  /** Engineering: a watchtower beside every works away from the hall (only they keep the tower line). */
  override economy() {
    const p = this.p,
      hall = this.core.hall();
    if (!hall || !p.has('barracks') || p.units.some((u) => !u.dead && u.order.type === 'build' && u.order.key === 'tower')) return;
    const cost = buildingDef(p.faction, 'tower').cost;
    if (!this.core.canSpend({ gold: cost.gold + 400, lumber: 0, oil: cost.oil })) return;
    for (const w of p.buildings) {
      if (w.dead || !w.built || w.key !== 'mineworks' || w.distTo(hall.cx, hall.cz) < 30 * TILE) continue;
      if (p.buildings.some((t) => !t.dead && (t.key === 'tower' || t.key === 'guardtower' || t.key === 'cannontower') && t.distTo(w.cx, w.cz) < 10 * TILE)) continue;
      const spot = this.core.findSpot('tower', w.cx, w.cz, 3, 7);
      if (spot && this.core.assignBuilder('tower', spot)) return;
    }
  }

  override think(spells: boolean) {
    const p = this.p;
    if (this.knightDue() && p.gold >= 900 && p.oil >= 100) this.train('lionknight');
    this.herald();
    this.friars();
    this.colossus();
    if (spells) {
      this.breach();
      this.castShared();
    }
  }

  /** The Lion Knight breaches the nearest foe building she reaches. */
  private breach() {
    const u = this.p.units.find((x) => !x.dead && x.key === 'lionknight');
    if (!u || u.order.type === 'cast' || u.mana < this.g.manaCost(SPELLS.breach.mana)) return;
    let best: Building | null = null,
      bd = 5 * TILE;
    for (const t of this.g.foes(u.team))
      for (const b of this.core.intel.buildingsOf(t)) {
        const d = b.dead ? 1e9 : b.distTo(u.pos.x, u.pos.z);
        if (d < bd) {
          bd = d;
          best = b;
        }
      }
    if (best) u.command({ type: 'cast', spell: 'breach', x: best.cx, z: best.cz });
  }

  /** A Herald on the road once the Keep stands: it walks into the nearest seat (or tower) they know of. */
  private herald() {
    const p = this.p,
      g = this.g;
    if (!p.has('keep')) return;
    const h = p.units.find((u) => !u.dead && u.key === 'herald');
    if (!h) {
      if (p.gold >= 1500 && !this.count('herald')) this.train('herald');
      return;
    }
    if (h.order.type === 'attack') return;
    let best: Building | null = null,
      bd = 1e9;
    for (const t of g.foes(h.team))
      for (const b of this.core.intel.buildingsOf(t)) {
        if (b.dead || !(b.def.seat || b.def.weapon)) continue;
        const d = b.distTo(h.pos.x, h.pos.z) + (b.def.seat ? 0 : 40);
        if (d < bd) {
          bd = d;
          best = b;
        }
      }
    if (best) h.command({ type: 'attack', target: best });
  }

  /** Two Chapel Friars once the Chapel stands; each sings at the dearest foe it has seen in reach. */
  private friars() {
    const p = this.p,
      g = this.g;
    if (!p.has('chapel')) return;
    const fs = p.units.filter((u) => !u.dead && u.key === 'friar');
    if (this.count('friar') < 2 && p.gold >= 1400 && p.oil >= 200) this.train('friar');
    for (const f of fs) {
      if (f.hymnOn || f.order.type === 'cast' || f.mana < g.manaCost(SPELLS.convert.mana)) continue;
      let best: Unit | null = null,
        worth = 0;
      for (const t of g.foes(f.team))
        for (const e of this.core.intel.armyOf(t)) {
          if (e.dead || !hearsHymn(e) || e.distTo(f.pos.x, f.pos.z) > 5 * TILE) continue;
          const w = unitDef(e.faction, e.key).cost.gold;
          if (w > worth) {
            worth = w;
            best = e;
          }
        }
      if (best) f.command({ type: 'cast', spell: 'convert', target: best });
    }
  }

  /** The Colossus near home once they can, with four Serfs on it together. */
  private colossus() {
    const p = this.p,
      g = this.g;
    const hall = this.core.hall();
    if (!hall || !p.has('castle') || !p.has('chapel')) return;
    const cost = buildingDef('crown', 'colossus').cost;
    const site = p.buildings.find((b) => !b.dead && b.key === 'colossus' && !b.built);
    if (!site && (!colossusAllowed(g, p.team as Team) || p.gold < cost.gold + 200 || p.oil < cost.oil + 20)) return;
    const at = site ? [site.tx, site.tz] : this.core.findSpot('colossus', hall.cx, hall.cz, 6, 18);
    if (!at) return;
    const crew = p.units.filter((u) => !u.dead && u.isWorker && u.order.type === 'build' && u.order.key === 'colossus').length;
    for (const u of p.units.filter((u) => !u.dead && u.isWorker && !u.hidden && u.order.type !== 'build').slice(0, Math.max(0, 4 - crew))) u.command({ type: 'build', key: 'colossus', tx: at[0], tz: at[1] });
  }
}
