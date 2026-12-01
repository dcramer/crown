/**
 * The idle report (`/?sim=…&idle=1`, `tools/balance.mjs --idle`): how well each AI side keeps its
 * hands busy. Every second it notes which soldiers stand idle (and since when); every 10 s it samples
 * idle workers, idle soldiers, banked gold, supply against the cap and production buildings with an
 * empty queue. Read-only: it never touches the sim, so a game with the report on plays the same game.
 */
import type { Game } from './core/Game';
import { isSeat } from './core/defs';
import type { Unit } from './entities/Unit';

export interface IdleReport {
  /** Mean idle workers per sample. */
  workers: number;
  /** Mean idle soldiers per sample (not in a deliberate hold). */
  soldiers: number;
  /** Share of soldier-samples that had stood idle more than 20 s. */
  idleLong: number;
  /** Mean banked gold after minute 8. */
  goldLate: number;
  /** Share of samples spent at the supply cap (below the 200 ceiling). */
  capped: number;
  /** Minutes to the first soldier (null if none). */
  firstSoldier: number | null;
  /** Mean production buildings standing with an empty queue. */
  producers: number;
  /** Soldiers standing at minutes 6, 12, 18 and 24. */
  army: number[];
  /** Workers at minutes 6, 12, 18 and 24. */
  crew: number[];
}

/** Units that aren't soldiers for this report: workers, wagons, critters, Drawers, summons. */
const NOT_SOLDIER = new Set(['wagon', 'critter', 'drawer', 'treant', 'borrowed', 'hand', 'scout']);
export const soldier = (u: Unit) => !u.dead && !u.isWorker && !NOT_SOLDIER.has(u.key) && u.domain !== 'sea';

export class IdleSampler {
  private idleSince = new Map<Unit, number>();
  private n: number[];
  private sum: ReturnType<IdleSampler['acc']>[];
  private first: (number | null)[];
  private nextSec = 1;
  private nextSample = 10;
  private army: number[][];
  private crew: number[][];

  constructor(private game: Game) {
    const sides = game.players.map(() => 0);
    this.n = sides.map(() => 0);
    this.sum = sides.map(() => this.acc());
    this.first = sides.map(() => null);
    this.army = sides.map(() => []);
    this.crew = sides.map(() => []);
  }

  private acc() {
    return { workers: 0, soldiers: 0, soldierN: 0, idleLong: 0, gold: 0, goldN: 0, capped: 0, producers: 0 };
  }

  /** Call after every step. */
  tick() {
    const g = this.game;
    if (g.time < this.nextSec) return;
    this.nextSec += 1;
    for (const p of g.players)
      for (const u of p.units) {
        if (!soldier(u)) continue;
        if (u.order.type === 'idle' && !u.hidden && !this.held(u)) {
          if (!this.idleSince.has(u)) this.idleSince.set(u, g.time);
        } else this.idleSince.delete(u);
        if (this.first[p.team] === null) this.first[p.team] = g.time / 60;
      }
    for (const u of this.idleSince.keys()) if (u.dead) this.idleSince.delete(u);
    if (g.time < this.nextSample) return;
    this.nextSample += 10;
    const minute = Math.round(g.time / 60);
    for (const p of g.players) {
      const s = this.sum[p.team];
      this.n[p.team]++;
      let soldiers = 0;
      for (const u of p.units) {
        if (u.dead) continue;
        if (u.isWorker) {
          if (!u.hidden && u.order.type === 'idle') s.workers++;
          continue;
        }
        if (!soldier(u)) continue;
        soldiers++;
        const since = this.idleSince.get(u);
        if (since !== undefined) {
          s.soldiers++;
          if (g.time - since > 20) s.idleLong++;
        }
      }
      s.soldierN += soldiers;
      if (g.time >= 8 * 60) {
        s.gold += p.gold;
        s.goldN++;
      }
      if (p.foodCap < 200 && p.foodUsed >= p.foodCap) s.capped++;
      for (const b of p.buildings) if (!b.dead && b.built && !isSeat(b.key) && b.def.trains?.length && b.queue.length === 0) s.producers++;
      if (g.time % 360 < 10 && minute > 0 && minute <= 24) {
        this.army[p.team].push(soldiers);
        this.crew[p.team].push(p.units.filter((u) => !u.dead && u.isWorker).length);
      }
    }
  }

  private held(u: Unit) {
    return this.game.ais.some((a) => a.player.team === u.team && a.holds(u));
  }

  report(team: number): IdleReport {
    const s = this.sum[team],
      n = Math.max(1, this.n[team]);
    const r2 = (x: number) => Math.round(x * 100) / 100;
    return {
      workers: r2(s.workers / n),
      soldiers: r2(s.soldiers / n),
      idleLong: r2(s.idleLong / Math.max(1, s.soldierN)),
      goldLate: Math.round(s.gold / Math.max(1, s.goldN)),
      capped: r2(s.capped / n),
      firstSoldier: this.first[team] === null ? null : r2(this.first[team]!),
      producers: r2(s.producers / n),
      army: this.army[team],
      crew: this.crew[team],
    };
  }
}
