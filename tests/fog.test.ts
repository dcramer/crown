import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, TILE, N } from './scenario';
import { FogOfWar } from '../src/world/FogOfWar';

test('FogOfWar: a source shows its circle; what it saw stays explored when it goes', () => {
  const fog = new FogOfWar(new Uint8Array(N * N));
  fog.update([{ x: 100, z: 100, r: 5 }]);
  assert.ok(fog.isVisible(100, 100));
  assert.ok(fog.isVisible(100 + 4 * TILE, 100));
  assert.equal(fog.isVisible(100 + 9 * TILE, 100), false);
  fog.update([]);
  assert.equal(fog.isVisible(100, 100), false);
  assert.ok(fog.isExplored(100, 100));
  assert.equal(fog.isExplored(300, 300), false);
  assert.equal(fog.isVisible(-5, 3), false, 'off the map');
});

test('FogOfWar: nobody sees up onto a level above their own', () => {
  const levels = new Uint8Array(N * N);
  // a plateau east of the watcher
  for (let z = 0; z < N; z++) for (let x = 55; x < N; x++) levels[z * N + x] = 1;
  const fog = new FogOfWar(levels);
  fog.update([{ x: 50 * TILE, z: 50 * TILE, r: 8, lv: 0 }]);
  assert.ok(fog.visibleTile(52, 50));
  assert.equal(fog.visibleTile(56, 50), false, 'saw up onto the plateau');
  fog.update([{ x: 50 * TILE, z: 50 * TILE, r: 8, lv: 1 }]);
  assert.ok(fog.visibleTile(56, 50), 'a watcher on the heights sees it');
});

test('per-side sight: a soldier only picks a fight its own side can see', () => {
  const s = scenario();
  const g = s.game;
  const h = s.home(0);
  const archer = s.spawn('ranged', 0, h.x + 30, h.z);
  // a foe far beyond anyone of side 0's sight
  const far = s.spawn('worker', 1, h.x + 30 + 40 * TILE, h.z);
  s.step(0.5);
  assert.equal(g.findTarget(archer, 60 * TILE, true, true), null, 'targeted a foe nobody of its side can see');
  // a scout of side 0 walks up beside it: now the archer's side sees it
  s.spawn('melee', 0, far.pos.x - 2 * TILE, far.pos.z);
  s.step(0.5);
  assert.equal(g.findTarget(archer, 60 * TILE, true, true), far);
  s.dispose();
});

test('per-side sight is each side’s own: what side 1 sees does not let side 0 fight', () => {
  const s = scenario({ sides: ['crown', 'horn', 'wild'] });
  const g = s.game;
  const h = s.home(0);
  const archer = s.spawn('ranged', 0, h.x + 30, h.z);
  const foe = s.spawn('worker', 2, h.x + 30 + 40 * TILE, h.z);
  // side 1 (not side 0's ally) stands beside the foe
  s.spawn('melee', 1, foe.pos.x + 2 * TILE, foe.pos.z);
  s.step(0.5);
  assert.equal(g.findTarget(archer, 60 * TILE, true, true), null);
  s.dispose();
});

test('allies share sight', () => {
  const s = scenario({ sides: ['crown', 'horn', 'wild'], alliances: [0, 0, 1] });
  const g = s.game;
  const h = s.home(0);
  const archer = s.spawn('ranged', 0, h.x + 30, h.z);
  const foe = s.spawn('worker', 2, h.x + 30 + 40 * TILE, h.z);
  s.spawn('melee', 1, foe.pos.x - 2 * TILE, foe.pos.z);
  s.step(0.5);
  assert.equal(g.findTarget(archer, 60 * TILE, true, true), foe);
  s.dispose();
});
