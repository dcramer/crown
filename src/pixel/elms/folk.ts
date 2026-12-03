/**
 * The Night Elms on foot (ART-BIBLE §3): slim, tall and hooded, the slimmest line infantry of the six. No pointed ears:
 * antler tines on the hoods instead. Team colour is the cloak.
 *
 * - The Sentinel: a hooded archer with a long pale bow, tines on her hood.
 * - The Druid of the Clause: a druid in a leaf hood with a claw-headed staff, broad in the shoulder, so the bear he
 *   becomes reads as a change.
 * - The Druid of the Talion: feathers and a staff, a feathered mantle and crest, moonlight caught in the crook.
 *
 * Painted in rig units: x forward (profile) or to the viewer's right (head-on), y up from the ground.
 */
import { Pix } from '../Pix';
import { BARK, ELDER, FEATHER, LEATHER, MOON, NIGHTLEAF, SKIN, TEAM, ball, bar, slab, tines } from './kit';
import { BOB, STRIDE, part, type Ask, type Painter } from './rig';
import type { Ramp } from '../palette';

/** A pale wood for bows and staves: ash-grey heartwood, so a weapon reads against a dark body. */
const PALEWOOD = [0x3a3430, 0x5a524a, 0x7e7468, 0xa09484, 0xbcb09e];
/** Breeches and soft boots, a mid grey: near-black legs left a Sentinel a post in a battle shot. */
const BREECH = [0x262222, 0x3a3432, 0x544b46, 0x6e645c];
/** Silvered crescent pauldrons and bracers: the brightest thing on a Night Elm after her face, so the shoulders read. */
const SILVER = [0x4a4852, 0x6e6c78, 0x9a98a2, 0xc4c0c8, 0xe4e0e6];
/** The Sentinel's tunic, a dusk grey-violet (under the team-hue band's saturation). */
const GLOAM = [0x2e2a36, 0x443e50, 0x5e566c, 0x7a7088, 0x968ca2];
/** Living leaves for the Clause's hood and mantle: a muted green with lit tips, so the hood reads as leaf, not felt. */
const LEAF = [0x1c261e, 0x2a3a2c, 0x3c523c, 0x52694e, 0x6e8462];

type Weapon = 'bow' | 'claw' | 'crook';
interface Folk {
  hood: Ramp;
  crest: 'peak' | 'leaf' | 'feather' | 'antlers';
  /** A champion stands a size up: the body's heights scaled by this. */
  tall?: number;
  body: Ramp;
  mantle?: Ramp;
  /** A robe to the shins over the legs. */
  robe?: Ramp;
  weapon: Weapon;
  /** Half-width of the torso at the shoulder. */
  broad: number;
  tines?: boolean;
}

const W = 28,
  H = 28,
  FOOT0 = 25,
  TALL_H = 36,
  TALL_FOOT = 33;

function paint(f: Folk, a: Ask): Pix {
  const T = f.tall ?? 1;
  const p = new Pix(W, f.tall ? TALL_H : H);
  const FOOT = f.tall ? TALL_FOOT : FOOT0;
  const ox = W / 2;
  const X = (x: number) => ox + x,
    Y = (y: number) => FOOT - y;
  const walking = a.act === 'walk';
  // standing, the feet are planted apart (feet together read as a post in a crowd)
  const stride = walking ? STRIDE[a.i] : 0.5;
  const bob = walking ? BOB[a.i] * 0.6 : a.i === 1 ? 0.6 : 0;
  const st = a.act === 'attack' ? a.i : -1;
  const hip = 8 * T - bob,
    sh = 13.6 * T - bob,
    hy = 13.6 * T + 3.2 - bob;
  const side = a.view === 'side',
    back = a.view === 'up';
  const B = f.broad;

  if (side) {
    // the cloak, hanging behind and stirring as she walks
    const sway = walking ? [0, 1, 0, 1][a.i] * 0.7 : 0;
    // (wide and lit: a narrow dark strip left a Sentinel without a side in a battle shot)
    part(p, (l) => slab(l, [[X(0), Y(sh + 0.8)], [X(-2.4), Y(sh + 0.2)], [X(-5 - sway), Y(1.6)], [X(-1.2 - sway), Y(1.2)], [X(0.6), Y(hip)]], TEAM, 0.78, 0.35));
    if (f.weapon === 'bow') weaponSide(p, f, a, st, sh, hy, X, Y, true);
    // the legs: the far one in shade, then the near one; a robe over them for the Talion
    if (!f.robe) {
      part(p, (l) => leg(l, X(0) + Math.round(-stride * 2.2), Y(0), X(-0.2), Y(hip), BREECH, 1));
      part(p, (l) => leg(l, X(0) + Math.round(stride * 2.2), Y(0), X(0.4), Y(hip), BREECH, 2));
    }
    part(p, (l) => {
      if (f.robe) {
        slab(l, [[X(-1.8), Y(hip + 1)], [X(2), Y(hip + 1)], [X(2.6 + stride * 0.6), Y(0.6)], [X(-2.6 + stride * 0.3), Y(0.6)]], f.robe, 0.6, 0.35);
        l.rect(Math.round(X(1 + stride * 1.6)), Math.round(Y(0.6)), 2, 1, BREECH[1]);
      }
      slab(l, [[X(-2.2), Y(hip)], [X(1.8), Y(hip)], [X(2.4), Y(sh - 0.2)], [X(-2.2), Y(sh + 0.4)]], f.body, 0.72, 0.3);
      l.line(Math.round(X(2.2)), Math.round(Y(sh - 0.6)), Math.round(X(1.8)), Math.round(Y(hip + 0.6)), f.body[4]);
      // the belt
      l.line(Math.round(X(-2)), Math.round(Y(hip + 0.8)), Math.round(X(1.8)), Math.round(Y(hip + 0.8)), LEATHER[0]);
      if (f.mantle) mantle(l, f.mantle, X(0), Y(sh), 2.8, 1.8);
      else ball(l, X(0.2), Y(sh - 0.4), 2.3, 1.6, SILVER, 0.12);
    });
    // the Sentinel's quiver across her back, its fletching standing over the shoulder
    if (f.weapon === 'bow')
      part(p, (l) => {
        bar(l, Math.round(X(-3)), Math.round(Y(hip + 1)), Math.round(X(-1.6)), Math.round(Y(sh + 1.6)), 2, LEATHER[2]);
        for (const dx of [0, 1]) l.set(Math.round(X(-1.4)) + dx, Math.round(Y(sh + 2.6)) - dx, SILVER[4 - dx]);
      });
    head(p, f, a, X(0.3), Y(hy), 'side');
    if (f.weapon !== 'bow') weaponSide(p, f, a, st, sh, hy, X, Y, false);
    else armSide(p, f, a, st, sh, X, Y);
    return p;
  }

  // head-on and from behind
  const lift = (sd: number) => (walking && ((a.i === 1 && sd < 0) || (a.i === 3 && sd > 0)) ? 1 : 0);
  if (!back) part(p, (l) => slab(l, [[X(-B - 0.6), Y(sh)], [X(B + 0.6), Y(sh)], [X(B + 1.6), Y(1.6)], [X(-B - 1.6), Y(1.6)]], TEAM, 0.5, 0.4));
  if (!f.robe)
    part(p, (l) => {
      for (const sd of [-1, 1]) {
        const hx = X(sd * 1.4) - (sd > 0 ? 1 : 0);
        leg(l, hx + sd, Y(lift(sd)), hx, Y(hip), BREECH, sd < 0 ? 2 : 1, true);
      }
    });
  part(p, (l) => {
    if (f.robe) slab(l, [[X(-B), Y(hip + 1)], [X(B), Y(hip + 1)], [X(B + 1.8), Y(0.6)], [X(-B - 1.8), Y(0.6)]], f.robe, 0.6, 0.35);
    slab(l, [[X(-B), Y(sh)], [X(B), Y(sh)], [X(B - 0.6), Y(hip)], [X(-B + 0.6), Y(hip)]], f.body, 0.72, 0.3);
    // a robed druid shows no cloak head-on: a team stole hangs down her front instead
    if (f.robe && !back) {
      l.line(Math.round(X(-1)), Math.round(Y(sh)), Math.round(X(-1)), Math.round(Y(1.2)), TEAM[3]);
      l.line(Math.round(X(0)), Math.round(Y(sh)), Math.round(X(0)), Math.round(Y(1.2)), TEAM[2]);
    }
    l.line(Math.round(X(-B + 0.8)), Math.round(Y(hip + 0.8)), Math.round(X(B - 0.8)), Math.round(Y(hip + 0.8)), LEATHER[0]);
    if (back) {
      // from behind the cloak is the mass of her: team from the shoulders to the calves
      slab(l, [[X(-B - 0.4), Y(sh + 0.4)], [X(B + 0.4), Y(sh + 0.4)], [X(B + 1.4), Y(2 + lift(1))], [X(-B - 1.4), Y(2 + lift(-1))]], TEAM, 0.6, 0.4);
    }
    if (f.mantle) mantle(l, f.mantle, X(0) - 0.5, Y(sh), B + 1.2, 1.8);
    // (crescents wider than the body: a T of bright shoulders is how a slim figure keeps a shape in a crowd)
    else for (const sd of [-1, 1]) ball(l, X(sd * (B + 0.7)) - 0.5, Y(sh - 0.2), 2.2, 1.5, SILVER, sd < 0 ? 0.16 : -0.02);
  });
  head(p, f, a, X(0) - 0.5, Y(hy), back ? 'up' : 'down');
  weaponFB(p, f, a, st, sh, X, Y, back);
  return p;
}

/** A leg from the hip down to the foot, `w` 2 px, the boot a step darker; `front` plants the foot facing out. */
function leg(l: Pix, fx: number, fy: number, hx: number, hy: number, r: Ramp, lit: number, front = false) {
  bar(l, Math.round(hx - 1), Math.round(hy), Math.round(fx - 1), Math.round(fy) - 1, 2, r[lit]);
  l.rect(Math.round(fx - 1), Math.round(fy) - 2, 2, 2, r[Math.max(0, lit - 1)]);
  if (!front) l.set(Math.round(fx + 1), Math.round(fy) - 1, r[Math.max(0, lit - 1)]);
}

/** A mantle over the shoulders: leaves or feathers, its hem ragged in points. */
function mantle(l: Pix, r: Ramp, cx: number, cy: number, rx: number, ry: number) {
  ball(l, cx, cy + 0.4, rx, ry, r, 0.08);
  for (let x = Math.round(cx - rx); x <= cx + rx; x++) if ((x & 1) === 0) l.set(x, Math.round(cy + ry + 0.6), r[1]);
}

/** The hood and what crowns it: a peak, leaf tufts or a feathered crest; tines; the face pale in its mouth. */
function head(p: Pix, f: Folk, a: Ask, cx: number, cy: number, view: 'side' | 'down' | 'up') {
  part(p, (l) => {
    ball(l, cx, cy, 3.1, 2.9, f.hood, 0.16);
    const top = Math.round(cy - 2.6);
    if (f.crest === 'peak') {
      // a tall peak swept back: the Sentinel's head is a point, not a ball, at any distance
      const bx = view === 'side' ? Math.round(cx - 1.2) : Math.round(cx - 0.5);
      const back = view === 'side' ? -1 : 0;
      l.rect(bx - 1, top, 3, 1, f.hood[3]);
      l.rect(bx - 1 + (back < 0 ? 0 : 0), top - 1, 2, 1, f.hood[3]);
      l.set(bx + back, top - 2, f.hood[4]);
      l.set(bx + back * 2, top - 3, f.hood[3]);
    } else if (f.crest === 'leaf')
      // the hood is leaves: pointed leaf-tips standing round its crown, each lit at the tip over a dark stalk, a
      // leaf's vein down the middle (a smooth ball with tufts read as a grey-blue felt cap)
      for (const [dx, dy, dir] of [[-3, 2, -1], [-2, 0, -1], [0, -1, 0], [2, 0, 1], [3, 2, 1], [-1, -1, -1], [1, -1, 1]] as const) {
        const x = Math.round(cx + dx),
          y = top + dy;
        l.set(x, y, LEAF[3]);
        l.set(x + dir, y - 1, LEAF[4]);
        l.set(x, y + 1, LEAF[1]);
      }
    else if (f.crest === 'antlers')
      // a great rack of antlers, the Warden's crown, branching up and out
      for (const sd of view === 'side' ? [-1] : [-1, 1]) {
        const bx = Math.round(cx + sd * 1.2 - (view === 'side' ? 0.4 : 0.5));
        tines(l, bx, top + 1, sd, 6, [0, 0, 0, 0x8a7a64, 0xb0a088]);
        l.set(bx + sd * 2, top - 2, 0xb0a088);
        l.set(bx + sd * 2, top - 3, 0x8a7a64);
        l.set(bx + sd * 4, top - 3, 0xb0a088);
      }
    else
      // a feathered crest raked back
      for (let j = 0; j < 4; j++) {
        const x = view === 'side' ? Math.round(cx - 1 - j) : Math.round(cx - 1.5 + j);
        l.set(x, top - (j === 1 || j === 2 ? 1 : 0), FEATHER[4 - (j & 1)]);
        l.set(x, top + 1, FEATHER[2]);
      }
    if (view !== 'up') {
      // the face: two pale pixels in the hood's mouth, a shadow over them
      const fx = view === 'side' ? Math.round(cx + 1.6) : Math.round(cx - 0.5);
      const fy = Math.round(cy + 0.4);
      if (view === 'side') {
        l.rect(fx - 1, fy, 2, 2, SKIN[2]);
        l.set(fx, fy, SKIN[3]);
        l.line(fx - 1, fy - 1, fx, fy - 1, f.hood[0]);
      } else {
        l.rect(fx - 1, fy, 3, 2, SKIN[2]);
        l.set(fx - 1, fy, SKIN[3]);
        l.line(fx - 1, fy - 1, fx + 1, fy - 1, f.hood[0]);
        // two moonlit eyes under the hood's shadow
        l.set(fx - 1, fy, MOON[3]);
        l.set(fx + 1, fy, MOON[3]);
      }
    }
    if (f.tines) {
      if (view === 'side') tines(l, Math.round(cx - 1), Math.round(cy - 2), -1, 3, [0, 0, 0, 0x8a7a64, 0xa89880]);
      else for (const sd of [-1, 1]) tines(l, Math.round(cx + sd * 1.6 - 0.5), Math.round(cy - 2), sd, 2, [0, 0, 0, 0x8a7a64, 0xa89880]);
    }
  });
  void a;
}

/** The bow arm in profile (the bow itself is drawn before the body, held out in front). */
function armSide(p: Pix, f: Folk, a: Ask, st: number, sh: number, X: (x: number) => number, Y: (y: number) => number) {
  part(p, (l) => {
    // the drawing hand pulls back to the cheek on the attack; on the walk the arm hangs
    const hand = st === 0 ? { x: 2.4, y: sh - 0.4 } : st === 1 ? { x: 0.4, y: sh + 0.6 } : st === 2 ? { x: 1.6, y: sh - 1 } : { x: 1 + (a.act === 'walk' ? STRIDE[a.i] * -0.8 : 0), y: sh - 4.4 };
    bar(l, Math.round(X(0.2)), Math.round(Y(sh)), Math.round(X(hand.x)), Math.round(Y(hand.y)), 2, f.body[2]);
    l.set(Math.round(X(hand.x)) + 1, Math.round(Y(hand.y)), SKIN[2]);
  });
  void f;
}

/** The weapon in profile: the bow out before her; the claw-staff or the crook in the near hand. */
function weaponSide(p: Pix, f: Folk, a: Ask, st: number, sh: number, hy: number, X: (x: number) => number, Y: (y: number) => number, before: boolean) {
  const walking = a.act === 'walk';
  part(p, (l) => {
    if (f.weapon === 'bow') {
      // the long bow: carried upright at her side on the walk, held out at arm's length and drawn on the attack
      // (held clear of the body at rest: tucked against her side it was one pale line lost on the tunic's edge)
      const out = st >= 0;
      const bx = out ? 4.6 : 3.6,
        by = out ? sh : sh - 2.6;
      const len = 8.4;
      const draw = st === 0 ? 2.4 : st === 1 ? 4.2 : 0;
      for (let t = -1; t <= 1; t += 0.04) {
        const x = Math.round(X(bx + (1 - t * t) * (out ? 1.6 : 1.3))),
          y = Math.round(Y(by + t * len));
        l.set(x, y, PALEWOOD[Math.abs(t) > 0.85 ? 4 : t > 0 ? 4 : 3]);
        if (Math.abs(t) < 0.6) l.set(x + 1, y, PALEWOOD[2]);
      }
      const sx = bx - draw;
      l.line(Math.round(X(bx)), Math.round(Y(by + len)), Math.round(X(sx)), Math.round(Y(by)), PALEWOOD[1]);
      l.line(Math.round(X(sx)), Math.round(Y(by)), Math.round(X(bx)), Math.round(Y(by - len)), PALEWOOD[1]);
      // the bow arm, out to the grip (at rest the far hand holds it low)
      bar(l, Math.round(X(0.6)), Math.round(Y(sh)), Math.round(X(bx)), Math.round(Y(by)), 2, f.body[out ? 3 : 2]);
      // the arrow, moonlit at its head, on the string
      if (st === 0 || st === 1) {
        l.line(Math.round(X(sx)), Math.round(Y(by)), Math.round(X(bx + 2.6)), Math.round(Y(by)), PALEWOOD[3]);
        l.set(Math.round(X(bx + 2.6)), Math.round(Y(by)), MOON[4]);
      }
    } else {
      // the staff: upright in the hand on the walk; raised, swung or thrust on the attack
      const swing = f.weapon === 'claw';
      const pose = st === 0 ? { hx: -0.6, hy: sh + 2.6, ang: swing ? -2.4 : -1.3 } : st === 1 ? { hx: 3.4, hy: sh + 0.6, ang: swing ? -0.5 : -0.6 } : st === 2 ? { hx: 3.8, hy: sh - 2.4, ang: swing ? 0.5 : -0.6 } : { hx: 1.8 + (walking ? STRIDE[a.i] * 0.4 : 0), hy: sh - 3.8, ang: -1.5 };
      const len = 14,
        up = 9;
      const tx = pose.hx + Math.cos(pose.ang) * up,
        ty = pose.hy - Math.sin(pose.ang) * up;
      const bxx = pose.hx - Math.cos(pose.ang) * (len - up),
        byy = pose.hy + Math.sin(pose.ang) * (len - up);
      l.line(Math.round(X(bxx)), Math.round(Y(byy)), Math.round(X(tx)), Math.round(Y(ty)), PALEWOOD[3]);
      l.line(Math.round(X(bxx)) + 1, Math.round(Y(byy)), Math.round(X(tx)) + 1, Math.round(Y(ty)), PALEWOOD[1]);
      staffHead(l, f.weapon, X(tx), Y(ty), pose.ang, st === 1 || st === 2);
      bar(l, Math.round(X(0.4)), Math.round(Y(sh)), Math.round(X(pose.hx)), Math.round(Y(pose.hy)), 2, f.body[3]);
      l.set(Math.round(X(pose.hx)), Math.round(Y(pose.hy)), SKIN[2]);
      // the claw's swing smear
      if (swing && st === 1)
        for (let t = 0; t <= 1; t += 0.06) {
          const ang = -2.2 + t * 2.2;
          const x = Math.round(X(pose.hx + Math.cos(ang) * 10)),
            y = Math.round(Y(pose.hy - Math.sin(ang) * 10));
          if (!l.has(x, y)) l.set(x, y, t > 0.6 ? 0xc4baa0 : 0x98a0a6);
        }
    }
  });
  void before;
  void hy;
}

/** A staff's head at (x, y): a claw of three curved antler hooks, or a crook with moonlight caught in it. */
function staffHead(l: Pix, kind: Weapon, x: number, y: number, ang: number, lit: boolean) {
  const ux = Math.cos(ang),
    uy = -Math.sin(ang);
  if (kind === 'claw') {
    // three hooked tines splayed off the tip, bone-pale
    // (four long: at three the claw was a fleck on the staff's tip at play zoom)
    for (const sp of [-0.8, 0, 0.8]) {
      const a2 = Math.atan2(uy, ux) + sp;
      for (let j = 1; j <= 4; j++) l.set(Math.round(x + Math.cos(a2) * j + (j === 4 ? -uy * Math.sign(sp || 1) : 0)), Math.round(y + Math.sin(a2) * j), j >= 3 ? 0xc4baa0 : 0xa09886);
    }
    l.set(Math.round(x), Math.round(y), 0xa09886);
  } else {
    // the crook curling over, a bud of moonlight in its hook
    l.set(Math.round(x + ux), Math.round(y + uy), PALEWOOD[3]);
    l.set(Math.round(x + ux * 2 - uy), Math.round(y + uy * 2 + ux), PALEWOOD[3]);
    l.set(Math.round(x + ux * 1.6 - uy * 2), Math.round(y + uy * 1.6 + ux * 2), PALEWOOD[2]);
    l.rect(Math.round(x - uy * 1.2) - 1, Math.round(y + ux * 1.2) - 1, 2, 2, lit ? MOON[4] : MOON[3]);
    if (lit) {
      l.set(Math.round(x - uy * 1.2) - 2, Math.round(y + ux * 1.2) - 1, MOON[2]);
      l.set(Math.round(x - uy * 1.2), Math.round(y + ux * 1.2) - 2, MOON[2]);
    }
  }
}

/** The weapon head-on or from behind, on her right (the viewer's left head-on). */
function weaponFB(p: Pix, f: Folk, a: Ask, st: number, sh: number, X: (x: number) => number, Y: (y: number) => number, back: boolean) {
  const sd = back ? 1 : -1;
  const B = f.broad;
  part(p, (l) => {
    // the off arm, at the side
    const od = -sd;
    const ax = Math.round(X(od * (B + 1)) - (od > 0 ? 2 : 0));
    bar(l, ax, Math.round(Y(sh - 0.6)), ax, Math.round(Y(sh - 3)), 2, f.body[od < 0 ? 3 : 2]);
    l.rect(ax, Math.round(Y(sh - 3.4)), 2, 2, SILVER[od < 0 ? 3 : 2]);
    l.set(ax + (od < 0 ? 0 : 1), Math.round(Y(sh - 5)), SKIN[2]);
    if (f.weapon === 'bow') {
      // the bow upright in her near hand, the string toward her, drawn on the attack
      const bx = sd * (B + 2.4);
      for (let t = -1; t <= 1; t += 0.04) {
        const x = Math.round(X(bx + sd * (1 - t * t) * 1.4)) - (sd > 0 ? 1 : 0),
          y = Math.round(Y(sh - 1 + t * 8));
        l.set(x, y, PALEWOOD[Math.abs(t) > 0.85 || t > 0 ? 4 : 3]);
      }
      l.line(Math.round(X(bx)) - (sd > 0 ? 1 : 0), Math.round(Y(sh + 7)), Math.round(X(bx)) - (sd > 0 ? 1 : 0), Math.round(Y(sh - 9)), PALEWOOD[1]);
      bar(l, Math.round(X(sd * (B + 0.4))) - (sd > 0 ? 1 : 0), Math.round(Y(sh)), Math.round(X(bx)) - (sd > 0 ? 1 : 0), Math.round(Y(sh - 1)), 1, f.body[3]);
      if (st === 0 || st === 1) l.set(Math.round(X(bx)) - (sd > 0 ? 1 : 0), Math.round(Y(sh - 1)), MOON[4]);
    } else {
      const raise = st === 0 ? 3 : st === 1 ? 1 : st === 2 ? -1 : 0;
      const hx = sd * (B + 1.6),
        hy = sh - 3 + raise;
      const bx = Math.round(X(hx)) - (sd > 0 ? 1 : 0);
      l.line(bx, Math.round(Y(hy - 5)), bx, Math.round(Y(hy + 9)), PALEWOOD[3]);
      l.line(bx + sd, Math.round(Y(hy - 5)), bx + sd, Math.round(Y(hy + 8)), PALEWOOD[1]);
      staffHead(l, f.weapon, bx + 0.5, Math.round(Y(hy + 9)), Math.PI / 2, st === 1 || st === 2);
      bar(l, Math.round(X(sd * (B + 0.2))) - (sd > 0 ? 1 : 0), Math.round(Y(sh)), bx, Math.round(Y(hy)), 1, f.body[3]);
    }
  });
}

const SENTINEL: Folk = { hood: [0x2a2826, 0x423c38, 0x5c544c, 0x786e62, 0x948a7c], crest: 'peak', body: GLOAM, weapon: 'bow', broad: 2.6, tines: true };
const CLAUSE: Folk = { hood: LEAF, crest: 'leaf', body: ELDER, mantle: LEAF, weapon: 'claw', broad: 3.2 };
const TALION: Folk = { hood: FEATHER, crest: 'feather', body: GLOAM, mantle: FEATHER, robe: [0x2a2624, 0x3e3834, 0x56504a, 0x706860], weapon: 'crook', broad: 2.6 };

/** The Green Warden: a keeper of the grove a size up, antlered, robed in night leaves, bark-skinned, a moonlit staff. */
const WARDEN: Folk = { hood: [0x2a2622, 0x3e3830, 0x564e44, 0x6e6458, 0x887c6c], crest: 'antlers', body: ELDER, mantle: NIGHTLEAF, robe: NIGHTLEAF, weapon: 'crook', broad: 2.6, tall: 1.3 };

const folk = (f: Folk): Painter => ({ w: W, h: f.tall ? TALL_H : H, foot: f.tall ? TALL_FOOT : FOOT0, paint: (a) => paint(f, a) });
export const sentinel = folk(SENTINEL);
export const clause = folk(CLAUSE);
export const talion = folk(TALION);
export const warden = folk(WARDEN);
void BARK;
