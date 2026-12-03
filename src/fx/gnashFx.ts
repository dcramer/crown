/**
 * The Brotherhood of the Gnash's effects as drawn (presentation only: reads the sim's plain state between frames,
 * never writes it, never draws from its random stream):
 * - the Tusla Coil's strike leaps in Bitterium-green lightning from the shard's tip, and a powered coil crawls with
 *   small arcs over its shard;
 * - the Obelisk of Night charges with violet threads climbing to its eye and a swelling glow, then fires a beam
 *   (its bolt in flight, drawn as the beam rather than a mote: Shots.ts skips it);
 * - a defence gone silent for want of power (Gnash.ts `silent`) sputters a dead spark now and then.
 * Every arc and beam is one draw (Arcs.ts); the rest is the shared glow and smoke particles.
 */
import * as THREE from 'three';
import type { Building } from '../entities/Building';
import type { Game } from '../core/Game';
import type { XYZ } from '../core/vec';
import { GNASH } from '../core/Gnash';
import { rand } from '../core/util';
import { TEAM_RAMPS, rgb } from '../pixel/palette';
import { Arcs } from './Arcs';
import type { ParticleSystem } from './Particles';

interface Tower {
  tip: THREE.Vector3;
  /** Seconds since its charge last began (a new target, or the last shot). */
  since: number;
  /** Seconds since the sim last said it was charging or firing. */
  idle: number;
}

const from = new THREE.Vector3(),
  to = new THREE.Vector3();

export class GnashFx {
  private arcs: Arcs;
  private towers = new Map<Building, Tower>();
  private shot = new WeakSet<object>();

  constructor(
    scene: THREE.Scene,
    private glow: ParticleSystem,
    private smoke: ParticleSystem,
  ) {
    this.arcs = new Arcs(scene);
  }

  update(dt: number) {
    this.arcs.update(dt);
  }

  private tower(b: Building) {
    let t = this.towers.get(b);
    if (!t) this.towers.set(b, (t = { tip: new THREE.Vector3(b.cx, b.baseY + b.height * 0.9, b.cz), since: 0, idle: 99 }));
    return t;
  }

  /** The Tusla Coil's lightning, one leap of it (Tuskborn.ts `stormStrike`): the first leap leaves from the shard's tip. */
  bolt(a: XYZ, b: XYZ) {
    from.set(a.x, a.y, a.z);
    for (const [k, t] of this.towers)
      if (k.key === 'cannontower' && Math.abs(k.cx - a.x) < 1 && Math.abs(k.cz - a.z) < 1) {
        from.copy(t.tip);
        break;
      }
    this.arcs.add('coil', from, b, 0.26);
    // a second, fainter fork for a frame or two, so the strike flickers rather than sits
    this.arcs.add('crawl', from, b, 0.09);
    this.glow.spawn({ x: b.x, y: b.y, z: b.z, life: 0.14, size: 1, sizeEnd: 0.3, r: 2.2, g: 4.4, b: 1.2 });
    for (let k = 0; k < 4; k++) this.glow.spawn({ x: b.x, y: b.y, z: b.z, vx: rand(-3, 3), vy: rand(1, 4), vz: rand(-1, 1), life: rand(0.15, 0.3), size: 0.1, r: 3, g: 5, b: 1.6, gravity: 10 });
  }

  /**
   * A building taken by a Drudge: the old colours shed off it as it changes hands, the taker's flying up off the roof in
   * a column of motes, a ring of them running out round the footing, a scatter of Bitterium sparks where he went in.
   */
  seized(b: Building, team: number) {
    // the team's hue pushed to full saturation at the glow's strength (the green motes run 3–5 a channel): the ramps'
    // own greyish mids add up to white
    const c = rgb(TEAM_RAMPS[team]?.[3] ?? 0xffffff),
      lo = Math.min(...c),
      hi = Math.max(...c);
    const [r, g, bl] = c.map((v) => 0.3 + (3.2 * (v - lo)) / Math.max(1, hi - lo));
    const top = b.baseY + b.height,
      half = b.size; // (half the footprint: a tile is 2 units)
    for (let i = 0; i < 28; i++)
      // (over the sprite, which stands on the footprint's south edge)
      this.glow.spawn({ x: b.cx + rand(-half, half) * 0.8, y: b.baseY + rand(0.2, b.height), z: b.cz + half + rand(0.4, 1), vx: rand(-0.3, 0.3), vy: rand(0.8, 2), vz: rand(-0.3, 0.3), life: rand(1.2, 2), size: rand(1, 1.5), sizeEnd: 0.2, r, g, b: bl, drag: 0.8 });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      this.glow.spawn({ x: b.cx + Math.cos(a) * half, y: b.baseY + 0.2, z: b.cz + Math.sin(a) * half, vx: Math.cos(a) * 2.6, vy: 0.4, vz: Math.sin(a) * 2.6, life: 0.7, size: 1.1, sizeEnd: 0.3, r, g, b: bl, drag: 2 });
    }
    this.glow.spawn({ x: b.cx, y: (top + b.baseY) / 2, z: b.cz + half + 0.8, life: 0.5, size: b.size * 1.6, sizeEnd: b.size * 0.3, r: r * 0.5, g: g * 0.5, b: bl * 0.5 });
    for (let k = 0; k < 10; k++) this.glow.spawn({ x: b.cx, y: b.baseY + 0.6, z: b.cz + half, vx: rand(-2.5, 2.5), vy: rand(1, 3.5), vz: rand(-0.5, 1.5), life: rand(0.25, 0.5), size: 0.12, r: 3, g: 5, b: 1.6, gravity: 8 });
  }

  /** The Obelisk begins a charge (Gnash.ts `charged`: a new target, or after a lapse). */
  charge(b: Building) {
    const t = this.tower(b);
    t.since = 0;
    t.idle = 0;
  }

  /**
   * A Gnash defence as drawn this frame (Looks.ts), `tip` where its art puts the eye or the shard's point. A silent
   * one only sputters.
   */
  frame(b: Building, tip: XYZ, dt: number, silent: boolean) {
    const t = this.tower(b);
    t.tip.set(tip.x, tip.y, tip.z);
    if (!dt) return;
    if (silent) {
      if (Math.random() < dt * 1.2) {
        this.glow.spawn({ x: tip.x + rand(-0.3, 0.3), y: tip.y, z: tip.z, vx: rand(-1, 1), vy: rand(0.5, 1.5), vz: 0, life: rand(0.2, 0.35), size: 0.08, r: 0.9, g: 1.2, b: 0.6, gravity: 8 });
        this.smoke.spawn({ x: tip.x, y: tip.y, z: tip.z, vy: 0.6, life: 0.9, size: 0.3, sizeEnd: 0.9, r: 0.3, g: 0.3, b: 0.28, a: 0.35 });
      }
      return;
    }
    if (b.key === 'cannontower') {
      // a powered coil crawls: small arcs over the shard's head
      if (Math.random() < dt * 6) {
        from.set(tip.x + rand(-0.5, 0.5), tip.y + rand(-1.6, -0.2), tip.z);
        to.set(tip.x + rand(-0.5, 0.5), tip.y + rand(-0.6, 0.3), tip.z);
        this.arcs.add('crawl', from, to, rand(0.06, 0.12));
      }
      return;
    }
    t.since += dt;
    t.idle += dt;
    // charging while the sim keeps it at it: threads climb to the eye, the glow swells, then the shot resets it
    if (t.idle > GNASH.charge + 0.4) return;
    const k = Math.min(1, t.since / GNASH.charge);
    if (Math.random() < dt * (3 + 14 * k)) {
      from.set(tip.x + rand(-0.7, 0.7), tip.y - rand(1.2, 3.4), tip.z);
      this.arcs.add('charge', from, tip, rand(0.06, 0.1));
    }
    if (Math.random() < dt * 30) this.glow.spawn({ x: tip.x, y: tip.y, z: tip.z, life: 0.08, size: 0.25 + 0.7 * k, sizeEnd: 0.2, r: 1.4 + 2 * k, g: 0.7 + 1.2 * k, b: 3 + 3 * k });
  }

  /** Once a drawn frame: each Obelisk bolt newly in the air becomes a beam from its eye to where it lands. */
  view(g: Game) {
    for (const p of g.combat.flying) {
      const a = p.attacker;
      if (p.kind !== 'bolt' || a.kind !== 'building' || (a as Building).key !== 'guardtower' || a.faction !== 'horn' || this.shot.has(p)) continue;
      this.shot.add(p);
      const t = this.tower(a as Building);
      t.since = 0;
      t.idle = 0;
      if (!g.fog.isVisible(p.start.x, p.start.z) && !g.fog.isVisible(p.end.x, p.end.z)) continue;
      this.arcs.add('beam', t.tip, p.end, p.dur + 0.14);
      this.glow.spawn({ x: t.tip.x, y: t.tip.y, z: t.tip.z, life: 0.2, size: 1.2, sizeEnd: 0.3, r: 3.6, g: 2.4, b: 6 });
    }
    // forget the towers that are gone
    if (this.towers.size > 0 && Math.random() < 0.02) for (const k of this.towers.keys()) if (k.dead) this.towers.delete(k);
  }
}
