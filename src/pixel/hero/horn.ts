/**
 * Bespoke Horn (Tuskborn) building sprites, drawn as flat MiniWorld-style
 * pixel art: tan hide-and-log walls, bulging red hide roofs, white tusks and bones,
 * 1px ink outlines. Every mass is drawn on its own layer and outlined, then stacked
 * back to front. Reds are the team colour and appear only on hides, banners and paint.
 */
import { FLAME, goldSlot, roofFire } from './gags';
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2 } from '../Pix';

// ---------------------------------------------------------------------------
// palette (the pack's colours only)

const K = 0x171717; // ink
const W = 0xf4f4f4; // bone lit
const BN = 0xd8d8d8; // bone
const B1 = 0xb1b1b1; // stone / bone shade
const B8 = 0x818181; // stone shade / iron
const B5 = 0x515151; // iron / deep stone
const T1 = 0xd3a061; // wood / hide wall
const T2 = 0xbc8b4d; // wood shade
const T3 = 0x93674d; // wood deep
const T4 = 0x99703b; // dirt
const T5 = 0x50391c; // shadowed interior / mud
const GL = 0xe8c560; // glow, fire, lit wood tips
const G1 = 0x96e06d; // magic lit
const G2 = 0x76ca6d; // magic
const G3 = 0x5d9c56; // magic deep
// team reds (swapped for the other team)
const R = 0xbc4e4e;
const RD = 0xa43434;
const RL = 0xd8746a;
const RX = 0x7a2424;
/** Copper (the Storm Totem's rod): saturated enough to survive weathering, not red enough for the team swap. */
const COPPER = [0xb88030, 0xe0b060];

type Lay = (l: Pix) => void;

/** Draw on a fresh layer, outline it in ink, and stack it onto `p`. */
function layer(p: Pix, f: Lay, outline = true) {
  const l = new Pix(p.w, p.h);
  f(l);
  if (outline) l.outline(K);
  p.blit(l, 0, 0);
}

/** Give every `fill` pixel with open sky above a lit row, and open ground below (or right) a shade row. */
function edges(l: Pix, fill: number, lit: number | null, dk: number | null, right = true) {
  const o = l.clone();
  for (let y = 0; y < l.h; y++)
    for (let x = 0; x < l.w; x++) {
      if (!l.has(x, y) || l.col(x, y) !== fill) continue;
      if (lit !== null && !l.has(x, y - 1)) o.set(x, y, lit);
      else if (dk !== null && (!l.has(x, y + 1) || (right && !l.has(x + 1, y)))) o.set(x, y, dk);
    }
  l.px.set(o.px);
}

/** Recolour pixels of colour `from` inside a rect (or everywhere) through `f`. */
function paint(l: Pix, from: number, f: (x: number, y: number) => number | null, x0 = 0, y0 = 0, w = l.w, h = l.h) {
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      if (!l.has(x, y) || l.col(x, y) !== from) continue;
      const v = f(x, y);
      if (v !== null) l.set(x, y, v);
    }
}

// ---------------------------------------------------------------------------
// hides and roofs

/**
 * A bulging hide roof. `prof(t)` gives the half-width fraction at height t (0 = top,
 * 1 = eave), so the same routine draws domes, cones and flared skirts.
 */
function hideShape(l: Pix, cx: number, y: number, hw: number, h: number, prof: (t: number) => number) {
  for (let j = 0; j < h; j++) {
    const half = Math.max(0.5, hw * prof((j + 0.5) / h));
    for (let i = Math.round(cx - half); i < Math.round(cx + half); i++) l.set(i, y + j, R);
  }
}
const dome = (t: number) => Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t)));
const bell = (t: number) => Math.min(1, 0.25 + 1.1 * Math.sqrt(t));
const cone = (t: number) => 0.08 + 0.92 * t;
/**
 * A hide tent over a pole frame: a slightly bulged cone, narrow at the smoke hole and widest at
 * the eave. (The old domes reached full width halfway down and then dropped straight: a loaf.)
 */
const tent = (t: number) => 0.12 + 0.88 * (0.55 * t + 0.45 * dome(t));

/** Smile-curved stitched seams (latitudes of a dome seen from above-front), rib poles and mottling, then light and shade. */
function hideDetail(l: Pix, cx: number, y: number, h: number, opts: { ribs?: number; seams?: number; seed?: number; curve?: number } = {}) {
  const { ribs = 0, seams = 8, seed = 1, curve = 3 } = opts;
  const span = (yy: number): [number, number] => {
    let a = -1,
      b = -1;
    for (let x = 0; x < l.w; x++)
      if (l.has(x, yy)) {
        if (a < 0) a = x;
        b = x;
      }
    return [a, b];
  };
  // mottled lighter patches on the lit (left) side, like stretched skins
  paint(l, R, (x, yy) => (x < cx - 2 && yy < y + h * 0.7 && hash2((x / 2) | 0, (yy / 2) | 0, seed) < 0.22 ? RL : null), 0, y, l.w, h);
  // rib poles under the hide, fanning from the crown
  for (let k = 1; k <= ribs; k++) {
    const f = k / (ribs + 1);
    for (let j = 2; j < h - 1; j++) {
      const [a, b] = span(y + j);
      if (a < 0) continue;
      const xx = Math.round(a + (b - a) * f);
      // team paint, so the roof stays one piece for weathering (it reads as a dark line in the tar)
      if (xx > a && xx < b) l.set(xx, y + j, RX);
    }
  }
  // seams
  for (let s = y + seams; s < y + h - 3; s += seams) {
    const [a, b] = span(s);
    if (a < 0) continue;
    const mid = (a + b) / 2,
      half = (b - a) / 2 || 1;
    for (let x = a + 1; x < b; x++) {
      const nx = (x - mid) / half;
      const yy = s + Math.round(curve * (1 - nx * nx));
      if (!l.has(x, yy) || !l.has(x, yy - 1)) continue;
      l.set(x, yy, RD);
      if ((x + s) % 3 === 0) l.set(x, yy - 1, RL);
    }
  }
  edges(l, R, RL, RD);
  edges(l, RL, null, RD);
  for (let x = 0; x < l.w; x++) if (l.has(x, y + h - 1)) l.set(x, y + h - 1, RX);
}

/** A complete hide roof on its own layer. */
function hideRoof(p: Pix, cx: number, y: number, hw: number, h: number, prof = dome, opts: Parameters<typeof hideDetail>[4] = {}) {
  layer(p, (l) => {
    hideShape(l, cx, y, hw, h, prof);
    hideDetail(l, cx, y, h, opts);
  });
}

// ---------------------------------------------------------------------------
// walls

/** Vertical log palisade, sharpened at the top when `tips`. */
function logs(l: Pix, x: number, y: number, w: number, h: number, tips = true, lw = 4) {
  for (let i = 0; i < w; i++) {
    const k = i % lw;
    const n = Math.floor(i / lw);
    const jag = tips ? [2, 1, 1, 2][k] + (hash2(n, 0, 3) < 0.4 ? 1 : 0) : 0;
    for (let j = jag; j < h; j++) {
      let c = k === 0 ? T2 : k === lw - 1 ? T3 : T1;
      if (k === 1 && j === jag) c = GL;
      if (j === h - 1 || j === h - 2) c = k === lw - 1 ? T5 : T3;
      if (tips && j === jag && k !== 1) c = T2;
      l.set(x + i, y + j, c);
    }
  }
}

/** Horizontal plank wall with a shaded base. */
function planks(l: Pix, x: number, y: number, w: number, h: number) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const row = Math.floor(j / 3);
      let c = j % 3 === 2 ? T2 : T1;
      if (j % 3 === 0 && j > 0) c = hash2(i >> 2, row, 5) < 0.5 ? GL : T1;
      if ((i + row * 5) % 11 === 0 && j % 3 !== 2) c = T3;
      if (j >= h - 2) c = T3;
      l.set(x + i, y + j, c);
    }
}

/** A dark doorway, round-topped, with a hide flap pulled aside. */
/** A doorway's dark interior: T5 to the eye, but marked so the hearth behind it glows at night (pixel/lighting.ts). */
export const HEARTH_DARK = 0x50391d;

function doorway(p: Pix, x: number, y: number, w: number, h: number, flap = true) {
  layer(p, (l) => {
    for (let j = 0; j < h; j++) {
      const inset = j === 0 ? 2 : j === 1 ? 1 : 0;
      for (let i = inset; i < w - inset; i++) l.set(x + i, y + j, j < 1 || i < 1 ? K : HEARTH_DARK);
    }
    // (a hide flap, not team paint: a one-pixel wedge of team colour down the door read as a glitch)
    if (flap) for (let j = 1; j < h - 1; j++) for (let i = 0; i < Math.max(1, Math.floor((w * (h - j)) / h / 2.5)); i++) l.set(x + w - 1 - i, y + j, i === 0 ? T3 : j < 3 ? T1 : T2);
  });
}

/** Rough boulder footing: a row of lumpy stones. */
function boulders(p: Pix, x: number, y: number, w: number, h: number, seed = 1) {
  layer(p, (l) => {
    let i = 0;
    let n = 0;
    while (i < w) {
      const bw = 5 + Math.floor(hash2(n, 1, seed) * 5);
      const bh = h - Math.floor(hash2(n, 2, seed) * 2);
      l.ellipse(x + i + bw / 2, y + h - bh / 2, bw / 2 + 0.6, bh / 2 + 0.4, B1);
      i += bw - 1;
      n++;
    }
    edges(l, B1, BN, B8);
  });
  // cracks between boulders
  let i = 0,
    n = 0;
  while (i < w) {
    const bw = 5 + Math.floor(hash2(n, 1, seed) * 5);
    i += bw - 1;
    n++;
    if (i < w - 1) for (let j = 1; j < h - 1; j++) if (p.col(x + i, y + j) !== 0) p.set(x + i, y + j, B5);
  }
}

// ---------------------------------------------------------------------------
// bones, banners, fire

/**
 * A tapering horn or tusk along a quadratic curve from base (x0,y0) via (x1,y1) to the
 * tip (x2,y2), `w` px thick at the base. Lit on its upper edge, shaded below, and
 * ridged with bands when `bands`.
 */
function hornCurve(p: Pix, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w: number, bands = 0, [F, L, D] = [BN, W, B1]) {
  layer(p, (l) => {
    const pt = (t: number): [number, number] => [
      (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * x1 + t * t * x2,
      (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * y1 + t * t * y2,
    ];
    const n = 40;
    const a: [number, number][] = [],
      b: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const [cx, cy] = pt(t);
      const [dx, dy] = pt(Math.min(1, t + 0.01));
      const [ex, ey] = pt(Math.max(0, t - 0.01));
      let tx = dx - ex,
        ty = dy - ey;
      const m = Math.hypot(tx, ty) || 1;
      tx /= m;
      ty /= m;
      const hw = (w / 2) * (1 - t) + 0.25;
      a.push([cx - ty * hw, cy + tx * hw]);
      b.push([cx + ty * hw, cy - tx * hw]);
    }
    l.poly([...a, ...b.reverse()], F);
    // bands across the horn
    if (bands)
      for (let i = 1; i <= bands; i++) {
        const t = i / (bands + 1);
        const [cx, cy] = pt(t);
        const [dx, dy] = pt(t + 0.01);
        const tx = dx - cx,
          ty = dy - cy;
        const m = Math.hypot(tx, ty) || 1;
        for (let k = -w; k <= w; k++) {
          const xx = Math.round(cx - (ty / m) * k * 0.5),
            yy = Math.round(cy + (tx / m) * k * 0.5);
          if (l.has(xx, yy)) l.set(xx, yy, D);
        }
      }
    edges(l, F, L, D);
  });
}

/** A tapering iron spike from (x0,y0) to its point at (x1,y1). */
function spike(p: Pix, x0: number, y0: number, x1: number, y1: number, w = 3) {
  hornCurve(p, x0, y0, (x0 + x1) / 2, (y0 + y1) / 2, x1, y1, w, 0, [B8, B1, B5]);
}

/** A tusk from (x,y) rising `len` px, bowing toward `dir` and curling back in at the tip. */
function tusk(p: Pix, x: number, y: number, len: number, dir: 1 | -1, thick = 3) {
  hornCurve(p, x, y, x + dir * len * 0.55, y - len * 0.45, x + dir * len * 0.1, y - len, thick);
}

/** Horned bull skull, ~11×8, centred at x. */
const SKULL = ['kk.......kk', 'kwk.....kwk', '.kwkkkkkwk.', '..kwwwwwk..', '..kkwwwkk..', '...kwwwk...', '...kwbwk...', '....kkk....'];
const SKULL_BIG = [
  'kk...........kk',
  'kwk.........kwk',
  'kwwk.......kwwk',
  '.kwwkkkkkkkwwk.',
  '..kkwwwwwwwkk..',
  '...kwwwwwwwk...',
  '...kkkwwwkkk...',
  '...kkkwwwkkk...',
  '....kwwwwwk....',
  '....kwbwbwk....',
  '....kwwwwwk....',
  '.....kwbwk.....',
  '......kkk......',
];
const SMALL_SKULL = ['.kkk.', 'kwwwk', 'kkwkk', 'kwwwk', '.kbk.'];
const BONE_KEY: Record<string, number> = { k: K, w: W, b: B1, g: BN };

function skull(p: Pix, cx: number, y: number, big = false) {
  const rows = big ? SKULL_BIG : SKULL;
  p.stamp(cx - (rows[0].length >> 1), y, rows, BONE_KEY);
}
function smallSkull(p: Pix, cx: number, y: number) {
  p.stamp(cx - 2, y, SMALL_SKULL, BONE_KEY);
}

/** War banner: a pole with a ragged team-red hide flag bearing a white horn sigil. */
function banner(p: Pix, x: number, y: number, pole: number, flip = false) {
  layer(p, (l) => {
    l.rect(x, y, 1, pole, T3);
    l.set(x, y - 1, W);
    const d = flip ? -1 : 1;
    for (let j = 0; j < 9; j++) {
      const wdt = j < 7 ? 6 : 6 - (j - 6) * 2;
      for (let i = 1; i <= wdt; i++) {
        if (j >= 7 && i % 2 === 0) continue;
        l.set(x + d * i, y + 1 + j, j === 0 ? RL : i === wdt ? RD : R);
      }
    }
    // sigil: two horns
    const sx = x + d * 2,
      sy = y + 3;
    l.set(sx, sy, W);
    l.set(sx + d * 3, sy, W);
    l.set(sx, sy + 1, W);
    l.set(sx + d * 3, sy + 1, W);
    l.set(sx + d, sy + 2, W);
    l.set(sx + d * 2, sy + 2, W);
    l.set(sx + d, sy + 3, W);
    l.set(sx + d * 2, sy + 3, W);
  });
}

/** A flame tongue with a white core. */
function flame(p: Pix, cx: number, by: number, h: number) {
  layer(p, (l) => {
    for (let j = 0; j < h; j++) {
      const t = j / h; // 0 at base
      const half = Math.max(0.5, (h / 2.6) * Math.sin(Math.PI * (0.25 + 0.75 * (1 - t))) * (1 - t * 0.5));
      const wob = Math.round(Math.sin(j * 1.3) * 0.6);
      for (let i = Math.round(cx - half + wob); i < Math.round(cx + half + wob); i++) l.set(i, by - j, GL);
    }
    for (let j = 0; j < h * 0.55; j++) {
      const half = Math.max(0.5, h / 6 - j * 0.15);
      for (let i = Math.round(cx - half); i < Math.round(cx + half); i++) l.set(i, by - j, W);
    }
  });
}

/** Sharpened stake leaning by `lean` px over its height. */
/** A torch on a short post: a crossbar of iron and a small flame. */
function torch(p: Pix, x: number, by: number, h = 7) {
  layer(p, (l) => {
    l.rect(x, by - h, 1, h, T3);
    l.rect(x - 1, by - h - 1, 3, 1, B8);
  });
  flame(p, x, by - h - 1, 4);
}

function stake(p: Pix, x: number, y: number, h: number, lean = 0, iron = false) {
  layer(p, (l) => {
    for (let j = 0; j < h; j++) {
      const xx = Math.round(x + (lean * (h - j)) / h);
      const tip = j < 2;
      l.set(xx, y + j, tip ? (iron ? W : GL) : iron ? B8 : T1);
      if (!tip) l.set(xx + 1, y + j, iron ? B5 : T3);
    }
  });
}

// ---------------------------------------------------------------------------
// buildings

// ---------------------------------------------------------------------------
// props

/** Heaped fieldstone: rounded boulders of mixed size with dark gaps, never tidy courses. */
function rubble(p: Pix, x: number, y: number, w: number, h: number, seed = 1, dark = false) {
  const F = dark ? B8 : B1,
    L = dark ? B1 : BN,
    D = dark ? B5 : B8,
    gap = dark ? K : B5;
  layer(p, (l) => {
    l.rect(x, y, w, h, gap);
    let yy = y,
      row = 0;
    while (yy < y + h) {
      const rh = 4 + Math.floor(hash2(row, 9, seed) * 3);
      let xx = x - Math.floor(hash2(row, 7, seed) * 5),
        n = 0;
      while (xx < x + w) {
        const sw = 5 + Math.floor(hash2(n, row, seed) * 6);
        const jy = hash2(n, row, seed + 3) < 0.35 ? 1 : 0;
        const sh = rh - 1 + (hash2(n, row, seed + 5) < 0.3 ? 1 : 0);
        const tone = hash2(n, row, seed + 7) < 0.25;
        for (let i = 0; i < sw - 1; i++)
          for (let j = 0; j < sh; j++) {
            const px = xx + i,
              py = yy + j + jy - 1;
            if (px < x || px >= x + w || py < y || py >= y + h) continue;
            const ci = i === 0 || i === sw - 2,
              cj = j === 0 || j === sh - 1;
            if (ci && cj) continue; // rounded corners
            let c = tone ? D : F;
            if (j === 0 || (i === 0 && j < sh - 1)) c = tone ? F : L;
            else if (j === sh - 1 || i === sw - 2) c = tone ? gap : D;
            l.set(px, py, c);
          }
        xx += sw;
        n++;
      }
      yy += rh;
      row++;
    }
  });
}

/** A rough jagged rock mass from a polygon, lit along its upper edges with faceted shading. */
function rock(p: Pix, pts: [number, number][], seed = 1, facets = true) {
  layer(p, (l) => {
    l.poly(pts, B1);
    if (facets)
      paint(l, B1, (x, y) => {
        const v = hash2(Math.floor((x + y * 0.6) / 5), Math.floor((y - x * 0.3) / 6), seed);
        return v < 0.3 ? B8 : v > 0.82 ? BN : null;
      });
    edges(l, B1, BN, B8);
    edges(l, BN, null, B8);
  });
}

/** A faceted crag: the rock is split into angular faces (nearest of scattered seeds), each lit by its own tilt. */
function crag(p: Pix, pts: [number, number][], seed = 1, faces = 14) {
  const xs = pts.map((q) => q[0]),
    ys = pts.map((q) => q[1]);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  const seeds: [number, number, number][] = [];
  for (let i = 0; i < faces; i++) {
    const sx = x0 + hash2(i, 1, seed) * (x1 - x0),
      sy = y0 + hash2(i, 2, seed) * (y1 - y0);
    // faces on the left catch the light, faces on the right fall into shade
    const tilt = hash2(i, 3, seed) * 0.8 + (((x1 + x0) / 2 - sx) / (x1 - x0)) * 1.4 + (sy - y0) / (y1 - y0) * -0.3 + 0.1;
    seeds.push([sx, sy, tilt > 0.85 ? BN : tilt > 0.4 ? B1 : tilt > -0.05 ? B8 : B5]);
  }
  const near = (x: number, y: number) => {
    let best = 0,
      bd = 1e9;
    seeds.forEach(([sx, sy], i) => {
      const d = (x - sx) * (x - sx) + (y - sy) * (y - sy) * 1.6;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  };
  layer(p, (l) => {
    l.poly(pts, B1);
    for (let y = 0; y < l.h; y++)
      for (let x = 0; x < l.w; x++) {
        if (!l.has(x, y)) continue;
        const n = near(x, y);
        const edge = near(x + 1, y) !== n || near(x, y + 1) !== n;
        l.set(x, y, edge ? (seeds[n][2] === BN ? B1 : seeds[n][2] === B5 ? K : B5) : seeds[n][2]);
      }
  });
}

/** A cut log end: rings of wood. */
function logEnd(l: Pix, cx: number, cy: number, r: number) {
  l.ellipse(cx, cy, r, r, (x, y, nx, ny) => {
    const d = Math.sqrt(nx * nx + ny * ny);
    return d > 0.78 ? (ny > 0.2 || nx > 0.4 ? T3 : T2) : d > 0.45 ? T1 : d > 0.25 ? GL : T2;
  });
}

/** A 2px wooden pole between two points. */
function pole(l: Pix, x0: number, y0: number, x1: number, y1: number, c = T2, c2 = T3) {
  l.line(x0, y0, x1, y1, c);
  l.line(x0 + 1, y0, x1 + 1, y1, c2);
}

/** Split-rail fence along y from x0 to x1. */
function fence(p: Pix, x0: number, x1: number, y: number, h = 7) {
  layer(p, (l) => {
    for (let x = x0; x <= x1; x += 6) {
      l.rect(x, y, 2, h, T2);
      l.set(x + 1, y, T3);
      l.set(x, y, GL);
    }
    l.rect(x0, y + 1, x1 - x0 + 2, 1, T1);
    l.rect(x0, y + 2, x1 - x0 + 2, 1, T3);
    l.rect(x0, y + 4, x1 - x0 + 2, 1, T1);
    l.rect(x0, y + 5, x1 - x0 + 2, 1, T3);
  });
}

/** A ladder from (x,y) down `h` px. */
function ladder(l: Pix, x: number, y: number, h: number) {
  l.rect(x, y, 1, h, T2);
  l.rect(x + 4, y, 1, h, T3);
  for (let j = 2; j < h; j += 3) l.rect(x + 1, y + j, 3, 1, T1);
}

/** Barrel, w×h, wood staves with iron hoops. */
function barrel(p: Pix, x: number, y: number, w: number, h: number, tar = false) {
  layer(p, (l) => {
    l.rect(x, y + 1, w, h - 2, T1);
    l.rect(x + 1, y, w - 2, h, T1);
    for (let i = 0; i < w; i++) {
      if (i % 3 === 2) for (let j = 0; j < h; j++) if (l.has(x + i, y + j)) l.set(x + i, y + j, T2);
    }
    l.rect(x, y + 2, w, 1, B5);
    l.rect(x, y + h - 3, w, 1, B5);
    l.rect(x + 1, y, w - 2, 1, tar ? K : T3);
    if (tar) l.set(x + 2, y + 1, K);
    edges(l, T1, null, T2);
  });
}

/** Black tar or oil pool with a glossy sheen and bubbles. */
function tarPool(p: Pix, cx: number, cy: number, rx: number, ry: number, seed = 1) {
  layer(p, (l) => {
    l.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
      // a glossy rim-light along the far edge and lazy ripples
      if (ny < -0.6 && nx > -0.6 && nx < 0.3) return B5;
      if (Math.abs(Math.sin(nx * 4 + ny * 7 + seed)) < 0.1 && ny > -0.4) return B5;
      return K;
    });
  });
  for (let i = 0; i < 4; i++) {
    const bx = Math.round(cx + (hash2(i, 1, seed) - 0.5) * rx * 1.2),
      by = Math.round(cy + (hash2(i, 2, seed) - 0.5) * ry * 0.9);
    p.set(bx, by, B1);
    p.set(bx + 1, by, B5);
    p.set(bx, by - 1, B5);
  }
}

/** A large bull skull with flaring horns, eye sockets optionally glowing. */
function bigSkull(p: Pix, cx: number, y: number, w: number, glow: number | null = null, horns = true) {
  const h = Math.round(w * 0.95);
  if (horns) {
    hornCurve(p, cx - w * 0.38, y + h * 0.2, cx - w * 1.1, y + h * 0.15, cx - w * 0.95, y - h * 0.55, Math.max(3, w * 0.3), 3);
    hornCurve(p, cx + w * 0.38, y + h * 0.2, cx + w * 1.1, y + h * 0.15, cx + w * 0.95, y - h * 0.55, Math.max(3, w * 0.3), 3);
  }
  layer(p, (l) => {
    // cranium
    l.ellipse(cx, y + h * 0.28, w / 2, h * 0.3, BN);
    // long snout narrowing down
    l.poly([[cx - w * 0.34, y + h * 0.3], [cx + w * 0.34, y + h * 0.3], [cx + w * 0.2, y + h], [cx - w * 0.2, y + h]], BN);
    edges(l, BN, W, B1);
    // brow ridge shade
    paint(l, BN, (x, yy) => (yy > y + h * 0.75 && (x + yy) % 4 === 0 ? B1 : null));
  });
  // sockets
  const ex = Math.max(2, Math.round(w * 0.2)),
    ey = Math.round(y + h * 0.36);
  const er = Math.max(1.5, w * 0.11);
  p.ellipse(cx - ex, ey, er + 0.3, er, K);
  p.ellipse(cx + ex, ey, er + 0.3, er, K);
  if (glow !== null) {
    p.set(Math.round(cx - ex), ey, glow);
    p.set(Math.round(cx + ex) - 1, ey, glow);
  }
  // nostrils
  const ny = Math.round(y + h * 0.82);
  p.set(Math.round(cx - w * 0.08) - 1, ny, K);
  p.set(Math.round(cx + w * 0.08), ny, K);
  p.set(Math.round(cx - w * 0.08) - 1, ny + 1, B8);
  p.set(Math.round(cx + w * 0.08), ny + 1, B8);
  // centre crack
  p.line(cx, y + 2, cx, y + h * 0.18, B1);
}

/** A slab sloping roof of hide from (x0,y0) on the high side to (x1,y1), `t` px thick. */
function leanRoof(p: Pix, x0: number, y0: number, x1: number, y1: number, t: number, seed = 1) {
  layer(p, (l) => {
    l.poly([[x0, y0], [x1, y1], [x1, y1 + t], [x0, y0 + t]], R);
    paint(l, R, (x, y) => (hash2(x >> 1, y >> 1, seed) < 0.18 ? RL : (x - x0) % 6 === 0 ? RD : null));
    edges(l, R, RL, RD, false);
    edges(l, RL, null, RD, false);
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
      let yb = -1;
      for (let y = 0; y < l.h; y++) if (l.has(x, y)) yb = y;
      if (yb >= 0) l.set(x, yb, RX);
    }
  });
}

/** Rubble masonry clipped to a polygon. */
function rubbleIn(p: Pix, pts: [number, number][], seed = 1, dark = false) {
  const xs = pts.map((q) => q[0]),
    ys = pts.map((q) => q[1]);
  const x0 = Math.floor(Math.min(...xs)),
    y0 = Math.floor(Math.min(...ys));
  const tmp = new Pix(p.w, p.h);
  rubble(tmp, x0, y0, Math.ceil(Math.max(...xs)) - x0 + 1, Math.ceil(Math.max(...ys)) - y0 + 1, seed, dark);
  const mask = new Pix(p.w, p.h);
  mask.poly(pts, 1);
  layer(p, (l) => {
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (mask.has(x, y) && tmp.has(x, y) && tmp.col(x, y) !== K) l.set(x, y, tmp.col(x, y));
    edges(l, dark ? B8 : B1, dark ? B1 : BN, null, false);
  });
}

/** Anvil, 12×7, top-left at (x,y). */
const ANVIL = ['kkkkkkkkkk..', 'kgggggggggkk', 'kbbbbbbbbbbk', '.kkbbbbbkkk.', '...kbbbk....', '..kdddddk...', '.kkkkkkkkk..'];
const IRON_KEY: Record<string, number> = { k: K, g: BN, b: B8, d: B5, w: W };

/** Shear everything above row `y0` sideways, `k` px per row climbed: a rickety lean. */
function lean(p: Pix, y0: number, k: number) {
  const o = p.clone();
  p.px.fill(0);
  for (let y = 0; y < p.h; y++) {
    const d = y < y0 ? Math.round((y0 - y) * k) : 0;
    for (let x = 0; x < p.w; x++) {
      const v = o.px[y * p.w + x];
      if (v && p.inside(x + d, y)) p.px[y * p.w + x + d] = v;
    }
  }
}

/** Scalloped hide flaps hanging from an eave at row y between x0 and x1. */
function flaps(p: Pix, x0: number, x1: number, y: number, depth = 3) {
  layer(p, (l) => {
    for (let x = x0; x < x1; x++) {
      const k = (x - x0) % 5;
      const d = k === 0 ? 1 : k === 4 ? 2 : depth;
      for (let j = 0; j < d; j++) l.set(x, y + j, j === d - 1 ? RX : k === 0 ? RD : R);
    }
  });
}

/** Packed-earth yard with scattered pebbles. */
function yard(p: Pix, x: number, y: number, w: number, h: number, seed = 1) {
  layer(
    p,
    (l) => {
      l.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, (xx, yy) => (hash2(xx, yy, seed) < 0.08 ? T3 : hash2(xx >> 1, yy, seed + 1) < 0.15 ? T2 : T4));
    },
    false,
  );
}

function greatHall(): Pix {
  const T = 20,
    S = 64;
  const p = new Pix(S, S + T);
  yard(p, 0, 74, 64, 10, 3);
  // right lean-to store, set back
  layer(p, (l) => planks(l, 48, 60, 15, 20));
  hideRoof(p, 56, 50, 8, 12, dome, { seams: 6, seed: 4 });
  // great horns sweeping up from the dome's flanks: a horned helm of a hall
  hornCurve(p, 15, 36, 1, 28, 4, 4, 8, 3);
  hornCurve(p, 51, 36, 64, 28, 61, 4, 8, 3);
  // main hall walls: a ring of logs
  layer(p, (l) => logs(l, 10, 52, 42, 29, false));
  // one great hide dome
  hideRoof(p, 31, 17, 25, 37, tent, { ribs: 5, seams: 9, seed: 2, curve: 4 });
  flaps(p, 6, 56, 53);
  // smoke hole with crossed poles
  layer(p, (l) => {
    l.line(25, 8, 30, 18, T3);
    l.line(26, 8, 31, 18, T2);
    l.line(37, 8, 32, 18, T3);
  });
  layer(p, (l) => l.rect(28, 16, 7, 3, T5));
  // door flanked by great tusks, skull over it
  doorway(p, 25, 64, 13, 17);
  tusk(p, 23, 81, 14, -1, 4);
  tusk(p, 40, 81, 14, 1, 4);
  skull(p, 31, 55);
  banner(p, 6, 58, 25);
  torch(p, 18, 82);
  torch(p, 45, 82);
  goldSlot(p, 15, 63);
  return p;
}

function stronghold(): Pix {
  const T = 24,
    S = 64;
  const p = new Pix(S, S + T);
  yard(p, 0, 76, 64, 12, 7);
  // sharpened palisade ringing the back
  layer(p, (l) => logs(l, 0, 46, 64, 34));
  // left watchtower: a log bastion with a fighting platform
  layer(p, (l) => logs(l, 1, 22, 13, 60, false));
  layer(p, (l) => {
    l.line(13, 32, 17, 23, T3);
    l.line(14, 32, 18, 23, T2);
  });
  hideRoof(p, 8, 2, 9, 15, cone, { seams: 5, seed: 8 });
  layer(p, (l) => planks(l, 0, 16, 18, 7));
  layer(p, (l) => {
    for (let x = 1; x < 18; x += 4) l.rect(x, 14, 1, 2, W);
  });
  layer(p, (l) => l.rect(6, 34, 2, 6, K));
  smallSkull(p, 7, 27);
  // lower hall on a fieldstone footing
  rubble(p, 12, 74, 46, 9, 17);
  layer(p, (l) => logs(l, 13, 52, 42, 23, false));
  hideRoof(p, 35, 32, 27, 24, tent, { ribs: 5, seams: 8, seed: 5, curve: 3 });
  flaps(p, 9, 61, 55);
  // bone spikes driven through the hides
  tusk(p, 15, 54, 9, -1, 3);
  tusk(p, 58, 54, 9, 1, 3);
  tusk(p, 19, 44, 7, -1, 2);
  tusk(p, 52, 44, 7, 1, 2);
  // upper tier: a horned helm raised above the hall
  hornCurve(p, 26, 22, 15, 15, 21, 0, 7, 3);
  hornCurve(p, 44, 22, 56, 15, 51, 0, 7, 3);
  layer(p, (l) => planks(l, 24, 22, 22, 14));
  hideRoof(p, 35, 6, 14, 20, tent, { ribs: 5, seams: 7, seed: 6, curve: 2 });
  layer(p, (l) => l.rect(32, 6, 6, 2, T5));
  // fanged gate
  doorway(p, 27, 63, 16, 19, false);
  layer(p, (l) => {
    for (let i = 0; i < 4; i++) {
      const x = 29 + i * 3;
      l.rect(x, 64, 2, 2, W);
      l.set(x, 66, W);
    }
  });
  tusk(p, 25, 83, 15, -1, 4);
  tusk(p, 45, 83, 15, 1, 4);
  skull(p, 35, 55);
  // skull pike and a war banner
  stake(p, 59, 66, 18);
  smallSkull(p, 60, 63);
  banner(p, 18, 42, 42);
  torch(p, 21, 86);
  torch(p, 50, 86);
  return p;
}

/** A tusked trophy skull, 15×13: heavy brow, sockets slanting down to the nose (fierce, not sad), lit from the left. */
const TROPHY = [
  '....kkkkkkk....',
  '..kkwwwwwggkk..',
  '.kwwwwwwwggggk.',
  'kwwwwwwwggggbbk',
  'kwkkkwwwggkkkbk',
  'kwwkkkkwgkkkkbk',
  'kwwwkkkgkkkkbbk',
  '.kwwwkkgkkkbbk.',
  '..kwwggkggbbk..',
  '..kwggkkkgbbk..',
  '..kkgkgkgkbkk..',
  '...kbkbkbkbk...',
  '....kkkkkkk....',
];

function citadel(): Pix {
  const T = 24,
    S = 64;
  const p = new Pix(S, S + T);
  // right war tower: black stone under an iron-spiked hide cone
  rubbleIn(p, [[49, 16], [62, 16], [64, 84], [46, 84]], 11, true);
  layer(p, (l) => planks(l, 45, 12, 19, 6));
  hideRoof(p, 55, 0, 9, 14, cone, { seams: 5, seed: 12 });
  layer(p, (l) => l.rect(54, 26, 2, 7, K));
  for (const [x, y, d] of [[63, 36, 1], [63, 56, 1]] as const)
    layer(p, (l) => {
      l.line(x, y, x + d * 4, y - 2, B8);
      l.set(x + d * 5, y - 3, W);
    });
  // the great hall: black stone walls under hide
  rubble(p, 3, 50, 48, 30, 23, true);
  hideRoof(p, 27, 30, 27, 24, tent, { ribs: 5, seams: 8, seed: 13, curve: 3 });
  flaps(p, 2, 53, 53);
  // iron spikes jutting from the eaves
  for (const [x, y, d] of [[4, 50, -1], [50, 50, 1], [9, 38, -1], [45, 38, 1]] as const) spike(p, x, y, x + d * 7, y - 3, 3);
  // the raised keep: a log tier under a smoke-holed hide tent, its frame poles crossed above
  layer(p, (l) => {
    l.line(21, 0, 27, 9, T3);
    l.line(22, 0, 28, 9, T2);
    l.line(33, 0, 27, 9, T3);
  });
  layer(p, (l) => {
    logs(l, 16, 19, 23, 15, false);
    paint(l, T1, (x) => (x >= 34 ? T2 : null));
    paint(l, GL, (x) => (x >= 34 ? T1 : null));
  });
  // one plain slit and rawhide bands (two windows side by side read as a face under a hat; a cross-slit, a church)
  layer(p, (l) => l.rect(22, 23, 2, 6, K), false);
  layer(p, (l) => {
    for (let x = 16; x < 39; x++) l.set(x, 31, x % 4 === 1 ? T4 : T5);
  }, false);
  hideRoof(p, 27, 5, 14, 17, tent, { ribs: 5, seams: 7, seed: 14, curve: 2 });
  layer(p, (l) => l.rect(24, 5, 7, 2, T5));
  // log buttresses and a hanging war-hide break up the stone
  layer(p, (l) => {
    for (const x of [4, 15, 39, 49]) {
      l.rect(x, 52, 3, 28, T2);
      l.rect(x + 2, 52, 1, 28, T3);
      l.set(x, 52, GL);
    }
  });
  // (small enough to keep their team paint: a larger hide weathers to tar like the roofs)
  for (const x0 of [8, 42])
    layer(p, (l) => {
      for (let j = 0; j < 8; j++) for (let i = 0; i < 5; i++) if (!(j === 7 && i % 2)) l.set(x0 + i, 56 + j, j === 0 ? RL : i === 4 ? RD : R);
      l.set(x0 + 1, 58, W);
      l.set(x0 + 3, 58, W);
      l.set(x0 + 2, 60, W);
    });
  // a raised stone plinth with steps up to the gate
  rubbleIn(p, [[0, 80], [2, 78], [62, 78], [64, 80], [64, 88], [0, 88]], 29, true);
  rubble(p, 18, 80, 19, 8, 30);
  // the gate: a timber frame under a log lintel, its teeth down
  layer(p, (l) => {
    l.rect(17, 58, 3, 22, T2);
    l.set(17, 58, GL);
    l.rect(19, 58, 1, 22, T3);
    l.rect(35, 58, 3, 22, T2);
    l.rect(37, 58, 1, 22, T3);
  });
  doorway(p, 20, 63, 15, 17, false);
  layer(p, (l) => {
    for (let i = 0; i < 5; i++) {
      l.rect(21 + i * 3, 64, 2, 2, BN);
      l.set(21 + i * 3, 64, W);
      l.set(21 + i * 3, 66, B1);
    }
  });
  layer(p, (l) => {
    l.rect(14, 59, 27, 4, T1);
    l.rect(14, 59, 27, 1, GL);
    l.rect(14, 62, 27, 1, T3);
    logEnd(l, 14, 60.5, 2);
    logEnd(l, 40, 60.5, 2);
  });
  // a tusked trophy skull over the lintel, great tusks flanking the gate
  tusk(p, 22, 57, 7, -1, 2);
  tusk(p, 33, 57, 7, 1, 2);
  p.stamp(20, 47, TROPHY, BONE_KEY);
  tusk(p, 16, 82, 13, -1, 4);
  tusk(p, 39, 82, 13, 1, 4);
  // skull pikes before the walls
  for (const [x, lean] of [[2, -1], [9, 0]] as const) {
    stake(p, x, 68, 18, lean);
    smallSkull(p, x + lean + 1, 65);
  }
  torch(p, 12, 86);
  torch(p, 43, 86);
  return p;
}

function warCamp(): Pix {
  const T = 16,
    S = 48;
  const p = new Pix(S, S + T);
  yard(p, 0, 44, 48, 20, 2);
  // second tent behind, to the right
  layer(p, (l) => {
    l.line(33, 14, 41, 24, T3);
    l.line(41, 14, 35, 22, T3);
  });
  hideRoof(p, 37, 19, 11, 27, cone, { seams: 7, seed: 3 });
  // the great war tent
  layer(p, (l) => {
    pole(l, 10, 0, 18, 10);
    pole(l, 25, 0, 18, 10);
  });
  hideRoof(p, 18, 5, 18, 42, (t) => Math.min(1, cone(t) * 1.1), { seams: 9, seed: 1, curve: 2 });
  layer(p, (l) => {
    l.poly([[18, 26], [11, 46], [25, 46]], T5);
    l.poly([[18, 27], [22, 46], [25, 46]], R);
    l.line(18, 27, 22, 45, RD);
  });
  // palisade with a spiked gate
  layer(p, (l) => logs(l, 0, 48, 15, 15));
  layer(p, (l) => logs(l, 34, 48, 14, 15));
  layer(p, (l) => {
    logs(l, 14, 36, 5, 27, true, 5);
    logs(l, 30, 36, 5, 27, true, 5);
  });
  layer(p, (l) => {
    l.rect(12, 40, 25, 2, T2);
    l.rect(12, 42, 25, 1, T3);
  });
  skull(p, 24, 35);
  tusk(p, 15, 39, 7, -1, 2);
  tusk(p, 34, 39, 7, 1, 2);
  // weapon rack: crossed axes on the palisade
  layer(p, (l) => {
    l.line(37, 42, 44, 54, T3);
    l.line(44, 42, 37, 54, T3);
    l.rect(36, 41, 3, 3, B8);
    l.rect(43, 41, 3, 3, B8);
    l.set(36, 41, W);
    l.set(45, 41, W);
  });
  banner(p, 3, 26, 24);
  torch(p, 11, 63);
  torch(p, 38, 63);
  return p;
}

function timberYard(): Pix {
  const T = 10,
    S = 48;
  const p = new Pix(S, S + T);
  yard(p, 0, 38, 48, 20, 4);
  // open shed over the saw pit
  layer(p, (l) => planks(l, 2, 18, 30, 26));
  layer(p, (l) => {
    l.rect(2, 12, 2, 36, T2);
    l.rect(29, 6, 2, 42, T2);
    l.rect(30, 6, 1, 42, T3);
  });
  leanRoof(p, 0, 15, 36, 3, 7, 2);
  // a log on trestles, cut by a two-man pit saw
  layer(p, (l) => {
    l.line(6, 38, 10, 46, T3);
    l.line(10, 38, 6, 46, T3);
    l.line(22, 38, 26, 46, T3);
    l.line(26, 38, 22, 46, T3);
  });
  layer(p, (l) => {
    l.rect(4, 33, 26, 5, T1);
    l.rect(4, 33, 26, 1, GL);
    l.rect(4, 37, 26, 1, T3);
    logEnd(l, 4, 35, 3);
  });
  layer(p, (l) => {
    l.rect(16, 20, 4, 1, T3);
    l.rect(16, 45, 4, 1, T3);
    l.rect(17, 21, 2, 24, B8);
    for (let y = 22; y < 45; y += 2) l.set(19, y, W);
    l.set(17, 21, BN);
  });
  // stacked log pile
  layer(p, (l) => {
    for (const [cx, cy] of [[30, 52], [37, 52], [44, 52], [33.5, 46], [40.5, 46], [37, 40]] as const) logEnd(l, cx, cy, 3.6);
  });
  // stump with an axe bitten in
  layer(p, (l) => {
    l.rect(3, 48, 9, 8, T2);
    l.rect(3, 48, 9, 2, T1);
    l.rect(4, 49, 7, 1, GL);
    l.rect(10, 50, 2, 6, T3);
  });
  layer(p, (l) => {
    l.line(9, 49, 14, 42, T3);
    l.rect(13, 40, 4, 3, B8);
    l.set(16, 40, W);
  });
  for (const [x, y] of [[16, 52], [20, 55], [24, 50], [18, 49], [14, 56]]) p.set(x, y, GL);
  return p;
}

function bloodforge(): Pix {
  const T = 22,
    S = 48;
  const p = new Pix(S, S + T);
  yard(p, 0, 52, 48, 18, 5);
  // squat forge hut
  layer(p, (l) => planks(l, 2, 36, 28, 26));
  hideRoof(p, 15, 18, 15, 21, tent, { ribs: 5, seams: 7, seed: 9 });
  doorway(p, 7, 46, 9, 16);
  // tall stone chimney with a crown of jagged iron spikes
  for (const [x0, y0, x1, y1] of [[32, 10, 26, 1], [36.5, 9, 36.5, 0], [41, 10, 47, 2]]) spike(p, x0, y0, x1, y1, 3.5);
  rubbleIn(p, [[30, 9], [42, 9], [43, 46], [47, 64], [26, 64], [29, 46]], 6, true);
  layer(p, (l) => {
    l.rect(29, 8, 15, 3, B5);
    l.rect(29, 8, 15, 1, B8);
  });
  layer(p, (l) => l.rect(32, 9, 9, 1, K), false);
  for (const [x, y, d] of [[29, 22, -1], [42, 30, 1]] as const)
    layer(p, (l) => {
      l.line(x, y, x + d * 4, y - 3, B8);
      l.set(x + d * 4, y - 4, W);
    });
  // the forge mouth: a dark arch glowing at its floor, not a bonfire
  layer(p, (l) => {
    l.ellipse(36.5, 58, 4, 5, (x, y) => (y > 61 ? null : y > 59 ? (x === 36 || x === 37 ? FLAME[1] : FLAME[0]) : y > 57 ? FLAME[0] : HEARTH_DARK));
  });
  // fire pit ringed with stones: banked coals and a low flame
  layer(p, (l) => l.ellipse(11, 65, 9, 3.5, (x, y, nx, ny) => (ny < -0.1 && Math.abs(nx) < 0.75 ? T5 : (x + y) % 3 === 0 ? B8 : B1)));
  layer(
    p,
    (l) => {
      l.ellipse(11, 64.5, 5, 1.5, (x) => (x % 3 === 0 ? HEARTH_DARK : FLAME[0]));
      l.rect(10, 62, 2, 2, FLAME[0]);
      l.set(10, 63, FLAME[1]);
      l.set(11, 61, FLAME[0]);
    },
    false,
  );
  layer(p, (l) => {
    l.rect(22, 61, 10, 8, T2);
    l.rect(22, 61, 10, 1, T1);
    l.rect(30, 62, 2, 7, T3);
  });
  p.stamp(21, 54, ANVIL, IRON_KEY);
  // a fresh axe cooling against the stone
  layer(p, (l) => {
    l.line(40, 68, 45, 56, T3);
    l.poly([[42, 54], [48, 55], [47, 60]], B8);
    l.set(47, 55, W);
  });
  return p;
}

/** A bristle-maned boar, facing left. */
const BOAR = [
  '.........k.k.k..........',
  '........kDkDkDkk........',
  '.....k.kDDDDDDDDkkk.....',
  '....kDkDDDDDDDDDDDDkkk..',
  '....kDDDDDlllllllllDDDk.',
  '...kDDlDDDbbbbbbbbbbbDDk',
  '..kbbkbDDbbbbbbbbbbbbbDk',
  '.kbbbbbDbbbbbbbbbbbbbbDk',
  'kbbbgbDbbbbbbbbbbbbbbbDk',
  'ksbwbbbbbbbbbbbbbbbbbDDk',
  'knswbbbbbbbbbbbbbbbbDDk.',
  '.kkwkbbDDkkkkkkkkbbDDDk.',
  '....kbDDk......kbDDkDk..',
  '....kbDk.......kDDkDDk..',
  '....kDDk.......kDk.kDk..',
  '....kkkk.......kkk.kkk..',
];
const BOAR_KEY: Record<string, number> = { k: K, n: K, D: T5, b: T3, l: T2, s: T1, w: W, g: B1 };

function boarPens(): Pix {
  const T = 8,
    S = 48;
  const p = new Pix(S, S + T);
  // the mud wallow
  layer(
    p,
    (l) =>
      l.ellipse(24, 43, 23, 12, (x, y, nx, ny) => {
        const d = nx * nx + ny * ny;
        if (d > 0.8) return T4;
        if (nx > 0.1 && nx < 0.7 && ny > 0.2 && ny < 0.6) return hash2(x, y, 2) < 0.2 ? T4 : T3;
        return hash2(x >> 1, y, 4) < 0.25 ? T3 : hash2(x >> 2, y >> 1, 6) < 0.3 ? T5 : T4;
      }),
    false,
  );
  // low hide shelter at the back
  layer(p, (l) => planks(l, 2, 14, 32, 18));
  hideRoof(p, 18, 1, 19, 17, tent, { ribs: 5, seams: 6, seed: 21, curve: 2 });
  doorway(p, 9, 21, 11, 11, false);
  // feed trough, and a skull on a post
  layer(p, (l) => {
    l.rect(34, 27, 12, 5, T2);
    l.rect(35, 27, 10, 1, T5);
    l.rect(34, 31, 12, 1, T3);
    l.rect(35, 32, 2, 2, T3);
    l.rect(43, 32, 2, 2, T3);
  });
  stake(p, 41, 12, 16);
  smallSkull(p, 42, 9);
  // side posts of the pen
  layer(p, (l) => {
    for (const [x, y] of [[0, 30], [46, 34], [0, 40], [46, 42]]) {
      l.rect(x, y, 2, 8, T2);
      l.set(x, y, GL);
    }
  });
  // a great tusked boar wallowing in the mud
  p.stamp(11, 33, BOAR, BOAR_KEY);
  // front rail
  fence(p, 0, 46, 49);
  banner(p, 3, 0, 14);
  return p;
}

function hexAltar(): Pix {
  const T = 16,
    S = 48;
  const p = new Pix(S, S + T);
  // scorched ritual ground ringed with green rune-light
  layer(
    p,
    (l) =>
      l.ellipse(24, 53, 23, 10, (x, y, nx, ny) => {
        const d = Math.sqrt(nx * nx + ny * ny);
        if (d > 0.86) return (x + y) % 3 === 0 ? G1 : G3;
        return hash2(x, y, 6) < 0.1 ? T3 : T5;
      }),
    false,
  );
  // the great trilithon
  rock(p, [[11, 13], [19, 12], [20, 56], [10, 57]], 2);
  rock(p, [[29, 12], [37, 13], [38, 57], [28, 56]], 3);
  // the hex vortex between the stones
  layer(p, (l) => {
    l.ellipse(24.5, 34, 4.5, 15, G3);
    l.ellipse(24.5, 34, 3, 12, G2);
    l.ellipse(24.5, 33, 1.6, 7, G1);
    l.rect(24, 30, 1, 5, W);
  });
  rock(p, [[6, 7], [42, 4], [43, 13], [7, 15]], 4);
  // carved runes, glowing
  for (const [x, y] of [[14, 22], [15, 23], [14, 24], [14, 30], [16, 31], [15, 32], [32, 20], [33, 21], [32, 22], [33, 28], [33, 29], [32, 30], [18, 8], [19, 9], [26, 8], [27, 7], [34, 7], [35, 8]]) p.set(x, y, G1);
  // a team hide draped over the lintel
  layer(p, (l) => {
    for (let x = 8; x < 18; x++) {
      const d = 9 + ((x * 5) % 4);
      for (let j = 0; j < d; j++) l.set(x, 12 + j, j === d - 1 ? RD : x === 8 ? RL : j === 0 ? RL : R);
    }
    l.set(11, 15, W);
    l.set(14, 15, W);
    l.set(12, 17, W);
    l.set(13, 17, W);
  });
  smallSkull(p, 31, 0);
  // lesser standing stones, leaning
  rock(p, [[1, 36], [7, 33], [9, 58], [0, 59]], 5);
  rock(p, [[40, 26], [46, 29], [47, 60], [39, 59]], 6);
  for (const [x, y] of [[4, 42], [4, 44], [42, 34], [43, 35], [43, 44]]) p.set(x, y, G1);
  // offering slab with bones
  rock(p, [[16, 54], [33, 53], [34, 61], [15, 62]], 7, false);
  smallSkull(p, 22, 50);
  layer(p, (l) => {
    l.line(26, 52, 31, 51, BN);
    l.set(26, 51, W);
    l.set(31, 50, W);
  });
  return p;
}

/** The Ember Drake's own ramps (pixel/flyers.ts): dark hide, rust membranes, a banked-coal belly. */
const DRAKE = { body: [0x3a2a1c, 0x54402c, 0x6e563c, 0x8a6e4e], wing: [0x2e1c14, 0x4e2c1c, 0x6e4c2c, 0x8e6438], belly: [0xb07a34, 0xd89a44] };
/** The light catching a drake's back and brow: grey enough that weathering leaves it, so the dark beast has a lit edge. */
const DRAKE_LIT = 0xa09480;

/** A drake perched facing left, its far wing raised: about 38×34 from (x, y). */
function perchedDrake(p: Pix, x: number, y: number) {
  const [, b1, b2, b3] = DRAKE.body,
    [w0, w1, w2, w3] = DRAKE.wing;
  // the raised wing: a bat's wing, finger spars fanning from the wrist, the trailing edge scalloped
  layer(p, (l) => {
    const wrist: [number, number] = [x + 24, y];
    const tips: [number, number][] = [[x + 37, y + 3], [x + 37, y + 12], [x + 33, y + 20]];
    l.poly([[x + 17, y + 18], wrist, tips[0], [x + 33, y + 8], tips[1], [x + 32, y + 15], tips[2], [x + 27, y + 21]], w1);
    paint(l, w1, (xx, yy) => (yy - y < 7 && xx - x < 30 ? w2 : (xx * 2 + yy) % 9 === 0 ? w0 : null));
    // (pale finger spars, as on the Ember Drake itself: dark on dark, the wing was a brown blot)
    for (const [tx, ty] of tips) l.line(wrist[0], wrist[1], tx, ty, B1);
    l.line(x + 17, y + 18, wrist[0], wrist[1], DRAKE_LIT);
    l.line(x + 18, y + 18, wrist[0] + 1, wrist[1], b3);
    l.set(wrist[0], wrist[1], BN);
  });
  // the tail hanging over the platform's edge, a bone barb at its end
  layer(p, (l) => {
    for (const d of [0, 1]) {
      l.line(x + 28, y + 23 + d, x + 34, y + 26 + d, d ? b1 : b2);
      l.line(x + 34 + d, y + 26, x + 36 + d, y + 33, d ? b1 : b2);
    }
    l.poly([[x + 34, y + 33], [x + 39, y + 33], [x + 37, y + 37]], BN);
  });
  // body, crouched on the nest
  layer(p, (l) => {
    l.ellipse(x + 21, y + 22, 10, 6, (_x, _y, nx, ny) => (ny > 0.3 && nx < 0.4 ? DRAKE.belly[0] : ny < -0.75 && nx < 0.3 ? DRAKE_LIT : ny < -0.45 || (nx < -0.5 && ny < 0.2) ? b3 : nx > 0.55 ? b1 : b2));
    // the near leg, claws gripping the twigs
    l.rect(x + 14, y + 25, 4, 4, b1);
    l.set(x + 14, y + 25, b3);
    for (const cx of [13, 15, 17]) l.set(x + cx, y + 29, BN);
  });
  // the neck rising forward, the horned head
  hornCurve(p, x + 15, y + 21, x + 8, y + 16, x + 9, y + 6, 7, 0, [b2, DRAKE_LIT, b1]);
  hornCurve(p, x + 11, y + 4, x + 14, y + 1, x + 18, y - 1, 3, 0);
  layer(p, (l) => {
    l.poly([[x - 1, y + 6], [x + 4, y + 3], [x + 11, y + 2], [x + 13, y + 6], [x + 11, y + 9], [x, y + 9]], b2);
    l.rect(x + 2, y + 3, 8, 1, DRAKE_LIT);
    l.rect(x + 1, y + 4, 9, 1, b3);
    l.rect(x, y + 8, 9, 1, b1);
    l.rect(x - 1, y + 7, 7, 1, K);
    l.set(x + 7, y + 5, DRAKE.belly[1]);
    l.set(x + 8, y + 5, DRAKE.belly[0]);
    l.set(x + 1, y + 5, K);
  });
  // embers smouldering at the jaw
  p.set(x - 2, y + 7, FLAME[0]);
  p.set(x - 3, y + 6, FLAME[1]);
}

function drakeRoost(): Pix {
  const T = 20,
    S = 48;
  const p = new Pix(S, S + T);
  // a rock spur on the left, the roost's timber platform cantilevered off its flank
  crag(p, [[0, 67], [0, 48], [2, 36], [3, 24], [6, 14], [9, 9], [12, 13], [15, 22], [18, 30], [23, 38], [28, 46], [32, 55], [36, 67]], 9, 16);
  // a step darker than a crag's usual stone, so the spur sits under the drake instead of outshining it
  const darker = new Map([[BN, B1], [B1, B8], [B8, B5]]);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.has(x, y) && darker.has(p.col(x, y)) && hash2(x >> 1, y >> 1, 4) < 0.7) p.set(x, y, darker.get(p.col(x, y))!);
  // the stilt and braces carrying the platform's far end
  layer(p, (l) => {
    pole(l, 42, 33, 41, 66);
    l.line(41, 54, 30, 36, T3);
    l.line(42, 54, 31, 36, T2);
    l.line(16, 42, 25, 36, T3);
  });
  layer(p, (l) => ladder(l, 35, 36, 31));
  // the platform: lashed planks, log ends showing
  layer(p, (l) => {
    planks(l, 12, 31, 36, 5);
    logEnd(l, 46, 33.5, 2.2);
  });
  // the nest: a heap of branches and bones
  layer(p, (l) => {
    l.ellipse(29, 30, 13, 4, T3);
    for (let i = 0; i < 28; i++) {
      const xx = 17 + ((i * 13) % 25),
        yy = 27 + ((i * 7) % 6);
      l.line(xx, yy, xx + 4, yy + (i % 2 ? 1 : -1), i % 3 === 0 ? T1 : i % 3 === 1 ? T2 : T5);
    }
    l.line(15, 30, 20, 27, BN);
    l.line(38, 27, 43, 30, BN);
  });
  perchedDrake(p, 10, 2);
  // bones and a skull hung beneath the platform, gnawed bones on the ground
  layer(p, (l) => {
    l.rect(24, 36, 1, 6, B8);
    l.rect(30, 36, 1, 4, B8);
  });
  smallSkull(p, 24, 42);
  smallSkull(p, 42, 62);
  layer(p, (l) => {
    l.line(31, 40, 30, 45, BN);
    l.line(32, 40, 33, 45, BN);
    l.set(30, 40, W);
    l.line(23, 63, 29, 61, BN);
    l.set(23, 62, W);
    l.set(29, 60, W);
  });
  // a team hide hung from the platform's edge (small enough to keep its paint through weathering)
  layer(p, (l) => {
    for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) if (!(j === 6 && i % 2)) l.set(14 + i, 36 + j, j === 0 ? RL : i === 4 ? RD : R);
    l.set(16, 38, W);
    l.set(16, 39, W);
  });
  return p;
}

function dockyard(): Pix {
  const T = 12,
    S = 48;
  const p = new Pix(S, S + T);
  // pilings and pier deck
  layer(p, (l) => {
    for (const x of [3, 15, 27, 39]) l.rect(x, 52, 3, 8, T3);
  });
  layer(p, (l) => planks(l, 0, 42, 48, 12));
  // hide-roofed work shed at the back right
  layer(p, (l) => planks(l, 31, 12, 16, 18));
  hideRoof(p, 39, 1, 9, 15, dome, { seams: 5, seed: 31 });
  // crane: a leaning mast with a hook over the hull
  layer(p, (l) => {
    pole(l, 4, 42, 10, 3);
    l.line(10, 3, 22, 8, T3);
    l.line(4, 30, 10, 3, T3);
  });
  layer(p, (l) => {
    l.rect(22, 8, 1, 9, B5);
    l.rect(21, 17, 3, 2, B8);
  });
  // a war hull on the slip: planked at the bow, bare ribs aft
  layer(p, (l) => {
    l.poly([[1, 18], [44, 22], [43, 28], [37, 39], [11, 40], [5, 31]], T2);
    for (let y = 18; y < 41; y++)
      for (let x = 0; x < 48; x++) {
        if (!l.has(x, y)) continue;
        if (x > 29) l.set(x, y, (x - 30) % 4 === 0 ? T3 : (x - 30) % 4 === 1 ? T1 : y < 26 ? T5 : K);
        else l.set(x, y, (y - 18) % 3 === 0 ? T3 : (y - 18) % 3 === 1 ? T1 : T2);
      }
    // gunwale
    l.line(1, 18, 44, 22, GL);
    l.line(1, 19, 44, 23, T3);
    // team hide stripe along the hull
    for (let x = 6; x < 30; x++) {
      const y = Math.round(27 + (x - 6) * 0.08);
      l.set(x, y, R);
      l.set(x, y + 1, RD);
    }
  });
  // tusk ram at the bow
  hornCurve(p, 7, 36, 2, 37, -1, 32, 4);
  smallSkull(p, 3, 14);
  barrel(p, 38, 46, 7, 8);
  barrel(p, 31, 48, 6, 7);
  return p;
}

function oilDerrick(): Pix {
  const T = 24,
    S = 48;
  const p = new Pix(S, S + T);
  // pilings into the water
  layer(p, (l) => {
    for (const x of [3, 14, 31, 42]) l.rect(x, 62, 3, 9, T3);
  });
  // log raft deck
  layer(p, (l) => {
    planks(l, 1, 50, 46, 10);
    for (let x = 4; x < 46; x += 7) logEnd(l, x, 62, 3.2);
  });
  // small pump hut
  layer(p, (l) => planks(l, 2, 40, 13, 12));
  hideRoof(p, 8, 31, 8, 11, dome, { seams: 5, seed: 4 });
  // the derrick: a lashed timber lattice
  layer(p, (l) => {
    pole(l, 9, 56, 20, 4);
    pole(l, 37, 56, 27, 4);
    for (let k = 0; k < 4; k++) {
      const ya = 52 - k * 12,
        yb = ya - 12;
      const xa = 9 + ((56 - ya) * 11) / 52,
        xb = 9 + ((56 - yb) * 11) / 52;
      const xa2 = 38 - ((56 - ya) * 10) / 52,
        xb2 = 38 - ((56 - yb) * 10) / 52;
      l.line(xa, ya, xb2, yb, T3);
      l.line(xa2, ya, xb, yb, T3);
      l.line(xb, yb, xb2, yb, T2);
    }
    l.rect(17, 2, 14, 3, T2);
    l.rect(17, 4, 14, 1, T3);
  });
  layer(p, (l) => {
    l.ellipse(24, 3, 3, 3, B5);
    l.set(24, 3, B1);
    l.rect(24, 6, 1, 40, B5);
    l.rect(22, 44, 5, 10, B8);
    l.rect(22, 44, 5, 1, B1);
  });
  // oil tank and spill
  barrel(p, 34, 34, 12, 18, true);
  layer(p, (l) => {
    l.rect(36, 34, 2, 6, K);
    l.rect(41, 34, 1, 9, K);
  }, false);
  tarPool(p, 24, 55, 6, 2, 3);
  barrel(p, 5, 52, 6, 8, true);
  banner(p, 30, 0, 4);
  return p;
}

function lookout(): Pix {
  const T = 24,
    S = 32;
  const p = new Pix(S, S + T);
  // splayed stilts, the back pair thinner
  layer(p, (l) => {
    l.line(12, 52, 13, 20, T3);
    l.line(20, 52, 19, 20, T3);
  });
  layer(p, (l) => {
    pole(l, 4, 55, 9, 20);
    pole(l, 26, 55, 22, 20);
    // cross braces, one snapped
    l.line(6, 48, 24, 34, T3);
    l.line(25, 48, 7, 34, T3);
    l.line(8, 30, 15, 26, T3);
    l.line(23, 30, 17, 24, T2);
  });
  layer(p, (l) => ladder(l, 14, 21, 34));
  // platform and railing
  layer(p, (l) => {
    planks(l, 2, 16, 28, 6);
    for (const x of [3, 10, 21, 28]) l.rect(x, 10, 1, 6, T3);
    l.rect(3, 11, 26, 1, T2);
  });
  // a lopsided hide canopy on two crooked poles
  layer(p, (l) => {
    l.rect(5, 6, 1, 10, T3);
    l.rect(26, 4, 1, 12, T3);
  });
  layer(p, (l) => {
    l.poly([[2, 11], [30, 8], [19, 0], [15, 1]], R);
    hideDetail(l, 14, 0, 12, { seams: 5, seed: 71, curve: 1 });
  });
  layer(p, (l) => {
    for (let x = 3; x < 30; x += 3) l.set(x, 12 - Math.round((x - 2) * 0.1), RD);
  }, false);
  // a fire-basket on the railing
  flame(p, 28, 14, 4);
  lean(p, 50, 0.06);
  return p;
}

function spearTower(): Pix {
  const T = 24,
    S = 32;
  const p = new Pix(S, S + T);
  boulders(p, 1, 48, 30, 8, 2);
  // stout log body
  layer(p, (l) => logs(l, 6, 22, 20, 30, false));
  doorway(p, 12, 40, 8, 11, false);
  // struts under the fighting platform
  layer(p, (l) => {
    l.line(7, 34, 2, 26, T3);
    l.line(25, 34, 30, 26, T3);
  });
  // bristling spears behind the parapet
  for (const [x0, y0, x1, y1] of [[5, 20, 0, 4], [9, 18, 6, 2], [23, 18, 26, 2], [27, 20, 31, 5]])
    layer(p, (l) => {
      l.line(x0, y0, x1, y1, T3);
      l.line(x1, y1, x1 + Math.sign(x1 - x0), y1 - 2, W);
      l.set(x1, y1 - 1, B8);
    });
  hideRoof(p, 16, 0, 11, 16, cone, { seams: 5, seed: 41 });
  layer(p, (l) => planks(l, 1, 14, 30, 11));
  // a row of bone spikes on the parapet
  layer(p, (l) => {
    for (let x = 3; x < 30; x += 5) {
      l.set(x, 13, W);
      l.set(x, 12, W);
    }
  });
  smallSkull(p, 16, 26);
  layer(p, (l) => l.rect(15, 32, 2, 5, K));
  return p;
}

/**
 * Storm Totem: the Spear Tower grown heavy. A fieldstone footing, a log keep two logs wider, a
 * fighting platform behind a sharpened parapet hung with team shields, and on top the storm engine:
 * a bound lodestone in a cage of tusks, a forked copper rod where the lightning gathers.
 */
function stormTotem(): Pix {
  const T = 24,
    S = 32;
  const p = new Pix(S, S + T);
  // fieldstone footing with a low door
  rubbleIn(p, [[0, 55], [1, 46], [4, 42], [28, 42], [31, 46], [31, 55]], 43);
  // the log keep, its right-hand logs in shade
  layer(p, (l) => {
    logs(l, 4, 23, 24, 22, false);
    paint(l, T1, (x) => (x >= 22 ? T2 : null));
    paint(l, GL, (x) => (x >= 22 ? T1 : null));
    paint(l, T2, (x) => (x >= 25 ? T3 : null));
    // rawhide bands binding the logs
    for (const y of [30, 38]) for (let x = 4; x < 28; x++) l.set(x, y, x % 4 === 1 ? T4 : T5);
  });
  doorway(p, 12, 46, 8, 10, false);
  smallSkull(p, 16, 32);
  // corbels under the platform
  layer(p, (l) => {
    for (const [x0, x1] of [[5, 1], [26, 30]] as const) {
      l.line(x0, 30, x1, 23, T2);
      l.line(x0 + 1, 30, x1 + 1, 23, T3);
    }
  });
  // the storm engine: a forked copper rod over a lodestone bound in copper, caged in tusks
  layer(p, (l) => {
    l.rect(15, 2, 2, 4, COPPER[0]);
    l.set(15, 2, COPPER[1]);
    l.set(14, 1, COPPER[0]);
    l.set(13, 0, COPPER[1]);
    l.set(17, 1, COPPER[0]);
    l.set(18, 0, COPPER[1]);
  });
  layer(p, (l) => {
    l.ellipse(16, 10, 6, 5, (_x, _y, nx, ny) => (nx + ny < -0.7 ? B1 : nx + ny < 0.3 ? B8 : B5));
    // rawhide lashings round the stone, and the rod's copper foot
    for (const y of [8, 12]) for (let x = 10; x < 23; x++) if (l.has(x, y)) l.set(x, y, x % 3 === 0 ? T4 : T5);
    l.rect(15, 5, 2, 1, COPPER[0]);
  });
  tusk(p, 9, 18, 14, -1, 4);
  tusk(p, 23, 18, 14, 1, 4);
  // the fighting platform
  layer(p, (l) => planks(l, 0, 18, 32, 6));
  // a parapet of sharpened logs, crenels between
  layer(p, (l) => {
    for (const x of [0, 9, 18, 27]) logs(l, x, 12, 5, 8, true, 5);
  });
  // team shields hung on the platform's face: round hide, a bone boss
  layer(p, (l) => {
    for (const cx of [6, 16, 26]) {
      l.ellipse(cx + 0.5, 21.5, 2.6, 2.6, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.5 ? (nx + ny < -0.2 ? RL : RX) : R));
      l.set(cx, 21, BN);
    }
  });
  return p;
}


/** A round iron bomb, its fuse up and to the right, a spark on it when `lit`. */
function bomb(p: Pix, cx: number, cy: number, lit = false) {
  layer(p, (l) => {
    l.ellipse(cx, cy, 2.6, 2.6, (_x, _y, nx, ny) => (nx + ny < -0.8 ? B8 : B5));
    l.set(cx - 1, cy - 1, B1);
    l.rect(cx, cy - 3, 2, 1, B8);
  });
  p.set(cx + 1, cy - 4, T3);
  p.set(cx + 2, cy - 5, lit ? FLAME[1] : T3);
  if (lit) p.set(cx + 3, cy - 6, FLAME[0]);
}

/**
 * Alchemist Den: a crude blasting-powder works. An open log lean-to over a stone hearth where an iron
 * vat bubbles, its flue smoking; a log gantry hoisting a powder keg; kegs marked with a skull stacked
 * in the yard and a heap of round bombs, one fuse lit. (PARODY.md: the roof is always a little on fire.)
 */
function alchemistDen(): Pix {
  const T = 14,
    S = 48;
  const p = new Pix(S, S + T);
  yard(p, 0, 42, 48, 20, 8);
  // the gantry: two raking poles and a crossbeam, behind everything
  layer(p, (l) => {
    pole(l, 33, 56, 38, 6);
    pole(l, 46, 56, 41, 6);
    l.rect(34, 6, 12, 2, T2);
    l.rect(34, 7, 12, 1, T3);
    l.set(34, 6, GL);
  });
  // a team hide flag lashed to the gantry's head
  layer(p, (l) => {
    l.rect(39, 0, 1, 6, T3);
    for (let j = 0; j < 5; j++) for (let i = 1; i <= 5 - (j >> 1); i++) l.set(39 + i, 1 + j, j === 0 ? RL : i === 5 - (j >> 1) ? RD : R);
  });
  // a keg hanging from it on a rope
  layer(p, (l) => l.rect(41, 8, 1, 10, T3), false);
  barrel(p, 38, 18, 7, 8);
  // the stone flue at the back of the shed
  rubbleIn(p, [[17, 1], [25, 1], [26, 22], [16, 22]], 52, true);
  layer(p, (l) => {
    l.rect(16, 0, 11, 2, B5);
    l.rect(16, 0, 11, 1, B8);
  });
  // the lean-to: a dark plank back wall, log posts, a hide roof sloping off to the right
  layer(p, (l) => {
    planks(l, 2, 20, 28, 28);
    paint(l, T1, () => T3);
    paint(l, GL, () => T2);
    paint(l, T2, () => T5);
  });
  layer(p, (l) => {
    for (const x of [1, 27]) {
      l.rect(x, 16, 3, 33, T2);
      l.rect(x + 2, 16, 1, 33, T3);
      l.set(x, 16, GL);
    }
  });
  leanRoof(p, -1, 12, 33, 22, 6, 5);
  // the roof catching from the flue, as it always is
  roofFire(p, 26, 22);
  // the hearth: a stone ring with a small fire in its mouth
  rubbleIn(p, [[5, 41], [25, 41], [26, 50], [4, 50]], 53, false);
  layer(p, (l) => l.rect(11, 45, 8, 5, K));
  layer(
    p,
    (l) => {
      l.rect(12, 47, 6, 3, FLAME[0]);
      l.rect(13, 46, 4, 1, FLAME[0]);
      l.rect(14, 47, 2, 2, FLAME[1]);
      l.set(12, 49, HEARTH_DARK);
      l.set(17, 49, HEARTH_DARK);
    },
    false,
  );
  // the iron vat on the hearth, bubbling over
  layer(p, (l) => {
    l.ellipse(15, 37, 10, 6, (_x, _y, nx, ny) => (ny < -0.5 ? null : nx < -0.55 ? B8 : nx > 0.6 ? K : B5));
    l.rect(5, 33, 21, 2, B8);
    l.rect(5, 33, 21, 1, B1);
    l.set(25, 34, B5);
  });
  layer(p, (l) => {
    l.ellipse(15, 32, 9, 1.6, (x) => ((x * 5) % 7 < 2 ? T5 : G3));
    l.rect(10, 31, 3, 1, G2);
    l.set(17, 31, G2);
    l.set(17, 30, G1);
    l.set(12, 29, G2);
    // a drip down the side
    l.rect(7, 35, 1, 3, G3);
  }, false);
  // powder kegs in the yard, the near one marked with a skull
  barrel(p, 30, 40, 8, 11);
  barrel(p, 38, 41, 8, 11);
  barrel(p, 34, 31, 8, 10);
  // each keg branded with a cross: blasting powder
  for (const [x, y] of [[33, 44], [41, 45], [37, 34]] as const) {
    p.set(x, y, K);
    p.set(x + 2, y, K);
    p.set(x + 1, y + 1, K);
    p.set(x, y + 2, K);
    p.set(x + 2, y + 2, K);
  }
  // a heap of round bombs, one fuse lit, and a coil of fuse
  bomb(p, 26, 57);
  bomb(p, 32, 57);
  bomb(p, 38, 57);
  bomb(p, 29, 53, true);
  bomb(p, 35, 53);
  layer(p, (l) => {
    l.ellipse(8, 56, 4, 2, T3);
    l.ellipse(8, 56, 2, 1, T5);
    l.set(6, 55, T1);
    l.set(9, 55, T1);
  });
  return p;
}

function altarOfBlood(): Pix {
  const T = 18,
    S = 48;
  const p = new Pix(S, S + T);
  // stepped altar of heaped dark stone
  rubble(p, 1, 56, 46, 10, 31, true);
  rubble(p, 6, 48, 36, 9, 32, true);
  // the totem post and its giant horned skull
  layer(p, (l) => {
    l.rect(22, 6, 4, 36, T2);
    l.rect(25, 6, 1, 36, T3);
    l.rect(14, 12, 20, 2, T3);
  });
  bigSkull(p, 24, 14, 18, GL);
  // team war paint on the skull
  layer(
    p,
    (l) => {
      l.rect(23, 20, 2, 7, R);
      l.set(23, 20, RL);
      l.rect(17, 24, 3, 1, R);
      l.rect(28, 24, 3, 1, R);
    },
    false,
  );
  // sacrificial slab, running with blood
  rock(p, [[11, 40], [37, 40], [38, 48], [10, 48]], 33, false);
  layer(
    p,
    (l) => {
      l.rect(14, 40, 20, 2, R);
      l.rect(15, 40, 8, 1, RL);
      for (const [x, len] of [[16, 9], [21, 5], [29, 14], [33, 7]]) {
        l.rect(x, 42, 1, len, RD);
        l.set(x, 42 + len, R);
      }
      l.rect(25, 62, 10, 2, RD);
      l.rect(27, 62, 5, 1, R);
    },
    false,
  );
  // hides strung from the left horn
  layer(p, (l) => {
    for (let j = 0; j < 12; j++) for (let i = 0; i < 4; i++) if (!(j === 11 && i % 2)) l.set(4 + i, 10 + j, j === 0 ? RL : i === 3 ? RD : R);
    l.set(5, 13, W);
    l.set(6, 15, W);
  });
  // brazier on the left, a skull pike on the right
  layer(p, (l) => {
    l.rect(4, 38, 2, 12, B5);
    l.poly([[0, 32], [10, 32], [8, 38], [2, 38]], B5);
    l.rect(0, 32, 10, 1, B8);
  });
  flame(p, 5, 32, 8);
  stake(p, 42, 26, 24);
  smallSkull(p, 43, 23);
  layer(p, (l) => {
    l.line(36, 60, 42, 58, BN);
    l.set(42, 57, W);
    l.set(36, 61, W);
  });
  return p;
}

function tarPits(): Pix {
  const T = 12,
    S = 48;
  const p = new Pix(S, S + T);
  yard(p, 0, 38, 48, 22, 11);
  // boiling shed, back left
  layer(p, (l) => planks(l, 1, 16, 17, 22));
  hideRoof(p, 9, 4, 10, 16, dome, { seams: 5, seed: 61 });
  doorway(p, 5, 26, 8, 12);
  // great tar vat
  barrel(p, 20, 4, 25, 40, true);
  layer(
    p,
    (l) => {
      for (const y of [14, 24, 34]) l.rect(20, y, 25, 1, B5);
      // tar slopping down the staves
      for (const [x, len] of [[23, 7], [30, 12], [38, 5], [42, 16]]) {
        l.rect(x, 5, 2, len, K);
        l.set(x, 5 + len, K);
      }
    },
    false,
  );
  layer(p, (l) => ladder(l, 16, 8, 36));
  // the pit
  layer(p, (l) => {
    for (let x = 2; x < 32; x += 4) l.rect(x, 39 + ((x * 3) % 2), 2, 6, T2);
  });
  tarPool(p, 16, 50, 15, 7, 12);
  // trough from vat to pit
  layer(p, (l) => {
    l.line(21, 40, 17, 46, T2);
    l.line(22, 40, 18, 46, T3);
  });
  barrel(p, 34, 46, 8, 11, true);
  barrel(p, 41, 49, 7, 10, true);
  banner(p, 42, 0, 6, true);
  return p;
}

function ironworks(): Pix {
  const T = 22,
    S = 48;
  const p = new Pix(S, S + T);
  yard(p, 0, 52, 48, 18, 13);
  // bellows of stitched hide on the left
  layer(p, (l) => {
    l.poly([[0, 52], [9, 55], [9, 61], [0, 64]], T3);
    l.rect(0, 57, 9, 1, T5);
    l.rect(0, 52, 2, 12, T2);
  });
  // the beehive bloomery furnace
  rubbleIn(p, [[2, 69], [4, 44], [9, 24], [15, 12], [27, 12], [33, 24], [38, 44], [40, 69]], 41, true);
  layer(p, (l) => {
    l.rect(7, 32, 28, 2, B5);
    l.rect(5, 48, 32, 2, B5);
    for (let x = 9; x < 34; x += 5) l.set(x, 32, B1);
    l.rect(14, 10, 14, 3, B5);
    l.rect(14, 10, 14, 1, B8);
  });
  layer(p, (l) => l.rect(16, 11, 10, 1, K), false);
  // iron spikes from the crown
  for (const [x, y, dx] of [[13, 13, -3], [29, 13, 3], [8, 30, -4], [35, 30, 4]] as const)
    layer(p, (l) => {
      l.line(x, y, x + dx, y - 3, B8);
      l.set(x + dx, y - 4, W);
    });
  // glowing mouth with molten iron running out
  layer(p, (l) => {
    l.ellipse(21, 62, 7, 9, (x, y, nx, ny) => (y > 65 ? null : ny < -0.6 ? GL : Math.abs(nx) < 0.45 && ny > -0.4 ? W : GL));
  });
  layer(p, (l) => {
    l.rect(27, 64, 9, 2, GL);
    l.rect(27, 66, 9, 1, T2);
  });
  flame(p, 21, 11, 8);
  // an anchor for the fleet, and stacked iron bars
  layer(p, (l) => {
    l.rect(42, 34, 2, 26, B8);
    l.rect(39, 37, 8, 2, B8);
    l.ellipse(43, 32, 2.5, 2.5, B8);
    l.set(43, 32, 0);
    l.poly([[36, 56], [43, 62], [50, 56], [47, 55], [43, 59], [39, 55]], B8);
    l.set(36, 55, W);
    l.set(47, 54, W);
  });
  layer(p, (l) => {
    for (const [x, y] of [[2, 64], [8, 64], [5, 61]]) {
      l.rect(x, y, 6, 3, B8);
      l.rect(x, y, 6, 1, BN);
    }
  });
  banner(p, 33, 0, 14, false);
  return p;
}

export const HORN_HERO: Partial<Record<BuildingKey, Hero>> = {
  hall: { top: 20, draw: greatHall, emitters: [{ x: 31, y: -4, kind: 'smoke' }] },
  keep: { top: 24, draw: stronghold, emitters: [{ x: 35, y: -17, kind: 'smoke' }] },
  castle: { top: 24, draw: citadel, emitters: [{ x: 27, y: -22, kind: 'smoke' }, { x: 55, y: -22, kind: 'smoke' }] },
  barracks: { top: 16, draw: warCamp },
  mill: { top: 10, draw: timberYard },
  smith: { top: 22, draw: bloodforge, emitters: [{ x: 37, y: -14, kind: 'smoke' }] },
  stables: { top: 8, draw: boarPens },
  arcane: { top: 16, draw: hexAltar, emitters: [{ x: 24, y: 18, kind: 'magic' }] },
  aviary: { top: 20, draw: drakeRoost },
  shipyard: { top: 12, draw: dockyard, emitters: [{ x: 39, y: -10, kind: 'smoke' }] },
  oilrig: { top: 24, draw: oilDerrick, emitters: [{ x: 24, y: 20, kind: 'steam' }] },
  tower: { top: 24, draw: lookout },
  guardtower: { top: 24, draw: spearTower },
  cannontower: { top: 24, draw: stormTotem, emitters: [{ x: 16, y: -23, kind: 'magic' }] },
  workshop: { top: 14, draw: alchemistDen, emitters: [{ x: 15, y: 15, kind: 'steam' }, { x: 21, y: -14, kind: 'smoke' }] },
  chapel: { top: 18, draw: altarOfBlood, emitters: [{ x: 5, y: 12, kind: 'fire' }, { x: 24, y: 2, kind: 'magic' }] },
  refinery: { top: 12, draw: tarPits, emitters: [{ x: 32, y: -8, kind: 'smoke' }, { x: 16, y: 38, kind: 'steam' }] },
  foundry: { top: 22, draw: ironworks, emitters: [{ x: 21, y: -12, kind: 'fire' }, { x: 21, y: 38, kind: 'fire' }] },
};
