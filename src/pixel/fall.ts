/**
 * The middle frame of a death, drawn from the body's parts (art round 12): the knees giving, the torso pitching, the
 * head lolling past it, the weapon arm flung and the weapon let go, each part turned on its own joint and then shaded
 * and inked like any other pose. Before, it was the standing sprite turned whole about its feet (mw.ts `topple`), and
 * as a still it read as a stiff plank leaning over.
 *
 * Every fall goes the way the body will lie: forward in profile (the right, facing right), and to the viewer's right
 * head-on and from behind (mw.ts `fallen` lays the body head to the right); a sprite facing left is mirrored after.
 */
import { Pix } from './Pix';
import { part, type Part } from './doll';

/**
 * A part turned `deg` clockwise about the pixel (px, py) (default its anchor), as a part anchored at that pixel's new
 * place. Each cell is looked up in the upright part at nine points and keeps the material most of them land on (looked
 * up, not pushed, so it has no holes); the kit shades and inks it afterwards, so a turned arm is lit like a straight one.
 */
export function rotPart(p: Part, deg: number, px = p.ax, py = p.ay): Part {
  // (an empty part, the Petardier's unlit fuse, has no extent to turn)
  if (!deg || !p.rows.some((r) => /[^. ]/.test(r))) return part(px, py, ...p.rows);
  const a = (deg * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  const H = p.rows.length,
    W = Math.max(...p.rows.map((r) => r.length));
  let u0 = 1e9,
    u1 = -1e9,
    v0 = 1e9,
    v1 = -1e9;
  for (const x of [-px - 0.5, W - px - 0.5])
    for (const y of [-py - 0.5, H - py - 0.5]) {
      const u = x * c - y * s,
        v = x * s + y * c;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
  const AX = -Math.floor(u0) + 1,
    AY = -Math.floor(v0) + 1,
    w = AX + Math.ceil(u1) + 2,
    h = AY + Math.ceil(v1) + 2;
  const at = (x: number, y: number) => (y < 0 || y >= H || x < 0 ? '.' : (p.rows[y][x] ?? '.'));
  const rows: string[] = [];
  const got = new Map<string, number>();
  for (let J = 0; J < h; J++) {
    let row = '';
    for (let I = 0; I < w; I++) {
      got.clear();
      for (let j = 0; j < 9; j++) {
        const u = I - AX + ((j % 3) - 1) / 3,
          v = J - AY + (((j / 3) | 0) - 1) / 3;
        const ch = at(Math.floor(px + 0.5 + u * c + v * s), Math.floor(py + 0.5 - u * s + v * c));
        if (ch !== '.' && ch !== ' ') got.set(ch, (got.get(ch) ?? 0) + 1);
      }
      let best = '.',
        n = 0,
        all = 0;
      for (const [ch, k] of got) {
        all += k;
        if (k > n) (best = ch), (n = k);
      }
      // (four of nine, not five: a 1px haft or limb turned 45° covers about four, and at five it broke into dots)
      row += all >= 4 ? best : '.';
    }
    rows.push(row);
  }
  return part(AX, AY, ...rows);
}

/** Where the point (dx, dy) from a joint lands when the part is turned `deg` clockwise about it. */
export function swing(dx: number, dy: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
}

/** The cells a part fills: its first and last column and row (-1s when empty). */
export function partBox(p: Part): { i0: number; i1: number; j0: number; j1: number } {
  let i0 = 1e9,
    i1 = -1,
    j0 = -1,
    j1 = -1;
  p.rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++)
      if (row[i] !== '.' && row[i] !== ' ') {
        i0 = Math.min(i0, i);
        i1 = Math.max(i1, i);
        if (j0 < 0) j0 = j;
        j1 = j;
      }
  });
  return { i0, i1, j0, j1 };
}

/** A part foreshortened down the screen to `k` of its height (each new row the nearest old one), its anchor kept on it. */
export function squashPart(p: Part, k: number): Part {
  const n = Math.max(1, Math.round(p.rows.length * k));
  const rows = Array.from({ length: n }, (_, j) => p.rows[Math.min(p.rows.length - 1, Math.floor((j + 0.5) / k))]);
  return part(p.ax, Math.round(p.ay * k), ...rows);
}

/** A part put with its anchor at row `y`, cut off below row `ground`: what sinks under the foot line is folded out of sight. */
export function cutBelow(p: Part, y: number, ground: number): Part {
  return part(p.ax, p.ay, ...p.rows.map((r, j) => (y + j - p.ay > ground ? '.'.repeat(r.length) : r)));
}

/** A frame shifted whole by (dx, dy), what falls off the edge lost. */
export function nudge(src: Pix, dx: number, dy: number): Pix {
  const out = new Pix(src.w, src.h);
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const v = src.px[y * src.w + x];
      if (v && x + dx >= 0 && x + dx < src.w && y + dy >= 0 && y + dy < src.h) out.px[(y + dy) * src.w + x + dx] = v;
    }
  return out;
}
