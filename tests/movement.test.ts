import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, tc, toTile, TILE, N } from './scenario';
import { moveCmd } from '../src/core/Commands';
import { dhypot } from '../src/core/dmath';
import type { Unit } from '../src/entities/Unit';

const near = (u: Unit, x: number, z: number, r: number) => dhypot(u.pos.x - x, u.pos.z - z) <= r;

test('a soldier ordered across open ground gets there, at about its own pace', () => {
  const s = scenario();
  const h = s.home(0);
  const c = s.clearing(24, 6, h.x + 40, h.z);
  const a = s.spawn('melee', 0, tc(c.tx), tc(c.tz + 3));
  const to = { x: tc(c.tx + 22), z: tc(c.tz + 3) };
  s.order(0, [a], { type: 'move', ...to });
  const took = s.until(() => !a.moving && near(a, to.x, to.z, TILE), 60, 'arrival');
  const straight = (22 * TILE) / (a.def.speed * TILE);
  assert.ok(took < straight * 1.6, `took ${took.toFixed(1)} s for a ${straight.toFixed(1)} s walk`);
  assert.equal(a.moving, false);
  s.dispose();
});

test('a wall across the way: the path goes round it, never through', () => {
  const s = scenario({ map: 'waste' });
  const h = s.home(0);
  const c = s.clearing(24, 21, h.x + 40, h.z);
  // a wall down the middle of the clearing, open only at its far end
  const wx = c.tx + 12;
  const wall = new Set<number>();
  for (let tz = c.tz; tz < c.tz + 18; tz++) {
    s.building('wall', 0, wx, tz);
    wall.add(tz * N + wx);
  }
  const a = s.spawn('melee', 0, tc(c.tx + 4), tc(c.tz + 4));
  const to = { x: tc(c.tx + 20), z: tc(c.tz + 4) };
  s.order(0, [a], { type: 'move', ...to });
  let through = 0;
  s.until(() => {
    if (wall.has(toTile(a.pos.z) * N + toTile(a.pos.x))) through++;
    return near(a, to.x, to.z, TILE);
  }, 90, 'arrival round the wall');
  assert.equal(through, 0, 'stood on a wall tile');
  // the way round passes the wall's open end
  assert.ok(s.game.time > (16 * TILE) / (a.def.speed * TILE), 'too quick to have gone round');
  s.dispose();
});

test('a group move: everyone arrives, spread in a formation rather than piled on one spot', () => {
  const s = scenario({ map: 'waste' });
  const h = s.home(0);
  const c = s.clearing(30, 12, h.x + 40, h.z);
  const units = Array.from({ length: 9 }, (_, i) => s.spawn(i < 6 ? 'melee' : 'ranged', 0, tc(c.tx + 2 + (i % 3)), tc(c.tz + 4 + Math.floor(i / 3))));
  const to = { x: tc(c.tx + 24), z: tc(c.tz + 6) };
  s.issue(0, moveCmd(units, to.x, to.z, 'move'));
  s.until(() => units.every((u) => !u.moving && near(u, to.x, to.z, 8 * TILE)), 60, 'the group arriving');
  for (let i = 0; i < units.length; i++)
    for (let j = i + 1; j < units.length; j++) assert.ok(dhypot(units[i].pos.x - units[j].pos.x, units[i].pos.z - units[j].pos.z) > 0.5, 'two soldiers on one spot');
  // fighters take the front rank (nearer the destination's far side) and archers fall in behind
  const front = (u: Unit) => u.pos.x;
  const melee = units.filter((u) => u.key === 'melee'),
    ranged = units.filter((u) => u.key === 'ranged');
  assert.ok(Math.max(...ranged.map(front)) <= Math.max(...melee.map(front)), 'archers ahead of the line');
  s.dispose();
});

test('ordered into the sea: the unit walks to the shore and stops, it does not hang or throw', () => {
  const s = scenario();
  const m = s.game.map;
  let water = -1;
  for (let i = 0; i < N * N && water < 0; i++) if (!m.landFree(i % N, Math.floor(i / N)) && m.inBounds(i % N, Math.floor(i / N)) && m.ground[i] === 3) water = i;
  assert.ok(water >= 0, 'this map has water');
  const a = s.spawn('melee', 0, s.home(0).x + 20, s.home(0).z);
  s.order(0, [a], { type: 'move', x: tc(water % N), z: tc(Math.floor(water / N)) });
  s.step(90);
  assert.equal(m.landFree(toTile(a.pos.x), toTile(a.pos.z)) || m.isLandTile(toTile(a.pos.x), toTile(a.pos.z)), true, 'walked into the water');
  s.dispose();
});

test('stop clears the order and the path', () => {
  const s = scenario();
  const a = s.spawn('melee', 0, s.home(0).x + 20, s.home(0).z);
  s.order(0, [a], { type: 'move', x: a.pos.x + 40, z: a.pos.z });
  s.step(0.5);
  assert.equal(a.moving, true);
  s.issue(0, { k: 'stop', u: [a.id] });
  const at = a.pos.clone();
  s.step(1);
  assert.equal(a.order.type, 'idle');
  assert.ok(dhypot(a.pos.x - at.x, a.pos.z - at.z) < 1, 'kept walking');
  s.dispose();
});

/**
 * The march from one side of a map to the other, 70% of the way to the foe's hall, for `n` soldiers of mixed kinds.
 * Buildings go up and come down far off as they march (an opponent at work), so the map changes under the group's
 * field all the way: that once sent the group round the Winterfold's mere on a capped search that stopped at the shore.
 */
function crossing(map: 'winter' | 'vale', n: number) {
  const s = scenario({ map, sides: ['well', 'horn'], seed: 9 });
  const g = s.game;
  const h0 = s.home(0),
    h1 = s.home(1);
  const kinds = ['melee', 'ranged', 'cavalry', 'melee', 'siege'] as const;
  const units = Array.from({ length: n }, (_, i) => s.spawn(kinds[i % kinds.length], 0, h0.x + 12 + (i % 10) * 1.5, h0.z - 10 - Math.floor(i / 10) * 1.5));
  const to = s.land(h0.x + (h1.x - h0.x) * 0.7, h0.z + (h1.z - h0.z) * 0.7);
  if (n >= 3) s.issue(0, moveCmd(units, to.x, to.z, 'move'));
  else s.order(0, units, { type: 'move', ...to });
  const site = s.site(1, 'farm', h1.x - 20, h1.z);
  const v0 = g.map.version;
  let farm: ReturnType<typeof s.building> | null = null;
  s.until(() => {
    if (Math.round(g.time * 30) % (15 * 30) === 0) {
      if (farm) farm.damage(farm.hp + 1, null);
      else farm = s.building('farm', 1, site.tx, site.tz);
      if (farm?.dead) farm = null;
    }
    return units.every((u) => !u.moving);
  }, 600, 'the march ending');
  assert.ok(g.map.version - v0 >= 10, `the map changed ${g.map.version - v0} times on the way`);
  const short = units.filter((u) => dhypot(u.pos.x - to.x, u.pos.z - to.z) > 14 * TILE);
  assert.equal(short.length, 0, `${short.length} of ${n} stopped short: ${short.map((u) => `${u.key} at ${Math.round(dhypot(u.pos.x - to.x, u.pos.z - to.z))}`).join(', ')}`);
  s.dispose();
}

test('a big group sent across the Winterfold goes round the mere and arrives, though the map changes on the way', () => crossing('winter', 40));
test('a lone soldier sent across the Winterfold goes the whole way round the mere', () => crossing('winter', 1));
test('a big group sent across the Vale arrives', () => crossing('vale', 40));
