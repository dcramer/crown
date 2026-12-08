import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { BUILD_MENU } from '../src/core/defs';
import { CARRY, served } from '../src/core/Carry';
import { Building } from '../src/entities/Building';
import { TILE } from '../src/world/GameMap';

const rule = CARRY.rime!;
const veins = (s: ReturnType<typeof scenario>) => s.game.entities.filter((e): e is Building => e instanceof Building && e.key === 'goldmine' && !e.dead);
const nearest = (s: ReturnType<typeof scenario>, b: Building) => veins(s).sort((a, c) => a.distTo(b.cx, b.cz) - c.distTo(b.cx, b.cz));

test('the Rimeswarm raises its first Maw in its home vein’s ring, no Frost Pit, and its four Drains mine the vein', () => {
  for (const map of ['vale', 'march', 'waste'] as const) {
    const s = scenario({ sides: ['rime', 'crown'], map });
    const maw = s.buildings(0, 'hall')[0];
    const vein = nearest(s, maw)[0];
    assert.ok(maw.distTo(vein.cx, vein.cz) < rule.reach * TILE, `${map}: the Maw stands ${maw.distTo(vein.cx, vein.cz) / TILE} tiles from its vein`);
    assert.ok(served(s.game, 0, vein, rule), `${map}: the home vein is served`);
    assert.equal(s.buildings(0, 'mineworks').length, 0, `${map}: no works`);
    assert.equal(s.units(0, 'worker').filter((u) => u.order.type === 'mine' && u.order.target === vein).length, rule.start);
    // the Empire's seat stays where the map puts it
    const hall = s.buildings(1, 'hall')[0];
    assert.deepEqual([hall.tx, hall.tz], [s.game.map.starts[1].tx, s.game.map.starts[1].tz], `${map}: the Empire's hall moved`);
    s.dispose();
  }
  assert.ok(!BUILD_MENU.rime.basic.includes('mineworks'), 'the Frost Pit is gone from the menu');
});

test('Drains stream short loads to the Maw: the side earns what the vein loses, a load at a time', () => {
  const s = scenario({ sides: ['rime', 'crown'] });
  const p = s.player(0);
  p.harvestBonus = 1;
  const maw = s.buildings(0, 'hall')[0];
  const vein = nearest(s, maw)[0];
  const drains = s.units(0, 'worker');
  const v0 = vein.gold,
    g0 = p.stats.gold;
  let most = 0;
  for (let i = 0; i < 120; i++) {
    s.step(0.5);
    for (const u of drains) most = Math.max(most, s.game.carry.load(u));
  }
  const tax = (maw.def.tax ?? 0) * 60;
  const inHand = drains.reduce((n, u) => n + s.game.carry.load(u), 0);
  const lost = v0 - vein.gold,
    earned = p.stats.gold - g0 - tax;
  assert.ok(most <= rule.load + 1e-6, `a Drain carried ${most}`);
  assert.ok(lost > rule.load * 40, `the vein lost only ${lost} in a minute`);
  assert.ok(Math.abs(lost - earned - inHand) < 1, `the vein lost ${lost}; ${earned} came home and ${inHand} is in hand`);
  s.dispose();
});

test('a Maw put down by another vein serves it; one far off does not', () => {
  const s = scenario({ sides: ['rime', 'crown'] });
  const home = s.buildings(0, 'hall')[0];
  const next = nearest(s, home).find((v) => !served(s.game, 0, v, rule) && v.distTo(home.cx, home.cz) < 60 * TILE)!;
  assert.ok(next, 'a second vein');
  assert.ok(!served(s.game, 0, next, rule));
  // the nearest legal spot in the vein's ring
  let at: [number, number] | null = null;
  for (let r = 0; r < 6 && !at; r++)
    for (let dz = -7 - r; dz <= 7 + r && !at; dz++)
      for (let dx = -7 - r; dx <= 7 + r && !at; dx++) {
        const tx = next.tx + 1 + dx - 2,
          tz = next.tz + 1 + dz - 2;
        if (s.game.canPlace(0, 'hall', tx, tz)) {
          const x0 = tx * TILE,
            z0 = tz * TILE;
          const edge = Math.hypot(Math.max(x0 - next.cx, 0, next.cx - x0 - 4 * TILE), Math.max(z0 - next.cz, 0, next.cz - z0 - 4 * TILE));
          if (edge < rule.reach * TILE) at = [tx, tz];
        }
      }
  assert.ok(at, 'a spot in the ring');
  s.building('hall', 0, at[0], at[1]);
  assert.ok(served(s.game, 0, next, rule), 'the new Maw serves its vein');
  s.dispose();
});
