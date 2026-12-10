import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { BUILD_MENU, REFINE, RESEARCH, UNITS, buildingDef, unitDef } from '../src/core/defs';
import { CLAWS } from '../src/core/Well';
import { WARD } from '../src/core/Ward';
import { TILE } from '../src/world/GameMap';
import { ASSIST } from '../src/core/Assist';
import { MARK2, leyPay, powered, siphon, undertow } from '../src/core/Well';
import { FOUNDRY, foundryOf } from '../src/core/Foundry';

test('a Mass Exactor yields by itself: no crew to staff it', () => {
  const s = scenario({ sides: ['well', 'crown'] });
  const d = buildingDef('well', 'mineworks');
  assert.equal(d.crew, 0);
  // how much is a balance number (docs/BALANCE.md); that it pays with nobody inside is the rule
  assert.ok((d.yields?.gold ?? 0) > 0, 'an Exactor yields with no crew');
  s.dispose();
});

test('Ingeneers assist a site: two raise it faster than one', () => {
  const time = (helpers: number) => {
    const s = scenario({ sides: ['well', 'crown'] });
    const p = s.player(0);
    p.gold = 20000;
    p.oil = 5000;
    const h = s.home(0);
    const c = s.site(0, 'conduit', h.x + 10, h.z + 10);
    const tenders = s.units(0, 'worker').filter((u) => !u.hidden).slice(0, helpers);
    assert.equal(tenders.length, helpers, 'not enough Ingeneers');
    s.order(0, tenders, { type: 'build', key: 'conduit', tx: c.tx, tz: c.tz });
    const t = s.until(() => s.buildings(0, 'conduit').some((b) => b.built), 120, 'the conduit');
    s.dispose();
    return t;
  };
  const one = time(1),
    three = time(3);
  assert.ok(three < one * 0.8, `three Ingeneers took ${three}s, one ${one}s`);
});

test('the Galvanic Colossus and the Ward Generator are the Council’s now, not the Lionguard’s', () => {
  assert.ok(BUILD_MENU.well.advanced.includes('colossus'));
  assert.ok(BUILD_MENU.well.advanced.includes('wardstone'));
  assert.ok(![...BUILD_MENU.crown.basic, ...BUILD_MENU.crown.advanced].includes('colossus'));
  assert.ok(![...BUILD_MENU.crown.basic, ...BUILD_MENU.crown.advanced].includes('wardstone'));
  assert.deepEqual(buildingDef('well', 'colossus').requires, ['castle']);
});

test('the Drawer is gone (harvesters are the Gnash’s)', () => {
  assert.ok(!('drawer' in UNITS));
});

/** A Council side with a Wrighting Floor (and its grid), nothing else rising. */
function council() {
  const s = scenario({ sides: ['well', 'crown'] });
  const p = s.player(0);
  const h = s.home(0);
  const c = s.site(0, 'barracks', h.x + 8, h.z + 8);
  const floor = s.building('barracks', 0, c.tx, c.tz);
  return { s, p, floor };
}

test('spend as you earn: a soldier pays as it trains, not up front', () => {
  const { s, p, floor } = council();
  p.gold = 5000;
  p.oil = 1000;
  p.harvestBonus = 0; // nothing coming in, so the store shows only what it paid
  const d = unitDef('well', 'melee');
  const gold = p.gold;
  assert.equal(s.issue(0, { k: 'queue', b: floor.id, kind: 'unit', key: 'melee' }), null);
  assert.equal(p.gold, gold, 'paid up front');
  s.step(d.time / 2);
  const half = gold - p.gold;
  assert.ok(half > d.cost.gold * 0.3 && half < d.cost.gold * 0.7, `half-trained, it had paid ${half} of ${d.cost.gold}`);
  s.dispose();
});

test('with an empty store the work stalls, and a cancel gives back what was paid', () => {
  const { s, p, floor } = council();
  p.gold = 0;
  p.oil = 0;
  p.harvestBonus = 0; // nothing coming in
  assert.equal(s.issue(0, { k: 'queue', b: floor.id, kind: 'unit', key: 'melee' }), null, 'refused for want of gold in hand');
  s.step(10);
  assert.ok(floor.queue[0].progress < 0.01, `it trained on nothing: ${floor.queue[0].progress}`);
  p.gold = 200;
  p.oil = 200;
  s.step(3);
  const paid = 200 - p.gold;
  assert.ok(paid > 0, 'nothing paid once the gold came');
  s.issue(0, { k: 'unqueue', b: floor.id, i: 0 });
  assert.ok(Math.abs(p.gold - 200) < 2, `the cancel gave back ${p.gold - (200 - paid)} of ${paid}`);
  s.dispose();
});

test('a Ward Generator soaks blows from range at those under it until it pops; melee walks in under it', () => {
  const s = scenario({ sides: ['well', 'crown'] });
  const p = s.player(0);
  p.oil = 5000;
  const h = s.home(0);
  const c = s.site(0, 'wardstone', h.x + 10, h.z + 10);
  const w = s.building('wardstone', 0, c.tx, c.tz);
  s.step(WARD.after + 2 + WARD.pool / WARD.regen);
  assert.equal(w.shield, WARD.pool, 'the dome never filled');
  const ward = s.spawn('melee', 0, w.cx + 2, w.cz);
  const archer = s.spawn('ranged', 1, w.cx + 30, w.cz);
  const hp = ward.hp;
  ward.damage(50, archer);
  assert.equal(ward.hp, hp, 'an arrow got through the dome');
  assert.equal(w.shield, WARD.pool - 50);
  const brute = s.spawn('melee', 1, w.cx + 3, w.cz);
  ward.damage(10, brute);
  assert.equal(ward.hp, hp - 10, 'the dome soaked a blow struck from beside it');
  w.shield = 20;
  ward.damage(50, archer);
  assert.equal(ward.hp, hp - 10 - 30, 'a popped dome let the rest through');
  s.dispose();
});

test('a Wellhouse refines gold into aether as a Cistern does; no one else’s hall does', () => {
  const s = scenario({ sides: ['well', 'crown'] });
  const p = s.player(0);
  p.gold = 5000;
  p.oil = 0;
  p.harvestBonus = 0;
  const hall = s.buildings(0, 'hall')[0];
  assert.equal(s.issue(0, { k: 'refine', b: hall.id, on: 1 }), null);
  s.step(10);
  assert.ok(p.oil >= REFINE.aether * 9, `it poured ${p.oil} aether in 10 s`);
  assert.notEqual(s.issue(1, { k: 'refine', b: s.buildings(1, 'hall')[0].id, on: 1 }), null, 'an Empire hall refined');
  s.dispose();
});

test('Ingeneers assisting a factory speed its queue, half its pace again each', () => {
  const trained = (n: number) => {
    const { s, p, floor } = council();
    p.gold = 20000;
    p.oil = 5000;
    const hands = s.units(0, 'worker').filter((u) => !u.hidden).slice(0, n);
    assert.equal(hands.length, n, 'not enough Ingeneers');
    if (n) s.order(0, hands, { type: 'assist', target: floor });
    s.step(8); // the walk over
    assert.equal(s.issue(0, { k: 'queue', b: floor.id, kind: 'unit', key: 'melee' }), null);
    s.step(5);
    const at = floor.queue[0]?.progress ?? 1;
    s.dispose();
    return at;
  };
  const alone = trained(0),
    helped = trained(2);
  assert.ok(helped > alone * (1 + 2 * ASSIST.rate) * 0.9, `two helpers: ${helped.toFixed(3)} against ${alone.toFixed(3)} alone`);
});

test('an Ingeneer assisting another raises the site it raises', () => {
  const s = scenario({ sides: ['well', 'crown'] });
  const p = s.player(0);
  p.gold = 20000;
  p.oil = 5000;
  const h = s.home(0);
  const [lead, aide] = s.units(0, 'worker').filter((u) => !u.hidden);
  s.order(0, [aide], { type: 'assist', target: lead });
  const c = s.site(0, 'barracks', h.x + 10, h.z + 10);
  s.order(0, [lead], { type: 'build', key: 'barracks', tx: c.tx, tz: c.tz });
  const site = () => s.buildings(0, 'barracks')[0];
  s.until(() => !!site() && aide.nearBuilding(site()), 60, 'the aide at the site');
  assert.equal(aide.order.type, 'assist');
  const before = site().progress;
  s.step(2);
  const both = site().progress - before;
  aide.command({ type: 'idle' });
  const mid = site().progress;
  s.step(2);
  const one = site().progress - mid;
  assert.ok(both > one * 1.5, `two hands raised ${both.toFixed(3)} in 2 s, one ${one.toFixed(3)}`);
  s.dispose();
});

test('a Mark II Exactor pays half again and drains its vein as fast: the vein holds no more', () => {
  const s = scenario({ sides: ['well', 'crown'] });
  const p = s.player(0);
  p.gold = 20000;
  p.oil = 5000;
  const works = s.buildings(0, 'mineworks')[0];
  const pace = buildingDef('well', 'mineworks').yields!.gold!;
  const drain = () => {
    const before = works.gold;
    s.step(10);
    return (before - works.gold) / 10;
  };
  assert.ok(Math.abs(drain() - pace) < 0.5, 'an Exactor drains its vein as fast as it pays');
  assert.equal(s.issue(0, { k: 'queue', b: works.id, kind: 'research', key: 'exactor2' }), 'Requirements not met');
  const h = s.home(0);
  const c = s.site(0, 'keep', h.x - 10, h.z - 10);
  s.building('keep', 0, c.tx, c.tz);
  assert.equal(s.issue(0, { k: 'queue', b: works.id, kind: 'research', key: 'exactor2' }), null);
  s.step(RESEARCH.exactor2.time + 2);
  assert.ok(works.mark2, 'the Exactor is Mark II');
  assert.ok(!p.researched.has('exactor2'), 'Mark II is the one Exactor’s, not the side’s');
  assert.ok(Math.abs(drain() - pace * MARK2.yield) < 0.5, 'a Mark II drains at its own pace');
  assert.notEqual(s.issue(0, { k: 'queue', b: works.id, kind: 'research', key: 'exactor2' }), null, 'it went to Mark II twice');
  s.dispose();
});

test('the Colossus’s tractor claws crush one light foe every few seconds, and never a heavy one', () => {
  const s = scenario({ sides: ['well', 'crown'] });
  const h = s.home(0);
  const x = h.x + 20 * TILE,
    z = h.z;
  const c = s.spawn('colossus', 0, x, z);
  const heavy = s.spawn('golem', 1, x + 2 * TILE, z);
  assert.ok(heavy.hp >= CLAWS.hp);
  const light = [s.spawn('melee', 1, x, z + 2.5 * TILE), s.spawn('melee', 1, x, z - 2.5 * TILE)];
  s.step(0.3);
  assert.equal(light.filter((u) => u.dead).length, 1, 'the claws took one light foe at once');
  assert.ok(!heavy.dead && heavy.hp > heavy.maxHp - 60, 'the claws lifted the golem');
  assert.ok(!c.dead);
  s.dispose();
});

test('a Ward Generator off the grid raises no dome and drinks no Energy', () => {
  const s = scenario({ sides: ['well', 'crown'] });
  const p = s.player(0);
  p.oil = 5000;
  p.harvestBonus = 0;
  const h = s.home(0);
  const c = s.clearing(2, 2, h.x + 60 * TILE, h.z);
  const w = s.building('wardstone', 0, c.tx, c.tz);
  assert.ok(!powered(w), 'the far spot is on the grid');
  const oil = p.oil;
  s.step(WARD.after + 4);
  assert.equal(w.shield, 0, 'an unpowered dome rose');
  assert.ok(p.oil >= oil, 'an unpowered generator drew Energy');
  s.dispose();
});

test('the Council’s Colossus mends no one beside it', () => {
  const s = scenario({ sides: ['well', 'crown'] });
  const h = s.home(0);
  s.spawn('colossus', 0, h.x + 20 * TILE, h.z);
  const hurt = s.spawn('melee', 0, h.x + 22 * TILE, h.z);
  hurt.hp = hurt.maxHp - 30;
  s.step(4);
  assert.equal(hurt.hp, hurt.maxHp - 30, 'the Colossus mended a wrought');
  s.dispose();
});

test('a Council repair pays through the flow: with nothing in the store it waits, it never stops', () => {
  const { s, p, floor } = council();
  p.gold = 0;
  p.oil = 0;
  p.harvestBonus = 0;
  floor.hp = floor.maxHp * 0.5;
  const ing = s.spawn('worker', 0, floor.cx + 3 * TILE, floor.cz);
  s.order(0, [ing], { type: 'repair', target: floor });
  s.step(6);
  assert.equal(ing.order.type, 'repair', 'the Ingeneer gave up for want of gold in hand');
  assert.ok(floor.hp < floor.maxHp * 0.51, `it mended on nothing: ${floor.hp}`);
  p.gold = 500;
  const hp = floor.hp;
  s.step(4);
  assert.ok(floor.hp > hp, 'nothing mended once the gold came');
  assert.ok(p.gold < 500, 'the mending cost nothing');
  s.dispose();
});

test('the Fat Golem builds a unit as it walks, paying as it goes, and a cancel gives back what was paid', () => {
  const { s, p } = council();
  p.gold = 5000;
  p.oil = 1000;
  p.harvestBonus = 0;
  const h = s.home(0);
  const golem = s.spawn('golem', 0, h.x + 14 * TILE, h.z);
  assert.notEqual(s.issue(0, { k: 'foundry', u: golem.id, key: 'worker' }), null, 'it took an order it cannot build');
  s.issue(1, { k: 'foundry', u: golem.id, key: 'melee' });
  assert.equal(foundryOf(golem).length, 0, 'a foe ordered it');
  assert.equal(s.issue(0, { k: 'foundry', u: golem.id, key: 'melee' }), null);
  assert.ok(FOUNDRY.trains.includes('melee'));
  s.order(0, [golem], { type: 'move', x: h.x + 30 * TILE, z: h.z });
  const d = unitDef('well', 'melee');
  const gold = p.gold;
  s.step(d.time / 2);
  const paid = gold - p.gold;
  assert.ok(paid > d.cost.gold * 0.3 && paid < d.cost.gold * 0.7, `half-built, it had paid ${paid} of ${d.cost.gold}`);
  const before = s.units(0, 'melee').length;
  s.step(d.time / 2 + 1);
  assert.equal(s.units(0, 'melee').length, before + 1, 'nothing stepped out of the golem');
  assert.equal(foundryOf(golem).length, 0);
  // and a cancel half-way
  s.issue(0, { k: 'foundry', u: golem.id, key: 'melee' });
  s.step(d.time / 2);
  const left = p.gold;
  s.issue(0, { k: 'foundry', u: golem.id });
  assert.equal(foundryOf(golem).length, 0);
  assert.ok(p.gold - left > d.cost.gold * 0.3, `the cancel gave back ${p.gold - left}`);
  s.dispose();
});

test('the recast bots keep their slots, and the Lobber and Torcher fight as artillery and a bomber', () => {
  const lob = unitDef('well', 'ranged'),
    torch = unitDef('well', 'air');
  assert.ok(lob.range >= 6 && (lob.minRange ?? 0) >= 2 && (lob.splash ?? 0) > 0 && !lob.hitsAir, 'the Lobber lobs splashing shells at the ground, not at its feet');
  assert.ok(!torch.hitsAir && (torch.splash ?? 0) > 0 && torch.hitsGround, 'the Torcher bombs the ground and leaves fliers alone');
  assert.ok(unitDef('well', 'cavalry').hitsAir, 'the Mangoose is the Council’s anti-air');
  assert.ok(unitDef('well', 'scout').detector, 'the Humming Kite sees what hides');
  assert.ok(unitDef('well', 'sapper').explodes);
  // the shell splashes: two foes side by side both take it
  const s = scenario({ sides: ['well', 'crown'] });
  s.clearNeutrals();
  const h = s.home(0);
  const at = s.land(h.x + 14 * TILE, h.z);
  const lobber = s.spawn('ranged', 0, at.x, at.z);
  const a = s.spawn('melee', 1, at.x + 5 * TILE, at.z),
    b = s.spawn('melee', 1, at.x + 5 * TILE, at.z + 0.5 * TILE);
  a.speed = b.speed = 0;
  s.order(0, [lobber], { type: 'attack', target: a });
  s.until(() => b.hp < b.maxHp, 20, 'a shell to splash the foe beside its target');
  s.dispose();
});

test('a raging ley storm pays the Council’s Cisterns ×3 (decision 16), half again in calm', () => {
  const s = scenario({ sides: ['well', 'crown'] });
  assert.equal(leyPay(s.game, 'well'), 1.5);
  s.game.weather.storm = 'raging';
  assert.equal(leyPay(s.game, 'well'), 3);
  assert.equal(leyPay(s.game, 'crown'), 2);
  s.dispose();
});

test('Siphon and Undertow spare an allied side: only foes lose aether or are dragged', () => {
  const s = scenario({ sides: ['well', 'crown', 'horn'], alliances: [0, 0, 1] });
  const h = s.home(0);
  const c = s.clearing(16, 6, h.x + 30, h.z + 20);
  const at = { x: (c.tx + 6) * TILE, z: (c.tz + 3) * TILE };
  const caster = s.spawn('caster', 0, at.x - 6, at.z);
  caster.mana = 0;
  const friend = s.spawn('caster', 1, at.x + 2, at.z),
    foe = s.spawn('caster', 2, at.x - 2, at.z);
  friend.mana = foe.mana = 100;
  s.step(0.1); // (the grid takes them up)
  siphon(s.game, caster, at.x, at.z, 4 * TILE);
  // (aether comes back a little each step: the foe gives up its 50, the ally nothing)
  assert.ok(friend.mana >= 100, 'the ally lost aether');
  assert.ok(foe.mana < 51, `the foe kept ${foe.mana}`);
  const f0 = { x: friend.pos.x, z: friend.pos.z },
    e0 = { x: foe.pos.x, z: foe.pos.z };
  undertow(s.game, caster, at.x + 6, at.z, 10 * TILE);
  assert.deepEqual({ x: friend.pos.x, z: friend.pos.z }, f0, 'the ally was dragged');
  assert.notDeepEqual({ x: foe.pos.x, z: foe.pos.z }, e0, 'the foe stayed put');
  s.dispose();
});

test('the Torcher’s fire spreads on the ground round its target, and spares fliers there', () => {
  const s = scenario({ sides: ['well', 'crown'] });
  const h = s.home(1);
  const c = s.clearing(10, 6, h.x - 30, h.z);
  const at = { x: (c.tx + 5) * TILE, z: (c.tz + 3) * TILE };
  const target = s.spawn('melee', 1, at.x, at.z),
    beside = s.spawn('melee', 1, at.x + 1.2, at.z),
    flier = s.spawn('air', 1, at.x - 1, at.z);
  for (const u of [target, beside, flier]) {
    u.maxHp = u.hp = 5000;
    u.stun(30);
  }
  // (spawns take free tiles; stand them in the knot by hand)
  beside.pos.x = at.x + 1.2;
  beside.pos.z = target.pos.z;
  flier.pos.x = at.x - 1;
  flier.pos.z = target.pos.z;
  const torcher = s.spawn('air', 0, at.x - 8, at.z);
  s.order(0, [torcher], { type: 'attack', target });
  s.until(() => target.hp < 5000, 15, 'the first bomb');
  s.step(1);
  assert.ok(beside.hp < 5000, 'the fire never spread to the man beside the target');
  assert.equal(flier.hp, 5000, 'the splash reached a flier');
  s.dispose();
});
