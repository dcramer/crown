/**
 * The Moot's dry woods (docs/MAPS.md): every couple of minutes lightning sets a wood alight, a tree and its mirror
 * at once so neither side's woods are likelier to go. Fire creeps from tree to burning tree's neighbour until each
 * blaze has burnt its share, and what burns is gone: the field opens up as the match goes on. Lightning keeps off
 * the woods round the halls, and a fire hurts nobody: it was singeing only the Thornwild (the one people who stand in
 * woods) and burning their home woods, and teams with them lost 8-16 and 4-20.
 *
 * A map opts in with `map.wildfire` (duel.ts); the draws come from the sim stream only on such a map.
 */
import * as THREE from 'three';
import type { Game } from './Game';
import { dhypot } from './dmath';
import { srand } from './rng';
import { count, defineUsage } from './usage';
import { N, tc, toTile } from '../world/GameMap';

export const FIRE = {
  /** The first strike (game time), then the wait between strikes: at least `every`, up to `every + spread`. */
  first: 150,
  every: 100,
  spread: 60,
  /** Seconds a tree burns before it falls, and the chance each second it lights each wooded neighbour. */
  burn: 3,
  catch: 0.3,
  /** Trees a single blaze burns at most. */
  size: 40,
  /** Lightning strikes no closer to a hall than this (tiles). */
  clear: 32,
};

const at = new THREE.Vector3();

/** Unit-seconds a side's soldiers stand where a wood has burnt away: the AI uses the ground the fire opens. */
const THROUGH = defineUsage({ id: 'fire.through', about: "unit-seconds a side's soldiers stand where woods burnt away", maps: ['moot'], feature: 'fire', after: 20, min: 20 });

export class Wildfire {
  private next: number;
  /** Burning tiles: when each falls, and the blaze it belongs to. */
  private burning = new Map<number, { falls: number; blaze: number }>();
  /** Tiles whose wood has burnt away (for the usage counter), and whether any has yet. */
  private burnt = new Uint8Array(N * N);
  private anyBurnt = false;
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
    if (this.anyBurnt)
      for (const p of g.players)
        for (const u of p.units) if (!u.dead && !u.hidden && !u.isWorker && u.domain === 'land' && this.burnt[toTile(u.pos.z) * N + toTile(u.pos.x)]) count(g, p.team, THROUGH);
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
          this.burnt[i] = 1;
          this.anyBurnt = true;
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
      if (z <= x || !m.trees[z * N + x] || m.starts.some((s) => dhypot(s.tx + 2 - x, s.tz + 2 - z) < FIRE.clear)) continue;
      for (const i of [z * N + x, (N - 1 - z) * N + (N - 1 - x)]) this.ignite(i);
      for (const t of this.g.teams()) this.g.notify(t, 'Lightning: the woods are burning', 'warn');
      this.g.alerts.push({ x: tc(x), z: tc(z), t: this.g.time }, { x: tc(N - 1 - x), z: tc(N - 1 - z), t: this.g.time });
      return;
    }
  }
}
