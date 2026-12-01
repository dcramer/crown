/**
 * Trees for the muted, naturalistic realm (DESIGN.md §6), drawn procedurally as stamps: a tree is
 * about twice a 12px soldier (24–28px tall, crown 18–24px wide), so a tree's art overlaps the tiles
 * around its own. No black outline: the crown's darkest step is its edge, so trees sit in the land.
 * Lit from the upper left, banded into the CANOPY ramps with an ordered dither, with a dithered
 * cast shadow to the lower right.
 *
 * Handoff (see docs/ART-AUDIT.md): `treeStamps()` gives standalone trees; `crownStamps()` the same
 * crowns without trunk or shadow, for the inside of a wood, stamped north→south so crowns overlap
 * into one mass. Anchor (ax, ay) sits on the centre of the tree's tile, at the foot of the trunk.
 */
import { Pix, hash2, vnoise } from './Pix';
import { bayer } from './palette';
import { CANOPY } from './terrainPalette';

export interface Stamp {
  pix: Pix;
  /** The pixel that sits on the centre of the tree's tile (the foot of the trunk). */
  ax: number;
  ay: number;
}

type Ramp = number[];
/**
 * The shadow key: a painter that knows it (PixelTerrain.stamp) darkens the ground under it instead
 * of drawing this colour, so shadows are solid and soft-edged rather than a checkerboard.
 */
export const SHADOW = 0x1a2416;

/** Pick a ramp step for a lighting value 0..1 with a 4×4 ordered dither between steps. */
function step(r: Ramp, v: number, x: number, y: number) {
  const f = Math.max(0, Math.min(r.length - 1.001, v * (r.length - 1)));
  const i = Math.floor(f);
  return r[f - i > bayer(x, y) ? i + 1 : i];
}

/** A dithered oval shadow on the ground, off to the lower right of the foot. */
function castShadow(p: Pix, cx: number, cy: number, rx: number, ry: number) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      // solid core, dithered only at the rim
      if (d <= 1 && (d < 0.7 || (x + y) % 2 === 0) && !p.has(x, y)) p.set(x, y, SHADOW);
    }
}

/** A trunk from the foot up into the crown, with a root flare; lit on its left. */
export function trunk(p: Pix, cx: number, foot: number, h: number, w: number, bark: Ramp) {
  for (let y = foot - h; y <= foot; y++) {
    const flare = y >= foot - 1 ? 1 : 0;
    for (let x = cx - Math.floor(w / 2) - flare; x <= cx + Math.ceil(w / 2) - 1 + flare; x++) {
      const u = (x - (cx - w / 2)) / w;
      p.set(x, y, bark[u < 0.34 ? 2 : u > 0.7 ? 0 : 1]);
    }
  }
}

/**
 * A broadleaf crown: the union of round clumps gives its outline, and it is lit twice over: as one
 * rounded mass (so a crown reads as a tree, not a stack of lit caps) and, more lightly, as a
 * cluster of small leaf tufts, each catching the light on its upper left with a dark gap under it.
 * The underside falls into shade; the edge is the darkest step.
 */
export function crown(p: Pix, clumps: [number, number, number][], ramp: Ramp, seed: number) {
  const L = [-0.55, -0.7, 0.45];
  const n = Math.hypot(...L);
  const [lx, ly, lz] = L.map((v) => v / n);
  const x0 = Math.min(...clumps.map((c) => c[0] - c[2])),
    x1 = Math.max(...clumps.map((c) => c[0] + c[2])),
    cy0 = Math.min(...clumps.map((c) => c[1] - c[2])),
    cy1 = Math.max(...clumps.map((c) => c[1] + c[2]));
  const gx = (x0 + x1) / 2,
    gy = (cy0 + cy1) / 2,
    gr = Math.max(x1 - x0, cy1 - cy0) / 2 + 1;
  // leaf tufts: jittered centres on a 4px lattice
  const tufts: [number, number][] = [];
  for (let y = cy0 - 2; y <= cy1 + 2; y += 3.5)
    for (let x = x0 - 2; x <= x1 + 2; x += 4) tufts.push([x + (hash2(x | 0, y | 0, seed) - 0.5) * 3 + ((y / 3.5) & 1) * 2, y + (hash2(x | 0, y | 0, seed + 1) - 0.5) * 2.5]);
  const lit = new Pix(p.w, p.h);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      // inside the crown? (deepest clump wins; a ragged leafy rim)
      let best = -1;
      for (const [cx, cy, r] of clumps) {
        const rr = r + (vnoise(x * 0.9, y * 0.9, seed) - 0.5) * 1.6;
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d <= rr) best = Math.max(best, 1 - d / rr);
      }
      if (best < 0) continue;
      // the whole crown as one sphere
      const ux = (x + 0.5 - gx) / gr,
        uy = (y + 0.5 - gy) / gr;
      const uz = Math.sqrt(Math.max(0.05, 1 - ux * ux - uy * uy));
      const g = Math.max(0, (ux * lx + uy * ly + uz * lz) / Math.hypot(ux, uy, uz));
      // the nearest leaf tuft as a small sphere
      let td = 1e9,
        tx = 0,
        ty = 0;
      for (const [cx, cy] of tufts) {
        const d = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2;
        if (d < td) {
          td = d;
          tx = x + 0.5 - cx;
          ty = y + 0.5 - cy;
        }
      }
      const tr = 2.6;
      const tnx = Math.max(-1, Math.min(1, tx / tr)),
        tny = Math.max(-1, Math.min(1, ty / tr));
      const tnz = Math.sqrt(Math.max(0, 1 - tnx * tnx - tny * tny));
      const t = Math.max(0, tnx * lx + tny * ly + tnz * lz);
      let v = 0.15 + 0.6 * g + 0.34 * t;
      // the underside of the crown in shade
      v *= 1 - 0.3 * Math.max(0, (y - gy) / (cy1 - gy));
      v += (hash2(x >> 1, y, seed + 3) - 0.5) * 0.12;
      // the gap under each tuft and the crown's own edge on the darkest step
      if (tny > 0.85 && t < 0.3) v = Math.min(v, 0.2);
      if (best < 0.14 * (6 / gr) * 1.6) v = Math.min(v, 0.12);
      lit.set(x, y, step(ramp, Math.max(0, Math.min(1, v)), x, y));
    }
  p.blit(lit, 0, 0);
}

/** A conifer: stacked drooping tiers narrowing to a spire, lit on the left, dark on the right. */
function conifer(p: Pix, cx: number, top: number, base: number, halfW: number, ramp: Ramp, seed: number) {
  const tiers = 4;
  const H = base - top;
  for (let y = top; y <= base; y++) {
    const t = (y - top) / H;
    // each tier flares at its lower edge, then steps back in
    const tier = Math.min(tiers - 1, Math.floor(t * tiers));
    const tt = t * tiers - tier;
    const w = halfW * (0.3 + 0.7 * ((tier + 1) / tiers)) * (0.45 + 0.55 * tt) + 0.5;
    for (let x = Math.floor(cx - w); x <= Math.ceil(cx + w); x++) {
      const u = (x + 0.5 - cx) / Math.max(1, w);
      if (Math.abs(u) > 1 || (Math.abs(u) > 0.8 && hash2(x, y, seed) < 0.4)) continue;
      let v = 0.7 - u * 0.42 - tt * 0.26 + (hash2(x, y >> 1, seed + 1) - 0.5) * 0.18;
      // the sunlit left edge of each tier, then its dark rim
      if (u < -0.6 && u > -0.86 && tt < 0.8) v = Math.max(v, 0.95);
      else if (Math.abs(u) > 0.86 || tt > 0.9) v = Math.min(v, 0.14);
      p.set(x, y, step(ramp, Math.max(0, Math.min(1, v)), x, y));
    }
  }
}

/** Bare branches for a dead tree: a forked trunk with a few crooked limbs. */
function deadTree(p: Pix, cx: number, foot: number, ramp: Ramp) {
  trunk(p, cx, foot, 14, 3, ramp);
  const limbs: [number, number, number, number][] = [
    [cx, foot - 13, cx - 6, foot - 21],
    [cx, foot - 12, cx + 6, foot - 22],
    [cx - 3, foot - 17, cx - 8, foot - 18],
    [cx + 3, foot - 17, cx + 2, foot - 25],
    [cx + 5, foot - 20, cx + 9, foot - 21],
  ];
  for (const [x0, y0, x1, y1] of limbs) {
    p.line(x0, y0, x1, y1, ramp[1]);
    p.line(x0 - 1, y0, x1 - 1, y1, ramp[2]);
  }
}

const W = 28,
  H = 32,
  AX = 14,
  AY = 29;

/** One broadleaf tree: `shape` varies the clump layout, `ramp` the season. */
function broadleaf(shape: number, ramp: Ramp, opts: { trunk: boolean; shadow: boolean }): Pix {
  const p = new Pix(W, H);
  const layouts: [number, number, number][][] = [
    // round oak
    [
      [14, 11, 7],
      [9, 14, 5.5],
      [19, 14, 5.5],
      [14, 16, 6],
      [11, 8, 4.5],
      [17, 8, 4.5],
    ],
    // tall ash
    [
      [14, 9, 6],
      [10, 13, 5],
      [18, 13, 5],
      [14, 16, 5.5],
      [14, 5, 4],
    ],
    // broad, lopsided elm
    [
      [12, 11, 6.5],
      [18, 12, 6],
      [8, 15, 4.5],
      [21, 16, 4.5],
      [14, 16, 6],
    ],
  ];
  const clumps = layouts[shape % layouts.length];
  if (opts.shadow) castShadow(p, AX + 4, AY, 9, 3);
  if (opts.trunk) trunk(p, AX, AY, 9, 3, CANOPY.bark);
  crown(p, clumps, ramp, 40 + shape * 7);
  return p;
}

let trees: Stamp[] | null = null;
let crowns: Stamp[] | null = null;

/**
 * Standalone trees, 28×32 stamps (art about 22 wide, 26–28 tall), anchored at the foot of the
 * trunk: three broadleaf shapes, an autumn one, two conifers and a dead tree.
 */
export function treeStamps(): Stamp[] {
  if (trees) return trees;
  const out: Pix[] = [0, 1, 2].map((s) => broadleaf(s, CANOPY.broadleaf, { trunk: true, shadow: true }));
  out.push(broadleaf(0, CANOPY.autumn, { trunk: true, shadow: true }));
  for (const s of [0, 1]) {
    const p = new Pix(W, H);
    castShadow(p, AX + 3, AY, 7, 2.5);
    trunk(p, AX, AY, 4, 2, CANOPY.bark);
    conifer(p, AX, 2 + s * 2, AY - 3, 9 - s, CANOPY.conifer, 70 + s);
    out.push(p);
  }
  const dead = new Pix(W, H);
  castShadow(dead, AX + 3, AY, 6, 2);
  deadTree(dead, AX, AY, CANOPY.dead);
  out.push(dead);
  trees = out.map((pix) => ({ pix, ax: AX, ay: AY }));
  return trees;
}

/**
 * Crowns for the inside of a wood: the broadleaf and conifer crowns without trunk or shadow, so
 * stamping them on every forest tile (north→south) builds one overlapping canopy.
 */
export function crownStamps(): Stamp[] {
  if (crowns) return crowns;
  const out: Pix[] = [0, 1, 2].map((s) => broadleaf(s, CANOPY.broadleaf, { trunk: false, shadow: false }));
  const p = new Pix(W, H);
  conifer(p, AX, 4, AY - 2, 9, CANOPY.conifer, 71);
  out.push(p);
  // [4..6]: the odd crown of another green, olive and rust broadleaf and an olive pine
  out.push(broadleaf(1, CANOPY.olive, { trunk: false, shadow: false }), broadleaf(2, CANOPY.autumn, { trunk: false, shadow: false }));
  const q = new Pix(W, H);
  conifer(q, AX, 5, AY - 2, 8, CANOPY.olivePine, 73);
  out.push(q);
  crowns = out.map((pix) => ({ pix, ax: AX, ay: AY }));
  return crowns;
}
