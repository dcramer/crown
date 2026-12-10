/**
 * The Ward Generator's dome (Ward.ts `WARD`), presentation only. It covers what the rule covers: every point within
 * `WARD.r` tiles of the stone's footprint, a square with rounded corners, roofed by a dome of that same reach. On
 * the ground a solid ley rim with a faint sheen inside it marks the edge, always on; over it the shell shows as a
 * thin outline and a band of light that climbs it slowly. A blow ripples it and brightens the rim; it refills from
 * the rim up as the pool comes back and pops in shards when it empties (ART-BIBLE §4). With the pool empty the rim
 * goes dotted and dim. Every dome is one instance of one batch, solved per pixel in the map's oblique projection
 * (Renderer.ts PixelCamera: ground 1:1, height straight up), so a dome costs no draw call of its own. The batch draws
 * under the living and the buildings, so nothing standing in the dome is ever drawn over.
 */
import * as THREE from 'three';
// (on the units' grid, UPU, since they halved on 2026-12-09: areas keep their world radius, their strokes and the marks on
// a body go to the units' pixel)
import { UPU as PPU } from '../render/Renderer';
import { QuadBatch } from '../render/QuadBatch';
import { TILE } from '../world/GameMap';
import { WARD } from '../core/Ward';
import { LEY } from '../pixel/councilKit';
import type { Game } from '../core/Game';
import type { Building } from '../entities/Building';
import type { XYZ } from '../core/vec';

const rgb = (c: number) => new THREE.Vector3(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);

const VERT = /* glsl */ `
uniform float uR;
attribute vec4 aDome; // x, z of the centre; the footprint's half side; fill (0..1)
attribute vec4 aHit;  // ripple age (s), its screen offset from the centre (x, y); pop age (s, < 0 when not popping)
varying vec2 vP;
varying vec4 vDome;
varying vec4 vHit;
void main() {
  float R = aDome.z + uR;
  // screen space round the centre: x across, y up; the dome spans y from -R (the rim's near edge) to a + r·√2
  vec2 p = vec2(position.x * 2.0 * (R + 0.5), mix(-R - 0.5, 1.5 * R, position.y + 0.5));
  vP = p;
  vDome = aDome;
  vHit = aHit;
  gl_Position = projectionMatrix * viewMatrix * vec4(aDome.x + p.x, p.y, aDome.y, 1.0);
}`;

const FRAG = /* glsl */ `
uniform float uPpu;
uniform float uTime;
uniform float uR;
uniform vec3 uLine;
uniform vec3 uHot;
uniform vec3 uDeep;
uniform vec3 uDark;
uniform float uNight;
varying vec2 vP;
varying vec4 vDome;
varying vec4 vHit;
float hash(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
// the ward's reach at height h, seen on screen: the ground within r of the footprint (half side a), shrunk to
// √(r² - h²) and lifted h; > 0 outside it. q is the screen point round the centre.
float reach(vec2 q, float a, float h) {
  vec2 g = max(abs(vec2(q.x, h - q.y)) - a, 0.0);
  return length(g) - sqrt(max(uR * uR - h * h, 0.0));
}
// is the screen point on the dome (filled up to height top), seen from the camera? The nearest height its ray
// meets the dome at, solved per column (x fixed) in closed form
bool onDome(vec2 q, float a, float top) {
  float dx = max(abs(q.x) - a, 0.0);
  float y = q.y, f = 0.0;
  // (in front of the footprint the nearest is on the ground; behind it, up the shell at half the climb)
  if (y < -a) f = (y + a) * (y + a);
  else if (y > a) {
    float h = min((y - a) * 0.5, top);
    f = (y - a - h) * (y - a - h) + h * h;
  }
  return dx * dx + f <= uR * uR;
}
// the height where the ray through q leaves the dome on the camera's side (< 0 when it misses), and the normal there:
// the farthest exit of the flat run over the footprint and of the front and back rounds, per column
float nearSide(vec2 q, float a, out vec3 n) {
  float dx = max(abs(q.x) - a, 0.0), y = q.y, z = -1e9;
  float rr = uR * uR - dx * dx;
  n = vec3(0.0);
  if (rr <= 0.0) return -1.0;
  float rho = sqrt(rr);
  if (max(-a, -rho - y) <= min(a, rho - y)) z = min(a, rho - y);
  float e = 2.0 * rr - (y + a) * (y + a);
  if (e >= 0.0) z = max(z, (a - y + sqrt(e)) * 0.5);
  e = 2.0 * rr - (y - a) * (y - a);
  if (e >= 0.0) z = max(z, (-a - y + sqrt(e)) * 0.5);
  float h = y + z;
  if (h < 0.0) return -1.0;
  n = vec3(q.x - clamp(q.x, -a, a), h, z - clamp(z, -a, a)) / uR;
  return h;
}
// every other pixel along a ring at height h, counted along whichever way the ring runs there
bool dotted(vec2 q, vec2 px, float a, float h) {
  vec2 g = max(abs(vec2(q.x, h - q.y)) - a, 0.0);
  return mod(g.x > g.y ? px.y : px.x, 2.0) < 1.0;
}
void main() {
  // pixel-snapped, so every line is one crisp pixel of the art's grid
  vec2 px = floor(vP * uPpu);
  vec2 p = (px + 0.5) / uPpu;
  float a = vDome.z, fill = vDome.w, pop = vHit.w;
  float onePx = 1.0 / uPpu;
  bool hit = vHit.x >= 0.0 && vHit.x < 0.6;
  float hitK = hit ? 1.0 - vHit.x / 0.6 : 0.0;
  float al = 0.0;
  vec3 col = uLine;
  // (solid pixels go down at 1 - 12/255: the blend leaves them tagged as paint, render/Renderer.ts, so the night
  // grade keeps their sea-green rather than turning it to the moonlit land's blue)
  const float SOLID = 1.0 - 12.0 / 255.0;
  // ---- the ground: the rule's edge, a ley seam with a dark line outside it, and a sheen inside
  float d = reach(p, a, 0.0);
  bool up = fill > 0.0 || pop >= 0.0;
  if (d <= 0.0 && d > -onePx) {
    if (up) {
      // by day a seam, a dim line with a solid fleck every fourth pixel along it (solid all round, it read as a
      // selection box); by night solid, as the grade dims it; a blow lights it whole
      vec2 g = max(abs(vec2(p.x, -p.y)) - a, 0.0);
      float day = mod(g.x > g.y ? px.y : px.x, 4.0) < 1.0 ? SOLID : 0.55;
      al = hit ? SOLID : mix(day, SOLID, uNight);
      col = mix(uLine, uHot, hitK);
    }
    // down: dotted and dim, so the ground still says where it will cover
    else if (mod(px.x + px.y, 2.0) < 1.0) { al = 0.7; col = uDeep; }
  } else if (d > 0.0 && d <= onePx) { al = mix(0.3, 0.45, uNight); col = uDark; }
  else if (up && d <= -onePx && d > -9.0 * onePx) {
    // the sheen: four steps fading in from the rim, two pixels each
    al = 0.055 * ceil((9.0 * onePx + d) / (2.0 * onePx));
  }
  // ---- the shell
  float top = (pop >= 0.0 ? 1.0 : fill) * uR;
  if (up) {
    bool on = onDome(p, a, top);
    if (on) {
      // the shell, clear where it faces the camera and gathering light toward its silhouette, in three steps
      vec3 n;
      float hn = nearSide(p, a, n);
      if (hn >= 0.0 && hn <= top) {
        float f = 1.0 - dot(n, vec3(0.0, 0.70710678, 0.70710678));
        // (a blow lights the whole shell for a moment)
        al = max(al, 0.05 * (1.0 + 2.0 * hitK) * floor(clamp((f - 0.5) / 0.5, 0.0, 1.0) * 3.0 + 0.5));
      }
      // the outline: where a neighbouring pixel falls off the dome (the near rim is the ground line's)
      bool edge = !onDome(p + vec2(0.0, onePx), a, top) || !onDome(p + vec2(onePx, 0.0), a, top) || !onDome(p - vec2(onePx, 0.0), a, top);
      if (edge && al < 0.9) { al = 0.5 + 0.4 * hitK; col = uHot; }
      // the pulse: a ring of light climbs from the rim to the crown in three seconds, fading as it goes, and rests a
      // second; its near half brighter than the far, each dome on its own time
      float ph = fract(uTime / 4.0 + hash(vDome.xy)) / 0.75;
      float hp = ph * uR * 0.94;
      if (ph < 1.0 && hp > onePx && hp <= top) {
        float k = reach(p, a, hp);
        if (k <= 0.0 && k > -onePx) {
          float fade = 1.0 - ph;
          if (p.y < hp) { al = max(al, mix(SOLID, 0.85, uNight) * fade); col = uHot; }
          else if (dotted(p, px, a, hp)) { al = max(al, mix(0.55, 0.45, uNight) * fade); col = uLine; }
        }
      }
      // the refill's leading edge glows as it climbs
      if (pop < 0.0 && fill < 1.0) {
        float k = reach(p, a, top);
        if (k <= 0.0 && k > -onePx && dotted(p, px, a, top)) al = max(al, 0.6);
      }
      // a ripple spreading over the dome from where the blow landed
      if (hit) {
        float r = vHit.x * (a + uR) * 1.8;
        float dd = abs(length(p - vHit.yz) - r);
        if (dd < 0.5 * onePx) { al = max(al, 0.9 * hitK); col = uHot; }
      }
    } else if (onDome(p - vec2(0.0, onePx), a, top) && al <= 0.0) {
      // the dark line outside the outline, so it holds on snow and pale stone
      al = max(al, 0.4); col = uDark;
    }
    // popping: the shell breaks into shards that fly out and go dark
    if (pop >= 0.0) {
      vec2 cell = floor(px / 3.0);
      float k = hash(cell);
      al *= step(pop * 1.6, k) * (1.0 - pop);
      col = mix(uHot, uDeep, pop);
    }
  }
  if (al <= 0.0) discard;
  // premultiplied over, not added: added, a pale line vanished on snow; laid over, it holds there and still
  // glows on dark ground
  gl_FragColor = vec4(col * al, al);
}`;

const N = 48;

export class Wards {
  private batch: QuadBatch;
  /** The domes shown last frame and what each was doing: a ripple's age and where it landed, a pop's age, the fill. */
  private stones: (Building | null)[] = new Array(N).fill(null);
  private hit = new Float32Array(N * 3).fill(-1);
  private pop = new Float32Array(N).fill(-1);
  private fill = new Float32Array(N);
  private time: { value: number };
  private night: { value: number };

  constructor(scene: THREE.Scene) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uPpu: { value: PPU },
        uTime: { value: 0 },
        uR: { value: WARD.r * TILE },
        uLine: { value: rgb(LEY[2]) },
        uHot: { value: rgb(LEY[3]) },
        uDeep: { value: rgb(LEY[1]) },
        uDark: { value: rgb(LEY[0]) },
        uNight: { value: 0 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      // the tag (render/Renderer.ts) is what the ground's 1 keeps of it: a solid line leaves paint's 12/255
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    this.batch = new QuadBatch(scene, mat, [
      ['aDome', 4],
      ['aHit', 4],
    ]);
    // under the living, the buildings and the trees (unitBatch at 1, sprites at 0), over the ground's marks and the
    // units' shadows; under the selection and hero rings
    this.batch.mesh.renderOrder = -1.8;
    this.time = mat.uniforms.uTime;
    this.night = mat.uniforms.uNight;
  }

  update(g: Game, dt: number) {
    const b = this.batch;
    b.begin();
    this.time.value = (this.time.value + dt) % 400;
    this.night.value = 1 - g.weather.light;
    let n = 0;
    const seen = this.stones;
    for (const p of g.players) {
      for (const s of p.buildings) {
        if (n >= N) break;
        // a foe's dome only while it stands in sight (its pool is its own to know), an ally's always
        if (s.key !== 'wardstone' || !s.built || s.dead || !g.view?.shown(s) || !g.isVisible(s)) continue;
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
        b.d[o + 2] = (s.size * TILE) / 2;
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
      if (s && (s.dead || !s.built || !g.view?.shown(s) || !g.isVisible(s))) seen[i] = null;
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
