/**
 * Bespoke neutral map features (flat MiniWorld-style pixel art): the gold mine.
 *
 * Draw functions work in canvas pixels; `F` is the y of the footprint's top row
 * (= the hero's `top`), so `F + n` is n pixels into the footprint.
 */
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2 } from '../Pix';

// hero.ts imports this module, so mirror the pack palette here rather than importing it.
const INK = 0x171717;
// rock, crevice → lit: cool in the shade, warm where the light lands (docs/ART-DIRECTION.md)
export const ROCK = [0x1f2124, 0x33363a, 0x4b4c4c, 0x67635c, 0x857d70, 0xa59a86];
// gold ore, saturated enough that weathering keeps it (weather.ts greys warm tones under s 0.7),
// and green enough that the team swap (mw.ts toCyan) doesn't take it for red paint
export const ORE = [0x6a4c10, 0xb07c18, 0xe0a830, 0xffe070, 0xfff4c8];
// timber already weathered grey-brown, dark → light
export const TIMBER = [0x2e2219, 0x4a3624, 0x6a4e36, 0x8a6a48];
const VOID = 0x140f0c;
const EARTH = [0x2e2418, 0x3e3020, 0x54422c];
const IRON = [0x26282c, 0x44474c, 0x6c7076];
const MOSS = [0x2e3a24, 0x3c4a2e];

function hero(size: number, top: number, fn: (p: Pix, F: number, S: number) => void): Hero {
  return {
    top,
    draw: () => {
      const S = size * 16;
      const p = new Pix(S, S + top);
      fn(p, top, S);
      return p;
    },
  };
}

/** Draw on a fresh layer, ring it in ink, and stack it onto `p`. */
function layer(p: Pix, fn: (q: Pix) => void, ink = true) {
  const q = new Pix(p.w, p.h);
  fn(q);
  if (ink) q.outline(INK);
  p.blit(q, 0, 0);
}

/** A boulder: centre, radii, and a seed for its broken outline. */
export type Boulder = [cx: number, cy: number, rx: number, ry: number, seed: number];

// light from the upper left and a little toward the viewer
const LX = -0.55,
  LY = -0.62,
  LZ = 0.56;

/**
 * A heap of boulders lit as one mass. Each boulder is an irregular many-sided stone shaded by
 * its own curvature, broken into flat facets (each facet takes the light of its centre), so the
 * mound reads as solid rock under one light rather than a slab with scratches. Later boulders sit
 * in front: where one overlaps another, the one behind falls into a crevice line. The silhouette
 * is inked; the foot sinks a step into shade.
 */
export function rockHeap(p: Pix, boulders: Boulder[], bias = 0, edge = INK, small = false) {
  const q = new Pix(p.w, p.h);
  // the heap as one dome: its right and lower flanks fall into shade whatever each stone does
  const X0 = Math.min(...boulders.map((b) => b[0] - b[2])),
    X1 = Math.max(...boulders.map((b) => b[0] + b[2])),
    Y0 = Math.min(...boulders.map((b) => b[1] - b[3])),
    Y1 = Math.max(...boulders.map((b) => b[1] + b[3]));
  const mass = (x: number, y: number) => {
    const nx = ((x - (X0 + X1) / 2) / (X1 - X0)) * 2,
      ny = ((y - (Y0 + Y1 * 2) / 3) / (Y1 - Y0)) * 2;
    return nx * LX + ny * LY;
  };
  const owner = new Int16Array(p.w * p.h).fill(-1);
  boulders.forEach(([cx, cy, rx, ry, seed], bi) => {
    // a broken outline: 9 corners at jittered radii
    const pts: [number, number][] = [];
    for (let i = 0; i < 9; i++) {
      const a = ((i + hash2(i, 1, seed) * 0.5) / 9) * Math.PI * 2;
      // the upper corners jut further: crags, not loaves
      const up = Math.sin(a) < -0.3 ? 0.12 : 0;
      const k = 0.8 + hash2(i, 2, seed) * (0.28 + up);
      pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
    }
    // facet centres scattered over the stone, about one per 20 px
    const n = Math.max(3, Math.round((rx * ry) / 20));
    const fac: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = hash2(i, 3, seed) * Math.PI * 2,
        r = Math.sqrt(hash2(i, 4, seed)) * 0.9;
      fac.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
    }
    const shade = (x: number, y: number) => {
      const nx = (x - cx) / rx,
        ny = (y - cy) / ry;
      const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
      const l = Math.hypot(nx, ny, nz);
      return (nx * LX + ny * LY + nz * LZ) / l;
    };
    q.poly(pts, (x, y) => {
      let best = 0,
        bd = 1e9;
      for (let i = 0; i < fac.length; i++) {
        const d = (x - fac[i][0]) ** 2 + ((y - fac[i][1]) * 1.3) ** 2;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      // (a field stone has room for only two or three facets: weighted like a big heap, each split
      // into a pale and a dark half and read as an open book)
      const v = small ? shade(fac[best][0], fac[best][1]) * 0.2 + shade(x, y) * 0.6 + mass(x, y) * 0.35 + bias : shade(fac[best][0], fac[best][1]) * 0.5 + shade(x, y) * 0.25 + mass(x, y) * 0.45 + bias;
      const t = v > 0.72 ? 5 : v > 0.5 ? 4 : v > 0.26 ? 3 : v > 0.02 ? 2 : 1;
      owner[y * p.w + x] = bi;
      return ROCK[t];
    });
  });
  // crevices: a stone's pixels touching a stone in front of it drop to the darkest step;
  // the front stone's top edge catches the light a step brighter
  const o = q.clone();
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      const me = owner[y * q.w + x];
      if (me < 0) continue;
      const at = (dx: number, dy: number) => (q.inside(x + dx, y + dy) ? owner[(y + dy) * q.w + x + dx] : -1);
      const t = ROCK.indexOf(q.col(x, y));
      // a stone in front casts its crevice up and to the right of it (the light is upper left);
      // on its lit left side the stone behind only steps down
      if (at(0, 1) > me || at(-1, 0) > me) o.set(x, y, small ? ROCK[Math.max(1, t - 1)] : ROCK[0]);
      else if (at(1, 0) > me) o.set(x, y, ROCK[Math.max(1, t - 2)]);
      else if (at(0, -1) >= 0 && at(0, -1) < me && t < 5) o.set(x, y, ROCK[t + 1]);
      // the foot of the heap sinks into shade
      else if (!q.has(x, y + 1) || !q.has(x, y + 2)) o.set(x, y, ROCK[Math.min(1, t)]);
    }
  o.outline(edge);
  p.blit(o, 0, 0);
}

/** Is this pixel lit (upper-left facing) rock? Ore and moss settle on those. */
const litRock = (p: Pix, x: number, y: number) => p.has(x, y) && ROCK.indexOf(p.col(x, y)) >= 3;
const isRock = (p: Pix, x: number, y: number) => p.has(x, y) && ROCK.indexOf(p.col(x, y)) >= 1;

/**
 * A pocket of gold ore showing through the rock: a chunky lump, lit on its upper left, set in
 * a dark socket, with a white glint. Only paints over rock.
 */
export function ore(p: Pix, x: number, y: number, big = false) {
  const rows = big ? ['.hl.', 'hllm', 'lmmd', '.dd.'] : ['hl.', 'lmd', '.d.'];
  const key: Record<string, number> = { h: ORE[3], l: ORE[2], m: ORE[1], d: ORE[0] };
  const w = rows[0].length;
  // the socket: a dark ring round the lump, on rock only
  for (let j = -1; j <= rows.length; j++)
    for (let i = -1; i <= w; i++) {
      const r = rows[j]?.[i];
      if (r && r !== '.') continue;
      const near = [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dy]) => (rows[j + dy]?.[i + dx] ?? '.') !== '.');
      if (near && isRock(p, x + i, y + j) && j >= 0) p.set(x + i, y + j, ROCK[0]);
    }
  rows.forEach((row, j) => [...row].forEach((c, i) => c !== '.' && p.set(x + i, y + j, key[c])));
  p.set(x, y + (big ? 1 : 0), ORE[4]);
}

/**
 * A seam of gold through the rock: a crack that wanders a pixel either way and swells now and
 * then, gold showing along it with the odd glint, and the ore bunched in a cluster toward its lower
 * end (lumps at every joint read as beads on a string).
 */
function seam(p: Pix, pts: [number, number][]) {
  let j = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i],
      [x1, y1] = pts[i + 1];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++, j++) {
      const wob = Math.round((hash2(j, x0, 61) - 0.5) * 1.6);
      const x = Math.round(x0 + ((x1 - x0) * k) / n) + wob,
        y = Math.round(y0 + ((y1 - y0) * k) / n);
      if (!isRock(p, x, y)) continue;
      if (isRock(p, x, y + 1)) p.set(x, y + 1, ROCK[0]);
      const h = hash2(j, y0, 62);
      p.set(x, y, h < 0.12 ? ORE[3] : h < 0.6 ? ORE[1] : ORE[0]);
      // the crack swells
      if (h > 0.75 && isRock(p, x + 1, y)) p.set(x + 1, y, ORE[1]);
    }
  }
  const [lx, ly] = pts[pts.length - 1];
  ore(p, lx - 1, ly - 1, true);
  ore(p, lx + 2, ly - 3);
  const [mx, my] = pts[Math.floor(pts.length / 2)];
  ore(p, mx - 1, my - 1);
}

/** Where a seam was cut out: a dark gouge along the polyline, chipped pale at its lip. */
function scar(p: Pix, pts: [number, number][]) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i],
      [x1, y1] = pts[i + 1];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) {
      const x = Math.round(x0 + ((x1 - x0) * k) / n),
        y = Math.round(y0 + ((y1 - y0) * k) / n);
      if (!isRock(p, x, y)) continue;
      p.set(x, y, ROCK[0]);
      if (isRock(p, x, y - 1)) p.set(x, y - 1, ROCK[4]);
    }
  }
}

/** A heap of ore on the ground: nuggets piled into a mound, lit on the upper left. */
export function orePile(p: Pix, cx: number, by: number, hw: number, h: number, seed: number) {
  layer(p, (q) =>
    q.ellipse(cx, by, hw, h, (x, y, nx, ny) => {
      if (y > by) return null;
      const v = -nx * 0.6 - ny * 0.8 + (hash2(x >> 1, y, seed) - 0.5) * 0.9;
      return v > 0.75 ? ORE[3] : v > 0.25 ? ORE[2] : v > -0.3 ? ORE[1] : ORE[0];
    }),
  );
  for (let i = 0; i < 3; i++) {
    const x = cx - hw + 1 + Math.floor(hash2(i, 5, seed) * (hw * 2 - 2)),
      y = by - 1 - Math.floor(hash2(i, 6, seed) * (h - 1));
    if (p.col(x, y) !== INK) p.set(x, y, ORE[4]);
  }
}

/** A loose stone of scree on the ground: lit top, dark foot, inked. */
function scree(p: Pix, x: number, y: number, w: number) {
  // (inked dark ovals read as tyres: chips of the heap's own lit stone, no ink, shadow on the ground)
  p.rect(x + 1, y + 2, w, 1, EARTH[0]);
  p.rect(x, y, w, 1, ROCK[5]);
  p.rect(x, y + 1, w, 1, ROCK[3]);
  p.set(x + w - 1, y + 1, ROCK[2]);
}

/** A squared timber, lit on its left (upright) or top (beam) face. */
function post(q: Pix, x: number, y: number, w: number, h: number, T = TIMBER) {
  q.rect(x, y, w, h, T[2]);
  if (w >= h) {
    q.rect(x, y, w, 1, T[3]);
    q.rect(x, y + h - 1, w, 1, T[1]);
  } else {
    q.rect(x, y, 1, h, T[3]);
    q.rect(x + w - 1, y, 1, h, T[1]);
  }
  // grain: a darker split now and then
  for (let k = 0; k < (w >= h ? w : h); k += 4) {
    const gx = w >= h ? x + k + 1 : x + 1,
      gy = w >= h ? y + 1 + (k & 1) : y + k + 2;
    if (gx < x + w - 1 && gy < y + h - 1) q.set(gx, gy, TIMBER[1]);
  }
}

/** A log's sawn end: a pale ring round a dark heart. */
function logEnd(p: Pix, x: number, y: number) {
  p.set(x, y, TIMBER[3]);
  p.set(x + 1, y, TIMBER[3]);
  p.set(x, y + 1, TIMBER[3]);
  p.set(x + 1, y + 1, TIMBER[1]);
}

// ---------------------------------------------------------------------------

/** The mound of a vein, shared by the raw mine and the mine works. */
const MINE_ROCK = (F: number): Boulder[] => [
  // the high back crag, one great stone, two lesser and a broken peak
  [28, F - 11, 7, 7, 11],
  [17, F - 8, 7, 7, 12],
  [23, F + 2, 18, 13, 1],
  [36, F - 1, 9, 10, 3],
  [10, F + 2, 9, 9, 2],
  // the shoulders behind the mouth
  [8, F + 18, 9, 12, 4],
  [40, F + 17, 8, 12, 5],
  // front boulders flanking the mouth, smaller toward the viewer
  [6, F + 33, 7, 8, 7],
  [42, F + 32, 6, 8, 8],
  [13, F + 39, 5, 4, 9],
  [36, F + 40, 5, 4, 10],
];
/**
 * A gold vein: a heap of rock round a timbered mine mouth that glows with gold inside, ore
 * showing through the stone, a trodden apron and scree at its foot. `worked` leaves the apron
 * clear for the mine works' rails and cart.
 */
/** How much is left in a vein: rich, running thin, or worked out. */
export type Vein = 'rich' | 'thin' | 'spent';

/** Dressed limestone, for a portal cut by masons (the Wellwrought's Sluice Works). */
const DRESSED = [0x3e392f, 0x5a5346, 0x7a7262, 0x958b76];

export function goldMine(p: Pix, F: number, S: number, worked = false, vein: Vein = 'rich', stone = false) {
  const PT = stone ? DRESSED : TIMBER;
  void S;
  const spent = vein === 'spent',
    thin = vein === 'thin';
  // trodden apron and ruts at the mouth (no ink: it is ground)
  p.ellipse(24, F + 42, 16, 5, (x, y) => {
    const v = hash2(x, y, 4);
    return v < 0.18 ? EARTH[0] : v < 0.7 ? EARTH[1] : EARTH[2];
  });

  rockHeap(p, MINE_ROCK(F));

  // moss in the north-facing crevices, a little grass on the lit tops
  for (const [x, y] of [[6, F + 6], [40, F + 5], [20, F - 13], [30, F + 1]] as const)
    for (let i = 0; i < 3; i++) if (litRock(p, x + i, y)) p.set(x + i, y, MOSS[(i + x) & 1]);

  // ore showing through the stone: a seam running down the crag to the mouth, and pockets beside it
  // (single pockets spread evenly over the face read as rivets: the gold runs in seams)
  const seams: [number, number][][] = [
    [[30, F - 14], [26, F - 8], [22, F - 4], [19, F + 2]],
    [[5, F + 6], [9, F + 10], [12, F + 15]],
    [[42, F + 8], [38, F + 12], [36, F + 16]],
  ];
  // a thin vein keeps one seam; a spent one shows only the scars where the seams were cut out
  if (spent) for (const sm of seams) scar(p, sm);
  else seams.forEach((sm, i) => (thin && i > 0 ? scar(p, sm) : seam(p, sm)));
  // the mouth: a dark adit cut into the heap, the light of the gold deep inside
  const mx = 17,
    my = F + 17,
    mw = 14,
    mh = 24;
  for (let y = my; y < my + mh; y++)
    for (let x = mx; x < mx + mw; x++) {
      const t = (y - my) / mh;
      // the far end is a warm glow low down, ringed by darkness
      const dx = Math.abs(x + 0.5 - (mx + mw / 2)) / (mw / 2);
      const g = t - dx * 0.35 + (hash2(x, y, 11) - 0.5) * 0.12;
      // (thin: the glow sinks lower and dimmer; spent: no light at all)
      const k = spent ? -1 : thin ? g - 0.14 : g;
      p.set(x, y, k > 0.86 ? ORE[1] : k > 0.72 ? ORE[0] : k > 0.58 ? 0x3a2410 : k > 0.44 ? 0x24170c : VOID);
    }
  // the receding props of the gallery, lit from below
  layer(
    p,
    (q) => {
      q.rect(mx + 3, my + 6, 1, mh - 9, TIMBER[1]);
      q.rect(mx + mw - 4, my + 6, 1, mh - 9, TIMBER[1]);
      q.rect(mx + 3, my + 5, mw - 6, 1, TIMBER[1]);
    },
    false,
  );
  for (const y of [my + mh - 5, my + mh - 4]) {
    p.set(mx + 3, y, ORE[0]);
    p.set(mx + mw - 4, y, ORE[0]);
  }
  // gold heaped at the far end (a few lumps when thin), and the lamp that lights it
  if (!spent) {
    for (const [x, y, c] of [[mx + 5, my + mh - 3, ORE[2]], [mx + 6, my + mh - 4, ORE[3]], [mx + 7, my + mh - 3, ORE[2]], [mx + 8, my + mh - 3, ORE[1]], [mx + 7, my + mh - 5, ORE[4]], [mx + 9, my + mh - 2, ORE[2]]] as const)
      if (!thin || x < mx + 7) p.set(x, y, c);
    p.set(mx + 8, my + 9, 0xe0a048);
    p.set(mx + 8, my + 10, 0xfff0b0);
  }

  // the portal: two heavy posts and a lintel of logs, cut ends showing
  layer(p, (q) => {
    post(q, mx - 3, my - 1, 4, mh + 1, PT);
    post(q, mx + mw - 1, my - 1, 4, mh + 1, PT);
  });
  if (spent) {
    // the lintel has dropped at its right end onto a cracked post, the mouth half choked with
    // fallen props and spoil
    layer(p, (q) => {
      for (let i = 0; i < mw + 10; i++) {
        const y = my - 5 + Math.round((i / (mw + 9)) * 7);
        q.rect(mx - 5 + i, y, 1, 4, i % 4 === 0 ? TIMBER[1] : TIMBER[2]);
        q.set(mx - 5 + i, y, TIMBER[3]);
      }
    });
    layer(p, (q) => {
      q.line(mx + 2, my + mh - 2, mx + mw - 3, my + mh - 9, TIMBER[2]);
      q.line(mx + 4, my + mh - 8, mx + mw - 2, my + mh - 3, TIMBER[1]);
    });
    rockHeap(p, [[mx + 4, my + mh - 3, 5, 4, 51], [mx + mw - 4, my + mh - 2, 5, 3.5, 52], [mx + 7, my + mh - 6, 3, 2.5, 56]], 0.2);
  } else {
    layer(p, (q) => {
      post(q, mx - 5, my - 5, mw + 10, 5, PT);
    });
    if (stone) p.rect(mx + mw / 2 - 1, my - 5, 2, 5, DRESSED[3]);
    else {
      logEnd(p, mx - 4, my - 4);
      logEnd(p, mx + mw + 2, my - 4);
    }
  }
  // the posts' inner faces in shadow, so the frame has depth
  p.rect(mx, my, 1, mh - (spent ? 4 : 0), TIMBER[0]);
  p.rect(mx + mw - 1, my, 1, mh - (spent ? 4 : 0), TIMBER[0]);
  if (!spent) p.rect(mx, my, mw, 1, TIMBER[0]);
  // iron spikes in the lintel
  p.set(mx - 1, my - 3, IRON[2]);
  p.set(mx + mw, my - 3, IRON[2]);

  // a lantern hung from the lintel's left end
  const lx = mx - 3,
    ly = my;
  // (spent: the lamp is out)
  layer(p, (q) => {
    q.rect(lx, ly + 1, 3, 1, IRON[1]);
    q.rect(lx, ly + 2, 3, 3, spent ? IRON[0] : 0xe0a048);
    q.rect(lx, ly + 5, 3, 1, IRON[1]);
  });
  if (!spent) p.set(lx + 1, ly + 3, 0xfff0b0);
  p.set(lx, ly, INK);

  // scree at the foot of the heap
  for (const [x, y, w] of [[2, F + 42, 3], [6, F + 44, 2], [43, F + 42, 3], [40, F + 45, 2], [14, F + 45, 2]] as const) scree(p, x, y, w);

  if (spent) {
    // spoil: a grey heap of waste rock tipped out on the apron, nothing worth carrying in it
    rockHeap(p, [[36, F + 43, 6, 3, 53], [31, F + 44, 4, 2, 54], [40, F + 45, 3, 2, 55]], -0.05);
    return;
  }
  if (worked || thin) return;
  // the ore by the mouth already comes out in neat loads: bars stacked three and two, shadowed on the apron
  p.rect(30, F + 46, 16, 1, EARTH[0]);
  for (const [x, y] of [[31, 44], [36, 44], [41, 44], [33, 41], [38, 41], [36, 38]]) ingot(p, x, F + y);
  layer(p, (q) => {
    q.line(11, F + 44, 14, F + 39, TIMBER[2]);
    q.rect(12, F + 38, 4, 1, IRON[2]);
    q.set(11, F + 39, IRON[1]);
  });
}

/** One gold bar, 4×2, its top lit, inked on its own so a stack reads bar by bar. */
function ingot(p: Pix, x: number, y: number) {
  layer(p, (q) => {
    q.rect(x, y, 4, 1, ORE[3]);
    q.rect(x, y + 1, 4, 1, ORE[2]);
    q.set(x, y, ORE[4]);
    q.set(x + 3, y + 1, ORE[1]);
  });
}

/** The gold mine drawn for a vein in a given state (the `thin` and `spent` stages); a Bright Seam keeps its streak while thin. */
export function goldMineVein(vein: Vein, bright = false): Pix {
  const p = new Pix(48, 48 + 18);
  goldMine(p, 18, 48, false, vein);
  if (bright && vein !== 'spent') seamStreak(p);
  return p;
}

export const NEUTRAL_HERO: Partial<Record<BuildingKey, Hero>> = {
  goldmine: hero(3, 18, goldMine),
};

// ---------------------------------------------------------------------------
// The Winterfold's homage features (docs/MAP-HOMAGES.md §6): placeholders while the art is paused, drawn so
// their rule readouts (a stone's holder, a heap's cracks, a seam's streak) read at a glance.

const SNOW = [0x8e98a4, 0xb8c2cc, 0xdde4ea];
const FROST = [0xc8d8e6, 0xeef4fa];
// team placeholder ramp (swapped for the holder's colours at bake time)
const TK = [0xff00f0, 0xff00f1, 0xff00f2, 0xff00f3, 0xff00f4, 0xff00f5];

/** A Bright Seam: veins of raw gold streaked through the vein's rock, on rock only. */
function seamStreak(p: Pix) {
  for (const [x0, y0, x1, y1] of [[8, 8, 22, 20], [26, 4, 40, 16], [14, 22, 30, 30]] as const)
    for (let k = 0; k <= 16; k++) {
      const x = Math.round(x0 + ((x1 - x0) * k) / 16),
        y = Math.round(y0 + ((y1 - y0) * k) / 16 + (hash2(k, x0, 7) < 0.4 ? 1 : 0));
      if (isRock(p, x, y)) p.set(x, y, k % 3 ? ORE[3] : ORE[4]);
      if (isRock(p, x, y + 1)) p.set(x, y + 1, ORE[2]);
    }
}

/** A Watching Stone: a tall grey menhir, frost on its north face, in a ring of trampled snow; held, it wears its holder's colour. */
function watchStone(held: boolean) {
  return (p: Pix, F: number) => {
    p.ellipse(8, F + 12, 7, 3, (x, y) => (hash2(x, y, 9) < 0.3 ? SNOW[0] : SNOW[1]));
    layer(p, (q) => {
      q.poly([[4, F + 13], [3, F - 8], [6, F - 18], [9, F - 19], [12, F - 9], [12, F + 13]], (x, y) => {
        const v = (x - 4) / 8 + hash2(x, y, 5) * 0.2;
        return v < 0.35 ? ROCK[4] : v < 0.7 ? ROCK[3] : ROCK[2];
      });
      // frost on its north face (the top and the upper left)
      for (let y = F - 19; y < F - 6; y++)
        for (let x = 3; x < 13; x++) if (q.has(x, y) && (!q.has(x, y - 1) || !q.has(x - 1, y)) && hash2(x, y, 6) < 0.8) q.set(x, y, FROST[y < F - 14 ? 1 : 0]);
      if (!held) return;
      // the holder's sash round its middle, and a pennant at its head
      for (let y = F - 4; y < F; y++) for (let x = 3; x < 13; x++) if (q.has(x, y)) q.set(x, y, TK[y === F - 4 ? 5 : x < 7 ? 4 : 3]);
      q.rect(12, F - 17, 1, 9, ROCK[1]);
      for (let j = 0; j < 4; j++) q.rect(13, F - 17 + j, j === 3 ? 1 : 3 - (j >> 1), 1, TK[j === 0 ? 5 : 3]);
    });
  };
}

/** The boulders heaped across a Rockfall's slot. */
const HEAP: Boulder[] = [
  [16, 30, 12, 10, 71],
  [44, 28, 13, 11, 72],
  [30, 18, 12, 10, 73],
  [10, 50, 9, 8, 74],
  [52, 50, 10, 8, 75],
  [31, 46, 15, 12, 76],
];

/** A Rockfall: boulders snowed over, cracked wider the more it is beaten (`cracks` 0 to 2). */
function rockfall(cracks: number) {
  return (p: Pix, F: number) => {
    rockHeap(p, HEAP.map(([x, y, rx, ry, seed]) => [x, F + y - 10, rx, ry, seed] as Boulder));
    // snow on the tops of the stones
    const tops: [number, number][] = [];
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (litRock(p, x, y) && !isRock(p, x, y - 1)) tops.push([x, y]);
    for (const [x, y] of tops) for (let d = 0; d < 2; d++) if (isRock(p, x, y + d)) p.set(x, y + d, SNOW[2 - d]);
    // the cracks: one line at a third down, three and wider at two thirds
    const lines: [number, number, number, number][] = [[8, F + 18, 56, F + 34], [20, F + 4, 36, F + 50], [44, F + 10, 30, F + 44]];
    for (let c = 0; c < (cracks === 0 ? 0 : cracks === 1 ? 1 : 3); c++) {
      const [x0, y0, x1, y1] = lines[c];
      for (let k = 0; k <= 48; k++) {
        const x = Math.round(x0 + ((x1 - x0) * k) / 48 + (hash2(k >> 2, c, 3) - 0.5) * 3),
          y = Math.round(y0 + ((y1 - y0) * k) / 48);
        for (let w = 0; w <= cracks; w++) if (isRock(p, x + w, y)) p.set(x + w, y, w < cracks ? INK : ROCK[0]);
      }
    }
  };
}

/** A map feature's look by its state (render/Looks.ts `linksOf`): a held stone, a heap's cracks, a Bright Seam. */
export function featureHero(k: BuildingKey, links: number): Hero | null {
  if (k === 'watchstone') return hero(1, 22, watchStone(links > 0));
  if (k === 'rocks') return hero(4, 10, rockfall(links));
  if (k === 'goldmine' && links)
    return hero(3, 18, (p, F, S) => {
      goldMine(p, F, S);
      seamStreak(p);
    });
  return null;
}
