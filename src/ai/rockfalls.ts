/**
 * Is a Rockfall worth breaking (docs/MAP-HOMAGES.md §6, "The AI")? Only when the walk to the foe through its slot is
 * clearly shorter than through the gates: a push sets out at the heap first, breaks it, and goes on by the short way.
 * Worked out once a side (the land changes only when a heap falls), by a walk search like mapcheck's `foeTimeOpen`.
 */
import type { Game } from '../core/Game';
import { Building } from '../entities/Building';
import type { Team } from '../core/defs';
import { N } from '../world/GameMap';

/** A heap is worth breaking when it cuts at least this share off the walk to the foe (the Winterfold's cuts 6.6%). */
export const ROCKS_WORTH = 0.05;

const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DZ = [0, 0, 1, -1, 1, -1, 1, -1];
const STEP = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];

/** The walk (weighed by ground speed, as mapcheck's) from one tile to another, with `open` tiles walkable too. */
function walk(g: Game, from: number, to: number, open: Set<number>): number {
  const m = g.map;
  const dist = new Float64Array(N * N).fill(Infinity);
  const heap: number[] = [];
  const less = (a: number, b: number) => dist[heap[a]] < dist[heap[b]] || (dist[heap[a]] === dist[heap[b]] && heap[a] < heap[b]);
  const swap = (a: number, b: number) => ([heap[a], heap[b]] = [heap[b], heap[a]]);
  const push = (i: number) => {
    heap.push(i);
    for (let k = heap.length - 1; k > 0; ) {
      const p = (k - 1) >> 1;
      if (!less(k, p)) break;
      swap(k, p);
      k = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let k = 0; ; ) {
        const l = 2 * k + 1,
          r = l + 1;
        let s = k;
        if (l < heap.length && less(l, s)) s = l;
        if (r < heap.length && less(r, s)) s = r;
        if (s === k) break;
        swap(k, s);
        k = s;
      }
    }
    return top;
  };
  const free = (x: number, z: number) => m.isLandTile(x, z) || (m.inBounds(x, z) && open.has(z * N + x));
  dist[from] = 0;
  push(from);
  while (heap.length) {
    const i = pop();
    if (i === to) return dist[i];
    const x = i % N,
      z = (i / N) | 0;
    for (let d = 0; d < 8; d++) {
      const nx = x + DX[d],
        nz = z + DZ[d];
      if (!free(nx, nz)) continue;
      // (no cutting a corner of rock)
      if (d >= 4 && (!free(x + DX[d], z) || !free(x, z + DZ[d]))) continue;
      const j = nz * N + nx;
      const nd = dist[i] + STEP[d] / m.speedAt(nx, nz);
      if (nd < dist[j]) {
        dist[j] = nd;
        push(j);
      }
    }
  }
  return Infinity;
}

const worth = new WeakMap<Game, { heaps: Building[]; gains: Map<Team, { b: Building; gain: number }[]> }>();

/** The standing heap that most shortens this side's walk to the foe's start, if any cuts it by `ROCKS_WORTH`. */
export function rocksToBreak(g: Game, team: Team, hall: Building, foe: Team): Building | null {
  const m = g.map;
  if (!m.rocks.length) return null;
  let known = worth.get(g);
  if (!known) worth.set(g, (known = { heaps: g.entities.filter((e): e is Building => e instanceof Building && e.key === 'rocks'), gains: new Map() }));
  let gains = known.gains.get(team);
  if (!gains) {
    const s = m.starts[foe];
    const from = (hall.tz + (hall.size >> 1)) * N + hall.tx + (hall.size >> 1),
      to = (s.tz + 2) * N + s.tx + 2;
    const shut = walk(g, from, to, new Set());
    gains = known.heaps.map((b) => {
      const open = new Set(m.rocks.find((r) => r.tx === b.tx && r.tz === b.tz)?.shut ?? []);
      for (let z = b.tz; z < b.tz + b.size; z++) for (let x = b.tx; x < b.tx + b.size; x++) open.add(z * N + x);
      return { b, gain: Number.isFinite(shut) ? (shut - walk(g, from, to, open)) / shut : 0 };
    });
    known.gains.set(team, gains);
  }
  let best: Building | null = null,
    bg = ROCKS_WORTH;
  for (const r of gains)
    if (!r.b.dead && r.gain >= bg) {
      best = r.b;
      bg = r.gain;
    }
  return best;
}
