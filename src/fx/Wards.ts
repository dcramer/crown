/**
 * The Ward Generator's dome (Ward.ts `WARD`), presentation only: a pale sea-green hemisphere drawn as an outline, a
 * ripple where a blow lands, refilling from the ring up as the pool comes back, popping in shards when it empties
 * (ART-BIBLE §4). Every dome is one instance of one batch, solved per pixel in the map's oblique projection
 * (Renderer.ts PixelCamera: ground 1:1, height straight up), so a dome costs no draw call of its own.
 */
import * as THREE from 'three';
import { PPU } from '../render/Renderer';
import { QuadBatch } from '../render/QuadBatch';
import { TILE } from '../world/GameMap';
import { WARD } from '../core/Ward';
import { LEY } from '../pixel/councilKit';
import type { Game } from '../core/Game';
import type { Building } from '../entities/Building';
import type { XYZ } from '../core/vec';

/** The dome's reach from the stone's centre (the rule measures from its edge). */
export function wardRadius(size: number) {
  return WARD.r * TILE + (size * TILE) / 2;
}

const rgb = (c: number) => new THREE.Vector3(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);

const VERT = /* glsl */ `
attribute vec4 aDome; // x, z of the centre; radius; fill (0..1)
attribute vec4 aHit;  // ripple age (s), its screen offset from the centre (x, y); pop age (s, < 0 when not popping)
varying vec2 vP;
varying vec4 vDome;
varying vec4 vHit;
void main() {
  float R = aDome.z;
  // screen space round the centre: x across, y up; the dome's silhouette spans y in [-R, R·√2]
  vec2 p = vec2(position.x * 2.0 * R, mix(-R, 1.5 * R, position.y + 0.5));
  vP = p;
  vDome = aDome;
  vHit = aHit;
  gl_Position = projectionMatrix * viewMatrix * vec4(aDome.x + p.x, p.y, aDome.y, 1.0);
}`;

const FRAG = /* glsl */ `
uniform float uPpu;
uniform float uTime;
uniform vec3 uLine;
uniform vec3 uHot;
uniform vec3 uDeep;
varying vec2 vP;
varying vec4 vDome;
varying vec4 vHit;
float hash(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  // pixel-snapped, so every line is one crisp pixel of the art's grid
  vec2 px = floor(vP * uPpu);
  vec2 p = (px + 0.5) / uPpu;
  float R = vDome.z, fill = vDome.w, pop = vHit.w;
  float onePx = 1.0 / uPpu;
  float a = 0.0;
  vec3 col = uLine;
  // the ring on the ground: every other pixel lit, like the Lionguard's, in ley
  float ring = abs(length(p) - R);
  if (ring < 0.5 * onePx && mod(px.x + px.y, 2.0) < 1.0) a = 0.55;
  // the dome: the ray through this pixel (x, y + t, t) meets the sphere where 2t² + 2yt + |p|² - R² = 0
  float disc = 2.0 * R * R - 2.0 * p.x * p.x - p.y * p.y;
  if (disc >= 0.0 && (fill > 0.0 || pop >= 0.0)) {
    float s = sqrt(disc);
    float hf = p.y + (-p.y + s) * 0.5; // height of the near surface
    float hb = p.y + (-p.y - s) * 0.5; // and of the far one, seen through it
    // it fills from the ring up: above the fill line nothing yet
    float top = (pop >= 0.0 ? 1.0 : fill) * R;
    bool near = hf >= 0.0 && hf <= top;
    bool far = hb >= 0.0 && hb <= top;
    if (near || far) {
      // the outline: the silhouette, where the ray grazes the sphere (disc → 0), one pixel thick: its distance in from
      // the edge is disc over the gradient's length (√disc itself shrinks to nothing a hair inside the edge)
      float edge = disc / max(1e-4, length(vec2(4.0 * p.x, 2.0 * p.y)));
      // (two tones, a dark line outside a lit one, so it reads on snow and on the night's dark ground alike)
      if (near && edge < onePx) { a = 0.9; col = uDeep; }
      // (the lit one pale enough that the night grade keeps it as a highlight)
      else if (near && edge < 2.0 * onePx) { a = max(a, 0.85); col = uHot; }
      else {
        // two rings of latitude, dotted dark and lit by turns, on the near face; the far face a sparse stipple
        float band = R / 3.0;
        float lat = abs(fract(hf / band + 0.5) - 0.5) * band;
        if (near && hf > band * 0.5 && lat < 0.5 * onePx && mod(px.x, 2.0) < 1.0) { a = max(a, 0.5); if (mod(px.x, 4.0) < 1.0) col = uDeep; }
        else if (far && mod(px.x + px.y, 6.0) < 1.0) a = max(a, 0.14);
      }
      // the refill's leading edge glows as it climbs
      if (pop < 0.0 && fill < 1.0 && near && abs(hf - top) < 0.5 * onePx && mod(px.x, 2.0) < 1.0) a = max(a, 0.6);
      // a ripple spreading over the near face from where the blow landed
      if (vHit.x >= 0.0 && vHit.x < 0.6 && near) {
        float r = vHit.x * R * 1.8;
        float d = abs(length(p - vHit.yz) - r);
        if (d < 0.5 * onePx) { a = max(a, 0.8 * (1.0 - vHit.x / 0.6)); col = uHot; }
      }
    }
    // popping: the shell breaks into shards that fly out and go dark
    if (pop >= 0.0) {
      vec2 cell = floor(px / 3.0);
      float k = hash(cell);
      a *= step(pop * 1.6, k) * (1.0 - pop);
      col = mix(uHot, uDeep, pop);
    }
  }
  if (a <= 0.0) discard;
  // premultiplied over, not added: added, a pale line vanished on snow; laid over, it holds there and still
  // glows on dark ground
  gl_FragColor = vec4(col * a, a);
}`;

const N = 48;

export class Wards {
  private batch: QuadBatch;
  /** The domes shown last frame and what each was doing: a ripple's age and where it landed, a pop's age, the fill. */
  private stones: (Building | null)[] = new Array(N).fill(null);
  private hit = new Float32Array(N * 3).fill(-1);
  private pop = new Float32Array(N).fill(-1);
  private fill = new Float32Array(N);

  constructor(scene: THREE.Scene) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uPpu: { value: PPU }, uTime: { value: 0 }, uLine: { value: rgb(LEY[2]) }, uHot: { value: rgb(LEY[3]) }, uDeep: { value: rgb(LEY[1]) } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.batch = new QuadBatch(scene, mat, [
      ['aDome', 4],
      ['aHit', 4],
    ]);
    this.batch.mesh.renderOrder = 12;
  }

  update(g: Game, dt: number) {
    const b = this.batch;
    b.begin();
    let n = 0;
    const seen = this.stones;
    for (const p of g.players) {
      for (const s of p.buildings) {
        if (n >= N) break;
        if (s.key !== 'wardstone' || !s.built || s.dead || !g.view?.shown(s)) continue;
        // the slot this stone held last frame keeps its ripple and pop
        let i = seen.indexOf(s);
        if (i < 0 || i >= N) {
          i = seen.indexOf(null);
          if (i < 0) continue;
          seen[i] = s;
          this.hit[i * 3] = -1;
          this.pop[i] = -1;
          this.fill[i] = s.shield / WARD.pool;
        }
        const f = s.shield / WARD.pool;
        if (f <= 0 && this.fill[i] > 0) this.pop[i] = 0;
        this.fill[i] = f;
        if (this.pop[i] >= 0) this.pop[i] = this.pop[i] + dt > 1 ? -1 : this.pop[i] + dt;
        if (this.hit[i * 3] >= 0) this.hit[i * 3] = this.hit[i * 3] + dt > 0.6 ? -1 : this.hit[i * 3] + dt;
        const o = b.next() * 8;
        b.d[o] = s.cx;
        b.d[o + 1] = s.cz;
        b.d[o + 2] = wardRadius(s.size);
        b.d[o + 3] = f;
        b.d[o + 4] = this.hit[i * 3];
        b.d[o + 5] = this.hit[i * 3 + 1];
        b.d[o + 6] = this.hit[i * 3 + 2];
        b.d[o + 7] = this.pop[i];
        n++;
      }
    }
    // free the slots of stones no longer shown
    for (let i = 0; i < N; i++) {
      const s = seen[i];
      if (s && (s.dead || !s.built || !g.view?.shown(s))) seen[i] = null;
    }
    b.finish();
  }

  /** A blow softened by `stone`'s dome at `at`: a ripple spreads from it. */
  struck(stone: Building, at: XYZ) {
    const i = this.stones.indexOf(stone);
    if (i < 0) return;
    this.hit[i * 3] = 0;
    // where it lands on screen, round the dome's centre (PixelCamera: x across, height less depth up)
    this.hit[i * 3 + 1] = at.x - stone.cx;
    this.hit[i * 3 + 2] = at.y - (at.z - stone.cz);
  }
}
