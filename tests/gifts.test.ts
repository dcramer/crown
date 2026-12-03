import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { NELL } from '../src/core/Nell';

// A unit given rather than trained (a strongbox's veterans, Nell's Hire Watch) is one pick of the side's own.

test('a gift is one pick of the side’s own: a Company squad, a Rimeling pair, one soldier for the rest', () => {
  const picks = (people: 'coin' | 'rime' | 'crown', key: 'melee' | 'ranged') => {
    const s = scenario({ sides: [people, 'horn'] });
    const h = s.home(0);
    const got = s.game.gift(key, 0, h.x + 12, h.z + 12);
    const out = { n: got.length, faction: got[0].faction, squad: !!s.game.companies.company.squadOf(got[0]) };
    s.dispose();
    return out;
  };
  const coin = picks('coin', 'ranged');
  assert.equal(coin.n, 3, 'an Arbalest Team comes whole');
  assert.ok(coin.squad, 'as one squad');
  assert.deepEqual(picks('rime', 'melee'), { n: 2, faction: 'rime', squad: false });
  assert.deepEqual(picks('crown', 'melee'), { n: 1, faction: 'crown', squad: false });
});

test('Hire Watch musters whole squads, and they leave their squads when their time is up', () => {
  const s = scenario({ sides: ['coin', 'horn'] });
  const h = s.home(0);
  const nell = s.spawn('captain', 0, h.x + 10, h.z + 10);
  const before = s.game.companies.company.squads.length;
  assert.ok(s.game.companies.nell.cast(nell, 'watch', null));
  const hired = s.game.companies.company.squads.slice(before);
  assert.ok(hired.length >= 1 && hired.every((sq) => sq.men.length === sq.size), 'each hired arbalest came with his team');
  s.step(NELL.watchFor + 2);
  assert.ok(hired.every((sq) => !s.game.companies.company.squads.includes(sq)), 'the hired squads are gone');
  s.dispose();
});
