import { P, TEAM_KEY, TEAM_RAMPS, rgb, type Ramp } from './palette';
import { NEUTRAL } from '../core/defs';

/** A tiny indexed-free pixel canvas: 0 = transparent, otherwise 0x1rrggbb. */
export class Pix {
  readonly px: Uint32Array;
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.px = new Uint32Array(w * h);
  }

  inside(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }
  get(x: number, y: number): number {
    x |= 0;
    y |= 0;
    return this.inside(x, y) ? this.px[y * this.w + x] : 0;
  }
  has(x: number, y: number) {
    return this.get(x, y) !== 0;
  }
  /** Colour without the opacity flag. */
  col(x: number, y: number) {
    return this.get(x, y) & 0xffffff;
  }
  /**
   * Drawing origin: set and clear (and every shape drawn through them) land this far in. A painter that
   * draws on fixed coordinates pads its canvas this way, so a tail or blade past its old edge isn't cut.
   */
  ox = 0;
  oy = 0;
  set(x: number, y: number, c: number) {
    x = (x | 0) + this.ox;
    y = (y | 0) + this.oy;
    if (this.inside(x, y)) this.px[y * this.w + x] = (c & 0xffffff) | 0x1000000;
  }
  clear(x: number, y: number) {
    x = (x | 0) + this.ox;
    y = (y | 0) + this.oy;
    if (this.inside(x, y)) this.px[y * this.w + x] = 0;
  }

  rect(x: number, y: number, w: number, h: number, c: number | ((x: number, y: number) => number | null)) {
    for (let j = Math.max(-this.oy, y | 0); j < Math.min(this.h - this.oy, (y + h) | 0); j++)
      for (let i = Math.max(-this.ox, x | 0); i < Math.min(this.w - this.ox, (x + w) | 0); i++) {
        const v = typeof c === 'number' ? c : c(i, j);
        if (v !== null) this.set(i, j, v);
      }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: number) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0),
      dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1,
      sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: number | ((x: number, y: number, nx: number, ny: number) => number | null)) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx,
          ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny > 1) continue;
        const v = typeof c === 'number' ? c : c(x, y, nx, ny);
        if (v !== null) this.set(x, y, v);
      }
  }

  poly(pts: [number, number][], c: number | ((x: number, y: number) => number | null)) {
    let y0 = 1e9,
      y1 = -1e9;
    for (const p of pts) {
      y0 = Math.min(y0, p[1]);
      y1 = Math.max(y1, p[1]);
    }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const sy = y + 0.5;
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i],
          b = pts[(i + 1) % pts.length];
        if (a[1] <= sy !== b[1] <= sy) xs.push(a[0] + ((sy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) {
          const v = typeof c === 'number' ? c : c(x, y);
          if (v !== null) this.set(x, y, v);
        }
    }
  }

  /** 1px exterior outline (4-connected). `soft` uses a lighter tone on the top-left (lit) side. */
  outline(c = P.ink, soft?: number) {
    const add: [number, number, number][] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.has(x, y)) continue;
        const r = this.has(x + 1, y),
          d = this.has(x, y + 1),
          l = this.has(x - 1, y),
          u = this.has(x, y - 1);
        if (!(r || d || l || u)) continue;
        add.push([x, y, soft !== undefined && (r || d) && !l && !u ? soft : c]);
      }
    // (in canvas pixels, past the drawing origin: through set() a padded canvas's ring landed `ox` off the shape)
    for (const [x, y, v] of add) this.px[y * this.w + x] = (v & 0xffffff) | 0x1000000;
  }

  blit(src: Pix, dx: number, dy: number, flip = false) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const v = src.px[y * src.w + (flip ? src.w - 1 - x : x)];
        if (v) this.px.length && this.inside(dx + x, dy + y) && (this.px[(dy + y) * this.w + dx + x] = v);
      }
  }

  clone() {
    const p = new Pix(this.w, this.h);
    p.px.set(this.px);
    return p;
  }

  /** Stamp ASCII art: each char maps to a colour (or null = skip). */
  stamp(x: number, y: number, rows: string[], key: Record<string, number>, flip = false) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[flip ? row.length - 1 - i : i];
        const v = key[ch];
        if (v !== undefined) this.set(x + i, y + j, v);
      }
    });
  }

  /** Write into an RGBA buffer, swapping the team placeholder ramp for a real one. */
  writeRGBA(out: Uint8ClampedArray, ow: number, ox: number, oy: number, team = 0, alpha = 255) {
    const tr = TEAM_RAMPS[team] ?? TEAM_RAMPS[NEUTRAL];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const v = this.px[y * this.w + x];
        if (!v) continue;
        let c = v & 0xffffff;
        if ((c & 0xfffff0) === 0xff00f0) c = tr[Math.min(tr.length - 1, c & 0xf)];
        const [r, g, b] = rgb(c);
        const o = ((oy + y) * ow + ox + x) * 4;
        out[o] = r;
        out[o + 1] = g;
        out[o + 2] = b;
        out[o + 3] = alpha;
      }
  }

  toCanvas(team = 0, scale = 1): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    const ctx = c.getContext('2d')!;
    const id = ctx.createImageData(this.w, this.h);
    this.writeRGBA(id.data, this.w, 0, 0, team);
    ctx.putImageData(id, 0, 0);
    if (scale === 1) return c;
    const s = document.createElement('canvas');
    s.width = this.w * scale;
    s.height = this.h * scale;
    const sc = s.getContext('2d')!;
    sc.imageSmoothingEnabled = false;
    sc.drawImage(c, 0, 0, s.width, s.height);
    return s;
  }
}

/** Is this colour the team placeholder? */
export const isTeam = (c: number) => (c & 0xfffff0) === 0xff00f0;
export const TEAM = TEAM_KEY;

/** Small deterministic RNG for repeatable art. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** Hash noise in [0,1). */
export function hash2(x: number, y: number, seed = 0) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise. */
export function vnoise(x: number, y: number, seed = 0) {
  const xi = Math.floor(x),
    yi = Math.floor(y);
  const fx = x - xi,
    fy = y - yi;
  const u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, seed),
    b = hash2(xi + 1, yi, seed),
    c = hash2(xi, yi + 1, seed),
    d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x: number, y: number, seed = 0, oct = 3) {
  let s = 0,
    a = 0.5,
    f = 1,
    n = 0;
  for (let i = 0; i < oct; i++) {
    s += vnoise(x * f, y * f, seed + i * 17) * a;
    n += a;
    a *= 0.5;
    f *= 2;
  }
  return s / n;
}

/** Index of a colour within a ramp, or -1. */
export function rampIndex(r: Ramp, c: number) {
  return r.indexOf(c & 0xffffff);
}
