/**
 * The Empire of Ages' own rules (docs/factions/lionguard.md; once the Lionguard): the Ages, the Town Sentry's
 * bell, and the Lion Knight's and Friar's kits; the Wardstone and the Colossus serve the Supreme Council now. Type-only entity imports: Entity.ts calls in here.
 */
import { Vec3 } from './vec';
import type { Game } from './Game';
import type { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import type { Building } from '../entities/Building';
import { NEUTRAL, SPELLS, type Team } from './defs';
import { TILE } from '../world/GameMap';
import { announce } from './announce';
import { count, defineUsage } from './usage';
import { WONDER } from './Wonder';

/** What the AI has to be seen doing with the Empire's and the Council's mechanics (docs/BALANCE.md). */
const USE = {
  ages: defineUsage({ id: 'ages.reached', about: 'Ages reached past the Dim (Feudal, Castle, Imperious)', people: 'crown', min: 1, after: 12 }),
  bell: defineUsage({ id: 'bell.rung', about: 'times the Town Sentry rang its Villeins inside', people: 'crown', min: 0.25, after: 20 }),
  hymn: defineUsage({ id: 'hymn.turned', about: 'foes a Monk sang over to their side', people: 'crown', min: 0.1, after: 30 }),
  assist: defineUsage({ id: 'sites.assisted', about: 'Ingeneer-seconds spent assisting a site', people: 'well', min: 20, after: 12 }),
  colossus: defineUsage({ id: 'colossus.laid', about: 'Galvanic Colossi laid out', people: 'well', min: 0.1, after: 30 }),
  longbow: defineUsage({ id: 'longbows.trained', about: 'Longbowmen trained at a Castle', people: 'crown', min: 1, after: 25 }),
  isolde: defineUsage({ id: 'isolde.raised', about: 'times Dame Isolde was trained at the Town Sentry', people: 'crown', min: 0.5, after: 20 }),
  castle: defineUsage({ id: 'ages.castle', about: 'Empires that reached the Castle Age', people: 'crown', min: 0.5, after: 20 }),
  imperious: defineUsage({ id: 'ages.imperious', about: 'Empires that reached the Imperious Age', people: 'crown', min: 0.1, after: 30 }),
  ashlar: defineUsage({ id: 'ashlar.rewoken', about: 'times Ashlar was re-woken at the Wellhouse after she fell', people: 'well', min: 0.05, after: 30 }),
  claws: defineUsage({ id: 'claws.crushed', about: 'foes the Colossus’s tractor claws lifted and crushed', people: 'well', min: 0.1, after: 30 }),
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
// The Ward Generator (the Supreme Council's; here because Entity.damage calls in, and this module imports entities by type only)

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
    if (v.domain !== 'land' || v.hidden || v.def.radius > 0.5 || v.distTo(t.pos.x, t.pos.z) > TILE) continue;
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
// The Colossus of Saint Oswy

/** Hands on the site at once (the first inside, the rest beside it; a Wonder takes fewer: WONDER.crew); its scaffold's share of the walker's health; its mending. */
export const COLOSSUS = { crew: 8, scaffold: 0.25, mend: 4, mendR: 5 };
const crews = new WeakMap<Building, { t: number; n: number }>();

/** Only one Colossus (walking or rising) per side. */
export function colossusAllowed(g: Game, team: Team) {
  const p = g.players[team];
  return !p.units.some((u) => !u.dead && u.key === 'colossus') && !p.buildings.some((b) => !b.dead && b.key === 'colossus');
}

/** The foundation stone is laid: every side hears the bells and sees where. */
export function colossusLaid(b: Building) {
  count(b.game, b.team, USE.colossus);
  announce(b.game, {
    x: b.cx,
    z: b.cz,
    text: 'The ground hums: the Supreme Council is raising a Galvanic Colossus',
    textFor: (t) => (b.game.allied(t, b.team) ? 'The Colossus is laid out: put every Ingeneer you can spare on it' : 'The ground hums: the Supreme Council is raising a Galvanic Colossus'),
    kind: 'warn',
    reveal: 20,
    r: 6,
  });
}

/** A Serf beside the site lends a hand (Serfs raise it together, up to the crew). False when the crew is full. */
export function assistColossus(b: Building, dt: number) {
  const g = b.game;
  let c = crews.get(b);
  if (!c || c.t !== g.time) crews.set(b, (c = { t: g.time, n: 0 }));
  if (c.n >= (b.key === 'wonder' ? WONDER.crew : COLOSSUS.crew) - 1) return false;
  c.n++;
  b.construct(dt);
  if (b.faction === 'well') count(g, b.team, USE.assist, dt);
  return true;
}

/** Raised: the scaffold falls away and the Colossus walks; the crew goes back to work. */
export function colossusRise(b: Building) {
  const g = b.game;
  const team = b.team as Team;
  for (const u of g.players[team].units) if (!u.dead && u.order.type === 'build' && u.order.key === 'colossus') u.command({ type: 'idle' });
  b.wither();
  g.spawnUnit('colossus', team, b.faction, b.cx, b.cz);
}

/** Longbowmen it carries (its gallery), the reach they gain up there, and their shooting rhythm. */
const GALLERY = { seats: 6, reach: 1, every: 1.25 };
const volleys = new WeakMap<Unit, number>();
const loose = new Vec3();

/** The tractor claws: every few seconds the Colossus lifts one foe lighter than `hp` within `reach` tiles and crushes it. */
export const CLAWS = { every: 4, hp: 300, reach: 3 };
const clawed = new WeakMap<Unit, number>();
const light = (e: Entity) => e.kind === 'unit' && e.hp < CLAWS.hp;
/** Its ley core's cyan (Well.ts AETHER, which this module can't import: Well imports the entities). */
const CLAW_GLOW: [number, number, number] = [1.1, 4.2, 4.6];

/** Those who fight beside the Colossus mend; walls it walks into fall; its claws crush; its gallery of longbowmen shoots. */
export function colossusTick(u: Unit, dt: number) {
  const g = u.game;
  if (g.time >= (clawed.get(u) ?? 0)) {
    const t = g.findTarget(u, CLAWS.reach * TILE + u.radius, false, true, undefined, light);
    if (t) {
      clawed.set(u, g.time + CLAWS.every);
      if (g.isVisible(t)) {
        loose.set(t.pos.x, t.pos.y + 1.5, t.pos.z);
        g.fx.magicBurst(loose, CLAW_GLOW, 6);
        g.sound.play('hammer', t.pos);
      }
      t.damage(t.hp + 1, u);
      count(g, u.team, USE.claws);
    }
  }
  // walls are pebbles to it, its own included
  for (const e of g.spatial.near(u.pos.x, u.pos.z, u.radius + 2 * TILE)) {
    if (e.kind !== 'building' || e.dead || (e as Building).key !== 'wall' || e.distTo(u.pos.x, u.pos.z) > u.radius + 0.6) continue;
    e.damage(e.hp + 1, u);
  }
  // each longbowman in the gallery looses at whatever its side can see in reach (a foot further from up there)
  if (u.passengers.length && g.time >= (volleys.get(u) ?? 0)) {
    volleys.set(u, g.time + GALLERY.every);
    for (const p of u.passengers) {
      const s = p.stats;
      const t = g.findTarget(u, (s.range + GALLERY.reach) * TILE + u.radius, true, true);
      if (!t) break;
      loose.set(u.pos.x, u.pos.y + u.height * 0.8, u.pos.z);
      g.combat.launch(u, t, 'arrow', loose, (e) => g.combat.roll(p, e, s.basic, s.piercing), 0);
    }
  }
  // the Council's Colossus mends nothing: its people pay for every repair through the flow
  if (u.faction === 'well') return;
  for (const e of g.spatial.near(u.pos.x, u.pos.z, COLOSSUS.mendR * TILE + 2)) {
    if (e === u || e.dead || e.kind !== 'unit' || !g.allied(e.team, u.team) || e.hp >= e.maxHp || e.distTo(u.pos.x, u.pos.z) > COLOSSUS.mendR * TILE) continue;
    e.hp = Math.min(e.maxHp, e.hp + COLOSSUS.mend * dt);
  }
}

// ---------------------------------------------------------------------------
// The Herald

/** What a Herald takes from a seat, how long a tower stays blind, how long a building's ground stays seen. */
export const HERALD = { steal: 0.15, stealMax: 500, blind: 30, reveal: 30, revealR: 8, deed: 3 };

/** Nobody bothers the man with the clipboard, until he is caught at it: mid-deed, anyone may strike him. */
export const heraldHidden = (u: Unit) => u.key === 'herald' && !(u.deedOn && !u.deedOn.dead);

/** The Herald's deed takes a few seconds at the building; done, he infiltrates it. */
export function heraldDeed(h: Unit, b: Building) {
  if (h.deedOn !== b) {
    h.deedOn = b;
    h.deedAt = h.game.time + HERALD.deed;
    return;
  }
  if (h.game.time >= h.deedAt) infiltrate(h, b);
}

/**
 * A Herald walks into a foe's building and is spent: from a seat it robs the treasury, a tower it blinds, and
 * anything else it reports on (the ground around it stays seen for a while).
 */
function infiltrate(h: Unit, b: Building) {
  const g = h.game;
  if (b.dead || b.team === NEUTRAL || g.allied(b.team, h.team)) return;
  const me = g.players[h.team as Team],
    them = g.players[b.team as Team];
  if (b.def.seat) {
    const take = Math.min(HERALD.stealMax, Math.floor(them.gold * HERALD.steal));
    them.gold -= take;
    me.gold += take;
    g.notify(h.team as Team, `The Herald came back with ${take} gold`, 'good');
    g.notify(b.team as Team, `A stranger with a clipboard left the ${b.name}, and so did ${take} gold`, 'bad');
  } else if (b.def.weapon) {
    b.blindUntil = g.time + HERALD.blind;
    g.notify(h.team as Team, `The ${b.name} is blind for ${HERALD.blind} seconds`, 'good');
    g.notify(b.team as Team, `The ${b.name} has gone blind`, 'bad');
  } else g.notify(h.team as Team, `The Herald reports on the ${b.name}`, 'good');
  g.sites.sights.push({ team: h.team as Team, x: b.cx, z: b.cz, r: HERALD.revealR, until: g.time + HERALD.reveal });
  h.wither();
}

// ---------------------------------------------------------------------------
// The Chapel Friar

/** The hymn's length, and how far the singer and the foe may drift apart before it breaks (tiles). */
const HYMN = { time: 6, reach: 7 };

/** Who can be sung over: soldiers and workers on the ground; not champions, beasts, machines or the summoned. */
export function hearsHymn(t: Unit) {
  return !t.dead && t.domain === 'land' && t.team !== NEUTRAL && !t.def.hero && !t.def.monster && !t.def.lifetime && t.key !== 'critter' && !(t.faction === 'well' && t.key !== 'worker');
}

/** The friar starts to sing at a foe (Combat's convert cast). */
export function startHymn(f: Unit, t: Unit) {
  if (!hearsHymn(t)) {
    f.mana += f.game.manaCost(SPELLS.convert.mana);
    f.game.notify(f.team as Team, 'That one will not listen', 'warn');
    return;
  }
  f.hymnOn = t;
  f.hymnFrom = f.game.time;
}

/** Each tick a singing friar keeps on; a blow on him, a dead or distant foe ends it; the last verse turns the foe. */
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
  t.hp = 0;
  t.dead = true;
  t.setSelected(false);
  g.deselect(t);
  t.dispose();
}
