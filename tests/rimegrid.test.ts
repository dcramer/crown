import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, N } from './scenario';
import { RIME } from '../src/core/Rime';

/** Each side's tile count is exactly the tiles it owns. */
function counted(g: { rime: { owner: Uint8Array; tiles: number[] } }) {
  const own = g.rime.tiles.map(() => 0);
  for (let i = 0; i < N * N; i++) if (g.rime.owner[i]) own[g.rime.owner[i] - 1]++;
  return own;
}

test("where two sides' rime overlaps, a tile passes to the other side when its owner's source melts away", () => {
  const s = scenario({ sides: ['rime', 'rime'] });
  const g = s.game;
  const home = s.home(0);
  const c = s.clearing(16, 6, home.x + 30, home.z);
  const A = s.building('barracks', 0, c.tx, c.tz + 1);
  // one tile apart: A's rime (out to 3 tiles) runs under B's footprint before B's own is laid
  const B = s.building('barracks', 1, c.tx + A.size + 1, c.tz + 1);
  s.step(1);
  const shared = B.tz * N + B.tx;
  assert.equal(g.rime.owner[shared], 1, "side 0's rime isn't under side 1's barracks");
  assert.deepEqual(counted(g), g.rime.tiles);
  A.damage(A.hp + 1, null);
  s.step((RIME.reachOther + 2) * RIME.step + 2);
  assert.equal(g.rime.owner[shared], 2, 'the tile stayed side 0 with its source gone');
  assert.deepEqual(counted(g), g.rime.tiles, 'tile counts drifted from the grid');
  s.dispose();
});
