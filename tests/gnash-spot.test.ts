/**
 * A Gnash building goes down with a tile clear all round it, as the other peoples' builders keep. Set hard against the
 * Yurt, a Hand of Gnash once walled a five-tile nook shut with 9 soldiers inside (31 by minute 40, seed 107).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/core/Game';
import { buildingDef } from '../src/core/defs';
import { host } from './scenario';
import { N } from '../src/world/GameMap';

test('a Gnash sidebar spot keeps a clear ring round it', () => {
  const g = new Game(host(), { faction: 'horn', enemyFaction: 'crown', difficulty: 'normal', spectate: true, headless: true, seed: 107, map: 'vale', ai: [null, null] });
  const h = g.players[0].buildings.find((b) => b.def.seat)!;
  const occ = g.map.occupied;
  for (const key of ['barracks', 'farm', 'refinery'] as const) {
    const s = buildingDef('horn', key).size;
    for (const [dx, dz] of [[0, 0], [6, 0], [0, 6], [-6, -6]]) {
      const at = g.gnash.spotNear(0, key, h.cx + dx, h.cz + dz, 14, true);
      assert.ok(at, `${key} found a spot`);
      const [tx, tz] = at;
      for (let z = tz - 1; z <= tz + s; z++)
        for (let x = tx - 1; x <= tx + s; x++) {
          if (x >= tx && x < tx + s && z >= tz && z < tz + s) continue;
          assert.equal(occ[z * N + x], 0, `${key} at ${tx},${tz} touches a building at ${x},${z}`);
        }
    }
  }
  g.dispose();
});
