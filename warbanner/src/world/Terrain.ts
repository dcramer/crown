import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';
import { GameMap, Ground, N, TILE, VS, WORLD } from './GameMap';
import { patchFog, fowUniforms, FOW_FRAG_APPLY } from './FogOfWar';
import { makeTerrainDetail } from '../render/textures';
import { mulberry32, s2l, smoothstep, clamp } from '../core/util';

type RGB = [number, number, number];
const srgb = (r: number, g: number, b: number): RGB => [s2l(r), s2l(g), s2l(b)];

const COL = {
  grassA: srgb(0.26, 0.38, 0.13),
  grassB: srgb(0.34, 0.45, 0.17),
  grassC: srgb(0.45, 0.47, 0.22),
  moss: srgb(0.18, 0.27, 0.1),
  clover: srgb(0.28, 0.42, 0.18),
  forest: srgb(0.12, 0.18, 0.07),
  dirt: srgb(0.55, 0.42, 0.26),
  dirtDark: srgb(0.42, 0.31, 0.19),
  sand: srgb(0.8, 0.71, 0.48),
  shallow: srgb(0.33, 0.36, 0.27),
  deep: srgb(0.2, 0.26, 0.24),
  rock: srgb(0.5, 0.48, 0.45),
  rockDark: srgb(0.3, 0.29, 0.28),
};

export class Terrain {
  readonly mesh: THREE.Mesh;
  readonly water: THREE.Mesh;
  readonly heightTex: THREE.DataTexture;
  readonly colors: Float32Array;
  private waterU: Record<string, THREE.IUniform>;

  constructor(
    private map: GameMap,
    sunDir: THREE.Vector3,
  ) {
    this.colors = this.computeColors();
    this.mesh = this.buildMesh();
    this.heightTex = this.buildHeightTex();
    const w = this.buildWater(sunDir);
    this.water = w.mesh;
    this.waterU = w.uniforms;
  }

  private computeColors(): Float32Array {
    const m = this.map;
    const out = new Float32Array(VS * VS * 3);
    const n1 = createNoise2D(mulberry32(11)),
      n2 = createNoise2D(mulberry32(12)),
      n3 = createNoise2D(mulberry32(13));
    const tileCol = (tx: number, tz: number, vx: number, vz: number): RGB => {
      tx = clamp(tx, 0, N - 1);
      tz = clamp(tz, 0, N - 1);
      const i = tz * N + tx;
      const g = m.ground[i];
      const a = n1(vx * 0.06, vz * 0.06) * 0.5 + 0.5;
      const b = n2(vx * 0.17, vz * 0.17) * 0.5 + 0.5;
      switch (g) {
        case Ground.Grass: {
          let c = mix(COL.grassA, COL.grassB, a);
          c = mix(c, COL.grassC, smoothstep(0.6, 0.9, b) * 0.5);
          const macro = n1(vx * 0.018 + 40, vz * 0.018) * 0.5 + 0.5;
          c = mix(c, COL.moss, smoothstep(0.55, 0.85, macro) * 0.65);
          c = mix(c, COL.clover, smoothstep(0.7, 0.95, n2(vx * 0.11 + 9, vz * 0.11)) * 0.5);
          // darker ground near forest edges (canopy shade)
          let shade = 0;
          for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (m.hasTree(tx + dx, tz + dz)) shade++;
          c = mix(c, COL.forest, Math.min(0.55, shade * 0.04));
          if (m.trees[i]) c = mix(c, COL.forest, 0.75);
          if (m.shore[i] <= 1) c = mix(c, COL.sand, 0.85);
          else if (m.shore[i] <= 2) c = mix(c, COL.sand, 0.3);
          return c;
        }
        case Ground.Dirt: {
          let c = mix(COL.dirt, COL.dirtDark, b * 0.7);
          const macro = n1(vx * 0.05 + 17, vz * 0.05) * 0.5 + 0.5;
          c = mix(c, COL.moss, smoothstep(0.55, 0.85, macro) * 0.45);
          c = mix(c, COL.rockDark, smoothstep(0.82, 0.95, n2(vx * 0.35, vz * 0.35)) * 0.35);
          if (m.trees[i]) c = mix(c, COL.forest, 0.6);
          if (m.shore[i] <= 1) c = mix(c, COL.sand, 0.7);
          return c;
        }
        case Ground.Shallow:
          return COL.shallow;
        case Ground.Water:
          return COL.deep;
        default:
          return mix(COL.rock, COL.rockDark, b);
      }
    };
    for (let vz = 0; vz < VS; vz++)
      for (let vx = 0; vx < VS; vx++) {
        const fx = vx / TILE - 0.5,
          fz = vz / TILE - 0.5;
        let r = 0,
          g = 0,
          b = 0,
          w = 0;
        for (let dz = -1; dz <= 2; dz++)
          for (let dx = -1; dx <= 2; dx++) {
            const tx = Math.floor(fx) + dx,
              tz = Math.floor(fz) + dz;
            const d = Math.hypot(tx - fx, tz - fz);
            const k = Math.max(0, 1.45 - d) ** 2;
            if (k <= 0) continue;
            const c = tileCol(tx, tz, vx, vz);
            r += c[0] * k;
            g += c[1] * k;
            b += c[2] * k;
            w += k;
          }
        const v = 0.92 + n3(vx * 0.4, vz * 0.4) * 0.08;
        const i = (vz * VS + vx) * 3;
        out[i] = (r / w) * v;
        out[i + 1] = (g / w) * v;
        out[i + 2] = (b / w) * v;
      }
    return out;
  }

  private buildMesh() {
    const geo = new THREE.PlaneGeometry(WORLD, WORLD, WORLD, WORLD);
    geo.rotateX(-Math.PI / 2);
    geo.translate(WORLD / 2, 0, WORLD / 2);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setY(i, this.map.heights[i]);
    geo.computeVertexNormals();
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    const detail = makeTerrainDetail();
    detail.map.repeat.set(40, 40);
    detail.normal.repeat.set(40, 40);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, map: detail.map, normalMap: detail.normal, normalScale: new THREE.Vector2(0.7, 0.7) });
    patchFog(mat, undefined, 'terrain');
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.name = 'terrain';
    return mesh;
  }

  private buildHeightTex() {
    const data = new Uint16Array(VS * VS);
    const m = this.map;
    for (let i = 0; i < VS * VS; i++) data[i] = THREE.DataUtils.toHalfFloat((m.heights[i] - m.minH) / (m.maxH - m.minH));
    const t = new THREE.DataTexture(data, VS, VS, THREE.RedFormat, THREE.HalfFloatType);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }

  private buildWater(sunDir: THREE.Vector3) {
    const geo = new THREE.PlaneGeometry(WORLD + 200, WORLD + 200, 1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.translate(WORLD / 2, -0.12, WORLD / 2);
    const uniforms: Record<string, THREE.IUniform> = {
      uTime: { value: 0 },
      uHeight: { value: this.heightTex },
      uHRange: { value: new THREE.Vector2(this.map.minH, this.map.maxH) },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunColor: { value: new THREE.Color(1.0, 0.92, 0.75).multiplyScalar(3.0) },
      uDeep: { value: new THREE.Color(0.01, 0.07, 0.16) },
      uShallow: { value: new THREE.Color(0.02, 0.22, 0.28) },
      uSkyHorizon: { value: new THREE.Color(0.36, 0.5, 0.6) },
      uSkyZenith: { value: new THREE.Color(0.2, 0.36, 0.62) },
      uFowTex: fowUniforms.uFowTex,
      uFowOn: fowUniforms.uFowOn,
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec3 vWorld;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform sampler2D uHeight;
        uniform vec2 uHRange;
        uniform vec3 uSunDir, uSunColor, uDeep, uShallow, uSkyHorizon, uSkyZenith;
        uniform sampler2D uFowTex;
        uniform float uFowOn;
        varying vec3 vWorld;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
        }
        float waves(vec2 p) {
          float t = uTime;
          return vnoise(p * 0.45 + vec2(t * 0.22, t * 0.1)) * 0.5 + vnoise(p * 1.0 + vec2(-t * 0.28, t * 0.35)) * 0.25
               + vnoise(p * 2.3 + vec2(t * 0.5, -t * 0.4)) * 0.12 + vnoise(p * 5.0 + vec2(-t * 0.8, -t * 0.6)) * 0.05;
        }
        void main() {
          vec2 uv = clamp(vWorld.xz / ${WORLD.toFixed(1)}, 0.0, 1.0);
          float th = mix(uHRange.x, uHRange.y, texture2D(uHeight, uv).r);
          bool outside = vWorld.x < 0.0 || vWorld.z < 0.0 || vWorld.x > ${WORLD.toFixed(1)} || vWorld.z > ${WORLD.toFixed(1)};
          float depth = outside ? 3.0 : max(0.0, vWorld.y - th);
          vec2 p = vWorld.xz;
          float e = 0.12;
          float h0 = waves(p);
          vec3 n = normalize(vec3((h0 - waves(p + vec2(e, 0.0))) / e * 0.55, 1.0, (h0 - waves(p + vec2(0.0, e))) / e * 0.55));
          vec3 V = normalize(cameraPosition - vWorld);
          float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
          vec3 R = reflect(-V, n);
          vec3 sky = mix(uSkyHorizon, uSkyZenith, smoothstep(0.0, 0.6, R.y));
          float sd = max(dot(R, uSunDir), 0.0);
          float glint = step(0.975, vnoise(p * 2.2 + uTime * 0.7)) * pow(sd, 10.0);
          float spec = pow(sd, 300.0) * 7.0 + pow(sd, 30.0) * 0.2 + glint * 2.5;
          float dk = smoothstep(0.0, 2.2, depth);
          vec3 deepVar = uDeep * (0.75 + 0.6 * vnoise(p * 0.035 + uTime * 0.01)) + vec3(0.0, 0.05, 0.06) * vnoise(p * 0.11 - uTime * 0.02);
          vec3 water = mix(uShallow, deepVar, dk);
          // wind streaks and whitecap glints on open water
          vec2 wp = p + vec2(vnoise(p * 0.05) * 18.0, vnoise(p * 0.05 + 7.3) * 18.0);
          mat2 rot = mat2(0.82, -0.57, 0.57, 0.82);
          vec2 q1 = rot * wp, q2 = mat2(0.94, 0.34, -0.34, 0.94) * wp;
          float streak = smoothstep(0.66, 0.92, vnoise(vec2(q1.x * 0.07 + uTime * 0.1, q1.y * 0.35))) * 0.6
                       + smoothstep(0.7, 0.95, vnoise(vec2(q2.x * 0.13 - uTime * 0.08, q2.y * 0.6))) * 0.4;
          water += vec3(0.05, 0.08, 0.1) * streak * dk;
          float caus = pow(vnoise(p * 1.4 + vec2(uTime * 0.5, -uTime * 0.3)) * vnoise(p * 1.9 - vec2(uTime * 0.4, uTime * 0.25)), 2.0);
          water += vec3(0.2, 0.4, 0.38) * caus * (1.0 - dk) * 0.45;
          vec3 col = mix(water, sky, fres * 0.6) + uSunColor * spec;
          float foamN = vnoise(p * 0.9 + uTime * 0.25) * 0.6 + vnoise(p * 2.1 - uTime * 0.3) * 0.4;
          float band = 0.5 + 0.5 * sin(depth * 10.0 - uTime * 1.6 + foamN * 3.0);
          float foam = smoothstep(0.28, 0.05, depth) * smoothstep(0.62, 0.95, band) * foamN;
          foam += smoothstep(0.16, 0.02, depth) * (0.55 + 0.35 * sin(uTime * 1.3 + p.x * 0.7 + p.y * 0.5));
          col = mix(col, vec3(0.9, 0.95, 0.95), clamp(foam, 0.0, 1.0) * 0.8);
          float alpha = clamp(smoothstep(0.0, 0.12, depth) * (0.38 + dk * 0.6) + fres * 0.15 + foam * 0.45, 0.0, 0.98);
          gl_FragColor = vec4(col, alpha);
          vec2 vFowXZ = clamp(vWorld.xz, vec2(0.5), vec2(${(WORLD - 0.5).toFixed(1)}));
          ${FOW_FRAG_APPLY}
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    return { mesh, uniforms };
  }

  update(t: number) {
    this.waterU.uTime.value = t;
  }

  /** Wear a dirt path between two world points. */
  paintPath(ax: number, az: number, bx: number, bz: number, width = 0.8) {
    const attr = this.mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1) return;
    const steps = Math.ceil(len);
    const touched = new Set<number>();
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const wob = Math.sin(t * 9 + ax) * 0.8;
      const px = ax + (bx - ax) * t + ((bz - az) / len) * wob,
        pz = az + (bz - az) * t - ((bx - ax) / len) * wob;
      for (let vz = Math.floor(pz - width - 1); vz <= pz + width + 1; vz++)
        for (let vx = Math.floor(px - width - 1); vx <= px + width + 1; vx++) {
          if (vx < 0 || vz < 0 || vx > WORLD || vz > WORLD) continue;
          const i = vz * VS + vx;
          if (touched.has(i)) continue;
          const d = Math.hypot(vx - px, vz - pz);
          const kk = smoothstep(width + 0.6, width * 0.3, d) * 0.5;
          if (kk <= 0.05) continue;
          touched.add(i);
          const c = mix(COL.dirt, COL.dirtDark, 0.4 + Math.sin(vx * 1.3 + vz * 2.1) * 0.3);
          const j = i * 3;
          arr[j] += (c[0] - arr[j]) * kk;
          arr[j + 1] += (c[1] - arr[j + 1]) * kk;
          arr[j + 2] += (c[2] - arr[j + 2]) * kk;
        }
    }
    attr.needsUpdate = true;
  }

  /** Paint a soft, trodden-earth apron around a building footprint into the terrain. */
  paintDirt(tx: number, tz: number, size: number) {
    const attr = this.mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const x0 = tx * TILE,
      z0 = tz * TILE,
      x1 = (tx + size) * TILE,
      z1 = (tz + size) * TILE;
    const pad = 2.0;
    const dirt = COL.dirt,
      dark = COL.dirtDark;
    for (let vz = Math.max(0, Math.floor(z0 - pad)); vz <= Math.min(WORLD, Math.ceil(z1 + pad)); vz++)
      for (let vx = Math.max(0, Math.floor(x0 - pad)); vx <= Math.min(WORLD, Math.ceil(x1 + pad)); vx++) {
        const dx = Math.max(x0 - vx, 0, vx - x1),
          dz = Math.max(z0 - vz, 0, vz - z1);
        const d = Math.hypot(dx, dz) + Math.sin(vx * 1.7 + vz * 0.9) * 0.5 + Math.cos(vx * 0.6 - vz * 1.3) * 0.4;
        const k = smoothstep(pad, 0.2, d) * 0.6;
        if (k <= 0) continue;
        const i = (vz * VS + vx) * 3;
        const c = mix(dirt, dark, 0.5 + Math.sin(vx * 2.1 + vz * 1.7) * 0.5);
        arr[i] += (c[0] - arr[i]) * k;
        arr[i + 1] += (c[1] - arr[i + 1]) * k;
        arr[i + 2] += (c[2] - arr[i + 2]) * k;
      }
    attr.needsUpdate = true;
  }
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
