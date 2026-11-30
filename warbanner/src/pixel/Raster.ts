/**
 * A tiny native-resolution sprite painter. Forms are blocked in as signed-distance
 * solids (in pixel units), then lit with banded palette ramps, contoured where one
 * form overlaps another, and ink-outlined: the way a pixel artist paints volume,
 * one pixel at a time, without any texture filtering or anti-aliasing.
 */
import { P, type Ramp } from './palette';
import { Pix, hash2 } from './Pix';

export type V3 = [number, number, number];

export interface Mat {
  ramp: Ramp;
  /** Brightness bias in ramp steps. */
  bias?: number;
  /** Surface pattern: ramp-step offset for a local point and normal. */
  tex?: (p: V3, n: V3, w: V3) => number;
  /** Specular strength (metal / wet). */
  gloss?: number;
  /** 0 = full lighting contrast, 1 = flat colour. */
  flat?: number;
  /** Override: fixed ramp index (glowing things). */
  emit?: number;
  /** Contour this material darker against what's behind it (default true). */
  contour?: boolean;
}

export type M3 = number[]; // row-major 3x3

export function rotY(a: number): M3 {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [c, 0, s, 0, 1, 0, -s, 0, c];
}
export function rotX(a: number): M3 {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [1, 0, 0, 0, c, -s, 0, s, c];
}
export function rotZ(a: number): M3 {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}
export function mul(a: M3, b: M3): M3 {
  const o: M3 = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
  return o;
}
export const apply = (m: M3, v: V3): V3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const applyT = (m: M3, v: V3): V3 => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
export const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale3 = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3) => Math.sqrt(dot(a, a));
const norm = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

interface Prim {
  /** Distance in local space. */
  sdf: (q: V3) => number;
  /** World → local. */
  c: V3;
  rot: M3 | null;
  bmin: V3;
  bmax: V3;
  mat: Mat;
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export class Solid {
  prims: Prim[] = [];
  /** Detail pixels plotted after painting (eyes, rivets, emblems). */
  details: { p: V3; c: number; tol: number }[] = [];

  dot(p: V3, c: number, tol = 1.5) {
    this.details.push({ p, c, tol });
    return this;
  }

  private push(c: V3, rot: M3 | null, ext: number, sdf: (q: V3) => number, mat: Mat, extV?: V3) {
    const e: V3 = extV ?? [ext, ext, ext];
    // conservative world bounds: rotate the local box corners
    let bmin: V3 = [1e9, 1e9, 1e9],
      bmax: V3 = [-1e9, -1e9, -1e9];
    for (let i = 0; i < 8; i++) {
      const l: V3 = [i & 1 ? e[0] : -e[0], i & 2 ? e[1] : -e[1], i & 4 ? e[2] : -e[2]];
      const w = add3(c, rot ? apply(rot, l) : l);
      bmin = [Math.min(bmin[0], w[0]), Math.min(bmin[1], w[1]), Math.min(bmin[2], w[2])];
      bmax = [Math.max(bmax[0], w[0]), Math.max(bmax[1], w[1]), Math.max(bmax[2], w[2])];
    }
    this.prims.push({ sdf, c, rot, bmin: add3(bmin, [-0.5, -0.5, -0.5]), bmax: add3(bmax, [0.5, 0.5, 0.5]), mat });
    return this;
  }

  sphere(c: V3, r: number, mat: Mat) {
    return this.push(c, null, r, (q) => len(q) - r, mat);
  }

  ell(c: V3, r: V3, mat: Mat, rot: M3 | null = null) {
    return this.push(
      c,
      rot,
      0,
      (q) => {
        const k0 = len([q[0] / r[0], q[1] / r[1], q[2] / r[2]]);
        const k1 = len([q[0] / (r[0] * r[0]), q[1] / (r[1] * r[1]), q[2] / (r[2] * r[2])]);
        return k1 === 0 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
      },
      mat,
      r,
    );
  }

  box(c: V3, h: V3, mat: Mat, rot: M3 | null = null, round = 0) {
    return this.push(
      c,
      rot,
      0,
      (q) => {
        const dx = Math.abs(q[0]) - h[0] + round,
          dy = Math.abs(q[1]) - h[1] + round,
          dz = Math.abs(q[2]) - h[2] + round;
        const ox = Math.max(dx, 0),
          oy = Math.max(dy, 0),
          oz = Math.max(dz, 0);
        return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(dx, Math.max(dy, dz)), 0) - round;
      },
      mat,
      h,
    );
  }

  /** Tapered capsule between a and b (limbs, horns, tusks). */
  cap(a: V3, b: V3, ra: number, rb: number, mat: Mat) {
    const c = lerp3(a, b, 0.5);
    const ba = sub3(b, a);
    const l2 = dot(ba, ba);
    const half = Math.sqrt(l2) / 2 + Math.max(ra, rb);
    const A = sub3(a, c);
    return this.push(
      c,
      null,
      half,
      (q) => {
        const pa = sub3(q, A);
        const h = clamp(dot(pa, ba) / (l2 || 1), 0, 1);
        const d = len(sub3(pa, scale3(ba, h)));
        return d - (ra + (rb - ra) * h);
      },
      mat,
    );
  }

  /** Flat-capped cylinder (or cone when ra≠rb) between a and b. */
  cyl(a: V3, b: V3, ra: number, mat: Mat, rb = ra) {
    const c = lerp3(a, b, 0.5);
    const ba = sub3(b, a);
    const L = len(ba);
    const ax = norm(ba);
    const A = sub3(a, c);
    const half = L / 2 + Math.max(ra, rb);
    return this.push(
      c,
      null,
      half,
      (q) => {
        const pa = sub3(q, A);
        const t = dot(pa, ax);
        const radial = len(sub3(pa, scale3(ax, t)));
        const r = ra + (rb - ra) * clamp(t / (L || 1), 0, 1);
        const dr = radial - r;
        const dy = Math.abs(t - L / 2) - L / 2;
        const ox = Math.max(dr, 0),
          oy = Math.max(dy, 0);
        return Math.min(Math.max(dr, dy), 0) + Math.sqrt(ox * ox + oy * oy);
      },
      mat,
    );
  }

  /** Gable roof: eaves at c.y, ridge along local x, height h. */
  roof(c: V3, hx: number, hz: number, h: number, mat: Mat, rot: M3 | null = null) {
    const k = Math.sqrt(h * h + hz * hz);
    return this.push(
      c,
      rot,
      0,
      (q) => {
        const y = q[1];
        const bx = Math.abs(q[0]) - hx,
          by = Math.abs(y - h / 2) - h / 2;
        const slope = (Math.abs(q[2]) * h + y * hz - h * hz) / k;
        return Math.max(bx, by, slope);
      },
      mat,
      [hx, h, hz],
    );
  }

  /** Four-sided (hip/pyramid) roof. */
  hip(c: V3, hx: number, hz: number, h: number, mat: Mat, rot: M3 | null = null) {
    const kx = Math.sqrt(h * h + hx * hx),
      kz = Math.sqrt(h * h + hz * hz);
    return this.push(
      c,
      rot,
      0,
      (q) => {
        const y = q[1];
        const by = Math.abs(y - h / 2) - h / 2;
        const sx = (Math.abs(q[0]) * h + y * hx - h * hx) / kx;
        const sz = (Math.abs(q[2]) * h + y * hz - h * hz) / kz;
        return Math.max(by, sx, sz);
      },
      mat,
      [hx, h, hz],
    );
  }

  /** Cone (pointed) standing on c. */
  cone(c: V3, r: number, h: number, mat: Mat) {
    return this.cyl(c, add3(c, [0, h, 0]), r, mat, 0.01);
  }

  torus(c: V3, R: number, r: number, mat: Mat, rot: M3 | null = null) {
    return this.push(
      c,
      rot,
      0,
      (q) => {
        const xz = Math.sqrt(q[0] * q[0] + q[2] * q[2]) - R;
        return Math.sqrt(xz * xz + q[1] * q[1]) - r;
      },
      mat,
      [R + r, r, R + r],
    );
  }

  /** Cut every solid so far off above world height h (half-built walls). */
  clipAbove(h: number) {
    for (const p of this.prims) {
      const f = p.sdf,
        c = p.c,
        rot = p.rot;
      p.sdf = (q) => {
        const wy = c[1] + (rot ? rot[3] * q[0] + rot[4] * q[1] + rot[5] * q[2] : q[1]);
        return Math.max(f(q), wy - h);
      };
      p.bmax = [p.bmax[0], Math.min(p.bmax[1], h + 0.5), p.bmax[2]];
    }
    return this;
  }

  /** Arbitrary distance function in local space with an explicit half-extent. */
  custom(c: V3, ext: V3, sdf: (q: V3) => number, mat: Mat, rot: M3 | null = null) {
    return this.push(c, rot, 0, sdf, mat, ext);
  }
}

/** Camera: screen right/up axes and the ray direction into the scene. */
export interface View {
  R: V3;
  U: V3;
  D: V3;
  L: V3;
}

/** Orthographic view looking down at `pitch` radians (units, props). */
export function orthoView(pitch: number): View {
  const D: V3 = [0, -Math.sin(pitch), -Math.cos(pitch)];
  const U: V3 = [0, Math.cos(pitch), -Math.sin(pitch)];
  return { R: [1, 0, 0], U, D, L: norm([-0.6, 0.85, 0.5]) };
}
/** The map's own oblique projection: ground 1:1, verticals full height (buildings). */
export function obliqueView(): View {
  return { R: [1, 0, 0], U: [0, 1, 0], D: norm([0, -1, -1]), L: norm([-0.55, 0.8, 0.45]) };
}

export interface Raster {
  pix: Pix;
  depth: Float32Array;
  /** Screen pixel of a model-space point. */
  project: (p: V3) => [number, number, number];
  /** Plot a detail pixel if the point is visible. */
  mark: (p: V3, c: number, tol?: number) => void;
}

/**
 * Paint a solid into a w×h sprite; (ax, ay) is the pixel where the model origin lands.
 */
export function paint(s: Solid, view: View, w: number, h: number, ax: number, ay: number, opts: { outline?: number | null; contour?: number; shadow?: [number, number] } = {}): Raster {
  const { R, U, D, L } = view;
  // solve p = u R + v U + t D
  const m: M3 = [R[0], U[0], D[0], R[1], U[1], D[1], R[2], U[2], D[2]];
  const inv = invert(m);
  const toUVT = (p: V3) => apply(inv, p);
  const n = w * h;
  const depth = new Float32Array(n).fill(1e9);
  const mat = new Int16Array(n).fill(-1);
  const nrm = new Float32Array(n * 3);
  const loc = new Float32Array(n * 3);
  const wpos = new Float32Array(n * 3);
  const T = 400;

  s.prims.forEach((pr, pi) => {
    let u0 = 1e9,
      u1 = -1e9,
      v0 = 1e9,
      v1 = -1e9;
    for (let i = 0; i < 8; i++) {
      const p: V3 = [i & 1 ? pr.bmax[0] : pr.bmin[0], i & 2 ? pr.bmax[1] : pr.bmin[1], i & 4 ? pr.bmax[2] : pr.bmin[2]];
      const [u, v] = toUVT(p);
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
    const x0 = Math.max(0, Math.floor(ax + u0 - 1)),
      x1 = Math.min(w - 1, Math.ceil(ax + u1 + 1));
    const y0 = Math.max(0, Math.floor(ay - v1 - 1)),
      y1 = Math.min(h - 1, Math.ceil(ay - v0 + 1));
    const inv3 = pr.rot;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const u = x + 0.5 - ax,
          v = ay - (y + 0.5);
        const o: V3 = [u * R[0] + v * U[0] - D[0] * T, u * R[1] + v * U[1] - D[1] * T, u * R[2] + v * U[2] - D[2] * T];
        // slab test against the world bounds
        let t0 = 0,
          t1 = 1e9;
        let miss = false;
        for (let k = 0; k < 3; k++) {
          if (Math.abs(D[k]) < 1e-6) {
            if (o[k] < pr.bmin[k] || o[k] > pr.bmax[k]) miss = true;
            continue;
          }
          let a = (pr.bmin[k] - o[k]) / D[k],
            b = (pr.bmax[k] - o[k]) / D[k];
          if (a > b) [a, b] = [b, a];
          t0 = Math.max(t0, a);
          t1 = Math.min(t1, b);
        }
        if (miss || t0 > t1) continue;
        const idx = y * w + x;
        if (t0 > depth[idx]) continue;
        const local = (t: number): V3 => {
          const q: V3 = [o[0] + D[0] * t - pr.c[0], o[1] + D[1] * t - pr.c[1], o[2] + D[2] * t - pr.c[2]];
          return inv3 ? applyT(inv3, q) : q;
        };
        let t = t0,
          hit = false;
        for (let i = 0; i < 64 && t <= t1; i++) {
          const d = pr.sdf(local(t));
          if (d < 0.02) {
            hit = true;
            break;
          }
          t += Math.max(d * 0.9, 0.03);
        }
        if (!hit || t >= depth[idx]) continue;
        const q = local(t);
        const e = 0.05;
        const nl = norm([
          pr.sdf([q[0] + e, q[1], q[2]]) - pr.sdf([q[0] - e, q[1], q[2]]),
          pr.sdf([q[0], q[1] + e, q[2]]) - pr.sdf([q[0], q[1] - e, q[2]]),
          pr.sdf([q[0], q[1], q[2] + e]) - pr.sdf([q[0], q[1], q[2] - e]),
        ]);
        const nw = inv3 ? apply(inv3, nl) : nl;
        depth[idx] = t;
        mat[idx] = pi;
        nrm.set(nw, idx * 3);
        loc.set(q, idx * 3);
        wpos.set([o[0] + D[0] * t, o[1] + D[1] * t, o[2] + D[2] * t], idx * 3);
      }
  });

  // light → ramp step per pixel
  const step = new Int16Array(n).fill(-1);
  const H = norm(sub3(L, D));
  for (let i = 0; i < n; i++) {
    if (mat[i] < 0) continue;
    const pr = s.prims[mat[i]];
    const M = pr.mat;
    const r = M.ramp;
    if (M.emit !== undefined) {
      step[i] = M.emit;
      continue;
    }
    const nn: V3 = [nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]];
    const lam = Math.max(0, dot(nn, L));
    const flat = M.flat ?? 0;
    let v = 0.12 + 0.72 * (lam * (1 - flat) + 0.55 * flat);
    // sky fill from above
    v += Math.max(0, nn[1]) * 0.08;
    let st = Math.floor(v * (r.length - 0.01)) + (M.bias ?? 0);
    if (M.gloss) {
      const sp = Math.pow(Math.max(0, dot(nn, H)), 24) * M.gloss;
      if (sp > 0.45) st += 2;
      else if (sp > 0.18) st += 1;
    }
    if (M.tex) st += M.tex([loc[i * 3], loc[i * 3 + 1], loc[i * 3 + 2]], nn, [wpos[i * 3], wpos[i * 3 + 1], wpos[i * 3 + 2]]);
    step[i] = st;
  }

  // contour where a nearer form overlaps a farther one
  const thr = opts.contour ?? 2.2;
  const darken = new Uint8Array(n);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mat[i] < 0) continue;
      const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
      for (const j of nb) {
        if (j < 0 || mat[j] < 0) continue;
        if (s.prims[mat[j]].mat.contour === false) continue;
        if (depth[j] < depth[i] - thr) {
          darken[i] = 2;
          break;
        }
        if (mat[j] !== mat[i] && s.prims[mat[j]].mat.ramp !== s.prims[mat[i]].mat.ramp && depth[j] < depth[i] - 0.6) darken[i] = Math.max(darken[i], 1);
      }
    }

  const pix = new Pix(w, h);
  for (let i = 0; i < n; i++) {
    if (mat[i] < 0) continue;
    const r = s.prims[mat[i]].mat.ramp;
    let st = step[i] - darken[i] * (darken[i] === 2 ? 1 : 1);
    if (darken[i] === 2) st -= 1;
    const c = st < 0 ? P.ink : r[clamp(st, 0, r.length - 1)];
    pix.px[i] = c | 0x1000000;
  }
  if (opts.outline !== null) pix.outline(opts.outline ?? P.ink);

  // cast a dithered shadow onto the ground (light from the upper left)
  if (opts.shadow) {
    const [kx, kz] = opts.shadow;
    const sh = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (mat[i] < 0) continue;
      const py = wpos[i * 3 + 1];
      if (py < 0.8) continue;
      const g: V3 = [wpos[i * 3] + py * kx, 0, wpos[i * 3 + 2] + py * kz];
      const [u, v] = toUVT(g);
      const x = Math.floor(ax + u),
        y = Math.floor(ay - v);
      for (let dy = 0; dy < 2; dy++)
        for (let dx = 0; dx < 2; dx++) if (x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h) sh[(y + dy) * w + x + dx] = 1;
    }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (sh[i] && !pix.px[i] && (x + y) % 2 === 0) pix.px[i] = 0x1000000 | 0x0a0c08;
      }
  }

  const project = (p: V3): [number, number, number] => {
    const [u, v, t] = toUVT(p);
    return [Math.floor(ax + u), Math.floor(ay - v), t + T];
  };
  const mark = (p: V3, c: number, tol = 1.5) => {
    const [x, y, t] = project(p);
    if (!pix.inside(x, y)) return;
    const i = y * w + x;
    if (mat[i] >= 0 && depth[i] < t - tol) return;
    pix.set(x, y, c);
  };
  for (const d of s.details) mark(d.p, d.c, d.tol);
  return { pix, depth, project, mark };
}

function invert(m: M3): M3 {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h,
    B = -(d * i - f * g),
    C = d * h - e * g;
  const det = a * A + b * B + c * C;
  const k = 1 / det;
  return [A * k, -(b * i - c * h) * k, (b * f - c * e) * k, B * k, (a * i - c * g) * k, -(a * f - c * d) * k, C * k, -(a * h - b * g) * k, (a * e - b * d) * k];
}

// ---------------------------------------------------------------------------
// Surface patterns (return ramp-step offsets)

/** Courses of irregular stone blocks. */
export const texBricks =
  (bw = 6, bh = 3, seed = 1) =>
  (_p: V3, n: V3, w: V3) => {
    const horiz = Math.abs(n[1]) > 0.7;
    const a = horiz ? w[0] : Math.abs(n[0]) > Math.abs(n[2]) ? w[2] : w[0];
    const b = horiz ? w[2] : w[1];
    const row = Math.floor(b / bh);
    const off = (row & 1) * (bw / 2) + hash2(row, 0, seed) * 2;
    const col = Math.floor((a + off) / bw);
    const fx = (a + off) / bw - col,
      fy = b / bh - row;
    const vary = hash2(col, row, seed) < 0.3 ? -1 : hash2(col, row, seed + 3) > 0.85 ? 1 : 0;
    if (fy < 1 / bh) return -2; // mortar under each course
    if (fx < 1 / bw) return -1;
    if (fy > 1 - 1 / bh) return vary + 1; // lit top edge of each block
    return vary;
  };

/** Overlapping shingle rows (roofs): rows run along x, stepping down the slope. */
export const texShingles =
  (rowH = 3, w = 4, seed = 2) =>
  (_p: V3, _n: V3, wp: V3) => {
    const s = wp[1] - wp[2]; // roughly "up the roof" on screen
    const row = Math.floor(s / rowH);
    const off = (row & 1) * (w / 2);
    const col = Math.floor((wp[0] + off) / w);
    const fy = s / rowH - row;
    const fx = (wp[0] + off) / w - col;
    if (fy < 0.34) return -2; // shadow line under the row above
    if (fx < 0.2) return -1;
    return hash2(col, row, seed) < 0.18 ? -1 : hash2(col, row, seed + 1) > 0.9 ? 1 : 0;
  };

/** Straw thatch: streaky vertical strands with ragged courses. */
export const texThatch =
  (seed = 3) =>
  (_p: V3, _n: V3, wp: V3) => {
    const s = wp[1] - wp[2];
    const row = Math.floor(s / 5);
    const strand = hash2(Math.floor(wp[0]), row, seed);
    if ((s / 5 - row) < 0.22 && hash2(Math.floor(wp[0] / 2), row, seed + 9) < 0.7) return -2;
    return strand < 0.25 ? -1 : strand > 0.8 ? 1 : 0;
  };

/** Vertical planks. */
export const texPlanks =
  (pw = 3, seed = 4, horizontal = false) =>
  (_p: V3, n: V3, wp: V3) => {
    const a = horizontal ? wp[1] : Math.abs(n[0]) > Math.abs(n[2]) ? wp[2] : wp[0];
    const col = Math.floor(a / pw);
    if (a / pw - col < 1 / pw) return -1;
    const b = horizontal ? wp[0] : wp[1];
    return hash2(col, Math.floor(b / 9), seed) < 0.2 ? -1 : hash2(col, 7, seed) > 0.82 ? 1 : 0;
  };

/** Rough speckle (plaster, earth, hide). */
export const texSpeckle =
  (amt = 0.15, seed = 5) =>
  (_p: V3, _n: V3, wp: V3) => {
    const h = hash2(Math.floor(wp[0]), Math.floor(wp[1] * 0.7 + wp[2] * 0.7), seed);
    return h < amt ? -1 : h > 1 - amt * 0.6 ? 1 : 0;
  };

/** Chain mail: alternating pixel rings. */
export const texMail = () => (_p: V3, _n: V3, wp: V3) => ((Math.floor(wp[0]) + Math.floor(wp[1] - wp[2])) & 1 ? -1 : 0);
