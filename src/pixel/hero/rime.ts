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
import { BLD_INK, CHITIN, GLOW, HOLLOW, ICE, PLATE, RIME, SINEW, TEAM, VEIN, blade, frill, grown, larva, layer, limb, shell, skirt, speckle, tone } from '../rimeKit';

export const INK = BLD_INK;
/** Dull ore in the Frost Pit (never lamplight: lighting.ts skips a mine's gold). */
const ORE = [0x4a3c20, 0x6a5630, 0x86703a];

type Lobe = [number, number, number, number];

/** A building drawn at a work phase `ph` (0 its built frame; 1… its work frames), moving while it works or `always`. */
function hero(size: number, top: number, fn: (p: Pix, F: number, S: number, ph: number) => void, emitters?: Hero['emitters'], work?: { n: number; always?: boolean }): Hero {
  const at = (ph: number) => {
    const S = size * 16;
    const p = new Pix(S, S + top);
    fn(p, top, S, ph);
    return p;
  };
  return { top, emitters, draw: () => at(0), work: work && { ...work, draw: at } };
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
type MassOpts = { plate?: number; bias?: number; frost?: number; armour?: boolean; glaze?: number };
function mass(p: Pix, lobes: Lobe[], seed: number, o: MassOpts = {}) {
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
function massOf(p: Pix, lobes: Lobe[], seed: number, o: MassOpts) {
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
function throat(p: Pix, cx: number, cy: number, hw: number, up: number, down: number, seed: number, fangs = true, b = 0) {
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
        l.set(x, y, k > 0.72 ? tone(SINEW, 0.75 - (k - 0.72) * 2, x, y) : wall ? tone(CHITIN, 0.62 - k * 1.6 - Math.abs(t) * 0.2, x, y) : depth < 0.22 ? HOLLOW : tone(GLOW, Math.min(depth > 0.85 && Math.abs(t) < 0.3 ? 0.9 : 0.78 + b * 0.1, 0.2 + depth * (1.0 + b * 0.25) - Math.abs(t) * 0.3), x, y));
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

/** A breath through a work cycle: the built frame at rest, then half, full, half. */
const BREATH = [0, 0.5, 1, 0.5];

/**
 * Hatchmaw → Lairmaw → Hivemaw: a throat in the ground ringed by lobes, ice horns swept back with torn team membranes
 * between them. The tiers grow it and change its skin: the Lairmaw raises a great carapace hood over the back of the
 * throat and armours every lobe in bone; the Hivemaw splits the hood into a crown of three plated spires and sheathes
 * the lobes in ice, with a second, smaller maw on its flank. The throat stays put, so the larvae (fx/Brood.ts) sit on
 * its front lip at every tier. It breathes all the time: the throat's light swells and the lip lifts.
 */
function maw(p: Pix, F: number, S: number, tier: number, ph: number) {
  const g = F;
  const b = BREATH[ph];
  const skin = tier === 1 ? { armour: true } : tier === 2 ? { glaze: 0.45 } : {};
  crust(p, 32, g + 40, 32, 24, 5 + tier);
  if (tier === 1) {
    // the hood: a dome of carapace banded in bone, raised over the back of the throat, two horns curling forward off it
    horn(p, 12, g + 12, 4, g - 8, 10, g - 26, 3.8);
    horn(p, 52, g + 12, 60, g - 8, 54, g - 26, 3.8);
    web(p, 6, g - 8, 11, g - 24, 4, 33);
    web(p, 53, g - 24, 58, g - 8, 4, 36);
    ink(p, (l) => shell(l, 32, g + 11, 25, 21, { bands: 5, plate: 0.6, bias: -0.08, seed: 12 }));
    // a ridge of short ice spines down the hood's crest
    spines(p, [[24, g + 1, -2, 6], [29, g - 2, -1, 8], [35, g - 2, 1, 8], [40, g + 1, 2, 6]]);
  } else if (tier === 2) {
    // the crown: three plated spires climbing out of the back, sheathed in ice at the tips, membranes slung between
    const spire = (x: number, h: number, lean: number, w: number, seed: number) =>
      ink(p, (l) => {
        for (let y = g + 16; y >= g + 16 - h; y--) {
          const t = (g + 16 - y) / h;
          const cx = x + lean * t * t * h * 0.25,
            hw = w * (1 - t * 0.8);
          for (let xx = Math.floor(cx - hw); xx <= Math.ceil(cx + hw); xx++) {
            const nx = (xx + 0.5 - cx) / Math.max(0.6, hw + 0.5);
            if (Math.abs(nx) > 1) continue;
            const v = 0.22 + 0.78 * Math.max(0, -nx * 0.6 + Math.sqrt(1 - nx * nx) * 0.5) + 0.05;
            // the plates crowd closer toward the tip, as a horn's growth rings do
            const ring = (g + 16 - y + nx * nx * 3) / (7 - t * 3.5),
              fr = ring - Math.floor(ring);
            const band = fr < 0.15 ? 0 : fr < 0.3 ? 1 : fr < 0.45 ? 2 : 9;
            const c = t > 0.7 ? tone(ICE, v, xx, y) : band === 0 ? CHITIN[0] : band < 3 ? tone(PLATE, v + (band === 1 ? 0.15 : 0), xx, y) : tone(CHITIN, v + 0.05, xx, y);
            l.set(xx, y, hash2(xx, y, seed) < 0.06 ? RIME[3] : c);
          }
        }
        l.set(Math.round(x + lean * h * 0.25), g + 16 - h, ICE[3]);
      });
    spire(17, 56, -1, 6, 41);
    spire(47, 58, 1, 6, 42);
    web(p, 12, g - 26, 21, g - 12, 4, 34);
    web(p, 43, g - 12, 52, g - 28, 4, 35);
    spire(32, 74, 0, 7, 43);
    mass(p, [[32, g + 17, 12, 8]], 13, { frost: 0, ...skin });
  }
  // the horns swept back off the ring, two a side, the membranes torn between them (on the tiers, the hood or the
  // crown has taken the back pair's place)
  // (the Hivemaw's spires have taken the swept horns' place too: its crown is all it raises)
  if (tier < 2) {
    horn(p, 11, g + 28, 4, g + 10, 1, g - 8, 4.2);
    horn(p, 53, g + 28, 59, g + 10, 63, g - 6, 4.2);
  }
  if (tier === 0) {
    horn(p, 19, g + 20, 15, g + 6, 15, g - 4, 3);
    horn(p, 45, g + 20, 49, g + 6, 50, g - 3, 3);
    web(p, 3, g - 2, 15, g - 1, 9, 31);
    web(p, 50, g + 1, 61, g - 1, 8, 32);
  } else if (tier === 1) {
    web(p, 2, g - 3, 9, g + 16, 5, 31);
    web(p, 55, g + 16, 62, g - 2, 5, 32);
  }
  // the ring of lobes round the throat: wide and low, the pit taking its whole crown
  mass(p, [[32, g + 33, 30, 18], [10, g + 43, 10, 10], [54, g + 42, 10, 11]], 5, skin);
  // the foot: one long sagging lip split by seams of sinew
  mass(p, [[31, g + 51, 23, 7], [8, g + 53, 6, 4.5], [57, g + 52, 5, 4.5]], 6, { plate: 9, ...skin });
  for (const [x, y0, n] of [[16, g + 48, 6], [27, g + 49, 7], [40, g + 48, 6], [49, g + 46, 5]] as const) for (let k = 0; k < n; k++) p.set(x + (k > 3 ? 1 : 0), y0 + k, k === 0 ? CHITIN[0] : SINEW[1 + (k & 1)]);
  // the throat on the crown: torn wide, the Mouth's light far down in it, swelling as it breathes
  throat(p, 32, g + 28, 21, 7 + b, 9, 6, true, b);
  motes(p, 32, g + 22 - Math.round(b * 2), 14, 7);
  if (tier >= 2) {
    throat(p, 51, g + 43, 5, 2.5 + b * 0.5, 3, 8, true, b);
    spines(p, [[6, g + 38, -3, 6], [10, g + 36, -1, 7], [58, g + 36, 3, 6], [54, g + 35, 1, 5]]);
  } else if (tier === 1) spines(p, [[7, g + 38, -2, 5], [57, g + 37, 2, 5], [3, g + 44, -2, 4], [61, g + 44, 2, 4]]);
}

// ---------------------------------------------------------------------------
// The tech buildings: each its own organ and its own shape (a row of lobed mounds with different horns read as one
// building at 1×, docs/art/production/director/r7/rime)

/** The Mouth's light under the floe: dark ice straight to the pale steps. */
const WELL = [ICE[0], ICE[1], GLOW[3], GLOW[4]];
/** Earth turned up by a burrow: a cold grey-brown (r stays under the bake's red test). */
const EARTH = [0x221c1c, 0x332a28, 0x463c36, 0x5a504a];

/** A bone arch from (x0, y0) up through its crown at height `h` over the midpoint, down to (x1, y1), `w` thick at the feet. */
function arch(l: Pix, x0: number, y0: number, x1: number, y1: number, h: number, w: number) {
  const n = 60;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * t,
      y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * h;
    const r = w * (1 - Math.sin(t * Math.PI) * 0.45);
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        const ex = xx + 0.5 - x,
          ey = yy + 0.5 - y;
        if (ex * ex + ey * ey > r * r) continue;
        const k = -ex * 0.3 - ey;
        // ringed every few pixels like a rib's growth, an ice spur at the crown
        const seam = Math.floor(t * 9) !== Math.floor(((i + 1) / n) * 9);
        l.set(xx, yy, seam ? PLATE[0] : k > r * 0.3 ? PLATE[4] : k > -r * 0.3 ? PLATE[3] : PLATE[1]);
      }
  }
}

/**
 * The Spawning Floe: a wide pool of frozen brine in a low rim, eggs dark under the ice with the Mouth's light welling
 * through them, and two great bone ribs arched across it (the swarm's spawning pool, kept as a ribcage over a well).
 * Wide and low with daylight under its arches. Always alive: the light under the ice swells and fades.
 */
function spawningFloe(p: Pix, F: number, S: number, ph: number) {
  const g = F;
  const b = BREATH[ph];
  crust(p, 24, g + 34, 24, 13, 41);
  // the back of the rim: a thin roll of chitin
  mass(p, [[24, g + 19, 20, 5], [5, g + 25, 5, 5], [43, g + 25, 5, 5]], 44, { frost: 1, plate: 9 });
  // the floe: dark brine ice, the light welling up under it in the middle, eggs frozen in it each with a violet heart
  const eggs = [[13, g + 27], [21, g + 30], [29, g + 26], [35, g + 31], [18, g + 36], [28, g + 36]];
  ink(p, (l) => {
    l.ellipse(24, g + 30, 21, 11, (x, y, nx, ny) => {
      const d = nx * nx + ny * ny;
      for (const [ex, ey] of eggs) {
        const e = (x + 0.5 - ex) ** 2 / 6 + (y + 0.5 - ey) ** 2 / 3;
        if (e < 1) return e < 0.25 + b * 0.2 ? GLOW[3 + (b > 0.7 && e < 0.15 ? 1 : 0)] : e < 0.55 ? GLOW[1] : CHITIN[1];
      }
      if (d > 0.8) return d > 0.9 ? HOLLOW : CHITIN[1];
      if (Math.abs(Math.sin(x * 0.45 + y * 0.9) + Math.cos(x * 0.21 - y * 0.4)) < 0.05 && d < 0.7) return ICE[2];
      if (ny < -0.3 && Math.abs(nx + ny * 0.6 + 0.25) < 0.07) return ICE[3];
      if (ny < -0.5 && d < 0.8) return tone(ICE, 0.55 - d * 0.3, x, y);
      return d < 0.3 + b * 0.12 ? tone(WELL, 0.62 + b * 0.15 - d * 0.9, x, y) : tone(ICE, 0.32 - d * 0.25 - ny * 0.15, x, y);
    });
  });
  // the far rib, then the side's membrane slung under both crowns, then the near rib
  ink(p, (l) => arch(l, 6, g + 26, 42, g + 26, 18, 1.8));
  web(p, 14, g + 10, 34, g + 10, 5, 42);
  ink(p, (l) => arch(l, 3, g + 35, 45, g + 35, 15, 2));
  // ice spurs at the ribs' crowns, and the near rim low over the pool's front
  spines(p, [[24, g + 8, 0, 4], [24, g + 20, -1, 3]]);
  mass(p, [[24, g + 42, 18, 3.5], [6, g + 38, 5, 4], [42, g + 38, 5, 4]], 45, { plate: 9 });
}

/**
 * The Hydrolisk Den: the Hydrolisk's own frost hood grown huge, fanned up out of a low den mound, its rim the side's
 * membrane and its throat ribbed bone; the den's mouth a dark hole lit violet under it, a coiled spine on its flank.
 * A tall rounded fan on a narrow foot. At work the hood flares and the mouth lights.
 */
function hydroliskDen(p: Pix, F: number, S: number, ph: number) {
  const g = F;
  const b = BREATH[ph];
  crust(p, 24, g + 40, 16, 8, 51);
  // the hood: a cobra's, taller than wide, reared over the den; the side's membrane its outer face, a throat of ribbed
  // bone inside, every rib running out past the rim to an ice point
  const hx = 24,
    hy = g + 11,
    rx = 14 + b,
    ry = 22;
  const base: [number, number] = [hx, g + 33];
  const ribs = 7;
  const tipOf = (k: number): [number, number] => {
    const a = Math.PI * (1.02 + (0.96 * k) / (ribs - 1));
    return [hx + Math.cos(a) * (rx + 2.5), hy + Math.sin(a) * (ry + 2.5) + (k === 0 || k === ribs - 1 ? 6 : 0)];
  };
  ink(p, (l) => {
    l.ellipse(hx, hy, rx, ry, (x, y, nx, ny) => {
      if (y > g + 33) return null;
      const d = Math.sqrt(nx * nx + ny * ny);
      const lit = -nx * 0.35 - ny * 0.3;
      // (pale and mid paint, the deep step only at the foot: deep, the cyan seat's hood sat on the crust's grey-blue)
      if (d > 0.7) return d > 0.94 ? CHITIN[0] : hash2(x >> 1, y >> 1, 53) < 0.05 ? null : TEAM[lit > 0.2 ? 4 : lit > -0.25 || ny < 0.6 ? 3 : 2];
      if (d > 0.64) return CHITIN[0];
      // the underside in its own shadow, a breath of the Mouth's light low in it
      return d < 0.3 && ny > 0.3 ? tone(GLOW, 0.3 + (0.3 - d), x, y) : tone(CHITIN, 0.42 + lit * 0.45 - d * 0.2, x, y);
    });
    for (let k = 0; k < ribs; k++) {
      const [tx, ty] = tipOf(k);
      const ix = base[0] + (tx - base[0]) * 0.66,
        iy = base[1] + (ty - base[1]) * 0.66;
      l.line(base[0], base[1] - 4, ix, iy, k < ribs / 2 ? PLATE[3] : PLATE[2]);
      blade(l, base[0] + (tx - base[0]) * 0.9, base[1] + (ty - base[1]) * 0.9, base[0] + (tx - base[0]) * 0.97, base[1] + (ty - base[1]) * 0.97, tx, ty, 1.1);
    }
  });
  // the den: a low mound of plated lobes under the hood, the coil wound on its flank
  mass(p, [[24, g + 36, 12, 8], [15, g + 40, 5, 4], [33, g + 40, 5, 4]], 52);
  ink(p, (l) => {
    l.ellipse(35, g + 33, 6, 4, (x, y, nx, ny) => {
      const d = nx * nx + ny * ny;
      if (d < 0.2) return null;
      const seg = Math.floor((Math.atan2(ny, nx) + Math.PI) * 3) % 2;
      return seg ? tone(PLATE, 0.7 - ny * 0.3, x, y) : tone(CHITIN, 0.6 - ny * 0.3, x, y);
    });
  });
  // the mouth under the hood: dark, lit violet deep in it
  throat(p, 24, g + 37, 6, 2.5, 3, 53, true, b);
}

/**
 * The Devolution Chamber: three ribbed pods standing out of one root, the tallest in the middle and the others leaning
 * off it, banded in bone, a seam of the Mouth's light down each and vents breathing in their flanks. At work the pods
 * swell one after another.
 */
function devolutionChamber(p: Pix, F: number, S: number, ph: number) {
  const g = F;
  crust(p, 24, g + 40, 17, 8, 61);
  const pod = (cx: number, cy: number, rx: number, ry: number, lean: number, swell: number) =>
    ink(p, (l) => {
      l.ellipse(cx, cy, rx + swell, ry + swell, (x, y, nx, ny) => {
        const sx = nx + lean * ny * 0.5;
        const nz = Math.sqrt(Math.max(0, 1 - sx * sx - ny * ny));
        const v = 0.22 + 0.78 * Math.max(0, -sx * 0.55 - ny * 0.62 + nz * 0.56);
        const rib = (y - g + 100 + Math.round(sx * sx * 4)) % 5;
        // a hairline seam (wider, the light was a tenth of the chamber and the violet seat's own paint)
        if (Math.abs(x + 0.5 - cx - lean * ny * rx * 0.5) < 0.6 && ny > -0.85 && ny < 0.75) return GLOW[swell ? 4 : 3];
        if (rib === 0) return CHITIN[0];
        if (rib === 1 && ny < 0.6) return tone(PLATE, v + 0.15, x, y);
        if (rib <= 2 && ny < 0.6) return tone(PLATE, v - 0.05, x, y);
        return tone(CHITIN, v + 0.05, x, y);
      });
    });
  const sw = [0, 1, 2, 3].map((k) => (ph && (ph - 1) % 3 === k ? 1 : 0));
  // the side pods splayed out on stalks of sinew off the root, daylight between them and the tall one
  ink(p, (l) => {
    limb(l, 20, g + 37, 11, g + 25, 5, 3.4, SINEW, 0.05);
    limb(l, 28, g + 37, 37, g + 26, 5, 3.4, SINEW, 0);
  });
  pod(9, g + 16, 6.5, 11, -0.8, sw[0]);
  pod(39, g + 18, 6, 10, 0.8, sw[2]);
  ink(p, (l) => {
    vent(l, 6, g + 14, 4);
    vent(l, 40, g + 17, 4);
  });
  web(p, 3, g + 6, 14, g + 1, 5, 63);
  web(p, 34, g + 3, 45, g + 9, 5, 65);
  pod(24, g + 17, 8, 19, 0, sw[1]);
  ink(p, (l) => {
    vent(l, 19, g + 14, 6);
    vent(l, 28, g + 16, 5);
  });
  // ice points crowning each pod, and the root they share
  spines(p, [[24, g - 2 - sw[1], 0, 7], [7, g + 5 - sw[0], -3, 5], [42, g + 8 - sw[2], 3, 5]]);
  mass(p, [[24, g + 39, 11, 5], [15, g + 40, 4, 3], [33, g + 40, 4, 3]], 64, { plate: 9 });
}

/**
 * The Lurcher Den: a long burrow of turned earth and rime, a dark tunnel at its front, and a burst of long ice spines
 * raked back out of it, a Lurcher's strike frozen in place; the side's frill along the mound between their roots. At
 * work the spines thrust up from under it in turn.
 */
function lurcherDen(p: Pix, F: number, S: number, ph: number) {
  const g = F;
  crust(p, 22, g + 38, 24, 10, 71);
  const up = (k: number) => (ph && (ph + k) % 3 === 0 ? 3 : 0);
  // the spines: long, raked back to the west, far ones first
  const far: [number, number, number, number][] = [[14, g + 24, -12, 24], [22, g + 22, -8, 30], [31, g + 23, -6, 27], [38, g + 26, -3, 20]];
  ink(p, (l) => far.forEach(([x, y, dx, h], k) => blade(l, x, y, x + dx * 0.35, y - h * 0.55 - up(k), x + dx, y - h - up(k), 2.2)));
  // the burrow: a long mound of earth crusted in rime
  ink(p, (l) => {
    l.ellipse(24, g + 34, 22, 10, (x, y, nx, ny) => {
      if (ny > 0.55) return null;
      const v = -nx * 0.45 - ny * 0.7;
      return hash2(x, y, 72) < 0.38 - ny * 0.35 ? tone(RIME, 0.45 + v * 0.5, x, y) : tone(EARTH, 0.45 + v * 0.6, x, y);
    });
    // clods thrown up along it
    for (let i = 0; i < 9; i++) {
      const x = Math.round(5 + hash2(i, 1, 73) * 38),
        y = Math.round(g + 27 + hash2(i, 2, 73) * 8);
      if (l.has(x, y)) l.set(x, y, EARTH[3]);
    }
  });
  ink(p, (l) =>
    frill(l, [
      [9, g + 29],
      [18, g + 26],
      [28, g + 26],
      [38, g + 29],
    ], 3),
  );
  // the side's membrane torn between the two tallest spines
  web(p, 15, g + 4 - up(0), 24, g - 2 - up(1), 5, 74);
  // the tunnel: a dark hole torn in the mound's front, lit far down, earth spilled before it
  ink(p, (l) => {
    l.ellipse(30, g + 35, 7, 4, (x, y, nx, ny) => (ny < -0.5 ? EARTH[1] : nx * nx + ny * ny > 0.6 ? SINEW[1] : HOLLOW));
    l.set(29, g + 37, GLOW[2]);
    l.set(31, g + 37, GLOW[1 + (ph & 1)]);
  });
  // the near spines, out over the front
  const near: [number, number, number, number][] = [[10, g + 33, -9, 18], [18, g + 31, -7, 22], [40, g + 33, 4, 14]];
  ink(p, (l) => near.forEach(([x, y, dx, h], k) => blade(l, x, y, x + dx * 0.35, y - h * 0.55 - up(k + 1), x + dx, y - h - up(k + 1), 2.4)));
}

/**
 * The Defroster Mound: the Defroster's hood grown into a mound, a tall cowl of plated chitin drawn up to a point and
 * bowed forward, its face a hollow where the violet heart beats, a ring of cold light hung over its tip. It never stops:
 * the heart swells and the halo rises and settles.
 */
function defrosterMound(p: Pix, F: number, S: number, ph: number) {
  const g = F;
  const b = BREATH[ph];
  crust(p, 24, g + 40, 17, 8, 81);
  // the cowl: a pointed ogive, the tip bowed forward over the face
  ink(p, (l) => {
    for (let y = g - 2; y <= g + 40; y++) {
      const t = (y - (g - 2)) / 42;
      const hw = 15 * Math.sin(Math.min(1, t * 1.35) * Math.PI * 0.5) ** 0.8;
      const cx = 24 + (1 - t) ** 2 * 3;
      for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
        const nx = (x + 0.5 - cx) / Math.max(0.6, hw + 0.5);
        if (Math.abs(nx) > 1) continue;
        const nz = Math.sqrt(1 - nx * nx);
        const v = 0.22 + 0.78 * Math.max(0, -nx * 0.6 - (0.5 - t) * 0.5 + nz * 0.45);
        // banded in plates that follow the cowl's curve down, a seam of sinew at each overlap
        const band = (y - g + 100 - Math.round(nz * 4)) % 6;
        l.set(x, y, band === 0 ? CHITIN[0] : band === 1 ? tone(PLATE, v + 0.1, x, y) : band === 5 && t > 0.6 ? tone(SINEW, v, x, y) : tone(CHITIN, v + 0.06, x, y));
      }
    }
  });
  // the face: a hollow in the cowl, the heart beating in it
  ink(p, (l) => {
    l.ellipse(25, g + 22, 7, 10, (x, y, nx, ny) => {
      const d = nx * nx + ny * ny;
      if (d > 0.78) return SINEW[1];
      const h = (nx * nx) / 0.3 + ((ny - 0.15) * (ny - 0.15)) / 0.42;
      return h < 0.55 + b * 0.45 ? tone(WELL, 0.95 - h * 0.5, x, y) : HOLLOW;
    });
  });
  // tendrils curling off its shoulders, the side's membrane in each
  horn(p, 10, g + 26, 2, g + 14, 6, g + 2, 2.8);
  horn(p, 38, g + 26, 46, g + 14, 42, g + 2, 2.8);
  web(p, 3, g + 14, 9, g + 3, 4, 84);
  web(p, 39, g + 3, 45, g + 14, 4, 85);
  mass(p, [[24, g + 41, 15, 5], [9, g + 39, 6, 5], [39, g + 39, 6, 5]], 82, { plate: 9 });
  // the halo, hung over the tip
  const hy = g - 7 - Math.round(b);
  ink(p, (l) => {
    for (let a = 0; a < Math.PI * 2; a += 0.05) {
      const x = Math.round(27 + Math.cos(a) * 8),
        y = Math.round(hy + Math.sin(a) * 2.5);
      l.set(x, y, Math.sin(a) < 0 ? GLOW[4] : GLOW[3]);
    }
  });
  motes(p, 25, g + 14, 10, 83 + ph);
}

/** The Mute Spire: a tall hollow horn curling up out of its lobes, roost-holes in its wall and a dark mouth at its tip. */
function muteSpire(p: Pix, F: number, S: number, ph: number) {
  const g = F;
  crust(p, 24, g + 38, 15, 9, 91);
  mass(p, [[24, g + 34, 13, 8], [11, g + 38, 7, 5], [37, g + 37, 7, 5]], 92);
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
          // five bold rings of bone plate up the horn, each lit along its top and shut by a dark seam
          const ring = Math.floor(yy - g + 200 + nx * nx * 2) % 13;
          const plate = ring >= 1 && ring <= 4 && t < 0.8;
          l.set(xx, yy, ring === 0 ? CHITIN[0] : plate ? tone(PLATE, v + (ring === 1 ? 0.2 : 0) - (ring - 1) * 0.06, xx, yy) : tone(CHITIN, v + 0.04, xx, yy));
        }
    }
    // roost holes in its wall, dark with a glint inside: at work a flier stirs in one after another
    ([[21, g + 18], [27, g + 6], [22, g - 6], [27, g - 16]] as const).forEach(([x, y], k) => {
      l.rect(x, y, 3, 3, HOLLOW);
      l.set(x + 1, y + 2, ph && (ph + k) % 3 === 0 ? GLOW[3] : GLOW[1]);
      if (ph && (ph + k) % 3 === 0) l.set(x + 1, y + 1, GLOW[4]);
      l.set(x - 1, y + 1, SINEW[2]);
      l.set(x + 3, y + 1, SINEW[1]);
    });
  });
  ink(p, (l) => {
    l.ellipse(21, g - 32, 3, 2, HOLLOW);
    l.set(21, g - 31, GLOW[2]);
  });
  web(p, 13, g + 10, 17, g + 27, 5, 93);
  web(p, 31, g + 27, 33, g + 8, 5, 94);
  spines(p, [[11, g + 35, -3, 7], [37, g + 34, 3, 7]]);
}

/**
 * The Maw Pit: a gullet open in the ground, ice teeth set round its rim, and two great mandibles of plated chitin
 * rising either side of it and hooking in over the pit like a trap sprung open. At work they close and open, chewing.
 */
function mawPit(p: Pix, F: number, S: number, ph: number) {
  const g = F;
  const shut = [0, 1, 2, 1][ph];
  crust(p, 24, g + 38, 22, 10, 101);
  // the far lip, the gullet and its teeth
  mass(p, [[24, g + 25, 17, 5], [8, g + 29, 5, 5], [40, g + 29, 5, 5]], 103, { frost: 1, plate: 9 });
  throat(p, 24, g + 31, 15, 5, 6, 104, true, shut / 2);
  // the mandibles: thick plated scythes rising out of the ground either side and hooking in, ice at the edge
  const mand = (s: number) =>
    ink(p, (l) => {
      const x0 = 24 + s * 15,
        y0 = g + 34;
      // up and out of the ground, then hooking in over the pit; closing swings the tip in and down
      const cx1 = x0 + s * 7,
        cy1 = g - 4,
        tx = 24 + s * (7 - shut * 2.5),
        ty = g + 2 + shut * 4;
      const pts: [number, number][] = [];
      for (let i = 0; i <= 40; i++) {
        const t = i / 40,
          u = 1 - t;
        pts.push([u * u * x0 + 2 * u * t * cx1 + t * t * tx, u * u * y0 + 2 * u * t * cy1 + t * t * ty]);
      }
      pts.forEach(([x, y], i) => {
        const t = i / 40;
        const w = 4.2 * (1 - t * 0.75);
        for (let yy = Math.floor(y - w); yy <= y + w; yy++)
          for (let xx = Math.floor(x - w); xx <= x + w; xx++) {
            const ex = xx + 0.5 - x,
              ey = yy + 0.5 - y;
            if (ex * ex + ey * ey > w * w) continue;
            // the inner edge ice, the outer face plated bone over chitin
            const inner = ex * -s > w * 0.45;
            const band = Math.floor(t * 8) !== Math.floor((t + 0.03) * 8);
            const v = 0.45 - ex * 0.08 - ey * 0.1;
            l.set(xx, yy, inner ? (t > 0.2 ? tone(ICE, 0.7 - ey * 0.1, xx, yy) : SINEW[2]) : band ? CHITIN[0] : t < 0.55 ? tone(PLATE, v + 0.2, xx, yy) : tone(CHITIN, v + 0.25, xx, yy));
          }
      });
      l.set(Math.round(tx), Math.round(ty), ICE[3]);
    });
  mand(-1);
  mand(1);
  web(p, 2, g + 12, 8, g + 26, 4, 102);
  web(p, 40, g + 26, 46, g + 12, 4, 107);
  // the near lip of the pit and its teeth
  mass(p, [[24, g + 41, 15, 4], [10, g + 39, 6, 5], [38, g + 39, 6, 5]], 105, { plate: 9 });
  ink(p, (l) => {
    for (const x of [14, 19, 24, 29, 34]) blade(l, x, g + 38, x + (x < 24 ? 1 : x > 24 ? -1 : 0), g + 36, x + (x < 24 ? 1 : x > 24 ? -1 : 0), g + 34, 1.3, false);
  });
  motes(p, 24, g + 28, 12, 106 + shut);
}

/** The Shrunken Colony: a plated bulb rooted on four ice claws, a crown of spines with the Mouth's eye in it (it sees what hides). */
function shrunkenColony(p: Pix, F: number, S: number, ph: number) {
  const g = F;
  const b = BREATH[ph];
  crust(p, 16, g + 18, 16, 14, 111);
  claw(p, 11, g + 16, 3, g + 14, 2.2);
  claw(p, 21, g + 16, 29, g + 14, 2.2);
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
  ink(p, (l) => {
    for (const [x, dx, h] of [[9, -3, 9], [12, -1, 12], [16, 0, 14], [20, 1, 12], [23, 3, 9]] as const) blade(l, x, g - 6, x + dx * 0.5, g - 6 - h * 0.6, x + dx, g - 6 - h, 1.6, true);
  });
  // the eye: it widens and looks about
  ink(p, (l) => {
    l.ellipse(16, g + 2, 4, 3 + b * 0.6, (x, y, nx, ny) => (nx * nx + ny * ny > 0.6 ? SINEW[1] : HOLLOW));
    const look = [0, -1, 0, 1][ph];
    l.set(16 + look, g + 2, GLOW[4]);
    l.set(15 + look, g + 2, GLOW[3]);
    l.set(16 + look, g + 3, GLOW[2]);
  });
  web(p, 5, g - 3, 10, g + 6, 3, 112);
  claw(p, 9, g + 14, 1, g + 27, 2.6);
  claw(p, 23, g + 14, 31, g + 27, 2.6);
  claw(p, 14, g + 17, 11, g + 30, 2.4);
  claw(p, 19, g + 17, 22, g + 30, 2.4);
}

/**
 * The Frost Pit: a tick gorged on the vein, a great sac of sinew under a plated back, its head buried in the bored
 * shaft and its claws dug in round it, ore glinting where it has torn the rock. It drinks all the time: the sac swells
 * and eases. `left` 2 full, 1 thin (the sac slack, frost creeping up it), 0 spent (shrunk and grey, frozen to the rock).
 */
function frostPit(p: Pix, F: number, S: number, left = 2, ph = 0) {
  const g = F;
  const b = left === 2 ? BREATH[ph] : 0;
  crust(p, 24, g + 38, 22, 11, 121);
  const dull = left === 0 ? -0.2 : left === 1 ? -0.08 : 0;
  const shrink = left === 0 ? 0.72 : left === 1 ? 0.9 : 1;
  // the bored shaft in front, ore on its torn walls
  ink(p, (l) => {
    l.ellipse(24, g + 38, 13, 6, (x, y, nx, ny) => {
      const d = nx * nx + ny * ny;
      if (left === 0) return d > 0.7 ? VEIN[1] : hash2(x, y, 3) < 0.15 ? RIME[3] : tone(ICE, 0.45 - ny * 0.1, x, y);
      if (d > 0.8) return ny < 0 ? EARTH[1] : EARTH[2];
      if (ny > -0.1 && hash2(x, y, 5) < (left === 2 ? 0.3 : 0.12)) return ORE[hash2(x, y, 6) < 0.4 ? 2 : 1];
      return ny < 0.2 ? HOLLOW : tone(EARTH, 0.3, x, y);
    });
  });
  // the far legs, dug in
  claw(p, 12, g + 24, 1, g + 12, 2.2);
  claw(p, 36, g + 24, 47, g + 12, 2.2);
  // the sac: swollen sinew veined dark, the side's membrane stretched across its crown
  ink(p, (l) => {
    l.ellipse(24, g + 18 - b * 0.5, (15 + b) * shrink, (17 + b) * shrink, (x, y, nx, ny) => {
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const v = 0.22 + 0.78 * Math.max(0, -nx * 0.55 - ny * 0.62 + nz * 0.56) + dull;
      if (Math.abs(Math.sin(nx * 6 + ny * 2.5 + 1)) < 0.12) return SINEW[0];
      if (left === 0) return tone(PLATE, v * 0.6, x, y);
      if (left === 1 && ny > 0.4 && hash2(x, y, 9) < 0.4) return RIME[2];
      return tone(SINEW, v + 0.15, x, y);
    });
  });
  // the plated back: a shield of bone bands over the top of the sac
  ink(p, (l) => shell(l, 24, g + 8 - b * 0.5, 12 * shrink, 9 * shrink, { bands: 4, plate: 0.7, bias: dull - 0.1, seed: 7 }));
  web(p, 10, g + 1, 18, g - 4, left === 0 ? 3 : 4, 124);
  web(p, 30, g - 4, 38, g + 1, left === 0 ? 3 : 4, 126);
  // the head, down in the shaft, and the near claws clenched over the rim
  ink(p, (l) => {
    l.ellipse(24, g + 35, 5, 3, (x, y, nx, ny) => tone(CHITIN, 0.5 - ny * 0.3 + dull, x, y));
    l.set(22, g + 34, left ? GLOW[2] : CHITIN[1]);
    l.set(26, g + 34, left ? GLOW[2] : CHITIN[1]);
  });
  claw(p, 13, g + 30, 3, g + 44, 2.4);
  claw(p, 35, g + 30, 45, g + 44, 2.4);
  if (left === 0) speckle(p, 0, g, p.w, p.h - g, RIME[2], 0.06, 125);
}

/** The Rime Tumour: a pale growth on the crust, small and a little alive: a bulb of raw bone veined with sinew, a violet pore that opens and shuts. */
function tumour(p: Pix, F: number, S: number, ph: number) {
  const g = F;
  const b = BREATH[ph];
  crust(p, 8, g + 9, 8.5, 7, 131);
  ink(p, (l) => {
    l.ellipse(8, g + 6 - b * 0.5, 5.5 + b * 0.5, 6 + b * 0.5, (x, y, nx, ny) => {
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const v = 0.22 + 0.78 * Math.max(0, -nx * 0.55 - ny * 0.62 + nz * 0.56);
      if (Math.abs(Math.sin(x * 1.3 + y * 0.6)) < 0.12 && ny > -0.6) return SINEW[2];
      return tone(PLATE, v - 0.08, x, y);
    });
    l.ellipse(4, g + 10, 2.5, 2, (x, y) => tone(PLATE, 0.45, x, y));
    l.ellipse(12, g + 10, 2.5, 2, (x, y) => tone(PLATE, 0.35, x, y));
  });
  p.set(8, g + 5, b > 0.7 ? GLOW[4] : GLOW[3]);
  p.set(7, g + 5, GLOW[2]);
  p.set(8, g + 6, b ? GLOW[2] : GLOW[1]);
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
  hall: hero(4, 30, (p, F, S, ph) => maw(p, F, S, 0, ph), [{ x: 32, y: 20, kind: 'magic' }], { n: 3, always: true }),
  keep: hero(4, 42, (p, F, S, ph) => maw(p, F, S, 1, ph), [{ x: 32, y: 20, kind: 'magic' }], { n: 3, always: true }),
  castle: hero(4, 58, (p, F, S, ph) => maw(p, F, S, 2, ph), [{ x: 32, y: 20, kind: 'magic' }, { x: 50, y: 37, kind: 'magic' }], { n: 3, always: true }),
  barracks: hero(3, 18, spawningFloe, undefined, { n: 3, always: true }),
  mill: hero(3, 26, hydroliskDen, undefined, { n: 3 }),
  smith: hero(3, 18, devolutionChamber, [{ x: 7, y: 22, kind: 'steam' }, { x: 19, y: 16, kind: 'steam' }], { n: 3 }),
  stables: hero(3, 18, lurcherDen, undefined, { n: 3 }),
  arcane: hero(3, 22, defrosterMound, [{ x: 25, y: 20, kind: 'magic' }], { n: 3, always: true }),
  aviary: hero(3, 40, muteSpire, undefined, { n: 3 }),
  workshop: hero(3, 14, mawPit, [{ x: 24, y: 28, kind: 'magic' }], { n: 3 }),
  tower: hero(2, 22, shrunkenColony, [{ x: 16, y: 0, kind: 'magic' }], { n: 3, always: true }),
  mineworks: hero(3, FROST_TOP, (p, F, S, ph) => frostPit(p, F, S, 2, ph), undefined, { n: 3 }),
  tumour: hero(1, 4, tumour, undefined, { n: 3, always: true }),
};
