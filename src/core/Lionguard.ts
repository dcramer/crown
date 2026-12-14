/**
 * The Empire of Ages' own rules (docs/factions/lionguard.md; once the Lionguard): the Ages, the Town Sentry's
 * bell, the Lion Knight's kit and the Monk's hymn.
 */
import { Vec3 } from './vec';
import type { Game } from './Game';
import type { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import type { Building } from '../entities/Building';
import { GLOOM, NEUTRAL, SPELLS, type Team } from './defs';
import { TILE } from '../world/GameMap';
import { announce } from './announce';
import { count, defineUsage } from './usage';

/** What the AI has to be seen doing with the Empire's mechanics, and Ashlar re-woken (docs/BALANCE.md). */
const USE = {
  ages: defineUsage({ id: 'ages.reached', about: 'Ages reached past the Dim (Feudal, Castle, Imperious)', people: 'crown', min: 1, after: 12 }),
  bell: defineUsage({ id: 'bell.rung', about: 'times the Town Sentry rang its Villeins inside', people: 'crown', min: 0.25, after: 20 }),
  // (alive, not how often: about 0.35 a side-game over six seed sets, so a floor of 0.1 failed one set in thirty by chance)
  hymn: defineUsage({ id: 'hymn.turned', about: 'foes a Monk sang over to their side', people: 'crown', min: 0.05, after: 20 }),
  longbow: defineUsage({ id: 'longbows.trained', about: 'Longbowmen trained at a Castle', people: 'crown', min: 1, after: 25 }),
  isolde: defineUsage({ id: 'isolde.raised', about: 'times Dame Isolde was trained at the Town Sentry', people: 'crown', min: 0.5, after: 20, unit: 'lionknight' }),
  castle: defineUsage({ id: 'ages.castle', about: 'Empires that reached the Castle Age', people: 'crown', min: 0.5, after: 20 }),
  imperious: defineUsage({ id: 'ages.imperious', about: 'Empires that reached the Imperious Age', people: 'crown', min: 0.1, after: 30 }),
  ashlar: defineUsage({ id: 'ashlar.rewoken', about: 'times Ashlar was re-woken at the Wellhouse after she fell', people: 'well', min: 0.5, after: 11, scenario: 'commander', unit: 'councillor' }),
};

/** A Longbowman stepped out of a Castle. */
/** A unit stepped out of a building: the Longbowmen, Isolde and Ashlar re-woken are counted. */
export function trainedCount(g: Game, team: number, key: string) {
  if (key === 'longbow') count(g, team, USE.longbow);
  else if (key === 'lionknight') count(g, team, USE.isolde);
  else if (key === 'councillor') count(g, team, USE.ashlar);
}

// ---------------------------------------------------------------------------
// The Empire of Ages: the Ages, and the Town Sentry's bell (docs/factions/lionguard.md)

const AGE: Partial<Record<string, [string, 'feudal' | 'castleage' | 'imperiousage']>> = {
  feudal: ['Feudal', 'feudal'],
  keep: ['Castle', 'castleage'],
  castle: ['Imperious', 'imperiousage'],
};

/** An Empire reaches a new Age (the Feudal by research, the others with the Town Sentry's tiers): every side hears it. */
export function ageReached(g: Game, team: Team, key: string) {
  const p = g.players[team];
  const age = AGE[key];
  if (!p || p.faction !== 'crown' || !age || p.researched.has(age[1])) return;
  p.researched.add(age[1]);
  count(g, team, USE.ages);
  if (age[1] === 'castleage') count(g, team, USE.castle);
  else if (age[1] === 'imperiousage') count(g, team, USE.imperious);
  const at = p.buildings.find((b) => !b.dead && b.def.seat);
  if (!at) return;
  announce(g, { x: at.cx, z: at.cz, text: `Fanfare: the Empire of Ages has reached the ${age[0]} Age`, textFor: (t) => (t === team ? `We have reached the ${age[0]} Age` : `Fanfare: the Empire of Ages has reached the ${age[0]} Age`), kind: 'warn' });
}

/** How far the Town Sentry's bell carries (tiles). */
export const BELL = { reach: 12 };

/** Ring the Bell: every Villein in earshot runs inside the Town Sentry, which shoots the harder for it; ring again and they go back out. */
export function ringBell(hall: Building) {
  const g = hall.game;
  if (hall.faction !== 'crown' || !hall.def.seat || !hall.built) return 'No bell here';
  if (hall.inside > 0) {
    hall.releaseCrew();
    return null;
  }
  let n = 0;
  count(g, hall.team, USE.bell);
  for (const u of g.players[hall.team as Team].units) {
    if (n >= (hall.def.crew ?? 0)) break;
    if (u.dead || !u.isWorker || u.hidden || u.distTo(hall.cx, hall.cz) > BELL.reach * TILE) continue;
    u.command({ type: 'staff', target: hall });
    n++;
  }
  return null;
}

/** The Town Sentry looses an arrow more often for every Villein inside. */
export const sentryHaste = (b: Building) => (b.faction === 'crown' && b.def.seat ? 1 + b.inside : 1);

// ---------------------------------------------------------------------------
// The Lion Knight

/** Her blows carry through: foot soldiers beside her target take two-fifths. */
export function cleave(u: Unit, t: Entity, dmg: number) {
  if (t.kind !== 'unit') return;
  const g = u.game;
  for (const e of g.spatial.query(t.pos.x, t.pos.z, TILE + 2)) {
    if (e === t || e.dead || e.kind !== 'unit' || g.allied(e.team, u.team) || (e.team === NEUTRAL && !g.isMonster(e))) continue;
    const v = e as Unit;
    // infantry only: riders, beasts and engines are too big to be cut through
    if (v.domain !== 'land' || v.hidden || v.def.radius > 0.25 || v.distTo(t.pos.x, t.pos.z) > TILE) continue;
    v.damage(Math.max(1, Math.round(dmg * 0.4)), u);
  }
}

/** Where the Breaching Charge goes: the nearest enemy building within `r` (world units) of the point. */
export function breachTarget(g: Game, caster: Unit, x: number, z: number, r: number): Building | null {
  let best: Building | null = null,
    bd = r;
  for (const e of g.spatial.query(x, z, r + 8)) {
    if (e.kind !== 'building' || e.dead || g.allied(e.team, caster.team)) continue;
    const b = e as Building;
    if (b.team === NEUTRAL ? !b.def.monster : b.def.capturable || b.def.pickup) continue;
    const d = b.distTo(x, z);
    if (d <= bd) {
      bd = d;
      best = b;
    }
  }
  return best;
}

/** The charge: 400 after a three-second fuse. */
export const BREACH = { fuse: 3, damage: 400 };

// ---------------------------------------------------------------------------
// Gloom (the Villeins' Loom)

/** A Villein of a side that knows Gloom takes more killing: one born with it (`u`), or every one standing the moment it's learnt. */
export function gloom(g: Game, team: Team, u?: Unit) {
  const p = g.players[team];
  if (!p || p.faction !== 'crown' || !p.researched.has('gloom')) return;
  for (const v of u ? [u] : p.units)
    if (!v.dead && v.key === 'worker' && v.faction === 'crown') {
      v.maxHp += GLOOM.hp;
      v.hp += GLOOM.hp;
    }
}

// ---------------------------------------------------------------------------
// The Monk's hymn

/** The hymn's length, and how far the singer and the foe may drift apart before it breaks (tiles). */
const HYMN = { time: 6, reach: 7 };
const flare = new Vec3();

/** Who can be sung over: soldiers and workers on the ground; not champions, beasts, machines, the summoned, or a camp packed on the road (a building). */
export function hearsHymn(t: Unit) {
  return !t.dead && t.domain === 'land' && t.team !== NEUTRAL && !t.def.hero && !t.def.monster && !t.def.lifetime && t.key !== 'critter' && t.key !== 'camp' && !(t.faction === 'well' && t.key !== 'worker');
}

/** A Monk starts to sing at a foe (Combat's convert cast). */
export function startHymn(f: Unit, t: Unit) {
  if (!hearsHymn(t)) {
    f.mana += f.game.manaCost(SPELLS.convert.mana);
    f.game.notify(f.team as Team, 'That one will not listen', 'warn');
    return;
  }
  f.hymnOn = t;
  f.hymnFrom = f.game.time;
}

/** Each tick a singing Monk keeps on; a blow on him, a dead or distant foe ends it; the last verse turns the foe. */
export function hymnTick(f: Unit) {
  const t = f.hymnOn;
  if (!t) return;
  const g = f.game;
  if (t.dead || f.lastHitTime >= f.hymnFrom || t.distTo(f.pos.x, f.pos.z) > HYMN.reach * TILE || g.allied(t.team, f.team)) {
    f.hymnOn = null;
    return;
  }
  if (g.time - f.hymnFrom < HYMN.time) return;
  f.hymnOn = null;
  // the foe comes over as it is: its people, its wounds; it isn't a death (no corpse, no kill). A worker joins
  // the Monk's people and builds from its menu (a hymned Drain would raise rime buildings on no rime)
  const u = g.spawnUnit(t.key, f.team as Team, t.isWorker ? f.faction : t.faction, t.pos.x, t.pos.z, t.heading);
  count(g, f.team, USE.hymn);
  u.hp = Math.min(u.maxHp, t.hp);
  u.mana = t.mana;
  if (g.isVisible(t)) g.fx.healSwirl(t.aimPoint(flare));
  g.notify(t.team as Team, `A ${t.name} has gone over to the Empire`, 'bad');
  g.vanish(t);
}
