/**
 * "The Sherds": six sides, 256×256 tiles, three-fold rotationally symmetric (many.ts). Two against two against two
 * by default (a pair to each shard), or three against three, or each for itself.
 *
 * - three shards of the old crust, each a broad mesa with two halls on it, its ramps facing its neighbours;
 * - between each pair of shards a canyon runs from the basin at the middle out to the rim, crossed by a stair;
 * - the basin holds the rich veins under lairs and the ruins; the canyon floors hold the villages.
 * - a Watching Stone either side of each basin ramp's head (src/core/Stones.ts).
 * Twist: the Slides. Each canyon's stair is shut by rockfall in turn, four minutes each, so which shards border
 * each other changes as the match goes on (src/core/Shifts.ts, 'slide').
 */
import { Ground, type GameMap } from './GameMap';
import { dcos, dhypot, dsin } from '../core/dmath';
import { generateMany, type ManySpec, type P } from './many';

/** A point `r` tiles from the centre, `deg` degrees round from the south (sector 0's middle). */
const pol = (r: number, deg: number): P => {
  const a = Math.PI / 2 + (deg * Math.PI) / 180;
  return [128 + dcos(a) * r, 128 + dsin(a) * r];
};
/** Where each canyon's stair is (sector 0's is on its clockwise edge), and the stair's radius. */
const STAIR = { at: pol(78, 60), r: 6 };

const SHERDS: ManySpec = {
  k: 3,
  angle: Math.PI / 2,
  seats: [
    // the home ley stone on the canyon side: behind the hall, a neighbour reached it over the stair in about 140
    // tiles' walk, inside on some shards and outside on others; here every neighbour has it well within
    { hall: pol(96, -24), vein: pol(108, -30), ley: pol(104, -36) },
    { hall: pol(96, 24), vein: pol(108, 30), ley: pol(104, 36) },
  ],
  lakes: [],
  rivers: [],
  massifs: [
    [...pol(124, 0), 9, 6, 0], // between the two halls, at the back
  ],
  ridges: [
    // canyon walls under the mesa's flanks, toward each neighbour: the stair is the gap
    { pts: [pol(40, 60), pol(130, 60)], w: 3.4, pass: [STAIR.at], passR: STAIR.r },
  ],
  plateaus: [
    // the shard: a broad mesa, a ramp toward the basin and one toward each canyon
    { c: pol(96, 0), rx: 70, rz: 40, ramps: [pol(56, 0), pol(84, -44), pol(84, 44)], rampW: 6 },
  ],
  marsh: [],
  roads: [
    // hall to hall across the shard
    [pol(94, -24), pol(88, 0), pol(94, 24)],
    // down to the basin
    [pol(88, 0), pol(56, 0), pol(40, 0)],
    // out to each canyon's stair
    [pol(94, 24), pol(84, 44), pol(78, 60)],
    [pol(94, -24), pol(84, -44), pol(78, -60)],
  ],
  woods: [
    [...pol(104, 50), 8],
    [...pol(104, -50), 8],
    [...pol(122, 0), 12],
  ],
  hedges: [],
  clear: [[128, 128, 18]],
  wood: -0.12,
  rim: 128,
  mines: [
    [...pol(108, 0), 45000, 7], // on the shard, behind and between the halls: the pair's natural
    [...pol(100, -48), 50000, 7], // down in each canyon, by the stair
    [...pol(100, 48), 50000, 7],
    [...pol(28, 0), 62000, 6], // rich, in the basin below the shard
  ],
  // the rest in twin pairs, mirror images across the shard's middle line
  villages: [pol(70, -52), pol(70, 52)],
  // in the basin, near enough the middle that every hall has the far shards' within a 140-tile walk
  leys: [pol(34, -16), pol(34, 16)],
  lairs: [pol(17, 0)],
  ruins: [
    [...pol(60, -20), 0],
    [...pol(60, 20), 0],
    // up by the home vein, so a Company's stakes chain from the hall past it to the canyon's vein
    [...pol(112, -40), 1],
    [...pol(112, 40), 1],
    [...pol(34, -36), 2],
    [...pol(34, 36), 2],
  ],
  mirror: true,
  drift: 4,
  after(map, t) {
    // each canyon's stair: the gap in its wall, shut by rockfall in turn (Shifts 'slide')
    t.copies(STAIR.at).forEach(([sx, sz], k) => {
      const tiles: number[] = [];
      for (let z = Math.floor(sz - STAIR.r - 1); z <= sz + STAIR.r + 1; z++)
        for (let x = Math.floor(sx - STAIR.r - 1); x <= sx + STAIR.r + 1; x++) {
          const i = t.at(x, z);
          const g = map.ground[i];
          if (dhypot(x + 0.5 - sx, z + 0.5 - sz) > STAIR.r || (g !== Ground.Grass && g !== Ground.Dirt)) continue;
          map.ground[i] = Ground.Dirt;
          map.trees[i] = 0;
          tiles.push(i);
        }
      map.shifts.push({ kind: 'slide', tiles, phase: k });
    });
    // the StarCraft II homage (docs/MAP-HOMAGES.md): a Watching Stone either side of the basin ramp's head on each
    // shard's rim, a twin pair across the shard's middle line, each turned onto the nearest open mesa tile off the road
    for (const p of [[123.5, 187.5], [132.5, 187.5]] as P[])
      for (const [x, z] of t.copies(p)) {
        let best: P | null = null;
        for (let dz = -2; dz <= 2; dz++)
          for (let dx = -2; dx <= 2; dx++) {
            const tx = Math.floor(x) + dx,
              tz = Math.floor(z) + dz,
              i = t.at(tx, tz);
            if (map.level[i] !== 1 || map.trees[i] || map.road[i] || map.ground[i] !== Ground.Grass) continue;
            if (!best || dhypot(tx + 0.5 - x, tz + 0.5 - z) < dhypot(best[0] + 0.5 - x, best[1] + 0.5 - z)) best = [tx, tz];
          }
        if (best) map.stones.push({ tx: best[0], tz: best[1] });
      }
  },
};

export function generateSherds(map: GameMap, seed: number, sides: number, layout: number) {
  generateMany(map, seed, sides, layout, SHERDS);
}
