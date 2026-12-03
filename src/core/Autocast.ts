/**
 * Spell autocast: a caster with a spell toggled on (right-click its button) casts it by itself on a
 * fitting target in range. Only spells marked `auto` in defs.ts can be toggled. Sim code: the choice
 * reads only the caster's own side's sight (Game.findTarget), never this machine's view.
 */
import { SPELLS, type SpellKey, type Team } from './defs';
import { Unit } from '../entities/Unit';
import { TILE } from '../world/GameMap';

/** A unit for `caster` to cast `spell` on now, or null. */
export function autocastTarget(caster: Unit, spell: SpellKey): Unit | null {
  const g = caster.game;
  const sp = SPELLS[spell];
  const range = sp.range * TILE;
  if (sp.target === 'enemy') {
    const t = caster.target instanceof Unit && caster.target.distTo(caster.pos.x, caster.pos.z) <= range ? caster.target : g.findTarget(caster, range, true, true);
    return t instanceof Unit && !t.dead ? t : null;
  }
  if (sp.target !== 'ally') return null;
  let best: Unit | null = null,
    bs = 0;
  for (const e of g.spatial.query(caster.pos.x, caster.pos.z, range)) {
    if (!(e instanceof Unit) || e.dead || e.hidden || e.team !== caster.team || e.distTo(caster.pos.x, caster.pos.z) > range) continue;
    // heal the worst hurt; rage the ones already fighting
    const s = spell === 'heal' ? (e.domain === 'land' && e.maxHp - e.hp >= 30 ? 1 - e.hp / e.maxHp : 0) : e.target && !e.isWorker && e.bloodrageUntil < g.time ? 1 : 0;
    if (s > bs) {
      bs = s;
      best = e;
    }
  }
  return best;
}

/** Whether this side has learned the spell. */
export function knowsSpell(caster: Unit, spell: SpellKey) {
  const req = caster.faction === 'crown' && caster.key === 'caster' && spell === 'heal' ? undefined : SPELLS[spell].requires;
  return !req || !!caster.game.players[caster.team as Team]?.researched.has(req);
}
