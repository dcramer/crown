import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { unitDef } from '../src/core/defs';
import { CONTRACTS, ZERO } from '../src/core/Company';
import { Building } from '../src/entities/Building';
import { TILE } from '../src/world/GameMap';
import { usageOf } from '../src/core/usage';

/** The Company of Zeroes against the Lionguard, gold to spare. */
function company() {
  const s = scenario({ sides: ['coin', 'crown'] });
  const p = s.player(0);
  p.gold = 50000;
  p.oil = 5000;
  const hq = s.buildings(0).find((b) => b.def.seat)!;
  const co = s.game.companies.company;
  return { s, p, hq, co };
}

/** A unit and its mates as one squad, beside (x,z). */
function squad(s: ReturnType<typeof company>['s'], key: 'melee' | 'ranged' | 'ribald' | 'worker', team: 0 | 1, x: number, z: number) {
  const u = s.spawn(key, team, x, z);
  return s.game.companies.company.muster(u, null)!;
}

test('the company starts with a squad of Pikeneers and a stake on the home vein, and raises no works', () => {
  const { s, co } = company();
  const pikes = s.units(0, 'worker');
  assert.equal(pikes.length, unitDef('coin', 'worker').squad);
  assert.equal(new Set(pikes.map((u) => co.squadOf(u))).size, 1, 'one squad');
  const stake = co.stakes.find((x) => x.team === 0);
  assert.ok(stake && stake.kind === 'vein' && stake.linked);
  assert.equal(s.buildings(0, 'mineworks').length, 0);
  s.dispose();
});

test('Pikeneers trained at the HQ come as a squad of three', () => {
  const { s, hq, co } = company();
  s.building('farm', 0, s.site(0, 'farm', hq.cx - 12, hq.cz).tx, s.site(0, 'farm', hq.cx - 12, hq.cz).tz);
  const before = s.units(0, 'worker').length;
  assert.equal(s.issue(0, { k: 'queue', b: hq.id, kind: 'unit', key: 'worker' }), null);
  s.until(() => s.units(0, 'worker').length > before, unitDef('coin', 'worker').time + 2, 'the Pikeneers');
  const fresh = s.units(0, 'worker').slice(before);
  assert.equal(fresh.length, 3);
  assert.equal(co.squadOf(fresh[0])?.men.length, 3);
  s.dispose();
});

test('squads: a Triflemen order trains the whole squad, which is one selection', () => {
  const { s, hq, co } = company();
  const c = s.site(0, 'barracks', hq.cx + 14, hq.cz);
  const post = s.building('barracks', 0, c.tx, c.tz);
  s.building('farm', 0, s.site(0, 'farm', hq.cx - 12, hq.cz).tx, s.site(0, 'farm', hq.cx - 12, hq.cz).tz);
  assert.equal(s.issue(0, { k: 'queue', b: post.id, kind: 'unit', key: 'melee' }), null);
  s.until(() => s.units(0, 'melee').length > 0, unitDef('coin', 'melee').time + 2, 'the Triflemen');
  const men = s.units(0, 'melee');
  assert.equal(men.length, 4);
  const sq = co.squadOf(men[0])!;
  assert.equal(sq.men.length, 4);
  assert.deepEqual(new Set(co.expand([men[2]])), new Set(men), 'clicking one selects them all');
  s.dispose();
});

test('a short squad buys back a man beside a camp building, for its share of the price; a wiped squad is gone', () => {
  const { s, p, hq, co } = company();
  for (const dz of [-14, 14]) {
    const c = s.site(0, 'farm', hq.cx - 14, hq.cz + dz);
    s.building('farm', 0, c.tx, c.tz);
  }
  const sq = squad(s, 'melee', 0, hq.cx + 12, hq.cz);
  s.step(0.5);
  sq.men[3].damage(1000, null);
  assert.equal(sq.men.length, 3);
  const gold = p.gold,
    earned = p.stats.gold;
  s.until(() => sq.men.length === 4, ZERO.reinforce.every + 3, 'the man bought back');
  // (what was spent: the treasury's fall plus what came in meanwhile)
  assert.equal(Math.round(gold - p.gold + p.stats.gold - earned), Math.ceil(unitDef('coin', 'melee').cost.gold / 4));
  // far from the camp, no one comes
  const far = squad(s, 'melee', 0, hq.cx + 70, hq.cz + 40);
  s.step(0.5);
  far.men[0].damage(1000, null);
  s.step(ZERO.reinforce.every * 2);
  assert.equal(far.men.length, 3);
  for (const m of [...far.men]) m.damage(1000, null);
  assert.ok(!co.squads.includes(far), 'wiped out');
  s.dispose();
});

test('stakes: a squad that stands ten seconds at a site stakes it; it pays only while it links home', () => {
  const { s, p, co } = company();
  // a vein out of reach of every camp (the foe's home vein is under its works)
  const halls = s.game.entities.filter((e): e is Building => e instanceof Building && !e.dead && !!e.def.seat);
  const vein = s.game.entities.find((e): e is Building => e instanceof Building && !e.dead && !e.removed && e.key === 'goldmine' && e.gold > 0 && halls.every((h) => e.distTo(h.cx, h.cz) > (ZERO.link + 4) * TILE))!;
  const sq = squad(s, 'melee', 0, vein.cx + vein.size * TILE, vein.cz);
  s.step(ZERO.plant - 2);
  assert.equal(co.stakeOn(vein, 0), null, 'not yet');
  s.until(() => !!co.stakeOn(vein, 0), 6, 'the stake');
  const stake = co.stakeOn(vein, 0)!;
  assert.equal(stake.linked, false, 'cut off: no camp building within a link');
  const before = vein.gold;
  s.step(3);
  assert.equal(vein.gold, before, 'a cut stake pays nothing');
  // a Cook Tent pitched within a link carries the chain on
  const c = s.site(0, 'farm', vein.cx - 10 * TILE, vein.cz);
  s.building('farm', 0, c.tx, c.tz);
  const gold = p.gold;
  s.step(3);
  assert.ok(stake.linked);
  assert.ok(vein.gold < before, 'a linked vein stake draws from its vein');
  assert.ok(p.gold > gold);
  void sq;
  s.dispose();
});

test('a foe standing on a stake, unopposed, pulls it down', () => {
  const { s, hq, co } = company();
  const stake = co.stakes.find((x) => x.team === 0)!;
  // the Pikeneers away from it
  for (const u of s.units(0, 'worker')) s.order(0, [u], { type: 'move', x: hq.cx - 20, z: hq.cz - 20 });
  s.step(4);
  for (let i = 0; i < 2; i++) s.spawn('melee', 1, stake.x + stake.site.size * TILE * 0.5 + 1 + i, stake.z);
  s.until(() => !co.stakes.includes(stake), ZERO.pull + 3, 'the flag pulled down');
  s.dispose();
});

test('cover: a man beside the trees takes less from arrows, the same from a blade', () => {
  const { s, co } = company();
  const m = s.game.map;
  // a tree with open ground beside it
  let at: { x: number; z: number } | null = null;
  for (let i = 0; i < 256 * 256 && !at; i++) {
    const tx = i % 256,
      tz = Math.floor(i / 256);
    if (m.trees[tz * 256 + tx] && m.landFree(tx + 1, tz) && m.landFree(tx + 2, tz) && tx > 20 && tz > 20 && tx < 230 && tz < 230) at = s.tile(tx + 1, tz);
  }
  assert.ok(at);
  const sq = squad(s, 'melee', 0, at.x, at.z);
  const u = sq.men.find((x) => Math.abs(x.pos.x - at!.x) < 0.1 && Math.abs(x.pos.z - at!.z) < 0.1) ?? sq.men[0];
  s.order(0, [u], { type: 'standGround' });
  s.step(1);
  assert.ok(co.inCover(u), 'in cover');
  const archer = s.spawn('ranged', 1, at.x + 30, at.z + 30);
  const sword = s.spawn('melee', 1, at.x + 34, at.z + 30);
  assert.equal(co.taken(u, 100, archer), 100 * ZERO.cover);
  assert.equal(co.taken(u, 100, sword), 100);
  s.dispose();
});

test('the Ribald Gun suppresses infantry (half pace, half a blow) and pins it when kept up', () => {
  const { s, hq, co } = company();
  const gun = s.spawn('ribald', 0, hq.cx + 20, hq.cz);
  const foe = s.spawn('melee', 1, hq.cx + 40, hq.cz);
  co.taken(foe, 1, gun);
  assert.ok(co.suppressed(foe));
  assert.equal(co.pace(foe), ZERO.suppress.slow);
  assert.equal(co.blow(foe), ZERO.suppress.blow);
  for (let i = 1; i < ZERO.suppress.pinAt; i++) co.taken(foe, 1, gun);
  assert.ok(foe.rooted, 'pinned');
  // a knight on horseback is not infantry
  const rider = s.spawn('cavalry', 1, hq.cx + 44, hq.cz);
  co.taken(rider, 1, gun);
  assert.ok(!co.suppressed(rider));
  s.step(ZERO.suppress.for + 0.5);
  assert.ok(!co.suppressed(foe), 'it wears off');
  s.dispose();
});

test('Retreat: the whole squad runs home quicker, halving every blow, and stops there', () => {
  const { s, hq, co } = company();
  const sq = squad(s, 'melee', 0, hq.cx + 60, hq.cz + 20);
  s.step(0.5);
  assert.equal(s.issue(0, { k: 'retreat', u: [sq.men[1].id] }), null);
  for (const m of sq.men) assert.ok(co.retreating(m), 'every man of it runs');
  assert.equal(co.pace(sq.men[0]), ZERO.retreat.speed);
  assert.equal(co.taken(sq.men[0], 100, null), 100 * ZERO.retreat.taken);
  s.until(() => sq.men.every((m) => !co.retreating(m)), 60, 'home');
  assert.ok(hq.distTo(sq.men[0].pos.x, sq.men[0].pos.z) < 12 * TILE);
  s.dispose();
});

test('Contracts: one a game, at the Fortified Camp; its call-in costs Renown; a barrage falls after its warning', () => {
  const { s, hq, co } = company();
  assert.ok(s.issue(0, { k: 'contract', c: 'siege' }), 'needs the Fortified Camp');
  const c = s.site(0, 'keep', hq.cx + 30, hq.cz + 10);
  s.building('keep', 0, c.tx, c.tz);
  assert.equal(s.issue(0, { k: 'contract', c: 'siege' }), null);
  assert.ok(s.issue(0, { k: 'contract', c: 'riders' }), 'only one');
  const foe = s.spawn('melee', 1, hq.cx + 60, hq.cz + 30);
  foe.rootedUntil = 1e9;
  assert.ok(s.issue(0, { k: 'callin', x: foe.pos.x, z: foe.pos.z }), 'no Renown yet');
  co.earn(0, CONTRACTS.siege.renown * 2);
  assert.equal(s.issue(0, { k: 'callin', x: foe.pos.x, z: foe.pos.z }), null);
  assert.ok(s.issue(0, { k: 'callin', x: foe.pos.x, z: foe.pos.z }), 'not again so soon');
  const hp = foe.hp;
  s.step(CONTRACTS.siege.warn - 1);
  assert.equal(foe.hp, hp, 'nothing before the warning runs out');
  s.step(8);
  assert.ok(foe.dead || foe.hp < hp, 'the shells fell');
  s.dispose();
});

test('a kill pays bounty and Renown; a squad shares its kills, and every man wears the chevron', () => {
  const { s, hq, co } = company();
  const sq = squad(s, 'melee', 0, hq.cx + 30, hq.cz);
  const r0 = co.renown[0];
  for (let i = 0; i < ZERO.chevrons[1]; i++) {
    const foe = s.spawn('worker', 1, hq.cx + 34, hq.cz + i);
    foe.damage(1000, sq.men[i % sq.men.length]);
  }
  assert.ok(co.renown[0] > r0);
  assert.equal(sq.rank, 1);
  for (const m of sq.men) assert.equal(m.rank, 1);
  s.dispose();
});

// ---------------------------------------------------------------------------
// The rest of the roster (stage 2)

/** A vein no camp reaches (the foe's home vein is under its works). */
function farVein(s: ReturnType<typeof company>['s']) {
  const halls = s.game.entities.filter((e): e is Building => e instanceof Building && !e.dead && !!e.def.seat);
  return s.game.entities.find((e): e is Building => e instanceof Building && !e.dead && !e.removed && e.key === 'goldmine' && e.gold > 0 && halls.every((h) => e.distTo(h.cx, h.cz) > (ZERO.link + 4) * TILE))!;
}

test('Outriders stake a site in a fraction of the time', () => {
  const { s, co } = company();
  const vein = farVein(s);
  squad(s, 'cavalry' as 'melee', 0, vein.cx + vein.size * TILE, vein.cz);
  const t = s.until(() => !!co.stakeOn(vein, 0), ZERO.plant, 'the stake');
  assert.ok(t <= ZERO.plant / ZERO.ride + 2, `staked in ${t} s`);
  s.dispose();
});

test('the Powder Cart lays a barrage past its range, after it unlimbers; then it reloads', () => {
  const { s, hq, co } = company();
  const cart = s.spawn('siege', 0, hq.cx + 20, hq.cz);
  const foe = s.spawn('melee', 1, hq.cx + 20 + 12 * TILE, hq.cz);
  foe.rootedUntil = 1e9;
  assert.ok(s.issue(0, { k: 'barrage', u: [cart.id], x: hq.cx + 20 + 30 * TILE, z: hq.cz }), 'out of reach');
  assert.equal(s.issue(0, { k: 'barrage', u: [cart.id], x: foe.pos.x, z: foe.pos.z }), null);
  const hp = foe.hp;
  s.step(ZERO.barrage.set - 0.5);
  assert.equal(foe.hp, hp, 'unlimbering first');
  s.step(3);
  assert.ok(foe.dead || foe.hp < hp, 'the shells fell');
  assert.ok(s.issue(0, { k: 'barrage', u: [cart.id], x: foe.pos.x, z: foe.pos.z }), 'reloading');
  assert.ok(co.reload(cart) > 0);
  s.dispose();
});

test('a squad beside a Tallyman buys back its men there, far from the camp', () => {
  const { s, hq } = company();
  for (const dz of [-14, 14]) {
    const c = s.site(0, 'farm', hq.cx - 14, hq.cz + dz);
    s.building('farm', 0, c.tx, c.tz);
  }
  const sq = squad(s, 'melee', 0, hq.cx + 70, hq.cz + 40);
  s.spawn('caster', 0, hq.cx + 70, hq.cz + 42);
  s.step(0.5);
  sq.men[0].damage(1000, null);
  s.until(() => sq.men.length === 4, ZERO.reinforce.every + 3, 'the man bought back');
  s.dispose();
});

test('the Hired Drake strafes: its blows suppress infantry', () => {
  const { s, hq, co } = company();
  const drake = s.spawn('air', 0, hq.cx + 20, hq.cz);
  const foe = s.spawn('ranged', 1, hq.cx + 30, hq.cz);
  co.taken(foe, 1, drake);
  assert.ok(co.suppressed(foe));
  s.dispose();
});

test('the Petardier lights a petard on a building and runs; it goes off after the fuse', () => {
  const { s, hq, co } = company();
  const foeHall = s.buildings(1).find((b) => b.def.seat)!;
  const pet = s.spawn('sapper', 0, foeHall.cx + (foeHall.size / 2 + 1.5) * TILE, foeHall.cz);
  s.order(0, [pet], { type: 'attack', target: foeHall });
  const hp = foeHall.hp;
  s.until(() => co.retreating(pet), 10, 'lit and running');
  assert.equal(foeHall.hp >= hp - 60, true, 'not yet (only arrows, if any)');
  s.step(ZERO.petard.fuse + 0.5);
  assert.ok(foeHall.hp < hp - 300, `the petard went off (${hp} → ${foeHall.hp})`);
  void hq;
  s.dispose();
});

test('a Spyglass Balloon over a linked stake makes it an observation post that pays more', () => {
  const { s, co } = company();
  const stake = co.stakes.find((x) => x.team === 0)!;
  s.step(1.2);
  const plain = co.income(0, 1).gold;
  s.spawn('scout', 0, stake.x, stake.z + 2 * TILE);
  s.step(1.2);
  assert.ok(stake.spotted);
  const spotted = co.income(0, 1).gold;
  assert.ok(Math.abs(spotted - plain * ZERO.spot.pay) < 0.01, `${plain} → ${spotted}`);
  s.dispose();
});

test('the Lairbreaker Contract hires the brood, and its call-in brings a troll and wargs', () => {
  const { s, p, hq, co } = company();
  const c = s.site(0, 'keep', hq.cx + 30, hq.cz + 10);
  s.building('keep', 0, c.tx, c.tz);
  assert.ok(!p.researched.has('brood'));
  assert.equal(s.issue(0, { k: 'contract', c: 'lairbreaker' }), null);
  assert.ok(p.researched.has('brood'), 'trolls and wargs for hire');
  co.earn(0, CONTRACTS.lairbreaker.renown * 2);
  assert.equal(s.issue(0, { k: 'callin', x: hq.cx + 40, z: hq.cz + 40 }), null);
  s.step(CONTRACTS.lairbreaker.warn + 1);
  assert.ok(s.units(0, 'troll').length >= 1 && s.units(0, 'warg').length >= 1);
  s.dispose();
});

test('a stake on a vein run dry comes down once, with one notice, and pays nothing after', () => {
  const { s, co } = company();
  const stake = co.stakes.find((x) => x.team === 0 && x.kind === 'vein')!;
  const said: string[] = [];
  const notify = s.game.notify.bind(s.game);
  s.game.notify = (team, text, kind) => {
    if (team === 0) said.push(text);
    notify(team, text, kind);
  };
  stake.site.gold = 5;
  s.step(3);
  assert.ok(!co.stakes.includes(stake), 'the stake is down');
  assert.equal(said.filter((t) => /run dry/.test(t)).length, 1, 'one notice');
  const before = usageOf(s.game, 0, 'coin', undefined)['stakes.paid'];
  s.step(5);
  assert.equal(usageOf(s.game, 0, 'coin', undefined)['stakes.paid'], before, 'no stake-minutes counted for it');
  assert.equal(said.filter((t) => /run dry/.test(t)).length, 1, 'still one notice');
  s.dispose();
});
