/**
 * A "seen by all" announcement (docs/factions/README.md, shared pieces): every side is told, and the place
 * is pinged on every side's minimap and on the ground. For things everyone must be able to answer: the
 * Mouth's Hand coming down, a Colossus, a call-in. It changes nothing in the sim.
 */
import * as THREE from 'three';
import type { Game } from './Game';

export function announceToAll(g: Game, text: string, x: number, z: number, color: THREE.ColorRepresentation = 0xe0e8ff) {
  for (const t of g.teams()) g.notify(t, text, 'warn');
  g.alerts.push({ x, z, t: g.time });
  g.fx.ping(new THREE.Vector3(x, g.map.heightAt(x, z) + 0.2, z), color);
}
