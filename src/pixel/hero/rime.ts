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

// (a cool brown-black a step off pure: the other peoples' ink is lifted the same way by weathering,
// and a harder line here read heavier, toward cartoon)
const INK = 0x241f2a;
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
    // (a low cap on the first read as the same barrow again: the second is tall, with its own door)
    const ub = top + 6;
    const ury = 20 + tier;
    mound(p, cx, ub, 18 + tier, ury, 31 + tier);
    layer(p, (q) => {
      q.rect(cx - 6, ub - 6, 12, 2, STONE[2]);
      shade(q, STONE, 33, 0.1);
      frost(q, 34, 1);
    });
    doorway(p, cx, ub - 1, 6, 9, 35 + tier);
    crown = ub - ury;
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
  if (tier >= 1) {
    // a gate of bone across the deep door, and standing stones flanking the approach
    boneGate(p, cx, base + 1, 10, 14 + tier * 2);
    slab(p, 1, base + 2, 5, 24 + tier * 4, 41);
    slab(p, S - 6, base + 2, 5, 26 + tier * 4, 42);
  }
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

/** A gate of bone bars over a doorway's dark, a crossbar through them (drawn over a `doorway`). */
function boneGate(p: Pix, cx: number, base: number, w: number, h: number) {
  layer(p, (q) => {
    for (let x = cx - Math.floor(w / 2) + 1; x < cx + Math.ceil(w / 2); x += 2) {
      q.rect(x, base - h, 1, h, BONE[x < cx ? 2 : 1]);
      q.set(x, base - h - 1, BONE[2]);
    }
    q.rect(cx - Math.floor(w / 2), base - Math.round(h * 0.6), w, 1, BONE[0]);
  });
}

/** Long Hall (barracks): a long stone hall under a heavy rimed roof, crossed bones at its gables, a barred bone gate under a horned skull. */
function longHall(p: Pix, F: number, S: number) {
  // (a small gable-end hut read as a cottage: the hall lies long across the yard now)
  const base = F + S - 4;
  const wallH = 14,
    eave = base - wallH,
    ridge = eave - 18;
  rimeMat(p, S / 2, base - 4, S / 2 - 1, S / 4, 61);
  // ice spikes along the ridge, behind it
  for (const [x, h] of [
    [13, 12],
    [24, 18],
    [35, 12],
  ] as const)
    spike(p, x, ridge + 4, h, 4);
  // the long wall
  layer(p, (q) => {
    q.rect(3, eave, S - 6, wallH, STONE[2]);
    shade(q, STONE, 62, 0.3);
    coursed(q, 3, eave, S - 6, wallH, 64);
  });
  // the roof: a long hipped slope of turf and rime over it
  layer(p, (q) => {
    q.poly(
      [
        [0, eave + 1],
        [8, ridge],
        [S - 8, ridge],
        [S, eave + 1],
      ],
      VIO[2],
    );
    shade(q, VIO, 65, 0.3);
    darkRight(q, S - 12, VIO);
    frost(q, 66, 3);
  });
  icicles(p, 1, S - 2, eave + 2, 67);
  // crossed bones at each end of the ridge
  for (const x of [8, S - 8])
    layer(p, (q) => {
      q.line(x - 3, ridge + 2, x + 3, ridge - 5, BONE[2]);
      q.line(x + 3, ridge + 2, x - 3, ridge - 5, BONE[1]);
    });
  doorway(p, S / 2, base + 1, 10, 13, 63);
  boneGate(p, S / 2, base + 1, 10, 13);
  // a horned skull over the gate's lintel
  layer(p, (q) => {
    q.rect(S / 2 - 3, base - 21, 6, 4, BONE[2]);
    q.rect(S / 2 - 2, base - 17, 4, 2, BONE[1]);
    q.line(S / 2 - 4, base - 20, S / 2 - 8, base - 24, BONE[1]);
    q.line(S / 2 + 3, base - 20, S / 2 + 7, base - 24, BONE[1]);
    q.set(S / 2 - 8, base - 25, BONE[2]);
    q.set(S / 2 + 7, base - 25, BONE[2]);
  });
  p.set(S / 2 - 2, base - 19, HOLLOW[0]);
  p.set(S / 2 + 1, base - 19, HOLLOW[0]);
  hanging(p, 7, eave + 1, 4, 8);
  hanging(p, S - 11, eave + 1, 4, 8);
  pennant(p, S - 5, ridge - 16, 20, 4);
}

/**
 * Shard Cutter (mill): a low stone hall beside a work yard where ice is quarried for arrows. A raw
 * crystal stands in the yard, a block cut square from it has a frame saw standing in its kerf, and a
 * sheaf of finished shard-arrows waits in front of the hall.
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
    q.rect(23, base - 4, 24, 4, STONE[2]);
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
  // one block already cut square from it on the yard's bed, a frame saw standing in its kerf
  // (a small block, a hatched saw and a stack of little blocks read as cluttered noise)
  const bx = 24,
    bt = base - 15;
  // (in the stones' grey ramp it read as a flat grey box: it is pale blue glass, faceted and glinting)
  const CLEAR = [0x526274, 0x6e889c, 0x88a4ba, 0xb0c6d6, 0xdce8f0];
  layer(p, (q) => {
    q.rect(bx, bt, 12, 11, CLEAR[2]);
    q.rect(bx, bt, 2, 11, CLEAR[3]);
    q.poly(
      [
        [bx, bt],
        [bx + 4, bt - 4],
        [bx + 16, bt - 4],
        [bx + 12, bt],
      ],
      CLEAR[4],
    );
    q.poly(
      [
        [bx + 12, bt],
        [bx + 16, bt - 4],
        [bx + 16, bt + 7],
        [bx + 12, bt + 11],
      ],
      CLEAR[1],
    );
    // light refracting through: a pale streak across the front, a dark flaw, a streak down the side
    q.line(bx + 2, bt + 9, bx + 9, bt + 2, CLEAR[3]);
    q.line(bx + 3, bt + 9, bx + 10, bt + 2, CLEAR[3]);
    q.line(bx + 7, bt + 9, bx + 11, bt + 5, CLEAR[1]);
    q.line(bx + 13, bt + 7, bx + 15, bt - 1, CLEAR[2]);
    q.rect(bx, bt + 10, 12, 1, CLEAR[1]);
    // the kerf down the top and the front face
    q.line(bx + 6, bt, bx + 10, bt - 4, CLEAR[0]);
    q.rect(bx + 6, bt, 1, 6, CLEAR[0]);
  });
  // glints on the lit edges
  p.set(bx + 1, bt + 1, 0xf2f6f8);
  p.set(bx + 4, bt - 3, 0xf2f6f8);
  p.set(bx + 12, bt - 1, 0xf2f6f8);
  // the saw: a dark timber frame over the block, its blade down in the kerf, a bone grip at each end
  layer(p, (q) => {
    q.rect(bx + 3, bt - 12, 12, 2, VIO[2]);
    q.rect(bx + 3, bt - 12, 12, 1, VIO[3]);
    q.rect(bx + 3, bt - 10, 2, 7, VIO[2]);
    q.rect(bx + 13, bt - 10, 2, 5, VIO[1]);
    q.rect(bx + 1, bt - 13, 3, 3, BONE[1]);
    q.rect(bx + 14, bt - 13, 3, 3, BONE[0]);
  });
  for (let y = bt - 10; y < bt + 2; y++) p.set(bx + 7 + Math.round((bt - y) * 0.15), y, y & 1 ? STONE[4] : STONE[3]);
  // a sheaf of finished shard-arrows bound at the waist
  layer(p, (q) => {
    for (let i = -2; i <= 2; i++) {
      q.line(17 + i, base, 17 + Math.round(i * 0.4), base - 6, ICE[i < 0 ? 3 : 2]);
      q.line(17 + Math.round(i * 0.4), base - 6, 17 + i * 2, base - 14, ICE[i < 0 ? 3 : 2]);
    }
    q.rect(15, base - 7, 5, 2, VIO[2]);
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

/**
 * A frost steed standing in profile facing left, hooves on `gy`, its muzzle at `x`: a hide of
 * pale frost worn through to the ribs, a bare bone skull with the Mouth's light in its socket, a
 * mane and tail of cold violet fire.
 */
function steed(p: Pix, x: number, gy: number) {
  // (a box head low on a short neck over bars of dark ribs read as a cow, or a grill on legs: it is
  // a horse's profile now, long legs, the neck arched high, a long skull, ribs only a shade darker)
  // the far legs, a step darker
  layer(p, (q) => {
    for (const lx of [x + 10, x + 21]) {
      q.rect(lx, gy - 12, 2, 11, BONE[0]);
      q.rect(lx, gy - 1, 3, 1, ICE[1]);
    }
  });
  // the tail: strands of cold fire falling off the rump
  layer(p, (q) => {
    q.line(x + 24, gy - 18, x + 27, gy - 10, GLOW[1]);
    q.line(x + 25, gy - 18, x + 28, gy - 11, GLOW[0]);
    q.line(x + 24, gy - 17, x + 26, gy - 8, GLOW[0]);
  });
  layer(p, (q) => {
    // the barrel of the body, lit along the back
    q.ellipse(x + 16, gy - 15, 8.5, 4, (_x, _y, nx, ny) => ICE[ny < -0.45 && nx < 0.5 ? 4 : nx > 0.6 || ny > 0.55 ? 2 : 3]);
    // the neck, arched up and forward from the withers to the poll
    q.poly([[x + 7, gy - 13], [x + 13, gy - 18], [x + 8, gy - 28], [x + 4, gy - 29], [x + 3, gy - 24]], (xx, yy) => (xx < x + 6 || yy < gy - 25 ? ICE[3] : ICE[2]));
    // the skull: long, tapering down and forward to the muzzle
    q.poly([[x + 3, gy - 32], [x + 8, gy - 31], [x + 7, gy - 28], [x + 1, gy - 23], [x - 3, gy - 21], [x - 4, gy - 23], [x - 1, gy - 28]], (_xx, yy) => (yy < gy - 27 ? BONE[2] : BONE[1]));
    q.set(x + 6, gy - 33, BONE[1]);
    q.set(x + 7, gy - 34, BONE[1]);
    // the near legs: long bare bone, a knee, a hoof of ice
    for (const lx of [x + 8, x + 19]) {
      q.rect(lx, gy - 13, 2, 12, BONE[1]);
      q.set(lx, gy - 6, BONE[2]);
      q.rect(lx, gy - 1, 3, 1, ICE[2]);
    }
  });
  // the ribs showing faintly through the flank, the socket's light, the jaw line, a mane of cold fire
  for (let i = 0; i < 3; i++) p.rect(x + 14 + i * 3, gy - 16, 1, 3, ICE[2]);
  p.rect(x + 2, gy - 30, 2, 2, HOLLOW[0]);
  p.set(x + 2, gy - 30, GLOW[3]);
  p.set(x + 3, gy - 30, GLOW[2]);
  p.set(x - 3, gy - 22, HOLLOW[1]);
  p.line(x - 2, gy - 21, x + 3, gy - 25, BONE[0]);
  for (let i = 0; i < 5; i++) {
    const mx = x + 7 + Math.round(i * 1.4),
      my = gy - 30 + i * 2;
    p.set(mx, my, GLOW[1]);
    p.set(mx + 1, my - 1, GLOW[2]);
    p.set(mx + 2, my - 1, GLOW[1]);
  }
}

/** Hound Barrow (stables): a low mound riddled with dark burrows, a frost steed tethered before it. */
function houndBarrow(p: Pix, F: number, S: number) {
  // (with nothing standing before it the barrow read as a dome behind a fence: no mount at all)
  const base = F + S - 5;
  rimeMat(p, S / 2, base - 4, S / 2 - 2, S / 4, 91);
  // (low, so the steed's head stands clear of its pale crest)
  mound(p, S / 2 + 3, base - 7, S / 2 - 6, 14, 92);
  // burrow mouths, each with a violet pinprick deep inside
  for (const [x, y] of [
    [11, base - 7],
    [36, base - 6],
  ] as const) {
    p.ellipse(x, y, 3, 2.5, HOLLOW[0]);
    p.set(x, y + 1, GLOW[1]);
  }
  // a tethering post of bone and the steed tied to it
  layer(p, (q) => {
    q.rect(5, base - 14, 2, 15, BONE[1]);
    q.rect(5, base - 14, 1, 15, BONE[2]);
    q.rect(4, base - 15, 4, 2, BONE[2]);
  });
  steed(p, 12, base + 2);
  p.line(7, base - 12, 9, base - 19, VIO[3]);
  // rib-bone fence along the right of the front
  for (let x = 42; x < S - 1; x += 3) {
    p.line(x, base + 2, x, base - 5, BONE[2]);
    p.set(x + 1, base - 5, BONE[1]);
  }
  pennant(p, S / 2 + 8, base - 30, 12, 5);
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

/** Wraith Roost (aviary): a tall cage of bone and ice, a great wraith-crow perched on its crown with its wings spread, wisps caged in lanterns at its perches. */
function wraithRoost(p: Pix, F: number, S: number) {
  // (a crow inside the cage was lost among its ribs: it sits on top now, a dark shape against the sky)
  const base = F + S - 4;
  const cx = S / 2;
  const top = base - 44;
  rimeMat(p, cx, base - 5, S / 2 - 2, S / 4, 111);
  const rib = (dx: number, j: number) => Math.round(cx + dx * (1 - (j / 44) ** 2));
  // the back ribs of the cage
  layer(p, (q) => {
    for (const dx of [-12, 12])
      for (let j = 0; j < 44; j++) {
        q.set(rib(dx, j), base - j, BONE[1]);
        q.set(rib(dx, j) + (dx > 0 ? -1 : 1), base - j, BONE[0]);
      }
    // the floor of the cage, a slab of stone
    q.rect(cx - 13, base - 2, 27, 3, STONE[2]);
    shade(q, STONE, 112, 0.2);
  });
  // a perch bar low in the cage, the owner's cloth hung from it
  const by = base - 12;
  layer(p, (q) => q.rect(cx - 11, by, 23, 1, BONE[0]));
  hanging(p, cx - 2, by + 1, 4, 6);
  // the front ribs
  layer(p, (q) => {
    for (const dx of [-6, 0, 6]) for (let j = 0; j < 44; j++) q.set(rib(dx, j), base - j, BONE[dx === 0 ? 2 : 1]);
    for (const y of [base - 22, base - 36]) {
      const t = (base - y) / 44;
      q.rect(Math.round(cx - 12 * (1 - t * t)), y, Math.round(24 * (1 - t * t)) + 1, 1, BONE[0]);
    }
    q.rect(cx - 3, top - 1, 7, 2, BONE[1]);
  });
  // perches jutting from the cage, a wisp caged in a little lantern on a hook from each
  for (const [x, y, d] of [
    [cx - 12, base - 22, -1],
    [cx + 11, base - 30, 1],
  ] as const) {
    layer(p, (q) => {
      q.rect(Math.min(x, x + d * 7), y, 8, 1, BONE[2]);
      q.set(x + d * 6, y + 1, BONE[1]);
      q.rect(x + d * 6 - 1, y + 2, 3, 5, BONE[0]);
      q.rect(x + d * 6 - 1, y + 2, 3, 1, BONE[1]);
    });
    p.set(x + d * 6, y + 3, GLOW[3]);
    p.set(x + d * 6, y + 4, GLOW[2]);
    p.set(x + d * 6, y + 5, GLOW[1]);
  }
  // the wraith-crow on the cage's crown, facing left: both wings raised and spread, bone along
  // their leading edges, a fanned tail, a skull for a head with a hooked beak
  const wing = (d: number) =>
    (
      [
        [-2, -11],
        [-12, -22],
        [-21, -28],
        [-19, -23],
        [-22, -21],
        [-17, -18],
        [-20, -14],
        [-14, -13],
        [-15, -9],
        [-8, -8],
        [-3, -5],
      ] as const
    ).map(([x, y]) => [cx + d * x + (d > 0 ? 1 : 0), top + y] as [number, number]);
  // the far wing, in shade
  layer(p, (q) => {
    q.poly(wing(1), VIO[0]);
    q.line(cx + 3, top - 11, cx + 21, top - 27, VIO[2]);
    for (const t of [0.45, 0.7]) q.line(cx + 4, top - 7, Math.round(cx + 4 + 16 * t), Math.round(top - 7 - 12 * t), VIO[1]);
  });
  // the near wing
  layer(p, (q) => {
    q.poly(wing(-1), VIO[1]);
    q.line(cx - 2, top - 11, cx - 20, top - 27, BONE[1]);
    q.line(cx - 3, top - 10, cx - 12, top - 21, VIO[3]);
    for (const t of [0.45, 0.7]) q.line(cx - 4, top - 7, Math.round(cx - 4 - 16 * t), Math.round(top - 7 - 12 * t), VIO[0]);
  });
  // the body over the wings' roots
  layer(p, (q) => {
    // the tail fanned down over the cage's crown
    q.poly([[cx - 1, top - 4], [cx + 3, top - 4], [cx + 6, top + 4], [cx + 1, top + 6], [cx - 3, top + 3]], VIO[1]);
    // the body, lit on its breast
    q.ellipse(cx, top - 7, 4, 6, (_x, _y, nx, ny) => VIO[nx < -0.4 && ny < 0.4 ? 3 : nx > 0.5 ? 0 : 1]);
    // the skull, the hooked beak
    q.rect(cx - 5, top - 16, 6, 5, BONE[2]);
    q.rect(cx - 5, top - 12, 6, 1, BONE[1]);
    q.rect(cx - 9, top - 15, 4, 2, BONE[1]);
    q.set(cx - 9, top - 13, BONE[1]);
    q.set(cx - 9, top - 12, BONE[0]);
    // talons gripping the crown
    q.rect(cx - 2, top - 2, 1, 2, BONE[1]);
    q.rect(cx + 1, top - 2, 1, 2, BONE[1]);
  });
  p.set(cx - 3, top - 15, HOLLOW[0]);
  p.set(cx - 2, top - 15, GLOW[3]);
  p.set(cx - 3, top - 14, GLOW[2]);
}

/**
 * Maw Pit (workshop): a stone-collared pit with a ramp cut down its side, a timber-and-bone gantry
 * over it, and a great bone construct (a horned beast's skull the size of a hut) being hauled up on chains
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
  // the construct: a great beast's skull in profile, facing left, coming up out of the light: a long
  // toothed snout, the jaw hanging open, a ridged horn sweeping back off the crown
  // (a skull face-on over two crossed horns read as a cartoon Jolly Roger)
  const sy = cy - 14;
  layer(p, (q) => {
    // the far horn, behind
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      q.rect(Math.round(cx + 6 + t * 9), Math.round(sy - 3 - t * 6 + t * t * 4), 2, 2, BONE[0]);
    }
  });
  layer(p, (q) => {
    // the cranium and the long snout
    q.ellipse(cx + 5, sy + 1, 7, 5.5, BONE[1]);
    q.poly([[cx + 1, sy - 3], [cx - 13, sy + 1], [cx - 13, sy + 5], [cx + 4, sy + 5]], BONE[1]);
    // the lower jaw, dropped open
    q.poly([[cx + 9, sy + 5], [cx + 7, sy + 9], [cx - 11, sy + 10], [cx - 12, sy + 8], [cx + 1, sy + 6]], BONE[0]);
    shade(q, BONE, 125, 0.12);
    // the mouth's dark, its teeth, underlit by the Mouth
    q.poly([[cx + 4, sy + 6], [cx - 11, sy + 6], [cx - 11, sy + 8], [cx + 4, sy + 7]], HOLLOW[0]);
    for (let x = cx - 11; x <= cx + 2; x += 2) {
      q.set(x, sy + 6, BONE[2]);
      q.set(x + 1, sy + 8, BONE[1]);
    }
    q.rect(cx - 10, sy + 10, 18, 1, GLOW[0]);
    // the socket with the light in it, the nasal pit near the tip, a brow ridge
    q.rect(cx + 2, sy - 1, 4, 3, HOLLOW[0]);
    q.set(cx + 3, sy, GLOW[3]);
    q.set(cx + 4, sy, GLOW[2]);
    q.rect(cx - 11, sy + 2, 2, 1, HOLLOW[0]);
    q.rect(cx + 1, sy - 3, 6, 1, BONE[2]);
    // the near horn: thick at the root, ridged, sweeping back and curling down
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const x = Math.round(cx + 8 + t * 11),
        y = Math.round(sy - 4 - t * 7 + t * t * 9);
      const w = t < 0.5 ? 3 : 2;
      q.rect(x, y, 2, w, i % 3 === 0 ? BONE[0] : BONE[2]);
    }
  });
  // the gantry: beam, chains down to the skull, a winch wheel on the left leg, bone braces
  layer(p, (q) => {
    q.rect(cx - 20, cy - 40, 40, 2, VIO[2]);
    q.rect(cx - 20, cy - 41, 40, 1, RIME[2]);
    q.line(cx - 16, cy - 30, cx - 8, cy - 38, BONE[1]);
    q.line(cx + 16, cy - 30, cx + 8, cy - 38, BONE[1]);
    for (const x of [cx - 4, cx + 6]) for (let y = cy - 38; y < sy - 3; y++) q.set(x, y, y % 2 ? STONE[3] : STONE[1]);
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

/**
 * 16×(16+wallTop) Ice Wall piece (N=1 E=2 S=4 W=8): a run of ice blocks under a crust of rime, shards
 * along its top and icicles hanging over its face; a jagged pillar only where runs turn or end.
 * Patterns repeat every 8 pixels, so neighbouring pieces join seamlessly.
 */
export function rimeWall(links: number, wallTop: number): Pix {
  // (one jagged block per piece read as a tombstone, and a run as a row of them)
  const p = new Pix(16, 16 + wallTop);
  const n = links & 1,
    e = links & 2,
    s = links & 4,
    w = links & 8;
  const SHARD = [1, 0, 3, 0, 1, 2, 0, 1];
  const DRIP = [4, 1, 2, 0, 5, 2, 0, 3];
  const runH = (x0: number, x1: number) => {
    for (let x = x0; x < x1; x++) {
      const u = x & 7;
      // thin shards of ice standing up out of the crust
      const sh = SHARD[u];
      p.set(x, 3 - sh, INK);
      for (let y = 4 - sh; y < 4; y++) p.set(x, y, y === 4 - sh ? ICE[4] : ICE[3]);
      p.set(x, 4, RIME[3]);
      p.set(x, 5, RIME[2]);
      for (let y = 6; y < 16; y++) {
        const joint = y === 10 || (x + (y > 10 ? 4 : 0)) % 8 === 0;
        p.set(x, y, joint ? ICE[0] : y === 11 || u === 1 ? ICE[2] : ICE[1]);
      }
      // icicles hanging from the crust over the face, pale and tapering
      const ic = DRIP[(x + 3) & 7];
      for (let j = 0; j < ic; j++) p.set(x, 6 + j, j === ic - 1 ? ICE[3] : ICE[4]);
      p.set(x, 16, ICE[0]);
      p.set(x, 17, INK);
    }
  };
  // a N–S run seen from above: the rimed top between two edges of ice
  const runV = (y0: number, y1: number) => {
    for (let y = y0; y < y1; y++) {
      p.set(3, y, INK);
      p.set(4, y, ICE[3]);
      for (let x = 5; x < 11; x++) p.set(x, y, (y + x) % 7 === 0 ? ICE[3] : y % 8 === 0 ? RIME[1] : RIME[2]);
      p.set(11, y, ICE[2]);
      p.set(12, y, ICE[1]);
      p.set(13, y, INK);
    }
  };
  const straightH = e && w && !n && !s,
    straightV = n && s && !e && !w;
  if (n) runV(0, straightV ? 16 + wallTop : 6);
  if (w) runH(0, 8);
  if (e) runH(8, 16);
  if (s && !straightV) runV(8, 16 + wallTop);
  if (straightH || straightV) return p;
  if (!links) {
    // a lone piece: a short length of wall, its ends cut square
    runH(1, 15);
    for (let y = 2; y < 18; y++) {
      p.set(0, y, INK);
      p.set(15, y, INK);
    }
    return p;
  }
  // the pillar where runs turn or end: a taller block of ice, its top split into shards
  layer(p, (q) => {
    for (let x = 3; x <= 12; x++) {
      const top = 1 + ((x * 5) % 3) - (x === 5 || x === 10 ? 1 : 0);
      for (let y = top; y <= 16; y++) q.set(x, y, ICE[3]);
    }
    shade(q, ICE.slice(1), 3, 0.15);
    frost(q, 3, 1);
  });
  for (const x of [4, 7, 11]) for (let j = 0; j < 2 + (x & 1); j++) p.set(x, 5 + j, ICE[4]);
  p.set(8, 10, VIO[3]);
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
