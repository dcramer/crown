/** Clicking the same sheep over and over (src/core/Sheep.ts): the tenth click inside four seconds sends `pester`. */
import type { Game } from '../core/Game';
import type { Entity } from '../entities/Entity';
import { Unit } from '../entities/Unit';

const CLICKS = 10;
const WITHIN = 4000;
let last: { id: number; times: number[] } = { id: -1, times: [] };

export function pesterClick(g: Game, e: Entity) {
  if (!(e instanceof Unit) || e.key !== 'critter') return;
  const now = performance.now();
  if (last.id !== e.id) last = { id: e.id, times: [] };
  last.times = last.times.filter((t) => now - t < WITHIN);
  last.times.push(now);
  if (last.times.length < CLICKS) return;
  last = { id: -1, times: [] };
  g.issue({ k: 'pester', s: e.id });
}
