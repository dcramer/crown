import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, tc, toTile, TILE, N } from './scenario';
import { moveCmd } from '../src/core/Commands';
import { dhypot } from '../src/core/dmath';
import type { Unit } from '../src/entities/Unit';
import { FlowField } from '../src/world/FlowField';

const near = (u: Unit, x: number, z: number, r: number) => dhypot(u.pos.x - x, u.pos.z - z) <= r;

test('a soldier ordered across open ground gets there, at about its own pace', () => {
  const s = scenario();
  const h = s.home(0);
  const c = s.clearing(24, 6, h.x + 40, h.z);
  const a = s.spawn('melee', 0, tc(c.tx), tc(c.tz + 3));
  const to = { x: tc(c.tx + 22), z: tc(c.tz + 3) };
  s.order(0, [a], { type: 'move', ...to });
  const took = s.until(() => !a.moving && near(a, to.x, to.z, TILE), 60, 'arrival');
  const straight = (22 * TILE) / (a.def.speed * TILE);
  assert.ok(took < straight * 1.6, `took ${took.toFixed(1)} s for a ${straight.toFixed(1)} s walk`);
  assert.equal(a.moving, false);
  s.dispose();
});

test('a wall across the way: the path goes round it, never through', () => {
  const s = scenario({ map: 'waste' });
  const h = s.home(0);
  const c = s.clearing(24, 21, h.x + 40, h.z);
  // a wall down the middle of the clearing, open only at its far end
  const wx = c.tx + 12;
  const wall = new Set<number>();
  for (let tz = c.tz; tz < c.tz + 18; tz++) {
    s.building('wall', 0, wx, tz);
    wall.add(tz * N + wx);
  }
  const a = s.spawn('melee', 0, tc(c.tx + 4), tc(c.tz + 4));
  const to = { x: tc(c.tx + 20), z: tc(c.tz + 4) };
  s.order(0, [a], { type: 'move', ...to });
  let through = 0;
  s.until(() => {
    if (wall.has(toTile(a.pos.z) * N + toTile(a.pos.x))) through++;
    return near(a, to.x, to.z, TILE);
  }, 90, 'arrival round the wall');
  assert.equal(through, 0, 'stood on a wall tile');
  // the way round passes the wall's open end
  assert.ok(s.game.time > (16 * TILE) / (a.def.speed * TILE), 'too quick to have gone round');
  s.dispose();
});

test('a group move: everyone arrives, spread in a formation rather than piled on one spot', () => {
  const s = scenario({ map: 'waste' });
  const h = s.home(0);
  const c = s.clearing(30, 12, h.x + 40, h.z);
  const units = Array.from({ length: 9 }, (_, i) => s.spawn(i < 6 ? 'melee' : 'ranged', 0, tc(c.tx + 2 + (i % 3)), tc(c.tz + 4 + Math.floor(i / 3))));
  const to = { x: tc(c.tx + 24), z: tc(c.tz + 6) };
  s.issue(0, moveCmd(units, to.x, to.z, 'move'));
  s.until(() => units.every((u) => !u.moving && near(u, to.x, to.z, 8 * TILE)), 60, 'the group arriving');
  for (let i = 0; i < units.length; i++)
    for (let j = i + 1; j < units.length; j++) assert.ok(dhypot(units[i].pos.x - units[j].pos.x, units[i].pos.z - units[j].pos.z) > 0.5, 'two soldiers on one spot');
  // fighters take the front rank (nearer the destination's far side) and archers fall in behind
  const front = (u: Unit) => u.pos.x;
  const melee = units.filter((u) => u.key === 'melee'),
    ranged = units.filter((u) => u.key === 'ranged');
  assert.ok(Math.max(...ranged.map(front)) <= Math.max(...melee.map(front)), 'archers ahead of the line');
  s.dispose();
});

test('ordered into the sea: the unit walks to the shore and stops, it does not hang or throw', () => {
  const s = scenario();
  const m = s.game.map;
  let water = -1;
  for (let i = 0; i < N * N && water < 0; i++) if (!m.landFree(i % N, Math.floor(i / N)) && m.inBounds(i % N, Math.floor(i / N)) && m.ground[i] === 3) water = i;
  assert.ok(water >= 0, 'this map has water');
  const a = s.spawn('melee', 0, s.home(0).x + 20, s.home(0).z);
  s.order(0, [a], { type: 'move', x: tc(water % N), z: tc(Math.floor(water / N)) });
  s.step(90);
  assert.equal(m.landFree(toTile(a.pos.x), toTile(a.pos.z)) || m.isLandTile(toTile(a.pos.x), toTile(a.pos.z)), true, 'walked into the water');
  s.dispose();
});

test('stop clears the order and the path', () => {
  const s = scenario();
  const a = s.spawn('melee', 0, s.home(0).x + 20, s.home(0).z);
  s.order(0, [a], { type: 'move', x: a.pos.x + 40, z: a.pos.z });
  s.step(0.5);
  assert.equal(a.moving, true);
  s.issue(0, { k: 'stop', u: [a.id] });
  const at = a.pos.clone();
  s.step(1);
  assert.equal(a.order.type, 'idle');
  assert.ok(dhypot(a.pos.x - at.x, a.pos.z - at.z) < 1, 'kept walking');
  s.dispose();
});

/**
 * A soldier given an order of its own keeps the field of the group move before it. The Vale's ramp below the second
 * seat's plateau: a pocket of low ground (206,59) under the cliff, the plateau (222,45) up past the ramp at (213,62).
 * With `onPlateau`, two of the group stand up there, so the group's field covers the plateau but can't see it from its
 * goal: the last leg straight from the goal ran into the cliff for good. Without, the field (a corridor toward the
 * group) never reached the plateau: the way ended at the old goal, and the soldier stood there on its order.
 */
function keptField(onPlateau: boolean) {
  const s = scenario({ map: 'vale' });
  const m = s.game.map,
    pf = s.game.pathfinder('land');
  assert.ok(m.level[59 * N + 206] < m.level[45 * N + 222] && !pf.los(59 * N + 206, 45 * N + 222), 'the Vale moved: no cliff between the pocket and the plateau');
  const a = s.spawn('melee', 1, tc(204), tc(59));
  const rest = onPlateau ? [s.spawn('melee', 1, tc(222), tc(46)), s.spawn('melee', 1, tc(223), tc(46))] : [s.spawn('melee', 1, tc(203), tc(59)), s.spawn('melee', 1, tc(205), tc(59))];
  s.issue(1, moveCmd([a, ...rest], tc(206), tc(59), 'move'));
  s.step(0.5);
  assert.equal(a.flow?.reaches(222, 45), onPlateau, 'the group field should cover the plateau only when some of the group stand on it');
  const to = { x: tc(222), z: tc(45) };
  s.issue(1, moveCmd([a], to.x, to.z, 'move'));
  s.until(() => !a.moving && near(a, to.x, to.z, TILE), 40, 'arrival on the plateau');
  s.dispose();
}

test('a soldier still carrying a group field, sent up the cliff from below it, takes the ramp rather than walking into the face', () => keptField(true));
test('a soldier still carrying a group field that never reached where it is sent goes there, not to the old goal', () => keptField(false));

test('a way down a flow field never leaves a leg through a cliff: round the Vale ramps, every leg is in plain sight', () => {
  // a slot seen from where the walk stopped wasn't always seen from the corner before it (a soldier below the cliff
  // walked straight at a slot up on the plateau), nor from the field's goal (the last leg ran into the cliff face)
  const s = scenario({ map: 'vale' });
  const g = s.game,
    pf = g.pathfinder('land');
  for (const [gx, gz] of [[222, 48], [206, 59]]) {
    const f = new FlowField(pf, 'land', gx, gz, g.map.version, 0);
    for (let z = gz - 20; z <= gz + 20; z++)
      for (let x = gx - 20; x <= gx + 20; x++) {
        if (pf.blocked(x, z)) continue;
        for (const [ox, oz] of [[-2, 0], [0, 3], [4, -4]]) {
          const p = f.pathFrom(tc(x), tc(z), tc(gx + ox), tc(gz + oz));
          if (!p) continue;
          let a = z * N + x;
          for (const w of p) {
            const b = toTile(w.z) * N + toTile(w.x);
            assert.ok(pf.los(a, b), `from ${x},${z} to the slot ${gx + ox},${gz + oz}: a leg from ${a % N},${(a / N) | 0} to ${b % N},${(b / N) | 0} isn't in plain sight`);
            a = b;
          }
        }
      }
  }
  s.dispose();
});

/**
 * The march from one side of a map to the other, 70% of the way to the foe's hall, for `n` soldiers of mixed kinds.
 * Buildings go up and come down far off as they march (an opponent at work), so the map changes under the group's
 * field all the way: that once sent the group round the Winterfold's mere on a capped search that stopped at the shore.
 */
function crossing(map: 'winter' | 'vale', n: number) {
  const s = scenario({ map, sides: ['well', 'horn'], seed: 9 });
  const g = s.game;
  const h0 = s.home(0),
    h1 = s.home(1);
  const kinds = ['melee', 'ranged', 'cavalry', 'melee', 'siege'] as const;
  const units = Array.from({ length: n }, (_, i) => s.spawn(kinds[i % kinds.length], 0, h0.x + 12 + (i % 10) * 1.5, h0.z - 10 - Math.floor(i / 10) * 1.5));
  const to = s.land(h0.x + (h1.x - h0.x) * 0.7, h0.z + (h1.z - h0.z) * 0.7);
  if (n >= 3) s.issue(0, moveCmd(units, to.x, to.z, 'move'));
  else s.order(0, units, { type: 'move', ...to });
  const site = s.site(1, 'farm', h1.x - 20, h1.z);
  const v0 = g.map.version;
  let farm: ReturnType<typeof s.building> | null = null;
  s.until(() => {
    if (Math.round(g.time * 30) % (15 * 30) === 0) {
      if (farm) farm.damage(farm.hp + 1, null);
      else farm = s.building('farm', 1, site.tx, site.tz);
      if (farm?.dead) farm = null;
    }
    return units.every((u) => !u.moving);
  }, 600, 'the march ending');
  assert.ok(g.map.version - v0 >= 10, `the map changed ${g.map.version - v0} times on the way`);
  const short = units.filter((u) => dhypot(u.pos.x - to.x, u.pos.z - to.z) > 14 * TILE);
  assert.equal(short.length, 0, `${short.length} of ${n} stopped short: ${short.map((u) => `${u.key} at ${Math.round(dhypot(u.pos.x - to.x, u.pos.z - to.z))}`).join(', ')}`);
  s.dispose();
}

test('a big group sent across the Winterfold goes round the mere and arrives, though the map changes on the way', () => crossing('winter', 40));
test('a lone soldier sent across the Winterfold goes the whole way round the mere', () => crossing('winter', 1));
test('a big group sent across the Vale arrives', () => crossing('vale', 40));

/** Pairs of live land soldiers standing closer than `frac` of the spacing separation keeps (twice their radii). */
function stacked(units: Unit[], frac: number) {
  const us = units.filter((u) => !u.dead);
  let n = 0;
  for (let i = 0; i < us.length; i++)
    for (let j = i + 1; j < us.length; j++)
      if (dhypot(us[i].pos.x - us[j].pos.x, us[i].pos.z - us[j].pos.z) < frac * 2 * (us[i].radius + us[j].radius)) n++;
  return n;
}

test('a big fight keeps a body apart: soldiers sent one by one to one spot meet in a front, not a ball', () => {
  // two armies of 90 across the Vale's middle, where its ground narrows: each soldier ordered on its own, as many AI
  // orders are, so everyone wants the one spot
  const s = scenario({ seed: 5 });
  const h0 = s.home(0),
    h1 = s.home(1);
  const mx = (h0.x + h1.x) / 2,
    mz = (h0.z + h1.z) / 2;
  const L = dhypot(h1.x - h0.x, h1.z - h0.z);
  const ux = (h1.x - h0.x) / L,
    uz = (h1.z - h0.z) / L;
  const keys = ['melee', 'melee', 'melee', 'ranged', 'ranged', 'cavalry'] as const;
  const all: Unit[] = [];
  for (const team of [0, 1] as const)
    for (let i = 0; i < 90; i++) {
      const back = (team ? 1 : -1) * (14 + Math.floor(i / 18) * 2.2),
        side = ((i % 18) - 8.5) * 2.2;
      const p = s.land(mx + ux * back - uz * side, mz + uz * back + ux * side);
      all.push(s.spawn(keys[i % keys.length], team, p.x, p.z));
    }
  for (const u of all) s.order(u.team as 0 | 1, [u], { type: 'attackMove', x: mx, z: mz });
  let pairs = 0,
    samples = 0;
  s.step(5);
  for (let k = 0; k < 30; k++) {
    s.step(1);
    pairs += stacked(all, 0.6);
    samples++;
  }
  assert.ok(all.some((u) => u.dead), 'the two sides fought');
  assert.ok(pairs / samples < 3, `${(pairs / samples).toFixed(1)} pairs of soldiers stood inside one another at a time`);
  s.dispose();
});

test('soldiers left on one spot spread out to stand a body apart', () => {
  const s = scenario();
  const h = s.home(0);
  const c = s.clearing(12, 12, h.x + 40, h.z);
  const units = Array.from({ length: 20 }, () => s.spawn('melee', 0, tc(c.tx + 6), tc(c.tz + 6)));
  s.step(6);
  assert.equal(stacked(units, 0.8), 0, 'soldiers still stood inside one another');
  s.dispose();
});

/** Pairs standing closer than separation's spacing and a sliver (2(ra+rb) + 0.3): shoulder to shoulder, a blob on screen. */
function crowded(units: Unit[]) {
  let n = 0,
    pairs = 0;
  for (let i = 0; i < units.length; i++)
    for (let j = i + 1; j < units.length; j++) {
      pairs++;
      if (dhypot(units[i].pos.x - units[j].pos.x, units[i].pos.z - units[j].pos.z) < 2 * (units[i].radius + units[j].radius) + 0.3) n++;
    }
  return n / pairs;
}

test('a tribute wagon whose hall is built over on the side it is sent to goes round to an open side and pays', () => {
  // the wagon was sent to the middle of the hall's south edge; with that side built over, the search ended at the
  // nearest open ground beyond the farms, out of the hall's reach: it stood there unpaid and was sent again, for good
  const s = scenario({ map: 'waste' });
  const g = s.game;
  const c = s.clearing(14, 14, (N * TILE) / 2, (N * TILE) / 2);
  const tx = c.tx + 4,
    tz = c.tz + 4;
  const home = s.buildings(0, 'hall')[0];
  const hall = s.building('hall', 0, tx, tz);
  // farms four deep all round, but for a one-tile lane to the middle of the north edge
  for (let z = tz - 4; z < tz + 8; z += 2)
    for (let x = tx - 4; x < tx + 8; x += 2) {
      if (x >= tx && x < tx + 4 && z >= tz && z < tz + 4) continue;
      if (z < tz && x === tx + 2) continue;
      s.building('farm', 0, z < tz && x > tx + 2 ? x + 1 : x, z);
    }
  assert.ok(!g.map.landFree(tx + 2, tz + 4) && g.map.landFree(tx + 2, tz - 1), 'the south edge built over, the lane open');
  const p = s.player(0);
  const gold = p.gold;
  const w = s.spawn('wagon', 0, tc(tx + 2), tc(tz - 7));
  assert.ok(hall.distTo(w.pos.x, w.pos.z) < home.distTo(w.pos.x, w.pos.z), 'the new hall should be the nearer seat');
  s.until(() => w.dead, 60, 'the wagon paying out');
  assert.ok(p.gold > gold, 'paid');
  s.dispose();
});

test('a soldier trained beside a nook the town has closed off steps out on the open side and reaches its rally', () => {
  // a Gnash barracks' side toward the map's middle opened onto five tiles its own hall, farms and a second barracks
  // had shut in: every soldier it trained stepped out there, and 31 stood in it by forty minutes
  const s = scenario({ map: 'waste' });
  const g = s.game,
    m = g.map;
  const c = s.clearing(24, 12, (N * TILE) / 2, (N * TILE) / 2);
  const tx = c.tx + 6,
    tz = c.tz + 4;
  const b = s.building('barracks', 0, tx, tz);
  // the nook: the column along the barracks' east side, trees round it
  for (let z = tz - 1; z <= tz + 3; z++) m.trees[z * N + tx + 4] = 1;
  m.trees[(tz - 1) * N + tx + 3] = m.trees[(tz + 3) * N + tx + 3] = 1;
  m.version++;
  assert.ok(m.landFree(tx + 3, tz + 1) && g.landPath.pocket(tx + 3, tz + 1, 64), 'a three-tile nook on the side toward the rally');
  const r = s.tile(tx + 16, tz + 1);
  s.issue(0, { k: 'rally', b: b.id, x: r.x, z: r.z });
  const before = new Set(s.units(0));
  g.spawnTrained(b, 'melee');
  const u = s.units(0).find((x) => !before.has(x))!;
  s.until(() => near(u, r.x, r.z, 3 * TILE), 40, 'the soldier reaching its rally');
  s.dispose();
});

test('soldiers at rest stand loose enough to count: a rally and a group move settle with no two shoulder to shoulder', () => {
  // a barracks rallying sixteen footmen, one at a time, as a player trains them
  const s = scenario({ map: 'waste', seed: 3 });
  const h = s.home(0);
  const c = s.site(0, 'barracks', h.x - 16, h.z + 24);
  const b = s.building('barracks', 0, c.tx, c.tz);
  const r = s.land(b.cx + 14, b.cz + 6);
  s.issue(0, { k: 'rally', b: b.id, x: r.x, z: r.z });
  for (let i = 0; i < 16; i++) {
    s.game.spawnTrained(b, 'melee');
    s.step(2);
  }
  const foot = s.units(0, 'melee');
  s.until(() => foot.every((u) => !u.moving && u.speed === 0), 60, 'the rally settling');
  s.step(5);
  assert.ok(crowded(foot) < 0.03, `${(crowded(foot) * 100).toFixed(1)}% of footmen at the rally stood shoulder to shoulder`);
  // riders and catapults sent together to one spot
  const cl = s.clearing(40, 20, h.x + 40, h.z);
  const kinds = ['cavalry', 'siege', 'cavalry'] as const;
  const big = Array.from({ length: 12 }, (_, i) => s.spawn(kinds[i % 3], 0, tc(cl.tx + 2 + (i % 4) * 1.5), tc(cl.tz + 4 + Math.floor(i / 4) * 1.5)));
  s.issue(0, moveCmd(big, tc(cl.tx + 30), tc(cl.tz + 10), 'move'));
  s.until(() => big.every((u) => !u.moving && u.speed === 0), 90, 'the group settling');
  s.step(5);
  assert.ok(crowded(big) < 0.03, `${(crowded(big) * 100).toFixed(1)}% of the big group stood shoulder to shoulder`);
  s.dispose();
});

test('two columns crossing in a two-tile gap pass each other, rather than standing face to face', () => {
  // a wall across open ground, holed two tiles wide: forty go east through it as twelve come west
  const s = scenario({ sides: ['coin', 'horn'], map: 'waste' });
  const h = s.home(0);
  const c = s.clearing(40, 24, h.x + 40, h.z);
  const wx = c.tx + 20;
  for (let tz = c.tz; tz < c.tz + 24; tz++) if (tz !== c.tz + 11 && tz !== c.tz + 12) s.building('wall', 0, wx, tz);
  const keys = ['ribald', 'cavalry', 'ranged'] as const;
  const east = Array.from({ length: 40 }, (_, i) => s.spawn(keys[i % 3], 0, tc(c.tx + 1 + (i % 8) * 2), tc(c.tz + 2 + Math.floor(i / 8) * 2)));
  const west = Array.from({ length: 12 }, (_, i) => s.spawn(keys[i % 3], 0, tc(c.tx + 28 + (i % 4) * 2), tc(c.tz + 8 + Math.floor(i / 4) * 2)));
  s.issue(0, moveCmd(east, tc(c.tx + 38), tc(c.tz + 12), 'attackMove'));
  s.issue(0, moveCmd(west, tc(c.tx + 2), tc(c.tz + 12), 'attackMove'));
  const through = () => east.filter((u) => u.pos.x > tc(wx + 2)).length + west.filter((u) => u.pos.x < tc(wx - 2)).length;
  // alone, the forty take about half a minute; crossing, they stood jammed (or stopped in the gap) for minutes
  s.until(() => through() === 52, 60, `both columns through (${through()} of 52)`);
  s.dispose();
});
