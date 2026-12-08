/**
 * The Free Companies' buildings: a camp that could be packed by sunset. Patched canvas tents on
 * timber poles, covered wagons, a laager of wagons for the Fortified Camp, crates and powder kegs,
 * and ochre pennants with a team stripe and a coin sigil. Grim and muted (docs/ART-DIRECTION.md);
 * drawn weathered already, so they skip weather.ts.
 *
 * Draw functions work in canvas pixels; `F` is the y of the footprint's top row and the canvas is
 * `size*16` wide, `size*16 + top` tall. Team colour is the placeholder ramp (TK).
 */
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2, vnoise } from '../Pix';
import { TEAM_KEY } from '../palette';
import { FLAME } from './gags';
import { ball, column, slab, speckle, tone } from '../frames/kit';
import * as Z from '../companiesPalette';

// (the weathered peoples' ink, a warm brown-black: a pure near-black line read heavier, toward cartoon)
const INK = 0x221a14;
/** Patched tent canvas, dark → light: oatmeal gone grey with road dust. */
const CANVAS = Z.CANVAS;
/** The companies' ochre for patches and pennants (the bible's top four steps: desaturated, never side 2's gold). */
const OCHRE = Z.OCHRE.slice(1);
const { DRAB, MADDER, SACK, STEEL, COIN } = Z;
/** A second patch colour: slate. */
const SLATE = [0x2c3036, 0x464c54, 0x626a72];
const WOOD = [0x2a2018, 0x40322a, 0x58463a, 0x705a48, 0x86705a];
const IRON = [0x26272a, 0x3e4146, 0x5c6066, 0x7c8086];
const GOLD = [0x5a4422, 0x8a6a30, 0xb08c48];
/** Tarnished brass for the pennants (the kit's R.gold). */
const BRASS = [0x5a4422, 0x7e6030, 0xa08040, 0xbea060];
const EARTH = [0x3a3024, 0x4a3e2e, 0x5c4e3a];
const STRAW = [0x5a4e34, 0x76683e, 0x928250];
// (kept under the team swap's red test, r < 1.45 g: a redder fire turned teal on side 0)
const FIRE = [0x765628, 0xd09a40, 0xf0c060];
const BONE = 0xc8bca0;
/** Goose-grey fletching. */
const BONE_F = 0xa8a294;
// team placeholder ramp (swapped for the owner's colours at bake time), a step lighter through its middle: the
// camp's cloth in the second-darkest sank at night into the canvas's own blue-graded shade (a teal side's hems and
// tied-back flaps at L 33 on canvas at L 34, ΔE 18 with tools/audit/teamcheck.mjs), and its colour read only on flags
const TK = [TEAM_KEY[1], TEAM_KEY[2], TEAM_KEY[3], TEAM_KEY[4], TEAM_KEY[5], TEAM_KEY[5]];

type Emit = NonNullable<Hero['emitters']>;
/**
 * The work frame being drawn, 0 for the building at rest: the camp in motion (hero.ts `work`) is the same drawing
 * with its flags in another fold of the wind, its fires in another flicker and its horses shifting.
 */
let beat = 0;
/** `work`: three frames of motion, played while it works or, `always`, the whole time (a fire, a picket of horses). */
function hero(size: number, top: number, fn: (p: Pix, F: number, S: number) => void, emitters?: Emit, work?: { always?: boolean }): Hero {
  const draw = () => {
    const S = size * 16;
    const p = new Pix(S, S + top);
    fn(p, top, S);
    return p;
  };
  return {
    top,
    emitters,
    draw,
    work: work && {
      n: 3,
      always: work.always,
      // (i counts from 1: mwBuildings draws work1 as draw(1))
      draw: (i: number) => {
        beat = i;
        try {
          return draw();
        } finally {
          beat = 0;
        }
      },
    },
  };
}

/** Draw on a fresh layer, ink its silhouette, then lay it over what is there. */
function layer(p: Pix, fn: (q: Pix) => void, ink = true) {
  const q = new Pix(p.w, p.h);
  fn(q);
  if (ink) q.outline(INK);
  p.blit(q, 0, 0);
}

/** A few dirt flecks and a peg or two at the footprint's edge: the terrain already tramples the yard. */
function ground(p: Pix, F: number, S: number, seed: number) {
  for (let i = 0; i < S / 3; i++) {
    const a = hash2(i, seed, 1) * Math.PI * 2,
      r = 0.82 + hash2(i, seed, 2) * 0.16;
    const x = Math.round(S / 2 + Math.cos(a) * r * (S / 2 - 2)),
      y = Math.round(F + S / 2 + Math.sin(a) * r * (S / 2 - 2));
    p.set(x, y, EARTH[hash2(i, seed, 3) < 0.5 ? 1 : 0]);
    if (hash2(i, seed, 4) < 0.3) p.set(x + 1, y, EARTH[2]);
  }
}

/** A covered wagon side-on: spoked wheels, a plank bed and hooped canvas. `cover` false leaves it open. */
function wagon(p: Pix, x: number, base: number, w: number, seed: number, cover = true, load?: (q: Pix, x: number, y: number, w: number) => void) {
  const wr = 3;
  const bedY = base - wr * 2 - 1;
  layer(p, (q) => {
    // bed
    q.rect(x, bedY, w, 3, WOOD[2]);
    q.rect(x, bedY, w, 1, WOOD[3]);
    for (let xx = x + 3; xx < x + w; xx += 4) q.set(xx, bedY + 1, WOOD[1]);
    // shaft
    q.line(x - 4, bedY + 3, x, bedY + 2, WOOD[1]);
    if (cover) {
      const ch = Math.round(w * 0.45);
      for (let y = bedY - ch; y < bedY; y++) {
        const t = (y - (bedY - ch)) / ch;
        const inset = Math.round(Math.max(0, 1 - t * 3) * 2);
        for (let xx = x + 1 + inset; xx < x + w - 1 - inset; xx++) q.set(xx, y, CANVAS[t < 0.3 ? 4 : xx < x + w / 2 ? 3 : 2]);
      }
      // hoops showing through, a patch
      for (let xx = x + 3; xx < x + w - 2; xx += 5) for (let y = bedY - ch + 1; y < bedY; y++) if (q.has(xx, y)) q.set(xx, y, CANVAS[1]);
      q.rect(x + 2 + Math.floor(hash2(seed, 3, 2) * (w - 7)), bedY - ch + 2, 3, 2, OCHRE[2]);
    } else load?.(q, x, bedY, w);
  });
  // wheels in front of everything
  for (const wx of [x + wr, x + w - wr - 1]) {
    layer(p, (q) => {
      q.ellipse(wx, base - wr, wr, wr, WOOD[1]);
      // the dark between the spokes: near-black, never pure black (#000 is banned and read as a hole)
      q.ellipse(wx, base - wr, wr - 1, wr - 1, 0x1e1812);
      for (let y = base - wr * 2; y <= base; y++) for (let xx = wx - wr; xx <= wx + wr; xx++) if (!q.has(xx, y) && Math.hypot(xx - wx, y - (base - wr)) <= wr - 1) q.set(xx, y, 0x1e1812);
      q.line(wx - wr + 1, base - wr, wx + wr - 1, base - wr, WOOD[2]);
      q.line(wx, base - wr * 2 + 1, wx, base - 1, WOOD[2]);
      q.set(wx, base - wr, IRON[2]);
    });
  }
}

/**
 * A swallow-tailed pennant on a pole, the stakes' flag in small: the owner's colour, its top edge lit, a coin on it.
 * Every camp building flies it, so a base reads as one chain of pennants (ART-BIBLE §6).
 */
function pennant(p: Pix, x: number, base: number, h: number, flip = false) {
  p.rect(x, base - h, 1, h, WOOD[1]);
  p.set(x, base - h - 1, GOLD[2]);
  const d = flip ? -1 : 1;
  for (let i = 0; i < 9; i++) {
    const fx = x + d * (i + 1);
    const span = i < 6 ? 5 : i === 6 ? 4 : 2;
    // in the wind a ripple runs out along the fly, the free end most
    const dy = beat && i > 2 ? Math.round(Math.sin(i * 0.9 - beat * 2.1) * (i / 7)) : 0;
    for (let j = 0; j < span; j++) {
      // the swallow tail: a notch in the middle of the fly end
      if (i >= 7 && j >= 1 && j <= 2) continue;
      p.set(fx, base - h + j + dy, j === 0 ? TK[4] : j === span - 1 ? TK[1] : i === 4 ? TK[1] : TK[2]);
    }
  }
  p.set(x + d * 2, base - h + 1, COIN[3]);
  p.set(x + d * 3, base - h + 1, COIN[2]);
  p.set(x + d * 2, base - h + 2, COIN[2]);
  p.set(x + d * 3, base - h + 2, COIN[1]);
}

function crate(p: Pix, x: number, y: number, s = 5) {
  layer(p, (q) => {
    q.rect(x, y, s, s, WOOD[3]);
    q.rect(x, y, s, 1, WOOD[4]);
    q.line(x, y + s - 1, x + s - 1, y, WOOD[1]);
  });
}

function barrel(p: Pix, x: number, y: number, powder = false) {
  layer(p, (q) => {
    q.rect(x, y, 4, 5, powder ? 0x2e2a26 : WOOD[2]);
    q.rect(x, y, 1, 5, powder ? 0x46403a : WOOD[3]);
    q.rect(x, y + 1, 4, 1, IRON[1]);
    q.rect(x, y + 3, 4, 1, IRON[1]);
    if (powder) q.set(x + 2, y + 2, OCHRE[3]);
  });
}

/** A small strongbox, iron-banded, a brass lock. */
function strongbox(p: Pix, x: number, y: number) {
  layer(p, (q) => {
    q.rect(x, y, 6, 4, WOOD[2]);
    q.rect(x, y, 6, 1, WOOD[3]);
    q.rect(x + 1, y, 1, 4, IRON[2]);
    q.rect(x + 4, y, 1, 4, IRON[2]);
    q.set(x + 2, y + 2, GOLD[2]);
    q.set(x + 3, y + 2, GOLD[2]);
  });
}

/** A heavy balance scale on a post: the tallyman's sign. */
function scale(p: Pix, cx: number, base: number) {
  // weighing, the beam tips one way and back the other
  const t = [0, 1, 0, -1][beat];
  layer(p, (q) => {
    q.rect(cx, base - 12, 1, 12, WOOD[1]);
    q.line(cx - 5, base - 11 + t, cx + 5, base - 11 - t, GOLD[1]);
    q.rect(cx - 6, base - 9 + t, 3, 2, GOLD[2]);
    q.rect(cx + 4, base - 8 - t, 3, 2, GOLD[2]);
    q.line(cx - 5, base - 10 + t, cx - 5, base - 9 + t, GOLD[0]);
    q.line(cx + 5, base - 10 - t, cx + 5, base - 8 - t, GOLD[0]);
  });
}

/**
 * A horse in profile facing right, hooves on the stamp's last row: ears, a lit head with an eye, the
 * mane down the neck, a lit back, near legs in the coat and far legs a step darker, a hanging tail.
 * A head taller than a worker beside it, as a remount should be.
 */
const HORSE = [
  '.................MM.....',
  '................MLLL....',
  '...............MLLLLL...',
  '..............MLLLCELL..',
  '.............MLLLCCCLLL.',
  '............MLLLCCCDLLLC',
  '...........MLLLCCC..DCCD',
  '..........MLLLCCC....DD.',
  '...LLLLLLMLLLCCCC.......',
  '..LLLLLLLLLLLCCCCC......',
  '.MCLLCCCCCCCCCCCCCD.....',
  'MMCCCCCCCCCCCCCCCCD.....',
  'M.CCCCCCCCCCCCCCCCD.....',
  'M.DCCCCCCCCCCCCCCDD.....',
  'M..DDDDDDDDDDDDDDD......',
  'M..CC..D......D.CC......',
  '...CC..D......D.CC......',
  '...CC..D......D.CC......',
  '....C..D......D..C......',
  '....H..H......H..H......',
];
/** Coats, dark → light, with the mane: a bay, a dun-grey and a dark brown. */
const COATS = [
  { c: [0x3a2a1e, 0x5a4030, 0x7a5a40], m: 0x1e1814 },
  { c: [0x4a4842, 0x68645a, 0x8c867a], m: 0x2a2824 },
  { c: [0x2e2620, 0x443830, 0x5e4e40], m: 0x1a1612 },
];
/** The horse with its head dipped a row to crop (the head and neck forward of the withers lowered). */
const HORSE_DIP = HORSE.map((r, j) => (j > 8 ? r : r.slice(0, 15) + (j ? HORSE[j - 1].slice(15) : '.'.repeat(r.length - 15))));
/** The horse swishing its tail. */
const HORSE_SWISH = HORSE.map((r, j) => (j >= 11 && j <= 14 ? '.' + r[0] + r.slice(2) : r));
function horse(p: Pix, x: number, base: number, coat: number, flip = false) {
  const k = COATS[coat];
  // on the picket line each shifts in its own time: crops, swishes, stands
  const art = beat ? [HORSE, HORSE_DIP, HORSE_SWISH][(beat + coat) % 3] : HORSE;
  layer(p, (q) => q.stamp(x, base - HORSE.length + 1, art, { L: k.c[2], C: k.c[1], D: k.c[0], M: k.m, H: 0x1e1812, E: INK }, flip));
}

/** A riding saddle thrown over a rail at (x, y): the seat, pommel and cantle, a team-hemmed blanket, a stirrup. */
function saddle(p: Pix, x: number, y: number, leather: number[]) {
  layer(p, (q) => {
    // the blanket hanging both sides of the rail
    q.rect(x, y, 9, 5, OCHRE[1]);
    q.rect(x, y, 9, 1, OCHRE[2]);
    q.rect(x, y + 4, 9, 1, TK[2]);
    // seat dipping between a high pommel and cantle
    q.rect(x + 1, y - 2, 7, 3, leather[1]);
    q.rect(x + 1, y - 3, 2, 1, leather[2]);
    q.rect(x + 6, y - 4, 2, 2, leather[1]);
    q.rect(x + 2, y - 2, 3, 1, leather[2]);
    q.rect(x + 3, y + 1, 1, 5, leather[0]);
  });
  // the stirrup iron below the blanket
  p.rect(x + 2, y + 6, 3, 1, IRON[2]);
  p.set(x + 2, y + 5, IRON[1]);
  p.set(x + 4, y + 5, IRON[1]);
}

/** Field stone, dark → light: the fire ring and the stake's footing. */
const STONE = [0x2c2a28, 0x423e38, 0x5a544c, 0x746c62, 0x8c8478];
/** The dark inside a tent or a wagon's mouth (never pure black, which read as a hole). */
const DARK = [0x0e0a08, 0x1e1812, 0x2a2018];
/** Lamplight: lighting.ts's LAMP colours, so a lit doorway glows after dusk (a block of 2×2 or more, a bright core). */
const LAMP = 0xe8c560,
  LAMP_HI = 0xfff0b0;

/** A sack of meal stood on end, (x, foot) its centre and its foot: pale canvas, the neck tied off. */
function mealSack(q: Pix, x: number, foot: number) {
  ball(q, x, foot - 3, 2.6, 3.2, CANVAS, 0.15);
  q.rect(x - 1, foot - 7, 2, 1, CANVAS[1]);
  q.set(x - 1, foot - 8, CANVAS[3]);
  q.set(x, foot - 8, CANVAS[2]);
}

/** A sack of earth: a lumpy pillow lit from the upper left, its tie at one end. */
function sack(q: Pix, x: number, y: number, w: number, seed: number) {
  ball(q, x + w / 2, y + 1.5, w / 2, 2, SACK, 0.1 + hash2(x, y, seed) * 0.15);
  q.set(x + (seed & 1 ? 0 : w - 1), y + 1, SACK[0]);
}

/**
 * A breastwork of earth sacks bowed toward the viewer: `n` sacks `w` wide centred on `cx`, their feet on `foot`,
 * the ends `bow` px further back; each course up holds one sack fewer. `gap` leaves a way through the middle.
 */
function sackLine(p: Pix, cx: number, foot: number, n: number, rows: number, seed: number, w = 6, bow = 3, gap = 0) {
  for (let r = 0; r < rows; r++)
    layer(p, (q) => {
      const m = n - r;
      for (let k = 0; k < m; k++) {
        const c = k - (m - 1) / 2;
        if (Math.abs(c) < gap) continue;
        const d = c / Math.max(1, (m - 1) / 2);
        sack(q, Math.round(cx - (m * w) / 2 + k * w), Math.round(foot - 4 - r * 3 - d * d * bow), w, seed + k * 7 + r * 31);
      }
    });
}

/** A spoked wheel: a lit rim, six pale spokes on the dark between them, an iron hub. */
function wheel(q: Pix, cx: number, cy: number, r: number) {
  q.ellipse(cx, cy, r, r, (x, y, nx, ny) => {
    const d = Math.sqrt(nx * nx + ny * ny);
    if (d > 0.7) return tone(WOOD, 0.55 - ny * 0.3 - nx * 0.15, x, y);
    return Math.abs(Math.sin(Math.atan2(ny, nx) * 3)) < 0.3 ? WOOD[3] : WOOD[0];
  });
  q.set(Math.round(cx), Math.round(cy), IRON[3]);
}

/**
 * The company's covered wagon, side-on: a plank bed on two wheels, a bonnet of patched canvas on hoops with the
 * owner's colour along its hem, the shafts let down at the front. (x, base) are its left end and the wheels' foot.
 */
function coveredWagon(p: Pix, x: number, base: number, w: number, seed: number, front: -1 | 1 = -1, load?: (q: Pix, x: number, bed: number) => void) {
  const bed = base - 9;
  layer(p, (q) => {
    const sx = front < 0 ? x : x + w - 1;
    q.line(sx, bed + 3, sx + front * 6, base - 1, WOOD[1]);
    q.line(sx, bed + 2, sx + front * 6, base - 2, WOOD[2]);
  });
  layer(p, (q) => {
    slab(q, [[x, bed], [x + w - 1, bed], [x + w - 1, bed + 4], [x, bed + 4]], WOOD, 0.6, 0.35);
    q.rect(x, bed, w, 1, WOOD[4]);
    for (let i = x + 2; i < x + w; i += 3) q.set(i, bed + 2, WOOD[1]);
  });
  if (load) layer(p, (q) => load(q, x, bed));
  else
    layer(p, (q) => {
      const hgt = Math.round(w * 0.42);
      for (let i = 1; i < w - 1; i++) {
        const h = Math.round(Math.sqrt(Math.sin(((i + 0.5) / w) * Math.PI)) * hgt);
        for (let y = bed - h; y < bed; y++) q.set(x + i, y, tone(CANVAS, 0.92 - (y - bed + h) / (hgt + 4) - (i > w * 0.7 ? 0.2 : 0), x + i, y));
      }
      // the hoops through the canvas, a patch, the owner's colour along the hem
      for (let i = 3; i < w - 2; i += 5) for (let y = bed - hgt; y < bed - 1; y++) if (q.has(x + i, y)) q.set(x + i, y, CANVAS[1]);
      const px = x + 2 + Math.floor(hash2(seed, 3, 2) * (w - 8));
      const mad = hash2(seed, 4, 2) < 0.5;
      q.rect(px, bed - hgt + 3, 3, 3, mad ? MADDER[2] : DRAB[2]);
      q.set(px, bed - hgt + 3, mad ? MADDER[3] : DRAB[3]);
      for (let i = 1; i < w - 1; i++) q.set(x + i, bed - 1, TK[i < w * 0.6 ? 3 : 1]);
      // the puckered opening at the back
      const ox = front < 0 ? x + w - 2 : x + 1;
      q.rect(ox, bed - hgt + 3, 1, hgt - 4, DARK[1]);
    });
  layer(p, (q) => {
    wheel(q, x + 4, base - 4, 3.6);
    wheel(q, x + w - 5, base - 4, 3.6);
  });
}

/**
 * The home stake: a tall pole stood in a ring of stones, flying the owner's swallow-tailed pennant with the coin
 * sigil. The same flag as every stake on the map (render/Props.ts): the chain starts here.
 */
function homeStake(p: Pix, x: number, foot: number, h: number, big = true) {
  const top = foot - h;
  layer(p, (q) => {
    column(q, x, top, foot, 0.6, WOOD, 0.1);
    q.set(x, top - 1, BRASS[3]);
    q.set(x, top - 2, BRASS[2]);
  });
  layer(p, (q) => q.ellipse(x, foot, 3, 1.4, (xx, yy, nx) => tone(STONE, 0.6 - nx * 0.3, xx, yy)));
  // (the fly end lifts, drops and folds back in the wind as the camp works)
  const w = (big ? 11 : 8) - (beat === 3 ? 2 : 0),
    fh = big ? 9 : 7,
    lift = [0, -2, 1, 0][beat];
  layer(p, (q) => {
    // swallow-tailed, the fly end dipping in the wind
    slab(q, [[x + 1, top], [x + w, top + 1 + lift], [x + w - 3, top + Math.floor(fh / 2) + (lift >> 1)], [x + w, top + fh + lift], [x + 1, top + fh - 1]], TK, 0.72, 0.35);
    for (let y = top; y < top + fh; y++) if (q.has(x + w - 5, y)) q.set(x + w - 5, y, TK[1]);
    const cx = x + (big ? 3 : 2),
      cy = top + (big ? 3 : 2);
    q.rect(cx, cy, big ? 3 : 2, big ? 3 : 2, COIN[2]);
    q.set(cx, cy, COIN[3]);
    if (big) q.set(cx + 2, cy + 2, COIN[0]);
  });
}

/**
 * A ridge tent, its ridge running across the view (the approved HQ frame): the long south slope in shade, the
 * west gable facing the light with the door, its flaps striped in the owner's colour and lamplight inside.
 * (x, y) is the ridge's west end, `len` its length, `h` the drop to the eaves.
 */
function campTent(p: Pix, x: number, y: number, len: number, h: number, seed: number) {
  const eave = y + h,
    sx = Math.round(h * 0.18);
  const ax = x + Math.round(h * 0.22);
  layer(p, (q) => {
    slab(q, [[x, y], [x + len, y], [x + len + sx + 2, eave], [x - sx, eave]], CANVAS, 0.44, 0.22);
    // patches sewn on, a madder square and a drab one
    const p1 = x + Math.round(len * (0.45 + hash2(seed, 1, 1) * 0.2)),
      p2 = x + Math.round(len * 0.25);
    slab(q, [[p1, y + 5], [p1 + 5, y + 5], [p1 + 6, y + 10], [p1 + 1, y + 10]], MADDER, 0.5, 0.2);
    slab(q, [[p2, y + h - 11], [p2 + 4, y + h - 11], [p2 + 4, y + h - 7], [p2, y + h - 7]], DRAB, 0.55, 0.2);
    // seams down the slope, and the owner's colour along the eaves
    for (let k = 1; k < 4; k++) {
      const t = k / 4;
      q.line(Math.round(x + len * t), y + 1, Math.round(x - sx + (len + 2 * sx + 2) * t), eave - 1, CANVAS[1]);
    }
    for (let i = x - sx; i <= x + len + sx + 2; i++) if (q.has(i, eave)) q.set(i, eave, (i & 3) === 0 ? CANVAS[0] : TK[2]);
    q.line(x - 1, y - 1, x + len + 1, y - 1, WOOD[3]);
    speckle(q, x - sx, y + h - 6, len + 2 * sx + 2, 6, CANVAS[0], 0.12, seed);
  });
  // the gable end, lit, its canvas sagging between the guy points
  layer(p, (q) => {
    slab(q, [[ax, y], [x - sx - 1, eave + 2], [ax + Math.round(h * 0.62), eave + 2]], CANVAS, 0.74, 0.28);
    for (let k = -1; k <= 1; k += 2) q.line(ax, y + 2, ax + k * Math.round(h * 0.3), eave + 1, CANVAS[2]);
  });
  // the door: dark inside, lamplight on the floor, the flaps tied back in the owner's stripes
  layer(p, (q) => {
    const dy = y + Math.round(h * 0.38),
      dw = Math.round(h * 0.2);
    slab(q, [[ax, dy], [ax - dw, eave + 1], [ax + dw, eave + 1]], DARK, 0.4, 0);
    q.rect(ax - 1, eave - 3, 2, 3, LAMP);
    q.set(ax, eave - 2, LAMP_HI);
    q.line(ax - 1, dy - 2, ax - dw - 2, eave + 1, TK[4]);
    q.line(ax - 1, dy - 1, ax - dw - 1, eave + 1, TK[2]);
    q.line(ax + 1, dy - 1, ax + dw + 1, eave + 1, TK[3]);
    q.line(ax + 1, dy - 2, ax + dw + 2, eave + 1, TK[1]);
  });
  // the poles' tips over the ridge, guy lines out to pegs
  p.rect(x, y - 4, 1, 3, WOOD[2]);
  p.rect(x + len, y - 4, 1, 3, WOOD[1]);
  p.line(x + len + 1, y, x + len + sx + 6, eave + 2, WOOD[2]);
  p.set(x + len + sx + 6, eave + 3, WOOD[3]);
}

/** A trestle map table, a map weighted flat on it with a madder mark. */
function mapTable(p: Pix, x: number, y: number, w = 10) {
  layer(p, (q) => {
    q.rect(x + 1, y + 2, 1, 4, WOOD[1]);
    q.rect(x + w - 2, y + 2, 1, 4, WOOD[1]);
    slab(q, [[x, y], [x + w - 1, y], [x + w - 1, y + 2], [x, y + 2]], WOOD, 0.75, 0.3);
  });
  layer(p, (q) => {
    q.rect(x + 2, y - 1, w - 4, 2, CANVAS[4]);
    q.set(x + 4, y - 1, MADDER[3]);
    q.set(x + 5, y, MADDER[2]);
    q.set(x + w - 4, y - 1, CANVAS[2]);
  });
}

/** A brazier of coals on three legs: firelight (lighting.ts's FLAME, so it glows after dark). */
function brazier(p: Pix, x: number, y: number) {
  layer(p, (q) => {
    q.line(x - 2, y + 4, x - 1, y + 1, IRON[1]);
    q.line(x + 2, y + 4, x + 1, y + 1, IRON[1]);
    q.rect(x, y + 1, 1, 3, IRON[0]);
    q.rect(x - 2, y - 1, 5, 2, IRON[2]);
    q.rect(x - 2, y - 1, 5, 1, IRON[3]);
  });
  p.rect(x - 1, y - 3, 3, 2, FLAME[0]);
  p.set(x, y - 3, LAMP_HI);
  // the flame's tongue flickers: up, leaning, low with a spark over it
  const [tx, ty] = [[0, -4], [0, -5], [-1, -4], [1, -4]][beat];
  p.set(x + tx, y + ty, FLAME[1]);
  if (beat === 1) p.set(x, y - 4, FLAME[0]);
  if (beat === 3) p.set(x - 1, y - 6, FLAME[1]);
}

// ---------------------------------------------------------------------------
// The buildings

/**
 * The company standard on its own tall pole, (x, foot) the pole's foot: a banner hung from a crossbar in the owner's
 * colour, bordered in ochre, the coin sigil big on it and a swallow-tailed foot that stirs in the wind. The same
 * colours as every stake's flag, at the size of a castle's banner: the camp's mark at 1×.
 */
function standard(p: Pix, x: number, foot: number, h: number, stones = true) {
  const top = foot - h;
  layer(p, (q) => {
    if (stones) q.ellipse(x, foot, 4, 1.6, (xx, yy, nx) => tone(STONE, 0.6 - nx * 0.3, xx, yy));
    q.rect(x, top, 1, h, WOOD[3]);
    q.rect(x + 1, top, 1, h, WOOD[1]);
    q.rect(x - 7, top + 3, 16, 1, WOOD[3]);
    q.rect(x - 7, top + 4, 16, 1, WOOD[1]);
    q.rect(x, top - 3, 2, 3, BRASS[2]);
    q.set(x, top - 3, BRASS[3]);
  });
  const bw = 14,
    bh = 17,
    x0 = x - 6,
    y0 = top + 5;
  const sway = [0, 1, 0, -1][beat];
  layer(p, (q) => {
    for (let j = 0; j < bh + 5; j++) {
      const dx = Math.round((sway * j) / (bh + 4));
      for (let i = 0; i < bw; i++) {
        // the swallow tail: a notch cut up into the foot
        if (j >= bh && Math.abs(i - (bw - 1) / 2) < (j - bh + 1) * 1.5) continue;
        if (j >= bh && (i === 0 || i === bw - 1) && j === bh + 4) continue;
        const edge = i === 0 || i === bw - 1 || j === 0;
        // hung cloth folds: light, then shade, across it
        const fold = [0.85, 0.7, 0.55, 0.5, 0.62, 0.74, 0.66, 0.5, 0.42, 0.5, 0.6, 0.5, 0.4, 0.3][i];
        q.set(x0 + i + dx, y0 + j, edge ? (i === bw - 1 ? OCHRE[1] : OCHRE[3]) : tone(TK, fold - j * 0.008, x0 + i, y0 + j));
      }
    }
    // the coin: a round of tarnished gold, lit on its upper left
    const cx = x0 + 7 + Math.round((sway * 8) / (bh + 4)),
      cy = y0 + 8;
    q.ellipse(cx, cy, 3.4, 3.4, (_x, _y, nx, ny) => (nx + ny < -0.6 ? COIN[3] : nx + ny > 0.7 ? COIN[0] : nx * nx + ny * ny < 0.2 ? COIN[1] : COIN[2]));
  });
}

/**
 * The command pavilion: a great square marquee on a king pole, its roof pitched from the peak and sagging between
 * the hips (the left slope in the light), a scalloped valance in the owner's colour and ochre round the eaves, canvas
 * walls on corner poles, guy lines out to pegs, and an open front with its flaps tied back on the lamplit map table.
 * (cx, apex) the peak, `eave` and `foot` the walls' top and foot, `hw` half the walls' width.
 */
function pavilion(p: Pix, cx: number, apex: number, eave: number, foot: number, hw: number, seed: number) {
  const rw = hw + 3;
  // guy lines from the eaves' corners out to their pegs, behind everything
  for (const d of [-1, 1]) {
    p.line(cx + d * rw, eave + 1, cx + d * (rw + 5), foot + 2, d < 0 ? WOOD[3] : WOOD[2]);
    p.set(cx + d * (rw + 5), foot + 3, WOOD[1]);
  }
  // the walls: lit on the west face, shaded on the east, seamed, darkening to the foot
  layer(p, (q) => {
    for (let y = eave; y <= foot; y++)
      for (let x = cx - hw; x <= cx + hw; x++) {
        const side = x < cx - hw + 5 ? 0.78 : x > cx + hw - 5 ? 0.34 : 0.56;
        q.set(x, y, tone(CANVAS, side - ((y - eave) / (foot - eave)) * 0.16, x, y));
      }
    for (let x = cx - hw + 5; x < cx + hw - 4; x += 6) q.line(x, eave + 1, x, foot, CANVAS[1]);
    for (const x of [cx - hw + 5, cx + hw - 5]) q.line(x, eave, x, foot, CANVAS[0]);
    // the owner's colour in a band along the foot
    q.rect(cx - hw, foot - 1, hw * 2 + 1, 2, TK[2]);
    q.rect(cx - hw, foot - 1, 5, 1, TK[4]);
    speckle(q, cx - hw, foot - 8, hw * 2 + 1, 7, CANVAS[0], 0.1, seed);
  });
  // the open front: the dark inside, the flaps tied back in the owner's stripes, the map table under the lamp
  const dw = Math.round(hw * 0.36),
    dt = eave + 6;
  layer(p, (q) => {
    slab(q, [[cx - dw + 2, dt], [cx + dw - 2, dt], [cx + dw, foot], [cx - dw, foot]], DARK, 0.5, 0);
    q.rect(cx - dw + 2, dt, dw * 2 - 3, 2, DARK[0]);
  });
  layer(p, (q) => {
    for (const d of [-1, 1]) {
      const x = cx + d * (dw + 1);
      slab(q, [[x - 1, dt - 2], [x + 1, dt - 2], [x + d * 2 + 1, foot], [x + d * 2 - 2, foot]], TK, d < 0 ? 0.8 : 0.45, 0.2);
      q.line(x - 1 + (d > 0 ? 1 : 0), dt - 1, x + d * 2 - 1 + (d > 0 ? 1 : 0), foot, d < 0 ? OCHRE[3] : OCHRE[1]);
      q.rect(x + d - 1, dt + 9, 3, 1, Z.LEATHER[2]);
    }
  });
  mapTable(p, cx - 6, foot - 6, 12);
  layer(p, (q) => {
    // the hanging lamp over the table (a 2×3 block of lamplight: lighting.ts throws its pool at night)
    q.rect(cx, dt + 1, 1, 4, IRON[2]);
    q.rect(cx - 1, dt + 5, 3, 1, IRON[3]);
    q.rect(cx - 1, dt + 6, 3, 3, LAMP);
    q.set(cx, dt + 7, LAMP_HI);
  });
  // the roof: pitched from the king pole, sagging between the hips; the west slope lit, the east in shade
  const hipL = (y: number) => cx - 2 - (rw - 2) * Math.pow((y - apex) / (eave - apex), 1.35);
  const hipR = (y: number) => cx + 2 + (rw - 2) * Math.pow((y - apex) / (eave - apex), 1.35);
  layer(p, (q) => {
    for (let y = apex; y <= eave; y++) {
      const l = Math.round(hipL(y)),
        r = Math.round(hipR(y)),
        t = (y - apex) / (eave - apex);
      // the front face between the hips' lines, the side slopes outside them
      const fl = cx - 2 - (hw - 4) * t,
        fr = cx + 2 + (hw - 4) * t;
      for (let x = l; x <= r; x++) q.set(x, y, tone(CANVAS, x < fl ? 0.86 : x > fr ? 0.3 : 0.62 - t * 0.12, x, y));
    }
    // the hips and the seams running down from the peak, a patch sewn on
    for (const [d, c] of [[-1, CANVAS[4]], [1, CANVAS[0]]] as const) q.line(cx + d * 2, apex + 1, cx + d * (hw - 3), eave, c);
    for (const k of [-0.5, 0, 0.5]) q.line(cx + Math.round(k * 2), apex + 3, cx + Math.round(k * (hw - 4)), eave - 1, CANVAS[1]);
    const px = cx + 3 + Math.round(hash2(seed, 2, 2) * 4);
    slab(q, [[px, eave - 12], [px + 5, eave - 12], [px + 6, eave - 7], [px + 1, eave - 7]], MADDER, 0.5, 0.2);
    slab(q, [[cx - 11, eave - 6], [cx - 7, eave - 6], [cx - 7, eave - 3], [cx - 12, eave - 3]], DRAB, 0.6, 0.2);
  });
  // the valance round the eaves: scallops of the owner's colour and ochre
  layer(p, (q) => {
    for (let x = cx - rw; x <= cx + rw; x++) {
      const k = (x - cx + rw) % 6,
        band = Math.floor((x - cx + rw) / 6) & 1;
      const drop = k >= 1 && k <= 4 ? (k === 2 || k === 3 ? 2 : 1) : 0;
      for (let y = eave; y <= eave + 2 + drop; y++) q.set(x, y, band ? (y === eave ? OCHRE[3] : OCHRE[2]) : y === eave ? TK[4] : x > cx + hw - 4 ? TK[1] : TK[2]);
    }
  });
  // the king pole's head over the peak, a brass finial, and the corner poles' tips
  layer(p, (q) => {
    q.rect(cx, apex - 5, 1, 6, WOOD[3]);
    q.rect(cx - 1, apex - 7, 3, 2, BRASS[2]);
    q.set(cx - 1, apex - 7, BRASS[3]);
    for (const d of [-1, 1]) q.rect(cx + d * rw, eave - 2, 1, 2, WOOD[2]);
  });
}

/**
 * A lantern hung from the crook of a pole, (x, foot) the pole's foot, `d` the way the crook reaches: an iron cage
 * round a 2×3 block of lamplight (lighting.ts finds it and throws its pool at night).
 */
function lanternPole(p: Pix, x: number, foot: number, h: number, d: 1 | -1 = 1) {
  const top = foot - h;
  layer(p, (q) => {
    q.rect(x, top, 1, h, WOOD[3]);
    q.line(x, top, x + d * 3, top, WOOD[3]);
    q.set(x + d * 3, top + 1, IRON[2]);
  });
  layer(p, (q) => {
    const lx = x + d * 3 - 1;
    q.rect(lx, top + 2, 3, 1, IRON[3]);
    q.rect(lx - 1, top + 3, 1, 3, IRON[1]);
    q.rect(lx + 3, top + 3, 1, 3, IRON[1]);
    q.rect(lx, top + 3, 3, 3, LAMP);
    q.set(lx + 1, top + 4, LAMP_HI);
    q.rect(lx - 1, top + 6, 5, 1, IRON[2]);
  });
}

/** A cook fire, (x, y) its foot: a ring of stones, crossed logs, flames with a white core (so it glows after dark) and a kettle on a tripod over it. */
function cookFire(p: Pix, x: number, y: number) {
  layer(p, (q) => {
    q.line(x - 5, y - 9, x - 1, y - 16, WOOD[2]);
    q.line(x + 5, y - 9, x + 1, y - 16, WOOD[1]);
  });
  layer(p, (q) => {
    for (const [dx, dy] of [[-6, -1], [-3, 0], [1, 0], [4, 0], [6, -1]] as const) {
      q.rect(x + dx - 1, y + dy - 1, 3, 2, STONE[2]);
      q.set(x + dx - 1, y + dy - 1, STONE[4]);
    }
  });
  layer(p, (q) => {
    q.line(x, y - 16, x, y - 12, IRON[1]);
    q.ellipse(x, y - 9, 3.5, 2.6, (_x, _y, nx, ny) => (nx + ny < -0.5 ? IRON[3] : ny > 0.4 ? 0x5c4428 : IRON[1]));
  });
  const FL = [
    ['.y...y.', 'yYy.yYy', 'YWYyYWY', '.YWCWY.'],
    ['..y.y..', '.yYyYy.', 'yYWYWYy', '.YWCWY.'],
    ['.y....y', 'yYy.yYy', 'YWYYWYy', '.YCWWY.'],
    ['...y...', '.yYyYy.', 'yYWYWYY', '.YWWCY.'],
  ];
  p.stamp(x - 3, y - 5, FL[beat], { y: FIRE[1], Y: FLAME[0], W: FLAME[1], C: 0xf4f4f4 });
}

/**
 * HQ Camp: the company's command pavilion, a great marquee under a scalloped valance with its front open on the
 * lamplit map table; the company standard on its tall pole (the first link of the chain); the covered wagon the camp
 * packs into drawn up at its west side; lanterns on poles at the door, a cook fire, crates and kegs, a short
 * breastwork of sacks.
 */
function hall(p: Pix, F: number, S: number) {
  ground(p, F, S, 11);
  standard(p, 55, F + 40, 68);
  pavilion(p, 30, F - 8, F + 14, F + 46, 19, 3);
  coveredWagon(p, 0, F + 61, 22, 2);
  crate(p, 49, F + 42, 6);
  crate(p, 55, F + 46, 5);
  barrel(p, 50, F + 49);
  lanternPole(p, 19, F + 56, 22, -1);
  lanternPole(p, 41, F + 56, 22, 1);
  cookFire(p, 52, F + 61);
  sackLine(p, 31, F + 63, 4, 1, 5);
}

/**
 * A palisade of sharpened logs from x0 to x1 standing on `foot`, about `h` tall: each log lit on its west side,
 * its point cut, two rails lashed across the back.
 */
function palisade(p: Pix, x0: number, x1: number, foot: number, h: number, seed: number) {
  layer(p, (q) => {
    q.rect(x0, foot - Math.round(h * 0.7), x1 - x0 + 1, 1, WOOD[1]);
    q.rect(x0, foot - 4, x1 - x0 + 1, 1, WOOD[1]);
    for (let x = x0; x <= x1 - 2; x += 3) {
      const top = foot - h - Math.floor(hash2(x, seed, 4) * 3) + 1;
      q.rect(x, top + 1, 1, foot - top, WOOD[4]);
      q.rect(x + 1, top, 1, foot - top + 1, WOOD[3]);
      q.rect(x + 2, top + 2, 1, foot - top - 1, WOOD[1]);
      q.set(x + 1, top - 1, WOOD[2]);
    }
    speckle(q, x0, foot - 6, x1 - x0 + 1, 6, EARTH[0], 0.15, seed);
  });
}

/**
 * Fortified Camp: the HQ dug in, a laager. A palisade of sharpened logs round the back, the command pavilion within
 * it, the company standard moved up onto the west corner, two covered wagons drawn up either side of the gate with a
 * breastwork of sacks between them, lanterns at the gate and a brazier in it.
 */
function keep(p: Pix, F: number, S: number) {
  ground(p, F, S, 12);
  standard(p, 7, F + 26, 62);
  palisade(p, 0, S - 1, F + 26, 15, 3);
  pavilion(p, 35, F - 6, F + 14, F + 44, 17, 4);
  coveredWagon(p, 1, F + 60, 21, 4);
  coveredWagon(p, S - 22, F + 60, 21, 5, 1);
  lanternPole(p, 23, F + 58, 20, -1);
  lanternPole(p, 44, F + 58, 20, 1);
  brazier(p, 34, F + 56);
  sackLine(p, 34, F + 63, 8, 2, 7, 6, 2, 1);
}

/**
 * The strong-wagon's load: the company's strongroom on wheels, a squat oak box plated and strapped with iron, rivets
 * along the straps, a barred slit under the eave, its door shut on a great brass padlock.
 * (iron-bound chests piled in a cart read as one more crate heap at 1×)
 */
function strongroom(q: Pix, x: number, bed: number) {
  const x0 = x + 1,
    x1 = x + 17,
    top = bed - 10;
  slab(q, [[x0, top], [x1, top], [x1, bed - 1], [x0, bed - 1]], WOOD, 0.45, 0.3);
  for (let i = x0 + 2; i < x1; i += 3) q.rect(i, top + 2, 1, bed - top - 3, WOOD[0]);
  // the iron cap with its lip, the straps at the corners and across, rivets on them
  q.rect(x0 - 1, top - 1, x1 - x0 + 3, 2, IRON[2]);
  q.rect(x0 - 1, top - 1, x1 - x0 + 3, 1, IRON[3]);
  for (const sx of [x0, x1 - 1]) q.rect(sx, top + 1, 2, bed - top - 2, sx === x0 ? IRON[2] : IRON[1]);
  q.rect(x0, bed - 3, x1 - x0 + 1, 1, IRON[1]);
  for (let i = x0 + 3; i < x1 - 1; i += 3) q.set(i, bed - 3, IRON[3]);
  // the barred slit
  q.rect(x0 + 3, top + 2, 5, 2, DARK[0]);
  for (const i of [x0 + 4, x0 + 6]) q.rect(i, top + 2, 1, 2, IRON[3]);
  // the door, iron-plated, and the padlock on its hasp
  q.rect(x0 + 10, top + 2, 5, bed - top - 5, IRON[1]);
  q.rect(x0 + 10, top + 2, 1, bed - top - 5, IRON[2]);
  q.set(x0 + 14, top + 3, IRON[3]);
  q.set(x0 + 14, bed - 5, IRON[3]);
  q.rect(x0 + 8, top + 4, 3, 3, BRASS[2]);
  q.set(x0 + 8, top + 4, BRASS[3]);
  q.set(x0 + 9, top + 3, BRASS[1]);
}

/**
 * The Counting House's lookout, its deck at `deck` and its feet at `foot`: a timber watch platform on four splayed
 * legs, X-braced in two bays and lashed at every joint, a planked deck with a parapet of pavise boards, a sentry's
 * kettle hat over it and the company standard. The ladder keeps to the shaded back bay.
 * (two poles with a ladder between them read as a ladder stood on end)
 */
function lookout(p: Pix, deck: number, foot: number) {
  const waist = Math.round((deck + foot) / 2) + 2;
  const lean = (y: number) => (foot - y) / (foot - deck);
  const legL = (y: number) => Math.round(1 + 3 * lean(y)),
    legR = (y: number) => Math.round(22 - 3 * lean(y));
  // the back legs in shade
  layer(p, (q) => {
    q.line(7, foot - 6, 8, deck, WOOD[1]);
    q.line(17, foot - 6, 16, deck, WOOD[1]);
  });
  // a cross-brace in each bay, each timber inked on its own so the X stays open
  for (const [y0, y1] of [[waist, foot - 2], [deck + 2, waist]] as const) {
    layer(p, (q) => q.line(legL(y1) + 1, y1, legR(y0), y0, WOOD[3]));
    layer(p, (q) => q.line(legL(y0) + 1, y0, legR(y1), y1, WOOD[4]));
  }
  // the front legs: squared timbers two pixels thick, lit on the left, and the ledger across the waist
  layer(p, (q) => {
    for (let y = deck; y <= foot; y++) {
      q.set(legL(y), y, WOOD[3]);
      q.set(legL(y) + 1, y, WOOD[2]);
      q.set(legR(y), y, WOOD[2]);
      q.set(legR(y) + 1, y, WOOD[1]);
    }
    q.rect(legL(waist), waist - 1, legR(waist) - legL(waist) + 2, 1, WOOD[4]);
    q.rect(legL(waist), waist, legR(waist) - legL(waist) + 2, 1, WOOD[1]);
  });
  // lashings where the ledger and the braces meet the legs, and where the braces cross
  for (const y of [waist, deck + 2, foot - 2]) {
    p.set(legL(y), y + 1, Z.LEATHER[3]);
    p.set(legR(y) + 1, y + 1, Z.LEATHER[3]);
  }
  for (const [y0, y1] of [[waist, foot - 2], [deck + 2, waist]]) {
    const y = Math.round((y0 + y1) / 2);
    p.set(Math.round((legL(y) + legR(y)) / 2) + 1, y, Z.LEATHER[3]);
  }
  // the company standard planted at the deck's back corner, its banner flying clear over the parapet
  standard(p, 19, deck - 3, 36, false);
  // the deck: planks overhanging the legs, their ends and the joists showing under the lip
  layer(p, (q) => {
    slab(q, [[0, deck - 2], [25, deck - 2], [25, deck + 1], [0, deck + 1]], WOOD, 0.7, 0.35);
    q.rect(0, deck - 2, 26, 1, WOOD[4]);
    for (let x = 2; x < 25; x += 4) q.set(x, deck, WOOD[1]);
    q.set(2, deck + 2, WOOD[1]);
    q.set(22, deck + 2, WOOD[1]);
  });
  // the sentry over the parapet: a face under a kettle hat, its brim catching the light
  layer(p, (q) => {
    q.rect(8, deck - 14, 4, 2, SKIN);
    q.set(11, deck - 13, SKIN_D);
    q.rect(8, deck - 18, 4, 3, STEEL[3]);
    q.rect(8, deck - 18, 3, 1, STEEL[4]);
    q.rect(6, deck - 15, 8, 1, STEEL[2]);
  });
  // the parapet: pavise boards in ochre, a steel-capped top lit along its length, the owner's stripe down the middle
  layer(p, (q) => {
    slab(q, [[1, deck - 11], [24, deck - 11], [24, deck - 2], [1, deck - 2]], OCHRE, 0.72, 0.3);
    for (let x = 4; x < 24; x += 3) q.rect(x, deck - 10, 1, 8, OCHRE[0]);
    q.rect(1, deck - 11, 24, 1, STEEL[4]);
    q.rect(1, deck - 10, 24, 1, STEEL[2]);
    q.rect(14, deck - 9, 3, 7, TK[2]);
    q.rect(14, deck - 9, 1, 7, TK[4]);
    q.rect(15, deck - 7, 1, 2, COIN[2]);
  });
}

/**
 * Counting House: the company rich and staying a while, still on wheels and poles (nothing is masonry). A great
 * two-peaked pay pavilion with a scalloped valance in the owner's colour, the pay table lamplit in its open front;
 * a braced timber watch platform before its west end with a sentry, a pavise parapet and the company standard; the strongroom on wheels,
 * the tallyman's scale and a breastwork of sacks in the yard.
 */
function castle(p: Pix, F: number, S: number) {
  ground(p, F, S, 13);
  // the pavilion's roof: two cones joined by a ridge, shaded away from the light, folds from each peak
  const roof: [number, number][] = [[17, F + 8], [22, F - 4], [29, F - 16], [35, F - 6], [44, F - 6], [50, F - 16], [56, F - 4], [62, F + 8]];
  layer(p, (q) => {
    q.poly(roof, (x, y) => tone(CANVAS, 0.85 - ((x - 17) / 45) * 0.45 - ((y - F + 16) / 24) * 0.1, x, y));
    for (const px of [29, 50]) for (const dx of [-9, -4, 4, 9]) q.line(px, F - 15, px + dx, F + 7, CANVAS[1]);
    slab(q, [[38, F - 2], [43, F - 2], [43, F + 3], [38, F + 3]], MADDER, 0.5, 0.2);
  });
  // the walls under it, the open front, the pay table lamplit within
  layer(p, (q) => {
    for (let y = F + 9; y <= F + 34; y++)
      for (let x = 18; x <= 61; x++) q.set(x, y, tone(CANVAS, x < 24 ? 0.72 : x > 55 ? 0.36 : 0.55 - ((y - F - 9) / 25) * 0.15, x, y));
    for (let x = 22; x <= 58; x += 6) q.line(x, F + 10, x, F + 34, CANVAS[1]);
    q.rect(29, F + 13, 21, 22, DARK[1]);
    q.rect(29, F + 13, 21, 2, DARK[0]);
  });
  layer(p, (q) => {
    // the flaps tied back either side of the mouth, in the owner's stripes
    for (const [x, k] of [[27, 3], [50, 1]] as const) {
      q.rect(x, F + 11, 2, 24, TK[k]);
      q.rect(x + (k === 3 ? 0 : 1), F + 11, 1, 24, TK[k + 1]);
      q.rect(x, F + 20, 2, 1, Z.LEATHER[2]);
    }
    // the pay table, coin in piles, a ledger, the lamp
    slab(q, [[31, F + 26], [48, F + 26], [48, F + 28], [31, F + 28]], WOOD, 0.75, 0.3);
    q.rect(32, F + 29, 1, 5, WOOD[1]);
    q.rect(46, F + 29, 1, 5, WOOD[1]);
    for (const x of [33, 36, 43]) {
      q.rect(x, F + 24, 2, 2, COIN[2]);
      q.set(x, F + 24, COIN[3]);
    }
    q.rect(38, F + 24, 4, 2, CANVAS[4]);
    q.rect(39, F + 21, 2, 3, LAMP);
    q.set(39, F + 22, LAMP_HI);
  });
  // the valance: scallops in the owner's colour and ochre, round the eaves
  layer(p, (q) => {
    for (let x = 17; x <= 62; x++) {
      const band = ((x - 17) >> 2) & 1;
      const drop = (x - 17) % 4 === 1 || (x - 17) % 4 === 2 ? 1 : 0;
      for (let y = F + 7; y <= F + 9 + drop; y++) q.set(x, y, band ? OCHRE[3] : TK[y === F + 7 ? 4 : 2]);
    }
  });
  // the peaks' finials and pennons
  pennant(p, 29, F - 16, 6);
  pennant(p, 50, F - 16, 6, true);
  // the lookout stands before the pavilion's west end, its open timbers dark against the canvas
  lookout(p, F - 14, F + 39);
  coveredWagon(p, 1, F + 60, 19, 8, -1, strongroom);
  scale(p, 25, F + 56);
  strongbox(p, 28, F + 52);
  sackLine(p, 44, F + 63, 6, 2, 9, 6, 2);
  brazier(p, 60, F + 48);
}

/** A heater shield hung by its strap, (x, y) its top-left: the owner's colour with an ochre pale and a brass boss. */
function shield(p: Pix, x: number, y: number) {
  layer(p, (q) =>
    q.stamp(x, y, ['AABCC', 'AABCC', 'AAGCC', 'AABCC', '.ABC.', '.ABC.', '..B..'], { A: TK[3], B: OCHRE[2], C: TK[1], G: BRASS[3] }),
  );
}

/** A spear stood upright, its leaf-bladed head at `top`, its butt on `foot`. */
function spear(q: Pix, x: number, top: number, foot: number) {
  q.stamp(x - 1, top, ['.L.', 'LLD', 'LLD', '.D.'], { L: IRON[3], D: IRON[1] });
  q.rect(x, top + 4, 1, foot - top - 4, WOOD[4]);
}

/**
 * Muster Post: an open-fronted marquee on poles over the company's arms (spears stood in a rack along
 * the back, the owner's shields hung between them), a straw drill post hacked about in the yard before
 * it, and the standard over all of it.
 */
function barracks(p: Pix, F: number, S: number) {
  // (a shed with a notice board read as a shop, and a helmeted dummy as a stubby soldier)
  ground(p, F, S, 21);
  const L = 1,
    R = 38,
    eave = F + 8,
    ridge = F - 9,
    back = F + 15,
    floor = F + 26;
  // inside: the shade, the back cloth, the floor running forward to the poles
  layer(p, (q) => {
    q.rect(L + 1, eave, R - L - 1, floor - eave, 0x221e1a);
    for (let x = L + 1; x < R; x++) for (let y = eave; y < back; y++) q.set(x, y, x % 7 === 3 ? 0x24201c : 0x2e2a24);
    q.rect(L + 1, back, R - L - 1, 1, 0x3a3228);
    // the trodden floor, daylight reaching in over its front edge
    q.rect(L + 1, back + 5, R - L - 1, floor - back - 5, 0x2c2620);
    q.rect(L + 1, floor - 2, R - L - 1, 2, 0x383026);
  });
  // the arms rack along the back: a rail on posts, spears stood in it, shields hung from it
  layer(p, (q) => {
    q.rect(4, F + 16, 33, 1, WOOD[3]);
    for (const x of [5, 9, 13, 28, 32]) spear(q, x, F + 11, F + 23);
  });
  shield(p, 17, F + 14);
  shield(p, 22, F + 14);
  // the fly: a hipped marquee roof, the left hip lit, the long front slope mid, the right hip in shade,
  // seams fanning down it, a patch, and a scalloped valance in the owner's colour
  // (pitched as one flat slope in stripes it read as a market stall's awning)
  const rl = L + 9,
    rr = R - 9,
    bk = eave - 10;
  layer(p, (q) => {
    q.poly([[rl, ridge], [L - 1, bk], [L - 1, eave], [rl, eave]], CANVAS[4]);
    q.poly([[rr, ridge], [R + 1, bk], [R + 1, eave], [rr, eave]], CANVAS[1]);
    q.line(rl - 1, ridge + 1, L + 1, bk + 4, CANVAS[3]);
    q.line(rr + 1, ridge + 1, R - 1, bk + 4, CANVAS[0]);
    q.poly([[rl, ridge], [rr + 1, ridge], [R + 2, eave], [L - 1, eave]], (x, y) => {
      const k = (y - ridge) / (eave - ridge),
        xl = rl - (rl - L + 1) * k,
        xr = rr + 1 + (R + 1 - rr) * k;
      const u = (x + 0.5 - xl) / (xr - xl);
      if (y === ridge) return CANVAS[4];
      if (Math.floor(u * 8 + 0.15) !== Math.floor(u * 8)) return CANVAS[1];
      return u < 0.25 ? CANVAS[3] : u < 0.75 ? CANVAS[2] + 0x060604 : CANVAS[2];
    });
    q.rect(12, ridge + 6, 6, 4, OCHRE[2]);
    q.rect(12, ridge + 6, 6, 1, OCHRE[3]);
    q.rect(27, ridge + 9, 4, 3, SLATE[1]);
    for (let x = L - 1; x <= R + 1; x++) {
      q.set(x, eave, TK[x < L + 12 ? 3 : 2]);
      q.set(x, eave + 1, (x - L) % 4 < 3 ? TK[1] : CANVAS[1]);
      if ((x - L) % 4 === 1) q.set(x, eave + 2, CANVAS[1]);
    }
  });
  // the poles, a finial over each end of the ridge, guy lines
  for (const x of [L, 19, R]) p.rect(x, eave + 2, 1, floor - eave - 2, x === L ? WOOD[3] : WOOD[1]);
  for (const x of [rl, rr]) p.rect(x, ridge - 3, 1, 3, WOOD[1]);
  // the chain's pennant off the east corner pole, as every camp building flies it
  // (it flew the company standard on a pole as tall as the HQ's, and readers took the post for the HQ)
  pennant(p, R, F - 2, 9);
  // the drill post in a ring of trampled earth: a straw man on a stake, bound with cord, a cross-staff
  // for arms, a shield on one, hacked through the chest
  const c = 23;
  p.ellipse(c + 0.5, F + 44, 9, 2.5, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.5 ? EARTH[1] : EARTH[0]));
  layer(p, (q) => {
    q.rect(c, F + 30, 2, 15, WOOD[2]);
    q.rect(c, F + 30, 1, 15, WOOD[3]);
    q.rect(c - 6, F + 30, 14, 2, WOOD[3]);
    q.rect(c - 6, F + 30, 14, 1, WOOD[4]);
    q.ellipse(c + 1, F + 34, 3.5, 4.5, (_x, _y, nx) => (nx < -0.35 ? STRAW[2] : nx > 0.45 ? STRAW[0] : STRAW[1]));
    q.ellipse(c + 1, F + 26.5, 2.5, 2.5, (_x, _y, nx, ny) => (nx + ny < -0.3 ? STRAW[2] : nx > 0.4 ? STRAW[0] : STRAW[1]));
    for (const y of [F + 32, F + 36]) q.rect(c - 2, y, 7, 1, WOOD[1]);
    q.rect(c, F + 29, 3, 1, WOOD[1]);
    q.line(c - 1, F + 33, c + 2, F + 35, STRAW[0]);
  });
  shield(p, c + 5, F + 31);
  crate(p, 3, F + 39);
  crate(p, 9, F + 40);
  crate(p, 5, F + 34);
  barrel(p, 37, F + 40);
}

/**
 * The yard's target butt standing clear of the shed: a pale painted face on a rim of bound straw, the owner's ring
 * and a madder bull, on a splayed trestle with a back prop, bolts stuck in it. (cx, cy) the face's centre, `foot`
 * the trestle's feet. (drawn small and low before the shed it went into the yard's clutter, and nobody saw it at 1×)
 */
function butt(p: Pix, cx: number, cy: number, r: number, foot: number) {
  layer(p, (q) => {
    // the back prop, then the two front legs splayed to the ground
    q.line(cx + 1, cy, cx + 4, foot - 1, WOOD[1]);
    q.line(cx - 2, cy + r - 2, cx - 4, foot, WOOD[3]);
    q.line(cx + 2, cy + r - 2, cx + 4, foot, WOOD[2]);
    q.rect(cx - 4, cy + r + 1, 9, 1, WOOD[2]);
  });
  layer(p, (q) => {
    q.ellipse(cx + 0.5, cy + 0.5, r, r, (_x, _y, nx, ny) => {
      const d = nx * nx + ny * ny;
      // the straw rim, lit on the upper left
      if (d > 0.72) return nx + ny < -0.5 ? STRAW[2] : nx + ny > 0.6 ? STRAW[0] : STRAW[1];
      if (d > 0.36 && d <= 0.6) return nx + ny > 0.5 ? TK[1] : TK[2];
      if (d < 0.05) return MADDER[1];
      return nx + ny > 0.6 ? CANVAS[3] : BONE;
    });
  });
  // bolts driven in, their fletching out toward the shooter
  for (const [dx, dy] of [[-2, -2], [2, 1], [-1, 3]] as const) {
    p.line(cx + dx, cy + dy, cx + dx - 2, cy + dy + 1, WOOD[4]);
    p.set(cx + dx - 2, cy + dy + 1, BONE_F);
  }
}

/** Bolt Yard: a timber fletcher's shed with racked bolts and a crossbow on the bench, and a big pale target butt out in the yard. */
function mill(p: Pix, F: number, S: number) {
  ground(p, F, S, 22);
  layer(p, (q) => {
    // the plank back wall, seen through the open front, racks of bolts along it
    q.rect(3, F - 2, 25, 24, WOOD[1]);
    for (let x = 3; x < 28; x += 3) q.rect(x, F - 2, 1, 24, WOOD[0]);
    for (const y of [F + 3, F + 11]) {
      q.rect(5, y, 21, 1, WOOD[3]);
      for (let x = 6; x < 26; x += 2) {
        q.rect(x, y - 4, 1, 4, WOOD[4]);
        q.set(x, y - 4, IRON[3]);
        q.set(x, y - 1, x % 4 ? OCHRE[3] : BONE_F);
      }
    }
    // side posts and the bench across the front, a crossbow lying on it
    q.rect(2, F - 2, 2, 26, WOOD[3]);
    q.rect(27, F - 2, 2, 26, WOOD[2]);
    q.rect(5, F + 16, 21, 2, WOOD[3]);
    q.rect(5, F + 16, 21, 1, WOOD[4]);
    q.rect(7, F + 18, 1, 5, WOOD[1]);
    q.rect(23, F + 18, 1, 5, WOOD[1]);
    q.rect(10, F + 14, 10, 2, WOOD[4]);
    q.rect(18, F + 12, 1, 4, IRON[3]);
    q.line(18, F + 12, 11, F + 14, STRAW[2]);
  });
  // the shed's roof: planks pitched down to the front, the eave over the bench
  layer(p, (q) => {
    q.poly([[4, F - 13], [27, F - 13], [31, F - 2], [0, F - 2]], (x, y) => {
      const t = x / 31;
      if (y === F - 13) return WOOD[4];
      if (x % 4 === 0) return WOOD[1];
      return t < 0.3 ? WOOD[3] : t < 0.7 ? WOOD[2] : WOOD[1];
    });
    for (let x = 0; x < 31; x++) q.set(x, F - 2, x % 4 < 2 ? OCHRE[2] : TK[2]);
  });
  // the company's flag on a pike planted behind the butt, flying back over the yard
  pennant(p, 47, F + 27, 38, true);
  butt(p, 40, F + 10, 6.5, F + 27);
  // bolts in a barrel, sheaves bundled with cord, a crate of iron heads
  layer(p, (q) => {
    q.rect(6, F + 30, 5, 6, WOOD[2]);
    q.rect(6, F + 30, 1, 6, WOOD[3]);
    q.rect(6, F + 31, 5, 1, IRON[1]);
    for (let x = 6; x < 11; x++) q.rect(x, F + 26 + (x & 1), 1, 4, x & 1 ? WOOD[4] : WOOD[3]);
  });
  for (let x = 6; x < 11; x++) p.set(x, F + 26 + (x & 1), x & 1 ? OCHRE[3] : BONE_F);
  for (const x of [14, 19]) layer(p, (q) => {
    q.rect(x, F + 31, 4, 6, WOOD[3]);
    q.rect(x, F + 31, 1, 6, WOOD[4]);
    q.rect(x, F + 33, 4, 1, STRAW[0]);
    q.rect(x, F + 31, 4, 1, OCHRE[3]);
  });
  crate(p, 25, F + 33);
}

/**
 * Armourer's Wagon: a covered wagon hung with shields, a canvas awning pitched off its front over a
 * rack of armour (a helm on the post, a mail shirt hung from the bar), a brazier glowing at its tail,
 * an anvil on a stump and a quench tub before it.
 */
function smith(p: Pix, F: number, S: number) {
  // (props scattered round a small wagon read as a yard sale, and a bright plate harness on a stand
  // as a statue: all of it grouped under the wagon's awning now, the armour a step darker on a rack)
  ground(p, F, S, 23);
  // the shade under the awning, behind everything it covers
  layer(p, (q) => q.poly([[2, F + 18], [17, F + 11], [17, F + 34], [2, F + 34]], 0x221e1a));
  wagon(p, 16, F + 32, 30, 23);
  // two round shields hung on the cover, an iron boss in each
  for (const cx of [25, 36]) {
    p.set(cx, F + 13, IRON[3]);
    layer(p, (q) => q.ellipse(cx, F + 18, 3.5, 3.5, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.55 ? IRON[nx + ny < 0 ? 3 : 1] : nx + ny < -0.3 ? OCHRE[3] : OCHRE[2])));
    p.set(cx, F + 18, IRON[3]);
    p.set(cx - 1, F + 17, IRON[2]);
  }
  // the awning: a canvas sheet off the cover's front, sloping out to a pole, seams and a patch on it
  const eave = (x: number) => F + 18 - ((x - 1) * 8) / 18;
  layer(p, (q) => {
    q.poly([[1, F + 14], [19, F + 6], [19, F + 10], [1, F + 18]], (x, y) => {
      const d = y - (eave(x) - 4);
      return d < 1 ? CANVAS[4] : d > 3 ? CANVAS[1] : (x + 1) % 6 === 0 ? CANVAS[2] : CANVAS[3];
    });
    // the hem along its outer edge, in the owner's colour
    for (let x = 1; x < 18; x++) q.set(x, Math.round(eave(x)), x % 3 ? TK[2] : TK[1]);
    q.rect(9, F + 12, 3, 2, OCHRE[2]);
  });
  p.rect(2, F + 18, 1, 17, WOOD[2]);
  p.line(1, F + 15, 0, F + 22, WOOD[1]);
  // the armour stand under it: a post on a cross-foot, a breastplate on the shoulders, a helm atop
  // (a mail shirt in ring courses read as a striped grey post: plate, lit hard down its left edge)
  const STEEL = [0x2e3034, 0x4a4e54, 0x6c7076, 0x9a9ea2, 0xc8cccc];
  layer(p, (q) => {
    q.rect(8, F + 20, 1, 15, WOOD[3]);
    q.rect(5, F + 34, 7, 1, WOOD[2]);
    // the breastplate: rounded pauldrons, waisted, flaring to a fauld, lit hard down its left edge
    const HW = [4, 5, 5, 4, 3, 3, 3, 4, 4];
    for (let r = 0; r < HW.length; r++) {
      const y = F + 23 + r,
        hw = HW[r];
      for (let x = 8 - hw; x <= 8 + hw; x++) {
        const d = x - 8;
        q.set(x, y, d === -hw ? STEEL[4] : d === hw ? STEEL[0] : d === 0 ? STEEL[3] : d < 0 ? (d <= -hw + 1 ? STEEL[3] : STEEL[2]) : d >= hw - 1 ? STEEL[1] : STEEL[2]);
      }
    }
    // the neck opening, the pauldrons' rims, the fauld's lames
    q.rect(7, F + 23, 3, 1, STEEL[0]);
    q.rect(4, F + 25, 2, 1, STEEL[1]);
    q.rect(11, F + 25, 2, 1, STEEL[0]);
    for (let x = 4; x <= 12; x++) q.set(x, F + 30, x < 8 ? STEEL[1] : STEEL[0]);
    // the helm: a round skull over a flared brim, the post showing beneath it
    q.ellipse(8.5, F + 20.5, 3.6, 3.4, (_x, _y, nx, ny) => (ny > 0.2 ? null : nx < -0.5 || (ny < -0.55 && nx < 0) ? STEEL[4] : nx < 0.15 ? STEEL[3] : nx < 0.6 ? STEEL[2] : STEEL[1]));
    q.rect(3, F + 21, 12, 1, STEEL[2]);
    q.rect(3, F + 21, 4, 1, STEEL[4]);
    q.rect(11, F + 21, 4, 1, STEEL[1]);
    q.rect(6, F + 22, 5, 1, STEEL[0]);
  });
  // the brazier before the wagon's tail: an iron bowl of coals on three legs
  layer(p, (q) => {
    q.line(38, F + 41, 40, F + 36, IRON[1]);
    q.line(44, F + 41, 42, F + 36, IRON[1]);
    q.rect(41, F + 36, 1, 5, IRON[0]);
    q.rect(37, F + 33, 8, 3, IRON[2]);
    q.rect(37, F + 33, 8, 1, IRON[3]);
  });
  for (let x = 38; x < 44; x++) p.set(x, F + 32, (x + beat) % 2 ? FIRE[1] : FIRE[2]);
  p.set(41 - (beat === 2 ? 2 : 0), F + 31, FIRE[2]);
  if (beat === 1) p.set(40, F + 30, FIRE[2]);
  // the anvil on its stump, a hammer by it, a quench tub
  layer(p, (q) => {
    q.rect(22, F + 39, 5, 4, WOOD[2]);
    q.rect(22, F + 39, 1, 4, WOOD[3]);
    q.rect(20, F + 36, 9, 3, IRON[2]);
    q.rect(20, F + 36, 9, 1, IRON[3]);
    q.rect(17, F + 36, 3, 2, IRON[2]);
    q.rect(23, F + 39, 3, 1, IRON[1]);
  });
  layer(p, (q) => {
    q.rect(13, F + 41, 5, 1, WOOD[3]);
    q.rect(12, F + 40, 2, 3, IRON[2]);
  });
  layer(p, (q) => {
    q.rect(30, F + 36, 6, 5, WOOD[2]);
    q.rect(30, F + 36, 1, 5, WOOD[3]);
    q.rect(30, F + 38, 6, 1, IRON[1]);
    q.rect(31, F + 36, 4, 1, 0x3a4a52);
  });
  // at work, sparks off the anvil as the iron is struck
  if (beat === 1) for (const [x, y] of [[24, F + 34], [26, F + 33], [22, F + 33], [27, F + 35]]) p.set(x, y, FIRE[2]);
  if (beat === 2) for (const [x, y] of [[23, F + 32], [28, F + 33]]) p.set(x, y, FIRE[1]);
  // the company's flag over the awning (its hem alone was a 1% thread of colour)
  homeStake(p, 3, F + 18, 26);
}

/** Remount Lines: horses on a picket line under a canvas lean-to, saddles on a rail, hay and a trough. */
function stables(p: Pix, F: number, S: number) {
  ground(p, F, S, 24);
  // the lean-to: a canvas roof sloping down to the front on three poles, the shade under it
  layer(p, (q) => {
    q.rect(2, F + 2, S - 4, 22, 0x221e1a);
    // the back wall of canvas, seamed
    for (let x = 2; x < S - 2; x++) for (let y = F + 2; y < F + 10; y++) q.set(x, y, x % 6 === 0 ? CANVAS[0] : 0x2a2620);
    q.poly([[4, F - 10], [S - 4, F - 10], [S, F + 3], [0, F + 3]], (x, y) => {
      const t = x / S;
      const seam = (x + Math.round((y - F) * 0.3)) % 6 === 0;
      if (y === F - 10) return CANVAS[4];
      if (seam) return t < 0.5 ? CANVAS[2] : CANVAS[0];
      return t < 0.3 ? CANVAS[4] : t < 0.65 ? CANVAS[3] : CANVAS[2];
    });
    // a patch, and the scalloped valance with the owner's hem
    // (a blanket of the side's cloth thrown over it to dry: the valance's hem alone held no patch at 1×)
    q.rect(9, F - 6, 9, 6, TK[2]);
    q.rect(9, F - 6, 9, 1, TK[3]);
    q.rect(17, F - 5, 1, 5, TK[1]);
    for (let x = 9; x < 18; x += 2) q.set(x, F, TK[1]);
    q.rect(11, F - 4, 2, 2, COIN[2]);
    q.rect(30, F - 7, 5, 3, SLATE[1]);
    for (let x = 0; x < S; x++) {
      q.set(x, F + 3, TK[x < S / 3 ? 3 : 2]);
      q.set(x, F + 4, x % 4 < 3 ? TK[1] : CANVAS[1]);
      if (x % 4 === 1) q.set(x, F + 5, CANVAS[1]);
    }
  });
  for (const x of [2, 24, S - 3]) p.rect(x, F + 5, 1, 21, WOOD[1]);
  // the picket line; a third horse deep in the shade behind the two at the front
  p.rect(2, F + 12, S - 4, 1, STRAW[0]);
  horse(p, 10, F + 27, 2);
  p.line(42, F + 13, 42, F + 19, STRAW[1]);
  horse(p, 23, F + 33, 1);
  horse(p, 0, F + 37, 0);
  // saddles on a rail
  layer(p, (q) => {
    q.rect(23, F + 40, 1, 7, WOOD[1]);
    q.rect(37, F + 40, 1, 7, WOOD[1]);
    q.rect(22, F + 40, 17, 2, WOOD[3]);
    q.rect(22, F + 40, 17, 1, WOOD[4]);
  });
  saddle(p, 24, F + 41, [0x2e2018, 0x4a3426, 0x6a4c36]);
  layer(p, (q) => {
    q.rect(39, F + 41, 8, 5, WOOD[2]);
    q.rect(39, F + 41, 8, 1, WOOD[3]);
    q.rect(40, F + 42, 6, 1, 0x3a4a52);
    q.set(41, F + 42, 0x5a6e78);
  });
  layer(p, (q) =>
    q.ellipse(9, F + 43, 7, 3.5, (x, y, nx, ny) => (ny < -0.4 && nx < 0.3 ? STRAW[2] : nx > 0.4 || ny > 0.5 ? STRAW[0] : STRAW[1])),
  );
}

/** Tallyhouse: the paymaster's stall, a wide striped awning over a plank counter, the great scales and the ledger on it, the war chest heaped with coin before it. */
function arcane(p: Pix, F: number, S: number) {
  // (a small tent beside the chest read as just another tent, weak for a tech building: the stall
  // spans the whole lot now, and its gold is what the eye finds)
  ground(p, F, S, 25);
  const COIN = [GOLD[0], GOLD[1], GOLD[2], 0xd0ac5c, 0xe8cc80];
  // the shade under the awning and the canvas back wall, seamed
  layer(p, (q) => {
    for (let y = F - 2; y <= F + 27; y++) for (let x = 3; x <= 44; x++) q.set(x, y, x % 6 === 0 ? 0x2e2a24 : 0x221e1a);
  });
  // the awning: canvas pitched forward off the back wall, ochre and grey stripes fanning toward us
  layer(p, (q) => {
    const top = F - 4,
      bot = F + 9;
    q.poly([[4, top], [44, top], [48, bot], [-1, bot]], (x, y) => {
      const k = (y - top) / (bot - top);
      const half = 20 + k * 4.5;
      const u = (x + 0.5 - 23.75) / half;
      const stripe = Math.floor((u + 1) * 4.5) % 2;
      const t = x / S;
      const li = y === top ? 3 : t < 0.35 ? 2 : t < 0.7 ? 1 : 0;
      return stripe ? OCHRE[li] : CANVAS[li + 1];
    });
    // the scalloped valance in the owner's colours
    for (let x = -1; x < S; x++) {
      q.set(x, bot, TK[x < S / 3 ? 3 : 2]);
      q.set(x, bot + 1, x % 4 < 3 ? TK[x < S / 3 ? 2 : 1] : CANVAS[1]);
      if (x % 4 === 1) q.set(x, bot + 2, TK[0]);
    }
  });
  // the poles at its front corners
  for (const x of [1, 46]) {
    p.rect(x, F + 11, 1, 28, x < 10 ? WOOD[3] : WOOD[1]);
    p.set(x, F + 39, WOOD[0]);
  }
  pennant(p, 1, F - 4, 8);
  // the counter: a plank top lit along its edge, a boarded front
  layer(p, (q) => {
    q.rect(3, F + 26, 42, 2, WOOD[3]);
    q.rect(3, F + 26, 42, 1, WOOD[4]);
    for (let y = F + 28; y <= F + 37; y++)
      for (let x = 4; x <= 43; x++) q.set(x, y, x % 5 === 0 ? WOOD[1] : x < 8 ? WOOD[3] : y === F + 37 ? WOOD[1] : WOOD[2]);
  });
  // on the counter: stacks of coin, the open ledger and its quill, the great scales
  layer(p, (q) => {
    for (const [x, n] of [[5, 3], [9, 2]] as const)
      for (let j = 0; j < n; j++) {
        q.rect(x, F + 24 - j * 2, 3, 2, COIN[2]);
        q.rect(x, F + 24 - j * 2, 3, 1, COIN[4]);
      }
    q.rect(19, F + 24, 9, 2, BONE);
    q.rect(19, F + 25, 9, 1, 0xa89c80);
    q.rect(23, F + 24, 1, 2, CANVAS[1]);
  });
  p.rect(20, F + 24, 2, 1, CANVAS[2]);
  p.rect(25, F + 24, 2, 1, CANVAS[2]);
  p.line(28, F + 21, 29, F + 25, BONE);
  layer(p, (q) => {
    q.rect(35, F + 25, 5, 1, GOLD[1]);
    q.rect(37, F + 14, 1, 11, GOLD[1]);
    q.set(37, F + 13, COIN[4]);
    q.rect(31, F + 15, 13, 1, COIN[3]);
    q.rect(31, F + 15, 6, 1, COIN[4]);
    // the pans on their cords, the left one heavier with coin
    q.line(31, F + 16, 31, F + 19, GOLD[0]);
    q.line(43, F + 16, 43, F + 17, GOLD[0]);
    q.rect(29, F + 20, 5, 1, COIN[3]);
    q.rect(30, F + 21, 3, 1, COIN[1]);
    q.rect(30, F + 19, 3, 1, COIN[4]);
    q.rect(41, F + 18, 5, 1, COIN[3]);
    q.rect(42, F + 19, 3, 1, COIN[1]);
  });
  // the war chest before the counter: its lid thrown back, iron-banded, coin heaped over the rim
  layer(p, (q) => {
    q.rect(11, F + 28, 17, 7, WOOD[1]);
    q.rect(11, F + 28, 17, 1, WOOD[2]);
    for (const x of [13, 25]) q.rect(x, F + 28, 1, 7, IRON[2]);
  });
  layer(p, (q) => {
    q.rect(10, F + 35, 19, 9, WOOD[2]);
    q.rect(10, F + 35, 2, 9, WOOD[3]);
    q.rect(10, F + 35, 19, 1, WOOD[4]);
    for (const x of [13, 25]) {
      q.rect(x, F + 35, 1, 9, IRON[2]);
      q.set(x, F + 35, IRON[3]);
    }
    q.rect(10, F + 43, 19, 1, WOOD[1]);
    q.rect(18, F + 38, 3, 3, GOLD[1]);
    q.set(19, F + 39, INK);
    q.ellipse(19.5, F + 35, 9, 5, (x, y, nx, ny) => {
      if (ny > 0.15) return null;
      const lit = -nx * 0.6 - ny * 0.8;
      if ((x * 3 + y * 5) % 7 === 0) return COIN[lit > 0.3 ? 4 : 1];
      return COIN[lit > 0.55 ? 4 : lit > 0.1 ? 3 : nx > 0.5 ? 1 : 2];
    });
  });
  // coins spilled on the ground, a short stack at the chest's foot
  for (const [x, y] of [[7, F + 45], [31, F + 44], [34, F + 46], [15, F + 46], [24, F + 45]] as const) {
    p.set(x, y, COIN[4]);
    p.set(x + 1, y, COIN[2]);
  }
  layer(p, (q) => {
    for (let j = 0; j < 3; j++) {
      q.rect(31, F + 41 - j * 2, 4, 2, COIN[2]);
      q.rect(31, F + 41 - j * 2, 4, 1, COIN[4]);
    }
  });
}

/** The Hired Drake's hide (flyers.ts): slate-blue over darker wings, a pale belly. */
const DRAKE = [0x343c44, 0x4e5862, 0x6c7884, 0x8c98a4];
// (lifted a step: a perched drake's wings stand against the dark grass)
const DRAKE_WING = [0x22262c, 0x4a525c, 0x5e6872, 0x7a848e];
const DRAKE_BELLY = [0x9ca4ac, 0xbcc2c8];
const EMBER = [0x8a6a30, 0xd8a650];
const MEAT = [0x3e1c16, 0x5a2a20, 0x6e4c38];

/**
 * One bat's wing from shoulder (sx, sy): an arm up to the wrist (wx, wy), three finger spars out to
 * `tips`, the membrane between them cut into scallops. The near wing is a lit membrane with dark spars.
 */
function batWing(q: Pix, sx: number, sy: number, wx: number, wy: number, tips: [number, number][], near: boolean) {
  const pts: [number, number][] = [[sx, sy], [wx, wy]];
  for (let i = 0; i < tips.length; i++) {
    pts.push(tips[i]);
    const n = tips[i + 1] ?? [sx + 2, sy + 1];
    // the scallop: pulled back toward the wrist between two fingers
    pts.push([Math.round((tips[i][0] + n[0]) / 2 + (wx - (tips[i][0] + n[0]) / 2) * 0.3), Math.round((tips[i][1] + n[1]) / 2 + (wy - (tips[i][1] + n[1]) / 2) * 0.3)]);
  }
  q.poly(pts, near ? DRAKE_WING[2] : DRAKE_WING[1]);
  for (const [tx, ty] of tips) q.line(wx, wy, tx, ty, near ? DRAKE_WING[0] : DRAKE_WING[3]);
  q.line(sx, sy, wx, wy, near ? DRAKE[3] : DRAKE[1]);
  q.set(wx, wy - 1, BONE);
}

/**
 * A drake on a perch bar at `bar` (the row its claws grip), body centred on `cx`, facing left: both
 * bat's wings raised in a V, an S of neck up to a horned head with its jaw open, the tail curled down
 * to a barb. The Hired Drake's slate hide and patched saddle, so the pen reads as where they come from.
 */
function drake(p: Pix, cx: number, bar: number) {
  const lift = [0, -2, -1, 1][beat];
  layer(p, (q) => batWing(q, cx + 5, bar - 8, cx + 12, bar - 20 + lift, [[cx + 22, bar - 19 + lift], [cx + 24, bar - 12 + lift], [cx + 20, bar - 6]], false));
  // the tail: back off the rump, down and curling, a spade barb of bone
  layer(p, (q) => {
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const x = Math.round(cx + 7 + t * 12 - t * t * 3),
        y = Math.round(bar - 5 + t * t * 13);
      q.rect(x, y, 2, t < 0.6 ? 2 : 1, t < 0.5 ? DRAKE[1] : DRAKE[0]);
    }
    q.poly([[cx + 15, bar + 8], [cx + 19, bar + 6], [cx + 18, bar + 11]], BONE);
    for (const i of [2, 5, 8]) q.set(cx + 8 + i, bar - 6 + Math.round((i / 16) ** 2 * 13), DRAKE[0]);
  });
  layer(p, (q) => {
    // body, lit along the back, the pale belly beneath
    q.ellipse(cx + 2, bar - 5, 7, 3.6, (x, y, nx, ny) => (ny > 0.35 ? DRAKE_BELLY[0] : ny < -0.45 && nx < 0.4 ? DRAKE[3] : nx > 0.55 ? DRAKE[1] : DRAKE[2]));
    // the neck: an S rising forward, lit on its back, the pale throat in front
    for (let i = 0; i <= 9; i++) {
      const x = cx - 4 - Math.round(3 * Math.sin((i / 9) * Math.PI * 0.6)),
        y = bar - 7 - i;
      q.rect(x, y, 3, 2, DRAKE[2]);
      q.set(x + 2, y, DRAKE[3]);
      q.set(x, y + 1, DRAKE_BELLY[0]);
      // a ridge of spines down the back of the neck
      if (i % 2 === 0 && i > 1) q.set(x + 3, y, DRAKE[0]);
    }
    // the head: a heavy skull and brow, a long snout, the lower jaw dropped open
    const hx = cx - 9,
      hy = bar - 19;
    q.rect(hx, hy, 6, 4, DRAKE[2]);
    q.rect(hx + 1, hy, 4, 1, DRAKE[3]);
    q.rect(hx - 5, hy + 1, 5, 2, DRAKE[2]);
    q.rect(hx - 5, hy + 1, 5, 1, DRAKE[3]);
    q.rect(hx - 4, hy + 3, 4, 1, INK);
    q.rect(hx - 4, hy + 4, 8, 1, DRAKE[1]);
    q.rect(hx + 1, hy + 3, 4, 1, DRAKE[1]);
    // legs gripping the bar
    q.rect(cx - 2, bar - 3, 2, 3, DRAKE[1]);
    q.rect(cx + 5, bar - 3, 2, 3, DRAKE[0]);
  });
  // horns swept back, eye, nostril, teeth and claws in bone
  const hx = cx - 9,
    hy = bar - 19;
  p.line(hx + 4, hy - 1, hx + 8, hy - 4, BONE);
  p.line(hx + 2, hy - 1, hx + 4, hy - 4, 0xa89c80);
  p.set(hx + 2, hy + 1, EMBER[1]);
  p.set(hx + 1, hy + 1, INK);
  p.set(hx - 5, hy + 1, INK);
  p.set(hx - 3, hy + 3, BONE);
  p.set(hx - 1, hy + 3, BONE);
  for (const x of [cx - 3, cx - 1, cx + 5, cx + 7]) p.set(x, bar, BONE);
  // the near wing over the body, the patched saddle at its root
  // (chained to its rail it rouses its wings and settles them)
  const flap = [0, -3, -1, 1][beat];
  layer(p, (q) => batWing(q, cx + 1, bar - 8, cx + 1, bar - 25 + flap, [[cx + 9, bar - 27 + flap], [cx + 13 + (flap < 0 ? 1 : 0), bar - 21 + flap], [cx + 12, bar - 13]], true));
  layer(p, (q) => {
    q.rect(cx - 3, bar - 10, 5, 2, OCHRE[1]);
    q.rect(cx - 3, bar - 10, 5, 1, OCHRE[3]);
    q.rect(cx - 3, bar - 8, 1, 2, TK[2]);
  });
}

/** Drake Pens: a low stockade of heavy posts on the ground, open to the sky, its gate swung out; the chained drake perches on the back rail, a second drake's eyes under the canvas lean-to. */
function aviary(p: Pix, F: number, S: number) {
  // (a roofed cage set back and up read as a crate of windows floating over the yard: the pen is now a
  // squat stockade planted in the dirt, its floor lit straw, and the drake sits on the back rail against the sky)
  ground(p, F, S, 26);
  const L = 3,
    R = 45,
    back = F + 12, // the back wall's foot
    front = F + 34, // the front wall's foot
    H = 9; // post height
  const gate0 = 22,
    gate1 = 33; // the gate's gap in the front wall
  // the cast shadow, down and right of the pen (one light from the upper left)
  p.poly([[L + 2, front + 1], [R + 3, front + 1], [S, front - 3], [S, front + 4], [L + 5, front + 4]], 0x241e16);
  p.rect(R + 2, back - 2, 3, front - back + 4, 0x241e16);
  // the floor inside: trampled straw, the back wall's and the left wall's shadows across it
  layer(p, (q) => {
    q.rect(L, back - 1, R - L + 1, front - back + 2, (x, y) => {
      if (y < back + 3 || x < L + 5) return (x + y) % 3 ? STRAW[0] : EARTH[1];
      const h = hash2(x, y, 26);
      return h < 0.18 ? STRAW[0] : h > 0.8 ? STRAW[2] : STRAW[1];
    });
    // a gnawed bone on the straw
    q.line(26, front - 5, 30, front - 7, BONE);
    q.set(25, front - 5, BONE);
    q.set(31, front - 7, BONE);
  }, false);
  /** A run of posts standing on `foot` from x0 to x1: each lit on the left, a pointed top over a lashed rail. */
  const posts = (q: Pix, x0: number, x1: number, foot: number, skip?: (x: number) => boolean) => {
    for (let x = x0; x <= x1 - 2; x += 3) {
      if (skip?.(x)) continue;
      q.rect(x, foot - H, 3, H + 1, WOOD[2]);
      q.rect(x, foot - H, 1, H + 1, WOOD[3]);
      q.rect(x + 2, foot - H, 1, H + 1, WOOD[1]);
      q.set(x + 1, foot - H - 1, WOOD[4]);
      q.set(x, foot - H, WOOD[4]);
      // the bark's rings, a darker foot where the post goes into the ground
      if (hash2(x, foot, 7) < 0.5) q.set(x + 1, foot - 4 - ((x * 3) % 5), WOOD[1]);
      q.rect(x, foot, 3, 1, WOOD[0]);
    }
    for (const ry of [foot - H + 2, foot - 4]) {
      for (let x = x0; x <= x1; x++) {
        if (skip?.(x - ((x - x0) % 3))) continue;
        q.set(x, ry, IRON[1]);
        q.set(x, ry + 1, IRON[0]);
      }
    }
  };
  // the back wall
  layer(p, (q) => posts(q, L, R, back));
  // a second drake under the canvas lean-to in the back corner: only its eyes in the dark
  layer(p, (q) => {
    q.rect(32, back, R - 31, 8, 0x1c1814);
    q.line(33, back + 8, 33, back - 4, WOOD[1]);
    const ct = back - H - 3;
    q.poly([[30, ct], [R + 1, ct], [R + 1, back + 1], [31, back + 1]], (x, y) => {
      if (y === ct) return CANVAS[4];
      if (y >= back - 1) return TK[x % 3 ? 2 : 1];
      if ((x * 5 + y * 3) % 11 === 0) return CANVAS[1];
      return x < 36 ? CANVAS[3] : x < 40 ? CANVAS[2] : CANVAS[1];
    });
    // an ochre patch sewn on
    q.rect(37, ct + 3, 4, 3, OCHRE[2]);
    q.rect(37, ct + 5, 4, 1, OCHRE[1]);
  });
  p.set(37, back + 4, EMBER[1]);
  p.set(40, back + 4, EMBER[1]);
  p.set(40, back + 5, EMBER[0]);
  // the side walls, seen end-on: a column of post tops from the back to the front
  layer(p, (q) => {
    for (const [x, lit] of [[L - 1, true], [R - 1, false]] as const) {
      q.rect(x, back - H, 3, front - back + H + 1, (xx, y) => {
        const k = (y - (back - H)) % 3;
        if (k === 0) return WOOD[lit ? 4 : 2];
        return xx === x ? WOOD[lit ? 3 : 2] : xx === x + 2 ? WOOD[lit ? 2 : 0] : WOOD[lit ? 3 : 1];
      });
    }
  });
  // the front wall, the gate's gap open in it, and the gate swung out on its hinge
  layer(p, (q) => posts(q, L, R, front, (x) => x >= gate0 && x < gate1));
  layer(p, (q) => {
    // the jambs: two heavier posts, taller than the rest
    for (const x of [gate0 - 2, gate1]) {
      q.rect(x, front - H - 3, 3, H + 4, WOOD[2]);
      q.rect(x, front - H - 3, 1, H + 4, WOOD[4]);
      q.rect(x + 2, front - H - 3, 1, H + 4, WOOD[1]);
    }
    // the gate leaf, swung out toward the yard: planks and a Z brace
    const hx = gate1 + 3,
      ex = hx + 7,
      drop = 7;
    q.poly([[hx, front - H + 1], [ex, front - H + 1 + drop], [ex, front + drop], [hx, front]], (x, y) => ((x - hx) % 3 === 0 ? WOOD[1] : x < hx + 3 ? WOOD[3] : WOOD[2]));
    q.line(hx, front - H + 4, ex - 1, front - H + 4 + drop, WOOD[4]);
    q.line(hx, front - 2, ex - 1, front - 2 + drop, WOOD[4]);
    q.line(hx + 1, front - 3, ex - 1, front - H + 5 + drop, WOOD[0]);
  });
  // the leaf's shadow on the yard
  p.poly([[gate1 + 4, front + 1], [gate1 + 11, front + 8], [S, front + 7], [S, front + 4]], 0x241e16);
  // the team pennant on the right jamb, under the canvas
  pennant(p, gate1 + 1, front - H - 3, 4);
  // a feed trough of meat and bones in the yard
  layer(p, (q) => {
    q.rect(5, F + 37, 12, 5, WOOD[2]);
    q.rect(5, F + 37, 12, 1, WOOD[3]);
    q.rect(6, F + 38, 10, 1, 0x1e1812);
    q.rect(7, F + 35, 4, 3, MEAT[1]);
    q.rect(7, F + 35, 4, 1, MEAT[2]);
    q.rect(12, F + 36, 3, 2, MEAT[0]);
    q.line(10, F + 33, 15, F + 36, BONE);
  });
  // the drake on the back rail, a chain from its leg down the wall to a ring at the foot
  drake(p, 14, back - H);
  for (let y = back - H + 2; y < back - 1; y += 2) p.set(14 - ((y >> 1) & 1), y, IRON[3]);
  p.rect(12, back - 1, 3, 2, IRON[2]);
}

/** Keg staves: warm oak, kept under the team swap's red test (r < 1.45 g) so it stays wood on side 0. */
const KEG = [0x3e2e1a, 0x5a4226, 0x7a5a32, 0x9a7640, 0xb69452];

/** One powder keg standing: bellied oak staves lit on the left, its lid catching the light, two iron hoops, a mark on some. */
function keg(p: Pix, x: number, y: number, mark: boolean) {
  // (near-black staves stacked read as tyres or cannonballs)
  layer(p, (q) => {
    for (let j = 0; j < 9; j++) {
      const inset = j === 0 || j === 8 ? 1 : 0;
      for (let i = inset; i < 8 - inset; i++) q.set(x + i, y + j, i < 2 ? KEG[3] : i < 5 ? KEG[2] : KEG[1]);
    }
    q.rect(x + 1, y, 6, 1, KEG[4]);
    q.rect(x + 2, y, 3, 1, 0xccb070);
    for (const hy of [y + 2, y + 6]) {
      q.rect(x, hy, 8, 1, IRON[2]);
      q.set(x, hy, IRON[3]);
      q.set(x + 1, hy, IRON[3]);
    }
    for (let j = 3; j < 6; j++) q.set(x + 4, y + j, KEG[1]);
  });
  if (mark) {
    p.set(x + 2, y + 3, BONE_F);
    p.set(x + 5, y + 3, BONE_F);
    p.set(x + 3, y + 4, BONE_F);
    p.set(x + 4, y + 4, BONE_F);
    p.set(x + 2, y + 5, BONE_F);
    p.set(x + 5, y + 5, BONE_F);
  }
}

/** Banked earth, dark → light: the spoil heaped over the magazine, bare where it is cut. */
const BANK = [0x382a1e, 0x503e2a, 0x685236, 0x826844, 0x9a8052];
/** Sod cut and laid over the bank: dark peaty brown-olive, so it never matches the grass round it. */
const TURF = [0x24201a, 0x302a1e, 0x3e3624, 0x50462c, 0x6a5e3a];
/** The hazard board: a dark red at the team swap's r <= 90 limit, so it stays red on every side. */
const HAZARD = [0x3a1410, 0x5a1e16];

/**
 * Powder Store: a magazine dug in and banked over with earth, turf grown over it, its timber face cut
 * into the bank with one heavy barred door, a vent through the crown, kegs stacked by the door and the
 * colours planted on the bank.
 */
function workshop(p: Pix, F: number, S: number) {
  // (a pyramid of kegs under a black flag read as a beer stall: the store is a dug-in magazine now)
  ground(p, F, S, 27);
  const cx = 23.5,
    half = 10.5,
    zb = 13,
    zw = 27,
    H = 13;
  // the bank as a heightfield: flat-topped over the magazine, falling away gently to the sides and
  // back, steeply in front, and cut square where the timber face stands
  const h = (x: number, z: number) => {
    const ex = Math.max(0, Math.abs(x + 0.5 - cx) - half);
    if (ex === 0 && z > zw) return 0;
    // (the sides run out further toward the front, so the bank reads as a heap, not a box; not so far that the
    // bombard in the yard runs into it)
    const dx = ex / (5 + 5 * Math.min(1, Math.max(0, (z - 6) / 24))),
      dz = z < zb ? (zb - z) / 9 : z > zw ? (z - zw) / 3.5 : 0;
    const t = Math.max(0, 1 - Math.hypot(dx, dz));
    return H * t * t * (3 - 2 * t);
  };
  layer(p, (q) => {
    for (let z = 0; z < S; z++)
      for (let x = 0; x < S; x++) {
        const y0 = h(x, z);
        if (y0 <= 0.5) continue;
        // light from the upper left: the crown and the left shoulder lit, the right in shade
        const gx = h(x + 1, z) - h(x - 1, z),
          gz = h(x, z + 1) - h(x, z - 1);
        const nl = Math.hypot(gx, 2, gz);
        const lit = (0.62 * gx + 1.44 + 0.3 * gz) / nl;
        const n = hash2(x, z, 27);
        // turf on the crown; the slopes heaped earth with grass taking hold in patches, clods in it
        // (turfed all over it read as a green tarp)
        const cut = z > zw;
        const crown = !cut && 2 / nl > 0.93;
        const li = lit > 0.86 ? 4 : lit > 0.66 ? 3 : lit > 0.4 ? 2 : 1;
        const patch = vnoise(x * 0.35, z * 0.35, 27) > 0.62;
        let c = crown || (patch && !cut) ? TURF[li] : BANK[li];
        if (n > 0.86) c = crown ? TURF[li - 1] : BANK[li - 1];
        else if (n < 0.08) c = crown ? TURF[Math.min(4, li + 1)] : BANK[Math.min(4, li + 1)];
        // the column from this cell's top down to the next row's, so a steep face has no gaps
        const top = Math.round(F + z - y0);
        const below = Math.round(F + z + 1 - h(x, z + 1));
        q.set(x, top, c);
        for (let y = top + 1; y < below; y++) q.set(x, y, BANK[Math.max(1, li - 1)]);
      }
    // the sod's top edge catches the light (left) or falls dark (right), tufts breaking the line
    for (let x = 1; x < S - 1; x++) {
      let y = 0;
      while (y < q.h && !q.has(x, y)) y++;
      if (y >= q.h) continue;
      q.set(x, y, x < cx + 4 ? 0x968856 : TURF[3]);
      if (x < cx + 4) q.set(x, y + 1, TURF[4]);
      if (hash2(x, 9, 27) < 0.35) q.set(x, y - 1, x < cx ? 0x7a6e44 : TURF[2]);
    }
  });
  // the timber face: corner posts, plank revetment, a lintel log with the turf hanging over it
  const x0 = 13,
    x1 = 34,
    wy = F + zw - H,
    gy = F + zw;
  layer(p, (q) => {
    for (let y = wy + 2; y <= gy; y++)
      for (let x = x0; x <= x1; x++) {
        const t = (x - x0) / (x1 - x0);
        q.set(x, y, (y - wy) % 3 === 1 ? WOOD[1] : t < 0.2 ? WOOD[4] : t < 0.7 ? WOOD[3] : WOOD[2]);
      }
    q.rect(x0, wy, 2, gy - wy + 1, WOOD[3]);
    q.rect(x0, wy, 1, gy - wy + 1, WOOD[4]);
    q.rect(x1 - 1, wy, 2, gy - wy + 1, WOOD[1]);
    q.rect(x0 - 2, wy, x1 - x0 + 5, 2, WOOD[3]);
    q.rect(x0 - 2, wy, x1 - x0 + 5, 1, WOOD[4]);
    q.set(x0 - 2, wy + 1, WOOD[2]);
    q.set(x1 + 2, wy + 1, WOOD[1]);
    // the door: a deep frame, two plank leaves, iron straps, a beam barred across in brackets
    const dx = 19,
      dw = 10,
      dy = wy + 3;
    q.rect(dx - 1, dy - 1, dw + 2, gy - dy + 2, WOOD[0]);
    for (let y = dy; y <= gy; y++)
      for (let x = dx; x < dx + dw; x++) q.set(x, y, x === dx + 4 ? WOOD[0] : (x - dx) % 2 ? WOOD[1] : WOOD[2]);
    q.rect(dx, dy, 1, gy - dy + 1, WOOD[3]);
    for (const y of [dy + 1, dy + 8]) {
      q.rect(dx, y, dw, 1, IRON[1]);
      q.set(dx, y, IRON[3]);
      q.set(dx + 1, y, IRON[2]);
    }
    q.rect(dx - 3, dy + 4, dw + 6, 2, WOOD[3]);
    q.rect(dx - 3, dy + 4, dw + 6, 1, WOOD[4]);
    q.set(dx - 2, dy + 6, IRON[2]);
    q.set(dx + dw + 1, dy + 6, IRON[1]);
    q.rect(dx + 4, dy + 6, 2, 2, BRASS[2]);
    q.set(dx + 4, dy + 6, BRASS[3]);
    // the threshold
    q.rect(dx - 2, gy + 1, dw + 4, 1, WOOD[2]);
  });
  // sod hanging over the lintel
  for (let x = x0 - 1; x <= x1 + 1; x++) if (hash2(x, 3, 27) < 0.45) p.set(x, wy, TURF[x < cx ? 3 : 2]);
  // the hazard board nailed over the door: dark red, a keg-yellow flame on it
  layer(p, (q) => {
    q.rect(20, wy - 5, 8, 6, HAZARD[1]);
    q.rect(20, wy - 5, 8, 1, 0x5a2a1e);
    q.rect(27, wy - 4, 1, 5, HAZARD[0]);
  });
  p.stamp(21, wy - 4, ['..W...', '.WYW..', '.YWY..', 'yYYYy.'], { y: FIRE[0], Y: FIRE[1], W: FIRE[2] });
  // the vent: a boxed timber flue through the crown, capped against the rain
  layer(p, (q) => {
    q.rect(30, F + 2, 4, 5, WOOD[3]);
    q.rect(30, F + 2, 1, 5, WOOD[4]);
    q.rect(33, F + 2, 1, 5, WOOD[1]);
    q.rect(29, F, 6, 2, WOOD[2]);
    q.rect(29, F, 6, 1, WOOD[4]);
    q.rect(31, F + 3, 2, 1, WOOD[0]);
  });
  // the colours planted on the bank
  pennant(p, 10, F + 8, 18);
  // kegs stacked by the door, two on the ground and one atop
  keg(p, 2, F + 32, false);
  keg(p, 9, F + 33, false);
  keg(p, 5, F + 24, false);
  // the bombard out in the yard on its chocks, its muzzle cocked up clear of the bank: the store's gun
  bombard(p, 24, F + 39, 45, F + 29);
}

/**
 * A bombard on its bed, side-on: a narrow powder chamber at the breech (bx, by), a fat iron barrel banded with
 * hoops, and a flared mouth at (mx, my) turned a little toward the eye, the bore dark in it; laid in a timber
 * trough on two wedged chocks.
 */
function bombard(p: Pix, bx: number, by: number, mx: number, my: number) {
  const L = Math.hypot(mx - bx, my - by),
    ux = (mx - bx) / L,
    uy = (my - by) / L;
  // the normal toward the sky
  const vx = uy * Math.sign(ux),
    vy = -Math.abs(ux);
  const at = (t: number, s: number): [number, number] => [Math.round(bx + ux * t + vx * s), Math.round(by + uy * t + vy * s)];
  const R = (t: number) => (t < 6 ? 2.6 : t > L - 3 ? 4.4 : 3.6);
  // the trough under the barrel, painted in the owner's colour as a gun's bed is, and the two chocks under it
  layer(p, (q) => {
    for (let t = 1; t <= L - 2; t += 0.5)
      for (let s = -6; s <= -3.5; s += 0.5) q.set(...at(t, s), s < -5.5 ? WOOD[1] : s < -4.5 ? TK[2] : TK[4]);
    for (const t of [4, L - 6]) {
      const [x, y] = at(t, -6.5);
      q.rect(x - 2, y, 5, 3, WOOD[2]);
      q.rect(x - 2, y, 5, 1, WOOD[4]);
      q.set(x + 2, y + 2, WOOD[1]);
    }
  });
  // the barrel: the chamber, the body with its hoops, the reinforce at the mouth
  layer(p, (q) => {
    for (let t = -1.5; t <= L; t += 0.3) {
      const r = R(t) * (t < 0 ? Math.sqrt(Math.max(0, 1 - (t / 1.8) * (t / 1.8))) : 1);
      const hoop = (t > 7 && t < L - 4 && Math.floor(t) % 5 === 2) || (t >= 5 && t < 6);
      for (let s = -r; s <= r; s += 0.3) {
        const k = s / r;
        const c = hoop ? (k > 0.3 ? IRON[3] : IRON[1]) : k > 0.5 ? IRON[3] : k > 0 ? IRON[2] : k > -0.55 ? IRON[1] : IRON[0];
        q.set(...at(t, s), c);
      }
    }
    // the mouth turned toward the eye: a lit rim round the dark bore
    const [ox, oy] = at(L, 0);
    q.ellipse(ox + 0.5, oy + 0.5, 2.2, 4.4, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.5 ? (ny < 0 ? IRON[3] : IRON[2]) : DARK[0]));
  });
}

/**
 * Watch Wagon: a lookout lashed up on a heavy wagon bed (the camp could drive it off by sunset). Splayed trestle
 * legs to a platform, a crossbowman in a kettle hat behind a big pavise in the owner's stripe, and the chain's
 * pennant on its pole: it carries the stakes' link, so it flies the stakes' flag.
 */
function tower(p: Pix, F: number, S: number) {
  // the bed on its big wheels, shafts let down
  layer(p, (q) => {
    q.line(2, F + 19, -1, F + 27, WOOD[1]);
    slab(q, [[2, F + 15], [29, F + 15], [29, F + 20], [2, F + 20]], WOOD, 0.62, 0.35);
    q.rect(2, F + 15, 28, 1, WOOD[4]);
    for (let x = 5; x < 29; x += 4) q.set(x, F + 17, WOOD[1]);
  });
  // the pennant's pole at the platform's back
  stakeFlag(p, 23, F - 8, 22);
  // trestle legs splayed from the bed to the platform, crossed, lashed where they meet
  layer(p, (q) => {
    for (const [x0, x1, c] of [[4, 9, 3], [27, 22, 1]] as const) {
      q.line(x0, F + 15, x1, F - 6, WOOD[c]);
      q.line(x0 + (x0 < 10 ? 1 : -1), F + 15, x1 + (x0 < 10 ? 1 : -1), F - 6, WOOD[2]);
    }
    q.line(8, F + 12, 23, F - 3, WOOD[1]);
    q.line(23, F + 12, 8, F - 3, WOOD[2]);
    for (const [x, y] of [[7, F + 4], [24, F + 4], [15, F + 5]] as const) q.set(x, y, Z.LEATHER[3]);
  });
  layer(p, (q) => {
    slab(q, [[3, F - 9], [28, F - 9], [28, F - 5], [3, F - 5]], WOOD, 0.72, 0.3);
    q.rect(3, F - 9, 26, 1, WOOD[4]);
  });
  // the crossbowman over the screen: a kettle hat, its brim lit, the bow laid on the rim
  layer(p, (q) => {
    q.rect(11, F - 27, 5, 4, SKIN);
    q.set(14, F - 26, SKIN_D);
    q.rect(12, F - 23, 4, 3, Z.DRAB[2]);
    q.rect(9, F - 27, 9, 1, STEEL[2]);
    q.rect(11, F - 30, 5, 3, STEEL[3]);
    q.rect(11, F - 30, 4, 1, STEEL[4]);
  });
  layer(p, (q) => {
    q.line(13, F - 22, 25, F - 23, WOOD[3]);
    q.line(24, F - 26, 25, F - 20, STEEL[3]);
  });
  shieldScreen(p, 3, F - 22, 9, 15);
  shieldScreen(p, 11, F - 21, 9, 15);
  shieldScreen(p, 19, F - 22, 9, 15);
  layer(p, (q) => {
    wheel(q, 7, F + 25, 5.6);
    wheel(q, 24, F + 25, 5.6);
  });
}

/** Skin for the odd lookout. */
const SKIN = 0x92664c,
  SKIN_D = 0x6c4c3a;

/** The pavise's steel cap, pale where it catches the light: the one edge that holds its value under the moon. */
const CAP = 0xb8bcb4;

/**
 * A pavise, (x, y) its top-left: a tall shield of painted ochre boards with an arched top and two feet, a broad
 * raised ridge down the middle in the owner's colour, a brass coin boss. Its rim is steel: capped pale along the
 * arch, lit down the left, dark down the right and along the foot. Flat-lit like a board (shaded round, a row of them
 * read as kegs). (Rimmed in mid steel, its face of mid ochre went one slate grey under the night grade.)
 */
function shieldScreen(p: Pix, x: number, y: number, w: number, h: number) {
  layer(p, (q) => {
    const m = (w - 1) / 2;
    const cut = (i: number, j: number) => {
      const d = Math.abs(i - m) / m;
      return (j === 0 && d > 0.45) || (j === 1 && d > 0.8) || (j === h - 1 && d < 0.6) || j < 0 || i < 0 || i >= w;
    };
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        if (cut(i, j)) continue;
        let c = tone(OCHRE, 0.82 - (j / h) * 0.3 - (i > m + 1 ? 0.12 : 0), x + i, y + j);
        if (i % 3 === 2 && j > 1 && j < h - 1) c = OCHRE[1];
        if (cut(i, j - 1)) c = CAP;
        else if (i === 0) c = STEEL[4];
        else if (i === w - 1 || j >= h - 2) c = STEEL[0];
        else if (cut(i, j - 2)) c = STEEL[3];
        q.set(x + i, y + j, c);
      }
    const r = x + Math.round(m);
    q.rect(r - 1, y + 2, 3, h - 4, TK[3]);
    q.rect(r - 1, y + 2, 1, h - 4, TK[4]);
    q.rect(r + 1, y + 2, 1, h - 4, TK[1]);
    const by = y + Math.round(h * 0.42);
    q.rect(r, by, 2, 2, COIN[2]);
    q.set(r, by, COIN[3]);
  });
}

/** A stake's flag on a bare pole (no stones): the Watch Wagon's and the Pavise's. */
function stakeFlag(p: Pix, x: number, foot: number, h: number) {
  layer(p, (q) => {
    q.rect(x, foot - h, 1, h, WOOD[3]);
    q.set(x, foot - h - 1, BRASS[3]);
  });
  const top = foot - h;
  layer(p, (q) => {
    const lift = [0, -1, 1, 0][beat],
      w = beat === 3 ? 7 : 8;
    slab(q, [[x + 1, top], [x + w, top + 1 + lift], [x + w - 2, top + 3], [x + w, top + 6 + lift], [x + 1, top + 5]], TK, 0.72, 0.35);
    q.rect(x + 2, top + 2, 2, 2, COIN[2]);
    q.set(x + 2, top + 2, COIN[3]);
  });
}

/**
 * Cook Tent: supply at a glance. A ridge tent with a lamplit door, sacks of meal and a barrel at its foot, and before
 * it a round-bellied cauldron on a ring of stones over a fire (lit at night), steam off the stew.
 */
function farm(p: Pix, F: number, S: number) {
  ground(p, F, S, 31);
  // the company's flag staked behind the tent (the old fly's striped valance alone was 3% in threads)
  homeStake(p, 27, F + 6, 22);
  // the mess tent: a ridge tent with its lamplit door in the gable, the mass the old open fly lacked (it read as a
  // prop beside the other peoples' houses)
  campTent(p, 4, F - 10, 16, 24, 31);
  // meal sacks stood at the gable's foot, necks tied, and a barrel
  for (const [x, y] of [[2, F + 23], [6, F + 24]] as const) layer(p, (q) => mealSack(q, x, y));
  barrel(p, 10, F + 19);
  // the firelight on the trampled ground
  p.ellipse(23, F + 28, 9, 3, (_x, _y, nx, ny) => (nx * nx + ny * ny < 0.35 ? 0x5a4426 : 0x3e3222));
  // the fire pit: a ring of stones, crossed logs
  layer(p, (q) => {
    q.line(16, F + 30, 30, F + 27, WOOD[2]);
    q.line(16, F + 27, 30, F + 30, WOOD[1]);
    for (const [x, y] of [[15, F + 28], [19, F + 30], [24, F + 31], [29, F + 30], [31, F + 28]] as const) {
      q.rect(x - 1, y - 1, 3, 2, STONE[2]);
      q.set(x - 1, y - 1, STONE[4]);
    }
  });
  // the cauldron: a round iron belly, grey-lit on the upper left, warm from the fire beneath, two lugs
  // (a dark pot under a tripod read as a black box with a spike behind it)
  layer(p, (q) => {
    q.ellipse(23, F + 18.5, 7.5, 6, (_x, _y, nx, ny) => {
      const lit = -nx * 0.7 - ny * 0.7;
      if (ny > 0.6) return nx < 0.3 ? 0x7a5a34 : 0x5c4428;
      if (lit > 0.75) return 0x9ca0a4;
      return lit > 0.3 ? IRON[3] : lit > -0.25 ? IRON[2] : IRON[1];
    });
    q.rect(14, F + 15, 2, 2, IRON[2]);
    q.rect(31, F + 15, 2, 2, IRON[1]);
    // the rim: a lip of iron round the mouth, narrower than the belly, lit along its near-left
    q.ellipse(23, F + 13.5, 6.5, 2.4, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.4 ? (ny > 0 && nx < 0.4 ? 0xb4b8ba : ny < 0 ? IRON[1] : IRON[2]) : null));
    // the stew inside it
    q.ellipse(23, F + 13.5, 4.4, 1.2, (x) => (x % 3 === 0 ? 0x947a4c : x % 3 === 1 ? 0x6e5634 : 0x5a462a));
  });
  p.set(18, F + 14, 0xd0d4d4);
  p.set(19, F + 15, 0xd0d4d4);
  // the flames licking up round the belly (lighting.ts's FLAME with a white core, so the fire glows after dark)
  const FLAMES = [
    ['.y.......y...', 'yY.y...y.Yy..', 'YWyYy.yYyWYy.', 'yYWYWYYWYWYy.', '.yYWWCWWYYy..'],
    ['...y.....y...', '.yYy..y.yY...', 'yYWYyyYyYWy..', 'YWYWYYWYWYYy.', '.yYWCWWWYYy..'],
    ['y.....y....y.', 'Yy..yYy..yY..', 'YWy.yWYy.YWy.', 'yYWYWYYWYWYy.', '.yYWWWCWYYy..'],
    ['..y.......y..', '.yYy.y..yYy..', 'yYWyYYy.YWYy.', 'yWYWYWYWYYWy.', '.yYWWCWWYWy..'],
  ];
  p.stamp(17, F + 23, FLAMES[beat], { y: FIRE[1], Y: FLAME[0], W: FLAME[1], C: 0xf4f4f4 });
  // a wisp of steam curling up off the stew
  // (curling a different way each frame, rising)
  const sway = [0, 1, 0, -1][beat];
  for (const [x, y, c] of [[22, F + 11, 1], [21, F + 10, 1], [21, F + 9, 1], [22, F + 8, 1], [23, F + 7, 1], [23, F + 6, 0], [22, F + 5, 0], [25, F + 11, 1], [26, F + 10, 1], [26, F + 9, 0], [25, F + 8, 0]] as const)
    p.set(x + (y < F + 9 ? sway : 0), y - (beat & 1), c ? 0xb0aca2 : 0x8c897f);
}

/** Rows the Pavise rises over its tile (mwBuildings.ts: the Company's walls are taller than the others' 2). */
export const PAVISE_TOP = 8;

/**
 * A Pavise piece, 16×24: a man-high planked shield propped on a stake, steel-rimmed with the owner's stripe, earth
 * sacks at its foot. Runs of sacks reach to each linked neighbour (N=1 E=2 S=4 W=8), so a line of them reads as one
 * breastwork; a straight north–south piece is the run of sacks alone, a shield every piece stacked them like doors.
 */
export function paviseWall(links: number): Pix {
  const T = PAVISE_TOP;
  const p = new Pix(16, 16 + T);
  const n = links & 1,
    e = links & 2,
    s = links & 4,
    w = links & 8;
  if (n && s && !e && !w) {
    for (let y = T - 4; y <= T + 12; y += 4) layer(p, (q) => sack(q, 4 + ((y >> 2) & 1), y, 7, y));
    return p;
  }
  if (n) layer(p, (q) => sack(q, 5, T - 4, 6, 1));
  // the prop stake behind, then the shield
  layer(p, (q) => {
    q.line(10, T - 4, 15, T + 10, WOOD[2]);
    q.line(9, T - 4, 14, T + 10, WOOD[1]);
  });
  shieldScreen(p, 2, T - 8, 11, 18);
  layer(p, (q) => {
    if (w) sack(q, -3, T + 9, 7, 3);
    if (e) sack(q, 12, T + 9, 7, 4);
    sack(q, 1, T + 9, 7, 5);
    sack(q, 8, T + 10, 7, 6);
  });
  if (s) layer(p, (q) => sack(q, 4, T + 13, 7, 7));
  return p;
}

export const COIN_HERO: Partial<Record<BuildingKey, Hero>> = {
  // (in motion the whole time where something burns, breathes or flies in the wind; the rest while they work)
  hall: hero(4, 32, hall, [{ x: 52, y: 44, kind: 'smoke' }], { always: true }),
  keep: hero(4, 38, keep, [{ x: 34, y: 50, kind: 'smoke' }], { always: true }),
  castle: hero(4, 56, castle, [{ x: 60, y: 43, kind: 'smoke' }], { always: true }),
  farm: hero(2, 18, farm, [{ x: 23, y: 10, kind: 'steam' }], { always: true }),
  barracks: hero(3, 18, barracks, undefined, {}),
  mill: hero(3, 16, mill, undefined, {}),
  // (no flame emitter: a live flame on the brazier out-sized the wagon)
  smith: hero(3, 14, smith, [{ x: 41, y: 29, kind: 'smoke' }], {}),
  stables: hero(3, 14, stables, undefined, { always: true }),
  arcane: hero(3, 14, arcane, undefined, {}),
  aviary: hero(3, 28, aviary, undefined, { always: true }),
  workshop: hero(3, 14, workshop, undefined, {}),
  tower: hero(2, 34, tower, undefined, { always: true }),
};

