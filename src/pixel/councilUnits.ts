/**
 * The Supreme Council's wrought (docs/factions/ART-BIBLE.md §4): faceless bots of dressed limestone on verdigris
 * bronze joints, a slot of ley light where a face would be, a squared enamel plate in the side's colour on the chest.
 * Square, symmetrical and chunky: the widest silhouettes at every size class. One builder (`bot`) stands every
 * walking wrought on its legs, swings its arms and stacks its layers, so the roster shares a hand; each unit gives
 * its proportions, its poses and what it carries.
 *
 * Drawn on the council kit (councilKit.ts), in three views (down = facing the camera, side = facing right, up = away),
 * and laid out in the shared unit sheet (idle, walk ×4, attack ×4, die ×3; eight facings).
 */
import type { View } from './doll';
import { Pix, hash2 } from './Pix';
import { buckle, flipX, tint } from './mw';
import type { FrameSet, MWFrames } from './mwUnits';
import { BRONZE, LEY, LIME, SLOT, TEAM, VERD, band, block, core, grille, grime, joint, layer, pipe, plate, rod, seam, slot } from './councilKit';

type Act = 'walk' | 'attack';
type XY = [number, number];

/** Where a bot stands in its frame, for the units' own poses and gear. */
export interface Frame {
  view: View;
  act: Act;
  i: number;
  cx: number;
  foot: number;
  /** The body's box this frame (after the bob). */
  bx: number;
  by: number;
  bw: number;
  bh: number;
  /** Shoulders: A is the weapon arm (the viewer's left head-on, the near arm in profile), B the other. */
  sA: XY;
  sB: XY;
}

export interface Pose {
  /** Where each fist is; null hides that arm (in profile the far arm is behind the body). */
  hA: XY | null;
  hB: XY | null;
}

export interface BotSpec {
  W: number;
  /** Body: front width, height, top face rows, depth in profile. */
  body: { w: number; h: number; top: number; d: number };
  /** A stepped crown block on top (the bible's "brow" so the top isn't a plain box). */
  /** `up`: rows the head stands clear of the lid (none: it sits on the lid's back row). */
  crown?: { w: number; h: number; d: number; up?: number };
  /** The face slot: width, rows down from the body's top, rows deep. */
  slot: { w: number; y: number; h: number };
  /** The team plate on the chest: width, height, rows down from the top. */
  plate: { w: number; h: number; y: number };
  /** Hip to foot, and each leg's width and half the gap between them. */
  legs: { len: number; w: number; gap: number };
  /** Pauldron size (square), and the fist's size. */
  arm: { pauldron: number; fist: number; w: number };
  /** Rows the body bobs on the walk's passing frames. */
  bob?: number;
  /** The body's material (dressed limestone; the Colossus is bronze). */
  mat?: number[];
  /** Leave the slot and plate to `dress` (a cockpit, a core). */
  bare?: boolean;
  pose: (f: Frame) => Pose;
  /** Gear behind the body (a mortar on the back, a ring behind the shoulders). */
  behind?: (l: Pix, f: Frame, p: Pose) => void;
  /** Gear in front (a maul, a lens, a cannon arm). */
  front?: (l: Pix, f: Frame, p: Pose) => void;
  /** Marks on the body itself after it is drawn (vents, bands, a core). */
  dress?: (l: Pix, f: Frame) => void;
}

const STEP = [0, 1, 0, -1];
/**
 * The side's enamel as a block ramp: the team ramp's middle and light steps only. Its dark steps sat within ΔE 18 of
 * verdigris for a teal side (tools/audit/teamcheck.mjs), so a mass shaded down into them read as patina.
 */
const ENAMEL = [TEAM[2], TEAM[2], TEAM[3], TEAM[3], TEAM[3], TEAM[4]];

/** One frame of a walking wrought. */
export function bot(s: BotSpec, view: View, act: Act, i: number): Pix {
  const W = s.W;
  const p = new Pix(W, W);
  const cx = Math.floor(W / 2);
  const foot = W - 3;
  const hipY = foot - s.legs.len;
  const bob = act === 'walk' && i % 2 === 1 ? (s.bob ?? 1) : act === 'attack' && i >= 2 ? 1 : 0;
  const side = view === 'side';
  const bw = side ? s.body.d : s.body.w;
  const bh = s.body.h;
  const bx = cx - Math.floor(bw / 2) + (side ? -1 : 0);
  const by = hipY + 2 - bh + bob;
  const pa = s.arm.pauldron;
  const shY = by + 2;
  const sA: XY = side ? [bx + Math.floor(bw / 2), shY] : view === 'down' ? [bx - 1, shY] : [bx + bw, shY];
  const sB: XY = side ? [bx + Math.floor(bw / 2) - 1, shY] : view === 'down' ? [bx + bw, shY] : [bx - 1, shY];
  const f: Frame = { view, act, i, cx, foot, bx, by, bw, bh, sA, sB };
  const pose = s.pose(f);
  const step = act === 'walk' ? STEP[i % 4] : 0;

  // the legs: a thigh cased in the side's enamel, a bronze knee, a dressed stone shin and a broad foot (verdigris
  // thighs left the lid and pauldrons the only team colour, under a tenth of a wrought at 1×; the ramp's darkest
  // steps are left out, where a teal side met the verdigris)
  const THIGH = s.mat ? VERD : [TEAM[2], TEAM[3], TEAM[3], TEAM[3], TEAM[4]];
  const leg = (l: Pix, x: number, lift: number, fwd: number, dark: boolean) => {
    const kneeY = hipY + Math.ceil(s.legs.len * 0.42) - lift;
    const lw = s.legs.w;
    if (side) {
      const kx = x + Math.round(fwd * 0.5) + 1;
      rod(l, x, hipY, kx, kneeY, Math.max(2, lw - 1), dark ? THIGH.slice(0, 3) : THIGH);
      block(l, kx - Math.floor(lw / 2) + Math.round(fwd * 0.5), kneeY + 1, lw, foot - kneeY - 1 - lift, 1, dark ? LIME.slice(0, 4) : LIME);
      l.rect(kx - Math.floor(lw / 2) + fwd - 1, foot - lift, lw + 3, 1, dark ? LIME[0] : BRONZE[1]);
      joint(l, kx, kneeY, 1.6, dark ? BRONZE.slice(0, 3) : BRONZE);
    } else {
      pipe(l, x, hipY, kneeY, Math.max(1, lw / 2 - 0.5), THIGH);
      block(l, x - Math.floor(lw / 2), kneeY + 1, lw, foot - kneeY - 1 - lift, 1);
      l.rect(x - Math.floor(lw / 2) - 1, foot - lift, lw + 2, 1, BRONZE[1]);
      l.rect(x - Math.floor(lw / 2), foot - lift, lw, 1, BRONZE[2]);
      joint(l, x - 0.5 + (lw % 2) * 0.5, kneeY, Math.max(1.2, lw / 2 - 0.3));
    }
  };
  const arm = (l: Pix, sh: XY, h: XY | null, dark: boolean) => {
    if (!h) return;
    rod(l, sh[0], sh[1] + 1, h[0], h[1], s.arm.w, dark ? VERD.slice(0, 3) : VERD);
    const fs = s.arm.fist;
    block(l, h[0] - Math.floor(fs / 2), h[1] - 1, fs, fs, 1, dark ? LIME.slice(0, 4) : LIME);
  };
  const pauldron = (l: Pix, sh: XY, dark: boolean) => {
    const w = side ? pa - 1 : pa;
    const x = side ? sh[0] - Math.floor(w / 2) : sh[0] < cx ? sh[0] - pa + 2 : sh[0] - 1;
    // enamelled in the side's colour: the chest plate alone was a few pixels, and in a crowd or side on the
    // Council's wrought were the one people whose side could not be told at a glance
    block(l, x, sh[1] - 2, w, w, 2, dark ? TEAM.slice(0, 4) : TEAM);
    band(l, x, sh[1] + 1, w, 3);
  };

  if (s.behind) layer(p, (l) => s.behind!(l, f, pose));
  if (side) {
    // far leg, far arm, then the body, then the near leg and arm
    layer(p, (l) => leg(l, cx - 1, step < 0 ? 1 : 0, -step * 3, true));
    layer(p, (l) => arm(l, sB, pose.hB, true));
  } else {
    layer(p, (l) => {
      leg(l, cx - s.legs.gap, step > 0 ? 1 : 0, 0, false);
      leg(l, cx + s.legs.gap - 1 + (bw % 2), step < 0 ? 1 : 0, 0, false);
    });
  }
  layer(p, (l) => {
    // the hips: a bronze girdle the legs hang from
    const M = s.mat ?? LIME;
    l.rect(bx + 1, by + bh - 1, bw - 2, 2, BRONZE[1]);
    block(l, bx, by, bw, bh, s.body.top, M, 2);
    // the lid enamelled in the side's colour, seen from every view: with only the pauldrons and a chest plate a
    // Council army on snow or at night showed almost no side (round 5); the Colossus keeps its bronze. The lid's
    // mass is the ramp's middle, lit only at its edges (the ramp's top, a pale steel, read as sheen on snow). Two rows
    // of face under the top, not one: the head sits on the lid's first row, and at 1× what was left was a stripe two
    // pixels deep that never made a patch (round 6, tools/audit/teamcheck.mjs)
    if (!s.mat) block(l, bx, by, bw, s.body.top + 2, s.body.top, ENAMEL, 0);
    if (s.crown) {
      const cw = side ? s.crown.d : s.crown.w;
      block(l, bx + Math.floor((bw - cw) / 2) - (side ? 1 : 0), by - s.crown.h + 1 - (s.crown.up ?? 0), cw, s.crown.h, 1, M);
    }
    band(l, bx, by + bh - 3, bw, 3);
    grime(l, bx, by + bh - 5, bw, 4, bw + bh, M);
    const sy = by + s.slot.y;
    if (s.bare) {
      // the unit draws its own face
    } else if (view === 'down') {
      // the brow: a lit ledge over the slot, a row of shadow under it
      const sx = bx + Math.floor((bw - s.slot.w) / 2);
      l.rect(sx - 1, sy - 1, s.slot.w + 2, 1, LIME[5]);
      slot(l, sx, sy, s.slot.w, s.slot.h);
      plate(l, bx + Math.floor((bw - s.plate.w) / 2), by + s.plate.y, s.plate.w, s.plate.h);
    } else if (side) {
      // the slot turns the front corner; the brow juts a pixel past it
      l.rect(bx + bw - 3, sy - 1, 4, 1, LIME[5]);
      slot(l, bx + bw - 3, sy, 3, s.slot.h);
      l.set(bx + bw, sy - 1, LIME[4]);
      l.rect(bx + bw - 1, by + s.plate.y, 1, s.plate.h, TEAM[2]);
    } else {
      // from behind: a vent grille, dimly lit, and the chest's plate repeated on the back
      grille(l, bx + 2, Math.max(by + 2, sy), bw - 4);
      plate(l, bx + Math.floor((bw - s.plate.w) / 2), by + s.plate.y + 1, s.plate.w, s.plate.h);
    }
    s.dress?.(l, f);
  });
  if (side) {
    layer(p, (l) => leg(l, cx, step > 0 ? 1 : 0, step * 3, false));
    layer(p, (l) => {
      pauldron(l, sA, false);
      arm(l, sA, pose.hA, false);
    });
  } else {
    layer(p, (l) => {
      pauldron(l, sA, false);
      pauldron(l, sB, false);
      arm(l, sA, pose.hA, false);
      arm(l, sB, pose.hB, false);
    });
  }
  if (s.front) layer(p, (l) => s.front!(l, f, pose));
  return p;
}

// ---------------------------------------------------------------------------
// Frames in the shared layout

/** The 8 headings (0 = south, clockwise via east) to the three drawn views. */
const VIEW8: View[] = ['down', 'side', 'side', 'side', 'up', 'side', 'side', 'side'];
const SETS: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];
const LEYS = new Set(LEY);

/** A wreck: its ley gone out (the slot and core dark), slumped toward its feet, stones fallen beside it. */
function wreck(src: Pix, k: number, rubble: boolean): Pix {
  const out = buckle(src, k);
  for (let i = 0; i < out.px.length; i++) if (out.px[i] && LEYS.has(out.px[i] & 0xffffff)) out.px[i] = 0x1000000 | SLOT;
  if (rubble) {
    let y1 = 0,
      x0 = out.w,
      x1 = 0;
    for (let i = 0; i < out.px.length; i++)
      if (out.px[i]) {
        y1 = Math.max(y1, (i / out.w) | 0);
        x0 = Math.min(x0, i % out.w);
        x1 = Math.max(x1, i % out.w);
      }
    for (let n = 0; n < Math.round((x1 - x0) / 3); n++) {
      const x = x0 - 2 + Math.floor(hash2(n, out.w, 7) * (x1 - x0 + 4));
      const y = y1 - Math.floor(hash2(n, out.h, 9) * 2);
      if (out.inside(x, y) && !out.px[y * out.w + x]) {
        out.set(x, y, LIME[2]);
        if (out.inside(x + 1, y)) out.set(x + 1, y, LIME[1]);
        if (out.inside(x, y - 1) && !out.px[(y - 1) * out.w + x]) out.set(x, y - 1, LIME[4]);
      }
    }
  }
  return out;
}

/** A drawn unit in the shared sheet layout: every facing, its walk, its strike (held on the last pose), its fall. */
export function sheetOf(W: number, draw: (v: View, a: Act, i: number) => Pix, o: { ay?: number; air?: boolean } = {}): MWFrames {
  const frames: Pix[][] = [];
  const cache = new Map<string, Pix>();
  const get = (v: View, a: Act, i: number) => {
    const key = v + a + i;
    let q = cache.get(key);
    if (!q) cache.set(key, (q = draw(v, a, i)));
    return q;
  };
  for (let dir = 0; dir < 8; dir++) {
    const view = VIEW8[dir];
    const fx = (q: Pix) => (dir > 4 ? flipX(q) : q);
    const walk = [0, 1, 2, 3].map((i) => fx(get(view, 'walk', i)));
    const atk = [0, 1, 2, 3].map((i) => fx(get(view, 'attack', i)));
    const body = walk[0];
    const die = o.air ? [tint(body, 0.92, 14), tint(wreck(body, 0.7, false), 0.9), tint(wreck(body, 0.45, false), 0.78)] : [tint(body, 0.92, 14), tint(wreck(body, 0.72, true), 0.92), tint(wreck(body, 0.5, true), 0.8)];
    frames.push([body, ...walk, ...atk, ...die]);
  }
  return { frames, w: W, h: W, ax: W / 2, ay: o.ay ?? W - 2, sets: SETS.map((s) => ({ ...s })) };
}

// ---------------------------------------------------------------------------
// Gear

/** Fire, for the Torcher's lamp and the Beadle's fuse (fire may be saturated: ART-DIRECTION). */
const FIRE = [0x6a3c18, 0xb8702c, 0xe0a048, 0xf8d878];
/** Ashlar herself: skin, and the verdigris mitre of the Undrunk council. */
const SKIN = [0x6a4a36, 0x947058, 0xb88e6e, 0xd4ae8a];
const bronzeAt = (v: number) => BRONZE[Math.max(0, Math.min(4, Math.floor(v * 5)))];

/** A mason's maul: a bronze haft and a dressed stone head banded in verdigris, from the fist `h` to the head at `to`. */
function maul(l: Pix, h: XY, to: XY, head: 'up' | 'side' | 'down') {
  rod(l, h[0], h[1], to[0], to[1], 1.6, BRONZE);
  const [x, y] = to;
  if (head === 'side') {
    block(l, x - 2, y - 2, 5, 4, 1);
    l.rect(x - 2, y, 5, 1, VERD[2]);
  } else {
    block(l, x - 3, y - 2, 6, 4, 1);
    l.rect(x - 3, y, 6, 1, VERD[2]);
    l.set(x - 3, y, BRONZE[3]);
    l.set(x + 2, y, BRONZE[3]);
  }
}

/** A banded bronze barrel from (x0, y0) to its muzzle at (x1, y1), `w` thick, verdigris bands along it. */
function barrel(l: Pix, x0: number, y0: number, x1: number, y1: number, w: number, bands = 3) {
  rod(l, x0, y0, x1, y1, w, BRONZE);
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / len,
    ny = (x1 - x0) / len;
  for (let k = 1; k <= bands; k++) {
    const t = k / (bands + 1);
    const x = x0 + (x1 - x0) * t,
      y = y0 + (y1 - y0) * t;
    const r = w / 2 + 0.4;
    l.line(Math.round(x - nx * r), Math.round(y - ny * r), Math.round(x + nx * r), Math.round(y + ny * r), VERD[3]);
  }
}

/** A muzzle or lens of ley light, `r` across, charged by `k` (0 dim … 2 firing), in a bronze rim. */
function lens(l: Pix, x: number, y: number, r: number, k = 0) {
  l.ellipse(x, y, r + 0.8, r + 0.8, BRONZE[2]);
  core(l, x, y, r, r, 0.55 + k * 0.35);
}

// ---------------------------------------------------------------------------
// The Mech Mason: the line. A headless block of dressed stone with a slot for a face and a stepped brow over it, a
// squared team plate, square legs on bronze knees, a mason's maul.

const MASON: BotSpec = {
  W: 28,
  body: { w: 14, h: 11, top: 2, d: 12 },
  crown: { w: 8, h: 3, d: 7 },
  slot: { w: 10, y: 4, h: 2 },
  plate: { w: 6, h: 5, y: 6 },
  legs: { len: 8, w: 5, gap: 4 },
  arm: { pauldron: 5, fist: 3, w: 2.4 },
  pose(f) {
    const { view, act, i, sA, sB } = f;
    const sw = act === 'walk' ? STEP[i % 4] : 0;
    if (view === 'side') {
      if (act === 'attack') return { hA: i === 0 ? [sA[0] - 2, sA[1] - 3] : i === 1 ? [sA[0] + 3, sA[1] - 1] : [sA[0] + 5, sA[1] + 5], hB: null };
      return { hA: [sA[0] + 3 + sw, sA[1] + 6], hB: null };
    }
    const out = view === 'down' ? -1 : 1;
    if (act === 'attack') {
      const hA: XY = i === 0 ? [sA[0] + out * 1, sA[1] - 4] : i === 1 ? [sA[0] + out * 3, sA[1] + 1] : [sA[0] + out * 2, sA[1] + 7];
      return { hA, hB: [sB[0] - out * 1, sB[1] + 7] };
    }
    return { hA: [sA[0] + out * 1, sA[1] + 7 - Math.max(0, sw)], hB: [sB[0] - out * 1, sB[1] + 7 - Math.max(0, -sw)] };
  },
  front(l, f, p) {
    const h = p.hA!;
    const { view, act, i } = f;
    if (view === 'side') {
      // carried upright before it; raised back over the head; swung down in front on the blow
      if (act !== 'attack') maul(l, h, [h[0] + 1, h[1] - 11], 'up');
      else if (i === 0) maul(l, h, [h[0] - 3, h[1] - 8], 'up');
      else if (i === 1) maul(l, h, [h[0] + 6, h[1] - 6], 'side');
      else maul(l, h, [h[0] + 6, h[1] + 3], 'down');
      return;
    }
    const out = view === 'down' ? -1 : 1;
    if (act !== 'attack') maul(l, h, [h[0] + out, h[1] - 12], 'up');
    else if (i === 0) maul(l, h, [h[0] - out * 3, h[1] - 9], 'up');
    else if (i === 1) maul(l, h, [h[0] + out * 6, h[1] - 6], 'side');
    else maul(l, h, [h[0] + out * 5, h[1] + 2], 'down');
  },
};

// ---------------------------------------------------------------------------
// The Lobber: mobile artillery. Squat and wide on short legs, a bronze mortar on its back tilted up.

const LOBBER: BotSpec = {
  W: 30,
  body: { w: 18, h: 9, top: 2, d: 14 },
  slot: { w: 8, y: 3, h: 2 },
  plate: { w: 6, h: 3, y: 5 },
  legs: { len: 6, w: 5, gap: 6 },
  arm: { pauldron: 4, fist: 3, w: 2 },
  pose(f) {
    const { view, sA, sB } = f;
    if (view === 'side') return { hA: [sA[0] + 3, sA[1] + 5], hB: null };
    const out = view === 'down' ? -1 : 1;
    return { hA: [sA[0] + out, sA[1] + 5], hB: [sB[0] - out, sB[1] + 5] };
  },
  behind(l, f) {
    const { view, act, i, bx, by, bw } = f;
    // on the shot the tube kicks back a pixel and the shell's light leaves the muzzle
    const kick = act === 'attack' && i === 1 ? 1 : 0;
    const fired = act === 'attack' && i === 1;
    if (view === 'side') {
      const x0 = bx + 3,
        y0 = by + 3 + kick;
      const x1 = bx + bw - 1 - kick,
        y1 = by - 9 + kick;
      barrel(l, x0, y0, x1, y1, 5, 2);
      l.ellipse(x1 + 0.5, y1 - 0.5, 2.6, 1.8, BRONZE[3]);
      l.ellipse(x1 + 0.7, y1 - 0.7, 1.6, 1, fired ? LEY[4] : SLOT);
      return;
    }
    // head-on and from behind the mortar stands up over the back, its mouth (or breech) toward the sky
    const mx = bx + Math.floor(bw / 2);
    pipe(l, mx, by - 7 + kick, by + 2, 3.5, BRONZE);
    for (const y of [by - 4 + kick, by - 1]) l.rect(mx - 4, y, 8, 1, VERD[3]);
    l.ellipse(mx, by - 7 + kick, 4, 1.8, BRONZE[3]);
    if (view === 'down') l.ellipse(mx, by - 7 + kick, 2.6, 0.9, fired ? LEY[4] : SLOT);
    else l.ellipse(mx, by - 7 + kick, 2.6, 0.9, BRONZE[1]);
    // the mortar's cradle: two bronze cheeks
    for (const sx of [-6, 4]) l.rect(mx + sx, by - 2, 2, 4, BRONZE[2]);
  },
};

// ---------------------------------------------------------------------------
// Parcival: the armoured assault bot, the tallest wrought. Plated, a tall armoured crown with the slot in it, and a
// long ley cannon on one arm whose muzzle charges from a glint to a beam.

const PARCIVAL: BotSpec = {
  W: 40,
  body: { w: 16, h: 13, top: 2, d: 13 },
  crown: { w: 10, h: 7, d: 9 },
  slot: { w: 8, y: -4, h: 2 },
  plate: { w: 6, h: 5, y: 4 },
  legs: { len: 16, w: 6, gap: 5 },
  arm: { pauldron: 7, fist: 4, w: 3 },
  pose(f) {
    const { view, act, sA, sB } = f;
    if (view === 'side') return { hA: act === 'attack' ? [sA[0] + 5, sA[1] + 4] : [sA[0] + 3, sA[1] + 8], hB: null };
    const out = view === 'down' ? -1 : 1;
    return { hA: act === 'attack' ? [sA[0] + out * 2, sA[1] + 5] : [sA[0] + out * 2, sA[1] + 9], hB: [sB[0] - out, sB[1] + 9] };
  },
  dress(l, f) {
    // plating: grooves across the body, and a seam down one side of the chest
    const { bx, by, bw, bh, view } = f;
    for (const y of [by + 3, by + bh - 6]) for (let x = bx + 1; x < bx + bw - 1; x++) if (l.has(x, y)) l.set(x, y, LIME[1]);
    if (view !== 'side') for (let y = by + 4; y < by + bh - 6; y++) l.set(bx + 2, y, LIME[2]);
  },
  front(l, f, p) {
    const h = p.hA!;
    const { view, act, i } = f;
    const k = act === 'attack' ? [0.6, 1.2, 2, 2][i] : 0;
    if (view === 'side') {
      // the cannon along the forearm, out past the fist; levelled on the strike
      const mx = h[0] + (act === 'attack' ? 13 : 10),
        my = h[1] + (act === 'attack' ? -1 : 4);
      barrel(l, h[0] - 4, h[1] - (act === 'attack' ? 1 : 2), mx, my, 4, 3);
      lens(l, mx + 1, my, 1.6, k);
      if (act === 'attack' && i >= 2) for (let x = mx + 3; x < l.w; x++) l.set(x, my, x % 2 ? LEY[4] : LEY[3]);
      return;
    }
    const out = view === 'down' ? -1 : 1;
    if (act === 'attack' && view === 'down') {
      // levelled at the camera: the barrel foreshortened to its banded drum, the muzzle a disc of light
      pipe(l, h[0], h[1] - 2, h[1] + 3, 3, BRONZE);
      l.rect(h[0] - 3, h[1], 6, 1, VERD[3]);
      lens(l, h[0], h[1] + 3, 2.4, k);
      return;
    }
    // at rest the cannon hangs along the arm to below the knee, its lens glinting at the foot
    const mx = h[0] + out,
      my = h[1] + 12;
    barrel(l, h[0], h[1] - 4, mx, my, 4, 3);
    lens(l, mx, my + 1, 1.4, k);
  },
};

// ---------------------------------------------------------------------------
// Parishield: the mobile shield. A compact wrought carrying a bronze ward ring stood up behind its shoulders, nodes of
// ley round it, and a woken Undrunk's light at its heart where the plate would be.

const PARISHIELD: BotSpec = {
  W: 32,
  body: { w: 12, h: 10, top: 2, d: 10 },
  // (its head clear of the lid, under the ring: on it, the lid's enamel was two rows either side of the head)
  crown: { w: 6, h: 2, d: 5, up: 1 },
  slot: { w: 8, y: 3, h: 2 },
  plate: { w: 4, h: 3, y: 6 },
  legs: { len: 7, w: 4, gap: 3 },
  arm: { pauldron: 6, fist: 3, w: 2 },
  bare: true,
  pose(f) {
    const { view, act, i, sA, sB } = f;
    const lift = act === 'attack' ? [2, 5, 6, 6][i] : 0;
    if (view === 'side') return { hA: [sA[0] + 2 + (lift ? 2 : 0), sA[1] + 6 - lift], hB: null };
    const out = view === 'down' ? -1 : 1;
    return { hA: [sA[0] + out * (1 + (lift ? 1 : 0)), sA[1] + 6 - lift], hB: [sB[0] - out * (1 + (lift ? 1 : 0)), sB[1] + 6 - lift] };
  },
  behind(l, f) {
    const { view, act, i, bx, by, bw } = f;
    const k = act === 'attack' ? [1, 2, 3, 3][i] : 0;
    const cx = bx + bw / 2 - 0.5,
      cy = by + 1;
    const rx = view === 'side' ? 4.5 : 11,
      ry = 10;
    const inner = view === 'side' ? 0.6 : 0.8;
    // the ring: a thick bronze hoop, lit on its upper left, ley nodes at its quarters, brighter as it casts
    l.ellipse(cx, cy, rx + 1.2, ry + 1.2, (x, y, nx, ny) => {
      const d = Math.sqrt(nx * nx + ny * ny);
      if (d < inner) return null;
      if (k >= 2 && d < inner + 0.08) return LEY[2];
      return bronzeAt(0.55 - (nx + ny) * 0.3);
    });
    if (view !== 'side') {
      for (const [dx, dy] of [[0, -ry - 0.2], [-rx - 0.2, 0], [rx + 0.2, 0]] as const) {
        const x = Math.round(cx + dx),
          y = Math.round(cy + dy);
        l.rect(x - 1, y - 1, 2, 2, LEY[Math.min(4, 2 + k)]);
      }
      // the ring's mounts: struts to the shoulders, each with a team plate (5 square: at 4 the enamel inside its
      // rim was two pixels, and the Parishield the least sided of the wrought)
      for (const sx of [-1, 1]) {
        const x = Math.round(cx + sx * (rx - 2));
        rod(l, x, cy + 4, x - sx * 3, cy + 6, 2, VERD);
        plate(l, x - 2 - (sx > 0 ? 1 : 0), cy, 5, 5);
      }
    } else {
      l.rect(Math.round(cx) - 1, Math.round(cy - ry) - 1, 2, 2, LEY[k ? 4 : 2]);
      plate(l, Math.round(cx) - 3, Math.round(cy) + 1, 6, 5);
    }
  },
  dress(l, f) {
    const { view, act, i, bx, by, bw } = f;
    const k = act === 'attack' ? [1, 1.4, 1.8, 1.8][i] : 0.8;
    // (the brow and slot a row lower than the other wrought's, under the lid's three rows of enamel: at the row above
    // they cut it to a two-pixel stripe)
    if (view === 'down') {
      const sx = bx + Math.floor((bw - 8) / 2);
      l.rect(sx - 1, by + 3, 10, 1, LIME[5]);
      slot(l, sx, by + 4, 8, 2);
      // the heart: an Undrunk's light in a bronze ring
      l.ellipse(bx + bw / 2, by + 8, 3, 2.2, BRONZE[1]);
      core(l, bx + bw / 2, by + 8, 2.2, 1.5, k);
    } else if (view === 'side') {
      l.rect(bx + bw - 3, by + 3, 4, 1, LIME[5]);
      slot(l, bx + bw - 3, by + 4, 3, 2);
      l.rect(bx + bw - 1, by + 6, 1, 3, LEY[2]);
    } else {
      l.rect(bx + bw / 2 - 2, by + 4, 4, 3, SLOT);
      l.set(bx + bw / 2 - 1, by + 5, LEY[1]);
      l.set(bx + bw / 2, by + 5, LEY[2]);
    }
  },
};

// ---------------------------------------------------------------------------
// The Fat Golem: the walking factory. A blocky giant with a cistern for a chest and a hatch in its belly that a unit
// steps out of; two stacks on its back.

const GOLEM: BotSpec = {
  W: 46,
  body: { w: 24, h: 19, top: 3, d: 18 },
  crown: { w: 12, h: 3, d: 9 },
  slot: { w: 12, y: 2, h: 2 },
  plate: { w: 6, h: 4, y: 3 },
  legs: { len: 9, w: 8, gap: 7 },
  arm: { pauldron: 8, fist: 6, w: 4 },
  bare: true,
  pose(f) {
    const { view, act, i, sA, sB } = f;
    const sw = act === 'walk' ? STEP[i % 4] : 0;
    const jab = act === 'attack' ? [0, 2, 4, 4][i] : 0;
    if (view === 'side') return { hA: [sA[0] + 2 + jab + sw, sA[1] + 12 - jab], hB: null };
    const out = view === 'down' ? -1 : 1;
    return { hA: [sA[0] + out * 2, sA[1] + 12 - jab - Math.max(0, sw)], hB: [sB[0] - out * 2, sB[1] + 12 - Math.max(0, -sw)] };
  },
  behind(l, f) {
    // two stacks over the back, smoke-blackened at the lip
    const { view, bx, by, bw } = f;
    const xs = view === 'side' ? [bx + 2] : [bx + 4, bx + bw - 7];
    for (const x of xs) {
      block(l, x, by - 7, 4, 9, 1, BRONZE);
      l.rect(x, by - 7, 4, 1, LIME[0]);
      l.rect(x, by - 4, 4, 1, VERD[2]);
    }
  },
  dress(l, f) {
    const { view, act, i, bx, by, bw, bh } = f;
    const mx = bx + Math.floor(bw / 2);
    if (view === 'down') {
      const sx = mx - 6;
      l.rect(sx - 1, by + 1, 14, 1, LIME[5]);
      slot(l, sx, by + 2, 12, 2);
      // the cistern: a banded bronze tank, a gauge of ley in its window
      // (in verdigris on the stone, bronze-hooped: in bronze it was a smear on the body)
      l.ellipse(mx - 0.5, by + 9.5, 8.5, 5.5, BRONZE[0]);
      l.ellipse(mx - 0.5, by + 9.5, 8, 5, (x, y, nx, ny) => VERD[Math.max(0, Math.min(4, Math.floor((0.62 - (nx + ny) * 0.34) * 5)))]);
      for (const y of [by + 6, by + 13]) for (let x = mx - 8; x < mx + 8; x++) if (VERD.includes(l.col(x, y))) l.set(x, y, x === mx - 7 || x === mx + 6 ? BRONZE[4] : BRONZE[2]);
      // the gauge: a window across the tank, ley to the level the factory has drawn
      // (upright: a window across the tank under the slot was a grinning mouth)
      l.rect(mx - 2, by + 6, 3, 8, BRONZE[3]);
      l.rect(mx - 1, by + 7, 1, 6, SLOT);
      const fill = act === 'attack' ? 6 : 4;
      l.rect(mx - 1, by + 13 - fill, 1, fill, LEY[3]);
      l.set(mx - 1, by + 13 - fill, LEY[4]);
      plate(l, mx - 3, by + 14, 6, 3);
      // the hatch: an arched door in the belly, light behind it
      const hy = by + bh - 4;
      l.rect(mx - 4, hy, 8, 6, BRONZE[1]);
      l.rect(mx - 3, hy + 1, 6, 5, SLOT);
      l.rect(mx - 2, hy, 4, 1, BRONZE[1]);
      l.rect(mx - 2, hy + 4, 4, 2, LEY[act === 'attack' && i >= 1 ? 2 : 1]);
      l.rect(mx - 1, hy + 2, 2, 2, LEY[1]);
    } else if (view === 'side') {
      l.rect(bx + bw - 3, by + 1, 4, 1, LIME[5]);
      slot(l, bx + bw - 3, by + 2, 3, 2);
      // the tank's flank and a team plate on it
      l.ellipse(bx + bw / 2, by + 9.5, 6, 5, (x, y, nx, ny) => bronzeAt(0.6 - (nx + ny) * 0.3));
      l.rect(bx + bw / 2 - 6, by + 9, 12, 1, VERD[2]);
      plate(l, bx + Math.floor(bw / 2) - 3, by + 5, 6, 4);
      l.rect(bx + bw - 1, by + bh - 6, 1, 5, SLOT);
    } else {
      grille(l, bx + 3, by + 3, bw - 6, 2);
      plate(l, mx - 3, by + 9, 6, 4);
    }
  },
};

// ---------------------------------------------------------------------------
// Supreme Councillor Ashlar's armoured command suit: a walking block of stone and bronze a size over the Mason, a ley
// core in the chest, the build lens on one arm and the Sluice Lance on the other, Ashlar in the open cockpit on top
// under the stepped verdigris mitre of the Undrunk council.

const ASHLAR_SUIT: BotSpec = {
  W: 46,
  body: { w: 20, h: 15, top: 2, d: 15 },
  slot: { w: 0, y: 0, h: 0 },
  plate: { w: 0, h: 0, y: 0 },
  legs: { len: 11, w: 7, gap: 6 },
  arm: { pauldron: 7, fist: 4, w: 3.4 },
  bare: true,
  pose(f) {
    const { view, act, i, sA, sB } = f;
    const sw = act === 'walk' ? STEP[i % 4] : 0;
    if (view === 'side') return { hA: act === 'attack' ? [sA[0] + 5, sA[1] + 5] : [sA[0] + 1 + sw, sA[1] + 9], hB: null };
    const out = view === 'down' ? -1 : 1;
    const raise = act === 'attack' ? [2, 4, 5, 5][i] : 0;
    return { hA: [sA[0] + out * 2, sA[1] + 9 - raise - Math.max(0, sw)], hB: [sB[0] - out * 2, sB[1] + 9 - Math.max(0, -sw)] };
  },
  behind(l, f) {
    // the cockpit's back plate rising behind her, enamelled in the side's colour like a seat of office, a vent across
    // it (in stone, the Councillor's pauldron plates were her only side, under a tenth of her at 1×)
    const { view, bx, by, bw } = f;
    const w = view === 'side' ? 8 : 12;
    const x = bx + Math.floor((bw - w) / 2) - (view === 'side' ? 2 : 0);
    block(l, x, by - 7, w, 9, 2, ENAMEL);
    l.rect(x + 2, by - 4, w - 4, 1, VERD[2]);
  },
  dress(l, f) {
    const { view, act, i, bx, by, bw } = f;
    const mx = bx + Math.floor(bw / 2);
    if (view === 'side') {
      // Ashlar in profile in the open cockpit, the mitre stepping up over her
      const hx = bx + Math.floor(bw / 2) + 1;
      l.rect(hx - 4, by - 1, 9, 2, SLOT);
      l.rect(hx - 1, by - 3, 3, 3, SKIN[2]);
      l.set(hx + 1, by - 2, SKIN[1]);
      l.rect(hx - 2, by - 5, 4, 2, VERD[3]);
      l.rect(hx - 1, by - 7, 2, 2, VERD[2]);
      l.set(hx, by - 6, LEY[3]);
      l.rect(hx - 3, by - 1, 6, 1, TEAM[3]);
      l.rect(bx + bw - 4, by - 1, 4, 1, BRONZE[3]);
      // the core's light at the chest's front edge
      l.rect(bx + bw - 2, by + 5, 2, 4, LEY[3]);
      l.rect(bx + bw - 1, by + 6, 1, 2, LEY[4]);
      band(l, bx, by + 3, bw, 3);
      return;
    }
    if (view === 'down') {
      // the cockpit: an open hatch, its rim in bronze, Ashlar's head and shoulders in it
      l.rect(mx - 5, by - 1, 10, 3, SLOT);
      l.rect(mx - 6, by - 2, 12, 1, BRONZE[3]);
      l.rect(mx - 6, by + 2, 12, 1, BRONZE[2]);
      // her mantle in the side's colour, her face, the stepped mitre
      l.rect(mx - 3, by, 6, 2, TEAM[3]);
      l.rect(mx - 3, by, 6, 1, TEAM[4]);
      l.rect(mx - 1, by - 3, 3, 3, SKIN[2]);
      l.set(mx - 1, by - 2, SKIN[0]);
      l.set(mx + 1, by - 2, SKIN[0]);
      l.rect(mx - 2, by - 5, 5, 2, VERD[3]);
      l.rect(mx - 1, by - 7, 3, 2, VERD[2]);
      l.set(mx, by - 6, LEY[3]);
      // the core in the chest, in a bronze collar
      const k = act === 'attack' ? [1.1, 1.4, 1.7, 1.7][i] : 1;
      l.ellipse(mx, by + 8, 4.6, 4, BRONZE[1]);
      l.ellipse(mx, by + 8, 4, 3.4, BRONZE[3]);
      core(l, mx, by + 8, 3.2, 2.7, k);
      band(l, bx, by + 3, bw, 3);
    } else {
      // from behind: her back and the hatch's rim; vents either side of the core's housing
      l.rect(mx - 5, by - 1, 10, 2, BRONZE[3]);
      l.rect(mx - 3, by - 3, 6, 2, VERD[2]);
      l.rect(mx - 2, by - 5, 4, 2, VERD[3]);
      grille(l, bx + 3, by + 9, bw - 6, 2);
      plate(l, mx - 2, by + 3, 4, 5);
    }
  },
  front(l, f, p) {
    const { view, act, i, sA, sB } = f;
    const k = act === 'attack' ? [0.6, 1.2, 2, 2][i] : 0.3;
    // team plates on the pauldrons (her chest carries the core), five square so the enamel inside the rim is a patch
    if (view !== 'side')
      for (const s of [sA, sB]) {
        const x = s[0] < f.cx ? s[0] - 5 : s[0] + 1;
        plate(l, x, s[1] - 2, 5, 5);
      }
    else plate(l, sA[0] - 2, sA[1] - 2, 5, 5);
    const h = p.hA!;
    if (view === 'side') {
      // the Sluice Lance: a long bronze projector with a sluice-gate ring, levelled on the shot
      const mx = h[0] + 14,
        my = h[1] + (act === 'attack' ? 0 : 5);
      barrel(l, h[0] - 5, h[1] - 1, mx, my, 4, 3);
      l.rect(mx - 3, my - 3, 2, 6, BRONZE[3]);
      lens(l, mx + 1, my, 1.6, k);
      if (act === 'attack' && i >= 2) for (let x = mx + 3; x < l.w; x++) for (const dy of [-1, 0, 1]) l.set(x, my + dy, dy ? LEY[3] : LEY[4]);
      return;
    }
    const out = view === 'down' ? -1 : 1;
    // the Lance hangs along arm A; the build lens is a bronze ring on fist B
    if (act === 'attack' && view === 'down') {
      pipe(l, h[0], h[1] - 3, h[1] + 4, 3.5, BRONZE);
      l.rect(h[0] - 4, h[1] - 1, 7, 1, VERD[3]);
      lens(l, h[0] - 0.5, h[1] + 4, 2.8, k);
    } else {
      barrel(l, h[0], h[1] - 4, h[0] + out, h[1] + 12, 4, 3);
      lens(l, h[0] + out, h[1] + 13, 1.5, k);
    }
    const b = p.hB!;
    l.ellipse(b[0] - out * 1.5, b[1] + 3, 3.2, 3.2, BRONZE[2]);
    l.ellipse(b[0] - out * 1.5, b[1] + 3, 2.2, 2.2, BRONZE[0]);
    core(l, b[0] - out * 1.5, b[1] + 3, 1.6, 1.6, 0.9);
  },
};

// ---------------------------------------------------------------------------
// The Galvanic Colossus: the experimental. Verdigris bronze over a ley core, a domed crown with the slot in it, a
// gallery of shooters on the shoulders, and tractor claws that close on what they lift.

/** A three-fingered tractor claw from the wrist at (x, y), opening down; `shut` closes it on its catch. */
function claw(l: Pix, x: number, y: number, shut: boolean, spread = 1) {
  const o = shut ? 0.8 : 2.4 * spread;
  rod(l, x - 1, y, x - 1 - o * 1.4, y + 6, 2, BRONZE);
  rod(l, x - 1 - o * 1.4, y + 6, x - 0.5 - o * 0.4, y + 9, 1.6, BRONZE);
  rod(l, x + 1, y, x + 1 + o * 1.4, y + 6, 2, BRONZE);
  rod(l, x + 1 + o * 1.4, y + 6, x + 0.5 + o * 0.4, y + 9, 1.6, BRONZE);
  rod(l, x, y + 1, x, y + 7, 2, BRONZE);
  if (!shut) l.set(x, y + 8, LEY[3]);
}

const COLOSSUS: BotSpec = {
  W: 64,
  body: { w: 28, h: 20, top: 3, d: 20 },
  crown: { w: 14, h: 7, d: 11 },
  slot: { w: 10, y: -4, h: 2 },
  plate: { w: 6, h: 5, y: 3 },
  legs: { len: 18, w: 10, gap: 8 },
  arm: { pauldron: 10, fist: 6, w: 5 },
  mat: VERD,
  bare: true,
  pose(f) {
    const { view, act, i, sA, sB } = f;
    const sw = act === 'walk' ? STEP[i % 4] : 0;
    const reach = act === 'attack' ? [3, 6, 4, 4][i] : 0;
    if (view === 'side') return { hA: [sA[0] + 5 + reach + sw, sA[1] + 15 - reach], hB: null };
    const out = view === 'down' ? -1 : 1;
    return { hA: [sA[0] + out * 3, sA[1] + 16 - reach - Math.max(0, sw)], hB: [sB[0] - out * 3, sB[1] + 16 - Math.max(0, -sw)] };
  },
  dress(l, f) {
    const { view, bx, by, bw, act, i } = f;
    const mx = bx + Math.floor(bw / 2);
    // riveted seams, and the slot in the domed crown
    for (let x = bx + 2; x < bx + bw - 1; x += 4) l.set(x, by + 4, BRONZE[3]);
    if (view === 'down') {
      const sy = by - 4;
      l.rect(mx - 6, sy - 1, 12, 1, VERD[4]);
      slot(l, mx - 5, sy, 10, 2);
      const k = act === 'attack' ? [1.2, 1.6, 1.4, 1.4][i] : 1;
      l.ellipse(mx - 0.5, by + 10, 7, 6, BRONZE[1]);
      l.ellipse(mx - 0.5, by + 10, 6, 5, BRONZE[3]);
      core(l, mx - 0.5, by + 10, 5, 4.2, k);
      // ribs over the core
      for (const dx of [-3, 2]) for (let y = by + 6; y < by + 15; y++) if (l.has(mx + dx, y)) l.set(mx + dx, y, BRONZE[2]);
      plate(l, mx - 3, by + 16, 6, 3);
    } else if (view === 'side') {
      l.rect(bx + bw - 3, by - 5, 3, 1, VERD[4]);
      slot(l, bx + bw - 3, by - 4, 3, 2);
      l.rect(bx + bw - 2, by + 6, 2, 8, LEY[3]);
      l.rect(bx + bw - 1, by + 8, 1, 4, LEY[4]);
      plate(l, bx + 4, by + 7, 6, 5);
    } else {
      grille(l, bx + 4, by + 8, bw - 8, 3);
      plate(l, mx - 3, by + 1, 6, 4);
    }
  },
  behind(l, f) {
    // the gallery: a squat turret on each shoulder, a short barrel each
    const { view, bx, by, bw } = f;
    const xs = view === 'side' ? [bx + Math.floor(bw / 2) - 3] : [bx - 4, bx + bw - 3];
    for (const x of xs) {
      block(l, x, by - 4, 7, 5, 2, BRONZE);
      rod(l, x + 3, by - 3, x + (view === 'up' ? 3 : 7), by - 6, 2, VERD);
    }
  },
  front(l, f, p) {
    const { view, act, i } = f;
    const shut = act === 'attack' && i >= 2;
    if (p.hA) claw(l, p.hA[0], p.hA[1] + 3, shut, view === 'side' ? 0.7 : 1);
    if (p.hB) claw(l, p.hB[0], p.hB[1] + 3, false, 1);
  },
};

// ---------------------------------------------------------------------------
// The Mangoose: the fast bot. A narrow stone body high on two long reverse-jointed legs, a crank-fed bolt-thrower on
// its back, its slot at the front like a hound's muzzle.

function mangoose(view: View, act: Act, i: number): Pix {
  const W = 32;
  const p = new Pix(W, W);
  const foot = W - 3;
  const bob = act === 'walk' && i % 2 === 1 ? -1 : 0;
  // (a short-legged body under a long bolt rail read as a table on legs: it stands tall now, a runner)
  const hipY = foot - 15 + bob;
  const fired = act === 'attack' && i === 1;
  if (view === 'side') {
    const cx = 14;
    const stride = act === 'walk' ? [3, 0, -3, 0][i % 4] : 1;
    // a reversed knee in two clean strokes, a stone-cased thigh raked back to the knee and a bronze shin forward to a
    // flat foot: a "<" per leg. (A bird's three-stroke zigzag, doubled, read as a tangle.) The far leg stands back
    // and in shade.
    const leg = (l: Pix, s: number, far: boolean) => {
      const hx = cx + (far ? -2 : 1),
        kx = hx - 4 + s * 0.4,
        ky = hipY + 7,
        ax = hx + 1 + s,
        ay = foot - 1;
      const B = far ? BRONZE.slice(0, 3) : BRONZE;
      // (thighs cased in the side's enamel: a 6×4 plate on a runner this thin was its only team colour)
      rod(l, hx, hipY, kx, ky, 4.4, far ? [TEAM[2], TEAM[2], TEAM[3]] : [TEAM[2], TEAM[3], TEAM[3], TEAM[3], TEAM[4]], far ? -0.1 : 0.05);
      rod(l, kx, ky, ax, ay, 2.6, far ? VERD.slice(0, 3) : VERD);
      l.rect(Math.round(ax) - 2, foot, 6, 1, B[1]);
      l.rect(Math.round(ax) - 1, foot - 1, 4, 1, B[2]);
      joint(l, kx, ky, 2, B);
    };
    layer(p, (l) => leg(l, -stride, true));
    // the body: a wedge of dressed stone leaning into the run, the head thrust forward low like a hound's muzzle with
    // the slot across its snout, a tail-block behind for the counterweight
    layer(p, (l) => {
      const by = hipY - 7;
      block(l, cx - 9, by + 2, 5, 5, 1);
      block(l, cx - 5, by, 12, 9, 2);
      // the back's enamelled lid, as every wrought wears it (the thighs alone were under a tenth of it at 1×)
      block(l, cx - 5, by, 12, 4, 2, ENAMEL, 0);
      block(l, cx + 6, by + 1, 8, 6, 2);
      l.rect(cx + 7, by + 1, 6, 1, LIME[5]);
      slot(l, cx + 9, by + 4, 5, 2);
      plate(l, cx - 3, by + 3, 6, 4);
      band(l, cx - 5, by + 8, 12, 3);
      seam(l, cx - 8, by + 4, 3);
    });
    // the bolt-thrower on its back: a verdigris stock longer than the hull, the bow's limbs swept wide at its muzzle,
    // the crank wheel at the breech
    layer(p, (l) => {
      const by = hipY - 10 + (fired ? 1 : 0);
      rod(l, cx - 8, by + 1, cx + 11, by - 1, 2.4, VERD);
      for (const s of [-1, 1]) {
        l.line(cx + 8, by, cx + 6 - (fired ? -1 : 1), by + s * 5, BRONZE[3]);
        l.line(cx + 9, by, cx + 7 - (fired ? -1 : 1), by + s * 5, BRONZE[4]);
      }
      l.line(cx + 6 - (fired ? -1 : 1), by - 5, cx + (fired ? 9 : 3), by, BRONZE[1]);
      l.line(cx + 6 - (fired ? -1 : 1), by + 5, cx + (fired ? 9 : 3), by, BRONZE[1]);
      joint(l, cx - 6, by + 1, 2.4);
      l.set(cx - 6 + [1, 0, -1, 0][i % 4], by + 1 + [0, 1, 0, -1][i % 4], BRONZE[4]);
      l.set(cx + 12, by - 1, fired ? LEY[4] : BRONZE[4]);
      if (fired) l.set(cx + 13, by - 1, LEY[3]);
    });
    layer(p, (l) => leg(l, stride, false));
    return p;
  }
  // head-on and from behind: a broad hull high between two long legs planted wide, the slotted head-block forward on
  // top, the bow's limbs swept out across it wider than the body
  const cx = 16;
  const by = hipY - 8;
  const lift = act === 'walk' ? STEP[i % 4] : 0;
  layer(p, (l) => {
    for (const s of [-1, 1]) {
      const up = (s < 0 ? lift > 0 : lift < 0) ? 1 : 0;
      const hx = cx + s * 4,
        kx = cx + s * 7,
        ky = hipY + 5 - up,
        ax = cx + s * 6;
      rod(l, hx, hipY, kx, ky, 4.2, [TEAM[2], TEAM[3], TEAM[3], TEAM[3], TEAM[4]]);
      rod(l, kx, ky, ax, foot - 2 - up, 2.6, VERD);
      l.rect(ax - 2, foot - up, 5, 1, BRONZE[2]);
      l.set(ax - 2, foot - 1 - up, BRONZE[3]);
      joint(l, kx, ky, 1.8);
    }
  });
  layer(p, (l) => {
    block(l, cx - 6, by + 3, 12, 9, 2);
    block(l, cx - 6, by + 3, 12, 4, 2, ENAMEL, 0);
    band(l, cx - 6, by + 10, 12, 3);
    // enamel panels down the hull's flanks, so the side reads head-on and from behind as it does in profile
    l.rect(cx - 6, by + 5, 2, 4, TEAM[3]);
    l.set(cx - 6, by + 5, TEAM[4]);
    l.rect(cx + 4, by + 5, 2, 4, TEAM[2]);
    if (view === 'down') plate(l, cx - 2, by + 6, 4, 3);
    else {
      joint(l, cx - 0.5, by + 6, 2.4);
      l.set(cx - 1 + (i % 2), by + 5 + ((i >> 1) % 2), BRONZE[4]);
    }
  });
  layer(p, (l) => {
    // the bow's limbs swept up and out in a V over the shoulders, not level (a level bow over a broad hull was a table)
    const yb = by + (fired ? 1 : 0);
    for (const s of [-1, 1]) {
      l.line(cx + s * 2, yb + 1, cx + s * 9, yb - 4 + (fired ? 2 : 0), BRONZE[4]);
      l.line(cx + s * 2, yb + 2, cx + s * 9, yb - 3 + (fired ? 2 : 0), BRONZE[2]);
    }
    if (view === 'down') {
      l.line(cx - 9, yb - 3 + (fired ? 2 : 0), cx, yb + 3, BRONZE[1]);
      l.line(cx + 9, yb - 3 + (fired ? 2 : 0), cx, yb + 3, BRONZE[1]);
    }
    block(l, cx - 4, by - 3, 8, 6, 2);
    l.rect(cx - 3, by - 3, 6, 1, LIME[5]);
    if (view === 'down') slot(l, cx - 3, by, 6, 2);
    else grille(l, cx - 3, by, 6, 1);
  });
  return p;
}

function beadle(view: View, act: Act, i: number): Pix {
  const W = 24;
  const p = new Pix(W, W);
  const foot = W - 3;
  const heat = act === 'attack' ? [1, 2, 3, 3][i] : 0;
  const scut = act === 'walk' ? STEP[i % 4] : 0;
  const side = view === 'side';
  const cx = 12;
  const by = foot - 5;
  layer(p, (l) => {
    // six legs, thin, scuttling in two tripods
    for (let n = 0; n < 3; n++) {
      const off = n % 2 ? scut : -scut;
      if (side) {
        const x = cx - 5 + n * 5;
        l.line(x, by + 2, x - 1 + off, by + 4, BRONZE[1]);
        l.line(x - 1 + off, by + 4, x - 2 + off, foot, BRONZE[1]);
      } else
        for (const s of [-1, 1]) {
          const y = by + 1 + n;
          l.line(cx + s * 5, y, cx + s * (8 + (n % 2)), y + 2, BRONZE[n === 1 ? 2 : 1]);
          l.line(cx + s * (8 + (n % 2)), y + 2, cx + s * (9 + n) - off, foot, BRONZE[1]);
        }
    }
  });
  layer(p, (l) => {
    // the shell: a low dome enamelled in the side's colour (in bronze it carried no side at all), its head at the
    // front with a slot
    const rx = side ? 8 : 6.5;
    l.ellipse(cx - 0.5, by + 1.5, rx, 3.5, (x, y, nx, ny) => TEAM[Math.max(2, Math.min(4, Math.floor((0.72 - (nx + ny) * 0.32) * 5)))]);
    l.rect(cx - Math.floor(rx), by + 3, Math.floor(rx) * 2, 1, VERD[2]);
    if (side) {
      block(l, cx + 6, by, 4, 4, 1, BRONZE);
      l.rect(cx + 8, by + 1, 2, 1, LEY[heat > 1 ? 4 : 3]);
    } else if (view === 'down') {
      block(l, cx - 3, by + 1, 6, 4, 1, BRONZE);
      slot(l, cx - 2, by + 2, 4, 1);
      plate(l, cx - 6, by + 2, 3, 3);
      plate(l, cx + 3, by + 2, 3, 3);
    } else plate(l, cx - 2, by + 2, 4, 3);
  });
  layer(p, (l) => {
    // the cistern on its back: dressed stone, banded, cracked through with ley about to burst
    const ox = side ? -1 : 0;
    const cy = by - 3;
    l.ellipse(cx - 0.5 + ox, cy, side ? 5 : 4.5, 4.5, (x, y, nx, ny) => LIME[Math.max(0, Math.min(5, Math.floor((0.66 - (nx + ny) * 0.3) * 6)))]);
    l.rect(cx - 5 + ox, cy + 1, 10, 1, VERD[2]);
    const cr: XY[] = [[0, -3], [1, -2], [0, -1], [-1, 0], [0, 2], [2, 0], [3, -1], [-2, -2], [-3, 1], [1, 3]];
    for (const [dx, dy] of cr.slice(0, 4 + heat * 2)) l.set(cx + dx + ox, cy + dy, LEY[Math.min(4, 2 + (heat > 0 ? 1 : 0) + (dx === 0 ? 1 : 0))]);
    // the stopper, and its fuse alight on the strike
    l.rect(cx - 1 + ox, cy - 5, 2, 1, BRONZE[3]);
    if (heat) l.set(cx + ox, cy - 6 - (heat > 2 ? 1 : 0), FIRE[3]);
  });
  return p;
}

// ---------------------------------------------------------------------------
// The flyers: the Torcher (a bronze-ribbed kite with a burning lamp slung under it) and the Humming Kite (small and
// square, one big lens). Both hang on the hover's bob; neither has a slot.

const BOB = [0, 0, -1, -1];

function torcher(view: View, act: Act, i: number): Pix {
  const W = 40;
  const p = new Pix(W, W);
  const bob = BOB[i % 4];
  const side = view === 'side';
  const cx = 20,
    cy = 12 + bob;
  const hw = side ? 7 : 15,
    hh = 9;
  const sway = act === 'walk' ? [0, 1, 0, -1][i % 4] : 0;
  const flare = act === 'attack' ? [1, 2, 3, 2][i] : 0;
  // the lamp: on two chains under the kite, a bronze cage with a fire in it, dripping fire on the drop
  layer(p, (l) => {
    const lx = cx + sway,
      ly = cy + 15;
    l.line(cx - 3, cy + 4, lx - 1, ly - 3, BRONZE[1]);
    l.line(cx + 3, cy + 4, lx + 1, ly - 3, BRONZE[1]);
    block(l, lx - 3, ly - 3, 6, 6, 1, BRONZE);
    l.rect(lx - 2, ly - 1, 4, 3, FIRE[1 + Math.min(2, flare)]);
    l.rect(lx - 1, ly, 2, 1, FIRE[3]);
    if (flare >= 2) for (const [dx, dy] of [[0, 4], [-1, 6], [1, 7]] as const) l.set(lx + dx, ly + dy + (flare - 2), FIRE[dy > 5 ? 2 : 3]);
  });
  // the kite: a broad diamond of stone-grey canvas on verdigris spars, bronze ribs, a team panel at its heart
  layer(p, (l) => {
    const pts: [number, number][] = [[cx, cy - hh], [cx + hw, cy], [cx, cy + hh - 3], [cx - hw, cy]];
    // the canvas enamelled in the side's colour but for its lit upper left, stone-grey: a panel at its heart alone was
    // a twentieth of the flyer at 1×, and the one people's flyer whose side went unseen overhead
    l.poly(pts, (x, y) => {
      const u = x - cx,
        v = y - cy;
      const lit = (u < 0) === (v < 0) ? (u < 0 ? 0.8 : 0.45) : 0.62;
      const t = lit - Math.abs(v / hh) * 0.15;
      if (v > 0 || u > 0) return v >= hh - 4 ? TEAM[2] : u < 0 ? TEAM[4] : TEAM[3];
      return LIME[Math.max(1, Math.min(5, Math.floor(t * 6)))];
    });
    for (let y = cy - 3; y <= cy; y++) for (let x = cx - (side ? 1 : 3); x <= cx + (side ? 1 : 2); x++) if (l.has(x, y)) l.set(x, y, TEAM[y === cy - 3 ? 4 : 3]);
    l.line(cx, cy - hh, cx, cy + hh - 3, VERD[3]);
    l.line(cx - hw, cy, cx + hw, cy, VERD[2]);
    const t = 0.5;
    l.line(Math.round(cx - hw * t), Math.round(cy - hh * (1 - t)), Math.round(cx - hw * t), Math.round(cy + (hh - 3) * (1 - t)), BRONZE[2]);
    l.line(Math.round(cx + hw * t), Math.round(cy - hh * (1 - t)), Math.round(cx + hw * t), Math.round(cy + (hh - 3) * (1 - t)), BRONZE[1]);
    l.set(cx, cy - hh, BRONZE[4]);
    l.set(cx, cy, BRONZE[4]);
  });
  // a box of ley at the kite's keel that keeps it up (a seam, not a surface)
  layer(p, (l) => {
    block(l, cx - 3, cy + 1, 6, 3, 1, BRONZE);
    seam(l, cx - 2, cy + 2, 4);
  });
  return p;
}

function hummingKite(view: View, act: Act, i: number): Pix {
  const W = 28;
  const p = new Pix(W, W);
  const bob = BOB[i % 4];
  const side = view === 'side';
  const cx = 14,
    cy = 11 + bob;
  const k = act === 'attack' ? [1, 1.5, 2, 1.5][i] : 0.8;
  // the vanes that hum: blurred bronze blades either side, a different stroke each frame
  layer(p, (l) => {
    for (const s of side ? [0] : [-1, 1]) {
      const x = cx + s * 10;
      const y = cy - (side ? 9 : 2);
      const a = i % 2;
      l.line(x - 3 + a, y - 1, x + 3 - a, y + 1, BRONZE[3]);
      l.line(x - 3, y, x + 3, y, BRONZE[1]);
      l.set(x, y, BRONZE[4]);
    }
  }, null);
  // the box: a square bronze frame on stone-grey canvas, a team plate under the lens
  layer(p, (l) => {
    const hw = side ? 3 : 7;
    // the canvas enamelled in the side's colour inside its bronze frame (stone-grey, it was the one Council unit with
    // no side at all)
    block(l, cx - hw, cy - 7, hw * 2, 14, 2, ENAMEL);
    l.rect(cx - hw, cy - 7, hw * 2, 1, BRONZE[3]);
    l.rect(cx - hw, cy + 6, hw * 2, 1, BRONZE[1]);
    for (const x of [cx - hw, cx + hw - 1]) l.rect(x, cy - 7, 1, 14, BRONZE[x < cx ? 3 : 1]);
    if (!side) {
      plate(l, cx - 2, cy + 3, 4, 3);
      for (const s of [-1, 1]) rod(l, cx + s * hw, cy - 2, cx + s * (hw + 3), cy - 2, 1.4, VERD);
    } else rod(l, cx, cy - 7, cx, cy - 9, 1.4, VERD);
  });
  // the lens: big and round, the one thing it is for
  layer(p, (l) => {
    if (view === 'up') {
      l.ellipse(cx - 0.5, cy - 1.5, 3, 3, BRONZE[2]);
      l.ellipse(cx - 0.5, cy - 1.5, 1.6, 1.6, BRONZE[0]);
    } else if (side) {
      l.ellipse(cx + 3.5, cy - 1.5, 2, 4, BRONZE[2]);
      core(l, cx + 4, cy - 1.5, 1.2, 3, k);
    } else {
      l.ellipse(cx - 0.5, cy - 1.5, 5, 5, BRONZE[2]);
      l.ellipse(cx - 0.5, cy - 1.5, 4, 4, BRONZE[1]);
      core(l, cx - 0.5, cy - 1.5, 3.2, 3.2, k);
      l.set(cx - 2, cy - 3, LEY[4]);
    }
  });
  // its tether: a short line with a bronze plumb, swaying
  layer(p, (l) => {
    const sw = act === 'walk' ? [0, 1, 0, -1][i % 4] : 0;
    l.line(cx, cy + 7, cx + sw, cy + 12, BRONZE[1]);
    l.set(cx + sw, cy + 13, BRONZE[3]);
  }, null);
  return p;
}

// ---------------------------------------------------------------------------

const DRAW: Partial<Record<string, { W: number; draw: (v: View, a: Act, i: number) => Pix; air?: boolean }>> = {
  melee: { W: MASON.W, draw: (v, a, i) => bot(MASON, v, a, i) },
  ranged: { W: LOBBER.W, draw: (v, a, i) => bot(LOBBER, v, a, i) },
  siege: { W: PARCIVAL.W, draw: (v, a, i) => bot(PARCIVAL, v, a, i) },
  caster: { W: PARISHIELD.W, draw: (v, a, i) => bot(PARISHIELD, v, a, i) },
  golem: { W: GOLEM.W, draw: (v, a, i) => bot(GOLEM, v, a, i) },
  councillor: { W: ASHLAR_SUIT.W, draw: (v, a, i) => bot(ASHLAR_SUIT, v, a, i) },
  colossus: { W: COLOSSUS.W, draw: (v, a, i) => bot(COLOSSUS, v, a, i) },
  cavalry: { W: 32, draw: mangoose },
  sapper: { W: 24, draw: beadle },
  air: { W: 40, draw: torcher, air: true },
  scout: { W: 28, draw: hummingKite, air: true },
};

/** The Council's drawn units in the shared layout; null for any it doesn't draw (they keep their old art). */
export function councilFrames(k: string): MWFrames | null {
  const d = DRAW[k];
  return d ? sheetOf(d.W, d.draw, { air: d.air }) : null;
}

/**
 * One pose of a Council unit, uninked by the bake (its cell is W×W, feet at W-2): the works show the wrought they
 * raise (hero/well.ts), so a gantry's walker is the Mangoose that walks out of it.
 */
export function councilPose(k: string, view: View, act: 'walk' | 'attack' = 'walk', i = 0): Pix | null {
  return DRAW[k]?.draw(view, act, i) ?? null;
}
