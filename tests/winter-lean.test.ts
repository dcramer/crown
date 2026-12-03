/**
 * The Winterfold's StarCraft homage (docs/MAP-HOMAGES.md §6): the Watching Stones, the Rockfalls and the Bright
 * Seams, each switched off by its feature id.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, tc } from './scenario';
import { GameMap, Ground, N } from '../src/world/GameMap';
import { drawGold } from '../src/core/Veins';
import { SEAM, seamYield } from '../src/core/Seams';
import { STONE } from '../src/core/Stones';

const FEATURES = ['stones', 'rocks', 'seams'];
const stoneAt = (s: ReturnType<typeof scenario>, k = 0) => s.buildings(8 as never, 'watchstone')[k];

test('each switch takes its feature away and leaves the rest of the land as it was', () => {
  const on = new GameMap(7, 2, 0, 'winter');
  assert.equal(on.stones.length, 2);
  assert.equal(on.rocks.length, 2);
  assert.equal(on.seams.length, 2);
  const off = new GameMap(7, 2, 0, 'winter', FEATURES);
  assert.equal(off.stones.length + off.rocks.length + off.seams.length, 0);
  // without its rocks, every tile of each slot is the Rimewall's rock again, and nothing else differs
  const cut = new Set(on.rocks.flatMap((r) => r.cut));
  for (let i = 0; i < N * N; i++) assert.equal(off.ground[i], cut.has(i) ? Ground.Rock : on.ground[i]);
  assert.deepEqual([...off.trees], [...on.trees]);
  for (const id of FEATURES) {
    const s = scenario({ map: 'winter', featuresOff: [id] });
    s.step(2);
    const g = s.game;
    if (id === 'stones') assert.equal(g.sites.stones, null);
    else assert.ok(g.sites.stones);
    assert.equal(s.buildings(8 as never, 'rocks').length, id === 'rocks' ? 0 : 2);
    const seam = new GameMap(7, 2, 0, 'winter').seams[0];
    const vein = s.buildings(8 as never, 'goldmine').find((b) => b.tx === seam.tx && b.tz === seam.tz)!;
    assert.equal(seamYield(g, vein), id === 'seams' ? 1 : SEAM.yield);
    s.dispose();
  }
});

test('a Watching Stone is held by whoever stands at it alone, and gives its holder sight', () => {
  const s = scenario({ map: 'winter' });
  const g = s.game;
  const stone = stoneAt(s);
  s.step(1);
  assert.equal(g.sites.stones!.holder(stone), null, 'nobody holds it untended');
  s.spawn('melee', 0, stone.cx + 2, stone.cz);
  s.step(2);
  assert.equal(g.sites.stones!.holder(stone), 0);
  // its holder sees far round it, beyond the soldier's own sight
  const far = { x: stone.cx - (STONE.sight - 2) * 2, z: stone.cz + 2 };
  assert.ok(g.sites.sights.some((v) => v.team === 0 && Math.hypot(v.x - far.x, v.z - far.z) <= v.r * 2), 'sight round the stone');
  // a foe beside it: nobody holds it
  s.spawn('melee', 1, stone.cx - 2, stone.cz);
  s.step(2);
  assert.equal(g.sites.stones!.holder(stone), null, 'contested');
  s.dispose();
});

test('a Rockfall shuts its slot, nobody fights it unbidden, and once broken the slot opens for good', () => {
  const s = scenario({ map: 'winter' });
  const g = s.game,
    m = g.map;
  const r = m.rocks[0];
  const heap = s.buildings(8 as never, 'rocks').find((b) => b.tx === r.tx && b.tz === r.tz)!;
  // the open ends of the slot, either side of the heap
  const ends = r.cut.filter((i) => m.ground[i] === Ground.Dirt);
  const side = (i: number) => (i % N) - ((i / N) | 0) > r.tx - r.tz;
  const a = ends.find((i) => side(i))!,
    b = ends.find((i) => !side(i))!;
  // a walk from one end to the other that may not leave the slot
  const through = () => {
    const slot = new Set(r.cut);
    const seen = new Set([a]);
    const q = [a];
    while (q.length) {
      const i = q.pop()!;
      if (i === b) return true;
      for (const j of [i - 1, i + 1, i - N, i + N]) if (slot.has(j) && !seen.has(j) && m.landFree(j % N, (j / N) | 0)) seen.add(j), q.push(j);
    }
    return false;
  };
  assert.ok(!through(), 'shut');
  // a soldier idling beside it leaves it be
  const man = s.spawn('melee', 0, tc(a % N), tc((a / N) | 0));
  s.step(5);
  assert.equal(heap.hp, heap.maxHp);
  assert.ok(g.targetable(heap) && g.canHit(man, heap), 'but may be ordered to break it');
  heap.damage(heap.maxHp * 10, man);
  s.step(3);
  assert.ok(heap.dead);
  for (const i of r.shut) assert.equal(m.ground[i], Ground.Dirt);
  assert.ok(through(), 'open');
  // and the land relinks: one side of the Rimewall reaches the other through it
  assert.equal(m.landComp[a], m.landComp[b]);
  s.dispose();
});

test('a Bright Seam pays half again a load from the same vein, so it runs dry sooner', () => {
  const s = scenario({ map: 'winter' });
  const g = s.game;
  const seam = g.map.seams[0];
  const plain = g.map.mines.find((v) => !g.map.seams.some((x) => x.tx === v.tx && x.tz === v.tz) && v.gold < 70000)!;
  const works = [seam, plain].map((v) => {
    const w = s.building('mineworks', 0, v.tx, v.tz);
    w.gold = 1000;
    return w;
  });
  const paid = works.map((w) => drawGold(g, w, 5, 1));
  assert.equal(paid[1], 5);
  assert.equal(paid[0], 5 * SEAM.yield);
  assert.ok(works[0].gold < works[1].gold, 'the seam gives its gold up faster');
  // run both dry: the seam's works falls first, having paid the same in all
  const dry = [0, 0],
    total = [0, 0];
  for (let t = 1; t <= 1000 && dry.includes(0); t++)
    works.forEach((w, k) => {
      if (dry[k]) return;
      total[k] += drawGold(g, w, 5, 1);
      if (w.gold <= 0) dry[k] = t;
    });
  assert.ok(dry[0] > 0 && dry[0] < dry[1], `the seam ran dry first (${dry})`);
  assert.ok(Math.abs(total[0] - total[1]) < 5, `paid alike in all (${total})`);
  s.dispose();
});
