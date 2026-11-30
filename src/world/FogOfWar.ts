import * as THREE from 'three';
import { MAP_TILES, TILE, WORLD } from './constants';

const N = MAP_TILES;
const blank = new Uint8Array(N * N);

/** Shared uniforms so any material can be patched without a Game reference. */
export const fowUniforms = {
  uFowTex: { value: new THREE.DataTexture(blank, N, N, THREE.RedFormat) as THREE.DataTexture },
  uFowOn: { value: 1 },
};

const FOW_VERT_DECL = /* glsl */ `
varying vec2 vFowXZ;
`;
const FOW_VERT = /* glsl */ `
{
  vec4 fowWorld = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    fowWorld = instanceMatrix * fowWorld;
  #endif
  fowWorld = modelMatrix * fowWorld;
  vFowXZ = fowWorld.xz;
}
`;
const FOW_FRAG_DECL = /* glsl */ `
uniform sampler2D uFowTex;
uniform float uFowOn;
varying vec2 vFowXZ;
`;
export const FOW_FRAG_APPLY = /* glsl */ `
{
  float fow = mix(1.0, texture2D(uFowTex, vFowXZ / ${WORLD.toFixed(1)}).r, uFowOn);
  float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
  gl_FragColor.rgb = mix(vec3(lum) * 0.85, gl_FragColor.rgb, smoothstep(0.3, 0.75, fow)) * smoothstep(0.0, 1.0, fow);
}
`;

function fowOnBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.uniforms.uFowTex = fowUniforms.uFowTex;
  shader.uniforms.uFowOn = fowUniforms.uFowOn;
  shader.vertexShader = FOW_VERT_DECL + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + FOW_VERT);
  shader.fragmentShader =
    FOW_FRAG_DECL + shader.fragmentShader.replace('#include <dithering_fragment>', FOW_FRAG_APPLY + '\n#include <dithering_fragment>');
}

/** Patch a built-in material so it is darkened by the fog of war. */
export function patchFog<T extends THREE.Material>(mat: T, extra?: (shader: THREE.WebGLProgramParametersWithUniforms) => void, key = ''): T {
  mat.onBeforeCompile = (shader) => {
    fowOnBeforeCompile(shader);
    extra?.(shader);
  };
  mat.customProgramCacheKey = () => 'fow' + key;
  return mat;
}

export class FogOfWar {
  readonly visible = new Float32Array(N * N);
  readonly explored = new Uint8Array(N * N);
  private data = new Uint8Array(N * N);
  private tmp = new Float32Array(N * N);
  readonly texture: THREE.DataTexture;
  revealAll = false;

  constructor() {
    this.texture = new THREE.DataTexture(this.data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.needsUpdate = true;
    fowUniforms.uFowTex.value = this.texture;
  }

  update(sources: { x: number; z: number; r: number }[]) {
    const vis = this.visible;
    vis.fill(0);
    for (const s of sources) {
      const cx = s.x / TILE,
        cz = s.z / TILE,
        r = s.r / TILE;
      const x0 = Math.max(0, Math.floor(cx - r - 1)),
        x1 = Math.min(N - 1, Math.ceil(cx + r + 1));
      const z0 = Math.max(0, Math.floor(cz - r - 1)),
        z1 = Math.min(N - 1, Math.ceil(cz + r + 1));
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
          const v = Math.min(1, Math.max(0, (r - d) / 1.5 + 0.5));
          const i = z * N + x;
          if (v > vis[i]) vis[i] = v;
          if (v > 0.3) this.explored[i] = 1;
        }
      }
    }
    if (this.revealAll) {
      vis.fill(1);
      this.explored.fill(1);
    }
    const tmp = this.tmp;
    for (let i = 0; i < N * N; i++) tmp[i] = Math.max(vis[i], this.explored[i] * 0.42);
    // 3x3 blur for soft shroud edges
    for (let z = 0; z < N; z++) {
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
    }
    this.texture.needsUpdate = true;
  }

  isVisible(x: number, z: number): boolean {
    const tx = Math.floor(x / TILE),
      tz = Math.floor(z / TILE);
    if (tx < 0 || tz < 0 || tx >= N || tz >= N) return false;
    return this.visible[tz * N + tx] > 0.35;
  }

  isExplored(x: number, z: number): boolean {
    const tx = Math.floor(x / TILE),
      tz = Math.floor(z / TILE);
    if (tx < 0 || tz < 0 || tx >= N || tz >= N) return false;
    return this.explored[tz * N + tx] === 1;
  }
}
