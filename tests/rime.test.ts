import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { MORPHS, unitDef } from '../src/core/defs';
import { SWARM } from '../src/core/Swarm';
import { CRAWL } from '../src/core/Companies';
import { N, TILE } from '../src/world/GameMap';

/** A Rimeswarm side against the Lionguard, its rime grown out round its Maw, gold and aether to spare. */
function swarm() {
  const s = scenario({ sides: ['rime', 'crown'] });
  const p = s.player(0);
  p.gold = 50000;
  p.oil = 5000;
  const maw = s.buildings(0).find((b) => b.def.seat)!;
  s.step(1);
  return { s, p, maw };
}

test('larvae: a Maw starts with one, grows to three and no more, one every few seconds', () => {
  const { s, maw } = swarm();
  assert.equal(maw.larvae, SWARM.larvae.fresh);
  s.step(SWARM.larvae.every * 2 + 1);
  assert.equal(maw.larvae, SWARM.larvae.max);
  s.step(SWARM.larvae.every * 2);
  assert.equal(maw.larvae, SWARM.larvae.max, 'more than its three');
  s.dispose();
});

test('cocoons hatch side by side, one larva each; a fourth waits for a larva; a cancelled one gives its larva back', () => {
  const { s, maw } = swarm();
  s.spawn('scout', 0, maw.cx + 6, maw.cz + 6); // supply for them all
  s.step(SWARM.larvae.every * 2 + 1);
  for (let i = 0; i < 4; i++) assert.equal(s.issue(0, { k: 'queue', b: maw.id, kind: 'unit', key: 'worker' }), null);
  s.step(0.5);
  assert.equal(maw.queue.filter((q) => q.started).length, 3);
  assert.equal(maw.larvae, 0);
  s.issue(0, { k: 'unqueue', b: maw.id, i: 0 });
  assert.equal(maw.larvae, 1, 'the cancelled cocoon kept its larva');
  s.dispose();
});

test('Rimelings hatch two to a larva', () => {
  const { s, maw } = swarm();
  const c = s.site(0, 'barracks', maw.cx + 14, maw.cz);
  s.building('barracks', 0, c.tx, c.tz);
  const before = s.units(0, 'melee').length;
  assert.equal(s.issue(0, { k: 'queue', b: maw.id, kind: 'unit', key: 'melee' }), null);
  s.until(() => s.units(0, 'melee').length > before, unitDef('rime', 'melee').time + 2, 'the Rimelings');
  assert.equal(s.units(0, 'melee').length, before + 2);
  s.dispose();
});

test('a Rimeling pair waits for room for both: one free supply is not enough', () => {
  const { s, p, maw } = swarm();
  const c = s.site(0, 'barracks', maw.cx + 14, maw.cz);
  s.building('barracks', 0, c.tx, c.tz);
  for (let n = p.foodCap - 1 - p.foodUsed; n > 0; n--) s.spawn('worker', 0, maw.cx - 8, maw.cz);
  p.foodStale = true;
  assert.equal(p.foodUsed, p.foodCap - 1);
  const larvae = maw.larvae;
  assert.equal(s.issue(0, { k: 'queue', b: maw.id, kind: 'unit', key: 'melee' }), null);
  s.step(2);
  assert.ok(!maw.queue[0].started && maw.larvae >= larvae, 'the pair began with room for one');
  s.spawn('scout', 0, maw.cx + 6, maw.cz + 6); // an Overlorn's supply
  s.step(2);
  assert.ok(maw.queue[0]?.started, 'the pair never began');
  assert.ok(p.foodUsed <= p.foodCap, `over the cap: ${p.foodUsed} of ${p.foodCap}`);
  s.dispose();
});

test('a Drain is spent on the building it lays out, which grows by itself; an Ice Wall spares it', () => {
  const { s, maw } = swarm();
  s.step(20); // the rime spreads out from the Maw
  // (not the ones crewing the Frost Pit: orders don't reach inside)
  const drains = s.units(0, 'worker').filter((u) => !u.hidden);
  const n = s.units(0, 'worker').length;
  const c = s.site(0, 'barracks', maw.cx + 12, maw.cz + 4);
  s.order(0, [drains[0]], { type: 'build', key: 'barracks', tx: c.tx, tz: c.tz });
  s.until(() => s.buildings(0, 'barracks').length > 0, 30, 'the site');
  assert.equal(s.units(0, 'worker').length, n - 1, 'the Drain is gone');
  const floe = s.buildings(0, 'barracks')[0];
  s.until(() => floe.built, floe.def.time + 5, 'the Spawning Floe grown');
  const w = s.site(0, 'wall', maw.cx - 12, maw.cz);
  s.order(0, [drains[1]], { type: 'build', key: 'wall', tx: w.tx, tz: w.tz });
  s.until(() => s.buildings(0, 'wall').length > 0, 30, 'the wall');
  assert.equal(s.units(0, 'worker').length, n - 1, 'an Ice Wall took a Drain');
  s.dispose();
});

test('a cancelled site gives its Drain back', () => {
  const { s, maw } = swarm();
  s.step(20);
  const n = s.units(0, 'worker').length;
  const c = s.site(0, 'mill', maw.cx + 12, maw.cz - 4);
  s.order(0, [s.units(0, 'worker').find((u) => !u.hidden)!], { type: 'build', key: 'mill', tx: c.tx, tz: c.tz });
  s.until(() => s.buildings(0, 'mill').length > 0, 30, 'the site');
  s.issue(0, { k: 'cancelBuild', b: s.buildings(0, 'mill')[0].id });
  assert.equal(s.units(0, 'worker').length, n);
  s.dispose();
});

test('an Overlorn carries eight supply, and takes it with it when it falls', () => {
  const { s, p, maw } = swarm();
  const cap = p.foodCap;
  const lord = s.spawn('scout', 0, maw.cx + 6, maw.cz + 6);
  s.step(0.1);
  assert.equal(p.foodCap, cap + 8);
  assert.equal(lord.def.food, 0);
  lord.damage(lord.hp + 1, null);
  s.step(0.1);
  assert.equal(p.foodCap, cap);
  s.dispose();
});

test('a Hydrolisk spins a cocoon and comes out a Lurcher, after its time and for the difference', () => {
  const { s, p, maw } = swarm();
  const c = s.site(0, 'stables', maw.cx + 14, maw.cz);
  s.building('stables', 0, c.tx, c.tz);
  const h = s.spawn('ranged', 0, maw.cx + 8, maw.cz + 8);
  const m = MORPHS.ranged!;
  const gold = p.gold;
  assert.equal(s.issue(0, { k: 'morph', u: [h.id] }), null);
  assert.equal(p.gold, gold - m.cost.gold);
  s.step(1);
  assert.ok(s.game.swarm.morphing(h), 'no cocoon');
  assert.equal(s.units(0, 'cavalry').length, 0);
  s.step(m.time);
  assert.equal(s.units(0, 'cavalry').length, 1);
  assert.ok(h.dead, 'the Hydrolisk is still about');
  s.dispose();
});

test('a burrowed unit is hidden from a foe walking past, but not from a detector', () => {
  const { s, p, maw } = swarm();
  p.researched.add('burrow');
  const ling = s.spawn('melee', 0, maw.cx + 20, maw.cz);
  s.issue(0, { k: 'burrow', u: [ling.id], on: 1 });
  s.step(0.2);
  assert.ok(ling.burrowed);
  const foe = s.spawn('melee', 1, ling.pos.x + 1.2, ling.pos.z);
  s.step(0.2);
  assert.equal(s.game.detected(ling, 1), false, 'a footman found it');
  // (the Lionguard's detector is its Watch Tower: the Empire has no air)
  const c = s.clearing(2, 2, ling.pos.x, ling.pos.z + 8);
  s.building('tower', 1, c.tx, c.tz);
  s.step(0.2);
  assert.equal(s.game.detected(ling, 1), true, 'a detector missed it');
  void foe;
  s.dispose();
});

test('Spawn Larvae puts three more at the Maw, over its own three', () => {
  const { s, maw } = swarm();
  s.step(SWARM.larvae.every * 2 + 1);
  const hild = s.spawn('hild', 0, maw.cx + 6, maw.cz + 6);
  hild.mana = 200;
  s.order(0, [hild], { type: 'cast', spell: 'spawnlarvae', x: maw.cx, z: maw.cz });
  s.until(() => maw.larvae > SWARM.larvae.max, 10, 'the larvae');
  assert.equal(maw.larvae, SWARM.larvae.max + SWARM.larvae.spawn);
  s.dispose();
});

test('Hild lays a Rime Tumour on her rime, and it spreads rime of its own; off the rime the aether comes back', () => {
  const { s, maw } = swarm();
  s.step(20); // the Maw's rime grows out
  const hild = s.spawn('hild', 0, maw.cx + 6, maw.cz + 6);
  hild.mana = 200;
  const g = s.game;
  // a free tile on the rime's edge, toward the open
  let at: { tx: number; tz: number } | null = null;
  for (let r = 8; r < 20 && !at; r++) for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
    const tx = maw.tx + 2 + dx, tz = maw.tz + 2 + dz;
    if (!at && g.canPlace(0, 'tumour', tx, tz) && g.rime.at(tx, tz) === 1) at = { tx, tz };
  }
  assert.ok(at, 'no rime to lay on');
  s.order(0, [hild], { type: 'cast', spell: 'tumour', x: at!.tx * 2 + 1, z: at!.tz * 2 + 1 });
  s.until(() => s.buildings(0, 'tumour').length > 0, 10, 'the tumour');
  const t = s.buildings(0, 'tumour')[0];
  const far = (r: number) => g.rime.at(t.tx + r, t.tz) === 1 || g.rime.at(t.tx - r, t.tz) === 1;
  s.step(15);
  assert.ok(far(4), 'the tumour spread no rime');
  // far off the rime: refused, the aether back
  const mana = hild.mana;
  s.order(0, [hild], { type: 'cast', spell: 'tumour', x: hild.pos.x + 200, z: hild.pos.z });
  s.step(1);
  assert.equal(s.buildings(0, 'tumour').length, 1);
  assert.ok(hild.mana >= mana - 1, 'paid for a tumour it never laid');
  s.dispose();
});

test('a Defroster eats a Rimeling for aether', () => {
  const { s, maw } = swarm();
  const d = s.spawn('caster', 0, maw.cx + 10, maw.cz + 10);
  d.mana = 0;
  const ling = s.spawn('melee', 0, d.pos.x + 1.5, d.pos.z);
  s.order(0, [d], { type: 'cast', spell: 'consume', target: ling });
  s.until(() => ling.dead, 5, 'the meal');
  assert.ok(d.mana >= 49, `aether ${d.mana}`);
  s.dispose();
});

test("a Mutelisk's blow leaps on to two more foes", () => {
  const { s, maw } = swarm();
  const x = maw.cx + 40,
    z = maw.cz;
  const foes = [0, 1, 2].map((i) => s.spawn('melee', 1, x + i * 1.5, z));
  const m = s.spawn('air', 0, x - 6, z);
  s.order(0, [m], { type: 'attack', target: foes[0] });
  s.until(() => foes.every((f) => f.hp < f.maxHp), 15, 'all three struck');
  s.dispose();
});

test('a Shrunken Colony uproots, crawls unarmed, and roots again only on its own rime', () => {
  const { s, maw } = swarm();
  const site = s.site(0, 'tower', maw.cx + 7 * TILE, maw.cz);
  const c = s.building('tower', 0, site.tx, site.tz);
  assert.equal(s.game.companies.packError(maw), 'Only a Shrunken Colony crawls');
  assert.equal(s.issue(0, { k: 'pack', b: c.id }), null);
  s.step(CRAWL.pack + 0.5);
  assert.ok(c.dead, 'it pulled itself up');
  const [w] = s.units(0, 'camp');
  assert.ok(w, 'it crawls');
  assert.equal(s.game.companies.cargo(w), 'tower');
  assert.ok(!w.def.hitsGround && !w.def.hitsAir, 'it crawls unarmed');
  const off = s.site(1, 'tower', maw.cx + 45 * TILE, maw.cz);
  assert.notEqual(s.game.rime.at(off.tx, off.tz), 1, 'that spot is on the rime');
  assert.notEqual(s.issue(0, { k: 'unpack', u: [w.id], tx: off.tx, tz: off.tz }), null, 'it rooted off the rime');
  const to = s.site(0, 'tower', maw.cx - 7 * TILE, maw.cz);
  assert.equal(s.issue(0, { k: 'unpack', u: [w.id], tx: to.tx, tz: to.tz }), null);
  s.until(() => s.buildings(0, 'tower').some((x) => x.built), 40, 'rooted');
  s.dispose();
});

test('the Thinning feeds on spells that take, not on ones refunded (no farming a failed Spawn Larvae)', () => {
  const { s, p, maw } = swarm();
  const g = s.game;
  const hild = s.spawn('hild', 0, maw.cx + 60 * TILE, maw.cz);
  hild.mana = 200;
  const oil = p.oil,
    favour = g.rime.favour[0];
  s.order(0, [hild], { type: 'cast', spell: 'spawnlarvae', x: hild.pos.x, z: hild.pos.z });
  s.step(1);
  assert.ok(hild.mana >= 199, 'paid for larvae it never spawned');
  assert.equal(g.rime.favour[0], favour, 'a refunded spell filled the favour');
  assert.ok(p.oil <= oil + 1, 'a refunded spell paid the Thinning’s share');
  s.dispose();
});

test('only Maws, Colonies and Tumours spread rime; a den or a walking champion spreads none', () => {
  const { s, maw } = swarm();
  const g = s.game;
  const c = s.clearing(8, 8, maw.cx + 60 * TILE, maw.cz);
  s.building('barracks', 0, c.tx, c.tz);
  s.spawn('hild', 0, (c.tx + 6) * TILE, (c.tz + 6) * TILE);
  s.spawn('wearer', 0, (c.tx + 6) * TILE, (c.tz + 2) * TILE);
  s.step(10);
  for (let z = c.tz - 2; z < c.tz + 9; z++) for (let x = c.tx - 2; x < c.tx + 9; x++) assert.equal(g.rime.at(x, z), 0, `rime at ${x},${z} far from any spreader`);
  s.building('tower', 0, c.tx + 5, c.tz + 5);
  s.step(3);
  assert.equal(g.rime.at(c.tx + 5, c.tz + 5), 1, 'a Colony spread none');
  s.dispose();
});

test('they mend half a point a second anywhere and two on their rime', () => {
  const { s, maw } = swarm();
  s.step(20);
  const on = s.spawn('melee', 0, maw.cx + 2 * TILE, maw.cz + 6 * TILE);
  const off = s.spawn('melee', 0, maw.cx + 60 * TILE, maw.cz);
  assert.equal(s.game.rime.at(Math.floor(on.pos.x / TILE), Math.floor(on.pos.z / TILE)), 1);
  on.hp = off.hp = 5;
  s.step(4);
  assert.ok(Math.abs(on.hp - 5 - SWARM.regen.rime * 4) < 1.1, `on rime: ${on.hp}`);
  assert.ok(Math.abs(off.hp - 5 - SWARM.regen.anywhere * 4) < 0.6, `off rime: ${off.hp}`);
  s.dispose();
});

test('a Lurcher shows itself for a moment when it strikes, and takes the shooters’ upgrades', () => {
  const { s, p, maw } = swarm();
  const lurk = s.spawn('cavalry', 0, maw.cx + 50 * TILE, maw.cz);
  const before = lurk.stats.piercing;
  p.researched.add('ranged1');
  p.researched.add('melee1');
  assert.equal(lurk.stats.piercing, before + 1, 'Barbed spines missed the Lurcher');
  assert.equal(lurk.stats.basic, unitDef('rime', 'cavalry').basic, 'claw upgrades reached the Lurcher');
  s.issue(0, { k: 'burrow', u: [lurk.id], on: 1 });
  s.step(SWARM.burrow + 0.5);
  assert.ok(lurk.burrowed && lurk.concealed);
  const foe = s.spawn('melee', 1, lurk.pos.x + 3 * TILE, lurk.pos.z);
  s.order(1, [foe], { type: 'standGround' });
  s.until(() => foe.hp < foe.maxHp, 10, 'the spines');
  assert.ok(!lurk.concealed, 'struck unseen');
  foe.damage(foe.hp + 1, null); // nothing left to strike
  s.step(SWARM.revealed + 0.5);
  assert.ok(lurk.concealed, 'shown for good');
  s.dispose();
});

test('the Hydrolisk reaches further than any archer, and is frail', () => {
  assert.ok(unitDef('rime', 'ranged').range > unitDef('crown', 'ranged').range);
  assert.ok(unitDef('rime', 'ranged').hp < unitDef('crown', 'ranged').hp);
});

test("a Rime Tumour buds only onto open ground all round, never beside a wood or a wall where it narrows the way through", () => {
  // a bud dropped into the mouth of the Rimebound's own ramp, against the trees, halved it: wagons and Drains coming
  // up met Defrosters and Hydrolisks going down in the one tile left, 528 stalls in one game
  const { s, maw } = swarm();
  const g = s.game,
    m = g.map;
  s.step(20);
  const hild = s.spawn('hild', 0, maw.cx + 6, maw.cz + 6);
  hild.mana = 200;
  const open = (tx: number, tz: number) => [-1, 0, 1].every((dz) => [-1, 0, 1].every((dx) => m.landFree(tx + dx, tz + dz)));
  let at: { tx: number; tz: number } | null = null;
  for (let r = 7; r < 12 && !at; r++)
    for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
      const tx = maw.tx + 2 + dx,
        tz = maw.tz + 2 + dz;
      // (on open ground all round itself: the Maw stands by its vein)
      if (!at && g.canPlace(0, 'tumour', tx, tz) && g.rime.at(tx, tz) === 1 && open(tx, tz)) at = { tx, tz };
    }
  assert.ok(at, 'no rime to lay on');
  s.order(0, [hild], { type: 'cast', spell: 'tumour', x: at!.tx * 2 + 1, z: at!.tz * 2 + 1 });
  s.until(() => s.buildings(0, 'tumour').length > 0, 10, 'the tumour');
  // a tree just beside every spot it could bud to: each is now the side of a gap
  const t = s.buildings(0, 'tumour')[0];
  let spots = 0;
  for (const [dx, dz] of [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]) {
    const tx = t.tx + dx * SWARM.bud.reach,
      tz = t.tz + dz * SWARM.bud.reach;
    if (g.rime.at(tx, tz) !== 1 || !g.canPlace(0, 'tumour', tx, tz)) continue;
    spots++;
    if (m.landFree(tx + 1, tz)) m.trees[tz * 256 + tx + 1] = 1;
  }
  m.version++;
  assert.ok(spots > 0, 'nowhere to bud even before the trees');
  s.step(SWARM.bud.after + 2);
  for (const b of s.buildings(0, 'tumour'))
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) if (dx || dz) assert.ok(m.landFree(b.tx + dx, b.tz + dz), `a tumour at ${b.tx},${b.tz} stands against ${b.tx + dx},${b.tz + dz}`);
  s.dispose();
});

test('a Rime Tumour buds one more out on its rime once, and that one buds in turn', () => {
  const { s, maw } = swarm();
  const g = s.game;
  s.step(20);
  const hild = s.spawn('hild', 0, maw.cx + 6, maw.cz + 6);
  hild.mana = 200;
  let at: { tx: number; tz: number } | null = null;
  for (let r = 7; r < 12 && !at; r++) for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
    const tx = maw.tx + 2 + dx, tz = maw.tz + 2 + dz;
    if (!at && g.canPlace(0, 'tumour', tx, tz) && g.rime.at(tx, tz) === 1) at = { tx, tz };
  }
  assert.ok(at, 'no rime to lay on');
  s.order(0, [hild], { type: 'cast', spell: 'tumour', x: at!.tx * 2 + 1, z: at!.tz * 2 + 1 });
  s.until(() => s.buildings(0, 'tumour').length > 0, 10, 'the tumour');
  s.step(SWARM.bud.after - 2);
  assert.equal(s.buildings(0, 'tumour').length, 1, 'it budded early');
  s.step(6);
  assert.equal(s.buildings(0, 'tumour').length, 2, 'it never budded');
  s.step(SWARM.bud.after - 6);
  assert.equal(s.buildings(0, 'tumour').length, 2, 'it budded twice');
  s.step(SWARM.bud.after);
  assert.ok(s.buildings(0, 'tumour').length >= 2);
  s.dispose();
});

test('Hild lays her tumour only on open ground all round, never against a wood where it narrows the way through', () => {
  // (as a bud: one in the mouth of a ramp, against the trees, halved it)
  const s = scenario({ sides: ['rime', 'crown'], ai: ['hard', null] });
  const g = s.game,
    m = g.map;
  s.step(60);
  const maw = s.buildings(0).find((b) => b.def.seat)!;
  const plan = g.ais[0].plan as unknown as { rimeEdge(ox: number, oz: number, far: number, near: number): { x: number; z: number } | null };
  const first = plan.rimeEdge(maw.cx, maw.cz, 11, 4);
  assert.ok(first, 'a spot at the rime edge');
  const tx = Math.floor(first.x / TILE),
    tz = Math.floor(first.z / TILE);
  // a wood beside that spot: she must choose another, with open ground all round
  m.trees[tz * N + tx + 1] = 1;
  const at = plan.rimeEdge(maw.cx, maw.cz, 11, 4);
  if (at) {
    const ax = Math.floor(at.x / TILE),
      az = Math.floor(at.z / TILE);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (dx || dz) assert.ok(m.landFree(ax + dx, az + dz), `her tumour at ${ax},${az} stands against ${ax + dx},${az + dz}`);
  }
  s.dispose();
});

test('a unit gone without dying on the rime feeds it nothing; one that dies there does', () => {
  const { s, p, maw } = swarm();
  const a = s.spawn('melee', 1, maw.cx + 6, maw.cz),
    b = s.spawn('melee', 1, maw.cx + 6, maw.cz + 2);
  const oil = p.oil;
  s.game.vanish(a);
  assert.equal(p.oil, oil, 'a vanished foe paid the Thinning');
  b.damage(b.hp + 1, null);
  assert.ok(p.oil > oil, 'a foe dying on the rime paid nothing');
  s.dispose();
});

test('Open the Sky is the Defroster’s plague: it wounds every foe beneath, walls and all, but never kills', () => {
  const { s, p } = swarm();
  p.researched.add('spell3');
  const h = s.home(1);
  const c = s.site(1, 'farm', h.x + 20, h.z + 10);
  const house = s.building('farm', 1, c.tx, c.tz);
  const foe = s.spawn('melee', 1, house.cx + 4, house.cz);
  foe.hp = 40;
  foe.stun(30);
  const d = s.spawn('caster', 0, foe.pos.x - 10, foe.pos.z);
  d.mana = d.maxMana;
  const hp0 = house.hp;
  s.order(0, [d], { type: 'cast', spell: 'opensky', x: (foe.pos.x + house.cx) / 2, z: foe.pos.z });
  s.until(() => d.mana < d.maxMana - 50, 10, 'the sky opening');
  d.stun(30); // (its own bolts would kill)
  s.step(8);
  assert.ok(!foe.dead && foe.hp === 1, `the soldier at ${foe.hp}${foe.dead ? ', dead' : ''}`);
  assert.ok(house.hp < hp0, 'the House beneath was untouched');
  s.dispose();
});

test('a veiled building (the Rime Tumour, once switched on): foes walking past neither see nor strike it until a detector of theirs is near', () => {
  const { s, maw } = swarm();
  const tumour = s.building('tumour', 0, Math.floor(maw.cx / TILE) + 8, Math.floor(maw.cz / TILE));
  // (the def is shared: veil it for this test only)
  const def = tumour.def as { veiled?: boolean };
  def.veiled = true;
  try {
    const foe = s.spawn('melee', 1, tumour.cx + 3, tumour.cz);
    s.step(5);
    assert.equal(s.game.detected(tumour, 1), false, 'a soldier alongside found it');
    assert.equal(tumour.hp, tumour.maxHp, 'struck unseen');
    assert.ok(s.game.detected(tumour, 0), 'hidden from its own side');
    // the Empire's Watch Tower sees what hides
    const c = s.site(1, 'tower', tumour.cx + 6, tumour.cz + 6);
    s.building('tower', 1, c.tx, c.tz);
    s.step(1);
    assert.ok(s.game.detected(tumour, 1), 'a tower in reach never found it');
    s.order(1, [foe], { type: 'attack', target: tumour });
    s.until(() => tumour.hp < tumour.maxHp, 10, 'the blow, once it is seen');
  } finally {
    delete def.veiled;
  }
  s.dispose();
});
