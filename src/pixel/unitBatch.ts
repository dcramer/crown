/**
 * Every unit sprite in a handful of draw calls. A unit's body, its team base and a ship's wet patch and
 * foam were each a mesh with its own material (two to four per unit, one draw each): at 600 units three.js
 * spent most of a frame walking them. Now a unit owns a `UnitSprite` (plain numbers, no scene object), and
 * once a frame, after the frame loop has snapped the roots to the art grid, `UnitSprites.build` writes the
 * visible ones into one instanced quad per sprite sheet and draw mode, and one per side for the bases.
 * View only: nothing here is read by the sim.
 */
import * as THREE from 'three';
import { NEUTRAL } from '../core/defs';
import { WORLD } from '../world/GameMap';
import { PPU, UPU, type PixelCamera } from '../render/Renderer';
import { Pix } from './Pix';
import { R } from './doll';
import { LIGHT_CYAN, toTeamHue } from './mw';
import { TEAM_RAMPS } from './palette';
import { QuadBatch as Batch } from '../render/QuadBatch';
import { StatusMarks } from './statusMarks';
import { BLIP, BLIP_CELLS, blipAtlas } from './strategic';
import { TEAM_CSS } from './palette';

/** What a sheet needs to be drawn from (pixel/sprites.ts `unitSheet`). */
export interface BatchSheet {
  tex: THREE.Texture;
  /** The sheet's pixels (ui/hitbox.ts reads a cell's alpha to know where a unit was clicked). */
  canvas: HTMLCanvasElement;
  fw: number;
  fh: number;
  cols: number;
  rows: number;
  ax: number;
  ay: number;
  /** Drawn with the Council's ley slots (councilUnits.ts): they glow after dusk and flare under Overcharge. */
  ley?: boolean;
  /** A Council wrought: fallen, it has no blood, so no red on it is lifted as blood, and its side's red plate goes dull. */
  oil?: boolean;
}

/** One unit's sprite: where it stands, which cell of its sheet it shows, and how. */
export class UnitSprite {
  /** Followed each frame (its position and visibility); null once left lying as a corpse at x, y, z. */
  root: THREE.Object3D | null;
  x = 0;
  y = 0;
  z = 0;
  col = 0;
  row = 0;
  /** Drawn mirrored: half the fallen facing S or N lie the other way (sprites.ts). */
  mirror = false;
  /** A lift above the body's rest (a selected soldier standing a pixel straighter). */
  dy = 0;
  /** A sideways nudge, view only: flyers overlapping on screen ease apart (see UnitBatch.spread). */
  dx = 0;
  opacity = 1;
  /** Hit flash 0..1 and the fallen's settle 0 (alive) .. 1. */
  flash = 0;
  dead = 0;
  /** The team base under a land unit (hidden on the fallen). */
  base: boolean;
  /** Drawn over everything (a flyer in the air) or among the rest. */
  air: boolean;
  /** Done: the batch lets it go. */
  gone = false;
  /** A status on the body (render/statusLook.ts `Tint`) and its strength 0..1; its marks at the feet and over the head (pixel/statusMarks.ts), their frames, since when the feet's, which way a haste trails, and the head's height. */
  tint = 0;
  tintK = 0;
  feet = 0;
  feetF = 0;
  feetAt = 0;
  flip = 1;
  head = 0;
  headF = 0;
  headY = 0;
  /** Its strategic icon's cell (pixel/strategic.ts), drawn instead of the body at the far zooms, and whether it is selected. */
  icon = 0;
  picked = false;
  /** The body's offset from the root, in world units. */
  readonly ox: number;
  readonly oy: number;
  /** The team base's width in art pixels. */
  readonly baseW: number;
  constructor(
    readonly sheet: BatchSheet,
    readonly team: number,
    readonly domain: 'land' | 'air',
    root: THREE.Object3D,
  ) {
    this.root = root;
    this.base = domain === 'land';
    this.air = domain === 'air';
    this.ox = (sheet.fw / 2 - sheet.ax) / UPU;
    this.oy = (sheet.ay - sheet.fh / 2) / UPU;
    // (in step with the frame: sized for the old three-quarter units, the ring hid under the full-size feet)
    // (a flyer's shadow and ring grow with its frame: capped at the infantry's 28, the larger flyers sat over a
    // shadow too small to belong to them)
    this.baseW = domain === 'air' ? Math.max(16, Math.round(sheet.fw * 0.66)) : sheet.fw >= 40 ? 28 : Math.max(16, Math.round(sheet.fw * 0.75));
  }
  /** Lie where it is now, with no root to follow (pixel/corpses.ts). */
  leave() {
    const p = this.root!.position;
    this.x = Math.round(p.x * PPU) / PPU;
    this.y = Math.round(p.y * PPU) / PPU;
    this.z = Math.round(p.z * PPU) / PPU;
    this.root = null;
    // (a downed flyer drew over everything; on the ground it sorts with the rest)
    this.air = false;
  }
}

export const UNIT_LIFT = 1.08;

/**
 * Canopy x-ray. The trees are baked into the terrain, so a unit among them is always drawn over the
 * crowns and reads as standing on the treetops. A unit pixel whose view ray lands on a crown drawn by a
 * tree standing in front of the unit's feet is drawn as a 50% art-pixel checker, so it reads as walking
 * behind and under the trees; trees behind it stay behind. The mask comes from the terrain painter
 * (`terrain.canopyTex`: R8, 0 bare, else 1 + the crown pixel's height over its tree's foot; UV = world
 * xz / WORLD); until it is set, nothing changes.
 */
const canopyU = { value: null as THREE.Texture | null };
export function setCanopyTexture(t: THREE.Texture | null) {
  canopyU.value = t;
}
/**
 * Torch and fire light on units: the ground light map (r torchlight, seen only in the dark; g
 * firelight, any hour; UV = world xz / WORLD) sampled at the feet warms the edge facing the lit
 * top-left, in three steps so it reads as a pixel rim, not a gradient. Unset, nothing changes.
 */
let nightOf = () => 0;
const lightU = { value: null as THREE.Texture | null };
const nightU = {
  get value() {
    return nightOf();
  },
};
/** The Council's Overcharge, 0..1 and pulsing (render/Sky.ts): their wrought's ley slots flare. */
export const LEY_FLARE = { value: 0 };
export function setUnitLight(t: THREE.Texture | null, night: () => number) {
  lightU.value = t;
  nightOf = night;
}

/**
 * A side's colour for the night rim and ring: one saturation for every side, and a lightness found per
 * side so its luminance sits just under the night grade's highlight line (0.5). Above it the grade drains
 * a pixel toward grey, which took a light blue rim and ring to beige speckle while red, darker at the same
 * lightness, stayed saturated; too far below, red sank to maroon. Raw, like the sprite texels (no sRGB
 * decode). Null for the neutral side.
 */
const teamNights = new Map<number, THREE.Color | null>();
function teamNight(team: number): THREE.Color | null {
  if (teamNights.has(team)) return teamNights.get(team)!;
  let tc: THREE.Color | null = null;
  if (team < TEAM_RAMPS.length) {
    const hsl = { h: 0, s: 0, l: 0 };
    tc = new THREE.Color().setHex(team === 0 ? LIGHT_CYAN[3] : team === 1 ? R.team[3] : TEAM_RAMPS[team][3], THREE.LinearSRGBColorSpace);
    tc.getHSL(hsl, THREE.LinearSRGBColorSpace);
    for (let l = 0.7; l > 0.3; l -= 0.02) {
      tc.setHSL(hsl.h, Math.min(Math.max(hsl.s, 0.55), 0.7), l, THREE.LinearSRGBColorSpace);
      if (0.299 * tc.r + 0.587 * tc.g + 0.114 * tc.b <= 0.42) break;
    }
  }
  teamNights.set(team, tc);
  return tc;
}

/**
 * The contact shadow under a land unit, rimmed in its team's colour: a small team base, so an army
 * reads as one side in a crowd and over dark forest even where the figures themselves are lost.
 */
function baseTexture(team: number) {
  let p = new Pix(14, 6);
  // an ink edge outside a band in the side's own cloth colour (the units' cyan or red, sides 2-7 re-hued
  // from cyan), the shadow inside it: the band reads by contrast on grass and dirt alike (a lone
  // mid-tone band matched the grass's value, 1.05:1; edged in the team's own dark, the red ring sank
  // into brown dirt, and the steel-blue band was not the cyan the units wore)
  if (team !== NEUTRAL) {
    p.ellipse(7, 3, 7, 3, 0x1a1612);
    p.ellipse(7, 3, 6.4, 2.5, team === 1 ? R.team[2] : LIGHT_CYAN[2]);
  }
  // (a dark green-brown, not near-black: feet and the base merged into one black slab)
  // (the band a little thinner and the shadow a step lighter: thick, over a near-black fill, a fight was
  // a carpet of team pucks with legless figures on them)
  p.ellipse(7, 3, team !== NEUTRAL ? 5.6 : 7, team !== NEUTRAL ? 1.9 : 3, 0x2c3824);
  if (team !== NEUTRAL && team > 1) p = toTeamHue(p, team);
  const t = new THREE.CanvasTexture(p.toCanvas());
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

// Draw modes of a body batch. Bodies sit in the transparent pass so renderOrder holds: they land on top of
// shadows (-3/-2), alpha-tested with depth written. The living write alpha 0 into the frame (colour blends
// as usual): the screen grade reads that as a unit mask and grades them lighter than the land
// (render/Renderer.ts); the fallen take the land's full grade again. A flyer draws over everything.
const enum Mode {
  Living,
  Dead,
  Air,
  AirDead,
}

const VERT = /* glsl */ `
attribute vec4 aPos; // root x, y, z; opacity
attribute vec4 aCell; // column (−1 − column mirrored), row, lift, flash
attribute vec3 aState; // the fallen's settle; a status's code and strength (render/statusLook.ts)
uniform vec4 uSheet; // cols, rows, frame width, height (world units)
uniform vec3 uOff; // the body's centre from the root
varying vec2 vMapUv;
varying vec2 vGround;
varying vec2 vFoot;
varying float vOpacity;
varying float vFlash;
varying float vDead;
varying float vTint;
varying float vK;
void main() {
  vec3 fw = aPos.xyz + vec3(0.0, aCell.z, 0.0);
  float m = step(aCell.x, -0.5);
  vec3 wp = fw + vec3(uOff.x * (1.0 - 2.0 * m), uOff.yz) + vec3(position.xy * uSheet.zw, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  vMapUv = vec2((mix(uv.x, 1.0 - uv.x, m) + mix(aCell.x, -1.0 - aCell.x, m)) / uSheet.x, (uv.y + uSheet.y - 1.0 - aCell.y) / uSheet.y);
  // the camera's forward ray, followed from this pixel down to the ground at the unit's feet
  vec3 cd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  vec3 g = wp - cd * ((wp.y - fw.y) / min(cd.y, -0.05));
  vGround = g.xz;
  vFoot = fw.xz;
  vOpacity = aPos.w;
  vFlash = aCell.w;
  vDead = aState.x;
  vTint = aState.y;
  vK = aState.z;
}`;

const FRAG = /* glsl */ `
uniform sampler2D map;
uniform sampler2D uCanopy;
uniform sampler2D uLight;
uniform float uXray;
uniform float uNightW;
uniform float uAir;
uniform float uLarge;
uniform float uLey;
uniform float uOil;
uniform float uFlare;
uniform vec3 uTeam;
uniform float uTeamOn;
varying vec2 vMapUv;
varying vec2 vGround;
varying vec2 vFoot;
varying float vOpacity;
varying float vFlash;
varying float vDead;
varying float vTint;
varying float vK;
void main() {
  // a texel of the level the GPU samples: the sheet's own, or its half level's where it is drawn 2:1 (the wide zooms,
  // pixel/halfLevel.ts), so a probe one texel out lands on the next texel, not back on this one
  vec2 sz = vec2(textureSize(map, 0)), dd = max(abs(dFdx(vMapUv * sz)), abs(dFdy(vMapUv * sz)));
  vec2 tz = (max(dd.x, dd.y) > 1.414 ? 2.0 : 1.0) / sz;
  vec4 texel = texture2D(map, vMapUv);
  int kind = vDead == 0.0 ? int(vTint + 0.5) : 0;
  // team paint is baked at alpha 254 (sprites.ts teamPaint)
  bool paint = texel.a > 0.5 && texel.a < 0.999;
  // Shademeld seen by its owner (opacity 0.78, render/Looks.ts): a faint rim of moss-silver round the hidden Night Elm,
  // a shimmer of its own rather than a fade alone, dimmer and greener than anything that marks a selection
  if (vOpacity > 0.7 && vOpacity < 0.79 && vDead == 0.0) {
    if (texel.a < 0.5) {
      vec2 t = tz;
      float a = max(max(texture2D(map, vMapUv + vec2(t.x, 0.0)).a, texture2D(map, vMapUv - vec2(t.x, 0.0)).a), max(texture2D(map, vMapUv + vec2(0.0, t.y)).a, texture2D(map, vMapUv - vec2(0.0, t.y)).a));
      if (a < 0.5) discard;
      gl_FragColor = vec4(0.6, 0.68, 0.6, 1.0);
      return;
    }
    // the body inside the rim sinks into a deep moss shadow, opaque: blended at 0.78 over the ground and tinted to
    // a mid lavender it washed out to a pale grey ghost, the rim's light lost against it (and the pale ash glowed)
    // (its team paint left alone: sunk with the rest, a veiled army at night showed no side at all)
    if (!paint) texel.rgb = mix(texel.rgb, vec3(0.1, 0.12, 0.08), 0.55);
  }
  // a Stealth Boar seen by its owner (opacity 0.61–0.69, render/Looks.ts): ashen, in a flickering rim of crystal
  // light, the Gnash's own shimmer rather than the Elms' lavender
  if (vOpacity > 0.6 && vOpacity < 0.7 && vDead == 0.0) {
    if (texel.a < 0.5) {
      vec2 t = tz;
      float a = max(max(texture2D(map, vMapUv + vec2(t.x, 0.0)).a, texture2D(map, vMapUv - vec2(t.x, 0.0)).a), max(texture2D(map, vMapUv + vec2(0.0, t.y)).a, texture2D(map, vMapUv - vec2(0.0, t.y)).a));
      if (a < 0.5) discard;
      gl_FragColor = vec4(0.62, 0.9, 0.36, 0.4 + (vOpacity - 0.6) * 6.0);
      return;
    }
    texel.rgb = mix(texel.rgb, vec3(0.34, 0.36, 0.3), 0.45);
  }
  // Warded (Well.ts ward): a dotted ley-green skin just outside the silhouette, brighter the more it holds; a boon,
  // so quieter than a disable's look
  if (kind == 5 && texel.a < 0.5) {
    vec2 t = tz;
    float a = max(max(texture2D(map, vMapUv + vec2(t.x, 0.0)).a, texture2D(map, vMapUv - vec2(t.x, 0.0)).a), max(texture2D(map, vMapUv + vec2(0.0, t.y)).a, texture2D(map, vMapUv - vec2(0.0, t.y)).a));
    vec2 c = floor(vMapUv / t);
    if (a > 0.5 && mod(c.x + c.y, 2.0) < 1.0) {
      gl_FragColor = vec4(vec3(0.46, 1.0, 0.8) * (0.55 + 0.45 * vK), 1.0);
      return;
    }
  }
  // a flyer's halo: a dark band just outside its silhouette, so over a melee its outline holds against what is
  // under it (flyers over siege and riders read as one pile in every night battle review), stronger at night.
  // Drawn by the flyer's own quad, so a flyer in front rings itself off the one behind it too (in a pass under
  // every flyer, two overlapping flyers fused under one outline)
  if (uAir > 0.5 && vDead == 0.0 && texel.a < 0.5) {
    vec2 t = tz;
    float a = 0.0;
    for (int i = -2; i <= 2; i++)
      for (int j = -2; j <= 2; j++)
        if (abs(i) + abs(j) <= 2) a = max(a, texture2D(map, vMapUv + vec2(float(i), float(j)) * t).a);
    if (a < 0.5) discard;
    // (in its side's colour, dark: two flyers of opposite sides over one fight, ringed alike in black, were one
    // winged blob with two heads)
    vec3 hc = uTeamOn > 0.5 ? mix(vec3(0.03, 0.035, 0.05), uTeam * 0.55, 0.7) : vec3(0.03, 0.035, 0.05);
    gl_FragColor = vec4(hc, 0.3 + 0.4 * uNightW);
    return;
  }
  vec4 diffuseColor = vec4(vec3(${UNIT_LIFT.toFixed(2)}), vOpacity) * texel;
  if (vOpacity > 0.7 && vOpacity < 0.79) diffuseColor.a = texel.a;
  // the fallen fade in place, never by alpha: blended at half, a body left half a unit's flag in the frame's alpha
  // and the screen grade drew it as a pale pink-beige smear (render/Renderer.ts reads 1 − a as "a unit here").
  // It sinks toward the ground's dark first, then crumbles away in 2×2 clumps.
  if (vDead > 0.0) {
    diffuseColor.a = texel.a;
    float f = 1.0 - vOpacity;
    vec2 cl = floor(vMapUv * vec2(textureSize(map, 0)) * 0.5);
    if (fract(sin(dot(cl, vec2(12.9898, 78.233))) * 43758.5453) < f * 2.0 - 1.0) discard;
    diffuseColor.rgb *= 1.0 - 0.5 * min(f * 2.0, 1.0);
  }
  if (diffuseColor.a < 0.5) discard;
  vec2 uvF = vFoot / ${WORLD.toFixed(1)};
  vec2 uvG = vGround / ${WORLD.toFixed(1)};
  // the crown painted where this pixel's ray meets the ground belongs to a tree whose foot stands
  // (texel - 1) terrain pixels below it: in front of the unit's feet, the tree hides the unit (feet-under-
  // canopy alone missed every unit on a woodland path, and they stood on the treetops)
  float cv = texture2D(uCanopy, uvG).r * 255.0;
  float px = ${WORLD.toFixed(1)} / (2.0 * float(textureSize(uCanopy, 0).x));
  // seen through the crown as a solid silhouette shaded into the foliage's dark (a one-pixel checker of
  // discards read at 3x as corrupt pixels on every unit in the woods' edge, a battle review's worst defect)
  bool underCrown = uXray > 0.5 && cv > 0.5 && vGround.y + (cv - 1.0) * px > vFoot.y + px;
  if (underCrown) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.14, 0.09), 0.6);
  // hit confirm: the whole silhouette in bone-white for a frame
  // (halfway, keeping the sprite's own values under it: a full flash made a boxy Marauder a blank pale
  // panel for a frame, which read as a rendering fault at night)
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.84, 0.78) / 1.08, vFlash * 0.5);
  // the Council's ley slots: their sea-green (and nothing a side's teal or green can be) burns up to a bright,
  // saturated ley that the screen grade keeps as light, after dusk and under Overcharge
  if (uLey > 0.5 && vDead == 0.0) {
    vec3 d = diffuseColor.rgb;
    if (d.g > 0.6 && d.g > d.r + 0.2 && d.b > d.r + 0.1 && d.b < d.g - 0.08)
      diffuseColor.rgb = mix(d, mix(vec3(0.42, 1.0, 0.76), vec3(0.8, 1.0, 0.92), uFlare * 0.6), max(uNightW * 0.7, uFlare));
  }
  // at night the living lift a step before the screen grade darkens them with the ground: graded
  // as hard as the earth, a Marauder, a Spearhurler and a Hexer were one black shape inside a team rim
  // (darks and mids only: lifted too, bright mail highlights went to beige-and-black speckle in a crowd)
  if (vDead == 0.0) {
    vec3 day = diffuseColor.rgb;
    float yl = dot(day, vec3(0.299, 0.587, 0.114));
    // (not saturated colour: lifted with the rest, team cloth came out brighter at night than by day, salmon)
    float sat0 = length(diffuseColor.rgb - dot(diffuseColor.rgb, vec3(0.333)));
    // (half again, not a third: at a third the Thornwild's browns and the Rimebound's greys sank into the dark
    // forest edge, a battle review's night contrast at 3 of 5)
    // flyers moonlit a step more: lifted like the ground, a drake over a siege engine at night merged with it into
    // one tan post-and-disc
    // (a step more for the ground: at 0.5 the dark palettes, Tuskborn, briarkin, striders, melted into a black core
    // where the lines met at night)
    float lift = 0.65 + 0.2 * uAir;
    // ink (the outline, ~0.09) is held out of the lift: lifted, it came out a grey-brown no darker than the moonlit
    // ground and every sprite at night looked flat, pasted on
    float keep = (1.0 - smoothstep(0.12, 0.24, sat0)) * smoothstep(0.095, 0.13, yl);
    diffuseColor.rgb = min(diffuseColor.rgb * (1.0 + lift * uNightW * (1.0 - smoothstep(0.35, 0.55, yl)) * keep) + (0.05 + 0.04 * uAir) * uNightW * smoothstep(0.095, 0.13, yl), vec3(1.0));
    // each people's own hue pushed against the grade's drain (orc green, Thornwild tan and Lionguard blue went to
    // one grey at night, and a battle review told the sides apart only by their rings)
    float yn = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    // (not for flyers: the Ember Drake's amber, boosted, outshone the fires)
    float push = 1.0 + 0.45 * uNightW * (1.0 - uAir);
    // (warm ochre already saturated is pushed only up to a cap: pushed in full, the Company's ochre coats went
    // salmon at night; a dull tan, the Thornwild's, still gets the whole push)
    vec3 w = diffuseColor.rgb;
    if (w.r > w.g && w.g > w.b) {
      float hue = (w.g - w.b) / (w.r - w.b);
      float s1 = length(w - dot(w, vec3(0.333)));
      float cap = max(1.0, 0.14 / max(s1, 0.001));
      push = mix(push, min(push, cap), smoothstep(0.2, 0.35, hue) * (1.0 - smoothstep(0.85, 0.98, hue)));
    }
    diffuseColor.rgb = clamp(mix(vec3(yn), diffuseColor.rgb, push), 0.0, 1.0);
    // a floor under the darkest painted values at night (ink stays ink): the Rimebound's hood, a strider's underbody
    // and the orcs' olive went to black and their silhouettes leaned on the team rings alone
    float yf = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    // (from 0.1: ink is 0x171717, 0.09, and a floor from 0.075 caught it)
    if (yf > 0.1 && yf < 0.15) diffuseColor.rgb *= mix(1.0, 0.15 / yf, uNightW);
    // nothing leaves the night lighter than it is by day: the lift only holds a figure against the darkened ground.
    // top undoes the screen grade's half-way pull to moonlight (render/Renderer.ts: luma about 0.056 + 0.358 y,
    // warm mids keeping a fifth of their own light), less a fifth found by measuring day and night shots of one frame.
    // Uncapped, every people came out lighter at night, the Company's mid-brown coats 1.4×, salmon, brightest in the
    // dark. A plain scale, so no hue moves. (warm: the grade's warm band, red over green over blue)
    float warm = day.r > day.g && day.g >= day.b ? (day.g - day.b) / (day.r - day.b) / 6.0 : 0.0;
    float sd = (day.r - day.b) / max(day.r, 0.001);
    float warmMid = smoothstep(0.0, 0.04, warm) * (1.0 - smoothstep(0.12, 0.17, warm)) * smoothstep(0.15, 0.35, sd) * smoothstep(0.06, 0.18, yl) * (1.0 - smoothstep(0.45, 0.7, yl));
    float top = max(yl - 0.028 * uNightW, 0.0) / (1.0 - 0.321 * uNightW + 0.1 * uNightW * warmMid) * (1.0 - 0.2 * uNightW);
    float yo = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    if (yo > top) diffuseColor.rgb *= top / yo;
  }
  // after dusk the silhouette's top edge takes the team colour: by day the side reads from
  // cloth and ring, but through the night grade the cloth sank and both armies went grey
  vec2 ts = tz;
  vec2 st = vec2(sign(dFdx(vMapUv.x)), sign(dFdy(vMapUv.y)));
  // Overcharge: the wrought's outline crackles with ley, pulsing with the storm (render/Sky.ts drives uFlare)
  if (uLey > 0.5 && uFlare > 0.0 && vDead == 0.0) {
    bool edge = texture2D(map, vMapUv - vec2(ts.x * st.x, 0.0)).a < 0.5 || texture2D(map, vMapUv + vec2(ts.x * st.x, 0.0)).a < 0.5 || texture2D(map, vMapUv + vec2(0.0, ts.y * st.y)).a < 0.5;
    if (edge) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 1.0, 0.82), 0.55 * uFlare);
  }
  if (uTeamOn > 0.5 && uNightW > 0.0 && vDead == 0.0) {
    // the team's own cloth lifted by hue, not value: a pixel whose colour leans the same way as the
    // team colour, and well saturated, brightens toward it (the night grade left Tuskborn red brown-grey)
    vec3 cc = diffuseColor.rgb - dot(diffuseColor.rgb, vec3(0.333));
    vec3 tcc = uTeam - dot(uTeam, vec3(0.333));
    float sat = length(cc);
    // (keyed tight, saturated cloth only, and drawn toward the capped team colour, never past it: a loose
    // key caught brown boar hide and a max() lift flooded whole Tuskborn bodies to clipped orange)
    if (sat > 0.14 && dot(normalize(cc), normalize(tcc)) > 0.96)
      // (a third of the way, not half: at 0.55 the red cloth came out brighter at night than by day, salmon; at a
      // quarter the sides still went grey)
      diffuseColor.rgb = mix(diffuseColor.rgb, uTeam, 0.35 * uNightW * smoothstep(0.14, 0.24, sat));
    // (the top edge only: round the whole figure it was a sticker, and on the left too a packed army
    // became a mesh of team-coloured lines with no unit picked out)
    bool edge = texture2D(map, vMapUv + vec2(0.0, ts.y * st.y)).a < 0.5;
    // (a tinted dark line, not the full colour: full, every figure wore a neon cap and the rims and rings
    // were all a night battle showed)
    if (edge) diffuseColor.rgb = mix(diffuseColor.rgb, uTeam * 0.7, 0.6 * smoothstep(0.0, 0.5, uNightW));
  }
  // a status on the body (render/statusLook.ts), over the night's lift so it holds in the dark
  if (kind > 0 && kind != 5) {
    float y = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    bool top = texture2D(map, vMapUv + vec2(0.0, ts.y * st.y)).a < 0.5;
    bool side = texture2D(map, vMapUv - vec2(ts.x * st.x, 0.0)).a < 0.5 || texture2D(map, vMapUv + vec2(ts.x * st.x, 0.0)).a < 0.5;
    if (kind <= 2) {
      // Frozen: the whole figure glazed in ice, its values kept as steps of blue to white, the ink gone deep blue, frost
      // along its top and sides and a glint here and there; its side's paint keeps a share. Chilled: a thin cold glaze.
      vec3 ice = mix(vec3(0.08, 0.16, 0.30), vec3(0.70, 0.87, 0.97), smoothstep(0.04, 0.8, y));
      float a = kind == 1 ? (paint ? 0.55 : 0.72) * vK : 0.12 + 0.2 * vK;
      diffuseColor.rgb = mix(diffuseColor.rgb, ice, a);
      if (kind == 1) {
        if (top) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.97, 1.0), 0.8 * vK);
        else if (side) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.82, 0.96), 0.5 * vK);
        vec2 c = floor(vMapUv * vec2(textureSize(map, 0)));
        if (fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453) < 0.07 * vK) diffuseColor.rgb = vec3(0.96, 1.0, 1.0);
      } else if (top) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.93, 1.0), 0.45 * vK);
    } else if (kind == 3) {
      // routed: the colour drains out of it, pale with fear (its side's paint keeps more)
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(y * 1.05 + 0.05), paint ? 0.3 : 0.6);
    } else if (kind == 4 || kind == 6) {
      // a stampede's flicker of the fire it flees, a bloodrage's red: round its edges, a flush through it
      vec3 c = kind == 4 ? vec3(1.0, 0.52, 0.16) : vec3(0.95, 0.16, 0.1);
      if (top || side) diffuseColor.rgb = mix(diffuseColor.rgb, c, (kind == 4 ? 0.7 : 0.55) * vK);
      else if (kind == 6) diffuseColor.rgb = mix(diffuseColor.rgb, c * max(y * 1.6, 0.3), 0.12 * vK);
    } else if (kind == 7 && top) {
      // drummed: the drum's beat along its top, red
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.24, 0.12), 0.5 * vK);
    }
  }
  // night separation for the big ones (flyers, beasts, engines, champions): the first pixel under the outline's
  // top, moonlit, so where a large unit stands over another its silhouette holds (a drake over a
  // siege engine or a kite over a drake merged into one grey mass in every night battle review)
  if (uLarge > 0.5 && uNightW > 0.0 && vDead == 0.0) {
    // (the top silhouette only, with sky two and three texels up: round every edge it lit the gaps in wings and
    // spars too, a pale speckle across the sprite)
    float a2 = texture2D(map, vMapUv + vec2(0.0, 2.0 * ts.y * st.y)).a + texture2D(map, vMapUv + vec2(0.0, 3.0 * ts.y * st.y)).a;
    bool ink = dot(diffuseColor.rgb, vec3(0.333)) < 0.1;
    if (a2 < 0.5 && !ink) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.68, 0.86), 0.5 * uNightW);
  }
  // warm rim: a pixel whose screen-left or screen-up neighbour is empty faces the lit top-left
  // (screen-space via the uv derivatives, so a mirrored facing still lights its left edge)
  vec4 lg = texture2D(uLight, uvF);
  float lamp = max(lg.r, max(lg.g, lg.b)) * uNightW;
  float L = floor(clamp(lamp + lg.a, 0.0, 1.0) * 3.0 + 0.25) / 3.0;
  if (L > 0.0 && vDead == 0.0) {
    // (the outer silhouette only, two texels of sky: a spoked wheel's gaps lit up as a bright hoop round it)
    bool rim = (texture2D(map, vMapUv - vec2(ts.x * st.x, 0.0)).a < 0.5 && texture2D(map, vMapUv - vec2(2.0 * ts.x * st.x, 0.0)).a < 0.5) || (texture2D(map, vMapUv + vec2(0.0, ts.y * st.y)).a < 0.5 && texture2D(map, vMapUv + vec2(0.0, 2.0 * ts.y * st.y)).a < 0.5);
    float y = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    // the light's colour squared: amber torchlight (1, 0.8, 0.55) gives the old (1, 0.66, 0.3) rim, ley a sea-green one
    vec3 tint = lamp >= lg.a && lamp > 0.004 ? lg.rgb * uNightW / lamp : vec3(1.0, 0.8, 0.55);
    vec3 amber = tint * tint * max(y * 1.5, 0.42);
    diffuseColor.rgb = mix(diffuseColor.rgb, amber, rim ? L * 0.7 : L * 0.1);
  }
  // the fallen settle toward a warm brown, and from the moment they fall nothing on them goes below
  // it: dark charred timber and ink went through the grade's contrast curve to solid black
  // (lifted, not floored: a flat floor took ink, cloth and blood to one brown and the body to a blob;
  // a raised base keeps the steps between them above the grade's crushed darks)
  // (blood keeps its red, only brightened: lifted like the rest it went brown and read as dirt shadow;
  // and the base a step lower, so the body's outline stays dark enough not to look ghosted)
  if (vDead > 0.0) {
    // (dark reds only: team red cloth caught by the same test clipped to a coral badge on every Tuskborn corpse)
    bool blood = uOil < 0.5 && diffuseColor.r > diffuseColor.g * 2.2 && diffuseColor.r > 0.15 && diffuseColor.r < 0.42;
    diffuseColor.rgb = blood ? min(diffuseColor.rgb * 1.6, vec3(1.0)) : mix(vec3(0.16, 0.12, 0.09) + diffuseColor.rgb * 0.8, vec3(0.3, 0.24, 0.19), vDead * 0.25);
    // a fallen wrought's red is only its side's enamel: dulled, so the night grade never lights it up as blood
    if (uOil > 0.5 && diffuseColor.r > diffuseColor.g * 1.6) diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))), diffuseColor.rgb, 0.4);
  }
  gl_FragColor = diffuseColor;
  // tag the team paint for the screen grade: written at 0.95, it reaches the frame as 0.95 × 0.05 ≈ 12/255
  // (the alpha blend below), where every other living pixel leaves 0 (render/Renderer.ts keeps its colour)
  if (paint && vOpacity > 0.99 && vDead == 0.0) gl_FragColor.a = 0.95;
}`;

const BASE_VERT = /* glsl */ `
attribute vec4 aPos; // root x, y, z; width (world units)
varying vec2 vUv;
varying float vW;
void main() {
  vec3 wp = aPos.xyz + vec3(0.1, -0.05, -0.01) + vec3(position.x * aPos.w, position.y * ${(6 / UPU).toFixed(4)}, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  vUv = uv;
  vW = aPos.w * ${UPU.toFixed(1)};
}`;

// after dusk the ring goes near-opaque and its bright band leans toward the side's night colour
// (fully over, at 70%, it glowed neon while the graded bodies went grey)
const BASE_FRAG = /* glsl */ `
uniform sampler2D map;
uniform float uNightW;
uniform vec3 uTeamN;
uniform float uTeamOn;
uniform float uBand;
varying vec2 vUv;
varying float vW;
void main() {
  vec2 uv = vUv;
  // two frame texels an art pixel (Renderer.density 2, beside the 2× sprites): the 14×6 ring stretched to the
  // unit's width broke into an uneven checker of doubled columns, so draw its ellipses at the frame's own
  // resolution instead (ink, the band, the shadow), each zone taking its colour from the texture's texel for it
  if (abs(dFdx(vUv.x)) * vW < 0.75) {
    vec2 a = vec2(vW * 0.5, 3.0);
    vec2 t = (vUv - 0.5) * a * 2.0;
    float sh = dot(t / (uBand > 0.5 ? a - vec2(1.5, 1.1) : a), t / (uBand > 0.5 ? a - vec2(1.5, 1.1) : a));
    float bd = dot(t / (a - 0.5), t / (a - 0.5));
    float ik = dot(t / a, t / a);
    if (sh <= 1.0) uv = vec2(7.5, 3.5) / vec2(14.0, 6.0);
    else if (uBand > 0.5 && bd <= 1.0) uv = vec2(1.5, 3.5) / vec2(14.0, 6.0);
    else if (uBand > 0.5 && ik <= 1.0) uv = vec2(0.5, 3.5) / vec2(14.0, 6.0);
    else discard;
  }
  vec4 diffuseColor = vec4(1.0, 1.0, 1.0, 0.75) * texture2D(map, uv);
  if (uTeamOn > 0.5 && (diffuseColor.g < diffuseColor.r + 0.02 || diffuseColor.b > diffuseColor.g + 0.02)) {
    if (dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)) > 0.2) diffuseColor.rgb = mix(diffuseColor.rgb, uTeamN, uNightW * 0.35);
    diffuseColor.a = mix(diffuseColor.a, min(1.0, diffuseColor.a / 0.82), uNightW);
  }
  gl_FragColor = diffuseColor;
}`;

/** The batched unit sprites of one game's scene. */

const BLIP_VERT = /* glsl */ `
attribute vec4 aPos; // root x, y, z; atlas cell
attribute vec3 aFill;
attribute vec3 aEdge;
uniform float uK; // screen pixels a world unit
varying vec2 vUv;
varying vec3 vFill;
varying vec3 vEdge;
void main() {
  // one icon pixel a screen pixel, on the screen's grid: the middle on a pixel's centre (x, and height less depth)
  vec3 c = vec3((floor(aPos.x * uK) + 0.5) / uK, (floor(aPos.y * uK) + 0.5) / uK, floor(aPos.z * uK) / uK);
  gl_Position = projectionMatrix * viewMatrix * vec4(c + vec3(position.xy * ${BLIP.toFixed(1)} / uK, 0.0), 1.0);
  vUv = vec2((uv.x + aPos.w) / ${BLIP_CELLS.toFixed(1)}, uv.y);
  vFill = aFill;
  vEdge = aEdge;
}`;
const BLIP_FRAG = /* glsl */ `
uniform sampler2D map;
uniform float uFade;
varying vec2 vUv;
varying vec3 vFill;
varying vec3 vEdge;
void main() {
  vec3 m = texture2D(map, vUv).rgb;
  if (m.r + m.g + m.b < 0.5) discard;
  // fading in over the body: an ordered dither on the frame's grid, as SupCom's icons fade over its models (the
  // alpha channel is the grade's tag, not coverage)
  vec2 q = mod(floor(gl_FragCoord.xy), 4.0);
  vec2 lo = mod(q, 2.0), hi = floor(q / 2.0);
  float bayer = (4.0 * mod(2.0 * lo.x + 3.0 * lo.y, 4.0) + mod(2.0 * hi.x + 3.0 * hi.y, 4.0) + 0.5) / 16.0;
  if (bayer >= uFade) discard;
  // (the fill tagged as team paint, the rest as a unit: the screen grade keeps a side's colour whole)
  gl_FragColor = m.b > 0.5 ? vec4(1.0, 0.965, 0.878, 0.0) : m.g > 0.5 ? vec4(vEdge, 0.0) : vec4(vFill, 12.0 / 255.0);
}`;

const hex3 = (c: number): [number, number, number] => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
/** A side's blip fill and outline: its HUD colour (palette.ts TEAM_CSS), edged in its ramp's dark step, as the war table draws it. */
const blipColours = (team: number) =>
  team === NEUTRAL ? [hex3(0x7a7466), hex3(0x3a3630)] : [hex3(parseInt(TEAM_CSS[team].slice(1), 16)), hex3(TEAM_RAMPS[team][1])];

export class UnitSprites {
  private list: UnitSprite[] = [];
  /** By sheet texture (`unitSheet` hands each unit its own copy of the sheet record). */
  private bodies = new Map<THREE.Texture, (Batch | null)[]>();
  private bases = new Map<number, Batch>();
  private used: Batch[] = [];
  private status: StatusMarks;
  /** At the widest zoom the living draw only as strategic blips, a screen pixel an icon pixel (`blipK` screen
   *  pixels a world unit); short of it, `icons` (0–1) is how much of each blip is dithered in over the body. */
  far = false;
  icons = 0;
  blipK = 1;
  private blips: Batch | null = null;
  private blipTeams = new Map<number, number[][]>();
  constructor(private scene: THREE.Scene) {
    this.status = new StatusMarks(scene, nightU);
    this.used.push(...this.status.batches);
  }

  add(s: UnitSprite) {
    this.list.push(s);
  }

  private body(s: UnitSprite, mode: Mode): Batch {
    let modes = this.bodies.get(s.sheet.tex);
    if (!modes) this.bodies.set(s.sheet.tex, (modes = [null, null, null, null]));
    let b = modes[mode];
    if (!b) {
      const tc = teamNight(s.team);
      const living = mode === Mode.Living || mode === Mode.Air;
      const fallen = mode === Mode.Dead || mode === Mode.AirDead;
      const sh = s.sheet;
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          map: { value: sh.tex },
          uSheet: { value: new THREE.Vector4(sh.cols, sh.rows, sh.fw / UPU, sh.fh / UPU) },
          uOff: { value: new THREE.Vector3(s.ox, s.oy, 0) },
          uCanopy: canopyU,
          uLight: lightU,
          uNightW: nightU,
          uXray: { value: s.domain === 'land' ? 1 : 0 },
          uTeam: { value: tc ?? new THREE.Color(0) },
          uTeamOn: { value: tc ? 1 : 0 },
          uAir: { value: mode === Mode.Air ? 1 : 0 },
          uLarge: { value: sh.fw >= 34 ? 1 : 0 },
          uLey: { value: sh.ley ? 1 : 0 },
          uOil: { value: sh.oil ? 1 : 0 },
          uFlare: LEY_FLARE,
        },
        transparent: true,
        // the fallen lie under every living unit, a flyer's too (a downed flyer drawn in the air pass lay over the
        // melee as a dark smear; a body behind a soldier stood up over his head as a grey slab)
        depthTest: mode !== Mode.Air,
        depthWrite: !fallen,
      });
      if (living) {
        // the frame's alpha is the screen grade's flag: a(1 − a), 0 for a living unit's opaque pixel and ≈12/255
        // for its team paint (render/Renderer.ts)
        mat.blending = THREE.CustomBlending;
        mat.blendSrcAlpha = THREE.OneMinusSrcAlphaFactor;
        mat.blendDstAlpha = THREE.ZeroFactor;
      }
      b = new Batch(this.scene, mat, [
        ['aPos', 4],
        ['aCell', 4],
        ['aState', 3],
      ]);
      b.mesh.renderOrder = mode === Mode.Air ? 30 : fallen ? 0.5 : 1;
      modes[mode] = b;
      this.used.push(b);
    }
    return b;
  }

  private base(team: number): Batch {
    let b = this.bases.get(team);
    if (!b) {
      const tn = teamNight(team);
      const mat = new THREE.ShaderMaterial({
        vertexShader: BASE_VERT,
        fragmentShader: BASE_FRAG,
        uniforms: { map: { value: baseTexture(team) }, uNightW: nightU, uTeamN: { value: tn ?? new THREE.Color(0) }, uTeamOn: { value: tn ? 1 : 0 }, uBand: { value: team !== NEUTRAL ? 1 : 0 } },
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });
      b = new Batch(this.scene, mat, [['aPos', 4]]);
      b.mesh.renderOrder = -2;
      this.bases.set(team, b);
      this.used.push(b);
    }
    return b;
  }

  private put(b: Batch, s: UnitSprite, x: number, y: number, z: number) {
    const o = b.next() * 11,
      d = b.d;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = s.opacity;
    d[o + 4] = s.mirror ? -1 - s.col : s.col;
    d[o + 5] = s.row;
    d[o + 6] = s.dy;
    d[o + 7] = s.flash;
    d[o + 8] = s.dead;
    const on = s.dead > 0 ? 0 : 1;
    d[o + 9] = s.tint * on;
    d[o + 10] = s.tintK;
  }

  private airs: UnitSprite[] = [];
  /**
   * Living flyers that overlap on screen ease apart sideways, half the overlap each (view only: the sim, the
   * ring and the shadow stay put; the hit box reads `dx`). Two flyers of opposite sides fighting over one spot
   * were drawn on top of each other, one winged blob with two heads, in every night battle review.
   */
  private spread(list: UnitSprite[]) {
    const a = this.airs;
    a.length = 0;
    for (const s of list) {
      if (s.air && !(s.dead > 0) && !(s.root && !s.root.visible)) a.push(s);
      else s.dx = 0;
    }
    for (let i = 0; i < a.length; i++) {
      const si = a[i];
      let target = 0;
      for (let j = 0; j < a.length; j++) {
        if (i === j) continue;
        const sj = a[j];
        // (near-full separation: at 0.7 of their widths two flyers still half-covered each other at night)
        const w = ((si.sheet.fw + sj.sheet.fw) / 2 / UPU) * 0.95,
          h = ((si.sheet.fh + sj.sheet.fh) / 2 / UPU) * 0.7;
        const ddx = si.x - sj.x,
          ddy = si.z - si.y - si.dy - (sj.z - sj.y - sj.dy);
        if (Math.abs(ddy) >= h || Math.abs(ddx) >= w) continue;
        target += ((w - Math.abs(ddx)) / 2) * (ddx > 0 || (ddx === 0 && i > j) ? 1 : -1);
      }
      const cap = (si.sheet.fw / UPU) * 1.5;
      si.dx += (Math.max(-cap, Math.min(cap, target)) - si.dx) * 0.15;
    }
  }

  /** Write every visible sprite into its batch (once a frame, after the roots are snapped). */
  build(cam: PixelCamera) {
    for (const b of this.used) b.begin();
    const list = this.list;
    // painter's order, north to south (the old per-mesh sort): it settles what overlaps where nothing is
    // depth tested (bases, flyers). Insertion sort, since the order hardly changes between frames.
    let w = 0;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (s.gone || (s.root && !s.root.parent)) continue;
      if (s.root) {
        const p = s.root.position;
        s.x = p.x;
        s.y = p.y;
        s.z = p.z;
      }
      let j = w++;
      while (j > 0 && list[j - 1].z > s.z) {
        list[j] = list[j - 1];
        j--;
      }
      list[j] = s;
    }
    list.length = w;
    this.spread(list);
    const hw = cam.viewW / 2 + 4,
      hh = cam.viewH / 2 + 6;
    for (const s of list) {
      if ((s.root && !s.root.visible) || s.opacity <= 0) continue;
      // off screen: the screen's y is height less depth (render/Renderer.ts PixelCamera)
      if (Math.abs(s.x - cam.cx) > hw || Math.abs(s.y - s.z + cam.cz) > hh) continue;
      const dead = s.dead > 0;
      if (this.icons > 0 && !dead && s.root) {
        this.blip(s);
        if (this.far) continue;
      }
      this.put(this.body(s, s.air ? (dead ? Mode.AirDead : Mode.Air) : dead ? Mode.Dead : Mode.Living), s, s.x + s.dx, s.y, s.z);
      if ((s.feet || s.head) && !dead && s.root) this.status.put(s, s.x + s.dx, s.y, s.z);
      if (s.base && !dead && s.root) {
        const b = this.base(s.team);
        const o = b.next() * 4;
        b.d[o] = s.x;
        b.d[o + 1] = s.y;
        b.d[o + 2] = s.z;
        b.d[o + 3] = s.baseW / UPU;
      }
    }
    for (const b of this.used) b.finish();
  }

  private blip(s: UnitSprite) {
    if (!this.blips) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: BLIP_VERT,
        fragmentShader: BLIP_FRAG,
        uniforms: { map: { value: blipAtlas() }, uK: { value: 1 }, uFade: { value: 1 } },
        transparent: true,
        blending: THREE.NoBlending,
        depthTest: false,
        depthWrite: false,
      });
      this.blips = new Batch(this.scene, mat, [
        ['aPos', 4],
        ['aFill', 3],
        ['aEdge', 3],
      ]);
      // over the bodies, flyers and selection marks; under the order marks (ui/Input.ts) and the fog
      this.blips.mesh.renderOrder = 35;
      this.used.push(this.blips);
    }
    const b = this.blips;
    const u = (b.mesh.material as THREE.ShaderMaterial).uniforms;
    u.uK.value = this.blipK;
    u.uFade.value = this.icons;
    let tc = this.blipTeams.get(s.team);
    if (!tc) this.blipTeams.set(s.team, (tc = blipColours(s.team)));
    const [fill, edge] = tc;
    const o = b.next() * 10,
      d = b.d;
    d[o] = s.x + s.dx;
    // (on the body's middle, not its feet)
    d[o + 1] = s.y + s.oy;
    d[o + 2] = s.z;
    d[o + 3] = s.icon;
    d[o + 4] = fill[0];
    d[o + 5] = fill[1];
    d[o + 6] = fill[2];
    d[o + 7] = s.picked ? 1 : edge[0];
    d[o + 8] = s.picked ? 0.965 : edge[1];
    d[o + 9] = s.picked ? 0.878 : edge[2];
  }
}
