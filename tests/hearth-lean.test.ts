/**
 * The Hearthmouth's StarCraft nod (docs/MAP-HOMAGES.md): the Hearth floor's veins are Bright Seams, switched off by
 * `hearth:-seams`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap } from '../src/world/GameMap';
import { HEARTH } from '../src/world/hearthmouth';
import { SEAM, seamYield } from '../src/core/Seams';
import { NEUTRAL } from '../src/core/defs';

test("the Hearth floor's veins, and only they, are Bright Seams; hearth:-seams makes them plain", () => {
  for (const layout of [0, 2, 9]) {
    const m = new GameMap(7, 8, layout, 'hearth');
    const inside = m.mines.filter((v) => Math.hypot(v.tx + 1.5 - 128, v.tz + 1.5 - 128) < HEARTH.wall);
    assert.equal(inside.length, 8, `layout ${layout}: one Hearth vein a valley`);
    assert.deepEqual(m.seams, inside.map(({ tx, tz }) => ({ tx, tz })));
  }
  assert.equal(new GameMap(7, 8, 0, 'hearth', ['seams']).seams.length, 0);
  const s = scenario({ map: 'hearth', sides: ['crown', 'horn', 'wild', 'well', 'rime', 'coin', 'crown', 'horn'] });
  const veins = s.buildings(NEUTRAL as never, 'goldmine');
  assert.equal(veins.filter((v) => seamYield(s.game, v) === SEAM.yield).length, 8);
  s.dispose();
});
