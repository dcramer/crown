/**
 * Stray Flocks (docs/MAP-HOMAGES.md, the Moot's Age of Empires lean: the herdables). A few sheep graze out in the
 * field; the first side to bring a unit within a few tiles claims one, and it trots home to that side's nearest hall
 * on its own, where it pays once and is gone. A claimed sheep that a foe reaches with none of its owner's side beside
 * it changes hands, so a flock walking home unguarded is there to be rustled. The sheep stays the world's, not a
 * soldier: no one commands it, no one's army counts it, and it can still be pestered until it pops (Sheep.ts).
 *
 * A map opts in with `map.flocks` (moot.ts); Game.setup calls `raiseFlocks`, the economy tick `flocksTick`.
 * All sim state, kept per game in insertion order.
 */
import type { Game } from './Game';
import { NEUTRAL, type Side, type Team } from './defs';
import { Unit } from '../entities/Unit';
import { TILE, tc } from '../world/GameMap';
import { dhypot } from './dmath';
import { count, defineUsage } from './usage';

/** Gold a sheep pays at a hall, sheep to a flock, tiles from a unit that claim one, from a hall's edge that bring one home. */
export const FLOCK = { gold: 100, sheep: 3, claim: 3, home: 2 };

const PAID = defineUsage({ id: 'flocks.paid', about: 'stray sheep a side walked home to a hall', maps: ['moot', 'mire'], feature: 'flocks', after: 12, min: 1, scenario: 'flocks' });

const states = new WeakMap<Game, Map<Unit, Side>>();
const of = (g: Game) => states.get(g) ?? states.set(g, new Map()).get(g)!;

/** The side a stray sheep is walking home for (its ribbon's colour), or NEUTRAL. */
export const herder = (g: Game, u: Unit): Side => states.get(g)?.get(u) ?? NEUTRAL;

/** Each flock's sheep about its spot; the twins' offsets turned with them, so every seat finds its flock alike. */
export function raiseFlocks(g: Game) {
  const strays = of(g);
  g.map.flocks.forEach((f, i) => {
    const s = i % 2 ? -1 : 1;
    for (let k = 0; k < FLOCK.sheep; k++) {
      const dx = [0, 1.2, -1][k] * s,
        dz = [0, 0.8, 1.1][k] * s;
      strays.set(g.spawnUnit('critter', NEUTRAL, 'neutral', tc(f.tx) + dx * TILE, tc(f.tz) + dz * TILE, k * 2), NEUTRAL);
    }
  });
}

/** Each economy tick: sheep are claimed or rustled by who stands beside them, walk home, and pay there. */
export function flocksTick(g: Game) {
  const strays = states.get(g);
  if (!strays) return;
  for (const [u, owner] of strays) {
    if (u.dead) {
      strays.delete(u);
      continue;
    }
    // the nearest claimant beside it, and whether its own side stands guard
    let by: Unit | null = null,
      best = FLOCK.claim * TILE,
      guarded = false;
    for (const e of g.spatial.near(u.pos.x, u.pos.z, FLOCK.claim * TILE)) {
      if (!(e instanceof Unit) || e.dead || e.hidden || e.team === NEUTRAL || e.def.domain !== 'land') continue;
      const d = dhypot(e.pos.x - u.pos.x, e.pos.z - u.pos.z);
      if (d > FLOCK.claim * TILE) continue;
      if (owner !== NEUTRAL && g.allied(e.team, owner)) guarded = true;
      else if (d < best) (best = d), (by = e);
    }
    let side = owner;
    const turned = !!by && !guarded;
    if (by && turned) {
      side = by.team;
      strays.set(u, side);
      g.notify(side as Team, owner === NEUTRAL ? 'A stray sheep: it trots to your hall' : 'A stray sheep, rustled', 'good');
      if (owner !== NEUTRAL) g.notify(owner as Team, 'A stray sheep was rustled', 'warn');
    }
    if (side === NEUTRAL) continue;
    // home: the owner's nearest standing hall
    let hall = null,
      far = Infinity;
    for (const b of g.players[side as Team].buildings) {
      if (b.dead || !b.def.seat || !b.built) continue;
      const d = dhypot(b.cx - u.pos.x, b.cz - u.pos.z);
      if (d < far) (far = d), (hall = b);
    }
    if (!hall) continue;
    if (far <= (hall.size / 2 + FLOCK.home) * TILE) {
      g.players[side as Team].gold += FLOCK.gold;
      count(g, side as Team, PAID);
      g.notify(side as Team, `A stray sheep home: ${FLOCK.gold} gold`, 'good');
      strays.delete(u);
      g.vanish(u);
    } else if (turned || u.order.type === 'idle') u.command({ type: 'move', x: hall.cx, z: hall.cz + (hall.size / 2 + 1) * TILE });
  }
}
