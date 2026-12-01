import { N, tc, toTile } from './GameMap';
import type { PathPoint, Pathfinder } from './Pathfinder';

const SQRT2 = Math.SQRT2;
const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DZ = [0, 0, 1, -1, 1, -1, 1, -1];
const COST = [1, 1, 1, 1, SQRT2, SQRT2, SQRT2, SQRT2];

/**
 * Distance-to-goal over the whole grid (Dijkstra from one goal tile). An army ordered to one
 * place shares a single field: each soldier walks downhill from wherever it stands, so a
 * hundred-unit order costs one search instead of a hundred.
 */
export class FlowField {
  readonly dist = new Float32Array(N * N).fill(Infinity);
  readonly goal: number;
  readonly made: number;

  constructor(
    private pf: Pathfinder,
    gtx: number,
    gtz: number,
    readonly version: number,
    now: number,
  ) {
    this.goal = gtz * N + gtx;
    this.made = now;
    const dist = this.dist;
    // binary heap of tile indices keyed by dist
    const heap = new Int32Array(N * N * 4);
    let size = 0;
    const push = (i: number) => {
      let k = size++;
      heap[k] = i;
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (dist[heap[p]] <= dist[heap[k]]) break;
        const t = heap[p];
        heap[p] = heap[k];
        heap[k] = t;
        k = p;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap[--size];
      if (size > 0) {
        heap[0] = last;
        let k = 0;
        for (;;) {
          const l = k * 2 + 1,
            r = l + 1;
          let m = k;
          if (l < size && dist[heap[l]] < dist[heap[m]]) m = l;
          if (r < size && dist[heap[r]] < dist[heap[m]]) m = r;
          if (m === k) break;
          const t = heap[m];
          heap[m] = heap[k];
          heap[k] = t;
          k = m;
        }
      }
      return top;
    };
    const done = new Uint8Array(N * N);
    dist[this.goal] = 0;
    push(this.goal);
    while (size > 0) {
      const cur = pop();
      if (done[cur]) continue;
      done[cur] = 1;
      const cx = cur % N,
        cz = (cur / N) | 0;
      const d0 = dist[cur];
      for (let k = 0; k < 8; k++) {
        const nx = cx + DX[k],
          nz = cz + DZ[k];
        if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
        if (pf.blocked(nx, nz)) continue;
        // no corner cutting, matching the A* pathfinder
        if (k >= 4 && (pf.blocked(cx + DX[k], cz) || pf.blocked(cx, cz + DZ[k]))) continue;
        const ni = nz * N + nx;
        const nd = d0 + (pf.stepCost ? COST[k] * pf.stepCost(ni) : COST[k]);
        if (nd < dist[ni]) {
          dist[ni] = nd;
          if (size < heap.length) push(ni);
        }
      }
    }
  }

  reaches(tx: number, tz: number) {
    return tx >= 0 && tz >= 0 && tx < N && tz < N && this.dist[tz * N + tx] < Infinity;
  }

  /**
   * Waypoints from (sx,sz) toward (gx,gz), which should lie near the field's goal (a soldier's
   * slot in the formation). Walks downhill until the slot is in plain sight, then heads straight
   * for it; corners are smoothed by line of sight. Null when the start can't reach the goal.
   */
  pathFrom(sx: number, sz: number, gx: number, gz: number): PathPoint[] | null {
    const pf = this.pf;
    let tx = toTile(sx),
      tz = toTile(sz);
    if (!this.reaches(tx, tz)) {
      const o = pf.nearestOpen(tx, tz, 3);
      if (!o || !this.reaches(o[0], o[1])) return null;
      [tx, tz] = o;
    }
    const gTile = toTile(gz) * N + toTile(gx);
    const slotOpen = !pf.blocked(toTile(gx), toTile(gz));
    const tiles: number[] = [tz * N + tx];
    let cur = tiles[0];
    for (let steps = 0; steps < N * 4; steps++) {
      if (cur === this.goal || (slotOpen && (cur === gTile || (steps % 3 === 0 && pf.los(cur, gTile))))) break;
      const cx = cur % N,
        cz = (cur / N) | 0;
      let best = -1,
        bd = this.dist[cur];
      for (let k = 0; k < 8; k++) {
        const nx = cx + DX[k],
          nz = cz + DZ[k];
        if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
        const ni = nz * N + nx;
        if (this.dist[ni] < bd) {
          if (k >= 4 && (pf.blocked(cx + DX[k], cz) || pf.blocked(cx, cz + DZ[k]))) continue;
          bd = this.dist[ni];
          best = ni;
        }
      }
      if (best < 0) break;
      cur = best;
      tiles.push(cur);
    }
    const out: PathPoint[] = [];
    let anchor = 0;
    for (let i = 1; i < tiles.length; i++) {
      if (!pf.los(tiles[anchor], tiles[i])) {
        anchor = i - 1;
        out.push({ x: tc(tiles[anchor] % N), z: tc((tiles[anchor] / N) | 0) });
      }
    }
    if (slotOpen) out.push({ x: gx, z: gz });
    else out.push({ x: tc(cur % N), z: tc((cur / N) | 0) });
    return out;
  }
}
