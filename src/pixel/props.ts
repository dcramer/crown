/**
 * Small bespoke props: terrain boulders, bushes and stumps (16×16 stamps standing on row 15,
 * centred on x 8) and the explosion strip. The terrain props follow docs/ART-DIRECTION.md:
 * lichen-dark granite, dark olive scrub, weathered stumps, edged in a deep shadow-green instead of
 * black ink so they sit in the land. The explosion keeps the pack's hot palette.
 */
import { ORE, ROCK, rockHeap, type Boulder } from './hero/neutral';
import { Pix, hash2 } from './Pix';
import { HI, SHADOW, crownHi, hiOf } from './trees';

const INK = 0x171717;
const WHITE = 0xf4f4f4;
// weathered granite, lit → shade
const G1 = 0xa8a69a;
const G2 = 0x86847a;
const G3 = 0x64625a;
const G4 = 0x46453f;
const W1 = 0x8a7a60; // cut face, weathered grey-tan
const W2 = 0x6e604c; // cut face
const W3 = 0x5a4a38; // bark lit
const BARK = 0x3e3226;
const MUD = 0x2a221a;
// dark olive scrub
const L1 = 0x86945c;
const L2 = 0x6a784a;
const L3 = 0x54603c;
const L4 = 0x3c462c;
/** Terrain props are edged in a deep shadow-green, not ink. */
const PROP_EDGE = 0x1d2419;
/** Dried heather in the scrub (the blossoms were candy white and gold, the berries read as blood). */
const HEATHER = 0x5e4a52;
// fire tones
const F0 = 0xf4e4a0;
const F1 = 0xe8c560;
const F2 = 0xe08a3a;
const F3 = 0xc04a2a;
const F4 = 0x7a2424;

/** Draw on a fresh layer, ring it in ink, and stack it onto `p`. */
function layer(p: Pix, fn: (q: Pix) => void, ink: boolean | number = true) {
  const q = new Pix(p.w, p.h);
  fn(q);
  if (ink) q.outline(ink === true ? INK : ink);
  p.blit(q, 0, 0);
}

/** Recolour a layer's `fill` pixels: open sky above → `lit`, open ground below or to the right → `dk`. */
function edges(q: Pix, fill: number, lit: number | null, dk: number | null) {
  const o = q.clone();
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      if (!q.has(x, y) || q.col(x, y) !== fill) continue;
      if (lit !== null && !q.has(x, y - 1)) o.set(x, y, lit);
      else if (dk !== null && (!q.has(x, y + 1) || !q.has(x + 1, y))) o.set(x, y, dk);
    }
  q.px.set(o.px);
}

// ---------------------------------------------------------------------------
// boulders

/** Moss cap: a few pixels of green over the stone's top, lit on top. */
function moss(p: Pix, x: number, y: number, w: number) {
  for (let i = 0; i < w; i++) {
    if (!p.has(x + i, y) || p.col(x + i, y) === INK || p.col(x + i, y) === PROP_EDGE) continue;
    p.set(x + i, y, i % 3 === 1 ? L2 : L3);
    if (i > 0 && i < w - 1 && p.col(x + i, y + 1) !== INK && p.col(x + i, y + 1) !== PROP_EDGE && p.has(x + i, y + 1)) p.set(x + i, y + 1, i % 2 ? L4 : L3);
  }
}

/**
 * Field boulders in the same rock as the mines' heaps (hero/neutral.ts rockHeap): broken stones
 * lit in facets from the upper left, the stone behind falling into a crevice.
 */
const BOULDERS: [Boulder[], [number, number, number]?][] = [
  // a single squat boulder with a mossy crown
  [[[8, 11.5, 6, 3.8, 21]], [5, 8, 5]],
  // a big stone with a small one leaning on it
  [[[6.5, 10.5, 5, 4.2, 22], [12, 12.8, 3, 2.4, 23]], [3, 7, 4]],
  // a cluster of three low rocks
  [[[9.5, 11, 4.5, 3.4, 24], [5, 12.5, 3.6, 2.6, 25], [11.5, 13.6, 2.6, 1.6, 26]]],
  // a flat slab, half sunk in the turf
  [[[8, 13, 6.5, 2.4, 27]]],
  // a standing stone, leaning
  [[[8, 9.5, 3, 5.5, 28]], [7, 5, 2]],
  // a boulder split in two by frost
  [[[5.5, 11.5, 4, 3.4, 29], [11, 12, 3.6, 3, 30]], [3, 8, 4]],
  // a big angular block, the size of a man's shoulders
  [[[8, 10.5, 7, 4.8, 31]], [4, 7, 3]],
  // a scatter of stones, a big one with two small at its foot and one apart (so stones come in every size)
  [[[6, 11, 3.4, 2.8, 32], [10.5, 13.4, 1.8, 1.3, 33], [3, 13.8, 1.6, 1.1, 34], [13, 10.5, 1.5, 1.1, 35]]],
  // two pebbles
  [[[6, 13, 2.2, 1.6, 36], [10, 12.5, 1.7, 1.3, 37]]],
];

export function boulderStamps(): Pix[] {
  return BOULDERS.map(([stones, mossAt]) => {
    const p = new Pix(16, 16);
    rockHeap(p, stones, 0.08, PROP_EDGE, true);
    if (mossAt) moss(p, ...mossAt);
    return grounded(p);
  });
}

/** The boulders' art at HI, in step with boulderStamps (`snow` on the Winterfold). */
export const boulderHi = (i: number, under: Pix, snow = false) => stonesHi(under, BOULDERS[i][0], { mossAt: BOULDERS[i][1], snow });

/**
 * Sit a prop in the turf: a contact shadow along the lower right of its foot (SHADOW darkens the
 * ground under it, PixelTerrain.stamp) and a few blades of grass growing over its lowest row.
 */
function grounded(p: Pix): Pix {
  // the edge line stays only where it is the prop's dark underside: along the lit top and left it
  // takes the colour just inside (outlined all round, every rock read as a black-ringed sticker)
  p = p.clone();
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      if (!p.has(x, y) || p.col(x, y) !== PROP_EDGE) continue;
      const open = !p.has(x, y - 1) || !p.has(x - 1, y);
      const inner = p.has(x, y + 1) && p.col(x, y + 1) !== PROP_EDGE ? p.col(x, y + 1) : p.has(x + 1, y) && p.col(x + 1, y) !== PROP_EDGE ? p.col(x + 1, y) : -1;
      if (open && inner >= 0 && p.has(x, y + 1) && p.has(x + 1, y)) p.set(x, y, inner);
    }
  const out = new Pix(p.w, p.h);
  for (let x = 0; x < p.w; x++) {
    let foot = -1;
    for (let y = p.h - 1; y >= 0 && foot < 0; y--) if (p.has(x, y)) foot = y;
    if (foot < 0) continue;
    for (const [dx, dy] of [[1, 1], [2, 1], [1, 0]] as const) if (x + dx < p.w && foot + dy < p.h && !p.has(x + dx, foot + dy)) out.set(x + dx, foot + dy, SHADOW);
  }
  out.blit(p, 0, 0);
  for (let x = 0; x < p.w; x++) {
    let foot = -1;
    for (let y = p.h - 1; y >= 0 && foot < 0; y--) if (p.has(x, y)) foot = y;
    if (foot > 0 && hash2(x, foot, 17) < 0.35) {
      out.set(x, foot, L3);
      if (hash2(x, foot, 18) < 0.5) out.set(x, foot - 1, L2);
    }
  }
  return out;
}

/** Fallen logs for the edges of woods: a mossy trunk on its side, its cut end showing the rings. */
/** Fallen logs: [length, seed]. */
const LOGS: [number, number][] = [[11, 1], [8, 2]];

export function logStamps(): Pix[] {
  const make = (len: number, seed: number) => {
    const p = new Pix(16, 16);
    const x0 = 8 - (len >> 1);
    layer(p, (q) => {
      q.rect(x0, 10, len, 4, W3);
      q.rect(x0, 10, len, 1, W2);
      q.rect(x0, 13, len, 1, BARK);
      for (let x = x0 + 2; x < x0 + len - 1; x += 3) q.set(x, 11 + (x & 1), BARK);
      // the cut end, with its rings
      q.rect(x0 + len - 1, 10, 2, 4, W1);
      q.set(x0 + len, 11, W2);
      q.set(x0 + len, 12, W2);
    }, PROP_EDGE);
    for (let x = x0; x < x0 + len - 1; x++) if (hash2(x, seed, 19) < 0.4) p.set(x, 10, hash2(x, seed, 20) < 0.5 ? L2 : L3);
    return grounded(p);
  };
  return LOGS.map(([len, seed]) => make(len, seed));
}

// ---------------------------------------------------------------------------
// bushes

/** A leafy lobe: forest green, a lit crown on its upper left, a shaded underside, a few leaf flecks. */
function lobe(q: Pix, cx: number, cy: number, r: number, ry = r * 0.85) {
  q.ellipse(cx, cy, r, ry, (x, y, nx, ny) => {
    const v = -nx * 0.6 - ny * 0.8 + (hash2(x, y, 31) - 0.5) * 0.5;
    return v > 0.3 ? L1 : v > -0.15 ? L2 : v > -0.6 ? L3 : L4;
  });
}

function bushLayer(p: Pix, lobes: [number, number, number][], flecks: [number, number][] = []) {
  layer(
    p,
    (q) => {
      for (const [x, y, r] of lobes) lobe(q, x, y, r);
      edges(q, L3, L2, L4);
      edges(q, L2, L1, null);
    },
    PROP_EDGE,
  );
  for (const [x, y] of flecks) p.set(x, y, L1);
}

/** The bushes' lobes: a round clump, a low wide hedge-bush, a small thorn bush with dried heather. */
const BUSHES: [number, number, number][][] = [
  [[5.5, 11.5, 3.5], [10.5, 11.5, 3.5], [8, 9, 4]],
  [[4, 12.5, 3], [8, 11, 3.6], [12, 12.5, 3]],
  [[6.5, 12, 3.2], [10, 11.5, 3.4]],
];
/** (dried heather: dark red berries read as blood spattered on the scrub) */
const HEATHER_AT = [[6, 10], [10, 9], [11, 12]];

export function bushStamps(): Pix[] {
  const flecks = [[[6, 7], [9, 9]], [[7, 9], [11, 11], [3, 11]], [[9, 10]]] as [number, number][][];
  return BUSHES.map((lobes, i) => {
    const p = new Pix(16, 16);
    bushLayer(p, lobes, flecks[i]);
    if (i === 2) for (const [x, y] of HEATHER_AT) p.set(x, y, HEATHER);
    return grounded(p);
  });
}

/**
 * The props at HI texels an art pixel (render/TreeSprites.ts folds them into the atlas, as it does the trees'): what
 * `kind`'s `i`th 1× stamp shows, drawn at the men's and the towns' grain. Built on first use.
 */
export function propHi(kind: 'bush' | 'stump' | 'log', i: number): () => Pix {
  if (kind === 'bush')
    // a bush is a small crown: its lobes in leaf clusters, lit toward the sun, rimmed dark (trees.ts crownHi)
    return hiOf(new Pix(16, 16), (q) => {
      crownHi(q, BUSHES[i], BUSH, 300 + i * 11);
      if (i === 2) for (const [x, y] of HEATHER_AT) for (let j = 0; j < 4; j++) q.set(x * HI + 1 + (j & 1), y * HI + 1 + (j >> 1), j === 0 ? 0x7a5e66 : HEATHER);
    });
  if (kind === 'stump') return hiOf(new Pix(16, 16), (q) => stumpHi(q, STUMPS[i]));
  return hiOf(new Pix(16, 16), (q) => logHi(q, LOGS[i]));
}
/** A bush's greens, dark to lit, for crownHi: the props' leaf ramp under a deep green rim. */
const BUSH = [0x2a3420, L4, L3, L2, L1];

// ---------------------------------------------------------------------------
// stumps

/**
 * A cut stump: a dark furrowed trunk under a pale cut face (lit back rim, growth ring,
 * heart, shaded front lip), with roots splaying at the foot. `splinter` leaves a torn
 * shard standing on one side.
 */
function stump(p: Pix, x0: number, w: number, h: number, roots: [number, number][], splinter = false) {
  const top = 15 - h,
    cx = x0 + (w >> 1);
  layer(p, (q) => {
    // roots first so the trunk sits over them: [side, length]
    for (const [side, len] of roots) {
      const rx = side < 0 ? x0 - len : x0 + w;
      q.rect(rx, 14, len, 1, MUD);
      q.rect(side < 0 ? x0 - 1 : x0 + w, 13, 1, 1, BARK);
      q.set(side < 0 ? rx : rx + len - 1, 14, BARK);
    }
    // trunk: lit left edge, bark furrows, shaded right edge and foot
    for (let y = top + 2; y < 15; y++)
      for (let x = x0; x < x0 + w; x++) q.set(x, y, x === x0 ? W3 : x === x0 + w - 1 || y === 14 ? MUD : (x - x0) % 2 ? BARK : MUD);
    // the cut face
    q.rect(x0 + 1, top, w - 2, 1, W1);
    q.rect(x0, top + 1, w, 1, W1);
    q.rect(x0 + 2, top + 1, w - 4, 1, W2);
    q.set(cx, top + 1, W3);
    q.rect(x0 + 1, top + 2, w - 2, 1, W2);
    if (splinter) {
      q.set(x0 + w - 2, top - 1, BARK);
      q.set(x0 + w - 2, top - 2, W3);
      q.set(x0 + w - 3, top - 1, W1);
    }
  }, PROP_EDGE);
}

/** A broad old stump with roots both ways; a narrow one with a torn shard where it split; a low sawn one with a shoot. */
const STUMPS: { x0: number; w: number; h: number; roots: [number, number][]; splinter?: boolean; shoot?: boolean }[] = [
  { x0: 4, w: 8, h: 6, roots: [[-1, 2], [1, 2]] },
  { x0: 5, w: 6, h: 6, roots: [[1, 3]], splinter: true },
  { x0: 5, w: 7, h: 5, roots: [[-1, 3], [1, 1]], shoot: true },
];

export function stumpStamps(): Pix[] {
  const [a, b, c] = STUMPS.map((s) => {
    const p = new Pix(16, 16);
    stump(p, s.x0, s.w, s.h, s.roots, s.splinter);
    return p;
  });
  layer(
    c,
    (q) => {
      q.set(12, 11, L3);
      q.set(13, 10, L2);
      q.set(12, 10, L2);
    },
    PROP_EDGE,
  );
  return [a, b, c];
}

// ---------------------------------------------------------------------------
// explosion

/**
 * A lumpy blob centred on (cx, cy) in `p`: each pixel's distance is measured against a
 * wobbling radius, and `tone(u, x, y)` colours it by the normalised distance u from a
 * hot spot pulled toward the upper-left.
 */
function blob(p: Pix, cx: number, cy: number, r: number, seed: number, tone: (u: number, x: number, y: number) => number | null, hole = 0) {
  const hx = cx - r * 0.18,
    hy = cy - r * 0.22;
  for (let y = Math.floor(cy - r * 1.3); y <= Math.ceil(cy + r * 1.3); y++)
    for (let x = Math.floor(cx - r * 1.3); x <= Math.ceil(cx + r * 1.3); x++) {
      const dx = x + 0.5 - cx,
        dy = y + 0.5 - cy;
      const a = Math.atan2(dy, dx);
      const R = r * (1 + 0.1 * Math.sin(3 * a + seed) + 0.08 * Math.sin(7 * a + seed * 2.3) + 0.05 * Math.sin(11 * a + seed * 0.7));
      const d = Math.hypot(dx, dy);
      if (d > R || d < hole * R) continue;
      const u = Math.hypot(x + 0.5 - hx, y + 0.5 - hy) / R;
      const c = tone(u, x, y);
      if (c !== null) p.set(x, y, c);
    }
}

/** Explosions are edged in a dark ember, not black ink: a black-lined fireball read as a cartoon. */
const EMBER = 0x3a1c10;

/** Dark flecks of debris flung out radially; `t` is how far they have flown (0–1). */
function debris(p: Pix, ox: number, t: number, n = 9) {
  for (let i = 0; i < n; i++) {
    const a = hash2(i, 1, 77) * Math.PI * 2;
    const d = 4 + t * (5 + hash2(i, 2, 77) * 4);
    const x = Math.round(ox + 16 + Math.cos(a) * d),
      y = Math.round(16 + Math.sin(a) * d * 0.85 + t * t * 3);
    // only outside the fire: black specks inside the fireball read as holes punched in it
    if (x < ox + 1 || x > ox + 30 || y < 1 || y > 30 || p.has(x, y)) continue;
    const big = hash2(i, 3, 77) < 0.4;
    p.set(x, y, i % 3 === 0 ? F2 : i % 3 === 1 ? MUD : EMBER);
    if (big && !p.has(x + 1, y)) p.set(x + 1, y, EMBER);
  }
}

/** Five 32×32 frames of a blast: flash, fireball, peak with a smoke ring, burn-out, drifting smoke. */

export function explosionStrip(): Pix {
  // the blast fills about 26 of its 32 px: shown 1:1 it is two men across, weighty without burying the fight
  const K = 0.8;
  const out = new Pix(160, 32);
  const fire = (u: number) => (u < 0.22 ? WHITE : u < 0.42 ? F0 : u < 0.62 ? F1 : u < 0.82 ? F2 : F3);
  const smoke = (u: number, x: number, y: number) => (u < 0.55 ? G3 : hash2(x >> 1, y >> 1, 5) < 0.25 ? G3 : G4);
  const frames: ((p: Pix, ox: number) => void)[] = [
    // 0: white-hot flash
    (p, ox) => {
      layer(p, (q) => blob(q, ox + 16, 17, 6 * K, 1, (u) => (u < 0.45 ? WHITE : u < 0.8 ? F0 : F1)), EMBER);
      for (const [dx, dy] of [[-6, 0], [6, 0], [0, -5], [0, 6]]) p.set(ox + 16 + dx, 17 + dy, F0);
    },
    // 1: the fireball swells
    (p, ox) => {
      layer(p, (q) => blob(q, ox + 16, 16, 10 * K, 2, fire), EMBER);
      debris(p, ox, 0.25);
    },
    // 2: peak: fireball inside a dark smoke ring
    (p, ox) => {
      layer(p, (q) => {
        blob(q, ox + 16, 16, 12.5 * K, 3, smoke);
        blob(q, ox + 16, 15.5, 9.5 * K, 4, (u) => (u < 0.18 ? WHITE : u < 0.38 ? F0 : u < 0.6 ? F1 : u < 0.8 ? F2 : F3));
      }, EMBER);
      debris(p, ox, 0.55);
    },
    // 3: burning out: embers in a billowing cloud
    (p, ox) => {
      layer(p, (q) => {
        blob(q, ox + 16, 15, 12.5 * K, 5, smoke);
        blob(q, ox + 16, 15, 8 * K, 6, (u) => (u < 0.3 ? F1 : u < 0.6 ? F2 : u < 0.85 ? F3 : F4));
      }, EMBER);
      debris(p, ox, 0.85);
    },
    // 4: the smoke ring thins and breaks, a last glow at its heart
    (p, ox) => {
      layer(p, (q) => {
        for (let i = 0; i < 7; i++) {
          if (i === 2) continue; // a gap where the ring has broken
          const a = (i / 7) * Math.PI * 2 + 0.4;
          blob(q, ox + 16 + Math.cos(a) * 8.5 * K, 14 + Math.sin(a) * 7 * K, (3 + hash2(i, 4, 8) * 1.5) * K, i, (u) => (u < 0.5 ? G3 : G4));
        }
        blob(q, ox + 16, 15, 4 * K, 8, (u) => (u < 0.5 ? F3 : F4));
      }, EMBER);
      debris(p, ox, 1, 6);
    },
  ];
  frames.forEach((f, i) => {
    const p = new Pix(160, 32);
    f(p, i * 32);
    // keep each frame inside its own cell
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const v = p.px[y * 160 + i * 32 + x];
        if (v) out.px[y * 160 + i * 32 + x] = v;
      }
  });
  return out;
}

// ---------------------------------------------------------------------------
// ground detail: what breaks up an open meadow (tufts, heather, pebbles), all small and low so
// the plain keeps its value, only gains texture

/** 16×16 stamps anchored like the other props: tufts of blades, heather clumps, pebble scatters. */
export function groundDetailStamps(): { tufts: Pix[]; heather: Pix[]; pebbles: Pix[] } {
  // (shaded within the sward's own ramp: root a step under it, blade a half step, tip lit. Blades at half the
  // sward's value, all the same few combs, read at 3× as dark letters typed across every field)
  const BL = [0x4e8a46, 0x62a458, 0x6aae5e, 0x88cc7a];
  const tuft = (seed: number) => {
    const p = new Pix(16, 16);
    // a clump: blades fan out from one root, the middle ones tallest, the outer ones leaning away
    const n = 4 + Math.floor(hash2(seed, 1, 5) * 4);
    const cx = 7 + Math.floor(hash2(seed, 2, 5) * 2);
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
      const h = Math.max(2, Math.round(4.5 - Math.abs(u) * 2 + (hash2(seed, i, 7) - 0.5) * 1.6));
      const lean = u * (0.55 + hash2(seed, i, 8) * 0.35);
      for (let j = 0; j < h; j++) {
        const x = cx + Math.round(u * 1.2 + lean * j);
        p.set(x, 14 - j, j === h - 1 && h >= 4 ? BL[3] : j === 0 ? BL[0] : hash2(seed, i * 7 + j, 9) < 0.5 ? BL[1] : BL[2]);
      }
    }
    return p;
  };
  const HE = [0x4a3c4a, 0x5e4a5c, 0x76607a];
  const heather = (seed: number) => {
    const p = new Pix(16, 16);
    for (let i = 0; i < 6; i++) {
      const x = 3 + Math.floor(hash2(seed, i, 11) * 10),
        y = 11 + Math.floor(hash2(seed, i, 12) * 4);
      p.set(x, y + 1, BL[1]);
      p.set(x, y, HE[1 + (hash2(seed, i, 13) < 0.4 ? 1 : 0)]);
      if (hash2(seed, i, 14) < 0.5) p.set(x + 1, y, HE[0]);
    }
    return p;
  };
  const ST = [0x3a3934, 0x56544c, 0x777468];
  const pebbles = (seed: number) => {
    const p = new Pix(16, 16);
    // one stone and a smaller one or two beside it, each a rounded lump lit on its upper left
    // (two stacked bars of the same width read as an "=" sign)
    const n = 1 + Math.floor(hash2(seed, 1, 21) * 3);
    for (let i = 0; i < n; i++) {
      const big = i === 0;
      const x = big ? 6 : 3 + Math.floor(hash2(seed, i, 22) * 9),
        y = big ? 12 : 12 + Math.floor(hash2(seed, i, 23) * 3),
        w = big ? 3 : 2;
      if (p.has(x, y) || p.has(x + w - 1, y)) continue;
      if (big) p.rect(x + 1, y - 1, 1, 1, ST[2]);
      p.rect(x, y, w, 1, ST[1]);
      p.set(x, y, ST[2]);
      p.rect(x + 1, y + 1, w - 1, 1, ST[0]);
    }
    return p;
  };
  return { tufts: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(tuft), heather: [1, 2, 3].map(heather), pebbles: [1, 2, 3, 4].map(pebbles) };
}

// ---------------------------------------------------------------------------
// doodads: the land's history, placed with purpose by the terrain painter (bones round lairs,
// fences, carts and sacks round villages, milestones by roads, the foundations of old ruins).
// All of them lie low: units walk over them.

// (dull, half sunk in the grass: brighter bone outshone everything round the lair)
const BONE = [0x3e3a30, 0x5c5748, 0x7a7461, 0x958d76];
/** Weathered timber, grey-brown, shade → lit. */
// (a step lighter than the yard's earth, or a cart on the road read as a black cut-out)
const TIM = [0x3a3028, 0x56473a, 0x6e5c48, 0x8a765c];
/** Rag cloth, faded oxblood: old enough that it no longer counts as a team colour. */
const RAG = [0x3a2624, 0x4e322c, 0x623e34];

export interface Doodad {
  pix: Pix;
  ax: number;
  ay: number;
  /** Stands up off the ground (a fence, a post, a cairn): drawn as a sprite sorted with the units, as trees are. */
  stand?: boolean;
  /** Its art at HI texels an art pixel, for a standing one (render/TreeSprites.ts). */
  hi?: () => Pix;
}

/**
 * A vent in the Cinderwaste: a low cone of black cinder, lit on its upper left, its throat dull red
 * with an ember core, crusted yellow-grey at the lip (sulphur, muted). Without it a vent was only a
 * patch of ash and the odd puff of steam.
 */
export function ventStamp(): Doodad {
  // (two tiles across and nearly as tall: a low mound read as a hat)
  const p = new Pix(32, 28);
  rockHeap(p, [[16, 20, 10, 6, 81], [16, 14, 8, 6, 84], [16, 9, 6, 4, 85], [9, 22, 4, 2.5, 82], [23, 22.5, 4, 2.5, 83]], -0.1, PROP_EDGE);
  // gullies running down the flanks
  for (const [x0, x1] of [[12, 8], [20, 24], [15, 13]] as const) for (let y = 9; y < 22; y++) {
    const x = Math.round(x0 + ((x1 - x0) * (y - 9)) / 13);
    if (p.has(x, y) && hash2(x, y, 86) < 0.8) p.set(x, y, 0x1f2124);
  }
  // the throat: an ember core in a dull red rim
  p.ellipse(16, 6.5, 4, 1.8, (x, y, nx, ny) => (nx * nx + ny * ny < 0.3 ? 0xe07a24 : ny < 0 ? 0x3a1810 : 0x9a3414));
  p.set(16, 6, 0xf8c860);
  p.set(15, 6, 0xf0a040);
  // fire-light on the lip and down the gullies' near edges
  for (const [x, y] of [[12, 7], [20, 7], [13, 8], [19, 8]] as const) if (p.has(x, y)) p.set(x, y, 0x7a3418);
  for (const [x, y] of [[11, 7], [21, 7], [13, 5]] as const) if (p.has(x, y)) p.set(x, y, 0x8a8458);
  return { pix: p, ax: 16, ay: 26 };
}

/**
 * The Wellwrights' Wheel on its pier in the Wheelfen's mere: a ring of dressed stone, a great wheel
 * of timber paddles on a bronze hub turning in a sluice cut through the pier, and a bronze gate at
 * each end of the race. (Without it the pier was a bare disc of earth.)
 */
export function wheelStamp(): Doodad {
  const p = new Pix(96, 72);
  const LIMEW = [0x3e392f, 0x5a5346, 0x7a7262, 0x958b76];
  const BR = [0x4a340c, 0x7a5612, 0xa8761e, 0xd0943a];
  // warm timber, so the wheel stands off the stone
  const TIMB = [0x3a2414, 0x5e3a1e, 0x845428, 0xa8743a];
  // the pier's coping ring: dressed blocks, lit along its upper-left edge, a dark inner wall
  layer(p, (q) =>
    q.ellipse(48, 52, 44, 18, (x, y, nx, ny) => {
      const r = nx * nx + ny * ny;
      if (r < 0.6) return null;
      if (r < 0.68) return LIMEW[0];
      const lit = -nx * 0.6 - ny * 0.8;
      const tone = hash2(x >> 3, y >> 2, 91) < 0.3 ? -1 : 0;
      return LIMEW[Math.max(0, (lit > 0.3 ? 3 : lit > -0.2 ? 2 : 1) + tone)];
    }),
  );
  // the race: water running east to west through the pier, current streaks flowing to the gates
  p.rect(10, 48, 76, 8, (x, y) => (y === 48 ? 0x1e2a30 : hash2(x >> 2, y, 92) < 0.12 ? 0x5a7478 : 0x2a3c44));
  // the axle's posts, behind the wheel
  layer(p, (q) => {
    for (const x of [22, 68]) {
      q.rect(x, 24, 6, 26, LIMEW[2]);
      q.rect(x, 24, 2, 26, LIMEW[3]);
    }
  });
  // the wheel, face on: rim, eight spokes to a bronze hub, paddles all round its rim, its foot
  // sunk in the race
  layer(p, (q) =>
    q.ellipse(48, 32, 22, 22, (x, y, nx, ny) => {
      if (y > 51) return null;
      const r = Math.hypot(nx, ny);
      const a = Math.atan2(ny, nx);
      if (r > 0.84) {
        // a paddle every 30 degrees stands proud of the rim
        const pad = ((((a / (Math.PI / 6)) % 1) + 1) % 1) < 0.35;
        if (r > 0.94 && !pad) return null;
        return pad ? TIMB[-nx - ny > 0.3 ? 3 : 2] : TIMB[1];
      }
      if (r < 0.2) return BR[-nx - ny > 0.2 ? 3 : 2];
      const spoke = Math.abs(((((a / (Math.PI / 4)) % 1) + 1) % 1) - 0.5) > 0.42;
      return spoke ? TIMB[-nx - ny > 0 ? 2 : 1] : null;
    }),
  );
  p.set(47, 31, BR[3]);
  // white water churned where the wheel's foot bites the race
  p.ellipse(48, 51, 7, 1.6, (x, y) => (hash2(x, y, 93) < 0.7 ? 0xa8bcc0 : 0x7a9498));
  // sluice gates at each end of the race
  layer(p, (q) => {
    // dark plank gates in stone frames (bronze stripes read as hay bales)
    for (const x of [8, 82]) {
      q.rect(x - 1, 42, 8, 15, LIMEW[2]);
      q.rect(x - 1, 42, 8, 1, LIMEW[3]);
      q.rect(x, 44, 6, 12, TIMB[0]);
      for (let xx = x + 1; xx < x + 6; xx += 2) q.rect(xx, 44, 1, 12, TIMB[1]);
    }
  });
  return { pix: p, ax: 48, ay: 60 };
}

/** A skull, a rib cage, crossed long bones, a jaw and scatter: the litter round a monster's lair. */
export function boneStamps(): Doodad[] {
  const out: Doodad[] = [];
  const skull = new Pix(16, 16);
  layer(skull, (q) => {
    q.ellipse(8, 10, 4.2, 3.4, (_x, _y, nx, ny) => (ny < -0.35 ? BONE[3] : nx + ny > 0.6 ? BONE[1] : BONE[2]));
    q.rect(6, 13, 5, 1, BONE[1]);
  }, PROP_EDGE);
  skull.set(6, 10, BONE[0]);
  skull.set(7, 10, PROP_EDGE);
  skull.set(9, 10, PROP_EDGE);
  skull.set(10, 10, BONE[0]);
  skull.set(8, 12, BONE[0]);
  out.push({ pix: skull, ax: 8, ay: 15 });
  const ribs = new Pix(16, 16);
  layer(ribs, (q) => {
    // a spine with ribs curling up off it, the far side sunk into the ground
    q.line(2, 13, 13, 12, BONE[1]);
    for (let i = 0; i < 4; i++) {
      const x = 4 + i * 3;
      q.set(x, 12, BONE[2]);
      q.set(x - 1, 11, BONE[2]);
      q.set(x - 1, 10, BONE[3]);
      q.set(x, 9, BONE[3]);
      if (i < 3) q.set(x + 1, 9, BONE[2]);
    }
  }, PROP_EDGE);
  out.push({ pix: ribs, ax: 8, ay: 15 });
  const long = new Pix(16, 16);
  layer(long, (q) => {
    q.line(3, 13, 12, 9, BONE[2]);
    q.line(4, 9, 12, 13, BONE[3]);
    for (const [x, y] of [[3, 13], [12, 9], [4, 9], [12, 13]] as const) q.rect(x - 1, y - 1, 2, 2, BONE[3]);
  }, PROP_EDGE);
  out.push({ pix: long, ax: 8, ay: 15 });
  const scatter = new Pix(16, 16);
  layer(scatter, (q) => {
    q.line(2, 12, 6, 12, BONE[2]);
    q.line(9, 10, 12, 11, BONE[3]);
    q.rect(10, 13, 3, 1, BONE[1]);
    q.set(5, 9, BONE[2]);
  }, PROP_EDGE);
  out.push({ pix: scatter, ax: 8, ay: 15 });
  return out;
}

/** A length of post-and-rail fence, east–west; `broken` sags a rail and leans a post. */
function fence(broken: boolean): Pix {
  const p = new Pix(16, 16);
  layer(p, (q) => {
    for (const x of [1, 13]) {
      const lean = broken && x === 13 ? 1 : 0;
      for (let y = 5; y < 14; y++) q.rect(x + (y < 9 ? lean : 0), y, 2, 1, y === 5 ? TIM[3] : TIM[1]);
    }
    q.rect(2, 7, 12, 1, TIM[3]);
    q.rect(2, 8, 12, 1, TIM[1]);
    if (broken) q.line(2, 10, 12, 13, TIM[2]);
    else {
      q.rect(2, 10, 12, 1, TIM[2]);
      q.rect(2, 11, 12, 1, TIM[0]);
    }
  }, PROP_EDGE);
  return p;
}

/** Fence lengths, sound and broken. */
export function fenceStamps(): Doodad[] {
  return [false, false, true].map((broken, i) => ({ pix: fence(broken), ax: 8, ay: 14, stand: true, hi: hiOf(new Pix(16, 16), (q) => fenceHi(q, broken, i)) }));
}

/** Village clutter: a broken cart, sacks and barrels, a signpost, a tattered standard. */
export function villageStamps(): { cart: Doodad; sacks: Doodad; post: Doodad; standard: Doodad } {
  const cart = new Pix(32, 20);
  layer(cart, (q) => {
    // the bed, tipped onto its broken side
    q.poly([[4, 9], [25, 7], [26, 12], [5, 14]], TIM[2]);
    for (let x = 6; x < 25; x += 4) q.line(x, 9, x + 1, 13, TIM[1]);
    q.line(4, 9, 25, 7, TIM[3]);
    // shafts resting on the ground
    q.line(25, 10, 31, 13, TIM[1]);
    q.line(25, 12, 31, 15, TIM[0]);
    // the standing wheel
    q.ellipse(9, 14, 4.5, 4.5, (_x, _y, nx, ny) => (Math.hypot(nx, ny) > 0.7 ? TIM[1] : null));
    q.line(5, 14, 13, 14, TIM[0]);
    q.line(9, 10, 9, 18, TIM[0]);
    q.set(9, 14, TIM[3]);
    // the other wheel lies flat in the grass
    q.ellipse(22, 16, 5, 2.2, (_x, _y, nx, ny) => (Math.hypot(nx, ny) > 0.6 ? TIM[2] : null));
  }, PROP_EDGE);
  // a spill of old straw
  for (const [x, y] of [[14, 13], [16, 14], [18, 13], [15, 15]] as const) cart.set(x, y, 0x7a6c44);
  const sacks = new Pix(16, 16);
  layer(sacks, (q) => {
    q.ellipse(5, 11, 3.5, 3, (_x, _y, nx, ny) => (nx + ny < -0.4 ? 0x7a6e58 : nx + ny > 0.5 ? 0x4e4638 : 0x645a48));
    q.ellipse(9, 12, 3.2, 2.6, (_x, _y, nx, ny) => (nx + ny < -0.4 ? 0x7a6e58 : nx + ny > 0.5 ? 0x4e4638 : 0x645a48));
    // a barrel behind them
    q.rect(10, 4, 5, 8, TIM[2]);
    q.rect(10, 4, 5, 1, TIM[3]);
    q.rect(10, 6, 5, 1, G4);
    q.rect(10, 10, 5, 1, G4);
    q.rect(14, 5, 1, 7, TIM[1]);
  }, PROP_EDGE);
  // the village fingerpost: a capped post, two arms pointing different roads at different heights (the lower one
  // sagging off a lost nail), each lit along its top with carved letters, packed with stones at its foot (one flat
  // board on a stick read as a T glyph)
  const post = new Pix(20, 24);
  layer(post, (q) => {
    q.stamp(0, 0, [
      '.........cc.........',
      '........cCCd........',
      '.........Pp.........',
      '.........Pp.........',
      '...TTTTTTPp.........',
      '..BkBkkBBPp.........',
      '.........Pp.........',
      '.........Pp.........',
      '.........PpTTTT.....',
      '.........PpBkBBTTT..',
      '.........Pp...BkBBt.',
      '.........Pp.........',
      '.........gp.........',
      '.........Pp.........',
      '.........Pp.........',
      '.........Pg.........',
      '.........Pp.........',
      '.........Pp.........',
      '........sPpS........',
      '.......sSPpSs.......',
      '......sSSssSSs......',
      '.....lsSSsSSsss.....',
    ], { c: 0xa08a68, C: 0x7e6848, d: 0x4e3e2c, P: 0x947a58, p: 0x5e4a36, g: 0x4e3e2c, T: 0xae9670, t: 0x8e7656, B: 0x86704f, k: 0x3e3024, u: 0x4e3e2c, s: G1, S: G2, l: L2 });
  }, PROP_EDGE);
  const standard = new Pix(16, 28);
  layer(standard, (q) => {
    q.rect(7, 2, 1, 25, TIM[1]);
    q.rect(4, 3, 8, 1, TIM[2]);
    // cloth hanging from the crossbar, frayed and torn at the foot
    for (let y = 4; y < 15; y++)
      for (let x = 4; x < 12; x++) {
        if (y > 11 && hash2(x, y, 7) < (y - 11) * 0.3) continue;
        if (x === 10 && y > 7 && y < 11) continue; // a tear
        q.set(x, y, x < 6 ? RAG[2] : x > 9 ? RAG[0] : RAG[1]);
      }
  }, PROP_EDGE);
  return { cart: { pix: cart, ax: 16, ay: 18, stand: true, hi: hiOf(new Pix(32, 20), cartHi) }, sacks: { pix: sacks, ax: 8, ay: 15, stand: true, hi: hiOf(new Pix(16, 16), sacksHi) }, post: { pix: grounded(post), ax: 9, ay: 21, stand: true, hi: hiOf(shadowOf(grounded(post)), postHi) }, standard: { pix: standard, ax: 7, ay: 26, stand: true, hi: hiOf(new Pix(16, 28), standardHi) } };
}

/** A milestone by a road: a short upright stone, notched, mossy at the foot. */
export function milestoneStamp(): Doodad {
  const p = new Pix(16, 16);
  layer(p, (q) => {
    q.rect(6, 6, 4, 8, G2);
    q.rect(6, 6, 4, 1, G1);
    q.rect(9, 7, 1, 7, G3);
    q.set(7, 9, G4);
    q.set(8, 9, G4);
    q.rect(5, 13, 6, 1, G3);
  }, PROP_EDGE);
  p.set(6, 12, L3);
  p.set(7, 13, L2);
  return { pix: p, ax: 8, ay: 14, stand: true, hi: hiOf(new Pix(16, 16), milestoneHi) };
}

/**
 * The foundations of an old building, `w`×`h` tiles: a ring of broken wall stubs (lit tops, a
 * course or two of face), gaps choked with rubble, a hearthstone and rubble inside. Anchored at the
 * middle of its south edge.
 */
export function ruinStamp(w: number, h: number, seed: number): Doodad {
  const W = w * 16,
    H = h * 16 + 6;
  const p = new Pix(W, H);
  const x0 = 3,
    y0 = 7,
    x1 = W - 4,
    y1 = H - 4;
  // wall blocks round the perimeter, every 3px, each standing 0-3px (0: fallen)
  const blocks: [number, number, number][] = [];
  for (let x = x0; x <= x1 - 2; x += 3) blocks.push([x, y0, 0], [x, y1, 0]);
  for (let y = y0 + 3; y <= y1 - 3; y += 3) blocks.push([x0, y, 1], [x1 - 2, y, 1]);
  layer(p, (q) => {
    for (const [x, y, side] of blocks) {
      const corner = (x === x0 || x >= x1 - 4) && (y === y0 || y >= y1 - 3);
      // whole runs have fallen: the height follows a slow wave round the ring, broken by single blocks
      const run = hash2(Math.floor((x + y) / 9), seed, 50);
      // (side walls run north–south: seen from above they show only their tops, and more of them is down)
      const hgt = corner ? 2 + Math.floor(hash2(x, y, seed + 57) * 3) : Math.floor(run * 4 + hash2(x + seed * 31, y, 51) * 1.6 - (side ? 3.6 : 2.8));
      if (hgt < 0) {
        // fallen: rubble spilled out of the line where the wall stood
        for (let k = 0; k < 2; k++)
          if (hash2(x + k, y + seed, 52) < 0.55) {
            const rx = x + Math.floor(hash2(x, y + k, 53) * 4) - 1,
              ry = y + Math.floor(hash2(x + k, y, 58) * 5) - 1;
            q.rect(rx, ry, 2, 1, G3);
            q.set(rx + 1, ry + 1, G4);
          }
        continue;
      }
      q.rect(x, y - hgt, 3, 2, G2); // the top course
      q.set(x, y - hgt, G1);
      q.rect(x, y - hgt + 2, 3, hgt, G4); // the face, in its own shade
      q.set(x + 2, y - hgt + 1, G3);
    }
    // what's left of the floor: a few sunk flagstones, seamed dark
    for (let i = 0; i < 2 + w; i++) {
      const fx = x0 + 4 + Math.floor(hash2(i, seed, 60) * (x1 - x0 - 10)),
        fy = y0 + 4 + Math.floor(hash2(i, seed, 61) * (y1 - y0 - 8));
      q.rect(fx, fy, 4, 3, hash2(i, seed, 62) < 0.5 ? 0x5e5a50 : 0x56524a);
      q.rect(fx, fy + 2, 4, 1, G4);
    }
    // a hearthstone and fallen blocks inside
    for (let i = 0; i < 3 + w; i++) {
      const rx = x0 + 4 + Math.floor(hash2(i, seed, 54) * (x1 - x0 - 8)),
        ry = y0 + 4 + Math.floor(hash2(i, seed, 55) * (y1 - y0 - 7));
      q.rect(rx, ry, 2, 1, G2);
      q.rect(rx, ry + 1, 2, 1, G4);
    }
  }, PROP_EDGE);
  // moss and weeds on the stones
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) if (p.has(x, y) && p.col(x, y) !== PROP_EDGE && hash2(x, y, seed + 56) < 0.12) p.set(x, y, hash2(x, y, 59) < 0.5 ? L3 : L4);
  // each standing stub throws a short shadow to the lower right
  const sh = new Pix(W, H);
  for (let y = 0; y < H - 1; y++)
    for (let x = 0; x < W - 1; x++) if (p.has(x, y) && !p.has(x + 1, y + 1)) sh.set(x + 1, y + 1, SHADOW);
  sh.blit(p, 0, 0);
  return { pix: sh, ax: W >> 1, ay: H - 3 };
}

// ---------------------------------------------------------------------------
// landmarks for the open middles of the plains (PixelTerrain.placeDecor): the Cinderwaste's fallen columns, a
// great beast's bones and its cairns; the Drowned March's tumbled field walls, peat stacks and old stone rows.
// Low like the other doodads, so a man walks over them rather than through a wall.

/** A drystone stone in a wall course: lit on its top edge, its face in shade, a dark joint after it. */
function course(q: Pix, x0: number, y: number, len: number, seed: number, rows: number, gaps: number) {
  for (let x = x0; x < x0 + len; ) {
    const w = 2 + Math.floor(hash2(x, y, seed) * 3);
    const down = hash2(x, y, seed + 1) < gaps;
    if (!down)
      for (let r = 0; r < rows; r++) {
        const top = r === 0;
        for (let i = 0; i < w - 1 && x + i < x0 + len; i++) q.set(x + i, y + r * 2, top ? (i === 0 ? G1 : G2) : G3);
        for (let i = 0; i < w - 1 && x + i < x0 + len; i++) q.set(x + i, y + r * 2 + 1, top ? G3 : G4);
      }
    else if (hash2(x, y, seed + 2) < 0.6) {
      // a stone fallen out of the course into the grass at its foot
      q.rect(x, y + rows * 2, 2, 1, G2);
      q.set(x + 1, y + rows * 2 + 1, G4);
    }
    x += w;
  }
}

/** Lengths of tumbled drystone field wall: east–west (whole, broken) and north–south (whole, broken). */
export function fieldWallStamps(): { ew: Doodad[]; ns: Doodad[] } {
  const ew = [0, 1, 2].map((k) => {
    const p = new Pix(16, 16);
    layer(p, (q) => course(q, 0, 8, 16, 700 + k * 7, 2, k === 2 ? 0.45 : 0.08), false);
    return grounded(p);
  });
  const ns = [0, 1, 2].map((k) => {
    const p = new Pix(16, 20);
    layer(p, (q) => {
      // seen from above the wall shows its top, stones end to end down the tile, and its shaded east face
      for (let y = 0; y < 18; ) {
        const h = 2 + Math.floor(hash2(k, y, 710) * 2);
        if (hash2(y, k, 711) < (k === 2 ? 0.4 : 0.08)) {
          if (hash2(y, k, 712) < 0.6) q.rect(10, y + 1, 2, 1, G3);
        } else {
          for (let r = 0; r < h - 1; r++) {
            q.set(6, y + r, r === 0 ? G1 : G2);
            q.set(7, y + r, r === 0 ? G1 : G2);
            q.set(8, y + r, G2);
            q.set(9, y + r, G4);
          }
        }
        y += h;
      }
    }, false);
    return grounded(p);
  });
  return { ew: ew.map((pix) => ({ pix, ax: 8, ay: 15 })), ns: ns.map((pix) => ({ pix, ax: 8, ay: 17 })) };
}

/** A few of each landmark, shared: one stamp per placement made each its own sprite (238 on the Cinderwaste). */
function variants(n: number, make: (seed: number) => Doodad) {
  const made = new Map<number, Doodad>();
  return (seed: number) => {
    const k = ((seed % n) + n) % n;
    let d = made.get(k);
    if (!d) made.set(k, (d = make(k)));
    return d;
  };
}

/** A cairn: stones heaped to a man's waist, and one gone over at its foot. */
export const cairnStamp = variants(4, (seed) => {
  const p = new Pix(16, 16);
  const stones: Boulder[] = [[8, 12.5, 5, 2.6, 90 + seed], [7.5, 9.5, 3.8, 2.2, 91 + seed], [8.5, 7, 2.8, 1.8, 92 + seed], [13, 13.6, 2, 1.4, 93 + seed]];
  rockHeap(p, stones, 0.06, PROP_EDGE, true);
  const pix = grounded(p);
  return { pix, ax: 8, ay: 15, stand: true, hi: stonesHi(pix, stones, { bias: 0.06 }) };
});

/** A fallen column of weathered sandstone: its drums lying where they rolled, fluted and rounded, and the stump of its base. */
export function pillarStamp(seed: number): Doodad {
  const p = new Pix(48, 18);
  const SS = [0x4a3e32, 0x66574a, 0x84725e, 0xa08c74, 0xb8a488];
  layer(p, (q) => {
    // the base, still standing a hand high: a squat round stump, its broken top lit
    q.ellipse(7, 12, 5, 4, (_x, _y, nx, ny) => (ny < -0.45 ? SS[3] : nx > 0.5 ? SS[1] : SS[2]));
    q.ellipse(7, 9.5, 4.5, 2, (_x, _y, nx, ny) => (nx + ny < -0.3 ? SS[4] : SS[3]));
    q.set(6, 9, SS[1]);
    // the drums: each a short cylinder on its side, round in section (lit along the top, shaded beneath), its
    // broken face showing at the near end, a little apart and askew
    let x = 15;
    for (let i = 0; i < 3 && x < 42; i++) {
      const len = 7 + Math.floor(hash2(i, seed, 81) * 4),
        cy = 11 + Math.floor(hash2(i, seed, 82) * 3) - 1;
      for (let xx = x; xx < x + len; xx++)
        for (let dy = -3; dy <= 3; dy++) {
          const t = dy / 3.4;
          const c = t < -0.6 ? SS[4] : t < -0.1 ? SS[3] : t < 0.5 ? SS[2] : SS[1];
          q.set(xx, cy + dy, (xx - x + i) % 3 === 0 && Math.abs(dy) < 3 ? SS[Math.max(0, SS.indexOf(c) - 1)] : c);
        }
      q.ellipse(x + len, cy, 1.6, 3.2, (_x, _y, nx, ny) => (nx + ny < 0 ? SS[3] : SS[2]));
      x += len + 3 + Math.floor(hash2(i, seed, 83) * 3);
    }
  }, PROP_EDGE);
  return { pix: grounded(p), ax: 8, ay: 15 };
}

/** A great beast's bones bleaching on the plain: its spine half sunk, ribs arching out of the dust, the skull. */
export function beastBonesStamp(): Doodad {
  const p = new Pix(60, 30);
  layer(p, (q) => {
    // the spine, a curve of knuckled vertebrae
    for (let x = 6; x < 52; x += 3) {
      const y = 22 + Math.round(Math.sin(x * 0.07) * 1.5);
      q.rect(x, y, 2, 2, BONE[2]);
      q.set(x, y, BONE[3]);
      q.set(x + 2, y + 1, BONE[1]);
    }
    // ribs: arcs rising from the spine, the near ones taller, each lit on its upper edge
    for (let i = 0; i < 6; i++) {
      const bx = 14 + i * 5,
        h = 11 - Math.abs(i - 2) * 1.5;
      for (let t = 0; t <= 1; t += 0.06) {
        const x = Math.round(bx + Math.sin(t * Math.PI * 0.9) * 5),
          y = Math.round(22 - Math.sin(t * Math.PI) * h);
        q.set(x, y, t < 0.5 ? BONE[3] : BONE[2]);
        q.set(x, y + 1, BONE[1]);
      }
    }
    // the skull at the head end, long-jawed, an eye socket dark
    q.ellipse(52, 21, 6, 3.5, (_x, _y, nx, ny) => (ny < -0.3 ? BONE[3] : nx + ny > 0.6 ? BONE[1] : BONE[2]));
    q.rect(54, 22, 5, 2, BONE[2]);
    q.set(51, 20, BONE[0]);
    q.set(52, 20, BONE[0]);
    q.rect(55, 24, 3, 1, BONE[1]);
    // the tail's end trailing off
    q.line(1, 24, 6, 23, BONE[1]);
  }, PROP_EDGE);
  return { pix: grounded(p), ax: 30, ay: 27 };
}

/** Cut peat stacked to dry: dark bricks in a low ridge, the top course lit. */
const PEAT = [0x221a12, 0x30251a, 0x403224, 0x524030];
export const peatStackStamp = variants(4, (seed) => {
  const p = new Pix(16, 16);
  const n = 3 + Math.floor(hash2(seed, 1, 85) * 2);
  layer(p, (q) => {
    for (let i = 0; i < n; i++) {
      const x = 2 + i * 3,
        y = 10 - (i % 2);
      q.rect(x, y, 3, 2, PEAT[3]);
      q.rect(x, y + 2, 3, 2, PEAT[1]);
      q.set(x + 2, y + 1, PEAT[2]);
    }
    q.rect(4, 7, 3, 2, PEAT[3]);
    q.rect(4, 9, 3, 1, PEAT[2]);
  }, PROP_EDGE);
  const pix = grounded(p);
  return { pix, ax: 8, ay: 15, stand: true, hi: hiOf(shadowOf(pix), (q) => peatHi(q, n, seed)) };
});

/**
 * A boardwalk across a wet patch of the fen, a tile of it running east–west: grey old planks laid across, each its own
 * length and a finger apart, the odd one gone, a runner's end showing dark in the gaps. Flat on the water: no ink round
 * it, only the planks' shaded ends (rails along both edges read as a fence fallen flat).
 */
export function boardwalkStamps(): Doodad[] {
  const PL = [0x2e2a24, 0x4a4238, 0x625848, 0x7a6e5a];
  return [1, 2, 3].map((seed) => {
    const p = new Pix(16, 16);
    for (let x = 0; x < 16; x += 3) {
      if (hash2(x, seed, 91) < 0.1) continue;
      const top = 6 + (hash2(x, seed, 92) < 0.4 ? 1 : 0),
        bot = 12 - (hash2(x, seed, 93) < 0.4 ? 1 : 0);
      p.rect(x, top, 2, bot - top + 1, PL[2]);
      p.rect(x, top, 2, 1, PL[3]);
      p.rect(x, bot, 2, 1, PL[1]);
      if (hash2(x, seed, 94) < 0.5) p.set(x + 1, top + 2 + Math.floor(hash2(x, seed, 95) * 3), PL[1]);
      // the runners under it, glimpsed in the gap beside each plank
      p.set(x + 2, 8, PL[0]);
      p.set(x + 2, 11, PL[0]);
    }
    return { pix: p, ax: 8, ay: 15 };
  });
}

/** An old stone row: a few low weathered stones, leaning, lichen on their lit sides. */
export const stoneRowStamp = variants(4, (seed) => {
  const p = new Pix(48, 18);
  const stones: Boulder[] = [];
  for (let i = 0; i < 4; i++) {
    const x = 6 + i * 11 + Math.floor(hash2(i, seed, 87) * 4),
      ry = 3 + hash2(i, seed, 88) * 2.2;
    stones.push([x, 15 - ry, 2.6 + hash2(i, seed, 89) * 1.2, ry, 94 + i + seed * 5]);
  }
  rockHeap(p, stones, 0.06, PROP_EDGE, true);
  const mosses = stones.map(([x, y]): [number, number, number] => [Math.round(x) - 2, Math.round(y) - 1, 2]);
  for (const m of mosses) moss(p, ...m);
  const pix = grounded(p);
  return { pix, ax: 24, ay: 16, stand: true, hi: stonesHi(pix, stones, { bias: 0.06, mosses }) };
});

/**
 * The spoil round a gold vein, stamped on the ground past its footprint (PixelTerrain): mounds of broken rock tipped
 * against its flanks, rising toward the outcrop, and scree spilt at its front corners, all flecked with gold, none of
 * it inked: it lies in the ground rather than on it. Ground under the units, so the vein spreads wider than its tiles
 * at no cost to the sim. Each stands on its bottom row, anchored at the edge it leans on the outcrop with (`west` at
 * its right). Without `gold`, a worked-out vein's: the same heaps, dull.
 */
export function spoilStamps(gold = true): { west: Doodad; east: Doodad; scree: Doodad[] } {
  // a heap of rubble with no outline: a solid core of broken rock lit on its upper left, its rim breaking up into loose
  // stones and gravel over the ground, thinner the further from the outcrop (an inked heap on a ruled foot read as a
  // decal stuck on the grass). `ax` is its edge against the outcrop.
  const heap = (w: number, h: number, mounds: [number, number, number, number][], seed: number, ax: number): Doodad => {
    const p = new Pix(w, h);
    const solid = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        // how deep inside the heap (1 at a mound's heart, 0 at its rim), and the facing there; below a mound's foot
        // the rubble spills on a few pixels, further in tongues
        let t = -9,
          fx = 0,
          fy = 0;
        for (const [cx, by, rx, ry] of mounds) {
          const nx = (x - cx) / rx,
            ny = y <= by ? (y - by) / ry : (y - by) / (1.5 + hash2(x >> 1, 5, seed) * 3);
          const k = 1 - Math.hypot(nx, ny);
          if (k > t) (t = k), (fx = nx), (fy = ny);
        }
        const out = ax > w / 2 ? 1 - x / w : x / w;
        const n = hash2(x, y, seed);
        if (t > 0.04 + out * 0.12 + (n - 0.5) * 0.12) {
          solid[y * w + x] = 1;
          const v = -fx * 0.6 - fy * 0.8 + (hash2(x >> 1, y, seed + 1) - 0.5) * 0.9;
          p.set(x, y, ROCK[v > 0.6 ? 5 : v > 0.15 ? 4 : v > -0.3 ? 3 : 2]);
        } else if (t > -0.22 && n < ((t + 0.22) / 0.3) * (0.32 - out * 0.14)) {
          // a loose stone: its lit top, its shadow under it
          p.set(x, y, hash2(x, y, seed + 2) < 0.5 ? ROCK[4] : ROCK[3]);
          if (y + 1 < h && !p.has(x, y + 1) && hash2(x, y, seed + 3) < 0.5) p.set(x, y + 1, ROCK[2]);
        }
      }
    // the core's shaded rim: its lower and right edges a step darker, so the heap keeps its form without ink
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!solid[y * w + x]) continue;
        const open = (dx: number, dy: number) => x + dx < 0 || x + dx >= w || y + dy >= h || !solid[(y + dy) * w + x + dx];
        if (open(0, 1) || open(1, 0)) p.set(x, y, ROCK[Math.max(2, ROCK.indexOf(p.col(x, y)) - 1)]);
      }
    if (gold)
      for (let y = 1; y < h - 1; y++)
        for (let x = 1; x < w - 1; x++) {
          const v = hash2(x, y, seed + 9);
          if (!solid[y * w + x] || !solid[(y - 1) * w + x] || v >= 0.03) continue;
          // a nugget: lit top, dark gold under it; one in three a glint
          p.set(x, y, v < 0.01 ? ORE[4] : ORE[3]);
          if (v < 0.015 && solid[y * w + x + 1]) p.set(x + 1, y, ORE[2]);
          if (solid[(y + 1) * w + x]) p.set(x, y + 1, ORE[1]);
        }
    return { pix: p, ax, ay: h - 1 };
  };
  const west = heap(38, 32, [[26, 27, 12, 18], [28, 14, 9, 8], [12, 28, 10, 8], [4, 28, 4, 3]], 470, 37);
  const east = heap(38, 32, [[12, 27, 12, 17], [10, 14, 9, 8], [26, 28, 10, 8], [34, 28, 4, 3]], 475, 0);
  // scree: chips of the outcrop's stone fanned out over the ground, a fleck of gold among them
  const scree = [0, 1].map((k) => {
    const p = new Pix(24, 12);
    for (let i = 0; i < 9; i++) {
      const x = 2 + Math.floor(hash2(i, k, 490) * 19),
        y = 3 + Math.floor(hash2(i, k, 491) * 7),
        w = 2 + Math.floor(hash2(i, k, 492) * 2);
      p.rect(x, y, w, 1, ROCK[i % 3 ? 4 : 5]);
      p.rect(x, y + 1, w - 1, 1, ROCK[2]);
    }
    if (gold) {
      p.set(6 + k * 9, 6, ORE[3]);
      p.set(6 + k * 9, 7, ORE[1]);
    }
    return { pix: p, ax: 12, ay: 11 };
  });
  return { west, east, scree };
}

/**
 * Bocage (the Tithefields): one tile of a low earth bank, turfed, a tangle of thorn along its crest, lit on its upper
 * left. `open` says which sides have no bank beside them (1 north, 2 east, 4 south, 8 west): those fall away as bare
 * earth, so a run of tiles reads as one bank whichever way it goes. Code-drawn until the art comes.
 */
export function bankStamp(open: number, seed: number): Doodad {
  // (a step darker than the fields round it, no more: darker still, a bank read as a black slab)
  const TURF = [0x4e5226, 0x60662e, 0x737836, 0x868a40];
  const EARTH = [0x4a3a28, 0x5e4a32, 0x74603e];
  const THORN = [0x262a16, 0x343a1e, 0x46502a];
  const n = open & 1,
    e = open & 2,
    so = open & 4,
    w = open & 8;
  const p = new Pix(16, 16);
  // the crest runs along the bank: north-south where it goes on both north and south, east-west where it goes on both
  // ways across; at an end or a corner, a knot of it (a bank two tiles wide goes on to one side as well: no crest that way)
  const ns = !n && !so,
    ew = !e && !w;
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      // rounded where two open sides meet
      if ((n && w && x + y < 3) || (n && e && 15 - x + y < 3) || (so && w && x + 15 - y < 3) || (so && e && 30 - x - y < 3)) continue;
      // the flanks: the open sides fall away as bare earth, lit to the north and west, in shade to the south and east
      const fl = w && x < 3 ? 2 : n && y < 2 ? 2 : e && x > 12 ? 0 : so && y > 12 ? 0 : -1;
      if (fl >= 0) {
        p.set(x, y, EARTH[hash2(x + seed * 16, y, 79) < 0.25 ? Math.max(0, fl - 1) : fl]);
        continue;
      }
      // turf, lit toward its upper left, with a little grain
      const lit = (w ? (8 - x) / 16 : 0) + (n ? (8 - y) / 16 : 0) - (e ? (x - 8) / 16 : 0) - (so ? (y - 8) / 16 : 0);
      // (tussocks: grain in pairs of pixels, so the turf reads as grass and not as dressed stone)
      const k = Math.max(0, Math.min(3, Math.round(1.6 + lit * 3 + (hash2((x >> 1) + seed * 8, y, 80) - 0.5) * 2)));
      p.set(x, y, TURF[k]);
    }
  // the thorn along the crest, on the middle of the bank (a bank two tiles wide: on the edge the two share), a few
  // faded hips in it
  const cx = w && !e ? 15.5 : e && !w ? -0.5 : 7.5,
    cy = n && !so ? 15.5 : so && !n ? -0.5 : 7.5;
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const d = ns && ew ? Math.min(Math.abs(x - cx), Math.abs(y - cy)) : ns ? Math.abs(x - cx) : ew ? Math.abs(y - cy) : Math.hypot(x - cx, y - cy) - 2;
      // the hedge in clumps (a 2-pixel hash), lit on its upper left
      const clump = hash2((x >> 1) + seed * 8, y >> 1, 81);
      if (d < 3.5 && p.has(x, y) && clump < 0.78 - d * 0.2) p.set(x, y, THORN[x < cx && hash2(x, y, 82) < 0.5 ? 2 : hash2(x, y + seed * 16, 82) < 0.5 ? 0 : 1]);
    }
  if (hash2(seed, open, 83) < 0.6) p.set(5 + Math.floor(hash2(seed, open, 84) * 6), 5 + Math.floor(hash2(seed, open, 85) * 6), 0x5e3022);
  return { pix: p, ax: 0, ay: 0 };
}

/**
 * An old shell crater (the Tithefields' fields): a shallow scorched dish in a ring of thrown-up earth, lit on its
 * upper left, a clod or two kicked out past the rim. About three tiles across. Code-drawn until the art comes.
 */
export function craterStamp(): Doodad {
  const p = new Pix(48, 34);
  const RIM = [0x5a4630, 0x725a3c, 0x8a7048, 0xa08656];
  // (scorched earth, not a hole: a near-black dish read as a pit to fall in)
  const PIT = [0x5e4e3a, 0x6e5c44, 0x7e6a4e];
  p.ellipse(24, 17, 22, 15, (x, y, nx, ny) => {
    const r = nx * nx + ny * ny;
    if (r < 0.5) {
      // the dish: darkest at its middle, its far (lower) side catching some light
      const k = r < 0.15 ? 0 : ny > 0.3 ? 2 : 1;
      return hash2(x >> 1, y >> 1, 75) < 0.15 ? PIT[Math.min(2, k + 1)] : PIT[k];
    }
    // the rim: thrown earth, lit on the far side of the dish's upper left, ragged at its outer edge
    if (r > 0.85 && hash2(x, y, 76) < (r - 0.85) * 5) return null;
    const lit = -nx * 0.6 - ny * 0.8;
    return RIM[lit < -0.3 ? 3 : lit < 0.2 ? 2 : lit < 0.6 ? 1 : 0];
  });
  for (const [x, y] of [[4, 26], [43, 9], [40, 30], [8, 6]] as const) {
    p.rect(x, y, 2, 1, RIM[1]);
    p.set(x, y, RIM[2]);
  }
  return { pix: p, ax: 24, ay: 17 };
}

// ---------------------------------------------------------------------------
// stumps and logs at HI

/** Bark, dark to lit, at HI: the 1× steps with one between each. */
const BARK_HI = [PROP_EDGE, MUD, 0x342a20, BARK, 0x4c3e2e, W3, 0x66563f];
/** A cut face's wood, ring to ring, lit to shaded. */
const FACE_HI = [W1, 0x7c6e56, W2, 0x625440, W3];

/** Ink one texel round whatever `q` holds that `inside` says is the prop's, two texels deep along its foot and right. */
function rimHi(q: Pix, inside: (x: number, y: number) => boolean) {
  const edge: number[] = [];
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      if (inside(x, y)) continue;
      if (inside(x + 1, y) || inside(x - 1, y) || inside(x, y + 1) || inside(x, y - 1) || inside(x - 2, y) || inside(x, y - 2)) edge.push(x, y);
    }
  // (only where it meets the ground below or to the right is it two deep; above and to the left, one)
  for (let i = 0; i < edge.length; i += 2) {
    const x = edge[i],
      y = edge[i + 1];
    const near = inside(x + 1, y) || inside(x - 1, y) || inside(x, y + 1) || inside(x, y - 1);
    if (near || inside(x - 2, y) || inside(x, y - 2)) q.set(x, y, PROP_EDGE);
  }
}

/** A cut stump at HI: furrowed bark lit on its left, a cut face of rings with a lit back rim, roots tapering out. */
function stumpHi(q: Pix, s: (typeof STUMPS)[number]) {
  const D = HI,
    top = (15 - s.h) * D,
    X0 = s.x0 * D,
    X1 = (s.x0 + s.w) * D,
    cx = (X0 + X1) / 2,
    rx = (X1 - X0) / 2,
    faceY = top + D * 1.2,
    ry = D * 1.15,
    foot = 15 * D;
  const body = new Uint8Array(q.w * q.h);
  // the trunk: a column a little wider at the foot, its edges wandering a texel
  for (let Y = Math.floor(faceY); Y < foot; Y++) {
    const flare = ((Y - faceY) / (foot - faceY)) ** 3 * D * 0.6;
    for (let X = 0; X < q.w; X++) {
      const wob = (hash2(Math.floor(Y / 3), X < cx ? 0 : 1, 501) - 0.5) * 1.6;
      if (Math.abs(X + 0.5 - cx) > rx + flare + wob) continue;
      body[Y * q.w + X] = 1;
      const u = (X + 0.5 - (cx - rx - flare)) / (2 * (rx + flare));
      // furrows: dark runs down the bark, broken and wavering
      const run = hash2(Math.floor((X + Math.sin(Y * 0.35 + X) * 0.8) / 2), Math.floor(Y / 5), 502);
      let k = u < 0.18 ? 5 : u < 0.35 ? 4 : u < 0.7 ? 3 : u < 0.88 ? 2 : 1;
      if (run < 0.3) k -= 2;
      else if (run > 0.85 && u < 0.6) k += 1;
      if (Y > foot - D) k = Math.min(k, 2);
      q.set(X, Y, BARK_HI[Math.max(1, Math.min(6, k))]);
    }
  }
  // roots: wedges along the ground, tapering, lit on top
  for (const [side, len] of s.roots) {
    const from = side < 0 ? X0 + D : X1 - D,
      to = side < 0 ? X0 - len * D : X1 + len * D;
    const n = Math.abs(to - from);
    for (let i = 0; i <= n; i++) {
      const X = Math.round(from + Math.sign(to - from) * i),
        t = i / n,
        h = Math.max(1, Math.round((1 - t) * D * 1.4));
      for (let j = 0; j < h; j++) {
        const Y = foot - 1 - j + Math.round(t * 2);
        if (Y >= q.h) continue;
        body[Y * q.w + X] = 1;
        q.set(X, Y, j === h - 1 ? BARK_HI[4] : j === 0 ? BARK_HI[1] : BARK_HI[2]);
      }
    }
  }
  // the cut face: rings round the heart, lit along its back rim, the front lip in shade
  for (let Y = Math.floor(faceY - ry - 1); Y <= Math.ceil(faceY + ry + 1); Y++)
    for (let X = Math.floor(cx - rx - 1); X <= Math.ceil(cx + rx + 1); X++) {
      const nx = (X + 0.5 - cx) / rx,
        ny = (Y + 0.5 - faceY) / ry,
        d = Math.hypot(nx, ny);
      if (d > 1) continue;
      body[Y * q.w + X] = 1;
      if (d > 0.82) q.set(X, Y, ny < 0.1 ? FACE_HI[0] : BARK_HI[2]);
      else {
        const ring = Math.floor(d * 5 + hash2(X, Y, 503) * 0.35) % 2;
        const lit = nx + ny < -0.3;
        q.set(X, Y, d < 0.14 ? FACE_HI[4] : ring ? FACE_HI[lit ? 1 : 3] : FACE_HI[lit ? 0 : 2]);
      }
    }
  // a split down the face from the heart
  for (let i = 0; i < rx * 0.7; i++) q.set(Math.round(cx + i * 0.8), Math.round(faceY + i * 0.25), FACE_HI[4]);
  if (s.splinter) {
    // a torn shard standing up off the right of the face, lit on its left
    const sx = X1 - D * 2;
    for (let Y = top - D * 2; Y < faceY; Y++) {
      const w = Math.max(1, Math.round(((Y - (top - D * 2)) / (faceY - top + D * 2)) * D * 1.5));
      for (let i = 0; i < w; i++) {
        body[Y * q.w + sx + i] = 1;
        q.set(sx + i, Y, i === 0 ? FACE_HI[0] : i === w - 1 ? BARK_HI[2] : BARK_HI[4]);
      }
    }
  }
  if (s.shoot)
    // a green shoot off the side, two leaves
    for (const [x, y, c] of [[48, 44, L3], [49, 43, L3], [50, 42, L2], [51, 41, L2], [52, 40, L1], [49, 41, L2], [48, 40, L1], [53, 42, L2], [54, 41, L1], [51, 42, L3]] as const) {
      body[y * q.w + x] = 1;
      q.set(x, y, c);
    }
  rimHi(q, (x, y) => x >= 0 && y >= 0 && x < q.w && y < q.h && body[y * q.w + x] === 1);
}

/** A fallen log at HI: a mossy trunk on its side, bark ridged along it, its cut end showing the rings. */
function logHi(q: Pix, [len, seed]: [number, number]) {
  const D = HI,
    x0 = (8 - (len >> 1)) * D,
    x1 = x0 + len * D,
    y0 = 10 * D,
    y1 = 14 * D,
    cy = (y0 + y1) / 2,
    r = (y1 - y0) / 2;
  const body = new Uint8Array(q.w * q.h);
  for (let Y = y0 - 1; Y <= y1; Y++)
    for (let X = x0; X < x1; X++) {
      // a round section: lit along its top, its underside in shade; the far end tapering a texel
      const v = (Y + 0.5 - cy) / (r - (X < x0 + 2 ? 1 : 0));
      if (Math.abs(v) > 1) continue;
      body[Y * q.w + X] = 1;
      const ridge = hash2(Math.floor((X + Math.sin(Y * 1.7) * 1.5) / 6), Y, 510 + seed);
      let k = v < -0.6 ? 5 : v < -0.2 ? 4 : v < 0.4 ? 3 : v < 0.75 ? 2 : 1;
      if (ridge < 0.25) k -= 1;
      q.set(X, Y, BARK_HI[Math.max(1, k)]);
      // moss lying along the top
      if (v < -0.45 && hash2(Math.floor(X / 3), Math.floor(Y / 2), 520 + seed) < 0.38) q.set(X, Y, v < -0.75 ? L2 : L3);
    }
  // the cut end: an ellipse of rings at the right
  const ex = x1,
    erx = D * 1.1;
  for (let Y = y0 - 1; Y <= y1; Y++)
    for (let X = ex - D * 2; X <= ex + D * 2; X++) {
      const nx = (X + 0.5 - ex) / erx,
        ny = (Y + 0.5 - cy) / r,
        d = Math.hypot(nx, ny);
      if (d > 1) continue;
      body[Y * q.w + X] = 1;
      q.set(X, Y, d > 0.8 ? BARK_HI[2] : d < 0.18 ? FACE_HI[4] : Math.floor(d * 4) % 2 ? FACE_HI[nx + ny < 0 ? 1 : 3] : FACE_HI[nx + ny < 0 ? 0 : 2]);
    }
  rimHi(q, (x, y) => x >= 0 && y >= 0 && x < q.w && y < q.h && body[y * q.w + x] === 1);
}

/**
 * A length of fence at HI: two rough-hewn posts, split rails pegged to them, grain running along each, the tops
 * weathered pale. Broken, its far post leans and the lower rail hangs to the ground.
 */
function fenceHi(q: Pix, broken: boolean, seed: number) {
  const D = HI;
  const body = new Uint8Array(q.w * q.h);
  const wood = (X: number, Y: number, along: number, across: number, lit: number) => {
    // grain: runs along the timber, a step darker in streaks, a knot now and then
    const g = hash2(Math.floor(across), Math.floor(along / 5), 530 + seed);
    let k = lit + (g < 0.3 ? -1 : g > 0.9 ? 1 : 0);
    if (hash2(Math.floor(along / 3), Math.floor(across), 531 + seed) < 0.04) k = 0;
    body[Y * q.w + X] = 1;
    q.set(X, Y, TIM[Math.max(0, Math.min(3, k))]);
  };
  // the posts: 7 texels wide, lit on the left, a pale weathered top
  for (const px of [1, 13]) {
    const lean = broken && px === 13;
    for (let Y = 5 * D; Y < 14 * D; Y++) {
      const off = lean ? Math.round(((9 * D - Y) / (4 * D)) * D * 0.9) : 0;
      if (lean && Y < 5 * D + 2) continue;
      for (let i = 0; i < 7; i++) {
        const X = px * D + 1 + i + Math.max(0, off);
        wood(X, Y, Y, i, Y < 5 * D + 2 ? 3 : i < 2 ? 2 : i > 5 ? 0 : 1);
      }
    }
  }
  // the rails, split boards a little uneven, their top edge catching the light
  const rail = (y0: number, y1: number, X0: number, X1: number) => {
    for (let X = X0; X < X1; X++) {
      const sag = Math.round(Math.sin(((X - X0) / (X1 - X0)) * Math.PI) * 1.2);
      for (let Y = Math.round(y0) + sag; Y < Math.round(y1) + sag; Y++) wood(X, Y, X, Y - sag, Y === Math.round(y0) + sag ? 3 : Y >= Math.round(y1) + sag - 2 ? 0 : 1);
    }
  };
  rail(7 * D, 9 * D - 1, 2 * D, 14 * D);
  if (!broken) rail(10 * D + 1, 12 * D - 1, 2 * D, 14 * D);
  else
    // fallen from one peg: a board from the near post's rail down to the grass by the far one
    for (let X = 2 * D; X < 13 * D; X++) {
      const t = (X - 2 * D) / (11 * D),
        y = 10 * D + t * 3.2 * D;
      for (let Y = Math.round(y); Y < Math.round(y) + 6; Y++) wood(X, Y, X, Y - y, Y === Math.round(y) ? 3 : Y > Math.round(y) + 3 ? 0 : 1);
    }
  // pegs where the rails meet the posts
  for (const px of [1, 13]) for (const ry of broken ? [7] : [7, 10]) q.set(px * D + 3, ry * D + 3, TIM[0]);
  rimHi(q, (x, y) => x >= 0 && y >= 0 && x < q.w && y < q.h && body[y * q.w + x] === 1);
}

/** Sackcloth, dark to lit, and a barrel's staves and iron. */
const SACK = [0x3e372c, 0x4e4638, 0x645a48, 0x7a6e58, 0x8e8268];
const IRON = [0x2a2826, 0x46443f];

/**
 * A village's sacks at HI: two grain sacks slumped against a barrel, lumpy, tied at the neck, the weave showing on
 * their lit sides; the barrel's staves bowed between two iron hoops. (At 1× the three ran into one grey boot.)
 */
function sacksHi(q: Pix) {
  const D = HI;
  const body = new Uint8Array(q.w * q.h);
  const own = (X: number, Y: number, c: number) => {
    if (X < 0 || Y < 0 || X >= q.w || Y >= q.h) return;
    body[Y * q.w + X] = 1;
    q.set(X, Y, c);
  };
  // the barrel first, behind: staves lit on the left, bowed, two hoops, the lid's rim
  const bx = 10 * D,
    bw = 5 * D,
    by0 = 4 * D,
    by1 = 12 * D;
  for (let Y = by0; Y < by1; Y++) {
    const t = (Y - by0) / (by1 - by0),
      bow = Math.round(Math.sin(t * Math.PI) * 1.5);
    for (let X = bx - bow; X < bx + bw + bow; X++) {
      const u = (X - bx + bow) / (bw + 2 * bow);
      const stave = (X - bx + 40) % 5 === 0;
      let c = u < 0.25 ? TIM[3] : u < 0.6 ? TIM[2] : u < 0.85 ? TIM[1] : TIM[0];
      if (stave) c = TIM[Math.max(0, TIM.indexOf(c) - 1)];
      if (Math.abs(Y - (by0 + 2.2 * D)) < 2 || Math.abs(Y - (by1 - 1.6 * D)) < 2) c = u < 0.35 ? IRON[1] : IRON[0];
      own(X, Y, c);
    }
  }
  for (let X = bx + 1; X < bx + bw - 1; X++) own(X, by0, X < bx + 4 ? TIM[3] : TIM[2]);
  // a sack: a lumpy bag on its base, its neck gathered and tied, the cloth's weave on its lit side
  const sack = (cx: number, cy: number, rx: number, ry: number, lean: number, seed: number) => {
    for (let Y = Math.floor(cy - ry - D); Y <= Math.ceil(cy + ry); Y++)
      for (let X = Math.floor(cx - rx - 2); X <= Math.ceil(cx + rx + 2); X++) {
        const ny = (Y + 0.5 - cy) / ry;
        // wider low down where the grain settles, a slump to one side
        const w = rx * (ny > 0 ? 1.05 : 0.78 + 0.22 * Math.max(0, 1 + ny)) + (hash2(Math.floor(Y / 3), 0, seed) - 0.5) * 1.4;
        const nx = (X + 0.5 - cx - lean * ny * -2) / w;
        if (nx * nx + (ny > 0 ? ny * ny : ny * ny * 0.85) > 1) continue;
        const v = -nx * 0.7 - ny * 0.6 + (hash2(X, Y, seed) - 0.5) * 0.25;
        let k = v > 0.55 ? 4 : v > 0.15 ? 3 : v > -0.35 ? 2 : 1;
        // the weave: a fine cross-hatch on the lit cloth, a crease or two running down
        if (k >= 3 && (X + Y) % 3 === 0) k--;
        if (Math.abs(nx - 0.15 + ny * 0.3) < 0.06 && ny > -0.4) k = Math.max(1, k - 1);
        own(X, Y, SACK[k]);
      }
    // the neck: gathered cloth over a cord
    const ny0 = Math.round(cy - ry);
    for (let i = -3; i <= 3; i++) own(Math.round(cx) + i, ny0 + (Math.abs(i) > 2 ? 1 : 0), i < 0 ? SACK[3] : SACK[2]);
    for (let i = -2; i <= 2; i++) own(Math.round(cx) + i, ny0 - 1, i < 0 ? SACK[4] : SACK[3]);
    for (let i = -1; i <= 1; i++) own(Math.round(cx) + i, ny0 - 2, SACK[3]);
    for (let i = -2; i <= 2; i++) own(Math.round(cx) + i, ny0 + 1, 0x2e261c);
  };
  sack(5 * D, 11.2 * D, 3.3 * D, 3 * D, 0.3, 541);
  sack(9.2 * D, 12.2 * D, 3 * D, 2.6 * D, -0.2, 542);
  rimHi(q, (x, y) => x >= 0 && y >= 0 && x < q.w && y < q.h && body[y * q.w + x] === 1);
}

/** The village's standard at HI: a pole and crossbar, the cloth hanging in folds, frayed and torn at its foot. */
function standardHi(q: Pix) {
  const D = HI;
  const body = new Uint8Array(q.w * q.h);
  const own = (X: number, Y: number, c: number) => {
    body[Y * q.w + X] = 1;
    q.set(X, Y, c);
  };
  // the pole, lit on its left, a finial on top
  for (let Y = 2 * D - 3; Y < 27 * D; Y++) for (let i = 0; i < 3; i++) own(7 * D + 1 + i, Y, i === 0 ? TIM[2] : i === 1 ? TIM[1] : TIM[0]);
  for (const [dx, dy] of [[1, -5], [2, -5], [0, -4], [1, -4], [2, -4], [3, -4], [1, -6]]) own(7 * D + 1 + dx, 2 * D + dy, dy < -4 ? TIM[3] : TIM[2]);
  // the crossbar
  for (let X = 4 * D - 1; X < 12 * D + 1; X++) for (let j = 0; j < 3; j++) own(X, 3 * D + j, j === 0 ? TIM[3] : j === 1 ? TIM[2] : TIM[0]);
  // the cloth: folds running down it (lit, mid, shade in turn), its hem frayed into tails, a tear
  for (let Y = 3 * D + 3; Y < 15 * D; Y++)
    for (let X = 4 * D; X < 12 * D; X++) {
      const fray = Y - 11 * D;
      if (fray > 0 && hash2(Math.floor(X / 2), 0, 551) * 4 * D < fray * 1.3) continue;
      if (Math.abs(X - 10 * D - 1) < 2 && Y > 7 * D && Y < 10.5 * D) continue;
      const fold = Math.sin((X - 4 * D) * 0.55 + Y * 0.05);
      const k = fold > 0.55 ? 2 : fold > -0.35 ? 1 : 0;
      own(X, Y, RAG[Math.min(2, k + (X < 6 * D ? 1 : 0))]);
    }
  rimHi(q, (x, y) => x >= 0 && y >= 0 && x < q.w && y < q.h && body[y * q.w + x] === 1);
}

/** Lichen on lit stone: pale grey-green and a rust-grey, in small patches. */
const LICHEN = [0x7e8268, 0x949a7c, 0x8a7e66];
/** Snow lying on a stone's top: its shaded lip a cold grey, lit white. */
const SNOW_HI = [0x9aa2aa, 0xc4cace, 0xe2e6e8, 0xf2f4f4];

/**
 * A heap of stones at HI, from the same stones its 1× stamp draws (`under`'s cast shadow kept beneath): rockHeap at
 * this density, a touch darker (at this grain the lit faces spread and the stones read pale and soft), then the grain a
 * stone has close up, lichen on the lit faces (thick where its stamp grows moss: a moss cushion toned for a field
 * stone read as a dark lid), the ink kept only on the dark underside, and grass over the foot; under `snow`, a cap of
 * it on every top instead.
 */
function stonesHi(under: Pix, stones: Boulder[], o: { mossAt?: [number, number, number]; mosses?: [number, number, number][]; bias?: number; snow?: boolean } = {}) {
  const { bias = 0.08, snow = false } = o;
  const mosses = o.mosses ?? (o.mossAt ? [o.mossAt] : []);
  const shadow = new Pix(under.w, under.h);
  for (let i = 0; i < under.px.length; i++) if ((under.px[i] & 0xffffff) === SHADOW) shadow.px[i] = under.px[i];
  return hiOf(shadow, (q) => {
    const D = HI;
    const r = new Pix(q.w, q.h);
    rockHeap(r, stones.map(([x, y, rx, ry, seed]) => [x * D, y * D, rx * D, ry * D, seed] as Boulder), bias - 0.1, PROP_EDGE, true, D);
    const rock = (x: number, y: number) => r.has(x, y) && r.col(x, y) !== PROP_EDGE;
    const mossy = (x: number, y: number) => mosses.some(([mx, my, mw]) => x >= mx * D && x < (mx + mw) * D && y >= (my - 2) * D && y < (my + 3) * D);
    const out = r.clone();
    for (let y = 0; y < r.h; y++)
      for (let x = 0; x < r.w; x++) {
        if (!r.has(x, y)) continue;
        const c = r.col(x, y);
        if (c === PROP_EDGE) {
          // the ink stays only on the dark underside: along the lit top and left it takes the stone's own colour
          const inner = rock(x, y + 1) ? r.col(x, y + 1) : rock(x + 1, y) ? r.col(x + 1, y) : -1;
          if ((!r.has(x, y - 1) || !r.has(x - 1, y)) && inner >= 0) out.set(x, y, inner);
          continue;
        }
        const t = ROCK.indexOf(c);
        if (t < 0) continue;
        // grain: specks a step either way, some clumped in twos
        const g = hash2(x >> 1, y >> 1, 611),
          g1 = hash2(x, y, 619);
        if ((g < 0.12 || g1 < 0.05) && t > 1) out.set(x, y, ROCK[t - 1]);
        else if ((g > 0.92 || g1 > 0.97) && t < 5) out.set(x, y, ROCK[t + 1]);
        else if (!snow && t >= 3 && hash2(x >> 2, y >> 2, 612) < (mossy(x, y) ? 0.6 : 0.16) && hash2(x, y, 613) < 0.6) out.set(x, y, LICHEN[(hash2(x >> 2, y >> 2, 614) * 3) | 0]);
      }
    if (snow)
      // a cap on every top, deeper here and there, a lip of cold shade along its foot
      for (let X = 0; X < r.w; X++) {
        let top = -1;
        for (let Y = 0; Y < r.h && top < 0; Y++) if (r.has(X, Y)) top = Y;
        if (top < 0) continue;
        const deep = Math.round(4 + hash2(X >> 2, 0, 621) * 3 + hash2(X >> 3, 1, 621) * 3);
        for (let j = 0; j < deep && r.has(X, top + j); j++) {
          const t = ROCK.indexOf(r.col(X, top + j));
          out.set(X, top + j, j >= deep - 1 ? SNOW_HI[0] : j >= deep - 2 ? SNOW_HI[1] : SNOW_HI[t >= 3 || j < 2 ? 3 : 2]);
        }
      }
    q.blit(out, 0, 0);
    // grass over the foot: a blade here and there
    if (!snow)
      for (let X = 0; X < q.w; X++) {
        let foot = -1;
        for (let Y = q.h - 1; Y >= 0 && foot < 0; Y--) if (out.has(X, Y)) foot = Y;
        if (foot < 0 || hash2(X, foot, 617) > 0.16) continue;
        const h = 2 + Math.floor(hash2(X, foot, 618) * 4);
        for (let j = 0; j < h; j++) q.set(X, foot - j + 1, j < 2 ? L3 : j < 4 ? L2 : L1);
      }
  });
}

/** A stamp's cast shadow alone: what its HI art keeps beneath it. */
function shadowOf(p: Pix) {
  const s = new Pix(p.w, p.h);
  for (let i = 0; i < p.px.length; i++) if ((p.px[i] & 0xffffff) === SHADOW) s.px[i] = p.px[i];
  return s;
}

/**
 * Draw into a layer of its own and ring it as the HI props are (rimHi): `draw` gets `own(x, y, c)` and returns nothing.
 */
function ownLayer(q: Pix, draw: (own: (x: number, y: number, c: number) => void) => void) {
  const body = new Uint8Array(q.w * q.h);
  draw((x, y, c) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= q.w || y >= q.h) return;
    body[y * q.w + x] = 1;
    q.set(x, y, c);
  });
  rimHi(q, (x, y) => x >= 0 && y >= 0 && x < q.w && y < q.h && body[y * q.w + x] === 1);
}

/**
 * A timber from (x0, y0) to (x1, y1), `w` texels thick: the grain runs along it in streaks a step darker, a knot now and
 * then, its upper edge lit and its lower in shade (`ramp` dark to lit, four steps).
 */
function timber(own: (x: number, y: number, c: number) => void, x0: number, y0: number, x1: number, y1: number, w: number, seed: number, ramp: readonly number[] = TIM) {
  const len = Math.hypot(x1 - x0, y1 - y0),
    ux = (x1 - x0) / len,
    uy = (y1 - y0) / len;
  // the side facing up and left is the lit one
  const nx = -uy,
    ny = ux,
    flip = nx + ny > 0 ? -1 : 1;
  for (let a = 0; a <= len; a += 0.5)
    for (let b = 0; b < w; b += 0.5) {
      const across = Math.floor(b);
      const g = hash2(across, Math.floor(a / 5), 700 + seed);
      const edge = across === 0 ? 1 : across >= w - 1 ? -2 : across >= w - 2 ? -1 : 0;
      let k = 1 + edge + (g < 0.3 ? -1 : g > 0.88 ? 1 : 0);
      if (hash2(Math.floor(a / 3), across, 701 + seed) < 0.03) k = 0;
      const off = (b - w / 2) * flip;
      own(x0 + ux * a + nx * off, y0 + uy * a + ny * off, ramp[Math.max(0, Math.min(ramp.length - 1, k + 1))]);
    }
}

/** A milestone at HI: a dressed stone, its top rounded, a number cut in its face, a plinth, moss creeping up its foot. */
function milestoneHi(q: Pix) {
  const D = HI;
  const STONE = [G4, G3, G2, G1];
  ownLayer(q, (own) => {
    const x0 = 6 * D,
      x1 = 10 * D,
      y0 = 6 * D,
      y1 = 13 * D;
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        // the rounded head
        const dx = Math.min(x - x0, x1 - 1 - x);
        if (y - y0 < 4 && dx < 4 - Math.round(Math.sqrt(Math.max(0, 16 - (4 - (y - y0)) ** 2)))) continue;
        const u = (x - x0) / (x1 - x0);
        let k = u < 0.22 ? 3 : u < 0.7 ? 2 : u < 0.88 ? 1 : 0;
        if (y - y0 < 2) k = Math.min(3, k + 1);
        // weathered: a speck a step darker here and there
        if (hash2(x >> 1, y >> 1, 720) < 0.1) k = Math.max(0, k - 1);
        own(x, y, STONE[k]);
      }
    // the cut number, III: three strokes dark in the stone, each with a lit lower lip
    for (const [cx, cy, w, h] of [[x0 + 4, y0 + 9, 0, 7], [x0 + 7, y0 + 9, 0, 7], [x0 + 10, y0 + 9, 0, 7]] as const)
      for (let y = cy; y < cy + h; y++)
        for (let x = cx; x < cx + w + 1; x++) {
          own(x, y, G4);
          own(x + 1, y + 1, G1);
        }
    // the plinth: a wider slab it stands in
    for (let y = y1; y < y1 + D; y++) for (let x = x0 - D; x < x1 + D; x++) own(x, y, y === y1 ? STONE[2] : x < x0 ? STONE[2] : x > x1 ? STONE[0] : STONE[1]);
    // moss up its foot, lit on top
    for (let x = x0 - D; x < x0 + 2 * D; x++) {
      const h = Math.round(2 + hash2(x >> 1, 0, 721) * 5 * (1 - (x - x0 + D) / (3 * D)));
      for (let j = 0; j < h; j++) own(x, y1 + D - 1 - j, j === h - 1 ? L2 : L3);
    }
  });
}

/** A stack of peat at HI: cut bricks, their top faces lit and fibrous, their fronts dark with cut marks, a course on top. */
function peatHi(q: Pix, n: number, seed: number) {
  const D = HI;
  const brick = (own: (x: number, y: number, c: number) => void, bx: number, by: number, top: boolean) => {
    // a cut sod, 3 by 2 pixels on its top and 2 down its front, the edges a little crumbled
    for (let y = 0; y < 4 * D; y++)
      for (let x = 0; x < 3 * D; x++) {
        const crumb = (x === 0 || x === 3 * D - 1 || y === 0) && hash2(bx + x, by + y, 730 + seed) < 0.4;
        if (crumb) continue;
        const face = y < 2 * D && top;
        let c = face ? PEAT[y < 2 ? 3 : 2] : PEAT[x < 2 ? 2 : x > 3 * D - 3 ? 0 : 1];
        // fibres: short dark threads along the top; down the front the layers it was cut through, roots in them
        if (face && hash2((bx + x) >> 1, by + y, 731 + seed) < 0.18) c = PEAT[1];
        if (!face && hash2((bx + x) >> 2, by + y, 732 + seed) < 0.22) c = PEAT[0];
        if (!face && hash2(bx + x, (by + y) >> 2, 733 + seed) < 0.05) c = PEAT[2];
        if (face && x < 2) c = PEAT[3];
        own(bx + x, by + y, c);
      }
  };
  ownLayer(q, (own) => {
    for (let i = 0; i < n; i++) brick(own, (2 + i * 3) * D, (10 - (i % 2)) * D, true);
    brick(own, 4 * D, 7 * D, true);
  });
}

/** The village's broken cart at HI: tipped onto its side, the bed's planks grained, an iron-shod wheel standing, the other lying flat, the shafts in the grass. */
function cartHi(q: Pix) {
  const D = HI;
  ownLayer(q, (own) => {
    // the shafts first, behind
    timber(own, 25 * D, 10 * D + 2, 31 * D + 2, 13 * D + 2, 4, 1);
    timber(own, 25 * D, 12 * D + 2, 31 * D + 2, 15 * D + 2, 4, 2);
    // the flat wheel in the grass: a rim, spokes, a hub
    const fx = 22 * D,
      fy = 16 * D,
      frx = 5 * D,
      fry = 2.2 * D;
    for (let y = -fry - 2; y <= fry + 2; y++)
      for (let x = -frx - 2; x <= frx + 2; x++) {
        const r = Math.hypot(x / frx, y / fry);
        if (r > 1) continue;
        if (r > 0.78) own(fx + x, fy + y, y < 0 ? TIM[3] : r > 0.92 ? IRON[0] : TIM[2]);
        else if (Math.abs(Math.atan2(y / fry, x / frx) % (Math.PI / 3)) < 0.12) own(fx + x, fy + y, TIM[1]);
      }
    for (let y = -3; y <= 3; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y * 2 < 16) own(fx + x, fy + y, x + y < 0 ? TIM[3] : TIM[1]);
    // the bed: planks across it, each its own timber, a rail lit along the top
    for (let i = 0; i < 6; i++) {
      const t = i / 6;
      const ax = 4 * D + (25 - 4) * D * t,
        ay = 9 * D + (7 - 9) * D * t,
        bx = 5 * D + (26 - 5) * D * t,
        by = 14 * D + (12 - 14) * D * t;
      timber(own, ax + 2, ay, bx + 2, by, (21 * D) / 6 - 1, 10 + i);
    }
    timber(own, 4 * D, 9 * D - 2, 25 * D, 7 * D - 2, 4, 3, [TIM[1], TIM[2], TIM[3], 0x9a866a]);
    // straw spilt from it
    for (let i = 0; i < 40; i++) {
      const x = 13 * D + hash2(i, 0, 740) * 7 * D,
        y = 13 * D + hash2(i, 1, 740) * 3 * D;
      own(x, y, hash2(i, 2, 740) < 0.5 ? 0x7a6c44 : 0x8e7e50);
      own(x + 1, y + (hash2(i, 3, 740) < 0.5 ? 1 : -1), 0x6a5c3a);
    }
    // the standing wheel: an iron tyre, a felloe, six spokes and a hub
    const wx = 9 * D,
      wy = 14 * D,
      R = 4.5 * D;
    for (let y = -R - 1; y <= R + 1; y++)
      for (let x = -R - 1; x <= R + 1; x++) {
        const r = Math.hypot(x, y) / R;
        if (r > 1) continue;
        const a = Math.atan2(y, x);
        if (r > 0.88) own(wx + x, wy + y, x + y < 0 ? IRON[1] : IRON[0]);
        else if (r > 0.7) own(wx + x, wy + y, x + y < -R * 0.3 ? TIM[3] : x + y > R * 0.4 ? TIM[1] : TIM[2]);
        else if (Math.abs(((a + Math.PI * 2) % (Math.PI / 3)) - Math.PI / 6) > Math.PI / 6 - 0.1) own(wx + x, wy + y, x + y < 0 ? TIM[2] : TIM[1]);
      }
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y <= 16) own(wx + x, wy + y, x * x + y * y < 4 ? IRON[0] : x + y < 0 ? TIM[3] : TIM[1]);
  });
}

/** The village fingerpost at HI: a capped post, two arms with letters cut in them (the lower sagging), stones at its foot. */
function postHi(q: Pix) {
  const D = HI;
  const ARM = [0x3e3024, 0x86704f, 0x9a8260, 0xae9670];
  ownLayer(q, (own) => {
    // the post, lit on its left
    timber(own, 10 * D, 2 * D, 10 * D, 19 * D, 2 * D, 20, [0x3e3024, 0x5e4a36, 0x7a6448, 0x947a58]);
    // its cap: a board a little wider than the post, lit along its top, its edge in shade
    for (let y = 0; y < 5; y++) for (let x = 8.6 * D; x < 11.4 * D; x++) own(x, 2 * D - 5 + y, y < 2 ? 0xa08a68 : y > 3 ? 0x4e3e2c : x < 10 * D ? 0x947a58 : 0x7e6848);
    // the arms: boards with a point, letters cut along them
    const arm = (x0: number, y0: number, x1: number, y1: number, seed: number) => {
      timber(own, x0, y0, x1, y1, 2 * D, seed, ARM);
      const len = Math.hypot(x1 - x0, y1 - y0);
      for (let a = 4; a < len - 6; a += 3) if (hash2(a, seed, 750) < 0.7) own(x0 + ((x1 - x0) * a) / len, y0 + ((y1 - y0) * a) / len + 0.8 * D, 0x3e3024);
    };
    arm(2.5 * D, 4.6 * D, 9.6 * D, 4.6 * D, 21);
    arm(11.6 * D, 8.6 * D, 18.6 * D, 10.2 * D, 22);
    // stones packed round its foot
    for (const [cx, cy, rx, ry, c] of [[8.4, 20.2, 1.6, 1.1, G2], [11.6, 20.4, 1.7, 1.1, G2], [10, 21, 2.2, 1.2, G1], [6.6, 21.2, 1.1, 0.8, G3], [13.4, 21.2, 1.2, 0.8, G3]] as const)
      for (let y = -ry * D; y <= ry * D; y++)
        for (let x = -rx * D; x <= rx * D; x++) {
          const r = (x / (rx * D)) ** 2 + (y / (ry * D)) ** 2;
          if (r > 1) continue;
          own(cx * D + x, cy * D + y, x + y < -D ? G1 : x + y > D * 0.6 ? G3 : c);
        }
  });
}
