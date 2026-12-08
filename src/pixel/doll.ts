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
  // grim materials (docs/ART-DIRECTION.md): dull, dark, worn; no pure white. Warm ramps stay under
  // toCyan's red-detection ratio (r < 1.45 g) so the team swap never catches them.
  steel: [0x3a3d42, 0x646a72, 0x98a0a6, 0xd8dcd8],
  iron: [0x222327, 0x3c3e44, 0x5e626a, 0x8a8e94],
  skin: [0x6a4a36, 0x947058, 0xb88e6e, 0xd4ae8a],
  // a grey-green olive: orc hide (yellow-brown khaki read as tanned men, Vikings, not orcs), kept greyed
  // and a step lighter than the grass so the Horn don't sink into the field
  // (a step lighter again: in a crowd the darker hide read as near-black bodies with red stripes)
  orc: [0x545a38, 0x767e50, 0x989e68, 0xb8be84],
  // dark hide trousers/boots: separates orc legs from skin by value
  // (a step lighter again: a Tuskborn crowd in hide near-black, outlined in ink over dark ring fills, was
  // one tar blob)
  hide: [0x32281e, 0x4a3c2e, 0x645242, 0x806c58],
  // the art pack's red: the placeholder the team swap keys on (never change these values)
  team: [0x7a2424, 0xa43434, 0xbc4e4e, 0xd8746a],
  // (a step lighter: hafts, staves and tool handles in the old wood were dark lines on dark bodies, and
  // worker, soldier and thrower shared one outline at 1:1)
  wood: [0x46362a, 0x6a5440, 0x8a7258, 0xa48c6e],
  leather: [0x2e2219, 0x4a3628, 0x634a36, 0x7c6048],
  cloth: [0x4a463e, 0x67625a, 0x85806f, 0xa29c88],
  green: [0x263424, 0x34462f, 0x46593c, 0x5a6e4a],
  purple: [0x2e2236, 0x43324e, 0x5a4668, 0x735c82],
  bone: [0x7a7466, 0xa09886, 0xc4baa0, 0xe0d6ba],
  // tarnished brass, not candy gold
  gold: [0x5a4422, 0x7e6030, 0xa08040, 0xbea060],
  fur: [0x30261c, 0x4c3a2a, 0x68523c, 0x866c50],
  dark: [0x141312, 0x2a2826, 0x46424a, 0x6a6470],
};
export type Ramp = number[];
/**
 * The side's dye on a man (the Empire's): the team ramp's darker steps, its highlight left out. The full ramp lit
 * every dyed coat brighter than the steel, linen and skin round it, and a packed army read as one mass of its
 * colour, not men; worn as trim, the dye sits darker than what it is set on.
 */
export const DYE: Ramp = [R.team[0], R.team[0], R.team[1], R.team[2]];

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
   * and a rim light down the figure's left silhouette. Ships keep the flat two-tone look; `flat` (siege)
   * is one mid-tone per part with a dark underside, and no ink seams where parts overlap.
   */
  render(opts: { volume?: boolean; flat?: boolean } = {}): Pix {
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
        if (!opts.flat && nb.some((o) => o && o.group > c.group && o.group >= 0 && c.group >= 0)) {
          out.set(x, y, INK);
          continue;
        }
        const [up, dn, , rt] = nb;
        let step: number;
        if (opts.volume) step = this.formStep(x, y, c, at);
        else if (opts.flat) {
          // timber as one mid-tone with a dark underside, lit only on the silhouette's top-left (a lit
          // top and dark bottom row on every 2px beam banded an engine into a ladder of stripes)
          const dn2 = dn && dn.ramp === c.ramp;
          step = !dn2 ? 1 : !up && !at(x - 1, y) ? 3 : 2;
        } else {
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

/** Front/back legs, 5 rows: hips, thighs, shins, boots planted apart. */
const LEGS_FRONT: Record<Build, string[]> = {
  // (thighs together: a gap from the hips down filled with ink and read as a black column at 1×)
  lean: ['.llllll.', '.llllll.', '.ll..ll.', '.bb..bb.', '.bb..bb.'],
  normal: ['.llllll.', '.ll..ll.', '.ll..ll.', '.bb..bb.', 'bbb..bbb'],
  stout: ['.llllllll.', '.lll..lll.', '.lll..lll.', '.bbb..bbb.', 'bbbb..bbbb'],
};
/**
 * Side legs (facing right), 5 rows: stand, stride, passing (the back foot swung through, lifted), stride. A stride
 * every other frame, so a foot is planted through every change: stand, stride, stand, passing stood still for half
 * the cycle and the body skated over it.
 */
const LEGS_SIDE = [
  ['..lllll...', '..lllll...', '...lll....', '...bbbb...', '...bbbbb..'],
  ['...lllll..', '..lll.lll.', '.ll.....ll', '.bb.....bb', 'bbb.....bbb'],
  ['..lllll...', '...lllll..', '...ll..bbb', '...bbb....', '...bbbbb..'],
  ['...lllll..', '..lll.lll.', '.ll.....ll', '.bb.....bb', 'bbb.....bbb'],
];

/** The lifted leg of a front-view step: that half of the shin and boot rise one row. */
function lift(rows: string[], left: boolean): string[] {
  const mid = Math.floor(rows[0].length / 2);
  return rows.map((r, j) => {
    if (j < 2) return r;
    const src = rows[j + 1] ?? '.'.repeat(r.length);
    return left ? src.slice(0, mid) + r.slice(mid) : r.slice(0, mid) + src.slice(mid);
  });
}

/** `n` rows let into the thigh and shin (a long-legged people): the thigh row and the shin row each repeated in turn. */
function longer(rows: string[], n: number): string[] {
  if (!n) return rows;
  const out = rows.slice();
  for (let i = 0; i < n; i++) out.splice(i % 2 ? 1 : 2 + (i >> 1), 0, rows[i % 2 ? 1 : 2]);
  return out;
}

/**
 * Legs for a walk cycle: frame 0 stand, 1 left foot lifted, 2 stand, 3 right foot lifted.
 * The last row is the foot line. `short` drops that many rows from the thigh down (1 for
 * infantry, 2 for short, stocky units), keeping the hips, the stride and the feet.
 */
export function legs(view: View, frame: number, build: Build = 'normal', short = 0, long = 0): Part {
  const f = frame % 4;
  let rows: string[];
  if (view === 'side') {
    rows = longer(LEGS_SIDE[f], long);
    if (build === 'stout') rows = rows.map((r) => r.slice(0, 3) + r.slice(2));
  } else {
    const stand = longer(LEGS_FRONT[build], long);
    rows = f === 1 ? lift(stand, true) : f === 3 ? lift(stand, false) : stand;
  }
  if (short) rows = rows.filter((_, j) => j < 1 || j > short);
  return part(Math.floor(rows[0].length / 2) - (view === 'side' ? 1 : 0), 0, ...rows);
}
