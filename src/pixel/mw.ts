/**
 * MiniWorld Sprites (Shade, CC0) — the base art. Sheets are loaded once before the
 * game starts and sliced into 16px (or 32px) cells. Team colours: the pack ships red
 * and cyan versions of the human art; from those pairs we learn a red→cyan colour map
 * and apply it to art that only exists in red (orcs, dragons, orc buildings).
 */
import { Pix } from './Pix';
import { R } from './doll';
import { TEAM_HUES, TEAM_KEY, TEAM_TONE } from './palette';

const BASE = '/mw/';
const sheets = new Map<string, Pix>();
let redToCyan: Map<number, number> | null = null;

const FILES = [
  'grass', 'grass-tex', 'shore', 'cliff', 'cliff-water', 'deadgrass', 'trees', 'pines', 'rocks', 'wheat', 'deadtrees', 'bridge', 'boat', 'warship', 'transport', 'pirateship', 'well', 'chests', 'signs', 'tombstones', 'marine', 'horse',
  'arrow', 'spear', 'axe', 'fireball', 'bolt', 'bullet', 'orc-buildings', 'spearwall', 'cave', 'tower2-wood', 'ballista', 'orc', 'goblin-worker', 'goblin-spear', 'goblin-archer', 'goblin-bomber', 'goblin-club', 'orc-shaman', 'orc-mage', 'minotaur', 'mammoth',
  'dragon-red', 'dragon-blue', 'dragon-black', 'dragon-white', 'dragon-yellow',
  ...['red', 'cyan'].flatMap((c) => ['barracks', 'chapels', 'docks', 'houses', 'huts', 'keep', 'market', 'resources', 'ship', 'taverns', 'tower', 'well', 'workshops', 'worker', 'sword', 'spear', 'axe', 'bow', 'mage', 'musket', 'knight'].map((k) => `${c}-${k}`)),
];

function toPix(img: HTMLImageElement): Pix {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  const p = new Pix(c.width, c.height);
  for (let i = 0; i < c.width * c.height; i++) if (d[i * 4 + 3] > 127) p.px[i] = 0x1000000 | (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2];
  return p;
}

export async function loadMW(): Promise<void> {
  if (sheets.size) return;
  await Promise.all(
    FILES.map(
      (f) =>
        new Promise<void>((res, rej) => {
          const img = new Image();
          img.onload = () => {
            sheets.set(f, toPix(img));
            res();
          };
          img.onerror = () => rej(new Error('missing art ' + f));
          img.src = BASE + f + '.png';
        }),
    ),
  );
  // learn the red → cyan team swap from every paired sheet
  redToCyan = new Map();
  for (const f of FILES) {
    if (!f.startsWith('red-')) continue;
    const a = sheets.get(f)!,
      b = sheets.get('cyan-' + f.slice(4));
    if (!b || a.w !== b.w || a.h !== b.h) continue;
    for (let i = 0; i < a.px.length; i++) {
      const x = a.px[i] & 0xffffff,
        y = b.px[i] & 0xffffff;
      // greys (outline ink, stone, steel) are never team colour: keep them out of the swap
      const r = (x >> 16) & 255,
        g = (x >> 8) & 255,
        bl = x & 255;
      const grey = Math.max(r, g, bl) - Math.min(r, g, bl) < 24;
      if (a.px[i] && b.px[i] && x !== y && !grey && !redToCyan.has(x)) redToCyan.set(x, y);
    }
  }
  // the figures' own team placeholder (doll R.team) gets a lighter cyan than the pack learned, so a
  // Lionguard tabard holds its value after the grade turns it blue, at night above all, where it sank
  // to the ground's value
  R.team.forEach((c, i) => redToCyan!.set(c, LIGHT_CYAN[i]));
}

/** The doll team ramp as side 0 wears it (see the swap above). */
export const LIGHT_CYAN = [0x285670, 0x3a7896, 0x56a0bc, 0x8cc8dc];

export function sheet(name: string): Pix {
  const s = sheets.get(name);
  if (!s) throw new Error('art not loaded: ' + name);
  return s;
}

/** Copy a w×h block of cells (cell size cw×ch) starting at (col,row). */
export function cell(name: string, col: number, row: number, cw = 16, ch = 16, wCells = 1, hCells = 1): Pix {
  return crop(sheet(name), col * cw, row * ch, cw * wCells, ch * hCells);
}

export function crop(src: Pix, x0: number, y0: number, w: number, h: number): Pix {
  const p = new Pix(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const sx = x0 + x,
        sy = y0 + y;
      if (sx < 0 || sy < 0 || sx >= src.w || sy >= src.h) continue;
      p.px[y * w + x] = src.px[sy * src.w + sx];
    }
  return p;
}

export function flipX(src: Pix): Pix {
  const p = new Pix(src.w, src.h);
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) p.px[y * src.w + x] = src.px[y * src.w + src.w - 1 - x];
  return p;
}

/** Rotate 90° clockwise (lossless: used for fallen bodies). */
export function rot90(src: Pix): Pix {
  const p = new Pix(src.h, src.w);
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) p.px[x * p.w + (src.h - 1 - y)] = src.px[y * src.w + x];
  return p;
}

/**
 * A body on the ground: the standing sprite turned on its side, flattened by the camera's tilt and
 * lowered onto the foot line (a plain 90° turn left it standing sideways in mid-air). `pool`
 * spreads a dark stain under it for the last death frame.
 */
/**
 * The first frame of a big thing's death: squashed toward its feet to `k` of its height, buckling as it
 * goes down (mounts, engines, flyers and treants snapped from standing to lying in one frame).
 */
export function buckle(src: Pix, k = 0.8): Pix {
  let y1 = -1;
  for (let i = src.px.length - 1; i >= 0 && y1 < 0; i--) if (src.px[i]) y1 = Math.floor(i / src.w);
  const out = new Pix(src.w, src.h);
  if (y1 < 0) return out;
  for (let y = src.h - 1; y >= 0; y--)
    for (let x = 0; x < src.w; x++) {
      const v = src.px[y * src.w + x];
      if (v) out.px[(y1 - Math.round((y1 - y) * k)) * src.w + x] = v;
    }
  return out;
}

export function fallen(src: Pix, foot = src.h - 2, pool = false): Pix {
  const r = rot90(src);
  let y0 = r.h,
    y1 = -1,
    x0 = r.w,
    x1 = -1;
  for (let y = 0; y < r.h; y++)
    for (let x = 0; x < r.w; x++)
      if (r.px[y * r.w + x]) {
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
      }
  const out = new Pix(src.w, src.h);
  if (y1 < 0) return out;
  const hh = y1 - y0 + 1;
  // (foreshortened to 0.8 of the standing width: at 0.62, after the shrink, a body was a 2-3px brown line
  // and the fallen read as debris)
  // (capped, so a broad brute lies no taller than a man: uncapped, a Marauder's banded body stood on its
  // side like a striped crate)
  const nh = Math.max(3, Math.min(9, Math.round(hh * 0.8)));
  // centre the body on the cell, as the standing figure was
  const dx = Math.round((src.w - (x1 - x0 + 1)) / 2) - x0;
  if (pool) {
    // an irregular pool spreading from the chest end, not a slab under the whole body; a fresh core in a
    // darker rim, brown-maroon like the splats so team red parts from it by hue (kept under the red→team
    // swap's r > 90 test; the unit shader lifts it by value)
    const cx = (src.w - 1) / 2 + (x1 - x0 + 1) / 4,
      rx = (x1 - x0 + 1) / 3;
    // (2 rows each way, centred a row above the foot so its rounded underside stays on the canvas:
    // centred on the foot, its lower half fell off the frame and every corpse had a flat red bar under it)
    const py = Math.min(foot, src.h - 4);
    for (let y = py - 2; y <= py + 2; y++)
      for (let x = 0; x < src.w; x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - py) / 2) ** 2;
        if (d <= 1 && !(d > 0.6 && (x * 7 + y * 3) % 5 === 0)) out.set(x, y, d < 0.45 ? 0x5a1410 : (x + y) % 3 ? 0x3e1a12 : 0x4a1812);
      }
  }
  // crumpled, not a slab: the legs (left end) part into two prongs and the middle sags a pixel
  const bw = x1 - x0 + 1;
  for (let ny = 0; ny < nh; ny++) {
    const sy = y0 + Math.min(hh - 1, Math.round((ny * (hh - 1)) / (nh - 1)));
    for (let x = x0; x <= x1; x++) {
      const v = r.px[sy * r.w + x];
      if (!v) continue;
      const u = (x - x0) / bw;
      if (u < 0.3 && nh >= 4 && ny === Math.floor(nh / 2)) continue;
      const sag = u > 0.35 && u < 0.65 ? 1 : 0;
      out.set(x + dx, foot - nh + 1 + ny + sag, v & 0xffffff);
    }
  }
  return out;
}

/**
 * Pixel art at three-quarter size: every fourth row and column (index ≡ 1 mod 4) is dropped, after
 * stripping the silhouette's ink so a dropped edge can't leave a gap, and the ink is drawn back on
 * around the new silhouette. Internal ink lines and 2px details survive as 1–2px. Used to bring
 * mounts, siege, dragons and critters into proportion with 12px infantry.
 */
export const shrinkKeep = (i: number, phase = 1) => i % 4 !== phase;
/** Where row/column `i` of the source lands after `shrink34` (for anchors). */
export const shrunkIndex = (i: number, phase = 1) => i - Math.floor((i + 3 - phase) / 4);
/** `phase` picks which row of every four goes (move it to save a detail, e.g. a sheep's legs). */
/** Team colour as the shrink sees it: the doll's team ramp, side 0's cyan swap of it, and the placeholder key. */
const TEAM_PX = new Set([...R.team, ...LIGHT_CYAN, ...TEAM_KEY]);

export function shrink34(src: Pix, ink = 0x171717, phase = 1): Pix {
  const q = src.clone();
  const has = (x: number, y: number) => x >= 0 && y >= 0 && x < q.w && y < q.h && !!src.px[y * q.w + x];
  // strip the outline: ink pixels touching transparency
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      const v = src.px[y * q.w + x];
      if (v && (v & 0xffffff) === ink && (!has(x - 1, y) || !has(x + 1, y) || !has(x, y - 1) || !has(x, y + 1))) q.px[y * q.w + x] = 0;
    }
  // interior ink on a row or column about to go (eyes, visors, belts, seams) moves into the kept
  // neighbour, so faces don't lose their eyes
  const isInk = (x: number, y: number) => x >= 0 && y >= 0 && x < q.w && y < q.h && (q.px[y * q.w + x] & 0xffffff) === ink && !!q.px[y * q.w + x];
  // team colour on a row or column about to go moves the same way, and carried ink never covers it: a seam
  // carried over a team band blanked it on every other walk frame, and a unit's colour blinked
  const isTeam = (x: number, y: number) => x >= 0 && y >= 0 && x < q.w && y < q.h && !!q.px[y * q.w + x] && TEAM_PX.has(q.px[y * q.w + x] & 0xffffff);
  const carry = (x: number, y: number, nx: number, ny: number) => {
    if (!q.px[ny * q.w + nx]) return;
    if (isTeam(x, y) && !isTeam(nx, ny) && !isInk(nx, ny)) q.px[ny * q.w + nx] = q.px[y * q.w + x];
    else if (isInk(x, y) && !isInk(nx, ny) && !isTeam(nx, ny)) q.px[ny * q.w + nx] = q.px[y * q.w + x];
  };
  for (let y = 0; y < q.h; y++) {
    if (shrinkKeep(y, phase) || y + 1 >= q.h) continue;
    for (let x = 0; x < q.w; x++) carry(x, y, x, y + 1);
  }
  for (let x = 0; x < q.w; x++) {
    if (shrinkKeep(x, phase) || x + 1 >= q.w) continue;
    for (let y = 0; y < q.h; y++) carry(x, y, x + 1, y);
  }
  const xs = [...Array(q.w).keys()].filter((i) => shrinkKeep(i, phase)),
    ys = [...Array(q.h).keys()].filter((i) => shrinkKeep(i, phase));
  const out = new Pix(xs.length, ys.length);
  ys.forEach((sy, y) => xs.forEach((sx, x) => (out.px[y * out.w + x] = q.px[sy * q.w + sx])));
  out.outline(ink);
  return out;
}

/**
 * Repaint art onto one ramp by brightness (dark→light), keeping ink and small vivid details (eyes):
 * how the art pack's candy dragons become dull-scaled wyrms (docs/ART-DIRECTION.md).
 */
export function regrade(src: Pix, ramp: number[], ink = 0x171717): Pix {
  const p = src.clone();
  for (let i = 0; i < p.px.length; i++) {
    const v = p.px[i];
    if (!v) continue;
    const c = v & 0xffffff;
    if (c === ink) continue;
    const r = (c >> 16) & 255,
      g = (c >> 8) & 255,
      b = c & 255;
    const mx = Math.max(r, g, b),
      mn = Math.min(r, g, b);
    // eyes and gems: tiny, very saturated red pixels stay
    if (mx > 150 && (mx - mn) / mx > 0.7 && r === mx && g < 80) continue;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    p.px[i] = 0x1000000 | ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(lum * ramp.length * 1.08)))];
  }
  return p;
}

/** Swap the red team colours for cyan ones. */
export function toCyan(src: Pix): Pix {
  const p = src.clone();
  const m = redToCyan!;
  for (let i = 0; i < p.px.length; i++) {
    const v = p.px[i];
    if (!v) continue;
    const c = v & 0xffffff;
    const t = m.get(c);
    if (t !== undefined) p.px[i] = 0x1000000 | t;
    else {
      // unseen reds: rotate the hue toward the cyan team colour
      const r = (c >> 16) & 255,
        g = (c >> 8) & 255,
        b = c & 255;
      if (r > g * 1.45 && r > b * 1.45 && r > 90) p.px[i] = 0x1000000 | ((Math.round(g * 0.5) << 16) | (Math.round(r * 0.78) << 8) | Math.round(r * 0.8));
    }
  }
  return p;
}

/**
 * Sides 2–7 (core/defs: up to eight): their art is side 0's, with its cyan-to-blue team paint turned to the
 * side's hue (palette TEAM_HUES), keeping each pixel's saturation and brightness. Side 0's art is the
 * source because cyan there is only ever team paint, where red art also has fire and blood.
 */
export function toTeamHue(src: Pix, team: number): Pix {
  const hue = TEAM_HUES[team];
  if (hue === undefined) return src;
  const p = src.clone();
  for (let i = 0; i < p.px.length; i++) {
    const v = p.px[i];
    if (!v || v >>> 24 !== 1) continue;
    const c = v & 0xffffff;
    const r = ((c >> 16) & 255) / 255,
      g = ((c >> 8) & 255) / 255,
      b = (c & 255) / 255;
    const mx = Math.max(r, g, b),
      mn = Math.min(r, g, b);
    const sat = mx ? (mx - mn) / mx : 0;
    if (sat < 0.3 || mx < 0.12) continue;
    const d = mx - mn;
    const h = (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
    if (h < 165 || h > 245) continue;
    // HSV back to RGB at the side's hue
    const k = (n: number) => (n + hue / 60) % 6;
    const [ks, kv] = TEAM_TONE[team] ?? [1, 1];
    const val = mx * kv,
      sa = sat * ks;
    const f = (n: number) => Math.round(255 * (val - val * sa * Math.max(0, Math.min(k(n), 4 - k(n), 1))));
    p.px[i] = 0x1000000 | (f(5) << 16) | (f(3) << 8) | f(1);
  }
  return p;
}

/** Team-coloured version of red art (team 0 = cyan, 1 = red, neutral = as drawn). */
export function teamed(src: Pix, team: number) {
  return team === 0 ? toCyan(src) : src;
}

/** Tint: multiply every pixel (dead bodies, ghosts). */
export function tint(src: Pix, k: number, add = 0): Pix {
  const p = src.clone();
  for (let i = 0; i < p.px.length; i++) {
    const v = p.px[i];
    if (!v) continue;
    // the team-colour placeholder (TEAM_KEY, 0xff00f0..f5) is swapped at bake time: tinting it
    // would turn it into plain magenta that never gets swapped
    if ((v & 0xfffff0) === 0xff00f0) continue;
    const r = Math.min(255, ((v >> 16) & 255) * k + add),
      g = Math.min(255, ((v >> 8) & 255) * k + add),
      b = Math.min(255, (v & 255) * k + add);
    p.px[i] = 0x1000000 | (r << 16) | (g << 8) | b;
  }
  return p;
}

/** Paste src onto dst at (x,y), optionally mirrored. */
export function paste(dst: Pix, src: Pix, x: number, y: number, flip = false) {
  dst.blit(src, x, y, flip);
}

export function isLoaded() {
  return sheets.size > 0;
}

/**
 * Close every edge a sprite was cut on: the frame grows a pixel each way and, wherever art touched the old
 * edge, the outline it lost is drawn just outside (a tail, blade or pool cut flat by its canvas read as a
 * pixel error). The anchor moves with the padding, so nothing changes size or position on screen.
 */
export function sealed<T extends { frames: Pix[][]; w: number; h: number; ax: number; ay: number }>(m: T, ink = 0x2a2018): T {
  const W = m.w + 2,
    H = m.h + 2;
  const frames = m.frames.map((row) =>
    row.map((src) => {
      const q = new Pix(W, H);
      for (let y = 0; y < src.h; y++)
        for (let x = 0; x < src.w; x++) {
          const v = src.px[y * src.w + x];
          if (v) q.px[(y + 1) * W + x + 1] = v;
        }
      const close = (x: number, y: number) => {
        if (!q.px[y * W + x]) q.px[y * W + x] = 0x1000000 | ink;
      };
      for (let x = 0; x < src.w; x++) {
        if (src.px[x]) close(x + 1, 0);
        if (src.px[(src.h - 1) * src.w + x]) close(x + 1, H - 1);
      }
      for (let y = 0; y < src.h; y++) {
        if (src.px[y * src.w]) close(0, y + 1);
        if (src.px[y * src.w + src.w - 1]) close(W - 1, y + 1);
      }
      return q;
    }),
  );
  return { ...m, frames, w: W, h: H, ax: m.ax + 1, ay: m.ay + 1 };
}
