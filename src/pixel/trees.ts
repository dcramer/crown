/**
 * Trees for the muted, naturalistic realm (DESIGN.md §6), drawn procedurally as stamps: a tree is
 * about twice a 12px soldier (24–28px tall, crown 18–24px wide), so a tree's art overlaps the tiles
 * around its own. No black outline: the crown's darkest step is its edge, so trees sit in the land.
 * Lit from the upper left, banded into the CANOPY ramps with an ordered dither, with a dithered
 * cast shadow to the lower right.
 *
 * Handoff (see docs/ART-AUDIT.md): `treeStamps()` gives standalone trees; `woodStamps()` pools of
 * crowns without trunk or shadow, for the inside of a wood, stamped north→south so crowns overlap
 * into one mass, and the whole trees, bare trees and saplings that break a wood's rim. Anchor (ax, ay)
 * sits on the centre of the tree's tile, at the foot of the trunk.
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

const W = 28,
  H = 32,
  AX = 14,
  AY = 29;
/**
 * The shadow key: a painter that knows it (PixelTerrain.stamp) darkens the ground under it instead
 * of drawing this colour, so shadows are solid and soft-edged rather than a checkerboard.
 */
export const SHADOW = 0x1a2416;
/**
 * Snow lying on boughs, lit and in shade. Greys, not greens, so the winter theme reads them as snow on a crown
 * rather than as a crown (terrainPalette.ts `winter`); blue-grey, never white (ART-DIRECTION).
 */
const SNOW_LIT = 0xb8c0ca,
  SNOW_SHADE = 0x8e98a6;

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
  // the crown's mask first: its edges decide the rims
  const depth = new Float32Array(p.w * p.h).fill(-1);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      let best = -1;
      for (const [cx, cy, r] of clumps) {
        const rr = r + (vnoise(x * 0.9, y * 0.9, seed) - 0.5) * 1.6;
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d <= rr) best = Math.max(best, 1 - d / rr);
      }
      depth[y * p.w + x] = best;
    }
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < p.w && y < p.h && depth[y * p.w + x] >= 0;
  const lit = new Pix(p.w, p.h);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      if (!inside(x, y)) continue;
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
      // (the crown's own light leads: lit upper left, shaded lower right, so each tree is a form)
      let v = 0.04 + 0.8 * g + 0.26 * t;
      v *= 1 - 0.32 * Math.max(0, (y - gy) / (cy1 - gy));
      v += (hash2(x >> 1, y, seed + 3) - 0.5) * 0.1;
      if (tny > 0.85 && t < 0.3) v = Math.min(v, 0.22);
      // rims: the lower-right edge drops to the darkest step two pixels deep (the gap where the
      // next crown overlaps reads as a gap), the sunward edge catches the light
      if (!inside(x + 1, y + 1) || !inside(x + 2, y + 2) || !inside(x, y + 2)) v = Math.min(v, 0.06);
      else if ((!inside(x - 1, y - 1) || !inside(x, y - 1)) && g > 0.55) v = Math.max(v, 0.9);
      lit.set(x, y, step(ramp, Math.max(0, Math.min(1, v)), x, y));
    }
  p.blit(lit, 0, 0);
}

/**
 * A conifer: stacked drooping tiers narrowing to a spire. Each tier is split crisply into a lit
 * left flank, a mid front and a dark right flank, with its drooping hem on the darkest step and
 * ragged tips, so each pine in a wood reads as a tree (a dithered blend read as a dark mush).
 */
function conifer(p: Pix, cx: number, top: number, base: number, halfW: number, ramp: Ramp, seed: number, tiers = 4, snow = false) {
  const H = base - top;
  const n = ramp.length - 1;
  for (let y = top; y <= base; y++) {
    const t = (y - top) / H;
    // each tier flares at its lower edge, then steps back in
    const tier = Math.min(tiers - 1, Math.floor(t * tiers));
    const tt = t * tiers - tier;
    const w = halfW * (0.3 + 0.7 * ((tier + 1) / tiers)) * (0.45 + 0.55 * tt) + 0.5;
    for (let x = Math.floor(cx - w); x <= Math.ceil(cx + w); x++) {
      const u = (x + 0.5 - cx) / Math.max(1, w);
      // ragged tips along the hem and flanks
      if (Math.abs(u) > 1 || (Math.abs(u) > 0.78 && hash2(x, y, seed) < 0.45) || (tt > 0.88 && hash2(x, tier, seed + 2) < 0.3)) continue;
      // (wider spread than before: under the screen grade a pinewood went blue-grey and soft)
      // (a wider lit flank, its top step catching the light: inside a wood the pines read as one dark
      // wall of streaks)
      let k = u < -0.05 ? 3 : u < 0.35 ? 2 : 0;
      if (tt < 0.4 && u < 0.2) k++;
      if (hash2(x, y >> 1, seed + 1) < 0.12) k--;
      // the sunlit left edge of each tier, its dark hem, the shaded right rim
      if (u < -0.55 && tt < 0.75) k = n;
      // (a hem dark all the way across ruled the wood into lines: only its shaded half drops)
      if (u > 0.82 || (tt > 0.82 && u > -0.3)) k = 0;
      else if (tt > 0.82) k = Math.min(k, 1);
      // (each tier's top catches the light across its lit half, a bough seen from above: lit only down its
      // flank, a pinewood read as vertical bands)
      else if (tt < 0.18 && u < 0.4) k = Math.max(k, u < -0.1 ? n : n - 1);
      if (snow) {
        // every tier carries a cap of snow from above, two or three rows deep, lit on its sunward side, each its own
        // length and broken along it; the body keeps to its darker steps, so the snow carries the light (a lit
        // flank goes to snow under the winter theme too, and a pinewood stood in white streaks; with snow on the
        // upper tiers only, the wood read as black at 1×)
        // (the cap follows the tier's upper flanks, two rows deep, so each tier is a white chevron over its dark
        // underside: a cap across the tier's narrow top read as a dash, and a pinewood as rows of dashes)
        const inTier = (yy: number) => {
          const t2 = (yy - top) / H;
          if (yy < top || Math.min(tiers - 1, Math.floor(t2 * tiers)) !== tier) return false;
          const w2 = halfW * (0.3 + 0.7 * ((tier + 1) / tiers)) * (0.45 + 0.55 * (t2 * tiers - tier)) + 0.5;
          return Math.abs(x + 0.5 - cx) <= w2;
        };
        const reach = 0.35 + hash2(tier, 1, seed + 6) * 0.55;
        // (deep at the trunk and thin toward the tips: the boughs sag under it, a hat on each tier)
        const cap = !inTier(y - 1) || !inTier(y - 2) || tt < 0.52 - 0.32 * Math.abs(u) + (hash2(x >> 1, tier, seed + 7) - 0.5) * 0.14 || (tier === 0 && tt < 0.7);
        if (cap && u < reach && hash2(x, y, seed + 5) < (u < 0 ? 0.95 : 0.75)) {
          p.set(x, y, u < 0.1 ? SNOW_LIT : SNOW_SHADE);
          continue;
        }
        k = Math.min(k, 2);
      }
      p.set(x, y, ramp[Math.max(0, Math.min(n, k))]);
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

/**
 * A tree bare for the winter: a trunk forking into three or four limbs that fan up and out and fork again, a haze
 * of fine twigs filling the crown's outline, snow along the tops of the limbs. Thin enough that the ground shows
 * through, so a wood of them has depth; dense enough at the twigs that it still reads as a tree.
 */
function bare(seed: number, h: number, ramp: Ramp, snow: boolean, shadow: boolean): Pix {
  const p = new Pix(W, H);
  if (shadow) castShadow(p, AX + 3, AY, 3 + h * 0.2, 2);
  const tH = Math.round(h * 0.34);
  const fork = AY - tH;
  // the crown's outline, which the twigs fill
  const rx = Math.min(12, h * 0.46),
    ry = (h - tH) * 0.52,
    ey = fork - ry * 0.95;
  // (a light, sparse haze: dense and dark, a bare tree in the wood read as one more dark crown)
  const limbs = new Pix(W, H);
  for (let y = Math.floor(ey - ry); y <= ey + ry; y++)
    for (let x = Math.floor(AX - rx); x <= AX + rx; x++) {
      const d = ((x + 0.5 - AX) / rx) ** 2 + ((y + 0.5 - ey) / ry) ** 2;
      if (d < 1 && (x + y) % 2 === 0 && hash2(x, y, seed + 40) < 0.42 - d * 0.3) limbs.set(x, y, ramp[1]);
    }
  trunk(p, AX, AY, tH, h > 18 ? 3 : 2, ramp);
  const branch = (x: number, y: number, a: number, len: number, d: number, k: number) => {
    const x1 = x + Math.cos(a) * len,
      y1 = y + Math.sin(a) * len;
    limbs.line(x, y, x1, y1, ramp[d > 1 ? 2 : 1]);
    if (d > 1 && h > 18) limbs.line(x - 1, y, x1 - 1, y1, ramp[2]);
    if (!d) return;
    for (const s of [-1, 1]) branch(x1, y1, a + s * (0.35 + hash2(seed, k * 2 + s, 32) * 0.3), len * 0.58, d - 1, k * 3 + s + 2);
  };
  const n = hash2(seed, 1, 30) < 0.5 ? 3 : 4;
  for (let j = 0; j < n; j++) {
    const a = -Math.PI / 2 + (j / (n - 1) - 0.5) * 1.5 + (hash2(seed, j, 33) - 0.5) * 0.3;
    branch(AX, fork, a, ry * (1.05 + hash2(seed, j, 34) * 0.25) * (j === 0 || j === n - 1 ? 0.8 : 1), 2, j + 1);
  }
  if (snow)
    for (let y = 1; y < H; y++)
      for (let x = 0; x < W; x++) {
        const c = limbs.col(x, y);
        // (on the main limbs only: snow on every twig read at 3× as white specks across the wood)
        if (c === ramp[2] && y < fork - 1 && !limbs.has(x, y - 1) && hash2(x, y, seed + 36) < 0.7) limbs.set(x, y - 1, x <= AX ? SNOW_LIT : SNOW_SHADE);
      }
  p.blit(limbs, 0, 0);
  return p;
}

/** Snow on a broadleaf crown: along its upper rim and over the lit tufts, so it reads as boughs under snow. */
function snowOn(c: Pix, ramp: Ramp, seed: number) {
  // (three lit steps and a rim up to three deep: with two and two, a snowy broadleaf wood read as dark lumps at 1×)
  const n = ramp.length;
  const lit = new Set([ramp[n - 1], ramp[n - 2], ramp[n - 3]]);
  const q = c.clone();
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) {
      if (!c.has(x, y)) continue;
      const rim = !c.has(x, y - 1) || !c.has(x, y - 2) || (!c.has(x, y - 3) && hash2(x, y, seed + 2) < 0.5);
      const top = lit.has(c.col(x, y));
      if ((rim && hash2(x, y, seed) < 0.85) || (top && hash2(x >> 1, y, seed + 1) < 0.7)) q.set(x, y, top || x < c.w / 2 ? SNOW_LIT : SNOW_SHADE);
    }
  c.px.set(q.px);
}

/**
 * A broadleaf crown's clumps from a seed: a central mass of radius about `r` (7 a sapling, 12 a
 * great oak) ringed by five to seven lobes, set `lift` above the trunk's foot.
 */
function clumpsFor(seed: number, r: number, lift = 6): [number, number, number][] {
  const cx = AX + (hash2(seed, 9, 7) - 0.5) * 2,
    cy = Math.max(r + 1, AY - lift - r);
  const out: [number, number, number][] = [[cx, cy, r * 0.7]];
  const n = 5 + Math.floor(hash2(seed, 1, 7) * 3);
  for (let i = 0; i < n; i++) {
    const a = ((i + hash2(seed, i, 8) * 0.7) / n) * Math.PI * 2;
    const d = r * (0.4 + hash2(seed, i, 9) * 0.2);
    out.push([cx + Math.cos(a) * d * 1.08, cy + Math.sin(a) * d * 0.85, r * (0.36 + hash2(seed, i, 10) * 0.22)]);
  }
  return out;
}

/**
 * One broadleaf tree of radius `r`: crown, and for a lone tree its trunk and shadow. `lift` is how much trunk
 * shows under the crown (a sapling's is short); `snow` lays snow on the crown.
 */
function broadleaf(seed: number, r: number, ramp: Ramp, opts: { trunk: boolean; shadow: boolean; snow?: boolean; lift?: number }): Pix {
  const p = new Pix(W, H);
  const lift = opts.lift ?? 6;
  if (opts.shadow) castShadow(p, AX + 4, AY, r * 0.85, r > 6 ? 3 : 2);
  if (opts.trunk) {
    trunk(p, AX, AY, lift + 3, r > 6 ? 3 : 2, CANOPY.bark);
    // a fork into the crown, so a lone tree has a silhouette under its leaves
    if (r > 6) {
      p.line(AX - 1, AY - lift - 2, AX - 3, AY - lift - 5, CANOPY.bark[1]);
      p.line(AX + 1, AY - lift - 2, AX + 3, AY - lift - 6, CANOPY.bark[0]);
    }
  }
  const c = new Pix(W, H);
  crown(c, clumpsFor(seed, r, lift), ramp, 40 + seed * 7);
  if (opts.snow) snowOn(c, ramp, 50 + seed);
  p.blit(c, 0, 0);
  return p;
}

/** A pine: `top` is the spire's row (0 the tallest), `halfW` its spread, `tiers` its boughs. */
function pine(top: number, halfW: number, ramp: Ramp, seed: number, standing: boolean, snow = false, tiers = 4): Pix {
  const p = new Pix(W, H);
  const stem = top > 14 ? 2 : 4;
  if (standing) {
    castShadow(p, AX + 3, AY, halfW * 0.8, 2.5);
    trunk(p, AX, AY, stem, 2, CANOPY.bark);
  }
  conifer(p, AX, top, AY - (standing ? stem - 1 : 2), halfW, ramp, seed, tiers, snow);
  return p;
}

/**
 * The crowns' ramps. Under snow a little darker: the winter theme turns a crown's lit greens to snow, and with the
 * snow now laid on the boughs a whole pinewood went one grey; spruce under its own snow reads as a wood. (At 0.68
 * the Winterfold's woods went to ink at 1×, darker than the men walking past them.)
 */
function canopy(snow: boolean) {
  if (!snow) return CANOPY;
  const dim = (r: Ramp) => r.map((c) => (Math.round(((c >> 16) & 255) * 0.72) << 16) | (Math.round(((c >> 8) & 255) * 0.72) << 8) | Math.round((c & 255) * 0.72));
  return { ...CANOPY, broadleaf: dim(CANOPY.broadleaf), conifer: dim(CANOPY.conifer), olive: dim(CANOPY.olive), olivePine: dim(CANOPY.olivePine) };
}

const trees = new Map<boolean, Stamp[]>();

/**
 * Standalone trees, 28×32 stamps anchored at the foot of the trunk: [0..2] broadleaf, [3] autumn,
 * [4..5] pines, [6] dead. `snow` lays snow on their boughs.
 */
export function treeStamps(snow = false): Stamp[] {
  const had = trees.get(snow);
  if (had) return had;
  const K = canopy(snow);
  const out: Pix[] = [
    broadleaf(1, 10, K.broadleaf, { trunk: true, shadow: true, snow }),
    broadleaf(2, 9, K.broadleaf, { trunk: true, shadow: true, snow }),
    broadleaf(3, 11, K.broadleaf, { trunk: true, shadow: true, snow }),
    broadleaf(4, 10, K.autumn, { trunk: true, shadow: true, snow }),
    pine(2, 9, K.conifer, 70, true, snow),
    pine(5, 8, K.conifer, 71, true, snow),
  ];
  const dead = new Pix(W, H);
  castShadow(dead, AX + 3, AY, 6, 2);
  deadTree(dead, AX, AY, CANOPY.dead);
  out.push(dead);
  const st = out.map((pix) => ({ pix, ax: AX, ay: AY }));
  trees.set(snow, st);
  return st;
}

/** A wood's trees by kind: crowns for its inside (no trunk or shadow, stamped north→south), whole trees for its rim. */
export interface Wood {
  broad: Stamp[];
  /** Broadleaf crowns by size: `greatBroad` overtops its neighbours, `smallBroad` two to a tile or one with a gap. */
  greatBroad: Stamp[];
  smallBroad: Stamp[];
  /** Pines by size: `bigPine` one to a tile, `pine` two, `smallPine` three, so a pinewood has no one height. */
  pine: Stamp[];
  bigPine: Stamp[];
  smallPine: Stamp[];
  olive: Stamp[];
  rust: Stamp[];
  olivePine: Stamp[];
  /** Whole trees (trunk and shadow) for the rim, sapling to full: smaller than a lone tree, so the edge steps. */
  edge: Stamp[];
  edgePine: Stamp[];
  /** Bare trees, whole (the Winterfold's broadleaves). */
  bare: Stamp[];
  /** Saplings at a wood's foot on the open ground: shorter than a man, so one stands over them. */
  saplings: Stamp[];
}
const woods = new Map<boolean, Wood>();

/**
 * Pools of crowns, so a wood is many trees: broadleaf crowns from saplings to a few great oaks
 * that break the rhythm, pines of several heights and spreads, and the odd crown of another green.
 * `snow` lays snow on every bough (the Winterfold).
 */
export function woodStamps(snow = false): Wood {
  let wood = woods.get(snow);
  if (wood) return wood;
  const K = canopy(snow);
  const st = (pix: Pix): Stamp => ({ pix, ax: AX, ay: AY });
  const radii = [8, 9, 9, 10, 10, 10, 11, 12];
  const crownOf = (seed: number, r: number, ramp: Ramp) => st(broadleaf(seed, r, ramp, { trunk: false, shadow: false, snow }));
  // [top, halfW, tiers]
  const pines = (sizes: number[][], seed: number, ramp: Ramp, standing = false) => sizes.map(([t, w, k], i) => st(pine(t, w, ramp, seed + i, standing, snow, k ?? 4)));
  wood = {
    broad: radii.map((r, i) => crownOf(10 + i, r, K.broadleaf)),
    greatBroad: [12, 13, 12].map((r, i) => crownOf(130 + i, r, i === 2 ? K.olive : K.broadleaf)),
    smallBroad: [6, 7, 7, 8, 6].map((r, i) => crownOf(135 + i, r, i === 4 ? K.olive : K.broadleaf)),
    // (tops 0..9: a pinewood of one height read as wallpaper; a few tall pines stand above it)
    pine: pines([[4, 9], [7, 7], [9, 6], [0, 10], [5, 8], [2, 9]], 80, K.conifer),
    bigPine: pines([[0, 12, 5], [1, 11, 5], [0, 11, 5]], 90, K.conifer),
    smallPine: pines([[11, 6, 3], [13, 6, 3], [15, 5, 3], [10, 7, 3]], 95, K.conifer),
    olive: [9, 11].map((r, i) => crownOf(30 + i, r, K.olive)),
    rust: [crownOf(40, 10, K.autumn)],
    olivePine: pines([[5, 8]], 73, K.olivePine),
    edge: [6, 7, 8, 8, 9].map((r, i) => st(broadleaf(60 + i, r, i === 3 ? K.olive : K.broadleaf, { trunk: true, shadow: true, snow, lift: r < 8 ? 5 : 6 }))),
    edgePine: pines([[6, 8], [9, 7], [12, 6, 3], [3, 9, 5]], 100, K.conifer, true),
    bare: [24, 21, 18, 15].map((h, i) => st(bare(110 + i, h, CANOPY.dead, snow, true))),
    saplings: [
      st(pine(19, 4, K.conifer, 120, true, snow, 3)),
      st(pine(17, 5, K.conifer, 121, true, snow, 3)),
      st(broadleaf(122, 4, K.broadleaf, { trunk: true, shadow: true, snow, lift: 3 })),
      st(broadleaf(123, 5, K.olive, { trunk: true, shadow: true, snow, lift: 3 })),
      st(bare(124, 11, CANOPY.dead, snow, true)),
    ],
  };
  woods.set(snow, wood);
  return wood;
}
