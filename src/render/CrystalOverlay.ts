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
    this.tex.magFilter = THREE.NearestFilter;
    this.tex.minFilter = THREE.NearestFilter;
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
        void main() {
          vec2 px = floor(vXZ * ${PPU.toFixed(1)});
          vec2 uv = (px + 0.5) / ${PPU.toFixed(1)} / ${WORLD.toFixed(1)};
          float f = texture2D(uField, uv).r;
          if (f < 0.01) discard;
          // shards: each 5x5 cell of art pixels may hold one, likelier where the tile holds more
          vec2 cell = floor(px / 5.0);
          float h = hash(cell);
          if (h > 0.25 + f * 0.7) discard;
          vec2 c = fract(px / 5.0) * 5.0;
          // a jagged upright shard: narrow at the top, a lit face and a shadowed one
          float lean = floor(hash(cell + 3.1) * 3.0) - 1.0;
          float w = (c.y) * 0.45 + 0.3;
          float dx = c.x - 2.0 - lean * (1.0 - c.y / 5.0);
          if (abs(dx) > w) discard;
          vec3 dark = vec3(0.13, 0.30, 0.10), mid = vec3(0.36, 0.66, 0.18), lit = vec3(0.66, 0.92, 0.34);
          vec3 col = dx < 0.0 ? lit : mid;
          if (c.y > 3.5) col = dark;
          if (abs(dx) > w - 0.6) col = dark * 0.8;
          // a slow sickly pulse and rare glints
          float pulse = 0.5 + 0.5 * sin(uTime * 1.3 + h * 6.28);
          col += vec3(0.05, 0.10, 0.02) * pulse;
          if (hash(px + floor(uTime * 2.0)) > 0.997) col = vec3(0.85, 1.0, 0.6);
          gl_FragColor = vec4(col, 0.92);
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
