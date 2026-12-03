/**
 * Hand-picked colour ramps (dark → light). Shadows lean cool/purple, highlights
 * lean warm, the way a pixel artist hue-shifts rather than just darkening.
 */
import { settings } from '../core/settings';

const hex = (s: string) => parseInt(s.slice(1), 16);
const ramp = (...c: string[]) => c.map(hex);

export const P = {
  ink: hex('#140d0a'),
  grass: ramp('#16301a', '#1f4319', '#2c5a1c', '#3d7322', '#548b2a', '#6fa335', '#8fbb48'),
  grassDry: ramp('#2a3416', '#3d4a1c', '#556223', '#6f7a2c', '#8b9139', '#a8a84c'),
  dirt: ramp('#2c1c12', '#432a18', '#5b3b20', '#74502b', '#8f6738', '#a98048', '#c29a5e'),
  sand: ramp('#5a4527', '#7a6134', '#9a7d45', '#b89a5a', '#d2b673', '#e6cf92'),
  water: ramp('#071430', '#0b1f45', '#11305d', '#194173', '#225489', '#346c9f', '#5591bd', '#8cc0dc'),
  rock: ramp('#1c1716', '#2f2724', '#463b34', '#5e5045', '#786756', '#93806a', '#ad9c83'),
  stone: ramp('#232227', '#38363b', '#504d50', '#6a6664', '#86807a', '#a39b90', '#c2b9aa'),
  stoneWarm: ramp('#2a221e', '#41352d', '#5b4b3e', '#776250', '#937b63', '#ae977b', '#c8b394'),
  wood: ramp('#1f120b', '#341e10', '#4c2d17', '#653e1f', '#7f522a', '#9a6936', '#b78347'),
  woodGrey: ramp('#252019', '#3a3226', '#524634', '#6a5b44', '#837157', '#9c8a6c'),
  thatch: ramp('#3a2810', '#563c16', '#75541f', '#94702b', '#b28d3a', '#cdaa52', '#e3c672'),
  shingle: ramp('#2a1512', '#42201a', '#5c2e22', '#77402b', '#925536', '#ab6c44', '#c48955'),
  slate: ramp('#1b1d26', '#2a2e3b', '#3c4251', '#515a69', '#6a7482', '#87909a'),
  plaster: ramp('#4a4034', '#6b5e4c', '#8c7d66', '#ab9c82', '#c7b99d', '#ded2b6', '#efe6cf'),
  hide: ramp('#2b1a10', '#432817', '#5e3a21', '#7a4f2d', '#97673b', '#b2804c', '#c99c66'),
  bone: ramp('#3d3424', '#5e5238', '#837452', '#a6966e', '#c6b78c', '#e0d4ab', '#f2ead0'),
  leather: ramp('#24150c', '#3b2213', '#55331c', '#6f4526', '#8a5a32', '#a5713f'),
  cloth: ramp('#3a3026', '#57493a', '#766550', '#958268', '#b4a082', '#d1bf9f'),
  steel: ramp('#16191e', '#272d35', '#3d4650', '#56626d', '#74818b', '#97a3ab', '#bfc8cc', '#e9eef0'),
  iron: ramp('#141414', '#242424', '#373636', '#4d4b49', '#666260', '#827d78'),
  gold: ramp('#3b2306', '#5f3b0b', '#875912', '#b07d1c', '#d6a42e', '#efc950', '#fbe68c', '#fff6c8'),
  skin: ramp('#3a1f16', '#5a3122', '#7f4832', '#a46447', '#c5835f', '#e0a37c', '#f2c39c'),
  skinGreen: ramp('#14200f', '#203317', '#2f4820', '#41602b', '#557937', '#6c9245', '#89ab58'),
  fur: ramp('#1e140e', '#33241a', '#4b3626', '#634934', '#7c5e44', '#977757'),
  furWhite: ramp('#4f4e57', '#6f6d73', '#908d8f', '#b0acaa', '#cdc8c2', '#e6e2da', '#f8f5ee'),
  leaf: ramp('#0c1d10', '#122a14', '#1b3a18', '#264d1d', '#335f22', '#44742a', '#5a8a33', '#77a13f'),
  pine: ramp('#08170f', '#0e2316', '#15311c', '#1d4023', '#27512b', '#336333', '#43773c'),
  fire: ramp('#5e1206', '#9a2208', '#d24410', '#f07a1c', '#fbb02e', '#ffe070', '#fffbd0'),
  magicBlue: ramp('#101a4a', '#1d3290', '#2f5ad0', '#5a8cf0', '#9cc4ff', '#e0f0ff'),
  magicGreen: ramp('#0e2410', '#1b4a1c', '#2f7a28', '#57b03a', '#98e05a', '#e0ffb0'),
  red: ramp('#2c0707', '#4c0d0b', '#701512', '#962019', '#bb3324', '#d9533a'),
  purple: ramp('#1c1028', '#2e1a42', '#45285e', '#5f3a7c', '#7c529b', '#9c70b8'),
  oil: ramp('#050405', '#0e0b0c', '#1a1517', '#2a2326', '#3d3438'),
};

/** A six-step ramp from deep shadow to highlight around a hue (0..360) and saturation, for the extra sides. */
function hueRamp(h: number, sat: number): Ramp {
  const L = [0.12, 0.2, 0.3, 0.42, 0.55, 0.7];
  return L.map((l) => {
    const a = sat * Math.min(l, 1 - l);
    const f = (n: number) => {
      const k = (n + h / 30) % 12;
      return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    };
    return (f(0) << 16) | (f(8) << 8) | f(4);
  });
}

/**
 * The colour-blind sides (Settings): blue and red stay (they part on the blue–yellow axis every
 * kind of colour blindness keeps), and the green, purple and pink sides become yellow, teal, bone,
 * a darker orange and magenta, set apart by lightness as much as hue. Read once per page load,
 * because every sprite, bust and icon cache bakes these colours in.
 */
const CB = settings.colourBlind;

/**
 * Team colour ramps, by side (0–7), then neutral at index 8 (NEUTRAL in core/defs). Placeholder hues in
 * art are swapped for these at bake time, and sides 2–7 take side 0's paint onto their own ramp by its
 * brightness (mw.ts toTeamHue). Blue and red are the art pack's own; the rest are drawn here, each at the
 * lightness its hue reads best at: yellow light, violet dark. Every one sits apart from the
 * peoples' own colours (leather, bone, steel, olive hide, the Rime's violet glow), as a full-saturation mass
 * the screen grade keeps (render/Renderer.ts: team pixels are tagged, so a yellow is not taken for earth).
 */
// the colour-blind sides' hues (the rest are drawn below)
const CB_HUES = [52, 175, 40, 28, 300, 230];
export const TEAM_RAMPS: Ramp[] = [
  // steel blue, not royal: the brightest, most saturated thing on screen was a Lionguard banner
  // (lifted in value so tabards and shields read as a mass at 2×, not navy blobs on green)
  ramp('#121e3c', '#24386a', '#38569a', '#5072b8', '#6e8ed0', '#9ab2e2'),
  ramp('#330707', '#5c0d0b', '#8c1712', '#b8261b', '#d9482f', '#ee7c5a'),
  ...(CB
    ? CB_HUES.map((h, i) => (i === 5 ? ramp('#08080a', '#121216', '#1c1c22', '#28282f', '#36363e', '#4a4a54') : i === 2 ? hueRamp(h, 0.12) : hueRamp(h, 0.75)))
    : [
        // lemon, a step greener and lighter than the gold of trims and crowns (a hue-turned steel blue came out
        // mustard, and the grade took it for earth: the Moot's yellow Council read as tan)
        ramp('#3a3006', '#6a580a', '#a08a10', '#cdb41a', '#ead436', '#f8ec80'),
        // emerald, far brighter and colder than orc olive and the sward (light enough to part from red for a
        // deuteranope: ΔE 26 simulated, where the first four seats' closest pair is now 26 or more for every kind)
        ramp('#0a3a1e', '#145e30', '#208644', '#30b660', '#54d27e', '#9aeab0'),
        // royal violet, bluer and deeper than the Rime's lilac glow
        ramp('#1c0c36', '#34165e', '#4e2288', '#6a34b0', '#8c56cc', '#b688e4'),
        // amber, lit well above leather and hide: a flame orange sat 10° of CIELAB hue from the red, and the night
        // grade (which lifts red's value) folded the two to a ΔE of 14 on the Thornwild's robes; turned 17° toward
        // the lemon and a step lighter, it sits midway (ΔE 26 from red, 28 from lemon at worst: teamcheck)
        ramp('#432309','#6e3b00', '#a35900', '#d07c00', '#e9a31c', '#f6ce6b'),
        // magenta, set apart from red by its blue
        ramp('#360a2a', '#5e1448', '#8c206e', '#b63494', '#d85cb6', '#f096d8'),
        // cyan-teal, between the blue and the emerald (ΔE 48 and 56): black sat on every people's ink and dark
        // armour, a ΔE of about 10 (tools/audit/teamcheck.mjs), and could not be told as a side at all
        ramp('#04262a', '#0a424a', '#106a76', '#18a4b0', '#3cc4cc', '#8ae2e4'),
      ]),
  ramp('#2a2a2a', '#444444', '#5e5e5e', '#7a7a7a', '#999999', '#bbbbbb'),
];
/** The placeholder ramp used while painting (pure magentas, never in real art). */
export const TEAM_KEY = ramp('#ff00f0', '#ff00f1', '#ff00f2', '#ff00f3', '#ff00f4', '#ff00f5');

export type Ramp = number[];

export function rgb(c: number): [number, number, number] {
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
}

/** Pick a ramp entry for a 0..1 light value, with optional ordered-dither threshold. */
export function shadeOf(r: Ramp, v: number, dither = 0.5): number {
  const f = Math.max(0, Math.min(0.9999, v)) * r.length;
  let i = Math.floor(f);
  if (f - i > dither + 0.25 && i < r.length - 1) i++;
  return r[Math.min(r.length - 1, i)];
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const bayer = (x: number, y: number) => BAYER4[(y & 3) * 4 + (x & 3)];

/** Team colours as CSS (HUD, minimap, lobby), by side, then neutral at index 8: the art pack's cyan and red first. */
export const TEAM_CSS: readonly string[] = CB
  ? ['#3a7cc4', '#bc4e4e', '#e0c440', '#3aa89a', '#d8d0bc', '#b0601c', '#b04cb0', '#40404a', '#b1b1b1']
  : ['#3a7cc4', '#bc4e4e', '#dcc424', '#30b660', '#7a44c0', '#e07e0b', '#c43c9c', '#18a4b0', '#b1b1b1'];
/** Each seat's colour by name, to tell two sides of one people apart (ui/sideName.ts). */
export const TEAM_NAMES: readonly string[] = CB
  ? ['Blue', 'Red', 'Yellow', 'Teal', 'White', 'Rust', 'Purple', 'Black', 'Grey']
  : ['Blue', 'Red', 'Yellow', 'Green', 'Violet', 'Orange', 'Pink', 'Teal', 'Grey'];

/** CPU copy of the screen grade (render/Renderer.ts), for HUD canvases: minimap, portraits. */
export function grade(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b),
    d = mx - mn;
  let h = 0;
  if (d > 1e-6) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (((h / 6) % 1) + 1) % 1;
  let s = mx > 0 ? d / mx : 0,
    v = mx;
  const sm = (a: number, b2: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b2 - a)));
    return t * t * (3 - 2 * t);
  };
  const band = (x: number, a: number, b2: number) => sm(a - 0.03, a + 0.02, x) * (1 - sm(b2 - 0.02, b2 + 0.03, x));
  const sat = s >= 0.12 ? 1 : 0;
  const lit = sm(0.82, 0.95, v) * sm(0.45, 0.6, s);
  const gw = band(h, 0.195, 0.36) * sat * (1 - lit);
  h = h + (h + (0.3 - h) * 0.6 - h) * gw;
  s *= 1 + (0.95 - 1) * gw;
  v *= 1 + (0.7 - 1) * gw;
  const bw = band(h, 0.42, 0.56) * sat;
  h += 0.07 * bw;
  v *= 1 + (0.86 - 1) * bw;
  const tw = band(h, 0.06, 0.16) * sat;
  s *= 1 + (0.95 - 1) * tw;
  v *= 1 + (0.95 - 1) * tw;
  s = Math.min(1, s * 1.1);
  const f = (n: number) => {
    const k = (n + h * 6) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  let [R, G, B] = [f(5), f(3), f(1)].map((c) => Math.min(1, Math.max(0, (Math.pow(c, 1.12) - 0.5) * 1.12 + 0.5)));
  return grim(R, G, B, lit);
}

/** The grim stage of the screen grade (Renderer.ts), without the vignette. 0..1 in, 0..255 out. */
const GRIM_KEEP = 0.68,
  GRIM_MID = 1.04;
function grim(r: number, g: number, b: number, lit = 0): [number, number, number] {
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b),
    d = mx - mn;
  let h = 0;
  if (d > 1e-6) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (((h / 6) % 1) + 1) % 1;
  const s = mx > 0 ? d / mx : 0,
    v = mx;
  const ss = (a: number, b2: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b2 - a)));
    return t * t * (3 - 2 * t);
  };
  const band = (x: number, a: number, b2: number) => ss(a - 0.03, a + 0.02, x) * (1 - ss(b2 - 0.02, b2 + 0.03, x));
  const team = (band(h, 0.56, 0.7) + (h >= 0.955 ? 1 : 0) + (h < 0.02 ? 1 : 0)) * ss(0.24, 0.46, s);
  const leafy = band(h, 0.15, 0.45) * (1 - lit);
  const glow = ss(0.72, 0.92, v) * ss(0.4, 0.65, s) * (1 - leafy);
  const keep = Math.min(1, Math.max(team * 0.85, glow));
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const k = (GRIM_KEEP + (1 - GRIM_KEEP) * keep) * (1 - 0.24 * leafy * (s >= 0.12 ? 1 : 0));
  const t = ss(0.12, 0.7, lum);
  const tint = [0.9 + (1.06 - 0.9) * t, 0.96 + (1.02 - 0.96) * t, 1.04 + (0.92 - 1.04) * t];
  const leaf = leafy * (s >= 0.12 ? 1 : 0);
  const dark = 1 - 0.05 * leaf;
  const cool = [1 - 0.02 * leaf, 1 - 0.01 * leaf, 1 + 0.05 * leaf];
  return [r, g, b].map((c, i) => Math.round(Math.min(1, Math.max(0, Math.pow((lum + (c - lum) * k) * dark * cool[i], GRIM_MID) * tint[i])) * 255)) as [number, number, number];
}
