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
        // the Rimeswarm palette (src/pixel/rimeKit.ts RIME, VEIN, CHITIN, SINEW, GLOW), so the ground matches the swarm
        const vec3 R0 = vec3(0.369, 0.416, 0.455), R1 = vec3(0.463, 0.510, 0.549), R2 = vec3(0.565, 0.612, 0.643), R3 = vec3(0.659, 0.698, 0.722);
        const vec3 V0 = vec3(0.180, 0.204, 0.251), V1 = vec3(0.243, 0.275, 0.322);
        const vec3 C1 = vec3(0.165, 0.141, 0.220), C2 = vec3(0.235, 0.200, 0.322), C3 = vec3(0.329, 0.282, 0.439);
        const vec3 S1 = vec3(0.267, 0.157, 0.220), S2 = vec3(0.369, 0.227, 0.298), S3 = vec3(0.478, 0.314, 0.384);
        const vec3 G2 = vec3(0.478, 0.290, 0.816), G3 = vec3(0.690, 0.502, 1.0);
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
            gl_FragColor = vec4(tv < 0.9 * reach ? C1 : C2, 0.9);
            return;
          }
          float h = hash(px);
          // the body: a membrane swollen into soft lumps, lit from the upper left like the terrain: the slope toward the
          // light pale, the far side sinking into chitin (packed cells with a dark seam each read as cobbles)
          float H = vnoise(px * 0.05) * 0.65 + vnoise(px * 0.12 + 37.0) * 0.35;
          vec2 pl = px + vec2(-1.2, -1.6);
          float lit = (H - vnoise(pl * 0.05) * 0.65 - vnoise(pl * 0.12 + 37.0) * 0.35) * 10.0;
          float t = 0.44 + lit * 0.38 + (H - 0.5) * 0.45;
          // dusky flesh with frosted crowns: violet chitin in the folds, the rime's blue-grey where it swells to the light
          vec3 c = t < 0.28 ? C2 : t < 0.48 ? mix(C3, R0, 0.45) : t < 0.6 ? R0 : t < 0.7 ? R1 : R2;
          // the deepest hollows gather violet
          if (t < 0.16 && H < 0.34) c = C1;
          // wet sheen: a glint on the crown of a lump, on the side facing the light
          if (H > 0.6 && lit > 0.14 && vnoise(px * 0.3 + 91.0) > 0.72) c = lit > 0.22 && h > 0.3 ? vec3(0.80, 0.85, 0.88) : R3;
          float a = 0.9;
          // veins: sinews running through it, swelling and thinning, lit along the upper edge, with finer ones
          // branching between
          // (long and warped, so they wander between the lumps rather than closing into rings)
          vec2 w = px * 0.018 + vec2(vnoise(px * 0.04 + 11.0), vnoise(px * 0.04 + 23.0)) * 2.0;
          float vd = contour(w + 5.0, 0.018);
          float width = 0.8 + vnoise(px * 0.04 + 77.0) * 1.6;
          float vd2 = contour(px * 0.07 + vec2(vnoise(px * 0.09 + 51.0), vnoise(px * 0.09 + 63.0)) * 1.5, 0.07);
          if (vd < width && vnoise(px * 0.04 + 41.0) > 0.28) {
            c = vd < width - 1.0 ? S1 : S2;
            // the vein's upper side catches the light
            if (vd >= width - 1.0 && contour(w + 5.0 - vec2(0.0, 0.018), 0.018) >= width) c = S3;
            // a pore of the Mouth's light, now and then along a vein
            if (vd < 0.8 && hash(floor(px / 4.0) + 3.0) > 0.95) c = h > 0.5 ? G3 : G2;
          } else if (vd2 < 0.55 && vnoise(px * 0.05 + 141.0) > 0.5) {
            c = t < 0.5 ? C2 : V1;
          }
          // the rim: the crust thins to a dark lip over the ground, the lumps flattening into it
          if (e < 0.5) {
            // (a swollen lip: dark at the very edge, a lit line just inside it)
            float lip = 0.45 + (vnoise(px * 0.21 + 3.0) - 0.5) * 0.04;
            if (e < lip) { c = h > 0.5 ? C1 : C2; a = 0.9; }
            else if (e < lip + 0.018) { c = R1; a = 0.9; }
            else c = mix(c, C2, 0.3);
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
