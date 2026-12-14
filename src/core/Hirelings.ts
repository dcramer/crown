/**
 * The Hireling Post (docs/MAP-HOMAGES.md, Hollowcrown's Warcraft III lean: the mercenary camp). A palisade at the foot
 * of each of the hill's ramps where the brood can be hired: any side with a soldier beside one may pay for a troll and
 * two wargs, who sign on there. Hirelings are scarce: once a side has hired, it waits a few minutes before it may again,
 * at any post. Hiring is the `hire` command.
 *
 * A map opts in with `map.posts` (hollowcrown.ts); Game.setup raises a `post` on each. All sim state, kept per game.
 */
import type { Game } from './Game';
import { NEUTRAL, type Cost, type Team } from './defs';
import type { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import { TILE } from '../world/GameMap';
import { count, defineUsage } from './usage';

/** What a band costs, who is in it, seconds before a side may hire again, and the tiles a soldier must stand within. */
export const HIRE: { cost: Cost; band: readonly ('troll' | 'warg')[]; again: number; reach: number } = { cost: { gold: 500, oil: 0 }, band: ['troll', 'warg', 'warg'], again: 150, reach: 4 };

const HIRED = defineUsage({ id: 'posts.hired', about: 'bands a side hired at the Hireling Posts', maps: ['crown'], feature: 'posts', after: 12, min: 1, scenario: 'hollowcrown' });

interface Posts {
  posts: Building[];
  /** When each side may hire again. */
  next: Map<Team, number>;
}
const states = new WeakMap<Game, Posts>();

export function raisePosts(g: Game) {
  if (!g.map.posts.length) return;
  states.set(g, { posts: g.map.posts.map((p) => g.spawnBuilding('post', NEUTRAL, 'neutral', p.tx, p.tz, true)), next: new Map() });
}

/** When a side may hire again (0: now). Reads only: the HUD calls it. */
export const hireAgainAt = (g: Game, team: Team) => states.get(g)?.next.get(team) ?? 0;

/** Why this side can't hire at this post now, or null; `cost` false leaves the price to the caller. Reads only. */
export function hireRefusal(g: Game, team: Team, b: Building, cost = true): string | null {
  if (!states.get(g)?.posts.includes(b)) return 'Nobody to hire here';
  const at = hireAgainAt(g, team);
  if (g.time < at) return `The hirelings are out: more in ${Math.ceil(at - g.time)} seconds`;
  const by = g.spatial.query(b.cx, b.cz, (b.size / 2 + HIRE.reach + 1) * TILE).some((e) => e instanceof Unit && !e.dead && !e.hidden && e.team === team && !e.isWorker && e.domain === 'land' && b.distTo(e.pos.x, e.pos.z) <= HIRE.reach * TILE);
  if (!by) return 'Bring a soldier beside the post to hire';
  if (cost && g.players[team].lacking(HIRE.cost)) return 'Not enough gold';
  return null;
}

/** The `hire` command: a troll and two wargs sign on at post `id` for this side. */
export function hire(g: Game, team: Team, id: number): string | null {
  const st = states.get(g);
  const b = st?.posts.find((p) => p.id === id);
  if (!st || !b) return null;
  const no = hireRefusal(g, team, b);
  if (no) return no;
  const p = g.players[team];
  p.spend(HIRE.cost);
  st.next.set(team, g.time + HIRE.again);
  for (const k of HIRE.band) {
    const at = g.landNear(b.cx, b.cz + (b.size / 2 + 1) * TILE, 3);
    if (!at) continue;
    const u = g.spawnUnit(k, team, p.faction, at.x, at.z);
    g.fx.poof(u.pos);
  }
  count(g, team, HIRED);
  g.sound.play('coin', b.pos);
  g.notify(team, 'A troll and two wargs sign on at the Hireling Post', 'good');
  return null;
}
