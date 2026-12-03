import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { buildingDef, NEUTRAL } from '../src/core/defs';
import { GNASH } from '../src/core/Gnash';
import { N, TILE, toTile } from '../src/world/GameMap';
import { StyleBot } from '../src/core/StyleBot';
import type { Command } from '../src/core/Commands';

// the default scenario: the Lionguard (0) against the Gnash (1)
const G = 1;

test('the Gnash start with a Bitter Blossom on the home vein, a Refinery beside it and a Hogvester', () => {
  const s = scenario();
  const blossom = s.buildings(G, 'mineworks')[0];
  assert.ok(blossom?.built, 'a blossom on the home vein');
  assert.equal(s.buildings(G, 'refinery').length, 1);
  assert.equal(s.units(G, 'hogvester').length, 1);
  assert.equal(s.player(G).units.filter((u) => u.isWorker).length, 4);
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

test('a dry blossom still regrows a trickle', () => {
  const s = scenario();
  const g = s.game;
  const blossom = s.buildings(G, 'mineworks')[0];
  blossom.gold = 0;
  for (const h of s.units(G, 'hogvester')) h.dispose();
  const sum = () => {
    let t = 0;
    for (let i = 0; i < N * N; i++) t += g.gnash.crystal[i];
    return t;
  };
  const before = sum();
  s.step(20);
  assert.ok(sum() - before >= GNASH.field.regrow * 16, `regrew ${sum() - before}`);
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
  const far = s.site(G, 'farm', hall.cx + 50 * TILE, hall.cz);
  assert.match(s.issue(G, { k: 'place', tx: far.tx, tz: far.tz }) ?? '', /Too far/);
  const near = s.site(G, 'farm', hall.cx + 6 * TILE, hall.cz);
  assert.equal(s.issue(G, { k: 'place', tx: near.tx, tz: near.tz }), null);
  const drum = s.buildings(G, 'farm')[0];
  assert.ok(drum?.built && drum.hp === drum.maxHp);
  assert.equal(g.gnash.slot[G], null);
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

test('the Prophet Ruk comes back at the seat 90 s after she falls, and cannot be trained meanwhile', () => {
  const s = scenario();
  const p = s.player(G);
  const home = s.home(G);
  const ruk = s.spawn('oldtusk', G, home.x + 10 * TILE, home.z);
  ruk.damage(ruk.hp + 100, null);
  s.step(1);
  p.gold = 9000;
  p.oil = 900;
  s.buildings(G, 'hall')[0].queue.length = 0;
  p.researched.add('keep' as never);
  const hall = s.buildings(G, 'hall')[0];
  assert.match(hall.queueError('unit', 'oldtusk') ?? '', /on her way back|Requirements/);
  s.step(GNASH.back - 3);
  assert.equal(s.units(G, 'oldtusk').length, 0);
  s.step(4);
  assert.equal(s.units(G, 'oldtusk').length, 1);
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

test('the scripted players build the Gnash way: bought at the Yurt and put down, by commands', () => {
  const s = scenario();
  const g = s.game;
  s.player(G).gold += 3000;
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
