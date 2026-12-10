/**
 * The Rimeswarm's effects as drawn (presentation only: reads the sim's plain state between frames, never writes it,
 * and draws nothing from the sim's random stream):
 * - a unit digging in or coming up throws a spray of dirt and rime;
 * - a Lurcher's strike runs a line of ice spines up out of the ground, through its target and on past it (Swarm.ts
 *   `spines`), and lets them sink;
 * - a Mutelisk's blow is a crescent of ice that leaps from foe to foe (Swarm.ts `glaive`);
 * - Consume draws violet threads out of the eaten Rimeling into the Defroster (Swarm.ts `devour`);
 * - Spawn Larvae bursts out of the Maw's throat;
 * - the Overmaw's Hand: the sky splits over where it will land (Rime.ts calls `Effects.iceShard` while it waits),
 *   and it comes down with violet ichor running from the torn wrist.
 * Three instanced batches (spines, the glaive, the rift), each one draw and hidden while empty; the rest is the
 * shared glow and smoke particles. Nothing is allocated per frame once a unit's record exists.
 */
import * as THREE from 'three';
import { Pix, hash2 } from '../pixel/Pix';
// (on the units' grid, UPU, since they halved on 2026-12-09: areas keep their world radius, their strokes and the marks on
// a body go to the units' pixel)
import { UPU as PPU } from '../render/Renderer';
import { QuadBatch } from '../render/QuadBatch';
import { NEUTRAL, isSeat } from '../core/defs';
import { SWARM } from '../core/Swarm';
import { RIME as RIME_RULES } from '../core/Rime';
import { TILE, type GameMap } from '../world/GameMap';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import type { Building } from '../entities/Building';
import type { Game } from '../core/Game';
import type { ParticleSystem } from './Particles';
import { BLD_INK, GLOW, HOLLOW, ICE, RIME, VEIN } from '../pixel/rimeKit';
import { Vec3 } from '../core/vec';

function tex(p: Pix) {
  const t = new THREE.CanvasTexture(p.toCanvas());
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** A spine: 8×16, three cuts (a tall shard, a leaning pair, a squat cluster), each on a ragged foot of rime. */
const SW = 8,
  SH = 16;
function spineTex() {
  const p = new Pix(SW * 3, SH);
  for (let v = 0; v < 3; v++) {
    const q = new Pix(SW, SH);
    // shard(x of the root's middle, root half-width, height, lean of the tip)
    const shard = (x: number, hw: number, h: number, lean: number) => {
      for (let y = 0; y < h; y++) {
        const t = y / h;
        const w = hw * (1 - t);
        const cx = x + lean * t;
        for (let xx = Math.floor(cx - w); xx <= Math.ceil(cx + w); xx++) {
          const u = (xx + 0.5 - cx) / Math.max(0.5, w + 0.5);
          if (Math.abs(u) > 1) continue;
          // a hard edge down the middle: lit left face, dark right face, and the Mouth's light caught in the ice
          // along the edge (both faces in ice alone went to dark slabs under the night grade)
          const seam = Math.abs(u - 0.15) < 0.32 && t < 0.8 && w > 0.7;
          q.set(xx, SH - 3 - y, seam ? GLOW[t < 0.5 ? 3 : 4] :u < -0.1 ? ICE[t > 0.5 ? 3 : 2] : u < 0.4 ? ICE[2] : ICE[1]);
        }
      }
      q.set(Math.round(x + lean), SH - 3 - h, ICE[3]);
    };
    if (v === 0) shard(3.5, 2.6, 12, 0.5);
    else if (v === 1) {
      shard(2.5, 1.8, 9, -1);
      shard(5, 2, 11, 1.2);
    } else {
      shard(2, 1.6, 6, -1);
      shard(4, 2.2, 8, 0.3);
      shard(6, 1.4, 5, 1);
    }
    // the ground it burst through: a crust of rime and a dark vein where it split
    for (let x = 0; x < SW; x++) {
      if (hash2(x, v, 31) < 0.8) q.set(x, SH - 2, hash2(x, v, 32) < 0.35 ? VEIN[1] : RIME[2]);
      if (hash2(x, v, 33) < 0.45) q.set(x, SH - 3, RIME[3]);
    }
    q.outline(BLD_INK);
    p.blit(q, v * SW, 0);
  }
  return tex(p);
}

/** The Mutelisk's glaive: 12×12, four turns of a two-hooked crescent of ice round a violet heart. */
const GW = 12;
function glaiveTex() {
  const p = new Pix(GW * 4, GW);
  for (let f = 0; f < 4; f++) {
    const q = new Pix(GW, GW);
    const a0 = (f / 4) * Math.PI;
    for (let y = 0; y < GW; y++)
      for (let x = 0; x < GW; x++) {
        const dx = x + 0.5 - GW / 2,
          dy = y + 0.5 - GW / 2;
        const r = Math.hypot(dx, dy);
        const a = Math.atan2(dy, dx) - a0;
        // two blades, each a hooked arc thinning to its point
        const s = ((a % Math.PI) + Math.PI) % Math.PI;
        const reach = 2 + 3.4 * (s / Math.PI);
        if (r < 1.6) q.set(x, y, r < 0.9 ? GLOW[4] : GLOW[3]);
        else if (r <= reach && r > reach - 1.8) q.set(x, y, s / Math.PI > 0.8 ? ICE[3] : dx - dy < 0 ? ICE[2] : ICE[1]);
        else if (r < 2.4) q.set(x, y, GLOW[2]);
      }
    q.outline(BLD_INK);
    p.blit(q, f * GW, 0);
  }
  return tex(p);
}

/**
 * The sky splitting: 48×200 at the art's own scale, four frames as it opens, a hairline of the Mouth's light, then a
 * ragged rent with the dark showing through and cracks branching off it. It is widest at the top and runs off the top
 * of the screen, coming down out of the sky to a point over where the Hand will land (a rent pointed at both ends,
 * drawn larger than the art, read as a thing standing in the field).
 */
const RW = 48,
  RH = 200;
function riftTex() {
  const p = new Pix(RW * 4, RH);
  // the rent's path: a jagged line down the middle, the same in every frame
  const path: number[] = [];
  let x = RW / 2;
  for (let y = 0; y < RH; y++) {
    if (y % 6 === 0) x = RW / 2 + (hash2(y, 0, 71) - 0.5) * (4 + 8 * (1 - y / RH));
    path.push(x);
  }
  for (let f = 0; f < 4; f++) {
    const q = new Pix(RW, RH);
    const open = [1, 3.4, 6, 8.5][f];
    for (let y = 0; y < RH; y++) {
      // smoothed between the kinks; wide in the sky, narrowing down to a point over the ground
      const k = Math.floor(y / 6) * 6,
        t = (y - k) / 6;
      const cx = path[k] + ((path[Math.min(RH - 1, k + 6)] ?? path[k]) - path[k]) * t;
      // pointed at the top too: cut flat there, its dark end showed as a black block whenever the top was on screen
      const w = open * (0.35 + 0.65 * (1 - y / RH)) * Math.min(1, (RH - 1 - y) / 16) * Math.sqrt(Math.min(1, (y + 1) / 40));
      for (let xx = Math.floor(cx - w - 2); xx <= Math.ceil(cx + w + 2); xx++) {
        const d = Math.abs(xx + 0.5 - cx);
        if (d <= w - 1.2) q.set(xx, y, f >= 2 ? (d < w - 2.4 ? HOLLOW : GLOW[0]) : GLOW[3]);
        else if (d <= w) q.set(xx, y, f === 0 ? GLOW[4] : GLOW[3]);
        else if (d <= w + 1 && f >= 1 && hash2(xx, y, 72 + f) < 0.6) q.set(xx, y, GLOW[2]);
        else if (d <= w + 2 && f >= 2 && hash2(xx, y, 73) < 0.25) q.set(xx, y, GLOW[1]);
      }
    }
    // cracks branching off, more as it opens
    for (let b = 0; b < f * 6; b++) {
      const y0 = Math.floor(hash2(b, 1, 74) ** 1.5 * (RH - 30));
      const dir = hash2(b, 2, 74) < 0.5 ? -1 : 1;
      let bx = path[y0],
        by = y0;
      for (let s = 0; s < 5 + f * 3; s++) {
        bx += dir * (hash2(b, s, 75) < 0.6 ? 1 : 0);
        by += hash2(b, s, 76) < 0.5 ? 1 : 0;
        q.set(Math.round(bx), by, s < 2 ? GLOW[3] : GLOW[2]);
      }
    }
    p.blit(q, f * RW, 0);
  }
  return tex(p);
}

/**
 * Chips thrown about, 4×4: a clod of earth, a chip of rime crust, a splinter of ice, a drop of the Mouth's ichor,
 * a gobbet of pale grub-stuff, and a drop of their dark blood.
 */
const CW = 4,
  CHIPS = 7;
const enum Chip {
  Clod,
  Crust,
  Splinter,
  Ichor,
  Grub,
  Blood,
  Mote,
}
function chipTex() {
  const p = new Pix(CW * CHIPS, CW);
  const rows: [string[], Record<string, number>][] = [
    [['.ab.', 'abbc', 'bbcc', '.cc.'], { a: 0x7a6248, b: 0x5a4632, c: 0x3a2c20 }],
    [['.aa.', 'abbb', '.bc.', '....'], { a: RIME[3], b: RIME[1], c: VEIN[1] }],
    [['...a', '..ab', '.ab.', 'bc..'], { a: ICE[3], b: ICE[2], c: ICE[0] }],
    [['.a..', 'abb.', 'bbc.', '.c..'], { a: GLOW[3], b: GLOW[2], c: GLOW[1] }],
    [['.ab.', 'abbc', '.bc.', '....'], { a: 0xcac9d2, b: 0xa6a5b0, c: 0x7a5062 }],
    [['....', '.ab.', 'abbc', '.cc.'], { a: 0x6a2a2c, b: 0x5a2024, c: 0x44161a }],
    [['.b..', 'bab.', '.bc.', '....'], { a: GLOW[4], b: GLOW[3], c: GLOW[1] }],
  ];
  rows.forEach(([r, k], i) => p.stamp(i * CW, 0, r, k));
  return tex(p);
}

const VERT = /* glsl */ `
attribute vec4 aPos; // x, y, z (the quad's foot), frame
attribute vec2 aExt; // how much has risen out of the ground (0..1), scale
uniform vec2 uSize;
uniform float uFrames;
varying vec2 vUv;
varying float vRise;
void main() {
  vec2 s = uSize * aExt.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(aPos.xyz + vec3(position.x * s.x, (position.y + 0.5) * s.y - (1.0 - aExt.x) * s.y, 0.0), 1.0);
  vUv = vec2((uv.x + aPos.w) / uFrames, uv.y);
  vRise = aExt.x;
}`;
const FRAG = /* glsl */ `
uniform sampler2D map;
varying vec2 vUv;
varying float vRise;
void main() {
  // a spine rising shows only what is out of the ground
  if (vUv.y < 1.0 - vRise) discard;
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.5) discard;
  gl_FragColor = c;
}`;

function batch(scene: THREE.Scene, map: THREE.Texture, w: number, h: number, frames: number, air: boolean) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { map: { value: map }, uSize: { value: new THREE.Vector2(w / PPU, h / PPU) }, uFrames: { value: frames } },
    transparent: true,
    depthTest: !air,
    depthWrite: !air,
  });
  const b = new QuadBatch(scene, mat, [
    ['aPos', 4],
    ['aExt', 2],
  ]);
  b.mesh.renderOrder = air ? 31 : 1;
  return b;
}

const snap = (v: number) => Math.round(v * PPU) / PPU;
function put(b: QuadBatch, x: number, y: number, z: number, frame: number, rise = 1, scale = 1) {
  const o = b.next() * 6;
  b.d[o] = snap(x);
  b.d[o + 1] = snap(y);
  b.d[o + 2] = z;
  b.d[o + 3] = frame;
  b.d[o + 4] = rise;
  b.d[o + 5] = scale;
}

/** What a swarm unit looked like last frame. */
interface Seen {
  u: Unit;
  frame: number;
  burrowed: boolean;
  reveal: number;
  mana: number;
  x: number;
  z: number;
}
/** A spine in the ground: where, its cut, when it rises (view seconds) and how long it stands. */
interface Spine {
  x: number;
  y: number;
  z: number;
  v: number;
  at: number;
  life: number;
}
/** A glaive in flight: its legs' ends (x, y, z each), the leg it is on and how far along. */
interface Glaive {
  pts: number[];
  t: number;
}
/** Consume's threads: from where the Rimeling was into its Defroster, drawn in for half a second. */
interface Thread {
  x: number;
  y: number;
  z: number;
  to: Unit;
  t: number;
}
interface Rift {
  x: number;
  z: number;
  n: number;
  start: number;
  last: number;
  shut: number;
}

const SPINE_LIFE = 0.75;
/** Chips in flight or lying where they fell: a fixed pool, the oldest overwritten. */
const MAX_CHIPS = 384;
const CF = 10; // x, y, z, vx, vy, vz, life left, frame, ground y, gravity
const at = new Vec3();

export class SwarmFx {
  private spines: QuadBatch;
  private glaive: QuadBatch;
  private rift: QuadBatch;
  private chips: QuadBatch;
  private chipD = new Float32Array(MAX_CHIPS * CF);
  private ci = 0;
  private seen = new Map<number, Seen>();
  private larvae = new Map<Building, number>();
  private live: Spine[] = [];
  private flying: Glaive[] = [];
  private rifts: Rift[] = [];
  private threads: Thread[] = [];
  private frame = 0;
  private now = 0;

  constructor(
    scene: THREE.Scene,
    private glow: ParticleSystem,
    private smoke: ParticleSystem,
  ) {
    this.spines = batch(scene, spineTex(), SW, SH, 3, false);
    this.glaive = batch(scene, glaiveTex(), GW, GW, 4, true);
    this.rift = batch(scene, riftTex(), RW, RH, 4, true);
    this.chips = batch(scene, chipTex(), CW, CW, CHIPS, false);
  }

  /** Throw a chip from (x, y, z): it arcs, lands, and lies there till its `life` is out. */
  private chip(g: { map: GameMap }, x: number, y: number, z: number, vx: number, vy: number, vz: number, kind: Chip, life: number, grav = 14) {
    const o = (this.ci++ % MAX_CHIPS) * CF,
      d = this.chipD;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = vx;
    d[o + 4] = vy;
    d[o + 5] = vz;
    d[o + 6] = life;
    d[o + 7] = kind;
    d[o + 8] = g.map.heightAt(x, z);
    d[o + 9] = grav;
  }

  /**
   * A dying swarm building comes apart (Effects.collapse): no fireball and no firelight, but ichor and shards of ice
   * and plate thrown out of it, a breath of the Mouth's light and a cold steam.
   */
  collapse(map: GameMap, pos: { x: number; y: number; z: number }, scale: number) {
    const ground = { map };
    const n = Math.round(6 * scale);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2,
        s = (1.5 + Math.random() * 2.5) * scale;
      const kind = i % 4 === 0 ? Chip.Crust : i % 4 === 1 ? Chip.Splinter : Chip.Ichor;
      this.chip(ground, pos.x, pos.y + 0.6, pos.z, Math.cos(a) * s, 3 + Math.random() * 4, Math.sin(a) * s * 0.6, kind, 2 + Math.random() * 2);
    }
    for (let i = 0; i < 5 * scale; i++) this.glow.spawn({ x: pos.x, y: pos.y + 0.4, z: pos.z + 0.1, vx: (Math.random() - 0.5) * 4, vy: 1 + Math.random() * 3, vz: (Math.random() - 0.5) * 2, life: 0.4 + Math.random() * 0.4, size: 0.2 + Math.random() * 0.15, sizeEnd: 0.05, r: 1.1, g: 0.5, b: 2.6, drag: 1.5 });
    for (let i = 0; i < 2; i++) this.smoke.spawn({ x: pos.x + (Math.random() - 0.5) * scale, y: pos.y + 0.4, z: pos.z, vx: (Math.random() - 0.5) * 0.8, vy: 0.5 + Math.random() * 0.5, vz: 0, life: 1.1 + Math.random() * 0.5, size: 0.8 * scale, sizeEnd: 2 * scale, r: 0.62, g: 0.6, b: 0.7, a: 0.9, drag: 1.5 });
  }

  /** Rime.ts drops ice from a splitting sky while a Hand is on its way (Effects.iceShard): gather each into its rent. */
  shard(x: number, z: number) {
    for (const r of this.rifts)
      if (Math.abs(r.x - x) < 6 && Math.abs(r.z - z) < 6) {
        // the drops scatter round the landing spot: their mean is the spot
        r.n++;
        r.x += (x - r.x) / r.n;
        r.z += (z - r.z) / r.n;
        r.last = this.now;
        return;
      }
    this.rifts.push({ x, z, n: 1, start: this.now, last: this.now, shut: -1 });
  }

  update(g: Game, dt: number) {
    this.now += dt;
    this.frame++;
    if (g.swarm.active) this.watch(g);
    this.draw(g, dt);
  }

  /** Compare each swarm unit and Maw with how it was last frame. */
  private watch(g: Game) {
    const f = this.frame;
    for (const p of g.players) {
      if (p.faction !== 'rime') continue;
      for (const b of p.buildings) {
        if (!isSeat(b.key) || b.dead || !b.built) continue;
        const was = this.larvae.get(b);
        // Spawn Larvae: three at once (a Maw grows its own one at a time)
        if (was !== undefined && b.larvae - Math.max(0, was) >= 2 && g.isVisible(b)) this.burst(g, b);
        this.larvae.set(b, b.larvae);
      }
      for (const u of p.units) {
        if (u.dead) continue;
        let s = this.seen.get(u.id);
        if (!s) {
          s = { u, frame: f, burrowed: u.burrowed, reveal: u.revealUntil, mana: u.mana, x: u.pos.x, z: u.pos.z };
          this.seen.set(u.id, s);
          if (u.key === 'hand' && g.isVisible(u)) this.landed(g, u);
          continue;
        }
        const shown = g.isVisible(u) || u.team === g.localTeam;
        if (u.burrowed !== s.burrowed && shown) this.spray(g, u);
        // a strike sets the striker's reveal: the moment the blow lands
        if (u.revealUntil > s.reveal + 0.5 && u.target && !u.target.dead) {
          if (u.def.burrowStrike && u.burrowed && (shown || g.isVisible(u.target))) this.lurch(g, u, u.target);
          else if (u.def.bounces && shown) this.throwGlaive(g, u, u.target);
        }
        if (u.key === 'caster' && u.mana - s.mana >= SWARM.consume * 0.8 && shown) this.consumed(g, u);
        if (u.key === 'hand' && shown && Math.random() < 0.05) this.drip(g, u, 1);
        s.frame = f;
        s.burrowed = u.burrowed;
        s.reveal = u.revealUntil;
        s.mana = u.mana;
        s.x = u.pos.x;
        s.z = u.pos.z;
      }
    }
    // forget the gone (a few frames late, so Consume can still find the one it ate)
    for (const [id, s] of this.seen) if (f - s.frame > 3) this.seen.delete(id);
    for (const b of this.larvae.keys()) if (b.dead || b.removed) this.larvae.delete(b);
  }

  /** Dirt and rime thrown up round a unit going under or coming up. */
  private spray(g: Game, u: Unit) {
    const x = u.pos.x,
      z = u.pos.z,
      y = g.map.heightAt(x, z);
    // clods of earth, and chips of the crust (pale grey-blue, never white), flung out in a ring
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2,
        s = 1 + Math.random() * 2;
      this.chip(g, x + Math.cos(a) * 0.3, y + 0.2, z + Math.sin(a) * 0.2, Math.cos(a) * s, 3 + Math.random() * 3, Math.sin(a) * s * 0.6, i % 3 === 0 ? Chip.Crust : Chip.Clod, 0.9 + Math.random() * 0.6);
    }
    for (let i = 0; i < 6; i++) this.smoke.spawn({ x: x + (Math.random() - 0.5) * 0.8, y: y + 0.1, z: z + (Math.random() - 0.5) * 0.6, vx: (Math.random() - 0.5) * 1.6, vy: 0.3 + Math.random() * 0.4, vz: (Math.random() - 0.5) * 1, life: 0.8 + Math.random() * 0.4, size: 0.7, sizeEnd: 1.8, r: 0.56, g: 0.52, b: 0.46, a: 1.2, drag: 2 });
  }

  /** The Lurcher's line: spines bursting up in a wave from it through the target and on past. */
  private lurch(g: Game, u: Unit, t: Entity) {
    const dx = t.pos.x - u.pos.x,
      dz = t.pos.z - u.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    const ux = dx / d,
      uz = dz / d;
    const len = d + SWARM.spines * TILE;
    const n = Math.max(4, Math.round(len / 0.7));
    for (let i = 1; i <= n; i++) {
      const k = (i / n) * len;
      // jittered either side of the line, the wave running out at about thirty tiles a second
      const side = (i % 2 ? 1 : -1) * (0.15 + Math.random() * 0.25);
      const x = u.pos.x + ux * k - uz * side,
        z = u.pos.z + uz * k + ux * side;
      if (!g.fog.isVisible(x, z)) continue;
      const y = g.map.heightAt(x, z);
      this.live.push({ x, y, z, v: Math.abs(k - d) < 1.2 ? 0 : Math.floor(Math.random() * 3), at: this.now + k / 40, life: SPINE_LIFE });
      if (Math.random() < 0.6) this.chip(g, x, y + 0.2, z + 0.1, (Math.random() - 0.5) * 2, 2 + Math.random() * 2, 0, Math.random() < 0.5 ? Chip.Crust : Chip.Splinter, 0.8);
    }
  }

  /** The Mutelisk's crescent: to its target, then on to the nearest foes within its leap, as the sim's blow goes. */
  private throwGlaive(g: Game, u: Unit, t: Entity) {
    const pts = [u.pos.x, u.pos.y + 3.5, u.pos.z];
    t.aimPoint(at);
    pts.push(at.x, at.y, at.z);
    let prev: Entity = t,
      from: Entity = t;
    for (let n = 0; n < (u.def.bounces ?? 0); n++) {
      let next: Entity | null = null,
        nd = SWARM.glaive.reach * TILE;
      for (const e of g.spatial.near(from.pos.x, from.pos.z, nd + 2)) {
        if (e === from || e === prev || e === t || e.dead || e.team === u.team || g.allied(e.team, u.team) || e.team === NEUTRAL) continue;
        const dd = e.distTo(from.pos.x, from.pos.z);
        if (dd < nd) (nd = dd), (next = e);
      }
      if (!next) break;
      next.aimPoint(at);
      pts.push(at.x, at.y, at.z);
      prev = from;
      from = next;
    }
    this.flying.push({ pts, t: 0 });
  }

  /** Consume: threads of violet drawn out of the eaten Rimeling into its Defroster. */
  private consumed(g: Game, c: Unit) {
    let best: Seen | null = null,
      bd = 4 * TILE;
    for (const s of this.seen.values()) {
      if (s.u.key !== 'melee' || s.u.team !== c.team || !s.u.dead) continue;
      const d = Math.hypot(s.x - c.pos.x, s.z - c.pos.z);
      if (d < bd) (bd = d), (best = s);
    }
    const fx = best ? best.x : c.pos.x + Math.sin(c.heading) * 2,
      fz = best ? best.z : c.pos.z + Math.cos(c.heading) * 2;
    const y0 = g.map.heightAt(fx, fz) + 0.4,
      y1 = c.pos.y + 1.4;
    this.threads.push({ x: fx, y: y0, z: fz, to: c, t: 0 });
    // what was left of it: a dark smear of ichor, and the Defroster's halo flaring
    for (let i = 0; i < 8; i++) this.chip(g, fx + (Math.random() - 0.5) * 0.6, y0, fz, (Math.random() - 0.5) * 2, 1 + Math.random() * 2, 0, i & 1 ? Chip.Blood : Chip.Ichor, 1.2);
    this.glow.spawn({ x: c.pos.x, y: y1, z: c.pos.z + 0.05, life: 0.35, size: 1.1, sizeEnd: 0.3, r: 1.2, g: 0.6, b: 2.8 });
  }

  /** Spawn Larvae: the Maw's throat heaves the Mouth's light up, and grubs slop out onto the crust. */
  private burst(g: Game, b: Building) {
    const y = g.map.heightAt(b.cx, b.cz);
    // (from the throat, drawn just before the sprite: behind it, the burst was lost in the building)
    for (let i = 0; i < 24; i++) this.glow.spawn({ x: b.cx + (Math.random() - 0.5) * 1.5, y: y + b.size * 0.9, z: b.cz + b.size + 0.2, vx: (Math.random() - 0.5) * 3, vy: 3 + Math.random() * 4, vz: 0, life: 0.6 + Math.random() * 0.4, size: 0.24, sizeEnd: 0.06, r: 1.5, g: 0.7, b: 3.4, r2: 0.4, g2: 0.15, b2: 1.1, gravity: 6 });
    // gobbets of pale grub-stuff and dark ichor thrown out over the lip
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI;
      this.chip(g, b.cx + (Math.random() - 0.5), y + 1.4, b.cz + b.size + 0.3, Math.cos(a) * 3.5, 3 + Math.random() * 3, Math.sin(a) * 2, i % 3 === 0 ? Chip.Ichor : Chip.Grub, 1.4 + Math.random() * 0.6);
    }
  }

  /** The Hand comes down: ichor rains off the torn wrist and the rent above it slams shut. */
  private landed(g: Game, u: Unit) {
    for (const r of this.rifts) if (Math.abs(r.x - u.pos.x) < 8 && Math.abs(r.z - u.pos.z) < 8) r.shut = this.now;
    this.drip(g, u, 14);
    const y = g.map.heightAt(u.pos.x, u.pos.z);
    for (let i = 0; i < 24; i++) this.glow.spawn({ x: u.pos.x + (Math.random() - 0.5) * 2, y: y + 6 + Math.random() * 6, z: u.pos.z, vy: -18, life: 0.4, size: 0.3, sizeEnd: 0.1, r: 1.2, g: 0.55, b: 2.8 });
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      this.smoke.spawn({ x: u.pos.x, y: y + 0.2, z: u.pos.z, vx: Math.cos(a) * 3, vy: 0.4, vz: Math.sin(a) * 2, life: 1, size: 0.7, sizeEnd: 1.8, r: 0.6, g: 0.64, b: 0.7, a: 0.9, drag: 2 });
    }
  }

  /** Violet ichor running from the Hand's wrist (its sprite's foot) and spattering the rime. */
  private drip(g: Game, u: Unit, n: number) {
    const y = g.map.heightAt(u.pos.x, u.pos.z);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      this.chip(g, u.pos.x + Math.cos(a) * 0.6, y + 0.4 + Math.random() * 0.6, u.pos.z + 0.3, Math.cos(a) * 1.2, 0.8 + Math.random() * 1.5, 0, Chip.Ichor, 0.9 + Math.random() * 0.6);
    }
  }

  private draw(g: Game, dt: number) {
    const now = this.now;
    this.spines.begin();
    for (let i = this.live.length - 1; i >= 0; i--) {
      const s = this.live[i];
      const age = now - s.at;
      if (age > s.life) {
        this.live[i] = this.live[this.live.length - 1];
        this.live.pop();
        continue;
      }
      if (age < 0) continue;
      // a glint of ice at its tip as it breaks the surface (it keeps an edge at night)
      if (age - dt < 0 && Math.random() < 0.6) this.glow.spawn({ x: s.x, y: s.y + 1.4, z: s.z + 0.1, vy: 0.6, life: 0.25, size: 0.3, sizeEnd: 0.06, r: 1.1, g: 1.3, b: 1.8 });
      // bursts up in a tenth of a second, stands, then sinks back
      const rise = age < 0.1 ? age / 0.1 : age > s.life - 0.3 ? (s.life - age) / 0.3 : 1;
      put(this.spines, s.x, s.y, s.z + 0.05, s.v, Math.max(0.05, rise));
    }
    this.spines.finish();

    this.glaive.begin();
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt / 0.14;
      const leg = Math.floor(f.t),
        legs = f.pts.length / 3 - 1;
      if (leg >= legs) {
        this.flying[i] = this.flying[this.flying.length - 1];
        this.flying.pop();
        continue;
      }
      const k = f.t - leg,
        o = leg * 3;
      const x = f.pts[o] + (f.pts[o + 3] - f.pts[o]) * k,
        y = f.pts[o + 1] + (f.pts[o + 4] - f.pts[o + 1]) * k + Math.sin(k * Math.PI) * 0.8,
        z = f.pts[o + 2] + (f.pts[o + 5] - f.pts[o + 2]) * k;
      put(this.glaive, x, y - (GW * 1.3) / PPU / 2, z, Math.floor(now * 24) & 3, 1, 1.3);
      // a short wake of ice motes; a flare where each leg lands
      if (Math.random() < 0.7) this.glow.spawn({ x, y, z, life: 0.2, size: 0.18, sizeEnd: 0.05, r: 1.1, g: 1.3, b: 2 });
      if (k + dt / 0.14 >= 1) this.glow.spawn({ x: f.pts[o + 3], y: f.pts[o + 4], z: f.pts[o + 5], life: 0.14, size: 0.8, sizeEnd: 0.2, r: 1.3, g: 0.8, b: 3 });
    }
    this.glaive.finish();

    this.chips.begin();
    const d = this.chipD;
    for (let o = 0; o < d.length; o += CF) {
      if (d[o + 6] <= 0) continue;
      d[o + 6] -= dt;
      if (d[o + 1] > d[o + 8]) {
        d[o] += d[o + 3] * dt;
        d[o + 1] += d[o + 4] * dt;
        d[o + 2] += d[o + 5] * dt;
        d[o + 4] -= d[o + 9] * dt;
        // landed: it lies where it fell
        if (d[o + 1] <= d[o + 8]) d[o + 1] = d[o + 8];
      }
      put(this.chips, d[o], d[o + 1], d[o + 2] + 0.05, d[o + 7]);
    }
    // Consume's three strands, each a string of motes pulled along a bowed path into the Defroster
    for (let i = this.threads.length - 1; i >= 0; i--) {
      const th = this.threads[i];
      th.t += dt / 0.6;
      if (th.t >= 1.4 || th.to.dead) {
        this.threads[i] = this.threads[this.threads.length - 1];
        this.threads.pop();
        continue;
      }
      const c = th.to.pos,
        ty = c.y + 1.3;
      for (let sI = 0; sI < 3; sI++)
        for (let k = 0; k < 8; k++) {
          // each bead trails the one ahead; the thread runs out of the body and is reeled in
          const p = th.t - k * 0.06;
          if (p < 0 || p > 1) continue;
          const bow = (sI - 1) * 0.7 * Math.sin(p * Math.PI);
          put(this.chips, th.x + (c.x - th.x) * p + bow, th.y + (ty - th.y) * p + Math.sin(p * Math.PI) * (0.9 + sI * 0.2), th.z + (c.z - th.z) * p + 0.1, Chip.Mote);
        }
      // the leading bead of each strand glows (the threads keep their light after dark)
      if (th.t < 1 && Math.random() < 0.6) {
        const sI = Math.floor(Math.random() * 3),
          p = th.t;
        this.glow.spawn({ x: th.x + (c.x - th.x) * p + (sI - 1) * 0.7 * Math.sin(p * Math.PI), y: th.y + (ty - th.y) * p + Math.sin(p * Math.PI) * (0.9 + sI * 0.2), z: th.z + (c.z - th.z) * p + 0.1, life: 0.25, size: 0.25, sizeEnd: 0.05, r: 1.1, g: 0.5, b: 2.6 });
      }
      if (th.t < 1 && Math.random() < 0.5) this.glow.spawn({ x: c.x, y: ty, z: c.z + 0.05, life: 0.2, size: 0.5, sizeEnd: 0.1, r: 0.9, g: 0.45, b: 2.2 });
    }
    this.chips.finish();

    this.rift.begin();
    for (let i = this.rifts.length - 1; i >= 0; i--) {
      const r = this.rifts[i];
      // the shards stopped falling: the Hand is down (or its maker fell); the rent closes
      if (r.shut < 0 && now - r.last > 0.4) r.shut = now;
      const closing = r.shut >= 0 ? (now - r.shut) / 0.5 : 0;
      if (closing >= 1) {
        this.rifts[i] = this.rifts[this.rifts.length - 1];
        this.rifts.pop();
        continue;
      }
      const open = Math.min(1, (now - r.start) / RIME_RULES.hand.delay);
      const fr = closing > 0 ? Math.max(0, 3 - Math.floor(closing * 4)) : Math.min(3, Math.floor(open * 4));
      const y = g.map.heightAt(r.x, r.z);
      // high over the spot, a flicker of light down the rent now and then
      put(this.rift, r.x, y + 3, r.z, fr);
      if (Math.random() < dt * (4 + open * 10)) this.glow.spawn({ x: r.x + (Math.random() - 0.5) * 0.8, y: y + 5 + Math.random() * 16, z: r.z, vy: -6, life: 0.3, size: 0.3, sizeEnd: 0.1, r: 1.2, g: 0.6, b: 3 });
    }
    this.rift.finish();
  }
}
