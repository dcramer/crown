import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { powered } from '../src/core/Well';
import { Building } from '../src/entities/Building';
import { seizable } from '../src/core/Companies';

// A seizure (a Drudge's capture, a Writ of Seizure) is a death on one side and a build on the other.

test('a seized conduit leaves the loser’s grid: what it fed falls silent', () => {
  const s = scenario({ sides: ['well', 'horn'] });
  const hall = s.player(0).buildings.find((b) => b.key === 'hall')!;
  // a conduit within reach of the hall, and a Wrighting Floor only the conduit reaches
  const c = s.site(0, 'conduit', hall.cx + 14, hall.cz);
  const conduit = s.building('conduit', 0, c.tx, c.tz);
  const f = s.site(0, 'barracks', conduit.cx + 12, conduit.cz);
  const floor = s.building('barracks', 0, f.tx, f.tz);
  assert.ok(powered(floor), 'the conduit feeds the floor');
  s.game.companies.seize(conduit, 1, 'by a Drudge');
  assert.ok(!powered(floor), 'the floor is off the grid once the conduit is taken');
  const taken = s.buildings(1, 'conduit')[0];
  assert.ok(taken && taken.faction === 'well', 'the taker holds a Council conduit');
  s.dispose();
});

test('a seized hall stays the hall it was, not the taker’s', () => {
  const s = scenario({ sides: ['crown', 'horn'] });
  const hall = s.player(0).buildings.find((b) => b.key === 'hall')!;
  s.game.companies.seize(hall, 1, 'by a Drudge');
  const taken = s.buildings(1).find((b) => b.tx === hall.tx && b.tz === hall.tz)!;
  assert.equal(taken.faction, 'crown');
  assert.equal(taken.name, hall.name);
  s.dispose();
});

test('a Wonder is raised, never taken: no Drudge captures it and no writ seizes it', () => {
  const s = scenario({ sides: ['crown', 'horn'] });
  const h = s.home(0);
  const w = s.site(0, 'wonder', h.x + 16, h.z + 16);
  const wonder = s.building('wonder', 0, w.tx, w.tz);
  wonder.hp = wonder.maxHp * 0.1;
  const drudge = s.units(1, 'worker')[0];
  assert.ok(!s.game.gnash.canCapture(drudge, wonder), 'a Drudge cannot capture a Wonder');
  const farm = s.player(0).buildings.find((b) => b.key === 'farm') ?? s.building('farm', 0, s.site(0, 'farm', h.x - 12, h.z).tx, s.site(0, 'farm', h.x - 12, h.z).tz);
  farm.hp = farm.maxHp * 0.1;
  assert.ok(s.game.gnash.canCapture(drudge, farm), 'a Drudge can capture a battered farm');
  assert.ok(!seizable(wonder) && seizable(farm));
  s.dispose();
});

test('a seized works keeps its vein’s gold, and its crew walk out', () => {
  const s = scenario({ sides: ['crown', 'horn'] });
  const works = s.player(0).buildings.find((b) => b.key === 'mineworks')!;
  s.until(() => s.units(0).some((u) => u.inside === works), 30, 'a crew inside');
  const gold = works.gold;
  assert.ok(gold > 0);
  s.game.companies.seize(works, 1);
  const taken = s.buildings(1, 'mineworks').find((b) => b.tx === works.tx && b.tz === works.tz)!;
  assert.equal(taken.gold, gold);
  assert.ok(!s.units(0).some((u) => u.inside), 'the loser’s crew are out');
  s.step(10);
  assert.ok(!s.game.entities.some((e) => e instanceof Building && !e.removed && e.key === 'goldmine' && e.tx === works.tx && e.tz === works.tz), 'no second vein under it');
  s.dispose();
});
