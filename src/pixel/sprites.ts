/**
 * Sprite sheets and the in-world sprite "models" that replace the old 3D meshes.
 * Sheets are painted lazily (first time a unit/building type appears) and cached.
 */
import * as THREE from 'three';
import { WORLD } from '../world/GameMap';
import type { Anim, Model } from '../entities/model';
import type { BuildingKey, Faction, UnitKey } from '../core/defs';
import { NEUTRAL, UNITS } from '../core/defs';
import { Pix } from './Pix';
import { explosionStrip } from './props';
import { BUILDING_STAGES, type Stage } from './mwBuildings';
import { PPU } from '../render/Renderer';
import { mwUnitFrames, FRAMES, type FrameSet } from './mwUnits';

interface UnitSpriteSpec {
  w: number;
  h: number;
  ax: number;
  ay: number;
  frames?: FrameSet[];
}
import { crop, sealed, sheet as mwSheet, toTeamHue, LIGHT_CYAN } from './mw';
import { R } from './doll';
import { paintMW, MW_TOP, mwEmitters } from './mwBuildings';
import { BUILDINGS } from '../core/defs';
import { P, TEAM_RAMPS } from './palette';
import { buildingGlow, castShadow } from './lighting';

interface Sheet {
  tex: THREE.Texture;
  canvas: HTMLCanvasElement;
  fw: number;
  fh: number;
  cols: number;
  rows: number;
  ax: number;
  ay: number;
}

function makeTexture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  t.flipY = true;
  return t;
}

function sheetFrom(frames: Pix[][], team: number, ax: number, ay: number): Sheet {
  const rows = frames.length,
    cols = frames[0].length;
  const fw = frames[0][0].w,
    fh = frames[0][0].h;
  const c = document.createElement('canvas');
  c.width = fw * cols;
  c.height = fh * rows;
  const ctx = c.getContext('2d')!;
  const id = ctx.createImageData(c.width, c.height);
  frames.forEach((row, r) => row.forEach((p, i) => p.writeRGBA(id.data, c.width, i * fw, r * fh, team)));
  ctx.putImageData(id, 0, 0);
  return { tex: makeTexture(c), canvas: c, fw, fh, cols, rows, ax, ay };
}

// ---------------------------------------------------------------------------
// units

const unitPix = new Map<string, { frames: Pix[][]; spec: UnitSpriteSpec }>();
const unitSheets = new Map<string, Sheet>();

/** Column offsets of each action within a unit sheet row. */
function layout(spec: UnitSpriteSpec) {
  const fr = spec.frames ?? FRAMES;
  const out: Record<string, { start: number; n: number }> = {};
  let c = 0;
  for (const f of fr) {
    out[f.action + (f.carry ? '_' + f.carry : '')] = { start: c, n: f.n };
    c += f.n;
  }
  return { map: out, total: c };
}

/** Sides 2–7 wear side 0's art in their own hue (mw.ts toTeamHue). */
const extraSide = (team: number) => team >= 2 && team < NEUTRAL;

export function unitFrames(f: Faction, k: UnitKey, team = 0): ReturnType<typeof unitFrames0> {
  if (!extraSide(team)) return unitFrames0(f, k, team);
  const key = f + k + team;
  let e = unitPix.get(key);
  if (!e) {
    const base = unitFrames0(f, k, 0);
    e = { frames: base.frames.map((row) => row.map((p) => toTeamHue(p, team))), spec: base.spec };
    unitPix.set(key, e);
  }
  return e;
}

function unitFrames0(f: Faction, k: UnitKey, team = 0) {
  const key = f + k + team;
  let e = unitPix.get(key);
  if (!e) {
    const raw = mwUnitFrames(f, k, team);
    const mw = raw && sealed(raw);
    if (mw) {
      e = { frames: mw.frames, spec: { w: mw.w, h: mw.h, ax: mw.ax, ay: mw.ay, frames: mw.sets } };
      unitPix.set(key, e);
      return e;
    }
    throw new Error(`no art for ${f} ${k}`);
  }
  return e;
}

export function unitSheet(f: Faction, k: UnitKey, team: number): Sheet & { spec: UnitSpriteSpec } {
  const key = `${f}${k}${team}`;
  let s = unitSheets.get(key);
  const e = unitFrames(f, k, team);
  if (!s) {
    s = sheetFrom(e.frames, team, e.spec.ax, e.spec.ay);
    unitSheets.set(key, s);
  }
  return { ...s, spec: e.spec };
}

// ---------------------------------------------------------------------------
// buildings

const bPix = new Map<string, Pix[]>();
const bSheets = new Map<string, Sheet>();

/** Footprint size, height above the footprint and smoke/fire emitters. */
function artOf(f: Faction, k: BuildingKey) {
  const size = BUILDINGS[k].size;
  const S = size * 16;
  return {
    size,
    top: MW_TOP(f, k) + S,
    emitters: mwEmitters(f, k).map((e) => ({ p: [e.x - S / 2, S / 2 - e.y, 0] as [number, number, number], kind: e.kind })),
    anchorY: (h: number) => h - S / 2,
  };
}

export function buildingFrames(f: Faction, k: BuildingKey, team = 0, links = 0): Pix[] {
  const key = `${f}${k}${team}${links}`;
  let e = bPix.get(key);
  if (!e) {
    e = extraSide(team) ? buildingFrames(f, k, 0, links).map((p) => toTeamHue(p, team)) : BUILDING_STAGES(k).map((st) => paintMW(f, k, st, team, links).pix);
    bPix.set(key, e);
  }
  return e;
}

function buildingSheet(f: Faction, k: BuildingKey, team: number, links = 0) {
  const key = `${f}${k}${team}${links}`;
  let s = bSheets.get(key);
  if (!s) {
    const frames = buildingFrames(f, k, team, links);
    s = sheetFrom([frames], team, frames[0].w / 2, artOf(f, k).anchorY(frames[0].h));
    bSheets.set(key, s);
  }
  return s;
}

// ---------------------------------------------------------------------------

const quad = new THREE.PlaneGeometry(1, 1);
// effect sprites (flames, smoke, blasts, projectiles) are alpha-tested but marked transparent so they
// share the transparent pass with shadows: renderOrder only orders within a pass, and an opaque
// flame would otherwise always be dimmed by a 50% building shadow drawn after it.
// a flyer's shadow: a soft darkening of the ground, no team ring (a ring with nothing over it read as the
// marker of a unit that had vanished; a black disc read as a pit)
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x14180e, transparent: true, opacity: 0.26, depthWrite: false, depthTest: false });
const shadowGeo = (() => {
  const g = new THREE.CircleGeometry(0.5, 16);
  g.rotateX(-Math.PI / 2);
  return g;
})();

const sootCache = new Map<string, THREE.Texture>();
/** The whole building sheet with soot and scorch dithered over it (stage 1 light, 2 heavy). */
function sootTexture(sheet: Sheet, stage: number): THREE.Texture {
  const key = sheet.canvas.toDataURL().length + ':' + sheet.fw + ':' + stage + ':' + sheet.cols;
  let t = sootCache.get(key);
  if (!t) {
    const c = document.createElement('canvas');
    c.width = sheet.canvas.width;
    c.height = sheet.canvas.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(sheet.canvas, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height);
    const a = d.data;
    // scorch decals: a few irregular burns per frame that char the art (darken, keep its
    // detail) with a dithered fringe; heavy damage adds broken holes glowing with embers
    const hash = (n: number) => {
      const v = Math.sin(n * 91.7 + 13.3) * 43758.5453;
      return v - Math.floor(v);
    };
    const fw = sheet.fw,
      fh = sheet.fh;
    const n = stage === 1 ? 4 : 7;
    const char = new Float32Array(c.width * c.height);
    const hole = new Uint8Array(c.width * c.height);
    for (let fy = 0; fy < c.height; fy += fh)
      for (let fx = 0; fx < c.width; fx += fw)
        for (let i = 0; i < n; i++) {
          const k = i * 7.1 + stage * 3.3;
          const cx = fx + fw * (0.22 + hash(k) * 0.56),
            cy = fy + fh * (0.3 + hash(k + 1) * 0.55);
          const r = fw * (stage === 1 ? 0.1 : 0.13) * (0.8 + hash(k + 2) * 0.5);
          for (let y = Math.max(fy, Math.floor(cy - r * 1.4)); y < Math.min(fy + fh, cy + r * 1.4); y++)
            for (let x = Math.max(fx, Math.floor(cx - r * 1.6)); x < Math.min(fx + fw, cx + r * 1.6); x++) {
              // lumpy outline: radius wobbles with angle
              const ang = Math.atan2(y - cy, x - cx);
              const rr = r * (1 + 0.28 * Math.sin(ang * 3 + k) + 0.15 * Math.sin(ang * 5 + k * 2));
              const dd = Math.hypot((x - cx) / 1.25, y - cy) / rr;
              const j = y * c.width + x;
              if (dd < 1) char[j] = Math.max(char[j], 1 - dd);
              if (stage === 2 && i < 2 && dd < 0.32) hole[j] = 1;
            }
        }
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++) {
        const j = y * c.width + x,
          o = j * 4;
        if (!a[o + 3] || !char[j]) continue;
        const f = char[j];
        const grain = hash(x * 13 + y * 157);
        if (hole[j]) {
          // a burnt-through hole: black, with ember pixels
          const ember = grain < 0.18;
          a[o] = ember ? 232 : 26;
          a[o + 1] = ember ? 120 : 20;
          a[o + 2] = ember ? 40 : 18;
          continue;
        }
        // fringe dithers out so the burn has a ragged, painted edge
        if (f < 0.35 && grain > f / 0.35) continue;
        const k = f > 0.5 ? 0.38 : 0.6;
        a[o] = Math.round(a[o] * k * 0.95);
        a[o + 1] = Math.round(a[o + 1] * k * 0.88);
        a[o + 2] = Math.round(a[o + 2] * k * 0.85);
      }
    ctx.putImageData(d, 0, 0);
    t = makeTexture(c);
    sootCache.set(key, t);
  }
  const clone = t.clone();
  return clone;
}

const bShadowTex = new Map<number, THREE.Texture>();
function buildingShadow(size: number) {
  const S = size * 16;
  let t = bShadowTex.get(size);
  if (!t) {
    const p = new Pix(S + 6, S + 4);
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++) {
        // an L-shaped band along the east and south edges, checker-dithered
        const inBand = (x >= S - 2 && y >= 4) || (y >= S - 1 && x >= 5);
        if (inBand) p.set(x, y, 0x0c2410);
      }
    t = makeTexture(p.toCanvas());
    bShadowTex.set(size, t);
  }
  const m = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.3, depthWrite: false, depthTest: false }));
  // lie flat on the ground: the footprint maps 1:1 onto the screen
  m.rotation.x = -Math.PI / 2;
  m.scale.set((S + 6) / PPU, (S + 4) / PPU, 1);
  m.position.set(3 / PPU, 0.01, 2 / PPU);
  m.renderOrder = -3;
  return m;
}

/** A dithered oval shadow, drawn under land units so they sit on the ground. */
const unitShadowTexs = new Map<number, THREE.Texture>();
/**
 * The contact shadow under a land unit, rimmed in its team's colour: a small team base, so an army
 * reads as one side in a crowd and over dark forest even where the figures themselves are lost.
 */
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

/** The team ring and shadow under a land unit. */
function unitShadow(w: number, team: number) {
  let tex = unitShadowTexs.get(team);
  if (!tex) {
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
    tex = makeTexture(p.toCanvas());
    unitShadowTexs.set(team, tex);
  }
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.75, depthWrite: false, depthTest: false });
  // after dusk the ring goes near-opaque and its bright band leans toward the side's night colour
  // (fully over, at 70%, it glowed neon while the graded bodies went grey)
  // (originally: the same as the rim's (at 70% over dark ground the red ring sank; brightened, the pale blue band crossed the grade's
  // highlight line and dithered to a beige checker)
  const tn = teamNight(team);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNightW = lightU.uNightW;
    sh.uniforms.uTeamN = { value: tn ?? new THREE.Color(0) };
    sh.uniforms.uTeamOn = { value: tn ? 1 : 0 };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNightW;\nuniform vec3 uTeamN;\nuniform float uTeamOn;')
      .replace(
        '#include <alphatest_fragment>',
        `#include <alphatest_fragment>
  if (uTeamOn > 0.5 && (diffuseColor.g < diffuseColor.r + 0.02 || diffuseColor.b > diffuseColor.g + 0.02)) {
    if (dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)) > 0.2) diffuseColor.rgb = mix(diffuseColor.rgb, uTeamN, uNightW * 0.35);
    diffuseColor.a = mix(diffuseColor.a, min(1.0, diffuseColor.a / 0.82), uNightW);
  }`,
      );
  };
  mat.customProgramCacheKey = () => 'unit-ring';
  const m = new THREE.Mesh(quad, mat);
  m.scale.set(w / PPU, 6 / PPU, 1);
  m.renderOrder = -2;
  return m;
}

const UNIT_LIFT = 1.08;

/**
 * Canopy x-ray. The trees are baked into the terrain, so a unit among them is always drawn over the
 * crowns and reads as standing on the treetops. A unit pixel whose view ray lands on a crown drawn by a
 * tree standing in front of the unit's feet is drawn as a 50% art-pixel checker, so it reads as walking
 * behind and under the trees; trees behind it stay behind. The mask comes from the terrain painter
 * (`terrain.canopyTex`: R8, 0 bare, else 1 + the crown pixel's height over its tree's foot; UV = world
 * xz / WORLD); until it is set, nothing changes.
 */
const canopyU = { uCanopy: { value: null as THREE.Texture | null } };
export function setCanopyTexture(t: THREE.Texture | null) {
  canopyU.uCanopy.value = t;
}
/**
 * Torch and fire light on units: the ground light map (r torchlight, seen only in the dark; g
 * firelight, any hour; UV = world xz / WORLD) sampled at the feet warms the edge facing the lit
 * top-left, in three steps so it reads as a pixel rim, not a gradient. Unset, nothing changes.
 */
let nightOf = () => 0;
const lightU = { uLight: { value: null as THREE.Texture | null }, uNightW: { get value() { return nightOf(); } } };
export function setUnitLight(t: THREE.Texture | null, night: () => number) {
  lightU.uLight.value = t;
  nightOf = night;
}
/** The unit body shader: canopy x-ray (land units, `xr` 1) and the hit-confirm flash (`flash.value` 0..1). */
function xray(mat: THREE.MeshBasicMaterial, feet: THREE.Vector2, xr: number, flash: { value: number }, dead: { value: number }, team: number) {
  const tc = teamNight(team);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCanopy = canopyU.uCanopy;
    sh.uniforms.uFeet = { value: feet };
    sh.uniforms.uXray = { value: xr };
    sh.uniforms.uFlash = flash;
    sh.uniforms.uDead = dead;
    sh.uniforms.uLight = lightU.uLight;
    sh.uniforms.uNightW = lightU.uNightW;
    sh.uniforms.uTeam = { value: tc ?? new THREE.Color(0) };
    sh.uniforms.uTeamOn = { value: tc ? 1 : 0 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uFeet;\nvarying vec2 vGround;\nvarying vec2 vFoot;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
  vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vec3 fw = (modelMatrix * vec4(uFeet, 0.0, 1.0)).xyz;
  // the camera's forward ray, followed from this pixel down to the ground at the unit's feet
  vec3 cd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  vec3 g = wp - cd * ((wp.y - fw.y) / min(cd.y, -0.05));
  vGround = g.xz;
  vFoot = fw.xz;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uCanopy;\nuniform float uXray;\nuniform float uFlash;\nuniform float uDead;\nuniform sampler2D uLight;\nuniform float uNightW;\nuniform vec3 uTeam;\nuniform float uTeamOn;\nvarying vec2 vGround;\nvarying vec2 vFoot;')
      .replace(
        '#include <alphatest_fragment>',
        `#include <alphatest_fragment>
  {
    vec2 uvF = vFoot / ${WORLD.toFixed(1)};
    vec2 uvG = vGround / ${WORLD.toFixed(1)};
    // the crown painted where this pixel's ray meets the ground belongs to a tree whose foot stands
    // (texel - 1) terrain pixels below it: in front of the unit's feet, the tree hides the unit (feet-under-
    // canopy alone missed every unit on a woodland path, and they stood on the treetops)
    float cv = texture2D(uCanopy, uvG).r * 255.0;
    float px = ${WORLD.toFixed(1)} / (2.0 * float(textureSize(uCanopy, 0).x));
    if (uXray > 0.5 && cv > 0.5 && vGround.y + (cv - 1.0) * px > vFoot.y + px && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) > 0.5) discard;
    // hit confirm: the whole silhouette in bone-white for a frame
    // (halfway, keeping the sprite's own values under it: a full flash made a boxy Marauder a blank pale
    // panel for a frame, which read as a rendering fault at night)
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.84, 0.78) / 1.08, uFlash * 0.5);
    // at night the living lift a step before the screen grade darkens them with the ground: graded
    // as hard as the earth, a Marauder, a Spearhurler and a Hexer were one black shape inside a team rim
    // (darks and mids only: lifted too, bright mail highlights went to beige-and-black speckle in a crowd)
    if (uDead == 0.0) {
      float yl = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      // (not saturated colour: lifted with the rest, team cloth came out brighter at night than by day, salmon)
      float sat0 = length(diffuseColor.rgb - dot(diffuseColor.rgb, vec3(0.333)));
      diffuseColor.rgb = min(diffuseColor.rgb * (1.0 + 0.35 * uNightW * (1.0 - smoothstep(0.35, 0.55, yl)) * (1.0 - smoothstep(0.12, 0.24, sat0))) + 0.04 * uNightW, vec3(1.0));
    }
    // after dusk the silhouette's top edge takes the team colour: by day the side reads from
    // cloth and ring, but through the night grade the cloth sank and both armies went grey
    vec2 ts = 1.0 / vec2(textureSize(map, 0));
    vec2 st = vec2(sign(dFdx(vMapUv.x)), sign(dFdy(vMapUv.y)));
    if (uTeamOn > 0.5 && uNightW > 0.0 && uDead == 0.0) {
      // the team's own cloth lifted by hue, not value: a pixel whose colour leans the same way as the
      // team colour, and well saturated, brightens toward it (the night grade left Tuskborn red brown-grey)
      vec3 cc = diffuseColor.rgb - dot(diffuseColor.rgb, vec3(0.333));
      vec3 tcc = uTeam - dot(uTeam, vec3(0.333));
      float sat = length(cc);
      // (keyed tight, saturated cloth only, and drawn toward the capped team colour, never past it: a loose
      // key caught brown boar hide and a max() lift flooded whole Tuskborn bodies to clipped orange)
      if (sat > 0.14 && dot(normalize(cc), normalize(tcc)) > 0.96)
        // (a quarter of the way, not half: at 0.55 the red cloth came out brighter at night than by day, salmon)
        diffuseColor.rgb = mix(diffuseColor.rgb, uTeam, 0.25 * uNightW * smoothstep(0.14, 0.24, sat));
      // (the top edge only: round the whole figure it was a sticker, and on the left too a packed army
      // became a mesh of team-coloured lines with no unit picked out)
      bool edge = texture2D(map, vMapUv + vec2(0.0, ts.y * st.y)).a < 0.5;
      // (a tinted dark line, not the full colour: full, every figure wore a neon cap and the rims and rings
      // were all a night battle showed)
      if (edge) diffuseColor.rgb = mix(diffuseColor.rgb, uTeam * 0.7, 0.6 * smoothstep(0.0, 0.5, uNightW));
    }
    // warm rim: a pixel whose screen-left or screen-up neighbour is empty faces the lit top-left
    // (screen-space via the uv derivatives, so a mirrored facing still lights its left edge)
    vec2 lg = texture2D(uLight, uvF).rg;
    float L = floor(clamp(lg.r * uNightW + lg.g, 0.0, 1.0) * 3.0 + 0.25) / 3.0;
    if (L > 0.0 && uDead == 0.0) {
      bool rim = texture2D(map, vMapUv - vec2(ts.x * st.x, 0.0)).a < 0.5 || texture2D(map, vMapUv + vec2(0.0, ts.y * st.y)).a < 0.5;
      float y = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      vec3 amber = vec3(1.0, 0.66, 0.3) * max(y * 1.5, 0.42);
      diffuseColor.rgb = mix(diffuseColor.rgb, amber, rim ? L * 0.7 : L * 0.1);
    }
    // the fallen settle toward a warm brown, and from the moment they fall nothing on them goes below
    // it: dark charred timber and ink went through the grade's contrast curve to solid black
    // (lifted, not floored: a flat floor took ink, cloth and blood to one brown and the body to a blob;
    // a raised base keeps the steps between them above the grade's crushed darks)
    // (blood keeps its red, only brightened: lifted like the rest it went brown and read as dirt shadow;
    // and the base a step lower, so the body's outline stays dark enough not to look ghosted)
    if (uDead > 0.0) {
      // (dark reds only: team red cloth caught by the same test clipped to a coral badge on every Tuskborn corpse)
      bool blood = diffuseColor.r > diffuseColor.g * 2.2 && diffuseColor.r > 0.15 && diffuseColor.r < 0.42;
      diffuseColor.rgb = blood ? min(diffuseColor.rgb * 1.6, vec3(1.0)) : mix(vec3(0.16, 0.12, 0.09) + diffuseColor.rgb * 0.8, vec3(0.3, 0.24, 0.19), uDead * 0.25);
    }
  }`,
      );
  };
  // one program for every unit, whether or not the mask is set yet (an unset sampler reads 0)
  mat.customProgramCacheKey = () => 'unit-xray';
  // the living write alpha 0 into the frame (colour still blends as usual): the screen grade reads it
  // as a unit mask and grades them lighter than the land (render/Renderer.ts)
  mat.blending = THREE.CustomBlending;
  mat.blendSrcAlpha = THREE.ZeroFactor;
  mat.blendDstAlpha = THREE.ZeroFactor;
}

function spriteMesh(sheet: Sheet) {
  const tex = sheet.tex.clone();
  tex.repeat.set(1 / sheet.cols, 1 / sheet.rows);
  // Alpha-tested (hard pixel edges, depth still written), but in the transparent pass: three.js
  // draws every opaque object before any transparent one, so an opaque body was being drawn
  // *under* its own 50% cast shadow, muddying every building and unit. In the transparent pass
  // renderOrder applies, and bodies (>= 0) land on top of shadows (-3/-2).
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, transparent: true });
  const mesh = new THREE.Mesh(quad, mat);
  mesh.scale.set(sheet.fw / PPU, sheet.fh / PPU, 1);
  mesh.renderOrder = 1;
  return mesh;
}

function setCell(mesh: THREE.Mesh, sheet: Sheet, col: number, row: number) {
  const t = (mesh.material as THREE.MeshBasicMaterial).map!;
  t.offset.set(col / sheet.cols, 1 - (row + 1) / sheet.rows);
}

/** Direction index 0..7 (0 = facing south/viewer, clockwise as seen from above). */
export function dirOf(heading: number) {
  const d = Math.round(heading / (Math.PI / 4));
  return ((d % 8) + 8) % 8;
}

export function unitModel(key: UnitKey, faction: Faction, team: number): Model {
  const sheet = unitSheet(faction, key, team);
  const spec = sheet.spec;
  const lay = layout(spec);
  const root = new THREE.Group();
  const body = spriteMesh(sheet);
  const domain = UNITS[key].domain;
  // units are lifted a step above the land before the screen's grim grade, so armies read off the
  // dark ground (docs/ART-DIRECTION.md: the world is dark, what stands on it is not)
  (body.material as THREE.MeshBasicMaterial).color.setScalar(UNIT_LIFT);
  body.position.set((sheet.fw / 2 - sheet.ax) / PPU, (sheet.ay - sheet.fh / 2) / PPU, 0);
  root.add(body);
  let shadow: THREE.Mesh | null = null;
  let base: THREE.Mesh | null = null;
  const flashU = { value: 0 },
    deadU = { value: 0 };
  let flashLeft = 0,
    flashAt = -1e9;
  xray(body.material as THREE.MeshBasicMaterial, new THREE.Vector2(-body.position.x / body.scale.x, -body.position.y / body.scale.y), domain === 'land' ? 1 : 0, flashU, deadU, team);
  if (domain === 'land') {
    // (in step with the frame: sized for the old three-quarter units, the ring hid under the full-size feet)
    base = unitShadow(sheet.fw >= 40 ? 28 : Math.max(16, Math.round(sheet.fw * 0.75)), team);
    base.position.set(0.1, -0.05, -0.01);
    root.add(base);
  }
  if (domain === 'sea') {
    // the hull's own silhouette as a dark patch on the water, down-right; it shares the body's
    // texture so it follows every frame and heading
    const bm = body.material as THREE.MeshBasicMaterial;
    const wet = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ map: bm.map, color: 0x02101c, transparent: true, opacity: 0.45, alphaTest: 0.2, depthWrite: false, depthTest: false }));
    wet.scale.copy(body.scale);
    wet.position.set(body.position.x + 3 / PPU, body.position.y - 4 / PPU, 0);
    wet.renderOrder = -2;
    // hull joins the transparent pass so its order (above the shadow) holds
    bm.transparent = true;
    body.renderOrder = 1;
    root.add(wet);
    // foam where the hull meets the water: the hull's own silhouette in white, a touch larger and
    // shifted down behind it, so a band of surf shows along the waterline at every heading
    const foam = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ map: bm.map, color: 0xffffff, transparent: true, opacity: 0.55, alphaTest: 0.2, depthWrite: false, depthTest: false }));
    foam.scale.copy(body.scale);
    foam.position.set(body.position.x, body.position.y - 2 / PPU, 0); // only the downward-facing hull edges show
    foam.renderOrder = -1;
    (foam.material as THREE.MeshBasicMaterial).onBeforeCompile = (sh) => {
      // flat white: keep only the texture's alpha
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb = vec3(0.92, 0.97, 0.98);');
    };
    root.add(foam);
  }
  if (domain === 'air') {
    const m = body.material as THREE.MeshBasicMaterial;
    m.depthTest = false;
    body.renderOrder = 30;
    shadow = new THREE.Mesh(shadowGeo, shadowMat);
    // (smaller and fainter: a full-size dark oval far below its flyer read as a pit)
    shadow.scale.set(1.6, 1, 0.8);
    shadow.renderOrder = 2;
    root.add(shadow);
  }
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, (spec.ay * 0.55) / PPU, 0);
  root.add(muzzle);
  let heading = 0,
    turned = false;
  let walkT = 0;
  let deadT = 0;
  // parody, all view-side: a worker idle for a minute sits down (idle time counted here from the
  // frames it is drawn, never from the sim), and a selected unit at rest stands a pixel straighter
  let idleT = 0,
    straight = false;
  const bodyY = body.position.y;
  const height = Math.max(1.2, (spec.ay - 2) / PPU);
  return {
    root,
    body,
    height,
    muzzle,
    emitters: [],
    flying: domain === 'air',
    setSelected(on: boolean) {
      straight = on;
    },
    // presentation only: one frame of bone-white on a hit, at most every 150 ms so massed fire can't strobe
    flash() {
      const now = performance.now();
      if (now - flashAt < 150) return;
      flashAt = now;
      flashLeft = 1;
    },
    animate(dt: number, a: Anim) {
      flashU.value = flashLeft > 0 ? 1 : 0;
      if (flashLeft > 0) flashLeft--;
      heading = root.rotation.y;
      root.rotation.set(0, 0, 0);
      // a unit that has never turned stands three-quarter on, not head-on (view only: the sim's heading
      // is untouched): head-on, a rider was a tall figure on a stool and every role showed its flattest side
      if (heading !== 0) turned = true;
      const row = dirOf(turned ? heading : Math.PI / 4);
      let action = 'idle',
        f = 0;
      if (a.dead > 0 && lay.map.die) {
        action = 'die';
        // the fallen lose their team base (a ring under a corpse read as a living man), and sink
        // toward the ground's value over a few seconds so the dead drop out of a fight at a glance
        if (base) base.visible = false;
        // (and take the land's full night grade again: they leave the unit mask, see xray())
        (body.material as THREE.MeshBasicMaterial).blending = THREE.NormalBlending;
        deadT += dt;
        deadU.value = Math.max(0.001, Math.min(1, Math.max(0, deadT - 0.6) / 2.5));
        f = Math.min(lay.map.die.n - 1, Math.floor(a.dead * lay.map.die.n * 1.4));
      } else if (a.attack >= 0 && lay.map.attack) {
        action = 'attack';
        f = Math.min(lay.map.attack.n - 1, Math.floor(a.attack * lay.map.attack.n));
      } else if (a.work >= 0 && lay.map.attack) {
        action = 'attack';
        f = Math.min(lay.map.attack.n - 1, Math.floor(a.work * lay.map.attack.n));
      } else if ((a.moving || domain === 'air') && lay.map.walk) {
        walkT += dt * (domain === 'air' ? 6 : Math.max(4, a.speed * 3.2));
        action = a.carry && lay.map['walk_' + a.carry] ? 'walk_' + a.carry : 'walk';
        f = Math.floor(walkT) % lay.map[action].n;
      } else if (a.carry && lay.map['idle_' + a.carry]) action = 'idle_' + a.carry;
      idleT = action === 'idle' ? idleT + dt : 0;
      if (idleT > 60 && lay.map.sit) action = 'sit';
      body.position.y = bodyY + (straight && action === 'idle' ? 1 / PPU : 0);
      const L = lay.map[action] ?? lay.map.idle;
      setCell(body, sheet, L.start + f, row);
      if (shadow) shadow.position.y = -root.position.y + 0.01;
    },
  };
}

export interface SpriteBuildingModel extends Model {
  setStage(st: Stage): void;
  setTint(k: number): void;
}

export function buildingModel(key: BuildingKey, faction: Faction, team: number, links = 0): SpriteBuildingModel {
  const art = artOf(faction, key);
  const sheet = buildingSheet(faction, key, team, key === 'wall' || key === 'farm' ? links : 0);
  const stages = BUILDING_STAGES(key);
  const root = new THREE.Group();
  const body = spriteMesh(sheet);
  const S = art.size; // tiles
  const half = S; // world units from centre to south edge (TILE = 2)
  body.position.set(0, half + (sheet.ay - sheet.fh / 2) / PPU, half);
  root.add(body);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, art.top / PPU * 0.8, 0);
  root.add(muzzle);
  const emitters = art.emitters.map((e) => {
    const o = new THREE.Object3D();
    // pixel coords (x right, y up, z south, origin at footprint centre)
    o.position.set(e.p[0] / PPU, (e.p[1] - e.p[2]) / PPU + half, half + 0.01);
    root.add(o);
    return { obj: o, kind: e.kind };
  });
  // a soft cast shadow and a contact shadow (pixel/lighting.ts); windows and forges glow at night
  const shadow = key !== 'oilpatch' && key !== 'oilrig' ? castShadow(sheet.canvas, sheet.cols - 1, sheet.fw, sheet.fh, body) : null;
  if (shadow) root.add(shadow);
  const glow = buildingGlow(faction, key, links, body, sheet.fw, sheet.fh);
  if (glow) root.add(glow.mesh);
  root.userData.lights = glow?.lights;
  const mat = body.material as THREE.MeshBasicMaterial;
  const baseMap = mat.map!;
  let workT = 0;
  return {
    root,
    body,
    height: art.top / PPU,
    muzzle,
    emitters,
    animate(dt: number, a: Anim) {
      root.rotation.set(0, 0, 0);
      if (a.work >= 0 && false) {
        workT += dt * 5;
        void workT;
      }
    },
    setStage(st: Stage) {
      const i = Math.max(0, stages.indexOf(st));
      setCell(body, sheet, i, 0);
      if (glow) glow.mesh.visible = st === 'built';
      // (the shadow is the finished building's: a building site cast it over empty ground)
      if (shadow) shadow.visible = st === 'built';
    },
    setTint(k: number) {
      // damage shows as opaque soot dithered over the art, not a muddy tint
      const stage = k >= 1 ? 0 : k > 0.85 ? 1 : 2;
      mat.map = stage ? sootTexture(sheet, stage) : baseMap;
      mat.map.offset.copy(baseMap.offset);
      mat.map.repeat.copy(baseMap.repeat);
      mat.needsUpdate = true;
    },
  };
}

/** Portrait for the HUD: the unit's south-facing idle frame (or building art), scaled up. */
export function portraitCanvas(kind: 'unit' | 'building', key: string, f: Faction, team: number): HTMLCanvasElement {
  const pix = kind === 'unit' ? unitFrames(f, key as UnitKey, team).frames[0][0] : buildingFrames(f, key as BuildingKey, team).slice(-1)[0];
  return pix.toCanvas(team);
}

export const INK = P.ink;

const objTex = new Map<string, THREE.Texture>();
/** A flat sprite quad cut from a MiniWorld sheet (projectiles, small props). */
export function objectSprite(name: string, x: number, y: number, w = 16, h = 16, frames = 1): THREE.Mesh {
  const key = `${name}:${x}:${y}:${w}:${h}:${frames}`;
  let t = objTex.get(key);
  if (!t) {
    const strip = crop(mwSheet(name), x, y, w * frames, h);
    t = makeTexture(strip.toCanvas());
    objTex.set(key, t);
  }
  const tex = t.clone();
  tex.repeat.set(1 / frames, 1);
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, transparent: true, depthTest: false, depthWrite: false });
  const m = new THREE.Mesh(quad, mat);
  m.scale.set(w / PPU, h / PPU, 1);
  m.renderOrder = 25;
  m.userData.frames = frames;
  return m;
}

/** Show frame i of an objectSprite strip. */
export function objectFrame(m: THREE.Mesh, i: number) {
  const n = m.userData.frames as number;
  ((m.material as THREE.MeshBasicMaterial).map as THREE.Texture).offset.x = (Math.floor(i) % n) / n;
}

let puffTex: THREE.Texture | null = null;
const PUFF_N = 6,
  PUFF_S = 24;
/**
 * Six frames of a rising smoke billow (24×24): a cauliflower of five lobes that grows
 * frame to frame, lit from the upper left (white crown, grey body, dark underside),
 * then frays from its rim inward in random 2×2 tufts as it thins.
 */
let fireGlowTex: THREE.Texture | null = null;
/**
 * Firelight on the ground: a 48×24 ellipse of warm light in three Bayer-dithered rings, drawn
 * with additive blending so the grass, dirt and walls under a fire actually brighten.
 */
export function fireGlowSprite(): THREE.Mesh {
  if (!fireGlowTex) {
    const W = 48,
      H = 24;
    const p = new Pix(W, H);
    const bay = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const d = Math.hypot((x + 0.5 - W / 2) / (W / 2), (y + 0.5 - H / 2) / (H / 2));
        if (d >= 1) continue;
        const b = (bay[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        const k = 1 - d;
        // inner core solid, mid ring dithered, rim sparse
        if (k > 0.55 || (k > 0.28 && b < 0.6) || b < k * 1.6) p.set(x, y, k > 0.6 ? 0x341006 : k > 0.32 ? 0x220a04 : 0x140602);
      }
    fireGlowTex = makeTexture(p.toCanvas());
  }
  const mat = new THREE.MeshBasicMaterial({ map: fireGlowTex, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const m = new THREE.Mesh(quad, mat);
  m.scale.set(48 / PPU, 24 / PPU, 1);
  m.renderOrder = 0;
  return m;
}

let wakeTex: THREE.Texture | null = null;
/** A small patch of churned white water left behind a moving ship. */
export function wakeSprite(): THREE.Mesh {
  if (!wakeTex) {
    const p = new Pix(12, 6);
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 12; x++) {
        const d = Math.hypot((x + 0.5 - 6) / 6, (y + 0.5 - 3) / 3);
        const h = Math.sin(x * 91.7 + y * 47.3) * 43758.5453;
        if (d < 1 && h - Math.floor(h) < 0.7 - d * 0.4) p.set(x, y, d < 0.5 ? 0xf2f6ee : 0xb4d4dc);
      }
    wakeTex = makeTexture(p.toCanvas());
  }
  const mat = new THREE.MeshBasicMaterial({ map: wakeTex, transparent: true, depthTest: false, depthWrite: false });
  const m = new THREE.Mesh(quad, mat);
  m.scale.set(12 / PPU, 6 / PPU, 1);
  m.renderOrder = -1;
  return m;
}

export function puffSprite(dark = false): THREE.Mesh {
  if (!puffTex) {
    const strip = new Pix(PUFF_S * PUFF_N, PUFF_S);
    const hash = (n: number) => {
      const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const thin = [0, 0, 0.2, 0.42, 0.68, 0.95];
    for (let f = 0; f < PUFF_N; f++) {
      const ox = f * PUFF_S,
        cx = ox + 12,
        cy = 13;
      const r = 3 + f * 1.45;
      const lobes: [number, number, number][] = [[0, 0, r * 0.62]];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + hash(i + 3) * 0.9;
        const d = r * (0.42 + hash(i + 11) * 0.18);
        // lobes sit a little higher than they hang: billows roll upward
        lobes.push([Math.cos(a) * d, Math.sin(a) * d * 0.8 - r * 0.1, r * (0.4 + hash(i + 7) * 0.22)]);
      }
      const layer = (dx: number, dy: number, k: number, c: number | ((x: number, y: number) => number | null)) => {
        for (const [lx, ly, lr] of lobes) strip.ellipse(cx + lx + dx, cy + ly + dy, lr * k + 0.3, lr * k * 0.9 + 0.3, c);
      };
      // no dark outline (that read as rubble): a dithered warm-grey fringe softens the edge,
      // a mid-grey underside gives volume, and the lit side climbs to near-white
      layer(0, 0, 1, (x, y) => ((x + y) & 1 ? 0xa29d94 : null)); // soft fringe
      layer(0.4, 0.5, 0.88, 0x8e8a82); // shaded underside
      layer(-0.5, -0.6, 0.8, 0xb0aba2); // body
      layer(-1.1, -1.3, 0.56, 0xccc8c0); // lit side
      layer(-1.5, -1.8, 0.28, 0xe6e3dc); // crown highlights
      const t = thin[f];
      if (t > 0)
        for (let y = 0; y < PUFF_S; y++)
          for (let x = ox; x < ox + PUFF_S; x++) {
            const d = Math.hypot(x - cx, (y - cy) * 1.1) / (r + 1);
            // random 2×2 tufts, eroding only from the rim inward: no ordered pattern
            const b = hash(((y >> 1) * 31 + ((x - ox) >> 1)) * 7 + f * 101);
            if (b < t * d * d * 2.2) strip.clear(x, y);
          }
    }
    puffTex = makeTexture(strip.toCanvas());
  }
  const tex = puffTex.clone();
  tex.repeat.set(1 / PUFF_N, 1);
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.05, transparent: true, depthTest: false, depthWrite: false, color: dark ? 0x74706c : 0xc4c4c4 });
  const m = new THREE.Mesh(quad, mat);
  m.scale.set(PUFF_S / PPU, PUFF_S / PPU, 1);
  m.renderOrder = 11;
  m.userData.frames = PUFF_N;
  return m;
}

let boomTex: THREE.Texture | null = null;
/** Five 32×32 frames of a blast (flash → fireball → smoke ring → drifting smoke). */
export function explosionSprite(): THREE.Mesh {
  if (!boomTex) boomTex = makeTexture(explosionStrip().toCanvas());
  const tex = boomTex.clone();
  tex.repeat.set(1 / 5, 1);
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, transparent: true, depthTest: false, depthWrite: false });
  const m = new THREE.Mesh(quad, mat);
  m.scale.set(32 / PPU, 32 / PPU, 1);
  m.renderOrder = 25;
  m.userData.frames = 5;
  return m;
}

let flameTex: THREE.Texture | null = null;
/** Four frames of a licking flame (16×24): red rim, orange body, yellow-white core; the tip sways. */
export function flameSprite(big = false): THREE.Mesh {
  if (!flameTex) {
    const W = 16,
      H = 24;
    const strip = new Pix(W * 4, H);
    const sway = [0, -2, 1, 2];
    const tall = [20, 18, 21, 19];
    const layers: [number, number][] = [
      [1, 0x7a2424],
      [0.8, 0xc04a2a],
      [0.6, 0xe08a3a],
      [0.4, 0xe8c560],
      [0.2, 0xf4e4a0],
      [0.1, 0xfffbe8], // white-hot core
    ];
    // each frame is a main tongue plus two smaller side tongues of changing height and lean,
    // drawn layer by layer across all three so they merge into one fire, not a single stamp
    const side: [number, number, number, number][][] = [
      [[4, 0.55, -1, 0.55], [12, 0.45, 1, 0.5]],
      [[4, 0.42, -2, 0.5], [11, 0.62, 2, 0.55]],
      [[5, 0.6, 0, 0.55], [12, 0.4, 1, 0.45]],
      [[4, 0.5, -1, 0.5], [12, 0.58, 2, 0.55]],
    ];
    for (let f = 0; f < 4; f++) {
      const ox = f * W;
      const base = H - 1;
      const tongues: [number, number, number, number][] = [[8, 1, sway[f], 1], ...side[f]];
      layers.forEach(([k, col], li) => {
        for (const [tx, hf, sw, wf] of tongues) {
          if (wf < 1 && li >= 4) continue; // side tongues have no white-hot core
          const w = (6.5 * k + 0.5) * wf,
            h = tall[f] * hf * (0.35 + 0.65 * k);
          const cx = ox + tx;
          // teardrop: round belly at the bottom, tip leaning with the sway
          strip.poly(
            [
              [cx - w, base - h * 0.28],
              [cx - w * 0.6, base - h * 0.62],
              [cx + sw * k, base - h],
              [cx + w * 0.6, base - h * 0.6],
              [cx + w, base - h * 0.28],
            ],
            col,
          );
          strip.ellipse(cx, base - h * 0.25, w, h * 0.26, col);
        }
      });
      // loose sparks and embers above the tips
      strip.set(ox + 8 + sway[f] * 2, H - tall[f] - 3, 0xe8c560);
      strip.set(ox + 6 - sway[f], H - tall[f] - 1, 0xe08a3a);
      strip.set(ox + 3 + (f % 2), H - Math.round(tall[f] * 0.6) - 2, 0xe08a3a);
      strip.set(ox + 12 - (f % 2), H - Math.round(tall[f] * 0.7) - 3, 0xe8c560);
    }
    flameTex = makeTexture(strip.toCanvas());
  }
  const tex = flameTex.clone();
  tex.repeat.set(1 / 4, 1);
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, transparent: true, depthTest: false, depthWrite: false });
  const m = new THREE.Mesh(quad, mat);
  const k = big ? 1.3 : 1;
  m.scale.set((16 / PPU) * k, (24 / PPU) * k, 1);
  m.renderOrder = 12;
  m.userData.frames = 4;
  return m;
}
