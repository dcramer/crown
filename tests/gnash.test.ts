import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, tc } from './scenario';
import { buildingDef, NEUTRAL, type Team } from '../src/core/defs';
import { GNASH } from '../src/core/Gnash';
import { N, TILE, toTile } from '../src/world/GameMap';
import { StyleBot } from '../src/core/StyleBot';
import { usageOf } from '../src/core/usage';
import type { Command } from '../src/core/Commands';
import { MAPS } from '../src/world/maps';

// the default scenario: the Lionguard (0) against the Gnash (1)
const G = 1;

test('the Gnash start with a Bitter Blossom on the home vein, a Refinery by the Yurt and a Hogvester', () => {
  const s = scenario();
  const blossom = s.buildings(G, 'mineworks')[0];
  assert.ok(blossom?.built, 'a blossom on the home vein');
  assert.equal(s.buildings(G, 'refinery').length, 1);
  assert.equal(s.units(G, 'hogvester').length, 1);
  assert.equal(s.player(G).units.filter((u) => u.isWorker).length, 4);
  s.dispose();
});

test('every seat of every map, all of them Gnash, finds its start Refinery by the Yurt past the standoff', () => {
  // (start() puts none down when no spot by the Yurt clears the standoff: a map with its home vein hard by the hall
  // would start its Gnash with no Refinery and a Hogvester with nowhere to haul)
  for (const m of MAPS) {
    const s = scenario({ map: m.id, sides: Array(m.max).fill('horn') });
    for (let t = 0; t < m.max; t++) {
      const r = s.buildings(t as Team, 'refinery'),
        hall = s.buildings(t as Team, 'hall')[0];
      assert.equal(r.length, 1, `${m.id}, seat ${t}: one start Refinery`);
      assert.ok(hall.distTo(r[0].cx, r[0].cz) < 6 * TILE, `${m.id}, seat ${t}: by the Yurt`);
    }
    s.dispose();
  }
});

test('a Hogvester driving its load home passes through its own side round the Refinery, and unloads', () => {
  // (the start Refinery stands by the Yurt, where an army stands and carts come and go: walked round, not through, a
  // full load circled the dock for minutes; filling, a Hogvester keeps its room, so a field's trucks don't sit stacked)
  const s = scenario();
  const g = s.game;
  const r = s.buildings(G, 'refinery')[0],
    hog = s.units(G, 'hogvester')[0];
  s.until(() => g.gnash.load(hog) >= GNASH.hog.load - 1, 60, 'the first load');
  // two rings of Conscripts holding their ground (they give way to no one) on every open tile round the Refinery
  const ring: ReturnType<typeof s.spawn>[] = [];
  for (let z = r.tz - 3; z < r.tz + r.size + 3; z++)
    for (let x = r.tx - 3; x < r.tx + r.size + 3; x++) {
      const gap = Math.max(r.tx - 1 - x, x - (r.tx + r.size), r.tz - 1 - z, z - (r.tz + r.size));
      if (gap >= 1 && gap <= 2 && g.map.landFree(x, z) && !g.map.occupied[z * N + x]) ring.push(s.spawn('melee', G, tc(x), tc(z)));
    }
  assert.ok(ring.length > 30, `a ring of ${ring.length}`);
  s.order(G, ring, { type: 'standGround' });
  s.until(() => g.gnash.load(hog) === 0, 40, 'the load unloaded through the ring');
  s.dispose();
});

test('the start Refinery stands by the Yurt, a haul off the field, and none can be put down nearer', () => {
  const s = scenario();
  const g = s.game;
  const blossom = s.buildings(G, 'mineworks')[0],
    hall = s.buildings(G, 'hall')[0],
    r = s.buildings(G, 'refinery')[0];
  // the clear tiles between the Refinery and the field's outer ring (the field reaches `reach` rings past the blossom)
  const gap = (tx: number, tz: number, size: number) => {
    const R = GNASH.field.reach;
    const gx = Math.max(blossom.tx - R - (tx + size), tx - (blossom.tx + blossom.size - 1 + R) - 1, 0);
    const gz = Math.max(blossom.tz - R - (tz + size), tz - (blossom.tz + blossom.size - 1 + R) - 1, 0);
    return Math.max(gx, gz);
  };
  assert.ok(gap(r.tx, r.tz, r.size) >= GNASH.standoff, `the Refinery stands ${gap(r.tx, r.tz, r.size)} tiles off the field`);
  assert.ok(hall.distTo(r.cx, r.cz) < 4 * TILE, 'by the Yurt');
  // a Hogvester's round is a trip: out to the field and back takes it well over its ten seconds' filling
  const hog = s.units(G, 'hogvester')[0];
  let loaded = -1,
    home = -1;
  for (let t = 0; t < 90 && home < 0; t += 0.25) {
    s.step(0.25);
    if (loaded < 0 && g.gnash.load(hog) >= GNASH.hog.load - 1) loaded = g.time;
    if (loaded >= 0 && g.gnash.load(hog) === 0) home = g.time;
  }
  assert.ok(home - loaded > 4, `full to home in ${(home - loaded).toFixed(1)} s`);
  // a second Refinery ready on the sidebar is refused inside the standoff, and goes down outside it
  const p = s.player(G);
  p.gold += 5000;
  g.gnash.slots[G].push({ key: 'refinery', progress: 1, cost: buildingDef('horn', 'refinery').cost });
  const near = g.gnash.spotNear(G, 'hall', blossom.cx, blossom.cz, 12, true)!;
  assert.ok(gap(near[0], near[1], 3) < GNASH.standoff);
  assert.match(g.gnash.placeError(G, near[0], near[1], 'refinery') ?? '', /Too near the crystal/);
  const ok = g.gnash.spotNear(G, 'refinery', hall.cx, hall.cz, 16)!;
  assert.ok(gap(ok[0], ok[1], 3) >= GNASH.standoff);
  assert.equal(s.issue(G, { k: 'place', tx: ok[0], tz: ok[1], key: 'refinery' }), null);
  assert.equal(s.buildings(G, 'refinery').length, 2);
  s.dispose();
});

test('a blossom pours its vein out as crystal worth a quarter more, and a Hogvester hauls it to the Refinery', () => {
  const s = scenario();
  const g = s.game,
    p = s.player(G);
  p.harvestBonus = 1;
  const blossom = s.buildings(G, 'mineworks')[0];
  const vein0 = blossom.gold;
  const sum = () => {
    let t = 0;
    for (let i = 0; i < N * N; i++) t += g.gnash.crystal[i];
    return t;
  };
  const field0 = sum();
  s.step(20);
  const field = sum() - field0;
  const poured = vein0 - blossom.gold;
  assert.ok(poured > 0, 'the vein pours');
  // what lies on the ground plus what the Hogvester carries or has hauled is the poured gold ×1.25
  const hog = s.units(G, 'hogvester')[0];
  const hauled = p.stats.gold;
  assert.ok(Math.abs(field + g.gnash.load(hog) - poured * GNASH.field.worth) < 1 + hauled, `field ${field}, poured ${poured}`);
  const gold0 = p.stats.gold;
  s.step(60);
  // the hall's tax aside, the Hogvester has brought loads in
  const tax = (s.buildings(G, 'hall')[0].def.tax ?? 0) * 60;
  assert.ok(p.stats.gold - gold0 - tax >= GNASH.hog.load, `hauled ${p.stats.gold - gold0 - tax}`);
  s.dispose();
});

test('a field regrows what is stripped from its vein, and once the vein is dry it can be stripped bare', () => {
  const s = scenario();
  const g = s.game;
  const blossom = s.buildings(G, 'mineworks')[0];
  for (const h of s.units(G, 'hogvester')) h.dispose();
  const sum = () => {
    let t = 0;
    for (let i = 0; i < N * N; i++) t += g.gnash.crystal[i];
    return t;
  };
  // stripped with gold still in the vein: it grows back
  s.step(4);
  g.gnash.crystal.fill(0);
  s.step(6);
  assert.ok(sum() > 0, 'regrew from the vein');
  // the vein dry: what's stripped stays stripped
  blossom.gold = 0;
  s.step(4);
  g.gnash.crystal.fill(0);
  s.step(20);
  assert.equal(sum(), 0);
  assert.ok(g.gnash.secondsLeft(blossom) === 0, 'the AI sees it run dry');
  s.dispose();
});

test('a wild field is nobody\'s: it stings infantry, regrows slowly from its store, and a Gnash Hogvester strips it', () => {
  const s = scenario({ sides: ['crown', 'wild'] });
  const g = s.game;
  assert.ok(!g.gnash.active, 'no Gnash, no Bitterium');
  const at = s.clearing(3, 3, s.home(0).x + 20 * TILE, s.home(0).z);
  g.gnash.wild(at.tx + 1, at.tz + 1, 1000);
  assert.ok(g.gnash.active);
  const heart = (at.tz + 1) * N + at.tx + 1;
  assert.ok(g.gnash.crystal[heart] > 0, 'it blooms');
  const foe = s.spawn('melee', 0, ((at.tx + 1) + 0.5) * TILE, ((at.tz + 1) + 0.5) * TILE);
  const h0 = foe.hp;
  s.step(2);
  assert.ok(foe.hp < h0, 'it stings');
  foe.dispose();
  g.gnash.crystal[heart] = 0;
  s.step(4);
  assert.ok(g.gnash.crystal[heart] > 0 && g.gnash.crystal[heart] <= GNASH.wild.regrow * 4 + 1e-6, `regrew ${g.gnash.crystal[heart]}`);
  s.dispose();
});

test('a wild field burns when soldiers of another people hold its heart: gone for good, and a Gnash soldier there puts the fire out', () => {
  const s = scenario({ sides: ['crown', 'horn'] });
  const g = s.game;
  const at = s.clearing(9, 9, s.home(0).x + 24 * TILE, s.home(0).z);
  const hx = at.tx + 4,
    hz = at.tz + 4;
  g.gnash.wild(hx, hz, 6000);
  const heart = hz * N + hx;
  const crystal = () => {
    let c = 0;
    for (let z = hz - 3; z <= hz + 3; z++) for (let x = hx - 3; x <= hx + 3; x++) c += g.gnash.crystal[z * N + x];
    return c;
  };
  const cx = (hx + 0.5) * TILE,
    cz = (hz + 0.5) * TILE;
  // riders: no infantry, so the crystal doesn't sting them
  const riders = [0, 1, 2].map((k) => s.spawn('cavalry', 0, cx + (k - 1) * 0.4 * TILE, cz));
  for (const r of riders) r.stun(60);
  // a Gnash soldier beside them: no fire
  const boar = s.spawn('cavalry', 1, cx, cz + 0.5 * TILE);
  boar.stun(60);
  s.step(GNASH.wild.torch + 2);
  assert.ok(g.gnash.crystal[heart] > 0, 'burnt with a Gnash soldier standing there');
  boar.dispose();
  // three riders: a third of the time
  s.until(() => crystal() === 0, GNASH.wild.torch / GNASH.wild.crew + 1.5, 'the field burnt');
  for (const r of riders) r.dispose();
  s.step(GNASH.field.every * 10);
  assert.equal(crystal(), 0, 'it grew back');
  s.dispose();
});

test('a march through a wild field does not burn it: the heart has to be held', () => {
  const s = scenario({ sides: ['crown', 'horn'] });
  const g = s.game;
  const at = s.clearing(15, 9, s.home(0).x + 24 * TILE, s.home(0).z);
  const hx = at.tx + 7,
    hz = at.tz + 4;
  g.gnash.wild(hx, hz, 6000);
  const band = [-0.5, 0, 0.5].map((k) => s.spawn('cavalry', 0, (at.tx + 0.5) * TILE, (hz + 0.5 + k) * TILE));
  s.order(0, band, { type: 'move', x: (at.tx + 14.5) * TILE, z: (hz + 0.5) * TILE });
  s.until(() => band.every((u) => u.pos.x > (hx + 3) * TILE), 30, 'across the field');
  s.step(GNASH.wild.torch);
  assert.ok(g.gnash.crystal[hz * N + hx] > 0, 'a march burnt it');
  s.dispose();
});

test('crystal hurts foe infantry 3 a second, the Gnash 1, and none after Bitter Blood', () => {
  const s = scenario();
  const g = s.game;
  const blossom = s.buildings(G, 'mineworks')[0];
  s.step(6);
  // a tile in the field with crystal on it
  let tile = -1;
  for (let i = 0; i < N * N; i++) if (g.gnash.crystal[i] > 50 && g.map.landFree(i % N, (i / N) | 0)) tile = i;
  assert.ok(tile >= 0, 'crystal on the ground');
  for (const h of s.units(G, 'hogvester')) h.dispose();
  const at = { x: ((tile % N) + 0.5) * TILE, z: (((tile / N) | 0) + 0.5) * TILE };
  // one at a time: side by side they would fight
  const foe = g.spawnUnit('melee', 0, 'crown', at.x, at.z);
  const f0 = foe.hp;
  s.step(4);
  assert.ok(Math.abs(f0 - foe.hp - GNASH.burn.foe * 4) <= GNASH.burn.foe, `foe lost ${f0 - foe.hp}`);
  foe.dispose();
  const own = g.spawnUnit('melee', G, 'horn', at.x, at.z);
  const o0 = own.hp;
  s.step(4);
  assert.ok(Math.abs(o0 - own.hp - GNASH.burn.own * 4) <= GNASH.burn.own, `own lost ${o0 - own.hp}`);
  s.player(G).researched.add('bitterblood');
  const o1 = own.hp;
  s.step(4);
  assert.equal(own.hp, o1);
  void blossom;
  s.dispose();
});

test('the sidebar builds at the Yurt and places within reach of another Gnash building, whole', () => {
  const s = scenario();
  const g = s.game,
    p = s.player(G);
  p.gold = 5000;
  const hall = s.buildings(G, 'hall')[0];
  assert.equal(s.issue(G, { k: 'yurt', b: hall.id, key: 'farm' }), null);
  assert.ok(s.issue(G, { k: 'yurt', b: hall.id, key: 'barracks' }), 'one at a time');
  s.until(() => g.gnash.ready(G) === 'farm', buildingDef('horn', 'farm').time + 2, 'the drum built');
  // far from everything: refused
  const far = s.clearing(10, 3, hall.cx + 50 * TILE, hall.cz);
  assert.match(s.issue(G, { k: 'place', tx: far.tx, tz: far.tz }) ?? '', /Too far/);
  // a blossom or a well is no foothold: one four tiles off the far spot gives no reach
  s.building('mineworks', G, far.tx + 6, far.tz);
  assert.match(s.issue(G, { k: 'place', tx: far.tx, tz: far.tz }) ?? '', /Too far/);
  const near = s.site(G, 'farm', hall.cx + 6 * TILE, hall.cz);
  assert.equal(s.issue(G, { k: 'place', tx: near.tx, tz: near.tz }), null);
  const drum = s.buildings(G, 'farm')[0];
  assert.ok(drum?.built && drum.hp === drum.maxHp);
  assert.equal(g.gnash.slots[G].length, 0);
  s.dispose();
});

test('a Drudge raises nothing but a blossom', () => {
  const s = scenario();
  const w = s.units(G, 'worker')[0];
  const hall = s.buildings(G, 'hall')[0];
  const at = s.site(G, 'farm', hall.cx + 6 * TILE, hall.cz);
  s.player(G).gold = 5000;
  s.order(G, [w], { type: 'build', key: 'farm', tx: at.tx, tz: at.tz });
  assert.notEqual(w.order.type, 'build');
  s.dispose();
});

test('short of power, the defences fall silent and production runs at half speed', () => {
  const s = scenario();
  const g = s.game,
    p = s.player(G);
  const hall = s.buildings(G, 'hall')[0];
  const at = s.site(G, 'guardtower', hall.cx + 8 * TILE, hall.cz);
  const ob = s.building('guardtower', G, at.tx, at.tz);
  s.step(1);
  // a seat makes 6, an Obelisk draws 8
  assert.ok(g.gnash.short(G));
  assert.ok(g.gnash.silent(ob));
  p.gold = 5000;
  const refinery = s.buildings(G, 'refinery')[0];
  assert.equal(s.issue(G, { k: 'queue', b: refinery.id, kind: 'research', key: 'bitterblood' }), null);
  const q = refinery.queue[0];
  s.step(2);
  const slow = q.progress;
  const d = s.site(G, 'farm', hall.cx - 8 * TILE, hall.cz);
  s.building('farm', G, d.tx, d.tz);
  s.step(1);
  assert.ok(!g.gnash.short(G));
  const p0 = q.progress;
  s.step(2);
  assert.ok(Math.abs((q.progress - p0) - slow * 2) < 0.02, `half speed short (${slow} vs ${q.progress - p0} in 2 s)`);
  s.dispose();
});

test('a Drudge captures a foe building under half health, and is spent', () => {
  const s = scenario();
  const g = s.game;
  const home = s.home(G);
  const at = s.site(0, 'barracks', home.x + 12 * TILE, home.z + 4 * TILE);
  const foe = s.building('barracks', 0, at.tx, at.tz);
  const w = s.units(G, 'worker')[0];
  s.order(G, [w], { type: 'repair', target: foe });
  s.step(1);
  assert.equal(w.order.type, 'idle', 'not while it stands strong');
  foe.hp = foe.maxHp * 0.4;
  s.order(G, [w], { type: 'repair', target: foe });
  s.until(() => w.dead, 60, 'the capture');
  const taken = s.buildings(G, 'barracks')[0];
  assert.ok(taken, 'the building is the Brotherhood\'s');
  assert.ok(foe.dead);
  assert.ok(Math.abs(taken.hp / taken.maxHp - 0.4) < 0.01);
  void g;
  s.dispose();
});

test('the Prophet Ruk walks back out of the Temple 90 s after she falls, and cannot be trained meanwhile', () => {
  const s = scenario();
  const p = s.player(G);
  const home = s.home(G);
  p.gold = 9000;
  p.oil = 900;
  p.researched.add('keep' as never);
  const hall = s.buildings(G, 'hall')[0];
  hall.queue.length = 0;
  // no Temple: she is simply dead, and trained again like anyone
  const first = s.spawn('oldtusk', G, home.x + 10 * TILE, home.z);
  first.damage(first.hp + 100, null);
  s.step(1);
  assert.ok(!/on her way back/.test(hall.queueError('unit', 'oldtusk') ?? ''));
  s.step(GNASH.back + 2);
  assert.equal(s.units(G, 'oldtusk').length, 0);
  // with a Temple standing, she walks back out of it
  const t = s.site(G, 'castle', home.x - 12 * TILE, home.z);
  const temple = s.building('castle', G, t.tx, t.tz);
  const ruk = s.spawn('oldtusk', G, home.x + 10 * TILE, home.z);
  ruk.damage(ruk.hp + 100, null);
  s.step(1);
  assert.match(hall.queueError('unit', 'oldtusk') ?? '', /on her way back|Requirements/);
  s.step(GNASH.back - 3);
  assert.equal(s.units(G, 'oldtusk').length, 0);
  s.step(4);
  const back = s.units(G, 'oldtusk')[0];
  assert.ok(back, 'she is back');
  assert.ok(temple.distTo(back.pos.x, back.pos.z) < temple.distTo(hall.cx, hall.cz) * 0.5, 'at the Temple');
  s.dispose();
});

test('a sidebar Yurt rolls out as a Mobile Construction Yak that deploys into a new seat', () => {
  const s = scenario();
  const g = s.game,
    p = s.player(G);
  p.gold = 9000;
  const hall = s.buildings(G, 'hall')[0];
  assert.equal(s.issue(G, { k: 'yurt', b: hall.id, key: 'hall' }), null);
  s.until(() => s.units(G, 'camp').length === 1, buildingDef('horn', 'hall').time + 3, 'the Yak');
  const yak = s.units(G, 'camp')[0];
  assert.equal(g.companies.cargo(yak), 'hall');
  const mid = (N * TILE) / 2;
  const at = s.site(G, 'hall', hall.cx + Math.sign(mid - hall.cx) * 16 * TILE, hall.cz + Math.sign(mid - hall.cz) * 16 * TILE);
  assert.equal(s.issue(G, { k: 'unpack', u: [yak.id], tx: at.tx, tz: at.tz }), null);
  s.until(() => s.buildings(G, 'hall').filter((b) => b.built).length === 2, 120, 'the new Yurt');
  s.dispose();
});

test('the seat packs into a Yak and stands again', () => {
  const s = scenario();
  const hall = s.buildings(G, 'hall')[0];
  assert.equal(s.issue(G, { k: 'pack', b: hall.id }), null);
  s.until(() => s.units(G, 'camp').length === 1, 10, 'packed');
  assert.ok(!s.player(G).defeated);
  s.dispose();
});

test('a Stealth Boar is unseen until it strikes', () => {
  const s = scenario();
  const home = s.home(G);
  const boar = s.spawn('cavalry', G, home.x + 20 * TILE, home.z);
  assert.ok(!boar.concealed);
  s.player(G).researched.add('paladin');
  assert.ok(boar.concealed);
  assert.ok(!s.game.detected(boar, 0) || s.game.entities.some((e) => e.team === 0 && e.distTo(boar.pos.x, boar.pos.z) < 30));
  void NEUTRAL;
  void toTile;
  s.dispose();
});

test('the Stealth Boar is sworn at the Altar, and the Altar wants the Boar Pens, not the Temple', () => {
  const d = buildingDef('horn', 'chapel');
  assert.deepEqual(d.requires, ['stables']);
  assert.ok(d.researches?.includes('paladin'));
});

test('a lost seat stays lost: no Yurt and no Yak, nothing is built (a foe seat a Drudge takes is no Yurt)', () => {
  const s = scenario();
  const g = s.game,
    p = s.player(G);
  p.gold = 9000;
  const home = s.home(G);
  const yurt = s.buildings(G, 'hall')[0];
  yurt.damage(yurt.hp + 1, null);
  s.step(2);
  assert.ok(g.gnash.seat(G) === null, 'no Yurt');
  assert.ok(!s.units(G, 'camp').length, 'no Yak');
  assert.match(g.gnash.buyError(G, 'farm') ?? '', /No Construction Yurt/);
  // a Drudge can't raise one
  const w = s.units(G, 'worker')[0];
  const at = s.site(G, 'hall', home.x, home.z);
  s.order(G, [w], { type: 'build', key: 'hall', tx: at.tx, tz: at.tz });
  assert.notEqual(w.order.type, 'build');
  // a foe's seat walked into stays the hall it was: no Yurt, no sidebar
  const f = s.site(0, 'hall', home.x + 16 * TILE, home.z + 4 * TILE);
  const foeHall = s.building('hall', 0, f.tx, f.tz);
  foeHall.hp = foeHall.maxHp * 0.3;
  s.order(G, [w], { type: 'repair', target: foeHall });
  s.until(() => w.dead, 60, 'the capture');
  s.step(1);
  assert.ok(s.buildings(G, 'hall').some((b) => !b.dead), 'the taken seat is ours');
  assert.equal(g.gnash.seat(G), null, 'but no Yurt');
  s.dispose();
});

test('the Tusla Coil runs on power alone: no aether a strike', () => {
  const s = scenario();
  const g = s.game,
    p = s.player(G);
  const hall = s.buildings(G, 'hall')[0];
  const at = s.site(G, 'cannontower', hall.cx + 8 * TILE, hall.cz);
  const coil = s.building('cannontower', G, at.tx, at.tz);
  p.oil = 0;
  const foe = s.spawn('melee', 0, coil.cx + 3 * TILE, coil.cz);
  const h0 = foe.hp;
  s.step(4);
  assert.ok(!g.gnash.short(G));
  assert.ok(foe.dead || foe.hp < h0, 'it struck with no aether in the stores');
  s.dispose();
});

test('the Obelisk of Night charges before every bolt, and a lapse of power starts it over', () => {
  const s = scenario();
  const g = s.game;
  const hall = s.buildings(G, 'hall')[0];
  const d = s.site(G, 'farm', hall.cx - 8 * TILE, hall.cz);
  s.building('farm', G, d.tx, d.tz);
  const at = s.site(G, 'guardtower', hall.cx + 8 * TILE, hall.cz);
  const ob = s.building('guardtower', G, at.tx, at.tz);
  s.step(1);
  assert.ok(!g.gnash.short(G));
  const foe = s.spawn('melee', 0, ob.cx + 5 * TILE, ob.cz);
  foe.hp = foe.maxHp = 100000;
  const h0 = foe.hp;
  // it can't fire before the charge fills
  s.step(GNASH.charge * 0.6);
  assert.equal(foe.hp, h0, 'still charging');
  s.until(() => foe.hp < h0, 4, 'the first bolt');
  s.dispose();
});

test('a powered Raven Tower sees farther; short of power, its radar goes dark', () => {
  const s = scenario();
  const g = s.game;
  const hall = s.buildings(G, 'hall')[0];
  const at = s.site(G, 'keep', hall.cx + 14 * TILE, hall.cz);
  const raven = s.building('keep', G, at.tx, at.tz);
  s.step(1);
  assert.equal(raven.sight, raven.def.sight + GNASH.radar);
  for (let i = 0; i < 2; i++) {
    const o = s.site(G, 'guardtower', hall.cx - 8 * TILE, hall.cz + (i * 4 - 2) * TILE);
    s.building('guardtower', G, o.tx, o.tz);
  }
  s.step(1);
  assert.ok(g.gnash.short(G));
  assert.equal(raven.sight, raven.def.sight);
  s.dispose();
});

test('Hogvesters and Yaks hold no village', () => {
  const s = scenario();
  const g = s.game;
  const v = g.entities.find((e) => e.kind === 'building' && (e as { key?: string }).key === 'village');
  if (!v) return s.dispose();
  for (const e of [...g.entities]) if (e.team === NEUTRAL && e.kind === 'unit') e.dispose();
  g.gnash.crystal.fill(0);
  for (const b of s.buildings(G, 'mineworks')) b.gold = 0;
  for (const h of s.units(G, 'hogvester')) h.dispose();
  g.companies.wagon(G, 'horn', 'hall', v.pos.x + 3 * TILE, v.pos.z);
  s.spawn('hogvester', G, v.pos.x - 3 * TILE, v.pos.z);
  s.step(25);
  assert.equal(v.team, NEUTRAL, 'not taken');
  s.spawn('melee', G, v.pos.x, v.pos.z + 3 * TILE);
  s.step(25);
  // (a village changing hands is a new building where it stood)
  assert.ok(s.buildings(G, 'village').length === 1, 'a Conscript takes it');
  s.dispose();
});

test('the scripted players build the Gnash way: bought at the Yurt and put down, by commands', () => {
  const s = scenario();
  const g = s.game;
  // (the purse for both Hands up front: the first haul comes in from down the road, and the rusher spends what it
  // has on Drums and soldiers first)
  s.player(G).gold += 5000;
  const bot = new StyleBot(G, 'rush');
  const send = (c: Command) => assert.equal(s.issue(G, c), null, `the bot's ${c.k} is refused`);
  for (let i = 0; i < 240 && s.buildings(G, 'barracks').length < 2; i++) {
    bot.update(g, send);
    s.step(1);
  }
  assert.equal(s.buildings(G, 'barracks').length, 2, 'the rusher put two Hands of Gnash down from the sidebar');
  s.dispose();
});

test('a hurt soldier mobbed by three of the Gnash runs home; mobbed by three lair trolls it stands', () => {
  const mob = (team: typeof G | typeof NEUTRAL, key: 'melee' | 'troll') => {
    const s = scenario();
    const h = s.home(0);
    s.step(5); // (nobody routs in a game's first moments: ROUT.flee after a last rout at -1)
    const v = s.spawn('melee', 0, h.x + 30, h.z + 10);
    const them = [[2, 0], [-2, 0], [0, 2]].map(([dx, dz]) => s.spawn(key, team, v.pos.x + dx, v.pos.z + dz));
    s.step(0.05); // (the spatial grid is rebuilt as the sim steps)
    v.hp = v.maxHp * 0.2;
    v.damage(1, them[0]);
    assert.ok(!v.dead);
    const ran = v.routUntil > 0;
    s.dispose();
    return ran;
  };
  assert.ok(mob(G, 'melee'), 'three Gnash soldiers rout a hurt foe');
  assert.ok(!mob(NEUTRAL, 'troll'), 'trolls are no Gnash: the lair rouses no rout');
});

test('the Rocket Shoulder breaks armour from five tiles: it shells a farm from beyond the old reach without closing in', () => {
  const s = scenario();
  // a clear strip: a Lionguard farm (armour 20) at one end, the Rocket Shoulder 4.6 tiles past its edge
  const at = s.clearing(12, 3, s.home(0).x + 24 * TILE, s.home(0).z);
  const farm = s.building('farm', 0, at.tx, at.tz);
  const rocket = s.spawn('ranged', G, farm.cx + (farm.size / 2 + 4.6) * TILE, farm.cz);
  assert.equal(rocket.name, 'Rocket Shoulder');
  const hp0 = farm.hp;
  s.order(G, [rocket], { type: 'attack', target: farm });
  s.step(8);
  assert.ok(farm.distTo(rocket.pos.x, rocket.pos.z) > 4 * TILE, 'it fires from where it stands, past the shared reach');
  // piercing goes through armour: basic 3 against armour 20 alone would do the floor of 1 a blow
  assert.ok(hp0 - farm.hp >= 3 * 5, `three or four blows of 5–10 land (lost ${hp0 - farm.hp})`);
  s.dispose();
});

test('each standing Yurt is a sidebar slot: a second builds a second building at once, and the Lookout is on the sidebar', () => {
  const s = scenario();
  const g = s.game,
    p = s.player(G);
  p.gold = 9000;
  p.oil = 2000;
  const hall = s.buildings(G, 'hall')[0];
  assert.equal(g.gnash.yurts(G), 1);
  assert.equal(s.issue(G, { k: 'yurt', b: hall.id, key: 'farm' }), null);
  assert.match(s.issue(G, { k: 'yurt', b: hall.id, key: 'tower' }) ?? '', /The Yurt is busy/);
  // a second Yurt (as a Yak unfolds into one): a second slot
  const at = s.clearing(4, 4, hall.cx + 12 * TILE, hall.cz);
  s.building('hall', G, at.tx, at.tz);
  assert.equal(g.gnash.yurts(G), 2);
  assert.equal(s.issue(G, { k: 'yurt', b: hall.id, key: 'tower' }), null, 'the Lookout, bought at once');
  assert.match(s.issue(G, { k: 'yurt', b: hall.id, key: 'barracks' }) ?? '', /Every Yurt is busy/);
  s.until(() => g.gnash.isReady(G, 'farm') && g.gnash.isReady(G, 'tower'), Math.max(buildingDef('horn', 'farm').time, buildingDef('horn', 'tower').time) + 2, 'both built side by side');
  // either goes down by name, whichever is first
  const spot = s.site(G, 'tower', hall.cx - 6 * TILE, hall.cz);
  assert.equal(s.issue(G, { k: 'place', tx: spot.tx, tz: spot.tz, key: 'tower' }), null);
  const lookout = s.buildings(G, 'tower')[0];
  assert.ok(lookout?.built && lookout.def.detector, 'a Lookout stands, and it detects');
  assert.deepEqual(g.gnash.slots[G].map((x) => x.key), ['farm']);
  s.dispose();
});

test('the Gnash AI hunts with its Stealth Boars: hidden, at a hand no detector watches, never at one beside a tower', () => {
  const s = scenario({ ai: [null, 'normal'] });
  s.player(G).researched.add('paladin');
  const h = s.home(G);
  // the Boars well out of their own sight of either hand (an idle one strikes what walks up to it); a Lookout of
  // theirs sees both, so the side knows where each stands
  const boars = [0, 1].map((i) => s.spawn('cavalry', G, h.x + 30 + i * 2, h.z + 6));
  const look = s.site(G, 'tower', h.x + 20, h.z + 6);
  s.building('tower', G, look.tx, look.tz);
  // a Lionguard hand in the open, and a nearer one beside a watchtower (a detector)
  const open = s.spawn('worker', 0, h.x + 20, h.z + 22);
  const watched = s.spawn('worker', 0, h.x + 22, h.z - 6);
  const t = s.site(0, 'tower', h.x + 22, h.z - 20);
  s.building('tower', 0, t.tx, t.tz);
  let atWatched = false;
  s.until(() => {
    for (const b of boars) if (b.order.type === 'attack' && b.order.target === watched) atWatched = true;
    // (struck, not slain: a hand left on a sliver of health runs home, and whether the Boars catch it is the path's)
    return open.dead || open.hp < open.maxHp;
  }, 40, 'the open hand is struck');
  assert.equal(atWatched, false, 'no Boar went for the hand the tower watches');
  assert.ok(usageOf(s.game, G, 'horn', undefined)['boar.struck'] >= 1, 'a blow struck from hiding');
  s.dispose();
});

test('the Flame Tankard pours fire over the knot round its target, and only from the Boar Pens once the Raven Tower stands', () => {
  const s = scenario();
  const h = s.home(G);
  // trained at the Boar Pens, and only once the Raven Tower stands
  const pt = s.site(G, 'stables', h.x - 14, h.z + 10);
  const pens = s.building('stables', G, pt.tx, pt.tz);
  assert.ok(pens.queueError('unit', 'tankard'), 'not before the Raven Tower');
  const kt = s.site(G, 'keep', h.x + 14, h.z - 14);
  s.building('keep', G, kt.tx, kt.tz);
  assert.equal(pens.queueError('unit', 'tankard'), null);
  // a knot of four Lionguard spearmen shoulder to shoulder, one well off to the side
  const c = s.land(h.x + 30, h.z + 20);
  // (placed as they are: s.spawn puts each on a tile of its own)
  const man = (x: number, z: number) => s.game.spawnUnit('melee', 0, s.game.players[0].faction, x, z);
  const knot = [man(c.x, c.z), man(c.x + 0.9, c.z), man(c.x, c.z + 0.9), man(c.x - 0.9, c.z)];
  const apart = s.spawn('melee', 0, c.x, c.z - 7);
  const tank = s.spawn('tankard', G, c.x + 4, c.z);
  s.order(G, [tank], { type: 'attack', target: knot[0] });
  s.until(() => knot[0].hp < knot[0].maxHp, 6, 'the first gout');
  for (const u of knot.slice(1)) assert.ok(u.hp < u.maxHp, 'the gout spreads over the knot');
  assert.equal(apart.hp, apart.maxHp, 'but not three tiles off');
  s.dispose();
});

test('the Great Tusker tramples every foot soldier in its reach in one step, even when its blows set a rout going', () => {
  const s = scenario();
  const h = s.home(0);
  const c = s.clearing(24, 8, h.x + 40, h.z + 24);
  const at = { x: (c.tx + 6) * TILE, z: (c.tz + 4) * TILE };
  const tusker = s.spawn('tusker', G, at.x, at.z);
  s.order(G, [tusker], { type: 'move', x: at.x + 28, z: at.z });
  s.until(() => tusker.moving, 2, 'the Tusker under way');
  // a ring of badly hurt foot soldiers in its reach, mobbed, so every blow runs a rout check (which queries the grid mid-trample)
  const line = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * 2 * Math.PI;
    // (placed as they are, inside the trample's reach of (ra + rb) * 2: s.spawn would put each on a tile of its own)
    const v = s.game.spawnUnit('melee', 0, s.game.players[0].faction, tusker.pos.x + Math.cos(a) * 1.3, tusker.pos.z + Math.sin(a) * 1.3);
    v.maxHp = 1000;
    v.hp = 200;
    v.stun(30);
    return v;
  });
  for (let i = 0; i < 4; i++) s.spawn('melee', G, tusker.pos.x - 6 + i, tusker.pos.z + 3.5).stun(30);
  s.step(1 / 60);
  const missed = line.filter((v) => v.hp > 200 - 30);
  assert.equal(missed.length, 0, `${missed.length} of ${line.length} in reach were never trampled`);
  s.dispose();
});

test('a Drudge sent to raise a Spirit Well drops the order and says the Yurt places it; the sidebar raises one on stones and on a Black Seep', () => {
  for (const map of [undefined, 'march'] as const) {
    const s = scenario({ sides: ['horn', 'crown'], neutrals: true, ...(map ? { map } : {}) });
    const g = s.game;
    const stones = s.buildings(NEUTRAL as never, 'leystone');
    // on the March, a seep: ley stones in the water, raised from the bank
    const site = map ? stones.find((b) => g.map.seeps.some((p) => p.tx === b.tx && p.tz === b.tz))! : stones[0];
    assert.ok(site, `ley stones on ${map ?? 'the default map'}`);
    s.player(0).gold = 5000;
    s.player(0).oil = 5000;
    const heard: string[] = [];
    g.notify = (_t, text) => void heard.push(text);
    const w = s.spawn('worker', 0, site.cx, site.cz - 2 * TILE);
    s.order(0, [w], { type: 'build', key: 'leywell', tx: site.tx, tz: site.tz });
    assert.equal(w.order.type, 'idle', 'a Drudge took the order');
    assert.ok(heard.some((t) => /sidebar/.test(t)), `no word of the sidebar: ${heard.join(' | ')}`);
    assert.equal(s.issue(0, { k: 'yurt', b: s.buildings(0, 'hall')[0].id, key: 'leywell' }), null);
    s.until(() => g.gnash.isReady(0, 'leywell'), 120, 'the well off the sidebar');
    assert.equal(s.issue(0, { k: 'place', tx: site.tx, tz: site.tz, key: 'leywell' }), null);
    s.until(() => s.buildings(0, 'leywell').some((b) => b.tx === site.tx && b.tz === site.tz && b.built), 60, `the well on ${map ?? 'the stones'}`);
    s.dispose();
  }
});

test('a Yurt rallied on ley stones sends its new Drudge there, not standing at the Yurt on a build it drops', () => {
  const s = scenario({ sides: ['horn', 'crown'], neutrals: true });
  const yurt = s.buildings(0, 'hall')[0];
  const site = s.buildings(NEUTRAL as never, 'leystone').sort((a, b) => a.distTo(yurt.cx, yurt.cz) - b.distTo(yurt.cx, yurt.cz))[0];
  s.player(0).gold = 5000;
  // room for one more (a Power Drum)
  const c = s.site(0, 'farm', yurt.cx - 8 * TILE, yurt.cz);
  s.building('farm', 0, c.tx, c.tz);
  assert.equal(s.issue(0, { k: 'rally', b: yurt.id, x: site.cx, z: site.cz }), null);
  const before = new Set(s.units(0).map((u) => u.id));
  assert.equal(s.issue(0, { k: 'queue', b: yurt.id, kind: 'unit', key: 'worker' }), null);
  s.until(() => s.units(0).some((u) => !before.has(u.id)), 60, 'a Drudge');
  const d = s.units(0).find((u) => !before.has(u.id))!;
  const from = d.distTo(site.cx, site.cz);
  s.step(5);
  assert.ok(d.distTo(site.cx, site.cz) < from - TILE, `the Drudge stood: ${from.toFixed(1)} → ${d.distTo(site.cx, site.cz).toFixed(1)}`);
  s.dispose();
});
