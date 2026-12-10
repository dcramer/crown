/**
 * The Crowned Ring's Age of Mythology homage (docs/MAP-HOMAGES.md): a Relic Shrine by the shore in each sector, held as
 * the Moot's are (Shrines.ts), switched off by `ring:-shrines`; and a Wayside Altar between each pair of neighbours, where a
 * side earns its Favour (Altars.ts), switched off by `ring:-altars`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap, N } from '../src/world/GameMap';
import { NEUTRAL, type Team } from '../src/core/defs';
import { ALTAR, favourOf } from '../src/core/Altars';
import { TILE } from '../src/world/GameMap';

test('the Ring stands a Relic Shrine by the shore in every sector, on open land; ring:-shrines takes them away', () => {
  for (const n of [3, 5, 8])
    for (const layout of [0, 7]) {
      const m = new GameMap(7, n, layout, 'ring');
      assert.equal(m.shrines.length, n, `${n} sides, layout ${layout}`);
      for (const s of m.shrines) {
        for (let z = s.tz; z < s.tz + 2; z++) for (let x = s.tx; x < s.tx + 2; x++) assert.ok(m.landFree(x, z), `${x},${z} open land`);
        const r = Math.hypot(s.tx + 1 - N / 2, s.tz + 1 - N / 2);
        assert.ok(r > 20 && r < 40, `by the lake: ${r.toFixed(1)} from the middle`);
      }
    }
  assert.equal(new GameMap(7, 4, 0, 'ring', ['shrines']).shrines.length, 0);
});

test('a Ring shrine is held by whoever stands at it alone', () => {
  const s = scenario({ map: 'ring', sides: ['crown', 'horn', 'wild', 'well'] });
  const sh = s.buildings(NEUTRAL as never, 'shrine')[0];
  s.spawn('melee', 1, sh.cx + 2, sh.cz);
  s.step(3);
  assert.equal(s.game.sites.shrines!.holder(sh), 1);
  s.dispose();
});

test('the Ring sets a Wayside Altar between each pair of neighbours, alike in every sector; ring:-altars takes them away', () => {
  for (const n of [3, 5, 8])
    for (const layout of [0, 7]) {
      const m = new GameMap(7, n, layout, 'ring');
      assert.equal(m.altars.length, n, `${n} sides, layout ${layout}`);
      // every altar the same distance from the middle (each sector's copy of one)
      const rs = m.altars.map((a) => Math.hypot(a.tx + 1 - N / 2, a.tz + 1 - N / 2));
      assert.ok(Math.max(...rs) - Math.min(...rs) < 4, `alike: ${rs.map((r) => r.toFixed(1)).join(' ')}`);
      for (const a of m.altars) for (let z = a.tz; z < a.tz + 2; z++) for (let x = a.tx; x < a.tx + 2; x++) assert.ok(m.landFree(x, z));
    }
  assert.equal(new GameMap(7, 4, 0, 'ring', ['altars']).altars.length, 0);
});

test('a side that holds the altars a minute earns one Favour, and calls each kind once: Far Sight, Mending, Thunder', () => {
  const s = scenario({ map: 'ring', sides: ['crown', 'horn', 'wild', 'well'] });
  const g = s.game;
  const altars = s.buildings(NEUTRAL as never, 'altar');
  assert.equal(altars.length, 4);
  assert.match(s.issue(0, { k: 'favour', f: 'mend' }) ?? '', /Hold/, 'none yet');
  // sides 0, 1 and 2 each stand a soldier at an altar of their own; side 3 contests side 2's for a moment
  const guards = ([0, 1, 2] as Team[]).map((t) => s.spawn('melee', t, altars[t].cx, altars[t].cz + 2.5 * TILE));
  const rival = s.spawn('melee', 3, altars[2].cx + TILE, altars[2].cz + 2.5 * TILE);
  s.step(3);
  assert.equal(favourOf(g, 2).held, 0, 'a contested altar counts for nobody');
  assert.ok(favourOf(g, 0).held > 0);
  rival.pos.set(altars[2].cx + 30 * TILE, rival.pos.y, altars[2].cz);
  rival.command({ type: 'idle' });
  for (const u of [...guards, rival]) u.hp = u.maxHp;
  s.step(ALTAR.hold - 8);
  assert.equal(favourOf(g, 0).state, null);
  s.step(12);
  for (const t of [0, 1, 2] as Team[]) assert.equal(favourOf(g, t).state, 'ready', `side ${t} earned it`);
  // Far Sight; then no second Favour
  assert.equal(s.issue(0, { k: 'favour', f: 'reveal' }), null);
  assert.equal(favourOf(g, 0).state, 'used');
  assert.match(s.issue(0, { k: 'favour', f: 'mend' }) ?? '', /spent/, 'one a game');
  // Mending: side 1's hurt soldier is mended by half
  guards[1].hp = 10;
  assert.equal(s.issue(1, { k: 'favour', f: 'mend' }), null);
  assert.equal(guards[1].hp, Math.min(guards[1].maxHp, 10 + guards[1].maxHp * ALTAR.mend));
  // Thunder: side 2 calls it down on side 3's soldier, far from its own
  const hp = rival.hp,
    own = guards[2].hp;
  assert.equal(s.issue(2, { k: 'favour', f: 'bolt', x: rival.pos.x, z: rival.pos.z }), null);
  assert.ok(rival.hp < hp, `struck: ${hp} → ${rival.hp}`);
  assert.equal(guards[2].hp, own, 'its own untouched');
  s.dispose();
});
