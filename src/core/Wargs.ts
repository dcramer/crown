/**
 * Hollowcrown's warg run (docs/MAPS.md): a pack of wargs runs laps of the low road round the hill, fighting whatever
 * it meets. There are two packs, starting from mirrored dens and running the same way round, so the road is alike
 * from either seat. A pack that is wiped out comes back from its den `RUN.back` seconds later.
 *
 * The road is `map.run` (duel.ts), a closed loop of tiles; the dens are its first tile and the one halfway round.
 */
import type { Game } from './Game';
import { Unit } from '../entities/Unit';
import { NEUTRAL } from './defs';
import { tc } from '../world/GameMap';
import { dhypot } from './dmath';
import { count, defineUsage } from './usage';

export const RUN = {
  /** When the first packs come out (game time), and how long a wiped-out pack takes to come back. */
  first: 150,
  back: 180,
  /** A pack: wargs, and a troll to lead it. */
  pack: ['troll', 'warg', 'warg', 'warg', 'warg'] as const,
};

interface Pack {
  den: number;
  units: Unit[];
  /** The waypoint the pack runs for, and when it comes back (0: it's out). */
  next: number;
  back: number;
}

/** Seconds a side's soldiers spend within 8 tiles of a running pack: the AI meets (or hunts) the warg run. */
const MET = defineUsage({ id: 'wargs.met', about: "seconds a side's soldiers are within 8 tiles of a warg pack on the run", maps: ['crown'], feature: 'wargs', after: 12, min: 30 });

export class Wargs {
  private packs: Pack[];

  constructor(private g: Game) {
    const n = g.map.run.length;
    this.packs = [0, n >> 1].map((den) => ({ den, units: [], next: den, back: RUN.first }));
  }

  /** Once a second (Sites.tick). */
  tick() {
    const g = this.g;
    const road = g.map.run;
    for (const p of this.packs) {
      p.units = p.units.filter((u) => !u.dead);
      if (!p.units.length) {
        if (!p.back) p.back = g.time + RUN.back;
        if (g.time < p.back) continue;
        this.release(p);
      }
      // the pack runs for its next waypoint; once its leader is there (or the pack is idle), the one after
      const lead = p.units[0];
      const w = road[p.next];
      const there = dhypot(lead.pos.x - tc(w.tx), lead.pos.z - tc(w.tz)) < 6;
      if (there || p.units.every((u) => u.order.type === 'idle')) {
        if (there) p.next = (p.next + 1) % road.length;
        const to = road[p.next];
        for (const u of p.units) u.command({ type: 'attackMove', x: tc(to.tx), z: tc(to.tz) });
      }
      // every side with a soldier near the pack this second
      const near = new Set<number>();
      for (const e of g.spatial.query(lead.pos.x, lead.pos.z, 18))
        if (e instanceof Unit && !e.dead && !e.isWorker && e.team !== NEUTRAL && dhypot(e.pos.x - lead.pos.x, e.pos.z - lead.pos.z) <= 16) near.add(e.team);
      for (const t of near) count(g, t, MET);
    }
  }

  private release(p: Pack) {
    const g = this.g;
    const d = g.map.run[p.den];
    p.back = 0;
    p.next = (p.den + 1) % g.map.run.length;
    p.units = RUN.pack.map((k, i) => {
      const s = g.landNear(tc(d.tx) + (i % 3) * 1.5, tc(d.tz) + Math.floor(i / 3) * 1.5, 4) ?? { x: tc(d.tx), z: tc(d.tz) };
      return g.spawnUnit(k, NEUTRAL, 'neutral', s.x, s.z);
    });
    for (const t of g.teams()) g.notify(t, 'Wargs are running the low road', 'warn');
  }
}
