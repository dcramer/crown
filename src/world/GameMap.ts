import { createNoise2D } from 'simplex-noise';
import { mulberry32, smoothstep, clamp } from '../core/util';
import { mapFor, type MapId, type Theme } from './maps';
import type { ShiftKind } from '../core/Shifts';
import { dhypot } from '../core/dmath';

export const N = 256;
export const TILE = 2;
export const WORLD = N * TILE;
export const VS = WORLD + 1;

export const enum Ground {
  Grass = 0,
  Dirt = 1,
  Shallow = 2,
  Water = 3,
  Rock = 4,
  /** The drop at the edge of high ground: impassable, drawn as a rock face. */
  Cliff = 5,
  /** Shallow river crossing: walkable, slow. */
  Ford = 6,
  Bridge = 7,
  /** Boggy lowland: walkable, slow, no building. */
  Marsh = 8,
  /** A frozen mere (src/core/Shifts.ts): walkable, no building; water again by day. */
  Ice = 9,
}

/** Walking speed on each ground (roads add their own bonus). */
export const GROUND_SPEED: Record<number, number> = { [Ground.Ford]: 0.6, [Ground.Marsh]: 0.65 };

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
/** The terrain's seed: the Vale's and the Ring's ground are tuned to it. Layouts vary; the land doesn't. */
export const TERRAIN_SEED = 7;

/**
 * A match's map without the rest of the game (no renderer, no units): for previews such as the menu's. `layout`
 * is the match's (its seed, unless chosen apart); every machine and every preview of it draws the same map.
 * Read `starts`, `mines` (with `gold`), `leys`, `villages`, `lairs`, and `ground`/`trees` for the land.
 */
export function mapLayout(layout: number, sides = 2, id?: MapId): GameMap {
  return new GameMap(TERRAIN_SEED, sides, layout, id);
}

export class GameMap {
  readonly ground = new Uint8Array(N * N);
  /** Trees per tile (0 = none, 1 = standing tree). */
  readonly trees = new Uint8Array(N * N);
  /** Building/obstacle occupancy counts. */
  readonly occupied = new Uint8Array(N * N);
  /** Tiles under a wall section (the Colossus walks through them; see Game.heavyPath). */
  readonly walls = new Uint8Array(N * N);
  readonly heights = new Float32Array(VS * VS);
  /** Terrain level per tile: 0 lowland, 1 high ground (cliffs ring it, ramps climb it). */
  readonly level = new Uint8Array(N * N);
  /** The level sight reads per tile: what stands on high ground is hidden from below, but the cliff faces show. */
  readonly sightLevel = new Uint8Array(N * N);
  /** River crossings in tile units: centre, unit vector across the river, half-width, half-length. */
  readonly crossings: { x: number; z: number; ux: number; uz: number; hw: number; len: number; kind: 'bridge' | 'ford'; broken?: boolean; tiles?: number[] }[] = [];
  /** Road tiles: quicker going. */
  readonly road = new Uint8Array(N * N);
  readonly starts: { tx: number; tz: number }[] = [];
  readonly mines: MineSpot[] = [];
  readonly oil: { tx: number; tz: number }[] = [];
  /** Neutral villages (3×3) and ley stones (2×2), top-left tiles. */
  readonly villages: { tx: number; tz: number }[] = [];
  readonly leys: { tx: number; tz: number }[] = [];
  /** Monster lairs (3×3), guarding rich spots. */
  readonly lairs: { tx: number; tz: number }[] = [];
  /**
   * Wellwright ruins (2×2), neutral and taken by presence: 0 Pumphouse, 1 Old Watchfire, 2 Mending House. Each
   * side's share of the map holds one of each, out in the contested ground between home and the middle.
   */
  readonly ruins: { tx: number; tz: number; kind: 0 | 1 | 2 }[] = [];
  /** Ground that comes and goes on a schedule (src/core/Shifts.ts): each group's kind and tiles. Empty on most maps. */
  readonly shifts: { kind: ShiftKind; tiles: number[]; phase?: number }[] = [];
  /** A pit that spills monsters at nightfall (src/core/Spill.ts), in tiles; null on most maps. */
  spill: { x: number; z: number; r: number } | null = null;
  /** Vents that burst now and then (src/core/Vents.ts), in mirrored pairs side by side. Empty on most maps. */
  readonly vents: { tx: number; tz: number }[] = [];
  /** A road a warg pack runs laps of (src/core/Wargs.ts), a closed loop of tiles. Empty on most maps. */
  readonly run: { tx: number; tz: number }[] = [];
  /** Lightning sets the woods alight now and then (src/core/Wildfire.ts). */
  wildfire = false;
  /** Pairs of bog lights drifting over the marsh (src/core/Wisps.ts). */
  wisps = 0;
  /** How the land is painted (src/pixel/terrainPalette.ts THEMES). */
  theme: Theme = 'forest';
  /** The map's name, for the war table's title. */
  name = '';
  minH = -3;
  /** Bumped whenever trees change (minimap redraws). */
  version = 0;
  maxH = 4;
  /** Land connectivity component per tile (ignoring trees/buildings), -1 for non-land. */
  readonly landComp = new Int16Array(N * N).fill(-1);
  /** Distance-to-water field (tiles) used for shading. */
  readonly shore = new Float32Array(N * N);

  /**
   * `seed` shapes the terrain; `id` picks the map, or else `sides` does (maps.ts `mapFor`); `layout` places the
   * expansions (veins, villages, ley stones, lairs) from a seed of their own, 0 being the classic map.
   */
  constructor(seed = 7, sides = 2, layout = 0, id?: MapId) {
    this.generate(seed, sides, layout, id);
    for (let i = 0; i < N * N; i++) this.sightLevel[i] = this.level[i] && this.ground[i] !== Ground.Cliff ? 1 : 0;
  }

  /** The terrain level under a world point (0 lowland, 1 high ground). */
  levelAt(x: number, z: number) {
    const tx = Math.floor(x / TILE),
      tz = Math.floor(z / TILE);
    return this.inBounds(tx, tz) ? this.level[tz * N + tx] : 0;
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
    return g === Ground.Grass || g === Ground.Dirt || g === Ground.Ford || g === Ground.Bridge || g === Ground.Marsh || g === Ground.Ice;
  }
  /** Firm, level ground a building can stand on. */
  buildable(tx: number, tz: number) {
    if (!this.landFree(tx, tz)) return false;
    const g = this.ground[tz * N + tx];
    return g === Ground.Grass || g === Ground.Dirt;
  }
  /** Speed multiplier for a land unit standing on this tile. */
  speedAt(tx: number, tz: number) {
    if (!this.inBounds(tx, tz)) return 1;
    const i = tz * N + tx;
    return this.road[i] ? 1.2 : (GROUND_SPEED[this.ground[i]] ?? 1);
  }
  /** Ground units can stand here. */
  landFree(tx: number, tz: number) {
    if (!this.inBounds(tx, tz)) return false;
    const i = tz * N + tx;
    const g = this.ground[i];
    return (g === Ground.Grass || g === Ground.Dirt || g === Ground.Ford || g === Ground.Bridge || g === Ground.Marsh || g === Ground.Ice) && this.trees[i] === 0 && this.occupied[i] === 0;
  }
  /** Forest walkers (the Thornwild) can stand here: open land or woods, but no buildings or water. */
  woodFree(tx: number, tz: number) {
    if (!this.inBounds(tx, tz)) return false;
    const i = tz * N + tx;
    const g = this.ground[i];
    return (g === Ground.Grass || g === Ground.Dirt || g === Ground.Ford || g === Ground.Bridge || g === Ground.Marsh || g === Ground.Ice) && this.occupied[i] === 0;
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

  private generate(seed: number, sides: number, layout: number, id?: MapId) {
    const info = mapFor(sides, id);
    this.theme = info.theme;
    this.name = info.name;
    info.generate(this, seed, sides, layout);
    const rng = mulberry32(seed + 1);
    const nA = createNoise2D(rng),
      nB = createNoise2D(rng),
      nC = createNoise2D(rng);
    this.computeShore();
    this.computeHeights(nA, nB, nC);
    this.computeComponents();
  }

  /** Land connectivity again, after ground that joins or parts the land has changed (Shifts). */
  relink() {
    this.landComp.fill(-1);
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
            const d = dhypot(tx - fx, tz - fz);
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
