/**
 * The Brotherhood's beasts (ART-BIBLE §2): broad, low, wider than tall, each carrying something industrial on its back.
 *
 * - The **Tusk Rider**: a long, low war boar, big pale tusks forward and up past the snout, a pale bristle ridge along
 *   its spine and a bronze chamfron on its brow, a team hide slung over its back, a Conscript leaning low over its neck
 *   into a couched glaive. Sworn, it is the Stealth Boar (the same beast; its shimmer is drawn over it in the view,
 *   render/Looks.ts).
 * - The **Hogtillery**: beast, then barrel. A bigger boar, shell racks on its haunch, towing a long bronze gun on two
 *   wheels behind it, the barrel cocked up and back, its breech lit green.
 * - The **Hogvester**: a boar dragging a low iron sledge on runners, its heap of crystal no higher than its back.
 * - The **Mammoth Tusker**: the approved style frame (`frames/gnash.ts`) made a unit, its howdah narrowed so the beast
 *   is two thirds of the silhouette (the bible's production note): four bronze-banded tusks, wool to the feet, team
 *   drapes with the fist daubed on, twin Bitterium tubes over the brow.
 *
 * Painted in rig units: x forward from the beast's middle (profile) or to the viewer's right, y up from the ground.
 */
import { Pix, hash2 } from '../Pix';
import type { Ramp } from '../palette';
import { BITTER, BOAR, BONE, BRONZE, FIRE, FUR, GREY, HIDE, HOLLOW, SKIN, SOOT, STRAP, TEAM, UNIT_INK, ball, bar, column, plate, shag, shard, slab, tone, tusk } from './kit';
import { flare, headAt, puff, type Gear } from './folk';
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
  /**
   * The war boar's build, the Tusk Rider's alone: how much longer its body runs than the haulers', how much flatter
   * it is, and how high its belly rides. Its pale tusks and bristle ridge go with it.
   */
  war?: { long: number; flat: number; stand: number };
  /** How heaped the Hogvester's sledge is: 0 empty, 1 part, 2 full (render/Looks.ts `unitVariant`, from its load). */
  fill?: number;
  /** How far a walking foot swings each way, in the boar's pixels (default 1.8): matched to its pace, so it plants. */
  reach?: number;
}
// (the rider's canvas a few rows taller than the boar needs: head-on he sits on its back, over its head)
// (the outline pass, after the night read: a long, low boar, its back half again as long as the rider is tall, so its
// level line is the biggest thing in the sprite even when its body goes dark; the canvas wide for the couched glaive)
const RIDER: Hog = { w: 60, h: 38, foot: 34, k: 1.15, load: 'rider', war: { long: 1.3, flat: 0.86, stand: 5.4 }, reach: 3 };
// (the gun towed behind on its own wheels, its barrel run forward over the boar: beast, then carriage, then barrel)
// (the barrel at rest fits the old canvas; firing, from behind, its flash and cloud run off the top rather than
// raise the unit's stature)
const GUNHOG: Hog = { w: 64, h: 40, foot: 34, k: 1.3, load: 'gun', dx: 2 };
const HAULHOG: Hog = { w: 62, h: 40, foot: 34, k: 1.2, load: 'sledge', dx: 7.5, reach: 2.2 };

/** A short boar's leg from the body (x0, y0) to the trotter at (x1, y1): 2 px, a dark cloven hoof. */
function hogLeg(l: Pix, X: XF, Y: XF, x0: number, y0: number, x1: number, y1: number, w: number, lit: number) {
  bar(l, r(X(x0) - w / 2), r(Y(y0)), r(X(x1) - w / 2), r(Y(y1)) - 1, w, BOAR[lit]);
  l.rect(r(X(x1) - w / 2), r(Y(y1)) - 1, w, 1, BOAR[0]);
}

/**
 * How a beast stands beyond its walk and its attack: a beat of its idle (0..3); struck (`fall` 0) or going over (1);
 * or `dead`, on its side as the rig's corpse sees it from above (elms/rig.ts `laid`).
 */
interface Pose {
  idle?: number;
  fall?: 0 | 1;
  dead?: boolean;
  /** Dead, where the painter put the head's middle (for the corpse's face, elms/rig.ts `laid`). */
  head?: [number, number];
}

/**
 * Where the boar's head is carried, off its rest (rig units; x toward the viewer's right head-on, forward in
 * profile): tossed up in the wind-up, driven down to gore on the strike, flung aside after; dipped to snort at rest;
 * on the ground as it goes down.
 */
function headSet(a: Ask, o: Pose): { x: number; y: number } {
  // (struck, the head flung up and back; going over, down to the ground; dead, laid out along the ground ahead)
  if (o.dead) return { x: 0.8, y: -0.6 };
  if (o.fall === 1) return { x: a.view === 'side' ? 0.6 : 0, y: a.view === 'side' ? -1 : -2.4 };
  if (o.fall === 0) return { x: a.view === 'side' ? -0.8 : 0, y: 1.8 };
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
  const walking = a.act === 'walk' && o.idle === undefined && o.fall === undefined && !o.dead;
  const ph = (a.i * Math.PI) / 2;
  // (the war boar stretched along its length and flattened; the haulers as they were)
  const L = h.war?.long ?? 1,
    F = h.war?.flat ?? 1;
  if (h.load === 'sledge') sledgeSide(p, a, X, Y, k, h.fill ?? 2);
  if (h.load === 'gun') towSide(p, a, X, Y, k);
  const bob = walking ? BOB[a.i] * 0.4 : 0;
  const reach = walking ? (h.reach ?? 1.8) : 0.4;
  const foot = (base: number, phase: number) => ({ x: base + Math.sin(phase) * reach, y: walking && Math.cos(phase) > 0.3 ? 0.8 : 0 });
  // (struck, the forelegs braced out ahead as it rears back on its haunches; going over, folded under the chest; dead,
  // all four stiff and short out from the body: splayed fore and aft it read as a gallop, and long, laid head-on, as a
  // table on its side)
  const hindN = o.dead ? { x: -7 * L, y: 0.8 } : foot(-5.2 * L, ph),
    hindF = o.dead ? { x: -4.8 * L, y: 0.2 } : foot(-4 * L, ph + Math.PI),
    foreN = o.dead ? { x: 5.8 * L, y: 0.4 } : o.fall === 1 ? { x: 7.4 * L, y: 1.4 } : o.fall === 0 ? { x: 7 * L, y: 0 } : foot(4.6 * L, ph + Math.PI),
    foreF = o.dead ? { x: 7.6 * L, y: 1 } : o.fall === 1 ? { x: 8 * L, y: 1.2 } : o.fall === 0 ? { x: 8 * L, y: 0 } : foot(5.8 * L, ph);
  const by = (h.war?.stand ?? 6.4) - bob - (o.fall === 1 ? 1.6 : 0);
  // the body's line along its length: struck, the haunches sink; going over, it pitches nose-down onto the forehand
  const tl = o.fall === 1 ? -0.2 : o.fall === 0 ? 0.08 : 0;
  const B = (x: number) => by + tl * x;
  const hd = headSet(a, o);
  // the far legs, in shade
  part(p, (l) => {
    hogLeg(l, X, Y, -4 * L, B(-4 * L) - 2, hindF.x, hindF.y, 2, 0);
    hogLeg(l, X, Y, 5.6 * L, B(5.6 * L) - 2, foreF.x, foreF.y, 2, 1);
  });
  // a short tail, curled (flicked up on the last beat of its idle; dead, limp)
  part(p, (l) => {
    const up = o.idle === 3 ? 1.2 : 0,
      bt = B(-8.6 * L);
    l.set(r(X(-8.6 * L)), r(Y(bt + 1.6)), BOAR[2]);
    l.set(r(X(-8.6 * L - 0.8)), r(Y(bt + (o.dead ? 1.2 : 2.2) + up)), BOAR[2]);
    l.set(r(X(-8.6 * L - 1.2)), r(Y(bt + (o.dead ? 0.6 : 1.2) + up * 1.6)), BOAR[1]);
  });
  // the boar in one mass with its near legs: low rump, a long barrel, the great shoulder hump of a boar
  const spine: [number, number][] = [];
  part(p, (l) => {
    ball(l, X(-4.6 * L), Y(B(-4.6 * L)), 4.6 * k * L, 3.6 * k * F, BOAR, -0.04);
    ball(l, X(0), Y(by + 0.2), 6.4 * k * L, 3.8 * k * F, BOAR, -0.02);
    ball(l, X(4 * L), Y(B(4 * L) + 1 * F), 4.2 * k * L, 4.4 * k * F, BOAR, 0.04);
    // the bristled ridge: a dark crest standing up along the spine from the hump back (the war boar's is pale, below)
    for (let x = r(X(-5 * L)); x <= r(X(6 * L)); x++) {
      let top = 0;
      while (top < l.h && !l.has(x, top)) top++;
      if (top >= l.h) continue;
      spine.push([x, top]);
      if (h.war) continue;
      l.set(x, top, BOAR[0]);
      if (x >= r(X(-1)) && (x & 1)) l.set(x, top - 1, BOAR[0]);
      if (x >= r(X(1.5)) && x % 3 === 0) l.set(x, top - 2, BOAR[1]);
    }
    // a pale belly line
    for (let x = r(X(-5 * L)); x <= r(X(4 * L)); x++) {
      const y = r(Y(by - 3.4 * F));
      if (l.has(x, y) && l.has(x, y - 1) && !l.has(x, y + 1)) l.set(x, y, BOAR[1]);
    }
    hogLeg(l, X, Y, -5.4 * L, B(-5.4 * L) - 1.6, hindN.x, hindN.y, r(2.4 * k), 2);
    hogLeg(l, X, Y, 4.4 * L, B(4.4 * L) - 2, foreN.x, foreN.y, r(2.4 * k), 3);
  });
  // the team hide slung over the back, ragged at the hem, studded with bronze
  part(p, (l) => {
    // (the war boar's hide hangs a step lower down its flank: flattened with the boar, it fell under a tenth of it)
    const t = (x: number) => B(x * L) + 3.8 * F,
      b = (x: number) => B(x * L) - 2.2 * F - (h.war ? 1.6 : 0);
    slab(l, [[X(-5 * L), Y(t(-5) - 0.6)], [X(2.8 * L), Y(t(2.8))], [X(3.2 * L), Y(b(3.2) + 0.8)], [X(1.6 * L), Y(b(1.6))], [X(-0.6 * L), Y(b(-0.6) + 0.8)], [X(-2.6 * L), Y(b(-2.6))], [X(-5.2 * L), Y(b(-5.2) + 0.8)]], TEAM, 0.64, 0.4);
    for (let x = r(X(-4.4 * L)); x <= X(2.4 * L); x += 3) l.set(x, r(Y(t((x - X(0)) / k / L) - 0.8)), BRONZE[4]);
  });
  // the war boar's ridge, over the hide: pale bristle along the spine in the fur's and bone's light steps, standing up
  // out of the back's outline, the edge that holds when its body goes dark at night
  if (h.war)
    part(p, (l) => {
      for (const [x, top] of spine) {
        l.set(x, top - 1, x & 1 ? BONE[3] : FUR[3]);
        if (x & 1) l.set(x, top - 2, x % 4 === 1 ? FUR[4] : BONE[2]);
      }
    });
  // the head: a long wedge low and forward, a bronze chamfron on the brow, tusks curving up from the snout
  const hx0 = 8.2 * L - (L - 1) * 1.6;
  const hy0 = B(hx0) + 0.2 + hd.y;
  if (o.dead) o.head = [X(hx0 + hd.x + 1), Y(hy0)];
  part(p, (l) => {
    const hx = hx0 + hd.x,
      hy = hy0;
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
    const hx = hx0 + hd.x,
      hy = hy0;
    // (the war boar's tusks bigger and the brightest thing on it, curving forward and up past the snout)
    if (h.war) tusk(l, X(hx + 3), Y(hy - 1.8), X(hx + 7.4), Y(hy - 2.4), X(hx + 7.2), Y(hy + 3), 1.15 * k, [], TUSK);
    else tusk(l, X(hx + 2.6), Y(hy - 2), X(hx + 6), Y(hy - 2.6), X(hx + 5.2), Y(hy + 2), 1.1 * k, []);
  });
  if (o.idle === 2) part(p, (l) => snort(l, X(hx0 + hd.x + 6.4), Y(by + hd.y - 1.4), 1), null);
  if (h.load === 'rider') {
    if (o.dead) riderLying(p, X, Y, B(0) + 3.9 * F, hx0);
    else riderSide(p, a, X, Y, B(0) + 3.9 * F, hx0, o);
  }
  else if (h.load === 'gun') rackSide(p, X, Y, B(-3.6) + 4.2, o);
  else collarSide(p, X, Y, B(4 * L));
  return p;
}

/**
 * The rider in profile: a Conscript in his helm leaning low over the boar's neck into a couched glaive, level over its
 * head like a lance (upright, he read as melee at night). Charging, he draws it back, drives it forward past the
 * tusks and follows through low. Struck, he is jolted upright, the glaive's head kicking up; going over, he is thrown
 * over the boar's neck, his legs leaving the saddle, his arm flung ahead and the glaive tumbling free beyond the tusks.
 */
function riderSide(p: Pix, a: Ask, X: XF, Y: XF, seat: number, hx: number, o: Pose) {
  const st = a.act === 'attack' ? a.i : -1;
  const thrown = o.fall === 1;
  // how far his shoulders are forward of the seat: drawn back to wind up, thrown forward into the thrust
  const lean = o.fall === 0 ? 0.6 : thrown ? 5.4 : 2.4 + (st === 0 ? -0.8 : st === 1 ? 1 : 0);
  const sh = seat + (thrown ? 2.8 : 4.4) + (st === 0 || o.fall === 0 ? 0.6 : 0);
  // the leg down the flank, in front of the hide (thrown, kicked up behind him out of the saddle)
  part(p, (l) => {
    if (thrown) {
      bar(l, r(X(0)), r(Y(seat + 0.6)), r(X(-3)), r(Y(seat + 2.6)), 2, SOOT[2]);
      return;
    }
    bar(l, r(X(0)), r(Y(seat)), r(X(1.6)), r(Y(seat - 3)), 2, SOOT[2]);
    l.rect(r(X(1.4)), r(Y(seat - 3)), 3, 1, STRAP[1]);
  });
  part(p, (l) => {
    slab(l, [[X(-2), Y(seat)], [X(2.2), Y(seat)], [X(lean + 2.4), Y(sh - 0.4)], [X(lean + 1.4), Y(sh + 0.4)], [X(lean - 1.8), Y(sh + 0.4)]], SOOT, 0.64, 0.3);
    // a team drape from the shoulder, streaming back
    slab(l, [[X(lean - 1.8), Y(sh + 0.6)], [X(lean + 0.4), Y(sh + 0.4)], [X(-1.4), Y(seat + 1)], [X(-5), Y(seat + 0.4 + (a.act === 'walk' ? (a.i & 1) * 0.6 : 0))]], TEAM, 0.66, 0.35);
    l.line(r(X(-2)), r(Y(seat + 0.8)), r(X(2.2)), r(Y(seat + 0.8)), STRAP[0]);
  });
  headAt(p, 'rider', SKIN, 'side', X(lean + 0.8) + 0.5, Y(sh) + 1);
  part(p, (l) => {
    if (thrown) {
      // the arm flung out ahead, the hand open, and the glaive turning end over end clear of the tusks
      const hand = { x: lean + 4.6, y: sh + 1.6 };
      bar(l, r(X(lean + 1)), r(Y(sh - 0.4)), r(X(hand.x)), r(Y(hand.y)), 2, SOOT[3]);
      l.rect(r(X(hand.x)), r(Y(hand.y)) - 1, 2, 2, SKIN[2]);
      l.line(r(X(hx + 3)), r(Y(sh + 6.4)), r(X(hx + 10)), r(Y(sh + 3.4)), STRAP[3]);
      blade(l, X(hx + 11.6), Y(sh + 2.4), X(hx + 10), Y(sh + 3.4));
      return;
    }
    // the shaft tucked under his arm, level at the boar's brow line, the blade out past the tusks (struck, kicked up)
    const reach = st === 0 ? -2.6 : st === 1 ? 3 : st === 2 ? 1.6 : o.fall === 0 ? -1.4 : 0;
    const gy = sh - 1.6,
      dip = st === 2 ? -1.4 : st === 1 ? -0.4 : o.fall === 0 ? 3.2 : 0;
    const butt = lean - 7 + reach,
      tip = hx + 9 + reach;
    l.line(r(X(butt)), r(Y(gy)), r(X(tip - 1)), r(Y(gy + dip)), STRAP[3]);
    l.line(r(X(butt)), r(Y(gy)) - 1, r(X(lean + 2)), r(Y(gy)) - 1, STRAP[2]);
    blade(l, X(tip + 2), Y(gy + dip * 1.2), X(tip - 1), Y(gy + dip));
    const hand = { x: lean + 2.6 + reach * 0.6, y: gy };
    bar(l, r(X(lean + 1)), r(Y(sh - 0.6)), r(X(hand.x)), r(Y(hand.y)), 2, SOOT[3]);
    l.rect(r(X(hand.x)), r(Y(hand.y)) - 1, 2, 2, SKIN[2]);
  });
}

/**
 * The rider dead, as the corpse is seen from above (elms/rig.ts `laid`): thrown clear and lying on his back beyond the
 * boar's, head toward its snout, his team drape spread under him, one arm flung out, and the glaive on the ground past
 * him along the way they rode.
 */
function riderLying(p: Pix, X: XF, Y: XF, seat: number, hx: number) {
  const y = seat + 6.8;
  part(p, (l) => {
    slab(l, [[X(-3), Y(y - 1.6)], [X(5), Y(y - 2)], [X(5.4), Y(y + 2.4)], [X(-2.4), Y(y + 2)]], TEAM, 0.6, 0.35);
    for (const dy of [-0.6, 1]) bar(l, r(X(-8.4)), r(Y(y + dy * 1.4)), r(X(-2)), r(Y(y + dy * 0.6)), 2, SOOT[2]);
    slab(l, [[X(-2.4), Y(y - 1.2)], [X(4.6), Y(y - 1.4)], [X(4.8), Y(y + 1.8)], [X(-2.4), Y(y + 1.6)]], SOOT, 0.6, 0.3);
    bar(l, r(X(3.6)), r(Y(y + 1.6)), r(X(6)), r(Y(y + 4.4)), 2, SOOT[3]);
    l.rect(r(X(6)), r(Y(y + 4.4)) - 1, 2, 2, SKIN[2]);
  });
  headAt(p, 'rider', SKIN, 'up', X(8) + 0.5, Y(y - 1.6) + 1);
  part(p, (l) => {
    l.line(r(X(-6)), r(Y(y + 5.4)), r(X(hx - 2)), r(Y(y + 5.8)), STRAP[3]);
    blade(l, X(hx), Y(y + 5.8), X(hx - 2), Y(y + 5.8));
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

/** The shell rack slung over the boar's haunch, under a team flap (it settles a row as the boar breathes at rest). */
function rackSide(p: Pix, X: XF, Y: XF, seat: number, o: Pose) {
  const sag = o.idle !== undefined && o.idle & 2 ? 1 : 0;
  part(p, (l) => shellRack(l, X(-6.6), X(-0.6), r(Y(seat - 0.4)) + sag, r(Y(seat - 4.6)) + sag));
}

/**
 * The Hogtillery's gun in profile, towed behind the boar on two timber wheels, its trail hooked to the harness, and a
 * long bronze barrel laid forward from the carriage over the boar's back, the muzzle above its head (the Gnash owner's
 * ruling: a unit faces what it shoots). Firing, the trail drops to the ground and the barrel rides up, then kicks back
 * along itself with a flash at the muzzle. Poses inside the cooldown only: no limber, no spade, nothing that reads as
 * setting up.
 */
function towSide(p: Pix, a: Ask, X: XF, Y: XF, k: number) {
  const st = a.act === 'attack' ? a.i : -1;
  const hub = { x: -14.5, y: 5 / k };
  const fire = st >= 0;
  const trail = fire ? { x: -7.6, y: 0.4 } : { x: -5.6, y: 5.4 };
  const deg = fire ? 42 : 32;
  const dx = Math.cos((deg * Math.PI) / 180),
    dy = Math.sin((deg * Math.PI) / 180);
  const kick = st === 1 ? 1.6 : st === 2 ? 0.8 : 0;
  // (long enough that the muzzle rides over the boar's head, a step behind the snout)
  const L = 27;
  // (pixel coordinates from here: the barrel drawn along its own axis)
  const hx = X(hub.x),
    hy = Y(hub.y);
  const at = (t: number) => [hx + dx * (t - kick) * k, hy - dy * (t - kick) * k] as const;
  // the trail, a beam from the axle forward to the hook on the harness (or down on the ground), wrapped in the team's
  // hide and lashed (at the gun's new length, the boar's hide alone carried the side on under a tenth of it)
  part(p, (l) => {
    const tx = r(X(trail.x)),
      ty = r(Y(trail.y)) - 1;
    bar(l, r(hx), r(hy) - 2, tx, ty - 1, 3, TEAM[2]);
    l.line(r(hx), r(hy) - 2, tx, ty - 1, TEAM[3]);
    for (const t of [0.3, 0.7]) l.set(r(hx + (tx - hx) * t), r(hy - 1 + (ty - hy) * t), STRAP[1]);
  });
  // the barrel: a bronze tube thick at the breech, banded, a flared muzzle, the breech's slot lit green
  part(p, (l) => {
    for (let t = -2.6; t <= L; t += 0.25) {
      const [x, y] = at(t);
      const rad = t < 2 ? 1.9 : t > L - 1 ? 1.9 : 1.4;
      const band = Math.abs(t - 2.6) < 0.4 || Math.abs(t - 23.4) < 0.4;
      // a team-painted band round the barrel's middle, its one big plane seen from every side
      const dyed = t > 3 && t < 23;
      l.ellipse(x, y, rad, rad, (_x, _y, _nx, ny) => (band ? BRONZE[ny < 0 ? 4 : 1] : dyed ? TEAM[ny < -0.4 ? 3 : ny < 0.3 ? 2 : 1] : BRONZE[ny < -0.4 ? 4 : ny < 0.3 ? 2 : 1]));
    }
    const [bx, by] = at(-2.2);
    l.set(r(bx), r(by), BITTER[st === 1 ? 4 : 3]);
    const [mx, my] = at(L + 0.4);
    l.set(r(mx), r(my), HOLLOW);
    if (st === 1) flare(l, mx + dx * 3, my - dy * 3, 2.6, FIRE);
    if (st === 2) puff(l, mx + dx * 3, my - dy * 4, 3, 2.4);
  });
  // the wheel, spoked and open, turning as it rolls (a solid disc read as a drum)
  // (its own rim for an outline, so the spaces between the spokes stay open: inked round, it was a solid disc)
  part(p, (l) => wheel(l, hx, hy, 5.4, a.act === 'walk' ? a.i : 0), null);
}

/** A timber wheel at (cx, cy), `R` px: an iron-shod rim, four spokes turned `turn` eighths, a bronze hub. */
function wheel(l: Pix, cx: number, cy: number, R: number, turn: number) {
  const ang = (turn * Math.PI) / 4;
  const sp = [ang, ang + Math.PI / 2].map((t) => [Math.cos(t), Math.sin(t)] as const);
  for (let y = Math.floor(cy - R); y <= cy + R; y++)
    for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      const ux = x + 0.5 - cx,
        uy = y + 0.5 - cy;
      const d = Math.hypot(ux, uy);
      if (d > R) continue;
      if (d < 1.6) l.set(x, y, BRONZE[uy < 0 ? 4 : 2]);
      else if (d > R - 1) l.set(x, y, UNIT_INK);
      else if (d > R - 1.9) l.set(x, y, IRON[uy < 0 ? 3 : 1]);
      else if (sp.some(([c, s2]) => Math.abs(ux * s2 - uy * c) < 0.55)) l.set(x, y, SOOT[uy < 0 ? 4 : 2]);
    }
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
/** The war boar's tusks: bone in its light steps, the brightest thing on the beast. */
const TUSK: Ramp = [BONE[1], BONE[2], BONE[3], BONE[4], BONE[4]];
/** A boar's snout disc: paler than its hide, so the face reads under the rider. */
const SNOUT: Ramp = [0x3a2a26, 0x5e463e, 0x846658, 0xa68472, 0xc4a28c];

function hogFront(h: Hog, a: Ask, back: boolean, o: Pose = {}): Pix {
  const p = new Pix(h.w, h.h);
  const k = h.k;
  const X = (x: number) => h.w / 2 + x * k,
    Y = (y: number) => h.foot - y * k;
  const walking = a.act === 'walk' && o.idle === undefined && o.fall === undefined;
  const down = o.fall === 1;
  const lift = (sd: number) => (walking && ((a.i === 1 && sd < 0) || (a.i === 3 && sd > 0)) ? 0.8 : 0);
  // (the war boar low, as in profile; struck, it rears a little; going over, its forehand sinks onto folded knees)
  const F = h.war?.flat ?? 1;
  const by = (h.war?.stand ?? 6.4) - (walking ? BOB[a.i] * 0.4 : 0) - (down ? 2.4 : 0) + (o.fall === 0 ? 0.6 : 0);
  const hd = headSet(a, o);
  if (h.load === 'sledge' && !back) sledgeEnd(p, a, X, Y, false, h.fill ?? 2);
  if (h.load === 'gun' && !back) towWheels(p, X, Y, false);
  if (back) headBeyond(p, X, Y, by + hd.y, hd.x, k, o, !!h.war);
  // the far legs inside the near ones
  part(p, (l) => {
    for (const sd of [-1, 1]) hogLeg(l, X, Y, sd * 2, by - 2, sd * 2, lift(-sd) * 0.5, 2, 0);
  });
  // the back running away up the screen, its bristled ridge down the middle; the near legs in the mass
  part(p, (l) => {
    ball(l, X(0), Y(by + 2.4 * F), 6.4 * k, 5 * k * F, BOAR, -0.12);
    const war = !!h.war;
    for (let x = r(X(-3)); x <= r(X(3)); x++) {
      let top = 0;
      while (top < l.h && !l.has(x, top)) top++;
      if (top < l.h) l.set(x, top, war ? FUR[3] : BOAR[0]);
      if (top < l.h && Math.abs(x - X(0)) < 2) l.set(x, top - 1, war ? BONE[3] : BOAR[0]);
    }
    // the ridge down the spine, running away up the screen (the war boar's pale)
    for (let y = r(Y(by + 7)); y <= r(Y(by + 1)); y++) if (l.has(r(X(0)), y)) l.set(r(X(0)) - 1, y, war ? (y & 1 ? BONE[3] : FUR[3]) : BOAR[1]);
    for (const sd of [-1, 1]) hogLeg(l, X, Y, sd * 4.4, by - 1.6, sd * (down ? 5.4 : 4.6), down ? 1 : lift(sd), r(2.4 * k), sd < 0 ? 3 : 2);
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
  if (h.load === 'rider') riderFront(p, a, X, Y, by + 6.6 * F, back, o);
  else if (h.load === 'gun') {
    rackFront(p, X, Y, by + 5, o);
    if (back) towWheels(p, X, Y, true);
    towBarrel(p, a, X, Y, back);
  }
  else if (back) sledgeEnd(p, a, X, Y, true, h.fill ?? 2);
  else collarFront(p, X, Y, by);
  if (!back) headOn(p, X, Y, by + hd.y, hd.x, k, o, !!h.war);
  return p;
}

/** The boar's head toward us, low under the rider: pricked ears, a wedge of a face, a broad pale snout, great tusks. */
function headOn(p: Pix, X: XF, Y: XF, by: number, hx: number, k: number, o: Pose, war: boolean) {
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
    for (const sd of [-1, 1])
      if (war) tusk(l, X(hx + sd * 2.2), Y(hy - 2.2), X(hx + sd * 6.8), Y(hy - 2.4), X(hx + sd * 6.4), Y(hy + 3.8), 1.25 * k, [], TUSK);
      else tusk(l, X(hx + sd * 2.2), Y(hy - 2), X(hx + sd * 6.2), Y(hy - 2.6), X(hx + sd * 5.8), Y(hy + 2.2), 1.2 * k, []);
  });
  if (o.idle === 2) part(p, (l) => snort(l, X(hx), Y(hy - 3.2), 0), null);
}

/** From behind, the head beyond the rider: its crown and pricked ears, the tusks' tips out either side of him. */
function headBeyond(p: Pix, X: XF, Y: XF, by: number, hx: number, k: number, o: Pose, war: boolean) {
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
    for (const sd of [-1, 1]) tusk(l, X(hx + sd * 3.2), Y(hy - 1.4), X(hx + sd * (war ? 9 : 6.4)), Y(hy - 1.8), X(hx + sd * (war ? 9.4 : 6.6)), Y(hy + (war ? 2.6 : 1.8)), (war ? 1.4 : 1) * k, [], war ? TUSK : undefined);
  });
}

function riderFront(p: Pix, a: Ask, X: XF, Y: XF, seat: number, back: boolean, o: Pose) {
  const st = a.act === 'attack' ? a.i : -1;
  // (leaning into the couched glaive, low over the boar's neck: drawn up a little to wind up, down into the thrust;
  // struck, jolted up; going over, pitched off to the side he will lie on, the viewer's right head-on and left from
  // behind: elms/rig.ts laid)
  seat += st === 0 || o.fall === 0 ? 0.6 : st === 1 ? -0.6 : 0;
  const tip = o.fall === 1 ? (back ? -3.4 : 3.4) : 0;
  const sh = seat + 4.4 - (tip ? 1.2 : 0);
  // (the shoulders go further than the hips: the body tips over)
  const T = (x: number) => X(x + tip),
    S = (x: number) => X(x + tip * 0.3);
  part(p, (l) => {
    if (back) slab(l, [[T(-2.6), Y(sh + 0.6)], [T(2.6), Y(sh + 0.6)], [S(3.6), Y(seat - 1.6)], [S(-3.6), Y(seat - 1.6)]], TEAM, 0.6, 0.4);
    slab(l, [[T(-2.6), Y(sh + 0.4)], [T(2.6), Y(sh + 0.4)], [S(2), Y(seat)], [S(-2), Y(seat)]], SOOT, back ? 0.5 : 0.64, 0.3);
    if (back) slab(l, [[T(-2.4), Y(sh + 0.6)], [T(2.4), Y(sh + 0.6)], [S(3), Y(seat - 0.6)], [S(-3), Y(seat - 0.6)]], TEAM, 0.6, 0.4);
    else slab(l, [[T(-2.4), Y(sh + 0.2)], [T(2.4), Y(sh + 0.2)], [S(2), Y(seat - 0.4)], [S(-2), Y(seat - 0.4)]], TEAM, 0.66, 0.3);
    for (const sd of [-1, 1]) {
      l.rect(r(T(sd * 2.6)) - (sd > 0 ? 2 : 0), r(Y(sh + 0.8)), 2, 2, BRONZE[3]);
      // the legs either side of the boar's back (going over, the far one swung up over it)
      const over = tip && sd * tip < 0;
      bar(l, r(S(sd * 3)) - (sd > 0 ? 1 : 0), r(Y(seat)), r(X(sd * 3.6 + (over ? tip * 0.6 : 0))) - (sd > 0 ? 1 : 0), r(Y(seat - (over ? -1.4 : back ? 1.6 : 2.6))), 2, SOOT[2]);
    }
  });
  // the couched glaive on the weapon side: head-on its blade comes at us low beside the boar's head, from behind its
  // shaft runs away over the boar's brow; going down, both arms flung up and the glaive gone from his hand
  part(p, (l) => {
    const sd = back ? 1 : -1;
    if (o.fall === 1) {
      for (const s of [-1, 1]) {
        bar(l, r(T(s * 2.6)) - (s > 0 ? 1 : 0), r(Y(sh - 0.6)), r(T(s * 5.4)) - (s > 0 ? 1 : 0), r(Y(sh + 3.8)), 2, SOOT[3]);
        l.rect(r(T(s * 5.4)) - (s > 0 ? 1 : 0), r(Y(sh + 3.8)) - 1, 2, 2, SKIN[2]);
      }
      // the glaive gone from his hand, tumbling away on the far side from his fall
      l.line(r(X(-tip * 2.6 - 2)), r(Y(sh + 5)), r(X(-tip * 1.2 + 3)), r(Y(sh + 7.6)), STRAP[3]);
      blade(l, X(-tip * 1.2 + 4.4), Y(sh + 8), X(-tip * 1.2 + 3), Y(sh + 7.6));
      return;
    }
    const reach = st === 0 ? -1.2 : st === 1 ? 1.6 : st === 2 ? 0.8 : 0;
    const hand = { x: sd * 3.4, y: sh - 1.6 };
    // the butt up behind his shoulder, the blade (toward us, lower on the screen; away, higher)
    // (from behind, out past the boar's shoulder and over its head: straight up the screen it stood as a staff, the
    // Prophet's)
    const far = back ? { x: sd * 9.6, y: sh + 1 + reach * 0.6 } : { x: sd * 2.6, y: sh - 6.4 - reach * 1.6 };
    const butt = back ? { x: sd * 2.4, y: sh - 2.6 } : { x: sd * 4, y: sh + 1.6 };
    l.line(r(X(butt.x)) - (sd > 0 ? 1 : 0), r(Y(butt.y)), r(X(far.x)) - (sd > 0 ? 1 : 0), r(Y(far.y)), STRAP[3]);
    blade(l, X(far.x + (back ? sd * 1.6 : 0)) - (sd > 0 ? 1 : 0), Y(far.y + (back ? 0.8 : -1.6)), X(far.x) - (sd > 0 ? 1 : 0), Y(far.y));
    bar(l, r(X(sd * 2.6)) - (sd > 0 ? 1 : 0), r(Y(sh - 0.6)), r(X(hand.x)) - (sd > 0 ? 1 : 0), r(Y(hand.y)), 2, SOOT[3]);
    l.rect(r(X(hand.x)) - (sd > 0 ? 1 : 0), r(Y(hand.y)), 2, 2, SKIN[2]);
  });
  headAt(p, 'rider', SKIN, back ? 'up' : 'down', T(tip * 0.3), Y(sh) + 1);
}

/** A shell rack slung on either flank under the hide, out past the boar head-on and from behind. */
function rackFront(p: Pix, X: XF, Y: XF, seat: number, o: Pose) {
  part(p, (l) => {
    slab(l, [[X(-5), Y(seat + 0.8)], [X(5), Y(seat + 0.8)], [X(5.8), Y(seat - 3.4)], [X(3), Y(seat - 2.6)], [X(0), Y(seat - 3.2)], [X(-3), Y(seat - 2.6)], [X(-5.8), Y(seat - 3.4)]], TEAM, 0.66, 0.3);
    for (const x of [-3.6, 0, 3.6]) l.set(r(X(x)), r(Y(seat + 0.2)), BRONZE[4]);
  });
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      const xi = X(sd * 6.2),
        xo = X(sd * 8.6);
      const sag = o.idle !== undefined && (o.idle + (sd > 0 ? 1 : 0)) & 2 ? 1 : 0;
      shellRack(l, Math.min(xi, xo), Math.max(xi, xo), r(Y(seat + 0.6)) + sag, r(Y(seat - 4.6)) + sag);
    }
  });
}

/**
 * The towed gun head-on and from behind. Head-on the carriage is beyond the boar, up the screen, its two wheels
 * edge-on out past the flanks, and the barrel comes forward over the boar's back at us: its mouth a ring above the
 * boar's head. From behind the carriage is nearest, the wheels at the foot, and the barrel runs away up the screen over
 * the boar, a spike with the muzzle at its top.
 */
const towAxle = (back: boolean) => (back ? 3.85 : 10.4);

function towWheels(p: Pix, X: XF, Y: XF, back: boolean) {
  const hy = towAxle(back);
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      // (from behind, tucked in at the boar's flanks: the gun a spike up the middle, not a wide cart)
      const cx = X(sd * (back ? 7.6 : 9.4));
      l.ellipse(cx, Y(hy), 1.6, 5, (_x, _y, nx) => (Math.abs(nx) > 0.5 ? IRON[2] : SOOT[3]));
    }
    l.rect(r(X(back ? -7.2 : -9)), r(Y(hy)), r(X(back ? 7.2 : 9)) - r(X(back ? -7.2 : -9)), 1, SOOT[1]);
  });
}

function towBarrel(p: Pix, a: Ask, X: XF, Y: XF, back: boolean) {
  const st = a.act === 'attack' ? a.i : -1;
  const fire = st >= 0;
  const hy = towAxle(back);
  part(p, (l) => {
    if (!back) {
      // the mouth toward us over the boar's head, higher as the trail drops to fire, kicked back a row on the shot
      const cy = Y(15.6 + (fire ? 2.4 : 0)) + (st === 1 ? 1 : 0);
      column(l, X(0), cy, Y(hy + 2), 1.6, BRONZE, 0);
      column(l, X(0), cy + 3, Y(hy + 2), 1.6, TEAM, 0.1);
      l.ellipse(X(0), cy, 2.6, 2.4, (_x, _y, nx, ny) => (nx * nx + ny * ny < 0.35 ? HOLLOW : ny < 0 ? BRONZE[4] : BRONZE[2]));
      if (st === 1) flare(l, X(0), cy - 1, 3, FIRE);
      if (st === 2) puff(l, X(0) + 1, cy - 2, 3, 2.2);
      return;
    }
    // the barrel running away up the screen past the boar, longer as it cocks up to fire, kicking back on the shot
    const top = hy + (fire ? 22 : 20) - (st === 1 ? 1.2 : 0);
    column(l, X(0), Y(top), Y(hy), (t) => 1.2 + t * 0.6, BRONZE, 0.05);
    column(l, X(0), Y(hy + 17), Y(hy + 7), 1.6, TEAM, 0.1);
    l.ellipse(X(0), Y(top), 2, 1.3, (_x, _y, _nx, ny) => (ny < 0 ? BRONZE[4] : BRONZE[2]));
    // (the shot from behind: a flash at the muzzle and the cloud rolling off either side of it, the one change at this
    // distance, kept inside the canvas so the unit stands no taller for it)
    if (st === 1) flare(l, X(0), Y(top + 0.6), 3.4, FIRE);
    if (st >= 1) puff(l, X(st === 2 ? 4.4 : -4.4), Y(top - (st === 2 ? 2 : 0.6)), 7, 4);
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

/** A bed of crystal lying level in the hopper, from row `y0` up to `y1` between x0 and x1: lumps, not shards. */
function bed(l: Pix, x0: number, x1: number, y0: number, y1: number) {
  for (let y = y1; y <= y0; y++)
    for (let x = r(x0); x <= r(x1); x++) l.set(x, y, y === y1 ? BITTER[(x + y) % 3 ? 2 : 3] : hash2(x, y, 9) > 0.7 ? BITTER[2] : BITTER[1]);
}

/** In profile, behind the boar: the chains from its collar, the hopper on its curled runners, the heap. */
function sledgeSide(p: Pix, a: Ask, X: XF, Y: XF, k: number, fill: number) {
  const glint = a.act === 'attack' ? a.i : a.act === 'walk' ? -1 : 0;
  part(p, (l) => {
    for (const [y0, y1] of [[3.4, 9.2], [2.2, 6.4]] as const) l.line(r(X(-14)), r(Y(y0)), r(X(3)), r(Y(y1)), IRON[3]);
  }, null);
  part(p, (l) => {
    // runners, curled up at the front
    l.line(r(X(-26)), r(Y(0.4)), r(X(-14.4)), r(Y(0.4)), IRON[1]);
    l.line(r(X(-14.4)), r(Y(0.4)), r(X(-13)), r(Y(2)), IRON[2]);
    // the mouth seen a little from above: its far rim a row over the near one, dark inside until the crystal fills it
    const rim = r(Y(4.8));
    for (let x = r(X(-25)); x <= r(X(-14.6)); x++) {
      l.set(x, rim - 2, IRON[3]);
      l.set(x, rim - 1, IRON[0]);
    }
    if (fill === 1) bed(l, X(-24.6), X(-15), rim - 1, rim - 2);
    // the hopper, low and wide at the mouth, rivets along a lit rim (the outline pass: the whole load flat and low, its
    // heap no higher than the boar's back)
    slab(l, [[X(-26), Y(4.8)], [X(-13.6), Y(4.8)], [X(-14.6), Y(1.2)], [X(-25), Y(1.2)]], IRON, 0.56, 0.4);
    for (let x = r(X(-25.4)); x <= r(X(-14.2)); x++) l.set(x, rim, x % 3 ? IRON[4] : BRONZE[4]);
    for (const bx of [-19, -14.6]) l.line(r(X(bx)), r(Y(4.4)), r(X(bx)), r(Y(1.6)), IRON[1]);
    // the hopper's side painted in the team's colour between its ribs, the people's mark on its one big plane
    l.poly([[X(-25), Y(4.2)], [X(-19.6), Y(4.2)], [X(-19.6), Y(1.8)], [X(-24.4), Y(1.8)]], (x, y) => tone(TEAM, 0.66 - (y - Y(4.2)) * 0.08, x, y));
    if (fill === 2) heap(l, X(-25.4), X(-14.4), rim - 1, 5 * k, glint);
  });
}

/**
 * The hopper end-on, in perspective: the board toward us from `lo` to `hi`, then the mouth back to the far rim at
 * `far` (deeper than the board is tall, as the camera looks down into it), the far end narrower and drifting off the
 * line (`sk`), the whole turned a little (`turn`), so no level band lies across the beast (the Company's brim, DISTINCTNESS).
 */
interface Hopper {
  lo: number;
  hi: number;
  far: number;
  /** Half-widths at the board's foot, its rim, and the far rim. */
  wl: number;
  wh: number;
  wf: number;
  /** The board's offset to the viewer's right, and how much further the far end drifts. */
  ox: number;
  sk: number;
  /** How far it drops toward the viewer's right, per rig unit across. */
  turn: number;
}
// (head-on, a sledge's length behind: its board tucked behind the boar's back, the open top showing over it, joined by
// the chains; at 17 rig units up it hovered over the head as a flat box)
const HOP_FAR: Hopper = { lo: 13.2, hi: 15.8, far: 20.2, wl: 6.2, wh: 6.8, wf: 4.4, ox: 0.8, sk: 1.6, turn: 0.16 };
// (from behind, the tail-board nearest, in front of the boar's rump)
const HOP_NEAR: Hopper = { lo: -3.4, hi: 0.4, far: 5, wl: 6.4, wh: 7.4, wf: 5, ox: -0.6, sk: -1.4, turn: -0.14 };

/** Head-on the hopper trails behind the boar; from behind its tail-board is nearest. Empty, the mouth is dark; part full, a bed of crystal; full, the heap stands out of it. */
function sledgeEnd(p: Pix, a: Ask, X: XF, Y: XF, near: boolean, fill: number) {
  const glint = a.act === 'attack' ? a.i : -1;
  const { lo, hi, far, wl, wh, wf, ox, sk, turn } = near ? HOP_NEAR : HOP_FAR;
  const fx = ox + sk;
  /** A point of the hopper, turned. */
  const P = (x: number, y: number): [number, number] => [X(x), Y(y - (x - ox) * turn)];
  /** The mouth's outline down to depth `d` (0 the board's rim, 1 the far rim). */
  const mouth = (d: number): [number, number][] => [P(ox - wh, hi), P(ox + wh, hi), P(ox + wh + (fx + wf - ox - wh) * d, hi + (far - hi) * d), P(ox - wh + (fx - wf - ox + wh) * d, hi + (far - hi) * d)];
  part(p, (l) => {
    // inside: the far wall's lit rim and inner face, the floor dark
    l.poly(mouth(1), IRON[2]);
    l.poly(mouth(0.86), IRON[1]);
    l.poly(mouth(0.7), IRON[0]);
    // part full, a bed of crystal lying low; full, to the far rim and the heap standing out of it
    if (fill) l.poly(mouth(fill === 1 ? (near ? 0.5 : 0.62) : 0.9), (x, y) => (hash2(x, y, 9) > 0.72 ? BITTER[2] : (x + y) % 5 ? BITTER[1] : BITTER[3]));
    if (fill === 2) {
      heap(l, X(fx - wf + 0.6), X(fx + wf - 0.6), r(P(fx, far)[1]) + 1, near ? 3 : 4, glint);
      heap(l, X(ox + (sk - wh) * 0.5 + 0.8), X(ox + (sk + wh) * 0.5 - 0.8), r(P(ox + sk * 0.5, hi + (far - hi) * 0.45)[1]), near ? 2 : 3, -1);
    }
    slab(l, [P(ox - wh, hi), P(ox + wh, hi), P(ox + wl, lo), P(ox - wl, lo)], IRON, 0.6, 0.4);
    const u = (x: number) => (x - X(0)) / (X(1) - X(0));
    for (let x = r(X(ox - wh + 0.4)); x <= r(X(ox + wh - 0.4)); x++) l.set(x, r(P(u(x), hi)[1]), x % 3 ? IRON[3] : BRONZE[4]);
    for (const bx of [-3.4, 3.4]) l.line(...P(ox + bx, hi - 0.4).map(r) as [number, number], ...P(ox + bx, lo + 0.4).map(r) as [number, number], IRON[1]);
    l.poly([P(ox - 2.4, hi - 0.9), P(ox + 2.4, hi - 0.9), P(ox + 2.4, lo + 0.6), P(ox - 2.4, lo + 0.6)], (x, y) => tone(TEAM, 0.68 - (y - Y(hi)) * 0.05, x, y));
    // from behind, the runners' ends under the board's corners
    if (near) for (const sd of [-1, 1]) l.line(...P(ox + sd * (wl + 1), lo - 0.4).map(r) as [number, number], ...P(ox + sd * (wl - 0.8), lo - 0.4).map(r) as [number, number], IRON[1]);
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

/** Head-on: the yoke over the hump, and the chains from its ends back over the boar's shoulders to the sledge. */
function collarFront(p: Pix, X: XF, Y: XF, by: number) {
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      const x0 = r(X(sd * 3.2)) - (sd > 0 ? 1 : 0),
        x1 = r(X(HOP_FAR.ox + sd * (HOP_FAR.wh - 1.4))) - (sd > 0 ? 1 : 0),
        y0 = r(Y(by + 3.6)),
        y1 = r(Y(HOP_FAR.hi + sd * (HOP_FAR.wh - 1.4) * -HOP_FAR.turn));
      for (let y = y1; y <= y0; y++) l.set(r(x0 + ((x1 - x0) * (y0 - y)) / Math.max(1, y0 - y1)), y, (y & 1 ? IRON[4] : IRON[1]));
    }
  }, null);
  part(p, (l) => {
    l.rect(r(X(-4.6)), r(Y(by + 3.6)), r(X(4.6)) - r(X(-4.6)), 2, (x) => (x % 3 ? BRONZE[3] : BRONZE[4]));
    for (const sd of [-1, 1]) l.set(r(X(sd * 4.6)) - (sd > 0 ? 1 : 0), r(Y(by + 2.6)), IRON[4]);
  });
}

const hogPaint = (h: Hog, a: Ask, o: Pose = {}) => (a.view === 'side' ? hogSide(h, a, o) : hogFront(h, a, a.view === 'up', o));
/**
 * A boar painter: at rest it snorts and flicks its tail. Struck, it rears back off braced forelegs; going over, it
 * pitches nose-down onto them; dead, it lies on its side along its heading, its load overturned with it and the rider
 * thrown clear (elms/rig.ts laid).
 */
const hogPainter = (h: Hog): Painter => ({
  w: h.w,
  h: h.h,
  foot: h.foot,
  beast: true,
  idle: 4,
  // (at rest it stands as on the walk's first step, its own beats laid over)
  paint: (a) => (a.act === 'idle' ? hogPaint(h, { ...a, act: 'walk' }, { idle: a.i }) : hogPaint(h, a)),
  fall: (a, i) => hogPaint(h, a, { fall: i ? 1 : 0 }),
  corpse: () => {
    const o: Pose = { dead: true };
    const plan = hogSide(h, { view: 'side', act: 'walk', i: 0, turn: 0 }, o);
    const face = new Pix(h.w, h.h);
    headOn(face, (x) => h.w / 2 + x * h.k, (y) => h.foot - y * h.k, 8, 0, h.k, {}, !!h.war);
    return { plan, face, head: o.head };
  },
});
export const tuskRider = hogPainter(RIDER);
export const hogtillery = hogPainter(GUNHOG);
export const hogvester = hogPainter(HAULHOG);
/** The Hogvester as its load fills (render/Looks.ts `unitVariant`): its sledge empty, then part full; full is the default. */
export const hogvesterEmpty = hogPainter({ ...HAULHOG, fill: 0 });
export const hogvesterPart = hogPainter({ ...HAULHOG, fill: 1 });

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

// (dead, its stride on its side along its heading: elms/rig.ts laid)
export const mammoth: Painter = { w: MW, h: MH, foot: MF, beast: true, paint: (a) => (a.view === 'side' ? mammothSide(a) : mammothFront(a, a.view === 'up')), corpse: () => ({ plan: mammothSide({ view: 'side', act: 'walk', i: 1, turn: 0 }) }) };

void (GREY as Ramp);
void plate;
void ({} as Gear);
