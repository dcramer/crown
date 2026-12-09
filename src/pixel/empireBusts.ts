/**
 * The Empire of Ages' Trebuchet bust (src/pixel/busts.ts): its own 32×32, painted in the engine's kit. The Empire's men
 * show cuts of their generated looks instead (busts.ts genBust); the Trebuchet stays ours this round.
 */
import type { UnitKey } from '../core/defs';
import { Pix } from './Pix';
import { TEAM_KEY } from './palette';
import { R } from './doll';
import { layer } from './frames/kit';
import { ROPE, SURCOAT } from './empireUnits';

type Ramp = readonly number[];

const T = TEAM_KEY;
const WOOD = R.wood;

/** A ramp's step for a light 0..1, banded: Scale2x/3x round the steps, a dither reads as grit. */
const at = (r: Ramp, v: number) => r[Math.max(0, Math.min(r.length - 1, Math.round(v * (r.length - 1))))];

/** A rod `w` wide, its left column lit: a haft, a blade, a stave. */
function rod(l: Pix, x0: number, y0: number, x1: number, y1: number, r: Ramp, w = 2) {
  for (let i = 0; i < w; i++) l.line(x0 + i, y0, x1 + i, y1, at(r, w < 2 ? 0.6 : 0.9 - (i / (w - 1)) * 0.65));
}

// ---------------------------------------------------------------------------
// The Trebuchet, standing: its frame, the arm cocked high, the counterweight, the mantlet with the side's cross

const FRAME = [0x3e3022, 0x5e4a34, 0x7e6648, 0x9a8260];
function trebuchet(): Pix {
  const p = new Pix(32, 32);
  // the arm and its sling, behind the frame
  layer(p, (l) => {
    rod(l, 3, 1, 22, 17, FRAME, 3);
    l.line(3, 2, 1, 9, ROPE[2]);
    l.ellipse(2, 10, 1.6, 1.6, R.bone[1]);
  });
  // the counterweight box on the short end, iron-banded
  layer(p, (l) => {
    const x = 20,
      y = 15;
    l.rect(x, y, 9, 7, (px, py) => at(FRAME, 0.8 - (px - x) * 0.07 - (py - y) * 0.05));
    l.rect(x, y + 2, 9, 1, R.iron[1]);
    l.rect(x, y + 5, 9, 1, R.iron[1]);
    l.rect(x + 3, y, 1, 7, R.iron[2]);
  });
  // the A-frame and the base
  layer(p, (l) => {
    rod(l, 7, 26, 14, 10, FRAME, 3);
    rod(l, 22, 26, 16, 10, FRAME, 3);
    l.ellipse(16, 11, 2.2, 2.2, R.iron[2]);
    l.set(15, 10, R.iron[3]);
    l.rect(2, 25, 28, 3, (x, y) => at(FRAME, 0.9 - (y - 25) * 0.3 - x * 0.01));
  });
  // the mantlet, the people's white and the side's cross
  layer(p, (l) => {
    for (let y = 19; y < 27; y++)
      for (let x = 6; x < 16; x++) {
        const strip = x >= 10 && x < 13,
          bar = y === 21 || y === 22;
        l.set(x, y, strip || bar ? T[x === 10 ? 3 : y === 21 ? 3 : 2] : at(SURCOAT, 0.95 - (x - 6) * 0.04 - (y - 19) * 0.03));
      }
  });
  // the wheels
  for (const cx of [7, 24])
    layer(p, (l) => {
      l.ellipse(cx, 28.5, 3.6, 3.6, (x, y, nx, ny) => (nx * nx + ny * ny < 0.3 ? at(FRAME, 0.7) : at(R.iron, 0.75 - nx * 0.35 - ny * 0.3)));
      l.set(cx, 28, R.iron[3]);
    });
  // the side's pennon on the frame's peak
  layer(p, (l) => {
      l.line(16, 3, 16, 9, WOOD[2]);
      l.poly([[17, 3], [23, 4], [17, 7]], (x, y) => T[y < 5 ? 3 : 2]);
    });
  return p;
}

let treb: Pix[] | null = null;

/** Rest and a breath for the Trebuchet (standing in every look: packed, it read as a cart), or null for another key. */
export function empireBust(key: UnitKey): Pix[] | null {
  if (key !== 'siege') return null;
  if (!treb) {
    const t = trebuchet();
    treb = [t, t];
  }
  return treb;
}
