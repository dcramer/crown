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
import { TREES, type AncientKind } from '../elms/trees';
import { altar, bowyer as glade, den, haunter, moonwell, vein, wellspring } from '../elms/groves';

const INK = 0x171717;
/** Leaf for the seedling and the shoots. */
const L = [0x1f2a1a, 0x2c3b23, 0x3c4f2e, 0x4f633a, 0x66794a];
const STONE = [0x3a3b3a, 0x545552, 0x6e6f6a, 0x8a8a84];
const EARTH = [0x4a3c2c, 0x5e4c38, 0x766048];

function hero(size: number, top: number, fn: (p: Pix, F: number, S: number) => void, emitters?: Hero['emitters']): Hero {
  return {
    top,
    emitters,
    draw: () => {
      const S = size * 16;
      const p = new Pix(S, S + top);
      fn(p, top, S);
      return p;
    },
  };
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

/** Thorn canes: weathered thorn-wood a good step above the ground, lit along their backs, so each cane reads apart. */
const CANE = [0x2a2018, 0x3e3024, 0x5a4834, 0x76604a, 0x8c7656];
const THORN_HI = 0xe0d8b8;
/** The thicket's leaf: the hedge's, a step toward olive, so a lone knot stands off the meadow's grey-green. */
const KNOT_LEAF = [0x3e4a2c, 0x58663c, 0x74844e, 0x90a064, 0xaab882];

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
    return KNOT_LEAF[l > 1.1 ? 4 : l > 0.4 ? 3 : l > -0.3 ? 2 : l > -0.9 ? 1 : 0];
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
      if ((i + k) % 3 === 0) q.set(x + (x < x1 ? -1 : x > x1 ? 1 : 0), y - 1, THORN_HI);
    }
  }
  q.outline(INK);
  p.blit(q, 0, 0);
}

// ---------------------------------------------------------------------------
// growing stages

/** A planted seed: a turned mound with a green shoot and a ring of pale stones. */
export function seedMound(size: number, top: number): Pix {
  const S = size * 16;
  const p = new Pix(S, S + top);
  const F = top;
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

/** Half grown: the lower part of the full art, still dim, with green shoots climbing it. */
export function halfGrown(full: Pix): Pix {
  const p = full.clone();
  const cut = Math.floor(p.h * 0.5);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const i = y * p.w + x;
      if (!p.px[i]) continue;
      if (y < cut + Math.round(Math.sin(x * 0.4) * 2)) {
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
  // shoots reaching up past the cut
  for (let x = 2; x < p.w - 2; x += 5) {
    const h = 3 + Math.floor(hash2(x, 7, 193) * 5);
    for (let k = 0; k < h; k++) p.set(x + (k & 1), cut - k, L[3 - (k > 2 ? 1 : 0)]);
  }
  return p;
}

/** The Moonwell drawn at a fill level (1 … WELL_LEVELS - 1; level 0 is WILD_HERO.farm). */
export const moonwellAt = (lv: number) => hero(2, 28, (p, F, S) => moonwell(p, F, S, lv)).draw();

/** The Entangled Vein running thin or spent. */
export const veinAt = (stage: 'thin' | 'spent') => hero(3, 24, (p, F, S) => vein(p, F, S, stage === 'thin' ? 1 : 2)).draw();

const tree = (k: AncientKind, emitters?: Hero['emitters']) => hero(TREES[k].size, TREES[k].top, TREES[k].paint, emitters);

export const WILD_HERO: Partial<Record<BuildingKey, Hero>> = {
  // the seat and the ancients (elms/trees.ts); no smoke: a living tree doesn't smoke
  hall: tree('strife'),
  keep: tree('aches'),
  castle: tree('grudges'),
  barracks: tree('woes'),
  arcane: tree('lure'),
  aviary: tree('wynd'),
  tower: tree('prosecutor'),
  // the lesser buildings (elms/groves.ts): each a tree or a well with its trade at its roots
  farm: hero(2, 28, (p, F, S) => moonwell(p, F, S), [{ x: 16, y: 48, kind: 'magic' }]),
  mill: hero(3, 26, glade),
  smith: hero(3, 24, haunter, [{ x: 23, y: 58, kind: 'magic' }]),
  stables: hero(3, 14, den),
  chapel: hero(3, 34, altar, [{ x: 24, y: 70, kind: 'magic' }]),
  mineworks: hero(3, 24, vein),
  leywell: hero(2, 26, wellspring, [{ x: 16, y: 46, kind: 'magic' }]),
  thicket: hero(1, 12, (p, F) => thicket(p, F)),
};
