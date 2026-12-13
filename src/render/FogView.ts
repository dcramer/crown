/**
 * The fog of war as drawn: shader uniforms and patches for every material, the overlay, and the
 * texture blurred from the sim's sight grid (src/world/FogOfWar.ts). View-only: headless games
 * never build it, and nothing here may feed back into the sim.
 */
import * as THREE from 'three';
import { N, WORLD } from '../world/GameMap';
import type { FogOfWar } from '../world/FogOfWar';

// (all seen until a game's fog takes over: a sprite veiled by its foot drawn outside a fogged game shows)
const blank = new THREE.DataTexture(new Uint8Array(N * N).fill(255), N, N, THREE.RedFormat);
blank.needsUpdate = true;

/** Shared uniforms so any material can be patched without a Game reference. */
export const fowUniforms = {
  uFowTex: { value: blank as THREE.DataTexture },
  uFowOn: { value: 1 },
};

const VERT = /* glsl */ `
{
  vec4 fowWorld = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    fowWorld = instanceMatrix * fowWorld;
  #endif
  fowWorld = modelMatrix * fowWorld;
  vFowXZ = fowWorld.xz;
}
`;
const FOW_FRAG_APPLY = /* glsl */ `
{
  float fow = mix(1.0, texture2D(uFowTex, vFowXZ / ${WORLD.toFixed(1)}).r, uFowOn);
  float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
  gl_FragColor.rgb = mix(mix(vec3(lum), gl_FragColor.rgb, 0.55) * vec3(0.85, 0.85, 0.95), gl_FragColor.rgb, smoothstep(0.3, 0.75, fow)) * smoothstep(0.0, 1.0, fow) * mix(0.75, 1.0, smoothstep(0.45, 0.8, fow));
}
`;

export function patchFog<T extends THREE.Material>(mat: T, extra?: (shader: THREE.WebGLProgramParametersWithUniforms) => void, key = ''): T {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFowTex = fowUniforms.uFowTex;
    shader.uniforms.uFowOn = fowUniforms.uFowOn;
    shader.vertexShader = 'varying vec2 vFowXZ;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT);
    shader.fragmentShader =
      'uniform sampler2D uFowTex;\nuniform float uFowOn;\nvarying vec2 vFowXZ;\n' +
      shader.fragmentShader.replace('#include <dithering_fragment>', FOW_FRAG_APPLY + '\n#include <dithering_fragment>');
    extra?.(shader);
  };
  mat.customProgramCacheKey = () => 'fow' + key;
  return mat;
}

/**
 * A standing sprite's veil, read once at its foot (`fowFoot(xz)`): 0 where its foot was never seen (not drawn), 0.5
 * remembered, 1 in sight, at the overlay's own steps. The overlay lies on the ground, so it veiled a tree or a tower by
 * the ground behind it on screen: crowns and roofs on explored ground were cut off where they rose over the shroud.
 * Sprites that veil themselves so set FOG_MASK in the stencil, and the overlay leaves their pixels alone.
 */
export const FOW_FOOT = /* glsl */ `
uniform sampler2D uFowTex;
float fowFoot(vec2 xz) { float f = texture2D(uFowTex, xz / ${WORLD.toFixed(1)}).r; return f < 0.18 ? 0.0 : f < 0.62 ? 0.5 : 1.0; }
`;
/** The veil itself, in the fragment shader: half the overlay's fog colour where the foot is remembered. */
export const FOW_VEIL = /* glsl */ `
vec3 fowVeil(vec3 c, float v) { return v < 0.75 ? mix(c, vec3(0.155, 0.135, 0.115), 0.5) : c; }
`;
/** The stencil bit a self-veiled sprite sets (bit 0 is the woods' x-ray mark, TreeSprites.ts). */
export const FOG_MASK = 2;
export const fogMasked = { stencilWrite: true, stencilRef: FOG_MASK, stencilWriteMask: FOG_MASK, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp } as const;

/** The blurred fog texture, rebuilt from sight in the frame whenever sight has changed. */
export class FogTexture {
  private data = new Uint8Array(N * N);
  private tmp = new Float32Array(N * N);
  readonly texture: THREE.DataTexture;
  private seen = -1;

  constructor(private fog: FogOfWar) {
    this.texture = new THREE.DataTexture(this.data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.needsUpdate = true;
    fowUniforms.uFowTex.value = this.texture;
  }

  /** Blur sight into the texture: once per sight update (every 0.12 s of game time), from the frame. */
  refresh() {
    if (this.seen === this.fog.version) return;
    this.seen = this.fog.version;
    const vis = this.fog.visible;
    const tmp = this.tmp;
    for (let i = 0; i < N * N; i++) tmp[i] = Math.max(vis[i], this.fog.explored[i] * 0.5);
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        let s = 0,
          c = 0;
        for (let dz = -1; dz <= 1; dz++) {
          const zz = z + dz;
          if (zz < 0 || zz >= N) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= N) continue;
            s += tmp[zz * N + xx];
            c++;
          }
        }
        this.data[z * N + x] = Math.round((s / c) * 255);
      }
    this.texture.needsUpdate = true;
  }
}

/**
 * Fog drawn over everything: black where never seen, a dithered dark veil where
 * explored but out of sight. Dithering happens on the frame's own texel grid.
 */
export function fogOverlay(fog: FogTexture) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    // (not over a sprite that veiled itself by its foot: FOW_FOOT)
    stencilWrite: true,
    stencilWriteMask: 0,
    stencilRef: FOG_MASK,
    stencilFuncMask: FOG_MASK,
    stencilFunc: THREE.NotEqualStencilFunc,
    uniforms: { uFow: { value: fog.texture } },
    vertexShader: /* glsl */ `
      varying vec2 vXZ;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vXZ = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uFow; varying vec2 vXZ;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        // cut at the frame's own texel (32 a world unit at the opening zooms, 16 and 8 wider out): at the art pixel,
        // in clumps of 2 and 4, the veil's edge stepped in 12 and 24px blocks, the coarsest thing in a player's frame
        float grain = exp2(floor(log2(1.0 / max(abs(dFdx(vXZ.x)), 1e-4)) + 0.5));
        vec2 px = floor(vXZ * grain);
        vec2 q = px * (8.0 / grain); // the same spot in art pixels: the wobble keeps its shape at every zoom
        float f = texture2D(uFow, (px + 0.5) / grain / ${WORLD.toFixed(1)}).r;
        // the edge breaks up in clumps of four, two and one texels, in a narrow band: a ragged line with crumbs, not
        // a spray (an ordered dither drew a regular checker; single texels over a wide band read as airbrush)
        float b = hash(floor(px / 4.0) + 71.0) * 0.5 + hash(floor(px / 2.0)) * 0.3 + hash(px) * 0.2;
        // explored memory is per tile: a slow wobble plus wider dither bands turn its square
        // edges into ragged, dithered ones like the round sight edges
        // (only where something has been seen: the wobble on never-seen ground punched dotted holes in the shroud)
        // (and not on remembered ground away from an edge: memory sits at 0.5, the foot of the veil's band, so the
        // wobble cut clear clumps through every remembered field, pale green by day and pale blue at night)
        f += (sin(q.x * 0.13 + q.y * 0.05) + sin(q.y * 0.11 - q.x * 0.07) + sin((q.x + q.y) * 0.031)) * 0.045 * smoothstep(0.02, 0.15, f) * smoothstep(0.03, 0.1, abs(f - 0.5));
        float a = 0.0;
        if (f < 0.18 + (b - 0.5) * 0.1) a = 1.0;
        else if (f < 0.62 + (b - 0.5) * 0.1) a = 0.5;
        if (a == 0.0) discard;
        // the unknown is the direction's warm brown-black, never pure black: about (17,15,10) once the
        // screen grade's contrast curve is through with it (darker values were clamped to 0)
        gl_FragColor = vec4(0.155, 0.135, 0.115, a);
      }`,
  });
  const g = new THREE.PlaneGeometry(WORLD + 40, WORLD + 40);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  m.position.set(WORLD / 2, 0, WORLD / 2);
  m.renderOrder = 50;
  m.frustumCulled = false;
  return m;
}
