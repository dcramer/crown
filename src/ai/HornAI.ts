/**
 * How a good player plays the Tuskborn (docs/AI.md, docs/factions/tuskborn.md): the night raiders.
 * Two Barracks early and Marauders out to harass, raids that never stop, the big pushes at dusk and
 * through the night (they're half-blind by day). The Old Tusk drums in the thick of it; the Great
 * Tusker leads the late pushes.
 */
import { SPELLS, type BuildingKey, type UnitKey } from '../core/defs';
import { Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { TILE } from '../world/GameMap';
import { DAY, dayPos } from '../core/Weather';
import { Plan } from './People';
import { gnashThink } from '../core/Gnash';

export class HornPlan extends Plan {
  override opening: [BuildingKey, number][] = [['barracks', 1], ['mill', 1]];
  override tech: [BuildingKey, number][] = [['smith', 1], ['stables', 1], ['workshop', 1], ['barracks', 3], ['tower', 1], ['arcane', 1], ['barracks', 4]];
  override research = ['melee1', 'armor1', 'ranged1', 'melee2', 'ranger', 'armor2', 'ranged2', 'siege1', 'spell2', 'spell3'] as Plan['research'];
  override share = 0.7;
  override raiders = 5;
  /** A warband, not a trickle: small pushes into a defended line bled them (3–16 against the Rimebound; 10–11 with this). */
  override pushFloor = 4000;
  private tuskFell = -1e9;

  override mix(b: Building): [UnitKey, number][] {
    const out = super.mix(b);
    // a screen of cheap bodies in front of a lot of spears: the spears do the killing (4–19 against the
    // Rimebound with the shared mix, 9–11 with this one)
    if (b.key === 'barracks') for (const o of out) if (o[0] === 'ranged') o[1] = 6;
    return out;
  }

  /** The dark is theirs: they go at dusk and by night, wait for it when it's close, and only press by day with a clear edge. */
  override pushShare() {
    const ph = this.g.phase;
    if (ph === 'night' || ph === 'dusk') return this.share * 0.85;
    const toDusk = DAY.day - dayPos(this.g.time);
    if (ph === 'day' && toDusk < 70) return this.share * 1.8;
    // an early harass goes before the first night
    return this.g.time < 360 ? this.share * 0.8 : this.share * 1.25;
  }

  /** Dawn: home before the sun makes them half-blind (the army keeps a push that's winning). */
  override recall() {
    return this.g.phase === 'dawn' && this.core.pushes > 1;
  }

  override reserve() {
    return this.tuskDue() ? 900 : 0;
  }
  private tuskDue() {
    return this.p.has('keep') && !this.count('oldtusk') && this.g.time - this.tuskFell > 240;
  }
  override onDeath(e: Entity) {
    if (e instanceof Unit && e.key === 'oldtusk' && e.team === this.p.team) this.tuskFell = this.g.time;
  }

  override think(spells: boolean) {
    const p = this.p;
    gnashThink(this.g, p, (c) => this.core.canSpend(c));
    if (this.tuskDue() && p.gold >= 900 && p.oil >= 100) this.train('oldtusk');
    // the Great Tusker once the Citadel stands and the stores can carry it
    if (p.has('castle') && p.gold >= 2600 && p.oil >= 420 && !this.count('tusker')) this.train('tusker');
    if (spells) {
      this.drum();
      this.castShared();
    }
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
