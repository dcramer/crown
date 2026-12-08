import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, N } from './scenario';
import { RIME } from '../src/core/Rime';
import { TILE } from '../src/world/GameMap';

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
  // clear of the Maws' own rime, lobes and all
  const c = s.clearing(16, 6, home.x + 30 * TILE, home.z);
  // two Shrunken Colonies one tile apart: A's rime runs under B's footprint before B's own is laid
  const A = s.building('tower', 0, c.tx, c.tz + 1);
  const B = s.building('tower', 1, c.tx + A.size + 1, c.tz + 1);
  s.step(1);
  const shared = B.tz * N + B.tx;
  assert.equal(g.rime.owner[shared], 1, "side 0's rime isn't under side 1's barracks");
  assert.deepEqual(counted(g), g.rime.tiles);
  A.damage(A.hp + 1, null);
  s.step((RIME.reach.tower! + 2) * RIME.step + 2);
  assert.equal(g.rime.owner[shared], 2, 'the tile stayed side 0 with its source gone');
  assert.deepEqual(counted(g), g.rime.tiles, 'tile counts drifted from the grid');
  s.dispose();
});

test('rime spreads in lobes past its disc, never short of it, and melts back to nothing', () => {
  const s = scenario({ sides: ['rime', 'horn'] });
  const g = s.game;
  const home = s.home(0);
  // well clear of the Maw's own rime
  const c = s.clearing(3, 3, home.x + 30 * TILE, home.z);
  const reach = RIME.reach.tumour!;
  const t = s.building('tumour', 0, c.tx, c.tz);
  s.step((reach + 2) * RIME.step + 2);
  let disc = 0,
    past = 0;
  for (let z = t.tz - reach - 4; z < t.tz + t.size + reach + 4; z++)
    for (let x = t.tx - reach - 4; x < t.tx + t.size + reach + 4; x++) {
      if (!g.map.isLandTile(x, z)) continue;
      const dx = Math.max(t.tx - x, 0, x - (t.tx + t.size - 1)),
        dz = Math.max(t.tz - z, 0, z - (t.tz + t.size - 1)),
        d2 = dx * dx + dz * dz;
      const on = g.rime.owner[z * N + x] === 1;
      if (d2 <= reach * reach + reach) assert.ok(on, `a tile of the disc at ${x},${z} has no rime`), disc++;
      else if (on) past++;
    }
  assert.ok(disc > 50 && past > 4, `${past} tiles past the disc of ${disc}: no lobes`);
  t.damage(t.hp + 1, null);
  s.step((reach + 4) * RIME.step + 2);
  assert.deepEqual(counted(g), g.rime.tiles, 'tile counts drifted from the grid');
  for (let z = t.tz - reach - 4; z < t.tz + t.size + reach + 4; z++)
    for (let x = t.tx - reach - 4; x < t.tx + t.size + reach + 4; x++) assert.equal(g.rime.cover[z * N + x], 0, `rime left at ${x},${z}`);
  s.dispose();
});
