/**
 * Bespoke Horn (Tuskborn) building sprites, drawn as flat MiniWorld-style
 * pixel art: tan hide-and-log walls, bulging red hide roofs, white tusks and bones,
 * 1px ink outlines. Every mass is drawn on its own layer and outlined, then stacked
 * back to front. Reds are the team colour and appear only on hides, banners and paint.
 */
import { FLAME, goldSlot } from './gags';
import { rockHeap } from './neutral';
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
  // a lit upper-left face and a shaded right flank: tarred, a roof without them was a brown blot
  for (let yy = y; yy < y + h; yy++) {
    const [a, b] = span(yy);
    if (a < 0) continue;
    const mid = (a + b) / 2,
      half = Math.max(1, (b - a) / 2);
    for (let x = a; x <= b; x++) {
      if (l.col(x, yy) !== R) continue;
      const nx = (x - mid) / half;
      if (nx < -0.1 - (0.25 * (yy - y)) / h + (hash2(x, yy >> 1, seed + 9) - 0.5) * 0.2) l.set(x, yy, RL);
      else if (nx > 0.5) l.set(x, yy, RX);
    }
  }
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
      for (let i = Math.round(cx - half + wob); i < Math.round(cx + half + wob); i++) l.set(i, by - j, FLAME[0]);
    }
    // (fire colours that survive baking: the old lamp-gold weathered to a grey-yellow tongue)
    for (let j = 0; j < h * 0.55; j++) {
      const half = Math.max(0.5, h / 6 - j * 0.15);
      for (let i = Math.round(cx - half); i < Math.round(cx + half); i++) l.set(i, by - j, j < h * 0.25 ? W : FLAME[1]);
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

/**
 * Pale rawhide, lit → deep: under weather.ts's timber saturation band and nowhere near red, so it
 * stays pale and never turns team colour. (Team-red hides weather to tar: brown on brown.)
 */
const HIDE = [0xdccbaa, 0xbcab8c, 0x908270, 0x655a4c] as const;
/** A tent's hide between lit and shade (rawhide in the open, darker than a drum head). */
const TENT_MID = 0xa49680;
/** Dried blood: dark enough (red ≤ 90) that the team swap leaves it blood. */
const BLOOD = [0x5a1a16, 0x3e100e] as const;
/** Storm-light: pale violet-white and violet, clear of the team hues and the timber band; lighting.ts glows the violet. */
const STORM = [0xd8c8ff, 0xa070f0, 0x6a48a8] as const;

/** Turn the right-hand side of a timber layer (x ≥ xs) one step into shade: the light comes from the upper left. */
function shadeFrom(l: Pix, xs: number) {
  const m = new Map([[GL, T1], [T1, T2], [T2, T3], [T3, T5]]);
  for (let y = 0; y < l.h; y++)
    for (let x = xs; x < l.w; x++) {
      const c = l.has(x, y) ? m.get(l.col(x, y)) : undefined;
      if (c !== undefined) l.set(x, y, c);
    }
}

/** A war drum on a low stand: a dark staved shell, a pale laced rawhide head, a team hoop, two bone-knobbed beaters. */
function warDrum(p: Pix, cx: number, by: number, w = 16, h = 13) {
  const x0 = Math.round(cx - w / 2),
    top = by - h;
  layer(p, (l) => {
    for (let y = top + 2; y < by; y++) {
      const ins = y === by - 1 ? 1 : 0;
      for (let i = ins; i < w - ins; i++) l.set(x0 + i, y, i < 2 ? T2 : i > w - 4 ? T5 : i % 4 === 1 ? T5 : T3);
    }
    // cords lacing the head down to the foot hoop
    for (let i = 1; i + 2 < w; i += 4) {
      l.line(x0 + i, top + 4, x0 + i + 2, by - 4, HIDE[2]);
      l.line(x0 + i + 2, by - 4, x0 + i + 4, top + 4, HIDE[3]);
    }
    // the team hoop round the foot
    for (let i = 1; i < w - 1; i++) {
      l.set(x0 + i, by - 3, i < 3 ? RL : i > w - 4 ? RD : R);
      l.set(x0 + i, by - 2, i > w - 4 ? RX : RD);
    }
    // the head: a taut hide ellipse seen from above, lit on its left
    l.ellipse(cx, top + 2.5, w / 2, 3, (x, _y, nx, ny) => (nx * nx + ny * ny > 0.62 ? (ny > 0 ? T5 : T3) : nx + ny < -0.3 ? HIDE[0] : nx > 0.45 ? HIDE[2] : HIDE[1]));
  });
  layer(p, (l) => {
    l.line(cx - 2, top + 1, cx - 7, top - 4, T2);
    l.line(cx + 1, top + 1, cx + 5, top - 4, T3);
    l.rect(cx - 9, top - 6, 2, 2, BN);
    l.set(cx - 9, top - 6, W);
    l.rect(cx + 5, top - 6, 2, 2, B1);
  });
}

/** Two tusks rising from either side of a door and crossing over it: a gate arch, `h` px tall. */
function tuskArch(p: Pix, x0: number, x1: number, by: number, h: number, thick = 4) {
  const mid = (x0 + x1) / 2;
  hornCurve(p, x0, by, x0 - 4, by - h * 0.75, mid + 2, by - h, thick, 2);
  hornCurve(p, x1, by, x1 + 4, by - h * 0.75, mid - 2, by - h, thick, 2);
  // rawhide binding where the tips cross
  layer(p, (l) => {
    l.rect(Math.round(mid) - 2, by - h, 4, 2, T5);
    l.set(Math.round(mid) - 1, by - h, T4);
  });
}

/** Smoke-darkened war hides, lit → deep: grey-browns under weather.ts's timber band (pale rawhide was the brightest thing in a base). */
const WARHIDE = [0x9c8e78, 0x75685a, 0x544a40, 0x3e352d] as const;

/** A war tent of smoked hides: lit on its upper left, a shaded right flank, stitched panels, a team hem. */
function rawTent(p: Pix, cx: number, y: number, hw: number, h: number, seed = 1) {
  layer(p, (l) => {
    hideShape(l, cx, y, hw, h, tent);
    for (let yy = y; yy < y + h; yy++) {
      const [a, b] = spanOf(l, yy);
      if (a < 0) continue;
      const mid = (a + b) / 2,
        half = Math.max(1, (b - a) / 2),
        t = (yy - y) / h;
      for (let x = a; x <= b; x++) {
        const nx = (x - mid) / half;
        let c: number = nx < -0.2 - 0.25 * t ? WARHIDE[0] : nx > 0.45 ? WARHIDE[2] : WARHIDE[1];
        // stitched skins: a few patches a shade off
        if (hash2(x >> 2, yy >> 2, seed) < 0.16) c = c === WARHIDE[0] ? WARHIDE[1] : c === WARHIDE[1] ? WARHIDE[0] : WARHIDE[3];
        l.set(x, yy, c);
      }
    }
    // the poles under the hide, fanning from the crown
    for (const f of [-0.55, 0, 0.55]) l.line(cx, y + 2, cx + f * hw, y + h - 2, f > 0.3 ? WARHIDE[3] : WARHIDE[2]);
    // the team hem
    for (let x = 0; x < l.w; x++) if (l.has(x, y + h - 1)) l.set(x, y + h - 1, x > cx + hw * 0.5 ? RD : R);
  });
}

/** Two bone tusks crossed through a tent's peak at (cx, y) in place of its poles, their points curling out. */
function peakTusks(p: Pix, cx: number, y: number, len: number) {
  hornCurve(p, cx + 3, y + 4, cx - len * 0.2, y - len * 0.4, cx - len * 0.55, y - len * 0.75, 3, 1);
  hornCurve(p, cx - 3, y + 4, cx + len * 0.2, y - len * 0.4, cx + len * 0.55, y - len * 0.75, 3, 1);
  layer(p, (l) => l.rect(cx - 1, y, 3, 2, T5));
}

/** An open tent door: a dark wedge with its flap tied back to the right. */
function tentDoor(p: Pix, cx: number, y: number, by: number) {
  const hw = (by - y) * 0.35;
  layer(p, (l) => {
    l.poly([[cx, y], [cx - hw, by], [cx + hw, by]], HEARTH_DARK);
    l.poly([[cx, y + 1], [cx + hw, by], [cx + hw + 2, by]], WARHIDE[0]);
    l.line(cx + 1, y + 2, cx + hw + 1, by - 1, WARHIDE[2]);
  });
}

/** A skull standard: a tall pole crowned with a horned skull, a team rag knotted under it. Foot at (x, by). */
function skullStandard(p: Pix, x: number, by: number, h: number) {
  layer(p, (l) => {
    l.rect(x, by - h, 2, h, T2);
    l.rect(x + 1, by - h, 1, h, T3);
    l.rect(x - 3, by - h + 9, 8, 1, T3);
  });
  layer(p, (l) => {
    for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) if (!(j === 7 && i % 2)) l.set(x + 2 + i, by - h + 10 + j, j === 0 ? RL : i === 3 ? RD : R);
  });
  for (const dx of [-3, 4]) {
    p.set(x + dx, by - h + 10, BN);
    p.set(x + dx, by - h + 11, B1);
  }
  skull(p, x + 1, by - h - 4, true);
}

/**
 * A fire pit: a ring of separate fieldstones round glowing coals, a tall flame rising out of it. (A smooth grey
 * ellipse under a small tongue read as a yellow triangle.) Fire colours that survive baking.
 */
function firePit(p: Pix, cx: number, cy: number) {
  // the coals, then the stones of the far half of the ring behind the flame
  layer(p, (l) => l.ellipse(cx, cy, 6, 2.6, (x, y) => (hash2(x, y, 31) < 0.35 ? FLAME[0] : HEARTH_DARK)), false);
  const stones = (front: boolean) =>
    layer(p, (l) => {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + 0.2,
          sx = cx + Math.cos(a) * 6.5,
          sy = cy + Math.sin(a) * 3;
        if (Math.sin(a) > 0.05 !== front) continue;
        l.ellipse(sx, sy, 1.8, 1.4, (_x, _y, nx, ny) => (nx + ny < -0.4 ? BN : nx + ny > 0.5 ? B8 : B1));
      }
    });
  stones(false);
  flame(p, cx, cy, 10);
  stones(true);
}

/** A weapon rack: spears leaning on a rail between two posts, two round team shields hung on it. About 20×21, its foot at by. */
function weaponRack(p: Pix, x: number, by: number) {
  // the spears, each with its own shadow (outlined, thin shafts side by side close into a black grille)
  layer(p, (l) => {
    for (let i = 0; i < 3; i++) {
      const x0 = x + 2 + i * 6,
        x1 = x + 6 + i * 6;
      l.line(x0, by, x1, by - 16, HIDE[1]);
      l.line(x0 + 1, by, x1 + 1, by - 16, K);
    }
  }, false);
  layer(p, (l) => {
    for (let i = 0; i < 3; i++) {
      const tx = x + 6 + i * 6;
      l.rect(tx, by - 20, 2, 4, BN);
      l.set(tx, by - 20, W);
      l.set(tx, by - 21, W);
      l.set(tx + 1, by - 17, B8);
    }
  });
  layer(p, (l) => {
    for (const px of [x, x + 18]) {
      l.rect(px, by - 9, 2, 9, T2);
      l.set(px + 1, by - 9, T3);
    }
    l.rect(x - 1, by - 10, 22, 2, T1);
    l.rect(x - 1, by - 9, 22, 1, T3);
  });
  // round hide shields: an iron rim lit on its upper left, the team field, a bright iron boss (bare team discs read as eggs)
  layer(p, (l) => {
    for (const cx of [x + 5, x + 14]) {
      l.ellipse(cx + 0.5, by - 6.5, 3.8, 3.8, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.6 ? (nx + ny < -0.3 ? B1 : B5) : nx + ny < -0.4 ? RL : nx + ny > 0.5 ? RD : R));
      l.rect(cx, by - 7, 2, 2, B1);
      l.set(cx, by - 7, W);
      l.set(cx + 1, by - 6, B5);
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
function rock(p: Pix, pts: [number, number][], seed = 1, facets = true, dark = false) {
  const [L, F, D] = dark ? [B1, B8, B5] : [BN, B1, B8];
  layer(p, (l) => {
    l.poly(pts, F);
    if (facets)
      paint(l, F, (x, y) => {
        const v = hash2(Math.floor((x + y * 0.6) / 5), Math.floor((y - x * 0.3) / 6), seed);
        return v < 0.3 ? D : v > 0.82 ? L : null;
      });
    edges(l, F, L, D);
    edges(l, L, null, D);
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

/** Shade a stone mass between x0 and x1 as a drum: the left edge catches the light, the right third falls away. */
function roundShade(p: Pix, x0: number, x1: number, y0: number, y1: number) {
  const dk = new Map([[W, BN], [BN, B1], [B1, B8], [B8, B5], [B5, K]]),
    lt = new Map([[B1, BN], [B8, B1], [B5, B8]]);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      if (!p.has(x, y)) continue;
      const u = (x - x0) / (x1 - x0),
        c = p.col(x, y);
      if (c === K) continue;
      if (u > 0.62) {
        const d = dk.get(c);
        if (d !== undefined) p.set(x, y, u > 0.84 && d !== K ? dk.get(d) ?? d : d);
      } else if (u < 0.2) {
        const d = lt.get(c);
        if (d !== undefined) p.set(x, y, d);
      }
    }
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

/** Smoked hide (untinted skins sewn into a tarred roof): grey-browns under weather.ts's timber band, lit → deep. */
const SMOKED = [0xa69680, 0x8c7e68, 0x6c604f, 0x463e34] as const;

/** The left and right x of a layer's pixels on row y (-1, -1 when empty). */
function spanOf(l: Pix, y: number): [number, number] {
  let a = -1,
    b = -1;
  for (let x = 0; x < l.w; x++)
    if (l.has(x, y)) {
      if (a < 0) a = x;
      b = x;
    }
  return [a, b];
}

/** Tarred hide, lit → deep: dark enough (value under 0.42) that weathering leaves it, and never team paint. */
const TARRED = [0x6b5644, 0x4e3e30, 0x3a2e24, 0x2a2019] as const;

/**
 * Pre-tar a team hide layer. Weathering tars a big team roof itself, but keeps team paint along every edge
 * above a non-team pixel: lashings and patches sewn over it would each draw a team stripe.
 */
function tarred(l: Pix) {
  const m = new Map([[RL, TARRED[0]], [R, TARRED[1]], [RD, TARRED[2]], [RX, TARRED[3]]]);
  for (let i = 0; i < l.px.length; i++) {
    const c = l.px[i] ? m.get(l.px[i] & 0xffffff) : undefined;
    if (c !== undefined) l.px[i] = 0x1000000 | c;
  }
}

/**
 * Break a tarred hide roof up so it reads as a lashed tent, not a haystack: smoked skins sewn in (thickest on
 * the lit upper left), rawhide lashings round it at the given heights, and the frame poles pressing through.
 * `roof` is a copy of the roof's own layer (its shape); everything lands on `p`.
 */
function lashRoof(p: Pix, roof: Pix, y: number, h: number, bands: number[], seed = 1) {
  layer(p, (l) => {
    // sewn-in skins, paler toward the upper left, each edged with dark stitching
    for (let k = 0; k < 6; k++) {
      const t = 0.12 + hash2(k, 1, seed) * 0.7;
      const yy = Math.round(y + h * t);
      const [a, b] = spanOf(roof, yy);
      if (a < 0) continue;
      const u = hash2(k, 2, seed) * (k < 4 ? 0.55 : 0.95);
      const px = Math.round(a + 2 + (b - a - 8) * u);
      const pw = 5 + Math.round(hash2(k, 3, seed) * 3),
        ph = 4 + Math.round(hash2(k, 4, seed) * 2);
      const lit = u < 0.4;
      for (let j = 0; j < ph; j++)
        for (let i = 0; i < pw; i++) {
          if ((i === 0 || i === pw - 1) && (j === 0 || j === ph - 1)) continue;
          if (!roof.has(px + i, yy + j) || !roof.has(px + i, yy + j + 1) || !roof.has(px + i + 1, yy + j)) continue;
          const rim = i === 0 || j === 0 || i === pw - 1 || j === ph - 1;
          const c = rim ? ((i + j) & 1 ? TARRED[3] : TARRED[2]) : j === 1 && lit ? SMOKED[0] : i === pw - 2 || j === ph - 2 ? SMOKED[2] : lit ? SMOKED[1] : SMOKED[2];
          l.set(px + i, yy + j, c);
        }
    }
  }, false);
  // rawhide lashings, curved like the roof's latitudes, beaded where they cross a rib
  layer(p, (l) => {
    for (const t of bands) {
      const s = Math.round(y + h * t);
      const [a, b] = spanOf(roof, s);
      if (a < 0) continue;
      const mid = (a + b) / 2,
        half = Math.max(1, (b - a) / 2);
      for (let x = a; x <= b; x++) {
        const nx = (x - mid) / half;
        const yy = s + Math.round(2.5 * (1 - nx * nx));
        if (!roof.has(x, yy)) continue;
        // twisted rope: lit on the left of the roof, in shade on the right
        const c = nx > 0.45 ? SMOKED[2] : (x & 1) === 0 ? HIDE[0] : HIDE[1];
        l.set(x, yy, c);
        if (roof.has(x, yy + 1)) l.set(x, yy + 1, nx > 0.45 ? SMOKED[3] : SMOKED[2]);
      }
    }
  }, false);
}

function greatHall(): Pix {
  const T = 20,
    S = 64;
  const p = new Pix(S, S + T);
  yard(p, 0, 74, 64, 10, 3);
  // main hall walls: a ring of logs, tall enough to show under the eave, the right-hand logs in shade
  layer(p, (l) => {
    logs(l, 5, 44, 54, 37, false);
    shadeFrom(l, 46);
  });
  // the frame poles crossed through the smoke hole
  layer(p, (l) => {
    l.line(24, 12, 29, 22, T3);
    l.line(25, 12, 30, 22, T2);
    l.line(38, 12, 33, 22, T3);
  });
  // one broad, low hide tent over it, so the walls and door carry the hall (a tall cone read as a haystack)
  const roofShape = new Pix(S, S + T);
  const hallRoof = (t: number) => 0.2 + 0.8 * (0.6 * t + 0.4 * dome(t));
  hideShape(roofShape, 31.5, 20, 31, 28, hallRoof);
  layer(p, (l) => {
    hideShape(l, 31.5, 20, 31, 28, hallRoof);
    hideDetail(l, 31.5, 20, 28, { ribs: 6, seams: 99, seed: 2, curve: 3 });
    tarred(l);
  });
  lashRoof(p, roofShape, 20, 28, [0.36, 0.72], 5);
  flaps(p, 1, 62, 47);
  // the smoke hole: a dark ring of hide, a wisp curling off it
  layer(p, (l) => {
    l.rect(28, 20, 8, 2, T5);
    l.rect(29, 20, 6, 1, K);
  });
  for (const [x, y, c] of [[32, 18, B8], [33, 17, B1], [34, 16, B1], [34, 15, BN], [33, 14, B1], [32, 13, B8], [31, 12, B8]] as const) p.set(x, y, c);
  // the door under an arch of two great tusks, a skull hung where they cross
  doorway(p, 25, 64, 13, 17);
  tuskArch(p, 22, 40, 81, 22, 4);
  skull(p, 31, 48, true);
  banner(p, 2, 50, 31);
  // the war drum that names the hall, by the door
  warDrum(p, 13, 83);
  torch(p, 47, 82);
  goldSlot(p, 46, 70);
  return p;
}

/**
 * Dressed stone in even courses: rows curved like a drum seen from above, mortar dark, the left face lit and the
 * right falling into shade. (Heaped fieldstone on a tower read as a crumbling chimney.)
 */
function coursedStone(p: Pix, x0: number, x1: number, y0: number, y1: number, seed = 1) {
  const ramp = [BN, B1, B8, B5];
  layer(p, (l) => {
    for (let x = x0; x <= x1; x++) {
      const u = (x - x0) / (x1 - x0),
        nx = u * 2 - 1;
      const sag = Math.round(1.5 * (1 - nx * nx));
      const tone = u < 0.22 ? 0 : u < 0.55 ? 1 : u < 0.82 ? 2 : 3;
      for (let y = y0; y <= y1; y++) {
        const yy = y - y0 - sag + 8,
          row = yy >> 2,
          j = yy & 3;
        const k = (x - x0 + (row & 1) * 3) % 6;
        const block = hash2(((x - x0 + (row & 1) * 3) / 6) | 0, row, seed);
        let c = ramp[Math.min(3, tone + (block < 0.12 ? 1 : 0))];
        if (j === 3 || k === 5) c = tone >= 2 ? K : B5;
        else if (j === 0 && tone === 0) c = BN;
        l.set(x, y, c);
      }
    }
  });
}

function stronghold(): Pix {
  const T = 24,
    S = 64;
  const p = new Pix(S, S + T);
  yard(p, 0, 76, 64, 12, 7);
  // the watchtower: a thick drum of dressed stone, set into the hall's left flank so the great roof overlaps it,
  // crenellated on a corbelled parapet, the war banner flying over it
  coursedStone(p, 2, 21, 24, 82, 19);
  coursedStone(p, 0, 23, 16, 25, 27);
  layer(p, (l) => {
    for (let x = 0; x < 24; x += 5) {
      l.rect(x, 12, 3, 4, B1);
      l.rect(x, 12, 1, 4, BN);
      l.rect(x, 12, 3, 1, x < 12 ? W : BN);
      l.rect(x + 2, 13, 1, 3, x < 12 ? B8 : B5);
    }
  });
  layer(p, (l) => l.rect(2, 26, 20, 1, K), false);
  banner(p, 10, 0, 13);
  // a lit arrow slit high on the lit face, a dark one lower down
  layer(p, (l) => {
    l.rect(6, 31, 4, 10, K);
    l.rect(7, 32, 2, 8, FLAME[0]);
    l.rect(7, 32, 1, 4, FLAME[1]);
    l.rect(5, 41, 6, 1, BN);
    l.rect(8, 54, 2, 7, K);
  }, false);
  // the great hall: one tall hide tent over the whole keep, tarred and lashed like the Drum Hall's but twice its height,
  // the frame poles crossed through the smoke hole
  layer(p, (l) => {
    l.line(32, 0, 37, 9, T3);
    l.line(33, 0, 38, 9, T2);
    l.line(44, 0, 39, 9, T3);
  });
  rubble(p, 14, 74, 46, 9, 17);
  layer(p, (l) => {
    logs(l, 16, 52, 42, 23, false);
    shadeFrom(l, 50);
  });
  const roofShape = new Pix(S, S + T);
  const keepRoof = (t: number) => 0.1 + 0.9 * (0.62 * t + 0.38 * dome(t));
  hideShape(roofShape, 38, 6, 26, 50, keepRoof);
  layer(p, (l) => {
    hideShape(l, 38, 6, 26, 50, keepRoof);
    hideDetail(l, 38, 6, 50, { ribs: 6, seams: 99, seed: 5, curve: 3 });
    tarred(l);
  });
  lashRoof(p, roofShape, 6, 50, [0.3, 0.6, 0.86], 9);
  flaps(p, 13, 63, 55);
  layer(p, (l) => {
    l.rect(35, 6, 7, 2, T5);
    l.rect(36, 6, 5, 1, K);
  });
  // fanged gate under a tusk arch, a horned skull where the tusks cross
  doorway(p, 29, 63, 16, 19, false);
  layer(p, (l) => {
    for (let i = 0; i < 4; i++) {
      const x = 31 + i * 3;
      l.rect(x, 64, 2, 2, W);
      l.set(x, 66, W);
    }
  });
  tuskArch(p, 26, 48, 83, 26, 5);
  skull(p, 37, 46, true);
  warDrum(p, 56, 87);
  torch(p, 24, 86);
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
  // two war towers of black stone flank the hall, each under an iron-spiked hide cone: a broad fortress mass (a log
  // keep and a second cone stacked on the hall read as a pagoda)
  for (const [x0, d] of [[0, -1], [46, 1]] as const) {
    const cx = x0 + 9;
    rubbleIn(p, d > 0 ? [[x0 + 3, 16], [x0 + 16, 16], [x0 + 18, 84], [x0, 84]] : [[x0 + 2, 16], [x0 + 15, 16], [x0 + 18, 84], [x0, 84]], 11 + x0, true);
    layer(p, (l) => planks(l, x0 - 1, 12, 20, 6));
    hideRoof(p, cx, 0, 9, 14, cone, { seams: 5, seed: 12 + x0 });
    layer(p, (l) => l.rect(cx - 1, 26, 2, 7, K));
    const ex = d > 0 ? 63 : 1;
    for (const y of [36, 56])
      layer(p, (l) => {
        l.line(ex, y, ex + d * 4, y - 2, B8);
        l.set(ex + d * 5, y - 3, W);
      });
  }
  // the great hall between them: black stone walls under one broad hide tent, its frame poles crossed above the smoke hole
  rubble(p, 13, 46, 38, 34, 23, true);
  layer(p, (l) => {
    l.line(26, 12, 31, 22, T3);
    l.line(27, 12, 32, 22, T2);
    l.line(38, 12, 33, 22, T3);
  });
  hideRoof(p, 31.5, 20, 22, 32, tent, { ribs: 5, seams: 8, seed: 13, curve: 3 });
  layer(p, (l) => l.rect(28, 20, 7, 2, T5));
  flaps(p, 10, 55, 51);
  // iron spikes jutting from the eaves
  for (const [x, y, d] of [[11, 50, -1], [53, 50, 1], [16, 38, -1], [48, 38, 1]] as const) spike(p, x, y, x + d * 7, y - 3, 3);
  // one curtain wall rings hall and tower alike: sharpened logs on a black-stone footing
  layer(p, (l) => {
    logs(l, 0, 56, 64, 12);
    shadeFrom(l, 56);
  });
  rubbleIn(p, [[0, 66], [64, 66], [64, 82], [0, 82]], 23, true);
  layer(p, (l) => {
    for (let x = 0; x < 64; x++) l.set(x, 66, x % 4 === 1 ? T4 : T5);
  }, false);
  // a raised stone plinth with steps up to the gate
  rubbleIn(p, [[0, 82], [64, 82], [64, 88], [0, 88]], 29, true);
  rubble(p, 22, 80, 19, 8, 30);
  // the gate, centred under the hall: a timber frame under a log lintel, its teeth down
  layer(p, (l) => {
    l.rect(21, 56, 3, 24, T2);
    l.set(21, 56, GL);
    l.rect(23, 56, 1, 24, T3);
    l.rect(39, 56, 3, 24, T2);
    l.rect(41, 56, 1, 24, T3);
  });
  doorway(p, 24, 63, 15, 17, false);
  layer(p, (l) => {
    for (let i = 0; i < 5; i++) {
      l.rect(25 + i * 3, 64, 2, 2, BN);
      l.set(25 + i * 3, 64, W);
      l.set(25 + i * 3, 66, B1);
    }
  });
  layer(p, (l) => {
    l.rect(18, 59, 27, 4, T1);
    l.rect(18, 59, 27, 1, GL);
    l.rect(18, 62, 27, 1, T3);
    logEnd(l, 18, 60.5, 2);
    logEnd(l, 44, 60.5, 2);
  });
  // team war-hides hung on the wall either side (small enough to keep their paint)
  for (const x0 of [9, 49])
    layer(p, (l) => {
      for (let j = 0; j < 8; j++) for (let i = 0; i < 5; i++) if (!(j === 7 && i % 2)) l.set(x0 + i, 67 + j, j === 0 ? RL : i === 4 ? RD : R);
      l.set(x0 + 1, 69, W);
      l.set(x0 + 3, 69, W);
      l.set(x0 + 2, 71, W);
    });
  // a tusked trophy skull over the lintel, great tusks flanking the gate
  tusk(p, 26, 57, 7, -1, 2);
  tusk(p, 37, 57, 7, 1, 2);
  p.stamp(24, 46, TROPHY, BONE_KEY);
  tusk(p, 20, 82, 13, -1, 4);
  tusk(p, 43, 82, 13, 1, 4);
  torch(p, 16, 86);
  torch(p, 47, 86);
  return p;
}

function warCamp(): Pix {
  const T = 16,
    S = 48;
  const p = new Pix(S, S + T);
  yard(p, 0, 40, 48, 24, 2);
  // a sharpened palisade closing the camp at the back
  layer(p, (l) => {
    logs(l, 0, 24, 48, 20);
    shadeFrom(l, 40);
  });
  // the lesser tent behind, to the right, tusks crossed through its peak
  rawTent(p, 36, 16, 11, 27, 3);
  peakTusks(p, 36, 15, 10);
  tentDoor(p, 37, 32, 42);
  // the great war tent
  rawTent(p, 19, 8, 17, 38, 1);
  peakTusks(p, 19, 7, 13);
  tentDoor(p, 19, 27, 45);
  // the yard: a fire pit, the weapon rack, the war banner
  firePit(p, 12, 56);
  weaponRack(p, 26, 63);
  skullStandard(p, 6, 52, 34);
  return p;
}

/**
 * A spear rack in the open: `n` spears stood upright between two posts, held by a crossbar, their leaf-bladed iron
 * heads clear against the sky (stooked together, they read as a wheat sheaf). The foot is at (x, by), `h` tall.
 */
function spearRack(p: Pix, x: number, by: number, n: number, h: number) {
  const w = n * 4 + 2;
  // the shafts, each with its own shade line (outlined side by side they closed into a grille)
  layer(p, (l) => {
    for (let i = 0; i < n; i++) {
      const sx = x + 2 + i * 4,
        top = by - h + (i % 2) * 3;
      l.rect(sx, top, 1, by - top - 1, HIDE[0]);
      l.rect(sx + 1, top, 1, by - top - 1, T3);
    }
  }, false);
  // broad leaf-bladed iron heads, lit on the left
  layer(p, (l) => {
    for (let i = 0; i < n; i++) {
      const hx = x + 2 + i * 4,
        y = by - h + (i % 2) * 3;
      l.set(hx, y - 9, W);
      l.set(hx, y - 8, W);
      l.rect(hx - 1, y - 7, 1, 3, W);
      l.rect(hx, y - 7, 1, 4, BN);
      l.rect(hx + 1, y - 7, 1, 3, B8);
      l.set(hx, y - 3, B1);
      l.rect(hx, y - 2, 2, 2, B5);
    }
  });
  // a low rack: two posts and a crossbar holding the shafts at the knee, the spears standing tall above it
  layer(p, (l) => {
    for (const px of [x - 1, x + w - 1]) {
      l.rect(px, by - 10, 2, 10, T2);
      l.rect(px + 1, by - 10, 1, 10, T3);
      l.set(px, by - 10, GL);
    }
    l.rect(x - 2, by - 8, w + 3, 2, T1);
    l.rect(x - 2, by - 7, w + 3, 1, T3);
  });
}

/** Spear Yard: spears racked upright in the open yard, an open shed behind, a grindstone throwing sparks, poles on trestles. */
function timberYard(): Pix {
  const T = 10,
    S = 48;
  const p = new Pix(S, S + T);
  yard(p, 0, 30, 48, 28, 4);
  // the open shed behind: a dark bay (a plank box with no opening read as a crate), finished spears racked against
  // its back wall, their pale hafts and bright heads standing off the shade, a bench of blades in front of them
  layer(p, (l) => l.rect(22, 14, 23, 24, (x, y) => (y < 17 ? K : (x * 7 + (y >> 2) * 5) % 13 === 0 ? T5 : HEARTH_DARK)));
  layer(p, (l) => {
    for (let i = 0; i < 5; i++) {
      const hx = 25 + i * 4,
        top = 22 + (i % 2) * 2;
      l.rect(hx, top, 1, 32 - top, HIDE[1]);
      l.rect(hx + 1, top, 1, 32 - top, HIDE[3]);
      // the leaf-bladed head, lit on its left
      l.set(hx, top - 5, W);
      l.rect(hx - 1, top - 4, 1, 2, BN);
      l.rect(hx, top - 4, 1, 3, W);
      l.rect(hx + 1, top - 4, 1, 2, B8);
      l.set(hx, top - 1, B5);
    }
  }, false);
  // the bench across the bay: a lit plank top, two blades lying on it
  layer(p, (l) => {
    l.rect(23, 32, 21, 2, T1);
    l.rect(23, 32, 21, 1, GL);
    l.rect(23, 34, 21, 1, T3);
    l.rect(25, 35, 2, 3, T3);
    l.rect(40, 35, 2, 3, T3);
  });
  layer(p, (l) => {
    for (const bx of [28, 35]) {
      l.rect(bx, 31, 4, 1, W);
      l.set(bx + 4, 31, BN);
      l.rect(bx - 2, 31, 2, 1, T3);
    }
  }, false);
  // the posts and a lit header beam framing the open front
  layer(p, (l) => {
    for (const x of [21, 43]) {
      l.rect(x, 12, 3, 27, T2);
      l.rect(x, 12, 1, 27, T1);
      l.rect(x + 2, 12, 1, 27, T3);
      l.set(x, 12, GL);
    }
    l.rect(21, 13, 25, 2, T1);
    l.rect(21, 13, 25, 1, GL);
    l.rect(21, 15, 25, 1, T3);
  });
  leanRoof(p, 19, 6, 48, 12, 6, 2);
  // raw shafts seasoning on a pair of trestles
  layer(p, (l) => {
    for (const tx of [35, 44]) {
      l.line(tx - 2, 54, tx + 1, 47, T3);
      l.line(tx + 2, 54, tx - 1, 47, T2);
    }
  });
  layer(p, (l) => {
    for (const [y, x0] of [[46, 31], [44, 33], [42, 32]] as const) {
      l.rect(x0, y, 48 - x0, 1, T1);
      l.rect(x0, y + 1, 48 - x0, 1, T3);
      l.set(x0, y, GL);
    }
  });
  // the rack in the open yard
  spearRack(p, 3, 56, 4, 30);
  // the grindstone: a wheel on a trestle, a spearhead to it and sparks flying
  layer(p, (l) => {
    l.rect(19, 52, 15, 4, T2);
    l.rect(20, 52, 13, 1, B5);
    l.rect(19, 55, 15, 1, T3);
    l.line(21, 52, 19, 57, T3);
    l.line(31, 52, 33, 57, T3);
  });
  layer(p, (l) => {
    l.ellipse(26.5, 47.5, 5, 5, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.7 ? (nx + ny < -0.3 ? B1 : B5) : nx + ny < -0.5 ? B1 : nx + ny > 0.6 ? B5 : B8));
    l.rect(26, 47, 2, 2, K);
  });
  layer(p, (l) => {
    l.line(27, 48, 31, 44, T3);
    l.rect(31, 42, 1, 3, T2);
  }, false);
  for (const [x, y] of [[23, 41], [21, 40], [24, 39], [20, 42]] as const) p.set(x, y, FLAME[x % 2]);
  return p;
}

function bloodforge(): Pix {
  const T = 22,
    S = 48;
  const p = new Pix(S, S + T);
  yard(p, 0, 52, 48, 18, 5);
  // squat forge hut
  layer(p, (l) => {
    planks(l, 2, 36, 26, 26);
    shadeFrom(l, 22);
  });
  hideRoof(p, 14, 18, 14, 21, tent, { ribs: 5, seams: 7, seed: 9 });
  doorway(p, 6, 46, 9, 16);
  // the forge: a squat black-stone hearth under a short stack (a tall spiked chimney read as a cairn)
  rubbleIn(p, [[32, 20], [41, 20], [42, 32], [31, 32]], 7, true);
  layer(p, (l) => {
    l.rect(31, 18, 12, 3, B5);
    l.rect(31, 18, 12, 1, B8);
  });
  layer(p, (l) => l.rect(33, 19, 8, 1, K), false);
  rubbleIn(p, [[27, 32], [46, 30], [47, 66], [25, 66]], 6, true);
  // the hearth mouth: a stone arch, the fire banked inside it, coals spilling to its lip
  layer(p, (l) => {
    l.ellipse(36.5, 50, 7, 8, (_x, y) => (y > 58 ? null : B1));
    l.rect(29, 57, 16, 2, B8);
    l.rect(29, 57, 16, 1, B1);
  });
  layer(p, (l) => {
    l.ellipse(36.5, 51, 5, 6.5, (x, y, nx) => {
      if (y > 56) return null;
      const tongue = y >= 51 - Math.round(2 * Math.cos(nx * 3.5)) && Math.abs(nx) < 0.75;
      if (y < 53 && !tongue) return HEARTH_DARK;
      if (y >= 55) return (x + y) % 3 === 0 ? HEARTH_DARK : FLAME[0];
      return Math.abs(nx) < 0.3 ? (y >= 53 ? W : FLAME[1]) : FLAME[0];
    });
  }, false);
  // the hide bellows feeding it
  layer(p, (l) => {
    l.poly([[17, 52], [27, 54], [27, 58], [17, 61]], HIDE[2]);
    l.rect(17, 53, 10, 1, HIDE[1]);
    l.rect(17, 52, 2, 9, T2);
    l.rect(26, 55, 3, 2, B5);
  });
  // the anvil before the mouth, a quench tub beside it
  barrel(p, 1, 60, 8, 8);
  layer(p, (l) => l.rect(2, 61, 6, 1, B5), false);
  p.stamp(15, 62, ANVIL, IRON_KEY);
  // a fresh axe cooling against the stone
  layer(p, (l) => {
    l.line(40, 68, 45, 56, T3);
    l.poly([[42, 54], [48, 55], [47, 60]], B8);
    l.set(47, 55, W);
  });
  return p;
}

/**
 * The boar's hide, deep → lit, then the pale bristle of its crest and the grey-pink of its snout: all under
 * weather.ts's timber band (saturation < 0.28). A near-black body with a pale crest, so it reads off the mid-brown
 * floor below and the shed's shadow behind.
 */
const BOAR = [0x241c17, 0x3a3029, 0x564a3f, 0x7a6b5c] as const;
const BRISTLE = 0xa89a86;
const SNOUT = [0xb4a294, 0x7e6e64] as const;
/**
 * Trodden mud and straw on a pen floor, lit → shade, then a loose stalk: mid-brown and under weather.ts's timber
 * band. (A pale straw floor stood up behind the boar like a hung sheet; a near-black one was mush.)
 */
const MUD = [0x857862, 0x766a56, 0x5e5444, 0xa89a7c] as const;

/**
 * Ivory for the boar's tusk, lit → shade: saturation just over 0.25 and under 0.28, outside weather.ts's bone, timber
 * and edge-shade passes, so the tusk stays the palest thing on the beast.
 */
const IVORY = [0xe8d4ac, 0xccba94, 0xa09474] as const;

/**
 * A great boar facing left, 38×20: the bristled hump high over the shoulders, the back falling to a small rump, the
 * long head held low to a pale snout disc, an ember eye under a pricked ear, and an ivory tusk curling up out of the
 * jaw, on short stout legs. (A level-backed grey body read as a rhino.)
 */
const BOAR_ROWS = [
  '...........kkkkrkrkrkrkk..............',
  '..........klmkrrrrrrrrklk.............',
  '..........klbklmlmlmlmrrk.............',
  '.........kkmbmmmmmmmmmlmrk............',
  '........klllbmmmmmmmmmmmllkk..........',
  '........kllbbmmbbbmbbbmmmrrrkkkkkk....',
  '.......klmmbbmbbbmbbbmbbmmmmllllllk...',
  '......kllmmbbmbbbmbbbmbbbmbbmmmmmmlk..',
  '......klmkkbbbbbbbbbbbbbmbbbDbbbDDmlk.',
  '.....klmmekbbbbbbbbbbbbbmbbbDbbbDDDmlk',
  '....kllmbbbbbbbbbbbbbbbbbbbDbbbDDDDDmk',
  '...kllmkbbbbbbbbbbbbbbbbbbbDbbbDDDDDk.',
  '..kllmkWkbbbbDDDbbbbbbbbbbbbbDDDDDDDk.',
  '.kllmkWikbbDDDDDDDDDbbbbbbbbbDDDDDDk..',
  'kklmkWIkbDDDDkkkkkkkDDDDDDDDDDDDDDk...',
  'sskmkWIkDDDkmbDkmbDkkkkkkkkmbDkmbDk...',
  'sSkDkWIkDkkkmbDkmbDk......kmbDkmbDk...',
  'SSkDDDikkk.kbbDkbbDk......kbbDkbbDk...',
  'kkkkkk.....kbbDkbbDk......kbbDkbbDk...',
  '...........khhhkhhhk......khhhkhhhk...',
];
const BOAR_KEY: Record<string, number> = { k: K, D: BOAR[0], b: BOAR[1], m: BOAR[2], l: BOAR[3], r: BRISTLE, s: SNOUT[0], S: SNOUT[1], e: GL, h: B5, W: IVORY[0], I: IVORY[1], i: IVORY[2] };

function boarPens(): Pix {
  const T = 8,
    S = 48;
  const p = new Pix(S, S + T);
  // the pen floor: trodden mud strewn with straw, the stalks lying in short strokes
  layer(
    p,
    (l) =>
      l.rect(1, 18, 36, 34, (xx, yy) => {
        const n = hash2(xx >> 1, yy, 4);
        if (hash2((xx + yy) >> 1, yy, 9) < 0.12) return MUD[3];
        return n < 0.14 ? MUD[2] : n < 0.42 ? MUD[1] : MUD[0];
      }),
    false,
  );
  // the swineherd's hut beside the pen, not behind it: a plank wall under a hide tent, its door on the pen
  layer(p, (l) => {
    planks(l, 36, 30, 12, 20);
    shadeFrom(l, 43);
  });
  hideRoof(p, 42, 12, 7, 20, tent, { ribs: 2, seams: 4, seed: 21, curve: 2 });
  doorway(p, 38, 39, 6, 11, false);
  stake(p, 42, 6, 9);
  smallSkull(p, 43, 3);
  // the wallowing shed across the back of the pen: a low lean-to of tarred hide on posts, deep shadow under it and a
  // hollowed-log trough in the shadow, so the boar's pale crest stands against dark
  layer(p, (l) => {
    l.rect(1, 15, 34, 13, TARRED[3]);
    l.rect(1, 15, 34, 3, K);
    l.ellipse(17, 25, 9, 2.4, (_x, _y, nx, ny) => (nx * nx + ny * ny < 0.45 ? T5 : ny < 0 && nx < 0.4 ? T2 : T3));
    logEnd(l, 8.5, 25.5, 2.2);
  });
  layer(p, (l) => {
    l.poly([[0, 9], [36, 7], [36, 15], [0, 17]], TARRED[1]);
    for (let x = 0; x <= 36; x++)
      for (let y = 6; y < 18; y++) {
        if (!l.has(x, y)) continue;
        const top = !l.has(x, y - 1),
          bot = !l.has(x, y + 1);
        if (top) l.set(x, y, SMOKED[1]);
        else if (bot) l.set(x, y, TARRED[3]);
        else if (x % 6 === 3) l.set(x, y, TARRED[2]);
        else if (x < 14 && hash2(x >> 1, y >> 1, 31) < 0.2) l.set(x, y, TARRED[0]);
      }
  });
  layer(p, (l) => {
    for (const x of [1, 18, 33]) {
      l.rect(x, 16, 2, 12, T2);
      l.rect(x + 1, 16, 1, 12, T3);
    }
  });
  p.stamp(0, 29, BOAR_ROWS, BOAR_KEY);
  fence(p, 0, 36, 49);
  banner(p, 2, 0, 16);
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
  // the great trilithon, in dark weathered stone so bone and witch-light stand off it
  rock(p, [[11, 13], [19, 12], [20, 56], [10, 57]], 2, true, true);
  rock(p, [[29, 12], [37, 13], [38, 57], [28, 56]], 3, true, true);
  // the hex gate between the stones: a dark throat ringed with a bright rim of witch-light, tongues licking inward
  layer(p, (l) =>
    l.ellipse(24.5, 34, 5.5, 16, (x, y, nx, ny) => {
      const d = Math.sqrt(nx * nx + ny * ny),
        flick = hash2(x, y >> 1, 13) * 0.12;
      if (d > 0.92) return G3;
      if (d > 0.7 - flick) return nx + ny < -0.3 || d < 0.78 ? 0xb0f080 : G1;
      if (d > 0.58 - flick) return G2;
      if (d > 0.5 - flick * 1.5) return G3;
      return hash2(x, y, 14) < 0.12 ? 0x2c4a2c : 0x142218;
    }),
  );
  // a swirl of light falling into the throat
  for (const [x, y, c] of [[23, 26, G3], [24, 27, G3], [26, 30, G3], [25, 31, 0x2c4a2c], [23, 37, G3], [24, 38, 0x2c4a2c], [26, 41, G3]] as const) p.set(x, y, c);
  // witch-light spilling onto the stones' inner faces
  for (let y = 20; y < 50; y++) {
    for (const x of [19, 20, 28, 29]) if (p.has(x, y) && p.col(x, y) !== K && hash2(x, y, 15) < 0.55) p.set(x, y, (x === 20 || x === 28) && y % 3 ? G3 : B5);
  }
  rock(p, [[6, 7], [42, 4], [43, 13], [7, 15]], 4, true, true);
  // carved glyphs, glowing: hooked horn-runes cut into the pillars and the lintel
  for (const [x, y] of [[14, 22], [15, 23], [14, 24], [14, 25], [16, 30], [15, 31], [14, 32], [15, 33], [32, 20], [33, 21], [32, 22], [33, 28], [33, 29], [32, 30], [32, 31], [18, 8], [19, 9], [18, 10], [26, 8], [27, 7], [28, 8], [34, 7], [35, 8], [35, 9]]) p.set(x, y, G1);
  // a horned bull skull crowning the gate, bone against the witch-light; a team rag hung from the lintel's end
  layer(p, (l) => {
    for (let j = 0; j < 7; j++) for (let i = 0; i < 4; i++) if (!(j === 6 && i % 2)) l.set(8 + i, 14 + j, j === 0 ? RL : i === 3 ? RD : R);
  });
  skull(p, 24, 12, true);
  p.set(21, 18, G1);
  p.set(27, 18, G1);
  // lesser standing stones, leaning
  rock(p, [[1, 36], [7, 33], [9, 58], [0, 59]], 5, true, true);
  rock(p, [[40, 26], [46, 29], [47, 60], [39, 59]], 6, true, true);
  for (const [x, y] of [[4, 42], [4, 44], [42, 34], [43, 35], [43, 44]]) p.set(x, y, G1);
  // offering slab with bones
  rock(p, [[16, 54], [33, 53], [34, 61], [15, 62]], 7, false, true);
  smallSkull(p, 22, 50);
  layer(p, (l) => {
    l.line(26, 52, 31, 51, BN);
    l.set(26, 51, W);
    l.set(31, 50, W);
  });
  return p;
}

/**
 * The Ember Drake's ramps (after pixel/flyers.ts): dark hide, rust membranes, a banked-coal belly. The hide's two lit
 * steps are grey-browns under weather.ts's timber band, so the crouched body keeps its value on the dark perch.
 */
const DRAKE = { body: [0x3a2a1c, 0x54402c, 0x7a6c5c, 0x9a8a76], wing: [0x2e1c14, 0x4e2c1c, 0x6e4c2c, 0x8e6438], belly: [0xb07a34, 0xd89a44] };
/** The folded near wing's membrane: a lighter rust kept just under value 0.42, where weathering leaves it. */
const DRAKE_FOLD = 0x6a4a34;
/** The light catching a drake's back and brow: grey enough that weathering leaves it, so the dark beast has a lit edge. */
const DRAKE_LIT = 0xa09480;

/**
 * A drake perched on its nest facing left: a long wedge of a head on a raised S of a neck, swept-back horns, the far
 * wing spread up behind it on finger spars. (Held low on a bull's neck with a snub snout and big spikes it read as a
 * rhino.) The shoulder sits at (x, y); the head at about y - 13.
 */
function perchedDrake(p: Pix, x: number, y: number) {
  const [b0, b1, b2, b3] = DRAKE.body,
    [w0, w1, w2] = DRAKE.wing;
  // the far wing raised behind: an arm up to the wrist, three fingers fanning back, the membrane scalloped between them
  const wrist: [number, number] = [x + 4, y - 23];
  const tips: [number, number][] = [[x + 14, y - 25], [x + 16, y - 14], [x + 14, y - 4]];
  layer(p, (l) => {
    l.poly([[x - 2, y + 1], [x, y - 12], wrist, tips[0], [x + 12, y - 19], tips[1], [x + 12, y - 10], tips[2], [x + 9, y - 1], [x + 6, y + 3]], w1);
    // lit toward the arm, falling into shade toward the trailing edge
    paint(l, w1, (xx, yy) => (xx < x + 4 + (yy - y) * 0.15 ? w2 : null));
    edges(l, w1, null, w0);
    // the spars, and the arm as the lit leading edge
    for (const [tx, ty] of tips) l.line(wrist[0], wrist[1], tx, ty, DRAKE_LIT);
    l.line(x - 2, y + 1, x, y - 12, DRAKE_LIT);
    l.line(x, y - 12, wrist[0], wrist[1], DRAKE_LIT);
    l.line(x - 1, y + 1, x + 1, y - 12, b3);
    l.line(x + 1, y - 12, wrist[0] + 1, wrist[1] + 1, b3);
    // the wrist's hooked claw
    l.set(wrist[0] - 1, wrist[1] - 1, BN);
    l.set(wrist[0] - 2, wrist[1], W);
  });
  // the tail curling over the platform's edge, a bone barb at its end
  layer(p, (l) => {
    for (const d of [0, 1]) {
      l.line(x + 7, y + 6 + d, x + 13, y + 8 + d, d ? b1 : b2);
      l.line(x + 13 + d, y + 8, x + 15 + d, y + 15, d ? b1 : b2);
    }
    l.poly([[x + 13, y + 15], [x + 18, y + 15], [x + 16, y + 19]], BN);
  });
  // the body crouched on the nest: a lit upper-left rim, a glowing banked-coal chest and belly, the haunch in shade
  layer(p, (l) => {
    l.ellipse(x + 1, y + 5, 9, 5, (_x, _y, nx, ny) =>
      ny > 0.1 && nx < 0.55 ? (ny > 0.55 && nx < 0.1 ? DRAKE.belly[1] : DRAKE.belly[0]) : nx + ny < -0.75 ? DRAKE_LIT : ny < -0.3 || nx < -0.4 ? b3 : nx > 0.6 ? b1 : b2,
    );
    // the near foreleg, claws gripping the twigs
    l.rect(x - 6, y + 7, 3, 4, b1);
    l.set(x - 6, y + 7, b3);
    for (const cx of [-7, -5, -3]) l.set(x + cx, y + 11, BN);
    // the near wing folded along the flank: a lit arm, the membrane hanging in folds below it
    l.poly([[x - 2, y + 2], [x + 4, y - 1], [x + 10, y + 1], [x + 7, y + 5], [x + 1, y + 6]], DRAKE_FOLD);
    l.line(x - 2, y + 2, x + 4, y - 1, DRAKE_LIT);
    l.line(x + 4, y - 1, x + 10, y + 1, b3);
    for (const fx of [2, 5]) l.line(x + fx + 1, y, x + fx - 1, y + 5, w1);
  });
  // the neck: raised in an S, its throat plated in banked-coal scales, a crest of spines down its back
  const Q = (t: number, a: number, b: number, c: number) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
  layer(p, (l) => {
    for (let t = 0; t <= 1.001; t += 0.04) {
      const cx = Q(t, x - 4, x - 15, x - 10),
        cy = Q(t, y + 3, y - 1, y - 12),
        r = 4.4 - 1.6 * t;
      l.ellipse(cx, cy, r, r, (_x, _y, nx, ny) => (nx < -0.45 && ny > -0.3 ? DRAKE.belly[0] : nx + ny < -0.7 ? DRAKE_LIT : nx > 0.6 ? b1 : nx > 0.1 ? b2 : b3));
    }
    for (const t of [0.3, 0.55, 0.8]) {
      const cx = Q(t, x - 4, x - 15, x - 10) + (4.4 - 1.6 * t) - 0.5,
        cy = Q(t, y + 3, y - 1, y - 12);
      l.poly([[cx - 1, cy - 1], [cx + 3, cy - 2], [cx, cy + 1]], b1);
    }
  });
  // the head: a long wedge narrowing to the snout, a heavy brow, the jaw closed on a glow of embers
  const X = x - 10,
    Y = y - 15;
  hornCurve(p, X + 1, Y, X + 6, Y - 2, X + 11, Y - 5, 3, 0, [B1, BN, B8]);
  layer(p, (l) => {
    l.poly([[X + 3, Y + 1], [X + 1, Y - 2], [X - 3, Y - 3], [X - 6, Y - 2], [X - 10, Y - 1], [X - 15, Y + 1], [X - 17, Y + 2], [X - 17, Y + 5], [X - 14, Y + 6], [X - 8, Y + 6], [X - 3, Y + 7], [X + 1, Y + 6], [X + 3, Y + 4]], b1);
    const m = l.clone();
    for (let yy = Y - 4; yy < Y + 8; yy++)
      for (let xx = X - 18; xx < X + 4; xx++) {
        if (!m.has(xx, yy)) continue;
        const top = !m.has(xx, yy - 1),
          bot = !m.has(xx, yy + 1);
        l.set(xx, yy, top ? DRAKE_LIT : bot ? b0 : !m.has(xx, yy - 2) ? b3 : yy < Y + 3 ? b2 : xx > X ? b0 : b1);
      }
    // the mouth line from the snout back to the cheek, an ember glow at the lips, a fang hanging over them
    l.line(X - 16, Y + 4, X - 5, Y + 5, K);
    l.line(X - 12, Y + 5, X - 7, Y + 5, FLAME[0]);
    l.set(X - 14, Y + 5, W);
    l.set(X - 9, Y + 6, W);
    // the brow ridge and the ember eye under it, a nostril at the snout's end
    l.line(X - 6, Y - 1, X - 1, Y - 1, DRAKE_LIT);
    l.rect(X - 5, Y, 3, 2, K);
    l.set(X - 4, Y, FLAME[1]);
    l.set(X - 3, Y, FLAME[0]);
    l.set(X - 15, Y + 2, K);
    // a jaw frill: two bone spikes off the cheek
    l.line(X + 2, Y + 5, X + 5, Y + 7, BN);
    l.set(X + 5, Y + 7, W);
  });
  // the near horn, over the far one
  hornCurve(p, X - 1, Y - 1, X + 4, Y - 4, X + 9, Y - 8, 3);
}

function drakeRoost(): Pix {
  const T = 20,
    S = 48;
  const p = new Pix(S, S + T);
  // a low rock spur on the left, the roost's timber platform cantilevered off its flank: broken boulders lit
  // facet by facet (one flat grey crag read as a blob)
  rockHeap(
    p,
    [
      [6, 42, 6, 7, 3],
      [12, 50, 8, 8, 12],
      [21, 53, 7, 6, 11],
      [27, 59, 7, 6, 5],
      [6, 60, 7, 6, 7],
      [17, 63, 7, 4, 9],
    ],
    -0.22,
  );
  // the stilt and braces carrying the platform's far end
  layer(p, (l) => {
    pole(l, 43, 40, 42, 66);
    l.line(42, 58, 32, 42, T3);
    l.line(43, 58, 33, 42, T2);
  });
  layer(p, (l) => ladder(l, 35, 42, 25));
  // the platform: lashed planks, log ends showing
  layer(p, (l) => {
    planks(l, 13, 37, 35, 5);
    logEnd(l, 46, 39.5, 2.2);
  });
  // the nest: a heap of branches and bones
  layer(p, (l) => {
    l.ellipse(30, 36, 13, 3.5, T3);
    for (let i = 0; i < 28; i++) {
      const xx = 18 + ((i * 13) % 25),
        yy = 33 + ((i * 7) % 5);
      l.line(xx, yy, xx + 4, yy + (i % 2 ? 1 : -1), i % 3 === 0 ? T1 : i % 3 === 1 ? T2 : T5);
    }
    l.line(16, 36, 21, 33, BN);
    l.line(39, 33, 44, 36, BN);
  });
  perchedDrake(p, 30, 28);
  // bones and a skull hung beneath the platform, gnawed bones on the ground
  layer(p, (l) => {
    l.rect(24, 42, 1, 5, B8);
    l.rect(29, 42, 1, 4, B8);
  });
  smallSkull(p, 24, 47);
  smallSkull(p, 40, 63);
  layer(p, (l) => {
    l.line(30, 46, 29, 50, BN);
    l.line(31, 46, 32, 50, BN);
    l.set(29, 46, W);
    l.line(22, 64, 28, 62, BN);
    l.set(22, 63, W);
    l.set(28, 61, W);
  });
  // a team hide hung from the platform's edge (small enough to keep its paint through weathering)
  layer(p, (l) => {
    for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) if (!(j === 6 && i % 2)) l.set(15 + i, 42 + j, j === 0 ? RL : i === 4 ? RD : R);
    l.set(17, 44, W);
    l.set(17, 45, W);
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
  // stout log body, falling into shade on the right, braced with a lashed cross and two rope bands, between lit
  // corner posts (bare, it read as a flat brown box)
  layer(p, (l) => {
    logs(l, 6, 22, 20, 30, false);
    shadeFrom(l, 20);
  });
  layer(p, (l) => {
    pole(l, 8, 24, 22, 38, GL, T5);
    pole(l, 22, 24, 8, 38, T1, T5);
  }, false);
  layer(p, (l) => {
    for (const y of [29, 45])
      for (let x = 6; x < 26; x++) {
        l.set(x, y, x > 20 ? HIDE[2] : (x & 1) === 0 ? HIDE[0] : HIDE[1]);
        l.set(x, y + 1, x > 20 ? HIDE[3] : HIDE[2]);
      }
  }, false);
  layer(p, (l) => {
    l.rect(5, 21, 3, 32, T2);
    l.rect(5, 21, 1, 32, T1);
    l.rect(7, 21, 1, 32, T3);
    l.rect(24, 21, 3, 32, T3);
    l.rect(24, 21, 1, 32, T2);
    l.rect(26, 21, 1, 32, T5);
    l.set(5, 21, GL);
    l.set(24, 21, T1);
  });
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
  // the fighting platform's breastwork: planks lit along their top edge and shaded to the right, between three posts
  // lashed on with rawhide (a bare plank band read as a flat box)
  layer(p, (l) => {
    planks(l, 1, 14, 30, 11);
    l.rect(1, 14, 30, 1, GL);
    shadeFrom(l, 23);
  });
  layer(p, (l) => {
    for (const x of [0, 15, 29]) {
      l.rect(x, 12, 3, 14, T2);
      l.rect(x, 12, 1, 14, x > 20 ? T2 : T1);
      l.rect(x + 2, 12, 1, 14, T5);
      l.set(x, 12, GL);
      for (const y of [16, 21]) {
        l.rect(x - 1, y, 5, 1, HIDE[x > 20 ? 1 : 0]);
        l.rect(x - 1, y + 1, 5, 1, HIDE[2]);
      }
    }
  });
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
 * Storm Totem: a tall carved pole on a cairn, propped by two leaning logs. Stacked carved faces run up it (a tusked
 * maw at the foot, a bull skull nailed over the middle, a storm-eyed face at the top), and two great tusks at its crown
 * cradle the lodestone, burning with the storm it draws down, lightning crackling off it. (A squat log keep with a
 * ball on top read as a barrel.)
 */
function stormTotem(): Pix {
  const T = 24,
    S = 32;
  const p = new Pix(S, S + T);
  const x0 = 10,
    x1 = 22; // the pole's left and right edges (exclusive)
  // the props leaning in from either side, then the cairn heaped round the pole's foot
  layer(p, (l) => {
    pole(l, 2, 54, x0, 30);
    pole(l, 29, 54, x1 - 1, 30, T3, T5);
  });
  // the pole: a squared trunk lit down its left, shaded down its right, adze marks along it
  layer(p, (l) => {
    l.rect(x0, 15, x1 - x0, 37, (x, y) => {
      const i = x - x0;
      if (i === 0) return GL;
      if (i < 4) return hash2(x, y >> 2, 51) < 0.2 ? T2 : T1;
      if (i > 7) return i === 11 ? T5 : T3;
      return (y + i) % 9 === 0 ? T3 : T2;
    });
  });
  rubbleIn(p, [[1, 55], [3, 49], [8, 46], [24, 46], [29, 49], [31, 55]], 43, true);
  // the maw at the foot: a wide carved mouth, tusks thrust out of its corners and curling up past the pole
  layer(p, (l) => {
    l.rect(x0 + 1, 37, 10, 1, T5); // brow
    l.rect(x0 + 2, 38, 2, 2, K);
    l.rect(x0 + 8, 38, 2, 2, K);
    l.rect(x0 + 5, 40, 2, 2, T3); // nose
    l.rect(x0 + 1, 43, 10, 3, K); // mouth
    for (let i = 1; i < 10; i += 2) l.set(x0 + 1 + i, 43, BN);
  }, false);
  tusk(p, x0 + 1, 45, 11, -1, 4);
  tusk(p, x1 - 2, 45, 11, 1, 4);
  // the bull skull nailed over the middle of the pole
  skull(p, 16, 24, true);
  // the top face: a heavy brow, its eyes burning with the storm, a team hide bound under its chin
  layer(p, (l) => {
    l.rect(x0, 16, x1 - x0, 1, T5);
    l.rect(x0 + 1, 17, 3, 2, K);
    l.rect(x0 + 8, 17, 3, 2, K);
    l.set(x0 + 2, 17, STORM[0]);
    l.set(x0 + 3, 17, STORM[1]);
    l.set(x0 + 9, 17, STORM[0]);
    l.set(x0 + 10, 17, STORM[1]);
    l.rect(x0 + 5, 19, 2, 1, T3);
    l.rect(x0 + 2, 20, 8, 1, K);
  }, false);
  layer(p, (l) => {
    // (under 36 px of paint, or weathering tars it over like a roof)
    for (let x = x0; x < x1; x++) {
      l.set(x, 21, x < x0 + 3 ? RL : x > x1 - 3 ? RD : R);
      l.set(x, 22, x > x1 - 4 ? RX : RD);
    }
    // the knot's tails hanging down the left
    for (let j = 0; j < 5; j++) l.set(x0 - 1 - (j >> 1), 22 + j, j > 2 ? RD : R);
  });
  // the lodestone in its cradle: cracked dark stone, the storm glowing through it
  const cx = 16,
    cy = 9;
  layer(p, (l) =>
    l.ellipse(cx, cy, 6, 5.5, (_x, _y, nx, ny) => {
      const d = nx * nx + ny * ny;
      const vein = Math.abs(Math.sin(nx * 5 + ny * 3)) < 0.28 || Math.abs(Math.sin(nx * 2 - ny * 6)) < 0.22;
      if (d < 0.12) return STORM[0];
      if (d < 0.36 || (d < 0.5 && vein)) return STORM[1];
      if (d < 0.75 && vein) return STORM[2];
      return nx + ny < -0.6 ? B8 : nx + ny < 0.4 ? B5 : K;
    }),
  );
  // the two crown tusks rising from the pole's top, curving out round the stone and back in over it
  hornCurve(p, x0 + 2, 16, x0 - 6, 8, cx - 4, 1, 3);
  hornCurve(p, x1 - 3, 16, x1 + 5, 8, cx + 4, 1, 3);
  // a crackle of lightning leaping off the stone: a white-hot core, a violet halo
  const bolts: [number, number][][] = [
    [[11, 6], [7, 5], [6, 2], [2, 1], [1, -1]],
    [[21, 6], [25, 5], [26, 2], [30, 1], [31, -1]],
    [[10, 12], [5, 14], [3, 12]],
    [[22, 12], [27, 13], [29, 16]],
  ];
  const core = new Pix(p.w, p.h);
  for (const pts of bolts) for (let i = 1; i < pts.length; i++) core.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], STORM[0]);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++)
      if (core.has(x, y)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1]] as const) if (!core.has(x + dx, y + dy) && !p.has(x + dx, y + dy)) p.set(x + dx, y + dy, STORM[1]);
  p.blit(core, 0, 0);
  return p;
}

/** A round iron bomb, its fuse up and to the right, a spark on it when `lit`. */
function bomb(p: Pix, cx: number, cy: number, lit = false, r = 3.2) {
  layer(p, (l) => {
    l.ellipse(cx, cy, r, r, (_x, _y, nx, ny) => (nx + ny < -0.7 ? B8 : nx + ny > 0.7 ? K : B5));
    l.set(cx - 1, cy - 1, B1);
    l.rect(cx, cy - Math.ceil(r) - 1, 2, 1, B8);
  });
  p.set(cx + 1, cy - Math.ceil(r) - 2, T3);
  p.set(cx + 2, cy - Math.ceil(r) - 3, lit ? FLAME[1] : T3);
  if (lit) {
    p.set(cx + 3, cy - Math.ceil(r) - 4, FLAME[0]);
    p.set(cx + 2, cy - Math.ceil(r) - 4, W);
  }
}

/** A powder keg, lit down its left, branded with a black cross: blasting powder. */
function keg(p: Pix, x: number, y: number, w = 10, h = 12) {
  barrel(p, x, y, w, h);
  layer(p, (l) => {
    for (let j = 1; j < h - 1; j++) l.set(x + 1, y + j, GL);
  }, false);
  const cx = x + (w >> 1) - 1,
    cy = y + (h >> 1) - 1;
  for (const [dx, dy] of [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]] as const) p.set(cx + dx, cy + dy, K);
}

/** The brew, lit → deep: magic green, so it glows at night (pixel/lighting.ts). */
const BREW = [0xd8ffa8, 0x9cf060, 0x6cc048, 0x4a8a34];

/**
 * Alchemist Den: a crude blasting-powder works. One plank shack under a hide lean-to roof, and before its
 * door the den's great iron vat on a fire, a green brew bubbling over its lip; two powder kegs by the wall,
 * a few round bombs, one fuse lit. (PARODY.md: the roof is always a little on fire.)
 * (a heap of bombs, a kettle, a keg pyramid and a stone flue on the roof had no main shape)
 */
function alchemistDen(): Pix {
  const T = 14,
    S = 48;
  const p = new Pix(S, S + T);
  yard(p, 0, 40, 48, 22, 8);
  // the shack: a plank wall between log posts, a dark door and a shuttered hatch
  layer(p, (l) => {
    planks(l, 3, 22, 36, 22);
  });
  layer(p, (l) => {
    for (const x of [1, 37]) {
      l.rect(x, 18, 3, 27, T2);
      l.rect(x + 2, 18, 1, 27, T3);
      l.set(x, 18, GL);
    }
  });
  doorway(p, 6, 30, 8, 14);
  layer(p, (l) => {
    l.rect(28, 28, 6, 5, T5);
    l.rect(28, 28, 6, 1, K);
    l.rect(34, 27, 2, 7, T3);
  });
  leanRoof(p, -1, 12, 42, 22, 7, 5);
  // a team pennant at the roof's high end
  layer(p, (l) => {
    l.rect(4, 2, 1, 11, T3);
    for (let j = 0; j < 5; j++) for (let i = 1; i <= 5 - (j >> 1); i++) l.set(4 + i, 3 + j, j === 0 ? RL : i === 5 - (j >> 1) ? RD : R);
  });
  // the vat: a squat iron cauldron, banded, on stones over a fire, its brew bubbling over the lip
  rubbleIn(p, [[12, 50], [30, 50], [31, 55], [11, 55]], 53, true);
  // the fire under it, licking up both flanks of the pot (a flame on the roof ridge read as the roof alight)
  flame(p, 12, 52, 10);
  flame(p, 30, 52, 10);
  layer(p, (l) => {
    l.rect(15, 50, 12, 4, K);
  });
  layer(p, (l) => {
    l.rect(16, 52, 10, 2, 0x946a26);
    for (const x of [16, 18, 21, 24]) l.rect(x, 51, 2, 2, FLAME[0]);
    l.set(21, 52, FLAME[1]);
  }, false);
  layer(p, (l) => {
    l.ellipse(21, 43, 9, 8, (_x, _y, nx, ny) => (ny < -0.45 ? null : nx < -0.6 ? B8 : nx > 0.45 ? K : B5));
    // a lit rim and an iron band
    l.rect(11, 38, 21, 3, B5);
    l.rect(11, 38, 21, 1, B8);
    l.rect(12, 38, 3, 1, B1);
    for (let x = 13; x < 30; x++) if (l.has(x, 45)) l.set(x, 45, B8);
  });
  // the brew: a lit surface, bubbles, a run down the side
  layer(p, (l) => {
    l.ellipse(21.5, 38, 9.5, 2.5, (_x, _y, nx) => (nx < -0.3 ? BREW[1] : nx > 0.5 ? BREW[3] : BREW[2]));
  }, false);
  // bubbles swelling out of it: a lit dome, a dark rim where it meets the brew
  for (const [x, y, r] of [[17, 37, 1.5], [23, 36, 2], [27, 37, 1.5]] as const) {
    layer(p, (l) => l.ellipse(x, y, r, r, (_x, _y, nx, ny) => (ny > 0.4 ? BREW[3] : nx + ny < -0.4 ? BREW[0] : BREW[1])), false);
  }
  layer(p, (l) => {
    l.rect(26, 39, 2, 4, BREW[2]);
    l.set(26, 39, BREW[1]);
    l.set(27, 43, BREW[3]);
  }, false);
  // two powder kegs by the wall, a few bombs before them
  keg(p, 33, 44, 10, 12);
  keg(p, 38, 49, 10, 12);
  bomb(p, 5, 55);
  bomb(p, 11, 57);
  bomb(p, 7, 49, true);
  return p;
}

function altarOfBlood(): Pix {
  const T = 18,
    S = 48;
  const p = new Pix(S, S + T);
  // stepped altar of heaped dark stone
  rubble(p, 1, 56, 46, 10, 31, true);
  rubble(p, 6, 48, 36, 9, 32, true);
  // the totem: a forked post, a horned skull lashed in the fork (a crossbar made it a church's cross)
  layer(p, (l) => {
    l.rect(22, 18, 4, 26, T2);
    l.rect(25, 18, 1, 26, T3);
    l.set(22, 18, T1);
    pole(l, 22, 20, 15, 4, T2, T3);
    pole(l, 25, 20, 31, 4, T2, T3);
    pole(l, 23, 20, 16, 4, T1, T2);
  });
  bigSkull(p, 24, 15, 12, GL);
  // sacrificial slab, running with blood (dark enough to stay blood through the team swap; each run
  // small enough that weathering leaves it be)
  rock(p, [[11, 40], [37, 40], [38, 48], [10, 48]], 33, false);
  layer(
    p,
    (l) => {
      l.rect(14, 40, 10, 2, BLOOD[0]);
      l.rect(15, 40, 4, 1, BLOOD[1]);
      l.rect(16, 42, 1, 7, BLOOD[0]);
      l.set(16, 49, BLOOD[1]);
      l.rect(26, 40, 8, 2, BLOOD[0]);
      l.rect(29, 42, 1, 11, BLOOD[0]);
      l.set(29, 53, BLOOD[1]);
      l.rect(33, 42, 1, 5, BLOOD[0]);
      l.rect(25, 62, 9, 2, BLOOD[1]);
      l.rect(27, 62, 4, 1, BLOOD[0]);
    },
    false,
  );
  // brazier on the left, a skull pike on the right
  layer(p, (l) => {
    l.rect(4, 38, 2, 12, B5);
    l.poly([[0, 32], [10, 32], [8, 38], [2, 38]], B5);
    l.rect(0, 32, 10, 1, B8);
  });
  flame(p, 5, 32, 8);
  stake(p, 42, 26, 24);
  smallSkull(p, 43, 23);
  // a team hide strip hung from the pike
  layer(p, (l) => {
    for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) if (!(j === 7 && i % 2)) l.set(44 + i, 30 + j, j === 0 ? RL : i === 3 ? RD : R);
    l.set(45, 32, W);
  });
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
  hall: { top: 20, draw: greatHall, emitters: [{ x: 32, y: -2, kind: 'smoke' }] },
  keep: { top: 24, draw: stronghold, emitters: [{ x: 38, y: -18, kind: 'smoke' }] },
  castle: { top: 24, draw: citadel, emitters: [{ x: 32, y: -5, kind: 'smoke' }] },
  barracks: { top: 16, draw: warCamp },
  mill: { top: 10, draw: timberYard },
  smith: { top: 22, draw: bloodforge, emitters: [{ x: 37, y: -4, kind: 'smoke' }] },
  stables: { top: 8, draw: boarPens },
  arcane: { top: 16, draw: hexAltar, emitters: [{ x: 24, y: 18, kind: 'magic' }] },
  aviary: { top: 20, draw: drakeRoost },
  shipyard: { top: 12, draw: dockyard, emitters: [{ x: 39, y: -10, kind: 'smoke' }] },
  oilrig: { top: 24, draw: oilDerrick, emitters: [{ x: 24, y: 20, kind: 'steam' }] },
  tower: { top: 24, draw: lookout },
  guardtower: { top: 24, draw: spearTower },
  cannontower: { top: 24, draw: stormTotem, emitters: [{ x: 16, y: -15, kind: 'magic' }] },
  workshop: { top: 14, draw: alchemistDen, emitters: [{ x: 22, y: 20, kind: 'steam' }, { x: 29, y: 30, kind: 'smoke' }] },
  chapel: { top: 18, draw: altarOfBlood, emitters: [{ x: 5, y: 12, kind: 'fire' }, { x: 24, y: 2, kind: 'magic' }] },
  refinery: { top: 12, draw: tarPits, emitters: [{ x: 32, y: -8, kind: 'smoke' }, { x: 16, y: 38, kind: 'steam' }] },
  foundry: { top: 22, draw: ironworks, emitters: [{ x: 21, y: -12, kind: 'fire' }, { x: 21, y: 38, kind: 'fire' }] },
};
