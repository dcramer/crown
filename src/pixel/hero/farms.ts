/**
 * Bespoke farm and wall sprites in the same flat MiniWorld style as the Crown and Horn
 * building sets: the pack's palette only, one lit row and one shade row per surface,
 * 1px ink outlines, every mass drawn on its own layer and stacked back to front.
 *
 * Farms come in several variants per faction so a field of them doesn't tile. Walls are
 * 1×1 pieces: a pillar in the centre with runs out to each linked edge (N=1 E=2 S=4
 * W=8), a straight N–S piece the run alone; every run is patterned in world-aligned
 * periods that divide 16, so neighbours meet seamlessly in any combination.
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
/** Dark slate between a team roof's courses (not team colour, so the courses stay apart). */
const SLATE_JOINT = 0x2a2c34;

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

/** A lit window: lamplight behind a cross bar. */
function window(p: Pix, x: number, y: number) {
  box(p, x, y, 4, 5, GL);
  p.set(x + 1, y + 1, W);
  p.rect(x + 1, y + 3, 2, 1, T1);
}

function plankDoor(p: Pix, x: number, y: number, w: number, h: number) {
  box(p, x, y, w, h, T2);
  p.rect(x + 1, y + 1, w - 2, 1, T3);
  for (let xx = x + 2; xx < x + w - 1; xx += 2) p.rect(xx, y + 2, 1, h - 3, T3);
  p.set(x + w - 2, y + Math.floor(h / 2), GL);
}

/**
 * A sown plot seen from above. Wheat and young crops stand in rows across the plot, each a ragged lit
 * crest over a shaded body with a dark furrow between (rows every 4px, so neighbouring plots line up).
 * (drills running away from the eye, pale and leaning, read as a scribbled fence)
 */
function field(p: Pix, x: number, y: number, w: number, h: number, crop: 'wheat' | 'green', seed = 1) {
  const [lit, mid, dk] = crop === 'wheat' ? WHEAT : [G0, G1, G2];
  for (let yy = y; yy < y + h; yy++) {
    const r = (yy - y) % 4;
    for (let xx = x; xx < x + w; xx++) {
      const n = hash2(xx, yy, seed);
      // the crest: ears catching the light, a gap here and there; the body, shading down; the furrow, a stalk in it
      let c = r === 0 ? (n < 0.1 ? T5 : n < 0.35 ? mid : lit) : r === 1 ? (n < 0.2 ? lit : mid) : r === 2 ? (n < 0.3 ? mid : dk) : n < 0.15 ? dk : T5;
      // the plot's ends ragged, not ruled
      if ((xx === x || xx === x + w - 1) && n < 0.5) c = T5;
      p.set(xx, yy, c);
    }
  }
}

/**
 * A Lionguard farm is a field: crop rows from edge to edge of the plot, so neighbouring plots run on
 * as one field, and a small team-roofed cottage on a stone sill in a back corner. (A big cottage over a
 * gold strip read as a hut beside a hay bale; carts, ricks and scarecrows read as blobs at play scale.)
 */
function crownFarm(v: number): Pix {
  const F = FARM_TOP;
  const p = new Pix(32, 32 + F);
  // house on the right?, crop: mostly ripe wheat, the farm's sign at a glance
  const plan: [boolean, 'wheat' | 'green' | 'tilled'][] = [
    [false, 'wheat'],
    [true, 'green'],
    [false, 'tilled'],
    [true, 'wheat'],
    [false, 'green'],
    [true, 'wheat'],
  ];
  const [right, crop] = plan[v];
  if (crop === 'tilled') tilled(p, 0, F, 32, 32);
  else field(p, 0, F, 32, 32, crop, v * 2 + 1);
  cottage(p, right ? 17 : 1, right);
  return p;
}

/**
 * The farmhouse: a small plastered cottage on a fieldstone sill under a tiled team roof, a trodden yard
 * before it. The roof is laid in courses parted by dark lines: each course stays under weather.ts's
 * size for a whole roof, so it keeps its team paint (as slate with a team ridge, the farm showed no owner).
 */
function cottage(p: Pix, x: number, right: boolean) {
  const F = FARM_TOP;
  // the trodden yard spills a little onto the field round the door
  for (let yy = F + 10; yy < F + 14; yy++)
    for (let xx = x - 1; xx < x + 15; xx++) {
      const d = yy - (F + 10) + (right ? x + 14 - xx : xx - x) * 0.25;
      if (d < 3.2 + hash2(xx, yy, 4) * 1.5) p.set(xx, yy, yy === F + 13 || hash2(xx, yy, 7) < 0.2 ? T5 : T4);
    }
  teamRoof(p, x - 1, 0, 16, 12);
  chimney(p, right ? x + 9 : x + 2, -1, 5);
  // plaster between corner posts under a lintel beam
  box(p, x, F + 1, 14, 8, W);
  p.rect(x + 1, F + 1, 12, 1, T3);
  p.rect(x + 1, F + 2, 1, 6, T3);
  p.rect(x + 12, F + 2, 1, 6, T5);
  p.rect(x + 2, F + 7, 10, 1, S3);
  sill(p, x, F + 8, 14);
  plankDoor(p, right ? x + 2 : x + 8, F + 3, 4, 8);
  window(p, right ? x + 8 : x + 2, F + 3);
}

/** A tiled roof in team colour seen from the front: a dark back slope, a team ridge, then team courses parted by dark joints. */
function teamRoof(p: Pix, x: number, y: number, w: number, h: number) {
  layer(p, (q) => {
    const ridge = y + 2;
    for (let yy = y; yy < y + h; yy++) {
      const inset = yy < ridge ? ridge - yy + 1 : 0;
      for (let xx = x + inset; xx < x + w - inset; xx++) {
        const k = yy - ridge - 2,
          r = mod(k, 3),
          course = Math.floor(k / 3);
        let c: number;
        if (yy < ridge) c = SLATE_JOINT;
        else if (yy === ridge) c = RL;
        else if (k < 0 || r === 2 || xx === x || xx === x + w - 1) c = SLATE_JOINT;
        else {
          const u = mod(xx - x + (course & 1) * 2, 4);
          // the lit left run of each tile, its shaded foot, the slope darkening to the right
          c = r === 0 ? (u === 0 ? RD : xx < x + w * 0.6 ? RL : R) : u === 0 ? RX : RD;
          if (xx >= x + w - 3) c = r === 0 ? RD : RX;
        }
        q.set(xx, yy, c);
      }
    }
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

/** A ploughed plot of root crops: ridged soil in rows, lit along each crest, leafy sprouts along the crests. */
function tilled(p: Pix, x: number, y: number, w: number, h: number) {
  for (let yy = y; yy < y + h; yy++) {
    const r = (yy - y) % 4;
    for (let xx = x; xx < x + w; xx++) {
      let c = r === 0 ? T2 : r === 1 ? T4 : r === 2 ? T3 : T5;
      if ((xx === x || xx === x + w - 1) && hash2(xx, yy, 2) < 0.5) c = T5;
      p.set(xx, yy, c);
    }
    if (r !== 0) continue;
    for (let xx = x + 1 + (((yy - y) >> 2) & 1); xx < x + w - 1; xx += 3) {
      p.set(xx, yy, hash2(xx, yy, 9) < 0.3 ? G1 : G0);
      p.set(xx, yy + 1, G2);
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
 * A big goat, 19×16 facing right (mirrored with `flip`): a shaggy white or cream coat, head up, horns swept back, a beard.
 * (Always pale: a black goat sank into the dark hut and stakes, and the goat is the pen's one sign.)
 */
// (each tone just warm enough that weather.ts leaves it: plain white and greys weathered to a dull grey goat)
const GOAT_COAT = { white: [0xf2e6c6, 0xdad0b2, 0xb0a68e], cream: [0xecdcb6, 0xd4c4a0, 0xaa9c7c] };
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
  const coat = v === 2 || v === 4 ? 'cream' : 'white';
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

/**
 * Crown N–S run seen from above: one continuous wall walk, merlons along its west parapet only, a plain
 * coping down the east. (Merlons on both parapets, and a pier at every piece, read as stacked rooks.)
 */
function crownRunV(p: Pix, y0: number, y1: number) {
  for (let y = y0; y < y1; y++) {
    const v = mod(y - WALL_TOP, 8),
      f = mod(y - WALL_TOP, 4);
    p.set(3, y, K);
    p.set(12, y, K);
    // a merlon: its inked back edge, a lit top, its shaded front face; then a crenel down to the walk
    const m = v === 0 ? K : v < 4 ? S3 : v === 4 ? S1 : S0;
    p.set(4, y, m);
    p.set(5, y, m === S3 ? (v === 3 ? S2 : S3) : m);
    p.set(6, y, m === S3 ? S2 : m === K ? K : S0);
    // the parapet's shadow on the walk
    p.set(7, y, v < 5 ? S1 : S0);
    // flagstones, the courses staggered
    for (let x = 8; x < 11; x++) p.set(x, y, f === 3 || x === (mod((y - WALL_TOP) >> 2, 2) ? 8 : 10) ? S1 : S2);
    p.set(11, y, S3);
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
 * Horn palisade N–S, looking down the line of sharpened logs: each point stands in front of the one
 * behind, so the run is one column of chevrons, their outlines in shadow, lit down the left flank and
 * shaded down the right (logs every 4 rows, world-aligned); the bank either side.
 * (Each log drawn whole with its rounded head read as a stack of bullets.)
 */
function hornRunV(p: Pix, y0: number, y1: number) {
  const LOG = [
    [T2, T2, T5, GL, T1, T5, T3, T3], // the point, its shoulders in the shadow of the point in front
    [T2, T5, GL, T1, T1, T2, T5, T3],
    [T5, GL, T1, T1, T2, T2, T3, T5],
    [GL, T1, T1, T5, T5, T3, T3, T3], // the next point's tip shadowed on this log
  ];
  layer(p, (l) => {
    for (let y = y0; y < y1; y++) {
      const v = mod(y - WALL_TOP, 8);
      l.set(2, y, v === 0 ? S1 : T4);
      l.set(3, y, T2);
      LOG[mod(y - WALL_TOP, 4)].forEach((c, i) => l.set(4 + i, y, c));
      l.set(12, y, T4);
      l.set(13, y, v === 4 ? S1 : T5);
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

/**
 * rime.ts's ice ramps, for the Rimebound wall's N–S pieces drawn here.
 * TODO: export them from rime.ts and drop this copy.
 */
const ICE_INK = 0x241f2a;
const ICE = [0x323c48, 0x4e5c6a, 0x74869a, 0x9cacba, 0xc2ccd6];
const RIME_CRUST = [0x98a4ac, 0xc8ced4];

/**
 * Rimebound N–S run seen from above: the same dark ice blocks as the E–W run's face, frost along the
 * lit west lip, and a crest of ice shards standing up the middle, each shading to the east.
 * (A pale rimed top read as a concrete slab beside the dark E–W run.)
 */
function rimeRunV(p: Pix, y0: number, y1: number) {
  const SHARD = [2, 1, 3, 2, 1, 3, 1, 2];
  for (let y = y0; y < y1; y++) {
    const fy = y - WALL_TOP,
      course = Math.floor(fy / 4);
    p.set(3, y, ICE_INK);
    p.set(4, y, RIME_CRUST[mod(fy, 8) === 5 ? 0 : 1]);
    for (let x = 5; x < 13; x++) {
      const joint = mod(fy, 4) === 3 || x === (course & 1 ? 6 : 11);
      p.set(x, y, joint || x === 12 ? ICE[0] : ICE[1]);
    }
    // the rime crust along the spine the shards stand in
    p.set(8, y, RIME_CRUST[0]);
    p.set(13, y, ICE_INK);
  }
  // the crest: a shard rooted every other row, alternately left and right of the spine, its tip lit
  for (let y = y0 + 1; y < y1; y++) {
    const fy = y - WALL_TOP;
    if (mod(fy, 2)) continue;
    const h = SHARD[mod(fy >> 1, 8)] + 1,
      x = mod(fy >> 1, 2) ? 9 : 8;
    for (let j = 0; j < h; j++) {
      const yy = y - j;
      if (yy < y0 || yy >= y1) continue;
      p.set(x, yy, j === h - 1 ? ICE[4] : ICE[3]);
      p.set(x + 1, yy, ICE_INK);
    }
    if (y - h >= y0) p.set(x, y - h, ICE_INK);
  }
}

/**
 * A Rimebound piece with a N–S run: the E–W halves are the run rime.ts draws, cut from its straight
 * piece; where runs turn or end, a short square-cut length of that run stands as the pier.
 */
function rimePiece(links: number): Pix {
  const n = links & 1,
    e = links & 2,
    s = links & 4,
    w = links & 8;
  const p = new Pix(16, 16 + WALL_TOP);
  if (n && s && !e && !w) {
    rimeRunV(p, 0, 16 + WALL_TOP);
    return p;
  }
  const run = rimeWall(10, WALL_TOP);
  const copy = (x0: number, x1: number) => {
    for (let y = 0; y < p.h; y++) for (let x = x0; x < x1; x++) if (run.has(x, y)) p.set(x, y, run.col(x, y));
  };
  if (n) rimeRunV(p, 0, 8);
  if (w) copy(0, 8);
  if (e) copy(8, 16);
  // the pier: the run's own blocks, crust and shards, its ends cut square and inked
  copy(3, 13);
  for (let y = 2; y < 18; y++) {
    if (!w) p.set(2, y, ICE_INK);
    if (!e) p.set(13, y, ICE_INK);
  }
  if (s) rimeRunV(p, 8, 16 + WALL_TOP);
  return p;
}

/** 16×18 wall piece: a pillar with runs to each linked edge (N=1 E=2 S=4 W=8). */
export function wallSprite(f: Faction, links: number): Pix {
  if (f === 'wild') return wildWall(links, WALL_TOP);
  if (f === 'rime') return links === 0 || links === 10 ? rimeWall(links, WALL_TOP) : rimePiece(links);
  const p = new Pix(16, 16 + WALL_TOP);
  const n = links & 1,
    e = links & 2,
    s = links & 4,
    w = links & 8;
  const crown = f === 'crown';
  // a straight N–S piece is the run alone (a pier or post at every piece stacked them like rooks)
  if (n && s && !e && !w) {
    if (crown) crownRunV(p, 0, 16 + WALL_TOP);
    else hornRunV(p, 0, 16 + WALL_TOP);
    return p;
  }
  if (crown) {
    if (n) crownRunV(p, 0, 8);
    if (w) crownRunH(p, 0, 8);
    if (e) crownRunH(p, 8, 16);
    crownPillar(p, !!e, !!w, !!s);
    if (s) crownRunV(p, 8, 16 + WALL_TOP);
  } else {
    if (n) hornRunV(p, 0, 8);
    if (w) hornRunH(p, 0, 8);
    if (e) hornRunH(p, 8, 16);
    hornPost(p);
    // the run south of the post stands in front of its foot
    if (s) hornRunV(p, 10, 16 + WALL_TOP);
  }
  return p;
}
