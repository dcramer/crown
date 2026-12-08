/**
 * The Night Elms' beasts (ART-BIBLE §3), painted on the rig like the riders:
 *
 * - The Bear of the Clause: the druid in bear shape, a heavy dark bear still wearing his leaf hood, a team ribbon at
 *   its collar, so the bear reads as the druid changed rather than a lair monster.
 * - The Hippogriff: an eagle's fore and a pale beast's hind, great wings beating, a team saddle cloth.
 * - The Night Owl: a dusk-brown owl on broad barred wings, ear tufts up, two lantern eyes of moonlight, team jesses.
 * - The Mountain Gaunt: a giant in a man's shape, bark-hided and mossed at the shoulder, a mossy boulder on his shoulder to hurl.
 *
 * Rig units: x forward (profile) or to the viewer's right (head-on), y up from the ground.
 */
import { Pix, hash2 } from '../Pix';
import { BARK, LIMB, MOON, SPRIG, TEAM, ball, bar, crescent, fray, limb, slab } from './kit';
import { BOB, STRIDE, part, quarterX, type Ask, type Painter } from './rig';
import type { Ramp } from '../palette';

type XY = (v: number) => number;
const frame = (w: number, h: number, foot: number) => {
  const p = new Pix(w, h);
  return { p, X: (x: number) => w / 2 + x, Y: (y: number) => foot - y };
};

// ---------------------------------------------------------------------------------------------------------------
// The Bear of the Clause

export const FUR = [0x1a1412, 0x2a201a, 0x3c2e24, 0x524032, 0x6a5442];
export const SNOUT = [0x3a2e26, 0x5a4a3c, 0x7a6854];
const CLAW = 0xc4baa0;

function bearLeg(l: Pix, X: XY, Y: XY, x: number, top: number, lift: number, fw: number, r: Ramp) {
  bar(l, Math.round(X(x)), Math.round(Y(top)), Math.round(X(x + fw * 0.4)), Math.round(Y(lift)) - 1, 3, r[2]);
  l.rect(Math.round(X(x + fw * 0.4)), Math.round(Y(lift)) - 1, 4, 2, r[1]);
  l.set(Math.round(X(x + fw * 0.4)) + 3, Math.round(Y(lift)) - 1, CLAW);
}

/** The leaf hood the druid keeps in bear shape: a cap of night leaves over the brow, tufts standing up. */
function leafHood(l: Pix, cx: number, cy: number, rx: number, back: number) {
  ball(l, cx, cy, rx, 2.2, SPRIG, 0.1);
  for (let i = -2; i <= 2; i++) l.set(Math.round(cx + i * rx * 0.4), Math.round(cy - 2.6 - (i === 0 ? 1 : (i & 1) === 0 ? 0 : 0.5)), SPRIG[3 + (i & 1)]);
  // the hood's tail of leaves down the nape
  for (let j = 1; j <= 3; j++) l.set(Math.round(cx - back * (rx + j * 0.8)), Math.round(cy + j * 0.6), SPRIG[2 - (j > 2 ? 1 : 0)]);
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
      // fur standing off the hump and back (a smooth back was a boulder's outline)
      fray(l, { every: 4, seed: 9, sides: 't', long: 0 });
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
      // the people's crescent, a clasp where the ribbon is knotted at the hump (the Clause wears his on his brow)
      crescent(l, Math.round(X(hx - 5.6)), Math.round(Y(hy + 2.2)), 3, false);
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
    fray(l, { every: 4, seed: 9, sides: 'tlr', long: 0 });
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
    // (on the collar at his shoulder: under the chin, it was a row of teeth)
    if (!back) crescent(l, Math.round(X(2.2)), Math.round(Y(hy - 3.6 + 1)) - 1, 3, false);
    if (st === 0) for (const sd of [-1, 1]) limb(l, X(sd * 6), Y(by + 4), X(sd * 8), Y(by + 8), X(sd * 8), Y(by + 12), 1.8, FUR, 0.3, 0.1);
  }, 0x171717);
  return p;
}

// (dead, its stride on its side along its heading: rig.ts laid)
export const bear: Painter = { w: 36, h: 30, foot: 27, beast: true, paint: bearPaint, corpse: () => ({ plan: bearPaint({ view: 'side', act: 'walk', i: 1, turn: 0 }) }) };

// ---------------------------------------------------------------------------------------------------------------
// The Hippogriff

/** Pale grey-white feathers for the head and wings, dark-tipped at the primaries. */
export const PLUME = [0x3a3028, 0x5e5144, 0x877561, 0xb09d83, 0xd2c1a4];
/** The hind's pelt, a pale fawn-grey. */
const PELT = [0x2c2622, 0x443a32, 0x605244, 0x7c6c5a, 0x968672];
export const BEAK = [0x6a5e40, 0x9c8c62, 0xc4b488];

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
export const OWL = [0x3a3129, 0x5a4d41, 0x786755, 0x97836a, 0xb3a083];
export const DISC = [0x6e6252, 0x9c8c76, 0xc6b496];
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

/**
 * Its hide: living bark, a dark warm brown, furrowed (as pale grey-brown, smooth, it read as the Council's limestone;
 * as grey stone, the Rimeswarm's graphite; as tan, "a tan robe swinging a plank", or a Gnash brute); warm moss on its
 * shoulders. Dark, the mossy boulder and the moss are what is light on him.
 */
export const HIDE = [0x33251a, 0x473424, 0x5c4530, 0x73583e, 0x8a6c4e];
/** His boulder: field stone gone mossy (palette A's step on it: a little green, a step lighter). */
export const BOULDER = [0x454337, 0x5a584b, 0x727163, 0x8b897b, 0xa6a495];

/** Moss on what faces the sky: the top two rows of every surface, in the warm leaf, with tufts standing off it. */
function mossOn(l: Pix, seed: number) {
  for (let y = 0; y < l.h; y++)
    for (let x = 0; x < l.w; x++) {
      if (!l.has(x, y) || l.has(x, y - 3)) continue;
      const h = ((x * 73856093) ^ (y * 19349663) ^ seed) >>> 0;
      if (h % 3 !== 0) l.set(x, y, SPRIG[((h >> 3) % 3) + 2]);
    }
}

/** Bark furrows: dark grooves twisting down the hide, inside the outline only. */
function grain(l: Pix, seed: number) {
  const o = l.clone();
  for (let y = 1; y < l.h - 1; y++)
    for (let x = 1; x < l.w - 1; x++) {
      const i = HIDE.indexOf(o.col(x, y));
      if (i < 1 || !o.has(x - 1, y) || !o.has(x + 1, y) || !o.has(x, y - 1) || !o.has(x, y + 1)) continue;
      if ((x + Math.round(Math.sin(y * 0.45 + x * 0.3 + seed) * 1.3)) % 4 === 0 && hash2(x, y >> 2, seed) < 0.85) l.set(x, y, HIDE[i - 1]);
    }
}

/**
 * The boulder: lumpy, dark underneath, cracked, moss on its crown, at (cx, cy) in screen pixels. Greyer than his hide
 * so it holds against him and as light (palette A's mossy stone).
 */
function boulder(p: Pix, cx: number, cy: number, r: number) {
  part(p, (l) => {
    ball(l, cx, cy, r, r * 0.88, BOULDER, 0.06);
    // (a lone pixel atop the ball, inked, stood off it as a sprig: the crown is cut to a run of three or more)
    for (let y = 0; y < l.h; y++) {
      const row = [...Array(l.w).keys()].filter((x) => l.has(x, y));
      if (!row.length) continue;
      if (row.length < 3) for (const x of row) l.clear(x, y);
      break;
    }
    l.set(Math.round(cx - r * 0.3), Math.round(cy - r * 0.2), BOULDER[4]);
    l.line(Math.round(cx - r * 0.2), Math.round(cy + r * 0.1), Math.round(cx + r * 0.4), Math.round(cy + r * 0.4), BOULDER[1]);
    // (moss on its crown row only: mossed as deep as his shoulders, it was one more hump of him)
    for (let x = 0; x < l.w; x++)
      for (let y = 0; y < l.h; y++)
        if (l.has(x, y)) {
          if (hash2(x, 3, 31) < 0.7) l.set(x, y, SPRIG[(x % 3) + 2]);
          break;
        }
  }, 0x171717);
}

/**
 * The bough-sling (the Night Elms owner, round 13): one long bent bough, its far end a root-woven cradle holding the
 * boulder; a living trebuchet arm. Lengths in pixels, the grip measured from the butt. (Half again his height it rose
 * out of his canvas, and the canvas is his stature: the rules aim at it. It fits within his old 43 rows.)
 */
const BOUGH = 42,
  GRIP = 17;
/** The stone in the cradle: as big as his head and more, so it reads at 1× as a stone and not a fist. */
const ROCK = 3.8;
/** His canvas: wide for the bough's sweep, and no taller than his stature. */
const GW = 76,
  GH = 46,
  GFOOT = 43;

/**
 * The sling's pose in profile rig units (x forward, y up): the lead hand's grip, the bough's heading from it toward the
 * cradle, and whether the cradle holds a stone (empty only on the frame the stone leaves).
 */
function sling(st: number, sh: number) {
  // (at rest cocked back 43° from upright, a throwing arm: held upright, it was a pole)
  return st === 0
    ? { g: [4, sh - 4.4], ang: Math.PI + 0.61, load: true }
    : st === 1
      ? { g: [7, sh - 5], ang: 0.45, load: false }
      : st === 2
        ? { g: [5, sh - 18], ang: Math.PI / 2 + 0.5, load: true }
        : { g: [8, sh - 16.5], ang: Math.PI / 2 + 0.75, load: true };
}

/**
 * The bough from butt to cradle along screen points (a quadratic: butt, bend, end), sagging under its load, and the
 * cradle at the end: a cup of roots round the stone's underside, the stone in it, two roots woven across its front.
 * One limb, no fork: tips standing off it over his head were the Warden's antlers.
 */
function bough(p: Pix, b: number[], k: number[], e: number[], load: boolean) {
  const cx = e[0] - 0.5,
    cy = e[1] - 3;
  // the bowl of roots, deep in shadow inside (empty, a bare U on a stick read as a fork), woven: light and dark roots
  const weave = (x: number, y: number) => BARK[(x + y) % 3 === 0 ? 1 : y + 0.5 > cy + 3.4 ? 2 : 3];
  part(p, (l) => {
    limb(l, b[0], b[1], k[0], k[1], e[0], e[1], 2, LIMB, 0.45, -0.05);
    l.ellipse(cx, cy + 0.6, 7, 3.8, (x, y) => (y + 0.5 < cy - 0.6 ? null : weave(x, y)));
    l.ellipse(cx, cy - 0.4, 5, 2.2, (x, y) => (y + 0.5 < cy - 0.6 ? null : BARK[0]));
  }, 0x171717);
  if (!load) return;
  boulder(p, cx, cy - 1.8, ROCK);
  // (a wide, shallow bowl and its front lip over the stone's foot, so the stone sits in it: whole over a narrow one, it
  // was a ball on a stick, a mace)
  part(p, (l) => l.ellipse(cx, cy + 0.6, 7, 3.8, (x, y) => (y + 0.5 < cy + 0.8 ? null : weave(x, y))), 0x171717);
}

function gauntPaint(a: Ask): Pix {
  const W = GW,
    H = GH,
    FOOT = GFOOT;
  const { p, X: X0, Y } = frame(W, H, FOOT);
  const R = Math.round;
  // a diagonal: his head-on (or back) body turned three-quarters under the profile's sling
  const q = a.view === 'side' ? a.turn : 0;
  const X = q ? quarterX(W / 2, q, 0, 0.95, 0.62) : X0;
  const walking = a.act === 'walk';
  // (3, the pose before the wind-up, is the bough back on the shoulder with a fresh stone)
  const st = a.act === 'attack' && a.i < 3 ? a.i : -1;
  // (standing, his feet planted apart: together, side on, his legs were one post)
  const s = walking ? STRIDE[a.i] : a.view === 'side' && !a.turn ? 0.7 : 0;
  const bob = walking ? BOB[a.i] : 0;
  const K = 0x171717;
  // A giant in a man's shape (the Night Elms owner, round 13): a long torso on short thick legs, the shoulders' mass
  // rising over a small head set low between them, arms past the knees to huge hands, the chest up and out (not
  // hunched). He is siege at range 7 and slings his stone (a stone in his hand read as a thrower, ranged; a trunk for a
  // club, as melee or cavalry): the bough on his shoulder, cradle loaded behind and over his head; cocked back low, the
  // cradle near the ground; swung high and forward, the cradle empty.
  // at rest he breathes: his chest heaves (a giant held still was a statue)
  const breath = a.act === 'idle' ? [0, 0.6, 1.2, 0.6][a.i & 3] : 0;
  // (he sinks into the wind-up and rises through the swing)
  const crouch = st === 0 ? 3 : st === 1 ? 1.8 : st === 2 ? 1 : 0;
  const hip = 12 - bob - crouch * 0.5,
    sh = 29.4 - bob + breath * 0.5 - crouch;
  // an arm in two: a thick upper arm, then a forearm to a huge fist, so the elbow shows in the silhouette
  const arm = (l: Pix, sx: number, sy: number, hx: number, hy: number, bias: number, wrapped = false) => {
    // (the elbow out below the line from shoulder to fist)
    const dx = hx - sx,
      dy = hy - sy,
      n = Math.hypot(dx, dy) || 1;
    let px = -dy / n,
      py = dx / n;
    if (py < 0) (px = -px), (py = -py);
    const ex = (sx + hx) / 2 + px * 3.2,
      ey = (sy + hy) / 2 + py * 3.2;
    limb(l, sx, sy, (sx + ex) / 2, (sy + ey) / 2, ex, ey, 3, HIDE, 0.25, bias);
    limb(l, ex, ey, (ex + hx) / 2, (ey + hy) / 2, hx, hy, 2.3, HIDE, -0.2, bias - 0.06);
    if (wrapped) wrap(l, ex, ey, hx, hy);
    ball(l, hx, hy, 3, 2.8, HIDE, bias + 0.04);
  };
  // the sling in screen pixels: profile rig units projected for this view (`lat` the bough's offset across his body
  // head-on, by how far along it a point is; depth tips the far end up the screen, or down toward us)
  const sg = sling(st, sh);
  const ux = Math.cos(sg.ang),
    uy = Math.sin(sg.ang);
  const back = a.view === 'up' || q < 0;
  const od = q ? (q > 0 ? 1 : -1) : back ? -1 : 1;
  const sd = -od;
  const Xa = (x: number) => W / 2 + (q > 0 ? -6.4 : 3.4) + x * 0.8;
  const at = (u: number, side = 0): number[] => {
    const x = sg.g[0] + ux * u,
      y = sg.g[1] + uy * u;
    if (a.view === 'side' && !q) return [X(x), Y(y)];
    if (q) return [Xa(x * 1.1), Y(y)];
    // head-on, its lean back is drawn across him, out past the lead shoulder, at the same slant
    // (from behind, nearer his spine: the death's reel carried the cradle off the canvas)
    return [X(sd * (back ? 2 + (sg.g[0] - x) * 0.75 : 5 + (sg.g[0] - x) * 0.9) + sd * side) - 0.5, Y(y)];
  };
  // it sags under its load: the bend off the line toward the ground
  const sag = (b: number[], e: number[]) => {
    const dx = e[0] - b[0],
      dy = e[1] - b[1],
      n = Math.hypot(dx, dy) || 1;
    const k = dx >= 0 ? 1 : -1;
    return [(b[0] + e[0]) / 2 + (k * -dy * 5) / n, (b[1] + e[1]) / 2 + (k * dx * 5) / n];
  };
  const slingNow = () => bough(p, at(-GRIP), sag(at(-GRIP), at(BOUGH - GRIP)), at(BOUGH - GRIP), sg.load);
  // swung forward it's before him; on his shoulder or cocked back, behind (seen from behind, the other way round)
  const front = (st === 1) !== back;
  const grip = at(0),
    off = at(-6, -1.4);
  if (a.view === 'side' && !q) {
    if (!front) slingNow();
    part(p, (l) => {
      // the far leg and the far arm, a step into shade, its fist on the bough by the butt
      limb(l, X(-1.6), Y(hip), X(-1.6 - s * 1.6), Y(6.4), X(-1.6 - s * 2.6), Y(1.6), 3.6, HIDE, 0.25, -0.4);
      arm(l, X(-1), Y(sh - 1), off[0], off[1], -0.4);
    }, K);
    part(p, (l) => {
      // a long torso: hips, a waist, then the chest up and forward (not hunched), the shoulder's mass rising behind
      // the head, a ridge of bark down the back
      ball(l, X(-0.4), Y(hip + 2), 5, 4, HIDE, -0.1);
      slab(l, [[X(-3.8), Y(hip + 2)], [X(2.6), Y(hip + 2)], [X(9), Y(sh - 6)], [X(4), Y(sh + 1)], [X(-6.2), Y(sh)]], HIDE, 0.62, 0.3);
      // (the chest swells up to his chin and the shoulder's mass stands behind and over the head: with the head out
      // ahead of the hump he was hunched)
      ball(l, X(3.6), Y(sh - 4.2), 6.6, 6.2, HIDE, 0.1);
      ball(l, X(-3.6), Y(sh - 1.4), 5.2, 4.4, HIDE, -0.02);
      ball(l, X(-5), Y(sh + 1.4), 4.4, 4, HIDE, 0.12);
      grain(l, 11);
      mossOn(l, 11);
      for (let j = 0; j < 4; j++) {
        const y = sh + 1 - j * 3.6;
        limb(l, X(-6 + j * 0.3), Y(y), X(-7.2 + j * 0.3), Y(y + 1), X(-7.8 + j * 0.3), Y(y + 2.2), 1.1, BARK, 0.5, 0.1);
      }
      // the team's hide mantle down the back, and the hip cloth cut lopsided, both ragged (never over the chest,
      // DISTINCTNESS rule 3)
      const t = new Pix(W, H);
      slab(t, [[X(-7), Y(sh + 2.6)], [X(-2.4), Y(sh + 4.4)], [X(0), Y(sh + 2.6)], [X(-1.6), Y(sh - 2.6)], [X(-5), Y(sh - 8)], [X(-7.6), Y(sh - 2)]], TEAM, 0.6, 0.35);
      slab(t, [[X(-5), Y(hip + 2.4)], [X(3.6), Y(hip + 3)], [X(4.8), Y(hip - 4.8)], [X(-0.6), Y(hip - 8.4)], [X(-5.8), Y(hip - 6.4)]], TEAM, 0.6, 0.35);
      fray(t, { every: 2, seed: 7, sides: 'b', long: 0.5 });
      l.blit(t, 0, 0);
      fray(l, { every: 3, seed: 3, sides: 't', long: 0.2 });
    }, K);
    part(p, (l) => {
      limb(l, X(1), Y(hip), X(1.6 + s * 1.6), Y(6.4), X(1.6 + s * 2.6), Y(1.6), 3.8, HIDE, 0.25, -0.16);
      l.rect(R(X(1.6 + s * 2.6)) - 2, R(Y(1)), 6, 2, HIDE[1]);
      grain(l, 5);
    }, K);
    part(p, (l) => {
      // the small head set low before the shoulder's mass, on a short thick neck: a heavy brow, a moonlit eye, a
      // beard of moss
      const hx = 2.8,
        hy = sh + 1;
      limb(l, X(1), Y(sh - 0.6), X(1.8), Y(hy - 1), X(hx - 0.6), Y(hy - 0.4), 2.2, HIDE, 0, 0);
      ball(l, X(hx), Y(hy), 2.6, 2.8, HIDE, 0.26);
      l.line(R(X(hx - 0.6)), R(Y(hy + 0.8)), R(X(hx + 2.6)), R(Y(hy + 0.6)), HIDE[1]);
      l.set(R(X(hx + 1.4)), R(Y(hy + 0.1)), MOON[4]);
      for (let j = 0; j < 3; j++) l.line(R(X(hx + j * 0.8)), R(Y(hy - 1.8)), R(X(hx - 0.4 + j * 0.8)), R(Y(hy - 3.8 - (j & 1))), j & 1 ? SPRIG[2] : BARK[3]);
    }, K);
    if (front) slingNow();
    part(p, (l) => arm(l, X(-1), Y(sh - 0.6), grip[0], grip[1], 0.06, true), K);
    // (on the shoulder's front, under the chin: higher, it sat on his face)
    shoulderMark(p, X(-0.4), Y(sh - 2.8));
    return p;
  }
  if (!front) slingNow();
  const lift = (sd: number) => (walking && ((a.i === 1 && sd < 0) || (a.i === 3 && sd > 0)) ? 1 : 0);
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      // short thick legs; turned, the stride carries each foot forward or back past the other
      const fx = X(sd * 5) + (q && walking ? s * 2.4 * (sd < 0 ? 1 : -1) : 0);
      limb(l, X(sd * 3.8), Y(hip), X(sd * 5.6), Y(6.4), fx, Y(1.6 + lift(sd)), 3.8, HIDE, 0.2, sd < 0 ? -0.1 : -0.3);
      l.rect(R(fx) - 3, R(Y(1 + lift(sd))), 6, 2, HIDE[1]);
    }
    grain(l, 2);
  }, K);
  part(p, (l) => {
    // a long torso widening to the shoulders, the chest in two slabs of bark, the shoulders' mass in humps that rise
    // over the head: a wide trapezoid notched for it
    slab(l, [[X(-11.6), Y(sh + 0.4)], [X(11.6), Y(sh + 0.4)], [X(5.4), Y(hip + 1)], [X(-5.4), Y(hip + 1)]], HIDE, back ? 0.58 : 0.68, 0.34);
    if (!back) for (const sd of [-1, 1]) ball(l, X(sd * 3.8) - 0.5, Y(sh - 4.6), 4, 3.2, HIDE, sd < 0 ? 0.1 : -0.06);
    // (the humps clear of the head by a pixel and more: closer, the notch filled with ink and he was a block; turned,
    // the far one stands wider, or the head was lost in it)
    for (const sd of [-1, 1]) ball(l, X(sd * (q > 0 && sd > 0 ? 13.4 : 8.4)) - 0.5, Y(sh + 2.4), 4.8, 4, HIDE, sd < 0 ? 0.2 : 0.02);
    grain(l, 23);
    mossOn(l, 23);
    if (back) for (let j = 0; j < 4; j++) limb(l, X(0) - 0.5, Y(sh - j * 3.6), X(-1) - 0.5, Y(sh + 1 - j * 3.6), X(-1.6) - 0.5, Y(sh + 2 - j * 3.6), 1.1, BARK, 0.5, 0.1);
    // the hide mantle down his back, and the hip cloth cut lopsided: ragged. The chest stays bare (DISTINCTNESS rule 3:
    // a band across it and the cloth under it read as a panel, the Council's golem)
    const t = new Pix(W, H);
    if (back) slab(t, [[X(-11.4), Y(sh + 3.4)], [X(11.4), Y(sh + 4)], [X(10.4), Y(sh - 1.4)], [X(2), Y(sh - 9)], [X(-9.4), Y(sh - 4.4)]], TEAM, 0.52, 0.35);
    slab(t, [[X(-6.4), Y(hip + 1.6)], [X(6.4), Y(hip + 2.8)], [X(7.6), Y(hip - 8.8)], [X(1), Y(hip - 6.6)], [X(-7.2), Y(hip - 5.2)]], TEAM, 0.6, 0.35);
    fray(t, { every: 2, seed: 7, sides: 'b', long: 0.5 });
    l.blit(t, 0, 0);
    fray(l, { every: 3, seed: 3, sides: 't', long: 0.2 });
  }, K);
  part(p, (l) => {
    // the small head set low between the shoulders, a heavy bark brow over two moonlit eyes, a moss beard; bald bark
    // on top (a crown of leaf or root is the uprooted ancients')
    const hy = sh + 0.1;
    // (turned to us, narrower and square on)
    const look = q < 0 ? 0.6 : 0;
    ball(l, X(0) - 0.5 + look, Y(hy), q > 0 ? 2 : 2.4, 2.7, HIDE, back ? -0.04 : 0.16);
    if (!back) {
      l.line(R(X(-2.2) + look), R(Y(hy + 0.8)), R(X(1.6) + look), R(Y(hy + 0.8)), HIDE[1]);
      for (const sd of [-1, 1]) l.set(R(X(sd * 1.2) + look) - (sd > 0 ? 1 : 0), R(Y(hy)), MOON[4]);
      for (let j = -1; j <= 1; j++) l.line(R(X(j) - 0.5 + look), R(Y(hy - 1.8)), R(X(j) - 0.5 + look), R(Y(hy - 3.6 - (j & 1))), j & 1 ? SPRIG[2] : BARK[3]);
    }
  }, K);
  if (front) slingNow();
  // both fists on the bough: the off hand by the butt, the lead hand at the grip (turned, from the near shoulder: from
  // the middle of his chest, the arm hid it and he was a post)
  const lead = q ? [Xa(0.8), Y(sh - 0.6)] : [X(sd * 11.4) - 0.5, Y(sh)];
  part(p, (l) => arm(l, X(od * 11.4) - 0.5, Y(sh), off[0], off[1], od < 0 ? 0.08 : -0.2), K);
  part(p, (l) => arm(l, lead[0], lead[1], grip[0], grip[1], sd < 0 ? 0.08 : -0.2, true), K);
  if (q) shoulderMark(p, Xa(1.8), Y(sh + 0.2));
  // (on the outside of the shoulder: under the bough, the mark was hidden)
  else if (!back) shoulderMark(p, X(sd * 12.6) - 0.5, Y(sh - 0.4));
  return p;
}

/** The team's wrap round the lead arm's forearm, short of the fist: two bands of cloth, laid only on the arm. */
function wrap(l: Pix, ex: number, ey: number, hx: number, hy: number) {
  const dx = hx - ex,
    dy = hy - ey,
    n = Math.hypot(dx, dy) || 1;
  for (const [t, c] of [[0.45, TEAM[3]], [0.55, TEAM[2]], [0.65, TEAM[3]], [0.75, TEAM[2]]] as const)
    for (let s = -3; s <= 3; s += 0.5) {
      const x = Math.round(ex + dx * t - (dy / n) * s),
        y = Math.round(ey + dy * t + (dx / n) * s);
      if (l.has(x, y)) l.set(x, y, c);
    }
}

/**
 * The people's crescent painted in silver, centred at (x, y) in screen pixels: on the lead shoulder beside the
 * boulder, never under it, and never the chest (an emblem on his broad chest read as the Council's plate, DISTINCTNESS rule 3).
 */
function shoulderMark(p: Pix, x: number, y: number) {
  part(p, (l) => crescent(l, Math.round(x) - 3, Math.round(y), 7, false), null);
}

// (the bough on his shoulder, cocked back, swung (the stone leaves as the shot lands its throw), and back over: with the
// windup held two frames, the head-on throw had too few poses to read)
export const gaunt: Painter = { w: GW, h: GH, foot: GFOOT, paint: gauntPaint, idle: 4, strike: [3, 0, 1, 2] };
