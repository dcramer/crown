import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { BUILDINGS, NEUTRAL, VEIN, buildingDef } from '../src/core/defs';
import { Building } from '../src/entities/Building';

/** Side 0's home works, crewed by its four starting workers. */
function crewed() {
  const s = scenario({ sides: ['wild', 'horn'] });
  const works = s.buildings(0, 'mineworks')[0];
  assert.ok(works, 'a side starts with works on its home vein');
  for (const w of s.units(0, 'worker')) if (w.order.type === 'idle') s.order(0, [w], { type: 'staff', target: works });
  s.until(() => works.inside === BUILDINGS.mineworks.crew, 30, 'the crew going in');
  return { s, works };
}

test('a home vein holds VEIN.home, and its gold moves onto the works raised on it', () => {
  const s = scenario({ sides: ['wild', 'horn'] });
  const works = s.buildings(0, 'mineworks')[0];
  assert.equal(works.gold, VEIN.home);
  s.dispose();
});

test('a crewed works pays from its vein: what the side earns is what the vein loses', () => {
  const { s, works } = crewed();
  const p = s.player(0);
  p.harvestBonus = 1;
  const g0 = works.gold,
    paid0 = p.stats.gold;
  s.step(10);
  const drawn = g0 - works.gold;
  // (the Night Elms' own works: their Entangled Vein yields more than the shared one)
  const def = buildingDef('wild', 'mineworks');
  const pace = (def.yields!.gold ?? 0) + (def.crewYield!.gold ?? 0) * def.crew!;
  assert.ok(Math.abs(drawn - pace * 10) <= pace * 1.01, `drew ${drawn} in 10 s at ${pace}/s`);
  const earned = p.stats.gold - paid0;
  // the side also has its hall's tax; the works' share is exactly what left the vein (this people's works pay in full)
  const tax = (s.buildings(0, 'hall')[0].def.tax ?? 0) * 10;
  assert.ok(Math.abs(earned - tax - drawn) < 1, `earned ${earned - tax} from the works, the vein lost ${drawn}`);
  s.dispose();
});

test('a works that runs dry collapses, its crew walk out, and a spent vein takes no new works', () => {
  const { s, works } = crewed();
  const g = s.game;
  works.gold = 50;
  const tx = works.tx,
    tz = works.tz;
  s.until(() => works.dead, 20, 'the works collapsing');
  s.step(1);
  const spent = g.entities.find((e): e is Building => e instanceof Building && !e.dead && e.key === 'goldmine' && e.tx === tx && e.tz === tz);
  assert.ok(spent, 'a spent vein should be left');
  assert.equal(spent.team, NEUTRAL);
  assert.equal(spent.gold, 0);
  assert.equal(g.canPlace(0, 'mineworks', tx, tz), false, 'works raised on a spent vein');
  assert.equal(s.units(0, 'worker').filter((w) => w.inside === works).length, 0, 'workers left inside a ruin');
  assert.ok(s.units(0, 'worker').every((w) => !w.hidden), 'a worker still hidden');
  s.dispose();
});

test('a razed works gives its vein back with the gold it still held', () => {
  const { s, works } = crewed();
  const g = s.game;
  works.gold = 12345;
  const tx = works.tx,
    tz = works.tz;
  works.damage(works.hp + 1, null);
  s.step(10);
  const vein = g.entities.find((e): e is Building => e instanceof Building && !e.dead && e.key === 'goldmine' && e.tx === tx && e.tz === tz);
  assert.ok(vein, 'the vein should come back');
  assert.ok(Math.abs(vein.gold - 12345) < 100, `it came back holding ${vein.gold}`);
  assert.ok(g.canPlace(0, 'mineworks', tx, tz));
  s.dispose();
});
