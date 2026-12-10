/**
 * Mending Springs (docs/MAP-HOMAGES.md, the Vale's Warcraft lean): a stone basin of pale water on each half's hill.
 * Every side's units within its reach mend, foes included: nobody holds it, so whoever stands there drinks.
 *
 * A map opts in with `map.springs` (mapgen.ts); Game.setup raises a `spring` on each, and Sites.tick calls this once a second.
 */
import type { Game } from './Game';
import { NEUTRAL } from './defs';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import { TILE } from '../world/GameMap';
import { count, defineUsage } from './usage';

/** Tiles from the basin a unit must stand, and the health a second it mends. */
export const SPRING = { reach: 4, hp: 3 };

// (judged in a `springs` scenario, once the AI-design session teaches the AI the springs and adds one, as the Winterfold's
// counters waited for `winter`: no AI walks to them yet, and the duel plays the Vale)
const MENDED = defineUsage({ id: 'spring.mended', about: 'unit-seconds a side mended at a Mending Spring', maps: ['vale'], feature: 'spring', after: 12, min: 30, scenario: 'springs' });

/** Each game's springs, found once (they never fall). */
const springsOf = new WeakMap<Game, Building[]>();

export function mendAtSprings(g: Game, step: number) {
  let springs = springsOf.get(g);
  if (!springs) springsOf.set(g, (springs = g.entities.filter((e): e is Building => e instanceof Building && e.key === 'spring')));
  for (const b of springs) {
    for (const u of g.spatial.query(b.cx, b.cz, SPRING.reach * TILE + b.size * TILE)) {
      if (!(u instanceof Unit) || u.dead || u.hidden || u.team === NEUTRAL || u.hp >= u.maxHp || b.distTo(u.pos.x, u.pos.z) > SPRING.reach * TILE) continue;
      u.hp = Math.min(u.maxHp, u.hp + SPRING.hp * step);
      count(g, u.team, MENDED, step);
      g.fx.magicBurst(u.pos.clone().setY(0.8), [0.55, 0.85, 1.2], 2);
    }
  }
}
