/**
 * The Night Elms on foot (ART-BIBLE §3): slim, tall and hooded, the slimmest line infantry of the six. No pointed ears:
 * antler tines on the hoods instead. Team colour is trim in the dye's middle steps, on a chest, a stole or an apron and
 * a strip down the cloak's back; the cloak itself is their own stuff (dusk wool, bearskin, feathers). Dyed whole, the
 * cloaks were the lightest thing on each figure and a packed army read as one red mass (art round 9).
 *
 * Each role keeps one oversized signature, so a crowd sorts itself at 1× the way WC2's footman, archer and mage do:
 * - The Sentinel: a pale hood peaked and tined over a team tunic, and a long bow held out before her, a wide D clear of
 *   the body.
 * - The Druid of the Clause: a bear in a leaf hood, the broadest of the three by a head-width, a mantle of leaves and
 *   a staff crowned with a hand of bone claws over his head; a bearskin cloak and a team apron at the belt.
 * - The Druid of the Talion: a sunburst of feathers round the cowl, a dusk robe belling wide at the ground (an A where
 *   the Sentinel is a post and the Clause a wedge) under a team stole, and a tall crook with a bead of moonlight in its
 *   hook.
 * - The Green Warden, a size up: the tallest on foot, antlered, her staff over her antlers.
 *
 * Values sit low (the night grade multiplies, it never lifts): the palest things are small accents, a face, a claw's
 * tips, a bead of moonlight.
 *
 * Painted in rig units: x forward (profile) or to the viewer's right (head-on), y up from the ground.
 */
import { Pix } from '../Pix';
import { ELDER, FEATHER, LEATHER, MOON, SKIN, TEAM, ball, bar, slab, tines, tone } from './kit';
import { BOB, STRIDE, part, quarterX, type Ask, type Painter } from './rig';
import type { Ramp } from '../palette';

/** A grey wood for bows and staves, a step under bone: it reads against the dark body without glaring at night. */
const PALEWOOD = [0x2e2824, 0x4a423a, 0x665c50, 0x847866, 0x9c907c];
/** Breeches and soft boots, a mid grey: near-black legs left a Sentinel a post in a battle shot. */
const BREECH = [0x262222, 0x3a3432, 0x544b46, 0x6e645c];
/** Silvered clasps and bracers: small, the one cold glint on a figure. */
const SILVER = [0x4a4852, 0x6a6874, 0x8a8894, 0xa8a6b0];
/** The Sentinel's sleeves, a dusk grey-violet (under the team-hue band's saturation), warmed toward rose: cold, it sat
 * on a teal side's dye after dark (teamcheck ΔE 21). */
const GLOAM = [0x2e2430, 0x413445, 0x57465c, 0x6f5c74, 0x857088];
/** Living leaves for the Clause's hood and mantle: a muted green with lit tips, so the hood reads as leaf, not felt.
 * (An olive green: a cooler one sat on a teal side's dye after dark.) */
const LEAF = [0x1e241a, 0x2e3826, 0x404e36, 0x566446, 0x6e7c58];
/** The Clause's talons: old bone, the tips the palest step. */
const BONE = [0x403a32, 0x5e5648, 0x7c725e, 0x988c76];
/** The Talion's crest feathers: barred dusk-brown, pale at the tips. */
const QUILL = [0x2a201c, 0x4c3e34, 0x6e5e50, 0x948472];
/** The Talion's cowl, a step under the feathers so the crest stands off it. */
const COWL = [0x1c1716, 0x2a2320, 0x3a302a, 0x4c4038, 0x5e5046];
/** The Sentinel's hood and capelet: a warm grey felt, her light top (a team hood was the palest thing on her). */
const FELT = [0x362a30, 0x4e3e45, 0x68545b, 0x806a70, 0x988086];
/** The Sentinel's cloak: a dusk wool, warm (a cold one sat on a teal side's dye after dark: teamcheck ΔE 18). */
const DUSK = [0x281c24, 0x382631, 0x4a3241, 0x5c3f51, 0x704e63];
/** The Clause's bearskin: dark brown fur, striped (ART-BIBLE: fur is striped). */
const BEARSKIN = [0x30241a, 0x463628, 0x5e4a36, 0x786048, 0x92785c];
/** The Talion's robe: a mauve-grey wool, lighter than the stole on it and warm, clear of a teal side's dye at night. */
const ROBE = [0x382a32, 0x503c47, 0x6a525e, 0x826874, 0x9a7e8a];
/** Antler tines on a hood. */
const TINE: Ramp = [0, 0, 0, 0x7a6c58, 0x948670];

type Weapon = 'bow' | 'claw' | 'crook';
interface Folk {
  hood: Ramp;
  crest: 'peak' | 'leaf' | 'feather' | 'antlers';
  /** A champion stands a size up: the body's heights scaled by this. */
  tall?: number;
  body: Ramp;
  /** The tunic over the chest, when it is not the body's own (the arms stay the body's). */
  tunic?: Ramp;
  /** The cloak behind: its own stuff, a team strip down its back. */
  cloak: Ramp;
  /** Over the shoulders: leaves, feathers, or (none) the hood's own capelet. */
  mantle?: Ramp;
  /** A robe to the shins over the legs. */
  robe?: Ramp;
  /** How far the robe's hem bells out past the usual, each side: the caster's A, wide at the ground. */
  flare?: number;
  /** A team apron hanging from the belt to the knees. */
  apron?: boolean;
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

type Map1 = (v: number) => number;

function paint(f: Folk, a: Ask): Pix {
  const T = f.tall ?? 1;
  const p = new Pix(W, f.tall ? TALL_H : H);
  const FOOT = f.tall ? TALL_FOOT : FOOT0;
  const ox = W / 2;
  // a diagonal: the head-on (or from-behind) body turned three-quarters, its far half foreshortened, under the
  // profile's weapon arm (as the profile, SE, E and NE were one drawing)
  const q = a.view === 'side' ? a.turn : 0;
  const X = q ? quarterX(ox, q, q > 0 ? 0.2 : -0.2) : (x: number) => ox + x,
    Y = (y: number) => FOOT - y;
  const walking = a.act === 'walk';
  // standing, the feet are planted apart (feet together read as a post in a crowd)
  const stride = walking ? STRIDE[a.i] : 0.5;
  // at rest: a breath (the shoulders settle) and the cloak's hem stirring, in turn
  const idle = a.act === 'idle' ? a.i : -1;
  const stir = idle === 1 || idle === 2 ? 1 : 0;
  const bob = walking ? BOB[a.i] * 0.6 : a.act === 'attack' && a.i === 1 ? 0.6 : idle >= 2 ? 0.7 : 0;
  const st = a.act === 'attack' ? a.i : -1;
  const hip = 8 * T - bob,
    sh = 13.6 * T - bob,
    hy = 13.6 * T + 3.2 - bob;
  const B = f.broad;
  const R = Math.round;

  if (a.view === 'side' && !q) {
    const sway = walking ? [0, 1, 0, 1][a.i] * 0.7 : stir * 0.9;
    // over a robe the cloak flares wider, or the robe hid it
    const rb = f.robe || f.mantle === LEAF ? 1.2 : 0;
    // the cloak behind her, shoulder to calf: wide, lit along its back, a fold down it (a narrow strip read as a sliver)
    part(p, (l) => {
      slab(l, [[X(0.8), Y(sh + 1)], [X(-2.8), Y(sh + 0.4)], [X(-5 - rb - sway), Y(2.6)], [X(-5.2 - rb - sway), Y(1.2)], [X(-0.4), Y(1.6)], [X(0.6), Y(hip)]], f.cloak, 0.62, 0.32);
      l.line(R(X(-2.6)), R(Y(sh + 0.2)), R(X(-4.2 - sway)), R(Y(2.8)), f.cloak[4]);
      l.line(R(X(-1.4)), R(Y(sh - 2)), R(X(-2.4 - sway)), R(Y(2)), f.cloak[1]);
      if (f.cloak === BEARSKIN) stripes(l, f.cloak);
    });
    if (f.weapon === 'bow')
      // the quiver across her back, its fletching over the shoulder
      part(p, (l) => {
        bar(l, R(X(-2.6)), R(Y(hip + 1)), R(X(-1.4)), R(Y(sh + 1.4)), 2, LEATHER[2]);
        l.set(R(X(-1.2)), R(Y(sh + 2.4)), PALEWOOD[3]);
        l.set(R(X(-0.4)), R(Y(sh + 2)), PALEWOOD[2]);
      });
    if (!f.robe) {
      part(p, (l) => leg(l, X(0) + R(-stride * 2.2), Y(0), X(-0.2), Y(hip), BREECH, 1));
      part(p, (l) => leg(l, X(0) + R(stride * 2.2), Y(0), X(0.4), Y(hip), BREECH, 2));
    }
    part(p, (l) => {
      if (f.robe) {
        // flared to the shins and stirring with the stride: the caster's A
        const fl = f.flare ?? 0;
        hemmed(l, 3, (c) => slab(c, [[X(-2), Y(hip + 1)], [X(2), Y(hip + 1)], [X(3.4 + fl + stride * 0.6), Y(0.6)], [X(-3.4 - fl + stride * 0.3), Y(0.6)]], f.robe!, 0.62, 0.35));
        l.line(R(X(0.4)), R(Y(hip)), R(X(1 + stride * 0.6)), R(Y(1)), f.robe[1]);
        l.rect(R(X(1 + stride * 1.6)), R(Y(0.6)), 2, 1, BREECH[1]);
      }
      const tu = f.tunic ?? f.body;
      if (tu === TEAM) dye(l, [[X(-2.2), Y(hip)], [X(1.8), Y(hip)], [X(2.4), Y(sh - 0.2)], [X(-2.2), Y(sh + 0.4)]]);
      else slab(l, [[X(-2.2), Y(hip)], [X(1.8), Y(hip)], [X(2.4), Y(sh - 0.2)], [X(-2.2), Y(sh + 0.4)]], tu, 0.7, 0.3);
      l.line(R(X(2.2)), R(Y(sh - 0.6)), R(X(1.8)), R(Y(hip + 0.6)), tu[3]);
      l.line(R(X(-2)), R(Y(hip + 0.8)), R(X(1.8)), R(Y(hip + 0.8)), LEATHER[0]);
      // the stole down the front of a robe, over the tunic: three wide, so it holds its patch in profile
      if (f.robe) dye(l, [[X(-0.4), Y(sh)], [X(2.6), Y(sh - 0.2)], [X(3.6 + (f.flare ?? 0) * 0.5 + stride * 0.6), Y(1.6)], [X(0.4 + stride * 0.6), Y(1.6)]]);
      if (f.apron) dye(l, [[X(-0.6), Y(hip + 0.6)], [X(2.8), Y(hip + 0.6)], [X(3.4 + stride * 0.8), Y(hip - 5)], [X(0 + stride * 0.8), Y(hip - 5)]]);
      if (f.mantle) mantle(l, f.mantle, X(0.4), Y(sh), f.weapon === 'claw' ? 3.2 : 2.6, 2);
      else capelet(l, f.hood, X(0) - 0.2, Y(sh), 2.6);
    });
    head(p, f, X(0.3), Y(hy), 'side');
    if (f.weapon === 'bow') bowSide(p, f, a, st, sh, hy, X, Y);
    else staffSide(p, f, a, st, sh, X, Y);
    return p;
  }

  // head-on and from behind, and the diagonals
  const back = a.view === 'up' || q < 0;
  const lift = (sd: number) => (walking && ((a.i === 1 && sd < 0) || (a.i === 3 && sd > 0)) ? 1 : 0);
  // the cloak behind, wider than the shoulders and flaring to the calves: head-on it frames the body on both sides
  if (!back)
    part(p, (l) => {
      slab(l, [[X(-B - 1), Y(sh + 0.4)], [X(B + 1), Y(sh + 0.4)], [X(B + 2.8 + stir), Y(1.4 + stir * 0.6)], [X(-B - 2.8), Y(1.4)]], f.cloak, 0.5, 0.35);
      l.line(R(X(-B - 1.4)), R(Y(sh)), R(X(-B - 3)), R(Y(2)), f.cloak[3]);
      if (f.cloak === BEARSKIN) stripes(l, f.cloak);
    });
  if (!f.robe)
    part(p, (l) => {
      for (const sd of [-1, 1]) {
        const hx = X(sd * 1.4) - (sd > 0 ? 1 : 0);
        // (turned, the stride carries each foot forward or back past the other)
        const sw = q && walking ? STRIDE[a.i] * 1.6 * (sd < 0 ? 1 : -1) : 0;
        leg(l, hx + sd + sw, Y(lift(sd)), hx, Y(hip), BREECH, sd < 0 ? 2 : 1, true);
      }
    });
  part(p, (l) => {
    if (f.robe) {
      const fl = f.flare ?? 0;
      hemmed(l, 2, (c) => slab(c, [[X(-B), Y(hip + 1)], [X(B), Y(hip + 1)], [X(B + 2 + fl), Y(0.6)], [X(-B - 2 - fl), Y(0.6)]], f.robe!, 0.6, 0.35));
      l.line(R(X(0) - 0.5), R(Y(hip)), R(X(0) - 0.5), R(Y(1)), f.robe[1]);
    }
    const tu = f.tunic ?? f.body;
    if (tu === TEAM) dye(l, [[X(-B), Y(sh)], [X(B), Y(sh)], [X(B - 0.6), Y(hip)], [X(-B + 0.6), Y(hip)]]);
    else slab(l, [[X(-B), Y(sh)], [X(B), Y(sh)], [X(B - 0.6), Y(hip)], [X(-B + 0.6), Y(hip)]], tu, 0.7, 0.3);
    l.line(R(X(-B + 0.8)), R(Y(hip + 0.8)), R(X(B - 0.8)), R(Y(hip + 0.8)), LEATHER[0]);
    // a robe shows no cloak head-on: a team stole hangs down its front instead
    if (f.robe && !back) dye(l, [[X(-1.6) - 0.5, Y(sh)], [X(1.6) - 0.5, Y(sh)], [X(1.6) - 0.5, Y(0.6)], [X(-1.6) - 0.5, Y(0.6)]]);
    if (f.apron && !back) dye(l, [[X(-2.4) - 0.5, Y(hip + 0.4)], [X(2.4) - 0.5, Y(hip + 0.4)], [X(2) - 0.5, Y(hip - 5.4)], [X(-2) - 0.5, Y(hip - 5.4)]]);
    if (back) {
      // from behind the cloak is the mass of her, its own stuff, with the side's strip dyed down its middle
      // (dyed whole, shoulders to calves, a packed army from behind was one field of team colour)
      const cw = 0.6;
      hemmed(l, 2, (c) => {
        slab(c, [[X(-B - cw), Y(sh + 0.4)], [X(B + cw), Y(sh + 0.4)], [X(B + cw + 1.2 + stir), Y(2 + lift(1) + stir * 0.6)], [X(-B - cw - 1.2), Y(2 + lift(-1))]], f.cloak, 0.58, 0.4);
        if (f.cloak === BEARSKIN) stripes(c, f.cloak);
      });
      dye(l, [[X(-1.6) - 0.5, Y(sh + 0.4)], [X(1.6) - 0.5, Y(sh + 0.4)], [X(1.4) - 0.5, Y(hip - 2)], [X(-1.4) - 0.5, Y(hip - 2)]]);
      if (f.weapon === 'bow') {
        // the quiver slung across the cloak
        bar(l, R(X(-1.6)), R(Y(hip + 1)), R(X(1.4)), R(Y(sh + 1)), 2, LEATHER[2]);
        l.set(R(X(1.6)), R(Y(sh + 2)), PALEWOOD[3]);
        l.set(R(X(2.4)), R(Y(sh + 1.6)), PALEWOOD[2]);
      }
    } else if (!f.mantle) {
      // the cloak's edges falling open down her front, either side of the tunic
      for (const sd of [-1, 1]) slab(l, [[X(sd * (B - 0.2)) - 0.5, Y(sh)], [X(sd * (B + 1)) - 0.5, Y(sh)], [X(sd * (B + 1.6)) - 0.5, Y(2.6)], [X(sd * (B + 0.2)) - 0.5, Y(2.6)]], f.cloak, sd < 0 ? 0.66 : 0.46, 0.3);
    }
    if (f.mantle) mantle(l, f.mantle, X(0) - 0.5, Y(sh), B + (f.weapon === 'claw' ? 2.4 : 1.2), 2);
    else capelet(l, f.hood, X(0) - 0.5, Y(sh), B + 1.2);
  });
  // turned toward the camera the face looks ahead in its hood; the weapon arm is the profile's, foreshortened
  head(p, f, X(0) - 0.5 + (q > 0 ? 0.6 : 0), Y(hy), back ? 'up' : 'down', q > 0 ? 1 : 0);
  if (!q) weaponFB(p, f, a, st, sh, X, Y, back);
  else {
    const Xw = (x: number) => ox + (q > 0 ? -0.6 : 1) + x * 0.8;
    if (f.weapon === 'bow') bowSide(p, f, a, st, sh, hy, Xw, Y);
    else staffSide(p, f, a, st, sh, Xw, Y);
  }
  return p;
}

/** A leg from the hip down to the foot, `w` 2 px, the boot a step darker; `front` plants the foot facing out. */
function leg(l: Pix, fx: number, fy: number, hx: number, hy: number, r: Ramp, lit: number, front = false) {
  bar(l, Math.round(hx - 1), Math.round(hy), Math.round(fx - 1), Math.round(fy) - 1, 2, r[lit]);
  l.rect(Math.round(fx - 1), Math.round(fy) - 2, 2, 2, r[Math.max(0, lit - 1)]);
  if (!front) l.set(Math.round(fx + 1), Math.round(fy) - 1, r[Math.max(0, lit - 1)]);
}

/**
 * Team dye on a flat of cloth: the ramp's two middle steps, its top row the lighter. Lit as the cloaks were, it was the
 * palest thing on a figure; here the felt, leaf, fur and faces round it are lighter.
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

/** A bearskin's stripes: dark bands across the fur, every third row, where the layer already holds fur. */
function stripes(l: Pix, r: Ramp) {
  for (let y = 0; y < l.h; y += 3)
    for (let x = 0; x < l.w; x++) if (l.has(x, y) && l.has(x, y - 1) && l.has(x, y + 1) && (x + y) % 5 !== 0) l.set(x, y, r[1]);
}

/** A mantle over the shoulders: leaves or feathers, its hem ragged in hanging points. */
function mantle(l: Pix, r: Ramp, cx: number, cy: number, rx: number, ry: number) {
  ball(l, cx, cy + 0.4, rx, ry, r, 0.02);
  for (let x = Math.round(cx - rx); x <= cx + rx; x++) {
    const y = Math.round(cy + ry + 0.4);
    if ((x & 1) === 0) {
      l.set(x, y, r[2]);
      l.set(x, y + 1, r[1]);
    }
  }
  // a lit tip here and there: separate leaves (or feathers), not felt
  for (let x = Math.round(cx - rx) + 1; x < cx + rx; x += 3) l.set(x, Math.round(cy - ry * 0.3), r[4]);
}

/** The hood's capelet over the shoulders, a silver clasp at the throat. */
function capelet(l: Pix, r: Ramp, cx: number, cy: number, rx: number) {
  ball(l, cx, cy + 0.2, rx, 1.8, r, 0.06);
  l.set(Math.round(cx), Math.round(cy - 0.4), SILVER[3]);
}

/** The hood and what crowns it: a peak, leaf blades, a fan of feathers or antlers; tines; the face in its mouth. */
function head(p: Pix, f: Folk, cx: number, cy: number, view: 'side' | 'down' | 'up', look = 0) {
  const R = Math.round;
  part(p, (l) => {
    // the crest first, so the hood's rim overlaps its root
    const top = R(cy - 2.6);
    if (f.crest === 'feather') {
      // a fan of long feathers raised over the cowl, raked back in profile: the caster's crown at any distance
      // (barred dark and pale, tipped pale: in the cowl's own brown they were lost against it)
      // (a war-bonnet's spread, wide over the cowl: a small fan left her a stick with a crook, the Clause's twin)
      // (spread past the shoulders head-on, a sunburst round the cowl: at half that it was a tuft, and she stood on the
      // Sentinel's outline)
      const fan = view === 'side' ? [[0.15, 6], [-0.25, 7], [-0.65, 7], [-1.05, 6], [-1.45, 6], [-1.85, 5]] : [[-1.85, 5], [-1.4, 6], [-0.9, 7], [-0.45, 7], [0, 7], [0.45, 7], [0.9, 7], [1.4, 6], [1.85, 5]];
      for (const [ang, len] of fan) {
        const ux = Math.sin(ang),
          uy = -Math.cos(ang);
        const bx = cx + (view === 'side' ? -1 : 0),
          by = top + 1.4;
        for (let j = 0; j <= len; j++) l.set(R(bx + ux * j), R(by + uy * j), j >= len - 1 ? QUILL[3] : j & 1 ? QUILL[1] : QUILL[2]);
      }
    } else if (f.crest === 'antlers')
      // a great rack of antlers, the Warden's crown, branching up and out
      for (const sd of view === 'side' ? [-1] : [-1, 1]) {
        const bx = R(cx + sd * 1.2 - (view === 'side' ? 0.4 : 0.5));
        tines(l, bx, top + 1, sd, 6, [0, 0, 0, 0x7a6c58, 0x948670]);
        l.set(bx + sd * 2, top - 2, 0x948670);
        l.set(bx + sd * 2, top - 3, 0x7a6c58);
        l.set(bx + sd * 4, top - 3, 0x948670);
      }
    ball(l, cx, cy, 3.1, 2.9, f.hood, 0.08);
    if (f.hood === FELT)
      // a dyed band round the hood's brow: the side, at the top of her where a packed line still shows it
      for (const y of [R(cy) - 2, R(cy) - 1]) for (let x = R(cx - 4); x <= R(cx + 4); x++) if (l.has(x, y)) l.set(x, y, TEAM[y === R(cy) - 2 ? 3 : 2]);
    if (f.crest === 'peak') {
      // a tall peak swept back: the Sentinel's head is a point, not a ball, at any distance
      const bx = view === 'side' ? R(cx - 1.2) : R(cx - 0.5);
      const bk = view === 'side' ? -1 : 0;
      l.rect(bx - 1, top, 3, 1, f.hood[3]);
      l.rect(bx - 1, top - 1, 2, 1, f.hood[4]);
      l.set(bx + bk, top - 2, f.hood[4]);
      l.set(bx + bk * 2, top - 3, f.hood[3]);
    } else if (f.crest === 'leaf')
      // the hood is leaves: broad blades standing round its crown, each lit along its tip
      for (const [dx, dy, dir] of [[-3, 1, -1], [-1.5, -0.5, -1], [0.5, -1, 0], [2.5, 0, 1], [3.5, 1.5, 1]] as const) {
        const x = R(cx + dx - 0.5),
          y = top + dy;
        l.set(x, y, LEAF[3]);
        l.set(x + 1, y, LEAF[2]);
        l.set(x + dir, y - 1, LEAF[3]);
        l.set(x + dir * 2, y - 2, LEAF[4]);
      }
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
    if (f.tines) {
      if (view === 'side') tines(l, R(cx - 1), R(cy - 2), -1, 3, TINE);
      else for (const sd of [-1, 1]) tines(l, R(cx + sd * 2 - 0.5), R(cy - 2), sd, 2, TINE);
    }
  });
}

/**
 * The long bow in profile, held out before her at arm's length: a deep D (belly forward, tips flicked) with the string
 * drawn thin and uninked, so the ground shows through the D at any zoom. Drawn on the attack, an arrow moonlit at its head.
 */
function bowSide(p: Pix, f: Folk, a: Ask, st: number, sh: number, hy: number, X: Map1, Y: Map1) {
  const R = Math.round;
  const walking = a.act === 'walk';
  // carried a little low on the walk, raised to the eye on the attack
  const gx = st >= 0 ? 7 : 6.4,
    gy = st >= 0 ? sh - 0.4 : sh - 2.2 + (walking ? BOB[a.i] * 0.4 : 0);
  const len = 8.6,
    deep = 3.6;
  const draw = st === 0 ? 1.6 : st === 1 ? 4.6 : 0;
  const tipX = gx - deep;
  const sx = tipX - draw;
  const stringAt = (y: number) => {
    const t = (y - gy) / len;
    return tipX + (Math.abs(t) < 1 ? (1 - Math.abs(t)) * (sx - tipX) : 0);
  };
  // the string, thin and uninked, behind the wood
  part(
    p,
    (l) => {
      for (let y = R(gy - len) + 1; y < gy + len; y++) l.set(R(X(stringAt(y))), R(Y(y)), PALEWOOD[2]);
    },
    null,
  );
  part(p, (l) => {
    for (let t = -1; t <= 1; t += 0.02) {
      const at = Math.abs(t);
      const x = gx - t * t * deep + (at > 0.86 ? (at - 0.86) * 9 : 0),
        y = gy + t * len;
      l.set(R(X(x)), R(Y(y)), PALEWOOD[t > 0.1 ? 4 : t > -0.4 ? 3 : 2]);
      if (at < 0.35) l.set(R(X(x)) + 1, R(Y(y)), PALEWOOD[2]);
    }
    // the grip, wrapped
    l.set(R(X(gx)) + 1, R(Y(gy)), LEATHER[3]);
  });
  part(p, (l) => {
    // the bow arm out to the grip
    bar(l, R(X(0.6)), R(Y(sh)), R(X(gx - 0.4)), R(Y(gy)), 2, f.body[3]);
    l.set(R(X(gx - 0.6)), R(Y(gy)), SILVER[2]);
    // the arrow on the string, moonlit at its head
    if (st === 0 || st === 1) {
      l.line(R(X(sx)), R(Y(gy)), R(X(gx + 2.4)), R(Y(gy)), PALEWOOD[3]);
      l.set(R(X(gx + 2.4)), R(Y(gy)), MOON[3]);
    }
    // the drawing hand: at the string on the attack, back past the cheek at full draw; on the walk the arm hangs
    const hand = st === 0 || st === 1 ? { x: sx, y: gy } : st === 2 ? { x: -0.6, y: hy - 1.4 } : { x: 1 + (walking ? STRIDE[a.i] * -0.8 : 0), y: sh - 4.4 };
    bar(l, R(X(0.2)), R(Y(sh)), R(X(hand.x)), R(Y(hand.y)), 2, f.body[2]);
    l.set(R(X(hand.x)) + 1, R(Y(hand.y)), SKIN[2]);
  });
}

/** The claw-staff or the crook in profile, in the near hand: upright on the walk; raised, swung or thrust on the attack. */
function staffSide(p: Pix, f: Folk, a: Ask, st: number, sh: number, X: Map1, Y: Map1) {
  const R = Math.round;
  const walking = a.act === 'walk';
  const swing = f.weapon === 'claw';
  part(p, (l) => {
    const pose = st === 0 ? { hx: -0.6, hy: sh + 2.6, ang: swing ? -2.4 : -1.3 } : st === 1 ? { hx: 3.4, hy: sh + 0.6, ang: swing ? -0.5 : -0.6 } : st === 2 ? { hx: 3.8, hy: sh - 2.4, ang: swing ? 0.5 : -0.6 } : { hx: (swing ? 3.8 : 2.8) + (walking ? STRIDE[a.i] * 0.4 : 0), hy: sh - 3.8, ang: swing ? -1.3 : -1.5 };
    // (the claw carried out before him and leaning, its paw clear of his face; the crook upright at her side)
    // (taller than the bearer by a head: the staff and what crowns it are the caster's and the brawler's mark)
    // (the claw's butt short: run to the ground it crossed out his team apron)
    const up = swing ? 9.4 : 10.6 * (f.tall ?? 1),
      len = up + (swing ? 3 : 5.8);
    const tx = pose.hx + Math.cos(pose.ang) * up,
      ty = pose.hy - Math.sin(pose.ang) * up;
    const bxx = pose.hx - Math.cos(pose.ang) * (len - up),
      byy = pose.hy + Math.sin(pose.ang) * (len - up);
    // one pixel wide: two read as a pale plank beside the body
    l.line(R(X(bxx)), R(Y(byy)), R(X(tx)), R(Y(ty)), PALEWOOD[2]);
    staffHead(l, f.weapon, X(tx), Y(ty), -pose.ang, st === 1 || st === 2, 1);
    bar(l, R(X(0.4)), R(Y(sh)), R(X(pose.hx)), R(Y(pose.hy)), 2, f.body[3]);
    l.set(R(X(pose.hx)), R(Y(pose.hy)), SKIN[2]);
    // the claw's swing smear
    if (swing && st === 1)
      for (let t = 0; t <= 1; t += 0.06) {
        const ang = -2.2 + t * 2.2;
        const x = R(X(pose.hx + Math.cos(ang) * 11)),
          y = R(Y(pose.hy - Math.sin(ang) * 11));
        if (!l.has(x, y)) l.set(x, y, t > 0.6 ? BONE[3] : 0x7a8086);
      }
  });
}

/**
 * A staff's head at (x, y), the staff pointing along `ang`: a hand of three hooked bone talons splayed wide, or a crook
 * curling over `face` (1 forward, −1 back) with a bead of moonlight hung in its hook.
 */
function staffHead(l: Pix, kind: Weapon, x: number, y: number, ang: number, lit: boolean, face: number) {
  const R = Math.round;
  const ux = Math.cos(ang),
    uy = -Math.sin(ang);
  if (kind === 'claw') {
    // three talons side by side off a bound palm, each hooked toward `face`: a bear's raking paw on a stick, seven
    // across, the ink between them keeping them three (fanned talons read as a fork, thick ones as a club)
    const px = -uy * face,
      py = ux * face;
    const at = (u: number, v: number, c: number) => l.set(R(x + ux * u + px * v), R(y + uy * u + py * v), c);
    for (let v = -2; v <= 3; v++) at(0.6, v - 0.5, LEATHER[2]);
    // a dyed cloth binding the claw to its stave: his side, carried over the heads of a packed line
    for (let u = -2.2; u <= -0.4; u += 0.3) for (let v = -1.2; v <= 1.2; v += 0.3) at(u, v, TEAM[u > -0.8 ? 3 : 2]);
    for (const v0 of [-2.4, 0, 2.4]) {
      const curl = [0, 0.2, 0.6, 1.2, 2];
      for (let u = 1; u <= 5; u++) {
        at(u + 0.4, v0 + curl[u - 1], BONE[u >= 4 ? 3 : u >= 2 ? 2 : 1]);
        if (u === 1) at(u + 0.4, v0 - 1, BONE[1]);
      }
    }
  } else {
    // the crook: up past the hand, over, and down, a bead of moonlight hung inside the hook
    const px = -uy * face,
      py = ux * face;
    const pts: [number, number][] = [[0, 1], [0.6 * px + 1.4 * ux, 0.6 * py + 1.4 * uy], [1.6 * px + 2 * ux, 1.6 * py + 2 * uy], [2.6 * px + 1.4 * ux, 2.6 * py + 1.4 * uy], [3 * px + 0.4 * ux, 3 * py + 0.4 * uy], [2.8 * px - 0.6 * ux, 2.8 * py - 0.6 * uy]];
    for (const [i, [dx, dy]] of pts.entries()) if (i) l.set(R(x + dx), R(y + dy), PALEWOOD[i < 3 ? 4 : 3]);
    const bx = R(x + 1.6 * px - 0.2 * ux),
      by = R(y + 1.6 * py - 0.2 * uy);
    l.set(bx, by, lit ? MOON[4] : MOON[3]);
    l.set(bx, by + 1, MOON[2]);
    if (lit) {
      l.set(bx - 1, by, MOON[2]);
      l.set(bx + 1, by, MOON[2]);
    }
  }
}

/** The weapon head-on or from behind, on her right (the viewer's left head-on). */
function weaponFB(p: Pix, f: Folk, a: Ask, st: number, sh: number, X: Map1, Y: Map1, back: boolean) {
  const R = Math.round;
  const sd = back ? 1 : -1;
  const B = f.broad;
  const nudge = sd > 0 ? 1 : 0;
  part(p, (l) => {
    // the off arm, at the side
    const od = -sd;
    const ax = R(X(od * (B + 1)) - (od > 0 ? 2 : 0));
    bar(l, ax, R(Y(sh - 0.6)), ax, R(Y(sh - 3)), 2, f.body[od < 0 ? 3 : 2]);
    l.rect(ax, R(Y(sh - 3.4)), 2, 2, SILVER[od < 0 ? 2 : 1]);
    l.set(ax + (od < 0 ? 0 : 1), R(Y(sh - 5)), SKIN[2]);
  });
  if (f.weapon === 'bow') {
    // the bow held out at her side, its belly outward: a wide ( clear of the body, the string thin and uninked
    const gx = sd * (B + 5.2),
      gy = sh - 1.4;
    const len = 8.2,
      deep = 3;
    const draw = st === 0 ? 1 : st === 1 ? 2.2 : 0;
    const tipX = gx - sd * deep;
    part(
      p,
      (l) => {
        for (let y = R(gy - len) + 1; y < gy + len; y++) {
          const t = Math.abs((y - gy) / len);
          l.set(R(X(tipX - sd * (1 - t) * draw)) - nudge, R(Y(y)), PALEWOOD[2]);
        }
      },
      null,
    );
    part(p, (l) => {
      for (let t = -1; t <= 1; t += 0.02) {
        const at = Math.abs(t);
        const x = gx - sd * (t * t * deep - (at > 0.86 ? (at - 0.86) * 8 : 0)),
          y = gy + t * len;
        l.set(R(X(x)) - nudge, R(Y(y)), PALEWOOD[t > 0.1 ? 4 : t > -0.4 ? 3 : 2]);
      }
      // the arm out to the grip, a silver bracer at the wrist
      bar(l, R(X(sd * (B + 0.2))) - nudge, R(Y(sh - 0.2)), R(X(gx - sd * 0.8)) - nudge, R(Y(gy)), 1, f.body[3]);
      bar(l, R(X(sd * (B + 0.2))) - nudge, R(Y(sh - 1)), R(X(gx - sd * 0.8)) - nudge, R(Y(gy + 0.4)) + 1, 1, f.body[2]);
      l.set(R(X(gx - sd * 1.2)) - nudge, R(Y(gy)), SILVER[3]);
      if (st === 0 || st === 1) l.set(R(X(gx)) - nudge, R(Y(gy)) - 1, MOON[3]);
    });
    return;
  }
  part(p, (l) => {
    const crook = f.weapon === 'crook';
    // (the crook lifted high, then swept over and down with a burst of moonlight at its hook: held upright and only
    // raised a hand, a casting head-on hardly moved)
    const raise = st === 0 ? (crook ? 4.5 : 3) : st === 1 ? 1 : st === 2 ? -1 : 0;
    const hx = sd * (B + (f.weapon === 'claw' ? 2.2 : 1.8)),
      hy = sh - 3 + raise;
    const bx = R(X(hx)) - nudge;
    // (a champion's staff stands a size up with her, over her antlers)
    const up = f.weapon === 'claw' ? 7.8 - Math.max(0, raise - 1) : 10.6 * (f.tall ?? 1);
    // the claw leans out from the body, the crook stands upright
    const lean = f.weapon === 'claw' ? sd * 0.2 : st === 1 ? -sd * 0.35 : st === 2 ? -sd * 0.55 : 0;
    const tx = R(bx + lean * up),
      ty = R(Y(hy + up));
    l.line(R(bx - lean * 5), R(Y(hy - 5)), tx, ty, PALEWOOD[2]);
    // (the paw curls in over his head: curled outward it ran off the frame)
    staffHead(l, f.weapon, tx + 0.5, ty, Math.PI / 2 - lean, st === 1 || st === 2, f.weapon === 'claw' ? -sd : sd);
    if (crook && st === 1)
      for (let k = 0; k < 10; k++) {
        const ang = (k / 10) * Math.PI * 2;
        const x = R(tx + 0.5 + Math.cos(ang) * 3.4),
          y = R(ty + 1 + Math.sin(ang) * 3.4);
        if (!l.has(x, y)) l.set(x, y, k & 1 ? MOON[3] : MOON[4]);
      }
    bar(l, R(X(sd * (B + 0.2))) - nudge, R(Y(sh)), bx, R(Y(hy)), 1, f.body[3]);
  });
}

// Every Elm wears its side on the chest, a team tunic under the hood or mantle: with only a cloak's hem, an apron and
// a robe in it, a night battle showed grey figures with a sliver of colour at their feet, and they read as the dead,
// not the Elms (round 6)
// (round 9: as trim in the dye's middle steps, the cloaks their own stuff; the Talion's chest is her stole)
const SENTINEL: Folk = { hood: FELT, crest: 'peak', body: GLOAM, tunic: TEAM, cloak: DUSK, apron: true, weapon: 'bow', broad: 2.4, tines: true };
const CLAUSE: Folk = { hood: LEAF, crest: 'leaf', body: ELDER, tunic: TEAM, cloak: BEARSKIN, mantle: LEAF, apron: true, weapon: 'claw', broad: 4.4 };
const TALION: Folk = { hood: COWL, crest: 'feather', body: ROBE, cloak: FEATHER, mantle: FEATHER, robe: ROBE, flare: 2, weapon: 'crook', broad: 2.4 };

/**
 * The Green Warden: a keeper of the grove a size up, antlered, robed in living leaves under a team stole, bark-skinned,
 * a moonlit staff. (Robed in the night leaves' blue-grey, a teal side's stole sat on it: teamcheck ΔE 18.) Drawn to the top of
 * her frame: a size up by only 1.3, from behind she was a Druid of the Talion a head taller.
 */
const WARDEN_HOOD = [0x2a2622, 0x3e3830, 0x564e44, 0x6e6458, 0x887c6c];
const WARDEN: Folk = { hood: WARDEN_HOOD, crest: 'antlers', body: ELDER, cloak: WARDEN_HOOD, mantle: LEAF, robe: LEAF, weapon: 'crook', broad: 2.6, tall: 1.45 };

const folk = (f: Folk): Painter => ({ w: W, h: f.tall ? TALL_H : H, foot: f.tall ? TALL_FOOT : FOOT0, paint: (a) => paint(f, a), idle: 4 });
export const sentinel = folk(SENTINEL);
export const clause = folk(CLAUSE);
export const talion = folk(TALION);
export const warden = folk(WARDEN);
