/**
 * The Moot's Age of Empires homage (docs/MAP-HOMAGES.md): two Relic Shrines on the hill, held by presence, their
 * relics a sight boon to the holder or an Empire Monk's to carry home, switched off by `moot:-shrines`; and a Boar
 * Wallow in each half of the field (`moot:-boars`); a stray flock before each hall (`moot:-flocks`); the Market Road (`moot:-market`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap, N, TILE } from '../src/world/GameMap';
import { NEUTRAL } from '../src/core/defs';
import { SHRINE } from '../src/core/Shrines';
import { carriesRelic } from '../src/core/Relics';
import { orderCmd } from '../src/core/Commands';
import { WALLOW } from '../src/core/Wallows';
import { Unit } from '../src/entities/Unit';
import { FLOCK, herder } from '../src/core/Flocks';
import { MARKET, isCart } from '../src/core/Market';
import { usageOf } from '../src/core/usage';
import { Building } from '../src/entities/Building';

const shrineAt = (s: ReturnType<typeof scenario>, k = 0) => s.buildings(NEUTRAL as never, 'shrine')[k];

test('the Moot has two Relic Shrines on open ground, turned half round, and moot:-shrines takes them away', () => {
  for (let layout = 0; layout < 12; layout++) {
    const m = new GameMap(7, 4, layout, 'moot');
    assert.equal(m.shrines.length, 2);
    const [a, b] = m.shrines;
    assert.deepEqual([b.tx, b.tz], [N - 2 - a.tx, N - 2 - a.tz]);
    const sites = [...m.mines.map((v) => ({ ...v, s: 3 })), ...m.villages.map((v) => ({ ...v, s: 3 })), ...m.leys.map((v) => ({ ...v, s: 2 })), ...m.lairs.map((v) => ({ ...v, s: 3 })), ...m.ruins.map((v) => ({ ...v, s: 2 }))];
    for (const sh of m.shrines) {
      for (let z = sh.tz; z < sh.tz + 2; z++) for (let x = sh.tx; x < sh.tx + 2; x++) assert.ok(m.landFree(x, z), `layout ${layout}: shrine tile ${x},${z} is open land`);
      for (const o of sites) assert.ok(o.tx >= sh.tx + 3 || o.tx + o.s + 1 <= sh.tx || o.tz >= sh.tz + 3 || o.tz + o.s + 1 <= sh.tz, `layout ${layout}: a site at ${o.tx},${o.tz} crowds the shrine`);
    }
  }
  assert.equal(new GameMap(7, 4, 0, 'moot', ['shrines']).shrines.length, 0);
  const s = scenario({ map: 'moot', sides: ['crown', 'wild', 'horn', 'well'], featuresOff: ['shrines'] });
  s.step(2);
  assert.equal(s.game.sites.shrines, null);
  assert.equal(s.buildings(NEUTRAL as never, 'shrine').length, 0);
  s.dispose();
});

test("a Relic Shrine is held by whoever stands at it alone, and its holder's units nearby see a tenth farther", () => {
  const s = scenario({ map: 'moot', sides: ['wild', 'horn', 'well', 'rime'] });
  const g = s.game;
  const sh = shrineAt(s);
  s.step(1);
  assert.equal(g.sites.shrines!.holder(sh), null);
  s.spawn('melee', 0, sh.cx + 3, sh.cz + 3);
  const near = s.spawn('ranged', 0, sh.cx + 12, sh.cz);
  const sight = near.seeing;
  s.step(2);
  assert.equal(g.sites.shrines!.holder(sh), 0);
  assert.ok(Math.abs(near.seeing - sight * SHRINE.sight) < 1e-9, `sees ${near.seeing} against ${sight}`);
  // a foe beside it: nobody holds it, and the boon is gone
  s.spawn('melee', 1, sh.cx - 3, sh.cz - 3);
  s.step(2);
  assert.equal(g.sites.shrines!.holder(sh), null, 'contested');
  assert.equal(near.seeing, sight);
  s.dispose();
});

test("an Empire Monk lifts a shrine's relic to carry home, and the bare shrine gives nothing after", () => {
  const s = scenario({ map: 'moot', sides: ['crown', 'horn', 'well', 'rime'] });
  const g = s.game;
  // (the shrines are the Moot's two relics: no loose ones are seeded for the Empire)
  assert.equal(s.buildings(NEUTRAL as never, 'relic').length, 0);
  const sh = shrineAt(s);
  const monk = s.spawn('caster', 0, sh.cx + 3, sh.cz + 3);
  // (a soldier stands guard: the Monk sets off with what he lifted)
  g.apply(0, orderCmd([s.spawn('melee', 0, sh.cx - 3, sh.cz + 3)], { type: 'standGround' }));
  s.step(2);
  assert.ok(carriesRelic(g, monk), 'the Monk carries it');
  assert.equal(g.sites.shrines!.full(sh), false);
  const near = s.spawn('melee', 0, sh.cx + 8, sh.cz);
  const sight = near.seeing;
  s.step(2);
  assert.equal(g.sites.shrines!.holder(sh), 0, 'still held');
  assert.equal(near.seeing, sight, 'but a bare shrine gives no sight');
  s.dispose();
});

const boarsOf = (s: ReturnType<typeof scenario>) => s.game.entities.filter((e): e is Unit => e instanceof Unit && e.key === 'boar' && !e.dead);

test('the Moot has a Boar Wallow in each half of the field, turned half round, two boars at each; moot:-boars takes them away', () => {
  for (const seed of [7, 100])
    for (const layout of [0, 5, 10]) {
      const m = new GameMap(seed, 4, layout, 'moot');
      assert.equal(m.wallows.length, 2);
      const [a, b] = m.wallows;
      assert.equal(a.tx + a.tz, N - 2, 'on the line between the corners');
      assert.deepEqual([b.tx, b.tz], [N - 2 - a.tx, N - 2 - a.tz]);
    }
  const s = scenario({ map: 'moot', sides: ['crown', 'crown', 'horn', 'horn'], neutrals: true });
  assert.equal(s.buildings(NEUTRAL as never, 'wallow').length, 2);
  assert.equal(boarsOf(s).length, 2 * WALLOW.boars);
  s.dispose();
  const off = scenario({ map: 'moot', sides: ['crown', 'crown', 'horn', 'horn'], featuresOff: ['boars'], neutrals: true });
  assert.equal(boarsOf(off).length + off.buildings(NEUTRAL as never, 'wallow').length, 0);
  off.dispose();
});

test('a boar leaves a passer-by alone, fights back when struck, and pays its killer', () => {
  const s = scenario({ map: 'moot', sides: ['crown', 'crown', 'horn', 'horn'], neutrals: true });
  const g = s.game;
  const boar = boarsOf(s)[0];
  // a worker walking past is let be
  const passer = s.spawn('worker', 2, boar.pos.x + 2, boar.pos.z);
  g.apply(2, orderCmd([passer], { type: 'standGround' }));
  s.step(4);
  assert.equal(passer.hp, passer.maxHp, 'the boar left the passer-by alone');
  passer.dispose();
  // struck, it fights back, and the side that slays it takes the gold
  const hunters = [0, 1, 2].map((k) => s.spawn('melee', 0, boar.pos.x + 2, boar.pos.z - 1 + k));
  const gold = g.players[0].gold;
  g.apply(0, orderCmd(hunters, { type: 'attack', target: boar }));
  s.step(30);
  assert.ok(boar.dead, 'the boar fell');
  assert.ok(hunters.some((u) => u.hp < u.maxHp), 'it fought back');
  assert.ok(g.players[0].gold >= gold + WALLOW.gold, `paid ${g.players[0].gold - gold}`);
  s.dispose();
});

const straysOf = (s: ReturnType<typeof scenario>) => s.game.entities.filter((e): e is Unit => e instanceof Unit && e.key === 'critter' && !e.dead && herder(s.game, e) !== undefined && s.game.map.flocks.some((f) => Math.hypot(e.pos.x / TILE - f.tx, e.pos.z / TILE - f.tz) < 4));

test('the Moot has a stray flock before each hall, the four twins of one spot on open land; moot:-flocks takes them away', () => {
  for (const seed of [7, 100, 12345])
    for (const layout of [0, 5, 10]) {
      const m = new GameMap(seed, 4, layout, 'moot');
      assert.equal(m.flocks.length, 4, `seed ${seed} layout ${layout}`);
      const [a, ah, r, rh] = m.flocks;
      const M = N - 1;
      assert.deepEqual([ah.tx, ah.tz, r.tx, r.tz, rh.tx, rh.tz], [M - a.tx, M - a.tz, M - a.tz, M - a.tx, a.tz, a.tx]);
      for (const f of m.flocks) for (let z = f.tz - 3; z <= f.tz + 3; z++) for (let x = f.tx - 3; x <= f.tx + 3; x++) assert.ok(m.landFree(x, z));
    }
  const s = scenario({ map: 'moot', sides: ['crown', 'crown', 'horn', 'horn'], neutrals: true });
  assert.equal(straysOf(s).length, 4 * FLOCK.sheep);
  s.dispose();
  const off = scenario({ map: 'moot', sides: ['crown', 'crown', 'horn', 'horn'], featuresOff: ['flocks'], neutrals: true });
  assert.equal(off.game.map.flocks.length, 0);
  off.dispose();
});

test('a stray sheep is claimed by the first side beside it, walks itself home and pays there; met unguarded, it is rustled', () => {
  const s = scenario({ map: 'moot', sides: ['crown', 'crown', 'horn', 'horn'], neutrals: true });
  const g = s.game;
  const sheep = straysOf(s)[0];
  const scout = s.spawn('melee', 0, sheep.pos.x + 1.5 * TILE, sheep.pos.z);
  g.apply(0, orderCmd([scout], { type: 'standGround' }));
  s.step(1);
  assert.equal(herder(g, sheep), 0);
  // guarded, a foe walking up takes nothing
  const foe = s.spawn('melee', 2, sheep.pos.x - 1.5 * TILE, sheep.pos.z);
  g.apply(2, orderCmd([foe], { type: 'standGround' }));
  s.step(1);
  assert.equal(herder(g, sheep), 0);
  // the guard gone, the foe has it, and it turns for the foe's hall
  g.perish(scout);
  s.step(1);
  assert.equal(herder(g, sheep), 2);
  g.perish(foe);
  const gold = g.players[2].gold;
  for (let t = 0; t < 400 && !sheep.dead; t += 5) s.step(5);
  assert.ok(sheep.dead, 'home and gone');
  assert.ok(g.players[2].gold - gold >= FLOCK.gold, `paid ${g.players[2].gold - gold}`);
  s.dispose();
});

test("the Moot's Market Road joins each side's two field villages, the far side's turned half round; moot:-market takes it away", () => {
  for (const seed of [7, 100])
    for (const layout of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 96, 1234, 9999]) {
      const m = new GameMap(seed, 4, layout, 'moot');
      assert.equal(m.markets.length, 2, `seed ${seed} layout ${layout}`);
      const [[a, b], [ta, tb]] = m.markets;
      for (const v of [a, b, ta, tb]) assert.ok(m.villages.some((o) => o.tx === v.tx && o.tz === v.tz));
      assert.deepEqual([ta.tx, ta.tz, tb.tx, tb.tz], [N - 3 - a.tx, N - 3 - a.tz, N - 3 - b.tx, N - 3 - b.tz]);
      assert.ok(a.tz > a.tx && b.tz > b.tx, "both on the first side's half");
    }
  assert.equal(new GameMap(7, 4, 0, 'moot', ['market']).markets.length, 0);
});

test('held by one alliance, the two markets send a cart that pays at each end for the road; lose one and the cart is called off', () => {
  const s = scenario({ map: 'moot', sides: ['crown', 'crown', 'horn', 'horn'], alliances: [0, 0, 1, 1], neutrals: true });
  const g = s.game;
  const [a, b] = g.map.markets[0].map((v) => s.game.entities.find((e) => e instanceof Building && e.key === 'village' && e.tx === v.tx && e.tz === v.tz) as Building);
  // side 0 takes one market, its ally side 1 the other
  for (const [v, t] of [[a, 0], [b, 1]] as const) for (let k = 0; k < 3; k++) s.spawn('melee', t, v.cx + 7, v.cz + k * 2);
  s.step(15);
  const villageAt = (v: { tx: number; tz: number }) => g.entities.find((e) => e instanceof Building && !e.dead && e.key === 'village' && e.tx === v.tx && e.tz === v.tz) as Building;
  const [va, vb] = g.map.markets[0].map(villageAt);
  assert.deepEqual([va.team, vb.team], [0, 1]);
  s.step(2);
  const cart = g.players[0].units.find((u) => !u.dead && u.key === 'wagon' && isCart(g, u));
  assert.ok(cart, "a cart sets out from side 0's market");
  const leg = (Math.hypot(va.cx - vb.cx, va.cz - vb.cz) / TILE) * MARKET.rate;
  for (let t = 0; t < 300 && !usageOf(g, 1, 'crown', 'moot')['market.gold']; t += 5) s.step(5);
  assert.ok(Math.abs(usageOf(g, 1, 'crown', 'moot')['market.gold'] - leg) < 1, `side 1 paid a leg's ${Math.round(leg)} at its end`);
  // a foe takes side 1's market: the cart is called off
  for (const u of g.players[1].units) if (!u.dead && !u.isWorker && u.key === 'melee') g.perish(u);
  for (let k = 0; k < 4; k++) s.spawn('melee', 2, vb.cx + 7, vb.cz + k * 2);
  s.step(20);
  assert.equal(villageAt(g.map.markets[0][1]).team, 2);
  assert.ok(cart!.dead, 'called off');
  s.dispose();
});
