/**
 * The Rimeswarm's buildings (docs/factions/ART-BIBLE.md §1): grown, not built. Every one is a mass of frost-violet
 * chitin lobes armoured in bands of bone plate, standing on its own ragged skirt of rime, with ice for every horn and
 * fang and the Mouth's violet light deep in its hollows. No straight edge anywhere; the base reads as one organism.
 * Team colour is the membranes torn between horns.
 *
 * Draw functions work in canvas pixels: `F` is the y of the footprint's top row, and the canvas is `size*16` wide and
 * `size*16 + top` tall. Stages: a patch of rime with chitin nubs and an egg mass pushing up (`rimeSite`), then the
 * lower part grown raw, sinew not yet plated, ice forming at the cut (`halfRaised`). They skip weather.ts.
 *
 * Colours come from the kit (rimeKit.ts), which passes the bake's repaints. GLOW[2] and up are what lighting.ts reads
 * as magic, so throats and eyes glow at night.
 */
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2 } from '../Pix';
import { BLD_INK, CHITIN, GLOW, HOLLOW, ICE, PLATE, RIME, SINEW, TEAM, VEIN, blade, grown, larva, layer, skirt, speckle, tone } from '../rimeKit';

export const INK = BLD_INK;
/** Dull ore in the Frost Pit (never lamplight: lighting.ts skips a mine's gold). */
const ORE = [0x4a3c20, 0x6a5630, 0x86703a];

type Lobe = [number, number, number, number];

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

const ink = (p: Pix, f: (l: Pix) => void) => layer(p, f, INK);

/** The rime skirt under a building (no ink: it is ground). */
function crust(p: Pix, cx: number, cy: number, rx: number, ry: number, seed: number) {
  layer(
    p,
    (l) => {
      skirt(l, cx, cy, rx, ry, seed);
      speckle(l, 0, 0, l.w, l.h, RIME[3], 0.04, seed + 4);
    },
    null,
  );
}

/**
 * A grown mass of lobes, inked, frost creeping up its foot. Only the big lobes wear plate: the small ones are bare
 * chitin on their own layers, behind or in front of the plated mass by where they sit (every lobe ringed in plate read
 * as a pile of rocks, and a foot of them as a row of buns).
 */
function mass(p: Pix, lobes: Lobe[], seed: number, o: { plate?: number; bias?: number; frost?: number } = {}) {
  const big = o.plate === undefined ? lobes.filter((b) => b[2] >= 10) : lobes;
  if (big.length && big.length < lobes.length) {
    const small = lobes.filter((b) => !big.includes(b));
    const mid = Math.min(...big.map((b) => b[1]));
    const behind = small.filter((b) => b[1] < mid);
    if (behind.length) massOf(p, behind, seed + 1, { ...o, plate: 9 });
    massOf(p, big, seed, o);
    const front = small.filter((b) => b[1] >= mid);
    if (front.length) massOf(p, front, seed + 2, { ...o, plate: 9 });
  } else massOf(p, lobes, seed, o);
}
function massOf(p: Pix, lobes: Lobe[], seed: number, o: { plate?: number; bias?: number; frost?: number }) {
  ink(p, (l) => {
    grown(l, lobes, seed, o);
    // frost creeping up the walls from the crust: the bottom rows of every column
    const depth = o.frost ?? 4;
    for (let x = 0; x < l.w; x++) {
      let foot = -1;
      for (let y = l.h - 1; y >= 0; y--)
        if (l.has(x, y)) {
          foot = y;
          break;
        }
      if (foot < 0) continue;
      for (let k = 0; k < depth; k++) if (l.has(x, foot - k) && hash2(x, foot - k, seed + 9) < 0.42 - k * 0.09) l.set(x, foot - k, RIME[k < 1 ? 2 : 1]);
    }
  });
}

/** An ice horn rising from (x0, y0), bending through (x1, y1) to its tip, bone at the root. */
function horn(p: Pix, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w: number) {
  ink(p, (l) => blade(l, x0, y0, x1, y1, x2, y2, w, true));
}

/**
 * A team membrane torn between two horn points: a sail bellying `depth` px off the line from A to B (downward, or in
 * toward the building where the line is steep), lit along its taut edge, holed and ragged at its belly.
 */
function web(p: Pix, ax: number, ay: number, bx: number, by: number, depth: number, seed: number) {
  const dx = bx - ax,
    dy = by - ay,
    len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len,
    ny = dx / len;
  if (Math.abs(ny) < 0.35 ? nx * (p.w / 2 - (ax + bx) / 2) < 0 : ny < 0) (nx = -nx), (ny = -ny);
  ink(p, (l) => {
    const n = Math.ceil(len * 2);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const belly = Math.sin(t * Math.PI) * depth * (0.85 + 0.3 * hash2(i >> 2, 0, seed));
      for (let k = 0; k <= belly; k += 0.5) {
        const x = Math.round(ax + dx * t + nx * k),
          y = Math.round(ay + dy * t + ny * k);
        const f = k / Math.max(1, depth);
        // torn: a few holes through the belly, and its edge ragged
        if (f > 0.45 && hash2(x >> 1, y >> 1, seed) < 0.16) continue;
        if (k > belly - 1 && hash2(x, y, seed + 1) < 0.4) continue;
        l.set(x, y, TEAM[f < 0.18 ? 4 : f < 0.55 ? 3 : f < 0.85 ? 2 : 1]);
      }
    }
  });
}

/**
 * A torn throat opening in a mass, centred (cx, cy), `hw` half wide and `up`/`down` deep above and below the centre:
 * the front lip thick with sinew, the back a thin rim, the Mouth's light deep in it, ice fangs leaning in.
 */
function throat(p: Pix, cx: number, cy: number, hw: number, up: number, down: number, seed: number, fangs = true) {
  ink(p, (l) => {
    for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
      const t = (x + 0.5 - cx) / hw;
      if (Math.abs(t) > 1) continue;
      const half = Math.sqrt(1 - t * t);
      const rag = (k: number) => 0.8 + 0.35 * hash2(x >> 1, k, seed);
      const top = Math.round(cy - up * half * rag(0)),
        bot = Math.round(cy + down * half * rag(1));
      for (let y = top; y <= bot; y++) {
        const k = (y - top) / Math.max(1, bot - top);
        const depth = Math.min(k, 1 - k) * 2 * half;
        // seen from above: the far wall going down into the dark, the light pooled low, the near lip of sinew
        const wall = k < 0.34 && up > 3;
        l.set(x, y, k > 0.72 ? tone(SINEW, 0.75 - (k - 0.72) * 2, x, y) : wall ? tone(CHITIN, 0.62 - k * 1.6 - Math.abs(t) * 0.2, x, y) : depth < 0.22 ? HOLLOW : tone(GLOW, Math.min(depth > 0.85 && Math.abs(t) < 0.3 ? 0.9 : 0.78, 0.2 + depth * 1.0 - Math.abs(t) * 0.3), x, y));
      }
    }
    if (!fangs) return;
    // ice fangs, uneven, leaning in from the back rim; shorter ones from the front lip
    for (let i = 0; i < Math.round(hw / 2.2); i++) {
      const x = Math.round(cx - hw * 0.8 + (i * hw * 1.6) / Math.max(1, Math.round(hw / 2.2) - 1));
      const t = (x - cx) / hw;
      const yt = Math.round(cy - up * Math.sqrt(Math.max(0, 1 - t * t)) * 0.9);
      const n = 1 + Math.floor(hash2(i, 3, seed) * 3);
      for (let k = 0; k < n; k++) l.set(x, yt + k, ICE[3 - Math.min(3, k)]);
      if (i % 2 === 0) l.set(x + 1, Math.round(cy + down * Math.sqrt(Math.max(0, 1 - t * t)) * 0.6), ICE[3]);
    }
  });
}

/** The Mouth's light rising out of a throat: a few loose motes over it. */
function motes(p: Pix, cx: number, cy: number, spread: number, seed: number) {
  for (let i = 0; i < 4; i++) {
    const x = Math.round(cx + (hash2(i, 1, seed) - 0.5) * spread),
      y = Math.round(cy - 3 - hash2(i, 2, seed) * spread * 0.6);
    p.set(x, y, GLOW[2 + (i & 1)]);
  }
}

/** A row of short ice spines standing out of a mass along points. */
function spines(p: Pix, pts: [number, number, number, number][]) {
  ink(p, (l) => {
    for (const [x, y, dx, h] of pts) blade(l, x, y, x + dx * 0.4, y - h * 0.6, x + dx, y - h, 1.2);
  });
}

/** A vent in a pod's wall: a dark slot with a lip of sinew and a breath of violet low in it. */
function vent(l: Pix, x: number, y: number, h: number) {
  for (let j = 0; j < h; j++) {
    const w = j === 0 || j === h - 1 ? 1 : 2;
    for (let i = 0; i < w; i++) l.set(x + i, y + j, j > h - 3 ? GLOW[1] : HOLLOW);
    l.set(x - 1, y + j, SINEW[2]);
    l.set(x + w, y + j, SINEW[1]);
  }
}

/** An ice claw dug into the crust: from a root on the body down and out to a point on the ground. */
function claw(p: Pix, x0: number, y0: number, x1: number, y1: number, w: number) {
  ink(p, (l) => blade(l, x0, y0, (x0 + x1) / 2 + (x1 > x0 ? 2 : -2), y0 - 2, x1, y1, w));
}

// ---------------------------------------------------------------------------
// The Maws

/**
 * Hatchmaw → Lairmaw → Hivemaw: a throat in the ground ringed by lobes of plated chitin, ice horns swept back with torn
 * team membranes between them. The tiers grow it rather than replace it: the Lairmaw raises a lobe at the back and a
 * second ring of horns; the Hivemaw a spire of horns on that lobe and a second, smaller maw on its flank. The throat
 * stays put, so the larvae (fx/Brood.ts) sit on its front lip at every tier.
 */
function maw(p: Pix, F: number, S: number, tier: number) {
  const g = F;
  crust(p, 32, g + 40, 32, 24, 5 + tier);
  // the raised lobe at the back (Lairmaw and up), and on the Hivemaw a spire of horns climbing out of it
  if (tier >= 1) {
    horn(p, 21, g + 8, 18, g - 8, 12, g - 20 - tier * 3, 3);
    horn(p, 43, g + 8, 46, g - 8, 52, g - 19 - tier * 3, 3);
    if (tier >= 2) {
      horn(p, 27, g + 2, 25, g - 20, 21, g - 44, 3.4);
      horn(p, 37, g + 2, 39, g - 18, 44, g - 38, 3);
      horn(p, 32, g, 32, g - 24, 33, g - 54, 4);
      web(p, 22, g - 36, 32, g - 46, 5, 34);
      web(p, 33, g - 44, 43, g - 32, 5, 35);
    }
    web(p, 13, g - 16, 21, g - 4, 4, 33);
    mass(p, [[32, g + 10, 16, 12], [20, g + 15, 8, 7], [44, g + 14, 8, 7]], 11 + tier, { frost: 0 });
    if (tier < 2) horn(p, 32, g + 1, 31, g - 10, 27, g - 22, 3);
  }
  // the horns swept back off the ring, two a side, the membranes torn between them
  horn(p, 11, g + 28, 4, g + 10, 1, g - 8, 4.2);
  horn(p, 19, g + 20, 15, g + 6, 15, g - 4, 3);
  horn(p, 53, g + 28, 59, g + 10, 63, g - 6, 4.2);
  horn(p, 45, g + 20, 49, g + 6, 50, g - 3, 3);
  web(p, 3, g - 2, 15, g - 1, 9, 31);
  web(p, 50, g + 1, 61, g - 1, 8, 32);
  // the ring of lobes round the throat: wide and low, the pit taking its whole crown
  mass(p, [[32, g + 33, 30, 18], [10, g + 43, 10, 10], [54, g + 42, 10, 11]], 5);
  // the foot: one long sagging lip of bare chitin split by seams of sinew, 
  mass(p, [[31, g + 51, 23, 7], [8, g + 53, 6, 4.5], [57, g + 52, 5, 4.5]], 6, { plate: 9 });
  for (const [x, y0, n] of [[16, g + 48, 6], [27, g + 49, 7], [40, g + 48, 6], [49, g + 46, 5]] as const) for (let k = 0; k < n; k++) p.set(x + (k > 3 ? 1 : 0), y0 + k, k === 0 ? CHITIN[0] : SINEW[1 + (k & 1)]);
  // the throat on the crown: torn wide, the Mouth's light far down in it
  throat(p, 32, g + 28, 21, 7, 9, 6);
  motes(p, 32, g + 22, 14, 7);
  // a second, smaller maw on the Hivemaw's flank, and frills of spines on the tiers
  if (tier >= 2) {
    throat(p, 51, g + 43, 5, 2.5, 3, 8);
    spines(p, [[6, g + 38, -3, 6], [10, g + 36, -1, 7], [58, g + 36, 3, 6], [54, g + 35, 1, 5]]);
  } else if (tier === 1) spines(p, [[7, g + 38, -2, 5], [57, g + 37, 2, 5]]);
}

// ---------------------------------------------------------------------------
// The tech buildings: each a grown mass with one organ that says what it hatches

/** The Mouth's light under the floe: dark ice straight to the pale steps. */
const WELL = [ICE[0], ICE[1], GLOW[3], GLOW[4]];

/** The Spawning Floe: a sheet of frozen brine in a ring of lobes, eggs dark under the ice and the Mouth's light below. */
function spawningFloe(p: Pix, F: number, S: number) {
  const g = F;
  crust(p, 24, g + 26, 24, 22, 41);
  horn(p, 9, g + 14, 5, g + 2, 2, g - 8, 3);
  horn(p, 39, g + 14, 43, g + 2, 46, g - 9, 3);
  web(p, 3, g - 5, 10, g + 11, 6, 42);
  web(p, 38, g + 11, 45, g - 6, 6, 43);
  // the back of the ring
  mass(p, [[24, g + 13, 17, 7], [8, g + 20, 7, 7], [40, g + 20, 7, 7]], 44, { frost: 2 });
  // the floe: a sheet of dark brine ice, the light welling up under it in the middle, eggs frozen in it as dark ovals
  // each with a violet heart, a few long cracks and a sheen across its far side
  const eggs = [[15, g + 23], [24, g + 27], [32, g + 22], [19, g + 30], [30, g + 30]];
  ink(p, (l) => {
    l.ellipse(24, g + 25, 17, 10, (x, y, nx, ny) => {
      const d = nx * nx + ny * ny;
      for (const [ex, ey] of eggs) {
        const e = (x + 0.5 - ex) ** 2 / 6 + (y + 0.5 - ey) ** 2 / 3;
        if (e < 1) return e < 0.25 ? GLOW[3] : e < 0.5 ? GLOW[1] : CHITIN[1];
      }
      // a dark wet rim where the ice meets the ring (without it the floe read as a pale plate, not a pool)
      if (d > 0.78) return d > 0.9 ? HOLLOW : CHITIN[1];
      if (Math.abs(Math.sin(x * 0.45 + y * 0.9) + Math.cos(x * 0.21 - y * 0.4)) < 0.05 && d < 0.7) return ICE[2];
      // the sky caught on the far side: a sheen and one bright streak
      if (ny < -0.3 && Math.abs(nx + ny * 0.6 + 0.25) < 0.07) return ICE[3];
      if (ny < -0.5 && d < 0.78) return tone(ICE, 0.55 - d * 0.3, x, y);
      // the Mouth's light welling up under the middle, the ice darkening toward the near rim
      // (pale light under dark ice: the glow's deep violets pooled a sixth of the floe and were the violet side's own
      // paint, ΔE 9, tools/audit/teamcheck.mjs)
      return d < 0.4 ? tone(WELL, 0.62 - d * 0.9, x, y) : tone(ICE, 0.32 - d * 0.25 - ny * 0.15, x, y);
    });
  });
  // the near rim of the ring, low, split into lobes
  mass(p, [[9, g + 33, 8, 7], [23, g + 38, 10, 6], [38, g + 33, 8, 7], [16, g + 40, 6, 4], [31, g + 40, 6, 4]], 45);
  spines(p, [[5, g + 28, -2, 5], [43, g + 28, 2, 5], [24, g + 33, 0, 3]]);
}

/** The Hydrolisk Den: a hooded mound, a fan of plates over its dark mouth, a coiled spine of ice on its back. */
function hydroliskDen(p: Pix, F: number, S: number) {
  const g = F;
  crust(p, 24, g + 28, 24, 21, 51);
  mass(p, [[24, g + 24, 19, 14], [9, g + 34, 8, 7], [39, g + 34, 8, 7]], 52);
  // the coil: a thick serpent's spine wound on the crown, banded, spines of ice standing up off it
  ink(p, (l) => {
    l.ellipse(24, g + 12, 14, 7, (x, y, nx, ny) => {
      const d = nx * nx + ny * ny;
      if (d < 0.22) return null;
      const r = (Math.sqrt(d) - 0.47) / 0.53;
      const v = 0.75 - Math.abs(r - 0.4) * 0.9 - ny * 0.25 - nx * 0.15;
      const seg = Math.floor((Math.atan2(ny, nx) + Math.PI) * 4.5) % 2;
      return seg ? tone(PLATE, v, x, y) : tone(CHITIN, v + 0.1, x, y);
    });
  });
  spines(p, [[13, g + 9, -2, 5], [18, g + 6, -1, 6], [24, g + 5, 0, 7], [30, g + 6, 1, 6], [35, g + 9, 2, 5]]);
  // the hood: a shell of frost plates arched over the mouth, ribbed, an ice point at every rib's end
  ink(p, (l) => {
    l.ellipse(24, g + 32, 15, 13, (x, y, nx, ny) => {
      if (ny > 0.15) return null;
      const d = Math.sqrt(nx * nx + ny * ny);
      const a = Math.atan2(ny, nx);
      const rib = Math.abs(Math.sin(a * 4.5));
      const v = 0.8 - d * 0.35 - nx * 0.25 + (ny < -0.6 ? 0.1 : 0);
      if (rib < 0.18) return CHITIN[0];
      return d > 0.8 ? tone(PLATE, v + 0.1, x, y) : tone(CHITIN, v, x, y);
    });
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (1.05 + (i / 8) * 0.9);
      l.set(Math.round(24 + Math.cos(a) * 16), Math.round(g + 32 + Math.sin(a) * 14), ICE[3]);
    }
  });
  // the mouth under the hood, and the membranes slung from the hood's corners
  throat(p, 24, g + 35, 8, 3, 3.5, 53);
  web(p, 8, g + 26, 6, g + 37, 4, 54);
  web(p, 40, g + 26, 42, g + 37, 4, 55);
}

/** The Devolution Chamber: a ribbed pod standing out of its lobes, breathing through vents in its flanks. */
function devolutionChamber(p: Pix, F: number, S: number) {
  const g = F;
  crust(p, 24, g + 30, 24, 19, 61);
  mass(p, [[12, g + 34, 10, 8], [36, g + 34, 10, 8], [24, g + 39, 12, 6]], 62);
  // the pod: an upright egg banded with ribs of bone plate
  ink(p, (l) => {
    l.ellipse(24, g + 18, 13, 20, (x, y, nx, ny) => {
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const v = 0.22 + 0.78 * Math.max(0, -nx * 0.55 - ny * 0.62 + nz * 0.56);
      const rib = (y - g + Math.round(nx * nx * 4)) % 5;
      if (rib === 0) return CHITIN[0];
      if (rib === 1 && ny < 0.6) return tone(PLATE, v + 0.15, x, y);
      if (rib <= 2 && ny < 0.6) return tone(PLATE, v - 0.05, x, y);
      return tone(CHITIN, v + 0.05, x, y);
    });
    // a seam down its front, lit violet from inside
    for (let y = g + 4; y < g + 34; y++) {
      const x = 24 + Math.round(Math.sin(y * 0.4) * 0.6);
      l.set(x, y, y % 5 === 0 ? CHITIN[0] : GLOW[y > g + 10 && y < g + 28 ? 2 : 1]);
    }
    vent(l, 14, g + 14, 6);
    vent(l, 33, g + 15, 6);
    vent(l, 18, g + 27, 4);
    vent(l, 30, g + 27, 4);
  });
  horn(p, 14, g + 4, 10, g - 4, 7, g - 10, 2.4);
  horn(p, 34, g + 4, 38, g - 4, 41, g - 10, 2.4);
  web(p, 8, g - 7, 14, g + 3, 5, 63);
  web(p, 34, g + 3, 40, g - 7, 5, 65);
  // the near lobes over the pod's foot
  mass(p, [[8, g + 40, 7, 5], [40, g + 40, 7, 5]], 64);
}

/** The Lurcher Den: a long low burrow mound bristling with spines, its mouth a dark hole, a team frill on its ridge. */
function lurcherDen(p: Pix, F: number, S: number) {
  const g = F;
  crust(p, 24, g + 27, 24, 21, 71);
  // spines raked back off the ridge, far row
  spines(p, [[10, g + 18, -4, 9], [16, g + 14, -3, 11], [23, g + 12, -1, 12], [30, g + 12, 1, 11], [37, g + 15, 3, 10]]);
  web(p, 13, g + 6, 23, g + 2, 4, 72);
  web(p, 27, g + 2, 35, g + 7, 4, 73);
  mass(p, [[24, g + 26, 21, 13], [8, g + 34, 8, 7], [40, g + 33, 8, 8], [24, g + 37, 9, 5]], 74);
  // the burrow: a dark hole torn in the mound's front, a mound of thrown dirt and rime before it
  ink(p, (l) => {
    l.ellipse(20, g + 32, 7, 5, (x, y, nx, ny) => (ny < -0.5 ? SINEW[2] : nx * nx + ny * ny > 0.6 ? SINEW[1] : HOLLOW));
    l.set(19, g + 34, GLOW[1]);
    l.set(21, g + 34, GLOW[2]);
  });
  ink(p, (l) => {
    l.ellipse(20, g + 41, 9, 2.5, (x, y) => (hash2(x, y, 7) < 0.3 ? RIME[2] : tone(VEIN, 0.6, x, y)));
  });
  // near spines along the flank
  spines(p, [[32, g + 27, 3, 6], [37, g + 25, 4, 6], [42, g + 27, 4, 5], [6, g + 28, -3, 5]]);
}

/** The Defroster Mound: a mound split open on a violet heart, three ice tendrils curling over it like a hood. */
function defrosterMound(p: Pix, F: number, S: number) {
  const g = F;
  crust(p, 24, g + 28, 24, 20, 81);
  horn(p, 10, g + 22, 6, g + 4, 16, g - 8, 3);
  horn(p, 38, g + 22, 42, g + 4, 32, g - 8, 3);
  // the side's membrane slung inside each curling tendril (the mound had none: no side showed on it at all)
  web(p, 6, g + 6, 15, g - 7, 6, 84);
  web(p, 33, g - 7, 42, g + 6, 6, 85);
  mass(p, [[24, g + 27, 19, 14], [9, g + 36, 8, 6], [39, g + 36, 8, 6], [24, g + 39, 9, 5]], 82);
  // the heart: a split down the crown and the light welling in it
  ink(p, (l) => {
    l.ellipse(24, g + 20, 7, 9, (x, y, nx, ny) => {
      const d = nx * nx + ny * ny;
      return d > 0.75 ? SINEW[1] : tone(WELL, 0.95 - d * 0.9 + (ny < 0 ? 0.05 : 0), x, y);
    });
  });
  // the hood of tendrils over it, and a ring of cold light hung above (the Defroster's halo)
  horn(p, 24, g + 14, 23, g + 2, 25, g - 10, 2.6);
  ink(p, (l) => {
    for (let a = 0; a < Math.PI * 2; a += 0.05) {
      const x = Math.round(24 + Math.cos(a) * 9),
        y = Math.round(g - 4 + Math.sin(a) * 2.5);
      if (Math.sin(a) > 0.3 && Math.abs(x - 24) < 2) continue;
      l.set(x, y, Math.sin(a) < 0 ? GLOW[4] : GLOW[3]);
    }
  });
  motes(p, 24, g + 12, 12, 83);
}

/** The Mute Spire: a tall hollow horn curling up out of its lobes, roost-holes in its wall and a dark mouth at its tip. */
function muteSpire(p: Pix, F: number, S: number) {
  const g = F;
  crust(p, 24, g + 30, 23, 18, 91);
  mass(p, [[24, g + 33, 15, 9], [10, g + 38, 8, 6], [38, g + 37, 8, 6]], 92);
  // the spire: a hollow horn tapering up and hooking over at the top
  ink(p, (l) => {
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      const x = 24 + Math.sin(t * 2.2) * 6 * t - t * t * 4,
        y = g + 30 - t * 64;
      const r = 8.5 * (1 - t * 0.72);
      for (let yy = Math.floor(y - 1); yy <= y + 1; yy++)
        for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
          const nx = (xx + 0.5 - x) / r;
          if (Math.abs(nx) > 1) continue;
          const nz = Math.sqrt(1 - nx * nx);
          const v = 0.22 + 0.78 * Math.max(0, -nx * 0.6 + nz * 0.5);
          // five bold rings of bone plate up the horn, each lit along its top and shut by a dark seam (a ring every
          // seventh row went to stripes at 1×)
          const ring = Math.floor(yy - g + 200 + nx * nx * 2) % 13;
          const plate = ring >= 1 && ring <= 4 && t < 0.8;
          l.set(xx, yy, ring === 0 ? CHITIN[0] : plate ? tone(PLATE, v + (ring === 1 ? 0.2 : 0) - (ring - 1) * 0.06, xx, yy) : tone(CHITIN, v + 0.04, xx, yy));
        }
    }
    // roost holes in its wall, dark with a glint inside, and the mouth at the hook
    for (const [x, y] of [[21, g + 18], [27, g + 6], [22, g - 6], [27, g - 16]] as const) {
      l.rect(x, y, 3, 3, HOLLOW);
      l.set(x + 1, y + 2, GLOW[1]);
      l.set(x - 1, y + 1, SINEW[2]);
      l.set(x + 3, y + 1, SINEW[1]);
    }
  });
  ink(p, (l) => {
    l.ellipse(21, g - 32, 3, 2, HOLLOW);
    l.set(21, g - 31, GLOW[2]);
  });
  // (one 3-deep sail was a fleck on the spire at 1×: two, slung off its flanks)
  web(p, 13, g + 10, 17, g + 27, 5, 93);
  web(p, 31, g + 27, 33, g + 8, 5, 94);
  spines(p, [[11, g + 33, -3, 7], [37, g + 32, 3, 7]]);
}

/** The Maw Pit: a jaw open in the ground, ice teeth set round its rim, two mandible horns, the gullet lit far down. */
function mawPit(p: Pix, F: number, S: number) {
  const g = F;
  crust(p, 24, g + 27, 24, 21, 101);
  horn(p, 8, g + 22, 2, g + 6, 9, g - 6, 3.4);
  horn(p, 40, g + 22, 46, g + 6, 39, g - 6, 3.4);
  // (sails high on the mandibles, over the lobes: low between the horn's roots, the lobes covered all but a fleck)
  web(p, 3, g + 8, 8, g - 5, 5, 102);
  web(p, 40, g - 5, 45, g + 8, 5, 107);
  mass(p, [[24, g + 16, 18, 8], [6, g + 26, 6, 9], [42, g + 26, 6, 9]], 103, { frost: 1 });
  throat(p, 24, g + 25, 17, 8, 7, 104);
  // the near jaw: a lower lip of lobes, teeth standing up from it
  mass(p, [[12, g + 36, 10, 6], [36, g + 36, 10, 6], [24, g + 40, 9, 4]], 105);
  ink(p, (l) => {
    for (const x of [10, 15, 20, 28, 33, 38]) blade(l, x, g + 33, x + (x < 24 ? 1 : -1), g + 30, x + (x < 24 ? 2 : -2), g + 27, 1.4, false);
  });
  motes(p, 24, g + 22, 14, 106);
}

/** The Shrunken Colony: a plated bulb rooted on four ice claws, a crown of spines with the Mouth's eye in it (it sees what hides). */
function shrunkenColony(p: Pix, F: number, S: number) {
  const g = F;
  crust(p, 16, g + 18, 16, 14, 111);
  // the far claws
  claw(p, 11, g + 16, 3, g + 14, 2.2);
  claw(p, 21, g + 16, 29, g + 14, 2.2);
  // the bulb, banded in plate, on a short neck of sinew
  ink(p, (l) => {
    l.ellipse(16, g + 22, 6, 5, (x, y) => tone(SINEW, 0.5, x, y));
  });
  ink(p, (l) => {
    l.ellipse(16, g + 4, 10, 15, (x, y, nx, ny) => {
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const v = 0.22 + 0.78 * Math.max(0, -nx * 0.55 - ny * 0.62 + nz * 0.56);
      const band = (y - g + 40 + Math.round(nx * nx * 3)) % 6;
      if (ny < 0.3 && band === 0) return CHITIN[0];
      if (ny < 0.3 && band < 3) return tone(PLATE, v + (band === 1 ? 0.15 : 0), x, y);
      return tone(CHITIN, v + 0.04, x, y);
    });
  });
  // the crown of spines and the eye in it
  ink(p, (l) => {
    for (const [x, dx, h] of [[9, -3, 9], [12, -1, 12], [16, 0, 14], [20, 1, 12], [23, 3, 9]] as const) blade(l, x, g - 6, x + dx * 0.5, g - 6 - h * 0.6, x + dx, g - 6 - h, 1.6, true);
  });
  ink(p, (l) => {
    l.ellipse(16, g + 2, 4, 3, (x, y, nx, ny) => (nx * nx + ny * ny > 0.6 ? SINEW[1] : HOLLOW));
    l.set(16, g + 2, GLOW[4]);
    l.set(15, g + 2, GLOW[3]);
    l.set(16, g + 3, GLOW[2]);
  });
  web(p, 5, g - 3, 10, g + 6, 3, 112);
  // the near claws, dug into the crust
  claw(p, 9, g + 14, 1, g + 27, 2.6);
  claw(p, 23, g + 14, 31, g + 27, 2.6);
  claw(p, 14, g + 17, 11, g + 30, 2.4);
  claw(p, 19, g + 17, 22, g + 30, 2.4);
}

/**
 * The Frost Pit: the vein bored open, a ring of carapace lobes and ice claws clenched round a dark shaft, ore glinting
 * on its walls. `left` 2 full, 1 thin (fewer glints, frost cracking in), 0 spent (the shaft frozen over, the carapace
 * gone grey and slack).
 */
function frostPit(p: Pix, F: number, S: number, left = 2) {
  const g = F;
  crust(p, 24, g + 26, 24, 21, 121);
  const dull = left === 0 ? -0.18 : left === 1 ? -0.06 : 0;
  claw(p, 8, g + 14, 2, g + 4, 2.4);
  claw(p, 40, g + 14, 46, g + 4, 2.4);
  mass(p, [[24, g + 14, 19, 8], [6, g + 24, 6, 10], [42, g + 24, 6, 10]], 122, { bias: dull, frost: left === 0 ? 6 : 3 });
  // the shaft
  ink(p, (l) => {
    l.ellipse(24, g + 24, 15, 9, (x, y, nx, ny) => {
      const d = nx * nx + ny * ny;
      if (left === 0) return d > 0.7 ? VEIN[1] : hash2(x, y, 3) < 0.15 ? RIME[3] : tone(ICE, 0.45 - ny * 0.1 + (Math.abs(Math.sin(x * 0.8 + y)) < 0.1 ? 0.4 : 0), x, y);
      if (d > 0.82) return ny < 0 ? SINEW[2] : SINEW[1];
      const wall = ny < -0.1 && d > 0.3;
      if (wall && hash2(x, y, 5) < (left === 2 ? 0.22 : 0.08)) return ORE[hash2(x, y, 6) < 0.4 ? 2 : 1];
      if (wall) return tone(CHITIN, 0.45 - d * 0.3, x, y);
      return HOLLOW;
    });
    if (left === 1) for (let x = 12; x < 37; x += 3) l.set(x, g + 24 + ((x * 7) % 5) - 2, ICE[2]);
  });
  // the near ring: lobes and the claws clenched over the rim
  mass(p, [[12, g + 35, 10, 6], [36, g + 35, 10, 6], [24, g + 37, 8, 4]], 123, { bias: dull });
  claw(p, 12, g + 30, 18, g + 24, 2);
  claw(p, 36, g + 30, 30, g + 24, 2);
  // the side's sails on both claws, and still on a spent pit, which the side still holds (one 3-deep sail on a live pit
  // and none on a spent one: tools/audit/teamcheck.mjs found no side on it)
  web(p, 3, g + 5, 8, g + 18, left === 0 ? 4 : 5, 124);
  web(p, 40, g + 18, 45, g + 5, left === 0 ? 4 : 5, 126);
  if (left === 0) speckle(p, 0, g, p.w, p.h - g, RIME[2], 0.06, 125);
}

/** The Rime Tumour: a pale growth on the crust, small and a little alive: a bulb of raw bone veined with sinew, a violet pore. */
function tumour(p: Pix, F: number, S: number) {
  const g = F;
  crust(p, 8, g + 9, 8.5, 7, 131);
  ink(p, (l) => {
    l.ellipse(8, g + 6, 5.5, 6, (x, y, nx, ny) => {
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const v = 0.22 + 0.78 * Math.max(0, -nx * 0.55 - ny * 0.62 + nz * 0.56);
      if (Math.abs(Math.sin(x * 1.3 + y * 0.6)) < 0.12 && ny > -0.6) return SINEW[2];
      return tone(PLATE, v - 0.08, x, y);
    });
    l.ellipse(4, g + 10, 2.5, 2, (x, y) => tone(PLATE, 0.45, x, y));
    l.ellipse(12, g + 10, 2.5, 2, (x, y) => tone(PLATE, 0.35, x, y));
  });
  p.set(8, g + 5, GLOW[3]);
  p.set(7, g + 5, GLOW[2]);
  p.set(8, g + 6, GLOW[1]);
  // a nub of ice and a pair of feelers
  p.set(5, g + 1, ICE[3]);
  p.set(5, g + 2, ICE[2]);
  p.set(11, g + 2, ICE[2]);
}

// ---------------------------------------------------------------------------
// The Ice Wall and the building stages

/**
 * 16×(16+wallTop) Ice Wall piece (N=1 E=2 S=4 W=8): a ridge of grown ice, shards standing up from a crest of rime, a dark
 * chitin root along its foot; seen from above where it runs north–south. Where runs turn or end, a clump of crystal.
 * Patterns repeat every 8 pixels, so neighbouring pieces join seamlessly.
 */
export function rimeWall(links: number, wallTop: number): Pix {
  const p = new Pix(16, 16 + wallTop);
  const n = links & 1,
    e = links & 2,
    s = links & 4,
    w = links & 8;
  const SHARD = [2, 0, 4, 1, 3, 0, 2, 1];
  const runH = (x0: number, x1: number) => {
    for (let x = x0; x < x1; x++) {
      const u = x & 7;
      const sh = SHARD[u];
      // shards standing out of the crest, lit on the left
      for (let y = 5 - sh; y < 5; y++) p.set(x, y, u === 2 || u === 4 ? ICE[3] : ICE[2]);
      if (sh) p.set(x, 4 - sh, INK);
      // a bright crest over a face in shadow, darkening to vein and a chitin root (pale rime on a pale face sank
      // into the Winterfold's snow)
      p.set(x, 5, ICE[3]);
      p.set(x, 6, RIME[1]);
      for (let y = 7; y < 15; y++) {
        const k = (y - 7) / 8;
        const vein = (x + y * 2) % 9 === 0;
        p.set(x, y, vein ? VEIN[0] : k < 0.25 ? ICE[2] : k < 0.55 ? ICE[1] : k < 0.8 ? ICE[0] : VEIN[1]);
      }
      p.set(x, 15, CHITIN[1 + (u & 1)]);
      p.set(x, 16, CHITIN[0]);
      p.set(x, 17, INK);
    }
  };
  // a N–S run from above: a crest of rime between two flanks of ice, shards along the crest
  const runV = (y0: number, y1: number) => {
    for (let y = y0; y < y1; y++) {
      p.set(3, y, INK);
      p.set(4, y, CHITIN[1]);
      p.set(5, y, ICE[2]);
      p.set(6, y, ICE[2]);
      p.set(7, y, ICE[3]);
      p.set(8, y, RIME[1]);
      p.set(9, y, ICE[0]);
      p.set(10, y, VEIN[1]);
      p.set(11, y, CHITIN[1]);
      p.set(12, y, INK);
      if ((y & 3) === 1) {
        p.set(7, y - 1, ICE[3]);
        p.set(8, y - 1, INK);
      }
      if ((y + 3) % 9 === 0) p.set(5, y, VEIN[1]);
    }
  };
  const straightH = e && w && !n && !s,
    straightV = n && s && !e && !w;
  if (n) runV(0, straightV ? 16 + wallTop : 8);
  if (w) runH(0, 8);
  if (e) runH(8, 16);
  if (s && !straightV) runV(8, 16 + wallTop);
  if (straightH || straightV) return p;
  if (!links) {
    runH(1, 15);
    for (let y = 2; y < 18; y++) {
      p.set(0, y, INK);
      p.set(15, y, INK);
    }
    return p;
  }
  // the clump where runs turn or end: three crystals standing out of a chitin root
  ink(p, (l) => {
    l.ellipse(8, 14, 6, 3, (x, y) => tone(CHITIN, 0.45, x, y));
    blade(l, 5, 14, 4, 8, 3, 3, 2.2);
    blade(l, 10, 14, 11, 8, 12, 2, 2.2);
    blade(l, 8, 14, 8, 6, 8, 0, 2.6);
  });
  return p;
}

/** A building site: a patch of rime, a ring of chitin nubs pushing up through it, and a pale egg mass at its heart. */
export function rimeSite(size: number, top: number): Pix {
  const S = size * 16;
  const p = new Pix(S, S + top);
  const cy = top + S / 2 + 2;
  const R = S / 2 - 3;
  crust(p, S / 2, cy, R * 0.8, R * 0.7, 151 + size);
  // chitin nubs pushing up through the crust in a ring, each tipped with ice
  const n = 5 + size * 2;
  for (let a = 0; a < n; a++) {
    const ang = (a / n) * Math.PI * 2 + 0.3;
    const x = Math.round(S / 2 + Math.cos(ang) * R * 0.72),
      y = Math.round(cy + Math.sin(ang) * R * 0.6);
    const h = 2 + Math.floor(hash2(a, size, 7) * (size + 1));
    ink(p, (l) => {
      l.ellipse(x, y - 1, 2, 1.6, (xx, yy, nx, ny) => tone(CHITIN, 0.55 - ny * 0.3 - nx * 0.2, xx, yy));
      blade(l, x, y - 2, x, y - 2 - h * 0.6, x + (x < S / 2 ? -1 : 1), y - 2 - h, 1, true);
    });
  }
  // the egg mass: a cluster of pale eggs veined in sinew, one lit violet from inside
  const k = size >= 3 ? 1.5 : size === 2 ? 1 : 0.6;
  ink(p, (l) => {
    const eggs: [number, number, number][] = [[-4, 0, 3.4], [3, -2, 3.8], [0, 3, 3.2], [-7, 4, 2.6], [7, 3, 2.8]];
    eggs.forEach(([dx, dy, r], i) =>
      l.ellipse(S / 2 + dx * k, cy + dy * k - 2, r * k, r * k * 1.2, (x, y, nx, ny) => {
        if (i === 1 && nx * nx + ny * ny < 0.3) return GLOW[3];
        if (i === 1 && nx * nx + ny * ny < 0.55) return GLOW[1];
        if ((y + Math.round(nx * nx * 2)) % 3 === 0) return SINEW[2];
        return tone(PLATE, 0.65 - nx * 0.3 - ny * 0.3, x, y);
      }),
    );
  });
  if (size >= 2) larva(p, Math.round(S / 2 - 8 * k), Math.round(cy + 7 * k));
  return p;
}

/**
 * Half grown: the lower part of the art, raw (sinew where the plates will be, the chitin a step darker), with
 * shards of new ice forming along the cut.
 */
export function halfRaised(full: Pix): Pix {
  const p = full.clone();
  const cut = Math.floor(p.h * 0.55);
  const plate = new Set(PLATE);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const i = y * p.w + x;
      if (!p.px[i]) continue;
      if (y < cut + Math.round(Math.sin(x * 0.5) * 2 + Math.sin(x * 0.21) * 2)) {
        p.px[i] = 0;
        continue;
      }
      const c = p.px[i] & 0xffffff;
      // the team-colour placeholder is swapped at bake time: recolouring it breaks the swap
      if ((c & 0xfffff0) === 0xff00f0) continue;
      if (plate.has(c)) {
        p.px[i] = 0x1000000 | SINEW[Math.min(3, PLATE.indexOf(c))];
        continue;
      }
      const ci = CHITIN.indexOf(c);
      if (ci > 0) p.px[i] = 0x1000000 | CHITIN[ci - 1];
    }
  // the raw edge of the cut: wet sinew, and shards of ice forming along it
  for (let x = 0; x < p.w; x++) {
    let y = 0;
    while (y < p.h && !p.px[y * p.w + x]) y++;
    if (y >= p.h || y < 2) continue;
    p.set(x, y, SINEW[(x & 1) + 2]);
    if (hash2(x, 3, 157) < 0.18) {
      const h = 2 + Math.floor(hash2(x, 4, 157) * 4);
      for (let j = 1; j <= h; j++) p.set(x, y - j, j === h ? ICE[3] : ICE[2]);
      p.set(x + 1, y - h + 1, INK);
    }
  }
  return p;
}

/** The Frost Pit's art as its vein runs thin and then out (mwBuildings `thin` and `spent` stages). */
export function frostPitVein(stage: 'thin' | 'spent'): Pix {
  const p = new Pix(48, 48 + FROST_TOP);
  frostPit(p, FROST_TOP, 48, stage === 'thin' ? 1 : 0);
  return p;
}
const FROST_TOP = 16;

/** How high a Maw's throat lip stands over its footprint's south edge, for the larvae (fx/Brood.ts). */
export const MAW_LIP = { y: 64 - 37 };

export const RIME_HERO: Partial<Record<BuildingKey, Hero>> = {
  hall: hero(4, 30, (p, F, S) => maw(p, F, S, 0), [{ x: 32, y: 20, kind: 'magic' }]),
  keep: hero(4, 42, (p, F, S) => maw(p, F, S, 1), [{ x: 32, y: 20, kind: 'magic' }]),
  castle: hero(4, 58, (p, F, S) => maw(p, F, S, 2), [{ x: 32, y: 20, kind: 'magic' }, { x: 50, y: 37, kind: 'magic' }]),
  barracks: hero(3, 12, spawningFloe),
  mill: hero(3, 18, hydroliskDen),
  smith: hero(3, 12, devolutionChamber, [{ x: 14, y: 16, kind: 'steam' }, { x: 35, y: 17, kind: 'steam' }]),
  stables: hero(3, 14, lurcherDen),
  arcane: hero(3, 14, defrosterMound, [{ x: 24, y: 16, kind: 'magic' }]),
  aviary: hero(3, 40, muteSpire),
  workshop: hero(3, 10, mawPit, [{ x: 24, y: 24, kind: 'magic' }]),
  tower: hero(2, 22, shrunkenColony, [{ x: 16, y: 0, kind: 'magic' }]),
  mineworks: hero(3, FROST_TOP, (p, F, S) => frostPit(p, F, S, 2)),
  tumour: hero(1, 4, tumour),
};

