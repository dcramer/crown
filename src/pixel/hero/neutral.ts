/**
 * Bespoke neutral map features (flat MiniWorld-style pixel art): the gold mine.
 *
 * Draw functions work in canvas pixels; `F` is the y of the footprint's top row
 * (= the hero's `top`), so `F + n` is n pixels into the footprint.
 */
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2 } from '../Pix';

// hero.ts imports this module, so mirror the pack palette here rather than importing it.
const INK = 0x171717;
// rock, crevice → lit: cool in the shade, warm where the light lands (docs/ART-DIRECTION.md)
export const ROCK = [0x1f2124, 0x33363a, 0x4b4c4c, 0x67635c, 0x857d70, 0xa59a86];
// gold ore, saturated enough that weathering keeps it (weather.ts greys warm tones under s 0.7),
// and green enough that the team swap (mw.ts toCyan) doesn't take it for red paint
export const ORE = [0x6a4c10, 0xb07c18, 0xe0a830, 0xffe070, 0xfff4c8];
// timber already weathered grey-brown, dark → light
export const TIMBER = [0x2e2219, 0x4a3624, 0x6a4e36, 0x8a6a48];
const VOID = 0x140f0c;
const EARTH = [0x2e2418, 0x3e3020, 0x54422c];
const IRON = [0x26282c, 0x44474c, 0x6c7076];
const MOSS = [0x2e3a24, 0x3c4a2e];

function hero(size: number, top: number, fn: (p: Pix, F: number, S: number) => void): Hero {
  return {
    top,
    draw: () => {
      const S = size * 16;
      const p = new Pix(S, S + top);
      fn(p, top, S);
      return p;
    },
  };
}

/** Draw on a fresh layer, ring it in ink, and stack it onto `p`. */
function layer(p: Pix, fn: (q: Pix) => void, ink = true) {
  const q = new Pix(p.w, p.h);
  fn(q);
  if (ink) q.outline(INK);
  p.blit(q, 0, 0);
}

/** A boulder: centre, radii, and a seed for its broken outline. */
export type Boulder = [cx: number, cy: number, rx: number, ry: number, seed: number];

// light from the upper left and a little toward the viewer
const LX = -0.55,
  LY = -0.62,
  LZ = 0.56;

/**
 * A heap of boulders lit as one mass. Each boulder is an irregular many-sided stone shaded by
 * its own curvature, broken into flat facets (each facet takes the light of its centre), so the
 * mound reads as solid rock under one light rather than a slab with scratches. Later boulders sit
 * in front: where one overlaps another, the one behind falls into a crevice line. The silhouette
 * is inked; the foot sinks a step into shade. `k` is the art's density (4 for a stamp's HI art): the stones come in
 * k times their size, with facets, cracks and the shaded foot at the same proportions.
 */
export function rockHeap(p: Pix, boulders: Boulder[], bias = 0, edge = INK, small = false, k = 1) {
  const q = new Pix(p.w, p.h);
  // the heap as one dome: its right and lower flanks fall into shade whatever each stone does
  const X0 = Math.min(...boulders.map((b) => b[0] - b[2])),
    X1 = Math.max(...boulders.map((b) => b[0] + b[2])),
    Y0 = Math.min(...boulders.map((b) => b[1] - b[3])),
    Y1 = Math.max(...boulders.map((b) => b[1] + b[3]));
  const mass = (x: number, y: number) => {
    const nx = ((x - (X0 + X1) / 2) / (X1 - X0)) * 2,
      ny = ((y - (Y0 + Y1 * 2) / 3) / (Y1 - Y0)) * 2;
    return nx * LX + ny * LY;
  };
  const owner = new Int16Array(p.w * p.h).fill(-1);
  // which facet of its stone a pixel lies on (a field stone's arrises and seams are drawn from it)
  const facet = new Int16Array(p.w * p.h).fill(-1);
  boulders.forEach(([cx, cy, rx, ry, seed], bi) => {
    // a broken outline: 9 corners at jittered radii
    const pts: [number, number][] = [];
    for (let i = 0; i < 9; i++) {
      const a = ((i + hash2(i, 1, seed) * 0.5) / 9) * Math.PI * 2;
      // the upper corners jut further: crags, not loaves
      const up = Math.sin(a) < -0.3 ? 0.12 : 0;
      const k = 0.8 + hash2(i, 2, seed) * (0.28 + up);
      pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
    }
    // facet centres scattered over the stone, about one per 20 px
    const n = Math.max(3, Math.round((rx * ry) / (20 * k * (k > 1 ? k / 2 : 1))));
    const fac: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = hash2(i, 3, seed) * Math.PI * 2,
        r = Math.sqrt(hash2(i, 4, seed)) * 0.9;
      fac.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
    }
    const shade = (x: number, y: number) => {
      const nx = (x - cx) / rx,
        ny = (y - cy) / ry;
      const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
      const l = Math.hypot(nx, ny, nz);
      return (nx * LX + ny * LY + nz * LZ) / l;
    };
    q.poly(pts, (x, y) => {
      let best = 0,
        bd = 1e9;
      for (let i = 0; i < fac.length; i++) {
        const d = (x - fac[i][0]) ** 2 + ((y - fac[i][1]) * 1.3) ** 2;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      // (a field stone has room for only two or three facets: weighted like a big heap, each split
      // into a pale and a dark half and read as an open book)
      // (a field stone's facets weigh nearly as much as its roundness, their edges drawn below: shaded as a smooth dome,
      // every stone in a field was the same soft lump, the user's "too geometric" note, 2026-12-08)
      // (close up, each facet tilts its own way a little: shaded by the dome alone, a stone was two flat planes)
      const tilt = k > 1 ? (hash2(best, 5, seed) - 0.5) * 0.34 : 0;
      const v = small ? shade(fac[best][0], fac[best][1]) * 0.42 + shade(x, y) * 0.34 + mass(x, y) * 0.3 + bias + tilt : shade(fac[best][0], fac[best][1]) * 0.5 + shade(x, y) * 0.25 + mass(x, y) * 0.45 + bias + tilt;
      const t = v > 0.72 ? 5 : v > 0.5 ? 4 : v > 0.26 ? 3 : v > 0.02 ? 2 : 1;
      owner[y * p.w + x] = bi;
      facet[y * p.w + x] = best;
      return ROCK[t];
    });
  });
  // crevices: a stone's pixels touching a stone in front of it drop to the darkest step;
  // the front stone's top edge catches the light a step brighter
  const o = q.clone();
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      const me = owner[y * q.w + x];
      if (me < 0) continue;
      const at = (dx: number, dy: number) => (q.inside(x + dx, y + dy) ? owner[(y + dy) * q.w + x + dx] : -1);
      const t = ROCK.indexOf(q.col(x, y));
      // a stone in front casts its crevice up and to the right of it (the light is upper left);
      // on its lit left side the stone behind only steps down
      if (at(0, 1) > me || at(-1, 0) > me) o.set(x, y, small ? ROCK[Math.max(1, t - 1)] : ROCK[0]);
      else if (at(1, 0) > me) o.set(x, y, ROCK[Math.max(1, t - 2)]);
      else if (at(0, -1) >= 0 && at(0, -1) < me && t < 5) o.set(x, y, ROCK[t + 1]);
      // the foot of the heap sinks into shade
      // (a pebble two or three pixels tall sinks by its bottom row only, or it is all shadow)
      else if (!q.has(x, y + k) || (!q.has(x, y + 2 * k) && boulders[me][3] > 2 * k)) o.set(x, y, ROCK[Math.min(1, t)]);
      // (close up, the underside rounds away into shade over a few texels rather than one)
      else if (k > 1 && !q.has(x, y + 3 * k) && boulders[me][3] > 2 * k && t > 2) o.set(x, y, ROCK[t - 1]);
    }
  if (small) {
    for (let y = 0; y < q.h; y++)
      for (let x = 0; x < q.w; x++) {
        const me = owner[y * q.w + x];
        if (me < 0 || o.col(x, y) !== q.col(x, y)) continue;
        const f = facet[y * q.w + x];
        // where two facets of one stone meet: a lit arris on the sunny side, a shadowed seam on the other
        const nb = (dx: number, dy: number) => q.inside(x + dx, y + dy) && owner[(y + dy) * q.w + x + dx] === me && facet[(y + dy) * q.w + x + dx] !== f;
        if (!nb(1, 0) && !nb(0, 1)) continue;
        const t = ROCK.indexOf(q.col(x, y));
        o.set(x, y, t >= 3 ? ROCK[Math.min(5, t + 1)] : ROCK[Math.max(1, t - 1)]);
      }
    // a frost crack down some stones: a dark line wandering from the top, its left lip catching the light
    boulders.forEach(([cx, cy, rx, ry, seed], bi) => {
      if (rx < 3.5 * k || hash2(seed, 7, 1) > 0.55) return;
      let x = Math.round(cx + (hash2(seed, 7, 2) - 0.5) * rx * 0.8);
      const y0 = Math.round(cy - ry * 0.75),
        len = Math.round(ry * 1.3);
      for (let y = y0; y < y0 + len; y++) {
        if (k === 1 ? hash2(seed, y, 3) < 0.35 : hash2(seed, y, 3) < 0.45) x += hash2(seed, y, 4) < 0.5 ? -1 : 1;
        if (!q.inside(x, y) || owner[y * q.w + x] !== bi) continue;
        o.set(x, y, ROCK[0]);
        if (q.inside(x - 1, y) && owner[y * q.w + x - 1] === bi) o.set(x - 1, y, ROCK[Math.min(5, ROCK.indexOf(q.col(x - 1, y)) + 1)]);
      }
    });
  }
  o.outline(edge);
  p.blit(o, 0, 0);
}

/** Is this pixel lit (upper-left facing) rock? Ore and moss settle on those. */
const litRock = (p: Pix, x: number, y: number) => p.has(x, y) && ROCK.indexOf(p.col(x, y)) >= 3;
const isRock = (p: Pix, x: number, y: number) => p.has(x, y) && ROCK.indexOf(p.col(x, y)) >= 1;

/**
 * A pocket of gold ore showing through the rock: a chunky lump, lit on its upper left, set in
 * a dark socket, with a white glint. Only paints over rock.
 */
export function ore(p: Pix, x: number, y: number, big = false) {
  const rows = big ? ['.hl.', 'hllm', 'lmmd', '.dd.'] : ['hl.', 'lmd', '.d.'];
  const key: Record<string, number> = { h: ORE[3], l: ORE[2], m: ORE[1], d: ORE[0] };
  const w = rows[0].length;
  // the socket: a dark ring round the lump, on rock only
  for (let j = -1; j <= rows.length; j++)
    for (let i = -1; i <= w; i++) {
      const r = rows[j]?.[i];
      if (r && r !== '.') continue;
      const near = [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dy]) => (rows[j + dy]?.[i + dx] ?? '.') !== '.');
      if (near && isRock(p, x + i, y + j) && j >= 0) p.set(x + i, y + j, ROCK[0]);
    }
  rows.forEach((row, j) => [...row].forEach((c, i) => c !== '.' && p.set(x + i, y + j, key[c])));
  p.set(x, y + (big ? 1 : 0), ORE[4]);
}

/** How a band of ore shows: a rich vein's, a thin one's worked down to a dull thread, a Bright Seam's, or the gouge left where it was cut out. */
type Tone = 'rich' | 'dim' | 'bright' | 'gouge';
const BAND: Record<Tone, [top: number, mid: number, low: number, under: number]> = {
  rich: [ORE[3], ORE[2], ORE[1], ORE[0]],
  dim: [ORE[1], ORE[1], ORE[0], ROCK[1]],
  bright: [ORE[4], ORE[3], ORE[2], ORE[1]],
  gouge: [ROCK[4], ROCK[0], ROCK[0], ROCK[1]],
};

/**
 * A band of gold ore along a bed: it runs from x0 to x1 dipping with the bedding (a pixel in six), lumpy, two or three
 * pixels thick in blocks, swelling toward `swell` (where it meets the adit) and tapering at its ends; lit along its top,
 * dark gold beneath, with the odd glint. Only paints over rock.
 */
function band(p: Pix, x0: number, x1: number, y0: number, thick: number, swell: number, tone: Tone) {
  const [top, mid, low, under] = BAND[tone];
  const thin = tone === 'dim' || tone === 'gouge';
  for (let x = x0; x <= x1; x++) {
    const blk = x >> 2;
    const c = y0 + Math.floor((x - x0) / 6) + (hash2(blk, y0, 63) < 0.35 ? 1 : 0);
    const end = Math.min(x - x0, x1 - x);
    let t = thick + (hash2(x >> 1, y0, 64) < 0.35 ? 1 : 0) + Math.max(0, 2 - Math.abs(x - swell) / 2.5);
    t = Math.round(Math.min(thin ? 2 : 4, end < 1 ? 1 : end < 3 ? Math.min(t, 2) : t));
    const y = c - (t >> 1);
    const paint = (yy: number, col: number) => (isRock(p, x, yy) || ORE.includes(p.col(x, yy))) && p.set(x, yy, col);
    for (let k = 0; k < t; k++) paint(y + k, k === 0 ? top : k === t - 1 ? low : mid);
    if (hash2(x, y0, 65) < 0.7) paint(y + t, under);
    if (tone === 'rich' && hash2(x, y0, 66) < 0.12) paint(y, ORE[4]);
  }
}


/** A heap of ore on the ground: nuggets piled into a mound, lit on the upper left. */
export function orePile(p: Pix, cx: number, by: number, hw: number, h: number, seed: number) {
  layer(p, (q) =>
    q.ellipse(cx, by, hw, h, (x, y, nx, ny) => {
      if (y > by) return null;
      const v = -nx * 0.6 - ny * 0.8 + (hash2(x >> 1, y, seed) - 0.5) * 0.9;
      return v > 0.75 ? ORE[3] : v > 0.25 ? ORE[2] : v > -0.3 ? ORE[1] : ORE[0];
    }),
  );
  for (let i = 0; i < 3; i++) {
    const x = cx - hw + 1 + Math.floor(hash2(i, 5, seed) * (hw * 2 - 2)),
      y = by - 1 - Math.floor(hash2(i, 6, seed) * (h - 1));
    if (p.col(x, y) !== INK) p.set(x, y, ORE[4]);
  }
}

/** A loose stone of scree on the ground: lit top, dark foot, inked. */
function scree(p: Pix, x: number, y: number, w: number) {
  // (inked dark ovals read as tyres: chips of the heap's own lit stone, no ink, shadow on the ground)
  p.rect(x + 1, y + 2, w, 1, EARTH[0]);
  p.rect(x, y, w, 1, ROCK[5]);
  p.rect(x, y + 1, w, 1, ROCK[3]);
  p.set(x + w - 1, y + 1, ROCK[2]);
}

/** A squared timber, lit on its left (upright) or top (beam) face. */
function post(q: Pix, x: number, y: number, w: number, h: number, T = TIMBER) {
  q.rect(x, y, w, h, T[2]);
  if (w >= h) {
    q.rect(x, y, w, 1, T[3]);
    q.rect(x, y + h - 1, w, 1, T[1]);
  } else {
    q.rect(x, y, 1, h, T[3]);
    q.rect(x + w - 1, y, 1, h, T[1]);
  }
  // grain: a darker split now and then
  for (let k = 0; k < (w >= h ? w : h); k += 4) {
    const gx = w >= h ? x + k + 1 : x + 1,
      gy = w >= h ? y + 1 + (k & 1) : y + k + 2;
    if (gx < x + w - 1 && gy < y + h - 1) q.set(gx, gy, TIMBER[1]);
  }
}

/** A log's sawn end: a pale ring round a dark heart. */
function logEnd(p: Pix, x: number, y: number) {
  p.set(x, y, TIMBER[3]);
  p.set(x + 1, y, TIMBER[3]);
  p.set(x, y + 1, TIMBER[3]);
  p.set(x + 1, y + 1, TIMBER[1]);
}

// ---------------------------------------------------------------------------

/** How much is left in a vein: rich, running thin, or worked out. */
export type Vein = 'rich' | 'thin' | 'spent';

/** Dressed limestone, for a portal cut by masons (the Wellwrought's Sluice Works). */
const DRESSED = [0x3e392f, 0x5a5346, 0x7a7262, 0x958b76];
/** Timber gone grey with the vein: a spent adit's props, in the rock's own greys. */
const DEAD = [ROCK[1], ROCK[2], ROCK[3], ROCK[4]];

/**
 * The outcrop as ledges of bedded rock, back to front, in the footprint's ground plane: x from its left, z from its
 * back edge (x0, x1, z0, z1, height in art pixels, and how far its ends draw in per pixel toward its back, so a
 * shoulder slopes up from the front corner rather than standing as a wall). A wide, low mass: a low crest set well
 * back, a bench nearly the canvas's width, the face the adit is driven into, and shoulders out to both edges stepping
 * down to the front corners (the spoil heaped past them is the terrain's: props.ts spoilStamps).
 */
const LEDGES: [number, number, number, number, number, number][] = [
  [12, 36, 7, 15, 12, 0.25],
  [18, 27, 6, 10, 14, 0.3],
  [7, 41, 13, 23, 14, 0.45],
  [7, 41, 22, 31, 17, 0.3],
  [1, 17, 23, 37, 10, 0.6],
  [31, 47, 23, 37, 10, 0.6],
  [0, 10, 33, 45, 5, 0.6],
  [38, 48, 33, 45, 5, 0.6],
];
/** The adit's opening in the face: left, top and width in art pixels, and its floor (the cut's), from the footprint's top. */
const ADIT = { x: 18, y: 19, w: 12, floor: 30 };

/** The outcrop's height over the footprint's ground at (x, z): its ledges' edges broken, their beds tilted a little. */
function outcropH(F: number, x: number, z: number) {
  let h = 0;
  LEDGES.forEach(([x0, x1, z0, z1, lh, slant], i) => {
    // (each edge wanders a pixel or two, in blocks, so a ledge reads as broken rock rather than a box)
    const jx = Math.round((hash2(z >> 1, i, 41) - 0.5) * 3),
      jz = Math.round((hash2(x >> 2, i, 42) - 0.5) * 2.4);
    const inset = Math.round((z1 - z) * slant);
    if (x < x0 + jx + inset || x >= x1 - jx - inset || z < z0 + jz || z >= z1 + jz) return;
    h = Math.max(h, lh + Math.round((x - 24) * 0.08));
  });
  // (kept inside the canvas: its top row is F above the footprint's back edge)
  return Math.min(h, F - 1 + z);
}

/**
 * The outcrop drawn as from above and in front: each ledge a lit top over a face of rock, the face lit under its lip
 * and shaded to its foot, split by the odd joint; the tall cut face shows its bedding planes, tilted a little. The
 * right of the mass falls into shade. Inked round its silhouette only.
 */
function outcrop(p: Pix, F: number) {
  const W = 48,
    STEP = 5;
  const hq = new Int16Array(W * W);
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) hq[z * W + x] = outcropH(F, x, z);
  const H = (x: number, z: number) => (x < 0 || z < 0 || x >= W || z >= W ? 0 : hq[z * W + x]);
  const own = new Int32Array(p.w * p.h).fill(-1);
  for (let z = 0; z < W; z++)
    for (let x = 0; x < W; x++) {
      const h = H(x, z);
      if (!h) continue;
      for (let y = F + z - h; y <= F + z; y++) if (y >= 0 && y < p.h) own[y * p.w + x] = z;
    }
  layer(p, (q) => {
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < W; x++) {
        const z = own[y * p.w + x];
        if (z < 0) continue;
        const h = H(x, z),
          d = y - (F + z - h);
        // the right of the mass turns from the light
        const shade = x > 36 ? 1 : 0;
        let t: number;
        if (d === 0) {
          // a ledge's top: its front lip and lit left edge catch the light, its right edge and the foot of the bed
          // above it fall into shade
          if (H(x, z - 1) > h) t = 2;
          else if (H(x, z - 2) > h) t = 3;
          else if (H(x, z + 1) < h || H(x - 1, z) < h) t = 5;
          else if (H(x + 1, z) < h) t = 3;
          else t = x < 26 ? (hash2(x >> 1, z, 25) < 0.2 ? 4 : 5) : hash2(x >> 1, z, 25) < 0.15 ? 3 : 4;
        } else {
          const a = h - d + Math.floor(x / 6);
          const joint = (i: number) => hash2(i, Math.floor((h - d) / STEP), 31) < 0.06;
          const below = h - d - H(x, z + 1);
          if (joint(x)) t = 1;
          else if (d === 1 || joint(x + 1)) t = 3;
          else if (h - H(x, z + 1) > STEP + 2 && ((a % 4) + 4) % 4 === 0) t = 1;
          else t = d === 2 && below > 2 ? 3 : 2;
        }
        q.set(x, y, ROCK[Math.max(1, t - shade)]);
      }
  });
}

/** Earth and gravel trodden flat, its edge broken into the grass rather than cut. */
function apron(p: Pix, cx: number, cy: number, rx: number, ry: number, seed: number) {
  p.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
    const r = nx * nx + ny * ny,
      v = hash2(x, y, seed);
    if (r > 0.45 && v < (r - 0.45) * 1.6) return null;
    return v < 0.05 ? ROCK[3] : v < 0.14 ? EARTH[0] : v < 0.8 ? EARTH[1] : EARTH[2];
  });
}

/**
 * The veins as bands along the beds, in the mine's own canvas (x0, x1, y, thickness, where it swells): the main lode
 * across the cut face, swelling into the adit's posts from either side, then two across the benches above and one
 * through each shoulder. A thin vein keeps only the main lode.
 */
const BEDS = (F: number): [number, number, number, number, number][] => [
  [7, 17, F + 21, 3, 16],
  [31, 41, F + 22, 3, 31],
  [11, 37, F + 8, 2, 24],
  [15, 33, F + 1, 2, 22],
  [1, 13, F + 29, 2, 10],
  [35, 47, F + 30, 2, 38],
];

/**
 * A gold vein: an outcrop of bedded rock rising to a crest at the back, its front cut back into a face with a
 * timbered adit, gold glowing deep in the mouth, seams of ore through the beds, and spoil tipped out in front, where a
 * short rail runs out to a tipped cart. `worked` leaves the ground before the face clear for the mine works.
 */
export function goldMine(p: Pix, F: number, S: number, worked = false, vein: Vein = 'rich', stone = false) {
  const PT = stone ? DRESSED : vein === 'spent' ? DEAD : TIMBER;
  void S;
  const spent = vein === 'spent',
    thin = vein === 'thin';
  // the skirt: trodden ground out of the cut and round the foot, spoil and scree on it
  apron(p, 24, F + 41, 27, 7.5, 4);
  apron(p, 24, F + 36, 12, 6, 5);

  outcrop(p, F);

  // moss on a few ledges
  for (const [x, y] of [[5, F + 10], [41, F + 2], [22, F - 6], [12, F + 3]] as const)
    for (let i = 0; i < 3; i++) if (litRock(p, x + i, y)) p.set(x + i, y, MOSS[(i + x) & 1]);

  // the gold: bands of ore along the beds; a thin vein keeps its main lode, dull, and a spent one only the gouges
  // where they were cut out
  BEDS(F).forEach(([x0, x1, y, t, sw], i) => band(p, x0, x1, y, thin ? 1 : t, sw, spent || (thin && i > 1) ? 'gouge' : thin ? 'dim' : 'rich'));
  // pockets of ore about the face and the benches, catching the light
  if (!spent && !thin) for (const [x, y, big] of [[9, F + 16, true], [36, F + 16, true], [4, F + 25, false], [43, F + 26, false], [21, F - 3, true], [30, F + 4, false], [13, F + 11, false]] as const) ore(p, x, y, big);

  // the adit: dark, lit from deep inside by the gold heaped at its far end
  const mx = ADIT.x,
    my = F + ADIT.y,
    mw = ADIT.w,
    mh = ADIT.floor - ADIT.y + 1;
  for (let y = my; y < my + mh; y++)
    for (let x = mx; x < mx + mw; x++) {
      const t = (y - my) / mh;
      const dx = Math.abs(x + 0.5 - (mx + mw / 2)) / (mw / 2);
      const g = t - dx * 0.4 + (hash2(x, y, 11) - 0.5) * 0.12;
      const k = spent ? -1 : thin ? g - 0.16 : g;
      p.set(x, y, k > 0.86 ? ORE[1] : k > 0.72 ? ORE[0] : k > 0.56 ? 0x3a2410 : k > 0.4 ? 0x24170c : VOID);
    }
  // the gallery's props receding into the dark, and the rails running in
  layer(
    p,
    (q) => {
      q.rect(mx + 3, my + 4, 1, mh - 6, TIMBER[1]);
      q.rect(mx + mw - 4, my + 4, 1, mh - 6, TIMBER[1]);
      q.rect(mx + 3, my + 3, mw - 6, 1, TIMBER[1]);
    },
    false,
  );
  if (!spent) {
    // the gold at the far end, and the lamp over it: the one light on the mine
    for (const [x, y, c] of [[mx + 4, my + mh - 3, ORE[2]], [mx + 5, my + mh - 4, ORE[3]], [mx + 6, my + mh - 3, ORE[2]], [mx + 7, my + mh - 3, ORE[1]], [mx + 6, my + mh - 4, ORE[4]], [mx + 8, my + mh - 2, ORE[2]]] as const)
      if (!thin || x < mx + 6) p.set(x, y, c);
    p.rect(mx + 4, my + mh - 7, 4, 2, 0xe0a048);
    p.rect(mx + 5, my + mh - 7, 2, 1, 0xfff0b0);
  }
  // the portal: two squared posts under a heavy lintel, set into the face
  layer(p, (q) => {
    post(q, mx - 3, my - 1, 3, mh + 1, PT);
    post(q, mx + mw, my - 1, 3, mh + 1, PT);
  });
  if (spent) {
    // the lintel's dropped at its right end onto a cracked post, the mouth choked with fallen rock and props
    layer(p, (q) => {
      for (let i = 0; i < mw + 8; i++) {
        const y = my - 4 + Math.round((i / (mw + 7)) * 7);
        q.rect(mx - 4 + i, y, 1, 3, i % 4 === 0 ? PT[1] : PT[2]);
        q.set(mx - 4 + i, y, PT[3]);
      }
    });
    layer(p, (q) => {
      q.line(mx + 1, my + mh - 2, mx + mw - 2, my + 4, PT[2]);
      q.line(mx + 3, my + 3, mx + mw - 1, my + mh - 3, PT[1]);
    });
    rockHeap(p, [[mx + 3, my + mh - 3, 5, 4, 51], [mx + mw - 3, my + mh - 2, 5, 3.5, 52], [mx + 6, my + mh - 7, 4, 3, 56]], 0.2);
  } else {
    layer(p, (q) => post(q, mx - 5, my - 4, mw + 10, 4, PT));
    if (stone) p.rect(mx + mw / 2 - 1, my - 4, 2, 4, DRESSED[3]);
    else {
      logEnd(p, mx - 4, my - 3);
      logEnd(p, mx + mw + 2, my - 3);
    }
    // the posts' inner faces in shadow, so the frame has depth
    p.rect(mx, my, 1, mh, TIMBER[0]);
    p.rect(mx + mw - 1, my, 1, mh, TIMBER[0]);
    p.rect(mx, my, mw, 1, TIMBER[0]);
  }

  // scree along the foot of the outcrop
  for (const [x, y, w] of [[1, F + 40, 3], [5, F + 43, 2], [44, F + 41, 3], [40, F + 44, 2], [11, F + 44, 2], [36, F + 46, 2]] as const) scree(p, x, y, w);
  if (worked) return;

  // the spoil tipped down from the end of the rail, gold in it while the vein lasts
  rockHeap(p, [[41, F + 42, 6, 3.5, 53], [36, F + 44, 4, 2.5, 54], [45, F + 44, 3, 2, 55]], spent ? -0.05 : 0.05);
  if (!spent) for (const [x, y] of thin ? [[40, F + 41]] : [[40, F + 40], [43, F + 41], [37, F + 43], [42, F + 43], [39, F + 42]]) p.set(x, y, thin ? ORE[1] : ORE[3]);
  // the rail out of the mouth and along the floor of the cut to the tip, on sleepers
  layer(
    p,
    (q) => {
      for (const [x, y] of [[21, F + 32], [21, F + 34], [22, F + 36], [24, F + 38]]) q.rect(x, y, 7, 1, TIMBER[1]);
      q.line(22, F + 31, 22, F + 35, IRON[2]);
      q.line(22, F + 35, 25, F + 39, IRON[2]);
      q.line(26, F + 31, 26, F + 34, IRON[2]);
      q.line(26, F + 34, 30, F + 37, IRON[2]);
      q.line(25, F + 39, 28, F + 40, IRON[2]);
    },
    false,
  );
  // the cart at the rail's end, tipped forward, its load pouring over the lip onto the spoil
  layer(p, (q) => {
    q.poly([[27, F + 33], [36, F + 35], [35, F + 40], [28, F + 39]], (x, y) => (y <= F + 34 + (x - 27) / 4 ? TIMBER[3] : x > 33 ? IRON[0] : IRON[1]));
    q.line(28, F + 37, 35, F + 38, IRON[2]);
    if (!spent) {
      q.ellipse(thin ? 30 : 31.5, F + 33.5, thin ? 2.5 : 4.5, thin ? 1.2 : 2, (x, y, nx, ny) => (ny > 0.2 ? null : -nx - ny > 0.5 ? ORE[3] : nx > 0.4 ? ORE[1] : ORE[2]));
      for (const [x, y, c] of [[36, F + 35, ORE[2]], [37, F + 36, ORE[3]], [37, F + 37, ORE[1]], [38, F + 38, ORE[2]], [32, F + 32, ORE[4]]] as const)
        if (!thin || (c !== ORE[4] && y < F + 37)) q.set(x, y, thin ? ORE[1] : c);
    }
  });
  layer(p, (q) => {
    for (const [x, y] of [[29, F + 40], [34, F + 41]]) {
      q.ellipse(x, y, 1.6, 1.6, IRON[0]);
      q.set(x, y, IRON[2]);
    }
  });
  if (spent || thin) return;
  // the ore by the mouth already comes out in neat loads: bars stacked three and two, shadowed on the apron
  p.rect(5, F + 46, 13, 1, EARTH[0]);
  for (const [x, y] of [[6, 44], [11, 44], [8, 41]]) ingot(p, x, F + y);
}

/** One gold bar, 4×2, its top lit, inked on its own so a stack reads bar by bar. */
function ingot(p: Pix, x: number, y: number) {
  layer(p, (q) => {
    q.rect(x, y, 4, 1, ORE[3]);
    q.rect(x, y + 1, 4, 1, ORE[2]);
    q.set(x, y, ORE[4]);
    q.set(x + 3, y + 1, ORE[1]);
  });
}

/** The gold mine drawn for a vein in a given state (the `thin` and `spent` stages); a Bright Seam keeps its streak while thin. */
export function goldMineVein(vein: Vein, bright = false): Pix {
  const p = new Pix(48, 48 + 18);
  goldMine(p, 18, 48, false, vein);
  if (bright && vein !== 'spent') seamStreak(p);
  return p;
}

export const NEUTRAL_HERO: Partial<Record<BuildingKey, Hero>> = {
  goldmine: hero(3, 18, goldMine),
};

// ---------------------------------------------------------------------------
// The Winterfold's homage features (docs/MAP-HOMAGES.md §6): placeholders while the art is paused, drawn so
// their rule readouts (a stone's holder, a heap's cracks, a seam's streak) read at a glance.

const SNOW = [0x8e98a4, 0xb8c2cc, 0xdde4ea];
const FROST = [0xc8d8e6, 0xeef4fa];
// team placeholder ramp (swapped for the holder's colours at bake time)
const TK = [0xff00f0, 0xff00f1, 0xff00f2, 0xff00f3, 0xff00f4, 0xff00f5];

/** A Bright Seam: more beds of raw gold, bright, through the vein's upper ledges, on rock only. */
function seamStreak(p: Pix) {
  band(p, 14, 34, 11, 2, 24, 'bright');
  band(p, 6, 20, 26, 2, 13, 'bright');
  band(p, 30, 43, 27, 2, 36, 'bright');
}

/** A Watching Stone: a tall grey menhir, frost on its north face, in a ring of trampled snow; held, it wears its holder's colour. */
function watchStone(held: boolean) {
  return (p: Pix, F: number) => {
    p.ellipse(8, F + 12, 7, 3, (x, y) => (hash2(x, y, 9) < 0.3 ? SNOW[0] : SNOW[1]));
    layer(p, (q) => {
      q.poly([[4, F + 13], [3, F - 8], [6, F - 18], [9, F - 19], [12, F - 9], [12, F + 13]], (x, y) => {
        const v = (x - 4) / 8 + hash2(x, y, 5) * 0.2;
        return v < 0.35 ? ROCK[4] : v < 0.7 ? ROCK[3] : ROCK[2];
      });
      // frost on its north face (the top and the upper left)
      for (let y = F - 19; y < F - 6; y++)
        for (let x = 3; x < 13; x++) if (q.has(x, y) && (!q.has(x, y - 1) || !q.has(x - 1, y)) && hash2(x, y, 6) < 0.8) q.set(x, y, FROST[y < F - 14 ? 1 : 0]);
      if (!held) return;
      // the holder's sash round its middle, and a pennant at its head
      for (let y = F - 4; y < F; y++) for (let x = 3; x < 13; x++) if (q.has(x, y)) q.set(x, y, TK[y === F - 4 ? 5 : x < 7 ? 4 : 3]);
      q.rect(12, F - 17, 1, 9, ROCK[1]);
      for (let j = 0; j < 4; j++) q.rect(13, F - 17 + j, j === 3 ? 1 : 3 - (j >> 1), 1, TK[j === 0 ? 5 : 3]);
    });
  };
}

const AETHER = [0x5a3e7a, 0x8a6ab8, 0xc8b4f0, 0xeee4ff];

/**
 * A Relic Shrine: a stepped stone dais, four broken posts at its corners. While its relic rests there a black-iron
 * reliquary stands on it under a thin pale shaft (a relic's tell, hero/sites.ts); held, a pennant in the holder's colour.
 */
function shrine(full: boolean, held: boolean) {
  return (p: Pix, F: number) => {
    layer(p, (q) => q.ellipse(16, F + 20, 15, 8, (x, y) => (hash2(x, y, 81) < 0.25 ? EARTH[0] : hash2(x, y, 82) < 0.5 ? EARTH[1] : EARTH[2])), false);
    layer(p, (q) => {
      // the dais: two steps, lit along their top edges, a crack through the lower
      q.rect(3, F + 14, 26, 8, (x, y) => (y === F + 14 ? DRESSED[3] : x < 5 ? DRESSED[0] : hash2(x, y, 83) < 0.1 ? MOSS[1] : DRESSED[1]));
      q.rect(7, F + 9, 18, 6, (x, y) => (y === F + 9 ? DRESSED[3] : x < 9 ? DRESSED[1] : DRESSED[2]));
      // the four posts, the far two shorter (broken)
      for (const [x, y, h] of [[4, F + 15, 9], [26, F + 15, 7], [8, F + 9, 5], [22, F + 9, 6]] as const) q.rect(x, y - h, 2, h, (xx, yy) => (yy === y - h ? DRESSED[3] : xx === x ? DRESSED[1] : DRESSED[2]));
    });
    p.set(14, F + 17, INK);
    p.set(15, F + 18, INK);
    p.set(16, F + 20, INK);
    if (full) {
      // the shaft, thinning as it rises
      for (let y = 0; y < F + 2; y++) {
        const t = y / (F + 2);
        if (t > 0.3 || hash2(16, y, 84) < t * 3) p.set(16, y, t > 0.45 ? AETHER[3] : AETHER[2]);
        if (t > 0.6 || hash2(15, y, 85) < t) p.set(15, y, AETHER[2]);
      }
      layer(p, (q) => {
        // the reliquary: a peaked iron casket, brass corners
        q.rect(12, F + 1, 8, 9, (x, y) => (x === 12 ? 0x4e4c52 : y === F + 1 ? 0x5e5c62 : 0x2e2c32));
        q.rect(13, F - 1, 6, 2, 0x3e3c42);
        q.rect(15, F - 2, 2, 1, 0x3e3c42);
        for (const [x, y] of [[12, F + 1], [19, F + 1], [12, F + 9], [19, F + 9]]) q.set(x, y, 0x8a6e3a);
      });
      for (let y = F + 3; y <= F + 6; y++) for (let x = 15; x <= 16; x++) p.set(x, y, (x + y) % 2 ? AETHER[2] : AETHER[1]);
      p.set(15, F + 3, AETHER[3]);
    }
    if (held)
      layer(p, (q) => {
        q.rect(27, F - 6, 1, 14, TIMBER[1]);
        for (let j = 0; j < 4; j++) q.rect(28, F - 5 + j, j === 3 ? 1 : 4 - (j >> 1), 1, TK[j === 0 ? 5 : 3]);
      });
  };
}

const SPRING_WATER = [0x2a4a5a, 0x4a7a8a, 0x8ab8c0, 0xd0ecee];
/** The Still Pool's: aether, violet, darker and stiller. */
const POOL_WATER = [0x2a1e44, 0x48327a, 0x8a6ac8, 0xd8c8f4];

/** A Mending Spring: a round basin of worn stone brimming with pale water, a cracked spout, moss where it spills. */
const spring = (p: Pix, F: number) => basin(p, F, SPRING_WATER);

/** A basin of worn stone brimming with water of the given colours (pale for a spring, violet for a Still Pool). */
function basin(p: Pix, F: number, SPRING_WATER: number[]) {
  layer(p, (q) => q.ellipse(16, F + 18, 15, 9, (x, y) => (hash2(x, y, 91) < 0.3 ? MOSS[1] : hash2(x, y, 92) < 0.5 ? MOSS[0] : EARTH[1])), false);
  layer(p, (q) => {
    // the rim, lit along its back edge
    q.ellipse(16, F + 14, 13, 7, (x, y) => (y < F + 11 ? DRESSED[3] : y < F + 15 ? DRESSED[2] : DRESSED[1]));
    q.rect(4, F + 14, 25, 5, (x, y) => (x < 7 ? DRESSED[0] : hash2(x, y, 93) < 0.12 ? MOSS[1] : DRESSED[1]));
    q.ellipse(16, F + 19, 12, 3, DRESSED[0]);
    // the spout at the back: a squat stone post, a lip of bronze gone green
    q.rect(14, F - 2, 5, 12, (x, y) => (y === F - 2 ? DRESSED[3] : x === 14 ? DRESSED[1] : DRESSED[2]));
    q.rect(15, F + 3, 3, 2, 0x5a7a6a);
  });
  // the water, faintly lit from within, a thread falling from the spout
  layer(p, (q) => q.ellipse(16, F + 14, 10, 5, (x, y) => (hash2(x, y, 94) < 0.15 ? SPRING_WATER[2] : y < F + 13 ? SPRING_WATER[1] : SPRING_WATER[0])), false);
  for (let y = F + 5; y < F + 12; y++) p.set(16, y, y % 2 ? SPRING_WATER[3] : SPRING_WATER[2]);
  p.set(13, F + 12, SPRING_WATER[3]);
  p.set(20, F + 15, SPRING_WATER[3]);
  // moss and a wet stain where it spills over the front
  for (let x = 9; x < 23; x++) if (hash2(x, 5, 95) < 0.5) p.set(x, F + 19 + (x % 2), MOSS[1]);
}

const MUD = [0x3a2a1a, 0x4a3622, 0x5a442c, 0x6c5638];

/** A Boar Wallow: a churned pit of wet mud in trampled earth, a puddle at its low end, hoof-scuffs round the rim, a
 * few rooted-up tufts thrown aside. Flat: the boars stand about it. */
function wallow(p: Pix, F: number) {
  layer(p, (q) => q.ellipse(16, F + 15, 15, 9, (x, y) => (hash2(x, y, 101) < 0.35 ? EARTH[1] : hash2(x, y, 102) < 0.5 ? EARTH[2] : EARTH[0])), false);
  layer(p, (q) => q.ellipse(16, F + 15, 12, 7, (x, y) => (y < F + 11 ? MUD[3] : hash2(x, y, 103) < 0.25 ? MUD[2] : y > F + 18 ? MUD[0] : MUD[1])), false);
  // the puddle, a dull sheen of sky in it, and wet streaks where the boars rolled
  layer(p, (q) => q.ellipse(19, F + 17, 5, 2.4, (x, y) => (hash2(x, y, 104) < 0.25 ? 0x8a8a78 : y < F + 17 ? 0x5a5a4a : 0x46463a)), false);
  for (let k = 0; k < 6; k++) {
    const x = 7 + Math.round(hash2(k, 5, 106) * 14),
      y = F + 11 + Math.round(hash2(k, 6, 106) * 6);
    for (let j = 0; j < 3; j++) p.set(x + j, y, j === 1 ? 0x7a6a50 : MUD[3]);
  }
  // hoof-scuffs and rooted-up tufts round the rim
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    const x = Math.round(16 + Math.cos(a) * (12 + hash2(k, 1, 105) * 2)),
      y = Math.round(F + 15 + Math.sin(a) * (7 + hash2(k, 2, 105) * 1.5));
    p.set(x, y, hash2(k, 3, 105) < 0.4 ? MOSS[1] : MUD[0]);
    if (hash2(k, 4, 105) < 0.3) p.set(x + 1, y - 1, MOSS[0]);
  }
}

/** Snow lying on whatever of `p` is open to the sky: the topmost pixel of each column's runs, and one under it. */
function snowed(p: Pix, k: number) {
  for (let x = 0; x < p.w; x++)
    for (let y = 1; y < p.h; y++) {
      const v = p.get(x, y);
      const up = p.get(x, y - 1);
      if (!v || (v & 0xffffff) === INK || (up && (up & 0xffffff) !== INK)) continue;
      if (hash2(x, y, k) < 0.75) p.set(x, y, SNOW[2]);
      if (hash2(x, y, k + 1) < 0.4 && p.get(x, y + 1) && (p.get(x, y + 1) & 0xffffff) !== INK) p.set(x, y + 1, SNOW[1]);
    }
}

/** A trebuchet of the last war, broken where it fell: the frame's beams askew, the arm snapped and pointing up out of
 * it, a wheel on its side and the counterweight box burst. `bare`: picked over, the arm and box carted off. */
function trebuchetWreck(bare: boolean) {
  return (p: Pix, F: number) => {
    layer(p, (q) => q.ellipse(16, F + 17, 14, 6, (x, y) => (hash2(x, y, 111) < 0.3 ? EARTH[0] : EARTH[1])), false);
    layer(p, (q) => {
      // the frame: two long beams crossed where they fell, a third short one
      for (let d = 0; d < 2; d++) {
        q.line(3, F + 19 + d, 27, F + 11 + d, d ? TIMBER[1] : TIMBER[3]);
        q.line(6, F + 11 + d, 26, F + 20 + d, d ? TIMBER[0] : TIMBER[2]);
      }
      q.line(10, F + 21, 17, F + 22, TIMBER[2]);
      // a wheel on its side: an iron-shod rim, spokes, the hub
      q.ellipse(7, F + 19, 4, 2.4, (x, y, nx, ny) => (nx * nx + ny * ny > 0.5 ? IRON[1] : TIMBER[1]));
      q.set(7, F + 19, IRON[2]);
      if (bare) return;
      // the snapped arm standing up out of the wreck, splintered at its end
      for (let d = 0; d < 2; d++) q.line(15 + d, F + 16, 22 + d, F - 4, d ? TIMBER[1] : TIMBER[3]);
      q.set(22, F - 5, TIMBER[3]);
      q.set(24, F - 5, TIMBER[2]);
      q.set(23, F - 6, TIMBER[3]);
      // the counterweight box, burst, its stones spilled
      q.rect(19, F + 15, 7, 5, (x, y) => (y === F + 15 ? TIMBER[3] : x === 19 ? TIMBER[1] : TIMBER[2]));
      q.rect(20, F + 16, 5, 3, (x, y) => (hash2(x, y, 112) < 0.5 ? ROCK[2] : ROCK[3]));
      for (const [x, y] of [[27, F + 21], [25, F + 22], [28, F + 19]]) q.set(x, y, ROCK[3]);
    });
    snowed(p, 113);
  };
}

const BRONZE = [0x2a3a30, 0x3e5646, 0x587a62, 0x7aa080];

/** A golem of the last war, toppled on its back: the great stone barrel of its body banded in bronze gone green, its
 * rune slot dark, an arm flung out, the head rolled off beside it. `bare`: picked over, only the body left. */
function golemWreck(bare: boolean) {
  return (p: Pix, F: number) => {
    layer(p, (q) => q.ellipse(16, F + 17, 14, 6, (x, y) => (hash2(x, y, 121) < 0.3 ? EARTH[0] : EARTH[1])), false);
    // its legs, two stone pillars with bronze feet, stuck out to the right, one bent under
    layer(p, (q) => {
      q.rect(22, F + 10, 8, 4, (x, y) => (x >= 28 ? BRONZE[2] : y === F + 10 ? DRESSED[3] : DRESSED[1]));
      q.rect(21, F + 16, 6, 4, (x, y) => (x >= 25 ? BRONZE[1] : y === F + 16 ? DRESSED[2] : DRESSED[0]));
    });
    layer(p, (q) => {
      if (!bare) {
        // an arm flung up over its head, the stone fist on the ground beyond
        q.rect(5, F + 5, 4, 8, (x, y) => (x === 5 ? DRESSED[1] : y === F + 5 ? DRESSED[3] : DRESSED[2]));
        q.ellipse(7, F + 4, 3, 2.5, (x, y, nx, ny) => (ny < 0 ? DRESSED[3] : DRESSED[1]));
      }
      // the body, a great barrel of dressed stone on its back: two bronze bands, the rune slot gone dark
      q.ellipse(15, F + 14, 9, 6.5, (x, y, nx, ny) => (ny < -0.4 ? DRESSED[3] : ny > 0.5 ? DRESSED[0] : nx < -0.6 ? DRESSED[1] : DRESSED[2]));
      for (const bx of [11, 19]) for (let y = F + 8; y <= F + 20; y++) if (q.get(bx, y)) q.set(bx, y, y < F + 11 ? BRONZE[3] : BRONZE[1]), q.set(bx + 1, y, BRONZE[2]);
      q.rect(14, F + 12, 3, 3, VOID);
      q.set(15, F + 13, 0x3a2e4a);
    });
    if (!bare)
      layer(p, (q) => {
        // the head, knocked askew at the shoulders: a squat helm, its eye slit dark where its light was
        q.ellipse(5, F + 16, 4, 3.5, (x, y, nx, ny) => (ny < -0.3 ? DRESSED[3] : nx > 0.4 ? DRESSED[1] : DRESSED[2]));
        q.rect(3, F + 16, 4, 1, VOID);
        q.set(5, F + 13, BRONZE[3]);
      });
    snowed(p, 123);
  };
}

const TAR = [0x0c0a0c, 0x161218, 0x241e2a, 0x3a3046];

/** A Black Seep: a pool of tar welling up in the shallows, glossy black with a cold violet sheen where the ley is in
 * it, a crust of dried pitch round its rim and a few slow bubbles. Flat: a ley well stands over it. */
function seep(p: Pix, F: number) {
  layer(p, (q) => q.ellipse(16, F + 15, 14, 8.5, (x, y) => (hash2(x, y, 131) < 0.4 ? EARTH[0] : MUD[0])), false);
  layer(p, (q) => q.ellipse(16, F + 15, 11.5, 6.5, (x, y, nx, ny) => (nx * nx + ny * ny > 0.75 ? TAR[1] : ny < -0.35 ? TAR[2] : TAR[0])), false);
  // the sheen: a broken arc of lit violet across the top, and a smear lower down
  for (let x = 9; x < 22; x++) if (hash2(x, 3, 132) < 0.7) p.set(x, F + 11 + (x > 15 ? 1 : 0), x % 3 ? TAR[3] : 0x5a4a78);
  for (let x = 14; x < 19; x++) p.set(x, F + 17, TAR[2]);
  // bubbles, each a dark ring with a lit point
  for (const [x, y] of [[11, F + 15], [20, F + 14], [17, F + 18]]) {
    p.set(x, y, 0x5a4a78);
    p.set(x + 1, y, TAR[2]);
    p.set(x, y + 1, TAR[2]);
  }
  // crusted pitch round the rim
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const x = Math.round(16 + Math.cos(a) * 12.5),
      y = Math.round(F + 15 + Math.sin(a) * 7.2);
    if (hash2(k, 1, 133) < 0.7) p.set(x, y, hash2(k, 2, 133) < 0.5 ? 0x2a2018 : 0x3a2e22);
  }
}

/** A Fold Door: an old arch of dressed stone on a worn step, and inside it, where the far side should show, a dark blur
 * folded on itself with a cold violet glint. Its twin across the vale is the same arch. */
function foldDoor(p: Pix, F: number) {
  const FOLD = [0x16121e, 0x221a32, 0x34284e, 0x5a4a8a];
  layer(p, (q) => q.rect(2, F + 19, 28, 7, (x, y) => (y === F + 19 ? ROCK[3] : (x + ((y - F) >> 1) * 3) % 7 === 0 ? ROCK[0] : ROCK[1])));
  // the blur in the opening: darkest at its rim, a lighter fold at its heart, a few streaks turning round it
  layer(p, (q) => q.ellipse(16, F + 5, 6.5, 14, (x, y, nx, ny) => { const r = nx * nx + ny * ny; return r > 0.65 ? FOLD[0] : r > 0.25 ? FOLD[1] : FOLD[2]; }), false);
  for (const [x, y] of [[13, F - 4], [14, F - 3], [18, F + 2], [19, F + 3], [12, F + 9], [13, F + 10], [17, F + 13], [16, F + 6]]) p.set(x, y, FOLD[3]);
  layer(p, (q) => {
    // two pillars of dressed stone, coursed, lit on the west face
    for (const x0 of [4, 23])
      q.rect(x0, F - 4, 5, 24, (x, y) => ((y - F) % 5 === 0 ? ROCK[0] : x === x0 ? ROCK[3] : x === x0 + 4 ? ROCK[1] : ROCK[2]));
    // the round head: a ring of voussoirs, and its keystone standing proud
    for (let y = F - 17; y <= F - 4; y++)
      for (let x = 4; x <= 28; x++) {
        const d = Math.hypot(x - 16, y - (F - 4));
        if (d > 12 || d < 6.5) continue;
        const joint = Math.round((Math.atan2(F - 4 - y, x - 16) / Math.PI) * 9) !== Math.round((Math.atan2(F - 4 - y + 0.5, x - 16 + 0.5) / Math.PI) * 9);
        q.set(x, y, joint ? ROCK[0] : y < F - 11 ? ROCK[3] : ROCK[2]);
      }
    q.rect(15, F - 18, 3, 5, (x, y) => (y === F - 18 ? ROCK[3] : ROCK[2]));
  });
  // moss in the joints low down, and creeping up the shaded pillar
  for (let k = 0; k < 14; k++) {
    const x = k < 7 ? 4 + Math.floor(hash2(k, 1, 141) * 5) : 23 + Math.floor(hash2(k, 2, 141) * 5);
    const y = F + 19 - Math.floor(hash2(k, 3, 141) * (k < 7 ? 6 : 12));
    if (hash2(k, 4, 141) < 0.75) p.set(x, y, MOSS[hash2(k, 5, 141) < 0.5 ? 0 : 1]);
  }
}

/** A Hireling Post: a short palisade of sharpened stakes lashed to a rail, a round shield hung on it, quartered red and
 * ochre, and a bench before it with a jug on it, where the brood waits to be hired. */
function hirelingPost(p: Pix, F: number) {
  layer(p, (q) => q.ellipse(16, F + 20, 14, 7, (x, y) => (hash2(x, y, 161) < 0.35 ? EARTH[0] : EARTH[1])), false);
  layer(p, (q) => {
    for (let x = 3; x <= 27; x += 3) {
      const h = 14 + Math.floor(hash2(x, 1, 162) * 4);
      q.rect(x, F + 17 - h, 3, h, (xx) => (xx === x ? TIMBER[0] : xx === x + 2 ? TIMBER[3] : TIMBER[1]));
      q.set(x + 1, F + 16 - h, TIMBER[1]);
    }
    q.rect(3, F + 8, 27, 1, TIMBER[3]);
  });
  layer(p, (q) =>
    q.ellipse(16, F + 6, 5, 5, (x, y, nx, ny) => {
      const r = nx * nx + ny * ny;
      return r > 0.7 ? IRON[1] : r < 0.12 ? IRON[2] : x < 16 !== y < F + 6 ? 0x7a2a1e : 0xa88a4a;
    }),
  );
  layer(p, (q) => {
    q.rect(7, F + 20, 18, 2, (x, y) => (y === F + 20 ? TIMBER[0] : TIMBER[2]));
    q.rect(8, F + 22, 1, 3, TIMBER[3]);
    q.rect(23, F + 22, 1, 3, TIMBER[3]);
    q.rect(18, F + 17, 3, 3, (x, y) => (y === F + 17 ? 0x8a7a5a : 0x5a4a34));
  });
}

/** The boulders heaped across a Rockfall's slot. */
const HEAP: Boulder[] = [
  [16, 30, 12, 10, 71],
  [44, 28, 13, 11, 72],
  [30, 18, 12, 10, 73],
  [10, 50, 9, 8, 74],
  [52, 50, 10, 8, 75],
  [31, 46, 15, 12, 76],
];

/** A Rockfall: boulders snowed over, cracked wider the more it is beaten (`cracks` 0 to 2). */
function rockfall(cracks: number) {
  return (p: Pix, F: number) => {
    rockHeap(p, HEAP.map(([x, y, rx, ry, seed]) => [x, F + y - 10, rx, ry, seed] as Boulder));
    // snow on the tops of the stones
    const tops: [number, number][] = [];
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (litRock(p, x, y) && !isRock(p, x, y - 1)) tops.push([x, y]);
    for (const [x, y] of tops) for (let d = 0; d < 2; d++) if (isRock(p, x, y + d)) p.set(x, y + d, SNOW[2 - d]);
    // the cracks: one line at a third down, three and wider at two thirds
    const lines: [number, number, number, number][] = [[8, F + 18, 56, F + 34], [20, F + 4, 36, F + 50], [44, F + 10, 30, F + 44]];
    for (let c = 0; c < (cracks === 0 ? 0 : cracks === 1 ? 1 : 3); c++) {
      const [x0, y0, x1, y1] = lines[c];
      for (let k = 0; k <= 48; k++) {
        const x = Math.round(x0 + ((x1 - x0) * k) / 48 + (hash2(k >> 2, c, 3) - 0.5) * 3),
          y = Math.round(y0 + ((y1 - y0) * k) / 48);
        for (let w = 0; w <= cracks; w++) if (isRock(p, x + w, y)) p.set(x + w, y, w < cracks ? INK : ROCK[0]);
      }
    }
  };
}

/** A map feature's look by its state (render/Looks.ts `linksOf`): a held stone, a heap's cracks, a Bright Seam. */
export function featureHero(k: BuildingKey, links: number): Hero | null {
  if (k === 'watchstone') return hero(1, 22, watchStone(links > 0));
  if (k === 'rocks') return hero(4, 10, rockfall(links));
  // (a shrine's links: 1 + its holder, or 0, plus 16 while its relic is on it)
  if (k === 'shrine') return hero(2, 22, shrine(links >= 16, (links & 15) > 0));
  if (k === 'spring') return hero(2, 8, spring);
  if (k === 'pool') return hero(2, 8, (p, F) => basin(p, F, POOL_WATER));
  if (k === 'wallow') return hero(2, 2, wallow);
  if (k === 'leystone' && links) return hero(2, 2, seep);
  if (k === 'door') return hero(2, 20, foldDoor);
  if (k === 'post') return hero(2, 4, hirelingPost);
  // (a wreck's links: 1 a golem, else a trebuchet; plus 2 once picked over)
  if (k === 'wreck') return hero(2, 10, links & 1 ? golemWreck((links & 2) > 0) : trebuchetWreck((links & 2) > 0));
  if (k === 'goldmine' && links)
    return hero(3, 18, (p, F, S) => {
      goldMine(p, F, S);
      seamStreak(p);
    });
  return null;
}
