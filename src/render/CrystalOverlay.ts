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
          // a sown field gone sour: a stain a clear step darker than the land round it, so the field's outline reads first,
          // combed into furrows (east to west, each row wandering a pixel), the crystal standing in them in clumps like a
          // stunted crop, each shard tipped with a pixel of pale ochre a step above the ground so a harvest reads at a
          // glance. Dull sulphur and ash: lime tips were the loudest thing on screen and read as clip-art
          // (docs/ART-DIRECTION.md keeps saturation for team colour, blood, fire and magic)
          float wob = floor(vnoise(vec2(px.x * 0.05, floor(px.y / 8.0) * 3.1)) * 2.0);
          float ry = px.y + wob;
          float row = floor(ry / 8.0), ly = ry - row * 8.0;
          vec3 col = mix(vec3(0.19, 0.19, 0.10), vec3(0.24, 0.23, 0.12), vnoise(px * 0.08 + 7.0));
          // the furrow's floor a step darker, its ridge a step lit
          if (ly < 1.0) col *= 0.86;
          else if (ly > 6.0) col *= 1.06;
          float a = e < 0.48 ? 0.6 : 0.5 + amt * 0.2;
          // shards along each ridge, 5-pixel stretches shifted row by row and jittered within them, so the spacing never
          // runs even; whole stretches lie fallow by a slow noise, leaving clumps of every size between (one shard per
          // even stretch read as a woven grid). A shard may lean into its neighbours' stretches, so look at three.
          float shift = floor(hash(vec2(row, 3.0)) * 5.0);
          float s0 = floor((px.x + shift) / 5.0);
          for (int k = -1; k <= 1; k++) {
            float sx = s0 + float(k);
            vec2 cell = vec2(sx, row);
            float h = hash(cell);
            float here = vnoise(vec2((sx * 5.0 - shift) * 0.09 + row * 13.0, row * 0.7));
            if (h > 0.2 + amt * 0.6 || here < 0.5 - amt * 0.3) continue;
            float bx = sx * 5.0 - shift + floor(hash(cell + 1.7) * 5.0);
            float tall = min(7.0, 4.0 + floor(hash(cell + 4.3) * (1.0 + amt * 3.0)));
            // the base on the ridge's last row; t runs 0 at the base to 1 at the tip
            float t = (7.0 - ly) / tall;
            float dx = px.x - bx;
            float w = (1.0 - t) * 2.4 + 0.5;
            if (t >= 0.0 && t <= 1.0 && abs(dx) <= w) {
              if (dx > w - 0.8) col = vec3(0.12, 0.12, 0.07);
              else if (dx < 0.0) col = vec3(0.56, 0.54, 0.33);
              else col = vec3(0.38, 0.37, 0.22);
              // the highlight: one pale ochre pixel at the tip's lit edge
              if (t * tall > tall - 1.5 && dx <= 0.0 && dx > -1.0) col = vec3(0.80, 0.72, 0.45);
              a = 1.0;
            }
          }
          // a rare glint, as dull as the rest
          if (hash(px + floor(uTime * 2.0)) > 0.9985 && amt > 0.2) { col = vec3(0.74, 0.72, 0.52); a = 1.0; }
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
