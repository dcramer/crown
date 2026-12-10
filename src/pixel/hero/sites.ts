/**
 * Map sites of the flow economy: villages (captured by presence), ley stones and the ley wells
 * raised on them, and the mine works built over a gold vein.
 *
 * Draw functions work in canvas pixels; `F` is the y of the footprint's top row. Banners use the
 * team placeholder ramp (TEAM_KEY), so a neutral village flies grey and a claimed one its owner's colour.
 */
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2 } from '../Pix';
import { goldMine, orePile, ORE, rockHeap, TIMBER, type Vein } from './neutral';

const IRON = [0x26282c, 0x44474c, 0x6c7076];

const INK = 0x171717;
const W1 = 0xd3a061; // timber lit
const W2 = 0xbc8b4d; // timber
const W3 = 0x93674d; // timber shade
const W4 = 0x6a4a30; // timber deep
const DIRT = 0x99703b;
const MUD = 0x50391c;
const G1 = 0xd8d8d8;
const G2 = 0xb1b1b1;
const G3 = 0x818181;
const G4 = 0x515151;
// thatch, dark → light: straw kept under weathering's saturation band (warmer straw weathered to
// the walls' tan), its lit left hip brighter than the walls, its body darker
const TH = [0x50462e, 0x6a6048, 0x948a6c, 0xc4b68e];
const PLASTER = 0xe8dcc0;
const PLASTER_DK = 0xc4b494;
const GLOW = 0xe8c560;
const MOSS = 0x5d9c56;
// team placeholder ramp (swapped for the owner's colours at bake time)
const TK = [0xff00f0, 0xff00f1, 0xff00f2, 0xff00f3, 0xff00f4, 0xff00f5];
// ley light
const LEY = [0x45285e, 0x7c529b, 0x9c70b8, 0xc8a8ff, 0xeee0ff];
/** The ley well's crystal: deep violet to a hot lilac edge. */
const SHARD = [0x26143a, 0x42205e, 0x683a96, 0x9a62d0, 0xdcc0ff];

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

/** A flag on a pole, flying toward the left; `x,y` is the pole's foot. */
function banner(p: Pix, x: number, y: number, h: number) {
  layer(p, (q) => {
    q.rect(x, y - h, 1, h, W3);
    q.set(x, y - h - 1, GLOW);
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < 7; i++) {
        // a swallowtail, lit along its top
        if (i < 2 && j > 1 && j < 4) continue;
        q.set(x - 7 + i, y - h + 1 + j, TK[j === 0 ? 5 : j < 3 ? 4 : j < 5 ? 3 : 2]);
      }
  });
}

/** A thatched cottage: plaster walls in a timber frame under a hipped straw roof. */
/**
 * A thatched cottage: timbered plaster walls under a hipped straw roof. The roof's left hip takes
 * the light and its right hip falls into shade, its heavy eave throws a shadow down the wall, and
 * the straw is combed in rows (a flat tan roof read as a loaf).
 */
function cottage(p: Pix, x: number, base: number, w: number, wallH: number, roofH: number, seed: number) {
  layer(p, (q) => {
    // walls: plaster in a timber frame, the right bay in shade, the eave's shadow along the top
    q.rect(x, base - wallH, w, wallH, (xx) => (xx > x + w * 0.6 ? PLASTER_DK : PLASTER));
    q.rect(x, base - 1, w, 1, W4);
    for (const fx of [x, x + w - 1, x + Math.floor(w / 2)]) q.rect(fx, base - wallH, 1, wallH, W3);
    q.rect(x, base - wallH, w, 2, W4);
    // a plank door and a shuttered, lamplit window
    const dx = x + 2 + Math.floor(hash2(seed, 1, 5) * (w - 8));
    q.rect(dx, base - 6, 4, 6, 0x2e2219);
    q.rect(dx + 2, base - 6, 1, 6, W4);
    q.rect(dx, base - 6, 4, 1, W4);
    q.set(dx + 3, base - 3, GLOW);
    const wx = dx + 6 < x + w - 4 ? dx + 6 : x + 3;
    // a dark frame round a warm core
    q.rect(wx - 1, base - wallH + 2, 4, 4, W4);
    q.rect(wx, base - wallH + 3, 2, 2, 0xe0a048);
    q.set(wx, base - wallH + 3, 0xfff0b0);
  });
  layer(p, (q) => {
    const eave = base - wallH,
      peak = eave - roofH;
    const l0 = x - 2,
      r0 = x + w + 1,
      l1 = x + 3,
      r1 = x + w - 4;
    q.poly(
      [
        [l0, eave + 1],
        [l1, peak],
        [r1, peak],
        [r0, eave + 1],
      ],
      (xx, yy) => {
        const t = (yy - peak) / Math.max(1, eave + 1 - peak);
        // which face: the left hip, the front slope or the right hip
        const left = xx < l1 + (l0 - l1) * t + 2.5,
          right = xx > r1 + (r0 - r1) * t - 2.5;
        let k = left ? 3 : right ? 0 : t < 0.35 ? 2 : 1;
        // straw laid in vertical strokes (rows read as slate courses), the eave's lower edge in shade
        if (!right && hash2(xx, (yy - peak) >> 2, seed) < 0.3) k = Math.max(0, k - 1);
        if (yy >= eave) k = Math.max(0, Math.min(k, 1) - 1);
        return TH[k];
      },
    );
    // the ridge, bound dark, and a ragged fringe hanging from the eave
    q.rect(l1, peak, r1 - l1, 1, TH[0]);
    for (let xx = l0 + 1; xx < r0; xx++) if (hash2(xx, seed, 9) < 0.45) q.set(xx, eave + 2, TH[0]);
  });
}

/** A market village (core/Market.ts): its well gives way to two stalls under striped awnings in the holder's colour. */
function village(p: Pix, F: number, market = false) {
  // trodden yard
  layer(
    p,
    (q) =>
      q.ellipse(24, F + 30, 23, 15, (x, y) => {
        const v = hash2(x >> 1, y >> 1, 9);
        // (in 2px clumps: per-pixel speckle read as noise)
        return v < 0.08 ? MUD : v < 0.4 ? 0x8a6a3c : DIRT;
      }),
    false,
  );
  cottage(p, 3, F + 17, 17, 8, 9, 1);
  // a chimney stub on the first cottage (its smoke had nowhere to rise from)
  layer(p, (q) => {
    q.rect(14, F + 1, 3, 4, G3);
    q.rect(14, F + 1, 1, 4, G2);
    q.rect(13, F, 5, 1, G2);
  });
  cottage(p, 26, F + 15, 19, 8, 10, 2);
  // (a longer house in front: three of one silhouette read as a stamp)
  cottage(p, 5, F + 39, 24, 8, 9, 3);
  if (market) stalls(p, F);
  // the well: a round stone rim round dark water, two posts, a crossbar and a rope to the bucket
  else layer(p, (q) => {
    q.ellipse(37, F + 37, 6, 3, (x, y, nx, ny) => (nx * nx + ny * ny < 0.35 ? 0x2a3430 : y < F + 36 ? G1 : hash2(x, y, 3) < 0.5 ? G2 : G3));
    q.rect(33, F + 31, 1, 6, W3);
    q.rect(41, F + 31, 1, 6, W3);
    q.rect(33, F + 31, 9, 1, W2);
  });
  if (!market) {
    for (let y = F + 32; y < F + 35; y++) p.set(37, y, 0x8a7a5c);
    layer(p, (q) => q.rect(36, F + 34, 3, 2, 0x6a4e36));
  }
  // a barrel by the front house
  layer(p, (q) => {
    q.rect(29, F + 41, 3, 4, W2);
    q.rect(29, F + 42, 3, 1, W4);
  });
  banner(p, 46, F + 12, 22);
}

/** Two market stalls side by side in the yard: posts, a counter heaped with wares, an awning striped canvas and team. */
function stalls(p: Pix, F: number) {
  const WARES = [0x8a3a2a, 0xb08a3a, 0x6a7a3a, 0xc8b48a, 0x5a4a6a];
  for (const [x, y] of [[30, F + 29], [38, F + 33]] as [number, number][])
    layer(p, (q) => {
      // the counter on two posts, its wares in clumps
      q.rect(x, y + 4, 9, 3, (xx, yy) => (yy === y + 4 ? W1 : xx === x ? W4 : W2));
      for (let k = 0; k < 7; k++) q.set(x + 1 + k, y + 3, WARES[Math.floor(hash2(x + k, y, 31) * WARES.length)]);
      q.rect(x, y - 2, 1, 6, W3);
      q.rect(x + 8, y - 2, 1, 6, W3);
      // the awning, sloped down to the front: stripes of canvas and the holder's colour
      for (let j = 0; j < 3; j++) for (let i = -1; i < 10; i++) q.set(x + i, y - 4 + j, ((i + 1) >> 1) % 2 ? 0xd8ccb0 : TK[j ? 2 : 4]);
      for (let i = -1; i < 10; i += 2) q.set(x + i, y - 1, TK[1]);
    });
}

/** Standing stones in a ring; the well variant raises a glowing ley shard in the middle. */
/** A standing stone: tapered to a broken top, lit down its left, shaded down its right, mossy at the foot. */
function menhir(p: Pix, x: number, base: number, h: number, w: number, lean: number, rune: number) {
  layer(p, (q) => {
    for (let j = 0; j < h; j++) {
      const t = j / h;
      // narrows toward a ragged top
      const hw = (w / 2) * (t < 0.2 ? 0.6 + t * 2 : 1);
      const cx = x + lean * (1 - t) * 1.5;
      const y = base - h + j;
      for (let xx = Math.round(cx - hw); xx <= Math.round(cx + hw - 0.5); xx++) {
        const u = (xx + 0.5 - (cx - hw)) / (hw * 2);
        let c = u < 0.3 ? G1 : u < 0.7 ? G2 : G3;
        if (j === 0) c = G1;
        if (j > h - 3 && hash2(xx, j, 4) < 0.5) c = MOSS;
        q.set(xx, y, c);
      }
    }
  });
  // a rune cut into the face, glowing with the ley: a short stroke with a tick
  const ry = base - Math.floor(h * 0.6);
  for (let k = 0; k < 3; k++) p.set(Math.round(x) + (k === 1 ? -1 : 0), ry + k, rune);
}

function stones(p: Pix, F: number, well: boolean) {
  layer(
    p,
    (q) =>
      q.ellipse(16, F + 18, 15, 11, (x, y, nx, ny) => {
        // turf a touch richer than the sward, its rim dithered away into it (a hard dark disc read as a hole)
        if (nx * nx + ny * ny > 0.7 && hash2(x >> 1, y >> 1, 22) < 0.5) return null;
        const v = hash2(x, y, 21);
        return v < 0.15 ? 0x3c5a34 : v < 0.6 ? 0x4a6e3e : 0x56803e;
      }),
    false,
  );
  const ring: [number, number, number, number, number][] = [
    [5, F + 13, 10, 4, -1],
    [16, F + 9, 12, 5, 0],
    [27, F + 13, 9, 4, 1],
    [7, F + 25, 8, 4, 0],
    [25, F + 25, 9, 5, -1],
  ];
  // ley veins in the turf: faint broken threads from the altar to each stone (a full ring of dots
  // read as a selection circle)
  // (round the well's crystal they crossed it as stray lines: veins only for the bare stones)
  for (const [x, base] of well ? [] : ring)
    for (let k = 2; k < 9; k++) {
      const t = k / 10;
      const vx = Math.round(16 + (x - 16) * t),
        vy = Math.round(F + 18 + (base - 1 - (F + 18)) * t);
      if (hash2(vx, vy, 23) < 0.7) p.set(vx, vy, well ? LEY[2] : LEY[0]);
    }
  // back stones first so the front ones overlap them
  for (const [x, base, h, w, lean] of ring.sort((a, b) => a[1] - b[1])) menhir(p, x, base, h, w, lean, LEY[2]);
  if (well) {
    // the shard: a crystal of deep violet in three facets (a lit left face, a mid face, a dark right
    // face, split by a facet line), its tip chipped and leaning, glowing faintly on the turf
    p.ellipse(16, F + 20, 6, 2, (x, y) => (hash2(x >> 1, y, 24) < 0.6 ? LEY[1] : null));
    layer(p, (q) => {
      q.poly(
        [
          [18, F - 15],
          [20, F - 11],
          [21, F - 1],
          [19, F + 20],
          [13, F + 20],
          [11, F + 4],
        ],
        (x, y) => {
          // the facet line runs from the tip down to the base, a little left of centre
          const line = 18 - ((y - (F - 15)) / 35) * 3;
          // (deep violet, not the stones' pale lilac: the shard read as candy)
          return x < line - 2 ? SHARD[3] : x < line ? SHARD[2] : x < line + 1 ? SHARD[4] : x < line + 3 ? SHARD[1] : SHARD[0];
        },
      );
    });
    p.set(18, F - 14, SHARD[4]);
    banner(p, 6, F + 6, 10);
  } else {
    // the altar: a low slab, lit on top, a rune burning on it
    layer(p, (q) => {
      q.rect(12, F + 16, 8, 4, G2);
      q.rect(12, F + 16, 8, 1, G1);
      q.rect(18, F + 17, 2, 3, G3);
    });
    p.rect(15, F + 17, 2, 1, LEY[3]);
  }
}

function leyStones(p: Pix, F: number) {
  stones(p, F, false);
}
function leyWell(p: Pix, F: number) {
  stones(p, F, true);
}

/**
 * The worked vein: the gold mine's heap with a headframe seated over a shaft on its crag, its
 * winding wheel turning a cable down the shaft, rails out of the mouth to an ore cart heaped with
 * gold, and the owner's banner planted on the shoulder.
 */
function mineWorks(p: Pix, F: number, S: number, vein: Vein = 'rich') {
  const base = new Pix(S, S + 18);
  goldMine(base, 18, S, true, vein);
  p.blit(base, 0, F - 18);
  const T = TIMBER,
    y0 = F - 18; // the mine's own canvas top
  // the shaft collar on the crag: a square of squared timbers round a black hole
  const cy0 = y0 + 13;
  layer(p, (q) => {
    q.rect(20, cy0, 14, 4, T[2]);
    q.rect(20, cy0, 14, 1, T[3]);
    q.rect(20, cy0 + 3, 14, 1, T[1]);
    q.rect(23, cy0 + 1, 8, 2, 0x140f0c);
  });
  // the headframe: an open trestle of two raking legs on the collar's ends, a cross-tie and a cap,
  // each timber inked on its own so the gaps between them stay open
  const top = y0 - 6;
  const beam = (fn: (q: Pix) => void) => layer(p, fn);
  beam((q) => {
    q.line(19, cy0 + 1, 24, top, T[3]);
    q.line(20, cy0 + 1, 25, top, T[2]);
  });
  beam((q) => {
    q.line(35, cy0 + 1, 30, top, T[2]);
    q.line(34, cy0 + 1, 29, top, T[1]);
  });
  beam((q) => {
    q.rect(22, top + 8, 11, 1, T[2]);
  });
  beam((q) => {
    q.rect(23, top, 9, 2, T[2]);
    q.rect(23, top, 9, 1, T[3]);
  });
  // the winding wheel on the cap: an open rim with four spokes and an iron hub, so it reads as a wheel
  const wx = 27,
    wy = top - 3;
  const wheel = new Pix(p.w, p.h);
  wheel.ellipse(wx, wy, 4.6, 4.6, (x, y, nx, ny) => {
    const r = Math.hypot(nx, ny);
    if (r > 0.72) return -nx - ny > 0.4 ? T[3] : r > 0.9 ? T[1] : T[2];
    if (x === wx || y === wy) return T[2];
    return null;
  });
  wheel.outline(INK);
  p.blit(wheel, 0, 0);
  p.set(wx, wy, IRON[2]);
  // the cable from the wheel's rim down the shaft
  for (let y = wy + 3; y < cy0 + 2; y++) if (y < top || y > top + 1) p.set(wx + 3, y, IRON[2]);

  // rails out of the mouth, bending away to the right along the foot of the heap
  const ry = F + 43;
  layer(
    p,
    (q) => {
      for (let x = 22; x <= 46; x += 3) q.rect(x, ry - 2, 1, 4, T[1]);
      q.rect(20, F + 40, 1, 2, IRON[2]);
      q.rect(27, F + 40, 1, 1, IRON[2]);
      q.rect(27, ry - 2, 21, 1, IRON[2]);
      q.rect(20, ry + 1, 28, 1, IRON[2]);
      q.set(21, ry, IRON[2]);
      q.set(28, ry - 3, IRON[2]);
    },
    false,
  );
  // the ore cart on the siding: an iron-banded tub heaped with gold, on two small wheels
  const cx = 33,
    cy = F + 32;
  if (vein === 'rich') orePile(p, cx + 6, cy + 2, 6, 4, 9);
  else if (vein === 'thin') orePile(p, cx + 6, cy + 2, 3, 2, 9);
  layer(p, (q) => {
    q.poly(
      [
        [cx, cy + 1],
        [cx + 13, cy + 1],
        [cx + 12, cy + 8],
        [cx + 1, cy + 8],
      ],
      T[2],
    );
    q.rect(cx, cy + 1, 13, 1, IRON[2]);
    q.rect(cx + 1, cy + 2, 11, 1, T[3]);
    q.rect(cx + 1, cy + 5, 11, 1, IRON[1]);
    q.rect(cx + 1, cy + 7, 11, 1, T[1]);
    for (const x of [cx + 1, cx + 11]) q.rect(x, cy + 2, 1, 6, IRON[1]);
  });
  layer(p, (q) => {
    for (const x of [cx + 3, cx + 9]) {
      q.ellipse(x, cy + 9, 1.6, 1.6, IRON[0]);
      q.set(x - 1, cy + 8, IRON[2]);
    }
  });
  // a sack of ore and a pick by the cart
  layer(p, (q) => {
    q.ellipse(46, F + 36, 2, 3, 0x6a5a42);
    q.set(45, F + 34, 0x8a7656);
  });

  queueRope(p, F + 46);

  banner(p, 10, F + 20, 20);
  banner(p, 46, F + 24, 18);
}

/** A queue rope on three turned posts beside the mine's door, the kind kept outside a counting house. Feet on row `by`. */
function queueRope(p: Pix, by: number) {
  const xs = [2, 8, 14];
  layer(p, (q) => {
    for (const x of xs) {
      q.rect(x, by - 7, 1, 8, TIMBER[2]);
      q.rect(x - 1, by - 9, 3, 2, 0x8a6e3a);
      q.set(x - 1, by - 9, 0xb89858);
      q.rect(x - 1, by, 3, 1, TIMBER[1]);
    }
  });
  // a pale hemp rope sagging between each pair of posts (red would read as team colour)
  for (let i = 0; i + 1 < xs.length; i++)
    for (let x = xs[i] + 1; x < xs[i + 1]; x++) {
      const d = Math.min(x - xs[i], xs[i + 1] - x);
      const y = by - 8 + (d > 2 ? 2 : d > 1 ? 1 : 0);
      p.set(x, y, 0xb0a080);
      p.set(x, y + 1, 0x6a5e48);
    }
}

/** A treasure chest: iron-bound oak, a glint of gold under the lid. */
function crate(p: Pix, F: number) {
  // an iron-bound chest, its domed lid ajar on a glint of gold (in weathered timber with a tan
  // "gold" square it read as a plain box)
  const T = TIMBER;
  layer(p, (q) => {
    q.rect(3, F + 5, 10, 6, (x, y) => (x === 3 ? T[3] : y === F + 10 ? T[1] : T[2]));
    // the lid, domed and lit along its crown, lifted a little
    q.rect(3, F + 1, 10, 3, (x, y) => (y === F + 1 ? T[3] : x > 9 ? T[1] : T[2]));
    q.rect(4, F, 8, 1, T[3]);
  });
  // iron bands and a lock plate
  for (const x of [5, 10]) {
    p.rect(x, F, 1, 4, IRON[1]);
    p.rect(x, F + 5, 1, 6, IRON[1]);
  }
  p.rect(7, F + 6, 2, 2, IRON[2]);
  // the gap under the lid, full of gold
  p.rect(4, F + 4, 8, 1, ORE[1]);
  p.set(6, F + 4, ORE[3]);
  p.set(9, F + 4, ORE[4]);
  p.set(11, F + 4, ORE[2]);
}

/**
 * A relic: a black-iron reliquary on a cracked stone plinth, a violet gem glowing through its grille,
 * and a thin shaft of pale aether standing straight up out of it, thinning as it rises.
 */
function relic(p: Pix, F: number) {
  // a lit core with a softer edge, solid low down and breaking up only near its top
  for (let y = 0; y < F - 7; y++) {
    const t = y / (F - 7);
    if (t > 0.3 || hash2(8, y, 7) < t * 3) p.set(8, y, t > 0.4 ? LEY[4] : LEY[3]);
    if (t > 0.55 || hash2(7, y, 9) < t) p.set(7, y, LEY[3]);
  }
  layer(p, (q) => {
    // plinth: two stepped blocks, lit top edge, a crack
    q.rect(2, F + 8, 12, 4, (x, y) => (y === F + 8 ? G2 : x === 2 ? G3 : G4));
    q.rect(4, F + 5, 8, 3, (x, y) => (y === F + 5 ? G2 : x === 4 ? G3 : G4));
  });
  p.set(9, F + 9, INK);
  p.set(10, F + 10, INK);
  layer(p, (q) => {
    // the reliquary: a peaked iron casket, brass corners
    q.rect(5, F - 3, 6, 8, (x, y) => (x === 5 ? 0x4e4c52 : y === F - 3 ? 0x5e5c62 : 0x2e2c32));
    q.rect(6, F - 5, 4, 2, 0x3e3c42);
    q.rect(7, F - 6, 2, 1, 0x3e3c42);
    for (const [x, y] of [
      [5, F - 3],
      [10, F - 3],
      [5, F + 4],
      [10, F + 4],
    ])
      q.set(x, y, 0x8a6e3a);
  });
  // the gem behind an iron grille
  for (let y = F - 1; y <= F + 2; y++)
    for (let x = 7; x <= 8; x++) p.set(x, y, (x + y) % 2 ? LEY[3] : LEY[2]);
  p.set(7, F - 1, LEY[4]);
  p.set(8, F - 7, 0x8a6e3a);
}

/**
 * A monster lair: a jagged crag of dark stone over a ragged cave mouth, eyes in the dark, a ring of
 * sharpened stakes with skulls, bones and a ribcage strewn on trampled earth.
 */
/** A monster lair; a graded den (core/Dens.ts) shows how hungry by what it keeps at its mouth: a Restless Den more
 * skulls on stakes, a Hungry Den a heap of them and two torn red banners besides. */
function lair(p: Pix, F: number, grade = 0) {
  // trampled, dark earth
  layer(
    p,
    (q) =>
      q.ellipse(24, F + 32, 23, 12, (x, y) => {
        const v = hash2(x, y, 31);
        return v < 0.2 ? 0x241e16 : v < 0.6 ? 0x342a1e : 0x3e3224;
      }),
    false,
  );
  // the crag: a dark heap of broken stone in the mines' rock, lit from the upper left
  rockHeap(
    p,
    [
      [24, F - 2, 12, 9, 61],
      [14, F + 6, 9, 9, 62],
      [34, F + 5, 9, 10, 63],
      [8, F + 20, 7, 10, 64],
      [40, F + 20, 7, 10, 65],
    ],
    -0.22,
  );
  // the mouth: a ragged hollow, black at its rim, with a dull red glow deep inside where something
  // waits (a flat black blot had no depth)
  layer(p, (q) => {
    q.ellipse(24, F + 22, 10, 9, (x, y) => {
      const t = (y - (F + 13)) / 18,
        dx = Math.abs(x - 24) / 10;
      const g = t - dx * 0.5 + (hash2(x, y, 37) - 0.5) * 0.1;
      return g > 0.7 ? 0x3a1410 : g > 0.55 ? 0x24100c : 0x0e0a08;
    });
    q.rect(14, F + 26, 21, 5, 0x0e0a08);
  });
  // eyes in the dark
  for (const [x, y] of [[21, F + 21], [24, F + 21]] as const) {
    p.set(x, y, 0xd03020);
    p.set(x + 1, y, 0x8a2018);
  }
  // stakes topped with skulls (a 5×4 skull with sockets and teeth reads at 3×; a 2px blob didn't),
  // and bones before the mouth
  const BONE = [0x6e665a, 0x9a9280, 0xc4bca4];
  for (const [x, y, h] of [
    [6, F + 34, 13],
    [41, F + 33, 15],
    [45, F + 37, 10],
  ] as const) {
    layer(p, (q) => {
      q.rect(x, y - h, 1, h, W4);
      q.rect(x - 2, y - h - 4, 5, 3, BONE[2]);
      q.rect(x - 1, y - h - 1, 3, 1, BONE[1]);
      q.set(x + 2, y - h - 3, BONE[1]);
    });
    p.set(x - 1, y - h - 3, INK);
    p.set(x + 1, y - h - 3, INK);
    p.set(x, y - h - 1, INK);
  }
  layer(p, (q) => {
    // a ribcage and scattered bones, lit on top
    q.rect(13, F + 34, 9, 1, BONE[2]);
    for (let i = 0; i < 4; i++) q.rect(14 + i * 2, F + 35, 1, 3, BONE[1]);
    for (const [x, y] of [
      [30, F + 37],
      [36, F + 35],
      [9, F + 38],
    ])
      q.rect(x, y, 4, 1, BONE[2]);
  });
  if (grade) denMarks(p, F, grade);
}

/** What a graded den keeps at its mouth: skulls on stakes at its corners, and at a Hungry Den more of them, a heap of
 * skulls before the mouth and two torn red banners either side of it. */
function denMarks(p: Pix, F: number, grade: number) {
  const BONE = [0x6e665a, 0x9a9280, 0xc4bca4];
  const RAG = [0x5a1410, 0x7a2018, 0x9a2c20];
  // (the lair's own 5×4 skull: smaller read as a blob)
  const skull = (x: number, y: number) => {
    layer(p, (q) => {
      q.rect(x - 2, y - 3, 5, 3, BONE[2]);
      q.rect(x - 1, y, 3, 1, BONE[1]);
      q.set(x + 2, y - 2, BONE[1]);
    });
    p.set(x - 1, y - 2, INK);
    p.set(x + 1, y - 2, INK);
    p.set(x, y, INK);
  };
  const stakes: [number, number, number][] = grade > 1 ? [[2, F + 43, 12], [46, F + 43, 12], [9, F + 46, 9], [39, F + 46, 9]] : [[2, F + 43, 12], [46, F + 43, 12]];
  for (const [x, y, h] of stakes) {
    layer(p, (q) => q.rect(x, y - h, 1, h, W4));
    skull(x, y - h - 1);
  }
  if (grade < 2) return;
  for (const [x, y] of [[18, F + 44], [24, F + 45], [30, F + 44], [21, F + 40], [27, F + 40], [24, F + 36]]) skull(x, y);
  for (const x of [10, 37]) {
    layer(p, (q) => {
      q.rect(x, F + 2, 1, 32, W4);
      q.rect(x - 1, F + 2, 3, 1, W3);
      // the rag hangs from the crossbar, torn ragged at its foot
      for (let c = 0; c < 5; c++) {
        const len = 11 + Math.floor(hash2(x + c, 7, 151) * 5);
        for (let y = 0; y < len; y++) q.set(x + 1 + c, F + 3 + y, c === 0 ? RAG[0] : y < 2 ? RAG[2] : RAG[1]);
      }
    });
  }
}
/**
 * A bridge-warden's post at mid-span (the deck itself is painted with the terrain): a tarred,
 * iron-banded post with a gallows arm and a small hanging lantern, its glow the only warm light on
 * the river. (No fire emitter: a flame on a bridge reads as the bridge burning.)
 */
function bridgePost(p: Pix, F: number) {
  layer(p, (q) => {
    // the post, lit on its left edge, two iron bands
    q.rect(6, F - 10, 3, 17, (x) => (x === 6 ? W1 : x === 7 ? W2 : W3));
    for (const y of [F - 6, F + 3]) q.rect(6, y, 3, 1, G3);
    // the gallows arm and its brace
    q.rect(6, F - 11, 8, 2, (x, y) => (y === F - 11 ? W2 : W3));
    q.line(8, F - 6, 11, F - 9, W3);
  });
  layer(p, (q) => {
    // the lantern: an iron cage with a warm core
    q.rect(10, F - 8, 5, 6, G4);
    q.rect(11, F - 7, 3, 4, 0xf0a020);
    q.rect(11, F - 7, 2, 2, 0xffd860);
    q.rect(11, F - 9, 3, 1, G3);
  });
}

/** The mine works over a vein in a given state (the `thin` and `spent` stages). */
export function mineWorksVein(vein: Vein): Pix {
  const p = new Pix(48, 48 + 30);
  mineWorks(p, 30, 48, vein);
  return p;
}

/** A village on a Market Road (render/Looks.ts gives it links 1). */
export const MARKET_VILLAGE = hero(3, 24, (p, F) => village(p, F, true), [{ x: 15, y: 23, kind: 'smoke' }]);

/** A Restless and a Hungry Den (render/Looks.ts gives them links 1 and 2). */
export const LAIR_GRADED = [1, 2].map((k) => hero(3, 12, (p, F) => lair(p, F, k), [{ x: 41, y: 6, kind: 'smoke' }]));

export const SITES_HERO: Partial<Record<BuildingKey, Hero>> = {
  bridge: hero(1, 14, bridgePost),
  crate: hero(1, 4, crate),
  relic: hero(1, 30, relic, [{ x: 8, y: 22, kind: 'magic' }]),
  lair: hero(3, 12, (p, F) => lair(p, F), [{ x: 41, y: 6, kind: 'smoke' }]),
  village: hero(3, 24, (p, F) => village(p, F), [{ x: 15, y: 23, kind: 'smoke' }]),
  leystone: hero(2, 14, leyStones),
  leywell: hero(2, 28, leyWell, [{ x: 16, y: 12, kind: 'magic' }]),
  mineworks: hero(3, 30, mineWorks),
};
