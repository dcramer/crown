/**
 * The Thornwild's buildings (first pass): grown, not built. Every structure is a living thing —
 * a hollow oak, a lodge woven under a tree, standing stones round a moonlit pool, a knot of
 * thorns — in dull bark, moss and leaf with a little cold green light, per docs/ART-DIRECTION.md.
 *
 * Draw functions work in canvas pixels; `F` is the y of the footprint's top row and the canvas is
 * `size*16` wide, `size*16 + top` tall. Team colour is the placeholder ramp (TK): a ribbon or a
 * painted wisp-lantern, never a whole roof. These skip weather.ts (they are drawn grim already).
 */
import { feedsFour, goldSlot, sporePuff } from './gags';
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
function trunk(p: Pix, cx: number, gy: number, topY: number, w: number, seed: number) {
  layer(p, (q) => {
    for (let y = topY; y <= gy; y++) {
      const t = (y - topY) / Math.max(1, gy - topY);
      const flare = t > 0.75 ? Math.round((t - 0.75) * 4 * w * 0.6) : 0;
      const lean = Math.round(Math.sin(y * 0.15 + seed) * 0.8);
      q.rect(cx - Math.floor(w / 2) - flare + lean, y, w + flare * 2, 1, B[2]);
    }
    shade(q, B, seed);
    // furrows in the bark
    for (let y = topY + 1; y < gy; y++)
      for (let x = cx - w; x <= cx + w; x++) if (q.has(x, y) && q.has(x - 1, y) && q.has(x + 1, y) && (x * 7 + seed) % 4 === 0 && hash2(x, y >> 2, seed) < 0.7) q.set(x, y, B[0]);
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

/**
 * An open-sided shed: a steep roof of turf on four rough posts, the dark of its bay behind. `base` is
 * the ground line, `top` the ridge.
 */
function shed(p: Pix, x: number, w: number, top: number, base: number, seed: number) {
  const eave = top + Math.round((base - top) * 0.45);
  layer(p, (q) => q.rect(x + 2, eave, w - 4, base - eave, B[0]));
  layer(p, (q) => {
    for (const px of [x + 1, x + w - 4, x + Math.round(w / 3), x + Math.round((w * 2) / 3) - 2]) {
      q.rect(px, eave, 3, base - eave, B[2]);
      q.rect(px, eave, 1, base - eave, B[3]);
    }
  });
  layer(p, (q) => {
    q.poly(
      [
        [x - 2, eave + 1],
        [x + 5, top],
        [x + w - 5, top],
        [x + w + 2, eave + 1],
      ],
      L[2],
    );
    const m = q.clone();
    for (let y = top; y <= eave + 1; y++)
      for (let xx = x - 2; xx <= x + w + 2; xx++) {
        if (!m.has(xx, y)) continue;
        const t = (y - top) / (eave + 1 - top);
        let i = t < 0.2 ? 4 : t < 0.55 ? 3 : 2;
        if (!m.has(xx - 1, y)) i = 4;
        if (!m.has(xx + 1, y)) i = 1;
        if (vnoise(xx * 0.5, y * 0.7, seed) < 0.25) i = Math.max(0, i - 1);
        q.set(xx, y, LOW[i]);
      }
    for (let xx = x - 1; xx < x + w + 2; xx++) if (hash2(xx, seed, 3) < 0.5) q.set(xx, eave + 2, LOW[0]);
  });
}

/** A standing stone, lichened, from the ground line `gy`. */
function menhir(p: Pix, x: number, gy: number, w: number, h: number, seed: number) {
  layer(p, (q) => {
    q.poly(
      [
        [x, gy],
        [x + 1, gy - h + 2],
        [x + Math.floor(w / 2), gy - h],
        [x + w - 1, gy - h + 3],
        [x + w, gy],
      ],
      STONE[1],
    );
    shade(q, STONE, seed, 0.4);
    for (let y = gy - h; y < gy; y++) for (let xx = x; xx <= x + w; xx++) if (q.has(xx, y) && hash2(xx, y, seed + 3) < 0.12) q.set(xx, y, MOSS[1]);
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
  trunk(p, cx, gy, F - 6 - grand * 4, tw, 3 + grand);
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
  const crY = F - 12 - grand * 6;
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
  const OAK = [0x34442a, 0x4a5e36, 0x627646, 0x7a8e56, 0x94a468];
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
  if (grand >= 2) {
    deck(F - 8, 10, 62);
    for (const x of [6, S - 6]) {
      trunk(p, x, F + 22, F + 2, 3, 63 + x);
      canopy(p, x, F, 7, 6, 64 + x, OAK);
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

/** Bilberries (red ones would trip the team swap). */
const BERRY = [0x5a3a58, 0x8a5a7c];
/** Low growth (bushes, turf) a step lighter than tree crowns: at the leaf ramp they read as black blobs on the meadow. */
const LOW = [0x2c3b23, 0x3c4f2e, 0x4f633a, 0x66794a, 0x7e9058];

/** A berry bush, its foot on `base`: a small leaf crown studded with bilberries. */
function bush(p: Pix, cx: number, base: number, r: number, seed: number) {
  canopy(p, cx, base - r, r + 2, r + 1, seed, LOW);
  for (let i = 0; i < r * 2; i++) {
    const x = Math.round(cx + (hash2(i, seed, 21) - 0.5) * r * 1.6),
      y = Math.round(base - r + (hash2(i, seed, 22) - 0.4) * r * 1.3);
    if (!p.has(x, y) || !p.has(x + 1, y + 1)) continue;
    p.set(x, y, BERRY[0]);
    p.set(x + 1, y, BERRY[0]);
    p.set(x, y - 1, BERRY[1]);
  }
}

/** A withy basket heaped with the pick, standing on `y`. */
function basket(p: Pix, x: number, y: number, seed: number) {
  layer(p, (q) => {
    q.ellipse(x + 3.5, y - 5, 3.5, 1.5, BERRY[0]);
    q.rect(x, y - 5, 8, 5, WEAVE[2]);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) if ((i + j * 2 + seed) % 3 === 0) q.set(x + i, y - 5 + j, WEAVE[1]);
    q.rect(x, y - 5, 2, 5, WEAVE[3]);
    q.rect(x + 6, y - 5, 2, 5, WEAVE[1]);
    q.set(x + 2, y - 7, BERRY[1]);
    q.set(x + 4, y - 6, BERRY[1]);
  });
}

function lodge(p: Pix, F: number, S: number) {
  mat(p, F, S, 61);
  // (the crown sat right on the ridge with its trunk hidden behind the roof, and floated: now a
  // stretch of trunk stands clear of the turf)
  trunk(p, S - 10, F + 14, F - 18, 7, 7);
  canopy(p, S - 12, F - 17, 13, 8, 63);
  // a longhouse of split logs under a steep turf roof, seen from its long side
  const eave = F + 20,
    ground = F + S - 6;
  layer(p, (q) => {
    for (let x = 5; x < S - 5; x++) {
      const k = (x - 5) % 4;
      for (let y = eave; y < ground; y++) q.set(x, y, y > ground - 3 ? B[1] : k === 0 ? B[0] : k === 1 ? B[3] : B[2]);
    }
    // the eave's shadow on the logs
    q.rect(5, eave, S - 10, 2, B[0]);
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
        q.set(x, y, t > 0.3 && hash2(x, y, 67) < 0.08 ? EARTH[1] : LOW[i]);
      }
    // a ragged fringe of turf hanging over the eave
    for (let x = 1; x < S; x++) if (hash2(x, 1, 68) < 0.5) q.set(x, eave + 2, LOW[0]);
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
    q.rect(S / 2 - 6, ground - 14, 2, 14, B[3]);
    q.rect(S / 2 + 4, ground - 14, 2, 14, B[1]);
    q.rect(S / 2 - 6, ground - 15, 12, 2, B[3]);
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

function bowyer(p: Pix, F: number, S: number) {
  mat(p, F, S, 71);
  trunk(p, 9, F + 18, F - 6, 6, 9);
  canopy(p, 10, F - 8, 12, 10, 73);
  // an open shed of poles under a bark-shingle roof, bows hung beneath to season
  const ground = F + 32;
  layer(p, (q) => {
    q.rect(14, F + 10, S - 17, ground - F - 10, B[0]);
    // the back wall's planks, barely lit
    for (let x = 15; x < S - 3; x += 4) q.rect(x, F + 10, 1, ground - F - 10, B[1]);
  }, false);
  // bows: a pale stave bent in an arc, its string straight
  layer(p, (q) => {
    for (let i = 0; i < 5; i++) {
      const x = 18 + i * 5,
        y0 = F + 12 + (i & 1) * 2;
      for (let j = 0; j <= 13; j++) q.set(x + Math.round(2.2 * Math.sin((Math.PI * j) / 13)), y0 + j, WEAVE[4]);
      q.line(x, y0, x, y0 + 13, BONE[0]);
    }
  }, false);
  // posts and roof
  layer(p, (q) => {
    q.rect(13, F + 8, 2, ground - F - 7, B[3]);
    q.rect(S - 4, F + 8, 2, ground - F - 7, B[2]);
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
        const v = row === 3 ? B[1] : (x + (((y - F + 2) >> 2) & 1) * 3) % 6 === 0 ? B[2] : row === 0 ? B[4] : B[3];
        q.set(x, y, v);
      }
    q.rect(10, F + 8, S - 9, 2, B[1]);
  });
  // staves leaned to dry against the right post
  layer(p, (q) => {
    for (let i = 0; i < 4; i++) q.line(S - 8 + i, ground + 1, S - 11 + i * 2, F + 4, i & 1 ? WEAVE[3] : WEAVE[2]);
  });
  // a straw target on a tripod, two arrows in it
  layer(p, (q) => {
    const cx = 11,
      cy = F + S - 13;
    q.line(cx - 4, cy + 10, cx, cy, B[2]);
    q.line(cx + 4, cy + 10, cx, cy, B[2]);
    q.ellipse(cx, cy, 6, 6, WEAVE[3]);
    q.ellipse(cx, cy, 4, 4, WEAVE[1]);
    q.ellipse(cx, cy, 2.5, 2.5, WEAVE[3]);
    q.rect(cx - 1, cy - 1, 2, 2, TK[2]);
    q.line(cx + 2, cy - 2, cx + 6, cy - 5, B[4]);
    q.set(cx + 6, cy - 6, BONE[2]);
    q.line(cx - 2, cy + 1, cx - 6, cy - 1, B[4]);
    q.set(cx - 7, cy - 2, BONE[2]);
  });
  ribbon(p, 15, F + 9, 6);
}

function thornwright(p: Pix, F: number, S: number) {
  // the thorn-smiths' open forge: a turf roof on rough posts over a stump anvil and a ring of coals,
  // thorned clubs racked under the eave (a domed bower read as a beehive)
  shed(p, 3, S - 6, F - 6, F + 34, 81);
  layer(p, (q) => {
    const cx = S - 16,
      top = F + 26,
      foot = F + 34;
    q.rect(cx - 5, top, 11, foot - top, B[2]);
    q.rect(cx - 5, top, 3, foot - top, B[3]);
    q.ellipse(cx + 0.5, top, 5.5, 2, WEAVE[3]);
    q.ellipse(cx + 0.5, top, 2.5, 1, WEAVE[2]);
  });
  layer(p, (q) => {
    q.ellipse(16, F + 32, 5, 2.5, STONE[1]);
    q.ellipse(16, F + 32, 3, 1.5, HEARTH[0]);
  });
  p.set(16, F + 32, HEARTH[2]);
  p.set(15, F + 32, HEARTH[1]);
  p.line(S - 20, F + 25, S - 13, F + 24, HEARTH[1]);
  layer(p, (q) => {
    for (let i = 0; i < 3; i++) {
      const x = 6 + i * 3;
      q.line(x, F + 33, x + 2, F + 20, B[3]);
      for (let k = 0; k < 3; k++) q.set(x + 2 + (k & 1), F + 21 + k * 2, THORN);
    }
  });
  ribbon(p, S - 8, F - 2, 6);
}

function paddock(p: Pix, F: number, S: number) {
  mat(p, F, S, 91);
  trunk(p, S - 10, F + 6, F - 2, 4, 92);
  canopy(p, S - 10, F - 6, 12, 10, 93);
  const cx = S / 2,
    cy = F + S / 2 + 2,
    rx = S / 2 - 3,
    ry = S / 2 - 7;
  // a ring of withy fence: stout posts, two woven rails; the far half first, the near half over the elk
  const fence = (near: boolean) =>
    layer(p, (q) => {
      for (let a = 0; a < 96; a++) {
        const th = (a / 96) * Math.PI * 2;
        if (Math.sin(th) > 0 !== near) continue;
        const x = Math.round(cx + Math.cos(th) * rx),
          y = Math.round(cy + Math.sin(th) * ry);
        // the gate: a gap at the near right
        if (near && th > 0.5 && th < 0.95) continue;
        if (a % 8 === 0) q.rect(x, y - 6, 2, 7, B[3]);
        else {
          q.set(x, y - 4, (x + a) & 1 ? B[3] : B[2]);
          q.set(x, y - 1, (x + a) & 1 ? B[2] : B[3]);
        }
      }
    });
  fence(false);
  // a heap of cut grass at the back, a hollowed-log trough at the front
  layer(p, (q) => {
    q.ellipse(10, cy - 4, 5, 3, WEAVE[3]);
    shade(q, WEAVE, 95, 0.3);
    for (let x = 6; x < 15; x++) for (let y = cy - 7; y < cy - 1; y++) if (q.has(x, y) && (x * 3 + y) % 4 === 0) q.set(x, y, WEAVE[4]);
    q.rect(9, cy + 7, 11, 3, B[2]);
    q.rect(9, cy + 7, 11, 1, B[3]);
    q.rect(10, cy + 8, 9, 1, 0x3a4a50);
  });
  // a bull elk in profile, a team-dyed saddle cloth on its back (a flat bar and a plank of a head read
  // as nothing): A antler, H head, N neck and mane, M muzzle, B coat, T cloth, L leg, F hoof
  const ELK = [
    '..........A.A.A..',
    '...........AAA.A.',
    '............AAA..',
    '.............HH..',
    '............HHHH.',
    '...........NHHHHM',
    '..........NN...MM',
    '.........NN......',
    '.BBBBBBBBNN......',
    'BBBBTTTTBBB......',
    'BBBBTTTTBBB......',
    '.BBBBBBBBB.......',
    '.L.L....L.L......',
    '.L.L....L.L......',
    '.F.F....F.F......',
  ];
  layer(p, (q) => {
    const x0 = cx - 9,
      y0 = cy - 9;
    ELK.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        const c = { A: BONE[1], H: B[3], N: B[2], M: B[1], B: B[3], T: TK[2], L: B[2], F: B[0] }[ch];
        if (c !== undefined) q.set(x0 + x, y0 + y, c);
      }),
    );
    // lit back and cloth hem, the mane down the neck
    for (let x = 1; x < 9; x++) q.set(x0 + x, y0 + 8, B[4]);
    for (let x = 4; x < 8; x++) q.set(x0 + x, y0 + 9, TK[4]);
    q.set(x0 + 10, y0 + 7, B[1]);
    q.set(x0 + 9, y0 + 8, B[1]);
    q.set(x0 + 14, y0 + 4, INK);
  });
  fence(true);
}

function rotGarden(p: Pix, F: number, S: number) {
  // the rot-wrights' barn: a great woven bower where the treants are grown, its door glowing, and
  // beside it the fallen trunk they grow them from, furred with moss and fungus (the trunk alone read
  // as forest-floor litter)
  bower(p, 1, F + 34, 30, 30, 131);
  layer(p, (q) => {
    q.rect(28, F + 22, 18, 9, B[2]);
    shade(q, B, 133, 0.2);
    for (let x = 28; x < 46; x++) for (let y = F + 22; y < F + 24 + Math.floor(vnoise(x * 0.4, 1, 135) * 2); y++) q.set(x, y, MOSS[hash2(x, y, 136) < 0.5 ? 0 : 1]);
    q.ellipse(45, F + 26.5, 2.5, 4.5, B[4]);
    q.ellipse(45, F + 26.5, 1.2, 2.5, EARTH[1]);
  });
  layer(p, (q) => {
    for (const [x, base, h, c] of [[32, F + 38, 5, 0x7a5a78], [37, F + 39, 4, BONE[1]], [42, F + 37, 6, 0x8a6a86]] as const) {
      q.rect(x, base - h, 1, h, BONE[0]);
      q.ellipse(x, base - h, 2.5, 1.5, c);
    }
  });
  ribbon(p, 7, F + 10, 6);
  sporePuff(p, 38, F + 18);
}

function moonwell(p: Pix, F: number, S: number) {
  // two trees grown into an arch over a still pool of pale light, their crowns woven into one canopy:
  // the Circle's roof (five stones round a puddle read as ruins)
  trunk(p, 8, F + 30, F - 6, 4, 101);
  trunk(p, S - 8, F + 30, F - 6, 4, 102);
  layer(p, (q) => {
    for (let k = 0; k < 3; k++) {
      q.line(9, F - 4 + k, S / 2, F - 13 + k, B[k === 0 ? 3 : 2]);
      q.line(S / 2, F - 13 + k, S - 9, F - 4 + k, B[k === 0 ? 3 : 2]);
    }
  });
  canopy(p, S / 2, F - 14, 18, 8, 104);
  layer(p, (q) => {
    q.ellipse(S / 2, F + 26, 12, 6, STONE[1]);
    q.ellipse(S / 2, F + 26, 10, 4.5, WISP[0]);
    q.ellipse(S / 2 - 1, F + 25, 6, 2.5, WISP[1]);
    q.rect(S / 2 - 3, F + 24, 3, 1, WISP[2]);
  });
  for (const [x, gy, h] of [[2, F + 36, 9], [S - 8, F + 36, 10], [S / 2 - 3, F + 40, 7]] as const) menhir(p, x, gy, 5, h, 103 + x);
  wisp(p, 12, F + 4);
  wisp(p, S - 12, F + 3);
  ribbon(p, S / 2 + 6, F - 6, 6);
}

function drakeHollow(p: Pix, F: number, S: number) {
  mat(p, F, S, 111);
  // a vast hollow stump, broken off high, a nest of branches on its rim
  trunk(p, S / 2, F + S - 6, F - 4, 26, 13);
  layer(p, (q) => {
    q.ellipse(S / 2, F - 4, 13, 4, B[1]);
    q.ellipse(S / 2, F - 4, 9, 2, INK);
    for (let i = 0; i < 18; i++) q.line(S / 2 - 14 + i * 1.6, F - 8 + (i % 3), S / 2 - 12 + i * 1.5, F - 2, i & 1 ? B[3] : B[2]);
  });
  layer(p, (q) => {
    q.ellipse(S / 2, F + S - 9, 5, 7, INK);
    for (let y = F + S - 6; y < q.h; y++) for (let x = 0; x < q.w; x++) q.clear(x, y);
  }, false);
  trunk(p, 7, F + 14, F + 4, 3, 114);
  canopy(p, 6, F + 2, 7, 6, 115);
  ribbon(p, S / 2 + 10, F + 2, 7);
}

function briarWard(p: Pix, F: number, S: number) {
  // a tall spire of knotted thorn-wood rising from roots, twice a soldier's height and more,, with a cold eye of light near its top
  layer(p, (q) => {
    for (let i = 0; i < 5; i++) {
      const x0 = S / 2 - 7 + i * 3.5;
      q.line(Math.round(x0), F + S - 4, Math.round(S / 2 + (i - 2) * 0.8), F - 30 + Math.abs(i - 2) * 4, B[2]);
      q.line(Math.round(x0) + 1, F + S - 4, Math.round(S / 2 + (i - 2) * 0.8) + 1, F - 30 + Math.abs(i - 2) * 4, B[1]);
    }
    q.ellipse(S / 2, F + S - 5, 9, 3, B[2]);
    // great thorns jutting from the spire, angled up and out, so it reads as a thorn-tower
    // rather than a dark spike
    for (let k = 0; k < 7; k++) {
      const y = F - 24 + k * 6,
        side = k & 1 ? 1 : -1;
      const half = 2 + (y - (F - 30)) * 0.1;
      const x0 = Math.round(S / 2 + side * half);
      const len = 3 + (k % 3);
      q.line(x0, y, x0 + side * len, y - Math.ceil(len / 2), B[2]);
      q.line(x0, y + 1, x0 + side * len, y - Math.ceil(len / 2) + 1, B[1]);
    }
    shade(q, B, 121, 0.3);
  });
  layer(p, (q) => {
    // the hollow and its cold eye, with a little of its light on the wood round it
    q.ellipse(S / 2, F - 20, 3, 3.5, INK);
    q.rect(S / 2 - 1, F - 22, 3, 3, WISP[1]);
    q.set(S / 2, F - 21, WISP[2]);
    q.set(S / 2 - 3, F - 20, WISP[0]);
    q.set(S / 2 + 3, F - 19, WISP[0]);
  }, false);
  bramble(p, 1, F + S - 14, S - 2, 10, 125);
  // the owner's ribbon hangs from a thorn, clear of the spire (against it, it read as a stray C)
  ribbon(p, S / 2 + 8, F - 13, 6);
}

function stoneCircle(p: Pix, F: number, S: number) {
  // a henge: two trilithons side by side at the back, a ring of lesser stones round the altar, the
  // altar's rune lit (one small dolmen read as a prop)
  for (const x0 of [2, S / 2 + 1]) {
    menhir(p, x0 + 1, F + 14, 6, 24, 143 + x0);
    menhir(p, x0 + 14, F + 14, 6, 24, 145 + x0);
    layer(p, (q) => {
      q.rect(x0, F - 13, 21, 5, STONE[1]);
      shade(q, STONE, 147 + x0, 0.4);
    });
  }
  for (const [x, gy, h] of [[0, F + 36, 12], [S - 6, F + 36, 13], [10, F + 42, 9], [S - 16, F + 42, 9]] as const) menhir(p, x, gy, 5, h, 150 + x);
  layer(p, (q) => {
    q.rect(S / 2 - 7, F + 28, 14, 6, STONE[2]);
    shade(q, STONE, 149, 0.3);
  });
  p.rect(S / 2 - 2, F + 29, 4, 1, WISP[2]);
  p.rect(S / 2 - 1, F + 30, 2, 1, WISP[1]);
  ribbon(p, S / 2 - 2, F - 8, 7);
}

function berryBower(p: Pix, F: number, S: number) {
  mat(p, F, S, 151);
  // a woven hut among bilberry bushes, a basket of the pick at its door
  bower(p, 3, F + 16, 22, 16, 153);
  bush(p, S - 6, F + 15, 5, 154);
  bush(p, 6, F + 26, 5, 155);
  basket(p, 15, F + 22, 1);
  bush(p, S - 9, F + 29, 6, 156);
  ribbon(p, S - 4, F - 2, 6);
  feedsFour(p, S - 10, F + S - 2);
}

/** A sacred tree's leaf: paler and warmer than a wood's, so a grove is told from the forest. */
const SACRED = [0x3a4a2a, 0x526838, 0x6e8a48, 0x8ca85a, 0xaac476];

function grove(p: Pix, F: number, S: number) {
  // a pale sacred tree hung with wisp-lanterns over a woven root-shrine glowing at its door, a ring
  // of small stones round them (two trees and a stone read as scenery)
  trunk(p, S / 2, F + 16, F - 14, 5, 171);
  canopy(p, S / 2, F - 18, 14, 9, 173, SACRED);
  wisp(p, S / 2 - 9, F - 10);
  wisp(p, S / 2 + 9, F - 11);
  bower(p, S / 2 - 9, F + 26, 18, 13, 175);
  p.rect(S / 2 - 1, F + 23, 2, 2, WISP[2]);
  for (const [x, gy] of [[1, F + 26], [S - 5, F + 26], [4, F + 31], [S - 8, F + 31]] as const) menhir(p, x, gy, 4, 7, 176 + x);
  ribbon(p, S / 2 + 4, F + 4, 5);
}

function thicket(p: Pix, F: number, S: number) {
  // a knot of living thorn as tall as a man: a dark heaped mass, lit on its upper left, thorny canes
  // whipping up out of it (two thin tangles read as a dirt stain)
  layer(p, (q) =>
    q.ellipse(S / 2, F + 6, 7.5, 9, (x, y, nx, ny) => {
      if (y > F + 14) return null;
      const v = -nx * 0.6 - ny * 0.8 + (hash2(x >> 1, y >> 1, 185) - 0.5) * 0.6;
      return v > 0.5 ? LOW[3] : v > 0.05 ? LOW[2] : v > -0.4 ? LOW[1] : LOW[0];
    }),
  );
  layer(p, (q) => {
    for (const [x0, x1, y1] of [[4, 2, F - 7], [8, 9, F - 9], [12, 14, F - 6], [6, 5, F - 4]] as const) {
      q.line(x0, F + 2, x1, y1, B[2]);
      q.set(x1, y1, THORN);
      q.set(x1 + 1, y1 + 2, THORN);
    }
  });
  for (let i = 0; i < 9; i++) {
    const x = 2 + Math.floor(hash2(i, 1, 186) * 12),
      y = F - 2 + Math.floor(hash2(i, 2, 186) * 14);
    if (p.has(x, y)) p.set(x, y, THORN);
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
  castle: hero(4, 56, (p, F, S) => heartOak(p, F, S, 2), [{ x: 18, y: 30, kind: 'magic' }]),
  farm: hero(2, 12, berryBower),
  barracks: hero(3, 26, lodge, [{ x: 24, y: 23, kind: 'smoke' }]),
  mill: hero(3, 18, bowyer),
  smith: hero(3, 16, thornwright, [{ x: 16, y: 46, kind: 'smoke' }]),
  stables: hero(3, 18, paddock),
  arcane: hero(3, 24, moonwell, [{ x: 24, y: 48, kind: 'magic' }]),
  aviary: hero(3, 14, drakeHollow),
  tower: hero(2, 36, briarWard, [{ x: 16, y: 16, kind: 'magic' }]),
  workshop: hero(3, 18, rotGarden),
  chapel: hero(3, 30, stoneCircle, [{ x: 24, y: 48, kind: 'magic' }]),
  grove: hero(2, 28, grove, [{ x: 16, y: 44, kind: 'magic' }]),
  thicket: hero(1, 12, thicket),
};
