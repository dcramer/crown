import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { NEUTRAL } from '../src/core/defs';
import { MAPS } from '../src/world/maps';

// No one's things (lair beasts, wargs, critters, veins, ley stones, villages, ruins, crates, relics, the Pedlar)
// are made by no people, so no people's hook (a rout, a burn, an aura, a grid) ever fires for them.

test('on every map, everything no one owns is made by no people', () => {
  for (const m of MAPS) {
    const s = scenario({ map: m.id, neutrals: true, sides: m.id === 'ring' ? ['crown', 'horn', 'wild'] : undefined });
    s.step(1);
    const borrowed = s.game.entities.filter((e) => !e.removed && e.team === NEUTRAL && e.faction !== 'neutral').map((e) => `${e.faction} ${e.kind} ${'key' in e ? String(e.key) : ''}`);
    assert.deepEqual(borrowed, [], `${m.id}: ${borrowed.join(', ')}`);
    s.dispose();
  }
});

test('a village a side claims stays no people’s make', () => {
  const s = scenario({ sides: ['rime', 'horn'] });
  const v = s.buildings(NEUTRAL, 'village')[0];
  assert.ok(v, 'the map has a village');
  for (let i = 0; i < 3; i++) s.spawn('melee', 0, v.cx + 6 + i * 2, v.cz + 6);
  s.until(() => s.buildings(0, 'village').length > 0, 120, 'the village claimed');
  const taken = s.buildings(0, 'village')[0];
  assert.equal(taken.faction, 'neutral');
  s.dispose();
});
