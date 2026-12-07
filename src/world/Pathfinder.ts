import { N, tc, toTile, type GameMap } from './GameMap';
import { dhypot } from '../core/dmath';

const SQRT2 = Math.SQRT2;
/** The eight steps from a tile, straight ones first (the flow field walks them too), and what each costs on open ground. */
export const DX = [1, -1, 0, 0, 1, 1, -1, -1];
export const DZ = [0, 0, 1, -1, 1, -1, 1, -1];
const COST = [1, 1, 1, 1, SQRT2, SQRT2, SQRT2, SQRT2];

export interface PathPoint {
  x: number;
  z: number;
}

/** Grid A* parameterised by a walkability function (open land, or land and woods). */
export class Pathfinder {
  /** Per tile, the cost of stepping onto it (1 open ground), 0 where it is shut: `free` and `stepCost` read once per map change. */
  private steps = new Float32Array(N * N);
  private stepsAt = -1;
  private g = new Float32Array(N * N);
  private f = new Float32Array(N * N);
  private parent = new Int32Array(N * N);
  private gen = new Uint32Array(N * N);
  private closed = new Uint32Array(N * N);
  private curGen = 1;
  private heap = new Int32Array(N * N * 8);
  private heapSize = 0;
  /**
   * The last `find` stopped at its node cap with the goal unfound: its path ends at the nearest tile it got to,
   * which is not where the way runs out (a long walk round a lake). False when the goal is truly out of reach.
   */
  gaveUp = false;

  /**
   * `stepCost`, if given, weighs entering a tile (1 = open ground): forest walkers pay more to
   * push through woods, so they take a wood when it saves real distance, not for every corner.
   */
  constructor(
    private map: GameMap,
    private free: (tx: number, tz: number) => boolean,
    private stepCost?: (i: number) => number,
  ) {}

  /**
   * The step costs for the ground as it is now. Searches read this rather than calling `free` per neighbour; it is
   * remade when `map.version` moves, which every change to what can be walked bumps.
   */
  grid(): Float32Array {
    const v = this.map.version;
    if (this.stepsAt !== v) {
      this.stepsAt = v;
      const s = this.steps,
        free = this.free,
        cost = this.stepCost;
      for (let z = 0, i = 0; z < N; z++) for (let x = 0; x < N; x++, i++) s[i] = free(x, z) ? (cost ? cost(i) : 1) : 0;
    }
    return this.steps;
  }

  blocked(tx: number, tz: number) {
    return tx < 0 || tz < 0 || tx >= N || tz >= N || this.grid()[tz * N + tx] === 0;
  }

  /** Is the open ground (tx,tz) stands on a pocket of fewer than `cap` tiles, shut in by buildings, woods or cliffs? */
  pocket(tx: number, tz: number, cap: number) {
    // (a search of its own generation: `closed` marks what it has seen, `parent` holds its queue)
    const gen = ++this.curGen,
      q = this.parent;
    let n = 0;
    this.closed[(q[n++] = tz * N + tx)] = gen;
    for (let i = 0; i < n; i++) {
      const x = q[i] % N,
        z = (q[i] / N) | 0;
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d],
          nz = z + DZ[d],
          k = nz * N + nx;
        if (this.blocked(nx, nz) || this.closed[k] === gen) continue;
        if (n >= cap) return false;
        this.closed[k] = gen;
        q[n++] = k;
      }
    }
    return true;
  }

  nearestOpen(tx: number, tz: number, maxR = 12, from?: { tx: number; tz: number }): [number, number] | null {
    if (!this.blocked(tx, tz)) return [tx, tz];
    for (let r = 1; r <= maxR; r++) {
      let best: [number, number] | null = null,
        bd = 1e9;
      // the ring's edge only, in row order
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx += dz === -r || dz === r ? 1 : 2 * r) {
          if (this.blocked(tx + dx, tz + dz)) continue;
          const d = from ? dhypot(tx + dx - from.tx, tz + dz - from.tz) * 0.01 + dx * dx + dz * dz : dx * dx + dz * dz;
          if (d < bd) {
            bd = d;
            best = [tx + dx, tz + dz];
          }
        }
      if (best) return best;
    }
    return null;
  }

  private push(i: number) {
    const h = this.heap,
      f = this.f;
    let k = this.heapSize++;
    h[k] = i;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (f[h[p]] <= f[h[k]]) break;
      const t = h[p];
      h[p] = h[k];
      h[k] = t;
      k = p;
    }
  }

  private pop(): number {
    const h = this.heap,
      f = this.f;
    const top = h[0];
    const last = h[--this.heapSize];
    if (this.heapSize > 0) {
      h[0] = last;
      let k = 0;
      for (;;) {
        const l = k * 2 + 1,
          r = l + 1;
        let m = k;
        if (l < this.heapSize && f[h[l]] < f[h[m]]) m = l;
        if (r < this.heapSize && f[h[r]] < f[h[m]]) m = r;
        if (m === k) break;
        const t = h[m];
        h[m] = h[k];
        h[k] = t;
        k = m;
      }
    }
    return top;
  }

  /**
   * Path between world positions. `goalTest` lets callers accept any tile
   * (e.g. adjacent to a tree or building). Returns world waypoints; if the goal
   * is unreachable, a path to the closest reachable tile.
   */
  find(sx: number, sz: number, gx: number, gz: number, opts: { goalTest?: (tx: number, tz: number) => boolean; maxNodes?: number } = {}): PathPoint[] {
    let stx = toTile(sx),
      stz = toTile(sz);
    let gtx = toTile(gx),
      gtz = toTile(gz);
    const test = opts.goalTest;
    this.gaveUp = false;
    if (!test) {
      const open = this.nearestOpen(gtx, gtz, 12, { tx: stx, tz: stz });
      if (!open) return [];
      [gtx, gtz] = open;
    }
    if (this.blocked(stx, stz)) {
      const s = this.nearestOpen(stx, stz, 3);
      if (s) [stx, stz] = s;
    }
    const start = stz * N + stx,
      goal = gtz * N + gtx;
    if (!test && start === goal) return [{ x: gx, z: gz }];
    if (test && test(stx, stz)) return [];

    const gen = ++this.curGen;
    const steps = this.grid(),
      G = this.g,
      F = this.f,
      parent = this.parent,
      stamp = this.gen,
      closed = this.closed;
    const hfn = (i: number) => {
      const dx = Math.abs((i % N) - gtx),
        dz = Math.abs(((i / N) | 0) - gtz);
      return dx + dz + (SQRT2 - 2) * Math.min(dx, dz);
    };
    this.heapSize = 0;
    G[start] = 0;
    F[start] = hfn(start);
    stamp[start] = gen;
    parent[start] = -1;
    this.push(start);
    let best = start,
      bestH = hfn(start),
      found = false;
    let expanded = 0;
    const maxNodes = opts.maxNodes ?? 9000;
    while (this.heapSize > 0 && expanded < maxNodes) {
      const cur = this.pop();
      if (closed[cur] === gen) continue;
      closed[cur] = gen;
      expanded++;
      const cx = cur % N,
        cz = (cur / N) | 0;
      if (test ? test(cx, cz) : cur === goal) {
        best = cur;
        found = true;
        break;
      }
      const h = F[cur] - G[cur];
      if (h < bestH) {
        bestH = h;
        best = cur;
      }
      for (let k = 0; k < 8; k++) {
        const nx = cx + DX[k],
          nz = cz + DZ[k];
        if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
        const ni = nz * N + nx;
        const sc = steps[ni];
        if (sc === 0) continue;
        if (k >= 4 && (steps[cz * N + nx] === 0 || steps[nz * N + cx] === 0)) continue;
        if (closed[ni] === gen) continue;
        const ng = G[cur] + COST[k] * sc;
        if (stamp[ni] === gen && ng >= G[ni]) continue;
        stamp[ni] = gen;
        G[ni] = ng;
        F[ni] = ng + hfn(ni) * 1.02;
        parent[ni] = cur;
        if (this.heapSize < this.heap.length - 1) this.push(ni);
      }
    }
    this.gaveUp = !found && expanded >= maxNodes && this.heapSize > 0;
    const tiles: number[] = [];
    for (let c = best; c !== -1; c = this.parent[c]) {
      tiles.push(c);
      if (c === start) break;
    }
    tiles.reverse();
    const out: PathPoint[] = [];
    let anchor = 0;
    for (let i = 1; i < tiles.length; i++) {
      if (!this.los(tiles[anchor], tiles[i])) {
        anchor = i - 1;
        out.push({ x: tc(tiles[anchor] % N), z: tc((tiles[anchor] / N) | 0) });
      }
    }
    if (found && !test && !this.blocked(toTile(gx), toTile(gz))) out.push({ x: gx, z: gz });
    else out.push({ x: tc(best % N), z: tc((best / N) | 0) });
    return out;
  }

  los(a: number, b: number): boolean {
    let x0 = a % N,
      z0 = (a / N) | 0;
    const x1 = b % N,
      z1 = (b / N) | 0;
    const dx = Math.abs(x1 - x0),
      dz = Math.abs(z1 - z0);
    const sx = x0 < x1 ? 1 : -1,
      sz = z0 < z1 ? 1 : -1;
    let err = dx - dz;
    let n = dx + dz;
    while (n-- > 0) {
      const e2 = 2 * err;
      if (e2 > -dz && e2 < dx) {
        if (this.blocked(x0 + sx, z0) || this.blocked(x0, z0 + sz)) return false;
        err -= dz;
        err += dx;
        x0 += sx;
        z0 += sz;
        n--;
      } else if (e2 > -dz) {
        err -= dz;
        x0 += sx;
      } else {
        err += dx;
        z0 += sz;
      }
      if (this.blocked(x0, z0)) return false;
    }
    return true;
  }
}
