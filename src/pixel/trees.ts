/**
 * Trees for the muted, naturalistic realm (DESIGN.md §6), drawn procedurally as stamps: a tree is
 * about twice a 12px soldier (24–28px tall, crown 18–24px wide), so a tree's art overlaps the tiles
 * around its own. No black outline: the crown's darkest step is its edge, so trees sit in the land.
 * Lit from the upper left, banded into the CANOPY ramps with an ordered dither, with a dithered
 * cast shadow to the lower right.
 *
 * Handoff (see docs/ART-AUDIT.md): `treeStamps()` gives standalone trees; `woodStamps()` pools of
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

const W = 28,
  H = 32,
  AX = 14,
  AY = 29;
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
function conifer(p: Pix, cx: number, top: number, base: number, halfW: number, ramp: Ramp, seed: number) {
  const tiers = 4;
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
 * A broadleaf crown's clumps from a seed: a central mass of radius about `r` (7 a sapling, 12 a
 * great oak) ringed by five to seven lobes, set above the trunk's foot.
 */
function clumpsFor(seed: number, r: number): [number, number, number][] {
  const cx = AX + (hash2(seed, 9, 7) - 0.5) * 2,
    cy = Math.max(r + 1, AY - 6 - r);
  const out: [number, number, number][] = [[cx, cy, r * 0.7]];
  const n = 5 + Math.floor(hash2(seed, 1, 7) * 3);
  for (let i = 0; i < n; i++) {
    const a = ((i + hash2(seed, i, 8) * 0.7) / n) * Math.PI * 2;
    const d = r * (0.4 + hash2(seed, i, 9) * 0.2);
    out.push([cx + Math.cos(a) * d * 1.08, cy + Math.sin(a) * d * 0.85, r * (0.36 + hash2(seed, i, 10) * 0.22)]);
  }
  return out;
}

/** One broadleaf tree of radius `r`: crown, and for a lone tree its trunk and shadow. */
function broadleaf(seed: number, r: number, ramp: Ramp, opts: { trunk: boolean; shadow: boolean }): Pix {
  const p = new Pix(W, H);
  if (opts.shadow) castShadow(p, AX + 4, AY, r * 0.85, 3);
  if (opts.trunk) {
    trunk(p, AX, AY, 9, 3, CANOPY.bark);
    // a fork into the crown, so a lone tree has a silhouette under its leaves
    p.line(AX - 1, AY - 8, AX - 3, AY - 11, CANOPY.bark[1]);
    p.line(AX + 1, AY - 8, AX + 3, AY - 12, CANOPY.bark[0]);
  }
  crown(p, clumpsFor(seed, r), ramp, 40 + seed * 7);
  return p;
}

/** A pine of a given height and spread. */
function pine(top: number, halfW: number, ramp: Ramp, seed: number, standing: boolean): Pix {
  const p = new Pix(W, H);
  if (standing) {
    castShadow(p, AX + 3, AY, halfW * 0.8, 2.5);
    trunk(p, AX, AY, 4, 2, CANOPY.bark);
  }
  conifer(p, AX, top, AY - (standing ? 3 : 2), halfW, ramp, seed);
  return p;
}

let trees: Stamp[] | null = null;

/**
 * Standalone trees, 28×32 stamps anchored at the foot of the trunk: [0..2] broadleaf, [3] autumn,
 * [4..5] pines, [6] dead.
 */
export function treeStamps(): Stamp[] {
  if (trees) return trees;
  const out: Pix[] = [
    broadleaf(1, 10, CANOPY.broadleaf, { trunk: true, shadow: true }),
    broadleaf(2, 9, CANOPY.broadleaf, { trunk: true, shadow: true }),
    broadleaf(3, 11, CANOPY.broadleaf, { trunk: true, shadow: true }),
    broadleaf(4, 10, CANOPY.autumn, { trunk: true, shadow: true }),
    pine(2, 9, CANOPY.conifer, 70, true),
    pine(5, 8, CANOPY.conifer, 71, true),
  ];
  const dead = new Pix(W, H);
  castShadow(dead, AX + 3, AY, 6, 2);
  deadTree(dead, AX, AY, CANOPY.dead);
  out.push(dead);
  trees = out.map((pix) => ({ pix, ax: AX, ay: AY }));
  return trees;
}

/** Crowns for the inside of a wood, without trunk or shadow, by kind; stamped north→south. */
export interface Wood {
  broad: Stamp[];
  pine: Stamp[];
  olive: Stamp[];
  rust: Stamp[];
  olivePine: Stamp[];
}
let wood: Wood | null = null;

/**
 * Pools of crowns, so a wood is many trees: broadleaf crowns from saplings to a few great oaks
 * that break the rhythm, pines of several heights and spreads, and the odd crown of another green.
 */
export function woodStamps(): Wood {
  if (wood) return wood;
  const st = (pix: Pix): Stamp => ({ pix, ax: AX, ay: AY });
  const radii = [8, 9, 9, 10, 10, 10, 11, 12];
  wood = {
    broad: radii.map((r, i) => st(broadleaf(10 + i, r, CANOPY.broadleaf, { trunk: false, shadow: false }))),
    // (tops 0..9: a pinewood of one height read as wallpaper; a few tall pines stand above it)
    pine: [
      [4, 9],
      [7, 7],
      [9, 6],
      [0, 10],
      [5, 8],
      [2, 9],
    ].map(([t, w], i) => st(pine(t, w, CANOPY.conifer, 80 + i, false))),
    olive: [9, 11].map((r, i) => st(broadleaf(30 + i, r, CANOPY.olive, { trunk: false, shadow: false }))),
    rust: [st(broadleaf(40, 10, CANOPY.autumn, { trunk: false, shadow: false }))],
    olivePine: [st(pine(5, 8, CANOPY.olivePine, 73, false))],
  };
  return wood;
}
