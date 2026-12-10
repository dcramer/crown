/**
 * The Fold Doors (docs/MAP-HOMAGES.md, the Vale's Warcraft II lean: the Way Gate). A pair of old stone arches, one on each
 * half, folded into each other: anything on the ground that stands at one, still, for a few seconds steps out of its
 * twin. Anyone may use either, a group follows as each of it waits its turn, and no order is needed but a move to it.
 * One that came through has to step away from the arch before it can go back.
 *
 * A map opts in with `map.doors`, a pair (mapgen.ts); Game.setup raises a `door` on each and the economy tick calls
 * `doorsTick`. All sim state, kept per game; the maps and sets are filled in spatial order, which every machine shares.
 */
import type { Game } from './Game';
import { NEUTRAL } from './defs';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import { TILE } from '../world/GameMap';
import { count, defineUsage } from './usage';

/** Seconds a unit stands at an arch before it goes through, and the tiles from it that count as at it. */
export const DOOR = { wait: 3, reach: 2.5 };
/** The burst a unit goes in and comes out with (HDR, as the ley's). */
const FOLD: [number, number, number] = [1.6, 1.2, 3.4];

const THROUGH = defineUsage({ id: 'doors.through', about: 'units a side sent through the Fold Doors', maps: ['vale'], feature: 'doors', after: 12, min: 1, scenario: 'doors' });

interface Doors {
  arches: Building[];
  /** When each unit standing still at an arch began to. */
  since: Map<Unit, number>;
  /** Units that came out of an arch and are still at it. */
  came: Set<Unit>;
}
const states = new WeakMap<Game, Doors>();
const atOne = new Set<Unit>();
const here: Unit[] = [];

export function raiseDoors(g: Game) {
  if (g.map.doors.length < 2) return;
  states.set(g, { arches: g.map.doors.map((d) => g.spawnBuilding('door', NEUTRAL, 'neutral', d.tx, d.tz, true)), since: new Map(), came: new Set() });
}

/** Each economy tick: whoever has stood still at an arch long enough steps out in front of its twin. */
export function doorsTick(g: Game) {
  const st = states.get(g);
  if (!st) return;
  st.arches.forEach((arch, i) => {
    const twin = st.arches[i ^ 1];
    // (gathered first: finding a way out asks the spatial grid again, over the list it lends)
    here.length = 0;
    for (const e of g.spatial.near(arch.cx, arch.cz, (arch.size / 2 + DOOR.reach + 1) * TILE))
      if (e instanceof Unit && !e.dead && !e.hidden && e.domain === 'land' && e.team !== NEUTRAL && arch.distTo(e.pos.x, e.pos.z) <= DOOR.reach * TILE) here.push(e);
    for (const e of here) {
      atOne.add(e);
      if (st.came.has(e)) continue;
      if (e.order.type !== 'idle') {
        st.since.delete(e);
        continue;
      }
      const t0 = st.since.get(e);
      if (t0 === undefined) st.since.set(e, g.time);
      // (the tick comes a second apart, give or take a rounding: three of them make the wait)
      else if (g.time - t0 >= DOOR.wait - 0.5) {
        const out = g.landNear(twin.cx, twin.cz + (twin.size / 2 + 1) * TILE, 3);
        if (!out) continue;
        g.fx.magicBurst(e.pos.clone().setY(e.pos.y + 0.5), FOLD, 12);
        e.pos.set(out.x, g.map.heightAt(out.x, out.z), out.z);
        // (standing anew: its leash and path start here)
        e.command({ type: 'idle' });
        g.fx.magicBurst(e.pos.clone().setY(e.pos.y + 0.5), FOLD, 12);
        st.since.delete(e);
        st.came.add(e);
        count(g, e.team, THROUGH);
      }
    }
  });
  // a unit that has left every arch may use one again
  for (const u of st.since.keys()) if (!atOne.has(u)) st.since.delete(u);
  for (const u of st.came) if (!atOne.has(u) && !nearTwin(st, u)) st.came.delete(u);
  atOne.clear();
}

/** Is a unit that just came through standing at an arch (it may not have been looked at, coming out of the one done first)? */
const nearTwin = (st: Doors, u: Unit) => st.arches.some((a) => a.distTo(u.pos.x, u.pos.z) <= DOOR.reach * TILE);
