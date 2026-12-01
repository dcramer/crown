/**
 * Small bespoke props: terrain boulders, bushes and stumps (16×16 stamps standing on row 15,
 * centred on x 8) and the explosion strip. The terrain props follow docs/ART-DIRECTION.md:
 * lichen-dark granite, dark olive scrub, weathered stumps, edged in a deep shadow-green instead of
 * black ink so they sit in the land. The explosion keeps the pack's hot palette.
 */
import { Pix, hash2 } from './Pix';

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
/** Hawthorn berries and dried heather in the scrub (the blossoms were candy white and gold). */
const BERRY = 0x6e2420;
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

/** One stone: a squat ellipse, lit upper-left, its lower-right third in shade. */
function stone(q: Pix, cx: number, cy: number, rx: number, ry: number, dark = false) {
  const [f, lit, sh] = dark ? [G3, G2, G4] : [G2, G1, G3];
  q.ellipse(cx, cy, rx, ry, (_x, _y, nx, ny) => (nx * 0.8 + ny > 0.45 ? sh : f));
  edges(q, f, lit, sh);
  edges(q, sh, null, G4);
}

/** Moss cap: a few pixels of green over the stone's top, lit on top. */
function moss(p: Pix, x: number, y: number, w: number) {
  for (let i = 0; i < w; i++) {
    if (!p.has(x + i, y) || p.col(x + i, y) === INK || p.col(x + i, y) === PROP_EDGE) continue;
    p.set(x + i, y, i % 3 === 1 ? L2 : L3);
    if (i > 0 && i < w - 1 && p.col(x + i, y + 1) !== INK && p.col(x + i, y + 1) !== PROP_EDGE && p.has(x + i, y + 1)) p.set(x + i, y + 1, i % 2 ? L4 : L3);
  }
}

function crack(p: Pix, pts: [number, number][]) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const q = new Pix(p.w, p.h);
    q.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 1);
    for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) if (q.has(x, y) && p.has(x, y) && p.col(x, y) !== INK && p.col(x, y) !== PROP_EDGE) p.set(x, y, G4);
  }
}

export function boulderStamps(): Pix[] {
  // a single squat boulder with a mossy crown
  const a = new Pix(16, 16);
  layer(a, (q) => stone(q, 8, 11.5, 6, 3.6), PROP_EDGE);
  moss(a, 4, 8, 6);
  crack(a, [[9, 10], [10, 12], [9, 14]]);
  // a big stone with a small one leaning on it
  const b = new Pix(16, 16);
  layer(b, (q) => stone(q, 6.5, 11, 5, 4), PROP_EDGE);
  layer(b, (q) => stone(q, 12, 13, 3, 2.2, true), PROP_EDGE);
  moss(b, 3, 7, 4);
  crack(b, [[6, 9], [7, 11]]);
  // a cluster of three low rocks
  const c = new Pix(16, 16);
  layer(c, (q) => stone(q, 9.5, 11.5, 4.5, 3.2, true), PROP_EDGE);
  layer(c, (q) => stone(q, 5, 12.5, 3.6, 2.6), PROP_EDGE);
  layer(c, (q) => stone(q, 11.5, 13.8, 2.4, 1.4), PROP_EDGE);
  moss(c, 8, 8, 4);
  return [a, b, c];
}

// ---------------------------------------------------------------------------
// bushes

/** A leafy lobe: forest green, lit crown, shaded underside, a few leaf flecks. */
function lobe(q: Pix, cx: number, cy: number, r: number, ry = r * 0.85) {
  q.ellipse(cx, cy, r, ry, (x, y, nx, ny) => {
    if (nx + ny * 1.2 > 0.7) return L4;
    if (nx + ny < -0.7) return L2;
    return hash2(x, y, 31) < 0.12 ? L4 : L3;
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

export function bushStamps(): Pix[] {
  // a round clump
  const a = new Pix(16, 16);
  bushLayer(a, [[5.5, 11.5, 3.5], [10.5, 11.5, 3.5], [8, 9, 4]], [[6, 7], [9, 9]]);
  // a low wide hedge-bush
  const b = new Pix(16, 16);
  bushLayer(b, [[4, 12.5, 3], [8, 11, 3.6], [12, 12.5, 3]], [[7, 9], [11, 11], [3, 11]]);
  // a small thorn bush with berries and dried heather
  const c = new Pix(16, 16);
  bushLayer(c, [[6.5, 12, 3.2], [10, 11.5, 3.4]], [[9, 10]]);
  for (const [x, y] of [[6, 10], [10, 9], [11, 12]]) {
    c.set(x, y, BERRY);
    c.set(x + 1, y + 1, HEATHER);
  }
  return [a, b, c];
}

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

export function stumpStamps(): Pix[] {
  // a broad old stump with roots both ways
  const a = new Pix(16, 16);
  stump(a, 4, 8, 6, [
    [-1, 2],
    [1, 2],
  ]);
  // a narrow stump with a torn shard where it split
  const b = new Pix(16, 16);
  stump(b, 5, 6, 6, [[1, 3]], true);
  // a low sawn stump sending up a green shoot
  const c = new Pix(16, 16);
  stump(c, 5, 7, 5, [
    [-1, 3],
    [1, 1],
  ]);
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
  // the blast fills about 20 of its 32 px: shown 1:1 it is a man and a half across, so a fight stays readable
  const K = 0.62;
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
  const BL = [0x2e3a26, 0x46553a, 0x63724e];
  const tuft = (seed: number) => {
    const p = new Pix(16, 16);
    const n = 3 + Math.floor(hash2(seed, 1, 5) * 3);
    for (let i = 0; i < n; i++) {
      const x = 5 + Math.floor(hash2(seed, i, 6) * 6),
        h = 2 + Math.floor(hash2(seed, i, 7) * 3),
        lean = hash2(seed, i, 8) < 0.5 ? -1 : 1;
      // mid-green blades with lit tips (a dark root on every one scattered black specks over the plain)
      for (let j = 0; j < h; j++) p.set(x + (j === h - 1 ? lean : 0), 14 - j, j === h - 1 ? BL[2] : BL[1]);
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
    const n = 2 + Math.floor(hash2(seed, 1, 21) * 3);
    for (let i = 0; i < n; i++) {
      const x = 3 + Math.floor(hash2(seed, i, 22) * 9),
        y = 11 + Math.floor(hash2(seed, i, 23) * 4),
        w = 2 + Math.floor(hash2(seed, i, 24) * 2);
      p.rect(x, y, w, 1, ST[2]);
      p.rect(x, y + 1, w, 1, ST[1]);
      p.set(x + w, y + 1, ST[0]);
    }
    return p;
  };
  return { tufts: [1, 2, 3, 4].map(tuft), heather: [1, 2, 3].map(heather), pebbles: [1, 2, 3].map(pebbles) };
}
