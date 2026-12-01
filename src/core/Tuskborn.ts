/**
 * The Tuskborn's own rules (docs/DESIGN-v2.md, "The Tuskborn"): the night is theirs, and blood
 * spilled comes back as strength.
 */
import { NEUTRAL } from './defs';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';

/** How close a foe must come to see a Tuskborn in the dark (tiles). */
export const NIGHT_SPOTTED = 2.5;

/** Nightsight: after dark a Tuskborn on the ground is unseen until a foe comes close or it strikes. */
export function nightCloaked(u: Unit) {
  return u.faction === 'horn' && u.team !== NEUTRAL && u.domain === 'land' && u.game.phase === 'night' && u.game.time > u.revealUntil;
}

/** Half-blind by day: the sun is not their friend. */
export function dayBlind(u: Unit) {
  return u.faction === 'horn' && u.team !== NEUTRAL && u.game.phase === 'day' ? 1 : 0;
}

/** Blood given back: a Tuskborn who lands a killing blow on a living foe heals some of its health. */
export function bloodBack(victim: Entity, killer: Entity | null) {
  if (!(killer instanceof Unit) || killer.faction !== 'horn' || killer.dead || killer.team === NEUTRAL) return;
  if (!(victim instanceof Unit) || victim.team === killer.team || victim.key === 'critter' || victim.def.lifetime) return;
  killer.hp = Math.min(killer.maxHp, killer.hp + killer.maxHp * 0.12);
}
