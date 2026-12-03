import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { NEUTRAL } from '../src/core/defs';

test('an Empire AI’s Monks cast only their own spells, and the relic-seeker is never stopped to cast', () => {
  // the Empire AI with a Monastery, three Monks at full mana and a relic to fetch; Tuskborn foes beside them
  const s = scenario({ sides: ['crown', 'horn'], ai: ['normal', null] });
  const h0 = s.home(0);
  const at = s.site(0, 'arcane', h0.x + 14, h0.z + 8);
  s.building('arcane', 0, at.tx, at.tz);
  const monks = [0, 1, 2].map((i) => s.spawn('caster', 0, h0.x + 20 + i * 2, h0.z));
  for (const m of monks) m.mana = m.maxMana;
  const r = s.site(0, 'barracks', h0.x - 30, h0.z - 20);
  s.game.spawnBuilding('relic', NEUTRAL, 'neutral', r.tx, r.tz, true);
  for (let i = 0; i < 6; i++) s.spawn(i % 2 ? 'melee' : 'ranged', 1, h0.x + 26 + (i % 3) * 2, h0.z + 4 + Math.floor(i / 3) * 2);
  const relic = { x: (r.tx + 0.5) * 2, z: (r.tz + 0.5) * 2 };
  let casts = 0,
    seeker: (typeof monks)[number] | null = null,
    seekerCast = false;
  for (let t = 0; t < 90; t++) {
    s.step(0.5);
    for (const m of monks) {
      if (m.dead || m.order.type !== 'cast') continue;
      casts++;
      assert.ok(m.spellList().includes(m.order.spell), `a Monk cast ${m.order.spell}, which isn't among ${m.spellList().join(', ')}`);
    }
    // the seeker: the Monk sent walking to the relic; from then on it must never be casting
    seeker ??= monks.find((m) => !m.dead && m.order.type === 'move' && Math.hypot(m.order.x - relic.x, m.order.z - relic.z) < 6) ?? null;
    if (seeker && !seeker.dead && seeker.order.type === 'cast') seekerCast = true;
  }
  assert.ok(casts > 0, 'the Monks cast at all');
  assert.ok(seeker, 'one Monk went for the relic');
  assert.equal(seekerCast, false);
  s.dispose();
});
