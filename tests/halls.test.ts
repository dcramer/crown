/**
 * The hall check (tools/matrix.mjs, `balance.mjs --swap`): a duel's seats can trade halls, and what a side does round
 * its hall goes by the map's middle, never a compass direction, so the half-turned twin of a seat does the same.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/core/Game';
import { NEUTRAL, buildingDef } from '../src/core/defs';
import { Unit } from '../src/entities/Unit';
import { host } from './scenario';
import { awayFromMiddle, N, WORLD } from '../src/world/GameMap';

const duel = (swapHalls: boolean) =>
  new Game(host(), { faction: 'crown', enemyFaction: 'horn', difficulty: 'normal', spectate: true, headless: true, seed: 7, map: 'march', ai: [null, null], swapHalls });

test('swapHalls seats each side on the other hall, and nothing else moves', () => {
  const a = duel(false),
    b = duel(true);
  const hall = (g: Game, t: 0 | 1) => g.players[t].buildings.find((x) => x.def.seat)!;
  assert.deepEqual([hall(b, 0).tx, hall(b, 0).tz], [hall(a, 1).tx, hall(a, 1).tz]);
  assert.deepEqual([hall(b, 1).tx, hall(b, 1).tz], [hall(a, 0).tx, hall(a, 0).tz]);
  assert.equal(b.players[0].faction, 'crown');
  // the neutral world stands where it stood
  const neutrals = (g: Game) => g.entities.filter((e) => e instanceof Unit && e.team === NEUTRAL && e.key !== 'critter').map((e) => `${e.pos.x.toFixed(2)},${e.pos.z.toFixed(2)}`).sort();
  assert.deepEqual(neutrals(b), neutrals(a));
  a.dispose();
  b.dispose();
});

test('behind a hall is the same for its half-turned twin', () => {
  const p = awayFromMiddle(100, 380, 6),
    q = awayFromMiddle(WORLD - 100, WORLD - 380, 6);
  assert.ok(Math.abs(p.x + q.x - WORLD) < 1e-9 && Math.abs(p.z + q.z - WORLD) < 1e-9);
  // and it is behind: further from the middle
  assert.ok(Math.hypot(p.x - WORLD / 2, p.z - WORLD / 2) > Math.hypot(100 - WORLD / 2, 380 - WORLD / 2));
});

test("a Gnash side's sidebar spots are half-turned twins for half-turned queries", () => {
  for (const map of ['march', 'vale'] as const) {
    const g = new Game(host(), { faction: 'horn', enemyFaction: 'horn', difficulty: 'normal', spectate: true, headless: true, seed: 100, map, ai: [null, null] });
    const h = g.players[0].buildings.find((b) => b.def.seat)!;
    for (const key of ['farm', 'refinery', 'barracks', 'hall'] as const) {
      const s = buildingDef('horn', key).size;
      for (const [dx, dz] of [[0, 0], [10, -6], [-8, 12], [20, 20], [-15, -3], [7.3, 2.1]]) {
        const a = g.gnash.spotNear(0, key, h.cx + dx, h.cz + dz, 14, true);
        const b = g.gnash.spotNear(1, key, WORLD - h.cx - dx, WORLD - h.cz - dz, 14, true);
        assert.deepEqual(b && [N - b[0] - s, N - b[1] - s], a, `${map} ${key} at +${dx},${dz}`);
      }
    }
    g.dispose();
  }
});

test("the Pedlar's two wagons trade on each other's half-turned stops", () => {
  const g = duel(false);
  g.sites.pedlar.arrives = 1;
  g.simulate(3);
  const [a, b] = g.sites.pedlar.wagons;
  assert.ok(a && b, 'two wagons');
  const twin = () => Math.hypot(a.unit.pos.x + b.unit.pos.x - WORLD, a.unit.pos.z + b.unit.pos.z - WORLD);
  assert.ok(twin() < 1e-6, 'they roll in on twin stops');
  // on the road and at the next stop, still each other's twin (within a few tiles: each walks its own path)
  for (let i = 0; i < 12; i++) {
    g.simulate(20);
    assert.ok(twin() < 8, `twins at ${g.time.toFixed(0)} s (${twin().toFixed(1)} apart)`);
  }
  // each seat has one on its own half to buy from
  assert.notEqual(g.sites.pedlar.wagonFor(0), g.sites.pedlar.wagonFor(1));
  g.dispose();
});
