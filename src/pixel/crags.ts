/**
 * Mountain crags as stamps, packed north→south over a massif the way trees pack into a wood: a
 * mountain range reads as a mass of distinct, faceted peaks (lit north-west faces, shadowed
 * south-east faces, a bright ridge line, snow on the high ones) instead of a shaded height-field
 * smear, which never read as rock at 1–2×.
 *
 * Each stamp is 56×48 with its anchor (28, 45) at the foot of the peak; one stands per 2×2 tiles. No black outline: the
 * shadowed face's darkest step is the edge, so crags sit in the land (docs/ART-DIRECTION.md).
 */
import { Pix, hash2, vnoise } from './Pix';
import { SHADOW } from './trees';
import { HIGH } from './terrainPalette';
import type { Stamp } from './trees';

const W = 56,
  H = 48,
  AX = 28,
  AY = 45;

/**
 * One peak: a pointed apex at (cx + lean, top), widening to about `half` at the foot. The flanks are
 * broken by ledges and jagged by low-frequency noise (a smooth power curve read as a row of rounded
 * cones). Facets by the side of the ridge line: lit left, shadowed right; ravines are noise-driven
 * streaks, not a ruled hatch.
 */
function peak(p: Pix, cx: number, top: number, foot: number, half: number, lean: number, seed: number, snowy: boolean) {
  const M = HIGH.mountain;
  const S = HIGH.snow;
  for (let y = top; y <= foot; y++) {
    const t = (y - top) / Math.max(1, foot - top);
    // straight flanks with a ledge or two where the slope steps out
    const ledge = Math.floor(vnoise(t * 3.2, seed * 0.37, seed + 5) * 2.2) * 0.12;
    const w = half * Math.min(1, 0.16 + t * 0.95 + ledge * t) + 0.5;
    const ridge = cx + lean * (1 - t);
    const jagL = (vnoise(y * 0.3, seed, seed + 1) - 0.5) * 6 * Math.min(1, t * 2),
      jagR = (vnoise(y * 0.3, seed + 7, seed + 2) - 0.5) * 5 * Math.min(1, t * 2);
    const x0 = Math.round(ridge - w + jagL),
      x1 = Math.round(ridge + w * 0.9 + jagR);
    for (let x = x0; x <= x1; x++) {
      const u = x - ridge; // < 0: the lit face
      let k: number;
      if (u < -0.5) k = u > -2.5 ? 5 : u > -w * 0.55 ? 4 : 3;
      else k = u < 1.5 ? 2 : u < w * 0.5 ? 1 : 0.6;
      // ambient shade near the foot, broken strata on the faces
      if (t > 0.78 + vnoise(x * 0.3, 3, seed + 4) * 0.2) k -= 1; // (a ragged line: an even one ruled the massif in bands)
      if (hash2(x >> 1, y, seed + 3) < 0.06) k -= 1.5;
      // ravines: streaks that wander down the faces, deeper on the shadowed side
      const rv = vnoise(x * 0.42 + y * 0.12, y * 0.06, seed + 13);
      if (t > 0.2 && rv < (u > 0 ? 0.24 : 0.14)) k -= 2;
      let c = M[Math.max(0, Math.min(M.length - 1, Math.round(k)))];
      // snow: a jagged cap on the point that runs down the lit face in streaks
      if (snowy) {
        const n = vnoise(x * 0.9, y * 0.35, seed + 9);
        const cap = t < 0.2 + (n - 0.5) * 0.22;
        const streak = u < -1 && t < 0.6 && rv > 0.5 && n > 0.55;
        if (cap || streak) c = u < -0.5 ? S[t < 0.12 ? 2 : 1] : S[0];
      }
      p.set(x, y, c);
    }
  }
}

let cache: { crags: Stamp[]; snowy: Stamp[] } | null = null;

/** Bare crags (twelve shapes) and snow-capped ones (eight), for the low and high parts of a massif. */
export function cragStamps(): { crags: Stamp[]; snowy: Stamp[] } {
  if (cache) return cache;
  const make = (seed: number, snowy: boolean) => {
    const p = new Pix(W, H);
    const r = (k: number) => hash2(seed, k, 31);
    // a shoulder peak behind and beside the main one, then the main peak over it
    const side = r(1) < 0.5 ? -1 : 1;
    // sizes vary widely, and some crags are a lone peak, some a pair, some a low broad hump
    const lone = r(10) < 0.3,
      low = r(11) < 0.25;
    if (!lone) peak(p, AX + side * (10 + r(2) * 8), 12 + Math.floor(r(3) * 12), AY - 1, 9 + r(4) * 8, side * (2 + r(12) * 4), seed + 7, snowy && r(5) < 0.6);
    peak(p, AX + (r(6) - 0.5) * 8, (low ? 16 : 1) + Math.floor(r(7) * 14), AY, (low ? 22 : 13) + r(8) * 10, (r(9) - 0.5) * 16, seed, snowy && !low);
    castOnGround(p, AY, 16);
    return { pix: p, ax: AX, ay: AY };
  };
  cache = { crags: [1, 2, 3, 4, 8, 9, 11, 12, 15, 16, 17, 18].map((s) => make(s, false)), snowy: [5, 6, 7, 10, 13, 14, 19, 20].map((s) => make(s, true)) };
  return cache;
}

/** The peak's shadow on the ground to its lower right (SHADOW darkens what lies under it): rows just above the foot, reaching `len` px east. */
function castOnGround(p: Pix, foot: number, len: number) {
  for (let y = foot - 4; y <= Math.min(p.h - 1, foot + 1); y++) {
    let east = -1;
    for (let x = p.w - 1; x >= 0 && east < 0; x--) if (p.has(x, y)) east = x;
    if (east < 0) continue;
    const reach = Math.round(len * (1 - Math.abs(y - (foot - 1)) / 4));
    for (let x = east + 1; x <= Math.min(p.w - 1, east + reach); x++) if ((x - east) < reach * 0.7 || (x + y) % 2 === 0) p.set(x, y, SHADOW);
  }
}

let massifCache: Stamp[] | null = null;

/**
 * Great massifs for the heart of a range (96×84, anchor at the foot of the main peak): a tall
 * snow-crowned peak with two or three lower shoulders stepping down either side along a ridge,
 * so a range rises from small crags at its edge to big peaks inside instead of one size on a grid.
 */
export function massifStamps(): Stamp[] {
  if (massifCache) return massifCache;
  const MW = 96,
    MH = 84,
    MX = 48,
    MY = 81;
  massifCache = [3, 7, 11, 23].map((seed) => {
    const p = new Pix(MW, MH);
    const r = (k: number) => hash2(seed, k, 37);
    const lean = (r(1) - 0.5) * 14;
    // shoulders behind, then the main peak over them
    for (let i = 0; i < 3; i++) {
      const side = i === 1 ? -1 : 1;
      const off = side * (16 + r(10 + i) * 14) + (i === 2 ? side * 14 : 0);
      peak(p, MX + off, 22 + Math.floor(r(20 + i) * 18), MY - 2 + i, 14 + r(30 + i) * 8, side * (3 + r(40 + i) * 5), seed * 5 + i, r(50 + i) < 0.5);
    }
    peak(p, MX + (r(2) - 0.5) * 6, 1 + Math.floor(r(3) * 5), MY, 24 + r(4) * 6, lean, seed, true);
    castOnGround(p, MY, 26);
    return { pix: p, ax: MX, ay: MY };
  });
  return massifCache;
}
