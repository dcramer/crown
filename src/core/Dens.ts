/**
 * The den grades (docs/MAP-HOMAGES.md, Hollowcrown's Warcraft III lean: creep camps by level). A graded lair is a Quiet,
 * Restless or Hungry Den, by how far out it lies (hollowcrown.ts), and its grade sets its brood and what it gives up:
 * a Quiet Den a small brood and a purse of gold for whoever breaks it, no relic; a Restless Den the usual brood and
 * relic; a Hungry Den a big brood, its relic, and an item for a champion laid at its mouth. The bones and banners at
 * its mouth tell which (pixel/hero/sites.ts).
 *
 * A map opts in by grading `map.lairs`; Game.setup takes each brood from `denPack` and the lair's fall goes through
 * `denFalls`.
 */
import type { Game } from './Game';
import { NEUTRAL, type Team } from './defs';
import type { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { ITEMS, type ItemKey } from './items';
import { srand } from './rng';
import { TILE } from '../world/GameMap';
import { count, defineUsage } from './usage';

export const DENS: { name: string; pack: readonly ('troll' | 'warg')[]; purse: number }[] = [
  { name: 'Quiet Den', pack: ['warg', 'warg', 'warg'], purse: 300 },
  { name: 'Restless Den', pack: ['troll', 'troll', 'warg', 'warg', 'warg'], purse: 0 },
  { name: 'Hungry Den', pack: ['troll', 'troll', 'troll', 'warg', 'warg', 'warg', 'warg'], purse: 0 },
];

const RAZED = defineUsage({ id: 'dens.razed', about: 'graded dens a side broke', maps: ['crown'], feature: 'dens', after: 12, min: 1, scenario: 'dens' });
const HOARD = Object.keys(ITEMS) as ItemKey[];

/** A lair's grade, if its map grades them. */
export const denGrade = (g: Game, b: Building) => g.map.lairs.find((l) => l.tx === b.tx && l.tz === b.tz)?.grade;

/** The brood a graded lair keeps, or null for the usual. */
export const denPack = (l: { grade?: 0 | 1 | 2 }) => (l.grade === undefined ? null : DENS[l.grade].pack);

/** A graded den falls: true when it leaves no relic (a Quiet Den pays its breaker a purse instead); a Hungry Den lays an
 * item at its mouth as well as its relic. */
export function denFalls(g: Game, b: Building, killer: Entity | null): boolean {
  const grade = denGrade(g, b);
  if (grade === undefined) return false;
  const by = killer && killer.team !== NEUTRAL ? (killer.team as Team) : null;
  if (by !== null) count(g, by, RAZED);
  if (grade === 0) {
    if (by !== null) {
      g.players[by].gold += DENS[0].purse;
      g.players[by].stats.gold += DENS[0].purse;
      g.notify(by, `The Quiet Den is broken: ${DENS[0].purse} gold in its nest`, 'good');
    }
    return true;
  }
  if (grade === 2) {
    const k = HOARD[Math.floor(srand() * HOARD.length)];
    g.items.lay(k, b.cx, b.cz + (b.size / 2 + 1) * TILE);
    if (by !== null) g.notify(by, `The Hungry Den is broken: the ${ITEMS[k].name} lies at its mouth`, 'good');
  }
  return false;
}
