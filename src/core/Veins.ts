/**
 * Gold veins run dry (docs/DESIGN-v2.md "Veins run dry"). A vein's gold sits on the neutral `goldmine` until a
 * works is raised on it, then on the `mineworks`, and back on the vein if the works is razed. Every gold a works
 * or a Thornwild grove pays is taken from it; a works that empties collapses and leaves a spent vein (a
 * `goldmine` holding nothing) that nothing can be raised on. Sim state only: no fog, no view.
 */
import type { Game } from './Game';
import type { Building } from '../entities/Building';
import type { GameMap } from '../world/GameMap';
import type { Stage } from '../pixel/mwBuildings';
import { NEUTRAL, VEIN, type Team } from './defs';
import { groveSite } from './Wild';
import { dhypot } from './dmath';

/** The gold each of the map's veins starts with (in `m.mines` order): a hall's own vein `home`, the rest by richness. */
export function veinGolds(m: GameMap): number[] {
  const home = new Set<number>();
  for (const s of m.starts) {
    let best = -1,
      bd = Infinity;
    m.mines.forEach((v, i) => {
      const d = dhypot(v.tx + 1.5 - (s.tx + 2), v.tz + 1.5 - (s.tz + 2));
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    if (best >= 0 && bd < 20) home.add(best);
  }
  return m.mines.map((v, i) => (home.has(i) ? VEIN.home : Math.round(v.gold * VEIN.scale)));
}

/** The gold a vein (or the works on it) holds, or null for anything that isn't one. */
export function veinGold(b: Building): number | null {
  return b.key === 'goldmine' || b.key === 'mineworks' ? Math.max(0, b.gold) : null;
}

/**
 * How a vein or its works looks (view only, src/pixel/mwBuildings.ts stages): thin from the moment its owner is
 * told it is running thin, spent when empty.
 */
export const veinLook = (gold: number): Stage => (gold <= 0 ? 'spent' : gold <= VEIN.warn ? 'thin' : 'built');

/** A vein that has been worked out. */
export const spent = (b: Building) => b.key === 'goldmine' && b.gold <= 0;

/** The store a gold-paying building draws on: a works its own vein, a grove the vein or works it feeds on. */
function storeOf(b: Building): Building | null {
  if (b.key === 'mineworks') return b;
  if (b.key === 'grove') {
    const s = groveSite(b.game, b.tx, b.tz);
    return s && (s.key === 'goldmine' || s.key === 'mineworks') ? s : null;
  }
  return null;
}

/**
 * Take `rate` gold a second for `step` seconds from what `b` draws on, and say what it really paid per second
 * (less once the vein runs low, nothing once it is spent). A works that empties collapses.
 */
export function drawGold(g: Game, b: Building, rate: number, step: number): number {
  if (rate <= 0) return 0;
  const s = storeOf(b);
  if (!s) return rate;
  if (s.gold <= 0) return 0;
  const before = s.gold;
  const take = Math.min(rate * step, before);
  s.gold = before - take;
  if (s.key === 'mineworks') {
    if (before > VEIN.warn && s.gold <= VEIN.warn) tell(g, s, `The ${s.name} is running thin: ${Math.round(s.gold)} gold left`, 'warn');
    if (s.gold <= 0) collapse(g, s);
  }
  return take / step;
}

/** A works worked out: its crew walk to the nearest works with room, it falls in, and a spent vein is left. */
function collapse(g: Game, works: Building) {
  const team = works.team as Team;
  const crew = g.players[team].units.filter((u) => !u.dead && u.inside === works);
  works.releaseCrew();
  works.wither();
  g.spawnBuilding('goldmine', NEUTRAL, 'crown', works.tx, works.tz, true).gold = 0;
  // places already promised to a worker on its way, so two don't walk to the last one
  const promised = new Map<Building, number>();
  let sent = 0;
  for (const u of crew) {
    let next: Building | null = null,
      bd = Infinity;
    for (const b of g.players[team].buildings) {
      if (b.key !== 'mineworks' || b.dead || !b.built || b.gold <= 0 || b.inside + (promised.get(b) ?? 0) >= (b.def.crew ?? 0)) continue;
      const d = b.distTo(u.pos.x, u.pos.z);
      if (d < bd) {
        bd = d;
        next = b;
      }
    }
    if (!next) continue;
    promised.set(next, (promised.get(next) ?? 0) + 1);
    u.command({ type: 'staff', target: next });
    sent++;
  }
  tell(g, works, sent ? `The ${works.name} is worked out: its crew go to the next works` : `The ${works.name} is worked out: raise works on a new vein`, 'bad');
}

/** The owner hears it, and (on this machine's own side) the minimap marks the spot. */
function tell(g: Game, b: Building, text: string, kind: 'warn' | 'bad') {
  g.notify(b.team as Team, text, kind);
  if (b.team === g.localTeam) g.alerts.push({ x: b.cx, z: b.cz, t: g.time });
}
