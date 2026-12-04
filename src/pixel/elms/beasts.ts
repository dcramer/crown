/**
 * The Night Elms' beasts (ART-BIBLE §3), painted on the rig like the riders:
 *
 * - The Bear of the Clause: the druid in bear shape, a heavy dark bear still wearing his leaf hood, a team ribbon at
 *   its collar, so the bear reads as the druid changed rather than a lair monster.
 * - The Hippogriff: an eagle's fore and a pale beast's hind, great wings beating, a team saddle cloth.
 * - The Night Owl: a dusk-brown owl on broad barred wings, ear tufts up, two lantern eyes of moonlight, team jesses.
 * - The Mountain Gaunt: a giant of mossed stone and bark, long-armed and crowned with moss, that hurls a boulder.
 *
 * Rig units: x forward (profile) or to the viewer's right (head-on), y up from the ground.
 */
import { Pix } from '../Pix';
import { BARK, LEATHER, MOON, MOSS, NIGHTLEAF, TEAM, ball, bar, limb, slab } from './kit';
import { BOB, STRIDE, part, quarterX, type Ask, type Painter } from './rig';
import type { Ramp } from '../palette';

type XY = (v: number) => number;
const frame = (w: number, h: number, foot: number) => {
  const p = new Pix(w, h);
  return { p, X: (x: number) => w / 2 + x, Y: (y: number) => foot - y };
};

// ---------------------------------------------------------------------------------------------------------------
// The Bear of the Clause

const FUR = [0x1a1412, 0x2a201a, 0x3c2e24, 0x524032, 0x6a5442];
const SNOUT = [0x3a2e26, 0x5a4a3c, 0x7a6854];
const CLAW = 0xc4baa0;

function bearLeg(l: Pix, X: XY, Y: XY, x: number, top: number, lift: number, fw: number, r: Ramp) {
  bar(l, Math.round(X(x)), Math.round(Y(top)), Math.round(X(x + fw * 0.4)), Math.round(Y(lift)) - 1, 3, r[2]);
  l.rect(Math.round(X(x + fw * 0.4)), Math.round(Y(lift)) - 1, 4, 2, r[1]);
  l.set(Math.round(X(x + fw * 0.4)) + 3, Math.round(Y(lift)) - 1, CLAW);
}

/** The leaf hood the druid keeps in bear shape: a cap of night leaves over the brow, tufts standing up. */
function leafHood(l: Pix, cx: number, cy: number, rx: number, back: number) {
  ball(l, cx, cy, rx, 2.2, NIGHTLEAF, 0.1);
  for (let i = -2; i <= 2; i++) l.set(Math.round(cx + i * rx * 0.4), Math.round(cy - 2.6 - (i === 0 ? 1 : (i & 1) === 0 ? 0 : 0.5)), NIGHTLEAF[3 + (i & 1)]);
  // the hood's tail of leaves down the nape
  for (let j = 1; j <= 3; j++) l.set(Math.round(cx - back * (rx + j * 0.8)), Math.round(cy + j * 0.6), NIGHTLEAF[2 - (j > 2 ? 1 : 0)]);
}

function bearPaint(a: Ask): Pix {
  const W = 36,
    H = 30,
    FOOT = 27;
  const { p, X, Y } = frame(W, H, FOOT);
  const walking = a.act === 'walk';
  const s = walking ? STRIDE[a.i] : 0;
  const bob = walking ? BOB[a.i] * 0.7 : 0;
  const st = a.act === 'attack' ? a.i : -1;
  if (a.view === 'side') {
    // rear on the windup, slam a forepaw down, bite low
    const rear = st === 0 ? 5 : st === 1 ? 1.5 : 0;
    const by = 9 - bob;
    part(p, (l) => {
      bearLeg(l, X, Y, -8, by, 0, -s, FUR);
      if (rear) limb(l, X(4), Y(by + rear + 2), X(8), Y(by + rear + 4), X(st === 0 ? 9 : 11), Y(st === 0 ? by + rear + 6 : 2), 1.8, FUR, 0.3, -0.2);
      else bearLeg(l, X, Y, 4, by, 0, s, FUR);
    }, 0x171717);
    part(p, (l) => {
      // the haunch, the belly and the great shoulder hump
      ball(l, X(-7), Y(by + 0.5), 6, 5.6, FUR, -0.04);
      ball(l, X(-1), Y(by), 8, 5, FUR, -0.06);
      ball(l, X(4), Y(by + 2 + rear * 0.6), 6.6, 6.4, FUR, 0.06);
      // a ruff of lighter fur at the hump
      for (let x = -2; x <= 6; x++) if ((x & 1) === 0) l.set(Math.round(X(x)), Math.round(Y(by + 7.6 + rear * 0.6 - Math.abs(x - 3) * 0.3)), FUR[4]);
      l.set(Math.round(X(-12.6)), Math.round(Y(by + 2)), FUR[3]);
      bearLeg(l, X, Y, -6, by - 1, walking && a.i === 1 ? 1 : 0, s, FUR);
      if (!rear) bearLeg(l, X, Y, 5.5, by, walking && a.i === 3 ? 1 : 0, -s, FUR);
      else limb(l, X(5), Y(by + rear + 2), X(9), Y(by + rear + 3), X(st === 0 ? 10.5 : 12), Y(st === 0 ? by + rear + 7 : 1), 2, FUR, 0.3, 0.1);
      // the head, low and forward, the muzzle paler
      const hx = 11 + (st === 2 ? 2 : 0),
        hy = by + 1.6 + rear;
      ball(l, X(hx), Y(hy), 3.6, 3.2, FUR, 0.1);
      ball(l, X(hx + 3.2), Y(hy - 1), 2.2, 1.6, SNOUT, 0.2);
      l.set(Math.round(X(hx + 5.2)), Math.round(Y(hy - 0.8)), 0x101010);
      if (st === 2) l.line(Math.round(X(hx + 2)), Math.round(Y(hy - 2.4)), Math.round(X(hx + 4.6)), Math.round(Y(hy - 2.4)), 0x2a1010);
      // a round ear, the eye a glint of moon
      l.set(Math.round(X(hx - 1.2)), Math.round(Y(hy + 3.4)), FUR[3]);
      l.set(Math.round(X(hx + 1.2)), Math.round(Y(hy + 0.6)), MOON[4]);
      leafHood(l, X(hx - 0.6), Y(hy + 2.2), 3, 1);
      // the team ribbon tied at the collar, streaming back
      const fl = walking ? (a.i & 1) : 0;
      l.line(Math.round(X(hx - 3)), Math.round(Y(hy - 2)), Math.round(X(hx - 3.4)), Math.round(Y(hy + 2)), TEAM[3]);
      l.line(Math.round(X(hx - 3.8)), Math.round(Y(hy - 1.6)), Math.round(X(hx - 7)), Math.round(Y(hy - 0.4 + fl)), TEAM[2]);
      l.line(Math.round(X(hx - 3.8)), Math.round(Y(hy - 2.4)), Math.round(X(hx - 6.4)), Math.round(Y(hy - 1.4 + fl)), TEAM[1]);
      if (st === 1)
        for (let k = 0; k < 3; k++) l.line(Math.round(X(13 + k)), Math.round(Y(6 - k)), Math.round(X(15 + k)), Math.round(Y(1 - k * 0.3)), k === 1 ? 0xd8d0c0 : 0x9a9280);
    }, 0x171717);
    return p;
  }
  // head-on and from behind
  const back = a.view === 'up';
  const rear = st === 0 ? 4 : 0;
  const by = 9 - bob;
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      const lift = walking && ((a.i === 1 && sd < 0) || (a.i === 3 && sd > 0)) ? 1 : 0;
      bar(l, Math.round(X(sd * 6)) - 1, Math.round(Y(by)), Math.round(X(sd * 6)) - 1, Math.round(Y(lift)) - 1, 3, FUR[sd < 0 ? 3 : 2]);
      l.rect(Math.round(X(sd * 6)) - 2, Math.round(Y(lift)) - 1, 4, 2, FUR[1]);
      if (!back) for (const c of [-1, 0, 1]) l.set(Math.round(X(sd * 6)) - 1 + c + 1, Math.round(Y(lift)), CLAW);
    }
    ball(l, X(0), Y(by + 3 + rear), 9, 7, FUR, back ? 0 : -0.04);
    if (back) {
      ball(l, X(0), Y(by + 1), 7.6, 5.4, FUR, 0.02);
      l.rect(Math.round(X(-1)), Math.round(Y(by + 1)), 2, 2, FUR[3]);
    }
  }, 0x171717);
  part(p, (l) => {
    const hy = by + 5 + rear;
    if (!back) {
      ball(l, X(0), Y(hy), 4.4, 3.8, FUR, 0.26);
      ball(l, X(0), Y(hy - 1.8), 2.6, 2, SNOUT, 0.3);
      l.rect(Math.round(X(0)) - 1, Math.round(Y(hy - 1.2)), 2, 1, 0x101010);
      for (const sd of [-1, 1]) l.set(Math.round(X(sd * 1.8)) - (sd > 0 ? 1 : 0), Math.round(Y(hy + 0.8)), MOON[4]);
    }
    for (const sd of [-1, 1]) l.set(Math.round(X(sd * 3.6)) - (sd > 0 ? 1 : 0), Math.round(Y(hy + 3.6)), FUR[3]);
    leafHood(l, X(0) - 0.5, Y(hy + 2.6), 3.6, 0);
    // the team collar
    for (let x = -5; x <= 4; x++) l.set(Math.round(X(x)), Math.round(Y(hy - 3.6 + Math.abs(x + 0.5) * 0.3)), TEAM[(x & 1) + 2]);
    if (st === 0) for (const sd of [-1, 1]) limb(l, X(sd * 6), Y(by + 4), X(sd * 8), Y(by + 8), X(sd * 8), Y(by + 12), 1.8, FUR, 0.3, 0.1);
  }, 0x171717);
  return p;
}

export const bear: Painter = { w: 36, h: 30, foot: 27, beast: true, paint: bearPaint };

// ---------------------------------------------------------------------------------------------------------------
// The Hippogriff

/** Pale grey-white feathers for the head and wings, dark-tipped at the primaries. */
const PLUME = [0x34302e, 0x56504c, 0x7e7672, 0xa8a09a, 0xccc4bc];
/** The hind's pelt, a pale fawn-grey. */
const PELT = [0x2c2622, 0x443a32, 0x605244, 0x7c6c5a, 0x968672];
const BEAK = [0x6a5e40, 0x9c8c62, 0xc4b488];

/**
 * A wing from the shoulder: feathers fanned from the wrist, their tips dark, the arm along the leading edge lit, and a
 * bar of the side's colour dyed across the feathers' roots. (A pale flyer with only a saddle cloth carried no side
 * at 1×: the wings are most of it.)
 */
function wing(l: Pix, sx: number, sy: number, wx: number, wy: number, tips: [number, number][], r: Ramp, bar0 = 0.6, lift = 0) {
  for (const [k, [tx, ty]] of tips.entries()) {
    const n = Math.ceil(Math.hypot(tx - wx, ty - wy) * 1.4);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = wx + (tx - wx) * t,
        y = wy + (ty - wy) * t;
      const dyed = t < bar0;
      const c = t > 0.8 ? r[0] : dyed ? TEAM[(k & 1 ? 2 : 3) + lift] : k === 0 ? r[3] : r[2 - (k & 1)];
      l.set(Math.round(x), Math.round(y), c);
      l.set(Math.round(x), Math.round(y) + 1, t > 0.8 ? r[0] : dyed ? TEAM[2 + lift] : r[1]);
    }
  }
  // the coverts: a lit band from the shoulder out along the arm
  bar(l, Math.round(sx), Math.round(sy), Math.round(wx), Math.round(wy), 2, r[4]);
  bar(l, Math.round(sx), Math.round(sy) + 1, Math.round(wx), Math.round(wy) + 1, 1, r[3]);
}

function hippogriffPaint(a: Ask): Pix {
  const W = 44,
    H = 36,
    FOOT = 33;
  const { p, X, Y } = frame(W, H, FOOT);
  // walk is a wingbeat: up, level, down, level; the attack is a stoop with talons forward
  const beat = a.act === 'walk' ? [1, 0, -1, 0][a.i] : a.i === 0 ? 1 : a.i === 1 ? -1 : 0;
  const by = 15 + (a.act === 'walk' ? [0, 0.5, 1, 0.5][a.i] : 0);
  const st = a.act === 'attack' ? a.i : -1;
  if (a.view === 'side') {
    const tipY = by + 2 + beat * 12;
    // the far wing, a step darker, behind everything
    part(p, (l) => wing(l, X(1), Y(by + 3), X(-2), Y(by + 4 + beat * 6), [[X(-10), Y(tipY + 2)], [X(-12), Y(tipY - 1)], [X(-13), Y(tipY - 4)], [X(-12), Y(tipY - 7 + Math.max(0, beat) * 5)]], PLUME.map((c, i) => PLUME[Math.max(0, i - 1)])), 0x171717);
    part(p, (l) => {
      // the hind and its trailing legs, the tail a plume
      ball(l, X(-6), Y(by), 5.4, 4.2, PELT, -0.04);
      limb(l, X(-8), Y(by - 2), X(-11), Y(by - 5), X(-13), Y(by - 6), 1.4, PELT, 0.4);
      limb(l, X(-6), Y(by - 2), X(-8), Y(by - 6), X(-11), Y(by - 8), 1.4, PELT, 0.4, 0.15);
      for (let j = 0; j < 7; j++) {
        l.set(Math.round(X(-11 - j)), Math.round(Y(by + 1 - j * 0.3 + (j > 4 ? beat : 0))), PLUME[j > 4 ? 1 : 3]);
        l.set(Math.round(X(-11 - j)), Math.round(Y(by - j * 0.3)), PLUME[2]);
      }
      // the eagle's breast and neck
      ball(l, X(1.5), Y(by + 1), 6.2, 4.8, PLUME, 0.04);
      // the talons forward on the stoop, tucked in flight
      const tf = st === 1 || st === 2 ? 5 : 1;
      limb(l, X(2), Y(by - 3), X(3 + tf * 0.5), Y(by - 6), X(3 + tf), Y(by - 7 - (tf > 1 ? 0 : -1)), 1.2, BEAK, 0.2);
      for (const c of [0, 1]) l.set(Math.round(X(3 + tf + c)), Math.round(Y(by - 8)), 0x2a2420);
      // the team saddle cloth over the back where wing meets pelt
      slab(l, [[X(-7), Y(by + 3.4)], [X(-1), Y(by + 4.4)], [X(0), Y(by + 1)], [X(-6), Y(by - 0.6)]], TEAM, 0.6, 0.3);
      l.line(Math.round(X(-6)), Math.round(Y(by - 0.6)), Math.round(X(0)), Math.round(Y(by + 1)), TEAM[4]);
      // the head: a crested eagle's, the beak hooked
      // (drawn back and up before the stoop: at rest before it, the strike came out of nothing)
      const hx = 6.6 + (st === 1 ? 1.5 : st === 0 ? -1.5 : 0),
        hy = by + 6 - (st === 1 ? 2 : st === 0 ? -1.5 : 0);
      ball(l, X(hx), Y(hy), 2.8, 2.6, PLUME, 0.2);
      l.set(Math.round(X(hx - 2.6)), Math.round(Y(hy + 2.6)), PLUME[3]);
      l.set(Math.round(X(hx - 3.4)), Math.round(Y(hy + 3.2)), PLUME[2]);
      l.rect(Math.round(X(hx + 2.4)), Math.round(Y(hy + 0.4)), 2, 2, BEAK[2]);
      l.set(Math.round(X(hx + 4.2)), Math.round(Y(hy - 0.8)), BEAK[1]);
      l.set(Math.round(X(hx + 3.2)), Math.round(Y(hy - 1)), BEAK[0]);
      l.set(Math.round(X(hx + 0.8)), Math.round(Y(hy + 0.8)), 0x101010);
      l.set(Math.round(X(hx + 0.4)), Math.round(Y(hy + 1.4)), PLUME[0]);
    }, 0x171717);
    // the near wing over the body
    part(p, (l) => wing(l, X(-1), Y(by + 3), X(-4), Y(by + 5 + beat * 7), [[X(-12), Y(tipY + 3)], [X(-15), Y(tipY)], [X(-16), Y(tipY - 3)], [X(-15), Y(tipY - 6 + Math.max(0, beat) * 5)], [X(-12), Y(tipY - 9 + Math.max(0, beat) * 8)]], PLUME), 0x171717);
    return p;
  }
  const back = a.view === 'up';
  const span = 19 - Math.abs(beat) * 3;
  const tipY = by + 3 + beat * 11;
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      const T = (x: number) => X(sd * x) - (sd > 0 ? 1 : 0);
      wing(l, T(3), Y(by + 4), T(9), Y(by + 5 + beat * 6), [[T(span - 6), Y(tipY - 3)], [T(span - 3), Y(tipY - 1)], [T(span - 1), Y(tipY + 1)], [T(span), Y(tipY + 3)]], back ? PLUME : PLUME.map((c, i) => PLUME[Math.max(0, i - (sd > 0 ? 1 : 0))]));
    }
  }, 0x171717);
  part(p, (l) => {
    if (back) {
      // the hind toward us: rump, the tail plume and the trailing legs
      for (const sd of [-1, 1]) limb(l, X(sd * 2.4), Y(by - 2), X(sd * 2.6), Y(by - 5), X(sd * 2.4), Y(by - 8), 1.3, PELT, 0.4);
      ball(l, X(0), Y(by + 1), 5, 4.6, PELT, 0);
      for (let j = 0; j < 4; j++) l.rect(Math.round(X(0)) - 1, Math.round(Y(by - 2 - j)), 2, 1, PLUME[3 - (j >> 1)]);
      slab(l, [[X(-4.4), Y(by + 5)], [X(4.4), Y(by + 5)], [X(3.6), Y(by + 1)], [X(-3.6), Y(by + 1)]], TEAM, 0.62, 0.3);
      ball(l, X(0), Y(by + 7), 2.4, 2.2, PLUME, 0.1);
    } else {
      ball(l, X(0), Y(by + 1), 5.2, 5, PLUME, 0.06);
      const tf = st === 1 || st === 2 ? 2 : 0;
      for (const sd of [-1, 1]) {
        limb(l, X(sd * 2), Y(by - 3), X(sd * 2.2), Y(by - 5), X(sd * 2), Y(by - 6 - tf), 1.1, BEAK, 0.2);
        l.set(Math.round(X(sd * 2)) - (sd > 0 ? 1 : 0), Math.round(Y(by - 7.4 - tf)), 0x2a2420);
      }
      // the team cloth showing at the shoulders
      for (let x = -4; x <= 3; x++) l.set(Math.round(X(x)), Math.round(Y(by + 4.6)), TEAM[(x & 1) + 2]);
      const hy = by + 7 - (st === 1 ? 2 : st === 0 ? -1.5 : 0);
      ball(l, X(0), Y(hy), 2.8, 2.6, PLUME, 0.2);
      l.rect(Math.round(X(0)) - 1, Math.round(Y(hy - 0.6)), 2, 2, BEAK[2]);
      l.set(Math.round(X(0)), Math.round(Y(hy - 2.4)), BEAK[1]);
      for (const sd of [-1, 1]) l.set(Math.round(X(sd * 1.6)) - (sd > 0 ? 1 : 0), Math.round(Y(hy + 0.6)), 0x101010);
      for (const sd of [-1, 1]) l.set(Math.round(X(sd * 2)) - (sd > 0 ? 1 : 0), Math.round(Y(hy + 2.8)), PLUME[3]);
    }
  }, 0x171717);
  return p;
}

export const hippogriff: Painter = { w: 44, h: 36, foot: 33, beast: true, paint: hippogriffPaint };

// ---------------------------------------------------------------------------------------------------------------
// The Night Owl

/** Dusk-brown plumage barred in shade, a pale facial disc, and two lantern eyes of moonlight: the scout is its eyes. */
const OWL = [0x373133, 0x4e4644, 0x695f59, 0x897a6b, 0xa99b88];
const DISC = [0x6a625c, 0x988e86, 0xc2b8ae];
/**
 * How far out the owl's wings are dyed: to the barred tips (a small bird; half a wing was 6% of it at 1×), a step up
 * the ramp (the dark teal steps sat on its dusk-brown at night).
 */
const OWL_BAR = 0.78;

/** Bars across a painted shape: every other row a step darker where the shape is lit. */
function barred(l: Pix, x0: number, y0: number, x1: number, y1: number, seed: number) {
  for (let y = Math.round(y0); y <= y1; y += 2)
    for (let x = Math.round(x0); x <= x1; x++) {
      if (!l.has(x, y) || ((x * 7 + y * 3 + seed) & 3) === 0) continue;
      const i = OWL.indexOf(l.col(x, y));
      if (i > 1) l.set(x, y, OWL[i - 1]);
    }
}

/** The two lantern eyes, a pixel of dark between them: each a moonlit 2×2, its lower outer corner a step dimmer. */
function eyes(l: Pix, cx: number, y: number) {
  const x = Math.round(cx);
  // a dark brow in a shallow V over them and a pixel of dark between (a dark box round both read as goggles)
  l.line(x - 2, y - 1, x + 2, y - 1, 0x18161a);
  l.set(x, y, 0x18161a);
  l.set(x, y + 1, OWL[1]);
  for (const ex of [x - 2, x + 1]) {
    l.rect(ex, y, 2, 2, MOON[4]);
    l.set(ex + (ex < x ? 0 : 1), y + 1, MOON[3]);
  }
}

function owlPaint(a: Ask): Pix {
  const W = 36,
    H = 30,
    FOOT = 27;
  const { p, X, Y } = frame(W, H, FOOT);
  // the walk is a slow wingbeat (owls glide), the attack a stoop with the talons thrown forward
  const beat = a.act === 'walk' ? [1, 0, -1, 0][a.i] : a.i === 0 ? 1 : a.i === 1 ? -1 : 0;
  const by = 13 + (a.act === 'walk' ? [0, 0.5, 1, 0.5][a.i] : 0);
  const st = a.act === 'attack' ? a.i : -1;
  const shade = OWL.map((c, i) => OWL[Math.max(0, i - 1)]);
  if (a.view === 'side') {
    const tipY = by + 1 + beat * 8;
    // broad round wings: many short fingers fanned from the wrist
    const fan = (dx: number, lift: number): [number, number][] => [[X(-6 + dx), Y(tipY + 3)], [X(-9 + dx), Y(tipY + 1)], [X(-10 + dx), Y(tipY - 2)], [X(-9 + dx), Y(tipY - 5 + lift)], [X(-6 + dx), Y(tipY - 7 + lift)]];
    part(p, (l) => wing(l, X(1), Y(by + 2), X(-2), Y(by + 3 + beat * 4), fan(1, Math.max(0, beat) * 3), shade, OWL_BAR, 1), 0x171717);
    part(p, (l) => {
      // the tail, a short fan
      for (let j = 0; j < 4; j++) l.line(Math.round(X(-4)), Math.round(Y(by - 1 + j * 0.4)), Math.round(X(-8)), Math.round(Y(by - 2 + j)), OWL[j & 1 ? 1 : 2]);
      ball(l, X(0), Y(by), 5, 4, OWL, 0.06);
      barred(l, X(-4), Y(by + 3), X(4), Y(by - 3), 3);
      // the talons, tucked in flight and thrown forward on the stoop, the team's jesses trailing from them
      const tf = st === 1 || st === 2 ? 4 : 0;
      limb(l, X(1), Y(by - 3), X(2 + tf * 0.4), Y(by - 5), X(2 + tf), Y(by - 6 + (tf ? 0 : 1)), 1.1, DISC, 0.2);
      l.set(Math.round(X(3 + tf)), Math.round(Y(by - 7 + (tf ? 0 : 1))), 0x2a2420);
      for (let j = 0; j < 4; j++) l.set(Math.round(X(1 - j)), Math.round(Y(by - 5 - j * 0.4 + (j > 2 ? beat * 0.5 : 0))), TEAM[j < 2 ? 4 : 3]);
      // the head, big and round, the disc and one lantern eye toward us, ear tufts up
      // (drawn back and up before the stoop, as the hippogriff's)
      const hx = 3.6 + (st === 1 ? 1 : st === 0 ? -1.2 : 0),
        hy = by + 4 - (st === 1 ? 1 : st === 0 ? -1.2 : 0);
      ball(l, X(hx), Y(hy), 3.4, 3.2, OWL, 0.16);
      ball(l, X(hx + 1.2), Y(hy - 0.2), 2.2, 2.6, DISC, 0.2);
      l.set(Math.round(X(hx - 1.4)), Math.round(Y(hy + 3.4)), OWL[3]);
      l.set(Math.round(X(hx - 2)), Math.round(Y(hy + 4.2)), OWL[2]);
      const ex = Math.round(X(hx + 1.4)),
        ey = Math.round(Y(hy + 0.8));
      l.rect(ex - 1, ey - 1, 3, 3, 0x18161a);
      l.rect(ex, ey, 2, 2, MOON[4]);
      l.set(ex, ey + 1, MOON[3]);
      l.set(Math.round(X(hx + 3.2)), Math.round(Y(hy - 1)), BEAK[1]);
    }, 0x171717);
    part(p, (l) => wing(l, X(-1), Y(by + 2), X(-3), Y(by + 3 + beat * 5), fan(-1, Math.max(0, beat) * 4), OWL, OWL_BAR, 1), 0x171717);
    return p;
  }
  const back = a.view === 'up';
  const span = 15 - Math.abs(beat) * 2;
  const tipY = by + 2 + beat * 7;
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      const T = (x: number) => X(sd * x) - (sd > 0 ? 1 : 0);
      wing(l, T(3), Y(by + 3), T(8), Y(by + 4 + beat * 4), [[T(span - 6), Y(tipY - 4)], [T(span - 4), Y(tipY - 2)], [T(span - 2), Y(tipY)], [T(span - 1), Y(tipY + 2)], [T(span - 1), Y(tipY + 4)]], back ? OWL : sd > 0 ? shade : OWL, OWL_BAR, 1);
    }
  }, 0x171717);
  part(p, (l) => {
    ball(l, X(0) - 0.5, Y(by), 4.4, 4.8, OWL, 0.06);
    if (back) {
      barred(l, X(-4), Y(by + 4), X(4), Y(by - 4), 5);
      for (let j = 0; j < 3; j++) l.rect(Math.round(X(0)) - 2 + j, Math.round(Y(by - 4.6)), 1, 2, OWL[1 + (j & 1)]);
    } else {
      // the pale breast streaked down with dark (a grid of spots read as buttons)
      ball(l, X(0) - 0.5, Y(by - 0.6), 2.4, 3, DISC, 0.1);
      for (const [dx, y0, n] of [[-1.6, 1, 3], [0.4, 0, 3], [-0.6, -2, 2], [1.4, -1.6, 2]] as const)
        for (let j = 0; j < n; j++) l.set(Math.round(X(dx)), Math.round(Y(by + y0 - j)), OWL[2 + (j & 1)]);
      const tf = st === 1 || st === 2 ? 2 : 0;
      for (const sd of [-1, 1]) {
        const x = Math.round(X(sd * 1.6)) - (sd > 0 ? 1 : 0);
        l.set(x, Math.round(Y(by - 4.4 - tf)), DISC[1]);
        l.set(x, Math.round(Y(by - 5.4 - tf)), 0x2a2420);
      }
    }
    // the team's collar, two rows deep under the head
    for (let x = -3; x <= 2; x++) {
      l.set(Math.round(X(x)), Math.round(Y(by + 2.6)), TEAM[(x & 1) + 3]);
      l.set(Math.round(X(x)), Math.round(Y(by + 1.6)), TEAM[2]);
    }
    // the head: as broad as the body, the tufts standing up
    const hy = by + 5.2 - (st === 1 ? 1 : st === 0 ? -1 : 0);
    ball(l, X(0) - 0.5, Y(hy), 3.8, 3, OWL, back ? 0 : 0.14);
    for (const sd of [-1, 1]) {
      const x = Math.round(X(sd * 2.6)) - (sd > 0 ? 1 : 0);
      l.set(x, Math.round(Y(hy + 3)), OWL[3]);
      l.set(x + sd, Math.round(Y(hy + 4)), OWL[2]);
    }
    if (!back) {
      // the facial disc, its rim dark, and the lantern eyes
      for (const sd of [-1, 1]) ball(l, X(sd * 1.8) - 0.5, Y(hy - 0.2), 2, 2.2, DISC, sd < 0 ? 0.2 : 0.06);
      eyes(l, X(0) - 0.5, Math.round(Y(hy + 0.6)));
      l.set(Math.round(X(0)) - 1, Math.round(Y(hy - 1.8)), BEAK[1]);
    }
  }, 0x171717);
  return p;
}

export const owl: Painter = { w: 36, h: 30, foot: 27, beast: true, paint: owlPaint };

// ---------------------------------------------------------------------------------------------------------------
// The Mountain Gaunt

/** Its hide: weathered bark, brown and pale (as grey stone it was the Rimeswarm's graphite); moss on the boulders. */
const HIDE = [0x514033, 0x635143, 0x786657, 0x8f7c6d, 0xa99586];
const BOULDER = [0x37362a, 0x4c4a3e, 0x636255, 0x7b7a6c, 0x969486];

function mossOn(l: Pix, seed: number) {
  for (let y = 0; y < l.h; y++)
    for (let x = 0; x < l.w; x++) {
      if (!l.has(x, y) || l.has(x, y - 2)) continue;
      const h = ((x * 73856093) ^ (y * 19349663) ^ seed) >>> 0;
      if (h % 3 !== 0) l.set(x, y, MOSS[(h >> 3) % 3 + 1]);
    }
}

function boulder(l: Pix, cx: number, cy: number, r: number) {
  ball(l, cx, cy, r, r * 0.86, BOULDER, 0.06);
  l.set(Math.round(cx - r * 0.3), Math.round(cy - r * 0.2), BOULDER[4]);
  l.line(Math.round(cx - r * 0.2), Math.round(cy + r * 0.1), Math.round(cx + r * 0.4), Math.round(cy + r * 0.3), BOULDER[1]);
}

function gauntPaint(a: Ask): Pix {
  const W = 48,
    H = 46,
    FOOT = 43;
  const { p, X: X0, Y } = frame(W, H, FOOT);
  // a diagonal: his head-on (or back) body turned three-quarters under the profile's throwing arm
  const q = a.view === 'side' ? a.turn : 0;
  const X = q ? quarterX(W / 2, q, 0, 0.95, 0.62) : X0;
  const walking = a.act === 'walk';
  const s = walking ? STRIDE[a.i] : 0;
  const bob = walking ? BOB[a.i] : 0;
  const st = a.act === 'attack' ? a.i : -1;
  const K = 0x171717;
  // A giant, not a boulder with arms: legs a third of him, a chest broad over a narrow waist, the head standing clear
  // of the shoulders under a crown of moss, arms long enough to reach his knees. The boulder is hefted overhead,
  // flung, gone; it never rises past the canvas.
  // at rest he breathes: his chest heaves and his hanging fists drift out and back (a giant held still was a statue)
  const breath = a.act === 'idle' ? [0, 0.6, 1.2, 0.6][a.i & 3] : 0;
  const hip = 13 - bob,
    sh = 25 - bob + breath;
  // an arm in two: a thick upper arm, then a forearm swelling to the fist, so the elbow shows in the silhouette
  const arm = (l: Pix, sx: number, sy: number, ex: number, ey: number, hx: number, hy: number, bias: number) => {
    limb(l, sx, sy, (sx + ex) / 2, (sy + ey) / 2, ex, ey, 2.7, HIDE, 0.25, bias);
    limb(l, ex, ey, (ex + hx) / 2, (ey + hy) / 2, hx, hy, 2.1, HIDE, -0.3, bias - 0.06);
    ball(l, hx, hy + 0.4, 2.6, 2.3, HIDE, bias + 0.04);
  };
  const crown = (l: Pix, hx: number, hy: number, lean: number) => {
    for (let j = -2; j <= 2; j++)
      l.line(Math.round(X(hx + j * 1.2)), Math.round(Y(hy + 2.6)), Math.round(X(hx + j * 1.6 + lean)), Math.round(Y(hy + 5 - Math.abs(j) * 0.8 + (j & 1))), j & 1 ? MOSS[3] : BARK[3]);
  };
  // the near arm: hanging to the knee on the walk, the boulder hefted overhead, flung forward, followed through
  const nearArm = (Xa: (x: number) => number) =>
    part(p, (l) => {
      const hand = st === 0 ? { x: 1, y: sh + 10 } : st === 1 ? { x: 11, y: sh + 5 } : st === 2 ? { x: 12, y: sh - 7 } : { x: 6 + s * 1.5 + breath, y: 6 + breath * 0.5 };
      const elbow = st === 0 ? { x: -3, y: sh + 4 } : st === 1 ? { x: 7, y: sh + 3 } : st === 2 ? { x: 7, y: sh - 4 } : { x: 1.4, y: sh - 8 };
      arm(l, Xa(0.8), Y(sh - 1), Xa(elbow.x), Y(elbow.y), Xa(hand.x), Y(hand.y), 0.06);
      if (st === 0) boulder(l, Xa(hand.x), Y(hand.y + 4), 4.4);
      else if (st === 1) boulder(l, Xa(hand.x + 3.4), Y(hand.y + 2), 4.4);
    }, K);
  if (a.view === 'side' && !q) {
    part(p, (l) => {
      // the far leg and the far arm, a step into shade
      limb(l, X(-2), Y(hip), X(-2 - s * 2), Y(7), X(-2 - s * 3), Y(1), 3, HIDE, 0.2, -0.4);
      arm(l, X(-0.4), Y(sh - 1), X(-2.4), Y(sh - 8), X(-1 - s * 1.5), Y(5.6), -0.4);
    }, K);
    part(p, (l) => {
      // hips, a narrow waist, then a barrel chest leaning into the stride, a ridge of bark down the back
      // (deep as a barrel side on: a chest the width of the shoulders read as a post at 1×)
      ball(l, X(-0.5), Y(hip + 1.5), 5.2, 4, HIDE, -0.1);
      slab(l, [[X(-4.4), Y(hip + 2)], [X(3.4), Y(hip + 2)], [X(7), Y(sh - 2)], [X(-5.6), Y(sh)]], HIDE, 0.56, 0.3);
      ball(l, X(2.4), Y(sh - 3), 7.2, 6, HIDE, 0.02);
      ball(l, X(-2.4), Y(sh), 5.6, 4.2, HIDE, -0.1);
      mossOn(l, 11);
      for (let j = 0; j < 4; j++) {
        const y = sh + 2 - j * 3;
        limb(l, X(-4.6 + j * 0.3), Y(y), X(-6 + j * 0.3), Y(y + 1), X(-6.8 + j * 0.3), Y(y + 2.4), 1.1, BARK, 0.5, 0.1);
      }
      // the team's hide mantle over the shoulders and down the back, and its hide kilt (the kilt alone was 3% of him:
      // a giant's side has to show from across the field)
      slab(l, [[X(-7.4), Y(sh + 1.6)], [X(-1), Y(sh + 3.6)], [X(3), Y(sh + 2.4)], [X(1.6), Y(sh - 3)], [X(-5.6), Y(sh - 6)], [X(-7.6), Y(sh - 2)]], TEAM, 0.6, 0.35);
      l.line(Math.round(X(-6.6)), Math.round(Y(sh + 1.8)), Math.round(X(2.4)), Math.round(Y(sh + 2.6)), TEAM[4]);
      slab(l, [[X(-4.4), Y(hip + 2.6)], [X(3.4), Y(hip + 2.6)], [X(3.8), Y(hip - 3.4)], [X(-4.8), Y(hip - 2.6)]], TEAM, 0.6, 0.35);
      l.line(Math.round(X(-4.4)), Math.round(Y(hip + 2.6)), Math.round(X(3.4)), Math.round(Y(hip + 2.6)), TEAM[4]);
    }, K);
    part(p, (l) => {
      limb(l, X(0.5), Y(hip), X(1 + s * 2), Y(7), X(1 + s * 3), Y(1), 3.2, HIDE, 0.2, -0.16);
      l.rect(Math.round(X(1 + s * 3)) - 2, Math.round(Y(1)), 6, 2, HIDE[1]);
    }, K);
    part(p, (l) => {
      // the head forward of the shoulders on a short thick neck, a heavy brow, a moonlit eye, a beard of moss
      const hx = 7,
        hy = sh + 3;
      limb(l, X(3.6), Y(sh), X(5.2), Y(hy - 1), X(hx - 0.6), Y(hy - 0.4), 2.4, HIDE, 0, 0);
      ball(l, X(hx), Y(hy), 3.2, 3.4, HIDE, 0.26);
      l.line(Math.round(X(hx - 0.6)), Math.round(Y(hy + 1)), Math.round(X(hx + 3)), Math.round(Y(hy + 0.8)), HIDE[1]);
      l.set(Math.round(X(hx + 1.6)), Math.round(Y(hy + 0.2)), MOON[4]);
      for (let j = 0; j < 3; j++) l.line(Math.round(X(hx + j)), Math.round(Y(hy - 2)), Math.round(X(hx - 0.4 + j)), Math.round(Y(hy - 4.4 - (j & 1))), j & 1 ? MOSS[2] : BARK[3]);
      crown(l, hx - 0.6, hy, -1);
    }, K);
    nearArm(X);
    return p;
  }
  const back = a.view === 'up' || q < 0;
  const lift = (sd: number) => (walking && ((a.i === 1 && sd < 0) || (a.i === 3 && sd > 0)) ? 1 : 0);
  const up = st === 0 || st === 1;
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      // (turned, the stride carries each foot forward or back past the other)
      const fx = X(sd * 4.4) + (q && walking ? s * 2.4 * (sd < 0 ? 1 : -1) : 0);
      limb(l, X(sd * 3.4), Y(hip), X(sd * 5), Y(7), fx, Y(1 + lift(sd)), 3.2, HIDE, 0.15, sd < 0 ? -0.1 : -0.3);
      l.rect(Math.round(fx) - 3, Math.round(Y(1 + lift(sd))), 6, 2, HIDE[1]);
    }
  }, K);
  part(p, (l) => {
    // a V of a torso: shoulders twice the waist, a chest in two great slabs of stone
    slab(l, [[X(-9), Y(sh + 0.6)], [X(9), Y(sh + 0.6)], [X(5), Y(hip + 1)], [X(-5), Y(hip + 1)]], HIDE, back ? 0.52 : 0.62, 0.34);
    if (!back) for (const sd of [-1, 1]) ball(l, X(sd * 3.2) - 0.5, Y(sh - 3.4), 3.8, 3, HIDE, sd < 0 ? 0.1 : -0.06);
    for (const sd of [-1, 1]) ball(l, X(sd * 8.6) - 0.5, Y(sh - 0.4), 3.6, 3.2, HIDE, sd < 0 ? 0.14 : -0.04);
    mossOn(l, 23);
    if (back) for (let j = 0; j < 4; j++) limb(l, X(0) - 0.5, Y(sh - j * 3), X(-1) - 0.5, Y(sh + 1 - j * 3), X(-1.6) - 0.5, Y(sh + 2 - j * 3), 1.1, BARK, 0.5, 0.1);
    // the hide mantle across the shoulders, falling to a point on the chest (or down the back)
    slab(l, [[X(-10.4), Y(sh + 1.4)], [X(10.4), Y(sh + 1.4)], [X(9.4), Y(sh - 2.6)], [X(0), Y(sh - (back ? 7 : 5.4))], [X(-9.4), Y(sh - 2.6)]], TEAM, back ? 0.52 : 0.62, 0.35);
    l.line(Math.round(X(-9.6)), Math.round(Y(sh + 1)), Math.round(X(9.6)) - 1, Math.round(Y(sh + 1)), TEAM[4]);
    slab(l, [[X(-5.6), Y(hip + 2)], [X(5.6), Y(hip + 2)], [X(6), Y(hip - 3)], [X(-6), Y(hip - 3)]], TEAM, 0.6, 0.35);
    l.line(Math.round(X(-5.6)), Math.round(Y(hip + 2)), Math.round(X(5.6)) - 1, Math.round(Y(hip + 2)), TEAM[4]);
  }, K);
  part(p, (l) => {
    // the head clear of the shoulders on a thick neck, a heavy brow over two moonlit eyes, a moss beard; a crown of
    // bark and moss either way round
    const hy = sh + 3.4;
    // (turned toward the camera, his face looks ahead of his chest)
    const look = q > 0 ? 1.4 : q < 0 ? 0.6 : 0;
    l.rect(Math.round(X(-2) + look), Math.round(Y(sh + 1.4)), 4, 2, HIDE[1]);
    ball(l, X(0) - 0.5 + look, Y(hy), 3.2, 3.2, HIDE, back ? -0.04 : 0.16);
    if (!back) {
      l.line(Math.round(X(-2.6) + look), Math.round(Y(hy + 0.8)), Math.round(X(2) + look), Math.round(Y(hy + 0.8)), HIDE[1]);
      for (const sd of [-1, 1]) l.set(Math.round(X(sd * 1.4) + look) - (sd > 0 ? 1 : 0), Math.round(Y(hy)), MOON[4]);
      for (let j = -1; j <= 1; j++) l.line(Math.round(X(j) - 0.5 + look), Math.round(Y(hy - 2)), Math.round(X(j) - 0.5 + look), Math.round(Y(hy - 4 - (j & 1))), j & 1 ? MOSS[2] : BARK[3]);
    }
    crown(l, -0.5 + look, hy, 0);
  }, K);
  if (q) {
    // (from the near shoulder: from the middle of his chest, the arm hid it and he was a post)
    nearArm((x) => W / 2 + (q > 0 ? -6.4 : 5.4) + x * 0.8);
    return p;
  }
  part(p, (l) => {
    // the arms: long, to the knees, fists like stones; up round the boulder over the head on the windup
    for (const sd of [-1, 1]) {
      const ax = X(sd * 10) - 0.5;
      const b = sd < 0 ? 0.08 : -0.2;
      if (up) arm(l, ax, Y(sh), X(sd * 11) - 0.5, Y(sh + 5), X(sd * 4) - 0.5, Y(sh + 9), b);
      else arm(l, ax, Y(sh - 1), X(sd * 13) - 0.5, Y(sh - 8), X(sd * (11.4 + (sd > 0 ? s : -s) * 0.6 + breath * 0.8)) - 0.5, Y(5.6 + breath * 0.5), b);
    }
    if (up) boulder(l, X(0) - 0.5, Y(sh + 12.4), 4.6);
  }, K);
  return p;
}

// (his arm at rest, then the boulder hefted, flung as the blow lands, followed through: with the heft held two frames, the
// head-on throw had too few poses to read)
export const gaunt: Painter = { w: 48, h: 46, foot: 43, paint: gauntPaint, idle: 4, strike: [3, 0, 1, 2] };
void LEATHER;
