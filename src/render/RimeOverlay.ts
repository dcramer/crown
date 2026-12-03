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
          // looked up through a slow warp of up to two tiles, so the crust creeps out in lobes and tongues: the
          // grid's own outline, a ring of tiles round the hall, read at 1x as a perfect pale disc laid on the map
          vec2 warp = (vec2(vnoise(px * 0.018 + 71.0), vnoise(px * 0.018 + 143.0)) - 0.5) * 64.0;
          float f = texture2D(uRime, (px + warp + 0.5) / ${PPU.toFixed(1)} / ${WORLD.toFixed(1)}).r;
          if (f < 0.02) discard;
          // a ragged, frosted edge: the field cut by two octaves of noise
          float n = vnoise(px * 0.11) * 0.6 + vnoise(px * 0.33) * 0.4;
          float e = f + (n - 0.5) * 0.55;
          if (e < 0.42) discard;
          float h = hash(px);
          // the crust (ART-BIBLE §1 RIME, matched to the swarm's art): a blue-grey a step darker than any snow, the
          // ground showing through it, so on the Winterfold it reads as a crust on the snow and not more snow
          float drift = vnoise(px * 0.05 + 31.0);
          vec3 crust = mix(vec3(0.46, 0.51, 0.55), vec3(0.57, 0.61, 0.64), drift);
          float a = mix(0.42, 0.56, smoothstep(0.45, 0.9, e));
          // short frost strokes, three art pixels long, catch the light
          if (hash(floor(px / vec2(3.0, 1.0)) + 7.0) > 0.968) { crust = vec3(0.66, 0.70, 0.72); a += 0.12; }
          // frost veins: dark lines wandering through it, the creep's grain (production fix 1: a plain pale crust
          // vanished on snow)
          // (warped, so they wander rather than close into rings, and broken up so they never read as a maze)
          vec2 w = px * 0.045 + vec2(vnoise(px * 0.09 + 11.0), vnoise(px * 0.09 + 23.0)) * 3.0;
          float v1 = abs(vnoise(w + 5.0) - 0.5);
          if (v1 < 0.026 && vnoise(px * 0.08 + 41.0) > 0.3) { crust = vec3(0.24, 0.27, 0.32); a = 0.6; }
          // the rim: dark and ragged where the crust thins out over the ground
          float rim = 0.5 + (vnoise(px * 0.21 + 3.0) - 0.5) * 0.08;
          if (e < rim) { crust = h > 0.5 ? vec3(0.18, 0.20, 0.25) : vec3(0.24, 0.27, 0.32); a = 0.72; }
          else if (h > 0.992) { crust = vec3(0.82, 0.86, 0.88); a = 0.7; }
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
