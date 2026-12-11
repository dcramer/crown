/**
 * A standing fire's loop (fx/Hearths.ts): a brazier's or beacon's flame, 12×20 art px, eight frames that tile in time.
 * Heat is a tapering body broken up by noise that climbs a frame at a time and wraps, so the loop never jumps;
 * posterized into the flame ramp, the red rim doing the outline's work, and blobs that break off the tips rising
 * as tongues do.
 */
import { Pix } from './Pix';

export const HEARTH_W = 12,
  HEARTH_H = 20,
  HEARTH_N = 8;
/** Rim to heart: blood-red, red, orange, yellow, pale core (the burning-building flame's ramp). */
const RAMP = [0x7a2424, 0xc04a2a, 0xe08a3a, 0xe8c560, 0xfff0b0];
/** The noise's period up the flame: one loop climbs it once. */
const P = 20;

const hash = (x: number, y: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const ease = (t: number) => t * t * (3 - 2 * t);
/** Value noise of cell size `c`, periodic in y over P. */
function noise(x: number, y: number, c: number, seed: number) {
  const gx = Math.floor(x / c),
    gy = Math.floor(y / c),
    fx = ease(x / c - gx),
    fy = ease(y / c - gy);
  const py = P / c;
  const at = (i: number, j: number) => hash(i + seed * 17, (((j % py) + py) % py) + seed * 31);
  const a = at(gx, gy),
    b = at(gx + 1, gy),
    c0 = at(gx, gy + 1),
    d = at(gx + 1, gy + 1);
  return (a + (b - a) * fx) * (1 - fy) + (c0 + (d - c0) * fx) * fy;
}

/**
 * The strip, frames left to right, each standing on its bottom row, at `d` texels an art pixel (the noise is
 * continuous, so a finer strip is the same flame with a smoother edge and finer tongues: at 1× beside the 4× buildings
 * it burned in 6 px blocks).
 */
export function hearthStrip(d = 1): Pix {
  const W = HEARTH_W * d,
    H = HEARTH_H * d;
  const p = new Pix(W * HEARTH_N, H);
  for (let f = 0; f < HEARTH_N; f++) {
    const sh = (f * P) / HEARTH_N;
    for (let y = 0; y < H; y++) {
      const up = (H - 1 - y + 0.5) / d - 0.5,
        t = up / HEARTH_H;
      for (let x = 0; x < W; x++) {
        const xa = (x + 0.5) / d - 0.5;
        // the tongues lean and sway as they climb
        const sway = Math.sin(((up - sh) * 4 * Math.PI) / P) * t * 1.6;
        const u = (xa + 0.5 - HEARTH_W / 2 - sway) / (HEARTH_W / 2);
        const n = noise(xa, up - sh, 5, 1) * 0.65 + noise(xa, up - sh * 2, 2.5, 2) * 0.35;
        const body = (1 - Math.abs(u) ** 1.6) * (1 - Math.max(0, t) ** 0.9);
        // (thinned toward the top row, so a loose blob never meets the frame's edge and is cut flat)
        const heat = body * 1.3 + (n - 0.5) * 1.15 - 0.02 - Math.max(0, t) ** 4 * 0.4;
        const k = heat > 1.02 ? 4 : heat > 0.8 ? 3 : heat > 0.56 ? 2 : heat > 0.38 ? 1 : heat > 0.25 ? 0 : -1;
        if (k >= 0) p.set(f * W + x, y, RAMP[k]);
      }
    }
  }
  return p;
}
