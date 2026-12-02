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
/** A forge's open fire: saturated past what weathering greys (weather.ts), its core the lighting's lamplight. */
const FORGE = [0x7a5a14, 0xe0a030, 0xf0c838, 0xfff0b0];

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
// mouth spilling aether down a channel. The Undercroft is a storey taller all through: the wings
// raise an upper loggia, the drum a raised arcade under a broader dome, vent stacks on the wings.
// The Council Seat adds four pylons with lenses and a second drum. Nothing gabled, nothing
// timbered: they are not the Lionguard's halls.
// (the Undercroft once only added two vent stacks and a foot arcade, and read as the Wellhouse)

function seat(p: Pix, F: number, S: number, tier: number) {
  const cx = S / 2;
  const wingTop = tier === 0 ? F + 14 : F + 4 - (tier - 1) * 4;
  // the wings: square, flat-coped blocks
  layer(p, (q) => {
    ashlar(q, 3, wingTop, 18, F + 44 - wingTop, 3);
    ashlar(q, S - 21, wingTop, 18, F + 44 - wingTop, 3);
    band(q, 2, wingTop - 2, 20, 3);
    band(q, S - 22, wingTop - 2, 20, 3);
    // the upper storey's string course
    if (tier >= 1) for (const x of [2, S - 22]) band(q, x, F + 14, 20, 2);
  });
  // the upper storey's loggia: two arches a wing, lit inside
  if (tier >= 1) for (const x of [8, 16, S - 16, S - 8]) layer(p, (q) => arch(q, x, F + 14, 6, F + 14 - wingTop - 4, true));
  if (tier >= 1)
    // vent stacks on the wings, breathing aether
    layer(p, (q) => {
      for (const x of [7, S - 13]) {
        ashlar(q, x, wingTop - 12, 6, 10, 3);
        band(q, x - 1, wingTop - 14, 8, 2);
      }
    });
  const pyTop = wingTop - 10;
  if (tier >= 2)
    // four pylons at the corners, each a lens in a bronze cap
    layer(p, (q) => {
      for (const x of [0, S - 7]) {
        ashlar(q, x, pyTop, 7, F + 46 - pyTop, 3);
        q.rect(x, pyTop - 4, 7, 4, BRONZE[2]);
        q.rect(x, pyTop - 4, 7, 1, BRONZE[3]);
      }
    });
  // the drum and its dome
  const dw = [28, 34, 36][tier],
    dx = cx - dw / 2,
    dTop = [F + 4, F - 8, F - 12][tier];
  layer(p, (q) => {
    ashlar(q, dx, dTop, dw, F + 46 - dTop, 3);
    band(q, dx - 1, dTop - 1, dw + 2, 2);
    // the drum's raised arcade sits on a string course
    if (tier >= 1) band(q, dx - 1, dTop + 13, dw + 2, 2);
    if (tier >= 2) {
      // a second, narrower drum ringed with little arches
      ashlar(q, cx - 13, dTop - 9, 26, 9, 3);
      band(q, cx - 14, dTop - 10, 28, 2);
    }
  });
  const domeBase = tier >= 2 ? dTop - 10 : dTop - 1;
  const [rx, ry] = [[13, 12], [16, 15], [15, 17]][tier];
  const ly = domeBase - ry;
  layer(p, (q) => {
    dome(q, cx, domeBase, rx, ry);
    // the lantern on the crown
    q.rect(cx - 2, ly - 5, 4, 5, LIME[3]);
    q.rect(cx - 3, ly - 6, 6, 2, VERD[2]);
    q.rect(cx - 1, ly - 8, 2, 2, BRONZE[3]);
  });
  p.rect(cx - 1, ly - 4, 2, 3, AETH[3]);
  // the raised arcade across the drum's upper storey
  if (tier >= 1) for (const x of [cx - 10, cx, cx + 10]) layer(p, (q) => arch(q, x, dTop + 13, 6, 11, true));
  // the great arch, aether pooling on its floor, and arched lamps
  const teamY = tier >= 1 ? dTop + 17 : dTop + 3;
  layer(p, (q) => {
    arch(q, cx, F + 46, 12, tier >= 1 ? 22 : 20, true);
    teamBand(q, cx - 7, teamY, 14);
  });
  for (const x of [8, 14, S - 17, S - 11]) layer(p, (q) => lamp(q, x, F + 22));
  if (tier >= 1) {
    // an arcade along the wings' foot
    // (two big arches a wing: four small ones read as a comb)
    for (const x of [12, S - 12]) layer(p, (q) => arch(q, x, F + 44, 8, 10));
    for (const x of [9, S - 11]) p.rect(x, wingTop - 13, 2, 1, AETH[2]);
  }
  if (tier >= 2) {
    for (let x = cx - 9; x <= cx + 9; x += 6) layer(p, (q) => arch(q, x, dTop - 1, 4, 6));
    // each pylon's lens, set under its bronze cap
    for (const x of [1, S - 6]) {
      p.rect(x + 1, pyTop + 1, 3, 3, AETH[2]);
      p.set(x + 1, pyTop + 1, AETH[3]);
    }
  }
  // ducts down the drum's flanks into the wings
  duct(p, dx + 1, teamY + 3, dx + 1, F + 42);
  duct(p, dx + dw - 3, teamY + 3, dx + dw - 3, F + 42);
  // seams along the wings and the channel out of the mouth to a basin
  seam(p, 5, F + 38, 14);
  seam(p, S - 19, F + 38, 14);
  // the pennants fly from the wings, or from the vent stacks once there are stacks
  if (tier >= 1) {
    pennant(p, 9, wingTop - 14, 8);
    pennant(p, S - 11, wingTop - 14, 8);
  } else {
    pennant(p, 4, wingTop - 2);
    pennant(p, S - 5, wingTop - 2);
  }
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
  // (two lit windows over the arched door read as a surprised face, a flat roof slab as a lid, the
  // hoist's sheer legs over a block stack as a gallows or a squat creature: the lodge has a hipped
  // copper roof and one door, the hoist is a derrick with a jib and a hanging block)
  // (timber and hemp go grey-black under weathering and the grade: the trestle is bronze, the rope pale)
  const WOOD = [0x4a3a28, 0x7a6040, 0x9a7c52];
  const ROPE = 0xb0a890;
  layer(p, (q) => {
    ashlar(q, 3, F + 9, 22, 27, 3);
    // a hipped roof: the ridge, the front slope seamed in copper, a lit hip on the left
    for (let j = 0; j < 10; j++) {
      const y = F - 1 + j;
      const [x0, x1] = [9 - Math.round(j * 0.75), 19 + Math.round(j * 0.75)];
      for (let x = x0; x <= x1; x++) {
        const hipL = x < 9 - j * 0.3,
          hipR = x > 19 + j * 0.3;
        const c = j === 0 ? VERD[3] : j === 9 ? VERD[0] : hipL ? VERD[3] : hipR ? VERD[0] : (x - 1) % 3 === 0 ? VERD[1] : VERD[2];
        q.set(x, y, c);
      }
    }
    // the owner's colour on the ridge cap and a band over the door
    q.rect(10, F - 1, 9, 1, TEAM[3]);
    teamBand(q, 8, F + 12, 12);
  });
  layer(p, (q) => arch(q, 14, F + 36, 10, 16, true));
  // the derrick: a bronze mast on a stone footing, its jib raking up and out, a cut block slung
  // from the jib's tip
  const [mx, tx, ty] = [30, 43, F - 4];
  layer(p, (q) => {
    ashlar(q, 27, F + 37, 8, 5, 2);
    q.rect(mx - 1, F - 9, 3, 46, BRONZE[1]);
    q.rect(mx - 1, F - 9, 1, 46, BRONZE[2]);
    q.rect(mx + 1, F - 9, 1, 46, BRONZE[0]);
    for (let y = F - 6; y < F + 36; y += 7) q.rect(mx - 1, y, 3, 1, BRONZE[0]);
    q.rect(mx - 2, F - 11, 5, 2, BRONZE[3]);
    q.line(mx + 1, F + 24, tx, ty, BRONZE[2]);
    q.line(mx + 2, F + 24, tx + 1, ty, BRONZE[1]);
    // the sheave at the jib's tip
    q.rect(tx, ty - 1, 2, 2, BRONZE[3]);
    q.rect(mx + 5, F + 31, 1, 4, BRONZE[1]);
  });
  // the guy from mast head to jib tip, the fall from the tip, the sling round the block
  for (let k = 0; k <= 12; k++) p.set(Math.round(mx + 1 + ((tx - mx - 1) * k) / 12), Math.round(F - 9 + (5 * k) / 12), ROPE);
  for (let y = ty + 1; y < F + 9; y++) p.set(tx, y, (y & 1) ? ROPE : LIME[2]);
  layer(p, (q) => {
    q.rect(tx - 1, F + 8, 3, 2, BRONZE[2]);
    q.line(tx - 1, F + 10, tx - 4, F + 12, ROPE);
    q.line(tx + 1, F + 10, tx + 4, F + 12, ROPE);
    ashlar(q, tx - 5, F + 13, 11, 7, 3);
    q.rect(tx - 5, F + 13, 11, 2, LIME[4]);
  });
  // the work in hand: a squared block on a timber sawhorse, its top lit, mallet and chisel on it
  const [bx, by] = [32, F + 30];
  layer(p, (q) => {
    // the trestle: a bronze beam on two stout legs, splayed a little
    for (const [lx, d] of [[bx + 1, -1], [bx + 11, 1]] as const)
      for (let j = 0; j < 7; j++) {
        const x = lx + (j > 3 ? d : 0);
        q.rect(x, by + 8 + j, 3, 1, BRONZE[1]);
        q.set(x, by + 8 + j, BRONZE[2]);
      }
    q.rect(bx, by + 7, 15, 2, BRONZE[1]);
    q.rect(bx, by + 7, 15, 1, BRONZE[3]);
  });
  layer(p, (q) => {
    // top face, then the front face (dressed smooth on the left, rough on the right)
    q.rect(bx + 1, by, 13, 3, LIME[4]);
    q.rect(bx + 12, by, 2, 3, LIME[3]);
    q.rect(bx + 1, by + 3, 13, 5, LIME[3]);
    q.rect(bx + 1, by + 3, 1, 5, LIME[4]);
    q.rect(bx + 12, by + 3, 2, 5, LIME[1]);
    q.rect(bx + 1, by + 3, 13, 1, LIME[2]);
    for (const [x, y] of [[8, 5], [10, 4], [9, 6], [11, 6]]) q.set(bx + x, by + y, LIME[2]);
  });
  layer(p, (q) => {
    // a bronze-headed mallet lying on the block
    q.line(bx + 6, by + 1, bx + 10, by, WOOD[2]);
    q.rect(bx + 2, by - 2, 4, 3, BRONZE[2]);
    q.rect(bx + 2, by - 2, 4, 1, BRONZE[3]);
    q.rect(bx + 5, by - 2, 1, 3, BRONZE[1]);
  });
  // a chisel stood in the block's top
  p.rect(bx + 11, by - 3, 1, 3, BRONZE[3]);
  p.set(bx + 11, by - 4, INK);
  // finished blocks stacked before the lodge, two and one set off to the left (centred, the stack
  // read as a head on shoulders)
  for (const [x, y] of [[2, F + 41], [9, F + 41], [3, F + 36]] as const)
    layer(p, (q) => {
      ashlar(q, x, y, 7, 5, 3);
      q.rect(x, y, 7, 1, LIME[4]);
    });
  // chips of stone in the yard
  for (const [x, y] of [[21, F + 44], [24, F + 41], [19, F + 46], [27, F + 45], [30, F + 47]]) p.set(x, y, LIME[4]);
  seam(p, 19, F + 33, 5);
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
// Strider Gantry (stables): an open yard before a forge, a bronze gantry crane on two stone piers
// over it, and a Strider standing half-built under the beam: a tall two-legged walker, its cab hung
// on the crane's chain, the near leg plated, the far one still a bare frame.

/** A thick limb from (x0, y0) down to (x1, y1), lit on its left edge, shaded on its right. */
function limb(q: Pix, x0: number, y0: number, x1: number, y1: number, w: number, ramp: number[]) {
  const n = Math.max(1, Math.abs(y1 - y0));
  for (let k = 0; k <= n; k++) {
    const x = Math.round(x0 + ((x1 - x0) * k) / n - w / 2),
      y = Math.round(y0 + ((y1 - y0) * k) / n);
    for (let i = 0; i < w; i++) q.set(x + i, y, ramp[i === 0 ? 3 : i === w - 1 ? 0 : i === 1 ? 2 : 1]);
  }
}

/** A round bronze joint with a dark pin. */
function joint(q: Pix, x: number, y: number, r: number, ramp: number[]) {
  q.ellipse(x, y, r, r, (_x, _y, nx, ny) => ramp[-nx - ny > 0.5 ? 3 : nx + ny > 0.6 ? 0 : 2]);
  q.set(Math.round(x - 0.5), Math.round(y - 0.5), INK);
}

/**
 * A Strider's leg, as a bird's: hip, a thigh forward and down to the knee, the shin back to a
 * reversed ankle, a short foot-bone forward to a splayed foot.
 */
function striderLeg(q: Pix, hx: number, hy: number, dx: number, ramp: number[], plated: boolean) {
  const [kx, ky] = [hx + 6 + dx, hy + 10],
    [ax, ay] = [hx - 1 + dx, hy + 21],
    [fx, fy] = [hx + 2 + dx, hy + 29];
  limb(q, hx, hy, kx, ky, plated ? 5 : 3, ramp);
  limb(q, kx, ky, ax, ay, plated ? 4 : 2, ramp);
  limb(q, ax, ay, fx, fy, 3, ramp);
  // the foot: three toes forward, a spur back
  q.rect(fx - 3, fy, 9, 2, ramp[1]);
  q.rect(fx - 3, fy, 9, 1, ramp[2]);
  q.rect(fx + 5, fy + 1, 2, 1, ramp[1]);
  joint(q, kx, ky, plated ? 3 : 2, ramp);
  joint(q, ax, ay, 2, ramp);
}

function striderGantry(p: Pix, F: number, S: number) {
  // (a walker under a hall's roof read as a coffee table or a headless camel: it stands in the open
  // now, tall, two-legged, its cab on the crane's chain)
  // the forge-house at the back of the yard, low, its mouth roaring
  layer(p, (q) => {
    ashlar(q, 7, F + 10, S - 14, 22, 2);
    band(q, 6, F + 8, S - 12, 3);
  });
  layer(p, (q) => {
    q.rect(32, F + 18, 9, 14, VOID);
    q.ellipse(36.5, F + 18, 4.5, 3, (_x, y) => (y <= F + 18 ? VOID : null));
  });
  // the fire: tongues licking up out of a bed of coals
  for (let x = 33; x < 40; x++) {
    const h = 5 + ((x * 7) % 5) + (x === 36 ? 3 : 0);
    for (let y = F + 31 - h; y < F + 32; y++) {
      const d = F + 31 - y;
      p.set(x, y, d > h - 2 ? FORGE[0] : d > h - 4 ? FORGE[1] : x > 33 && x < 39 && d < 4 ? FORGE[3] : FORGE[2]);
    }
  }
  // the yard: flags under the walker, warm toward the forge, the slab's front face below
  layer(p, (q) => {
    for (let y = F + 32; y < F + 40; y++)
      for (let x = 4; x < S - 4; x++) {
        const j = (y - F) % 4 === 3 || (x + (((y - F) >> 2) & 1) * 4) % 8 === 0;
        const warm = x > 28 && y < F + 37 && hash2(x, y, 41) < (x - 28) / 14;
        q.set(x, y, j ? LIME[1] : warm ? FORGE[0] : LIME[y < F + 34 ? 2 : 3]);
      }
    ashlar(q, 4, F + 40, S - 8, 5, 2);
  });
  // the Strider: the far leg a bare frame behind, the cab, then the near leg plated in front
  const hx = 24,
    hy = F + 6;
  const FAR = [0x2e220a, BRONZE[0], BRONZE[1], BRONZE[2]];
  layer(p, (q) => striderLeg(q, hx - 3, hy, -7, FAR, false));
  layer(p, (q) => {
    // the cab: a riveted bronze body, its nose to the right, a copper roof, the hip housing under it
    q.poly([[15, hy - 11], [30, hy - 11], [35, hy - 6], [32, hy + 1], [16, hy + 1], [14, hy - 4]], (x, y) => {
      const v = y < hy - 8 ? 3 : x > 31 ? 1 : y > hy - 2 ? 1 : 2;
      return BRONZE[v];
    });
    band(q, 16, hy - 13, 14, 3);
    q.rect(20, hy + 1, 8, 4, BRONZE[1]);
    q.rect(20, hy + 1, 8, 1, BRONZE[2]);
    // the viewport across its nose
    q.rect(29, hy - 8, 5, 2, VOID);
  });
  p.rect(30, hy - 8, 3, 1, AETH[3]);
  p.set(33, hy - 7, AETH[1]);
  // a side plate not yet fitted: its ribs bare over the dark inside
  p.rect(16, hy - 6, 7, 6, VOID);
  for (const x of [16, 19, 22]) p.rect(x, hy - 6, 1, 6, BRONZE[1]);
  p.rect(16, hy - 4, 7, 1, BRONZE[0]);
  teamBand(p, 24, hy - 6, 7);
  for (let x = 16; x < 31; x += 3) p.set(x, hy - 1, BRONZE[0]);
  layer(p, (q) => striderLeg(q, hx, hy + 2, 0, BRONZE, true));
  // the gantry: two stone piers carrying a riveted bronze girder, its trolley over the cab
  layer(p, (q) => {
    ashlar(q, 0, F - 12, 6, 57, 3);
    ashlar(q, S - 6, F - 12, 6, 57, 3);
    // a lattice girder: lit top chord, braces in a zigzag over the dark, a shaded bottom chord
    q.rect(0, F - 17, S, 1, BRONZE[3]);
    q.rect(0, F - 16, S, 3, VOID);
    for (let x = 0; x < S; x++) q.set(x, F - 14 - (Math.abs((x % 6) - 3) > 1 ? 1 : 0) + (x % 6 === 3 ? 1 : 0) - (x % 6 === 0 ? 1 : 0), BRONZE[2]);
    q.rect(0, F - 13, S, 1, BRONZE[1]);
    q.rect(19, F - 12, 10, 3, BRONZE[1]);
    q.rect(19, F - 12, 10, 1, BRONZE[3]);
  });
  // the chain down to the ring on the cab's roof
  for (let y = F - 9; y < hy - 13; y++) p.set(24, y, y % 2 ? BRONZE[1] : BRONZE[3]);
  p.rect(23, hy - 14, 3, 1, BRONZE[3]);
  teamBand(p, 1, F, 4);
  teamBand(p, S - 5, F, 4);
  teamBand(p, 1, F + 24, 4);
  teamBand(p, S - 5, F + 24, 4);
  // an anvil before the forge
  layer(p, (q) => {
    q.rect(35, F + 34, 7, 2, 0x3a3a36);
    q.rect(35, F + 34, 7, 1, 0x5a5a52);
    q.rect(37, F + 36, 3, 3, 0x2e2e2a);
  });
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
// Kite Loft (aviary): a tall square tower, an open loft under an open launch deck at its head, a
// winch on the deck and a great delta kite riding the wind just above it on its line: a bronze
// frame of spine, spreader and ribs, its cloth panels the owner's colour and pale canvas.

function kiteLoft(p: Pix, F: number, S: number) {
  // (a kite high and away on a thin pale string read as part of whatever stood beside the tower,
  // and the railed deck as a balcony: the kite is big now, close over the deck, on a line you see)
  layer(p, (q) => {
    ashlar(q, 4, F + 16, 22, 24, 3);
    band(q, 3, F + 14, 24, 2);
    ashlar(q, 9, F - 18, 12, 36, 3);
  });
  layer(p, (q) => {
    arch(q, 15, F - 2, 8, 12);
    arch(q, 15, F + 40, 6, 10, true);
  });
  // the launch deck: a broad flagged slab on braced bronze struts, seen from a little above, a low
  // rail only along its back, open to the wind at the right
  layer(p, (q) => {
    q.line(9, F - 10, 4, F - 18, BRONZE[1]);
    q.line(20, F - 10, 27, F - 18, BRONZE[1]);
    for (let y = F - 24; y < F - 20; y++)
      for (let x = 1; x < 31; x++) q.set(x, y, (x + (y & 1) * 3) % 6 === 0 ? LIME[2] : LIME[y === F - 24 ? 4 : 3]);
    band(q, 1, F - 20, 30, 2);
    teamBand(q, 9, F - 17, 12);
  });
  // the winch at the deck's back corner, its drum wound with line
  layer(p, (q) => {
    q.rect(3, F - 29, 1, 6, BRONZE[1]);
    q.rect(10, F - 29, 1, 6, BRONZE[1]);
    q.rect(4, F - 28, 6, 4, 0x8a826c);
    q.rect(4, F - 28, 6, 1, 0xb8b094);
    for (const x of [5, 7]) q.rect(x, F - 27, 1, 3, 0x6a6452);
    q.rect(2, F - 30, 10, 1, BRONZE[3]);
  });
  // the line, drawn first so the kite covers its end: from the drum up across the deck to the
  // bridle, lit with a shade under it so it reads on any ground
  const [sx, sy, kx, ky] = [10, F - 29, 34, F - 41];
  const n = Math.max(Math.abs(kx - sx), Math.abs(ky - sy));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const x = Math.round(sx + (kx - sx) * t),
      y = Math.round(sy + (ky - sy) * t + 2.5 * Math.sin(Math.PI * t));
    p.set(x, y, 0xc8c0a4);
    p.set(x, y + 1, 0x2a261e);
  }
  // the kite: a canvas diamond on a bronze spine and a bowed crosspiece, canted into the wind,
  // the owner's colour on its lower panels (the Kite Engine's own shape, flyers.ts)
  const T = [36, F - 52] as const,
    Rt = [47, F - 41] as const,
    B = [33, F - 28] as const,
    Lt = [22, F - 44] as const,
    C = [35, F - 43] as const;
  layer(p, (q) => {
    q.poly([[T[0], T[1]], [Lt[0], Lt[1]], [C[0], C[1]]], 0xb8b094);
    q.poly([[T[0], T[1]], [Rt[0], Rt[1]], [C[0], C[1]]], 0x8a8268);
    q.poly([[Lt[0], Lt[1]], [B[0], B[1]], [C[0], C[1]]], TEAM[2]);
    q.poly([[Rt[0], Rt[1]], [B[0], B[1]], [C[0], C[1]]], TEAM[1]);
    // a lit hem along the upper left edges, a shaded one along the lower right
    q.line(T[0], T[1], Lt[0], Lt[1], BRONZE[3]);
    q.line(Lt[0], Lt[1], B[0], B[1], BRONZE[2]);
    q.line(T[0], T[1], Rt[0], Rt[1], BRONZE[2]);
    q.line(Rt[0], Rt[1], B[0], B[1], BRONZE[1]);
    q.line(T[0], T[1] + 1, B[0], B[1] - 1, BRONZE[2]);
    q.line(Lt[0] + 1, Lt[1], C[0], C[1] - 1, BRONZE[1]);
    q.line(C[0], C[1] - 1, Rt[0] - 1, Rt[1], BRONZE[1]);
    // ribs fanning from the crossing to the hem, each lower panel cut in three (one sheet of team
    // cloth that size weathers to a tarred roof: weather.ts)
    for (const [e0, e1] of [[Lt, B], [Rt, B]] as const)
      for (const t of [1 / 3, 2 / 3])
        q.line(C[0], C[1], Math.round(e0[0] + (e1[0] - e0[0]) * t), Math.round(e0[1] + (e1[1] - e0[1]) * t), e0 === Lt ? BRONZE[2] : BRONZE[1]);
  });
  // its tail: a cord waving down from the bottom tip, bows tied along it
  const wave = [0, 1, 1, 1, 0, -1, -1, -1, 0, 1, 1, 1, 0, -1];
  for (let j = 0; j < wave.length; j++) {
    const x = B[0] + 1 + wave[j] + Math.round(j * 0.5),
      y = B[1] + 1 + j;
    p.set(x, y, 0xc8c0a4);
    if (j % 5 === 3) {
      p.set(x - 1, y, TEAM[2]);
      p.set(x + 1, y, TEAM[1]);
    }
  }
  layer(p, (q) => lamp(q, 6, F + 22));
  layer(p, (q) => lamp(q, 21, F + 22));
  seam(p, 6, F + 34, 18);
}

// ---------------------------------------------------------------------------
// Golem Pit (workshop): a round pit sunk in the yard inside a ring of coping stones, its wall going
// down into the dark, a golem of squared, bronze-banded blocks standing in it to the chest, one arm
// thrown over the rim.

function golemPit(p: Pix, F: number, S: number) {
  // (a golem standing up out of a raised box read as a fridge or a robot in cardboard: the pit is a
  // round hole now, rimmed flush with the ground, its far wall going down into the dark)
  const [px, py, rx, ry] = [S / 2, F + 26, 23, 15];
  const [ix, iy] = [rx - 3, ry - 3];
  const inside = (x: number, y: number, a: number, b: number) => ((x + 0.5 - px) / a) ** 2 + ((y + 0.5 - py) / b) ** 2 <= 1;
  const cx = 19,
    g = F + 3;
  // the ring of coping stones, lit across its far side, its near lip standing a little proud
  const rim = (near: boolean) =>
    layer(p, (q) => {
      for (let y = py - ry; y <= py + ry + 2; y++)
        for (let x = 0; x < S; x++) {
          if ((y + 0.5 > py) !== near) continue;
          const lip = near && !inside(x, y, rx, ry) && inside(x, y - 2, rx, ry);
          if (!lip && (!inside(x, y, rx, ry) || inside(x, y, ix, iy))) continue;
          const a = Math.atan2((y + 0.5 - py) / ry, (x + 0.5 - px) / rx);
          const j = Math.abs(((a / Math.PI) * 9 + 9) % 1) < 0.12;
          const edge = !inside(x, y - 1, ix, iy) && inside(x, y + 1, ix, iy);
          q.set(x, y, lip ? (j ? LIME[0] : LIME[1]) : j ? LIME[1] : edge ? LIME[1] : y < py - ry + 2 ? LIME[4] : x < px - 8 ? LIME[3] : LIME[2]);
        }
    });
  // the hole: the far wall in courses down from the rim, fading into the dark at the bottom
  layer(p, (q) => {
    for (let y = py - iy; y <= py + iy; y++)
      for (let x = 0; x < S; x++) {
        if (!inside(x, y, ix, iy)) continue;
        // depth below the rim on the far side
        const top = py - iy * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - px) / ix) ** 2));
        // (a pale far wall kept the pit shallow: it falls to the dark within a few courses)
        const d = (y - top) / 10;
        if (d < 1 && hash2(x, y, 33) > d * d * 1.6) {
          const course = Math.round(y - top) % 4 === 3 || (x + (((y - top) / 4) | 0) * 3) % 7 === 0;
          q.set(x, y, course ? VOID : d < 0.25 ? LIME[1] : LIME[0]);
        } else q.set(x, y, VOID);
      }
  });
  rim(false);
  // the golem, stood in the pit to its chest: squared blocks of dressed stone, each its own piece
  // and inked apart, banded in bronze; the far arm hangs into the dark, the near one is thrown over
  // the rim, its fist hooked on the coping
  // (a rounded head on rounded shoulders read as a boulder with eyes, a rock in a tub)
  const clip = (q: Pix) => {
    for (let y = py - 4; y < q.h; y++) for (let x = 0; x < S; x++) if (!inside(x, y, ix, iy)) q.clear(x, y);
  };
  // a block lit on its top face and left side, shaded down its right
  const block = (q: Pix, x: number, y: number, w: number, h: number, b: number) => {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++)
        q.set(x + i, y + j, LIME[j < 2 ? b + 1 : i === 0 ? b + 1 : i >= w - 2 ? b - 1 : j === h - 1 ? b - 1 : b]);
    q.rect(x, y + 1, w, 1, LIME[b]);
  };
  const strap = (q: Pix, x: number, y: number, w: number) => {
    q.rect(x, y, w, 2, BRONZE[2]);
    q.rect(x, y, w, 1, BRONZE[3]);
    q.rect(x + w - 1, y, 1, 2, BRONZE[1]);
    for (let i = x + 2; i < x + w - 1; i += 3) q.set(i, y + 1, BRONZE[0]);
  };
  // the far arm, hanging into the dark beside it
  layer(p, (q) => {
    block(q, cx - 15, g + 13, 6, 24, 2);
    strap(q, cx - 15, g + 21, 6);
    clip(q);
  });
  // the trunk: coursed stone, the cistern-core lit in a bronze port on its chest
  layer(p, (q) => {
    ashlar(q, cx - 9, g + 11, 19, F + 42 - g - 11, 2);
    q.rect(cx - 9, g + 11, 19, 1, LIME[3]);
    q.ellipse(cx + 0.5, g + 18.5, 3.5, 3.5, (_x, _y, nx, ny) => BRONZE[-nx - ny > 0.6 ? 3 : nx + ny > 0.6 ? 0 : 1]);
    q.ellipse(cx + 0.5, g + 18.5, 2, 2, (_x, _y, nx, ny) => AETH[-nx - ny > 0.3 ? 3 : 2]);
    clip(q);
  });
  // the shoulders: two square pauldron blocks, a bronze strap round each
  for (const [x, b] of [[cx - 17, 3], [cx + 8, 2]] as const)
    layer(p, (q) => {
      block(q, x, g + 7, 10, 9, b);
      strap(q, x, g + 11, 10);
    });
  // the head: a squared block sunk between the shoulders, a heavy brow over two lit eyes, a
  // bronze jaw
  layer(p, (q) => {
    q.poly([[cx - 5, g], [cx + 5, g], [cx + 6, g + 1], [cx + 6, g + 12], [cx - 5, g + 12], [cx - 6, g + 11], [cx - 6, g + 1]], (x, y) =>
      LIME[y < g + 2 ? 4 : x < cx - 4 ? 4 : x > cx + 3 ? 1 : 3],
    );
    q.rect(cx - 6, g + 3, 13, 1, LIME[4]);
    q.rect(cx - 5, g + 4, 11, 2, VOID);
    q.rect(cx - 6, g + 8, 13, 4, BRONZE[1]);
    q.rect(cx - 6, g + 8, 13, 1, BRONZE[3]);
    q.rect(cx - 6, g + 9, 1, 3, BRONZE[2]);
    for (const x of [cx - 4, cx, cx + 4]) q.set(x, g + 10, BRONZE[0]);
  });
  p.rect(cx - 4, g + 4, 2, 1, AETH[3]);
  p.rect(cx + 2, g + 4, 2, 1, AETH[2]);
  p.rect(cx - 1, g + 6, 2, 1, LIME[1]);
  // its trunk going down into the dark
  for (let y = g + 20; y < F + 42; y++)
    for (let x = 2; x < S - 2; x++) {
      if (!p.has(x, y) || p.col(x, y) === VOID || !inside(x, y, ix, iy)) continue;
      const d = (y - g - 20) / 11;
      if (hash2(x, y, 37) < d * 1.4) p.set(x, y, d > 0.5 ? VOID : LIME[0]);
    }
  rim(true);
  // the near arm thrown over the rim: the upper arm down from the shoulder, a bronze cuff at the
  // elbow, the forearm across the dark to a fist with its knuckles on the coping's front edge
  // (a limb and a block on the shoulder read as a jumble, a sofa's armrest)
  const A = [LIME[1], LIME[2], LIME[3], LIME[4]];
  layer(p, (q) => {
    limb(q, cx + 14, g + 13, cx + 17, g + 22, 7, A);
    limb(q, cx + 17, g + 22, cx + 17, g + 30, 6, A);
    q.rect(cx + 13, g + 21, 8, 3, BRONZE[2]);
    q.rect(cx + 13, g + 21, 8, 1, BRONZE[3]);
    q.rect(cx + 20, g + 21, 1, 3, BRONZE[1]);
  });
  // the fist: the back of the hand lit on top, four knuckles, the fingers curled down over the edge
  layer(p, (q) => {
    const [fx, fy] = [cx + 12, g + 29];
    q.rect(fx - 2, fy + 1, 3, 4, LIME[3]);
    q.rect(fx - 2, fy + 1, 3, 1, LIME[4]);
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < 11; i++) {
        const groove = i % 3 === 2;
        let c: number;
        if (j < 3) c = j === 0 || i === 0 ? LIME[4] : i === 10 ? LIME[1] : LIME[3];
        else if (j === 3) c = groove ? LIME[0] : i % 3 === 0 ? LIME[4] : LIME[3];
        else c = groove ? VOID : j === 6 ? LIME[1] : i % 3 === 0 ? LIME[3] : LIME[2];
        q.set(fx + i, fy + j, c);
      }
  });
  // the owner's band on the rim's lip, a pennant on the rim
  teamBand(p, 14, py + ry + 1, 20);
  pennant(p, 6, py + 10, 10);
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
  // an N–S run seen from above: the same coursed limestone as a run's face between a verdigris
  // coping lip on each side, lit on the left, the shaded flank on the right (a run of coping alone
  // read as a glowing channel, a pipe)
  const runV = (y0: number, y1: number) => {
    for (let y = y0; y < y1; y++) {
      const row = y >> 2;
      p.set(2, y, INK);
      p.set(3, y, VERD[3]);
      p.set(4, y, VERD[1]);
      for (let x = 5; x < 12; x++) {
        const joint = y % 4 === 3 || x === (row & 1 ? 7 : 10);
        p.set(x, y, joint ? LIME[1] : x === 5 ? LIME[4] : y % 4 === 0 ? LIME[4] : LIME[3]);
      }
      p.set(12, y, VERD[0]);
      p.set(13, y, LIME[1]);
      p.set(14, y, INK);
      if (y % 8 === 5) p.set(8, y, AETH[2]);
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
// Spillgate: a square stone gate-tower, a sluice in its face pouring a thin bright stream of
// aether down into a basin at its foot

function spillgate(p: Pix, F: number, S: number) {
  // a sluice tower: a tapering shaft of dressed stone, a raised sluice-gate in its face over a
  // bronze spout, the spill falling to a basin (a round lens on the face read as a washing machine
  // or a clock). It is a defence: a fighting gallery of copper-capped merlons on corbels crowns it,
  // the dome set back behind, and arrow loops flank the spill
  // (under a bare dome over a pouring spout it read as a fountain or a tap)
  const cx = S / 2;
  layer(p, (q) => {
    // battered base, then the shaft
    ashlar(q, 3, F + S - 12, S - 6, 10, 2);
    ashlar(q, 7, F - 12, S - 14, S + 2, 3);
    dome(q, cx, F - 17, 7, 9);
    q.rect(cx - 1, F - 29, 2, 3, BRONZE[3]);
  });
  // the gallery: a parapet wider than the shaft on a row of corbels, the drops between them dark
  layer(p, (q) => {
    for (let x = 5; x < S - 5; x++) {
      const gap = (x - 5) % 3 === 2;
      q.set(x, F - 12, gap ? VOID : LIME[3]);
      q.set(x, F - 11, gap ? VOID : LIME[1]);
    }
    ashlar(q, 4, F - 17, S - 8, 5, 3);
    // merlons, each capped in copper
    for (let x = 4; x < S - 5; x += 5) {
      ashlar(q, x, F - 20, 3, 3, 3);
      band(q, x, F - 21, 3, 1);
    }
    teamBand(q, 6, F - 15, S - 12);
  });
  // arrow loops either side of the spill
  for (const x of [cx - 6, cx + 5]) {
    p.rect(x, F + 8, 1, 6, VOID);
    p.rect(x - 1, F + 10, 3, 1, VOID);
    p.set(x - 1, F + 8, LIME[4]);
  }
  // the sluice: a dark mouth in the face, its gate drawn up between two tall bronze rails
  layer(p, (q) => {
    for (const x of [cx - 5, cx + 4]) {
      q.rect(x, F - 8, 1, 13, BRONZE[x < cx ? 3 : 1]);
      q.rect(x, F - 8, 1, 1, BRONZE[3]);
    }
    q.rect(cx - 4, F - 6, 8, 4, BRONZE[1]);
    q.rect(cx - 4, F - 6, 8, 1, BRONZE[3]);
    q.rect(cx - 4, F - 4, 8, 1, BRONZE[0]);
    q.rect(cx - 4, F - 1, 8, 5, VOID);
  });
  // the spout jutting from the mouth: a bronze trough, the spill running in it
  layer(p, (q) => {
    q.rect(cx - 4, F + 3, 8, 3, BRONZE[2]);
    q.rect(cx - 4, F + 3, 1, 3, BRONZE[3]);
    q.rect(cx + 3, F + 3, 1, 3, BRONZE[1]);
    q.rect(cx - 4, F + 5, 8, 1, BRONZE[1]);
    q.rect(cx - 3, F + 3, 6, 2, AETH[2]);
    q.rect(cx - 2, F + 3, 2, 1, AETH[3]);
  });
  // the basin at the tower's foot, rimmed in stone, the pool in it lit where the spill strikes
  layer(p, (q) =>
    q.ellipse(cx, F + 28, 9, 3.5, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.55 ? LIME[ny < 0 ? 2 : 3] : AETH[nx * nx + ny * ny < 0.15 ? 3 : -nx * 0.5 - ny * 0.8 > 0.2 ? 2 : 1])),
  );
  // the spill: a thin bright stream falling from the spout's lip to the basin, a splash at its foot
  for (let y = F + 6; y < F + 28; y++) {
    p.set(cx - 1, y, (y - F) % 7 === 3 ? AETH[2] : AETH[3]);
    p.set(cx, y, (y - F) % 5 === 1 ? AETH[3] : AETH[1]);
  }
  for (const [x, y] of [[cx - 3, F + 26], [cx + 2, F + 26], [cx - 4, F + 27], [cx + 3, F + 27], [cx - 2, F + 25], [cx + 1, F + 25]] as const) p.set(x, y, AETH[3]);
  pennant(p, 5, F - 21, 7);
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
  keep: hero(4, 42, (p, F, S) => seat(p, F, S, 1), [{ x: 32, y: 6, kind: 'magic' }, { x: 10, y: 26, kind: 'steam' }]),
  castle: hero(4, 54, (p, F, S) => seat(p, F, S, 2), [{ x: 32, y: 4, kind: 'magic' }, { x: 10, y: 38, kind: 'steam' }]),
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
  tower: hero(2, 30, spillgate, [{ x: 16, y: 32, kind: 'magic' }]),
  // (their tower upgrades are Spillgates too: without these they fell through to the Lionguard's)
  guardtower: hero(2, 30, spillgate, [{ x: 16, y: 32, kind: 'magic' }]),
  cannontower: hero(2, 30, spillgate, [{ x: 16, y: 32, kind: 'magic' }]),
};
