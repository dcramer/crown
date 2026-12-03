/**
 * A Company camp striking (Companies.ts `pack`: render/Looks.ts shows it from the building's `packAt`): its canvas
 * comes down a stage at a time over the finished art. First the roofs sag between poles left standing at their full
 * height, then the canvas slumps to a heap round the bare poles, then the poles are down and bundled beside folded
 * bales in the owner's hem, ready for the wagon. Drawn on the raw art, before the team swap.
 */
import { Pix } from '../Pix';
import { tint } from '../mw';
import { TEAM_KEY as TK } from '../palette';
import { CANVAS, OCHRE } from '../companiesPalette';

const INK = 0x221a14;
const POLE = [0x2a2018, 0x40322a, 0x58463a, 0x705a48, 0x86705a];
const CUT = 0x9a8462;
const STRING = 0x9e9478;

/** The stages, in order: how far the canvas has come down at each, and how much the art dims as it does. */
export const STRIKES = ['strike1', 'strike2', 'strike3'] as const;
export type Strike = (typeof STRIKES)[number];
export const isStrike = (s: string): s is Strike => (STRIKES as readonly string[]).includes(s);
const SAG = [0.62, 0.34, 0.12];

function layer(p: Pix, fn: (q: Pix) => void) {
  const q = new Pix(p.w, p.h);
  fn(q);
  q.outline(INK);
  p.blit(q, 0, 0);
}

/** A folded bale of canvas, (x, foot) its bottom-left: lit on top, roped, the owner's hem along its foot. */
function bale(p: Pix, x: number, foot: number, w: number) {
  layer(p, (q) => {
    q.rect(x, foot - 4, w, 4, CANVAS[3]);
    q.rect(x + 1, foot - 5, w - 2, 1, CANVAS[4]);
    q.rect(x, foot - 4, 1, 3, CANVAS[4]);
    q.rect(x + w - 1, foot - 4, 1, 4, CANVAS[1]);
    q.rect(x + 2, foot - 5, 1, 5, POLE[1]);
    for (let i = 0; i < w; i++) q.set(x + i, foot - 1, (i >> 1) & 1 ? OCHRE[3] : TK[3]);
  });
}

/** Poles down and bundled, lying from (x, y) along `len`, roped at both ends. */
function poleBundle(p: Pix, x: number, y: number, len: number) {
  layer(p, (q) => {
    for (let k = 0; k < 3; k++) q.rect(x, y + k, len, 1, POLE[k === 0 ? 4 : k === 1 ? 3 : 2]);
    for (const dx of [2, len - 3]) q.rect(x + dx, y, 1, 3, POLE[0]);
    q.rect(x, y, 1, 3, CUT);
  });
}

/** A pole left standing from `foot` up to `top`, lit on its left, its peg rope cut loose. */
function pole(p: Pix, x: number, top: number, foot: number) {
  layer(p, (q) => {
    q.rect(x, top, 2, foot - top, POLE[2]);
    q.rect(x, top, 1, foot - top, POLE[4]);
    q.set(x, top - 1, CUT);
  });
}

/**
 * The art squashed down toward `anchor` (rows below it untouched), so its canvas sags to `k` of its height: each row
 * above takes the row of the original that far up.
 */
function sag(src: Pix, anchor: number, k: number): Pix {
  const p = new Pix(src.w, src.h);
  for (let y = 0; y < src.h; y++) {
    const sy = y >= anchor ? y : Math.round(anchor - (anchor - y) / k);
    if (sy < 0) continue;
    for (let x = 0; x < src.w; x++) p.px[y * p.w + x] = src.px[sy * src.w + x];
  }
  return p;
}

/** The topmost drawn row of each column (h where empty). */
function tops(p: Pix) {
  const t = new Array<number>(p.w).fill(p.h);
  for (let x = 0; x < p.w; x++)
    for (let y = 0; y < p.h; y++)
      if (p.px[y * p.w + x]) {
        t[x] = y;
        break;
      }
  return t;
}

/** Stage `n` (0..2) of `built` striking: a `size`-tile building with `top` px over its footprint. */
export function struck(built: Pix, size: number, top: number, n: number): Pix {
  const S = size * 16;
  const anchor = top + Math.round(S * 0.62);
  const p = tint(sag(built, anchor, SAG[n]), n === 2 ? 0.86 : 0.94);
  const t = tops(built);
  // the poles, where the roofs stood highest: one for a small camp, two for a large one, never at the very edge
  const poles: number[] = [];
  for (const [a, b] of size >= 3
    ? [
        [0.12, 0.5],
        [0.5, 0.88],
      ]
    : [[0.2, 0.8]]) {
    let best = -1;
    for (let x = Math.round(S * a); x < Math.round(S * b); x++) if (best < 0 || t[x] < t[best]) best = x;
    poles.push(best);
  }
  const foot = top + S - 3;
  if (n < 2) {
    // the poles left standing at their full height, a slack guy rope between their heads
    for (const x of poles) pole(p, x, Math.max(t[x], top - 8), anchor);
    if (poles.length === 2) {
      const [a, b] = poles;
      const ya = Math.max(t[a], top - 8),
        yb = Math.max(t[b], top - 8);
      for (let x = a + 2; x < b; x++) {
        const u = (x - a) / (b - a);
        p.set(x, Math.round(ya + (yb - ya) * u + Math.sin(u * Math.PI) * (4 + n * 4)), STRING);
      }
    }
  } else {
    // the poles down and bundled across the front of the plot
    poleBundle(p, 3, foot - 6, S - 10);
  }
  // folded bales stacked along the front as the canvas comes off
  const bales = Math.min(n + 1, size >= 3 ? 3 : 2);
  for (let i = 0; i < bales; i++) bale(p, S - 13 - i * 10, foot - (i & 1), 9);
  if (n === 2 && size >= 3) bale(p, S - 18, foot - 5, 9);
  return p;
}
