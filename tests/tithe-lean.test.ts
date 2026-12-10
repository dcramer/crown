/**
 * The Tithefields' Company of Heroes homage (docs/MAP-HOMAGES.md, Bocage and Craters): the hedgerows between the lanes
 * are earth banks, walked round and shot over, and the last war's craters lie in the fields; beside a bank or in a
 * crater a Company man is in cover (Company.ts). `tithe:-bocage` makes them the old hedgerows of trees again.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameMap, N } from '../src/world/GameMap';

/** Every run of crater tiles' middle. */
function craterMids(m: GameMap) {
  const seen = new Uint8Array(N * N),
    out: [number, number][] = [];
  for (let i = 0; i < N * N; i++) {
    if (!m.craters[i] || seen[i]) continue;
    let sx = 0,
      sz = 0,
      n = 0;
    const run = [i];
    seen[i] = 1;
    while (run.length) {
      const t = run.pop()!;
      sx += t % N;
      sz += (t / N) | 0;
      n++;
      for (const u of [t - 1, t + 1, t - N, t + N]) if (u >= 0 && u < N * N && m.craters[u] && !seen[u] && Math.abs((u % N) - (t % N)) <= 1) (seen[u] = 1), run.push(u);
    }
    out.push([sx / n, sz / n]);
  }
  return out;
}

test('the Tithefields lay Bocage and sixteen craters, turned half round; nothing walks a bank, a crater is open ground, and neither lies on a site', () => {
  for (const seed of [7, 100])
    for (const layout of [0, 4, 96, 9999]) {
      const m = new GameMap(seed, 8, layout, 'tithe');
      let banks = 0;
      for (let i = 0; i < N * N; i++) {
        const x = i % N,
          z = (i / N) | 0,
          j = (N - 1 - z) * N + (N - 1 - x);
        assert.equal(m.banks[i], m.banks[j], `bank at ${x},${z} unturned`);
        assert.equal(m.craters[i], m.craters[j], `crater at ${x},${z} unturned`);
        if (m.banks[i]) {
          banks++;
          assert.ok(!m.landFree(x, z) && !m.woodFree(x, z) && !m.trees[i] && !m.road[i], `walkable bank at ${x},${z}`);
        }
        if (m.craters[i]) assert.ok(m.landFree(x, z), `crater at ${x},${z} is not open ground`);
      }
      assert.ok(banks >= 100, `${seed}/${layout}: ${banks} bank tiles`);
      assert.equal(craterMids(m).length, 16, `${seed}/${layout}`);
      const sites = [...m.starts.map((p) => ({ ...p, s: 4 })), ...m.mines.map((p) => ({ ...p, s: 3 })), ...m.villages.map((p) => ({ ...p, s: 3 })), ...m.leys.map((p) => ({ ...p, s: 2 })), ...m.ruins.map((p) => ({ ...p, s: 2 })), ...m.lairs.map((p) => ({ ...p, s: 3 }))];
      for (const p of sites)
        for (let z = p.tz; z < p.tz + p.s; z++) for (let x = p.tx; x < p.tx + p.s; x++) assert.ok(!m.banks[z * N + x] && !m.craters[z * N + x], `${seed}/${layout}: a bank or crater under the site at ${p.tx},${p.tz}`);
    }
});

test('tithe:-bocage: the hedgerows are trees again and the craters are gone', () => {
  const on = new GameMap(7, 8, 0, 'tithe'),
    off = new GameMap(7, 8, 0, 'tithe', ['bocage']);
  for (let i = 0; i < N * N; i++) {
    assert.equal(off.banks[i], 0);
    assert.equal(off.craters[i], 0);
    if (on.banks[i]) assert.ok(off.trees[i] && !off.occupied[i], 'a bank tile is not a tree with the switch off');
  }
});
