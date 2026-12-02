import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, type GameOptions } from '../src/core/Game';
import { Playback, snapshot } from '../src/replay/log';
import type { BotKind } from '../src/core/StyleBot';
import { host } from './scenario';

/** Play `seconds` recorded, then replay the recording into a fresh game: the two must end in the same state. */
function roundTrip(opts: GameOptions, seconds: number) {
  const g = new Game(host(), { ...opts, headless: true });
  g.commandLog = [];
  const frames = Math.round(seconds / Game.STEP);
  while (g.frameNo < frames) g.step();
  const rec = snapshot(g)!;
  g.dispose();
  assert.ok(rec.log.length > 0, 'nothing was commanded: the test proves nothing');
  const r = new Game(host(), { ...rec.opts, headless: true });
  new Playback(r, rec.log).stepTo(rec.frames);
  const hash = r.stateHash();
  r.dispose();
  return { want: rec.hash, got: hash, commands: rec.log.length };
}

test('a replay of scripted players re-plays the same game', () => {
  const bots: BotKind[] = ['rush', 'turtle'];
  const { want, got } = roundTrip({ faction: 'crown', enemyFaction: 'horn', sides: ['crown', 'horn'], difficulty: 'normal', spectate: true, seed: 11, layout: 0, ai: [null, null], bots }, 90);
  assert.equal(got, want);
});

test('a replay of an AI game with a player’s commands re-plays the same game', () => {
  const g = new Game(host(), { faction: 'crown', enemyFaction: 'horn', difficulty: 'normal', spectate: false, seed: 5, layout: 0, headless: true });
  g.commandLog = [];
  const w = g.players[0].units.find((u) => u.isWorker)!;
  for (let f = 0; f < 3600; f++) {
    if (f % 600 === 100) g.apply(0, { k: 'move', u: [w.id], x: w.pos.x + (f % 1200 ? 8 : -8), z: w.pos.z, m: 'move' });
    g.step();
  }
  const rec = snapshot(g)!;
  g.dispose();
  const r = new Game(host(), { ...rec.opts, headless: true });
  new Playback(r, rec.log).stepTo(rec.frames);
  assert.equal(r.stateHash(), rec.hash);
  r.dispose();
});
