/**
 * The hall check (tools/matrix.mjs, `balance.mjs --swap`): a duel's seats can trade halls, and what a side does round
 * its hall goes by the map's middle, never a compass direction, so the half-turned twin of a seat does the same.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/core/Game';
import { NEUTRAL } from '../src/core/defs';
import { Unit } from '../src/entities/Unit';
import { host } from './scenario';
import { awayFromMiddle, WORLD } from '../src/world/GameMap';

const duel = (swapHalls: boolean) =>
  new Game(host(), { faction: 'crown', enemyFaction: 'horn', difficulty: 'normal', spectate: true, headless: true, seed: 7, map: 'march', ai: [null, null], swapHalls });

test('swapHalls seats each side on the other hall, and nothing else moves', () => {
  const a = duel(false),
    b = duel(true);
  const hall = (g: Game, t: 0 | 1) => g.players[t].buildings.find((x) => x.def.seat)!;
  assert.deepEqual([hall(b, 0).tx, hall(b, 0).tz], [hall(a, 1).tx, hall(a, 1).tz]);
  assert.deepEqual([hall(b, 1).tx, hall(b, 1).tz], [hall(a, 0).tx, hall(a, 0).tz]);
  assert.equal(b.players[0].faction, 'crown');
  // the neutral world stands where it stood
  const neutrals = (g: Game) => g.entities.filter((e) => e instanceof Unit && e.team === NEUTRAL && e.key !== 'critter').map((e) => `${e.pos.x.toFixed(2)},${e.pos.z.toFixed(2)}`).sort();
  assert.deepEqual(neutrals(b), neutrals(a));
  a.dispose();
  b.dispose();
});

test('behind a hall is the same for its half-turned twin', () => {
  const p = awayFromMiddle(100, 380, 6),
    q = awayFromMiddle(WORLD - 100, WORLD - 380, 6);
  assert.ok(Math.abs(p.x + q.x - WORLD) < 1e-9 && Math.abs(p.z + q.z - WORLD) < 1e-9);
  // and it is behind: further from the middle
  assert.ok(Math.hypot(p.x - WORLD / 2, p.z - WORLD / 2) > Math.hypot(100 - WORLD / 2, 380 - WORLD / 2));
});
