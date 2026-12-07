/**
 * The AI's decision trace (`ai.trace`, src/ai/People.ts) is write-only: a game whose AIs are listened to plays
 * exactly as one whose aren't, to the hash. It says what it decided as numbers and short strings, each call with
 * the game time and the side.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { hearAI } from '../src/simRecord';

function play(listen: boolean) {
  const s = scenario({ sides: ['horn', 'rime'], ai: ['normal', 'normal'] });
  const g = s.game;
  const heard: [string, Record<string, number | string>][] = [];
  if (listen) for (const ai of g.ais) hearAI(ai, (kind, data) => heard.push([kind, data]));
  const hashes: number[] = [];
  for (let t = 0; t < 12 * 60; t += 30) {
    s.step(30);
    hashes.push(g.stateHash());
  }
  s.dispose();
  return { hashes, heard };
}

test('listening to the AI changes nothing it does, and it says what it decided', () => {
  const quiet = play(false),
    heard = play(true);
  assert.deepEqual(heard.hashes, quiet.hashes, 'the listened-to game played the same');
  const kinds = new Set(heard.heard.map(([k]) => k));
  assert.ok(kinds.has('push.start'), `pushes traced (heard: ${[...kinds].join(', ') || 'nothing'})`);
  for (const [kind, data] of heard.heard) {
    assert.equal(typeof data.t, 'number', `${kind} carries the time`);
    assert.equal(typeof data.team, 'number', `${kind} carries the side`);
    for (const v of Object.values(data)) assert.ok(typeof v === 'number' || (typeof v === 'string' && v.length <= 24), `${kind}: plain values only`);
  }
});
