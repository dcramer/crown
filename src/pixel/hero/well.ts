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
// (green kept over red/1.45 so the team swap, mw.ts toCyan, leaves it fire, not side 0's cyan)
const FIRE = [0x6a5028, 0xb88038, 0xe0a848, 0xf8d878];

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
// Wrighting Floor (barracks): a stone hall open along its front, a forge at one end of the floor
// and a wrought standing on its cradle under a gantry, its arm swung in on a chain to be fitted.

function wrightingFloor(p: Pix, F: number, S: number) {
  // (an arched door with a wrought standing in it read as a figure in a framed box: the whole front
  // is open, so the floor and its work are the building)
  layer(p, (q) => {
    ashlar(q, 2, F - 2, S - 4, 40, 3);
    band(q, 1, F - 5, S - 2, 4);
    teamBand(q, S / 2 - 8, F, 16);
  });
  // the floor: dark, warm toward the forge at the right, aether running in a channel across it
  for (let y = F + 5; y < F + 38; y++)
    for (let x = 7; x < S - 7; x++) {
      const warm = x > 30 ? (x - 30) / 11 + (y - F - 5) / 60 : 0;
      p.set(x, y, warm > 0.7 ? FIRE[0] : (x + y * 3) % 11 === 0 && y < F + 24 ? 0x221e18 : VOID);
    }
  for (let x = 7; x < S - 7; x++) p.set(x, F + 37, x > 30 ? FIRE[1] : x % 4 ? AETH[0] : AETH[1]);
  // a bronze lintel over the opening, the gantry rail just inside it
  layer(p, (q) => {
    q.rect(5, F + 3, S - 10, 3, BRONZE[2]);
    q.rect(5, F + 3, S - 10, 1, BRONZE[3]);
    for (let x = 7; x < S - 7; x += 5) q.set(x, F + 4, BRONZE[0]);
  });
  // the forge at the right end, its mouth bright
  layer(p, (q) => {
    ashlar(q, 33, F + 20, 8, 18, 3);
    q.rect(34, F + 26, 5, 7, FIRE[1]);
  });
  p.rect(35, F + 27, 3, 6, FIRE[2]);
  p.rect(35, F + 29, 3, 4, FIRE[3]);
  for (let x = 29; x < S - 7; x += 2) p.set(x, F + 38, FIRE[2]);
  // a rack of tools on the left wall: tongs, a hammer, a chisel
  layer(p, (q) => {
    q.rect(8, F + 10, 6, 1, BRONZE[1]);
    q.rect(9, F + 11, 1, 6, LIME[3]);
    q.rect(11, F + 11, 1, 5, LIME[3]);
    q.rect(10, F + 16, 3, 2, LIME[2]);
    q.rect(13, F + 11, 1, 4, BRONZE[2]);
  });
  // the cradle and the wrought on it: legs, a plated chest, a lit face-slot; one arm on, one off
  layer(p, (q) => {
    ashlar(q, 13, F + 33, 14, 5, 4);
    q.rect(15, F + 25, 4, 8, LIME[3]);
    q.rect(21, F + 25, 4, 8, LIME[2]);
    q.poly([[13, F + 13], [27, F + 13], [25, F + 26], [15, F + 26]], (x) => LIME[x < 17 ? 4 : x < 24 ? 3 : 2]);
    q.rect(15, F + 17, 10, 4, BRONZE[2]);
    q.rect(15, F + 17, 10, 1, BRONZE[3]);
    q.rect(10, F + 13, 4, 12, LIME[3]);
    q.rect(10, F + 13, 1, 12, LIME[4]);
    q.ellipse(12, F + 13, 3, 2.5, (_x, _y, nx, ny) => BRONZE[-nx - ny > 0.4 ? 3 : 2]);
    q.rect(17, F + 6, 7, 7, LIME[4]);
    q.rect(22, F + 6, 2, 7, LIME[2]);
    q.rect(17, F + 5, 7, 2, BRONZE[2]);
  });
  p.rect(18, F + 10, 5, 1, AETH[3]);
  p.rect(19, F + 21, 2, 2, AETH[2]);
  // the empty shoulder socket, and the arm swung in on its chain from the rail
  p.rect(26, F + 14, 2, 3, VOID);
  for (let y = F + 6; y < F + 15; y++) p.set(30, y, y % 2 ? BRONZE[1] : BRONZE[3]);
  layer(p, (q) => {
    q.rect(29, F + 15, 4, 11, LIME[3]);
    q.rect(29, F + 15, 1, 11, LIME[4]);
    q.rect(28, F + 15, 6, 2, BRONZE[2]);
    q.rect(28, F + 25, 6, 3, LIME[2]);
  });
  // parts in the yard before the floor: a chest-plate and a spare head
  layer(p, (q) => {
    q.rect(6, F + 41, 8, 3, BRONZE[2]);
    q.rect(6, F + 41, 8, 1, BRONZE[3]);
    q.rect(36, F + 40, 5, 4, LIME[3]);
    q.rect(36, F + 40, 1, 4, LIME[4]);
  });
  p.rect(37, F + 42, 3, 1, VOID);
  for (const x of [3, S - 5]) layer(p, (q) => lamp(q, x, F + 12));
  pennant(p, S - 6, F - 5);
}

// ---------------------------------------------------------------------------
// Mason's Lodge (mill): a square lodge under a copper shed roof, a yard of cut blocks stacked
// beside it under a bronze hoist lifting one more, and a banker before it where a block is dressed.

function masonsLodge(p: Pix, F: number, S: number) {
  // (a lodge and three blocks read as a plain box: the yard's work is the building now)
  layer(p, (q) => {
    ashlar(q, 3, F + 8, 22, 28, 3);
    // a copper shed roof falling to the front
    for (let j = 0; j < 7; j++) band(q, 2 - (j > 4 ? 1 : 0), F + 1 + j, 24 + (j > 4 ? 2 : 0), 1);
    q.rect(2, F + 8, 24, 1, VERD[0]);
    teamBand(q, 7, F + 11, 12);
  });
  layer(p, (q) => arch(q, 14, F + 36, 10, 15, true));
  for (const x of [4, 20]) layer(p, (q) => lamp(q, x, F + 16));
  // a bronze hoist over the yard: sheer legs, a beam, a block rising on its chain
  layer(p, (q) => {
    q.line(29, F + 36, 36, F - 4, BRONZE[2]);
    q.line(46, F + 36, 39, F - 4, BRONZE[1]);
    q.rect(34, F - 6, 8, 2, BRONZE[3]);
    q.rect(34, F - 5, 8, 1, BRONZE[1]);
  });
  for (let y = F - 3; y < F + 8; y++) p.set(38, y, (y & 1) ? BRONZE[1] : BRONZE[3]);
  layer(p, (q) => {
    q.rect(37, F + 8, 3, 1, BRONZE[2]);
    ashlar(q, 34, F + 9, 9, 6, 3);
  });
  // the stack of cut blocks, fresh faces pale: three, two, one
  for (const [x, y] of [[26, F + 37], [33, F + 37], [40, F + 37], [29, F + 31], [36, F + 31], [33, F + 25]] as const)
    layer(p, (q) => {
      ashlar(q, x, y, 7, 6, 3);
      q.rect(x, y, 7, 1, LIME[4]);
    });
  // the banker before the lodge: a stone bench, a block on it half dressed, mallet and chisel
  const DARK_WOOD = 0x4a3a28;
  layer(p, (q) => {
    q.rect(3, F + 42, 3, 4, LIME[2]);
    q.rect(15, F + 42, 3, 4, LIME[2]);
    q.rect(2, F + 40, 17, 2, LIME[3]);
    q.rect(2, F + 40, 17, 1, LIME[4]);
    // the block: rough on the right, dressed smooth on the left
    q.rect(6, F + 34, 9, 6, LIME[3]);
    q.rect(6, F + 34, 4, 6, LIME[4]);
    for (const [x, y] of [[11, F + 35], [13, F + 37], [12, F + 38], [14, F + 35]]) q.set(x, y, LIME[1]);
  });
  // a bronze-headed mallet on the bench, the chisel at the block's shoulder
  layer(p, (q) => {
    q.rect(15, F + 36, 3, 4, BRONZE[2]);
    q.rect(15, F + 36, 1, 4, BRONZE[3]);
    q.line(18, F + 37, 21, F + 34, DARK_WOOD);
    q.rect(9, F + 30, 1, 4, BRONZE[3]);
  });
  // chips of stone in the yard
  for (const [x, y] of [[21, F + 44], [24, F + 41], [19, F + 46], [26, F + 45], [8, F + 47]]) p.set(x, y, LIME[4]);
  seam(p, 4, F + 33, 6);
  seam(p, 18, F + 33, 6);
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
// Strider Gantry (stables): a stone hall with a wide forge-lit bay, a bronze gantry on two piers
// over it, and a Strider half-built under the beam: its hull hung on chains, two legs fitted, a
// third laid on trestles in front waiting its turn.

/** A Strider's leg: hip down to a knee bent back, the shin down to a broad foot, a stone knee-cap. */
function striderLeg(q: Pix, hx: number, hy: number, kx: number, ky: number, fx: number, fy: number) {
  for (let o = 0; o < 3; o++) {
    const c = BRONZE[o === 0 ? 3 : o === 2 ? 1 : 2];
    q.line(hx + o, hy, kx + o, ky, c);
    q.line(kx + o, ky, fx + o, fy, c);
  }
  q.rect(fx - 1, fy, 6, 2, BRONZE[1]);
  q.rect(fx - 1, fy, 6, 1, BRONZE[2]);
  q.rect(kx - 1, ky - 1, 4, 3, LIME[3]);
  q.set(kx - 1, ky - 1, LIME[4]);
}

function striderGantry(p: Pix, F: number, S: number) {
  // (a walker standing alone before a door read as a bug or a table: here it is plainly being built)
  // the hall's back wall and the dark of its bay, warm at the forge end
  layer(p, (q) => {
    ashlar(q, 4, F - 2, S - 8, 32, 3);
    band(q, 3, F - 5, S - 6, 4);
  });
  for (let y = F + 6; y < F + 30; y++)
    for (let x = 9; x < S - 9; x++) {
      const warm = x < 18 ? (18 - x) / 9 + (y - F - 6) / 48 : 0;
      p.set(x, y, warm > 0.75 ? FIRE[0] : (x + y) % 7 === 0 && y < F + 20 ? 0x221e18 : VOID);
    }
  for (let x = 9; x < S - 9; x++) p.set(x, F + 29, x < 18 ? FIRE[1] : x % 4 ? AETH[0] : AETH[1]);
  // the forge in the bay's left corner, its mouth roaring
  layer(p, (q) => {
    ashlar(q, 9, F + 18, 8, 12, 3);
    q.rect(10, F + 22, 5, 6, FIRE[1]);
  });
  p.rect(11, F + 23, 3, 5, FIRE[2]);
  p.rect(11, F + 25, 3, 3, FIRE[3]);
  for (let x = 9; x < 20; x += 2) p.set(x, F + 30, FIRE[2]);
  // the far legs' sockets still empty; the hull hung on its chains, head to the right, face-slot lit
  for (const x of [19, 28]) for (let y = F - 6; y < F + 12; y++) p.set(x, y, y % 2 ? BRONZE[1] : BRONZE[3]);
  layer(p, (q) => {
    q.ellipse(23, F + 16, 10, 6, (x, y, nx, ny) => {
      if (ny > 0.55) return LIME[1];
      const v = -nx * 0.5 - ny * 0.8;
      return BRONZE[v > 0.45 ? 3 : v > -0.1 ? 2 : 1];
    });
    q.rect(16, F + 10, 14, 2, VERD[2]);
    q.rect(16, F + 10, 14, 1, VERD[3]);
    // the neck pushed forward and up to the head: a limestone mask under a bronze cowl
    q.poly([[30, F + 16], [33, F + 10], [35, F + 12], [33, F + 18]], BRONZE[1]);
    q.rect(32, F + 5, 8, 9, LIME[3]);
    q.rect(32, F + 5, 2, 9, LIME[4]);
    q.rect(38, F + 5, 2, 9, LIME[2]);
    q.rect(31, F + 4, 10, 2, BRONZE[2]);
    q.rect(31, F + 4, 10, 1, BRONZE[3]);
  });
  p.rect(33, F + 9, 6, 2, VOID);
  p.rect(34, F + 9, 5, 1, AETH[3]);
  for (let x = 15; x < 32; x += 3) p.set(x, F + 17, BRONZE[0]);
  // the two legs already fitted, feet down on the bay floor
  layer(p, (q) => {
    // knees bent back, both the same way, as a walker's are (bowed apart they read as a table's)
    striderLeg(q, 16, F + 20, 13, F + 26, 16, F + 32);
    striderLeg(q, 28, F + 20, 25, F + 26, 28, F + 32);
  });
  // the gantry: two stone piers in front of the hall carrying a riveted bronze beam
  layer(p, (q) => {
    ashlar(q, 1, F - 10, 6, 48, 3);
    ashlar(q, S - 7, F - 10, 6, 48, 3);
    q.rect(0, F - 13, S, 4, BRONZE[2]);
    q.rect(0, F - 13, S, 1, BRONZE[3]);
    q.rect(0, F - 10, S, 1, BRONZE[0]);
    for (let x = 3; x < S; x += 5) q.set(x, F - 11, BRONZE[0]);
    q.rect(16, F - 9, 16, 3, BRONZE[1]);
    q.rect(16, F - 9, 16, 1, BRONZE[2]);
  });
  teamBand(p, 2, F + 4, 4);
  teamBand(p, S - 6, F + 4, 4);
  // the third leg on trestles in the yard, a hammer laid by it
  layer(p, (q) => {
    for (const x of [12, 30]) q.rect(x, F + 38, 2, 5, LIME[1]);
    q.rect(10, F + 37, 24, 2, LIME[2]);
    q.rect(10, F + 37, 24, 1, LIME[3]);
  });
  layer(p, (q) => {
    for (let o = 0; o < 3; o++) q.line(12, F + 34 + o, 24, F + 34 + o, BRONZE[o === 0 ? 3 : o === 2 ? 1 : 2]);
    for (let o = 0; o < 3; o++) q.line(25, F + 34 + o, 31, F + 32 + o, BRONZE[o === 0 ? 3 : o === 2 ? 1 : 2]);
    q.rect(23, F + 33, 4, 4, LIME[3]);
    q.rect(31, F + 30, 2, 6, BRONZE[1]);
  });
  layer(p, (q) => {
    q.rect(36, F + 41, 6, 1, LIME[1]);
    q.rect(40, F + 39, 3, 3, BRONZE[1]);
  });
  pennant(p, S - 4, F - 13, 8);
}

// ---------------------------------------------------------------------------
// Undrunk Cloister (arcane): a square cloister of low arcades round an open court, the sleeper's
// stone standing free in it on a stepped plinth, its runes lit; two small domes at the back corners.

function cloister(p: Pix, F: number, S: number) {
  // (a stone running from above the roofs to the front step read as speared through the building:
  // it stands on its own plinth on the court's flags, the low front range well clear of its foot)
  // the back arcade, its corner domes
  layer(p, (q) => {
    ashlar(q, 3, F + 6, S - 6, 14, 3);
    band(q, 2, F + 4, S - 4, 2);
  });
  for (let x = 9; x < S - 6; x += 8) layer(p, (q) => arch(q, x, F + 20, 5, 10, true));
  for (const x of [8, S - 8]) layer(p, (q) => dome(q, x, F + 4, 6, 7));
  // the court: flagstones between the ranges, lit toward the back
  for (let y = F + 20; y < F + 30; y++)
    for (let x = 9; x < S - 9; x++) {
      const joint = (y - F) % 3 === 2 || (x + ((y - F) / 3 | 0) * 3) % 6 === 0;
      p.set(x, y, joint ? LIME[0] : y < F + 22 ? LIME[1] : LIME[2]);
    }
  // the side ranges
  layer(p, (q) => {
    ashlar(q, 3, F + 18, 6, 14, 3);
    ashlar(q, S - 9, F + 18, 6, 14, 3);
    band(q, 2, F + 17, 8, 2);
    band(q, S - 10, F + 17, 8, 2);
    teamBand(q, 4, F + 21, 4);
    teamBand(q, S - 8, F + 21, 4);
  });
  // the sleeper's stone: a stepped plinth on the flags, a tapering shaft and a pyramidion
  layer(p, (q) => {
    ashlar(q, 16, F + 24, 16, 4, 3);
    ashlar(q, 18, F + 21, 12, 3, 4);
    for (let y = F - 6; y < F + 21; y++) {
      const t = (y - (F - 6)) / 27;
      const hw = 3 + t * 1.5;
      for (let x = Math.round(24 - hw); x < Math.round(24 + hw); x++) {
        const u = (x + 0.5 - (24 - hw)) / (hw * 2);
        q.set(x, y, LIME[u < 0.3 ? 4 : u < 0.72 ? 3 : 1]);
      }
    }
    q.poly([[21, F - 6], [24, F - 11], [27, F - 6]], (x) => (x < 24 ? LIME[4] : LIME[2]));
  });
  // its runes and the aether welling in a ring on the flags at its foot
  for (const y of [F - 2, F + 4, F + 10, F + 16]) {
    p.set(23, y, AETH[3]);
    p.set(24, y + 1, AETH[2]);
  }
  p.set(24, F - 9, AETH[3]);
  for (let x = 13; x < 35; x++) if (x < 16 || x > 31) p.set(x, F + 27, (x & 1) ? AETH[1] : AETH[2]);
  // a low front range closes the court, a gate in the middle
  layer(p, (q) => {
    ashlar(q, 3, F + 31, S - 6, 10, 3);
    band(q, 2, F + 29, S - 4, 2);
  });
  layer(p, (q) => arch(q, 24, F + 41, 8, 9, true));
  for (const x of [11, S - 11]) layer(p, (q) => arch(q, x, F + 40, 5, 6));
  pennant(p, 3, F + 4, 8);
}

// ---------------------------------------------------------------------------
// Kite Loft (aviary): a tall square tower with an open loft, a railed launch deck on bronze struts
// at its head, a winch on the deck paying out a long string to a canvas kite flying high and well
// off to the right, its tail of bows streaming under it.

function kiteLoft(p: Pix, F: number, S: number) {
  // (a kite hung beside the tower read as a lantern on a post, the tower a chimney: the kite flies
  // high and away on a long string now, launched off a deck)
  layer(p, (q) => {
    ashlar(q, 4, F + 16, 22, 24, 3);
    band(q, 3, F + 14, 24, 2);
    ashlar(q, 9, F - 18, 12, 36, 3);
  });
  layer(p, (q) => {
    arch(q, 15, F - 2, 8, 12);
    arch(q, 15, F + 40, 6, 10, true);
  });
  // the launch deck: a coped slab jutting past the shaft both sides on braced struts, railed
  layer(p, (q) => {
    q.line(9, F - 10, 4, F - 18, BRONZE[1]);
    q.line(20, F - 10, 26, F - 18, BRONZE[1]);
    band(q, 1, F - 21, 29, 3);
    for (const x of [2, 8, 14, 20]) q.rect(x, F - 26, 1, 5, BRONZE[2]);
    q.rect(2, F - 26, 19, 1, BRONZE[3]);
  });
  // the winch at the deck's right end, its drum wound with string
  layer(p, (q) => {
    q.rect(24, F - 27, 2, 6, BRONZE[1]);
    q.rect(22, F - 26, 6, 4, BRONZE[2]);
    q.rect(22, F - 26, 6, 1, BRONZE[3]);
    q.rect(23, F - 25, 4, 2, 0x8a826c);
  });
  // the kite: a canvas diamond canted in the wind, two spars, the owner's colour on its lower panels
  const [tx, ty, rx, ry, bx, by, lx, ly] = [42, F - 50, 47, F - 41, 39, F - 32, 34, F - 44];
  const side = (ax: number, ay: number, cx: number, cy: number, x: number, y: number) => (cx - ax) * (y - ay) - (cy - ay) * (x - ax);
  layer(p, (q) => {
    q.poly(
      [
        [tx, ty],
        [rx, ry],
        [bx, by],
        [lx, ly],
      ],
      (x, y) => {
        const left = side(tx, ty, bx, by, x, y) > 0,
          up = side(lx, ly, rx, ry, x, y) < 0;
        return up ? (left ? 0xb8b094 : 0x8a8268) : left ? TEAM[2] : TEAM[1];
      },
    );
    q.line(tx, ty + 1, bx, by - 1, BRONZE[1]);
    q.line(lx + 1, ly, rx - 1, ry, BRONZE[1]);
  });
  // the string: a long pale line sagging from the drum up to the kite's bridle
  const [sx, sy, kx, ky, mx, my] = [27, F - 26, 40, F - 41, 38, F - 26];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30,
      u = 1 - t;
    p.set(Math.round(u * u * sx + 2 * u * t * mx + t * t * kx), Math.round(u * u * sy + 2 * u * t * my + t * t * ky), 0xa09a86);
  }
  // its tail: a string waving down and back from the bottom tip, bows tied along it
  const wave = [0, 1, 1, 1, 0, -1, -1, -1, 0, 1, 1, 1, 0, -1, -1, -1, 0, 1];
  for (let j = 0; j < wave.length; j++) {
    const x = bx + wave[j] + Math.round(j * 0.35),
      y = by + 1 + j;
    p.set(x, y, 0xa09a86);
    if (j % 5 === 2) {
      p.set(x - 1, y, j % 10 === 2 ? TEAM[2] : BRONZE[3]);
      p.set(x + 1, y, j % 10 === 2 ? TEAM[1] : BRONZE[2]);
    }
  }
  layer(p, (q) => lamp(q, 6, F + 22));
  layer(p, (q) => lamp(q, 21, F + 22));
  seam(p, 6, F + 34, 18);
  pennant(p, 4, F - 26, 10);
}

// ---------------------------------------------------------------------------
// Golem Pit (workshop): a stone-rimmed pit sunk in the yard, a golem half-built standing in it so
// only its chest and head clear the rim, its face carved, one side still an open bronze frame; a
// workers' scaffold of poles and planks against it.

function golemPit(p: Pix, F: number, S: number) {
  // (under a gantry it was the barracks' silhouette, and a bronze visor made it a toy robot: it
  // stands sunk in a pit now, no beam over it, a carved stone face)
  const cx = S / 2 - 5;
  const far = F - 1,
    near = F + 28;
  // the pit: its far coping, the far wall going down into shadow, darkness at the bottom
  layer(p, (q) => {
    ashlar(q, 3, far + 2, S - 6, near - far - 2, 1);
    // its side walls closing in as they go down: the left in shadow, the right catching the light
    for (let y = far + 2; y < near; y++) {
      const k = Math.round(((y - far) / (near - far)) * 6);
      for (let i = 0; i < k; i++) {
        q.set(3 + i, y, i === k - 1 ? LIME[1] : LIME[0]);
        q.set(S - 4 - i, y, i === k - 1 ? LIME[3] : LIME[2]);
      }
    }
    band(q, 2, far, S - 4, 2);
    for (let y = near - 12; y < near; y++)
      for (let x = 3; x < S - 3; x++) {
        const d = y - (near - 12);
        if (d > 6 || hash2(x, y, 31) < d / 7) q.set(x, y, VOID);
      }
  });
  // the near arm (left): hanging slack from its pauldron down into the dark
  layer(p, (q) => {
    q.rect(cx - 13, F + 9, 5, 18, LIME[3]);
    q.rect(cx - 13, F + 9, 1, 18, LIME[4]);
    q.rect(cx - 9, F + 9, 1, 18, LIME[1]);
    q.rect(cx - 14, F + 18, 7, 2, BRONZE[2]);
    q.rect(cx - 14, F + 18, 7, 1, BRONZE[3]);
  });
  layer(p, (q) => {
    // the chest: the left half plated in dressed stone, the right still an open bronze frame
    q.poly([[cx - 9, F + 4], [cx + 9, F + 4], [cx + 7, near], [cx - 7, near]], (x) => LIME[x < cx - 5 ? 3 : 2]);
    // a squared stone pauldron
    q.rect(cx - 14, F + 3, 8, 6, LIME[3]);
    q.rect(cx - 14, F + 3, 8, 1, LIME[4]);
    q.rect(cx - 14, F + 3, 1, 6, LIME[4]);
    q.rect(cx - 14, F + 8, 8, 1, BRONZE[2]);
    // the neck, and the head: a block of dressed stone, its face cut in under a heavy brow
    q.rect(cx - 2, F + 1, 4, 3, LIME[1]);
    q.rect(cx - 5, F - 9, 10, 11, LIME[3]);
    q.rect(cx - 5, F - 9, 2, 11, LIME[4]);
    q.rect(cx + 3, F - 9, 2, 11, LIME[1]);
    q.rect(cx - 5, F - 9, 10, 1, LIME[4]);
  });
  // the unplated half: dark inside a bronze cage of ribs, the core showing through
  for (let y = F + 5; y < near; y++)
    for (let x = cx + 1; x < cx + 9; x++) {
      if (!p.has(x, y) || p.col(x, y) === INK) continue;
      const rib = (y - F) % 4 === 1;
      const edge = !p.has(x + 1, y) || p.col(x + 1, y) === INK || x === cx + 1;
      p.set(x, y, edge ? BRONZE[2] : rib ? BRONZE[1] : VOID);
    }
  // the empty shoulder socket where its other arm will go
  p.rect(cx + 6, F + 5, 4, 3, BRONZE[3]);
  p.rect(cx + 7, F + 6, 2, 2, VOID);
  p.rect(cx + 2, F + 11, 4, 4, AETH[2]);
  p.set(cx + 3, F + 12, AETH[3]);
  p.rect(cx - 6, F + 14, 6, 1, LIME[1]);
  // the face: a jutting brow, a deep eye-slot with a dim light far in, a cut nose, a mouth
  p.rect(cx - 6, F - 5, 12, 1, LIME[4]);
  p.rect(cx - 5, F - 4, 10, 1, LIME[0]);
  p.rect(cx - 4, F - 3, 8, 1, VOID);
  p.set(cx - 1, F - 3, AETH[1]);
  p.set(cx, F - 3, AETH[0]);
  p.rect(cx - 1, F - 2, 1, 2, LIME[4]);
  p.set(cx, F - 1, LIME[1]);
  p.rect(cx - 2, F + 1, 5, 1, LIME[0]);
  p.set(cx + 4, F - 7, LIME[2]);
  // its lower body going down into the dark of the pit
  for (let y = near - 9; y < near; y++)
    for (let x = cx - 14; x < cx + 10; x++) {
      const c = p.col(x, y);
      if (!p.has(x, y) || c === INK || c === VOID) continue;
      const d = y - (near - 9);
      if (hash2(x, y, 37) < d / 8) p.set(x, y, d > 5 ? VOID : LIME[0]);
    }
  // the workers' scaffold on the right: two poles up out of the pit, two planks, a ladder
  const WOOD = [0x4a3e2a, 0x6a5a3e, 0x8a7652];
  layer(p, (q) => {
    for (const x of [cx + 13, S - 5]) {
      q.rect(x, F - 8, 2, near - F + 8, WOOD[1]);
      q.rect(x, F - 8, 1, near - F + 8, WOOD[2]);
    }
    for (const y of [F + 1, F + 15]) {
      q.rect(cx + 9, y, S - cx - 12, 2, WOOD[2]);
      q.rect(cx + 9, y + 1, S - cx - 12, 1, WOOD[0]);
    }
    q.line(cx + 13, F + 14, S - 4, F + 3, WOOD[0]);
  });
  layer(p, (q) => {
    for (const x of [S - 11, S - 8]) q.rect(x, F + 3, 1, near - F - 3, WOOD[2]);
    for (let y = F + 5; y < near; y += 3) q.rect(S - 10, y, 2, 1, WOOD[1]);
  });
  // a mason on the upper plank, mallet raised to the golem's shoulder
  layer(p, (q) => {
    q.rect(cx + 15, F - 5, 3, 6, VERD[1]);
    q.rect(cx + 15, F - 5, 1, 6, VERD[2]);
    q.rect(cx + 15, F - 8, 3, 3, 0xa08466);
    q.rect(cx + 15, F - 9, 3, 1, LIME[1]);
    q.line(cx + 14, F - 4, cx + 12, F - 6, 0xa08466);
    q.rect(cx + 11, F - 8, 2, 2, BRONZE[2]);
  });
  // the near coping and the yard's low face below it, the owner's band, lamps at its ends
  layer(p, (q) => {
    ashlar(q, 2, near + 2, S - 4, 9, 3);
    band(q, 1, near, S - 2, 3);
  });
  teamBand(p, 14, near + 5, 20);
  layer(p, (q) => lamp(q, 5, near + 4));
  layer(p, (q) => lamp(q, S - 8, near + 4));
  pennant(p, S - 5, F - 8, 8);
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
// The Coping Wall: dressed limestone under a broad flat verdigris coping that overhangs its face
// (no merlons: that is the Lionguard's wall), an aether seam along its course, a pier only where
// runs turn or end. World-aligned periods that divide 16, so neighbouring pieces join seamlessly.

export function copingWall(links: number): Pix {
  // (a pier on every piece made a run a row of stubs, and a lone piece a conduit without its glow)
  const p = new Pix(16, 18);
  const n = links & 1,
    e = links & 2,
    s = links & 4,
    w = links & 8;
  // an E–W run from x0 to x1: the coping's lit top and its lip, the face in two courses, a plinth
  const runH = (x0: number, x1: number) => {
    for (let x = x0; x < x1; x++) {
      p.set(x, 3, INK);
      p.set(x, 4, VERD[3]);
      p.set(x, 5, VERD[2]);
      p.set(x, 6, x % 4 === 0 ? VERD[0] : VERD[1]);
      p.set(x, 7, INK);
      for (let y = 8; y < 16; y++) {
        const joint = y === 11 || (x + (y > 11 ? 4 : 0)) % 8 === 7;
        p.set(x, y, joint ? LIME[1] : y === 8 ? LIME[2] : y === 12 ? LIME[4] : LIME[3]);
      }
      if (x % 8 === 3) p.set(x, 11, AETH[2]);
      p.set(x, 16, LIME[1]);
      p.set(x, 17, INK);
    }
  };
  // an N–S run seen from above: the coping's top between its two lips, the shaded face on the right
  const runV = (y0: number, y1: number) => {
    for (let y = y0; y < y1; y++) {
      p.set(2, y, INK);
      p.set(3, y, VERD[3]);
      for (let x = 4; x < 11; x++) p.set(x, y, y % 8 === 0 ? VERD[1] : VERD[2]);
      p.set(7, y, y % 4 === 2 ? AETH[2] : VERD[2]);
      p.set(11, y, VERD[0]);
      p.set(12, y, LIME[2]);
      p.set(13, y, LIME[1]);
      p.set(14, y, INK);
    }
  };
  const straightH = e && w && !n && !s,
    straightV = n && s && !e && !w;
  if (n) runV(0, straightV ? 18 : 6);
  if (w) runH(0, 8);
  if (e) runH(8, 16);
  if (s && !straightV) runV(8, 18);
  if (straightH || straightV) return p;
  // a lone piece is a short length of wall, coped and finished at both ends
  if (!links) {
    runH(2, 14);
    for (let y = 3; y < 18; y++) {
      p.set(1, y, INK);
      p.set(14, y, INK);
    }
    p.set(2, 9, LIME[4]);
    p.set(13, 9, LIME[1]);
    return p;
  }
  // the pier where runs turn or end: a broad block a little over the coping, capped flat
  layer(p, (q) => {
    ashlar(q, 2, 5, 12, 12, 3);
    band(q, 1, 2, 14, 3);
  });
  p.set(7, 10, AETH[3]);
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
  arcane: hero(3, 24, cloister, [{ x: 24, y: -8, kind: 'magic' }]),
  aviary: hero(3, 52, kiteLoft),
  workshop: hero(3, 16, golemPit, [{ x: 36, y: 22, kind: 'steam' }]),
  mineworks: hero(3, 30, (p, F, S) => sluiceWorks(p, F, S)),
  conduit: hero(1, 14, (p, F) => conduit(p, F), [{ x: 8, y: 5, kind: 'magic' }]),
  puddle: hero(1, 0, (p, F) => pool(p, F), [{ x: 8, y: 9, kind: 'magic' }]),
  leywell: hero(2, 14, cistern, [{ x: 16, y: 8, kind: 'magic' }]),
  tower: hero(2, 26, spillgate, [{ x: 16, y: 28, kind: 'magic' }]),
  // (their tower upgrades are Spillgates too: without these they fell through to the Lionguard's)
  guardtower: hero(2, 26, spillgate, [{ x: 16, y: 28, kind: 'magic' }]),
  cannontower: hero(2, 26, spillgate, [{ x: 16, y: 28, kind: 'magic' }]),
};
