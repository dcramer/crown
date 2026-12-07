/**
 * Soldiers of an AI standing idle beside one of its buildings while a raider strikes it strike back, whatever their
 * errand. On the audit's games recruits on their way to a push, squads on a task and a push's tail stood by while
 * works burned within a few tiles of them (56 times in 24 games).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { TILE } from '../src/world/GameMap';

test('idle recruits beside a building under attack strike the raider', () => {
  const s = scenario({ sides: ['crown', 'horn'], ai: [null, 'normal'] });
  const g = s.game;
  s.step(1);
  const home = s.home(1);
  const far = g.players[1].buildings.filter((b) => !b.dead).sort((a, b) => b.distTo(home.x, home.z) - a.distTo(home.x, home.z))[0];
  const ours = Array.from({ length: 4 }, (_, i) => s.spawn('melee', 1, far.cx + 8 + i * 2, far.cz + 8));
  s.step(1);
  // (they're recruits already sent out toward a push: no group of theirs defends home)
  const army = (g.ais[0] as unknown as { army: { move(u: unknown, gr: unknown): void; fresh: unknown; stage: unknown } }).army;
  for (const u of ours) {
    army.move(u, army.fresh);
    u.command({ type: 'idle' });
  }
  army.stage = { x: far.cx + 60 * TILE, z: far.cz };
  const raider = s.spawn('ranged', 0, far.cx - 6, far.cz - 6);
  s.order(0, [raider], { type: 'attack', target: far });
  const took = s.until(() => ours.some((u) => u.target === raider || (u.order.type === 'attack' && u.order.target === raider)), 8, 'a recruit turned on the raider');
  assert.ok(took <= 6, `a recruit turned on the raider after ${took} s`);
  s.dispose();
});
