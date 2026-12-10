/**
 * The Market Road (docs/MAP-HOMAGES.md, the Moot's Age of Empires lean: the trade route). Each side's half has two
 * market villages, its west hall's field village and the south hall's. While one alliance holds both, a Tribute Cart
 * runs between them, and each time it reaches one it pays that market's holder for the road it walked: the farther
 * apart the markets, the more a trip pays. A cart is a wagon like a village's tribute, raidable on the road; a lost one
 * is sent again after a while. If the markets stop being one alliance's, the cart is called off.
 *
 * A map opts in with `map.markets` (moot.ts); the economy tick calls `marketsTick`, and Sites leaves the carts alone.
 * All sim state, kept per game in insertion order.
 */
import type { Game } from './Game';
import { NEUTRAL, type Team } from './defs';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import { TILE, tc } from '../world/GameMap';
import { dhypot } from './dmath';
import { Vec3 } from './vec';
import { count, defineUsage } from './usage';

/** Gold a trip pays for each tile between the markets, tiles from a market a cart must come, and seconds to replace a lost one. */
export const MARKET = { rate: 5, reach: 3, again: 30 };

const PAID = defineUsage({ id: 'market.gold', about: 'gold a side took from Market Road trips', maps: ['moot'], feature: 'market', after: 12, min: 200, scenario: 'market' });

interface Road {
  cart: Unit | null;
  /** The end it walks to: 0 the first market, 1 the second. */
  to: 0 | 1;
  wait: number;
}
const states = new WeakMap<Game, Road[]>();

/** Is this one of a Market Road's carts (Sites sends every other wagon to a hall)? */
export const isCart = (g: Game, u: Unit) => states.get(g)?.some((r) => r.cart === u) ?? false;

/** Is this village one of a Market Road's markets (its stalls are drawn)? */
export const isMarket = (g: Game, b: Building) => g.map.markets.some((m) => m.some((v) => v.tx === b.tx && v.tz === b.tz));

/** The village standing on a market's spot (a captured village is raised anew, so it is found each time). */
function villageAt(g: Game, tx: number, tz: number): Building | null {
  for (const e of g.spatial.near(tc(tx) + TILE, tc(tz) + TILE, 2 * TILE)) if (e instanceof Building && !e.dead && e.key === 'village' && e.tx === tx && e.tz === tz) return e;
  return null;
}

/** Each economy tick: carts run, pay and turn on every road whose two markets one alliance holds. */
export function marketsTick(g: Game, step: number) {
  const roads = g.map.markets;
  if (!roads.length) return;
  let st = states.get(g);
  if (!st) states.set(g, (st = roads.map((): Road => ({ cart: null, to: 1, wait: 0 }))));
  roads.forEach((ends, i) => {
    const r = st![i];
    const [a, b] = ends.map((v) => villageAt(g, v.tx, v.tz));
    const held = !!a && !!b && a.team !== NEUTRAL && b.team !== NEUTRAL && g.allied(a.team, b.team);
    if (r.cart?.dead) (r.cart = null), (r.wait = MARKET.again);
    if (!held) {
      if (r.cart) g.vanish(r.cart);
      r.cart = null;
      return;
    }
    if (!r.cart) {
      if ((r.wait -= step) > 0) return;
      const team = a!.team as Team;
      const at = g.freeTileNear(a!, 'land', new Vec3(b!.cx, 0, b!.cz));
      if (!at) return;
      r.cart = g.spawnUnit('wagon', team, g.players[team].faction, at.x, at.z);
      r.to = 1;
      r.cart.command({ type: 'move', x: b!.cx, z: b!.cz });
      return;
    }
    const end = r.to ? b! : a!;
    if (end.distTo(r.cart.pos.x, r.cart.pos.z) <= MARKET.reach * TILE) {
      const team = end.team as Team;
      const gold = (dhypot(a!.cx - b!.cx, a!.cz - b!.cz) / TILE) * MARKET.rate;
      g.players[team].gold += gold;
      g.players[team].stats.gold += gold;
      count(g, team, PAID, gold);
      if (team === g.localTeam) g.fx.floatText(r.cart.pos.clone().setY(1.5), `+${Math.round(gold)}`, '#ffe58a');
      r.to = r.to ? 0 : 1;
      const next = r.to ? b! : a!;
      r.cart.command({ type: 'move', x: next.cx, z: next.cz });
    } else if (r.cart.order.type === 'idle') r.cart.command({ type: 'move', x: end.cx, z: end.cz });
  });
}
