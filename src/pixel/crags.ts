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
import { HIGH } from './terrainPalette';
import type { Stamp } from './trees';

const W = 56,
  H = 48,
  AX = 28,
  AY = 45;

/**
 * One peak: apex at (cx + lean, top), widening to `half` at the foot; the silhouette is jagged by a
 * little noise. Facets by the side of the ridge line from apex to foot: lit left, shadowed right.
 */
function peak(p: Pix, cx: number, top: number, foot: number, half: number, lean: number, seed: number, snowy: boolean) {
  const M = HIGH.mountain;
  const S = HIGH.snow;
  for (let y = top; y <= foot; y++) {
    const t = (y - top) / Math.max(1, foot - top);
    // blunt, massive shoulders rather than a spike
    const w = half * Math.pow(t, 0.55) + 1;
    // the ridge line runs from the apex down toward the foot, drifting with `lean`
    const ridge = cx + lean * (1 - t);
    const jag = (vnoise(y * 0.7, seed, seed) - 0.5) * 2.4 * t;
    const x0 = Math.round(ridge - w + jag),
      x1 = Math.round(ridge + w * 0.9 + jag * 0.5);
    for (let x = x0; x <= x1; x++) {
      const u = x - ridge; // < 0: the lit face
      let k: number;
      if (u < -0.5) k = u > -2 ? 5 : t < 0.45 ? 4 : 3;
      else k = u < 2 ? 2 : t < 0.6 ? 1 : 1;
      // ambient shade near the foot, strata breaking the faces
      if (t > 0.85) k = Math.max(0, k - 1);
      if (hash2(x >> 1, y, seed + 3) < 0.07) k = Math.max(0, k - 2);
      // a few gullies down the shadowed face
      if (u > 1 && (x + y * 0.5 + seed) % 7 < 1 && t > 0.3) k = 0;
      let c = M[Math.max(0, Math.min(M.length - 1, k))];
      // snow: a jagged cap that runs down the lit face in streaks (a round cap read as a mushroom)
      if (snowy) {
        const n = vnoise(x * 0.9, y * 0.35, seed + 9);
        const cap = t < 0.22 + (n - 0.5) * 0.2;
        const streak = u < -1 && t < 0.6 && ((x * 3 + seed) % 5 < 2 ? n > 0.45 : n > 0.75);
        if (cap || streak) c = u < -0.5 ? S[t < 0.15 ? 2 : 1] : S[0];
      }
      p.set(x, y, c);
    }
  }
}

let cache: { crags: Stamp[]; snowy: Stamp[] } | null = null;

/** Bare crags (four shapes) and snow-capped ones (three), for the low and high parts of a massif. */
export function cragStamps(): { crags: Stamp[]; snowy: Stamp[] } {
  if (cache) return cache;
  const make = (seed: number, snowy: boolean) => {
    const p = new Pix(W, H);
    const r = (k: number) => hash2(seed, k, 31);
    // a shoulder peak behind and beside the main one, then the main peak over it
    const side = r(1) < 0.5 ? -1 : 1;
    peak(p, AX + side * (12 + r(2) * 5), 12 + Math.floor(r(3) * 8), AY - 1, 12 + r(4) * 4, side * 3, seed + 7, snowy && r(5) < 0.6);
    peak(p, AX + (r(6) - 0.5) * 6, 2 + Math.floor(r(7) * 12), AY, 17 + r(8) * 8, (r(9) - 0.5) * 12, seed, snowy);
    return { pix: p, ax: AX, ay: AY };
  };
  cache = { crags: [1, 2, 3, 4, 8, 9].map((s) => make(s, false)), snowy: [5, 6, 7, 10].map((s) => make(s, true)) };
  return cache;
}
