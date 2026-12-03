import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { WONDER } from '../src/core/Wonder';
import { usageOf } from '../src/core/usage';

test('an AI turns its whole army on a foe’s standing Wonder and razes it before the clock runs out', () => {
  // the Empire with a Wonder just finished, and nobody to hold it; a Tuskborn AI with a field army
  const s = scenario({ sides: ['crown', 'horn'], ai: [null, 'normal'] });
  const h0 = s.home(0),
    h1 = s.home(1);
  const at = s.site(0, 'wonder', h0.x + 16, h0.z);
  const w = s.building('wonder', 0, at.tx, at.tz);
  s.game.onBuildingComplete(w);
  for (let i = 0; i < 14; i++) s.spawn(i % 3 ? 'melee' : 'ranged', 1, h1.x + (i % 5) * 2 - 4, h1.z + 12 + Math.floor(i / 5) * 2);
  const took = s.until(() => w.dead, WONDER.hold, 'the Wonder razed');
  assert.ok(took < WONDER.hold, `razed after ${took} s, with ${WONDER.hold} s on the clock`);
  assert.notEqual(s.game.state, 'won', 'the Wonder must not have won');
  assert.ok((usageOf(s.game, 1, 'horn', undefined)['ai.wonderRaze'] ?? 0) >= 1, 'the AI counted turning on the Wonder');
  s.dispose();
});
