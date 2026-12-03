/**
 * The Supreme Council spend as they earn (docs/factions/wellwrought.md): a building or a soldier doesn't pay up
 * front. Each step of its progress pays its share of the cost, Mass (gold) and Energy (aether) together, while
 * it rises or trains. When the store can't cover everything rising at once, every one of them slows by the same
 * ratio (stalling) rather than the first in line taking it all.
 *
 * The ratio a side may spend at this tick comes from what it asked for last tick against what it holds now, so it
 * needs no second pass over the buildings and stays a pure function of the sim.
 */
import type { Game } from './Game';
import { NEUTRAL, type Cost, type Faction, type Side, type Team } from './defs';
import { count, defineUsage } from './usage';

/** Seconds a Council side spent short (asking for more than it held): spending as fast as it earns. */
const STALLED = defineUsage({ id: 'flow.stalled', about: 'seconds the Council asked for more than its store held', people: 'well', min: 5, after: 20 });

/** Does this side spend as it earns? */
export const flows = (f: Faction, team: Side) => f === 'well' && team !== NEUTRAL;

export class Flow {
  /** Each side's asks this tick and last tick (gold, aether), and the share of an ask it may pay now. */
  private asked: { g: number; o: number }[];
  private last: { g: number; o: number }[];
  readonly ratio: number[];
  /** What each side's rising work drew over the last second, for the top bar. */
  readonly drain: { gold: number; oil: number }[];
  private acc: { g: number; o: number }[];
  private t = 0;
  readonly active: boolean;

  constructor(private game: Game) {
    const n = game.players.length;
    this.active = game.players.some((p) => p.faction === 'well');
    this.asked = Array.from({ length: n }, () => ({ g: 0, o: 0 }));
    this.last = Array.from({ length: n }, () => ({ g: 0, o: 0 }));
    this.acc = Array.from({ length: n }, () => ({ g: 0, o: 0 }));
    this.ratio = game.players.map(() => 1);
    this.drain = game.players.map(() => ({ gold: 0, oil: 0 }));
  }

  /**
   * Pay for `frac` of something costing `cost` (frac = this step's share of its whole time). Returns the share of
   * that step the side could pay for, 0–1: the caller advances its progress by that much.
   */
  pay(team: Team, cost: Cost, frac: number) {
    const p = this.game.players[team];
    const g = cost.gold * frac,
      o = cost.oil * frac;
    const a = this.asked[team];
    a.g += g;
    a.o += o;
    const k = this.ratio[team];
    p.gold = Math.max(0, p.gold - g * k);
    p.oil = Math.max(0, p.oil - o * k);
    const c = this.acc[team];
    c.g += g * k;
    c.o += o * k;
    return k;
  }

  /** What a cancelled build or order gives back: what it had paid, at `frac` of its worth. */
  refund(team: Team, cost: Cost, progress: number, frac = 1) {
    this.game.players[team].refund({ gold: cost.gold * progress, oil: cost.oil * progress }, frac);
  }

  /** Before the step's work: each side's share is what it holds against what it asked for last tick. */
  tick(dt: number) {
    if (!this.active) return;
    this.t += dt;
    const second = this.t >= 1;
    if (second) this.t = 0;
    this.game.players.forEach((p, i) => {
      const a = this.asked[i];
      this.last[i].g = a.g;
      this.last[i].o = a.o;
      a.g = a.o = 0;
      const want = this.last[i];
      this.ratio[i] = Math.min(1, want.g > 0 ? p.gold / want.g : 1, want.o > 0 ? p.oil / want.o : 1);
      if (this.ratio[i] < 1) count(this.game, i, STALLED, dt);
      if (second) {
        this.drain[i].gold = this.acc[i].g;
        this.drain[i].oil = this.acc[i].o;
        this.acc[i].g = this.acc[i].o = 0;
      }
    });
  }

  hash() {
    let h = 0;
    for (const r of this.ratio) h = Math.imul(h ^ Math.round(r * 1e6), 0x01000193);
    return h;
  }
}
