/**
 * The whole map painted as one 16px-per-tile pixel-art image: grass, dirt, sand, coast, water and
 * cliffs per pixel; forest canopies and props stamped on top in north→south order so crowns overlap
 * into a dense wood; then mountains raised as a height field over it all. Felling a tree or trampling
 * a building apron repaints just that patch.
 */
import * as THREE from 'three';
import { Ground, N, TILE, WORLD, type GameMap } from './GameMap';
import type { Theme } from './maps';
import { bayer, rgb } from '../pixel/palette';
import { Pix, hash2 } from '../pixel/Pix';
import { tint } from '../pixel/mw';
import { propHi, boulderHi, bankStamp, craterStamp, boardwalkStamps, ventStamp, wheelStamp, boneStamps, boulderStamps, bushStamps, fenceStamps, groundDetailStamps, logStamps, milestoneStamp, ruinStamp, stumpStamps, villageStamps, beastBonesStamp, cairnStamp, fieldWallStamps, peatStackStamp, pillarStamp, spoilStamps, stoneRowStamp, type Doodad } from '../pixel/props';
import { CANOPY, GROUND, HIGH, ICE, THEMES, WATER, terrainGrade, type Tone, type ToneKind } from '../pixel/terrainPalette';
import { SHADOW, treeStamps, woodStamps, type Stamp } from '../pixel/trees';

/**
 * Where each theme's woods find their generated art (public/gen/trees/<folder>/, render/TreeSprites.ts), toned by the
 * theme as the painter tones ours: the Winterfold's 4× bare trees (docs/art/production/gen-trees/4x/); elsewhere ours.
 * The boulders (boulderHi, r29) and the lone dead tree (deadTreeHi, r31) are ours on every map, drawn at 4×.
 */
const SPRITE_ART: Record<Theme, string> = { forest: '', wasteland: '', volcanic: '', autumn: '', swamp: '', winter: 'winter4' };
const TPX = 16;
/** Grass blade ramps (deep / base / light patch), each dark→light, from the pack's greens. */
const GRASS = [
  // patch ramps sit halfway to the base ramp: gentle variation, not camouflage blotches
  [0x4a8442, 0x58964e, 0x64a85a, 0x72b466],
  [0x5d9c56, 0x6fb35f, 0x76ca6d, 0x8ad67a],
  [0x6aac5c, 0x7cc06a, 0x88d07a, 0x9ade8a],
];
/** A living building's moss, a mid sage between the sward's dark patches and its base (before the grade), and the
 * roots off its footing. (A deep green mat swallowed the Elms' dark trunks and roots, and at night their feet.) */
const MOSS = [0x68945f, 0x76a46a, 0x82b274, 0x96c286];
/** Dry sward, ochre-olive, and lush sward, a cooler green: the meadow's sub-materials (dark→light). */
// (dry by hue, near the base by value: an eighth darker, it read at 1× as broad stains across every field)
const DRY = [0x67914f, 0x78a859, 0x86bb61, 0x97c86d];
// (close to the base value: a sward a third darker read as a stain or a stray building shadow)
const LUSH = [0x569860, 0x62ac6c, 0x6ec078, 0x7ccc84];
/**
 * The Vale's own sward (the forest theme, painted as is; the other themes map the old greens by value, so they keep
 * them): a step warmer and lower than the pack's greens with a wider range from the shaded clumps to the lit ones,
 * so after the screen grade's cool desaturation the meadow reads as grass and not as a pale mint sheet.
 */
/** The bridge kerb's lit top and a post cap's highlight: weathered timber a step above the deck's brightest plank. */
const KERB = [0x8c7860, 0xa08a68, 0xb8a27c];
const MEADOW = {
  grass: [
    [0x4a7c3e, 0x588e48, 0x66a452, 0x72b45c],
    [0x5a8e44, 0x6aa64e, 0x78b858, 0x88c862],
    [0x5e9046, 0x6ca450, 0x78b25a, 0x86c264],
  ],
  dry: [0x6a8644, 0x7a9a4e, 0x88aa56, 0x98ba60],
  lush: [0x4a7e44, 0x58924e, 0x64a458, 0x70b464],
};
/** Trodden earth, dark→light. */
// (a step below the grass in value, so a road still reads at night when the colour drains out)
const DIRT = [0x4a3419, 0x6c4a2e, 0x825b44, 0x9a7050];
/** The lit tip of a tuft of sward hanging over earth. */
const SW_TIP = 0x8aac5c;
const SIZE = N * TPX;
/** Set on a colour cliffPx returns: a palette colour written as is (putRaw), not graded. */
const RAW = 1 << 24;
/** The colour halfway between two. */
const half = (a: number, b: number) => ((a & 0xfefefe) + (b & 0xfefefe)) >>> 1;
/** A colour's value scaled by k, its hue kept. */
const scale = (c: number, k: number) =>
  (Math.min(255, Math.round(((c >> 16) & 255) * k)) << 16) | (Math.min(255, Math.round(((c >> 8) & 255) * k)) << 8) | Math.min(255, Math.round((c & 255) * k));
/** How far (px) a point lies from the nearest seam of a jittered cell field 11 by 8: baked earth's cracks. */
function seam(px: number, py: number) {
  const gx = Math.floor(px / 11),
    gy = Math.floor(py / 8);
  let d1 = 1e9,
    d2 = 1e9;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const dx = px - (gx + i) * 11 - hash2(gx + i, gy + j, 411) * 11,
        dy = py - (gy + j) * 8 - hash2(gx + i, gy + j, 412) * 8;
      const d = dx * dx + dy * dy;
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) d2 = d;
    }
  return Math.sqrt(d2) - Math.sqrt(d1);
}
/** Bits of PixelTerrain.near: water, dirt or wear, high ground, marsh and bridges within two tiles; the rest within one. */
const F = { water: 1, dirt: 2, level: 4, marsh: 8, cliff: 16, rock: 32, trees: 64, bridge: 128, ford: 256, ice: 512 };
const NG = SIZE / 2 + 2;
/** The tallest a mountain stands on screen, in art pixels. */
const MH = 72;
/** A winter wood's floor, dark to light: snow in the canopy's shade. */
const SNOW_FLOOR = [0x56606e, 0x687484, 0x7a8696];
/** The canopy mask's side: half the terrain's. */
const CS = SIZE / 2;
/** The noise tables' period in pixels. */
const NL = (NG - 2) * 4;

export type Rect = { x0: number; y0: number; x1: number; y1: number };

/** The painter's two value-noise fields: the same for every map, so made once a page and shared (read only). */
let fields: [Float32Array, Float32Array] | null = null;
function noiseFields(): [Float32Array, Float32Array] {
  if (fields) return fields;
  const a = new Float32Array(NG * NG),
    b = new Float32Array(NG * NG);
  // vnoise(x / s, y / s, seed), its four corner hashes read from a lattice made once instead of hashed per texel
  const lattice = (s: number, seed: number) => {
    const L = Math.floor((NG - 1) / s) + 2;
    const h = new Float64Array(L * L);
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) h[j * L + i] = hash2(i, j, seed);
    return (x: number, y: number) => {
      const X = x / s,
        Y = y / s;
      const xi = Math.floor(X),
        yi = Math.floor(Y);
      const fx = X - xi,
        fy = Y - yi;
      const u = fx * fx * (3 - 2 * fx),
        v = fy * fy * (3 - 2 * fy);
      const o = yi * L + xi;
      const p = h[o],
        q = h[o + 1],
        r = h[o + L],
        t = h[o + L + 1];
      return p + (q - p) * u + (r - p) * v + (p - q - r + t) * u * v;
    };
  };
  const a1 = lattice(5, 11),
    a2 = lattice(2, 12),
    b1 = lattice(18, 21),
    b2 = lattice(7, 22);
  for (let y = 0; y < NG; y++)
    for (let x = 0; x < NG; x++) {
      a[y * NG + x] = a1(x, y) * 0.6 + a2(x, y) * 0.4;
      b[y * NG + x] = b1(x, y) * 0.65 + b2(x, y) * 0.35;
    }
  return (fields = [a, b]);
}
/** The painter's unit of work: 4×4 tiles, a few milliseconds (8×8 took 10 to 30, so a frame's 5 ms share ran 30). */
const CH = 4;
const CN = N / CH;
const DX4 = [1, -1, 0, 0],
  DZ4 = [0, 0, 1, -1];

// ---------------------------------------------------------------------------
// MiniWorld tiles and props

const stampOf = (p: Pix): Stamp => ({ pix: p, ax: 8, ay: 15 });

// ---------------------------------------------------------------------------

/** A peat cutting's ricks of drying turves (three courses, then two), the spade left by it, and their colours. */
const PEAT_RICK = ['   ABb    ', '   CCdS   ', ' ABbABb   ', ' CCdCCdS  ', 'ABbABbABb ', 'CCdCCdCCdS', ' SSSSSSSSS'];
const PEAT_RICK_LOW = ['', '', ' ABb      ', ' CCdS     ', 'ABbABb    ', 'CCdCCdS   ', ' SSSSSS   '];
const PEAT_SPADE = ['GGG', ' H ', ' H ', ' H ', ' H ', ' K ', 'KkS', 'kS '];
const PEAT_INK: Record<string, number> = {
  A: 0xb08e60,
  B: 0xa0805a,
  b: 0x7e6040,
  C: 0x76563a,
  d: 0x4e3822,
  G: 0x7a6040,
  H: 0x6a5034,
  K: 0x9a9a92,
  k: 0x6e6e68,
};
/** The meadow's wildflowers: pale yellow, white, and a dull lilac. */
const FLOWERS = [0xc8bc78, 0xccc8b4, 0x9a88a4];
/** How far each row of a cutting stands in from its ends: the lip, then stepping in to the water and the near rim. */
/** The snow's shade, for the drifts' lee and the scoured hollows: blue-grey, off the sward's ramp (the theme's tone
 * passes a cold grey nearly as is, and the snow ramp's own shade went warm grey under the screen's grade). */
const SNOW_LEE = [0x8292ae, 0x9eaac0, 0xa0aabe, 0xaab4c6];
/** A drift's crest in the light, above the snow's ramp. */
const SNOW_CREST = 0xc6cedc;
/** The fen's dry rises: pale straw, at the value of the sward it replaces (157 its own), yellow enough to stay straw under the theme's greying. */
const FEN_STRAW = 0xb4a050;
/** A reed bed's stems: offset from its root, height, lean. */
const REEDS = [
  [-3, 5, -1],
  [-1, 8, 0],
  [0, 6, 0],
  [2, 9, 0],
  [3, 5, 1],
];
/** A dead tussock's blades: offset from its root, height, lean. */
const TUSSOCK = [
  [-2, 2, -1],
  [0, 3, 0],
  [1, 4, 0],
  [3, 3, 1],
];
/** Ice over a pool on open ground, walkable: rim and sheen, the sheet's edge and middle, a crack. Valued by the snow
 * and blue as the snow is (the mere's ice is teal, which the grade takes for water and darkens as water). */
const POOL_ICE = [0xccd2e0, 0xbcc4d4, 0xaab4c8, 0xa0aac0, 0x8690a8];
/** How far round each start, in tiles, its opening is dressed (`opening`, the sward's patches). */
const OPEN_R = 28;
const PEAT_INSET = [1, 0, 0, 1, 1, 2, 3, 3, 4, 2];

export class PixelTerrain {
  readonly mesh: THREE.Mesh;
  readonly group = new THREE.Group();
  readonly water = new THREE.Group();
  private data = new Uint8Array(SIZE * SIZE * 4);
  /** The painted ground (u = x / WORLD, v = z / WORLD): the night grade reads it too. */
  readonly tex: THREE.DataTexture;
  /**
   * Where tree crowns stand, one texel per 2×2 art pixels (255 crown, 0 open), mapped like the
   * terrain texture (u = x / WORLD, v = z / WORLD): sprites sample it to show units under the trees.
   */
  private canopy = new Uint8Array(CS * CS);
  readonly canopyTex = new THREE.DataTexture(this.canopy, CS, CS, THREE.RedFormat, THREE.UnsignedByteType);
  private noiseA: Float32Array;
  private noiseB: Float32Array;
  /**
   * Per pixel column, for cliffs (they vary along x only, so made once): the rim's warp down the column (px, a sway
   * and notches or spurs, eased into each other).
   */
  private rimO = new Float32Array(SIZE);
  /** The lip's top along the rim (in plateau height), by column: each run's own, eased into the next as rimO is. */
  private rimTop = new Float32Array(SIZE);
  private wear = new Float32Array(N * N);
  /** Tiles whose wear is a living building's moss and roots, not trodden earth (the Night Elms grow, they don't tread). */
  private grown = new Float32Array(N * N);
  /**
   * Route 2 (`spriteProps`): trees and boulders are drawn as 2× sprites
   * standing in the scene (render/TreeSprites.ts), sorted with units by their foot, and the painter keeps only their
   * cast shadows and the wood's floor. `spriteKinds` are the stamps so drawn; `spriteAt` holds, by the half-tile whose
   * visit in props() placed them, each one's [kind, x, y (its foot, art px), flip, shade, wooded sides] in sixes.
   * `spriteArt` is the folder of their generated art under public/gen/trees/ (SPRITE_ART; '' for none), which `spriteColour`
   * tones as the painter would ours.
   */
  spriteArt = '';
  readonly spriteKinds: { id: string; st: Stamp; raw: boolean }[] = [];
  private spriteOf = new Map<Stamp, number>();
  private addSprite(id: string, st: Stamp, raw: boolean) {
    this.spriteOf.set(st, this.spriteKinds.length);
    this.spriteKinds.push({ id, st, raw });
  }
  readonly spriteAt = new Map<number, number[]>();
  /** Bumped whenever `spriteAt` changes. */
  spriteVersion = 0;
  /** The half-tile props() is visiting (−1 outside it), and which sides of the tree it is stamping are wood (N 1, S 2, W 4, E 8). */
  private owner = -1;
  private woodSides = 0;
  private stumps: Stamp[] = [];
  private bushes: Stamp[] = [];
  private boulders: Stamp[] = [];
  /** The boulders lifted toward the sward's middle values, for stones lying in grass: dark, they read as bodies. */
  private fieldStones: Stamp[] = [];
  /** Bushes lifted the same way, and tufts in flower: the low things of an opening's clumps. */
  private shrubs: Stamp[] = [];
  private blooms: Stamp[] = [];
  /**
   * Each start's frame for the dressing round it: its hall's centre in tiles and the turn from the map's middle out
   * to it. Placed in that frame, every seat's opening is the same, turned to face the middle.
   */
  private seats: { cx: number; cz: number; c: number; s: number }[] = [];
  /** The nearest start within OPEN_R tiles of each tile, or -1. */
  private seatAt = new Int8Array(N * N).fill(-1);
  /**
   * The fen's wet ground (round 10: the March's open sward read flat and empty): peat hollows with wet bog in them
   * and lone pools of it, each laid out in its nearest start's frame so every seat's half of the map holds the same.
   * In pixels: the middle, the half-axes along and across the frame, the frame's turn; 0 a hollow, 1 a pool.
   */
  private fen: { x: number; y: number; rx: number; ry: number; c: number; s: number; kind: number; key: number; walk?: boolean }[] = [];
  /** The fen spot reaching each tile, or -1. */
  private fenAt = new Int16Array(N * N).fill(-1);
  /** The fen's wetness at each tile corner (`fenWet`), null off the swamp theme. */
  private wet: Float32Array | null = null;
  /** How the last `fenPaint` colour is put: 0 graded, 1 raw. */
  private fenMode = 0;
  /** Where a worn path from a hall meets a road: a place for a waymark. */
  private junctions: { tx: number; tz: number; seat: number; key: number }[] = [];
  private logs: Stamp[] = [];
  private detail: { tufts: Stamp[]; heather: Stamp[]; pebbles: Stamp[] } = { tufts: [], heather: [], pebbles: [] };
  private felled = new Uint8Array(N * N);
  /** For the rect being repainted: the foot row of the stamp that drew each pixel (-1: ground), so mountains know what stands in front. */
  private foot = new Int16Array(0);
  /** Doodads by the tile they stand on: what lies there, where its foot is, the tiles it covers. */
  private decor = new Map<number, { d: Doodad; px: number; py: number; flip: boolean; tiles: number[]; lit?: boolean; firm?: boolean; dry?: { vein: number; d: Doodad } }[]>();
  /** Veins seen worked out (their top-left tiles): their spoil is painted dull (`veinSpent`). */
  private dried = new Set<number>();
  /** Tiles a vein's spoil lies over or just in front of: no tuft, bush or stone of their own grows through it. */
  private spoiled = new Uint8Array(N * N);
  /** Tiles from each rock tile to the edge of its massif: mountain height. */
  private rockDist = new Float32Array(N * N);
  /**
   * Tile maps blurred once with a [1 2 1]² kernel: sampled bilinearly, a threshold on them gives a
   * curved outline in one lookup (sampling the raw tile field four times per pixel made painting
   * the whole map take ~24s).
   */
  private soft!: { water: Float32Array; dirt: Float32Array; rock: Float32Array; marsh: Float32Array; level: Float32Array; plateau: Float32Array; rockDist: Float32Array; wood: Float32Array; wear: Float32Array; grown: Float32Array };
  private softMap(f: (g: Ground, i: number) => number, passes = 1): Float32Array {
    let a = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) a[i] = f(this.map.ground[i] as Ground, i);
    for (let pass = 0; pass < passes; pass++) {
      const b = new Float32Array(N * N);
      for (let z = 0; z < N; z++)
        for (let x = 0; x < N; x++) {
          const at = (xx: number, zz: number) => a[Math.max(0, Math.min(N - 1, zz)) * N + Math.max(0, Math.min(N - 1, xx))];
          b[z * N + x] = (at(x - 1, z) + 2 * at(x, z) + at(x + 1, z)) * 0.25;
        }
      const c = new Float32Array(N * N);
      for (let z = 0; z < N; z++)
        for (let x = 0; x < N; x++) {
          const at = (xx: number, zz: number) => b[Math.max(0, Math.min(N - 1, zz)) * N + Math.max(0, Math.min(N - 1, xx))];
          c[z * N + x] = (at(x, z - 1) + 2 * at(x, z) + at(x, z + 1)) * 0.25;
        }
      a = c;
    }
    return a;
  }
  /**
   * One pass of `softMap` redone over a block of tiles where `src` changed, and the rim the kernel reaches: the same
   * numbers as softening the whole map again, for a block's worth of work (a yard's wear softened the whole map, ~2 ms).
   */
  private resoften(dst: Float32Array, src: Float32Array, tx0: number, tz0: number, tx1: number, tz1: number) {
    const x0 = Math.max(0, tx0 - 1),
      x1 = Math.min(N - 1, tx1 + 1),
      z0 = Math.max(0, tz0 - 1),
      z1 = Math.min(N - 1, tz1 + 1),
      W = x1 - x0 + 1;
    const at = (xx: number, zz: number) => src[zz * N + Math.max(0, Math.min(N - 1, xx))];
    // the row pass over rows z0-1..z1+1 (clamped as softMap clamps), rounded to float32 as softMap's array stores it
    const b = new Float32Array(W * (z1 - z0 + 3));
    for (let r = 0; r < z1 - z0 + 3; r++) {
      const z = Math.max(0, Math.min(N - 1, z0 - 1 + r));
      for (let x = x0; x <= x1; x++) b[r * W + x - x0] = (at(x - 1, z) + 2 * at(x, z) + at(x + 1, z)) * 0.25;
    }
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) {
        const r = z - z0 + 1,
          c = x - x0;
        dst[z * N + x] = (b[(r - 1) * W + c] + 2 * b[r * W + c] + b[(r + 1) * W + c]) * 0.25;
      }
  }
  /** Bilinear sample of a soft map at a pixel (clamped to the map). */
  private sf(a: Float32Array, px: number, py: number) {
    return this.field(Math.max(0, Math.min(SIZE - 1, px)), Math.max(0, Math.min(SIZE - 1, py)), (_g, i) => a[i]);
  }
  /** Per-tile flags: which ground kinds lie close enough to matter (skips their sampling elsewhere). */
  private near = new Uint16Array(N * N);
  private buildNear(tx0 = 0, tz0 = 0, tx1 = N - 1, tz1 = N - 1) {
    const m = this.map;
    const bit = (i: number) => {
      const g = m.ground[i];
      return (
        (g === Ground.Water || g === Ground.Shallow || g === Ground.Ford || g === Ground.Bridge || g === Ground.Ice ? F.water : 0) |
        (g === Ground.Dirt || this.wear[i] > 0 ? F.dirt : 0) |
        (m.level[i] ? F.level : 0) |
        (g === Ground.Marsh ? F.marsh : 0) |
        // (two tiles: a deck reaches past its tiles onto the banks)
        (g === Ground.Bridge ? F.bridge : 0)
      );
    };
    const bit1 = (i: number) => {
      const g = m.ground[i];
      return (g === Ground.Cliff ? F.cliff : 0) | (g === Ground.Rock ? F.rock : 0) | (m.trees[i] ? F.trees : 0) | (g === Ground.Ford ? F.ford : 0) | (g === Ground.Ice ? F.ice : 0);
    };
    for (let tz = Math.max(0, tz0); tz <= Math.min(N - 1, tz1); tz++)
      for (let tx = Math.max(0, tx0); tx <= Math.min(N - 1, tx1); tx++) {
        let f = 0;
        for (let dz = -2; dz <= 2; dz++)
          for (let dx = -2; dx <= 2; dx++) {
            const x = tx + dx,
              z = tz + dz;
            if (x < 0 || z < 0 || x >= N || z >= N) continue;
            const i = z * N + x;
            f |= bit(i);
            if (dx >= -1 && dx <= 1 && dz >= -1 && dz <= 1) f |= bit1(i);
          }
        this.near[tz * N + tx] = f;
      }
  }
  private buildSoft() {
    const m = this.map;
    const W = (g: Ground) => (g === Ground.Water || g === Ground.Shallow || g === Ground.Ford || g === Ground.Bridge || g === Ground.Ice ? 1 : 0);
    this.soft = {
      water: this.softMap((g) => W(g)),
      dirt: this.softMap((g) => (g === Ground.Dirt ? 1 : 0)),
      rock: this.softMap((g) => (g === Ground.Rock ? 1 : 0)),
      // (two passes: a bog's outline at one pass still showed its tiles as a rounded rectangle)
      marsh: this.softMap((g) => (g === Ground.Marsh ? 1 : 0), 2),
      level: this.softMap((_g, i) => m.level[i], 2),
      plateau: this.softMap((g, i) => (m.level[i] && g !== Ground.Cliff ? 1 : 0)),
      rockDist: this.softMap((_g, i) => this.rockDist[i]),
      wood: this.softMap((_g, i) => (m.trees[i] && !this.felled[i] ? 1 : 0)),
      wear: this.softMap((_g, i) => this.wear[i]),
      grown: this.softMap((_g, i) => this.grown[i]),
    };
  }

  /** Tiles of open water between each water tile and the nearest land. */
  private depth = new Float32Array(N * N);
  private dirty: Rect | null = null;
  /** Chunks still to paint (a 256-tile map is too big to paint in one go at startup). */
  /** Chunks to paint in the background, nearest the focus first (a chunk's own index on the first painting). */
  private queue: (Rect & { chunk?: number })[] = [];
  /** Which chunks hold their real painting yet (the rest show the underpaint, and are queued). */
  private paintedChunk = new Uint8Array(CN * CN);
  /** Bumped as background chunks land, so the minimap can redraw. */
  painted = 0;
  private uniforms = { map: { value: null as THREE.Texture | null }, uTime: { value: 0 }, uSea: { value: new THREE.Color() } };
  renderer: THREE.WebGLRenderer | null = null;

  constructor(
    private map: GameMap,
    focus: { tx: number; tz: number } = { tx: N / 2, tz: N / 2 },
    spriteProps = false,
  ) {
    this.tone = THEMES[map.theme];
    this.heath = map.theme === 'forest' || map.theme === 'autumn' || map.theme === 'swamp';
    this.lava = map.theme === 'volcanic';
    if (!this.tone) this.sward = MEADOW;
    [this.noiseA, this.noiseB] = noiseFields();
    for (let x = 0; x < SIZE; x++) {
      // the rim breaks in runs a few pixels wide, of wandering width: cut back 2-3px, or jutting out over the face
      const nx = x + this.noise(this.noiseA, x * 0.11 + 500, 61) * 30,
        nh = hash2(Math.floor(nx / 6), 0, 72);
      this.rimO[x] = (this.noise(this.noiseA, x * 0.2 + 900, 50) - 0.5) * 6 + (nh < 0.2 ? 2.5 : nh > 0.84 ? -2.5 : 0);
      this.rimTop[x] = 0.6 + hash2(Math.floor(nx) >> 2, 1, 73) * 0.07;
    }
    // a run's break eased over three columns either side: one column to the next it stepped a whole pixel, which on the
    // fine grid (cliffTile) read as 4-texel blocks along every lip (r30)
    for (const a of [this.rimO, this.rimTop]) {
      const raw = a.slice();
      for (let x = 0; x < SIZE; x++) {
        let s = 0,
          w = 0;
        for (let i = -3; i <= 3; i++)
          if (x + i >= 0 && x + i < SIZE) {
            s += raw[x + i] * (4 - Math.abs(i));
            w += 4 - Math.abs(i);
          }
        a[x] = s / w;
      }
    }
    // drawn props: low dark ringed stumps, forest-green bushes, mossy grey boulders
    // (each carries its art at the atlas's density, `hi`, toned as its 1× stamp is)
    this.stumps = stumpStamps().map((p, i) => {
      const hi = propHi('stump', i);
      let t: Pix | undefined;
      return { ...stampOf(tint(p, 0.8)), hi: () => (t ??= tint(hi(), 0.8)) };
    });
    this.bushes = bushStamps().map((p, i) => ({ ...stampOf(p), hi: propHi('bush', i) }));
    this.boulders = boulderStamps().map((p, i) => ({ ...stampOf(p), hi: boulderHi(i, p, map.theme === 'winter') }));
    // (a stone lying in grass: lifted toward the sward's middle values, its cast shadow kept)
    const lift = (p: Pix) => {
      const q = tint(p, 0.8, 40);
      for (let k = 0; k < p.px.length; k++) if ((p.px[k] & 0xffffff) === SHADOW) q.px[k] = p.px[k];
      return q;
    };
    this.fieldStones = this.boulders.map((b) => {
      let t: Pix | undefined;
      return { ...stampOf(lift(b.pix)), hi: () => (t ??= lift(b.hi!())) };
    });
    this.logs = logStamps().map((p, i) => ({ ...stampOf(p), hi: propHi('log', i) }));
    if (spriteProps) {
      const kind = (id: string, st: Stamp, raw: boolean) => this.addSprite(id, st, raw);
      const winter = map.theme === 'winter';
      this.spriteArt = SPRITE_ART[map.theme];
      treeStamps(winter).forEach((st, i) => kind(`tree-${i}`, st, true));
      const W = woodStamps(winter);
      for (const set of ['broad', 'greatBroad', 'smallBroad', 'pine', 'bigPine', 'smallPine', 'olive', 'rust', 'olivePine', 'edge', 'edgePine', ...(winter ? (['bare'] as const) : [])] as const)
        W[set].forEach((st, i) => kind(`${set}-${i}`, st, true));
      this.boulders.forEach((st, i) => kind(`boulder-${i}`, st, false));
      this.fieldStones.forEach((st, i) => kind(`fieldStone-${i}`, st, false));
      // the field's other upright props stand as sprites too: painted into the ground they stayed at 1×, in 6 px
      // blocks beside the 4× art (docs/art/production/director/r28)
      this.stumps.forEach((st, i) => kind(`stump-${i}`, st, false));
      this.logs.forEach((st, i) => kind(`log-${i}`, st, false));
      this.bushes.forEach((st, i) => kind(`bush-${i}`, st, false));
    }
    {
      const d = groundDetailStamps();
      this.detail = { tufts: d.tufts.map(stampOf), heather: d.heather.map(stampOf), pebbles: d.pebbles.map(stampOf) };
      this.shrubs = bushStamps().map((p, i) => {
        const q = tint(p, 0.85, 26);
        for (let k = 0; k < p.px.length; k++) if ((p.px[k] & 0xffffff) === SHADOW) q.px[k] = p.px[k];
        const hi = propHi('bush', i);
        let t: Pix | undefined;
        return { ...stampOf(q), hi: () => (t ??= tint(hi(), 0.85, 26)) };
      });
      if (spriteProps) this.shrubs.forEach((st, i) => this.addSprite(`shrub-${i}`, st, false));
      // a tuft in flower: a head on a few of its tallest blades
      this.blooms = d.tufts.flatMap((t, j) =>
        (map.theme === 'swamp' ? [0xc4c4b4, 0xd0ccb8, 0xb4b8a4] : FLOWERS).map((fc, h) => {
          const q = t.clone();
          for (let x = 0; x < q.w; x++)
            for (let y = 0; y < q.h; y++)
              if (q.has(x, y)) {
                if (hash2(x, j * 3 + h, 600) < 0.55) q.set(x, y, fc);
                break;
              }
          return stampOf(q);
        }),
      );
    }

    // mountain height: breadth-first distance from the foot of each massif
    {
      const q: number[] = [];
      for (let i = 0; i < N * N; i++) {
        const r = map.ground[i] === Ground.Rock;
        this.rockDist[i] = r ? 1e9 : 0;
        if (!r) q.push(i);
      }
      for (let h = 0; h < q.length; h++) {
        const i = q[h],
          x = i % N,
          z = Math.floor(i / N);
        for (let k = 0; k < 4; k++) {
          const nx = x + DX4[k],
            nz = z + DZ4[k];
          if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
          const j = nz * N + nx;
          if (this.rockDist[j] > this.rockDist[i] + 1) {
            this.rockDist[j] = this.rockDist[i] + 1;
            q.push(j);
          }
        }
      }
      for (let i = 0; i < N * N; i++) if (this.rockDist[i] > 1e8) this.rockDist[i] = 0;
    }
    // breadth-first distance from land, for depth bands
    {
      const q: number[] = [];
      for (let i = 0; i < N * N; i++) {
        const g = map.ground[i];
        const w = g === Ground.Water || g === Ground.Shallow || g === Ground.Ford || g === Ground.Bridge || g === Ground.Ice;
        this.depth[i] = w ? 1e9 : 0;
        if (!w) q.push(i);
      }
      for (let h = 0; h < q.length; h++) {
        const i = q[h],
          x = i % N,
          z = Math.floor(i / N);
        for (let k = 0; k < 4; k++) {
          const nx = x + DX4[k],
            nz = z + DZ4[k];
          if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
          const j = nz * N + nx;
          if (this.depth[j] > this.depth[i] + 1) {
            this.depth[j] = this.depth[i] + 1;
            q.push(j);
          }
        }
      }
    }
    // soften the diamond-shaped BFS contours into organic depth
    for (let pass = 0; pass < 4; pass++) {
      const src = this.depth.slice();
      for (let z = 0; z < N; z++)
        for (let x = 0; x < N; x++) {
          const i = z * N + x;
          if (src[i] === 0) continue;
          let s = 0,
            c = 0;
          for (let dz = -1; dz <= 1; dz++)
            for (let dx = -1; dx <= 1; dx++) {
              const xx = x + dx,
                zz = z + dz;
              if (xx < 0 || zz < 0 || xx >= N || zz >= N) continue;
              s += src[zz * N + xx];
              c++;
            }
          this.depth[i] = Math.max(0.5, s / c);
        }
    }
    this.wearRamps();
    this.seatFrames();
    this.wearTracks();
    this.fenWet();
    this.fenSpots();
    this.buildSoft();
    this.buildNear();
    this.placeDecor();
    // the doodads that stand (fences, the village's clutter, cairns …), each stamp once, as sprites
    if (spriteProps)
      for (const list of this.decor.values())
        for (const e of list) for (const d of [e.d, e.dry?.d]) if (d?.stand && !this.spriteOf.has(d)) this.addSprite(`doodad-${this.spriteKinds.length}`, d, !!e.lit);
    this.spanBridges();
    this.underpaint();
    // paint in chunks, none yet: whatever the first frame shows is painted then (`update`), the rest
    // a few a frame nearest the focus first. (Painting a 40-tile disc here took a second and a half of
    // startup, and the buildings raised next repainted their yards in it again.)
    for (let cz = 0; cz < CN; cz++)
      for (let cx = 0; cx < CN; cx++) this.queue.push({ x0: cx * CH * TPX, y0: cz * CH * TPX, x1: (cx + 1) * CH * TPX, y1: (cz + 1) * CH * TPX, chunk: cz * CN + cx });
    this.focusOn(focus.tx, focus.tz);
    this.tex = new THREE.DataTexture(this.data, SIZE, SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.tex.magFilter = THREE.NearestFilter;
    this.tex.minFilter = THREE.NearestFilter;
    this.tex.generateMipmaps = false;
    this.tex.flipY = false;
    this.tex.needsUpdate = true;
    this.uniforms.map.value = this.tex;
    this.canopyTex.magFilter = this.canopyTex.minFilter = THREE.NearestFilter;
    this.canopyTex.generateMipmaps = false;
    this.canopyTex.flipY = false;
    this.canopyTex.needsUpdate = true;
    const sea = WATER.depth[1];
    this.uniforms.uSea.value.setRGB(((sea >> 16) & 255) / 255, ((sea >> 8) & 255) / 255, (sea & 255) / 255);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      depthWrite: false,
      depthTest: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D map; uniform float uTime; uniform vec3 uSea; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        // (a texel's hash without sin: at 16k texels across, sin's error repeats in visible bands)
        float hq(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        // a tree's cast shadow, flagged on land by stamp() (alpha 253): the ground as it lies out of it, so the fine grid
        // draws the ground's own edges first and the shadow's oval after, at the texel (r30)
        const vec3 SHK = vec3(0.6, 0.64, 0.72);
        bool shd(float a){ return abs(a - 253.0 / 255.0) < 0.0015; }
        vec3 lit(vec4 a){ return shd(a.a) ? min(vec3(1.0), a.rgb / SHK) : a.rgb; }
        // two tones of the ground whose border is drawn on the fine grid: both a range's face, or both land, neither ink,
        // and not far apart (a patch's edge, a yard's, a tree's shadow on snow, a lip's; not an outline)
        bool soft(vec4 c, vec3 n, float na){
          if (c.a > 0.994 && c.a < 0.998 && na < 0.998 && na > 0.994) return true;
          vec3 d = c.rgb - n;
          return na > 0.99 && min(dot(c.rgb, vec3(0.3, 0.59, 0.11)), dot(n, vec3(0.3, 0.59, 0.11))) > 0.09 && dot(d, d) < 0.3;
        }
        // the contour's pick at a fine texel T between this pixel and its neighbours X, Y and D (the density-2 path's)
        vec3 cpick(vec2 T, vec3 own, vec3 X, vec3 Y, vec3 D, bool sx, bool sy, bool sd){
          // (how far T lies toward X and Y: 1/8 or 3/8 of a pixel)
          vec2 w = abs(fract(T / 4.0) * 4.0 + 0.5 - 2.0) / 4.0;
          vec3 L = mix(mix(own, X, w.x), mix(Y, D, w.x), w.y) + (hq(T + 3.1) - 0.5) * 0.012;
          vec3 q = own, e = own - L;
          float bd = dot(e, e);
          e = X - L; if (sx && dot(e, e) < bd) { q = X; bd = dot(e, e); }
          e = Y - L; if (sy && dot(e, e) < bd) { q = Y; bd = dot(e, e); }
          e = D - L; if (sd && dot(e, e) < bd) q = D;
          return q;
        }
        // value noise on hq, for where the ground's detail gathers and thins
        float vn(vec2 p){ vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u);
          return mix(mix(hq(i), hq(i + vec2(1.0, 0.0)), u.x), mix(hq(i + vec2(0.0, 1.0)), hq(i + vec2(1.0, 1.0)), u.x), u.y); }
        void main() {
          vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
          vec4 c = texture2D(map, uv);
          bool fine = dFdx(uv.x) * ${SIZE.toFixed(1)} < 0.375;
          if (c.a < 0.965) {
            // surf: the pale foam line laps in and out in 2px clumps (at the frame's texel, in soft runs along the bank)
            if (fine) {
              vec2 T = floor(uv * ${SIZE.toFixed(1)} * 4.0);
              if (vn(vec2(T.x * 0.22 + floor(uTime * 4.0) * 0.37, T.y * 0.6)) < 0.42) c.rgb = uSea;
            } else {
              vec2 p = floor(uv * ${SIZE.toFixed(1)} / 2.0);
              float ph = fract(h(p) * 3.0 + floor(uTime * 4.0) / 16.0);
              if (ph < 0.35) c.rgb = uSea;
            }
          } else if (c.a < 0.99 && fine) {
            // water at the frame's texel (4 a pixel): the bank cut a texel at a time; the rows swaying a texel at a
            // time; the painted depth bands' dither (4-texel checkers) blended across the pixels and dithered back to
            // their own shades in drifting horizontal streaks; glints a texel thin
            vec2 t = uv * ${SIZE.toFixed(1)};
            vec2 p = floor(t);
            vec2 T = floor(t * 4.0);
            vec2 f = (T - p * 4.0 + 0.5) / 4.0;
            vec2 s = sign(f - 0.5);
            vec4 X = texture2D(map, (p + vec2(s.x, 0.0) + 0.5) / ${SIZE.toFixed(1)});
            vec4 Y = texture2D(map, (p + vec2(0.0, s.y) + 0.5) / ${SIZE.toFixed(1)});
            vec3 dxy = X.rgb - Y.rgb;
            if (X.a > 0.99 && Y.a > 0.99 && dot(dxy, dxy) < 0.0025 && abs(f.x - 0.5) + abs(f.y - 0.5) > 0.49) c.rgb = X.rgb;
            else {
              float st = floor(uTime * 5.0);
              vec2 tc = (T + 0.5) / 4.0;
              float sway = floor(sin(tc.y * 0.55 + st * 0.8 + sin(tc.x * 0.05 + tc.y * 0.02) * 2.0) * 2.0 + 0.5) / 4.0;
              vec2 P = floor(tc + vec2(sway, 0.0));
              // the depth bands' share here: the 3 by 3 pixels round it (a checker's two shades even out), and the
              // texel takes whichever shade of this pixel and its four neighbours is nearest that, dithered
              const vec3 LW = vec3(0.3, 0.59, 0.11);
              float L = 0.0, lo = 9.0, hi = -9.0, best = 9.0;
              vec3 pick = c.rgb;
              float drift = floor(uTime * 2.0);
              // (value noise bunches round a half: stretched so a sparse shade keeps its share)
              float sn = smoothstep(0.18, 0.82, vn(vec2((T.x + drift) * 0.11, T.y * 0.55))) * 0.8 + hq(T) * 0.2;
              vec3 cs[5];
              float ls[5];
              int k = 0;
              for (int j = -1; j <= 1; j++)
                for (int i = -1; i <= 1; i++) {
                  vec4 a = texture2D(map, (P + vec2(float(i), float(j)) + 0.5) / ${SIZE.toFixed(1)});
                  // (the bank stands in as this pixel's water: it isn't blended in)
                  vec3 w = a.a > 0.965 && a.a < 0.99 ? a.rgb : c.rgb;
                  float l = dot(w, LW);
                  L += l / 9.0;
                  if (i * j == 0) {
                    cs[k] = w;
                    ls[k] = l;
                    lo = min(lo, l);
                    hi = max(hi, l);
                    k++;
                  }
                }
              float tg = L + (sn - 0.5) * (hi - lo) * 1.1;
              for (int m = 0; m < 5; m++) {
                float d = abs(ls[m] - tg);
                if (d < best) { best = d; pick = cs[m]; }
              }
              // a painted crest (a run along the row, unlike the rows above and below) stays, two texels thin
              vec3 du = cs[0] - cs[2], dl = cs[1] - cs[2], dr = cs[3] - cs[2], dd = cs[4] - cs[2];
              float fy = mod(T.y, 4.0);
              bool crest = (dot(dl, dl) < 0.0004 || dot(dr, dr) < 0.0004) && dot(du, du) > 0.0016 && dot(dd, dd) > 0.0016;
              c.rgb = crest && fy > 0.5 && fy < 2.5 ? cs[2] : pick;
              // glints: short streaks drifting along the water a texel at a time, pale but not white
              float gd = floor(uTime * 12.0);
              vec2 cell = floor(vec2((T.x + gd) / 64.0, T.y / 36.0));
              float r = hq(cell + 0.5);
              float ph = fract(r * 7.0 + floor(uTime * 5.0) / 20.0);
              float lx = mod(T.x + gd + floor(r * 44.0), 64.0);
              float ly = mod(T.y + floor(r * 20.0), 36.0);
              float len = 16.0 * (1.0 - abs(ph - 0.94) * 12.0);
              // (a lit texel row over a dimmer one: a single row read as nothing beside the sprites)
              float on = step(0.88, ph) * (step(ly, 0.5) + step(abs(ly - 1.0), 0.5) * step(2.0, lx) * step(lx, len - 2.0) * 0.5) * step(lx, len) * step(0.5, hq(cell + 7.5));
              c.rgb = mix(c.rgb, vec3(0.6, 0.72, 0.74), on * 0.85);
            }
          } else if (c.a < 0.99) {
            vec2 p = floor(uv * ${SIZE.toFixed(1)});
            // rows sway a pixel left or right on a slow, stepped wave: depth bands, crests and the
            // bank's reflection ripple instead of lying painted on
            float sway = floor(sin(p.y * 0.55 + floor(uTime * 5.0) * 0.8 + sin(p.x * 0.05 + p.y * 0.02) * 2.0) + 0.5);
            vec4 n = texture2D(map, (p + vec2(sway, 0.0) + 0.5) / ${SIZE.toFixed(1)});
            if (n.a > 0.965 && n.a < 0.99) c.rgb = n.rgb;
            // glints: short streaks drifting along the water, stepping like hand animation, pale but not
            // white (single white dots read as evenly scattered stars)
            float drift = floor(uTime * 3.0);
            vec2 cell = floor(vec2((p.x + drift) / 16.0, p.y / 9.0));
            float r = h(cell);
            float ph = fract(r * 7.0 + floor(uTime * 5.0) / 20.0);
            float lx = mod(p.x + drift + floor(r * 11.0), 16.0);
            float ly = mod(p.y + floor(r * 5.0), 9.0);
            float len = 4.0 * (1.0 - abs(ph - 0.94) * 12.0);
            float on = step(0.88, ph) * step(ly, 0.5) * step(lx, len) * step(0.5, h(cell + 7.0));
            c.rgb = mix(c.rgb, vec3(0.6, 0.72, 0.74), on * 0.85);
          } else if (fine) {
            // the frame draws 4 texels a ground pixel (Renderer.density 4, the towns' and men's pixel): the ground
            // gets that pixel from its own colours, no repaint. A stepped edge cuts its corners a texel at a time;
            // inside an area (a pixel like three of its neighbours) the ground breaks into texel grain, and by its
            // colour grows blades (the sward), pebbles (soil) or glints (snow)
            vec2 t = uv * ${SIZE.toFixed(1)};
            vec2 p = floor(t);
            vec2 f = (floor(fract(t) * 4.0) + 0.5) / 4.0;
            vec2 s = sign(f - 0.5);
            vec4 XA = texture2D(map, (p + vec2(s.x, 0.0) + 0.5) / ${SIZE.toFixed(1)});
            vec4 YA = texture2D(map, (p + vec2(0.0, s.y) + 0.5) / ${SIZE.toFixed(1)});
            vec3 X = lit(XA), Y = lit(YA);
            vec3 Xo = lit(texture2D(map, (p - vec2(s.x, 0.0) + 0.5) / ${SIZE.toFixed(1)}));
            vec3 Yo = lit(texture2D(map, (p - vec2(0.0, s.y) + 0.5) / ${SIZE.toFixed(1)}));
            bool shaded = shd(c.a) || shd(XA.a) || shd(YA.a);
            c.rgb = lit(c);
            vec3 dxy = X - Y, dxe = X - c.rgb, dyx = Y - Xo, dxy2 = X - Yo;
            const float near = 0.0025;
            vec2 T = floor(t * 4.0);
            float wet = (step(0.3, abs(f.x - 0.5)) * step(XA.a, 0.988) + step(0.3, abs(f.y - 0.5)) * step(YA.a, 0.988));
            if (dot(dxy, dxy) < near && dot(dxe, dxe) > near * 1.5 && dot(dyx, dyx) > near && dot(dxy2, dxy2) > near) {
              if (abs(f.x - 0.5) + abs(f.y - 0.5) > 0.49) c.rgb = X;
              else if (wet > 0.5) c.rgb *= 0.8;
            } else if (wet > 0.5) {
              // the bank's rim, a texel wide where it meets the water: wet
              c.rgb *= 0.8;
            } else {
              vec3 dX = X - c.rgb, dY = Y - c.rgb, dXo = Xo - c.rgb, dYo = Yo - c.rgb;
              const float like = 0.004;
              float n = step(dot(dX, dX), like) + step(dot(dY, dY), like) + step(dot(dXo, dXo), like) + step(dot(dYo, dYo), like);
              // a pixel's square goes ragged where it meets a like neighbour of another shade (the mottle): its
              // border texels take the neighbour's shade now and then
              float ex = step(0.3, abs(f.x - 0.5)), ey = step(0.3, abs(f.y - 0.5));
              float rr = hq(T + 0.7);
              vec3 nb = ex > 0.5 && (ey < 0.5 || rr < 0.5) ? X : Y;
              vec3 dn = nb - c.rgb;
              if (ex + ey > 0.5 && rr < 0.4 && dot(dn, dn) < 0.012) c.rgb = nb;
              // where tones meet (a range's planes, the snow's shades, a patch's or a yard's edge, a shadow's, a lip's), the
              // texel takes whichever of the four nearest pixels is nearest the four blended there: their art-pixel steps
              // become slanting lines on the fine grid (r29, r30) (a wander by noise instead read as a wobble down the
              // long planes)
              vec2 tc = (T + 0.5) / 4.0 - 0.5, b0 = floor(tc), fr = tc - b0;
              vec4 A00 = texture2D(map, (b0 + 0.5) / ${SIZE.toFixed(1)}), A10 = texture2D(map, (b0 + vec2(1.5, 0.5)) / ${SIZE.toFixed(1)});
              vec4 A01 = texture2D(map, (b0 + vec2(0.5, 1.5)) / ${SIZE.toFixed(1)}), A11 = texture2D(map, (b0 + 1.5) / ${SIZE.toFixed(1)});
              shaded = shaded || shd(A00.a) || shd(A10.a) || shd(A01.a) || shd(A11.a);
              A00.rgb = lit(A00); A10.rgb = lit(A10); A01.rgb = lit(A01); A11.rgb = lit(A11);
              vec3 L = mix(mix(A00.rgb, A10.rgb, fr.x), mix(A01.rgb, A11.rgb, fr.x), fr.y) + (hq(T + 3.1) - 0.5) * 0.012;
              vec3 pk = c.rgb, e = c.rgb - L;
              float bd = dot(e, e);
              e = A00.rgb - L; if (soft(c, A00.rgb, A00.a) && dot(e, e) < bd) { pk = A00.rgb; bd = dot(e, e); }
              e = A10.rgb - L; if (soft(c, A10.rgb, A10.a) && dot(e, e) < bd) { pk = A10.rgb; bd = dot(e, e); }
              e = A01.rgb - L; if (soft(c, A01.rgb, A01.a) && dot(e, e) < bd) { pk = A01.rgb; bd = dot(e, e); }
              e = A11.rgb - L; if (soft(c, A11.rgb, A11.a) && dot(e, e) < bd) pk = A11.rgb;
              c.rgb = pk;
              if (c.a > 0.994 && c.a < 0.998) {
                // a range's face (marked by mountains()): broad planes at the art pixel, given the rock's grain on the
                // fine grid: strata, fine fractures a texel deep dipping across the face in broken runs, each with a lit
                // lip over it, and the stone's tooth; its snow only a soft grain
                float lum = dot(c.rgb, vec3(0.3, 0.59, 0.11));
                float tooth = (hq(T) - 0.5) * 0.07 + (vn(T * 0.35) - 0.5) * 0.09;
                if (lum < 0.6) {
                  float sy = T.y + T.x * 0.2 + vn(T / vec2(40.0, 18.0)) * 10.0 + vn(T / 7.0) * 1.4;
                  float k = mod(sy, 9.0);
                  if (vn(vec2(T.x / 7.0, floor(sy / 9.0) * 3.7)) > 0.5) c.rgb *= k < 1.0 ? 0.8 : k < 2.0 ? 1.08 : 1.0;
                  c.rgb *= 1.0 + tooth;
                } else c.rgb *= 1.0 + tooth * 0.4;
              } else if (n > 1.5) {
                float warm = c.r - c.g, olive = c.g - c.b, hi = max(c.r, max(c.g, c.b)), sat = hi - min(c.r, min(c.g, c.b));
                // where detail gathers: in patches, and more on a pixel darker than its neighbours (the sward's
                // shade, the soil's ruts) than on a lighter one
                float lum = dot(c.rgb, vec3(0.3, 0.59, 0.11));
                float shade = clamp((dot(X + Y + Xo + Yo, vec3(0.075, 0.1475, 0.0275)) - lum) * 12.0, -0.3, 0.3);
                float gather = smoothstep(0.3, 0.8, vn(T / 37.0) * 0.7 + vn(T / 11.0 + 40.0) * 0.3 + shade);
                if (warm < 0.04 && olive > 0.05) {
                  // the sward: tufts of two to four blades a texel wide fanning out, the middle tallest, lit tips
                  // over shaded stems, on a jittered grid
                  vec2 cell = floor(T / vec2(6.0, 5.0));
                  vec2 o = cell * vec2(6.0, 5.0) + floor(vec2(hq(cell + 1.3) * 4.0, hq(cell + 4.1) * 3.0)) + vec2(1.0, 3.0);
                  vec2 l = T - o;
                  if (hq(cell + 8.8) < gather * 0.75) {
                    float up = -l.y;
                    float mid = 3.0 + step(0.6, hq(cell + 2.9));
                    float lh = 2.0 + step(0.4, hq(cell + 5.5)) - step(0.8, hq(cell + 6.6)) * 2.0;
                    float rh = 2.0 + step(0.5, hq(cell + 7.4)) - step(0.85, hq(cell + 3.8)) * 2.0;
                    // a side blade leans out a texel above its second row
                    float x = l.x;
                    float hgt = x == 0.0 ? mid : (x == -1.0 && up < 2.0) || (x == -2.0 && up >= 2.0) ? lh : (x == 1.0 && up < 2.0) || (x == 2.0 && up >= 2.0) ? rh : 0.0;
                    if (hgt > 0.0 && up >= 0.0 && up < hgt) c.rgb = up >= hgt - 1.0 ? c.rgb * 1.08 + 0.012 : up == 0.0 ? c.rgb * 0.8 : c.rgb * 0.9;
                  }
                } else if (warm > 0.05) {
                  // soil: a pebble here and there, one to three texels lit over their shadow, and dark pits
                  vec2 cell = floor(T / 7.0);
                  vec2 o = cell * 7.0 + floor(vec2(hq(cell + 2.2), hq(cell + 5.7)) * 5.0);
                  vec2 l = T - o;
                  float w = floor(hq(cell + 3.3) * 3.0);
                  float pick = hq(cell + 9.1);
                  if (pick < gather * 0.45 && l.x >= 0.0 && l.x <= w) {
                    if (l.y == 0.0) c.rgb = c.rgb * 1.16 + 0.02;
                    else if (l.y == 1.0) c.rgb *= 0.8;
                  } else if (pick > 1.0 - gather * 0.3 && l == vec2(1.0, 1.0)) c.rgb *= 0.74;
                } else if (sat < 0.08 && hi > 0.55) {
                  // snow: short wind ripples, a lit crest over a blue-grey lee
                  vec2 cell = floor(T / vec2(10.0, 5.0));
                  vec2 o = cell * vec2(10.0, 5.0) + floor(vec2(hq(cell + 2.2) * 5.0, hq(cell + 5.7) * 3.0));
                  vec2 l = T - o;
                  float len = 3.0 + floor(hq(cell + 7.7) * 3.0);
                  if (hq(cell + 9.1) < 0.45 && l.x >= 0.0 && l.x < len) {
                    if (l.y == 0.0) c.rgb = min(vec3(1.0), c.rgb * 1.04 + 0.015);
                    else if (l.y == 1.0 && l.x > 0.0) c.rgb *= vec3(0.93, 0.95, 0.98);
                  }
                }
              }
            }
            if (shaded) {
              // the shadow's oval at the texel: how much of the pixels within a pixel and a half are in it (the 1×
              // stamp's dithered rim blends to a half), solid within, and a texel or two of half shade at its edge
              vec2 tc = (T + 0.5) / 4.0 - 0.5, b0 = floor(tc);
              float cov = 0.0, ws = 0.0;
              for (int j = -1; j <= 2; j++)
                for (int i = -1; i <= 2; i++) {
                  vec2 q = b0 + vec2(float(i), float(j)), d = abs(tc - q);
                  float w = max(0.0, 1.5 - d.x) * max(0.0, 1.5 - d.y);
                  if (w > 0.0 && shd(texture2D(map, (q + 0.5) / ${SIZE.toFixed(1)}).a)) cov += w;
                  ws += w;
                }
              cov /= ws;
              if (cov > 0.6) c.rgb *= SHK;
              else if (cov > 0.4) c.rgb *= sqrt(SHK);
            }
          } else if (dFdx(uv.x) * ${SIZE.toFixed(1)} < 0.75) {
            // the frame draws 2 texels a ground pixel (Renderer.density 2, beside the 2× sprites): give the ground
            // that detail from its own colours, no repaint. Each quarter of a pixel looks at the neighbours on its
            // side: where those two agree and this pixel doesn't, the quarter takes theirs (EPX), so a stepped
            // edge reads as a 2px diagonal; and a few quarters take a like neighbour's colour, so grass and dirt
            // break into 2px grain instead of 4px blocks
            vec2 t = uv * ${SIZE.toFixed(1)};
            vec2 p = floor(t);
            vec2 s = sign(fract(t) - 0.5);
            vec4 XA = texture2D(map, (p + vec2(s.x, 0.0) + 0.5) / ${SIZE.toFixed(1)});
            vec4 YA = texture2D(map, (p + vec2(0.0, s.y) + 0.5) / ${SIZE.toFixed(1)});
            vec3 X = XA.rgb, Y = YA.rgb;
            vec3 Xo = texture2D(map, (p - vec2(s.x, 0.0) + 0.5) / ${SIZE.toFixed(1)}).rgb;
            vec3 Yo = texture2D(map, (p - vec2(0.0, s.y) + 0.5) / ${SIZE.toFixed(1)}).rgb;
            vec3 dxy = X - Y, dxe = X - c.rgb, dyx = Y - Xo, dxy2 = X - Yo;
            const float near = 0.0025;
            vec3 own = c.rgb;
            if (dot(dxy, dxy) < near && dot(dxe, dxe) > near * 1.5 && dot(dyx, dyx) > near && dot(dxy2, dxy2) > near) c.rgb = X;
            else {
              vec2 q = floor(t * 2.0);
              float r = h(q + 0.37);
              vec3 n = r < 0.11 ? X : Y;
              vec3 dn = n - c.rgb;
              if (r < 0.22 && dot(dn, dn) < 0.012) c.rgb = n;
            }
            // where tones meet, the edge the frame at 4 texels a pixel draws (the contour there), at half its grain: the
            // contour taken at this texel's four fine texels, which share their four nearest pixels, and the one nearest
            // their mean kept, as the sprites' half level keeps a texel of its own (r32: left at the art pixel, every edge
            // stepped in 2-texel stairs below 4×)
            // (the four are this pixel, its side neighbours X and Y and the one diagonal between them, D: the fine texels
            // lie an eighth and three eighths of a pixel toward them)
            vec4 DA = texture2D(map, (p + s + 0.5) / ${SIZE.toFixed(1)});
            // (only toward a neighbour of another tone, not the sward's mottle: elsewhere the grain above stands, and the
            // texel is spared the work)
            vec4 oc = vec4(own, c.a);
            vec3 ex = X - own, ey = Y - own, ed = DA.rgb - own;
            bool sx = dot(ex, ex) > 0.006 && soft(oc, X, XA.a), sy = dot(ey, ey) > 0.006 && soft(oc, Y, YA.a),
              sd = dot(ed, ed) > 0.006 && soft(oc, DA.rgb, DA.a);
            if (sx || sy || sd) {
              // (of the four, the one nearest this pixel's middle keeps its colour all but always, so the texel turns
              // where the two across it agree on another: two picks, not four)
              vec2 T2 = floor(t * 2.0) * 2.0, o = step(0.0, s);
              vec3 k1 = cpick(T2 + vec2(o.x, 1.0 - o.y), own, X, Y, DA.rgb, sx, sy, sd);
              vec3 k2 = cpick(T2 + vec2(1.0 - o.x, o.y), own, X, Y, DA.rgb, sx, sy, sd);
              vec3 e = k1 - k2, f = k1 - own;
              if (dot(e, e) == 0.0 && dot(f, f) > 0.0) c.rgb = k1;
            }
          }
          gl_FragColor = vec4(c.rgb, 1.0);
        }`,
    });
    const g = new THREE.PlaneGeometry(WORLD, WORLD);
    g.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.position.set(WORLD / 2, 0, WORLD / 2);
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
  }

  // ---- field sampling -------------------------------------------------------

  private tileVal(tx: number, tz: number, f: (g: Ground, i: number) => number) {
    tx = Math.max(0, Math.min(N - 1, tx));
    tz = Math.max(0, Math.min(N - 1, tz));
    const i = tz * N + tx;
    return f(this.map.ground[i] as Ground, i);
  }

  /** Bilinear blend of a per-tile value at a pixel. */
  private field(px: number, py: number, f: (g: Ground, i: number) => number) {
    const u = px / TPX - 0.5,
      v = py / TPX - 0.5;
    const x0 = Math.floor(u),
      y0 = Math.floor(v);
    const fx = u - x0,
      fy = v - y0;
    const a = this.tileVal(x0, y0, f),
      b = this.tileVal(x0 + 1, y0, f),
      c = this.tileVal(x0, y0 + 1, f),
      d = this.tileVal(x0 + 1, y0 + 1, f);
    const sx = fx * fx * (3 - 2 * fx),
      sy = fy * fy * (3 - 2 * fy);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }

  private noise(arr: Float32Array, px: number, py: number) {
    // wrap: callers sample at scaled or offset coordinates that run past the table on a big map
    // (an out-of-range read was NaN, and painted whole mountain ranges black)
    // (the modulo only when out of range: this is the painter's hottest call)
    if (px < 0 || px >= NL) px = ((px % NL) + NL) % NL;
    if (py < 0 || py >= NL) py = ((py % NL) + NL) % NL;
    const u = px * 0.25,
      v = py * 0.25;
    const x = u | 0,
      y = v | 0;
    const fx = u - x,
      fy = v - y;
    const i = y * NG + x;
    return arr[i] + (arr[i + 1] - arr[i]) * fx + (arr[i + NG] - arr[i]) * fy + (arr[i] - arr[i + 1] - arr[i + NG] + arr[i + NG + 1]) * fx * fy;
  }

  /** High-ground brightening for the pixel being painted (0 lowland … 1 plateau). */
  private lift = 0;
  /** Darken the next painted pixel (cast shadow at a cliff's foot). */
  private shadowNext = 0;
  /** Graded colours, memoised: the terrain uses a few thousand distinct colours at most. */
  private graded = new Map<number, [number, number, number]>();
  /** The map's theme (terrainPalette THEMES), null for the forest; its colours memoised (by the colour it is given). */
  private tone: Tone | null = null;
  /** Whether heather grows here (the green maps). */
  private heath = true;
  private toned = new Map<number, number>();
  /** The sward's ramps: the Vale's own on the forest theme, the pack's greens under every other theme's tone. */
  private sward = { grass: GRASS, dry: DRY, lush: LUSH };
  /** While set, the theme leaves what is painted alone (a vent's fire must stay fire). */
  private untoned = false;
  /** The Hearth's melt stands where water would (the volcanic theme). */
  private lava = false;
  /**
   * Melt, drawn for itself rather than as recoloured water (whose depth ramp and ripple dashes made
   * an orange lake with white specks): plates of dark crust, each lit along its upper-left edge, melt glowing in
   * the cracks between them and at the shore. A broad heat runs under it: where it runs hot the cracks open wide
   * and bright and the crust breaks up into rafts on open melt; where it cools they pinch to dull red hairlines and
   * shut. (Every crack one width, on plates of one straight-edged grid, with every tenth plate a flat orange pool,
   * read as stained glass.)
   */
  private lavaAt(px: number, py: number, shore: boolean): [number, number, number] {
    const CRUST = [0x231c19, 0x2e2520, 0x3c3029, 0x4e3f34];
    const GLOW = [0x5a1a0c, 0x9a3412, 0xd0661c, 0xe89838];
    if (shore) return rgb(GLOW[hash2(px >> 1, py >> 1, 71) < 0.5 ? 2 : 3]);
    // (warped, so the plates' edges bend; large plates: small even ones tiled into a snakeskin)
    const u = (px + (this.noise(this.noiseA, px * 0.12 + 500, py * 0.12) - 0.5) * 14) / 17,
      v = (py + (this.noise(this.noiseB, px * 0.12, py * 0.12 + 500) - 0.5) * 10) / 12;
    const cu = Math.floor(u),
      cv = Math.floor(v);
    let d1 = 9,
      d2 = 9,
      id = 0,
      ox = 0,
      oy = 0;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const gx = cu + i,
          gy = cv + j;
        const qx = gx + hash2(gx, gy, 72),
          qy = gy + hash2(gx, gy, 73);
        const dd = (u - qx) ** 2 + (v - qy) ** 2;
        if (dd < d1) {
          d2 = d1;
          d1 = dd;
          id = gx * 7919 + gy;
          ox = u - qx;
          oy = v - qy;
        } else if (dd < d2) d2 = dd;
      }
    const gap = Math.sqrt(d2) - Math.sqrt(d1);
    // hotter the further in from the shore (tiles of depth), wandering
    const deep = this.field(px, py, (_g, i) => Math.min(6, this.depth[i]));
    const heat = Math.min(0.9, 0.32 + deep * 0.12) + (this.noise(this.noiseB, px * 0.07 + 800, py * 0.07 + 800) - 0.5) * 0.35;
    // open melt where it runs hottest, a plate here and there melted through among the rafts, a darker skin
    // drawn across it in streaks where it cools (flat, it read as a yolk)
    if (heat > 0.62 && hash2(id, 1, 74) < 0.22 + (heat - 0.62) * 1.2) {
      const skin = this.noise(this.noiseA, px * 0.5 + 90, py * 1.1) + (hash2(px >> 1, py, 76) - 0.5) * 0.1;
      return rgb(GLOW[skin > 0.66 ? 1 : skin > 0.42 || gap < 0.08 ? 2 : 3]);
    }
    // cracks open with the heat and pinch shut where it cools, their width wandering along them
    const w = 0.006 + 0.1 * Math.max(0, heat - 0.25) + (this.noise(this.noiseA, px * 0.3 + 300, py * 0.3) - 0.5) * 0.03;
    if (gap < w) return rgb(GLOW[gap < w * 0.4 && heat > 0.45 ? 3 : heat > 0.4 ? 2 : 1]);
    // the crust's lip warmed dull red beside a crack that is open
    if (gap < w + 0.035 && w > 0.02) return rgb(GLOW[0]);
    // crust: lit toward its upper left, a little texture, the colder plates darker
    const lit = -ox * 0.8 - oy * 0.9 + (hash2(px >> 1, py >> 1, 75) - 0.5) * 0.4 - (0.4 - heat) * 0.5;
    return rgb(CRUST[lit > 0.45 ? 3 : lit > 0.05 ? 2 : lit > -0.4 ? 1 : 0]);
  }
  /** What the next pixels are part of, for the theme: open ground, or (while a tree is stamped) a crown. */
  private kind: ToneKind = 0;
  /** Write a colour from the dark terrain palette as is (it is already graded). */
  private putRaw(px: number, py: number, c: number, water = false) {
    this.put(px, py, c, water, false, true);
  }
  private put(px: number, py: number, c: number, water = false, foam = false, raw = false) {
    const o = (py * SIZE + px) * 4,
      v = this.colourOf(px, py, c, water, foam, raw);
    this.data[o] = v >> 16;
    this.data[o + 1] = (v >> 8) & 255;
    this.data[o + 2] = v & 255;
    // (melt is not water to the shader: no surf, sway or glints over the crust)
    this.data[o + 3] = water && this.lava ? 255 : foam ? 244 : water ? 250 : 255;
  }

  /** A colour as `put` writes it at a pixel: graded (unless raw), shadowed, lifted and toned. */
  private colourOf(px: number, py: number, c: number, water: boolean, foam: boolean, raw: boolean) {
    let r: number, g: number, b: number;
    if (raw) [r, g, b] = rgb(c);
    else {
      // every pack colour is pulled into the muted, naturalistic look (ART-DIRECTION.md)
      const k = c * 2 + (water ? 1 : 0);
      let v = this.graded.get(k);
      if (!v) this.graded.set(k, (v = terrainGrade(c, water)));
      [r, g, b] = v;
    }
    if (this.shadowNext) {
      // (a strength, so a shadow can fade in a few solid tones instead of a 50% checker)
      const k = this.shadowNext;
      this.shadowNext = 0;
      r *= 1 - 0.38 * k;
      g *= 1 - 0.34 * k;
      b *= 1 - 0.26 * k;
    }
    if (this.lift > 0 && !water && !this.tone) {
      // high ground is sun-dried: warmer, so the two levels read apart (at the same hue, a lighter plateau still read
      // as the same field as the lowland), by hue and not by light: a quarter lighter, every start's plateau was a pale
      // lime sheet above its own army, and the screen grade dulls only green, so the warmer sward already reads lighter
      r = r * (1 + this.lift * 0.06);
      g = g * (1 - this.lift * 0.06);
      b = b * (1 - this.lift * 0.14);
    } else if (this.lift > 0 && !water) {
      // (a theme's tone maps by value, so there high ground still parts from the lowland by light)
      r = Math.min(255, r * (1 + this.lift * 0.3) + this.lift * 5);
      g = Math.min(255, g * (1 + this.lift * 0.22) + this.lift * 3);
      b = Math.min(255, b * (1 + this.lift * 0.06) + this.lift * 1);
    }
    if (water && this.lava) [r, g, b] = this.lavaAt(px, py, foam);
    else if (this.tone && !this.untoned) {
      // last, so the theme sees the plateau's light and the cliff's shadow as value, not as a warmer green
      const kind = water ? 1 : this.kind;
      const key = (((r & 255) << 16) | ((g & 255) << 8) | (b & 255)) * 4 + kind;
      let t = this.toned.get(key);
      if (t === undefined) {
        const [tr, tg, tb] = this.tone(r & 255, g & 255, b & 255, kind);
        if (this.toned.size > 1 << 18) this.toned.clear();
        this.toned.set(key, (t = (tr << 16) | (tg << 8) | tb));
      }
      r = t >> 16;
      g = (t >> 8) & 255;
      b = t & 255;
    }
    return ((r & 255) << 16) | ((g & 255) << 8) | (b & 255);
  }

  // ---- painting -------------------------------------------------------------

  /** `soften` false leaves the canopy's seams for the caller to soften over a larger rect (a strip of an edit). */
  private repaint(R: Rect, soften = true) {
    const m = this.map;
    for (let y = R.y0; y < R.y1; y++)
      for (let x = R.x0; x < R.x1; x++) {
        const tx = x >> 4,
          tz = y >> 4;
        const nf = this.near[tz * N + tx];
        this.lift = 0;
        // wavy edges, stepped on a 2px grid like the pack's own coastlines
        // edges follow smooth, low-frequency curves (clean pixel lines, not ragged noise)
        const jit = (this.noise(this.noiseB, x * 0.7, y * 0.7) - 0.5) * 0.55 + (this.noise(this.noiseA, x * 0.35, y * 0.35) - 0.5) * 0.12;
        // the shore is sampled through a gentle warp (about a third of a tile) so coastlines bend
        // instead of notching on the 16px grid
        const w = nf & F.water ? this.shore(x, y, jit) : 0;
        // a bridge is painted over its banks as well as the water, so its ends rest on the land
        const br = nf & F.bridge ? this.bridgeAt(x, y, w > 0.5) : -1;
        if (br >= 0) {
          this.putRaw(x, y, br);
          continue;
        }
        if (w > 0.5) {
          if (br === -2) this.shadowNext = 1; // the deck's shadow on the water beside it
          if (nf & F.ice) {
            // (ice fills the water's own smooth outline wherever it lies near: on the tile grid its edge sawed)
            const ic = this.field(x, y, (g) => (g === Ground.Ice ? 1 : 0));
            if (ic > 0.08) {
              this.putRaw(x, y, this.iceAt(x, y, w - 0.5));
              continue;
            }
          }
          // domain-warped so depth contours and currents meander instead of stepping on the tile grid
          const qx = Math.round(Math.max(0, Math.min(SIZE - 1, x + (this.noise(this.noiseA, x * 0.25 + 40, y * 0.25) - 0.5) * 26))),
            qy = Math.round(Math.max(0, Math.min(SIZE - 1, y + (this.noise(this.noiseB, x * 0.25, y * 0.25 + 40) - 0.5) * 26)));
          const shore = this.field(qx, qy, (_g, i) => Math.min(7, this.depth[i]));
          const e = w - 0.5;
          // depth bands: foam, shallows, water, deep
          // depth bands with ordered-dither seams instead of stair steps
          // (dithered in 2px clusters: a 1px checker between bands read as a screen door at 3x)
          const dv = shore + (bayer(x >> 1, y >> 1) - 0.5) * 0.9;
          let band = dv < 2.2 ? 1 : dv < 3.4 ? 2 : dv < 5 ? 3 : 4;
          // currents: drifting patches one shade lighter or darker, stepped on a 2px grid
          if (band >= 2) {
            const cur = this.noise(this.noiseB, (qx & ~1) * 0.9 + 20, (qy & ~1) * 1.6 + 20);
            // dithered seams, like the depth bands, so patches never show a hard stepped edge
            const cv = cur + (bayer(x, y) - 0.5) * 0.12;
            if (cv > 0.66 && band > 2) band -= 1; // currents never lift open water to the shallows tone
            else if (cv < 0.3 && band < 4) band += 1;
          }
          // a ford runs pale and shallow, its stepping stones breaking the surface
          const ff = nf & F.ford ? this.field(x, y, (g) => (g === Ground.Ford ? 1 : 0)) + jit * 0.6 : 0;
          if (ff > 0.5) {
            band = Math.min(band, ff > 0.62 ? 1 : 2);
            // stepping stones: flat slabs, one per 7×6 cell, each its own size and place in the cell (one
            // slab size on a fixed grid read as tiling), a pale wet top and a dark waterline below,
            // only where the ford is shallowest (scattered dashes read as glitter)
            // (fewer and bigger, one per 10×8 cell: small ones everywhere read as confetti)
            const sx = Math.floor(x / 10),
              sy = Math.floor(y / 8);
            if (ff > 0.66 && hash2(sx, sy, 63) < 0.45) {
              const sw = 4 + Math.floor(hash2(sx, sy, 64) * 4),
                sh = hash2(sx, sy, 65) < 0.45 ? 3 : 4;
              const lx = x - sx * 10 - Math.floor(hash2(sx, sy, 66) * (10 - sw)),
                ly = y - sy * 8 - Math.floor(hash2(sx, sy, 67) * (8 - sh));
              if (lx >= 0 && lx < sw && ly >= 0 && ly < sh && !((lx === 0 || lx === sw - 1) && ly === 0)) {
                this.putRaw(x, y, ly === sh - 1 ? HIGH.cliff[0] : ly === 0 ? HIGH.cliffLip[1] : HIGH.cliffLip[0]);
                continue;
              }
            }
          }
          // e saturates near 0.5 inside water: keep these thresholds well below it
          if (e < 0.16) band = 0;
          else if (e < 0.24 && band > 1) band = 1;
          // the dark water ramp: band 1 shallows … band 4 deep (band 0 is the surf, below)
          const WD = WATER.depth;
          let wc = WD[Math.max(0, Math.min(3, band - 1))];
          // wavelets: contours of a noise field stretched along x, so they run as long thin swells,
          // broken into dashes; a lit crest with its trough a row below
          if (band >= 2) {
            const wv = (yy: number) => this.noise(this.noiseA, x * 0.45 + 900, yy * 2.2) * 7 + this.noise(this.noiseB, x * 0.2, yy * 0.6) * 2;
            const f0 = wv(y),
              f1 = wv(y - 1);
            const brk = hash2(x >> 3, y >> 1, 71) < 0.55;
            if (brk && Math.floor(f0) !== Math.floor(f1) && f0 > f1) wc = WD[Math.max(0, band - 2)];
            else if (brk && Math.floor(wv(y - 2)) !== Math.floor(f1) && f1 > wv(y - 2)) wc = WD[Math.min(3, band)];
          }
          // the surf rim is bright white foam, edged by the pale shallows
          if (band === 0) {
            // a 2-3px foam band hugging the shore, broken into clumps, over darker shallows
            // foam laps 2-3px out from the beach in broken white clumps
            // a broad surf: a solid white lip, then broken foam clumps over pale surf-churned shallows
            const clump = hash2(x >> 1, y >> 1, 83);
            // (the lip broken into dashes along the shore: one unbroken line ran round every bank)
            const foam = (e < 0.075 || (e < 0.16 && clump < 0.5 - (e - 0.075) * 4)) && hash2((x + (y >> 2)) >> 2, y >> 3, 84) < 0.7;
            wc = foam ? WATER.foam[e < 0.075 ? 0 : 1] : e < 0.11 ? WD[0] : WD[1];
          }
          this.put(x, y, wc, true, band === 0 && e < 0.11, true);
          // the bank mirrored in the water south of it: a dark band fading out over ~12px, greener
          // under trees (stepped by the dither, so it reads as pixel art, not an airbrush)
          if (band >= 1 && br === -1) {
            for (let k = 2; k <= 12; k += 2)
              if (this.sf(this.soft.water, x, y - k - 4) < 0.35) {
                if (bayer(x, y) < 1.1 - k / 12) {
                  const o = (y * SIZE + x) * 4;
                  const wood = m.trees[Math.max(0, (y - k - 8) >> 4) * N + tx];
                  this.data[o] *= wood ? 0.6 : 0.72;
                  this.data[o + 1] *= wood ? 0.78 : 0.75;
                  this.data[o + 2] *= wood ? 0.62 : 0.8;
                }
                break;
              }
          }
          continue;
        }
        const e = 0.5 - w;
        // the land just above the strand is wet and darker, fading back over a few pixels
        if (e >= 0.2 && e < 0.3) this.shadowNext = e < 0.24 ? 0.45 : e < 0.27 ? 0.28 : 0.12;
        if (e < 0.2 && nf & F.dirt && this.sf(this.soft.dirt, x, y) > 0.42) {
          // a road runs on into the water as churned wet mud (a strip of sand across it cut it off)
          this.put(x, y, e < 0.08 ? DIRT[0] : hash2(x >> 1, y >> 1, 87) < 0.5 ? DIRT[0] : DIRT[1]);
          continue;
        }
        if (e < 0.2) {
          // dark wet sand at the waterline, dry sand above it
          // a narrow, dark strand: wet sand at the waterline, dull sand above (no bright outline)
          this.putRaw(x, y, e < 0.07 ? GROUND.wetSand[hash2(x, y, 74) < 0.5 ? 0 : 1] : GROUND.sand[hash2(x, y, 75) < 0.5 ? 0 : 1]);
          continue;
        }
        // (blended across tile edges, so where high ground meets low ground by a ramp there's no seam)
        if (nf & F.level) {
          // averaged over ±12px, so where a ramp meets the lowland the light fades instead of
          // stopping on a straight tile edge
          this.lift = this.sf(this.soft.level, x, y);
        } else this.lift = 0;
        // cliffs: where high ground drops away, a rock face (south-facing) or a rocky rim
        // cliffs, from a smoothed "plateau interior" field H so edges follow curves, not the grid:
        // under a south edge the band of cliff tiles is a rock face; elsewhere it is a scree slope
        if (nf & F.cliff) {
          const c = this.cliffPx(x, y, tx, tz, jit);
          if (c >= 0) {
            this.put(x, y, c & 0xffffff, false, false, c >= RAW);
            continue;
          }
        }
        // the massif's outline averaged over ±8px: a mountain's foot curves instead of stepping by tiles
        const rock = nf & F.rock ? this.sf(this.soft.rock, x, y) * 0.6 + this.field(x, y, (g) => (g === Ground.Rock ? 1 : 0)) * 0.4 + jit : 0;
        if (rock > 0.5) {
          // where the massif proper begins: tile distance averaged over ±10px and roughened, so its
          // foot is a ragged, curving line instead of following the tile grid in square steps
          const rd = this.sf(this.soft.rockDist, x, y) + (this.noise(this.noiseA, x * 1.3 + 90, y * 1.3) - 0.5) * 1.4;
          if (rd > 1.6) {
            // mountain: a height field (distance into the massif, roughened by ridged noise),
            // lit from the upper left, with crags and snow on the high peaks
            // the massif's ground between crags: dark scree in soft 2×2 clusters (the crags themselves
            // are stamped in props())
            const MT = HIGH.mountain;
            const hc = hash2(x >> 1, y >> 1, 87);
            const c = hc < 0.12 ? MT[0] : hc > 0.88 ? MT[3] : MT[hash2(x >> 2, y >> 2, 88) < 0.5 ? 1 : 2];
            this.putRaw(x, y, c);
            continue;
          }
          // stony ground under the boulders: speckled grey-brown grit, no tile seams or ink lines
          // (in 2px clumps: per pixel it read as a grey checker dithered into the grass)
          const hg = hash2(x >> 1, y >> 1, 66);
          this.put(x, y, hg < 0.18 ? 0x5e5a50 : hg > 0.86 ? 0x8e887a : hash2(x >> 1, y >> 1, 67) < 0.5 ? 0x74705f : 0x6c6858);
          continue;
        }
        const mf =
          nf & F.marsh
            ? (() => {
                // (and a fine warp over it, so the bank wanders in bays and spits a few pixels across: on the broad warp alone
                // the bog was one dark blob with a smooth outline)
                const mx = x + (this.noise(this.noiseA, x * 0.3 + 31, y * 0.3) - 0.5) * 22 + (this.noise(this.noiseA, x * 0.75 + 171, y * 0.75 + 619) - 0.5) * 18 + (this.noise(this.noiseA, x * 1.7 + 51, y * 1.7 + 9) - 0.5) * 6,
                  my = y + (this.noise(this.noiseB, x * 0.3, y * 0.3 + 57) - 0.5) * 22 + (this.noise(this.noiseA, x * 0.75 + 733, y * 0.75 + 87) - 0.5) * 18 + (this.noise(this.noiseA, x * 1.7 + 377, y * 1.7 + 263) - 0.5) * 6;
                // a bog's edge is a curve, not a tile staircase
                return this.sf(this.soft.marsh, mx, my) * 0.6 + this.field(Math.max(0, Math.min(SIZE - 1, mx)), Math.max(0, Math.min(SIZE - 1, my)), (g) => (g === Ground.Marsh ? 1 : 0)) * 0.4 + jit;
              })()
            : 0;
        // the bog's edge: one line moved in and out by a clumped noise, so tussocks of marsh sward stand out in the
        // meadow and tongues of the meadow reach into the bog (on the field alone the edge was one smooth curve; a rim
        // and a tongue cut apart left a dark ribbon between them)
        const clump = mf > 0.2 ? (this.noise(this.noiseB, x * 0.55 + 61, y * 0.55 + 19) - 0.5) * 2 + (this.noise(this.noiseA, x * 1.5 + 401, y * 1.5 + 23) - 0.5) * 1.2 : 0;
        const rim = mf > 0.2 && mf > 0.5 + clump * 0.22 && mf <= 0.5;
        if (mf > 0.2 && mf > 0.5 + clump * 0.22) {
          // bog: an olive, tussocky sward with small dark pools and clumps of reeds
          // (small pools at the margin too, where the ground first goes soft)
          const pool = this.noise(this.noiseA, x * 1.6 + 300, y * 1.6) + (mf - 0.5) * 0.25 + (mf < 0.62 ? (0.62 - Math.max(0.42, mf)) * 0.35 : 0);
          // a calm olive sward (per-pixel noise made a dark carpet) with sparse 2×2 tussocks, the ones out in the meadow
          // a step lighter (a lighter band all round its margin drew a halo)
          const MH = HIGH.marsh;
          const tus = hash2(x >> 1, y >> 1, 68);
          const tone = this.noise(this.noiseB, x * 1.4 + 70, y * 1.4) + (bayer(x, y) - 0.5) * 0.08 + (rim ? (0.5 - mf) * 0.8 : 0);
          let c = tus < 0.07 ? MH[3] : tus > 0.93 ? MH[0] : MH[tone < 0.5 ? 1 : tone < 0.72 ? 2 : 3];
          // pools sunk in the bog, not lying on it: the bank's shadow across the water under their north edge, grey sky
          // in the open water with a streak of sheen, a ring of dark wet mud round them (a lit north rim over a dark
          // south one read as stones)
          const poolUp = this.noise(this.noiseA, x * 1.6 + 300, (y - 2) * 1.6) + (mf - 0.5) * 0.25 + (mf < 0.62 ? (0.62 - Math.max(0.42, mf)) * 0.35 : 0);
          if (pool > 0.75) {
            const MP = HIGH.marshPool;
            c = poolUp <= 0.75 ? MP[0] : pool > 0.81 && ((y & 3) !== 1 || hash2(x >> 2, y >> 2, 76) < 0.5) ? MP[2] : MP[1];
          } else if (pool > 0.735) c = GROUND.mud[1];
          // the wet ground round the pools catches the sky in short streaks
          else if (pool > 0.6 && (y & 3) === 2 && hash2(x >> 2, y >> 2, 78) < 0.3) c = HIGH.marshPool[1];
          // wet mud showing through here and there along the margin, in clumps (a lit lip and a mud strip all the way
          // round drew the bog's outline as a line)
          else if (mf <= 0.58 && !rim && hash2(x >> 1, y >> 1, 77) < 0.3) c = GROUND.mud[hash2(x >> 1, y >> 1, 79) < 0.5 ? 2 : 3];
          else {
            // reeds grow in clumps: stems only where a slow noise is high, at hashed (not gridded) spots, thickest
            // along the bog's edge
            if (this.noise(this.noiseA, x * 2 + 510, y * 2) > (mf < 0.62 ? 0.5 : 0.62)) {
              const cell = hash2(x >> 2, y >> 3, 70);
              const sx = (x & 3) === Math.floor(cell * 4) && cell < 0.55;
              const sy = (y & 7) - Math.floor(hash2(x >> 2, y >> 3, 71) * 3);
              if (sx && sy >= 0 && sy < 4) c = HIGH.reed[sy === 0 ? 1 : 0];
            }
          }
          this.putRaw(x, y, c);
          continue;
        }
        // 2px-cluster rag on the earth line
        // the earth field is sampled through a slow domain warp (up to ~half a tile) so its edge
        // bends into organic curves instead of following the 16px tile staircase
        let dirt = 0,
          road = 0,
          worn = false,
          grown = false;
        if (nf & F.dirt) {
          // (and a fine warp, a few pixels: where the field is steep, a clearing's edge stayed a smooth polygon whatever
          // was added to its value)
          const fwx = (this.noise(this.noiseA, x * 1.3 + 71, y * 1.3 + 19) - 0.5) * 7,
            fwy = (this.noise(this.noiseA, x * 1.3 + 913, y * 1.3 + 457) - 0.5) * 7;
          const dwx = Math.max(0, Math.min(SIZE - 1, x + (this.noise(this.noiseA, x * 0.3 + 31, y * 0.3) - 0.5) * 22 + fwx)),
            dwy = Math.max(0, Math.min(SIZE - 1, y + (this.noise(this.noiseB, x * 0.3, y * 0.3 + 57) - 0.5) * 22 + fwy));
          // averaged over ±6px so a diagonal road runs as a band, not a staircase
          road = this.sf(this.soft.dirt, dwx, dwy) * 0.6 + this.field(dwx, dwy, (g) => (g === Ground.Dirt ? 1 : 0)) * 0.4;
          // trodden ground round buildings: blurred and warped a little (it stays on the footprint), so
          // a yard is a scuffed blot, not a rounded rectangle
          // (a lane is a tile wide: warped as far as a road, and as ragged, a lane swelled to three tiles and closed the
          // sward between buildings)
          const wx = Math.max(0, Math.min(SIZE - 1, x + (this.noise(this.noiseB, x * 0.5 + 311, y * 0.5) - 0.5) * 12 + fwx * 0.6)),
            wy = Math.max(0, Math.min(SIZE - 1, y + (this.noise(this.noiseA, x * 0.5, y * 0.5 + 97) - 0.5) * 12 + fwy * 0.6));
          // (and a slow wobble a few pixels deep: a yard along a row of footings ran ruler-straight for tiles)
          const wear =
            (this.sf(this.soft.wear, wx, wy) * 0.6 + this.field(wx, wy, (_g, i) => this.wear[i]) * 0.4) * 1.12 +
            (this.noise(this.noiseB, x * 0.9 + 37, y * 0.9 + 211) - 0.5) * 0.18 +
            (this.noise(this.noiseA, x * 0.45 + 905, y * 0.45 + 311) - 0.5) * 0.34;
          worn = wear > road;
          dirt = Math.max(road + jit, wear + jit * 0.35);
          // a living building's moss against trodden earth (its paths, ground trodden before it grew): the mat's own
          // softened field read through a slow warp of a tile or two, against a ragged threshold, so the two meet in
          // tongues (read off the tile, a path's end met the mat in a square notch)
          // (only near a mat: the yards of every other people skip it)
          if (worn && this.soft.grown[Math.floor(wy / TPX) * N + Math.floor(wx / TPX)] > 0) {
            const gx = wx + (this.noise(this.noiseA, x * 0.12 + 733, y * 0.12 + 19) - 0.5) * 72,
              gy = wy + (this.noise(this.noiseB, x * 0.12 + 41, y * 0.12 + 977) - 0.5) * 72;
            const gs = this.sf(this.soft.grown, gx, gy);
            grown = gs > 0.1 && (gs > 0.9 || gs + (this.noise(this.noiseA, x * 0.3 + 1501, y * 0.3 + 93) - 0.5) * 0.8 + (this.noise(this.noiseA, x * 0.9 + 1701, y * 0.9 + 33) - 0.5) * 0.15 + (hash2(x >> 1, y >> 1, 425) - 0.5) * 0.08 > 0.5);
          }
        }
        const hb = hash2(x, y, 77),
          hc = hash2(x >> 1, y >> 1, 77);
        // bare earth where the sward has worn through, in broad patches: the same earth as a road's, with its edge and
        // mottle (painted over the grass as a flat fill in a flat ring, it read as a cut-out blob, the worst on screen),
        // but never on a wood's floor
        const bare = this.noise(this.noiseB, x * 0.21 + 820, y * 0.21 + 640);
        let bareOnly = false;
        if (bare > 0.77 && 0.5 + (bare - 0.8) * 6 > dirt && !(nf & F.trees && this.sf(this.soft.wood, x, y + 2) + jit * 0.5 > 0.55)) {
          dirt = 0.5 + (bare - 0.8) * 6;
          worn = false;
          bareOnly = true;
        }
        // the earth's line, ragged: a fine wobble and 2px clumps on top of the broad warp, so the edge breaks into
        // bites, crumbs and stray clods (a smooth contour with even rim bands read as a vector blob, the user's
        // "too geometric" note, 2026-12-08)
        let de = dirt,
          slope = 0;
        if (dirt > 0.34 && dirt < 0.68) {
          // (a bare patch takes the wobble alone: where its field only just tops the line over a wide stretch, 2px clumps
          // sprayed crumbs across all of it)
          de += (this.noise(this.noiseA, x * 2.2 + 505, y * 2.2 + 303) - 0.5) * 0.15 + (bareOnly ? 0 : (hash2(x >> 1, y >> 1, 401) - 0.5) * 0.04);
          // which way the earth runs at this edge: lying below the sward (north rim) or above it (south rim)
          slope = bareOnly
            ? (this.noise(this.noiseB, x * 0.21 + 820, (y + 3) * 0.21 + 640) - this.noise(this.noiseB, x * 0.21 + 820, (y - 3) * 0.21 + 640)) * 6
            : worn
              ? this.sf(this.soft.wear, x, y + 3) - this.sf(this.soft.wear, x, y - 3)
              : this.sf(this.soft.dirt, x, y + 3) - this.sf(this.soft.dirt, x, y - 3);
        }
        // a living building's ground: a moss mat threaded with roots, grown out from it and feathering into the sward in
        // clumps (a trodden-earth yard was cut round it like any hall's)
        if (grown) {
          // (spreading in lobes: on the yard's own field the mat kept the footprint's rectangle)
          const gx = Math.max(0, Math.min(SIZE - 1, x + (this.noise(this.noiseA, x * 0.35 + 211, y * 0.35 + 5) - 0.5) * 44)),
            gy = Math.max(0, Math.min(SIZE - 1, y + (this.noise(this.noiseA, x * 0.35 + 17, y * 0.35 + 433) - 0.5) * 44));
          const g0 = this.sf(this.soft.wear, gx, gy) * 1.15 + jit - 0.38;
          // its edge frays in bites and 2px clumps, and cushions of moss stray out into the sward
          const t = g0 + (this.noise(this.noiseA, x * 1.5 + 401, y * 1.5 + 23) - 0.5) * 0.14 + (this.noise(this.noiseA, x * 3 + 77, y * 3 + 9) - 0.5) * 0.08 + (hash2(x >> 1, y >> 1, 420) - 0.5) * 0.06;
          // the moss grows in cushions a few pixels across, each lit on its top and dark at its foot
          const cu = this.noise(this.noiseA, x * 2.4 + 640, y * 2.4 + 120),
            cuUp = this.noise(this.noiseA, x * 2.4 + 640, (y - 2) * 2.4 + 120);
          if (t > 0 || (t > -0.08 && cu > 0.62)) {
            const M = MOSS;
            // (only some cushions catch the light, in patches, and in broken runs: every cushion lit along its top drew
            // an even pale crackle, a stone floor at 4x)
            const lit = cu > 0.6 && cuUp < 0.6 && this.noise(this.noiseA, x * 0.45 + 1601, y * 0.45 + 241) > 0.52 && hash2(x >> 1, y, 426) < 0.75;
            let c = cu > 0.6 ? (lit ? M[3] : M[2]) : cu < 0.36 ? M[0] : M[1];
            this.put(x, y, c);
            continue;
          }
        }
        // a yard (trodden ground round buildings, and its lanes) wears out of the sward by degrees: the grass trodden a
        // quarter, half and three quarters of the way to the earth, in bands, and bare earth of one tone only where it is
        // trodden most (r31: earth mottled dark and pale, ringed in olive and scuffs, read with the start's patches as
        // camouflage under every base; AoE2's town ground is one tone with soft wear)
        const yard = worn && !grown ? (de > 0.74 ? 1 : de > 0.64 ? 0.75 : de > 0.54 ? 0.5 : de > 0.46 ? 0.25 : 0) : 0;
        // tufts of sward hang over a road's earth: little clumps of blades lit at the tip, a few to a stretch of edge
        if (!grown && !worn && de > 0.5 && de < 0.57 && hash2(x >> 2, y >> 2, 402) < 0.42 && (x & 3) !== 3 && hash2(x, y >> 2, 403) < 0.75) {
          const ly = (y & 3) - Math.floor(hash2(x, y >> 2, 404) * 2);
          if (ly >= 0) {
            this.put(x, y, ly === 0 ? SW_TIP : ly === 1 ? GRASS[1][1] : DIRT[0]);
            continue;
          }
        }
        if (!grown && (worn ? yard === 1 : de > 0.5)) {
          // warm trodden earth, a road's over a mottle of damp dark and dry pale ground in ragged clumps a few pixels across
          let c = DIRT[2];
          const mo = this.noise(this.noiseA, x * 1.1 + 640, y * 1.1 + 120) + (this.noise(this.noiseA, x * 2.6 + 55, y * 2.6 + 77) - 0.5) * 0.3 + (hash2(x >> 1, y >> 1, 405) - 0.5) * 0.08;
          // (a road keeps fewer: blotches a few tiles long along it read at 1× as stains, not a track)
          const road1 = !worn && !bareOnly;
          // (a calm earth with a little damp and dry in it: dark and pale clumps over a third of it read as camouflage;
          // a yard's is one tone, r31)
          if (road1 && mo < 0.3) c = DIRT[1];
          else if (road1 && mo > 0.77) c = DIRT[3];
          // on a ramp, worn terraces step up the slope: a dark riser under a lit tread, five to a ramp
          if (this.lift > 0.06 && this.lift < 0.94) {
            const q = this.lift * 5 + jit * 0.3,
              fr = q - Math.floor(q);
            if (fr < 0.1) c = DIRT[0];
            else if (fr < 0.2) c = DIRT[3];
          }
          // the rim as light falls on a sunken track: the sward's lip shades the earth under its north edge, the
          // south bank catches the light; along the sides only a broken line (an even ring drew an outline)
          const t = de - 0.5;
          // (trodden ground has no cut bank: a yard or lane wears out of the sward in bands, above)
          if (!worn && slope > 0.03 && t < 0.05) c = t < 0.025 ? DIRT[0] : hash2(x >> 1, y, 406) < 0.6 ? DIRT[1] : c;
          else if (!worn && slope < -0.03 && t < 0.03) c = hash2(x >> 1, y, 406) < 0.7 ? DIRT[3] : c;
          else if (!worn && t < 0.03 && hash2(x >> 1, y >> 1, 406) < 0.75) c = t < 0.012 ? DIRT[0] : DIRT[1];
          // (sparse: at one pixel in seven the earth read as a sandpaper speckle; single pixels at
          // 3× read as errors, so grit lies in rare 2px clumps)
          else if (hc < 0.012) c = DIRT[1];
          else if (hc > 0.99) c = DIRT[3];
          // clods: a lit top on a shaded foot, 2px wide, scattered
          else if (hash2(x >> 1, y >> 1, 407) < 0.022) c = (y & 1) === 0 ? DIRT[3] : DIRT[0];
          // wheel ruts: a contour of the road field just inside each edge, darker and broken
          if (!worn && !bareOnly && road > 0.74 && road < 0.79 && hash2(x >> 2, y >> 2, 84) < 0.8) c = DIRT[1];
          // small pebbles: a light pixel with a dark one beneath, thicker along a road's verges
          // (each at its own place in its 4px cell: on the cell's grid they ran along a verge as a stitched line)
          const pb = hash2(x >> 2, y >> 2, 78);
          const pd = !worn && !bareOnly && dirt < 0.66 ? 0.1 : 0.025;
          if (pb < pd) {
            const px = Math.floor(hash2(x >> 2, y >> 2, 411) * 3),
              py = Math.floor(hash2(x >> 2, y >> 2, 412) * 3);
            if ((x & 3) === px && (y & 3) === py) c = 0xb1a48c;
            else if ((x & 3) === px && (y & 3) === py + 1) c = DIRT[0];
          }
          this.put(x, y, c);
          continue;
        }
        // the floor of a wood: dark leaf litter in the shade of the canopy, so gaps between crowns
        // read as depth, not as lawn (averaged outline, so the floor's edge curves under the crowns)
        if (nf & F.trees) {
          const wood = this.sf(this.soft.wood, x, y + 2) + jit * 0.5;
          // (the floor's rim breaks up into the sward in 2px clumps and steps lighter toward it: a hard edge on the
          // darkest litter read as a raised black slab under the outer crowns)
          if (wood > 0.55 && (wood > 0.7 || hash2(x >> 1, y >> 1, 94) < (wood - 0.55) / 0.15)) {
            // (under snow the floor is snow in the canopy's shade: dark litter there made every gap a black hole)
            const L = this.map.theme === 'winter' ? SNOW_FLOOR : GROUND.litter;
            const hl = hash2(x >> 1, y >> 1, 93);
            this.putRaw(x, y, hl < 0.15 ? L[0] : hl > 0.9 ? L[2] : L[wood > 0.8 ? 0 : wood > 0.68 ? 1 : 2]);
            continue;
          }
        }
        // grass, the WC2 way: a dense speckle of blades in a few greens over one base tone,
        // with only gentle, hard-edged broad patches (no checkerboard seams)
        // meadow-scale variation: broad, gentle regions of lighter and darker sward
        // (at half the frequency: smaller swards read as cloud shadows or spilt dirt)
        // (broader again, a field several tiles across: at half the frequency the swards were blotches a tile or two
        // wide, the camouflage under every army)
        const pn = this.noise(this.noiseB, x * 0.3 + 211, y * 0.3 + 97);
        // broad lighter and darker swards (dithered along their edges) so open fields have shape
        // the edges of every sward field below are bent by a fine smooth noise, so each one is a clean organic
        // contour (a 2px hash or ordered dither on a field that runs flat for tiles sprayed speckle over whole patches)
        const fj = this.noise(this.noiseA, x * 0.9 + 1234, y * 0.9 + 567) - 0.5;
        // and roughened finer still, a few pixels and 2px clumps, so a sward's edge frays into the next instead of
        // running as one smooth curve (the user's "too geometric" note, 2026-12-08)
        const rag = (this.noise(this.noiseA, x * 2.2 + 905, y * 2.2 + 41) - 0.5) * 0.05 + (hash2(x >> 1, y >> 1, 413) - 0.5) * 0.03;
        // round a start the swards calm toward one tone, so the base stands on quiet ground (r31: lighter, darker and dry
        // swards there, with the yards, read as camouflage under every base)
        const st = this.seatAt[(y >> 4) * N + (x >> 4)];
        let calm = 1;
        if (st >= 0) {
          const S = this.seats[st],
            dx = x + 0.5 - S.cx * 16,
            dy = y + 0.5 - S.cz * 16;
          calm = 1 - 0.8 * Math.max(0, Math.min(1, (OPEN_R * 16 - Math.sqrt(dx * dx + dy * dy)) / 160));
        }
        const pe = 0.475 + (pn + fj * 0.06 + rag - 0.475) * calm;
        const patch = pe > 0.62 ? 1 : pe < 0.33 ? -1 : 0;
        // the sward: a calm base with soft, clustered tone variation (smooth noise, dithered at its
        // edges), not per-pixel salt-and-pepper, which read as noise at 2×
        let k = 2;
        // small 2×2 clumps of shade, sparse (a calm sward reads better than any noise)
        if (hash2(x >> 1, y >> 1, 76) < 0.06) k = 1;
        // on the green maps the sward is mottled in clumps a few pixels across, shaded and lit, cut from a fine smooth
        // field so each has a clean edge (a calm base tone under broad patches read as flat blotches at 1×)
        // (two tones, the base and a step of shade: four, from the deep ramp to the lit one, made every field a camouflage of
        // three or four tones at once)
        if (this.heath) {
          const cl = this.noise(this.noiseA, x * 2.6 + 2100, y * 3 + 77);
          if (cl < 0.27) k = 1;
        }
        // blades: about one in three 4×4 cells holds a single 1×3 blade, lit at the tip, its root in shade
        {
          const bx = x >> 2,
            by = y >> 2;
          // (one in six, lit at the tip only: a lit tip over a shaded root in every third cell was a speckle)
          if (hash2(bx, by, 77) < 0.16) {
            const lx = (x & 3) - Math.floor(hash2(bx, by, 78) * 4),
              ly = (y & 3) - Math.floor(hash2(bx, by, 79) * 2);
            if (lx === 0 && ly >= 0 && ly < 2) k = ly === 0 ? 3 : 2;
          }
        }
        void hb;
        // darker swards are one step lighter than the deep ramp alone, so they read as variation, not camouflage blots
        const SW = this.sward;
        let c = SW.grass[patch + 1][patch < 0 ? Math.min(3, k + 1) : k];
        if (patch < 0) c = SW.lush[k];
        // each sward meets the next through one band of the colour halfway between them, a few pixels wide: a
        // hard contour drew a flat zone like a map region, a dithered one a speckled smear
        if (patch === 0 && pe < 0.36) c = half(c, SW.lush[k]);
        else if (patch === 0 && pe > 0.59) c = half(c, SW.grass[2][k]);
        // broad dry swards, ochre-olive, and lush ones, cooler: the meadow changes in hue as well as value
        const dry = 0.5 + (this.noise(this.noiseA, x * 0.11 + 700, y * 0.11 + 300) + fj * 0.08 + rag - 0.5) * calm;
        if (dry > 0.655) c = SW.dry[k];
        else if (dry > 0.62) c = half(c, SW.dry[k]);
        // patches of tall grass: denser, longer blades lit at the tip, so the sward has places in it
        const tall = this.noise(this.noiseA, x * 0.16 + 410, y * 0.16 + 230);
        if (tall > 0.64 && !yard) {
          // each column staggered by its own hash and thinned by a fine noise, so blades gather in
          // tufts (on every other column at a fixed stagger they made a regular lattice, a checker)
          const yo = y + Math.floor(hash2(x, 0, 97) * 5),
            ly = yo % 5;
          const tuft = this.noise(this.noiseB, x * 0.7 + 90, y * 0.7 + 40);
          if (ly < 4 && hash2(x, Math.floor(yo / 5), 98) < (tall - 0.64) * 5 * (tuft - 0.3) * 2.2) c = ly === 0 ? SW.grass[2][3] : ly === 3 ? SW.grass[0][0] : SW.grass[1][2];
        }
        if (this.map.theme === 'winter') {
          const ice = this.frozenPool(x, y, nf);
          if (ice >= 0) {
            this.putRaw(x, y, ice);
            continue;
          }
        }
        // the ground's own grain, each theme's marks (tufts, drifts, cracks, clinker)
        c = this.grain(x, y, c, nf);
        if (this.fenAt[tz * N + tx] >= 0) {
          const fc = this.fenPaint(x, y, c);
          if (fc >= 0) {
            this.put(x, y, fc, false, false, this.fenMode > 0);
            continue;
          }
        }
        // wildflowers: sparse everywhere, gathered into meadows where a slow noise field is high;
        // each meadow keeps to one or two hues so it reads as a patch, not confetti
        const fl = hash2(x >> 2, y >> 2, 91);
        const meadow = this.noise(this.noiseA, (x * 0.5) % (SIZE - 8), (y * 0.5) % (SIZE - 8));
        // (at the default 3× zoom, lone single-pixel flecks read as pixel errors and the red as
        // blood: fewer of them, each a two-pixel bloom lit on its left, ochre or faded heather)
        // (none under snow: blooms on the Winterfold read as lone purple and brown specks, round 10)
        const fdens = this.map.theme === 'winter' || yard ? 0 : meadow > 0.62 ? 0.04 : meadow > 0.56 ? 0.01 : 0;
        if (fl < fdens && ((x & 3) === 1 || (x & 3) === 2) && (y & 3) === 1) {
          const heath = hash2(x >> 5, y >> 5, 92) >= 0.45;
          const lit = (x & 3) === 1;
          c = heath ? (lit ? 0x8a6a88 : 0x6a4e68) : lit ? 0xb4964a : 0x8e7232;
        } else if (fl < fdens && (x & 3) === 1 && (y & 3) === 2) c = SW.grass[0][0]; // stem shadow
        // where grass meets earth, the sward thins in clumps of shade with crumbs of earth kicked out into it
        else if (de > 0.46 && !bareOnly && !worn && hash2(x >> 1, y >> 1, 408) < (de - 0.46) * 4) c = de > 0.48 && hash2(x >> 1, y >> 1, 409) < 0.3 ? DIRT[1] : SW.grass[0][Math.max(0, k - 1)];
        // a skirt of talus spilling out of rock into the grass, in tongues and heaps that break into a few strays
        // (the foot of a range ended in a ruled line; then, thinned by a 2px hash alone, it lay as an even speckle, on
        // snow a spray of dark specks)
        if (nf & F.rock) {
          const rf = this.sf(this.soft.rock, x, y - 4) + jit * 0.5;
          const tal = (rf - 0.12) * 1.7;
          if (tal > 0) {
            const hs = this.noise(this.noiseA, x * 0.7 + 2201, y * 0.9 + 613) * 0.75 + hash2(x >> 1, y >> 1, 89) * 0.25;
            // (under snow, half as many and none of the darkest: buried but for their tops, not rows of dark dashes across
            // the snow below a ridge, r32)
            if (this.map.theme === 'winter') {
              if (hs < tal * 0.5) c = hash2(x, y, 90) < 0.5 ? 0x74705f : 0x6c6858;
            } else if (hs < tal) c = hs < tal * 0.35 ? 0x5e5a50 : hash2(x, y, 90) < 0.5 ? 0x74705f : 0x6c6858;
          }
        }
        // (the yard's earth as put would write it, for its bands: mixed before the grade and a theme's tone, snow and mud
        // met in lilac)
        const sh = this.shadowNext,
          earth = yard ? this.colourOf(x, y, DIRT[2], false, false, false) : 0;
        this.shadowNext = sh;
        this.put(x, y, c);
        // a broad, low-contrast drift across the meadow, warmer here and cooler there over tens of
        // tiles: red and blue trade places, so the value holds (a flat green field read as one sheet)
        const drift = (this.noise(this.noiseA, x * 0.012 + 1500, y * 0.012 + 700) - 0.5) * 0.16;
        const o = (y * SIZE + x) * 4;
        this.data[o] = Math.min(255, this.data[o] * (1 + drift));
        this.data[o + 2] = Math.min(255, this.data[o + 2] * (1 - drift));
        if (yard) {
          this.data[o] += ((earth >> 16) - this.data[o]) * yard;
          this.data[o + 1] += (((earth >> 8) & 255) - this.data[o + 1]) * yard;
          this.data[o + 2] += ((earth & 255) - this.data[o + 2]) * yard;
        }
      }
    for (let y = R.y0 >> 1; y < R.y1 >> 1; y++) this.canopy.fill(0, y * CS + (R.x0 >> 1), y * CS + (R.x1 >> 1));
    this.foot = new Int16Array((R.x1 - R.x0) * (R.y1 - R.y0)).fill(-1);
    // props take no high-ground lift (it was left over from the rect's last ground pixel, so a tree's tone
    // changed with where a repaint happened to end)
    this.lift = 0;
    this.props(R);
    this.mountains(R);
    if (soften) this.softenCanopy(R);
  }

  /** A stamp's colour `c` as put() paints a prop (no lift or cast shadow): `raw` from the dark palette as is, else
   * graded; then the theme's tone, as a crown's (`crown`) or the ground's. For the sprites' atlas (render/TreeSprites.ts). */
  spriteColour(c: number, raw: boolean, crown: boolean): [number, number, number] {
    const [r, g, b] = raw ? rgb(c) : terrainGrade(c, false);
    return this.tone ? this.tone(r, g, b, crown ? 2 : 0) : [r, g, b];
  }

  /** Inside a wood, ink between crowns becomes a deep-green seam: the stand reads as one dark mass outlined only at its rim. */
  private softenCanopy(R: Rect) {
    const d = this.data;
    // ink of any tree variant: the darker interior variants are tinted, so their ink is 0x101010–0x171717
    const ink = (x: number, y: number) => {
      const o = (y * SIZE + x) * 4;
      return d[o] === d[o + 1] && d[o + 1] === d[o + 2] && d[o] <= 0x17;
    };
    const leafy = (x: number, y: number) => {
      const o = (y * SIZE + x) * 4;
      return d[o + 1] > d[o] && d[o + 1] > d[o + 2] && d[o + 1] > 60 && !ink(x, y);
    };
    const fix: number[] = [];
    for (let y = Math.max(1, R.y0); y < Math.min(SIZE - 1, R.y1); y++)
      for (let x = Math.max(1, R.x0); x < Math.min(SIZE - 1, R.x1); x++) {
        if (!ink(x, y)) continue;
        const tile = (y >> 4) * N + (x >> 4);
        if (!this.map.trees[tile]) continue;
        let n = 0;
        if (leafy(x - 1, y) || ink(x - 1, y)) n++;
        if (leafy(x + 1, y) || ink(x + 1, y)) n++;
        if (leafy(x, y - 1)) n++;
        if (leafy(x, y + 1)) n++;
        // deep inside a stand every crown seam goes deep green, so only the stand's rim keeps black ink
        const deep = this.map.trees[tile - 1] && this.map.trees[tile + 1] && this.map.trees[tile - N] && this.map.trees[tile + N];
        if (n >= 3 || (deep && n >= 2)) fix.push(x, y);
      }
    this.kind = 2;
    for (let i = 0; i < fix.length; i += 2) this.put(fix[i], fix[i + 1], 0x1c361b);
    this.kind = 0;
  }

  /** `shade` < 1 darkens the stamp (crowns deep inside a wood sit in their neighbours' shade). */
  /** `crown` tones the stamp as a tree's crown and, unless `mask` is false (a sapling a man stands over), marks it in the canopy mask. */
  private stamp(st: Stamp, cx: number, cy: number, R: Rect, flip = false, raw = false, shade = 1, crown = false, mask = crown) {
    const p = st.pix;
    const sk = this.owner >= 0 ? this.spriteOf.get(st) : undefined;
    if (sk !== undefined) {
      // drawn as a sprite: recorded once a visit, whatever the rect, and only its cast shadow painted
      const at = this.spriteAt.get(this.owner);
      if (at) at.push(sk, cx, cy, flip ? 1 : 0, shade, this.woodSides);
      else this.spriteAt.set(this.owner, [sk, cx, cy, flip ? 1 : 0, shade, this.woodSides]);
      this.spriteVersion++;
    }
    this.kind = crown ? 2 : 0;
    for (let y = 0; y < p.h; y++) {
      const py = cy - st.ay + y;
      if (py < R.y0 || py >= R.y1) continue;
      for (let x = 0; x < p.w; x++) {
        const px = cx - st.ax + x;
        if (px < R.x0 || px >= R.x1) continue;
        const v = p.px[y * p.w + (flip ? p.w - 1 - x : x)];
        if (!v) continue;
        const c = v & 0xffffff;
        const o = (py * SIZE + px) * 4;
        if (c === SHADOW) {
          // a cast shadow darkens whatever ground lies under it
          this.data[o] *= 0.6;
          this.data[o + 1] *= 0.64;
          this.data[o + 2] *= 0.72;
          // (flagged on land, so the fine grid draws its oval at the texel: the shader's shd())
          if (this.data[o + 3] === 255) this.data[o + 3] = 253;
          continue;
        }
        if (sk !== undefined) continue;
        this.put(px, py, c, false, false, raw);
        this.foot[(py - R.y0) * (R.x1 - R.x0) + (px - R.x0)] = cy;
        // (the crown's height over its own foot, +1, so the unit shader can tell a tree in front from one behind)
        if (mask) this.canopy[(py >> 1) * CS + (px >> 1)] = Math.min(255, cy - py + 1);
        if (shade !== 1) {
          this.data[o] = Math.min(255, this.data[o] * shade);
          this.data[o + 1] = Math.min(255, this.data[o + 1] * shade);
          this.data[o + 2] = Math.min(255, this.data[o + 2] * Math.min(1, shade * 1.05));
        }
      }
    }
    this.kind = 0;
  }

  /**
   * One tile of a wood, as trees. Inside, crowns knit into one mass (pines one to three a tile, of every height,
   * the small ones in the tall ones' shade); at the rim the wood frays: whole trees with trunk and shadow along its
   * near (south) edge, singly or in pairs, smaller trees and gaps on its flanks where the floor shows, a crown
   * stepping out now and then, the odd dead tree, and in winter bare broadleaves among snow-laden ones. Every tree
   * tile still stands a tree on its own ground, so a blocked tile reads as blocked.
   */
  private woodTile(tx: number, tz: number, flip: boolean, R: Rect) {
    const m = this.map;
    const i = tz * N + tx;
    const wood = (x: number, z: number) => x >= 0 && z >= 0 && x < N && z < N && !!m.trees[z * N + x];
    const winter = m.theme === 'winter';
    const T = treeStamps(winter),
      C = woodStamps(winter);
    const stand = this.noise(this.noiseB, tx * 4 + 160, tz * 4 + 90);
    // (a mixed wood: one tree in ten is of the other kind; a pinewood of nothing but pines read as wallpaper)
    const pine = (m.level[i] ? stand > 0.4 : stand > 0.62) !== hash2(tx, tz, 71) < 0.1;
    const pick = hash2(tx, tz, 54);
    const of = (a: Stamp[], k = pick) => a[Math.floor(k * a.length)];
    // inside: a tree stands south of this one, whose crown hides this one's trunk
    const inside = wood(tx, tz + 1);
    // the wood's north edge sits low: a crown overhanging the open tile above reached a man's feet there, and the
    // unit (drawn over the baked terrain) stood on top of the canopy
    const northOpen = tz > 0 && !wood(tx, tz - 1);
    const westOpen = tx > 0 && !wood(tx - 1, tz),
      eastOpen = tx + 1 < N && !wood(tx + 1, tz);
    // break the tile lattice: wide jitter, and rows shifted by half a tile every other row
    const jx = Math.floor((hash2(tx, tz, 52) - 0.5) * 9) + (tz & 1 ? 4 : -2),
      jy = northOpen ? (inside ? 7 : 3) : Math.floor((hash2(tx, tz, 53) - 0.5) * 6);
    // depth into the wood: crowns ringed by trees on every side sit darker (the stand reads as a mass with lit
    // edges, not an egg carton of identical crowns); crowns on its sunward edge (open west or north) catch the light
    let ring = 0;
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0], [0, -2]]) if (m.trees[Math.max(0, Math.min(N * N - 1, (tz + dz) * N + tx + dx))]) ring++;
    const sunward = !m.trees[Math.max(0, i - 1)] || northOpen;
    // (snow on the sunward rim at 1.12 burned to cream under the screen grade, above the open snow's value)
    const shade = sunward ? (winter ? 1.03 : 1.12) : inside ? 1 - Math.max(0, ring - 3) * 0.045 - hash2(tx, tz, 59) * 0.06 : 1;
    const X = tx * TPX,
      Z = tz * TPX;
    // (which sides are wood, for a sprite's seams: render/TreeSprites.ts)
    this.woodSides = (wood(tx, tz - 1) ? 1 : 0) | (inside ? 2 : 0) | (wood(tx - 1, tz) ? 4 : 0) | (wood(tx + 1, tz) ? 8 : 0);
    const put = (st: Stamp, x: number, y: number, f = flip, s = shade) => this.stamp(st, x, y, R, f, true, s, true);
    const rim = hash2(tx, tz, 73);
    const whole = (k = hash2(tx, tz, 75)) => of(pine ? C.edgePine : C.edge, k);
    // snags in the bog
    if (m.ground[i] === Ground.Marsh) return put(T[6], X + 8 + jx, Z + 13 + jy);
    // a third of the winter's broadleaves stand bare, the ground showing through their limbs
    if (winter && !pine && hash2(tx, tz, 72) < 0.34) return put(of(C.bare, hash2(tx, tz, 74)), X + 8 + (jx >> 1), Z + 13 + (inside ? jy : 0));
    // the rim's line steps by up to half a tile: a tree stands back (the wood's floor shows in front of it, still on its
    // own tile) or a few pixels out (±4px of jitter kept a tile edge straight for tiles on end)
    const back = hash2(tx, tz, 79) < 0.5,
      reach = Math.floor(hash2(tx, tz, 82) * 5);
    if (!inside) {
      // the near edge: whole trees, trunks and shadows showing, of every size, singly or in pairs, the odd one dead
      const fy = Z + 13 + jy - (back ? 3 + reach : 0);
      if (rim < 0.05) return put(T[6], X + 8 + jx, fy);
      if (rim < 0.32) {
        const dx = 4 + Math.floor(hash2(tx, tz, 77) * 2);
        put(whole(), X + 8 - dx + (jx >> 1), fy - 3);
        put(whole(hash2(tx, tz, 76)), X + 8 + dx + (jx >> 1), fy + 1, !flip);
        return;
      }
      const st = rim < 0.62 ? whole() : pine ? T[4 + (pick < 0.5 ? 0 : 1)] : pick < 0.1 && !winter ? T[3] : T[Math.floor(pick * 3)];
      return put(st, X + 8 + jx, fy);
    }
    const flank = westOpen || eastOpen || northOpen;
    // west or east, the step is along x, signed outward
    const side = westOpen === eastOpen ? 0 : westOpen ? -1 : 1;
    const step = side * (back ? -4 - reach : 2 + reach);
    // on a flank, now and then a smaller tree: the mass steps back and the floor shows between the trunks
    if (flank && rim < 0.45) return put(whole(), X + 8 + (jx >> 1) + step, Z + 13 + (northOpen ? 3 : jy));
    if (pine) {
      // conifer crowns are narrow: one great spruce, two pines or three young ones close a tile of pinewood, each its
      // own value and a little off the lattice (two of one size to every tile read as a tiled carpet)
      const q = hash2(tx, tz, 78);
      const n = q < 0.2 ? 1 : q < 0.78 || flank ? 2 : 3;
      const odd = hash2(tx, tz, 60) < 0.12;
      // (each its own place too: sharing the tile's jitter, a pinewood stood in columns)
      const v = (k: number) => 1 + (hash2(tx, tz, 56 + k) - 0.5) * 0.24;
      const jit = (k: number) => Math.floor((hash2(tx, tz, 90 + k) - 0.5) * 7);
      if (n === 1) return put(odd ? C.olivePine[0] : of(C.bigPine), X + 8 + jx, Z + 13 + jy, flip, shade * 1.06 * v(0));
      if (n === 2) {
        const j2 = Math.floor((hash2(tx, tz, 55) - 0.5) * 5);
        // on a west or east flank the outer pine steps in or out, or is missing
        const gap = side !== 0 && hash2(tx, tz, 81) < 0.3;
        if (!(gap && side < 0)) put(odd ? C.olivePine[0] : of(C.pine), X + 4 + jx + jit(0) + (side < 0 ? step : 0), Z + 10 + jy, flip, shade * v(0));
        if (!(gap && side > 0)) put(of(C.pine, hash2(tx, tz, 58)), X + 12 + jx + jit(1) + j2 + (side > 0 ? step : 0), Z + 15 + jy - j2, !flip, shade * 0.96 * v(1));
        return;
      }
      // (the young ones a step darker: they stand in the shade of the tall)
      for (const [k, px, py] of [[0, 3, 9], [1, 12, 11], [2, 7, 16]]) put(of(C.smallPine, hash2(tx, tz, 80 + k)), X + px + jx + jit(k), Z + py + jy, (k === 1) !== flip, shade * 0.88 * v(k));
      return;
    }
    // (about one crown in eight is another green; rust only now and then: at one crown in twenty-five every wood was
    // polka-dotted)
    const odd = hash2(tx, tz, 60);
    const st = odd < 0.012 ? of(C.rust) : odd < 0.12 ? of(C.olive) : of(C.broad);
    // (one crown a tile, off the row by the row's shift, read as a quilt): here a great crown overtops the rest, there
    // two small ones share a tile, now and then one small crown leaves a gap the floor (in winter, snow) shows
    // through, and each stands off the lattice by its own amount
    // (a crown near any open tile keeps its place in the row: the row's zigzag is part of what breaks the wood's line)
    if (flank || !inside || !wood(tx - 1, tz - 1) || !wood(tx + 1, tz - 1) || !wood(tx - 1, tz + 1) || !wood(tx + 1, tz + 1))
      return put(st, X + 8 + jx + step, Z + 13 + jy);
    const q = hash2(tx, tz, 84);
    const ox = Math.floor((hash2(tx, tz, 85) - 0.5) * 9),
      y0 = Z + 13 + Math.floor((hash2(tx, tz, 86) - 0.5) * 7);
    if (q < 0.14) return put(of(C.greatBroad, hash2(tx, tz, 87)), X + 8 + ox, y0 + 1, flip, shade * 1.06);
    if (q < 0.36) {
      put(of(C.smallBroad, hash2(tx, tz, 87)), X + 4 + ox, y0 - 3, flip, shade * 0.95);
      put(of(C.smallBroad, hash2(tx, tz, 88)), X + 12 + ox, y0 + 2, !flip, shade * 0.92);
      return;
    }
    if (q < 0.46) return put(of(C.smallBroad, hash2(tx, tz, 87)), X + 8 + ox, y0, flip, shade * 0.9);
    put(st, X + 8 + ox, y0);
  }

  /** Trees, stumps, boulders overlapping the rect, in painter's order. */
  private props(R: Rect) {
    const m = this.map;
    // (two rows up: a foothill crag stands up to 28px below its own tile row, and starting one row up
    // let the next chunk's ground cut its foot off flat)
    const tz0 = Math.max(0, Math.floor(R.y0 / TPX) - 2),
      // trees stand up to two tiles tall and a massif five, so rows below the rect can reach into it
      tz1 = Math.min(N - 1, Math.ceil(R.y1 / TPX) + 6);
    const tx0 = Math.max(0, Math.floor(R.x0 / TPX) - 4),
      tx1 = Math.min(N - 1, Math.ceil(R.x1 / TPX) + 4);
    // forest on a half-tile lattice so canopies knit into a solid wood
    for (let sz = tz0 * 2; sz <= tz1 * 2 + 1; sz++)
      for (let sx = tx0 * 2; sx <= tx1 * 2 + 1; sx++) {
        const tx = sx >> 1,
          tz = sz >> 1;
        if (tx < 0 || tz < 0 || tx >= N || tz >= N) continue;
        const i = tz * N + tx;
        if (this.spriteKinds.length) {
          this.owner = sz * 2 * N + sx;
          this.woodSides = 0;
          if (this.spriteAt.delete(this.owner)) this.spriteVersion++;
        }
        const h = hash2(sx, sz, 51);
        const bx = sx * 8 + 4 + Math.floor((hash2(sx, sz, 52) - 0.5) * 4),
          by = sz * 8 + 8 + Math.floor((hash2(sx, sz, 53) - 0.5) * 3);
        const dec = !(sx & 1) && !(sz & 1) ? this.decor.get(i) : undefined;
        if (dec) {
          // a building stands or has trodden here since: its yard replaces the doodad
          // (nor where a vein's spoil lies over it, but for the spoil itself)
          for (const e of dec)
            if ((e.firm || !this.spoiled[i]) && !e.tiles.some((t) => m.occupied[t] || (!e.firm && this.wear[t] >= 0.3))) {
              this.untoned = !!e.lit;
              this.stamp(e.dry && this.dried.has(e.dry.vein) ? e.dry.d : e.d, e.px, e.py, R, e.flip, !!e.lit);
              this.untoned = false;
            }
          continue;
        }
        if (this.spoiled[i]) continue;
        if (m.trees[i]) {
          // one tree tile at a time (the art is twice a man's height)
          if (!(sx & 1) && !(sz & 1)) this.woodTile(tx, tz, h > 0.5, R);
        } else if (m.ground[i] === Ground.Rock && this.rockDist[i] > 0.6) {
          // a range: the height field draws it (mountains()), nothing is stamped on it
          continue;
        } else if (m.ground[i] === Ground.Rock) {
          // rocky ground: boulders on the half-tile lattice, jittered, mirrored and gapped so an
          // outcrop reads as a jumble rather than rows of identical stones
          const hr = hash2(sx, sz, 61);
          // boulders gather in clusters with open scree between (an even ring of them read as a row)
          const cluster = this.noise(this.noiseB, sx * 9 + 400, sz * 9);
          if (hr < 0.08 + Math.max(0, cluster - 0.45) * 1.1) {
            const jx = Math.floor((hash2(sx, sz, 62) - 0.5) * 8),
              jy = Math.floor((hash2(sx, sz, 63) - 0.5) * 5);
            const bx = sx * 8 + 4 + jx,
              by = sz * 8 + 8 + jy;
            // each boulder throws a short shadow down-right onto the grit, so the outcrop has mass
            for (let yy = 0; yy < 4; yy++)
              for (let xx = -6; xx <= 7; xx++) {
                const px = bx + xx + 2,
                  py = by - 1 + yy;
                if (px < R.x0 || py < R.y0 || px >= R.x1 || py >= R.y1) continue;
                if ((xx / 7) ** 2 + ((yy - 1.5) / 2.2) ** 2 > 1) continue;
                this.put(px, py, (px + py) & 1 ? 0x3e3a30 : 0x48443a);
              }
            this.stamp(this.boulders[Math.floor(hash2(sx, sz, 64) * this.boulders.length)], bx, by, R, hr > 0.25);
          }
        } else if (m.ground[i] === Ground.Grass && !m.occupied[i] && this.wear[i] < 0.3 && (sx & 1 || sz & 1)) {
          // open meadow detail on the other half-tiles, in clumps by noise: tufts most, heather in
          // patches, now and then a scatter of pebbles (a flat sage plain read as monotone)
          const hd = hash2(sx, sz, 91);
          const clump = this.noise(this.noiseA, sx * 0.6 + 70, sz * 0.6 + 30);
          const heath = this.noise(this.noiseB, sx * 0.7 + 210, sz * 0.7 + 90);
          const D = this.detail;
          // (sparse: at a third of the half-tiles the plain turned to noise)
          // (tufts and heather follow the same clumping: an even scatter of dark tufts read as noise)
          if (clump < 0.42) continue;
          // (heather only where a meadow grows: on snow, ash and baked earth it was dark specks)
          if (heath > 0.7 && hd < 0.14 && this.heath) this.stamp(D.heather[Math.floor(hash2(sx, sz, 92) * D.heather.length)], bx, by, R, hd < 0.07);
          else if (hd < 0.03 + Math.max(0, clump - 0.5) * 0.3) this.stamp(D.tufts[Math.floor(hash2(sx, sz, 93) * D.tufts.length)], bx, by, R, hd < 0.015);
          else if (hd > 0.985) this.stamp(D.pebbles[Math.floor(hash2(sx, sz, 94) * D.pebbles.length)], bx, by, R, hd > 0.993);
        } else if ((sx & 1) === 0 && (sz & 1) === 0) {
          let ht = hash2(tx, tz, 55);
          const cx = tx * 16 + 8,
            cy = tz * 16 + 14;
          if (this.felled[i] && ht < 0.6) this.stamp(this.stumps[Math.floor(ht * this.stumps.length)], cx + Math.floor((ht - 0.5) * 8), cy - Math.floor(ht * 4), R, ht > 0.5);
          else if (this.headland(tx, tz) && ht < 0.45) this.stamp(this.boulders[Math.floor(hash2(tx, tz, 58) * this.boulders.length)], cx + Math.floor((ht - 0.2) * 10), cy, R, ht < 0.2);
          else if (m.ground[i] === Ground.Grass && !m.occupied[i] && this.wear[i] < 0.3) {
            // rocks and scrub gather in clusters with open ground between (evenly spread, they read as a grid)
            // (noise() takes pixels: at tx * 5 it changed every tile and clustered nothing)
            const cl = this.noise(this.noiseB, tx * 0.9 + 300, tz * 0.9 + 120);
            // ...and thicker along the edges of woods, where a fallen log lies now and then
            // (open meadow carries almost none: an even sprinkle of the same rock read as procedural)
            const edge = this.near[i] & F.trees;
            const cliff = this.near[i] & F.cliff;
            // boulders fallen from a south face lie at its foot (stamped after the ground: in front of the rock), in the
            // face's shadow
            if (tz > 0 && m.ground[i - N] === Ground.Cliff && !m.level[i] && hash2(tx, tz, 69) < 0.35) {
              const k = hash2(tx, tz, 70);
              this.stamp(this.boulders[Math.floor(k * this.boulders.length)], cx + Math.floor((hash2(tx, tz, 71) - 0.5) * 12), tz * 16 + 3 + Math.floor(k * 5), R, k < 0.5, false, 0.7);
              continue;
            }
            // saplings and brush at a wood's foot, so its edge frays into the open: none a man's height, and none in
            // the canopy mask, so one walking past stands over them, not behind
            const wn = tz > 0 && m.trees[i - N],
              ws = tz + 1 < N && m.trees[i + N],
              ww = tx > 0 && m.trees[i - 1],
              we = tx + 1 < N && m.trees[i + 1];
            if ((wn || ws || ww || we) && hash2(tx, tz, 65) < 0.45) {
              const k = hash2(tx, tz, 66);
              const ox = ww ? -4 : we ? 4 : Math.floor((hash2(tx, tz, 68) - 0.5) * 8),
                oy = wn ? -5 : ws ? 1 : 0;
              if (k < 0.66) {
                const S = woodStamps(m.theme === 'winter').saplings;
                this.stamp(S[Math.floor(hash2(tx, tz, 67) * S.length)], cx + ox, cy + oy, R, k < 0.33, true, 1, true, false);
              } else this.stamp(this.bushes[Math.floor(hash2(tx, tz, 67) * this.bushes.length)], cx + ox, cy + oy, R, k < 0.83);
              continue;
            }
            ht /= (cl > 0.62 ? 2.2 : cl > 0.55 ? 0.35 : 0.03) * (edge ? 2.5 : 1) * (cliff ? 4 : 1);
            if (edge && ht < 0.012) {
              this.stamp(this.logs[Math.floor(hash2(tx, tz, 62) * this.logs.length)], cx + Math.floor((hash2(tx, tz, 63) - 0.5) * 6), cy, R, hash2(tx, tz, 64) < 0.5);
              continue;
            }
            if (ht < 0.004 || (ht < 0.05 && this.nearRock(tx, tz))) this.stamp(this.fieldStones[Math.floor(hash2(tx, tz, 56) * this.fieldStones.length)], cx, cy, R, ht < 0.012);
            // (sparser than before: evenly scattered dark lumps read as noise across a field)
            else if (ht < 0.02) this.stamp(this.bushes[Math.floor(hash2(tx, tz, 57) * this.bushes.length)], cx + Math.floor((hash2(tx, tz, 58) - 0.5) * 8), cy, R, ht < 0.012);
            else if (ht < 0.026) this.stamp(this.fieldStones[Math.floor(hash2(tx, tz, 59) * this.fieldStones.length)], cx, cy, R, ht < 0.023);
            // (no decorative trees here: this ground is walkable, and a man crossing it stood on the crown;
            // trees in the open are real tree tiles, which block movement)
            else if (ht < 0.032) this.stamp(this.bushes[Math.floor(hash2(tx, tz, 60) * this.bushes.length)], cx + Math.floor((hash2(tx, tz, 61) - 0.5) * 8), cy, R, ht < 0.028);
          }
        }
      }
    this.owner = -1;
  }

  /**
   * The open ground's grain at tile scale, as WC2's grass had it: marks a few pixels across, scaled off the
   * sward's own colour so each theme's tone maps them by value. A meadow grows tufts (a fan of blades lit at
   * the tip), clover and the odd stone, and darkens toward a wood; snow lies in wind-ripples with twigs through
   * it; baked earth cracks in plates; ash is strewn with clinker and the odd cinder; the bog grows tussocks.
   * Held to about ±16% of the ground's value, under the armies (round 5: wide fields read as one flat sheet).
   */
  private grain(x: number, y: number, c: number, nf: number): number {
    const theme = this.map.theme;
    // (each mark's cell hash is drawn first and the cluster field, at the cell, only for those it might pass:
    // the grain runs on every open pixel of the map)
    if (theme === 'winter') {
      const drift = this.snowDrift(x, y, c, nf);
      // (the snow's shade takes no light from high ground: lifted and warmed, it crossed into the tone's earth and lay on
      // the plateau as cream fills)
      if (drift >= 0 || drift === -2) this.lift = 0;
      if (drift >= 0) return drift;
      // (a scoured hollow keeps the ripples and twigs, in its own grey)
      if (drift === -2) c = SNOW_LEE[2];
      // wind-ripples: contours of a field stretched across the wind, broken into dashes, a shadowed lee under
      // each crest (the lee carries it: snow sits at the top of its ramp, and a lit crest there had nowhere to
      // go). The lee is set to a value, not scaled: the sward's green lies far above the ramp's top, also
      // under the high ground's lift (put()), and the tone clamped a lee of 0.8 to the same white
      const h = hash2(x >> 2, y >> 1, 401);
      if (h < 0.72 && h < 0.3 + this.dense(x, y) * 0.6) {
        const f1 = this.ripple(x, y - 1),
          f2 = this.ripple(x, y - 2);
        const lum = (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) * (1 + this.lift * 0.25);
        if (Math.floor(f1) !== Math.floor(f2) && f1 > f2) return scale(c, Math.min(0.82, 136 / lum));
        if (hash2(x, y, 406) < 0.6) {
          const f3 = this.ripple(x, y - 3);
          if (Math.floor(f2) !== Math.floor(f3) && f2 > f3) return scale(c, Math.min(0.9, 160 / lum));
        }
      }
      // twigs and heather through the snow: a short stroke, now and then, mostly toward the woods; grey, not dark
      // (round 10: dark ones strewn over the open snow were the field's specks)
      const cx = Math.floor(x / 11),
        cy = Math.floor(y / 9);
      const t = hash2(cx, cy, 402);
      if (t < 0.018 || (t < 0.053 && t < 0.018 + Math.max(0, this.dense(cx * 11, cy * 9) - 0.55) * 0.14)) {
        const ax = cx * 11 + 2 + Math.floor(hash2(cx, cy, 403) * 7),
          ay = cy * 9 + 3 + Math.floor(hash2(cx, cy, 404) * 4);
        if (x === ax && y > ay - 3 && y <= ay) return scale(c, y === ay ? 0.72 : 0.82);
        if (x === ax + 1 && y === ay - 1 && hash2(cx, cy, 405) < 0.5) return scale(c, 0.78);
      }
      return c;
    }
    if (theme === 'wasteland') {
      // the waste's own ground, in zones tens of tiles across (one baked crust from hall to hall read as featureless):
      // cart tracks, burnt scars, drifts of ash, bare bedrock and pale pans
      const tr = this.track(x, y);
      if (tr < 4.6) {
        // a worn band: two ruts in shade, the crust between scuffed pale
        const r = Math.abs(tr - 3);
        if (r < 0.7) return scale(c, 0.74);
        if (r < 1.3) return scale(c, 0.86);
        return hash2(x >> 1, y >> 1, 442) < 0.12 ? scale(c, 1.14) : scale(c, 1.06);
      }
      // low rises a few tiles across, their lee a step darker and the face to the sun a little lit (the difference
      // toward the sun, dithered at its edges in 2px blocks: one even crust from hall to hall read as a sheet)
      const z = this.wasteZones(x, y);
      // (the dither moves the edge at most 0.45: on the flat between, skip its hash)
      if (z[0] > 0.05 || z[0] < -0.25) {
        const rise = z[0] + (hash2(x >> 1, y >> 1, 467) - 0.5) * 0.9;
        if (rise > 0.5) c = scale(c, rise > 1.4 ? 0.87 : 0.93);
        else if (rise < -0.7) c = scale(c, 1.06);
      }
      const wash = this.wash(x, y, c);
      if (wash >= 0) return wash;
      // gravel pavement: wind has blown the fines away and left a skin of stones lying in clusters, each a couple of
      // pixels across, lit on top with its shadow cast down to the right; the ground between them a step darker
      // (each zone's ragged edge, a second read, only near its threshold: the grain runs on every pixel of the crust)
      let gp = z[1];
      if (gp > 0.635) gp += (this.noise(this.noiseA, x * 0.5 + 40, y * 0.5) - 0.5) * 0.05;
      if (gp > 0.66) {
        const cx = Math.floor(x / 8),
          cy = Math.floor(y / 6);
        if (
          hash2(cx, cy, 458) <
          (0.035 + (gp - 0.66) * 2.8) * (this.noise(this.noiseA, cx * 3.2 + 700, cy * 2.4 + 900) * 3 - 1.05)
        ) {
          for (let k = 0; k < 3; k++) {
            if (k && hash2(cx, cy, 470 + k) < 0.4) continue;
            const sx = cx * 8 + Math.floor(hash2(cx, cy, 459 + k * 3) * 5),
              sy = cy * 6 + Math.floor(hash2(cx, cy, 460 + k * 3) * 4),
              w = hash2(cx, cy, 461 + k * 3) < 0.45 ? 3 : 2;
            const dx = x - sx,
              dy = y - sy;
            // (a step under the crust, in its own colours like the bedrock: scaled off the crust, the tone flattened it to a
            // pale speck; darker, the stones competed with units)
            if (dy === 0 && dx >= 0 && dx < w) return dx === 0 ? 0xb4a080 : 0x96846a;
            if (dy === 1 && dx >= 0 && dx < w) return dx === 0 ? 0x88765c : 0x7c6a52;
            if (dy === 2 && dx >= 1 && dx <= w) return scale(c, 0.8);
          }
        }
        c = scale(c, gp > 0.69 ? 0.9 : 0.94);
      }
      // burnt scars a few tiles across: the crust scorched dark (never tar-black: the waste's tar pools are water),
      // charred and cracked at the heart, soot flecked round it
      let sc = z[2];
      if (sc > 0.71) sc += (this.noise(this.noiseA, x * 0.6 + 11, y * 0.6) - 0.5) * 0.06;
      if (sc > 0.74) {
        // (darkened in the crust's own hue, cracked: near-black char read as a hole in the map)
        if (sc > 0.78) return seam(x * 0.9, y * 1.1) < 0.6 ? scale(c, 0.42) : scale(c, hash2(x >> 1, y >> 1, 441) < 0.2 ? 0.5 : 0.58);
        return scale(c, sc > 0.76 ? 0.68 : 0.8);
      }
      // ash blown into long drifts along the wind, rippled, ragged where they thin out
      let ad = z[3];
      if (ad > 0.685) ad += (this.noise(this.noiseA, x * 0.6, y * 0.6) - 0.5) * 0.06;
      if (ad > 0.715 && (ad > 0.73 || hash2(x >> 1, y >> 1, 444) < (ad - 0.715) * 60)) {
        const f1 = this.ripple(x, y - 1),
          f2 = this.ripple(x, y - 2);
        if (Math.floor(f1) !== Math.floor(f2) && f1 > f2) return 0x786a58;
        return ad > 0.745 ? 0x948470 : 0x8a7a66;
      }
      // bare bedrock breaking through the crust: flat slabs jointed dark, each lit along its upper edge
      const rk = z[4];
      if (rk > 0.77) {
        if (seam(x * 0.55, y * 0.75) < 0.55) return 0x4e4436;
        if (seam(x * 0.55, (y + 1) * 0.75) < 0.55) return 0x9a8a72;
        return hash2(x >> 1, y >> 1, 445) < 0.5 ? 0x7a6c5a : 0x84755f;
      }
      // pale pans where water stood once, cracked in broad plates
      const pan = z[5];
      if (pan > 0.72) {
        if (seam(x * 0.5, y * 0.7) < 0.5) return scale(c, 0.82);
        return scale(c, pan > 0.75 ? 1.1 : 1.05);
      }
      // wind-scoured streaks, long and thin along the wind in patches, each a pale scour with grit banked in its lee
      const ws = z[6];
      if (ws > -0.018 && ws < 0.018 && this.noise(this.noiseB, x * 0.2 + 500, y * 0.2 + 2200) > 0.5)
        return scale(c, ws > 0 ? 1.1 : 0.9);
      // patches of darker grit where the crust has broken down, edged with a few grains
      const gr = z[7] > 0.665 ? z[7] + (hash2(x >> 1, y >> 1, 468) - 0.5) * 0.03 : 0;
      if (gr > 0.68) {
        c = scale(c, gr > 0.7 ? 0.9 : 0.95);
        if (hash2(x >> 1, y, 469) < 0.06) return scale(c, 0.84);
      }
      // the baked crust cracked into plates where it is driest: the seams of a jittered cell field, each plate's
      // edge lit a row above its crack
      const dn = this.dense(x, y);
      if (dn > 0.55) {
        if (seam(x, y) < 0.7) return scale(c, dn > 0.66 ? 0.78 : 0.86);
        if (seam(x, y + 1) < 0.7) return scale(c, 1.06);
      }
      // grit: a pale stone and its shadow
      const cx = Math.floor(x / 9),
        cy = Math.floor(y / 8);
      if (hash2(cx, cy, 413) < 0.05) {
        const ax = cx * 9 + 2 + Math.floor(hash2(cx, cy, 414) * 5),
          ay = cy * 8 + 2 + Math.floor(hash2(cx, cy, 415) * 4);
        if (y === ay && (x === ax || x === ax + 1)) return scale(c, 1.16);
        if (y === ay + 1 && (x === ax || x === ax + 1)) return scale(c, 0.8);
      }
      return c;
    }
    if (theme === 'volcanic') {
      // clinker strewn over the ash in 2px lumps, lit on top, thicker where the ash lies deep; and the odd cinder
      // still warm (dull rust: fire is for the melt)
      const cx = Math.floor(x / 4),
        cy = Math.floor(y / 4);
      const h = hash2(cx, cy, 421);
      if (h < 0.16 || (h < 0.29 && h < 0.16 + Math.max(0, this.dense(cx * 4, cy * 4) - 0.45) * 0.5)) {
        const ax = cx * 4 + Math.floor(hash2(cx, cy, 422) * 3),
          ay = cy * 4 + 1 + Math.floor(hash2(cx, cy, 423) * 2);
        if (y === ay && (x === ax || (x === ax + 1 && h < 0.08))) return h < 0.006 ? 0x8a4424 : scale(c, 0.66);
        if (y === ay - 1 && x === ax) return scale(c, 1.08);
      }
      return c;
    }
    if (theme === 'swamp') {
      // the fen's own ground in zones: muddy cart tracks, peat cut in banks, damp hollows, and stones gathered where
      // the fields were cleared (one moss sward from hall to hall read as featureless)
      const tr = this.track(x, y);
      if (tr < 4.6) {
        // a cart track: two muddy ruts (the moss pressed brown, never inked), the sward between worn yellow
        const r = Math.abs(tr - 3);
        if (r < 0.7) return half(scale(c, 0.7), 0x4a3e2c);
        if (r < 1.3) return half(c, 0x5a4c36);
        return scale(c, hash2(x >> 1, y >> 1, 443) < 0.15 ? 1.12 : 1.05);
      }
      const peat = this.peatCut(x, y, c);
      if (peat >= 0) return peat;
      // wet and dry ground in patches several tiles across (`fenWet`): low wet ground dark olive, dry rises pale straw,
      // each edge bent by a fine field (round 10: one moss sward from hall to hall read as a sheet, and tufts strewn
      // at one density over it as wallpaper)
      const W = this.wetAt(x, y) + (this.noise(this.noiseA, x * 0.5 + 60, y * 0.5 + 4000) - 0.5) * 0.08;
      if (W > 0.56) c = scale(c, W > 0.64 ? 0.78 : 0.88);
      else if (W < 0.44) {
        const l = (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 157;
        c = W < 0.36 ? scale(FEN_STRAW, l * 0.8) : half(c, scale(FEN_STRAW, l * 0.8));
      }
      // sedge in clumps as thick as the ground is wet: a fan of stiff blades a hand high, leaning out, darker than the
      // moss and lit at the tips; and in the wettest, reeds standing up out of it
      const gx = Math.floor(x / 10),
        gy = Math.floor(y / 8);
      const gh = hash2(gx, gy, 491);
      if (gh < 0.4) {
        const cw = this.wetAt(gx * 10 + 5, gy * 8 + 4);
        if (gh < Math.max(0.012, (cw - 0.44) * 1.6) * (0.4 + this.noise(this.noiseA, gx * 1.5 + 1300, gy * 1.2 + 2900) * 1.2)) {
          const ax = gx * 10 + 4 + Math.floor(hash2(gx, gy, 492) * 3),
            ay = gy * 8 + 6 + Math.floor(hash2(gx, gy, 493) * 2);
          const up = ay - y;
          if (cw > 0.62 && hash2(gx, gy, 495) < 0.5) {
            // reeds: a few stems standing up out of it, uneven, the tallest with a dark seed head (dark stems in a row
            // two pixels apart read as a barcode)
            for (const [bx, tall, lean] of REEDS)
              if (up >= 0 && up < tall && x === ax + bx + lean * (up >> 2))
                return up === tall - 1 && tall > 7 ? 0x5a4028 : scale(c, up >= tall - 2 ? 1.2 : up === 0 ? 0.7 : 0.92);
          } else if (up >= 0 && up < 6 && x >= ax - 5 && x <= ax + 5)
            for (let b = -3; b <= 3; b++) {
              const tall = 6 - Math.abs(b) - (hash2(gx * 7 + b, gy, 494) < 0.4 ? 1 : 0);
              if (up < tall && x === ax + b + Math.sign(b) * (up >> 1)) return scale(c, up === tall - 1 ? 1.14 : up === 0 ? 0.66 : 0.8);
            }
        }
      }
      // stones gathered at the edges of old fields
      if (this.noise(this.noiseB, x * 0.07 + 600, y * 0.07 + 3300) > 0.62) {
        const sx = Math.floor(x / 7),
          sy = Math.floor(y / 6);
        if (hash2(sx, sy, 449) < 0.3) {
          const ax = sx * 7 + 1 + Math.floor(hash2(sx, sy, 450) * 4),
            ay = sy * 6 + 1 + Math.floor(hash2(sx, sy, 451) * 3);
          const wide = hash2(sx, sy, 452) < 0.5 ? 2 : 1;
          if (y === ay && x >= ax && x <= ax + wide) return x === ax ? 0x8a8676 : 0x74705f;
          if (y === ay + 1 && x >= ax && x <= ax + wide + 1) return scale(c, 0.7);
        }
      }
    }
    // the green maps (forest, autumn, swamp): tufts, clover, a stone, and shade toward a wood
    let k = 1;
    if (nf & F.trees) {
      const w = this.sf(this.soft.wood, x, y + 2);
      if (w > 0.3) k = 1 - Math.min(0.12, (w - 0.3) * 0.5);
    }
    // wildflowers in loose patches over the open sward (bog cotton on the fen): a pale head over a shaded stalk, a few
    // to a patch, muted (saturation is for team colour, blood, fire and magic)
    if (!(nf & F.trees)) {
      const fx = Math.floor(x / 4),
        fy = Math.floor(y / 4);
      const fh = hash2(fx, fy, 487);
      if (fh < 0.2) {
        const fp = this.noise(this.noiseB, x * 0.8 + 3900, y * 0.8 + 1100);
        if (fp > 0.6 && fh < (fp - 0.6) * 2) {
          const ax = fx * 4 + Math.floor(hash2(fx, fy, 488) * 3),
            ay = fy * 4 + 1 + Math.floor(hash2(fx, fy, 489) * 2);
          if (x === ax && y === ay)
            return theme === 'swamp'
              ? 0xc4c4b4
              : theme === 'autumn'
                ? 0xc4a060
                : FLOWERS[Math.floor(hash2(fx, fy, 490) * 3)];
          if (x === ax && y === ay + 1) return scale(c, k * 0.8);
        }
      }
    }
    // a tuft: three blades fanned from one root, the middle tallest, lit at the tip, its root in shade; in the
    // bog a round tussock, lit on top
    const cx = Math.floor(x / 6),
      cy = Math.floor(y / 5);
    const ht = hash2(cx, cy, 431);
    // (half as many as before, and softer: a tuft in every fifth cell over the mottle was the grain of a camouflage)
    if (ht < 0.09 || (ht < 0.2 && ht < 0.09 + Math.max(0, this.dense(cx * 6, cy * 5) - 0.4) * 0.35)) {
      const ax = cx * 6 + 1 + Math.floor(hash2(cx, cy, 432) * 4),
        ay = cy * 5 + 3 + Math.floor(hash2(cx, cy, 433) * 2);
      const dx = x - ax,
        up = ay - y;
      if (theme === 'swamp') {
        if (up >= 0 && up < 3 && Math.abs(dx) <= (up === 2 ? 0 : 1)) return scale(c, k * (up === 0 ? 0.76 : up === 2 ? 1.16 : 1.06));
      } else {
        const tall = dx === 0 ? 3 : dx === -1 || dx === 1 ? 2 : 0;
        if (tall && up >= 0 && up < tall) return scale(c, k * (up === tall - 1 ? 1.1 : up === 0 ? 0.9 : 1.03));
      }
    }
    // clover and moss: a small dark blob, a few pixels across
    const qx = Math.floor(x / 9),
      qy = Math.floor(y / 7);
    if (hash2(qx, qy, 434) < 0.04) {
      const ax = qx * 9 + 2 + hash2(qx, qy, 435) * 5,
        ay = qy * 7 + 2 + hash2(qx, qy, 436) * 3;
      const d = ((x - ax) / 1.8) ** 2 + ((y - ay) / 1.2) ** 2;
      if (d < 1 && hash2(x, y, 437) < 0.85) return scale(c, k * 0.86);
    }
    // a stone in the sward, lit on its left, its shadow the ground's own colour darkened
    // (a grey shadow went blue under the theme's tone and read as a speck of ink)
    const sx = Math.floor(x / 13),
      sy = Math.floor(y / 11);
    if (hash2(sx, sy, 438) < 0.025) {
      const ax = sx * 13 + 3 + Math.floor(hash2(sx, sy, 439) * 7),
        ay = sy * 11 + 3 + Math.floor(hash2(sx, sy, 440) * 6);
      if (y === ay && x === ax) return 0x8a8676;
      if (y === ay && x === ax + 1) return 0x6c6a5c;
      if (y === ay + 1 && (x === ax || x === ax + 1)) return scale(c, k * 0.72);
    }
    return k < 1 ? scale(c, k) : c;
  }

  /**
   * A cart track wandering across the open ground, along a contour of a slow field and faded in and out by another:
   * the distance in pixels from the middle of its nearer rut (two ruts 3px either side of the contour), or 99 off it.
   */
  /**
   * A peat cutting's pixel on the fen, or -1. Each is a bank dug into the moss, seen from the south: under a fibrous
   * brown turf edge its far wall steps down twice (a root mat, the upper face sliced a spade wide, a lit bench, the
   * wet lower face) to brown water in the bottom, with a bruised near rim. Its ends are ragged row by row and its line
   * tilts and bends, so no two are alike; beside it the cut turves dry in small ricks, and now and then a spade is
   * left standing at the far end. Never near a hall. (Ruler-straight banks of one depth, cut black, read at night as a
   * row of coffins.) A whole cutting per cell where the peat zone lies, tested at the cell.
   */
  private peatCut(x: number, y: number, c: number): number {
    // (each cutting, its ricks and its spade lie inside their 64×24 cell: a pixel reads only its own cell)
    const cy = Math.floor(y / 24),
      cx = Math.floor((x + cy * 23) / 64);
    if (hash2(cx, cy, 446) > 0.5) return -1;
    const x0 = cx * 64 - cy * 23,
      y0 = cy * 24;
    if (this.noise(this.noiseA, (x0 + 32) * 0.06 + 2900, (y0 + 10) * 0.06 + 500) <= 0.72) return -1;
    const m = this.map;
    for (const st of m.starts)
      if (Math.abs(st.tx * 16 - x0 - 32) < 320 && Math.abs(st.tz * 16 - y0 - 10) < 288) return -1;
    const w = 16 + Math.floor(hash2(cx, cy, 447) * 19),
      east = hash2(cx, cy, 450) < 0.5;
    const ox = (east ? 4 : 23) + Math.floor(hash2(cx, cy, 448) * (38 - w)),
      oy = y0 + 6 + Math.floor(hash2(cx, cy, 449) * 3);
    // whole on open sward, clear of the cart tracks (a track or a marsh edge cut through a bank left a stub)
    for (let k = 0; k <= 4; k++) {
      const px = x0 + ox - (east ? 4 : 23) + Math.round(((w + 27) * k) / 4),
        py = oy + 5;
      if (m.groundAt(px >> 4, py >> 4) !== Ground.Grass || this.track(px, py) < 9) return -1;
    }
    const lx = x - x0 - ox;
    // the ricks: courses of turves stacked to dry, each lit on top, beside one end
    const rx = east ? lx - w - 3 : lx + 23,
      ry = y - oy + 4;
    if (rx >= 0 && rx < 20 && ry >= 0 && ry < 7) {
      const n = rx < 10 ? 0 : 1;
      if (n === 0 || hash2(cx, cy, 481) < 0.6) {
        const ch = (n ? PEAT_RICK_LOW : PEAT_RICK)[ry][rx - n * 10];
        if (ch && ch !== ' ') return ch === 'S' ? scale(c, 0.7) : PEAT_INK[ch];
      }
    }
    // a spade left standing in the turf at the other end
    if (hash2(cx, cy, 482) < 0.3) {
      const sx = east ? lx + 4 : lx - w - 2,
        sy = y - oy + 6;
      const ch = sx >= 0 && sy >= 0 && sy < PEAT_SPADE.length ? PEAT_SPADE[sy][sx] : undefined;
      if (ch && ch !== ' ') return ch === 'S' ? scale(c, 0.72) : PEAT_INK[ch];
    }
    if (lx < -1 || lx > w) return -1;
    // the bank tilts and bends a pixel or two along its length
    const tilt = (hash2(cx, cy, 483) - 0.5) * 0.16;
    const wob = Math.round((this.noise(this.noiseB, x * 0.5 + cx * 90, cy * 13 + 700) - 0.5) * 4 + lx * tilt);
    const ly = y - oy - wob;
    if (ly < 0 || ly > 9) return -1;
    // ragged ends: each row its own, stepping in as the cut deepens
    const inset = PEAT_INSET[ly];
    const L = inset + (hash2(cx, ly, 484 + cy) < 0.5 ? 1 : 0),
      R = w - 1 - inset - (hash2(cx, ly, 485 + cy) < 0.5 ? 1 : 0);
    if (lx < L || lx > R) {
      // the end walls: the west end in shade, the east lit
      if (ly >= 2 && ly <= 8 && lx === L - 1) return 0x5e4630;
      if (ly >= 2 && ly <= 8 && lx === R + 1) return 0x8e6e48;
      return -1;
    }
    const f = hash2(x, cy, 451);
    // the turf's cut edge, bitten back a row where a turf was taken whole: brown fibre, the moss hanging over it
    const bite = hash2(Math.floor(x / 3), cy, 486) < 0.35;
    if (ly === 0 && bite) return -1;
    if (ly === 0 || (ly === 1 && bite)) return f < 0.25 ? scale(c, 1.12) : f < 0.6 ? 0x8a6a42 : 0x7c5c38;
    if (ly === 1) return f < 0.35 ? 0x5e4c30 : 0x6c5636;
    // the upper face, cut in slices a spade wide: a seam every few pixels
    if (ly < 4) return hash2(x >> 2, cy, 457) < 0.3 && (x & 3) === 0 ? 0x5e4228 : ly === 2 ? 0x8a643e : 0x7a5836;
    if (ly === 4) return f < 0.12 ? 0x8a6a46 : 0xa4825a;
    // the lower face, wet and a darker brown (never black: at night that went to a hole), the odd seep shining
    if (ly < 7) return ly === 5 && f < 0.06 ? 0x9a9c96 : ly === 5 ? 0x664a30 : 0x58402a;
    // brown water in the bottom, the sky in it toward the near side, mud at its ends
    if (ly < 9 && (lx <= L + 1 || lx >= R - 1)) return 0x5a4630;
    if (ly === 7) return 0x4c5258;
    if (ly === 8) return hash2(x >> 2, cy, 455) < 0.25 ? 0x9aa6aa : 0x6c7880;
    // the near rim: the moss bruised dark, bare mud only here and there
    return f < 0.4 ? 0x6a5236 : scale(c, 0.8);
  }

  /**
   * The snow's lie over tens of tiles: a colour, -2 for the scoured grey between drifts (its grey under the ripples),
   * or -1 where it lies even (round 10: whole screens of the Winterfold read as one white sheet). Drifts banked across
   * the wind, each a rise with a lit crest and a blue lee under it, tapering out at both ends; on the widest fields a
   * second set laid at an angle; a few scoured hollows of frozen ground; the blue shade in the lee of high ground; and
   * now and then a fox's trail. Shade is set to a value on the snow's ramp (the sward lies above its top, so a scale
   * alone stayed white). View only, like all the grain.
   */
  private snowDrift(x: number, y: number, c: number, nf: number): number {
    const hol = this.snowHollow(x, y, nf);
    if (hol !== -1) return hol;
    const z = this.snowZones(x, y);
    const dj = z[3];
    // the lee of high ground: low snow under a plateau's southern edge lies in its shade a tile or two out
    if (nf & F.level && !this.lift) {
      const lv = this.sf(this.soft.level, x - 10, y - 30) + dj * 8;
      if (lv > 0.3) return lv > 0.5 ? SNOW_LEE[0] : SNOW_LEE[1];
    }
    // (and wind-scalloped: bites a dozen pixels long along the drift and a 2px fray, so its line isn't one smooth curve)
    const T = 0.56 + dj + z[4] + (this.noise(this.noiseA, x * 1.6 + 71, y * 0.55 + 313) - 0.5) * 0.016 + (hash2(x >> 1, y >> 1, 415) - 0.5) * 0.004;
    if (z[0] > T) {
      // a drift's lee: from the edge downwind (`d`, from the slope there), as deep as the drift stands tall above its
      // edge, so each one tapers out at its ends (a band of one width read as a blue worm, a sticker)
      const g = (z[0] - z[1]) / 5;
      if (g > 0.0015) {
        // (its lee swelling and thinning along the drift, and the wind's bites scalloping its edge, lee and crest with it:
        // bands of one width that followed one smooth curve read as ruled streaks)
        const st = Math.min(1, (Math.max(z[0], z[2]) - T) / 0.045),
          L = st * 10 * (0.6 + this.noise(this.noiseA, x * 0.09 + 1201, y * 0.09 + 77) * 0.8);
        let d = (z[0] - T) / g;
        if (d > L * 1.3 + 10) return -1;
        d -= this.windBite(x, y) * 7;
        if (d < 0) return -1;
        // the lee deepest under the crest, feathering out in 2px clumps (it ended on a band of one tone, a ruled stroke)
        if (d < L * 0.4) return SNOW_LEE[0];
        if (d < L * 0.8) return SNOW_LEE[1];
        if (d < L * 1.3 && hash2(x >> 1, y >> 1, 416) < (L * 1.3 - d) / (L * 0.5)) return SNOW_LEE[d < L ? 1 : 3];
        // and its crest lit along the top of the lee in broken runs, the sastrugi's ridges catching the light (a lit line
        // the drift's whole length read as a ruled streak)
        if (st > 0.35 && d >= L * 1.3 && d < L * 1.3 + 1 + st && this.noise(this.noiseA, x * 0.9 + 517, y * 0.9 + 77) > 0.42) return SNOW_CREST;
      }
      return -1;
    }
    const tr = this.foxTrail(x, y);
    if (tr) return SNOW_LEE[tr === 2 ? 0 : 1];
    // (the scoured ground between the drifts meets the open snow in scallops and 2px clumps, a step of shade between:
    // a hard step drew a flat zone like a map region, and one band of shade round it a ruled stroke)
    const sz = z[0] - dj + (this.noise(this.noiseA, x * 1.6 + 911, y * 0.55 + 41) - 0.5) * 0.03;
    if (sz > 0.455) return -1;
    if (sz < 0.405) return -2;
    const k = this.noise(this.noiseA, x * 0.9 + 1717, y * 1.3 + 29) * 0.75 + hash2(x >> 1, y >> 1, 417) * 0.25;
    return k < (0.455 - sz) / 0.05 ? (k < (0.43 - sz) / 0.05 ? -2 : SNOW_LEE[3]) : -1;
  }

  /** The snow's drift field, read once for each pair of pixels along a row: its height here, a few pixels downwind
   * and upwind, a fine smooth jitter that bends every edge cleanly, and how far the threshold is lifted where the two
   * sets of drifts give way to each other. Banked across the wind: long, a few tiles deep. */
  private szf = new Float64Array(5);
  private szKey = -1;
  /** The wind's bites out of a drift's edge: up to 1 at a bite's heart, falling to 0 at its rim; round notches up to a
   * dozen pixels across, one to a cell, each its own size and depth (all of one size, the edge wiggled like a ribbon). */
  private windBite(x: number, y: number) {
    const cx = Math.floor(x / 14),
      cy = Math.floor(y / 14);
    let b = 0;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const h = hash2(cx + i, cy + j, 473),
          r2 = 16 + h * 65,
          dx = x - (cx + i + hash2(cx + i, cy + j, 471)) * 14,
          dy = y - (cy + j + hash2(cx + i, cy + j, 472)) * 14;
        b = Math.max(b, (1 - (dx * dx + dy * dy) / r2) * (0.3 + h * 0.7));
      }
    return b;
  }

  private snowZones(x: number, y: number) {
    const k = y * SIZE + (x >> 1);
    if (k === this.szKey) return this.szf;
    this.szKey = k;
    x &= ~1;
    const z = this.szf;
    // (the second set, turned a third of the way to the diagonal, only on the widest open fields; neither set lies
    // where they meet, so no drift is cut off by the other's)
    const m = this.driftSet(x, y);
    const two = m > 0.56;
    const wx = two ? 0.5 : 0,
      wy = two ? 0.866 : 1;
    z[0] = this.driftH(x, y, two);
    z[1] = this.driftH(x + wx * 5, y + wy * 5, two);
    z[2] = this.driftH(x - wx * 7, y - wy * 7, two);
    z[3] = (this.noise(this.noiseA, x * 0.8 + 2700, y * 0.8 + 1500) - 0.5) * 0.035;
    z[4] = Math.max(0, 0.025 - Math.abs(m - 0.56)) * 3;
    return z;
  }
  /**
   * A scoured hollow, or -1 off one: a single patch of frozen earth where the wind has taken the snow, its edge clean
   * and a little ragged, a dark lip of turf along its windward (upper) edge, a few dead tussocks and a stone or two
   * standing in it. One to a 112×80 cell at most, in the low ground between drifts, on open snow clear of roads,
   * woods, rock, water and high ground. Its edge is clean: no flecks of earth or snow (round 10: hollows strewn as
   * flecks of earth read as noise, a static at night; even a dusting along the rim measured as specks).
   */
  private hvKey = -1;
  private hv = new Float64Array(7);
  private snowHollow(x: number, y: number, nf: number): number {
    if (nf & (F.water | F.dirt | F.level | F.cliff | F.rock)) return -1;
    const cx = Math.floor(x / 112),
      cy = Math.floor(y / 80);
    const H = this.hv;
    const key = cy * 1000 + cx;
    if (key !== this.hvKey) {
      this.hvKey = key;
      H[0] = 0;
      if (hash2(cx, cy, 510) < 0.6) {
        const rx = 20 + hash2(cx, cy, 511) * 18,
          ry = rx * (0.5 + hash2(cx, cy, 512) * 0.15);
        const px = cx * 112 + 56 + Math.round((hash2(cx, cy, 513) - 0.5) * (100 - rx * 2.6)),
          py = cy * 80 + 40 + Math.round((hash2(cx, cy, 514) - 0.5) * (72 - ry * 2.6));
        // (in the low ground: a drift running into one ended cut off at its edge)
        let ok = true;
        for (const [ax, ay] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) if (this.driftAt(px + ax * rx * 1.3, py + ay * ry * 1.5) > 0.54) ok = false;
        // (clear of trees too: bare crowns over the earth broke into specks)
        for (const [ax, ay] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const i = ((py + ay * ry * 1.3) >> 4) * N + ((px + ax * rx * 1.3) >> 4);
          if (ok && (this.near[i] & (F.water | F.dirt | F.level | F.cliff | F.rock) || this.map.trees[i])) ok = false;
        }
        for (const p of this.map.starts) if (ok && Math.abs(p.tx * 16 - px) < 288 && Math.abs(p.tz * 16 - py) < 288) ok = false;
        if (ok) H.set([1, px, py, rx, ry, (hash2(cx, cy, 520) - 0.5) * 2, hash2(cx, cy, 521)]);
      }
    }
    if (!H[0]) return -1;
    const px = H[1],
      py = H[2],
      rx = H[3],
      ry = H[4],
      lobe = H[5],
      lobe2 = 1.5 + H[6] * 0.6;
    const at = (yy: number) => {
      // (an ellipse, a lobe off one shoulder and a smaller one low on the other side: an ellipse alone read as a coin
      // at 1x, and with one lobe a few still did)
      const dx = (x - px) / rx,
        dy = (yy - py) / ry,
        lx = dx - lobe * 0.55,
        ly = dy + 0.35,
        mx = dx + (lobe < 0 ? -0.6 : 0.6),
        my = dy - 0.3;
      return 1 - Math.min(Math.sqrt(dx * dx + dy * dy), Math.sqrt(lx * lx + ly * ly) * 1.6, Math.sqrt(mx * mx + my * my) * lobe2) + (this.noise(this.noiseA, x * 0.22 + 5300, yy * 0.22 + 2100) - 0.5) * 1.1 + (this.noise(this.noiseB, x * 0.08 + 700, yy * 0.08 + 4700) - 0.5) * 1.4;
    };
    if (Math.abs(x - px) > rx * 1.6 || Math.abs(y - py) > ry * 1.6) return -1;
    const e = at(y);
    if (e < 0) return -1;
    // the windward lip: the turf at the upper edge in shadow under the snow's overhang
    // (only along its top: down its sides the lip drew an outline, its stair-steps lone dark pixels)
    if (y < py - ry * 0.35 && at(y - 2) < 0) return 0x847a64;
    // tussocks and a stone or two, standing in it
    for (let k = 0; k < 6; k++) {
      const ax = Math.round(px + (hash2(cx * 7 + k, cy, 516) - 0.5) * rx * 1.1),
        ay = Math.round(py + (hash2(cx * 7 + k, cy, 517) - 0.5) * ry * 0.9);
      const dx = x - ax,
        dy = y - ay;
      if (dx < -3 || dx > 4 || dy < -4 || dy > 1) continue;
      if (k < 2 + Math.floor(hash2(cx, cy, 518) * 3)) {
        // a dead tussock: straw blades fanned up, lit at the tips, its shadow on the earth
        // (blades apart, the outer ones leaning out: filled in, a tussock read as a tent)
        for (const [bx, tall, lean] of TUSSOCK)
          if (dy <= 0 && -dy < tall && dx === bx + lean * (-dy >> 1)) return -dy === tall - 1 ? 0xaa9e74 : 0x7e7258;
      } else if (k >= 4 && hash2(cx * 7 + k, cy, 519) < 0.7) {
        // a stone, lit on its left, its shadow on the earth (no snow cap: two white pixels on it read as a speck)
        if (dy >= -1 && dy <= 0 && dx >= -1 && dx <= 1) return dx < 0 ? 0x9a9888 : dx === 0 ? 0x86847a : 0x74726a;
        if (dy === 1 && dx >= 0 && dx <= 2) return 0x7c725c;
      }
    }
    // the earth: frozen dun, a little paler where the snow has only just gone, in broad soft patches
    const b2 = this.noise(this.noiseB, x * 0.22 + 2900, y * 0.3 + 1700) + e * 0.25;
    return b2 > 0.56 ? 0xa29880 : 0x968c74;
  }
  /**
   * A frozen pool in the low ground, or -1: a small sheet of pale ice a few tiles across at most, valued near the snow
   * round it (darker, a hole in the snow, read as open water, and open water is blocked ground here; units walk on
   * this). A light rim of drifted snow, a sheen across it, a crack or two. Each lies whole inside its own 64×48 cell,
   * on open snow clear of roads, woods, rock, water and high ground, and well away from the halls.
   */
  private frozenPool(x: number, y: number, nf: number): number {
    if (nf & (F.water | F.dirt | F.level | F.cliff | F.rock | F.trees)) return -1;
    const cx = x >> 6,
      cy = Math.floor(y / 48);
    if (hash2(cx, cy, 478) > 0.05) return -1;
    const rx = 9 + hash2(cx, cy, 479) * 12,
      ry = rx * (0.5 + hash2(cx, cy, 480) * 0.15);
    const px = cx * 64 + 32 + Math.round((hash2(cx, cy, 481) - 0.5) * (40 - rx * 2)),
      py = cy * 48 + 24 + Math.round((hash2(cx, cy, 482) - 0.5) * (40 - ry * 2));
    const dx = (x - px) / rx,
      dy = (y - py) / ry;
    const r = dx * dx + dy * dy;
    if (r > 1.5) return -1;
    if (this.driftAt(px, py) > 0.47) return -1;
    // (whole on open snow: a pool cut by a wood's or a road's flags ended in a straight edge)
    for (const [ax, ay] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
      if (this.near[((py + ay * ry * 1.3) >> 4) * N + ((px + ax * rx * 1.3) >> 4)] & (F.water | F.dirt | F.level | F.cliff | F.rock | F.trees)) return -1;
    for (const p of this.map.starts) if (Math.abs(p.tx * 16 - px) < 288 && Math.abs(p.tz * 16 - py) < 288) return -1;
    const e = 1 - Math.sqrt(r) - (this.noise(this.noiseA, x * 0.9 + 3500, y * 0.9 + 700) - 0.5) * 0.35;
    if (e < 0) return -1;
    // no ring round it (a light rim with a line across read as a road sign): the snow's bank shades its upper edge,
    // and its lower edge runs out under the snow
    const eAt = (yy: number) => 1 - Math.sqrt(dx * dx + ((yy - py) / ry) ** 2) - (this.noise(this.noiseA, x * 0.9 + 3500, yy * 0.9 + 700) - 0.5) * 0.35;
    if (eAt(y - 2) < 0) return eAt(y - 1) < 0 ? POOL_ICE[4] : POOL_ICE[3];
    // one crack, in from the edge part way, jagged
    const ang = hash2(cx, cy, 483) * Math.PI;
    const ca = Math.cos(ang),
      sa = Math.sin(ang);
    const ex = x - px,
      ey = y - py;
    const along = ex * ca + ey * sa,
      across = ex * sa - ey * ca - rx * 0.25 + (this.noise(this.noiseB, x * 0.7 + 800, y * 0.7 + 200) - 0.5) * 5;
    if (Math.abs(across) < 0.5 && along > rx * 0.15 && e > 0.06) return POOL_ICE[4];
    // the sky's sheen: two short slanting glints off the middle
    const u = ex + ey * 1.6 + rx * 0.3;
    if (e > 0.25 && (Math.abs(u) < 0.6 || Math.abs(u + 3) < 0.6) && ex > -rx * 0.55 && ex < -rx * 0.05) return Math.abs(u) < 0.6 ? POOL_ICE[0] : POOL_ICE[1];
    // the sheet: pale at its edge, a shade bluer in a ragged middle
    return e + (this.noise(this.noiseB, x * 0.4 + 1200, y * 0.4 + 2500) - 0.5) * 0.4 > 0.4 ? POOL_ICE[3] : POOL_ICE[2];
  }

  /** Which set of drifts lies here: the second above 0.56. */
  private driftSet(x: number, y: number) {
    return this.noise(this.noiseB, x * 0.012 + 6100, y * 0.012 + 900) + (this.noise(this.noiseA, x * 0.006 + 300, y * 0.006 + 5200) - 0.5) * 0.5;
  }
  /** The drift field of whichever set lies here. */
  private driftAt(x: number, y: number) {
    return this.driftH(x, y, this.driftSet(x, y) > 0.56);
  }
  private driftH(x: number, y: number, two: boolean) {
    if (two) {
      const a = x * 0.866 - y * 0.5 + 4000,
        b = x * 0.5 + y * 0.866;
      return this.noise(this.noiseB, a * 0.28 + 1300, b * 0.7 + 2600) * 0.8 + this.noise(this.noiseA, a * 0.3 + 3800, b * 0.55 + 600) * 0.2;
    }
    return this.noise(this.noiseB, x * 0.28 + 5100, y * 0.7 + 4300) * 0.8 + this.noise(this.noiseA, x * 0.3 + 800, y * 0.55 + 2200) * 0.2;
  }

  /**
   * A fox's trail across the snow: prints a few pixels apart, stepping either side of a contour of a slow field that
   * fades in and out, so a trail wanders over a screen or two and stops. 1 a print, 2 its deeper heel, 0 off it.
   */
  private foxTrail(x: number, y: number): number {
    const cx = Math.floor(x / 5),
      cy = Math.floor(y / 5);
    const px = cx * 5 + 2,
      py = cy * 5 + 2;
    const v = this.trailF(px, py);
    // (the field climbs at most ~0.002 a pixel: past this the trail is out of reach)
    if (v > 0.012 || v < -0.012) return 0;
    if (this.noise(this.noiseA, px * 0.03 + 600, py * 0.03 + 1900) < 0.55) return 0;
    const gx = (this.trailF(px + 1, py) - this.trailF(px - 1, py)) * 0.5,
      gy = (this.trailF(px, py + 1) - this.trailF(px, py - 1)) * 0.5;
    const g = Math.sqrt(gx * gx + gy * gy);
    if (g < 1e-5) return 0;
    const d = v / g;
    if (d > 2.5 || d < -2.5) return 0;
    // the print: the trail's nearest point to the cell's middle, stepped a pixel to one side or the other
    const side = (cx + cy) & 1 ? 1.2 : -1.2;
    const ax = Math.round(px - (gx / g) * (d - side)),
      ay = Math.round(py - (gy / g) * (d - side));
    if (y === ay && x === ax) return 2;
    return y === ay - 1 && x === ax && hash2(cx, cy, 477) < 0.6 ? 1 : 0;
  }

  private trailF(x: number, y: number) {
    return this.noise(this.noiseB, x * 0.035 + 2400, y * 0.035 + 3600) - 0.5;
  }

  /** The Waste's zone fields for a pixel, read once for each pair of pixels along a row: they change over tiles, and
   * the grain runs on every pixel of the crust. 0 the rise's facing, then gravel, scars, ash, bedrock, pans, the wind
   * streaks, grit, and the dry washes' reach and unwarped course. */
  private wz = new Float64Array(10);
  private wzKey = -1;
  private wasteZones(x: number, y: number) {
    const k = y * SIZE + (x >> 1);
    if (k === this.wzKey) return this.wz;
    this.wzKey = k;
    const z = this.wz,
      a = this.noiseA,
      b = this.noiseB;
    x &= ~1;
    z[0] =
      (this.noise(b, x * 0.5 + 3300, y * 0.5 + 2700) - this.noise(b, (x + 4) * 0.5 + 3300, (y - 4) * 0.5 + 2700)) * 30;
    z[1] = this.noise(b, x * 0.09 + 2600, y * 0.09 + 1900);
    z[2] = this.noise(a, x * 0.12 + 2500, y * 0.14 + 700);
    z[3] = this.noise(b, x * 0.07 + 800, y * 0.26 + 400);
    z[4] = this.noise(a, x * 0.11 + 3100, y * 0.13 + 900);
    z[5] = this.noise(b, x * 0.12 + 1700, y * 0.12 + 2300);
    z[6] = this.noise(a, x * 0.035 + 1200, y * 0.55 + 3900) - 0.5;
    z[7] = this.noise(b, x * 0.3 + 1500, y * 0.3 + 3500);
    z[8] = this.noise(a, x * 0.03 + 2000, y * 0.03 + 3600) - 0.42;
    z[9] = this.noise(b, x * 0.1 + 600, y * 0.1 + 3100) - 0.5;
    return z;
  }

  /**
   * A dry wash's pixel on the waste, or -1: a winding watercourse dry for years, a few pixels wide, along an isoline
   * of a slow field (so washes meander for tens of tiles and fade out). Its bed is pale sand strewn with stones; its
   * far bank is a cut face under a lit lip, its near bank a dark edge. View only, like all the grain.
   */
  private wash(x: number, y: number, c: number): number {
    // the slow field read through a warp a tile or so across, so no reach of a wash runs ruler-straight (bilinear
    // noise drew some isolines as straight strokes)
    const field = (px: number, py: number) =>
      this.noise(this.noiseB, (px + (this.noise(this.noiseA, px * 0.35 + 90, py * 0.35 + 1700) - 0.5) * 28) * 0.1 + 600, (py + (this.noise(this.noiseA, px * 0.35 + 2900, py * 0.35 + 40) - 0.5) * 28) * 0.1 + 3100) - 0.5;
    // (where the washes reach first, then the unwarped field: both read once for a pair of pixels)
    const z = this.wasteZones(x, y);
    const f = z[8];
    if (f < 0) return -1;
    // (the warp moves a sample at most ~16px and the field climbs at most ~0.0024 a pixel, so the unwarped field rules
    // out most of the crust before the warped one's three reads)
    const u = z[9];
    if (u > 0.083 || u < -0.083) return -1;
    const v = field(x, y);
    // (the field climbs a few thousandths a pixel at most: past this the wash is out of reach)
    if (v > 0.03 || v < -0.03) return -1;
    const gx = field(x + 1, y) - v,
      gy = field(x, y + 1) - v;
    const g = Math.sqrt(gx * gx + gy * gy);
    if (g < 1e-5) return -1;
    // the bed narrows to nothing where the wash fades out
    const W = 1.5 + 5 * Math.min(1, f * 10);
    const bed = (k: number) => Math.abs((v + gy * k) / g) < W;
    if (bed(0)) {
      // stones washed down and left in the sand
      const cx = Math.floor(x / 4),
        cy = Math.floor(y / 3);
      if (hash2(cx, cy, 462) < 0.3) {
        const ax = cx * 4 + Math.floor(hash2(cx, cy, 463) * 3),
          ay = cy * 3 + Math.floor(hash2(cx, cy, 464) * 2);
        if (y === ay && (x === ax || (x === ax + 1 && hash2(cx, cy, 465) < 0.5))) return scale(c, 1.32);
        if (y === ay + 1 && x >= ax && x <= ax + 1) return scale(c, 0.8);
      }
      // the sand rippled by the last flood, darker in the bed's shade under the far bank
      if (!bed(-1)) return scale(c, 0.82);
      const f1 = this.ripple(x, y - 1),
        f2 = this.ripple(x, y);
      return Math.floor(f1) !== Math.floor(f2) ? scale(c, 1.04) : scale(c, 1.16);
    }
    // the near bank's edge, and the far bank: a cut face a couple of pixels tall, the crust's lip lit above it
    if (bed(-1)) return scale(c, 0.84);
    if (bed(1)) return scale(c, 0.6);
    if (bed(2)) return scale(c, 0.68);
    if (bed(3)) return scale(c, hash2(x, y >> 2, 466) < 0.4 ? 0.68 : 0.78);
    if (bed(4)) return scale(c, 1.14);
    return -1;
  }

  private track(x: number, y: number) {
    const v = this.noise(this.noiseB, x * 0.05 + 3000, y * 0.05 + 1200) - 0.5;
    // (the field climbs at most ~0.0016 a pixel: past this the ruts are out of reach, and the rest is skipped)
    if (v > 0.009 || v < -0.009) return 99;
    const gx = this.noise(this.noiseB, (x + 1) * 0.05 + 3000, y * 0.05 + 1200) - this.noise(this.noiseB, (x - 1) * 0.05 + 3000, y * 0.05 + 1200),
      gy = this.noise(this.noiseB, x * 0.05 + 3000, (y + 1) * 0.05 + 1200) - this.noise(this.noiseB, x * 0.05 + 3000, (y - 1) * 0.05 + 1200);
    const g = Math.sqrt(gx * gx + gy * gy) * 0.5;
    const f = this.noise(this.noiseA, x * 0.04 + 4100, y * 0.04 + 50) - 0.42;
    if (g < 1e-5 || f < 0) return 99;
    // the band narrows to nothing where the track fades (a cut-off end read as a cable laid on the grass)
    const d = Math.abs(v / g);
    return f < 0.05 ? d * (0.05 / Math.max(f, 0.005)) : d;
  }

  /** Where the grain's marks gather: a field a few tiles across, so every screen has both clusters and quiet
   * ground between (an even sprinkle read as noise; at ten tiles a whole base sat in a quiet patch). */
  private dense(x: number, y: number) {
    return this.noise(this.noiseA, x * 0.3 + 913, y * 0.3 + 1377);
  }

  /** The snow's wind-ripple field at a pixel: its whole-number contours are the ripples. */
  private ripple(x: number, y: number) {
    return this.noise(this.noiseA, x * 0.06 + 500, y * 0.42 + 80) * 9 + this.noise(this.noiseB, x * 0.15, y * 0.2) * 2;
  }

  /**
   * Footpaths the first workers and armies will wear, from the map alone: from each hall to the mines near it, and out
   * from it toward the middle of the map. Each bends a tile or two off the straight line, the bend gone at its ends;
   * only sward wears (a path stops at water, rock and woods and goes on beyond). View only, like all wear.
   */
  private wearTracks() {
    const m = this.map,
      mid = N / 2;
    const walk = (seat: number, x1: number, z1: number, w: number) => {
      const S = this.seats[seat],
        x0 = S.cx,
        z0 = S.cz;
      const len = Math.hypot(x1 - x0, z1 - z0),
        n = Math.ceil(len * 2);
      if (!n) return;
      // (the bend is seeded by the end's place in the start's frame, so a seat's mirror bends the same way)
      const du = S.c * (x1 - x0) + S.s * (z1 - z0),
        dv = S.c * (z1 - z0) - S.s * (x1 - x0);
      const seed = (((Math.round(du) + 80) * 7 + Math.round(dv) + 80) % 211) + 1;
      const px = (z0 - z1) / len,
        pz = (x1 - x0) / len;
      let met = false;
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          bend =
            (this.noise(this.noiseA, seed * 37 + t * len * 1.5, seed * 11 + 400) - 0.5) *
            6 *
            Math.min(1, t * 4, (1 - t) * 4);
        const tx = Math.floor(x0 + (x1 - x0) * t + px * bend),
          tz = Math.floor(z0 + (z1 - z0) * t + pz * bend);
        if (!m.inBounds(tx, tz)) continue;
        const k = tz * N + tx;
        if (m.ground[k] !== Ground.Grass || m.trees[k]) continue;
        this.wear[k] = Math.max(this.wear[k], w);
        // where the path first meets a road, clear of the yard
        if (!met && t * len > 6 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => m.groundAt(tx + a, tz + b) === Ground.Dirt)) {
          met = true;
          this.junctions.push({ tx, tz, seat, key: seed });
        }
      }
    };
    for (const [k, S] of this.seats.entries()) {
      for (const g of m.mines) if (Math.hypot(g.tx + 1 - S.cx, g.tz + 1 - S.cz) < 22) walk(k, g.tx + 1, g.tz + 1, 0.58);
      const d = Math.hypot(mid - S.cx, mid - S.cz);
      if (d > 10) walk(k, S.cx + (mid - S.cx) * Math.min(1, 34 / d), S.cz + (mid - S.cz) * Math.min(1, 34 / d), 0.52);
      // a fainter path to the nearest wood's edge, where the hall's people go for timber and kindling
      let best = 1e9,
        bx = 0,
        bz = 0;
      for (let v = -16; v <= 16; v++)
        for (let u = -16; u <= 16; u++) {
          const r = Math.hypot(u, v);
          if (r < 7 || r > 16 || r >= best) continue;
          const tx = Math.floor(S.cx + S.c * u - S.s * v),
            tz = Math.floor(S.cz + S.s * u + S.c * v);
          if (!m.inBounds(tx, tz) || !m.trees[tz * N + tx]) continue;
          best = r;
          bx = tx + 0.5;
          bz = tz + 0.5;
        }
      if (best < 1e9) walk(k, bx, bz, 0.42);
    }
  }

  /** Each start's frame (see `seats`), and which tiles lie in each start's opening. */
  private seatFrames() {
    const m = this.map;
    this.seats = m.starts.map((p) => {
      const cx = p.tx + 1.5,
        cz = p.tz + 1.5;
      const b = Math.atan2(cz - N / 2, cx - N / 2);
      return { cx, cz, c: Math.cos(b), s: Math.sin(b) };
    });
    for (const [k, S] of this.seats.entries())
      for (let tz = Math.max(0, Math.floor(S.cz - OPEN_R)); tz <= Math.min(N - 1, S.cz + OPEN_R); tz++)
        for (let tx = Math.max(0, Math.floor(S.cx - OPEN_R)); tx <= Math.min(N - 1, S.cx + OPEN_R); tx++) {
          const d = Math.hypot(tx + 0.5 - S.cx, tz + 0.5 - S.cz),
            i = tz * N + tx,
            o = this.seatAt[i];
          if (d <= OPEN_R && (o < 0 || d < Math.hypot(tx + 0.5 - this.seats[o].cx, tz + 0.5 - this.seats[o].cz))) this.seatAt[i] = k;
        }
  }

  /**
   * Ramps, the way up onto high ground, are worn bare by traffic: high-ground tiles that meet the low
   * ground with no cliff between, and the tiles a couple either side of them (mapgen's ramps).
   */
  private wearRamps() {
    const m = this.map;
    const edge: number[] = [];
    for (let tz = 1; tz < N - 1; tz++)
      for (let tx = 1; tx < N - 1; tx++) {
        const i = tz * N + tx;
        if (!m.level[i] || m.ground[i] === Ground.Cliff) continue;
        for (const d of [1, -1, N, -N])
          if (!m.level[i + d] && m.ground[i + d] !== Ground.Cliff && m.ground[i + d] !== Ground.Water) {
            edge.push(tx, tz);
            break;
          }
      }
    for (let k = 0; k < edge.length; k += 2)
      for (let dz = -2; dz <= 2; dz++)
        for (let dx = -2; dx <= 2; dx++) {
          const x = edge[k] + dx,
            z = edge[k + 1] + dz;
          if (!m.inBounds(x, z)) continue;
          const i = z * N + x,
            g = m.ground[i];
          if (g === Ground.Cliff || g === Ground.Water || g === Ground.Rock || m.trees[i]) continue;
          const d = Math.max(Math.abs(dx), Math.abs(dz));
          this.wear[i] = Math.max(this.wear[i], d <= 1 ? 0.95 : 0.45);
        }
  }

  /**
   * Where the land's doodads lie, decided once from the map: bones round each lair; fences, a cart,
   * sacks, a signpost and a standard round each village; milestones along the roads; and the
   * foundations of old buildings in a few open meadows away from the starting bases.
   */
  private placeDecor() {
    const m = this.map;
    // (nor in the snow's scoured hollows: a bush or a stump on the bare earth there broke into specks)
    const open = (tx: number, tz: number) =>
      m.inBounds(tx, tz) &&
      !m.trees[tz * N + tx] &&
      !m.occupied[tz * N + tx] &&
      this.fenAt[tz * N + tx] < 0 &&
      (m.ground[tz * N + tx] === Ground.Grass || m.ground[tz * N + tx] === Ground.Dirt) &&
      (m.theme !== 'winter' || this.snowHollow(tx * TPX + 8, tz * TPX + 8, this.near[tz * N + tx]) === -1);
    const add = (tx: number, tz: number, d: Doodad, ox = 8, oy = 14, flip = false, tiles = [tz * N + tx], lit = false, firm = false) => {
      const i = tz * N + tx;
      const list = this.decor.get(i) ?? [];
      list.push({ d, px: tx * TPX + ox, py: tz * TPX + oy, flip, tiles, lit, firm });
      this.decor.set(i, list);
    };
    // a cinder cone on every vent (no tiles to clear it: the vent's own ash is worn ground)
    const vent = ventStamp();
    for (const v of m.vents) add(v.tx, v.tz, vent, 8, 13, false, [], true);
    // Bocage: an earth bank on every bank tile, a row of them one bank; a scorched dish on each old crater (each run
    // of crater tiles, at its middle)
    const banks = new Map<number, Doodad>();
    const bank = (x: number, z: number) => m.inBounds(x, z) && m.banks[z * N + x] === 1;
    for (let i = 0; i < N * N; i++) {
      if (!m.banks[i]) continue;
      const x = i % N,
        z = (i / N) | 0;
      const open = (bank(x, z - 1) ? 0 : 1) | (bank(x + 1, z) ? 0 : 2) | (bank(x, z + 1) ? 0 : 4) | (bank(x - 1, z) ? 0 : 8),
        seed = hash2(x, z, 77) < 0.5 ? 1 : 2,
        key = open * 4 + seed;
      if (!banks.has(key)) banks.set(key, bankStamp(open, seed));
      add(x, z, banks.get(key)!, 0, 0, false, []);
    }
    const crater = craterStamp(),
      seen = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) {
      if (!m.craters[i] || seen[i]) continue;
      let sx = 0,
        sz = 0,
        n = 0;
      const run = [i];
      seen[i] = 1;
      while (run.length) {
        const t = run.pop()!,
          x = t % N,
          z = (t / N) | 0;
        sx += x;
        sz += z;
        n++;
        for (const u of [t - 1, t + 1, t - N, t + N]) if (u >= 0 && u < N * N && m.craters[u] && !seen[u] && Math.abs((u % N) - x) <= 1) (seen[u] = 1), run.push(u);
      }
      const cx = sx / n,
        cz = sz / n,
        tx = Math.round(cx),
        tz = Math.round(cz);
      add(tx, tz, crater, Math.round((cx - tx) * TPX) + 8, Math.round((cz - tz) * TPX) + 8, false, [], true);
    }
    // the Wellwrights' Wheel on its pier at the heart of the Wheelfen's mere
    if (m.shifts.some((s) => s.kind === 'sluice')) add(128, 128, wheelStamp(), 0, 8, false, []);
    // spoil heaped against each vein's flanks and scree at its front corners, past its footprint as ground (see
    // spoilStamps), in the outcrop's own colours (`lit`: untoned); a heap is left off where a track, a wood, water,
    // rock or a step in the land would run under it, and a building raised over it later clears it (`firm`: the
    // vein's own trodden yard doesn't)
    const sp = spoilStamps(),
      dull = spoilStamps(false);
    for (const g of m.mines) {
      const lv = m.level[g.tz * N + g.tx];
      for (const [dx, dz, d, dd, ox, oy] of [
        [-1, 2, sp.west, dull.west, 20, 13],
        [3, 2, sp.east, dull.east, -4, 13],
        [-1, 3, sp.scree[0], dull.scree[0], 14, 8],
        [3, 3, sp.scree[1], dull.scree[1], 2, 8],
      ] as const) {
        const x0 = (g.tx + dx) * TPX + ox - d.ax,
          y0 = (g.tz + dz) * TPX + oy - d.ay;
        const tiles: number[] = [];
        let ok = true;
        for (let tz = Math.floor(y0 / TPX); tz <= Math.floor((y0 + d.pix.h - 1) / TPX); tz++)
          for (let tx = Math.floor(x0 / TPX); tx <= Math.floor((x0 + d.pix.w - 1) / TPX); tx++) {
            if (tx >= g.tx && tx <= g.tx + 2 && tz >= g.tz && tz <= g.tz + 2) continue;
            ok &&= open(tx, tz) && m.level[tz * N + tx] === lv && this.wear[tz * N + tx] < 0.3;
            tiles.push(tz * N + tx);
          }
        if (!ok) continue;
        add(g.tx + dx, g.tz + dz, d, ox, oy, false, tiles, true, true);
        this.decor.get((g.tz + dz) * N + g.tx + dx)!.at(-1)!.dry = { vein: g.tz * N + g.tx, d: dd };
        // (and the row in front: a bush there stood up into the heap)
        for (const t of tiles) this.spoiled[t] = this.spoiled[Math.min(t + N, N * N - 1)] = 1;
      }
    }
    const bones = boneStamps();
    for (const L of m.lairs) {
      const cx = L.tx + 1.5,
        cz = L.tz + 1.5;
      for (let tz = L.tz - 4; tz <= L.tz + 6; tz++)
        for (let tx = L.tx - 4; tx <= L.tx + 6; tx++) {
          const d = Math.hypot(tx + 0.5 - cx, tz + 0.5 - cz);
          if (d < 2 || d > 5.5 || !open(tx, tz)) continue;
          const h = hash2(tx, tz, 301);
          if (h < 0.32 - (d - 2) * 0.06) add(tx, tz, bones[Math.floor(hash2(tx, tz, 302) * bones.length)], 4 + Math.floor(hash2(tx, tz, 303) * 9), 10 + Math.floor(hash2(tx, tz, 304) * 5), h < 0.2);
        }
    }
    const fences = fenceStamps(),
      V = villageStamps();
    for (const v of m.villages) {
      // a fence along the yard's south side, broken in places, clutter and a cart about the edges
      for (let tx = v.tx - 1; tx <= v.tx + 3; tx++) if (open(tx, v.tz + 3) && hash2(tx, v.tz, 311) < 0.75) add(tx, v.tz + 3, fences[Math.floor(hash2(tx, v.tz, 312) * fences.length)], 8, 6);
      const ring: [number, number][] = [];
      for (let tz = v.tz - 1; tz <= v.tz + 3; tz++) for (let tx = v.tx - 2; tx <= v.tx + 4; tx++) if ((tx < v.tx || tx > v.tx + 2) && open(tx, tz)) ring.push([tx, tz]);
      const pick = (k: number) => ring.splice(Math.floor(hash2(v.tx, v.tz, 320 + k) * ring.length), 1)[0];
      for (const [k, d] of [[0, V.cart], [1, V.sacks], [2, V.sacks], [3, V.post], [4, V.standard]] as const) {
        const t = ring.length ? pick(k) : null;
        if (t) add(t[0], t[1], d, 8, 13, hash2(t[0], t[1], 321) < 0.5);
      }
    }
    // milestones: now and then on the grass beside a road
    const mile = milestoneStamp();
    for (let tz = 1; tz < N - 1; tz++)
      for (let tx = 1; tx < N - 1; tx++) {
        if (m.ground[tz * N + tx] !== Ground.Dirt || hash2(tx, tz, 331) > 0.012) continue;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!open(tx + dx, tz + dz) || m.ground[(tz + dz) * N + tx + dx] !== Ground.Grass) continue;
          add(tx + dx, tz + dz, mile, dx > 0 ? 4 : dx < 0 ? 12 : 8, dz < 0 ? 15 : 12);
          break;
        }
      }
    // ruins: at most one per 28-tile cell, on open meadow well away from bases, villages and lairs
    const C = 28;
    for (let cz = 0; cz < N / C; cz++)
      for (let cx = 0; cx < N / C; cx++) {
        if (hash2(cx, cz, 341) > 0.45) continue;
        const w = 2 + Math.floor(hash2(cx, cz, 342) * 3),
          h = 2 + Math.floor(hash2(cx, cz, 343) * 2);
        const tx0 = cx * C + 3 + Math.floor(hash2(cx, cz, 344) * (C - w - 6)),
          tz0 = cz * C + 3 + Math.floor(hash2(cx, cz, 345) * (C - h - 6));
        const far = (p: { tx: number; tz: number }, r: number) => Math.hypot(p.tx - tx0, p.tz - tz0) > r;
        if (!m.starts.every((p) => far(p, 22)) || !m.villages.every((p) => far(p, 8)) || !m.lairs.every((p) => far(p, 8))) continue;
        const tiles: number[] = [];
        let ok = true;
        for (let tz = tz0 - 1; tz <= tz0 + h && ok; tz++)
          for (let tx = tx0 - 1; tx <= tx0 + w && ok; tx++) {
            ok = open(tx, tz) && m.ground[tz * N + tx] === Ground.Grass && m.level[tz * N + tx] === m.level[tz0 * N + tx0];
            tiles.push(tz * N + tx);
          }
        if (!ok) continue;
        const r = ruinStamp(w, h, cx * 7 + cz);
        add(tx0 + (w >> 1), tz0 + h - 1, r, (w & 1) * 8, 16, hash2(cx, cz, 346) < 0.5, tiles);
      }
    this.boardwalks(add);
    this.opening(open, add);
    this.meadow(open, add);
    this.landmarks(open, add);
  }

  /**
   * Each start's opening dressed as a lived-in meadow, the same for every seat (placed in the start's frame, `seats`):
   * clumps of three to eight tufts, flowers and low shrubs along path verges, at the woods' edges and round rocks; a
   * fallen log or a stump where a wood faces the hall; a waymark, a cairn or a broken fence where a path meets a road.
   * Nothing raised within 8 tiles of the hall (its building ground), all of it low and in the sward's own values.
   */
  private opening(
    open: (tx: number, tz: number) => boolean,
    add: (tx: number, tz: number, d: Doodad, ox?: number, oy?: number, flip?: boolean, tiles?: number[]) => void,
  ) {
    const m = this.map;
    if (!this.heath) return;
    const D = this.detail,
      mile = milestoneStamp(),
      fences = fenceStamps();
    const R = OPEN_R - 4;
    const free = (tx: number, tz: number) => m.inBounds(tx, tz) && open(tx, tz) && m.ground[tz * N + tx] === Ground.Grass && this.wear[tz * N + tx] < 0.3;
    for (const [k, S] of this.seats.entries()) {
      const turn = S.c < 0;
      /** Put a stamp with its foot at (u, v) tiles plus (ou, ov) pixels in the start's frame. */
      const put = (u: number, v: number, ou: number, ov: number, d: Doodad, flip: boolean) => {
        const fx = Math.floor((S.cx + S.c * u - S.s * v) * 16 + S.c * ou - S.s * ov),
          fz = Math.floor((S.cz + S.s * u + S.c * v) * 16 + S.s * ou + S.c * ov);
        const tx = fx >> 4,
          tz = fz >> 4;
        if (!free(tx, tz)) return false;
        add(tx, tz, d, fx - tx * 16, fz - tz * 16, flip !== turn);
        return true;
      };
      const pick = <T>(a: T[], h: number) => a[Math.floor(h * a.length)];
      // clumps, one try in each 3-tile cell, thinning toward the edge of the opening
      for (let v = -R; v <= R; v += 3)
        for (let u = -R; u <= R; u += 3) {
          const H = (j: number) => hash2(u + 64, v + 64, j);
          if (H(503) > 0.9 * Math.min(1, (R - Math.hypot(u, v)) / 8)) continue;
          // (a few tries in the cell for a place with a reason: a verge, a wood's edge, a rock)
          let cu = 0,
            cv = 0,
            kind = 0;
          for (let t = 0; t < 3 && !kind; t++) {
            cu = u + Math.floor(H(501 + t * 7) * 3);
            cv = v + Math.floor(H(502 + t * 7) * 3);
            const tx = Math.floor(S.cx + S.c * cu - S.s * cv),
              tz = Math.floor(S.cz + S.s * cu + S.c * cv);
            if (Math.hypot(cu, cv) < 5 || !free(tx, tz)) continue;
            const f = this.near[tz * N + tx];
            kind = f & (F.rock | F.cliff) ? 1 : f & F.trees ? 2 : f & F.dirt ? 3 : H(505) < 0.45 ? 4 : 0;
          }
          if (!kind) continue;
          const r = Math.hypot(cu, cv);
          const n = 3 + Math.floor(H(504) * 6);
          for (let j = 0; j < n; j++) {
            const h = H(550 + j);
            const shrub = r >= 8 && (kind === 2 ? h < 0.3 : kind === 1 ? h < 0.25 : kind === 3 ? h < 0.08 : false);
            const d = shrub ? pick(this.shrubs, H(570 + j)) : h > (kind === 3 ? 0.5 : 0.65) ? pick(this.blooms, H(570 + j)) : pick(D.tufts, H(570 + j));
            put(cu, cv, (H(510 + j) - 0.5) * 22, (H(530 + j) - 0.5) * 14, d, H(590 + j) < 0.5);
          }
        }
      // a log or a stump where a wood faces the hall: grass toward the hall, trees behind
      let logs = 0;
      for (let v = -R; v <= R && logs < 5; v++)
        for (let u = -R; u <= R && logs < 5; u++) {
          const r = Math.hypot(u, v);
          if (r < 9 || r > R || hash2(u + 64, v + 64, 560) > 0.3) continue;
          const at = (q: number) => [Math.floor(S.cx + S.c * u * q - S.s * v * q), Math.floor(S.cz + S.s * u * q + S.c * v * q)];
          const [tx, tz] = at(1),
            [bx, bz] = at(1 + 1.5 / r),
            [hx, hz] = at(1 - 1.5 / r);
          if (!free(tx, tz) || !m.inBounds(bx, bz) || !m.trees[bz * N + bx] || !free(hx, hz)) continue;
          const h = hash2(u + 64, v + 64, 561);
          if (put(u, v, 0, 0, h < 0.6 ? pick(this.logs, hash2(u + 64, v + 64, 562)) : pick(this.stumps, hash2(u + 64, v + 64, 562)), h < 0.3)) logs++;
        }
      // where a path meets a road: a waymark, a cairn, or a short fence, broken
      for (const J of this.junctions) {
        if (J.seat !== k || Math.hypot(J.tx + 0.5 - S.cx, J.tz + 0.5 - S.cz) < 8) continue;
        const ju = S.c * (J.tx + 0.5 - S.cx) + S.s * (J.tz + 0.5 - S.cz),
          jv = S.c * (J.tz + 0.5 - S.cz) - S.s * (J.tx + 0.5 - S.cx);
        const h = hash2(J.key, 7, 563);
        for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, 1]]) {
          const u = Math.round(ju) + a,
            v = Math.round(jv) + b;
          if (h < 0.4 ? put(u, v, 0, -1, mile, false) : h < 0.7 ? put(u, v, 0, -1, cairnStamp(J.key), false) : put(u, v, -6, -2, pick(fences, hash2(J.key, 1, 564)), false) && (put(u, v, 8, -2, pick(fences, hash2(J.key, 2, 564)), false), true))
            break;
        }
      }
    }
  }

  /**
   * The green maps' fields given a little of a country's history, in small drifts where something put them: stones
   * at the foot of a cliff or an outcrop, stumps and a log at a wood's edge or round a lone tree, a stone, a bush or a
   * rare cairn on a track's verge. Large calm ground lies between, and the open middle, where the armies meet, is
   * mostly left bare. All low, nothing a man could not step over, never on a path or a yard (round 9).
   */
  private meadow(
    open: (tx: number, tz: number) => boolean,
    add: (tx: number, tz: number, d: Doodad, ox?: number, oy?: number, flip?: boolean, tiles?: number[]) => void,
  ) {
    const m = this.map;
    if (!this.heath) return;
    const hall = (tx: number, tz: number) => Math.min(...m.starts.map((p) => Math.hypot(p.tx + 1.5 - tx, p.tz + 1.5 - tz)));
    const free = (tx: number, tz: number) => {
      const i = tz * N + tx;
      return open(tx, tz) && m.ground[i] === Ground.Grass && this.wear[i] < 0.3 && !this.decor.has(i) && hall(tx, tz) >= 5;
    };
    const C = 12;
    for (let cz = 0; cz < N / C; cz++)
      for (let cx = 0; cx < N / C; cx++) {
        if (hash2(cx, cz, 371) > 0.6) continue;
        // (a drift needs a reason to lie where it does: things scattered evenly over open sward read as confetti)
        let ax = -1,
          az = -1,
          kind = 0;
        for (let t = 0; t < 12 && !kind; t++) {
          ax = cx * C + Math.floor(hash2(cx, cz, 380 + t) * C);
          az = cz * C + Math.floor(hash2(cx, cz, 400 + t) * C);
          if (ax >= N || az >= N || !free(ax, az)) continue;
          const f = this.near[az * N + ax];
          kind = f & (F.cliff | F.rock | F.level) ? 1 : f & F.trees ? 2 : f & F.dirt ? 3 : 0;
        }
        if (!kind || (Math.hypot(ax - N / 2, az - N / 2) < N * 0.18 && hash2(cx, cz, 372) < 0.75)) continue;
        const n = 2 + Math.floor(hash2(cx, cz, 373) * 3);
        for (let j = 0, placed = 0; j < n * 3 && placed < n; j++) {
          const tx = ax + Math.floor(hash2(cx, cz, 420 + j) * 5) - 2,
            tz = az + Math.floor(hash2(cx, cz, 440 + j) * 5) - 2;
          if (!m.inBounds(tx, tz) || !free(tx, tz)) continue;
          placed++;
          const pick = hash2(cx, cz, 374 + j * 17),
            flip = hash2(cx, cz, 375 + j * 17) < 0.5,
            ox = 4 + Math.floor(hash2(cx, cz, 376 + j * 17) * 9),
            oy = 11 + Math.floor(hash2(cx, cz, 377 + j * 17) * 4);
          const any = <T>(a: T[]) => a[Math.floor(hash2(tx, tz, 378) * a.length)];
          const wood = this.near[tz * N + tx] & F.trees;
          let d: Doodad;
          if (kind === 3 && placed === 1 && pick < 0.2 && hall(tx, tz) > 14) d = cairnStamp(cx + cz);
          else if (kind === 1) d = pick < 0.8 ? any(this.fieldStones) : any(this.bushes);
          else if (kind === 2) d = pick < 0.4 ? any(this.stumps) : pick < 0.6 && wood ? any(this.logs) : pick < 0.85 ? any(this.bushes) : any(this.fieldStones);
          else d = pick < 0.5 ? any(this.fieldStones) : pick < 0.8 ? any(this.bushes) : any(this.stumps);
          add(tx, tz, d, ox, oy, flip);
        }
      }
  }

  /**
   * The fen's wetness at every tile corner, 0 dry … 1 wet, about 0.5 on average: two octaves of the noise read in each
   * start's frame and summed over the starts, so every half of the map is the other's turned (and no seam where two
   * meet), patches a few tiles to several across. Calm (0.5) on the building ground round each hall.
   */
  private fenWet() {
    if (this.map.theme !== 'swamp') return;
    const W = new Float32Array((N + 1) * (N + 1)),
      g = 2.2 / Math.sqrt(this.seats.length);
    for (let tz = 0; tz <= N; tz++)
      for (let tx = 0; tx <= N; tx++) {
        let v = 0,
          near = 1e9;
        for (const S of this.seats) {
          const dx = tx - S.cx,
            dz = tz - S.cz;
          const u = S.c * dx + S.s * dz,
            w = S.c * dz - S.s * dx;
          v += this.noise(this.noiseA, u * 0.7 + 2000, w * 0.7 + 2000) * 0.7 + this.noise(this.noiseB, u * 1.6 + 900, w * 1.6 + 1300) * 0.3 - 0.5;
          near = Math.min(near, Math.hypot(dx, dz));
        }
        W[tz * (N + 1) + tx] = 0.5 + v * g * Math.min(1, Math.max(0, (near - 11) / 8));
      }
    this.wet = W;
  }
  /** The fen's wetness at a pixel, between its tile's corners. */
  private wetAt(x: number, y: number) {
    const W = this.wet!;
    const fx = Math.min(N - 1e-3, Math.max(0, x / 16)),
      fy = Math.min(N - 1e-3, Math.max(0, y / 16));
    const ix = fx | 0,
      iy = fy | 0,
      ax = fx - ix,
      ay = fy - iy;
    const i = iy * (N + 1) + ix;
    return W[i] + (W[i + 1] - W[i]) * ax + (W[i + N + 1] - W[i]) * ay + (W[i] - W[i + 1] - W[i + N + 1] + W[i + N + 2]) * ax * ay;
  }

  /**
   * The fen's wet ground, placed once (`fen`): in each start's frame, one try in each 8-tile cell out to 72 tiles, kept
   * where that start is the nearest by a margin (the seam between two halves stays calm), clear of its building ground
   * (13 tiles), of paths, roads, woods, water, rock and high ground, and of mines, villages, lairs, leys and ruins.
   * View only: units walk through all of it.
   */
  private fenSpots() {
    const m = this.map;
    if (m.theme !== 'swamp') return;
    const away = (tx: number, tz: number) => {
      const d = (p: { tx: number; tz: number }, r: number) => Math.hypot(p.tx - tx, p.tz - tz) > r;
      return m.mines.every((p) => d(p, 5)) && m.villages.every((p) => d(p, 6)) && m.lairs.every((p) => d(p, 6)) && m.leys.every((p) => d(p, 4)) && m.ruins.every((p) => d(p, 4));
    };
    /** The tiles a spot would cover if every one is open sward on one level, clear of paths and other spots. */
    const fits = (S: { c: number; s: number }, cx: number, cz: number, rx: number, ry: number) => {
      const R = Math.ceil(rx * 1.2 + 1),
        tiles: number[] = [];
      const lv = m.inBounds(Math.floor(cx), Math.floor(cz)) ? m.level[Math.floor(cz) * N + Math.floor(cx)] : -1;
      if (lv < 0) return null;
      for (let tz = Math.floor(cz) - R; tz <= Math.floor(cz) + R; tz++)
        for (let tx = Math.floor(cx) - R; tx <= Math.floor(cx) + R; tx++) {
          const dx = tx + 0.5 - cx,
            dz = tz + 0.5 - cz;
          const a = (S.c * dx + S.s * dz) / (rx + 0.7),
            b = (S.c * dz - S.s * dx) / (ry + 0.7);
          if (a * a + b * b > 1.45) continue;
          const i = tz * N + tx;
          // (marsh may meet it: a pool at a bog's edge is the bog spilling out)
          if (!m.inBounds(tx, tz) || (m.ground[i] !== Ground.Grass && m.ground[i] !== Ground.Marsh) || m.trees[i] || m.occupied[i] || m.level[i] !== lv || this.wear[i] > 0 || this.fenAt[i] >= 0) return null;
          tiles.push(i);
        }
      return tiles;
    };
    for (const [k, S] of this.seats.entries())
      for (let v = -75; v < 75; v += 5)
        for (let u = -75; u < 75; u += 5) {
          const H = (j: number) => hash2(u + 100, v + 100, j);
          if (H(601) > 0.85) continue;
          const kind = H(602) < 0.55 ? 1 : 0;
          const rx = kind ? 1.4 + H(603) * 1.1 : 2.4 + H(603) * 2,
            ry = rx * (0.55 + H(604) * 0.25);
          // (a few tries in the cell for room: one fell on a road or a wood too often, and the fen stayed bare)
          for (let t = 0; t < 4; t++) {
            const cu = u + 2.5 + (H(605 + t * 2) - 0.5) * 5,
              cv = v + 2.5 + (H(606 + t * 2) - 0.5) * 5;
            if (Math.hypot(cu, cv) < 13 + rx) continue;
            const cx = S.cx + S.c * cu - S.s * cv,
              cz = S.cz + S.s * cu + S.c * cv;
            const own = Math.hypot(cx - S.cx, cz - S.cz);
            if (this.seats.some((o, j) => j !== k && Math.hypot(cx - o.cx, cz - o.cz) < own + 5)) continue;
            if (!away(cx, cz)) continue;
            // (bog lies in the low wet ground, not on the dry rises)
            if (this.wetAt(cx * 16, cz * 16) < (kind ? 0.52 : 0.46)) continue;
            const tiles = fits(S, cx, cz, rx, ry);
            if (!tiles) continue;
            for (const i of tiles) this.fenAt[i] = this.fen.length;
            this.fen.push({ x: cx * 16, y: cz * 16, rx: rx * 16, ry: ry * 16, c: S.c, s: S.s, kind, key: ((u + 100) * 7 + v + 100) % 997 });
            break;
          }
        }
  }

  /** How deep a pixel lies in a fen spot: above 0 inside it, its rim a little below. Bent by a fine field sampled in
   * the spot's own frame (so a seat's mirror bends the same), which `fu`/`fv` hold after the call. */
  private fu = 0;
  private fv = 0;
  private fenDepth(S: { x: number; y: number; rx: number; ry: number; c: number; s: number; kind: number; key: number }, x: number, y: number) {
    const dx = x + 0.5 - S.x,
      dy = y + 0.5 - S.y;
    const u = S.c * dx + S.s * dy,
      v = S.c * dy - S.s * dx;
    this.fu = u + S.key * 41 + 3000;
    this.fv = v + S.key * 17 + 3000;
    const a = u / S.rx,
      b = v / S.ry;
    let d = Math.sqrt(a * a + b * b);
    let w = 0;
    if (S.kind) {
      // a pool: two lobes off its sides, and reaching out along the low ground where the fen is wetter (round 11: each
      // pool was a near-circle, a disc set in the sward)
      const t = S.key * 2.4,
        t2 = t + 2.2 + (S.key % 7) * 0.2;
      const l1 = Math.hypot(a - 0.6 * Math.cos(t), b - 0.6 * Math.sin(t)) * 1.5,
        l2 = Math.hypot(a - 0.55 * Math.cos(t2), b - 0.55 * Math.sin(t2)) * 1.8;
      d = Math.min(d, l1, l2);
      w = (this.wetAt(x, y) - 0.62) * 2.5;
    }
    // (two scales: one broad bend alone left every spot a clean ellipse, a sunk plate)
    const e = 1 - d + w + (this.noise(this.noiseA, this.fu * 0.3, this.fv * 0.3) - 0.5) * 0.5 + (this.noise(this.noiseB, this.fu * 0.9, this.fv * 0.9) - 0.5) * 0.3;
    // faded out before the edge of the tiles the spot holds (`fenSpots`' fits), so nothing of it is cut on a tile's line
    const g = Math.hypot(u / (S.rx + 11.2), v / (S.ry + 11.2));
    return Math.min(e, (1.2 - 11.4 / (S.ry + 11.2) - g) * 4 - 0.24);
  }

  /** Whether a pixel of a fen spot is wet bog: the whole of a pool's middle, a hollow's deeper parts. */
  private fenPool(S: { x: number; y: number; rx: number; ry: number; c: number; s: number; kind: number; key: number; walk?: boolean }, x: number, y: number) {
    const e = this.fenDepth(S, x, y);
    if (S.kind) return this.poolDepth(e, x, y) > 0.16;
    // (under a boardwalk's run the bog lies open: planks laid over dry moss read as a fence fallen flat)
    const w = S.walk ? Math.max(0, 0.3 - Math.abs(y + 0.5 - S.y) / 40) : 0;
    return e > 0.06 && this.noise(this.noiseB, this.fu * 1.1 + 300, this.fv * 1.1 + 500) + e * 0.3 + w > 0.72;
  }

  /** How deep a pixel lies in a pool's bog (above 0.16 in it), from its `fenDepth` (which sets `fu`/`fv`). The edge is
   * broken both ways by a fine field and in 2px clumps, so sward stands in it and mud lies out past it (cut on one
   * depth, it was a clean line round a disc). */
  private poolDepth(e: number, x: number, y: number) {
    return e + (this.noise(this.noiseA, this.fu * 3 + 3300, this.fv * 3 + 1700) - 0.5) * 0.6 + (this.noise(this.noiseB, this.fu * 6 + 800, this.fv * 6 + 2100) - 0.5) * 0.3 + (hash2(x >> 1, y >> 1, 837) - 0.5) * 0.14;
  }

  /** Reeds and sedge in clumps rooted in a spot's bog, upright on the screen whatever the frame's turn, a pool's edge
   * thick with tussocks (sedge fans) that break its line: -1 off them. */
  private bogReeds(S: { x: number; y: number; rx: number; ry: number; c: number; s: number; kind: number; key: number; walk?: boolean }, x: number, y: number, c: number) {
    for (let gy = Math.floor(y / 6); gy <= Math.floor((y + 9) / 6); gy++)
      for (let gx = Math.floor((x - 4) / 7); gx <= Math.floor((x + 4) / 7); gx++) {
        const h = hash2(gx, gy, 831 + S.key);
        if (h > 0.85) continue;
        const ax = gx * 7 + 2 + Math.floor(hash2(gx, gy, 832) * 3),
          ay = gy * 6 + 3 + Math.floor(hash2(gx, gy, 833) * 2);
        const up = ay - y;
        if (up < 0 || up > 9 || Math.abs(x - ax) > 4) continue;
        const b = S.kind ? this.poolDepth(this.fenDepth(S, ax, ay), ax, ay) : this.fenPool(S, ax, ay) ? 1 : 0;
        const edge = S.kind > 0 && b > 0.02 && b < 0.36;
        if (edge ? false : b <= 0.16 || h > 0.5) continue;
        if (h < 0.22 && !edge) {
          for (const [bx, tall, lean] of REEDS)
            if (up < tall && x === ax + bx + lean * (up >> 2)) return up === tall - 1 && tall > 7 ? 0x5a4028 : scale(c, up >= tall - 2 ? 1.15 : up === 0 ? 0.7 : 0.9);
        } else
          for (let b = -3; b <= 3; b++) {
            const tall = 5 - Math.abs(b) - (hash2(gx * 7 + b, gy, 834) < 0.4 ? 1 : 0);
            if (up < tall && x === ax + b + Math.sign(b) * (up >> 1)) return scale(c, up === tall - 1 ? 1.1 : up === 0 ? 0.66 : 0.82);
          }
      }
    return -1;
  }

  /**
   * A fen spot's pixel, or -1 off it (the sward as it is). A hollow: dark wet peat, moss hummocks, bog cotton, wet bog
   * in its deeper parts. A pool: a shallow bog you could wade, choked with reeds and sedge, mud a step under the wet
   * sward with green scum and a dull sheen on it, and only small dark glints of water. Never open water with a bank:
   * valued like the river, it read as blocked ground, and walkable ground must never look blocked (round 10).
   */
  private fenPaint(x: number, y: number, c: number): number {
    const S = this.fen[this.fenAt[(y >> 4) * N + (x >> 4)]];
    this.fenMode = 0;
    const e = this.fenDepth(S, x, y);
    if (e < -0.24) return -1;
    const fu = this.fu,
      fv = this.fv;
    const reed = this.bogReeds(S, x, y, c);
    if (reed >= 0) return reed;
    if (this.fenPool(S, x, y)) {
      // (red level with green, so the theme keeps it an olive-brown: green over red it toned to one more moss, and red
      // over green went mauve under the night)
      const mud = this.noise(this.noiseA, fu * 0.4 + 2500, fv * 0.4 + 700) > 0.5 ? 0x6e6834 : 0x66602e;
      // tussocks of sward standing in a hollow's bog
      if (!S.kind && hash2(x >> 1, y >> 1, 835) < 0.3) return scale(c, 0.9);
      // a little open water here and there: a dark glint, a grey lit edge under its north rim (painted as ground: the
      // shader's sway on a few pixels of water drew the mud round them into them)
      const o = this.noise(this.noiseB, fu * 4 + 700, fv * 4 + 1900);
      if (e > 0.25 && o > 0.7) return this.noise(this.noiseB, (fu - S.s) * 4 + 700, (fv - S.c) * 4 + 1900) > 0.7 ? 0x3a403c : 0x76807a;
      // green scum in drifts over the mud, a dull sheen across it
      const sc = this.noise(this.noiseA, fu * 0.3 + 1500, fv * 0.3 + 300);
      if (sc > 0.67) return sc > 0.71 ? 0x86a250 : 0x7e9a4a;
      if (e > 0.25 && hash2(x >> 3, y, 836 + S.key) < 0.05) return 0x8c8a6c;
      return mud;
    }
    // reeds in beds round a hollow's bog: stems rising from a root a few pixels below, up to five tall, the odd one in
    // seed (round a pool they drew a dark ring, a bank by another name: its reeds stand through it instead)
    const bed = S.kind ? 0 : this.noise(this.noiseA, fu * 0.12 + 50, fv * 0.12 + 90);
    if (bed > 0.5 && hash2(x, S.key, 813) < 0.7) {
      for (let k = 0; k <= 4; k++) {
        const ry = y + k;
        if (hash2(x, ry, 814) > 0.45) continue;
        const shore = this.fenPool(S, x, ry + 2) || this.fenPool(S, x + 2, ry) || this.fenPool(S, x - 2, ry);
        if (!shore || this.fenPool(S, x, ry)) continue;
        const h = 3 + Math.floor(hash2(x, ry, 815) * 3);
        if (k >= h) continue;
        this.fenMode = 1;
        if (k === h - 1 && h === 5 && hash2(x, ry, 816) < 0.35) return 0x5a4028;
        return k === 0 ? HIGH.reed[0] : k >= h - 2 ? HIGH.reed[1] : HIGH.reed[0];
      }
    }
    // the rim: the sward wet and darker, in 2px clumps that thin out away from the spot (round a pool, out from the bog
    // to well past its edge: a band of solid dark sward round it read as a bank)
    if (S.kind) return hash2(x >> 1, y >> 1, 817) < (e + 0.24) / 0.4 ? scale(c, 0.9) : -1;
    if (e < 0) return hash2(x >> 1, y >> 1, 817) < (e + 0.24) / 0.24 ? scale(c, 0.84) : -1;
    // bog cotton over the peat: a pale head on a dark stalk
    const qx = Math.floor(x / 5),
      qy = Math.floor(y / 5);
    if (hash2(qx, qy, 818) < 0.16) {
      const ax = qx * 5 + 1 + Math.floor(hash2(qx, qy, 819) * 3),
        ay = qy * 5 + 1 + Math.floor(hash2(qx, qy, 820) * 2);
      if (x === ax && y === ay) return (this.fenMode = 1), 0xcccabc;
      if (x === ax && y === ay + 1) return 0x4a3a28;
    }
    // wet peat bared in patches (a brown a step under the sward, never black: a dark floor read as a hole), the rest
    // lush moss with hummocks lit on top (the screen's up, in the spot's frame: two pixels up is -2s, -2c)
    const pt = this.noise(this.noiseA, fu * 0.8 + 900, fv * 0.8 + 400);
    // (solid, a lighter rim round each: peat dithered with the moss in 2px clumps read as a grey checker)
    if (pt > 0.6) return pt < 0.625 ? 0x7a6644 : 0x6c5a40;
    const hm = this.noise(this.noiseA, fu * 0.9 + 700, fv * 0.9 + 200);
    if (hm > 0.6) return this.noise(this.noiseA, (fu - 2 * S.s) * 0.9 + 700, (fv - 2 * S.c) * 0.9 + 200) > 0.6 ? scale(c, 0.9) : scale(c, 1.06);
    if (hm > 0.57) return scale(c, 0.76);
    return scale(c, 0.88);
  }

  /** Boardwalks: across the fen's hollows that lie by a path or a road, a run of planks through the middle, the way folk cross. */
  private boardwalks(add: (tx: number, tz: number, d: Doodad, ox?: number, oy?: number, flip?: boolean, tiles?: number[]) => void) {
    const m = this.map;
    if (!this.fen.length) return;
    const B = boardwalkStamps();
    for (const S of this.fen) {
      if (S.kind) continue;
      const cx = S.x / 16,
        cz = S.y / 16,
        reach = S.rx / 16 + 4;
      let path = false;
      for (let tz = Math.floor(cz - reach); tz <= cz + reach && !path; tz++)
        for (let tx = Math.floor(cx - reach); tx <= cx + reach && !path; tx++) path = m.inBounds(tx, tz) && (this.wear[tz * N + tx] >= 0.3 || m.ground[tz * N + tx] === Ground.Dirt);
      if (!path) continue;
      // east-west through the middle, from rim to rim, the bog opened under it (`fenPool`)
      const half = Math.floor(Math.hypot(S.rx * S.c, S.ry * S.s) / 16);
      for (let k = -half; k <= half; k++) {
        const tx = Math.floor(cx + k),
          tz = Math.floor(cz);
        if (!m.inBounds(tx, tz) || this.fenAt[tz * N + tx] < 0 || this.fenDepth(S, tx * 16 + 8, S.y) < 0.15) continue;
        S.walk = true;
        add(tx, tz, B[Math.abs(k + S.key) % B.length], 8, Math.round(S.y - tz * 16) + 6, false);
      }
    }
  }

  /**
   * The open middles of the waste and the fen given things to look at (the review's 'featureless' plains): on the
   * Cinderwaste's theme fallen columns, a great beast's bones, cairns and scorched boulders; on the March's, tumbled
   * drystone field walls, old stone rows, cairns and peat stacks. One try per cell, likelier toward the middle, on
   * open sward clear of the halls, sites and lairs. View only, like every doodad: units walk over them.
   */
  private landmarks(open: (tx: number, tz: number) => boolean, add: (tx: number, tz: number, d: Doodad, ox?: number, oy?: number, flip?: boolean, tiles?: number[]) => void) {
    const m = this.map,
      waste = m.theme === 'wasteland',
      fen = m.theme === 'swamp';
    if (!waste && !fen) return;
    const away = (tx: number, tz: number) => {
      const d = (p: { tx: number; tz: number }, r: number) => Math.hypot(p.tx - tx, p.tz - tz) > r;
      return m.starts.every((p) => d(p, 20)) && m.villages.every((p) => d(p, 7)) && m.lairs.every((p) => d(p, 7)) && m.leys.every((p) => d(p, 5)) && m.ruins.every((p) => d(p, 5)) && m.vents.every((p) => d(p, 4));
    };
    /** The tiles of a block if every one is open sward on one level and holds nothing yet, else null. */
    const block = (tx0: number, tz0: number, w: number, h: number) => {
      const tiles: number[] = [];
      for (let tz = tz0; tz < tz0 + h; tz++)
        for (let tx = tx0; tx < tx0 + w; tx++) {
          if (!open(tx, tz) || m.ground[tz * N + tx] !== Ground.Grass || m.level[tz * N + tx] !== m.level[tz0 * N + tx0] || this.decor.has(tz * N + tx)) return null;
          tiles.push(tz * N + tx);
        }
      return tiles;
    };
    const C = 14;
    const boulders = this.boulders;
    for (let cz = 0; cz < N / C; cz++)
      for (let cx = 0; cx < N / C; cx++) {
        const mid = 1 - Math.min(1, Math.hypot(cx * C + C / 2 - N / 2, cz * C + C / 2 - N / 2) / (N * 0.6));
        if (hash2(cx, cz, 351) > 0.35 + mid * 0.5) continue;
        // a few tries for a clear spot in the cell (one try fell on a tree or a pool too often, and the middle of
        // the map, crowded with both, stayed bare)
        let tx = -1,
          tz = -1;
        for (let a = 0; a < 6 && tx < 0; a++) {
          const x = cx * C + 3 + Math.floor(hash2(cx + a * 97, cz, 352) * (C - 6)),
            z = cz * C + 3 + Math.floor(hash2(cx, cz + a * 97, 353) * (C - 6));
          if (away(x, z) && block(x - 2, z - 1, 5, 3)) (tx = x), (tz = z);
        }
        if (tx < 0) continue;
        const pick = hash2(cx, cz, 354),
          flip = hash2(cx, cz, 355) < 0.5;
        if (waste) {
          if (pick < 0.22) {
            const t = block(tx - 2, tz - 1, 4, 2);
            if (t) add(tx, tz, beastBonesStamp(), 0, 15, flip, t);
          } else if (pick < 0.5) {
            const t = block(tx, tz - 1, 3, 2);
            if (t) add(tx, tz, pillarStamp(cx * 13 + cz), 8, 14, false, t);
          } else if (pick < 0.7) {
            for (let k = 0; k < 3; k++) {
              const x = tx + Math.floor(hash2(cx + k, cz, 356) * 5) - 2,
                z = tz + Math.floor(hash2(cx, cz + k, 357) * 5) - 2;
              const t = block(x, z, 1, 1);
              if (t) add(x, z, cairnStamp(k), 8, 14, hash2(x, z, 358) < 0.5, t);
            }
          } else {
            // scorched boulders, black with soot, in a loose cluster
            for (let k = 0; k < 4; k++) {
              const x = tx + Math.floor(hash2(cx + k, cz, 359) * 4) - 1,
                z = tz + Math.floor(hash2(cx, cz + k, 360) * 4) - 1;
              const t = block(x, z, 1, 1);
              if (t) add(x, z, this.charred(boulders[Math.floor(hash2(x, z, 361) * boulders.length)]), 8, 14, hash2(x, z, 362) < 0.5, t);
            }
          }
          continue;
        }
        if (pick < 0.55) this.fieldWall(tx, tz, cx * 31 + cz, block, add);
        else if (pick < 0.72) {
          const t = block(tx - 2, tz, 4, 1);
          if (t) add(tx, tz, stoneRowStamp(cx * 5 + cz), 0, 15, flip, t);
        } else if (pick < 0.86) {
          for (let k = 0; k < 3; k++) {
            const x = tx + k * 2 - 2 + Math.floor(hash2(cx + k, cz, 363) * 2),
              z = tz + Math.floor(hash2(cx, cz + k, 364) * 2);
            const t = block(x, z, 1, 1);
            if (t) add(x, z, peatStackStamp(x * 3 + z), 8, 14, hash2(x, z, 365) < 0.5, t);
          }
        } else {
          const t = block(tx, tz, 1, 1);
          if (t) add(tx, tz, cairnStamp(cx + cz), 8, 14, flip, t);
        }
      }
  }

  /** A field wall across the fen's open sward: a run east–west, then perhaps north–south from its end, broken in places. */
  private fieldWall(tx: number, tz: number, seed: number, block: (tx: number, tz: number, w: number, h: number) => number[] | null, add: (tx: number, tz: number, d: Doodad, ox?: number, oy?: number, flip?: boolean, tiles?: number[]) => void) {
    const W = (this.walls ??= fieldWallStamps());
    const ew = 4 + Math.floor(hash2(seed, 1, 366) * 6),
      ns = hash2(seed, 2, 367) < 0.6 ? 3 + Math.floor(hash2(seed, 3, 368) * 5) : 0,
      dir = hash2(seed, 4, 369) < 0.5 ? 1 : -1;
    let x = tx;
    for (let k = 0; k < ew; k++, x += dir) {
      const t = block(x, tz, 1, 1);
      if (!t) return;
      // a gap now and then where the wall is down altogether
      const h = hash2(x, tz, 370);
      if (h < 0.12) continue;
      add(x, tz, W.ew[h < 0.32 ? 2 : h < 0.66 ? 0 : 1], 8, 6, false, t);
    }
    x -= dir;
    for (let k = 1; k <= ns; k++) {
      const t = block(x, tz - k, 1, 1);
      if (!t) return;
      const h = hash2(x, tz - k, 371);
      if (h < 0.12) continue;
      add(x, tz - k, W.ns[h < 0.32 ? 2 : h < 0.66 ? 0 : 1], 8, 15, false, t);
    }
  }
  private walls: ReturnType<typeof fieldWallStamps> | null = null;

  /** A stamp blackened with soot (its cast shadow left a shadow): one per stamp, shared by every place it lies. */
  private charred(st: Stamp): Doodad {
    let d = this.sooted.get(st);
    if (d) return d;
    const soot = (src: Pix) => {
      const p = src.clone();
      for (let i = 0; i < p.px.length; i++) {
        const v = p.px[i];
        if (!v || (v & 0xffffff) === SHADOW) continue;
        const r = (v >> 16) & 255,
          g = (v >> 8) & 255,
          b = v & 255;
        const l = (r * 0.3 + g * 0.59 + b * 0.11) * 0.68;
        p.px[i] = 0x1000000 | (Math.round(l + 10) << 16) | (Math.round(l + 5) << 8) | Math.round(l);
      }
      return p;
    };
    let t: Pix | undefined;
    const hi = st.hi;
    d = { pix: soot(st.pix), ax: st.ax, ay: st.ay, stand: true, hi: hi && (() => (t ??= soot(hi()))) };
    this.sooted.set(st, d);
    return d;
  }
  private sooted = new Map<Stamp, Doodad>();

  /** Each bridge's reach from its centre to the first dry tile either way (its `len` stops short where the river runs wide). */
  private reach: [number, number][] = [];
  private spanBridges() {
    const m = this.map;
    this.reach = m.crossings.map((b) => {
      const r: [number, number] = [b.len, b.len];
      for (const [k, sgn] of [[0, 1], [1, -1]] as const)
        for (let a = 0; a < 16; a += 0.25) {
          const g = m.groundAt(Math.floor(b.x + b.ux * a * sgn), Math.floor(b.z + b.uz * a * sgn));
          if (g !== Ground.Bridge && g !== Ground.Water && g !== Ground.Shallow) {
            r[k] = a + 1;
            break;
          }
        }
      return r;
    });
  }

  /** A land tile with water on three sides or more: a point for shore rocks. */
  private headland(tx: number, tz: number) {
    const m = this.map;
    if (!m.isLandTile(tx, tz) || m.trees[tz * N + tx] || m.occupied[tz * N + tx]) return false;
    let w = 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const g = m.groundAt(tx + dx, tz + dz);
      if (g === Ground.Water || g === Ground.Shallow) w++;
    }
    return w >= 4;
  }

  /**
   * Mountain height at a pixel, in art pixels: depth into the range, raised into a few broad masses (high shoulders
   * and saddles between them), shaped by ridged noise into ridgelines and spurs. (A ridged layer a few pixels across
   * broke every slope into crumbs, so the shading read as noise; one even height everywhere made the massif a jumble
   * of equal peaks.)
   */
  private mountainH(px: number, py: number) {
    if (px < 0 || py < 0 || px >= SIZE || py >= SIZE || !(this.near[(py >> 4) * N + (px >> 4)] & F.rock)) return 0;
    // (from the range's very edge, so its foothills rise out of the grass)
    // (and down to nothing at the map's south edge: there a peak had no slope in front of it and
    // smeared one colour down each column)
    // the range's outline is warped at a tile or two's scale, so its flanks and foot wander instead
    // of following the rock tiles' straight edges
    const wx = Math.max(0, Math.min(SIZE - 1, px + (this.noise(this.noiseA, px * 0.25 + 1300, py * 0.25) - 0.5) * 44)),
      wy = Math.max(0, Math.min(SIZE - 1, py + (this.noise(this.noiseB, px * 0.25, py * 0.25 + 1300) - 0.5) * 44));
    const e = Math.min(1, (this.sf(this.soft.rockDist, wx, wy) - 0.35) / 4, (SIZE - 1 - py) / 96);
    if (e <= 0) return 0;
    // (ridges about four tiles apart, cubed into peaks: broader ones made the range one smooth wall)
    const mass = this.noise(this.noiseB, px * 0.45 + 2200, py * 0.45 + 800);
    // the ridged layer read through a warp, so its ridges branch and run on as spurs (unwarped they closed into rings,
    // and the massif read as a honeycomb of bowls)
    // (the outline's own warp, stretched: two reads of its own cost the painter a tenth more on a map of ranges)
    const qx = px + (wx - px) * 1.6,
      qy = py + (wy - py) * 1.6;
    const r1 = 1 - Math.abs(this.noise(this.noiseB, qx * 1.0 + 500, qy * 1.0) * 2 - 1);
    const r2 = 1 - Math.abs(this.noise(this.noiseA, px * 1.1, py * 1.1 + 300) * 2 - 1);
    const H = e * e * (3 - 2 * e) * (6 + 22 * mass + 46 * r1 * r1 * r1 * (0.45 + 0.8 * mass) + 10 * r2 * r2);
    // the highest summits rounded off under the painter's reach
    return H > 58 ? Math.min(MH - 2, 58 + (H - 58) * 0.4) : H;
  }

  /**
   * Mountains as a height field seen in the map's oblique view: each ground pixel of rock is lifted
   * up the screen by its height, column by column from the nearest (south) ground to the farthest, so
   * a peak stands up and hides what lies behind it. Slopes are lit by a sun in the south-west in broad
   * planes; a face turned to the camera (many screen pixels for one row of ground) is broken into crags
   * (`crag`), so it never draws one colour down a column. Snow lies where the ground is high and gentle,
   * in drifts fixed to the ground, on the crags' ledges and down the gullies, with a shadow under its lip.
   * A stamp (tree, rock) whose foot stands south of a slope stays in front of it (`foot`, written by stamp()).
   */
  private mountains(R: Rect) {
    const m = this.map;
    let any = false;
    for (let tz = R.y0 >> 4; tz <= Math.min(N - 1, (R.y1 + MH) >> 4) && !any; tz++)
      for (let tx = R.x0 >> 4; tx < Math.min(N, (R.x1 + 15) >> 4); tx++)
        if (m.ground[tz * N + tx] === Ground.Rock) {
          any = true;
          break;
        }
    if (!any) return;
    // heights with a 5px margin: facings are averaged over ±4px, so slopes break into broad planes
    const W = R.x1 - R.x0,
      yTop = R.y0 - 5,
      yBot = Math.min(SIZE, R.y1 + MH + 5),
      HW = W + 10;
    const hb = new Float32Array(HW * (yBot - yTop));
    for (let y = yTop; y < yBot; y++) for (let i = 0; i < HW; i++) hb[(y - yTop) * HW + i] = this.mountainH(R.x0 - 5 + i, y);
    const MT = HIGH.mountain,
      SN = HIGH.snow;
    for (let x = R.x0; x < R.x1; x++) {
      const col = x - R.x0 + 5;
      let ybuf = yBot;
      for (let y = yBot - 6; y > yTop + 4; y--) {
        const o = (y - yTop) * HW + col;
        const h = hb[o];
        if (h <= 0.5) {
          if (y < ybuf) ybuf = y;
          continue;
        }
        if (h < 2.5) {
          // the very foot: no rock yet, the ground darkened in its own hue where the range meets it
          if (y < ybuf) {
            if (y >= R.y0 && y < R.y1 && this.foot[(y - R.y0) * W + (x - R.x0)] < 0) {
              const q = (y * SIZE + x) * 4;
              this.data[q] *= 0.8;
              this.data[q + 1] *= 0.82;
              this.data[q + 2] *= 0.86;
            }
            ybuf = y;
          }
          continue;
        }
        const sy = Math.round(y - h);
        if (sy >= ybuf) continue;
        // the slope's facing, averaged over ±4px and quantised into broad planes: a sun in the
        // south-west and above lights west and south faces
        const dx = (hb[o + 4] - hb[o - 4] + hb[o + 4 - 2 * HW] - hb[o - 4 - 2 * HW] + hb[o + 4 + 2 * HW] - hb[o - 4 + 2 * HW]) / 24,
          dy = (hb[o + 4 * HW] - hb[o - 4 * HW] + hb[o + 4 * HW - 2] - hb[o - 4 * HW - 2] + hb[o + 4 * HW + 2] - hb[o - 4 * HW + 2]) / 24;
        const litRaw = (0.55 * dx + 0.8 - 0.35 * dy) / Math.sqrt(dx * dx + dy * dy + 1);
        const lit = Math.round(litRaw * 5) / 5;
        const slope = Math.sqrt(dx * dx + dy * dy);
        // curvature: crests catch the light, gullies fall into shade
        const curve = (hb[o - 2] + hb[o + 2] + hb[o - 2 * HW] + hb[o + 2 * HW] - 4 * h) * 0.12;
        // how much snow the ground holds: more up high, none down steep faces, in drifts fixed to the ground
        // (on height alone it lay in contour bands across the range, and copied down a face it hung in drips)
        // (one broad mottle, fixed to the ground, both wanders the snowline and greys the rock: a read of each cost a
        // tenth of a map of ranges)
        const mottle = this.noise(this.noiseA, x * 1.4 + 60, y * 1.4 + 2600);
        const snowLine = 37 + mottle * 12;
        const gully = curve > 1.1;
        const snow = (h - snowLine) / 9 - (slope - 1.1) * 0.9 + (this.noise(this.noiseB, x * 2.2 + 1900, y * 2.2 + 400) - 0.5) * 1.8 + (gully ? 0.7 : 0);
        // it holds on the lit side of a ridge and thins on the side turned from the sun, and lies in strips along
        // the rock's strata (its ledges), widening into caps only where it is deep: one even fill read as a cream blob
        const hold = snow + (litRaw - 0.6) * 1.8;
        // (the strips broken by a broad wander, and whole on a summit: strips all the way up ringed each peak like a
        // fingerprint)
        const strata = (h * 0.09 + this.noise(this.noiseB, x * 0.4 + 4100, y * 0.4 + 300) * 0.8 + 10) % 1;
        const cover = hold <= 0 ? 0 : 0.2 + hold * 0.26;
        const snowy = strata < cover;
        // its tone: brightest along a strip's middle, rolling to blue-grey at its edges and on the side away from the sun
        const roll = snowy ? (cover >= 1 ? 1 : 1 - Math.abs((strata / cover) * 2 - 1)) : 0;
        const tone = litRaw + (roll - 0.5) * 0.36 + (curve < -1.1 ? 0.12 : gully ? -0.2 : 0);
        const span = ybuf - sy;
        // a face turned to the camera, many screen pixels for each row of ground (by the averaged slope: by the span of
        // one row it flickered on and off from row to row, a speckle)
        const face = dy < -1.4 && span >= 2;
        // (a broad mottle fixed to the ground for grain: a 2px hash crackled over every plane at 3×)
        let base = lit * 5.4 + (h / MH) * 1.1 - 0.7 - Math.min(1, span / 12) + (mottle - 0.5) * 0.9;
        if (curve < -1.1) base += 1.2;
        else if (gully) base -= 1.4;
        const top = Math.max(sy, R.y0),
          bot = Math.min(ybuf, R.y1);
        let under = false;
        for (let py = top; py < bot; py++) {
          const fo = (py - R.y0) * W + (x - R.x0);
          if (this.foot[fo] > y) continue;
          let v = base,
            dark = gully,
            white = false;
          if (face) {
            v += this.crag(x, py);
            const ledge = snow > -0.4 + hash2(this.cragId, 0, 99) * 0.6;
            if (this.cragSeam) dark = true;
            // snow caught on the crags' ledges and packed down the gullies, up high
            else if ((snowy && hold > 0.5) || (snow > -0.8 && (gully || (ledge && this.cragTop(x, py))))) white = true;
          } else if (snowy) white = true;
          else if (h < 16) {
            // the low slopes are scree: loose stones a couple of pixels across, each lit on top and shaded under
            // (a stone filling every 3px cell lined up in rows: terraces)
            const cx = Math.floor(x / 4),
              cy = Math.floor(py / 3);
            if (hash2(cx, cy, 96) < 0.45 * (1 - h / 16) * (this.noise(this.noiseB, x * 1.5 + 70, py * 1.5) + 0.3)) {
              const ax = cx * 4 + Math.floor(hash2(cx, cy, 97) * 3),
                ay = cy * 3 + Math.floor(hash2(cx, cy, 98) * 2);
              if (py === ay && (x === ax || x === ax + 1)) v += 1.6;
              else if (py === ay + 1 && x >= ax && x <= ax + 2) v -= 1.6;
            }
          }
          let c: number;
          if (white) {
            const t = tone + (this.noise(this.noiseA, x * 2 + 300, py * 2) - 0.5) * 0.16;
            c = SN[t > 0.86 ? 3 : t > 0.66 ? 2 : t > 0.46 ? 1 : 0];
          }
          // the shadow under snow's lip, the seams and the gullies fall to the darkest rock; elsewhere the shade
          // side keeps a little reflected light (it went to black voids at 1×)
          else c = MT[Math.max(under || dark ? 0 : 1, Math.min(MT.length - 1, Math.floor(under ? v - 1.5 : v)))];
          under = white;
          this.lift = 0;
          this.putRaw(x, py, c);
          // (marked for the ground shader's fine pass: the range's faces get the rock's grain and strata there)
          this.data[(py * SIZE + x) * 4 + 3] = 254;
          this.canopy[(py >> 1) * CS + (x >> 1)] = 0;
        }
        ybuf = sy;
      }
    }
  }

  /** Whether `crag` last fell on a seam between slabs. */
  private cragSeam = false;
  private cragId = 0;
  private cragGap = 0;
  private cragOx = 0;
  /**
   * A mountain face's crags at a screen pixel: slabs from a jittered-grid Voronoi, taller than wide, each its own
   * tone and rounded away from the sun (lit on its left); returns the tone's offset and sets `cragSeam`.
   */
  private crag(x: number, y: number) {
    const id = (this.cragId = this.cragCell(x, y));
    this.cragSeam = this.cragGap < 0.06;
    return (hash2(id, 7, 47) - 0.5) * 1.4 - this.cragOx * 1.6;
  }
  /** Whether the pixel `crag` last read is the top of its slab: a ledge, where snow lies. */
  private cragTop(x: number, y: number) {
    return this.cragCell(x, y - 1) !== this.cragId;
  }
  private cragCell(x: number, y: number) {
    const u = x / 5,
      v = y / 7;
    const cu = Math.floor(u),
      cv = Math.floor(v);
    let d1 = 9,
      d2 = 9,
      id = 0,
      ox = 0;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const gx = cu + i,
          gy = cv + j;
        const qx = gx + hash2(gx, gy, 45),
          qy = gy + hash2(gx, gy, 46);
        const dd = (u - qx) * (u - qx) + (v - qy) * (v - qy) * 0.5;
        if (dd < d1) {
          d2 = d1;
          d1 = dd;
          id = gx * 7919 + gy;
          ox = u - qx;
        } else if (dd < d2) d2 = dd;
      }
    this.cragGap = Math.sqrt(d2) - Math.sqrt(d1);
    this.cragOx = ox;
    return id;
  }

  /**
   * A pixel of a rock face: rough slabs of every shape, the mountains' crags a size larger, each its own tone and rounded
   * away from the sun, cut by dark seams, their tops lit as ledges. Three broad bands down the face (lit brow, mid, dark
   * foot) carry its height. (Blocks in tiers, however uneven, read as a built wall, most of all in snow.) `side` -1/1
   * tilts the whole face away from or toward the sun.
   */
  private rockFacet(x: number, y: number, d: number, faceH: number, side: number, D = 1) {
    const t = Math.min(1, d / faceH);
    const sx = x * 0.7,
      sy = y * 0.7;
    let lv = 4.4 + this.crag(sx, sy) - (t < 0.3 ? 0 : t < 0.65 ? 1 : 2) + side * 0.9;
    if (D > 1) {
      // on the fine grid (cliffTile): a crack two texels wide, each slab bevelled, lit along its top and sunward
      // edge and shaded along the others, with grain in short strata
      const id = this.cragId,
        e = 1.4 / D;
      if (this.cragGap < 0.06) return t > 0.45 || this.cragGap < 0.03 ? HIGH.cliffCrack : HIGH.face[1];
      // (the top ledge an art pixel deep, as the painter's, the sunward edge two texels)
      if (this.cragCell(sx, sy - 2 * e) !== id || this.cragCell(sx - e, sy) !== id) lv += 1.2;
      else if (this.cragCell(sx, sy + e) !== id || this.cragCell(sx + e, sy) !== id) lv -= 1.1;
      else {
        const g = this.noise(this.noiseB, x * 1.4 + (id % 61), y * 8 + 31);
        if (g > 0.66) lv -= 1;
        else if (g < 0.24) lv += 0.8;
      }
      if (d <= 3) lv = Math.max(lv + 1, 4.5);
      return HIGH.face[Math.max(0, Math.min(HIGH.face.length - 1, Math.floor(lv)))];
    }
    if (this.cragGap < 0.07) return t > 0.45 ? HIGH.cliffCrack : HIGH.face[1];
    if (this.cragTop(sx, sy)) lv += 1.1;
    // the brow just under the lip catches the light: the line players read as 'that's up there'
    if (d <= 3) lv = Math.max(lv + 1, 4.5);
    return HIGH.face[Math.max(0, Math.min(HIGH.face.length - 1, Math.floor(lv)))];
  }

  /**
   * A bridge's pixel at (px, py): a colour for its deck, kerbs, posts and the stone landings at either end (painted
   * raw), -2 for the deck's shadow on the water beside it, -1 for none. Planks lie across the line of travel, each its
   * own tone with dark seams, nail heads by the kerbs and a worn track down the middle; a kerb beam runs along each
   * side, lit on top, with posts standing proud of it; the ends are dressed stone landings set into the banks, their
   * kerbs flaring out (a bare plank strip cut off at the waterline read as pasted on). `water` is whether the pixel is
   * in the water's outline: on the bank, only the deck's last stretch and its landing are drawn.
   */
  /** The water's outline at a pixel (wet above 0.5), given the pixel's edge jitter. */
  private shore(x: number, y: number, jit: number) {
    // (two scales of warp: at one small one a lake's shores still ran dead straight along its tiles)
    const sx2 = Math.max(0, Math.min(SIZE - 1, x + (this.noise(this.noiseB, x * 0.28 + 77, y * 0.28) - 0.5) * 12 + (this.noise(this.noiseA, x * 0.09 + 911, y * 0.09) - 0.5) * 16)),
      sy2 = Math.max(0, Math.min(SIZE - 1, y + (this.noise(this.noiseA, x * 0.28, y * 0.28 + 133) - 0.5) * 12 + (this.noise(this.noiseB, x * 0.09, y * 0.09 + 911) - 0.5) * 16));
    // the water outline, averaged over ±7px so a diagonal shore is one line, not a 16px staircase
    return this.sf(this.soft.water, sx2, sy2) * 0.6 + this.field(sx2, sy2, PixelTerrain.wet) * 0.4 + jit;
  }
  // (fords and bridges sit in the river: the water is painted under, and through, them)
  private static wet = (g: Ground) => (g === Ground.Water || g === Ground.Shallow || g === Ground.Ford || g === Ground.Bridge || g === Ground.Ice ? 1 : 0);

  /**
   * One bridge drawn at `D` texels an art pixel, for the frame's 4× texels (render/GroundSprites.ts): the painter's
   * own bridge, so it matches what the ground shows at the wider zooms, its straight lines drawn on the fine grid (at
   * an angle, on the art grid they stepped in 6-screen-pixel stairs), toned as the painter tones it. Clear where the
   * bridge isn't: its shadow and the water round it are the painter's. `x0`, `y0` in art pixels. Drawn a few rows at a
   * time by `step`: a map's bridges take half a second, too long for the first frame.
   */
  bridgeArt(i: number, D: number) {
    const b = this.map.crossings[i],
      [r0, r1] = this.reach[i],
      m = b.hw + 0.8;
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    for (const a of [-r1 - 0.3, r0 + 0.3])
      for (const l of [-m, m]) {
        const x = (b.x + a * b.ux - l * b.uz) * TPX,
          y = (b.z + a * b.uz + l * b.ux) * TPX;
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    x0 = Math.max(0, Math.floor(x0));
    y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(SIZE, Math.ceil(x1));
    y1 = Math.min(SIZE, Math.ceil(y1));
    const w = (x1 - x0) * D,
      h = (y1 - y0) * D,
      rgba = new Uint8Array(w * h * 4);
    let row = 0;
    /** Paint art-pixel rows until `until` (performance.now()); true once the whole bridge is drawn. */
    const step = (until: number) => {
      for (; row < y1 - y0 && performance.now() < until; row++)
        for (let ax = 0; ax < x1 - x0; ax++) {
          // the art pixel's own wet or dry, so the deck's last stretch ends where the painter's does
          const xi = x0 + ax,
            yi = y0 + row;
          const jit = (this.noise(this.noiseB, xi * 0.7, yi * 0.7) - 0.5) * 0.55 + (this.noise(this.noiseA, xi * 0.35, yi * 0.35) - 0.5) * 0.12;
          const wet = this.shore(xi, yi, jit) > 0.5;
          for (let sy = 0; sy < D; sy++)
            for (let sx = 0; sx < D; sx++) {
              const c = this.bridgeAt(xi + (sx + 0.5) / D, yi + (sy + 0.5) / D, wet, i, D);
              if (c < 0) continue;
              const t = this.rawTone(c),
                o = ((row * D + sy) * w + ax * D + sx) * 4;
              rgba[o] = t >> 16;
              rgba[o + 1] = (t >> 8) & 255;
              rgba[o + 2] = t & 255;
              rgba[o + 3] = 255;
            }
        }
      return row >= y1 - y0;
    };
    return { x0, y0, w, h, rgba, step };
  }

  /** A raw palette colour as `putRaw` writes it on open ground: the map's theme laid over it. */
  private rawTone(c: number) {
    this.lift = this.shadowNext = 0;
    return this.colourOf(0, 0, c, false, false, true);
  }

  private bridgeAt(px: number, py: number, water: boolean, only = -1, D = 1): number {
    const x = px / TPX,
      z = py / TPX;
    const cr = this.map.crossings;
    for (let i = 0; i < cr.length; i++) {
      const b = cr[i];
      if (b.kind !== 'bridge' || (only >= 0 && i !== only)) continue;
      const dx = x - b.x,
        dz = z - b.z;
      const a = dx * b.ux + dz * b.uz; // along the bridge
      const l = -dx * b.uz + dz * b.ux; // across it
      const hw = b.hw * 0.78;
      const end = this.reach[i][a >= 0 ? 0 : 1] - Math.abs(a);
      // the landing's wing walls flare out a little over its last stretch
      const flare = end < 1.1 ? (1.1 - end) * 0.25 : 0;
      if (end < 0.2 || Math.abs(l) > hw + 0.22 + flare) continue;
      // a burnt bridge leaves charred stubs at either bank and open water between
      if (b.broken && end > 2.4) return -1;
      // (the char in clumps of an art pixel, or of two texels on the fine grid)
      const q = D > 1 ? (TPX * D) / 2 : TPX;
      if (b.broken) return Math.abs(l) <= hw ? (hash2(Math.floor(a * q), Math.floor(l * q), 63) < 0.5 ? 0x1a1410 : 0x2a1e16) : -1;
      const ap = a * TPX,
        lp = (hw + flare - Math.abs(l)) * TPX;
      // a seam or joint's width: one art pixel, or on the fine grid two of its texels (an art pixel of near-black every
      // plank read at 4x as a bar)
      const sw = D > 1 ? 2 / D : 1;
      const T = HIGH.timber,
        P = HIGH.plank,
        C = HIGH.cliff;
      if (end < 1.1) {
        // the landing: dressed stone in courses, each block lit on its top edge, a dark joint under it; the wing walls
        // a course higher, lit along their crest
        if (lp < -0.5) return water && l > 0 ? -2 : -1;
        if (lp < 2) return lp < 0.6 ? HIGH.cliffCrack : HIGH.cliffLip[0];
        if (lp < 3) return C[0];
        const row = Math.floor(ap / 3),
          blk = Math.floor((lp + (row & 1) * 3) / 6);
        if (((ap % 3) + 3) % 3 < sw) return C[0];
        if ((((lp + (row & 1) * 3) % 6) + 6) % 6 < sw) return C[0];
        const v = hash2(row, blk, 65);
        return v < 0.2 ? C[1] : v > 0.85 ? HIGH.cliffLip[0] : end < 0.6 ? C[2] : C[3];
      }
      // past the deck's edge: the posts stand a pixel proud of the kerb, and the deck's shadow falls on the down-sun side
      const k = ((Math.floor(ap) % 14) + 14) % 14,
        post = k < 4;
      if (lp < 0) {
        if (post && lp >= -1.2) return k === 3 ? HIGH.timberSeam : T[1];
        // on the side facing the camera the deck's edge beam shows its face, two pixels deep
        if (lp >= -2.2 && (l > 0 ? b.ux : -b.ux) > 0.2 && Math.abs(l) <= hw + 0.14) return lp < -1.2 ? HIGH.timberSeam : T[1];
        return water && l > 0 ? -2 : -1;
      }
      // the kerb: a beam a step brighter than the deck, so it holds its value by night (a kerb in the deck's own tones
      // vanished after dark): a dark outer edge, a lit top two pixels wide, its inner face, its shadow on the planks;
      // a post's cap lit on its sunward end and dark on the other
      if (lp < 1) return post && k < 3 ? T[1] : T[0];
      if (lp < 3) {
        if (post) return k === 0 ? KERB[2] : k === 3 ? T[0] : KERB[1];
        return lp < 2 ? KERB[1] : hash2(Math.floor(ap / 6), l > 0 ? 1 : 2, 66) < 0.25 ? P[3] : KERB[0];
      }
      if (lp < 4) return post ? T[0] : T[1];
      if (lp < 5) return HIGH.timberSeam;
      // the planks: 4px each across the line of travel, a dark seam between, each its own tone
      const plank = Math.floor(ap / 4),
        fp = ((ap % 4) + 4) % 4,
        ip = Math.floor(fp);
      const pv = hash2(plank, 0, 61);
      // (a mid seam, the near-black one every 4px across a 45° deck read as corrugated iron)
      // (on the fine grid a dark texel and a mid one: every seam a line, thin enough not to read as iron)
      if (fp < sw) return D > 1 ? (fp < 1 / D ? HIGH.timberSeam : T[1]) : pv < 0.5 ? T[1] : HIGH.timberSeam;
      // the odd plank sprung or gone, the water dark through the gap
      if (pv < 0.03 && lp > 7 && lp < hw * TPX - 3 && water) return 0x16120e;
      let c = pv < 0.22 ? P[0] : pv > 0.78 ? P[2] : P[1];
      if (D > 1) {
        // on the fine grid each plank in the round: lit along the edge after its seam, shaded along the one before the
        // next (planks of flat tone between thin seams read as a painted floor), paler down the middle where carts have
        // worn it in plank-long stretches, a dark line of grain in broken runs, and nail heads two texels across
        const t = 1 / D;
        if (fp < sw + t) c = pv < 0.5 ? P[2] : P[3];
        else if (fp >= 4 - 2 * t) c = P[0];
        else {
          if (Math.abs(hw * TPX - lp) < 3.5 && hash2(plank, 1, 64) < 0.55) c = c === P[0] ? P[1] : P[2];
          if (fp >= 2.5 && fp < 2.5 + t && hash2(plank, Math.floor((lp + 2.5) / 4), 67) < 0.4) c = P[0];
        }
        if (lp >= 6 && lp < 6.5 && fp >= 2 && fp < 2.5) c = KERB[1];
        else if (lp >= 6 && lp < 6.5 && fp >= 2.5 && fp < 2.75) c = T[0];
        return c;
      } else {
        // grain: a lighter line down the plank now and then
        if (ip === 1 && hash2(plank, Math.floor(lp / 5), 62) < 0.3) c = P[3];
        // the plank's lower edge in shade now and then, where it has warped up off the next
        if (ip === 3 && pv > 0.6) c = P[0];
        // nail heads where the planks cross the stringers under the kerbs, bright iron (dark ones sank into the plank)
        if (lp >= 6 && lp < 7 && ip === 2) c = plank & 1 ? KERB[1] : KERB[0];
      }
      // a worn track down the middle: carts and boots have taken the planks pale and grey
      const mid = hw * TPX - lp;
      if (Math.abs(mid) < 5 && hash2(plank, Math.floor(mid / 2), 64) < 0.5 && ip !== 3) c = Math.abs(mid) < 2 ? P[3] : 0x6a5e4e;
      return c;
    }
    return -1;
  }

  /**
   * The cliff at a pixel near one (`nf` has F.cliff): its colour (with RAW for a palette colour as is), or -1 where no
   * cliff stands and the ground beneath is painted (a cast shadow may be left in shadowNext). Sets `lift` as the
   * pixel needs, and `ck` with what it is for the fine pass (cliffTile).
   */
  /**
   * The flat doodads painted now (banks, craters, walls, ruins, boardwalks, bones, spoil …), each as props() last
   * stamped it: for the fine pass (render/GroundSprites.ts), which draws them again at 4 texels an art pixel.
   */
  flatDecor(): { d: Doodad; px: number; py: number; flip: boolean }[] {
    const m = this.map,
      out: { d: Doodad; px: number; py: number; flip: boolean }[] = [];
    for (const [i, list] of this.decor)
      for (const e of list) {
        const d = e.dry && this.dried.has(e.dry.vein) ? e.dry.d : e.d;
        // (props()'s own test: a building's yard or a trodden path over it, or a vein's spoil)
        if (d.stand || !(e.firm || !this.spoiled[i]) || e.tiles.some((t) => m.occupied[t] || (!e.firm && this.wear[t] >= 0.3))) continue;
        out.push({ d, px: e.px - d.ax, py: e.py - d.ay, flip: e.flip });
      }
    return out;
  }

  /** Every flat doodad the map may show, a spent vein's dull spoil too. */
  allFlatDecor(): Doodad[] {
    const out: Doodad[] = [];
    for (const list of this.decor.values()) for (const e of list) for (const d of [e.d, e.dry?.d]) if (d && !d.stand) out.push(d);
    return out;
  }

  /** Tiles a cliff may show in (near one), for the fine pass. */
  cliffTiles() {
    const out: number[] = [];
    for (let i = 0; i < N * N; i++) if (this.near[i] & F.cliff) out.push(i);
    return out;
  }

  /**
   * One tile's cliff at `D` texels an art pixel, for the frame's 4× texels (render/GroundSprites.ts), or null where
   * none shows. The painter's own cliff, read pixel by pixel (cliffPx) for what stands where, so its outline and its
   * slabs are the painting's: the outline's steps cut to diagonals on the fine grid, and the rock faces drawn on it
   * (rockFacet) with bevelled slabs, two-texel cracks and grain. The lip, turf, talus and scree are left clear, to the
   * ground's own fine pass in the shader. Clear where no cliff stands. Reads the painting, so it is drawn once the painter has painted the tile.
   */
  cliffTile(tx: number, tz: number, D: number): Uint8Array | null {
    const B = TPX + 2,
      X0 = tx * TPX - 1,
      Y0 = tz * TPX - 1;
    const kind = new Int8Array(B * B),
      dd = new Float32Array(B * B),
      hh = new Float32Array(B * B),
      ss = new Float32Array(B * B),
      col = new Uint32Array(B * B),
      h0 = new Float32Array(B * B).fill(-1);
    let any = false;
    const lift = this.lift;
    for (let by = 0; by < B; by++)
      for (let bx = 0; bx < B; bx++) {
        const x = X0 + bx,
          y = Y0 + by,
          i = by * B + bx;
        if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
        const o = (y * SIZE + x) * 4;
        col[i] = (this.data[o] << 16) | (this.data[o + 1] << 8) | this.data[o + 2];
        if (!(this.near[(y >> 4) * N + (x >> 4)] & F.cliff)) continue;
        const jit = (this.noise(this.noiseB, x * 0.7, y * 0.7) - 0.5) * 0.55 + (this.noise(this.noiseA, x * 0.35, y * 0.35) - 0.5) * 0.12;
        if (this.cliffPx(x, y, x >> 4, y >> 4, jit) < 0) continue;
        const k = this.ck;
        h0[i] = k.h0;
        kind[i] = k.kind;
        dd[i] = k.d;
        hh[i] = k.h;
        ss[i] = k.side;
        // (a tile of only turf, talus or scree is the painting's own pixels: nothing to draw finer)
        if (k.kind >= 2 && bx > 0 && by > 0 && bx < B - 1 && by < B - 1) any = true;
      }
    this.lift = lift;
    this.shadowNext = 0;
    if (!any) return null;
    const W = TPX * D,
      rgba = new Uint8Array(W * W * 4);
    for (let Y = 0; Y < W; Y++)
      for (let X = 0; X < W; X++) {
        const ax = (X / D) | 0,
          ay = (Y / D) | 0,
          u = (X % D) / D + 0.5 / D,
          v = (Y % D) / D + 0.5 / D,
          c = (ay + 1) * B + ax + 1;
        let src = c,
          draw = kind[c] > 0;
        // a corner of the art pixel past the line between its two neighbours on that side: the outline's steps cut
        // to diagonals
        if (Math.abs(u - 0.5) + Math.abs(v - 0.5) > 0.5) {
          const nx = c + (u < 0.5 ? -1 : 1),
            ny = c + (v < 0.5 ? -B : B);
          if (draw && !kind[nx] && !kind[ny]) {
            draw = false;
            src = nx;
          } else if (!draw && kind[nx] && kind[ny] && kind[nx] === kind[ny]) {
            draw = true;
            src = nx;
          }
        }
        // the rim on the fine grid: the plateau's lip, lit stone with turf hanging over it in two-texel clumps, its line
        // the plateau's own contour (its art-pixel steps read as the coarsest thing on the cliff)
        const xf = tx * TPX + X / D,
          yf = tz * TPX + Y / D;
        if (h0[c] > 0.3 && h0[c] < 0.75) {
          const jf = (this.noise(this.noiseB, xf * 0.7, yf * 0.7) - 0.5) * 0.55 + (this.noise(this.noiseA, xf * 0.35, yf * 0.35) - 0.5) * 0.12,
            // (the rim's wander and the lip's top read between the columns, where the 1× reads them at each)
            xr = Math.max(0, Math.min(SIZE - 1.001, xf - 0.5)),
            xk = xr | 0,
            xu = xr - xk,
            h = this.sf(this.soft.plateau, xf, yf + this.rimO[xk] + (this.rimO[xk + 1] - this.rimO[xk]) * xu) + jf * 0.2,
            top = this.rimTop[xk] + (this.rimTop[xk + 1] - this.rimTop[xk]) * xu;
          let lip = -1;
          if (h >= 0.5 && h < top && this.wear[((yf / TPX) | 0) * N + ((xf / TPX) | 0)] < 0.5) {
            // (turf in soft clumps a few texels across: hashed two-texel clumps read as a pale speckle, frost)
            if (this.noise(this.noiseA, xf * 1.3 + 501, yf * 1.3 + 77) > 0.56) {
              this.lift = 1;
              this.shadowNext = 0;
              lip = this.colourOf(0, 0, GRASS[0][h < 0.535 ? 2 : 1], false, false, false);
            } else lip = this.rawTone(HIGH.cliffLip[h < 0.535 ? 1 : 0]);
          } else if (h >= top && kind[c] > 0) {
            // above the fine lip, in a pixel the 1× drew as lip or face: the plateau's ground, from the nearest pixel
            // above that is (left to the 1×, its lip showed through in steps)
            const up = !kind[c - B] ? c - B : ((c / B) | 0) >= 2 && !kind[c - 2 * B] ? c - 2 * B : c - B;
            lip = col[up];
          }
          else if (h < 0.5 && kind[c] === 1 && kind[c + B] >= 2) {
            // under the lip: turf hanging a little way down the face in clumps, the face's brow below it
            if (h > 0.44 && hash2(Math.floor(xf * 2), 9, 61) < 0.45) {
              this.lift = 1;
              this.shadowNext = 0;
              lip = this.colourOf(0, 0, GRASS[0][h > 0.47 ? 2 : 1], false, false, false);
            } else {
              src = c + B;
              draw = true;
            }
          }
          if (lip >= 0) {
            const o = (Y * W + X) * 4;
            rgba[o] = lip >> 16;
            rgba[o + 1] = (lip >> 8) & 255;
            rgba[o + 2] = lip & 255;
            rgba[o + 3] = 255;
            continue;
          }
        }
        if (!draw && src === c) continue;
        const k = kind[src];
        // the ground round the faces (turf, talus, scree, the snow lying there) left to the ground's own fine pass: drawn
        // here at the art pixel it covered that in 4-texel blocks (r29); only a face's cut corner keeps its neighbour's
        if (k < 2 && (src === c || kind[c] < 2)) continue;
        let rgb = col[src];
        if (draw && k >= 2) {
          // (depth measured from the source pixel, which a cut corner takes from its neighbour)
          const dy = yf - (Y0 + ((src / B) | 0));
          const d = k === 2 ? dd[src] + dy : k === 3 ? dd[src] - dy : dd[src];
          rgb = this.rawTone(this.rockFacet(xf, yf, d, hh[src], ss[src], D));
        }
        const o = (Y * W + X) * 4;
        rgba[o] = rgb >> 16;
        rgba[o + 1] = (rgb >> 8) & 255;
        rgba[o + 2] = rgb & 255;
        rgba[o + 3] = 255;
      }
    return rgba;
  }

  /** What cliffPx last drew: 0 nothing, 1 lip, talus, scree or turf, 2 a south face, 3 a shaded north band, 4 a
   * flank; for a rock face, its depth below the edge, its height and its tilt to the sun (rockFacet's d, faceH, side). */
  private ck = { kind: 0, d: 0, h: 0, side: 0, h0: 0 };
  private kindOut(kind: number, c: number, d = 0, h = 0, side = 0) {
    const k = this.ck;
    k.kind = kind;
    k.d = d;
    k.h = h;
    k.side = side;
    return c;
  }

  private cliffPx(x: number, y: number, tx: number, tz: number, jit: number): number {
    this.ck.kind = 0;
    this.ck.h0 = -1;
    // the plateau's outline, blurred over ~10px so a diagonal edge is one slanting line instead of
    // a staircase of tiles (whose rounded steps read as tombstones)
    // the edge read through a warp down the column (rimO), so the rim wanders and breaks (a smooth contour alone
    // read as ruled)
    const o = this.rimO[x];
    const H = (px: number, py: number) => this.sf(this.soft.plateau, px, py + o) + jit * 0.2;
    const h0 = H(x, y);
    this.ck.h0 = h0;
    const cf = this.field(x, y, (g) => (g === Ground.Cliff ? 1 : 0)) + jit * 0.35;
    // (a little wider and brighter: since high ground hides from below, this lip is the line
    // players read as 'that's up there')
    // (not across a ramp, which has no edge: worn ground there is the way up)
    if (h0 >= 0.5 && h0 < this.rimTop[x] && this.wear[tz * N + tx] < 0.5) {
      // the lit rim along the top of every edge, with grass hanging over it in clumps
      // (a continuous pale line read as an outline drawn round the plateau: grass from the top
      // hangs over it in 2px clumps)
      if (hash2(x >> 1, y >> 1, 66) < 0.3) {
        this.lift = 1;
        return this.kindOut(1, GRASS[0][h0 < 0.535 ? 2 : 1]);
      }
      this.lift = 0;
      return this.kindOut(1, HIGH.cliffLip[h0 < 0.535 ? 1 : 0] | RAW);
    }
    // a face is wherever high ground stands just above: from the smooth contour alone, so a
    // diagonal edge reads as one slanting wall rather than a row of tile-shaped stones. Its
    // height wanders along the cliff (18-25px), and a talus of fallen stone lies at its foot.
    // the face fills the cliff band below the edge (one or two tiles deep), at least 16-21px
    const inBand = cf > 0.4;
    // (the foot ragged by a pixel or two, column by column pair)
    // (its height wandering by half again along the cliff: of one height, it ran as a band of courses, a wall)
    const faceH = (inBand ? 36 : 13 + Math.floor(this.noise(this.noiseB, x * 0.35 + 600, 40) * 14)) + Math.floor(hash2(x >> 1, 3, 74) * 3) - 1;
    let d = 0;
    if (h0 < 0.5)
      for (let k = 2; k <= 48; k += 2)
        if (H(x, y - k) >= 0.5) {
          d = k - 1 + (H(x, y - k + 1) >= 0.5 ? 0 : 1);
          break;
        }
    // the foot ends on the slabs' own edges, some reaching further down than others (cut on a line, the face's slabs
    // stood in a row like dressed stone)
    let face = d > 0 && d <= faceH + 3;
    if (face && d > faceH - 3) {
      this.crag(x * 0.7, y * 0.7);
      face = hash2(this.cragId, 3, 53) >= (d - faceH + 3) / 6;
    }
    if (face) {
      // grass from the lip droops a pixel or two down the face (lit like the plateau it grows on)
      if (d <= 2 && hash2(x >> 1, 9, 61) < 0.4 + (d === 1 ? 0.3 : 0)) {
        this.lift = 1;
        return this.kindOut(1, GRASS[0][d === 1 ? 2 : 1]);
      }
      this.lift = 0;
      // where the rim juts out over the face, the pixel under it lies in its shadow
      if (d === 2 && o < -1) return this.kindOut(1, HIGH.face[1] | RAW);
      return this.kindOut(2, this.rockFacet(x, y, d, inBand ? 30 : faceH, 0) | RAW, d, inBand ? 30 : faceH, 0);
    }
    if (d && cf > 0.02) {
      // talus: 2-3px stones fallen from the face, thinning out away from it, each with a dark underside,
      // over the low ground's shadow band
      // (how far below the band: the cliff field fades to nothing over ~8px)
      const t = 1 - Math.max(0, Math.min(1, (cf - 0.02) / 0.38));
      const sx = x >> 1,
        sy = (y + (sx & 1)) >> 1;
      const hs = hash2(sx, sy, 62);
      if (hs < 0.55 * (1 - t)) {
        const under = hash2(sx, ((y + 1 + (sx & 1)) >> 1), 62) >= 0.55 * (1 - t) && ((y + (sx & 1)) & 1) === 1;
        this.lift = 0;
        return this.kindOut(1, (under ? HIGH.cliffCrack : HIGH.face[2 + Math.floor(hash2(sx, sy, 63) * 3)]) | RAW);
      }
      // the drop's shadow on the low ground: three solid tones fading out from the foot
      this.shadowNext = Math.max(this.shadowNext, t < 0.4 ? 0.85 : t < 0.75 ? 0.5 : 0.22);
    }
    // a north-facing edge: the face is hidden from this camera, but the sun stands south, so the
    // cliff throws its shadow north across the low ground (only the rim showed: a thin ribbon)
    let north = 0;
    if (h0 < 0.5 && !d)
      for (let k = 1; k <= 13; k += k < 3 ? 1 : 2)
        if (H(x, y + k) >= 0.5) {
          north = k;
          break;
        }
    // ...and the cliff band itself, which lies on the low side of such an edge, is rock in shade
    // (it was grass in shadow: from the low ground the edge read as a thin green ribbon)
    // (its far edge broken on the slabs and wandering in and out along the cliff: cut on the band's smooth edge, the
    // shaded rock ran as a wall of even height)
    const slabs = north > 1 && cf > 0.15;
    if (slabs) this.crag(x * 0.7, y * 0.7);
    const shaded = north === 1 || north === 2 || (slabs && cf > 0.33 + (hash2(this.cragId, 3, 53) - 0.5) * 0.3 + (this.noise(this.noiseB, x * 0.35 + 600, 40) - 0.5) * 0.3);
    if (shaded) {
      this.lift = 0;
      // outcrops, not a solid band: ground (or snow) lies between some slabs and on their tops, in the drop's shade
      if (slabs && (hash2(this.cragId, 4, 53) < 0.3 || this.cragTop(x * 0.7, y * 0.7))) {
        this.shadowNext = 0.5;
        return this.kindOut(1, GRASS[0][1]);
      }
      if (north <= 2) return this.kindOut(1, HIGH.face[north === 1 ? 1 : 2] | RAW);
      return this.kindOut(3, this.rockFacet(x, y, north, 26, -0.6) | RAW, north, 26, -0.6);
    }
    // a flank's outer edge breaks on the slabs the same way
    const flankEdge = h0 < 0.5 && !d && !north && cf > 0.3 ? (this.crag(x * 0.7, y * 0.7), 0.45 + (hash2(this.cragId, 3, 53) - 0.5) * 0.3) : 1;
    if (north) {
      this.shadowNext = north <= 5 ? 0.85 : north <= 9 ? 0.5 : 0.22;
    } else if (cf > flankEdge) {
      // an east or west edge: the side of the plateau as a narrow rock face, lit when it faces
      // the sun (west), in shade when it faces away
      let side = 0,
        k = 0;
      for (k = 2; k <= 10; k += 2) {
        if (H(x - k, y) >= 0.5) {
          side = -1;
          break;
        }
        if (H(x + k, y) >= 0.5) {
          side = 1;
          break;
        }
      }
      this.lift = 0;
      // (a slope seen from above: it shades like the brow of a face, not its dark foot)
      if (side && (hash2(this.cragId, 4, 53) < 0.3 || this.cragTop(x * 0.7, y * 0.7))) return this.kindOut(1, GRASS[0][side < 0 ? 1 : 2]);
      if (side) return this.kindOut(4, this.rockFacet(x, y, 2 + (k >> 1), 14, side) | RAW, 2 + (k >> 1), 14, side);
      // where no face stands at all (the cliff's ends): rough scree and grass
      const st = hash2(x >> 1, y >> 1, 67);
      if (st < 0.16) return this.kindOut(1, HIGH.face[2 + Math.floor(hash2(x, y, 68) * 3)] | RAW);
      if (hash2(x >> 1, (y - 2) >> 1, 67) < 0.16 && (y & 1) === 0) return this.kindOut(1, HIGH.cliffCrack | RAW);
      return this.kindOut(1, GRASS[0][hash2(x >> 1, y >> 1, 69) < 0.3 ? 1 : 2]);
    }
    return -1;
  }

  private nearRock(tx: number, tz: number) {
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) if (this.map.groundAt(tx + dx, tz + dz) === Ground.Rock) return true;
    return false;
  }

  // ---- edits ----------------------------------------------------------------

  /** Repaint a block of tiles (a bridge burnt or rebuilt). */
  /** Paint the chunks still waiting nearest (tx, tz) first (the view a screen opens on). */
  focusOn(tx: number, tz: number) {
    const d = (R: Rect) => Math.hypot(R.x0 / TPX + CH / 2 - tx, R.y0 / TPX + CH / 2 - tz);
    this.queue.sort((a, b) => d(a) - d(b));
  }

  /** A vein at this top-left tile is worked out, as this machine last saw it: its spoil goes dull, the gold gone from it. */
  veinSpent(tx: number, tz: number) {
    const k = tz * N + tx;
    if (this.dried.has(k)) return;
    this.dried.add(k);
    this.touch(Math.max(0, tx - 3), tz, Math.min(N - 1, tx + 5), Math.min(N - 1, tz + 3));
  }

  repaintTiles(tx0: number, tz0: number, tx1: number, tz1: number) {
    this.touch(Math.max(0, tx0), Math.max(0, tz0), Math.min(N - 1, tx1), Math.min(N - 1, tz1));
  }

  /**
   * Repaint a block of tiles over the next frames, a chunk at a time, ahead of any background painting: for edits
   * too big to paint in one frame (a mere freezing over).
   */
  repaintSoon(tx0: number, tz0: number, tx1: number, tz1: number) {
    this.buildNear(tx0 - 2, tz0 - 2, tx1 + 2, tz1 + 2);
    // (tiles to chunks by CH: shifted by 3, left from 8-tile chunks, it queued chunks at half the coordinates, and a mere
    // freezing, a ford drowning or a wall coming down repainted some other corner of the map)
    for (let cz = Math.max(0, Math.floor(tz0 / CH)); cz <= Math.min(CN - 1, Math.floor(tz1 / CH)); cz++)
      for (let cx = Math.max(0, Math.floor(tx0 / CH)); cx <= Math.min(CN - 1, Math.floor(tx1 / CH)); cx++)
        this.queue.unshift({ x0: cx * CH * TPX, y0: cz * CH * TPX, x1: (cx + 1) * CH * TPX, y1: (cz + 1) * CH * TPX });
  }

  /** A pixel of ice: a pale sheet, darker at the shore (`e` is how far inside the water's outline), cracked, snow blown over it. */
  private iceAt(x: number, y: number, e: number) {
    if (e < 0.05) return ICE.sheet[0];
    const big = this.noise(this.noiseB, x * 0.35 + 300, y * 0.35);
    // a frosted lip along the shore, broken
    if (e < 0.09 && hash2(x >> 1, y >> 1, 42) < 0.55) return ICE.snow;
    // fissures: contours of the broad field one pixel wide wherever the field runs (its value over its slope: a plain
    // threshold drew a hairline where the field was steep and a black river where it lay flat), each with a lit lip
    // on its lower side (a dark line alone sank into the sheet's shade by night); and the odd hairline off them where
    // the sheet froze in plates
    const crackAt = (yy: number) => {
      const b = yy === y ? big : this.noise(this.noiseB, x * 0.35 + 300, yy * 0.35);
      const gx = this.noise(this.noiseB, (x + 1) * 0.35 + 300, yy * 0.35) - this.noise(this.noiseB, (x - 1) * 0.35 + 300, yy * 0.35),
        gy = this.noise(this.noiseB, x * 0.35 + 300, (yy + 1) * 0.35) - this.noise(this.noiseB, x * 0.35 + 300, (yy - 1) * 0.35);
      const slope = Math.max(0.004, Math.sqrt(gx * gx + gy * gy) * 0.5);
      if (Math.min(Math.abs(b - 0.5), Math.abs(b - 0.32)) < slope * 0.6) return true;
      return seam(x * 0.11, yy * 0.15) < 0.13 && this.noise(this.noiseA, x * 0.2 + 640, yy * 0.2) > 0.55;
    };
    if (crackAt(y)) return ICE.crack;
    if (crackAt(y - 1)) return ICE.lip;
    // snow blown across it in long streaks along the wind, ragged at their ends
    const drift = this.noise(this.noiseA, x * 0.16 + 30, y * 0.75) + (this.noise(this.noiseA, x * 0.6, y * 0.6) - 0.5) * 0.25;
    if (drift > 0.74 && (drift > 0.77 || hash2(x >> 1, y >> 1, 41) < 0.5)) return ICE.snow;
    // black ice where it froze clear: dark pools in the sheet
    // (two scales: one alone showed its lattice as lozenges)
    const clear = this.noise(this.noiseA, x * 0.1 + 1700, y * 0.14 + 90) * 0.7 + this.noise(this.noiseB, x * 0.31 + 170, y * 0.37) * 0.3;
    // the sky's sheen: broad polished patches, a step paler, and in them now and then one short glint, each its own
    // length and slant (streaks ruled across the whole river at one pitch read as rain on glass)
    const pol = this.noise(this.noiseB, x * 0.06 + 900, y * 0.09) + (this.noise(this.noiseA, x * 0.3 + 220, y * 0.3) - 0.5) * 0.12;
    let glint = false;
    if (pol > 0.55) {
      const cx = Math.floor(x / 40), cy = Math.floor(y / 26);
      if (hash2(cx, cy, 52) < 0.6) {
        const ox = cx * 40 + 4 + hash2(cx, cy, 53) * 22, oy = cy * 26 + 8 + hash2(cx, cy, 54) * 14;
        const len = 6 + hash2(cx, cy, 55) * 10, s = 0.3 + hash2(cx, cy, 56) * 0.35, dx = x - ox;
        glint = dx >= 0 && dx < len && Math.abs(y - (oy - dx * s)) < 0.6;
      }
    }
    if (clear > 0.64) {
      if (glint) return ICE.black[2];
      return clear > 0.69 ? ICE.black[0] : ICE.black[1];
    }
    if (glint) return ICE.sheen[1];
    // the sheet in broad tones of its own, their edges frayed a pixel at a time (an ordered dither stippled the whole
    // river like a screen print)
    const t = big * 2.2 + (this.noise(this.noiseA, x * 0.12 + 410, y * 0.16) - 0.5) * 0.7 + (hash2(x, y, 57) - 0.5) * 0.08;
    if (pol > 0.64) return pol > 0.7 && t > 1.3 ? ICE.sheen[0] : ICE.sheet[3];
    return ICE.sheet[Math.max(1, Math.min(3, 1 + Math.floor(t)))];
  }

  private touch(tx0: number, tz0: number, tx1: number, tz1: number) {
    const R: Rect = {
      x0: Math.max(0, tx0 * TPX - 16),
      y0: Math.max(0, tz0 * TPX - 32),
      x1: Math.min(SIZE, (tx1 + 1) * TPX + 16),
      y1: Math.min(SIZE, (tz1 + 1) * TPX + 16),
    };
    // only where something is painted already: a chunk still queued paints the change when its turn comes
    let any = false;
    for (let cz = Math.floor(R.y0 / TPX / CH); cz <= Math.min(CN - 1, Math.floor((R.y1 - 1) / TPX / CH)) && !any; cz++)
      for (let cx = Math.floor(R.x0 / TPX / CH); cx <= Math.min(CN - 1, Math.floor((R.x1 - 1) / TPX / CH)); cx++) if (this.paintedChunk[cz * CN + cx]) any = true;
    if (!any) return;
    // painted a tile-high strip at a time, the canopy's seams softened over the whole once its last strip is down:
    // the same pixels as painting it at once, which took a building's yard ~5 ms of one frame
    for (let y = R.y0; y < R.y1; y += TPX) this.edits.push({ x0: R.x0, y0: y, x1: R.x1, y1: Math.min(R.y1, y + TPX), whole: y + TPX >= R.y1 ? R : undefined });
  }

  /** Edits to painted ground, waiting their turn (`touch`): strips, the last of each carrying the rect it ends. */
  private edits: (Rect & { whole?: Rect })[] = [];

  /** Paint waiting edits for about `budgetMs` (one strip at least). */
  private paintEdits(budgetMs: number) {
    const t0 = performance.now();
    while (this.edits.length) {
      const e = this.edits.shift()!;
      this.repaint(e, false);
      if (e.whole) this.softenCanopy(e.whole);
      const R = e.whole ?? e,
        d = this.dirty;
      this.dirty = d ? { x0: Math.min(d.x0, R.x0), y0: Math.min(d.y0, R.y0), x1: Math.max(d.x1, R.x1), y1: Math.max(d.y1, R.y1) } : R;
      if (performance.now() - t0 >= budgetMs) break;
    }
  }

  fell(tile: number) {
    this.fellMany([tile]);
  }

  /** Several trees gone at once (a wood burning): the canopy outline is rebuilt once, not per tree. */
  fellMany(tiles: number[]) {
    if (!tiles.length) return;
    for (const t of tiles) this.felled[t] = 1;
    this.soft.wood = this.softMap((_g, i) => (this.map.trees[i] && !this.felled[i] ? 1 : 0));
    for (const t of tiles) {
      const tx = t % N,
        tz = Math.floor(t / N);
      this.touch(tx, tz, tx, tz);
    }
  }
  hit(_tile: number) {}

  /** Trodden ground around a building. */
  paintDirt(tx: number, tz: number, size: number, grown = false) {
    // trodden earth hugs the footing and spreads only before the door (south, the middle of the side): a yard where
    // people come and go, the sward left standing along the other sides, so a base reads as buildings in grass joined
    // by worn lanes (`paintPath`). (Worn two tiles all round, packed buildings ran together into one field of mud.)
    // A living building's moss mat still spreads all round, as it grows.
    const door0 = tx + Math.floor((size - 1) / 2),
      door1 = tx + Math.ceil((size - 1) / 2);
    // a village's houses stand in the top left of its footing, squat (the 4× art, r31): its yard is trodden there and
    // a step before the long house's door, not over the whole footing and two tiles south of it
    const village = size === 3 && this.map.villages.some((v) => v.tx === tx && v.tz === tz);
    for (let z = tz - 2; z <= tz + size + 1; z++)
      for (let x = tx - 2; x <= tx + size + 1; x++) {
        if (x < 0 || z < 0 || x >= N || z >= N) continue;
        const ring = Math.max(tx - x, x - (tx + size - 1), tz - z, z - (tz + size - 1), 0);
        const h = hash2(x, z, 301);
        const south = z - (tz + size - 1);
        const apron = south > 0 && x >= door0 - (south === 1 ? 1 : 0) && x <= door1 + (south === 1 ? 1 : 0);
        const w = village
          ? ring === 0
            ? x === tx + 2 && z === tz + 2
              ? 0.3
              : 0.62
            : south === 1 && x >= tx && x <= tx + 1
              ? 0.5 + h * 0.08
              : ring === 1
                ? h * 0.18
                : 0
          : grown
          ? ring === 0
            ? 0.62
            : ring === 1
              ? 0.22 + h * 0.3 + (z > tz + size - 1 ? 0.1 : 0)
              : h * 0.24
          : ring === 0
            ? 0.62
            : apron && (size > 2 || south === 1)
              ? // (a house gets only a step at its door: houses stand in rows a tile apart, and a deeper yard filled the gap)
                (south === 1 ? (x >= door0 && x <= door1 ? (size > 2 ? 0.78 : 0.62) : size > 2 ? 0.5 : 0.3) : 0.42) + h * 0.08
              : ring === 1
                ? h * 0.18
                : 0;
        const i = z * N + x;
        // (moss only where no one has trodden yet: earth stays earth)
        if (!grown) this.grown[i] = 0;
        else if (this.wear[i] === 0) this.grown[i] = 1;
        this.wear[i] = Math.max(this.wear[i], w);
      }
    this.buildNear(tx - 4, tz - 4, tx + size + 4, tz + size + 4);
    this.resoften(this.soft.wear, this.wear, tx - 2, tz - 2, tx + size + 1, tz + size + 1);
    this.resoften(this.soft.grown, this.grown, tx - 2, tz - 2, tx + size + 1, tz + size + 1);
    this.touch(tx - 2, tz - 2, tx + size + 1, tz + size + 1);
  }

  /** A worn footpath between two world points. */
  paintPath(x0: number, z0: number, x1: number, z1: number) {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (TILE * 0.5));
    let a = N,
      b = N,
      c = 0,
      d = 0;
    // a path that sets off into a footprint (from a building's south edge toward a hall to the north)
    // starts where it leaves it: before, a stub of earth poked out under the building and ended in grass
    let i0 = 0;
    for (let i = 0, inside = false; i <= Math.min(n, 8); i++) {
      const tx = Math.floor((x0 + ((x1 - x0) * i) / n) / TILE),
        tz = Math.floor((z0 + ((z1 - z0) * i) / n) / TILE);
      const occ = this.map.inBounds(tx, tz) && !!this.map.occupied[tz * N + tx];
      if (occ) inside = true;
      else if (inside) {
        i0 = i;
        break;
      }
    }
    // it joins the first lane or yard it meets once clear of its own door, so a base's paths branch off one another
    // as a network of lanes (each run all the way to the hall's door, they lay side by side into a field of mud)
    for (let i = i0; i <= n; i++) {
      const tx = Math.floor((x0 + ((x1 - x0) * i) / n) / TILE),
        tz = Math.floor((z0 + ((z1 - z0) * i) / n) / TILE);
      if (tx < 0 || tz < 0 || tx >= N || tz >= N) continue;
      if (this.map.ground[tz * N + tx] !== Ground.Grass) continue;
      if (i > i0 + 5 && this.wear[tz * N + tx] >= 0.5) break;
      this.wear[tz * N + tx] = Math.max(this.wear[tz * N + tx], 0.56);
      a = Math.min(a, tx);
      b = Math.min(b, tz);
      c = Math.max(c, tx);
      d = Math.max(d, tz);
    }
    if (c >= a) {
      this.buildNear(a - 2, b - 2, c + 2, d + 2);
      this.resoften(this.soft.wear, this.wear, a, b, c, d);
      this.touch(a, b, c, d);
    }
  }

  clear(_tx: number, _tz: number, _size: number) {}

  /**
   * A flat colour per tile under everything, before any chunk is painted: a chunk still queued for
   * background painting showed as a blue-black void with a ruled edge when the 1× view reached it.
   */
  private underpaint() {
    const m = this.map;
    const d32 = new Uint32Array(this.data.buffer);
    // RGBA bytes on a little-endian Uint32: 0xAABBGGRR
    const abgr = (c: number) => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;
    // a handful of colours in all, so each is toned once
    const tones = new Map<number, number>();
    const toned = (c: number, kind: ToneKind) => {
      let v = tones.get(c * 4 + kind);
      if (v === undefined) {
        const [r, g, b] = this.tone!(...rgb(c), kind);
        tones.set(c * 4 + kind, (v = abgr((r << 16) | (g << 8) | b)));
      }
      return v;
    };
    const col = new Uint32Array(N * N);
    for (let tz = 0; tz < N; tz++)
      for (let tx = 0; tx < N; tx++) {
        const i = tz * N + tx,
          g = m.ground[i];
        const c = m.trees[i]
          ? CANOPY.broadleaf[1]
          : g === Ground.Ice
            ? ICE.sheet[1]
          : g === Ground.Water
            ? WATER.depth[2]
            : g === Ground.Shallow || g === Ground.Ford
              ? WATER.depth[0]
              : g === Ground.Rock
                ? HIGH.mountain[2]
                : g === Ground.Cliff
                  ? HIGH.cliff[1]
                  : g === Ground.Dirt
                    ? GROUND.dirt[2]
                    : g === Ground.Marsh
                      ? HIGH.marsh[0]
                      : g === Ground.Bridge
                        ? HIGH.timber[2]
                        : // the painting's own broad swards, lighter and darker, sampled at the tile's middle (every
                          // other tile a shade apart was a checkerboard wherever the view got ahead of the painter)
                          GROUND.meadow[this.noise(this.noiseB, (tx * TPX + 8) * 0.5 + 211, (tz * TPX + 8) * 0.5 + 97) > 0.5 ? 2 : 1];
        col[i] = this.tone ? toned(c, m.trees[i] ? 2 : g === Ground.Water || g === Ground.Shallow ? 1 : 0) : abgr(c);
      }
    // a flat colour a tile read as tiles where a jump got ahead of the painter: each colour is laid from a small
    // pattern of itself and a shade either side in clumps of two art pixels,
    // and a tile's edge against another colour is dithered half a tile deep into its neighbour's
    const P = 64,
      pats = new Map<number, Uint32Array>();
    const hash = (x: number, y: number) => {
      let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    const shade = (v: number, k: number) => {
      const ch = (s: number) => Math.min(255, Math.round(((v >>> s) & 255) * k)) << s;
      return (0xff000000 | ch(16) | ch(8) | ch(0)) >>> 0;
    };
    const pattern = (v: number) => {
      let p = pats.get(v);
      if (p) return p;
      p = new Uint32Array(P * P);
      const lo = shade(v, 0.9),
        hi = shade(v, 1.08);
      for (let y = 0; y < P; y++)
        for (let x = 0; x < P; x++) {
          const h = hash(x >> 1, y >> 1) * 0.7 + hash(x >> 2, (y >> 2) + 91) * 0.3;
          p[y * P + x] = h < 0.22 ? lo : h > 0.8 ? hi : v;
        }
      pats.set(v, p);
      return p;
    };
    // the edge dither's pixels, worked out once: the noise repeats every P pixels, four tiles, so for each side of a
    // tile and each of its 16 places in that repeat, the pixels the neighbour takes (as an offset into the texture
    // and into the neighbour's pattern) and nothing tested per pixel after
    const D = 8,
      R = P / TPX,
      bleed: { at: Int32Array; pat: Int32Array }[] = [];
    for (let s = 0; s < 4; s++)
      for (let ph = 0; ph < R * R; ph++) {
        const at: number[] = [],
          pat: number[] = [];
        for (let a = 0; a < TPX; a++)
          for (let d = 0; d < D; d++) {
            const lx = s === 0 ? d : s === 1 ? TPX - 1 - d : a,
              ly = s === 2 ? d : s === 3 ? TPX - 1 - d : a,
              px = (ph % R) * TPX + lx,
              py = ((ph / R) | 0) * TPX + ly;
            if (hash((px >> 1) + 37, (py >> 1) + 53) < 0.5 * (1 - d / D)) {
              at.push(ly * SIZE + lx);
              pat.push(py * P + px);
            }
          }
        bleed.push({ at: Int32Array.from(at), pat: Int32Array.from(pat) });
      }
    // a row at a time, a run of one colour at a time: the run's first stretch from its pattern's row by hand, the
    // rest doubled out by copyWithin (the pattern's period, so the copy stays in step), about the fill's own cost
    for (let py = 0; py < SIZE; py++) {
      const tz = (py / TPX) | 0,
        row = py * SIZE,
        pr = (py % P) * P;
      for (let tx = 0; tx < N; ) {
        const v = col[tz * N + tx];
        let e = tx + 1;
        while (e < N && col[tz * N + e] === v) e++;
        const p = pattern(v),
          x0 = row + tx * TPX,
          len = (e - tx) * TPX,
          first = Math.min(len, P);
        for (let k = 0; k < first; k++) d32[x0 + k] = p[pr + ((tx * TPX + k) % P)];
        for (let n = first; n < len; ) {
          const m = Math.min(n, len - n);
          d32.copyWithin(x0 + n, x0, x0 + m);
          n += m;
        }
        tx = e;
      }
    }
    for (let tz = 0; tz < N; tz++)
      for (let tx = 0; tx < N; tx++) {
        const v = col[tz * N + tx];
        // each side whose neighbour is another colour: that colour's pixels bleed in, thinning with depth
        for (let s = 0; s < 4; s++) {
          const nx = tx + (s === 0 ? -1 : s === 1 ? 1 : 0),
            nz = tz + (s === 2 ? -1 : s === 3 ? 1 : 0);
          if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
          const w = col[nz * N + nx];
          if (w === v) continue;
          const q = pattern(w),
            { at, pat } = bleed[s * R * R + (tz % R) * R + (tx % R)],
            o = tz * TPX * SIZE + tx * TPX;
          for (let k = 0; k < at.length; k++) d32[o + at[k]] = q[pat[k]];
        }
      }
  }

  /** Paint queued chunks for up to `budgetMs`. Returns true while work remains. */
  paintSome(budgetMs: number) {
    if (!this.queue.length) return false;
    const t0 = performance.now();
    while (this.queue.length && performance.now() - t0 < budgetMs) {
      const R = this.queue.shift()!;
      if (R.chunk !== undefined) {
        if (this.paintedChunk[R.chunk]) continue;
        this.paintedChunk[R.chunk] = 1;
      }
      this.repaint(R);
      // each chunk uploads on its own: a union of a ring of chunks would balloon into a full upload
      this.upload(R);
      if (this.queue.length % 32 === 0) this.painted++;
    }
    if (!this.queue.length) this.painted++;
    return this.queue.length > 0;
  }

  /** Finish all background painting now (tests, captures). */
  paintAll() {
    while (this.paintSome(1000));
    this.paintEdits(Infinity);
    this.onPaintAll?.();
  }
  /** Run after `paintAll`: whatever else draws from the painting finishes too (render/GroundSprites.ts). */
  onPaintAll: (() => void) | null = null;

  /** Frames drawn: the first paints its whole view (under the loader); later ones a share, so a jump doesn't stall. */
  private frames = 0;

  /**
   * Paint the whole of the next frame's view at once, as the first frame does, and the background outward from it:
   * after a replay's seek, which ran on without drawing and may have left the view on ground not painted yet.
   */
  rush() {
    this.frames = 0;
  }

  /** A frame: the chunks in view painted now if they aren't yet, then the background's share. `view` in tiles. */
  update(t: number, view?: Rect) {
    this.uniforms.uTime.value = t;
    const first = this.frames++ === 0;
    if (view) {
      if (first) this.focusOn((view.x0 + view.x1) / 2, (view.y0 + view.y1) / 2);
      this.paintView(view, first ? Infinity : 12);
    }
    this.paintSome(5);
    this.paintEdits(1);
    if (this.dirty) {
      this.upload(this.dirty);
      this.dirty = null;
    }
  }

  /**
   * The chunks in view not painted yet, for up to `budgetMs`, in rings out from the view's middle: in row order a
   * jump's first frames painted the top of the screen and left the middle in underpaint.
   */
  private paintView(view: Rect, budgetMs: number) {
    const cx0 = Math.max(0, Math.floor(view.x0 / CH)),
      cx1 = Math.min(CN - 1, Math.floor(view.x1 / CH)),
      cz0 = Math.max(0, Math.floor(view.y0 / CH)),
      cz1 = Math.min(CN - 1, Math.floor(view.y1 / CH));
    let left = false;
    for (let cz = cz0; cz <= cz1 && !left; cz++) for (let cx = cx0; cx <= cx1; cx++) if (!this.paintedChunk[cz * CN + cx]) left = true;
    if (!left) return;
    const t0 = performance.now(),
      mx = (cx0 + cx1) >> 1,
      mz = (cz0 + cz1) >> 1,
      reach = Math.max(mx - cx0, cx1 - mx, mz - cz0, cz1 - mz);
    for (let r = 0; r <= reach; r++)
      for (let cz = Math.max(cz0, mz - r); cz <= Math.min(cz1, mz + r); cz++) {
        const rim = cz === mz - r || cz === mz + r;
        for (let cx = Math.max(cx0, mx - r); cx <= Math.min(cx1, mx + r); cx++) {
          if (!rim && cx !== mx - r && cx !== mx + r) continue;
          const i = cz * CN + cx;
          if (this.paintedChunk[i]) continue;
          if (performance.now() - t0 > budgetMs) return;
          this.paintedChunk[i] = 1;
          const R = { x0: cx * CH * TPX, y0: cz * CH * TPX, x1: (cx + 1) * CH * TPX, y1: (cz + 1) * CH * TPX };
          this.repaint(R);
          this.upload(R);
          this.painted++;
        }
      }
  }

  /** Told of every rect repainted and uploaded (render/GroundSprites.ts redraws its cliff tiles there). */
  onRepaint: ((R: Rect) => void) | null = null;

  private upload(R: Rect) {
    this.onRepaint?.(R);
    this.uploadTo(this.tex, this.data, SIZE, 4, R);
    this.uploadTo(this.canopyTex, this.canopy, CS, 1, { x0: R.x0 >> 1, y0: R.y0 >> 1, x1: R.x1 >> 1, y1: R.y1 >> 1 });
  }

  /** Upload a rect of a texture's data (`n` bytes a texel, `side` texels a row), or flag it all. */
  uploadTo(tex: THREE.DataTexture, data: Uint8Array, side: number, n: number, R: Rect) {
    const r = this.renderer;
    const w = R.x1 - R.x0,
      h = R.y1 - R.y0;
    if (!r || w * h > side * (data.length / n / side) * 0.25) {
      tex.needsUpdate = true;
      return;
    }
    const props = r.properties.get(tex) as { __webglTexture?: WebGLTexture };
    if (!props.__webglTexture) {
      tex.needsUpdate = true;
      return;
    }
    const gl = r.getContext() as WebGL2RenderingContext;
    const sub = new Uint8Array(w * h * n);
    for (let y = 0; y < h; y++) sub.set(data.subarray(((R.y0 + y) * side + R.x0) * n, ((R.y0 + y) * side + R.x1) * n), y * w * n);
    r.state.bindTexture(gl.TEXTURE_2D, props.__webglTexture);
    // through three's state cache: raw calls desync it, and every sprite sheet uploaded afterwards
    // came out unflipped (upside-down units floating over their shadows)
    r.state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    r.state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    r.state.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, R.x0, R.y0, w, h, n === 4 ? gl.RGBA : gl.RED, gl.UNSIGNED_BYTE, sub);
  }

  /**
   * Every tile's mean colour in the painting, into `out` (the minimap's RGBA, one pixel a tile; alpha left alone):
   * four pixels along one row, a quarter down the tile or three quarters by turns. One pixel a tile caught the
   * snow's grain and a crown's darkest needles, and the map read as static. (A second row a tile cost three times
   * as much, the painting being 64 MB and each row another stream through it; eight pixels a row cost more than
   * the old point sample for little gain.)
   */
  tileColors(out: Uint8ClampedArray) {
    const d = this.data;
    for (let tz = 0, i = 0; tz < N; tz++)
      for (let tx = 0, row = (tz * TPX + 4 + (tz & 1) * 8) * SIZE; tx < N; tx++, i += 4) {
        let r = 0,
          g = 0,
          b = 0;
        for (let o = (row + tx * TPX + 2) * 4, x = 0; x < 4; x++, o += 16) {
          r += d[o];
          g += d[o + 1];
          b += d[o + 2];
        }
        out[i] = r >> 2;
        out[i + 1] = g >> 2;
        out[i + 2] = b >> 2;
      }
  }
}
