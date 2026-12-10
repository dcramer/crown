/**
 * The Long Ice's Supreme Commander homage (docs/MAP-HOMAGES.md, the mass points): a row of Shallow Seams, small veins,
 * on each side's line from its corner to the middle, switched off by `longice:-shallow`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap, N } from '../src/world/GameMap';
import { SHALLOW } from '../src/world/longice';
import { NEUTRAL, VEIN } from '../src/core/defs';

test('the Long Ice lays three Shallow Seams in a row on each side, on its own line, turned half round; longice:-shallow takes them away', () => {
  for (const seed of [7, 100, 12345])
    for (const layout of [0, 4, 9]) {
      const m = new GameMap(seed, 4, layout, 'longice');
      assert.equal(m.shallow.length, 6, `${seed}/${layout}`);
      for (let k = 0; k < 6; k += 2) {
        const [a, b] = [m.shallow[k], m.shallow[k + 1]];
        assert.equal(a.tx + a.tz, N - 3, 'on the line between the corner and the middle');
        assert.deepEqual([b.tx, b.tz], [N - 3 - a.tx, N - 3 - a.tz]);
        for (const s of [a, b]) {
          assert.ok(m.mines.some((v) => v.tx === s.tx && v.tz === s.tz && v.gold === SHALLOW));
          for (let z = s.tz; z < s.tz + 3; z++) for (let x = s.tx; x < s.tx + 3; x++) assert.equal(m.trees[z * N + x], 0);
        }
      }
    }
  const on = new GameMap(7, 4, 0, 'longice'),
    off = new GameMap(7, 4, 0, 'longice', ['shallow']);
  assert.equal(on.mines.length - off.mines.length, 6);
  assert.equal(off.shallow.length, 0);
});

test('a Shallow Seam is a vein with a fifth of the gold', () => {
  const s = scenario({ map: 'longice', sides: ['crown', 'horn', 'wild', 'well'] });
  const at = s.game.map.shallow[0];
  const v = s.buildings(NEUTRAL as never, 'goldmine').find((b) => b.tx === at.tx && b.tz === at.tz)!;
  assert.ok(v, 'a vein stands on the seam');
  assert.ok(v.gold > 0 && v.gold <= SHALLOW * Math.max(1, VEIN.scale), `${v.gold} gold`);
  s.dispose();
});
