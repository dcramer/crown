/**
 * mapcheck's gap widths (src/mapFairness.ts): a gap reads the same width whatever way it runs, so a k-fold map's
 * turned seats compare fairly.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bottleneck, clearance } from '../src/mapFairness';
import { N } from '../src/world/GameMap';

/** Open ground with a wall across it along direction (ux, uz), holed by a gap `w` tiles wide; the width it reads. */
function gapAcross(ux: number, uz: number, w: number) {
  // the centre on a tile's middle, so an odd gap is a whole number of tiles straight across
  const c = N / 2 + 0.5,
    len = Math.hypot(ux, uz);
  // the wall's normal is the walk's direction: a band 3 tiles thick through the middle, open within w/2 of the centre
  const free = (x: number, z: number) => {
    if (x < 0 || z < 0 || x >= N || z >= N) return false;
    const px = x + 0.5 - c,
      pz = z + 0.5 - c;
    const across = (px * ux + pz * uz) / len,
      along = (-px * uz + pz * ux) / len;
    return Math.abs(across) > 1.5 || Math.abs(along) < w / 2;
  };
  const at = (k: number) => {
    const x = Math.floor(c + (k * ux) / len),
      z = Math.floor(c + (k * uz) / len);
    return [z * N + x];
  };
  return bottleneck(clearance(free), at(-30), at(30))!;
}

// a slant's walk zigzags across the gap on the grid, as a walker's does: it reads up to mapcheck's floor for gaps
// (1.5 tiles, tools/fastsim/fairness.mjs) narrower; straight and diagonal read true
test('a gap reads its width straight and diagonal, and at a slant within the floor', () => {
  for (const w of [5, 9]) {
    const reads = [gapAcross(1, 0, w), gapAcross(1, 1, w), gapAcross(2, 1, w), gapAcross(1, 2, w)];
    assert.equal(reads[0], w);
    assert.ok(Math.abs(reads[1] - w) <= 0.5, `a ${w}-tile gap reads ${reads}`);
    for (const r of reads.slice(2)) assert.ok(Math.abs(r - w) <= 1.5, `a ${w}-tile gap reads ${reads}`);
  }
});
