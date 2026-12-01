/**
 * The Wellwrought's buildings (first pass). Square, arched, symmetrical works of pale limestone
 * under verdigris-copper roofs, with aether in the seams. The signature pieces are drawn here by
 * hand: the Conduit, the Cistern (their ley well) and the Spillgate. The rest are the Lionguard's
 * halls recut in limestone and verdigris (`limestone`), until each gets its own drawing.
 *
 * Draw functions work in canvas pixels; `F` is the y of the footprint's top row and the canvas is
 * `size*16` wide, `size*16 + top` tall. Team colour is the pack's red ramp, kept to a ridge, a
 * pennant or a painted band. Aether is a sea-green cyan (hue under 0.47) so the team swap, which
 * treats bluer cyans as side 0's colour, leaves it alone.
 */
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2 } from '../Pix';
import { CROWN_HERO } from './crown';
import { isTeam } from '../weather';

const INK = 0x171717;
/** Limestone, dark → light (kept warm and a little saturated, so the weathering pass leaves it pale). */
// (a step under its first pass: cream walls stood brighter than anything else in the world)
const LIME = [0x3e392f, 0x5a5346, 0x7a7262, 0x958b76, 0xa89c84];
/** Verdigris copper and bronze gone green. */
const VERD = [0x1e3a2a, 0x2e5a3e, 0x4a7e5a, 0x6a9e78];
const BRONZE = [0x3e3020, 0x5e4a2e, 0x7e6640, 0x9a8258];
const AETH = [0x166a52, 0x2aa880, 0x5adcb0, 0xa8f4d8];
/** The pack's red team ramp (swapped for the owner's colour at bake time). */
const TEAM = [0x7a2424, 0xa43434, 0xbc4e4e, 0xd8746a];

const hsv = (c: number): [number, number, number] => {
  const r = ((c >> 16) & 255) / 255,
    g = ((c >> 8) & 255) / 255,
    b = (c & 255) / 255;
  const mx = Math.max(r, g, b),
    d = mx - Math.min(r, g, b);
  let h = 0;
  if (d > 1e-6) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(((h / 6) % 1) + 1) % 1, mx ? d / mx : 0, mx];
};
const onRamp = (ramp: number[], v: number) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length * 1.15 - 0.2)))];

/**
 * Recut a building in limestone and verdigris: grey stone becomes limestone, timber and iron
 * become bronze gone green, and a big run of team paint (a roof) becomes verdigris copper with
 * only its ridge left in the owner's colour.
 */
export function limestone(src: Pix): Pix {
  const p = src.clone();
  const W = p.w,
    H = p.h;
  const team = (i: number) => !!p.px[i] && isTeam(p.px[i] & 0xffffff, 1);
  const seen = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (seen[i] || !team(i)) continue;
    const comp: number[] = [];
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const j = stack.pop()!;
      comp.push(j);
      const x = j % W,
        y = (j / W) | 0;
      for (const k of [x + 1 < W ? j + 1 : -1, x > 0 ? j - 1 : -1, y + 1 < H ? j + W : -1, y > 0 ? j - W : -1]) {
        if (k < 0 || seen[k] || !team(k)) continue;
        seen[k] = 1;
        stack.push(k);
      }
    }
    if (comp.length < 36) continue;
    const set = new Set(comp);
    for (const j of comp) {
      if (!set.has(j - W) && j >= W) continue;
      p.px[j] = 0x1000000 | onRamp(VERD, hsv(p.px[j] & 0xffffff)[2] * 0.95);
      seen[j] = 2;
    }
  }
  for (let i = 0; i < W * H; i++) {
    const v = p.px[i];
    if (!v || seen[i] === 2) continue;
    const c = v & 0xffffff;
    if (c === INK || team(i)) continue;
    const [h, s, val] = hsv(c);
    // lamplight, forge glow and aether keep their colour
    if (s > 0.5 && val > 0.6) continue;
    if (s < 0.2) p.px[i] = 0x1000000 | onRamp(LIME, val * 1.08 + (hash2(i % W, (i / W) | 0, 3) - 0.5) * 0.06);
    else if (h > 0.45 && h < 0.75) p.px[i] = 0x1000000 | onRamp(VERD, val * 1.1);
    else p.px[i] = 0x1000000 | onRamp(val < 0.32 ? VERD : BRONZE, val * 1.25);
  }
  return p;
}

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
function layer(p: Pix, fn: (q: Pix) => void) {
  const q = new Pix(p.w, p.h);
  fn(q);
  q.outline(INK);
  p.blit(q, 0, 0);
}

/** Dressed stone: courses every three rows, joints staggered, light from the upper left. */
function ashlar(q: Pix, x: number, y: number, w: number, h: number, base = 3) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const row = (j / 3) | 0;
      const joint = j % 3 === 2 || (i + (row % 2) * 3) % 6 === 5;
      const lit = i === 0 || j === 0;
      const dark = i >= w - 2 || j === h - 1;
      const k = joint ? base - 2 : lit ? base + 1 : dark ? base - 1 : base;
      q.set(x + i, y + j, LIME[Math.max(0, Math.min(4, k - (hash2(x + i, y + j, 7) < 0.12 ? 1 : 0)))]);
    }
}

/** A verdigris band or cap, lit on top. */
function band(q: Pix, x: number, y: number, w: number, h: number) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) q.set(x + i, y + j, VERD[j === 0 ? 3 : i >= w - 1 || j === h - 1 ? 1 : 2]);
}

/** A seam of aether: bright in the middle, dim at the ends. */
function seam(q: Pix, x: number, y: number, len: number, vertical = false) {
  for (let i = 0; i < len; i++) {
    const k = i === 0 || i === len - 1 ? 1 : i === (len >> 1) ? 3 : 2;
    if (vertical) q.set(x, y + i, AETH[k]);
    else q.set(x + i, y, AETH[k]);
  }
}

// ---------------------------------------------------------------------------
// Conduit: a squat limestone post, a bronze collar, aether running in a seam up its face

function conduit(p: Pix, F: number) {
  // contact shadow on the ground
  for (let x = 3; x < 14; x++) p.set(x, F + 14, 0x2a2a20);
  layer(p, (q) => {
    ashlar(q, 5, F - 6, 6, 19, 2);
    // a stepped plinth
    ashlar(q, 3, F + 10, 10, 4, 2);
    band(q, 4, F - 9, 8, 3);
    // the finial: a bronze knob
    q.rect(6, F - 12, 4, 3, BRONZE[2]);
    q.set(6, F - 12, BRONZE[3]);
    q.set(9, F - 10, BRONZE[1]);
    band(q, 4, F + 3, 8, 2);
    // a team ribbon below the collar
    q.rect(5, F - 6, 6, 1, TEAM[2]);
    q.rect(5, F - 5, 6, 1, TEAM[1]);
  });
  seam(p, 8, F - 3, 6, true);
  seam(p, 7, F + 6, 4, true);
  p.set(8, F - 11, AETH[3]);
}

// ---------------------------------------------------------------------------
// Cistern (ley well): a round well-house over the ley stones, a verdigris dome, a pool of aether at its mouth

function cistern(p: Pix, F: number, S: number) {
  const cx = S / 2;
  for (let x = 2; x < S - 2; x++) p.set(x, F + S - 2, 0x2a2a20);
  layer(p, (q) => {
    // the drum: a ring of dressed stone
    ashlar(q, 4, F + 2, S - 8, 26, 3);
    // the dome, copper gone green, with a lantern on top
    q.ellipse(cx, F + 3, 13, 9, (x, y, nx, ny) => (y > F + 3 ? null : VERD[nx * -0.6 + ny * -0.8 > 0.45 ? 3 : nx > 0.45 ? 1 : 2]));
    band(q, 3, F + 2, S - 6, 2);
    q.rect(cx - 2, F - 10, 4, 5, LIME[3]);
    q.rect(cx - 3, F - 11, 6, 2, VERD[2]);
    q.rect(cx - 1, F - 13, 2, 2, BRONZE[3]);
    // pilasters at the corners of the drum
    for (const x of [4, S - 7]) {
      q.rect(x, F + 4, 3, 24, LIME[4]);
      q.rect(x + 2, F + 4, 1, 24, LIME[2]);
    }
    // the arched mouth
    q.rect(cx - 5, F + 14, 10, 14, INK);
    q.ellipse(cx, F + 14, 5, 4, (x, y) => (y <= F + 14 ? INK : null));
    // a team pennant on the lantern
    q.rect(cx + 2, F - 9, 4, 2, TEAM[2]);
    q.rect(cx + 2, F - 8, 3, 1, TEAM[1]);
  });
  // aether in the mouth, the lantern and a seam round the drum
  p.ellipse(cx, F + 25, 4, 2, (x, y, nx, ny) => AETH[nx * nx + ny * ny < 0.3 ? 3 : 2]);
  p.rect(cx - 4, F + 20, 8, 4, (x, y) => (hash2(x, y, 11) < 0.5 ? AETH[1] : AETH[0]));
  p.rect(cx - 1, F - 9, 2, 3, AETH[3]);
  seam(p, 7, F + 12, S - 14);
}

// ---------------------------------------------------------------------------
// Spillgate: a square stone gate-tower with a bronze sluice and a lens of aether that fires the beam

function spillgate(p: Pix, F: number, S: number) {
  const cx = S / 2;
  for (let x = 3; x < S - 3; x++) p.set(x, F + S - 2, 0x2a2a20);
  layer(p, (q) => {
    ashlar(q, 6, F - 14, S - 12, S + 12, 3);
    // battered base
    ashlar(q, 3, F + S - 10, S - 6, 8, 2);
    // a verdigris parapet with merlons
    band(q, 4, F - 17, S - 8, 3);
    for (let x = 5; x < S - 5; x += 4) band(q, x, F - 20, 2, 3);
    // the bronze sluice housing round the lens
    q.ellipse(cx, F - 3, 6, 6, (x, y, nx, ny) => BRONZE[nx * -0.7 + ny * -0.7 > 0.3 ? 3 : nx + ny > 0.6 ? 1 : 2]);
    // arched door
    q.rect(cx - 3, F + S - 14, 6, 9, INK);
    // team band under the parapet
    q.rect(6, F - 14, S - 12, 2, TEAM[2]);
    q.rect(6, F - 13, S - 12, 1, TEAM[1]);
  });
  p.ellipse(cx, F - 3, 3, 3, (x, y, nx, ny) => AETH[nx * nx + ny * ny < 0.25 ? 3 : 2]);
  seam(p, 8, F + 6, S - 16);
  seam(p, 8, F + 14, S - 16);
}

// ---------------------------------------------------------------------------
// Aether pool: what a ley storm leaves by the stones, a shallow bright pool in a rim of wet ground

function pool(p: Pix, F: number) {
  p.ellipse(8, F + 9, 7, 4, (x, y, nx, ny) => (nx * nx + ny * ny > 0.7 ? 0x2c2a20 : null));
  p.ellipse(8, F + 9, 6, 3, (x, y, nx, ny) => AETH[nx * -0.5 + ny * -0.8 > 0.35 ? 3 : nx * nx + ny * ny > 0.6 ? 1 : 2]);
  p.set(6, F + 8, AETH[3]);
  p.set(10, F + 10, AETH[3]);
}

// ---------------------------------------------------------------------------

/** The Lionguard's art recut in limestone and verdigris, for what has no drawing of its own yet. */
const recast = (h: Hero): Hero => ({ ...h, draw: () => limestone(h.draw()) });

const RECAST: BuildingKey[] = ['hall', 'keep', 'castle', 'barracks', 'mill', 'smith', 'stables', 'arcane', 'aviary', 'workshop', 'mineworks'];

export const WELL_HERO: Partial<Record<BuildingKey, Hero>> = {
  ...Object.fromEntries(RECAST.filter((k) => CROWN_HERO[k]).map((k) => [k, recast(CROWN_HERO[k]!)])),
  conduit: hero(1, 14, (p, F) => conduit(p, F), [{ x: 8, y: 5, kind: 'magic' }]),
  puddle: hero(1, 0, (p, F) => pool(p, F), [{ x: 8, y: 9, kind: 'magic' }]),
  leywell: hero(2, 14, cistern, [{ x: 16, y: 8, kind: 'magic' }]),
  tower: hero(2, 22, spillgate, [{ x: 16, y: 18, kind: 'magic' }]),
};
