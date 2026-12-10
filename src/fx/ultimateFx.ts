/**
 * The Ultimates' moments (docs/factions/README.md, "Ultimates and homages"): the biggest thing a people does in a match
 * must be unmistakable at 1×, in a crowd, by day and at night. Each is drawn in its people's own shape and magic light:
 * Starfell's stars come down out of the sky on a slant, each a silver streak with a lavender head that lands in a flash and leaves a burn;
 * a Wonder that stands sends a column of holy gold up into the sky; Call the Storm a column of ley; Nell's Last Contract
 * and Double Pay hang a gold ledger ring round her for as long as they hold, and Double Pay rains coin on her people.
 *
 * Every streak and column is one instance of one batch (one draw, hidden while empty), solid pixels in a five-step ramp
 * with its bright steps tagged as light for the screen grade (render/Renderer.ts), so a star keeps its colour through
 * the night instead of greying with the land. The rules call these through the `g.fx` recorder; a channel that lasts
 * follows its caster by id and stops when the caster falls or the rule lets go (view only: it reads sim state).
 */
import * as THREE from 'three';
import type { XYZ } from '../core/vec';
import type { Game } from '../core/Game';
import type { Unit } from '../entities/Unit';
// (on the units' grid, UPU, since they halved on 2026-12-09: areas keep their world radius, their strokes and the marks on
// a body go to the units' pixel)
import { UPU as PPU } from '../render/Renderer';
import { QuadBatch } from '../render/QuadBatch';
import { TILE } from '../world/GameMap';
import { rand } from '../core/util';
import { RAMPS, RAMP_KEYS, type RampKey } from './spellFx';
import type { Effects } from './Effects';

const pal = (k: RampKey) => RAMP_KEYS.indexOf(k);

const VERT = /* glsl */ `
attribute vec4 aA; // the head (a star's, or a column's foot): x, y, z; its width in art pixels
attribute vec4 aB; // the tail (or a column's top): x, y, z; palette
attribute vec4 aC; // kind (0 a falling thing, 1 a column); age 0..1; seed; a falling thing's four-point flare (0/1), a column's brightest step
varying vec2 vP;
varying float vLen;
varying float vW;
varying float vPal;
varying vec4 vC;
void main() {
  // on the screen (PixelCamera): x across, height less depth up
  vec2 a = vec2(aA.x, aA.y - aA.z), b = vec2(aB.x, aB.y - aB.z);
  vec2 d = b - a;
  float L = length(d);
  vec2 u = L > 1e-4 ? d / L : vec2(0.0, 1.0);
  vec2 n = vec2(-u.y, u.x);
  float pad = (aA.w * (aC.x < 0.5 ? 1.0 + 2.0 * aC.w : 1.0) + 2.0) / ${PPU.toFixed(1)};
  float along = mix(-pad, L + pad, position.x + 0.5);
  float across = position.y * 2.0 * pad;
  vec2 s = a + u * along + n * across;
  gl_Position = projectionMatrix * viewMatrix * vec4(s.x, s.y + aA.z, aA.z, 1.0);
  vP = vec2(along, across) * ${PPU.toFixed(1)};
  vLen = L * ${PPU.toFixed(1)};
  vW = aA.w;
  vPal = aB.w;
  vC = aC;
}`;

const FRAG = /* glsl */ `
uniform vec3 uRamp[${RAMP_KEYS.length * 5}];
uniform float uSnow;
varying vec2 vP;
varying float vLen;
varying float vW;
varying float vPal;
varying vec4 vC;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  float a = vP.x, c = abs(vP.y), W = vW;
  float age = vC.y, seed = vC.z;
  float s = -1.0;
  if (vC.x < 0.5) {
    // a falling thing: a round head (a dark rim round it, so it reads on snow), a tail tapering and breaking up behind;
    // on snow the rim runs the tail's length (a pale streak on pale snow was lost)
    float t = clamp(a / max(vLen, 1.0), 0.0, 1.0);
    float d = length(vec2(min(a, 0.0), vP.y));
    if (a <= 0.0 && d < W + 1.0) s = d < W * 0.5 ? 4.0 : d < W ? 3.0 : 0.0;
    if (a > 0.0 && a < vLen) {
      float w = W * (1.0 - t) * 0.85 + 0.5;
      if (c < w) s = t < 0.12 ? 4.0 : t < 0.35 ? 3.0 : t < 0.7 ? 2.0 : 1.0;
      else if (c < w + 1.0 && t < (uSnow > 0.5 ? 1.0 : 0.4)) s = 0.0;
      if (s >= 0.0 && t > 0.45 && h21(vec2(floor(a / 2.0), seed * 91.0)) < (t - 0.45) * 1.6) s = -1.0;
    }
    // a star's four points, flickering
    if (vC.w > 0.5) {
      float arm = W * (2.2 + 0.8 * h21(vec2(floor(age * 12.0), seed)));
      if ((c < 0.5 && abs(a) < arm) || (abs(a) < 0.5 && c < arm)) s = max(s, abs(a) + c < arm * 0.5 ? 4.0 : 3.0);
    }
  } else {
    // a column of light from its foot up into the sky: a white heart, bright flanks, a ragged lit edge, bands running
    // up it; it narrows as it climbs and burns out top-down and in clumps as it ages
    float t = clamp(a / max(vLen, 1.0), 0.0, 1.0);
    float grow = min(1.0, age / 0.12);
    float w = W * grow * (1.0 - 0.45 * t) * (1.0 - 0.6 * max(0.0, age - 0.55) / 0.45);
    if (a < 0.0 || a > vLen * min(1.0, age / 0.08)) discard;
    if (c < w * 0.2) s = 4.0;
    else if (c < w * 0.65) s = 3.0;
    else if (c < w) s = 2.0;
    else if (c < w + 2.0 && h21(vec2(floor(a / 2.0), floor(vP.y / 2.0) + seed)) < 0.45) s = 1.0;
    float band = mod(floor((a - age * 260.0) / 5.0), 4.0);
    if (s == 2.0 && band < 1.0) s = 3.0;
    if (t > 0.55 && h21(vec2(floor(a / 2.0), floor(vP.y / 2.0) + seed * 7.0)) < (t - 0.55) * 2.2) s = -1.0;
    if (age > 0.6 && h21(floor(vP / 2.0) + seed) < (age - 0.6) / 0.4) s = -1.0;
    s = min(s, vC.w);
  }
  if (s < 0.0) discard;
  vec3 col = uRamp[int(vPal + 0.5) * 5 + int(s)];
  gl_FragColor = vec4(col, s >= 2.0 ? 12.0 / 255.0 : 1.0);
}`;

/** What lands: a star (a flash, a burn, a jolt), a coin (a glint), a shard of the Hand's ice. */
const enum Lands {
  Star,
  Coin,
}

const FALLERS = 160,
  COLUMNS = 16;
/** A star falls from up the sky and off to the right, as the Starfell icon draws it. */
const STAR_FROM = { x: 5, y: 15, z: -1 };
const COIN_FROM = { x: 0.6, y: 6, z: 0 };

export type Titan = 'tusker' | 'colossus' | 'hand';
/** Each titan's light and its people, for its fall. */
const FELL: Record<Titan, { ramp: RampKey; f: 'horn' | 'well' | 'rime' }> = { tusker: { ramp: 'blood', f: 'horn' }, colossus: { ramp: 'ley', f: 'well' }, hand: { ramp: 'maw', f: 'rime' } };

type ChannelKind = 'starfell' | 'last' | 'doublepay';
interface Channel {
  kind: ChannelKind;
  id: number;
  until: number;
  /** When its ring next pulses. */
  next: number;
  /** Its marks on the ones it covers are shown (once, as it is called). */
  marked?: boolean;
}

export class UltimateFx {
  private batch: QuadBatch;
  // the fallers: where each lands, where it starts (an offset), its delay, its fall, its width, ramp and what it is
  private fx = new Float32Array(FALLERS);
  private fy = new Float32Array(FALLERS);
  private fz = new Float32Array(FALLERS);
  private ox = new Float32Array(FALLERS);
  private oy = new Float32Array(FALLERS);
  private oz = new Float32Array(FALLERS);
  private ft = new Float32Array(FALLERS);
  private fdur = new Float32Array(FALLERS);
  private fw = new Float32Array(FALLERS);
  private fpal = new Uint8Array(FALLERS);
  private fkind = new Uint8Array(FALLERS);
  private fseed = new Float32Array(FALLERS);
  private fon = new Uint8Array(FALLERS);
  private fnext = 0;
  private fl = 0;
  // the columns: foot, height, width, age, life, ramp
  private cx = new Float32Array(COLUMNS);
  private cy = new Float32Array(COLUMNS);
  private cz = new Float32Array(COLUMNS);
  private ch = new Float32Array(COLUMNS);
  private cw = new Float32Array(COLUMNS);
  private ct = new Float32Array(COLUMNS);
  private clife = new Float32Array(COLUMNS);
  private cpal = new Uint8Array(COLUMNS);
  private ccap = new Uint8Array(COLUMNS);
  private cnext = 0;
  private cl = 0;
  private channels: Channel[] = [];
  /** Fallen titans still going over: where, and when each hits the ground. */
  private slams: { x: number; y: number; z: number; when: number; key: Titan }[] = [];
  /** When the last wave of stars began (a first wave jolts the view harder than the rest). */
  private lastWave = -1e9;
  private now = 0;
  private g: Game | null = null;

  constructor(
    scene: THREE.Scene,
    private host: Effects,
  ) {
    const ramps = new Float32Array(RAMP_KEYS.length * 15);
    RAMP_KEYS.forEach((k, i) => RAMPS[k].forEach((c, j) => ramps.set([((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255], (i * 5 + j) * 3)));
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uRamp: { value: ramps }, uSnow: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false });
    // whole pixels, colour and the grade's tag written as they are (as the spells' sprites and rings are)
    mat.blending = THREE.CustomBlending;
    mat.blendSrc = THREE.OneFactor;
    mat.blendDst = THREE.ZeroFactor;
    mat.blendSrcAlpha = THREE.OneFactor;
    mat.blendDstAlpha = THREE.ZeroFactor;
    this.batch = new QuadBatch(scene, mat, [
      ['aA', 4],
      ['aB', 4],
      ['aC', 4],
    ]);
    this.batch.mesh.renderOrder = 12.5;
  }

  private fall(x: number, y: number, z: number, from: XYZ, delay: number, dur: number, w: number, ramp: RampKey, kind: Lands) {
    const i = this.fnext;
    this.fnext = (i + 1) % FALLERS;
    if (!this.fon[i]) this.fl++;
    this.fon[i] = 1;
    this.fx[i] = x;
    this.fy[i] = y;
    this.fz[i] = z;
    this.ox[i] = from.x;
    this.oy[i] = from.y;
    this.oz[i] = from.z;
    this.ft[i] = -delay;
    this.fdur[i] = dur;
    this.fw[i] = w;
    this.fpal[i] = pal(ramp);
    this.fkind[i] = kind;
    this.fseed[i] = Math.random();
  }

  /** A column of light from (x, y, z) `h` units up into the sky, `w` art pixels wide, for `life` seconds (`cap`: its brightest step). */
  column(x: number, y: number, z: number, h: number, w: number, life: number, ramp: RampKey, cap = 4) {
    const i = this.cnext;
    this.cnext = (i + 1) % COLUMNS;
    if (this.ct[i] >= this.clife[i]) this.cl++;
    this.cx[i] = Math.round(x * PPU) / PPU;
    this.cy[i] = y;
    this.cz[i] = z;
    this.ch[i] = h;
    this.cw[i] = w;
    this.ct[i] = 0;
    this.clife[i] = life;
    this.cpal[i] = pal(ramp);
    this.ccap[i] = cap;
  }

  // ---- Starfell (Elms.ts) --------------------------------------------------------------------------------------

  /** The Priestess calls: a column of moonlight on her, the reach marked; it follows her while the stars fall. */
  starfellCalled(id: number, at: XYZ, r: number, seconds: number) {
    this.column(at.x, at.y - 1, at.z + 0.1, 26, 5, 2.2, 'moon', 3);
    this.channels.push({ kind: 'starfell', id, until: this.now + seconds, next: this.now + 2 });
    this.host.spellRing(at.x, at.z, r, 'wild', 'moon', 2);
  }

  /** A wave: stars rain over the reach through the next second and a half, and the reach's ring pulses. */
  starWave(x: number, z: number, r: number, ground: (x: number, z: number) => number) {
    const first = this.now - this.lastWave > 2;
    this.lastWave = this.now;
    for (let s = 0; s < 6; s++) {
      const a = Math.random() * Math.PI * 2,
        d = Math.sqrt(Math.random()) * r;
      const gx = x + Math.cos(a) * d,
        gz = z + Math.sin(a) * d;
      this.fall(gx, ground(gx, gz) + 0.1, gz, STAR_FROM, s === 0 ? 0 : rand(0, 1.3), rand(0.38, 0.48), 2.5, 'moon', Lands.Star);
    }
    this.host.spellRing(x, z, r, 'wild', 'moon', 1.4);
    if (first) this.host.onShake({ x, y: 0, z }, 0.35);
  }

  /** A star onto one foe it strikes (the blow has landed in the sim: the star is a moment behind it). */
  starOn(at: XYZ, ground: number) {
    this.fall(at.x + rand(-0.3, 0.3), ground + 0.1, at.z + rand(-0.2, 0.2), STAR_FROM, rand(0, 0.15), rand(0.3, 0.38), 2, 'moon', Lands.Star);
  }

  // ---- the others ----------------------------------------------------------------------------------------------

  /** A Wonder stands: a column of holy gold climbs out of it into the sky, a sun ring spreads over the ground round it. */
  wonder(at: XYZ, size: number) {
    this.column(at.x, at.y, at.z + 0.3, 40, 11, 4, 'holy');
    this.column(at.x, at.y, at.z + 0.3, 30, 5, 6, 'holy');
    this.host.spellRing(at.x, at.z, size * 2.2, 'crown', 'holy', 2.5);
    this.host.spellRing(at.x, at.z, size * 3.5, 'crown', 'holy', 3);
    for (let i = 0; i < 40; i++) this.host.glow.spawn({ x: at.x + rand(-size, size) * 0.6, y: at.y + rand(1, 6), z: at.z + 0.4, vx: rand(-0.5, 0.5), vy: rand(2, 6), life: rand(0.8, 1.6), size: rand(0.14, 0.26), sizeEnd: 0.05, r: 5, g: 3.8, b: 1.3, drag: 0.8 });
    this.host.onShake(at, 0.4);
    this.host.light(at.x, at.z, 18, 1, 3);
  }

  /** Ashlar calls the storm: a column of ley shoots up off him into the sky, an octagon spreads round him. */
  callStorm(at: XYZ) {
    this.column(at.x, at.y - 1, at.z + 0.1, 34, 7, 2.4, 'ley');
    this.host.spellRing(at.x, at.z, 6 * TILE, 'well', 'ley', 2);
    this.host.spellImpact('slot', 'ley', at.x, at.y, at.z + 0.1);
    this.host.onShake(at, 0.25);
    this.host.light(at.x, at.z, 10, 0.9, 1.5);
  }

  /** Nell's Last Contract and Double Pay: a gold column on her, then her reach ringed in the ledger's gold while it holds. */
  captain(kind: 'last' | 'doublepay', id: number, at: XYZ, seconds: number) {
    this.column(at.x, at.y - 1, at.z + 0.1, kind === 'last' ? 24 : 16, kind === 'last' ? 6 : 4, 1.6, 'gold');
    this.channels.push({ kind, id, until: this.now + seconds, next: this.now });
  }

  /** The Overmaw's Hand comes through: the rent drops onto the spot as a bolt of the Mouth's violet, the rime cracks out round it. */
  handLands(at: XYZ) {
    this.column(at.x, at.y, at.z + 0.2, 34, 9, 0.8, 'maw');
    this.host.spellImpact('maw', 'maw', at.x, at.y + 1.6, at.z + 0.25);
    this.host.spellRing(at.x, at.z, 3 * TILE, 'rime', 'maw', 1.6);
    this.host.spellRing(at.x, at.z, 5 * TILE, 'rime', 'maw', 2.2);
    this.host.glow.spawn({ x: at.x, y: at.y + 1, z: at.z + 0.3, life: 0.14, size: 4, sizeEnd: 1.5, r: 3.4, g: 2.6, b: 5 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.host.iceShard(at.x + Math.cos(a) * rand(2, 4), at.z + Math.sin(a) * rand(1.5, 3));
    }
    this.host.scorch(at, 3);
    this.host.onShake(at, 0.5);
  }

  /** The Hand takes a foe: the Mouth's maw on it, and one taken whole is drawn up in a flicker of violet. */
  handGrasp(at: XYZ, whole: boolean) {
    this.host.spellImpact('maw', 'maw', at.x, at.y + 0.9, at.z + 0.12);
    if (!whole) return;
    this.column(at.x, at.y, at.z + 0.15, 9, 4, 0.5, 'maw');
    this.host.onShake(at, 0.15);
  }

  /** The Great Tusker's tusks sweep through the foes round its target: earth and blood thrown in an arc, a ring knocked out. */
  tuskSweep(from: XYZ, to: XYZ) {
    const a0 = Math.atan2(to.z - from.z, to.x - from.x);
    for (let i = -2; i <= 2; i++) {
      const a = a0 + i * 0.45;
      this.host.dust({ x: to.x + Math.cos(a) * 1.6, y: to.y, z: to.z + Math.sin(a) * 1.2 }, 1.7);
    }
    this.host.spellImpact('burst', 'blood', to.x, to.y + 0.8, to.z + 0.1);
    this.host.spellRing(to.x, to.z, TILE * 2.2, 'horn', 'blood', 1);
    this.host.chips(to);
    this.host.onShake(to, 0.2);
  }

  /** The Galvanic Colossus's claws take a foe: the ley octagon locks round it on the ground as it is hauled up. */
  clawGrab(at: XYZ) {
    this.host.spellRing(at.x, at.z, TILE * 1.4, 'well', 'ley', 1.6);
    this.host.spellImpact('slot', 'ley', at.x, at.y + 0.9, at.z + 0.1);
  }

  /** ... and crush it: a column of ley through the body, a second octagon thrown out over the ground. */
  clawCrush(at: XYZ, ground: number) {
    this.column(at.x, ground, at.z + 0.2, 16, 6, 0.6, 'ley');
    this.host.spellRing(at.x, at.z, TILE * 2.5, 'well', 'ley', 0.9);
  }

  /**
   * A titan falls (render/Looks.ts, as it is seen to die): the Colossus's ley and the Hand's violet burst up out of it
   * and the Tusker bleeds; then, as its slow fall (pixel/sprites.ts) brings it down, the ground takes it.
   */
  titanFalls(at: XYZ, key: Titan) {
    const { ramp } = FELL[key];
    if (key === 'tusker') this.host.spellImpact('burst', 'blood', at.x, at.y + 2, at.z + 0.1);
    else {
      this.column(at.x, at.y, at.z + 0.2, key === 'hand' ? 26 : 22, 7, 0.8, ramp);
      this.host.spellImpact(key === 'hand' ? 'maw' : 'slot', ramp, at.x, at.y + 2.4, at.z + 0.2);
    }
    this.host.onShake(at, 0.2);
    this.slams.push({ x: at.x, y: at.y, z: at.z, when: this.now + 1, key });
  }

  /** ... and it hits the ground: a ring of dust thrown out wide, its people's ring knocked out, a jolt. */
  private slam(x: number, y: number, z: number, key: Titan) {
    const at = { x, y, z };
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      this.host.dust({ x: x + Math.cos(a) * 2.2, y, z: z + Math.sin(a) * 1.5 }, 2.2);
    }
    this.host.spellRing(x, z, TILE * 2.6, FELL[key].f, FELL[key].ramp, 1.2);
    this.host.chips(at);
    this.host.onShake(at, 0.45);
  }

  /** The game drawn (the channels read it as the effects step: a game stepped without drawing keeps them going too). */
  view(g: Game) {
    this.g = g;
    (this.batch.mesh.material as THREE.ShaderMaterial).uniforms.uSnow.value = g.map.theme === 'winter' ? 1 : 0;
  }

  /** Follow each channel's caster, and pulse its ring and marks. */
  private follow(g: Game) {
    for (let i = this.channels.length - 1; i >= 0; i--) {
      const c = this.channels[i];
      const u = g.entityById(c.id);
      const live = u?.kind === 'unit' && !u.dead && this.now < c.until && (c.kind !== 'starfell' || g.elms.falling(u as Unit));
      if (!live) {
        this.channels.splice(i, 1);
        continue;
      }
      if (!u) continue;
      if (!g.isVisible(u)) continue;
      if (c.kind === 'starfell') {
        // her moonlight stays on her while she holds the stars
        if (this.now >= c.next) {
          c.next = this.now + 0.9;
          this.column(u.pos.x, u.pos.y + 1.2, u.pos.z + 0.1, 18, 2, 1, 'moon', 3);
        }
        continue;
      }
      if (this.now >= c.next) {
        // her reach pulses while it holds, slowly: a ring a second and a glint over every man stacked into confetti
        c.next = this.now + 2.4;
        this.host.spellRing(u.pos.x, u.pos.z, 5 * TILE, 'coin', 'gold', 1.6);
        if (c.marked) continue;
        c.marked = true;
        // everyone she covers marked as she calls it: a seal over each (Last Contract), coin raining on each (Double Pay)
        for (const e of g.spatial.query(u.pos.x, u.pos.z, 5 * TILE)) {
          if (e.kind !== 'unit' || e.dead || (e as Unit).hidden || e.team !== u.team || e.distTo(u.pos.x, u.pos.z) > 5 * TILE) continue;
          const y = e.pos.y + (e as Unit).height;
          if (c.kind === 'last') this.host.spellImpact('glint', 'gold', e.pos.x, y + 0.6, e.pos.z + 0.08);
          else for (let k = 0; k < 3; k++) this.fall(e.pos.x + rand(-0.6, 0.6), y + rand(0, 0.6), e.pos.z + 0.05, COIN_FROM, rand(0, 1), rand(0.35, 0.5), 2, 'gold', Lands.Coin);
        }
      }
    }
  }

  update(dt: number) {
    this.now += dt;
    for (let i = this.slams.length - 1; i >= 0; i--) {
      const m = this.slams[i];
      if (this.now < m.when) continue;
      this.slam(m.x, m.y, m.z, m.key);
      this.slams.splice(i, 1);
    }
    if (this.g && this.channels.length) this.follow(this.g);
    if (this.fl)
      for (let i = 0; i < FALLERS; i++) {
        if (!this.fon[i]) continue;
        this.ft[i] += dt;
        if (this.ft[i] < this.fdur[i]) continue;
        this.fon[i] = 0;
        this.fl--;
        this.land(this.fkind[i], this.fx[i], this.fy[i], this.fz[i]);
      }
    if (this.cl)
      for (let i = 0; i < COLUMNS; i++) {
        if (this.ct[i] >= this.clife[i]) continue;
        this.ct[i] += dt;
        if (this.ct[i] >= this.clife[i]) this.cl--;
      }
  }

  private land(kind: Lands, x: number, y: number, z: number) {
    const at = { x, y, z };
    if (kind === Lands.Coin) {
      this.host.glow.spawn({ x, y, z: z + 0.1, life: 0.12, size: 0.35, sizeEnd: 0.1, r: 5, g: 3.6, b: 1 });
      return;
    }
    // a star: a white instant, its moonlight thrown out in a burst of points, a burn on the ground, light at night
    this.host.spellImpact('moon', 'moon', x, y + 0.9, z + 0.12);
    this.host.glow.spawn({ x, y: y + 0.4, z: z + 0.15, life: 0.1, size: 2.2, sizeEnd: 0.8, r: 3.6, g: 3.4, b: 4.6 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
      this.host.glow.spawn({ x, y: y + 0.2, z, vx: Math.cos(a) * rand(3, 5), vy: rand(1.5, 4), vz: Math.sin(a) * rand(2, 3.5), life: rand(0.3, 0.5), size: rand(0.16, 0.26), sizeEnd: 0.05, r: 2.6, g: 2.2, b: 4.6, gravity: 8, drag: 1.2 });
    }
    this.host.starBurn(x, z);
    this.host.dust(at, 0.7);
  }

  draw() {
    const b = this.batch;
    b.begin();
    if (this.fl)
      for (let i = 0; i < FALLERS; i++) {
        if (!this.fon[i] || this.ft[i] < 0) continue;
        const p = this.ft[i] / this.fdur[i];
        // it gathers speed as it comes down; its tail is what it has crossed, up to a few units of it
        const k = 1 - p * p;
        const hx = this.fx[i] + this.ox[i] * k,
          hy = this.fy[i] + this.oy[i] * k,
          hz = this.fz[i] + this.oz[i] * k;
        const tail = Math.min(1 - k, this.fkind[i] === Lands.Coin ? 0.12 : 0.45);
        const o = b.next() * 12;
        b.d[o] = Math.round(hx * PPU) / PPU;
        b.d[o + 1] = Math.round(hy * PPU) / PPU;
        b.d[o + 2] = hz;
        b.d[o + 3] = this.fw[i];
        b.d[o + 4] = hx + this.ox[i] * tail;
        b.d[o + 5] = hy + this.oy[i] * tail;
        b.d[o + 6] = hz + this.oz[i] * tail;
        b.d[o + 7] = this.fpal[i];
        b.d[o + 8] = 0;
        b.d[o + 9] = p;
        b.d[o + 10] = this.fseed[i];
        b.d[o + 11] = this.fkind[i] === Lands.Star ? 1 : 0;
      }
    if (this.cl)
      for (let i = 0; i < COLUMNS; i++) {
        if (this.ct[i] >= this.clife[i]) continue;
        const o = b.next() * 12;
        b.d[o] = this.cx[i];
        b.d[o + 1] = this.cy[i];
        b.d[o + 2] = this.cz[i];
        b.d[o + 3] = this.cw[i];
        b.d[o + 4] = this.cx[i];
        b.d[o + 5] = this.cy[i] + this.ch[i];
        b.d[o + 6] = this.cz[i];
        b.d[o + 7] = this.cpal[i];
        b.d[o + 8] = 1;
        b.d[o + 9] = this.ct[i] / this.clife[i];
        b.d[o + 10] = i * 0.37;
        b.d[o + 11] = this.ccap[i];
      }
    b.finish();
  }
}
