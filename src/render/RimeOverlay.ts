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

  /** `snow`: the map is snow, where the fringe's frost and veins read dark, so both are drawn sparer. */
  constructor(snow = false) {
    this.tex = new THREE.DataTexture(this.data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
    // linear between tile centres: the crust's edge is a soft field the shader cuts with noise
    this.tex.magFilter = THREE.LinearFilter;
    this.tex.minFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uRime: { value: this.tex }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vXZ;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vXZ = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uRime; uniform float uTime; varying vec2 vXZ;
        const float SNOW = ${snow ? '1.0' : '0.0'};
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
        // frozen living ground: a crust of cold blue-grey ice (src/pixel/rimeKit.ts ICE's dark half, greyed) over dark
        // violet flesh, whose veins show through it and whose pores breathe the Mouth's light (GLOW). It sits behind the
        // swarm: its mean stays well above the drones' chitin and its frost well under their pale ice, and on the
        // Winterfold well under the snow, with its veins and dark lip, so it never reads as a pond.
        // (it was a narrow band of lavender-grey flesh, four close steps: at 1x a flat lavender sheet, a tint, not ground)
        const vec3 I0 = vec3(0.270, 0.300, 0.360), I1 = vec3(0.345, 0.383, 0.452), I2 = vec3(0.392, 0.435, 0.510), I3 = vec3(0.462, 0.505, 0.575);
        const vec3 RIME = vec3(0.600, 0.635, 0.680), FLESH = vec3(0.200, 0.172, 0.270);
        const vec3 C1 = vec3(0.165, 0.141, 0.220), C2 = vec3(0.235, 0.200, 0.322);
        const vec3 G2 = vec3(0.478, 0.290, 0.816), G3 = vec3(0.690, 0.502, 1.0);
        const vec3 GLINT = vec3(0.700, 0.720, 0.760);
        // a crack: the straight edges between plates of ice (cells 20 art pixels across), broken into open runs, since
        // closed cells with a dark seam read as cobbles (a noise contour's curves read as more veins)
        float crack(vec2 p) {
          vec2 q = p / 20.0, i = floor(q), f = fract(q);
          float d1 = 9.0, d2 = 9.0;
          for (int y = -1; y <= 1; y++)
            for (int x = -1; x <= 1; x++) {
              vec2 o = vec2(float(x), float(y));
              vec2 r = o + hash2(i + o) - f;
              float d = dot(r, r);
              if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
            }
          return (sqrt(d2) - sqrt(d1)) * 20.0 < 1.1 && vnoise(p * 0.03 + 333.0) > 0.6 ? 1.0 : 0.0;
        }
        void main() {
          // one art pixel at a time, like the terrain under it
          vec2 px = floor(vXZ * ${PPU.toFixed(1)});
          // looked up through a slow warp of under half a tile, so the edge wanders off the grid's staircase but stays
          // where a building may stand (Rime.tileOk): warped by two tiles, the crust ended a tile short of the legal
          // edge or past it, and the ghost went red over crust; the creeping look is the frost and veins ahead of it
          vec2 warp = (vec2(vnoise(px * 0.018 + 71.0), vnoise(px * 0.018 + 143.0)) - 0.5) * 12.0;
          vec2 uv = (px + warp + 0.5) / ${PPU.toFixed(1)} / ${WORLD.toFixed(1)};
          float f = texture2D(uRime, uv).r;
          // the crust within a tile: the fringe of veins and frost reaches that far ahead of it
          vec2 o = vec2(14.0 / ${PPU.toFixed(1)} / ${WORLD.toFixed(1)}, 0.0);
          float fo = max(max(texture2D(uRime, uv + o).r, texture2D(uRime, uv - o).r), max(texture2D(uRime, uv + o.yx).r, texture2D(uRime, uv - o.yx).r));
          if (f < 0.02 && fo < 0.02) discard;
          float n = vnoise(px * 0.11) * 0.6 + vnoise(px * 0.33) * 0.4;
          // (and a wobble a tile or so long, so the lip doesn't run along the grid's staircase)
          // (and rotten at the margin: blobs a few pixels across eat holes and bays into it and leave floes out ahead, so
          // its line breaks up instead of running as a cut edge)
          float bl = vnoise(px * 0.17 + 900.0) * 0.7 + vnoise(px * 0.45 + 950.0) * 0.3;
          float e = f + (n - 0.5) * 0.55 + (vnoise(px * 0.07 + 800.0) - 0.5) * 0.35 + (bl - 0.5) * 1.0;
          // past the edge, over the ground ahead of the crust: veins reaching out, and frost in broken drifts
          // (a crust that simply stopped read as a puddle, then as a sheet pasted on the map, not as something growing)
          if (e < 0.42) {
            float reach = max((e - 0.06) / 0.36, fo * 0.55 - 0.08);
            if (reach <= 0.0) discard;
            float tv = contour(px * 0.05 + vec2(vnoise(px * 0.05 + 211.0), vnoise(px * 0.05 + 223.0)) * 3.0, 0.05);
            // (spindlier on snow, where the light half of everything is lost: full width, the vein tips met in ink blots)
            float vw = (0.5 + 1.5 * reach) * (1.0 - 0.4 * SNOW);
            if (tv < vw) {
              gl_FragColor = vec4(tv < 0.9 * reach * (1.0 - 0.4 * SNOW) ? C1 : C2, 0.94);
              return;
            }
            // frost: single crystals, a lit pixel over its own shadow so it shows on grass and on snow alike, thick by the
            // edge and thinning out, gathered in drifts; specks only, never a tone the eye takes for more crust
            float dens = 0.2 * min(1.0, reach * 1.4) * (1.0 - 0.33 * SNOW) * step(0.42, vnoise(px * 0.09 + 601.0));
            if (hash(px + 7.7) > 1.0 - dens) { gl_FragColor = vec4(RIME, 0.94); return; }
            if (hash(px - vec2(0.0, 1.0) + 7.7) > 1.0 - dens) { gl_FragColor = vec4(I0, 0.94); return; }
            discard;
          }
          float h = hash(px);
          // the body: a sheet of ice over the flesh, swollen into soft lumps lit from the upper left like the terrain: one
          // tone with lit crowns and a little shade, its range carried by veins, cracks and frost (lumps in three or four
          // steps blotched the crust into camouflage)
          float H = vnoise(px * 0.05) * 0.65 + vnoise(px * 0.12 + 37.0) * 0.35;
          vec2 pl = px + vec2(-1.2, -1.6);
          float lit = (H - vnoise(pl * 0.05) * 0.65 - vnoise(pl * 0.12 + 37.0) * 0.35) * 10.0;
          // (shaded by the light's direction alone: shade by depth put dark blots in every hollow)
          float t = 0.5 + lit * 0.6;
          vec3 c = t < 0.3 ? I1 : t < 0.72 ? I2 : I3;
          // glassy sheen: now and then a short diagonal glint across a lit crown, as on a frozen sheet
          if (lit > 0.2 && hash(vec2(floor(px.x - px.y), floor((px.x + px.y) / 6.0))) > 0.985) c = RIME;
          // hoar frost: sparse flecks gathered in drifts on the lit crowns (never as pale as the drones' ice)
          if (H > 0.55 && lit > 0.05 && h > 0.93 && vnoise(px * 0.07 + 501.0) > 0.6) c = RIME;
          // wet sheen: now and then a single pixel on a lump's crown, facing the light
          if (H > 0.66 && lit > 0.2 && h > 0.988) c = GLINT;
          // cracks in the ice: a dark line with its lower lip catching the light
          if (crack(px) > 0.5) c = I0;
          else if (crack(px - vec2(0.0, 1.0)) > 0.5) c = I3;
          // veins: the flesh under the ice, a dark violet core wandering between the lumps in a soft band of shadow
          // (long and warped, so they don't close into rings), and pores breathing the Mouth's light; capillaries between
          vec2 w = px * 0.018 + vec2(vnoise(px * 0.04 + 11.0), vnoise(px * 0.04 + 23.0)) * 2.0;
          float vd = contour(w + 5.0, 0.018);
          float width = 0.8 + vnoise(px * 0.04 + 77.0) * 0.7;
          float run = vnoise(px * 0.04 + 41.0);
          if (vd < width && run > 0.28) {
            c = vd < width - 0.9 ? C1 : C2;
            // a pore: a few pixels of light on the vein, each on its own slow breath (view time, never the sim's)
            vec2 cell = floor(px / 7.0);
            float pore = hash(cell + 3.0);
            if (vd < 0.9 && pore > 0.9) {
              float breath = 0.5 + 0.5 * sin(uTime * 1.7 + pore * 40.0);
              c = vd < 0.45 && breath > 0.45 ? G3 : G2;
            }
          } else if (vd < width + 1.8 && run > 0.24) {
            c = mix(c, FLESH, 0.4);
          } else if (contour(px * 0.07 + vec2(vnoise(px * 0.09 + 51.0), vnoise(px * 0.09 + 63.0)) * 1.5, 0.07) < 0.5 && vnoise(px * 0.05 + 141.0) > 0.5) {
            c = mix(c, FLESH, 0.3);
          }
          float a = 0.94;
          // the rim: the crust thins to a dark lip of flesh over the ground, broken here and there, with a lit, frosted
          // line just inside it, and hoar gathered thicker along the growing edge
          if (e < 0.5) {
            float lip = 0.45 + (vnoise(px * 0.21 + 3.0) - 0.5) * 0.04;
            if (e < lip) c = vnoise(px * 0.25 + 9.0) > 0.3 ? (h > 0.5 ? C1 : C2) : mix(c, I0, 0.4);
            else if (e < lip + 0.018) c = h > 0.8 ? RIME : I3;
            else c = mix(c, I0, 0.4);
          } else if (e < 0.6 && h > 0.86) c = RIME;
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

  /** Copy the grid into the texture when it has changed (a ring of tiles every two seconds, at most), and breathe. */
  refresh(owner: Uint8Array, version: number, dt: number) {
    const u = (this.mesh.material as THREE.ShaderMaterial).uniforms.uTime;
    u.value = (u.value + dt) % 1000;
    if (version === this.seen) return;
    this.seen = version;
    for (let i = 0; i < owner.length; i++) this.data[i] = owner[i] ? 255 : 0;
    this.tex.needsUpdate = true;
  }
}
