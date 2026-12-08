/**
 * The Night Elms' three on foot (ART-BIBLE §3, docs/factions/thornwild.md), each its own outline at 1× (art round 12:
 * drawn alike, slim, tall and hooded, they were one dark column, the closest trio in the game):
 * - the Druid of the Clause, broad: a bearskin worn as a cloak over his shoulders, a bear's head for a hood, two
 *   bear-claw gauntlets, one raised over his shoulder and one low before him. Upright on two legs: the Bear of the
 *   Clause, what he becomes, is the four-legged animal;
 * - the Sentinel: a leaf hood rising to one point, a quiver on her back and a crescent bow as tall as she is;
 * - the Druid of the Talion: a mantle of pale owl feathers over her shoulders, a bell robe to the ground wider at its
 *   hem than her shoulders, and a staff crowned with a crook over her head.
 * Each carries its light on a small edge of its own stuff (bone and ash, silver, owl feather), about a tenth of the
 * figure; the cloaks stay dusk wool, bearskin and feathers (a light cloak made a packed army one mass: round 9).
 *
 * Turned, not squeezed: each body part is a solid in rig units (L toward the figure's left, F forward, y up from the
 * ground) seen from five headings, so a three-quarter view carries the body's whole mass. Weapons are placed by hand
 * per heading, as a painter would: held forward, a weapon seen three-quarters would cross the body.
 */
import { Pix } from '../Pix';
import type { Ramp } from '../palette';
import { ASH, LEATHER, LIMB, MOON, MOON_HEART, SKIN, SPRIG, TEAM, ball, bar, crescent, fray, sprig, tone } from './kit';
import { BOB, STRIDE, part, type Ask, type Painter } from './rig';

// (two rows over the others' 28, the Sentinel's bow and peak, and four columns, the claw's blow and the crook's cast:
// a sheet of 15 × 34 by 8 × 32 stays within the 512 × 256 it was)
const W = 32,
  H = 30,
  FOOT = 27,
  OX = W / 2;
const R = Math.round;

/** A grey wood for bows and staves, a step under bone. */
export const PALEWOOD = [0x30281f, 0x4e4335, 0x6b5c48, 0x8a7860, 0xa49177];
/** Breeches and soft boots, a mid grey. */
const BREECH = [0x392d26, 0x58493e, 0x726156, 0x8c7b6e];
/** Silver: the Sentinel's bow limbs, crest and bracer; moonlight on metal, cold, and not the magic's lavender. */
export const SILVER = [0x474a4c, 0x676a6c, 0x868a8d, 0xacb0b3, 0xced2d4];
/** The Sentinel's sleeves: bark leather (a dusk grey-violet was the Rimeswarm's; a cold one sat on a teal side's dye after dark). */
export const GLOAM = [0x493a30, 0x67564a, 0x7f6d61, 0x998679, 0xb09d8f];
/** The Clause's leaf hood: the warm leaf (an olive read as verdigris; a cooler green sat on a teal side's dye after dark). */
const LEAF = SPRIG;
/** Old bone: the Clause's talons and the Talion's antler, the tips the palest step. */
export const BONE = [0x4c4234, 0x716450, 0x9a8a6e, 0xc0ae90, 0xdccab0];
/** The Talion's cowl, a step under the mantle so the pale feathers are her light (darker, it was a graphite head). */
export const COWL = [0x3c3430, 0x5a4d43, 0x716052, 0x8a7663, 0xa38d77];
/** Owl feathers: the Talion's mantle, barred, pale at the lit edge. */
export const OWL = [0x3e3229, 0x625241, 0x8a765e, 0xb19c7f, 0xd2c0a0];
/** The Sentinel's hood and capelet: a pale warm felt. */
export const FELT = [0x5e4f40, 0x786652, 0x927e66, 0xab967a, 0xc4ae90];
/** The Sentinel's cloak: a pale ash wool, warm (a cold one sat on a teal side's dye after dark; a dusk plum, on the Rimeswarm). */
const DUSK = [0x5e5142, 0x756553, 0x8a7965, 0x9e8c76, 0xb3a088];
/** The Clause's bearskin: dark brown fur, striped (ART-BIBLE: fur is striped). */
export const BEARSKIN = [0x3e3126, 0x5e4a38, 0x7a624a, 0x957b5e, 0xb09473];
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
const sx = (v: View, L: number, F: number) => OX + wing + L * v.c + F * v.s;
/**
 * Rows of sky over the shared canvas, and columns either side of it, for the figure being painted: the Talion's, for
 * the light in her crook (the rest of the line on foot keep their 32 × 30).
 */
let sky = 0,
  wing = 0;
/** A height's screen y. */
const Y = (y: number) => FOOT + sky - y;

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
    const y = FOOT + sky - yy - 0.5;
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

/** The drawn box of a layer: [x0, x1, y1]. */
function extent(l: Pix): [number, number, number] {
  let x0 = l.w,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) if (l.has(x, y)) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y1 = y);
  return [x0, x1, y1];
}

/**
 * A cloak's hem in the side's colour (DISTINCTNESS rule 3): its lowest `rows` rows column by column, so the dye follows
 * the ragged edge, and `slant` rows deeper at one side than the other: lopsided, never a level band.
 */
function hem(l: Pix, rows: number, slant = 0) {
  const [x0, x1] = extent(l);
  for (let x = x0; x <= x1; x++) {
    let yb = -1;
    for (let y = l.h - 1; y >= 0 && yb < 0; y--) if (l.has(x, y)) yb = y;
    if (yb < 0) continue;
    const d = R(rows + (slant * (x - x0)) / Math.max(1, x1 - x0));
    for (let y = yb - d + 1; y <= yb; y++) if (l.has(x, y)) l.set(x, y, TEAM[y === yb - d + 1 ? 3 : 2]);
  }
}

/** A hanging cloth (a hip cloth, a strip down a cloak's back) cut lopsided, its hem rising `drop` rows across it, then leaf-cut. */
function lop(l: Pix, drop: number, seed = 0) {
  const [x0, x1, y1] = extent(l);
  for (let y = 0; y < l.h; y++) for (let x = x0; x <= x1; x++) if (y > y1 - (drop * (x - x0)) / Math.max(1, x1 - x0)) l.px[y * l.w + x] = 0;
  fray(l, { every: 2, seed, sides: 'b', long: 0.5 });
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
    // standing, the feet are planted apart (feet together read as a post in a crowd; at half this, side on, the long
    // legs were one)
    stride: walking ? STRIDE[a.i] : 0.8,
    stir: idle === 1 || idle === 2 ? 1 : 0,
    bob: walking ? BOB[a.i] * 0.6 : a.act === 'attack' && a.i === 1 ? 0.6 : idle >= 2 ? 0.7 : 0,
    st: a.act === 'attack' ? a.i : -1,
  };
}

/**
 * The Elms' legs (the owner's body rule, round 13: about 55% of the figure, a man's are 48%): a thigh from the hip to a
 * knee that shows, a thin shin, and a narrow foot that comes to a point, no square boot toe. They walk on the balls of
 * their feet: the trailing heel lifts, and the foot coming through rises off the ground. `spread` sets the feet apart
 * across, `reach` the stride's length; `stride` overrides the frame's (a wide stance to shoot from).
 */
function legs(p: Pix, v: View, a: Ask, hip: number, gap: number, o: { spread?: number; reach?: number; stride?: number } = {}) {
  const { walking } = stance(a);
  const stride = o.stride ?? stance(a).stride;
  const spread = o.spread ?? 2,
    reach = o.reach ?? 2.8;
  const ls = [-1, 1].sort((x, y) => -x * v.s - -y * v.s || x - y);
  part(p, (l) => {
    for (const sd of ls) {
      // the figure's right foot (sd −1) forward on stride 1
      const fwd = -sd * stride * reach;
      const trail = walking && fwd < -0.5;
      const lift = walking && STRIDE[a.i] === 0 && sd === (a.i === 0 ? -1 : 1) ? 1.2 : 0;
      const near = -sd * v.s >= 0;
      const fL = sd * (gap + spread * (walking ? 0.8 : 1));
      const kneeY = hip * 0.47 + lift * 0.6,
        ankY = 2.4 + lift + (trail ? 0.9 : 0);
      const kF = fwd * 0.5 + 0.7 + lift;
      const hx = sx(v, sd * gap, 0),
        kx = sx(v, (sd * gap + fL) / 2, kF),
        ax = sx(v, fL, fwd),
        tx = sx(v, fL, fwd + 1.4);
      const c = BREECH[near ? 2 : 1],
        d = BREECH[near ? 1 : 0];
      // (a pixel wide, both: two-wide thighs merged into one column to the knee and the legs read short)
      l.line(R(hx - 0.5), R(Y(hip)), R(kx - 0.5), R(Y(kneeY)), c);
      l.line(R(kx - 0.5), R(Y(kneeY)), R(ax - 0.5), R(Y(ankY)), c);
      l.line(R(ax - 0.5), R(Y(ankY)), R(tx - 0.5), R(Y(1 + lift)), d);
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

/** A thin arm from (x0, y0) to (x1, y1) in screen pixels, `w` wide, the hand at its end. */
function arm(l: Pix, x0: number, y0: number, x1: number, y1: number, c: number, hand = true, w = 2) {
  bar(l, R(x0 - 0.5), R(y0), R(x1 - 0.5), R(y1), w, c);
  if (hand) l.set(R(x1 - 0.5), R(y1), SKIN[2]);
}

/** Where a weapon hand is in screen pixels, from the figure's centre (x) and up from the ground (y), per heading S…N. */
type Hands = [number, number][];

/** A torso's forward lean: forward (rig F) at height y, `k` the tangent of the tilt, from the hips. */
const tilt = (k: number, hip: number) => (y: number) => k * Math.max(0, y - hip);

// ---------------------------------------------------------------------------------------------------------------
// The Druid of the Clause

// (lean ≤10°: he stays upright, never the Bear)
const CL = { hip: 12.2, sh: 16.2, B: 1.6, D: 1.6, gap: 1.1, lean: 0.17 };

function clause(a: Ask): Pix {
  const p = new Pix(W, H);
  const v = viewOf(a);
  const { stir, bob, st } = stance(a);
  // on the blow he steps into it: the whole body a pixel forward and down (the windup then is the lesser change)
  const lunge = st === 1 ? 1 : 0;
  const hip = CL.hip - bob - lunge * 0.4,
    sh = CL.sh - bob - lunge * 0.6;
  const { B, D } = CL;
  const lean = tilt(CL.lean + lunge * 0.06, hip);
  const shift = lunge * (v.i === 0 ? -1 : 1);
  const S = (L: number, F: number) => sx(v, L, F) + shift;
  // the hood carried forward on the neck, over his front foot
  const hy = sh + 2.8,
    hf = lean(hy) + 1.4;
  // the bearskin from his shoulders to his hips, broadest at the top: on his long legs, a top-heavy triangle (the
  // Bear is a block on four)
  const cloak = () =>
    part(p, (l) => {
      const c = new Pix(W, H);
      const y0 = hip - 1,
        y1 = sh + 1.4;
      solid(c, v, y0, y1, (t) => [0, lean(y0 + t * (y1 - y0)) - 0.4, B + 2 + t * 1.9 + stir * (1 - t) * 0.6, D + 1 + t * 0.5], BEARSKIN, { u0: Math.PI / 2 - 0.25, u1: (3 * Math.PI) / 2 + 0.25, bias: 0.05, fall: 0.15 });
      stripes(c);
      hem(c, 3, 3);
      fray(c, { every: 2, seed: 1, sides: 'lrb', long: 0.5 });
      l.blit(c, shift, 0);
    });
  if (!v.back) cloak();
  // (standing, a shorter step than the others': his hood is over the front foot without a lean past 10°)
  legs(p, v, a, hip + 0.4, CL.gap, a.act === 'walk' ? {} : { stride: 0.6 });
  // (turned or from behind, his low claw is on the far side: the body over its arm, its talons out before him)
  if (v.i !== 0) clawArm(p, v, a, sh, hip, lean, S, 'low');
  part(p, (l) => {
    const b = new Pix(W, H);
    solid(b, v, hip - 0.4, sh, (t) => [0, lean(hip + t * (sh - hip)), B - 0.5 + t * 0.9, D - 0.5 + t * 0.6], LIMB, { bias: 0.04 });
    // the side's cloth at his hip, cut lopsided (no chest panel: that is the Empire's, DISTINCTNESS rule 3)
    const t = new Pix(W, H);
    solid(t, v, hip - 4, hip + 0.6, (u) => [0, lean(hip) + 0.6, B + 0.6 + (1 - u) * 0.6, D + 0.1], TEAM, { u0: -1.4, u1: 1.4, seen: true, paint: () => TEAM[3] });
    lop(t, 2, 3);
    b.blit(t, 0, 0);
    // the bearskin over his shoulders, a fur yoke wider than he is, shaggy at the shoulder
    const y = new Pix(W, H);
    solid(y, v, sh - 1.8, sh + 1.4, (t) => [0, lean(sh) - 0.2, B + 3.4 - t * 1.6, D + 1.1 - t * 0.6], BEARSKIN, { bias: 0.12 });
    fray(y, { every: 2, seed: 3, sides: 'lrt', long: 0.5 });
    b.blit(y, 0, 0);
    l.blit(b, shift, 0);
  });
  if (v.back) cloak();
  // the bear's head for a hood: its round ears over his head, a wreath of leaf at its brow, its ash muzzle over his face
  // (his own long ears, swept back, were lost in the hood's outline at this size: the Warden's show, these did not)
  part(p, (l) => {
    const hx = S(0, hf);
    ball(l, hx - 0.5, Y(hy), 3.3, 3, BEARSKIN, 0.02);
    for (const sd of [-1, 1]) {
      const ex = R(S(sd * 2.3, hf - 0.6) - 0.5);
      if (v.i === 2 && sd > 0) continue;
      l.rect(ex - (sd < 0 ? 1 : 0), R(Y(hy + 3)) - 1, 2, 2, BEARSKIN[1]);
      l.set(ex - (sd < 0 ? 1 : 0) + (sd < 0 ? 0 : 1), R(Y(hy + 3)) - 2, BEARSKIN[3]);
    }
    for (const [dl, dy, dx] of [[-1.4, 2.5, -1], [1.4, 2.5, 1]] as const) sprig(l, R(S(dl, hf) - 0.5), R(Y(hy + dy)), v.i === 2 ? -1 : dx, -1, 2, LEAF);
    fray(l, { every: 2, seed: 5, sides: 'lr' });
    if (!v.back) {
      // the muzzle: pale ash, a step under the crescent, a dark nose at its tip
      const mx = R(S(0, hf + 3.1) - 0.5),
        my = R(Y(hy + 0.9));
      if (v.i === 0) {
        l.rect(mx - 1, my + 1, 3, 1, ASH[3]);
        l.set(mx, my + 1, 0x1c1818);
      }
      face(l, v, hx - (v.i === 2 ? 0.6 : 0), hy - 1, 2.6, false);
      // the people's crescent on the hood's brow, between the ears, set in its dark band
      const bx = R(hx - 0.5 + 2.2 * v.s);
      crescent(l, bx - [3, 3, 4][v.i], my - (v.i === 0 ? 2 : 3), [5, 4, 3][v.i]);
    }
  });
  clawArm(p, v, a, sh, hip, lean, S, 'raised');
  if (v.i === 0) clawArm(p, v, a, sh, hip, lean, S, 'low');
  // turned, the snout juts past the hood, over the raised claw
  if (v.i === 1 || v.i === 2)
    part(p, (l) => {
      const mx = R(S(0, hf + 3.1) - 0.5),
        my = R(Y(hy + 0.9));
      l.rect(mx - 1, my, 4, 1, ASH[3]);
      l.rect(mx - 1, my + 1, 4, 1, ASH[2]);
      l.set(mx + 2, my + 1, 0x1c1818);
    }, null);
  return p;
}

/**
 * His two bear-claw gauntlets on long arms (the Night Elms owner, round 13: one claw on a stave read as a club, melee
 * 0/22). His right claw is raised over his shoulder line, talons up; his left is carried low and forward. The blow is
 * an overhead rake: the raised claw drawn further back, then raked down before him. The talons stay under the top of
 * his hood (points over it read as antlers, the Warden's alone). Per arm: the hand in rig units (L, F, y) and the
 * talons' angle in the arm's outward frame (0 out, π/2 up).
 */
function clawArm(p: Pix, v: View, a: Ask, sh: number, hip: number, lean: (y: number) => number, S: (L: number, F: number) => number, which: 'raised' | 'low') {
  const { walking, stride, st } = stance(a);
  const { B } = CL;
  const swing = walking ? stride : 0;
  // the raised claw's outward side on screen: his right, or back when he's side-on; the low claw's the other way
  const outR = v.c < -0.01 ? 1 : -1;
  // head-on and from behind the rake comes down at his side (before him it would be lost against his body)
  const flat = v.i === 0 || v.i === 4;
  const fwd = flat ? outR : 1;
  type Hand = { e: number[]; h: number[]; ang: number; out: number };
  const raised: Hand =
    st === 0
      ? { e: [-B - 3.6, -3, sh - 1], h: [-B - 3.6, -5.4, sh], ang: 1.95, out: outR }
      : st === 1
        ? flat
          ? { e: [-B - 4.6, 0, sh - 1.6], h: [-B - 5, 1, hip + 0.6], ang: -1.1, out: fwd }
          : { e: [-B - 0.6, lean(sh) + 3.6, sh - 0.4], h: [0, lean(hip) + 7, hip - 0.4], ang: -0.95, out: fwd }
        : st === 2
          ? flat
            ? { e: [-B - 4, 0, sh - 2.4], h: [-B - 4.4, 0.6, hip - 2.4], ang: -1.3, out: fwd }
            : { e: [-B - 1.4, lean(sh) + 1.6, sh - 2.4], h: [-B - 1, lean(hip) + 3.6, hip - 2.4], ang: -1.25, out: fwd }
          : { e: [-B - 4.2, -2 - swing * 0.3, sh - 2.4], h: [-B - 4.8, -4.2 - swing * 0.4, sh], ang: 1.35, out: outR };
  const lf = lean(hip) + swing * 1.2;
  const low: Hand =
    st === 0
      ? { e: [B + 2.4, lean(hip) - 0.4, hip + 2.6], h: [B + 3, lean(hip) + 1.4, hip + 0.4], ang: -0.3, out: -outR }
      : st === 1
        ? // (drawn back as the other rakes: forward too, the two fans were one mass before his chest)
          { e: [B + 2.4, lean(hip) - 0.6, hip + 2.6], h: [B + 3, lean(hip) - 1.6, hip], ang: -0.4, out: -outR }
        : { e: [B + 2.6, lf + 0.6, hip + 2.4], h: [B + 3.4, lf + 3, hip - 0.8], ang: -0.6, out: -outR };
  const draw = (h: Hand, sd: number) =>
    part(p, (l) => {
      const x = S(h.h[0], h.h[1]),
        y = h.h[2],
        ex = S(h.e[0], h.e[1]);
      // (in two, shoulder to elbow to fist: the elbow out from under the bearskin, so the arm shows raised)
      arm(l, S(sd * (B + 0.4), lean(sh) + 0.2), Y(sh - 0.6), ex, Y(h.e[2]), LIMB[3], false);
      arm(l, ex, Y(h.e[2]), x, Y(y), LIMB[3], false);
      talons(l, x, Y(y), Math.cos(h.ang) * h.out, -Math.sin(h.ang), h.out, 4);
    });
  // (no smear on the rake: in flat black its arc closed round his chest into one disc)
  if (which === 'raised') draw(raised, -1);
  else draw(low, 1);
}

/**
 * Three hooked bone talons spread off a gauntlet at (x, y), pointing along (ux, uy) in screen pixels and hooked
 * toward `out`, `n` long: a bear's raking paw, fanned so the ink between them leaves daylight (side by side they were
 * one flat block, a club). The side's cloth binds it at the wrist.
 */
function talons(l: Pix, x: number, y: number, ux: number, uy: number, out: number, n: number) {
  let px = -uy,
    py = ux;
  if (py < 0 === out > 0) (px = -px), (py = -py);
  const at = (u: number, w: number, c: number) => l.set(R(x + ux * u + px * w - 0.5), R(y + uy * u + py * w), c);
  for (let u = -1.8; u <= -0.4; u += 0.3) for (let w = -1.2; w <= 1.2; w += 0.3) at(u, w, TEAM[u > -0.8 ? 3 : 2]);
  for (let w = -2; w <= 2; w++) at(0.4, w, LEATHER[2]);
  const curl = [0, 0.2, 0.5, 1, 1.7];
  // (spread so each talon's ink leaves a pixel of daylight at the tips: closer, the outline filled the gaps)
  for (const w0 of [-2.2, 0, 2.2]) for (let u = 1; u <= n; u++) at(u + 0.2, w0 * (1 + u * 0.35) + curl[u - 1], BONE[u >= 2 ? 4 : 3]);
}

// ---------------------------------------------------------------------------------------------------------------
// The Sentinel

const SE = { hip: 12.4, sh: 17.2, B: 1.3, D: 1.4, gap: 1.3, lean: 0.27 };
/** Her bow's grip, per heading: held out at arm's length, clear of her body so its crescent shows. */
const BOW_GRIP: Hands = [[10.2, 14.2], [10.4, 14.4], [10.8, 14.2], [9.8, 14.4], [-10.2, 14.2]];

function sentinel(a: Ask): Pix {
  const p = new Pix(W, H);
  const v = viewOf(a);
  const { stir, bob, st } = stance(a);
  // the draw: the full lean into it, side-on, the feet wide
  const draw = st === 0 || st === 1;
  const hip = SE.hip - bob - (draw ? 0.7 : 0),
    sh = SE.sh - bob - (draw ? 1 : 0);
  const { B, D } = SE;
  const lean = tilt(draw ? 0.36 : SE.lean, hip);
  const S = (L: number, F: number) => sx(v, L, F);
  // the head carried forward on the neck, over her front foot
  const hy = sh + 2.4,
    hf = lean(hy) + 1.8;
  const cloak = () =>
    part(p, (l) => {
      const c = new Pix(W, H);
      // (hung close from the shoulders to the hip: her long legs show whole under it)
      const y0 = hip + 0.2,
        y1 = sh + 0.5;
      // (it breaks wide of her at the hem, the side's colour in its last rows: her one breadth)
      solid(c, v, y0, y1, (t) => [0, lean(y0 + t * (y1 - y0)) - 0.3, B + 1.2 + (1 - t) * 1 + stir * (1 - t) * 0.5 - t * 0.2, D + 1.2 - t * 0.4], DUSK, { u0: Math.PI / 2 - 0.3, u1: (3 * Math.PI) / 2 + 0.3, fall: 0.12 });
      hem(c, 3, 3);
      fray(c, { every: 2, seed: 2, sides: 'lrb', long: 0.5 });
      l.blit(c, 0, 0);
    });
  // the quiver slung across her back, its mouth over her right shoulder and three fletchings fanned up out of it, clear
  // of the hood (the archer's cue from behind and head-on, where the bow is edge-on or behind her)
  const quiver = () =>
    part(p, (l) => {
      const q0x = S(1.2, lean(hip + 1) - D - 0.8),
        q1x = S(-3.4, lean(sh + 2) - D - 0.8);
      bar(l, R(q0x - 0.5), R(Y(hip + 1)), R(q1x - 0.5), R(Y(sh + 2)), 2, LEATHER[2]);
      const my = R(Y(sh + 2)) - 1;
      for (const k of [-1, 0, 1]) l.line(R(q1x - 0.5 + k * 0.6), my, R(q1x - 0.5 + k * 2), my - 2, k ? FELT[3] : FELT[4]);
    });
  if (v.back && v.i === 3) bow(p, v, a, st, sh, hip, lean);
  if (!v.back) {
    cloak();
    quiver();
  }
  // (drawing, side-on in a wide stance, her front foot well forward)
  legs(p, v, a, hip, SE.gap, draw ? { stride: 1, reach: 3.2, spread: 2 } : {});
  part(p, (l) => {
    // slim: a narrow tunic, narrower at the waist, and the side's cloth at her hip cut lopsided (no team on the
    // chest, DISTINCTNESS rule 3)
    solid(l, v, hip - 0.4, sh, (t) => [0, lean(hip + t * (sh - hip)), B - 0.4 + t * 0.5, D - 0.3 + t * 0.3], GLOAM, { bias: 0.04 });
    const belt = R(Y(hip + 0.6));
    for (let x = 0; x < W; x++) if (l.has(x, belt) && l.has(x, belt - 1)) l.set(x, belt, LEATHER[0]);
    // (one cloth, not a turned solid: cut by the belt and the hanging hand, the solid's sliver held no 3×3 of her side)
    const t = new Pix(W, H);
    // (at her left hip, over that thigh only, longest at the outside: the gap between her legs stays open to the hip)
    const xa = sx(v, -0.2, -0.8),
      xb = sx(v, B + 2.2, D + 0.6);
    const x0 = Math.min(xa, xb) - (v.i === 2 ? 0.8 : 0),
      x1 = Math.max(xa, xb) + (v.i === 0 ? 0.4 : 0);
    const out = (xb > xa) === (v.i !== 4) ? 1 : -1;
    // its hem cut in leaf points, slanting from short at the inside to long at the outside (a level or square end is
    // a tabard: the Empire's)
    const n = Math.max(3, Math.round(x1 - x0));
    const hemPts: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const x = x1 - (i * (x1 - x0)) / n,
        f = out > 0 ? (x - x0) / (x1 - x0) : (x1 - x) / (x1 - x0);
      // (as long as this: shorter, with her wider capelet and the quiver, her side fell under a tenth of her)
      hemPts.push([x, Y(hip - 4.6 - f * 4.2 + (i % 2 ? 1.4 : 0))]);
    }
    t.poly([[x0, Y(hip + 0.2)], [x1, Y(hip + 0.2)], ...hemPts], TEAM[3]);
    fray(t, { every: 2, seed: 1, sides: 'b', long: 0.5 });
    l.blit(t, 0, 0);
  });
  if (v.back) {
    cloak();
    quiver();
  }
  // the felt capelet over her shoulders, a silver clasp at the throat
  part(p, (l) => {
    // (shoulders 0.75 of a line man's, the owner's ruling, round 13: narrower, she read as a hero, not an archer)
    solid(l, v, sh - 1.4, sh + 0.9, (t) => [0, lean(sh), B + 1.6 - t * 0.7, D + 1 - t * 0.6], FELT, { bias: 0.06 });
    fray(l, { every: 2, seed: 1, sides: 'lrb' });
    if (!v.back) l.set(R(S(0, lean(sh) + D + 0.6) - 0.5), R(Y(sh)), SILVER[3]);
  });
  // the peaked hood, banded with her side
  part(p, (l) => {
    const hx = S(0, hf);
    // a leaf hood rising to one point behind the crown, swept back when she's turned (two points would be antlers,
    // the Warden's; a stub of a peak lost her the archer read)
    const top = R(Y(hy + 2.2));
    const bk = v.i === 0 || v.i === 4 ? 0 : -1;
    for (let k = 0; k < 4; k++) {
      const w = k < 1 ? 3 : k < 2 ? 2 : 1;
      l.rect(R(hx - 0.5 + bk * (0.4 + k * 0.8)) - (w >> 1), top - k, w, 1, FELT[k > 1 ? 4 : 3]);
    }
    ball(l, hx - 0.5, Y(hy), 2.5, 2.6, FELT, 0.08);
    // the band round the hood (not over the ears), and its tail trailing from the hood's back down her left side to
    // the shoulder: lopsided, ragged at its end (rule 3)
    for (const y of [R(Y(hy)) - 2, R(Y(hy)) - 1]) for (let x = R(hx - 3); x <= R(hx + 2); x++) if (l.has(x, y)) l.set(x, y, TEAM[y === R(Y(hy)) - 2 ? 3 : 2]);
    const tail = (L: number, F: number, y: number): [number, number] => [S(L, F + hf) - 0.5, Y(y)];
    const [t0x, t0y] = tail(1.4, -1.6, hy + 0.6),
      [t1x, t1y] = tail(2.6, -2.8, hy - 1.4),
      [t2x, t2y] = tail(3, -3.6, sh - 3.4);
    bar(l, R(t0x), R(t0y), R(t1x), R(t1y), 2, TEAM[3]);
    bar(l, R(t1x), R(t1y), R(t2x), R(t2y), 2, TEAM[2]);
    l.set(R(t2x) + 1, R(t2y) + 1, TEAM[2]);
    face(l, v, hx, hy, 2.4);
    if (!v.back) crescent(l, R(hx - 0.5) - 2, R(Y(hy)) - [3, 2, 2][v.i], v.i === 0 ? 4 : 3);
  });
  if (!(v.back && v.i === 3)) bow(p, v, a, st, sh, hip, lean);
  return p;
}

/**
 * Her long bow, about as tall as she is, held out at arm's length: a deep D (belly out, tips flicked), its limbs
 * silvered toward the tips, the string thin and uninked so the ground shows through. Drawn on the attack, an arrow
 * moonlit at its head; the drawing hand at the string, then back past her cheek, or hanging long at her thigh.
 */
function bow(p: Pix, v: View, a: Ask, st: number, sh: number, hip: number, lean: (y: number) => number) {
  const walking = a.act === 'walk';
  const out = v.i === 4 ? -1 : 1;
  const [g0, gy0] = BOW_GRIP[v.i];
  const fw = lean(sh) * v.s;
  const gx = OX + g0 + fw + (st >= 0 ? 0.6 * out : 0),
    gy = gy0 - (SE.sh - sh) + (st >= 0 ? 0 : walking ? BOB[a.i] * 0.4 : 0);
  const TH = 0.9,
    len = 9.6,
    rad = len / Math.sin(TH),
    deep = rad * (1 - Math.cos(TH)) * (v.i === 0 || v.i === 4 ? 0.7 : 0.9);
  const draw = st === 0 ? 1.6 : st === 1 ? (v.i === 0 || v.i === 4 ? 2.4 : 5.2) : 0;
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
      const c = t > 0.3 ? SILVER[t > 0.7 ? 4 : 3] : t < -0.4 ? SILVER[t < -0.75 ? 2 : 3] : PALEWOOD[t > 0.1 ? 4 : t > -0.4 ? 3 : 2];
      l.set(R(x - 0.5), R(Y(y)), c);
      if (at < 0.55) l.set(R(x - 0.5) - out, R(Y(y)), PALEWOOD[at < 0.3 ? 2 : 3]);
    }
    l.set(R(gx - 0.5) - out, R(Y(gy)), LEATHER[3]);
  });
  part(p, (l) => {
    // the bow arm out from her left shoulder, a silver bracer at the wrist
    const shx = sx(v, SE.B, lean(sh) + 0.2);
    arm(l, shx, Y(sh - 0.3), gx - out * 1.2, Y(gy), GLOAM[3], false, 1);
    l.set(R(gx - out * 1.6 - 0.5), R(Y(gy)), SILVER[3]);
    if (st === 0 || st === 1) {
      if (v.i === 0 || v.i === 4) l.set(R(gx - 0.5), R(Y(gy)) - 1, MOON[3]);
      else {
        l.line(R(sxAt - 0.5), R(Y(gy)), R(gx + 2.4 * out - 0.5), R(Y(gy)), PALEWOOD[3]);
        l.set(R(gx + 2.4 * out - 0.5), R(Y(gy)), MOON[3]);
      }
    }
    // the drawing hand from her right shoulder: at the string, back past the cheek, or hanging long to mid-thigh
    const rs = sx(v, -SE.B - 0.2, lean(sh) + 0.2);
    const thigh = hip - 3;
    const hand = st === 0 || st === 1 ? [sxAt, gy] : st === 2 ? [OX + lean(sh + 1.6) * v.s + (v.i === 0 || v.i === 4 ? 0 : -0.6), sh + 1.6] : [rs + (v.i === 0 ? -2.4 : v.i === 4 ? 2.4 : (walking ? STRIDE[a.i] * -1.2 : 0) - (v.i === 2 ? 1.4 : 2.4)), thigh];
    arm(l, rs, Y(sh - 0.3), hand[0], Y(hand[1]), GLOAM[2], true, 1);
  });
}

// ---------------------------------------------------------------------------------------------------------------
// The Druid of the Talion

// (the tallest of the line on foot, under the Warden: her cowl over the Sentinel's hood, her crook over both)
const TA = { hip: 13, sh: 18.2, B: 1.5, D: 1.3, lean: 0.24 };
/** Her canvas, taller and wider than the line's for the crook and its light. */
const TA_SKY = 0,
  TA_W = W + 10;
/** Her staff hand, per heading: raised at her left side head-on, before her turned, at the end of a long arm. */
const STAFF_HAND: Hands = [[6.8, 14.8], [6.6, 15], [6.4, 14.8], [6.4, 15], [-6.8, 14.8]];

/** Owl feathers, barred: a dark bar every third row, stepped across like a wing's coverts. */
const barred = (bar = 0.26) => (x: number, y: number, val: number) => tone(OWL, val - ((y + ((x >> 1) & 1)) % 3 === 0 ? bar : 0), x, y);

function talion(a: Ask): Pix {
  sky = TA_SKY;
  wing = (TA_W - W) / 2;
  try {
    return talionAt(a);
  } finally {
    sky = wing = 0;
  }
}

function talionAt(a: Ask): Pix {
  const p = new Pix(TA_W, H + TA_SKY);
  const v = viewOf(a);
  const { walking, stride, stir, bob, st } = stance(a);
  const hip = TA.hip - bob,
    sh = TA.sh - bob;
  const { B, D } = TA;
  const lean = tilt(TA.lean, hip);
  const S = (L: number, F: number) => sx(v, L, F);
  const sw = walking ? stride : 0;
  // the cast spreads her cloak like wings (the casting tell)
  const wings = st === 1 || st === 2 ? 1 : st === 0 ? 0.35 : 0;
  // the feathered cloak behind her: narrow and close, or spread wide as wings on the cast, its edges in feather points
  const cloak = () =>
    part(p, (l) => {
      const c = new Pix(TA_W, H + TA_SKY);
      // (spread, the cloak rises off the robe to the arms: a wing each side, its tips up and out, the bell bare under it)
      const y0 = 1.4 + wings * (sh - 7),
        y1 = sh + 0.6 + wings * 2.4;
      solid(c, v, y0, y1, (t) => [0, lean(y0 + t * (y1 - y0)) - 0.4, B + 1.6 + wings * (0.4 + t * t * 6.4) + stir * (1 - t) * 0.5 - t * 0.6 * (1 - wings), D + 1.4 - t * 0.6], PLUMAGE, { u0: Math.PI / 2 - 0.2, u1: (3 * Math.PI) / 2 + 0.2, fall: 0.15 });
      hem(c, 2, 2);
      fray(c, { every: 2, seed: 4, sides: 'lrb', long: 0.4 });
      l.blit(c, 0, 0);
      if (v.back) {
        const t = new Pix(TA_W, H + TA_SKY);
        solid(t, v, hip - 2, sh, () => [0, lean(hip) - 0.4, 1.8, D + 1.5], TEAM, { u0: Math.PI - 1.1, u1: Math.PI + 1.1, seen: true, paint: () => TEAM[3] });
        lop(t, 3, 2);
        l.blit(t, 0, 0);
      }
    });
  if (v.i === 2 || v.i === 3) staff(p, v, st, sh, hip, lean, true);
  if (!v.back) cloak();
  part(p, (l) => {
    // the owl robe to the ground, a bell wider at the hem than her shoulders, the stirring hem in step: barred
    // feathers, no legs showing (narrow, it read as two legs: caster 2/20 in the outline read)
    const r = new Pix(TA_W, H + TA_SKY);
    const top = hip + 1;
    solid(r, v, 0.6, top, (t) => {
      const u = Math.pow(1 - t, 1.4);
      return [0, sw * (1 - t) * 0.8 + lean(0.6 + t * (top - 0.6)), B + 0.1 + u * 4.2 + stir * (1 - t) * 0.4, D + 0.2 + u * 4.6];
    }, OWL, { bias: 0.08, fall: 0.1, paint: barred() });
    // (her side in a shallow, ragged hem round the bell, deeper at one side: a strip down her front read as the
    // Empire's panel, and a deep one outshone the bell and the light)
    hem(r, 1, 2);
    fray(r, { every: 2, seed: 6, sides: 'lrb', long: 0.4 });
    l.blit(r, 0, 0);
    solid(l, v, hip, sh, (t) => [0, lean(hip + t * (sh - hip)), B - 0.1 + t * 0.2, D - 0.1 + t * 0.2], OWL, { bias: 0.08, paint: barred(0.12) });
  });
  if (v.back) cloak();
  // the mantle of owl feathers over her shoulders: narrow, barred, its points ragged at the hem
  part(p, (l) => {
    solid(l, v, sh - 2.6, sh + 1.1, (t) => [0, lean(sh), B + 1.5 + wings * 0.6 - t * 0.9, D + 1.3 - t * 0.7], OWL, {
      bias: 0.12,
      paint: (x, y, val, t) => {
        if (t < 0.12 && (x & 1)) return null;
        return tone(OWL, val + t * 0.18 - (y % 2 ? 0.16 : 0), x, y);
      },
    });
    fray(l, { every: 2, seed: 2, sides: 'lr' });
  });
  // her free arm, long, hanging clear of the bell to mid-thigh (on the cast, raised with the spread cloak)
  if (v.i !== 2)
    part(p, (l) => {
      const ax = S(-B - 0.3, lean(sh) + 0.3),
        out = v.c >= 0 ? -1 : 1;
      const hand = wings >= 1 ? [ax + out * 4.4, sh + 0.6] : [ax + out * 2.4, hip - 3.6];
      arm(l, ax, Y(sh - 0.6), hand[0], Y(hand[1]), OWL[3], true, 1);
    });
  // the feathered cowl leaning forward, dark round her face, a beak over it
  part(p, (l) => {
    const hy = sh + 2.5,
      hf = lean(hy) + 2;
    const hx = S(0, hf);
    ball(l, hx - 0.5, Y(hy), 2.7, 2.9, COWL, 0.06);
    // a band of her side round the hood's fall, where it meets the mantle (the share the hem gave up)
    for (let y = R(Y(hy)) + 1; y <= R(Y(hy)) + 3; y++) for (let x = 0; x < l.w; x++) if (l.has(x, y)) l.set(x, y, TEAM[y === R(Y(hy)) + 1 ? 3 : 2]);
    face(l, v, hx, hy, 2.6);
    if (!v.back) {
      // the cowl's beak: a dark point jutting over the face (pale, it outshone the crescent)
      const bx = R(S(0, hf + 2.9) - 0.5),
        by = R(Y(hy + 1.2));
      l.set(bx, by, COWL[1]);
      if (v.s > 0.5) l.set(bx + 1, by + 1, OWL[1]);
      crescent(l, R(hx - 0.5) - 2, R(Y(hy - 0.4)) - 2, v.i === 2 ? 3 : 4);
    }
  });
  if (v.i === 0 || v.i === 1 || v.i === 4) staff(p, v, st, sh, hip, lean, false);
  return p;
}

/**
 * Her staff, held up so its crook stands over her cowl: gnarled pale wood curling into a hook, a leaf at its knot and a
 * moonlight held in the hook (the lit top Entangle and Thicket are cast from); lifted, then swung forward with a burst
 * of moonlight at the crook on the cast.
 */
function staff(p: Pix, v: View, st: number, sh: number, hip: number, lean: (y: number) => number, behind: boolean) {
  const out = v.i === 4 ? -1 : 1;
  const [hx0, hy0] = STAFF_HAND[v.i];
  const pose = st === 0 ? { dx: -0.4, dy: 0.4, ang: 1.72 } : st === 1 ? { dx: 1, dy: 0.8, ang: 1.2 } : st === 2 ? { dx: 1.2, dy: -0.4, ang: 1.28 } : { dx: 0, dy: 0, ang: 1.52 };
  // (held 3 px lower than the old staff, so the light in the crook fits her canvas: her stature is unchanged)
  const hx = OX + wing + hx0 + pose.dx * out + lean(sh) * v.s,
    hy = hy0 - (TA.sh - sh) + pose.dy - 3.4;
  const fore = v.i === 0 || v.i === 4 ? 0.5 : 1;
  const ux = Math.cos(pose.ang) * out * fore,
    uy = Math.sin(pose.ang);
  const up = 8.4,
    butt = Math.min(8, hy / Math.max(0.3, uy) - 0.6);
  const tx = hx + ux * up,
    ty = hy + uy * up;
  let lamp = [0, 0];
  part(p, (l) => {
    const shx = sx(v, TA.B, lean(sh) + 0.3);
    if (behind) arm(l, shx, Y(sh - 0.4), hx, Y(hy), OWL[3], false, 1);
    l.line(R(hx - ux * butt - 0.5), R(Y(hy - uy * butt)), R(tx - 0.5), R(Y(ty)), PALEWOOD[2]);
    l.line(R(hx - 0.5) + out, R(Y(hy)), R(tx - 0.5) + out, R(Y(ty)), PALEWOOD[3]);
    lamp = crook(l, tx, Y(ty), ux, -uy, out);
    if (!behind) arm(l, shx, Y(sh - 0.4), hx, Y(hy), OWL[3], false, 1);
    l.set(R(hx - 0.5), R(Y(hy)), SKIN[2]);
  });
  part(
    p,
    (l) => {
      moonlight(l, lamp[0], lamp[1]);
      // (the cast's burst: a ring thrown off the light)
      if (st === 1)
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI * 2;
          const x = R(lamp[0] + Math.cos(ang) * 4),
            y = R(lamp[1] + Math.sin(ang) * 4);
          if (!p.has(x, y)) l.set(x, y, k & 1 ? MOON[3] : MOON[4]);
        }
    },
    null,
  );
}

/**
 * The crook at (x, y) in screen pixels, the staff pointing along (ux, uy), curling toward `out`: wide enough to hang
 * the light in its curve, so the hook keeps its outline round it.
 */
function crook(l: Pix, x: number, y: number, ux: number, uy: number, out: number) {
  let px = -uy,
    py = ux;
  if (px < 0 === out > 0) (px = -px), (py = -py);
  const at = (u: number, w: number, c: number) => l.set(R(x + ux * u + px * w - 0.5), R(y + uy * u + py * w), c);
  const beam: [number, number][] = [[0.8, 0], [1.8, 0], [2.8, 0.1], [3.7, 0.7], [4.3, 1.9], [4.5, 3.3], [4.3, 4.7], [3.6, 5.8], [2.6, 6.4]];
  beam.forEach(([u, w], i) => at(u, w, PALEWOOD[i < 2 ? 3 : i < 7 ? 4 : 3]));
  // a leaf off its knot (living wood: no tines, the antlers are the Warden's)
  at(4, -0.8, SPRIG[3]);
  at(4.6, -1.4, SPRIG[4]);
  return [R(x + ux * 0.6 + px * 3.8 - 0.5), R(y + uy * 0.6 + py * 3.8)];
}

/**
 * The light hung in the crook's curve: a 5 × 5 plus of moonlight, lavender at its heart, the corners empty. Uninked (a
 * light), always lit (no tell of mana, cast or rank), and sunk with the body in Shademeld like the crescent.
 */
function moonlight(l: Pix, cx: number, cy: number) {
  l.set(cx, cy, MOON_HEART);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    l.set(cx + dx, cy + dy, MOON[4]);
    l.set(cx + dx * 2, cy + dy * 2, MOON[3]);
  }
}

// (the joints a death bends at, rig.ts crumple: the hips and the top of the shoulders)
const painter = (paint: (a: Ask) => Pix, j: { hip: number; sh: number }): Painter => ({ w: W, h: H, foot: FOOT, paint, idle: 4, joints: { hip: j.hip, neck: j.sh + 0.6 } });
export const clauseDruid = painter(clause, CL);
export const sentinelFoot = painter(sentinel, SE);
export const talionDruid: Painter = { ...painter(talion, TA), w: TA_W, h: H + TA_SKY, foot: FOOT + TA_SKY };
