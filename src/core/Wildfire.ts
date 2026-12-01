/**
 * The Moot's dry woods (docs/MAPS.md): every couple of minutes lightning sets a wood alight, a tree and its mirror
 * at once so neither side's woods are likelier to go. Fire creeps from tree to burning tree's neighbour until each
 * blaze has burnt its share, and what burns is gone: the map opens up as the match goes on. Anyone standing in a
 * burning wood is singed (the Thornwild most of all, who live there).
 *
 * A map opts in with `map.wildfire` (duel.ts); the draws come from the sim stream only on such a map.
 */
import * as THREE from 'three';
import type { Game } from './Game';
import { N, tc, toTile } from '../world/GameMap';
import { srand } from './rng';

export const FIRE = {
  /** The first strike (game time), then the wait between strikes: at least `every`, up to `every + spread`. */
  first: 150,
  every: 100,
  spread: 60,
  /** Seconds a tree burns before it falls, and the chance each second it lights each wooded neighbour. */
  burn: 3,
  catch: 0.3,
  /** Trees a single blaze burns at most. */
  size: 60,
  /** Damage a second to anyone standing on a burning tile. */
  singe: 8,
};

const at = new THREE.Vector3();

export class Wildfire {
  private next: number;
  /** Burning tiles: when each falls, and the blaze it belongs to. */
  private burning = new Map<number, { falls: number; blaze: number }>();
  /** Trees each blaze may still burn. */
  private left: number[] = [];

  constructor(private g: Game) {
    this.next = Math.max(g.time, FIRE.first) + srand() * FIRE.spread;
  }

  /** Once a second (Sites.tick). */
  tick() {
    const g = this.g;
    const m = g.map;
    if (g.time >= this.next) {
      this.next = g.time + FIRE.every + srand() * FIRE.spread;
      this.strike();
    }
    if (!this.burning.size) return;
    // tiles in key order (the order they caught), so every machine spreads the fire alike
    const now = [...this.burning];
    const fallen: number[] = [];
    for (const [i, f] of now) {
      if (g.time >= f.falls) {
        this.burning.delete(i);
        if (m.trees[i]) {
          m.trees[i] = 0;
          fallen.push(i);
        }
        continue;
      }
      const x = i % N,
        z = (i / N) | 0;
      for (const j of [i - 1, i + 1, i - N, i + N]) {
        if (this.left[f.blaze] <= 0) break;
        const jx = j % N,
          jz = (j / N) | 0;
        if (j < 0 || j >= N * N || Math.abs(jx - x) + Math.abs(jz - z) !== 1 || !m.trees[j] || this.burning.has(j)) continue;
        if (srand() < FIRE.catch) this.light(j, f.blaze);
      }
      g.fx.burn(at.set(tc(x), 0.4, tc(z)), 1);
    }
    if (fallen.length) {
      m.version++;
      g.forest.fellMany(fallen);
    }
    // the singed: anyone on a burning tile
    for (const p of g.players)
      for (const u of p.units) {
        if (u.dead || u.hidden || u.domain !== 'land') continue;
        if (this.burning.has(toTile(u.pos.z) * N + toTile(u.pos.x))) u.damage(FIRE.singe, null);
      }
  }

  /** Set a blaze going at a wooded tile (lightning; the determinism check's staged fire). */
  ignite(tile: number) {
    if (!this.g.map.trees[tile] || this.burning.has(tile)) return;
    this.left.push(FIRE.size);
    this.light(tile, this.left.length - 1);
  }

  private light(i: number, blaze: number) {
    this.burning.set(i, { falls: this.g.time + FIRE.burn, blaze });
    this.left[blaze]--;
  }

  /** Lightning: a wooded tile on the south-west half, found from the sim stream, and its mirror. */
  private strike() {
    const m = this.g.map;
    for (let k = 0; k < 40; k++) {
      const x = 4 + Math.floor(srand() * (N - 8)),
        z = 4 + Math.floor(srand() * (N - 8));
      if (z <= x || !m.trees[z * N + x]) continue;
      for (const i of [z * N + x, (N - 1 - z) * N + (N - 1 - x)]) this.ignite(i);
      for (const t of this.g.teams()) this.g.notify(t, 'Lightning: the woods are burning', 'warn');
      this.g.alerts.push({ x: tc(x), z: tc(z), t: this.g.time }, { x: tc(N - 1 - x), z: tc(N - 1 - z), t: this.g.time });
      return;
    }
  }
}
