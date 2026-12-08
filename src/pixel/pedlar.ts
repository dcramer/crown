/**
 * The Pedlar's Wagon: a mule hauling a little hooped cart under patched canvas, pots and a lantern
 * swinging off the bows. Neutral, so no team cloth; its one bright note is the lantern (fire).
 * Same sheet layout as the tribute wagon (8 facings × idle, walk, attack, die).
 */
import { Pix } from './Pix';
import { flipX, tint } from './mw';
import type { FrameSet, MWFrames } from './mwUnits';

const INK = 0x171717;
const MULE = [0x3a3430, 0x524a42, 0x6c6258, 0x867a6c];
const MUZZLE = 0xb8a890;
const W = [0x4a3624, 0x6a4e36, 0x8a6a48, 0xa08058];
// canvas, shadow → lit, with two faded patches (madder and woad)
const CANVAS = [0x8a7e64, 0xa89a7a, 0xc4b694, 0xd8cca8];
const PATCH = [0x7a3a2c, 0x3e5068];
const POT = [0x5a4a3a, 0x8a6a40];
const LAMP = [0xffd27a, 0xf0a040];

const SETS: FrameSet[] = [
  { action: 'idle', n: 2 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 1 },
  { action: 'die', n: 3 },
];
const DIR8: ('down' | 'up' | 'right' | 'left')[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];

function inked(fn: (q: Pix) => void): Pix {
  const q = new Pix(32, 32);
  fn(q);
  q.outline(INK);
  return q;
}

const canvas = (x: number, y: number, x0: number, w: number, top: number) => {
  // hoop ribs every few pixels, light on the crown of the hood
  if ((x - x0) % 4 === 0) return CANVAS[0];
  return y < top + 2 ? CANVAS[3] : y < top + 5 ? CANVAS[2] : CANVAS[1];
};

/** Facing right: cart behind, mule ahead. `step` swings legs and wheel, `sway` the lantern. */
function side(step: number, sway: number): Pix {
  const p = new Pix(32, 32);
  p.blit(
    inked((q) => {
      // bed and hooped canvas hood
      q.rect(2, 18, 15, 4, (x, y) => (y === 18 ? W[3] : x === 2 ? W[1] : W[2]));
      q.rect(2, 21, 15, 1, W[0]);
      q.ellipse(9, 17, 8, 7, (x, y) => (y > 17 ? null : canvas(x, y, 1, 16, 10)));
      // patches
      q.rect(5, 13, 3, 2, PATCH[0]);
      q.rect(12, 15, 2, 2, PATCH[1]);
      // pots on a peg by the tailboard
      q.ellipse(3, 20, 1, 1, POT[0]);
      q.set(5, 20, POT[1]);
    }),
    0,
    0,
  );
  p.blit(
    inked((q) => {
      q.ellipse(10, 24, 4, 4, W[1]);
      q.ellipse(10, 24, 2, 2, W[3]);
      const a = step * 0.8;
      q.line(Math.round(10 + Math.cos(a) * 3), Math.round(24 + Math.sin(a) * 3), Math.round(10 - Math.cos(a) * 3), Math.round(24 - Math.sin(a) * 3), W[0]);
      q.set(10, 24, W[0]);
    }),
    0,
    0,
  );
  // shafts, and the lantern on its crook over the front bow
  p.blit(inked((q) => q.rect(16, 20, 4, 1, W[1])), 0, 0);
  p.line(17, 10, 18, 9, W[0]);
  p.set(19 + sway, 10, W[0]);
  p.set(19 + sway, 11, LAMP[1]);
  p.set(19 + sway, 12, LAMP[0]);
  // mule: slighter than the ox, long ears, pale muzzle
  p.blit(
    inked((q) => {
      const sw = [0, 1, 0, -1][step % 4];
      // a hind pair and a fore pair, each a far leg in shadow beside a near one (four 1px posts in a row
      // read as a comb)
      for (const [lx, ph] of [
        [20, 1],
        [27, -1],
      ]) {
        q.rect(lx + 1 - sw * ph, 23, 1, 5, MULE[0]);
        q.rect(lx + sw * ph, 23, 1, 5, MULE[1]);
        q.set(lx + sw * ph, 27, INK);
      }
      q.ellipse(24, 20, 5, 3, (x, y) => (y < 19 ? MULE[3] : y < 21 ? MULE[2] : MULE[1]));
      q.rect(28, 16, 3, 5, (x, y) => (y < 18 ? MULE[2] : MULE[1]));
      q.rect(29, 19, 3, 2, MUZZLE);
      q.set(29, 17, INK);
      q.rect(28, 12, 1, 4, MULE[1]);
      q.rect(30, 13, 1, 3, MULE[2]);
    }),
    0,
    0,
  );
  return p;
}

/** Toward the viewer: the mule's long face, the hood rising behind it. */
function down(step: number, sway: number): Pix {
  const p = new Pix(32, 32);
  p.blit(
    inked((q) => {
      q.ellipse(16, 11, 9, 8, (x, y) => (y > 12 ? null : canvas(x, y, 7, 18, 3)));
      // the hood's open front, dark inside its bows (a closed pale dome over the mule read as a mushroom)
      q.ellipse(16, 11, 5, 5, (x, y) => (y > 12 ? null : 0x2a2018));
      q.rect(7, 11, 18, 6, (x, y) => (y === 11 ? W[3] : W[2]));
      q.rect(9, 6, 3, 2, PATCH[1]);
      q.rect(6, 12, 2, 7, W[1]);
      q.rect(24, 12, 2, 7, W[1]);
    }),
    0,
    0,
  );
  p.set(22 + sway, 9, W[0]);
  p.set(22 + sway, 10, LAMP[1]);
  p.set(22 + sway, 11, LAMP[0]);
  p.blit(
    inked((q) => {
      const sw = [0, 1, 0, -1][step % 4];
      q.rect(13, 25 + Math.max(0, sw), 1, 4, MULE[0]);
      q.rect(18, 25 + Math.max(0, -sw), 1, 4, MULE[0]);
      q.ellipse(16, 21, 4, 4, (x, y) => (y < 19 ? MULE[3] : MULE[2]));
      q.rect(14, 21, 5, 6, (x, y) => (y < 24 ? MULE[2] : MUZZLE));
      q.set(14, 22, INK);
      q.set(18, 22, INK);
      q.rect(12, 14, 1, 4, MULE[1]);
      q.rect(20, 14, 1, 4, MULE[1]);
    }),
    0,
    0,
  );
  return p;
}

/** Away from the viewer: the cart's tailboard and pots in front, the mule's ears beyond. */
function up(step: number, sway: number): Pix {
  const p = new Pix(32, 32);
  p.blit(
    inked((q) => {
      const sw = [0, 1, 0, -1][step % 4];
      // the mule's head nods on each step (its legs are under the cart from behind, and the walk stood still)
      const nod = step % 2;
      q.ellipse(16, 8 + nod, 4, 4, (x, y) => (y < 7 + nod ? MULE[3] : MULE[2]));
      q.rect(14, 11 + Math.max(0, sw), 1, 3, MULE[0]);
      q.rect(18, 11 + Math.max(0, -sw), 1, 3, MULE[0]);
      q.rect(13, 2 + nod, 1, 4, MULE[1]);
      q.rect(19, 2 + nod, 1, 4, MULE[1]);
    }),
    0,
    0,
  );
  p.blit(
    inked((q) => {
      q.ellipse(16, 20, 9, 8, (x, y) => (y > 21 ? null : canvas(x, y, 7, 18, 12)));
      q.ellipse(16, 20, 5, 5, (x, y) => (y > 21 ? null : 0x2a2018));
      q.rect(7, 20, 18, 6, (x, y) => (y > 24 ? W[1] : W[2]));
      q.rect(8, 25, 16, 1, W[0]);
      q.rect(19, 15, 3, 3, PATCH[0]);
      // the pots swing on their peg as the lantern does from the front: at rest too, so it doesn't stand dead still
      q.ellipse(11, 23, 1, 1, POT[0]);
      q.ellipse(14 + sway, 23, 1, 1, POT[1]);
      q.rect(6, 20, 2, 7, W[1]);
      q.rect(24, 20, 2, 7, W[1]);
    }),
    0,
    0,
  );
  return p;
}

function draw(view: 'side' | 'down' | 'up', step: number, sway: number) {
  return view === 'side' ? side(step, sway) : view === 'down' ? down(step, sway) : up(step, sway);
}

export function pedlarFrames(): MWFrames {
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const view = D === 'left' || D === 'right' ? 'side' : D;
    const fx = (p: Pix) => (D === 'left' ? flipX(p) : p);
    const row: Pix[] = [];
    for (const s of SETS)
      for (let i = 0; i < s.n; i++) {
        if (s.action === 'walk') row.push(fx(draw(view, i, i % 2)));
        else if (s.action === 'idle') row.push(fx(draw(view, 0, i)));
        else if (s.action === 'die') row.push(tint(fx(draw(view, 0, 0)), i === 0 ? 0.85 : i === 1 ? 0.6 : 0.4));
        else row.push(fx(draw(view, 0, 0)));
      }
    frames.push(row);
  }
  return { frames, w: 32, h: 32, ax: 16, ay: 28, sets: SETS.map((s) => ({ ...s })) };
}
