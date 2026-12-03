/**
 * The style frames' shared kit (docs/factions/ART-BIBLE.md): concept art for the six peoples, one key unit and one
 * key building each, drawn to the bible as proof of the direction. Not wired into the game; the gallery shows them
 * at `/?gallery=pixel&frames`.
 *
 * Forms are lit from the upper left into banded ramps with an ordered dither, each mass drawn on its own layer and
 * ringed in warm ink, so overlapping masses keep a contour (the hero buildings' rule). Team colour is the placeholder
 * ramp, swapped at bake time like every other sprite's.
 */
import type { Faction } from '../../core/defs';
import { Pix, hash2 } from '../Pix';
import { TEAM_KEY, bayer, type Ramp } from '../palette';

/** The ink: a deep warm brown-black, never pure black (ART-DIRECTION rule 3). */
export const INK = 0x1a120e;
/** The team placeholder ramp, dark → light (six steps). */
export const TEAM: Ramp = TEAM_KEY;

export interface StyleFrame {
  id: Faction;
  people: string;
  /** The unit and the building, by their names in the game. */
  unit: { name: string; paint: () => Pix };
  building: { name: string; tiles: number; paint: () => Pix };
}

// light from the upper left and a little toward the viewer
const LX = -0.55,
  LY = -0.62,
  LZ = 0.56;

/** Ramp entry for light `v` (0..1) at (x, y), dithered between steps. */
export function tone(r: Ramp, v: number, x: number, y: number) {
  const f = Math.max(0, Math.min(0.9999, v)) * r.length;
  let i = Math.floor(f);
  if (f - i > bayer(x, y) && i < r.length - 1) i++;
  return r[i];
}

const lit = (nx: number, ny: number, nz: number, bias: number) => 0.22 + 0.78 * Math.max(0, nx * LX + ny * LY + nz * LZ) + bias;

/** A lit ellipsoid. `bias` lifts or sinks the whole form; `cut(x, y)` may skip pixels. */
export function ball(l: Pix, cx: number, cy: number, rx: number, ry: number, r: Ramp, bias = 0, cut?: (x: number, y: number) => boolean) {
  l.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
    if (cut?.(x, y)) return null;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    return tone(r, lit(nx, ny, nz, bias), x, y);
  });
}

/** A vertical column (cylinder or taper) from y0 down to y1, half-width `hw(t)` at t = 0 (top) … 1 (foot). */
export function column(l: Pix, cx: number, y0: number, y1: number, hw: number | ((t: number) => number), r: Ramp, bias = 0) {
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const t = (y - y0) / Math.max(1, y1 - y0);
    const w = typeof hw === 'number' ? hw : hw(t);
    for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++) {
      const nx = Math.max(-1, Math.min(1, (x + 0.5 - cx) / Math.max(0.5, w + 0.5)));
      l.set(x, y, tone(r, lit(nx, 0, Math.sqrt(1 - nx * nx), bias), x, y));
    }
  }
}

/** A flat face at light `v` (0..1), optionally darkening toward its foot by `fall`. */
export function slab(l: Pix, pts: [number, number][], r: Ramp, v: number, fall = 0) {
  let y0 = 1e9,
    y1 = -1e9;
  for (const p of pts) {
    y0 = Math.min(y0, p[1]);
    y1 = Math.max(y1, p[1]);
  }
  l.poly(pts, (x, y) => tone(r, v - (fall * (y - y0)) / Math.max(1, y1 - y0), x, y));
}

/** Draw on a fresh layer, ring it in ink, and stack it onto `p`. */
export function layer(p: Pix, f: (l: Pix) => void, ink: number | null = INK) {
  const l = new Pix(p.w, p.h);
  f(l);
  if (ink !== null) l.outline(ink);
  p.blit(l, 0, 0);
}

/** A thick line: a 1px line repeated `w` px wide across x. */
export function bar(l: Pix, x0: number, y0: number, x1: number, y1: number, w: number, c: number) {
  for (let i = 0; i < w; i++) l.line(x0 + i, y0, x1 + i, y1, c);
}

/** Scatter `c` over the pixels already drawn in a rect, at density `d`: grit, lichen, frost. */
export function speckle(l: Pix, x: number, y: number, w: number, h: number, c: number, d: number, seed = 1, only?: number) {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) {
      if (!l.has(i, j) || (only !== undefined && l.col(i, j) !== only)) continue;
      if (hash2(i, j, seed) < d) l.set(i, j, c);
    }
}

/** Recolour every pixel of colour `from` in a rect. */
export function swap(l: Pix, from: number, to: number, x = 0, y = 0, w = l.w, h = l.h) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (l.has(i, j) && l.col(i, j) === from) l.set(i, j, to);
}

/** A pixel of light where open sky touches the form's top: keeps dark masses edged on dark ground. */
export function skyEdge(l: Pix, from: Ramp, to: Ramp) {
  const o = l.clone();
  for (let y = 1; y < l.h; y++)
    for (let x = 0; x < l.w; x++) {
      if (!l.has(x, y) || l.has(x, y - 1)) continue;
      const i = from.indexOf(l.col(x, y));
      if (i >= 0) o.set(x, y, to[Math.min(to.length - 1, i + 1)]);
    }
  l.px.set(o.px);
}
