/**
 * Paper-doll pixel figures in the MiniWorld style, at 24px. Parts are hand-drawn
 * masks (one char per pixel, letters = material slots); the kit composites them,
 * then shades exactly like the pack: a lit top edge, a darker lower/right edge,
 * 1px #171717 ink around the silhouette and between major parts.
 */
import { Pix } from './Pix';

export const INK = 0x171717;

/** 4-step ramps, dark → light, all from (or built to match) the pack. */
export const R = {
  steel: [0x515151, 0x818181, 0xb1b1b1, 0xf4f4f4],
  iron: [0x2e2e2e, 0x515151, 0x818181, 0xb1b1b1],
  skin: [0x99703b, 0xbc8b4d, 0xd3a061, 0xe2ad6e],
  // deeper, yellower than the grass so orcs stand out on the field
  // olive-yellow: reads as orc skin but stays clear of the grass hues
  orc: [0x5a501a, 0x847828, 0xac9e38, 0xd0c458],
  // dark hide trousers/boots: separates orc legs from skin by value
  hide: [0x2a221c, 0x423630, 0x5c4c40, 0x7a6656],
  team: [0x7a2424, 0xa43434, 0xbc4e4e, 0xd8746a],
  wood: [0x50391c, 0x93674d, 0xbc8b4d, 0xd3a061],
  leather: [0x50391c, 0x7a5434, 0x99703b, 0xbc8b4d],
  cloth: [0x6e6a5e, 0x9a9484, 0xc8c0aa, 0xe8e0cc],
  green: [0x2f5a2c, 0x3f7a3a, 0x5d9c56, 0x76ca6d],
  purple: [0x4a2a5e, 0x6a3e86, 0x8c5aa8, 0xb07ccc],
  bone: [0x9a9484, 0xc8c0aa, 0xe8e0cc, 0xf4f4f4],
  gold: [0x99703b, 0xbc8b4d, 0xe8c560, 0xf4e4a0],
  fur: [0x50391c, 0x6e4e30, 0x93674d, 0xbc8b4d],
  dark: [0x171717, 0x2e2e2e, 0x515151, 0x818181],
};
export type Ramp = number[];

/** A part: rows of chars; '.' = empty, letters map to ramps via `mats`, digits force a ramp step. */
export interface Part {
  rows: string[];
  /** Anchor: which pixel of the part sits on the attach point. */
  ax: number;
  ay: number;
}

export const part = (ax: number, ay: number, ...rows: string[]): Part => ({ rows, ax, ay });

export type Mats = Record<string, Ramp>;

interface Cell {
  ramp: Ramp;
  group: number;
  force?: number;
}

/** Composite canvas: material cells, later shaded into pixels. */
export class Doll {
  readonly w: number;
  readonly h: number;
  cells: (Cell | null)[];
  constructor(w = 24, h = 24) {
    this.w = w;
    this.h = h;
    this.cells = new Array(w * h).fill(null);
  }

  /** Draw a part with its anchor at (x, y). `group` separates major parts with ink. */
  put(p: Part, x: number, y: number, mats: Mats, group: number, flip = false) {
    p.rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[flip ? row.length - 1 - i : i];
        if (ch === '.' || ch === ' ') continue;
        const px = x + (flip ? row.length - 1 - i - (row.length - 1 - p.ax) : i - p.ax);
        const py = y + j - p.ay;
        if (px < 0 || py < 0 || px >= this.w || py >= this.h) continue;
        if (ch === 'k') {
          this.cells[py * this.w + px] = { ramp: [INK, INK, INK, INK], group: -1, force: 0 };
          continue;
        }
        // uppercase letter = same material forced dark; digit suffix not used
        const lower = ch.toLowerCase();
        const ramp = mats[lower];
        if (!ramp) continue;
        this.cells[py * this.w + px] = { ramp, group, force: ch !== lower ? 0 : undefined };
      }
    });
  }

  /** Shade like the pack and return pixels. */
  render(): Pix {
    const { w, h } = this;
    const out = new Pix(w, h);
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? null : this.cells[y * w + x]);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = at(x, y);
        if (!c) continue;
        if (c.force !== undefined) {
          out.set(x, y, c.ramp[c.force]);
          continue;
        }
        const nb = [at(x, y - 1), at(x, y + 1), at(x - 1, y), at(x + 1, y)];
        // ink where a part drawn later (in front) meets this one
        if (nb.some((o) => o && o.group > c.group && o.group >= 0 && c.group >= 0)) {
          out.set(x, y, INK);
          continue;
        }
        const [up, dn, , rt] = nb;
        const edgeUp = !up || up.ramp !== c.ramp;
        const edgeDn = !dn || dn.ramp !== c.ramp;
        const edgeRt = !rt || rt.ramp !== c.ramp;
        let step = 2;
        if (edgeUp && !edgeDn) step = 3;
        else if (edgeDn && !edgeUp) step = 1;
        if (edgeRt && !edgeUp) step = Math.min(step, 1);
        // contact shadow: just below/right of a part drawn in front (head over torso, arm over body)
        const dl = at(x - 1, y - 1);
        if ((up && up.group > c.group && up.group >= 0) || (dl && dl.group > c.group && dl.group >= 0)) step = Math.max(0, step - 1);
        // a second highlight pixel on broad lit tops gives rounder volume
        else if (step === 3 && dn && dn.ramp === c.ramp && at(x, y + 2)?.ramp === c.ramp && (x + y) % 3 === 0) step = 3;
        out.set(x, y, c.ramp[step]);
      }
    out.outline(INK);
    return out;
  }
}

// ---------------------------------------------------------------------------
// Shared body parts (human and orc builds), three views: down (front), up (back), side (facing right)

export type View = 'down' | 'up' | 'side';

/** Legs for a walk cycle: frame 0 stand, 1 left forward, 2 stand, 3 right forward. */
export function legs(view: View, frame: number, stout = false): Part {
  const f = frame % 4;
  if (view === 'side') {
    const rows = [
      ['.LL.LL.', '.LL.LL.', '.LL.LL.', '.BB.BB.'],
      ['LL...LL', 'LL...LL', 'L.....L', 'BB...BB'],
      ['.LL.LL.', '.LL.LL.', '.LL.LL.', '.BB.BB.'],
      ['..LLL..', '..LLL..', '..LLL..', '..BBB..'],
    ][f];
    return part(3, 0, ...rows.map((r) => r.replace(/L/g, 'l').replace(/B/g, 'b')));
  }
  const spread = stout ? '.ll..ll.' : '.ll..ll.';
  const step = [
    [spread, spread, spread, '.bb..bb.'],
    ['.ll..ll.', '.ll..ll.', '.ll.....', '.bb..ll.', '......bb'],
    [spread, spread, spread, '.bb..bb.'],
    ['.ll..ll.', '.ll..ll.', '.....ll.', '.ll..bb.', '.bb.....'],
  ][f];
  return part(4, 0, ...step);
}
