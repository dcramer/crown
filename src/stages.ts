/**
 * Staged situations for the AI gate's targeted scenarios (src/scenarios.ts): a game set up so that something a long
 * game seldom reaches happens early, and the counter that measures the AI's answer is judged there. Only the
 * situation is staged: what the AI does about it is its own. Tool code, never run in a real match.
 */
import type { Game } from './core/Game';
import { isSeat, type BuildingKey, type Cost, type Team } from './core/defs';
import type { Building } from './entities/Building';
import { TILE, WORLD } from './world/GameMap';
import { dhypot } from './core/dmath';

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
  /**
   * A warband the home guard can't match lands behind the seat's hall (the side away from the field, where the army
   * isn't) and storms it: does the AI answer at home (the Night Elms' ancients uprooting to meet it)?
   */
  besieged(g: Game, seat: number) {
    const hall = seatOf(g, seat);
    const foe = g.foes(seat as Team)[0];
    if (!hall || foe === undefined) return;
    const f = g.players[foe].faction;
    // (behind: the far side of the hall from the map's middle)
    const dx = hall.cx - WORLD / 2,
      dz = hall.cz - WORLD / 2,
      d = dhypot(dx, dz) || 1;
    const away = { x: hall.cx + (dx / d) * 12 * TILE, z: hall.cz + (dz / d) * 12 * TILE };
    for (let i = 0; i < 16; i++) {
      const at = g.landNear(away.x + (i % 4) * 2, away.z + Math.floor(i / 4) * 2, 4);
      if (at) g.spawnUnit(i % 2 ? 'ranged' : 'melee', foe, f, at.x, at.z).command({ type: 'attackMove', x: hall.cx, z: hall.cz });
    }
  },
} satisfies Record<string, (g: Game, seat: number) => void>;

export type StageKey = keyof typeof STAGES;

/** Stage `key` for these seats (team = seat in a sim game). */
export function stage(g: Game, key: StageKey, seats: number[]) {
  for (const s of seats) if (g.players[s as Team]) STAGES[key](g, s);
}
