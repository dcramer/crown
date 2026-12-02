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
// bronze, saturated enough that weathering keeps it metal (it greyed to timber brown) and green
// enough that the team swap (mw.ts toCyan) leaves it alone
const BRONZE = [0x4a340c, 0x7a5612, 0xa8761e, 0xd0943a];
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
  // (courses of four rows and blocks eight wide, each block a shade of its own: a fine even grid
  // read as brick, not dressed limestone)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const row = (j / 4) | 0;
      const bx = ((i + (row % 2) * 4) / 8) | 0;
      const joint = j % 4 === 3 || (i + (row % 2) * 4) % 8 === 7;
      const lit = i === 0 || j === 0;
      const dark = i >= w - 2 || j === h - 1;
      const tone = hash2(x + bx * 8, y + row, 5) < 0.3 ? -1 : hash2(x + bx * 8, y + row, 6) < 0.15 ? 1 : 0;
      const k = joint ? base - 2 : lit ? base + 1 : dark ? base - 1 : base + tone;
      q.set(x + i, y + j, LIME[Math.max(0, Math.min(4, k))]);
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

/** The owner's pennant on a bronze staff, flying right from (x, y) (the staff's foot). */
function pennant(p: Pix, x: number, y: number, h = 10) {
  layer(p, (q) => {
    q.rect(x, y - h, 1, h, BRONZE[2]);
    for (let j = 0; j < 5; j++) q.rect(x + 1, y - h + j, 7 - Math.abs(j - 2) * 2, 1, TEAM[j < 2 ? 3 : j < 4 ? 2 : 1]);
  });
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
      for (const x of [0, S - 7]) {
        ashlar(q, x, F - 10, 7, 56, 3);
        q.rect(x, F - 14, 7, 4, BRONZE[2]);
        q.rect(x, F - 14, 7, 1, BRONZE[3]);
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
    // (two big arches a wing: four small ones read as a comb)
    for (const x of [12, S - 12]) layer(p, (q) => arch(q, x, F + 44, 8, 10));
    for (const x of [9, S - 11]) p.rect(x, wingTop - 13, 2, 1, AETH[2]);
  }
  if (tier >= 2) {
    for (let x = cx - 9; x < cx + 9; x += 6) layer(p, (q) => arch(q, x + 2, dTop - 1, 4, 6));
    // each pylon's lens, set under its bronze cap
    for (const x of [1, S - 6]) {
      p.rect(x + 1, F - 9, 3, 3, AETH[2]);
      p.set(x + 1, F - 9, AETH[3]);
    }
  }
  // ducts down the drum's flanks into the wings
  duct(p, dx + 1, dTop + 6, dx + 1, F + 42);
  duct(p, dx + dw - 3, dTop + 6, dx + dw - 3, F + 42);
  // seams along the wings and the channel out of the mouth to a basin
  seam(p, 5, F + 38, 14);
  seam(p, S - 19, F + 38, 14);
  pennant(p, 4, wingTop - 2);
  pennant(p, S - 5, wingTop - 2);
  // the spill: a shallow basin on the ground before the door, rimmed in stone (a channel running
  // off the footprint to a disc read as a lollipop)
  p.ellipse(cx, F + 49, 9, 3, (x, y, nx, ny) => (nx * nx + ny * ny > 0.62 ? LIME[ny < 0 ? 1 : 3] : AETH[nx * -0.5 + ny * -0.8 > 0.3 ? 2 : 1]));
  p.set(cx - 3, F + 48, AETH[3]);
}

// ---------------------------------------------------------------------------
// Wrighting Floor (barracks): an open hall on square piers under a flat copper roof; a wrought
// stands half-built inside, its face-slot already lit, a gantry hook over it.

function wrightingFloor(p: Pix, F: number, S: number) {
  // a hall of dressed stone under a flat copper roof, a great arched door with a wrought standing
  // half-built on its cradle inside, a gantry crane on the roof (an open frame with the wrought in it
  // read as a toy in its box)
  layer(p, (q) => {
    ashlar(q, 2, F + 2, S - 4, 38, 3);
    band(q, 1, F - 1, S - 2, 4);
    teamBand(q, S / 2 - 8, F + 4, 16);
  });
  layer(p, (q) => arch(q, S / 2, F + 40, 18, 28, true));
  // the wrought in the door: block body, plated, its face-slot lit
  layer(p, (q) => {
    q.rect(19, F + 22, 10, 12, LIME[3]);
    q.rect(19, F + 22, 2, 12, LIME[4]);
    q.rect(20, F + 24, 8, 4, BRONZE[2]);
    q.rect(20, F + 24, 8, 1, BRONZE[3]);
    q.rect(21, F + 16, 6, 6, LIME[4]);
    q.rect(25, F + 16, 2, 6, LIME[2]);
  });
  p.rect(22, F + 18, 4, 1, AETH[3]);
  for (const x of [6, S - 9]) layer(p, (q) => lamp(q, x, F + 12));
  // the crane on the roof, its jib over the door
  layer(p, (q) => {
    q.rect(5, F - 12, 3, 12, BRONZE[2]);
    q.rect(5, F - 12, 1, 12, BRONZE[3]);
    q.rect(5, F - 13, 22, 2, BRONZE[2]);
    q.rect(5, F - 13, 22, 1, BRONZE[3]);
  });
  for (let y = F - 11; y < F - 2; y++) p.set(25, y, y % 2 ? BRONZE[1] : BRONZE[0]);
  seam(p, 5, F + 36, S - 10);
  pennant(p, S - 5, F - 1);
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
  // a bottle kiln of coursed stone, two bronze bands round it, its neck smoking, a firemouth roaring
  // in its kiln-house, a casting floor beside it (an even-striped cone read as a traffic cone)
  const cx = 20;
  layer(p, (q) => {
    for (let y = F - 16; y < F + 22; y++) {
      const t = (y - (F - 16)) / 38;
      const hw = t < 0.3 ? 4 + t * 8 : 6.4 + (t - 0.3) * 16;
      for (let x = Math.round(cx - hw); x < Math.round(cx + hw); x++) {
        const u = (x + 0.5 - (cx - hw)) / (hw * 2);
        const course = (y + (((x / 6) | 0) & 1) * 2) % 4 === 0;
        q.set(x, y, course ? LIME[0] : LIME[u < 0.25 ? 3 : u < 0.7 ? 2 : u < 0.88 ? 1 : 0]);
      }
    }
    for (const y of [F - 2, F + 12]) {
      const t = (y - (F - 16)) / 38;
      const hw = t < 0.3 ? 4 + t * 8 : 6.4 + (t - 0.3) * 16;
      q.rect(Math.round(cx - hw), y, Math.round(hw * 2), 2, BRONZE[1]);
      q.rect(Math.round(cx - hw), y, Math.round(hw * 2), 1, BRONZE[2]);
    }
  });
  // the kiln-house at its foot, the firemouth in it
  layer(p, (q) => {
    ashlar(q, 6, F + 20, 28, 18, 3);
    band(q, 5, F + 18, 30, 3);
  });
  layer(p, (q) => {
    q.rect(cx - 4, F + 26, 8, 12, FIRE[0]);
    q.ellipse(cx, F + 26, 4, 3, (x, y) => (y <= F + 26 ? FIRE[0] : null));
  });
  p.rect(cx - 2, F + 30, 4, 7, FIRE[2]);
  p.rect(cx - 1, F + 33, 2, 4, FIRE[3]);
  p.rect(cx - 2, F - 17, 4, 1, FIRE[2]);
  // the casting floor
  layer(p, (q) => {
    for (const x of [36, 44]) ashlar(q, x, F + 18, 3, 20, 3);
    band(q, 34, F + 14, 13, 4);
  });
  layer(p, (q) => {
    q.rect(38, F + 32, 6, 4, BRONZE[1]);
    q.rect(38, F + 32, 6, 1, BRONZE[3]);
  });
  p.rect(39, F + 31, 4, 1, FIRE[2]);
  teamBand(p, 12, F + 23, 16);
  pennant(p, 46, F + 14, 9);
}

// ---------------------------------------------------------------------------
// Strider Gantry (stables): two limestone piers carrying a riveted bronze gantry, a Strider hung
// in it on chains, its long legs folded; a dock of aether below.

function striderGantry(p: Pix, F: number, S: number) {
  // a long stable-hall of stone under a copper roof, two arched stalls with a strider's legs in the
  // dark of one, and a Strider standing out before it, a walker on four jointed legs (a bowl hung on
  // legs in a gate read as a bug or a brazier)
  layer(p, (q) => {
    ashlar(q, 2, F + 4, S - 4, 24, 3);
    band(q, 1, F + 1, S - 2, 4);
    teamBand(q, S / 2 - 7, F + 6, 14);
  });
  for (const x of [12, S - 12]) layer(p, (q) => arch(q, x, F + 28, 12, 18));
  for (const x of [8, 14]) p.line(x, F + 20, x + 1, F + 27, BRONZE[1]);
  // the Strider before the hall: a bronze body like an upturned boat, its face-slot lit, on four
  // legs bent at the knee
  for (const [x0, x1, x2] of [[19, 14, 16], [23, 21, 22], [29, 31, 30], [33, 38, 36]] as const)
    layer(p, (q) => {
      q.line(x0, F + 26, x1, F + 32, BRONZE[1]);
      q.line(x1, F + 32, x2, F + 42, BRONZE[1]);
      q.set(x1, F + 32, BRONZE[3]);
    });
  layer(p, (q) => {
    q.ellipse(26, F + 22, 9, 5, (x, y, nx, ny) => (y < F + 19 ? null : BRONZE[-nx * 0.5 - ny * 0.8 > 0.3 ? 3 : nx > 0.5 ? 1 : 2]));
    q.rect(18, F + 18, 17, 2, VERD[2]);
  });
  p.rect(23, F + 22, 6, 1, AETH[3]);
  pennant(p, 4, F + 1);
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
    // a low front arcade closes the court (cut away, the cloister read as a ruin)
    ashlar(q, 3, F + 30, 15, 11, 3);
    ashlar(q, S - 18, F + 30, 15, 11, 3);
    band(q, 2, F + 28, 17, 2);
    band(q, S - 19, F + 28, 17, 2);
    teamBand(q, 4, F + 22, 4);
    teamBand(q, S - 8, F + 22, 4);
  });
  for (const x of [10, S - 10]) layer(p, (q) => arch(q, x, F + 41, 5, 8));
  // aether welling at the stone's foot, above the front arcade
  for (let x = 18; x < 31; x++) if ((x & 1) === 0 || x === 24) p.set(x, F + 28, x === 24 ? AETH[3] : AETH[1]);
  pennant(p, 3, F + 4, 8);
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
  pennant(p, 9, F - 24, 8);
}

// ---------------------------------------------------------------------------
// Golem Pit (workshop): a sunken pit ringed in coping stones, a great golem rising out of it to
// the shoulders, its face-slot lit, a bronze jib crane lifting its arm.

function golemPit(p: Pix, F: number, S: number) {
  // a walled casting-yard: a low wall of dressed stone round the pit with a gate, a great golem rising
  // out of it to the chest above the wall, its face-slot lit, a crane on a stone pier lifting its arm
  // (an open pit with a crane read as a gallows over a well)
  const cx = S / 2;
  // the golem behind the front wall
  layer(p, (q) => {
    q.rect(cx - 11, F + 12, 22, 14, LIME[2]);
    q.rect(cx - 11, F + 12, 4, 14, LIME[3]);
    q.rect(cx + 7, F + 12, 4, 14, LIME[1]);
    q.rect(cx - 6, F, 12, 12, LIME[3]);
    q.rect(cx - 6, F, 3, 12, LIME[4]);
    q.rect(cx + 3, F, 3, 12, LIME[1]);
    q.rect(cx - 6, F, 12, 2, BRONZE[2]);
    q.rect(cx - 12, F + 12, 7, 3, BRONZE[2]);
    q.rect(cx + 5, F + 12, 7, 3, BRONZE[1]);
  });
  p.rect(cx - 6, F + 3, 12, 1, LIME[1]);
  p.rect(cx - 4, F + 5, 8, 1, AETH[3]);
  p.rect(cx - 2, F + 16, 4, 4, AETH[2]);
  p.set(cx - 1, F + 17, AETH[3]);
  // the crane's pier and jib
  layer(p, (q) => {
    ashlar(q, S - 9, F - 10, 7, 46, 3);
    q.rect(cx + 4, F - 13, S - cx - 4, 3, BRONZE[2]);
    q.rect(cx + 4, F - 13, S - cx - 4, 1, BRONZE[3]);
  });
  for (let y = F - 10; y < F + 12; y++) p.set(cx + 6, y, y % 2 ? BRONZE[1] : BRONZE[0]);
  // the yard wall in front, its gate
  layer(p, (q) => {
    ashlar(q, 2, F + 24, S - 4, 14, 3);
    band(q, 1, F + 22, S - 2, 3);
  });
  layer(p, (q) => arch(q, 12, F + 38, 8, 12, true));
  teamBand(p, 22, F + 26, 14);
  pennant(p, 3, F + 22, 8);
}

// ---------------------------------------------------------------------------
// Sluice Works (mine works): the vein's heap with a bronze sluice running out of its mouth to a
// small domed pump-house that draws the ore up; the owner's pennant on it.

function sluiceWorks(p: Pix, F: number, S: number, vein: Vein = 'rich') {
  const base = new Pix(S, S + 18);
  goldMine(base, 18, S, true, vein, true);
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
  pennant(p, 46, F + 18, 9);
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
  // a sluice tower: a tapering shaft of dressed stone under a copper cap (no merlons: that is a
  // Lionguard keep), a bronze spout jutting from its face with the lens that fires the beam, and
  // the spill-channel at its foot
  const cx = S / 2;
  layer(p, (q) => {
    // battered base, then the shaft
    ashlar(q, 3, F + S - 12, S - 6, 10, 2);
    ashlar(q, 7, F - 12, S - 14, S + 2, 3);
    band(q, 5, F - 14, S - 10, 3);
    dome(q, cx, F - 14, 8, 7);
    q.rect(cx - 1, F - 24, 2, 3, BRONZE[3]);
    teamBand(q, 8, F - 8, S - 16);
  });
  // the lens facing out over the field: a round aether eye in a heavy bronze ring on the shaft's
  // face (a spout off the side read as a shop sign)
  layer(p, (q) => q.ellipse(cx, F + 2, 6, 6, (x, y, nx, ny) => BRONZE[-nx * 0.6 - ny * 0.8 > 0.35 ? 3 : nx + ny > 0.6 ? 1 : 2]));
  p.ellipse(cx, F + 2, 4, 4, (x, y, nx, ny) => AETH[nx * nx + ny * ny < 0.2 ? 3 : nx * -0.5 + ny * -0.7 > 0.2 ? 2 : 1]);
  p.set(cx - 2, F, AETH[3]);
  pennant(p, 6, F - 14, 8);
  layer(p, (q) => arch(q, cx, F + S - 4, 6, 10, true));
  seam(p, 9, F + 10, S - 18);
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
  barracks: hero(3, 16, wrightingFloor),
  mill: hero(3, 12, masonsLodge),
  smith: hero(3, 26, bronzeKiln, [{ x: 20, y: 9, kind: 'smoke' }]),
  stables: hero(3, 18, striderGantry),
  arcane: hero(3, 24, cloister, [{ x: 24, y: 10, kind: 'magic' }]),
  aviary: hero(3, 34, kiteLoft),
  workshop: hero(3, 16, golemPit, [{ x: 24, y: 20, kind: 'steam' }]),
  mineworks: hero(3, 30, (p, F, S) => sluiceWorks(p, F, S)),
  conduit: hero(1, 14, (p, F) => conduit(p, F), [{ x: 8, y: 5, kind: 'magic' }]),
  puddle: hero(1, 0, (p, F) => pool(p, F), [{ x: 8, y: 9, kind: 'magic' }]),
  leywell: hero(2, 14, cistern, [{ x: 16, y: 8, kind: 'magic' }]),
  tower: hero(2, 26, spillgate, [{ x: 16, y: 28, kind: 'magic' }]),
  // (their tower upgrades are Spillgates too: without these they fell through to the Lionguard's)
  guardtower: hero(2, 26, spillgate, [{ x: 16, y: 28, kind: 'magic' }]),
  cannontower: hero(2, 26, spillgate, [{ x: 16, y: 28, kind: 'magic' }]),
};
