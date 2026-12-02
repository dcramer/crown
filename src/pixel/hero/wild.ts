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
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2, vnoise } from '../Pix';
import { briar } from './hedge';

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
  const OAK = grand === 2 ? [0x3e4c38, 0x58694e, 0x74876a, 0x94a686, 0xb4c2a2] : [0x34442a, 0x4a5e36, 0x627646, 0x7a8e56, 0x94a468];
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
  // a bower or two at its feet
  bower(p, 2, gy + 3, 14, 8, 41 + grand);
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

function thornwright(p: Pix, F: number, S: number) {
  // the thorn-smiths' forge: a lean-to of lashed poles grown out from a living tree and crested with
  // great thorns, thorn-blades racked in its dark bay, and out front a stone hearth burning bright beside
  // a stump anvil with a blade glowing on it (a turf shed on posts had the Hunting Lodge's outline)
  const gy = F + 32;
  trunk(p, 8, gy, F - 8, 9, 81);
  const roofY = (x: number) => Math.round(F - 4 + (x - 8) * (18 / (S - 9)));
  // the bay's dark under the lean-to, blades racked on its back wall
  layer(p, (q) => {
    for (let x = 12; x < S - 3; x++) q.rect(x, roofY(x) + 4, 1, gy - roofY(x) - 4, B[0]);
  });
  layer(p, (q) => {
    for (let i = 0; i < 5; i++) {
      const x = 16 + i * 5,
        y0 = Math.max(roofY(x) + 7, gy - 15);
      q.line(x, gy - 1, x, y0, B[3]);
      q.line(x + 1, y0, x + 1, y0 + 4, THORN);
      q.set(x + 1, y0 - 1, BONE[2]);
    }
  }, false);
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

/** The elk's coat: tawny, so it stands off the bark and the trampled earth. */
const ELK = [0x3e3022, 0x5e4a34, 0x806448, 0x9e8060];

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
  // a heap of cut grass at the back, a hollowed-log trough by the left rail
  layer(p, (q) => {
    q.ellipse(11, F + 18, 5, 3, WEAVE[3]);
    shade(q, WEAVE, 95, 0.3);
    for (let x = 6; x < 17; x++) for (let y = F + 15; y < F + 21; y++) if (q.has(x, y) && (x * 3 + y) % 4 === 0) q.set(x, y, WEAVE[4]);
    q.rect(7, F + 31, 10, 3, B[2]);
    q.rect(7, F + 31, 10, 1, B[3]);
    q.rect(8, F + 32, 8, 1, 0x3a4a50);
  });
  // a bull elk in profile, broad palmate antlers, a team-dyed saddle cloth on its back: A antler,
  // H head, E eye, M muzzle, N neck and mane, B coat, b belly, R pale rump, T cloth, L leg, F hoof
  const ROWS = [
    '..........A.A.A..A.A.A..',
    '...........AAAA..AAAA...',
    '............AAAAAAAA....',
    '..............AAAA......',
    '...............HHHH.....',
    '..............HHHEHH....',
    '.............NHHHHHHHM..',
    '............NNNH...MMM..',
    '...........NNNN.........',
    '..BBBBBBBBBNNNN.........',
    '.RBBBTTTTTTBBBBB........',
    'RRBBBTTTTTTBBBBB........',
    'RRBBBTTTTTTBBBBB........',
    'RRBBBBBBBBBBBBBb........',
    '.Rbbbbbbbbbbbbb.........',
    '..LL.LL.....LL.LL.......',
    '..LL..L.....LL..L.......',
    '..L...L......L..L.......',
    '..F...F......F..F.......',
  ];
  layer(p, (q) => {
    const x0 = S / 2 - 12,
      y0 = F + 12;
    q.stamp(x0, y0, ROWS, { A: BONE[1], H: ELK[2], E: INK, M: ELK[0], N: ELK[0], B: ELK[2], b: ELK[1], R: BONE[0], T: TK[2], L: ELK[1], F: B[0] });
    // lit back, antler tips and brow, cloth hem
    for (let x = 2; x < 11; x++) q.set(x0 + x, y0 + 9, ELK[3]);
    for (let x = 15; x < 19; x++) q.set(x0 + x, y0 + 4, ELK[3]);
    for (const x of [10, 12, 14, 17, 19, 21]) q.set(x0 + x, y0, BONE[2]);
    for (let x = 5; x < 11; x++) q.set(x0 + x, y0 + 10, TK[4]);
    for (let x = 5; x < 11; x++) q.set(x0 + x, y0 + 12, TK[1]);
    for (let x = 1; x < 14; x++) q.set(x0 + x, y0 + 14, ELK[1]);
    q.set(x0 + 13, y0 + 7, ELK[1]);
  });
  layer(p, (q) => rail(q, 2, fr, S - 3, fr, S - 16));
  ribbon(p, S - 17, fr - 9, 5);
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

function rotGarden(p: Pix, F: number) {
  // the rot-wrights' hall: a great fallen trunk, hollowed, rotted soft and grey, its door and a knot-hole
  // lit from inside and fungus shelved up its bark; beside it a treant half grown out of a bed of fungus,
  // a crown of leaf on its head, arms raised, eyes lit (with the treant in front of the log the two
  // merged into one murky stump)
  const top = F - 2,
    bot = F + 20,
    end = 30;
  // the root plate torn up at its left end
  layer(p, (q) => {
    q.ellipse(6, F + 9, 6, 14, EARTH[1]);
    shade(q, [0x2e2418, EARTH[0], EARTH[1], EARTH[2]], 130, 0.6);
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.6 + i * 0.12);
      q.line(6, F + 9, Math.round(6 + Math.cos(a) * 9), Math.round(F + 9 - Math.sin(a) * 17), B[i & 1 ? 2 : 3]);
    }
  });
  // the log, a grey cylinder lit along its top
  layer(p, (q) => {
    for (let x = 8; x <= end; x++) {
      const sag = Math.round(Math.sin(x * 0.09) * 1);
      for (let y = top + sag; y <= bot; y++) {
        const t = (y - top - sag) / (bot - top - sag);
        let i = t < 0.12 ? 5 : t < 0.3 ? 4 : t < 0.55 ? 3 : t < 0.8 ? 2 : t < 0.92 ? 1 : 0;
        // the grain runs its length, split and furrowed
        if ((y * 3 + (x >> 3)) % 5 === 0 && hash2(x >> 1, y, 131) < 0.75) i = Math.max(0, i - 2);
        q.set(x, y, ROT[i]);
      }
    }
    // moss along its back
    for (let x = 8; x <= end; x++) for (let y = top - 1; y < top + 1 + Math.floor(vnoise(x * 0.3, 1, 132) * 3); y++) if (hash2(x, y, 133) < 0.6) q.set(x, y, VINE[hash2(x, y, 134) < 0.5 ? 2 : 3]);
  });
  // the sawn end: rings round a hollow lit deep inside
  layer(p, (q) => {
    q.ellipse(end, F + 9, 5, 11.5, ROT[5]);
    q.ellipse(end, F + 9, 3.6, 9.5, ROT[3]);
    q.ellipse(end, F + 9, 2.4, 7.5, INK);
    q.rect(end - 1, F + 13, 2, 3, HEARTH[1]);
    q.set(end - 1, F + 14, HEARTH[2]);
  });
  // a door cut in its side and a knot-hole window, both lit
  layer(p, (q) => {
    q.ellipse(16, F + 14, 3.5, 6, INK);
    for (let y = bot + 1; y < q.h; y++) for (let x = 0; x < q.w; x++) q.clear(x, y);
    q.rect(14, F + 18, 5, 2, HEARTH[1]);
    q.set(16, F + 17, HEARTH[2]);
    q.ellipse(23, F + 5, 1.6, 1.6, INK);
    q.set(23, F + 5, HEARTH[2]);
  }, false);
  // fungus shelved up the bark
  layer(p, (q) => {
    for (const [x, y, w] of [[11, F + 4, 2], [22, F + 11, 3], [26, F + 2, 2]] as const) shelf(q, x, y, w);
  });
  // the bed: dark turned rot, furred with moss
  const cx = 38,
    gy = F + 42;
  layer(p, (q) => {
    q.ellipse(cx - 12, gy + 1, 22, 4.5, (x, y) => (hash2(x >> 1, y, 135) < 0.3 ? MOSS[1] : vnoise(x * 0.5, y, 136) < 0.4 ? EARTH[0] : EARTH[1]));
    for (let x = 0; x < q.w; x++) if (q.has(x, gy - 3) || q.has(x, gy - 2)) q.set(x, q.has(x, gy - 3) ? gy - 3 : gy - 2, EARTH[2]);
  });
  // the treant: arms raised either side, twig fingers budding leaf
  layer(p, (q) => {
    const arms: [number, number][][] = [
      [[cx - 4, F + 30], [cx - 9, F + 24], [cx - 11, F + 15]],
      [[cx + 4, F + 30], [cx + 7, F + 24], [cx + 8, F + 14]],
    ];
    for (const a of arms)
      for (let i = 0; i + 1 < a.length; i++)
        for (let k = -1; k <= 1; k++) q.line(a[i][0] + k, a[i][1], a[i + 1][0] + k, a[i + 1][1], k < 0 ? LIVE[4] : k > 0 ? LIVE[1] : LIVE[3]);
    for (const [hx, hy, sd] of [[cx - 11, F + 15, -1], [cx + 8, F + 14, 1]] as const) {
      q.line(hx, hy, hx - sd, hy - 4, LIVE[3]);
      q.line(hx, hy, hx + sd * 2, hy - 3, LIVE[3]);
      q.line(hx, hy, hx - sd * 3, hy - 2, LIVE[3]);
      q.rect(hx - sd - 1, hy - 6, 2, 2, VINE[3]);
      q.set(hx + sd * 2, hy - 4, VINE[4]);
      q.set(hx - sd * 3 - (sd > 0 ? 1 : 0), hy - 3, VINE[3]);
    }
  });
  trunk(p, cx, gy, F + 22, 9, 137, LIVE);
  // its head the broken top of a trunk, twigs sprouting off it in leaf (a round cap read as a helmet)
  layer(p, (q) => {
    for (let x = cx - 4; x <= cx + 4; x++) {
      const h = Math.floor(hash2(x, 1, 139) * 3);
      for (let y = F + 22 - h; y < F + 23; y++) q.set(x, y, x < cx ? LIVE[4] : LIVE[3]);
    }
    for (const [x0, x1, y1] of [[cx - 3, cx - 5, F + 15], [cx, cx + 1, F + 14], [cx + 3, cx + 5, F + 16]] as const) {
      q.line(x0, F + 21, x1, y1, LIVE[3]);
      q.rect(x1 - 1, y1 - 1, 3, 2, VINE[3]);
      q.set(x1 - 1, y1 - 1, VINE[4]);
    }
  });
  // the face: a heavy brow, two cold lit eyes, a knot of a nose, a mouth split in the bark
  layer(p, (q) => {
    const fy = F + 26;
    q.rect(cx - 4, fy, 3, 1, LIVE[0]);
    q.rect(cx + 1, fy, 3, 1, LIVE[0]);
    for (const ex of [cx - 4, cx + 1]) {
      q.rect(ex, fy + 1, 3, 2, INK);
      q.rect(ex + 1, fy + 1, 2, 1, WISP[2]);
      q.set(ex + 1, fy + 2, WISP[1]);
    }
    q.rect(cx - 1, fy + 1, 2, 4, LIVE[4]);
    q.set(cx, fy + 4, LIVE[1]);
    q.ellipse(cx, fy + 8, 2.6, 1.5, INK);
    q.set(cx - 1, fy + 8, LIVE[1]);
  }, false);
  // fungus fruiting round its feet and the log's, a pale cap or two
  layer(p, (q) => {
    for (const [x, base, h, c] of [[11, gy - 6, 4, 0x8a6a86], [17, gy - 1, 2, BONE[1]], [24, gy, 5, 0x8a6a86], [46, gy + 1, 3, BONE[1]], [29, gy + 3, 2, 0x8a6a86]] as const) {
      q.rect(x, base - h, 1, h, BONE[0]);
      q.ellipse(x + 0.5, base - h, 2.5, 1.5, c);
      q.set(x - 1, base - h - 1, c === BONE[1] ? BONE[2] : 0xa888a4);
    }
  });
  for (const [x, y] of [[9, gy - 4], [44, gy + 3], [20, gy + 2]]) {
    p.set(x, y, WISP[2]);
    p.set(x + 1, y, WISP[1]);
  }
  ribbon(p, 19, F, 6);
  sporePuff(p, 14, gy - 6);
}

/** Moonlight pooled in the well: the wisp ramp run up to a near-white core. */
const MOON = [0x4e6a3a, 0x6a8a4a, 0x9ec070, 0xd4ec9a, 0xeef8d0];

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
  for (const [deg, h] of [[180, 20], [225, 25], [270, 27], [315, 25], [0, 20]] as const) {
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
  // the well-head: a drum of coursed stone under a pale coping, brimming with light
  const wy = cy - 1;
  layer(p, (q) => {
    q.rect(cx - 9, wy, 19, 7, HOLY[2]);
    q.ellipse(cx + 0.5, wy + 7, 9.5, 3, HOLY[2]);
    shade(q, HOLY, 167, 0.2);
    for (let y = wy; y < wy + 9; y++)
      for (let x = cx - 9; x <= cx + 10; x++) if (q.has(x, y) && ((y - wy) % 3 === 2 || (x + ((y - wy) / 3 | 0) * 3) % 6 === 0)) q.set(x, y, HOLY[0]);
    // the light spilling down the near face of the drum
    for (let x = cx - 6; x <= cx + 7; x++) if (q.has(x, wy + 1) && hash2(x, 1, 168) < 0.5) q.set(x, wy + 1, MOON[1]);
    q.ellipse(cx + 0.5, wy, 10, 3.6, HOLY[3]);
    q.ellipse(cx + 0.5, wy, 8.5, 2.8, (x, y, nx, ny) => {
      const d = nx * nx + ny * ny;
      return d < 0.5 ? MOON[4] : d < 0.85 ? MOON[3] : MOON[2];
    });
  });
  // the light rising off it, thinning as it climbs
  for (const [x, len, gap] of [[cx - 6, 8, 3], [cx - 4, 12, 3], [cx - 1, 20, 4], [cx + 1, 14, 4], [cx + 3, 24, 5], [cx + 6, 12, 3]] as const)
    for (let k = 0; k < len; k++) {
      const y = wy - 3 - k;
      // broken into dashes that thin out as they climb
      if (k % (gap + Math.floor(k / 6)) === gap - 1) continue;
      p.set(x, y, k < len * 0.5 ? MOON[4] : MOON[3]);
    }
  // the near stones, shorter, so the well stays in view
  for (const [deg, h] of [[140, 11], [40, 11]] as const) {
    const [x, gy] = at(deg);
    menhir(p, x - 3, gy, 6, h, 160 + deg, HOLY, 0.04);
  }
  ribbon(p, back[1][0] + 2, back[1][1] + 6, 6);
}

/** The Moss Drake's hide (flyers.ts), well lighter: the grade takes a third off greens, and it sank into the stump. */
const DRAKE = [0x4a5e3a, 0x6a824c, 0x8ea664, 0xb2c684];

function drakeHollow(p: Pix, F: number, S: number) {
  mat(p, F, S, 111);
  // a vast hollow stump broken off high, a nest of branches on its rim and a Moss Drake roosting in
  // it: neck and antlered head reared out of the hollow, a leaf-wing draped over the rim, its tail
  // hanging down the bark (the stump alone read as a stump)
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
  }, false);
  // curled in the hollow: a moss-green back heaped above the rim, a ridge of pale spines along it
  layer(p, (q) => {
    q.ellipse(cx + 2, F - 6, 11, 7, (x, y) => (y > F - 3 ? null : DRAKE[2]));
    shade(q, DRAKE, 118, 0.2);
    for (let x = cx - 2; x <= cx + 10; x += 3) {
      let y = F - 14;
      while (y < F && !q.has(x, y)) y++;
      q.set(x, y - 1, BONE[1]);
      q.set(x, y - 2, BONE[2]);
    }
  });
  // the rim's near lip over the coil
  layer(p, (q) => {
    q.ellipse(cx, F - 4, 13, 4, (x, y) => (y < F - 3 ? null : B[2]));
    for (let x = cx - 12; x <= cx + 12; x++) if (q.has(x, F - 3)) q.set(x, F - 3, x < cx ? B[4] : B[3]);
  });
  // the near wing folded down over the rim onto the bark: a lit arm-bone along the rim, three finger
  // spars fanning down, the dark membrane between them hanging in deep scallops
  layer(p, (q) => {
    const wx = cx + 15,
      wy = F - 8;
    const tips: [number, number][] = [[cx + 6, F + 12], [cx + 12, F + 11], [cx + 18, F + 6]];
    q.poly([[cx + 2, F - 6], [cx + 1, F + 4], tips[0], [cx + 9, F + 6], tips[1], [cx + 16, F + 3], tips[2], [cx + 20, F - 4], [wx, wy]], DRAKE[1]);
    shade(q, [DRAKE[0], DRAKE[0], DRAKE[1], DRAKE[2]], 119, 0.1);
    q.line(cx + 2, F - 6, wx, wy, DRAKE[3]);
    q.line(cx + 2, F - 5, wx, wy + 1, BONE[0]);
    for (const [x, y] of tips) {
      q.line(wx, wy + 1, x, y, BONE[1]);
      q.line(wx + 1, wy + 1, x + 1, y, BONE[0]);
    }
    q.set(wx, wy - 1, BONE[2]);
    q.set(wx + 1, wy - 2, BONE[2]);
  });
  // the head laid low over the left of the rim, looking out: a blunt snout, a heavy lit brow over a
  // cold eye, two horns swept back, fangs over the lip (a long neck reared up read as a giraffe)
  layer(p, (q) => {
    q.stamp(cx - 18, F - 11, [
      '.............',
      '.............',
      '.............',
      '..LLLLLLLLLN.',
      '.HHHHEEHHHHNN',
      'HnHHHHHHHHNNN',
      'MMMMMMMHHHNNN',
      '.jjjjjjjjNNN.',
      '..t..t.......',
    ], { b: BONE[1], L: DRAKE[3], H: DRAKE[2], E: WISP[2], n: INK, M: DRAKE[0], j: DRAKE[1], N: DRAKE[1], t: BONE[2] });
    // horns swept up and back off the brow
    for (const [x0, x1, y1] of [[cx - 13, cx - 11, F - 16], [cx - 9, cx - 5, F - 13]]) {
      q.line(x0, F - 9, x1, y1 + 1, BONE[1]);
      q.set(x1 + 1, y1, BONE[2]);
    }
    // the neck back along the rim into the coil
    for (let k = 0; k < 3; k++) q.line(cx - 7, F - 7 + k, cx - 3, F - 8 + k, k === 0 ? DRAKE[3] : k === 1 ? DRAKE[2] : DRAKE[1]);
  });
  p.set(cx - 12, F - 7, WISP[1]);
  // the tail hanging over the rim down the left of the bark, a leaf at its tip
  layer(p, (q) => {
    q.line(cx - 4, F - 2, cx - 6, F + 6, DRAKE[2]);
    q.line(cx - 3, F - 2, cx - 5, F + 6, DRAKE[1]);
    q.line(cx - 6, F + 6, cx - 4, F + 13, DRAKE[2]);
    q.line(cx - 5, F + 6, cx - 3, F + 13, DRAKE[1]);
    q.ellipse(cx - 3, F + 16, 2, 3, DRAKE[3]);
    q.line(cx - 3, F + 14, cx - 3, F + 18, DRAKE[1]);
  });
  ribbon(p, cx - 12, F + 9, 7);
}

function briarWard(p: Pix, F: number, S: number) {
  // a watch-spire of knotted thorn-wood rising from roots, a woven fighting-platform near its top behind
  // a palisade of sharpened stakes, its great thorns and crown tipped with cold light (a bare spire with
  // a banner read as a dead tree)
  const cx = S / 2,
    pY = F - 16;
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
  stakes(false);
  layer(p, (q) => {
    for (let i = 0; i < 5; i++) {
      const x0 = cx - 7 + i * 3.5;
      q.line(Math.round(x0), F + S - 4, Math.round(cx + (i - 2) * 0.8), F - 32 + Math.abs(i - 2) * 4, B[2]);
      q.line(Math.round(x0) + 1, F + S - 4, Math.round(cx + (i - 2) * 0.8) + 1, F - 32 + Math.abs(i - 2) * 4, B[1]);
    }
    q.ellipse(cx, F + S - 5, 9, 3, B[2]);
    // braces flaring out under the platform
    for (const sd of [-1, 1]) {
      q.line(cx + sd * 2, pY + 10, cx + sd * 10, pY + 1, B[2]);
      q.line(cx + sd * 2, pY + 11, cx + sd * 10, pY + 2, B[1]);
    }
    // great thorns jutting from the spire below the platform, angled up and out
    for (let k = 0; k < 5; k++) {
      const y = pY + 12 + k * 6,
        side = k & 1 ? 1 : -1;
      const x0 = Math.round(cx + side * (3 + k * 0.4));
      const len = 3 + (k % 3);
      q.line(x0, y, x0 + side * len, y - Math.ceil(len / 2), B[2]);
      q.line(x0, y + 1, x0 + side * len, y - Math.ceil(len / 2) + 1, B[1]);
    }
    shade(q, B, 121, 0.3);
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
      q.line(cx + (dx < 0 ? -1 : 1), pY - 4, cx + dx + (dx < 0 ? 1 : -1), pY - 5 + dy + 1, B[2]);
    }
  });
  for (const [dx, dy] of [[-5, -10], [-2, -13], [2, -13], [5, -10]] as const) {
    p.set(cx + dx, pY - 6 + dy, WISP[2]);
    p.set(cx + dx + (dx < 0 ? 1 : -1), pY - 5 + dy, WISP[1]);
  }
  bramble(p, 1, F + S - 14, S - 2, 10, 125);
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
const SILVER = [0x3a3a34, 0x56564c, 0x747264, 0x928e7c, 0xaca892];

function grove(p: Pix, F: number, S: number) {
  // a pale silver-barked sacred tree, its broad crown in blossom and hung with wisp-lanterns, and at its
  // roots a shrine: a ring of small standing stones round a hollow brimming with cold light (a pale
  // crown on a trunk over a few pebbles was taken for a tree of the wood)
  const cx = S / 2,
    gy = F + 22;
  const ring = (front: boolean) => {
    for (const deg of [200, 240, 300, 340, 20, 60, 120, 160]) {
      const a = (deg * Math.PI) / 180;
      if (Math.sin(a) > 0 !== front) continue;
      const x = Math.round(cx + Math.cos(a) * 13),
        y = Math.round(gy + 1 + Math.sin(a) * 5);
      menhir(p, x - 2, y, 4, front ? 6 : 8, 176 + deg, HOLY, 0.04);
      if (!front) p.set(x, y - 5, WISP[2]);
    }
  };
  ring(false);
  // the light pooled inside the ring
  layer(p, (q) => q.ellipse(cx, gy + 1, 10, 3.5, (x, y, nx, ny) => (nx * nx + ny * ny < 0.4 ? MOON[2] : hash2(x, y, 170) < 0.5 ? MOON[1] : MOON[0])), false);
  layer(p, (q) => {
    for (const sd of [-1, 1])
      for (const [dx, dy] of [[9, 2], [6, 3]] as const) {
        q.line(cx + sd * 3, gy - 4, cx + sd * dx, gy + dy, SILVER[2]);
        q.line(cx + sd * 3, gy - 3, cx + sd * dx, gy + dy + 1, SILVER[1]);
      }
  });
  trunk(p, cx, gy, F - 12, 7, 171, SILVER);
  // boughs spreading under the crown's flanks
  layer(p, (q) => {
    for (const sd of [-1, 1])
      for (let k = 0; k < 2; k++) q.line(cx + sd * (1 + k), F - 4 + k, cx + sd * 13, F - 13 + k, k ? SILVER[1] : SILVER[3]);
  });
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

function thicket(p: Pix, F: number) {
  // a heap of living thorn filling its tile, the Bramble Hedge's canes piled in tiers: arched over one
  // another, lit on the upper left, pale thorns bristling off its crown (a dark ellipse under a few
  // canes read as a potato with sprouts; canes standing clear of it read as ears)
  layer(p, (q) => {
    briar(q, [[3, F + 6, 10, 6], [-1, F + 11, 9, 6], [6, F + 11, 10, 7], [-2, F + 15, 9, 4], [4, F + 15, 9, 5], [10, F + 15, 8, 4]], 3, (x, y) => ((x - 7.5) / 8.5) ** 2 + ((y - F - 16) / 16) ** 2 <= 1);
    // thorns hooked off its flanks and shoulders
    const m = q.clone();
    for (let y = F + 1; y < F + 14; y += 2)
      for (const sd of [-1, 1]) {
        let x = sd < 0 ? 0 : 15;
        while (x >= 0 && x < 16 && !m.has(x, y)) x -= sd;
        if (x >= 0 && x < 16 && (y + (sd > 0 ? 1 : 0)) % 4 < 2) q.set(x + sd, y - 1, THORN);
      }
  });
  // leaf sprigs and a few fruit on its lit side
  for (const [x, y] of [[4, F + 8], [8, F + 3], [3, F + 12]]) {
    p.set(x, y, BERRY[2]);
    p.set(x + 1, y, BERRY[0]);
  }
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
