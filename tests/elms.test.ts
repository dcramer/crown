/**
 * The Night Elms' rules (docs/factions/thornwild.md, src/core/Wild.ts and Elms.ts): Shademeld and night sight,
 * Moonwells, Whisps at the trees, Detonate, ancients that uproot and root again, and Starfell.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, tc, toTile, TILE } from './scenario';
import { Game } from '../src/core/Game';
import { ELMS } from '../src/core/Elms';
import { GLAIVE, SHADEMELD } from '../src/core/Wild';
import { N } from '../src/world/GameMap';

const NIGHT = Game.DAY.day + Game.DAY.dusk + 5;
const elms = () => scenario({ sides: ['wild', 'crown'] });

test('Shademeld: after dark a Night Elm who stands still is hidden anywhere, until it moves', () => {
  const s = elms();
  const h = s.home(0);
  const a = s.spawn('ranged', 0, h.x + 40, h.z);
  s.step(SHADEMELD + 0.5);
  assert.equal(a.concealed, false, 'not by day');
  s.game.time = NIGHT;
  s.step(SHADEMELD + 0.5);
  assert.equal(a.concealed, true, 'still, after dark');
  // (spawned now: a foe in reach before it melded would have drawn its fire, and a blow shows it)
  const foe = s.spawn('melee', 1, a.pos.x + 4 * TILE, a.pos.z);
  s.game.spatial.rebuild(s.game.entities);
  assert.equal(s.game.detected(a, 1), false, 'a foe four tiles off does not see it');
  s.order(0, [a], { type: 'move', x: a.pos.x, z: a.pos.z + 12 });
  s.step(0.5);
  assert.equal(a.concealed, false, 'moving');
  assert.ok(foe.seeing < foe.sight && a.seeing === a.sight, 'the night shortens Lionguard sight, not theirs');
});

test('a Moonwell mends its own nearby from its store, and fills twice as fast at night', () => {
  const s = elms();
  const h = s.home(0);
  const site = s.site(0, 'farm', h.x + 30, h.z);
  const well = s.building('farm', 0, site.tx, site.tz);
  s.step(2.1);
  const dayFill = s.game.elms.wellFill(well);
  s.step(5);
  const perDay = s.game.elms.wellFill(well) - dayFill;
  s.game.time = NIGHT;
  s.step(1.1);
  const nightFill = s.game.elms.wellFill(well);
  s.step(5);
  const perNight = s.game.elms.wellFill(well) - nightFill;
  assert.ok(Math.abs(perNight - 2 * perDay) < 0.01, `night ${perNight} vs day ${perDay}`);
  const hurt = s.spawn('melee', 0, well.cx + 3 * TILE, well.cz);
  hurt.hp = 20;
  const before = s.game.elms.wellFill(well);
  s.step(3);
  assert.ok(hurt.hp > 40, `mended to ${hurt.hp}`);
  assert.ok(s.game.elms.wellFill(well) < before, 'out of the store');
});

test('a Whisp resting in a tree draws aether without felling it', () => {
  const s = elms();
  const h = s.home(0);
  const m = s.game.map;
  let tree = -1;
  for (let r = 2; r < 60 && tree < 0; r++)
    for (let dz = -r; dz <= r && tree < 0; dz++)
      for (let dx = -r; dx <= r; dx++) {
        const tx = toTile(h.x) + dx,
          tz = toTile(h.z) + dz;
        if (m.hasTree(tx, tz) && m.woodFree(tx, tz)) {
          tree = tz * N + tx;
          break;
        }
      }
  assert.ok(tree >= 0, 'a tree near home');
  const before = s.game.elms.whispAether(0);
  s.game.spawnUnit('worker', 0, 'wild', tc(tree % N), tc(Math.floor(tree / N)));
  s.step(1);
  assert.ok(Math.abs(s.game.elms.whispAether(0) - before - ELMS.whisp.aether) < 1e-9);
  assert.ok(m.hasTree(tree % N, Math.floor(tree / N)), 'the tree still stands');
});

test('Detonate: a Whisp spends itself; foe casters lose their aether and summoned things go home', () => {
  const s = scenario({ sides: ['wild', 'horn'] });
  const h = s.home(0);
  const w = s.spawn('worker', 0, h.x + 40, h.z);
  const hexer = s.spawn('caster', 1, w.pos.x + TILE, w.pos.z);
  hexer.mana = 120;
  const dead = s.spawn('borrowed', 1, w.pos.x, w.pos.z + TILE);
  s.order(0, [w], { type: 'cast', spell: 'detonate', x: w.pos.x, z: w.pos.z });
  s.step(0.5);
  assert.ok(w.dead, 'the Whisp is spent');
  assert.ok(hexer.mana < 2, `drained to ${hexer.mana}`);
  assert.ok(dead.dead, 'the borrowed dead went home');
});

test('an Ancient of Woes uproots into a walker carrying its work, and roots again in about five seconds', () => {
  const s = elms();
  const h = s.home(0);
  const site = s.site(0, 'barracks', h.x + 30, h.z);
  const b = s.building('barracks', 0, site.tx, site.tz);
  s.player(0).gold = 5000;
  assert.equal(s.issue(0, { k: 'queue', b: b.id, kind: 'unit', key: 'melee' }), null);
  b.hp = b.maxHp - 200;
  assert.equal(s.issue(0, { k: 'pack', b: b.id }), null);
  s.step(2.5);
  assert.ok(b.dead || b.removed, 'the building has gone');
  const [w] = s.units(0, 'ancient');
  assert.ok(w, 'an ancient walks');
  assert.equal(w.maxHp, b.maxHp);
  assert.equal(s.game.companies.cargo(w), 'barracks');
  // a mill is no ancient
  const mill = s.building('mill', 0, s.site(0, 'mill', h.x - 30, h.z).tx, s.site(0, 'mill', h.x - 30, h.z).tz);
  assert.equal(s.game.companies.packError(mill), 'Only an ancient can uproot');
  const to = s.site(0, 'barracks', w.pos.x + 12, w.pos.z);
  assert.equal(s.issue(0, { k: 'unpack', u: [w.id], tx: to.tx, tz: to.tz }), null);
  s.until(() => s.buildings(0, 'barracks').some((x) => x.built), 30, 'rooted');
  const nb = s.buildings(0, 'barracks')[0];
  assert.equal(nb.queue.length, 1, 'the queue came with it');
  assert.ok(nb.hp < nb.maxHp - 150, 'its wounds came with it (they mend only once it stands again)');
});

test('Starfell: after the sky darkens, stars fall on every foe near the Priestess; she cannot move, and wounds break it', () => {
  const s = elms();
  const h = s.home(0);
  const pr = s.spawn('priestess', 0, h.x + 40, h.z);
  pr.mana = 200;
  const near = s.spawn('melee', 1, pr.pos.x + 5 * TILE, pr.pos.z);
  const far = s.spawn('melee', 1, pr.pos.x + 12 * TILE, pr.pos.z);
  s.order(0, [pr], { type: 'cast', spell: 'starfell', x: pr.pos.x, z: pr.pos.z });
  s.step(0.5);
  assert.ok(s.game.elms.falling(pr));
  const hp = near.hp;
  s.step(ELMS.starfell.warn - 0.6);
  assert.equal(near.hp, hp, 'nothing falls while the sky darkens');
  s.step(0.5);
  assert.ok(near.hp < hp, 'the first star');
  assert.equal(far.hp, far.maxHp, 'out of reach');
  const x = pr.pos.x;
  s.order(0, [pr], { type: 'attackMove', x: x + 20, z: pr.pos.z });
  s.step(1);
  assert.equal(pr.pos.x, x, 'she holds her place');
  pr.damage(ELMS.starfell.breaks + 10, near);
  s.step(0.2);
  assert.equal(s.game.elms.falling(pr), false, 'broken');
});

test("a Hauntress's glaive leaps from its target to the foes beside it, weaker each leap", () => {
  const s = elms();
  const h = s.home(0);
  const x = h.x + 40,
    z = h.z;
  const hau = s.spawn('cavalry', 0, x, z);
  const a = s.spawn('melee', 1, x + 1.5, z);
  const b = s.spawn('melee', 1, x + 1.5 + 1.5 * TILE, z);
  const c = s.spawn('melee', 1, x + 1.5 + 3 * TILE, z);
  const far = s.spawn('melee', 1, x + 1.5 + 9 * TILE, z);
  for (const v of [a, b, c, far]) v.hp = v.maxHp = 1000;
  s.order(0, [hau], { type: 'attack', target: a });
  s.until(() => a.hp < 1000, 5, 'the first blow');
  s.step(0.05);
  const dA = 1000 - a.hp,
    dB = 1000 - b.hp,
    dC = 1000 - c.hp;
  assert.ok(dB > 0, 'it leaps to the next foe');
  assert.ok(dC > 0, `and on again (${GLAIVE.leaps} leaps)`);
  assert.ok(dB < dA && dC < dB, `weaker each leap: ${dA}, ${dB}, ${dC}`);
  assert.equal(far.hp, 1000, 'out of reach');
});
