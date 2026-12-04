/**
 * The Night Elms' three on foot (ART-BIBLE §3, docs/factions/thornwild.md), each its own outline at 1× (art round 12:
 * drawn alike, slim, tall and hooded, they were one dark column, the closest trio in the game):
 * - the Druid of the Clause, low and broad: a bearskin worn as a cloak over his shoulders, a leaf hood with the pelt's
 *   ash muzzle on it, the claw carried forward at his chest. Upright on two legs: the Bear of the Clause, what he
 *   becomes, is the four-legged animal;
 * - the Sentinel, the narrowest and tallest: a peaked hood with the side's band on it and a long bow taller than she is;
 * - the Druid of the Talion: a mantle of pale owl feathers over her shoulders, a robe belled to the ground under the
 *   side's stole, and a staff crowned with an antler crook over her head.
 * Each carries its light on a small edge of its own stuff (bone and ash, silver, owl feather), about a tenth of the
 * figure; the cloaks stay dusk wool, bearskin and feathers (a light cloak made a packed army one mass: round 9).
 *
 * Turned, not squeezed: each body part is a solid in rig units (L toward the figure's left, F forward, y up from the
 * ground) seen from five headings, so a three-quarter view carries the body's whole mass. Weapons are placed by hand
 * per heading, as a painter would: held forward, a weapon seen three-quarters would cross the body.
 */
import { Pix } from '../Pix';
import type { Ramp } from '../palette';
import { ASH, LEATHER, LIMB, MOON, SKIN, SPRIG, TEAM, ball, bar, crescent, fray, sprig, tone } from './kit';
import { BOB, STRIDE, part, type Ask, type Painter } from './rig';

// (two rows over the others' 28, the Sentinel's bow and peak, and four columns, the claw's blow and the crook's cast:
// a sheet of 15 × 34 by 8 × 32 stays within the 512 × 256 it was)
const W = 32,
  H = 30,
  FOOT = 27,
  OX = W / 2;
const R = Math.round;

/** A grey wood for bows and staves, a step under bone. */
const PALEWOOD = [0x30281f, 0x4e4335, 0x6b5c48, 0x8a7860, 0xa49177];
/** Breeches and soft boots, a mid grey. */
const BREECH = [0x392d26, 0x58493e, 0x726156, 0x8c7b6e];
/** Silver: the Sentinel's bow limbs, crest and bracer; moonlight on metal, cold, and not the magic's lavender. */
const SILVER = [0x474a4c, 0x676a6c, 0x868a8d, 0xacb0b3, 0xced2d4];
/** The Sentinel's sleeves: bark leather (a dusk grey-violet was the Rimeswarm's; a cold one sat on a teal side's dye after dark). */
const GLOAM = [0x493a30, 0x67564a, 0x7f6d61, 0x998679, 0xb09d8f];
/** The Clause's leaf hood: the warm leaf (an olive read as verdigris; a cooler green sat on a teal side's dye after dark). */
const LEAF = SPRIG;
/** Old bone: the Clause's talons and the Talion's antler, the tips the palest step. */
const BONE = [0x4c4234, 0x716450, 0x9a8a6e, 0xc0ae90, 0xdccab0];
/** The Talion's cowl, a step under the mantle so the pale feathers are her light (darker, it was a graphite head). */
const COWL = [0x3c3430, 0x5a4d43, 0x716052, 0x8a7663, 0xa38d77];
/** Owl feathers: the Talion's mantle, barred, pale at the lit edge. */
const OWL = [0x3e3229, 0x625241, 0x8a765e, 0xb19c7f, 0xd2c0a0];
/** The Sentinel's hood and capelet: a pale warm felt. */
const FELT = [0x5e4f40, 0x786652, 0x927e66, 0xab967a, 0xc4ae90];
/** The Sentinel's cloak: a pale ash wool, warm (a cold one sat on a teal side's dye after dark; a dusk plum, on the Rimeswarm). */
const DUSK = [0x5e5142, 0x756553, 0x8a7965, 0x9e8c76, 0xb3a088];
/** The Clause's bearskin: dark brown fur, striped (ART-BIBLE: fur is striped). */
const BEARSKIN = [0x3e3126, 0x5e4a38, 0x7a624a, 0x957b5e, 0xb09473];
/** The Talion's cloak behind her: dusk-brown feather, lifted from kit FEATHER (the owl's dark) so her back isn't graphite. */
const PLUMAGE = [0x2c2420, 0x4e4238, 0x685a4d, 0x857463, 0xa1907d];

/** A heading: `i` 0 facing the camera (S), 1 SE, 2 E (profile), 3 NE, 4 away (N); `c`, `s` its turn's cosine and sine. */
interface View {
  i: number;
  c: number;
  s: number;
  back: boolean;
}
const VIEWS: View[] = [0, 1, 2, 3, 4].map((i) => ({ i, c: Math.cos((i * Math.PI) / 4), s: Math.sin((i * Math.PI) / 4), back: i > 2 }));
const viewOf = (a: Ask) => VIEWS[a.view === 'down' ? 0 : a.view === 'up' ? 4 : a.turn > 0 ? 1 : a.turn < 0 ? 3 : 2];

/** A rig point's screen x (L to the figure's left, F forward). */
const sx = (v: View, L: number, F: number) => OX + L * v.c + F * v.s;
/** A height's screen y. */
const Y = (y: number) => FOOT - y;

/** A ring of a solid at one height: centre (L, F), radii across (rl) and front to back (rf). */
type Ring = [number, number, number, number];

/**
 * A solid of rings from y0 up to y1 (`ring(t)`, t 0 at the foot … 1 at the top), lit round its own form from the upper
 * left. `u0`…`u1` keeps part of each ring (u 0 the front, π/2 the figure's left, π the back): a cloak is the back half.
 * `seen` keeps only the part facing the camera (a stole on a chest, a strip down a back); `paint` recolours by light.
 */
function solid(l: Pix, v: View, y0: number, y1: number, ring: (t: number) => Ring, r: Ramp, o: { u0?: number; u1?: number; seen?: boolean; bias?: number; fall?: number; paint?: (x: number, y: number, val: number, t: number) => number | null } = {}) {
  const u0 = o.u0 ?? -Math.PI,
    u1 = o.u1 ?? Math.PI;
  for (let yy = Math.floor(Y(y1)); yy < Math.ceil(Y(y0)); yy++) {
    const y = FOOT - yy - 0.5;
    if (y < y0 - 0.01 || y > y1 + 0.01) continue;
    const t = (y - y0) / Math.max(0.01, y1 - y0);
    const [L, F, rl, rf] = ring(t);
    const cx = sx(v, L, F),
      hw = Math.hypot(rl * v.c, rf * v.s);
    let lo = Infinity,
      hi = -Infinity;
    for (let k = 0; k <= 32; k++) {
      const u = u0 + ((u1 - u0) * k) / 32,
        su = Math.sin(u),
        cu = Math.cos(u);
      // (the ring's outward normal toward the camera: front-facing)
      if (o.seen && -(su / rl) * v.s + (cu / rf) * v.c <= 0.02) continue;
      const x = sx(v, L + rl * su, F + rf * cu);
      lo = Math.min(lo, x);
      hi = Math.max(hi, x);
    }
    if (lo > hi) continue;
    for (let x = Math.ceil(lo - 0.8); x + 0.5 <= hi + 0.3; x++) {
      const nx = Math.max(-1, Math.min(1, (x + 0.5 - cx) / (hw + 0.5))),
        nz = Math.sqrt(1 - nx * nx);
      const val = 0.22 + 0.78 * Math.max(0, -0.55 * nx + 0.62 * 0.3 + 0.56 * nz) + (o.bias ?? 0) - (o.fall ?? 0) * (1 - t);
      const c = o.paint ? o.paint(x, yy, val, t) : tone(r, val, x, yy);
      if (c !== null) l.set(x, yy, c);
    }
  }
}

/** Team dye: the ramp's two middle steps (lit as a cloak, it was the palest thing on a figure). */
const dye = (x: number, y: number) => tone(TEAM, 0.42, x, y);

/** The cloak's lowest `rows` rows of `l` dyed: a hem, not the cloth, carries the side. */
function hem(l: Pix, rows: number) {
  let y1 = -1;
  for (let y = l.h - 1; y >= 0 && y1 < 0; y--) for (let x = 0; x < l.w; x++) if (l.has(x, y)) y1 = y;
  for (let y = y1 - rows + 1; y <= y1; y++) for (let x = 0; x < l.w; x++) if (l.has(x, y)) l.set(x, y, TEAM[y === y1 - rows + 1 ? 3 : 2]);
}

/** A bearskin's stripes: dark bands across the fur every third row. */
function stripes(l: Pix) {
  for (let y = 0; y < l.h; y += 3)
    for (let x = 0; x < l.w; x++) if (l.has(x, y) && l.has(x, y - 1) && l.has(x, y + 1) && (x + y) % 5 !== 0) l.set(x, y, BEARSKIN[1]);
}

/** How a frame stands: the walk's stride and bob, the idle's breath and stir, the attack's step. */
function stance(a: Ask) {
  const walking = a.act === 'walk';
  const idle = a.act === 'idle' ? a.i : -1;
  return {
    walking,
    // standing, the feet are planted apart (feet together read as a post in a crowd)
    stride: walking ? STRIDE[a.i] : 0.5,
    stir: idle === 1 || idle === 2 ? 1 : 0,
    bob: walking ? BOB[a.i] * 0.6 : a.act === 'attack' && a.i === 1 ? 0.6 : idle >= 2 ? 0.7 : 0,
    st: a.act === 'attack' ? a.i : -1,
  };
}

/** Two legs from the hips (gap apart) to the feet, the far one first and a step darker; the walk swings them. */
function legs(p: Pix, v: View, a: Ask, hip: number, gap: number) {
  const { walking, stride } = stance(a);
  const ls = [-1, 1].sort((x, y) => -x * v.s - -y * v.s || x - y);
  part(p, (l) => {
    for (const sd of ls) {
      // the figure's right foot (sd −1) forward on stride 1
      const fwd = -sd * stride * 2.2;
      const lift = walking && ((a.i === 1 && sd < 0) || (a.i === 3 && sd > 0)) ? 1 : 0;
      const near = -sd * v.s >= 0;
      const hx = sx(v, sd * gap, 0),
        fx = sx(v, sd * (gap + 0.2), fwd);
      const c = BREECH[near ? 2 : 1];
      bar(l, R(hx - 1), R(Y(hip)), R(fx - 1), R(Y(lift)) - 1, 2, c);
      l.rect(R(fx - 1), R(Y(lift)) - 2, 2, 2, BREECH[near ? 1 : 0]);
      // the toe forward
      if (v.s > 0.5) l.set(R(fx + 1), R(Y(lift)) - 1, BREECH[near ? 1 : 0]);
    }
  });
}

/** The face in a hood's mouth at (hx, hy), turned with the head; none from behind. */
function face(l: Pix, v: View, hx: number, hy: number, r: number, shade = true) {
  if (v.back) return;
  const fx = R(hx - 0.5 + r * v.s * 0.62),
    fy = R(Y(hy - 0.4));
  if (v.i === 2) {
    l.rect(fx, fy, 2, 2, SKIN[2]);
    l.set(fx + 1, fy, SKIN[3]);
    if (shade) l.line(fx, fy - 1, fx + 1, fy - 1, 0x16121a);
    return;
  }
  const w = v.i === 0 ? 3 : 2;
  l.rect(fx - 1, fy, w, 2, SKIN[1]);
  l.set(fx, fy + 1, SKIN[2]);
  if (shade) l.line(fx - 1, fy - 1, fx - 2 + w, fy - 1, 0x16121a);
  // moonlit eyes under the hood's shadow
  l.set(fx - 1, fy, MOON[2]);
  if (w === 3) l.set(fx + 1, fy, MOON[2]);
}

/** A two-pixel arm from (x0, y0) to (x1, y1) in screen pixels, the hand at its end. */
function arm(l: Pix, x0: number, y0: number, x1: number, y1: number, c: number, hand = true) {
  bar(l, R(x0 - 0.5), R(y0), R(x1 - 0.5), R(y1), 2, c);
  if (hand) l.set(R(x1 - 0.5), R(y1), SKIN[2]);
}

/** Where a weapon hand is in screen pixels, from the figure's centre (x) and up from the ground (y), per heading S…N. */
type Hands = [number, number][];

// ---------------------------------------------------------------------------------------------------------------
// The Druid of the Clause

const CL = { hip: 8.2, sh: 13.6, B: 4.8, D: 2.8, gap: 2 };
/** Where his claw hand rests, per heading: out at his right side head-on, carried forward across him turned. */
// (head-on, out past the bearskin's edge: at his side the claw sat inside his outline and in flat black he was a boulder)
const CLAW_HAND: Hands = [[-7.4, 11.4], [4.4, 11.2], [4, 11], [4.6, 11.2], [7.4, 11.4]];

function clause(a: Ask): Pix {
  const p = new Pix(W, H);
  const v = viewOf(a);
  const { stir, bob, st } = stance(a);
  // on the blow he steps into it: the whole body a pixel forward and down (the windup then is the lesser change)
  const lunge = st === 1 ? 1 : 0;
  const hip = CL.hip - bob - lunge * 0.4,
    sh = CL.sh - bob - lunge * 0.6;
  // (his head over his shoulders, only the snout forward: hung a pixel further out, turned he hunched like the Bear
  // beside him)
  const hf = 0.4 + lunge * 0.8;
  const { B, D } = CL;
  const shift = lunge * (v.i === 0 ? -1 : 1);
  const S = (L: number, F: number) => sx(v, L, F) + shift;
  // the bearskin from behind his shoulders to his calves, wide and lit along its top: behind him, or his back
  const cloak = () =>
    part(p, (l) => {
      const c = new Pix(W, H);
      // (hung straight from the shoulders, broadest at the top: belled, he was the Talion's A from behind)
      // (its hem at the calf: to the ankle, it hid his stride and the walk paced by his height, not his feet)
      solid(c, v, 4.2, sh + 1.4, (t) => [0, -0.4, B + 0.9 + t * 0.7 + stir * (1 - t) * 0.6, D + 1.2 + t * 0.4], BEARSKIN, { u0: Math.PI / 2 - 0.25, u1: (3 * Math.PI) / 2 + 0.25, bias: 0.05, fall: 0.15 });
      stripes(c);
      hem(c, 2);
      // fur at its edges: tufts off the flanks, a ragged fringe at the hem
      fray(c, { every: 3, seed: 1, sides: 'lrb' });
      l.blit(c, shift, 0);
      if (v.back) solid(l, v, hip - 1, sh + 1, () => [0, -0.4, 1.9, D + 1.9], TEAM, { u0: Math.PI - 1.1, u1: Math.PI + 1.1, seen: true, paint: (x, y) => dye(x - shift, y) });
    });
  if (!v.back) cloak();
  legs(p, v, a, hip + 0.4, CL.gap);
  part(p, (l) => {
    const b = new Pix(W, H);
    // a barrel of a body, broad at the shoulder
    solid(b, v, hip - 0.4, sh, (t) => [0, t * 0.6, B - 1.3 + t * 1.1, D - 0.6 + t * 0.6], LIMB, { bias: 0.04 });
    // the side's apron from the belt to the knee (no chest panel: that is the Empire's, DISTINCTNESS rule 3)
    solid(b, v, hip - 3.6, hip + 0.6, (t) => [0, 0.4 + (1 - t) * 0.6, 2.4, D - 0.2], TEAM, { u0: -0.75, u1: 0.75, seen: true, paint: dye });
    // the bearskin over his shoulders, a fur yoke wider than he is
    const y = new Pix(W, H);
    solid(y, v, sh - 1.8, sh + 1.4, (t) => [0, -0.2, B + 1.7 - t * 1.8, D + 1.1 - t * 0.7], BEARSKIN, { bias: 0.12 });
    // (shaggy at the shoulder: a smooth yoke squared him into a block)
    fray(y, { every: 2, seed: 3, sides: 'lrt', long: 0.5 });
    b.blit(y, 0, 0);
    l.blit(b, shift, 0);
  });
  if (v.back) cloak();
  // his far arm, hanging at his left side
  if (v.i !== 2)
    part(p, (l) => {
      const ax = S(B + 0.6, 0.6);
      arm(l, ax, Y(sh - 0.6), ax + (v.c >= 0 ? 0.6 : -0.6), Y(sh - 4.2), LIMB[v.back ? 3 : 2]);
    });
  // the bear's head for a hood, low on his shoulders and hung forward: its ears, a wreath of leaf at its brow, its ash
  // muzzle over his face
  part(p, (l) => {
    const hx = S(0, hf),
      hy = sh + 3;
    ball(l, hx - 0.5, Y(hy), 3.4, 3.1, BEARSKIN, 0.02);
    for (const sd of [-1, 1]) {
      const ex = R(S(sd * 2.3, hf - 0.6) - 0.5);
      if (v.i === 2 && sd > 0) continue;
      l.rect(ex - (sd < 0 ? 1 : 0), R(Y(hy + 3.1)), 2, 1, BEARSKIN[1]);
      l.set(ex - (sd < 0 ? 1 : 0) + (sd < 0 ? 0 : 1), R(Y(hy + 3.1)) - 1, BEARSKIN[3]);
    }
    // leaf sprigs off the brow beside the ears: the wood's, not only the bear's (between them sits the crescent)
    for (const [dl, dy, dx] of [[-1.4, 2.6, -1], [1.4, 2.6, 1]] as const) sprig(l, R(S(dl, hf) - 0.5), R(Y(hy + dy)), v.i === 2 ? -1 : dx, -1, 2, LEAF);
    fray(l, { every: 2, seed: 5, sides: 'lr' });
    if (!v.back) {
      // the muzzle: pale ash, a step under the crescent, a dark nose at its tip
      const mx = R(S(0, hf + 3.1) - 0.5),
        my = R(Y(hy + 0.9));
      if (v.i === 0) {
        l.rect(mx - 1, my + 1, 3, 1, ASH[3]);
        l.set(mx, my + 1, 0x1c1818);
      }
      // the people's crescent on the hood's brow, between the ears (a row in from its top: on the top edge the horns
      // were two points over his head, and the crest's lift paled them toward white)
      const bx = R(hx - 0.5 + 2.2 * v.s);
      // (turned, a row higher and back over the snout, which juts out at the brow's height)
      crescent(l, bx - [2, 3, 4][v.i], my - (v.i === 0 ? 1 : 2), v.i === 2 ? 3 : 4);
      face(l, v, hx - (v.i === 2 ? 0.6 : 0), hy - 1, 2.6, false);
    }
  });
  clawArm(p, v, st, sh, S);
  // turned, the snout juts past the hood, over the raised claw (behind it, his one pale mark was lost by the stave)
  if (v.i === 1 || v.i === 2)
    part(p, (l) => {
      const mx = R(S(0, hf + 3.1) - 0.5),
        my = R(Y(sh + 3.7));
      l.rect(mx - 1, my, 4, 1, ASH[3]);
      l.rect(mx - 1, my + 1, 4, 1, ASH[2]);
      l.set(mx + 2, my + 1, 0x1c1818);
    }, null);
  return p;
}

/** The claw-staff in his right hand, and the arm to it: carried forward, raised back, swung through, followed down. */
function clawArm(p: Pix, v: View, st: number, sh: number, S: (L: number, F: number) => number) {
  const out = v.i === 0 ? -1 : 1;
  const [hx0, hy0] = CLAW_HAND[v.i];
  // (in the outward frame: ang 0 straight out, π/2 straight up)
  const pose = st === 0 ? { dx: -1.4, dy: 2.2, ang: 1.75 } : st === 1 ? { dx: 0.8, dy: 0.4, ang: -0.1 } : st === 2 ? { dx: 0.8, dy: -1, ang: -0.6 } : { dx: 0, dy: 0, ang: 0.85 };
  const hx = OX + hx0 + pose.dx * out,
    hy = hy0 - (CL.sh - sh) + pose.dy;
  // (head-on and from behind, forward is toward the camera or away: the reach out to the side foreshortened)
  const fore = v.i === 0 || v.i === 4 ? 0.8 : 1;
  const ux = Math.cos(pose.ang) * out * fore,
    uy = Math.sin(pose.ang);
  const up = 5,
    butt = 2.6;
  const tx = hx + ux * up,
    ty = hy + uy * up;
  part(p, (l) => {
    // the arm from his right shoulder (near, turned toward the camera; far turned away)
    const shx = S(-CL.B + 0.4, 0.4);
    if (v.i === 1 || v.i === 2) arm(l, shx, Y(sh - 0.4), hx, Y(hy), LIMB[3], false);
    l.line(R(hx - ux * butt), R(Y(hy - uy * butt)), R(tx), R(Y(ty)), PALEWOOD[2]);
    talons(l, tx, Y(ty), ux, -uy, out);
    if (v.i !== 1 && v.i !== 2) arm(l, shx, Y(sh - 0.4), hx, Y(hy), LIMB[3], false);
    l.set(R(hx - 0.5), R(Y(hy)), SKIN[2]);
    // the swing's smear, pale bone at its leading edge
    if (st === 1)
      for (let k = 0; k <= 16; k++) {
        const ang = 1.75 - (k / 16) * 2.1,
          rr = 7;
        const x = R(hx - 1.4 * out + Math.cos(ang) * rr * out * fore),
          y = R(Y(hy + Math.sin(ang) * rr));
        if (!l.has(x, y)) l.set(x, y, k > 10 ? BONE[3] : 0x6a7076);
      }
  });
}

/**
 * Three hooked bone talons side by side off a bound palm at (x, y), pointing along (ux, uy) in screen pixels and
 * hooked toward `out`: a bear's raking paw on a stick, the ink between them keeping them three. The side's cloth
 * binds it to the stave.
 */
function talons(l: Pix, x: number, y: number, ux: number, uy: number, out: number) {
  // across the paw: perpendicular to the staff, hooked downward-forward
  let px = -uy,
    py = ux;
  if (py < 0 === out > 0) (px = -px), (py = -py);
  const at = (u: number, w: number, c: number) => l.set(R(x + ux * u + px * w - 0.5), R(y + uy * u + py * w), c);
  for (let u = -2.2; u <= -0.4; u += 0.3) for (let w = -1.2; w <= 1.2; w += 0.3) at(u, w, TEAM[u > -0.8 ? 3 : 2]);
  for (let w = -2; w <= 2; w++) at(0.4, w, LEATHER[2]);
  for (const w0 of [-2.2, 0, 2.2]) {
    const curl = [0, 0.2, 0.5, 1, 1.7];
    for (let u = 1; u <= 5; u++) at(u + 0.2, w0 + curl[u - 1], BONE[u >= 2 ? 4 : 3]);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The Sentinel

const SE = { hip: 9, sh: 14.6, B: 1.8, D: 1.9, gap: 1.1 };
/** Her bow's grip, per heading: held out at arm's length at her left side head-on, forward turned, clear of her body so its crescent shows. */
// (two pixels further out than her arm's natural reach: nearer, each part's ink closed the gap and in flat black the
// crescent was one oval with her)
const BOW_GRIP: Hands = [[10.6, 13.2], [10.6, 13.4], [11, 13.2], [10, 13.4], [-10.6, 13.2]];

function sentinel(a: Ask): Pix {
  const p = new Pix(W, H);
  const v = viewOf(a);
  const { stir, bob, st } = stance(a);
  const hip = SE.hip - bob,
    sh = SE.sh - bob;
  const { B, D } = SE;
  const S = (L: number, F: number) => sx(v, L, F);
  const cloak = () =>
    part(p, (l) => {
      const c = new Pix(W, H);
      // (hung straight and close: flared, it made her as broad at the ground as the robed Talion)
      solid(c, v, 2.4, sh + 0.6, (t) => [0, -0.3, B + 0.8 + stir * (1 - t) * 0.5 - t * 0.2, D + 1 - t * 0.3], DUSK, { u0: Math.PI / 2 - 0.2, u1: (3 * Math.PI) / 2 + 0.2, fall: 0.12 });
      // (four rows deep: fewer, on her slim figure, left her side under a tenth of her)
      hem(c, 4);
      // leaf-cut at its edges, its hem in points (a straight hang was the Council's block from behind)
      fray(c, { every: 3, seed: 2, sides: 'lrb' });
      l.blit(c, 0, 0);
      if (v.back) solid(l, v, hip - 2, sh + 0.4, () => [0, -0.3, 1.8, D + 1.5], TEAM, { u0: Math.PI - 1.1, u1: Math.PI + 1.1, seen: true, paint: dye });
    });
  const quiver = () =>
    part(p, (l) => {
      const q0x = S(1, -D - 0.8),
        q1x = S(-1, -D - 0.8);
      bar(l, R(q0x - 0.5), R(Y(hip + 1)), R(q1x - 0.5), R(Y(sh + 1.4)), 2, LEATHER[2]);
      l.set(R(q1x - 0.5), R(Y(sh + 2.4)), PALEWOOD[3]);
      l.set(R(q1x + 0.5), R(Y(sh + 2)), PALEWOOD[2]);
    });
  if (v.back && v.i === 3) bow(p, v, a, st, sh);
  if (!v.back) {
    cloak();
    quiver();
  }
  legs(p, v, a, hip, SE.gap);
  part(p, (l) => {
    // slim: a team tunic on a narrow body, an apron from the belt
    solid(l, v, hip - 0.4, sh, (t) => [0, 0, B - 0.4 + t * 0.4, D - 0.2 + t * 0.2], GLOAM, { bias: 0.04 });
    solid(l, v, hip - 0.4, sh - 0.2, (t) => [0, 0, B - 0.4 + t * 0.4, D - 0.2 + t * 0.2], TEAM, { u0: -2.4, u1: 2.4, seen: true, paint: dye });
    solid(l, v, hip - 5, hip + 0.6, (t) => [0, 0.4 + (1 - t) * 0.6, 2.2, D + 0.2], TEAM, { u0: -1.1, u1: 1.1, seen: true, paint: dye });
    const belt = R(Y(hip + 0.6));
    for (let x = 0; x < W; x++) if (l.has(x, belt) && l.has(x, belt - 1)) l.set(x, belt, LEATHER[0]);
  });
  if (v.back) {
    cloak();
    quiver();
  }
  // the felt capelet over her shoulders, a silver clasp at the throat
  part(p, (l) => {
    solid(l, v, sh - 1.4, sh + 0.9, (t) => [0, 0, B + 1 - t * 0.6, D + 0.9 - t * 0.5], FELT, { bias: 0.06 });
    // a capelet of leaves, its points hanging off her shoulders
    fray(l, { every: 2, seed: 1, sides: 'lrb' });
    if (!v.back) l.set(R(S(0, D + 0.6) - 0.5), R(Y(sh)), SILVER[3]);
  });
  // the peaked hood, banded with her side, crested silver: her head is a point, not a ball, at any distance
  part(p, (l) => {
    const hx = S(0, 0.2),
      hy = sh + 3;
    const top = R(Y(hy + 2.6));
    const bk = v.i === 0 || v.i === 4 ? 0 : -1;
    const bx = R(hx - 0.5 + bk * 0.7);
    // (the peak in felt, not silver: two silvers on so small a head muddled the crescent, and its tip was whiter)
    l.rect(bx - 1, top, 3, 1, FELT[3]);
    l.rect(bx - 1 + (bk < 0 ? 0 : 0), top - 1, 2, 1, FELT[4]);
    l.set(bx + bk, top - 2, FELT[3]);
    l.set(bx + bk * 2, top - 3, FELT[4]);
    if (bk) l.set(bx + bk * 2 + 1, top - 2, FELT[2]);
    ball(l, hx - 0.5, Y(hy), 2.9, 2.8, FELT, 0.08);
    for (const y of [R(Y(hy)) - 2, R(Y(hy)) - 1]) for (let x = R(hx - 4); x <= R(hx + 4); x++) if (l.has(x, y)) l.set(x, y, TEAM[y === R(Y(hy)) - 2 ? 3 : 2]);
    face(l, v, hx, hy, 2.6);
    // a leaf hood: sprigs swept back off its crown (antlers are the Warden's alone)
    if (v.i === 2) {
      sprig(l, R(hx - 2.5), R(Y(hy + 1.6)), -1, -1, 3);
      sprig(l, R(hx - 3.2), R(Y(hy + 0.4)), -1, 0, 2);
    } else for (const sd of [-1, 1]) sprig(l, R(S(sd * 2.4, 0) - 0.5), R(Y(hy + 1.8)), sd * (v.back ? -1 : 1) * (v.c < 0 ? -1 : 1), -1, 2);
    // the people's crescent on the brow, over the band (three wide: four ran out of her small hood). Turned, a row
    // lower at the temple: there the band's top row is her outline, and on an edge the rim light whitened it.
    if (!v.back) crescent(l, R(hx - 0.5) - [1, 2, 2][v.i], R(Y(hy)) - [2, 1, 1][v.i], 3);
  });
  if (!(v.back && v.i === 3)) bow(p, v, a, st, sh);
  return p;
}

/**
 * Her long bow, taller than she is, held out at arm's length: a deep D (belly out, tips flicked), its limbs silvered
 * toward the tips, the string thin and uninked so the ground shows through. Drawn on the attack, an arrow moonlit at
 * its head; the drawing hand at the string, then back past her cheek.
 */
function bow(p: Pix, v: View, a: Ask, st: number, sh: number) {
  const walking = a.act === 'walk';
  const out = v.i === 4 ? -1 : 1;
  const [g0, gy0] = BOW_GRIP[v.i];
  const gx = OX + g0 + (st >= 0 ? 0.6 * out : 0),
    gy = gy0 - (SE.sh - sh) + (st >= 0 ? 0 : walking ? BOB[a.i] * 0.4 : 0);
  // a crescent: an arc of a circle through 100°, its tips well back of the grip (a shallow D beside her was the
  // Empire's straight stave at 1×)
  const TH = 0.9,
    rad = 8.6 / Math.sin(TH),
    len = 8.6,
    deep = rad * (1 - Math.cos(TH)) * (v.i === 0 || v.i === 4 ? 0.75 : 1);
  const draw = st === 0 ? 1.6 : st === 1 ? (v.i === 0 || v.i === 4 ? 2.4 : 4.6) : 0;
  const tipX = gx - out * deep;
  const sxAt = tipX - out * draw;
  const stringAt = (y: number) => {
    const t = (y - gy) / len;
    return tipX + (Math.abs(t) < 1 ? (1 - Math.abs(t)) * (sxAt - tipX) : 0);
  };
  part(
    p,
    (l) => {
      for (let y = R(gy - len) + 1; y < gy + len; y++) l.set(R(stringAt(y) - 0.5), R(Y(y)), PALEWOOD[2]);
    },
    null,
  );
  part(p, (l) => {
    for (let t = -1; t <= 1; t += 0.02) {
      const at = Math.abs(t);
      const x = gx - out * deep * ((1 - Math.cos(t * TH)) / (1 - Math.cos(TH))),
        y = gy + (len * Math.sin(t * TH)) / Math.sin(TH);
      // silver toward the tips, the upper limb lit
      const c = t > 0.3 ? SILVER[t > 0.7 ? 4 : 3] : t < -0.4 ? SILVER[t < -0.75 ? 2 : 3] : PALEWOOD[t > 0.1 ? 4 : t > -0.4 ? 3 : 2];
      l.set(R(x - 0.5), R(Y(y)), c);
      // thick at the grip and thinning to the horns: a moon's crescent, not a stick bent
      if (at < 0.55) l.set(R(x - 0.5) - out, R(Y(y)), PALEWOOD[at < 0.3 ? 2 : 3]);
    }
    l.set(R(gx - 0.5) - out, R(Y(gy)), LEATHER[3]);
  });
  part(p, (l) => {
    // the bow arm out from her left shoulder, a silver bracer at the wrist
    const shx = sx(v, SE.B, 0.2);
    arm(l, shx, Y(sh - 0.2), gx - out * 1.2, Y(gy), GLOAM[3], false);
    l.set(R(gx - out * 1.6 - 0.5), R(Y(gy)), SILVER[3]);
    if (st === 0 || st === 1) {
      if (v.i === 0 || v.i === 4) l.set(R(gx - 0.5), R(Y(gy)) - 1, MOON[3]);
      else {
        l.line(R(sxAt - 0.5), R(Y(gy)), R(gx + 2.4 * out - 0.5), R(Y(gy)), PALEWOOD[3]);
        l.set(R(gx + 2.4 * out - 0.5), R(Y(gy)), MOON[3]);
      }
    }
    // the drawing hand from her right shoulder: at the string, back past the cheek, or hanging
    const rs = sx(v, -SE.B, 0.2);
    const hand = st === 0 || st === 1 ? [sxAt, gy] : st === 2 ? [OX + (v.i === 0 || v.i === 4 ? 0 : -0.6), sh + 1.6] : [rs + (v.i === 0 ? -0.8 : v.i === 4 ? 0.8 : walking ? STRIDE[a.i] * -0.8 : 0.6), sh - 4.4];
    arm(l, rs, Y(sh - 0.2), hand[0], Y(hand[1]), GLOAM[2]);
  });
}

// ---------------------------------------------------------------------------------------------------------------
// The Druid of the Talion

// (the tallest of the line on foot, as the caster rule asks: her cowl over the Sentinel's hood, her staff over both)
const TA = { hip: 8.6, sh: 15, B: 2.1, D: 1.6, flare: 2.6 };
/** Her staff hand, per heading: raised at her left side head-on (in her right, from behind she was the Clause with his
 * claw raised), before her turned. */
// (out and up from her cowl: at her shoulder the crook stood beside her ear tufts, and in flat black it was one more tuft)
const STAFF_HAND: Hands = [[7.4, 14], [6.6, 14.2], [6.4, 14], [6.4, 14.2], [-7.4, 14]];

/** Owl feathers, barred: a dark bar every third row, stepped across like a wing's coverts. */
const barred = (bar = 0.26) => (x: number, y: number, val: number) => tone(OWL, val - ((y + ((x >> 1) & 1)) % 3 === 0 ? bar : 0), x, y);

function talion(a: Ask): Pix {
  const p = new Pix(W, H);
  const v = viewOf(a);
  const { walking, stride, stir, bob, st } = stance(a);
  const hip = TA.hip - bob,
    sh = TA.sh - bob;
  const { B, D, flare } = TA;
  const S = (L: number, F: number) => sx(v, L, F);
  const sw = walking ? stride : 0;
  // the cast spreads her cloak like wings (the casting tell)
  const wings = st === 1 || st === 2 ? 2.2 : st === 0 ? 0.8 : 0;
  // the feathered cloak behind her: dusk-brown, belled like the robe, its edges in feather points
  const cloak = () =>
    part(p, (l) => {
      const c = new Pix(W, H);
      solid(c, v, 1.2 + wings * 0.6, sh + 0.4, (t) => [0, -0.4, B + 2.4 + wings * (0.4 + t) + flare * (1 - t) * 0.6 + stir * (1 - t) * 0.6 - t * 2, D + 2 - t * 0.8], PLUMAGE, { u0: Math.PI / 2 - 0.2, u1: (3 * Math.PI) / 2 + 0.2, fall: 0.15 });
      hem(c, 2);
      fray(c, { every: 2, seed: 4, sides: 'lrb' });
      l.blit(c, 0, 0);
      if (v.back) solid(l, v, hip - 2, sh, () => [0, -0.4, 1.7, D + 2.1], TEAM, { u0: Math.PI - 1.1, u1: Math.PI + 1.1, seen: true, paint: dye });
    });
  if (v.i === 2 || v.i === 3) staff(p, v, st, sh, true);
  if (!v.back) cloak();
  legs(p, v, a, 3, 1.2);
  part(p, (l) => {
    // the owl mantle to the ground over her robe, the stirring hem in step: barred feathers, no legs showing
    const r = new Pix(W, H);
    // (round, a bell: belled only across, she stood a post in profile beside the Sentinel)
    solid(r, v, 0.6, hip + 1, (t) => [0, sw * (1 - t), B + 0.2 + (1 - t) * (2 + flare) + stir * (1 - t) * 0.4, D + 0.3 + (1 - t) * (2 + flare) * 0.9], OWL, { bias: 0.02, fall: 0.1, paint: barred() });
    // (her side in a deep hem round the bell, not a stole down her front: a team strip on her chest read as the
    // Empire's panel, "helmed figure, team square chest", DISTINCTNESS rule 3)
    hem(r, 3);
    // feather points off the hem and down the flanks (a smooth bell was a limestone block's outline)
    fray(r, { every: 2, seed: 6, sides: 'lrb', long: 0.4 });
    l.blit(r, 0, 0);
    solid(l, v, hip, sh, (t) => [0, 0, B - 0.2 + t * 0.2, D - 0.2 + t * 0.2], OWL, { bias: 0.02, paint: barred(0.12) });
  });
  if (v.back) cloak();
  // the mantle of owl feathers over her shoulders: barred, its points ragged at the hem, pale where the light falls
  part(p, (l) => {
    solid(l, v, sh - 3, sh + 1.1, (t) => [0, 0, B + 2.2 + wings * 0.5 - t * 1.4, D + 1.8 - t * 1], OWL, {
      bias: 0.12,
      paint: (x, y, val, t) => {
        // the hem in points: every other pixel of its last row
        if (t < 0.12 && (x & 1)) return null;
        return tone(OWL, val + t * 0.18 - (y % 2 ? 0.16 : 0), x, y);
      },
    });
    fray(l, { every: 2, seed: 2, sides: 'lr' });
  });
  // the feathered cowl, dark round her face, its two ear tufts up like an owl's
  part(p, (l) => {
    const hx = S(0, 0.3),
      hy = sh + 2.8;
    ball(l, hx - 0.5, Y(hy), 2.9, 2.8, COWL, 0.06);
    const tufts = v.i === 2 ? [-1] : [-1, 1];
    for (const sd of tufts) {
      const x = R(v.i === 2 ? hx - 2 : S(sd * 1.9, 0) - 0.5),
        y = R(Y(hy + 2.4));
      l.set(x, y, OWL[2]);
      l.set(x + (v.i === 2 ? -1 : sd), y - 1, OWL[3]);
    }
    face(l, v, hx, hy, 2.6);
    if (!v.back) {
      // the cowl's beak: a dark point over the face (pale, it outshone the crescent)
      l.set(R(hx - 0.5 + 2.4 * v.s), R(Y(hy + 1.4)), OWL[1]);
      // the people's crescent on the cowl's brow, its bowl over her eyes' shadow (three wide head-on and in profile:
      // four ran onto the cowl's shaded edge, and the outline pass dimmed its horn)
      crescent(l, R(hx - 0.5) - 2, R(Y(hy - 0.4)) - 2, v.i === 1 ? 4 : 3);
    }
  });
  if (v.i === 0 || v.i === 1 || v.i === 4) staff(p, v, st, sh, false);
  return p;
}

/**
 * Her staff, held up so its crook stands over her cowl: gnarled pale wood curling into a hook, a leaf at its knot and a
 * moonlight held in the hook (the lit top Entangle and Thicket are cast from); lifted, then swung forward with a burst
 * of moonlight at the crook on the cast.
 */
function staff(p: Pix, v: View, st: number, sh: number, behind: boolean) {
  const out = v.i === 4 ? -1 : 1;
  const [hx0, hy0] = STAFF_HAND[v.i];
  const pose = st === 0 ? { dx: -0.4, dy: 0.4, ang: 1.72 } : st === 1 ? { dx: 1, dy: 0.8, ang: 1.2 } : st === 2 ? { dx: 1.2, dy: -0.4, ang: 1.28 } : { dx: 0, dy: 0, ang: 1.52 };
  const hx = OX + hx0 + pose.dx * out,
    hy = hy0 - (TA.sh - sh) + pose.dy;
  const fore = v.i === 0 || v.i === 4 ? 0.5 : 1;
  const ux = Math.cos(pose.ang) * out * fore,
    uy = Math.sin(pose.ang);
  const up = 8.6,
    butt = Math.min(8, hy / Math.max(0.3, uy) - 0.6);
  const tx = hx + ux * up,
    ty = hy + uy * up;
  part(p, (l) => {
    if (behind) arm(l, sx(v, TA.B, 0.3), Y(sh - 0.4), hx, Y(hy), OWL[3], false);
    l.line(R(hx - ux * butt - 0.5), R(Y(hy - uy * butt)), R(tx - 0.5), R(Y(ty)), PALEWOOD[2]);
    // the wood two pixels thick over her hand, so the shaft stands over her head at 1×
    l.line(R(hx - 0.5) + out, R(Y(hy)), R(tx - 0.5) + out, R(Y(ty)), PALEWOOD[3]);
    crook(l, tx, Y(ty), ux, -uy, out, st === 1 || st === 2);
    if (!behind) arm(l, sx(v, TA.B, 0.3), Y(sh - 0.4), hx, Y(hy), OWL[3], false);
    l.set(R(hx - 0.5), R(Y(hy)), SKIN[2]);
    if (st === 1)
      for (let k = 0; k < 10; k++) {
        const ang = (k / 10) * Math.PI * 2;
        const x = R(tx + 0.8 * out - 0.5 + Math.cos(ang) * 2.6),
          y = R(Y(ty) - 1.6 + Math.sin(ang) * 2.6);
        if (!l.has(x, y)) l.set(x, y, k & 1 ? MOON[3] : MOON[4]);
      }
  });
}

/** The crook at (x, y) in screen pixels, the staff pointing along (ux, uy), curling toward `out`. */
function crook(l: Pix, x: number, y: number, ux: number, uy: number, out: number, lit: boolean) {
  let px = -uy,
    py = ux;
  if (px < 0 === out > 0) (px = -px), (py = -py);
  const at = (u: number, w: number, c: number) => l.set(R(x + ux * u + px * w - 0.5), R(y + uy * u + py * w), c);
  // the wood up, over and down into a hook
  const beam: [number, number][] = [[0.8, 0], [1.8, 0.3], [2.6, 1.1], [2.8, 2.1], [2.4, 3], [1.5, 3.4], [0.6, 3.3]];
  beam.forEach(([u, w], i) => at(u, w, PALEWOOD[i < 2 ? 3 : i < 5 ? 4 : 3]));
  // a leaf off its knot (living wood: no tines, the antlers are the Warden's)
  at(3.4, 0.2, SPRIG[3]);
  at(4.2, -0.4, SPRIG[4]);
  // the moonlight in the hook, two pixels: her lit top
  at(1.6, 1.8, MOON[4]);
  at(0.8, 1.8, lit ? MOON[4] : MOON[3]);
  at(1.6, 2.6, MOON[2]);
}

// (the joints a death bends at, rig.ts crumple: the hips and the top of the shoulders)
const painter = (paint: (a: Ask) => Pix, j: { hip: number; sh: number }): Painter => ({ w: W, h: H, foot: FOOT, paint, idle: 4, joints: { hip: j.hip, neck: j.sh + 0.6 } });
export const clauseDruid = painter(clause, CL);
export const sentinelFoot = painter(sentinel, SE);
export const talionDruid = painter(talion, TA);
