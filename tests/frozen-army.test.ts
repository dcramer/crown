/**
 * A push that dies to the last soldier must end. On the Drowned March (seed 701, the Company against the Rimeswarm)
 * the Rimeswarm's push fell at minute 5 and its army stood "pushing" with nobody in it to the end: up to 75
 * recruits idled at home, and 44 of them watched their tower razed at 14:06.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { dcos, dhypot, dsin } from '../src/core/dmath';
import { TILE } from '../src/world/GameMap';

test('an AI whose push died to the last soldier sends its new recruits to defend home', () => {
  const s = scenario({ sides: ['coin', 'rime'], map: 'march', ai: [null, 'normal'] });
  const g = s.game;
  s.step(1);
  const home = s.home(1);
  const away = (u: { pos: { x: number; z: number } }) => dhypot(u.pos.x - home.x, u.pos.z - home.z);
  const push = Array.from({ length: 16 }, (_, i) => s.spawn('melee', 1, home.x + (i % 4) * 2 - 4, home.z + 14 + Math.floor(i / 4) * 2));
  // the push sets out; once it's well on its way, it falls to the last soldier
  s.until(() => push.filter((u) => !u.dead && away(u) > 30 * TILE).length >= 10, 240, 'the push well out');
  for (const u of push) if (!u.dead) u.damage(1e6, null);
  s.step(2);
  // recruits come home, and a raid strikes a building of theirs out of the guard's sight
  const recruits = Array.from({ length: 10 }, (_, i) => s.spawn('melee', 1, home.x + (i % 5) * 2 - 4, home.z - 10 - Math.floor(i / 5) * 2));
  s.step(3);
  // (a den out past the guard's sight: the Rimeswarm's only building at the start is the Maw it guards)
  let far = g.players[1].buildings.filter((b) => !b.dead).sort((a, b) => b.distTo(home.x, home.z) - a.distTo(home.x, home.z))[0];
  for (let a = 0; a < 16 && far.distTo(home.x, home.z) < 12 * TILE; a++) {
    const tx = Math.floor((home.x + dcos((a / 16) * 6.283) * 22 * TILE) / TILE),
      tz = Math.floor((home.z + dsin((a / 16) * 6.283) * 22 * TILE) / TILE);
    if ([0, 1, 2].every((z) => [0, 1, 2].every((x) => g.map.landFree(tx + x, tz + z)))) far = s.building('mill', 1, tx, tz);
  }
  assert.ok(far.distTo(home.x, home.z) >= 12 * TILE, 'a building out past the guard');
  const raid = Array.from({ length: 4 }, (_, i) => s.spawn('melee', 0, far.cx + 6 + i * 2, far.cz + 6));
  s.order(0, raid, { type: 'attack', target: far });
  s.until(() => raid.every((u) => u.dead) || far.dead, 90, 'the raid fought off, or the building lost');
  assert.ok(raid.every((u) => u.dead) && !far.dead, `the raid was fought off (${raid.filter((u) => !u.dead).length} raiders left, building ${far.dead ? 'razed' : 'standing'})`);
  const moved = recruits.filter((u) => u.dead || away(u) > 12 * TILE).length;
  assert.ok(moved >= 6, `${moved} of 10 recruits left the spot they were trained on`);
  s.dispose();
});
