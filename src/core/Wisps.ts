/**
 * The Mirefields' bog lights (docs/MAPS.md): pale lights drift over the marsh, in mirrored pairs so neither side's
 * fen is likelier to hold one. A soldier who walks into one stands lost for a few seconds, and so does everyone
 * beside him; the light goes out, and kindles again somewhere else in the marsh a while later.
 *
 * A map opts in with `map.wisps`, the number of pairs (duel.ts); the draws come from the sim stream only on such a map.
 */
import * as THREE from 'three';
import type { Game } from './Game';
import { NEUTRAL, type Team } from './defs';
import { Unit } from '../entities/Unit';
import { Ground, N, TILE, tc, toTile } from '../world/GameMap';
import { srand } from './rng';
import { count, defineUsage } from './usage';
import { dhypot } from './dmath';

export const WISP = {
  /** Tiles a light drifts a second, and how close a soldier must come to be lured. */
  drift: 0.7,
  reach: 1.6,
  /** Seconds the lured stand lost, and seconds before a light that lured someone kindles again. */
  lost: 5,
  back: 45,
};

interface Light {
  x: number;
  z: number;
  /** Where it drifts to (tile centre, world units), and when it shines again (0: it shines). */
  tx: number;
  tz: number;
  out: number;
}

const at = new THREE.Vector3();
const GLOW: [number, number, number] = [0.7, 1, 0.55];

/** Soldiers a side lost to a bog light: the hazard the AI walks into (or learns to skirt). */
const LURED = defineUsage({ id: 'wisps.lured', about: 'soldiers a bog light left standing lost', maps: ['mire'], feature: 'wisps', after: 20, min: 2 });

export class Wisps {
  /** The lights, each pair side by side (the determinism check stages a band at a pair). */
  readonly lights: Light[] = [];
  /** The marsh, south-west half: tiles a light may kindle on or drift to. */
  private marsh: number[] = [];

  constructor(private g: Game) {
    const m = g.map;
    for (let i = 0; i < N * N; i++) if (m.ground[i] === Ground.Marsh && ((i / N) | 0) > i % N) this.marsh.push(i);
    if (!this.marsh.length) return;
    for (let k = 0; k < m.wisps; k++) {
      const [x, z] = this.spot();
      const [tx, tz] = this.spot();
      this.lights.push({ x, z, tx, tz, out: 0 }, { x: mirror(x), z: mirror(z), tx: mirror(tx), tz: mirror(tz), out: 0 });
    }
  }

  /** A marsh tile's centre on the south-west half, from the sim stream (world units). */
  private spot(): [number, number] {
    const i = this.marsh[Math.floor(srand() * this.marsh.length)];
    return [tc(i % N), tc((i / N) | 0)];
  }

  /** Once a second (Sites.tick). */
  tick() {
    const g = this.g;
    // pairs move together: the south-west light picks, its mirror follows
    for (let k = 0; k < this.lights.length; k += 2) {
      const a = this.lights[k],
        b = this.lights[k + 1];
      if (dhypot(a.tx - a.x, a.tz - a.z) < TILE) {
        [a.tx, a.tz] = this.spot();
        b.tx = mirror(a.tx);
        b.tz = mirror(a.tz);
      }
      for (const l of [a, b]) {
        const d = dhypot(l.tx - l.x, l.tz - l.z) || 1;
        const step = Math.min(d, WISP.drift * TILE);
        l.x += ((l.tx - l.x) / d) * step;
        l.z += ((l.tz - l.z) / d) * step;
      }
    }
    for (const l of this.lights) {
      if (l.out) {
        if (g.time < l.out) continue;
        l.out = 0;
      }
      // (eight motes, not three: a light was a fleck you could miss)
      g.fx.magicBurst(at.set(l.x, 0.8, l.z), GLOW, 8);
      // (sides only: monsters and sheep pay the lights no mind)
      const lured = g.spatial.query(l.x, l.z, WISP.reach * TILE + 2).filter((e): e is Unit => e instanceof Unit && !e.dead && !e.hidden && e.domain === 'land' && e.team !== NEUTRAL && dhypot(e.pos.x - l.x, e.pos.z - l.z) < WISP.reach * TILE);
      if (!lured.length) continue;
      const teams = new Set<Team>();
      for (const u of lured) {
        u.stun(WISP.lost);
        teams.add(u.team as Team);
        count(g, u.team, LURED);
      }
      for (const t of teams) g.notify(t, `A bog light: ${lured.filter((u) => u.team === t).length} of ours stand lost in the marsh`, 'warn');
      l.out = g.time + WISP.back;
      [l.x, l.z] = this.lightSpot(l);
    }
  }

  /** Somewhere else on its own half of the marsh, for a light that has gone out. */
  private lightSpot(l: Light): [number, number] {
    const [x, z] = this.spot();
    // the north-east half's light kindles on its own half
    return toTile(l.z) > toTile(l.x) ? [x, z] : [mirror(x), mirror(z)];
  }
}

/** The 180° mirror of a world coordinate. */
const mirror = (v: number) => N * TILE - v;
