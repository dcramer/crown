/**
 * A "seen by all" announcement (docs/factions/README.md, shared pieces): something every side must be
 * able to answer: the Second Bridge Company on the road, a Colossus raised, the Mouth's Hand coming
 * down. Every side gets the line (`textFor` words it per side), every minimap pings the place and the
 * ground flashes there; with `reveal` every side also sees the ground around it for that many seconds.
 *
 * The sight is sim state (Sites.sights, read by per-side vision in a lockstep match), so what a side
 * may target there is the same on every machine. The line, the ping and the flash are this machine's view.
 */
import * as THREE from 'three';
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
  color?: THREE.ColorRepresentation;
}

export function announce(g: Game, a: Announcement) {
  for (const t of g.teams()) {
    g.notify(t, a.textFor?.(t) ?? a.text, a.kind ?? 'warn');
    if (a.reveal) g.sites.sights.push({ team: t, x: a.x, z: a.z, r: a.r ?? 8, until: g.time + a.reveal });
  }
  g.alerts.push({ x: a.x, z: a.z, t: g.time });
  g.fx.ping(new THREE.Vector3(a.x, g.map.heightAt(a.x, a.z) + 0.2, a.z), a.color ?? 0xe0e8ff);
}

/** The same line to every side, pinged at (x,z). */
export function announceToAll(g: Game, text: string, x: number, z: number, color: THREE.ColorRepresentation = 0xe0e8ff) {
  announce(g, { x, z, text, color });
}
