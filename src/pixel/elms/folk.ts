/**
 * The Green Warden (ART-BIBLE §3), the Night Elms' champion on foot: a keeper of the grove a size up, the tallest on
 * foot, antlered, robed in living leaves under a team stole, bark-skinned, a moonlit crook over her antlers. (The
 * three of the line, the Clause, the Sentinel and the Talion, are painted turned in foot.ts.)
 *
 * Values sit low (the night grade multiplies, it never lifts): the palest things are small accents, a face, a bead of
 * moonlight.
 *
 * Painted in rig units: x forward (profile) or to the viewer's right (head-on), y up from the ground.
 */
import { Pix } from '../Pix';
import { LEATHER, LIMB, MOON, SKIN, SPRIG, TEAM, ball, bar, crescent, fray, slab, tines, tone } from './kit';
import { BOB, STRIDE, part, quarterX, type Ask, type Painter } from './rig';
import type { Ramp } from '../palette';

/** A grey wood for staves, a step under bone: it reads against the dark body without glaring at night. */
const PALEWOOD = [0x30281f, 0x4e4335, 0x6b5c48, 0x8a7860, 0xa49177];
/** Breeches and soft boots, a mid grey. */
const BREECH = [0x392d26, 0x58493e, 0x726156, 0x8c7b6e];
/** Silvered clasps and bracers: small, the one cold glint on a figure. */
const SILVER = [0x474a4c, 0x676a6c, 0x868a8d, 0xa4a8aa];
/**
 * Living leaves for her robe and mantle: the warm leaf (kit SPRIG; an olive read as the Council's verdigris), a step up
 * and a new light top (at SPRIG's own steps her robe was the darkest thing in the army).
 */
export const LEAF = [SPRIG[1], SPRIG[2], SPRIG[3], SPRIG[4], 0x9aa25c];
/** Her hood and cloak: leaf-olive warmed toward bark. (Robed in the night leaves' blue-grey, or lifted as a grey olive,
 * a teal side's stole sat on it after dark: teamcheck ΔE 18–20.) */
export const HOOD = [0x3a3420, 0x59502e, 0x766a3e, 0x928450, 0xae9e66];

const W = 28,
  H = 36,
  FOOT = 33,
  // a size up (drawn to the top of her frame: up by only 1.3, from behind she was a Druid of the Talion a head taller)
  T = 1.45,
  // half-width of the torso at the shoulder (the body rule: three quarters of a man's, at her size)
  B = 2;

type Map1 = (v: number) => number;

function paint(a: Ask): Pix {
  const p = new Pix(W, H);
  const ox = W / 2;
  // a diagonal: the head-on (or from-behind) body turned three-quarters, its far half foreshortened, under the
  // profile's weapon arm (as the profile, SE, E and NE were one drawing)
  const q = a.view === 'side' ? a.turn : 0;
  const X = q ? quarterX(ox, q, q > 0 ? 0.2 : -0.2) : (x: number) => ox + x,
    Y = (y: number) => FOOT - y;
  const walking = a.act === 'walk';
  const stride = walking ? STRIDE[a.i] : 0.5;
  // at rest: a breath (the shoulders settle) and the cloak's hem stirring, in turn
  const idle = a.act === 'idle' ? a.i : -1;
  const stir = idle === 1 || idle === 2 ? 1 : 0;
  const bob = walking ? BOB[a.i] * 0.6 : a.act === 'attack' && a.i === 1 ? 0.6 : idle >= 2 ? 0.7 : 0;
  const st = a.act === 'attack' ? a.i : -1;
  // the Elms' body rule at her size (round 13): legs about 55% of her to the hood's crown, the robe a tunic to
  // mid-thigh so her knees and thin shins show, the cloak to the knee
  const hip = 10 * T - bob,
    sh = 14.1 * T - bob,
    hy = sh + 3;
  const knee = hip * 0.47,
    hem = hip - 4.2;
  const R = Math.round;

  if (a.view === 'side' && !q) {
    const sway = walking ? [0, 1, 0, 1][a.i] * 0.7 : stir * 0.9;
    // her lean, 13°: the torso forward from the hips, the head over the front foot
    const L = (y: number) => 0.23 * Math.max(0, y - hip);
    // the cloak behind her, shoulder to knee, lopsided at its hem, lit along its back
    part(p, (l) => {
      hemmed(l, 4, (c) => slab(c, [[X(L(sh) + 0.8), Y(sh + 1)], [X(L(sh) - 2.8), Y(sh + 0.4)], [X(-4.6 - sway), Y(hem + 0.6)], [X(-4.2 - sway), Y(knee + 0.4)], [X(-0.6), Y(hem - 1)], [X(0.6), Y(hip)]], HOOD, 0.62, 0.32));
      l.line(R(X(L(sh) - 2.6)), R(Y(sh + 0.2)), R(X(-3.6 - sway)), R(Y(hem + 1)), HOOD[4]);
      fray(l, { every: 2, seed: 1, sides: 'lb', long: 0.5 });
    });
    legsSide(p, a, hip, knee, stride, X, Y);
    part(p, (l) => {
      // the leaf tunic to mid-thigh, its hem cut lopsided, stirring with the stride
      hemmed(l, 4, (c) => slab(c, [[X(-2), Y(hip + 1)], [X(2), Y(hip + 1)], [X(3.2 + stride * 0.6), Y(hem + 0.6)], [X(-2.8 + stride * 0.3), Y(hem - 0.8)]], LEAF, 0.62, 0.35));
      slab(l, [[X(-2), Y(hip)], [X(1.6), Y(hip)], [X(L(sh) + 2), Y(sh - 0.2)], [X(L(sh) - 1.8), Y(sh + 0.4)]], LIMB, 0.7, 0.3);
      l.line(R(X(L(sh) + 1.8)), R(Y(sh - 0.6)), R(X(1.6)), R(Y(hip + 0.6)), LIMB[3]);
      l.line(R(X(-2)), R(Y(hip + 0.8)), R(X(1.8)), R(Y(hip + 0.8)), LEATHER[0]);
      // the side's cloth at the hip, hung from the belt and cut lopsided (never on the chest, DISTINCTNESS rule 3)
      dye(l, [[X(-0.6), Y(hip + 0.4)], [X(2.8), Y(hip + 0.4)], [X(3.6 + stride * 0.4), Y(hem - 1.6)], [X(0), Y(hem + 0.8)]]);
      mantle(l, X(L(sh) + 0.2), Y(sh), 2.4, 2);
      fray(l, { every: 2, seed: 2, sides: 'lrb', long: 0.4 });
    });
    head(p, X(L(hy) + 1.5), Y(hy), 'side');
    staffSide(p, a, st, sh, (x: number) => X(x + L(sh)), Y);
    clasp(p, R(X(L(sh) + 1)) - 1, R(Y(sh)) + 1, 3);
    return p;
  }

  // head-on and from behind, and the diagonals
  const back = a.view === 'up' || q < 0;
  const lift = (sd: number) => (walking && ((a.i === 1 && sd < 0) || (a.i === 3 && sd > 0)) ? 1 : 0);
  // the cloak behind, wider than the shoulders, to the knee and lower at one side: head-on it frames the body
  if (!back)
    part(p, (l) => {
      hemmed(l, 4, (c) => slab(c, [[X(-B - 1), Y(sh + 0.4)], [X(B + 1), Y(sh + 0.4)], [X(B + 2.6 + stir), Y(hem + 0.4 + stir * 0.6)], [X(-B - 2.6), Y(knee + 0.6)]], HOOD, 0.5, 0.35));
      l.line(R(X(-B - 1.4)), R(Y(sh)), R(X(-B - 2.6)), R(Y(knee + 1.6)), HOOD[3]);
      fray(l, { every: 2, seed: 1, sides: 'lrb', long: 0.5 });
    });
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      // thin shins under the tunic, the feet narrow points; turned, the stride carries them past each other
      const fw = q && walking ? STRIDE[a.i] * 1.6 * (sd < 0 ? 1 : -1) : 0;
      const up = lift(sd);
      const fx = X(sd * 2.6) + fw;
      l.line(R(X(sd * 1.2) - 0.5), R(Y(hip)), R(X(sd * 2.1) + fw * 0.5 - 0.5), R(Y(knee + up)), BREECH[sd < 0 ? 2 : 1]);
      l.line(R(X(sd * 2.1) + fw * 0.5 - 0.5), R(Y(knee + up)), R(fx - 0.5), R(Y(2.4 + up)), BREECH[sd < 0 ? 2 : 1]);
      l.line(R(fx - 0.5), R(Y(2.4 + up)), R(fx - 0.5 + (q ? q * 0.8 : 0)), R(Y(1 + up)), BREECH[sd < 0 ? 1 : 0]);
    }
  });
  part(p, (l) => {
    hemmed(l, 4, (c) => slab(c, [[X(-B), Y(hip + 1)], [X(B), Y(hip + 1)], [X(B + 1.6), Y(hem + 0.8)], [X(-B - 1.6), Y(hem - 0.6)]], LEAF, 0.6, 0.35));
    l.line(R(X(0) - 0.5), R(Y(hip)), R(X(0) - 0.5), R(Y(hem + 0.4)), LEAF[1]);
    slab(l, [[X(-B), Y(sh)], [X(B), Y(sh)], [X(B - 0.7), Y(hip)], [X(-B + 0.7), Y(hip)]], LIMB, 0.7, 0.3);
    l.line(R(X(-B + 0.8)), R(Y(hip + 0.8)), R(X(B - 0.8)), R(Y(hip + 0.8)), LEATHER[0]);
    // the side's cloth from the belt, cut lopsided (never from the shoulders: rule 3)
    if (!back) dye(l, [[X(-2.2) - 0.5, Y(hip + 0.4)], [X(2.2) - 0.5, Y(hip + 0.4)], [X(3.2) - 0.5, Y(hem - 2.6)], [X(-3) - 0.5, Y(hem - 0.6)]]);
    else {
      // from behind the cloak is the mass of her, its own stuff, with the side's strip down it, cut lopsided
      const cw = 0.6;
      hemmed(l, 4, (c) => slab(c, [[X(-B - cw), Y(sh + 0.4)], [X(B + cw), Y(sh + 0.4)], [X(B + cw + 1.4 + stir), Y(knee + 0.6 + lift(1) + stir * 0.6)], [X(-B - cw - 1.2), Y(hem + 0.4 + lift(-1))]], HOOD, 0.58, 0.4));
      dye(l, [[X(-1.6) - 0.5, Y(sh + 0.4)], [X(1.6) - 0.5, Y(sh + 0.4)], [X(2) - 0.5, Y(hem)], [X(-1.8) - 0.5, Y(hip - 1)]]);
    }
    mantle(l, X(0) - 0.5, Y(sh), B + 1.2, 2);
    fray(l, { every: 2, seed: 2, sides: 'lrb', long: 0.4 });
  });
  // turned toward the camera the face looks ahead in its hood; the staff arm is the profile's, foreshortened
  head(p, X(0) - 0.5 + (q > 0 ? 0.6 : 0), Y(hy), back ? 'up' : 'down', q > 0 ? 1 : 0);
  if (!q) staffFB(p, st, sh, hip, X, Y, back);
  else staffSide(p, a, st, sh, (x: number) => ox + (q > 0 ? -0.6 : 1) + x * 0.8, Y);
  if (!back) clasp(p, R(X(0)) - (q > 0 ? 3 : 2), R(Y(sh)) + 1, 4);
  return p;
}

/** Her legs in profile: thighs from the hip, knees that show, thin shins, the feet pointed and up on their balls. */
function legsSide(p: Pix, a: Ask, hip: number, knee: number, stride: number, X: Map1, Y: Map1) {
  const R = Math.round;
  const walking = a.act === 'walk';
  part(p, (l) => {
    for (const sd of [1, -1]) {
      const fwd = -sd * stride * 3.4;
      const trail = walking && fwd < -0.5;
      const up = walking && STRIDE[a.i] === 0 && sd === (a.i === 0 ? -1 : 1) ? 1.4 : 0;
      const c = BREECH[sd < 0 ? 2 : 1];
      const kx = fwd * 0.5 + 1 + up,
        ky = knee + up * 0.6,
        ay = 2.6 + up + (trail ? 1 : 0);
      bar(l, R(X(-0.5)), R(Y(hip)), R(X(kx - 0.5)), R(Y(ky)), 2, c);
      l.line(R(X(kx)), R(Y(ky)), R(X(fwd)), R(Y(ay)), c);
      l.line(R(X(fwd)), R(Y(ay)), R(X(fwd + 1.8)), R(Y(1 + up)), BREECH[sd < 0 ? 1 : 0]);
    }
  });
}

/**
 * The people's crescent as a clasp at her throat, under the chin and over the staff arm (under it, the arm hid a
 * horn). The antler crown stays the loudest thing on her head.
 */
function clasp(p: Pix, x: number, y: number, w: number) {
  part(p, (l) => crescent(l, x, y, w, false), null);
}

/**
 * Team dye on a flat of cloth: the ramp's two middle steps, its top row the lighter. Lit as the cloaks were, it was the
 * palest thing on a figure; here the leaves, bark and face round it are lighter.
 */
function dye(l: Pix, pts: [number, number][]) {
  const c = new Pix(l.w, l.h);
  c.poly(pts, (x, y) => tone(TEAM, 0.42, x, y));
  for (let x = 0; x < c.w; x++)
    for (let y = 0; y < c.h; y++)
      if (c.has(x, y)) {
        c.set(x, y, TEAM[3]);
        break;
      }
  l.blit(c, 0, 0);
}

/** A cloth drawn by `draw`, its lowest `rows` rows dyed in the team's middle steps (a hem, not the cloth, carries the side). */
function hemmed(l: Pix, rows: number, draw: (c: Pix) => void) {
  const c = new Pix(l.w, l.h);
  draw(c);
  let y1 = -1;
  for (let y = c.h - 1; y >= 0 && y1 < 0; y--) for (let x = 0; x < c.w; x++) if (c.has(x, y)) y1 = y;
  for (let y = y1 - rows + 1; y <= y1; y++) for (let x = 0; x < c.w; x++) if (c.has(x, y)) c.set(x, y, TEAM[y === y1 - rows + 1 ? 3 : 2]);
  l.blit(c, 0, 0);
}

/** A mantle of leaves over the shoulders, its hem ragged in hanging points. */
function mantle(l: Pix, cx: number, cy: number, rx: number, ry: number) {
  ball(l, cx, cy + 0.4, rx, ry, LEAF, 0.02);
  for (let x = Math.round(cx - rx); x <= cx + rx; x++) {
    const y = Math.round(cy + ry + 0.4);
    if ((x & 1) === 0) {
      l.set(x, y, LEAF[2]);
      l.set(x, y + 1, LEAF[1]);
    }
  }
  // a lit tip here and there: separate leaves, not felt
  for (let x = Math.round(cx - rx) + 1; x < cx + rx; x += 3) l.set(x, Math.round(cy - ry * 0.3), LEAF[4]);
}

/** The hood under a great rack of antlers, the face in its mouth. */
function head(p: Pix, cx: number, cy: number, view: 'side' | 'down' | 'up', look = 0) {
  const R = Math.round;
  part(p, (l) => {
    // the antlers first, so the hood's rim overlaps their root: her crown, branching up and out
    const top = R(cy - 2.6);
    for (const sd of view === 'side' ? [-1] : [-1, 1]) {
      const bx = R(cx + sd * 1.2 - (view === 'side' ? 0.4 : 0.5));
      tines(l, bx, top + 1, sd, 6, [0, 0, 0, 0x7a6c58, 0x948670] as Ramp);
      l.set(bx + sd * 2, top - 2, 0x948670);
      l.set(bx + sd * 2, top - 3, 0x7a6c58);
      l.set(bx + sd * 4, top - 3, 0x948670);
    }
    // her long ears swept straight back out of the hood, level, under its crown (points over it are the antlers alone)
    for (const sd of view === 'side' ? [-1] : [-1, 1]) {
      const x0 = cx + sd * (view === 'side' ? 1.2 : 2.2),
        x1 = cx + sd * (view === 'side' ? 5.6 : 5);
      l.line(R(x0 - 0.5), R(cy + 0.4), R(x1 - 0.5), R(cy + 0.4), SKIN[1]);
      l.set(R(x1 - 0.5), R(cy + 0.4), SKIN[2]);
    }
    ball(l, cx, cy, 3.1, 2.9, HOOD, 0.08);
    if (view !== 'up') {
      // the face in the hood's mouth, a shadow over it
      const fx = view === 'side' ? R(cx + 1.6) : R(cx - 0.5 + look);
      const fy = R(cy + 0.4);
      if (view === 'side') {
        l.rect(fx - 1, fy, 2, 2, SKIN[2]);
        l.set(fx, fy, SKIN[3]);
        l.line(fx - 1, fy - 1, fx, fy - 1, 0x16121a);
      } else {
        l.rect(fx - 1, fy, 3, 2, SKIN[1]);
        l.set(fx, fy + 1, SKIN[2]);
        l.line(fx - 1, fy - 1, fx + 1, fy - 1, 0x16121a);
        // two moonlit eyes under the hood's shadow
        l.set(fx - 1, fy, MOON[2]);
        l.set(fx + 1, fy, MOON[2]);
      }
    }
  });
}

/** The crook in profile, in the near hand: upright on the walk; raised, then thrust on the attack. */
function staffSide(p: Pix, a: Ask, st: number, sh: number, X: Map1, Y: Map1) {
  const R = Math.round;
  const walking = a.act === 'walk';
  part(p, (l) => {
    const pose = st === 0 ? { hx: -0.6, hy: sh + 2.6, ang: -1.3 } : st === 1 || st === 2 ? { hx: st === 1 ? 3.4 : 3.8, hy: st === 1 ? sh + 0.6 : sh - 2.4, ang: -0.6 } : { hx: 2.8 + (walking ? STRIDE[a.i] * 0.4 : 0), hy: sh - 3.8, ang: -1.5 };
    // (a champion's staff taller than she is by a head, over her antlers)
    const up = 10.6 * T,
      len = up + 5.8;
    const tx = pose.hx + Math.cos(pose.ang) * up,
      ty = pose.hy - Math.sin(pose.ang) * up;
    const bxx = pose.hx - Math.cos(pose.ang) * (len - up),
      byy = pose.hy + Math.sin(pose.ang) * (len - up);
    // one pixel wide: two read as a pale plank beside the body
    l.line(R(X(bxx)), R(Y(byy)), R(X(tx)), R(Y(ty)), PALEWOOD[2]);
    crook(l, X(tx), Y(ty), -pose.ang, st === 1 || st === 2, 1);
    bar(l, R(X(0.4)), R(Y(sh)), R(X(pose.hx)), R(Y(pose.hy)), 2, LIMB[3]);
    l.set(R(X(pose.hx)), R(Y(pose.hy)), SKIN[2]);
  });
}

/** The crook's head at (x, y), the staff pointing along `ang`: curling over `face` (1 forward, −1 back), a bead of moonlight in its hook. */
function crook(l: Pix, x: number, y: number, ang: number, lit: boolean, face: number) {
  const R = Math.round;
  const ux = Math.cos(ang),
    uy = -Math.sin(ang);
  const px = -uy * face,
    py = ux * face;
  const pts: [number, number][] = [[0, 1], [0.6 * px + 1.4 * ux, 0.6 * py + 1.4 * uy], [1.6 * px + 2 * ux, 1.6 * py + 2 * uy], [2.6 * px + 1.4 * ux, 2.6 * py + 1.4 * uy], [3 * px + 0.4 * ux, 3 * py + 0.4 * uy], [2.8 * px - 0.6 * ux, 2.8 * py - 0.6 * uy]];
  for (const [i, [dx, dy]] of pts.entries()) if (i) l.set(R(x + dx), R(y + dy), PALEWOOD[i < 3 ? 4 : 3]);
  // the lantern hung from the hook's end: the grove's light carried, as her stillness and her antlers are hers alone
  const bx = R(x + pts[5][0]),
    by = R(y + pts[5][1]) + 1;
  // (a cord, then a gourd of light two wide in moonlight's two light steps: the kit's lantern's dim blue-grey step
  // sat on a teal side's dye after dark, teamcheck ΔE 18)
  l.set(bx, by, PALEWOOD[2]);
  l.set(bx, by + 1, PALEWOOD[2]);
  l.rect(bx - (face > 0 ? 0 : 1), by + 2, 2, 3, MOON[3]);
  l.set(bx - (face > 0 ? 0 : 1), by + 2, MOON[4]);
  if (lit) {
    l.set(bx - 2, by + 3, MOON[3]);
    l.set(bx + 2, by + 3, MOON[3]);
  }
}

/** The crook head-on or from behind, on her right (the viewer's left head-on), the off arm at her side. */
function staffFB(p: Pix, st: number, sh: number, hip: number, X: Map1, Y: Map1, back: boolean) {
  const R = Math.round;
  const sd = back ? 1 : -1;
  const nudge = sd > 0 ? 1 : 0;
  part(p, (l) => {
    // the off arm, long (the body rule): hanging clear of her side to mid-thigh, a silver bracer at the wrist
    const od = -sd;
    const ax = R(X(od * (B + 1)) - (od > 0 ? 1 : 0)),
      hx = R(X(od * (B + 2.6)) - (od > 0 ? 1 : 0)),
      hy = hip - 3.4;
    l.line(ax, R(Y(sh - 0.6)), hx, R(Y(hy)), LIMB[od < 0 ? 3 : 2]);
    l.set(hx, R(Y(hy + 2)), SILVER[od < 0 ? 2 : 1]);
    l.set(hx, R(Y(hy)), SKIN[2]);
  });
  part(p, (l) => {
    // (lifted high, then swept over and down with a burst of moonlight at its hook: held upright and only raised a
    // hand, a casting head-on hardly moved)
    const raise = st === 0 ? 4.5 : st === 1 ? 1 : st === 2 ? -1 : 0;
    const hx = sd * (B + 1.8),
      hy = sh - 3 + raise;
    const bx = R(X(hx)) - nudge;
    // (a champion's staff stands a size up with her, over her antlers)
    const up = 10.6 * T;
    const lean = st === 1 ? -sd * 0.35 : st === 2 ? -sd * 0.55 : 0;
    const tx = R(bx + lean * up),
      ty = R(Y(hy + up));
    l.line(R(bx - lean * 5), R(Y(hy - 5)), tx, ty, PALEWOOD[2]);
    crook(l, tx + 0.5, ty, Math.PI / 2 - lean, st === 1 || st === 2, sd);
    if (st === 1)
      for (let k = 0; k < 10; k++) {
        const ang = (k / 10) * Math.PI * 2;
        const x = R(tx + 0.5 + Math.cos(ang) * 3.4),
          y = R(ty + 1 + Math.sin(ang) * 3.4);
        if (!l.has(x, y)) l.set(x, y, k & 1 ? MOON[3] : MOON[4]);
      }
    bar(l, R(X(sd * (B + 0.2))) - nudge, R(Y(sh)), bx, R(Y(hy)), 1, LIMB[3]);
  });
}

export const warden: Painter = { w: W, h: H, foot: FOOT, paint, idle: 4 };
