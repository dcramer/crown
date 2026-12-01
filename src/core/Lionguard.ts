/**
 * The Lionguard's own rules (docs/DESIGN-v2.md, "The Lionguard"): the day is theirs, and they carry
 * the Sun's light into the dark.
 */
import type { Game } from './Game';
import type { Unit } from '../entities/Unit';
import { NEUTRAL } from './defs';

/** Sun's Watch: in full day the Lionguard's line and knights stand a little harder. */
export function sunsWatch(u: Unit) {
  return u.faction === 'crown' && (u.key === 'melee' || u.key === 'cavalry') && u.team !== NEUTRAL && u.game.phase === 'day' ? 1 : 0;
}

/** Lanterns: at night they keep 85% of their sight, where everyone else keeps 60%. */
export function lanternSightMul(g: Game) {
  return 0.85 + 0.15 * g.weather.light;
}

/** Tiles around a lantern-bearer that every foe sees after dark. */
export const LANTERN_GLOW = 1.5;

/** Does this unit's lantern give it away? */
export function lanternLit(u: Unit) {
  return u.faction === 'crown' && u.team !== NEUTRAL && !u.dead && !u.hidden && u.domain === 'land' && u.game.phase === 'night';
}
