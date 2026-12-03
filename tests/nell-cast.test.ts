import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';

// Captain Nell's learned skills cast the way a player casts them: a `cast` order through the command layer
// and Combat's spell switch, not her rules called directly (which once hid all three doing nothing).

const withSkills = () => {
  const s = scenario({ sides: ['coin', 'horn'] });
  const h = s.home(0);
  const nell = s.spawn('captain', 0, h.x + 10, h.z + 10);
  // (as when she's trained: she takes up her side's record)
  s.game.companies.nell.arrive(nell);
  const r = s.game.companies.nell.of(0)!;
  r.skills.charge = 1;
  r.skills.watch = 1;
  r.skills.last = 1;
  return { s, h, nell };
};

test('Hire Watch, cast as an order, musters arbalests', () => {
  const { s, nell } = withSkills();
  const before = s.game.companies.company.squads.length;
  nell.mana = nell.maxMana;
  s.order(0, [nell], { type: 'cast', spell: 'watch', x: nell.pos.x, z: nell.pos.z });
  s.step(2);
  assert.ok(s.game.companies.company.squads.length > before, 'hired squads joined');
  s.dispose();
});

test('Last Contract, cast as an order, keeps a fighter beside her from falling', () => {
  const { s, nell } = withSkills();
  const pike = s.spawn('melee', 0, nell.pos.x + 2, nell.pos.z);
  nell.mana = nell.maxMana;
  s.order(0, [nell], { type: 'cast', spell: 'last', x: nell.pos.x, z: nell.pos.z });
  s.step(2);
  assert.ok(s.game.companies.nell.unbreakable(pike), 'the contract holds around her');
  s.dispose();
});

test('Mounted Charge, cast as an order, stuns its foe', () => {
  const { s, nell } = withSkills();
  const foe = s.spawn('melee', 1, nell.pos.x + 8, nell.pos.z);
  nell.mana = nell.maxMana;
  s.order(0, [nell], { type: 'cast', spell: 'charge', target: foe });
  s.step(1.5);
  assert.ok(foe.rootedUntil > s.game.time, 'the foe is stunned');
  s.dispose();
});
