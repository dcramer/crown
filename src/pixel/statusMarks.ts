/**
 * The marks a status leaves on a unit, one atlas and two instanced draws for every unit on screen
 * (render/statusLook.ts says which, pixel/unitBatch.ts writes them as it writes the bodies):
 * - at the feet, depth-tested with the bodies and just in front of the unit's own: the crust of ice a Frozen
 *   unit stands in, the Thornwild's roots wound up its legs, a haste's streaks at its heels;
 * - over the head, over everything: a stun's ring of stars, a rout's or a stampede's sweat of panic.
 * View only: nothing here is read by the sim.
 */
import * as THREE from 'three';
import { Pix, hash2, rng } from './Pix';
import { PPU } from '../render/Renderer';
import { QuadBatch } from '../render/QuadBatch';
import type { UnitSprite } from './unitBatch';

export const enum Feet {
  None,
  Ice,
  Roots,
  Haste,
  HasteRime,
}
export const enum Head {
  None,
  Daze,
  Panic,
}

type Cell = readonly [number, number, number, number];
/** Feet marks come in three widths, by the sprite's frame: infantry, riders and beasts, the great ones. */
const SIZES = [
  [22, 15],
  [30, 17],
  [44, 22],
] as const;
export const sizeOf = (fw: number) => (fw < 34 ? 0 : fw < 50 ? 1 : 2);

const AW = 256,
  AH = 128;
let atlas: Pix | null = null;
/** [kind][size][frame], and [kind][frame] over the head. */
const FEET: Cell[][][] = [];
const HEAD: Cell[][] = [];

// ice: deep blue ink, a shadowed face, the lit face, frost, glint (cool and pale: the grade's ice, not the team's cyan)
const ICE = { ink: 0x1c3048, dark: 0x4c7898, mid: 0x86b8d4, lit: 0xc4e4f2, frost: 0xeaf6fb };
// the Thornwild's root: bark, its lit side, and the moss on it (ART-BIBLE: tan and moss, never a side's green)
const ROOT = { ink: 0x21180f, dark: 0x4e3a24, mid: 0x86663e, lit: 0xc29a5e, moss: 0x9aa656, dry: 0xa89676 };

function iceCrust(w: number, h: number, frame: number, seed: number): Pix {
  const p = new Pix(w, h);
  const r = rng(seed);
  // grown in (frame 0) the crust stands under half as tall; cracking (frame 2) it is split by dark seams
  const k = frame === 0 ? 0.45 : 1;
  // a few chunky shards, the tallest in the middle, leaning out from it: a block of ice, not a fence
  const n = Math.max(3, Math.round(w / 7));
  const tips: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const cx = 3 + ((w - 6) * (i + 0.5)) / n + (r() - 0.5) * 2;
    const mid = 1 - Math.abs(cx - w / 2) / (w / 2);
    const top = h - 3 - (h - 4) * k * (0.35 + 0.65 * mid) * (0.7 + 0.3 * r());
    const tx = cx + ((cx - w / 2) / (w / 2)) * 2.5 * k;
    const half = 2.4 + r() * 1.4;
    // two faces: lit toward the top-left, shadowed toward the right
    p.poly(
      [
        [cx - half, h - 2],
        [tx, top],
        [cx + half, h - 2],
      ],
      (x) => (x < tx - 0.5 ? ICE.lit : ICE.mid),
    );
    tips.push([Math.round(tx - 0.5), Math.ceil(top)]);
  }
  // the frozen mound they rise from, frost on its crown
  p.ellipse(w / 2, h - 3, w / 2 - 1, 2.8 * Math.max(0.75, k), (x, y, nx, ny) => (ny < -0.35 ? ICE.frost : nx < -0.1 ? ICE.lit : ICE.mid));
  for (const [x, y] of tips) {
    p.set(x, y, ICE.frost);
    p.set(x, y + 1, ICE.frost);
  }
  if (frame === 2) {
    // seams: the crust is going
    for (let i = 0; i < n; i++) {
      const x0 = Math.round(3 + ((w - 6) * (i + 0.25)) / n);
      for (let y = h - 2; y > 1; y--) {
        const x = x0 + ((y >> 1) & 1);
        if (p.has(x, y) && hash2(x, y, seed) < 0.85) p.set(x, y, ICE.dark);
      }
    }
  }
  p.outline(ICE.ink);
  // the shadowed underside
  for (let x = 0; x < w; x++)
    for (let y = h - 1; y >= 0; y--) {
      if (!p.has(x, y)) continue;
      if (p.col(x, y) !== ICE.ink) p.set(x, y, ICE.dark);
      break;
    }
  return p;
}

function roots(w: number, h: number, frame: number, seed: number): Pix {
  const p = new Pix(w, h);
  const r = rng(seed);
  // grown in (frame 0) they reach half way; withering (frame 2) the bark goes dry and the moss with it
  const k = frame === 0 ? 0.5 : 1;
  const [lit, mid] = frame === 2 ? [ROOT.dry, ROOT.mid] : [ROOT.lit, ROOT.mid];
  const n = Math.max(3, Math.round(w / 6));
  // roots up out of the ground winding round the legs, crossing each other: a cage of bark, thorns on it
  for (let i = 0; i < n; i++) {
    const x0 = 3 + ((w - 6) * (i + 0.5)) / n;
    const A = 2.5 + r() * 1.5,
      ph = r() * Math.PI * 2,
      turns = 0.8 + r() * 0.4;
    const top = 1 + (h - 3) * (1 - k) + r() * 2;
    for (let y = h - 2; y >= top; y--) {
      const t = (h - 2 - y) / (h - 2);
      const x = Math.round(x0 + A * Math.sin(ph + t * Math.PI * 2 * turns) * (0.4 + 0.6 * t));
      p.set(x, y, lit);
      p.set(x + 1, y, mid);
      if (t < 0.4) p.set(x + 2, y, ROOT.dark);
      if (hash2(x, y, seed + i) < 0.12) p.set(x - 1, y - 1, lit);
    }
  }
  p.ellipse(w / 2, h - 2, w / 2 - 2, 1.5, (x) => (hash2(x, 0, seed) < 0.3 && frame !== 2 ? ROOT.moss : ROOT.dark));
  if (frame !== 2) for (let i = 0; i < n; i++) p.set(Math.round(4 + ((w - 8) * i) / n), Math.round(h * 0.55 + r() * 2), ROOT.moss);
  p.outline(ROOT.ink);
  return p;
}

/** A ring of three stars round the head, turning: four frames. */
function daze(frame: number): Pix {
  const w = 17,
    h = 7;
  const p = new Pix(w, h);
  // the ring's far side, faint
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    if (Math.sin(a) < 0) p.set(Math.round(8 + Math.cos(a) * 7), Math.round(3 + Math.sin(a) * 2.2), 0x8a8064);
  }
  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * Math.PI * 2 + (frame / 4) * ((Math.PI * 2) / 3);
    const x = Math.round(8 + Math.cos(a) * 7),
      y = Math.round(3 + Math.sin(a) * 2.2);
    const c = Math.sin(a) > 0 ? 0xfff4b8 : 0xd8c47a;
    p.set(x, y, c);
    p.set(x - 1, y, c);
    p.set(x + 1, y, c);
    p.set(x, y - 1, c);
    p.set(x, y + 1, c);
    p.set(x, y, 0xffffff);
  }
  p.outline(0x241e14);
  return p;
}

/** Two beads of cold sweat flicking off the head: two frames. */
function panic(frame: number): Pix {
  const p = new Pix(15, 8);
  const drop = (x: number, y: number) => {
    p.set(x, y, 0xe8f0f4);
    p.set(x, y + 1, 0xb8cad6);
    p.set(x, y + 2, 0xb8cad6);
    p.set(x - 1, y + 2, 0xe8f0f4);
    p.set(x + 1, y + 2, 0x8aa0b0);
  };
  if (frame === 0) {
    drop(2, 2);
    drop(12, 1);
  } else {
    drop(1, 4);
    drop(13, 3);
  }
  p.outline(0x1a2028);
  return p;
}

/** Streaks at the heels of a hastened unit, two frames; gold for a Pedlar's scroll, rime-pale for a Speaker's slap. */
function haste(w: number, frame: number, rime: boolean): Pix {
  const p = new Pix(w, 7);
  const [a, b] = rime ? [0xdfeef6, 0x8fb0c4] : [0xf2dc8c, 0xb08a3c];
  const rows = [1, 3, 5];
  rows.forEach((y, i) => {
    const len = Math.round(w * (0.35 + 0.15 * ((i + frame) % 3)));
    const x0 = Math.round(w * 0.15 * ((i + frame * 2) % 3));
    for (let x = x0; x < Math.min(w, x0 + len); x++) p.set(x, y, x < x0 + len * 0.4 ? b : a);
  });
  return p;
}

function build() {
  const a = new Pix(AW, AH);
  let x = 0,
    y = 0,
    rowH = 0;
  const place = (p: Pix): Cell => {
    if (x + p.w > AW) {
      x = 0;
      y += rowH + 1;
      rowH = 0;
    }
    a.blit(p, x, y);
    const c: Cell = [x, y, p.w, p.h];
    x += p.w + 1;
    rowH = Math.max(rowH, p.h);
    return c;
  };
  FEET[Feet.Ice] = SIZES.map(([w, h], s) => [0, 1, 2].map((f) => place(iceCrust(w, h, f, 11 + s))));
  // (roots to the knees: up to the waist they hid the soldier they held)
  FEET[Feet.Roots] = SIZES.map(([w, h], s) => [0, 1, 2].map((f) => place(roots(w, h - 4, f, 23 + s))));
  FEET[Feet.Haste] = SIZES.map(([w]) => [0, 1].map((f) => place(haste(Math.round(w * 0.6), f, false))));
  FEET[Feet.HasteRime] = SIZES.map(([w]) => [0, 1].map((f) => place(haste(Math.round(w * 0.6), f, true))));
  HEAD[Head.Daze] = [0, 1, 2, 3].map((f) => place(daze(f)));
  HEAD[Head.Panic] = [0, 1].map((f) => place(panic(f)));
  return a;
}

const VERT = /* glsl */ `
attribute vec4 aPos;  // x, y, z of the quad's foot (centred); flip (1 or -1)
attribute vec4 aCell; // u0, v0, u1, v1
attribute vec2 aSize; // w, h (world units)
varying vec2 vUv;
void main() {
  gl_Position = projectionMatrix * viewMatrix * vec4(aPos.xyz + vec3(position.x * aSize.x * aPos.w, (position.y + 0.5) * aSize.y, 0.0), 1.0);
  vUv = mix(aCell.xy, aCell.zw, uv);
}`;
const FRAG = /* glsl */ `
uniform sampler2D map;
uniform float uNightW;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.5) discard;
  // after dark a step brighter, as the living bodies are lifted (unitBatch.ts), so ice and stars read in the dark
  gl_FragColor = vec4(min(c.rgb * (1.0 + 0.35 * uNightW), vec3(1.0)), 1.0);
}`;

/** The two draws: marks at the feet among the bodies, and over the heads above everything. */
export class StatusMarks {
  private feet: QuadBatch;
  private head: QuadBatch;
  constructor(scene: THREE.Scene, night: { value: number }) {
    atlas ??= build();
    const tex = new THREE.CanvasTexture(atlas.toCanvas());
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.NoColorSpace;
    const mat = (over: boolean) => {
      const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { map: { value: tex }, uNightW: night }, transparent: true, depthTest: !over, depthWrite: false });
      // alpha 0 into the frame, as the living bodies write: the screen grade takes them through the night as a unit
      m.blending = THREE.CustomBlending;
      m.blendSrcAlpha = THREE.ZeroFactor;
      m.blendDstAlpha = THREE.ZeroFactor;
      return m;
    };
    const layout: [string, number][] = [
      ['aPos', 4],
      ['aCell', 4],
      ['aSize', 2],
    ];
    this.feet = new QuadBatch(scene, mat(false), layout);
    this.head = new QuadBatch(scene, mat(true), layout);
    // the feet after the bodies, so their depth is there to sort against; the heads with the flyers' marks
    this.feet.mesh.renderOrder = 1.5;
    this.head.mesh.renderOrder = 31;
  }
  /** The batches, to begin and finish with the bodies' (pixel/unitBatch.ts). */
  get batches() {
    return [this.feet, this.head];
  }

  /** This sprite's marks, at its drawn root (x, y, z). */
  put(s: UnitSprite, x: number, y: number, z: number) {
    if (s.feet) {
      const set = FEET[s.feet][sizeOf(s.sheet.fw)];
      // (a touch in front of its own body, so it stands over the feet and still behind whoever is in front)
      this.quad(this.feet, set[s.feetF % set.length], x + (s.feet >= Feet.Haste ? s.flip * -0.45 * (s.baseW / PPU) : 0), y - 0.12, z + 0.04, s.flip);
    }
    if (s.head) {
      const set = HEAD[s.head];
      this.quad(this.head, set[s.headF % set.length], x, y + s.headY, z, 1);
    }
  }

  private quad(b: QuadBatch, c: Cell, x: number, y: number, z: number, flip: number) {
    const o = b.next() * 10,
      d = b.d;
    const [cx, cy, cw, ch] = c;
    d[o] = Math.round((x - (cw % 2) / (2 * PPU)) * PPU) / PPU;
    d[o + 1] = Math.round(y * PPU) / PPU;
    d[o + 2] = z;
    d[o + 3] = flip < 0 ? -1 : 1;
    // the texture is flipped (canvas rows run down, v runs up): v0 is the cell's bottom edge
    d[o + 4] = cx / AW;
    d[o + 5] = 1 - (cy + ch) / AH;
    d[o + 6] = (cx + cw) / AW;
    d[o + 7] = 1 - cy / AH;
    d[o + 8] = cw / PPU;
    d[o + 9] = ch / PPU;
  }
}
