/**
 * The Hearthmouth's Spill (docs/MAPS.md): the pit at the map's heart is a pool of the Deep Hearth's heat that nobody
 * draws off, so it sours, and at every nightfall it overflows. Its brood goes for whoever stands weakest (the least
 * supply in use), as a pack culls the herd: the free-for-all's vultures, played by the map, so eight-way matches end.
 *
 * Each night's brood is a little bigger than the last, up to a cap on how many may be abroad at once. The pit is
 * `map.spill` (hearthmouth.ts); a map without one never builds this. It reads only the clock and each side's own
 * supply, so every machine spills on the same step at the same side.
 */
import * as THREE from 'three';
import type { Game } from './Game';
import type { Unit } from '../entities/Unit';
import { FACTIONS, NEUTRAL, isSeat } from './defs';
import { TILE } from '../world/GameMap';
import { phaseAt } from './Weather';
import { datan2, dcos, dsin } from './dmath';
import { srand } from './rng';

/** At most this many of the brood abroad at once. */
const CAP = 30;
const EMBER: [number, number, number] = [5, 1.6, 0.4];

export class Spill {
  private night = false;
  private nights = 0;
  private brood: Unit[] = [];
  private at: { x: number; z: number; r: number };

  constructor(private g: Game) {
    const s = g.map.spill!;
    this.at = { x: s.x * TILE, z: s.z * TILE, r: s.r * TILE };
  }

  /** Once a second (Sites.tick). */
  tick() {
    const dark = phaseAt(this.g.time) === 'night';
    if (dark && !this.night) this.spill();
    this.night = dark;
  }

  private spill() {
    const g = this.g;
    this.nights++;
    // the weakest standing side: least supply in use, a tie settled by lot (never by seat order)
    const standing = g.players.filter((p) => !p.defeated);
    if (!standing.length) return;
    const least = Math.min(...standing.map((p) => p.foodUsed));
    const weakest = standing.filter((p) => p.foodUsed === least);
    const target = weakest[Math.floor(srand() * weakest.length)].team;
    const p = g.players[target];
    const seat = p.buildings.find((b) => !b.dead && isSeat(b.key)) ?? p.buildings.find((b) => !b.dead);
    if (!seat) return;
    this.brood = this.brood.filter((u) => !u.dead);
    // a bigger brood each night, so a free-for-all of eight keeps losing its stragglers
    const trolls = Math.min(6, this.nights),
      wargs = Math.min(10, 1 + 2 * this.nights);
    const keys = [...Array<'troll'>(trolls).fill('troll'), ...Array<'warg'>(wargs).fill('warg')].slice(0, Math.max(0, CAP - this.brood.length));
    // they climb out on the shore facing their mark
    const side = Math.round((datan2(seat.cz - this.at.z, seat.cx - this.at.x) / (Math.PI * 2)) * 16) / 16;
    const cx = this.at.x + dcos(side * Math.PI * 2) * (this.at.r + 3 * TILE),
      cz = this.at.z + dsin(side * Math.PI * 2) * (this.at.r + 3 * TILE);
    keys.forEach((k, i) => {
      const u = g.spawnUnit(k, NEUTRAL, 'horn', cx + ((i % 3) - 1) * 1.6, cz + (Math.floor(i / 3) - 1) * 1.6);
      u.command({ type: 'attackMove', x: seat.cx, z: seat.cz });
      this.brood.push(u);
    });
    if (!keys.length) return;
    g.fx.magicBurst(new THREE.Vector3(cx, 0.6, cz), EMBER, 24);
    g.alerts.push({ x: cx, z: cz, t: g.time });
    for (const t of g.teams())
      g.notify(t, t === target ? 'The Hearthmouth spills, and its brood is coming for you' : `The Hearthmouth spills: its brood goes for the ${FACTIONS[p.faction].name}`, t === target ? 'bad' : 'warn');
  }
}
