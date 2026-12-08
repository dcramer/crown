/**
 * The Mobile Construction Yak (ART-BIBLE §2, XL): a shaggy black yak, wool to its hocks, under the Construction Yurt
 * packed for the road: the lattice walls folded and strapped, the felt piled over them into a tall dome, the team
 * cloth down its face. The Yurt unfolding where it sets up is the hall's site and frame stages (hero/gnash.ts).
 */
import { Pix, hash2 } from '../Pix';
import type { Ramp } from '../palette';
import { HOLLOW, STRAP, TEAM, ball, shag, slab, tusk } from './kit';
import { BOB, part, type Ask, type Painter } from '../elms/rig';

const r = Math.round;

/** Yak wool, black-brown; the felt of the packed yurt; the lattice and jib timber. */
export const WOOL: Ramp = [0x16120f, 0x262019, 0x3a3026, 0x544636, 0x6e5e4a];
export const FELT: Ramp = [0x4a4232, 0x6a604c, 0x8a7e66, 0xa89c80, 0xc4b89a];
export const LATH: Ramp = [0x2e2014, 0x4a3420, 0x6a4c2e, 0x8a6840, 0xa88452];

const YW = 62,
  YH = 54,
  YF = 48;

/** A short pillar leg from row y0 down to the ground row `by`, a split hoof at its foot. */
function leg(l: Pix, x: number, y0: number, by: number, w: number, lit: number) {
  l.rect(r(x - w / 2), r(y0), r(w), by - r(y0), (px) => (px === r(x - w / 2) ? WOOL[lit + 1] : WOOL[lit]));
  l.rect(r(x - w / 2), by - 1, r(w), 1, (px) => (px % 2 ? HOLLOW : WOOL[0]));
}

/** The wool skirt: long locks from row `y` between x0 and x1, hanging nearly to the ground. */
function skirt(l: Pix, x0: number, x1: number, y: number, len: number, seed: number) {
  for (let x = r(x0); x <= r(x1); x++) {
    if (!l.has(x, y)) continue;
    shag(l, x, x, y, len + r(hash2(x, 5, seed) * 3), WOOL, seed);
  }
}

/** The yak in profile, facing right. */
function side(a: Ask): Pix {
  const p = new Pix(YW, YH);
  const walking = a.act === 'walk';
  const bob = walking ? BOB[a.i] : 0;
  const sw = walking ? [0, 1.4, 0, -1.4][a.i] : 0;
  const X = (x: number) => 8 + x,
    Y = (y: number) => YF - 30 + y + bob;
  const ground = (lift: boolean) => YF - (lift ? 1 : 0);
  part(p, (l) => {
    leg(l, X(10 - sw), Y(20), ground(walking && a.i === 3), 2.6, 0);
    leg(l, X(27 + sw), Y(20), ground(walking && a.i === 1), 2.6, 0);
  });
  // the tail, a long wool switch off the rump
  part(p, (l) => {
    l.line(X(4), Y(13), X(2), Y(20), WOOL[2]);
    shag(l, X(1), X(3), Y(20), 3, WOOL, 4);
  });
  // the body: a long barrel rising to the shoulder hump, the skirt hanging from the flank
  part(p, (l) => {
    ball(l, X(16), Y(17), 12, 6.6, WOOL, 0.08);
    ball(l, X(25), Y(13.4), 7, 6.6, WOOL, 0.12);
    skirt(l, X(5), X(31), Y(20), 6, 2);
    for (let x = 6; x < 31; x += 2) l.line(X(x), Y(15 + (x % 3)), X(x + (x % 4 === 0 ? 1 : 0)), Y(24), WOOL[0]);
  });
  part(p, (l) => {
    leg(l, X(12 + sw), Y(22), ground(walking && a.i === 1), 3, 1);
    leg(l, X(29 - sw), Y(22), ground(walking && a.i === 3), 3, 1);
  });
  // the head, low and forward under a forelock, the muzzle paler, horns up and forward
  part(p, (l) => {
    ball(l, X(35), Y(20), 4.6, 4.2, WOOL, 0.1);
    ball(l, X(38.4), Y(22.4), 2.6, 2.2, WOOL, 0.3);
    l.set(X(39), Y(22), HOLLOW);
    shag(l, X(31), X(36), Y(17), 3, WOOL, 7);
    l.set(X(36), Y(19), HOLLOW);
    l.set(X(36), Y(18), WOOL[4]);
  });
  part(p, (l) => tusk(l, X(33), Y(16.6), X(36), Y(15), X(37), Y(10.6), 1.4, [0.7]));
  // the pack saddle and the Yurt folded on it (the outline pass: a tall domed load): the lattice walls strapped round
  // its foot, the felt piled into a dome over them, the team cloth thrown over the front, the crown ring on top
  part(p, (l) => {
    slab(l, [[X(7), Y(10)], [X(28), Y(9)], [X(28), Y(11.4)], [X(7), Y(12)]], STRAP, 0.6, 0.3);
    slab(l, [[X(7), Y(4)], [X(27), Y(4)], [X(27.6), Y(10)], [X(6.4), Y(10)]], LATH, 0.5, 0.4);
    for (let x = 7; x < 27; x += 3) {
      l.line(X(x), Y(4), X(x + 3), Y(9), LATH[4]);
      l.line(X(x + 3), Y(4), X(x), Y(9), LATH[1]);
    }
    ball(l, X(17), Y(4), 10.6, 11, FELT, 0.18, (_x, y) => y > Y(4.6));
    // (the cloth hangs down the dome's face: a strip along the top read as trim, not as whose yak it is)
    slab(l, [[X(14), Y(-4.6)], [X(24.6), Y(-1)], [X(27), Y(6)], [X(24), Y(5)], [X(21), Y(6.6)], [X(18), Y(5.2)], [X(15), Y(6.4)], [X(12.4), Y(5)]], TEAM, 0.7, 0.35);
    for (const x of [11, 23]) l.line(X(x), Y(-3), X(x), Y(10), STRAP[3]);
    l.rect(X(15), Y(-7.6), 4, 1, LATH[4]);
    l.rect(X(16), Y(-8.6), 2, 1, LATH[3]);
  });
  return p;
}

/** Head-on (`back` false) or from behind: the wide wool mound on its stubs of legs, the pack above it. */
function front(a: Ask, back: boolean): Pix {
  const p = new Pix(YW, YH);
  const walking = a.act === 'walk';
  const bob = walking ? BOB[a.i] : 0;
  const cx = YW / 2;
  const X = (x: number) => cx + x,
    Y = (y: number) => YF - y + bob;
  const lift = (sd: number) => (walking && ((a.i === 1 && sd < 0) || (a.i === 3 && sd > 0)) ? 1 : 0);
  part(p, (l) => {
    for (const sd of [-1, 1]) leg(l, X(sd * 4.6), Y(9), YF - lift(-sd), 2.6, 0);
  });
  // the folded Yurt behind the body when it comes on, in front of it as it goes: a tall dome of felt over the
  // strapped lattice, the team cloth down its face
  const pack = () =>
    part(p, (l) => {
      slab(l, [[X(-10.4), Y(24)], [X(10.4), Y(24)], [X(11), Y(17)], [X(-11), Y(17)]], LATH, 0.5, 0.4);
      for (let x = -10; x < 10; x += 3) {
        l.line(X(x), Y(23), X(x + 3), Y(18), LATH[4]);
        l.line(X(x + 3), Y(23), X(x), Y(18), LATH[1]);
      }
      ball(l, X(0), Y(23), 10.4, 11, FELT, 0.18, (_x, y) => y > Y(22.4));
      slab(l, [[X(-5.4), Y(33)], [X(5.4), Y(33)], [X(8.6), Y(20)], [X(4), Y(21.4)], [X(0), Y(19.6)], [X(-4), Y(21.4)], [X(-8.6), Y(20)]], TEAM, 0.7, 0.35);
      for (const sd of [-1, 1]) l.line(X(sd * 7), Y(30), X(sd * 7), Y(18), STRAP[3]);
      l.rect(X(-2), Y(34.6), 4, 1, LATH[4]);
      l.rect(X(-1), Y(35.6), 2, 1, LATH[3]);
    });
  if (!back) pack();
  // the body, wider than tall, the skirt to the hocks
  part(p, (l) => {
    ball(l, X(0), Y(14), 12, 7.4, WOOL, 0.08);
    skirt(l, X(-12), X(12), r(Y(9)), 5, 3);
    for (let x = -11; x <= 11; x += 2) l.line(X(x), Y(16 - Math.abs(x) * 0.3), X(x), Y(6), WOOL[0]);
  });
  part(p, (l) => {
    for (const sd of [-1, 1]) leg(l, X(sd * 8), Y(5), YF - lift(sd), 3, sd < 0 ? 1 : 0);
  });
  if (back) {
    pack();
    // the tail down the rump
    part(p, (l) => {
      l.line(X(0), Y(15), X(0), Y(9), WOOL[2]);
      shag(l, X(-1), X(1), r(Y(9)), 3, WOOL, 6);
    });
    return p;
  }
  // the head low on the chest: a forelock over the eyes, a pale muzzle, the horns out and up
  part(p, (l) => {
    ball(l, X(0), Y(11), 5, 4.6, WOOL, 0.26);
    ball(l, X(0), Y(7.6), 3, 2.2, WOOL, 0.5);
    l.set(r(X(-1)), r(Y(7.4)), HOLLOW);
    l.set(r(X(0)), r(Y(7.4)), HOLLOW);
    shag(l, X(-4), X(4), r(Y(15)), 3, WOOL, 8);
    for (const sd of [-1, 1]) {
      l.set(r(X(sd * 2.6)) - (sd > 0 ? 1 : 0), r(Y(11.6)), HOLLOW);
      // the ears, out under the horns
      l.set(r(X(sd * 5.6)) - (sd > 0 ? 1 : 0), r(Y(12.6)), WOOL[3]);
      l.set(r(X(sd * 6.4)) - (sd > 0 ? 1 : 0), r(Y(12.2)), WOOL[2]);
    }
  });
  part(p, (l) => {
    // (out past the wool and the load, so head-on the beast under the dome is horned)
    for (const sd of [-1, 1]) tusk(l, X(sd * 3), Y(14.4), X(sd * 12), Y(13.6), X(sd * 13.4), Y(19.6), 1.4, [0.7]);
  });
  return p;
}

// (dead, its stride on its side along its heading: elms/rig.ts laid)
export const yak: Painter = { w: YW, h: YH, foot: YF, beast: true, paint: (a) => (a.view === 'side' ? side(a) : front(a, a.view === 'up')), corpse: () => ({ plan: side({ view: 'side', act: 'walk', i: 1, turn: 0 }) }) };
