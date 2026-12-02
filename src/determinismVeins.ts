/**
 * The determinism check's staged game for veins running dry (src/core/Veins.ts): each side's home works holds
 * little, so both run dry within the first minute. The Lionguard have a second works for the crew to walk to.
 * A Thornwild grove drinks from the same vein as the Thornwild works. Then the Lionguard's second works is razed
 * mid-draw, and its vein comes back holding what was left. Played once as each side.
 */
import type { Game } from './core/Game';
import { orderCmd } from './core/Commands';
import { Building } from './entities/Building';
import { isSeat, type Team } from './core/defs';

const worksOf = (g: Game, t: Team) => g.players[t].buildings.filter((b) => b.key === 'mineworks' && !b.dead);

export const veinStage = {
  setup(g: Game) {
    for (const t of [0, 1] as Team[]) for (const w of worksOf(g, t)) w.gold = t ? 900 : 500;
    // a second works for the Lionguard, on the next vein out
    const hall = g.players[0].buildings.find((b) => isSeat(b.key));
    if (!hall) return;
    const vein = g.entities
      .filter((e): e is Building => e instanceof Building && e.key === 'goldmine' && !e.dead && e.gold > 0)
      .sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz))[0];
    if (vein) {
      const w = g.startConstruction('mineworks', 0, vein.tx, vein.tz);
      w.progress = 1;
      w.finish();
      w.hp = w.maxHp;
    }
    // a grove beside the Thornwild works
    const home = worksOf(g, 1)[0];
    if (!home) return;
    for (let r = 3; r < 8; r++)
      for (let dz = -r; dz <= r; dz++)
        for (const dx of [-r, r])
          if (g.canPlace(1, 'grove', home.tx + dx, home.tz + dz)) return void g.spawnBuilding('grove', 1, 'wild', home.tx + dx, home.tz + dz, true);
  },
  drive(g: Game) {
    // every idle worker goes to staff its side's nearest works
    if (g.frameNo === 60)
      for (const t of [0, 1] as Team[]) {
        const w = worksOf(g, t)[0];
        const idle = g.players[t].units.filter((u) => !u.dead && u.isWorker && !u.inside);
        if (w && idle.length) g.apply(t, orderCmd(idle, { type: 'staff', target: w }));
      }
    // the second works falls with gold still in it
    if (g.frameNo === 90 * 60) {
      const w = worksOf(g, 0).find((b) => b.gold > 0);
      w?.damage(w.hp + 1, null);
    }
  },
};
