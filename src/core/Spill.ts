/**
 * The Hearthmouth's Spill (docs/MAPS.md): the pit at the map's heart is a pool of the Deep Hearth's heat that nobody
 * draws off, so it sours and overflows. Two moods, by the clock:
 *
 * - Until the pool is old (`TURN`), it spills at each nightfall on whoever stands strongest (the most supply in use):
 *   nobody runs away with an eight-way war.
 * - After that it spills at dusk, nightfall and dawn, a bigger brood each time, on whoever stands weakest: a
 *   pack culling the herd, so the war ends.
 *
 * A brood on the weakest hunts its mark until that side falls, then the next weakest; a raid on the strongest
 * strikes once and goes home.
 *
 * A tie is settled by lot, never by seat order. At most `CAP` of the brood are abroad at once. The pit is `map.spill`
 * (hearthmouth.ts); a map without one never builds this. It reads only the clock and each side's own supply, so
 * every machine spills on the same step at the same side.
 */
import * as THREE from 'three';
import type { Game } from './Game';
import type { Unit } from '../entities/Unit';
import { FACTIONS, NEUTRAL, isSeat } from './defs';
import { TILE } from '../world/GameMap';
import { phaseAt } from './Weather';
import { datan2, dcos, dhypot, dsin } from './dmath';
import { srand } from './rng';

/** At most this many of the brood abroad at once; when it turns on the weakest (s). */
const CAP = 40;
export const TURN = 40 * 60;
const EMBER: [number, number, number] = [5, 1.6, 0.4];

export class Spill {
  private phase = '';
  private spills = 0;
  /** The brood abroad, each with the side it hunts (-1: a raid on the strongest, which goes home when done). */
  private brood: { u: Unit; mark: number }[] = [];
  private at: { x: number; z: number; r: number };

  constructor(private g: Game) {
    const s = g.map.spill!;
    this.at = { x: s.x * TILE, z: s.z * TILE, r: s.r * TILE };
  }

  /** Once a second (Sites.tick). */
  tick() {
    const phase = phaseAt(this.g.time);
    if (phase !== this.phase && (phase === 'night' || (phase !== 'day' && this.g.time >= TURN))) this.spill(this.g.time >= TURN);
    this.phase = phase;
    if (Math.floor(this.g.time) % 5 === 0) this.hunt();
  }

  /** The brood keeps after its mark until that side falls: an idle beast goes on to the mark's nearest building. */
  private hunt() {
    const g = this.g;
    this.brood = this.brood.filter((b) => !b.u.dead);
    for (const b of this.brood) {
      if (b.mark < 0 || b.u.order.type !== 'idle') continue;
      if (g.players[b.mark].defeated) b.mark = this.pick(true);
      if (b.mark < 0) continue;
      let best = null,
        bd = Infinity;
      for (const e of g.players[b.mark].buildings) {
        if (e.dead) continue;
        const d = dhypot(e.cx - b.u.pos.x, e.cz - b.u.pos.z);
        if (d < bd) [bd, best] = [d, e];
      }
      if (best) b.u.command({ type: 'attackMove', x: best.cx, z: best.cz });
    }
  }

  /** The strongest standing side (or, once it turns, the weakest); a tie settled by lot. -1 if none stands. */
  private pick(cull: boolean): number {
    const standing = this.g.players.filter((p) => !p.defeated);
    if (!standing.length) return -1;
    const used = standing.map((p) => p.foodUsed);
    const mark = cull ? Math.min(...used) : Math.max(...used);
    const tied = standing.filter((p) => p.foodUsed === mark);
    return tied[Math.floor(srand() * tied.length)].team;
  }

  private spill(cull: boolean) {
    const g = this.g;
    this.spills++;
    const target = this.pick(cull);
    if (target < 0) return;
    const p = g.players[target];
    const seat = p.buildings.find((b) => !b.dead && isSeat(b.key)) ?? p.buildings.find((b) => !b.dead);
    if (!seat) return;
    this.brood = this.brood.filter((b) => !b.u.dead);
    // a bigger brood each time: a check on the leader at first, then enough to finish a straggler
    const trolls = Math.min(8, this.spills + (cull ? 2 : 0)),
      wargs = Math.min(12, 1 + 2 * this.spills);
    const keys = [...Array<'troll'>(trolls).fill('troll'), ...Array<'warg'>(wargs).fill('warg')].slice(0, Math.max(0, CAP - this.brood.length));
    // they climb out on the shore facing their mark
    const side = Math.round((datan2(seat.cz - this.at.z, seat.cx - this.at.x) / (Math.PI * 2)) * 16) / 16;
    const cx = this.at.x + dcos(side * Math.PI * 2) * (this.at.r + 3 * TILE),
      cz = this.at.z + dsin(side * Math.PI * 2) * (this.at.r + 3 * TILE);
    keys.forEach((k, i) => {
      const u = g.spawnUnit(k, NEUTRAL, 'horn', cx + ((i % 3) - 1) * 1.6, cz + (Math.floor(i / 3) - 1) * 1.6);
      u.command({ type: 'attackMove', x: seat.cx, z: seat.cz });
      this.brood.push({ u, mark: cull ? target : -1 });
    });
    if (!keys.length) return;
    g.fx.magicBurst(new THREE.Vector3(cx, 0.6, cz), EMBER, 24);
    g.alerts.push({ x: cx, z: cz, t: g.time });
    for (const t of g.teams())
      g.notify(t, t === target ? 'The Hearthmouth spills, and its brood is coming for you' : `The Hearthmouth spills: its brood goes for the ${cull ? 'weakest' : 'strongest'}, the ${FACTIONS[p.faction].name}`, t === target ? 'bad' : 'warn');
  }
}
