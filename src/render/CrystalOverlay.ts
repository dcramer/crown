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
          // a sown field gone sour: the stain the terrain shows through, combed into furrows a few pixels apart (east to
          // west, each row wandering a pixel), and the crystal standing in the rows like a stunted crop. Dull sulphur and
          // ash, a field at a glance: lime tips on scattered shards were the loudest thing on screen, and read as clip-art
          // (docs/ART-DIRECTION.md keeps saturation for team colour, blood, fire and magic)
          float wob = floor(vnoise(vec2(px.x * 0.05, floor(px.y / 7.0) * 3.1)) * 2.0);
          float ry = px.y + wob;
          float row = floor(ry / 7.0), ly = ry - row * 7.0;
          vec3 col = mix(vec3(0.25, 0.25, 0.14), vec3(0.30, 0.29, 0.16), vnoise(px * 0.08 + 7.0));
          // the furrow's floor a step darker, its ridge a step lit
          if (ly < 1.0) col *= 0.88;
          else if (ly > 5.0) col *= 1.05;
          float a = e < 0.48 ? 0.45 : 0.3 + amt * 0.25;
          // a shard may stand in each 6-pixel stretch of a ridge, likelier and taller where the tile holds more
          float sx = floor(px.x / 6.0);
          vec2 cell = vec2(sx, row);
          float h = hash(cell);
          // (stretches of a row lie fallow, more of them where the field is thin: a shard in every stretch wove a cloth)
          float sown = vnoise(vec2(px.x * 0.07 + row * 13.0, row * 0.7));
          if (h < 0.08 + amt * 0.45 && sown > 0.42 - amt * 0.25) {
            float bx = sx * 6.0 + 2.0 + floor(hash(cell + 1.7) * 3.0);
            float tall = min(6.0, 3.0 + floor(hash(cell + 4.3) * (1.0 + amt * 3.0)));
            // the base on the ridge's last row; t runs 0 at the base to 1 at the tip
            float t = (6.0 - ly) / tall;
            float dx = px.x - bx;
            float w = (1.0 - t) * 2.2 + 0.5;
            if (t >= 0.0 && t <= 1.0 && abs(dx) <= w) {
              if (dx > w - 0.8) col = vec3(0.13, 0.13, 0.08);
              else if (dx < 0.0) col = t > 0.7 && hash(cell + 9.2) < 0.2 + amt * 0.3 ? vec3(0.70, 0.68, 0.44) : vec3(0.58, 0.56, 0.34);
              else col = vec3(0.40, 0.39, 0.23);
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
