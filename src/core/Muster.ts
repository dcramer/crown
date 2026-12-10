/**
 * The Muster Stones (docs/MAP-HOMAGES.md, the Tithefields' Company of Heroes lean: victory points and the ticket bleed).
 * An optional win built into a map: each alliance starts with a store of Resolve, and once the harvest is in (the
 * Tithe Wall down) every alliance holding fewer stones than its foes bleeds Resolve by the difference. An alliance at
 * none is beaten. The usual win still stands.
 *
 * The stones are ruins by the rule (`capturable`): taken by standing beside one with nobody else there, held until a foe
 * takes it in turn (Sites.tendVillages). A map opts in with `map.musters` (tithefields.ts); Game.setup raises them.
 * All sim state, kept per game.
 */
import type { Game } from './Game';
import { NEUTRAL, type Team } from './defs';
import { TRUCE } from './Shifts';
import { count, defineUsage } from './usage';

/** Each alliance's Resolve, what a stone short of the foe bleeds a second, and when the bleeding starts (the truce's end). */
export const MUSTER = { resolve: 500, bleed: 0.6, from: TRUCE.ends, low: 150 };

const HELD = defineUsage({ id: 'muster.held', about: 'seconds a side holds a Muster Stone', maps: ['tithe'], feature: 'muster', after: 12, min: 60, scenario: 'muster' });

interface Muster {
  /** Each alliance's Resolve, by alliance id. */
  resolve: Map<number, number>;
  /** Alliances already told their Resolve runs low. */
  warned: Set<number>;
  /** How many stones each alliance held at the last tick. */
  held: Map<number, number>;
  begun: boolean;
}
const states = new WeakMap<Game, Muster>();

/** Every alliance's Resolve, or null when the map has no Muster. Reads only: the top bar calls it. */
export function resolveOf(g: Game): Map<number, number> | null {
  return states.get(g)?.resolve ?? null;
}

/** Is this alliance holding fewer stones than some foe (as of the last tick)? Reads only: the top bar calls it. */
export function shortOfStones(g: Game, alliance: number): boolean {
  const held = states.get(g)?.held;
  if (!held) return false;
  let most = 0;
  for (const n of held.values()) most = Math.max(most, n);
  return (held.get(alliance) ?? 0) < most;
}

export function raiseMusters(g: Game) {
  if (!g.map.musters.length) return;
  for (const s of g.map.musters) g.spawnBuilding('muster', NEUTRAL, 'neutral', s.tx, s.tz, true);
  const resolve = new Map<number, number>();
  for (const p of g.players) resolve.set(g.alliance[p.team], MUSTER.resolve);
  states.set(g, { resolve, warned: new Set(), held: new Map(), begun: false });
}

/** Each economy tick: from the truce's end, every alliance short of the most-held bleeds the difference; at none it is beaten. */
export function musterTick(g: Game, step: number) {
  const st = states.get(g);
  if (!st) return;
  const held = st.held;
  for (const p of g.players) held.set(g.alliance[p.team], 0);
  for (const p of g.players)
    for (const b of p.buildings)
      if (b.key === 'muster' && !b.dead) {
        held.set(g.alliance[p.team], held.get(g.alliance[p.team])! + 1);
        count(g, p.team, HELD, step);
      }
  if (g.time < MUSTER.from) return;
  if (!st.begun) {
    st.begun = true;
    for (const t of g.teams()) g.notify(t, 'The harvest is in: the Muster Stones count now. Hold more than the foe and its Resolve bleeds', 'info');
  }
  let most = 0;
  for (const n of held.values()) most = Math.max(most, n);
  for (const [a, n] of held) {
    const left = st.resolve.get(a);
    if (left === undefined || left <= 0 || n >= most) continue;
    const now = Math.max(0, left - (most - n) * MUSTER.bleed * step);
    st.resolve.set(a, now);
    const ours = g.players.filter((p) => g.alliance[p.team] === a && !p.defeated);
    if (now <= MUSTER.low && !st.warned.has(a)) {
      st.warned.add(a);
      for (const p of ours) g.notify(p.team as Team, 'Our Resolve runs low: take back the Muster Stones', 'bad');
    }
    if (now <= 0) for (const p of ours) p.defeated = true;
  }
}
