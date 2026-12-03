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
import { Plan } from './People';
import { gnashOwed, gnashThink } from '../core/Gnash';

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
    // a screen of cheap bodies in front of a lot of Rocket Shoulders: the rockets do the killing (4–19 against the
    // Rimebound with the shared mix, 9–11 with this one)
    if (b.key === 'barracks') for (const o of out) if (o[0] === 'ranged') o[1] = 6;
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
