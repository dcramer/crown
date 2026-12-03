import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { buildingDef, RESEARCH, unitDef } from '../src/core/defs';

/** A side with a barracks, a smith and a mill beside its hall, and gold to spare. */
function base(sides: Parameters<typeof scenario>[0] = {}) {
  const s = scenario(sides);
  const h = s.home(0);
  const p = s.player(0);
  p.gold = 50000;
  p.oil = 5000;
  const at = (key: Parameters<typeof s.site>[1], dx: number) => {
    const c = s.site(0, key, h.x + dx, h.z + 24);
    return s.building(key, 0, c.tx, c.tz);
  };
  const barracks = at('barracks', -16),
    smith = at('smith', 0),
    farm = at('farm', 16);
  return { s, p, barracks, smith, farm, hall: s.buildings(0, 'hall')[0] };
}

test('training: the cost is paid up front, the soldier walks out after its time', () => {
  const { s, p, barracks } = base();
  const d = unitDef(p.faction, 'melee');
  const gold = p.gold;
  assert.equal(s.issue(0, { k: 'queue', b: barracks.id, kind: 'unit', key: 'melee' }), null);
  assert.equal(p.gold, gold - d.cost.gold);
  const before = s.units(0, 'melee').length;
  s.step(d.time * 0.9);
  assert.equal(s.units(0, 'melee').length, before, 'out too early');
  s.step(d.time * 0.2);
  assert.equal(s.units(0, 'melee').length, before + 1);
  assert.equal(p.stats.unitsTrained, 1);
  s.dispose();
});

test('a queue holds five; cancelling refunds in full', () => {
  const { s, p, barracks } = base();
  for (let i = 0; i < 5; i++) assert.equal(s.issue(0, { k: 'queue', b: barracks.id, kind: 'unit', key: 'melee' }), null);
  const gold = p.gold;
  assert.notEqual(s.issue(0, { k: 'queue', b: barracks.id, kind: 'unit', key: 'melee' }), null, 'a sixth was taken');
  assert.equal(p.gold, gold);
  s.issue(0, { k: 'unqueue', b: barracks.id, i: 4 });
  assert.equal(p.gold, gold + unitDef(p.faction, 'melee').cost.gold);
  assert.equal(barracks.queue.length, 4);
  s.dispose();
});

test('a building trains only what it offers (a forged command can’t make a barracks raise a castle or a hall knights)', () => {
  const { s, p, barracks, hall, farm } = base();
  const gold = p.gold;
  assert.equal(s.issue(0, { k: 'queue', b: barracks.id, kind: 'unit', key: 'worker' }), 'Not here');
  assert.equal(s.issue(0, { k: 'queue', b: hall.id, kind: 'unit', key: 'melee' }), 'Not here');
  assert.equal(s.issue(0, { k: 'queue', b: farm.id, kind: 'upgrade', key: 'goldmine' }), 'Not here');
  assert.equal(s.issue(0, { k: 'queue', b: barracks.id, kind: 'research', key: 'melee1' }), 'Not here');
  assert.equal(p.gold, gold);
  s.dispose();
});

test('supply: training waits at the cap and goes on once a farm stands', () => {
  const { s, p, hall, farm } = base();
  farm.damage(farm.hp + 1, null);
  s.step(0.1);
  // fill the cap with workers
  const room = p.foodCap - p.foodUsed;
  assert.ok(room >= 0);
  for (let i = 0; i < room; i++) s.game.spawnUnit('worker', 0, p.faction, hall.cx + 12, hall.cz + 12);
  s.step(0.1);
  assert.equal(p.foodUsed, p.foodCap);
  s.issue(0, { k: 'queue', b: hall.id, kind: 'unit', key: 'worker' });
  s.step(unitDef(p.faction, 'worker').time * 2);
  assert.equal(hall.queue.length, 1, 'trained past the cap');
  assert.equal(hall.queue[0].started, false);
  const c = s.site(0, 'farm', hall.cx, hall.cz - 20);
  s.building('farm', 0, c.tx, c.tz);
  s.step(unitDef(p.faction, 'worker').time + 1);
  assert.equal(hall.queue.length, 0, 'still waiting with room to spare');
  s.dispose();
});

test('supply counts each people’s own price: a Wellwrought Tender takes none', () => {
  const { s, p, hall } = base({ sides: ['well', 'horn'] });
  for (let i = p.foodCap - p.foodUsed; i > 0; i--) s.game.spawnUnit('melee', 0, p.faction, hall.cx + 12, hall.cz + 12);
  s.step(0.1);
  assert.equal(unitDef('well', 'worker').food, 0);
  assert.equal(p.foodUsed, p.foodCap);
  s.issue(0, { k: 'queue', b: hall.id, kind: 'unit', key: 'worker' });
  s.step(unitDef('well', 'worker').time + 1);
  assert.equal(hall.queue.length, 0, 'a Tender waited for supply it does not use');
  s.dispose();
});

test('research: a second rank waits for the first, and the first lifts the soldier', () => {
  const { s, p, smith } = base();
  assert.equal(s.issue(0, { k: 'queue', b: smith.id, kind: 'research', key: 'melee2' }), 'Requirements not met');
  const before = p.unitStats(unitDef(p.faction, 'melee')).basic;
  assert.equal(s.issue(0, { k: 'queue', b: smith.id, kind: 'research', key: 'melee1' }), null);
  assert.equal(s.issue(0, { k: 'queue', b: smith.id, kind: 'research', key: 'melee1' }), 'Already researched', 'the same research twice');
  s.step(RESEARCH.melee1.time + 1);
  assert.ok(p.researched.has('melee1'));
  assert.ok(p.unitStats(unitDef(p.faction, 'melee')).basic > before, 'the research changed nothing');
  assert.equal(s.issue(0, { k: 'queue', b: smith.id, kind: 'research', key: 'melee2' }), null);
  s.dispose();
});

test('upgrading the hall: needs a barracks, takes its time, and the keep stands in its place', () => {
  // (the Tuskborn's: the Empire's Town Sentry also waits on the Feudal Age, tests/crown.test.ts)
  const { s, p, hall, barracks } = base({ sides: ['horn', 'crown'] });
  barracks.damage(barracks.hp + 1, null);
  s.step(0.1);
  assert.equal(s.issue(0, { k: 'queue', b: hall.id, kind: 'upgrade', key: 'keep' }), 'Requirements not met');
  const c = s.site(0, 'barracks', hall.cx - 20, hall.cz + 30);
  s.building('barracks', 0, c.tx, c.tz);
  assert.equal(s.issue(0, { k: 'queue', b: hall.id, kind: 'upgrade', key: 'keep' }), null);
  s.step(buildingDef(p.faction, 'keep').time + 1);
  assert.equal(hall.key, 'keep');
  assert.equal(p.tier(), 2);
  s.dispose();
});
