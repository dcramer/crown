/**
 * Relic Shrines (docs/MAP-HOMAGES.md, the Moot's Age of Empires lean): a plinth with a relic on it from the start. A
 * side with a unit beside it, and no foe beside it, holds it, as a Watching Stone is held (Stones.ts), and while its
 * relic rests there the holder's units nearby see a tenth farther. An Empire's Monk who comes to it lifts the relic
 * and walks it home for its gold (Relics.ts); the shrine stands bare after, and holding it gives nothing.
 *
 * A map opts in with `map.shrines` (moot.ts); Game.setup raises a `shrine` on each.
 */
import type { Game } from './Game';
import { NEUTRAL, type Team } from './defs';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import { TILE } from '../world/GameMap';
import { takeRelic } from './Relics';
import { count, defineUsage } from './usage';

/** Tiles from the plinth a unit must stand to hold it; how far round it the holder's units see farther, and by how much. */
export const SHRINE = { reach: 2, aura: 12, sight: 1.1 };

const HELD = defineUsage({ id: 'shrines.held', about: 'seconds a side holds a Relic Shrine with its relic on it', maps: ['moot', 'ring'], feature: 'shrines', after: 12, min: 60, scenario: 'shrines' });

export class Shrines {
  readonly shrines: Building[];
  private held = new Map<Building, Team>();
  private bare = new Set<Building>();
  /** The units that see farther until the next tick. */
  private blessed = new Set<Unit>();

  constructor(private g: Game) {
    this.shrines = g.entities.filter((e): e is Building => e instanceof Building && e.key === 'shrine');
  }

  /** Who holds this shrine now (null: nobody, or it is contested). */
  holder(b: Building): Team | null {
    return this.held.get(b) ?? null;
  }

  /** Is its relic still on it? */
  full(b: Building): boolean {
    return !this.bare.has(b);
  }

  /** How much farther this unit sees for a held shrine's relic. */
  sees(u: Unit): number {
    return this.blessed.has(u) ? SHRINE.sight : 1;
  }

  /** Once a second (Sites.tick): who stands at each shrine, a Monk lifting its relic, and who sees farther until the next. */
  tick() {
    const g = this.g;
    this.blessed.clear();
    for (const b of this.shrines) {
      let who: Team | null = null,
        contested = false;
      for (const e of g.spatial.query(b.cx, b.cz, SHRINE.reach * TILE + b.size * TILE)) {
        if (!(e instanceof Unit) || e.dead || e.hidden || e.team === NEUTRAL || e.key === 'wagon') continue;
        if (b.distTo(e.pos.x, e.pos.z) > SHRINE.reach * TILE) continue;
        if (this.full(b) && takeRelic(g, e)) this.bare.add(b);
        if (who === null) who = e.team as Team;
        else if (!g.allied(who, e.team)) contested = true;
      }
      if (contested || who === null) {
        this.held.delete(b);
        continue;
      }
      this.held.set(b, who);
      if (!this.full(b)) continue;
      count(g, who, HELD);
      for (const e of g.spatial.query(b.cx, b.cz, SHRINE.aura * TILE))
        if (e instanceof Unit && !e.dead && g.allied(e.team, who) && b.distTo(e.pos.x, e.pos.z) <= SHRINE.aura * TILE) this.blessed.add(e);
    }
  }
}
