/**
 * The Winterfold's Rockfalls (docs/MAP-HOMAGES.md §6): a slot through the Rimewall shut by a heap of boulders, a
 * third way across beside the two gates. Any side may break a heap, but nobody fights one unbidden (defs
 * `breakable`). When it falls the slot is open for good: its rock turns to dirt and the land relinks, as the Tithe
 * Wall's does when the harvest is in (Shifts.ts `truce`).
 *
 * A map opts in with `map.rocks` (winterfold.ts); Game.setup raises a `rocks` heap on each.
 */
import type { Game } from './Game';
import type { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { NEUTRAL, type Team } from './defs';
import { Ground, N } from '../world/GameMap';
import { count, defineUsage } from './usage';

const BROKEN = defineUsage({ id: 'rocks.broken', about: 'Rockfalls a side broke', maps: ['winter'], feature: 'rocks', after: 20, min: 0.3, scenario: 'winter' });

/** A heap is down (Game.onDeath): its slot opens for good. */
export function rocksDown(g: Game, b: Building, killer: Entity | null) {
  const m = g.map;
  const r = m.rocks.find((x) => x.tx === b.tx && x.tz === b.tz);
  if (!r) return;
  for (const i of r.shut) m.ground[i] = Ground.Dirt;
  m.version++;
  m.relink();
  let x0 = N,
    z0 = N,
    x1 = 0,
    z1 = 0;
  for (const i of r.cut) {
    x0 = Math.min(x0, i % N);
    x1 = Math.max(x1, i % N);
    z0 = Math.min(z0, (i / N) | 0);
    z1 = Math.max(z1, (i / N) | 0);
  }
  g.terrain.repaintSoon(x0 - 2, z0 - 2, x1 + 2, z1 + 2);
  g.alerts.push({ x: b.cx, z: b.cz, t: g.time });
  for (const t of g.teams()) g.notify(t, 'A Rockfall is broken: there is a third way through the Rimewall', 'info');
  if (killer && killer.team !== NEUTRAL) count(g, killer.team as Team, BROKEN);
}
