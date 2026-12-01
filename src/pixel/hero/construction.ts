/**
 * Building sites and scaffolding, for every people that raises its buildings rather than growing
 * (the Thornwild, hero/wild.ts) or freezing them (the Rimebound, hero/rime.ts):
 *
 * - the site: the plot staked out with corner pegs and a string line, the first course of the
 *   foundation laid along its front, and the stuff to come piled at the back: stacked logs and
 *   rough stone (logs and hides for the Tuskborn and the Free Companies), the owner's pennant on a
 *   peg;
 * - the frame: the finished art's lower part standing, its top course ragged, wrapped in a
 *   scaffold of poles, ledgers, a brace and a ladder.
 *
 * Lit from the upper left; every timber is inked on its own so the scaffold stays open.
 */
import type { Faction } from '../../core/defs';
import { Pix, hash2 } from '../Pix';
import { tint } from '../mw';
import { isTeam } from '../weather';
import { ROCK, TIMBER } from './neutral';

const INK = 0x171717;
const STRING = 0x9e9478;
const HIDE = [0x4a3a2c, 0x6a5440, 0x8a7258];
const LIME = [0x6a6250, 0x8e8670, 0xb0a68a];
const TK = [0xff00f2, 0xff00f3, 0xff00f4];
/** The Wellwrought's frames and stock are bronze gone green, not timber. */
const VERD = [0x1e3a2a, 0x2e5a3e, 0x4a7e5a, 0x6a9e78];

function layer(p: Pix, fn: (q: Pix) => void, ink = true) {
  const q = new Pix(p.w, p.h);
  fn(q);
  if (ink) q.outline(INK);
  p.blit(q, 0, 0);
}

/** A peg: a short squared stake, lit on its left. */
function peg(p: Pix, x: number, y: number, h = 6) {
  // (a short dark stub read as a hole: a tall stake, pale cut top, lit left face)
  layer(p, (q) => {
    q.rect(x, y - h, 2, h, TIMBER[2]);
    q.rect(x, y - h + 1, 1, h - 1, TIMBER[3]);
    q.rect(x, y - h, 2, 1, 0x9a8462);
  });
  p.set(x + 2, y, 0x2e2418);
}

/** A dressed block: lit top row, shaded right edge. */
function block(q: Pix, x: number, y: number, w: number, h: number, ramp: number[]) {
  q.rect(x, y, w, h, ramp[1]);
  q.rect(x, y, w, 1, ramp[2]);
  q.rect(x + w - 1, y + 1, 1, h - 1, ramp[0]);
}

/** A log lying across the plot, its sawn end toward the viewer's left. */
function log(p: Pix, x: number, y: number, len: number, T = TIMBER) {
  layer(p, (q) => {
    q.rect(x, y, len, 3, T[2]);
    q.rect(x, y, len, 1, T[3]);
    q.rect(x, y + 2, len, 1, T[1]);
    // the sawn end: pale ring round a dark heart
    q.rect(x, y, 2, 3, 0x9a8462);
    q.set(x + 1, y + 1, TIMBER[1]);
  });
}

/** A heap of rough stone: a few blocks on a low mound. */
function stonePile(p: Pix, x: number, by: number, ramp: number[], seed: number) {
  const spots: [number, number, number, number][] = [
    [0, -3, 4, 3],
    [4, -3, 4, 3],
    [2, -6, 4, 3],
    [7, -2, 3, 2],
  ];
  for (const [dx, dy, w, h] of spots) {
    if (hash2(dx, dy, seed) < 0.15) continue;
    layer(p, (q) => block(q, x + dx, by + dy, w, h, ramp));
  }
}

/** A bundle of hides on a frame of poles (the Tuskborn's and the Free Companies' stock). */
function hideBundle(p: Pix, x: number, by: number) {
  layer(p, (q) => {
    q.ellipse(x + 4, by - 3, 4, 3, (xx, yy, nx, ny) => (-nx - ny > 0.5 ? HIDE[2] : -nx - ny > -0.4 ? HIDE[1] : HIDE[0]));
    q.rect(x + 1, by - 3, 7, 1, TIMBER[1]);
  });
}

/** The owner's pennant on a peg. */
function pennant(p: Pix, x: number, y: number) {
  // a triangular flag flying right from the top of a tall pole
  layer(p, (q) => {
    q.rect(x, y - 12, 1, 12, TIMBER[2]);
    for (let j = 0; j < 5; j++) q.rect(x + 1, y - 12 + j, 6 - Math.abs(j - 2) * 2, 1, TK[j < 2 ? 2 : j < 4 ? 1 : 0]);
  });
}

/**
 * A staked-out building site, `size` tiles square with `top` px of headroom (the finished art's,
 * so the sheet cell and anchor stay the same through every stage).
 */
export function siteSprite(f: Faction, size: number, top: number): Pix {
  const S = size * 16;
  const p = new Pix(S, S + top);
  const F = top;
  const camp = f === 'horn' || f === 'coin';
  const stone = f === 'well' ? LIME : ROCK.slice(3);
  // the string line round the plot, pegged at the corners
  const x0 = 2,
    x1 = S - 4,
    y0 = F + 3,
    y1 = F + S - 3;
  // (a dotted line vanished on the dirt: a solid pale string)
  p.rect(x0, y0 - 3, x1 - x0 + 2, 1, STRING);
  p.rect(x0, y1 - 3, x1 - x0 + 2, 1, STRING);
  p.rect(x0, y0 - 3, 1, y1 - y0, STRING);
  p.rect(x1 + 1, y0 - 3, 1, y1 - y0, STRING);
  for (const [x, y] of [[x0 - 1, y0 + 1], [x1, y0 + 1], [x0 - 1, y1 + 1], [x1, y1 + 1]] as const) peg(p, x, y);

  // the first courses along the front and up the left side: dressed stone laid two courses deep
  // with staggered joints, stepping down where the masons have got to; sharpened stakes for a camp
  const run = Math.floor((S - 10) * (0.55 + hash2(size, 1, 3) * 0.2));
  if (camp)
    layer(p, (q) => {
      for (let x = 4; x < 4 + run; x += 3) {
        q.rect(x, y1 - 6, 2, 5, TIMBER[2]);
        q.rect(x, y1 - 6, 1, 5, TIMBER[3]);
        q.set(x + 1, y1 - 7, TIMBER[2]);
      }
    });
  else
    layer(p, (q) => {
      const course = (x: number, y: number, w: number, off: number) => {
        q.rect(x, y, w, 3, stone[1]);
        q.rect(x, y, w, 1, stone[2]);
        for (let i = x + off; i < x + w; i += 5) q.set(i, y + 1, stone[0]), q.set(i, y + 2, stone[0]);
      };
      course(4, y1 - 5, run, 4);
      course(4, y1 - 8, run - 6, 2);
      const side = Math.max(4, Math.floor((y1 - y0) * 0.6));
      q.rect(4, y1 - 8 - side, 5, side, stone[1]);
      q.rect(4, y1 - 8 - side, 1, side, stone[2]);
      for (let y = y1 - 8 - side + 3; y < y1 - 8; y += 3) q.rect(5, y, 4, 1, stone[0]);
      q.rect(4, y1 - 8 - side, 5, 1, stone[2]);
    });

  // materials stacked at the back of the plot
  if (camp) {
    hideBundle(p, S - 15, y0 + 9);
    log(p, 8, y0 + 6, Math.min(12, S - 22));
    log(p, 9, y0 + 9, Math.min(11, S - 23));
  } else {
    stonePile(p, 7, y0 + 9, stone, size);
    // (the Wellwrought stack lengths of bronze duct, not logs)
    log(p, S - 18, y0 + 5, Math.min(12, S - 20), f === 'well' ? VERD : TIMBER);
    log(p, S - 17, y0 + 8, Math.min(12, S - 20), f === 'well' ? VERD : TIMBER);
  }
  if (size >= 3) {
    // a sawhorse with a plank across it, mid-plot
    layer(p, (q) => {
      const sx = (S >> 1) - 4,
        sy = F + (S >> 1) + 2;
      q.rect(sx, sy, 9, 1, TIMBER[3]);
      q.rect(sx, sy + 1, 9, 1, TIMBER[1]);
      q.line(sx + 1, sy + 2, sx, sy + 4, TIMBER[1]);
      q.line(sx + 7, sy + 2, sx + 8, sy + 4, TIMBER[1]);
    });
  }
  pennant(p, x1 - 1, y1 - 1);
  return p;
}

/**
 * Half-raised: the built art's top cut away to a ragged course at `cut`, wrapped in a scaffold of
 * poles and ledgers with a brace and a ladder.
 */
export function framed(built: Pix, size: number, top: number, f: Faction = 'crown'): Pix {
  // unfinished walls are raw and dusty, a step under the finished building (bright plaster drew
  // the eye from the scaffold)
  const p = tint(built, 0.82);
  const camp = f === 'horn' || f === 'coin';
  const T = f === 'well' ? VERD : TIMBER;
  const S = size * 16;
  const cut = Math.floor(top + S * 0.5 - (size >= 4 ? 8 : 4));
  // the unfinished top course: columns stop at a ragged line, a block higher here and there
  for (let x = 0; x < p.w; x++) {
    const rag = cut + (hash2(x >> 2, size, 9) < 0.35 ? -3 : 0);
    for (let y = 0; y < rag; y++) p.px[y * p.w + x] = 0;
  }
  // team trim cut through at the top leaves loose fragments of colour: the raw top courses are bare
  for (let y = cut - 3; y < cut + 5; y++)
    for (let x = 0; x < p.w; x++) {
      const c = p.px[y * p.w + x];
      if (c && (isTeam(c & 0xffffff, 0) || isTeam(c & 0xffffff, 1))) p.px[y * p.w + x] = 0x1000000 | TIMBER[1];
    }
  // re-ink the cut edge so the walls end in a line, not a slice
  const edge = new Pix(p.w, p.h);
  for (let x = 0; x < p.w; x++) {
    let y = 0;
    while (y < p.h && !p.px[y * p.w + x]) y++;
    if (y < p.h && y <= cut + 1) edge.set(x, y, INK);
  }
  p.blit(edge, 0, 0);

  const foot = top + S - 2;
  const head = cut - 7;
  const poles = size >= 4 ? [3, 21, 41, 60] : size >= 3 ? [3, 23, 44] : [3, 28];
  // the back ledger first, so the poles stand over it
  for (const y of [head + 2, Math.round((head + foot) / 2)]) {
    layer(p, (q) => {
      q.rect(poles[0], y, poles[poles.length - 1] - poles[0] + 2, 2, T[2]);
      q.rect(poles[0], y, poles[poles.length - 1] - poles[0] + 2, 1, T[3]);
    });
  }
  for (const x of poles)
    layer(p, (q) => {
      q.rect(x, head, 2, foot - head, T[2]);
      q.rect(x, head, 1, foot - head, T[3]);
    });
  // a brace across the first bay
  layer(p, (q) => q.line(poles[0] + 2, foot - 2, poles[1] - 1, head + 4, T[1]));
  // planks on the upper ledger, with a hod of stone waiting
  layer(p, (q) => {
    q.rect(poles[1] + 2, head, poles[poles.length - 1] - poles[1] - 2, 2, T[3]);
    q.rect(poles[1] + 4, head - 2, 3, 2, ROCK[3]);
  });
  // a ladder up the last bay
  const lx = poles[poles.length - 1] - 6;
  layer(p, (q) => {
    q.rect(lx, head + 2, 1, foot - head - 2, T[3]);
    q.rect(lx + 4, head + 2, 1, foot - head - 2, T[2]);
    for (let y = head + 4; y < foot; y += 3) q.rect(lx + 1, y, 3, 1, T[2]);
  });
  if (camp) {
    // rough poles lashed with hide at every joint, the tallest topped with a horned skull
    for (const x of poles)
      for (const y of [head + 2, Math.round((head + foot) / 2)]) {
        p.rect(x - 1, y - 1, 4, 1, HIDE[1]);
        p.rect(x - 1, y + 2, 4, 1, HIDE[0]);
      }
    const sx = poles[0];
    layer(p, (q) => {
      q.rect(sx - 1, head - 4, 4, 3, 0x9a9686);
      q.set(sx - 2, head - 5, 0x9a9686);
      q.set(sx + 3, head - 5, 0x9a9686);
      q.set(sx, head - 3, INK);
      q.set(sx + 2, head - 3, INK);
    });
  }
  return p;
}
