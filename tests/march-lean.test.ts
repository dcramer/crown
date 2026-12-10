/**
 * The Drowned March's Warcraft II homage (docs/MAP-HOMAGES.md, the oil patches): Black Seeps, ley sites standing in the
 * shallows, one in each home moat and one on each end of the crease, switched off by `march:-seeps`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap, Ground, N } from '../src/world/GameMap';
import { NEUTRAL } from '../src/core/defs';
import { TILE } from '../src/world/GameMap';

test('the Drowned March sets four Black Seeps in the shallows, by the bank, turned half round; march:-seeps takes them away', () => {
  for (const seed of [7, 100, 12345])
    for (const layout of [0, 4, 9, 96, 1234, 9999]) {
      const m = new GameMap(seed, 2, layout, 'march');
      assert.equal(m.seeps.length, 4, `${seed}/${layout}`);
      for (let k = 0; k < 4; k += 2) assert.deepEqual([m.seeps[k + 1].tx, m.seeps[k + 1].tz], [N - 2 - m.seeps[k].tx, N - 2 - m.seeps[k].tz]);
      for (const s of m.seeps) {
        assert.ok(m.leys.some((l) => l.tx === s.tx && l.tz === s.tz), 'a ley site');
        for (let z = s.tz; z < s.tz + 2; z++) for (let x = s.tx; x < s.tx + 2; x++) assert.equal(m.ground[z * N + x], Ground.Shallow);
      }
    }
  const on = new GameMap(7, 2, 0, 'march'),
    off = new GameMap(7, 2, 0, 'march', ['seeps']);
  assert.equal(off.seeps.length, 0);
  assert.equal(off.leys.length, on.leys.length - 4);
});

test('a worker raises its people\'s ley well on a Black Seep from the bank', () => {
  // (the Gnash raise theirs their own way: Gnash.ts)
  for (const faction of ['crown', 'well', 'wild'] as const) {
    const s = scenario({ map: 'march', sides: [faction, 'crown'], neutrals: true });
    const seep = s.game.map.seeps[0];
    const site = s.buildings(NEUTRAL as never, 'leystone').find((b) => b.tx === seep.tx && b.tz === seep.tz)!;
    assert.ok(site, 'a ley stone on the seep');
    s.player(0).gold = 5000;
    const w = s.spawn(s.units(0).find((u) => u.isWorker)!.key, 0, site.cx, site.cz - 2 * TILE);
    s.order(0, [w], { type: 'build', key: 'leywell', tx: seep.tx, tz: seep.tz });
    s.until(() => s.buildings(0, 'leywell').some((b) => b.tx === seep.tx && b.tz === seep.tz && b.built), 120, `${faction}'s well on the seep`);
    s.dispose();
  }
});
