/**
 * The Night Elms' beasts (ART-BIBLE §3), painted on the rig like the riders:
 *
 * - The Bear of the Clause: the druid in bear shape, a heavy dark bear still wearing his leaf hood, a team ribbon at
 *   its collar, so the bear reads as the druid changed rather than a lair monster.
 * - The Hippogriff: an eagle's fore and a pale beast's hind, great wings beating, a team saddle cloth.
 * - The Mountain Gaunt: a hunched giant of mossed stone and bark that hurls a boulder.
 *
 * Rig units: x forward (profile) or to the viewer's right (head-on), y up from the ground.
 */
import { Pix } from '../Pix';
import { BARK, LEATHER, MOON, MOSS, NIGHTLEAF, TEAM, ball, bar, limb, slab } from './kit';
import { BOB, STRIDE, part, type Ask, type Painter } from './rig';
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

/** A wing from the shoulder: feathers fanned from the wrist, their tips dark, the arm along the leading edge lit. */
function wing(l: Pix, sx: number, sy: number, wx: number, wy: number, tips: [number, number][], r: Ramp) {
  for (const [k, [tx, ty]] of tips.entries()) {
    const n = Math.ceil(Math.hypot(tx - wx, ty - wy) * 1.4);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = wx + (tx - wx) * t,
        y = wy + (ty - wy) * t;
      const c = t > 0.8 ? r[0] : k === 0 ? r[3] : r[2 - (k & 1)];
      l.set(Math.round(x), Math.round(y), c);
      l.set(Math.round(x), Math.round(y) + 1, t > 0.8 ? r[0] : r[1]);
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
      const hx = 6.6 + (st === 1 ? 1.5 : 0),
        hy = by + 6 - (st === 1 ? 2 : 0);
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
      const hy = by + 7 - (st === 1 ? 2 : 0);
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
// The Mountain Gaunt

/** Its hide: weathered grey stone, a cool shade off the bark so it reads as rock grown over, not a tree. */
const HIDE = [0x24242a, 0x34343a, 0x48474c, 0x5e5c5e, 0x787470];
const BOULDER = [0x2a2826, 0x3e3c38, 0x56534c, 0x6e6a62, 0x88847a];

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
  const { p, X, Y } = frame(W, H, FOOT);
  const walking = a.act === 'walk';
  const s = walking ? STRIDE[a.i] : 0;
  const bob = walking ? BOB[a.i] : 0;
  const st = a.act === 'attack' ? a.i : -1;
  const K = 0x171717;
  // the boulder: hefted over the head, flung, gone; on the walk the near fist knuckles along the ground
  const hip = 13 - bob,
    sh = 26 - bob;
  if (a.view === 'side') {
    part(p, (l) => {
      // the far leg and the far arm, a step into shade
      limb(l, X(-3), Y(hip), X(-4 - s * 2), Y(7), X(-3 - s * 3), Y(1), 3.2, HIDE, 0.2, -0.4);
      limb(l, X(2), Y(sh), X(7), Y(sh - 8), X(8 + s * 1.5), Y(2), 2.6, HIDE, 0.25, -0.4);
    }, K);
    part(p, (l) => {
      // a hunched mass: the hips low behind, the back rising to a ridge of bark, the shoulders thrust forward
      ball(l, X(-4), Y(hip + 2), 6, 5.4, HIDE, -0.1);
      ball(l, X(0), Y(sh - 5), 8, 8, HIDE, -0.04);
      ball(l, X(3.5), Y(sh), 7, 5.6, HIDE, 0.04);
      mossOn(l, 11);
      for (let j = 0; j < 5; j++) {
        const y = sh + 3.5 - Math.abs(j - 3) * 1.4;
        limb(l, X(-6 + j * 2.6), Y(y), X(-6.6 + j * 2.6), Y(y + 2), X(-7.6 + j * 2.6), Y(y + 3), 1.1, BARK, 0.5, 0.1);
      }
      slab(l, [[X(-7), Y(hip + 3)], [X(2.4), Y(hip + 3.6)], [X(1.6), Y(hip - 3)], [X(-5.4), Y(hip - 2)]], TEAM, 0.6, 0.35);
      l.line(Math.round(X(-7)), Math.round(Y(hip + 3)), Math.round(X(2.4)), Math.round(Y(hip + 3.6)), TEAM[4]);
    }, K);
    part(p, (l) => {
      limb(l, X(-1), Y(hip), X(s * 2), Y(7), X(s * 3), Y(1), 3.4, HIDE, 0.2, -0.16);
      l.rect(Math.round(X(s * 3)) - 2, Math.round(Y(1)), 7, 2, HIDE[1]);
    }, K);
    part(p, (l) => {
      // the head thrust out before the shoulders on a short neck, a heavy brow, a beard of bark and moss
      const hx = 12.4,
        hy = sh - 1.4;
      limb(l, X(7), Y(sh - 0.6), X(9), Y(hy + 0.4), X(hx - 1), Y(hy), 2.6, HIDE, 0, 0);
      ball(l, X(hx), Y(hy), 3.8, 3.4, HIDE, 0.26);
      l.line(Math.round(X(hx - 2)), Math.round(Y(hy + 2)), Math.round(X(hx + 3)), Math.round(Y(hy + 1.4)), HIDE[1]);
      l.set(Math.round(X(hx + 1.6)), Math.round(Y(hy + 0.6)), MOON[3]);
      for (let j = 0; j < 4; j++) l.line(Math.round(X(hx - 1 + j)), Math.round(Y(hy - 2)), Math.round(X(hx - 1.4 + j)), Math.round(Y(hy - 5 - (j & 1))), j & 1 ? MOSS[2] : BARK[3]);
    }, K);
    part(p, (l) => {
      // the near arm: the fist knuckling the ground, hefting the boulder overhead, flinging it forward
      const hand = st === 0 ? { x: 0, y: sh + 12 } : st === 1 ? { x: 14, y: sh + 4 } : st === 2 ? { x: 13, y: sh - 7 } : { x: 10 - s * 1.5, y: 3 };
      const elbow = st === 0 ? { x: 5, y: sh + 6 } : st === 1 ? { x: 10, y: sh + 4 } : st === 2 ? { x: 10, y: sh - 3 } : { x: 8, y: sh - 9 };
      limb(l, X(4), Y(sh - 1), X(elbow.x), Y(elbow.y), X(hand.x), Y(hand.y), 3, HIDE, 0.25, -0.12);
      if (st === 0) boulder(l, X(hand.x - 1), Y(hand.y + 4.4), 5);
      else if (st === 1) boulder(l, X(hand.x + 5), Y(hand.y + 2), 5);
      else if (st < 0) l.rect(Math.round(X(hand.x)) - 2, Math.round(Y(hand.y)) - 1, 5, 3, HIDE[2]);
    }, K);
    return p;
  }
  const back = a.view === 'up';
  const lift = (sd: number) => (walking && ((a.i === 1 && sd < 0) || (a.i === 3 && sd > 0)) ? 1 : 0);
  const up = st === 0 || st === 1;
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      const fx = X(sd * 5);
      limb(l, X(sd * 4), Y(hip), X(sd * 6), Y(7), fx, Y(1 + lift(sd)), 3.4, HIDE, 0.15, sd < 0 ? -0.14 : -0.3);
      l.rect(Math.round(fx) - 3, Math.round(Y(1 + lift(sd))), 6, 2, HIDE[1]);
    }
  }, K);
  part(p, (l) => {
    ball(l, X(0), Y(hip + 3), 7, 5, HIDE, -0.1);
    slab(l, [[X(-7), Y(hip + 4)], [X(7), Y(hip + 4)], [X(6), Y(hip - 2)], [X(-6), Y(hip - 2)]], TEAM, 0.6, 0.35);
    ball(l, X(0), Y(sh - 5), 9.6, 7.4, HIDE, back ? -0.08 : -0.04);
    for (const sd of [-1, 1]) ball(l, X(sd * 6.4), Y(sh), 5.4, 4.6, HIDE, sd < 0 ? 0.06 : -0.04);
    mossOn(l, 23);
    if (back) for (let j = -2; j <= 2; j++) limb(l, X(j * 2.6), Y(sh + 2 - Math.abs(j)), X(j * 2.8), Y(sh + 4 - Math.abs(j)), X(j * 3), Y(sh + 5 - Math.abs(j)), 1.2, BARK, 0.5, 0.1);
  }, K);
  if (!back)
    part(p, (l) => {
      // the head sunk between the shoulders, the brow heavy, a bark beard
      const hy = sh + 1.6;
      ball(l, X(0) - 0.5, Y(hy), 3.6, 3.2, HIDE, 0.16);
      l.line(Math.round(X(-3)), Math.round(Y(hy + 1.4)), Math.round(X(2)), Math.round(Y(hy + 1.4)), HIDE[1]);
      for (const sd of [-1, 1]) l.set(Math.round(X(sd * 1.4)) - (sd > 0 ? 1 : 0), Math.round(Y(hy + 0.4)), MOON[3]);
      for (let j = -2; j <= 1; j++) l.line(Math.round(X(j + 0.5)), Math.round(Y(hy - 2)), Math.round(X(j + 0.5)), Math.round(Y(hy - 5 - (j & 1))), j & 1 ? MOSS[2] : BARK[3]);
    }, K);
  part(p, (l) => {
    // the arms: long, to the knuckles; up round the boulder on the windup
    for (const sd of [-1, 1]) {
      const ax = X(sd * 10);
      if (up) limb(l, ax, Y(sh), X(sd * 10), Y(sh + 7), X(sd * 4), Y(sh + 12), 2.8, HIDE, 0.25, -0.1);
      else limb(l, ax, Y(sh - 1), X(sd * 14), Y(sh - 10), X(sd * (13 + (sd > 0 ? s : -s))), Y(3), 3, HIDE, 0.25, sd < 0 ? -0.08 : -0.28);
    }
    if (up) boulder(l, X(0) - 0.5, Y(sh + 15), 5.4);
  }, K);
  return p;
}

export const gaunt: Painter = { w: 48, h: 46, foot: 43, paint: gauntPaint };
void LEATHER;
