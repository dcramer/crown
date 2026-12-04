/**
 * MiniWorld Sprites (Shade, CC0) — the base art. Sheets are loaded once before the
 * game starts and sliced into 16px (or 32px) cells. Team colours: the pack ships red
 * and cyan versions of the human art; from those pairs we learn a red→cyan colour map
 * and apply it to art that only exists in red (orcs, dragons, orc buildings).
 */
import { Pix } from './Pix';
import { R } from './doll';
import { TEAM_RAMPS, rgb } from './palette';

/** A rig's attack steps in order: the windup held, the strike as the blow lands (Unit.ts lands it at half the swing), the follow-through. */
export const STRIKE = [0, 0, 1, 2];

const BASE = '/mw/';
const sheets = new Map<string, Pix>();
let redToCyan: Map<number, number> | null = null;

const FILES = [
  'grass', 'grass-tex', 'shore', 'cliff', 'cliff-water', 'deadgrass', 'trees', 'pines', 'rocks', 'wheat', 'deadtrees', 'bridge', 'well', 'chests', 'signs', 'tombstones', 'horse',
  'arrow', 'spear', 'axe', 'fireball', 'bolt', 'bullet', 'orc-buildings', 'spearwall', 'cave', 'tower2-wood', 'ballista', 'orc', 'goblin-worker', 'goblin-spear', 'goblin-archer', 'goblin-bomber', 'goblin-club', 'orc-shaman', 'orc-mage', 'minotaur', 'mammoth',
  'dragon-red', 'dragon-blue', 'dragon-black', 'dragon-white', 'dragon-yellow',
  ...['red', 'cyan'].flatMap((c) => ['barracks', 'chapels', 'docks', 'houses', 'huts', 'keep', 'market', 'resources', 'taverns', 'tower', 'well', 'workshops', 'worker', 'sword', 'spear', 'axe', 'bow', 'mage', 'musket', 'knight'].map((k) => `${c}-${k}`)),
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

/** `onSheet` hears each sheet arrive (the boot loader's progress). */
export async function loadMW(onSheet?: (done: number, of: number) => void): Promise<void> {
  if (sheets.size) return;
  await Promise.all(
    FILES.map(
      (f) =>
        new Promise<void>((res, rej) => {
          const img = new Image();
          img.onload = () => {
            sheets.set(f, toPix(img));
            onSheet?.(sheets.size, FILES.length);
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
function rot90(src: Pix): Pix {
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

/**
 * Going over: `src` turned `deg` about its feet (clockwise, so it falls to the right; negative, to the left), then
 * set back on the foot line in the middle of its cell, as the body it falls into lies.
 */
export function topple(src: Pix, foot: number, deg: number): Pix {
  const out = new Pix(src.w, src.h);
  const a = (deg * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a),
    cx = src.w / 2;
  const turned = new Pix(src.w * 2, src.h * 2);
  let x0 = 1e9,
    x1 = -1,
    y1 = -1;
  // each pixel of the turned frame looked up in the upright one at nine points, and the colour most of them land on
  // kept (looked up, not pushed, so it has no holes; at one point a turned figure frayed into single pixels)
  const got: number[] = [];
  for (let y = 0; y < turned.h; y++)
    for (let x = 0; x < turned.w; x++) {
      got.length = 0;
      for (let j = 0; j < 9; j++) {
        const dx = x - src.w + 0.5 + ((j % 3) - 1) / 3,
          dy = y - src.h + 0.5 + (((j / 3) | 0) - 1) / 3;
        const sx = Math.floor(cx + dx * c + dy * s),
          sy = Math.floor(foot + 1 - dx * s + dy * c);
        const u = sx < 0 || sy < 0 || sx >= src.w || sy >= src.h ? 0 : src.px[sy * src.w + sx];
        if (u) got.push(u);
      }
      if (got.length < 5) continue;
      let v = got[0],
        most = 0;
      for (const u of got) {
        let n = 0;
        for (const w of got) if (w === u) n++;
        if (n > most) (most = n), (v = u);
      }
      turned.px[y * turned.w + x] = v;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  if (x1 < 0) return out;
  const ox = Math.round((src.w - (x1 - x0 + 1)) / 2) - x0,
    oy = foot - y1;
  for (let y = 0; y < turned.h; y++)
    for (let x = 0; x < turned.w; x++) {
      const v = turned.px[y * turned.w + x];
      if (v && x + ox >= 0 && x + ox < src.w && y + oy >= 0 && y + oy < src.h) out.px[(y + oy) * src.w + x + ox] = v;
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
    // (kept a pixel inside the frame: at full size a long body's pool ran off the canvas edge and was cut flat)
    const cx = Math.min((src.w - 1) / 2 + (x1 - x0 + 1) / 4, src.w - 5),
      rx = Math.min((x1 - x0 + 1) / 3, src.w - 2 - cx);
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
  // (the body laid out without the standing figure's ink, then inked round again: its seams between parts, turned
  // on their side and sampled row by row, became rows of ink across the corpse, a barcode in battle reviews)
  const bw = x1 - x0 + 1;
  const body = new Pix(src.w, src.h);
  const inky = (c: number) => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255) < 84;
  for (let ny = 0; ny < nh; ny++) {
    const sy = y0 + Math.min(hh - 1, Math.round((ny * (hh - 1)) / (nh - 1)));
    for (let x = x0; x <= x1; x++) {
      let v = r.px[sy * r.w + x];
      if (!v) continue;
      const u = (x - x0) / bw;
      if (u < 0.3 && nh >= 4 && ny === Math.floor(nh / 2)) continue;
      // an ink pixel takes the colour of the body row beside it, so the seam closes
      if (inky(v & 0xffffff)) {
        const alt = [r.px[(sy - 1) * r.w + x], r.px[(sy + 1) * r.w + x]].find((w) => w && !inky(w & 0xffffff));
        if (!alt) continue;
        v = alt;
      }
      const sag = u > 0.35 && u < 0.65 ? 1 : 0;
      body.set(x + dx, foot - nh + 1 + ny + sag, v & 0xffffff);
    }
  }
  body.outline(0x171717);
  for (let i = 0; i < body.px.length; i++) if (body.px[i]) out.px[i] = body.px[i];
  return out;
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
 * Side 0, and sides 2–7 (core/defs: up to eight): their art is side 0's, with its cyan-to-blue team paint laid onto the
 * side's own ramp (palette TEAM_RAMPS) by brightness, so each step of shading keeps its place. Side 0's art is
 * the source because cyan there is only ever team paint, where red art also has fire and blood. (Turning the
 * hue at the same brightness made a dark mustard of yellow and a near-black of violet.) Side 0 itself is laid onto
 * its steel blue too: the art pack's cyan and the dolls' light cyan were left to the screen grade's teal-to-blue
 * shift, which tagged paint now skips (render/Renderer.ts), and on screen read beside the teal side 7.
 */
export function toTeamHue(src: Pix, team: number): Pix {
  const tr = team !== 1 ? TEAM_RAMPS[team] : undefined;
  if (!tr || team >= TEAM_RAMPS.length - 1) return src;
  // side 0's own ramp (the placeholder's swap) is already where it belongs
  const own = team === 0 ? new Set(tr) : null;
  const p = src.clone();
  const n = tr.length - 1;
  for (let i = 0; i < p.px.length; i++) {
    const v = p.px[i];
    if (!v || v >>> 24 !== 1) continue;
    const c = v & 0xffffff;
    if (own?.has(c)) continue;
    const r = ((c >> 16) & 255) / 255,
      g = ((c >> 8) & 255) / 255,
      b = (c & 255) / 255;
    const mx = Math.max(r, g, b),
      mn = Math.min(r, g, b);
    const sat = mx ? (mx - mn) / mx : 0;
    if (sat < 0.3 || mx < 0.12) continue;
    const d = mx - mn;
    const h = (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
    // (side 0 lays only the cyans onto its ramp: its own blues, weathered or ink-tinted, keep their step)
    if (h < 165 || h > (own ? 205 : 245)) continue;
    // side 0's paint runs from about 0.2 (its deepest fold) to 0.9 (a lit edge) in value
    const f = Math.max(0, Math.min(1, (mx - 0.2) / 0.7)) * n,
      k = Math.min(n - 1, Math.floor(f)),
      u = f - k;
    const [r0, g0, b0] = rgb(tr[k]),
      [r1, g1, b1] = rgb(tr[k + 1]);
    p.px[i] = 0x1000000 | (Math.round(r0 + (r1 - r0) * u) << 16) | (Math.round(g0 + (g1 - g0) * u) << 8) | Math.round(b0 + (b1 - b0) * u);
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
