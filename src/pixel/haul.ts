/**
 * A worker carrying a load home from the works (render/Haulage.ts walks them): each people's worker frames with
 * its load on top, as the `haul` variant of its sheet. Found on each frame from the drawn figure (its crown and
 * the way it faces), so it bobs with the walk and sits behind the head or over the back as the figure turns.
 */
import type { Faction } from '../core/defs';
import { Pix } from './Pix';
import type { MWFrames } from './mwUnits';
import { BARK, MOON_HEART } from './elms/kit';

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
  /**
   * Hung under the figure, not carried on it: from the underside of what holds this colour (the Whisp's heart) on a
   * vine tendril of `sink` pixels, swinging a pixel with the walk.
   */
  hang?: number;
}

const LOADS: Partial<Record<Faction, Load>> = {
  // an open sack heaped with ore (the Empire, after WC2's gold sack): burlap below, the gold showing at its mouth
  crown: {
    rows: ['..545..', '.45654.', '1366631', '1222221', '1222221', '.11111.'],
    pal: [0, 0x3e3324, 0x6e5e42, 0x857252, GOLD[2], GOLD[3], GOLD[1]],
    sink: 2,
  },
  // a net of bark vine heavy with gold ore, hung under the Whisp's orb, bigger than the orb and near the ground (a spark
  // of gold over its crown didn't show: 0 of 16 laden Whisps read as a worker): the lumps through the mesh, a glint on
  // top; inked, a thing and not a light
  wild: {
    rows: ['..25652..', '554242455', '444323444', '333252333', '.3234323.'],
    pal: [0, 0, BARK[2], GOLD[1], GOLD[2], GOLD[3], 0xfff0b0],
    sink: 2,
    hang: MOON_HEART,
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

/**
 * The Empire's load at the generated art's 2× density (pixel/genArt.ts): the Villein there always carries his sack,
 * so hauling heaps gold ore in its mouth (lumps with a lit side and a glint, the burlap's gathered rim below).
 */
const LOAD_2X: Partial<Record<Faction, Load>> = {
  crown: {
    rows: ['...4664...', '..455765..', '.44565654.', '1345545431', '1322222231', '.11111111.'],
    pal: [0, 0x3e3324, 0x6e5e42, 0x857252, GOLD[1], GOLD[2], GOLD[3], 0xfff0b0],
    sink: 5,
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
    row.map((src, c) => {
      const q = new Pix(W, H);
      q.px.set(src.px, PAD * W);
      stamp(q, load, r, c);
      return q;
    }),
  );
  return { ...m, frames, h: H, ay: m.ay + PAD };
}

/** The generated 2× worker frames with its people's 2× load (padded as `haulFrames` pads, at 2×), or null. */
export function haulFrames2x(f: Faction, frames: Pix[][]): Pix[][] | null {
  const load = LOAD_2X[f];
  if (!load) return null;
  return frames.map((row, r) =>
    row.map((src) => {
      const q = new Pix(src.w, src.h + 2 * PAD);
      q.px.set(src.px, 2 * PAD * src.w);
      stamp(q, load, r, 0, 2);
      return q;
    }),
  );
}

/** A hung load's swing by walk frame (the sheet's columns 1–4), in pixels to the viewer's right. */
const SWING = [0, 0, 1, 0, -1];

function stamp(q: Pix, load: Load, row: number, col: number, d = 1) {
  if (load.hang !== undefined) return hang(q, load, col);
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
  const x0 = Math.round(sx / n - lw / 2) + (BACK[row % 8] + (load.dx ?? 0)) * d,
    y0 = top + load.sink - lh + 1;
  paint(q, load, x0, y0, load.over || AWAY[row % 8]);
}

/**
 * The load's pixels at (x0, y0), over the figure or only where it's open, ringed in ink where the ground is open (or
 * everywhere, `hung` before the figure).
 */
function paint(q: Pix, load: Load, x0: number, y0: number, over: boolean, hung = false) {
  const lw = load.rows[0].length,
    lh = load.rows.length;
  const put = (x: number, y: number, c: number) => {
    if (!q.inside(x, y)) return;
    const i = y * q.w + x;
    if (over || !q.px[i]) q.px[i] = 0x1000000 | c;
  };
  const filled = (x: number, y: number) => x >= 0 && y >= 0 && x < lw && y < lh && load.rows[y][x] !== '.';
  // its own ink line, only onto open ground so it never cuts into the figure
  for (let y = -1; y <= lh; y++)
    for (let x = -1; x <= lw; x++) {
      if (filled(x, y)) continue;
      if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) {
        const qx = x0 + x,
          qy = y0 + y;
        if (q.inside(qx, qy) && (hung || !q.px[qy * q.w + qx])) q.px[qy * q.w + qx] = 0x1000000 | INK;
      }
    }
  for (let y = 0; y < lh; y++)
    for (let x = 0; x < lw; x++) {
      const ch = load.rows[y][x];
      if (ch !== '.') put(x0 + x, y0 + y, load.pal[Number(ch)]);
    }
}

/**
 * A load hung under the figure: from the lowest pixel under its heart (the colour `hang`), a vine tendril, then the load
 * centred under it, drawn over the figure (over the trail it lets fall). A frame without the heart (a death) carries none.
 */
function hang(q: Pix, load: Load, col: number) {
  let sx = 0,
    sy = 0,
    n = 0;
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++)
      if ((q.px[y * q.w + x] & 0xffffff) === load.hang && q.px[y * q.w + x]) (sx += x), (sy += y), n++;
  if (!n) return;
  const hx = Math.round(sx / n - 0.5),
    swing = SWING[col] ?? 0;
  let by = Math.round(sy / n);
  while (by + 1 < q.h && q.px[(by + 1) * q.w + hx]) by++;
  const lw = load.rows[0].length;
  // (the tendril runs from the orb to the net's top, leaning with the swing; into the net's ink line too)
  for (let k = 1; k <= load.sink; k++) {
    const x = hx + (k > load.sink / 2 ? swing : 0),
      y = by + k;
    if (q.inside(x, y)) q.px[y * q.w + x] = 0x1000000 | BARK[2];
  }
  paint(q, load, hx + swing - (lw >> 1), by + load.sink + 2, true, true);
  // (the tendril through the net's ink line, into the mesh)
  const ty = by + load.sink + 1;
  if (q.inside(hx + swing, ty)) q.px[ty * q.w + hx + swing] = 0x1000000 | BARK[2];
}
