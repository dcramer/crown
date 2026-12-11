/**
 * Marks on the ground (blood, scorch, bones, rubble) as one instanced draw. Each mark's picture is stamped once
 * into an atlas: the stamps that recur (a stain at one size, the scorch, the bones) stay; a fallen building's rubble,
 * drawn for that building, takes one of a few cells and gives it back when the mark goes. A fixed ring of slots: the
 * oldest mark gives up its slot when the ring is full. Drawn as the pool of meshes it replaced was: laid flat, turned
 * by quarters, fading over its last 8 s, alpha-tested at 0.5, under the fog of war, north to south.
 */
import * as THREE from 'three';
import { QuadBatch } from '../render/QuadBatch';
import { patchFog } from '../render/FogView';

const SLOTS = 200;
/** The atlas: rubble cells along the top, the recurring stamps packed in shelves below (a blast's char at DEN, 4×, is 256 texels). */
const AW = 2048,
  AH = 1024,
  CELL = 160,
  CELLS = Math.floor(AW / CELL) * 2;

const VERT = /* glsl */ `
attribute vec4 aPos; // x, y, z (the mark's middle); its width
attribute vec4 aUv; // the atlas rect in texels: its south-west corner (from the texture's v = 0), width, height
attribute vec3 aTurn; // cos, sin of its quarter turn; opacity
varying vec2 vT;
varying vec2 vO;
varying float vA;
void main() {
  // the plane laid flat (rotateX(-PI/2): y up the picture is north), turned about y, as Object3D.rotation.y turns it
  vec2 l = position.xy * aPos.w;
  vec3 transformed = aPos.xyz + vec3(l.x * aTurn.x - l.y * aTurn.y, 0.0, -l.x * aTurn.y - l.y * aTurn.x);
  #include <project_vertex>
  vT = uv * aUv.zw;
  vO = aUv.xy;
  vA = aTurn.z;
}`;
// MeshBasicMaterial's sum: the texel times the opacity, alpha-tested on the product
const FRAG = /* glsl */ `
uniform sampler2D map;
varying vec2 vT;
varying vec2 vO;
varying float vA;
void main() {
  // the texel a texture of the stamp's own size would pick (uv × size, floored), not one found through the atlas's
  // coordinates: on a half-pixel edge the two round differently
  vec4 c = texture2D(map, (vO + floor(vT) + 0.5) / vec2(${AW}.0, ${AH}.0));
  c.a *= vA;
  if (c.a < 0.5) discard;
  gl_FragColor = c;
  #include <dithering_fragment>
}`;

interface Stamp {
  x: number;
  y: number;
  w: number;
  h: number;
  /** A rubble cell's index, or -1 for a recurring stamp. */
  cell: number;
}

export class Decals {
  private batch: QuadBatch;
  private canvas = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private stamps = new WeakMap<CanvasImageSource, Stamp>();
  /** The shelf being filled below the rubble cells: its top, height and the next free x. */
  private shelf = { y: CELL * 2, h: 0, x: 0 };
  /** Which slot holds each rubble cell (-1: free), and when each was taken. */
  private cellSlot = new Int16Array(CELLS).fill(-1);
  private cellAge = new Float64Array(CELLS);
  private on = new Uint8Array(SLOTS);
  private x = new Float32Array(SLOTS);
  private y = new Float32Array(SLOTS);
  private z = new Float32Array(SLOTS);
  private size = new Float32Array(SLOTS);
  private turn = new Uint8Array(SLOTS);
  private life = new Float32Array(SLOTS);
  private base = new Float32Array(SLOTS);
  private opacity = new Float32Array(SLOTS);
  private stamp: (Stamp | null)[] = new Array(SLOTS).fill(null);
  /** The live slots, north to south and then by slot (three.js's order for the meshes they were). */
  private order: number[] = [];
  private next = 0;

  constructor(scene: THREE.Scene) {
    this.canvas.width = AW;
    this.canvas.height = AH;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.magFilter = THREE.NearestFilter;
    this.tex.minFilter = THREE.NearestFilter;
    this.tex.generateMipmaps = false;
    const mat = patchFog(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { map: { value: this.tex } }, transparent: true, depthTest: false, depthWrite: false }), undefined, 'decal');
    this.batch = new QuadBatch(scene, mat, [
      ['aPos', 4],
      ['aUv', 4],
      ['aTurn', 3],
    ]);
    // ground decals: under shadows (-3/-2) and sprite bodies (1). Alone at this order, so it needs no sorting
    // position: at the origin, the fog's world position is the instance's own
    this.batch.mesh.renderOrder = -4;
    this.batch.mesh.position.set(0, 0, 0);
    this.batch.mesh.updateMatrix();
  }

  /** The next slot of the ring, given up by whatever held it. */
  take(): number {
    const i = this.next;
    this.next = (i + 1) % SLOTS;
    return i;
  }

  /**
   * Show `img` in slot `i` (from `take`), `w` world units square, centred at x, y, z, turned by `turn` quarters.
   * `once`: a picture drawn for this mark alone (rubble), stamped into a cell of its own.
   */
  show(i: number, img: HTMLCanvasElement, once: boolean, x: number, y: number, z: number, w: number, turn: number, life: number, opacity: number) {
    this.clear(i);
    const st = once ? this.cell(img, i) : this.recurring(img);
    if (!st) return;
    this.on[i] = 1;
    this.stamp[i] = st;
    this.x[i] = x;
    this.y[i] = y;
    this.z[i] = z;
    this.size[i] = w;
    this.turn[i] = turn & 3;
    this.life[i] = life;
    this.base[i] = opacity;
    this.opacity[i] = opacity;
    let k = this.order.length;
    while (k > 0 && (this.z[this.order[k - 1]] > z || (this.z[this.order[k - 1]] === z && this.order[k - 1] > i))) k--;
    this.order.splice(k, 0, i);
  }

  private clear(i: number) {
    if (!this.on[i]) return;
    this.on[i] = 0;
    this.order.splice(this.order.indexOf(i), 1);
    const st = this.stamp[i]!;
    if (st.cell >= 0) {
      this.cellSlot[st.cell] = -1;
    }
    this.stamp[i] = null;
  }

  private put(img: HTMLCanvasElement, x: number, y: number, cell: number): Stamp {
    this.ctx.clearRect(x, y, img.width, img.height);
    this.ctx.drawImage(img, x, y);
    this.tex.needsUpdate = true;
    return { x, y, w: img.width, h: img.height, cell };
  }

  private recurring(img: HTMLCanvasElement): Stamp | null {
    let st = this.stamps.get(img);
    if (st) return st;
    const s = this.shelf;
    // a pixel's gap round each stamp, so a turned edge never samples its neighbour
    if (s.x + img.width + 1 > AW) {
      s.y += s.h + 1;
      s.x = 0;
      s.h = 0;
    }
    if (s.y + img.height > AH) return null;
    st = this.put(img, s.x, s.y, -1);
    s.x += img.width + 1;
    s.h = Math.max(s.h, img.height);
    this.stamps.set(img, st);
    return st;
  }

  /** A rubble cell for slot i: a free one, or the one held longest (its mark goes early). */
  private cell(img: HTMLCanvasElement, i: number): Stamp | null {
    if (img.width > CELL || img.height > CELL) return null;
    let c = this.cellSlot.indexOf(-1);
    if (c < 0) {
      c = 0;
      for (let k = 1; k < CELLS; k++) if (this.cellAge[k] < this.cellAge[c]) c = k;
      this.clear(this.cellSlot[c]);
    }
    this.cellSlot[c] = i;
    this.cellAge[c] = performance.now();
    const per = AW / CELL | 0;
    return this.put(img, (c % per) * CELL, Math.floor(c / per) * CELL, c);
  }

  update(dt: number) {
    for (let k = this.order.length - 1; k >= 0; k--) {
      const i = this.order[k];
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.clear(i);
        continue;
      }
      this.opacity[i] = Math.min(1, this.life[i] / 8) * this.base[i];
    }
  }

  /** This frame's marks into the batch. */
  draw() {
    const b = this.batch;
    b.begin();
    for (const i of this.order) {
      const st = this.stamp[i]!;
      const o = b.next() * 11;
      const d = b.d;
      d[o] = this.x[i];
      d[o + 1] = this.y[i];
      d[o + 2] = this.z[i];
      d[o + 3] = this.size[i];
      // the canvas's top row is the texture's v = 1 (flipY)
      d[o + 4] = st.x;
      d[o + 5] = AH - st.y - st.h;
      d[o + 6] = st.w;
      d[o + 7] = st.h;
      const q = this.turn[i];
      d[o + 8] = q === 0 ? 1 : q === 2 ? -1 : 0;
      d[o + 9] = q === 1 ? 1 : q === 3 ? -1 : 0;
      d[o + 10] = this.opacity[i];
    }
    b.finish();
  }
}
