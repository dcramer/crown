/**
 * Trees for the muted, naturalistic realm (DESIGN.md §6), drawn procedurally as stamps: a tree is
 * about twice a 12px soldier (24–28px tall, crown 18–24px wide), so a tree's art overlaps the tiles
 * around its own. No black outline: the crown's darkest step is its edge, so trees sit in the land.
 * Lit from the upper left, banded into the CANOPY ramps in 2px clumps, with a dithered cast shadow to
 * the lower right.
 *
 * Handoff (see docs/ART-AUDIT.md): `treeStamps()` gives standalone trees; `woodStamps()` pools of
 * crowns without trunk or shadow, for the inside of a wood, stamped north→south so crowns overlap
 * into one mass, and the whole trees, bare trees and saplings that break a wood's rim. Anchor (ax, ay)
 * sits on the centre of the tree's tile, at the foot of the trunk.
 */
import { Pix, hash2, vnoise } from './Pix';
import { CANOPY } from './terrainPalette';

export interface Stamp {
  pix: Pix;
  /** The pixel that sits on the centre of the tree's tile (the foot of the trunk). */
  ax: number;
  ay: number;
  /** The stamp at HI texels an art pixel (HI times its size), where it has one; built when first asked for. */
  hi?: () => Pix;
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
 * `trunk` at HI texels an art pixel, over the same rows and columns: a column that narrows a little as it rises and
 * flares into roots at the foot, its bark in broken furrows, lit on its left. Doubled from 1×, every trunk under a 4×
 * crown was a flat two-tone bar in 6 px steps with a square foot (docs/art/production/director/r30).
 */
export function trunkHi(q: Pix, cx: number, foot: number, h: number, w: number, bark: Ramp, seed: number) {
  const D = HI,
    mid = (cx - Math.floor(w / 2) + cx + Math.ceil(w / 2)) / 2,
    CX = mid * D,
    top = (foot - h) * D,
    base = (foot + 1) * D;
  const half = (w * D) / 2;
  for (let Y = top; Y < base; Y++) {
    const t = (Y - top) / (base - top);
    const flare = t ** 4 * D * 1.1;
    const hw = half * (0.86 + 0.14 * t) + flare;
    for (let X = Math.floor(CX - hw - 1); X <= Math.ceil(CX + hw + 1); X++) {
      const wob = (hash2(Math.floor(Y / 3), X < CX ? 0 : 1, seed + 601) - 0.5) * 1.2;
      if (Math.abs(X + 0.5 - CX) > hw + wob) continue;
      const u = (X + 0.5 - (CX - hw)) / (2 * hw);
      const run = hash2(Math.floor((X - CX + Math.sin(Y * 0.3 + X) * 0.8) / 2), Math.floor(Y / 5), seed + 602);
      // four steps across the round of it, furrows a step or two down, a ridge a step up on the lit side
      let k = u < 0.22 ? 3 : u < 0.5 ? 2 : u < 0.8 ? 1 : 0;
      if (run < 0.28) k -= 1;
      else if (run > 0.86 && u < 0.55) k += 1;
      if (Y >= base - 2) k = Math.min(k, 1);
      q.set(X, Y, bark[Math.max(0, Math.min(bark.length - 1, k))]);
    }
  }
  // roots: short tapering wedges along the ground either side, lit on top
  for (const side of [-1, 1]) {
    const len = D * (1 + hash2(side, 3, seed + 603) * 1.2);
    const from = CX + side * (half - 1);
    for (let i = 0; i <= len + half * 0.3; i++) {
      const X = Math.round(from + side * i),
        tt = i / (len + half * 0.3),
        rh = Math.max(1, Math.round((1 - tt) * D * 0.9));
      for (let j = 0; j < rh; j++) {
        const Y = base - 1 - j + Math.round(tt * 1.5);
        if (Y < 0 || Y >= q.h || X < 0 || X >= q.w) continue;
        q.set(X, Y, j === rh - 1 ? bark[side < 0 ? 3 : 2] : j === 0 ? bark[0] : bark[1]);
      }
    }
  }
}

/** A limb at HI from art pixel (x0, y0) to (x1, y1), tapering from `w0` texels to `w1`, lit on its upper side. */
export function limbHi(q: Pix, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, bark: Ramp) {
  const D = HI,
    ax = (x0 + 0.5) * D,
    ay = (y0 + 0.5) * D,
    bx = (x1 + 0.5) * D,
    by = (y1 + 0.5) * D;
  const n = Math.ceil(Math.hypot(bx - ax, by - ay));
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      x = ax + (bx - ax) * t,
      y = ay + (by - ay) * t,
      r = (w0 + (w1 - w0) * t) / 2;
    for (let Y = Math.floor(y - r); Y <= Math.ceil(y + r); Y++)
      for (let X = Math.floor(x - r); X <= Math.ceil(x + r); X++) {
        const dy = Y + 0.5 - y,
          dx = X + 0.5 - x;
        if (dx * dx + dy * dy > r * r) continue;
        q.set(X, Y, bark[dy - dx < -r * 0.6 ? 3 : dy - dx > r * 0.6 ? 0 : 1]);
      }
  }
}

/**
 * A broadleaf crown: the union of round clumps gives its outline, and each clump is lit as a lump of its own, the
 * one standing highest at a pixel deciding its light, so the crown reads as heaped masses of leaves with creases
 * between them (lit as one sphere, every crown in a wood was the same lit cap in a dark ring: bubble wrap, the user's
 * "too geometric" note, 2026-12-08). The whole crown's roundness stays as a gentle form under it, leaf tufts lightly
 * over it; the underside falls into shade and the lower-right edge is the darkest step.
 */
export function crown(p: Pix, clumps: [number, number, number][], ramp: Ramp, seed: number) {
  const { at, x0, x1, y0: cy0, y1: cy1, gx, gy, gr, L } = lobes(clumps, seed);
  const [lx, ly, lz] = L;
  // leaf tufts: jittered centres on a 4px lattice
  const tufts: [number, number][] = [];
  for (let y = cy0 - 2; y <= cy1 + 2; y += 3.5)
    for (let x = x0 - 2; x <= x1 + 2; x += 4) tufts.push([x + (hash2(x | 0, y | 0, seed) - 0.5) * 3 + ((y / 3.5) & 1) * 2, y + (hash2(x | 0, y | 0, seed + 1) - 0.5) * 2.5]);
  // the crown's mask first, and at each pixel the clump on top and its normal's light
  const top = new Float32Array(p.w * p.h).fill(-1e9);
  const lum = new Float32Array(p.w * p.h);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const o = at(x + 0.5, y + 0.5);
      top[y * p.w + x] = o.h;
      lum[y * p.w + x] = o.lum;
    }
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < p.w && y < p.h && top[y * p.w + x] > -1e8;
  const lit = new Pix(p.w, p.h);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      if (!inside(x, y)) continue;
      // the whole crown as one sphere, gently
      const g = sphere(x + 0.5, y + 0.5, gx, gy, gr, L);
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
      const c = lum[y * p.w + x];
      let v = 0.02 + 0.58 * c + 0.3 * g + 0.18 * t;
      v *= 1 - 0.3 * Math.max(0, (y - gy) / (cy1 - gy));
      v += (hash2(x >> 1, y, seed + 3) - 0.5) * 0.1;
      if (tny > 0.85 && t < 0.3) v = Math.min(v, 0.24);
      // a crease where a lump meets one standing higher just above or to its left: the gap between masses of leaves
      const h0 = top[y * p.w + x];
      if ((inside(x, y - 1) && top[(y - 1) * p.w + x] > h0 + 2.2) || (inside(x - 1, y) && top[y * p.w + x - 1] > h0 + 2.2)) v = Math.min(v, 0.16);
      // rims: the lower-right edge drops to the darkest step two pixels deep (the gap where the next crown overlaps
      // reads as a gap); the sunward edge catches the light, in broken runs where a lump faces the sun
      if (!inside(x + 1, y + 1) || !inside(x + 2, y + 2) || !inside(x, y + 2)) v = Math.min(v, 0.06);
      else if ((!inside(x - 1, y - 1) || !inside(x, y - 1)) && c > 0.6 && hash2(x >> 1, y >> 1, seed + 5) < 0.65) v = Math.max(v, 0.88);
      // banded, not dithered: an ordered dither between steps laid one checker over every crown in a wood; the
      // leaf tufts and the lumps carry the texture
      const f = Math.max(0, Math.min(1, v)) * (ramp.length - 1) + (hash2(x >> 1, y >> 1, seed + 7) - 0.5) * 0.35;
      lit.set(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(f)))]);
    }
  p.blit(lit, 0, 0);
}

/** The light on a sphere of radius `r` about (cx, cy) at (x, y), the light `L` from the upper left. */
function sphere(x: number, y: number, cx: number, cy: number, r: number, L: number[]) {
  const ux = (x - cx) / r,
    uy = (y - cy) / r;
  const uz = Math.sqrt(Math.max(0.05, 1 - ux * ux - uy * uy));
  return Math.max(0, (ux * L[0] + uy * L[1] + uz * L[2]) / Math.hypot(ux, uy, uz));
}

/**
 * A crown's lumps: `at(x, y)` (art px, a pixel's middle at x + 0.5) is the clump standing highest there, its height
 * (`h`, below -1e8 off the crown) and its normal's light (`lum`); the bounds, the whole crown's sphere and the light.
 */
function lobes(clumps: [number, number, number][], seed: number) {
  const n = Math.hypot(-0.55, -0.7, 0.45);
  const L = [-0.55 / n, -0.7 / n, 0.45 / n];
  const x0 = Math.min(...clumps.map((c) => c[0] - c[2])),
    x1 = Math.max(...clumps.map((c) => c[0] + c[2])),
    y0 = Math.min(...clumps.map((c) => c[1] - c[2])),
    y1 = Math.max(...clumps.map((c) => c[1] + c[2]));
  // the clumps heaped: the first (the middle mass) stands highest, the small leafy ones of the fringe lowest
  const lift = clumps.map(([, , r], i) => (i === 0 ? r * 0.5 : r < clumps[0][2] * 0.5 ? -r * 0.3 : 0));
  const o = { h: -1e9, lum: 0 };
  const at = (x: number, y: number) => {
    o.h = -1e9;
    o.lum = 0;
    for (let k = 0; k < clumps.length; k++) {
      const [cx, cy, r] = clumps[k];
      const dx = x - cx,
        dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 > (r + 1.1) * (r + 1.1)) continue;
      // (a leafy edge: each clump's rim wanders by a couple of pixels)
      const rr = r + (vnoise((x - 0.5) * 1.1, (y - 0.5) * 1.1, seed + k) - 0.5) * 2.2;
      if (d2 > rr * rr) continue;
      const hz = Math.sqrt(rr * rr - d2);
      if (hz + lift[k] <= o.h) continue;
      o.h = hz + lift[k];
      o.lum = Math.max(0, (dx * L[0] + dy * L[1] + hz * L[2]) / rr);
    }
    return o;
  };
  return { at, x0, x1, y0, y1, gx: (x0 + x1) / 2, gy: (y0 + y1) / 2, gr: Math.max(x1 - x0, y1 - y0) / 2 + 1, L };
}

/** Atlas texels an art pixel for a crown drawn at the units' density (render/TreeSprites.ts builds its atlas at it). */
export const HI = 4;

/**
 * The crown at HI texels an art pixel, on a canvas HI times the stamp's: the same lumps and light as `crown`, its
 * leaves drawn as clusters a few texels across, each a small lump lit on its sunward side with a dark seam where it
 * meets the next, so the crown reads as foliage up close rather than as our pixels blown up. The outline is a run of
 * those clusters; a lump that sits under a higher one is a dark gap; the lower-right rim is the darkest step and the
 * sunward rim catches the light, as at 1×.
 */
export function crownHi(p: Pix, clumps: [number, number, number][], ramp: Ramp, seed: number, snow = false) {
  // (the lumps a little fuller than at 1×: the clusters round their edge off, and a wood showed its floor between them)
  const { at, x0, x1, y0, y1, gx, gy, gr, L } = lobes(
    clumps.map(([x, y, r]) => [x, y, r + 0.6]),
    seed,
  );
  const [lx, ly] = L;
  // a cluster per S×S texels, jittered; R its reach past the lumps' edge
  const S = 5,
    R = 3.1;
  const W = p.w,
    H = p.h,
    N = ramp.length - 1;
  const ci = Math.ceil(W / S) + 2,
    cj = Math.ceil(H / S) + 2;
  // per cluster (i + 1, j + 1): its centre (texels), on the crown, its light, its hash
  const cx = new Float32Array(ci * cj),
    cy = new Float32Array(ci * cj),
    on = new Uint8Array(ci * cj),
    base = new Float32Array(ci * cj),
    clum = new Float32Array(ci * cj),
    big = new Float32Array(ci * cj);
  for (let j = 0; j < cj; j++)
    for (let i = 0; i < ci; i++) {
      const k = j * ci + i,
        x = (i - 1 + 0.5 + (hash2(i, j, seed + 20) - 0.5) * 0.8) * S,
        y = (j - 1 + 0.5 + (hash2(i, j, seed + 21) - 0.5) * 0.8) * S;
      cx[k] = x;
      cy[k] = y;
      // (clusters of every size, some swallowing their neighbours: all one size, a crown read as scales)
      big[k] = hash2(i, j, seed + 22) ** 2 * 2.4;
      const ax = x / HI,
        ay = y / HI;
      const o = at(ax, ay);
      if (o.h < -1e8) continue;
      on[k] = 1;
      const h0 = o.h,
        c = o.lum;
      clum[k] = c;
      let v = 0.06 + 0.66 * c + 0.3 * sphere(ax, ay, gx, gy, gr, L);
      v *= 1 - 0.3 * Math.max(0, (ay - gy) / (y1 - gy));
      v += (hash2(i, j, seed + 3) - 0.5) * 0.1;
      // a crease where a lump meets one standing higher just above or to its left: the gap between masses of leaves
      if (at(ax, ay - 1).h > h0 + 2.2 || at(ax - 1, ay).h > h0 + 2.2) v = Math.min(v, 0.14);
      base[k] = v;
    }
  // (nothing is drawn past the lumps' reach and a cluster's round it)
  const X0 = Math.max(0, Math.floor((x0 - 3) * HI)),
    X1 = Math.min(W, Math.ceil((x1 + 3) * HI)),
    Y0 = Math.max(0, Math.floor((y0 - 3) * HI)),
    Y1 = Math.min(H, Math.ceil((y1 + 3) * HI));
  // each texel's nearest cluster and how near the next one is
  const near = new Int32Array(W * H).fill(-1),
    seam = new Float32Array(W * H);
  for (let Y = Y0; Y < Y1; Y++)
    for (let X = X0; X < X1; X++) {
      const i0 = Math.floor(X / S) + 1,
        j0 = Math.floor(Y / S) + 1;
      let d1 = 1e9,
        d2 = 1e9,
        best = -1;
      for (let j = j0 - 1; j <= j0 + 1; j++)
        for (let i = i0 - 1; i <= i0 + 1; i++) {
          if (i < 0 || j < 0 || i >= ci || j >= cj) continue;
          const k = j * ci + i,
            ex = X + 0.5 - cx[k],
            ey = Y + 0.5 - cy[k],
            d = Math.sqrt(ex * ex + ey * ey) - big[k];
          if (d < d1) (d2 = d1), (d1 = d), (best = k);
          else if (d < d2) d2 = d;
        }
      // on the crown where its nearest cluster is, rounded off past the lumps' edge
      if (best < 0 || !on[best] || (d1 > R - 1 && at((X + 0.5) / HI, (Y + 0.5) / HI).h < -1e8)) continue;
      near[Y * W + X] = best;
      seam[Y * W + X] = d2 - d1;
    }
  const inside = (X: number, Y: number) => X >= 0 && Y >= 0 && X < W && Y < H && near[Y * W + X] >= 0;
  // the lower-right rim's depth and the sunward rim's, in texels
  const dark = Math.round(HI * 1.5),
    rim = HI;
  for (let Y = Y0; Y < Y1; Y++)
    for (let X = X0; X < X1; X++) {
      const k = near[Y * W + X];
      if (k < 0) continue;
      // the cluster as a small lump in three tones: its body one step of the ramp (the lumps' light where it
      // stands), a cap a step up where it faces the sun, and a crescent a step or two down on its far side where it
      // overhangs the next (shading it smoothly, a crown streaked like fur)
      const r = R + big[k];
      const nx = (X + 0.5 - cx[k]) / r,
        ny = (Y + 0.5 - cy[k]) / r;
      const toSun = nx * lx + ny * ly;
      const hk = hash2(k, 7, seed);
      let f = Math.round(Math.max(0, Math.min(1, base[k])) * N + (hk - 0.5) * 0.6);
      if (toSun > 0.2 && nx * nx + ny * ny < 0.7 && base[k] > 0.3) f++;
      // (two steps down only in a crease: deeper all through the shade, the shaded half of a crown hatched)
      else if (toSun < -0.15 && seam[Y * W + X] < 1.2) f -= base[k] < 0.15 ? 2 : 1;
      if (!inside(X + dark, Y + dark) || !inside(X + (dark >> 1), Y + (dark >> 1)) || !inside(X, Y + dark)) f = 0;
      else if ((!inside(X - rim, Y - rim) || !inside(X, Y - rim)) && clum[k] > 0.55 && hk < 0.7) f = Math.max(f, N - (toSun > 0 ? 0 : 1));
      // snow, as `snowOn` lays it at 1×: along the upper rim, and over the lumps' lit tops in drifts a cluster at a
      // time, each cluster's underside a line of shaded snow (capped one by one, the snow lay in flecks)
      if (snow) {
        const onRim = !inside(X, Y - HI) || !inside(X, Y - 2 * HI) || (!inside(X, Y - 3 * HI) && hash2(k, 2, seed) < 0.5);
        if ((onRim && hash2(k, 0, seed) < 0.85) || (base[k] > 0.5 && hash2(k, 1, seed) < 0.8)) {
          const under = toSun < -0.15 && seam[Y * W + X] < 1.2;
          p.set(X, Y, !under && (base[k] > 0.62 || X < W / 2) ? SNOW_LIT : SNOW_SHADE);
          continue;
        }
        // the leaves the snow leaves showing are a step lighter: the lit clusters all went to snow, and only the
        // ramp's darkest steps were left, a solid near-black half to every crown against white ground
        if (f > 0) f++;
      }
      p.set(X, Y, ramp[Math.max(0, Math.min(N, f))]);
    }
}

/**
 * A conifer: stacked drooping tiers narrowing to a spire. Each tier is split crisply into a lit
 * left flank, a mid front and a dark right flank, with its drooping hem on the darkest step and
 * ragged tips, so each pine in a wood reads as a tree (a dithered blend read as a dark mush).
 */
function conifer(p: Pix, cx: number, top: number, base: number, halfW: number, ramp: Ramp, seed: number, tiers = 4, snow = false, d = 1) {
  const H = base - top;
  // each pine its own tree: tiers of uneven depth, each reaching further on one side than the other, the stem leaning
  // a pixel or two (pines of one shape stood in a wood as rows of the same triangle)
  const cuts = [0];
  for (let k = 1; k < tiers; k++) cuts.push((k + (hash2(k, 3, seed + 9) - 0.5) * 0.5) / tiers);
  cuts.push(1);
  const reachL = Array.from({ length: tiers }, (_, k) => 1 + (hash2(k, 4, seed + 10) - 0.5) * 0.36),
    reachR = Array.from({ length: tiers }, (_, k) => 1 + (hash2(k, 5, seed + 10) - 0.5) * 0.36);
  const lean = (hash2(seed, 6, 11) - 0.5) * 3;
  // the tier at a row, and in `tierT` how far down it the row is
  let tierT = 0;
  const tierOf = (yy: number) => {
    const t = (yy - top) / H;
    let k = 0;
    while (k < tiers - 1 && t >= cuts[k + 1]) k++;
    tierT = (t - cuts[k]) / (cuts[k + 1] - cuts[k]);
    return k;
  };
  const axis = (yy: number) => cx + lean * (1 - (yy - top) / H);
  const spread = (k: number, tt: number) => halfW * (0.3 + 0.7 * ((k + 1) / tiers)) * (0.45 + 0.55 * tt) + 0.5;
  const n = ramp.length - 1;
  // a point's colour (art px; at 1× a pixel, as it always was): a ramp step, SNOW_LIT or SNOW_SHADE, or -1 off the tree.
  // (hx, hy) place its noise: the pixel at 1×, at HI the tuft it lies in
  const at = (x: number, y: number, hx: number, hy: number) => {
    // each tier flares at its lower edge, then steps back in
    const tier = tierOf(y),
      tt = tierT;
    const w = spread(tier, tt),
      ax = axis(y);
    const side = x + 0.5 < ax ? reachL[tier] : reachR[tier];
    const u = (x + 0.5 - ax) / Math.max(1, w * side);
    // ragged tips along the hem and flanks; the hem droops at its ends, as boughs do
    if (Math.abs(u) > 1 || (Math.abs(u) > 0.78 && hash2(hx, hy, seed) < 0.45) || (tt > 0.88 && hash2(hx, tier, seed + 2) < 0.3)) return -1;
    // (its upper ends cut back, so each bough's tip hangs below its root)
    if (Math.abs(u) > 0.7 && tt < 0.25 && hash2(hx, tier, seed + 12) < 0.6) return -1;
    // (wider spread than before: under the screen grade a pinewood went blue-grey and soft)
    // (a wider lit flank, its top step catching the light: inside a wood the pines read as one dark
    // wall of streaks)
    let k = u < -0.05 ? 3 : u < 0.35 ? 2 : 0;
    if (tt < 0.4 && u < 0.2) k++;
    if (hash2(hx, hy >> 1, seed + 1) < 0.12) k--;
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
        if (yy < top) return false;
        const k2 = tierOf(yy),
          t2 = tierT;
        const a2 = axis(yy);
        return k2 === tier && Math.abs(x + 0.5 - a2) <= spread(tier, t2) * (x + 0.5 < a2 ? reachL[tier] : reachR[tier]);
      };
      const reach = 0.35 + hash2(tier, 1, seed + 6) * 0.55;
      // (deep at the trunk and thin toward the tips: the boughs sag under it, a hat on each tier)
      const cap = !inTier(y - 1) || !inTier(y - 2) || tt < 0.52 - 0.32 * Math.abs(u) + (hash2(hx >> 1, tier, seed + 7) - 0.5) * 0.14 || (tier === 0 && tt < 0.7);
      if (cap && u < reach && hash2(hx, hy, seed + 5) < (u < 0 ? 0.95 : 0.75)) return u < 0.1 ? SNOW_LIT : SNOW_SHADE;
      k = Math.min(k, 2);
    }
    return Math.max(0, Math.min(n, k));
  };
  const put = (X: number, Y: number, c: number) => p.set(X, Y, c < 0x100 ? ramp[c] : c);
  if (d === 1) {
    for (let y = top; y <= base; y++) {
      const tier = tierOf(y);
      const w = spread(tier, tierT),
        ax = axis(y);
      for (let x = Math.floor(ax - w * 1.2); x <= Math.ceil(ax + w * 1.2); x++) {
        const c = at(x, y, x, y);
        if (c >= 0) put(x, y, c);
      }
    }
    return;
  }
  // At d texels an art pixel the boughs are tufts of needles, each a few texels long and half as deep: a tuft takes
  // the light of the tree where it hangs, a step up along its top on the lit flank, a step down along its underside
  // where it overhangs the next. The tree's ragged tips, its hem and its flanks fall tuft by tuft (drawn texel by
  // texel they ruled the wood with combed lines, and strands of needles read as knitting).
  const SX = 7,
    SY = 3.5;
  const x0 = Math.floor((cx - halfW * 1.3 - Math.abs(lean)) * d),
    x1 = Math.ceil((cx + halfW * 1.3 + Math.abs(lean)) * d),
    y0 = top * d,
    y1 = (base + 1) * d;
  // the tufts hang along boughs that droop from the stem: their rows fall away from the axis (row L, in texels)
  const DROOP = 0.38;
  // each tuft's middle (x, and its row L) and its tone once known (-2 not yet)
  const ia = Math.floor(x0 / SX) - 2,
    ja = Math.floor((y0 - DROOP * (x1 - x0)) / SY) - 2,
    ni = Math.ceil(x1 / SX) + 2 - ia,
    nj = Math.ceil(y1 / SY) + 2 - ja;
  const tx = new Float32Array(ni * nj),
    tl = new Float32Array(ni * nj),
    tone = new Int32Array(ni * nj).fill(-2);
  for (let j = 0; j < nj; j++)
    for (let i = 0; i < ni; i++) {
      const I = i + ia,
        J = j + ja;
      tx[j * ni + i] = (I + 0.5 + (hash2(I, J, seed + 20) - 0.5) * 0.7 + (J & 1) * 0.5) * SX;
      tl[j * ni + i] = (J + 0.5 + (hash2(I, J, seed + 21) - 0.5) * 0.6) * SY;
    }
  for (let Y = y0; Y < y1; Y++)
    for (let X = x0; X < x1; X++) {
      const sx = (axis((Y + 0.5) / d - 0.5) + 0.5) * d,
        L = Y - DROOP * Math.abs(X + 0.5 - sx);
      const i0 = Math.floor(X / SX) - ia,
        j0 = Math.floor(L / SY) - ja;
      let d1 = 1e9,
        d2 = 1e9,
        b = 0,
        ex = 0,
        ey = 0;
      for (let j = j0 - 1; j <= j0 + 1; j++)
        for (let i = i0 - 1; i <= i0 + 1; i++) {
          const t = j * ni + i;
          const qx = (X + 0.5 - tx[t]) / (SX / SY),
            qy = L + 0.5 - tl[t];
          const dd = Math.sqrt(qx * qx + qy * qy);
          if (dd < d1) (d2 = d1), (d1 = dd), (b = t), (ex = qx), (ey = qy);
          else if (dd < d2) d2 = dd;
        }
      const bi = (b % ni) + ia,
        bj = ((b / ni) | 0) + ja;
      const c = at((X + 0.5) / d - 0.5, (Y + 0.5) / d - 0.5, bi, bj);
      if (c < 0) continue;
      if (c >= 0x100) {
        put(X, Y, c);
        continue;
      }
      // the tuft's own light, where its middle hangs (or the texel's, if its middle is off the tree)
      if (tone[b] === -2) tone[b] = at(tx[b] / d - 0.5, (tl[b] + DROOP * Math.abs(tx[b] - sx)) / d - 0.5, bi, bj);
      const ct = tone[b];
      let k = ct < 0 || ct >= 0x100 ? c : ct;
      // (lit along its top only where the tree is lit: a cap on every tuft striped the pinewood like brickwork)
      if (ey < -SY * 0.25 && ex < SY * 0.4 && k >= 2 && k < n) k++;
      else if (ey > SY * 0.25 && d2 - d1 < 1) k--;
      put(X, Y, Math.max(0, Math.min(n, k)));
    }
}

/** A dead tree's limbs, in art pixels from its foot: [x0, y0, x1, y1], the two main forks first. */
const DEAD_LIMBS: [number, number, number, number][] = [
  [0, -13, -6, -21],
  [0, -12, 6, -22],
  [-3, -17, -8, -18],
  [3, -17, 2, -25],
  [5, -20, 9, -21],
];

/** Bare branches for a dead tree: a forked trunk with a few crooked limbs. */
function deadTree(p: Pix, cx: number, foot: number, ramp: Ramp) {
  trunk(p, cx, foot, 14, 3, ramp);
  for (const [x0, y0, x1, y1] of DEAD_LIMBS) {
    p.line(cx + x0, foot + y0, cx + x1, foot + y1, ramp[1]);
    p.line(cx + x0 - 1, foot + y0, cx + x1 - 1, foot + y1, ramp[2]);
  }
}

/**
 * `deadTree` at HI: the trunk as `trunkHi` draws it, the limbs tapering from the trunk out, each ending in a fork of
 * twigs, and a snapped stub or two. Doubled from 1× (or PixelLab's 2×), every lone snag on the other themes was a
 * flat fork in 6 px steps beside 4× woods (director r31).
 */
function deadTreeHi(q: Pix, cx: number, foot: number, ramp: Ramp) {
  trunkHi(q, cx, foot, 14, 3, ramp, 66);
  DEAD_LIMBS.forEach(([x0, y0, x1, y1], i) => {
    const main = i < 2;
    limbHi(q, cx + x0, foot + y0, cx + x1, foot + y1, main ? HI * 2 : HI * 1.2, main ? HI * 0.7 : HI * 0.45, ramp);
    // twigs off the tip, splayed either side of the limb's own line
    const a = Math.atan2(y1 - y0, x1 - x0),
      len = main ? 2.6 : 2;
    for (const side of [-1, 1]) {
      const b = a + side * (0.45 + hash2(i, side, 67) * 0.35),
        l = len * (0.7 + hash2(i, side, 68) * 0.5);
      limbHi(q, cx + x1, foot + y1, cx + x1 + Math.cos(b) * l, foot + y1 + Math.sin(b) * l, HI * 0.45, HI * 0.3, ramp);
    }
  });
  // snapped stubs low on the trunk, where limbs broke off
  limbHi(q, cx + 1, foot - 7, cx + 3, foot - 8, HI * 0.9, HI * 0.6, ramp);
  limbHi(q, cx - 1, foot - 10, cx - 2.5, foot - 11.5, HI * 0.7, HI * 0.5, ramp);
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
  // and a fringe of small leafy lumps, unevenly spaced, so the outline is a run of bumps of every size, not a
  // circle's (lower on the crown: they sit under the masses)
  const m = 5 + Math.floor(hash2(seed, 2, 7) * 4);
  for (let i = 0; i < m; i++) {
    const a = ((i + hash2(seed, i, 11) * 0.9) / m) * Math.PI * 2 + 0.4;
    const d = r * (0.66 + hash2(seed, i, 12) * 0.14);
    out.push([cx + Math.cos(a) * d * 1.08, cy + Math.sin(a) * d * 0.85, r * (0.22 + hash2(seed, i, 13) * 0.14)]);
  }
  return out;
}

/**
 * One broadleaf tree of radius `r`: crown, and for a lone tree its trunk and shadow. `lift` is how much trunk
 * shows under the crown (a sapling's is short); `snow` lays snow on the crown.
 */
function broadleaf(seed: number, r: number, ramp: Ramp, opts: { trunk: boolean; shadow: boolean; snow?: boolean; lift?: number }): Stamp {
  const p = new Pix(W, H);
  const lift = opts.lift ?? 6;
  if (opts.shadow) castShadow(p, AX + 4, AY, r * 0.85, r > 6 ? 3 : 2);
  const under = p.clone();
  const tw = r > 6 ? 3 : 2;
  if (opts.trunk) {
    trunk(p, AX, AY, lift + 3, tw, CANOPY.bark);
    // a fork into the crown, so a lone tree has a silhouette under its leaves
    if (r > 6) {
      p.line(AX - 1, AY - lift - 2, AX - 3, AY - lift - 5, CANOPY.bark[1]);
      p.line(AX + 1, AY - lift - 2, AX + 3, AY - lift - 6, CANOPY.bark[0]);
    }
  }
  const clumps = clumpsFor(seed, r, lift);
  const c = new Pix(W, H);
  crown(c, clumps, ramp, 40 + seed * 7);
  if (opts.snow) snowOn(c, ramp, 50 + seed);
  p.blit(c, 0, 0);
  return {
    pix: p,
    ax: AX,
    ay: AY,
    hi: hiOf(under, (q) => {
      if (opts.trunk) {
        trunkHi(q, AX, AY, lift + 3, tw, CANOPY.bark, seed);
        if (r > 6) {
          limbHi(q, AX - 1, AY - lift - 2, AX - 3, AY - lift - 5, HI * 1.4, HI * 0.7, CANOPY.bark);
          limbHi(q, AX + 1, AY - lift - 2, AX + 3, AY - lift - 6, HI * 1.4, HI * 0.7, CANOPY.bark);
        }
      }
      crownHi(q, clumps, ramp, 40 + seed * 7, opts.snow);
    }),
  };
}

/** A pine: `top` is the spire's row (0 the tallest), `halfW` its spread, `tiers` its boughs. */
function pine(top: number, halfW: number, ramp: Ramp, seed: number, standing: boolean, snow = false, tiers = 4): Stamp {
  const p = new Pix(W, H);
  const stem = top > 14 ? 2 : 4;
  if (standing) castShadow(p, AX + 3, AY, halfW * 0.8, 2.5);
  const under = p.clone();
  if (standing) trunk(p, AX, AY, stem, 2, CANOPY.bark);
  const draw = (q: Pix, d: number) => conifer(q, AX, top, AY - (standing ? stem - 1 : 2), halfW, ramp, seed, tiers, snow, d);
  draw(p, 1);
  return {
    pix: p,
    ax: AX,
    ay: AY,
    hi: hiOf(under, (q) => {
      if (standing) trunkHi(q, AX, AY, stem, 2, CANOPY.bark, seed);
      draw(q, HI);
    }),
  };
}

/** A stamp's `hi`: what lies under the tree (trunk, shadow) our pixels blown up, and `draw` over it at HI. */
export function hiOf(under: Pix, draw: (q: Pix) => void) {
  let hi: Pix | undefined;
  return () => {
    if (hi) return hi;
    hi = new Pix(under.w * HI, under.h * HI);
    for (let y = 0; y < hi.h; y++) for (let x = 0; x < hi.w; x++) hi.px[y * hi.w + x] = under.px[((y / HI) | 0) * under.w + ((x / HI) | 0)];
    draw(hi);
    return hi;
  };
}

/**
 * The crowns' ramps. Under snow a little darker: the winter theme turns a crown's lit greens to snow, and with the
 * snow now laid on the boughs a whole pinewood went one grey; spruce under its own snow reads as a wood. (At 0.68
 * the Winterfold's woods went to ink at 1×, darker than the men walking past them; at 0.72 the 4× crowns' leaves.)
 */
function canopy(snow: boolean) {
  if (!snow) return CANOPY;
  const dim = (r: Ramp) => r.map((c) => (Math.round(((c >> 16) & 255) * 0.9) << 16) | (Math.round(((c >> 8) & 255) * 0.9) << 8) | Math.round((c & 255) * 0.9));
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
  const dead = new Pix(W, H);
  castShadow(dead, AX + 3, AY, 6, 2);
  const underDead = dead.clone();
  deadTree(dead, AX, AY, CANOPY.dead);
  const out: Stamp[] = [
    broadleaf(1, 10, K.broadleaf, { trunk: true, shadow: true, snow }),
    broadleaf(2, 9, K.broadleaf, { trunk: true, shadow: true, snow }),
    broadleaf(3, 11, K.broadleaf, { trunk: true, shadow: true, snow }),
    broadleaf(4, 10, K.autumn, { trunk: true, shadow: true, snow }),
    pine(2, 9, K.conifer, 70, true, snow),
    pine(5, 8, K.conifer, 71, true, snow),
    { pix: dead, ax: AX, ay: AY, hi: hiOf(underDead, (q) => deadTreeHi(q, AX, AY, CANOPY.dead)) },
  ];
  trees.set(snow, out);
  return out;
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
  const crownOf = (seed: number, r: number, ramp: Ramp) => broadleaf(seed, r, ramp, { trunk: false, shadow: false, snow });
  // [top, halfW, tiers]
  const pines = (sizes: number[][], seed: number, ramp: Ramp, standing = false) => sizes.map(([t, w, k], i) => pine(t, w, ramp, seed + i, standing, snow, k ?? 4));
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
    edge: [6, 7, 8, 8, 9].map((r, i) => broadleaf(60 + i, r, i === 3 ? K.olive : K.broadleaf, { trunk: true, shadow: true, snow, lift: r < 8 ? 5 : 6 })),
    edgePine: pines([[6, 8], [9, 7], [12, 6, 3], [3, 9, 5]], 100, K.conifer, true),
    bare: [24, 21, 18, 15].map((h, i) => st(bare(110 + i, h, CANOPY.dead, snow, true))),
    saplings: [
      pine(19, 4, K.conifer, 120, true, snow, 3),
      pine(17, 5, K.conifer, 121, true, snow, 3),
      broadleaf(122, 4, K.broadleaf, { trunk: true, shadow: true, snow, lift: 3 }),
      broadleaf(123, 5, K.olive, { trunk: true, shadow: true, snow, lift: 3 }),
      st(bare(124, 11, CANOPY.dead, snow, true)),
    ],
  };
  woods.set(snow, wood);
  return wood;
}
