import * as THREE from 'three';
import { WORLD } from '../world/GameMap';
import { fowUniforms } from '../render/FogView';

export interface ParticleOpts {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  life: number;
  size: number;
  sizeEnd?: number;
  r: number;
  g: number;
  b: number;
  a?: number;
  /** Color the particle fades towards. */
  r2?: number;
  g2?: number;
  b2?: number;
  drag?: number;
  gravity?: number;
  rot?: number;
  rotV?: number;
}

/** Camera-facing instanced quads, CPU simulated. */
export class ParticleSystem {
  readonly mesh: THREE.Mesh;
  private count = 0;
  private px: Float32Array;
  private py: Float32Array;
  private pz: Float32Array;
  private vx: Float32Array;
  private vy: Float32Array;
  private vz: Float32Array;
  private life: Float32Array;
  private maxLife: Float32Array;
  private s0: Float32Array;
  private s1: Float32Array;
  private c0: Float32Array;
  private c1: Float32Array;
  private a0: Float32Array;
  private drag: Float32Array;
  private grav: Float32Array;
  private rot: Float32Array;
  private rotV: Float32Array;
  private aPos: THREE.InstancedBufferAttribute;
  private aCol: THREE.InstancedBufferAttribute;
  private aSR: THREE.InstancedBufferAttribute;
  private geo: THREE.InstancedBufferGeometry;

  constructor(
    private max: number,
    texture: THREE.Texture,
    additive: boolean,
  ) {
    const F = (n: number) => new Float32Array(n);
    this.px = F(max);
    this.py = F(max);
    this.pz = F(max);
    this.vx = F(max);
    this.vy = F(max);
    this.vz = F(max);
    this.life = F(max);
    this.maxLife = F(max);
    this.s0 = F(max);
    this.s1 = F(max);
    this.c0 = F(max * 3);
    this.c1 = F(max * 3);
    this.a0 = F(max);
    this.drag = F(max);
    this.grav = F(max);
    this.rot = F(max);
    this.rotV = F(max);

    const base = new THREE.PlaneGeometry(1, 1);
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.index = base.index;
    this.geo.setAttribute('position', base.getAttribute('position'));
    this.geo.setAttribute('uv', base.getAttribute('uv'));
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.aSR = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    this.aPos.setUsage(THREE.DynamicDrawUsage);
    this.aCol.setUsage(THREE.DynamicDrawUsage);
    this.aSR.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('iPos', this.aPos);
    this.geo.setAttribute('iCol', this.aCol);
    this.geo.setAttribute('iSR', this.aSR);
    this.geo.instanceCount = 0;

    const mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: texture }, uFowTex: fowUniforms.uFowTex, uFowOn: fowUniforms.uFowOn },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: /* glsl */ `
        attribute vec3 iPos;
        attribute vec4 iCol;
        attribute vec2 iSR;
        varying vec2 vUv;
        varying vec4 vCol;
        varying float vFow;
        uniform sampler2D uFowTex;
        uniform float uFowOn;
        void main() {
          vUv = uv;
          vCol = iCol;
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          float c = cos(iSR.y), s = sin(iSR.y);
          vec2 p = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * iSR.x;
          vec3 wp = iPos + right * p.x + up * p.y;
          vFow = mix(1.0, texture2D(uFowTex, iPos.xz / ${WORLD.toFixed(1)}).r, uFowOn);
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        }
      `,
      fragmentShader: additive
        ? /* glsl */ `
        uniform sampler2D uTex;
        varying vec2 vUv;
        varying vec4 vCol;
        varying float vFow;
        float bayer(vec2 p) {
          p = mod(floor(p), 4.0);
          int i = int(p.y) * 4 + int(p.x);
          float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
          return (m[i] + 0.5) / 16.0;
        }
        void main() {
          // glow in three hard-edged steps, dithered between them
          float a = texture2D(uTex, vUv).a * vCol.a * smoothstep(0.35, 0.6, vFow);
          a = floor(a * 3.0 + bayer(gl_FragCoord.xy)) / 3.0;
          if (a <= 0.0) discard;
          // a hot colour (a channel over 1) reaches its heat only at the core and keeps its hue at the
          // edge: at full strength even the outer third-step summed to white, a flat cream disc
          float m = max(1.0, max(vCol.r, max(vCol.g, vCol.b)));
          gl_FragColor = vec4(vCol.rgb / m * a * mix(1.0, m, a * a), 1.0);
        }`
        : /* glsl */ `
        uniform sampler2D uTex;
        varying vec2 vUv;
        varying vec4 vCol;
        varying float vFow;
        float bayer(vec2 p) {
          p = mod(floor(p), 4.0);
          int i = int(p.y) * 4 + int(p.x);
          float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
          return (m[i] + 0.5) / 16.0;
        }
        void main() {
          // opaque pixels, dithered out where the puff is thin; colours posterized
          vec4 t = texture2D(uTex, vUv);
          float a = t.a * vCol.a * smoothstep(0.3, 0.6, vFow);
          if (a < bayer(gl_FragCoord.xy) * 0.85 + 0.08) discard;
          vec3 c = vCol.rgb * t.rgb * vFow;
          c = floor(c * 6.0 + 0.5) / 6.0;
          // a dark rim where the puff thins out, like an outline
          if (a < 0.3) c *= 0.7;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 11 : 10;
  }

  spawn(o: ParticleOpts) {
    let i: number;
    if (this.count < this.max) i = this.count++;
    else i = (Math.random() * this.max) | 0;
    this.px[i] = o.x;
    this.py[i] = o.y;
    this.pz[i] = o.z;
    this.vx[i] = o.vx ?? 0;
    this.vy[i] = o.vy ?? 0;
    this.vz[i] = o.vz ?? 0;
    this.life[i] = o.life;
    this.maxLife[i] = o.life;
    this.s0[i] = o.size;
    this.s1[i] = o.sizeEnd ?? o.size;
    this.c0[i * 3] = o.r;
    this.c0[i * 3 + 1] = o.g;
    this.c0[i * 3 + 2] = o.b;
    this.c1[i * 3] = o.r2 ?? o.r;
    this.c1[i * 3 + 1] = o.g2 ?? o.g;
    this.c1[i * 3 + 2] = o.b2 ?? o.b;
    this.a0[i] = o.a ?? 1;
    this.drag[i] = o.drag ?? 0;
    this.grav[i] = o.gravity ?? 0;
    this.rot[i] = o.rot ?? Math.random() * Math.PI * 2;
    this.rotV[i] = o.rotV ?? 0;
  }

  update(dt: number) {
    const P = this.aPos.array as Float32Array,
      Cc = this.aCol.array as Float32Array,
      SR = this.aSR.array as Float32Array;
    let i = 0;
    while (i < this.count) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        // swap-remove
        const last = --this.count;
        if (i !== last) this.move(last, i);
        continue;
      }
      const d = Math.exp(-this.drag[i] * dt);
      this.vx[i] *= d;
      this.vy[i] = this.vy[i] * d - this.grav[i] * dt;
      this.vz[i] *= d;
      this.px[i] += this.vx[i] * dt;
      this.py[i] += this.vy[i] * dt;
      this.pz[i] += this.vz[i] * dt;
      this.rot[i] += this.rotV[i] * dt;
      const t = 1 - this.life[i] / this.maxLife[i];
      P[i * 3] = this.px[i];
      P[i * 3 + 1] = this.py[i];
      P[i * 3 + 2] = this.pz[i];
      Cc[i * 4] = this.c0[i * 3] + (this.c1[i * 3] - this.c0[i * 3]) * t;
      Cc[i * 4 + 1] = this.c0[i * 3 + 1] + (this.c1[i * 3 + 1] - this.c0[i * 3 + 1]) * t;
      Cc[i * 4 + 2] = this.c0[i * 3 + 2] + (this.c1[i * 3 + 2] - this.c0[i * 3 + 2]) * t;
      // quick fade in, smooth fade out
      Cc[i * 4 + 3] = this.a0[i] * Math.min(1, t * 12) * (1 - t * t);
      SR[i * 2] = this.s0[i] + (this.s1[i] - this.s0[i]) * Math.sqrt(t);
      SR[i * 2 + 1] = this.rot[i];
      i++;
    }
    this.geo.instanceCount = this.count;
    this.aPos.needsUpdate = true;
    this.aCol.needsUpdate = true;
    this.aSR.needsUpdate = true;
  }

  private move(from: number, to: number) {
    const arrs1 = [this.px, this.py, this.pz, this.vx, this.vy, this.vz, this.life, this.maxLife, this.s0, this.s1, this.a0, this.drag, this.grav, this.rot, this.rotV];
    for (const a of arrs1) a[to] = a[from];
    for (let k = 0; k < 3; k++) {
      this.c0[to * 3 + k] = this.c0[from * 3 + k];
      this.c1[to * 3 + k] = this.c1[from * 3 + k];
    }
  }
}
