/**
 * The Vale's Warcraft homage (docs/MAP-HOMAGES.md): a Mending Spring on each half's hill that mends anyone beside it,
 * foes included, switched off by `vale:-spring`; the Fold Doors, a pair of arches each stepping out of the other
 * (`vale:-doors`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap, N } from '../src/world/GameMap';
import { NEUTRAL } from '../src/core/defs';
import { SPRING } from '../src/core/Springs';
import { orderCmd } from '../src/core/Commands';
import { DOOR } from '../src/core/Doors';
import { TILE } from '../src/world/GameMap';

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

test('the Vale sets a Fold Door in each north lane, the pair turned half round, in a cleared ring; vale:-doors takes them away', () => {
  for (const seed of [7, 100])
    for (const layout of [0, 3, 7, 96, 1234, 9999]) {
      const m = new GameMap(seed, 2, layout, 'vale');
      assert.equal(m.doors.length, 2, `${seed}/${layout}`);
      const [a, b] = m.doors;
      assert.deepEqual([b.tx, b.tz], [N - 2 - a.tx, N - 2 - a.tz]);
      for (const d of m.doors) for (let z = d.tz - 2; z < d.tz + 4; z++) for (let x = d.tx - 2; x < d.tx + 4; x++) assert.ok(m.woodFree(x, z) && !m.road[z * N + x]);
    }
  assert.equal(new GameMap(7, 2, 0, 'vale', ['doors']).doors.length, 0);
});

test('a unit standing still at a Fold Door steps out of its twin; one walking past does not, and one come through stays', () => {
  const s = scenario({ map: 'vale', neutrals: true });
  const [a, b] = s.buildings(NEUTRAL as never, 'door').sort((p, q) => p.tz - q.tz || p.tx - q.tx);
  const at = (u: { pos: { x: number; z: number } }, d: typeof a) => d.distTo(u.pos.x, u.pos.z) <= DOOR.reach * TILE;
  // one stands at the near arch; another walks on past it
  const stay = s.spawn('melee', 0, b.cx, b.cz + 2 * TILE);
  // and a band beside it, all to go in the same tick (finding each a way out mustn't lose the rest)
  const band = [-1, 1, 2].map((k) => s.spawn('ranged', 0, b.cx + k * TILE, b.cz + 3 * TILE));
  const pass = s.spawn('melee', 0, b.cx - 3 * TILE, b.cz + 2 * TILE);
  s.order(0, [pass], { type: 'move', x: b.cx + 12 * TILE, z: b.cz + 2 * TILE });
  s.step(DOOR.wait - 1);
  assert.ok(at(stay, b), 'still waiting');
  // (the economy tick looks once a second)
  s.step(2.5);
  assert.ok(at(stay, a), 'out of the twin');
  assert.ok(band.every((u) => at(u, a)), 'the band with it');
  assert.ok(!at(pass, a), 'the walker went on');
  // standing at the far arch it came out of, it does not go back
  s.step(DOOR.wait * 3);
  assert.ok(at(stay, a), 'stays');
  // walked away and back, it may go again
  s.order(0, [stay], { type: 'move', x: a.cx, z: a.cz + 8 * TILE });
  s.step(6);
  s.order(0, [stay], { type: 'move', x: a.cx, z: a.cz + 2 * TILE });
  s.step(6 + DOOR.wait + 1);
  assert.ok(at(stay, b), 'back through');
  s.dispose();
});
