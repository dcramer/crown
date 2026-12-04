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
const W = 60,
  H = 40,
  FOOT = 34;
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

/** The fire out of the spout's lip at (x, y) (pixels), `dir` +1 to the right, by attack beat: a lick, the gout, the dregs. */
function gout(l: Pix, x: number, y: number, dir: number, beat: number) {
  if (beat === 0) return flare(l, x + dir * 1.5, y, 1.6);
  if (beat === 2) {
    flare(l, x + dir * 2, y + 1, 1.4);
    return puff(l, x + dir * 4, y - 2, 1.8, 1.4);
  }
  // the gout: a cone of Bitterium fire widening away from the lip, white-hot at its root, ragged at its end
  for (let i = 1; i <= 11; i++) {
    const half = 0.6 + i * 0.32;
    for (let j = -r(half); j <= r(half); j++) {
      if (i > 8 && hash2(i, j, 9) < 0.35) continue;
      const edge = Math.abs(j) / (half + 0.5);
      l.set(r(x + dir * i), r(y + j + i * 0.12), BITTER[i < 3 ? 4 : edge > 0.7 ? 1 : edge > 0.35 ? 2 : 3]);
    }
  }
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

/** The tankard's body colour at row `y` (rig units up) and `u` across it (−1 left .. 1 right, lit from the left). */
function body(y: number, u: number, y0: number, y1: number): number {
  if (y === y0 + 2 || y === y1 - 2) return u > 0.5 ? SOOT[1] : SOOT[2];
  // a band of the side's dye round its middle
  if (y === r((y0 + y1) / 2) || y === r((y0 + y1) / 2) + 1) return DYE[u < -0.4 ? 3 : u > 0.5 ? 1 : 2];
  return u < -0.55 ? BRONZE[4] : u > 0.6 ? BRONZE[1] : u > 0.2 ? BRONZE[2] : BRONZE[3];
}

/**
 * In profile: the far man, then the cart (a timber bed on its near wheel, the tankard on it with its hooped body, domed
 * lid and handle, the spout out of the front rim, the shafts back from its bed), then the near man on the shafts: a
 * cart pushed like a barrow, the crew a shaft's length behind it so the two read apart.
 */
function side(a: Ask, beat: number): Pix {
  const p = new Pix(W, H);
  const st = a.act === 'attack' ? a.i : -1;
  const X: XF = (x) => W / 2 - 1 + x,
    Y: XF = (y) => FOOT - y;
  // (it bumps on the walk, kicks back into the gout, and boils at rest: the lid knocking, the whole of it rocking)
  const bob = a.act === 'walk' ? BOB[a.i] : 0;
  const kick = st === 1 ? -1 : 0;
  const boil = beat === 1 ? 1 : 0;
  man(p, a, -16.5, 3, 2);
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
    l.ellipse(X((x0 + x1) / 2), Y(y1 + 1.2 + boil), (x1 - x0) / 2 + 0.6, 1.6, (_x, _y, nx, ny) => (ny < -0.2 ? BRONZE[4] : nx > 0.5 ? BRONZE[1] : BRONZE[3]));
    l.rect(r(X(x0 - 1)), r(Y(y1 + 2 + boil)), 2, 2, BRONZE[4]);
    // the spout out of the front rim, forward and down, its lip open
    bar(l, r(X(x1 - 1)), r(Y(y1 - 1)), r(X(x1 + 4)), r(Y(y1 - 4)), 2, BRONZE[3]);
    l.rect(r(X(x1 + 4)), r(Y(y1 - 3)), 2, 3, BRONZE[4]);
    l.set(r(X(x1 + 5)), r(Y(y1 - 4)), HOLLOW);
  });
  part(p, (l) => wheel(l, X(3 + kick), Y(4.5), 4.5, a.act === 'walk' ? (a.i * Math.PI) / 6 : 0));
  // the steam off the lid as it boils
  if (beat === 2 || beat === 3) part(p, (l) => puff(l, X(1), Y(y1 + 4 + (beat - 2) * 1.6), 1.4, 1.2), null);
  man(p, a, -19.5, 0, 0);
  // the green flame at the lip, and the gout out of it
  part(p, (l) => {
    const fx = r(X(x1 + 6)) + 1,
      fy = r(Y(y1 - 4.5));
    if (st >= 0) gout(l, fx, fy, 1, st);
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
    l.ellipse(X(0), Y(y1 + 1.2 + boil), hw + 0.6, 1.6, (_x, _y, nx, ny) => (ny < -0.2 ? BRONZE[4] : nx > 0.5 ? BRONZE[1] : BRONZE[3]));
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
        // (a column of it up past the lid: a burst behind the lid alone hardly reached past the crew)
        flare(l, X(0), Y(y1 + 5), 5);
        for (let i = 0; i < 10; i++) {
          const half = 2.6 - i * 0.16;
          for (let j = -r(half); j <= r(half); j++) if (i < 7 || hash2(i, j, 5) > 0.4) l.set(r(X(0)) + j, r(Y(y1 + 9 + i)), BITTER[i < 2 ? 4 : Math.abs(j) / (half + 0.5) > 0.6 ? 1 : 3]);
        }
      }
      if (st === 2) puff(l, X(0.6), Y(y1 + 6), 3, 2.2);
    }, null);
    return p;
  }
  // the spout's mouth at us, high on the face, the flame at its lip and the gout coming at us
  part(p, (l) => {
    const cx = X(0),
      cy = Y(y1 - 3.5);
    l.ellipse(cx, cy, 1.8, 1.8, (_x, _y, nx, ny) => (nx * nx + ny * ny < 0.3 ? HOLLOW : ny < 0 ? BRONZE[4] : BRONZE[2]));
    if (st === 0) flare(l, cx, cy, 2);
    if (st === 1) {
      // the gout coming at us: a burst at the mouth spilling down and out over the ground before the wheels
      flare(l, cx, cy + 1, 4.6);
      for (let i = 0; i < 9; i++) {
        const half = 1.4 + i * 0.7;
        for (let j = -r(half); j <= r(half); j++) if (i < 6 || hash2(i, j, 3) > 0.4) l.set(r(cx) + j, r(cy) + 5 + i, BITTER[i < 2 ? 4 : Math.abs(j) / (half + 0.5) > 0.65 ? 1 : 3]);
      }
    }
    if (st === 2) puff(l, cx, cy - 4, 2.4, 1.8);
    if (st < 0 && beat !== 2) l.set(r(cx), r(cy) - 2, BITTER[beat & 1 ? 4 : 3]);
  });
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
