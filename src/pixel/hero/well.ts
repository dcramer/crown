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
import { councilPose } from '../councilUnits';
import type { View } from '../doll';
import { LIME as KIT_LIME, VERD_WORKS as KIT_VERD, BRONZE as KIT_BRONZE, LEY_WORKS as LEY, INK, SLOT, block, column, core as leyCore, joint as kitJoint, speckle, tone } from '../councilKit';

/** Limestone, dark → light: the bible's ramp (councilKit.ts) from its second step, so the units and the works are one stone. */
const LIME = KIT_LIME.slice(1);
/** Verdigris: bronze gone green, kept under 30% saturation (the bible's; the old greens read as copper roofs). */
const VERD = KIT_VERD.slice(1);
// bronze, saturated enough that weathering keeps it metal (the bible's ramp greys to timber brown in
// weather.ts) and green enough that the team swap (mw.ts toCyan) leaves it alone
const BRONZE = [0x4a340c, 0x7a5612, 0xa8761e, 0xd0943a];
/** A wrought posed in its works: its bronze moved onto the ramp above, which weathering leaves metal (the kit's own
 * ramp went timber-brown, and a walker's legs sank into the dark of its bay). */
function posed(k: string, view: View): Pix | null {
  const p = councilPose(k, view);
  if (!p) return null;
  const to = new Map(KIT_BRONZE.map((c, i) => [c, BRONZE[Math.max(0, i - 1)]]));
  for (let i = 0; i < p.px.length; i++) {
    const c = to.get(p.px[i] & 0xffffff);
    if (c !== undefined) p.px[i] = (p.px[i] & ~0xffffff) | c;
  }
  return p;
}
/** Ley light (the bible's, from its second step, weather-safe): it glows after dusk through lighting.ts LEY_GLOW. */
const AETH = LEY.slice(1);
/** The pack's red team ramp (swapped for the owner's colour at bake time). */
const TEAM = [0x7a2424, 0xa43434, 0xbc4e4e, 0xd8746a];

/**
 * A works: `fn` draws it with its footprint's top row at F; `t` is 0 for the built art and 1..n for the frames of
 * its motion while it works (`work`: hero.ts, played with the built frame at 6 fps), or all the time if `always`.
 */
function hero(size: number, top: number, fn: (p: Pix, F: number, S: number, t: number) => void, emitters?: Hero['emitters'], work?: { n: number; always?: boolean }): Hero {
  const make = (t: number) => {
    const S = size * 16;
    const p = new Pix(S, S + top);
    fn(p, top, S, t);
    return p;
  };
  return { top, emitters, draw: () => make(0), ...(work && { work: { ...work, draw: make } }) };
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

/**
 * A seam of aether: a straight line of the ley's deepest step, never lit after dusk (DISTINCTNESS, the Council "At
 * night": the slot is a works' one light, and any second light is dimmer and straight).
 */
function seam(q: Pix, x: number, y: number, len: number, vertical = false) {
  for (let i = 0; i < len; i++) {
    if (vertical) q.set(x, y + i, AETH[0]);
    else q.set(x + i, y, AETH[0]);
  }
}

/**
 * A works' slot, its one light (DISTINCTNESS, the Council "At night"): a straight cut `w` long and two rows deep, lit
 * through in the ley's bright step with a hot middle third, glowing after dusk (lighting.ts LEY_GLOW). `dim` ebbs it.
 */
function slot(q: Pix, x: number, y: number, w: number, dim = 0) {
  const c0 = Math.floor(w / 3),
    c1 = w - c0;
  for (let j = 0; j < 2; j++) for (let i = 0; i < w; i++) q.set(x + i, y + j, i >= c0 && i < c1 && !dim ? AETH[3] : AETH[dim > 1 ? 1 : 2]);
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
 * An arched opening, `w` wide and `h` tall with its foot on `base`: a dressed ring of voussoirs round the dark and a
 * pale keystone. (Lit inside, a door was the Gnash's round light: DISTINCTNESS, the Council "At night".)
 */
function arch(q: Pix, cx: number, base: number, w: number, h: number) {
  const r = w / 2;
  for (let y = base - h; y < base; y++)
    for (let x = Math.round(cx - r); x < Math.round(cx + r); x++) {
      const dy = y - (base - h + r);
      if (dy < 0 && (x + 0.5 - cx) ** 2 + dy * dy > r * r) continue;
      const inside = (x + 0.5 - cx) ** 2 + dy * dy < (r - 1) * (r - 1) || dy >= 0;
      const edge = x === Math.round(cx - r) || x === Math.round(cx + r) - 1 || !inside;
      q.set(x, y, edge ? LIME[4] : VOID);
    }
  q.rect(Math.round(cx) - 1, base - h - 1, 2, 2, LIME[4]);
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

/** The owner's colour as a painted band (small, so weathering keeps it paint, not a tarred roof). */
function teamBand(q: Pix, x: number, y: number, w: number) {
  q.rect(x, y, w, 1, TEAM[2]);
  q.rect(x, y + 1, w, 1, TEAM[1]);
}

/**
 * The owner's enamel: a squared plate of the side's colour rimmed in bronze, as the wrought wear it (councilKit.ts
 * `plate`). Lit along its top, shaded down its right edge; the ramp's darkest step is left out, where a teal side met
 * the verdigris. Big enough to be a patch at 1× (tools/audit/teamcheck.mjs: a building's side is one connected
 * patch of 24 px or more), where a painted band two rows deep was not; and under 36 px of enamel inside the rim, or
 * weathering takes it for a team roof and tars it (weather.ts).
 */
function enamel(q: Pix, x: number, y: number, w: number, h: number) {
  // the bronze rim lit along its top and left (its foot left at the middle step: a darker one sat near some sides'
  // colours at night and blurred the plate into its rim, tools/audit/teamcheck.mjs)
  q.rect(x, y, w, h, BRONZE[2]);
  q.rect(x, y, w, 1, BRONZE[3]);
  q.rect(x, y, 1, h - 1, BRONZE[3]);
  // the enamel lit along its top and left over the ramp's middle; a narrow plate keeps its old step down its right
  // edge. (A broad one shaded down its right and foot as well as struck sat too dark for some sides at night: teamcheck)
  const iw = w - 2,
    ih = h - 2;
  for (let j = 0; j < ih; j++)
    for (let i = 0; i < iw; i++) q.set(x + 1 + i, y + 1 + j, TEAM[iw < 5 ? (j === 0 ? 3 : i === iw - 1 ? 1 : 2) : j === 0 || i === 0 ? 3 : 2]);
  // the Council's lozenge struck into it, an outline a team step down round a lit boss (a badge, not a swatch; every
  // tone a TEAM step, none ley light: DISTINCTNESS "the plate is enamel")
  if (iw >= 5 && ih >= 3) {
    const r = ih >= 5 ? 2 : 1,
      cx = x + 1 + Math.floor((iw - 1) / 2),
      cy = y + 1 + (r === 2 ? 2 : Math.floor((ih - 1) / 2));
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dy) === r) q.set(cx + dx, cy + dy, TEAM[1]);
    q.set(cx, cy, TEAM[3]);
  }
}

/**
 * The owner's cloth: a square of the side's colour hung from a bronze arm on a staff whose foot is (x, y). Square and
 * still, never a flying pennant (ART-BIBLE §4: everything the Council owns is square).
 */
function pennant(p: Pix, x: number, y: number, h = 10) {
  layer(p, (q) => {
    q.rect(x, y - h, 1, h, BRONZE[2]);
    q.rect(x, y - h, 7, 1, BRONZE[3]);
    q.set(x, y - h - 1, BRONZE[3]);
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < 5; i++) q.set(x + 1 + i, y - h + 1 + j, j === 5 && i % 2 ? BRONZE[1] : TEAM[j === 0 ? 3 : i === 4 ? 1 : j > 3 ? 1 : 2]);
  });
}

// ---------------------------------------------------------------------------
// Wellhouse → Undercroft → Council Seat: a domed cistern-house between two square wings, a slot of
// ley across its drum. The dome is the seat's mark and no other Council work wears one. The
// Undercroft is a storey taller all through: the wings raise an upper loggia, the drum a raised
// arcade under a broader dome, vent stacks on the wings. The Council Seat adds four pylons and a
// second drum under a crowned ring. Nothing gabled, nothing timbered: they are not the Lionguard's halls.
// (the Undercroft once only added two vent stacks and a foot arcade, and read as the Wellhouse)

function seat(p: Pix, F: number, S: number, tier: number, t = 0) {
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
    // the owner's enamel, a square plate on each wing's face (DISTINCTNESS: the Council's team colour is the plate)
    // (pennants on the wings' corners were cloth on poles, the Company's standard)
    for (const x of [8, S - 16]) enamel(q, x, F + 19, 8, 7);
  });
  // the upper storey's loggia: two arches a wing, dark inside (lit, a row of arches read as lamps at night)
  if (tier >= 1) for (const x of [8, 16, S - 16, S - 8]) layer(p, (q) => arch(q, x, F + 14, 6, F + 14 - wingTop - 4));
  if (tier >= 1)
    // vent stacks on the wings
    layer(p, (q) => {
      for (const x of [7, S - 13]) {
        ashlar(q, x, wingTop - 12, 6, 10, 3);
        band(q, x - 1, wingTop - 14, 8, 2);
      }
    });
  const pyTop = wingTop - 10;
  if (tier >= 2)
    // four pylons at the corners, each under a bronze cap
    layer(p, (q) => {
      for (const x of [0, S - 7]) {
        ashlar(q, x, pyTop, 7, F + 46 - pyTop, 3);
        q.rect(x, pyTop - 4, 7, 4, BRONZE[2]);
        q.rect(x, pyTop - 4, 7, 1, BRONZE[3]);
        // the owner's enamel down each pylon
        enamel(q, x, pyTop + 6, 7, 9);
      }
    });
  // the drum and its dome (the Wellhouse's drum stands a storey over the Wrighting Floor's roof: DISTINCTNESS, the
  // hall at least 1.3× the barracks' height)
  const dw = [28, 34, 36][tier],
    dx = cx - dw / 2,
    dTop = [F, F - 8, F - 12][tier];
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
    if (tier >= 2) return;
    // the lantern on the crown, stone under a verdigris cap and a bronze finial
    q.rect(cx - 2, ly - 5, 4, 5, LIME[3]);
    q.rect(cx - 2, ly - 5, 1, 5, LIME[4]);
    q.rect(cx - 3, ly - 6, 6, 2, VERD[2]);
    q.rect(cx - 1, ly - 8, 2, 2, BRONZE[3]);
  });
  // the Council Seat's crown (Mark III): a bronze ring on two arms over the dome, a dressed stone held in it
  if (tier >= 2) seatCore(p, cx, ly);
  // the raised arcade across the drum's upper storey
  if (tier >= 1) for (const x of [cx - 10, cx, cx + 10]) layer(p, (q) => arch(q, x, dTop + 13, 6, 11));
  // the seat's one light, a slot across the drum, and the owner's enamel under it, stone all round; the great arch
  // dark under them (a lit door and a pool of ley at its foot were the Gnash's round light)
  const slotY = tier >= 1 ? dTop + 16 : dTop + 4;
  layer(p, (q) => {
    arch(q, cx, F + 46, 12, tier >= 1 ? 22 : 20);
    q.rect(cx - 8, slotY - 1, 16, 4, SLOT);
    slot(q, cx - 7, slotY, 14);
    enamel(q, cx - 5, slotY + 5, 9, 7);
  });
  // the slot breathing while the seat works
  if (t) for (let x = cx - 7; x < cx + 7; x++) if (Math.abs(x + 0.5 - cx) > [7, 2, 4, 2][t]) p.set(x, slotY, AETH[1]);
  // an arcade along the wings' foot, dark (two big arches a wing: four small ones read as a comb); the Wellhouse's
  // wings, a storey lower, a single arch under each plate
  if (tier >= 1) for (const x of [12, S - 12]) layer(p, (q) => arch(q, x, F + 44, 8, 10));
  else for (const x of [12, S - 12]) layer(p, (q) => arch(q, x, F + 37, 6, 8));
  if (tier >= 2) for (let x = cx - 9; x <= cx + 9; x += 6) layer(p, (q) => arch(q, x, dTop - 1, 4, 6));
  // ducts down the drum's flanks into the wings
  duct(p, dx + 1, slotY + 4, dx + 1, F + 42);
  duct(p, dx + dw - 3, slotY + 4, dx + dw - 3, F + 42);
  // seams along the wings
  seam(p, 5, F + 38, 14);
  seam(p, S - 19, F + 38, 14);
  // the step before the door, dressed stone
  layer(p, (q) => {
    q.rect(cx - 8, F + 46, 16, 3, LIME[3]);
    q.rect(cx - 8, F + 46, 16, 1, LIME[4]);
    q.rect(cx + 6, F + 46, 2, 3, LIME[1]);
  });
}

/** A dressed stone held in a tilted bronze ring on two verdigris arms, standing on a dome's crown at (cx, y). */
function seatCore(p: Pix, cx: number, y: number) {
  const cy = y - 7,
    rx = 10,
    ry = 3;
  const ring = (front: boolean) =>
    layer(p, (q) =>
      q.ellipse(cx, cy, rx, ry, (x, yy, nx, ny) => {
        if (nx * nx + ny * ny < 0.5 || (ny > 0) !== front) return null;
        return BRONZE[ny < -0.3 ? 3 : nx > 0.6 ? 1 : 2];
      }),
    );
  // the arms rise from the dome's shoulders to the ring's ends
  layer(p, (q) => {
    for (const s of [-1, 1]) {
      q.line(cx + s * 6, y + 4, cx + s * (rx - 1), cy + 1, VERD[2]);
      q.line(cx + s * 7, y + 4, cx + s * rx, cy + 1, s < 0 ? VERD[3] : VERD[1]);
    }
    q.rect(cx - 2, y - 1, 4, 3, BRONZE[2]);
    q.rect(cx - 2, y - 1, 4, 1, BRONZE[3]);
  });
  ring(false);
  // (a round core of ley here was a lamp: the seat's light is its slot)
  layer(p, (q) => {
    ashlar(q, cx - 4, cy - 6, 8, 8, 3);
    q.rect(cx - 5, cy - 7, 10, 2, VERD[3]);
    q.rect(cx - 5, cy - 6, 10, 1, VERD[1]);
  });
  ring(true);
  for (const s of [-1, 1]) p.set(cx + s * rx, cy, BRONZE[3]);
}

// ---------------------------------------------------------------------------
// The Ward Generator (wardstone), from the style frame (frames/council.ts): a stepped plinth, four verdigris arms
// bending in to hold a bronze ring, a core of ley light in it. The dome it throws is an effect (fx/Wards.ts).

function wardGenerator(p: Pix, F: number, _S: number, t = 0) {
  const y = F - 16;
  // the back arms
  layer(p, (l) => {
    for (const x of [9, 22]) {
      column(l, x, y + 18, y + 33, 1, VERD, -0.1);
      l.line(x, y + 18, x + (x < 16 ? 3 : -3), y + 13, VERD[1]);
    }
  });
  // the plinth: two steps of dressed stone, ducts low along the lower step, the owner's enamel on the upper
  layer(p, (l) => {
    block(l, 2, y + 34, 28, 13, 5, LIME);
    block(l, 6, y + 28, 20, 9, 4, LIME);
    for (const x of [5, 11, 19, 25]) {
      l.rect(x, y + 41, 2, 4, SLOT);
      l.set(x, y + 44, AETH[0]);
      l.set(x + 1, y + 43 - (t === 2 ? 1 : 0), AETH[t === 2 ? 2 : 1]);
    }
    enamel(l, 11, y + 31, 10, 6);
    speckle(l, 2, y + 43, 28, 4, LIME[0], 0.3, 5);
    speckle(l, 6, y + 30, 20, 3, LIME[0], 0.15, 6, LIME[2]);
    l.rect(2, y + 39, 28, 1, VERD[2]);
    for (let x = 4; x < 30; x += 4) l.set(x, y + 39, BRONZE[3]);
  });
  // the core: ley light riding in a bronze ring, the ring's far half behind it and its near half before
  const ring = (front: boolean) =>
    layer(p, (l) =>
      l.ellipse(16, y + 18, 9, 2.8, (x, yy, nx, ny) => (nx * nx + ny * ny < 0.4 || ny > 0 !== front ? null : tone(BRONZE, 0.7 - ny * 0.4 - nx * 0.2, x, yy))),
    );
  ring(false);
  layer(p, (l) => {
    leyCore(l, 16, y + 14, 5.5, 5.5, [0.75, 0.95, 1.15, 0.95][t], LEY);
    l.set(14, y + 12, AETH[3]);
  });
  ring(true);
  // the near arms, bent in under the ring
  layer(p, (l) => {
    for (const x of [5, 26]) {
      column(l, x, y + 22, y + 37, 1.3, VERD, 0.05);
      const s = x < 16 ? 1 : -1;
      l.line(x, y + 22, x + 3 * s, y + 18, VERD[3]);
      l.line(x + s, y + 22, x + 4 * s, y + 18, VERD[2]);
      l.set(x, y + 26, BRONZE[3]);
      l.set(x, y + 32, BRONZE[3]);
    }
  });
}

// ---------------------------------------------------------------------------
// Wrighting Floor (barracks): a stone hall open along its front, a forge at one end of the floor
// and a wrought standing on its cradle under a gantry, its arm swung in on a chain to be fitted.

function wrightingFloor(p: Pix, F: number, S: number, t = 0) {
  // (an arched door with a wrought standing in it read as a figure in a framed box: the whole front
  // is open, so the floor and its work are the building)
  // the forge's stack over the floor's right end, a bronze-banded stone chimney smoking (as a plain box under a
  // coping the floor was the Cloister's silhouette)
  // (the stack and the hoist stand a storey under the Wellhouse's dome: DISTINCTNESS, the hall at least 1.3× the
  // barracks' height)
  layer(p, (q) => {
    ashlar(q, S - 15, F - 14, 8, 11, 3);
    band(q, S - 16, F - 16, 10, 3);
    q.rect(S - 15, F - 9, 8, 1, BRONZE[2]);
    q.set(S - 15, F - 9, BRONZE[3]);
    q.rect(S - 14, F - 16, 6, 1, VOID);
  });
  // a hoist on the roof's left end: a bronze A-frame, a pauldron block slung under it on its way up
  layer(p, (q) => {
    q.line(5, F - 4, 11, F - 14, BRONZE[3]);
    q.line(17, F - 4, 11, F - 14, BRONZE[1]);
    q.rect(9, F - 16, 5, 2, BRONZE[2]);
    q.rect(9, F - 16, 5, 1, BRONZE[3]);
  });
  const lift = [0, 1, 2, 1][t];
  for (let y = F - 14; y < F - 11 - lift; y++) p.set(11, y, (y + t) % 2 ? BRONZE[1] : BRONZE[3]);
  layer(p, (q) => {
    q.rect(8, F - 11 - lift, 7, 4, VERD[2]);
    q.rect(8, F - 11 - lift, 7, 1, VERD[3]);
    q.rect(14, F - 10 - lift, 1, 3, VERD[1]);
  });
  layer(p, (q) => {
    ashlar(q, 2, F - 2, S - 4, 40, 3);
    band(q, 1, F - 5, S - 2, 4);
  });
  // the owner's enamel, a square plate set on the coping over the opening
  layer(p, (q) => enamel(q, S / 2 - 5, F - 5, 9, 7));
  // the floor: dark, warm toward the forge at the right, aether running in a channel across it
  for (let y = F + 5; y < F + 38; y++)
    for (let x = 7; x < S - 7; x++) {
      const warm = x > 30 ? (x - 30) / 11 + (y - F - 5) / 60 : 0;
      p.set(x, y, warm > 0.7 ? FIRE[0] : (x + y * 3) % 11 === 0 && y < F + 24 ? 0x221e18 : VOID);
    }
  for (let x = 7; x < S - 7; x++) p.set(x, F + 37, x > 30 ? FIRE[1] : AETH[0]);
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
  // the forge breathing while the floor works
  const roar = [0, 1, 2, 1][t];
  p.rect(35, F + 28 - roar, 3, 5 + roar, FIRE[2]);
  p.rect(35, F + 30 - roar, 3, 3 + roar, FIRE[3]);
  for (let x = 29 + (t & 1); x < S - 7; x += 2) p.set(x, F + 38, FIRE[2]);
  // a rack of tools on the left wall: tongs, a hammer, a chisel
  layer(p, (q) => {
    q.rect(8, F + 10, 6, 1, BRONZE[1]);
    q.rect(9, F + 11, 1, 6, LIME[3]);
    q.rect(11, F + 11, 1, 5, LIME[3]);
    q.rect(10, F + 16, 3, 2, LIME[2]);
    q.rect(13, F + 11, 1, 4, BRONZE[2]);
  });
  // the cradle, and a Mech Mason stood on it (councilUnits.ts: the wrought the floor raises), a chain from the rail
  // to its shoulder
  layer(p, (q) => ashlar(q, 11, F + 33, 18, 5, 4));
  const mason = posed('melee', 'down');
  if (mason) layer(p, (q) => q.blit(mason, 20 - (mason.w >> 1), F + 35 - mason.h));
  for (let y = F + 6; y < F + 14; y++) p.set(27, y, (y + t) % 2 ? BRONZE[1] : BRONZE[3]);
  // the fitting: sparks off the joint where the arm is being seated
  const sparks: [number, number][][] = [[], [[25, 13], [29, 12], [28, 16]], [[24, 11], [30, 14], [26, 16], [28, 10]], [[29, 10], [23, 14]]];
  for (const [x, y] of sparks[t]) p.set(x, F + y, y < 12 ? FORGE[3] : AETH[3]);
  // parts in the yard before the floor: a chest-plate and a spare head  // parts in the yard before the floor: a chest-plate and a spare head
  layer(p, (q) => {
    q.rect(6, F + 41, 8, 3, BRONZE[2]);
    q.rect(6, F + 41, 8, 1, BRONZE[3]);
    q.rect(36, F + 40, 5, 4, LIME[3]);
    q.rect(36, F + 40, 1, 4, LIME[4]);
  });
  p.rect(37, F + 42, 3, 1, VOID);
}

// ---------------------------------------------------------------------------
// Mason's Lodge (range: it raises the Lobber): a square lodge under a flat stepped coping, and outside it what it makes,
// the Lobber's short fat mortar on a stone bed pointing up, its mouth open, and a rack of round shot cut in the yard.
// (a hipped roof and a derrick hoisting a block read as a tower with a crane, nothing to do with the Lobber: DISTINCTNESS
// "Buildings: what each must show at 1×")

function masonsLodge(p: Pix, F: number, S: number, t = 0) {
  // the lodge: dressed stone, a flat coping, a stepped parapet in the middle
  layer(p, (q) => {
    ashlar(q, 1, F + 8, 16, 32, 3);
    band(q, 0, F + 5, 18, 3);
    ashlar(q, 3, F + 1, 12, 4, 4);
    band(q, 2, F - 1, 14, 2);
  });
  layer(p, (q) => {
    arch(q, 9, F + 40, 10, 13);
    // its one light, a slot over the door, and the owner's enamel between them
    q.rect(2, F + 11, 14, 4, SLOT);
    slot(q, 3, F + 12, 12);
    enamel(q, 5, F + 17, 9, 7);
  });
  // the mortar's bed: a block of dressed stone across the yard, verdigris along its top
  layer(p, (q) => {
    ashlar(q, 18, F + 33, 29, 8, 3);
    band(q, 17, F + 31, 31, 2);
    enamel(q, 38, F + 34, 8, 7);
  });
  // the rack of shot on the bed: round stones cut in the lodge, two and one on them, chocked in bronze
  const ball = (x: number, y: number) =>
    layer(p, (q) => q.ellipse(x, y, 2.7, 2.7, (_x, _y, nx, ny) => LIME[-nx - ny > 0.8 ? 4 : nx + ny > 0.6 ? 1 : 3]));
  layer(p, (q) => {
    q.rect(18, F + 30, 11, 1, BRONZE[3]);
    for (const x of [18, 28]) q.rect(x, F + 27, 1, 3, BRONZE[2]);
  });
  for (const [x, y] of [[20.5, 27.6], [26, 27.6], [23.2, 23.2]] as const) ball(x, F + y);
  // the mortar: short and fat, cocked up and out from the lodge on its trunnions (the Lobber's, councilUnits.ts),
  // hooped in worn bronze, its flared mouth open to the sky; working, it kicks back on its bed and smokes
  // (upright, a fat tube on a block read as a bin or a chimney; a hipped roof and a derrick hoisting a block read as a
  // tower with a crane: DISTINCTNESS "Buildings: what each must show at 1×")
  const kick = [0, 2, 1, 0][t];
  const [bx, by] = [34 - kick * 0.4, F + 29 + kick * 0.9];
  const [ux, uy] = [0.38, -0.925];
  const L = 19;
  const r = (u: number) => (u > L - 2.5 ? 7.5 : u > L - 4 ? 6.3 : u < 3 ? 4.6 + u * 0.3 : 5.5);
  layer(p, (q) => {
    for (let y = F - 4; y < F + 36; y++)
      for (let x = 24; x < S; x++) {
        const dx = x + 0.5 - bx,
          dy = y + 0.5 - by;
        const u = dx * ux + dy * uy,
          v = dx * -uy + dy * ux;
        if (u < -4 || u > L) continue;
        const rr = r(Math.max(0, u));
        // the breech, rounded
        if (u < 0 && u * u + v * v > rr * rr) continue;
        if (Math.abs(v) > rr) continue;
        const n = v / rr;
        const mouth = u > L - 1.6 && Math.abs(v) < rr - 1.6;
        const hoop = Math.abs(u - 4) < 0.8 || (u > L - 2.5 && u < L - 1.6);
        q.set(x, y, mouth ? SLOT : hoop ? (n < -0.3 ? BRONZE[3] : BRONZE[2]) : VERD[n < -0.55 ? 3 : n < 0 ? 2 : n < 0.6 ? 1 : 0]);
      }
  });
  // the cheeks the trunnions ride in, the near one's boss over the barrel's foot
  layer(p, (q) => {
    q.poly([[30, F + 31], [32, F + 24], [38, F + 24], [41, F + 31]], (x) => BRONZE[x < 33 ? 3 : x > 38 ? 1 : 2]);
  });
  layer(p, (q) => kitJoint(q, 35, F + 26, 1.7, BRONZE));
  if (t === 2) for (const [x, y] of [[41, F + 3], [43, F + 1], [40, F]]) p.set(x, y, LIME[4]);
  // a shot on the banker before the door, half cut, chips round it
  layer(p, (q) => {
    q.rect(21, F + 43, 8, 2, BRONZE[1]);
    q.rect(21, F + 43, 8, 1, BRONZE[3]);
  });
  ball(25, F + 40.4);
  for (const [x, y] of [[3, F + 44], [7, F + 46], [33, F + 44], [38, F + 46]]) p.set(x, y, LIME[4]);
}

// ---------------------------------------------------------------------------
// Bronze Kiln (smith): a bottle kiln of limestone bound in bronze hoops, its firemouth roaring,
// a casting floor beside it with a crucible and a mould.

function bronzeKiln(p: Pix, F: number, S: number, t = 0) {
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
  // the firemouth roaring up and settling while the kiln works, its glow at the neck with it
  const roar = [0, 1, 3, 1][t];
  p.rect(cx - 2, F + 30 - roar, 4, 7 + roar, FIRE[2]);
  p.rect(cx - 1, F + 33 - roar, 2, 4 + roar, FIRE[3]);
  if (roar > 2) p.rect(cx - 3, F + 29, 6, 1, FIRE[1]);
  p.rect(cx - 2, F - 17, 4, 1, FIRE[roar > 1 ? 3 : 2]);
  // the casting floor
  layer(p, (q) => {
    for (const x of [36, 44]) ashlar(q, x, F + 18, 3, 20, 3);
    band(q, 34, F + 14, 13, 4);
  });
  layer(p, (q) => {
    q.rect(38, F + 32, 6, 4, BRONZE[1]);
    q.rect(38, F + 32, 6, 1, BRONZE[3]);
  });
  p.rect(39, F + 31, 4, 1, FIRE[t & 1 ? 3 : 2]);
  // the owner's enamel, square plates either side of the firemouth
  layer(p, (q) => {
    for (const x of [7, 26]) enamel(q, x, F + 23, 8, 7);
  });
}

// ---------------------------------------------------------------------------
// Walker Gantry (stables): an open yard before a forge, a bronze gantry crane on two stone piers
// over it, and a Mangoose on its chain under the beam.

/** A thick limb from (x0, y0) down to (x1, y1), lit on its left edge, shaded on its right. */
function limb(q: Pix, x0: number, y0: number, x1: number, y1: number, w: number, ramp: number[]) {
  const n = Math.max(1, Math.abs(y1 - y0));
  for (let k = 0; k <= n; k++) {
    const x = Math.round(x0 + ((x1 - x0) * k) / n - w / 2),
      y = Math.round(y0 + ((y1 - y0) * k) / n);
    for (let i = 0; i < w; i++) q.set(x + i, y, ramp[i === 0 ? 3 : i === w - 1 ? 0 : i === 1 ? 2 : 1]);
  }
}

function striderGantry(p: Pix, F: number, S: number, t = 0) {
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
    // the walker's bay: an open shed, dark inside, so the stone-and-bronze walker stands out against it
    // (against the forge-house's own stone it sank into the wall at 1×)
    // (dark above, behind the pale hull; the back wall's foot lit by the forge, behind the dark legs and their ink)
    for (let y = F + 13; y < F + 32; y++)
      for (let x = 9; x < 30; x++) {
        const lit = y >= F + 22 && !(y >= F + 28 && hash2(x, y, 43) < 0.25);
        q.set(x, y, lit ? ((y - F) % 4 === 1 || x % 8 === (y - F < 26 ? 3 : 7) ? KIT_LIME[0] : x > 22 && hash2(x, y, 44) < 0.4 ? 0x5a4a36 : KIT_LIME[1]) : VOID);
      }
  });
  // the fire: tongues licking up out of a bed of coals
  for (let x = 33; x < 40; x++) {
    const h = 5 + ((x * 7 + t * 3) % 5) + (x === 36 ? 3 : 0);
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
  // the Mangoose on the yard under the trolley (councilUnits.ts: the walker the gantry raises)
  const goose = posed('cavalry', 'side');
  let gTop = F + 6;
  if (goose) {
    const gx = 22 - (goose.w >> 1),
      gy = F + 37 - goose.h;
    layer(p, (q) => q.blit(goose, gx, gy));
    for (let y = 0; y < goose.h && gTop === F + 6; y++) for (let x = 0; x < goose.w; x++) if (goose.has(x, y)) (gTop = gy + y), (x = goose.w);
  }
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
  // the chain down to the walker's back
  for (let y = F - 9; y < gTop; y++) p.set(24, y, (y + t) % 2 ? BRONZE[1] : BRONZE[3]);
  // the fitting: sparks off the walker's back where the chain is made fast
  for (const [x, y] of ([[], [[21, -2], [27, -3]], [[20, -4], [28, -1], [25, -5]], [[22, -5]]] as [number, number][][])[t]) p.set(x, gTop + y, FORGE[3]);
  p.rect(23, gTop - 1, 3, 1, BRONZE[3]);
  // the owner's enamel, a square plate on each pier
  layer(p, (q) => {
    for (const x of [0, S - 6]) enamel(q, x, F + 1, 6, 8);
  });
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

function cloister(p: Pix, F: number, S: number, t = 0) {
  // (a stone running from above the roofs to the front step read as speared through the building:
  // it stands on its own plinth on the court's flags, the low front range well clear of its foot)
  // the back arcade, its corner domes
  layer(p, (q) => {
    ashlar(q, 3, F + 6, S - 6, 14, 3);
    band(q, 2, F + 4, S - 4, 2);
  });
  for (let x = 9; x < S - 6; x += 8) layer(p, (q) => arch(q, x, F + 20, 5, 10));
  // low square pavilions at the back corners, flat-coped (the dome is the Wellhouse's alone: DISTINCTNESS; as tall
  // as the ring's shoulders, they made the court the Wrighting Floor's box)
  layer(p, (q) => {
    for (const x of [2, S - 12]) {
      ashlar(q, x, F + 2, 10, 4, 3);
      band(q, x - 1, F + 1, 12, 2);
    }
  });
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
  });
  // the sleeper: an Undrunk's light held in an upright bronze ring (the Parishield's, councilUnits.ts) on a stepped
  // plinth in the court, two verdigris struts bracing it
  // (an obelisk from above the roofs to the step read as speared through the building)
  layer(p, (q) => {
    ashlar(q, 16, F + 24, 16, 4, 3);
    ashlar(q, 18, F + 21, 12, 3, 4);
    for (const s of [-1, 1]) {
      q.line(24 + s * 6, F + 21, 24 + s * 8, F + 9, s < 0 ? VERD[3] : VERD[1]);
      q.line(24 + s * 5, F + 21, 24 + s * 7, F + 9, VERD[2]);
    }
  });
  // the ring open to the sky, the sleeper's light a slot held across its heart: the Cloister's one light
  // (a round core of ley in it was a lamp, and lit arches round the court the Gnash's lit doors: DISTINCTNESS "At night")
  layer(p, (q) =>
    q.ellipse(24, F + 7, 9, 11, (x, y, nx, ny) => (nx * nx + ny * ny < 0.62 ? null : BRONZE[-nx - ny > 0.5 ? 3 : nx + ny > 0.6 ? 1 : 2])),
  );
  layer(p, (q) => {
    q.rect(17, F + 5, 14, 4, SLOT);
    slot(q, 18, F + 6, 12, t === 2 ? 1 : 0);
  });
  // a low front range closes the court, a gate in the middle
  layer(p, (q) => {
    ashlar(q, 3, F + 31, S - 6, 10, 3);
    band(q, 2, F + 29, S - 4, 2);
  });
  layer(p, (q) => {
    arch(q, 24, F + 41, 8, 9);
    // the owner's enamel either side of the gate
    for (const x of [7, S - 16]) enamel(q, x, F + 32, 9, 7);
  });
}

// ---------------------------------------------------------------------------
// Kite Loft (aviary): a broad loft-house under an upper storey, its great arched door open on the yard, and on the
// roof a bronze launch cradle with a Torcher docked in it (councilUnits.ts: the kite the loft raises).
// (a plain shaft with a slab on top and the kite flying off by itself failed both reviewers: BASELINE)

function kiteLoft(p: Pix, F: number, S: number, t = 0) {
  // a broad, low loft: a perch, wider and lower than the Spillgate (DISTINCTNESS: as tall as a tower, the loft read as one)
  layer(p, (q) => {
    ashlar(q, 2, F + 25, S - 4, 20, 3);
    band(q, 1, F + 23, S - 2, 3);
  });
  layer(p, (q) => {
    arch(q, S / 2, F + 45, 14, 13);
    // its one light, a slot along the loft's face, and the owner's enamel either side of the door
    q.rect(S / 2 - 11, F + 26, 22, 4, SLOT);
    slot(q, S / 2 - 10, F + 27, 20, t === 2 ? 1 : 0);
    for (const x of [4, S - 13]) enamel(q, x, F + 33, 9, 7);
  });
  // the cradle: two bronze arms up from the roof's corners, cupped to take the kite's keel
  const cy = F + 15;
  layer(p, (q) => {
    for (const s of [-1, 1]) {
      q.line(S / 2 + s * 14, F + 23, S / 2 + s * 8, cy, s < 0 ? BRONZE[3] : BRONZE[1]);
      q.line(S / 2 + s * 13, F + 23, S / 2 + s * 7, cy, BRONZE[2]);
    }
    q.rect(S / 2 - 9, cy, 18, 2, BRONZE[2]);
    q.rect(S / 2 - 9, cy, 18, 1, BRONZE[3]);
  });
  const kite = posed('air', 'down');
  if (kite) {
    let low = 0;
    for (let i = 0; i < kite.px.length; i++) if (kite.px[i]) low = Math.floor(i / kite.w);
    // (working, the kite strains up off its cradle on its lift and settles back)
    layer(p, (q) => q.blit(kite, S / 2 - (kite.w >> 1), cy + 3 - low - [0, 1, 2, 1][t]));
  }
  seam(p, 5, F + 42, 8);
  seam(p, S - 13, F + 42, 8);
}

// ---------------------------------------------------------------------------
// Golem Pit// ---------------------------------------------------------------------------
// Golem Pit (workshop): a round pit sunk in the yard inside a ring of coping stones, its wall going
// down into the dark, a golem of squared, bronze-banded blocks standing in it to the chest, one arm
// thrown over the rim.

function golemPit(p: Pix, F: number, S: number, t = 0) {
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
    // (the cistern-core in its port dark: the face's slot is the golem's one light)
    q.ellipse(cx + 0.5, g + 18.5, 2, 2, (_x, _y, nx, ny) => (-nx - ny > 0.3 ? AETH[0] : SLOT));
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
  // a slot of ley light for a face, like every wrought (two lit eyes made it a stone troll)
  // (working, the golem stirs: its light rising and falling as it's woken)
  for (let x = cx - 4; x <= cx + 4; x++) p.set(x, g + 5, AETH[Math.abs(x - cx) < 2 ? [3, 3, 2, 3][t] : [2, 3, 1, 2][t]]);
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
  // the owner's enamel, a square plate set in the near rim's coping
  layer(p, (q) => enamel(q, 7, py + ry - 4, 9, 7));
}

// ---------------------------------------------------------------------------
// Mass Exactor (mine works): a pump over the vein and no crew (ART-BIBLE §4). A dressed pump-house sunk over the
// heap's mouth, a walking beam on a verdigris post nodding over its bore, a stone counterweight, a bronze sluice out
// to the grid. The Mark II (`mark2`, Well.ts markExactor) raises a second storey, a ring and core on the post, and
// two vent stacks: taller and busier.

function massExactor(p: Pix, F: number, S: number, vein: Vein = 'rich', mark2 = false, t = 0) {
  const base = new Pix(S, S + 18);
  goldMine(base, 18, S, true, vein, true);
  p.blit(base, 0, F - 18);
  const live = vein !== 'spent';
  const top = mark2 ? F + 4 : F + 14;
  // the vent stacks (Mark II), behind the house
  if (mark2)
    layer(p, (l) => {
      for (const x of [9, 39]) {
        column(l, x, F + 2, F + 40, 1.6, VERD, 0.05);
        l.rect(x - 2, F, 5, 3, BRONZE[2]);
        l.rect(x - 2, F, 5, 1, BRONZE[3]);
        for (let y = F + 8; y < F + 40; y += 8) l.rect(x - 2, y, 5, 1, BRONZE[1]);
      }
    });
  // the post: two verdigris legs splayed on the house roof, the pivot at their head
  const px = 17,
    py = top - 20;
  layer(p, (l) => {
    for (const [x, s] of [[px - 5, -1], [px + 5, 1]] as const) {
      l.line(x, top + 1, px + s, py + 2, VERD[s < 0 ? 3 : 1]);
      l.line(x + 1, top + 1, px + s + 1, py + 2, VERD[2]);
    }
    l.rect(px - 4, top - 7, 9, 1, BRONZE[2]);
  });
  // the pump-house: a stepped plinth and a dressed house over the mouth, a second storey on a Mark II
  layer(p, (l) => {
    block(l, 9, F + 36, 30, 11, 3, LIME);
    block(l, 12, F + 14, 24, 24, 4, LIME);
    if (mark2) block(l, 14, F + 4, 20, 12, 3, LIME);
    for (let y = F + 19; y < F + 36; y += 4) l.rect(13, y, 22, 1, LIME[1]);
    l.rect(11, F + 36, 26, 1, VERD[2]);
    for (let x = 13; x < 36; x += 4) l.set(x, F + 36, BRONZE[3]);
  });
  // the face: a slot of ley light under a brow, the owner's enamel plate beneath it, seams down the corners
  layer(p, (l) => {
    l.rect(15, F + 22, 18, 1, LIME[4]);
    l.rect(16, F + 23, 16, 3, SLOT);
    for (let x = 16; x < 32; x++) l.set(x, F + 25, live ? AETH[Math.abs(x - 23.5) < 3 ? 3 : Math.abs(x - 23.5) < 6 ? 2 : 1] : AETH[0]);
    enamel(l, 19, F + 27, 10, 6);
    if (mark2) {
      l.rect(17, F + 9, 14, 3, SLOT);
      for (let x = 17; x < 31; x++) l.set(x, F + 11, live ? AETH[Math.abs(x - 23.5) < 3 ? 3 : 2] : AETH[0]);
    }
  });
  // the owner's cloth on the house's corner (its plate alone was a hundredth of a works on its rock)
  pennant(p, 33, F + 14, 10);
  if (live)
    for (const x of [13, 34]) {
      p.set(x, F + 30, AETH[1]);
      p.set(x, F + 31, AETH[2]);
      p.set(x, F + 32, AETH[1]);
    }
  // the bore: a bronze collar on the roof, the polished rod rising out of it to the horsehead
  // (working, the beam nods on its pivot: the horsehead dips and lifts the rod, the counterweight rises against it)
  const bx = 30;
  const nod = [0, -2, 0, 2][t];
  const at = (x: number) => py + Math.round((nod * (x - px)) / (bx - px));
  layer(p, (l) => {
    l.ellipse(bx, top + 1, 3.5, 1.6, (x, y, nx, ny) => BRONZE[ny < -0.2 ? 3 : nx > 0.4 ? 1 : 2]);
    l.rect(bx, py + 6 + nod, 1, top - py - 5 - nod, BRONZE[3]);
    l.rect(bx + 1, py + 6 + nod, 1, top - py - 5 - nod, BRONZE[1]);
  });
  // the walking beam: a counterweight block on its short end, the horsehead curving down over the bore
  layer(p, (l) => {
    for (let x = px - 13; x < px + 15; x++) {
      l.set(x, at(x) - 1, BRONZE[3]);
      l.set(x, at(x), BRONZE[2]);
    }
    block(l, px - 15, at(px - 11) + 1, 8, 8, 2, LIME);
    const hy = at(bx);
    l.poly([[bx - 3, hy - 4], [bx + 1, hy - 4], [bx + 3, hy - 1], [bx + 3, hy + 4], [bx + 1, hy + 6], [bx - 1, hy + 6], [bx - 3, hy + 2]], (x, y) =>
      BRONZE[x < bx - 1 ? 3 : x > bx + 1 ? 1 : 2],
    );
  });
  // the pivot, and on a Mark II a ring with a core of ley light riding over it
  layer(p, (l) => kitJoint(l, px, py, 2, BRONZE));
  if (mark2) {
    layer(p, (l) => leyCore(l, px, py - 7, 3.5, 3.5, live ? 1 : 0.3, LEY));
    layer(p, (l) =>
      l.ellipse(px, py - 6, 6, 2, (x, y, nx, ny) => (nx * nx + ny * ny < 0.45 && ny < 0.3 ? null : BRONZE[ny < -0.2 ? 3 : nx > 0.5 ? 1 : 2])),
    );
  }
  // the sluice: a bronze channel out of the house's flank along the apron to the grid
  duct(p, 37, F + 41, 46, F + 41);
  if (mark2) duct(p, 2, F + 41, 9, F + 41);
  // the ore running out along the sluice, a step a frame
  if (live) for (let x = 39 + (t % 3); x < 46; x += 3) p.set(x, F + 41, ORE[2]);
}

/** The Mass Exactor drawn over a vein running thin or worked out. */
export function sluiceWorksVein(vein: Vein, mark2 = false): Pix {
  const p = new Pix(48, 48 + 30);
  massExactor(p, 30, 48, vein, mark2);
  return p;
}

/** The Mass Exactor Mark II: shown when `links` is set (render/Looks.ts passes a Well mine works' `mark2`). */
export const WELL_EXACTOR2 = hero(3, 30, (p, F, S, t) => massExactor(p, F, S, 'rich', true, t), undefined, { n: 3, always: true });

// ---------------------------------------------------------------------------
// The Coping Wall// ---------------------------------------------------------------------------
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
// Conduit: a grid post, a limestone needle on a stepped plinth tapering to a bronze-capped point with a lit eye of
// ley in it, the owner's enamel round its waist and the ley climbing a seam up its face to the eye.
// (a straight post under a collar and a knob was the Spillgate's silhouette at a quarter its size)

function conduit(p: Pix, F: number, _S: number, t = 0) {
  // contact shadow on the ground
  for (let x = 2; x < 15; x++) p.set(x, F + 14, 0x2a2a20);
  layer(p, (q) => {
    // two steps of plinth
    ashlar(q, 2, F + 10, 12, 4, 2);
    ashlar(q, 3, F + 7, 10, 3, 3);
    // the needle, tapering from the plinth to its cap
    for (let y = F - 7; y < F + 7; y++) {
      const hw = 2 + (y - (F - 7)) / 7;
      for (let x = Math.round(8 - hw); x < Math.round(8 + hw); x++) {
        const u = (x + 0.5 - (8 - hw)) / (hw * 2);
        q.set(x, y, (y - F) % 4 === 3 ? LIME[1] : LIME[u < 0.3 ? 4 : u < 0.75 ? 3 : 1]);
      }
    }
    // the owner's enamel round its waist, five rows deep (a two-row ribbon was a stripe at 1×)
    for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) q.set(5 + i, F + 1 + j, TEAM[j === 0 ? 3 : i === 5 ? 1 : 2]);
    q.rect(5, F, 6, 1, BRONZE[3]);
    // the cap: a bronze pyramidion, its eye open on the ley
    for (let j = 0; j < 5; j++) q.rect(8 - 1 - Math.floor(j / 2), F - 12 + j, 2 + Math.floor(j / 2) * 2, 1, BRONZE[j < 2 ? 3 : 2]);
    q.rect(5, F - 7, 6, 1, BRONZE[1]);
  });
  // the eye, beating with the grid; the ley climbing the seam to it, a step a frame
  p.rect(7, F - 9, 2, 2, AETH[[3, 2, 3, 3][t]]);
  if (t !== 1) p.set(7, F - 9, AETH[3]);
  for (let y = F - 6; y < F; y++) p.set(8, y, AETH[(y - F + 6 + 4 - t) % 4 === 0 ? 3 : 1]);
  seam(p, 7, F + 8, 3);
}

// ---------------------------------------------------------------------------
// Cistern (supply, the ley well): a square tank of dressed stone under a flat verdigris lid and a hatch, a slot of ley
// in its face, a bronze spout out of its flank running into a stone trough. Low: nothing of it stands over its lid.
// (a round well-house under a dome wore the Wellhouse's mark, and a pool of ley at its mouth the Gnash's round light)

function cistern(p: Pix, F: number, S: number, t = 0) {
  const cx = 13;
  for (let x = 1; x < S - 1; x++) p.set(x, F + S - 2, 0x2a2a20);
  layer(p, (q) => {
    ashlar(q, 2, F + 8, 22, 21, 3);
    // pilasters at the tank's corners
    for (const x of [2, 20]) {
      q.rect(x, F + 9, 3, 20, LIME[4]);
      q.rect(x + 2, F + 9, 1, 20, LIME[2]);
    }
    // the lid: a flat slab overhanging the tank, a square hatch on it
    band(q, 0, F + 5, 26, 4);
    ashlar(q, cx - 5, F + 2, 10, 3, 4);
    q.rect(cx - 6, F + 1, 12, 1, VERD[3]);
  });
  layer(p, (q) => {
    // its one light, a slot across the face, and the owner's enamel under it
    q.rect(cx - 7, F + 11, 15, 4, SLOT);
    slot(q, cx - 6, F + 12, 13, t === 2 ? 1 : 0);
    enamel(q, cx - 4, F + 17, 9, 7);
  });
  // the spout out of the tank's flank, reaching over a trough set off to its side
  layer(p, (q) => {
    ashlar(q, 23, F + 24, 9, 5, 2);
    q.rect(23, F + 24, 9, 1, LIME[4]);
    q.rect(24, F + 14, 6, 2, BRONZE[2]);
    q.rect(24, F + 14, 6, 1, BRONZE[3]);
    q.rect(28, F + 16, 2, 1, BRONZE[1]);
  });
  // the stream, a straight fall of the ley's deep step, a bead running down it
  for (let y = F + 17; y < F + 24; y++) p.set(29, y, (y - F + 3 - t * 2) % 6 === 0 ? LIME[4] : AETH[0]);
  seam(p, 5, F + 27, 15);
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
    // a square lantern set back on the gallery, stepped and flat-coped (the dome is the Wellhouse's alone: DISTINCTNESS)
    ashlar(q, cx - 5, F - 24, 10, 7, 3);
    band(q, cx - 6, F - 26, 12, 2);
    ashlar(q, cx - 3, F - 28, 6, 2, 4);
    band(q, cx - 3, F - 29, 6, 1);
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
    // the owner's enamel, a square plate on the gallery's face
    enamel(q, cx - 4, F - 17, 9, 7);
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
  // what the gate holds back: ley light low in the mouth, the tower's one eye (a stream falling from a spout to a
  // basin read as a leaking tower: BASELINE)
  slot(p, cx - 4, F + 1, 8);
  // the sill under the mouth, ley seams down the battered base
  layer(p, (q) => {
    q.rect(cx - 5, F + 4, 10, 2, BRONZE[2]);
    q.rect(cx - 5, F + 4, 10, 1, BRONZE[3]);
  });
  seam(p, cx - 1, F + S - 10, 6, true);
}

// ---------------------------------------------------------------------------
// The Galvanic Colossus's site: the experimental rising from its scaffold (ART-BIBLE §4). A stepped foundation, two
// lattice towers carrying a bronze girder, and the Colossus itself (councilUnits.ts) stood between them, rails of the
// scaffold still across its legs. It rises into the unit when built (Well.ts colossusRise).

function colossusSite(p: Pix, F: number, S: number) {
  const lattice = (q: Pix, x: number, y0: number, y1: number) => {
    q.rect(x, y0, 1, y1 - y0, BRONZE[3]);
    q.rect(x + 4, y0, 1, y1 - y0, BRONZE[1]);
    for (let y = y0; y < y1; y += 6) {
      q.rect(x, y, 5, 1, BRONZE[2]);
      q.line(x, y, x + 4, Math.min(y1 - 1, y + 5), BRONZE[1]);
    }
  };
  // a tower crane over the works: a lattice mast standing high on the left, its jib out over the Colossus's head
  // and a stone counterweight on its short arm; a lower scaffold tower on the right (a gantry the width of the
  // site on two towers was a box the Mass Exactor's size)
  layer(p, (q) => {
    lattice(q, 8, F - 34, F + 36);
    lattice(q, S - 6, F - 8, F + 36);
    q.rect(0, F - 36, S - 2, 1, BRONZE[3]);
    q.rect(0, F - 35, S - 2, 2, BRONZE[1]);
    for (let x = 2; x < S - 2; x += 4) q.set(x, F - 35, BRONZE[0]);
    q.line(10, F - 42, S - 3, F - 36, BRONZE[2]);
    q.line(10, F - 42, 0, F - 36, BRONZE[2]);
    q.rect(9, F - 43, 3, 7, BRONZE[2]);
    q.rect(S - 8, F - 10, 7, 1, BRONZE[3]);
  });
  layer(p, (q) => block(q, 0, F - 33, 7, 6, 2, LIME));
  layer(p, (q) => {
    ashlar(q, 2, F + 36, S - 4, 10, 2);
    ashlar(q, 7, F + 32, S - 14, 6, 3);
    band(q, 6, F + 31, S - 12, 2);
  });
  const col = posed('colossus', 'down');
  if (col) {
    let low = 0;
    for (let i = 0; i < col.px.length; i++) if (col.px[i]) low = Math.floor(i / col.w);
    layer(p, (q) => q.blit(col, (S - col.w) >> 1, F + 33 - low));
  }
  // the scaffold's near rails across its legs, and the trolley's chains down to its shoulders
  layer(p, (q) => {
    for (const y of [F + 14, F + 24]) {
      q.rect(1, y, S - 2, 1, BRONZE[3]);
      q.rect(1, y + 1, S - 2, 1, BRONZE[1]);
    }
  });
  // the trolley out on the jib, its fall down to the Colossus's shoulder
  layer(p, (q) => {
    q.rect(31, F - 34, 6, 3, BRONZE[2]);
    q.rect(31, F - 34, 6, 1, BRONZE[3]);
  });
  for (let y = F - 31; y < F - 14; y++) p.set(34, y, y % 2 ? BRONZE[1] : BRONZE[3]);
  seam(p, 10, F + 40, S - 20);
  teamBand(p, 1, F + 4, 5);
  teamBand(p, S - 6, F + 4, 5);
}

// ---------------------------------------------------------------------------
// Aether pool: what a ley storm leaves by the stones, a shallow bright pool in a rim of wet ground


// ---------------------------------------------------------------------------

export const WELL_HERO: Partial<Record<BuildingKey, Hero>> = {
  hall: hero(4, 30, (p, F, S, t) => seat(p, F, S, 0, t), [{ x: 32, y: 8, kind: 'magic' }], { n: 3 }),
  keep: hero(4, 42, (p, F, S, t) => seat(p, F, S, 1, t), [{ x: 32, y: 6, kind: 'magic' }, { x: 10, y: 26, kind: 'steam' }], { n: 3 }),
  castle: hero(4, 54, (p, F, S, t) => seat(p, F, S, 2, t), [{ x: 32, y: 4, kind: 'magic' }, { x: 10, y: 38, kind: 'steam' }], { n: 3 }),
  barracks: hero(3, 18, wrightingFloor, [{ x: 37, y: 1, kind: 'smoke' }], { n: 3 }),
  mill: hero(3, 2, masonsLodge, undefined, { n: 3 }),
  smith: hero(3, 26, bronzeKiln, [{ x: 20, y: 9, kind: 'smoke' }], { n: 3 }),
  stables: hero(3, 18, striderGantry, undefined, { n: 3 }),
  arcane: hero(3, 24, cloister, [{ x: 24, y: -8, kind: 'magic' }], { n: 3 }),
  aviary: hero(3, 12, kiteLoft, undefined, { n: 3 }),
  workshop: hero(3, 16, golemPit, [{ x: 36, y: 22, kind: 'steam' }], { n: 3 }),
  // (it pumps whenever it stands on a live vein: the motion plays only on the built art, never thin or spent)
  mineworks: hero(3, 30, (p, F, S, t) => massExactor(p, F, S, 'rich', false, t), undefined, { n: 3, always: true }),
  conduit: hero(1, 14, conduit, [{ x: 8, y: 4, kind: 'magic' }], { n: 3, always: true }),
  leywell: hero(2, 4, cistern, [{ x: 13, y: 4, kind: 'magic' }], { n: 3, always: true }),
  wardstone: hero(2, 16, wardGenerator, undefined, { n: 3, always: true }),
  colossus: hero(3, 44, colossusSite),
  tower: hero(2, 30, spillgate, [{ x: 16, y: 32, kind: 'magic' }]),
  // (their tower upgrades are Spillgates too: without these they fell through to the Lionguard's)
  guardtower: hero(2, 30, spillgate, [{ x: 16, y: 32, kind: 'magic' }]),
  cannontower: hero(2, 30, spillgate, [{ x: 16, y: 32, kind: 'magic' }]),
};
