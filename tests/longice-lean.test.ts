/**
 * The Long Ice's Supreme Commander homage (docs/MAP-HOMAGES.md, the mass points): a row of Shallow Seams, small veins,
 * on each side's line from its corner to the middle, switched off by `longice:-shallow`; the Old Battlefield's wrecks,
 * stripped by workers standing beside them (`longice:-wrecks`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap, N } from '../src/world/GameMap';
import { SHALLOW } from '../src/world/longice';
import { NEUTRAL, VEIN } from '../src/core/defs';
import { WRECK } from '../src/core/Wrecks';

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

test('the Old Battlefield lays three wrecks in each quarter along the bank, each with its three twins; longice:-wrecks takes them away', () => {
  const M = N - 1;
  for (const seed of [7, 100, 12345])
    for (const layout of [0, 5, 9]) {
      const m = new GameMap(seed, 4, layout, 'longice');
      assert.equal(m.wrecks.length, 12, `seed ${seed} layout ${layout}`);
      for (let i = 0; i < 12; i += 4) {
        const [a, h, r, rh] = m.wrecks.slice(i, i + 4);
        assert.deepEqual([h.tx, h.tz, r.tx, r.tz, rh.tx, rh.tz], [M - 1 - a.tx, M - 1 - a.tz, M - 1 - a.tz, M - 1 - a.tx, a.tz, a.tx]);
        assert.ok([h, r, rh].every((w) => w.gold === a.gold));
      }
      for (const w of m.wrecks) for (let z = w.tz; z < w.tz + 2; z++) for (let x = w.tx; x < w.tx + 2; x++) assert.ok(m.landFree(x, z), `${x},${z}`);
    }
  assert.equal(new GameMap(7, 4, 0, 'longice', ['wrecks']).wrecks.length, 0);
});

test("workers beside a wreck strip it for their side, the Council's twice as fast; a foe there stops them; stripped bare, it is gone", () => {
  const s = scenario({ map: 'longice', sides: ['crown', 'horn', 'wild', 'well'] });
  const wrecks = s.buildings(NEUTRAL as never, 'wreck');
  assert.equal(wrecks.length, 12);
  const [a, b] = wrecks;
  const before = a.gold;
  for (const k of [1, -1]) s.spawn('worker', 0, a.cx + k * 2.6, a.cz);
  s.spawn('worker', 3, b.cx + 2.6, b.cz);
  s.step(10);
  const took = before - a.gold;
  assert.ok(Math.abs(took - 2 * WRECK.rate * 10) < WRECK.rate, `two workers took ${took}`);
  assert.ok(Math.abs(b.gold - a.gold) < WRECK.rate, `one Ingeneer strips as fast as two others: ${before - b.gold} against ${took}`);
  // a foe beside it: nobody strips it
  s.spawn('melee', 1, a.cx, a.cz + 2.6);
  const held = a.gold;
  s.step(5);
  assert.equal(a.gold, held);
  // stripped bare, it is gone
  b.gold = 5;
  s.step(3);
  assert.ok(b.dead);
  s.dispose();
});
