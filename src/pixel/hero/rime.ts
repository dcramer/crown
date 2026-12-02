/**
 * The Rimebound's buildings: barrows of pale stone slab under a crust of rime, tall thin spikes of
 * ice, and violet light (the Mouth looking out) in every doorway. Grim and cold per
 * docs/ART-DIRECTION.md: the only saturated colours are the violet glow and the team cloth.
 *
 * Draw functions work in canvas pixels: `F` is the y of the footprint's top row, and the canvas is
 * `size*16` wide and `size*16 + top` tall. Team colour is the placeholder ramp (TK), on pennants
 * and hanging cloths. Raised by Pale Hands, so building stages are a staked ring of stones, then
 * the lower half of the art under forming ice (`rimeSite`, `halfRaised`). They skip weather.ts.
 *
 * Ice stays under 30% saturation and the violets sit past hue 250°: sides 2–7 repaint saturated
 * cyan-to-blue pixels as team colour (mw.ts toTeamHue). The bright violet (GLOW[2]) is what
 * lighting.ts reads as magic, so doorways and cores glow at night.
 */
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2, vnoise } from '../Pix';

const INK = 0x171717;
/** Barrow stone: pale, cool slabs. */
const STONE = [0x302e36, 0x46444e, 0x62606a, 0x83818b, 0xa6a4ae];
/** Rime crust and snow on top of things. */
const RIME = [0x77838c, 0x98a4ac, 0xb2bcc4, 0xc8ced4];
/** Ice: spikes, walls, blocks. */
const ICE = [0x323c48, 0x4e5c6a, 0x74869a, 0x9cacba, 0xc2ccd6];
/** Frost-violet: dark timber, cloth and shadowed ice. */
const VIO = [0x1e1a28, 0x302842, 0x4a3e66, 0x6a5c8e];
/** Bone: posts, ribs, fences. */
const BONE = [0x6e6c78, 0x9a98a4, 0xc6c4ce];
/** The Mouth's light: violet, saturated (magic). */
const GLOW = [0x4a2a8a, 0x7a4ad0, 0xb080ff, 0xe0c8ff];
const HOLLOW = [0x0e0d12, 0x18161e, 0x24212c];
/** Dull ore in the Frost Pit (never lamplight: lighting.ts skips a mine's gold). */
const ORE = [0x5a4a28, 0x86703a];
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

/** Shade a filled mask on a ramp: light from the upper left, dark to the lower right, a little grain. */
function shade(q: Pix, ramp: number[], seed: number, rough = 0.3) {
  const mask = q.clone();
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      if (!mask.has(x, y)) continue;
      const ul = !mask.has(x - 1, y) || !mask.has(x, y - 1);
      const dr = !mask.has(x + 1, y) || !mask.has(x, y + 1);
      let i = Math.floor(ramp.length / 2);
      if (ul && !dr) i++;
      if (dr && !ul) i--;
      if (hash2(x, y, seed) < rough * 0.3) i--;
      else if (hash2(x, y, seed + 1) < rough * 0.12) i++;
      q.set(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, i))]);
    }
}

/** Rime on whatever faces the sky: the top one or two pixels of every column of a layer. */
function frost(q: Pix, seed: number, depth = 2) {
  for (let x = 0; x < q.w; x++) {
    let n = 0;
    for (let y = 0; y < q.h && n < depth + 1; y++) {
      if (!q.has(x, y)) {
        n = 0;
        continue;
      }
      const above = q.has(x, y - 1);
      if (!above || n > 0) {
        if (n < depth - (hash2(x, y, seed) < 0.35 ? 1 : 0)) q.set(x, y, RIME[n === 0 ? 3 : 2]);
        n++;
      }
    }
  }
}

/**
 * A barrow mound of stone slabs: a half-ellipse on the ground line `base`, laid in irregular courses
 * with dark joints, rime along its crest.
 */
function mound(p: Pix, cx: number, base: number, rx: number, ry: number, seed: number) {
  layer(p, (q) => {
    q.ellipse(cx, base, rx, ry, STONE[2]);
    for (let y = base + 1; y < q.h; y++) for (let x = 0; x < q.w; x++) q.clear(x, y);
    shade(q, STONE, seed, 0.25);
    // rough courses, not brick: they wander and the slabs vary in length (a regular bond read as a bunker)
    for (let y = Math.floor(base - ry); y <= base; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        if (!q.has(x, y) || !q.has(x, y - 1)) continue;
        const k = base - y + Math.round(vnoise(x * 0.18, 0, seed) * 3);
        const row = Math.floor(k / 5);
        const w = 6 + Math.floor(hash2(row, 1, seed) * 5);
        if (k % 5 === 0 || (x + row * 4) % w === 0) q.set(x, y, STONE[0]);
        else if (k % 5 === 4 && hash2(x, y, seed + 5) < 0.6) q.set(x, y, STONE[3]);
      }
    frost(q, seed, 3);
  });
}

/** A tall thin spike of ice from (x, base) up `h` pixels, `w` wide at the root, lit on its left. */
function spike(p: Pix, x: number, base: number, h: number, w: number, lean = 0) {
  layer(p, (q) => {
    for (let j = 0; j <= h; j++) {
      const t = j / h;
      const half = Math.max(0, (w / 2) * (1 - t));
      const cx = x + lean * t;
      for (let i = Math.round(cx - half); i <= Math.round(cx + half); i++) {
        const u = half > 0 ? (i - (cx - half)) / (2 * half + 1) : 0.5;
        // a value step under bone white: a ring of near-white spikes outshone every unit on screen
        q.set(i, base - j, u < 0.3 ? ICE[3] : u < 0.6 ? ICE[2] : ICE[1]);
      }
    }
  });
}

/** A standing slab: a rough rectangle of stone with a rimed top. */
function slab(p: Pix, x: number, base: number, w: number, h: number, seed: number) {
  layer(p, (q) => {
    q.poly(
      [
        [x + (hash2(seed, 1) < 0.5 ? 1 : 0), base - h],
        [x + w - (hash2(seed, 2) < 0.5 ? 1 : 0), base - h + (hash2(seed, 3) < 0.5 ? 1 : 0)],
        [x + w, base],
        [x, base],
      ],
      STONE[2],
    );
    shade(q, STONE, seed, 0.3);
    frost(q, seed, 1);
  });
}

/** A trilithon doorway: two uprights and a lintel round a black hollow with violet light low inside. */
function doorway(p: Pix, cx: number, base: number, w: number, h: number, seed: number) {
  layer(p, (q) => {
    q.rect(cx - Math.floor(w / 2), base - h, w, h, HOLLOW[0]);
    // the light: a violet glow pooled on the floor of the dark
    q.rect(cx - Math.floor(w / 2) + 1, base - 2, w - 2, 1, GLOW[1]);
    q.rect(cx - Math.floor(w / 2) + 2, base - 3, Math.max(1, w - 4), 1, GLOW[0]);
    q.set(cx, base - 2, GLOW[2]);
    q.set(cx - 1, base - 3, GLOW[1]);
  }, false);
  slab(p, cx - Math.floor(w / 2) - 3, base, 3, h + 1, seed);
  slab(p, cx + Math.ceil(w / 2), base, 3, h + 1, seed + 1);
  layer(p, (q) => {
    q.rect(cx - Math.floor(w / 2) - 4, base - h - 3, w + 8, 3, STONE[2]);
    shade(q, STONE, seed + 2, 0.2);
    frost(q, seed + 3, 1);
  });
}

/** A team pennant on a bone pole: `x` the pole, `y` its top, the cloth streaming right. */
function pennant(p: Pix, x: number, y: number, h = 12, len = 6) {
  layer(p, (q) => {
    q.rect(x, y, 1, h, BONE[1]);
    q.set(x, y, BONE[2]);
    for (let j = 0; j < 4; j++) {
      const w = len - Math.floor(j * 0.5) - (j === 3 ? 2 : 0);
      for (let i = 1; i <= w; i++) q.set(x + i, y + 1 + j + (i > len - 2 ? 1 : 0), TK[j === 0 ? 4 : j === 3 ? 1 : 3 - (i & 1)]);
    }
  });
}

/** A hanging team cloth on a crossbar: a tall solid block of team colour (reads from afar). */
function hanging(p: Pix, x: number, y: number, w: number, h: number) {
  layer(p, (q) => {
    q.rect(x - 1, y, w + 2, 1, VIO[2]);
    for (let j = 1; j <= h; j++) for (let i = 0; i < w; i++) q.set(x + i, y + j, TK[i === 0 ? 4 : i === w - 1 ? 1 : j === h ? 1 : 3]);
    // a ragged hem
    for (let i = 0; i < w; i += 2) q.set(x + i, y + h + 1, TK[2]);
  });
}

/** Icicles hanging from an eave from x0 to x1 at row y. */
function icicles(p: Pix, x0: number, x1: number, y: number, seed: number) {
  for (let x = x0; x <= x1; x++) {
    if (hash2(x, y, seed) < 0.45) continue;
    const n = 1 + Math.floor(hash2(x, y, seed + 1) * 3);
    for (let j = 0; j < n; j++) p.set(x, y + j, j === n - 1 ? ICE[2] : ICE[3]);
  }
}

/** A stone hut with a rimed turf roof, gable end on; `base` the ground line. */
function hut(p: Pix, x: number, base: number, w: number, h: number, roof: number, seed: number) {
  layer(p, (q) => {
    q.rect(x, base - h, w, h, STONE[2]);
    shade(q, STONE, seed, 0.3);
    for (let y = base - h; y < base; y++) for (let xx = x; xx < x + w; xx++) if ((base - y) % 4 === 0 || (xx + Math.floor((base - y) / 4) * 3) % 6 === 0) q.set(xx, y, STONE[0]);
  });
  layer(p, (q) => {
    // a heavy low roof of turf and rime, overhanging the walls
    q.poly(
      [
        [x - 2, base - h + 1],
        [x + w / 2, base - h - roof],
        [x + w + 2, base - h + 1],
      ],
      VIO[2],
    );
    shade(q, VIO, seed + 4, 0.3);
    frost(q, seed + 5, 3);
  });
  icicles(p, x - 1, x + w, base - h + 2, seed);
}

/** A ground patch of rime under a building (pale crust, not the grass). */
function rimeMat(p: Pix, cx: number, cy: number, rx: number, ry: number, seed: number) {
  p.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
    const d = nx * nx + ny * ny;
    if (d > 1 - vnoise(x * 0.3, y * 0.3, seed) * 0.35) return null;
    const v = hash2(x, y, seed + 1);
    return v < 0.55 ? RIME[0] : v < 0.9 ? RIME[1] : RIME[2];
  });
}

/** Darken everything in a layer right of `x` one step on its ramp: the face turned from the light. */
function darkRight(q: Pix, x: number, ramp: number[]) {
  for (let y = 0; y < q.h; y++)
    for (let xx = x; xx < q.w; xx++) {
      const i = ramp.indexOf(q.col(xx, y));
      if (i > 0) q.set(xx, y, ramp[i - 1]);
    }
}

/** Drystone courses over a filled wall: dark joints every `h` rows, staggered slab ends. */
function coursed(q: Pix, x0: number, y0: number, w: number, h: number, seed: number, course = 4) {
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      if (!q.has(x, y)) continue;
      const row = Math.floor((y - y0) / course);
      const len = 5 + Math.floor(hash2(row, 2, seed) * 4);
      if ((y - y0) % course === course - 1 || (x + row * 3) % len === 0) q.set(x, y, STONE[0]);
    }
}

// ---------------------------------------------------------------------------
// The buildings

/**
 * Barrow → Deep Barrow → Throne of Rime. The Deep Barrow raises a second barrow on the crown of the
 * first; the Throne of Rime seats an ice throne on top.
 */
function barrow(p: Pix, F: number, S: number, tier: number) {
  const base = F + S - 6;
  const cx = S / 2;
  rimeMat(p, cx, F + S - 10, S / 2 - 2, S / 3, 3 + tier);
  // standing stones round the back
  for (const [x, h] of [
    [4, 14],
    [S - 9, 16],
  ] as const)
    slab(p, x, base - 10, 5, h + tier * 4, x);
  // a few ice spikes behind the mound: kept few and below white, or they outshine every unit
  const n = 3 + Math.min(tier, 1);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1) - 0.5;
    spike(p, cx + u * (36 + tier * 8), base - 18, 28 + tier * 6 - Math.abs(u) * 14 + ((i * 7) % 3) * 3, 6, u * 6);
  }
  const top = base - 28 - tier * 4;
  mound(p, cx, base, S / 2 - 3, 28 + tier * 4, 11 + tier);
  let crown = top;
  if (tier >= 1) {
    // the upper barrow, sat on the crown of the first, a slot of light in its face
    const ub = top + 6;
    mound(p, cx, ub, 16 + tier, 12 + tier, 31 + tier);
    layer(p, (q) => {
      q.rect(cx - 6, ub - 6, 12, 2, STONE[2]);
      shade(q, STONE, 33, 0.1);
      frost(q, 34, 1);
    });
    p.rect(cx - 3, ub - 4, 6, 3, HOLLOW[0]);
    p.rect(cx - 2, ub - 2, 4, 1, GLOW[1]);
    p.set(cx, ub - 2, GLOW[2]);
    crown = ub - 12 - tier;
  }
  if (tier >= 2) {
    // the Throne of Rime: a seat of ice on the crown, its back a fan of spikes
    const ty = crown + 2;
    for (let i = -2; i <= 2; i++) spike(p, cx + i * 4, ty - 2, 24 - Math.abs(i) * 6, 5, i * 1.5);
    layer(p, (q) => {
      q.rect(cx - 9, ty - 6, 18, 8, ICE[2]);
      q.rect(cx - 11, ty - 2, 22, 4, ICE[2]);
      shade(q, ICE.slice(0, 4), 9, 0.2);
      // the empty seat: dark, with the violet light where a king would sit
      q.rect(cx - 4, ty - 10, 8, 6, HOLLOW[1]);
      q.rect(cx - 2, ty - 7, 4, 2, GLOW[1]);
      q.set(cx, ty - 7, GLOW[2]);
    });
  }
  doorway(p, cx, base + 1, 10, 14 + tier * 2, 21);
  hanging(p, cx - 17, base - 20, 5, 12);
  hanging(p, cx + 13, base - 20, 5, 12);
  // two hangings and one pennant: more cloth read busy on the bigger halls
  pennant(p, 3, base - 30 - tier * 6, 22 + tier * 4);
}

/**
 * Cairn (farm): a corbelled barrow-house of drystone, its courses stepping in to a capstone under
 * rime. The dead don't eat: it holds them, cold, behind a lintelled door lit violet.
 */
function cairn(p: Pix, F: number, S: number) {
  const base = F + S - 5;
  const wt = base - 10;
  rimeMat(p, S / 2, base - 3, S / 2 - 1, S / 4, 31);
  // the house: a front wall and, set back, the corbelled roof stepping in course by course
  layer(p, (q) => {
    q.rect(3, wt, 24, 10, STONE[2]);
    q.poly(
      [
        [27, wt],
        [30, wt - 3],
        [30, base - 3],
        [27, base],
      ],
      STONE[2],
    );
    let y = wt;
    for (const [a, b] of [
      [2, 30],
      [5, 28],
      [8, 26],
      [11, 23],
    ]) {
      q.rect(a, y - 4, b - a, 4, STONE[2]);
      y -= 4;
    }
    q.rect(13, y - 3, 8, 3, STONE[2]);
    shade(q, STONE, 32, 0.25);
    coursed(q, 3, wt, 24, 10, 33, 5);
    // the ledges of the corbelling: a dark joint under each course
    for (let k = 0; k < 4; k++) for (let x = 2; x < 30; x++) if (q.has(x, wt - 4 * k - 1) && q.has(x, wt - 4 * k)) q.set(x, wt - 4 * k - 1, STONE[0]);
    darkRight(q, 22, STONE);
    darkRight(q, 27, STONE);
    frost(q, 34, 2);
  });
  icicles(p, 3, 26, wt, 35);
  doorway(p, 14, base + 1, 4, 8, 36);
  pennant(p, 19, F - 13, 14, 5);
}

/** Long Hall (barracks): a long, low stone hall under a heavy rimed roof, bone posts at the door. */
function longHall(p: Pix, F: number, S: number) {
  const base = F + S - 4;
  rimeMat(p, S / 2, base - 4, S / 2 - 2, S / 4, 61);
  // ice spikes along the roof-ridge, behind it
  for (const [x, h] of [
    [12, 12],
    [24, 20],
    [36, 12],
  ] as const)
    spike(p, x, base - 22, h, 4);
  hut(p, 5, base, S - 10, 16, 16, 62);
  doorway(p, S / 2, base + 1, 6, 9, 63);
  // bone posts flanking the door, horned
  for (const x of [S / 2 - 9, S / 2 + 8])
    layer(p, (q) => {
      q.rect(x, base - 16, 2, 16, BONE[1]);
      q.set(x - 1, base - 17, BONE[2]);
      q.set(x + 2, base - 17, BONE[2]);
      q.set(x - 2, base - 18, BONE[2]);
      q.set(x + 3, base - 18, BONE[2]);
    });
  hanging(p, 8, base - 15, 4, 7);
  pennant(p, S - 6, base - 34, 20, 4);
}

/**
 * Shard Cutter (mill): a low stone hall beside a work yard where ice is quarried for arrows. A raw
 * crystal stands in the yard, a block cut square from it has a saw left standing in its kerf, and cut
 * blocks and a sheaf of finished shard-arrows wait in front of the hall.
 */
function shardCutter(p: Pix, F: number, S: number) {
  const base = F + S - 4;
  const hb = base - 12;
  rimeMat(p, S / 2, base - 6, S / 2 - 1, S / 4 + 2, 71);
  // the hall: a coursed front wall and its shaded side, under a heavy rimed roof
  layer(p, (q) => {
    q.rect(2, hb - 12, 18, 12, STONE[2]);
    q.poly(
      [
        [20, hb - 12],
        [24, hb - 15],
        [24, hb - 3],
        [20, hb],
      ],
      STONE[2],
    );
    shade(q, STONE, 72, 0.25);
    coursed(q, 2, hb - 12, 18, 12, 73);
    darkRight(q, 20, STONE);
  });
  layer(p, (q) => {
    q.poly(
      [
        [0, hb - 11],
        [5, hb - 23],
        [21, hb - 23],
        [26, hb - 15],
        [26, hb - 13],
        [22, hb - 11],
      ],
      VIO[2],
    );
    shade(q, VIO, 74, 0.3);
    darkRight(q, 21, VIO);
    frost(q, 75, 3);
  });
  icicles(p, 1, 21, hb - 10, 76);
  doorway(p, 9, hb + 1, 4, 7, 77);
  hanging(p, 16, hb - 10, 3, 6);
  // a stone bed under the yard
  layer(p, (q) => {
    q.rect(25, base - 4, 22, 4, STONE[2]);
    shade(q, STONE, 78, 0.2);
    q.rect(25, base - 4, 22, 1, RIME[1]);
  });
  // the raw crystal the shards come from: a cluster of prisms, each lit on its left facet
  for (const [x, w, h] of [
    [37, 7, 34],
    [43, 4, 22],
    [33, 4, 20],
  ] as const)
    layer(p, (q) => {
      const top = base - 4 - h,
        mid = x + Math.floor(w / 2);
      q.poly(
        [
          [x, base - 4],
          [x, top + 3],
          [mid, top],
          [x + w, top + 3],
          [x + w, base - 4],
        ],
        ICE[2],
      );
      for (let y = top; y < base - 4; y++) for (let xx = mid; xx <= x + w; xx++) if (q.has(xx, y)) q.set(xx, y, ICE[1]);
      q.line(x + 1, base - 6, x + 1, top + 3, ICE[3]);
      q.line(mid, top + 1, mid, base - 6, ICE[0]);
    });
  // a block already cut square from it, a saw's kerf half down its face
  const bx = 25,
    bt = base - 12;
  layer(p, (q) => {
    q.rect(bx, bt, 10, 8, ICE[2]);
    q.poly(
      [
        [bx, bt],
        [bx + 3, bt - 3],
        [bx + 13, bt - 3],
        [bx + 10, bt],
      ],
      ICE[3],
    );
    q.poly(
      [
        [bx + 10, bt],
        [bx + 13, bt - 3],
        [bx + 13, bt + 5],
        [bx + 10, bt + 8],
      ],
      ICE[1],
    );
    q.rect(bx + 5, bt, 1, 5, ICE[0]);
    q.line(bx + 1, bt + 2, bx + 3, bt + 4, ICE[3]);
  });
  // a handsaw left standing in the kerf: a tapered toothed blade, a bone grip
  layer(p, (q) => {
    for (let j = 0; j < 9; j++) {
      const w = 1 + Math.floor(j / 3);
      q.rect(bx + 5, bt - 1 - j, w, 1, STONE[4]);
      if (j % 2 === 0) q.set(bx + 5 + w, bt - 1 - j, STONE[3]);
    }
    q.rect(bx + 4, bt - 14, 6, 4, BONE[0]);
    q.rect(bx + 6, bt - 13, 2, 2, HOLLOW[1]);
  });
  // cut blocks stacked like a woodpile, and a sheaf of finished shard-arrows bound at the waist
  for (const [x, y] of [
    [1, base],
    [8, base],
    [4, base - 5],
  ] as const)
    layer(p, (q) => {
      q.rect(x, y - 4, 6, 4, ICE[2]);
      q.rect(x, y - 5, 6, 1, ICE[3]);
      q.rect(x + 5, y - 4, 1, 4, ICE[1]);
    });
  layer(p, (q) => {
    for (let i = -2; i <= 2; i++) {
      q.line(18 + i, base, 18 + Math.round(i * 0.4), base - 6, ICE[i < 0 ? 3 : 2]);
      q.line(18 + Math.round(i * 0.4), base - 6, 18 + i * 2, base - 14, ICE[i < 0 ? 3 : 2]);
    }
    q.rect(16, base - 7, 5, 2, VIO[2]);
  });
  pennant(p, 4, hb - 36, 14, 5);
}

/** Cold Forge (smith): a stone forge whose fire burns violet and cold, an anvil of ice, a quench of black water. */
function coldForge(p: Pix, F: number, S: number) {
  const base = F + S - 4;
  rimeMat(p, S / 2, base - 5, S / 2 - 2, S / 4, 81);
  hut(p, 4, base - 4, 22, 18, 12, 82);
  // the forge mouth: violet cold-fire
  layer(p, (q) => {
    q.rect(10, base - 13, 10, 8, STONE[1]);
    q.rect(12, base - 11, 6, 5, HOLLOW[0]);
    q.rect(13, base - 8, 4, 2, GLOW[1]);
    q.rect(14, base - 9, 2, 2, GLOW[2]);
    q.set(14, base - 10, GLOW[3]);
  });
  // the anvil: a block of ice on a stone stump
  layer(p, (q) => {
    q.rect(33, base - 4, 4, 4, STONE[2]);
    q.rect(30, base - 8, 10, 4, ICE[3]);
    q.rect(29, base - 8, 2, 2, ICE[3]);
    shade(q, ICE, 83, 0.1);
  });
  // a quench trough of black water
  layer(p, (q) => {
    q.rect(28, base + 1, 14, 3, STONE[1]);
    q.rect(29, base + 1, 12, 1, HOLLOW[1]);
  });
  // a cold chimney of stacked stone, its smoke white and thin
  slab(p, 20, base - 21, 5, 16, 84);
  pennant(p, 41, base - 22, 18, 4);
}

/** Hound Barrow (stables): a low mound riddled with dark burrows, a fence of rib bones. */
function houndBarrow(p: Pix, F: number, S: number) {
  const base = F + S - 5;
  rimeMat(p, S / 2, base - 4, S / 2 - 2, S / 4, 91);
  mound(p, S / 2, base - 2, S / 2 - 4, 22, 92);
  // burrow mouths, each with a violet pinprick deep inside
  for (const [x, y] of [
    [13, base - 5],
    [25, base - 7],
    [36, base - 4],
  ] as const) {
    p.ellipse(x, y, 3, 2.5, HOLLOW[0]);
    p.set(x, y + 1, GLOW[1]);
  }
  // rib-bone fence along the front
  for (let x = 3; x < S - 2; x += 4) {
    p.line(x, base + 3, x + 1, base - 4, BONE[2]);
    p.set(x + 2, base - 5, BONE[1]);
  }
  p.line(2, base - 1, S - 3, base - 1, BONE[0]);
  pennant(p, S / 2, base - 34, 12, 5);
}

/** Choir Stair (arcane): a stepped stone stair rising to a platform ringed with tall ice spikes, light at the top. */
function choirStair(p: Pix, F: number, S: number) {
  const base = F + S - 4;
  rimeMat(p, S / 2, base - 5, S / 2 - 2, S / 4, 101);
  // four steps, each narrower and higher
  for (let i = 0; i < 4; i++) {
    layer(p, (q) => {
      const w = S - 6 - i * 9,
        x = (S - w) / 2,
        y = base - i * 6;
      q.rect(x, y - 6, w, 6, STONE[2]);
      shade(q, STONE, 102 + i, 0.25);
      q.rect(x, y - 6, w, 1, RIME[2]);
      q.rect(x, y - 1, w, 1, STONE[0]);
    });
  }
  // the spikes that sing: tall, thin, in a ring on the top step
  const top = base - 24;
  for (const [x, h, l] of [
    [12, 22, -1],
    [17, 32, 0],
    [24, 40, 0],
    [31, 32, 0],
    [36, 22, 1],
  ] as const)
    spike(p, x, top, h, 4, l);
  // the light at the heart of the ring
  layer(p, (q) => {
    q.ellipse(24, top - 3, 3, 2, GLOW[1]);
    q.set(24, top - 4, GLOW[3]);
    q.set(23, top - 3, GLOW[2]);
    q.set(25, top - 3, GLOW[2]);
  });
  hanging(p, 5, base - 12, 3, 7);
  hanging(p, S - 8, base - 12, 3, 7);
}

/** Wraith Roost (aviary): a tall cage of bone and ice, perches jutting out, frost-dark wings folded on it. */
function wraithRoost(p: Pix, F: number, S: number) {
  const base = F + S - 4;
  rimeMat(p, S / 2, base - 5, S / 2 - 2, S / 4, 111);
  // the cage: ribs of bone curving in to a point
  layer(p, (q) => {
    for (const dx of [-12, -6, 0, 6, 12]) {
      for (let j = 0; j < 44; j++) {
        const t = j / 44;
        const x = S / 2 + dx * (1 - t * t);
        q.set(Math.round(x), base - j, BONE[dx === 0 ? 2 : 1]);
        if (Math.abs(dx) === 12) q.set(Math.round(x) + (dx > 0 ? -1 : 1), base - j, BONE[0]);
      }
    }
    // rungs
    for (const y of [base - 10, base - 22, base - 32]) {
      const t = (base - y) / 44;
      q.rect(Math.round(S / 2 - 12 * (1 - t * t)), y, Math.round(24 * (1 - t * t)) + 1, 1, BONE[0]);
    }
  });
  // perches and the frost-dark things folded on them
  for (const [x, y, d] of [
    [S / 2 - 14, base - 22, -1],
    [S / 2 + 13, base - 32, 1],
  ] as const) {
    p.line(x, y, x + d * 6, y, BONE[2]);
    layer(p, (q) => {
      q.ellipse(x + d * 4, y - 3, 3, 3, VIO[2]);
      q.set(x + d * 5, y - 4, GLOW[2]);
      shade(q, VIO, 113, 0.1);
      q.set(x + d * 5, y - 4, GLOW[2]);
    });
  }
  spike(p, S / 2, base - 42, 10, 3);
  hanging(p, S / 2 - 2, base - 18, 4, 8);
}

/**
 * Maw Pit (workshop): a stone-collared pit with a ramp cut down its side, a timber-and-bone gantry
 * over it, and a great bone construct (a horned skull the size of a hut) being hauled up on chains
 * out of the violet light below.
 */
function mawPit(p: Pix, F: number, S: number) {
  const cx = S / 2,
    cy = F + 28;
  rimeMat(p, cx, cy + 3, S / 2 - 1, S / 3, 121);
  // the gantry's far legs, behind the pit
  layer(p, (q) => {
    q.rect(cx - 18, cy - 38, 2, 34, VIO[2]);
    q.rect(cx + 16, cy - 38, 2, 34, VIO[1]);
  });
  // the collar: dressed stones in a ring, a course of face below the lip
  layer(p, (q) => {
    q.ellipse(cx, cy + 3, 20, 11, STONE[1]);
    q.ellipse(cx, cy, 20, 11, STONE[2]);
    shade(q, STONE, 122, 0.2);
    for (let y = 0; y < q.h; y++)
      for (let x = 0; x < q.w; x++) {
        if (!q.has(x, y)) continue;
        const nx = (x + 0.5 - cx) / 20,
          ny = (y + 0.5 - cy) / 11;
        if (nx * nx + ny * ny > 1) continue;
        const a = Math.atan2(ny, nx);
        if (Math.abs(((a / (Math.PI * 2)) * 18 + 0.5) % 1) < 0.08) q.set(x, y, STONE[0]);
      }
    frost(q, 123, 2);
  });
  // the pit: its far wall of coursed stone dropping into the dark, the Mouth's light at the bottom
  layer(p, (q) => {
    q.ellipse(cx, cy + 1, 15, 8, HOLLOW[0]);
    q.ellipse(cx, cy - 1, 14, 6, (x, y) => (y < cy - 3 ? ((x + (y % 3 === 0 ? 2 : 0)) % 5 === 0 || y % 3 === 0 ? HOLLOW[2] : STONE[0]) : null));
    q.ellipse(cx + 1, cy + 5, 9, 3, GLOW[0]);
    q.ellipse(cx + 1, cy + 5, 5, 1.6, GLOW[1]);
    q.rect(cx - 1, cy + 5, 4, 1, GLOW[2]);
  }, false);
  // the ramp: a stair cut down the pit's left wall from a notch in the collar, darker as it goes down
  layer(p, (q) => {
    for (let i = 0; i < 6; i++) {
      const x = cx - 19 + i * 2,
        y = cy - 4 + i * 2;
      q.rect(x, y, 4, 3, i < 3 ? STONE[1] : STONE[0]);
      q.rect(x, y, 4, 1, i < 2 ? STONE[4] : i < 4 ? STONE[3] : STONE[2]);
    }
  });
  // the construct: a horned skull of bone, coming up out of the light
  const sy = cy - 14;
  layer(p, (q) => {
    q.ellipse(cx + 2, sy, 8, 7, BONE[1]);
    q.rect(cx - 4, sy + 2, 12, 8, BONE[1]);
    q.rect(cx - 3, sy + 10, 10, 3, BONE[0]);
    // horns sweeping out and up
    for (const d of [-1, 1]) {
      const hx = cx + 2 + d * 7;
      q.line(hx, sy - 2, hx + d * 4, sy - 5, BONE[1]);
      q.line(hx, sy - 1, hx + d * 4, sy - 4, BONE[1]);
      q.line(hx + d * 4, sy - 5, hx + d * 5, sy - 10, BONE[1]);
      q.line(hx + d * 5, sy - 5, hx + d * 6, sy - 9, BONE[1]);
    }
    shade(q, BONE, 125, 0.15);
    darkRight(q, cx + 6, BONE);
    // underlit by the Mouth
    q.rect(cx - 3, sy + 12, 10, 1, GLOW[0]);
    // sockets with the light in them, a nose, a row of teeth
    for (const ex of [cx - 1, cx + 4]) {
      q.rect(ex - 1, sy, 3, 3, HOLLOW[0]);
      q.set(ex, sy + 1, GLOW[2]);
    }
    q.rect(cx + 1, sy + 4, 2, 2, HOLLOW[0]);
    for (let x = cx - 3; x <= cx + 6; x++) q.set(x, sy + 8, x % 2 ? HOLLOW[1] : BONE[2]);
    q.rect(cx - 3, sy + 9, 10, 1, HOLLOW[1]);
  });
  // the gantry: beam, chains down to the skull, a winch wheel on the left leg, bone braces
  layer(p, (q) => {
    q.rect(cx - 20, cy - 40, 40, 2, VIO[2]);
    q.rect(cx - 20, cy - 41, 40, 1, RIME[2]);
    q.line(cx - 16, cy - 30, cx - 8, cy - 38, BONE[1]);
    q.line(cx + 16, cy - 30, cx + 8, cy - 38, BONE[1]);
    for (const x of [cx - 3, cx + 7]) for (let y = cy - 38; y < sy - 5; y++) q.set(x, y, y % 2 ? STONE[3] : STONE[1]);
  });
  layer(p, (q) => {
    q.ellipse(cx - 17, cy - 20, 4, 4, VIO[2]);
    q.ellipse(cx - 17, cy - 20, 2, 2, VIO[0]);
    q.line(cx - 21, cy - 20, cx - 13, cy - 20, VIO[3]);
    q.line(cx - 17, cy - 24, cx - 17, cy - 16, VIO[3]);
    q.set(cx - 17, cy - 20, BONE[2]);
  });
  // the near legs, in front of the collar
  layer(p, (q) => {
    q.line(cx - 21, cy + 6, cx - 18, cy - 4, VIO[2]);
    q.line(cx + 20, cy + 6, cx + 17, cy - 4, VIO[1]);
  });
  pennant(p, cx + 17, cy - 52, 12, 5);
}

/** Rime Spire (tower): a tall thin spike of ice on a stone foot, a violet core glowing in its heart. */
function rimeSpire(p: Pix, F: number, S: number) {
  const base = F + S - 5;
  rimeMat(p, S / 2, base - 3, S / 2 - 1, S / 4, 131);
  slab(p, 6, base, 6, 7, 132);
  slab(p, 19, base, 6, 6, 133);
  spike(p, S / 2 - 7, base - 2, 14, 4, -2);
  spike(p, S / 2 + 6, base - 2, 18, 4, 2);
  spike(p, S / 2, base - 1, 52, 10, 0);
  // the core: violet light caught inside the ice
  layer(p, (q) => {
    q.ellipse(S / 2, base - 22, 2, 4, GLOW[1]);
    q.rect(S / 2 - 1, base - 24, 2, 3, GLOW[2]);
    q.set(S / 2 - 1, base - 25, GLOW[3]);
  }, false);
  pennant(p, 4, base - 17, 12, 4);
}

/** Frost Pit (mine works): a stone collar round the vein's shaft, a bone headframe, rimed ore carts. */
function frostPit(p: Pix, F: number, S: number) {
  const base = F + S - 6;
  rimeMat(p, S / 2, base - 6, S / 2 - 1, S / 3, 141);
  layer(p, (q) => {
    q.ellipse(S / 2, base - 6, 15, 8, STONE[2]);
    shade(q, STONE, 142, 0.3);
    frost(q, 143, 2);
  });
  layer(p, (q) => {
    q.ellipse(S / 2, base - 5, 9, 4.5, HOLLOW[0]);
    q.set(S / 2 - 3, base - 4, ORE[1]);
    q.set(S / 2 + 2, base - 3, ORE[0]);
  }, false);
  // the headframe: two bone legs and a crossbeam with a wheel
  layer(p, (q) => {
    q.line(S / 2 - 11, base - 6, S / 2 - 3, base - 34, BONE[1]);
    q.line(S / 2 + 11, base - 6, S / 2 + 3, base - 34, BONE[1]);
    q.rect(S / 2 - 5, base - 35, 11, 2, VIO[2]);
    q.ellipse(S / 2, base - 36, 3, 3, VIO[3]);
    q.set(S / 2, base - 36, BONE[2]);
    q.line(S / 2, base - 34, S / 2, base - 8, VIO[0]);
  });
  // a cart of ore under rime
  layer(p, (q) => {
    q.rect(2, base - 2, 10, 6, VIO[2]);
    q.rect(3, base - 4, 8, 2, ORE[0]);
    q.set(5, base - 4, ORE[1]);
    q.rect(3, base - 5, 7, 1, RIME[2]);
  });
  hanging(p, S - 12, base - 24, 4, 8);
  pennant(p, S - 5, base - 30, 16, 3);
}

// ---------------------------------------------------------------------------
// The Ice Wall and the building stages

/** 16×(16+wallTop) Ice Wall piece: a jagged block of ice with runs to each linked edge (N=1 E=2 S=4 W=8). */
export function rimeWall(links: number, wallTop: number): Pix {
  const p = new Pix(16, 16 + wallTop);
  const by = wallTop + 13;
  const block = (x0: number, x1: number, y0: number, y1: number, seed: number) =>
    layer(p, (q) => {
      // a jagged top: shards of uneven height
      for (let x = x0; x <= x1; x++) {
        const top = y0 + Math.floor(hash2(x, seed, 7) * 5) - (x % 3 === 1 ? 2 : 0);
        for (let y = top; y <= y1; y++) q.set(x, y, ICE[3]);
      }
      shade(q, ICE.slice(1), seed, 0.15);
      frost(q, seed, 1);
    });
  if (links & 1) block(5, 10, 0, by - 8, 1);
  if (links & 8) block(0, 7, by - 9, by, 8);
  if (links & 2) block(8, 15, by - 9, by, 2);
  block(3, 12, by - 12, by, 3);
  if (links & 4) block(5, 10, by - 4, 16 + wallTop - 1, 4);
  // a sliver of violet frozen in the core
  p.set(8, by - 6, 0x6a5c8e);
  return p;
}

/** A staked site: a ring of pale stones round a patch of rime where the building will stand. */
export function rimeSite(size: number, top: number): Pix {
  const S = size * 16;
  const p = new Pix(S, S + top);
  rimeMat(p, S / 2, top + S / 2 + 2, S / 2 - 3, S / 3, 151 + size);
  for (let a = 0; a < 10; a++) {
    const x = Math.round(S / 2 + Math.cos((a / 10) * Math.PI * 2) * (S / 2 - 4)),
      y = Math.round(top + S / 2 + 2 + Math.sin((a / 10) * Math.PI * 2) * (S / 3 - 1));
    layer(p, (q) => {
      q.rect(x, y - 2, 2, 3, STONE[3]);
      q.set(x, y - 2, RIME[3]);
    });
  }
  pennant(p, 3, top + S / 2 - 12, 12, 3);
  return p;
}

/** Half raised: the lower part of the art, dimmed, with shards of new ice climbing past the cut. */
export function halfRaised(full: Pix): Pix {
  const p = full.clone();
  const cut = Math.floor(p.h * 0.55);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const i = y * p.w + x;
      if (!p.px[i]) continue;
      if (y < cut + Math.round(Math.sin(x * 0.5) * 2)) {
        p.px[i] = 0;
        continue;
      }
      const c = p.px[i] & 0xffffff;
      // the team-colour placeholder is swapped at bake time: darkening it breaks the swap
      if ((c & 0xfffff0) === 0xff00f0) continue;
      const r = (c >> 16) & 255,
        g = (c >> 8) & 255,
        b = c & 255;
      p.px[i] = 0x1000000 | (Math.round(r * 0.75) << 16) | (Math.round(g * 0.78) << 8) | Math.round(b * 0.85);
    }
  for (let x = 3; x < p.w - 3; x += 6) spike(p, x, cut + 4, 5 + Math.floor(hash2(x, 3, 157) * 6), 3);
  return p;
}

export const RIME_HERO: Partial<Record<BuildingKey, Hero>> = {
  hall: hero(4, 56, (p, F, S) => barrow(p, F, S, 0), [{ x: 32, y: 110, kind: 'magic' }]),
  keep: hero(4, 66, (p, F, S) => barrow(p, F, S, 1), [{ x: 32, y: 120, kind: 'magic' }]),
  castle: hero(4, 80, (p, F, S) => barrow(p, F, S, 2), [{ x: 32, y: 86, kind: 'magic' }]),
  farm: hero(2, 18, cairn),
  barracks: hero(3, 36, longHall),
  mill: hero(3, 22, shardCutter),
  smith: hero(3, 24, coldForge, [{ x: 22, y: 30, kind: 'steam' }]),
  stables: hero(3, 20, houndBarrow),
  arcane: hero(3, 34, choirStair, [{ x: 24, y: 51, kind: 'magic' }]),
  aviary: hero(3, 34, wraithRoost),
  workshop: hero(3, 28, mawPit, [{ x: 25, y: 60, kind: 'magic' }]),
  tower: hero(2, 40, rimeSpire, [{ x: 16, y: 45, kind: 'magic' }]),
  mineworks: hero(3, 30, frostPit),
};
