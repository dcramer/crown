/**
 * The Night Elms' mechanics (docs/factions/thornwild.md), kept apart from the shared systems that call into them:
 * living buildings that grow and heal, the druids' thicket and entangle, the Ancient Prosecutor's roots, the Green
 * Warden waking the trees, the Mountain Gaunt's meal, and the night (Shademeld, below). Moonwells, Whisps at the
 * trees and the Priestess's Starfell are the `Elms` class (Elms.ts). Uprooting is the Companies' pack and unpack.
 */
import { Vec3 } from './vec';
import { NEUTRAL, type Team } from './defs';
import type { Game } from './Game';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import { N, TILE, tc, toTile } from '../world/GameMap';
import { srand } from './rng';
import { count, defineUsage } from './usage';
import { datan2, dhypot } from './dmath';


const tmp = new Vec3(),
  tmp2 = new Vec3();
const GREEN: [number, number, number] = [1.2, 4, 0.9];

/** Trees within `r` tiles of a footprint's edge. */
export function treesNear(g: Game, tx: number, tz: number, size: number, r: number) {
  let n = 0;
  for (let z = tz - r; z < tz + size + r; z++) for (let x = tx - r; x < tx + size + r; x++) if (g.map.hasTree(x, z)) n++;
  return n;
}

/**
 * A planted building grows by itself: a little slower than a worker would raise it out in the open,
 * up to half again as fast at the edge of a wood.
 */
export function growthRate(b: Building) {
  return 0.8 + Math.min(0.8, treesNear(b.game, b.tx, b.tz, b.size, 3) * 0.035);
}

/** A grown Thornwild building mends itself once it has been left alone for a few seconds. */
export const HEAL = { rate: 0.006, after: 6 };

// ---------------------------------------------------------------------------
// Spells and roots

/** Hold a land unit in place. */
export function root(u: Unit, seconds: number) {
  if (u.dead || u.domain !== 'land') return;
  u.rootedUntil = Math.max(u.rootedUntil, u.game.time + seconds);
  u.rootsUntil = Math.max(u.rootsUntil, u.game.time + seconds);
  u.path = [];
}

/** Entangle: roots burst up under every foe in the area. */
export function entangle(g: Game, caster: Unit, x: number, z: number, r: number) {
  tmp.set(x, 0.4, z);
  if (g.fog.isVisible(x, z) || caster.team === g.localTeam) g.fx.magicBurst(tmp, GREEN, 26);
  for (const e of g.spatial.query(x, z, r + 2)) {
    if (!(e instanceof Unit) || e.dead || e.hidden || g.allied(e.team, caster.team) || e.domain !== 'land' || e.key === 'critter') continue;
    if (dhypot(e.pos.x - x, e.pos.z - z) > r) continue;
    root(e, 4);
    e.damage(10, caster);
    e.aimPoint(tmp);
    if (g.isVisible(e)) g.fx.magicBurst(tmp, GREEN, 6);
  }
}

/** Thicket: a short-lived wall of thorns over open ground (bridges included) around a point. */
export function growThicket(g: Game, caster: Unit, x: number, z: number, r: number) {
  const ctx = toTile(x),
    ctz = toTile(z);
  const R = Math.ceil(r);
  let n = 0;
  for (let dz = -R; dz <= R; dz++)
    for (let dx = -R; dx <= R; dx++) {
      if (dhypot(dx, dz) > r) continue;
      const tx = ctx + dx,
        tz = ctz + dz;
      const m = g.map;
      if (!m.isLandTile(tx, tz) || m.hasTree(tx, tz) || m.occupied[tz * N + tx]) continue;
      // never close over anyone standing there
      if (g.spatial.query(tc(tx), tc(tz), 2).some((e) => e instanceof Unit && !e.dead && !e.hidden && e.domain === 'land' && toTile(e.pos.x) === tx && toTile(e.pos.z) === tz)) continue;
      const b = g.spawnBuilding('thicket', caster.team as Team, 'wild', tx, tz, true);
      b.expireAt = g.time + 25 + srand() * 2;
      n++;
    }
  tmp.set(x, 0.5, z);
  if (n && (g.fog.isVisible(x, z) || caster.team === g.localTeam)) g.fx.magicBurst(tmp, GREEN, 20);
  return n;
}

/** Wake the Wood: up to four trees near the point step out and fight for a while. */
export function awaken(g: Game, caster: Unit, x: number, z: number, r: number) {
  const ctx = toTile(x),
    ctz = toTile(z);
  const R = Math.ceil(r);
  const trees: [number, number, number][] = [];
  for (let dz = -R; dz <= R; dz++)
    for (let dx = -R; dx <= R; dx++) {
      const d = dhypot(dx, dz);
      if (d <= r && g.map.hasTree(ctx + dx, ctz + dz) && !g.map.occupied[(ctz + dz) * N + ctx + dx]) trees.push([ctx + dx, ctz + dz, d + srand()]);
    }
  trees.sort((a, b) => a[2] - b[2]);
  const woke = trees.slice(0, 4);
  if (woke.length && caster.key === 'warden') count(g, caster.team, WOKEN);
  for (const [tx, tz] of woke) {
    const t = g.spawnUnit('treant', caster.team as Team, 'wild', tc(tx), tc(tz), datan2(x - tc(tx), z - tc(tz)));
    t.aimPoint(tmp);
    if (g.isVisible(t)) g.fx.magicBurst(tmp, GREEN, 14);
  }
  return woke.length;
}

/** A Gaunt or an uprooted ancient eats the nearest tree within `r` (world units) of the mark and mends. False if there is none. */
export function eatTree(u: Unit, x: number, z: number, r: number) {
  const g = u.game;
  const R = Math.ceil(r / TILE);
  const cx = toTile(x),
    cz = toTile(z);
  let best = -1,
    bd = r;
  for (let dz = -R; dz <= R; dz++)
    for (let dx = -R; dx <= R; dx++) {
      const tx = cx + dx,
        tz = cz + dz;
      if (!g.map.hasTree(tx, tz)) continue;
      const d = dhypot(tc(tx) - x, tc(tz) - z);
      if (d <= bd) {
        bd = d;
        best = tz * N + tx;
      }
    }
  if (best < 0) return false;
  g.fellTree(best);
  u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.4);
  if (g.isVisible(u)) g.fx.magicBurst(u.pos, GREEN, 14);
  return true;
}

// ---------------------------------------------------------------------------
// The Hauntress's glaive (Unit.strike calls in)

/** A Hauntress's glaive leaps on from its target `leaps` times, to a foe within `reach` tiles, keeping `keep` of its bite each leap. */
export const GLAIVE = { leaps: 2, reach: 2.5, keep: 0.6 };

/** After the blow on `t` lands, the glaive leaps to the nearest foe it hasn't just struck, weaker each time. */
export function moonGlaive(u: Unit, t: Entity, basic: number, piercing: number) {
  const g = u.game;
  let at: Entity = t,
    prev: Entity = t,
    k = 1;
  for (let n = 0; n < GLAIVE.leaps; n++) {
    k *= GLAIVE.keep;
    let next: Entity | null = null,
      nd = GLAIVE.reach * TILE;
    for (const e of g.spatial.query(at.pos.x, at.pos.z, nd + 2)) {
      if (e === at || e === prev || e === t || e.dead || g.allied(e.team, u.team) || (e.team === NEUTRAL && !g.isMonster(e)) || !g.canHit(u, e)) continue;
      const d = e.distTo(at.pos.x, at.pos.z);
      if (d < nd) {
        nd = d;
        next = e;
      }
    }
    if (!next) break;
    next.damage(g.combat.roll(u, next, basic * k, piercing * k), u);
    if (g.isVisible(next) || g.isVisible(at)) g.fx.glaiveLeap(at.aimPoint(tmp), next.aimPoint(tmp2));
    prev = at;
    at = next;
  }
}

// ---------------------------------------------------------------------------
// The night

/** Seconds a Night Elm must stand still after dark before it melds into the shade. */
export const SHADEMELD = 1.5;
/** Seconds a Night Elm who casts stays in plain sight (no Shademeld, no woods cover), as after a blow. */
export const CAST_SEEN = 3;

/** The night is theirs: a Night Elm keeps its full sight after dark. */
export const nightEyed = (u: Unit) => u.faction === 'wild' && u.team !== NEUTRAL;

/**
 * Shademeld: after dark, a Night Elm on the ground who has stood still a moment is hidden anywhere, until it moves
 * or strikes (a blow sets `revealUntil`, which `concealed` reads). An uprooted ancient or a bear is too big to hide.
 */
export function shademeld(u: Unit) {
  return u.faction === 'wild' && u.team !== NEUTRAL && u.domain === 'land' && u.key !== 'ancient' && u.key !== 'bear' && u.game.phase === 'night' && u.game.time - u.stillAt >= SHADEMELD;
}

const FROM_SHADE = defineUsage({ id: 'shademeld.struck', about: 'blows struck from Shademeld', people: 'wild', after: 12, min: 1 });
const WOKEN = defineUsage({ id: 'wood.woken', about: 'times the Green Warden woke the wood', people: 'wild', unit: 'warden', after: 12, min: 0.25 });

/** A Night Elm about to strike: counted if the blow comes out of the shade (before it gives itself away). */
export function strikeFromShade(u: Unit) {
  if (u.game.time > u.revealUntil && shademeld(u)) count(u.game, u.team, FROM_SHADE);
}
