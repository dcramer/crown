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
/**
 * The grain a site is drawn at: `s` an art pixel's place in texels (`d` texels an art pixel), `w` a line's weight. A
 * line is drawn at the texel where `d` > 1, not the art pixel quadrupled: the 4× finished art beside it was drawn so,
 * and a quadrupled 1× site stood in 6px blocks at the opening zoom, the coarsest thing in a base.
 */
const grain = (d: number) => ({ s: (v: number) => Math.round(v * d), w: (n: number) => (d === 1 ? n : Math.max(1, Math.round(n * d * 0.6))) });

/** Halfway between two colours. */
const mix = (a: number, b: number) => (((a & 0xfefefe) + (b & 0xfefefe)) >> 1) & 0xffffff;

/** A line `t` texels thick, stepped across. */
function thick(q: Pix, x0: number, y0: number, x1: number, y1: number, t: number, c: number) {
  for (let k = 0; k < t; k++) q.line(x0 + k, y0, x1 + k, y1, c);
}

/** A peg: a short squared stake, lit on its left (drawn into a layer; its shadow onto the site). */
function peg(q: Pix, p: Pix, x: number, y: number, d: number, h = 6) {
  const { s, w } = grain(d);
  // (a short dark stub read as a hole: a tall stake, pale cut top, lit left face)
  q.rect(x, y - s(h), w(2), s(h), TIMBER[2]);
  q.rect(x, y - s(h) + w(1), w(1), s(h) - w(1), TIMBER[3]);
  q.rect(x, y - s(h), w(2), w(1), 0x9a8462);
  p.rect(x + w(2), y, w(1), w(1), 0x2e2418);
}

/** A dressed block: lit top row, shaded right edge (and, drawn fine, a few chips). */
function block(q: Pix, x: number, y: number, w: number, h: number, ramp: number[], d: number) {
  const t = grain(d).w(1);
  q.rect(x, y, w, h, ramp[1]);
  q.rect(x, y, w, t, ramp[2]);
  q.rect(x + w - t, y + t, t, h - t, ramp[0]);
  if (d > 1) for (let i = x + 2; i < x + w - t - 1; i += 3) if (hash2(i, y, 41) < 0.35) q.set(i, y + t + 1 + ((i * 7) % Math.max(1, h - t - 3)), ramp[0]);
}

/** A log lying across the plot, its sawn end toward the viewer's left. */
function log(p: Pix, x: number, y: number, len: number, d: number, T = TIMBER) {
  const { w } = grain(d);
  layer(p, (q) => {
    q.rect(x, y, len, w(3), T[2]);
    q.rect(x, y, len, w(1), T[3]);
    q.rect(x, y + w(3) - w(1), len, w(1), T[1]);
    // the sawn end: pale ring round a dark heart
    q.rect(x, y, w(2), w(3), 0x9a8462);
    q.rect(x + (w(2) >> 1), y + (w(3) >> 1), w(1), w(1), TIMBER[1]);
  });
}

/** A heap of rough stone: a few blocks on a low mound. */
function stonePile(p: Pix, x: number, by: number, ramp: number[], seed: number, d: number) {
  const { s } = grain(d);
  const spots: [number, number, number, number][] = [
    [0, -3, 4, 3],
    [4, -3, 4, 3],
    [2, -6, 4, 3],
    [7, -2, 3, 2],
  ];
  for (const [dx, dy, w, h] of spots) {
    if (hash2(dx, dy, seed) < 0.15) continue;
    layer(p, (q) => block(q, x + s(dx), by + s(dy), s(w), s(h), ramp, d));
  }
}

/** A bundle of hides on a frame of poles (the Tuskborn's and the Free Companies' stock). */
function hideBundle(p: Pix, x: number, by: number, d: number) {
  const { s, w } = grain(d);
  layer(p, (q) => {
    q.ellipse(x + s(4), by - s(3), s(4), s(3), (xx, yy, nx, ny) => (-nx - ny > 0.5 ? HIDE[2] : -nx - ny > -0.4 ? HIDE[1] : HIDE[0]));
    q.rect(x + s(1), by - s(3), s(7), w(1), TIMBER[1]);
  });
}

/** The owner's pennant on a peg. */
function pennant(p: Pix, x: number, y: number, d: number) {
  const { s, w } = grain(d);
  // a triangular flag flying right from the top of a tall pole
  layer(p, (q) => {
    q.rect(x, y - s(12), w(1), s(12), TIMBER[2]);
    for (let j = 0; j < s(5); j++) {
      const t = d === 1 ? j : (j + 0.5) / d - 0.5;
      q.rect(x + w(1), y - s(12) + j, Math.max(1, Math.round((6 - Math.abs(t - 2) * 2) * d)), 1, TK[t < 1.5 ? 2 : t < 3.5 ? 1 : 0]);
    }
  });
}

/**
 * A staked-out building site, `size` tiles square with `top` px of headroom (the finished art's,
 * so the sheet cell and anchor stay the same through every stage), at `d` texels an art pixel.
 */
export function siteSprite(f: Faction, size: number, top: number, d = 1): Pix {
  const { s, w } = grain(d);
  const S = size * 16;
  const p = new Pix(S * d, (S + top) * d);
  const camp = f === 'horn' || f === 'coin';
  const stone = f === 'well' ? LIME : ROCK.slice(3);
  // the string line round the plot, pegged at the corners
  const x0 = s(2),
    x1 = s(S - 4),
    y0 = s(top + 3),
    y1 = s(top + S - 3);
  // (a dotted line vanished on the dirt: a solid pale string)
  p.rect(x0, y0 - s(3), x1 + s(1) + w(1) - x0, w(1), STRING);
  p.rect(x0, y1 - s(3), x1 + s(1) + w(1) - x0, w(1), STRING);
  p.rect(x0, y0 - s(3), w(1), y1 - y0, STRING);
  p.rect(x1 + s(1), y0 - s(3), w(1), y1 - y0, STRING);
  // (the four in one layer: they never touch, and each layer inks the whole canvas)
  layer(p, (q) => {
    for (const [x, y] of [[x0 - s(1), y0 + s(1)], [x1, y0 + s(1)], [x0 - s(1), y1 + s(1)], [x1, y1 + s(1)]] as const) peg(q, p, x, y, d);
  });

  // the first courses along the front and up the left side: dressed stone laid two courses deep
  // with staggered joints, stepping down where the masons have got to; sharpened stakes for a camp
  const run = Math.floor((S - 10) * (0.55 + hash2(size, 1, 3) * 0.2));
  if (camp)
    layer(p, (q) => {
      for (let x = 4; x < 4 + run; x += 3) {
        q.rect(s(x), y1 - s(6), w(2), s(5), TIMBER[2]);
        q.rect(s(x), y1 - s(6), w(1), s(5), TIMBER[3]);
        q.rect(s(x) + w(1), y1 - s(7), w(1), s(1), TIMBER[2]);
      }
    });
  else
    layer(p, (q) => {
      const course = (x: number, y: number, len: number, off: number) => {
        q.rect(x, y, len, s(3), stone[1]);
        q.rect(x, y, len, w(1), stone[2]);
        // (drawn fine, each stone its own: some a step darker, every one with a shadowed foot)
        if (d > 1)
          for (let i = x + off - s(5); i < x + len; i += s(5)) {
            const a = Math.max(x, i),
              b = Math.min(x + len, i + s(5));
            if (hash2(i, y, 47) < 0.45) q.rect(a, y + w(1), b - a, s(3) - w(1), mix(stone[1], stone[0]));
            q.rect(a, y + s(3) - 1, b - a, 1, stone[0]);
          }
        for (let i = x + off; i < x + len; i += s(5)) q.rect(i, y + s(1), w(1), s(2), stone[0]);
      };
      course(s(4), y1 - s(5), s(run), s(4));
      course(s(4), y1 - s(8), s(run - 6), s(2));
      const side = Math.max(4, Math.floor((S - 6) * 0.6));
      q.rect(s(4), y1 - s(8 + side), s(5), s(side), stone[1]);
      q.rect(s(4), y1 - s(8 + side), w(1), s(side), stone[2]);
      for (let y = 3; y < side; y += 3) q.rect(s(5), y1 - s(8 + side) + s(y), s(4), w(1), stone[0]);
      q.rect(s(4), y1 - s(8 + side), s(5), w(1), stone[2]);
    });

  // materials stacked at the back of the plot
  if (camp) {
    hideBundle(p, s(S - 15), y0 + s(9), d);
    log(p, s(8), y0 + s(6), s(Math.min(12, S - 22)), d);
    log(p, s(9), y0 + s(9), s(Math.min(11, S - 23)), d);
  } else {
    stonePile(p, s(7), y0 + s(9), stone, size, d);
    // (the Wellwrought stack lengths of bronze duct, not logs)
    log(p, s(S - 18), y0 + s(5), s(Math.min(12, S - 20)), d, f === 'well' ? VERD : TIMBER);
    log(p, s(S - 17), y0 + s(8), s(Math.min(12, S - 20)), d, f === 'well' ? VERD : TIMBER);
  }
  if (size >= 3) {
    // a sawhorse with a plank across it, mid-plot
    layer(p, (q) => {
      const sx = s((S >> 1) - 4),
        sy = s(top + (S >> 1) + 2);
      q.rect(sx, sy, s(9), w(1), TIMBER[3]);
      q.rect(sx, sy + w(1), s(9), w(1), TIMBER[1]);
      thick(q, sx + s(1), sy + s(2), sx, sy + s(4), w(1), TIMBER[1]);
      thick(q, sx + s(7), sy + s(2), sx + s(8), sy + s(4), w(1), TIMBER[1]);
    });
  }
  pennant(p, x1 - s(1), y1 - s(1), d);
  return p;
}

/**
 * Half-raised: the built art's top cut away to a ragged course, wrapped in a scaffold of poles and ledgers with a brace
 * and a ladder. `top` is the footprint's top row and `x0` its left column in `built`'s own pixels, `d` its texels an
 * art pixel (a 4× finished look is cut and scaffolded at its own grain).
 */
export function framed(built: Pix, size: number, top: number, f: Faction = 'crown', d = 1, x0 = 0): Pix {
  const { s, w } = grain(d);
  // unfinished walls are raw and dusty, a step under the finished building (bright plaster drew
  // the eye from the scaffold)
  const p = tint(built, 0.82);
  const camp = f === 'horn' || f === 'coin';
  const T = f === 'well' ? VERD : TIMBER;
  const S = size * 16;
  // (a 4× look stands taller over its footprint than ours: cut it by its own height, to the share ours keeps)
  let rise = 0;
  while (d > 1 && rise < p.h && !p.px.subarray(rise * p.w, (rise + 1) * p.w).some((v) => v)) rise++;
  const cut = d === 1 ? top + S * 0.5 - (size >= 4 ? 8 : 4) : top + s(S) - Math.round((top + s(S) - rise) * 0.42);
  // the unfinished top course: columns stop at a ragged line, a block higher here and there (and drawn fine, a texel
  // or two either way: a course of stones, not a saw's teeth)
  for (let x = 0; x < p.w; x++) {
    const rag = cut + (hash2(Math.floor((x - x0) / s(4)), size, 9) < 0.35 ? -s(3) : 0) - (d > 1 ? Math.floor(hash2(x >> 1, size, 13) * 3) : 0);
    for (let y = 0; y < rag; y++) p.px[y * p.w + x] = 0;
  }
  // team trim cut through at the top leaves loose fragments of colour: the raw top courses are bare
  for (let y = cut - s(3); y < cut + s(5); y++)
    for (let x = 0; x < p.w; x++) {
      const c = p.px[y * p.w + x];
      if (c && ((c & 0xfffff0) === 0xff00f0 || isTeam(c & 0xffffff, 0) || isTeam(c & 0xffffff, 1))) p.px[y * p.w + x] = 0x1000000 | TIMBER[1];
    }
  // re-ink the cut edge so the walls end in a line, not a slice
  const edge = new Pix(p.w, p.h);
  for (let x = 0; x < p.w; x++) {
    let y = 0;
    while (y < p.h && !p.px[y * p.w + x]) y++;
    if (y < p.h && y <= cut + s(1)) edge.set(x, y, INK);
  }
  p.blit(edge, 0, 0);

  const foot = top + s(S - 2);
  const head = cut - s(7);
  const poles = (size >= 4 ? [3, 21, 41, 60] : size >= 3 ? [3, 23, 44] : [3, 28]).map((v) => x0 + s(v));
  const last = poles[poles.length - 1];
  // the back ledger first, so the poles stand over it
  layer(p, (q) => {
    for (const y of [head + s(2), Math.round((head + foot) / 2)]) {
      q.rect(poles[0], y, last - poles[0] + w(2), w(2), T[2]);
      q.rect(poles[0], y, last - poles[0] + w(2), w(1), T[3]);
    }
  });
  layer(p, (q) => {
    for (const x of poles) {
      q.rect(x, head, w(2), foot - head, T[2]);
      q.rect(x, head, w(1), foot - head, T[3]);
      // (drawn fine, a shaded right face and the grain's knots)
      if (d > 1) {
        q.rect(x + w(2) - 1, head, 1, foot - head, T[1]);
        for (let y = head + 3; y < foot - 2; y += 5) if (hash2(x, y, 23) < 0.3) q.set(x + w(1), y, T[1]);
      }
    }
  });
  // a brace across the first bay
  layer(p, (q) => thick(q, poles[0] + w(2), foot - s(2), poles[1] - s(1), head + s(4), Math.max(1, w(2) - 2), T[1]));
  // planks on the upper ledger, with a hod of stone waiting
  layer(p, (q) => {
    q.rect(poles[1] + s(2), head, last - poles[1] - s(2), w(2), T[3]);
    if (d > 1) for (let x = poles[1] + s(2) + s(5); x < last; x += s(5)) q.rect(x, head, 1, w(2), T[1]);
    q.rect(poles[1] + s(4), head - s(2), s(3), s(2), ROCK[3]);
    if (d > 1) q.rect(poles[1] + s(4), head - s(2), s(3), w(1), ROCK[4]);
  });
  // a ladder up the last bay
  const lx = last - s(6);
  layer(p, (q) => {
    q.rect(lx, head + s(2), w(1), foot - head - s(2), T[3]);
    q.rect(lx + s(4), head + s(2), w(1), foot - head - s(2), T[2]);
    for (let y = head + s(4); y < foot; y += s(3)) q.rect(lx + w(1), y, s(4) - w(1), w(1), T[2]);
  });
  if (camp) {
    // rough poles lashed with hide at every joint, the tallest topped with a horned skull
    for (const x of poles)
      for (const y of [head + s(2), Math.round((head + foot) / 2)]) {
        p.rect(x - w(1), y - w(1), w(2) + 2 * w(1), w(1), HIDE[1]);
        p.rect(x - w(1), y + w(2), w(2) + 2 * w(1), w(1), HIDE[0]);
      }
    const sx = poles[0];
    layer(p, (q) => {
      const bone = 0x9a9686;
      q.rect(sx - s(1), head - s(4), s(4), s(3), bone);
      if (d > 1) {
        // horns curling up and out, a lit brow and a muzzle
        q.rect(sx - s(1), head - s(4), s(4), w(1), 0xb8b4a2);
        thick(q, sx - s(1), head - s(4), sx - s(2), head - s(5) - w(1), w(1), bone);
        thick(q, sx + s(3) - w(1), head - s(4), sx + s(4) - w(1), head - s(5) - w(1), w(1), bone);
        q.rect(sx, head - s(1), s(2), w(1), 0x6a6656);
      } else {
        q.set(sx - 2, head - 5, bone);
        q.set(sx + 3, head - 5, bone);
      }
      q.rect(sx, head - s(3), w(1), w(1), INK);
      q.rect(sx + s(2), head - s(3), w(1), w(1), INK);
    });
  }
  return p;
}
