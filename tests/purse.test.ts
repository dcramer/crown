import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { PURSES, START } from '../src/core/defs';

test('the Purse sets every side\'s opening gold and aether', () => {
  for (const purse of ['low', 'default', 'high'] as const) {
    const s = scenario({ sides: ['crown', 'horn', 'well', 'rime'], purse });
    for (const p of s.game.players) {
      assert.equal(p.gold, START.gold * PURSES[purse].x, `${purse} gold`);
      assert.equal(p.oil, START.oil * PURSES[purse].x, `${purse} aether`);
    }
    s.dispose();
  }
});

test('absent, the purse is the default one', () => {
  const s = scenario({});
  assert.equal(s.game.players[0].gold, START.gold);
  s.dispose();
});

test('a purse plays another game: it is in the state hash from the first step', () => {
  const run = (purse?: 'high') => {
    const s = scenario({ seed: 7, purse });
    s.step(1);
    const h = s.game.stateHash();
    s.dispose();
    return h;
  };
  assert.notEqual(run(), run('high'));
  assert.equal(run('high'), run('high'));
});
