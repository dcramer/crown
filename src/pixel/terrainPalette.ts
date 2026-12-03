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
import type { Theme } from '../world/maps';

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
 * - `snow`: summit snow, 4 steps, the blue-grey of its turn from the light up to lit (the old pure white is gone: no white in the world).
 * - `cliff`: a south-facing rock face, 4 steps dark→light (deep faces dark, the lip lit), plus
 *   `cliffCrack` for fissures and `cliffLip` for the pale rim stones.
 * - `timber`: bridge decks, palisades and docks, 4 steps dark→light (wet grey-brown, not orange),
 *   plus `timberSeam` for the gaps between planks.
 * - `marsh`: boggy grass (dark→light), `marshPool` for standing water, `reed` for stems and heads.
 */
export const HIGH = {
  mountain: [0x2a2c30, 0x3a3c40, 0x4c4e52, 0x606262, 0x777870, 0x908e84, 0xa8a598],
  snow: [0x66707e, 0x7e8890, 0xa2aab0, 0xc4c8c8],
  // a step above the ground's darks: the screen grade crushes anything darker to a black slab
  cliff: [0x3c3934, 0x4e4a43, 0x625d54, 0x787166],
  cliffCrack: 0x2a2724,
  /** Rock facets on a cliff face, shade → sunlit: cold in the dark, warm where the light falls. */
  face: [0x2c2a27, 0x3c3934, 0x4e4a43, 0x625d54, 0x787166, 0x8e8676],
  cliffLip: [0x8a8474, 0xa49a86],
  timber: [0x2a2018, 0x3e3024, 0x52402e, 0x66523c],
  timberSeam: 0x1a140e,
  /** A bridge's deck planks, weathered: a step above the timber so the deck stands off the water and its kerbs. */
  plank: [0x56442f, 0x66523a, 0x786248, 0x8c7860],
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
  depth: [0x728686, 0x5c7074, 0x485a64, 0x344656],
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

// ---------------------------------------------------------------------------
// Themes (docs/MAPS.md): a map's land painted in another season or country. A theme is a colour transform the
// terrain painter runs every pixel it writes through (after the grade, before light and shadow), so the painter
// has no theme branches and the forest is drawn exactly as it always was.

/** What a pixel is part of: 0 open ground (and props on it), 1 water, 2 a tree's crown. */
export type ToneKind = 0 | 1 | 2;
export type Tone = (r: number, g: number, b: number, kind: ToneKind) => [number, number, number];

/**
 * A frozen mere: the sheet dark→light, black ice where it froze clear (dark→light), its fissures and the lit lip
 * under each, the sky's sheen in polished streaks, and snow blown across it. The sheen sits above the night grade's
 * highlight cut (Renderer.ts `hiLite`) and the black ice and cracks well under it, so the ice keeps its shine and its
 * cracks by moonlight instead of going one dark disc.
 */
export const ICE = {
  sheet: [0x7e9098, 0x92a4aa, 0xa4b4b8, 0xb4c0c2],
  black: [0x3c4c58, 0x4c5e6a, 0x5e707a],
  crack: 0x2e3c48,
  lip: 0xc2ccce,
  sheen: [0xc6d0d2, 0xd8e0e0],
  snow: 0xbcc0be,
};

const lerp3 = (a: number, b: number, t: number): [number, number, number] => {
  const [ar, ag, ab] = rgb(a),
    [br, bg, bb] = rgb(b);
  return [Math.round(ar + (br - ar) * t), Math.round(ag + (bg - ag) * t), Math.round(ab + (bb - ab) * t)];
};
/** A colour at `v` along stops of [value, colour]. */
const along = (stops: [number, number][], v: number): [number, number, number] => {
  if (v <= stops[0][0]) return rgb(stops[0][1]);
  for (let k = 1; k < stops.length; k++) if (v <= stops[k][0]) return lerp3(stops[k - 1][1], stops[k][1], (v - stops[k - 1][0]) / (stops[k][0] - stops[k - 1][0]));
  return rgb(stops[stops.length - 1][1]);
};
const clamp8 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

/**
 * Snow by the value of the green it replaces: blue-grey in the hollows, never white on top (ART-DIRECTION). Bluer
 * than it reads: the screen grade warms the highlights and the plateau light lifts the reds, which made it cream.
 */
const SNOW: [number, number][] = [
  [30, 0x343c4c],
  [70, 0x5e6a7c],
  [100, 0x7e8c9e],
  [125, 0x95a2b2],
  [150, 0xa6b2c0],
  [190, 0xb4bece],
];

/**
 * Winter: grass under snow, woods dark spruce with snow on the crowns, earth frozen to grey umber, rock a
 * little colder, water slate. Value is kept, so the painter's dither, light and shadow still read.
 */
const winter: Tone = (r, g, b, kind) => {
  const lum = r * 0.3 + g * 0.59 + b * 0.11;
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b);
  const sat = mx ? (mx - mn) / mx : 0;
  // cold slate water, half way to grey (bluer, the mere read as a flat navy disc)
  if (kind === 1) return [clamp8(r * 0.45 + lum * 0.5), clamp8(g * 0.45 + lum * 0.52), clamp8(b * 0.5 + lum * 0.5)];
  const green = g >= r && g >= b && sat > 0.1;
  if (green && kind === 2) {
    // a crown: deep blue-green spruce, snow lying on its lit side
    // (greener, and snow on every crown's lit cap, not only the wood's sunward rim: inside a wood the
    // blue-grey crowns read as heaped boulders)
    const spruce: [number, number, number] = [clamp8(lum * 0.56), clamp8(lum * 0.84), clamp8(lum * 0.74)];
    const t = Math.max(0, Math.min(1, (lum - 72) / 22));
    if (!t) return spruce;
    const s = along(SNOW, lum + 18);
    return [Math.round(spruce[0] + (s[0] - spruce[0]) * t), Math.round(spruce[1] + (s[1] - spruce[1]) * t), Math.round(spruce[2] + (s[2] - spruce[2]) * t)];
  }
  if (green) {
    // sward under snow; a drier (warmer) green leaves a faintly warmer snow
    const s = along(SNOW, lum + 6);
    const warm = (r - b) * 0.08;
    return [clamp8(s[0] + warm), s[1], clamp8(s[2] - warm)];
  }
  if (sat > 0.12) {
    // earth, sand, timber: frozen, greyer and a touch cold
    const k = 0.5;
    return [clamp8(lum + (r - lum) * k - 2), clamp8(lum + (g - lum) * k), clamp8(lum + (b - lum) * k + 5)];
  }
  // stone and ink: a little colder
  return [clamp8(r - 2), g, clamp8(b + 5)];
};

/** Blend two colours. */
const mix = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [
  clamp8(a[0] + (b[0] - a[0]) * t),
  clamp8(a[1] + (b[1] - a[1]) * t),
  clamp8(a[2] + (b[2] - a[2]) * t),
];

/** Stubble by the value of the green it replaces: the fields after the harvest, straw over dun earth. */
const STUBBLE: [number, number][] = [
  [30, 0x2e2a1c],
  [70, 0x5a5232],
  [100, 0x7a6e40],
  [125, 0x92844e],
  [150, 0xa29258],
  [190, 0xb0a066],
];
/** Turned leaves, dark to light: oxblood in the shade, rust, then old gold on the lit side. Muted, never orange. */
const LEAF: [number, number][] = [
  [30, 0x2c1a14],
  [60, 0x4c2a1a],
  [85, 0x6e3c20],
  [105, 0x8a5426],
  [125, 0x9c7032],
  [160, 0xaa8a44],
];

/**
 * Autumn: the Tithefields after the harvest. Grass to stubble and straw, woods turned to rust and oxblood, earth a wetter brown, water a little peatier. Value kept, as winter keeps it.
 */
const autumn: Tone = (r, g, b, kind) => {
  const lum = r * 0.3 + g * 0.59 + b * 0.11;
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b);
  const sat = mx ? (mx - mn) / mx : 0;
  if (kind === 1) return [clamp8(r * 1.02 + 4), clamp8(g * 0.98), clamp8(b * 0.9)];
  const green = g >= r && g >= b && sat > 0.1;
  if (green && kind === 2) return along(LEAF, lum + 4);
  if (green) {
    const s = along(STUBBLE, lum + 2);
    // the greener the source, the more of a late green left in the stubble
    return mix(s, [clamp8(lum * 0.8), clamp8(lum * 0.98), clamp8(lum * 0.62)], Math.max(0, Math.min(0.25, sat - 0.35)));
  }
  if (sat > 0.12) return [clamp8(r * 0.96 + 2), clamp8(g * 0.9), clamp8(b * 0.8)];
  return [clamp8(r + 2), g, clamp8(b - 3)];
};

/** Ash by the value of the green it replaces: grey-brown, cold in the hollows. */
const ASH: [number, number][] = [
  [30, 0x22201e],
  [70, 0x3e3a36],
  [100, 0x56504a],
  [125, 0x6a625a],
  [150, 0x7a7068],
  [190, 0x8a8076],
];
/** The Hearth's melt, dark crust to the glow at its hottest. Saturated: it is fire (ART-DIRECTION). */
const MELT: [number, number][] = [
  [20, 0x1e0c08],
  [50, 0x4a160c],
  [80, 0x7c2410],
  [110, 0xa83c12],
  [140, 0xd0661c],
  [180, 0xe89838],
];

/**
 * Volcanic: the Hearthmouth, where the Deep Hearth leaks up. Grass to ash, woods burnt to black snags with a
 * little grey left on them, earth to red cinder, rock to near-black basalt, and its water the Hearth's own melt.
 */
const volcanic: Tone = (r, g, b, kind) => {
  const lum = r * 0.3 + g * 0.59 + b * 0.11;
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b);
  const sat = mx ? (mx - mn) / mx : 0;
  if (kind === 1) return along(MELT, lum * 1.15);
  const green = g >= r && g >= b && sat > 0.1;
  if (green && kind === 2) return [clamp8(lum * 0.42 + 6), clamp8(lum * 0.4 + 4), clamp8(lum * 0.4 + 2)];
  if (green) return along(ASH, lum);
  // (rust-dark cinder: brighter, every yard and road on the ash went a pastel salmon)
  if (sat > 0.12) return [clamp8(lum * 0.8 + (r - lum) * 0.6 + 4), clamp8(lum * 0.7 + (g - lum) * 0.3), clamp8(lum * 0.62 + (b - lum) * 0.2)];
  // basalt: dark, and the painter's snow on the peaks goes to grey ash
  return [clamp8(lum * 0.5 + 8), clamp8(lum * 0.48 + 7), clamp8(lum * 0.5 + 8)];
};

/** Each theme's transform; the forest (null) is painted as is. Keyed by maps.ts `Theme`. */

/** A colour's value, and whether it is a green (the sward and the crowns are greens; earth, stone and timber aren't). */
const read = (r: number, g: number, b: number) => {
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b);
  return { lum: r * 0.3 + g * 0.59 + b * 0.11, sat: mx ? (mx - mn) / mx : 0, green: g >= r && g >= b && mx > 0 && (mx - mn) / mx > 0.1 };
};
const mixGrey = (r: number, g: number, b: number, keep: number, k: number): [number, number, number] => {
  const l = r * 0.3 + g * 0.59 + b * 0.11;
  return [clamp8((l + (r - l) * keep) * k), clamp8((l + (g - l) * keep) * k), clamp8((l + (b - l) * keep) * k)];
};

/** Sallow moss over peat, by the value of the green it replaces. */
const MOSS: [number, number][] = [
  [30, 0x262c1c],
  [70, 0x3e4428],
  [100, 0x50542e],
  [125, 0x5e6234],
  [150, 0x6c6e3c],
  [190, 0x7c7a48],
];
/**
 * Swamp: the sward gone to sallow moss, woods black willow and alder with olive light in them, earth to peat,
 * water a brown-green murk.
 */
const swamp: Tone = (r, g, b, kind) => {
  const { lum, green } = read(r, g, b);
  if (kind === 1) return [clamp8(r * 0.92 + 10), clamp8(g * 0.98 + 8), clamp8(b * 0.72)];
  if (green && kind === 2) return [clamp8(lum * 0.74 + 4), clamp8(lum * 0.86 + 4), clamp8(lum * 0.56)];
  if (green) return along(MOSS, lum);
  // earth darkens to peat, stone keeps a little damp green
  return lum > 40 ? mixGrey(r, g, b, 0.7, 0.86) : [r, g, b];
};

/** Baked red earth, by the value of the green it replaces. Muted: the grade, not the ground, carries the heat. */
const BAKED: [number, number][] = [
  [30, 0x38261c],
  [70, 0x583e2c],
  [100, 0x6e523a],
  [125, 0x806244],
  [150, 0x90704e],
  [190, 0x9e7e5c],
];
/**
 * Wasteland: the sward baked to cracked red earth, woods dead and scorched to grey-brown snags, roads and earth
 * trodden to a darker dust (so they still read against the baked ground), water dark as tar.
 */
const wasteland: Tone = (r, g, b, kind) => {
  const { lum, green } = read(r, g, b);
  if (kind === 1) return [clamp8(r * 0.78 + 12), clamp8(g * 0.72 + 8), clamp8(b * 0.62 + 4)];
  if (green && kind === 2) return [clamp8(lum * 0.92), clamp8(lum * 0.8), clamp8(lum * 0.66)];
  if (green) return along(BAKED, lum);
  // no snow on these peaks: pale stone goes to ash
  if (lum > 140) return [clamp8(lum * 0.8), clamp8(lum * 0.74), clamp8(lum * 0.68)];
  // (trodden dust a step darker and still warm: greyed, every yard and road read as a poured concrete slab)
  return lum > 40 ? mixGrey(r, g, b, 0.7, 0.8) : [r, g, b];
};

/** Each theme's transform; the forest (null) is painted as is. Keyed by maps.ts `Theme`. */
export const THEMES: Record<Theme, Tone | null> = { forest: null, winter, swamp, wasteland, autumn, volcanic };
