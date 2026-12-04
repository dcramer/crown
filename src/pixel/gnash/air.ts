/**
 * The Brotherhood in the air (ART-BIBLE §2): beasts made to fly by what the Gnash bolted onto them.
 *
 * - The **Porca**: a fat war-sow hung between two bronze fan pods (the Orca's twin engines, as a pig), a team hide over
 *   her back, a bronze belly plate and a rack of Bitterium rockets slung under it.
 * - The **Recon Bladder**: a hog's bladder blown up into a balloon, veined and stitched with team hide, a timber
 *   basket under it with a spotter at his spyglass and a little prop turning behind.
 *
 * Frames in the flyers' layout (hover, beat ×4, attack ×4, then the fall), profile on the diagonals as the drakes are.
 */
import { Pix, hash2 } from '../Pix';
import { STRIKE, buckle, flipX, teamed, tint } from '../mw';
import { downed, turned } from '../flyers';
import type { FrameSet, MWFrames } from '../mwUnits';
import { BITTER, BONE, BRONZE, FIRE, HOLLOW, SKIN, SOOT, STRAP, TEAM, UNIT_INK, ball, bar, slab, tusk } from './kit';
import { flare, headAt, puff } from './folk';

const r = Math.round;

function part(p: Pix, fn: (l: Pix) => void, ink: number | null = UNIT_INK) {
  const l = new Pix(p.w, p.h);
  fn(l);
  if (ink !== null) l.outline(ink);
  p.blit(l, 0, 0);
}

/** A sow's pink-grey hide, kept off the team reds (a redder pink turns cyan on side 0). */
const SOW = [0x2e2420, 0x4a3a32, 0x6a5448, 0x8a705e, 0xa68a74];
/** The bladder: pale, sinewy, a little translucent at its lit top. */
const BLAD = [0x4a3a32, 0x6e584a, 0x927a66, 0xb49c84, 0xcebaa0];

type View = 'side' | 'down' | 'up';
type Paint = (v: View, beat: number, st: number) => Pix;

const FLY_SETS: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];
const DIR8: ('down' | 'right' | 'up' | 'left')[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];

/**
 * Every frame of a flyer: the profile on the diagonals turned a quarter toward the camera or away (`tilt` of the
 * beasts' turn: a balloon half as far), struck it tips and drops and lies squashed.
 */
function flyFrames(paint: Paint, w: number, h: number, foot: number, team: number, tilt = 1): MWFrames {
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const view: View = D === 'down' || D === 'up' ? D : 'side';
    const t = (dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0) * tilt;
    const fx = (q: Pix) => teamed(D === 'left' ? flipX(t ? turned(q, t) : q) : t ? turned(q, t) : q, team);
    const hover = fx(paint(view, 1, -1));
    const row = [hover];
    for (let i = 0; i < 4; i++) row.push(fx(paint(view, i, -1)));
    for (const st of STRIKE) row.push(fx(paint(view, st, st)));
    const b = buckle(hover, 0.8);
    row.push(tint(b, 0.92, 14), downed(hover, false, true, foot), downed(hover, true, true, foot));
    frames.push(row);
  }
  return { frames, w, h, ax: w / 2, ay: foot, sets: [...FLY_SETS] };
}

// ---------------------------------------------------------------------------
// the Porca

const PW = 56,
  PH = 44,
  PF = 40;

/** A bronze fan pod at (cx, cy): a ring seen `face` on (1 head-on, 0.4 tilted), the blades a blur turning by `beat`. */
function pod(l: Pix, cx: number, cy: number, rx: number, ry: number, beat: number) {
  l.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
    const d = nx * nx + ny * ny;
    if (d > 0.55) return ny < -0.2 ? BRONZE[4] : nx > 0.4 ? BRONZE[1] : BRONZE[3];
    // inside the duct: a dark throat, the blades two pale smears that turn, Bitterium lit at the hub
    const a = Math.atan2(ny, nx) + beat * 0.8;
    if (d < 0.06) return BITTER[3];
    return Math.abs(Math.sin(a)) < 0.3 ? BONE[1] : HOLLOW;
  });
}

function porca(v: View, beat: number, st: number): Pix {
  const p = new Pix(PW, PH);
  const bob = [0, -1, 0, 1][beat];
  const cx = PW / 2;
  if (v === 'side') {
    const X = (x: number) => cx + x,
      Y = (y: number) => 22 + y + bob;
    // the far pod, above the back
    part(p, (l) => {
      bar(l, r(X(1)), r(Y(-5)), r(X(1)), r(Y(-8)), 2, BRONZE[1]);
      pod(l, X(1.5), Y(-10), 4.4, 1.8, beat + 2);
    });
    // trotters tucked under, a curled tail
    part(p, (l) => {
      for (const x of [-6, -3, 4, 7]) l.rect(r(X(x)), r(Y(5)), 2, 2, SOW[1]);
      l.set(r(X(-12)), r(Y(-1)), SOW[2]);
      l.set(r(X(-13)), r(Y(-2)), SOW[2]);
      l.set(r(X(-13)), r(Y(0)), SOW[1]);
    });
    // the sow: a fat barrel, her head forward, ears flopped over her eyes, the snout's disc
    part(p, (l) => {
      ball(l, X(-1), Y(0), 11.4, 6.4, SOW, 0.02);
      ball(l, X(9.6), Y(0.6), 4.6, 4.4, SOW, 0.08);
      ball(l, X(13), Y(1.4), 2.2, 1.8, SOW, 0.2);
      l.rect(r(X(15)), r(Y(0.4)), 1, 3, SOW[1]);
      l.set(r(X(15)), r(Y(1.4)), HOLLOW);
      // the ear, flopped forward
      l.line(r(X(8)), r(Y(-3.6)), r(X(11)), r(Y(-1.6)), SOW[3]);
      l.line(r(X(8)), r(Y(-2.6)), r(X(11)), r(Y(-0.8)), SOW[1]);
      l.set(r(X(11.4)), r(Y(0)), HOLLOW);
      // the belly plate, riveted
      for (let x = r(X(-8)); x <= r(X(7)); x++) {
        let y = PH - 1;
        while (y > 0 && !l.has(x, y)) y--;
        if (y <= 0) continue;
        l.set(x, y, BRONZE[1]);
        l.set(x, y - 1, x % 3 ? BRONZE[2] : BRONZE[0]);
        l.set(x, y - 2, BRONZE[3]);
      }
    });
    // a little tusk, and the team hide over her back with a bronze band
    part(p, (l) => tusk(l, X(12.6), Y(2.6), X(14.4), Y(2.4), X(14), Y(0.4), 0.7, []));
    part(p, (l) => {
      // (down over her flank, to the belly plate: a saddle-sized hide was under a tenth of her, and a sow seen in a flock
      // of them showed no side)
      slab(l, [[X(-8.6), Y(-6)], [X(4.6), Y(-6.4)], [X(5.6), Y(0.6)], [X(2.4), Y(2.6)], [X(-1), Y(1.6)], [X(-4.6), Y(2.6)], [X(-9), Y(0.4)]], TEAM, 0.7, 0.3);
      for (let x = r(X(-7)); x <= X(4); x += 3) l.set(x, r(Y(-5.4)), BRONZE[4]);
    });
    // the near pod on its strut, and the rocket rack under the belly
    part(p, (l) => {
      bar(l, r(X(-2)), r(Y(-1)), r(X(-3)), r(Y(-3)), 2, BRONZE[2]);
      pod(l, X(-3), Y(-4.6), 3.4, 4, beat);
    });
    part(p, (l) => {
      const kick = st === 2 ? -1 : 0;
      const y = r(Y(7.4));
      for (let x = r(X(-4)) + kick; x <= r(X(8)) + kick; x++) {
        l.set(x, y, BRONZE[3]);
        l.set(x, y + 1, BRONZE[1]);
      }
      if (st !== 1 && st !== 2) l.set(r(X(8)) + kick + 1, y, BITTER[3]);
      if (st === 1) {
        l.rect(r(X(9)), y - 1, 3, 3, FIRE[2]);
        l.set(r(X(9)), y, FIRE[3]);
      }
    });
    return p;
  }
  // head-on and from behind: the barrel foreshortened between the two pods
  const back = v === 'up';
  const X = (x: number) => cx + x,
    Y = (y: number) => 22 + y + bob;
  part(p, (l) => {
    for (const sd of [-1, 1]) bar(l, r(X(sd * 6)), r(Y(-3)), r(X(sd * 10)), r(Y(-5)), 2, BRONZE[2]);
  });
  part(p, (l) => {
    ball(l, X(0), Y(0), 7.4, 6.4, SOW, 0.02);
    for (const sd of [-1, 1]) l.rect(r(X(sd * 3.4)) - (sd > 0 ? 1 : 0), r(Y(5.6)), 2, 2, SOW[1]);
    // the belly plate's lower edge
    for (let x = r(X(-5)); x <= r(X(5)); x++) l.set(x, r(Y(5.2)), BRONZE[x % 3 ? 2 : 0]);
  });
  part(p, (l) => {
    for (const sd of [-1, 1]) slab(l, [[X(sd * 0.6), Y(-6.8)], [X(sd * 6.4), Y(-5.4)], [X(sd * 8), Y(1.4)], [X(sd * 3.4), Y(2.2)]], TEAM, sd < 0 ? 0.7 : 0.56, 0.25);
  });
  if (back)
    part(p, (l) => {
      l.set(r(X(0)), r(Y(0)), SOW[3]);
      l.set(r(X(0)) + 1, r(Y(-1)), SOW[3]);
      l.set(r(X(0)), r(Y(-2)), SOW[2]);
    });
  else
    part(p, (l) => {
      ball(l, X(0), Y(0.6), 4.4, 4, SOW, 0.08);
      ball(l, X(0), Y(2.2), 2.4, 1.8, SOW, 0.3);
      l.set(r(X(0)) - 1, r(Y(2.2)), HOLLOW);
      l.set(r(X(0)), r(Y(2.2)), HOLLOW);
      for (const sd of [-1, 1]) {
        const ex = r(X(sd * 1.8)) - (sd > 0 ? 1 : 0);
        l.set(ex, r(Y(-0.6)), HOLLOW);
        // the ears flopped out
        l.line(r(X(sd * 3)) - (sd > 0 ? 1 : 0), r(Y(-3.4)), r(X(sd * 5.4)) - (sd > 0 ? 1 : 0), r(Y(-1)), SOW[3]);
        l.set(r(X(sd * 2.6)) - (sd > 0 ? 1 : 0), r(Y(3.4)), BONE[4]);
      }
    });
  // the pods either side, the rocket racks under
  part(p, (l) => {
    for (const sd of [-1, 1]) {
      pod(l, X(sd * 12), Y(-6), 4, 3.4, beat + (sd > 0 ? 2 : 0));
      l.rect(r(X(sd * 5)) - 1, r(Y(7)), 3, 2, BRONZE[3]);
      l.set(r(X(sd * 5)), r(Y(7)), back ? BRONZE[1] : st === 1 ? FIRE[3] : BITTER[3]);
    }
  });
  return p;
}

// ---------------------------------------------------------------------------
// the Recon Bladder

const BW = 40,
  BH = 48,
  BF = 44;

function bladder(v: View, beat: number, st: number): Pix {
  const p = new Pix(BW, BH);
  const bob = [0, -1, -1, 0][beat];
  const cx = BW / 2;
  const X = (x: number) => cx + x,
    Y = (y: number) => BF - y + bob;
  const side = v === 'side',
    back = v === 'up';
  // the ropes from the bladder's neck down to the basket
  part(
    p,
    (l) => {
      for (const sd of [-1, 1]) l.line(r(X(sd * 5)), r(Y(20)), r(X(sd * 3.4)), r(Y(10)), STRAP[3]);
    },
    null,
  );
  // the bladder: a lumpy pale bag, veins, a team hide patch stitched on, tied at the neck with bronze
  part(p, (l) => {
    ball(l, X(0), Y(29), 10.4, 10, BLAD, 0.06);
    ball(l, X(side ? -2 : 0), Y(33), 7, 5.6, BLAD, 0.18);
    // veins branching down it
    for (const [x0, k] of [[-5, 1], [-1, 2], [4, 3]] as const) {
      let x = X(x0),
        y = Y(37);
      for (let j = 0; j < 12; j++) {
        if (l.has(r(x), r(y))) l.set(r(x), r(y), j < 4 ? BLAD[2] : j < 8 ? BLAD[1] : BLAD[0]);
        x += (hash2(j, k, 5) - 0.5) * 1.6;
        y += 1.4;
      }
    }
    // the knot it was tied off at, on top
    l.rect(r(X(-1)), r(Y(39.6)), 2, 2, BLAD[1]);
    // the stitched patch of team hide
    const px = side ? 2 : back ? -3 : 1;
    // (a hand's breadth of hide on a bag this big was under a tenth of it: the patch covers its face now)
    slab(l, [[X(px - 4.6), Y(34)], [X(px + 4.4), Y(34.6)], [X(px + 4), Y(24)], [X(px - 4.8), Y(24.6)]], TEAM, 0.68, 0.25);
    for (let y = r(Y(34)); y <= r(Y(24.6)); y += 2) l.set(r(X(px - 4.8)), y, BONE[2]);
    // the neck, tied
    l.rect(r(X(-2)), r(Y(19.4)), 4, 2, BRONZE[3]);
    l.set(r(X(-2)), r(Y(19.4)), BRONZE[4]);
  });
  // the basket: tarred withies, bronze-rimmed
  part(p, (l) => {
    slab(l, [[X(-4.4), Y(10)], [X(4.4), Y(10)], [X(3.6), Y(5)], [X(-3.6), Y(5)]], SOOT, 0.66, 0.3);
    l.line(r(X(-4.4)), r(Y(10)), r(X(4.4)) - 1, r(Y(10)), BRONZE[3]);
    for (let x = r(X(-3)); x < X(3.6); x += 2) l.set(x, r(Y(7.4)), SOOT[4]);
  });
  // the spotter at his spyglass; the prop behind the basket
  const view = side ? 'side' : back ? 'up' : 'down';
  headAt(p, 'cap', SKIN, view, side ? X(0.6) + 0.5 : X(0), Y(10) + 1);
  part(p, (l) => {
    if (side) {
      const sx = st >= 0 ? 1 : 0;
      l.line(r(X(2.4)), r(Y(13.4)), r(X(6 + sx)), r(Y(13.8)), BRONZE[3]);
      l.set(r(X(6 + sx)), r(Y(13.8)), BITTER[st >= 0 ? 4 : 3]);
      // the prop on its spar, the blade drawn at one of two angles
      l.line(r(X(-4.4)), r(Y(7.4)), r(X(-7.4)), r(Y(7.4)), BRONZE[2]);
      if (beat & 1) l.line(r(X(-8)), r(Y(10)), r(X(-8)), r(Y(5)), BONE[2]);
      else l.line(r(X(-9)), r(Y(9)), r(X(-7)), r(Y(6)), BONE[2]);
    } else if (!back) {
      // the spyglass toward us: a bronze ring beside his face
      l.ellipse(X(2.6), Y(13.2), 1.4, 1.4, (x, y, nx, ny) => (nx * nx + ny * ny < 0.3 ? BITTER[st >= 0 ? 4 : 3] : BRONZE[3]));
    } else {
      l.line(r(X(0)), r(Y(6)), r(X(0)), r(Y(3)), BRONZE[2]);
      if (beat & 1) l.line(r(X(-3)), r(Y(3)), r(X(3)), r(Y(3)), BONE[2]);
      else l.line(r(X(-2)), r(Y(1.6)), r(X(2)), r(Y(4.4)), BONE[2]);
    }
  });
  // spotting (its only "attack"): a green signal flare shot off from the basket, then climbing away on its smoke
  const fx = side ? 7 : back ? -6 : 6;
  if (st === 1) part(p, (l) => flare(l, r(X(fx)), r(Y(13)), 2), null);
  if (st === 2)
    part(
      p,
      (l) => {
        puff(l, X(fx * 0.8), Y(14), 2.6, 2);
        flare(l, r(X(fx * 1.2)), r(Y(19)), 1.2);
      },
      null,
    );
  return p;
}

export const porcaFrames = (team: number) => flyFrames(porca, PW, PH, PF, team);
export const bladderFrames = (team: number) => flyFrames(bladder, BW, BH, BF, team, 0.5);
