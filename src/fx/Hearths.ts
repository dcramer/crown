/**
 * Standing fires: a beacon on the Old Watchfire, a forge's mouth (a building's `fire` emitter). One looping flame each,
 * fixed where it burns, every one an instance of one batch. Stamped flames that came and went every few tenths of a
 * second read as a fire flickering on and off, and stood on whatever the emitter touched.
 */
import * as THREE from 'three';
import { PPU } from '../render/Renderer';
import { QuadBatch } from '../render/QuadBatch';
import { HEARTH_H, HEARTH_N, HEARTH_W, hearthStrip } from '../pixel/fire';
import type { XYZ } from '../core/vec';

const VERT = /* glsl */ `
attribute vec4 aAt; // x, y, z of the flame's foot; its scale
attribute float aPhase;
uniform float uTime;
varying vec2 vUv;
void main() {
  // on the art grid, upright in the camera's plane (x across, y up), standing on its foot
  vec3 foot = floor(aAt.xyz * ${PPU.toFixed(1)} + 0.5) / ${PPU.toFixed(1)};
  vec2 size = vec2(${HEARTH_W.toFixed(1)}, ${HEARTH_H.toFixed(1)}) / ${PPU.toFixed(1)} * aAt.w;
  vec3 w = foot + vec3(position.x * size.x, (position.y + 0.5) * size.y, 0.0);
  float f = mod(floor(uTime * 10.0 + aPhase), ${HEARTH_N.toFixed(1)});
  vUv = vec2((uv.x + f) / ${HEARTH_N.toFixed(1)}, uv.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D uMap;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.5) discard;
  // tagged as paint (alpha ≈12/255, render/Renderer.ts): fire keeps its colour through the night grade, where its
  // pale heart went grey and the flame read as a red outline
  gl_FragColor = vec4(c.rgb, 12.0 / 255.0);
}`;

export class Hearths {
  private batch: QuadBatch;
  private time = { value: 0 };

  constructor(scene: THREE.Scene) {
    // (at the units' density, four texels an art pixel)
    const tex = new THREE.CanvasTexture(hearthStrip(4).toCanvas());
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.NoColorSpace;
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uMap: { value: tex }, uTime: this.time },
      transparent: true,
      // (behind the living who pass before it, over the building it stands on)
      depthTest: true,
      depthWrite: false,
      blending: THREE.NoBlending,
    });
    this.batch = new QuadBatch(scene, mat, [
      ['aAt', 4],
      ['aPhase', 1],
    ]);
    this.batch.mesh.renderOrder = 12;
  }

  /** A fire standing at `at` (its foot) this frame, `s` times its drawn size; `phase` keeps fires out of step. */
  put(at: XYZ, s: number, phase: number) {
    const b = this.batch,
      i = b.next() * 5;
    b.d[i] = at.x;
    b.d[i + 1] = at.y;
    b.d[i + 2] = at.z;
    b.d[i + 3] = s;
    b.d[i + 4] = phase;
  }

  /** Draw this frame's fires and start the next frame's. */
  frame(dt: number) {
    this.time.value = (this.time.value + dt) % 1000;
    this.batch.finish();
    this.batch.begin();
  }
}
