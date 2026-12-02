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
export const INK = 0x241f2a;
/** Barrow stone: pale, cool slabs. */
const STONE = [0x302e36, 0x46444e, 0x62606a, 0x83818b, 0xa6a4ae];
/** Rime crust and snow on top of things. */
export const RIME = [0x77838c, 0x98a4ac, 0xb2bcc4, 0xc8ced4];
/** Ice: spikes, walls, blocks. */
export const ICE = [0x323c48, 0x4e5c6a, 0x74869a, 0x9cacba, 0xc2ccd6];
/** Frost-violet: dark timber, cloth and shadowed ice. */
const VIO = [0x1e1a28, 0x302842, 0x4a3e66, 0x6a5c8e];
/** Lit frost-violet ice: the Cairn's shard (hue past 250°, so no side repaints it). */
const LAVENDER = [0x6a5c8e, 0x8a7cb8, 0xb4a8d8];
/** Fresh snow on a cairn's stones: a step over RIME, which went grey under the screen grade. */
const SNOW = 0xdce2e8;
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
  if (tier === 1) {
    // the Deep Barrow's crown: one tall spire of ice seated in a drum of stone, its core lit, two
    // short shards flanking it (without it the keep read as the hall again; the throne tops it next)
    const ty = crown + 3;
    spike(p, cx - 6, ty - 2, 12, 4, -2);
    spike(p, cx + 6, ty - 2, 12, 4, 2);
    spike(p, cx, ty - 4, 34, 8);
    layer(p, (q) => {
      q.ellipse(cx, ty - 14, 1.5, 4, GLOW[1]);
      q.rect(cx - 1, ty - 16, 1, 3, GLOW[2]);
      q.set(cx - 1, ty - 17, GLOW[3]);
    }, false);
    layer(p, (q) => {
      q.rect(cx - 7, ty - 4, 14, 5, STONE[2]);
      q.rect(cx - 8, ty - 1, 16, 3, STONE[2]);
      shade(q, STONE, 37, 0.15);
      coursed(q, cx - 8, ty - 4, 16, 6, 38, 3);
      frost(q, 39, 1);
    });
  }
  if (tier >= 2) {
    // the Throne of Rime: a seat of ice on the crown, its back a fan of spikes
    const ty = crown + 2;
    // (taller than the keep's spire, so the three seats step up)
    for (let i = -2; i <= 2; i++) spike(p, cx + i * 4, ty - 2, 38 - Math.abs(i) * 9, 5, i * 1.5);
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
 * Drystone heap: rows of rounded stones from `base` up, each row a little narrower (`hw(t)` the half
 * width at height fraction t), stones of uneven length with dark joints between, lit from the upper
 * left, rime sitting on every stone's top. Returns the y of the heap's top.
 */
function drystone(q: Pix, cx: number, base: number, rows: number[], hw: (t: number) => number, seed: number) {
  const H = rows.reduce((a, b) => a + b, 0);
  const spans: [number, number][] = [];
  let y1 = base;
  for (const h of rows) {
    spans.push([y1 - h + 1, y1]);
    y1 -= h;
  }
  // the crown first and the foot last: a nearer, lower stone sits over the joint of the one above
  for (let r = rows.length - 1; r >= 0; r--) {
    const [y0, yb] = spans[r];
    const half = Math.round(hw((base - (y0 + yb) / 2) / H)),
      shift = Math.round((hash2(r, 3, seed) - 0.5) * 2);
    // each end pushed out or pulled in a pixel: stones jut from the heap's edge
    const x0 = cx - half + shift - Math.floor(hash2(r, 5, seed) * 2.6) + 1,
      x1 = cx + half + shift + Math.floor(hash2(r, 6, seed) * 2.6) - 1;
    // stone lengths: uneven, the last one taking what is left (never a sliver)
    const cuts = [x0];
    for (let x = x0; ; ) {
      x += 5 + Math.floor(hash2(r, cuts.length, seed + 1) * 5);
      if (x > x1 - 3) break;
      cuts.push(x);
    }
    cuts.push(x1 + 1);
    // the joints behind the stones, rounded off at the row's two ends so the heap's edge is lumpy
    for (let y = y0; y <= yb; y++) for (let x = x0 + (y === y0 || y === yb ? 1 : 0); x <= x1 - (y === y0 || y === yb ? 1 : 0); x++) q.set(x, y, STONE[0]);
    for (let k = 0; k + 1 < cuts.length; k++) {
      const sx = cuts[k],
        ex = cuts[k + 1] - 2,
        hk = hash2(r, k, seed + 2);
      // (straight courses read as a stepped box: stones sit a pixel high or low in their course)
      const sy = y0 + (hk < 0.3 ? 1 : hk > 0.72 && r < rows.length - 1 ? -1 : 0);
      // the stone's tone by where it faces: lit on the left of the heap, turned away on the right
      const mid = (sx + ex) / 2;
      const t = (mid > cx + 4 ? 2 : 3) + (hash2(r, k, seed + 3) < 0.25 ? -1 : 0);
      // snow lies on the lit part of each stone's top, deeper toward the crown
      const snowTo = sx + Math.round((ex - sx) * (0.6 + hash2(r, k, seed + 5) * 0.4));
      const deep = r >= rows.length - 3 ? 2 : 1 + (hash2(r, k, seed + 6) < 0.5 ? 1 : 0);
      for (let y = sy; y < yb; y++)
        for (let x = sx; x <= ex; x++) {
          const top = y === sy,
            bot = y === yb - 1,
            l = x === sx,
            rr = x === ex;
          if ((top || bot) && (l || rr) && ex - sx > 2) continue;
          const i = t + (l || top ? 1 : 0) - (rr || bot ? 1 : 0);
          if (y - sy < deep && x <= snowTo && !(y > sy && (x === snowTo || l))) q.set(x, y, y > sy ? RIME[2] : t >= 3 ? SNOW : RIME[3]);
          // (never down to the joints' tone: a dark stone's lower edge merged into them as a stripe)
          else q.set(x, y, STONE[Math.max(1, Math.min(4, i))]);
        }
    }
  }
  return base - H + 1;
}

/**
 * Cairn (farm): a heap of rimed drystone with a lintelled door lit violet, an ice shard standing
 * in its crown with the Mouth's light at its root. The dead don't eat: it holds them, cold.
 */
function cairn(p: Pix, F: number, S: number) {
  const base = F + S - 5;
  const cx = S / 2;
  rimeMat(p, cx, base - 3, S / 2 - 1, S / 4, 31);
  let top = 0;
  layer(p, (q) => {
    // (a stepped corbel of straight courses read as a dark box: the heap is round and uneven)
    top = drystone(q, cx, base, [6, 5, 4, 5, 4, 3], (t) => 13 * Math.pow(Math.max(0, 1 - Math.pow(t, 1.7)), 0.55) + 1, 32);
  });
  // fallen stones at the foot, so the heap doesn't sit on the ground like a bell
  for (const [x, y, rx, ry, sd] of [
    [4.5, base, 3.5, 2.6, 39],
    [cx + 12, base + 1, 3, 2.2, 40],
  ] as const)
    layer(p, (q) => {
      q.ellipse(x, y, rx, ry, STONE[2]);
      shade(q, STONE.slice(1), sd, 0.1);
      frost(q, sd + 1, 1);
    });
  // the Mouth's light seeping out between the stones
  for (const [x, y] of [
    [cx - 6, top + 13],
    [cx + 3, top + 8],
  ])
    if (p.col(x, y) === STONE[0] && p.col(x + 1, y) === STONE[0]) {
      p.set(x, y, GLOW[0]);
      p.set(x + 1, y, GLOW[1]);
    }
  // the shard in the crown, frost-violet (a grey ice spike was lost against the stones), seated in a
  // collar of stones, its root lit
  layer(p, (q) => {
    const h = 16,
      lean = 1;
    for (let j = 0; j <= h; j++) {
      const t = j / h,
        half = 2.6 * (1 - t),
        c = cx + lean * t;
      for (let i = Math.round(c - half); i <= Math.round(c + half); i++) {
        const u = half > 0 ? (i - (c - half)) / (2 * half + 1) : 0.5;
        q.set(i, top + 2 - j, u < 0.3 ? LAVENDER[2] : u < 0.62 ? LAVENDER[1] : LAVENDER[0]);
      }
    }
    q.rect(cx, top - 6, 1, 3, GLOW[2]);
    q.set(cx, top - 7, GLOW[3]);
  });
  layer(p, (q) => {
    q.rect(cx - 3, top, 7, 3, STONE[2]);
    shade(q, STONE, 37, 0.1);
    frost(q, 38, 1);
  });
  layer(p, (q) => {
    q.rect(cx - 1, top - 1, 3, 1, GLOW[1]);
    q.set(cx, top - 1, GLOW[2]);
  }, false);
  doorway(p, cx, base + 1, 4, 7, 36);
  pennant(p, cx + 7, top - 2, 14, 5);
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
 * Shard Cutter (mill): a quarried block of ice on a stone bed with a two-man saw standing in the cut
 * that takes a slab off its end, and the bars sawn before it stacked end-on beside it, long shards
 * leaning on the stack.
 */
function shardCutter(p: Pix, F: number, S: number) {
  const base = F + S - 4;
  rimeMat(p, S / 2, base - 6, S / 2 - 1, S / 4 + 2, 71);
  // (a hut, a crystal and a sled crowded into one jumble: one block, one saw, one stack, apart)
  const bx = 5,
    bw = 22,
    bed = base - 3,
    ft = bed - 12,
    tt = ft - 5;
  const IRON = [0x302f3a, 0x4a4956, 0x6e6d7a, 0x8a8996];
  // the stone bed the block was dragged onto
  layer(p, (q) => {
    q.rect(bx - 2, bed, bw + 7, 4, STONE[2]);
    shade(q, STONE, 78, 0.2);
    frost(q, 79, 1);
  });
  // the block: a rough quarried lump of ice, its corners knocked off, its faces split into facets
  // that each catch the light differently, a lit edge along its top
  // (one flat pale face with rounded corners read as an appliance)
  const blk = new Pix(p.w, p.h);
  layer(p, (q) => {
    q.poly(
      [
        [bx + 1, bed],
        [bx - 1, bed - 4],
        [bx, tt + 2],
        [bx + 2, tt],
        [bx + 8, tt],
        [bx + 11, tt - 1],
        [bx + bw + 1, tt - 1],
        [bx + bw + 4, tt + 3],
        [bx + bw + 3, bed - 6],
        [bx + bw + 4, bed - 2],
        [bx + bw + 1, bed],
      ],
      ICE[2],
    );
    // facets: each pixel takes the nearest seed's tone, lit toward the upper left
    const seeds: [number, number, number][] = [
      [bx + 2, ft + 2, 3],
      [bx + 4, bed - 3, 2],
      [bx + 10, ft + 3, 3],
      [bx + 12, bed - 2, 1],
      [bx + 17, ft + 2, 2],
      [bx + 20, bed - 4, 1],
      [bx + bw + 2, ft + 4, 0],
    ];
    const near = (x: number, y: number) => {
      let best = 0,
        bd = 1e9;
      for (let k = 0; k < seeds.length; k++) {
        const d = (x - seeds[k][0]) ** 2 + ((y - seeds[k][1]) * 1.6) ** 2;
        if (d < bd) {
          bd = d;
          best = k;
        }
      }
      return best;
    };
    for (let y = tt - 1; y < bed; y++)
      for (let x = bx - 1; x <= bx + bw + 4; x++) {
        if (!q.has(x, y)) continue;
        if (y < ft) {
          q.set(x, y, hash2(x, y, 72) < 0.45 ? RIME[2] : ICE[3]);
          continue;
        }
        const k = near(x, y);
        q.set(x, y, ICE[seeds[k][2]]);
        // a facet's edge: dark where it meets one below or right, bright where it meets one above or left
        if (near(x + 1, y) !== k || near(x, y + 1) !== k) q.set(x, y, ICE[Math.max(0, seeds[k][2] - 1)]);
        else if (near(x - 1, y) !== k || near(x, y - 1) !== k) q.set(x, y, ICE[Math.min(4, seeds[k][2] + 1)]);
      }
    // the lit edge along the top of the face, and the upper left corner catching the light
    for (let x = bx - 1; x <= bx + bw + 4; x++)
      for (let y = tt - 1; y < bed; y++)
        if (q.has(x, y)) {
          if (y >= ft - 1 || x < bx + 2) q.set(x, y, x < bx + bw ? ICE[4] : ICE[3]);
          break;
        }
    for (let x = bx; x < bx + bw; x++) if (q.has(x, ft)) q.set(x, ft, ICE[4]);
    blk.blit(q, 0, 0);
  });
  // the saw: a great toothed wheel of iron standing in the cut, its lower half sunk in the block,
  // a crank off its hub
  // (a bucksaw frame round the block read as a gate, a blade stood in it as a sword in the stone)
  const dcx = bx + 10,
    dcy = tt - 3,
    cutY = tt + 1,
    R = 11;
  layer(p, (q) => {
    for (let y = dcy - R - 3; y < cutY; y++)
      for (let x = dcx - R - 3; x <= dcx + R + 3; x++) {
        const ux = x + 0.5 - dcx,
          uy = y + 0.5 - dcy,
          d = Math.hypot(ux, uy);
        // teeth: sixteen hooked points round the rim
        const k = ((Math.atan2(uy, ux) / (Math.PI * 2)) * 16 + 16) % 1;
        if (d > R + (k < 0.6 ? 2 * (1 - k / 0.6) : 0)) continue;
        // lit from the upper left: the rim bright there, dark to the lower right
        const lit = (-ux - uy) / (d || 1);
        let c = d > R ? IRON[3] : d > R - 1.5 ? (lit > 0.3 ? BONE[2] : lit < -0.3 ? IRON[1] : IRON[3]) : lit < -0.2 ? IRON[1] : IRON[2];
        // a ring a little in from the rim, where the plate is dished
        if (Math.abs(d - (R - 4)) < 0.5) c = lit > 0 ? IRON[1] : IRON[0];
        q.set(x, y, c);
      }
    // the hub
    q.rect(dcx - 2, dcy - 2, 4, 4, IRON[0]);
    q.set(dcx - 1, dcy - 1, IRON[3]);
  });
  // the axle's bearing on a timber post behind the block, the team's pennant at its top, and a
  // crank on the hub
  const px = dcx + R + 4;
  pennant(p, px, dcy - 17, 6, 5);
  layer(p, (q) => {
    q.rect(px, dcy - 11, 2, tt - dcy + 11, VIO[2]);
    q.rect(px, dcy - 11, 1, tt - dcy + 11, VIO[3]);
    q.rect(dcx + 1, dcy - 1, px - dcx - 1, 2, VIO[2]);
    q.rect(dcx + 1, dcy - 1, px - dcx - 1, 1, VIO[3]);
    q.rect(dcx - 1, dcy - 1, 2, 2, BONE[2]);
  });
  layer(p, (q) => {
    q.line(dcx - 1, dcy, dcx - 5, dcy + 4, BONE[1]);
    q.rect(dcx - 7, dcy + 4, 3, 2, VIO[3]);
  });
  // the cut across the top under it
  for (let x = dcx - R; x <= dcx + R; x++) if (blk.has(x, cutY)) p.set(x, cutY, HOLLOW[1]);
  // ice dust swept from the cut
  p.rect(bx - 3, bed - 1, 3, 1, RIME[2]);
  p.rect(bx + bw + 4, bed - 1, 2, 1, RIME[3]);
  // the cut bars stacked end-on, two and one, each a squared block with a lit top and a shaded
  // side, a long shard leaning on the stack behind
  // (six tiny squares and two thin spikes read as a pile of nothing)
  const cx0 = bx + bw + 6;
  spike(p, cx0 + 9, base - 5, 20, 6, 2);
  layer(p, (q) => {
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [0.5, 1],
    ]) {
      const x = cx0 + Math.round(i * 6),
        y = base - 6 - j * 6;
      q.rect(x, y, 6, 6, ICE[2]);
      q.rect(x, y, 6, 2, ICE[4]);
      q.rect(x + 5, y, 1, 6, ICE[1]);
      q.rect(x, y + 2, 1, 4, ICE[3]);
      q.rect(x, y + 2, 6, 1, ICE[1]);
      q.set(x + 5, y, ICE[3]);
    }
  });
  // the joints between the bars
  p.rect(cx0 + 6, base - 6, 1, 6, INK);
  p.rect(cx0 + 3, base - 7, 6, 1, INK);
}

/** Cold Forge (smith): a stone forge whose fire burns violet and cold, an iron anvil on a stump, a quench trough skinned with ice. */
function coldForge(p: Pix, F: number, S: number) {
  const base = F + S - 4;
  rimeMat(p, S / 2, base - 5, S / 2 - 2, S / 4, 81);
  hut(p, 2, base - 4, 22, 18, 12, 82);
  // the forge mouth: violet cold-fire, wide and bright, its light spilling on the hearth stone
  // (a small ember in a dark hole read as a cold forge)
  layer(p, (q) => {
    q.rect(6, base - 15, 13, 10, STONE[1]);
    q.rect(6, base - 15, 13, 1, STONE[3]);
    q.rect(6, base - 15, 1, 10, STONE[2]);
    q.rect(8, base - 13, 9, 7, HOLLOW[0]);
    q.rect(9, base - 14, 7, 1, HOLLOW[0]);
    // the fire: a bed of embers, tongues licking up, a white-hot heart
    q.rect(8, base - 8, 9, 2, GLOW[0]);
    q.rect(9, base - 9, 7, 2, GLOW[1]);
    for (const [x, h] of [
      [10, 3],
      [12, 5],
      [14, 4],
    ] as const)
      q.rect(x, base - 8 - h, 1, h, GLOW[1]);
    q.rect(11, base - 10, 4, 2, GLOW[2]);
    q.set(12, base - 12, GLOW[2]);
    q.rect(12, base - 9, 2, 1, GLOW[3]);
    // the hearth lip, lit from within
    q.rect(7, base - 6, 11, 1, GLOW[0]);
  });
  // a cold chimney of stacked stone, its smoke white and thin
  slab(p, 18, base - 21, 5, 16, 84);
  pennant(p, 13, base - 46, 14, 5);
  // (a pale block on a pedestal read as a toilet: it is a dark iron horned anvil on a stump; a big
  // one rivalled the forge, so it stands knee-high to the folk who use it)
  const IRON = [0x1e1d25, 0x302f3a, 0x4a4956, 0x6e6d7a];
  const ax = 34,
    ag = base - 1;
  layer(p, (q) => {
    // a stump of pale, frost-dried wood
    q.rect(ax + 1, ag - 4, 5, 5, STONE[2]);
    q.rect(ax + 1, ag - 4, 1, 5, STONE[3]);
    q.rect(ax + 5, ag - 4, 1, 5, STONE[1]);
    q.set(ax + 3, ag - 1, STONE[0]);
  });
  layer(p, (q) => {
    // the foot, the waist, the face with its horn off the left end
    q.rect(ax + 1, ag - 6, 5, 2, IRON[1]);
    q.rect(ax + 1, ag - 6, 5, 1, IRON[2]);
    q.rect(ax + 2, ag - 7, 3, 1, IRON[1]);
    q.rect(ax, ag - 9, 8, 2, IRON[2]);
    q.rect(ax, ag - 8, 8, 1, IRON[1]);
    q.poly([[ax, ag - 9], [ax - 4, ag - 9], [ax, ag - 7]], IRON[2]);
    q.rect(ax - 3, ag - 9, 11, 1, IRON[3]);
  });
  p.set(ax - 2, ag - 9, 0x8a8996);
  p.set(ax + 2, ag - 9, 0x8a8996);
  // a quench trough before the forge door, its water skinned with ice
  layer(p, (q) => {
    q.rect(21, base - 2, 11, 5, STONE[1]);
    q.rect(21, base - 2, 1, 5, STONE[2]);
    q.rect(21, base - 2, 11, 1, STONE[3]);
    q.rect(22, base - 1, 9, 2, 0x7a94aa);
    q.rect(22, base - 1, 5, 1, 0x9cb2c4);
    q.set(28, base - 1, 0xb6c6d4);
  });
}

/**
 * A frost steed standing in profile facing left, hooves on `gy`, its muzzle at `x`: a hide of
 * pale frost, a bare bone skull with the Mouth's light in its socket, a mane and tail of cold
 * violet fire. About two dozen pixels tall, a mount beside its stable, not a statue over it.
 */
function steed(p: Pix, x: number, gy: number) {
  // the far legs, a step darker
  layer(p, (q) => {
    for (const lx of [x + 7, x + 16]) {
      q.rect(lx, gy - 10, 1, 10, BONE[0]);
      q.set(lx, gy - 1, ICE[1]);
    }
  });
  // the tail: strands of cold fire falling off the rump
  layer(p, (q) => {
    q.line(x + 18, gy - 15, x + 20, gy - 7, GLOW[1]);
    q.line(x + 19, gy - 15, x + 21, gy - 9, GLOW[0]);
  });
  layer(p, (q) => {
    // the barrel, lit along the back
    q.ellipse(x + 11, gy - 12, 7, 3.5, (_x, _y, nx, ny) => ICE[ny < -0.4 && nx < 0.6 ? 3 : ny > 0.5 ? 1 : 2]);
    // the neck, arched up from the chest to the poll
    q.poly([[x + 3, gy - 10], [x + 9, gy - 14], [x + 7, gy - 18], [x + 5, gy - 21], [x + 2, gy - 21], [x + 1, gy - 16]], (xx, yy) => (xx < x + 4 || yy < gy - 18 ? ICE[3] : ICE[2]));
    // the long skull, down and forward to the muzzle
    q.poly([[x + 2, gy - 23], [x + 5, gy - 22], [x + 4, gy - 20], [x + 0, gy - 15], [x - 2, gy - 14], [x - 3, gy - 15], [x - 1, gy - 20]], (_xx, yy) => (yy < gy - 19 ? BONE[2] : BONE[1]));
    q.set(x + 4, gy - 24, BONE[1]);
    // the near legs: long bare bone, a knee, a hoof of ice
    for (const lx of [x + 4, x + 13]) {
      q.rect(lx, gy - 10, 2, 10, BONE[1]);
      q.rect(lx, gy - 10, 1, 10, BONE[2]);
      q.set(lx, gy - 5, BONE[0]);
      q.rect(lx, gy - 1, 2, 1, ICE[2]);
    }
  });
  // the socket's light, the jaw, a mane of cold fire along the crest
  p.set(x + 1, gy - 20, GLOW[3]);
  p.set(x - 2, gy - 15, HOLLOW[1]);
  p.line(x - 1, gy - 14, x + 2, gy - 17, BONE[0]);
  for (let i = 0; i < 4; i++) {
    p.set(x + 5 + i, gy - 21 + i * 2, GLOW[2]);
    p.set(x + 6 + i, gy - 21 + i * 2, GLOW[1]);
  }
}

/**
 * Hound Barrow (stables): a long low barrow with a dark stall cut in its face, a bone-railed paddock
 * before it and a frost steed standing in it, half out of the stall.
 */
function houndBarrow(p: Pix, F: number, S: number) {
  // (a big steed on a plinth was the whole building, a statue: the barrow is the mass now, the
  // steed a mount at its stall's mouth)
  const base = F + S - 5;
  rimeMat(p, S / 2, base - 4, S / 2 - 1, S / 4 + 1, 91);
  mound(p, S / 2 - 1, base - 4, S / 2 - 3, 26, 92);
  // a small burrow on the left flank, the stall's wide mouth on the right
  p.ellipse(9, base - 8, 3, 2.5, HOLLOW[0]);
  p.set(9, base - 7, GLOW[1]);
  doorway(p, 29, base - 3, 18, 21, 93);
  // a tether post of bone, the steed tied to it
  layer(p, (q) => {
    q.rect(16, base - 13, 2, 14, BONE[1]);
    q.rect(16, base - 13, 1, 14, BONE[2]);
    q.rect(15, base - 14, 4, 2, BONE[2]);
  });
  steed(p, 25, base + 1);
  p.line(18, base - 11, 22, base - 13, VIO[3]);
  // the paddock's rails of rib-bone across the front, over the steed's legs
  layer(p, (q) => {
    for (const x of [2, 13, 25, 37, S - 3]) q.rect(x, base - 4, 1, 8, BONE[x < 20 ? 2 : 1]);
    q.rect(2, base - 3, S - 4, 1, BONE[2]);
    q.rect(2, base + 2, S - 4, 1, BONE[1]);
  });
  pennant(p, S / 2 - 4, base - 44, 14, 5);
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

/**
 * Wraith Roost (aviary): a tall spire of bone ribs, swelling into a dark cage at its foot and closed
 * in panes of ice above, an ice spike on its crown; a wraith-crow perched on a bone arm to one side,
 * wisps caged in lanterns on the others.
 */
function wraithRoost(p: Pix, F: number, S: number) {
  // (a crow with its wings spread over a small cage was a pet bird on its cage: the roost is the
  // tall thing now, the crow a third its width, perched)
  const base = F + S - 4;
  const cx = S / 2;
  const H = 60;
  rimeMat(p, cx, base - 5, S / 2 - 2, S / 4, 111);
  const half = (j: number) => {
    const t = j / H;
    return 13 * (1 - t) ** 1.6 * (1 + 1.2 * t);
  };
  const rib = (k: number, j: number) => Math.round(cx + k * half(j));
  // the body: a dark cage low, ice panes closing it above, lit on the left
  layer(p, (q) => {
    for (let j = 0; j < H; j++) {
      const l = rib(-1, j),
        r = rib(1, j);
      for (let x = l; x <= r; x++) {
        const u = (x - l) / Math.max(1, r - l);
        // (a dark fill read as a black tent: the cage's far side is pale frosted ice, so its bars show)
        const c = j < H * 0.5 ? (u < 0.3 ? RIME[2] : u < 0.7 ? RIME[1] : RIME[0]) : u < 0.35 ? ICE[2] : u < 0.7 ? ICE[1] : ICE[0];
        q.set(x, base - j, c);
      }
    }
  });
  layer(p, (q) => {
    q.rect(cx - 14, base - 2, 29, 3, STONE[2]);
    shade(q, STONE, 112, 0.2);
  });
  // the owner's cloth hung inside the cage, a perch bar across it
  const by = base - 16;
  layer(p, (q) => q.rect(cx - 9, by, 19, 1, BONE[0]));
  hanging(p, cx - 2, by + 1, 4, 7);
  // the ribs, and bone hoops binding them
  layer(p, (q) => {
    for (const k of [-1, -0.5, 0, 0.5, 1])
      for (let j = 0; j < H; j++) {
        // the cage's bars dark against its pale far side, bone above where the panes close it
        const cage = j < H * 0.5 && Math.abs(k) < 1;
        q.set(rib(k, j), base - j, cage ? (k < 0 ? VIO[2] : VIO[1]) : BONE[k < 0 ? 2 : k === 0 ? 1 : k === 1 ? 0 : 1]);
        if (cage) q.set(rib(k, j) + 1, base - j, VIO[0]);
      }
    for (const j of [14, 30, 44]) {
      const l = rib(-1, j),
        r = rib(1, j);
      q.rect(l, base - j, r - l + 1, 1, BONE[0]);
      q.set(l, base - j, BONE[2]);
    }
  }, false);
  // panes of ice between the upper ribs, glinting on the lit side
  for (const j of [34, 44, 52]) p.set(rib(-0.75, j), base - j, ICE[3]);
  spike(p, cx, base - H + 2, 14, 4);
  // perches jutting from the spire, a wisp caged in a little lantern on a hook from each
  for (const [j, d] of [
    [28, -1],
    [12, 1],
  ] as const) {
    const x = rib(d, j),
      y = base - j;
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
  // the crow's arm, high on the right, and the wraith-crow on its end facing left: wings folded,
  // a bone edge along the wing, a skull with a hooked beak; big enough to name at a glance
  const py = base - 38,
    px = cx + 13;
  layer(p, (q) => {
    q.rect(rib(1, 38) - 1, py, px - rib(1, 38) + 6, 1, BONE[2]);
    q.set(px + 5, py - 1, BONE[1]);
  });
  layer(p, (q) => {
    // the tail, long and fanned down behind the perch
    q.poly([[px + 3, py - 7], [px + 7, py - 6], [px + 10, py + 6], [px + 6, py + 6]], VIO[0]);
    q.line(px + 6, py - 2, px + 8, py + 5, VIO[1]);
    // the body, lit on its breast
    q.ellipse(px + 2, py - 7, 5, 7, (_x, _y, nx, ny) => VIO[nx < -0.35 && ny < 0.4 ? 3 : nx > 0.45 ? 0 : 1]);
    // the folded wing over it, a bone edge along its top, feather ends at its tip
    q.poly([[px, py - 13], [px + 6, py - 11], [px + 8, py - 1], [px + 3, py - 2]], VIO[1]);
    q.line(px, py - 13, px + 4, py - 3, BONE[0]);
    q.line(px + 1, py - 13, px + 6, py - 11, BONE[1]);
    for (const k of [0, 2, 4]) q.set(px + 4 + (k >> 1), py - 5 + k, VIO[0]);
    // the bare skull and its hooked beak
    q.rect(px - 4, py - 19, 6, 5, BONE[2]);
    q.rect(px - 4, py - 15, 6, 1, BONE[1]);
    q.rect(px + 1, py - 18, 1, 4, BONE[1]);
    q.rect(px - 7, py - 17, 3, 2, BONE[1]);
    q.rect(px - 7, py - 17, 3, 1, BONE[2]);
    q.set(px - 7, py - 15, BONE[0]);
    // the feet gripping the arm
    q.set(px, py - 1, BONE[1]);
    q.set(px + 3, py - 1, BONE[1]);
  });
  p.rect(px - 3, py - 18, 2, 2, HOLLOW[0]);
  p.set(px - 3, py - 18, GLOW[3]);
  p.set(px - 2, py - 18, GLOW[2]);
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
