/**
 * Measures the art is held to (tools/audit/rolecheck.mjs reports them, tests/art.test.ts holds the bar), over the
 * frames as drawn at 1×:
 *
 *  - roles: can two of a people's units be told apart? Their idle frames are laid at their feet and compared facing
 *    by facing: `sil` is the silhouette's distance (1 − the overlap of the two shapes over their union), `read` also
 *    counts where both are drawn but in colours far apart (CIELAB ΔE over 25), as the eye reads a figure at 1×.
 *  - buildings: the same two distances between a people's buildings as built, stood on their footprints, and their
 *    `shape`: the silhouettes' distance with size taken out.
 *  - motion: does an action move? The share of a figure's pixels that change from frame to frame (`step`, the
 *    least of a strip's), and the most any frame strays from the pose at rest (`reach`).
 */
import type { Pix } from './Pix';
import type { FrameSet } from './mwUnits';

export interface Drawn {
  frames: Pix[][];
  spec: { w: number; h: number; ax: number; ay: number; frames?: FrameSet[] };
}

const lab = (v: number) => {
  const f = (c: number) => {
    c /= 255;
    return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92;
  };
  const r = f((v >> 16) & 255),
    g = f((v >> 8) & 255),
    b = f(v & 255);
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.9505,
    y = r * 0.2126 + g * 0.7152 + b * 0.0722,
    z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.089;
  const t = (u: number) => (u > 0.008856 ? Math.cbrt(u) : 7.787 * u + 16 / 116);
  return [116 * t(y) - 16, 500 * (t(x) - t(y)), 200 * (t(y) - t(z))];
};
const labCache = new Map<number, number[]>();
const labOf = (v: number) => {
  let l = labCache.get(v);
  if (!l) labCache.set(v, (l = lab(v)));
  return l;
};
const dE = (a: number, b: number) => {
  const p = labOf(a & 0xffffff),
    q = labOf(b & 0xffffff);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

/** Column where each action starts, and its length. */
export function strips(d: Drawn): Record<string, { start: number; n: number }> {
  const out: Record<string, { start: number; n: number }> = {};
  let c = 0;
  for (const s of d.spec.frames ?? []) {
    out[s.action] = { start: c, n: s.n };
    c += s.n;
  }
  return out;
}

const F = 192,
  AX = 96,
  AY = 160;
/** A frame laid in a fixed field with its anchor (the feet) at one point: 0 where empty, else its colour | 1<<24. */
function laid(p: Pix, ax: number, ay: number): Uint32Array {
  const o = new Uint32Array(F * F);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const v = p.px[y * p.w + x];
      const X = AX + x - ax,
        Y = AY + y - ay;
      if (v && X >= 0 && Y >= 0 && X < F && Y < F) o[Y * F + X] = (v & 0xffffff) | 0x1000000;
    }
  return o;
}

/** Two drawings laid at their anchors: the silhouette distance and the read distance. */
export function apart(a: Pix, ax: number, ay: number, b: Pix, bx: number, by: number): { sil: number; read: number } {
  const A = laid(a, ax, ay),
    B = laid(b, bx, by);
  let both = 0,
    any = 0,
    far = 0;
  for (let i = 0; i < A.length; i++) {
    if (!A[i] && !B[i]) continue;
    any++;
    if (A[i] && B[i]) {
      both++;
      if (dE(A[i], B[i]) > 25) far++;
    }
  }
  return any ? { sil: 1 - both / any, read: (any - both + far) / any } : { sil: 0, read: 0 };
}

/** Two units' idle frames, facing by facing: the mean silhouette and read distances. */
export function roleDistance(a: Drawn, b: Drawn): { sil: number; read: number } {
  const ia = strips(a).idle?.start ?? 0,
    ib = strips(b).idle?.start ?? 0;
  const rows = Math.min(a.frames.length, b.frames.length);
  let sil = 0,
    read = 0;
  for (let r = 0; r < rows; r++) {
    const d = apart(a.frames[r][ia], a.spec.ax, a.spec.ay, b.frames[r][ib], b.spec.ax, b.spec.ay);
    sil += d.sil;
    read += d.read;
  }
  return { sil: sil / rows, read: read / rows };
}

/** A drawing's shape whatever its size: its drawn box scaled to 24×24. */
function shapeOf(p: Pix): Uint8Array {
  let x0 = p.w,
    y0 = p.h,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++)
      if (p.px[y * p.w + x]) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
  const o = new Uint8Array(24 * 24);
  if (x1 < 0) return o;
  for (let j = 0; j < 24; j++)
    for (let i = 0; i < 24; i++) {
      const x = x0 + Math.floor(((i + 0.5) * (x1 - x0 + 1)) / 24),
        y = y0 + Math.floor(((j + 0.5) * (y1 - y0 + 1)) / 24);
      o[j * 24 + i] = p.px[y * p.w + x] ? 1 : 0;
    }
  return o;
}

/**
 * Two buildings as built, stood on their footprints' south edges (the canvas's foot), centred; and `shape`, their
 * silhouettes' distance with size taken out (a big tree and a small one are the same tree).
 */
export function buildingDistance(a: Pix, b: Pix): { sil: number; read: number; shape: number } {
  const A = shapeOf(a),
    B = shapeOf(b);
  let both = 0,
    any = 0;
  for (let i = 0; i < A.length; i++) if (A[i] || B[i]) (any++, A[i] && B[i] && both++);
  return { ...apart(a, a.w >> 1, a.h - 1, b, b.w >> 1, b.h - 1), shape: any ? 1 - both / any : 0 };
}

/** The share of two frames' drawn pixels that differ (in presence, or by more than a shade). */
export function change(p: Pix, q: Pix): number {
  let any = 0,
    diff = 0;
  const n = Math.min(p.px.length, q.px.length);
  for (let i = 0; i < n; i++) {
    const a = p.px[i],
      b = q.px[i];
    if (!a && !b) continue;
    any++;
    if (!a || !b || dE(a, b) > 12) diff++;
  }
  return any ? diff / any : 0;
}

/** The least change between two frames with the second moved up to two pixels any way: a pose, not a place. */
export function poseChange(p: Pix, q: Pix): number {
  let best = Infinity;
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      let any = 0,
        diff = 0;
      for (let y = 0; y < p.h; y++)
        for (let x = 0; x < p.w; x++) {
          const a = p.px[y * p.w + x],
            X = x + dx,
            Y = y + dy;
          const b = X >= 0 && Y >= 0 && X < q.w && Y < q.h ? q.px[Y * q.w + X] : 0;
          if (!a && !b) continue;
          any++;
          if (!a || !b || dE(a, b) > 12) diff++;
        }
      best = Math.min(best, any ? diff / any : 0);
    }
  return best;
}

export interface Motion {
  /** Distinct poses in the strip: runs of frames that change by less than `hold` from one to the next count once. */
  poses: number;
  /** Most any frame strays from the pose at rest. */
  reach: number;
  /** How far its first frame is from the pose at rest, moved or not (a death that starts standing). */
  first: number;
}

/** An action's motion in one facing. */
export function motion(d: Drawn, row: number, action: string, hold = 0.06): Motion | null {
  const s = strips(d),
    st = s[action],
    idle = s.idle;
  if (!st || !idle) return null;
  const fr = d.frames[row],
    rest = fr[idle.start];
  let poses = 1,
    reach = 0;
  for (let i = 0; i < st.n; i++) {
    const p = fr[st.start + i];
    reach = Math.max(reach, change(rest, p));
    if (i > 0 && change(fr[st.start + i - 1], p) >= hold) poses++;
  }
  return { poses, reach, first: poseChange(rest, fr[st.start]) };
}

/** Each people's own fighting roster: the nine kinds every people fields and its champions and specials. */
const CORE = ['worker', 'melee', 'ranged', 'cavalry', 'siege', 'caster', 'air', 'sapper', 'scout'];
export const ROSTER: Record<string, string[]> = {
  crown: [...CORE, 'lionknight', 'longbow'],
  horn: [...CORE, 'oldtusk', 'borrowed'],
  wild: [...CORE, 'warden', 'priestess'],
  well: [...CORE, 'councillor'],
  coin: [...CORE, 'lairbreaker', 'captain', 'ribald'],
  rime: [...CORE, 'wearer', 'hand', 'hild'],
};

/** The bar, tuned by eye on round 7's worst cases (docs/ART-AUDIT.md §20). tools/audit/rolecheck.mjs reads it too. */
export const BAR = { sil: 0.3, read: 0.45, poses: 3, reach: 0.2, first: 0.15, idle: 0.03, bsil: 0.25, bread: 0.45, bshape: 0.15 };

/**
 * Pairs passed by eye under the bar, each with its reason: a judge's call, not a loosened bar.
 * (The Empire's Mining Camp is the shared grey gold crag under its headframe; the hall is thatch and a bell frame.)
 */
export const PASSED_BY_EYE = new Set(['crown building mineworks ~ hall']);
