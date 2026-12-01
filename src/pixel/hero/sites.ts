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
import { goldMine, orePile, TIMBER, type Vein } from './neutral';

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
const TH = [0x6e5228, 0x9a7838, 0xc49c4c, 0xe0c070]; // thatch, dark → light
const PLASTER = 0xe8dcc0;
const PLASTER_DK = 0xc4b494;
const WIN = 0x3a3a52;
const GLOW = 0xe8c560;
const MOSS = 0x5d9c56;
// team placeholder ramp (swapped for the owner's colours at bake time)
const TK = [0xff00f0, 0xff00f1, 0xff00f2, 0xff00f3, 0xff00f4, 0xff00f5];
// ley light
const LEY = [0x45285e, 0x7c529b, 0x9c70b8, 0xc8a8ff, 0xeee0ff];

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
function cottage(p: Pix, x: number, base: number, w: number, wallH: number, roofH: number, seed: number) {
  layer(p, (q) => {
    // walls
    q.rect(x, base - wallH, w, wallH, (xx) => (xx === x ? PLASTER_DK : PLASTER));
    q.rect(x, base - wallH, w, 1, W3);
    q.rect(x, base - 1, w, 1, W4);
    for (const fx of [x, x + w - 1, x + Math.floor(w / 2)]) q.rect(fx, base - wallH, 1, wallH, W3);
    // door and a lit window
    const dx = x + 2 + Math.floor(hash2(seed, 1, 5) * (w - 7));
    q.rect(dx, base - 5, 3, 5, W4);
    q.set(dx + 2, base - 3, GLOW);
    const wx = dx + 4 < x + w - 3 ? dx + 4 : x + 2;
    q.rect(wx, base - wallH + 2, 2, 2, hash2(seed, 2, 5) < 0.6 ? GLOW : WIN);
  });
  layer(p, (q) => {
    // hipped roof: eaves overhang the walls, ridge set back; straw rows dither dark to light
    const eave = base - wallH,
      peak = eave - roofH;
    q.poly(
      [
        [x - 2, eave + 1],
        [x + 3, peak],
        [x + w - 4, peak],
        [x + w + 1, eave + 1],
      ],
      (xx, yy) => {
        const t = (yy - peak) / Math.max(1, eave + 1 - peak);
        let k = t < 0.2 ? 3 : t < 0.55 ? 2 : 1;
        if ((yy - peak) % 3 === 2 && hash2(xx, yy, seed) < 0.7) k = Math.max(0, k - 1);
        if (xx < x + 2 + (yy - peak) * -0.2) k = Math.max(0, k - 1);
        return TH[k];
      },
    );
    q.rect(x + 3, peak, w - 7, 1, TH[3]);
  });
}

function village(p: Pix, F: number) {
  // trodden yard
  layer(
    p,
    (q) =>
      q.ellipse(24, F + 30, 23, 15, (x, y) => {
        const v = hash2(x, y, 9);
        return v < 0.08 ? MUD : v < 0.4 ? 0x8a6a3c : DIRT;
      }),
    false,
  );
  // a short wattle fence along the back
  layer(p, (q) => {
    for (let x = 2; x < 46; x += 4) q.rect(x, F + 2, 1, 4, W3);
    q.rect(2, F + 3, 43, 1, W2);
  });
  cottage(p, 3, F + 17, 17, 8, 9, 1);
  cottage(p, 26, F + 15, 19, 8, 10, 2);
  cottage(p, 9, F + 39, 17, 8, 9, 3);
  // the well: a stone ring under a little roof
  layer(p, (q) => {
    q.ellipse(36, F + 37, 5, 3, (x, y) => (y < F + 36 ? G1 : hash2(x, y, 3) < 0.5 ? G2 : G3));
    q.ellipse(36, F + 37, 3, 1, 0x2a3a52);
    q.rect(32, F + 28, 1, 8, W3);
    q.rect(40, F + 28, 1, 8, W3);
    q.poly(
      [
        [30, F + 29],
        [33, F + 25],
        [39, F + 25],
        [42, F + 29],
      ],
      (x) => (x < 36 ? TH[2] : TH[1]),
    );
  });
  // haystack and a barrel
  layer(p, (q) => {
    q.ellipse(42, F + 22, 4, 3, (x, y) => (y < F + 21 ? TH[3] : TH[2]));
    q.rect(29, F + 41, 3, 4, W2);
    q.rect(29, F + 42, 3, 1, W4);
  });
  banner(p, 46, F + 12, 22);
}

/** Standing stones in a ring; the well variant raises a glowing ley shard in the middle. */
function stones(p: Pix, F: number, well: boolean) {
  layer(
    p,
    (q) =>
      q.ellipse(16, F + 18, 15, 11, (x, y) => {
        const v = hash2(x, y, 21);
        return v < 0.15 ? 0x3c5a34 : v < 0.6 ? 0x4a6e3e : 0x56803e;
      }),
    false,
  );
  // faint ley lines in the turf
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    p.set(Math.round(16 + Math.cos(a) * 9), Math.round(F + 18 + Math.sin(a) * 6), well ? LEY[2] : LEY[1]);
  }
  const ring: [number, number, number][] = [
    [5, F + 13, 9],
    [16, F + 9, 11],
    [27, F + 13, 9],
    [7, F + 25, 8],
    [25, F + 25, 8],
  ];
  // back stones first so the front ones overlap them
  for (const [x, base, h] of ring.sort((a, b) => a[1] - b[1]))
    layer(p, (q) => {
      q.rect(x - 1, base - h, 3, h, (xx, yy) => (yy === base - h ? (hash2(xx, 1, 4) < 0.5 ? MOSS : G1) : xx === x - 1 ? G1 : xx === x ? G2 : G3));
      q.set(x, base - Math.floor(h / 2), well ? LEY[3] : LEY[1]);
    });
  if (well) {
    // the shard: a tall crystal, lit violet-white, with team pennants on the side stones
    layer(p, (q) => {
      q.poly(
        [
          [16, F - 14],
          [20, F + 2],
          [17, F + 20],
          [15, F + 20],
          [12, F + 2],
        ],
        (x, y) => (y < F - 6 ? LEY[4] : x < 16 ? LEY[3] : x < 18 ? LEY[2] : LEY[1]),
      );
    });
    p.set(15, F - 8, 0xffffff);
    p.set(15, F - 7, 0xffffff);
    banner(p, 6, F + 6, 10);
  } else {
    layer(p, (q) => {
      q.ellipse(16, F + 18, 4, 2, G2);
      q.rect(14, F + 17, 4, 1, LEY[2]);
    });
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

  banner(p, 10, F + 20, 20);
  banner(p, 46, F + 24, 18);
}

/** A treasure chest: iron-bound oak, a glint of gold under the lid. */
function crate(p: Pix, F: number) {
  layer(p, (q) => {
    q.rect(3, F + 4, 10, 7, (x, y) => (y === F + 4 ? W1 : x === 3 ? W3 : W2));
    q.rect(3, F + 2, 10, 2, (x) => (x < 8 ? W1 : W2));
    for (const x of [5, 10]) q.rect(x, F + 2, 1, 9, G3);
    q.rect(7, F + 6, 2, 2, 0xe8c560);
  });
  p.set(6, F + 3, 0xffe8a0);
  p.set(11, F + 3, 0xe8c560);
}

/** A relic: a black-iron reliquary on a cracked stone plinth, a violet gem glowing through its grille. */
function relic(p: Pix, F: number) {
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
function lair(p: Pix, F: number) {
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
  // the crag: a jagged outline, faceted, lit from the upper left
  const pts: [number, number][] = [
    [3, F + 30],
    [6, F + 14],
    [10, F + 10],
    [12, F + 2],
    [17, F - 2],
    [20, F - 8],
    [24, F - 4],
    [28, F - 9],
    [32, F - 2],
    [36, F + 1],
    [39, F + 8],
    [43, F + 12],
    [46, F + 30],
  ];
  layer(p, (q) => {
    q.poly(pts, (x, y) => {
      // facets: bands by a slanted hash, lighter toward the upper left
      const f = hash2((x + y) >> 2, (y - x) >> 3, 34);
      const lit = x < 20 && y < F + 14;
      if (lit) return f < 0.5 ? G2 : G3;
      return f < 0.35 ? G3 : f < 0.85 ? G4 : 0x3a3a3e;
    });
  });
  // fissures down the rock
  for (const [x0, y0, x1, y1] of [
    [20, F - 6, 18, F + 8],
    [30, F - 6, 33, F + 10],
    [12, F + 4, 9, F + 16],
  ])
    layer(p, (q) => q.line(x0, y0, x1, y1, 0x26262a), false);
  // the mouth: two overlapping hollows, ragged, black within
  layer(p, (q) => {
    q.ellipse(24, F + 22, 9, 8, 0x0a0806);
    q.ellipse(20, F + 25, 6, 5, 0x0a0806);
    q.ellipse(29, F + 25, 5, 5, 0x0a0806);
    q.rect(15, F + 25, 19, 5, 0x0a0806);
  });
  // eyes in the dark
  p.set(22, F + 20, 0xd03020);
  p.set(25, F + 20, 0xd03020);
  // stakes with skulls, and bones before the mouth
  layer(p, (q) => {
    for (const [x, y, h] of [
      [6, F + 34, 12],
      [41, F + 33, 14],
      [45, F + 36, 9],
    ]) {
      q.rect(x, y - h, 1, h, W4);
      q.set(x, y - h - 1, W3);
      q.ellipse(x, y - h - 2, 2, 2, 0xb8ae96);
    }
    // a ribcage and scattered bones
    for (let i = 0; i < 4; i++) q.rect(14 + i * 2, F + 35, 1, 3, 0xb8ae96);
    q.rect(13, F + 34, 9, 1, 0xb8ae96);
    for (const [x, y] of [
      [30, F + 37],
      [36, F + 35],
      [9, F + 38],
    ])
      q.rect(x, y, 4, 1, 0xb8ae96);
  });
  for (const [x, y] of [
    [6, F + 20],
    [41, F + 17],
    [45, F + 25],
  ]) {
    p.set(x - 1, y, INK);
    p.set(x + 1, y, INK);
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

export const SITES_HERO: Partial<Record<BuildingKey, Hero>> = {
  bridge: hero(1, 14, bridgePost),
  crate: hero(1, 4, crate),
  relic: hero(1, 10, relic, [{ x: 8, y: 2, kind: 'magic' }]),
  lair: hero(3, 12, lair, [{ x: 41, y: 6, kind: 'smoke' }]),
  village: hero(3, 24, village, [{ x: 12, y: 14, kind: 'smoke' }]),
  leystone: hero(2, 14, leyStones),
  leywell: hero(2, 28, leyWell, [{ x: 16, y: 12, kind: 'magic' }]),
  mineworks: hero(3, 30, mineWorks),
};
