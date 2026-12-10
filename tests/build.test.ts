import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, N, TILE } from './scenario';
import { buildingDef, NEUTRAL } from '../src/core/defs';
import { Building } from '../src/entities/Building';

test('placement: open level ground yes; off the map, on water or on another building no', () => {
  const s = scenario();
  const g = s.game;
  const h = s.home(0);
  const c = s.site(0, 'farm', h.x, h.z + 24);
  assert.ok(g.canPlace(0, 'farm', c.tx, c.tz));
  assert.equal(g.canPlace(0, 'farm', -1, 5), false);
  assert.equal(g.canPlace(0, 'farm', N - 1, 5), false);
  const m = g.map;
  let water = -1;
  for (let i = 0; i < N * N && water < 0; i++) if (m.ground[i] === 3) water = i;
  assert.equal(g.canPlace(0, 'farm', water % N, Math.floor(water / N)), false, 'on water');
  s.building('farm', 0, c.tx, c.tz);
  assert.equal(g.canPlace(0, 'farm', c.tx, c.tz), false, 'on a farm');
  assert.equal(g.canPlace(0, 'farm', c.tx + 1, c.tz), false, 'half on a farm');
  s.dispose();
});

test('a worker raises a farm: paid once, built in its time, and the supply rises', () => {
  const s = scenario();
  const p = s.player(0);
  const h = s.home(0);
  const w = s.units(0, 'worker').find((u) => u.order.type === 'idle')!;
  const c = s.site(0, 'farm', h.x, h.z + 24);
  const d = buildingDef(p.faction, 'farm');
  p.harvestBonus = 0;
  const gold = p.gold,
    cap = p.foodCap;
  s.order(0, [w], { type: 'build', key: 'farm', tx: c.tx, tz: c.tz });
  s.until(() => s.buildings(0, 'farm').length === 1, 30, 'the site laid');
  assert.equal(p.gold, gold - d.cost.gold);
  const farm = s.buildings(0, 'farm')[0];
  assert.equal(farm.built, false);
  s.until(() => farm.built, d.time * 2 + 10, 'the farm finished');
  assert.equal(p.gold, gold - d.cost.gold, 'paid twice');
  s.step(0.1);
  assert.equal(p.foodCap, cap + (d.food ?? 0));
  s.dispose();
});

test('a builder on the far corner of a corner tile beside its site steps in and lays it, not stands there for good', () => {
  // the pathfinder counts the tile as arrived; its far corner is past the 1.2-tile reach (imperious #1, seed 101)
  const s = scenario();
  const h = s.home(0);
  const w = s.units(0, 'worker').find((u) => u.order.type === 'idle')!;
  const c = s.site(0, 'farm', h.x, h.z + 24);
  w.pos.set((c.tx - 1) * TILE + 0.1, w.pos.y, (c.tz - 1) * TILE + 0.1);
  s.order(0, [w], { type: 'build', key: 'farm', tx: c.tx, tz: c.tz });
  s.until(() => s.buildings(0, 'farm').length === 1, 6, 'the site laid');
  s.dispose();
});

test('a cancelled site refunds three quarters, and its builder does not lay it again', () => {
  const s = scenario();
  const p = s.player(0);
  p.harvestBonus = 0; // no income, so the treasury moves only by what is paid and refunded
  const h = s.home(0);
  const w = s.units(0, 'worker').find((u) => u.order.type === 'idle')!;
  const c = s.site(0, 'barracks', h.x, h.z + 24);
  const d = buildingDef(p.faction, 'barracks');
  s.order(0, [w], { type: 'build', key: 'barracks', tx: c.tx, tz: c.tz });
  s.until(() => s.buildings(0, 'barracks').length === 1, 30, 'the site laid');
  s.step(2);
  const gold = p.gold;
  s.issue(0, { k: 'cancelBuild', b: s.buildings(0, 'barracks')[0].id });
  assert.equal(p.gold, gold + Math.floor(d.cost.gold * 0.75));
  s.step(5);
  assert.equal(s.buildings(0, 'barracks').length, 0, 'the site was laid again');
  assert.equal(p.gold, gold + Math.floor(d.cost.gold * 0.75), 'paid for it again');
  assert.notEqual(w.order.type, 'build');
  s.dispose();
});

test('the sim keeps the build rules, not just the menu: soldiers, foreign and locked buildings are refused', () => {
  const s = scenario();
  const p = s.player(0);
  p.gold = 50000;
  p.harvestBonus = 0;
  const h = s.home(0);
  const w = s.units(0, 'worker').find((u) => u.order.type === 'idle')!;
  const soldier = s.spawn('melee', 0, h.x + 20, h.z + 20);
  const tries: [typeof w, Parameters<typeof s.site>[1]][] = [
    [soldier, 'farm'], // not a worker
    [w, 'goldmine'], // nobody builds a vein
    [w, 'castle'], // not in any people's menu (it is upgraded to)
    [w, 'stables'], // needs a keep
  ];
  for (const [u, key] of tries) {
    const c = s.site(0, 'farm', h.x, h.z + 24);
    s.order(0, [u], { type: 'build', key, tx: c.tx, tz: c.tz });
    s.step(15);
    assert.equal(s.buildings(0).filter((b) => !b.built).length, 0, `${u.key} laid a ${key}`);
  }
  assert.equal(p.gold, 50000);
  s.dispose();
});

test('mine works go only on a vein; a hall keeps its distance from one', () => {
  // (a people whose works stand on the vein: the Empire's camp goes beside it)
  const s = scenario({ sides: ['wild', 'horn'] });
  const g = s.game;
  const vein = g.entities.find((e): e is Building => e instanceof Building && e.key === 'goldmine' && !e.dead && e.team === NEUTRAL && e.gold > 0)!;
  assert.ok(vein);
  assert.ok(g.canPlace(0, 'mineworks', vein.tx, vein.tz));
  assert.equal(g.canPlace(0, 'mineworks', vein.tx + 5, vein.tz + 5), false);
  // a hall right beside the vein
  let near = false;
  for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) if (g.canPlace(0, 'hall', vein.tx + dx, vein.tz + dz)) near = true;
  assert.equal(near, false);
  s.dispose();
});
