/**
 * The determinism check's staged game for the Winterfold's Hoarmere (src/core/Shifts.ts): just before nightfall a
 * band of each side waits on its own shore; the mere freezes, both bands cross and fight on the ice, and the clock
 * is put on to the end of dawn so the ice goes with soldiers on it, who are hauled out at the shore. Played once as
 * each side; anything the sim decides from this machine's view shows up as a mismatch.
 */
import type { Game } from './core/Game';
import { moveCmd } from './core/Commands';
import { N, tc } from './world/GameMap';
import type { Team } from './core/defs';
import { DAY } from './core/Weather';
import { dhypot } from './core/dmath';

/** The mere's middle, and a shore point for each side (toward its hall), in world units. */
function shores(g: Game) {
  let sx = 0,
    sz = 0;
  const ice = g.map.shifts.find((s) => s.kind === 'mere')?.tiles ?? [];
  for (const i of ice) {
    sx += i % N;
    sz += (i / N) | 0;
  }
  const n = Math.max(1, ice.length);
  const c = { x: tc(Math.round(sx / n)), z: tc(Math.round(sz / n)) };
  return {
    c,
    side: ([0, 1] as Team[]).map((t) => {
      const s = g.map.starts[t];
      const dx = tc(s.tx) - c.x,
        dz = tc(s.tz) - c.z,
        d = dhypot(dx, dz);
      // 22 tiles out from the middle: past the shallows
      return { x: c.x + (dx / d) * 44, z: c.z + (dz / d) * 44 };
    }),
  };
}

export function stageMere(g: Game) {
  g.time = DAY.day + DAY.dusk - 5; // five seconds before nightfall
  const { side } = shores(g);
  for (const t of [0, 1] as Team[])
    for (let i = 0; i < 8; i++) {
      const p = g.landNear(side[t].x + ((i % 4) - 1.5) * 2, side[t].z + Math.floor(i / 4) * 2, 4);
      if (p) g.spawnUnit(i % 3 ? 'melee' : 'ranged', t, g.players[t].faction, p.x, p.z);
    }
}

export function driveMere(g: Game) {
  const f = g.frameNo;
  // the ice holds: each band marches for the other shore
  if (f === 10 * 60) {
    const { side } = shores(g);
    for (const t of [0, 1] as Team[]) {
      const far = side[1 - t];
      g.apply(t, moveCmd(g.players[t].units.filter((u) => !u.dead && !u.isWorker), far.x, far.z, 'attackMove'));
    }
  }
  // the fight is on the ice: put the clock on to just before full light
  if (f === 22 * 60) g.time = DAY.day + DAY.dusk + DAY.night + DAY.dawn - 3;
}
