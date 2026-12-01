/**
 * The rime crust as drawn: a plane just over the terrain, fed one texel per tile from the sim's rime grid
 * (src/core/Rime.ts) and painted on the art-pixel grid in the shader, so the terrain painter never repaints
 * for it. View-only: headless games never build it, and nothing here feeds back into the sim.
 */
import * as THREE from 'three';
import { N, WORLD } from '../world/GameMap';
import { PPU } from './Renderer';

export class RimeOverlay {
  readonly mesh: THREE.Mesh;
  private data = new Uint8Array(N * N);
  private tex: THREE.DataTexture;
  private seen = -1;

  constructor() {
    this.tex = new THREE.DataTexture(this.data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
    // linear between tile centres: the crust's edge is a soft field the shader cuts with noise
    this.tex.magFilter = THREE.LinearFilter;
    this.tex.minFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uRime: { value: this.tex } },
      vertexShader: /* glsl */ `
        varying vec2 vXZ;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vXZ = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uRime; varying vec2 vXZ;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          // one art pixel at a time, like the terrain under it
          vec2 px = floor(vXZ * ${PPU.toFixed(1)});
          float f = texture2D(uRime, (px + 0.5) / ${PPU.toFixed(1)} / ${WORLD.toFixed(1)}).r;
          if (f < 0.02) discard;
          // a ragged, frosted edge: the field cut by two octaves of noise
          float n = vnoise(px * 0.11) * 0.6 + vnoise(px * 0.33) * 0.4;
          float e = f + (n - 0.5) * 0.55;
          if (e < 0.42) discard;
          float h = hash(px);
          // a thin blue-white crust the ground shows through, a colder rim where it thins, rare glints
          float drift = vnoise(px * 0.05 + 31.0);
          vec3 crust = mix(vec3(0.64, 0.69, 0.81), vec3(0.72, 0.77, 0.87), drift);
          float a = mix(0.36, 0.5, smoothstep(0.45, 0.9, e));
          // short frost strokes, three art pixels long, catch the light
          if (hash(floor(px / vec2(3.0, 1.0)) + 7.0) > 0.965) { crust = vec3(0.84, 0.88, 0.95); a += 0.12; }
          if (e < 0.48) { crust = vec3(0.50, 0.55, 0.72); a = 0.55; }
          else if (h > 0.99) { crust = vec3(0.92, 0.95, 1.0); a = 0.75; }
          gl_FragColor = vec4(crust, a);
        }`,
    });
    const g = new THREE.PlaneGeometry(WORLD, WORLD);
    g.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.position.set(WORLD / 2, 0.02, WORLD / 2);
    this.mesh.renderOrder = -9;
    this.mesh.frustumCulled = false;
  }

  /** Copy the grid into the texture when it has changed (a ring of tiles every two seconds, at most). */
  refresh(owner: Uint8Array, version: number) {
    if (version === this.seen) return;
    this.seen = version;
    for (let i = 0; i < owner.length; i++) this.data[i] = owner[i] ? 255 : 0;
    this.tex.needsUpdate = true;
  }
}
