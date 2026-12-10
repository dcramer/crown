/**
 * The match's turning points as the rules see them, for the end screen's key moments: first blood, a village
 * sworn, a seat raised, grown or razed, a side beaten. Plain data the sim writes and never reads back, so it
 * can't change a hash; the same on every machine of a lockstep match, and in a replay.
 */
import type { Game } from './Game';
import { NEUTRAL, isSeat, type BuildingKey, type Side, type Team } from './defs';
import { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { Unit } from '../entities/Unit';

export type MomentKind = 'blood' | 'village' | 'seat' | 'grown' | 'razed' | 'out';

export interface Moment {
  /** Game seconds. */
  t: number;
  k: MomentKind;
  /** Who did it (the side beaten, for `out`). */
  side: Team;
  /** Who it was done to: the first slain's side, a village's or seat's former holder. */
  from?: Team;
  /** The seat raised, grown into or razed. */
  key?: BuildingKey;
}

export class Chronicle {
  readonly moments: Moment[] = [];
  private blooded = false;
  private beaten = new Set<Team>();

  constructor(private g: Game) {}

  private add(m: Omit<Moment, 't'>) {
    this.moments.push({ t: this.g.time, ...m });
  }

  /** Something of a side's fell to a foe: first blood, or a seat razed. */
  fell(e: Entity, killer: Entity | null) {
    if (!killer || killer.team === NEUTRAL || e.team === NEUTRAL || killer.team === e.team) return;
    if (e instanceof Unit && !this.blooded && !e.def.lifetime) {
      this.blooded = true;
      this.add({ k: 'blood', side: killer.team as Team, from: e.team as Team });
    } else if (e instanceof Building && e.built && isSeat(e.key)) this.add({ k: 'razed', side: killer.team as Team, from: e.team as Team, key: e.key });
  }

  /** A seat finished after the start: a new hall raised. */
  built(b: Building) {
    if (b.team !== NEUTRAL && this.g.frameNo > 0 && isSeat(b.key)) this.add({ k: 'seat', side: b.team as Team, key: b.key });
  }

  /** A seat grown into the next (a hall into a keep). */
  grown(b: Building) {
    if (b.team !== NEUTRAL && isSeat(b.key)) this.add({ k: 'grown', side: b.team as Team, key: b.key });
  }

  /** A village swears to a side (from the wilds, or from a foe). */
  village(team: Side, was: Side) {
    if (team !== NEUTRAL) this.add({ k: 'village', side: team as Team, ...(was !== NEUTRAL ? { from: was as Team } : {}) });
  }

  /** Sides newly beaten (called as the match checks its end). */
  beatenNow() {
    for (const p of this.g.players)
      if (p.defeated && !this.beaten.has(p.team)) {
        this.beaten.add(p.team);
        this.add({ k: 'out', side: p.team });
      }
  }
}
