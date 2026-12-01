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
import { goldMine } from './neutral';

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

/** The gold vein's hill with a timber headframe, winding wheel and the owner's banner above it. */
function mineWorks(p: Pix, F: number, S: number) {
  const base = new Pix(S, S + 18);
  goldMine(base, 18, S);
  p.blit(base, 0, F - 18);
  layer(p, (q) => {
    // two raking legs and a cross beam
    q.line(27, F + 10, 31, 2, W3);
    q.line(28, F + 10, 32, 2, W2);
    q.line(41, F + 12, 37, 2, W3);
    q.line(30, 7, 39, 7, W2);
    q.line(29, 12, 40, 12, W3);
    q.rect(30, 1, 9, 2, W2);
  });
  layer(p, (q) => {
    // the winding wheel, spokes catching the light
    q.ellipse(34, 4, 4, 4, W4);
    q.ellipse(34, 4, 3, 3, W1);
    q.line(31, 4, 37, 4, W3);
    q.line(34, 1, 34, 7, W3);
    q.set(34, 4, G4);
  });
  // the cable down into the shaft
  for (let y = 8; y < F + 12; y++) p.set(34, y, G3);
  banner(p, 45, F + 8, 26);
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

/** A relic: a reliquary on a worn stone plinth, glowing gold and violet. */
function relic(p: Pix, F: number) {
  layer(p, (q) => {
    q.rect(3, F + 6, 10, 6, (x, y) => (y === F + 6 ? G1 : x === 3 ? G2 : G3));
    q.rect(5, F - 4, 6, 10, (x, y) => (y < F - 1 ? 0xe8c560 : x < 8 ? 0xd0a040 : 0xa07828));
    q.rect(6, F - 2, 4, 4, LEY[2]);
  });
  p.set(7, F - 1, LEY[4]);
  p.set(8, F - 6, 0xfff0c0);
}

/** A monster lair: a cave mouth in a rocky mound, bones strewn before it, a skull on a pole. */
function lair(p: Pix, F: number) {
  layer(
    p,
    (q) =>
      q.ellipse(24, F + 32, 22, 12, (x, y) => {
        const v = hash2(x, y, 31);
        return v < 0.2 ? 0x2c2418 : v < 0.6 ? 0x3e3222 : 0x4a3c28;
      }),
    false,
  );
  layer(p, (q) => {
    q.poly(
      [
        [4, F + 30],
        [8, F + 8],
        [18, F - 6],
        [30, F - 8],
        [40, F + 4],
        [45, F + 30],
      ],
      (x, y) => {
        const v = hash2(x >> 1, y >> 1, 33);
        return y < F + 2 ? (v < 0.5 ? G2 : G1) : x < 14 ? G2 : v < 0.3 ? G4 : G3;
      },
    );
  });
  layer(p, (q) => {
    // the mouth, black inside, with a faint red glow of eyes
    q.ellipse(25, F + 24, 9, 8, 0x0c0806);
    q.rect(17, F + 24, 17, 6, 0x0c0806);
  });
  p.set(22, F + 21, 0xd83020);
  p.set(26, F + 21, 0xd83020);
  // bones and a skull totem
  layer(p, (q) => {
    for (const [x, y] of [
      [10, F + 36],
      [34, F + 38],
      [40, F + 33],
    ])
      q.rect(x, y, 4, 1, 0xd8d0b8);
    q.rect(41, F + 6, 1, 24, W4);
    q.ellipse(41, F + 5, 3, 3, 0xd8d0b8);
  });
  p.set(40, F + 5, INK);
  p.set(42, F + 5, INK);
}

/** A bridge-warden's lantern post at mid-span (the deck itself is painted with the terrain). */
function bridgePost(p: Pix, F: number) {
  layer(p, (q) => {
    q.rect(7, F - 8, 2, 16, W4);
    q.rect(5, F - 11, 6, 4, W3);
  });
  p.set(7, F - 9, 0xe8c560);
  p.set(8, F - 9, 0xffe8a0);
}

export const SITES_HERO: Partial<Record<BuildingKey, Hero>> = {
  bridge: hero(1, 14, bridgePost, [{ x: 8, y: 4, kind: 'fire' }]),
  crate: hero(1, 4, crate),
  relic: hero(1, 10, relic, [{ x: 8, y: 2, kind: 'magic' }]),
  lair: hero(3, 12, lair, [{ x: 41, y: 6, kind: 'smoke' }]),
  village: hero(3, 24, village, [{ x: 12, y: 14, kind: 'smoke' }]),
  leystone: hero(2, 14, leyStones),
  leywell: hero(2, 28, leyWell, [{ x: 16, y: 12, kind: 'magic' }]),
  mineworks: hero(3, 30, mineWorks),
};
