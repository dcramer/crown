/**
 * The match over time, for the end screen's graphs: every side's army, income, workers, kills and
 * tech, sampled every ten seconds of game time. It only reads the sim (no random draws, nothing the
 * sim reads back), and between samples a tick costs one comparison.
 */
import type { Game } from './Game';

export const SERIES = ['army', 'income', 'workers', 'kills', 'tech'] as const;
export type Series = (typeof SERIES)[number];

const EVERY = 10;

export class Timeline {
  /** Sample times, in game seconds. */
  readonly t: number[] = [];
  /** By series, then side: one value per sample. */
  readonly v: Record<Series, number[][]>;
  private next = 0;

  constructor(private game: Game) {
    this.v = { army: [], income: [], workers: [], kills: [], tech: [] };
  }

  tick() {
    if (this.game.time >= this.next) this.sample();
  }

  /** Close the record at the end of the match, so the lines reach the final moment. */
  finish() {
    if (this.t.at(-1) !== this.game.time) this.sample();
  }

  private sample() {
    const g = this.game;
    this.next = Math.floor(g.time / EVERY) * EVERY + EVERY;
    this.t.push(g.time);
    for (const p of g.players) {
      let army = 0,
        workers = 0;
      for (const u of p.units) {
        if (u.dead || u.removed) continue;
        if (u.isWorker) workers++;
        else army += u.def.cost.gold + u.def.cost.oil;
      }
      let tier = 0;
      for (const b of p.buildings) if (!b.dead && b.built && (b.def.tier ?? 0) > tier) tier = b.def.tier ?? 0;
      const row = (s: Series) => (this.v[s][p.team] ??= []);
      row('army').push(army);
      row('income').push(Math.round((p.income.gold + p.income.oil) * 60));
      row('workers').push(workers);
      row('kills').push(p.stats.kills);
      row('tech').push(p.researched.size + Math.max(0, tier - 1));
    }
  }
}
