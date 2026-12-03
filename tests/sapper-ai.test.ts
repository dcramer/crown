import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';

test('an AI sapper that joined after its push set out still bursts on a foe that comes near', () => {
  // the Empire AI with a sapper near home and Gnash foot walking up beside it: nobody ordered the sapper anywhere
  const s = scenario({ sides: ['crown', 'horn'], ai: ['normal', null] });
  const h0 = s.home(0);
  const sapper = s.spawn('sapper', 0, h0.x + 24, h0.z);
  assert.equal(sapper.def.explodes, true);
  for (let i = 0; i < 4; i++) s.spawn('melee', 1, h0.x + 34 + (i % 2) * 2, h0.z + Math.floor(i / 2) * 2);
  let attacked = false;
  for (let t = 0; t < 40 && !attacked; t++) {
    s.step(0.5);
    attacked = sapper.dead || sapper.order.type === 'attack';
  }
  assert.ok(attacked, `the sapper never went for the foe beside it (order ${sapper.order.type})`);
  s.dispose();
});
