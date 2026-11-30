import * as THREE from 'three';
import { WATER_LEVEL, WORLD } from './constants';
import { fowUniforms, FOW_FRAG_APPLY } from './FogOfWar';
import type { Terrain } from './Terrain';

export class Water {
  readonly mesh: THREE.Mesh;
  readonly uniforms: Record<string, THREE.IUniform>;

  constructor(terrain: Terrain, sunDir: THREE.Vector3) {
    const geo = new THREE.PlaneGeometry(WORLD, WORLD, 1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.translate(WORLD / 2, WATER_LEVEL, WORLD / 2);
    this.uniforms = {
      uTime: { value: 0 },
      uHeight: { value: terrain.heightTex },
      uHRange: { value: new THREE.Vector2(terrain.minH, terrain.maxH) },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunColor: { value: new THREE.Color(1.0, 0.86, 0.66).multiplyScalar(3.2) },
      uDeep: { value: new THREE.Color(0.012, 0.06, 0.09) },
      uShallow: { value: new THREE.Color(0.05, 0.26, 0.26) },
      uSkyHorizon: { value: new THREE.Color(0.75, 0.72, 0.68) },
      uSkyZenith: { value: new THREE.Color(0.22, 0.38, 0.6) },
      uFowTex: fowUniforms.uFowTex,
      uFowOn: fowUniforms.uFowOn,
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec3 vWorld;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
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
          float h = 0.0;
          h += vnoise(p * 0.35 + vec2(t * 0.25, t * 0.12)) * 0.5;
          h += vnoise(p * 0.8 + vec2(-t * 0.3, t * 0.4)) * 0.25;
          h += vnoise(p * 1.9 + vec2(t * 0.6, -t * 0.5)) * 0.12;
          h += vnoise(p * 4.3 + vec2(-t * 0.9, -t * 0.7)) * 0.05;
          return h;
        }
        void main() {
          vec2 uv = vWorld.xz / ${WORLD.toFixed(1)};
          float th = mix(uHRange.x, uHRange.y, texture2D(uHeight, uv).r);
          float depth = max(0.0, vWorld.y - th);

          vec2 p = vWorld.xz;
          float e = 0.12;
          float h0 = waves(p);
          vec3 n = normalize(vec3((h0 - waves(p + vec2(e, 0.0))) / e * 0.35, 1.0, (h0 - waves(p + vec2(0.0, e))) / e * 0.35));

          vec3 V = normalize(cameraPosition - vWorld);
          float ndv = max(dot(n, V), 0.0);
          float fres = 0.03 + 0.97 * pow(1.0 - ndv, 5.0);
          vec3 R = reflect(-V, n);
          vec3 sky = mix(uSkyHorizon, uSkyZenith, smoothstep(0.0, 0.6, R.y));
          float spec = pow(max(dot(R, uSunDir), 0.0), 380.0) * 9.0 + pow(max(dot(R, uSunDir), 0.0), 40.0) * 0.25;

          float dk = smoothstep(0.0, 2.8, depth);
          vec3 water = mix(uShallow, uDeep, dk);
          // caustic shimmer in the shallows
          float caus = pow(vnoise(p * 1.3 + vec2(uTime * 0.5, -uTime * 0.3)) * vnoise(p * 1.7 - vec2(uTime * 0.4, uTime * 0.2)), 2.0);
          water += vec3(0.25, 0.4, 0.35) * caus * (1.0 - dk) * 0.8;

          vec3 col = mix(water, sky, fres) + uSunColor * spec;

          // shoreline foam bands
          float foamN = vnoise(p * 0.9 + uTime * 0.25) * 0.6 + vnoise(p * 2.1 - uTime * 0.3) * 0.4;
          float band = 0.5 + 0.5 * sin(depth * 14.0 - uTime * 1.8 + foamN * 3.0);
          float foam = smoothstep(0.45, 0.05, depth) * smoothstep(0.55, 0.95, band) * foamN;
          foam += smoothstep(0.1, 0.0, depth) * 0.6;
          col = mix(col, vec3(0.85, 0.9, 0.88), clamp(foam, 0.0, 1.0) * 0.75);

          float alpha = clamp(smoothstep(0.0, 0.25, depth) * (0.62 + dk * 0.35) + fres * 0.3 + foam * 0.4, 0.0, 0.97);
          gl_FragColor = vec4(col, alpha);
          vec2 vFowXZ = vWorld.xz;
          ${FOW_FRAG_APPLY}
        }
      `,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.renderOrder = 2;
    this.mesh.name = 'water';
  }

  update(t: number) {
    this.uniforms.uTime.value = t;
  }
}
