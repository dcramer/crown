/**
 * The Night Elms' motion between looks, drawn from plain sim state (Looks.ts calls in a line each):
 * - an ancient uprooting (`packAt`, two seconds) heaves and throws up earth round its foot; rooting again (Companies
 *   `settingUp`) it stands as itself, not a seed mound, and settles with earth thrown up as its roots go down;
 * - a Druid of the Clause changing shape (the two seconds `Elms.shift` stuns him for) is wound in rising moonlight.
 */
import type { Game } from '../core/Game';
import { ELMS } from '../core/Elms';
import { TILE } from '../world/GameMap';
import { PPU } from './Renderer';
import type { Building } from '../entities/Building';
import type { Unit } from '../entities/Unit';
import type { Effects } from '../fx/Effects';

/** Is this a Night Elm ancient pulling up or putting down its roots? */
export const rooting = (g: Game, b: Building) => b.faction === 'wild' && (b.packAt >= 0 || g.companies.settingUp(b));

/** Earth thrown up round an uprooting or rooting ancient; a sideways heave of its body while it pulls up. */
export function rootingFx(g: Game, fx: Effects, b: Building, body: { position: { x: number } }, dt: number) {
  if (!rooting(g, b)) return;
  const n = dt * (6 + b.size * 3);
  for (let k = n; k > 0; k--) if (Math.random() < k) fx.rootEarth(b.cx, b.cz, (b.size * TILE) / 2);
  // (the heave: a pixel either way, a few times a second, while the roots tear)
  if (b.packAt >= 0) body.position.x = Math.round(Math.sin(g.time * 22)) / PPU;
}

/** Moonlight wound round a druid while he changes shape. */
export function shiftFx(g: Game, fx: Effects, u: Unit, dt: number) {
  if (u.faction !== 'wild' || (u.key !== 'bear' && u.key !== 'melee')) return;
  const age = g.time - u.bornAt;
  if (age > ELMS.shift || u.rootedUntil < g.time) return;
  for (let k = dt * 40; k > 0; k--) if (Math.random() < k) fx.shiftMote(u.pos, age);
}
