/**
 * Bitterium as drawn: a plane just over the terrain, fed one texel per tile from the sim's crystal grid
 * (src/core/Gnash.ts), cut into jagged shards on the art-pixel grid in the shader, thicker where a tile holds more.
 * View-only: headless games never build it, and nothing here feeds back into the sim.
 */
import * as THREE from 'three';
import { N, WORLD } from '../world/GameMap';
import { PPU } from './Renderer';
import { GNASH } from '../core/Gnash';

export class CrystalOverlay {
  private data = new Uint8Array(N * N);
  private tex: THREE.DataTexture;
  private seen = -1;
  private time = { value: 0 };

  constructor(scene: THREE.Scene) {
    this.tex = new THREE.DataTexture(this.data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
    this.tex.magFilter = THREE.LinearFilter;
    this.tex.minFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uField: { value: this.tex }, uTime: this.time },
      vertexShader: /* glsl */ `
        varying vec2 vXZ;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vXZ = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uField; uniform float uTime; varying vec2 vXZ;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          vec2 px = floor(vXZ * ${PPU.toFixed(1)});
          float f = texture2D(uField, (px + 0.5) / ${PPU.toFixed(1)} / ${WORLD.toFixed(1)}).r;
          if (f < 0.02) discard;
          // a ragged edge: the field cut by noise, so the rings never read as squares
          float n = vnoise(px * 0.09) * 0.6 + vnoise(px * 0.27) * 0.4;
          float e = f + (n - 0.5) * 0.6;
          if (e < 0.3) discard;
          // the poisoned ground: a sour stain the terrain shows through
          vec3 col = mix(vec3(0.22, 0.30, 0.14), vec3(0.30, 0.40, 0.16), vnoise(px * 0.15 + 7.0));
          float a = e < 0.36 ? 0.55 : 0.4;
          // shards: one may stand in each 8x8 cell of art pixels, likelier and taller where the tile holds more
          vec2 cell = floor(px / 8.0);
          float h = hash(cell);
          if (h < 0.1 + e * 0.55) {
            vec2 c = px - cell * 8.0;
            float bx = 2.0 + floor(hash(cell + 1.7) * 4.0);
            float tall = 4.0 + floor(hash(cell + 4.3) * (2.0 + e * 4.0));
            float lean = floor(hash(cell + 3.1) * 3.0) - 1.0;
            // the base sits on the cell's bottom row; t runs 0 at the base to 1 at the tip
            float t = (7.0 - c.y) / tall;
            float dx = c.x - bx - lean * t * 1.5;
            float w = (1.0 - t) * 2.4 + 0.4;
            if (t >= 0.0 && t <= 1.0 && abs(dx) <= w) {
              col = dx < 0.0 ? vec3(0.62, 1.0, 0.30) : vec3(0.30, 0.80, 0.16);
              if (abs(dx) > w - 0.7) col = vec3(0.08, 0.26, 0.06);
              if (t > 0.7 && abs(dx) <= w - 0.7) col = vec3(0.88, 1.0, 0.60);
              col += vec3(0.06, 0.14, 0.03) * (0.5 + 0.5 * sin(uTime * 1.3 + h * 6.28));
              a = 1.0;
            }
          }
          // a rare glint
          if (hash(px + floor(uTime * 2.0)) > 0.998) { col = vec3(0.9, 1.0, 0.7); a = 1.0; }
          gl_FragColor = vec4(col, a);
        }`,
    });
    const g = new THREE.PlaneGeometry(WORLD, WORLD);
    g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(WORLD / 2, 0.03, WORLD / 2);
    mesh.renderOrder = -8;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  /** Copy the field into the texture when a tile has filled from nothing or emptied, and at most once a second otherwise. */
  refresh(crystal: Float64Array, version: number, time: number) {
    this.time.value = time;
    const tick = Math.floor(time);
    if (version === this.seen && tick === this.seenTick) return;
    this.seen = version;
    this.seenTick = tick;
    for (let i = 0; i < crystal.length; i++) this.data[i] = crystal[i] > 0 ? Math.max(8, Math.min(255, (crystal[i] / GNASH.field.cap) * 255)) : 0;
    this.tex.needsUpdate = true;
  }
  private seenTick = -1;
}
