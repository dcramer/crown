/**
 * The Tithefields' Company of Heroes homage (docs/MAP-HOMAGES.md): three Muster Stones on the Tithe Wall's line, an
 * optional win by the ticket bleed (src/core/Muster.ts), switched off by `tithe:-muster`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap, N, TILE } from '../src/world/GameMap';
import { NEUTRAL, type Team } from '../src/core/defs';
import { MUSTER, resolveOf } from '../src/core/Muster';

const EIGHT = ['crown', 'horn', 'wild', 'well', 'crown', 'horn', 'wild', 'well'] as const;
const TEAMS = [0, 0, 0, 0, 1, 1, 1, 1];

test('the Tithefields stand three Muster Stones on the wall line, the hill one its own twin and the ends each other\'s; tithe:-muster takes them away', () => {
  for (const seed of [7, 100])
    for (const layout of [0, 1, 6]) {
      const m = new GameMap(seed, 8, layout, 'tithe').musters;
      assert.equal(m.length, 3);
      const at = new Set(m.map((s) => `${s.tx},${s.tz}`));
      for (const s of m) assert.ok(at.has(`${N - 2 - s.tx},${N - 2 - s.tz}`), 'turned half round');
      assert.ok(m.every((s) => s.tz === N / 2 - 1));
    }
  assert.equal(new GameMap(7, 8, 0, 'tithe', ['muster']).musters.length, 0);
});

test('a stone is taken by standing beside it; once the harvest is in, the side short of stones bleeds Resolve and at none is beaten', () => {
  const s = scenario({ map: 'tithe', sides: [...EIGHT], alliances: TEAMS });
  const g = s.game;
  const r = resolveOf(g)!;
  assert.deepEqual([r.get(0), r.get(1)], [MUSTER.resolve, MUSTER.resolve]);
  const stones = s.buildings(NEUTRAL as never, 'muster');
  assert.equal(stones.length, 3);
  // side 0 stands three soldiers south of the hill stone, just clear of the wall
  const hill = stones.find((b) => b.tx === N / 2 - 1)!;
  for (let i = 0; i < 3; i++) s.spawn('melee', 0, hill.cx + (i - 1) * TILE, hill.cz + 4 * TILE);
  s.step(15);
  const taken = s.buildings(0 as Team, 'muster');
  assert.equal(taken.length, 1, 'taken');
  s.step(10);
  assert.equal(r.get(1), MUSTER.resolve, 'no bleeding before the harvest is in');
  g.time = MUSTER.from;
  s.step(10);
  const lost = MUSTER.resolve - r.get(1)!;
  assert.ok(Math.abs(lost - MUSTER.bleed * 10) < MUSTER.bleed * 1.5, `one stone short bleeds ${MUSTER.bleed}/s, lost ${lost}`);
  assert.equal(r.get(0), MUSTER.resolve, 'the holder keeps its own');
  r.set(1, 2);
  s.step(5);
  assert.ok([4, 5, 6, 7].every((t) => g.players[t].defeated), 'the short alliance is beaten');
  assert.ok([0, 1, 2, 3].every((t) => !g.players[t].defeated));
  s.dispose();
});
