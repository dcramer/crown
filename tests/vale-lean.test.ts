/**
 * The Vale's Warcraft homage (docs/MAP-HOMAGES.md): a Mending Spring on each half's hill that mends anyone beside it,
 * foes included, switched off by `vale:-spring`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap, N } from '../src/world/GameMap';
import { NEUTRAL } from '../src/core/defs';
import { SPRING } from '../src/core/Springs';
import { orderCmd } from '../src/core/Commands';

test('the Vale has a Mending Spring on each hill, turned half round, on open ground; vale:-spring takes them away', () => {
  for (let layout = 0; layout < 12; layout++) {
    const m = new GameMap(7, 2, layout, 'vale');
    assert.equal(m.springs.length, 2);
    const [a, b] = m.springs;
    assert.deepEqual([b.tx, b.tz], [N - 2 - a.tx, N - 2 - a.tz]);
    const sites = [...m.mines.map((v) => ({ ...v, s: 3 })), ...m.villages.map((v) => ({ ...v, s: 3 })), ...m.leys.map((v) => ({ ...v, s: 2 })), ...m.lairs.map((v) => ({ ...v, s: 3 })), ...m.ruins.map((v) => ({ ...v, s: 2 }))];
    for (const sp of m.springs) {
      for (let z = sp.tz; z < sp.tz + 2; z++) for (let x = sp.tx; x < sp.tx + 2; x++) assert.ok(m.landFree(x, z) && !m.road[z * N + x], `layout ${layout}: spring tile ${x},${z} is open land off the road`);
      for (const o of sites) assert.ok(o.tx >= sp.tx + 3 || o.tx + o.s + 1 <= sp.tx || o.tz >= sp.tz + 3 || o.tz + o.s + 1 <= sp.tz, `layout ${layout}: a site at ${o.tx},${o.tz} crowds the spring`);
    }
  }
  const off = scenario({ featuresOff: ['spring'] });
  assert.equal(off.buildings(NEUTRAL as never, 'spring').length, 0);
  off.dispose();
});

test("a Mending Spring mends every side's units beside it, and none beyond its reach", () => {
  const s = scenario();
  const sp = s.buildings(NEUTRAL as never, 'spring')[0];
  const ours = s.spawn('melee', 0, sp.cx + 4, sp.cz),
    theirs = s.spawn('melee', 1, sp.cx - 4, sp.cz),
    far = s.spawn('melee', 0, sp.cx + (SPRING.reach + 6) * 2, sp.cz);
  s.game.apply(0, orderCmd([ours, far], { type: 'standGround' }));
  s.game.apply(1, orderCmd([theirs], { type: 'standGround' }));
  // (far enough apart that they don't fight: one each side of the basin, hurt)
  for (const u of [ours, theirs, far]) u.hp = Math.floor(u.maxHp / 3);
  const before = [ours.hp, theirs.hp, far.hp];
  s.step(4);
  assert.ok(ours.hp >= before[0] + SPRING.hp * 3, `ours mended ${ours.hp - before[0]}`);
  assert.ok(theirs.hp >= before[1] + SPRING.hp * 3, `the foe's mended ${theirs.hp - before[1]}`);
  assert.ok(far.hp <= before[2] + 1, `out of reach mended ${far.hp - before[2]}`);
  s.dispose();
});
