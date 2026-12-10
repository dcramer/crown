/**
 * The Old Battlefield (docs/MAP-HOMAGES.md, the Long Ice's Supreme Commander lean: reclaimable wrecks). The last war's
 * engines lie frozen along the banks, a broken trebuchet or a toppled golem, each with gold still in it. A side's
 * workers standing beside one, with no foe beside it, strip it as they stand there, paid as they go: each a little
 * gold a second (the Council's Ingeneers twice that), up to three at a wreck. Stripped bare, it is gone. No order is
 * needed and no one owns it, so it is reclaimed by whoever stands there now.
 *
 * A map opts in with `map.wrecks` (longice.ts); Game.setup raises a `wreck` on each, holding its gold in `gold`, and the
 * economy tick calls `wrecksTick`.
 */
import type { Game } from './Game';
import { NEUTRAL, type Team } from './defs';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import { TILE } from '../world/GameMap';
import { count, defineUsage } from './usage';

/** Gold a second a worker strips (the Council's twice), workers that can work one wreck, and the tiles they stand within. */
export const WRECK = { rate: 4, crew: 3, reach: 1.5, golem: 300 };

const TAKEN = defineUsage({ id: 'wrecks.gold', about: 'gold a side stripped from the Old Battlefield', maps: ['longice'], feature: 'wrecks', after: 12, min: 100, scenario: 'wrecks' });

const states = new WeakMap<Game, Building[]>();
const crew: Unit[] = [];

/** Each wreck with the gold the map gives it. */
export function raiseWrecks(g: Game) {
  if (!g.map.wrecks.length) return;
  states.set(
    g,
    g.map.wrecks.map((w) => {
      const b = g.spawnBuilding('wreck', NEUTRAL, 'neutral', w.tx, w.tz, true);
      b.gold = w.gold;
      return b;
    }),
  );
}

/** Each economy tick: the workers beside each wreck, if no foes stand there with them, strip it, each for its own side. */
export function wrecksTick(g: Game, step: number) {
  const wrecks = states.get(g);
  if (!wrecks) return;
  for (let i = wrecks.length - 1; i >= 0; i--) {
    const b = wrecks[i];
    if (b.dead) {
      wrecks.splice(i, 1);
      continue;
    }
    let side: Team | null = null,
      contested = false;
    crew.length = 0;
    for (const e of g.spatial.near(b.cx, b.cz, (b.size / 2 + WRECK.reach + 1) * TILE)) {
      if (!(e instanceof Unit) || e.dead || e.hidden || e.team === NEUTRAL) continue;
      if (b.distTo(e.pos.x, e.pos.z) > WRECK.reach * TILE) continue;
      if (side === null) side = e.team as Team;
      else if (!g.allied(side, e.team)) contested = true;
      if (e.isWorker && crew.length < WRECK.crew) crew.push(e);
    }
    if (contested) continue;
    for (const u of crew) {
      if (b.gold <= 0) break;
      const t = u.team as Team;
      const gold = Math.min(b.gold, (u.faction === 'well' ? 2 : 1) * WRECK.rate * step);
      b.gold -= gold;
      g.players[t].gold += gold;
      g.players[t].stats.gold += gold;
      count(g, t, TAKEN, gold);
      if (b.gold <= 0) {
        g.notify(t, 'A wreck stripped bare', 'info');
        g.vanish(b);
        wrecks.splice(i, 1);
      }
    }
  }
}
