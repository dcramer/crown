import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { buildingDef, unitDef, type UnitKey } from '../src/core/defs';
import { CONTRACTS, ZERO } from '../src/core/Company';
import { Building } from '../src/entities/Building';
import { N, TILE, toTile } from '../src/world/GameMap';
import { dhypot } from '../src/core/dmath';
import { usageOf } from '../src/core/usage';
import { RANKS } from '../src/core/Companies';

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
function squad(s: ReturnType<typeof company>['s'], key: UnitKey, team: 0 | 1, x: number, z: number) {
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
  assert.equal(men.length, unitDef('coin', 'melee').squad);
  const sq = co.squadOf(men[0])!;
  assert.equal(sq.men.length, men.length);
  assert.deepEqual(new Set(co.expand([men[2]])), new Set(men), 'clicking one selects them all');
  s.dispose();
});

test('a short squad buys back a man beside a camp building, for its share of the price; a wiped squad is gone', () => {
  const { s, p, hq, co } = company();
  for (const dz of [-14, 14]) {
    const c = s.site(0, 'farm', hq.cx - 14, hq.cz + dz);
    s.building('farm', 0, c.tx, c.tz);
  }
  const n = unitDef('coin', 'melee').squad!;
  const sq = squad(s, 'melee', 0, hq.cx + 12, hq.cz);
  s.step(0.5);
  sq.men[n - 1].damage(1000, null);
  assert.equal(sq.men.length, n - 1);
  const gold = p.gold,
    earned = p.stats.gold;
  s.until(() => sq.men.length === n, ZERO.reinforce.every + 3, 'the man bought back');
  // (what was spent: the treasury's fall plus what came in meanwhile)
  assert.equal(Math.round(gold - p.gold + p.stats.gold - earned), Math.ceil(unitDef('coin', 'melee').cost.gold / n));
  // far from the camp, no one comes
  const far = squad(s, 'melee', 0, hq.cx + 70, hq.cz + 40);
  s.step(0.5);
  far.men[0].damage(1000, null);
  s.step(ZERO.reinforce.every * 2);
  assert.equal(far.men.length, n - 1);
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

test('cover: a Company man beside the trees, in a squad or not, takes less from arrows, the same from a blade', () => {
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
  // (a Tallyman: no squad, but infantry all the same)
  const u = s.spawn('caster', 0, at.x, at.z);
  s.order(0, [u], { type: 'standGround' });
  s.step(1);
  assert.ok(co.inCover(u), 'in cover');
  const archer = s.spawn('ranged', 1, at.x + 30, at.z + 30);
  const sword = s.spawn('melee', 1, at.x + 34, at.z + 30);
  assert.equal(co.taken(u, 100, archer), 100 * ZERO.cover);
  assert.equal(co.taken(u, 100, sword), 100);
  s.dispose();
});

test('Bocage and Craters: a man in an old crater, or beside an earth bank, is in cover, and those blows are the map\'s count', () => {
  const { s, co } = company();
  const m = s.game.map;
  // open ground: nothing within three tiles (the map's own cover)
  const open = (tx: number, tz: number) => {
    for (let z = tz - 3; z <= tz + 3; z++) for (let x = tx - 3; x <= tx + 3; x++) if (!m.landFree(x, z)) return false;
    return true;
  };
  let at: { tx: number; tz: number } | null = null;
  for (let i = 0; i < N * N && !at; i++) {
    const tx = i % N,
      tz = Math.floor(i / N);
    if (tx > 20 && tz > 20 && tx < 230 && tz < 230 && open(tx, tz) && open(tx + 6, tz)) at = { tx, tz };
  }
  assert.ok(at);
  // a crater under one man, a bank beside the other (laid as the map lays them: a bank counts in `occupied`)
  m.craters[at.tz * N + at.tx] = 1;
  const bank = at.tz * N + at.tx + 7;
  m.banks[bank] = 1;
  m.occupied[bank]++;
  const dug = s.spawn('caster', 0, (at.tx + 0.5) * TILE, (at.tz + 0.5) * TILE),
    lee = s.spawn('caster', 0, (at.tx + 6.5) * TILE, (at.tz + 0.5) * TILE);
  s.order(0, [dug, lee], { type: 'standGround' });
  s.step(1);
  assert.ok(co.inCover(dug), 'in the crater');
  assert.ok(co.inCover(lee), 'beside the bank');
  const archer = s.spawn('ranged', 1, dug.pos.x + 30, dug.pos.z + 30);
  const blows = () => usageOf(s.game, 0, 'coin', 'tithe')['bocage.blows'];
  assert.equal(blows(), 0);
  assert.equal(co.taken(dug, 100, archer), 100 * ZERO.cover);
  assert.equal(co.taken(lee, 100, archer), 100 * ZERO.cover);
  assert.equal(blows(), 2);
  // out of the crater, in the open: no cover
  m.craters[at.tz * N + at.tx] = 0;
  s.step(1);
  assert.ok(!co.inCover(dug), 'still in cover with the crater gone');
  s.dispose();
});

test("the Shearman: a man beside his side's war wagon is in cover, a foe's gives none, and volleys don't pin it", () => {
  const { s, co } = company();
  const m = s.game.map;
  // open ground: no tree, wall or building within three tiles
  const open = (tx: number, tz: number) => {
    for (let z = tz - 3; z <= tz + 3; z++) for (let x = tx - 3; x <= tx + 3; x++) if (m.trees[z * 256 + x] || m.occupied[z * 256 + x] || !m.landFree(x, z)) return false;
    return true;
  };
  let at: { x: number; z: number } | null = null;
  for (let i = 0; i < 256 * 256 && !at; i++) {
    const tx = i % 256,
      tz = Math.floor(i / 256);
    if (tx > 20 && tz > 20 && tx < 230 && tz < 230 && open(tx, tz)) at = s.tile(tx, tz);
  }
  assert.ok(at);
  const u = s.spawn('caster', 0, at.x, at.z);
  s.order(0, [u], { type: 'standGround' });
  s.step(1);
  assert.ok(!co.inCover(u), 'in the open');
  const foe = s.spawn('shearman', 1, at.x + TILE, at.z);
  s.order(1, [foe], { type: 'standGround' });
  s.step(1);
  assert.ok(!co.inCover(u), "a foe's wagon is no cover");
  foe.damage(1e6, null);
  const w = s.spawn('shearman', 0, at.x + TILE, at.z);
  s.order(0, [w], { type: 'standGround' });
  s.step(1);
  assert.ok(co.inCover(u), 'beside his own wagon');
  // a band sent to the wagon itself halts where its bulk and their own shoving stop them, 1.4 to 3 tiles off: the front rank has to be in the lee
  const band = [0, 1, 2, 3, 4].map((i) => s.spawn('melee', 0, at.x - 3 * TILE, at.z + (i - 2) * 0.6 * TILE));
  s.order(0, band, { type: 'move', x: w.pos.x, z: w.pos.z });
  s.step(6);
  assert.ok(band.filter((b) => co.inCover(b)).length >= 3, 'sent to the wagon, its front rank stops in the lee');
  for (const b of band) b.damage(1e6, null);
  // (three tiles off the wagon where the band left it: the shoving moves it a little)
  const far = s.spawn('caster', 0, w.pos.x - 3 * TILE, w.pos.z);
  s.order(0, [far], { type: 'standGround' });
  s.step(1);
  assert.ok(!co.inCover(far), 'three tiles off is the open');
  far.damage(1e6, null);
  // an engine, not infantry: a Ribald Gun's volleys don't suppress it
  const gun = s.spawn('ribald', 1, at.x + 6 * TILE, at.z);
  co.taken(w, 1, gun);
  assert.ok(!co.suppressed(w));
  // it rolls out of the Powder Store
  assert.ok(buildingDef('coin', 'workshop').trains?.includes('shearman'));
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
  assert.ok(co.pinned(foe) && foe.rooted, 'pinned');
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
  // the battery fires on what the company sees: a balloon over the spot (a flier: the shells pass it by)
  s.spawn('scout', 0, foe.pos.x, foe.pos.z);
  assert.equal(s.issue(0, { k: 'callin', x: foe.pos.x, z: foe.pos.z }), null);
  assert.ok(s.issue(0, { k: 'callin', x: foe.pos.x, z: foe.pos.z }), 'not again so soon');
  const hp = foe.hp;
  s.step(CONTRACTS.siege.warn - 1);
  assert.equal(foe.hp, hp, 'nothing before the warning runs out');
  s.step(8);
  assert.ok(foe.dead || foe.hp < hp, 'the shells fell');
  s.dispose();
});

test('the Powder Battery fires only on a spot the company sees, and a seat takes its shells a third as hard', () => {
  const { s, hq, co } = company();
  const c = s.site(0, 'keep', hq.cx + 30, hq.cz + 10);
  s.building('keep', 0, c.tx, c.tz);
  assert.equal(s.issue(0, { k: 'contract', c: 'siege' }), null);
  co.earn(0, CONTRACTS.siege.renown * 3);
  const seat = s.buildings(1).find((b) => b.def.seat)!;
  const renown = co.renown[0];
  // across the map and unseen: refused, and nothing spent
  assert.equal(s.game.sightOn(0, seat.cx, seat.cz), false);
  assert.equal(s.issue(0, { k: 'callin', x: seat.cx, z: seat.cz }), 'The Powder Battery needs the spot in sight');
  assert.equal(co.renown[0], renown, 'no Renown spent on a refused call');
  // a balloon over it: the battery has the range
  s.spawn('scout', 0, seat.cx, seat.cz);
  assert.ok(s.game.sightOn(0, seat.cx, seat.cz));
  const hp = seat.hp;
  assert.equal(s.issue(0, { k: 'callin', x: seat.cx, z: seat.cz }), null);
  s.step(CONTRACTS.siege.warn + 7);
  const lost = hp - seat.hp;
  // twelve shells round a 3-tile mark: at full weight the hits on a seat ran to most of a keep; a third of that now
  assert.ok(lost > 0, 'the shells hit the seat');
  assert.ok(lost <= 12 * Math.ceil((70 * 1.4) / 3), `a third as hard: ${lost}`);
  assert.ok(!seat.dead);
  s.dispose();
});

test('a kill pays bounty and Renown; a squad shares its kills, and every man wears the chevron', () => {
  const { s, hq, co } = company();
  const sq = squad(s, 'melee', 0, hq.cx + 30, hq.cz);
  const r0 = co.renown[0];
  for (let i = 0; i < RANKS[1].at; i++) {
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
  s.until(() => sq.men.length === unitDef('coin', 'melee').squad, ZERO.reinforce.every + 3, 'the man bought back');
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
  assert.ok(foeHall.hp < hp - 200, `the petard went off (${hp} → ${foeHall.hp})`);
  void hq;
  s.dispose();
});

test('a Petardier short of Munitions waits at its mark, says why once, and lights as soon as they come', () => {
  const { s, p, hq, co } = company();
  const said: string[] = [];
  s.game.notify = (_t, text) => void said.push(text);
  // (a House: nothing shoots back while it waits)
  const at = s.site(1, 'farm', hq.cx + 24 * TILE, hq.cz);
  const house = s.building('farm', 1, at.tx, at.tz);
  const pet = s.spawn('sapper', 0, house.cx + (house.size / 2 + 1.5) * TILE, house.cz);
  p.oil = 0;
  s.order(0, [pet], { type: 'attack', target: house });
  s.step(10);
  assert.equal(pet.order.type, 'attack', 'still at its mark');
  assert.ok(!co.retreating(pet), 'nothing lit');
  const short = said.filter((t) => t.includes('Munitions'));
  assert.equal(short.length, 1, `told once in 10 s (${said.join(' | ')})`);
  p.oil = ZERO.petard.cost;
  s.until(() => co.retreating(pet), unitDef('coin', 'sapper').cooldown + 1, 'lit once the Munitions came');
  assert.equal(p.oil, 0, 'paid for it');
  s.dispose();
});

test('a petard is for buildings: a Petardier sent at a man refuses, and spends nothing', () => {
  const { s, p, hq, co } = company();
  const foe = s.spawn('melee', 1, hq.cx + 20 * TILE, hq.cz);
  const pet = s.spawn('sapper', 0, foe.pos.x + 1.5 * TILE, foe.pos.z);
  const oil = p.oil,
    hp = foe.hp;
  assert.ok(!s.game.canHit(pet, foe), 'no petard on a man');
  s.order(0, [pet], { type: 'attack', target: foe });
  s.step(1);
  assert.notEqual(pet.order.type, 'attack', 'the order is dropped');
  s.step(ZERO.petard.fuse + 2);
  assert.equal(p.oil, oil, 'no Munitions spent');
  assert.ok(!co.retreating(pet), 'nothing lit, no run');
  assert.equal(foe.hp, hp, 'and the man unhurt');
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

test('the Second Bridge Company comes in on a road that leads somewhere, not in a glade the woods close off', () => {
  // the road was the first open tile in from the map's edge: on the Vale that is a glade walled by trees at two
  // corners, and the whole company stood in it for the rest of the game, marching on a target it could never reach
  const { s, hq, co } = company();
  const g = s.game,
    m = g.map;
  const c = s.site(0, 'keep', hq.cx + 30, hq.cz + 10);
  s.building('keep', 0, c.tx, c.tz);
  assert.equal(s.issue(0, { k: 'contract', c: 'lairbreaker' }), null);
  co.earn(0, CONTRACTS.lairbreaker.renown * 2);
  // a spot near the south edge, mid-map: the road in is the first open tile north from the edge on its column
  const at = s.land((N / 2) * TILE, (N - 30) * TILE);
  const rx = toTile(at.x);
  let rz = N - 2;
  while (!m.landFree(rx, rz)) rz--;
  // wall that tile in: a ring of trees five tiles out, one tree thick
  for (let z = rz - 5; z <= rz + 5; z++)
    for (let x = rx - 5; x <= rx + 5; x++) if (Math.max(Math.abs(x - rx), Math.abs(z - rz)) === 5 && m.landFree(x, z)) m.trees[z * N + x] = 1;
  m.version++;
  assert.ok(toTile(at.z) < rz - 8, 'the spot called on lies outside the glade');
  const before = new Set(s.units(0));
  assert.equal(s.issue(0, { k: 'callin', x: at.x, z: at.z }), null);
  s.step(CONTRACTS.lairbreaker.warn + 1);
  const men = s.units(0).filter((u) => !before.has(u));
  assert.ok(men.length >= 6, `the company came: ${men.length}`);
  s.until(() => men.every((u) => u.dead || dhypot(u.pos.x - at.x, u.pos.z - at.z) < 10 * TILE), 90, 'the company reaching the spot it was called to');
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

test('a pinned squad goes down together, fires nothing and stays put till the suppression lifts; Retreat gets it up', () => {
  const { s, hq, co } = company();
  // a foe gun (the Lionguard can't train one, but a gun is a gun)
  const gun = s.spawn('ribald', 1, hq.cx + 50, hq.cz);
  const sq = squad(s, 'melee', 0, hq.cx + 30, hq.cz + 20);
  for (let i = 0; i < ZERO.suppress.pinAt; i++) co.taken(sq.men[0], 1, gun);
  for (const m of sq.men) assert.ok(co.pinned(m) && m.rooted, 'every man of the squad is down');
  // a pinned man's blows land nowhere
  const dummy = s.spawn('worker', 1, sq.men[1].pos.x + 3 * TILE, sq.men[1].pos.z);
  dummy.rootedUntil = 1e9;
  s.order(0, [sq.men[1]], { type: 'attack', target: dummy });
  const hp = dummy.hp;
  for (let t = 0; t < 2; t++) {
    co.taken(sq.men[0], 1, gun);
    s.step(1);
  }
  assert.equal(dummy.hp, hp, 'nothing fired while pinned');
  s.step(ZERO.suppress.for + 0.5);
  for (const m of sq.men) assert.ok(!co.pinned(m), 'up again once the volleys stop');
  for (let i = 0; i < ZERO.suppress.pinAt; i++) co.taken(sq.men[0], 1, gun);
  assert.equal(s.issue(0, { k: 'retreat', u: [sq.men[0].id] }), null);
  for (const m of sq.men) assert.ok(!co.pinned(m) && !m.rooted, 'Retreat gets them up and running');
  s.dispose();
});

test("a barrage credits its kills, the Powder Battery's to the side; villages and bridges are spared", () => {
  const { s, p, hq, co } = company();
  const cart = squad(s, 'siege', 0, hq.cx + 20, hq.cz).men[0];
  const foe = s.spawn('worker', 1, hq.cx + 20 + 10 * TILE, hq.cz);
  foe.rootedUntil = 1e9;
  foe.hp = 1;
  const earned = p.stats.gold,
    renown = co.renown[0];
  assert.equal(s.issue(0, { k: 'barrage', u: [cart.id], x: foe.pos.x, z: foe.pos.z }), null);
  s.step(ZERO.barrage.set + ZERO.barrage.shells * 0.5 + 1);
  assert.ok(foe.dead, 'the shells fell');
  assert.ok(p.stats.gold > earned && co.renown[0] > renown, 'bounty and Renown for the cart');
  // the Powder Battery: no cart to credit, the side is
  const c = s.site(0, 'keep', hq.cx + 30, hq.cz + 10);
  s.building('keep', 0, c.tx, c.tz);
  assert.equal(s.issue(0, { k: 'contract', c: 'siege' }), null);
  co.earn(0, CONTRACTS.siege.renown * 2);
  const foe2 = s.spawn('worker', 1, hq.cx + 60, hq.cz + 60);
  foe2.rootedUntil = 1e9;
  foe2.hp = 1;
  const r2 = co.renown[0] - CONTRACTS.siege.renown;
  s.spawn('scout', 0, foe2.pos.x, foe2.pos.z);
  assert.equal(s.issue(0, { k: 'callin', x: foe2.pos.x, z: foe2.pos.z }), null);
  s.step(CONTRACTS.siege.warn + 7);
  assert.ok(foe2.dead && co.renown[0] > r2, 'the battery credits the side');
  // a village under the shells stands
  const village = s.game.entities.find((e): e is Building => e instanceof Building && !e.dead && e.key === 'village');
  if (village) {
    const vhp = village.hp;
    const gun = squad(s, 'siege', 0, village.cx + 6 * TILE, village.cz).men[0];
    assert.equal(s.issue(0, { k: 'barrage', u: [gun.id], x: village.cx, z: village.cz }), null);
    s.step(ZERO.barrage.set + ZERO.barrage.shells * 0.5 + 1);
    assert.equal(village.hp, vhp, 'the village is spared');
  }
  s.dispose();
});

test('a Powder Cart team fires one barrage between them, and reloads as one', () => {
  const { s, hq, co } = company();
  const team = squad(s, 'siege', 0, hq.cx + 20, hq.cz);
  assert.equal(team.men.length, unitDef('coin', 'siege').squad);
  const p = s.player(0),
    oil = p.oil;
  assert.equal(s.issue(0, { k: 'barrage', u: team.men.map((m) => m.id), x: hq.cx + 20 + 10 * TILE, z: hq.cz }), null);
  assert.equal(oil - p.oil, ZERO.barrage.cost, 'one barrage, one price');
  for (const m of team.men) assert.ok(co.reload(m) > 0);
  s.dispose();
});

test('a camp packing up is no link: its stakes go dark till it stands again', () => {
  const { s, hq, co } = company();
  const stake = co.stakes.find((x) => x.team === 0)!;
  assert.ok(stake.linked);
  assert.equal(s.issue(0, { k: 'pack', b: hq.id }), null);
  s.step(1.2);
  co.link(0);
  assert.ok(!stake.linked, 'the packing HQ links nothing');
  s.dispose();
});

test('a lair broken hires no brood: only the Lairbreaker Contract does', () => {
  const { s, p, hq } = company();
  const lair = s.game.entities.find((e): e is Building => e instanceof Building && !e.dead && e.key === 'lair');
  if (!lair) return s.dispose();
  const u = s.spawn('melee', 0, hq.cx + 10, hq.cz);
  lair.damage(1e6, u);
  assert.ok(lair.dead);
  assert.ok(!p.researched.has('brood'));
  s.dispose();
});

test('the Outriders borrow no rider spell', () => {
  const { s, p, hq } = company();
  p.researched.add('paladin');
  const u = s.spawn('cavalry', 0, hq.cx + 10, hq.cz);
  assert.deepEqual(u.spellList(), []);
  s.dispose();
});

test('staked ley pays double in a raging ley storm, like any other ley', () => {
  const { s, p, hq, co } = company();
  const ley = s.game.entities
    .filter((e): e is Building => e instanceof Building && !e.dead && e.key === 'leystone')
    .sort((a, b) => a.distTo(hq.cx, hq.cz) - b.distTo(hq.cx, hq.cz))[0];
  const stake = co.plant(0, ley)!;
  const c = s.site(0, 'farm', ley.cx + 4 * TILE, ley.cz);
  s.building('farm', 0, c.tx, c.tz);
  co.link(0);
  assert.ok(stake.linked);
  const gain = () => {
    const a = p.oil;
    s.step(2);
    return p.oil - a;
  };
  const calm = gain();
  s.game.weather.storm = 'raging';
  const raging = gain();
  assert.ok(Math.abs(raging - 2 * calm) < 0.05 * calm, `${calm} → ${raging}`);
  s.dispose();
});

// (decision 2: a claimed village or ruin is held, not raised: no link in a stake chain, no camp to refill at)
test('a claimed village links no stake and refills no squad', () => {
  const { s, co } = company();
  const vein = farVein(s);
  const stake = co.plant(0, vein)!;
  const c = s.site(0, 'village', vein.cx - 10 * TILE, vein.cz);
  const village = s.building('village', 0, c.tx, c.tz);
  assert.ok(village.def.capturable);
  co.link(0);
  assert.ok(!stake.linked, 'a village carries no chain');
  const n = unitDef('coin', 'melee').squad!;
  const sq = squad(s, 'melee', 0, village.cx + 4 * TILE, village.cz);
  s.step(0.5);
  sq.men[n - 1].damage(1000, null);
  s.step(ZERO.reinforce.every * 2);
  assert.equal(sq.men.length, n - 1, 'no man bought back beside a village');
  s.dispose();
});
