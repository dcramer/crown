/**
 * Bespoke farm and wall sprites in the same flat MiniWorld style as the Crown and Horn
 * building sets: the pack's palette only, one lit row and one shade row per surface,
 * 1px ink outlines, every mass drawn on its own layer and stacked back to front.
 *
 * Farms come in three variants per faction so a field of them doesn't tile. Walls are
 * 1×1 pieces: a pillar in the centre with runs out to each linked edge (N=1 E=2 S=4
 * W=8); every run is patterned in world-aligned periods that divide 16, so neighbours
 * meet seamlessly in any combination.
 */
import { flipX } from '../mw';
import { feedsFour } from './gags';
import { HEARTH_DARK } from './horn';
import { wildWall } from './hedge';
import { rimeWall } from './rime';
import type { Faction } from '../../core/defs';
import { Pix, hash2 } from '../Pix';

/** Pixels the farm art rises above its 32×32 footprint. */
export const FARM_TOP = 10;
/** Pixels a wall piece rises above its 16×16 footprint. */
export const WALL_TOP = 2;

// ---------------------------------------------------------------------------
// palette (the pack's colours only)

const K = 0x171717; // ink
const W = 0xf4f4f4;
const S3 = 0xd8d8d8;
const S2 = 0xb1b1b1;
const S1 = 0x818181;
const S0 = 0x515151;
const T1 = 0xd3a061; // wood / straw
const T2 = 0xbc8b4d;
const T3 = 0x93674d;
const T4 = 0x99703b; // dirt
const T5 = 0x50391c; // mud / shadow
const GL = 0xe8c560; // gold, ripe wheat, lit straw
// crop greens, muted (the pack's were candy bright)
const G0 = 0xa4b46a;
const G1 = 0x8ea25a;
const G2 = 0x5e7040;
const G3 = 0x44522e;
// ripe straw, kept under weather.ts's timber saturation band so it stays straw, not mud
const STRAW = [0x50462e, 0x6a6048, 0x948a6c, 0xc4b68e];
/**
 * Ripe wheat, lit → shade: muted gold, saturated just past weather.ts's timber band so it stays gold
 * (paler, under the band, it read as bare straw).
 */
const WHEAT = [0xb49634, 0x8c7228, 0x5e4a1e];
// team reds (swapped for the other team)
const R = 0xbc4e4e;
const RD = 0xa43434;
const RL = 0xd8746a;
const RX = 0x7a2424;

// ---------------------------------------------------------------------------
// kit

/** Draw on a fresh layer, outline it in ink, and stack it onto `p`. */
function layer(p: Pix, f: (l: Pix) => void, outline = true) {
  const l = new Pix(p.w, p.h);
  f(l);
  if (outline) l.outline(K);
  p.blit(l, 0, 0);
}

/** Filled rectangle with a 1px ink outline. */
function box(p: Pix, x: number, y: number, w: number, h: number, fill: number) {
  p.rect(x, y, w, h, fill);
  p.rect(x, y, w, 1, K);
  p.rect(x, y + h - 1, w, 1, K);
  p.rect(x, y, 1, h, K);
  p.rect(x + w - 1, y, 1, h, K);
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

/** A small sprite drawn at the origin of its own canvas, then stacked (optionally mirrored). */
function sprite(p: Pix, x: number, y: number, w: number, h: number, f: (l: Pix) => void, flip = false) {
  const l = new Pix(w, h);
  f(l);
  l.outline(K);
  p.blit(l, x, y, flip);
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

// ---------------------------------------------------------------------------
// crown farm

/** Tiled team roof seen from the front: a narrow dark back slope over a coursed front slope. */
function tiles(p: Pix, x: number, y: number, w: number, h: number) {
  layer(p, (q) => {
    const ridge = y + Math.round(h * 0.3);
    for (let yy = y; yy < y + h; yy++) {
      const inset = yy < ridge ? Math.ceil((ridge - yy) * 0.7) : 0;
      for (let xx = x + inset; xx < x + w - inset; xx++) {
        let c: number;
        if (yy < ridge) c = (ridge - yy) % 3 === 0 ? RX : RD;
        else if (yy === ridge) c = RL;
        else {
          const r = (yy - ridge - 1) % 3,
            course = ((yy - ridge - 1) / 3) | 0;
          const off = (course & 1) * 2;
          c = r === 2 ? RD : R;
          if (r === 0 && (xx + off) % 4 !== 0) c = RL;
          if (r !== 2 && (xx + off) % 4 === 0) c = RD;
          if (xx === x + w - 1 || xx === x + w - 2) c = r === 2 ? RX : RD;
        }
        q.set(xx, yy, c);
      }
    }
    q.rect(x, y + h - 1, w, 1, RX);
  });
}

/** Thatched roof: the same massing as `tiles`, in combed straw with a rounded, heavy eave. */
function thatch(p: Pix, x: number, y: number, w: number, h: number) {
  layer(p, (q) => {
    const ridge = y + Math.round(h * 0.3);
    for (let yy = y; yy < y + h; yy++) {
      let inset = yy < ridge ? Math.ceil((ridge - yy) * 0.7) : 0;
      if (yy >= y + h - 2) inset = yy === y + h - 1 ? 1 : 0; // rounded eave corners
      for (let xx = x + inset; xx < x + w - inset; xx++) {
        let c: number;
        if (yy < ridge) c = (xx + yy) % 3 === 0 ? T3 : T2;
        else if (yy === ridge || yy === ridge + 1) c = yy === ridge ? T3 : T2; // bound ridge
        else {
          // combed straw: vertical streaks, lit near the top, a thick shaded eave
          const streak = hash2(xx, (yy - ridge) >> 2, 11);
          c = T1;
          if (streak < 0.22) c = T2;
          else if (streak > 0.8) c = GL;
          if (yy === ridge + 2) c = GL;
          if (yy >= y + h - 3) c = (xx + yy) % 2 === 0 ? T2 : T3;
          if (yy === y + h - 1) c = T4;
          if (xx >= x + w - 2 - inset) c = c === GL ? T1 : T2;
        }
        q.set(xx, yy, c);
      }
    }
    // ridge pegs
    for (let xx = x + 3; xx < x + w - 3; xx += 4) q.set(xx, ridge, T5);
  });
}

/** Timber-framed plaster: posts, a rail and braces over white infill. */
function timber(p: Pix, x: number, y: number, w: number, h: number, bay = 6) {
  box(p, x, y, w, h, W);
  p.rect(x + 1, y + h - 2, w - 2, 1, S2);
  p.rect(x + 1, y + 1, w - 2, 1, T3);
  const mid = y + Math.floor(h / 2);
  p.rect(x + 1, mid, w - 2, 1, T3);
  for (let xx = x + 1; xx < x + w - 1; xx += bay) {
    p.rect(xx, y + 1, 1, h - 2, T3);
    if (xx + bay < x + w - 1) p.line(xx, mid + 1, Math.min(x + w - 2, xx + bay - 1), y + h - 3, T3);
  }
  p.rect(x + w - 2, y + 1, 1, h - 2, T3);
}

/** Fieldstone footing under the cottage walls. */
function sill(p: Pix, x: number, y: number, w: number) {
  box(p, x, y, w, 4, S2);
  p.rect(x + 1, y + 1, w - 2, 1, S3);
  p.rect(x + 1, y + 2, w - 2, 1, S1);
  for (let xx = x + 3; xx < x + w - 1; xx += 4) p.set(xx, y + 1, S1);
}

function chimney(p: Pix, x: number, y: number, h: number) {
  box(p, x, y + 2, 4, h - 2, S2);
  p.rect(x + 1, y + 3, 1, h - 4, S3);
  p.rect(x + 2, y + 3, 1, h - 4, S1);
  box(p, x - 1, y, 6, 3, S1);
  p.rect(x, y + 1, 4, 1, S0);
}

function window(p: Pix, x: number, y: number, lit: boolean, shutters = false) {
  if (shutters) {
    // (plain timber: team shutters and a team door on every cottage was a toy town)
    box(p, x - 2, y, 3, 5, T3);
    p.set(x - 1, y + 1, T2);
    box(p, x + 3, y, 3, 5, T3);
    p.set(x + 4, y + 3, T5);
  }
  box(p, x, y, 4, 5, lit ? GL : S0);
  p.set(x + 1, y + 1, lit ? W : S1);
  p.rect(x + 1, y + 3, 2, 1, lit ? T1 : K);
}

function plankDoor(p: Pix, x: number, y: number, w: number, h: number, team = false) {
  box(p, x, y, w, h, team ? R : T2);
  p.rect(x + 1, y + 1, w - 2, 1, team ? RD : T3);
  for (let xx = x + 2; xx < x + w - 1; xx += 2) p.rect(xx, y + 2, 1, h - 3, team ? RD : T3);
  p.set(x + w - 2, y + Math.floor(h / 2), GL);
}

/** The farmhouse: timber walls on a stone sill under a tiled team roof or thatch. */
function cottage(p: Pix, x: number, w: number, roofKind: 'tile' | 'thatch', door: 'left' | 'right', chim: number) {
  const F = FARM_TOP;
  if (roofKind === 'tile') tiles(p, x, 3, w, 14);
  else thatch(p, x - 1, 2, w + 2, 16);
  chimney(p, x + chim, 0, 6);
  timber(p, x + 1, F + 5, w - 2, 9, 5);
  sill(p, x + 1, F + 13, w - 2);
  const dx = door === 'left' ? x + 3 : x + w - 9;
  // (soldier-sized, under a lintel beam: at 6×10 a knight stood as tall as the eaves)
  plankDoor(p, dx, F + 3, 7, 14, roofKind === 'thatch');
  p.rect(dx - 1, F + 2, 9, 1, T3);
  box(p, dx - 1, F + 16, 8, 2, S2);
  const wx = door === 'left' ? x + w - 8 : x + 4;
  window(p, wx, F + 7, true, roofKind === 'thatch');
}

/**
 * A tilled plot seen from above. Wheat and young crops stand in rows across the plot, each a ragged lit
 * crest over a shaded body with a dark furrow between; cabbages are round heads in furrows.
 * (drills running away from the eye, pale and leaning, read as a scribbled fence)
 */
function field(p: Pix, x: number, y: number, w: number, h: number, crop: 'wheat' | 'green' | 'cabbage', seed = 1) {
  if (crop === 'cabbage') {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) p.set(xx, yy, (yy - y) % 4 === 0 ? T5 : (yy - y) % 4 === 1 ? T3 : T4);
    for (let yy = y + 1; yy + 4 <= y + h; yy += 4)
      for (let xx = x + (((yy - y) / 4) & 1) * 2; xx + 4 <= x + w + 1; xx += 5) cabbage(p, xx, yy);
    return;
  }
  const [lit, mid, dk] = crop === 'wheat' ? WHEAT : [G0, G1, G2];
  for (let yy = y; yy < y + h; yy++) {
    const r = (yy - y) % 4;
    for (let xx = x; xx < x + w; xx++) {
      const n = hash2(xx, yy, seed);
      // the crest: ears catching the light, a gap here and there; the body, shading down; the furrow, a stalk in it
      let c = r === 0 ? (n < 0.1 ? T5 : n < 0.35 ? mid : lit) : r === 1 ? (n < 0.2 ? lit : mid) : r === 2 ? (n < 0.3 ? mid : dk) : n < 0.15 ? dk : T5;
      // a young crop grows in clumps, not a solid band (solid green rows in a narrow plot read as a ladder)
      if (crop === 'green' && r < 3 && hash2(xx >> 1, (yy - y) >> 2, seed + 3) < 0.35) c = r === 2 ? T5 : T3;
      // the plot's ends ragged, not ruled
      if ((xx === x || xx === x + w - 1) && n < 0.5) c = T5;
      p.set(xx, yy, c);
    }
  }
}

function cabbage(p: Pix, x: number, y: number) {
  p.stamp(x, y, ['.ddd.', 'dabad', 'dbbcd', '.dcd.'], { d: T5, a: G1, b: G2, c: G3 });
}

/** Split-rail fence along a row: posts every 5px with ink caps. */
function fenceH(p: Pix, x: number, y: number, w: number) {
  // (inked all round, the fence was a black bar under every farm)
  layer(
    p,
    (l) => {
    // (a heavy double-rail fence read as a bench across the front)
    l.rect(x, y + 2, w, 1, T1);
    l.rect(x, y + 4, w, 1, T3);
    for (let xx = x; xx < x + w; xx += 4) {
      l.rect(xx, y + 1, 1, 5, T2);
      l.set(xx, y + 1, T1);
    }
    l.rect(x + w - 1, y + 1, 1, 5, T2);
    },
    false,
  );
}

/** A fence line running up the screen: a rail seen from above with posts every 5px. */
function fenceV(p: Pix, x: number, y: number, h: number) {
  layer(p, (l) => {
    l.rect(x, y, 1, h, T1);
    l.rect(x + 1, y, 1, h, T3);
    for (let yy = y; yy < y + h; yy += 5) {
      l.rect(x - 1, yy, 4, 3, T2);
      l.rect(x, yy, 2, 1, GL);
      l.rect(x - 1, yy + 2, 4, 1, T3);
    }
  });
}

/** A hay rick: a straw cone with a rounded cap, combed and bound with twine, lit on its upper left. */
function haystack(p: Pix, cx: number, by: number, w = 11, h = 8) {
  h += 2;
  layer(p, (l) => {
    for (let yy = by - h; yy < by; yy++) {
      const t = (yy - (by - h)) / h;
      // a rounded cap, then flanks that flare to the foot
      const hw = (w / 2) * (t < 0.3 ? Math.sqrt(t / 0.3) * 0.72 : 0.72 + (t - 0.3) * 0.4);
      for (let xx = Math.round(cx - hw); xx <= Math.round(cx + hw); xx++) {
        const u = (xx - cx) / Math.max(1, hw);
        let c = u < -0.35 || t < 0.18 ? STRAW[3] : u > 0.45 ? STRAW[1] : STRAW[2];
        if (hash2(xx, yy >> 1, 5) < 0.18) c = STRAW[1];
        if (yy === by - 1) c = STRAW[0];
        l.set(xx, yy, c);
      }
    }
  });
  // twine bands round the rick
  for (const t of [0.45, 0.75]) {
    const yy = Math.round(by - h + h * t);
    for (let xx = Math.round(cx - w / 2); xx <= Math.round(cx + w / 2); xx++) if (p.has(xx, yy) && p.col(xx, yy) !== K && p.col(xx - 1, yy) !== 0) p.set(xx, yy, STRAW[0]);
  }
}

/** Scarecrow: straw hat, sack face, a team-coloured coat on a crossbar. */
function scarecrow(p: Pix, x: number, y: number, flip = false) {
  sprite(
    p,
    x,
    y,
    11,
    16,
    (l) =>
      l.stamp(
        1,
        1,
        [
          '...yyy...',
          '..yYYyy..',
          '.yyyyyyy.',
          '...sSs...',
          '...ssd...',
          'h.rrRrr.h',
          'hrrrrrrdh',
          '...rrd...',
          '...rRd...',
          '...rrd...',
          '....p....',
          '....p....',
          '....p....',
          '....p....',
        ],
        { y: T1, Y: GL, s: T1, S: GL, d: RD, r: R, R: RL, h: GL, p: T3 },
      ),
    flip,
  );
  p.set(x + 4, y + 5, K);
  p.set(x + 6, y + 5, K);
}

/**
 * A Lionguard farm fills its plot: a farmhouse at the back, a fenced plot of crop rows beside it and a
 * broad field across the front. (Scattered hay, carts and cabbage patches read as clutter at play scale.)
 */
function crownFarm(v: number): Pix {
  const F = FARM_TOP;
  const p = new Pix(32, 32 + F);
  type Crop = 'wheat' | 'green' | 'cabbage' | 'tilled';
  // house on the right?, roof, side plot; the front field is always ripe wheat, the farm's sign at a glance
  // (a young green crop there sank into the grass)
  const plan: [boolean, 'tile' | 'thatch', Crop][] = [
    [false, 'tile', 'green'],
    [true, 'thatch', 'cabbage'],
    [false, 'thatch', 'wheat'],
    [true, 'tile', 'tilled'],
    [false, 'thatch', 'green'],
    [true, 'tile', 'cabbage'],
  ];
  const [right, roof, side] = plan[v];
  const hx = right ? 11 : 0,
    sx = right ? 1 : 22;
  if (side === 'tilled') tilled(p, sx, F + 1, 9, 17);
  else field(p, sx, F + 1, 9, 17, side, v * 2 + 1);
  field(p, 1, F + 19, 30, 11, 'wheat', v * 2 + 2);
  fenceV(p, right ? 10 : 21, F, 19);
  fenceH(p, sx - 1, F + 17, 11);
  cottage(p, hx, 21, roof, right ? 'left' : 'right', right ? 15 : 3);
  if (v === 1) scarecrow(p, 0, F + 1);
  if (v === 3) handcart(p, 20, F + 22);
  if (v === 4) haystack(p, 27, F + 15, 9, 7);
  fenceH(p, 0, F + 30, 32);
  return p;
}

/** A two-wheeled handcart, shafts down, a load of sacks in its bed. */
function handcart(p: Pix, x: number, y: number) {
  layer(p, (l) => {
    l.rect(x, y, 9, 4, T2);
    l.rect(x, y, 9, 1, T1);
    l.rect(x + 1, y - 2, 3, 2, S2);
    l.rect(x + 4, y - 2, 3, 2, S1);
    l.line(x + 9, y + 2, x + 12, y + 4, T3);
    l.ellipse(x + 3, y + 5, 2, 2, T3);
    l.set(x + 3, y + 5, T1);
  });
}

// ---------------------------------------------------------------------------
// horn goat pen

/** A bulging hide dome: stitched seams, mottled skins, lit crown and a dark hem. */
function hideDome(p: Pix, cx: number, y: number, hw: number, h: number, seed = 1) {
  layer(p, (l) => {
    for (let j = 0; j < h; j++) {
      const t = Math.min(1, ((j + 0.5) / h) * 1.8);
      const half = Math.max(0.5, hw * Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t))));
      for (let i = Math.round(cx - half); i < Math.round(cx + half); i++) l.set(i, y + j, R);
    }
    for (let yy = y; yy < y + h; yy++)
      for (let x = 0; x < l.w; x++) if (l.col(x, yy) === R && x < cx - 1 && yy < y + h * 0.7 && hash2(x >> 1, yy >> 1, seed) < 0.22) l.set(x, yy, RL);
    // one stitched seam, curved like a latitude
    const s = y + Math.round(h * 0.5);
    for (let x = Math.round(cx - hw) + 1; x < cx + hw - 1; x++) {
      const nx = (x - cx) / hw;
      const yy = s + Math.round(2 * (1 - nx * nx));
      if (l.has(x, yy) && l.has(x, yy - 1)) {
        l.set(x, yy, RD);
        if (x % 3 === 0) l.set(x, yy - 1, RL);
      }
    }
    edges(l, R, RL, RD);
    edges(l, RL, null, RD);
    for (let x = 0; x < l.w; x++) if (l.has(x, y + h - 1)) l.set(x, y + h - 1, RX);
  });
}

/**
 * Pale hide and dark wood for the goat pen, under weather.ts's timber band so they stay as drawn: the pen was
 * all one weathered brown, its floor, fence, hut and goat lost in each other.
 */
const PEN_HIDE = [0x5e5446, 0x7e725e, 0xa89a7e, 0xc4b494];
const PEN_WOOD = [0x2e2418, 0x4a3a2a, 0x64503a, 0xa89a80];
const PEN_FLOOR = [0x6c6250, 0x8a7e66, 0xaea486];

/** The hut's wall of stretched hides, lit from the left, sewn in panels, a shaded foot. */
function hideWall(l: Pix, x: number, y: number, w: number, h: number) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let c = i < 2 ? PEN_HIDE[3] : i >= w - 2 ? PEN_HIDE[1] : PEN_HIDE[2];
      if ((i + 1) % 4 === 0 && i < w - 2) c = PEN_HIDE[1];
      if (j >= h - 2) c = PEN_HIDE[0];
      l.set(x + i, y + j, c);
    }
}

/** Dark round-topped doorway with a hide flap pulled aside. */
function doorway(p: Pix, x: number, y: number, w: number, h: number) {
  layer(p, (l) => {
    for (let j = 0; j < h; j++) {
      const inset = j === 0 ? 2 : j === 1 ? 1 : 0;
      // (the interior is marked as hearth-lit: it glows from inside at night, pixel/lighting.ts)
      for (let i = inset; i < w - inset; i++) l.set(x + i, y + j, j < 1 || i < 1 ? K : HEARTH_DARK);
    }
    for (let j = 1; j < h - 1; j++) for (let i = 0; i < Math.max(1, Math.floor((w * (h - j)) / h / 2.5)); i++) l.set(x + w - 1 - i, y + j, i === 0 ? PEN_HIDE[0] : j < 3 ? PEN_HIDE[2] : PEN_HIDE[1]);
  });
}

/** The herder's hut: a pale hide wall under a team hide dome, crossed poles through the smoke hole. */
function hut(p: Pix, x: number, w: number, seed: number) {
  const F = FARM_TOP;
  const cx = x + w / 2;
  layer(p, (l) => hideWall(l, x + 1, F + 2, w - 2, 11));
  // crossed poles through the smoke hole
  layer(p, (l) => {
    l.line(cx - 3, 2, cx - 1, 5, PEN_WOOD[2]);
    l.line(cx + 2, 2, cx, 5, PEN_WOOD[1]);
  });
  // (a squat dome: a tall one on a narrow hut read as a dark tower)
  hideDome(p, cx, 4, w / 2 + 1, 10, seed);
  layer(p, (l) => l.rect(Math.round(cx) - 2, 4, 4, 2, T5));
  // (a narrow door, so the pale hide shows either side: a door the hut's width left a dark box under the dome)
  doorway(p, Math.round(cx) - 2, F + 5, 5, 9);
}

/** Pen floor: pale trampled dust strewn with straw, a few hoof-churned patches, no ink so it sits on the grass. */
function penFloor(p: Pix, x: number, y: number, w: number, h: number, seed = 1) {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      const cx = Math.min(xx - x, x + w - 1 - xx),
        cy = Math.min(yy - y, y + h - 1 - yy);
      if (cx + cy < 2) continue;
      let c = PEN_FLOOR[1];
      const n = hash2(xx, yy, seed);
      if (n < 0.07) c = PEN_FLOOR[2];
      else if (n > 0.93 || hash2(xx >> 2, yy >> 1, seed + 1) < 0.16) c = PEN_FLOOR[0];
      p.set(xx, yy, c);
    }
}

/** Rough stake fence along a row: crooked sharpened stakes lashed to one bent rail. */
function stakeFence(p: Pix, x: number, y: number, w: number, seed = 1) {
  layer(p, (l) => {
    // the rail, bowing a pixel between some stakes
    for (let xx = x; xx < x + w; xx++) {
      const bow = hash2(Math.floor((xx - x) / 5), 4, seed) < 0.5 && (xx - x) % 5 >= 1 && (xx - x) % 5 <= 3 ? 1 : 0;
      l.set(xx, y + 3 + bow, PEN_WOOD[2]);
      l.set(xx, y + 4 + bow, PEN_WOOD[1]);
    }
    for (let xx = x; xx < x + w - 1; xx += 5) {
      const h = 5 + Math.floor(hash2(xx, 1, seed) * 2);
      const top = y + 6 - h;
      l.set(xx, top, PEN_WOOD[3]);
      l.rect(xx, top + 1, 1, h - 1, PEN_WOOD[2]);
      l.rect(xx + 1, top + 1, 1, h - 1, PEN_WOOD[1]);
      l.set(xx + 1, top, PEN_WOOD[2]);
      l.set(xx, y + 3, PEN_WOOD[0]); // rawhide knot
    }
  });
}

/** A stake fence running up the screen: a rail seen from above with stakes every 4px. */
function stakeFenceV(p: Pix, x: number, y: number, h: number, seed = 1) {
  layer(p, (l) => {
    l.rect(x, y, 1, h, PEN_WOOD[2]);
    l.rect(x + 1, y, 1, h, PEN_WOOD[1]);
    for (let yy = y; yy < y + h - 2; yy += 4) {
      const lean = hash2(yy, 3, seed) < 0.4 ? 1 : 0;
      l.set(x - 1 + lean, yy, PEN_WOOD[3]);
      l.rect(x - 1 + lean, yy + 1, 2, 3, PEN_WOOD[2]);
      l.rect(x + lean, yy + 1, 1, 3, PEN_WOOD[1]);
    }
  });
}

function trough(p: Pix, x: number, y: number, w: number) {
  layer(p, (l) => {
    l.rect(x, y, w, 4, T2);
    l.rect(x + 1, y, w - 2, 1, T5);
    l.rect(x + 1, y + 1, w - 2, 1, G2);
    l.rect(x, y + 3, w, 1, T3);
    l.rect(x + 1, y + 4, 1, 2, T3);
    l.rect(x + w - 2, y + 4, 1, 2, T3);
  });
  p.set(x + 3, y + 1, G1);
  p.set(x + w - 4, y + 1, GL);
}

function bone(p: Pix, x: number, y: number, flip = false) {
  p.stamp(x, y, ['kk...kk', 'kwkkkwk', '.kwwwbk', 'kwkkkbk', 'kk...kk'], { k: K, w: W, b: S2 }, flip);
}

/** Tilled furrows of root crops: dark soil lines between rows of leafy green sprouts. */
function tilled(p: Pix, x: number, y: number, w: number, h: number) {
  for (let r = 0; r < h; r += 3) {
    for (let xx = x; xx < x + w; xx++) p.set(xx, y + r + 2, T5);
    for (let xx = x + 1 + (r % 2); xx < x + w - 1; xx += 3) {
      p.set(xx, y + r + 1, G3);
      p.set(xx, y + r, G1);
      if (hash2(xx, r, 9) < 0.35) p.set(xx + 1, y + r + 1, G2);
    }
  }
}

/** A goat skull with curled horns on a stake. */
function skullStake(p: Pix, x: number, y: number) {
  layer(p, (l) => {
    l.rect(x + 1, y + 4, 2, 10, T2);
    l.rect(x + 2, y + 5, 1, 9, T3);
  });
  p.stamp(x - 3, y - 1, ['k.......k', 'wk.....kw', '.wkkkkkw.', '..kwwwk..', '..wkwkw..', '..kwwwk..', '...kbk...'], { k: K, w: W, b: S2 });
}

/**
 * A big goat, 19×16 facing right (mirrored with `flip`): a shaggy white or black coat, head up, horns swept back, a beard.
 */
const GOAT_COAT = { white: [W, S3, S2], black: [0x4e4a44, 0x36322e, 0x24201c] };
function bigGoat(p: Pix, x: number, y: number, flip = false, coat: keyof typeof GOAT_COAT = 'white') {
  const [lit, fill, dk] = GOAT_COAT[coat];
  sprite(
    p,
    x,
    y,
    19,
    16,
    (l) => {
      // the body, the neck rising, the long head dipping to the muzzle
      l.ellipse(8, 10, 6.6, 3.6, fill);
      l.poly([[11, 10], [12, 6], [14, 3], [16, 4], [15, 10]], fill);
      l.poly([[13, 2], [16, 2], [18, 5], [18, 7], [16, 7], [14, 5]], fill);
      // legs, the far pair in shade
      for (const lx of [3, 5, 11, 13]) l.rect(lx, 12, 1, 3, lx === 5 || lx === 13 ? dk : fill);
      // a stub of tail cocked up
      l.set(1, 7, fill);
      l.set(0, 6, fill);
      edges(l, fill, lit, dk, false);
      // a shaggy fringe under the belly and a shaded shoulder
      for (let i = 3; i < 14; i += 2) l.set(i, 13, dk);
      for (const [i, j] of [[12, 9], [12, 10], [11, 11]]) l.set(i, j, dk);
      // pale horns swept back over the neck
      for (const [i, j] of [[15, 1], [14, 0], [13, 0], [12, 1], [11, 2]]) l.set(i, j, j === 0 ? S3 : S2);
      // ear, a pale beard and muzzle, hooves
      l.set(13, 4, dk);
      l.set(12, 5, dk);
      for (const [i, j] of [[16, 8], [16, 9], [17, 8]]) l.set(i, j, S2);
      l.set(18, 6, S1);
      for (const lx of [3, 5, 11, 13]) l.set(lx, 14, K);
    },
    flip,
  );
  p.set(flip ? x + 2 : x + 16, y + 4, K);
}

/**
 * A Tuskborn goat pen fills its plot as one staked yard of pale trampled dust: the herder's hut in its back corner,
 * one big goat standing clear of it (a hay rick beside the hut stacked three masses in one plot).
 */
function hornFarm(v: number): Pix {
  const F = FARM_TOP;
  const p = new Pix(32, 32 + F);
  penFloor(p, 0, F + 2, 32, 30, v * 3 + 1);
  // the hut in the left or the right back corner, the yard's back rail running on from it
  const right = v % 2 === 1;
  const hx = right ? 18 : 0,
    yx = right ? 3 : 10;
  stakeFence(p, right ? 0 : 14, F + 1, 18, v + 7);
  if (v === 1) skullStake(p, 4, F - 3);
  if (v === 2) skullStake(p, 27, F - 2);
  if (v === 5) skullStake(p, 5, F - 2);
  hut(p, hx, 14, 3 + v * 4);
  if (v === 2 || v === 4) trough(p, right ? 2 : 21, F + 5, 9);
  // one big goat standing clear of the hut (two small ones side by side muddled into the hut and each other)
  const coat = v === 2 || v === 4 ? 'black' : 'white';
  bigGoat(p, yx, F + 8, right, coat);
  if (v === 0 || v === 3) bone(p, right ? 3 : 24, F + 22, !right);
  // staked all round: the sides, then the front rail
  // (the hut's side starts below the hut: run up past it, the stakes hid its wall)
  stakeFenceV(p, 0, right ? F + 6 : F + 14, right ? 21 : 13, v + 2);
  stakeFenceV(p, 30, right ? F + 14 : F + 6, right ? 13 : 21, v + 5);
  stakeFence(p, 0, F + 25, 32, v * 3 + 3);
  return p;
}

/** 32×(32+FARM_TOP) farm art for one of three variants. Reds are team colour. */
export function farmSprite(f: Faction, variant: number): Pix {
  // (the Tuskborn draw six plots: with three, a base of goat pens repeated one hut and goat)
  const p = f === 'crown' ? crownFarm(mod(variant, 6)) : hornFarm(mod(variant, 6));
  // (PARODY.md: the sign post with four notches: it feeds four)
  feedsFour(p, 0, FARM_TOP + 29);
  // variants 6-11 are the same plots mirrored: a base of farms repeated the same few huts
  return mod(variant, 12) >= 6 ? flipX(p) : p;
}

// ---------------------------------------------------------------------------
// walls

/** World-aligned stone course colour for a dressed-stone face (period 4 rows, 8px blocks). */
function ashlar(x: number, y: number) {
  const fy = y - WALL_TOP;
  const r = mod(fy, 4),
    course = Math.floor(fy / 4);
  if (r === 3) return S1;
  if (mod(x + (course & 1) * 4, 8) === 0) return S1;
  return r === 0 ? S3 : S2;
}

/** Crown E–W run between x0 and x1: crenellated parapet over coursed ashlar. */
function crownRunH(p: Pix, x0: number, x1: number) {
  for (let x = x0; x < x1; x++) {
    const u = mod(x, 8);
    // merlons (u 6..1, straddling the tile seam) standing on the coping band
    if (u >= 6 || u <= 1) {
      const side = u === 6 || u === 1;
      p.set(x, 3, K);
      p.set(x, 4, side ? K : S3);
      p.set(x, 5, side ? K : S2);
      p.set(x, 6, side ? K : S2);
    } else {
      p.set(x, 5, K);
      p.set(x, 6, S1); // wall walk glimpsed through the crenel
    }
    p.set(x, 7, K);
    p.set(x, 8, S3);
    p.set(x, 9, S2);
    p.set(x, 10, S0);
    for (let y = 11; y < 16; y++) p.set(x, y, ashlar(x, y));
    p.set(x, 16, S1);
    p.set(x, 17, K);
  }
}

/** Crown N–S run seen from above: a wall walk between two rows of merlons. */
function crownRunV(p: Pix, y0: number, y1: number) {
  for (let y = y0; y < y1; y++) {
    const v = mod(y - WALL_TOP, 8);
    p.set(3, y, K);
    p.set(12, y, K);
    // merlons on both parapets: an ink back edge, lit top, a shaded front face, then a crenel
    const m = v === 0 ? S3 : v < 4 ? S2 : v === 4 ? S0 : S1;
    p.set(4, y, m === S2 ? S3 : m);
    p.set(5, y, m);
    p.set(10, y, m === S2 ? S3 : m);
    p.set(11, y, m === S2 ? S1 : m);
    // flagged wall walk, shaded along the left parapet
    for (let x = 6; x < 10; x++) p.set(x, y, x === 6 || v === 4 || (v < 4 && x === 8) || (v > 4 && x === 7) ? S1 : S2);
  }
}

/** A square pier rising a little above the wall, merlons at its corners. */
function crownPillar(p: Pix, e: boolean, w: boolean, s: boolean) {
  // face (continuous with the runs' courses where a run joins)
  for (let y = 8; y < 17; y++) for (let x = 3; x < 13; x++) p.set(x, y, y === 16 ? S1 : ashlar(x + 2, y));
  p.rect(3, 17, 10, 1, K);
  p.rect(3, 8, 1, 9, w ? S0 : K);
  p.rect(12, 8, 1, 9, e ? S0 : K);
  p.rect(11, 8, 1, 8, S1);
  if (!s && !e && !w) {
    // arrow slit
    p.rect(7, 10, 1, 4, K);
    p.rect(6, 11, 3, 1, K);
  }
  // coping band and two merlons
  box(p, 2, 3, 12, 5, S2);
  p.rect(3, 4, 10, 1, S3);
  p.rect(3, 6, 10, 1, S1);
  box(p, 3, 0, 4, 4, S2);
  p.rect(4, 1, 2, 1, S3);
  box(p, 9, 0, 4, 4, S2);
  p.rect(10, 1, 2, 1, S3);
  p.set(11, 2, S1);
  p.rect(7, 2, 2, 1, K);
  p.rect(3, 3, 10, 1, K);
  p.rect(4, 3, 2, 1, S2);
  p.rect(10, 3, 2, 1, S2);
}

/** The earth bank heaped against a palisade's foot: its height along x (period 8, world-aligned). */
const bankH = (x: number) => [2, 3, 3, 4, 4, 3, 3, 2][mod(x, 8)];

/** A bank's earth: a lit crest, dirt with a few stones, a shaded foot. */
function bank(l: Pix, x: number, top: number, foot: number) {
  for (let y = top; y <= foot; y++) l.set(x, y, y === top ? T2 : y === foot ? T5 : mod(x * 3 + y, 7) === 0 ? S1 : T4);
}

/** Horn palisade E–W: tall logs sharpened to points of uneven height, lashed with rawhide at two heights, on an earth bank. */
function hornRunH(p: Pix, x0: number, x1: number) {
  layer(p, (l) => {
    for (let x = x0; x < x1; x++) {
      const k = mod(x, 4);
      // each log rises to a point two pixels proud of its shoulders (a flat-topped run read as a stump)
      const top = 1 + [1, 0, 2, 0][mod(x >> 2, 4)] + (k === 0 || k === 3 ? 2 : 0);
      for (let y = top; y < 15; y++) {
        let c = k === 0 ? T2 : k === 3 ? T3 : T1;
        if (y === top && k === 1) c = GL;
        else if (y <= top + 1 && k === 2) c = T1;
        else if (y === top && k === 0) c = T1;
        l.set(x, y, c);
      }
      // rawhide lashings
      for (const ly of [6, 11]) {
        l.set(x, ly, k === 1 ? T4 : T5);
        if (k === 2) l.set(x, ly - 1, T4);
      }
      bank(l, x, 16 - bankH(x), 16);
    }
  });
}

/**
 * Horn palisade N–S: logs one behind another, each sharpened point peeking over the log
 * in front. Logs sit every 4 rows (world-aligned) and are parted by shade, not ink, so
 * the run reads as one fence; only the column's edges are inked. The bank runs down both sides.
 */
function hornRunV(p: Pix, from: number, to: number) {
  layer(p, (l) => {
    for (let y = from; y < to + 9; y++) {
      const v = mod(y - WALL_TOP, 8);
      l.set(3, y, v === 0 ? S1 : T4);
      l.set(4, y, T2);
      l.set(11, y, T4);
      l.set(12, y, v === 4 ? S1 : T5);
    }
    for (let t = from; t <= to; t += 4) {
      const alt = mod((t - WALL_TOP) >> 2, 2);
      const behind = (x: number, y: number) => l.has(x, y) && x > 4 && x < 11;
      // shoulders of the point fall in the shadow of the log behind
      for (const [x, y] of [
        [6, t],
        [9, t],
        [5, t + 1],
        [10, t + 1],
      ])
        if (behind(x, y)) l.set(x, y, T3);
      l.set(7, t, GL);
      l.set(8, t, T1);
      l.rect(6, t + 1, 4, 1, T1);
      l.set(6, t + 1, GL);
      l.set(9, t + 1, T2);
      for (let y = t + 2; y < t + 9; y++) {
        l.set(5, y, T2);
        l.set(6, y, GL);
        l.rect(7, y, 2, 1, T1);
        l.set(9, y, T2);
        l.set(10, y, T3);
      }
      // rawhide lashing
      l.rect(5, t + 3, 6, 1, T5);
      l.set(7 + alt, t + 3, T4);
    }
  });
}

/** A stout lashed post, taller than the palisade and sharpened to a point, a narrow strip of team hide bound round it. */
function hornPost(p: Pix) {
  // with no run joining from the north, east or west (those are drawn first) the post would stand
  // alone like a stake: flank it with a log each side on the bank, a short stretch of palisade
  if (!p.has(0, 12) && !p.has(15, 12) && !p.has(8, 1))
    layer(p, (l) => {
      for (const [x0, top] of [[1, 2], [11, 3]] as const)
        for (let i = 0; i < 4; i++) {
          // a sharpened point two logs wide, then the log's lit, mid and shaded staves
          const y0 = top + (i === 1 || i === 2 ? 0 : 2);
          for (let y = y0; y < 15; y++) l.set(x0 + i, y, y === y0 && i === 1 ? GL : i === 0 ? T2 : i === 3 ? T3 : T1);
          for (const ly of [7, 12]) l.set(x0 + i, ly, i === 1 ? T4 : T5);
        }
      for (let x = 0; x < 16; x++) if (x > 0 && x < 15) bank(l, x, 16 - bankH(x), 16);
    });
  // (a squat six-wide drum wrapped in team paint read as a barrel: now a log, pointed, a hand's width of hide)
  layer(p, (l) => {
    l.rect(5, 4, 6, 11, T1);
    l.rect(6, 2, 4, 2, T1);
    l.rect(7, 1, 2, 1, GL);
    l.set(6, 2, GL);
    l.set(9, 2, T2);
    l.rect(5, 4, 1, 11, T2);
    l.rect(6, 3, 1, 12, GL);
    l.rect(9, 3, 1, 12, T2);
    l.rect(10, 4, 1, 11, T3);
    for (let x = 4; x < 12; x++) bank(l, x, 16 - Math.max(3, bankH(x)), 16);
  });
  // rawhide lashings and a team-red hide strip
  for (const y of [7, 12]) {
    p.rect(5, y, 6, 1, T5);
    p.set(7, y, T4);
    p.set(9, y, T4);
  }
  p.rect(5, 9, 6, 2, R);
  p.rect(5, 9, 6, 1, RL);
  p.rect(9, 9, 2, 2, RD);
  p.set(10, 10, RX);
}

/** 16×18 wall piece: a pillar with runs to each linked edge (N=1 E=2 S=4 W=8). */
export function wallSprite(f: Faction, links: number): Pix {
  const p = new Pix(16, 16 + WALL_TOP);
  const n = links & 1,
    e = links & 2,
    s = links & 4,
    w = links & 8;
  if (f === 'wild') return wildWall(links, WALL_TOP);
  if (f === 'rime') return rimeWall(links, WALL_TOP);
  if (f === 'crown') {
    if (n) crownRunV(p, 0, 8);
    if (w) crownRunH(p, 0, 8);
    if (e) crownRunH(p, 8, 16);
    crownPillar(p, !!e, !!w, !!s);
    if (s) crownRunV(p, 8, 18);
  } else {
    if (n) hornRunV(p, -10, 2);
    if (w) hornRunH(p, 0, 8);
    if (e) hornRunH(p, 8, 16);
    hornPost(p);
    if (s) hornRunV(p, 6, 18);
  }
  return p;
}
