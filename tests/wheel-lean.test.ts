/**
 * The Wheelfen's Command & Conquer homage (docs/MAP-HOMAGES.md): a Tar Derrick on the Wheel's pier, reached over a
 * drained causeway, switched off by `wheel:-tech`; and Wild Bitterium in each corner's fen (`wheel:-bitterium`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap, N } from '../src/world/GameMap';
import { NEUTRAL } from '../src/core/defs';

test("the Wheelfen stands one Tar Derrick on the pier at its heart, the turn's own centre; wheel:-tech takes it away", () => {
  for (const layout of [0, 1, 6]) {
    const m = new GameMap(7, 8, layout, 'wheel');
    assert.deepEqual(m.derricks, [{ tx: N / 2 - 1, tz: N / 2 - 1 }]);
    for (let z = 0; z < 2; z++) for (let x = 0; x < 2; x++) assert.ok(m.landFree(N / 2 - 1 + x, N / 2 - 1 + z), 'on the pier');
  }
  assert.equal(new GameMap(7, 8, 0, 'wheel', ['tech']).derricks.length, 0);
});

test('the pier derrick is taken by standing beside it, and pays its holder', () => {
  const s = scenario({ map: 'wheel', sides: ['crown', 'horn', 'wild', 'well', 'rime', 'coin', 'crown', 'horn'] });
  const d = s.buildings(NEUTRAL as never, 'derrick')[0];
  assert.ok(d, 'a derrick on the pier');
  for (let i = 0; i < 3; i++) s.spawn('melee', 3, d.cx + 4, d.cz + i * 2);
  s.step(15);
  const held = s.game.entities.find((e) => e.kind === 'building' && !e.dead && (e as typeof d).key === 'derrick');
  assert.equal(held?.team, 3);
  const gold = s.game.players[3].gold;
  s.step(10);
  assert.ok(s.game.players[3].gold - gold >= 38, `paid ${s.game.players[3].gold - gold}`);
  s.dispose();
});

test("the Wheelfen lays Wild Bitterium in each corner's fen, a field toward each hall's ford, alike under the map's turns; wheel:-bitterium takes them away", () => {
  const key = (p: { tx: number; tz: number }) => `${p.tx},${p.tz}`;
  for (const seed of [7, 100])
    for (const layout of [0, 1, 6, 96]) {
      const f = new GameMap(seed, 8, layout, 'wheel').bitterium;
      assert.equal(f.length, 8, `${seed}/${layout}`);
      const at = new Set(f.map(key));
      // each field's quarter turn and its mirror across its corner's diagonal are fields too
      for (const p of f) {
        assert.ok(at.has(key({ tx: N - 1 - p.tz, tz: p.tx })), 'turned');
        assert.ok(at.has(key({ tx: N - 1 - p.tz, tz: N - 1 - p.tx })), 'mirrored');
      }
      assert.ok(f.every((p) => p.gold === f[0].gold && p.gold > 0));
    }
  assert.equal(new GameMap(7, 8, 0, 'wheel', ['bitterium']).bitterium.length, 0);
  const s = scenario({ map: 'wheel', sides: ['crown', 'wild', 'crown', 'wild', 'crown', 'wild', 'crown', 'wild'] });
  for (const p of s.game.map.bitterium) assert.ok(s.game.gnash.crystal[p.tz * N + p.tx] > 0, `${p.tx},${p.tz} blooms`);
  s.dispose();
});
