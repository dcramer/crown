/**
 * The Tuskborn's own rules (docs/factions/tuskborn.md): the night is theirs, blood spilled comes back
 * as strength, and the Storm Totem calls lightning into packed ranks.
 */
import * as THREE from 'three';
import { COUNTER, NEUTRAL, rollDamage, type Team } from './defs';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import type { Building } from '../entities/Building';
import type { Game } from './Game';
import { wrought } from './Well';
import { N, TILE } from '../world/GameMap';
import { srand } from './rng';
import { dcos, dhypot, dsin } from './dmath';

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
  killer.hp = Math.min(killer.maxHp, killer.hp + killer.maxHp * 0.1);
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

// ---------------------------------------------------------------------------
// The Great Tusker

/** Self-repair below half health once left alone; the drum's reach and lift; the trample. */
export const TUSKER = { mendBelow: 0.5, mendAfter: 5, mend: 8, drum: 5, drumLift: 1.15, trample: 30, stampede: 3 };
/** The howdah's spears: reach (tiles), rhythm (s), and the blow (thrown, so Pierce). */
export const HOWDAH = { reach: 4, every: 1.5, basic: 4, piercing: 9 };
const trampled = new WeakMap<Unit, number>();
const throws = new WeakMap<Unit, number>();
const howdah = new THREE.Vector3();

/** Every tick a Great Tusker mends, drums and tramples. */
export function tuskerTick(u: Unit, dt: number) {
  if (u.dead) return;
  const g = u.game;
  // like the old war machines: left alone below half, it patches itself back up to half
  if (u.hp < u.maxHp * TUSKER.mendBelow && g.time - u.lastHitTime > TUSKER.mendAfter) u.hp = Math.min(u.maxHp * TUSKER.mendBelow, u.hp + TUSKER.mend * dt);
  // the howdah's drum, twice a second
  if (Math.floor(g.time * 2) !== Math.floor((g.time - dt) * 2))
    for (const e of g.spatial.near(u.pos.x, u.pos.z, TUSKER.drum * TILE)) {
      if (e.kind === 'unit' && !e.dead && g.allied(e.team, u.team) && e.distTo(u.pos.x, u.pos.z) <= TUSKER.drum * TILE) (e as Unit).drummedUntil = g.time + 0.6;
    }
  // the howdah's spearmen throw at whatever their side can see in reach, fliers included
  if (g.time >= (throws.get(u) ?? 0)) {
    const t = g.findTarget(u, HOWDAH.reach * TILE + u.radius, true, true);
    // (with nothing in reach the spearmen look again in a moment, not every tick)
    throws.set(u, g.time + (t ? HOWDAH.every : 0.3));
    if (t) {
      howdah.set(u.pos.x, u.pos.y + u.model.height * 0.9, u.pos.z);
      g.combat.launch(u, t, 'spear', howdah, (e) => rollDamage(HOWDAH.basic, HOWDAH.piercing, g.armorOf(e), COUNTER.pierce[e instanceof Unit ? e.def.armourClass : 'fortified']), 0);
    }
  }
  // it walks through foot soldiers, not round them; in a stampede it doesn't care whose
  const wild = g.time < u.stampedeUntil;
  if (!u.moving && !wild) return;
  // (foot soldiers keep twice their combined radii from it, so that is how close it comes)
  for (const e of g.spatial.near(u.pos.x, u.pos.z, u.radius * 2 + 2)) {
    if (e === u || e.dead || e.kind !== 'unit') continue;
    const v = e as Unit;
    if (v.domain !== 'land' || v.hidden || v.def.radius > 0.5 || v.key === 'critter') continue;
    if (!wild && (g.allied(v.team, u.team) || (v.team === NEUTRAL && !g.isMonster(v)))) continue;
    if (dhypot(v.pos.x - u.pos.x, v.pos.z - u.pos.z) > (u.radius + v.radius) * 2 + 0.2 || (trampled.get(v) ?? -1) > g.time) continue;
    trampled.set(v, g.time + 1);
    v.damage(TUSKER.trample, u);
  }
}

/** Fire panics it: it bolts in a direction of its own choosing for a few seconds, trampling friend and foe. */
export function panic(u: Unit) {
  const g = u.game;
  if (g.time < u.stampedeUntil) return;
  u.stampedeUntil = g.time + TUSKER.stampede;
  const a = srand() * Math.PI * 2;
  const lim = N * TILE - 4;
  u.command({ type: 'move', x: Math.min(lim, Math.max(4, u.pos.x + dsin(a) * 12)), z: Math.min(lim, Math.max(4, u.pos.z + dcos(a) * 12)) });
}

/** Its tusks sweep: every foe on the ground within a tile of its target takes the blow too. */
export function sweep(u: Unit, t: Entity, dmg: number) {
  const g = u.game;
  for (const e of g.spatial.query(t.pos.x, t.pos.z, TILE + 2)) {
    if (e === t || e.dead || e.kind !== 'unit' || g.allied(e.team, u.team) || (e.team === NEUTRAL && !g.isMonster(e))) continue;
    const v = e as Unit;
    if (v.domain !== 'land' || v.hidden || v.distTo(t.pos.x, t.pos.z) > TILE) continue;
    v.damage(dmg, u);
  }
}

/** Allies near a Great Tusker strike harder. */
export const drummed = (u: Unit) => (u.drummedUntil > u.game.time ? TUSKER.drumLift : 1);

// ---------------------------------------------------------------------------
// Necromancy: Kesk's Loan

/** How long the fallen lie ready to be borrowed (s), and how many one loan raises. */
export const LOAN = { lasts: 40, max: 4 };
interface Corpse {
  id: number;
  x: number;
  z: number;
  t: number;
  used: boolean;
}
/** Kesk's ledger of the fallen, per game: a sim-side list in order of death, ids counting up. */
const ledgers = new WeakMap<Game, { next: number; list: Corpse[] }>();
function ledger(g: Game) {
  let l = ledgers.get(g);
  if (!l) ledgers.set(g, (l = { next: 0, list: [] }));
  return l;
}

/** Whoever falls on the ground (friend or foe; not the summoned, the borrowed or the Wellwrought's machines) goes in the ledger. */
export function fallen(e: Entity) {
  if (!(e instanceof Unit) || e.domain !== 'land' || e.def.lifetime || e.key === 'critter' || e.key === 'herald' || e.inside || wrought(e)) return;
  const g = e.game,
    l = ledger(g);
  while (l.list.length && g.time - l.list[0].t > LOAN.lasts) l.list.shift();
  l.list.push({ id: l.next++, x: e.pos.x, z: e.pos.z, t: g.time, used: false });
}

/** Kesk's Loan: the nearest fresh dead within `r` (world units) of the mark get up for the hexer. Returns how many rose. */
export function kesksLoan(caster: Unit, x: number, z: number, r: number) {
  const g = caster.game;
  const near = ledger(g)
    .list.filter((c) => !c.used && g.time - c.t <= LOAN.lasts && dhypot(c.x - x, c.z - z) <= r)
    .sort((a, b) => dhypot(a.x - x, a.z - z) - dhypot(b.x - x, b.z - z) || a.id - b.id)
    .slice(0, LOAN.max);
  for (const c of near) {
    c.used = true;
    const u = g.spawnUnit('borrowed', caster.team as Team, 'horn', c.x, c.z);
    if (g.isVisible(u)) g.fx.bones(u.pos);
  }
  return near.length;
}

// ---------------------------------------------------------------------------
// The Rout

/** Below this share of its health, mobbed by this many Tuskborn within `near` tiles, a foe breaks for `flee` seconds. */
export const ROUT = { below: 0.25, mob: 3, near: 2, flee: 4, steady: 6 };

/** A Tuskborn blow lands: a badly hurt, mobbed foe may break and run home, out of its owner's hands. */
export function routCheck(v: Unit, from: Entity) {
  const g = v.game;
  if (v.dead || v.hp >= v.maxHp * ROUT.below || v.team === NEUTRAL || v.domain !== 'land' || v.def.hero || v.def.monster || v.def.lifetime || g.time < v.routUntil + ROUT.flee) return;
  let mob = 0,
    steady = false;
  for (const e of g.spatial.query(v.pos.x, v.pos.z, ROUT.steady * TILE + 2)) {
    if (e.dead || e.kind !== 'unit') continue;
    const u = e as Unit;
    // a champion of its own side close by and nobody runs: they'd never hear the end of it
    if (u.def.hero && g.allied(u.team, v.team) && u.distTo(v.pos.x, v.pos.z) <= ROUT.steady * TILE) steady = true;
    else if (u.faction === 'horn' && g.allied(u.team, from.team) && u.distTo(v.pos.x, v.pos.z) <= ROUT.near * TILE) mob++;
  }
  if (steady || mob < ROUT.mob) return;
  const home = g.players[v.team as Team].buildings.filter((b) => !b.dead && b.built && b.def.seat).sort((a, b) => a.distTo(v.pos.x, v.pos.z) - b.distTo(v.pos.x, v.pos.z))[0];
  const d = dhypot(v.pos.x - from.pos.x, v.pos.z - from.pos.z) || 1;
  const lim = N * TILE - 4;
  v.command({ type: 'move', x: home ? home.cx : Math.min(lim, Math.max(4, v.pos.x + ((v.pos.x - from.pos.x) / d) * 16)), z: home ? home.cz + home.size * TILE : Math.min(lim, Math.max(4, v.pos.z + ((v.pos.z - from.pos.z) / d) * 16)) });
  v.routUntil = g.time + ROUT.flee;
}
