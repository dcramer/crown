/**
 * The Supreme Council's Ward Generator (docs/factions/wellwrought.md): a dome that soaks blows struck from range.
 * Apart from Well.ts because Entity.damage calls in here, so this module imports the entities by type only.
 */
import { Vec3 } from './vec';
import type { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import type { Building } from '../entities/Building';
import { NEUTRAL, type Team } from './defs';
import { TILE } from '../world/GameMap';

/**
 * A Ward Generator's dome: its reach in tiles from the generator's edge, the pool of blows it soaks before it pops,
 * how fast it fills again once it has gone `after` seconds unhit, and its Energy a second.
 */
export const WARD = { r: 2.5, pool: 1200, regen: 30, after: 5, drain: 0.15 };
const flare = new Vec3();

/**
 * Under an allied Ward Generator's dome, a blow struck from range (arrows, shot, bolts, breath, spells, towers) is
 * soaked by the dome's pool until it pops; melee walks in under it. A dome without Energy is down.
 */
export function wardstoned(e: Entity, amount: number, from: Entity | null) {
  if (!from || e.team === NEUTRAL) return amount;
  if (from.kind === 'unit' && (from as Unit).def.range <= 1) return amount;
  const g = e.game;
  if (!g.players.some((p) => p.faction === 'well')) return amount;
  for (const s of g.spatial.near(e.pos.x, e.pos.z, WARD.r * TILE + 4)) {
    if (s.kind !== 'building' || s.dead) continue;
    const b = s as Building;
    if (b.key !== 'wardstone' || !b.built || b.shield <= 0 || !g.allied(b.team, e.team) || g.players[b.team as Team].oil <= 0) continue;
    if (b.distTo(e.pos.x, e.pos.z) > WARD.r * TILE) continue;
    const took = Math.min(b.shield, amount);
    b.shield -= took;
    b.shieldHit = g.time;
    if (g.isVisible(e)) g.fx.wardFlare(b, e.aimPoint(flare));
    return amount - took;
  }
  return amount;
}

/** A standing Ward Generator drinks Energy; unhit for a while it fills its pool again; with no Energy it is down. */
export function wardstoneTick(b: Building, dt: number) {
  if (!b.built || b.team === NEUTRAL) return;
  const g = b.game,
    p = g.players[b.team as Team];
  if (p.oil <= 0) {
    b.shield = 0;
    return;
  }
  p.oil = Math.max(0, p.oil - WARD.drain * dt);
  if (b.shield < WARD.pool && g.time - b.shieldHit > WARD.after) b.shield = Math.min(WARD.pool, b.shield + WARD.regen * dt);
}
