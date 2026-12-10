import { mapFor, type MapId, type Theme } from './maps';
import type { ShiftKind } from '../core/Shifts';
import { dhypot } from '../core/dmath';

export const N = 256;
export const TILE = 2;
export const WORLD = N * TILE;

/**
 * (x,z) moved `d` world units straight away from the map's middle: behind a hall, alike for every seat. A fixed
 * "+z of the hall" is behind one seat's hall and in front of its half-turned twin's, toward the fight.
 */
export function awayFromMiddle(x: number, z: number, d: number) {
  const ox = x - WORLD / 2,
    oz = z - WORLD / 2,
    l = dhypot(ox, oz) || 1;
  return { x: x + (ox / l) * d, z: z + (oz / l) * d };
}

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
const GROUND_SPEED: Record<number, number> = { [Ground.Ford]: 0.6, [Ground.Marsh]: 0.65 };
/** Ground a land unit can walk on, by `Ground` value: the one list `isLandTile`, `landFree` and `woodFree` read. */
const WALKABLE = (() => {
  const w = new Uint8Array(16);
  for (const g of [Ground.Grass, Ground.Dirt, Ground.Ford, Ground.Bridge, Ground.Marsh, Ground.Ice]) w[g] = 1;
  return w;
})();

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
  /** Terrain level per tile: 0 lowland, 1 high ground (cliffs ring it, ramps climb it). */
  readonly level = new Uint8Array(N * N);
  /** The level sight reads per tile: what stands on high ground is hidden from below, but the cliff faces show. */
  readonly sightLevel = new Uint8Array(N * N);
  /** River crossings in tile units: centre, unit vector across the river, half-width, half-length. */
  readonly crossings: { x: number; z: number; ux: number; uz: number; hw: number; len: number; kind: 'bridge' | 'ford'; broken?: boolean; tiles?: number[] }[] = [];
  /** Road tiles: quicker going. */
  readonly road = new Uint8Array(N * N);
  /**
   * Bocage (tithefields.ts): a low earth bank per tile, walked round but shot over. Counted into `occupied` once the
   * map is laid, so nothing walks, builds or grows on one; beside one a Company man is in cover (Company.ts).
   */
  readonly banks = new Uint8Array(N * N);
  /** Old shell craters: open ground, and cover for a Company man standing in one (Company.ts). */
  readonly craters = new Uint8Array(N * N);
  readonly starts: { tx: number; tz: number }[] = [];
  readonly mines: MineSpot[] = [];
  /** Neutral villages (3×3) and ley stones (2×2), top-left tiles. */
  readonly villages: { tx: number; tz: number }[] = [];
  readonly leys: { tx: number; tz: number }[] = [];
  /** Monster lairs (3×3), guarding rich spots. */
  readonly lairs: { tx: number; tz: number; grade?: 0 | 1 | 2 }[] = [];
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
  /** Watching Stones (src/core/Stones.ts), 1×1, top-left tiles. Empty on most maps. */
  readonly stones: { tx: number; tz: number }[] = [];
  /**
   * Rockfalls (src/core/Rockfall.ts): a slot cut through rock and shut by a heap of boulders (top-left tile). `shut`
   * stays rock under the heap until it is broken; `cut` is every tile of the slot, to fill it in again (maps.ts).
   */
  readonly rocks: { tx: number; tz: number; shut: number[]; cut: number[] }[] = [];
  /** Bright Seams (src/core/Seams.ts): the veins at these top-left tiles pay more a load. Empty on most maps. */
  readonly seams: { tx: number; tz: number }[] = [];
  /** Mending Springs (src/core/Springs.ts), 2×2 basins that mend anyone beside them, top-left tiles. Empty on most maps. */
  readonly springs: { tx: number; tz: number }[] = [];
  /** Still Pools (Springs.ts): basins where casters regain aether, anyone's. */
  readonly pools: { tx: number; tz: number }[] = [];
  /** Tar Derricks standing on their own, not as a dressed ruin (wheelfen.ts: one on the Wheel's pier). */
  readonly derricks: { tx: number; tz: number }[] = [];
  /** Shallow Seams (longice.ts): small veins, in `mines` too, drawn thin from the start. */
  readonly shallow: { tx: number; tz: number }[] = [];
  /** Boar Wallows (Wallows.ts): mud pits with two wild boars each. */
  readonly wallows: { tx: number; tz: number }[] = [];
  /** Stray Flocks (moot.ts): where each flock of sheep grazes, the tile at its middle (src/core/Flocks.ts). */
  readonly flocks: { tx: number; tz: number }[] = [];
  /** The Old Battlefield (longice.ts): each wreck's 2×2 footprint and the gold in it (src/core/Wrecks.ts). */
  readonly wrecks: { tx: number; tz: number; gold: number }[] = [];
  /** Market Roads (moot.ts): each a pair of villages' footprints, joined by a Tribute Cart while one alliance holds both (src/core/Market.ts). */
  readonly markets: [{ tx: number; tz: number }, { tx: number; tz: number }][] = [];
  /** Black Seeps (drownedmarch.ts): ley sites standing in the shallows, also in `leys`; drawn as tar pools. */
  readonly seeps: { tx: number; tz: number }[] = [];
  /** The Fold Doors (mapgen.ts): a pair of arches, each the other's way out (src/core/Doors.ts). */
  readonly doors: { tx: number; tz: number }[] = [];
  /** Hireling Posts (hollowcrown.ts): where the brood is hired (src/core/Hirelings.ts). */
  readonly posts: { tx: number; tz: number }[] = [];
  /** Wild Bitterium (cinderwaste.ts): a field's heart tile and all the gold it will ever give (Gnash.ts `wild`). */
  readonly bitterium: { tx: number; tz: number; gold: number }[] = [];
  /** Muster Stones (tithefields.ts): the optional win's victory points (src/core/Muster.ts). */
  readonly musters: { tx: number; tz: number }[] = [];
  /** Wayside Altars (realm.ts): where a side earns its Favour (src/core/Altars.ts). */
  readonly altars: { tx: number; tz: number }[] = [];
  /** Relic Shrines (src/core/Shrines.ts), 2×2 plinths each holding a relic, top-left tiles. Empty on most maps. */
  readonly shrines: { tx: number; tz: number }[] = [];
  /** How many times as often strongboxes turn up (Sites.ts), and how many more may lie about at once. */
  crates = 1;
  /** The ruins stand as tech buildings (defs TECH: the Tar Derrick, the Field Infirmary) instead of the Wellwrights'. */
  tech = false;
  /** How the land is painted (src/pixel/terrainPalette.ts THEMES). */
  theme: Theme = 'forest';
  /** The map's name, for the war table's title. */
  name = '';
  /**
   * Bumped whenever what can be walked changes (trees, buildings, ground): pathfinders remake their step grids and
   * flow fields know they are old (the minimap redraws too). Every such change must bump it.
   */
  version = 0;
  /** Land connectivity component per tile (ignoring trees/buildings), -1 for non-land. */
  readonly landComp = new Int16Array(N * N).fill(-1);

  /**
   * `seed` shapes the terrain; `id` picks the map, or else `sides` does (maps.ts `mapFor`); `layout` places the
   * expansions (veins, villages, ley stones, lairs) from a seed of their own, 0 being the classic map.
   */
  constructor(seed = 7, sides = 2, layout = 0, id?: MapId, featuresOff: readonly string[] = []) {
    this.generate(seed, sides, layout, id, featuresOff);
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
    return WALKABLE[this.groundAt(tx, tz)] === 1;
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
    return WALKABLE[this.ground[i]] === 1 && this.trees[i] === 0 && this.occupied[i] === 0;
  }
  /** Forest walkers (the Thornwild) can stand here: open land or woods, but no buildings or water. */
  woodFree(tx: number, tz: number) {
    if (!this.inBounds(tx, tz)) return false;
    const i = tz * N + tx;
    return WALKABLE[this.ground[i]] === 1 && this.occupied[i] === 0;
  }
  hasTree(tx: number, tz: number) {
    return this.inBounds(tx, tz) && this.trees[tz * N + tx] === 1;
  }

  private generate(seed: number, sides: number, layout: number, id: MapId | undefined, featuresOff: readonly string[]) {
    const info = mapFor(sides, id);
    this.theme = info.theme;
    this.name = info.name;
    info.generate(this, seed, sides, layout);
    for (const f of featuresOff) {
      const feature = info.features?.find((x) => x.id === f);
      if (!feature) throw new Error(`${info.name} has no feature "${f}" (it has: ${info.features?.map((x) => x.id).join(', ') || 'none'})`);
      feature.off(this);
    }
    for (let i = 0; i < N * N; i++) if (this.banks[i]) this.occupied[i]++;
    this.computeComponents();
  }

  /** Land connectivity again, after ground that joins or parts the land has changed (Shifts). */
  relink() {
    this.shores.clear();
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
        // the four neighbours, without an array per tile (relink runs mid-game when the ground shifts)
        for (let d = 0; d < 4; d++) {
          const nx = x + (d === 0 ? 1 : d === 1 ? -1 : 0),
            nz = z + (d === 2 ? 1 : d === 3 ? -1 : 0);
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
    const c = this.compNear(tx, tz);
    if (c < 0) return false;
    for (let z = fz - 1; z <= fz + size; z++)
      for (let x = fx - 1; x <= fx + size; x++) if (this.inBounds(x, z) && this.landComp[z * N + x] === c) return true;
    return false;
  }

  /**
   * The tile nearest (tx,tz) that a land unit at (fx,fz) can walk to (ignoring trees): the near shore of a lake or
   * a drowned ford it can't cross, however far (an island's nearest shore). Null only off the land.
   */
  landToward(fx: number, fz: number, tx: number, tz: number): [number, number] | null {
    const c = this.compNear(fx, fz);
    if (c < 0) return null;
    // (a whole army asks the same of the same shore: kept until the land next joins or parts)
    const key = c * N * N + tz * N + tx;
    let hit = this.shores.get(key);
    if (hit === undefined) {
      if (this.shores.size >= 4096) this.shores.clear();
      this.shores.set(key, (hit = this.nearestOf(c, tx, tz)));
    }
    return hit;
  }

  /** Recent `landToward` answers, by land and target tile; cleared by `relink`. */
  private shores = new Map<number, [number, number] | null>();

  private nearestOf(c: number, tx: number, tz: number): [number, number] | null {
    for (let r = 0; r < N; r++) {
      let best: [number, number] | null = null,
        bd = Infinity;
      // the ring's edge only: its top and bottom rows, then its two sides between them
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx += dz === -r || dz === r ? 1 : Math.max(1, 2 * r)) {
          const x = tx + dx,
            z = tz + dz;
          if (!this.inBounds(x, z) || this.landComp[z * N + x] !== c || dx * dx + dz * dz >= bd) continue;
          bd = dx * dx + dz * dz;
          best = [x, z];
        }
      if (best) return best;
    }
    return null;
  }

  /** The land a unit at (tx,tz) stands on (its own tile's, or a neighbour's on a shore or a bridge's end); -1 for none. */
  private compNear(tx: number, tz: number) {
    let c = this.inBounds(tx, tz) ? this.landComp[tz * N + tx] : -1;
    if (c < 0)
      for (let dz = -1; dz <= 1 && c < 0; dz++) for (let dx = -1; dx <= 1 && c < 0; dx++) if (this.inBounds(tx + dx, tz + dz)) c = this.landComp[(tz + dz) * N + tx + dx];
    return c;
  }

  /** The ground's height under a world point: the pixel map is flat (fliers ride above it, Unit.groundY). */
  heightAt(_x: number, _z: number): number {
    return 0;
  }
}
