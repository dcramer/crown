/**
 * Bespoke ships for both factions, drawn with the paper-doll kit on a 48×48 canvas
 * anchored at the hull centre (24, 30).
 *
 * Each ship is described once in ship space (u along the keel from the stern, c across
 * the beam, z up from the waterline) and projected into the game's top-down 3/4 view:
 * the ground plane is not foreshortened and heights rise up the screen, so a hull is
 * its waterline footprint extruded by its freeboard and only south faces show.
 * Views: down (bow toward the viewer), up (bow away), side (facing right; left is
 * mirrored). Foam, muzzle flashes and smoke are laid on top after shading.
 */
import type { Faction, UnitKey } from '../core/defs';
import { Doll, R, part, type Mats, type Ramp, type View } from './doll';
import { Pix } from './Pix';
import { flipX, teamed, tint } from './mw';
import type { FrameSet, MWFrames } from './mwUnits';

export type ShipKey = 'tanker' | 'destroyer' | 'transport' | 'battleship' | 'submarine';
const SHIP_KEYS: readonly UnitKey[] = ['tanker', 'destroyer', 'transport', 'battleship', 'submarine'];
export const isShipKey = (k: UnitKey): k is ShipKey => SHIP_KEYS.includes(k);

const N = 48;
const AX = 24,
  AY = 30;
/** Keel length in the down/up views relative to the side view: the canvas is only 48 tall. */
const KV = 0.74;

/** Same layout as the figure sheets: idle 1, walk 4, attack 4, die 3. */
const SETS: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];
const DIR8: ('down' | 'up' | 'right' | 'left')[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];

// overlay colours, all from the pack ramps
const WHITE = R.steel[3],
  FOAM = R.steel[2],
  SMOKE = R.steel[1],
  SMOKE_D = R.iron[1],
  FIRE = R.gold[2],
  FIRE_HI = R.gold[3];

/** Same colours, separate material: neighbouring planks/logs get their own lit and shaded edges. */
const alt = (r: Ramp): Ramp => [...r];
/** One ramp step darker (backs of sails, far-side parts). */
const dim = (r: Ramp): Ramp => [r[0], r[0], r[1], r[2]];

// ---------------------------------------------------------------------------
// drawing surface

type Pt = [number, number];

/** A 48×48 char grid in canvas coordinates, turned into a kit part. */
class Sk {
  g: string[][] = Array.from({ length: N }, () => Array<string>(N).fill('.'));
  dot(x: number, y: number, ch: string) {
    x = Math.round(x);
    y = Math.round(y);
    if (ch !== '.' && x >= 0 && y >= 0 && x < N && y < N) this.g[y][x] = ch;
    return this;
  }
  fill(x: number, y: number, w: number, h: number, ch: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, ch);
    return this;
  }
  /** Rows of chars with their top-left at (x, y); '.' is skipped. */
  stamp(x: number, y: number, rows: string[], flip = false) {
    rows.forEach((r, j) => {
      for (let i = 0; i < r.length; i++) this.dot(x + i, y + j, r[flip ? r.length - 1 - i : i]);
    });
    return this;
  }
  line(x0: number, y0: number, x1: number, y1: number, ch: string, thick = 1) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const steep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
    const dx = Math.abs(x1 - x0),
      dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1,
      sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.dot(x0, y0, ch);
      if (thick > 1) this.dot(steep ? x0 + 1 : x0, steep ? y0 : y0 + 1, ch);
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
    return this;
  }
  /** Scanline polygon fill; `ch` may vary per pixel. */
  poly(pts: Pt[], ch: string | ((x: number, y: number) => string)) {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const sy = y + 0.5;
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i],
          b = pts[(i + 1) % pts.length];
        if (a[1] <= sy !== b[1] <= sy) xs.push(a[0] + ((sy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.dot(x, y, typeof ch === 'string' ? ch : ch(x, y));
    }
    return this;
  }
  part() {
    return part(0, 0, ...this.g.map((r) => r.join('')));
  }
}

// ---------------------------------------------------------------------------
// ship space → screen

interface Hull {
  /** Keel length (side view), beam and midship freeboard, in pixels. */
  len: number;
  beam: number;
  free: number;
  /** Fraction of the length that tapers to the bow / stern, and the taper's superellipse power (1 = straight V, 2 = round). */
  bow: number;
  bowK: number;
  stern: number;
  sternK: number;
  /** Extra freeboard at the bow / stern tips. */
  sheer?: number;
  sternSheer?: number;
  /** Custom footprint (ragged log rafts). */
  inside?: (u: number, c: number, g: Geo) => boolean;
  /** Custom height per cell (the turtle's dome). */
  height?: (u: number, c: number, g: Geo) => number;
}

class Geo {
  readonly len: number;
  /** Waterline footprint in screen space, filled in when the hull is drawn. */
  readonly foot = new Uint8Array(N * N);
  constructor(
    readonly v: View,
    readonly H: Hull,
  ) {
    this.len = v === 'side' ? H.len : Math.round((H.len * KV) / 2) * 2;
  }
  get side() {
    return this.v === 'side';
  }
  u(t: number) {
    return Math.round(t * (this.len - 1));
  }
  /** Half-beam (pixels each side of the keel) at keel position u. */
  half(u: number): number {
    const t = u / (this.len - 1),
      H = this.H;
    let s = 1;
    if (t > 1 - H.bow) s = 1 - Math.pow((t - 1 + H.bow) / H.bow, H.bowK);
    else if (t < H.stern) s = 1 - Math.pow((H.stern - t) / H.stern, H.sternK);
    if (s <= 0) return 0;
    const k = t > 0.5 ? H.bowK : H.sternK;
    return Math.max(1, Math.round((H.beam / 2) * Math.pow(s, 1 / k)));
  }
  /** Freeboard at keel position u, with sheer rising to the tips. */
  free(u: number) {
    const t = u / (this.len - 1),
      H = this.H;
    const b = Math.max(0, (t - 0.7) / 0.3),
      s = Math.max(0, (0.3 - t) / 0.3);
    return H.free + Math.round((H.sheer ?? 0) * b * b + (H.sternSheer ?? 0) * s * s);
  }
  /** Screen x and ground y of ship cell (u, c). */
  at(u: number, c: number): Pt {
    const L = this.len;
    if (this.v === 'side') return [AX - L / 2 + u, AY + c];
    if (this.v === 'down') return [AX + c, AY - L / 2 + u];
    return [AX + c, AY + L / 2 - 1 - u];
  }
  /** Screen point of keel fraction t, beam offset c, height z. */
  p(t: number, c: number, z: number): Pt {
    const [x, y] = this.at(this.u(t), c);
    return [x, y - z];
  }
  /** Painter's depth: ground y (further south = nearer = drawn later). */
  depth(t: number, c = 0) {
    return this.at(this.u(t), c)[1];
  }
  /** The tallest z a mast at t may reach and stay on the canvas. */
  lim(t: number, z: number) {
    return Math.min(z, this.depth(t, -1) - 2);
  }
}

type Draw = (sk: Sk) => void;
/** One part of the ship: its own kit group, so parts are inked apart. */
interface El {
  d: number;
  f: Draw;
  m?: Mats;
}
interface Gun {
  x: number;
  y: number;
  dx: number;
  dy: number;
}
interface Out {
  els: El[];
  guns: Gun[];
  smoke: Pt[];
  /** Where jaws snap shut (splash on attack). */
  bite?: Pt[];
}
/** Pose: `ph` alternates oars, flags and flames; `gun` is the attack frame (jaws open on 1–2). */
interface St {
  ph: number;
  gun: number;
}
interface Def {
  hull: Hull;
  mats: Mats;
  /** Rides low: water laps along its sides in every frame. */
  low?: boolean;
  build: (g: Geo, st: St) => Out;
}

type SideFn = (k: number, z1: number, u: number, c: number) => string;
type TopFn = (u: number, c: number, edge: boolean) => string;

/** Extrude cells (u, c) from z0 up to their height, south faces showing; records the hull footprint. */
function extrude(g: Geo, cells: Pt[], z0: (u: number, c: number) => number, z1: (u: number, c: number) => number, side: SideFn, top: TopFn, foot = false): Draw {
  return (sk) => {
    const key = (u: number, c: number) => u * 128 + c + 64;
    const has = new Set(cells.map(([u, c]) => key(u, c)));
    const order = [...cells].sort((a, b) => g.at(a[0], a[1])[1] - g.at(b[0], b[1])[1]);
    for (const [u, c] of order) {
      const [x, y] = g.at(u, c);
      if (foot && x >= 0 && y >= 0 && x < N && y < N) g.foot[y * N + x] = 1;
      const lo = z0(u, c),
        hi = z1(u, c);
      for (let k = 0; k < hi - lo; k++) sk.dot(x, y - lo - k, side(k, hi - lo, u, c));
      const edge = !has.has(key(u - 1, c)) || !has.has(key(u + 1, c)) || !has.has(key(u, c - 1)) || !has.has(key(u, c + 1));
      sk.dot(x, y - hi, top(u, c, edge));
    }
  };
}

function hullCells(g: Geo, inset = 0, t0 = 0, t1 = 1): Pt[] {
  const out: Pt[] = [];
  for (let u = g.u(t0); u <= g.u(t1); u++) {
    const hb = g.half(u) - inset;
    for (let c = -hb; c < hb; c++) if (!g.H.inside || g.H.inside(u, c, g)) out.push([u, c]);
  }
  return out;
}

function hull(g: Geo, side: SideFn, top: TopFn): El {
  const h = g.H.height;
  return { d: -1e3, f: extrude(g, hullCells(g), () => 0, h ? (u, c) => h(u, c, g) : (u) => g.free(u), side, top, true) };
}

/** A raised block on deck (castle, cabin, tower) following the hull outline, `inset` px in from the side. */
function deckBox(g: Geo, t0: number, t1: number, inset: number, rise: number, side: SideFn, top: TopFn, cw?: number): Draw {
  let cells = hullCells(g, inset, t0, t1);
  if (cw !== undefined) cells = cells.filter(([, c]) => c >= -cw && c < cw);
  const base = Math.max(...cells.map(([u]) => g.free(u)));
  return extrude(g, cells, () => base, () => base + rise, side, top);
}

/** Deck planks along the keel, with a rim. */
const planks =
  (rim = 'r', d = 'd', a = 'a') =>
  (_u: number, c: number, edge: boolean) =>
    edge ? rim : ((c + 32) >> 1) & 1 ? d : a;

function mast(g: Geo, t: number, z0: number, z1: number, ch = 'm'): Draw {
  return (sk) => {
    const [x, y] = g.at(g.u(t), g.side ? 0 : -1);
    sk.fill(x, y - z1, 2, z1 - z0, ch);
  };
}

type Paint = (i: number, j: number, w: number, h: number) => string;
/** The outer columns of a sail fall into shade as it bellies out. */
const rim = (i: number, w: number) => i < (w >= 12 ? 2 : 1) || i >= w - (w >= 12 ? 2 : 1);
const plainSail: Paint = (i, _j, w) => (rim(i, w) ? 'u' : 't');

/**
 * A square sail on the mast at t, from zb to zt, `sw` wide when seen face-on. In the
 * side view the yards are braced round, so the sail is a parallelogram whose near
 * edge leans toward the bow.
 */
function squareSail(g: Geo, t: number, zb: number, zt: number, sw: number, paint: Paint = plainSail, billow = 2, yard = 'y'): Draw {
  return (sk) => {
    const [mx, my] = g.at(g.u(t), g.side ? 0 : -1);
    if (g.side) {
      const a = Math.round(sw * 0.3);
      const x0 = mx - a + 1,
        w = 2 * a;
      const dy = (x: number) => Math.round((x - mx - 0.5) * 0.4);
      for (let i = 0; i < w; i++) {
        const x = x0 + i,
          b = Math.round(billow * Math.sin((Math.PI * (i + 0.5)) / w));
        const top = my - zt + dy(x),
          bot = my - zb + dy(x) + b;
        for (let y = top; y <= bot; y++) sk.dot(x, y, paint(i, y - top, w, bot - top + 1));
      }
      for (let x = x0 - 1; x <= x0 + w; x++) sk.dot(x, my - zt + dy(x) - 1, yard);
    } else {
      const x0 = AX - sw / 2;
      for (let i = 0; i < sw; i++) {
        const b = Math.round(billow * Math.sin((Math.PI * (i + 0.5)) / sw));
        const top = my - zt,
          bot = my - zb + b;
        for (let y = top; y <= bot; y++) sk.dot(x0 + i, y, paint(i, y - top, sw, bot - top + 1));
      }
      sk.fill(x0 - 1, my - zt - 1, sw + 2, 1, yard);
    }
  };
}

/** A team streamer flying from (x, y) toward `dir`. */
function pennant(x: number, y: number, dir: number, ph: number, ch = 't'): Draw {
  const pts: Pt[] = ph ? [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 2]] : [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [0, 1], [1, 1], [2, 1], [5, 1]];
  return (sk) => pts.forEach(([i, j]) => sk.dot(x + i * dir, y + j, ch));
}

/** Cannon muzzles sticking out of both sides in the down/up views. */
function sideGuns(g: Geo, ts: number[], z: number, out: Out, els: El[], ch = 'i') {
  for (const t of ts) {
    const u = g.u(t),
      hb = g.half(u);
    const [, y] = g.at(u, 0);
    const xl = AX - hb - 2,
      xr = AX + hb;
    els.push({ d: y + 0.2, f: (sk) => sk.fill(xl, y - z, 2, 1, ch).fill(xr, y - z, 2, 1, ch) });
    out.guns.push({ x: xl - 1, y: y - z, dx: -1, dy: 0 }, { x: xr + 2, y: y - z, dx: 1, dy: 0 });
  }
}

// ---------------------------------------------------------------------------
// shared fittings

const BARREL = ['.ii.', 'izzi', 'bbbb', 'iiii', 'bbbb'];
const CRUDE_BARREL = ['.yy.', 'yzzy', 'bbbb', 'rrrr', 'bbbb'];
const SKULL = ['.nnn.', 'nnnnn', 'nknkn', '.nnn.', '.n.n.'];

/** Barrels standing on deck at (t, c). */
function barrels(g: Geo, spots: Pt[], rows: string[], els: El[]) {
  for (const [t, c] of spots) {
    const u = g.u(t);
    const [x, y] = g.at(u, c);
    const z = g.free(u);
    els.push({ d: y + 0.1, f: (sk) => sk.stamp(x - 1, y - z - rows.length + 1, rows) });
  }
}

/** A small crate on deck, w×w cells and h tall. */
function crate(g: Geo, t: number, c: number, w: number, h: number): El {
  const u0 = g.u(t);
  const cells: Pt[] = [];
  for (let u = u0; u < u0 + w; u++) for (let cc = c; cc < c + w; cc++) cells.push([u, cc]);
  const z0 = g.free(u0);
  const d = Math.max(...cells.map(([u, cc]) => g.at(u, cc)[1]));
  return { d, f: extrude(g, cells, () => z0, () => z0 + h, (k) => (k === h - 1 ? 'y' : 'b'), (_u, _c, e) => (e ? 'y' : 'b')) };
}

/** A pole on deck at (t, c), `h` tall, flying a team pennant (Crown) or a hide banner under a skull (Horn). */
function standard(g: Geo, t: number, c: number, h: number, ph: number, horn: boolean, z0?: number): El {
  const u = g.u(t);
  const [x, yg] = g.at(u, c);
  const top = yg - (z0 ?? g.free(u)) - h;
  return {
    d: yg + 0.2,
    f: (sk) => {
      sk.fill(x, top, 1, h, 'm');
      if (horn) {
        sk.stamp(x - 1, top - 3, ['nnn', 'knk', '.n.']);
        sk.fill(x - 1, top + 1, 6, 1, 'y');
        sk.stamp(x + 1, top + 2, ph ? ['tttt', 'tttt', 'tttt', 'ttt.', '.t.t'] : ['tttt', 'tttt', 'tttt', '.ttt', 't.t.']);
      } else {
        sk.dot(x, top - 1, 'g');
        pennant(x + 1, top, 1, ph)(sk);
      }
    },
  };
}

/** Team sail with a gold cross (the Crown's mark). */
const crossSail: Paint = (i, j, w, h) => {
  if (rim(i, w)) return 'u';
  const cx = Math.floor(w / 2),
    cy = Math.floor(h / 2) - 1;
  if ((i === cx - 1 || i === cx) && j > 1 && j < h - 2) return 'g';
  if (j === cy && i > 2 && i < w - 3) return 'g';
  return 't';
};
/** Vertical team and cloth stripes (the longship). */
const stripeSail: Paint = (i, _j, w) => (i === 0 || i === w - 1 ? 'u' : (i >> 1) & 1 ? 'c' : 't');
/** A torn team sail (the Dreadhulk): holes along the foot. */
const raggedSail: Paint = (i, j, w, h) => {
  if (j === h - 1 && i % 3 !== 0) return '.';
  if (j === h - 2 && i % 5 === 2) return '.';
  return rim(i, w) ? 'u' : 't';
};

// ---------------------------------------------------------------------------
// Crown

const CROWN_MATS = (): Mats => ({
  d: R.wood,
  a: alt(R.wood),
  r: R.fur,
  h: R.fur,
  j: alt(R.fur),
  g: R.gold,
  i: R.iron,
  t: R.team,
  u: dim(R.team),
  m: alt(R.wood),
  y: alt(R.fur),
  c: R.cloth,
  s: R.steel,
  z: R.dark,
  b: alt(R.wood),
  p: R.iron,
  v: alt(R.iron),
  q: R.steel,
});

/** Masts with square sails: [t, deck z, mast top, sails as [zb, zt, side width, face width][]]. */
type Rig = [number, number, number, [number, number, number, number][]];

function rig(g: Geo, rigs: Rig[], els: El[], ph: number, paint: (t: number, i: number) => Paint, depthOf: (t: number) => number = (t) => g.depth(t)) {
  for (const [t, z0, top, sails] of rigs) {
    const d = depthOf(t);
    const zt = g.lim(t, top);
    els.push({ d, f: mast(g, t, z0, zt) });
    sails.forEach(([zb, z1, ws, wv], i) => {
      const zz = g.lim(t, z1);
      if (zz - zb < 3) return;
      els.push({ d: d + (g.v === 'up' ? -0.3 : 0.3) - i * 0.01, f: squareSail(g, t, zb, zz, g.side ? ws : wv, paint(t, i), g.side ? 2 : 3) });
    });
    if (t === rigs[1]?.[0] || rigs.length === 1) {
      const [x, y] = g.p(t, g.side ? 0 : -1, zt);
      els.push({ d: d + 1, f: pennant(x + 2, y, 1, ph) });
    }
  }
}

/** Galleon: three masts of team sails over two rows of gun ports and a gilded stern castle. */
const GALLEON: Def = {
  hull: { len: 40, beam: 16, free: 8, bow: 0.36, bowK: 1.4, stern: 0.1, sternK: 3, sheer: 1 },
  mats: CROWN_MATS(),
  build(g, st) {
    const out: Out = { els: [], guns: [], smoke: [] };
    const els = out.els;
    const S = g.side;
    const ports = [0.24, 0.36, 0.48, 0.6, 0.72];
    const portU = ports.map((t) => g.u(t));
    els.push(
      hull(
        g,
        (k, z1, u) => {
          if (k === z1 - 1) return 'g';
          if (k === 3) return 't';
          if (S && (k === 1 || k === 2 || k === 5 || k === 6) && portU.some((p) => u === p || u === p + 1)) return 'k';
          return 'h';
        },
        planks(),
      ),
    );
    if (S)
      for (const p of portU) {
        const [x, y] = g.at(p, g.half(p) - 1);
        out.guns.push({ x: x + 0.5, y: y - 6, dx: 0, dy: 1 }, { x: x + 0.5, y: y - 2, dx: 0, dy: 1 });
      }
    else sideGuns(g, ports, 5, out, els);

    // stern castle with a gilded rail and windows
    const cd = g.v === 'up' ? g.depth(0) : g.depth(0.1);
    els.push({
      d: cd,
      f: deckBox(
        g,
        0,
        0.2,
        1,
        5,
        (k, _z, u, c) => {
          if (k === 4) return 'g';
          if (k === 1 || k === 2) {
            if (g.v === 'side' && u % 3 === 1) return 'g';
            if (g.v === 'up' && (c + 32) % 3 === 1) return 'g';
            if (g.v === 'down' && (c === -1 || c === 0)) return 'z';
          }
          return 'j';
        },
        planks('g'),
      ),
    });
    const zc = g.free(0) + 5;
    const fz = g.free(g.u(0.5));
    rig(
      g,
      [
        [0.1, zc, 24, [[zc + 3, 22, 10, 8]]],
        [0.5, fz, 29, [[11, 20, 16, 14], [22, 27, 12, 10]]],
        [0.76, fz, 25, [[10, 18, 14, 12], [20, 23, 10, 8]]],
      ],
      els,
      st.ph,
      (t, i) => (t === 0.5 && i === 0 ? crossSail : plainSail),
      (t) => (t === 0.1 ? cd + 0.5 : g.depth(t)),
    );

    // bowsprit, jib and figurehead
    const ub = g.len - 1;
    const [bx, by] = g.at(ub, 0);
    const bz = g.free(ub);
    if (S) {
      const [fx, fy] = g.p(0.76, 0, 23);
      els.push({ d: 40, f: (sk) => sk.poly([[fx + 2, fy + 2], [fx + 2, fy + 10], [bx + 3, by - bz - 4]], 'c').line(bx - 2, by - bz - 1, bx + 3, by - bz - 4, 'm').dot(bx, by - bz + 1, 'g') });
    } else if (g.v === 'up') els.push({ d: by - 1, f: (sk) => sk.fill(23, by - bz - 4, 2, 4, 'm') });
    else els.push({ d: by + 1, f: (sk) => sk.fill(23, by - 3, 2, 2, 'g') });
    return out;
  },
};

/** Cutter: a sleek single-master with a gaff team sail, a cloth jib and a bow gun. */
const CUTTER: Def = {
  hull: { len: 34, beam: 10, free: 5, bow: 0.5, bowK: 1.2, stern: 0.16, sternK: 2.5, sheer: 2 },
  mats: CROWN_MATS(),
  build(g, st) {
    const out: Out = { els: [], guns: [], smoke: [] };
    const els = out.els;
    els.push(hull(g, (k, z1) => (k === z1 - 1 ? 'g' : k === z1 - 2 ? 't' : 'h'), planks()));
    // stern cabin
    els.push({ d: g.depth(0.1), f: deckBox(g, 0.03, 0.2, 2, 3, (k, _z, u, c) => (k === 2 ? 'g' : (g.side ? u === g.u(0.12) : c === -1 || c === 0) && k < 2 ? 'z' : 'j'), planks('g')) });

    const tm = 0.46,
      um = g.u(tm),
      fz = g.free(um);
    const md = g.depth(tm);
    const top = g.lim(tm, 28);
    const [mx, my] = g.at(um, g.side ? 0 : -1);
    els.push({ d: md, f: mast(g, tm, fz, top) });
    els.push({ d: md + 1, f: pennant(mx + 2, my - top, 1, st.ph) });
    const zb = fz + 3;
    if (g.side) {
      // gaff mainsail aft of the mast, peak raised
      els.push({
        d: md + 0.3,
        f: (sk) => {
          const L = 13;
          for (let i = 1; i <= L; i++) {
            const x = mx - i;
            const zt = 21 + Math.round((i * 5) / L);
            for (let z = zb; z <= zt; z++) sk.dot(x, my - z, i === 1 || i === L ? 'u' : 't');
            sk.dot(x, my - zt - 1, 'y');
            sk.dot(x, my - zb + 1, 'y');
          }
        },
      });
      // jib from the masthead to the bowsprit
      const ub = g.len - 1;
      const [bx, by] = g.at(ub, 0);
      const bz = g.free(ub);
      els.push({ d: md + 0.4, f: (sk) => sk.poly([[mx + 3, my - top + 2], [mx + 3, my - zb], [bx + 1, by - bz - 3]], 'c').line(bx - 2, by - bz - 1, bx + 3, by - bz - 3, 'm') });
    } else {
      // the gaff sail swung out over the quarter
      const up = g.v === 'up';
      els.push({
        d: md + (up ? -0.3 : 0.3),
        f: (sk) => {
          const L = 9;
          for (let i = 1; i <= L; i++) {
            const x = 24 + i;
            const yg = my + (up ? 1 : -1) * i;
            const zt = Math.min(yg - 2, 18 + Math.round(i * 0.4));
            for (let z = zb; z <= zt; z++) sk.dot(x, yg - z, i === L ? 'u' : 't');
            sk.dot(x, yg - zt - 1, 'y');
            sk.dot(x, yg - zb + 1, 'y');
          }
        },
      });
      // the jib set flying to the other side, from the masthead to the stem (hidden behind the main from astern)
      const head = g.p(tm, -1, top - 3),
        tack = g.p(1, -1, g.free(g.len - 1) + 1),
        clew = g.p(tm + 0.2, -7, zb + 2);
      if (!up) els.push({ d: md + 0.5, f: (sk) => sk.poly([head, tack, clew], 'c') });
    }
    // bow gun on a swivel
    const tg = 0.8,
      ug = g.u(tg),
      gz = g.free(ug);
    const [gx, gy] = g.at(ug, g.side ? 0 : -1);
    if (g.side) {
      els.push({ d: g.depth(tg) + 0.5, f: (sk) => sk.fill(gx - 1, gy - gz - 2, 3, 2, 'y').fill(gx, gy - gz - 4, 6, 2, 'i').dot(gx - 1, gy - gz - 4, 'i') });
      out.guns.push({ x: gx + 6, y: gy - gz - 3.5, dx: 1, dy: 0 });
    } else if (g.v === 'down') {
      els.push({ d: gy + 0.5, f: (sk) => sk.fill(gx - 1, gy - gz - 3, 4, 2, 'y').fill(gx, gy - gz - 4, 2, 4, 'i').fill(gx, gy - gz - 1, 2, 1, 'z') });
      out.guns.push({ x: gx + 0.5, y: gy - gz, dx: 0, dy: 1 });
    } else {
      els.push({ d: gy + 0.5, f: (sk) => sk.fill(gx - 1, gy - gz - 2, 4, 2, 'y').fill(gx, gy - gz - 6, 2, 5, 'i') });
      out.guns.push({ x: gx + 0.5, y: gy - gz - 7, dx: 0, dy: -1 });
    }
    return out;
  },
};

/** Cog: a broad round-hulled carrier under one big square sail, with castles fore and aft and an open hold. */
const COG: Def = {
  hull: { len: 32, beam: 16, free: 5, bow: 0.3, bowK: 1.8, stern: 0.12, sternK: 3, sheer: 1, sternSheer: 1 },
  mats: CROWN_MATS(),
  build(g, st) {
    const out: Out = { els: [], guns: [], smoke: [] };
    const els = out.els;
    els.push(hull(g, (k, z1) => (k === z1 - 1 ? 'g' : k === z1 - 2 ? 't' : (k >> 1) & 1 ? 'j' : 'h'), planks()));
    const castle = (k: number, z: number, u: number, c: number) => (k === z - 1 ? 'g' : k === 1 && (g.side ? u % 3 === 1 : (c + 32) % 3 === 1) ? 'z' : 'j');
    els.push({ d: g.v === 'up' ? g.depth(0) : g.depth(0.1), f: deckBox(g, 0, 0.2, 1, 4, castle, planks('g')) });
    els.push(standard(g, 0.04, g.side ? -3 : -5, 9, st.ph, false, g.free(0) + 4));
    els.push({ d: g.v === 'down' ? g.depth(1) : g.depth(0.9), f: deckBox(g, 0.82, 1, 1, 3, castle, planks('g')) });
    // open hold amidships: troops ride below a grating
    const u0 = g.u(0.56),
      u1 = g.u(0.74),
      fz = g.free(g.u(0.5));
    els.push({
      d: -500,
      f: (sk) => {
        for (let u = u0; u <= u1; u++)
          for (let c = -4; c < 4; c++) {
            const [x, y] = g.at(u, c);
            const edge = u === u0 || u === u1 || c === -4 || c === 3;
            sk.dot(x, y - fz, edge ? 'y' : (u + c) & 1 ? 'z' : 'b');
          }
      },
    });
    els.push(crate(g, 0.28, -6, 3, 2), crate(g, 0.34, 3, 3, 2));
    rig(g, [[0.48, fz, 29, [[10, 26, 28, 20]]]], els, st.ph, () => crossSail);
    return out;
  },
};

/** Oil Barge: a flat, blunt barge loaded with oil barrels and a steering hut. */
const BARGE: Def = {
  hull: { len: 30, beam: 14, free: 3, bow: 0.16, bowK: 2.5, stern: 0.1, sternK: 3 },
  mats: CROWN_MATS(),
  build(g, st) {
    const out: Out = { els: [], guns: [], smoke: [] };
    const els = out.els;
    els.push(hull(g, (k, z1) => (k === z1 - 1 ? 'g' : k === 1 ? 't' : 'h'), planks('y')));
    els.push({ d: g.v === 'up' ? g.depth(0) : g.depth(0.08), f: deckBox(g, 0, 0.17, 2, 4, (k, _z, u, c) => (k === 3 ? 'g' : (g.side ? u === g.u(0.1) : c === -1 || c === 0) && k < 3 ? 'z' : 'j'), (_u, _c, e) => (e ? 'g' : 'y')) });
    els.push(standard(g, 0.06, -1, 10, st.ph, false, g.free(0) + 4));
    barrels(g, [[0.36, -5], [0.36, 1], [0.55, -5], [0.55, 1], [0.74, -5], [0.74, 1]], BARREL, els);
    return out;
  },
};

/** Nautilus: a riveted iron-and-brass submersible riding low, with a conning tower, periscope and portholes. */
const NAUTILUS: Def = {
  low: true,
  hull: { len: 30, beam: 10, free: 3, bow: 0.42, bowK: 1.6, stern: 0.4, sternK: 1.6 },
  mats: { ...CROWN_MATS(), p: dim(R.iron) },
  build(g, st) {
    const out: Out = { els: [], guns: [], smoke: [] };
    const els = out.els;
    const ports = [0.24, 0.36, 0.64, 0.76].map((t) => g.u(t));
    els.push(
      hull(
        g,
        (k, z1, u) => {
          if (g.side)
            for (const p of ports) {
              if (u === p && k === 1) return 's';
              if ((Math.abs(u - p) === 1 && k === 1) || (u === p && k !== 1)) return 'g';
            }
          if (u % 7 === 2) return 'g';
          return k === z1 - 1 ? 'v' : 'p';
        },
        (u, _c, e) => (u % 7 === 2 ? 'g' : e ? 'p' : 'v'),
      ),
    );
    // conning tower with a porthole, periscope and the team flag
    const tz = g.free(0) + 5;
    els.push({ d: g.depth(0.51), f: deckBox(g, 0.42, 0.6, 2, 5, (k, _z, u, c) => (k === 4 ? 'p' : (k === 1 || k === 2) && (g.side ? u === g.u(0.51) : c === -1 || c === 0) ? 's' : 'g'), (_u, _c, e) => (e ? 'g' : 'v')) });
    const [px, py] = g.p(0.56, g.side ? 0 : -1, tz);
    els.push({
      d: g.depth(0.51) + 0.5,
      f: (sk) => {
        sk.fill(px, py - 7, 1, 7, 'p');
        if (g.side) sk.fill(px, py - 8, 3, 1, 'p').dot(px + 2, py - 8, 's');
        else sk.fill(px - 1, py - 8, 2, 2, g.v === 'down' ? 's' : 'p');
      },
    });
    const [fx, fy] = g.p(0.45, g.side ? 0 : -1, tz);
    els.push({ d: g.depth(0.51) + 0.4, f: (sk) => sk.fill(fx, fy - 7, 1, 7, 'm').dot(fx, fy - 8, 'g') });
    els.push({ d: g.depth(0.51) + 0.6, f: pennant(fx + 1, fy - 7, 1, st.ph) });
    // ram at the bow, rudder and screw at the stern
    const [bx, by] = g.at(g.len - 1, 0);
    const [sx, sy] = g.at(0, 0);
    if (g.side) {
      els.push({ d: 50, f: (sk) => sk.fill(bx + 1, 28, 3, 1, 'p').fill(bx + 1, 29, 2, 1, 'p').fill(sx - 1, 24, 2, 3, 'p').stamp(sx - 3, 27, ['g.', 'gp', '.g']) });
      out.guns.push({ x: bx + 4, y: 28, dx: 1, dy: 0 });
    } else if (g.v === 'down') {
      els.push({ d: by + 1, f: (sk) => sk.fill(23, by + 1, 2, 2, 'p') });
      els.push({ d: sy - 1, f: (sk) => sk.fill(23, sy - 7, 2, 4, 'p') });
      out.guns.push({ x: 23.5, y: by + 3, dx: 0, dy: 1 });
    } else {
      els.push({ d: by - 1, f: (sk) => sk.fill(23, by - 5, 2, 2, 'p') });
      els.push({ d: sy + 1, f: (sk) => sk.fill(23, sy - 6, 2, 4, 'p').stamp(21, sy + 1, ['gg..gg', '..pp..']) });
      out.guns.push({ x: 23.5, y: by - 6, dx: 0, dy: -1 });
    }
    return out;
  },
};

// ---------------------------------------------------------------------------
// Horn

/** Hide: tan, kept clear of colours the red→cyan swap would catch. */
const HIDE: Ramp = [R.fur[1], R.leather[2], R.leather[3], R.wood[3]];

const HORN_MATS = (): Mats => ({
  d: R.fur,
  a: alt(R.fur),
  l: dim(R.fur),
  w: alt(dim(R.fur)),
  e: R.wood,
  r: alt(HIDE),
  x: HIDE,
  q: alt(HIDE),
  n: R.bone,
  i: R.iron,
  p: R.iron,
  v: alt(R.iron),
  s: R.steel,
  t: R.team,
  u: dim(R.team),
  m: alt(R.wood),
  y: alt(R.fur),
  z: R.dark,
  g: R.gold,
  o: R.orc,
  b: alt(R.fur),
  c: R.cloth,
});

/** Ragged raft ends: each 2px log starts and stops at its own offset. */
const ragged =
  (starts: number[], ends: number[]) =>
  (u: number, c: number, g: Geo): boolean => {
    const L = (c + g.H.beam / 2) >> 1;
    return u >= starts[L % starts.length] && u <= g.len - 1 - ends[L % ends.length];
  };

/** Log raft faces: bark along the logs, cut ends (with dark pith) on the ends, rope at the lashings. */
function logs(g: Geo, lash: (u: number) => boolean): [SideFn, TopFn] {
  const bark = (c: number) => (((c + 32) >> 1) & 1 ? 'l' : 'w');
  return [
    (k, _z, u, c) => (lash(u) ? 'r' : g.side ? bark(c) : k === 1 && !((c + 32) & 1) ? 'E' : 'e'),
    (u, c, e) => (lash(u) ? 'r' : e && (!g.H.inside!(u - 1, c, g) || !g.H.inside!(u + 1, c, g)) ? 'e' : bark(c)),
  ];
}

/** A steering sweep trailing off the stern into the water. */
function sweep(g: Geo): El {
  const [x, y] = g.at(0, 1);
  const z = g.free(0);
  if (g.side) return { d: 60, f: (sk) => sk.line(x + 3, y - z - 2, x - 5, y + 1, 'm').fill(x - 6, y + 1, 2, 1, 'm') };
  if (g.v === 'down') return { d: -2e3, f: (sk) => sk.line(x + 1, y - z - 1, x + 3, y - z - 7, 'm') };
  return { d: 60, f: (sk) => sk.line(x + 1, y - z, x + 3, y + 4, 'm').fill(x + 3, y + 4, 1, 2, 'm') };
}

/** Oil Hauler: a crude raft of logs with lashed barrels and a skull standard. */
const HAULER: Def = {
  hull: { len: 28, beam: 14, free: 3, bow: 0, bowK: 1, stern: 0, sternK: 1, inside: ragged([1, 0, 2, 0, 1, 0, 1], [0, 2, 0, 1, 0, 2, 1]) },
  mats: HORN_MATS(),
  build(g, st) {
    const out: Out = { els: [], guns: [], smoke: [] };
    const els = out.els;
    const [side, top] = logs(g, (u) => u === 4 || u === g.len - 5);
    els.push(hull(g, side, top));
    els.push(sweep(g));
    barrels(g, [[0.4, -5], [0.4, 0], [0.62, -3], [0.62, 2]], CRUDE_BARREL, els);
    els.push(standard(g, 0.2, -1, 12, st.ph, true));
    return out;
  },
};

/** Longship: oars, shields on the rail, a striped team sail and a dragon-head prow. */
const LONGSHIP: Def = {
  hull: { len: 36, beam: 10, free: 4, bow: 0.42, bowK: 1.3, stern: 0.38, sternK: 1.3, sheer: 4, sternSheer: 3 },
  mats: HORN_MATS(),
  build(g, st) {
    const out: Out = { els: [], guns: [], smoke: [] };
    const els = out.els;
    els.push(hull(g, (k, z1) => (k === z1 - 1 ? 'y' : (k >> 1) & 1 ? 'l' : 'w'), planks('y')));
    const oars = [0.32, 0.44, 0.56, 0.68];
    if (g.side) {
      els.push({
        d: 50,
        f: (sk) => {
          for (const t of oars) {
            const u = g.u(t);
            const [x, yg] = g.at(u, g.half(u) - 1);
            const dx = st.ph ? 2 : -4;
            sk.line(x, yg - 1, x + dx, yg + 4, 'm').dot(x + dx + Math.sign(dx), yg + 4, 'm');
          }
        },
      });
      els.push({
        d: 51,
        f: (sk) => {
          let n = 0;
          for (let u = g.u(0.24); u <= g.u(0.76); u += 4, n++) {
            const [x, yg] = g.at(u, g.half(u) - 1);
            const s = n & 1 ? 'n' : 't';
            sk.stamp(x - 1, yg - g.free(u), ['.' + s + '.', s + 'i' + s, '.' + s + '.']);
          }
        },
      });
    } else {
      const fwd = g.v === 'down' ? 1 : -1;
      for (const t of [0.32, 0.46, 0.6]) {
        const u = g.u(t),
          hb = g.half(u);
        const [, yg] = g.at(u, 0);
        const z = g.free(u);
        const dy = (st.ph ? 2 : -2) * fwd;
        els.push({
          d: yg + 0.5,
          f: (sk) => {
            sk.line(AX - hb - 1, yg - z + 2, AX - hb - 6, yg + 1 + dy, 'm').fill(AX - hb - 7, yg + 1 + dy, 2, 1, 'm');
            sk.line(AX + hb, yg - z + 2, AX + hb + 5, yg + 1 + dy, 'm').fill(AX + hb + 5, yg + 1 + dy, 2, 1, 'm');
          },
        });
      }
      els.push({
        d: 49,
        f: (sk) => {
          let n = 0;
          for (let u = g.u(0.24); u <= g.u(0.76); u += 3, n++) {
            const [, yg] = g.at(u, 0);
            const hb = g.half(u),
              y = yg - g.free(u);
            sk.fill(AX - hb - 1, y, 1, 3, n & 1 ? 'n' : 't').fill(AX + hb, y, 1, 3, n & 1 ? 't' : 'n');
          }
        },
      });
    }
    rig(g, [[0.5, g.free(g.u(0.5)), 27, [[9, 23, 16, 14]]]], els, st.ph, () => stripeSail);

    // dragon-head prow and curled stern post
    const ub = g.len - 1;
    const [bx, by] = g.at(ub, 0);
    const bz = g.free(ub);
    const [sx, sy] = g.at(0, 0);
    const sz = g.free(0);
    if (g.side) {
      const hy = by - bz - 13;
      els.push({
        d: 55,
        f: (sk) =>
          sk
            .fill(bx - 1, hy + 8, 2, by - bz - hy - 8, 'y')
            .stamp(bx - 3, hy, ['n.n......', '.nnyy....', 'tyyyyyy..', 'tyygyyyyy', '.yyyyyyyy', '.yyykkkkk', '.yy.nnnn.', '.yyyyyy..', '.yy......']),
      });
      els.push({ d: 55, f: (sk) => sk.fill(sx, sy - sz - 6, 2, 6, 'y').stamp(sx - 1, sy - sz - 10, ['.yyy.', 'y...y', 'y..yy', 'yy...']) });
    } else if (g.v === 'down') {
      const hy = by - bz - 9;
      els.push({ d: by + 1, f: (sk) => sk.fill(23, hy + 6, 2, by - bz - hy - 6, 'y').stamp(21, hy, ['n....n', '.nyyn.', 'tyyyyt', 'ygyygy', 'yyyyyy', '.kkkk.', '.nyyn.']) });
      els.push({ d: -2e3, f: (sk) => sk.fill(23, sy - sz - 5, 2, 5, 'y').stamp(22, sy - sz - 8, ['yyyy', 'y..y', '...y']) });
    } else {
      const hy = by - bz - 9;
      els.push({ d: -2e3, f: (sk) => sk.fill(23, hy + 5, 2, by - bz - hy - 5, 'y').stamp(21, hy, ['n....n', '.nyyn.', 'tyyyyt', 'yyyyyy', '.yyyy.', '..yy..']) });
      els.push({ d: sy + 1, f: (sk) => sk.fill(23, sy - sz - 5, 2, 5, 'y').stamp(22, sy - sz - 8, ['yyyy', 'y..y', 'y...']) });
    }
    return out;
  },
};

/** War Raft: a broad lashed log raft carrying a hide shelter for the troops. */
const WAR_RAFT: Def = {
  hull: { len: 34, beam: 20, free: 3, bow: 0, bowK: 1, stern: 0, sternK: 1, inside: ragged([1, 0, 2, 1, 0, 2, 0, 1, 0, 1], [0, 2, 1, 0, 1, 0, 2, 0, 1, 2]) },
  mats: HORN_MATS(),
  build(g, st) {
    const out: Out = { els: [], guns: [], smoke: [] };
    const els = out.els;
    const mid = g.u(0.5);
    const [side, top] = logs(g, (u) => u === 3 || u === mid || u === g.len - 4);
    els.push(hull(g, side, top));
    els.push(sweep(g));
    // hide shelter: a low ridge tent of stitched hides along the keel
    const u0 = g.u(0.3),
      u1 = g.u(0.68),
      um = (u0 + u1) >> 1;
    const hw = 7,
      fz = g.free(u0);
    const zc = (c: number) => fz + 1 + Math.round(5 * (1 - (Math.abs(c + 0.5) - 0.5) / hw));
    const cells: Pt[] = [];
    for (let u = u0; u <= u1; u++) for (let c = -hw; c < hw; c++) cells.push([u, c]);
    const uS = g.v === 'down' ? u1 : g.v === 'up' ? u0 : -1;
    const roof = (u: number, c: number) => (g.side && c >= hw - 3 && Math.abs(u - um) <= 1 ? 'z' : ((u - u0) >> 2) & 1 ? (c < 0 ? 'x' : 'q') : c < 0 ? 'q' : 'x');
    const [, ys] = g.at(uS < 0 ? u0 : uS, 0);
    els.push({
      d: g.side ? 30 : ys,
      f: (sk) => {
        extrude(g, cells, () => fz, (_u, c) => zc(c), (k, _z, u, c) => (u === uS ? (Math.abs(c + 0.5) < 2.5 && k < 4 ? 'z' : 'q') : roof(u, c)), roof)(sk);
        // ridge pole, with the A-frame poles crossing above each end
        for (let u = u0 - 1; u <= u1 + 1; u++) {
          const [x, y] = g.at(u, g.side ? 0 : -1);
          sk.fill(x, y - zc(0) - 1, g.side ? 1 : 2, 1, 'm');
        }
        for (const u of [u0, u1]) {
          const [x, y] = g.at(u, g.side ? 0 : -1);
          const t = y - zc(0) - 2;
          if (g.side) sk.dot(x - 1, t, 'm').dot(x + 1, t, 'm').dot(x - 2, t - 1, 'm').dot(x + 2, t - 1, 'm');
          else if (u === uS) sk.dot(x - 1, t, 'm').dot(x + 2, t, 'm').dot(x - 2, t - 1, 'm').dot(x + 3, t - 1, 'm');
        }
      },
    });
    els.push(standard(g, 0.86, g.side ? 3 : 4, 14, st.ph, true));
    // tusks lashed to the bow corners
    const [bx, by] = g.at(g.len - 1, -g.H.beam / 2);
    const [cx, cy] = g.at(g.len - 1, g.H.beam / 2 - 1);
    if (g.side) els.push({ d: 61, f: (sk) => sk.stamp(cx, cy - 6, ['..n', '.n.', 'n..', 'n..']) });
    else if (g.v === 'down') els.push({ d: 61, f: (sk) => sk.stamp(bx - 1, by - 5, ['n.', 'n.', '.n']).stamp(cx, cy - 5, ['.n', '.n', 'n.']) });
    return out;
  },
};

/** Dreadhulk: an iron-plated hulk with a spiked rail, a ram, a skull citadel, smoking braziers and a torn sail. */
const DREADHULK: Def = {
  hull: { len: 40, beam: 18, free: 8, bow: 0.32, bowK: 1.15, stern: 0.12, sternK: 3, sheer: 1 },
  mats: HORN_MATS(),
  build(g, st) {
    const out: Out = { els: [], guns: [], smoke: [] };
    const els = out.els;
    const S = g.side;
    const slots = [0.22, 0.34, 0.46, 0.58, 0.7].map((t) => g.u(t));
    els.push(
      hull(
        g,
        (k, z1, u) => {
          if (k === z1 - 1) return 'v';
          if (k === z1 - 2) return 't';
          if (S && k === 4 && slots.some((s) => u === s || u === s + 1)) return 'k';
          if (k % 3 === 1 && u % 6 === 2) return 'P';
          return (((u / 6) | 0) + ((k / 3) | 0)) & 1 ? 'p' : 'v';
        },
        planks('p'),
      ),
    );
    if (S) for (const s of slots) out.guns.push({ x: g.at(s, 0)[0] + 0.5, y: AY + g.half(s) - 1 - 4, dx: 0, dy: 1 });
    else sideGuns(g, [0.3, 0.5, 0.7], 4, out, els, 'p');

    // spikes along the rail
    els.push({
      d: 45,
      f: (sk) => {
        for (let u = 3; u < g.len - 3; u += 3) {
          const hb = g.half(u),
            z = g.free(u);
          if (S) {
            const [x, y] = g.at(u, hb - 1);
            sk.dot(x, y - z - 1, 'n').dot(x, y - z - 2, 'n');
          } else if (u % 6 === 3) {
            const [, y] = g.at(u, 0);
            sk.fill(AX - hb - 2, y - z + 1, 2, 1, 'n').fill(AX + hb, y - z + 1, 2, 1, 'n');
          }
        }
      },
    });
    // armoured citadel with a skull on its face
    const cu0 = g.u(0.36),
      cu1 = g.u(0.62);
    const fz = g.free(g.u(0.5));
    const cd = S ? g.depth(0.5, 5) : g.v === 'down' ? g.depth(0.62) : g.depth(0.36);
    els.push({ d: cd, f: deckBox(g, 0.36, 0.62, 3, 6, (k, _z, u) => (k === 5 ? 'p' : (u + k) % 4 === 0 ? 'P' : 'v'), (_u, _c, e) => (e ? 'p' : 'z')) });
    const czTop = fz + 6;
    els.push({
      d: cd + 0.1,
      f: (sk) => {
        if (S) {
          const [x, y] = g.at((cu0 + cu1) >> 1, 5);
          sk.stamp(x - 2, y - czTop + 1, SKULL);
        } else {
          const [, y] = g.at(g.v === 'down' ? cu1 : cu0, 0);
          sk.stamp(AX - 3, y - czTop + 1, SKULL);
        }
        // horn spikes on the citadel corners
        for (const u of [cu0, cu1])
          for (const c of [-6, 5]) {
            const [x, y] = g.at(u, c);
            sk.dot(x, y - czTop - 1, 'n').dot(x, y - czTop - 2, 'n');
          }
      },
    });
    rig(g, [[0.48, czTop, 29, [[czTop + 3, 27, 14, 12]]]], els, st.ph, () => raggedSail, () => cd + 0.2);

    // braziers fore and aft
    for (const t of [0.12, 0.86]) {
      const u = g.u(t);
      const [x, y] = g.at(u, g.side ? 0 : -1);
      const z = g.free(u);
      const fire = st.ph ? ['..g.', '.ggg', 'ggg.', 'gggg'] : ['.g..', 'ggg.', '.ggg', 'gggg'];
      els.push({ d: y + 0.3, f: (sk) => sk.stamp(x - 1, y - z - 7, fire).stamp(x - 1, y - z - 3, ['iiii', '.ii.', '.ii.']) });
      out.smoke.push([x, y - z - 8]);
    }

    // iron ram at the waterline
    const [bx, by] = g.at(g.len - 1, 0);
    const bz = g.free(g.len - 1);
    if (S) els.push({ d: 60, f: (sk) => sk.poly([[bx - 1, 26], [bx + 4, 29], [bx - 1, 31]], 'v') });
    else if (g.v === 'down') els.push({ d: by + 2, f: (sk) => sk.stamp(21, by + 1, ['vvvvvv', '.vvvv.', '..vv..']).stamp(AX - 3, by - 7, SKULL) });
    else els.push({ d: by - 2, f: (sk) => sk.stamp(21, by - bz - 3, ['..vv..', '.vvvv.', 'vvvvvv']) });
    return out;
  },
};

/** Snapjaw Turtle: a giant sea turtle, mostly under water, with a ridge of bone spikes and snapping jaws. */
const TURTLE: Def = {
  low: true,
  hull: {
    len: 30,
    beam: 20,
    free: 4,
    bow: 0.45,
    bowK: 2,
    stern: 0.45,
    sternK: 2,
    height: (u, c, g) => {
      const dc = (c + 0.5) / (g.H.beam / 2),
        du = (u - (g.len - 1) / 2) / (g.len / 2);
      return 1 + Math.round(4 * Math.sqrt(Math.max(0, 1 - dc * dc - du * du)));
    },
  },
  mats: { ...HORN_MATS(), w: R.green, v: R.orc },
  build(g, st) {
    const out: Out = { els: [], guns: [], smoke: [], bite: [] };
    const els = out.els;
    const mid = (g.len - 1) / 2;
    els.push(
      hull(
        g,
        () => 'v',
        (u, c, e) => {
          const hb = g.half(u);
          if (e || hb - Math.abs(c + 0.5) < 1.6) return 'v';
          const ac = Math.abs(c + 0.5);
          if (ac === 3.5) return 'W';
          if (ac < 3.5 ? (u - Math.round(mid)) % 6 === 3 || (u - Math.round(mid)) % 6 === -3 : (u - Math.round(mid) + 60) % 6 === 0) return 'W';
          return 'w';
        },
      ),
    );
    const open = st.gun === 1 || st.gun === 2;
    const ub = g.len - 1;
    const [bx, by] = g.at(ub, 0);
    const fl = st.ph;
    if (g.side) {
      const head = open
        ? ['...oooo..', '..ooooon.', '.ooko.n..', 'oooooo...', 'oooookkk.', 'ooookkkk.', '.oooonnn.', '..ooooo..']
        : ['...oooo..', '..oooooo.', '.oookoooo', 'ooooooooo', 'oooookkkn', '.ooonnnn.', '..oooo...'];
      els.push({ d: 50, f: (sk) => sk.stamp(bx - 2, 24 - (open ? 1 : 0), head).fill(bx - 4, 27, 4, 4, 'o') });
      out.bite!.push([bx + 7, 28]);
      // near flippers paddling
      const fu = g.u(0.72),
        ru = g.u(0.22);
      const [fx, fy] = g.at(fu, g.half(fu) - 1);
      const [rx, ry] = g.at(ru, g.half(ru) - 1);
      els.push({
        d: 52,
        f: (sk) =>
          sk
            .stamp(fx - 2, fy + 1, fl ? ['oo....', '.oooo.', '..oooo'] : ['ooo...', 'oooo..', '.ooo..'])
            .stamp(rx - 3, ry + 1, fl ? ['.oo', 'ooo'] : ['oo.', 'ooo']),
      });
    } else if (g.v === 'down') {
      const head = open ? ['.oooooo.', 'okooooko', 'oooooooo', '.nkkkkn.', '.kkkkkk.', '.onnnno.'] : ['.oooooo.', 'oooooooo', 'okooooko', 'oooooooo', '.onnnno.', '..nnnn..'];
      els.push({ d: by + 2, f: (sk) => sk.stamp(20, by - 3, head) });
      out.bite!.push([23.5, by + 4]);
    } else {
      els.push({ d: -2e3, f: (sk) => sk.stamp(21, by - 5, ['.oooo.', 'oooooo', 'oooooo', '.oooo.']) });
      const [, sy] = g.at(0, 0);
      els.push({ d: sy + 1, f: (sk) => sk.stamp(23, sy + 1, ['oo', 'oo', '.o']) });
    }
    if (!g.side) {
      const fwd = g.v === 'down' ? 1 : -1;
      for (const [t, len] of [[0.72, 6], [0.24, 4]]) {
        const u = g.u(t),
          hb = g.half(u);
        const [, yg] = g.at(u, 0);
        const dy = (fl ? 1 : -1) * fwd;
        els.push({
          d: t > 0.5 === (g.v === 'down') ? yg + 5 : -2e3 + 1,
          f: (sk) => {
            for (let i = 0; i < len; i++) {
              const y = yg + Math.round((i * dy) / 2);
              sk.fill(AX - hb - i, y, 1, 2, 'o').fill(AX + hb - 1 + i, y, 1, 2, 'o');
            }
          },
        });
      }
    }
    const tz = g.H.height!(g.u(0.36), -1, g);
    els.push(standard(g, 0.36, -1, 9, st.ph, true, tz));
    return out;
  },
};

// ---------------------------------------------------------------------------
// frames

const DEFS: Record<Faction, Record<ShipKey, Def>> = {
  crown: { tanker: BARGE, destroyer: CUTTER, transport: COG, battleship: GALLEON, submarine: NAUTILUS },
  horn: { tanker: HAULER, destroyer: LONGSHIP, transport: WAR_RAFT, battleship: DREADHULK, submarine: TURTLE },
  // the Thornwild keep no fleet of their own (the navy is parked): reed and hide craft like the Tuskborn's
  wild: { tanker: HAULER, destroyer: LONGSHIP, transport: WAR_RAFT, battleship: DREADHULK, submarine: TURTLE },
  well: { tanker: BARGE, destroyer: CUTTER, transport: COG, battleship: GALLEON, submarine: NAUTILUS },
  rime: { tanker: HAULER, destroyer: LONGSHIP, transport: WAR_RAFT, battleship: DREADHULK, submarine: TURTLE },
  coin: { tanker: BARGE, destroyer: CUTTER, transport: COG, battleship: GALLEON, submarine: NAUTILUS },
};

interface Shot {
  pix: Pix;
  foot: Uint8Array;
  guns: Gun[];
  smoke: Pt[];
  bite: Pt[];
}

function compose(def: Def, v: View, st: St): Shot {
  const g = new Geo(v, def.hull);
  const out = def.build(g, st);
  const els = out.els.map((e, i) => ({ e, i })).sort((a, b) => a.e.d - b.e.d || a.i - b.i);
  const doll = new Doll(N, N);
  els.forEach(({ e }, i) => {
    const sk = new Sk();
    e.f(sk);
    doll.put(sk.part(), 0, 0, e.m ?? def.mats, i);
  });
  return { pix: doll.render(), foot: g.foot, guns: out.guns, smoke: out.smoke, bite: out.bite ?? [] };
}

const put = (p: Pix, x: number, y: number, c: number) => {
  if (!p.has(x, y)) p.set(x, y, c);
};

/** Footprint rows/columns: the extent of the hull on the water. */
function extent(foot: Uint8Array) {
  let x0 = N,
    x1 = -1,
    y0 = N,
    y1 = -1;
  const south = new Array<number>(N).fill(-1);
  const left = new Array<number>(N).fill(N),
    right = new Array<number>(N).fill(-1);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      if (foot[y * N + x]) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
        south[x] = Math.max(south[x], y);
        left[y] = Math.min(left[y], x);
        right[y] = Math.max(right[y], x);
      }
  return { x0, x1, y0, y1, south, left, right };
}

/** Bow wave and stern wake; `ph` swaps which is in full spate. */
function foam(p: Pix, s: Shot, v: View, ph: number) {
  const e = extent(s.foot);
  const big = ph === 0;
  const c = (i: number) => ((i + ph) % 3 === 2 ? FOAM : WHITE);
  if (v === 'side') {
    // bow wave rolling off the stem along the near waterline
    const L = big ? 8 : 4;
    for (let i = 0; i < L; i++) put(p, e.x1 - i, e.south[e.x1 - i] + 2, c(i));
    const yb = e.south[e.x1];
    put(p, e.x1 + 2, yb, WHITE);
    put(p, e.x1 + 2, yb + 1, WHITE);
    if (big) put(p, e.x1 + 3, yb + 1, FOAM), put(p, e.x1 + 4, yb, FOAM);
    // V-shaped wake behind the stern
    const W = big ? 4 : 7;
    for (let i = 0; i < W; i++) {
      const x = e.x0 - 2 - i,
        o = i >> 1;
      if ((i + ph) % 3 === 2) continue;
      put(p, x, AY - 2 - o, c(i));
      put(p, x, AY + 1 + o, c(i + 1));
    }
  } else {
    const down = v === 'down';
    // bow wave along both sides near the bow
    const L = big ? 6 : 3;
    for (let i = 0; i < L; i++) {
      const y = down ? e.y1 - i : e.y0 + i;
      if (e.right[y] < 0) continue;
      put(p, e.left[y] - 2 - (i >> 1), y + (down ? 1 : -1), c(i));
      put(p, e.right[y] + 2 + (i >> 1), y + (down ? 1 : -1), c(i + 1));
    }
    if (down) for (let x = 22; x <= 25; x++) put(p, x, e.y1 + 2, x === 22 || x === 25 ? FOAM : WHITE);
    // wake trailing off the stern corners, hidden wherever the ship stands in front of it
    const W = big ? 4 : 7;
    const ys = down ? e.y0 : e.y1;
    const xl = e.left[ys],
      xr = e.right[ys];
    for (let i = 0; i < W; i++) {
      if ((i + ph) % 3 === 2) continue;
      const y = down ? ys - 1 - i : ys + 2 + i;
      put(p, xl - (down ? 1 : -1) - (i >> 1), y, c(i));
      put(p, xr + (down ? 1 : -1) + (i >> 1), y, c(i + 1));
    }
  }
}

/** Ripples lapping along the sides of a low-riding hull. */
function lap(p: Pix, s: Shot, v: View, ph: number) {
  const e = extent(s.foot);
  if (v === 'side') {
    for (let x = e.x0; x <= e.x1; x++) if ((x + ph * 2) % 5 === 0) put(p, x, e.south[x] + 2, (x >> 2) & 1 ? FOAM : WHITE);
  } else
    for (let y = e.y0; y <= e.y1; y++)
      if ((y + ph * 2) % 5 === 0 && e.right[y] >= 0) {
        put(p, e.left[y] - 2, y, FOAM);
        put(p, e.right[y] + 2, y, WHITE);
      }
}

function burst(p: Pix, x: number, y: number, dx: number, dy: number, f: number) {
  x = Math.round(x);
  y = Math.round(y);
  if (f === 1) {
    p.set(x, y, FIRE_HI);
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.set(x + i, y + j, FIRE);
    p.set(x + dx * 2, y + dy * 2, WHITE);
    p.set(x + dx * 2 + dy, y + dy * 2 + dx, FIRE_HI);
    p.set(x + dx * 2 - dy, y + dy * 2 - dx, FIRE_HI);
    p.set(x + dx * 3, y + dy * 3, FIRE);
  } else if (f === 2) {
    p.set(x, y, WHITE);
    p.set(x + dx, y + dy, FIRE);
    p.set(x + dx * 2, y + dy * 2 - 1, FOAM);
    p.set(x + dx * 2 + 1, y + dy * 2 - 1, FOAM);
  } else if (f === 3) {
    p.set(x + dx * 2, y + dy * 2 - 2, SMOKE);
    p.set(x + dx * 2 + 1, y + dy * 2 - 2, FOAM);
    p.set(x + dx * 2, y + dy * 2 - 3, FOAM);
  }
}

/** White water thrown up where jaws snap. */
function splash(p: Pix, x: number, y: number, f: number) {
  if (f === 0) return;
  const r = f === 3 ? 3 : f + 1;
  for (const [i, j] of [[-r, 0], [r, 0], [-r + 1, -1], [r - 1, -1], [0, -r + 1], [-1, 1], [1, 1]] as Pt[]) put(p, Math.round(x + i), Math.round(y + j), f === 3 ? FOAM : WHITE);
}

/** Smoke curling up from braziers, rising with the frame. */
function smoke(p: Pix, s: Shot, n: number) {
  for (const [x, y] of s.smoke) {
    const r = n % 3;
    p.set(x, y - 2 - r, FOAM);
    p.set(x + 1, y - 3 - r, SMOKE);
    p.set(x + (r & 1), y - 5 - r, SMOKE_D);
    p.set(x + 1 - (r & 1), y - 6 - r, SMOKE);
  }
}

function shift(p: Pix, dy: number) {
  const q = new Pix(N, N);
  q.blit(p, 0, dy);
  return q;
}

/** Listing and sinking: the ship slides below its own waterline, foam ringing the cut. */
function sink(s: Shot, i: number): Pix {
  const e = extent(s.foot);
  const W = e.south.slice();
  for (let x = 0; x < N; x++) if (W[x] < 0) W[x] = x < e.x0 ? e.south[e.x0] : e.south[e.x1];
  let top = N;
  for (let y = 0; y < N && top === N; y++) for (let x = 0; x < N; x++) if (s.pix.has(x, y)) top = y;
  const H = Math.max(...e.south) - top;
  const d = [3, Math.round(H * 0.42), Math.round(H * 0.74)][i];
  const lean = [0.06, 0.14, 0.24][i];
  const q = new Pix(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const v = s.pix.px[y * N + x];
      if (!v) continue;
      const nx = x + Math.round(lean * (W[x] - y)),
        ny = y + d;
      if (nx < 0 || nx >= N || ny > W[nx]) continue;
      q.px[ny * N + nx] = v;
    }
  const out = i === 0 ? q : tint(q, i === 1 ? 0.85 : 0.7);
  // foam where the hull meets the water
  let a = N,
    b = -1;
  for (let x = 0; x < N; x++) if (out.has(x, W[x]) || out.has(x, W[x] - 1)) (a = Math.min(a, x)), (b = Math.max(b, x));
  for (let x = a - 2; x <= b + 2; x++) {
    if (x < 0 || x >= N) continue;
    out.set(x, W[x] + 1, (x + i) % 4 === 0 ? FOAM : WHITE);
    if ((x + i) % 3 === 0) put(out, x, W[x] + 2, FOAM);
  }
  for (const [x, y] of [[a - 4, W[Math.max(0, a - 4)] - 1], [b + 4, W[Math.min(N - 1, b + 4)] + 1], [a - 1, W[Math.max(0, a - 1)] + 3]] as Pt[]) put(out, x, y, i === 2 ? FOAM : WHITE);
  return out;
}

function viewRow(def: Def, v: View): Pix[] {
  const memo = new Map<string, Shot>();
  const shot = (ph: number, gun: number) => {
    const k = ph + ',' + gun;
    let s = memo.get(k);
    if (!s) memo.set(k, (s = compose(def, v, { ph, gun })));
    return s;
  };
  const row: Pix[] = [];
  for (const set of SETS)
    for (let i = 0; i < set.n; i++) {
      if (set.action === 'idle') {
        const s = shot(0, 0);
        const p = s.pix.clone();
        if (def.low) lap(p, s, v, 0);
        smoke(p, s, 0);
        row.push(p);
      } else if (set.action === 'walk') {
        const s = shot(i % 2, 0);
        const p = shift(s.pix, [0, -1, -1, 0][i]);
        foam(p, s, v, i % 2);
        if (def.low) lap(p, s, v, i);
        smoke(p, s, i);
        row.push(p);
      } else if (set.action === 'attack') {
        const s = shot(0, i);
        const p = s.pix.clone();
        // a rolling broadside: every other gun fires a frame late
        s.guns.forEach((gn, n) => burst(p, gn.x + gn.dx, gn.y + gn.dy, gn.dx, gn.dy, n & 1 ? i - 1 : i));
        for (const [x, y] of s.bite) splash(p, x, y, i);
        if (def.low) lap(p, s, v, i);
        smoke(p, s, i);
        row.push(p);
      } else row.push(sink(shot(0, 0), i));
    }
  return row;
}

/** All frames for one ship, in the `MWFrames` layout units use (team colour applied, ink not yet team-tinted). */
export function shipFrames(faction: Faction, key: ShipKey, team: number): MWFrames {
  const def = DEFS[faction][key];
  const views: Partial<Record<string, Pix[]>> = {};
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    let row = views[D];
    if (!row) {
      const v: View = D === 'left' || D === 'right' ? 'side' : D;
      row = viewRow(def, v).map((p) => teamed(D === 'left' ? flipX(p) : p, team));
      views[D] = row;
    }
    frames.push(row);
  }
  return { frames, w: N, h: N, ax: AX, ay: AY, sets: SETS.map((s) => ({ ...s })) };
}
