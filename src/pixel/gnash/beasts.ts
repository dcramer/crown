/**
 * The Brotherhood's beasts (ART-BIBLE §2): broad, low, wider than tall, each carrying something industrial on its back.
 *
 * - The **Tusk Rider**: a bristle-backed war boar, tusks forward and a bronze chamfron on its brow, a team hide slung
 *   over its back, a Conscript up top with a bronze glaive. Sworn, it is the Stealth Boar (the same beast; its
 *   shimmer is drawn over it in the view, render/Looks.ts).
 * - The **Hogtillery**: a bigger boar under a timber cradle and a long bronze gun, its breech lit green, a gunner in
 *   goggles behind it.
 * - The **Mammoth Tusker**: the approved style frame (`frames/gnash.ts`) made a unit, its howdah narrowed so the beast
 *   is two thirds of the silhouette (the bible's production note): four bronze-banded tusks, wool to the feet, team
 *   drapes with the fist daubed on, twin Bitterium tubes over the brow.
 *
 * Painted in rig units: x forward from the beast's middle (profile) or to the viewer's right, y up from the ground.
 */
import { Pix, hash2 } from '../Pix';
import type { Ramp } from '../palette';
import { BITTER, BOAR, BONE, BRONZE, FIRE, GREY, HIDE, HOLLOW, SKIN, SOOT, STRAP, TEAM, UNIT_INK, ball, bar, column, plate, shag, shard, slab, tone, tusk } from './kit';
import { headAt, type Gear } from './folk';
import { BOB, type Ask, type Painter } from '../elms/rig';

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
  load: 'rider' | 'gun' | 'sledge';
  /** In profile, how far forward the boar stands of the sprite's middle (the Hogvester's sledge trails behind). */
  dx?: number;
}
const RIDER: Hog = { w: 44, h: 34, foot: 30, k: 1.15, load: 'rider' };
const GUNHOG: Hog = { w: 48, h: 37, foot: 33, k: 1.3, load: 'gun' };
const HAULHOG: Hog = { w: 62, h: 40, foot: 34, k: 1.2, load: 'sledge', dx: 7.5 };

/** A short boar's leg from the body (x0, y0) to the trotter at (x1, y1): 2 px, a dark cloven hoof. */
function hogLeg(l: Pix, X: XF, Y: XF, x0: number, y0: number, x1: number, y1: number, w: number, lit: number) {
  bar(l, r(X(x0) - w / 2), r(Y(y0)), r(X(x1) - w / 2), r(Y(y1)) - 1, w, BOAR[lit]);
  l.rect(r(X(x1) - w / 2), r(Y(y1)) - 1, w, 1, BOAR[0]);
}

// ---------------------------------------------------------------------------
// the boar in profile, facing right

function hogSide(h: Hog, a: Ask): Pix {
  const p = new Pix(h.w, h.h);
  const k = h.k;
  const X = (x: number) => h.w / 2 + (x + (h.dx ?? 0)) * k,
    Y = (y: number) => h.foot - y * k;
  const walking = a.act === 'walk';
  const ph = (a.i * Math.PI) / 2;
  if (h.load === 'sledge') sledgeSide(p, a, X, Y, k);
  const bob = walking ? BOB[a.i] * 0.4 : 0;
  const reach = walking ? 1.8 : 0.4;
  const foot = (base: number, phase: number) => ({ x: base + Math.sin(phase) * reach, y: walking && Math.cos(phase) > 0.3 ? 0.8 : 0 });
  const hindN = foot(-5.2, ph),
    hindF = foot(-4, ph + Math.PI),
    foreN = foot(4.6, ph + Math.PI),
    foreF = foot(5.8, ph);
  const by = 6.4 - bob;
  // the far legs, in shade
  part(p, (l) => {
    hogLeg(l, X, Y, -4, by - 2, hindF.x, hindF.y, 2, 0);
    hogLeg(l, X, Y, 5.6, by - 2, foreF.x, foreF.y, 2, 1);
  });
  // a short tail, curled
  part(p, (l) => {
    l.set(r(X(-8.6)), r(Y(by + 1.6)), BOAR[2]);
    l.set(r(X(-9.4)), r(Y(by + 2.2)), BOAR[2]);
    l.set(r(X(-9.8)), r(Y(by + 1.2)), BOAR[1]);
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
    const hx = 8.2,
      hy = by + 0.2;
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
    const hx = 8.2,
      hy = by + 0.2;
    tusk(l, X(hx + 2.6), Y(hy - 2), X(hx + 6), Y(hy - 2.6), X(hx + 5.2), Y(hy + 2), 1.1 * k, []);
  });
  if (h.load === 'rider') riderSide(p, a, X, Y, by + 4);
  else if (h.load === 'gun') gunSide(p, a, X, Y, by + 4.2, k);
  else collarSide(p, X, Y, by);
  return p;
}

/** The rider in profile: a Conscript in his helm, low on the boar, the glaive up before him. */
function riderSide(p: Pix, a: Ask, X: XF, Y: XF, seat: number) {
  const st = a.act === 'attack' ? a.i : -1;
  const sh = seat + 4.4;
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
  // the glaive: held up before him, wound back over the head, thrust forward and down, followed through low
  part(p, (l) => {
    const hand = st === 0 ? { x: -1, y: sh + 3 } : st === 1 ? { x: 5.4, y: sh - 0.4 } : st === 2 ? { x: 4.6, y: seat - 0.6 } : { x: 3.6, y: sh - 1.4 };
    const tip = st === 0 ? { x: -5, y: sh + 8 } : st === 1 ? { x: 13, y: sh - 2.4 } : st === 2 ? { x: 11, y: seat - 4 } : { x: 9, y: sh + 6 };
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
 * The Hogtillery's load in profile: a timber cradle strapped over the hide, a long bronze gun on it reaching past the
 * boar's head (aim, the flash and its smoke, the recoil), the breech lit green, a gunner in goggles behind it.
 */
function gunSide(p: Pix, a: Ask, X: XF, Y: XF, seat: number, k: number) {
  const st = a.act === 'attack' ? a.i : -1;
  const recoil = st === 2 ? -1.4 : 0;
  const up = st >= 0 && st < 2 ? 0.6 : 0;
  // the cradle: tarred timbers and a bronze band
  part(p, (l) => {
    slab(l, [[X(-5.6), Y(seat + 1)], [X(4.6), Y(seat + 1)], [X(4), Y(seat - 1.4)], [X(-5), Y(seat - 1.4)]], SOOT, 0.66, 0.3);
    for (let x = r(X(-5)); x <= X(4); x += 3) l.set(x, r(Y(seat)), SOOT[0]);
    l.line(r(X(-1)), r(Y(seat + 1)), r(X(-1)), r(Y(seat - 1.4)), BRONZE[3]);
  });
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
    l.set(r(X(x0 - 1.2)), r(Y(y0 - 0.2)), BITTER[st === 1 ? 4 : 3]);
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
  });
  // the gunner's arm to the breech
  part(p, (l) => bar(l, r(X(-6)), r(Y(seat + 2)), r(X(-4.6 + recoil)), r(Y(seat + 1.2)), 2, SOOT[3]));
}

// ---------------------------------------------------------------------------
// the boar head-on and from behind

function hogFront(h: Hog, a: Ask, back: boolean): Pix {
  const p = new Pix(h.w, h.h);
  const k = h.k;
  const X = (x: number) => h.w / 2 + x * k,
    Y = (y: number) => h.foot - y * k;
  const walking = a.act === 'walk';
  const lift = (sd: number) => (walking && ((a.i === 1 && sd < 0) || (a.i === 3 && sd > 0)) ? 0.8 : 0);
  const by = 6.4 - (walking ? BOB[a.i] * 0.4 : 0);
  if (h.load === 'sledge' && !back) sledgeEnd(p, a, X, Y, false);
  // the far legs inside the near ones
  part(p, (l) => {
    for (const sd of [-1, 1]) hogLeg(l, X, Y, sd * 2, by - 2, sd * 2, lift(-sd) * 0.5, 2, 0);
  });
  // the body foreshortened: the hump (or rump) and the barrel behind it, the near legs in the mass
  part(p, (l) => {
    ball(l, X(0), Y(by + 0.6), 5.6 * k, 4.4 * k, BOAR, -0.04);
    for (let x = r(X(-3)); x <= r(X(3)); x++) {
      let top = 0;
      while (top < l.h && !l.has(x, top)) top++;
      if (top < l.h) l.set(x, top, BOAR[0]);
      if (top < l.h && Math.abs(x - X(0)) < 2) l.set(x, top - 1, BOAR[0]);
    }
    for (const sd of [-1, 1]) hogLeg(l, X, Y, sd * 3.6, by - 1.6, sd * 3.8, lift(sd), r(2.4 * k), sd < 0 ? 3 : 2);
  });
  // the team hide down both flanks, hanging a step past the body: head-on the boar's own head hid a hide cut to its
  // flanks, and the people's colour went with it
  part(p, (l) => {
    for (const sd of [-1, 1]) slab(l, [[X(sd * 2.6), Y(by + 4.4)], [X(sd * 6.4), Y(by + 3)], [X(sd * 7.2), Y(by - 2.4)], [X(sd * 5.6), Y(by - 1.6)], [X(sd * 4.2), Y(by - 2.6)], [X(sd * 3.4), Y(by - 1)]], TEAM, sd < 0 ? 0.7 : 0.5, 0.35);
    for (const sd of [-1, 1]) l.set(r(X(sd * 6)) - (sd > 0 ? 1 : 0), r(Y(by + 2.4)), BRONZE[4]);
  });
  if (back)
    part(p, (l) => {
      // the rump's curled tail
      l.set(r(X(0)), r(Y(by + 1)), BOAR[2]);
      l.set(r(X(0)) + 1, r(Y(by + 1.8)), BOAR[2]);
      l.set(r(X(0)), r(Y(by + 2.4)), BOAR[1]);
    });
  if (h.load === 'rider') riderFront(p, a, X, Y, by + 4.2, back);
  else if (h.load === 'gun') gunFront(p, a, X, Y, by + 4.4, back);
  else if (back) sledgeEnd(p, a, X, Y, true);
  else collarFront(p, X, Y, by);
  if (!back)
    // the head, low over the chest: chamfron, small eyes, the snout's disc, tusks hooking up and out, ears
    part(p, (l) => {
      const hy = by + 0.4;
      ball(l, X(0), Y(hy + 0.6), 4.2 * k, 3.6 * k, BOAR, 0.06);
      // a team hide over the brow under the chamfron: head-on the boar's face is its broadest plane
      slab(l, [[X(-3.2), Y(hy + 4)], [X(3.2), Y(hy + 4)], [X(2.6), Y(hy + 2)], [X(0), Y(hy + 0.8)], [X(-2.6), Y(hy + 2)]], TEAM, 0.7, 0.4);
      for (const sd of [-1, 1]) {
        const ex = r(X(sd * 3.6) - (sd > 0 ? 1 : 0)),
          ey = r(Y(hy + 3.8));
        l.set(ex, ey, BOAR[3]);
        l.set(ex + sd, ey - 1, BOAR[2]);
        l.set(r(X(sd * 1.4) - (sd > 0 ? 1 : 0)), r(Y(hy + 1.4)), HOLLOW);
      }
      // the chamfron up the brow
      l.rect(r(X(-0.8)), r(Y(hy + 3.2)), 2, r(2.4 * k), (x, y) => (x === r(X(-0.8)) ? BRONZE[4] : BRONZE[2]));
      // the snout
      ball(l, X(0), Y(hy - 1.8), 2.2 * k, 1.5 * k, BOAR, 0.34);
      l.set(r(X(0)) - 1, r(Y(hy - 1.6)), HOLLOW);
      l.set(r(X(0)), r(Y(hy - 1.6)), HOLLOW);
    });
  if (!back)
    part(p, (l) => {
      const hy = by + 0.4;
      for (const sd of [-1, 1]) tusk(l, X(sd * 2), Y(hy - 2), X(sd * 4.8), Y(hy - 2.6), X(sd * 4.6), Y(hy + 1.6), 1.1 * k, []);
    });
  return p;
}

function riderFront(p: Pix, a: Ask, X: XF, Y: XF, seat: number, back: boolean) {
  const st = a.act === 'attack' ? a.i : -1;
  const sh = seat + 4.2;
  part(p, (l) => {
    if (back) slab(l, [[X(-2.6), Y(sh + 0.6)], [X(2.6), Y(sh + 0.6)], [X(3.6), Y(seat - 1.6)], [X(-3.6), Y(seat - 1.6)]], TEAM, 0.6, 0.4);
    slab(l, [[X(-2.6), Y(sh + 0.4)], [X(2.6), Y(sh + 0.4)], [X(2), Y(seat)], [X(-2), Y(seat)]], SOOT, back ? 0.5 : 0.64, 0.3);
    if (back) slab(l, [[X(-2.4), Y(sh + 0.6)], [X(2.4), Y(sh + 0.6)], [X(3), Y(seat - 0.6)], [X(-3), Y(seat - 0.6)]], TEAM, 0.6, 0.4);
    else slab(l, [[X(-2.4), Y(sh + 0.2)], [X(2.4), Y(sh + 0.2)], [X(2), Y(seat - 0.4)], [X(-2), Y(seat - 0.4)]], TEAM, 0.66, 0.3);
    for (const sd of [-1, 1]) {
      l.rect(r(X(sd * 2.6)) - (sd > 0 ? 2 : 0), r(Y(sh + 0.8)), 2, 2, BRONZE[3]);
      // the legs either side of the boar's back
      bar(l, r(X(sd * 3)) - (sd > 0 ? 1 : 0), r(Y(seat)), r(X(sd * 3.6)) - (sd > 0 ? 1 : 0), r(Y(seat - 2.6)), 2, SOOT[2]);
    }
  });
  // the glaive on the weapon side, raised; struck down across the boar's brow
  part(p, (l) => {
    const sd = back ? 1 : -1;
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

function gunFront(p: Pix, a: Ask, X: XF, Y: XF, seat: number, back: boolean) {
  const st = a.act === 'attack' ? a.i : -1;
  // the cradle across the back
  part(p, (l) => slab(l, [[X(-4.4), Y(seat + 1)], [X(4.4), Y(seat + 1)], [X(4), Y(seat - 1.2)], [X(-4), Y(seat - 1.2)]], SOOT, 0.62, 0.3));
  const gunner = () => {
    const gx = back ? -1.6 : 2.6;
    part(p, (l) => slab(l, [[X(gx - 2), Y(seat + 4.6)], [X(gx + 2), Y(seat + 4.6)], [X(gx + 1.6), Y(seat + 1)], [X(gx - 1.6), Y(seat + 1)]], SOOT, 0.6, 0.3));
    headAt(p, 'cap', SKIN, back ? 'up' : 'down', X(gx), Y(seat + 4.6) + 1);
  };
  if (!back) gunner();
  // the gun: head-on its muzzle a bronze ring with a dark bore over the boar's brow, flashing as it fires; from behind,
  // the breech's green slot
  part(p, (l) => {
    const cx = X(back ? 1.4 : -1.6),
      cy = Y(seat + (back ? 2.6 : 2.4));
    l.ellipse(cx, cy, 2.8, 2.8, (x, y, nx, ny) => {
      const d = nx * nx + ny * ny;
      if (back) return d < 0.3 ? BITTER[st === 1 ? 4 : 3] : ny < 0 ? BRONZE[4] : BRONZE[2];
      return d < 0.35 ? (st === 1 ? FIRE[3] : HOLLOW) : ny < -0.2 ? BRONZE[4] : nx > 0.3 ? BRONZE[1] : BRONZE[3];
    });
    if (!back && st === 1)
      for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) l.set(r(cx + dx) - (dx > 0 ? 1 : 0), r(cy + dy) - (dy > 0 ? 1 : 0), FIRE[2]);
  });
  if (back) gunner();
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

const hogPainter = (h: Hog): Painter => ({ w: h.w, h: h.h, foot: h.foot, beast: true, paint: (a) => (a.view === 'side' ? hogSide(h, a) : hogFront(h, a, a.view === 'up')) });
export const tuskRider = hogPainter(RIDER);
export const hogtillery = hogPainter(GUNHOG);
export const hogvester = hogPainter(HAULHOG);

// ---------------------------------------------------------------------------
// the Mammoth Tusker

const MW = 58,
  MH = 52,
  MF = 48;

/** A pillar leg from the body down to the ground: wool to the knee, a bone-nailed foot. */
function mLeg(l: Pix, cx: number, y0: number, by: number, hw: number, dark: number) {
  column(l, cx, y0, by - 1, (t) => hw * (1 - t * 0.12), HIDE, -dark);
  for (let x = r(cx - hw); x <= r(cx + hw); x++) l.set(x, by, x % 2 ? BONE[2] : HIDE[0]);
  for (let x = r(cx - hw - 1); x <= r(cx + hw + 1); x++) if (hash2(x, 1, cx) < 0.7) l.set(x, y0 + 3 + r(hash2(x, 2, cx) * 2), HIDE[1]);
}

/** The Tusker in profile, facing right: the style frame's beast, its howdah narrowed and set back on the hump. */
function mammothSide(a: Ask): Pix {
  const p = new Pix(MW, MH);
  const ox = 4,
    oy = MF - 39;
  const walking = a.act === 'walk';
  const st = a.act === 'attack' ? a.i : -1;
  const bob = walking ? BOB[a.i] : 0;
  const sw = walking ? [0, 1.5, 0, -1.5][a.i] : 0;
  const X = (x: number) => ox + x,
    Y = (y: number) => oy + y + bob;
  // the far legs, in shade
  part(p, (l) => {
    mLeg(l, X(10 - sw), Y(30), MF - (walking && a.i === 3 ? 1 : 0), 2.4, 0.3);
    mLeg(l, X(26 + sw), Y(30), MF - (walking && a.i === 1 ? 1 : 0), 2.4, 0.3);
  });
  // the body: the shoulder hump high, the back sloping to the rump; wool hanging in a skirt
  part(p, (l) => {
    ball(l, X(16), Y(25), 11, 8.5, HIDE, 0.06);
    ball(l, X(26), Y(21), 9, 10, HIDE, 0.12);
    for (let x = X(6); x <= X(34); x++) {
      const top = Y(28);
      if (!l.has(x, r(top))) continue;
      shag(l, x, x, r(top), 4 + r(hash2(x, 3, 1) * 3), HIDE, 2);
    }
    for (let x = 7; x < 34; x += 2) l.line(X(x), Y(22 + (x % 3)), X(x + (x % 4 === 0 ? 1 : 0)), Y(31), HIDE[1]);
  });
  // the near legs under the skirt
  part(p, (l) => {
    mLeg(l, X(13 + sw), Y(33), MF - (walking && a.i === 1 ? 1 : 0), 3, 0);
    mLeg(l, X(29 - sw), Y(33), MF - (walking && a.i === 3 ? 1 : 0), 3, 0.05);
  });
  // the sack of crystal slung behind
  part(p, (l) => {
    ball(l, X(7), Y(19), 3.5, 4, SOOT, 0.2);
    for (const [x, y, hh] of [[5, 15, 3], [7, 14, 4], [9, 16, 2]] as const) for (let k = 0; k < hh; k++) l.set(X(x), Y(y + k), k ? BITTER[2] : BITTER[4]);
  });
  // the howdah: narrower and set on the hump, a soot-timber box under a bronze rim, spiked with bone
  part(p, (l) => {
    slab(l, [[X(15), Y(8)], [X(25), Y(8)], [X(25.6), Y(18)], [X(14.4), Y(18)]], SOOT, 0.62, 0.45);
    slab(l, [[X(14), Y(6)], [X(26), Y(6)], [X(26), Y(9)], [X(14), Y(9)]], BRONZE, 0.72, 0.2);
    for (let x = 16; x < 24; x += 4) {
      l.rect(X(x), Y(11), 3, 5, BRONZE[1]);
      l.set(X(x), Y(11), BRONZE[3]);
      l.set(X(x + 1), Y(13), HOLLOW);
    }
    for (const x of [14, 18, 22, 26]) {
      l.set(X(x), Y(5), BONE[3]);
      l.set(X(x), Y(4), BONE[4]);
    }
  });
  // the head: a high domed skull, low and forward, the trunk swinging
  part(p, (l) => {
    ball(l, X(36), Y(22), 6, 7, HIDE, 0.12);
    ball(l, X(36), Y(16), 4.5, 4, HIDE, 0.22);
    const tw = st === 1 ? 2 : walking ? [0, 0.6, 0, -0.6][a.i] : 0;
    column(l, X(38.5), Y(25), Y(36), (t) => 1.9 - t * 0.8, HIDE, 0);
    l.set(X(39 + tw), Y(37), HIDE[2]);
    l.set(X(40 + tw), Y(36), HIDE[2]);
    slab(l, [[X(31), Y(16)], [X(39), Y(15)], [X(40), Y(19)], [X(32), Y(19)]], BRONZE, 0.7, 0.3);
    l.set(X(37), Y(21), HOLLOW);
    l.set(X(37), Y(20), BITTER[3]);
  });
  // the lesser tusks, then the great
  part(p, (l) => {
    tusk(l, X(36), Y(28), X(40), Y(33), X(43), Y(29), 1.4, [0.5]);
    tusk(l, X(34), Y(28), X(37), Y(33), X(40), Y(31), 1.1, []);
  });
  part(p, (l) => tusk(l, X(37), Y(27), X(45), Y(33), X(44), Y(21), 2, [0.35, 0.6]));
  // team hides slung from the howdah down the flank, ragged, the Gnash fist daubed on in bone
  part(p, (l) => {
    slab(l, [[X(12), Y(16)], [X(27), Y(16)], [X(27), Y(24)], [X(24), Y(27)], [X(21), Y(24)], [X(17), Y(27)], [X(14), Y(24)], [X(12), Y(26)]], TEAM, 0.75, 0.5);
    for (let x = 13; x < 27; x += 3) l.set(X(x), Y(17), BRONZE[3]);
    l.rect(X(18), Y(19), 3, 3, BONE[2]);
    l.set(X(21), Y(19), BONE[3]);
    l.set(X(18), Y(22), BONE[1]);
  });
  // the twin tubes over the brow, green at each breech, a flash at the mouths as they fire
  part(p, (l) => {
    const kick = st === 2 ? -1 : 0;
    bar(l, X(24 + kick), Y(7), X(34 + kick), Y(5), 1, BRONZE[2]);
    bar(l, X(24 + kick), Y(8), X(34 + kick), Y(6), 1, BRONZE[0]);
    bar(l, X(24 + kick), Y(11), X(35 + kick), Y(9), 1, BRONZE[2]);
    bar(l, X(24 + kick), Y(12), X(35 + kick), Y(10), 1, BRONZE[0]);
    l.rect(X(34 + kick), Y(4), 2, 3, BRONZE[3]);
    l.rect(X(35 + kick), Y(8), 2, 3, BRONZE[3]);
    l.set(X(36 + kick), Y(5), BITTER[4]);
    l.set(X(37 + kick), Y(9), BITTER[4]);
    l.set(X(23), Y(7), BITTER[3]);
    l.set(X(23), Y(11), BITTER[3]);
    if (st === 1)
      for (const [x, y] of [[38, 5], [39, 9]]) {
        l.rect(X(x), Y(y) - 1, 2, 3, FIRE[2]);
        l.set(X(x), Y(y), FIRE[3]);
        l.set(X(x + 2), Y(y), BITTER[3]);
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
  const X = (x: number) => cx + x,
    Y = (y: number) => MF - y + bob;
  const lift = (sd: number) => (walking && ((a.i === 1 && sd < 0) || (a.i === 3 && sd > 0)) ? 1 : 0);
  // the far legs, then the body, the near legs in front
  part(p, (l) => {
    for (const sd of [-1, 1]) mLeg(l, X(sd * 6), Y(14), MF - lift(-sd), 2.6, 0.3);
  });
  part(p, (l) => {
    ball(l, X(0), Y(27), 10, 6, HIDE, 0.06);
    ball(l, X(0), Y(20), 15.4, 10, HIDE, 0.08);
    shag(l, X(-14), X(14), r(Y(12)), 5, HIDE, 4);
    for (let x = -13; x <= 13; x += 2) l.line(X(x), Y(23 - Math.abs(x) * 0.25), X(x + (x % 4 === 0 ? 1 : 0)), Y(12), HIDE[1]);
  });
  part(p, (l) => {
    for (const sd of [-1, 1]) mLeg(l, X(sd * 10.4), Y(12), MF - lift(sd), 3.4, sd < 0 ? 0 : 0.08);
  });
  // team drapes down both flanks from the howdah
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      slab(l, [[X(sd * 6), Y(32)], [X(sd * 14.6), Y(29)], [X(sd * 16.8), Y(19)], [X(sd * 14), Y(17)], [X(sd * 11.4), Y(19.6)], [X(sd * 8.4), Y(18.4)]], TEAM, sd < 0 ? 0.74 : 0.5, 0.45);
      if (back) {
        l.rect(r(X(sd * 11)) - 1, r(Y(25)), 3, 3, BONE[2]);
        l.set(r(X(sd * 11)) + 1, r(Y(25)), BONE[3]);
      }
    }
  });
  // the howdah: a narrow soot box, bronze-rimmed, bone spikes
  part(p, (l) => {
    slab(l, [[X(-6.4), Y(39)], [X(6.4), Y(39)], [X(6.8), Y(32)], [X(-6.8), Y(32)]], SOOT, 0.6, 0.4);
    slab(l, [[X(-7.4), Y(41)], [X(7.4), Y(41)], [X(7.4), Y(38.4)], [X(-7.4), Y(38.4)]], BRONZE, 0.7, 0.2);
    for (const x of [-7, -3, 2, 6]) {
      l.set(X(x), Y(42), BONE[3]);
      l.set(X(x), Y(43), BONE[4]);
    }
  });
  if (!back) {
    // the twin tubes' mouths over the brow, green-lit inside, flashing
    part(p, (l) => {
      for (const sd of [-1, 1]) {
        const tx = X(sd * 3.6),
          ty = Y(36);
        l.ellipse(tx, ty, 2, 2, (x, y, nx, ny) => (nx * nx + ny * ny < 0.35 ? (st === 1 ? FIRE[3] : HOLLOW) : ny < 0 ? BRONZE[4] : BRONZE[2]));
        if (st === 1) l.set(r(tx) - (sd > 0 ? 0 : 1), r(ty) - 3, FIRE[2]);
      }
    });
    // the head: a domed skull under a bronze brow plate, eyes lit, the trunk down the middle
    part(p, (l) => {
      ball(l, X(0), Y(24.6), 8.2, 7.4, HIDE, 0.12);
      ball(l, X(0), Y(30.4), 5.6, 3.6, HIDE, 0.2);
      // a team caparison down the brow under the plate, the eyes through it: head-on the brow is the beast's biggest plane
      slab(l, [[X(-6), Y(31)], [X(6), Y(31)], [X(5.4), Y(24.6)], [X(0), Y(22.6)], [X(-5.4), Y(24.6)]], TEAM, 0.72, 0.45);
      slab(l, [[X(-5), Y(31)], [X(5), Y(31)], [X(4), Y(27.6)], [X(-4), Y(27.6)]], BRONZE, 0.7, 0.3);
      for (const sd of [-1, 1]) {
        l.set(r(X(sd * 3.4)) - (sd > 0 ? 1 : 0), r(Y(26.4)), HOLLOW);
        l.set(r(X(sd * 3.4)) - (sd > 0 ? 1 : 0), r(Y(25.4)), HIDE[3]);
        // the ears, flat fans of wool
        ball(l, X(sd * 9.4), Y(24.4), 3.6, 5.2, HIDE, sd < 0 ? 0.1 : -0.1);
        for (let k = -3; k <= 3; k += 2) l.set(r(X(sd * (9.4 + 1.6))), r(Y(24.4 + k)), HIDE[0]);
      }
      const tw = st === 1 ? 1 : walking ? [0, 0.6, 0, -0.6][a.i] : 0;
      column(l, X(tw * 0.5), Y(22), Y(9), (t) => 2.2 - t * 0.9, HIDE, 0.05);
      l.set(r(X(tw)), r(Y(8)), HIDE[2]);
    });
    // head-on the ears hide the flank drapes: their outer edges hang clear, past the ears, so the team still shows
    part(p, (l) => {
      for (const sd of [-1, 1]) slab(l, [[X(sd * 12.4), Y(30.4)], [X(sd * 15), Y(29)], [X(sd * 16.8), Y(19)], [X(sd * 14.4), Y(17.4)], [X(sd * 12.6), Y(19.4)]], TEAM, sd < 0 ? 0.74 : 0.5, 0.45);
    });
    // the four tusks: two lesser inside, two great sweeping out and up
    part(p, (l) => {
      for (const sd of [-1, 1]) tusk(l, X(sd * 2.4), Y(21), X(sd * 5), Y(13), X(sd * 7.4), Y(16), 1.1, []);
    });
    part(p, (l) => {
      for (const sd of [-1, 1]) tusk(l, X(sd * 3.8), Y(20.6), X(sd * 12.6), Y(8), X(sd * 15.6), Y(26), 1.9, [0.35, 0.6]);
    });
  } else
    part(p, (l) => {
      // the rump's tail, a wool tassel; the sack of crystal on the howdah's back
      column(l, X(0), Y(24), Y(14), 0.8, HIDE, 0);
      shag(l, X(-1), X(1), r(Y(14)), 3, HIDE, 6);
      ball(l, X(0), Y(31), 3.4, 3, SOOT, 0.2);
      for (const [x, hh] of [[-1.5, 3], [0, 4], [1.5, 2]] as const) for (let k = 0; k < hh; k++) l.set(r(X(x)), r(Y(33 + k)), k === hh - 1 ? BITTER[4] : BITTER[2]);
      // the tubes' breeches, lit green
      for (const sd of [-1, 1]) {
        l.rect(r(X(sd * 3.6)) - 1, r(Y(40)), 2, 2, BRONZE[3]);
        l.set(r(X(sd * 3.6)) - (sd > 0 ? 0 : 1), r(Y(40)), BITTER[st === 1 ? 4 : 3]);
      }
    });
  return p;
}

export const mammoth: Painter = { w: MW, h: MH, foot: MF, beast: true, paint: (a) => (a.view === 'side' ? mammothSide(a) : mammothFront(a, a.view === 'up')) };

void (GREY as Ramp);
void plate;
void ({} as Gear);
