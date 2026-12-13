/**
 * Every spell's moment, its people's own (docs/factions/ART-BIBLE.md, "Magic, one colour each"): a cast on the caster,
 * an impact where it lands and a ring on the ground as wide as it reaches, drawn as pixel art in that people's magic
 * light. The Empire's warm gold comes down as halos and a sun-cross; the Gnash's yellow-green Bitterium cracks up in
 * shards and arcs (and their blood rites in blood-fire); the Night Elms' pale lavender falls from above in small
 * points; the Council's sea-green ley runs in straight slots, beams and an octagon; the Rimeswarm's deep violet wells
 * up out of a hollow under pale ice; the Company of Zeroes has no magic, only bought gold glints and the seal.
 *
 * Two instanced draws for all of it (the sprites, the rings), fed by `Effects.spellCast`, which the rules call once a
 * cast has taken (Combat.cast). The spells' own lasting effects (Starfell's streaks, the Ward dome, the Whiteout) are
 * drawn where they always were; this is the instant that says who cast what, where.
 */
import * as THREE from 'three';
import type { XYZ } from '../core/vec';
import type { Faction, SpellKey } from '../core/defs';
import { SPELLS } from '../core/defs';
import { TILE } from '../world/GameMap';
import { Pix } from '../pixel/Pix';
// (on the units' grid, UPU, since they halved on 2026-12-09: areas keep their world radius, their strokes and the marks on
// a body go to the units' pixel)
import { UPU as PPU } from '../render/Renderer';
import { QuadBatch } from '../render/QuadBatch';
import { AtlasSprites, RAMP, atlasTexture, type Ramp } from './AtlasSprites';
import { MOON, MOON_HEART } from '../pixel/elms/kit';

// ---- the peoples' magic light (rim, lo, mid, hi, heart) --------------------------------------------------------

export const RAMPS = {
  holy: [0x5a4214, 0x8a6420, 0xc49a38, 0xf0d070, 0xfff6d8],
  bitter: [0x1e3a16, 0x2e5a22, 0x4e8a34, 0x7cc04a, 0xd8f8a0],
  blood: [0x3a0a08, 0x6e0e0c, 0xa82a14, 0xe0641e, 0xffc070],
  // the Night Elms' moonlight, their sprites' own: silver behind, lavender toward a white heart (silver to the heart, a
  // star was lost on snow; lavender all through, it was the Rimeswarm's violet)
  moon: [MOON[0], MOON[2], MOON[3], MOON_HEART, 0xf2eeff],
  ley: [0x1c4a3a, 0x2e7a5c, 0x52b088, 0x96e0bc, 0xe4fff0],
  maw: [0x2a1648, 0x4a2a8a, 0x7a4ad0, 0xb080ff, 0xe8d8ff],
  gold: [0x4e300e, 0x84652e, 0xc88a28, 0xffd070, 0xfff4d0],
  fire: [0x4a1208, 0xa82a14, 0xe0641e, 0xffb84a, 0xffeab0],
  frost: [0x2a3a58, 0x4a6488, 0x7a9cc4, 0xb4d0ea, 0xf0f8ff],
} satisfies Record<string, Ramp>;
export type RampKey = keyof typeof RAMPS;
export const RAMP_KEYS = Object.keys(RAMPS) as RampKey[];
const pal = (k: RampKey) => RAMP_KEYS.indexOf(k);

// literal colours: bark, ice, ink, wax
const BARK = [0x1e1810, 0x3a2e1e, 0x5a4830];
const ICE = [0x4a5468, 0x8a96a8, 0xb8c4d2, 0xdce4ec];
const WAX = [0x3e0c0a, 0x6e1812, 0x9a2a1c, 0xc4503a];

// ---- the atlas: cells 40×40, six frames a row ----------------------------------------------------------------

const C = 40,
  COLS = 6,
  FRAMES = 6;
/** Rows: the casts, then the impacts. */
const CASTS = ['halo', 'arc', 'moonfall', 'beam', 'welling', 'coin'] as const;
const HITS = ['sun', 'shards', 'burst', 'moon', 'roots', 'slot', 'maw', 'glint', 'seal'] as const;
type Cast = (typeof CASTS)[number];
export type Hit = (typeof HITS)[number];
const ROWS = CASTS.length + HITS.length;

const r = RAMP;
function hash(n: number) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}
/** A four-pointed flare, palette step `top` at the heart falling off by one a ring of `step` px. */
function star(p: Pix, cx: number, cy: number, len: number, top: number, diag = 0) {
  for (let i = 0; i <= len; i++) {
    const c = r(Math.max(0, top - Math.floor((i * 3) / (len + 1))));
    p.set(cx + i, cy, c);
    p.set(cx - i, cy, c);
    p.set(cx, cy + i, c);
    p.set(cx, cy - i, c);
  }
  for (let i = 1; i <= diag; i++) for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) p.set(cx + sx * i, cy + sy * i, r(Math.max(0, top - 1 - i)));
}
/** A ring of pixels: an ellipse's outline `rx`×`ry`, every `skip`th dropped, stepped by `c` for each point. */
function ring(p: Pix, cx: number, cy: number, rx: number, ry: number, c: (i: number) => number | null, n = Math.max(8, Math.round((rx + ry) * 3))) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const v = c(i);
    if (v !== null) p.set(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), v);
  }
}
/** A faceted crystal shard from (x, y) out along angle `a`, `len` long: a lit facet and a dark one. */
function shard(p: Pix, x: number, y: number, a: number, len: number, top = 4) {
  const dx = Math.cos(a),
    dy = Math.sin(a);
  for (let k = 0; k <= len; k++) {
    const w = k < len * 0.6 ? 1 : 0;
    const px = x + dx * k,
      py = y + dy * k;
    p.set(Math.round(px), Math.round(py), r(Math.max(1, top - (k > len - 2 ? 2 : 0))));
    if (w) p.set(Math.round(px - dy), Math.round(py + dx), r(Math.max(0, top - 2)));
  }
}
/** A jagged arc of light from (x0, y0) to (x1, y1). */
function zig(p: Pix, x0: number, y0: number, x1: number, y1: number, seed: number, c: number) {
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 3));
  let px = x0,
    py = y0;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const nx = x0 + (x1 - x0) * t + (i < n ? (hash(seed + i) - 0.5) * 5 : 0),
      ny = y0 + (y1 - y0) * t + (i < n ? (hash(seed + i * 7) - 0.5) * 5 : 0);
    p.line(px, py, nx, ny, c);
    px = nx;
    py = ny;
  }
}

// The caster stands with its middle at the cell's middle (20, 20): its feet at about 31, its head at about 9.
const casts: Record<Cast, (p: Pix, f: number) => void> = {
  // the Empire: a halo comes down over the head, light falls in streaks beside the caster, a halo at the feet
  halo: (p, f) => {
    if (f === 0) star(p, 20, 6, 3, 4, 1);
    if (f >= 1 && f <= 4) ring(p, 20, 6, 5, 1.6, (i) => r(f >= 4 ? 1 : i % 5 === 0 ? 4 : 3), 24);
    if (f === 1) star(p, 20, 6, 5, 4, 2);
    for (const [x, d] of [[11, 0], [29, 1], [15, 2], [25, 1]]) {
      const top = 1 + (f - 1) * 6 - d * 2,
        len = 6;
      if (f < 1 || f > 4) continue;
      for (let y = Math.max(0, top); y < top + len && y < 33; y++) p.set(x, y, r(y === top + len - 1 ? 4 : f > 3 ? 1 : 2));
    }
    if (f >= 2 && f <= 4) ring(p, 20, 32, 9, 2.2, (i) => (f === 4 && i & 1 ? null : r(f === 2 ? 3 : 2)), 30);
    if (f === 5) for (const [x, y] of [[12, 26], [27, 22], [20, 4]]) p.set(x, y, r(2));
  },
  // the Gnash: Bitterium shards crack up round the feet, an arc crawls from the hands
  arc: (p, f) => {
    const n = [0, 3, 5, 5, 4, 2][f];
    for (let i = 0; i < n; i++) {
      const x = 20 + Math.round(Math.cos((i / 5) * Math.PI * 2 + 0.6) * 9),
        y = 31 + Math.round(Math.sin((i / 5) * Math.PI * 2 + 0.6) * 2.5);
      const h = [0, 3, 6, 7, 5, 2][f];
      shard(p, x, y, -Math.PI / 2 + (i - 2) * 0.18, h, f >= 4 ? 2 : 4);
    }
    if (f === 0) star(p, 20, 18, 3, 4);
    if (f >= 1 && f <= 3) {
      zig(p, 20, 18, 8 + f, 6 - f, 11 + f, r(f === 3 ? 2 : 4));
      zig(p, 20, 18, 32 - f, 9, 23 + f, r(3));
    }
    if (f === 4) for (const [x, y] of [[9, 14], [31, 12], [20, 5]]) p.set(x, y, r(3));
  },
  // the Night Elms: a sliver of moon over the head, its light falling onto the caster as small points
  moonfall: (p, f) => {
    if (f <= 3) {
      // a crescent: a disc with a disc bitten out of it
      for (let y = -3; y <= 3; y++)
        for (let x = -3; x <= 3; x++) if (x * x + y * y <= 9 && (x + 1.6) * (x + 1.6) + (y - 0.6) * (y - 0.6) > 6) p.set(20 + x, 4 + y, r(f === 3 ? 2 : x > 1 ? 4 : 3));
    }
    for (let i = 0; i < 5; i++) {
      const x = 10 + i * 5 + (i & 1),
        y0 = -4 + f * 6 - (i % 3) * 3;
      if (f < 1 || f > 4 || y0 > 30) continue;
      for (let k = 0; k < 3; k++) if (y0 + k >= 0) p.set(x, y0 + k, r(k === 2 ? 4 : 2));
    }
    if (f >= 3) ring(p, 20, 26, f === 5 ? 11 : 9, 3, (i) => (i % 2 ? null : r(f === 5 ? 2 : 4)), 16);
    if (f === 4) for (const [x, y] of [[13, 15], [27, 17]]) star(p, x, y, 1, 4);
  },
  // the Council: a slot of ley opens across the chest and straight beams stand up beside the caster
  beam: (p, f) => {
    if (f <= 3) for (let x = 16; x <= 24; x++) p.set(x, 18, r(f === 0 ? 4 : x === 20 ? 4 : 3));
    if (f >= 1 && f <= 4)
      for (const x of [10, 30]) {
        const top = f === 1 ? 20 : f === 2 ? 6 : 2;
        for (let y = top; y <= 32; y++) if (f < 4 || y % 3) p.set(x, y, r(y === top ? 4 : f >= 3 ? 2 : 3));
      }
    if (f >= 2 && f <= 4) {
      // the square at the feet, straight-sided (a diamond on the ground in this view)
      const w = 10;
      for (let i = -w; i <= w; i++) {
        const c = r(f === 4 ? 1 : 3);
        p.set(20 + i, 32 + Math.round((w - Math.abs(i)) * 0.3), c);
        p.set(20 + i, 32 - Math.round((w - Math.abs(i)) * 0.3), c);
      }
    }
    if (f === 2) for (let y = 0; y <= 8; y++) p.set(20, y, r(y < 2 ? 4 : 3));
    if (f === 5) for (const [x, y] of [[10, 12], [30, 20], [20, 31]]) p.set(x, y, r(2));
  },
  // the Rimeswarm: a hollow opens under the caster, the Mouth's violet deep in it, pale ice motes rising out
  welling: (p, f) => {
    const rx = [4, 7, 10, 10, 9, 6][f],
      ry = rx * 0.28;
    p.ellipse(20, 32, rx, ry, (x, y, nx, ny) => (nx * nx + ny * ny > 0.55 ? r(f >= 4 ? 1 : 3) : r(0)));
    if (f >= 1 && f <= 3) for (let i = 0; i < 4; i++) shard(p, 20 + Math.round((i - 1.5) * rx * 0.5), 32, -Math.PI / 2 + (i - 1.5) * 0.25, 2 + f * 2 - (i & 1) * 2, 3);
    for (let i = 0; i < 6; i++) {
      const y = 30 - f * 5 - (i % 3) * 3,
        x = 12 + i * 3 + ((i * 5) % 3);
      if (f < 1 || y < 1) continue;
      p.set(x, y, ICE[i % 2 ? 2 : 3]);
      if (i & 1) p.set(x, y + 1, ICE[1]);
    }
  },
  // the Zeroes: a coin flipped over the head, spinning, and a glint as it comes down
  coin: (p, f) => {
    const y = [9, 5, 3, 4, 7, 7][f];
    const w = [3, 2, 0, 2, 3, 0][f];
    if (f <= 4) {
      p.ellipse(20, y, w + 0.6, 3, (x, yy, nx) => (nx < -0.3 ? r(4) : nx > 0.4 ? r(1) : r(3)));
      if (w === 0) for (let k = -3; k <= 3; k++) p.set(20, y + k, r(k < 0 ? 4 : 2));
      if (w >= 2) p.set(20, y, r(1));
    }
    if (f === 0 || f === 4) star(p, f === 0 ? 23 : 17, y - 3, 2, 4);
    if (f === 5) {
      star(p, 20, 7, 3, 4, 1);
      for (const [x, yy] of [[13, 12], [27, 10]]) p.set(x, yy, r(3));
    }
  },
};

// Impacts sit with their middle at a body's middle, (20, 20); the ground under it is at about 31.
const hits: Record<Hit, (p: Pix, f: number) => void> = {
  // the Empire: a sun-cross comes down and a halo spreads from it
  sun: (p, f) => {
    if (f === 0) {
      p.rect(19, 19, 3, 3, r(4));
      star(p, 20, 20, 4, 4);
    }
    if (f >= 1 && f <= 3) star(p, 20, 20, [9, 11, 7][f - 1], [4, 3, 2][f - 1], [3, 2, 1][f - 1]);
    if (f >= 1) ring(p, 20, 20, [6, 6, 10, 13, 15, 16][f], [6, 6, 10, 13, 15, 16][f], (i) => (f >= 4 && i % 3 ? null : r(f >= 3 ? 1 : 3)), f >= 4 ? 30 : undefined);
    if (f === 1) p.rect(19, 19, 3, 3, r(4));
    if (f >= 4) for (const [x, y] of [[14, 12], [27, 15], [20, 7 - (f - 4) * 2]]) p.set(x, y, r(f === 5 ? 1 : 3));
  },
  // the Gnash: a crack of green light and Bitterium shards thrown out of it
  shards: (p, f) => {
    if (f === 0) {
      star(p, 20, 20, 3, 4, 2);
      p.rect(19, 19, 3, 3, r(4));
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3 + hash(i) * 0.4;
      const out = [0, 1, 3, 7, 11, 13][f];
      const len = [0, 6, 8, 5, 3, 2][f];
      if (!len) continue;
      shard(p, 20 + Math.cos(a) * out, 20 + Math.sin(a) * out * 0.8 + (f >= 4 ? f * 2 : 0), a, len, f >= 4 ? 2 : 4);
    }
    if (f >= 1 && f <= 2) zig(p, 12, 26, 28, 14, 40 + f, r(4));
  },
  // blood-fire (the Gnash's blood rites; fire): a ragged burst, drops flung wide
  burst: (p, f) => {
    const R = [3, 6, 7, 5, 0, 0][f];
    if (R)
      for (let y = -R - 2; y <= R + 2; y++)
        for (let x = -R - 2; x <= R + 2; x++) {
          const a = Math.atan2(y, x);
          const k = Math.floor((((a / (Math.PI * 2)) * 8 + 8) % 8));
          const len = R * (0.65 + 0.5 * hash(k + f * 3));
          const d = Math.hypot(x, y);
          if (d <= len) p.set(20 + x, 20 + y, r(d < len * 0.35 ? (f >= 3 ? 2 : 4) : d < len * 0.7 ? (f >= 3 ? 1 : 3) : f >= 3 ? 0 : 2));
        }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.2;
      const d = [0, 7, 10, 12, 13, 13][f];
      if (!d) continue;
      const x = 20 + Math.round(Math.cos(a) * d),
        y = 20 + Math.round(Math.sin(a) * d * 0.8) + (f >= 3 ? (f - 2) * 3 : 0);
      p.set(x, y, WAX[f >= 4 ? 0 : 1]);
      if (f <= 3) p.set(x + 1, y, WAX[0]);
    }
  },
  // the Night Elms: a line of moonlight falls on the spot and bursts into small points
  moon: (p, f) => {
    if (f <= 1) for (let y = f ? 8 : 0; y <= 20; y++) p.set(20 + Math.round((20 - y) * 0.25), y, r(y > 17 ? 4 : f ? 2 : 3));
    if (f >= 1) {
      const d = [0, 3, 7, 10, 12, 13][f];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        const x = 20 + Math.round(Math.cos(a) * d),
          y = 20 + Math.round(Math.sin(a) * d * 0.85);
        if (f >= 4 && i % 2) continue;
        if (f <= 2 && i % 2 === 0) star(p, x, y, 1, 4);
        else p.set(x, y, r(f >= 4 ? 2 : 4));
      }
    }
    if (f === 1) star(p, 20, 20, 2, 4, 1);
    if (f === 2 || f === 3) ring(p, 20, 30, 7 + f * 2, 2, (i) => (i % 2 ? null : r(3)), 20);
  },
  // the Night Elms' green arts: thorned roots break the ground and curl up round the spot, moonlit at the tips
  roots: (p, f) => {
    const h = [0, 4, 9, 12, 11, 6][f];
    if (f <= 1) ring(p, 20, 31, 6, 1.5, () => BARK[0], 16);
    for (let i = 0; i < 5; i++) {
      const bx = 20 + Math.round((i - 2) * 4.5),
        lean = (i - 2) * 0.12 + (i & 1 ? 0.25 : -0.25);
      let tip: [number, number] | null = null;
      for (let k = 0; k < h - (i % 2) * 2; k++) {
        const a = -Math.PI / 2 + lean + k * 0.06 * (i & 1 ? 1 : -1);
        const x = Math.round(bx + Math.cos(a) * k),
          y = Math.round(31 + Math.sin(a) * k);
        p.set(x, y, BARK[k < 3 ? 1 : 2]);
        if (k < h - 3) p.set(x + 1, y, BARK[0]);
        if (k > 3 && k % 3 === 1) p.set(x + (i & 1 ? 2 : -1), y, BARK[1]); // a thorn
        tip = [x, y];
      }
      if (tip && f >= 2 && f <= 4) p.set(tip[0], tip[1] - 1, r(f === 4 ? 2 : 4));
    }
    if (f === 2) for (const [x, y] of [[11, 18], [29, 16], [20, 14]]) p.set(x, y, r(3));
  },
  // the Council: a slot of ley, then a square of it spreading from the spot, straight-sided
  slot: (p, f) => {
    if (f <= 1) for (let x = 13; x <= 27; x++) p.set(x, 20, r(f === 0 ? 4 : Math.abs(x - 20) < 3 ? 4 : 3));
    const d = [0, 4, 8, 11, 13, 14][f];
    if (d) {
      for (let i = -d; i <= d; i++) {
        const k = d - Math.abs(i);
        if (f >= 4 && Math.abs(i) % 4 > 1) continue;
        const c = r(f >= 3 ? 2 : 4);
        p.set(20 + i, 20 + k, c);
        p.set(20 + i, 20 - k, c);
      }
      if (f >= 2 && f <= 3) for (let i = -d + 4; i <= d - 4; i++) {
        const k = d - 4 - Math.abs(i);
        p.set(20 + i, 20 + k, r(2));
        p.set(20 + i, 20 - k, r(2));
      }
    }
    if (f >= 1 && f <= 3) for (let y = 0; y < 20; y++) if (f < 3 || y % 2) p.set(20, y, r(y > 16 ? 4 : 3));
  },
  // the Rimeswarm: a hollow cracks open under the spot and pale ice spikes stab up out of the violet
  maw: (p, f) => {
    const rx = [3, 6, 8, 8, 7, 4][f];
    p.ellipse(20, 30, rx, rx * 0.3, (x, y, nx, ny) => (nx * nx + ny * ny > 0.5 ? r(f >= 4 ? 1 : 3) : r(0)));
    const h = [0, 6, 13, 14, 9, 3][f];
    for (let i = 0; i < 5; i++) {
      const bx = 20 + Math.round((i - 2) * 3.2),
        hh = h - Math.abs(i - 2) * 3;
      if (hh <= 0) continue;
      const lean = (i - 2) * 0.6;
      for (let k = 0; k < hh; k++) {
        const x = Math.round(bx + (lean * k) / hh),
          y = 30 - k;
        const w = k < hh * 0.45 ? 1 : 0;
        p.set(x, y, k === hh - 1 ? ICE[3] : f >= 4 ? ICE[1] : ICE[2]);
        if (w) p.set(x + 1, y, ICE[0]);
        if (k < 3 && f <= 3) p.set(x - 1, y, r(3));
      }
    }
    if (f === 2) star(p, 20, 22, 2, 4);
    if (f >= 4) for (const [x, y] of [[12, 22], [28, 20], [17, 15]]) p.set(x, y + (f - 4) * 3, ICE[2]);
  },
  // the Zeroes: a gold glint, and coins thrown up that tumble back down
  glint: (p, f) => {
    if (f <= 2) star(p, 20, 20, [4, 7, 4][f], [4, 4, 3][f], [1, 2, 0][f]);
    for (let i = 0; i < 5; i++) {
      const vx = (i - 2) * 2.2,
        vy = -7 - (i & 1) * 2;
      const t = f * 0.45;
      if (f === 0) continue;
      const x = Math.round(20 + vx * t),
        y = Math.round(20 + vy * t + 4.5 * t * t);
      const edge = (i + f) % 2;
      p.set(x, y, r(edge ? 3 : 4));
      if (!edge) {
        p.set(x + 1, y, r(3));
        p.set(x, y + 1, r(2));
        p.set(x + 1, y + 1, r(1));
      } else p.set(x, y + 1, r(1));
    }
    if (f === 4) star(p, 26, 14, 2, 4);
    if (f === 5) star(p, 15, 18, 1, 3);
  },
  // the Writ: a seal of red wax stamped on the thing seized, the coin pressed into it
  seal: (p, f) => {
    const R = [7, 5, 5, 5, 5, 4][f];
    if (f === 0) star(p, 20, 20, 8, 4, 2);
    p.ellipse(20, 20, R, R, (x, y, nx, ny) => (nx * nx + ny * ny > 0.7 ? WAX[0] : nx + ny < -0.5 ? WAX[3] : WAX[2]));
    if (f >= 1) {
      ring(p, 20, 20, 2.5, 2.5, () => r(3), 12);
      p.set(20, 20, r(4));
    }
    if (f >= 2) for (const [x, y] of [[24, 25], [16, 25]]) for (let k = 0; k < f - 1; k++) p.set(x, y + k, WAX[1]);
    if (f === 5) for (const [x, y] of [[18, 16], [23, 22]]) p.set(x, y, WAX[0]);
  },
};

let atlasTex: THREE.Texture | null = null;
function atlas() {
  if (atlasTex) return atlasTex;
  const out = new Pix(C * COLS, C * ROWS);
  const draw = (fn: (p: Pix, f: number) => void, row: number) => {
    for (let f = 0; f < FRAMES; f++) {
      const cell = new Pix(C, C);
      fn(cell, f);
      out.blit(cell, f * C, row * C);
    }
  };
  CASTS.forEach((k, i) => draw(casts[k], i));
  HITS.forEach((k, i) => draw(hits[k], CASTS.length + i));
  atlasTex = atlasTexture(out.toCanvas());
  return atlasTex;
}

// ---- the spells ------------------------------------------------------------------------------------------------

/** Ring shapes, one per people: Empire sun-ticks, Gnash zigzag, Elms dots, Council octagon, Rime crust, Zeroes ledger. */
export const RING = { crown: 0, horn: 1, wild: 2, well: 3, rime: 4, coin: 5 } as const;
/**
 * A mend's ring: one dim pixel line, no rays, no flash, no rim. A heal is cast over and over in a fight, and the sun
 * ring on each read at 4× as a gold reticle over the wounded.
 */
const FAINT = 6;
type RingStyle = (typeof RING)[keyof typeof RING] | typeof FAINT;

interface Look {
  cast: Cast;
  hit: Hit | null;
  ramp: RampKey;
  ring: RingStyle;
  /** Lands on the caster (the mark is wherever it was put). */
  self?: boolean;
  /** Ring radius in tiles when the spell has none of its own (a single target). */
  r?: number;
  /** The ring closes in rather than spreading (Undertow's pull). */
  pull?: boolean;
  /** The impact is the projectile's, later (a fireball): only the cast now. */
  later?: boolean;
  /** Seconds the ring lasts, when not the default. */
  life?: number;
}
const CROWN = { cast: 'halo', ramp: 'holy', ring: RING.crown } as const;
const HORN = { cast: 'arc', ramp: 'bitter', ring: RING.horn } as const;
const RITE = { cast: 'arc', ramp: 'blood', ring: RING.horn } as const;
const ELMS = { cast: 'moonfall', ramp: 'moon', ring: RING.wild } as const;
const WELL = { cast: 'beam', ramp: 'ley', ring: RING.well } as const;
const RIME = { cast: 'welling', ramp: 'maw', ring: RING.rime } as const;
const COIN = { cast: 'coin', ramp: 'gold', ring: RING.coin } as const;
export const SPELL_LOOK: Record<SpellKey, Look> = {
  convert: { ...CROWN, hit: 'sun', r: 0.8 },
  // the mended carry their own mark (Effects.healSwirl); the reach is one faint pass
  heal: { ...CROWN, hit: null, ring: FAINT, r: 2, life: 0.7 },
  polymorph: { ...CROWN, hit: 'sun', r: 0.8 },
  breach: { ...CROWN, hit: 'sun' },
  kesksloan: { ...HORN, hit: 'shards' },
  bloodrage: { ...RITE, hit: 'burst', r: 0.8 },
  plague: { ...HORN, hit: 'shards' },
  runes: { ...HORN, hit: 'shards' },
  blooddrum: { ...RITE, hit: 'burst', self: true },
  entangle: { ...ELMS, hit: 'roots' },
  thicket: { ...ELMS, hit: 'roots' },
  wildgrowth: { ...ELMS, hit: 'moon' },
  starfell: { ...ELMS, hit: 'moon', self: true },
  detonate: { ...ELMS, hit: 'moon', self: true },
  eattree: { ...ELMS, hit: 'roots' },
  awaken: { ...ELMS, hit: 'roots' },
  ward: { ...WELL, hit: 'slot' },
  siphon: { ...WELL, hit: 'slot', pull: true },
  undertow: { ...WELL, hit: 'slot', pull: true },
  sluice: { ...WELL, hit: 'slot', r: 1 },
  callstorm: { ...WELL, hit: 'slot', self: true, r: 3 },
  stealwarmth: { ...RIME, hit: 'maw', r: 0.8 },
  whiteout: { ...RIME, hit: 'maw' },
  opensky: { ...RIME, hit: 'maw' },
  longwinter: { ...RIME, hit: 'maw', self: true },
  spawnlarvae: { ...RIME, hit: 'maw' },
  tumour: { ...RIME, hit: 'maw', r: 1 },
  consume: { ...RIME, hit: 'maw', r: 0.6 },
  appraise: { ...COIN, hit: 'glint', r: 0.8 },
  paywounded: { ...COIN, hit: 'glint' },
  writ: { ...COIN, hit: 'seal', r: 1.5 },
  doublepay: { ...COIN, hit: 'glint', self: true },
  charge: { ...COIN, hit: 'glint', r: 0.8 },
  watch: { ...COIN, hit: 'glint', self: true, r: 2 },
  last: { ...COIN, hit: 'glint', self: true },
  fireball: { cast: 'arc', ramp: 'fire', ring: RING.horn, hit: null, later: true },
  blizzard: { cast: 'welling', ramp: 'frost', ring: RING.rime, hit: 'maw' },
};

// ---- rings on the ground --------------------------------------------------------------------------------------

const RING_VERT = /* glsl */ `
attribute vec4 aPos; // x, y, z of the middle; radius (world units)
attribute vec4 aRing; // age 0..1, style, palette, seed
varying vec2 vP;
varying vec4 vRing;
varying float vR;
void main() {
  // laid flat on the ground, a little past the ring for its ticks and lobes
  float s = abs(aPos.w) * (aPos.w < 0.0 ? 1.6 : 1.0) + ${(8 / PPU).toFixed(2)};
  vec3 wp = aPos.xyz + vec3(position.x * 2.0 * s, 0.0, -position.y * 2.0 * s);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  vP = position.xy * 2.0 * s * ${PPU.toFixed(1)};
  vR = aPos.w * ${PPU.toFixed(1)};
  vRing = aRing;
}`;
const RING_FRAG = /* glsl */ `
uniform vec3 uRamp[${RAMP_KEYS.length * 5}];
varying vec2 vP;
varying vec4 vRing;
varying float vR;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  // drawn at the units' own grain, half a texel of the 2× art, with a band half as wide: at 2× a ring was a band three
  // texels and a rim, 12 px thick at the opening zoom, breaking up in 6 px clumps over the men (director r33)
  vec2 p = (floor(vP * 2.0) + 0.5) / 2.0;
  float t = vRing.x;
  int style = int(vRing.y + 0.5);
  float seed = vRing.w;
  // it spreads out over its first quarter (or closes in, pulling, when the radius is negative)
  float grow = 1.0 - pow(1.0 - min(1.0, t / 0.25), 3.0);
  float R = vR >= 0.0 ? vR * (0.45 + 0.55 * grow) : -vR * (1.6 - 0.75 * grow);
  float a = atan(p.y, p.x);
  float d = length(p);
  float ring = 0.0; // 0 none, else the palette step
  float n = max(6.0, floor(6.2832 * R / 6.0));
  if (style == 3) d = max(max(abs(p.x), abs(p.y)), (abs(p.x) + abs(p.y)) * 0.7071); // the Council's octagon
  float tooth = fract(a / 6.2832 * floor(R / 2.5));
  if (style == 1) d -= (abs(tooth - 0.5) * 2.0 - 0.5) * 3.0; // the Gnash's teeth
  if (style == 4) {
    // the Rimeswarm's crust: lobed, broken in places
    float k = a / 6.2832 * 7.0 + seed * 13.0;
    float lobe = mix(h21(vec2(floor(k), seed)), h21(vec2(floor(k) + 1.0, seed)), smoothstep(0.0, 1.0, fract(k)));
    d -= (lobe - 0.5) * 6.0;
  }
  float dr = d - R;
  if (dr >= -0.75 && dr < 0.75) ring = dr < -0.25 ? 3.0 : dr < 0.25 ? 2.0 : 1.0;
  // the Gnash's teeth two pixels thick, each tooth apart from the next (a solid three-pixel zigzag in blood with its rim
  // read at 1x as a range circle laid over the melee, louder than the fighters in it)
  if (style == 1 && (dr < -0.5 || dr >= 0.5 || abs(tooth - 0.5) < 0.14)) ring = 0.0;
  if (style == 1 && ring > 0.0) ring = dr < 0.0 ? 3.0 : 2.0;
  float seg = fract(a / 6.2832 * n);
  if (style == 2 && ring > 0.0 && seg > 0.3) ring = 0.0; // the Elms' points
  if (style == 2 && ring > 0.0) ring = 3.0 + step(dr, -0.25);
  if (style == 5 && ring > 0.0 && seg > 0.6) ring = 0.0; // the Zeroes' ledger dashes
  if (style == 4 && ring > 0.0 && h21(vec2(floor(a / 6.2832 * 18.0), seed + 3.0)) < 0.18) ring = 0.0;
  // the Empire's sun: rays out from the ring at the four quarters and shorter ones between
  if (style == 0) {
    float q = abs(fract(a / 1.5708 + 0.5) - 0.5) * 1.5708 * d;
    float e = abs(fract(a / 1.5708) - 0.5) * 1.5708 * d;
    if (q < 0.375 && dr >= 0.75 && dr < 6.0) ring = dr < 4.0 ? 2.0 : 1.0;
    if (e < 0.375 && dr >= 0.75 && dr < 3.5) ring = 1.0;
    if (ring == 0.0 && abs(d - R * 0.72) < 0.25 && seg < 0.5) ring = 1.0;
  }
  // the Council: a second octagon inside, dashed
  if (style == 3 && ring == 0.0 && abs(d - R * 0.7) < 0.25 && fract(a / 6.2832 * n * 0.5) < 0.5) ring = 1.0;
  // a mend's: the band's middle pixel, one step off the dark end, broken every other stretch
  if (style == 6) ring = dr >= -0.25 && dr < 0.25 && seg < 0.7 ? 1.0 : 0.0;
  // a dark rim outside the band, so the ring reads on bright grass as well as dark
  bool rim = ring == 0.0 && dr >= 0.75 && dr < 1.25 && style != 0 && style != 2 && style != 5 && style != 6 && (style != 1 || t < 0.25);
  if (ring == 0.0 && !rim) discard;
  // the first instant it is bright through; it dims a step later on, then breaks up in pixel clumps
  if (t < 0.12 && style != 6) ring = min(4.0, ring + 1.0);
  if (t > 0.55) ring = max(1.0, ring - 1.0);
  float brk = style == 1 ? 0.35 : 0.5;
  if (t > brk && h21(floor(p) + seed) < (t - brk) / (1.0 - brk)) discard;
  if (rim) ring = 0.0;
  vec3 c = uRamp[int(vRing.z + 0.5) * 5 + int(ring)];
  gl_FragColor = vec4(c, ring >= 2.0 ? 12.0 / 255.0 : 1.0);
}`;

const RINGS = 48;

class Rings {
  private batch: QuadBatch;
  private x = new Float32Array(RINGS);
  private y = new Float32Array(RINGS);
  private z = new Float32Array(RINGS);
  private r = new Float32Array(RINGS);
  private t = new Float32Array(RINGS);
  private life = new Float32Array(RINGS);
  private style = new Uint8Array(RINGS);
  private pal = new Uint8Array(RINGS);
  private seed = new Float32Array(RINGS);
  private next = 0;
  private live = 0;
  constructor(scene: THREE.Scene, ramps: Float32Array) {
    const mat = new THREE.ShaderMaterial({ vertexShader: RING_VERT, fragmentShader: RING_FRAG, uniforms: { uRamp: { value: ramps } }, transparent: true, depthTest: true, depthWrite: false });
    mat.blending = THREE.CustomBlending;
    mat.blendSrc = THREE.OneFactor;
    mat.blendDst = THREE.ZeroFactor;
    mat.blendSrcAlpha = THREE.OneFactor;
    mat.blendDstAlpha = THREE.ZeroFactor;
    this.batch = new QuadBatch(scene, mat, [
      ['aPos', 4],
      ['aRing', 4],
    ]);
    // on the ground: over its marks and the fallen, under every living body (any body that overlaps a ring on the
    // screen stands south of that stretch of it, so it is always in front)
    this.batch.mesh.renderOrder = 0.7;
  }

  /** A ring `radius` world units across at (x, z) (negative: it closes in), in a people's style and palette. */
  add(x: number, y: number, z: number, radius: number, style: number, palette: number, life: number) {
    // one ring on a stretch of ground at a time: a young ring of the same look and about the same size on the spot
    // already says it (heals and shocks in a crowd stacked into gold confetti)
    if (this.live)
      for (let k = 0; k < RINGS; k++) {
        if (this.t[k] >= this.life[k] * 0.6 || this.style[k] !== style || this.pal[k] !== palette) continue;
        const near = Math.max(1, Math.abs(radius) * 0.6);
        if (Math.abs(this.x[k] - x) < near && Math.abs(this.z[k] - z) < near && Math.abs(Math.abs(this.r[k]) - Math.abs(radius)) < Math.abs(radius) * 0.4) return;
      }
    const i = this.next;
    this.next = (i + 1) % RINGS;
    if (this.life[i] <= this.t[i]) this.live++;
    this.x[i] = Math.round(x * PPU) / PPU;
    this.y[i] = y;
    this.z[i] = Math.round(z * PPU) / PPU;
    this.r[i] = radius;
    this.t[i] = 0;
    this.life[i] = life;
    this.style[i] = style;
    this.pal[i] = palette;
    this.seed[i] = Math.random();
  }

  update(dt: number) {
    if (!this.live) return;
    for (let i = 0; i < RINGS; i++) {
      if (this.t[i] >= this.life[i]) continue;
      this.t[i] += dt;
      if (this.t[i] >= this.life[i]) this.live--;
    }
  }

  draw() {
    const b = this.batch;
    b.begin();
    if (this.live)
      for (let i = 0; i < RINGS; i++) {
        if (this.t[i] >= this.life[i]) continue;
        const o = b.next() * 8;
        b.d[o] = this.x[i];
        b.d[o + 1] = this.y[i];
        b.d[o + 2] = this.z[i];
        b.d[o + 3] = this.r[i];
        b.d[o + 4] = this.t[i] / this.life[i];
        b.d[o + 5] = this.style[i];
        b.d[o + 6] = this.pal[i];
        b.d[o + 7] = this.seed[i];
      }
    b.finish();
  }
}

/** The shock rings of blasts and bursts (Effects.shock), by colour: the people whose light it is. */
const SHOCK_RAMP: Record<Faction, RampKey> = { crown: 'holy', horn: 'fire', wild: 'moon', well: 'ley', rime: 'maw', coin: 'gold' };

export class SpellFx {
  private sprites: AtlasSprites;
  private rings: Rings;
  constructor(scene: THREE.Scene) {
    const ramps = RAMP_KEYS.map((k) => RAMPS[k]);
    this.sprites = new AtlasSprites(scene, atlas(), { cw: C, ch: C, cols: COLS, rows: ROWS, n: 64, ramps });
    const flat = new Float32Array(ramps.length * 15);
    ramps.forEach((rr, i) => rr.forEach((c, k) => flat.set([((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255], (i * 5 + k) * 3)));
    this.rings = new Rings(scene, flat);
  }

  /** A spell has taken: its cast on the caster (`from`, its middle), its impact and ring at `to` (or on the caster). */
  cast(spell: SpellKey, from: XYZ, to: XYZ, ground: (x: number, z: number) => number) {
    const L = SPELL_LOOK[spell];
    const p = pal(L.ramp);
    this.sprites.spawn(CASTS.indexOf(L.cast), FRAMES, from.x, from.y, from.z + 0.06, 0.6, 0, true, p);
    if (L.later) return;
    const at = L.self ? from : to;
    if (L.hit) this.sprites.spawn(CASTS.length + HITS.indexOf(L.hit), FRAMES, at.x, at.y, at.z + 0.07, 0.55, 0, true, p);
    const R = (SPELLS[spell].radius ?? L.r ?? 1) * TILE;
    this.rings.add(at.x, ground(at.x, at.z) + 0.05, at.z, L.pull ? -R : R, L.ring, p, L.life ?? (R > 6 ? 1.6 : 1.1));
  }

  /** One impact of the atlas (`hit`) in a ramp, its middle at `at`. */
  impact(hit: Hit, ramp: RampKey, x: number, y: number, z: number) {
    this.sprites.spawn(CASTS.length + HITS.indexOf(hit), FRAMES, x, y, z, 0.55, 0, true, pal(ramp));
  }

  /** A ring on the ground in a people's style and a ramp, `radius` world units across, for `life` seconds. */
  ring(x: number, y: number, z: number, radius: number, f: Faction, ramp: RampKey, life: number) {
    this.rings.add(x, y, z, radius, RING[f], pal(ramp), life);
  }

  /** A shock ring in a people's light (or fire), `size` world units across at its widest. */
  shock(pos: XYZ, f: Faction | null, size: number, ground: (x: number, z: number) => number) {
    this.rings.add(pos.x, ground(pos.x, pos.z) + 0.05, pos.z, size / 2, f ? RING[f] : RING.horn, pal(f ? SHOCK_RAMP[f] : 'fire'), 0.6);
  }

  update(dt: number) {
    this.sprites.update(dt);
    this.rings.update(dt);
  }

  draw() {
    this.sprites.draw();
    this.rings.draw();
  }
}
