/**
 * A "seen by all" announcement (shared; docs/factions/README.md): something so big every side hears
 * of it, the Second Bridge Company on the road, a Colossus raised, the Mouth's Hand. Every side gets
 * the line (`textFor` words it per side), every minimap pings the point, and with `reveal` every side
 * sees the ground around it for that many seconds.
 *
 * The sight is sim state (Sites.sights, read by per-side vision in a lockstep match), so what a side
 * may target there is the same on every machine. The ping and the line are this machine's view.
 */
import type { Team } from './defs';
import type { Game } from './Game';

export interface Announcement {
  /** The world point every side is shown. */
  x: number;
  z: number;
  text: string;
  /** Different words for some sides (the caller's own, say). */
  textFor?: (team: Team) => string;
  kind?: 'good' | 'bad' | 'warn' | 'info';
  /** Every side sees `r` tiles around the point for this many seconds. */
  reveal?: number;
  r?: number;
}

export function announce(g: Game, a: Announcement) {
  for (const t of g.teams()) {
    g.notify(t, a.textFor?.(t) ?? a.text, a.kind ?? 'warn');
    if (a.reveal) g.sites.sights.push({ team: t, x: a.x, z: a.z, r: a.r ?? 8, until: g.time + a.reveal });
  }
  g.alerts.push({ x: a.x, z: a.z, t: g.time });
  g.sound.play('horn');
}
