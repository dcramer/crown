import * as THREE from 'three';
import { WORLD } from '../world/GameMap';
import { fowUniforms } from '../render/FogView';
import { UPU } from '../render/Renderer';
/** A puff's pixel: a texel of the units' 2× art (two to their art pixel, UPU), so smoke and dust are as fine as the men in them. */
const PPU = UPU * 2;

/**
 * How a system draws its quads: `glow` adds a soft light in hard steps; `sprite` stamps its texture; `puff` ignores
 * the texture and draws each particle as a clump of solid pixels in three values (lit upper left, body, shaded lower
 * right), thinning as it fades by shrinking and dropping whole 2×2 clumps, never by an ordered dither, whose
 * checkerboard read as grey static over the units (smoke, dust, powder, blood spray). `haze` is powder smoke: a flat,
 * see-through lens of 2×2 clumps in two strengths, depth-tested so the men in front of the bank stand clear of it,
 * leaving the frame's unit flag (its alpha) as it was so the men behind keep their grade.
 */
export type ParticleLook = 'glow' | 'sprite' | 'puff' | 'haze';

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

const puffVert = (flat: number, lean = 0) => /* glsl */ `
  attribute vec3 iPos;
  attribute vec4 iCol;
  attribute vec2 iSR;
  varying vec2 vOff;
  varying vec4 vCol;
  varying float vR;
  varying float vSeed;
  varying float vFow;
  uniform sampler2D uFowTex;
  uniform float uFowOn;
  void main() {
    vCol = iCol;
    // its middle on the art grid and never turned, so its pixels hold still on the particle as it drifts
    vec3 c = floor(iPos * ${PPU.toFixed(1)} + 0.5) / ${PPU.toFixed(1)};
    float sz = max(iSR.x * 0.5, ${(1.6 / UPU).toFixed(3)});
    vec2 p = position.xy * sz * vec2(1.0, ${flat.toFixed(2)});
    vOff = p * ${PPU.toFixed(1)};
    vR = sz * ${(PPU / 2).toFixed(1)};
    vSeed = fract(iSR.y * 0.1591);
    vFow = mix(1.0, texture2D(uFowTex, iPos.xz / ${WORLD.toFixed(1)}).r, uFowOn);
    gl_Position = projectionMatrix * viewMatrix * vec4(c + vec3(p, 0.0), 1.0);
    // judged a little nearer than it stands (render/Renderer.ts's depth is -z / (WORLD + 20)): snapped to the grid, a
    // chimney's smoke fell behind its own building's sprite and vanished in its roof
    gl_Position.z -= ${(lean / (WORLD + 20)).toFixed(6)};
  }
`;
const HAZE_FRAG = /* glsl */ `
  varying vec2 vOff;
  varying vec4 vCol;
  varying float vR;
  varying float vSeed;
  varying float vFow;
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 q = floor(vOff) + 0.5;
    vec2 clump = floor(q / 2.0) + vSeed * 97.0;
    float R = max(vR, 0.75);
    // a lens twice as wide as it is tall, its rim pushed in and out a clump at a time
    float d = length(q * vec2(1.0, 2.0)) / R + (h21(clump) - 0.5) * 0.35;
    float a = clamp(vCol.a, 0.0, 1.0) * smoothstep(0.3, 0.6, vFow);
    // thick in the middle, wisps at the rim; as it fades whole clumps go, so a bank breaks into rags
    float dens = a * (1.0 - d * d);
    float n = h21(clump + 7.31);
    if (d > 1.0 || n > dens * 1.9) discard;
    // two strengths, never solid: the men under the bank still read through it (an alpha over 1 thickens it a
    // little, for steam that should show against a sunlit camp)
    float k = (n < dens * 0.7 ? 0.42 : 0.26) * clamp(vCol.a, 1.0, 1.5);
    float shade = q.y > R * 0.12 ? 1.08 : q.y < -R * 0.15 ? 0.86 : 1.0;
    vec3 c = vCol.rgb * shade * vFow;
    gl_FragColor = vec4(floor(c * 8.0 + 0.5) / 8.0, k);
  }
`;
const PUFF_FRAG = /* glsl */ `
  varying vec2 vOff;
  varying vec4 vCol;
  varying float vR;
  varying float vSeed;
  varying float vFow;
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 q = floor(vOff) + 0.5;
    vec2 clump = floor(q / 2.0) + vSeed * 97.0;
    float R = max(vR, 0.75);
    // a lumpy round: each 2×2 clump of the rim pushed in or out a little
    float d = length(q) / R + (h21(clump) - 0.5) * (R > 2.0 ? 0.4 : 0.0);
    float a = clamp(vCol.a, 0.0, 1.2) * smoothstep(0.3, 0.6, vFow);
    // thinning: it shrinks, and whole clumps go
    if (d > 0.5 + 0.5 * min(a, 1.0)) discard;
    if (h21(clump + 7.31) > a * 1.7) discard;
    float lit = dot(q / R, vec2(-0.62, 0.78));
    float shade = lit > 0.3 ? 1.1 : (lit < -0.3 || d > 0.82) ? 0.76 : 0.93;
    vec3 c = vCol.rgb * shade * vFow;
    gl_FragColor = vec4(floor(c * 8.0 + 0.5) / 8.0, 1.0);
  }
`;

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
    texture: THREE.Texture | null,
    look: ParticleLook,
  ) {
    const additive = look === 'glow';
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

    const haze = look === 'haze';
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: texture }, uFowTex: fowUniforms.uFowTex, uFowOn: fowUniforms.uFowOn },
      transparent: true,
      depthWrite: false,
      depthTest: haze,
      blending: additive ? THREE.AdditiveBlending : haze ? THREE.CustomBlending : THREE.NormalBlending,
      // (the frame's alpha flags the living for the screen grade: smoke over a man leaves him flagged)
      blendSrcAlpha: haze ? THREE.ZeroFactor : null,
      blendDstAlpha: haze ? THREE.OneFactor : null,
      vertexShader: look === 'puff' ? puffVert(1) : haze ? puffVert(0.5, 0.2) : /* glsl */ `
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
      fragmentShader: look === 'puff'
        ? PUFF_FRAG
        : haze
        ? HAZE_FRAG
        : additive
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
