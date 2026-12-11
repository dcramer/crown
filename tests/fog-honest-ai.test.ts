/**
 * The AI plays by what its side has seen, never by what stands in the fog (src/ai/Intel.ts). Two copies of one game
 * differ only in where thirty foe riders wait: far off in a corner, or beside the road the AI's push takes. There
 * the old fight-judging (every foe within 16 tiles of the column's middle, seen or not) turned the push home at
 * 73 s from an army none of its eyes had reached. Until an eye of the AI's side could see that army, the AI must
 * play both copies the same, to the step.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { Unit } from '../src/entities/Unit';
import { Building } from '../src/entities/Building';
import { N, TILE } from '../src/world/GameMap';

function play(hidden: 'corner' | 'beside') {
  const s = scenario({ sides: ['crown', 'horn'], ai: [null, 'normal'] });
  const g = s.game;
  const h0 = s.home(0),
    h1 = s.home(1);
  for (let i = 0; i < 16; i++) s.spawn(i % 3 ? 'melee' : 'ranged', 1, h1.x + (i % 4) * 2 - 4, h1.z + 12 + Math.floor(i / 4) * 2);
  // (the corner farthest from both halls, and the same number of units either way, so every id matches)
  const far = [
    { x: 8 * TILE, z: 8 * TILE },
    { x: (N - 8) * TILE, z: 8 * TILE },
    { x: 8 * TILE, z: (N - 8) * TILE },
    { x: (N - 8) * TILE, z: (N - 8) * TILE },
  ].sort((a, b) => Math.min(Math.hypot(b.x - h0.x, b.z - h0.z), Math.hypot(b.x - h1.x, b.z - h1.z)) - Math.min(Math.hypot(a.x - h0.x, a.z - h0.z), Math.hypot(a.x - h1.x, a.z - h1.z)))[0];
  // (halfway along the road, 13 tiles off it: the push's middle passes within 16 tiles, and no eye of its side reaches it)
  const dx = h0.x - h1.x,
    dz = h0.z - h1.z,
    d = Math.hypot(dx, dz);
  const beside = { x: h1.x + dx * 0.5 - (dz / d) * 13 * TILE, z: h1.z + dz * 0.5 + (dx / d) * 13 * TILE };
  const at = hidden === 'beside' ? beside : far;
  const army: Unit[] = [];
  for (let i = 0; i < 30; i++) {
    const p = s.land(at.x + (i % 6) * 2 - 5, at.z + Math.floor(i / 6) * 2 - 5);
    army.push(s.spawn('cavalry', 0, p.x, p.z));
  }
  return { s, g, army };
}

/** Could any eye of the AI's side see one of these? (The reach Intel's sweep looks by.) */
function seen(g: ReturnType<typeof play>['g'], army: Unit[]) {
  for (const e of g.entities) {
    if (e.dead || e.team !== 1 || (e instanceof Unit && e.hidden)) continue;
    const r = (e instanceof Building ? e.sight + e.size / 2 : (e as Unit).seeing) * TILE + 0.5 * TILE;
    for (const u of army) if (!u.dead && u.distTo(e.pos.x, e.pos.z) <= r) return true;
  }
  return false;
}

/** What the AI's side is doing: every unit's place and order. */
function look(g: ReturnType<typeof play>['g']) {
  return g.players[1].units
    .filter((u) => !u.dead)
    .map((u) => `${u.id}:${u.pos.x.toFixed(2)},${u.pos.z.toFixed(2)}:${u.order.type}`)
    .join(' ');
}

/** Play one copy until an eye of the AI's side could see the hidden army: what the AI did each second, and how long its soldiers walked within 16 tiles of it unseen. */
function run(hidden: 'corner' | 'beside') {
  const { s, g, army } = play(hidden);
  const out: string[] = [];
  let near = 0;
  // (eight minutes: the push first passes the riders about minute six, sooner or later as its base is laid out)
  for (let t = 0; t < 480; t++) {
    s.step(1);
    if (seen(g, army)) break;
    if (g.players[1].units.some((u) => !u.dead && !u.isWorker && army.some((x) => x.distTo(u.pos.x, u.pos.z) < 16 * TILE))) near++;
    out.push(look(g));
  }
  s.dispose();
  return { out, near };
}

test('the AI plays the same whatever stands where none of its eyes reach', () => {
  // (one copy after the other: entity ids come from one counter, so two games stepped side by side share it)
  const a = run('corner'),
    b = run('beside');
  // (the AI's soldiers came within the reach the old fight-judging read the fog at: the test means something)
  assert.ok(b.near >= 3, `the AI's push came within 16 tiles of the hidden army for ${b.near} s before seeing it`);
  const n = Math.min(a.out.length, b.out.length);
  const first = a.out.slice(0, n).findIndex((x, i) => x !== b.out[i]);
  assert.equal(first, -1, `the AI played differently at ${first + 1} s, before any eye of its side reached the hidden army (seen at ${b.out.length + 1} s)`);
});
