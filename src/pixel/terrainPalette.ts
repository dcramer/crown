/**
 * The ground's palette (DESIGN.md §6): muted, naturalistic ramps so the armies read against the
 * land. Plain dark→light arrays of 0xRRGGBB, for the terrain renderer to paint with, plus
 * `terrainGrade`, which pulls any existing terrain colour (pack tiles, tree stamps) into the same
 * look at the pixel write.
 *
 * Handoff (see docs/ART-AUDIT.md): nothing here is wired in yet. The terrain renderer should
 * either paint from GROUND / WATER directly, or pass every colour it writes through
 * `terrainGrade(c, isWater)`.
 */
import { rgb } from './palette';
import type { Pix } from './Pix';

/** Ground families, each a 4-step ramp dark→light. */
export const GROUND = {
  /** Meadow: the default grass, olive-green. */
  meadow: [0x3e5230, 0x4c6238, 0x5a7242, 0x6a8250],
  /** Moss: damp hollows and forest edges, deeper and cooler. */
  moss: [0x2e4228, 0x3a5030, 0x46603a, 0x547044],
  /** Dry grass and heath: ochre patches on open ground and south slopes. */
  heath: [0x5a5232, 0x6e663c, 0x827846, 0x968a54],
  /** Leaf litter under woods: brown-olive. */
  litter: [0x3e3624, 0x4e442c, 0x5e5236, 0x6e6040],
  /** Trodden earth and roads: umber, not orange. */
  dirt: [0x4a3828, 0x5e4832, 0x72583e, 0x86684a],
  /** Mud: wet earth by water and in marsh. */
  mud: [0x342a20, 0x42362a, 0x524434, 0x60523e],
  /** Sand and dry beach. */
  sand: [0x8a7c5c, 0x9e9068, 0xb0a276, 0xc0b286],
  /** Wet sand at the waterline. */
  wetSand: [0x5e5440, 0x6c624a, 0x7a7054, 0x887e60],
  /** Scree and bare rock: grey-brown grit. */
  scree: [0x4e4a42, 0x5e5a50, 0x6e6a5e, 0x807a6c],
  /** Snow on the heights: blue-grey shadow to warm white. */
  snow: [0x9aa4ac, 0xb6bec2, 0xd0d4d2, 0xe6e6de],
};

/** Water by depth, shallow→deep, and the surf. */
export const WATER = {
  /** Depth bands: surf-churned shallows, shallows, open water, deep. */
  depth: [0x5e8e9a, 0x467a8c, 0x34667c, 0x26526a],
  /** Soft foam (no white outline): lip and broken clumps. */
  foam: [0xc4d2cc, 0xa8bcb8],
  /** Reeds in the shallows: stem, head. */
  reeds: [0x4a5a30, 0x7a6a3a],
};

/** Tree canopy ramps (dark→light) used by trees.ts; exported so the renderer can tint forests. */
export const CANOPY = {
  broadleaf: [0x22301c, 0x34462a, 0x4a5e36, 0x627646],
  conifer: [0x1a2a1e, 0x26382a, 0x344a34, 0x445c40],
  autumn: [0x3a2e1a, 0x5a4422, 0x7a5c2c, 0x98763a],
  dead: [0x2e2820, 0x463c30, 0x5c5040, 0x726452],
  bark: [0x241c14, 0x3a2e22, 0x52422e, 0x66543a],
};

/**
 * Pull a terrain colour into the muted look: greens lean to olive and moss with a third less
 * saturation, earth to umber, water loses glare, white surf softens, and black ink (props' outlines)
 * becomes a deep shadow-green so props sit in the land instead of being cut out of it.
 */
export function terrainGrade(c: number, water: boolean): [number, number, number] {
  const [r, g, b] = rgb(c);
  if (!water && r === g && g === b && r < 44) return [26 + (r >> 3), 34 + (r >> 3), 22 + (r >> 3)];
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b);
  if (mx === mn) return [r, g, b];
  const d = mx - mn;
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h / 6 + 1) % 1;
  let s = d / mx,
    v = mx / 255;
  if (water) {
    s *= 0.82;
    if (s < 0.12 && v > 0.8) v *= 0.9;
  } else if (h > 0.17 && h < 0.45) {
    h -= (h - 0.21) * 0.35;
    s *= 0.68;
    v *= 0.93;
  } else if (h < 0.17 || h > 0.95) {
    s *= 0.72;
    v *= 0.95;
  }
  const i = Math.floor(h * 6),
    f = h * 6 - i,
    p = v * (1 - s),
    q = v * (1 - f * s),
    t = v * (1 - (1 - f) * s);
  const [R, G, B] = [
    [v, t, p],
    [q, v, p],
    [p, v, t],
    [p, q, v],
    [t, p, v],
    [v, p, q],
  ][i % 6];
  return [Math.round(R * 255), Math.round(G * 255), Math.round(B * 255)];
}

/**
 * A terrain prop (bush, boulder, stump, a pack tile) pulled into the terrain palette: every pixel
 * through `terrainGrade`, so its black outline becomes shadow-green and its greens go olive.
 */
export function gradeStamp(p: Pix): Pix {
  const q = p.clone();
  for (let i = 0; i < q.px.length; i++) {
    const v = q.px[i];
    if (!v) continue;
    const [r, g, b] = terrainGrade(v & 0xffffff, false);
    q.px[i] = 0x1000000 | (r << 16) | (g << 8) | b;
  }
  return q;
}
