/**
 * Building light and shade, baked once per sprite:
 *
 * - a glow layer: lit windows, forge mouths and magic in the raw art (weathering greys lamplight
 *   into timber, so it is found before that), plus some dark panes that light up after dusk, each
 *   with a dim halo. It is drawn additively and fades in with the night (GLOW);
 * - light points in front of each glow, which Weather paints into the night light map;
 * - a soft cast shadow sheared from the silhouette, densest at the foot, and a contact shadow
 *   where the walls meet the ground.
 */
import * as THREE from 'three';
import type { BuildingKey, Faction, Make } from '../core/defs';
import { BUILDINGS } from '../core/defs';
import { Pix, hash2, isTeam } from './Pix';
import { heroFor } from './hero';
import { WILD_HERO } from './hero/wild';
import { MOONGLOW, MOON_HEART } from './elms/kit';
import { LEY_GLOW, LEY_LIGHT } from './councilKit';
import { RIME_HERO } from './hero/rime';
import { RIME_LIGHT } from './rimeKit';
import { COIN_HERO } from './hero/coin';
import { farmSprite } from './hero/farms';
import { empireArt } from './hero/empire';
import { HEARTH_DARK } from './hero/horn';
import { AETHER, FLAME } from './hero/gags';
import { bayer } from './palette';
import { PPU } from '../render/Renderer';
import { FOW_FOOT, fowUniforms } from '../render/FogView';
import { genBuilding } from './genArt';

/** 0 by day … 1 at night: one uniform shared by every building's glow layer. */
export const GLOW = { value: 0 };
/** How strong cast shadows are: full by day, faint under the moon. */
export const SHADE = { value: 1 };

/** A light in front of a glowing window or forge: offset from the footprint centre in world units. */
export interface BuildingLight {
  x: number;
  z: number;
  /** 0..1 */
  k: number;
  /** Its colour at full strength (0xRRGGBB, brightest channel 255); torchlight when absent. */
  c?: number;
}

/** Night light's colour when nothing says otherwise: amber torchlight. */
export const TORCH = 0xffcc8c;
/**
 * The Night Elms' moonlight (their MOON ramp, pale): they keep no fire, and their halls threw an amber pool. Silver, a
 * breath cool: lavender, carried by every soldier, lit a night army the Rimeswarm's violet.
 */
const ELMS_LIGHT = 0xf0f2ff;
/**
 * A people's own night light, thrown round its buildings and carried by its soldiers (render/Sky.ts); the rest carry
 * torchlight. Any people may add one: the light map holds a colour, at no cost per light.
 */
export const NIGHT_LIGHT: Partial<Record<Make, number>> = { well: LEY_LIGHT, rime: RIME_LIGHT, wild: ELMS_LIGHT };
/** Peoples whose magic throws its own colour on the ground at night, not torchlight. */
const TINTED = new Set<Faction>(['well', 'wild', 'rime', 'horn']);

/**
 * The colour a glow throws: its mean, scaled to full strength and half-way to white, so magic tints the ground
 * without dyeing it (at its own full saturation a Gnash crystal flooded its yard acid green and a Rime throat violet).
 */
function lightOf(r: number, g: number, b: number): number {
  const m = Math.max(r, g, b, 1);
  const ch = (v: number) => Math.round(255 * Math.max(0, 1 - (1 - v / m) * 0.5));
  return (ch(r) << 16) | (ch(g) << 8) | ch(b);
}

const hsv = (c: number): [number, number, number] => {
  const r = ((c >> 16) & 255) / 255,
    g = ((c >> 8) & 255) / 255,
    b = (c & 255) / 255;
  const mx = Math.max(r, g, b),
    d = mx - Math.min(r, g, b);
  let h = 0;
  if (d > 1e-6) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(((h / 6) % 1) + 1) % 1, mx ? d / mx : 0, mx];
};

const WARM = 1,
  PANE = 2,
  MAGIC = 3,
  HEARTH = 4,
  WISP = 5;
/** The hero art's lamplight (also its gold, told apart by shape below), its pale window glint, the Thornwild's hearth. */
const LAMP = new Set<number>([0xe8c560, 0xfff0b0, 0xe0a048, ...FLAME]);
/** Bone white is a flame's or forge's core only where it touches lamplight. */
const CORE = 0xf4f4f4;
/** The Thornwild's wisp-lantern glass, wild and team-painted (hero/wild.ts wisp()). */
const WISP_GLASS = new Set([0x9ec070, 0xd4ec9a, 0xff00f3, 0xff00f5]);
function classify(v: number, f: Faction, k: BuildingKey): number {
  if (!v) return 0;
  const c = v & 0xffffff;
  if (f === 'wild' && WISP_GLASS.has(c)) return WISP;
  // the Night Elms' moonlight is too pale for the MAGIC band below (ART-BIBLE production fix 5)
  if (f === 'wild' && MOONGLOW.includes(c)) return MAGIC;
  // the Council's ley light sits under the band's saturation or value (ART-BIBLE §4 production fix)
  if (f === 'well' && LEY_GLOW.has(c)) return MAGIC;
  if (isTeam(c)) return 0;
  // a mine's gold is ore, not lamplight
  if (LAMP.has(c)) return (k === 'goldmine' || k === 'mineworks') && c === 0xe8c560 ? 0 : WARM;
  if (c === 0x3a3a52 || c === 0x5a5a78) return PANE;
  if (c === HEARTH_DARK) return HEARTH;
  if (c === AETHER) return MAGIC;
  const [h, s, l] = hsv(c);
  // (the Lionguard's greens are hedges and crops: magic is the Tuskborn's and the Thornwild's)
  if (l >= 0.75 && s >= 0.45 && (h >= 0.7 && h <= 0.9 || (h >= 0.25 && h <= 0.46 && f !== 'crown' && k !== 'farm'))) return MAGIC;
  return 0;
}

/** The building's art before weathering, where its lamplight is still lamplight. */
function rawArt(f: Faction, k: BuildingKey, links: number): Pix | null {
  if (k === 'wall') return null;
  // the Empire's art in the side's Age (the Age in the high bits of links, as paintMW reads it)
  if (f === 'crown') return empireArt(k, 'built', links >> 4, links & 15) ?? heroFor(f, k)?.draw() ?? null;
  const wild = f === 'wild' ? WILD_HERO[k] : f === 'rime' ? RIME_HERO[k] : f === 'coin' ? COIN_HERO[k] : undefined;
  if (wild) return wild.draw();
  // (the Gnash beat Power Drums, drawn per plot by heroFor)
  if (k === 'farm' && f !== 'horn') return farmSprite(f, links);
  return heroFor(f, k, links)?.draw() ?? null;
}

const add = (a: number, k: number) => {
  const ch = (s: number) => Math.min(255, Math.round(((a >> s) & 255) * k));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

interface Lit {
  glow: Pix | null;
  lights: BuildingLight[];
}
const litCache = new Map<string, Lit>();

/** Glow layer and light points for a building's built frame (`fw`×`fh`, the sheet's frame size; the glow at the art's own density). */
function litOf(f: Faction, k: BuildingKey, links: number, fw: number, fh: number): Lit {
  const key = `${f}${k}${links}`;
  let lit = litCache.get(key);
  if (lit) return lit;
  lit = { glow: null, lights: [] };
  litCache.set(key, lit);
  // (the generated look at 2× keeps our layout but not our palette, so its lamps and fires are found in our own art:
  // the pools are ours as they were, and the glow is ours doubled, its cores kept only where the gen look is lit there)
  const raw = rawArt(f, k, links);
  if (!raw || raw.w !== fw || raw.h !== fh) return lit;
  const own = scan(raw, f, k, lit);
  if (!own) return lit;
  const gen = genBuilding(f, k, links);
  // (at the gen look's own density, 2 or 4)
  const s = gen ? gen.w / fw : 0;
  if (!gen || (s !== 2 && s !== 4) || gen.h !== fh * s) {
    for (let i = 0; i < own.px.length; i++) if (own.px[i]) own.px[i] = 0x1000000 | (own.px[i] & 0xffffff);
    return (lit.glow = own), lit;
  }
  const glow = new Pix(gen.w, gen.h);
  for (let y = 0; y < gen.h; y++)
    for (let x = 0; x < gen.w; x++) {
      const g = own.px[((y / s) | 0) * fw + ((x / s) | 0)];
      if (!g) continue;
      const halo = g & 0x2000000,
        v = gen.px[y * gen.w + x];
      if (!halo && (!v || hsv(v & 0xffffff)[2] < 0.45)) continue;
      glow.px[y * gen.w + x] = g;
    }
  for (let i = 0; i < glow.px.length; i++) if (glow.px[i]) glow.px[i] = 0x1000000 | (glow.px[i] & 0xffffff);
  lit.glow = glow;
  return lit;
}

/** A building's own art scanned for what shines: its light points pushed onto `lit`, and its glow (halo pixels flagged 0x2000000), or null when nothing does. */
function scan(raw: Pix, f: Faction, k: BuildingKey, lit: Lit): Pix | null {
  const w = raw.w,
    h = raw.h;
  const cls = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) cls[i] = classify(raw.px[i], f, k);
  for (let i = 0; i < w * h; i++) {
    if ((raw.px[i] & 0xffffff) !== CORE) continue;
    const x = i % w;
    if ((x > 0 && cls[i - 1] === WARM) || (x < w - 1 && cls[i + 1] === WARM) || cls[i - w] === WARM || cls[i + w] === WARM) cls[i] = WARM;
  }
  const glow = new Pix(w, h);
  const seen = new Uint8Array(w * h);
  const S = BUILDINGS[k].size * 16;
  const halo: [number, number, number][] = [];
  for (let i = 0; i < w * h; i++) {
    if (!cls[i] || seen[i]) continue;
    const kind = cls[i];
    const comp: number[] = [];
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const j = stack.pop()!;
      comp.push(j);
      const x = j % w,
        y = (j / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx,
          ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = ny * w + nx;
        if (!seen[n] && cls[n] === kind) {
          seen[n] = 1;
          stack.push(n);
        }
      }
    }
    let x0 = w,
      x1 = 0,
      y0 = h,
      y1 = 0,
      sx = 0,
      sy = 0,
      cr = 0,
      cg = 0,
      cb = 0,
      hot = false;
    for (const j of comp) {
      const x = j % w,
        y = (j / w) | 0;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      sx += x;
      sy += y;
      cr += (raw.px[j] >> 16) & 255;
      cg += (raw.px[j] >> 8) & 255;
      cb += raw.px[j] & 255;
      if (kind === WARM && (raw.px[j] & 0xffffff) === CORE) hot = true;
    }
    const n = comp.length,
      bw = x1 - x0 + 1,
      bh = y1 - y0 + 1;
    // gold trim is the same colour as lamplight: a window is a filled block, a forge or flame has a white core
    // (and window-sized: ripe wheat and haystacks share the colour, and glowed like lamps at night)
    if (kind === WARM && !hot && (n < 3 || bw < 2 || bh < 2 || n < bw * bh * 0.5 || n > 14 || bw > 5 || bh > 6)) continue;
    if (kind === PANE && (n < 4 || hash2(x0, y0, k.length) > 0.6)) continue;
    if (kind === MAGIC && n < 2) continue;
    if (kind === WISP && n > 9) continue;
    for (const j of comp) {
      const c = raw.px[j] & 0xffffff;
      // a doorway glows from the hearth behind it: brightest at the floor, fading up into the dark
      const t = (((j / w) | 0) - y0) / bh;
      glow.px[j] =
        0x1000000 |
        (kind === MAGIC
          ? add(c, 0.75)
          : kind === WISP
            ? 0x78a070
            : kind === HEARTH
              ? t > 0.66 ? 0x703c10 : t > 0.33 ? 0x44240a : 0x1e1006
              : kind === PANE
                ? c === 0x5a5a78 ? 0xc88a3c : 0x9a5a1c
                : c === CORE || c === 0xfff0b0 ? 0xffd890 : 0xc8822e);
      halo.push([j, kind, c]);
    }
    // the pool it throws lands on the ground in front of the wall it shines from
    const cx = sx / n,
      cy = sy / n;
    const s = kind === PANE || kind === WISP ? 0.5 : Math.min(1, 0.55 + n / 20);
    // (the Council's ley, the Night Elms' moonlight, the Rimeswarm's and the Gnash's Bitterium throw their own colour; the Elms', the
    // Council's and the Gnash's at half strength (every Council pylon and slot at full laid a mint carpet over its base), since each is a lamp and as torchlight they summed to an amber blaze before a Tree of
    // Strife, and a Tusla Coil's crystal at full strength washed its ground acid green)
    const tinted = kind === MAGIC && TINTED.has(f);
    // (the Elms' pool is their moonlight's lavender heart as it is: the mean of its silver glass, half-way to white, threw
    // a green-white under the grade)
    const c = f === 'wild' ? MOON_HEART : lightOf(cr, cg, cb);
    lit.lights.push({ x: (cx - w / 2) / PPU, z: S / 2 / PPU + 0.8, k: tinted && (f === 'wild' || f === 'horn' || f === 'well') ? s * 0.5 : s, c: tinted ? c : undefined });
    void cy;
  }
  if (!halo.length) return null;
  // a dim halo two pixels out, dithered at its rim: the window lights the wall round it
  const R = 2;
  for (const [j, kind, c] of halo) {
    const x = j % w,
      y = (j / w) | 0;
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R; dx++) {
        const nx = x + dx,
          ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (glow.px[q] && !(glow.px[q] & 0x2000000)) continue;
        const r = Math.max(Math.abs(dx), Math.abs(dy));
        if (r === 2 && ((nx + ny) & 1)) continue;
        // (a doorway's own glow is its halo)
        if (kind === HEARTH) continue;
        const tint = kind === MAGIC ? add(c, r === 1 ? 0.22 : 0.1) : kind === WISP ? (r === 1 ? 0x1c2a1a : 0x0e150c) : r === 1 ? 0x3c1e08 : 0x1c0e04;
        const prev = glow.px[q] & 0xffffff;
        // keep the brighter of two overlapping halos (flagged 0x2000000 so cores stay cores)
        if (!glow.px[q] || hsv(tint)[2] > hsv(prev)[2]) glow.px[q] = 0x3000000 | tint;
      }
  }
  return glow;
}

const quad = new THREE.PlaneGeometry(1, 1);
const glowTex = new Map<Pix, THREE.Texture>();

function texOf(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** The glow layer as a mesh over `body`, or null when the building has nothing that shines. */
export function buildingGlow(f: Faction, k: BuildingKey, links: number, body: THREE.Mesh, fw: number, fh: number): { mesh: THREE.Mesh; lights: BuildingLight[] } | null {
  const lit = litOf(f, k, links, fw, fh);
  if (!lit.glow) return null;
  let t = glowTex.get(lit.glow);
  if (!t) glowTex.set(lit.glow, (t = texOf(lit.glow.toCanvas())));
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: t }, uGlow: GLOW, uFowTex: fowUniforms.uFowTex },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    // (veiled with its building, by its foot: the overlay leaves a self-veiled body's pixels alone)
    vertexShader: `varying vec2 vUv; varying float vFow; ${FOW_FOOT}
      void main(){ vUv = uv; vFow = fowFoot((modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz - vec2(0.0, 1.0)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float uGlow; varying vec2 vUv; varying float vFow;
      void main(){ vec4 c = texture2D(map, vUv); if (c.a < 0.5 || uGlow <= 0.0 || vFow < 0.25) discard; gl_FragColor = vec4(c.rgb * uGlow * (vFow < 0.75 ? 0.5 : 1.0), 1.0); }`,
  });
  const m = new THREE.Mesh(quad, mat);
  m.scale.copy(body.scale);
  m.position.copy(body.position);
  m.position.z += 0.01;
  m.renderOrder = body.renderOrder;
  return { mesh: m, lights: lit.lights };
}

const shadowMaps = new WeakMap<HTMLCanvasElement, Map<number, { tex: THREE.Texture; W: number; H: number; ox: number; L: number; B: number }>>();

/**
 * A building's soft cast shadow, cut from the built frame's silhouette (sheared down-sun, squashed onto
 * the ground, densest at the foot and paler toward its tip), and a contact shadow along the base. Worked
 * out on `canvas`, the art at `d` texels to a world pixel: a generated building's full-detail art, so the
 * shadow's edge is drawn at the art's own pixel, not four times coarser. Found once a sheet and stage and
 * shared by every building drawn from it.
 */
export function castShadow(canvas: HTMLCanvasElement, col: number, fw: number, fh: number, body: THREE.Mesh, d = 1) {
  let byCol = shadowMaps.get(canvas);
  if (!byCol) shadowMaps.set(canvas, (byCol = new Map()));
  let sm = byCol.get(col);
  if (!sm) byCol.set(col, (sm = shadowMap(canvas, col, fw, fh, d)));
  const { tex, W, H, ox, L, B } = sm;
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, uShade: SHADE },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float uShade; varying vec2 vUv;
      void main(){ vec4 c = texture2D(map, vUv); if (c.a <= 0.0) discard; gl_FragColor = vec4(c.rgb, c.a * uShade); }`,
  });
  const m = new THREE.Mesh(quad, mat);
  m.scale.set(W / d / PPU, H / d / PPU, 1);
  m.position.set(body.position.x + (ox - L) / 2 / d / PPU, body.position.y - B / 2 / d / PPU, body.position.z - 0.02);
  m.renderOrder = -3;
  return m;
}

function shadowMap(canvas: HTMLCanvasElement, col: number, fw: number, fh: number, d: number) {
  const id0 = canvas.getContext('2d')!.getImageData(col * fw, 0, fw, fh).data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < fw && y < fh && id0[(y * fw + x) * 4 + 3] > 0;
  let base = 0;
  for (let y = fh - 1; y >= 0 && !base; y--)
    for (let x = 0; x < fw; x++)
      if (solid(x, y)) {
        base = y;
        break;
      }
  const K = 0.55,
    L = 3 * d,
    B = 4 * d;
  const ox = Math.ceil(base * K) + d;
  const W = fw + ox + L,
    H = fh + B;
  // height above the foot of the tallest pixel casting onto each shadow pixel (-1: none)
  const ht = new Float32Array(W * H).fill(-1);
  let top = 1;
  for (let y = 0; y <= base; y++)
    for (let x = 0; x < fw; x++)
      if (solid(x, y)) {
        const hh = base - y;
        const sx = L + x + Math.round(hh * K),
          sy = base - Math.round(hh * 0.3);
        // fill down to the row below so the squash leaves no gaps between rows, and (at full detail) across
        // to the next column, or a thin part cast a dotted line: a row of shadow shifts 1.8 pixels sideways
        for (const yy of [sy, sy + 1]) {
          if (yy > base) continue;
          for (let xx = sx; xx <= sx + (d > 1 ? 1 : 0); xx++) {
            const i = yy * W + xx;
            if (hh > ht[i]) ht[i] = hh;
          }
        }
        top = Math.max(top, hh);
      }
  // each shadow pixel's distance (Chebyshev, in pixels) to the nearest unshadowed one or the edge: two passes
  // in place of a 7×7 search per pixel, which at a generated building's full detail cost seconds
  const R = 3 * d,
    dist = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (ht[i] < 0) continue;
      let v = R + 1;
      if (x > 0) v = Math.min(v, dist[i - 1] + 1);
      else v = 1;
      if (y > 0) {
        v = Math.min(v, dist[i - W] + 1);
        v = Math.min(v, x > 0 ? dist[i - W - 1] + 1 : 1, x < W - 1 ? dist[i - W + 1] + 1 : 1);
      } else v = 1;
      dist[i] = v;
    }
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (ht[i] < 0) continue;
      let v = dist[i];
      v = Math.min(v, x < W - 1 ? dist[i + 1] + 1 : 1);
      if (y < H - 1) v = Math.min(v, dist[i + W] + 1, x < W - 1 ? dist[i + W + 1] + 1 : 1, x > 0 ? dist[i + W - 1] + 1 : 1);
      else v = 1;
      dist[i] = v;
    }
  const a = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (ht[i] < 0) continue;
      // paler toward the tip, and a penumbra three (world) pixels deep wherever the shadow ends, widening
      // with height: a far edge cast from a roof is softer than one at the wall's foot
      // (a one-pixel rim left every shadow a hard flat parallelogram)
      const t = ht[i] / top;
      const edge = Math.min(3, Math.floor((dist[i] - 1) / d));
      a[i] = (0.52 - 0.3 * t) * [0.4, 0.62, 0.82, 1][Math.min(3, edge + Math.round(1 - t))];
    }
  // contact shadow: one (world) row of occlusion where the walls meet the ground, nothing out front (the sun
  // is up-left, so the ground before a south wall is lit; a band fading down from the whole foot read as a
  // drop shadow and floated every building off its yard)
  for (let x = 0; x < fw; x++) {
    let foot = -1;
    for (let y = base; y >= base - 3 * d && foot < 0; y--) if (solid(x, y)) foot = y;
    if (foot < 0) continue;
    for (let r = 1; r <= d && foot + r < H; r++) {
      const i = (foot + r) * W + L + x;
      a[i] = Math.max(a[i], 0.4);
    }
  }
  // two hard steps, a penumbra and a core, with a little dither only where they meet (in eighths
  // the shadow read as a blurred gradient at 3×, not pixel art)
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const id = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = a[y * W + x];
      if (!v) continue;
      // (a narrow dither: at ±0.25 the penumbra was a two-pixel checker band that read as mesh on flat ground)
      // (none at full detail: there the checker is a unit's own pixel, and read as mesh)
      const k = Math.floor(v * 4 + (d > 1 ? 0 : (bayer(x, y) - 0.5) * 0.22));
      if (k <= 0) continue;
      const q = k === 1 ? 0.3 : 0.52;
      const o = (y * W + x) * 4;
      id.data[o] = 0x08;
      id.data[o + 1] = 0x10;
      id.data[o + 2] = 0x16;
      id.data[o + 3] = Math.round(Math.min(0.62, q) * 255);
    }
  ctx.putImageData(id, 0, 0);
  return { tex: texOf(c), W, H, ox, L, B };
}
