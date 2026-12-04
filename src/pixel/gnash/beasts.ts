/**
 * The Brotherhood's beasts (ART-BIBLE §2): broad, low, wider than tall, each carrying something industrial on its back.
 *
 * - The **Tusk Rider**: a bristle-backed war boar, tusks forward and a bronze chamfron on its brow, a team hide slung
 *   over its back, a Conscript up top with a bronze glaive. Sworn, it is the Stealth Boar (the same beast; its
 *   shimmer is drawn over it in the view, render/Looks.ts).
 * - The **Hogtillery**: a bigger boar under a timber cradle and a long bronze gun, its breech lit green, a gunner in
 *   goggles behind it.
 * - The **Flame Tankard**: a boar with a fat bronze cask of burning Bitterium slung across its back, hooped in iron, and
 *   a short spout hooked forward over its head, a pilot flame at the nozzle. No man on it: a round drum in profile and a
 *   broad bar head-on, where the Tusk Rider is a thin man upright and the Hogtillery a long gun.
 * - The **Mammoth Tusker**: the approved style frame (`frames/gnash.ts`) made a unit, its howdah narrowed so the beast
 *   is two thirds of the silhouette (the bible's production note): four bronze-banded tusks, wool to the feet, team
 *   drapes with the fist daubed on, twin Bitterium tubes over the brow.
 *
 * Painted in rig units: x forward from the beast's middle (profile) or to the viewer's right, y up from the ground.
 */
import { Pix, hash2 } from '../Pix';
import type { Ramp } from '../palette';
import { BITTER, BOAR, BONE, BRONZE, FIRE, GREY, HIDE, HOLLOW, SKIN, SOOT, STRAP, TEAM, UNIT_INK, ball, bar, column, plate, shag, shard, slab, tone, tusk } from './kit';
import { flare, headAt, puff, type Gear } from './folk';
import { BOB, type Ask, type Painter } from '../elms/rig';
import type { Beast } from './rig';

const r = Math.round;

function part(p: Pix, fn: (l: Pix) => void, ink: number | null = UNIT_INK) {
  const l = new Pix(p.w, p.h);
  fn(l);
  if (ink !== null) l.outline(ink);
  p.blit(l, 0, 0);
}

type XF = (x: number) => number;

interface Hog {
  w: number;
  h: number;
  foot: number;
  /** The boar's size over the Tusk Rider's. */
  k: number;
  load: 'rider' | 'gun' | 'sledge' | 'tankard';
  /** In profile, how far forward the boar stands of the sprite's middle (the Hogvester's sledge trails behind). */
  dx?: number;
}
// (the rider's canvas a few rows taller than the boar needs: head-on he sits on its back, over its head)
const RIDER: Hog = { w: 44, h: 38, foot: 34, k: 1.15, load: 'rider' };
const GUNHOG: Hog = { w: 48, h: 37, foot: 33, k: 1.3, load: 'gun' };
const HAULHOG: Hog = { w: 62, h: 40, foot: 34, k: 1.2, load: 'sledge', dx: 7.5 };
// (wide for the gout out of the spout; the boar stands a little back so the fire has room)
// (a smaller boar than the Hogtillery's under a cask wider than itself: a mushroom where the gun boar is a block)
const TANKHOG: Hog = { w: 56, h: 40, foot: 35, k: 1.1, load: 'tankard', dx: -2 };

/** A short boar's leg from the body (x0, y0) to the trotter at (x1, y1): 2 px, a dark cloven hoof. */
function hogLeg(l: Pix, X: XF, Y: XF, x0: number, y0: number, x1: number, y1: number, w: number, lit: number) {
  bar(l, r(X(x0) - w / 2), r(Y(y0)), r(X(x1) - w / 2), r(Y(y1)) - 1, w, BOAR[lit]);
  l.rect(r(X(x1) - w / 2), r(Y(y1)) - 1, w, 1, BOAR[0]);
}

/** How a beast stands beyond its walk and its attack: a beat of its idle (0..3), or struck and going down. */
interface Pose {
  idle?: number;
  fall?: boolean;
}

/**
 * Where the boar's head is carried, off its rest (rig units; x toward the viewer's right head-on, forward in
 * profile): tossed up in the wind-up, driven down to gore on the strike, flung aside after; dipped to snort at rest;
 * on the ground as it goes down.
 */
function headSet(a: Ask, o: Pose): { x: number; y: number } {
  if (o.fall) return { x: a.view === 'side' ? 0.6 : 0, y: -2.4 };
  if (o.idle === 2) return { x: 0, y: -0.7 };
  if (a.act !== 'attack') return { x: 0, y: 0 };
  const side = a.view === 'side';
  return [
    { x: side ? -0.4 : 0, y: 1 },
    { x: side ? 1 : 0, y: -1.2 },
    { x: side ? 0.4 : a.view === 'up' ? 1.4 : -1.4, y: 0.8 },
  ][a.i];
}

/** Breath snorted out of the snout at (x, y), in two puffs either side. */
function snort(l: Pix, x: number, y: number, dx: number) {
  for (const sd of dx ? [dx] : [-1, 1]) puff(l, x + sd * 2.4, y + 0.6, 1.6, 1.1);
}

// ---------------------------------------------------------------------------
// the boar in profile, facing right

function hogSide(h: Hog, a: Ask, o: Pose = {}): Pix {
  const p = new Pix(h.w, h.h);
  const k = h.k;
  const X = (x: number) => h.w / 2 + (x + (h.dx ?? 0)) * k,
    Y = (y: number) => h.foot - y * k;
  const walking = a.act === 'walk' && o.idle === undefined && !o.fall;
  const ph = (a.i * Math.PI) / 2;
  if (h.load === 'sledge') sledgeSide(p, a, X, Y, k);
  const bob = walking ? BOB[a.i] * 0.4 : 0;
  const reach = walking ? 1.8 : 0.4;
  const foot = (base: number, phase: number) => ({ x: base + Math.sin(phase) * reach, y: walking && Math.cos(phase) > 0.3 ? 0.8 : 0 });
  const hindN = foot(-5.2, ph),
    hindF = foot(-4, ph + Math.PI),
    // (going down, the forelegs fold under the chest)
    foreN = o.fall ? { x: 7.4, y: 1.4 } : foot(4.6, ph + Math.PI),
    foreF = o.fall ? { x: 8, y: 1.2 } : foot(5.8, ph);
  const by = 6.4 - bob - (o.fall ? 1.6 : 0);
  const hd = headSet(a, o);
  // the far legs, in shade
  part(p, (l) => {
    hogLeg(l, X, Y, -4, by - 2, hindF.x, hindF.y, 2, 0);
    hogLeg(l, X, Y, 5.6, by - 2, foreF.x, foreF.y, 2, 1);
  });
  // a short tail, curled (flicked up on the last beat of its idle)
  part(p, (l) => {
    const up = o.idle === 3 ? 1.2 : 0;
    l.set(r(X(-8.6)), r(Y(by + 1.6)), BOAR[2]);
    l.set(r(X(-9.4)), r(Y(by + 2.2 + up)), BOAR[2]);
    l.set(r(X(-9.8)), r(Y(by + 1.2 + up * 1.6)), BOAR[1]);
  });
  // the boar in one mass with its near legs: low rump, a long barrel, the great shoulder hump of a boar
  part(p, (l) => {
    ball(l, X(-4.6), Y(by), 4.6 * k, 3.6 * k, BOAR, -0.04);
    ball(l, X(0), Y(by + 0.2), 6.4 * k, 3.8 * k, BOAR, -0.02);
    ball(l, X(4), Y(by + 1), 4.2 * k, 4.4 * k, BOAR, 0.04);
    // the bristled ridge: a dark crest standing up along the spine from the hump back
    for (let x = r(X(-5)); x <= r(X(6)); x++) {
      let top = 0;
      while (top < l.h && !l.has(x, top)) top++;
      if (top >= l.h) continue;
      l.set(x, top, BOAR[0]);
      if (x >= r(X(-1)) && (x & 1)) l.set(x, top - 1, BOAR[0]);
      if (x >= r(X(1.5)) && x % 3 === 0) l.set(x, top - 2, BOAR[1]);
    }
    // a pale belly line
    for (let x = r(X(-5)); x <= r(X(4)); x++) {
      const y = r(Y(by - 3.4));
      if (l.has(x, y) && l.has(x, y - 1) && !l.has(x, y + 1)) l.set(x, y, BOAR[1]);
    }
    hogLeg(l, X, Y, -5.4, by - 1.6, hindN.x, hindN.y, r(2.4 * k), 2);
    hogLeg(l, X, Y, 4.4, by - 2, foreN.x, foreN.y, r(2.4 * k), 3);
  });
  // the team hide slung over the back, ragged at the hem, studded with bronze
  part(p, (l) => {
    const t = by + 3.8,
      b = by - 2.2;
    slab(l, [[X(-5), Y(t - 0.6)], [X(2.8), Y(t)], [X(3.2), Y(b + 0.8)], [X(1.6), Y(b)], [X(-0.6), Y(b + 0.8)], [X(-2.6), Y(b)], [X(-5.2), Y(b + 0.8)]], TEAM, 0.64, 0.4);
    for (let x = r(X(-4.4)); x <= X(2.4); x += 3) l.set(x, r(Y(t - 0.8)), BRONZE[4]);
  });
  // the head: a long wedge low and forward, a bronze chamfron on the brow, tusks curving up from the snout
  part(p, (l) => {
    const hx = 8.2 + hd.x,
      hy = by + 0.2 + hd.y;
    ball(l, X(hx), Y(hy), 3.2 * k, 2.8 * k, BOAR, 0.06);
    ball(l, X(hx + 2.8), Y(hy - 1.2), 2 * k, 1.5 * k, BOAR, 0.12);
    // the snout's flat disc
    l.rect(r(X(hx + 4.4)), r(Y(hy - 0.4)), 1, r(2 * k), BOAR[1]);
    l.set(r(X(hx + 4.4)), r(Y(hy - 1.4)), HOLLOW);
    // the ear, laid back
    l.set(r(X(hx - 2)), r(Y(hy + 3)), BOAR[3]);
    l.set(r(X(hx - 2.8)), r(Y(hy + 3.4)), BOAR[2]);
    l.set(r(X(hx - 3.4)), r(Y(hy + 3.6)), BOAR[1]);
    // the chamfron
    l.line(r(X(hx - 1.4)), r(Y(hy + 2.4)), r(X(hx + 2.4)), r(Y(hy + 0.6)), BRONZE[4]);
    l.line(r(X(hx - 1.4)), r(Y(hy + 1.6)), r(X(hx + 2.4)), r(Y(hy - 0.2)), BRONZE[2]);
    // a small mean eye under it
    l.set(r(X(hx + 0.4)), r(Y(hy + 0.4)), HOLLOW);
  });
  part(p, (l) => {
    const hx = 8.2 + hd.x,
      hy = by + 0.2 + hd.y;
    tusk(l, X(hx + 2.6), Y(hy - 2), X(hx + 6), Y(hy - 2.6), X(hx + 5.2), Y(hy + 2), 1.1 * k, []);
  });
  if (o.idle === 2) part(p, (l) => snort(l, X(8.2 + hd.x + 6.4), Y(by + hd.y - 1.4), 1), null);
  if (h.load === 'rider') riderSide(p, a, X, Y, by + 4, o);
  else if (h.load === 'gun') gunSide(p, a, X, Y, by + 4.2, k, o);
  else if (h.load === 'tankard') tankSide(p, a, X, Y, by + 3.4, k, o, hd);
  else collarSide(p, X, Y, by);
  return p;
}

/** The rider in profile: a Conscript in his helm, low on the boar, the glaive up before him. */
function riderSide(p: Pix, a: Ask, X: XF, Y: XF, seat: number, o: Pose) {
  const st = a.act === 'attack' ? a.i : -1;
  // (he rises in the stirrups to wind up and drops into the thrust)
  const sh = seat + 4.4 + (st === 0 ? 0.8 : st === 1 ? -0.6 : 0);
  // the leg down the flank, in front of the hide
  part(p, (l) => {
    bar(l, r(X(0)), r(Y(seat)), r(X(1.6)), r(Y(seat - 3)), 2, SOOT[2]);
    l.rect(r(X(1.4)), r(Y(seat - 3)), 3, 1, STRAP[1]);
  });
  part(p, (l) => {
    slab(l, [[X(-2), Y(seat)], [X(2.2), Y(seat)], [X(2.6), Y(sh - 0.4)], [X(1.6), Y(sh + 0.4)], [X(-1.6), Y(sh + 0.4)]], SOOT, 0.64, 0.3);
    // a team drape from the shoulder, streaming back
    slab(l, [[X(-1.6), Y(sh + 0.6)], [X(0.6), Y(sh + 0.4)], [X(-1.4), Y(seat + 1)], [X(-4.6), Y(seat + 0.4 + (a.act === 'walk' ? (a.i & 1) * 0.6 : 0))]], TEAM, 0.66, 0.35);
    l.line(r(X(-2)), r(Y(seat + 0.8)), r(X(2.2)), r(Y(seat + 0.8)), STRAP[0]);
  });
  headAt(p, 'helm', SKIN, 'side', X(0.6) + 0.5, Y(sh) + 1);
  // the glaive: held up before him, wound back over the head, thrust forward and down, followed through low; going
  // down, flung from his hand as he throws his arm up
  part(p, (l) => {
    const hand = o.fall ? { x: -0.6, y: sh + 3.6 } : st === 0 ? { x: -1, y: sh + 3 } : st === 1 ? { x: 5.4, y: sh - 0.4 } : st === 2 ? { x: 4.6, y: seat - 0.6 } : { x: 3.6, y: sh - 1.4 };
    const tip = o.fall ? { x: -9, y: sh + 4 } : st === 0 ? { x: -5, y: sh + 8 } : st === 1 ? { x: 13, y: sh - 2.4 } : st === 2 ? { x: 11, y: seat - 4 } : { x: 9, y: sh + 6 };
    const butt = { x: hand.x - (tip.x - hand.x) * 0.35, y: hand.y - (tip.y - hand.y) * 0.35 };
    l.line(r(X(butt.x)), r(Y(butt.y)), r(X(tip.x)), r(Y(tip.y)), STRAP[3]);
    blade(l, X(tip.x), Y(tip.y), X(hand.x), Y(hand.y));
    bar(l, r(X(1)), r(Y(sh - 0.6)), r(X(hand.x)), r(Y(hand.y)), 2, SOOT[3]);
    l.rect(r(X(hand.x)), r(Y(hand.y)), 2, 2, SKIN[2]);
  });
}

/** A glaive's bronze blade at the tip (tx, ty), pointing away from (fx, fy): a broad lit edge, three pixels long. */
function blade(l: Pix, tx: number, ty: number, fx: number, fy: number) {
  const d = Math.hypot(tx - fx, ty - fy) || 1;
  const ux = (tx - fx) / d,
    uy = (ty - fy) / d;
  for (let i = 0; i < 4; i++) {
    const x = tx - ux * i,
      y = ty - uy * i;
    l.set(r(x), r(y), i === 0 ? BONE[4] : BRONZE[4]);
    l.set(r(x - uy * 1.2), r(y + ux * 1.2), i < 3 ? BRONZE[2] : BRONZE[1]);
  }
}

/**
 * A wicker rack of shells slung on a flank, from x0 to x1 (pixels) and from its rim at `top` down to `bot`: woven
 * strap, a dark band, and the shells' bronze noses standing out of it, one lit Bitterium green.
 */
function shellRack(l: Pix, x0: number, x1: number, top: number, bot: number) {
  x0 = r(x0);
  x1 = r(x1);
  // (its lower half under a flap of the team's hide, laced to the wicker: the racks were a fifth of the load, and
  // undyed they drew the side's share under a tenth)
  const mid = r((top + bot) / 2);
  l.rect(x0, top, x1 - x0, bot - top, (x, y) => (y === top ? STRAP[3] : y > mid ? tone(TEAM, 0.62 - ((y - mid) / (bot - mid)) * 0.3, x, y) : (x + y) % 2 ? STRAP[2] : STRAP[1]));
  l.rect(x0, mid, x1 - x0, 1, STRAP[0]);
  for (let x = x0 + 1, n = 0; x < x1 - 1; x += 2, n++) {
    l.rect(x, top - 2, 2, 2, n === 1 ? BITTER[3] : BRONZE[3]);
    l.set(x, top - 2, n === 1 ? BITTER[4] : BRONZE[4]);
    l.set(x + 1, top - 3, n === 1 ? BITTER[2] : BRONZE[2]);
  }
}

/**
 * The Hogtillery's load in profile: a timber cradle strapped over the hide, a long bronze gun on it reaching past the
 * boar's head (aim, the flash and its smoke, the recoil), the breech lit green, a gunner in goggles behind it.
 */
function gunSide(p: Pix, a: Ask, X: XF, Y: XF, seat: number, k: number, o: Pose) {
  const st = a.act === 'attack' ? a.i : -1;
  const recoil = st === 2 ? -1.4 : 0;
  const up = st >= 0 && st < 2 ? 0.6 : 0;
  // the cradle: tarred timbers and a bronze band
  part(p, (l) => {
    slab(l, [[X(-5.6), Y(seat + 1)], [X(4.6), Y(seat + 1)], [X(4), Y(seat - 1.4)], [X(-5), Y(seat - 1.4)]], SOOT, 0.66, 0.3);
    for (let x = r(X(-5)); x <= X(4); x += 3) l.set(x, r(Y(seat)), SOOT[0]);
    l.line(r(X(-1)), r(Y(seat + 1)), r(X(-1)), r(Y(seat - 1.4)), BRONZE[3]);
  });
  // the shell rack slung over the haunch
  // (it settles a row as the boar breathes at rest, the shells knocking in it)
  const sag = o.idle !== undefined && o.idle & 2 ? 1 : 0;
  part(p, (l) => shellRack(l, X(-9.4), X(-5.4), r(Y(seat - 1)) + sag, r(Y(seat - 5)) + sag));
  // the gunner, behind the breech
  part(p, (l) => slab(l, [[X(-8), Y(seat)], [X(-5), Y(seat)], [X(-4.8), Y(seat + 3.2)], [X(-7.8), Y(seat + 3.4)]], SOOT, 0.62, 0.3));
  headAt(p, 'cap', SKIN, 'side', X(-6.4) + 0.5, Y(seat + 3.4) + 1);
  // the gun: a long barrel, bands, a muzzle ring; the breech a bronze bulb with a green slot
  part(p, (l) => {
    const y0 = seat + 2.4,
      x0 = -5 + recoil,
      x1 = 12.6 + recoil;
    const yAt = (x: number) => y0 + ((x - x0) / (x1 - x0)) * up * 2;
    for (let x = r(X(x0)); x <= r(X(x1)); x++) {
      const u = (x - X(x0)) / (X(x1) - X(x0));
      const yy = r(Y(yAt(x0 + u * (x1 - x0))));
      const thick = u < 0.3 ? 3 : 2;
      l.set(x, yy - 1, BRONZE[4]);
      for (let j = 0; j < thick; j++) l.set(x, yy + j, j === thick - 1 ? BRONZE[1] : BRONZE[2]);
    }
    const mx = r(X(x1)),
      my = r(Y(yAt(x1)));
    l.rect(mx, my - 2, 2, 4, (x, y) => (y === my - 2 ? BRONZE[4] : x === mx + 1 && y > my - 2 && y < my + 1 ? HOLLOW : BRONZE[3]));
    for (const bx of [x0 + 4, x0 + 9]) {
      const x = r(X(bx));
      l.set(x, r(Y(yAt(bx))) - 1, BRONZE[1]);
      l.set(x, r(Y(yAt(bx))), BRONZE[4]);
    }
    // the breech
    ball(l, X(x0 - 0.6), Y(y0 - 0.2), 1.8 * k, 2 * k, BRONZE, 0.1);
    // (the breech's slot pulses at rest, as the charge in it settles)
    l.set(r(X(x0 - 1.2)), r(Y(y0 - 0.2)), BITTER[st === 1 || o.idle === 1 ? 4 : 3]);
    l.set(r(X(x0 - 1.2)), r(Y(y0 - 0.2)) + 1, BITTER[2]);
    if (st === 1) {
      // the flash at the muzzle
      l.rect(mx + 2, my - 2, 2, 4, FIRE[2]);
      l.set(mx + 2, my - 1, FIRE[3]);
      l.set(mx + 2, my, FIRE[3]);
      l.set(mx + 4, my - 1, FIRE[1]);
      l.set(mx + 4, my + 1, FIRE[1]);
    }
    if (st === 2) {
      // smoke hanging at the muzzle after the shot
      l.ellipse(mx + 4, my - 1, 2.2, 1.8, (x, y) => (hash2(x, y, 3) < 0.25 ? null : y < my - 1 ? GREY[3] : GREY[2]));
    }
    // at rest, the last shot's smoke still curling out of the muzzle
    if (o.idle === 2 || o.idle === 3) puff(l, mx + 2, my - 3 - (o.idle - 2) * 2, 1.4, 1.2);
  });
  // the gunner's arm to the breech
  part(p, (l) => bar(l, r(X(-6)), r(Y(seat + 2)), r(X(-4.6 + recoil)), r(Y(seat + 1.2)), 2, SOOT[3]));
}

// ---------------------------------------------------------------------------
// the boar head-on and from behind
//
// The camera looks down on the field, so head-on the boar's head is nearest and lowest, under the rider, and its back
// runs away up the screen behind him; from behind, the haunches and the curled tail are at the foot and the head is
// beyond him, its ears and tusks showing either side. (Drawn as a box under the rider, the boar was lost head-on and
// from behind: only the rider showed.)

/** The boar's face and rump, the planes toward the camera head-on and from behind: a step lighter than its flanks, so the beast parts from the rider's dark coat. */
const FACE: Ramp = [0x2c221c, 0x44362c, 0x62503f, 0x806852, 0x9c846c];
/** A boar's snout disc: paler than its hide, so the face reads under the rider. */
const SNOUT: Ramp = [0x3a2a26, 0x5e463e, 0x846658, 0xa68472, 0xc4a28c];

function hogFront(h: Hog, a: Ask, back: boolean, o: Pose = {}): Pix {
  const p = new Pix(h.w, h.h);
  const k = h.k;
  const X = (x: number) => h.w / 2 + x * k,
    Y = (y: number) => h.foot - y * k;
  const walking = a.act === 'walk' && o.idle === undefined && !o.fall;
  const lift = (sd: number) => (walking && ((a.i === 1 && sd < 0) || (a.i === 3 && sd > 0)) ? 0.8 : 0);
  const by = 6.4 - (walking ? BOB[a.i] * 0.4 : 0) - (o.fall ? 1.6 : 0);
  const hd = headSet(a, o);
  if (h.load === 'sledge' && !back) sledgeEnd(p, a, X, Y, false);
  if (back) headBeyond(p, X, Y, by + hd.y, hd.x, k, o);
  // the far legs inside the near ones
  part(p, (l) => {
    for (const sd of [-1, 1]) hogLeg(l, X, Y, sd * 2, by - 2, sd * 2, lift(-sd) * 0.5, 2, 0);
  });
  // the back running away up the screen, its bristled ridge down the middle; the near legs in the mass
  part(p, (l) => {
    ball(l, X(0), Y(by + 2.4), 6.4 * k, 5 * k, BOAR, -0.12);
    for (let x = r(X(-3)); x <= r(X(3)); x++) {
      let top = 0;
      while (top < l.h && !l.has(x, top)) top++;
      if (top < l.h) l.set(x, top, BOAR[0]);
      if (top < l.h && Math.abs(x - X(0)) < 2) l.set(x, top - 1, BOAR[0]);
    }
    for (let y = r(Y(by + 7)); y <= r(Y(by + 1)); y++) if (l.has(r(X(0)), y)) l.set(r(X(0)) - 1, y, BOAR[1]);
    for (const sd of [-1, 1]) hogLeg(l, X, Y, sd * 4.4, by - 1.6, sd * (o.fall ? 5.4 : 4.6), o.fall ? 1 : lift(sd), r(2.4 * k), sd < 0 ? 3 : 2);
  });
  // the team hide down both flanks, hanging a step past the body
  part(p, (l) => {
    for (const sd of [-1, 1]) slab(l, [[X(sd * 2.6), Y(by + 5.8)], [X(sd * 6.6), Y(by + 4.2)], [X(sd * 7.4), Y(by - 2)], [X(sd * 5.8), Y(by - 1.2)], [X(sd * 4.4), Y(by - 2.2)], [X(sd * 3.4), Y(by - 0.6)]], TEAM, sd < 0 ? 0.7 : 0.5, 0.35);
    for (const sd of [-1, 1]) l.set(r(X(sd * 6.2)) - (sd > 0 ? 1 : 0), r(Y(by + 3.6)), BRONZE[4]);
  });
  if (back)
    part(p, (l) => {
      // the rump, one broad round lit from above, and the curled tail on it with its tuft (flicked on the last beat
      // at rest)
      ball(l, X(0), Y(by + 0.6), 5 * k, 3.8 * k, FACE, 0.16);
      const up = o.idle === 3 ? 1 : 0,
        tx = r(X(0)) - 1;
      l.set(tx, r(Y(by + 2.6)), FACE[1]);
      l.set(tx, r(Y(by + 3.4 + up)), FACE[3]);
      l.set(tx + 1, r(Y(by + 4.2 + up)), FACE[4]);
      l.set(tx, r(Y(by + 5 + up)), FACE[4]);
      l.set(tx - 1, r(Y(by + 4.4 + up)), FACE[3]);
      l.set(tx - 1, r(Y(by + 5.2 + up)), BOAR[0]);
    });
  if (h.load === 'rider') riderFront(p, a, X, Y, by + 6.6, back, o);
  else if (h.load === 'gun') gunFront(p, a, X, Y, by + 5, back, o);
  else if (h.load === 'tankard') tankFront(p, a, X, Y, by + 5, back, k, o);
  else if (back) sledgeEnd(p, a, X, Y, true);
  else collarFront(p, X, Y, by);
  if (!back) headOn(p, X, Y, by + hd.y, hd.x, k, o);
  return p;
}

/** The boar's head toward us, low under the rider: pricked ears, a wedge of a face, a broad pale snout, great tusks. */
function headOn(p: Pix, X: XF, Y: XF, by: number, hx: number, k: number, o: Pose) {
  const hy = by - 1.6;
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      const flick = o.idle === 3 && sd > 0 ? 0.8 : 0;
      l.poly([[X(hx + sd * 2.6), Y(hy + 4.6)], [X(hx + sd * 6.2), Y(hy + 6.4 + flick)], [X(hx + sd * 4.8), Y(hy + 2.6)]], FACE[sd < 0 ? 4 : 3]);
      l.set(r(X(hx + sd * 4.8)) - (sd > 0 ? 1 : 0), r(Y(hy + 4.4)), BOAR[1]);
    }
    // the face: broad under the ears, narrowing to the snout, lit from the upper left
    slab(l, [[X(hx - 3.6), Y(hy + 4.6)], [X(hx + 3.6), Y(hy + 4.6)], [X(hx + 3.4), Y(hy + 1.2)], [X(hx + 2.6), Y(hy - 1.4)], [X(hx - 2.6), Y(hy - 1.4)], [X(hx - 3.4), Y(hy + 1.2)]], FACE, 0.72, 0.4);
    // a crest of black bristle between the ears
    for (let x = r(X(hx - 1.6)); x <= r(X(hx + 1.6)); x++) l.set(x, r(Y(hy + 4.6)) - (x & 1), BOAR[0]);
    for (const sd of [-1, 1]) {
      const ex = r(X(hx + sd * 1.8)) - (sd > 0 ? 1 : 0),
        ey = r(Y(hy + 2.2));
      l.set(ex, ey, HOLLOW);
      l.set(ex + (sd < 0 ? -1 : 1), ey - 1, BOAR[1]);
    }
    ball(l, X(hx), Y(hy - 1.2), 2.8 * k, 1.8 * k, SNOUT, 0.5);
    l.set(r(X(hx)) - 2, r(Y(hy - 1.2)), HOLLOW);
    l.set(r(X(hx)) + 1, r(Y(hy - 1.2)), HOLLOW);
  });
  // the tusks hooking out of the jaw either side of the snout and up: the boar's mark at any size
  part(p, (l) => {
    for (const sd of [-1, 1]) tusk(l, X(hx + sd * 2.2), Y(hy - 2), X(hx + sd * 6.2), Y(hy - 2.6), X(hx + sd * 5.8), Y(hy + 2.2), 1.2 * k, []);
  });
  if (o.idle === 2) part(p, (l) => snort(l, X(hx), Y(hy - 3.2), 0), null);
}

/** From behind, the head beyond the rider: its crown and pricked ears, the tusks' tips out either side of him. */
function headBeyond(p: Pix, X: XF, Y: XF, by: number, hx: number, k: number, o: Pose) {
  const hy = by + 6.4;
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      const flick = o.idle === 3 && sd < 0 ? 0.8 : 0;
      l.poly([[X(hx + sd * 1.8), Y(hy + 1)], [X(hx + sd * 5), Y(hy + 3 + flick)], [X(hx + sd * 4), Y(hy - 0.6)]], BOAR[sd < 0 ? 2 : 1]);
    }
    ball(l, X(hx), Y(hy), 4 * k, 2.6 * k, BOAR, -0.1);
    for (let y = r(Y(hy + 2.2)); y <= r(Y(hy - 2)); y++) if (l.has(r(X(hx)), y)) l.set(r(X(hx)), y, BOAR[0]);
  });
  part(p, (l) => {
    for (const sd of [-1, 1]) tusk(l, X(hx + sd * 3.2), Y(hy - 1.4), X(hx + sd * 6.4), Y(hy - 1.6), X(hx + sd * 6.6), Y(hy + 1.8), 1 * k, []);
  });
}

function riderFront(p: Pix, a: Ask, X: XF, Y: XF, seat: number, back: boolean, o: Pose) {
  const st = a.act === 'attack' ? a.i : -1;
  // (he rises in the stirrups to wind up and drops into the blow)
  seat += st === 0 ? 0.8 : st === 1 ? -0.6 : 0;
  const sh = seat + 4.2;
  part(p, (l) => {
    if (back) slab(l, [[X(-2.6), Y(sh + 0.6)], [X(2.6), Y(sh + 0.6)], [X(3.6), Y(seat - 1.6)], [X(-3.6), Y(seat - 1.6)]], TEAM, 0.6, 0.4);
    slab(l, [[X(-2.6), Y(sh + 0.4)], [X(2.6), Y(sh + 0.4)], [X(2), Y(seat)], [X(-2), Y(seat)]], SOOT, back ? 0.5 : 0.64, 0.3);
    if (back) slab(l, [[X(-2.4), Y(sh + 0.6)], [X(2.4), Y(sh + 0.6)], [X(3), Y(seat - 0.6)], [X(-3), Y(seat - 0.6)]], TEAM, 0.6, 0.4);
    else slab(l, [[X(-2.4), Y(sh + 0.2)], [X(2.4), Y(sh + 0.2)], [X(2), Y(seat - 0.4)], [X(-2), Y(seat - 0.4)]], TEAM, 0.66, 0.3);
    for (const sd of [-1, 1]) {
      l.rect(r(X(sd * 2.6)) - (sd > 0 ? 2 : 0), r(Y(sh + 0.8)), 2, 2, BRONZE[3]);
      // the legs either side of the boar's back
      bar(l, r(X(sd * 3)) - (sd > 0 ? 1 : 0), r(Y(seat)), r(X(sd * 3.6)) - (sd > 0 ? 1 : 0), r(Y(seat - (back ? 1.6 : 2.6))), 2, SOOT[2]);
    }
  });
  // the glaive on the weapon side, raised; struck down across the boar's brow; going down, both arms flung up and
  // the glaive gone from his hand
  part(p, (l) => {
    const sd = back ? 1 : -1;
    if (o.fall) {
      for (const s of [-1, 1]) {
        bar(l, r(X(s * 2.6)) - (s > 0 ? 1 : 0), r(Y(sh - 0.6)), r(X(s * 5.4)) - (s > 0 ? 1 : 0), r(Y(sh + 3.8)), 2, SOOT[3]);
        l.rect(r(X(s * 5.4)) - (s > 0 ? 1 : 0), r(Y(sh + 3.8)) - 1, 2, 2, SKIN[2]);
      }
      l.line(r(X(-7)), r(Y(sh + 5)), r(X(3)), r(Y(sh + 7.6)), STRAP[3]);
      blade(l, X(4.4), Y(sh + 8), X(3), Y(sh + 7.6));
      return;
    }
    const hand = st === 1 ? { x: sd * 0.6, y: sh - 1.2 } : st === 2 ? { x: sd * 2, y: seat } : st === 0 ? { x: sd * 4, y: sh + 3 } : { x: sd * 4, y: sh };
    bar(l, r(X(sd * 2.6)) - (sd > 0 ? 1 : 0), r(Y(sh - 0.6)), r(X(hand.x)) - (sd > 0 ? 1 : 0), r(Y(hand.y)), 2, SOOT[3]);
    if (st === 1 || st === 2) {
      l.line(r(X(hand.x)), r(Y(hand.y)), r(X(hand.x - sd * 1)), r(Y(hand.y - 4)), STRAP[3]);
      blade(l, X(hand.x - sd * 1), Y(hand.y - 5), X(hand.x), Y(hand.y));
    } else {
      l.line(r(X(hand.x)), r(Y(hand.y - 3)), r(X(hand.x + sd * 0.6)), r(Y(hand.y + 6)), STRAP[3]);
      blade(l, X(hand.x + sd * 0.6), Y(hand.y + 7), X(hand.x), Y(hand.y));
    }
  });
  headAt(p, 'helm', SKIN, back ? 'up' : 'down', X(0), Y(sh) + 1);
}

function gunFront(p: Pix, a: Ask, X: XF, Y: XF, seat: number, back: boolean, o: Pose) {
  const st = a.act === 'attack' ? a.i : -1;
  // the shot shoves the whole load back: up the screen head-on, toward us from behind; the muzzle lifts to aim
  seat += st === 2 ? (back ? -1 : 1) : 0;
  const aim = st === 0 || st === 1 ? 0.8 : 0;
  // the cradle across the back, a team hide thrown over it and hanging to the boar's flanks (head-on and from
  // behind the boar's face and rump cover its own hides, and the side went with them)
  part(p, (l) => {
    slab(l, [[X(-4.4), Y(seat + 1)], [X(4.4), Y(seat + 1)], [X(4), Y(seat - 1.2)], [X(-4), Y(seat - 1.2)]], SOOT, 0.62, 0.3);
    slab(l, [[X(-5), Y(seat + 0.8)], [X(5), Y(seat + 0.8)], [X(5.8), Y(seat - 3.4)], [X(3), Y(seat - 2.6)], [X(0), Y(seat - 3.2)], [X(-3), Y(seat - 2.6)], [X(-5.8), Y(seat - 3.4)]], TEAM, 0.66, 0.3);
    for (const x of [-3.6, 0, 3.6]) l.set(r(X(x)), r(Y(seat + 0.2)), BRONZE[4]);
  });
  // a rack of shells slung on either flank, out past the boar: head-on and from behind the gun is one ring, and the
  // racks are what make the Hogtillery a broad low load where the Tusk Rider is a tall man on a boar
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      const xi = X(sd * 6.2),
        xo = X(sd * 9.6);
      const sag = o.idle !== undefined && (o.idle + (sd > 0 ? 1 : 0)) & 2 ? 1 : 0;
      shellRack(l, Math.min(xi, xo), Math.max(xi, xo), r(Y(seat + 0.6)) + sag, r(Y(seat - 5.6)) + sag);
    }
  });
  const gunner = () => {
    const gx = back ? -1.6 : 2.6,
      duck = st === 0 || st === 1 ? 1 : 0;
    part(p, (l) => slab(l, [[X(gx - 2), Y(seat + 4.6 - duck)], [X(gx + 2), Y(seat + 4.6 - duck)], [X(gx + 1.6), Y(seat + 1)], [X(gx - 1.6), Y(seat + 1)]], SOOT, 0.6, 0.3));
    headAt(p, 'cap', SKIN, back ? 'up' : 'down', X(gx), Y(seat + 4.6 - duck) + 1);
  };
  if (!back) gunner();
  // the gun: head-on its muzzle a bronze ring with a dark bore over the boar's brow, bursting into fire as it shoots;
  // from behind, the breech's green slot, the flash and the smoke beyond it
  part(p, (l) => {
    const cx = X(back ? 1.4 : -1.6),
      cy = Y(seat + (back ? 2.6 : 2.4) + aim);
    l.ellipse(cx, cy, 2.8, 2.8, (x, y, nx, ny) => {
      const d = nx * nx + ny * ny;
      if (back) return d < 0.3 ? BITTER[st === 1 || o.idle === 1 ? 4 : 3] : ny < 0 ? BRONZE[4] : BRONZE[2];
      return d < 0.35 ? HOLLOW : ny < -0.2 ? BRONZE[4] : nx > 0.3 ? BRONZE[1] : BRONZE[3];
    });
    if (st === 1) flare(l, cx, back ? Y(seat + 8) : cy, back ? 3 : 4.2, FIRE);
    if (st === 2) puff(l, cx + 1, back ? Y(seat + 9) : cy - 5, 3.6, 2.6);
    if (!back && (o.idle === 2 || o.idle === 3)) puff(l, cx, cy - 3 - (o.idle - 2) * 2, 1.4, 1.2);
  });
  if (back) gunner();
}

// ---------------------------------------------------------------------------
// the Flame Tankard's load: a squat bronze tankard of burning Bitterium on the boar's back, a spout over its head

/** The fire out of the nozzle at (x, y) (pixels), `dir` +1 to the right, by attack beat: a lick, the gout, the dregs. */
function gout(l: Pix, x: number, y: number, dir: number, beat: number) {
  if (beat === 0) return flare(l, x + dir * 1.5, y, 1.6, FIRE);
  if (beat === 2) {
    flare(l, x + dir * 2, y + 1, 1.4, FIRE);
    return puff(l, x + dir * 4, y - 2, 1.8, 1.4);
  }
  // the gout: a cone of fire widening away from the nozzle, white-hot at its root, ragged at its end
  for (let i = 1; i <= 11; i++) {
    const half = 0.6 + i * 0.32;
    for (let j = -r(half); j <= r(half); j++) {
      if (i > 8 && hash2(i, j, 9) < 0.35) continue;
      const edge = Math.abs(j) / (half + 0.5);
      l.set(r(x + dir * i), r(y + j + i * 0.12), FIRE[i < 3 ? 3 : edge > 0.7 ? 0 : edge > 0.35 ? 1 : 2]);
    }
  }
}

/** Iron hoops across a bronze body: every pixel of the body on row or column `at` darkened (`col`: a column). */
function hoop(l: Pix, at: number, col: boolean) {
  const n = col ? l.h : l.w;
  for (let i = 0; i < n; i++) {
    const x = col ? at : i,
      y = col ? i : at;
    if (l.has(x, y)) l.set(x, y, i % 2 ? SOOT[1] : SOOT[2]);
  }
}

/**
 * In profile: the tankard slung across the boar's back, a fat bronze cask seen end-on (a round drum on the shoulders,
 * where the Tusk Rider is a thin man upright and the Hogtillery a long gun), its iron hoop and bung, and a short spout
 * hooked forward and down over the boar's head.
 */
function tankSide(p: Pix, a: Ask, X: XF, Y: XF, seat: number, k: number, o: Pose, hd: { x: number; y: number }) {
  const st = a.act === 'attack' ? a.i : -1;
  // (it rocks forward into the gout and settles back)
  const lean = st === 1 ? 0.8 : st === 2 ? 0.3 : 0;
  // (at rest the load sways a row as the boar breathes, the fire in it knocking)
  const sag = o.idle !== undefined && o.idle & 2 ? 0.8 : 0;
  const cx = -2.2 + lean,
    cy = seat + 4 - sag,
    rad = 6;
  part(p, (l) => bar(l, r(X(-1)), r(Y(seat + 0.4)), r(X(-1.6)), r(Y(seat - 5)), 2, STRAP[1]));
  // the cask's end: a bronze disc lit from the upper left, an iron hoop round its rim, a bung, a green slot
  part(p, (l) => {
    l.ellipse(X(cx), Y(cy), rad * k, rad * k, (_x, _y, nx, ny) => {
      const d = nx * nx + ny * ny;
      if (d > 0.74) return d > 0.88 ? SOOT[2] : SOOT[1];
      return nx + ny < -0.5 ? BRONZE[4] : nx + ny > 0.6 ? BRONZE[1] : d < 0.06 ? BRONZE[1] : BRONZE[3];
    });
    l.rect(r(X(cx)) - 1, r(Y(cy)) - 1, 2, 2, BRONZE[0]);
    l.rect(r(X(cx + 1)), r(Y(cy - 3)), 2, 1, BITTER[st === 1 || o.idle === 1 ? 4 : 3]);
  });
  // a wisp of smoke out of the bung at rest
  if (o.idle === 2 || o.idle === 3) part(p, (l) => puff(l, X(cx - 1), Y(cy + rad + 1 + (o.idle! - 2) * 1.6), 1.4, 1.2), null);
  // the spout: out of the cask's front, hooked forward and down over the boar's brow, a bronze nozzle
  const nx = 9.4 + hd.x * 0.6 + lean,
    ny = seat + 3 + hd.y * 0.5;
  part(p, (l) => {
    bar(l, r(X(cx + rad - 0.6)), r(Y(cy + 1.6)), r(X(cx + rad + 2.4)), r(Y(cy + 2.4)), 2, BRONZE[3]);
    bar(l, r(X(cx + rad + 2.4)), r(Y(cy + 2.4)), r(X(nx)), r(Y(ny)), 2, BRONZE[2]);
    l.rect(r(X(nx)), r(Y(ny)) - 1, 2, 3, BRONZE[4]);
  });
  // the pilot flame at the nozzle, and the gout out of it
  part(p, (l) => {
    const fx = r(X(nx)) + 2,
      fy = r(Y(ny)) + 1;
    if (st >= 0) gout(l, fx, fy, 1, st);
    else if (o.idle !== undefined && o.idle !== 2) l.set(fx, fy, FIRE[o.idle & 1 ? 3 : 2]);
  }, null);
}

/** Head-on and from behind the cask lies broad across the boar's back, wider than the boar; the nozzle over its brow. */
function tankFront(p: Pix, a: Ask, X: XF, Y: XF, seat: number, back: boolean, k: number, o: Pose) {
  const st = a.act === 'attack' ? a.i : -1;
  const sag = o.idle !== undefined && o.idle & 2 ? 0.8 : 0;
  const cy = seat + 4.2 + (st === 1 ? -0.6 : 0) - sag,
    hw = 15;
  part(p, (l) => {
    // the cask's long side, out past the boar's flanks either way: rounded ends, lit along its top, iron hoops near
    // each end and at the middle (head-on and from behind it is a broad bar over the beast, the Tankard's mark)
    l.ellipse(X(0), Y(cy), hw * k, 4 * k, (_x, _y, nx, ny) => (ny < -0.45 ? BRONZE[4] : ny > 0.5 ? BRONZE[1] : Math.abs(nx) > 0.8 ? BRONZE[2] : BRONZE[3]));
    for (const hx of [-9.4, 0, 9.4]) hoop(l, r(X(hx)), true);
    l.rect(r(X(0)) - 1, r(Y(cy + 2.4)), 2, 1, back ? BITTER[st === 1 || o.idle === 1 ? 4 : 3] : BRONZE[0]);
  });
  if (back)
    // from behind, the gout bursts out beyond the cask and its smoke hangs over it
    return part(p, (l) => {
      if (st === 0) flare(l, X(0), Y(cy + 5), 1.6, FIRE);
      if (st === 1) flare(l, X(0), Y(cy + 6), 4, FIRE);
      if (st === 2) puff(l, X(0.6), Y(cy + 7), 3, 2.2);
      if (o.idle === 2 || o.idle === 3) puff(l, X(0), Y(cy + 4.4 + (o.idle - 2) * 1.6), 1.4, 1.2);
    }, null);
  // the nozzle low over the boar's brow, its pilot flame, the gout coming at us
  part(p, (l) => {
    const cx = X(0),
      ny = Y(seat - 0.4);
    l.line(r(cx), r(Y(cy - 2)), r(cx), r(ny), BRONZE[3]);
    l.ellipse(cx, ny, 1.6 * k, 1.6 * k, (_x, _y, nx, ny2) => (nx * nx + ny2 * ny2 < 0.3 ? HOLLOW : BRONZE[4]));
    if (st === 0) flare(l, cx, ny, 2, FIRE);
    if (st === 1) flare(l, cx, ny + 1, 4.4, FIRE);
    if (st === 2) puff(l, cx, ny - 4, 2.4, 1.8);
    if (st < 0 && o.idle !== undefined && o.idle !== 2) l.set(r(cx), r(ny), FIRE[o.idle & 1 ? 3 : 2]);
  });
}

// ---------------------------------------------------------------------------
// the Hogvester's sledge: a riveted iron hopper on runners, heaped with Bitterium, dragged on chains

const IRON: Ramp = [0x1c1d20, 0x32343a, 0x4a4d54, 0x666a72, 0x8a8e96];

/** The heap: shards standing out of the hopper (pixel coordinates, `by` the rim), one glinting as the work goes on. */
function heap(l: Pix, x0: number, x1: number, by: number, tall: number, glint: number) {
  const n = Math.max(3, Math.round((x1 - x0) / 2.6));
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + 0.5) / n) * (x1 - x0);
    const hh = tall * (0.55 + hash2(i, 7, 3) * 0.45) * (i === 0 || i === n - 1 ? 0.6 : 1);
    shard(l, r(x), by, r(hh), 3 + (i % 2), (hash2(i, 2, 5) - 0.5) * 2);
  }
  if (glint >= 0) l.set(r(x0 + ((glint % n) + 0.5) * ((x1 - x0) / n)), by - r(tall * 0.7), BITTER[4]);
}

/** In profile, behind the boar: the chains from its collar, the hopper on its curled runners, the heap. */
function sledgeSide(p: Pix, a: Ask, X: XF, Y: XF, k: number) {
  const glint = a.act === 'attack' ? a.i : a.act === 'walk' ? -1 : 0;
  part(p, (l) => {
    for (const [y0, y1] of [[4.2, 9.2], [2.6, 6.4]] as const) l.line(r(X(-14)), r(Y(y0)), r(X(3)), r(Y(y1)), IRON[3]);
  }, null);
  part(p, (l) => {
    // runners, curled up at the front
    l.line(r(X(-26)), r(Y(0.4)), r(X(-14.4)), r(Y(0.4)), IRON[1]);
    l.line(r(X(-14.4)), r(Y(0.4)), r(X(-13)), r(Y(2)), IRON[2]);
    // the hopper, wider at the mouth, rivets along a lit rim
    slab(l, [[X(-26), Y(8.4)], [X(-13.6), Y(8.4)], [X(-14.6), Y(1.6)], [X(-25), Y(1.6)]], IRON, 0.56, 0.4);
    for (let x = r(X(-25.4)); x <= r(X(-14.2)); x++) l.set(x, r(Y(8.4)), x % 3 ? IRON[4] : BRONZE[4]);
    for (const bx of [-19, -14.6]) l.line(r(X(bx)), r(Y(8)), r(X(bx)), r(Y(2)), IRON[1]);
    // the hopper's side painted in the team's colour between its ribs, the people's mark on its one big plane
    l.poly([[X(-25), Y(7.4)], [X(-19.6), Y(7.4)], [X(-19.6), Y(2.8)], [X(-24.4), Y(2.8)]], (x, y) => tone(TEAM, 0.66 - (y - Y(7.4)) * 0.05, x, y));
    heap(l, X(-25.4), X(-14.4), r(Y(8.4)) - 1, 7 * k, glint);
  });
}

/** Head-on the heap shows over the boar's back; from behind the hopper's tail-board stands in front of it. */
function sledgeEnd(p: Pix, a: Ask, X: XF, Y: XF, near: boolean) {
  const glint = a.act === 'attack' ? a.i : -1;
  part(p, (l) => {
    const lo = near ? -3.4 : 7,
      hi = near ? 2.6 : 13;
    slab(l, [[X(-7.4), Y(hi)], [X(7.4), Y(hi)], [X(6.4), Y(lo)], [X(-6.4), Y(lo)]], IRON, 0.6, 0.4);
    for (let x = r(X(-7)); x <= r(X(7)); x++) l.set(x, r(Y(hi)), x % 3 ? IRON[4] : BRONZE[4]);
    if (near) {
      for (const bx of [-3, 3]) l.line(r(X(bx)), r(Y(hi - 0.4)), r(X(bx)), r(Y(lo + 0.4)), IRON[1]);
      l.poly([[X(-2.4), Y(hi - 1)], [X(2.4), Y(hi - 1)], [X(2.4), Y(lo + 1)], [X(-2.4), Y(lo + 1)]], (x, y) => tone(TEAM, 0.68 - (y - Y(hi)) * 0.05, x, y));
      for (const sd of [-1, 1]) l.line(r(X(sd * 7.4)), r(Y(lo - 0.4)), r(X(sd * 6.6)), r(Y(lo - 0.4)), IRON[1]);
    }
    heap(l, X(-6.6), X(6.6), r(Y(hi)) - 1, near ? 4 : 7, glint);
  });
}

/** The collar the chains hang from: a bronze yoke over the hump. */
function collarSide(p: Pix, X: XF, Y: XF, by: number) {
  part(p, (l) => {
    bar(l, r(X(2.4)), r(Y(by + 4.4)), r(X(3.6)), r(Y(by - 1.8)), 2, BRONZE[3]);
    l.set(r(X(2.4)), r(Y(by + 4.4)), BRONZE[4]);
    l.set(r(X(3.4)), r(Y(by + 1)), IRON[4]);
  });
}

function collarFront(p: Pix, X: XF, Y: XF, by: number) {
  part(p, (l) => {
    l.rect(r(X(-4.6)), r(Y(by + 3.6)), r(X(4.6)) - r(X(-4.6)), 2, (x) => (x % 3 ? BRONZE[3] : BRONZE[4]));
    for (const sd of [-1, 1]) l.set(r(X(sd * 4.6)) - (sd > 0 ? 1 : 0), r(Y(by + 2.6)), IRON[4]);
  });
}

const hogPaint = (h: Hog, a: Ask, o: Pose = {}) => (a.view === 'side' ? hogSide(h, a, o) : hogFront(h, a, a.view === 'up', o));
/** A boar painter: at rest it snorts and flicks its tail; struck, it goes down onto its folded forelegs first. */
const hogPainter = (h: Hog): Beast => ({
  w: h.w,
  h: h.h,
  foot: h.foot,
  beast: true,
  idle: 4,
  // (at rest it stands as on the walk's first step, its own beats laid over)
  paint: (a) => (a.act === 'idle' ? hogPaint(h, { ...a, act: 'walk' }, { idle: a.i }) : hogPaint(h, a)),
  fall: (a) => hogPaint(h, a, { fall: true }),
});
export const tuskRider = hogPainter(RIDER);
export const hogtillery = hogPainter(GUNHOG);
export const hogvester = hogPainter(HAULHOG);
export const flameTankard = hogPainter(TANKHOG);

// ---------------------------------------------------------------------------
// the Mammoth Tusker

/**
 * The style frame's beast drawn half again its size (at it, the Tusker stood a Tusk Rider and a half and was lost in a
 * fight): the rig units below are the style frame's, scaled by `K` as they are painted, so every form stays round and
 * every pixel one texel.
 */
const K = 1.5;
const MW = 78,
  MH = 86,
  MF = 82;
const k = (v: number) => v * K;
/** A detail `s` style-frame pixels square at (x, y), scaled. */
const dot = (l: Pix, x: number, y: number, c: number, s = 1) => l.rect(r(x), r(y), Math.max(1, r(s * K)), Math.max(1, r(s * K)), c);
/** A tube from (x0, y0) to (x1, y1), one style-frame pixel thick. */
const tube = (l: Pix, x0: number, y0: number, x1: number, y1: number, c: number) => {
  for (let d = 0; d < Math.max(1, r(K)); d++) l.line(r(x0), r(y0) + d, r(x1), r(y1) + d, c);
};

/** A pillar leg from the body down to the ground: wool to the knee, a bone-nailed foot. */
function mLeg(l: Pix, cx: number, y0: number, by: number, hw: number, dark: number) {
  column(l, cx, y0, by - 1, (t) => hw * (1 - t * 0.12), HIDE, -dark);
  for (let x = r(cx - hw); x <= r(cx + hw); x++) l.set(x, by, x % 3 === 0 ? BONE[2] : HIDE[0]);
  for (let x = r(cx - hw - 1); x <= r(cx + hw + 1); x++) if (hash2(x, 1, cx) < 0.7) l.set(x, r(y0 + k(3) + hash2(x, 2, cx) * k(2)), HIDE[1]);
}

/**
 * The war standard over the howdah: a bone pole lashed to its back corner with a ragged team pennant streaming from it,
 * the Gnash fist daubed on, a tusk crowning the pole. No other unit carries one: it marks the Tusker over a melee.
 */
function standard(l: Pix, x: number, y: number, h: number, dir: number, wave: number) {
  const top = y - h;
  tube(l, x, y, x, top, BONE[2]);
  l.line(r(x) + 1, r(y), r(x) + 1, r(top), BONE[1]);
  const fw = k(9) * dir,
    fh = k(6);
  const w = wave * K;
  slab(l, [[x + dir, top + k(1)], [x + fw * 0.55, top + k(1) + w * 0.5], [x + fw, top + k(2) + w], [x + fw * 0.8, top + fh * 0.6 + w], [x + fw, top + fh + w], [x + fw * 0.45, top + fh - k(0.5) + w * 0.5], [x + dir, top + fh]], TEAM, 0.72, 0.35);
  dot(l, x + fw * 0.4 - (dir < 0 ? k(2) : 0), top + k(2.5) + w * 0.4, BONE[3], 2);
  tusk(l, x, top + k(1), x + dir * k(1), top - k(3), x + dir * k(3), top - k(4), k(1.1), [0.4]);
}

/** The Tusker in profile, facing right: the style frame's beast, its howdah narrowed and set back on the hump. */
function mammothSide(a: Ask): Pix {
  const p = new Pix(MW, MH);
  const ox = 4;
  const walking = a.act === 'walk';
  const st = a.act === 'attack' ? a.i : -1;
  const bob = walking ? BOB[a.i] : 0;
  const sw = walking ? [0, 1.5, 0, -1.5][a.i] : 0;
  const X = (x: number) => ox + x * K,
    Y = (y: number) => MF - (39 - y) * K + bob;
  const lift = (i: number) => (walking && a.i === i ? 1 : 0);
  // the far legs, in shade
  part(p, (l) => {
    mLeg(l, X(10 - sw), Y(30), MF - lift(3), k(2.4), 0.3);
    mLeg(l, X(26 + sw), Y(30), MF - lift(1), k(2.4), 0.3);
  });
  // the body: the shoulder hump high, the back sloping to the rump; wool hanging in a skirt
  part(p, (l) => {
    ball(l, X(16), Y(25), k(11), k(8.5), HIDE, 0.06);
    ball(l, X(26), Y(21), k(9), k(10), HIDE, 0.12);
    for (let x = r(X(6)); x <= r(X(34)); x++) {
      const top = r(Y(28));
      if (!l.has(x, top)) continue;
      shag(l, x, x, top, k(4) + r(hash2(x, 3, 1) * k(3)), HIDE, 2);
    }
    for (let x = 7; x < 34; x += 1.5) l.line(r(X(x)), r(Y(22 + (r(x * 2) % 3))), r(X(x + (r(x * 2) % 4 === 0 ? 1 : 0))), r(Y(31)), HIDE[1]);
  });
  // the near legs under the skirt
  part(p, (l) => {
    mLeg(l, X(13 + sw), Y(33), MF - lift(1), k(3), 0);
    mLeg(l, X(29 - sw), Y(33), MF - lift(3), k(3), 0.05);
  });
  // the sack of crystal slung behind
  part(p, (l) => {
    ball(l, X(7), Y(19), k(3.5), k(4), SOOT, 0.2);
    for (const [x, y, hh] of [[5, 15, 3], [7, 14, 4], [9, 16, 2]] as const) {
      l.rect(r(X(x)), r(Y(y)), r(K), r(k(hh)), BITTER[2]);
      dot(l, X(x), Y(y), BITTER[4]);
    }
  });
  // the war standard at the howdah's back corner, streaming back
  part(p, (l) => standard(l, X(14.6), Y(8), k(10), -1, walking ? [0, 1, 0, -1][a.i] : 0));
  // the howdah: narrower and set on the hump, a soot-timber box under a bronze rim, spiked with bone
  part(p, (l) => {
    slab(l, [[X(15), Y(8)], [X(25), Y(8)], [X(25.6), Y(18)], [X(14.4), Y(18)]], SOOT, 0.62, 0.45);
    slab(l, [[X(14), Y(6)], [X(26), Y(6)], [X(26), Y(9)], [X(14), Y(9)]], BRONZE, 0.72, 0.2);
    for (let x = 16; x < 24; x += 4) {
      l.rect(r(X(x)), r(Y(11)), r(k(3)), r(k(5)), BRONZE[1]);
      dot(l, X(x), Y(11), BRONZE[3]);
      dot(l, X(x + 1), Y(13), HOLLOW);
    }
    for (const x of [14, 18, 22, 26]) {
      dot(l, X(x), Y(5), BONE[3]);
      dot(l, X(x), Y(4), BONE[4]);
    }
  });
  // the head: a high domed skull, low and forward, the trunk swinging
  part(p, (l) => {
    ball(l, X(36), Y(22), k(6), k(7), HIDE, 0.12);
    ball(l, X(36), Y(16), k(4.5), k(4), HIDE, 0.22);
    const tw = st === 1 ? 2 : walking ? [0, 0.6, 0, -0.6][a.i] : 0;
    column(l, X(38.5), Y(25), Y(36), (t) => k(1.9 - t * 0.8), HIDE, 0);
    dot(l, X(39 + tw), Y(37), HIDE[2]);
    dot(l, X(40 + tw), Y(36), HIDE[2]);
    slab(l, [[X(31), Y(16)], [X(39), Y(15)], [X(40), Y(19)], [X(32), Y(19)]], BRONZE, 0.7, 0.3);
    dot(l, X(37), Y(21), HOLLOW);
    dot(l, X(37), Y(20), BITTER[3]);
  });
  // the lesser tusks, then the great
  part(p, (l) => {
    tusk(l, X(36), Y(28), X(40), Y(33), X(43), Y(29), k(1.4), [0.5]);
    tusk(l, X(34), Y(28), X(37), Y(33), X(40), Y(31), k(1.1), []);
  });
  part(p, (l) => tusk(l, X(37), Y(27), X(45), Y(33), X(44), Y(21), k(2), [0.35, 0.6]));
  // team hides slung from the howdah down the flank, ragged, the Gnash fist daubed on in bone
  part(p, (l) => {
    slab(l, [[X(12), Y(16)], [X(27), Y(16)], [X(27), Y(24)], [X(24), Y(27)], [X(21), Y(24)], [X(17), Y(27)], [X(14), Y(24)], [X(12), Y(26)]], TEAM, 0.75, 0.5);
    for (let x = 13; x < 27; x += 3) dot(l, X(x), Y(17), BRONZE[3]);
    dot(l, X(18), Y(19), BONE[2], 3);
    dot(l, X(21), Y(19), BONE[3]);
    dot(l, X(18), Y(22), BONE[1]);
  });
  // the twin tubes over the brow, green at each breech, a flash at the mouths as they fire
  part(p, (l) => {
    const kick = st === 2 ? -1 : 0;
    tube(l, X(24 + kick), Y(7), X(34 + kick), Y(5), BRONZE[2]);
    tube(l, X(24 + kick), Y(8), X(34 + kick), Y(6), BRONZE[0]);
    tube(l, X(24 + kick), Y(11), X(35 + kick), Y(9), BRONZE[2]);
    tube(l, X(24 + kick), Y(12), X(35 + kick), Y(10), BRONZE[0]);
    l.rect(r(X(34 + kick)), r(Y(4)), r(k(2)), r(k(3)), BRONZE[3]);
    l.rect(r(X(35 + kick)), r(Y(8)), r(k(2)), r(k(3)), BRONZE[3]);
    dot(l, X(36 + kick), Y(5), BITTER[4]);
    dot(l, X(37 + kick), Y(9), BITTER[4]);
    dot(l, X(23), Y(7), BITTER[3]);
    dot(l, X(23), Y(11), BITTER[3]);
    if (st === 1)
      for (const [x, y] of [[38, 5], [39, 9]]) {
        l.rect(r(X(x)), r(Y(y) - K), r(k(2)), r(k(3)), FIRE[2]);
        dot(l, X(x), Y(y), FIRE[3]);
        dot(l, X(x + 2), Y(y), BITTER[3]);
      }
  });
  return p;
}

/** The Tusker head-on (`back` false) or from behind: a wall of wool on pillar legs, four tusks, the howdah over it. */
function mammothFront(a: Ask, back: boolean): Pix {
  const p = new Pix(MW, MH);
  const walking = a.act === 'walk';
  const st = a.act === 'attack' ? a.i : -1;
  const bob = walking ? BOB[a.i] : 0;
  const cx = MW / 2;
  const X = (x: number) => cx + x * K,
    Y = (y: number) => MF - y * K + bob;
  const lift = (sd: number) => (walking && ((a.i === 1 && sd < 0) || (a.i === 3 && sd > 0)) ? 1 : 0);
  const wave = walking ? [0, 1, 0, -1][a.i] : 0;
  // the war standard behind the howdah head-on; from behind it is drawn over the howdah below
  if (!back) part(p, (l) => standard(l, X(5.4), Y(40), k(9), 1, wave));
  // the far legs, then the body, the near legs in front
  part(p, (l) => {
    for (const sd of [-1, 1]) mLeg(l, X(sd * 6), Y(14), MF - lift(-sd), k(2.6), 0.3);
  });
  part(p, (l) => {
    ball(l, X(0), Y(27), k(10), k(6), HIDE, 0.06);
    ball(l, X(0), Y(20), k(15.4), k(10), HIDE, 0.08);
    shag(l, X(-14), X(14), r(Y(12)), k(5), HIDE, 4);
    for (let x = -13; x <= 13; x += 1.5) l.line(r(X(x)), r(Y(23 - Math.abs(x) * 0.25)), r(X(x + (r(x * 2) % 4 === 0 ? 1 : 0))), r(Y(12)), HIDE[1]);
  });
  part(p, (l) => {
    for (const sd of [-1, 1]) mLeg(l, X(sd * 10.4), Y(12), MF - lift(sd), k(3.4), sd < 0 ? 0 : 0.08);
  });
  // team drapes down both flanks from the howdah
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      slab(l, [[X(sd * 6), Y(32)], [X(sd * 14.6), Y(29)], [X(sd * 16.8), Y(19)], [X(sd * 14), Y(17)], [X(sd * 11.4), Y(19.6)], [X(sd * 8.4), Y(18.4)]], TEAM, sd < 0 ? 0.74 : 0.5, 0.45);
      if (back) {
        dot(l, X(sd * 11) - K, Y(25), BONE[2], 3);
        dot(l, X(sd * 11) + K, Y(25), BONE[3]);
      }
    }
  });
  // the howdah: a narrow soot box, bronze-rimmed, bone spikes
  part(p, (l) => {
    slab(l, [[X(-6.4), Y(39)], [X(6.4), Y(39)], [X(6.8), Y(32)], [X(-6.8), Y(32)]], SOOT, 0.6, 0.4);
    slab(l, [[X(-7.4), Y(41)], [X(7.4), Y(41)], [X(7.4), Y(38.4)], [X(-7.4), Y(38.4)]], BRONZE, 0.7, 0.2);
    for (const x of [-7, -3, 2, 6]) {
      dot(l, X(x), Y(42), BONE[3]);
      dot(l, X(x), Y(43), BONE[4]);
    }
  });
  if (back) part(p, (l) => standard(l, X(-5.4), Y(38), k(11), -1, wave));
  if (!back) {
    // the twin tubes' mouths over the brow, green-lit inside, flashing
    part(p, (l) => {
      for (const sd of [-1, 1]) {
        const tx = X(sd * 3.6),
          ty = Y(36);
        l.ellipse(tx, ty, k(2), k(2), (x, y, nx, ny) => (nx * nx + ny * ny < 0.35 ? (st === 1 ? FIRE[3] : HOLLOW) : ny < 0 ? BRONZE[4] : BRONZE[2]));
        if (st === 1) dot(l, tx - (sd > 0 ? 0 : K), ty - k(3), FIRE[2]);
      }
    });
    // the head: a domed skull under a bronze brow plate, eyes lit, the trunk down the middle
    part(p, (l) => {
      ball(l, X(0), Y(24.6), k(8.2), k(7.4), HIDE, 0.12);
      ball(l, X(0), Y(30.4), k(5.6), k(3.6), HIDE, 0.2);
      // a team caparison down the brow under the plate, the eyes through it: head-on the brow is the beast's biggest plane
      slab(l, [[X(-6), Y(31)], [X(6), Y(31)], [X(5.4), Y(24.6)], [X(0), Y(22.6)], [X(-5.4), Y(24.6)]], TEAM, 0.72, 0.45);
      slab(l, [[X(-5), Y(31)], [X(5), Y(31)], [X(4), Y(27.6)], [X(-4), Y(27.6)]], BRONZE, 0.7, 0.3);
      for (const sd of [-1, 1]) {
        dot(l, X(sd * 3.4) - (sd > 0 ? K : 0), Y(26.4), HOLLOW);
        dot(l, X(sd * 3.4) - (sd > 0 ? K : 0), Y(25.4), HIDE[3]);
        // the ears, flat fans of wool
        ball(l, X(sd * 9.4), Y(24.4), k(3.6), k(5.2), HIDE, sd < 0 ? 0.1 : -0.1);
        for (let j = -3; j <= 3; j += 1.5) l.set(r(X(sd * (9.4 + 1.6))), r(Y(24.4 + j)), HIDE[0]);
      }
      const tw = st === 1 ? 1 : walking ? [0, 0.6, 0, -0.6][a.i] : 0;
      column(l, X(tw * 0.5), Y(22), Y(9), (t) => k(2.2 - t * 0.9), HIDE, 0.05);
      dot(l, X(tw), Y(8), HIDE[2]);
    });
    // head-on the ears hide the flank drapes: their outer edges hang clear, past the ears, so the team still shows
    part(p, (l) => {
      for (const sd of [-1, 1]) slab(l, [[X(sd * 12.4), Y(30.4)], [X(sd * 15), Y(29)], [X(sd * 16.8), Y(19)], [X(sd * 14.4), Y(17.4)], [X(sd * 12.6), Y(19.4)]], TEAM, sd < 0 ? 0.74 : 0.5, 0.45);
    });
    // the four tusks: two lesser inside, two great sweeping out and up
    part(p, (l) => {
      for (const sd of [-1, 1]) tusk(l, X(sd * 2.4), Y(21), X(sd * 5), Y(13), X(sd * 7.4), Y(16), k(1.1), []);
    });
    part(p, (l) => {
      for (const sd of [-1, 1]) tusk(l, X(sd * 3.8), Y(20.6), X(sd * 12.6), Y(8), X(sd * 15.6), Y(26), k(1.9), [0.35, 0.6]);
    });
  } else
    part(p, (l) => {
      // the rump's tail, a wool tassel; the sack of crystal on the howdah's back
      column(l, X(0), Y(24), Y(14), k(0.8), HIDE, 0);
      shag(l, X(-1), X(1), r(Y(14)), k(3), HIDE, 6);
      ball(l, X(0), Y(31), k(3.4), k(3), SOOT, 0.2);
      for (const [x, hh] of [[-1.5, 3], [0, 4], [1.5, 2]] as const) {
        l.rect(r(X(x)), r(Y(33 + hh)), r(K), r(k(hh)), BITTER[2]);
        dot(l, X(x), Y(33 + hh), BITTER[4]);
      }
      // the tubes' breeches, lit green
      for (const sd of [-1, 1]) {
        dot(l, X(sd * 3.6) - K, Y(40), BRONZE[3], 2);
        dot(l, X(sd * 3.6) - (sd > 0 ? 0 : K), Y(40), BITTER[st === 1 ? 4 : 3]);
      }
    });
  return p;
}

export const mammoth: Painter = { w: MW, h: MH, foot: MF, beast: true, paint: (a) => (a.view === 'side' ? mammothSide(a) : mammothFront(a, a.view === 'up')) };

void (GREY as Ramp);
void plate;
void ({} as Gear);
