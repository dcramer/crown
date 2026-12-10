/**
 * The Winterfold's Watching Stones (docs/MAP-HOMAGES.md §6): a menhir in each gate of the Rimewall; the Sherds stand
 * a pair on each shard's rim. A side with a
 * unit beside one, and no foe beside it, sees far round it; with foes there too, nobody holds it. There is no
 * capture time: the stone answers to whoever stands there now. A holder flies its colour on the stone for all who
 * see it (render/Looks.ts), so a hidden holder (in Shademeld, burrowed) holds it but gives itself away.
 *
 * A map opts in with `map.stones` (winterfold.ts, sherds.ts); Game.setup raises a `watchstone` on each.
 */
import type { Game } from './Game';
import { NEUTRAL, type Team } from './defs';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import { TILE } from '../world/GameMap';
import { count, defineUsage } from './usage';

/** Tiles from the stone a unit must stand to hold it, and the sight in tiles its holder gets round it. */
export const STONE = { reach: 2, sight: 14 };

const HELD = defineUsage({ id: 'stones.held', about: 'seconds a side holds a Watching Stone', maps: ['winter', 'sherds'], feature: 'stones', after: 12, min: 200, scenario: 'winter' });

export class Stones {
  readonly stones: Building[];
  private held = new Map<Building, Team>();

  constructor(private g: Game) {
    this.stones = g.entities.filter((e): e is Building => e instanceof Building && e.key === 'watchstone');
  }

  /** Who holds this stone now (null: nobody, or it is contested). */
  holder(b: Building): Team | null {
    return this.held.get(b) ?? null;
  }

  /** Once a second (Sites.tick): who stands at each stone, and sight round it for its holder until the next. */
  tick() {
    const g = this.g;
    for (const b of this.stones) {
      let who: Team | null = null,
        contested = false;
      for (const e of g.spatial.query(b.cx, b.cz, STONE.reach * TILE + TILE)) {
        if (!(e instanceof Unit) || e.dead || e.hidden || e.team === NEUTRAL || e.key === 'wagon') continue;
        if (b.distTo(e.pos.x, e.pos.z) > STONE.reach * TILE) continue;
        if (who === null) who = e.team as Team;
        else if (!g.allied(who, e.team)) contested = true;
      }
      if (contested) who = null;
      if (who === null) {
        this.held.delete(b);
        continue;
      }
      this.held.set(b, who);
      g.sites.sights.push({ team: who, x: b.cx, z: b.cz, r: STONE.sight, until: g.time + 1.05 });
      count(g, who, HELD);
    }
  }
}
