/**
 * A worker carrying a load home from the works (render/Haulage.ts walks them): each people's worker frames with
 * its load on top, as the `haul` variant of its sheet. Found on each frame from the drawn figure (its crown and
 * the way it faces), so it bobs with the walk and sits behind the head or over the back as the figure turns.
 */
import type { Faction } from '../core/defs';
import { Pix } from './Pix';
import type { MWFrames } from './mwUnits';

export const HAUL = 'haul';

const INK = 0x1a130e;
const GOLD = [0x6e4a14, 0xb07c1c, 0xe0aa30, 0xffe07a];

/** A load's pixels, bottom row last: '.' empty, digits index its palette. */
interface Load {
  rows: string[];
  pal: number[];
  /** How far it sinks onto the head (art pixels). */
  sink: number;
  /** Drawn over the figure in every facing (ridden on a back, not carried behind a head). */
  over?: boolean;
  /** Carried to one side in every facing (art pixels, + to the viewer's right). */
  dx?: number;
  /** No ink line round it: a light, not a thing (the Whisp itself is drawn uninked). */
  bare?: boolean;
}

const LOADS: Partial<Record<Faction, Load>> = {
  // an open sack heaped with ore (the Empire, after WC2's gold sack): burlap below, the gold showing at its mouth
  crown: {
    rows: ['..545..', '.45654.', '1366631', '1222221', '1222221', '.11111.'],
    pal: [0, 0x3e3324, 0x6e5e42, 0x857252, GOLD[2], GOLD[3], GOLD[1]],
    sink: 2,
  },
  // a glint of gold the Whisp bears over its crown, the one gold on it and only while it hauls: a four-pointed spark,
  // uninked (inked, the old mote was a coin on its head), a load's size (at 5 × 5 a busy Whisp read as an idle one)
  wild: {
    rows: ['...5...', '..343..', '.34643.', '5466645', '.34643.', '..343..', '...5...'],
    pal: [0, 0, 0, GOLD[1], GOLD[2], GOLD[3], 0xfff0b0],
    sink: -1,
    bare: true,
  },
  // a lump of ore cut from the vein and frosted over, ridden on the Drain's dome (gold, not ice: ice was its own blue)
  rime: {
    rows: ['.2332.', '245542', '145641', '.1661.'],
    pal: [0, 0x3a3440, 0xc8e0ec, 0xe8f4f8, GOLD[2], GOLD[3], GOLD[1]],
    // (down among the sickles onto the dome itself: at their tips it hid behind them)
    sink: 7,
    over: true,
  },
  // a banded bronze tub of the Exactor's ore on one shoulder (a stack of cast bars on the hood read as a yellow hat)
  well: {
    rows: ['.45654.', '1333331', '1222221', '1212121', '.11111.'],
    pal: [0, 0x4a3420, 0x7a5630, 0x9a7040, GOLD[2], GOLD[3], GOLD[1]],
    sink: 3,
    dx: 3,
    over: true,
  },
};

/** Which way the load sits from the head, by sheet row (row 0 faces south, then clockwise through east): toward the back. */
const BACK = [0, -3, -3, -1, 0, 1, 3, 3];
/** Rows facing away from the viewer, where the load is drawn over the figure rather than behind it. */
const AWAY = [false, false, false, true, true, true, false, false];
const PAD = 5;

/** The worker's frames with its people's load (null for a people that carries none). */
export function haulFrames(f: Faction, m: MWFrames): MWFrames | null {
  const load = LOADS[f];
  if (!load) return null;
  const W = m.w,
    H = m.h + PAD;
  const frames = m.frames.map((row, r) =>
    row.map((src) => {
      const q = new Pix(W, H);
      q.px.set(src.px, PAD * W);
      stamp(q, load, r);
      return q;
    }),
  );
  return { ...m, frames, h: H, ay: m.ay + PAD };
}

function stamp(q: Pix, load: Load, row: number) {
  let top = -1;
  for (let i = 0; i < q.px.length && top < 0; i++) if (q.px[i]) top = (i / q.w) | 0;
  if (top < 0) return;
  // the crown's middle: the mean of the figure's top three rows
  let sx = 0,
    n = 0;
  for (let y = top; y < Math.min(q.h, top + 3); y++)
    for (let x = 0; x < q.w; x++)
      if (q.px[y * q.w + x]) {
        sx += x;
        n++;
      }
  const lw = load.rows[0].length,
    lh = load.rows.length;
  const x0 = Math.round(sx / n - lw / 2) + BACK[row % 8] + (load.dx ?? 0),
    y0 = top + load.sink - lh + 1;
  const over = load.over || AWAY[row % 8];
  const put = (x: number, y: number, c: number) => {
    if (!q.inside(x, y)) return;
    const i = y * q.w + x;
    if (over || !q.px[i]) q.px[i] = 0x1000000 | c;
  };
  const filled = (x: number, y: number) => x >= 0 && y >= 0 && x < lw && y < lh && load.rows[y][x] !== '.';
  // its own ink line, only onto open ground so it never cuts into the figure
  if (!load.bare)
    for (let y = -1; y <= lh; y++)
      for (let x = -1; x <= lw; x++) {
        if (filled(x, y)) continue;
        if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) {
          const qx = x0 + x,
            qy = y0 + y;
          if (q.inside(qx, qy) && !q.px[qy * q.w + qx]) q.px[qy * q.w + qx] = 0x1000000 | INK;
        }
      }
  for (let y = 0; y < lh; y++)
    for (let x = 0; x < lw; x++) {
      const ch = load.rows[y][x];
      if (ch !== '.') put(x0 + x, y0 + y, load.pal[Number(ch)]);
    }
}
