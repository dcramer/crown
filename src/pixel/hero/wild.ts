/**
 * The Thornwild's buildings (first pass): grown, not built. Every structure is a living thing —
 * a hollow oak, a lodge woven under a tree, standing stones round a moonlit pool, a knot of
 * thorns — in dull bark, moss and leaf with a little cold green light, per docs/ART-DIRECTION.md.
 *
 * Draw functions work in canvas pixels; `F` is the y of the footprint's top row and the canvas is
 * `size*16` wide, `size*16 + top` tall. Team colour is the placeholder ramp (TK): a ribbon or a
 * painted wisp-lantern, never a whole roof. These skip weather.ts (they are drawn grim already).
 */
import { FLAME, feedsFour, goldSlot, sporePuff } from './gags';
import { LEAF as HEDGE_LEAF, briar } from './hedge';
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2, vnoise } from '../Pix';

const INK = 0x171717;
// bark, dark → light
const B = [0x241c15, 0x372a1f, 0x4d3c2c, 0x65503a, 0x7e674c];
// leaf, dark → light (muted moss-greens; the screen grade darkens foliage further)
const L = [0x1f2a1a, 0x2c3b23, 0x3c4f2e, 0x4f633a, 0x66794a];
const MOSS = [0x3a4a2c, 0x4e6038];
const STONE = [0x3a3b3a, 0x545552, 0x6e6f6a, 0x8a8a84];
// (a step above the meadow's shadows, so a seed mound never reads as a hole)
const EARTH = [0x4a3c2c, 0x5e4c38, 0x766048];
/** Woven withies: lighter than standing bark, so a bower reads as a hut and not a dark hump. */
const WEAVE = [0x3e3226, 0x5a4a38, 0x786450, 0x927c62, 0xa89070];
const BONE = [0x8a8270, 0xaea488, 0xc8bea0];
const THORN = 0xb0a684;
// cold wisp-light and a warm hearth glow inside hollows
const WISP = [0x6a8a4a, 0x9ec070, 0xd4ec9a];
// (green enough that the team swap, mw.ts toCyan, leaves it: its reds turned every hearth teal on side 0)
const HEARTH = [0x6a4a18, 0xb07a2a, 0xe0a048];
// team placeholder ramp (swapped for the owner's colours at bake time)
const TK = [0xff00f0, 0xff00f1, 0xff00f2, 0xff00f3, 0xff00f4, 0xff00f5];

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

/** Draw on a fresh layer, ink its silhouette, then lay it over what is there. */
function layer(p: Pix, fn: (q: Pix) => void, ink = true) {
  const q = new Pix(p.w, p.h);
  fn(q);
  if (ink) q.outline(INK);
  p.blit(q, 0, 0);
}

/** Shade a filled mask on a ramp: light from the upper left, dark to the lower right. */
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

/** A tree trunk with root flares, from the ground line `gy` up to `topY`. */
function trunk(p: Pix, cx: number, gy: number, topY: number, w: number, seed: number, ramp = B) {
  layer(p, (q) => {
    for (let y = topY; y <= gy; y++) {
      const t = (y - topY) / Math.max(1, gy - topY);
      const flare = t > 0.75 ? Math.round((t - 0.75) * 4 * w * 0.6) : 0;
      const lean = Math.round(Math.sin(y * 0.15 + seed) * 0.8);
      q.rect(cx - Math.floor(w / 2) - flare + lean, y, w + flare * 2, 1, ramp[2]);
    }
    shade(q, ramp, seed);
    // furrows in the bark
    for (let y = topY + 1; y < gy; y++)
      for (let x = cx - w; x <= cx + w; x++) if (q.has(x, y) && q.has(x - 1, y) && q.has(x + 1, y) && (x * 7 + seed) % 4 === 0 && hash2(x, y >> 2, seed) < 0.7) q.set(x, y, ramp[0]);
  });
}

/** A crown of leaves: lumpy clusters, lit on top, with a few dark gaps and a ragged edge. */
function canopy(p: Pix, cx: number, cy: number, rx: number, ry: number, seed: number, ramp = L) {
  layer(p, (q) => {
    const n = Math.max(5, Math.round((rx * ry) / 18));
    for (let i = 0; i < n; i++) {
      const a = hash2(i, seed, 3) * Math.PI * 2,
        r = Math.sqrt(hash2(i, seed, 4));
      const s = 3 + hash2(i, seed, 5) * 3;
      // every clump stays inside the canvas: one past the edge was cut into a ruler-straight side
      const x = Math.max(1 + s, Math.min(q.w - 2 - s, cx + Math.cos(a) * r * (rx - 3))),
        y = Math.max(1 + s, Math.min(q.h - 2 - s, cy + Math.sin(a) * r * (ry - 3)));
      q.ellipse(Math.round(x), Math.round(y), s, s * 0.8, ramp[2]);
    }
    q.ellipse(cx, cy, Math.min(rx - 2, cx - 1, q.w - 2 - cx), Math.min(ry - 2, cy - 1), ramp[2]);
    // clusters: each lump lit on its upper-left, a dark underside
    const mask = q.clone();
    for (let y = 0; y < q.h; y++)
      for (let x = 0; x < q.w; x++) {
        if (!mask.has(x, y)) continue;
        const ny = (y - (cy - ry)) / (2 * ry);
        // leaf clumps by smooth noise (4px hash blocks showed as square tiles in the crown)
        const lump = vnoise(x * 0.45, y * 0.45, seed + 9) * 0.6;
        let i = ny < 0.3 ? 3 : ny < 0.6 ? 2 : ny < 0.85 ? 1 : 0;
        if (!mask.has(x, y - 1) || !mask.has(x - 1, y)) i = Math.min(4, i + 1);
        if (!mask.has(x, y + 1)) i = 0;
        if (lump < 0.18) i = Math.max(0, i - 1);
        if (((x + y) & 1) === 0 && hash2(x, y, seed + 11) < 0.12) i = Math.min(ramp.length - 1, i + 1);
        q.set(x, y, ramp[i]);
      }
    // a ragged edge
    for (let y = 0; y < q.h; y++)
      for (let x = 0; x < q.w; x++)
        if (q.has(x, y) && (!mask.has(x, y - 1) || !mask.has(x + 1, y)) && hash2(x, y, seed + 13) < 0.3) q.clear(x, y);
  });
}

/** A woven-branch dome hut with a dark doorway; `base` is the ground line. */
function bower(p: Pix, x: number, base: number, w: number, h: number, seed: number, door = true) {
  layer(p, (q) => {
    q.ellipse(x + w / 2, base, w / 2, h, WEAVE[2]);
    for (let y = base + 1; y < q.h; y++) for (let xx = 0; xx < q.w; xx++) q.clear(xx, y);
    shade(q, WEAVE, seed, 0.2);
    // weave: alternating diagonal withies
    for (let y = base - h; y <= base; y++)
      for (let xx = x; xx < x + w; xx++) if (q.has(xx, y) && (xx + y * 2 + seed) % 5 === 0) q.set(xx, y, WEAVE[1]);
    // moss on the crown
    for (let xx = x; xx < x + w; xx++)
      for (let y = base - h; y < base - h + 4; y++) if (q.has(xx, y) && hash2(xx, y, seed) < 0.5) q.set(xx, y, MOSS[(xx + y) & 1]);
  });
  if (door)
    layer(p, (q) => {
      const dw = Math.max(3, Math.floor(w / 4));
      q.ellipse(x + w / 2, base, dw / 2 + 0.5, Math.min(h - 2, 5), INK);
      for (let y = base + 1; y < q.h; y++) for (let xx = 0; xx < q.w; xx++) q.clear(xx, y);
      // a faint hearth inside
      q.set(Math.round(x + w / 2), base - 1, HEARTH[0]);
    }, false);
}

/**
 * The owner's banner of team cloth hung from a short bar at (x,y): four pixels wide, lit down its
 * left, a notched swallowtail hem (a wavy ribbon read as a "?" stuck on every building).
 */
function ribbon(p: Pix, x: number, y: number, len = 6) {
  len += 2;
  layer(p, (q) => {
    q.rect(x - 1, y - 1, 6, 1, B[2]);
    for (let j = 0; j < len; j++)
      for (let i = 0; i < 4; i++) {
        // the swallowtail: the hem's middle cut away
        if (j === len - 1 && (i === 1 || i === 2)) continue;
        q.set(x + i, y + j, TK[i === 0 ? 4 : i === 3 ? 1 : j < 2 ? 3 : 2]);
      }
  });
}

/** A hanging wisp-lantern: a gourd of cold light; `team` paints its glass in team colour. */
function wisp(p: Pix, x: number, y: number, team = false) {
  layer(p, (q) => {
    q.set(x, y - 2, B[1]);
    q.set(x, y - 1, B[1]);
    q.rect(x - 1, y, 3, 3, team ? TK[3] : WISP[1]);
    q.set(x, y + 1, team ? TK[5] : WISP[2]);
  });
}

/**
 * Ground: a mossy mat under the footprint. Not drawn: the terrain already tramples the earth round
 * every building, and a painted disc read as a dark hole in the grass.
 */
function mat(p: Pix, F: number, S: number, seed: number, draw = false) {
  if (!draw) return;
  for (let y = F + 3; y < F + S - 1; y++)
    for (let x = 1; x < S - 1; x++) {
      const dx = (x - S / 2) / (S / 2 - 1),
        dy = (y - (F + S / 2 + 1)) / (S / 2 - 2);
      const d = dx * dx + dy * dy;
      if (d > 1 - hash2(x, y, seed) * 0.15) continue;
      const v = hash2(x >> 1, y >> 1, seed + 2);
      p.set(x, y, v < 0.45 ? MOSS[0] : v < 0.8 ? EARTH[1] : L[1]);
    }
}

/** Thorny bramble: a tangle of dark stems studded with pale thorns. */
function bramble(p: Pix, x0: number, y0: number, w: number, h: number, seed: number) {
  layer(p, (q) => {
    for (let i = 0; i < Math.max(4, (w * h) / 10); i++) {
      const ax = x0 + hash2(i, seed, 1) * w,
        ay = y0 + h - hash2(i, seed, 2) * 2,
        bx = x0 + hash2(i, seed, 3) * w,
        by = y0 + hash2(i, seed, 4) * h * 0.5;
      q.line(Math.round(ax), Math.round(ay), Math.round((ax + bx) / 2 + 2), Math.round((ay + by) / 2), B[1]);
      q.line(Math.round((ax + bx) / 2 + 2), Math.round((ay + by) / 2), Math.round(bx), Math.round(by), B[2]);
    }
    // thicken and thorn
    const m = q.clone();
    for (let y = 0; y < q.h; y++)
      for (let x = 0; x < q.w; x++) {
        if (!m.has(x, y)) continue;
        if (!m.has(x + 1, y) && hash2(x, y, seed + 5) < 0.5) q.set(x + 1, y, B[0]);
        if (hash2(x, y, seed + 6) < 0.14) q.set(x, y - 1, THORN);
        if (hash2(x, y, seed + 7) < 0.06) q.set(x - 1, y, L[2]);
      }
  });
}

/** A band of arch `t` thick springing from `base`: the woven hoop of an arbour or a growing-frame. */
function hoop(q: Pix, cx: number, base: number, rx: number, ry: number, t: number, c: number) {
  q.ellipse(cx, base, rx, ry, (x, y) => {
    if (y > base) return null;
    const ix = (x + 0.5 - cx) / (rx - t),
      iy = (y + 0.5 - base) / (ry - t);
    return ix * ix + iy * iy < 1 ? null : c;
  });
}

/** Dressed stone for the sacred circles: cleaner and a step lighter, or under the grade it went to mud. */
const HOLY = [0x44463f, 0x62655c, 0x82857a, 0xa2a498];

/** A standing stone, lichened, from the ground line `gy`. */
function menhir(p: Pix, x: number, gy: number, w: number, h: number, seed: number, ramp = STONE, moss = 0.12) {
  layer(p, (q) => {
    q.poly(
      [
        [x, gy],
        [x + 1, gy - h + 2],
        [x + Math.floor(w / 2), gy - h],
        [x + w - 1, gy - h + 3],
        [x + w, gy],
      ],
      ramp[1],
    );
    shade(q, ramp, seed, 0.4);
    for (let y = gy - h; y < gy; y++) for (let xx = x; xx <= x + w; xx++) if (q.has(xx, y) && hash2(xx, y, seed + 3) < moss) q.set(xx, y, MOSS[1]);
  });
}

// ---------------------------------------------------------------------------
// The seats: Heart Oak, Elder Oak, Mother Tree

/** The Heart Oak's leaf: a muted old gold, kept green enough that the team swap leaves it. */
const HEART_LEAF = [0x3a3222, 0x54482e, 0x6e603c, 0x8a784a, 0xa6925e];

/**
 * The Heart Oak's built front: a carved arched door at the trunk's foot standing ajar on a lit hall, and two lit
 * windows up the trunk on sills (a hollow and a knot-hole read as any old tree's).
 */
function heartDoor(p: Pix, cx: number, gy: number) {
  layer(p, (q) => {
    // the arch: a carved frame of pale wood round the opening
    q.ellipse(cx, gy - 6, 5.5, 8, (_x, y) => (y > gy ? null : WEAVE[3]));
    q.ellipse(cx, gy - 6, 3.6, 6.4, (_x, y) => (y > gy ? null : INK));
    for (let y = gy - 13; y <= gy; y++) if (q.has(cx - 5, y)) q.set(cx - 5, y, WEAVE[4]);
    // the hall inside, lit, and the door swung in against the right jamb
    q.rect(cx - 3, gy - 6, 5, 6, HEARTH[1]);
    q.rect(cx - 2, gy - 9, 3, 3, HEARTH[2]);
    q.rect(cx + 1, gy - 10, 3, 10, WEAVE[1]);
    q.rect(cx + 1, gy - 10, 1, 10, WEAVE[2]);
    q.set(cx + 2, gy - 5, BONE[2]);
    // a stone step before it
    q.rect(cx - 5, gy + 1, 11, 2, HOLY[2]);
    q.rect(cx - 5, gy + 1, 11, 1, HOLY[3]);
  });
  for (const [wx, wy] of [[cx - 5, gy - 22], [cx + 3, gy - 31]] as const)
    layer(p, (q) => {
      q.rect(wx - 1, wy - 1, 5, 6, WEAVE[3]);
      q.rect(wx, wy, 3, 4, HEARTH[1]);
      q.rect(wx, wy, 3, 1, INK);
      q.set(wx + 1, wy + 1, HEARTH[2]);
      q.set(wx + 1, wy + 2, HEARTH[2]);
      q.rect(wx - 2, wy + 5, 7, 1, WEAVE[4]);
    });
}

/** A root-house at the oak's foot, its ground line `gy`: a turf-roofed room under an arching root, a lit round window and door. */
function rootHouse(p: Pix, x: number, gy: number) {
  layer(p, (q) => {
    q.rect(x + 2, gy - 7, 13, 7, WEAVE[3]);
    for (let y = gy - 7; y < gy; y++) for (let xx = x + 2; xx < x + 15; xx++) if ((xx + y * 2) % 5 === 0) q.set(xx, y, WEAVE[2]);
    q.rect(x + 2, gy - 7, 1, 7, WEAVE[4]);
    q.rect(x + 13, gy - 7, 2, 7, WEAVE[1]);
  });
  layer(p, (q) => {
    // the turf roof, a root arching over it
    q.ellipse(x + 8.5, gy - 7, 9, 5, (_x, y) => (y > gy - 6 ? null : LOW[2]));
    shade(q, LOW, 151, 0.3);
    for (let xx = x; xx < x + 18; xx++) if (q.has(xx, gy - 12) || q.has(xx, gy - 11)) q.set(xx, q.has(xx, gy - 12) ? gy - 12 : gy - 11, LOW[4]);
  });
  layer(p, (q) => {
    q.ellipse(x + 6, gy - 3.5, 1.8, 1.8, INK);
    q.rect(x + 6, gy - 4, 1, 1, HEARTH[2]);
    q.rect(x + 10, gy - 6, 3, 6, INK);
    q.rect(x + 10, gy - 3, 3, 3, HEARTH[1]);
  }, false);
}

function heartOak(p: Pix, F: number, S: number, grand: 0 | 1 | 2) {
  mat(p, F, S, 11 + grand);
  const cx = S / 2,
    gy = F + S - 6;
  // roots arching over the ground either side
  layer(p, (q) => {
    for (const s of [-1, 1])
      for (let i = 0; i < 3 + grand; i++) {
        const x0 = cx + s * (6 + i * 5),
          x1 = cx + s * (14 + i * 6);
        q.line(x0, gy - 6 + i, x1, gy + 2 - i, B[2]);
        q.line(x0, gy - 5 + i, x1, gy + 3 - i, B[1]);
      }
  });
  const tw = 14 + grand * 3;
  // the Mother Tree stands a head taller than the Elder Oak, not a step
  const lift = grand === 2 ? 8 : 0;
  trunk(p, cx, gy, F - 6 - grand * 4 - lift, tw, 3 + grand);
  if (grand === 0) heartDoor(p, cx, gy);
  else
    // the hollow: a doorway lit from within, and a window-knot higher up
    layer(p, (q) => {
      q.ellipse(cx, gy - 2, 3.5, 6, INK);
      for (let y = gy - 1; y < q.h; y++) for (let x = 0; x < q.w; x++) q.clear(x, y);
      q.rect(cx - 1, gy - 4, 3, 3, HEARTH[1]);
      q.set(cx, gy - 3, HEARTH[2]);
      q.ellipse(cx + 3, gy - 18 - grand * 2, 1.5, 2, INK);
      q.set(cx + 3, gy - 18 - grand * 2, HEARTH[2]);
    }, false);
  // the crown of the great tree, carried on thick boughs into three lobes (one round cap on a
  // straight column read as a lollipop)
  const crY = F - 12 - grand * 6 - lift;
  layer(p, (q) => {
    for (const sd of [-1, 1]) {
      const x0 = cx + sd * 4,
        y0 = F + 8,
        x1 = cx + sd * (S / 2 - 10),
        y1 = crY + 14;
      for (let k = -1; k <= 1; k++) q.line(x0 + k, y0, x1 + k, y1, k < 0 ? B[3] : k > 0 ? B[1] : B[2]);
    }
  });
  // (its own lighter leaf: through the screen grade the low-growth green went near-black, a flat umbrella)
  // the Mother Tree's crown is old and silvered, lit with blossom and wisp-light, so she is told from the
  // Elder Oak at a glance and not only by height
  // the Heart Oak's crown is the old gold of a heart-tree in its long autumn, so the seat is never taken for a
  // tree of the wood (in the wood's own green, only its banners told it from scenery)
  const OAK = grand === 2 ? [0x3e4c38, 0x58694e, 0x74876a, 0x94a686, 0xb4c2a2] : grand === 1 ? [0x34442a, 0x4a5e36, 0x627646, 0x7a8e56, 0x94a468] : HEART_LEAF;
  // the crown in four clumps at different heights, so its top is broken and lumpy, not a dome
  const g = grand * 2;
  canopy(p, cx + 2, crY + 4, 15 + g, 8, 22 + grand, OAK);
  canopy(p, cx - 9, crY - 5, 11 + g, 10 + grand, 23 + grand, OAK);
  canopy(p, cx + 10, crY - 3, 11 + g, 9 + grand, 24 + grand, OAK);
  canopy(p, cx - 1, crY - 12 - grand * 2, 11 + g, 9 + grand, 21 + grand, OAK);
  // the low lobes hang off the crown's flanks, overlapping it (apart, at the end of straight
  // boughs, they read as lollipops on poles)
  canopy(p, cx - (S / 2 - 12), crY + 11, 11 + grand, 8, 31, OAK);
  canopy(p, cx + (S / 2 - 12), crY + 10, 11 + grand, 8, 33, OAK);
  // a bower or two at its feet; the Heart Oak's left one a root-house, a turfed room grown in under its roots
  if (grand === 0) rootHouse(p, 1, gy + 3);
  else bower(p, 2, gy + 3, 14, 8, 41 + grand);
  bower(p, S - 16, gy + 4, 14, 7, 43 + grand);
  // the tiers grow apart at a glance (they were one tree told apart only by height): the Elder Oak
  // wears a woven platform round its trunk, the Mother Tree a second one higher, two daughter trees
  // at her sides and a heart-door glowing at her foot
  const deck = (y: number, hw: number, seed: number) =>
    layer(p, (q) => {
      q.rect(cx - hw, y, hw * 2, 3, WEAVE[2]);
      q.rect(cx - hw, y, hw * 2, 1, WEAVE[3]);
      for (let x = cx - hw; x < cx + hw; x += 4) q.rect(x, y + 3, 1, 3, B[2]);
      q.rect(cx - hw - 1, y - 3, 1, 3, B[2]);
      q.rect(cx + hw, y - 3, 1, 3, B[2]);
      q.rect(cx - hw - 1, y - 3, hw * 2 + 2, 1, WEAVE[1]);
      void seed;
    });
  if (grand >= 1) deck(F + 6, 12, 61);
  if (grand === 1) {
    // the Elder Oak's lookout: a turf-roofed hut on its deck, a rope ladder down the trunk
    layer(p, (q) => {
      const x0 = cx - 12;
      q.rect(x0 + 1, F - 2, 9, 8, WEAVE[2]);
      for (let y = F - 2; y < F + 6; y++) for (let x = x0 + 1; x < x0 + 10; x++) if ((x + y * 2) % 5 === 0) q.set(x, y, WEAVE[1]);
      q.rect(x0 + 1, F - 2, 1, 8, WEAVE[3]);
      q.poly([[x0 - 1, F - 1], [x0 + 5.5, F - 8], [x0 + 12, F - 1]], LOW[2]);
      q.rect(x0 + 1, F - 3, 4, 1, LOW[4]);
      q.line(x0 - 1, F - 1, x0 + 5, F - 7, LOW[3]);
      q.rect(x0 + 5, F + 1, 3, 5, INK);
      q.set(x0 + 6, F + 4, HEARTH[2]);
    });
    layer(p, (q) => {
      for (let y = F + 9; y < gy - 8; y++) {
        q.set(cx + 5, y, BONE[0]);
        q.set(cx + 8, y, BONE[0]);
        if ((y - F) % 3 === 0) q.rect(cx + 5, y, 4, 1, WEAVE[3]);
      }
    });
  }
  if (grand >= 2) {
    deck(F - 8, 10, 62);
    for (const x of [6, S - 6]) {
      trunk(p, x, F + 22, F + 2, 3, 63 + x);
      canopy(p, x, F, 7, 6, 64 + x, OAK);
    }
    // blossom and wisp-light all through her crown
    for (let y = 0; y < gy - 20; y++)
      for (let x = 0; x < S; x++) {
        if (!OAK.includes(p.col(x, y)) || !OAK.includes(p.col(x + 1, y + 1))) continue;
        const h = hash2(x, y, 65);
        if (h < 0.035) {
          p.set(x, y, BONE[2]);
          p.set(x + 1, y + 1, OAK[1]);
        } else if (h < 0.05) {
          p.set(x, y, WISP[2]);
          p.set(x + 1, y, WISP[1]);
        }
      }
    // (amber the team swap leaves alone: HEARTH[1] is red enough to be taken for team paint)
    layer(p, (q) => q.ellipse(cx, gy - 3, 4, 6, (x, y) => (y > gy ? null : 0xb07a2a)));
    p.rect(cx - 1, gy - 6, 2, 5, HEARTH[2]);
  }
  // warm lamps hung through the Heart Oak's crown
  if (grand === 0)
    for (const [x, y] of [[cx - 8, crY + 6], [cx + 6, crY + 4], [cx - 1, crY - 6], [cx + 12, crY - 6], [cx - 14, crY - 3]] as const) {
      p.set(x, y - 1, B[1]);
      p.rect(x, y, 2, 2, HEARTH[2]);
      p.set(x + 1, y + 1, HEARTH[1]);
    }
  // wisp-lanterns hung from the boughs, and the people's ribbons
  wisp(p, cx - 14, crY + 14, true);
  wisp(p, cx + 15, crY + 12, true);
  if (grand >= 1) wisp(p, cx - 4, crY + 16);
  ribbon(p, cx + 9, crY + 15, 7);
  goldSlot(p, S / 2 + 5, F + S - 14);
}

// ---------------------------------------------------------------------------
// Production and tech

/** Bilberries (red ones would trip the team swap), a step lighter than the leaf so a cluster reads at play scale. */
const BERRY = [0x4a2e58, 0x7a4e8e, 0xa47cb8, 0xc8a8d8];

/** A 2×2 cluster of berries, lit on its upper left. */
function berries(p: Pix, x: number, y: number) {
  p.set(x, y, BERRY[3]);
  p.set(x + 1, y, BERRY[2]);
  p.set(x, y + 1, BERRY[2]);
  p.set(x + 1, y + 1, BERRY[0]);
}
/** Low growth (bushes, turf) a step lighter than tree crowns: at the leaf ramp they read as black blobs on the meadow. */
const LOW = [0x2c3b23, 0x3c4f2e, 0x4f633a, 0x66794a, 0x7e9058];

/** A withy basket heaped with the pick, standing on `y`. */
function basket(p: Pix, x: number, y: number, seed: number) {
  layer(p, (q) => {
    q.ellipse(x + 3.5, y - 5, 4, 2.5, BERRY[1]);
    for (let i = 0; i < 8; i++) for (let j = -3; j < 0; j++) if (q.has(x + i, y - 5 + j) && hash2(i, j, seed) < 0.45) q.set(x + i, y - 5 + j, BERRY[(i + j) & 1 ? 2 : 0]);
    q.set(x + 2, y - 7, BERRY[3]);
    q.rect(x, y - 5, 8, 5, WEAVE[2]);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) if ((i + j * 2 + seed) % 3 === 0) q.set(x + i, y - 5 + j, WEAVE[1]);
    q.rect(x, y - 5, 2, 5, WEAVE[3]);
    q.rect(x + 6, y - 5, 2, 5, WEAVE[1]);
    q.rect(x, y - 5, 8, 1, WEAVE[4]);
  });
}

/** The lodge's turf roof, a step above the bower's leaf: it is the building's whole lit face, and went near-black. */
const TURF = [0x4a5e38, 0x627a48, 0x7e965a, 0x9ab070, 0xb6c88a];

function lodge(p: Pix, F: number, S: number) {
  mat(p, F, S, 61);
  // (the crown sat right on the ridge with its trunk hidden behind the roof, and floated: now a
  // stretch of trunk stands clear of the turf)
  trunk(p, S - 10, F + 14, F - 18, 7, 7);
  canopy(p, S - 12, F - 17, 13, 8, 63, TREE);
  // a longhouse of split logs under a steep turf roof, seen from its long side
  const eave = F + 20,
    ground = F + S - 6;
  layer(p, (q) => {
    for (let x = 5; x < S - 5; x++) {
      const k = (x - 5) % 4;
      for (let y = eave; y < ground; y++) q.set(x, y, y > ground - 3 ? B[2] : k === 0 ? B[1] : k === 1 ? B[4] : B[3]);
    }
    // the eave's shadow on the logs
    q.rect(5, eave, S - 10, 2, B[1]);
  });
  layer(p, (q) => {
    q.poly(
      [
        [0, eave + 1],
        [10, F - 4],
        [S - 10, F - 4],
        [S, eave + 1],
      ],
      L[2],
    );
    // turf: lit toward the ridge, darker toward the eave, in thatch-like streaks with tufts
    const m = q.clone();
    for (let y = F - 4; y <= eave + 1; y++)
      for (let x = 0; x <= S; x++) {
        if (!m.has(x, y)) continue;
        const t = (y - (F - 4)) / (eave - F + 5);
        let i = t < 0.12 ? 4 : t < 0.45 ? 3 : t < 0.8 ? 2 : 1;
        if (!m.has(x - 1, y)) i = Math.min(4, i + 1);
        if (!m.has(x + 1, y)) i = Math.max(0, i - 2);
        if ((x * 2 + (y >> 1)) % 7 === 0) i = Math.max(0, i - 1);
        if (vnoise(x * 0.5, y * 0.7, 66) < 0.25) i = Math.max(0, i - 1);
        q.set(x, y, t > 0.3 && hash2(x, y, 67) < 0.08 ? EARTH[2] : TURF[i]);
      }
    // a ragged fringe of turf hanging over the eave
    for (let x = 1; x < S; x++) if (hash2(x, 1, 68) < 0.5) q.set(x, eave + 2, TURF[0]);
    // the smoke hole on the ridge
    q.rect(S / 2 - 2, F - 3, 4, 2, INK);
    q.set(S / 2 - 1, F - 2, HEARTH[0]);
  });
  // the doorway, a hearth glowing deep inside
  layer(p, (q) => {
    q.rect(S / 2 - 4, ground - 12, 8, 12, INK);
    q.rect(S / 2 - 3, ground - 13, 6, 1, INK);
    q.rect(S / 2 - 2, ground - 3, 4, 2, HEARTH[1]);
    q.set(S / 2 - 1, ground - 4, HEARTH[2]);
    q.set(S / 2, ground - 4, HEARTH[1]);
  }, false);
  layer(p, (q) => {
    // door posts
    q.rect(S / 2 - 6, ground - 14, 2, 14, B[4]);
    q.rect(S / 2 + 4, ground - 14, 2, 14, B[2]);
    q.rect(S / 2 - 6, ground - 15, 12, 2, B[4]);
    // an elk skull and antlers over the door
    const y = ground - 18,
      x = S / 2;
    q.rect(x - 1, y, 3, 3, BONE[2]);
    q.set(x, y + 3, BONE[0]);
    q.line(x - 2, y, x - 7, y - 4, BONE[1]);
    q.line(x - 5, y - 2, x - 6, y - 6, BONE[1]);
    q.line(x + 2, y, x + 7, y - 4, BONE[1]);
    q.line(x + 5, y - 2, x + 6, y - 6, BONE[1]);
  });
  // a hide stretched to dry on a frame by the left end
  layer(p, (q) => {
    q.rect(7, ground - 16, 1, 16, B[3]);
    q.rect(16, ground - 16, 1, 16, B[3]);
    q.rect(6, ground - 16, 12, 1, B[3]);
    q.poly(
      [
        [9, ground - 14],
        [15, ground - 14],
        [14, ground - 4],
        [10, ground - 5],
      ],
      EARTH[2],
    );
    shade(q, [EARTH[0], EARTH[1], EARTH[2], BONE[0]], 69, 0.2);
  });
  // spears racked by the right end
  layer(p, (q) => {
    for (let i = 0; i < 4; i++) {
      q.line(S - 12 + i * 2, ground + 1, S - 14 + i * 2, ground - 22, B[3]);
      q.set(S - 14 + i * 2, ground - 23, BONE[2]);
      q.set(S - 14 + i * 2, ground - 24, BONE[1]);
    }
    q.rect(S - 15, ground - 10, 9, 1, B[2]);
  });
  ribbon(p, 4, eave - 1, 7);
}

/** A small tree's crown by a building: the Heart Oak's lighter leaf, or under the grade it was a black blob. */
const TREE = [0x46583a, 0x62784a, 0x7e985c, 0x9cb672, 0xbad08e];

function bowyer(p: Pix, F: number, S: number) {
  mat(p, F, S, 71);
  trunk(p, 9, F + 18, F - 6, 6, 9);
  canopy(p, 10, F - 8, 12, 10, 73, TREE);
  // a plank shed under a bark-shingle roof, strung bows hung on pegs along its front wall to season, a
  // rack of staves and a target before it (bows racked in a dark bay read as a row of teeth)
  const ground = F + 32,
    wy = F + 10;
  layer(p, (q) => {
    for (let x = 14; x < S - 3; x++) {
      const k = (x - 14) % 4;
      // plain dark boards, so the pale bows hung on them stand out
      for (let y = wy; y < ground; y++) q.set(x, y, k === 0 ? B[0] : k === 1 ? B[2] : B[1]);
    }
    q.rect(14, wy, S - 17, 2, B[1]);
    // the doorway at the right end, dim inside
    q.rect(S - 12, wy + 7, 7, ground - wy - 7, INK);
    q.rect(S - 11, ground - 3, 5, 1, B[0]);
  });
  // bows: a pale stave bent in an arc from its peg, the string drawn straight across it
  const bows: [number, number][] = [[17, wy + 3], [23, wy + 4], [29, wy + 3]];
  layer(p, (q) => {
    for (const [x, y0] of bows) {
      for (let j = 0; j <= 16; j++) q.set(x - Math.round(3 * Math.sin((Math.PI * j) / 16)), y0 + j, j < 8 ? WEAVE[4] : WEAVE[3]);
      q.set(x, y0 - 1, B[0]);
    }
  });
  layer(p, (q) => {
    for (const [x, y0] of bows) {
      q.line(x, y0 + 1, x, y0 + 15, BONE[2]);
      q.set(x - 2, y0 + 8, B[1]);
    }
  }, false);
  // posts and roof
  layer(p, (q) => {
    q.rect(13, F + 8, 2, ground - F - 7, B[4]);
    q.rect(S - 4, F + 8, 2, ground - F - 7, B[3]);
    q.poly(
      [
        [10, F + 10],
        [16, F - 2],
        [S - 1, F - 2],
        [S, F + 10],
      ],
      B[3],
    );
    // overlapping rows of bark shingles
    const m = q.clone();
    for (let y = F - 2; y <= F + 10; y++)
      for (let x = 10; x <= S; x++) {
        if (!m.has(x, y) || y >= F + 8) continue;
        const row = (y - F + 2) % 4;
        const v = row === 3 ? B[2] : (x + (((y - F + 2) >> 2) & 1) * 3) % 6 === 0 ? B[2] : row === 0 ? B[4] : B[3];
        q.set(x, y, v);
      }
    q.rect(10, F + 8, S - 9, 2, B[1]);
  });
  // a rack of staves: a rail on two posts, staves leaned on it to dry
  layer(p, (q) => {
    q.rect(24, ground - 1, 1, 6, B[3]);
    q.rect(37, ground - 1, 1, 6, B[3]);
    q.rect(23, ground, 16, 1, B[4]);
    for (let i = 0; i < 6; i++) q.line(25 + i * 2, ground + 9, 27 + i * 2, ground - 3, i & 1 ? WEAVE[3] : WEAVE[4]);
  });
  // a straw target on a tripod, two arrows in it
  layer(p, (q) => {
    const cx = 9,
      cy = F + S - 13;
    q.line(cx - 4, cy + 10, cx, cy, B[3]);
    q.line(cx + 4, cy + 10, cx, cy, B[3]);
    q.ellipse(cx, cy, 6, 6, WEAVE[4]);
    q.ellipse(cx, cy, 4, 4, WEAVE[2]);
    q.ellipse(cx, cy, 2.5, 2.5, WEAVE[4]);
    q.rect(cx - 1, cy - 1, 2, 2, TK[2]);
    q.line(cx + 2, cy - 2, cx + 6, cy - 5, B[4]);
    q.set(cx + 6, cy - 6, BONE[2]);
    q.line(cx - 2, cy + 1, cx - 6, cy - 1, B[4]);
    q.set(cx - 7, cy - 2, BONE[2]);
  });
  ribbon(p, S - 11, F + 9, 4);
}

/** A forge-lit bay's dim warm shadows, between bark and HEARTH[0]. */
const FORGE_DIM = [0x30241a, 0x48341c];

function thornwright(p: Pix, F: number, S: number) {
  // the thorn-smiths' forge: a lean-to of lashed poles grown out from a living tree and crested with
  // great thorns, thorn-blades racked in its dark bay, and out front a stone hearth burning bright beside
  // a stump anvil with a blade glowing on it (a turf shed on posts had the Hunting Lodge's outline)
  const gy = F + 32;
  trunk(p, 8, gy, F - 8, 9, 81);
  const roofY = (x: number) => Math.round(F - 4 + (x - 8) * (18 / (S - 9)));
  // the bay under the lean-to, lit by a forge banked at its back: warm by the forge mouth, dark in the corners
  const fx = S - 11,
    fy = gy - 5;
  layer(p, (q) => {
    for (let x = 12; x < S - 3; x++)
      for (let y = roofY(x) + 4; y < gy; y++) {
        const d = Math.hypot(x - fx, (y - fy) * 1.3) + (hash2(x, y, 84) - 0.5) * 2;
        q.set(x, y, d < 8 ? HEARTH[0] : d < 16 ? FORGE_DIM[1] : d < 26 ? FORGE_DIM[0] : B[0]);
      }
  });
  // the forge: a stone hearth against the back wall, its mouth glowing
  layer(p, (q) => {
    q.rect(fx - 4, fy - 3, 9, 8, STONE[1]);
    q.rect(fx - 4, fy - 3, 9, 1, STONE[3]);
    q.rect(fx - 4, fy - 2, 1, 7, STONE[2]);
    q.rect(fx - 2, fy, 5, 3, HEARTH[1]);
    q.rect(fx - 1, fy + 1, 3, 2, HEARTH[2]);
  });
  // the smiths' tools hung from a rail on the lit back wall: thorn blades, tongs, a hammer, a long thorn-blade
  const ry = gy - 19;
  layer(p, (q) => {
    q.rect(13, ry, 22, 1, B[3]);
    // a thorn-blade: a wrapped grip and a long curved blade tapering to its point
    const blade = (x: number, len: number) => {
      q.rect(x, ry + 1, 2, 3, B[2]);
      q.set(x, ry + 1, B[4]);
      for (let k = 0; k < len; k++) {
        const w = k < len * 0.4 ? 2 : 1,
          bx = x + Math.round((k * k) / (len * len) * 2);
        for (let i = 0; i < w; i++) q.set(bx + i, ry + 4 + k, i === 0 ? BONE[2] : THORN);
      }
    };
    blade(15, 9);
    blade(31, 11);
    // tongs, jaws open
    q.line(21, ry + 1, 19, ry + 9, STONE[2]);
    q.line(22, ry + 1, 24, ry + 9, STONE[1]);
    q.set(21, ry + 1, STONE[3]);
    // a hammer hung by its haft
    q.rect(27, ry + 1, 1, 7, B[4]);
    q.rect(25, ry + 8, 5, 3, STONE[2]);
    q.rect(25, ry + 8, 5, 1, STONE[3]);
  });
  // posts
  layer(p, (q) => {
    for (const x of [S - 6, 30]) {
      q.rect(x, roofY(x) + 3, 3, gy - roofY(x) - 3, B[2]);
      q.rect(x, roofY(x) + 3, 1, gy - roofY(x) - 3, B[4]);
    }
  });
  // the roof: poles laid down the slope, lit on top, a crest of great thorns along its ridge
  layer(p, (q) => {
    for (let x = 7; x < S; x++) {
      const y0 = roofY(x);
      for (let k = 0; k < 6; k++) q.set(x, y0 + k, k === 0 ? B[4] : k === 5 ? B[0] : (x + k * 3) % 7 === 0 ? B[1] : k < 3 ? B[3] : B[2]);
    }
    for (let x = 12; x < S - 2; x += 5) {
      const y0 = roofY(x);
      q.line(x, y0 - 1, x - 3, y0 - 6, B[4]);
      q.line(x + 1, y0 - 1, x - 2, y0 - 6, B[2]);
      q.line(x + 2, y0, x - 1, y0 - 5, B[1]);
      q.set(x - 4, y0 - 7, THORN);
    }
  });
  // the tree's crown over the roof's high end (behind it, the roof hid all but a dark strip)
  canopy(p, 10, F - 7, 10, 7, 82, TREE);
  // the hearth: a ring of stones, coals and a tall fire
  const hx = 31,
    hy = F + 41;
  layer(p, (q) => {
    q.ellipse(hx, hy, 8, 3.5, STONE[1]);
    shade(q, STONE, 83, 0.4);
    q.ellipse(hx, hy - 0.5, 6, 2.2, HEARTH[0]);
  });
  layer(p, (q) => {
    const rows: [number, number, number][] = [
      [0, 4, FLAME[0]],
      [-1, 4, FLAME[0]],
      [-2, 4, FLAME[1]],
      [-3, 3, FLAME[1]],
      [-4, 3, FLAME[1]],
      [-5, 3, FLAME[1]],
      [-6, 2, FLAME[1]],
      [-7, 2, FLAME[0]],
      [-8, 1, FLAME[1]],
      [-9, 1, FLAME[0]],
      [-10, 0, FLAME[1]],
      [-11, 0, FLAME[0]],
    ];
    for (const [dy, hw, c] of rows) for (let i = -hw; i <= hw; i++) q.set(hx + i + (dy < -6 ? 1 : 0), hy + dy, c);
    // tongues licking up either side
    q.set(hx - 3, hy - 7, FLAME[0]);
    q.set(hx - 4, hy - 6, FLAME[0]);
    q.set(hx + 4, hy - 5, FLAME[0]);
    q.rect(hx, hy - 6, 1, 5, 0xf4ecd0);
    q.rect(hx - 1, hy - 3, 3, 2, 0xf4ecd0);
    q.set(hx - 2, hy - 1, HEARTH[1]);
    q.set(hx + 2, hy, HEARTH[2]);
  }, false);
  // the anvil: a dark stone block with a horn, on a sawn stump, a blade glowing on it
  layer(p, (q) => {
    q.rect(9, F + 39, 8, 5, B[2]);
    q.rect(9, F + 39, 2, 5, B[3]);
    q.ellipse(13, F + 39, 4, 1.2, WEAVE[3]);
    q.rect(9, F + 34, 9, 3, STONE[1]);
    q.rect(9, F + 34, 9, 1, STONE[3]);
    q.poly([[9, F + 34], [5, F + 34], [9, F + 36]], STONE[2]);
    q.rect(11, F + 37, 5, 2, STONE[0]);
  });
  p.line(10, F + 33, 16, F + 33, HEARTH[2]);
  p.set(17, F + 33, FLAME[1]);
  ribbon(p, S - 7, roofY(S - 7) + 6, 6);
}

/** The elk's coat: a dark brown, darkest at the shaggy neck, its rump pale; lit along the back. */
const ELK = [0x2c2118, 0x443426, 0x624c36, 0x80684a, 0x9c8262];

/** An elk's antler from its burr at (x,y): a beam sweeping up and back, tines rising forward off it. */
function antler(q: Pix, x: number, y: number, c: number, tip: number, far = false) {
  const s = far ? 1 : 0;
  const beam: Pt[] = [[x, y], [x - 2, y - 3], [x - 4 + s, y - 6], [x - 5 + s, y - 10]];
  for (let i = 0; i + 1 < beam.length; i++) q.line(beam[i][0], beam[i][1], beam[i + 1][0], beam[i + 1][1], c);
  // its base thick, lit
  q.line(x + 1, y, x - 1, y - 3, c);
  // the brow tine forward over the face, then two up off the beam
  const tines: [Pt, Pt][] = [
    [[x - 1, y - 2], [x + 2, y - 3]],
    [[x - 3, y - 5], [x - 1, y - 8]],
    ...(far ? [] : ([[[x - 4, y - 7], [x - 7, y - 9]]] as [Pt, Pt][])),
  ];
  for (const [a, b] of tines) {
    q.line(a[0], a[1], b[0], b[1], c);
    q.set(b[0], b[1], tip);
  }
  q.set(beam[3][0], beam[3][1], tip);
}

function paddock(p: Pix, F: number, S: number) {
  mat(p, F, S, 91);
  trunk(p, S - 8, F + 8, F - 4, 4, 92);
  canopy(p, S - 9, F - 8, 11, 9, 93);
  // a split-rail paddock seen in depth: the back run and the sides first, the front run over the elk,
  // a gate open at the front right (a ring of fence read as a wreath)
  const bk = F + 10,
    fr = F + 40;
  const rail = (q: Pix, x0: number, y0: number, x1: number, y1: number, gate = -1) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n),
        y = Math.round(y0 + ((y1 - y0) * i) / n);
      if (gate >= 0 && x >= gate && x < gate + 9) continue;
      q.set(x, y - 6, WEAVE[3]);
      q.set(x, y - 5, WEAVE[1]);
      q.set(x, y - 3, WEAVE[3]);
      q.set(x, y - 2, WEAVE[1]);
    }
    const posts = Math.max(1, Math.round(n / 7));
    for (let i = 0; i <= posts; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / posts),
        y = Math.round(y0 + ((y1 - y0) * i) / posts);
      q.rect(x, y - 8, 2, 9, B[2]);
      q.rect(x, y - 8, 1, 9, B[4]);
      q.set(x, y - 9, B[3]);
    }
  };
  layer(p, (q) => {
    rail(q, 5, bk, S - 6, bk);
    rail(q, 5, bk, 2, fr);
    rail(q, S - 6, bk, S - 3, fr);
  });
  // a lean-to along the back left, where the elk shelter: a turf roof sloping down to the front on two
  // forked posts, grass ragged along its eave, dark under it with cut grass heaped at the back (a roofless
  // fence round the elk read as a pen with no keeper)
  const ex0 = 3,
    ex1 = 29,
    eave = F + 11,
    ridge = F - 1,
    floor = F + 18;
  layer(p, (q) => {
    // the back wall of woven withies, in shadow
    q.rect(ex0 + 2, ridge + 2, ex1 - ex0 - 4, floor - ridge - 2, (x, y) => ((x + y * 2) % 5 === 0 ? FORGE_DIM[1] : y & 1 ? 0x1e1812 : FORGE_DIM[0]));
    // cut grass heaped inside
    q.ellipse(10, floor - 1, 5, 3, (x, y) => (y > floor ? null : (x * 3 + y) % 4 === 0 ? WEAVE[2] : WEAVE[1]));
    // the forked posts at its front corners
    for (const x of [ex0 + 1, ex1 - 2]) {
      q.rect(x, eave, 2, floor - eave + 1, B[2]);
      q.rect(x, eave, 1, floor - eave + 1, B[4]);
    }
  });
  layer(p, (q) => {
    q.poly(
      [
        [ex0 + 3, ridge],
        [ex1 - 3, ridge],
        [ex1 + 1, eave],
        [ex0 - 1, eave],
      ],
      (x, y) => {
        const t = (y - ridge) / (eave - ridge);
        // courses of turf, each lit on its upper edge and shadowed under, tufted
        const course = (y - ridge + Math.round(vnoise(x * 0.3, 7, 161) * 2)) % 4;
        let i = t < 0.25 ? 3 : t < 0.7 ? 2 : 1;
        if (course === 0) i++;
        if (course === 3) i--;
        if (x < ex0 + 2 + (y - ridge) * -0.33 + 2) i++;
        if (hash2(x, y, 162) < 0.1) i--;
        return TURF[Math.max(0, Math.min(4, i))];
      },
    );
    // the rafters' ends down its sides
    q.line(ex0 + 3, ridge, ex0 - 1, eave, WEAVE[3]);
    q.line(ex1 - 3, ridge, ex1 + 1, eave, WEAVE[2]);
    // its eave: the withy edge beam lit along its face, grass hanging ragged off it
    q.rect(ex0 - 1, eave, ex1 - ex0 + 3, 1, WEAVE[3]);
    q.rect(ex0 - 1, eave + 1, ex1 - ex0 + 3, 1, WEAVE[1]);
    for (let x = ex0; x <= ex1; x++) if (hash2(x, 0, 163) < 0.55) q.set(x, eave + 2, TURF[hash2(x, 1, 164) < 0.5 ? 1 : 2]);
  });
  // the far antler, behind the head
  const x0 = S / 2 - 7,
    y0 = F + 15;
  layer(p, (q) => antler(q, x0 + 19, y0, 0x6e6650, BONE[0], true));
  // a bull elk in profile, dark-maned, a team-dyed saddle cloth on its back: h ear, H head, E eye, M muzzle,
  // N neck, n mane, B coat, b belly, R pale rump, T cloth, L leg, F hoof
  const ROWS = [
    '...............h..h.....',
    '...............HHHH.....',
    '..............NHHEHH....',
    '.............NNNHHHHH...',
    '............nNNN..HHMM..',
    '...........nnNNN...MMM..',
    '.BBBBBBBBBnNNNNN........',
    'RBBBTTTTTTBNNNNN........',
    'RRBBTTTTTTBBNNN.........',
    'RRBBTTTTTTBBBBB.........',
    'RRBBBBBBBBBBBBB.........',
    '.Rbbbbbbbbbbbbb.........',
    '..LL.LL....LL.LL........',
    '..LL..L....LL..L........',
    '..L...L.....L..L........',
    '..L...L.....L..L........',
    '..F...F.....F..F........',
  ];
  layer(p, (q) => {
    q.stamp(x0, y0, ROWS, { h: ELK[1], H: ELK[3], E: INK, M: ELK[1], N: ELK[1], n: ELK[0], B: ELK[2], b: ELK[1], R: BONE[0], T: TK[2], L: ELK[1], F: B[0] });
    // lit back, brow and nose, the cloth's hem and fold
    for (let x = 1; x < 10; x++) q.set(x0 + x, y0 + 6, ELK[3]);
    for (let x = 15; x < 19; x++) q.set(x0 + x, y0 + 1, ELK[4]);
    q.set(x0 + 18, y0 + 3, ELK[4]);
    q.set(x0 + 19, y0 + 3, ELK[4]);
    for (let x = 4; x < 10; x++) q.set(x0 + x, y0 + 7, TK[4]);
    for (let x = 4; x < 10; x++) q.set(x0 + x, y0 + 9, TK[1]);
    for (let x = 2; x < 4; x++) q.set(x0 + x, y0 + 7, ELK[3]);
    q.set(x0 + 1, y0 + 7, BONE[1]);
  });
  // the near antler, over the head
  layer(p, (q) => antler(q, x0 + 16, y0, BONE[1], BONE[2]));
  layer(p, (q) => rail(q, 2, fr, S - 3, fr, S - 16));
  ribbon(p, S - 7, fr - 10, 5);
}

/** Dead wood gone grey and soft: the rot hall's log, told apart from the living bark of what grows in front of it. */
const ROT = [0x2a2620, 0x3e382e, 0x544c3e, 0x6c6250, 0x8a806a, 0xa49a82];
/** A treant's living bark: warmer and a good step lighter than the dead log behind it. */
const LIVE = [0x3a2c1e, 0x5a4430, 0x7a5e40, 0x9a7a54, 0xb4966a];

/** A bracket fungus shelved on bark at (x,y): a tan half-disc, lit on its lip, dark beneath. */
function shelf(q: Pix, x: number, y: number, w: number) {
  q.ellipse(x, y, w, 1.6, (xx, yy) => (yy > y ? null : 0x8a7650));
  q.rect(x - w + 1, y - 1, w * 2 - 1, 1, 0xb09a70);
  q.rect(x - w + 1, y + 1, w * 2 - 1, 1, ROT[0]);
}

/** The fallen trunk's bark: weathered brown, ridged (a cool grey read as a pipe), a step above the treant's. */
const LOG = [0x2c241b, 0x42362a, 0x5a4b3a, 0x74624c, 0x8e7a60, 0xa69276];
/** A treant's bark: dark living wood, a step warmer than the dead log behind it, lit hard on its left. */
const TREANT = [0x261c14, 0x3a2c20, 0x50402e, 0x6a5640, 0x8a7254];

/** A tuft of young leaf at (x,y), lit on its upper left, a dark underside. */
function tuft(q: Pix, x: number, y: number, r: number, seed: number) {
  q.ellipse(x, y, r, r * 0.8, (xx, yy, nx, ny) => {
    if (hash2(xx, yy, seed) < 0.18 && nx * nx + ny * ny > 0.5) return null;
    const l = -(nx + ny) * 1.2 + (hash2(xx, yy, seed + 1) - 0.5);
    return TREE[l > 0.9 ? 4 : l > 0.1 ? 3 : l > -0.7 ? 2 : 1];
  });
}

/** A limb of living bark along (x0,y0)→(x1,y1), `w` pixels thick, lit on its upper-left edge. */
function limb(q: Pix, x0: number, y0: number, x1: number, y1: number, w: number, ramp = TREANT) {
  for (let k = 0; k < w; k++) {
    const c = ramp[k === 0 ? 4 : k === w - 1 ? 1 : 2];
    if (Math.abs(x1 - x0) > Math.abs(y1 - y0)) q.line(x0, y0 + k, x1, y1 + k, c);
    else q.line(x0 + k, y0, x1 + k, y1, c);
  }
}

function rotGarden(p: Pix, F: number) {
  // the rot-wrights' hall: a great fallen trunk lying heavy on the earth, its bark ridged in long plates and
  // furrows, peeled to the pale wood in a patch, a branch stub on its back; its root plate torn up on end at the
  // left in a clod of earth, the other end snapped off in splinters; an arched door and a lit knot-hole, fungus
  // on its flank. Before it a young treant grows waist-deep out of a bed of rot: a dark trunk with a face, one
  // limb raised as a branch in leaf, the other sunk in the bed, a crown of twigs and leaf (a pale blob with a dot
  // face read as a potato man in a hot tub; a smooth grey log read as a pipe or a cannon)
  const top = F + 4,
    bot = F + 23,
    x0 = 9,
    end = 44;
  // the log's shadow on the earth, cast down and to the right
  for (let x = x0 + 1; x <= end + 2; x++)
    for (let y = bot - 1; y <= bot + 3; y++) {
      const dx = (x - (x0 + end + 3) / 2) / ((end - x0) / 2 + 2),
        dy = (y - bot - 0.5) / 3;
      if (dx * dx + dy * dy <= 1) p.set(x, y, 0x2a261c);
    }
  const brk = (y: number) => end - Math.round(Math.abs(Math.sin(y * 1.7)) * 3 + (y % 3 === 0 ? 2 : 0));
  // the log: a round-backed cylinder lit along its top, its bark in long ridged plates split by dark
  // furrows running its length, staggered cracks across them
  layer(p, (q) => {
    for (let y = top; y <= bot; y++) {
      const t = (y - top) / (bot - top);
      const pull = t < 0.15 ? 2 - Math.round(t * 10) : 0;
      for (let x = x0 + pull; x <= brk(y); x++) {
        let i = t < 0.1 ? 5 : t < 0.3 ? 4 : t < 0.55 ? 3 : t < 0.8 ? 2 : 1;
        // the furrows wander a little along the log; the row under each is a plate's lit lip
        const w = Math.round(vnoise(x * 0.12, y * 0.2, 131) * 2.4);
        const row = (y - top + w) % 5;
        if (row === 0) i -= 3;
        else if (row === 4) i -= 1;
        else if (row === 1) i = Math.min(5, i + 1);
        // cracks across the plates, staggered course by course
        if (row > 0 && (x + Math.floor((y - top + w) / 5) * 7) % 11 === 0) i -= 2;
        if (hash2(x, y, 132) < 0.06) i -= 1;
        q.set(x, y, LOG[Math.max(0, i)]);
      }
    }
    // a patch where the bark has sloughed off: pale bare wood, grained, rimmed in dark
    q.ellipse(29, top + 6, 4, 2.2, (x, y) => (y === top + 4 || x === 25 ? LOG[1] : (x + y) % 3 === 0 ? LOG[4] : 0xb4a888));
    // moss along its back in tufts
    for (let x = x0 + 2; x <= end - 4; x++) {
      const h = Math.floor(vnoise(x * 0.3, 1, 132) * 3.5);
      for (let y = top - 1; y < top + h - 1; y++) if (hash2(x, y, 133) < 0.75) q.set(x, y, VINE[hash2(x, y, 134) < 0.5 ? 2 : 3]);
    }
    // a broken branch stub on its back, angled up and back
    limb(q, 33, top + 1, 36, top - 4, 3, LOG);
    q.set(37, top - 5, LOG[5]);
  });
  // the snapped end: pale splintered heartwood in jagged teeth, the hollow dark inside
  layer(p, (q) => {
    for (let y = top + 1; y < bot; y++) {
      const x = brk(y);
      q.set(x, y, 0xb4a888);
      q.set(x - 1, y, y < top + 4 || y > bot - 3 ? LOG[4] : INK);
    }
    for (const [sx, sy, len] of [[end, top + 2, 3], [end - 1, top + 8, 2], [end, bot - 4, 3]] as const) q.line(sx, sy, sx + len, sy - 1, 0xb4a888);
  });
  // the near end sawn by age and rot to a face of growth rings round a dark heart, bark rimmed, moss
  // spilling over it (a torn-up root plate, a disc of radiating roots, read as a fan)
  layer(p, (q) => {
    const ex = x0 + 1,
      ey = (top + bot) / 2;
    q.ellipse(ex, ey, 4.5, (bot - top) / 2 + 0.5, (x, y, nx, ny) => {
      const d = Math.sqrt(nx * nx + ny * ny) + (hash2(x, y, 158) - 0.5) * 0.08;
      if (d > 0.82) return LOG[nx + ny < -0.3 ? 3 : 1];
      if (d < 0.22) return INK;
      if (d < 0.32) return LOG[1];
      return Math.floor(d * 11) % 2 ? 0xa69276 : 0x8e7a60;
    });
    // its lit rim on the upper left, a crack across the rings
    q.line(ex - 1, ey - 2, ex - 3, ey - 6, LOG[1]);
    for (let y = top; y < top + 4; y++) for (let x = ex - 3; x <= ex + 2; x++) if (q.has(x, y) && hash2(x, y, 159) < 0.6) q.set(x, y, VINE[hash2(x, y, 160) < 0.5 ? 2 : 3]);
    for (const [mx, my, len] of [[ex - 4, ey - 2, 4], [ex - 3, ey + 4, 3]] as const) for (let k = 0; k < len; k++) q.set(mx, my + k, k & 1 ? MOSS[1] : VINE[2]);
  });
  // earth heaped along the belly, with moss and grass, where it has lain for an age
  layer(p, (q) => {
    for (let x = x0 + 4; x <= end - 2; x++) {
      const h = 1 + Math.round(vnoise(x * 0.4, 3, 141) * 3);
      for (let y = bot - h + 1; y <= bot + 1; y++) q.set(x, y, y === bot - h + 1 ? (hash2(x, y, 142) < 0.5 ? MOSS[1] : VINE[2]) : hash2(x, y, 143) < 0.4 ? MOSS[0] : EARTH[1]);
      if (hash2(x, 0, 144) < 0.25) q.set(x, bot - h, VINE[3]);
    }
  });
  // an arched door cut in its side and a knot-hole window, both lit
  layer(p, (q) => {
    q.ellipse(17, bot - 1, 3, 8, INK);
    for (let y = bot; y < q.h; y++) for (let x = 0; x < q.w; x++) q.clear(x, y);
    q.rect(15, bot - 4, 5, 4, HEARTH[1]);
    q.set(17, bot - 5, HEARTH[2]);
    q.set(16, bot - 3, HEARTH[2]);
    q.ellipse(23, top + 9, 1.6, 1.6, INK);
    q.rect(23, top + 9, 1, 1, HEARTH[1]);
  }, false);
  // living roots grown round the door as its frame
  layer(p, (q) => hoop(q, 17, bot, 5, 10, 1.6, LIVE[3]));
  // fungus shelved in a cluster on its flank
  layer(p, (q) => {
    for (const [x, y, w] of [[38, top + 9, 2], [40, top + 13, 3]] as const) shelf(q, x, y, w);
  });
  // the bed: dark turned rot, furred with moss, the back half laid before the treant goes in
  const cx = 30,
    gy = F + 44;
  layer(p, (q) => {
    q.ellipse(cx - 1, gy - 1, 19, 6, (x, y) => (hash2(x >> 1, y, 135) < 0.3 ? MOSS[1] : vnoise(x * 0.5, y, 136) < 0.4 ? EARTH[0] : EARTH[1]));
  });
  // the treant's crown: twigs forking up off its head, in young leaf
  layer(p, (q) => {
    limb(q, cx - 2, F + 24, cx - 6, F + 16, 2);
    limb(q, cx, F + 23, cx + 1, F + 13, 2);
    limb(q, cx + 2, F + 24, cx + 6, F + 17, 2);
    // one ragged crown of young leaf over the twigs (a tuft on each read as lollipops)
    for (const [tx, ty, r, sd] of [[cx - 5, F + 15, 3, 151], [cx - 1, F + 12, 3.4, 152], [cx + 4, F + 13, 3.2, 153], [cx + 7, F + 16, 2.6, 156], [cx + 1, F + 16, 2.6, 157]] as const) tuft(q, tx, ty, r, sd);
  });
  // its right limb raised as a branch, bent at the elbow, twigs for fingers and a tuft of leaf; the left
  // reaching down heavy into the bed
  layer(p, (q) => {
    limb(q, cx + 5, F + 31, cx + 10, F + 29, 3);
    limb(q, cx + 9, F + 29, cx + 12, F + 22, 3);
    q.line(cx + 12, F + 22, cx + 11, F + 18, TREANT[3]);
    q.line(cx + 13, F + 22, cx + 16, F + 19, TREANT[3]);
    q.line(cx + 13, F + 23, cx + 16, F + 23, TREANT[2]);
    tuft(q, cx + 15, F + 18, 2.6, 154);
    limb(q, cx - 5, F + 31, cx - 9, F + 35, 3);
    limb(q, cx - 9, F + 35, cx - 13, gy - 3, 3);
    for (const [dx, dy] of [[-4, 0], [-3, 2], [-1, 2]] as const) q.line(cx - 13, gy - 2, cx - 13 + dx, gy - 2 + dy, TREANT[3]);
  });
  // the trunk: round, lit down its left, furrowed, a little wider at the waist
  layer(p, (q) => {
    for (let y = F + 22; y <= gy; y++) {
      const hw = y < F + 24 ? 4 : y < F + 31 ? 5 : 5 + Math.round(((y - F - 31) / (gy - F - 31)) * 2.5);
      const lean = Math.round((y - gy) * 0.05);
      for (let x = cx - hw + lean; x <= cx + hw + lean; x++) {
        const u = (x - (cx - hw + lean)) / (2 * hw);
        let i = u < 0.15 ? 4 : u < 0.45 ? 3 : u < 0.75 ? 2 : 1;
        // long furrows down the bark
        if ((x - lean + Math.round(vnoise(x * 0.3, y * 0.15, 155) * 2)) % 3 === 0 && u > 0.1 && u < 0.95) i -= 1;
        q.set(x, y, TREANT[Math.max(0, i)]);
      }
    }
  });
  // the face, cut into the bark: a heavy brow lit along its top, deep sockets with a cold light far in, a
  // knotted nose, a mouth split like a crack, a beard of moss
  layer(p, (q) => {
    const fy = F + 25,
      fx = cx - 1;
    q.line(fx - 3, fy, fx + 3, fy, TREANT[4]);
    q.line(fx - 3, fy + 1, fx + 3, fy + 1, TREANT[1]);
    for (const ex of [fx - 3, fx + 2]) {
      q.rect(ex, fy + 2, 2, 2, INK);
      q.set(ex + (ex < fx ? 1 : 0), fy + 2, WISP[2]);
    }
    q.rect(fx, fy + 2, 1, 3, TREANT[4]);
    q.set(fx + 1, fy + 2, TREANT[2]);
    q.set(fx + 1, fy + 4, TREANT[0]);
    q.line(fx - 2, fy + 6, fx + 2, fy + 6, INK);
    q.set(fx + 3, fy + 5, INK);
    for (const [mx, len] of [[fx - 2, 3], [fx - 1, 4], [fx, 5], [fx + 1, 4], [fx + 2, 2]] as const)
      for (let k = 0; k < len; k++) q.set(mx, fy + 7 + k, k === 0 ? VINE[3] : (mx + k) & 1 ? MOSS[1] : VINE[2]);
  }, false);
  // the bed's near lip, heaped over the treant's waist and hand: it is half grown out of the ground
  layer(p, (q) => {
    q.ellipse(cx - 1, gy + 1, 20, 5, (x, y) => {
      const lip = gy - 2 - Math.round(vnoise(x * 0.4, 5, 145) * 2);
      if (y < lip) return null;
      if (y === lip) return hash2(x, y, 146) < 0.5 ? MOSS[1] : VINE[2];
      return y > gy + 3 ? 0x2e2418 : hash2(x >> 1, y, 147) < 0.3 ? MOSS[0] : vnoise(x * 0.5, y, 136) < 0.45 ? EARTH[0] : EARTH[1];
    });
    // roots of the treant rising through the lip
    for (const rx of [cx - 15, cx - 5, cx + 7, cx + 13]) {
      q.line(rx, gy - 3, rx + (rx < cx ? -1 : 1), gy + 1, TREANT[2]);
      q.set(rx, gy - 3, TREANT[4]);
    }
  });
  // fungus fruiting round the bed and the log's foot, a pale cap or two
  layer(p, (q) => {
    for (const [x, base, h, c] of [[11, bot + 6, 3, 0x8a6a86], [7, bot + 9, 2, BONE[1]], [13, gy + 3, 3, 0x8a6a86], [45, gy, 3, BONE[1]], [21, gy + 5, 2, 0x8a6a86]] as const) {
      q.rect(x, base - h, 1, h, BONE[0]);
      q.ellipse(x + 0.5, base - h, 2.5, 1.5, c);
      q.set(x - 1, base - h - 1, c === BONE[1] ? BONE[2] : 0xa888a4);
    }
  });
  for (const [x, y] of [[5, bot + 4], [44, gy + 3], [26, gy + 4]]) {
    p.set(x, y, WISP[2]);
    p.set(x + 1, y, WISP[1]);
  }
  ribbon(p, 39, top + 1, 6);
  sporePuff(p, 12, bot + 2);
}

/** Moonlight pooled in the well: the wisp ramp run up to a near-white core. */
const MOON = [0x4e6a3a, 0x6a8a4a, 0x9ec070, 0xd4ec9a, 0xeef8d0];
/** The Moonwell's dark water, deep → its faint silver-cyan rim (grey enough never to be taken for team cloth). */
const POOL = [0x161e22, 0x26343a, 0x5e7e7e, 0x8cb0ac];
/** The moon on the water, lit core and edge. */
const MOON_LIGHT = [0xf0f4ea, 0xc8d4cc];

function moonwell(p: Pix, F: number, S: number) {
  // the Circle: a ring of tall standing stones round a raised well-head brimming with pale light, the
  // back stones linked by sagging garlands of woven withy and leaf hung with wisp-lanterns (two trees in
  // an arch over a pool read as a swing set; stones round a puddle read as props on dirt)
  const cx = S / 2,
    cy = F + 24,
    rx = 20,
    ry = 12;
  const at = (deg: number): [number, number] => {
    const a = (deg * Math.PI) / 180;
    return [Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry)];
  };
  // the back half of the ring, tallest at the back
  const back: [number, number][] = [];
  for (const [deg, h] of [[180, 18], [225, 22], [270, 19], [315, 22], [0, 18]] as const) {
    const [x, gy] = at(deg);
    menhir(p, x - 3, gy, 6, h, 160 + deg, HOLY, 0.04);
    back.push([x, gy - h + 2]);
  }
  // garlands sagging from stone to stone
  layer(p, (q) => {
    for (let i = 0; i + 1 < back.length; i++) {
      const [x0, y0] = back[i],
        [x1, y1] = back[i + 1];
      for (let x = x0; x <= x1; x++) {
        const t = (x - x0) / (x1 - x0);
        const y = Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 5);
        q.set(x, y, WEAVE[3]);
        q.set(x, y + 1, WEAVE[1]);
        if (hash2(x, i, 165) < 0.55) q.set(x, y - 1, VINE[3]);
        if (hash2(x, i, 166) < 0.3) q.set(x, y + 2, VINE[2]);
      }
    }
  });
  for (let i = 0; i + 1 < back.length; i++) {
    const [x0, y0] = back[i],
      [x1, y1] = back[i + 1];
    wisp(p, Math.round((x0 + x1) / 2), Math.round((y0 + y1) / 2 + 8));
  }
  // the well-head: a low drum of coursed stone holding a dark pool, the moon lying pale on the water and a faint
  // silver-cyan light round its rim (a pale coping brimming with pale light read as an empty bathtub)
  const wy = cy - 1;
  layer(p, (q) => {
    q.rect(cx - 9, wy, 19, 6, HOLY[2]);
    q.ellipse(cx + 0.5, wy + 6, 9.5, 3, HOLY[2]);
    shade(q, HOLY, 167, 0.2);
    for (let y = wy; y < wy + 8; y++)
      for (let x = cx - 9; x <= cx + 10; x++) if (q.has(x, y) && ((y - wy) % 3 === 2 || (x + ((y - wy) / 3 | 0) * 3) % 6 === 0)) q.set(x, y, HOLY[0]);
    // the coping, lit at the back, in shade at the front lip
    q.ellipse(cx + 0.5, wy, 10, 3.6, (_x, y) => (y < wy ? HOLY[3] : HOLY[1]));
    // the pool: near-black water, the rim glowing faintly where it meets the stone
    q.ellipse(cx + 0.5, wy, 8.5, 2.8, (x, y, nx, ny) => {
      const d = nx * nx + ny * ny;
      return d > 0.72 ? (ny < 0 ? POOL[3] : POOL[2]) : hash2(x, y, 169) < 0.12 ? POOL[1] : POOL[0];
    });
    // the moon's reflection, a pale disc broken by a ripple
    q.ellipse(cx - 2.5, wy - 0.5, 2.6, 1.3, MOON_LIGHT[1]);
    q.rect(cx - 4, wy - 1, 3, 1, MOON_LIGHT[0]);
    q.rect(cx - 2, wy + 1, 3, 1, POOL[1]);
  });
  // faint motes of silver rising off the water
  for (const [x, y] of [[cx - 5, wy - 4], [cx + 3, wy - 6], [cx - 1, wy - 9], [cx + 5, wy - 3], [cx - 3, wy - 13]] as const) p.set(x, y, MOON_LIGHT[1]);
  // the near stones, shorter, so the well stays in view
  for (const [deg, h] of [[140, 11], [40, 11]] as const) {
    const [x, gy] = at(deg);
    menhir(p, x - 3, gy, 6, h, 160 + deg, HOLY, 0.04);
  }
  ribbon(p, back[1][0] + 2, back[1][1] + 6, 6);
}

/**
 * The Moss Drake's hide, a dark lichen-grey: as the old light moss it melted into a green blob under the grade,
 * and as dark green the grade crushed it black. Rim-lit in pale lichen along its brow and back.
 */
const DRAKE = [0x2e2e24, 0x45453a, 0x5e5e4c, 0x7a7a62];
const DRAKE_RIM = 0xd4dcac;
/** The wings' skin, a dry leaf-olive a step lighter than the hide, so the head and the finger-bones show against it. */
const MEMBRANE = [0x6e6c4a, 0x8c8862, 0xaaa47c];

/** A tapering horn along a quadratic curve from (x0,y0) via (x1,y1) to its tip at (x2,y2), `w` thick at the base. */
function hornStroke(q: Pix, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w: number) {
  for (let t = 0; t <= 1; t += 0.05) {
    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * x1 + t * t * x2,
      y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * y1 + t * t * y2,
      r = Math.max(0.5, (w / 2) * (1 - t * 0.8));
    q.ellipse(x, y, r, r, (_x, _y, _nx, ny) => (ny < -0.2 ? BONE[2] : ny > 0.4 ? BONE[0] : BONE[1]));
  }
}

type Pt = [number, number];

/**
 * A drake's wing spread from the shoulder: skin stretched between finger-bones from the wrist to each tip,
 * its trailing edge scalloped between them, the arm along the leading edge lit (a solid dark leaf read as a
 * crow's wing).
 */
function drakeWing(q: Pix, sh: Pt, wr: Pt, tips: Pt[], root: Pt) {
  const pts: Pt[] = [sh, wr, tips[0]];
  for (let i = 1; i < tips.length; i++) {
    const [ax, ay] = tips[i - 1],
      [bx, by] = tips[i];
    pts.push([Math.round((ax + bx) / 2 + (wr[0] - (ax + bx) / 2) * 0.35), Math.round((ay + by) / 2 + (wr[1] - (ay + by) / 2) * 0.35)], tips[i]);
  }
  pts.push(root);
  q.poly(pts, (x, y) => {
    const d = Math.hypot(x - wr[0], y - wr[1]);
    return MEMBRANE[d < 6 ? 2 : hash2(x >> 1, y >> 1, 121) < 0.3 ? 0 : 1];
  });
  for (const t of tips) {
    q.line(wr[0], wr[1], t[0], t[1], DRAKE[0]);
    q.line(wr[0], wr[1] + 1, t[0], t[1] + 1, DRAKE[1]);
  }
  // the arm: a thick dark bone from shoulder to wrist, lit along its top, a hooked claw at the wrist
  for (let k = 0; k < 3; k++) q.line(sh[0], sh[1] + k - 1, wr[0], wr[1] + k - 1, k === 0 ? DRAKE_RIM : DRAKE[k]);
  q.line(wr[0], wr[1], tips[0][0], tips[0][1], DRAKE[1]);
  q.line(wr[0], wr[1] - 1, tips[0][0], tips[0][1] - 1, DRAKE_RIM);
  q.set(wr[0], wr[1] - 2, BONE[2]);
}

function drakeHollow(p: Pix, F: number, S: number) {
  mat(p, F, S, 111);
  // a vast hollow stump broken off high, a Moss Drake roosting in it: a dark coiled back heaped over the rim,
  // both wings spread wide, and its horned head reared on a short thick neck, rim-lit pale along its upper left
  // with one cold lit eye (curled flat on the rim it read as a mossy blob; with one leaf-wing, as a crow)
  const cx = S / 2;
  trunk(p, cx, F + S - 6, F - 4, 26, 13);
  layer(p, (q) => {
    q.ellipse(cx, F - 4, 13, 4, B[1]);
    q.ellipse(cx, F - 4, 9, 2, INK);
    for (let i = 0; i < 18; i++) q.line(cx - 14 + i * 1.6, F - 8 + (i % 3), cx - 12 + i * 1.5, F - 2, i & 1 ? B[3] : B[2]);
  });
  layer(p, (q) => {
    q.ellipse(cx, F + S - 9, 5, 7, INK);
    for (let y = F + S - 6; y < q.h; y++) for (let x = 0; x < q.w; x++) q.clear(x, y);
    q.rect(cx - 1, F + S - 8, 2, 2, HEARTH[1]);
  }, false);
  // the wings spread wide behind it, the far one first
  layer(p, (q) => drakeWing(q, [cx + 5, F - 8], [cx + 11, F - 21], [[cx + 23, F - 29], [cx + 23, F - 17], [cx + 17, F - 8]], [cx + 8, F - 5]));
  layer(p, (q) => drakeWing(q, [cx - 2, F - 9], [cx - 7, F - 24], [[cx - 22, F - 29], [cx - 23, F - 21], [cx - 16, F - 16]], [cx - 3, F - 12]));
  // curled in the hollow: the dark back heaped above the rim, rim-lit, a ridge of pale spines along it
  layer(p, (q) => {
    q.ellipse(cx + 2, F - 6, 11, 6, (x, y) => (y > F - 3 ? null : DRAKE[2]));
    shade(q, DRAKE, 118, 0.2);
    const m = q.clone();
    for (let x = 0; x < q.w; x++) for (let y = 0; y < q.h; y++) if (m.has(x, y) && !m.has(x, y - 1) && x < cx + 9) q.set(x, y, DRAKE_RIM);
    for (let x = cx + 3; x <= cx + 10; x += 3) {
      let y = F - 14;
      while (y < F && !m.has(x, y)) y++;
      q.set(x, y - 1, BONE[1]);
      q.set(x, y - 2, BONE[2]);
    }
  });
  // the rim's near lip over the coil
  layer(p, (q) => {
    q.ellipse(cx, F - 4, 13, 4, (x, y) => (y < F - 3 ? null : B[2]));
    for (let x = cx - 12; x <= cx + 12; x++) if (q.has(x, F - 3)) q.set(x, F - 3, x < cx ? B[4] : B[3]);
  });
  // the tail hanging over the rim down the left of the bark, a leaf at its tip
  layer(p, (q) => {
    q.line(cx - 6, F - 2, cx - 8, F + 6, DRAKE[3]);
    q.line(cx - 5, F - 2, cx - 7, F + 6, DRAKE[1]);
    q.line(cx - 8, F + 6, cx - 6, F + 13, DRAKE[3]);
    q.line(cx - 7, F + 6, cx - 5, F + 13, DRAKE[1]);
    q.ellipse(cx - 5, F + 16, 2, 3, MEMBRANE[1]);
    q.line(cx - 5, F + 14, cx - 5, F + 18, DRAKE_RIM);
  });
  // the head in profile on a short thick neck rising out of the coil, facing out over the left of the rim,
  // blunt-snouted (a tapered one read as a beak)
  const X = cx - 5,
    Y = F - 17;
  layer(p, (q) => {
    for (let t = 0; t <= 1; t += 0.05) {
      const x = (1 - t) * (1 - t) * (cx + 1) + 2 * (1 - t) * t * (cx - 1) + t * t * (X + 1),
        y = (1 - t) * (1 - t) * (F - 5) + 2 * (1 - t) * t * (F - 8) + t * t * (Y + 6),
        r = 4.4 - 1.2 * t;
      q.ellipse(x, y, r, r, (_x, _y, nx, ny) => (nx < -0.55 && ny < 0.3 ? DRAKE_RIM : nx > 0.4 ? DRAKE[0] : nx < -0.1 ? DRAKE[2] : DRAKE[1]));
    }
  });
  layer(p, (q) => {
    hornStroke(q, X - 1, Y + 1, X + 6, Y - 4, X + 12, Y - 3, 4.2);
    hornStroke(q, X - 4, Y + 1, X - 3, Y - 5, X + 2, Y - 8, 3.4);
  });
  layer(p, (q) => {
    q.poly([[X + 3, Y + 4], [X + 1, Y], [X - 4, Y - 1], [X - 8, Y + 1], [X - 12, Y + 2], [X - 15, Y + 3], [X - 15, Y + 7], [X - 13, Y + 9], [X - 7, Y + 9], [X, Y + 10], [X + 3, Y + 8]], DRAKE[1]);
    const m = q.clone();
    for (let y = Y - 2; y < Y + 12; y++)
      for (let x = X - 16; x < X + 5; x++) {
        if (!m.has(x, y)) continue;
        // lit along the brow and the snout's top, and down its upper-left edge
        q.set(x, y, !m.has(x, y - 1) || (!m.has(x - 1, y) && y < Y + 6) ? DRAKE_RIM : !m.has(x, y - 2) ? DRAKE[3] : y > Y + 7 ? DRAKE[0] : x < X - 8 ? DRAKE[2] : DRAKE[1]);
      }
    // the mouth, a fang over it, a nostril
    q.line(X - 14, Y + 6, X - 4, Y + 7, INK);
    q.set(X - 12, Y + 7, BONE[2]);
    q.set(X - 8, Y + 8, BONE[2]);
    q.set(X - 12, Y + 3, INK);
    // the brow over one cold lit eye
    q.line(X - 7, Y + 1, X - 2, Y + 1, DRAKE[3]);
    q.rect(X - 6, Y + 2, 3, 2, INK);
    q.set(X - 6, Y + 2, WISP[2]);
    q.set(X - 5, Y + 2, WISP[2]);
    q.set(X - 5, Y + 3, WISP[1]);
  });
  ribbon(p, cx - 12, F + 9, 7);
}

/** The ward's living thorn-wood: a step lighter and warmer than standing bark, or the spire read as a burnt stump. */
const WARD = [0x2a2019, 0x403226, 0x584634, 0x745e44, 0x907656];

function briarWard(p: Pix, F: number, S: number) {
  // a watch-spire of living thorn-wood, three stems braided as they rise from spread roots, a briar vine in
  // leaf spiralling up it, a woven fighting-platform near its top behind a palisade of sharpened stakes, its
  // great thorns and crown tipped with cold light (a dark spire over a ring of rubble read as a burnt stump)
  const cx = S / 2,
    pY = F - 16,
    gy = F + S - 4,
    top = pY + 2;
  const hw = (y: number) => {
    const t = (y - top) / (gy - top);
    return 3 + t * 2.5 + (t > 0.72 ? ((t - 0.72) / 0.28) ** 2 * 4 : 0);
  };
  const stakes = (front: boolean) =>
    layer(p, (q) => {
      for (let x = cx - 10; x <= cx + 10; x += 3) {
        const d = Math.abs(x - cx) / 11;
        const y = pY - Math.round((front ? 1 : -1) * Math.sqrt(1 - d * d) * 2);
        const h = front ? 5 : 7;
        q.rect(x, y - h, 2, h, front ? WEAVE[3] : WEAVE[2]);
        q.set(x + 1, y - h, WEAVE[1]);
        q.set(x, y - h - 1, BONE[2]);
      }
    });
  // the ground it grips: a low mound of turned earth and moss, smooth, two stones in it
  layer(p, (q) => {
    q.ellipse(cx, gy, 14, 3, (x, y) => (y < gy - 1 ? (vnoise(x * 0.3, y, 126) < 0.5 ? MOSS[1] : VINE[2]) : vnoise(x * 0.3, y, 127) < 0.45 ? EARTH[0] : EARTH[1]));
    // roots reaching out across it
    for (const sd of [-1, 1]) {
      q.line(cx + sd * 6, gy - 1, cx + sd * 12, gy + 1, WARD[3]);
      q.line(cx + sd * 6, gy, cx + sd * 11, gy + 2, WARD[1]);
    }
    for (const [sx, sy, r] of [[cx - 12, gy - 1, 1.6], [cx + 11, gy + 1, 1.4]] as const) q.ellipse(sx, sy, r + 0.5, r, (x, y) => (x < sx && y < sy ? STONE[3] : y > sy ? STONE[1] : STONE[2]));
  });
  stakes(false);
  // the spire: a trunk lit down its left, its three stems braided (seams twisting round it), roots flared
  // into the mound; braces up under the platform and great thorns jutting off it
  layer(p, (q) => {
    for (let y = top; y <= gy; y++) {
      const h = hw(y);
      for (let x = Math.round(cx - h); x <= Math.round(cx + h); x++) {
        const u = (x - (cx - h)) / (2 * h);
        let i = u < 0.18 ? 4 : u < 0.45 ? 3 : u < 0.75 ? 2 : 1;
        // long furrows down the bark, wandering
        if ((x + Math.round(vnoise(x * 0.4, y * 0.12, 128) * 3)) % 3 === 0 && u > 0.1 && u < 0.92) i--;
        q.set(x, y, WARD[Math.max(0, i)]);
      }
    }
    for (const sd of [-1, 1]) {
      q.line(cx + sd * 2, pY + 10, cx + sd * 10, pY + 1, WARD[3]);
      q.line(cx + sd * 2, pY + 11, cx + sd * 10, pY + 2, WARD[1]);
    }
    for (let k = 0; k < 4; k++) {
      const y = pY + 14 + k * 7,
        side = k & 1 ? 1 : -1;
      const x0 = Math.round(cx + side * hw(y));
      const len = 3 + (k % 2);
      q.line(x0, y, x0 + side * len, y - Math.ceil(len / 2), WARD[3]);
      q.line(x0, y + 1, x0 + side * len, y - Math.ceil(len / 2) + 1, WARD[1]);
      q.set(x0 + side * len, y - Math.ceil(len / 2), BONE[1]);
    }
  });
  // the briar vine spiralling up it: a lit cane where it crosses the front, thorns off it, leaves along it,
  // a few lit from within by the ward's cold light
  layer(p, (q) => {
    for (let y = pY + 6; y <= gy - 2; y++) {
      const a = y * 0.38 + 1;
      if (Math.cos(a) < -0.15) continue;
      const x = Math.round(cx + Math.sin(a) * (hw(y) + 0.5));
      q.set(x, y, VINE[Math.sin(a) < 0.3 ? 4 : 3]);
      q.set(x + 1, y, VINE[2]);
      q.set(x, y + 1, VINE[1]);
      if (y % 4 === 0) q.set(x + (Math.sin(a) < 0 ? -1 : 2), y - 1, THORN_HI);
    }
  });
  layer(p, (q) => {
    let n = 0;
    for (let y = pY + 13; y <= gy - 4; y += 4) {
      const a = y * 0.38 + 1;
      if (Math.cos(a) < 0.2) continue;
      const x = Math.round(cx + Math.sin(a) * (hw(y) + 0.5)) + (n & 1 ? 2 : -2);
      const lit = n % 3 === 1;
      q.set(x, y, lit ? WISP[2] : TREE[4]);
      q.set(x + 1, y, lit ? WISP[1] : TREE[3]);
      q.set(x - 1, y + 1, lit ? WISP[1] : TREE[3]);
      q.set(x, y + 1, lit ? WISP[1] : TREE[2]);
      q.set(x + 1, y + 1, lit ? WISP[0] : TREE[1]);
      q.set(x, y + 2, TREE[1]);
      n++;
    }
  });
  // the cold eye in its hollow below the platform
  layer(p, (q) => {
    q.ellipse(cx, pY + 8, 2.5, 3, INK);
    q.rect(cx - 1, pY + 7, 2, 2, WISP[1]);
    q.set(cx, pY + 7, WISP[2]);
  }, false);
  // the platform: a woven deck, the palisade's back stakes behind the spire's crown, the front ones over it
  layer(p, (q) => {
    q.ellipse(cx, pY, 12, 3.5, WEAVE[2]);
    shade(q, WEAVE, 122, 0.2);
    for (let x = cx - 12; x <= cx + 12; x++) for (let y = pY - 3; y <= pY + 3; y++) if (q.has(x, y) && (x + y * 2) % 4 === 0) q.set(x, y, WEAVE[1]);
  });
  stakes(true);
  // the spire's crown above the deck: a fan of thorns, each tipped with cold light
  layer(p, (q) => {
    for (const [dx, dy] of [[-5, -10], [-2, -13], [2, -13], [5, -10]] as const) {
      q.line(cx + (dx < 0 ? -1 : 1), pY - 4, cx + dx + (dx < 0 ? 1 : -1), pY - 5 + dy + 1, WARD[3]);
    }
  });
  for (const [dx, dy] of [[-5, -10], [-2, -13], [2, -13], [5, -10]] as const) {
    p.set(cx + dx, pY - 6 + dy, WISP[2]);
    p.set(cx + dx + (dx < 0 ? 1 : -1), pY - 5 + dy, WISP[1]);
  }
  // the owner's banner hangs from the deck's edge
  ribbon(p, cx + 7, pY + 3, 6);
}

function stoneCircle(p: Pix, F: number, S: number) {
  // a henge seen in depth: a ring of standing stones round a stone altar, a trilithon at the back as
  // its gate, cold runes lit on the stones and the altar, its light rising (four stones in a line
  // read as a fence or a table)
  const cx = S / 2,
    cy = F + 20,
    rx = 20,
    ry = 11;
  const at = (deg: number): [number, number] => {
    const a = (deg * Math.PI) / 180;
    return [Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry)];
  };
  const rune = (x: number, y: number) => {
    p.set(x, y, WISP[2]);
    p.set(x, y + 1, WISP[1]);
    p.set(x + 1, y + 2, WISP[1]);
  };
  // the back of the ring, tallest at the back
  for (const [deg, h] of [[200, 17], [228, 21], [312, 21], [340, 17]] as const) {
    const [x, gy] = at(deg);
    menhir(p, x - 3, gy, 6, h, 150 + deg, HOLY, 0.05);
    if (deg === 228 || deg === 312) rune(x, gy - h + 6);
  }
  // the trilithon: two uprights and a lintel across them
  const ty = cy - ry + 1;
  menhir(p, cx - 8, ty, 6, 25, 143, HOLY, 0.05);
  menhir(p, cx + 3, ty, 6, 25, 144, HOLY, 0.05);
  layer(p, (q) => {
    q.rect(cx - 10, ty - 29, 21, 5, HOLY[2]);
    shade(q, HOLY, 147, 0.3);
    q.rect(cx - 9, ty - 29, 19, 1, HOLY[3]);
  });
  // the altar: a slab on two footstones, its rune lit, the light rising off it
  layer(p, (q) => {
    q.rect(cx - 5, cy - 1, 3, 4, HOLY[1]);
    q.rect(cx + 3, cy - 1, 3, 4, HOLY[0]);
    q.rect(cx - 7, cy - 4, 15, 4, HOLY[2]);
    shade(q, HOLY, 149, 0.2);
    q.rect(cx - 7, cy - 4, 15, 1, HOLY[3]);
  });
  p.rect(cx - 2, cy - 3, 5, 1, WISP[2]);
  p.rect(cx - 1, cy - 2, 3, 1, WISP[1]);
  for (const [x, len] of [[cx - 2, 7], [cx, 12], [cx + 2, 8]] as const)
    for (let k = 0; k < len; k++) if (k % 3 !== 2) p.set(x, cy - 6 - k, k < len / 2 ? WISP[2] : WISP[1]);
  // the sides and the near stones, shorter, so the altar stays in view
  for (const [deg, h] of [[165, 14], [15, 14], [125, 9], [55, 9], [90, 6]] as const) {
    const [x, gy] = at(deg);
    menhir(p, x - 3, gy, deg === 90 ? 5 : 6, h, 150 + deg, HOLY, 0.05);
    if (deg === 165) rune(x - 1, gy - h + 5);
  }
  ribbon(p, cx - 2, ty - 24, 5);
}

/** The bower's leaf: lighter again than low growth, or under the grade the arbour sank to a dark mound. */
const VINE = [0x3a4c2c, 0x50663a, 0x6a824a, 0x86a05c, 0xa2b874];

/** A hanging bunch of bilberries, its top at (x,y). */
function bunch(p: Pix, x: number, y: number) {
  berries(p, x, y);
  berries(p, x + 1, y + 2);
  p.set(x - 1, y + 2, BERRY[2]);
  p.set(x, y + 3, BERRY[1]);
}

function berryBower(p: Pix, F: number, S: number) {
  // a garden arbour of woven withies: a pale near hoop lit on its left, a second behind it for depth,
  // a roof of bilberry leaf along its crown, canes hanging into the open middle heavy with fruit, the
  // pick in baskets at its foot (filled with lattice and leaf, it read as a dark dome)
  const fx = 15,
    fb = F + 29,
    frx = 13,
    fry = 25;
  const crownY = (x: number, cx: number, base: number) => base - Math.round(fry * Math.sqrt(Math.max(0, 1 - ((x - cx) / frx) ** 2)));
  // the far hoop, a step up and over, in its own shade
  layer(p, (q) => {
    hoop(q, fx + 3, fb - 4, frx, fry, 2, WEAVE[2]);
    for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) if (q.has(x, y) && (x + y * 2) % 4 === 0) q.set(x, y, WEAVE[1]);
  });
  // the leaf roof between the hoops
  for (const [x, y, r] of [[7, F + 3, 5], [16, F - 3, 5], [25, F + 2, 5]] as const) canopy(p, x, y, r + 2, r, 154 + x, VINE);
  canopy(p, 3, F + 17, 3, 4, 160, VINE);
  canopy(p, 29, F + 14, 3, 4, 161, VINE);
  // canes hanging from the crown into the opening, fruiting
  const hang: [number, number][] = [[8, 9], [12, 13], [17, 9], [21, 12]];
  layer(p, (q) => {
    for (const [x, len] of hang) {
      const y0 = crownY(x, fx, fb) + 2;
      for (let k = 0; k < len; k++) q.set(x + (k % 4 === 3 ? 1 : 0), y0 + k, k & 1 ? VINE[2] : VINE[3]);
      q.set(x - 1, y0 + 3, VINE[4]);
      q.set(x + 1, y0 + 6, VINE[3]);
    }
  }, false);
  for (const [x, len] of hang) bunch(p, x, crownY(x, fx, fb) + len);
  // the near hoop, plaited, lit on its left
  layer(p, (q) => {
    hoop(q, fx, fb + 1, frx, fry, 3, WEAVE[3]);
    const m = q.clone();
    for (let y = 0; y < q.h; y++)
      for (let x = 0; x < q.w; x++) {
        if (!m.has(x, y)) continue;
        const outer = !m.has(x - 1, y) || !m.has(x, y - 1);
        let c = x < fx ? (outer ? WEAVE[4] : WEAVE[3]) : outer ? WEAVE[3] : WEAVE[2];
        if ((x + y * 2) % 5 === 0) c = WEAVE[1];
        q.set(x, y, c);
      }
  });
  // fruit on the roof, leaf climbing the legs
  for (const [x, y] of [[6, F], [13, F - 4], [19, F - 1], [25, F + 1]]) bunch(p, x, y);
  bunch(p, 1, F + 15);
  bunch(p, 29, F + 12);
  basket(p, 7, F + 31, 1);
  basket(p, 16, F + 31, 2);
  ribbon(p, 23, F + 8, 4);
  feedsFour(p, S - 9, F + 30);
}

/** A sacred tree's leaf, silvered and pale, and its silver bark, so a grove is never taken for a tree of the wood. */
const SACRED = [0x64764e, 0x849a68, 0xa6ba84, 0xc4d4a2, 0xdee8c0];
/** Its bark a warm pale ash, furrowed (a cool grey trunk read as a stone pillar). */
const ASH = [0x3c3226, 0x5a4b3a, 0x7a6850, 0x988468, 0xb4a084];

function grove(p: Pix, F: number, S: number) {
  // a pale silver-barked sacred tree, its broad crown in blossom and hung with wisp-lanterns, and at its
  // roots a shrine: a ring of small standing stones round a hollow brimming with cold light (a pale
  // crown on a trunk over a few pebbles was taken for a tree of the wood)
  const cx = S / 2,
    gy = F + 22;
  // a ring of low flat stones (upright ones round the hollow read as teeth)
  const ring = (front: boolean) => {
    for (const deg of [200, 240, 300, 340, 20, 60, 120, 160]) {
      const a = (deg * Math.PI) / 180;
      if (Math.sin(a) > 0 !== front) continue;
      const x = Math.round(cx + Math.cos(a) * 13),
        y = Math.round(gy + 1 + Math.sin(a) * 5);
      layer(p, (q) => {
        q.ellipse(x, y - 1, 3.2, 1.4, HOLY[2]);
        shade(q, HOLY, 176 + deg, 0.2);
      });
      if (!front) p.set(x, y - 3, WISP[2]);
    }
  };
  ring(false);
  // the light pooled inside the ring
  layer(p, (q) => q.ellipse(cx, gy + 1, 10, 3.5, (x, y, nx, ny) => (nx * nx + ny * ny < 0.4 ? MOON[2] : hash2(x, y, 170) < 0.5 ? MOON[1] : MOON[0])), false);
  layer(p, (q) => {
    for (const sd of [-1, 1])
      for (const [dx, dy] of [[9, 2], [6, 3]] as const) {
        q.line(cx + sd * 3, gy - 4, cx + sd * dx, gy + dy, ASH[2]);
        q.line(cx + sd * 3, gy - 3, cx + sd * dx, gy + dy + 1, ASH[1]);
      }
  });
  // a short trunk forking into three thick limbs under the crown, so it reads as a tree and never a pillar
  trunk(p, cx, gy, F + 1, 7, 171, ASH);
  layer(p, (q) => {
    for (const [x1, y1] of [[cx - 10, F - 12], [cx + 1, F - 17], [cx + 10, F - 13]] as const)
      for (let k = -1; k <= 1; k++) q.line(cx + k * 2, F + 4, x1 + k, y1, k < 0 ? ASH[3] : k > 0 ? ASH[1] : ASH[2]);
  });
  // the bark furrowed in a net of diagonal ridges
  for (let y = F + 7; y < gy - 1; y++)
    for (let x = cx - 4; x <= cx + 4; x++)
      if (ASH.includes(p.col(x, y)) && ASH.includes(p.col(x - 1, y)) && ASH.includes(p.col(x + 1, y)) && ((x + y) % 5 === 0 || (x - y + 40) % 7 === 0)) p.set(x, y, ASH[0]);
  canopy(p, cx - 9, F - 13, 8, 6, 173, SACRED);
  canopy(p, cx + 9, F - 14, 8, 6, 174, SACRED);
  canopy(p, cx + 1, F - 19, 11, 6, 172, SACRED);
  canopy(p, cx - 5, F - 23, 6, 4, 175, SACRED);
  canopy(p, cx + 7, F - 22, 5, 4, 176, SACRED);
  // blossom all through the crown
  for (let y = 0; y < F - 6; y++)
    for (let x = 0; x < S; x++) {
      if (!SACRED.includes(p.col(x, y)) || !SACRED.includes(p.col(x + 1, y + 1))) continue;
      if (hash2(x, y, 177) < 0.06) {
        p.set(x, y, 0xe8e4d4);
        p.set(x + 1, y + 1, SACRED[1]);
      }
    }
  // tendrils hanging from the crown's edge
  layer(p, (q) => {
    for (const [x, y, n] of [[3, F - 12, 6], [8, F - 10, 4], [S - 4, F - 13, 7], [S - 9, F - 10, 4]] as const) for (let k = 0; k < n; k++) q.set(x + (k % 3 === 2 ? 1 : 0), y + k, SACRED[k & 1 ? 2 : 3]);
  }, false);
  wisp(p, 3, F - 5, true);
  wisp(p, S - 4, F - 5, true);
  wisp(p, cx - 7, F - 7);
  wisp(p, cx + 7, F - 8);
  // the shrine in the hollow between the roots, brimming with light
  layer(p, (q) => {
    q.ellipse(cx, gy - 3, 3.5, 7, INK);
    for (let y = gy; y < q.h; y++) for (let x = 0; x < q.w; x++) q.clear(x, y);
    q.ellipse(cx, gy - 3, 2, 5, (x, y) => (y > gy - 1 ? null : WISP[1]));
    q.rect(cx - 1, gy - 6, 2, 5, WISP[2]);
    q.set(cx - 1, gy - 7, MOON[4]);
  }, false);
  ring(true);
  ribbon(p, cx + 4, F - 6, 5);
}

/** Thorn canes: weathered thorn-wood a good step above the ground, lit along their backs, so each cane reads apart. */
const CANE = [0x2a2018, 0x3e3024, 0x5a4834, 0x76604a, 0x8c7656];
const THORN_HI = 0xe0d8b8;
/** The thicket's leaf: the hedge's, a step toward olive, so a lone knot stands off the meadow's grey-green. */
const KNOT_LEAF = [0x3e4a2c, 0x58663c, 0x74844e, 0x90a064, 0xaab882];

/**
 * Arched thorn canes on `q`, back to front: each a quadratic curve from its root (x0,y0) bowed toward
 * (x1,y1) to its tip (x2,y2). A cane is two pixels, its lit back on the outside of the bow over a dark belly;
 * each one cuts a pixel's gap out of the canes behind it, which the outline inks, so every cane reads apart.
 * Thorns hook off the backs every few pixels.
 */
function canes(q: Pix, arcs: [x0: number, y0: number, x1: number, y1: number, x2: number, y2: number][], seed: number) {
  for (const [k, [x0, y0, x1, y1, x2, y2]] of arcs.entries()) {
    const pts: [number, number, number, number][] = [];
    const n = Math.ceil((Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1)) * 1.5);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * x1 + t * t * x2,
        y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * y1 + t * t * y2,
        dx = (1 - t) * (x1 - x0) + t * (x2 - x1),
        dy = (1 - t) * (y1 - y0) + t * (y2 - y1),
        l = Math.hypot(dx, dy) || 1;
      // the belly: a pixel to the side away from the bow
      let nx = -dy / l,
        ny = dx / l;
      if (nx * (x1 - x) + ny * (y1 - y) > 0) (nx = -nx), (ny = -ny);
      const X = Math.round(x),
        Y = Math.round(y);
      const ax = Math.abs(nx) > Math.abs(ny);
      pts.push([X, Y, X + (ax ? Math.sign(nx) : 0), Y + (ax ? 0 : Math.sign(ny))]);
    }
    // the gap round it in what is behind
    if (k > 0) for (const [x, y, ix, iy] of pts) for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) (q.clear(x + dx, y + dy), q.clear(ix + dx, iy + dy));
    // two pixels thick to two thirds of its length, then a lone lit tip
    pts.forEach(([, , ix, iy], i) => i < n * 0.7 && q.set(ix, iy, CANE[1]));
    pts.forEach(([x, y], i) => q.set(x, y, CANE[x < x0 + (x2 - x0) * 0.5 === x2 < x0 ? 3 : 4]));
    // thorns off its back, pale on its lit side
    for (let i = 3 + ((seed + k) % 3); i < n - 1; i += 5) {
      const [x, y, ix, iy] = pts[i];
      const tx = x + (x - ix),
        ty = y + (y - iy);
      if (!q.has(tx, ty)) q.set(tx, ty, ty < y || tx < x ? THORN_HI : THORN);
    }
  }
}

function thicket(p: Pix, F: number) {
  // a knot of living bramble on its tile, kin to the Bramble Hedge: arched canes heaped over leaf, and two
  // canes arching up clear of it against the ground, lit along their backs, thorns hooked off them (a
  // heaped dark mound of clumps read as dung or a coal pile)
  const gy = F + 14;
  // its shadow on the ground, down and to the right
  for (let x = 3; x < 16; x++) for (let y = gy - 1; y <= gy + 1; y++) if (((x - 9.5) / 6.5) ** 2 + ((y - gy) / 1.8) ** 2 <= 1) p.set(x, y, 0x2a261c);
  const q = new Pix(p.w, p.h);
  // the knot: arched canes heaped over leaf, as the Bramble Hedge grows, dark only at its foot
  briar(q, [
    [0, gy - 1, 9, 8],
    [6, gy - 2, 10, 9],
    [2, gy + 1, 12, 6],
  ], 17);
  // in a leaf a step more olive than the hedge's: on a 1-tile knot the hedge's green melted into the grass
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      const i = HEDGE_LEAF.indexOf(q.col(x, y));
      if (i >= 0) q.set(x, y, KNOT_LEAF[i]);
    }
  // and canes arching up clear of it against the ground, tips drooping back
  canes(q, [
    [6, gy - 7, 0, gy - 17, 0, gy - 6],
    [5, gy - 7, 9, gy - 24, 15, gy - 8],
  ], 3);
  for (const [x, y] of [[2, gy - 11], [11, gy - 14]] as const) {
    q.set(x, y, KNOT_LEAF[4]);
    q.set(x + 1, y, KNOT_LEAF[3]);
    q.set(x, y + 1, KNOT_LEAF[2]);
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

export const WILD_HERO: Partial<Record<BuildingKey, Hero>> = {
  // (no smoke: a living tree doesn't smoke, and the puffs read as stray white blobs on the trunk)
  hall: hero(4, 40, (p, F, S) => heartOak(p, F, S, 0)),
  keep: hero(4, 48, (p, F, S) => heartOak(p, F, S, 1)),
  castle: hero(4, 64, (p, F, S) => heartOak(p, F, S, 2), [{ x: 18, y: 38, kind: 'magic' }]),
  farm: hero(2, 12, berryBower),
  barracks: hero(3, 26, lodge, [{ x: 24, y: 23, kind: 'smoke' }]),
  mill: hero(3, 18, bowyer),
  smith: hero(3, 16, thornwright, [{ x: 31, y: 46, kind: 'smoke' }]),
  stables: hero(3, 18, paddock),
  arcane: hero(3, 24, moonwell, [{ x: 24, y: 44, kind: 'magic' }]),
  aviary: hero(3, 30, drakeHollow),
  tower: hero(2, 36, briarWard, [{ x: 16, y: 8, kind: 'magic' }]),
  workshop: hero(3, 18, (p, F) => rotGarden(p, F)),
  chapel: hero(3, 30, stoneCircle, [{ x: 24, y: 48, kind: 'magic' }]),
  grove: hero(2, 28, grove, [{ x: 16, y: 48, kind: 'magic' }]),
  thicket: hero(1, 12, (p, F) => thicket(p, F)),
};
