/**
 * The Flame Tankard: a squat bronze tankard of boiled Bitterium on two wheels, shoved from behind by two Conscripts with
 * their horns out, its spout forward with green fire at the lip. Crew first, then the barrel: no boar under it (the
 * boars are the Tusk Rider's, the Hogtillery's and the Hogvester's), and two men where every other Gnash unit is one.
 *
 * Painted in rig units as the beasts are: x forward of the cart's middle in profile, or to the viewer's right; y up from
 * the ground. The crew are the Conscript's own drawing (folk.ts), bent into the shove with both arms out.
 */
import { Pix, hash2 } from '../Pix';
import { BITTER, BRONZE, DYE, HIDE, HOLLOW, SOOT, UNIT_INK, bar } from './kit';
import { CONSCRIPT_F, flare, folk, puff } from './folk';
import { BOB, type Ask } from '../elms/rig';
import type { Beast } from './rig';

const r = Math.round;
type XF = (x: number) => number;
// (wide for the gout, which in profile throws a cone as long as the cart and crew, and rows under the feet for the
// gout spilling toward us head-on; the foot row stays where the body needs it, since tests/stature.test.ts reads it
// as how tall the unit stands, where its shots leave)
const W = 84,
  H = 44,
  FOOT = 34;
// the hot end of polished bronze: the drum's shoulder and the lip catching the light (in the kit's bronze alone the
// tankard read as a wooden chest)
const HOT = [0xe4c070, 0xfff2c8];
// (the Conscript without his shield and cleaver, leaning into it: hands on the handle, not swinging)
const crew = folk({ ...CONSCRIPT_F, arms: 'claws', shield: false, hunch: 2.4 });

function part(p: Pix, fn: (l: Pix) => void, ink: number | null = UNIT_INK) {
  const l = new Pix(p.w, p.h);
  fn(l);
  if (ink !== null) l.outline(ink);
  p.blit(l, 0, 0);
}

/** One of the crew, its feet at rig x `cx` and `up` rows back from the ground; the far man a step behind the near. */
function man(p: Pix, a: Ask, cx: number, up: number, lag: number) {
  const walking = a.act === 'walk';
  const q = crew.paint({ view: a.view, act: walking ? 'walk' : 'idle', i: walking ? (a.i + lag) % 4 : 0, turn: 0 });
  p.blit(q, r(W / 2 + cx - crew.w / 2), FOOT - crew.foot - up);
}

/**
 * The fire out of the spout's lip at (x, y) (pixels), to the right, by attack beat: a lick, the gout, the dregs. The
 * gout is a cone of Bitterium fire as long as the cart and crew, widening from the lip and sagging as it goes,
 * white-hot at its root and ragged at its end: the unit is its fire, and a blob at the spout didn't say flamethrower.
 */
function gout(l: Pix, x: number, y: number, beat: number) {
  const len = beat === 0 ? 8 : 22;
  for (let i = 0; i <= len; i++) {
    const half = 0.8 + i * (beat === 0 ? 0.22 : 0.3);
    for (let j = -r(half); j <= r(half); j++) {
      // the dregs: the fire flown on from the lip, breaking up
      if (beat === 2 ? i < 5 || hash2(i, j, 7) < 0.55 : i > len - 5 && hash2(i, j, 9) < 0.4) continue;
      const edge = Math.abs(j) / (half + 0.5);
      l.set(r(x + i), r(y + j + i * i * 0.008), BITTER[i < 3 && beat !== 2 ? 4 : edge > 0.72 ? 1 : edge > 0.4 ? 2 : 3]);
    }
  }
  if (beat === 2) puff(l, x + 3, y - 3, 2, 1.5);
}

/** A spoked wheel in profile, `spin` (radians) turning it as the cart rolls. */
function wheel(l: Pix, cx: number, cy: number, rad: number, spin: number) {
  l.ellipse(cx, cy, rad, rad, (_x, _y, nx, ny) => {
    const d = nx * nx + ny * ny;
    return d > 0.62 ? (ny < -0.3 ? SOOT[4] : SOOT[2]) : HIDE[0];
  });
  for (let k = 0; k < 3; k++) {
    const t = spin + (k * Math.PI) / 3,
      dx = Math.cos(t) * (rad - 1.2),
      dy = Math.sin(t) * (rad - 1.2);
    l.line(r(cx - dx), r(cy - dy), r(cx + dx), r(cy + dy), HIDE[3]);
  }
  l.rect(r(cx) - 1, r(cy) - 1, 2, 2, BRONZE[3]);
}

/**
 * The tankard's body colour at row `y` (rig units up) and `u` across it (−1 left .. 1 right, lit from the upper left):
 * polished metal, so a hard white-gold streak down the lit side, hottest on the drum's shoulder, falling off sharply
 * into deep bronze on the far side (the soft ramp and dark stripes of the first pass read as a wooden chest). The side's
 * dye is a band round its middle where a hoop would be, a dark foot ring at its base.
 */
function body(y: number, u: number, y0: number, y1: number): number {
  const mid = r((y0 + y1) / 2);
  if (y === mid || y === mid + 1) return DYE[u < -0.4 ? 3 : u > 0.5 ? 1 : 2];
  if (y === y0) return u < -0.4 ? BRONZE[2] : BRONZE[0];
  const top = (y - y0) / (y1 - y0),
    s = Math.abs(u + 0.45);
  if (y === y1) return u < 0.2 ? HOT[0] : BRONZE[3];
  if (s < 0.11 && top > 0.3) return HOT[1];
  if (s < 0.26) return top > 0.55 ? HOT[0] : BRONZE[4];
  return u > 0.72 ? BRONZE[0] : u > 0.35 ? BRONZE[1] : u > 0 ? BRONZE[2] : BRONZE[3];
}

/** The domed lid's colour: lit hot along its near edge on the left. */
const lid = (_x: number, _y: number, nx: number, ny: number) => (ny < -0.2 ? (nx < 0.2 ? HOT[0] : BRONZE[4]) : nx > 0.5 ? BRONZE[1] : BRONZE[3]);

/**
 * In profile: the far man, then the cart (a timber bed on its near wheel, the tankard on it with its hooped body, domed
 * lid and handle, the spout out of the front rim, the shafts back from its bed), then the near man on the shafts: a
 * cart pushed like a barrow, the crew a shaft's length behind it so the two read apart.
 */
function side(a: Ask, beat: number): Pix {
  const p = new Pix(W, H);
  const st = a.act === 'attack' ? a.i : -1;
  // (the cart forward of the sprite's middle, the crew behind it: the gout has the room ahead)
  const X: XF = (x) => W / 2 + 3 + x,
    Y: XF = (y) => FOOT - y;
  // (it bumps on the walk, kicks back into the gout, and boils at rest: the lid knocking, the whole of it rocking)
  const bob = a.act === 'walk' ? BOB[a.i] : 0;
  const kick = st === 1 ? -1 : 0;
  const boil = beat === 1 ? 1 : 0;
  man(p, a, -12.5, 3, 2);
  const y0 = 6 - bob,
    y1 = 15 - bob,
    x0 = -3 + kick,
    x1 = 9 + kick;
  part(p, (l) => {
    // the bed and the axle under it, its shafts running back to the crew's hands, the tankard's own handle at its back
    bar(l, r(X(x0 - 1)), r(Y(y0 - 0.5)), r(X(x1 + 1)), r(Y(y0 - 0.5)), 2, HIDE[2]);
    bar(l, r(X(x0 - 1)), r(Y(y0 - 0.5)), r(X(-12)), r(Y(10.6 - bob)), 2, HIDE[3]);
    bar(l, r(X(x0)), r(Y(y1 - 2)), r(X(x0 - 2.6)), r(Y(y1 - 2.6)), 2, BRONZE[2]);
    bar(l, r(X(x0 - 2.6)), r(Y(y1 - 2.6)), r(X(x0 - 2.6)), r(Y(y0 + 3)), 2, BRONZE[2]);
    // the body: a little wider at its foot, hooped near each end, the side's band round its middle
    for (let y = y0; y <= y1; y++) {
      const spread = (y1 - y) / (y1 - y0);
      const a0 = X(x0 - spread * 0.8),
        a1 = X(x1 + spread * 0.8);
      for (let x = r(a0); x < r(a1); x++) l.set(x, r(Y(y)), body(y, ((x + 0.5 - a0) / (a1 - a0)) * 2 - 1, y0, y1));
    }
    // the domed lid, lifted a row when it knocks, its thumb-piece over the handle
    l.ellipse(X((x0 + x1) / 2), Y(y1 + 1.2 + boil), (x1 - x0) / 2 + 0.6, 1.6, lid);
    l.rect(r(X(x0 - 1)), r(Y(y1 + 2 + boil)), 2, 2, BRONZE[4]);
    // the spout: a thick bronze nozzle out of the front rim, forward and down, ending in a flared bell of a lip (thin,
    // it read as a pole)
    bar(l, r(X(x1 - 1)), r(Y(y1 - 0.5)), r(X(x1 + 3)), r(Y(y1 - 3)), 3, BRONZE[3]);
    const bx = r(X(x1 + 3.5)),
      by = r(Y(y1 - 1));
    l.rect(bx, by, 2, 5, BRONZE[2]);
    l.rect(bx + 1, by - 1, 1, 7, BRONZE[3]);
    l.set(bx + 1, by - 1, HOT[1]);
    l.set(bx, by, HOT[0]);
    l.rect(bx + 1, by + 2, 1, 2, HOLLOW);
  });
  part(p, (l) => wheel(l, X(3 + kick), Y(4.5), 4.5, a.act === 'walk' ? (a.i * Math.PI) / 6 : 0));
  // the steam off the lid as it boils
  if (beat === 2 || beat === 3) part(p, (l) => puff(l, X(1), Y(y1 + 4 + (beat - 2) * 1.6), 1.4, 1.2), null);
  man(p, a, -15.5, 0, 0);
  // the green flame at the lip, and the gout out of it
  part(p, (l) => {
    const fx = r(X(x1 + 3.5)) + 2,
      fy = r(Y(y1 - 1)) + 2;
    if (st >= 0) gout(l, fx, fy, st);
    else if (beat !== 2) l.set(fx, fy, BITTER[beat & 1 ? 4 : 3]);
  }, null);
  return p;
}

/**
 * Head-on the cart is nearest: the tankard's broad face between its wheels, the spout's mouth at us with its flame;
 * the crew stand behind it, their horned helms and shoulders over the lid. From behind the crew are nearest, their
 * capes and horns over its handle, and the tankard and its wheels stand beyond them.
 */
function face(a: Ask, back: boolean, beat: number): Pix {
  const p = new Pix(W, H);
  const st = a.act === 'attack' ? a.i : -1;
  const X: XF = (x) => W / 2 + x,
    Y: XF = (y) => FOOT - y;
  const bob = a.act === 'walk' ? BOB[a.i] : 0;
  const boil = beat === 1 ? 1 : 0;
  // from behind the cart stands back from the crew; head-on the crew stand back from it
  // (it kicks back into the gout: from behind toward us, head-on away)
  const lift = back ? (st === 1 ? 4 : st === 2 ? 4.5 : 5) : st === 1 ? 1 : 0;
  const y0 = 5 + lift - bob,
    y1 = (back ? 15 : 13) + lift - bob,
    hw = 7;
  if (!back) for (const [x, lag] of [[-6, 0], [6, 2]]) man(p, a, x, 7, lag);
  part(p, (l) => {
    // the wheels edge-on, the axle between them
    l.rect(r(X(-9.5)), r(Y(4.5 + lift)), r(19), 1, HIDE[1]);
    for (const sd of [-1, 1]) l.ellipse(X(sd * 9.5), Y(4.5 + lift), 1.3, 4.5, (_x, _y, nx) => (nx * sd < -0.2 ? SOOT[3] : SOOT[1]));
    for (let y = y0; y <= y1; y++) {
      const a0 = X(-hw - ((y1 - y) / (y1 - y0)) * 0.8),
        a1 = X(hw + ((y1 - y) / (y1 - y0)) * 0.8);
      for (let x = r(a0); x < r(a1); x++) l.set(x, r(Y(y)), body(y, ((x + 0.5 - a0) / (a1 - a0)) * 2 - 1, y0, y1));
    }
    l.ellipse(X(0), Y(y1 + 1.2 + boil), hw + 0.6, 1.6, lid);
    // from behind, the handle down its back, the lid's thumb-piece over it
    if (back) {
      bar(l, r(X(0)) - 1, r(Y(y1 - 1)), r(X(0)) - 1, r(Y(y0 + 2)), 2, BRONZE[2]);
      l.rect(r(X(0)) - 1, r(Y(y1 + 2 + boil)), 2, 2, BRONZE[4]);
    }
  });
  if (beat === 2 || beat === 3) part(p, (l) => puff(l, X(back ? 0.6 : -2), Y(y1 + 4 + (beat - 2) * 1.6), 1.4, 1.2), null);
  if (back) {
    for (const [x, lag] of [[-8.5, 0], [8.5, 2]]) man(p, a, x, 0, lag);
    // the gout bursts out beyond the tankard
    part(p, (l) => {
      if (st === 0) flare(l, X(0), Y(y1 + 4), 1.6);
      if (st === 1) {
        // (a burst over the lid spraying up and out to either side: a burst behind the lid alone hardly reached past
        // the crew)
        flare(l, X(0), Y(y1 + 5), 5);
        for (let i = 0; i < 6; i++) {
          const half = 3 + i * 1.2;
          for (let j = -r(half); j <= r(half); j++) if (i < 3 || hash2(i, j, 5) > 0.45) l.set(r(X(0)) + j, r(Y(y1 + 8 + i)), BITTER[i < 1 ? 4 : Math.abs(j) / (half + 0.5) > 0.6 ? 1 : 3]);
        }
      }
      if (st === 2) puff(l, X(0.6), Y(y1 + 6), 3, 2.2);
    }, null);
    return p;
  }
  // the nozzle's flared bell at us, high on the face: a bronze ring lit on its upper rim round a dark mouth
  const cx = X(0),
    cy = Y(y1 - 3.5);
  part(p, (l) => {
    l.ellipse(cx, cy, 2.8, 2.8, (_x, _y, nx, ny) => {
      const d = nx * nx + ny * ny;
      return d < 0.3 ? HOLLOW : ny < -0.3 ? (nx < 0.3 ? HOT[1] : HOT[0]) : ny < 0.3 ? BRONZE[3] : BRONZE[1];
    });
    if (st < 0 && beat !== 2) l.set(r(cx), r(cy) - 3, BITTER[beat & 1 ? 4 : 3]);
  });
  // the gout coming at us: a burst at the mouth and a cone spilling down and out over the ground before the wheels
  part(p, (l) => {
    if (st === 2) return puff(l, cx, cy - 5, 2.6, 2);
    const n = st === 1 ? 15 : st === 0 ? 5 : 0;
    if (st >= 0) flare(l, cx, cy + 1, st === 1 ? 5.4 : 2.4);
    for (let i = 0; i < n; i++) {
      const half = 1.6 + i * 0.72;
      for (let j = -r(half); j <= r(half); j++)
        if (i < n - 4 || hash2(i, j, 3) > 0.4) l.set(r(cx) + j, r(cy) + 4 + i, BITTER[i < 2 ? 4 : Math.abs(j) / (half + 0.5) > 0.68 ? 1 : Math.abs(j) / (half + 0.5) > 0.36 ? 2 : 3]);
    }
  }, null);
  return p;
}

const paint = (a: Ask, beat: number) => (a.view === 'side' ? side(a, beat) : face(a, a.view === 'up', beat));

/** At rest it boils: the flame at the lip knocking, the lid lifting, steam off it. Turned whole on the diagonals. */
export const flameTankard: Beast = {
  w: W,
  h: H,
  foot: FOOT,
  beast: true,
  idle: 4,
  paint: (a) => (a.act === 'idle' ? paint({ ...a, act: 'walk', i: 0 }, a.i) : paint(a, -1)),
};
