import * as THREE from 'three';
import { Pix } from '../pixel/Pix';
import type { Faction } from '../core/defs';
import type { Stuff } from '../core/stature';
import { AtlasSprites, atlasTexture } from './AtlasSprites';
import { BRONZE, LEY as LEY_RAMP, LIME, SLOT, VERD } from '../pixel/councilKit';

/**
 * Each people's shape language for blows and deaths, drawn as pixel strips in one atlas, and what a blow lands on:
 * - the Empire's blows are a nick of steel and a fleck of bone, two frames and gone (gold is for crowns and holy
 *   light: a gold cross on every blow read as a targeting mark), and they die in a rising shaft of light;
 * - the Gnash's blows are ragged blood-fire bursts and they die in embers and ash;
 * - the Night Elms' are spore puffs shot through with thorn barbs, and they die in drifting seed;
 * - the Council's are a square of sea-green ley, straight-sided; the Rimeswarm's a star of pale ice round the Mouth's
 *   violet; the Company's an amber powder flash with gold glints;
 * - and under each, the spray of what was struck: blood from flesh, sparks off steel, both off mail, violet ichor
 *   from the swarm's chitin, oil and ley and bronze from a Council wrought, splinters from timber, chips from stone.
 *
 * Cells are 24×24, six frames a row: the six peoples' blows, the three drawn deaths, the salute, then the sprays.
 * A blow is up to four frames, a few pixels past a third of a soldier's height at its widest, so one reads at 1× in a
 * crowd. None is a cross or a reticle: those read as the interface's marks, not as something struck.
 */
const C = 24,
  COLS = 6,
  /** Atlas texels to a cell's art pixel: the cells are drawn at 2× and doubled, the Elms' at the units' 4× grain. */
  FINE = 2;
const PEOPLES: Faction[] = ['crown', 'horn', 'wild', 'well', 'rime', 'coin'];
/** Each people's blow, row by row. */
export const IMPACT_ROW: Record<Faction, number> = { crown: 0, horn: 1, wild: 2, well: 3, rime: 4, coin: 5 };
/** Frames in a spray, and the most in a blow (`IMPACT_LEN` has each people's). */
export const IMPACT_FRAMES = 4;
type Drawn = 'crown' | 'horn' | 'wild';
/** The drawn deaths; the newer peoples share one until they get their own. */
export const DEATH_ROW: Record<Faction, number> = { crown: 6, horn: 7, wild: 8, well: 6, rime: 8, coin: 7 };
export const DEATH_FRAMES = 6;
/** The ping salute, a hand that comes up to the brow without much conviction and sags. */
export const SALUTE_ROW = 9;
export const SALUTE_FRAMES = 6;
const SPRAYS = ['blood', 'ichor', 'sparks', 'splinters', 'chips', 'oil'] as const;
type Spray = (typeof SPRAYS)[number];
const SPRAY_ROW = (k: Spray) => 10 + SPRAYS.indexOf(k);
const ROWS = 10 + SPRAYS.length;
/** The sprays a blow on each stuff throws: mail both sparks and blood. */
export const SPRAY: Record<Stuff, readonly number[]> = {
  flesh: [SPRAY_ROW('blood')],
  mail: [SPRAY_ROW('sparks'), SPRAY_ROW('blood')],
  plate: [SPRAY_ROW('sparks')],
  chitin: [SPRAY_ROW('ichor')],
  wrought: [SPRAY_ROW('oil')],
  wood: [SPRAY_ROW('splinters')],
  stone: [SPRAY_ROW('chips')],
};

// palettes: muted at the rim, saturated only at the heart (docs/ART-DIRECTION.md: magic, fire, blood)
const HOLY = { white: 0xfffbe6, hi: 0xfff0b8, mid: 0xecc860, lo: 0xb8902e, rim: 0x7a5c1e };
const FIRE = { white: 0xffeab0, hi: 0xffb84a, mid: 0xe0641e, lo: 0xa82a14, rim: 0x5e1410, blood: 0x6e0e0c, ash: 0x3a302c, ash2: 0x56463e };
// pushed past the colours wanted on screen: the world grade keeps only about two thirds of the saturation
const WILD = { glint: 0xeeff96, hi: 0xa4ec2c, mid: 0x5ec01c, lo: 0x2e7a14, rim: 0x14280a, thorn: 0x2c4a16, thornHi: 0x8ac03a };
const LEY = { white: 0xe4fff0, hi: 0x96e0bc, mid: 0x52b088, lo: 0x2e7a5c, rim: 0x1c4a3a };
const MAW = { white: 0xe8d8ff, hi: 0xb080ff, mid: 0x7a4ad0, lo: 0x4a2a8a, ice: 0xdce4ec, ice2: 0xb8c4d2, ice3: 0x8a96a8 };
const POWDER = { white: 0xfff4d0, hi: 0xffd070, mid: 0xe09030, lo: 0x9a5a1c, smoke: 0x8a847a, smoke2: 0x5e5a52 };
const BLOOD = [0x3e0806, 0x6a0e0a, 0x961a12];
const ICHOR = [0x2a1648, 0x4a2a8a, 0x8a5ae0];
const TIMBER = [0x3a2c1c, 0x6a5234, 0x9a7c52];
const STONE = [0x3e3a36, 0x6e675e, 0xa29a8c];
/** A wrought's oil, the Council's own darks (councilKit): black at the drop's tail, a verdigris sheen at its head. */
const OIL = [SLOT, VERD[0], VERD[1]];
const STEEL = { white: 0xf2f0e8, hi: 0xc4c8c6, mid: 0x969c9e, lo: 0x5a5e62 };
const BONE = { hi: 0xd4c8a6, lo: 0x8a7e66 };

function hash(n: number) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** A ragged burst: spikes of random length around a hot heart. */
function burst(p: Pix, cx: number, cy: number, r: number, seed: number, tone: (u: number) => number) {
  const spikes = 7;
  for (let y = -r - 4; y <= r + 4; y++)
    for (let x = -r - 4; x <= r + 4; x++) {
      const a = Math.atan2(y, x);
      const k = ((a / (Math.PI * 2)) * spikes + spikes) % spikes;
      const i = Math.floor(k),
        f = k - i;
      const len = r * (0.55 + 0.75 * (hash(seed + i) * (1 - f) + hash(seed + ((i + 1) % spikes)) * f) * (1 - Math.abs(f - 0.5)));
      const d = Math.hypot(x, y * 1.1);
      if (d <= len) p.set(cx + x, cy + y, tone(d / Math.max(1, len)));
    }
}

/** Bits flung out from the heart along `n` rays, `d` px out and `drop` px fallen, each a streak `len` px long. */
function fling(p: Pix, n: number, d: number, drop: number, len: number, cols: readonly number[], seed: number) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + hash(seed + i) * 0.9;
    const r = d * (0.75 + hash(seed + i * 3) * 0.5);
    for (let k = 0; k < len; k++) {
      const x = 12 + Math.round(Math.cos(a) * (r - k)),
        y = 12 + Math.round(Math.sin(a) * (r - k) * 0.85) + drop;
      p.set(x, y, cols[Math.max(0, cols.length - 1 - k)]);
    }
  }
}

// Drawn to be shown at 1:1 (never scaled, so every art pixel is a screen pixel): a blow peaks 13–15 px across,
// about half a soldier's height; a death rises at most 18 px.
const impacts: Record<Faction, ((p: Pix, ox: number, oy: number) => void)[]> = {
  // the edge bites: a short bright nick along the line of the blow, a fleck of bone kicked off it; then what it
  // knocked loose falls away, dimming
  crown: [
    (p, ox, oy) => {
      const nick = [[-4, -2, STEEL.lo], [-3, -1, STEEL.mid], [-2, -1, STEEL.hi], [-1, 0, STEEL.white], [0, 0, STEEL.white], [1, 0, STEEL.hi], [0, 1, STEEL.hi], [1, 1, STEEL.white], [2, 1, STEEL.hi], [3, 2, STEEL.mid], [4, 2, STEEL.lo]];
      for (const [dx, dy, c] of nick) p.set(ox + 12 + dx, oy + 12 + dy, c);
      p.set(ox + 14, oy + 9, BONE.hi);
      p.set(ox + 9, oy + 15, STEEL.mid);
    },
    (p, ox, oy) => {
      const flecks = [[3, -3, STEEL.hi], [4, -4, STEEL.lo], [-3, 3, BONE.hi], [-4, 4, BONE.lo], [5, 1, STEEL.mid], [-1, 4, STEEL.lo], [1, -3, BONE.lo]];
      for (const [dx, dy, c] of flecks) p.set(ox + 12 + dx, oy + 12 + dy, c);
    },
  ],
  horn: [
    (p, ox, oy) => burst(p, ox + 12, oy + 12, 3, 3, (u) => (u < 0.5 ? FIRE.white : FIRE.hi)),
    (p, ox, oy) => burst(p, ox + 12, oy + 12, 5.5, 11, (u) => (u < 0.3 ? FIRE.white : u < 0.55 ? FIRE.hi : u < 0.8 ? FIRE.mid : FIRE.lo)),
    (p, ox, oy) => {
      burst(p, ox + 12, oy + 12, 3.5, 19, (u) => (u < 0.4 ? FIRE.hi : u < 0.75 ? FIRE.mid : FIRE.lo));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        p.set(ox + 12 + Math.round(Math.cos(a) * 6.5), oy + 12 + Math.round(Math.sin(a) * 5.5), i & 1 ? FIRE.hi : FIRE.mid);
      }
    },
    (p, ox, oy) => {
      for (const [dx, dy, c] of [[-6, 2, FIRE.mid], [5, 3, FIRE.hi], [-2, 6, FIRE.lo], [7, -1, FIRE.mid], [1, -6, FIRE.rim]]) p.set(ox + 12 + dx, oy + 12 + dy, c);
    },
  ],
  // (drawn at the units' grain, FINE: cell coordinates are doubled, the heart at 24, 24)
  wild: [
    (p, ox, oy) => {
      barbs(p, ox, oy, 8, 0);
      mote(p, ox + 23, oy + 23, 2);
      mote(p, ox + 27, oy + 20, 0);
    },
    (p, ox, oy) => {
      barbs(p, ox, oy, 14, 0);
      drift(p, ox + 24, oy + 23, 9, 7, 2, 31);
    },
    (p, ox, oy) => {
      barbs(p, ox, oy, 16, 9);
      drift(p, ox + 24, oy + 20, 13, 8, 2, 37);
    },
    (p, ox, oy) => drift(p, ox + 24, oy + 16, 15, 6, 1, 43),
  ],
  // a slot of ley, then a square of it (a diamond, straight-sided) spreading from the blow
  well: [
    (p, ox, oy) => {
      for (let x = -4; x <= 4; x++) p.set(ox + 12 + x, oy + 12, Math.abs(x) < 2 ? LEY.white : LEY.hi);
      p.rect(ox + 11, oy + 11, 3, 3, LEY.white);
    },
    (p, ox, oy) => {
      diamond(p, ox, oy, 6, (i) => (i % 2 ? LEY.hi : LEY.white));
      diamond(p, ox, oy, 3, () => LEY.mid);
      p.rect(ox + 11, oy + 11, 3, 3, LEY.white);
    },
    (p, ox, oy) => {
      diamond(p, ox, oy, 7, (i) => (i % 3 === 0 ? null : LEY.mid));
      p.set(ox + 12, oy + 12, LEY.hi);
    },
    (p, ox, oy) => {
      for (const [dx, dy] of [[6, 2], [-5, -3], [2, -6], [-3, 5]]) p.set(ox + 12 + dx, oy + 12 + dy, LEY.lo);
    },
  ],
  // the Mouth's violet at the heart, a star of pale ice shards thrown off it
  rime: [
    (p, ox, oy) => {
      p.rect(ox + 11, oy + 11, 3, 3, MAW.hi);
      p.set(ox + 10, oy + 12, MAW.mid);
      p.set(ox + 13, oy + 10, MAW.mid);
      p.set(ox + 12, oy + 12, MAW.white);
    },
    (p, ox, oy) => {
      p.ellipse(ox + 12.5, oy + 12.5, 2.5, 2.5, MAW.mid);
      p.set(ox + 12, oy + 12, MAW.hi);
      iceStar(p, ox, oy, 2, 7, [MAW.ice, MAW.ice2, MAW.ice3]);
    },
    (p, ox, oy) => {
      p.set(ox + 12, oy + 12, MAW.lo);
      iceStar(p, ox, oy, 4, 8, [MAW.ice2, MAW.ice3]);
    },
    (p, ox, oy) => {
      for (const [dx, dy] of [[-6, 3], [5, 5], [7, -2], [-3, -6]]) p.set(ox + 12 + dx, oy + 12 + dy, MAW.ice3);
    },
  ],
  // powder and coin: an amber flash, gold glints and a curl of grey
  coin: [
    (p, ox, oy) => burst(p, ox + 12, oy + 12, 2.5, 5, (u) => (u < 0.5 ? POWDER.white : POWDER.hi)),
    (p, ox, oy) => {
      burst(p, ox + 12, oy + 12, 4.5, 13, (u) => (u < 0.35 ? POWDER.white : u < 0.7 ? POWDER.hi : POWDER.mid));
    },
    (p, ox, oy) => {
      p.ellipse(ox + 12.5, oy + 10.5, 3.5, 2.5, (x, y, nx, ny) => (nx + ny < -0.3 ? POWDER.smoke : POWDER.smoke2));
      for (const [dx, dy] of [[-6, 3], [6, 1], [3, 6]]) {
        p.set(ox + 12 + dx, oy + 12 + dy, POWDER.white);
        p.set(ox + 13 + dx, oy + 12 + dy, POWDER.hi);
      }
    },
    (p, ox, oy) => {
      p.ellipse(ox + 12.5, oy + 8.5, 2.5, 1.5, POWDER.smoke2);
      for (const [dx, dy] of [[-7, 4], [5, 6]]) p.set(ox + 12 + dx, oy + 12 + dy, POWDER.lo);
    },
  ],
};

/** Each people's blow, in frames. */
export const IMPACT_LEN = Object.fromEntries(PEOPLES.map((f) => [f, impacts[f].length])) as Record<Faction, number>;

/** A diamond outline `r` px from the cell's heart, each of its pixels coloured by `c` (null: left out). */
function diamond(p: Pix, ox: number, oy: number, r: number, c: (i: number) => number | null) {
  for (let i = -r; i <= r; i++) {
    const k = r - Math.abs(i);
    const v = c(i + r);
    if (v === null) continue;
    p.set(ox + 12 + i, oy + 12 + k, v);
    p.set(ox + 12 + i, oy + 12 - k, v);
  }
}

/** Six shards of ice from `from` to `to` px out of the heart, palest at the tip. */
function iceStar(p: Pix, ox: number, oy: number, from: number, to: number, cols: number[]) {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5 + hash(i + 40) * 0.3;
    const end = to - (i % 2) * 2;
    for (let k = from; k <= end; k++) p.set(ox + 12 + Math.round(Math.cos(a) * k), oy + 12 + Math.round(Math.sin(a) * k * 0.85), cols[Math.min(cols.length - 1, end - k)]);
  }
}

/** What a blow throws off what it lands on: four frames each, the heart at (12, 12). */
const sprays: Record<Spray, ((p: Pix) => void)[]> = {
  blood: [(p) => p.ellipse(12.5, 12.5, 2, 1.6, BLOOD[2]), (p) => fling(p, 6, 4.5, 0, 2, BLOOD, 3), (p) => fling(p, 6, 6.5, 2, 2, BLOOD, 3), (p) => fling(p, 4, 7.5, 5, 1, BLOOD, 3)],
  ichor: [
    (p) => p.ellipse(12.5, 12.5, 2, 1.6, ICHOR[2]),
    (p) => {
      fling(p, 6, 4.5, 0, 2, ICHOR, 5);
      for (const [x, y] of [[8, 9], [16, 10]]) p.set(x, y, STONE[2]);
    },
    (p) => fling(p, 6, 6.5, 2, 2, ICHOR, 5),
    (p) => fling(p, 4, 7.5, 5, 1, ICHOR, 5),
  ],
  sparks: [
    (p) => {
      p.rect(12, 12, 2, 1, 0xfffcf0);
      p.set(14, 11, 0xfff0b0);
      p.set(15, 10, 0xffd070);
      p.set(11, 13, 0xfff0b0);
    }, (p) => fling(p, 5, 5, 0, 3, [0xc06018, 0xffd070, 0xfffcf0], 9), (p) => fling(p, 5, 8, 1, 2, [0xc06018, 0xffd070], 9), (p) => fling(p, 3, 9, 4, 1, [0xc06018], 9),
  ],
  splinters: [(p) => p.ellipse(12.5, 12.5, 2, 1.5, TIMBER[1]), (p) => fling(p, 4, 5, 0, 3, TIMBER, 13), (p) => fling(p, 4, 7, 3, 3, TIMBER, 13), (p) => fling(p, 3, 8, 6, 2, TIMBER, 13)],
  chips: [
    (p) => p.ellipse(12.5, 12.5, 2.5, 1.8, STONE[1]),
    (p) => {
      p.ellipse(12.5, 12.5, 2.5, 1.5, STONE[0]);
      fling(p, 5, 5, 0, 2, STONE, 17);
    },
    (p) => fling(p, 5, 7, 3, 2, STONE, 17),
    (p) => fling(p, 4, 8, 6, 1, STONE, 17),
  ],
  // a wrought struck: a gout of dark oil with a faint fleck of ley in it, a flake of bronze and one of its stone
  oil: [
    (p) => {
      p.ellipse(12.5, 12.5, 2.2, 1.6, SLOT);
      p.set(12, 12, LEY_RAMP[2]);
      p.set(15, 11, BRONZE[3]);
    },
    (p) => {
      fling(p, 6, 4.5, 0, 2, OIL, 21);
      for (const [x, y, c] of [[7, 9, BRONZE[3]], [8, 9, BRONZE[2]], [17, 8, LIME[4]], [18, 8, LIME[3]], [13, 10, LEY_RAMP[2]]] as const) p.set(x, y, c);
    },
    (p) => {
      fling(p, 6, 6.5, 2, 2, OIL, 21);
      for (const [x, y, c] of [[6, 12, BRONZE[2]], [18, 11, LIME[3]], [11, 15, LEY_RAMP[1]]] as const) p.set(x, y, c);
    },
    (p) => {
      fling(p, 4, 7.5, 5, 1, OIL, 21);
      p.set(6, 15, BRONZE[2]);
      p.set(19, 15, LIME[2]);
    },
  ],
};

/** Curved thorn barbs bursting from the heart, one fine texel thick: dark green shafts lit at the tip, `from` out. */
function barbs(p: Pix, ox: number, oy: number, len: number, from: number) {
  for (let i = 0; i < 3; i++) {
    const a0 = (i / 3) * Math.PI * 2 - 0.9 + hash(i + 5) * 0.4;
    for (let k = from; k <= len; k++) {
      const a = a0 + k * 0.08; // the barb hooks as it grows
      const x = ox + 24 + Math.round(Math.cos(a) * k),
        y = oy + 24 + Math.round(Math.sin(a) * k * 0.85);
      p.set(x, y, k >= len - 1 ? WILD.thornHi : WILD.thorn);
      // lit along its upper edge past the root, so a barb reads green on green ground, not as a crack
      if (k > from + 2 && k < len - 1 && !p.has(x, y - 1)) p.set(x, y - 1, WILD.thornHi);
      if (k < len - 2 && !p.has(x, y + 1)) p.set(x, y + 1, WILD.rim);
    }
  }
}

/**
 * A spore at the units' grain, `lit` 2 (a glint at its heart), 1 (lit) or 0 (a single dull mote). It was a 2×2 of
 * the cells' art with a rim under it, and a puff of them in a ring read as lime confetti over every fight the Elms
 * died in (director r33).
 */
function mote(p: Pix, x: number, y: number, lit: number) {
  if (lit === 0) return p.set(x, y, WILD.mid);
  p.set(x, y, lit === 2 ? WILD.glint : WILD.hi);
  p.set(x + 1, y, WILD.mid);
  p.set(x, y + 1, WILD.mid);
  p.set(x + 1, y + 1, WILD.lo);
  if (!p.has(x, y + 2)) p.set(x, y + 2, WILD.rim);
}

/** `n` spores drifting about (cx, cy), scattered through an ellipse `r` across rather than set on a ring; the first
 *  `lit` of them lit, one with a glint. */
function drift(p: Pix, cx: number, cy: number, r: number, n: number, lit: number, seed: number) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + hash(seed + i) * 1.2,
      d = r * (0.35 + 0.65 * hash(seed + i * 7 + 3));
    mote(p, cx + Math.round(Math.cos(a) * d), cy + Math.round(Math.sin(a) * d * 0.55), i === 0 && lit ? 2 : i < lit * 3 ? 1 : 0);
  }
}

/**
 * A Lionguard soul's beam: a line of light from the ground at y 19 up to `top`, brightest and widest
 * at the foot and thinning to a broken thread at the top, `dim` steps down the holy ramp. Never a
 * solid bar with edges: several at once in a melee read as posts.
 */
const RAMP = [HOLY.white, HOLY.hi, HOLY.mid, HOLY.lo, HOLY.rim, HOLY.rim];
function shaft(p: Pix, ox: number, oy: number, top: number, dim = 0) {
  const c = (i: number) => RAMP[Math.min(RAMP.length - 1, i + dim)];
  for (let y = top; y <= 19; y++) {
    const k = (y - top) / Math.max(1, 19 - top); // 0 at the top, 1 at the foot
    if (k > 0.7) {
      p.set(ox + 11, oy + y, c(0));
      p.set(ox + 12, oy + y, c(1));
      if (y >= 18) {
        p.set(ox + 10, oy + y, c(2));
        p.set(ox + 13, oy + y, c(3));
      }
    } else if (k > 0.35) {
      p.set(ox + 11, oy + y, c(1));
      if (y & 1) p.set(ox + 12, oy + y, c(3));
    } else if (y & 1) p.set(ox + 11 + ((y >> 1) & 1), oy + y, c(k > 0.15 ? 2 : 3));
  }
}
function halo(p: Pix, ox: number, oy: number) {
  p.ellipse(ox + 11.5, oy + 20, 5, 1.5, (x, y) => ((x + y) & 1 ? HOLY.rim : HOLY.lo));
}

// deaths: the body sits at the cell's lower middle (12, 18); everything rises from there
const deaths: Record<Drawn, ((p: Pix, ox: number, oy: number) => void)[]> = {
  crown: [
    (p, ox, oy) => {
      halo(p, ox, oy);
      p.rect(ox + 11, oy + 18, 2, 2, HOLY.white);
    },
    (p, ox, oy) => {
      halo(p, ox, oy);
      shaft(p, ox, oy, 10);
    },
    (p, ox, oy) => {
      halo(p, ox, oy);
      shaft(p, ox, oy, 3);
    },
    (p, ox, oy) => {
      shaft(p, ox, oy, 2, 1);
      p.set(ox + 8, oy + 9, HOLY.lo);
      p.set(ox + 15, oy + 12, HOLY.lo);
    },
    (p, ox, oy) => {
      // thinning out from the top down
      shaft(p, ox, oy, 7, 2);
      p.set(ox + 9, oy + 6, HOLY.rim);
    },
    (p, ox, oy) => shaft(p, ox, oy, 14, 3),
  ],
  horn: [
    (p, ox, oy) => burst(p, ox + 12, oy + 17, 3, 7, (u) => (u < 0.5 ? FIRE.hi : FIRE.mid)),
    (p, ox, oy) => embers(p, ox, oy, 0, 12, 7),
    (p, ox, oy) => embers(p, ox, oy, 4, 11, 6),
    (p, ox, oy) => embers(p, ox, oy, 8, 9, 4),
    (p, ox, oy) => embers(p, ox, oy, 11, 7, 2),
    (p, ox, oy) => embers(p, ox, oy, 14, 4, 1),
  ],
  // (at the units' grain, FINE: the ground at 40) thorns push up round the fallen, and the body goes up in seed
  wild: [
    (p, ox, oy) => groundThorns(p, ox, oy, 4),
    (p, ox, oy) => {
      groundThorns(p, ox, oy, 8);
      drift(p, ox + 23, oy + 31, 7, 7, 2, 61);
    },
    (p, ox, oy) => {
      groundThorns(p, ox, oy, 6);
      drift(p, ox + 23, oy + 25, 11, 9, 2, 67);
    },
    (p, ox, oy) => drift(p, ox + 23, oy + 19, 13, 9, 2, 71),
    (p, ox, oy) => drift(p, ox + 23, oy + 13, 13, 7, 1, 73),
    (p, ox, oy) => drift(p, ox + 23, oy + 7, 11, 4, 0, 79),
  ],
};

/** A ring of thorns pushing up out of the ground around the fallen, `h` fine texels tall, one thick, lit at the tip. */
function groundThorns(p: Pix, ox: number, oy: number, h: number) {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2;
    const x = ox + 24 + Math.round(Math.cos(a) * 10),
      y = oy + 40 + Math.round(Math.sin(a) * 4);
    const hh = h - (i % 3);
    for (let k = 0; k < hh; k++) p.set(x + (k > hh / 2 && i & 1 ? 1 : 0), y - k, k >= hh - 1 ? WILD.thornHi : WILD.thorn);
    p.set(x + 1, y, WILD.rim);
  }
}

/** Rising embers that cool to ash as they climb (`rise` px), `n` per column. */
function embers(p: Pix, ox: number, oy: number, rise: number, n: number, hot: number) {
  for (let i = 0; i < n; i++) {
    const x = ox + 12 + Math.round((hash(i + 200) - 0.5) * (8 + rise));
    const y = oy + 18 - rise - Math.round(hash(i + 210) * 6);
    const c = i < hot ? (i & 1 ? FIRE.hi : FIRE.mid) : i & 1 ? FIRE.ash2 : FIRE.ash;
    if (!p.has(x, y + 1)) p.set(x, y + 1, i < hot ? FIRE.rim : 0x1e1814);
    p.set(x, y, c);
    if (i < 3 && hot > 2) p.set(x + 1, y, FIRE.lo);
  }
}

/** A forearm from (11, 19) at `deg` (0 = level, −90 = straight up) ending in a flat hand; `lift` px higher at the peak. */
function salute(p: Pix, ox: number, oy: number, deg: number, lift: number) {
  const SKIN = 0xc8a07c,
    SKIN_DK = 0x8a6a50,
    SLEEVE = 0x5a5048,
    INK = 0x14110e;
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a),
    s = Math.sin(a);
  const x0 = ox + 10,
    y0 = oy + 21 - lift;
  const q = new Pix(C, C);
  // sleeve then hand, two pixels thick, so the whole limb gets one ink edge
  for (let k = 0; k <= 7; k++) {
    const x = x0 - ox + c * k,
      y = y0 - oy + s * k;
    const col = k < 5 ? SLEEVE : SKIN_DK;
    q.set(Math.round(x), Math.round(y), col);
    q.set(Math.round(x + 1), Math.round(y), col);
  }
  // the flat hand: a 3-wide palm and fingers carried on past the wrist, a thumb tucked under
  const hx = x0 - ox + c * 8,
    hy = y0 - oy + s * 8;
  for (let k = 0; k < 4; k++)
    for (let w = -1; w <= 1; w++) q.set(Math.round(hx + c * k - s * w), Math.round(hy + s * k + c * w), w === -1 ? SKIN_DK : SKIN);
  q.set(Math.round(hx + s * 2), Math.round(hy - c * 2), SKIN_DK);
  q.outline(INK);
  p.blit(q, ox, oy);
}

let atlasTex: THREE.Texture | null = null;
function atlas() {
  if (atlasTex) return atlasTex;
  const out = new Pix(C * COLS, C * ROWS);
  for (const f of PEOPLES) if (f !== 'wild') impacts[f].forEach((draw, i) => draw(out, i * C, IMPACT_ROW[f] * C));
  for (const f of ['crown', 'horn'] as Drawn[]) deaths[f].forEach((draw, i) => draw(out, i * C, DEATH_ROW[f] * C));
  // the salute: forearm and flat hand over the soldier's head, rising to the brow, then sagging
  [-80, -55, -28, -38, -58, -82].forEach((deg, i) => salute(out, i * C, SALUTE_ROW * C, deg, i === 2 ? 2 : i === 3 ? 1 : 0));
  for (const k of SPRAYS)
    sprays[k].forEach((draw, i) => {
      const cell = new Pix(C, C);
      draw(cell);
      out.blit(cell, i * C, SPRAY_ROW(k) * C);
    });
  // doubled to the units' grain, and the Elms' drawn there
  const fine = new Pix(out.w * FINE, out.h * FINE);
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) if (out.has(x, y)) fine.rect(x * FINE, y * FINE, FINE, FINE, out.col(x, y));
  impacts.wild.forEach((draw, i) => draw(fine, i * C * FINE, IMPACT_ROW.wild * C * FINE));
  deaths.wild.forEach((draw, i) => draw(fine, i * C * FINE, DEATH_ROW.wild * C * FINE));
  atlasTex = atlasTexture(fine.toCanvas());
  return atlasTex;
}

/** The blows, sprays, deaths and salutes: one instanced draw. */
export const factionSprites = (scene: THREE.Scene) => new AtlasSprites(scene, atlas(), { cw: C, ch: C, cols: COLS, rows: ROWS, n: 192 });

/**
 * A thrown stone (column 0, 8×8) and an iron shot (column 1, 6×6): solid, lit from the upper left,
 * ink-outlined, so a siege volley reads as weight in the air, not a hollow ring. Drawn in flight by Shots.ts.
 */
export function shotPix(): Pix {
  const p = new Pix(16, 8);
  // (rimmed in dark stone, not ink: at night a black-ringed grey disc read as a UI glyph over the melee)
  p.ellipse(3.5, 3.5, 3.5, 3.3, 0x3a342c);
  // (the stone a step paler: in mid-grey the night grade took it to a black disc, a hole in the picture)
  p.ellipse(3.5, 3.5, 2.6, 2.4, 0x8a8172);
  p.ellipse(3, 3, 1.8, 1.6, 0xa69d8c);
  p.set(2, 2, 0xcec5b2);
  p.set(3, 2, 0xbcb3a0);
  p.set(5, 4, 0x4a433a);
  p.set(4, 5, 0x4a433a);
  p.set(4, 3, 0x5a5248); // a crack
  p.ellipse(11.5, 3.5, 2.6, 2.6, 0x0c0c0e);
  p.ellipse(11.5, 3.5, 1.8, 1.8, 0x34363c);
  p.set(11, 3, 0x7a7e88);
  p.set(10, 2, 0x9aa0aa);
  return p;
}

/**
 * A caster's missile (and a ley tower's, a councillor's): a 7 px mote, white-hot at the heart and
 * cooling through its people's colour to a dark rim. It replaced a colourless drop whose flat white
 * fill, several in flight at once, stood over a melee as a cream column.
 */
const MOTE: Record<Faction, [number, number, number, number]> = {
  crown: [0xfffbe6, 0xfff0b8, 0xe0b850, 0x6a4c18],
  horn: [0xffeab0, 0xffb84a, 0xd85a1c, 0x5e1410],
  wild: [0xeeff96, 0xa4ec2c, 0x4ea818, 0x163a0c],
  well: [0xe8fffc, 0x8af0e6, 0x2aa8a4, 0x0c3c3e],
  rime: [0xf4f0ff, 0xc4caff, 0x7078d8, 0x26285e],
  coin: [0xfff4d0, 0xffd070, 0xc88020, 0x4e300e],
};
export const MOTE_ORDER = Object.keys(MOTE) as Faction[];
/** A mote per people, 8×8 each in MOTE_ORDER, drawn in flight by Shots.ts. */
export function motePix(): Pix {
  const p = new Pix(8 * MOTE_ORDER.length, 8);
  MOTE_ORDER.forEach((f, i) => {
    const [core, hi, mid, rim] = MOTE[f];
    const x = i * 8 + 3.5;
    p.ellipse(x, 3.5, 3.2, 3.2, rim);
    p.ellipse(x, 3.5, 2.4, 2.4, mid);
    p.ellipse(x - 0.4, 3.1, 1.5, 1.5, hi);
    p.set(i * 8 + 3, 3, core);
  });
  return p;
}
