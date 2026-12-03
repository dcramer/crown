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
        vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 19.19)); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        // distance in art pixels to the contour of a noise field at w, which moves k noise units a pixel
        float contour(vec2 w, float k) {
          float v = vnoise(w) - 0.5;
          vec2 g = vec2(vnoise(w + vec2(k, 0.0)) - 0.5 - v, vnoise(w + vec2(0.0, k)) - 0.5 - v);
          return abs(v) / (length(g) + 0.002);
        }
        // the Rimeswarm palette (src/pixel/rimeKit.ts CHITIN, GLOW) and the crust's own flesh, a narrow band of violet-grey:
        // ground sits behind the swarm, so it stays a step under the drones' bodies and well off their pale ice (a crust
        // from chitin-dark to frost-pale, glinting cream, read as camouflage and swallowed the drones on it)
        const vec3 F0 = vec3(0.420, 0.400, 0.500), F1 = vec3(0.465, 0.450, 0.545), F2 = vec3(0.505, 0.495, 0.585), F3 = vec3(0.550, 0.545, 0.625);
        const vec3 C1 = vec3(0.165, 0.141, 0.220), C2 = vec3(0.235, 0.200, 0.322);
        const vec3 G2 = vec3(0.478, 0.290, 0.816), G3 = vec3(0.690, 0.502, 1.0);
        const vec3 GLINT = vec3(0.700, 0.720, 0.760);
        void main() {
          // one art pixel at a time, like the terrain under it
          vec2 px = floor(vXZ * ${PPU.toFixed(1)});
          // looked up through a slow warp of up to two tiles, so the crust creeps out in lobes and tongues: the
          // grid's own outline, a ring of tiles round the hall, read at 1x as a perfect pale disc laid on the map
          vec2 warp = (vec2(vnoise(px * 0.018 + 71.0), vnoise(px * 0.018 + 143.0)) - 0.5) * 64.0;
          float f = texture2D(uRime, (px + warp + 0.5) / ${PPU.toFixed(1)} / ${WORLD.toFixed(1)}).r;
          if (f < 0.02) discard;
          float n = vnoise(px * 0.11) * 0.6 + vnoise(px * 0.33) * 0.4;
          float e = f + (n - 0.5) * 0.55;
          // tendrils: past the edge only veins, reaching out over the ground ahead of the crust
          // (a crust that simply stopped read as a puddle, not as something growing)
          if (e < 0.42) {
            float reach = (e - 0.06) / 0.36;
            if (reach <= 0.0) discard;
            float tv = contour(px * 0.05 + vec2(vnoise(px * 0.05 + 211.0), vnoise(px * 0.05 + 223.0)) * 3.0, 0.05);
            if (tv >= 0.5 + 1.5 * reach) discard;
            gl_FragColor = vec4(tv < 0.9 * reach ? C1 : C2, 0.94);
            return;
          }
          float h = hash(px);
          // the body: a membrane swollen into soft lumps, lit from the upper left like the terrain, in four close steps
          // (packed cells with a dark seam each read as cobbles)
          float H = vnoise(px * 0.05) * 0.65 + vnoise(px * 0.12 + 37.0) * 0.35;
          vec2 pl = px + vec2(-1.2, -1.6);
          float lit = (H - vnoise(pl * 0.05) * 0.65 - vnoise(pl * 0.12 + 37.0) * 0.35) * 10.0;
          float t = 0.5 + lit * 0.3 + (H - 0.5) * 0.35;
          vec3 c = t < 0.3 ? F0 : t < 0.56 ? F1 : t < 0.78 ? F2 : F3;
          // wet sheen: now and then a single pixel on a lump's crown, facing the light
          if (H > 0.66 && lit > 0.2 && h > 0.985) c = GLINT;
          // veins: thin and dark violet, wandering between the lumps (long and warped, so they don't close into rings),
          // a pore of the Mouth's light here and there; fainter capillaries between
          vec2 w = px * 0.018 + vec2(vnoise(px * 0.04 + 11.0), vnoise(px * 0.04 + 23.0)) * 2.0;
          float vd = contour(w + 5.0, 0.018);
          float width = 0.8 + vnoise(px * 0.04 + 77.0) * 0.7;
          if (vd < width && vnoise(px * 0.04 + 41.0) > 0.28) {
            c = vd < width - 0.9 ? C1 : C2;
            if (vd < 0.6 && hash(floor(px / 6.0) + 3.0) > 0.985) c = h > 0.5 ? G3 : G2;
          } else if (contour(px * 0.07 + vec2(vnoise(px * 0.09 + 51.0), vnoise(px * 0.09 + 63.0)) * 1.5, 0.07) < 0.5 && vnoise(px * 0.05 + 141.0) > 0.5) {
            c = F0;
          }
          float a = 0.94;
          // the rim: the crust thins to a dark lip over the ground, a lit line just inside it
          if (e < 0.5) {
            float lip = 0.45 + (vnoise(px * 0.21 + 3.0) - 0.5) * 0.04;
            if (e < lip) c = h > 0.5 ? C1 : C2;
            else if (e < lip + 0.018) c = F3;
            else c = mix(c, F0, 0.4);
          }
          gl_FragColor = vec4(c, a);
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
