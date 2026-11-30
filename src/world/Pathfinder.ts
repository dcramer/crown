import { MAP_TILES, tileCenter, toTile } from './constants';
import type { Terrain } from './Terrain';

const N = MAP_TILES;
const SQRT2 = Math.SQRT2;
const DIRS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, 1, SQRT2],
  [-1, -1, SQRT2],
] as const;

export interface PathPoint {
  x: number;
  z: number;
}

/** Grid A* over terrain + building occupancy. */
export class Pathfinder {
  /** Building occupancy (count of buildings on tile). */
  readonly occupied = new Uint8Array(N * N);
  private g = new Float32Array(N * N);
  private f = new Float32Array(N * N);
  private parent = new Int32Array(N * N);
  private gen = new Uint32Array(N * N);
  private closed = new Uint32Array(N * N);
  private curGen = 1;
  private heap = new Int32Array(N * N * 2);
  private heapSize = 0;

  constructor(private terrain: Terrain) {}

  blocked(tx: number, tz: number): boolean {
    if (tx < 0 || tz < 0 || tx >= N || tz >= N) return true;
    const i = tz * N + tx;
    return this.terrain.blocked[i] === 1 || this.occupied[i] > 0;
  }

  blockedWorld(x: number, z: number) {
    return this.blocked(toTile(x), toTile(z));
  }

  /** Nearest walkable tile to (tx, tz), spiral search. */
  nearestOpen(tx: number, tz: number, maxR = 20): [number, number] | null {
    if (!this.blocked(tx, tz)) return [tx, tz];
    for (let r = 1; r <= maxR; r++) {
      let best: [number, number] | null = null,
        bd = 1e9;
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          if (this.blocked(tx + dx, tz + dz)) continue;
          const d = dx * dx + dz * dz;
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
   * Find a path between world positions. If the goal is unreachable, returns a
   * path to the closest reachable tile. Returns smoothed world waypoints.
   */
  find(sx: number, sz: number, gx: number, gz: number, maxNodes = 24000): PathPoint[] {
    let stx = toTile(sx),
      stz = toTile(sz);
    const open = this.nearestOpen(toTile(gx), toTile(gz));
    if (!open) return [];
    const [gtx, gtz] = open;
    if (this.blocked(stx, stz)) {
      const s = this.nearestOpen(stx, stz, 4);
      if (s) [stx, stz] = s;
    }
    const start = stz * N + stx,
      goal = gtz * N + gtx;
    if (start === goal) return [{ x: gx, z: gz }];

    const gen = ++this.curGen;
    const hfn = (i: number) => {
      const dx = Math.abs((i % N) - gtx),
        dz = Math.abs(((i / N) | 0) - gtz);
      return dx + dz + (SQRT2 - 2) * Math.min(dx, dz);
    };
    this.heapSize = 0;
    this.g[start] = 0;
    this.f[start] = hfn(start);
    this.gen[start] = gen;
    this.parent[start] = -1;
    this.push(start);
    let best = start,
      bestH = hfn(start);
    let expanded = 0;
    while (this.heapSize > 0 && expanded < maxNodes) {
      const cur = this.pop();
      if (this.closed[cur] === gen) continue;
      this.closed[cur] = gen;
      expanded++;
      if (cur === goal) {
        best = cur;
        break;
      }
      const h = this.f[cur] - this.g[cur];
      if (h < bestH) {
        bestH = h;
        best = cur;
      }
      const cx = cur % N,
        cz = (cur / N) | 0;
      for (const [dx, dz, cost] of DIRS) {
        const nx = cx + dx,
          nz = cz + dz;
        if (this.blocked(nx, nz)) continue;
        if (dx !== 0 && dz !== 0 && (this.blocked(cx + dx, cz) || this.blocked(cx, cz + dz))) continue;
        const ni = nz * N + nx;
        if (this.closed[ni] === gen) continue;
        const ng = this.g[cur] + cost;
        if (this.gen[ni] === gen && ng >= this.g[ni]) continue;
        this.gen[ni] = gen;
        this.g[ni] = ng;
        this.f[ni] = ng + hfn(ni) * 1.05;
        this.parent[ni] = cur;
        this.push(ni);
      }
    }

    const tiles: number[] = [];
    for (let c = best; c !== -1; c = this.parent[c]) {
      tiles.push(c);
      if (c === start) break;
    }
    tiles.reverse();
    // String-pull smoothing via line-of-sight checks.
    const out: PathPoint[] = [];
    let anchor = 0;
    for (let i = 1; i < tiles.length; i++) {
      if (!this.los(tiles[anchor], tiles[i])) {
        anchor = i - 1;
        out.push({ x: tileCenter(tiles[anchor] % N), z: tileCenter((tiles[anchor] / N) | 0) });
      }
    }
    if (best === goal) out.push({ x: gx, z: gz });
    else out.push({ x: tileCenter(best % N), z: tileCenter((best / N) | 0) });
    if (best === goal && this.blockedWorld(gx, gz)) {
      out[out.length - 1] = { x: tileCenter(gtx), z: tileCenter(gtz) };
    }
    return out;
  }

  /** Thick line-of-sight between tiles (supercover walk). */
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
        // diagonal step: require both orthogonal neighbours clear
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

  /** Straight-line walkability between world points. */
  losWorld(ax: number, az: number, bx: number, bz: number) {
    return this.los(toTile(az) * N + toTile(ax), toTile(bz) * N + toTile(bx));
  }
}
