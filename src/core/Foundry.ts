/**
 * The Supreme Council's Fat Golem is a walking factory (the mobile factory homage): it builds Mech Masons, Lobbers
 * and Mangooses as it goes, paid through the flow like everything the Council raises (Flow.ts), and the new unit steps
 * out beside it.
 */
import { unitDef, type Team, type UnitKey } from './defs';
import type { Unit } from '../entities/Unit';
import { count, defineUsage } from './usage';

export const FOUNDRY = { trains: ['melee', 'ranged', 'cavalry'] as UnitKey[], cap: 5 };

type Line = { key: UnitKey; progress: number; started: boolean };
const lines = new WeakMap<Unit, Line[]>();
const NONE: readonly Line[] = [];

const FORGED = defineUsage({ id: 'golem.forged', about: 'units the Fat Golem built on the move', people: 'well', min: 0.5, after: 25 });

/** What this golem has in hand, the first one building. */
export const foundryOf = (u: Unit): readonly Line[] => lines.get(u) ?? NONE;

/** Why the golem can't take this order now, or null. */
export function foundryError(u: Unit, key: UnitKey): string | null {
  if (u.key !== 'golem' || u.faction !== 'well' || u.dead || !FOUNDRY.trains.includes(key)) return 'It cannot build that';
  const p = u.game.players[u.team as Team];
  const d = unitDef(p.faction, key);
  // it builds what a Barracks trains, so it needs one standing
  if (!p.has('barracks') || !p.meets(d.requires)) return 'Requirements not met';
  if (foundryOf(u).length >= FOUNDRY.cap) return 'Queue full';
  return null;
}

export function foundryQueue(u: Unit, key: UnitKey) {
  const err = foundryError(u, key);
  if (err) return err;
  let q = lines.get(u);
  if (!q) lines.set(u, (q = []));
  q.push({ key, progress: 0, started: false });
  return null;
}

/** Drop the last order, and get back what the flow had paid for it. */
export function foundryCancel(u: Unit) {
  const it = lines.get(u)?.pop();
  if (!it) return;
  const p = u.game.players[u.team as Team];
  u.game.flow.refund(p.team, unitDef(p.faction, it.key).cost, it.progress);
  p.foodStale = true;
}

/** Supply the golem's started order holds (Player.food). */
export function foundryFood(u: Unit) {
  const it = lines.get(u)?.[0];
  return it?.started ? unitDef(u.faction, it.key).food : 0;
}

/** Each step: build on, moving or not; a finished unit steps out beside it. */
export function foundryTick(u: Unit, dt: number) {
  const q = lines.get(u);
  const it = q?.[0];
  if (!it) return;
  const g = u.game,
    p = g.players[u.team as Team];
  const d = unitDef(p.faction, it.key);
  if (!it.started) {
    if (p.foodUsed + d.food > p.foodCap) return g.warnFood(p.team);
    it.started = true;
    p.foodStale = true;
  }
  it.progress += (dt / d.time) * g.flow.pay(p.team, d.cost, dt / d.time);
  if (it.progress < 1) return;
  const spot = g.landNear(u.pos.x, u.pos.z, 4);
  if (!spot) return;
  q!.shift();
  p.foodStale = true;
  const made = g.spawnUnit(it.key, p.team, p.faction, spot.x, spot.z, u.heading);
  p.stats.unitsTrained++;
  g.onUnitTrained?.(p.team, it.key);
  for (const ai of g.ais) if (ai.player === p) ai.onTrained(made);
  count(g, p.team, FORGED);
  // it follows the golem it came out of, unless told otherwise
  if (u.moving) made.command({ type: 'follow', target: u });
}
