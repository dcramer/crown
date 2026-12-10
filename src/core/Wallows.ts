/**
 * Boar Wallows (docs/MAP-HOMAGES.md, the Moot's Age of Empires lean: the huntables): a mud pit with two wild boars in
 * it. A boar keeps to its wallow until struck, then goes for whoever struck it, never farther than a leash from its
 * mud (Unit's idle branch); slain, it pays the side that killed it. Boars don't come back.
 *
 * A map opts in with `map.wallows` (moot.ts); Game.setup calls `raiseWallows`, and Game.onDeath `boarSlain`.
 */
import type { Game } from './Game';
import { NEUTRAL, type Team } from './defs';
import type { Entity } from '../entities/Entity';
import { TILE, tc } from '../world/GameMap';
import { count, defineUsage } from './usage';

/** Gold a boar pays its killer, boars to a wallow, the tiles a boar chases from its mud, and how long it stays angry. */
export const WALLOW = { gold: 150, boars: 2, leash: 8, angry: 10 };

const SLAIN = defineUsage({ id: 'boars.slain', about: 'wild boars a side slew at the Boar Wallows', maps: ['moot'], feature: 'boars', after: 12, min: 0.5, scenario: 'wallows' });

/** Each wallow's pit, and its boars beside it (the far one's turned half round with it). */
export function raiseWallows(g: Game) {
  g.map.wallows.forEach((w, i) => {
    g.spawnBuilding('wallow', NEUTRAL, 'neutral', w.tx, w.tz, true);
    const s = i % 2 ? -1 : 1;
    for (let k = 0; k < WALLOW.boars; k++) g.spawnUnit('boar', NEUTRAL, 'neutral', tc(w.tx) + TILE / 2 + s * (k ? -1.6 : 1.8) * TILE, tc(w.tz) + TILE / 2 + s * (k ? 1.4 : 0.9) * TILE, k ? 4 : 1);
  });
}

/** A boar's death: its killer's side takes the gold. */
export function boarSlain(g: Game, killer: Entity | null) {
  if (!killer || killer.team === NEUTRAL) return;
  const team = killer.team as Team;
  g.players[team].gold += WALLOW.gold;
  count(g, team, SLAIN);
  g.notify(team, `A wild boar: ${WALLOW.gold} gold`, 'good');
}
