import { createNoise2D } from 'simplex-noise';
import { mulberry32, smoothstep, clamp, lerp } from '../core/util';

export const N = 96;
export const TILE = 2;
export const WORLD = N * TILE;
export const VS = WORLD + 1;

export const enum Ground {
  Grass = 0,
  Dirt = 1,
  Shallow = 2,
  Water = 3,
  Rock = 4,
}

export const tc = (t: number) => t * TILE + TILE / 2;
export const toTile = (w: number) => Math.floor(w / TILE);
/** 180° rotational mirror of a footprint's top-left. */
export const mirror = (t: number, size: number) => N - t - size;

export interface MineSpot {
  tx: number;
  tz: number;
  gold: number;
}

/** Tile data for the 1v1 map: ground type, trees, heights, resource spots. */
export class GameMap {
  readonly ground = new Uint8Array(N * N);
  /** Trees per tile (0 = none, 1 = standing tree). */
  readonly trees = new Uint8Array(N * N);
  /** Building/obstacle occupancy counts. */
  readonly occupied = new Uint8Array(N * N);
  readonly heights = new Float32Array(VS * VS);
  readonly starts: { tx: number; tz: number }[] = [];
  readonly mines: MineSpot[] = [];
  readonly oil: { tx: number; tz: number }[] = [];
  minH = -3;
  /** Bumped whenever trees change (minimap redraws). */
  version = 0;
  maxH = 4;
  /** Land connectivity component per tile (ignoring trees/buildings), -1 for non-land. */
  readonly landComp = new Int16Array(N * N).fill(-1);
  /** Distance-to-water field (tiles) used for shading. */
  readonly shore = new Float32Array(N * N);

  constructor(seed = 7) {
    this.generate(seed);
  }

  idx(tx: number, tz: number) {
    return tz * N + tx;
  }
  inBounds(tx: number, tz: number) {
    return tx >= 0 && tz >= 0 && tx < N && tz < N;
  }
  groundAt(tx: number, tz: number): Ground {
    if (!this.inBounds(tx, tz)) return Ground.Rock;
    return this.ground[tz * N + tx] as Ground;
  }
  isLandTile(tx: number, tz: number) {
    const g = this.groundAt(tx, tz);
    return g === Ground.Grass || g === Ground.Dirt;
  }
  /** Ground units can stand here. */
  landFree(tx: number, tz: number) {
    if (!this.inBounds(tx, tz)) return false;
    const i = tz * N + tx;
    const g = this.ground[i];
    return (g === Ground.Grass || g === Ground.Dirt) && this.trees[i] === 0 && this.occupied[i] === 0;
  }
  /** Ships can sail here. */
  seaFree(tx: number, tz: number) {
    if (!this.inBounds(tx, tz)) return false;
    const i = tz * N + tx;
    const g = this.ground[i];
    return (g === Ground.Water || g === Ground.Shallow) && this.occupied[i] === 0;
  }
  hasTree(tx: number, tz: number) {
    return this.inBounds(tx, tz) && this.trees[tz * N + tx] === 1;
  }

  private generate(seed: number) {
    const rng = mulberry32(seed);
    const nA = createNoise2D(rng),
      nB = createNoise2D(rng),
      nC = createNoise2D(rng),
      nD = createNoise2D(rng);
    // symmetric noise (180° rotation)
    const sym = (n: (x: number, y: number) => number, x: number, z: number, f: number) => (n(x * f, z * f) + n((N - x) * f, (N - z) * f)) * 0.5;

    const cx = N / 2,
      cz = N / 2;
    const uMaj = [Math.SQRT1_2, Math.SQRT1_2]; // NW -> SE
    const uMin = [-Math.SQRT1_2, Math.SQRT1_2]; // NE -> SW
    const seaA = 31,
      seaB = 12.5;
    const seaField = (x: number, z: number) => {
      const dx = x - cx,
        dz = z - cz;
      const a = dx * uMaj[0] + dz * uMaj[1];
      const b = dx * uMin[0] + dz * uMin[1];
      const wob = sym(nA, x, z, 0.09) * 0.16 + sym(nB, x, z, 0.21) * 0.07;
      return Math.sqrt((a / seaA) ** 2 + (b / seaB) ** 2) - 1 + wob; // <0 inside
    };
    const islandC = { x: cx, z: cz };
    const islandField = (x: number, z: number) => Math.hypot(x - islandC.x, z - islandC.z) / 5.2 - 1 + sym(nC, x, z, 0.3) * 0.15;

    // starting halls (top-left tile), mirrored
    const s0 = { tx: 13, tz: 77 };
    this.starts.push(s0, { tx: mirror(s0.tx, 4), tz: mirror(s0.tz, 4) });
    // expansion mines get a wide clearing for a hall; the main sits snug against the start
    const clearR = new Map<string, number>();
    const addMine = (tx: number, tz: number, gold: number, both = true, clear = 9) => {
      this.mines.push({ tx, tz, gold });
      clearR.set(`${tx},${tz}`, clear);
      if (both) {
        this.mines.push({ tx: mirror(tx, 3), tz: mirror(tz, 3), gold });
        clearR.set(`${mirror(tx, 3)},${mirror(tz, 3)}`, clear);
      }
    };
    addMine(16, 68, 70000, true, 4.2); // main
    addMine(36, 85, 40000); // natural expansion, a short walk east of the main
    addMine(9, 18, 50000); // NW corner expansion (mirrors to SE)
    addMine(46, 46, 50000, false); // island
    const addOil = (tx: number, tz: number) => {
      this.oil.push({ tx, tz }, { tx: mirror(tx, 3), tz: mirror(tz, 3) });
    };
    addOil(34, 50);
    addOil(52, 64);

    // ground types
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        const px = x + 0.5,
          pz = z + 0.5;
        const sea = seaField(px, pz);
        const isl = islandField(px, pz);
        let g: Ground = Ground.Grass;
        if (sea < 0 && isl > 0) g = sea > -0.12 || isl < 0.25 ? Ground.Shallow : Ground.Water;
        else if (sym(nD, px, pz, 0.11) > 0.66) g = Ground.Dirt;
        this.ground[z * N + x] = g;
      }
    // keep a shallow ring between land and deep water
    const copy = this.ground.slice();
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        if (copy[z * N + x] !== Ground.Water) continue;
        for (let dz = -1; dz <= 1; dz++)
          for (let dx = -1; dx <= 1; dx++) {
            const g = this.inBounds(x + dx, z + dz) ? copy[(z + dz) * N + x + dx] : Ground.Water;
            if (g === Ground.Grass || g === Ground.Dirt) this.ground[z * N + x] = Ground.Shallow;
          }
      }
    // oil patches must be deep water
    for (const o of this.oil)
      for (let dz = -1; dz <= 3; dz++)
        for (let dx = -1; dx <= 3; dx++) if (this.inBounds(o.tx + dx, o.tz + dz)) this.ground[(o.tz + dz) * N + o.tx + dx] = Ground.Water;

    // Rock outcrops
    const rockSpots = [
      [30, 86, 2.3],
      [4, 50, 2.6],
      [26, 8, 2.2],
      [40, 30, 1.8],
    ];
    for (const [rx, rz, r] of rockSpots)
      for (const [qx, qz] of [
        [rx, rz],
        [N - 1 - rx, N - 1 - rz],
      ])
        for (let z = Math.floor(qz - r - 1); z <= qz + r + 1; z++)
          for (let x = Math.floor(qx - r - 1); x <= qx + r + 1; x++) {
            if (!this.inBounds(x, z) || !this.isLandTile(x, z)) continue;
            if (Math.hypot(x - qx, z - qz) + nC(x * 0.5, z * 0.5) * 0.6 < r) this.ground[z * N + x] = Ground.Rock;
          }

    // Forests: noise, dense near edges, clear around bases, mines and paths.
    const keepClear: { x: number; z: number; r: number }[] = [];
    for (const s of this.starts) keepClear.push({ x: s.tx + 2, z: s.tz + 2, r: 10.5 });
    for (const m of this.mines) keepClear.push({ x: m.tx + 1.5, z: m.tz + 1.5, r: clearR.get(`${m.tx},${m.tz}`) ?? 9 });
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        if (!this.isLandTile(x, z)) continue;
        const edge = Math.min(x, z, N - 1 - x, N - 1 - z);
        let d = sym(nB, x, z, 0.075) * 0.7 + sym(nA, x + 30, z, 0.19) * 0.3;
        d += smoothstep(7, 0, edge) * 0.9;
        // shore is mostly open
        const sea = seaField(x + 0.5, z + 0.5);
        if (sea < 0.12) d -= 0.6;
        let clear = false;
        for (const k of keepClear) if (Math.hypot(x + 0.5 - k.x, z + 0.5 - k.z) < k.r) clear = true;
        if (!clear && d > 0.04) this.trees[z * N + x] = 1;
      }
    // guaranteed woodlines behind each base
    for (const s of [this.starts[0]]) {
      for (let z = 0; z < N; z++)
        for (let x = 0; x < N; x++) {
          const d = Math.hypot(x - (s.tx - 4), z - (s.tz + 8));
          if (d < 9 && d > 0 && Math.hypot(x - (s.tx + 2), z - (s.tz + 2)) > 9 && this.isLandTile(x, z)) {
            this.trees[z * N + x] = 1;
            this.trees[(N - 1 - z) * N + (N - 1 - x)] = 1;
          }
        }
    }
    // carve winding roads around both ends of the sea
    const roads = [
      [
        [s0.tx + 2, s0.tz + 2],
        [14, 50],
        [12, 26],
        [26, 12],
        [50, 14],
        [mirror(s0.tx, 4) + 2, mirror(s0.tz, 4) + 2],
      ],
    ];
    const carve = (pts: number[][], r: number) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i],
          [bx, bz] = pts[i + 1];
        const steps = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          const x = lerp(ax, bx, t) + nC(t * 3 + i, 0) * 2,
            z = lerp(az, bz, t) + nC(0, t * 3 + i) * 2;
          for (let dz = -r; dz <= r; dz++)
            for (let dx = -r; dx <= r; dx++) {
              if (dx * dx + dz * dz > r * r + 0.5) continue;
              for (const [qx, qz] of [
                [Math.round(x + dx), Math.round(z + dz)],
                [N - 1 - Math.round(x + dx), N - 1 - Math.round(z + dz)],
              ]) {
                if (!this.inBounds(qx, qz)) continue;
                this.trees[qz * N + qx] = 0;
                if (this.ground[qz * N + qx] === Ground.Rock) this.ground[qz * N + qx] = Ground.Dirt;
                if (this.ground[qz * N + qx] === Ground.Grass && Math.abs(dx) + Math.abs(dz) <= 1) this.ground[qz * N + qx] = Ground.Dirt;
              }
            }
        }
      }
    };
    for (const r of roads) carve(r, 2);
    // no trees on non-land
    for (let i = 0; i < N * N; i++) if (this.ground[i] !== Ground.Grass && this.ground[i] !== Ground.Dirt) this.trees[i] = 0;
    // map border is rock/trees: keep 1-tile border impassable
    for (let i = 0; i < N; i++)
      for (const [x, z] of [
        [i, 0],
        [i, N - 1],
        [0, i],
        [N - 1, i],
      ])
        if (this.isLandTile(x, z)) this.trees[z * N + x] = 1;

    this.computeShore();
    this.computeHeights(nA, nB, nC);
    this.computeComponents();
  }

  private computeComponents() {
    let id = 0;
    for (let i = 0; i < N * N; i++) {
      if (this.landComp[i] >= 0 || !this.isLandTile(i % N, (i / N) | 0)) continue;
      const q = [i];
      this.landComp[i] = id;
      while (q.length) {
        const j = q.pop()!;
        const x = j % N,
          z = (j / N) | 0;
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = x + dx,
            nz = z + dz;
          if (!this.isLandTile(nx, nz)) continue;
          const k = nz * N + nx;
          if (this.landComp[k] >= 0) continue;
          this.landComp[k] = id;
          q.push(k);
        }
      }
      id++;
    }
  }

  /** Can a land unit at (tx,tz) walk next to a footprint (ignoring trees)? */
  landReachable(tx: number, tz: number, fx: number, fz: number, size: number) {
    let c = this.inBounds(tx, tz) ? this.landComp[tz * N + tx] : -1;
    if (c < 0)
      for (let dz = -1; dz <= 1 && c < 0; dz++) for (let dx = -1; dx <= 1 && c < 0; dx++) if (this.inBounds(tx + dx, tz + dz)) c = this.landComp[(tz + dz) * N + tx + dx];
    if (c < 0) return false;
    for (let z = fz - 1; z <= fz + size; z++)
      for (let x = fx - 1; x <= fx + size; x++) if (this.inBounds(x, z) && this.landComp[z * N + x] === c) return true;
    return false;
  }

  private computeShore() {
    // BFS distance (in tiles) from any water/shallow tile
    const q: number[] = [];
    this.shore.fill(99);
    for (let i = 0; i < N * N; i++) {
      const g = this.ground[i];
      if (g === Ground.Water || g === Ground.Shallow) {
        this.shore[i] = 0;
        q.push(i);
      }
    }
    let h = 0;
    while (h < q.length) {
      const i = q[h++];
      const x = i % N,
        z = (i / N) | 0;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx,
          nz = z + dz;
        if (!this.inBounds(nx, nz)) continue;
        const j = nz * N + nx;
        if (this.shore[j] > this.shore[i] + 1) {
          this.shore[j] = this.shore[i] + 1;
          q.push(j);
        }
      }
    }
  }

  private computeHeights(nA: (x: number, y: number) => number, nB: (x: number, y: number) => number, nC: (x: number, y: number) => number) {
    // per-tile target height, then smooth onto the vertex grid
    const th = new Float32Array(N * N);
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        const i = z * N + x;
        const g = this.ground[i];
        let h = 0.55 + nA(x * 0.07, z * 0.07) * 0.25 + nB(x * 0.2, z * 0.2) * 0.08;
        if (g === Ground.Shallow) h = -0.55;
        else if (g === Ground.Water) h = -1.6 - smoothstep(1, 5, this.deepness(x, z)) * 1.4;
        else if (g === Ground.Rock) h = 1.9 + nC(x * 0.6, z * 0.6) * 0.7;
        else h -= smoothstep(3, 1, this.shore[i]) * 0.3;
        th[i] = h;
      }
    let mn = 1e9,
      mx = -1e9;
    for (let vz = 0; vz < VS; vz++)
      for (let vx = 0; vx < VS; vx++) {
        // sample tiles around this vertex with a small gaussian-ish kernel
        const fx = vx / TILE - 0.5,
          fz = vz / TILE - 0.5;
        let s = 0,
          w = 0;
        for (let dz = -1; dz <= 2; dz++)
          for (let dx = -1; dx <= 2; dx++) {
            const tx = clamp(Math.floor(fx) + dx, 0, N - 1),
              tz = clamp(Math.floor(fz) + dz, 0, N - 1);
            const d = Math.hypot(tx - fx, tz - fz);
            const k = Math.max(0, 1.6 - d);
            s += th[tz * N + tx] * k;
            w += k;
          }
        let h = s / w;
        h += nC(vx * 0.35, vz * 0.35) * 0.04;
        this.heights[vz * VS + vx] = h;
        mn = Math.min(mn, h);
        mx = Math.max(mx, h);
      }
    this.minH = mn;
    this.maxH = mx;
  }

  private deepness(x: number, z: number) {
    // distance to nearest non-water tile (approx, small radius)
    for (let r = 1; r < 6; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          if (this.groundAt(x + dx, z + dz) !== Ground.Water) return r;
        }
    return 6;
  }

  heightAt(x: number, z: number): number {
    // the pixel map is flat: height only lifts fliers
    return 0 * (x + z);
    x = clamp(x, 0, WORLD - 0.001);
    z = clamp(z, 0, WORLD - 0.001);
    const x0 = Math.floor(x),
      z0 = Math.floor(z);
    const fx = x - x0,
      fz = z - z0;
    const H = this.heights;
    const i = z0 * VS + x0;
    const a = H[i],
      b = H[i + 1],
      c = H[i + VS],
      d = H[i + VS + 1];
    if (fx + fz <= 1) return a + (b - a) * fx + (c - a) * fz;
    return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }

  /** Is this footprint adjacent to deep water (for shipyards)? */
  touchesWater(tx: number, tz: number, size: number) {
    for (let z = tz - 1; z <= tz + size; z++)
      for (let x = tx - 1; x <= tx + size; x++) {
        if (x >= tx && x < tx + size && z >= tz && z < tz + size) continue;
        const g = this.groundAt(x, z);
        if (g === Ground.Water || g === Ground.Shallow) return true;
      }
    return false;
  }
}
