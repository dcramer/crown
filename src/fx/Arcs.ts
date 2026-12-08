/**
 * Lightning and beams in one draw: every live arc is written into a single LineSegments each frame, a bright
 * core over an aura one art pixel either side (and, for the heavy looks, a darker halo two out), so a bolt is
 * 3 to 5 px wide and reads on any ground. Re-jagged every 0.05 s while it lives. The Gnash use it for the
 * Tusla Coil's strikes and crawl and the Obelisk of Night's beam (gnashFx.ts), the Council for Overcharge's
 * crackle (councilFx.ts), and a raging ley storm for its strikes (Effects.stormBolt).
 */
import * as THREE from 'three';
import type { XYZ } from '../core/vec';
import { rand } from '../core/util';

/** Points along an arc, and arcs alive at once. */
const PTS = 9,
  CAP = 96;
/** Copies per arc: core, four aura, four halo; vertices per copy. */
const COPIES = 9,
  SEGV = (PTS - 1) * 2;
const AURA = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const HALO = [
  [2, 0],
  [-2, 0],
  [0, 2],
  [0, -2],
] as const;

interface Look {
  core: THREE.Color;
  aura: THREE.Color;
  /** The outer ring and how much of it shows, 0 for none. */
  halo: THREE.Color;
  haloA: number;
  /** How far the middle may wander sideways (world units, at most). */
  jag: number;
  /** Seconds it takes to reach its far end (a beam strikes out; lightning is just there). */
  grow: number;
}
const look = (core: number, aura: number, halo: number, haloA: number, jag: number, grow = 0): Look => ({ core: new THREE.Color(core), aura: new THREE.Color(aura), halo: new THREE.Color(halo), haloA, jag, grow });

export const ARC = {
  /** The Tusla Coil's strike: Bitterium-white in a lime aura and a deep green halo. */
  coil: look(0xf6ffe4, 0xa8ff40, 0x2e7a18, 0.7, 0.8),
  /** The coil's idle crawl over its shard: thin, no halo. */
  crawl: look(0xe8ffc0, 0x6cc82c, 0, 0, 0.25),
  /** The Obelisk of Night's beam: a white-violet core, a violet aura, a night-purple halo, struck out in 0.05 s. */
  beam: look(0xfbf4ff, 0xc28cff, 0x4a1c96, 0.85, 0.06, 0.05),
  /** Violet threads climbing the Obelisk as it charges. */
  charge: look(0xeadcff, 0x8a52e0, 0, 0, 0.18),
  /**
   * Overcharge crackling over a Council wrought in a raging storm (councilFx.ts): ley-white threads in a deep-green
   * halo, so they read against the bronze.
   */
  ley: look(0xf0fffa, 0x6ee0b0, 0x14402e, 0.6, 0.22),
  /** A raging ley storm's strike from the sky (render/Sky.ts): white-violet, wide-jagged, a dark violet halo. */
  storm: look(0xfaf6ff, 0xb8a8ff, 0x3c2e86, 0.7, 1.4),
} as const;
export type ArcLook = keyof typeof ARC;

export class Arcs {
  readonly mesh: THREE.LineSegments;
  private pos: Float32Array;
  private col: Float32Array;
  private posAttr: THREE.BufferAttribute;
  private colAttr: THREE.BufferAttribute;
  /** Per arc: from xyz, to xyz, age, life, rejag timer. */
  private a = new Float32Array(CAP * 9);
  private looks: (Look | null)[] = new Array(CAP).fill(null);
  /** Per arc, the sideways offset of each point (world units). */
  private jag = new Float32Array(CAP * PTS);
  private next = 0;
  private live = 0;

  constructor(scene: THREE.Scene) {
    this.pos = new Float32Array(CAP * COPIES * SEGV * 3);
    this.col = new Float32Array(CAP * COPIES * SEGV * 4);
    const geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.posAttr).setAttribute('color', this.colAttr);
    geo.setDrawRange(0, 0);
    this.mesh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 41;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** An arc from `from` to `to` for `life` seconds (the oldest gives way when all are alive). */
  add(kind: ArcLook, from: XYZ, to: XYZ, life: number) {
    let i = -1;
    for (let k = 0; k < CAP; k++) {
      const j = (this.next + k) % CAP;
      if (!this.looks[j]) {
        i = j;
        break;
      }
    }
    if (i < 0) i = this.next;
    else this.live++;
    this.next = (i + 1) % CAP;
    const a = this.a,
      o = i * 9;
    a[o] = from.x;
    a[o + 1] = from.y;
    a[o + 2] = from.z;
    a[o + 3] = to.x;
    a[o + 4] = to.y;
    a[o + 5] = to.z;
    a[o + 6] = 0;
    a[o + 7] = life;
    a[o + 8] = 0;
    this.looks[i] = ARC[kind];
  }

  update(dt: number) {
    if (!this.live) {
      this.mesh.visible = false;
      return;
    }
    const a = this.a;
    let v = 0;
    for (let i = 0; i < CAP; i++) {
      const L = this.looks[i];
      if (!L) continue;
      const o = i * 9;
      a[o + 6] += dt;
      if (a[o + 6] >= a[o + 7]) {
        this.looks[i] = null;
        this.live--;
        continue;
      }
      a[o + 8] -= dt;
      if (a[o + 8] <= 0) {
        a[o + 8] = 0.05;
        this.rejag(i, L.jag);
      }
      v = this.write(i, L, v);
    }
    this.mesh.geometry.setDrawRange(0, v);
    this.mesh.visible = v > 0;
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
  }

  private rejag(i: number, jag: number) {
    const a = this.a,
      o = i * 9;
    const dx = a[o + 3] - a[o],
      dy = a[o + 4] - a[o + 1],
      dz = a[o + 5] - a[o + 2];
    const len = Math.hypot(dx, dy - dz);
    const w = Math.min(jag, len * 0.3);
    for (let k = 0; k < PTS; k++) {
      const u = k / (PTS - 1);
      this.jag[i * PTS + k] = k === 0 || k === PTS - 1 ? 0 : rand(-1, 1) * Math.sin(u * Math.PI) * w;
    }
  }

  /** Halo, aura, then core, so the core lands on top within the one draw. */
  private write(i: number, L: Look, v: number) {
    const a = this.a,
      o = i * 9;
    const fx = a[o],
      fy = a[o + 1],
      fz = a[o + 2];
    const age = a[o + 6],
      left = a[o + 7] - age;
    const reach = L.grow > 0 ? Math.min(1, age / L.grow) : 1;
    const dx = (a[o + 3] - fx) * reach,
      dy = (a[o + 4] - fy) * reach,
      dz = (a[o + 5] - fz) * reach;
    // sideways on screen: across the arc's on-screen direction (x, y − z)
    const len = Math.hypot(dx, dy - dz) || 1;
    const nx = -(dy - dz) / len,
      ny = dx / len;
    const fade = Math.min(1, left / 0.08);
    if (L.haloA > 0) for (const [ox, oy] of HALO) v = this.copy(i, fx, fy, fz, dx, dy, dz, nx, ny, ox, oy, L.halo, L.haloA * fade, v);
    for (const [ox, oy] of AURA) v = this.copy(i, fx, fy, fz, dx, dy, dz, nx, ny, ox, oy, L.aura, fade, v);
    return this.copy(i, fx, fy, fz, dx, dy, dz, nx, ny, 0, 0, L.core, fade, v);
  }

  private copy(i: number, fx: number, fy: number, fz: number, dx: number, dy: number, dz: number, nx: number, ny: number, ox: number, oy: number, c: THREE.Color, alpha: number, v: number) {
    const p = this.pos,
      q = this.col,
      jag = this.jag;
    let px = 0,
      py = 0,
      pz = 0;
    for (let k = 0; k < PTS; k++) {
      const u = k / (PTS - 1),
        j = jag[i * PTS + k];
      // snapped to the art pixel, so the bolt steps like the sprites around it
      const x = Math.round((fx + dx * u + nx * j) * 8) / 8 + ox / 8,
        y = Math.round((fy + dy * u + ny * j) * 8) / 8 + oy / 8,
        z = fz + dz * u;
      if (k > 0) {
        p[v * 3] = px;
        p[v * 3 + 1] = py;
        p[v * 3 + 2] = pz;
        p[v * 3 + 3] = x;
        p[v * 3 + 4] = y;
        p[v * 3 + 5] = z;
        for (let n = 0; n < 2; n++, v++) {
          q[v * 4] = c.r;
          q[v * 4 + 1] = c.g;
          q[v * 4 + 2] = c.b;
          q[v * 4 + 3] = alpha;
        }
      }
      px = x;
      py = y;
      pz = z;
    }
    return v;
  }
}
