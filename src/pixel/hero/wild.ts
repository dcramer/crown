/**
 * The Night Elms' buildings on the hero layout (ART-BIBLE §3): the seat and the ancients are painted in elms/trees.ts,
 * the lesser buildings in elms/groves.ts; here are the hero wrappers, the thicket the Wild Growth spell raises, and the
 * growing stages (a seed mound, then the tree half grown).
 *
 * Draw functions work in canvas pixels; `F` is the y of the footprint's top row and the canvas is `size*16` wide,
 * `size*16 + top` tall. These skip weather.ts (they are drawn grim already).
 */
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2, vnoise } from '../Pix';
import { CANE, LEAF, THORN } from './hedge';
import { TREES, type AncientKind } from '../elms/trees';
import { altar, bowyer as glade, den, haunter, moonwell, vein, wellspring } from '../elms/groves';

const INK = 0x171717;
/** Leaf for the seedling and the shoots. */
const L = [0x1f2a1a, 0x2c3b23, 0x3c4f2e, 0x4f633a, 0x66794a];
const STONE = [0x3a3b3a, 0x545552, 0x6e6f6a, 0x8a8a84];
const EARTH = [0x4a3c2c, 0x5e4c38, 0x766048];

function hero(size: number, top: number, fn: (p: Pix, F: number, S: number, i: number) => void, emitters?: Hero['emitters'], work?: { n: number; always?: boolean }): Hero {
  const S = size * 16;
  const draw = (i: number) => {
    const p = new Pix(S, S + top);
    fn(p, top, S, i);
    return p;
  };
  return { top, emitters, draw: () => draw(0), work: work && { ...work, draw } };
}

function layer(p: Pix, fn: (q: Pix) => void, ink = true) {
  const q = new Pix(p.w, p.h);
  fn(q);
  if (ink) q.outline(INK);
  p.blit(q, 0, 0);
}

function shade(q: Pix, ramp: number[], seed: number, rough = 0.35) {
  const mask = q.clone();
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      if (!mask.has(x, y)) continue;
      const ul = !mask.has(x - 1, y) || !mask.has(x, y - 1);
      const dr = !mask.has(x + 1, y) || !mask.has(x, y + 1);
      let i = Math.floor(ramp.length / 2);
      if (ul && !dr) i++;
      if (dr && !ul) i--;
      if (!mask.has(x + 1, y + 1) && !mask.has(x + 1, y)) i--;
      if (hash2(x, y, seed) < rough * 0.3) i--;
      else if (hash2(x, y, seed + 1) < rough * 0.12) i++;
      q.set(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, i))]);
    }
}

/** The Thicket: a knot of the Bramble Hedge, in its night leaf and silvered canes, moon blossoms caught in it. */
function thicket(p: Pix, F: number) {
  // a low clump of living bramble filling its tile, kin to the Bramble Hedge: wider than tall, a dark
  // tangle of stems at its foot, arched canes heaped over leaf, and three canes arching out sideways over
  // it, lit along their backs, pale thorns along the arcs (a peaked mound read as a rock or a tent)
  const gy = F + 14;
  // its shadow on the ground, down and to the right
  for (let x = 1; x < 16; x++) for (let y = gy - 1; y <= gy + 1; y++) if (((x - 8.5) / 7.5) ** 2 + ((y - gy) / 1.8) ** 2 <= 1) p.set(x, y, 0x2a261c);
  const q = new Pix(p.w, p.h);
  // the clump: a low mound of bramble leaf, wider than tall, lumpy along its top, lit on the upper left
  q.ellipse(8, gy - 3, 8, 5, (x, y, nx, ny) => {
    if (ny < -0.4 && hash2(x, y, 19) < 0.4) return null;
    const l = -(nx * 0.8 + ny) * 1.4 + (vnoise(x * 0.5, y * 0.5, 20) - 0.5) * 1.6;
    return LEAF[l > 1.1 ? 4 : l > 0.4 ? 3 : l > -0.3 ? 2 : l > -0.9 ? 1 : 0];
  });
  // the dark tangle of old stems at its foot
  for (let x = 0; x < 16; x++)
    for (let y = gy - 2; y <= gy + 1; y++)
      if (q.has(x, y) && ((x + y * 2) % 4 === 0 || hash2(x, y, 18) < 0.3)) q.set(x, y, (x + y) % 3 ? CANE[0] : CANE[1]);
  // canes arching over it, leaning out sideways, each lit along its back over a shaded belly, pale thorns
  // standing off the outside of the arc
  for (const [k, [x0, y0, x1, y1, x2, y2]] of ([
    [10, gy - 5, 3, gy - 18, 0, gy - 3],
    [6, gy - 5, 13, gy - 17, 15, gy - 2],
  ] as const).entries()) {
    let lx = -99,
      ly = -99,
      i = 0;
    for (let t = 0; t <= 1; t += 0.02) {
      const x = Math.round((1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * x1 + t * t * x2),
        y = Math.round((1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * y1 + t * t * y2);
      if (x === lx && y === ly) continue;
      (lx = x), (ly = y), i++;
      q.set(x, y + 1, CANE[1]);
      q.set(x, y, x < 8 ? CANE[4] : CANE[3]);
      if ((i + k) % 3 === 0) q.set(x + (x < x1 ? -1 : x > x1 ? 1 : 0), y - 1, THORN[1]);
    }
  }
  // moon blossoms caught in it
  for (const [x, y] of [[5, gy - 6], [11, gy - 5], [8, gy - 7]] as const) {
    q.set(x, y, 0xe6e0fa);
    q.set(x, y + 1, 0xb4a6ea);
  }
  q.outline(INK);
  p.blit(q, 0, 0);
}

// ---------------------------------------------------------------------------
// growing stages

/** A planted seed: a turned mound with a green shoot and a ring of pale stones. */
export function seedMound(size: number, top: number, d = 1): Pix {
  const S = size * 16;
  const p = new Pix(S * d, (S + top) * d);
  const F = top;
  if (d > 1) return seedMoundFine(p, S, F, size, d);
  layer(p, (q) => {
    q.ellipse(S / 2, F + S / 2 + 2, S / 3, S / 5, EARTH[1]);
    shade(q, EARTH, 191, 0.5);
  });
  layer(p, (q) => {
    const cx = S / 2,
      cy = F + S / 2 + 1;
    // a seedling: a short stem and two leaves opening
    const h = 2 + size;
    q.line(cx, cy, cx, cy - h, L[2]);
    for (const s of [-1, 1]) {
      q.set(cx + s, cy - h, L[3]);
      q.set(cx + s * 2, cy - h - 1, L[4]);
      q.set(cx + s * 2, cy - h, L[3]);
    }
  });
  for (let a = 0; a < 8; a++) {
    const x = Math.round(S / 2 + Math.cos((a / 8) * Math.PI * 2) * (S / 3 + 2)),
      y = Math.round(F + S / 2 + 2 + Math.sin((a / 8) * Math.PI * 2) * (S / 5 + 2));
    p.set(x, y, STONE[2]);
  }
  return p;
}

/** The seed mound at `d` texels an art pixel: turned earth lit from the upper left, clods, a seedling, a ring of stones. */
function seedMoundFine(p: Pix, S: number, F: number, size: number, d: number): Pix {
  const cx = (S / 2) * d,
    cy = (F + S / 2 + 2) * d;
  layer(p, (q) =>
    q.ellipse(cx, cy, (S / 3) * d, (S / 5) * d, (x, y, nx, ny) => {
      // a low dome: lit up and left, a darker foot, clods of turned earth catching the light
      const v = 0.55 - nx * 0.22 - ny * 0.3 - (nx * nx + ny * ny) * 0.25 + (hash2(x >> 2, y >> 2, 191) - 0.5) * 0.3;
      if (hash2(x >> 1, y >> 1, 193) < 0.05) return EARTH[2];
      return EARTH[v > 0.6 ? 2 : v > 0.3 ? 1 : 0];
    }),
  );
  layer(p, (q) => {
    const sx = Math.round(cx),
      sy = Math.round(cy - d * 1.5);
    // a seedling: a stem two texels wide and two leaves opening off its tip
    const h = (2 + size) * d;
    q.rect(sx, sy - h, 2, h, L[2]);
    q.rect(sx, sy - h, 1, h, L[3]);
    for (const s of [-1, 1])
      q.ellipse(sx + 1 + s * (d * 1.4), sy - h - d * 0.4, d * 1.3, d * 0.7, (x, y, nx, ny) => (ny < -0.2 ? L[4] : L[3]));
  });
  for (let a = 0; a < 8; a++) {
    const x = Math.round(cx + Math.cos((a / 8) * Math.PI * 2) * (S / 3 + 2) * d),
      y = Math.round(cy + Math.sin((a / 8) * Math.PI * 2) * (S / 5 + 2) * d);
    layer(p, (q) => q.ellipse(x, y, d * 0.9, d * 0.7, (xx, yy, nx, ny) => STONE[ny < -0.3 ? 3 : nx > 0.3 ? 1 : 2]));
  }
  return p;
}

/** Half grown: the lower part of the full art, still dim, with green shoots climbing it; at `d` texels an art pixel. */
export function halfGrown(full: Pix, d = 1): Pix {
  const p = full.clone();
  const cut = Math.floor(p.h * 0.5);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const i = y * p.w + x;
      if (!p.px[i]) continue;
      if (y < cut + Math.round(Math.sin((x * 0.4) / d) * 2 * d)) {
        p.px[i] = 0;
        continue;
      }
      const c = p.px[i] & 0xffffff;
      // the team-colour placeholder is swapped at bake time: darkening it breaks the swap (magenta)
      if ((c & 0xfffff0) === 0xff00f0) continue;
      const r = (c >> 16) & 255,
        g = (c >> 8) & 255,
        b = c & 255;
      p.px[i] = 0x1000000 | (Math.round(r * 0.72) << 16) | (Math.round(g * 0.8) << 8) | Math.round(b * 0.7);
    }
  // shoots reaching up past the cut (drawn fine, a stem two texels wide swaying up from where the cut leaves art, a
  // leaf at its tip)
  for (let x = 2; x < p.w - 2; x += 5 * d) {
    const h = (3 + Math.floor(hash2(x, 7, 193) * 5)) * d;
    if (d === 1) {
      for (let k = 0; k < h; k++) p.set(x + (k & 1), cut - k, L[3 - (k > 2 ? 1 : 0)]);
      continue;
    }
    let y0 = cut + Math.round(Math.sin((x * 0.4) / d) * 2 * d);
    while (y0 < p.h && !p.px[y0 * p.w + x]) y0++;
    if (y0 >= p.h) continue;
    for (let k = 0; k < h; k++) {
      const sx = x + Math.round(Math.sin(k / (2.5 * d) + x) * 1.5);
      p.set(sx, y0 - k, L[k > h * 0.4 ? 3 : 2]);
      p.set(sx + 1, y0 - k, L[k > h * 0.4 ? 2 : 1]);
    }
    const tx = x + Math.round(Math.sin(h / (2.5 * d) + x) * 1.5);
    for (const [dx, dy, c] of [[-1, 0, 3], [-2, -1, 4], [-3, -1, 3], [2, 0, 3], [3, -1, 4], [4, -1, 3], [0, -1, 4], [1, -1, 4]] as const) p.set(tx + dx, y0 - h + dy, L[c]);
  }
  return p;
}

/** The Moonwell drawn at a fill level (1 … WELL_LEVELS - 1; level 0 is WILD_HERO.farm). */
export const moonwellAt = (lv: number) => hero(2, MOONWELL_TOP, (p, F, S) => moonwell(p, F, S, lv)).draw();

/** The Entangled Vein running thin or spent. */
export const veinAt = (stage: 'thin' | 'spent') => hero(3, 24, (p, F, S) => vein(p, F, S, stage === 'thin' ? 1 : 2)).draw();

const MOONWELL_TOP = 16;

/** A building in motion while it works (`always`: all the time), `n` frames past its built one. */
const moving = (n: number, always = false) => ({ n, always });

const tree = (k: AncientKind, work?: { n: number; always?: boolean }, emitters?: Hero['emitters']) => hero(TREES[k].size, TREES[k].top, TREES[k].paint, emitters, work);

export const WILD_HERO: Partial<Record<BuildingKey, Hero>> = {
  // the seat and the ancients (elms/trees.ts), each its own shape; no smoke: a living tree doesn't smoke. While they
  // train, their ribbons stir and their lanterns swing (the Lure's lure pulses, the Wynd's owl spreads its wings)
  hall: tree('strife', moving(3)),
  keep: tree('aches', moving(3)),
  castle: tree('grudges', moving(3)),
  barracks: tree('woes', moving(3)),
  arcane: tree('lure', moving(3)),
  aviary: tree('wynd', moving(3)),
  tower: tree('prosecutor'),
  // the lesser buildings (elms/groves.ts): the Moonwell's pool and the Wellspring's mote shimmer all the time
  farm: hero(2, MOONWELL_TOP, (p, F, S, i) => moonwell(p, F, S, 0, i), [{ x: 16, y: 36, kind: 'magic' }], moving(3, true)),
  mill: hero(3, 26, glade, undefined, moving(2)),
  smith: hero(3, 24, haunter, [{ x: 24, y: 31, kind: 'magic' }], moving(3)),
  stables: hero(3, 14, den, undefined, moving(3)),
  chapel: hero(3, 24, altar, [{ x: 24, y: 56, kind: 'magic' }], moving(3)),
  mineworks: hero(3, 24, (p, F, S, i) => vein(p, F, S, 0, i), undefined, moving(2, true)),
  leywell: hero(2, 30, wellspring, [{ x: 16, y: 14, kind: 'magic' }], moving(3, true)),
  thicket: hero(1, 12, (p, F) => thicket(p, F)),
};
