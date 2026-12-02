import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, type Scenario } from './scenario';
import type { Team } from '../src/core/defs';

/** Everything a side has, gone. */
function wipe(s: Scenario, team: Team) {
  for (const e of [...s.units(team), ...s.buildings(team)]) e.damage(e.hp + 1e6, null);
}

test('a side with nothing left is beaten, and the match ends a moment later', () => {
  const s = scenario();
  wipe(s, 1);
  s.step(0.5);
  assert.equal(s.player(1).defeated, true);
  assert.equal(s.player(0).defeated, false);
  assert.equal(s.game.state, 'playing', 'ended without its pause');
  s.step(3);
  assert.equal(s.game.state, 'won');
  s.dispose();
});

test('soldiers alone don’t keep a side in the match: no building, no worker, beaten', () => {
  const s = scenario();
  const h = s.home(1);
  s.spawn('melee', 1, h.x, h.z + 20);
  for (const w of s.units(1, 'worker')) w.damage(1e6, null);
  for (const b of s.buildings(1)) b.damage(1e6, null);
  s.step(0.5);
  assert.equal(s.player(1).defeated, true);
  s.dispose();
});

test('a worker alone keeps a side standing (it can build again)', () => {
  const s = scenario();
  for (const b of s.buildings(1)) b.damage(1e6, null);
  s.step(3);
  assert.equal(s.player(1).defeated, false);
  assert.equal(s.game.state, 'playing');
  s.dispose();
});

test('the losing seat sees its defeat', () => {
  const s = scenario();
  wipe(s, 0);
  s.step(3);
  assert.equal(s.game.state, 'lost');
  s.dispose();
});

test('surrender beats a side at once, through the command layer', () => {
  const s = scenario();
  s.issue(1, { k: 'surrender' });
  assert.equal(s.player(1).defeated, true);
  assert.equal(s.player(1).surrendered, true);
  s.step(3);
  assert.equal(s.game.state, 'won');
  s.dispose();
});

test('allies win together: one beaten ally does not lose the match for the other', () => {
  const s = scenario({ sides: ['crown', 'horn', 'wild', 'rime'], alliances: [0, 0, 1, 1] });
  wipe(s, 1);
  s.step(3);
  assert.equal(s.player(1).defeated, true);
  assert.equal(s.game.state, 'playing', 'over while two foes still stand');
  wipe(s, 2);
  wipe(s, 3);
  s.step(3);
  assert.equal(s.game.state, 'won', 'side 0 shares the alliance’s win');
  s.dispose();
});

test('three sides alone: the match goes on until one stands', () => {
  const s = scenario({ sides: ['crown', 'horn', 'wild'] });
  wipe(s, 2);
  s.step(3);
  assert.equal(s.game.state, 'playing');
  wipe(s, 1);
  s.step(3);
  assert.equal(s.game.state, 'won');
  s.dispose();
});
