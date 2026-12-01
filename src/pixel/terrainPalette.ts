/**
 * The ground's palette (DESIGN.md §6, ART-DIRECTION.md): dark, muted, naturalistic ramps so the
 * armies read against the land. Plain dark→light arrays of 0xRRGGBB, for the terrain renderer to paint with, plus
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
  meadow: [0x35422b, 0x404e33, 0x4c5b3c, 0x596848],
  /** Moss: damp hollows and forest edges, deeper and cooler. */
  moss: [0x283524, 0x31402b, 0x3c4d34, 0x475a3d],
  /** Dry grass and heath: ochre patches on open ground and south slopes. */
  heath: [0x48432e, 0x585338, 0x696241, 0x79714d],
  /** Leaf litter under woods: brown-olive. */
  litter: [0x322c21, 0x3e3828, 0x4b4331, 0x584f3a],
  /** Trodden earth and roads: umber, not orange. */
  dirt: [0x3a2f24, 0x4a3c2d, 0x5a4938, 0x6a5643],
  /** Mud: wet earth by water and in marsh. */
  mud: [0x29231c, 0x352d25, 0x41382e, 0x4d4436],
  /** Sand and dry beach. */
  sand: [0x6f6651, 0x7f765c, 0x8e8568, 0x9b9275],
  /** Wet sand at the waterline. */
  wetSand: [0x4c4538, 0x575041, 0x625c49, 0x6e6754],
  /** Scree and bare rock: grey-brown grit. */
  scree: [0x3f3d37, 0x4c4a43, 0x5a574f, 0x68645b],
  /** Snow on the heights: blue-grey shadow to warm white. */
  snow: [0x80868b, 0x969b9e, 0xabaeac, 0xbcbcb7],
};

/**
 * The high ground and its crossings, in the step counts the painter on main uses.
 *
 * - `mountain`: 7 steps dark→light, a drop-in for the height-field painter's MT ramp. Cold
 *   blue-grey granite, darker than the old neutral grey so peaks don't glare.
 * - `snow`: summit snow, 3 steps shade→lit (the old pure white is gone: no white in the world).
 * - `cliff`: a south-facing rock face, 4 steps dark→light (deep faces dark, the lip lit), plus
 *   `cliffCrack` for fissures and `cliffLip` for the pale rim stones.
 * - `timber`: bridge decks, palisades and docks, 4 steps dark→light (wet grey-brown, not orange),
 *   plus `timberSeam` for the gaps between planks.
 * - `marsh`: boggy grass (dark→light), `marshPool` for standing water, `reed` for stems and heads.
 */
export const HIGH = {
  mountain: [0x2a2c30, 0x3a3c40, 0x4c4e52, 0x606262, 0x777870, 0x908e84, 0xa8a598],
  snow: [0x7e8890, 0xa2aab0, 0xc4c8c8],
  // a step above the ground's darks: the screen grade crushes anything darker to a black slab
  cliff: [0x3c3934, 0x4e4a43, 0x625d54, 0x787166],
  cliffCrack: 0x2a2724,
  /** Rock facets on a cliff face, shade → sunlit: cold in the dark, warm where the light falls. */
  face: [0x2c2a27, 0x3c3934, 0x4e4a43, 0x625d54, 0x787166, 0x8e8676],
  cliffLip: [0x8a8274, 0xa49c8a],
  timber: [0x2a2018, 0x3e3024, 0x52402e, 0x66523c],
  timberSeam: 0x1a140e,
  // boggy sward a step below the meadow, and pools that hold the grey sky (not black holes)
  marsh: [0x525c3e, 0x606c4a, 0x6e7a54, 0x7e8860],
  marshPool: [0x3e4c4e, 0x506266, 0x6e8284],
  reed: [0x3e4628, 0x6a6438],
};

/** Water by depth, shallow→deep, and the surf. */
export const WATER = {
  /** Depth bands: surf-churned shallows, shallows, open water, deep. */
  // slate river water: saturation kept under the grade's 'vivid' threshold so it stays grim, not navy
  // (a step lighter than it was: open water measured near black beside the meadow and read as a slab)
  depth: [0x6a7c7c, 0x58696e, 0x485a62, 0x3a4b56],
  /** Soft foam (no white outline): lip and broken clumps. */
  foam: [0xa2aba7, 0x8c9996],
  /** Reeds in the shallows: stem, head. */
  reeds: [0x3e482d, 0x615737],
};

/** Tree canopy ramps (dark→light) used by trees.ts; exported so the renderer can tint forests. */
export const CANOPY = {
  // (a fifth, sunlit step: with four, a wood measured a quarter of the meadow's value and read as a hole)
  // (lifted twice: the grade takes a third off every green's value, and woods still measured a
  // third of the meadow and swallowed the units walking past them)
  broadleaf: [0x2a3c22, 0x405632, 0x587040, 0x728a50, 0x90a464],
  conifer: [0x22362a, 0x324a3a, 0x446248, 0x5a7a56, 0x74946a],
  /** A few crowns of another green in every wood: olive broadleaf, an olive-grey pine. */
  olive: [0x34401f, 0x4a582c, 0x627238, 0x7a8a48, 0x96a45c],
  olivePine: [0x2a3226, 0x3c4834, 0x525e42, 0x687650, 0x828e62],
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
