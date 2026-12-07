/**
 * The Shearman (docs/factions/DISTINCTNESS.md, the Company's outline pass): a walking wall. A long, low box wagon of
 * overlapping planks, slab-sided and taller than its oxen, two oxen yoked side by side before it, a swivel gun on a
 * post at the top centre and the coin painted on the planks. Longer than tall, twice the Powder Cart's length. The
 * oxen plod; firing, the swivel turns and smokes and the wall rocks on its wheels.
 *
 * Drawn on one wide canvas facing right (S and N head-on and from behind; the diagonals the profile turned a quarter,
 * like the mounts), through the unit batch like every unit.
 */
import { Pix } from './Pix';
import { flipX, teamed, tint } from './mw';
import { downed } from './flyers';
import { TEAM_KEY } from './palette';
import { COIN, DRAB, MADDER, OCHRE, STEEL } from './companiesPalette';
import type { FrameSet, MWFrames } from './mwUnits';

const W = 80,
  H = 44,
  FOOT = 40;
const INK = 0x171717;
/** Timber, the wagon.ts ox cart's: weathered, dark to light. */
const WOOD = [0x2a2018, 0x40322a, 0x58463a, 0x705a48, 0x86705a];
const OX = [0x3a2a1c, 0x56402e, 0x725640, 0x8c6e52];
const FAR_OX = [0x2a1e14, 0x3e2e20, 0x56402e, 0x6a5038];
const HORN = 0xe8dcc0;
const TK = TEAM_KEY;
const FLASH = [0xd09a40, 0xf0c060, 0xfff0c0];
const SMOKE = [0x6e6a62, 0x8e8a80, 0xb0aca2, 0xccc8bc];

type View = 'side' | 'down' | 'up';
/** idle, walk, attack, die: the crewed guns' layout. */
const SETS: FrameSet[] = [
  { action: 'idle', n: 4 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];
const DIR8: ('down' | 'right' | 'up' | 'left')[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];

function inked(fn: (q: Pix) => void): Pix {
  const q = new Pix(W, H);
  fn(q);
  q.outline(INK);
  return q;
}

/** Patches on the planks, the company's mending: [plank row, x from, length, ramp]. */
const PATCHES: [number, number, number, number[]][] = [
  [1, 12, 6, OCHRE],
  [2, 34, 5, MADDER],
  [3, 19, 7, DRAB],
  [4, 40, 5, OCHRE],
];

/**
 * A wall of overlapping planks from (x0, top), `w` wide and `h` tall: each board lit along its top and shadowed
 * where the next one laps over it, its top board in the side's paint, battens across. `face` 0 for a long side,
 * 1 for an end (the patches fall elsewhere).
 */
function planks(q: Pix, x0: number, top: number, w: number, h: number, face: number) {
  q.rect(x0, top, w, h, (x, y) => {
    const j = y - top,
      board = Math.floor(j / 3),
      r = j % 3;
    if (board === 0) return r === 0 ? TK[4] : r === 1 ? TK[3] : TK[1];
    const patch = PATCHES.find(([b, px, n]) => b === board && x - x0 >= px - face * 9 && x - x0 < px - face * 9 + n);
    const ramp = patch ? patch[3] : WOOD;
    return r === 0 ? ramp[Math.min(ramp.length - 1, 3)] : r === 1 ? ramp[2] : ramp[1];
  });
  // the battens: uprights holding the boards, and the corner posts
  for (let x = x0; x < x0 + w; x += face ? Math.max(4, Math.floor(w / 3)) : 10) q.rect(x, top + 3, 1, h - 3, WOOD[1]);
  q.rect(x0 + w - 1, top, 1, h, WOOD[0]);
  q.rect(x0, top, 1, h, WOOD[3]);
  // the top rail
  q.rect(x0, top - 1, w, 1, WOOD[4]);
  // clinker-built: each board's lit edge laps out past the one under it at the ends, a stepped edge in outline
  if (!face) for (let y = top + 3; y < top + h - 1; y += 3) (q.set(x0 - 1, y, WOOD[3]), q.set(x0 + w, y, WOOD[2]));
}

/** The coin painted on the boards. */
function coin(q: Pix, cx: number, cy: number) {
  q.ellipse(cx, cy, 3, 3, (x, y) => (x + y < cx + cy - 1 ? COIN[3] : x + y > cx + cy + 2 ? COIN[1] : COIN[2]));
  q.set(cx, cy, COIN[0]);
}

/** A big spoked wheel side-on, `step` turning it; `sx` narrows it (seen at a slant). */
function wheel(q: Pix, cx: number, cy: number, r: number, step: number) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > r + 0.3) continue;
      if (d > r - 1.2) q.set(x, y, x + y < cx + cy ? WOOD[4] : WOOD[2]);
      else if (d < 1.3) q.set(x, y, STEEL[3]);
      else {
        const a = Math.atan2(y - cy, x - cx) + step * (Math.PI / 8);
        const k = (((a / (Math.PI / 3)) % 1) + 1) % 1;
        q.set(x, y, k < 0.22 || k > 0.78 ? WOOD[3] : 0x1e1812);
      }
    }
}

/**
 * An ox in profile facing right, the top of its hump at (x, y): a deep, square body on short posts of legs with the
 * belly clear, the neck dropping to a long head carried low and out ahead, a horn up off the poll, legs plodding
 * through `step` (a diagonal pair at a time), `dip` its head lowered a row (cropping). `legs` false: the far ox of a
 * yoked pair, its legs hidden behind the near one's.
 */
function ox(q: Pix, x: number, y: number, step: number, R: number[], dip = 0, legs = true) {
  const sw = [0, 1, 0, -1][step % 4];
  const belly = y + 7;
  if (legs)
    for (const [lx, ph, far] of [
      [-13, 1, 1],
      [-9, -1, 0],
      [-2, -1, 1],
      [2, 1, 0],
    ] as const) {
      const s = sw * ph * 2;
      // a lifted hoof a row off the ground
      q.rect(x + lx + s, belly, 2, FOOT - belly + 1 - (s > 0 ? 1 : 0), far ? R[0] : R[1]);
    }
  // the body: rump to shoulder, rounded at the corners, the hump at the withers
  q.rect(x - 13, y + 1, 17, 6, (xx, yy) => ((xx === x - 13 || xx === x + 3) && (yy === y + 1 || yy === y + 6) ? null : yy < y + 3 ? R[3] : yy < y + 5 ? R[2] : R[1]));
  q.rect(x - 3, y, 6, 1, R[3]);
  // the tail down the rump, a tuft at its end
  q.rect(x - 14, y + 2, 1, 6, R[1]);
  q.rect(x - 15, y + 7, 2, 2, R[0]);
  // the neck down and forward to a long head held low, out past the forelegs, a dark muzzle
  const hy = y + 4 + dip;
  q.rect(x + 4, y + 1, 3, 4 + dip, R[2]);
  q.rect(x + 6, hy, 5, 3, (_, yy) => (yy === hy ? R[3] : R[2]));
  q.rect(x + 10, hy + 1, 2, 3, R[1]);
  q.set(x + 8, hy + 1, INK);
  // the horn: up off the poll and curving forward
  q.rect(x + 6, hy - 3, 2, 3, HORN);
  q.set(x + 8, hy - 4, HORN);
}

/** The swivel gun on its post, at (x, top) the post's head. `aim`: 0 at rest along the wagon, 1 turned toward us, 2 levelled ahead. */
function swivel(q: Pix, x: number, top: number, aim: number, recoil = 0) {
  q.rect(x, top, 2, 8, WOOD[2]);
  q.rect(x, top, 1, 8, WOOD[3]);
  // the fork
  q.rect(x - 1, top - 1, 4, 1, STEEL[2]);
  if (aim === 1) {
    // swung toward the viewer: a short barrel end-on, its muzzle a ring
    q.rect(x - 2, top - 4, 5, 3, STEEL[2]);
    q.rect(x - 1, top - 4, 3, 1, STEEL[4]);
    q.set(x, top - 3, INK);
    q.rect(x - 4, top - 3, 2, 1, STEEL[1]);
  } else {
    const len = aim === 2 ? 13 : 11;
    const x0 = x - 4 - recoil;
    q.rect(x0, top - 3, len, 2, (_, yy) => (yy === top - 3 ? STEEL[3] : STEEL[1]));
    q.rect(x0 - 1, top - 3, 1, 2, STEEL[2]);
    q.rect(x0 + len - 1, top - 4, 1, 4, STEEL[3]);
  }
}

/**
 * Profile, facing right. `step` the plod and the wheels, `fire` the shot's stage (0 none, 1 aimed, 2 the flash,
 * 3 the smoke), `aim` the swivel's turn, `rock` the wall thrown back by the shot, `dip` the oxen cropping.
 */
function side(step: number, aim: number, fire: number, rock: number, dip: number): Pix {
  const p = new Pix(W, H);
  const top = 17 + (rock ? 1 : 0);
  // the far ox beyond the near one: its back a row higher and its head a step ahead
  p.blit(inked((q) => ox(q, 68, 24, step, FAR_OX, dip ? 0 : 1, false)), 0, 0);
  p.blit(
    inked((q) => {
      // the pole and its chains from the wagon's front to the yoke
      q.rect(47 - rock, 30, 9, 1, WOOD[1]);
      planks(q, 4 - rock, top, 43, 34 - top, 0);
      // loopholes along the top board's foot
      for (const lx of [11, 23, 37]) q.rect(lx - rock, top + 4, 3, 1, 0x1e1812);
      coin(q, 17 - rock, 27);
    }),
    0,
    0,
  );
  p.blit(
    inked((q) => {
      wheel(q, 11 - rock, 35, 5, step);
      wheel(q, 39 - rock, 35, 5, step);
    }),
    0,
    0,
  );
  p.blit(
    inked((q) => {
      ox(q, 66, 26, step, OX, dip);
      // the yoke across the near ox's neck
      q.rect(70, 27, 1, 5, WOOD[3]);
    }),
    0,
    0,
  );
  p.blit(inked((q) => swivel(q, 25 - rock, top - 8, aim, fire === 2 ? 1 : 0)), 0, 0);
  if (aim !== 1) {
    const mx = 25 - rock + 9 + (aim === 2 ? 2 : 0);
    const my = top - 10;
    if (fire === 2) {
      p.rect(mx, my - 1, 3, 3, FLASH[1]);
      p.set(mx + 1, my, FLASH[2]);
      p.set(mx + 3, my, FLASH[0]);
      p.set(mx + 1, my - 2, FLASH[0]);
      for (const [x, y, r] of [[mx + 5, my - 2, 3], [mx + 2, my - 4, 2.4], [mx + 8, my, 2]] as const) p.ellipse(x, y, r, r * 0.8, SMOKE[2]);
    } else if (fire === 3) {
      for (const [x, y, r] of [[mx + 4, my - 4, 4], [mx + 8, my - 2, 3], [mx, my - 6, 2.6], [mx - 6, my - 3, 2]] as const) p.ellipse(x, y, r, r * 0.8, SMOKE[1]);
      p.ellipse(mx + 3, my - 6, 2, 1.2, SMOKE[3]);
    }
  } else if (fire === 1) p.ellipse(24, top - 13, 1.5, 1, SMOKE[2]);
  return p;
}

/** Head-on: the yoked pair's heads and horns before the wagon's planked front, the swivel over it. */
function down(step: number, aim: number, fire: number, rock: number, dip: number): Pix {
  const p = new Pix(W, H);
  const top = 9 + rock;
  p.blit(
    inked((q) => {
      planks(q, 24, top, 33, 27 - top, 1);
      coin(q, 40, top + 6);
      for (const lx of [28, 50]) q.rect(lx, top + 4, 3, 1, 0x1e1812);
    }),
    0,
    0,
  );
  // the wheels edge-on at its sides
  p.blit(
    inked((q) => {
      for (const wx of [21, 57]) {
        q.rect(wx, 21, 3, 11, WOOD[2]);
        q.rect(wx, 21, 1, 11, WOOD[4]);
        q.set(wx + 1, 26 + (step % 2 ? 2 : -2), WOOD[4]);
      }
    }),
    0,
    0,
  );
  p.blit(inked((q) => swivelFront(q, 40, top - 8, aim)), 0, 0);
  // the oxen side by side, their heads low and toward us
  for (const [cx, ph] of [
    [33, 1],
    [47, -1],
  ] as const)
    p.blit(
      inked((q) => {
        const sw = [0, 1, 0, -1][step % 4] * ph;
        q.rect(cx - 3, 34, 2, 7 - Math.max(0, sw), OX[1]);
        q.rect(cx + 2, 34, 2, 7 - Math.max(0, -sw), OX[1]);
        q.ellipse(cx + 0.5, 30, 5.5, 3.5, (_, y) => (y < 29 ? OX[3] : OX[2]));
        const hy = 30 + dip;
        q.rect(cx - 2, hy, 5, 6, (_, y) => (y < hy + 2 ? OX[3] : OX[2]));
        q.rect(cx - 1, hy + 5, 3, 1, OX[0]);
        q.set(cx - 1, hy + 2, INK);
        q.set(cx + 1, hy + 2, INK);
        // horns out to the sides and up at the tips, a lyre clear of the wagon's foot
        q.rect(cx - 5, hy, 3, 1, HORN);
        q.rect(cx - 6, hy - 2, 1, 2, HORN);
        q.rect(cx + 3, hy, 3, 1, HORN);
        q.rect(cx + 6, hy - 2, 1, 2, HORN);
      }),
      0,
      0,
    );
  // the yoke across both necks
  p.rect(30, 32 + dip, 21, 1, WOOD[3]);
  smoke(p, 40, top - 12, aim === 1 ? fire : 0);
  return p;
}

/** The swivel seen from the front (`back` from behind): end-on when aimed at us, across the post when turned. */
function swivelFront(q: Pix, x: number, top: number, aim: number, back = false) {
  q.rect(x - 1, top, 2, 8, WOOD[2]);
  q.rect(x - 2, top - 1, 4, 1, STEEL[2]);
  if (aim === 1 || aim === 2) {
    q.ellipse(x - 0.5, top - 3, 2.4, 2, STEEL[back ? 2 : 3]);
    if (!back) q.rect(x - 1, top - 3, 1, 1, INK);
  } else {
    q.rect(x - 7, top - 3, 14, 2, (_, y) => (y === top - 3 ? STEEL[3] : STEEL[1]));
    q.rect(x + 6, top - 4, 1, 4, STEEL[3]);
  }
}

function smoke(p: Pix, x: number, y: number, fire: number) {
  if (fire === 2) {
    p.ellipse(x, y + 2, 2.5, 2.5, FLASH[2]);
    p.ellipse(x - 3, y - 2, 3, 2.4, SMOKE[2]);
    p.ellipse(x + 4, y - 1, 2.6, 2, SMOKE[2]);
  } else if (fire === 3) {
    p.ellipse(x, y - 3, 5, 3, SMOKE[1]);
    p.ellipse(x - 5, y - 1, 3, 2, SMOKE[2]);
    p.ellipse(x + 2, y - 6, 2, 1.4, SMOKE[3]);
  }
}

/** From behind: the wagon's back, its door and the swivel's breech, the oxen beyond it all but their horns. */
function up(step: number, aim: number, fire: number, rock: number, dip: number): Pix {
  const p = new Pix(W, H);
  const top = 16 - rock;
  // the horns and the far yoke over the wagon's top, beyond it
  for (const cx of [33, 47]) {
    p.rect(cx - 5, top + 2 - dip, 3, 1, HORN);
    p.rect(cx + 3, top + 2 - dip, 3, 1, HORN);
  }
  p.blit(
    inked((q) => {
      planks(q, 24, top, 33, 36 - top, 1);
      // the door: a darker leaf down the middle on iron hinges
      q.rect(36, top + 5, 9, 36 - top - 6, (x, y) => (x === 36 ? WOOD[1] : (y - top) % 3 === 2 ? WOOD[0] : WOOD[2]));
      q.rect(37, top + 8, 7, 1, STEEL[2]);
      q.rect(37, top + 15, 7, 1, STEEL[2]);
      coin(q, 30, top + 9);
    }),
    0,
    0,
  );
  p.blit(
    inked((q) => {
      for (const wx of [21, 57]) {
        q.rect(wx, 30, 3, 10, WOOD[2]);
        q.rect(wx + 2, 30, 1, 10, WOOD[4]);
        q.set(wx + 1, 35 + (step % 2 ? 2 : -2), WOOD[4]);
      }
    }),
    0,
    0,
  );
  p.blit(inked((q) => swivelFront(q, 40, top - 8, aim ? 1 : 0, true)), 0, 0);
  smoke(p, 40, top - 12, fire);
  return p;
}

function draw(view: View, step: number, aim: number, fire: number, rock: number, dip: number) {
  return view === 'side' ? side(step, aim, fire, rock, dip) : view === 'down' ? down(step, aim, fire, rock, dip) : up(step, aim, fire, rock, dip);
}

/**
 * A profile turned a quarter toward the camera (1) or away (-1): foreshortened, the front end lowered (nearer) or
 * raised (flyers.ts turned shears a long wagon too steeply).
 */
function slant(src: Pix, tilt: number): Pix {
  const out = new Pix(src.w, src.h);
  const cx = src.w / 2;
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const sx = Math.round(cx + (x - cx) / 0.85);
      const sy = y - Math.round((sx - cx) * 0.1 * tilt);
      if (sx < 0 || sy < 0 || sx >= src.w || sy >= src.h) continue;
      const v = src.px[sy * src.w + sx];
      if (v) out.px[y * src.w + x] = v;
    }
  return out;
}

/** The wreck: the wall thrown down, smoking, then cold. */
function burst(p: Pix): Pix {
  const q = p.clone();
  for (const [x, y, r, c] of [[-8, 0, 4, 0], [4, -2, 4.5, 0], [-2, -6, 3.5, 1], [10, 1, 3, 1], [-14, -3, 2.5, 2]] as const) q.ellipse(40 + x, 30 + y, r, r * 0.8, SMOKE[c]);
  q.ellipse(38, 30, 3.5, 2.4, FLASH[0]);
  q.ellipse(38, 30, 1.6, 1, FLASH[2]);
  return q;
}

/** Every frame of the Shearman, in the crewed guns' layout: idle, plod, the swivel's shot, the wreck. */
export function shearmanFrames(team: number): MWFrames {
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const view: View = D === 'left' || D === 'right' ? 'side' : D;
    const tilt = dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0;
    const fx = (p: Pix) => {
      const q = tilt ? slant(p, tilt) : p;
      return teamed(D === 'left' ? flipX(q) : q, team);
    };
    const at = (step: number, aim: number, fire: number, rock: number, dip: number) => fx(draw(view, step, aim, fire, rock, dip));
    const rest = at(0, 0, 0, 0, 0);
    // idle: the oxen drop their heads to crop and lift them, and the swivel's crew turns it on its post
    const row: Pix[] = [rest, at(0, 0, 0, 0, 1), at(0, 0, 0, 0, 2), at(0, 1, 0, 0, 1)];
    for (let i = 0; i < 4; i++) row.push(at(i, 0, 0, 0, 0));
    // the swivel turns, levels, fires (the wall rocks back on its wheels), and the smoke rolls off
    row.push(at(0, 1, 1, 0, 0), at(0, 2, 0, 0, 0), at(0, 2, 2, 1, 0), at(0, 2, 3, 0, 0));
    const wreck = downed(draw(view, 0, 0, 0, 0, 0), false, false, FOOT);
    const smoking = wreck.clone();
    smoking.ellipse(36, 34, 3, 2, SMOKE[1]);
    smoking.ellipse(40, 31, 2, 1.4, SMOKE[2]);
    row.push(tint(fx(burst(draw(view, 0, 0, 0, 1, 0))), 0.95, 8), fx(smoking), tint(fx(wreck), 0.8));
    frames.push(row);
  }
  return { frames, w: W, h: H, ax: W / 2, ay: FOOT, sets: SETS.map((x) => ({ ...x })) };
}
