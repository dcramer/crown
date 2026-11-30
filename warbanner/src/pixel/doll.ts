/**
 * Paper-doll pixel figures in the MiniWorld style, at 28px. Parts are hand-drawn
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
        const ch = row[i];
        if (ch === '.' || ch === ' ') continue;
        // flip mirrors the part about its anchor column
        const px = x + (flip ? p.ax - i : i - p.ax);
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

  /**
   * Shade like the pack and return pixels. `volume` (unit figures) adds a 3-step form ramp across
   * each part, light from the upper left: a lit band on top, a shaded right flank and underside,
   * and a rim light down the figure's left silhouette. Ships and siege keep the flat two-tone look.
   */
  render(opts: { volume?: boolean } = {}): Pix {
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
        let step: number;
        if (opts.volume) step = this.formStep(x, y, c, at);
        else {
          const edgeUp = !up || up.ramp !== c.ramp;
          const edgeDn = !dn || dn.ramp !== c.ramp;
          const edgeRt = !rt || rt.ramp !== c.ramp;
          step = 2;
          if (edgeUp && !edgeDn) step = 3;
          else if (edgeDn && !edgeUp) step = 1;
          if (edgeRt && !edgeUp) step = Math.min(step, 1);
        }
        // contact shadow: just below/right of a part drawn in front (head over torso, arm over body)
        const dl = at(x - 1, y - 1);
        if ((up && up.group > c.group && up.group >= 0) || (dl && dl.group > c.group && dl.group >= 0)) step = Math.max(0, step - 1);
        out.set(x, y, c.ramp[step]);
      }
    out.outline(INK);
    return out;
  }

  /** Ramp step for a pixel shaded as a rounded form (see `render`). */
  private formStep(x: number, y: number, c: Cell, at: (x: number, y: number) => Cell | null): number {
    const same = (o: Cell | null) => !!o && o.ramp === c.ramp && o.group === c.group && o.force === undefined;
    let x0 = x,
      x1 = x,
      y0 = y,
      y1 = y;
    while (same(at(x0 - 1, y))) x0--;
    while (same(at(x1 + 1, y))) x1++;
    while (same(at(x, y0 - 1))) y0--;
    while (same(at(x, y1 + 1))) y1++;
    const rw = x1 - x0 + 1,
      rh = y1 - y0 + 1,
      u = x - x0,
      v = y - y0;
    // across the run: lit left, base middle, shaded right third
    const shadeW = rw >= 3 ? Math.max(1, Math.round(rw * 0.3)) : 0;
    const shaded = shadeW > 0 && u >= rw - shadeW;
    let step = shaded ? 1 : 2;
    // down the run: lit top edge, darker underside
    if (rh >= 2 && v === 0) step++;
    else if (rh >= 3 && v === rh - 1) step--;
    // rim light on the silhouette's upper-left edge
    const outL = !at(x - 1, y),
      outU = !at(x, y - 1);
    if ((outL && rw >= 2 && v < rh - 1) || (outU && !shaded)) step = 3;
    return Math.max(0, Math.min(3, step));
  }
}

// ---------------------------------------------------------------------------
// Shared body parts (human and orc builds), three views: down (front), up (back), side (facing right)

export type View = 'down' | 'up' | 'side';

/** Leg build: lean (archers, spearmen), normal, stout (hulking or squat units). */
export type Build = 'lean' | 'normal' | 'stout';

/** Front/back legs, 7 rows: hips, thighs, shins, boots planted apart (an A-stance). */
const LEGS_FRONT: Record<Build, string[]> = {
  lean: ['..lllll..', '..ll.ll..', '..ll.ll..', '.ll...ll.', '.ll...ll.', '.bb...bb.', 'bbb...bbb'],
  normal: ['.lllllll.', '.lll.lll.', '.lll.lll.', '.ll...ll.', '.ll...ll.', '.bb...bb.', 'bbb...bbb'],
  stout: ['.lllllllll.', '.llll.llll.', '.llll.llll.', '.lll...lll.', '.lll...lll.', '.bbb...bbb.', 'bbbb...bbbb'],
};
/** Side legs (facing right), 7 rows: stand, stride, stand, passing (front foot lifted). */
const LEGS_SIDE = [
  ['..lllll...', '..lllll...', '...llll...', '...lll....', '...lll....', '...bbbb...', '...bbbbb..'],
  ['...lllll..', '..lllllll.', '..lll.lll.', '.lll...ll.', '.ll.....ll', '.bb.....bb', 'bbb.....bbb'],
  ['..lllll...', '..lllll...', '...llll...', '...lll....', '...lll....', '...bbbb...', '...bbbbb..'],
  ['..lllll...', '..llllll..', '...lllll..', '...ll.lll.', '...ll..bbb', '...bbb....', '...bbbbb..'],
];

/** The lifted leg of a front-view step: that half of the shin and boot rise one row. */
function lift(rows: string[], left: boolean): string[] {
  const mid = Math.floor(rows[0].length / 2);
  return rows.map((r, j) => {
    if (j < 3) return r;
    const src = rows[j + 1] ?? '.'.repeat(r.length);
    return left ? src.slice(0, mid) + r.slice(mid) : r.slice(0, mid) + src.slice(mid);
  });
}

/**
 * Legs for a walk cycle: frame 0 stand, 1 left foot lifted, 2 stand, 3 right foot lifted.
 * The last row is the foot line. `squat` drops two thigh rows for short, stocky units.
 */
export function legs(view: View, frame: number, build: Build = 'normal', squat = false): Part {
  const f = frame % 4;
  let rows: string[];
  if (view === 'side') {
    rows = LEGS_SIDE[f];
    if (build === 'stout') rows = rows.map((r) => r.slice(0, 3) + r.slice(2));
  } else {
    const stand = LEGS_FRONT[build];
    rows = f === 1 ? lift(stand, true) : f === 3 ? lift(stand, false) : stand;
  }
  if (squat) rows = rows.filter((_, j) => j !== 1 && j !== 3);
  return part(Math.floor(rows[0].length / 2) - (view === 'side' ? 1 : 0), 0, ...rows);
}
