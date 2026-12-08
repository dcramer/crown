/**
 * The tribute wagon: an ox hauling a two-wheeled cart of gold sacks under the owner's cloth.
 * Same sheet layout as the siege engines (8 facings × idle, walk, attack, die).
 */
import { Pix } from './Pix';
import { flipX, teamed, tint } from './mw';
import type { FrameSet, MWFrames } from './mwUnits';

const INK = 0x171717;
// hide, dark → light (kept under the pack-red test: a redder brown was swapped to team colour, a teal ox)
const OX = [0x3a2a1c, 0x56402e, 0x725640, 0x8c6e52];
const HORN = 0xe8dcc0;
const W = [0x4a3624, 0x6a4e36, 0x8a6a48, 0xa08058]; // timber, dark → light (weathered, not new-cut orange)
const SACK = [0x8a6a3c, 0xb08850, 0xd0ac70];
const GOLD = 0xe8c560;
const TK = [0xff00f1, 0xff00f2, 0xff00f3, 0xff00f4];

const SETS: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];
const DIR8: ('down' | 'up' | 'right' | 'left')[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];

function inked(fn: (q: Pix) => void): Pix {
  const q = new Pix(32, 32);
  fn(q);
  q.outline(INK);
  return q;
}

/** Facing right: cart behind, ox ahead; `step` swings the legs and turns the wheel. */
function side(step: number): Pix {
  const p = new Pix(32, 32);
  // cart: bed, load under a team cloth, wheel
  p.blit(
    inked((q) => {
      q.rect(3, 17, 13, 5, (x, y) => (y === 17 ? W[3] : x === 3 ? W[1] : W[2]));
      q.rect(3, 21, 13, 1, W[0]);
      q.ellipse(7, 15, 3, 2, (x, y) => (y < 15 ? SACK[2] : SACK[1]));
      q.ellipse(12, 15, 3, 2, (x, y) => (y < 15 ? SACK[2] : SACK[0]));
      q.rect(4, 13, 11, 2, (x) => TK[x < 8 ? 3 : 2]);
      q.set(9, 16, GOLD);
      q.set(14, 16, GOLD);
    }),
    0,
    0,
  );
  p.blit(
    inked((q) => {
      q.ellipse(9, 24, 4, 4, W[1]);
      q.ellipse(9, 24, 2, 2, W[3]);
      const a = step * 0.8;
      q.line(Math.round(9 + Math.cos(a) * 3), Math.round(24 + Math.sin(a) * 3), Math.round(9 - Math.cos(a) * 3), Math.round(24 - Math.sin(a) * 3), W[0]);
      q.set(9, 24, W[0]);
    }),
    0,
    0,
  );
  // shaft to the yoke
  p.blit(inked((q) => q.rect(15, 19, 5, 1, W[1])), 0, 0);
  // ox: body, legs, head with horns
  p.blit(
    inked((q) => {
      const sw = [0, 1, 0, -1][step % 4];
      for (const [lx, ph] of [
        [19, 1],
        [21, -1],
        [25, -1],
        [27, 1],
      ])
        q.rect(lx + sw * ph, 23, 2, 5, OX[0]);
      q.ellipse(23, 20, 6, 4, (x, y) => (y < 18 ? OX[3] : y < 21 ? OX[2] : OX[1]));
      q.rect(28, 16, 4, 5, (x, y) => (y < 18 ? OX[3] : OX[2]));
      q.set(31, 19, OX[0]);
      q.set(29, 17, INK);
    }),
    0,
    0,
  );
  p.set(29, 15, HORN);
  p.set(30, 14, HORN);
  p.set(28, 15, HORN);
  // the yoke over the neck, the shaft's end bound to it (unhitched, cart and ox read as two brown lumps)
  p.rect(26, 15, 1, 5, W[3]);
  p.set(25, 15, W[1]);
  return p;
}

/** Toward the viewer: the ox's face in front, the cart's load behind it. */
function down(step: number): Pix {
  const p = new Pix(32, 32);
  p.blit(
    inked((q) => {
      q.rect(8, 9, 16, 7, (x, y) => (y === 9 ? W[3] : W[2]));
      q.ellipse(12, 8, 3, 2, SACK[2]);
      q.ellipse(19, 8, 3, 2, SACK[1]);
      q.rect(9, 6, 14, 2, (x) => TK[x < 16 ? 3 : 2]);
      q.rect(6, 11, 2, 7, W[1]);
      q.rect(24, 11, 2, 7, W[1]);
    }),
    0,
    0,
  );
  p.blit(
    inked((q) => {
      const sw = [0, 1, 0, -1][step % 4];
      q.rect(12, 25 + Math.max(0, sw), 2, 4, OX[0]);
      q.rect(18, 25 + Math.max(0, -sw), 2, 4, OX[0]);
      q.ellipse(16, 20, 5, 5, (x, y) => (y < 18 ? OX[3] : OX[2]));
      q.rect(13, 21, 6, 6, (x, y) => (y < 23 ? OX[3] : OX[2]));
      q.set(14, 23, INK);
      q.set(17, 23, INK);
      q.rect(15, 26, 2, 1, OX[0]);
    }),
    0,
    0,
  );
  p.set(12, 20, HORN);
  p.set(11, 19, HORN);
  p.set(19, 20, HORN);
  p.set(20, 19, HORN);
  // the shafts from the cart's front to a yoke across the ox's neck
  p.rect(10, 16, 1, 3, W[2]);
  p.rect(21, 16, 1, 3, W[2]);
  p.rect(9, 18, 14, 1, W[3]);
  p.rect(9, 19, 14, 1, W[0]);
  return p;
}

/** Away from the viewer: the cart's tail and load in front, the ox's back beyond it. */
function up(step: number): Pix {
  const p = new Pix(32, 32);
  p.blit(
    inked((q) => {
      const sw = [0, 1, 0, -1][step % 4];
      // the ox's head nods on each step: from behind its legs are under the load (a camp's hid the whole walk)
      const nod = step % 2;
      q.ellipse(16, 9 + nod, 5, 5, (x, y) => (y < 8 + nod ? OX[3] : OX[2]));
      q.rect(13, 12 + Math.max(0, sw), 2, 3, OX[0]);
      q.rect(17, 12 + Math.max(0, -sw), 2, 3, OX[0]);
      q.set(16, 13, OX[0]);
    }),
    0,
    0,
  );
  p.set(12, 5 + (step % 2), HORN);
  p.set(20, 5 + (step % 2), HORN);
  p.blit(
    inked((q) => {
      q.rect(8, 15, 16, 10, (x, y) => (y > 22 ? W[1] : W[2]));
      q.ellipse(12, 16, 3, 2, SACK[2]);
      q.ellipse(19, 16, 3, 2, SACK[1]);
      q.rect(9, 14, 14, 3, (x) => TK[x < 16 ? 3 : 2]);
      q.rect(6, 18, 2, 8, W[1]);
      q.rect(24, 18, 2, 8, W[1]);
      q.rect(9, 23, 14, 1, W[0]);
    }),
    0,
    0,
  );
  // the shafts running up to the ox and the yoke over its shoulders
  p.rect(11, 11, 1, 3, W[2]);
  p.rect(20, 11, 1, 3, W[2]);
  p.rect(10, 10, 12, 1, W[3]);
  return p;
}

function draw(view: 'side' | 'down' | 'up', step: number) {
  return view === 'side' ? side(step) : view === 'down' ? down(step) : up(step);
}

export function wagonFrames(team: number): MWFrames {
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const view = D === 'left' || D === 'right' ? 'side' : D;
    const fx = (p: Pix) => teamed(D === 'left' ? flipX(p) : p, team);
    const row: Pix[] = [];
    for (const s of SETS)
      for (let i = 0; i < s.n; i++) {
        if (s.action === 'walk') row.push(fx(draw(view, i)));
        else if (s.action === 'die') row.push(tint(fx(draw(view, 0)), i === 0 ? 0.85 : i === 1 ? 0.6 : 0.4));
        else row.push(fx(draw(view, 0)));
      }
    frames.push(row);
  }
  return { frames, w: 32, h: 32, ax: 16, ay: 28, sets: SETS.map((s) => ({ ...s })) };
}
