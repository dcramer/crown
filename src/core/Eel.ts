/**
 * The Sunder's eel: something big lives in the river. When more than `CROWD` soldiers stand in one ford
 * at once, the water ripples for `WARN` seconds, then it takes up to `TAKES` of whoever is still in it.
 * Ford in small groups, or quickly.
 */
import * as THREE from 'three';
import type { Game } from './Game';
import type { Team } from './defs';
import type { Unit } from '../entities/Unit';
import { Ground, N, TILE, tc, toTile } from '../world/GameMap';
import { srand } from './rng';
import { dhypot } from './dmath';
import { eelRipple, eelStrike } from '../pixel/eel';

const CROWD = 12;
const WARN = 5;
const TAKES = 4;
/** After it feeds (or gives up), a ford stays quiet this long. */
const REST = 40;

interface Ford {
  /** When it strikes (-1: not stirring), and when it may stir again. */
  strikeAt: number;
  restUntil: number;
  /** Its two banks (world units), a little past each end. */
  banks: { x: number; z: number }[];
}

export class Eel {
  /** Which ford each tile belongs to (index + 1, 0 for none), built on first use. */
  private fordOf: Uint8Array | null = null;
  private fords: Ford[] = [];
  /** Units in each ford this second (reused). */
  private inFord: Unit[][] = [];

  constructor(private g: Game) {}

  /** Is this ford stirring (ripples showing)? For the AI and the HUD. */
  stirring(i: number) {
    return this.fords[i]?.strikeAt > 0;
  }

  /** The nearer bank of ford `i` to a world point. */
  bank(i: number, x: number, z: number) {
    const [a, b] = this.fords[i].banks;
    return dhypot(a.x - x, a.z - z) < dhypot(b.x - x, b.z - z) ? a : b;
  }

  /** The ford a world point stands in (its index), or -1. */
  fordAt(x: number, z: number) {
    const tx = toTile(x),
      tz = toTile(z);
    if (!this.fordOf || tx < 0 || tz < 0 || tx >= N || tz >= N) return -1;
    return this.fordOf[tz * N + tx] - 1;
  }

  private build() {
    const m = this.g.map;
    this.fordOf = new Uint8Array(N * N);
    m.crossings.forEach((c) => {
      if (c.kind !== 'ford') return;
      const i = this.fords.length;
      const end = (k: number) => ({ x: (c.x + c.ux * (c.len + 2) * k) * TILE, z: (c.z + c.uz * (c.len + 2) * k) * TILE });
      this.fords.push({ strikeAt: -1, restUntil: 0, banks: [end(1), end(-1)] });
      this.inFord.push([]);
      const r = Math.ceil(c.len + c.hw + 3);
      for (let z = Math.floor(c.z) - r; z <= c.z + r; z++)
        for (let x = Math.floor(c.x) - r; x <= c.x + r; x++) if (m.inBounds(x, z) && m.ground[z * N + x] === Ground.Ford && !this.fordOf![z * N + x]) this.fordOf![z * N + x] = i + 1;
    });
  }

  /** Once a second (Sites.tick). */
  tick() {
    if (!this.fordOf) this.build();
    if (!this.fords.length) return;
    const g = this.g;
    for (const l of this.inFord) l.length = 0;
    for (const p of g.players)
      for (const u of p.units) {
        if (u.dead || u.hidden || u.domain !== 'land') continue;
        const f = this.fordAt(u.pos.x, u.pos.z);
        if (f >= 0) this.inFord[f].push(u);
      }
    this.fords.forEach((f, i) => {
      const here = this.inFord[i];
      if (f.strikeAt < 0) {
        if (here.length <= CROWD || g.time < f.restUntil) return;
        f.strikeAt = g.time + WARN;
        for (const t of teamsOf(here)) g.notify(t, 'The ford ripples: something big stirs under the army', 'warn');
      }
      if (g.time < f.strikeAt) {
        this.ripple(here);
        return;
      }
      f.strikeAt = -1;
      f.restUntil = g.time + REST;
      this.strike(here);
    });
  }

  private strike(here: Unit[]) {
    const g = this.g;
    if (!here.length) return;
    const taken: Unit[] = [];
    const pool = here.slice();
    while (taken.length < TAKES && pool.length) taken.push(pool.splice(Math.floor(srand() * pool.length), 1)[0]);
    const lost = new Map<Team, number>();
    for (const u of taken) {
      lost.set(u.team as Team, (lost.get(u.team as Team) ?? 0) + 1);
      if (!g.opts.headless) g.fx.play(eelStrike(), u.pos.x, 0.9, u.pos.z, 1.1);
      g.fx.splash(u.pos, 1.2);
      u.damage(u.hp + 999, null);
    }
    g.sound.play('growl', taken[0].pos);
    g.sound.play('crash', taken[0].pos);
    for (const [t, n] of lost) g.notify(t, `Something in the Sunder took ${n === 1 ? 'one' : n} of ours`, 'bad');
  }

  /** The warning everyone can see: dark rings and broken water among the crowd. */
  private ripple(here: Unit[]) {
    const g = this.g;
    if (g.opts.headless || !here.length) return;
    for (let k = 0; k < 4; k++) {
      // determinism: view (where the ripples show)
      const u = here[Math.floor(Math.random() * here.length)];
      const x = tc(toTile(u.pos.x)) + (Math.random() - 0.5) * TILE * 2,
        z = tc(toTile(u.pos.z)) + (Math.random() - 0.5) * TILE * 2;
      g.fx.play(eelRipple(), x, 0.05, z, 1.2);
      if (k === 0) g.fx.splash(new THREE.Vector3(x, 0, z), 0.4);
    }
  }
}

function teamsOf(us: Unit[]): Team[] {
  return [...new Set(us.map((u) => u.team as Team))];
}
