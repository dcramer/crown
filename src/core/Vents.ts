/**
 * The Cinderwaste's vents (docs/MAPS.md): cracks where the Sundering's heat still reaches the surface. Every minute
 * or so a mirrored pair of them smokes for a few seconds, then bursts, scorching everyone standing near either.
 * Both of a pair go together, so no seat is unluckier than the other; which pair, and when, is the sim's own draw.
 *
 * The vents are `map.vents` (duel.ts), each pair's two tiles side by side in the list.
 */
import * as THREE from 'three';
import type { Game } from './Game';
import { Building } from '../entities/Building';
import { NEUTRAL } from './defs';
import { tc } from '../world/GameMap';
import { srand } from './rng';
import { dhypot } from './dmath';

export const VENT = {
  /** Seconds between bursts: at least `every`, up to `every + spread`. */
  every: 55,
  spread: 35,
  /** The smoke before a burst. */
  warn: 6,
  /** Tiles from a vent's centre that a burst reaches, and the share of full health it takes. */
  r: 3.5,
  harm: 0.4,
  /** Damage a burst does to a building in reach. */
  struct: 120,
};

const at = new THREE.Vector3();

/** Where the eruption's flames stand round a vent, as fractions of its reach. */
const FLAMES: [number, number][] = [[0.8, 0], [-0.8, 0], [0, 0.7], [0, -0.7], [0.55, 0.5], [-0.55, -0.5]];
const at2 = new THREE.Vector3();

export class Vents {
  private next = 0;
  /** The pair smoking now (-1: none), and when it bursts. */
  private pair = -1;
  private burst = 0;

  constructor(private g: Game) {
    this.next = g.time + VENT.every + srand() * VENT.spread;
    // (no square of ash round each vent: its cinder cone, PixelTerrain decor, shows where it is)
  }

  /** Once a second (Sites.tick). */
  tick() {
    const g = this.g;
    const vents = g.map.vents;
    if (vents.length < 2) return;
    // a thread of smoke over every vent now and then, so the ground says where they are
    if (Math.floor(g.time) % 4 === 0) for (const v of vents) g.fx.steam(at.set(tc(v.tx), 0.3, tc(v.tz)));
    // a low fire in every vent's throat, so the cone reads as live (presentation only: a no-op headless)
    for (const v of vents) g.fx.flame(at.set(tc(v.tx), 0.9, tc(v.tz)), 0.22);
    if (this.pair < 0) {
      if (g.time < this.next) return;
      this.pair = Math.floor(srand() * (vents.length / 2));
      this.burst = g.time + VENT.warn;
      for (const t of g.teams()) g.notify(t, `A vent smokes: it bursts in ${VENT.warn} seconds`, 'warn');
      for (const v of this.pairOf()) g.alerts.push({ x: tc(v.tx), z: tc(v.tz), t: g.time });
    }
    for (const v of this.pairOf()) g.fx.chimney(at.set(tc(v.tx), 0.4, tc(v.tz)));
    if (g.time < this.burst) return;
    for (const v of this.pairOf()) this.erupt(tc(v.tx), tc(v.tz));
    this.pair = -1;
    this.next = g.time + VENT.every + srand() * VENT.spread;
  }

  private pairOf() {
    const v = this.g.map.vents;
    return this.pair < 0 ? [] : [v[this.pair * 2], v[this.pair * 2 + 1]];
  }

  private erupt(x: number, z: number) {
    const g = this.g;
    const reach = VENT.r * 2;
    at.set(x, 0.2, z);
    g.fx.explosion(at, 1.4);
    g.fx.scorch(at, reach * 0.8);
    // the eruption: a ring of fire round the cone and a burst of embers (presentation only)
    for (const [dx, dz] of FLAMES) g.fx.flame(at2.set(x + dx * reach * 0.5, 0.4, z + dz * reach * 0.5), 0.6);
    g.fx.flame(at2.set(x, 1, z), 1.2);
    g.sound.play('crash', at);
    for (const e of g.spatial.query(x, z, reach + 2)) {
      if (e.dead || dhypot(e.pos.x - x, e.pos.z - z) > reach) continue;
      if (e instanceof Building) {
        if (e.team !== NEUTRAL) e.damage(VENT.struct, null);
      } else e.damage(e.maxHp * VENT.harm, null);
    }
  }
}
