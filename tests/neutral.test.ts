import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, type Scenario } from './scenario';
import { NEUTRAL, type Team } from '../src/core/defs';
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

/** The village farthest from side `team`'s hall, claimed by three of its soldiers standing beside it. */
function claim(s: Scenario, team: Team) {
  const h = s.home(team);
  const v = s.buildings(NEUTRAL, 'village').sort((a, b) => b.distTo(h.x, h.z) - a.distTo(h.x, h.z))[0];
  for (let i = 0; i < 3; i++) s.spawn('melee', team, v.cx + 6 + i * 2, v.cz + 6);
  s.until(() => s.buildings(team, 'village').length > 0, 120, 'the village claimed');
  return s.buildings(team, 'village')[0];
}

test('a village a side claims stays no people’s make', () => {
  const s = scenario({ sides: ['rime', 'horn'] });
  assert.equal(claim(s, 0).faction, 'neutral');
  s.dispose();
});

// (decision 2: a claimed village or ruin is held, not raised; no people's hook takes it for one of theirs)
test('a claimed village gives the Gnash no reach, the Company no wagon to pack', () => {
  const s = scenario({ sides: ['horn', 'coin'] });
  const v = claim(s, 0);
  assert.ok(!s.game.gnash.inReach(0, 'barracks', v.tx + v.size + 1, v.tz), 'no Gnash building goes up beside a claimed village');
  s.dispose();
  const c = scenario({ sides: ['coin', 'horn'] });
  assert.ok(c.game.companies.packError(claim(c, 0)), 'the Company cannot pack up a village');
  c.dispose();
});
