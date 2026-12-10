/**
 * The match's turning points as the rules record them (src/core/Chronicle.ts), for the end screen's key moments:
 * first blood once, a seat razed by whoever razed it, a side beaten, and nothing that changes the state hash.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';

test('first blood is told once, by the killer, over the slain', () => {
  const s = scenario();
  const at = s.land(s.home(0).x + 30, s.home(0).z);
  const a = s.spawn('melee', 0, at.x, at.z);
  const foes = [s.spawn('worker', 1, at.x + 1.5, at.z), s.spawn('worker', 1, at.x + 2.5, at.z)];
  foes.forEach((f) => (f.hp = 1));
  s.order(0, [a], { type: 'attack', target: foes[0] });
  s.until(() => foes.every((f) => f.dead), 30, 'both foes slain');
  const blood = s.game.chronicle.moments.filter((m) => m.k === 'blood');
  assert.equal(blood.length, 1);
  assert.equal(blood[0].side, 0);
  assert.equal(blood[0].from, 1);
  s.dispose();
});

test('a seat razed is told by the side that razed it, and the hash never reads the record', () => {
  const s = scenario();
  const t = s.clearing(4, 4, s.home(0).x + 40, s.home(0).z);
  const hall = s.building('hall', 1, t.tx, t.tz);
  hall.hp = 1;
  const at = s.land(hall.cx - 6, hall.cz);
  const a = s.spawn('melee', 0, at.x, at.z);
  const h0 = s.game.stateHash();
  s.game.chronicle.moments.push({ t: 0, k: 'out', side: 1 });
  assert.equal(s.game.stateHash(), h0, 'the record is not part of the state');
  s.game.chronicle.moments.pop();
  s.order(0, [a], { type: 'attack', target: hall });
  s.until(() => hall.dead, 60, 'the hall razed');
  const razed = s.game.chronicle.moments.find((m) => m.k === 'razed');
  assert.ok(razed, 'a razed seat is recorded');
  assert.equal(razed.side, 0);
  assert.equal(razed.from, 1);
  assert.equal(razed.key, 'hall');
  s.dispose();
});

test('a side that yields is beaten in the record', () => {
  const s = scenario();
  s.issue(1, { k: 'surrender' });
  s.step(1);
  const out = s.game.chronicle.moments.filter((m) => m.k === 'out');
  assert.deepEqual(
    out.map((m) => m.side),
    [1],
  );
  s.dispose();
});
