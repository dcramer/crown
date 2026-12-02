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
const G1 = 0x8ea25a;
const G2 = 0x5e7040;
const G3 = 0x44522e;
// ripe straw, kept under weather.ts's timber saturation band so it stays straw, not mud
const STRAW = [0x50462e, 0x6a6048, 0x948a6c, 0xc4b68e];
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
 * A tilled plot seen from above. Wheat is a dense standing crop in rows (gold when
 * ripe, green when young); cabbages are round heads in furrows.
 */
function field(p: Pix, x: number, y: number, w: number, h: number, crop: 'wheat' | 'green' | 'cabbage', seed = 1) {
  // tilled soil with dark furrows
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      let c: number;
      if (crop === 'cabbage') c = (yy - y) % 4 === 0 ? T5 : (yy - y) % 4 === 1 ? T3 : T4;
      else c = hash2(xx, yy, seed) < 0.25 ? T5 : T3;
      p.set(xx, yy, c);
    }
  if (crop === 'cabbage') {
    for (let yy = y + 1; yy + 4 <= y + h; yy += 4)
      for (let xx = x + (((yy - y) / 4) & 1) * 2; xx + 4 <= x + w + 1; xx += 5) cabbage(p, xx, yy);
    return;
  }
  // standing crop in rows across the plot: a lit row of ears, a row in shade, a dark furrow
  // (staggered single tufts dithered into noise at 3x)
  const [lit, mid, dk] = crop === 'wheat' ? [STRAW[3], STRAW[2], STRAW[1]] : [G1, G2, G3];
  const furrow = crop === 'wheat' ? STRAW[0] : T5;
  for (let yy = y; yy < y + h; yy++) {
    const r = (yy - y) % 3;
    for (let xx = x; xx < x + w; xx++) {
      const j = hash2(xx, yy, seed);
      p.set(xx, yy, r === 0 ? (j < 0.2 ? mid : lit) : r === 1 ? (j < 0.25 ? dk : mid) : j < 0.15 ? dk : furrow);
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

function crownFarm(v: number): Pix {
  const F = FARM_TOP;
  const p = new Pix(32, 32 + F);
  if (v === 0) {
    // cottage back-left, ripe wheat fenced on the right, cabbages in front
    field(p, 18, F + 2, 13, 28, 'wheat', 1);
    fenceV(p, 17, F + 1, 31);
    field(p, 1, F + 21, 15, 9, 'cabbage', 2);
    cottage(p, 0, 17, 'tile', 'left', 11);
    haystack(p, 24, F + 13, 11, 8);
    fenceH(p, 0, F + 30, 32);
  } else if (v === 1) {
    // thatched cottage back-right, young wheat with a scarecrow on the left
    field(p, 1, F + 2, 14, 28, 'green', 3);
    fenceV(p, 15, F + 1, 31);
    field(p, 17, F + 21, 14, 9, 'cabbage', 4);
    cottage(p, 15, 17, 'thatch', 'right', 2);
    scarecrow(p, 2, F + 7);
    fenceH(p, 0, F + 30, 32);
  } else if (v === 2) {
    // a thatched cottage centred at the back, haystack beside it; ripe wheat and cabbages in front
    // (two of three slate roofs read as one sprite stamped round the hall)
    haystack(p, 4, F + 11, 9, 9);
    field(p, 1, F + 19, 15, 11, 'wheat', 5);
    field(p, 17, F + 19, 14, 11, 'cabbage', 6);
    fenceV(p, 16, F + 18, 13);
    cottage(p, 10, 16, 'thatch', 'left', 11);
    scarecrow(p, 2, F + 14);
    fenceH(p, 0, F + 30, 32);
  } else if (v === 3) {
    // slate cottage back-right; a fallow plot fenced off on the left, a handcart by its gate
    tilled(p, 1, F + 4, 14, 24);
    fenceV(p, 15, F + 3, 28);
    cottage(p, 16, 15, 'tile', 'left', 3);
    handcart(p, 18, F + 22);
    fenceH(p, 0, F + 30, 32);
  } else if (v === 4) {
    // thatched cottage back-left, a lean-to barn stacked with hay on the right, cabbages in front
    cottage(p, 0, 16, 'thatch', 'right', 3);
    leanTo(p, 17, F + 2, 14);
    haystack(p, 24, F + 15, 9, 7);
    field(p, 1, F + 20, 30, 10, 'cabbage', 8);
    fenceH(p, 0, F + 30, 32);
  } else {
    // slate cottage centred, wheat on the left being carted in, a fallow strip on the right
    field(p, 1, F + 18, 15, 12, 'wheat', 9);
    tilled(p, 18, F + 19, 13, 10);
    cottage(p, 8, 17, 'tile', 'right', 12);
    handcart(p, 1, F + 13);
    fenceV(p, 16, F + 17, 14);
    fenceH(p, 0, F + 30, 32);
  }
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

/** A lean-to barn: a sloping plank roof on posts against the plot's back fence, open in front. */
/** An open-fronted hay barn: a planked shed roof over posts, the inside in deep shade. */
function leanTo(p: Pix, x: number, y: number, w: number) {
  layer(p, (l) => {
    // the dark bay, then the posts
    l.rect(x + 1, y + 6, w - 2, 10, T5);
    l.rect(x, y + 5, 2, 12, T3);
    l.rect(x + w - 2, y + 5, 2, 12, T3);
    l.rect(x, y + 5, 1, 12, T2);
  });
  layer(p, (l) => {
    // the roof: boards running down the slope, lit along the top, a shadowed eave
    for (let yy = y - 2; yy < y + 6; yy++)
      for (let xx = x - 1; xx < x + w + 1; xx++) l.set(xx, yy, yy === y - 2 ? T1 : yy === y + 5 ? T5 : (xx - x) % 3 === 0 ? T3 : T2);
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

/** Dark round-topped doorway with a hide flap pulled aside. */
function doorway(p: Pix, x: number, y: number, w: number, h: number) {
  layer(p, (l) => {
    for (let j = 0; j < h; j++) {
      const inset = j === 0 ? 2 : j === 1 ? 1 : 0;
      // (the interior is marked as hearth-lit: it glows from inside at night, pixel/lighting.ts)
      for (let i = inset; i < w - inset; i++) l.set(x + i, y + j, j < 1 || i < 1 ? K : HEARTH_DARK);
    }
    for (let j = 1; j < h - 1; j++) for (let i = 0; i < Math.max(1, Math.floor((w * (h - j)) / h / 2.5)); i++) l.set(x + w - 1 - i, y + j, i === 0 ? T3 : j < 3 ? T1 : T2);
  });
}

/** The herder's hut: a plank wall under a team hide dome, crossed poles through the smoke hole. */
function hut(p: Pix, x: number, w: number, seed: number) {
  const F = FARM_TOP;
  const cx = x + w / 2;
  layer(p, (l) => planks(l, x + 1, F + 2, w - 2, 11));
  // crossed poles through the smoke hole
  layer(p, (l) => {
    l.line(cx - 3, 0, cx - 1, 3, T3);
    l.line(cx + 2, 0, cx, 3, T2);
  });
  hideDome(p, cx, 2, w / 2, 12, seed);
  layer(p, (l) => l.rect(Math.round(cx) - 2, 2, 4, 2, T5));
  doorway(p, Math.round(cx) - 4, F + 2, 8, 12);
}

/** Pen floor: trampled earth with droppings and straw, no ink so it sits on the grass. */
function penFloor(p: Pix, x: number, y: number, w: number, h: number, seed = 1) {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      const cx = Math.min(xx - x, x + w - 1 - xx),
        cy = Math.min(yy - y, y + h - 1 - yy);
      if (cx + cy < 3) continue;
      let c = T2;
      const n = hash2(xx, yy, seed);
      if (cx === 0 || cy === 0 || cx + cy === 3) c = T3;
      else if (n < 0.03) c = T5;
      else if (n > 0.93) c = GL;
      else if (hash2(xx >> 1, yy, seed + 1) < 0.2) c = T4;
      else if (hash2(xx, yy >> 1, seed + 2) < 0.08) c = T1;
      p.set(xx, yy, c);
    }
}

/** Rough stake fence along a row: crooked sharpened stakes lashed to one bent rail. */
function stakeFence(p: Pix, x: number, y: number, w: number, seed = 1) {
  layer(p, (l) => {
    // the rail, bowing a pixel between some stakes
    for (let xx = x; xx < x + w; xx++) {
      const bow = hash2(Math.floor((xx - x) / 5), 4, seed) < 0.5 && (xx - x) % 5 >= 1 && (xx - x) % 5 <= 3 ? 1 : 0;
      l.set(xx, y + 3 + bow, T1);
      l.set(xx, y + 4 + bow, T3);
    }
    for (let xx = x; xx < x + w - 1; xx += 5) {
      const h = 5 + Math.floor(hash2(xx, 1, seed) * 2);
      const top = y + 6 - h;
      l.set(xx, top, GL);
      l.rect(xx, top + 1, 1, h - 1, T1);
      l.rect(xx + 1, top + 1, 1, h - 1, T3);
      l.set(xx + 1, top, T2);
      l.set(xx, y + 3, T5); // rawhide knot
    }
  });
}

/** A stake fence running up the screen: a rail seen from above with stakes every 4px. */
function stakeFenceV(p: Pix, x: number, y: number, h: number, seed = 1) {
  layer(p, (l) => {
    l.rect(x, y, 1, h, T2);
    l.rect(x + 1, y, 1, h, T3);
    for (let yy = y; yy < y + h - 2; yy += 4) {
      const lean = hash2(yy, 3, seed) < 0.4 ? 1 : 0;
      l.set(x - 1 + lean, yy, GL);
      l.rect(x - 1 + lean, yy + 1, 2, 3, T1);
      l.rect(x + lean, yy + 1, 1, 3, T2);
    }
  });
}

/** A goat, 14×11 facing right (mirrored with `flip`); white or brown coat. */
function goat(p: Pix, x: number, y: number, flip = false, coat: 'white' | 'black' = 'white') {
  const [lit, fill, dk] = coat === 'white' ? [W, S3, S2] : [S2, S1, S0];
  sprite(
    p,
    x,
    y,
    14,
    11,
    (l) => {
      // body, neck and head
      l.ellipse(6, 5.5, 4.6, 2.4, fill);
      l.rect(9, 2, 2, 4, fill);
      l.rect(10, 2, 3, 2, fill);
      l.set(12, 4, fill);
      // legs
      for (const lx of [3, 5, 8, 10]) l.rect(lx, 7, 1, 2, lx === 5 || lx === 10 ? dk : fill);
      // tail
      l.set(1, 3, fill);
      edges(l, fill, lit, dk, false);
      // horns sweep back, ear, beard
      l.set(10, 1, coat === 'white' ? S1 : S3);
      l.set(9, 0, coat === 'white' ? S1 : S3);
      l.set(8, 0, coat === 'white' ? S0 : S2);
      l.set(9, 3, dk);
      l.set(11, 5, coat === 'white' ? S2 : S0);
    },
    flip,
  );
  p.set(flip ? x + 2 : x + 11, y + 3, K);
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

/** Drying rack: two forked poles with a crossbar and a pair of skins stretched on it. */
function rack(p: Pix, x: number, y: number) {
  layer(p, (l) => {
    l.rect(x, y, 2, 13, T2);
    l.rect(x + 1, y + 1, 1, 12, T3);
    l.rect(x + 11, y, 2, 13, T2);
    l.rect(x + 12, y + 1, 1, 12, T3);
    l.set(x - 1, y - 1, T2);
    l.set(x + 2, y - 1, T2);
    l.set(x + 10, y - 1, T2);
    l.set(x + 13, y - 1, T2);
    l.rect(x - 1, y + 1, 15, 1, T3);
  });
  layer(p, (l) => {
    l.poly([[x + 2, y + 2], [x + 6, y + 2], [x + 7, y + 6], [x + 5, y + 9], [x + 3, y + 9], [x + 1, y + 6]], T1);
    edges(l, T1, GL, T2);
  });
  layer(p, (l) => {
    l.poly([[x + 7, y + 2], [x + 11, y + 2], [x + 12, y + 5], [x + 10, y + 8], [x + 8, y + 7]], S3);
    edges(l, S3, W, S2);
  });
  p.set(x + 4, y + 5, T2);
  p.set(x + 9, y + 4, S2);
}

function bone(p: Pix, x: number, y: number, flip = false) {
  p.stamp(x, y, ['kk...kk', 'kwkkkwk', '.kwwwbk', 'kwkkkbk', 'kk...kk'], { k: K, w: W, b: S2 }, flip);
}

/** A golden haystack: a rounded mound with a lit crown and straw streaks. */
/** The Tuskborn's hay: the same rick, its top-left corner at x,y. */
function hornHay(p: Pix, x: number, y: number, w = 12, h = 10) {
  haystack(p, x + w / 2, y + h, w, h - 2);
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

function hornFarm(v: number): Pix {
  const F = FARM_TOP;
  const p = new Pix(32, 32 + F);
  if (v === 0) {
    // hut back-left, drying rack beside it; the pen fills the front
    penFloor(p, 0, F + 9, 32, 23, 1);
    hornHay(p, 19, F - 1, 12, 10);
    hut(p, 0, 18, 3);
    trough(p, 20, F + 11, 9);
    stakeFenceV(p, 30, F + 12, 14, 4);
    goat(p, 8, F + 15, false, 'white');
    bone(p, 8, F + 24);
    stakeFence(p, 0, F + 25, 32, 3);
  } else if (v === 1) {
    // hut back-right, skull post on the left; a tilled plot of root crops instead of a pen
    penFloor(p, 0, F + 9, 32, 23, 4);
    tilled(p, 1, F + 12, 30, 12);
    skullStake(p, 5, F - 4);
    hut(p, 14, 18, 7);
    bone(p, 26, F + 22, true);
    stakeFence(p, 0, F + 25, 32, 6);
  } else if (v === 2) {
    // hut centred, rack on the left; two goats penned in front
    penFloor(p, 0, F + 9, 32, 23, 7);
    hornHay(p, 0, F, 12, 10);
    hut(p, 13, 18, 11);
    stakeFenceV(p, 30, F + 12, 14, 8);
    goat(p, 14, F + 16, true, 'white');
    trough(p, 6, F + 23, 8);
    bone(p, 18, F + 13, true);
    stakeFence(p, 0, F + 25, 32, 8);
  } else if (v === 3) {
    // hut back-left under a different hide, root plot on the right, a black goat tethered by it
    penFloor(p, 0, F + 9, 32, 23, 10);
    tilled(p, 17, F + 12, 14, 12);
    hut(p, 0, 18, 13);
    goat(p, 3, F + 15, true, 'black');
    skullStake(p, 27, F - 3);
    stakeFence(p, 0, F + 25, 32, 11);
  } else if (v === 4) {
    // hut back-right, hay stacked on the left, a white and a black goat sharing the trough
    penFloor(p, 0, F + 9, 32, 23, 14);
    hornHay(p, 1, F - 1, 11, 9);
    hut(p, 14, 18, 17);
    goat(p, 2, F + 14, false, 'black');
    goat(p, 15, F + 17, true, 'white');
    trough(p, 9, F + 24, 9);
    stakeFence(p, 0, F + 25, 32, 15);
  } else {
    // hut centred, the pen empty but for bones and a trough, a skull post at the gate
    penFloor(p, 0, F + 9, 32, 23, 18);
    hut(p, 7, 18, 19);
    stakeFenceV(p, 1, F + 12, 14, 20);
    trough(p, 18, F + 13, 9);
    bone(p, 9, F + 20);
    bone(p, 22, F + 22, true);
    skullStake(p, 28, F + 6);
    stakeFence(p, 0, F + 25, 32, 21);
  }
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

/** Horn palisade E–W: sharpened logs of uneven height, lashed with rawhide at two heights, on an earth bank. */
function hornRunH(p: Pix, x0: number, x1: number) {
  layer(p, (l) => {
    for (let x = x0; x < x1; x++) {
      const k = mod(x, 4);
      const top = 3 + [1, 0, 2, 0][mod(x >> 2, 4)] + (k === 0 || k === 3 ? 1 : 0);
      for (let y = top; y < 15; y++) {
        let c = k === 0 ? T2 : k === 3 ? T3 : T1;
        if (y === top && k === 1) c = GL;
        else if (y === top && k === 2) c = T1;
        l.set(x, y, c);
      }
      // rawhide lashings
      for (const ly of [7, 11]) {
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

/** A stout lashed post, taller than the palisade, wrapped in a strip of team hide. */
function hornPost(p: Pix) {
  // with no run joining from the north, east or west (those are drawn first) the post would stand
  // alone like a stake: flank it with a log each side on the bank, a short stretch of palisade
  if (!p.has(0, 12) && !p.has(15, 12) && !p.has(8, 1))
    layer(p, (l) => {
      for (const [x0, top] of [[1, 3], [11, 4]] as const)
        for (let i = 0; i < 4; i++) {
          // a sharpened point two logs wide, then the log's lit, mid and shaded staves
          const y0 = top + (i === 1 || i === 2 ? 0 : 2);
          for (let y = y0; y < 15; y++) l.set(x0 + i, y, y === y0 && i === 1 ? GL : i === 0 ? T2 : i === 3 ? T3 : T1);
          for (const ly of [8, 12]) l.set(x0 + i, ly, i === 1 ? T4 : T5);
        }
      for (let x = 0; x < 16; x++) if (x > 0 && x < 15) bank(l, x, 16 - bankH(x), 16);
    });
  layer(p, (l) => {
    l.rect(5, 3, 6, 12, T1);
    l.rect(6, 2, 4, 1, T1);
    l.rect(7, 1, 2, 1, GL);
    l.set(6, 2, GL);
    l.rect(5, 3, 1, 12, T2);
    l.rect(6, 3, 1, 11, GL);
    l.rect(9, 2, 1, 13, T2);
    l.rect(10, 3, 1, 12, T3);
    for (let x = 4; x < 12; x++) bank(l, x, 16 - Math.max(3, bankH(x)), 16);
  });
  // rawhide lashings and a team-red hide strip with a tail
  for (const y of [8, 12]) {
    p.rect(5, y, 6, 1, T5);
    p.set(7, y, T4);
    p.set(9, y, T4);
  }
  p.rect(5, 5, 6, 2, R);
  p.rect(5, 5, 6, 1, RL);
  p.rect(9, 5, 2, 2, RD);
  p.set(10, 6, RX);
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
