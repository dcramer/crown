/**
 * Staged situations for the AI gate's targeted scenarios (src/scenarios.ts): a game set up so that something a long
 * game seldom reaches happens early, and the counter that measures the AI's answer is judged there. Only the
 * situation is staged: what the AI does about it is its own. Tool code, never run in a real match.
 */
import type { Game } from './core/Game';
import { isSeat, type BuildingKey, type Cost, type Team } from './core/defs';
import type { Building } from './entities/Building';

const seatOf = (g: Game, seat: number) => g.players[seat].buildings.find((b) => !b.dead && b.built && isSeat(b.key));

/** The seat raised through its tiers at once, as if the side had paid for them. */
function tierUp(seat: Building, to: BuildingKey) {
  const order: BuildingKey[] = ['hall', 'keep', 'castle'];
  // (a tier already on the way would land after and step it back down)
  seat.queue = seat.queue.filter((q) => q.kind !== 'upgrade');
  while (seat.key !== to && order.indexOf(seat.key) < order.indexOf(to)) {
    const next = order[order.indexOf(seat.key) + 1];
    seat.finishOrder({ kind: 'upgrade', key: next, progress: 1, time: 1, cost: ZERO, started: true });
  }
}
const ZERO: Cost = { gold: 0, oil: 0 };

export const STAGES = {
  /**
   * A late start: the seat at its top tier and a purse for the buildings that come with it, so a people's last tier
   * (the Rimeswarm's Hivemaw, Defrosters and the Hand) is in reach within a short game.
   */
  late(g: Game, seat: number) {
    const hall = seatOf(g, seat);
    if (!hall) return;
    tierUp(hall, 'castle');
    const p = g.players[seat];
    p.gold += 6000;
    p.oil += 1500;
  },
  /** The Council's Commander falls with the Wellhouse Mark III standing: will the AI wake her again when it can? */
  ashlarFalls(g: Game, seat: number) {
    const p = g.players[seat];
    const hall = seatOf(g, seat);
    const ashlar = p.units.find((u) => !u.dead && u.key === 'councillor');
    if (!hall || !ashlar || p.faction !== 'well') return;
    tierUp(hall, 'castle');
    ashlar.damage(ashlar.hp + ashlar.maxHp, null);
  },
} satisfies Record<string, (g: Game, seat: number) => void>;

export type StageKey = keyof typeof STAGES;

/** Stage `key` for these seats (team = seat in a sim game). */
export function stage(g: Game, key: StageKey, seats: number[]) {
  for (const s of seats) if (g.players[s as Team]) STAGES[key](g, s);
}
