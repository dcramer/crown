/**
 * The Wellwrought's buildings: square, arched, symmetrical works of pale limestone under
 * verdigris-copper domes and flat copings, bronze ducts and sluices, aether in the seams and
 * channels (docs/factions/wellwrought.md "Look"). Every one is their own drawing: nothing is
 * another people's silhouette recoloured.
 *
 * Draw functions work in canvas pixels; `F` is the y of the footprint's top row and the canvas is
 * `size*16` wide, `size*16 + top` tall. Team colour is the pack's red ramp, kept to a ridge, a
 * pennant or a painted band. Aether is a sea-green cyan (hue under 0.47) so the team swap, which
 * treats bluer cyans as side 0's colour, leaves it alone.
 */
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2 } from '../Pix';
import { goldMine, ORE, type Vein } from './neutral';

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

/** Dark of an opening: a doorway, an arch, the inside of a hall. */
const VOID = 0x15130f;
/** Kiln fire (fire may be saturated: ART-DIRECTION). */
const FIRE = [0x7a2a10, 0xc0581c, 0xe89838, 0xf8d878];

/** A verdigris dome on `base`, ribbed, lit on its upper left. */
function dome(q: Pix, cx: number, base: number, rx: number, ry: number) {
  q.ellipse(cx, base, rx, ry, (x, y, nx, ny) => {
    if (y > base) return null;
    const v = -nx * 0.6 - ny * 0.8;
    return VERD[v > 0.6 ? 3 : v > 0.1 ? 2 : nx > 0.45 ? 0 : 1];
  });
  // ribs running up to the crown
  for (const k of [-0.55, 0, 0.55])
    for (let y = Math.round(base - ry * 0.85); y <= base; y++) {
      const t = (base - y) / ry;
      const x = Math.round(cx + k * rx * Math.sqrt(Math.max(0, 1 - t * t)));
      if (q.has(x, y)) q.set(x, y, k > 0 ? VERD[0] : VERD[1]);
    }
}

/**
 * An arched opening, `w` wide and `h` tall with its foot on `base`: a dressed ring of voussoirs
 * round the dark, a pale keystone, and (`glow`) aether lighting the floor inside.
 */
function arch(q: Pix, cx: number, base: number, w: number, h: number, glow = false) {
  const r = w / 2;
  for (let y = base - h; y < base; y++)
    for (let x = Math.round(cx - r); x < Math.round(cx + r); x++) {
      const dy = y - (base - h + r);
      if (dy < 0 && (x + 0.5 - cx) ** 2 + dy * dy > r * r) continue;
      const inside = (x + 0.5 - cx) ** 2 + dy * dy < (r - 1) * (r - 1) || dy >= 0;
      const edge = x === Math.round(cx - r) || x === Math.round(cx + r) - 1 || !inside;
      let c = edge ? LIME[4] : VOID;
      if (!edge && glow && y > base - h * 0.35) c = (x + y) % 3 ? AETH[0] : AETH[1];
      q.set(x, y, c);
    }
  q.rect(Math.round(cx) - 1, base - h - 1, 2, 2, LIME[4]);
}

/** A small arched window glowing with aether. */
function lamp(q: Pix, x: number, y: number) {
  q.rect(x, y + 1, 3, 3, AETH[2]);
  q.set(x + 1, y, AETH[2]);
  q.set(x, y + 1, AETH[3]);
  q.rect(x, y + 4, 3, 1, LIME[4]);
}

/** A bronze duct between two points (straight runs), lit along its top, collared every few pixels. */
function duct(p: Pix, x0: number, y0: number, x1: number, y1: number) {
  const horiz = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let k = 0; k <= n; k++) {
    const x = Math.round(x0 + ((x1 - x0) * k) / n),
      y = Math.round(y0 + ((y1 - y0) * k) / n);
    const collar = k % 6 === 0;
    if (horiz) {
      p.set(x, y - 1, INK);
      p.set(x, y, collar ? BRONZE[3] : BRONZE[2]);
      p.set(x, y + 1, collar ? BRONZE[1] : BRONZE[1]);
      p.set(x, y + 2, INK);
    } else {
      p.set(x - 1, y, INK);
      p.set(x, y, collar ? BRONZE[3] : BRONZE[2]);
      p.set(x + 1, y, BRONZE[1]);
      p.set(x + 2, y, INK);
    }
  }
}

/** A channel of aether cut in the ground, rimmed in stone, `len` long running down (or across). */
function channel(p: Pix, x: number, y: number, len: number, down = true) {
  for (let k = 0; k < len; k++) {
    const [cx, cy] = down ? [x, y + k] : [x + k, y];
    const lit = (k + (down ? cy : cx)) % 4 === 0;
    if (down) {
      p.set(cx - 2, cy, LIME[3]);
      p.set(cx - 1, cy, lit ? AETH[3] : AETH[2]);
      p.set(cx, cy, AETH[1]);
      p.set(cx + 1, cy, LIME[1]);
    } else {
      p.set(cx, cy - 1, LIME[3]);
      p.set(cx, cy, lit ? AETH[3] : AETH[2]);
      p.set(cx, cy + 1, AETH[1]);
      p.set(cx, cy + 2, LIME[1]);
    }
  }
}

/** The owner's colour as a painted band (small, so weathering keeps it paint, not a tarred roof). */
function teamBand(q: Pix, x: number, y: number, w: number) {
  q.rect(x, y, w, 1, TEAM[2]);
  q.rect(x, y + 1, w, 1, TEAM[1]);
}

// ---------------------------------------------------------------------------
// Wellhouse → Undercroft → Council Seat: a domed cistern-house between two square wings, its
// mouth spilling aether down a channel; the Undercroft raises an arcade and vent stacks, the
// Council Seat four pylons with lenses and a second drum. Nothing gabled, nothing timbered: they
// are not the Lionguard's halls.

function seat(p: Pix, F: number, S: number, tier: number) {
  const cx = S / 2;
  const wingTop = F + 14 - tier * 2;
  // the wings: square, flat-coped blocks
  layer(p, (q) => {
    ashlar(q, 3, wingTop, 18, F + 44 - wingTop, 3);
    ashlar(q, S - 21, wingTop, 18, F + 44 - wingTop, 3);
    band(q, 2, wingTop - 2, 20, 3);
    band(q, S - 22, wingTop - 2, 20, 3);
  });
  if (tier >= 1)
    // vent stacks on the wings, breathing aether
    layer(p, (q) => {
      for (const x of [7, S - 13]) {
        ashlar(q, x, wingTop - 12, 6, 10, 3);
        band(q, x - 1, wingTop - 14, 8, 2);
      }
    });
  if (tier >= 2)
    // four pylons at the corners, each a lens in a bronze cap
    layer(p, (q) => {
      for (const x of [0, S - 5]) {
        ashlar(q, x, F - 10, 5, 56, 3);
        q.rect(x, F - 13, 5, 3, BRONZE[2]);
        q.rect(x, F - 13, 5, 1, BRONZE[3]);
      }
    });
  // the drum and its dome
  const dw = 28 + tier * 2,
    dx = cx - dw / 2,
    dTop = F + 4 - tier * 3;
  layer(p, (q) => {
    ashlar(q, dx, dTop, dw, F + 46 - dTop, 3);
    band(q, dx - 1, dTop - 1, dw + 2, 2);
    if (tier >= 2) {
      // a second, narrower drum ringed with little arches
      ashlar(q, cx - 11, dTop - 9, 22, 9, 3);
      band(q, cx - 12, dTop - 10, 24, 2);
    }
  });
  const domeBase = tier >= 2 ? dTop - 10 : dTop - 1;
  layer(p, (q) => {
    dome(q, cx, domeBase, 13 + tier, 12 + tier * 2);
    // the lantern on the crown
    const ly = domeBase - 12 - tier * 2;
    q.rect(cx - 2, ly - 5, 4, 5, LIME[3]);
    q.rect(cx - 3, ly - 6, 6, 2, VERD[2]);
    q.rect(cx - 1, ly - 8, 2, 2, BRONZE[3]);
  });
  const ly = domeBase - 12 - tier * 2;
  p.rect(cx - 1, ly - 4, 2, 3, AETH[3]);
  // the great arch, aether pooling on its floor, and arched lamps
  layer(p, (q) => {
    arch(q, cx, F + 46, 12, 20, true);
    teamBand(q, cx - 7, dTop + 3, 14);
  });
  for (const x of [8, 14, S - 17, S - 11]) layer(p, (q) => lamp(q, x, wingTop + 8));
  if (tier >= 1) {
    // an arcade along the wings' foot
    for (const x of [7, 15, S - 15, S - 7]) layer(p, (q) => arch(q, x, F + 44, 5, 8));
    for (const x of [9, S - 11]) p.rect(x, wingTop - 13, 2, 1, AETH[2]);
  }
  if (tier >= 2) {
    for (let x = cx - 9; x < cx + 9; x += 6) layer(p, (q) => arch(q, x + 2, dTop - 1, 4, 6));
    for (const x of [1, S - 4]) p.rect(x, F - 12, 3, 1, AETH[3]);
  }
  // ducts down the drum's flanks into the wings
  duct(p, dx + 1, dTop + 6, dx + 1, F + 42);
  duct(p, dx + dw - 3, dTop + 6, dx + dw - 3, F + 42);
  // seams along the wings and the channel out of the mouth to a basin
  seam(p, 5, F + 38, 14);
  seam(p, S - 19, F + 38, 14);
  channel(p, cx + 1, F + 46, 10);
  p.ellipse(cx, F + 58, 5, 2, (x, y, nx, ny) => AETH[nx * nx + ny * ny < 0.4 ? 2 : 1]);
}

// ---------------------------------------------------------------------------
// Wrighting Floor (barracks): an open hall on square piers under a flat copper roof; a wrought
// stands half-built inside, its face-slot already lit, a gantry hook over it.

function wrightingFloor(p: Pix, F: number, S: number) {
  layer(p, (q) => {
    // the floor's back wall and dark bay
    ashlar(q, 4, F + 2, S - 8, 34, 2);
    q.rect(7, F + 8, S - 14, 28, VOID);
  });
  // the half-built wrought: a blocky torso and head, the slot of a face glowing
  layer(p, (q) => {
    q.rect(19, F + 14, 10, 14, LIME[2]);
    q.rect(19, F + 14, 10, 1, LIME[3]);
    q.rect(21, F + 8, 6, 6, LIME[3]);
    q.rect(15, F + 16, 4, 8, LIME[1]);
    q.rect(29, F + 16, 4, 8, LIME[1]);
    q.rect(20, F + 28, 3, 8, LIME[1]);
    q.rect(25, F + 28, 3, 8, LIME[1]);
  });
  p.rect(22, F + 10, 4, 1, AETH[3]);
  p.rect(23, F + 18, 2, 4, AETH[1]);
  // the gantry: a bronze beam across the bay, a chain and hook down to the wrought's head
  duct(p, 6, F + 5, S - 7, F + 5);
  for (let y = F + 7; y < F + 8; y++) p.set(24, y, BRONZE[1]);
  // piers and the flat copper roof
  layer(p, (q) => {
    for (const x of [3, 15, 29, 41]) ashlar(q, x, F + 4, 4, 34, 3);
    band(q, 1, F - 4, S - 2, 5);
    q.rect(1, F + 1, S - 2, 1, VERD[0]);
    teamBand(q, S / 2 - 7, F - 2, 14);
  });
  // the apron: dressed steps, a seam of aether along the threshold
  layer(p, (q) => ashlar(q, 2, F + 38, S - 4, 5, 2));
  seam(p, 6, F + 40, S - 12);
}

// ---------------------------------------------------------------------------
// Mason's Lodge (mill): a square lodge under a copper shed roof, dressed blocks stacked in its
// yard and a bronze hoist lifting one.

function masonsLodge(p: Pix, F: number, S: number) {
  layer(p, (q) => {
    ashlar(q, 3, F + 6, 24, 32, 3);
    // a copper shed roof falling to the front
    for (let j = 0; j < 7; j++) band(q, 2 - (j > 4 ? 1 : 0), F - 1 + j, 26 + (j > 4 ? 2 : 0), 1);
    q.rect(2, F + 6, 26, 1, VERD[0]);
    teamBand(q, 8, F + 9, 12);
  });
  layer(p, (q) => arch(q, 15, F + 38, 8, 14, true));
  for (const x of [5, 22]) layer(p, (q) => lamp(q, x, F + 14));
  // the yard: dressed blocks in a pyramid
  const blocks: [number, number][] = [[29, F + 32], [37, F + 32], [33, F + 26]];
  for (const [x, y] of blocks) layer(p, (q) => ashlar(q, x, y, 8, 6, 3));
  // a bronze hoist: two legs and a beam, a block on the chain
  layer(p, (q) => {
    q.line(30, F + 24, 36, F + 6, BRONZE[2]);
    q.line(45, F + 24, 39, F + 6, BRONZE[1]);
    q.rect(35, F + 5, 6, 2, BRONZE[3]);
  });
  for (let y = F + 7; y < F + 14; y++) p.set(38, y, BRONZE[1]);
  layer(p, (q) => ashlar(q, 35, F + 14, 7, 5, 3));
  seam(p, 5, F + 34, 20);
}

// ---------------------------------------------------------------------------
// Bronze Kiln (smith): a bottle kiln of limestone bound in bronze hoops, its firemouth roaring,
// a casting floor beside it with a crucible and a mould.

function bronzeKiln(p: Pix, F: number, S: number) {
  const cx = 20;
  layer(p, (q) => {
    // the bottle: wide at the foot, narrowing to a neck
    for (let y = F - 16; y < F + 40; y++) {
      const t = (y - (F - 16)) / 56;
      const hw = t < 0.25 ? 4 + t * 8 : 6 + (t - 0.25) * 22;
      for (let x = Math.round(cx - hw); x < Math.round(cx + hw); x++) {
        const u = (x + 0.5 - (cx - hw)) / (hw * 2);
        q.set(x, y, LIME[u < 0.25 ? 4 : u < 0.7 ? 3 : u < 0.88 ? 2 : 1]);
      }
    }
    // bronze hoops
    for (const y of [F + 2, F + 14, F + 26]) {
      const t = (y - (F - 16)) / 56;
      const hw = t < 0.25 ? 4 + t * 8 : 6 + (t - 0.25) * 22;
      q.rect(Math.round(cx - hw), y, Math.round(hw * 2), 2, BRONZE[2]);
      q.rect(Math.round(cx - hw), y, Math.round(hw * 2), 1, BRONZE[3]);
    }
  });
  // the firemouth, and the neck's glow
  layer(p, (q) => {
    q.rect(cx - 4, F + 28, 8, 12, FIRE[0]);
    q.ellipse(cx, F + 28, 4, 3, (x, y) => (y <= F + 28 ? FIRE[0] : null));
  });
  p.rect(cx - 2, F + 32, 4, 7, FIRE[2]);
  p.rect(cx - 1, F + 35, 2, 4, FIRE[3]);
  p.rect(cx - 2, F - 17, 4, 1, FIRE[2]);
  // the casting floor: a low shed roof on two piers over a crucible and an anvil
  layer(p, (q) => {
    for (const x of [33, 43]) ashlar(q, x, F + 18, 3, 20, 3);
    band(q, 31, F + 14, 16, 4);
  });
  layer(p, (q) => {
    q.rect(36, F + 32, 6, 4, BRONZE[1]);
    q.rect(36, F + 32, 6, 1, BRONZE[3]);
    q.rect(37, F + 36, 4, 2, BRONZE[0]);
  });
  p.rect(37, F + 31, 4, 1, FIRE[2]);
  teamBand(p, cx - 5, F + 8, 10);
  seam(p, 33, F + 38, 12);
}

// ---------------------------------------------------------------------------
// Strider Gantry (stables): two limestone piers carrying a riveted bronze gantry, a Strider hung
// in it on chains, its long legs folded; a dock of aether below.

function striderGantry(p: Pix, F: number, S: number) {
  layer(p, (q) => {
    for (const x of [3, S - 11]) {
      ashlar(q, x, F - 8, 8, 46, 3);
      band(q, x - 1, F - 10, 10, 3);
    }
  });
  duct(p, 4, F - 6, S - 5, F - 6);
  duct(p, 4, F - 2, S - 5, F - 2);
  for (let x = 8; x < S - 8; x += 5) p.set(x, F - 4, BRONZE[0]);
  // chains and the Strider: a squat bronze body on long folded legs, its slot of a face lit
  for (const x of [18, 30]) for (let y = F; y < F + 10; y++) p.set(x, y, y % 2 ? BRONZE[1] : BRONZE[0]);
  layer(p, (q) => {
    q.rect(15, F + 10, 18, 9, BRONZE[2]);
    q.rect(15, F + 10, 18, 2, BRONZE[3]);
    q.line(16, F + 19, 12, F + 28, BRONZE[1]);
    q.line(12, F + 28, 15, F + 36, BRONZE[1]);
    q.line(31, F + 19, 35, F + 28, BRONZE[1]);
    q.line(35, F + 28, 32, F + 36, BRONZE[1]);
  });
  p.rect(21, F + 14, 6, 1, AETH[3]);
  // the dock below, aether in a stone basin
  layer(p, (q) => ashlar(q, 6, F + 36, S - 12, 4, 2));
  p.rect(9, F + 37, S - 18, 2, (x) => (x % 3 ? AETH[1] : AETH[2]));
  for (const x of [3, S - 11]) teamBand(p, x + 1, F + 2, 6);
}

// ---------------------------------------------------------------------------
// Undrunk Cloister (arcane): a square cloister of low arcades built round a ley stone, the
// sleeper's stone glowing with runes, two small domes at the back corners.

function cloister(p: Pix, F: number, S: number) {
  // the back arcade, its corner domes
  layer(p, (q) => {
    ashlar(q, 3, F + 6, S - 6, 14, 3);
    band(q, 2, F + 4, S - 4, 2);
  });
  for (let x = 9; x < S - 6; x += 8) layer(p, (q) => arch(q, x, F + 20, 5, 10, true));
  for (const x of [8, S - 8]) layer(p, (q) => dome(q, x, F + 4, 6, 7));
  // the sleeper's stone in the court
  layer(p, (q) => {
    for (let y = F - 16; y < F + 32; y++) {
      const t = (y - (F - 16)) / 48;
      const hw = t < 0.12 ? 2 + t * 16 : 4;
      for (let x = Math.round(24 - hw); x < Math.round(24 + hw); x++) q.set(x, y, LIME[x < 22 ? 3 : x < 26 ? 2 : 1]);
    }
  });
  for (const y of [F - 6, F + 2, F + 10, F + 18]) {
    p.set(23, y, AETH[3]);
    p.set(24, y + 1, AETH[2]);
  }
  // the side walls, low, and the front arcade's piers
  layer(p, (q) => {
    ashlar(q, 3, F + 20, 6, 20, 3);
    ashlar(q, S - 9, F + 20, 6, 20, 3);
    ashlar(q, 3, F + 36, 14, 5, 3);
    ashlar(q, S - 17, F + 36, 14, 5, 3);
    teamBand(q, 4, F + 22, 4);
    teamBand(q, S - 8, F + 22, 4);
  });
  // a ring of aether in the court's flags round the stone
  p.ellipse(24, F + 33, 9, 3, (x, y, nx, ny) => (nx * nx + ny * ny > 0.6 ? AETH[(x + y) % 3 ? 1 : 2] : null));
}

// ---------------------------------------------------------------------------
// Kite Loft (aviary): a tall square tower with an open loft under a copper cap, a bronze boom
// flying a canvas kite on a tether.

function kiteLoft(p: Pix, F: number, S: number) {
  layer(p, (q) => {
    ashlar(q, 4, F + 16, 22, 24, 3);
    band(q, 3, F + 14, 24, 2);
    ashlar(q, 9, F - 20, 12, 38, 3);
    band(q, 7, F - 24, 16, 4);
  });
  layer(p, (q) => {
    arch(q, 15, F - 6, 8, 14);
    arch(q, 15, F + 40, 6, 10, true);
  });
  // the boom and the kite: a canvas diamond on bronze spars, a team stripe, its tether
  duct(p, 21, F - 14, 38, F - 18);
  layer(p, (q) => {
    q.poly(
      [
        [38, F - 30],
        [45, F - 18],
        [38, F - 4],
        [31, F - 18],
      ],
      (x, y) => (x < 38 ? (y < F - 18 ? 0xb8b094 : 0x9a9278) : y < F - 18 ? 0x8a8268 : 0x726a54),
    );
    q.line(38, F - 29, 38, F - 5, BRONZE[1]);
    q.line(32, F - 18, 44, F - 18, BRONZE[1]);
    q.rect(35, F - 22, 7, 2, TEAM[2]);
  });
  for (let y = F - 4; y < F + 8; y++) p.set(38 - ((y - F) >> 2), y, BRONZE[0]);
  // the tether's winch on the roof of the base, and lamps
  layer(p, (q) => lamp(q, 6, F + 22));
  layer(p, (q) => lamp(q, 21, F + 22));
  seam(p, 6, F + 34, 18);
}

// ---------------------------------------------------------------------------
// Golem Pit (workshop): a sunken pit ringed in coping stones, a great golem rising out of it to
// the shoulders, its face-slot lit, a bronze jib crane lifting its arm.

function golemPit(p: Pix, F: number, S: number) {
  const cx = S / 2;
  layer(p, (q) => q.ellipse(cx, F + 28, 21, 10, (x, y, nx, ny) => (nx * nx + ny * ny > 0.62 ? LIME[ny < 0 ? 3 : 1] : VOID)));
  // the golem: head and shoulders out of the dark
  layer(p, (q) => {
    q.rect(cx - 10, F + 18, 20, 12, LIME[2]);
    q.rect(cx - 10, F + 18, 20, 1, LIME[3]);
    q.rect(cx - 5, F + 8, 10, 10, LIME[3]);
    q.rect(cx - 5, F + 8, 2, 10, LIME[4]);
    q.rect(cx + 3, F + 8, 2, 10, LIME[1]);
  });
  p.rect(cx - 3, F + 12, 6, 1, AETH[3]);
  p.rect(cx - 2, F + 22, 4, 4, AETH[1]);
  p.set(cx - 1, F + 23, AETH[3]);
  // the jib crane: a post at the rim, a boom over the pit, a chain to the golem's shoulder
  layer(p, (q) => {
    ashlar(q, 2, F - 6, 6, 38, 3);
    q.rect(2, F - 9, 22, 3, BRONZE[2]);
    q.rect(2, F - 9, 22, 1, BRONZE[3]);
  });
  for (let y = F - 6; y < F + 18; y++) p.set(20, y, y % 2 ? BRONZE[1] : BRONZE[0]);
  teamBand(p, 2, F + 2, 6);
  channel(p, cx + 14, F + 34, 10);
}

// ---------------------------------------------------------------------------
// Sluice Works (mine works): the vein's heap with a bronze sluice running out of its mouth to a
// small domed pump-house that draws the ore up; the owner's pennant on it.

function sluiceWorks(p: Pix, F: number, S: number, vein: Vein = 'rich') {
  const base = new Pix(S, S + 18);
  goldMine(base, 18, S, true, vein);
  p.blit(base, 0, F - 18);
  layer(p, (q) => {
    ashlar(q, 34, F + 22, 12, 16, 3);
    band(q, 33, F + 20, 14, 2);
    dome(q, 40, F + 20, 6, 6);
    q.rect(39, F + 11, 2, 3, BRONZE[3]);
  });
  layer(p, (q) => arch(q, 40, F + 38, 5, 8, vein !== 'spent'));
  // the sluice: a bronze trough from the mouth along the apron into the pump-house
  duct(p, 24, F + 41, 34, F + 41);
  if (vein !== 'spent') for (let x = 25; x < 34; x += 3) p.set(x, F + 41, ORE[2]);
  teamBand(p, 35, F + 24, 10);
}

/** The Sluice Works drawn over a vein running thin or worked out. */
export function sluiceWorksVein(vein: Vein): Pix {
  const p = new Pix(48, 48 + 30);
  sluiceWorks(p, 30, 48, vein);
  return p;
}

// ---------------------------------------------------------------------------
// The Coping Wall: dressed limestone under a flat verdigris coping (no merlons: that is the
// Lionguard's wall), an aether seam along its course, a bronze-capped pier where runs meet.
// World-aligned periods that divide 16, so neighbouring pieces join seamlessly.

export function copingWall(links: number): Pix {
  const p = new Pix(16, 18);
  const n = links & 1,
    e = links & 2,
    s = links & 4,
    w = links & 8;
  const runH = (x0: number, x1: number) => {
    for (let x = x0; x < x1; x++) {
      p.set(x, 4, INK);
      p.set(x, 5, VERD[3]);
      p.set(x, 6, VERD[2]);
      p.set(x, 7, VERD[0]);
      for (let y = 8; y < 16; y++) {
        const joint = y === 11 || y === 14 || (x + (y > 11 ? 4 : 0)) % 8 === 7;
        p.set(x, y, joint ? LIME[1] : y === 8 ? LIME[4] : LIME[3]);
      }
      if (x % 8 === 3) p.set(x, 12, AETH[2]);
      p.set(x, 16, LIME[0]);
      p.set(x, 17, INK);
    }
  };
  const runV = (y0: number, y1: number) => {
    for (let y = y0; y < y1; y++) {
      p.set(5, y, INK);
      p.set(6, y, VERD[3]);
      for (let x = 7; x < 10; x++) p.set(x, y, VERD[2]);
      p.set(10, y, VERD[0]);
      p.set(11, y, LIME[1]);
      p.set(12, y, INK);
    }
  };
  if (n) runV(0, 6);
  if (w) runH(0, 8);
  if (e) runH(8, 16);
  if (s) runV(8, 18);
  // the pier
  layer(p, (q) => {
    ashlar(q, 4, 4, 8, 13, 3);
    band(q, 3, 2, 10, 3);
    q.rect(7, 0, 2, 2, BRONZE[3]);
  });
  p.set(7, 9, AETH[3]);
  p.set(8, 10, AETH[2]);
  return p;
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


export const WELL_HERO: Partial<Record<BuildingKey, Hero>> = {
  hall: hero(4, 26, (p, F, S) => seat(p, F, S, 0), [{ x: 32, y: 8, kind: 'magic' }]),
  keep: hero(4, 30, (p, F, S) => seat(p, F, S, 1), [{ x: 32, y: 6, kind: 'magic' }, { x: 10, y: 12, kind: 'steam' }]),
  castle: hero(4, 38, (p, F, S) => seat(p, F, S, 2), [{ x: 32, y: 4, kind: 'magic' }, { x: 10, y: 18, kind: 'steam' }]),
  barracks: hero(3, 14, wrightingFloor),
  mill: hero(3, 12, masonsLodge),
  smith: hero(3, 26, bronzeKiln, [{ x: 20, y: 8, kind: 'smoke' }]),
  stables: hero(3, 18, striderGantry),
  arcane: hero(3, 24, cloister, [{ x: 24, y: 10, kind: 'magic' }]),
  aviary: hero(3, 34, kiteLoft),
  workshop: hero(3, 14, golemPit, [{ x: 24, y: 30, kind: 'steam' }]),
  mineworks: hero(3, 30, (p, F, S) => sluiceWorks(p, F, S)),
  conduit: hero(1, 14, (p, F) => conduit(p, F), [{ x: 8, y: 5, kind: 'magic' }]),
  puddle: hero(1, 0, (p, F) => pool(p, F), [{ x: 8, y: 9, kind: 'magic' }]),
  leywell: hero(2, 14, cistern, [{ x: 16, y: 8, kind: 'magic' }]),
  tower: hero(2, 22, spillgate, [{ x: 16, y: 18, kind: 'magic' }]),
  // (their tower upgrades are Spillgates too: without these they fell through to the Lionguard's)
  guardtower: hero(2, 22, spillgate, [{ x: 16, y: 18, kind: 'magic' }]),
  cannontower: hero(2, 22, spillgate, [{ x: 16, y: 18, kind: 'magic' }]),
};
