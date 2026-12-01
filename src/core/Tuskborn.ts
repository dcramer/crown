/**
 * The Tuskborn's own rules (docs/factions/tuskborn.md): the night is theirs, blood spilled comes back
 * as strength, and the Storm Totem calls lightning into packed ranks.
 */
import * as THREE from 'three';
import { NEUTRAL, type Team } from './defs';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import type { Building } from '../entities/Building';
import { TILE } from '../world/GameMap';

/** How close a foe must come to see a Tuskborn in the dark (tiles). */
export const NIGHT_SPOTTED = 4;

/** Nightsight: after dark a Tuskborn on the ground is unseen until a foe comes close or it strikes. */
export function nightCloaked(u: Unit) {
  return u.faction === 'horn' && u.team !== NEUTRAL && u.domain === 'land' && u.game.phase === 'night' && u.game.time > u.revealUntil;
}

/** Half-blind by day: the sun is not their friend, and the Old Tusk's eyes are older than most. */
export function dayBlind(u: Unit) {
  if (u.faction !== 'horn' || u.team === NEUTRAL || u.game.phase !== 'day') return 0;
  return u.key === 'oldtusk' ? 3 : 1;
}

/** The Old Tusk after dark strikes half again as hard. */
export function nightFury(u: Unit) {
  return u.key === 'oldtusk' && u.game.phase === 'night' ? 1.5 : 1;
}

/** The Blood Drum: every ally within `r` (world units) of the Old Tusk rages for a few seconds. */
export function bloodDrum(caster: Unit, r: number) {
  const g = caster.game;
  for (const e of g.spatial.query(caster.pos.x, caster.pos.z, r + 2)) {
    if (!(e instanceof Unit) || e.dead || e.hidden || !g.allied(e.team, caster.team) || e.distTo(caster.pos.x, caster.pos.z) > r) continue;
    e.bloodrageUntil = Math.max(e.bloodrageUntil, g.time + 6);
    if (g.isVisible(e)) g.fx.rageMote(e.pos);
  }
}

/** Blood given back: a Tuskborn who lands a killing blow on a living foe heals some of its health. */
export function bloodBack(victim: Entity, killer: Entity | null) {
  if (!(killer instanceof Unit) || killer.faction !== 'horn' || killer.dead || killer.team === NEUTRAL) return;
  if (!(victim instanceof Unit) || victim.team === killer.team || victim.key === 'critter' || victim.def.lifetime) return;
  killer.hp = Math.min(killer.maxHp, killer.hp + killer.maxHp * 0.08);
}

// ---------------------------------------------------------------------------
// The Storm Totem

/** Up to this many leaps after the first strike, each within `hop` tiles; each strike burns `aether`. */
export const TOTEM = { arcs: 3, hop: 2, aether: 2, falloff: 0.75 };
const from = new THREE.Vector3(),
  to = new THREE.Vector3();

/**
 * The Storm Totem calls lightning down on its target, and it leaps to the nearest foe within a couple of tiles,
 * then the next, weaker each time. Every strike costs the warband aether; with none in the stores it holds fire.
 */
export function stormStrike(b: Building, t: Entity): boolean {
  const g = b.game;
  const p = g.players[b.team as Team];
  if (p.oil < TOTEM.aether) return false;
  p.oil -= TOTEM.aether;
  const w = b.def.weapon!;
  const struck: Entity[] = [];
  let cur: Entity | null = t,
    share = 1;
  from.set(b.cx, b.baseY + b.model.height * 0.9, b.cz);
  while (cur && struck.length <= TOTEM.arcs) {
    struck.push(cur);
    cur.damage(Math.max(1, Math.round(g.combat.roll(b, cur, w.basic, w.piercing) * share)), b);
    cur.aimPoint(to);
    if (g.isVisible(cur)) g.fx.chainBolt(from, to);
    from.copy(to);
    share *= TOTEM.falloff;
    let next: Entity | null = null,
      nd = TOTEM.hop * TILE;
    for (const e of g.spatial.query(to.x, to.z, TOTEM.hop * TILE + 2)) {
      if (e.dead || e.kind !== 'unit' || struck.includes(e) || g.allied(e.team, b.team) || (e.team === NEUTRAL && !g.isMonster(e)) || !g.canHit(b, e)) continue;
      const d = e.distTo(to.x, to.z);
      if (d < nd) {
        nd = d;
        next = e;
      }
    }
    cur = next;
  }
  if (g.isVisible(t)) g.sound.play('zap', t.pos);
  return true;
}
