/**
 * The Crowned Ring's Age of Mythology homage (docs/MAP-HOMAGES.md): a Relic Shrine by the shore in each sector, held as
 * the Moot's are (Shrines.ts), switched off by `ring:-shrines`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap, N } from '../src/world/GameMap';
import { NEUTRAL } from '../src/core/defs';

test('the Ring stands a Relic Shrine by the shore in every sector, on open land; ring:-shrines takes them away', () => {
  for (const n of [3, 5, 8])
    for (const layout of [0, 7]) {
      const m = new GameMap(7, n, layout, 'ring');
      assert.equal(m.shrines.length, n, `${n} sides, layout ${layout}`);
      for (const s of m.shrines) {
        for (let z = s.tz; z < s.tz + 2; z++) for (let x = s.tx; x < s.tx + 2; x++) assert.ok(m.landFree(x, z), `${x},${z} open land`);
        const r = Math.hypot(s.tx + 1 - N / 2, s.tz + 1 - N / 2);
        assert.ok(r > 20 && r < 40, `by the lake: ${r.toFixed(1)} from the middle`);
      }
    }
  assert.equal(new GameMap(7, 4, 0, 'ring', ['shrines']).shrines.length, 0);
});

test('a Ring shrine is held by whoever stands at it alone', () => {
  const s = scenario({ map: 'ring', sides: ['crown', 'horn', 'wild', 'well'] });
  const sh = s.buildings(NEUTRAL as never, 'shrine')[0];
  s.spawn('melee', 1, sh.cx + 2, sh.cz);
  s.step(3);
  assert.equal(s.game.sites.shrines!.holder(sh), 1);
  s.dispose();
});
