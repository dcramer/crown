/**
 * The Supreme Council's production kit (docs/factions/ART-BIBLE.md §4): the bible's ramps and the shapes every wrought,
 * works and effect is built from, so the bots, the buildings and the beams share one hand. Engineered, not grown: dressed
 * limestone in chamfered blocks, verdigris bronze banded and riveted, and ley light that only ever comes out of a slot,
 * a seam or a core. Each mass is drawn on its own inked layer (frames/kit.ts `layer`), lit from the upper left.
 *
 * Every colour here passes the bake's two repaints (ART-BIBLE "Pipeline rules"): no red past r > 1.45·g, 1.45·b and 90,
 * and nothing at hue 165–245° with saturation 0.3 or more. The ley light sits at 150–159°, short of the team swap's 165°.
 */
import { Pix, hash2 } from './Pix';
import { TEAM_KEY } from './palette';
import { tone } from './frames/kit';

export { ball, column, skyEdge, slab, speckle, tone } from './frames/kit';

/** Dressed limestone: bodies and buildings. */
export const LIME = [0x2e2b25, 0x46423a, 0x5e5848, 0x787060, 0x928a72, 0xaca28a];
/**
 * Bronze gone green, the units' metal: a blue-green patina at hue 165–168°, every step under 30% saturation so the
 * team swap (mw.ts toTeamHue) leaves it alone, and at least main's value step for step (darker, beside the Gnash's
 * bronze it read as slate, and dark is the Rimeswarm's). The 0x2f9c8f faction colour is the UI's.
 */
export const VERD = [0x273633, 0x39504b, 0x4e6c65, 0x678a82, 0x7fa098];
/** The works' verdigris, as it was: the buildings keep it until their own palette pass. */
export const VERD_WORKS = [0x1e2c28, 0x2e443c, 0x445e54, 0x5e7a6c, 0x7c9888];
/** Bronze where the patina is worn off: edges, rivets, joints, rings, a maul's head. */
export const BRONZE = [0x3a2a18, 0x5e4426, 0x86643a, 0xae8a52, 0xcaa86c];
/** Ley light, deep → bright: slots, cores, ducts, beams, the dome. LEY[2] and up glow after dusk (lighting.ts). */
export const LEY = [0x1c4a3a, 0x2e7a5c, 0x52b088, 0x96e0bc, 0xd4f8e6];
/** The dark a slot glows out of. */
export const SLOT = 0x0e1210;
/** The team placeholder ramp (six steps), swapped exactly at bake time. */
export const TEAM = TEAM_KEY;
/** The units' ink: the bake's outline pass (mwUnits teamOutline) recolours it by what it bounds. */
export const INK = 0x171717;
/**
 * The works' brightest ley: LEY[4] is pale enough that weathering (weather.ts) turns it to bone, so a building's
 * ramp tops out here instead.
 */
export const LEY_HOT = 0xaaf0d0;
/** Ley light as the works draw it (weather-safe). */
export const LEY_WORKS = [LEY[0], LEY[1], LEY[2], LEY[3], LEY_HOT];
/** Ley colours that glow at night on a building (lighting.ts: too pale or too dark for its generic MAGIC band). */
export const LEY_GLOW: ReadonlySet<number> = new Set([LEY[2], LEY[3], LEY[4], LEY_HOT]);
/** The ley's light on the ground at night (lighting.ts NIGHT_LIGHT): sea-green, short of the team blues and greens. */
export const LEY_LIGHT = 0xa8f4ff;

/** Draw on a fresh layer, ring it in ink, and stack it onto `p` (the units' ink, so the bake's outline pass finds it). */
export function layer(p: Pix, f: (l: Pix) => void, ink: number | null = INK) {
  const l = new Pix(p.w, p.h);
  f(l);
  if (ink !== null) l.outline(ink);
  p.blit(l, 0, 0);
}

/**
 * A dressed block, seen from the front and a little above: a lit top face `top` rows deep, a chamfer of light where it
 * turns, the front face darkening toward a grimed foot, a lit left edge and a shaded right one. `under` rows at the foot
 * go a step darker still (the bible's darker underside: without it a wrought's top read as a plain box).
 */
export function block(l: Pix, x: number, y: number, w: number, h: number, top: number, r = LIME, under = 1) {
  const n = r.length;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const X = x + i,
        Y = y + j;
      let v: number;
      if (j < top) v = j === 0 && i > 0 && i < w - 1 ? 0.97 : 0.8;
      else if (j === top) v = 0.92;
      else {
        const t = (j - top) / Math.max(1, h - top - 1);
        v = 0.6 - 0.26 * t;
        if (j >= h - under) v = 0.2;
      }
      if (i === 0 && j >= top) v += 0.12;
      if (i === w - 1) v -= j < top ? 0.15 : 0.22;
      // chamfered top corners
      if (j === 0 && (i === 0 || i === w - 1)) continue;
      l.set(X, Y, r[Math.max(0, Math.min(n - 1, Math.floor(v * n)))]);
    }
}

/** A lit vertical cylinder (a limb, a piston, a pipe) from y0 to y1, `hw` half-wide. */
export function pipe(l: Pix, cx: number, y0: number, y1: number, hw: number, r = VERD) {
  for (let y = Math.round(y0); y <= Math.round(y1); y++)
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw - 0.01); x++) {
      const nx = (x + 0.5 - cx) / Math.max(0.5, hw);
      const v = 0.55 - nx * 0.35 + (nx < -0.5 ? 0.12 : 0);
      l.set(x, y, r[Math.max(0, Math.min(r.length - 1, Math.floor(v * r.length)))]);
    }
}

/** A lit rod from (x0, y0) to (x1, y1), `w` wide, its upper-left side catching the light. */
export function rod(l: Pix, x0: number, y0: number, x1: number, y1: number, w: number, r = VERD, bias = 0) {
  const dx = x1 - x0,
    dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  // the normal toward the light (upper left)
  let nx = -dy / len,
    ny = dx / len;
  if (nx * -0.6 + ny * -0.8 < 0) (nx = -nx), (ny = -ny);
  const steps = Math.ceil(len * 2) + 1;
  const rad = w / 2;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const cx = x0 + dx * t,
      cy = y0 + dy * t;
    for (let yy = Math.floor(cy - rad); yy <= Math.ceil(cy + rad); yy++)
      for (let xx = Math.floor(cx - rad); xx <= Math.ceil(cx + rad); xx++) {
        const ex = xx + 0.5 - cx,
          ey = yy + 0.5 - cy;
        if (ex * ex + ey * ey > rad * rad + 0.2) continue;
        const k = (ex * nx + ey * ny) / Math.max(0.5, rad);
        const v = 0.5 + k * 0.3 + bias;
        l.set(xx, yy, r[Math.max(0, Math.min(r.length - 1, Math.floor(v * r.length)))]);
      }
  }
}

/** A round bronze joint, lit on its upper left, a dark pin at its heart when it is big enough. */
export function joint(l: Pix, x: number, y: number, rad: number, r = BRONZE) {
  l.ellipse(x, y, rad, rad, (X, Y, nx, ny) => {
    const v = 0.62 - (nx + ny) * 0.28;
    return r[Math.max(0, Math.min(r.length - 1, Math.floor(v * r.length)))];
  });
  if (rad >= 2) l.set(Math.floor(x), Math.floor(y), r[0]);
}

/**
 * A face slot, the wrought's night beacon (DISTINCTNESS "At night"): a straight cut `w` long and `h` deep lit through
 * in `LEY[3]`, its middle third a `LEY[4]` core, so after dusk it is the brightest thing on the unit (a line along the
 * cut's foot went under the night grade, and the lit rig round it read as a machine). `dim` (0..1) ebbs it: the core
 * goes out at half, the whole slot at 1 (a wreck's).
 */
export function slot(l: Pix, x: number, y: number, w: number, h = 2, dim = 0) {
  l.rect(x, y, w, h, SLOT);
  if (dim >= 1) return;
  const c0 = Math.floor(w / 3),
    c1 = w - c0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) l.set(x + i, y + j, i >= c0 && i < c1 && dim < 0.5 ? LEY[4] : LEY[3]);
}

/** A second light, dimmer than the slot and straight (a port, a gauge, a hatch's sill): `LEY[1]` in a dark cut, never lit after dusk. */
export function cut(l: Pix, x: number, y: number, w: number, h = 1) {
  l.rect(x, y, w, h, SLOT);
  l.rect(x, y + h - 1, w, 1, LEY[1]);
}

/**
 * A vent grille: dark slats under verdigris louvres, the last slat's dark lit a dim ley (the slot is the one light that
 * glows: DISTINCTNESS "At night"). Horizontal, so a back never reads as a face (two dark cuts with a light in each were eyes).
 */
export function grille(l: Pix, x: number, y: number, w: number, slats = 2) {
  for (let k = 0; k < slats; k++) {
    l.rect(x, y + k * 2, w, 1, VERD[3]);
    l.rect(x, y + k * 2 + 1, w, 1, k === slats - 1 ? LEY[1] : SLOT);
  }
}

/**
 * A squared enamel plate in the side's colour, rimmed in verdigris (the Council's team colour: never a banner; warm
 * bronze in mass is the Gnash's), a worn bronze rivet at its top corners.
 */
export function plate(l: Pix, x: number, y: number, w: number, h: number) {
  l.rect(x, y, w, h, VERD[2]);
  l.rect(x, y, w, 1, VERD[3]);
  if (w > 4) for (const i of [0, w - 1]) l.set(x + i, y, BRONZE[3]);
  // the ramp's middle under the rim's light, shaded down its right edge and its foot (its dark steps met verdigris
  // for a teal side; lit to its top step, the enamel was the lightest thing on a wrought, and a packed army one mass
  // of its colour: round 9)
  for (let j = 1; j < h - 1; j++)
    for (let i = 1; i < w - 1; i++) l.set(x + i, y + j, TEAM[(i === w - 2 && w > 3) || (j === h - 2 && h > 4) ? 2 : 3]);
}

/** A verdigris band across a form, riveted in worn bronze every `every` pixels. */
export function band(l: Pix, x: number, y: number, w: number, every = 3, r = VERD) {
  for (let i = 0; i < w; i++) {
    if (!l.has(x + i, y)) continue;
    l.set(x + i, y, (i + 1) % every === 0 ? BRONZE[3] : r[i === 0 ? 3 : 2]);
  }
}

/** Soot and grime: darken what is drawn in a rect toward its foot, dithered. */
export function grime(l: Pix, x: number, y: number, w: number, h: number, seed = 1, r = LIME) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (!l.has(x + i, y + j)) continue;
      const c = l.col(x + i, y + j);
      const k = r.indexOf(c);
      if (k <= 0) continue;
      if (hash2(x + i, y + j, seed) < 0.25 + (j / h) * 0.4) l.set(x + i, y + j, r[k - 1]);
    }
}

/** Mortar courses across a stone face (rows of dressed blocks, joints staggered), every `course` rows. */
export function courses(l: Pix, x: number, y: number, w: number, h: number, course = 4, len = 6, r = LIME) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (!l.has(x + i, y + j)) continue;
      const c = l.col(x + i, y + j);
      const k = r.indexOf(c);
      if (k < 0) continue;
      const row = Math.floor(j / course);
      const joint = j % course === course - 1 || (i + (row & 1 ? len >> 1 : 0)) % len === 0;
      if (joint) l.set(x + i, y + j, r[Math.max(0, k - 1)]);
      else if (j % course === 0 && k < r.length - 1 && hash2(x + i, row, 3) < 0.35) l.set(x + i, y + j, r[k + 1]);
    }
}

/** A ley seam: a line of light out of the stone, `len` long, bright only at its middle (lit along, the day's grade blew it to white). */
export function seam(l: Pix, x: number, y: number, len: number, vertical = false) {
  for (let i = 0; i < len; i++) {
    const m = Math.abs(i + 0.5 - len / 2) / (len / 2);
    l.set(x + (vertical ? 0 : i), y + (vertical ? i : 0), LEY[m < 0.2 ? 3 : 2]);
  }
}

/** A lit ellipsoid of light (a core): LEY from its rim in to a white-green heart. */
export function core(l: Pix, cx: number, cy: number, rx: number, ry: number, bright = 1, r = LEY) {
  l.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
    const d = Math.sqrt(nx * nx + ny * ny);
    const v = (1 - d) * 1.1 * bright + 0.2 - (nx + ny) * 0.08;
    return tone(r, v, x, y);
  });
}
