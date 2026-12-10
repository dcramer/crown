/**
 * The Sherds' StarCraft II homage (docs/MAP-HOMAGES.md): a Watching Stone either side of each shard's basin ramp,
 * held as the Winterfold's are (Stones.ts), switched off by `sherds:-stones`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap, N } from '../src/world/GameMap';
import { NEUTRAL } from '../src/core/defs';

test('the Sherds stand six Watching Stones on the shards\' rims, on open mesa ground, and sherds:-stones takes them away', () => {
  for (const layout of [0, 3, 7]) {
    const m = new GameMap(7, 6, layout, 'sherds');
    assert.equal(m.stones.length, 6);
    for (const s of m.stones) {
      const i = s.tz * N + s.tx;
      assert.ok(m.level[i] === 1 && m.landFree(s.tx, s.tz) && !m.road[i], `stone ${s.tx},${s.tz} on open mesa ground`);
    }
  }
  assert.equal(new GameMap(7, 6, 0, 'sherds', ['stones']).stones.length, 0);
});

test('a Sherds stone is held by whoever stands at it alone', () => {
  const s = scenario({ map: 'sherds', sides: ['crown', 'horn', 'wild', 'well', 'rime', 'coin'] });
  const g = s.game;
  const stone = s.buildings(NEUTRAL as never, 'watchstone')[0];
  s.step(1);
  assert.equal(g.sites.stones!.holder(stone), null);
  s.spawn('melee', 2, stone.cx + 2, stone.cz);
  s.step(2);
  assert.equal(g.sites.stones!.holder(stone), 2);
  s.dispose();
});
