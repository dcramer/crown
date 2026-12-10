/**
 * The Cinderwaste's Command & Conquer homage (docs/MAP-HOMAGES.md): its ruins stand as tech buildings, a Tar Derrick
 * paying its holder gold and a Field Infirmary mending its holder's soldiers, switched off by `waste:-tech`; and Wild
 * Bitterium in the Scar (`waste:-bitterium`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap, N, TILE } from '../src/world/GameMap';
import { BUILDINGS, MENDING, NEUTRAL } from '../src/core/defs';
import { Building } from '../src/entities/Building';

const ruinsOf = (s: ReturnType<typeof scenario>) =>
  s.game.entities
    .filter((e): e is Building => e instanceof Building && !!e.def.capturable && e.key !== 'village')
    .map((b) => `${b.key}@${b.tx},${b.tz}`)
    .sort();

test('the Cinderwaste dresses its ruins as tech buildings, and waste:-tech puts the Wellwrights back in the same spots', () => {
  assert.equal(new GameMap(7, 2, 0, 'waste').tech, true);
  assert.equal(new GameMap(7, 2, 0, 'waste', ['tech']).tech, false);
  assert.equal(new GameMap(7, 2, 0, 'vale').tech, false);
  const on = scenario({ map: 'waste' }),
    off = scenario({ map: 'waste', featuresOff: ['tech'] });
  const a = ruinsOf(on),
    b = ruinsOf(off);
  assert.ok(a.some((r) => r.startsWith('derrick@')) && a.some((r) => r.startsWith('infirmary@')));
  assert.ok(!a.some((r) => r.startsWith('pumphouse@') || r.startsWith('mendinghouse@')));
  const back = (r: string) => r.replace('derrick@', 'pumphouse@').replace('infirmary@', 'mendinghouse@');
  assert.deepEqual(a.map(back).sort(), b);
  on.dispose();
  off.dispose();
});

test('a Tar Derrick is taken by standing beside it and pays its holder gold', () => {
  const s = scenario({ map: 'waste', sides: ['crown', 'crown'] });
  const g = s.game;
  const d = s.buildings(NEUTRAL as never, 'derrick')[0];
  for (let i = 0; i < 3; i++) s.spawn('melee', 0, d.cx + 4, d.cz + i * 2);
  // the same soldiers for the other side, far off, so both sides' upkeep is alike
  const h = s.home(1);
  for (let i = 0; i < 3; i++) s.spawn('melee', 1, h.x + 12, h.z + i * 2);
  s.step(15);
  const held = s.buildings(0, 'derrick')[0];
  assert.ok(held, 'the Derrick is ours');
  const g0 = g.players[0].gold,
    g1 = g.players[1].gold;
  s.step(20);
  const more = g.players[0].gold - g0 - (g.players[1].gold - g1);
  assert.ok(Math.abs(more - 20 * BUILDINGS.derrick.yields!.gold!) < 10, `the Derrick paid ${more} in 20 s`);
  s.dispose();
});

test('a Field Infirmary mends its holder\'s soldiers and not the foe\'s', () => {
  const s = scenario({ map: 'waste' });
  const inf = s.buildings(NEUTRAL as never, 'infirmary')[0];
  const ours = [0, 1, 2].map((i) => s.spawn('melee', 0, inf.cx + 4, inf.cz + i * 2));
  s.step(15);
  assert.ok(s.buildings(0, 'infirmary')[0], 'the Infirmary is ours');
  const foe = s.spawn('melee', 1, inf.cx - 6, inf.cz);
  // (the foe beside it now contests it, but the Infirmary stays ours until someone else holds it alone)
  for (const u of [...ours, foe]) u.hp = u.maxHp / 2;
  const before = ours[0].hp,
    foeBefore = foe.hp;
  s.step(5);
  assert.ok(ours[0].hp >= before + MENDING.hp * 4, `ours mended ${ours[0].hp - before}`);
  assert.ok(foe.hp <= foeBefore, 'the foe is not');
  s.dispose();
});

test('the Cinderwaste turns its strongboxes up twice as often, and keeps up to twice as many about', () => {
  const crates = (off: string[]) => {
    const s = scenario({ map: 'waste', featuresOff: off });
    s.step(12 * 60);
    const n = s.buildings(NEUTRAL as never, 'crate').length;
    s.dispose();
    return n;
  };
  const on = crates([]),
    off = crates(['crates']);
  assert.ok(off <= 4, `${off} with waste:-crates`);
  assert.ok(on >= 6 && on <= 8, `${on} on the Cinderwaste`);
});

test('the Cinderwaste lays a field of Wild Bitterium on each half of the Scar, turned half round; waste:-bitterium takes them away', () => {
  for (const seed of [7, 100])
    for (const layout of [0, 1, 5, 96, 1234]) {
      const f = new GameMap(seed, 2, layout, 'waste').bitterium;
      assert.equal(f.length, 2);
      assert.deepEqual([f[1].tx, f[1].tz], [N - 1 - f[0].tx, N - 1 - f[0].tz]);
      for (const p of f) assert.ok(Math.hypot(p.tx + 0.5 - 127.5, p.tz + 0.5 - 127.5) < 27, 'in the Scar');
    }
  assert.equal(new GameMap(7, 2, 0, 'waste', ['bitterium']).bitterium.length, 0);
});

test('Wild Bitterium blooms with no Gnash in the match, and stings infantry standing in it', () => {
  const s = scenario({ map: 'waste', sides: ['crown', 'wild'] });
  const g = s.game;
  assert.ok(g.gnash.active, 'a wild field wakes the crystal');
  const [f] = g.map.bitterium;
  assert.ok(g.gnash.crystal[f.tz * N + f.tx] > 0, 'it blooms');
  const u = s.spawn('melee', 0, (f.tx + 0.5) * TILE, (f.tz + 0.5) * TILE);
  const hp = u.hp;
  s.step(2);
  assert.ok(u.hp < hp, 'it stings');
  s.dispose();
  const off = scenario({ map: 'waste', sides: ['crown', 'wild'], featuresOff: ['bitterium'] });
  assert.ok(!off.game.gnash.active, 'and without it, no crystal');
  off.dispose();
});
