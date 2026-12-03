/**
 * The Empire of Ages' Wonder (docs/factions/lionguard.md): raised in the Imperious Age by every Villein it can
 * spare, announced to every side when it is laid out and again when it stands. A standing Wonder starts a
 * countdown every side can see; if it still stands at the end, its side's alliance wins. Razing it stops the clock.
 */
import type { Game } from './Game';
import type { Building } from '../entities/Building';
import { announce } from './announce';
import { count, defineUsage } from './usage';
import { TILE } from '../world/GameMap';

/** Seconds a finished Wonder must stand to win (`wide`: with more than two sides); Villeins raising it at once. */
export const WONDER = { hold: 300, wide: 480, crew: 4 };

/** How long this game's Wonder must stand. */
export const wonderHold = (g: Game) => (g.players.length > 2 ? WONDER.wide : WONDER.hold);

const USE = {
  laid: defineUsage({ id: 'wonder.laid', about: 'Wonders laid out', people: 'crown', min: 0.5, after: 7, scenario: 'imperious' }),
};

/** Each game's standing Wonders and when each was finished, in the order they stood. */
const stood = new WeakMap<Game, Map<Building, number>>();
const of = (g: Game) => stood.get(g) ?? stood.set(g, new Map()).get(g)!;

/** May this side lay out a Wonder? One at a time, rising or standing. */
export function wonderAllowed(g: Game, team: number) {
  return !g.players[team].buildings.some((b) => !b.dead && b.key === 'wonder');
}

export function wonderLaid(b: Building) {
  count(b.game, b.team, USE.laid);
  announce(b.game, { x: b.cx, z: b.cz, text: 'The Empire of Ages is raising a Wonder', textFor: (t) => (b.game.allied(t, b.team) ? 'A Wonder is laid out: put every Villein you can spare on it' : 'The Empire of Ages is raising a Wonder'), kind: 'warn', reveal: 20, r: 8 });
}

/** Finished: the countdown starts, and every side hears it. */
export function wonderStood(b: Building) {
  const g = b.game;
  of(g).set(b, g.time);
  if (g.isVisible(b)) g.fx.wonderStands({ x: b.cx, y: b.baseY, z: b.cz }, (b.size * TILE) / 2);
  const m = wonderHold(g) / 60;
  announce(g, { x: b.cx, z: b.cz, text: `A Wonder stands. Raze it within ${m} minutes, or the Empire of Ages wins`, textFor: (t) => (g.allied(t, b.team) ? `Our Wonder stands. Hold it ${m} minutes and the war is ours` : `A Wonder stands. Raze it within ${m} minutes, or the Empire of Ages wins`), kind: 'warn', reveal: wonderHold(g), r: 8 });
}

/** The alliance whose Wonder has stood its time, or null. A razed one drops out (and every side hears it). */
export function wonderWinner(g: Game): number | null {
  const m = stood.get(g);
  if (!m?.size) return null;
  for (const [b, at] of m) {
    if (b.dead) {
      m.delete(b);
      announce(g, { x: b.cx, z: b.cz, text: 'The Wonder has fallen', kind: 'info' });
      continue;
    }
    if (g.time - at >= wonderHold(g)) return g.alliance[b.team];
  }
  return null;
}

/** The countdowns running now, soonest first, for the top bar. */
export function wonderClocks(g: Game): { team: number; left: number }[] {
  const out: { team: number; left: number }[] = [];
  for (const [b, at] of stood.get(g) ?? []) if (!b.dead) out.push({ team: b.team, left: Math.max(0, wonderHold(g) - (g.time - at)) });
  return out.sort((a, b) => a.left - b.left);
}

export function wonderHash(g: Game) {
  let h = 0;
  for (const [b, at] of stood.get(g) ?? []) h = Math.imul(h ^ (b.id * 31 + Math.round(at * 10)), 0x01000193);
  return h;
}
