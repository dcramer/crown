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
          // a ragged edge: the field cut by noise, so the rings never read as squares (any field keeps its outline,
          // however stripped: the texel says it is there from 0.31 up, and how much above that)
          float n = vnoise(px * 0.09) * 0.6 + vnoise(px * 0.27) * 0.4;
          float e = min(1.0, f / 0.31) + (n - 0.5) * 0.6;
          if (e < 0.42) discard;
          float amt = clamp((f - 0.31) / 0.69, 0.0, 1.0);
          // the poisoned ground: a sour, sallow stain the terrain shows through, deeper where the field is thick
          vec3 col = mix(vec3(0.27, 0.27, 0.12), vec3(0.35, 0.34, 0.15), vnoise(px * 0.15 + 7.0));
          float a = e < 0.48 ? 0.5 : 0.24 + amt * 0.22;
          // shards: one may stand in each 8x8 cell of art pixels, likelier and taller where the tile holds more; dull
          // sulphur crystal, a lit face and a shadowed one in a dark rind, and only some of them hot at the tip (neon
          // lime over the whole field outshone every army on it)
          vec2 cell = floor(px / 8.0);
          float h = hash(cell);
          if (h < 0.06 + amt * 0.6) {
            vec2 c = px - cell * 8.0;
            float bx = 2.0 + floor(hash(cell + 1.7) * 4.0);
            float tall = min(7.0, 4.0 + floor(hash(cell + 4.3) * (1.0 + amt * 3.5)));
            float lean = floor(hash(cell + 3.1) * 3.0) - 1.0;
            // the base sits on the cell's bottom row; t runs 0 at the base to 1 at the tip
            float t = (7.0 - c.y) / tall;
            float dx = c.x - bx - lean * t * 1.5;
            float w = (1.0 - t) * 2.6 + 0.6;
            if (t >= 0.0 && t <= 1.0 && abs(dx) <= w) {
              bool hot = hash(cell + 9.2) < 0.12 + amt * 0.33;
              // the rind on the shadowed flank only: rimmed all round, a small shard was all rind
              if (dx > w - 0.8) col = vec3(0.12, 0.13, 0.06);
              else if (dx < 0.0) col = hot ? (t > 0.6 ? vec3(0.90, 1.0, 0.50) : vec3(0.80, 0.94, 0.30)) + vec3(0.05, 0.05, 0.02) * sin(uTime * 1.3 + h * 6.28) : vec3(0.62, 0.64, 0.29);
              else col = hot ? vec3(0.52, 0.60, 0.16) : vec3(0.36, 0.38, 0.16);
              a = 1.0;
            }
          }
          // a rare glint
          if (hash(px + floor(uTime * 2.0)) > 0.998 && amt > 0.2) { col = vec3(0.88, 0.90, 0.58); a = 1.0; }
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
    for (let i = 0; i < crystal.length; i++) this.data[i] = crystal[i] > 0 ? Math.round(80 + 175 * Math.min(1, crystal[i] / GNASH.field.cap)) : 0;
    this.tex.needsUpdate = true;
  }
  private seenTick = -1;
}
