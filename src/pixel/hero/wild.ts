/**
 * The Thornwild's buildings (first pass): grown, not built. Every structure is a living thing —
 * a hollow oak, a lodge woven under a tree, standing stones round a moonlit pool, a knot of
 * thorns — in dull bark, moss and leaf with a little cold green light, per docs/ART-DIRECTION.md.
 *
 * Draw functions work in canvas pixels; `F` is the y of the footprint's top row and the canvas is
 * `size*16` wide, `size*16 + top` tall. Team colour is the placeholder ramp (TK): a ribbon or a
 * painted wisp-lantern, never a whole roof. These skip weather.ts (they are drawn grim already).
 */
import { FLAME } from './gags';
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2, vnoise } from '../Pix';
import { TREES, type AncientKind } from '../elms/trees';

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

/** Straw thatch, weathered: a warm brown well off the meadow's green, so a roof never reads as a grass mound. */
const THATCH = [0x3e3020, 0x5a4730, 0x7a6442, 0x9a8258, 0xbca472];
/** Moonlight pooled in the well: the wisp ramp run up to a near-white core. */
const MOON = [0x4e6a3a, 0x6a8a4a, 0x9ec070, 0xd4ec9a, 0xeef8d0];
/** The Moonwell's dark water, deep → its faint silver-cyan rim (grey enough never to be taken for team cloth). */
const POOL = [0x161e22, 0x26343a, 0x5e7e7e, 0x8cb0ac];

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
// Production and tech

/** Low growth (bushes, turf) a step lighter than tree crowns: at the leaf ramp they read as black blobs on the meadow. */
function bowyer(p: Pix, F: number, S: number) {
  mat(p, F, S, 71);
  // a plank shed under a bark-shingle roof, and before it out in the open a rack of strung bows hung to
  // season, a straw target beside it (bows on the shed's dark wall read as a dark box; a tree crown stood on
  // its corner)
  const ground = F + 30,
    wy = F + 10,
    x0 = 6;
  layer(p, (q) => {
    for (let x = x0; x < S - 3; x++) {
      const k = (x - x0) % 4;
      for (let y = wy; y < ground; y++) q.set(x, y, k === 0 ? B[1] : k === 1 ? B[4] : B[3]);
    }
    q.rect(x0, wy, S - 3 - x0, 2, B[1]);
    // a shuttered window, propped open on a dim room
    q.rect(x0 + 5, wy + 5, 6, 5, INK);
    q.rect(x0 + 6, wy + 8, 4, 2, FORGE_DIM[1]);
    q.rect(x0 + 4, wy + 4, 8, 1, B[2]);
    q.rect(x0 + 4, wy + 10, 8, 1, B[4]);
    // the doorway at the right end, dim inside
    q.rect(S - 12, wy + 6, 7, ground - wy - 6, INK);
    q.rect(S - 11, ground - 3, 5, 1, B[0]);
    q.rect(S - 13, wy + 5, 9, 1, B[4]);
  });
  // posts and roof
  layer(p, (q) => {
    q.rect(x0 - 1, F + 8, 2, ground - F - 7, B[4]);
    q.rect(S - 4, F + 8, 2, ground - F - 7, B[3]);
    q.poly(
      [
        [x0 - 4, F + 10],
        [x0 + 2, F - 2],
        [S - 1, F - 2],
        [S, F + 10],
      ],
      B[3],
    );
    // overlapping rows of bark shingles
    const m = q.clone();
    for (let y = F - 2; y <= F + 10; y++)
      for (let x = 0; x <= S; x++) {
        if (!m.has(x, y) || y >= F + 8) continue;
        const row = (y - F + 2) % 4;
        const v = row === 3 ? SHINGLE[1] : (x + (((y - F + 2) >> 2) & 1) * 3) % 6 === 0 ? SHINGLE[1] : row === 0 ? SHINGLE[4] : SHINGLE[3];
        q.set(x, y, v);
      }
    q.rect(x0 - 4, F + 8, S - x0 + 5, 2, B[1]);
    q.rect(x0 + 2, F - 3, S - x0 - 3, 1, SHINGLE[4]);
  });
  // the bow rack out in front: two posts and a rail, strung bows hung from it, each a pale stave bent in an
  // arc, the string drawn straight across it
  const ry = F + 27,
    rf = F + 43;
  layer(p, (q) => {
    for (const x of [19, 40]) {
      q.rect(x, ry - 2, 2, rf - ry + 2, B[2]);
      q.rect(x, ry - 2, 1, rf - ry + 2, B[4]);
    }
    q.rect(18, ry, 24, 2, B[3]);
    q.rect(18, ry, 24, 1, B[4]);
  });
  const bows = [25, 30, 35, 39];
  layer(p, (q) => {
    for (const x of bows) {
      for (let j = 0; j <= 13; j++) q.set(x - Math.round(3 * Math.sin((Math.PI * j) / 13)), ry + 2 + j, j < 7 ? WEAVE[4] : WEAVE[3]);
      q.set(x, ry + 2, B[0]);
    }
  });
  layer(p, (q) => {
    for (const x of bows) q.line(x, ry + 3, x, ry + 14, BONE[2]);
  }, false);
  // a straw target on a tripod, two arrows in it
  layer(p, (q) => {
    const cx = 9,
      cy = F + 38;
    q.line(cx - 4, cy + 9, cx, cy, B[3]);
    q.line(cx + 4, cy + 9, cx, cy, B[3]);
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

/** Bark shingles, weathered a step paler than standing bark, so a roof stands off the grass. */
const SHINGLE = [0x3a2c20, 0x56432f, 0x735c42, 0x927858, 0xae9470];
/** A forge-lit bay's dim warm shadows, between bark and HEARTH[0]. */
const FORGE_DIM = [0x30241a, 0x48341c];

function thornwright(p: Pix, F: number, S: number) {
  // the thorn-smiths' forge: an open shed under a steep bark-shingled roof, its gable to the viewer, the
  // ridge running back, two great thorns crossed over the gable's peak; corner posts and a tie beam
  // frame a bay lit orange by the forge burning at its back, thorn-blades and tools racked on the wall;
  // out front a stone hearth burning bright beside a stump anvil with a blade glowing on it (a lean-to
  // grown off a tree read as a collapsed shed)
  const gy = F + 32,
    cx = 24,
    ax = cx,
    ay = F + 1,
    back = 13,
    eL = 4,
    eR = 44,
    eY = F + 13;
  // the bay, lit by the forge at its back: bright by the forge mouth, warm, dark in the far corners
  const fx = cx,
    fy = gy - 6;
  layer(p, (q) => {
    for (let x = eL + 4; x <= eR - 4; x++)
      for (let y = eY + 2; y < gy; y++) {
        const d = Math.hypot(x - fx, (y - gy) * 1.4) + (hash2(x, y, 84) - 0.5) * 2;
        q.set(x, y, d < 10 ? HEARTH[1] : d < 14 ? HEARTH[0] : d < 18 ? FORGE_DIM[1] : d < 23 ? FORGE_DIM[0] : B[0]);
      }
  });
  // the forge: a stone hearth against the back wall, fire in its mouth
  layer(p, (q) => {
    q.rect(fx - 5, fy - 3, 11, 8, STONE[1]);
    q.rect(fx - 5, fy - 3, 11, 1, STONE[3]);
    q.rect(fx - 5, fy - 2, 1, 7, STONE[2]);
    q.rect(fx - 3, fy, 7, 5, INK);
    q.rect(fx - 2, fy + 1, 5, 4, FLAME[0]);
    q.rect(fx - 1, fy + 2, 3, 3, FLAME[1]);
    q.set(fx, fy + 3, 0xf4ecd0);
    // its flue rising to the vent under the peak
    q.rect(fx - 1, eY + 2, 3, fy - eY - 5, STONE[1]);
    q.rect(fx - 1, eY + 2, 1, fy - eY - 5, STONE[2]);
  });
  // the smiths' tools hung from a rail on the back wall: thorn blades, tongs, a hammer
  const ry = eY + 4;
  layer(p, (q) => {
    q.rect(eL + 5, ry, 12, 1, B[3]);
    q.rect(eR - 16, ry, 12, 1, B[3]);
    const blade = (x: number, len: number) => {
      q.rect(x, ry + 1, 2, 3, B[2]);
      q.set(x, ry + 1, B[4]);
      for (let k = 0; k < len; k++) {
        const w = k < len * 0.4 ? 2 : 1,
          bx = x + Math.round(((k * k) / (len * len)) * 2);
        for (let i = 0; i < w; i++) q.set(bx + i, ry + 4 + k, i === 0 ? BONE[2] : THORN);
      }
    };
    blade(eL + 6, 10);
    blade(eR - 8, 11);
    q.line(eL + 12, ry + 1, eL + 10, ry + 9, STONE[2]);
    q.line(eL + 13, ry + 1, eL + 15, ry + 9, STONE[1]);
    q.set(eL + 12, ry + 1, STONE[3]);
    q.rect(eR - 13, ry + 1, 1, 7, B[4]);
    q.rect(eR - 15, ry + 8, 5, 3, STONE[2]);
    q.rect(eR - 15, ry + 8, 5, 1, STONE[3]);
  });
  // the corner posts, squared and lit on the left, and the tie beam across the gable's foot
  layer(p, (q) => {
    for (const x of [eL + 2, eR - 5]) {
      q.rect(x, eY + 1, 3, gy - eY, B[2]);
      q.rect(x, eY + 1, 1, gy - eY, B[4]);
      q.rect(x + 2, eY + 1, 1, gy - eY, B[1]);
    }
    q.rect(eL + 1, eY + 1, eR - eL - 1, 3, B[3]);
    q.rect(eL + 1, eY + 1, eR - eL - 1, 1, B[4]);
    q.rect(eL + 1, eY + 3, eR - eL - 1, 1, B[1]);
  });
  // the roof: two planes of bark shingles running back from the gable, the lit one on the left, the
  // ridge a lit pole between them
  layer(p, (q) => {
    const shingle = (lit: boolean) => (x: number, y: number) => {
      const row = (y - F + 40) % 3;
      const off = (Math.floor((y - F + 40) / 3) & 1) * 2;
      let i = lit ? 3 : 1;
      if (row === 2) i--;
      else if ((x + off) % 4 === 0) i--;
      else if (row === 0) i++;
      return SHINGLE[Math.max(0, Math.min(4, i))];
    };
    q.poly([[ax, ay - back], [ax, ay], [eL, eY], [eL, eY - back]], shingle(true));
    q.poly([[ax, ay - back], [eR, eY - back], [eR, eY], [ax, ay]], shingle(false));
    q.line(ax, ay - back, ax, ay, B[4]);
    q.line(ax + 1, ay - back, ax + 1, ay, B[1]);
  });
  // the gable: woven withies in the roof's shade, a smoke vent under the peak, thick lit barge boards
  layer(p, (q) => {
    q.poly([[ax, ay + 1], [eL + 2, eY + 1], [eR - 2, eY + 1]], (x, y) => ((x + y * 2) % 5 === 0 ? FORGE_DIM[0] : y & 1 ? B[1] : B[2]));
    q.rect(ax - 2, ay + 4, 5, 3, INK);
    q.set(ax, ay + 6, HEARTH[0]);
    for (let k = 0; k < 2; k++) {
      q.line(ax, ay + k, eL - 1, eY + k, k ? B[2] : B[4]);
      q.line(ax, ay + k, eR + 1, eY + k, k ? B[1] : B[3]);
    }
  });
  // two great thorns crossed over the peak, the crest of the thorn-smiths
  layer(p, (q) => {
    hornStroke(q, ax + 6, ay + 5, ax + 1, ay - 2, ax - 5, ay - 8, 3);
    hornStroke(q, ax - 6, ay + 5, ax - 1, ay - 2, ax + 5, ay - 8, 3);
  });
  // the hearth: a ring of stones, coals and a tall fire
  const hx = 33,
    hy = F + 42;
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
    q.rect(11, F + 40, 8, 5, B[2]);
    q.rect(11, F + 40, 2, 5, B[3]);
    q.ellipse(15, F + 40, 4, 1.2, WEAVE[3]);
    q.rect(11, F + 35, 9, 3, STONE[1]);
    q.rect(11, F + 35, 9, 1, STONE[3]);
    q.poly([[11, F + 35], [7, F + 35], [11, F + 37]], STONE[2]);
    q.rect(13, F + 38, 5, 2, STONE[0]);
  });
  p.line(12, F + 34, 18, F + 34, HEARTH[2]);
  p.set(19, F + 34, FLAME[1]);
  ribbon(p, eR - 3, eY + 4, 6);
}

/** The elk's coat: a dark brown, darkest at the shaggy neck, its rump pale; lit along the back. */
const ELK = [0x3a2c20, 0x5a4632, 0x7c6448, 0x9c8260, 0xbaa07c];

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
  // a lean-to along the back left, where the elk shelter: a thatch roof sloping down to the front on two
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
        // courses of thatch, each lit on its upper edge and shadowed under
        const course = (y - ridge + Math.round(vnoise(x * 0.3, 7, 161) * 2)) % 4;
        let i = t < 0.25 ? 3 : t < 0.7 ? 2 : 1;
        if (course === 0) i++;
        if (course === 3) i--;
        if (x < ex0 + 2 + (y - ridge) * -0.33 + 2) i++;
        if (hash2(x, y, 162) < 0.1) i--;
        return THATCH[Math.max(0, Math.min(4, i))];
      },
    );
    // the rafters' ends down its sides
    q.line(ex0 + 3, ridge, ex0 - 1, eave, WEAVE[3]);
    q.line(ex1 - 3, ridge, ex1 + 1, eave, WEAVE[2]);
    // its eave: the withy edge beam lit along its face, grass hanging ragged off it
    q.rect(ex0 - 1, eave, ex1 - ex0 + 3, 1, WEAVE[3]);
    q.rect(ex0 - 1, eave + 1, ex1 - ex0 + 3, 1, WEAVE[1]);
    for (let x = ex0; x <= ex1; x++) if (hash2(x, 0, 163) < 0.55) q.set(x, eave + 2, THATCH[hash2(x, 1, 164) < 0.5 ? 1 : 2]);
  });
  // the far antler, behind the head
  const x0 = S / 2 - 7,
    y0 = F + 20;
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
    // a lit rim along every upper and left edge of the coat, so the elk stands off the dark shelter
    const m = q.clone();
    for (let y = y0; y < y0 + 17; y++)
      for (let x = x0; x < x0 + 24; x++) {
        if (!m.has(x, y) || m.col(x, y) === TK[2] || m.col(x, y) === TK[4] || m.col(x, y) === INK) continue;
        if (!m.has(x, y - 1)) q.set(x, y, ELK[4]);
        else if (!m.has(x - 1, y) && y < y0 + 12) q.set(x, y, ELK[3]);
      }
  });
  // the near antler, over the head
  layer(p, (q) => antler(q, x0 + 16, y0, BONE[1], BONE[2]));
  layer(p, (q) => rail(q, 2, fr, S - 3, fr, S - 16));
  ribbon(p, S - 7, fr - 10, 5);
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

/** A sacred tree's leaf, silvered and pale, and its silver bark, so a Moonwell is never taken for a tree of the wood. */
const SACRED = [0x64764e, 0x849a68, 0xa6ba84, 0xc4d4a2, 0xdee8c0];
/** Its bark a warm pale ash, furrowed (a cool grey trunk read as a stone pillar). */
const ASH = [0x3c3226, 0x5a4b3a, 0x7a6850, 0x988468, 0xb4a084];

/**
 * The Moonwell's light by how full its store is (0 brimming … 3 dry): the pool, the shrine in the roots and
 * the sparks on the stones dim together toward dark water (Elms.wellFill; the lanterns in the tree stay lit).
 */
const WELL_LIGHT = {
  // (brimming a step brighter than it was drawn before it could empty, so full and waning read apart)
  core: [MOON[3], MOON[2], MOON[0], POOL[1]],
  mid: [MOON[2], MOON[1], POOL[2], POOL[0]],
  rim: [MOON[1], MOON[0], POOL[1], POOL[0]],
  shrine: [WISP[2], WISP[1], MOON[0], 0x2a3424],
  heart: [MOON[4], WISP[2], WISP[0], 0x34402c],
  tip: [MOON[4], MOON[3], WISP[1], 0x3e4a32],
};

function moonwellPool(p: Pix, F: number, S: number, lv = 0) {
  const W = WELL_LIGHT;
  // a pale silver-barked sacred tree, its broad crown in blossom and hung with wisp-lanterns, and at its
  // roots a shrine: a ring of small standing stones round a hollow brimming with cold light (a pale
  // crown on a trunk over a few pebbles was taken for a tree of the wood)
  const cx = S / 2,
    gy = F + 22;
  // a ring of squat blocks spaced evenly round the light, each a lit top over a shaded face, gaps between
  // them (flat stones touching read as paving; upright ones round the hollow read as teeth)
  const ring = (front: boolean) => {
    for (let deg = 18; deg < 360; deg += 36) {
      const a = (deg * Math.PI) / 180;
      if (Math.sin(a) > 0 !== front) continue;
      const x = Math.round(cx + Math.cos(a) * 14),
        y = Math.round(gy + 1 + Math.sin(a) * 6);
      layer(p, (q) => {
        q.rect(x - 1, y - 3, 4, 4, HOLY[1]);
        q.rect(x - 1, y - 3, 4, 1, HOLY[3]);
        q.rect(x - 1, y - 2, 1, 3, HOLY[2]);
        q.set(x + 2, y, HOLY[0]);
      });
      if (!front && deg > 200 && deg < 340 && lv < 2) p.set(x, y - 5, lv ? WISP[1] : WISP[2]);
    }
  };
  ring(false);
  // the light pooled inside the ring
  layer(p, (q) => q.ellipse(cx, gy + 1, 12, 4.5, (x, y, nx, ny) => (nx * nx + ny * ny < 0.4 ? W.core[lv] : hash2(x, y, 170) < 0.5 ? W.mid[lv] : W.rim[lv])), false);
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
  // a broad spreading crown, wider than the tree is tall, flat beneath: three big lobes, not a heap of clumps
  canopy(p, cx - 8, F - 14, 9, 7, 173, SACRED);
  canopy(p, cx + 8, F - 15, 9, 7, 174, SACRED);
  canopy(p, cx, F - 21, 12, 7, 172, SACRED);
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
    q.ellipse(cx, gy - 3, 2, 5, (x, y) => (y > gy - 1 ? null : W.shrine[lv]));
    q.rect(cx - 1, gy - 6, 2, 5, W.heart[lv]);
    q.set(cx - 1, gy - 7, W.tip[lv]);
  }, false);
  ring(true);
  ribbon(p, cx + 4, F - 6, 5);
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
export const moonwellAt = (lv: number) => hero(2, 28, (p, F, S) => moonwellPool(p, F, S, lv)).draw();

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
  // the Moonwell: a silver sacred tree over a ring of stones round a pool of moonlight
  farm: hero(2, 28, (p, F, S) => moonwellPool(p, F, S), [{ x: 16, y: 48, kind: 'magic' }]),
  mill: hero(3, 18, bowyer),
  smith: hero(3, 16, thornwright, [{ x: 33, y: 47, kind: 'smoke' }]),
  stables: hero(3, 18, paddock),
  chapel: hero(3, 30, stoneCircle, [{ x: 24, y: 48, kind: 'magic' }]),
  thicket: hero(1, 12, (p, F) => thicket(p, F)),
};
