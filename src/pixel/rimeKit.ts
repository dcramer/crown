/**
 * The Rimeswarm's production kit (docs/factions/ART-BIBLE.md §1): the bible's ramps and the shapes every swarm sprite is
 * built from, so the beasts, the Maws, the larvae and the effects share one hand. Forms are lit from the upper left
 * into banded ramps with an ordered dither (frames/kit.ts), each mass on its own inked layer.
 *
 * Every colour here passes the bake's two repaints (ART-BIBLE "Pipeline rules"): no red past r > 1.45·g, 1.45·b and 90
 * (side 0 would turn it cyan), and nothing at hue 165–245° with saturation 0.3 or more (sides 2–7 would take it as
 * team paint). The violets sit past 250°; the ice and rime stay under 30% saturation.
 */
import { Pix, hash2 } from './Pix';
import { TEAM_KEY } from './palette';
import { tone } from './frames/kit';

export { ball, column, layer, skyEdge, slab, speckle, tone } from './frames/kit';

/** Frost-violet chitin: bodies, lobes, legs. Always the darkest mass, so it holds an edge on snow. */
export const CHITIN = [0x17141d, 0x211d29, 0x2e283a, 0x3f384f, 0x524a64];
/** Bone-white plate: bands on shoulders and lobes, never more than a third of a form. */
export const PLATE = [0x4a4852, 0x6a6874, 0x8e8c98, 0xb0aebb, 0xcac9d2];
/** Sinew where the plates part, and a maw's lip: the swarm's one warm colour. */
export const SINEW = [0x2a1824, 0x442838, 0x5e3a4c, 0x7a5062];
/** Ice: claws, fangs, spines, sickles. */
export const ICE = [0x4e5a66, 0x7a8a96, 0xa6b6c0, 0xd2dee4];
/** The rime crust (the creep), matched to the overlay's. */
export const RIME = [0x5e6a74, 0x76828c, 0x909ca4, 0xa8b2b8];
/** Frost veins and the crust's rim: a step darker and bluer than any snow, so the creep shows on the Winterfold. */
export const VEIN = [0x2e3440, 0x3e4652, 0x4c5866];
/** The Mouth's light, deep → bright: throats, eye-pins, Consume, the Hand. GLOW[3] and up glow at night (lighting.ts MAGIC). */
export const GLOW = [0x2a1648, 0x4a2a8a, 0x7a4ad0, 0xb080ff, 0xe0c8ff];
/** The Mouth's light on the ground at night (lighting.ts NIGHT_LIGHT): violet, paler than the glow, so it tints the ground rather than stains it. */
export const RIME_LIGHT = 0xc4a4ff;
/** A face that isn't there. */
export const HOLLOW = 0x0e0c14;
/** Their blood: red, a step darker (and under r 90, so side 0's bake leaves it red). */
export const BLOOD = [0x2a0e10, 0x44161a, 0x5a2024];
/** The team placeholder ramp (six steps), swapped at bake time. */
export const TEAM = TEAM_KEY;
/** The units' ink: the bake's outline pass (mwUnits teamOutline) recolours it by what it bounds. */
export const UNIT_INK = 0x171717;
/** The buildings' ink: a cool brown-black a step off pure. */
export const BLD_INK = 0x241f2a;

const LX = -0.55,
  LY = -0.62,
  LZ = 0.56;
const lit = (nx: number, ny: number, nz: number) => 0.22 + 0.78 * Math.max(0, nx * LX + ny * LY + nz * LZ);

/**
 * A plated carapace: a chitin ellipsoid whose upper part is armoured in `bands` bone plates that follow its curve (a
 * woodlouse's back, not cells). Each band is lit along its upper lip and darkens to its overlap; sinew shows in the
 * seams low on the flank. `plate` is the share of the form the bands cover from the top (≤ 0.55 keeps the bible's
 * "a third"); `dir` tilts the bands (−1 swept back to the left, 1 to the right, 0 across).
 */
export function shell(l: Pix, cx: number, cy: number, rx: number, ry: number, o: { bands?: number; plate?: number; dir?: number; bias?: number; seed?: number } = {}) {
  const bands = o.bands ?? 3,
    plate = o.plate ?? 0.45,
    dir = o.dir ?? 0,
    bias = o.bias ?? 0,
    seed = o.seed ?? 1;
  l.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const v = lit(nx, ny, nz) + bias;
    // where along the back this pixel is (0 front … 1 rear), and how high on the form
    const along = (nx * (dir || 1) + 1) / 2;
    const up = (1 - ny) / 2;
    if (up > 1 - plate) {
      const b = along * bands + ny * 0.6 * (dir ? 0 : 1);
      const f = b - Math.floor(b);
      if (f > 0.84) return CHITIN[0];
      return tone(PLATE, v + (f < 0.22 ? 0.2 : 0) - f * 0.22, x, y);
    }
    if (up < 0.22 && hash2(x, y >> 1, seed) < 0.25) return tone(SINEW, v * 0.9, x, y);
    return tone(CHITIN, v + 0.04, x, y);
  });
}

/** A lit chitin limb from (x0, y0) to (x1, y1), tapering from `w0` to `w1` wide. */
export function limb(l: Pix, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, ramp = CHITIN, bias = 0) {
  const dx = x1 - x0,
    dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const n = Math.ceil(len * 2) + 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x0 + dx * t,
      y = y0 + dy * t;
    const r = (w0 + (w1 - w0) * t) / 2;
    for (let yy = Math.floor(y - r); yy <= Math.ceil(y + r); yy++)
      for (let xx = Math.floor(x - r); xx <= Math.ceil(x + r); xx++) {
        const ex = xx + 0.5 - x,
          ey = yy + 0.5 - y;
        if (ex * ex + ey * ey > r * r + 0.25) continue;
        const nx = ex / Math.max(0.6, r),
          ny = ey / Math.max(0.6, r);
        l.set(xx, yy, tone(ramp, lit(nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))) + bias, xx, yy));
      }
  }
}

/**
 * A curved blade of ice (a sickle, a horn, a tusk, a spine): a quadratic from (x0, y0) bending through (x1, y1) to its
 * tip at (x2, y2), `w` thick at the root. Hard-edged: a lit left face, a dark right face, a glint at the tip; the root
 * in bone when `bone` is set.
 */
export function blade(l: Pix, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w: number, bone = false) {
  for (let i = 0; i <= 40; i++) {
    const t = i / 40,
      u = 1 - t;
    const x = u * u * x0 + 2 * u * t * x1 + t * t * x2;
    const y = u * u * y0 + 2 * u * t * y1 + t * t * y2;
    const r = Math.max(0.5, w * (1 - t * 0.85));
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        const ex = xx + 0.5 - x,
          ey = yy + 0.5 - y;
        if (ex * ex + ey * ey > r * r) continue;
        const root = bone && t < 0.3;
        const k = ex + ey * 0.4;
        l.set(xx, yy, k < -r * 0.25 ? (root ? PLATE[3] : ICE[2]) : k < r * 0.35 ? (root ? PLATE[2] : ICE[1]) : root ? PLATE[1] : ICE[0]);
      }
  }
  l.set(Math.round(x2), Math.round(y2), ICE[3]);
}

/** The team frill along a ridge: a ragged strip of team membrane through `pts`, lit on its upper edge. */
export function frill(l: Pix, pts: [number, number][], h = 2) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i],
      [bx, by] = pts[i + 1];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay)));
    for (let s = 0; s <= n; s++) {
      const x = Math.round(ax + ((bx - ax) * s) / n),
        y = Math.round(ay + ((by - ay) * s) / n);
      // a scallop: every third pixel a point a step higher
      const tall = h + ((x + i) % 3 === 0 ? 1 : 0);
      for (let k = 0; k < tall; k++) l.set(x, y - k, TEAM[k === tall - 1 ? 4 : k === 0 ? 2 : 3]);
    }
  }
}

/** A pin of the Mouth's light: a bright core with a dim halo pixel under it. */
export function eye(l: Pix, x: number, y: number, big = false) {
  l.set(x, y, GLOW[4]);
  if (big) {
    l.set(x + 1, y, GLOW[3]);
    l.set(x, y + 1, GLOW[2]);
  }
}

/**
 * A grown mass for a building: lobes (cx, cy, rx, ry) unioned with a ragged edge and lit as one. Each lobe's shoulder
 * is armoured in bands of bone plate that follow its curve, chitin bulges bare at the crown, and sinew shows at the
 * foot. The foot is broken by each lobe's own sag and a few roots, so a row of lobes isn't a row of buns.
 */
/** A ramp's step for light `v`, undithered. */
const flat = (r: number[], v: number) => r[Math.max(0, Math.min(r.length - 1, Math.floor(v * r.length)))];

export function grown(l: Pix, lobes: [number, number, number, number][], seed: number, o: { plate?: number; bias?: number; armour?: boolean; glaze?: number } = {}) {
  const plateRing = o.plate ?? 1;
  for (let y = 0; y < l.h; y++)
    for (let x = 0; x < l.w; x++) {
      let best = 2,
        nx = 0,
        ny = 0,
        ang = 0,
        li = 0;
      lobes.forEach(([cx, cy, rx, ry], i) => {
        const ax = (x + 0.5 - cx) / rx,
          ay = (y + 0.5 - cy) / ry;
        const a = Math.atan2(ay, ax);
        // ragged, and the lower half sags and splits a little more than the top
        const sag = ay > 0 ? 0.08 * (hash2(Math.round(a * 5), i, seed + 3) - 0.5) : 0;
        const rag = 1 + 0.06 * (hash2(Math.round(a * 8), i, seed) - 0.5) + 0.03 * Math.sin(a * 7 + cx) + sag;
        const d = Math.sqrt(ax * ax + ay * ay) / rag;
        if (d < best) [best, nx, ny, ang, li] = [d, ax / rag, ay / rag, a, i];
      });
      if (best > 1) continue;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const v = lit(nx, ny, nz) + (o.bias ?? 0);
      const band = best * 2.6;
      const ring = Math.floor(band),
        f = band - ring;
      const sector = ((ang + ring * 0.7 + li) * (2.2 + ring)) / Math.PI;
      const sf = sector - Math.floor(sector);
      // `armour`: plated from the crown down to the foot (a Lairmaw's lobes), not one ring of bands
      const plated = (o.armour ? ny < 0.55 : ring === plateRing && ny < 0.3) && Math.floor(sector) % 3 !== 2;
      // `glaze`: the bare chitin sheathed in ice that far up from the foot (a Hivemaw frozen over)
      // (both in flat bands that follow the form: dithered, the ice's wide steps and the sunk plate went to a checker)
      if (!plated && o.glaze && ny < 0.7 - o.glaze && hash2(x >> 1, y >> 1, seed + 5) < 0.9) l.set(x, y, hash2(x, y, seed + 6) < 0.03 ? RIME[2] : flat(ICE, v * 0.72));
      else if (!plated) l.set(x, y, ny > 0.55 && hash2(x >> 1, y, seed + li) < 0.3 ? tone(SINEW, v * 0.85, x, y) : tone(CHITIN, v + 0.05, x, y));
      else if (f > 0.86 || sf < 0.08) l.set(x, y, CHITIN[0]);
      else if (o.armour) l.set(x, y, flat(PLATE, v + (f < 0.25 ? 0.22 : 0) - f * 0.18 - 0.14));
      else l.set(x, y, tone(PLATE, v + (f < 0.25 ? 0.22 : 0) - f * 0.18, x, y));
    }
}

/**
 * The rime skirt a building stands on: a ragged crust wider than its footprint, with dark frost veins running out
 * through it and a darker, broken rim (production fix 1: on Winterfold snow a plain pale crust vanished).
 */
export function skirt(l: Pix, cx: number, cy: number, rx: number, ry: number, seed: number) {
  l.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
    const d = nx * nx + ny * ny;
    const a = Math.atan2(ny, nx);
    const rag = 0.74 + 0.18 * hash2(Math.round(a * 9), 0, seed);
    if (d > rag && hash2(x, y, seed) < (d - rag) * 5) return null;
    // the rim: dark vein where the crust thins out over the ground, a band behind and a broken thread in front (a band
    // in front read as a drop shadow under every building)
    if (d > rag - (ny > 0.2 ? 0.05 : 0.12)) return hash2(x, y, seed + 1) < 0.55 ? VEIN[1 + (hash2(x, y, seed + 2) < 0.4 ? 1 : 0)] : ny > 0.2 ? RIME[1] : VEIN[0];
    // veins: thin dark lines radiating out from the building, wobbling
    const vein = Math.abs(Math.sin(a * 7 + Math.sin(d * 9 + seed) * 0.6));
    if (vein < 0.08 && d > 0.25) return VEIN[1];
    return tone(RIME, 0.72 - ny * 0.18 - d * 0.32, x, y);
  });
}

/** A larva on the crust: a pale grub, three segments, a dark sinew end. */
export function larva(l: Pix, x: number, y: number, flip = false) {
  const s = flip ? -1 : 1;
  for (let i = 0; i < 4; i++) l.set(x + i * s, y, i === 3 ? SINEW[2] : i & 1 ? PLATE[2] : PLATE[3]);
  for (let i = 0; i < 3; i++) l.set(x + i * s, y - 1, PLATE[i === 1 ? 4 : 3]);
}

/** A torn membrane slung between two horns: a team-coloured sail sagging between (ax, ay) and (bx, by), its foot ragged. */
export function membrane(l: Pix, ax: number, ay: number, bx: number, by: number, depth: number, seed: number) {
  const x0 = Math.min(ax, bx),
    x1 = Math.max(ax, bx);
  for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
    const t = (x - ax) / (bx - ax || 1);
    if (t < 0 || t > 1) continue;
    const top = ay + (by - ay) * t;
    const sag = Math.sin(t * Math.PI) * depth;
    const tear = hash2(x, 0, seed) < 0.3 ? Math.floor(hash2(x, 1, seed) * 3) : 0;
    for (let y = Math.round(top); y <= Math.round(top + sag - tear); y++) {
      const k = (y - top) / Math.max(1, sag);
      l.set(x, y, TEAM[k < 0.2 ? 4 : k < 0.6 ? 3 : 2]);
    }
  }
}
