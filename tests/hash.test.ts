import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { Unit } from '../src/entities/Unit';

/** A second's hashes for `seconds` of an AI-vs-AI game. (One game at a time: the sim's stream and ids are module state.) */
function hashes(seed: number, seconds: number, poke?: (s: ReturnType<typeof scenario>) => void) {
  const s = scenario({ seed, ai: ['normal', 'normal'] });
  const out: number[] = [];
  for (let i = 0; i < seconds; i++) {
    if (i === 5) poke?.(s);
    s.step(1);
    out.push(s.game.stateHash());
  }
  s.dispose();
  return out;
}

test('a game is a function of its seed: two runs hash alike second for second', () => {
  assert.deepEqual(hashes(42, 20), hashes(42, 20));
});

test('another seed plays another game', () => {
  assert.notDeepEqual(hashes(42, 5), hashes(43, 5));
});

test('a command changes the hash, and the same command the same way', () => {
  const poke = (s: ReturnType<typeof scenario>) => {
    // (one at its work, not the AI's builder: that one it sends straight back to its site, and the poke leaves no trace)
    const w = s.game.entities.find((e): e is Unit => e instanceof Unit && e.team === 0 && e.isWorker && e.order.type !== 'build')!;
    s.issue(0, { k: 'move', u: [w.id], x: w.pos.x + 12, z: w.pos.z + 12, m: 'move' });
  };
  const plain = hashes(7, 10),
    poked = hashes(7, 10, poke);
  assert.deepEqual(poked.slice(0, 5), plain.slice(0, 5));
  assert.notDeepEqual(poked.slice(5), plain.slice(5));
  assert.deepEqual(hashes(7, 10, poke), poked);
});

test('drawing nothing changes nothing: stateHash reads the sim alone', () => {
  const s = scenario({ seed: 9 });
  s.step(2);
  const h = s.game.stateHash();
  assert.equal(s.game.stateHash(), h, 'hashing is pure');
  s.dispose();
});
