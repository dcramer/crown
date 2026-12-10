import * as THREE from 'three';
import { UPU as PPU } from '../render/Renderer';
// (prototype: effects drawn at the units' half scale, UPU; the scale brief, 2026-12-09)
import { QuadBatch } from '../render/QuadBatch';

/** Palettes of five steps (rim, lo, mid, hi, heart) an atlas pixel may name instead of a colour of its own. */
export type Ramp = readonly [number, number, number, number, number];
/**
 * An atlas pixel that takes its colour from the sprite's palette: step `i` (0 rim … 4 heart) of whichever ramp the
 * sprite is spawned with. Pure blue with no green never comes up in the art, so it marks the slot.
 */
export const RAMP = (i: number) => ((i * 50) << 16) | 0xff;

const glsl = (n: number) => n.toFixed(1);

/**
 * A fixed pool of animated atlas quads shown 1:1 (each art pixel one screen pixel), all one instanced draw: a busy
 * melee spawns hundreds of hits a second, so nothing is created per effect, and the oldest gives up its slot when the
 * pool is full. Drawn south over north. Pixels bright enough to be light are tagged for the screen grade as team paint
 * is (render/Renderer.ts), so a spell or a spark keeps its colour through the night instead of greying with the land.
 */
export class AtlasSprites {
  private batch: QuadBatch;
  private on: Uint8Array;
  private x: Float32Array;
  private y: Float32Array;
  private z: Float32Array;
  private mirror: Float32Array;
  private frame: Uint8Array;
  private t: Float32Array;
  private life: Float32Array;
  private row: Uint8Array;
  private pal: Uint8Array;
  private frames: Uint8Array;
  private vy: Float32Array;
  /** The live slots, north to south (then by slot): kept sorted as they come and go. */
  private order: number[] = [];
  private next = 0;
  private live = 0;

  constructor(
    scene: THREE.Scene,
    tex: THREE.Texture,
    o: { cw: number; ch: number; cols: number; rows: number; n: number; ramps?: readonly Ramp[]; order?: number },
  ) {
    const { cw, ch, cols, rows, n } = o;
    const ramps = o.ramps ?? [];
    const pal = new Float32Array(Math.max(1, ramps.length) * 15);
    ramps.forEach((r, i) => r.forEach((c, k) => pal.set([((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255], (i * 5 + k) * 3)));
    const vert = /* glsl */ `
attribute vec4 aPos; // x, y, z (the quad's middle); 1, or -1 mirrored
attribute vec3 aCell; // frame (column), row, palette
varying vec2 vUv;
varying float vPal;
void main() {
  gl_Position = projectionMatrix * viewMatrix * vec4(aPos.xyz + vec3(position.x * ${glsl(cw / PPU)}, position.y * ${(ch / PPU).toFixed(3)}, 0.0), 1.0);
  vUv = vec2((aPos.w < 0.0 ? 1.0 - uv.x : uv.x) + aCell.x, uv.y + ${glsl(rows - 1)} - aCell.y) / vec2(${glsl(cols)}, ${glsl(rows)});
  vPal = aCell.z;
}`;
    const frag = /* glsl */ `
uniform sampler2D map;
uniform vec3 uRamp[${Math.max(1, ramps.length) * 5}];
varying vec2 vUv;
varying float vPal;
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.5) discard;
  ${ramps.length ? 'if (c.g < 0.01 && c.b > 0.99) c.rgb = uRamp[int(vPal + 0.5) * 5 + int(c.r * 255.0 / 50.0 + 0.5)];' : ''}
  // light (bright and coloured, or near white) is tagged 12/255 in the frame's alpha, as team paint is; the rest 1
  float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
  gl_FragColor = vec4(c.rgb, hi > 0.55 && (hi - lo > 0.25 || lo > 0.8) ? 12.0 / 255.0 : 1.0);
}`;
    const mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { map: { value: tex }, uRamp: { value: pal } }, transparent: true, depthTest: false, depthWrite: false });
    // colour and alpha written whole (every pixel kept is opaque): the alpha is the grade's tag
    mat.blending = THREE.CustomBlending;
    mat.blendSrc = THREE.OneFactor;
    mat.blendDst = THREE.ZeroFactor;
    mat.blendSrcAlpha = THREE.OneFactor;
    mat.blendDstAlpha = THREE.ZeroFactor;
    this.batch = new QuadBatch(scene, mat, [
      ['aPos', 4],
      ['aCell', 3],
    ]);
    this.batch.mesh.renderOrder = o.order ?? 12;
    this.on = new Uint8Array(n);
    this.x = new Float32Array(n);
    this.y = new Float32Array(n);
    this.z = new Float32Array(n);
    this.mirror = new Float32Array(n);
    this.frame = new Uint8Array(n);
    this.t = new Float32Array(n);
    this.life = new Float32Array(n);
    this.row = new Uint8Array(n);
    this.pal = new Uint8Array(n);
    this.frames = new Uint8Array(n);
    this.vy = new Float32Array(n);
  }

  get size() {
    return this.on.length;
  }

  spawn(row: number, frames: number, x: number, y: number, z: number, life: number, vy = 0, mirror = true, pal = 0) {
    const n = this.on.length;
    const i = this.next;
    this.next = (i + 1) % n;
    if (!this.on[i]) this.live++;
    else this.order.splice(this.order.indexOf(i), 1);
    this.on[i] = 1;
    // snap to the art grid so the pixels land on screen pixels
    this.x[i] = Math.round(x * PPU) / PPU;
    this.y[i] = Math.round(y * PPU) / PPU;
    this.z[i] = z;
    this.mirror[i] = mirror && Math.random() < 0.5 ? -1 : 1;
    this.t[i] = 0;
    this.life[i] = life;
    this.row[i] = row;
    this.pal[i] = pal;
    this.frames[i] = frames;
    this.vy[i] = vy;
    this.frame[i] = 0;
    let k = this.order.length;
    while (k > 0 && this.after(this.order[k - 1], i)) k--;
    this.order.splice(k, 0, i);
  }

  /** Is slot a drawn after slot b: further south, or level and a later slot. */
  private after(a: number, b: number) {
    return this.z[a] > this.z[b] || (this.z[a] === this.z[b] && a > b);
  }

  update(dt: number) {
    if (!this.live) return;
    for (let i = 0; i < this.on.length; i++) {
      if (!this.on[i]) continue;
      const t = (this.t[i] += dt);
      if (t >= this.life[i]) {
        this.on[i] = 0;
        this.live--;
        this.order.splice(this.order.indexOf(i), 1);
        continue;
      }
      if (this.vy[i]) this.y[i] += this.vy[i] * dt;
      this.frame[i] = Math.min(this.frames[i] - 1, Math.floor((t / this.life[i]) * this.frames[i]));
    }
  }

  /** This frame's quads into the batch. */
  draw() {
    const b = this.batch;
    b.begin();
    for (const i of this.order) {
      const o = b.next() * 7;
      b.d[o] = this.x[i];
      // (risen sprites re-snapped, so a drifting one never sits between art pixels)
      b.d[o + 1] = Math.round(this.y[i] * PPU) / PPU;
      b.d[o + 2] = this.z[i];
      b.d[o + 3] = this.mirror[i];
      b.d[o + 4] = this.frame[i];
      b.d[o + 5] = this.row[i];
      b.d[o + 6] = this.pal[i];
    }
    b.finish();
  }
}

/** A Pix atlas as a texture sampled texel for texel. */
export function atlasTexture(canvas: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
