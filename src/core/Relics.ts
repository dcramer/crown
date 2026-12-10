/**
 * The Empire of Ages' relics (docs/factions/lionguard.md): a Monk who reaches a relic takes it up instead of its
 * one-off boon, and walks it to a Monastery, where it pays a little gold for good. A Monk who falls with one drops
 * it where he stood, and a razed Monastery spills what it held, for anyone's Monk (or anyone's boon) to take.
 * Any map an Empire side plays gets two mirrored relics at the start, so there is always something to fetch.
 *
 * All sim state, kept per game in insertion order.
 */
import type { Game } from './Game';
import type { Building } from '../entities/Building';
import type { Unit } from '../entities/Unit';
import { NEUTRAL, type Team } from './defs';
import { N, TILE, tc } from '../world/GameMap';
import { srand } from './rng';
import { dhypot } from './dmath';
import { count, defineUsage } from './usage';

/** Gold a second each housed relic pays; tiles from a Monastery a carrier must come to lay it down. */
export const RELIC = { gold: 0.75, reach: 2 };

const USE = {
  housed: defineUsage({ id: 'relics.housed', about: 'relics a Monk laid in a Monastery', people: 'crown', min: 0.5, after: 25 }),
};

interface State {
  carried: Map<Unit, true>;
  housed: Map<Building, number>;
}
const states = new WeakMap<Game, State>();
const of = (g: Game) => states.get(g) ?? states.set(g, { carried: new Map(), housed: new Map() }).get(g)!;

const isMonk = (u: Unit) => u.faction === 'crown' && u.key === 'caster' && u.team !== NEUTRAL;
export const carriesRelic = (g: Game, u: Unit) => states.get(g)?.carried.has(u) ?? false;
export const relicsAt = (g: Game, b: Building) => states.get(g)?.housed.get(b) ?? 0;

/** Two mirrored relics where an Empire side plays, away from every seat and reachable on foot from each. */
export function seedRelics(g: Game) {
  // (a map with Relic Shrines has its two mirrored relics on them already: Shrines.ts)
  if (!g.players.some((p) => p.faction === 'crown') || g.map.shrines.length) return;
  const m = g.map;
  const seats = g.players.flatMap((p) => p.buildings.filter((b) => !b.dead && b.def.seat));
  // (and a Monk can walk to it from every seat: woods can close off a buildable pocket)
  const walks = (tx: number, tz: number) =>
    seats.every((h) => {
      const path = g.landPath.find(h.cx, h.cz + h.size * TILE, tc(tx), tc(tz));
      const end = path[path.length - 1];
      return !!end && dhypot(end.x - tc(tx), end.z - tc(tz)) <= 2 * TILE;
    });
  const ok = (tx: number, tz: number) => m.buildable(tx, tz) && !seats.some((h) => dhypot(h.cx - tc(tx), h.cz - tc(tz)) < 40 * TILE);
  for (let tries = 0; tries < 80; tries++) {
    const tx = 8 + Math.floor(srand() * (N - 16)),
      tz = 8 + Math.floor(srand() * (N - 16));
    const mx = N - 1 - tx,
      mz = N - 1 - tz;
    if (!ok(tx, tz) || !ok(mx, mz) || dhypot(tx - mx, tz - mz) < 30 || !walks(tx, tz) || !walks(mx, mz)) continue;
    g.spawnBuilding('relic', NEUTRAL, 'neutral', tx, tz, true);
    g.spawnBuilding('relic', NEUTRAL, 'neutral', mx, mz, true);
    return;
  }
}

/** May this unit lift a relic? Where an Empire plays, only a Monk may: anyone else would spend it as a prize. */
export function canLift(g: Game, u: Unit) {
  return isMonk(u) || !g.players.some((p) => p.faction === 'crown');
}

/** A Monk takes the relic he reached (Sites' pickups call in first); anyone else gets its boon as before. */
export function takeRelic(g: Game, u: Unit) {
  if (!isMonk(u) || of(g).carried.has(u)) return false;
  of(g).carried.set(u, true);
  if (u.team === g.localTeam) g.notify(u.team as Team, 'A Monk has taken up a relic: bring it to a Monastery', 'good');
  return true;
}

function drop(g: Game, x: number, z: number) {
  g.spawnBuilding('relic', NEUTRAL, 'neutral', Math.floor(x / TILE), Math.floor(z / TILE), true);
}

/** Each economy tick: carriers beside their Monastery lay the relic down; the fallen and the razed drop theirs. */
export function relicsTick(g: Game) {
  const s = states.get(g);
  if (!s) return;
  for (const u of s.carried.keys()) {
    if (u.dead) {
      s.carried.delete(u);
      drop(g, u.pos.x, u.pos.z);
      continue;
    }
    for (const b of g.players[u.team as Team].buildings) {
      if (b.dead || !b.built || b.key !== 'arcane' || b.distTo(u.pos.x, u.pos.z) > RELIC.reach * TILE) continue;
      s.carried.delete(u);
      s.housed.set(b, (s.housed.get(b) ?? 0) + 1);
      count(g, u.team, USE.housed);
      if (u.team === g.localTeam) g.notify(u.team as Team, `A relic rests in the ${b.name}: ${RELIC.gold} gold a second, for good`, 'good');
      break;
    }
  }
  for (const [b, n] of s.housed) {
    if (!b.dead) continue;
    s.housed.delete(b);
    for (let i = 0; i < n; i++) drop(g, b.cx + (i - (n - 1) / 2) * 2 * TILE, b.cz + b.size * TILE);
  }
}

/** The gold a second a side's housed relics pay. */
export function relicIncome(g: Game, team: Team) {
  const s = states.get(g);
  if (!s?.housed.size) return 0;
  let n = 0;
  for (const [b, k] of s.housed) if (b.team === team && !b.dead) n += k;
  return n * RELIC.gold;
}

export function relicHash(g: Game) {
  const s = states.get(g);
  if (!s) return 0;
  let h = s.carried.size;
  for (const u of s.carried.keys()) h = Math.imul(h ^ u.id, 0x01000193);
  for (const [b, n] of s.housed) h = Math.imul(h ^ (b.id * 8 + n), 0x01000193);
  return h;
}
