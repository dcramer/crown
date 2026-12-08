import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { NEUTRAL, VEIN } from '../src/core/defs';
import { CARRY, campSpot } from '../src/core/Carry';
import { TILE } from '../src/world/GameMap';
import { Building } from '../src/entities/Building';

const rule = CARRY.crown!;
const veins = (s: ReturnType<typeof scenario>) => s.game.entities.filter((e): e is Building => e instanceof Building && e.key === 'goldmine' && !e.dead);
const homeVein = (s: ReturnType<typeof scenario>) => {
  const hall = s.buildings(0, 'hall')[0];
  return veins(s).sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz))[0];
};

test('the Empire starts with a Mining Camp a short walk from its home vein, never on it, and two Villeins mining it', () => {
  const s = scenario({ sides: ['crown', 'horn'] });
  const vein = homeVein(s);
  assert.equal(vein.team, NEUTRAL, 'the vein stays nobody’s');
  assert.equal(vein.gold, VEIN.home);
  const camp = s.buildings(0, 'mineworks')[0];
  assert.ok(camp?.built, 'a camp stands');
  const gap = Math.max(vein.tx - (camp.tx + camp.size), camp.tx - (vein.tx + vein.size), vein.tz - (camp.tz + camp.size), camp.tz - (vein.tz + vein.size));
  assert.equal(gap, 4, 'four tiles clear of the vein: every load is a walk');
  assert.ok(camp.distTo(vein.cx, vein.cz) < rule.reach * TILE, 'and within reach: the camp serves its vein');
  assert.equal(s.units(0, 'worker').filter((u) => u.order.type === 'mine' && u.order.target === vein).length, 2);
  // a camp can't be raised on a vein
  assert.equal(s.game.canPlace(0, 'mineworks', vein.tx, vein.tz), false);
  s.dispose();
});

test('every spot campSpot offers serves its vein, whichever way the camp is wanted (a ring corner is out of reach)', () => {
  const s = scenario({ sides: ['crown', 'horn'] });
  const size = s.buildings(0, 'mineworks')[0].size;
  let spots = 0;
  for (const vein of veins(s))
    for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [0, 1]]) {
      const at = campSpot(s.game, 0, vein, { x: vein.cx + dx * 1000, z: vein.cz + dz * 1000 });
      if (!at) continue;
      spots++;
      // served() measures the camp's edge to the vein's middle
      const edge = Math.hypot(Math.max(at.tx * TILE - vein.cx, 0, vein.cx - (at.tx + size) * TILE), Math.max(at.tz * TILE - vein.cz, 0, vein.cz - (at.tz + size) * TILE));
      assert.ok(edge < rule.reach * TILE, `a camp at ${at.tx},${at.tz} reaches the vein at ${vein.tx},${vein.tz} (${(edge / TILE).toFixed(1)} tiles)`);
    }
  assert.ok(spots > 10);
  s.dispose();
});

test('Villeins carry what the vein loses to the camp: the side earns it load by load', () => {
  const s = scenario({ sides: ['crown', 'horn'] });
  const p = s.player(0);
  p.harvestBonus = 1;
  const vein = homeVein(s);
  const miners = s.units(0, 'worker');
  s.order(0, miners, { type: 'mine', target: vein });
  const v0 = vein.gold,
    g0 = p.stats.gold;
  s.step(60);
  const tax = (s.buildings(0, 'hall')[0].def.tax ?? 0) * 60;
  const inHand = miners.reduce((n, u) => n + s.game.carry.load(u), 0);
  const lost = v0 - vein.gold,
    earned = p.stats.gold - g0 - tax;
  assert.ok(lost > rule.load * 4, `the vein lost ${lost}`);
  assert.ok(Math.abs(lost - earned - inHand) < 1, `the vein lost ${lost}; ${earned} came home and ${inHand} is in hand`);
  s.dispose();
});

test('a vein takes so many miners; the rest go to the next vein near home, or stand', () => {
  const s = scenario({ sides: ['crown', 'horn'] });
  const vein = homeVein(s);
  const hall = s.buildings(0, 'hall')[0];
  const extra = Array.from({ length: rule.miners + 2 - 4 }, () => s.spawn('worker', 0, hall.cx + 6, hall.cz + 6));
  const all = [...s.units(0, 'worker')];
  s.order(0, all, { type: 'mine', target: vein });
  s.step(2);
  assert.ok(extra.length > 0);
  const here = all.filter((u) => u.order.type === 'mine' && u.order.target === vein).length;
  assert.equal(here, rule.miners, `${here} at the vein`);
  s.dispose();
});

test('with the camp razed the loads go to the Town Sentry, and no vein appears where the camp stood', () => {
  const s = scenario({ sides: ['crown', 'horn'] });
  const p = s.player(0);
  const vein = homeVein(s);
  const camp = s.buildings(0, 'mineworks')[0];
  const { tx, tz } = camp;
  camp.damage(1e6, null);
  s.step(8);
  assert.ok(!veins(s).some((v) => v.tx === tx && v.tz === tz), 'a vein where the camp stood');
  const g0 = p.stats.gold;
  s.step(60);
  assert.ok(p.stats.gold - g0 > (s.buildings(0, 'hall')[0].def.tax ?? 0) * 60 + rule.load, 'loads came home to the hall');
  assert.ok(vein.gold < VEIN.home);
  s.dispose();
});

test('a vein mined dry is left spent, and its miners move on', () => {
  const s = scenario({ sides: ['crown', 'horn'] });
  const vein = homeVein(s);
  vein.gold = rule.load * 2;
  s.until(() => vein.gold <= 0, 60, 'the vein running dry');
  assert.equal(vein.team, NEUTRAL);
  assert.ok(!vein.dead, 'the spent vein stays on the map');
  s.step(20);
  assert.ok(s.units(0, 'worker').every((u) => !(u.order.type === 'mine' && u.order.target === vein)), 'a miner still on the spent vein');
  s.dispose();
});

test('each people’s draw is what a full vein yields: a load or dig change can’t leave the AI’s sums stale', () => {
  // (every seed: at a one-tile camp gap two Villeins once pinned themselves between the camp and the vein)
  for (const [f, seeds] of [['crown', [1, 2, 3, 4, 5]], ['rime', [1, 2, 3]]] as const) {
    const r = CARRY[f]!;
    for (const seed of seeds) {
      const s = scenario({ sides: [f, 'horn'], map: 'vale', seed });
      const hall = s.buildings(0, 'hall')[0];
      const vein = veins(s).sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz))[0];
      // (a full vein: as many miners as it takes, more than a people starts with if need be)
      const miners = s.units(0, 'worker').slice(0, r.miners);
      while (miners.length < r.miners) miners.push(s.spawn('worker', 0, hall.cx + 6, hall.cz + 6));
      s.order(0, miners, { type: 'mine', target: vein });
      s.step(20);
      const v0 = vein.gold;
      s.step(60);
      const rate = (v0 - vein.gold) / 60;
      assert.ok(Math.abs(rate - r.draw) <= r.draw * 0.15, `${f} (seed ${seed}): a full vein yields ${rate.toFixed(1)} a second; draw says ${r.draw}`);
      s.dispose();
    }
  }
});
