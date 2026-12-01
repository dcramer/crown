/**
 * "The Sherds": six sides, 256×256 tiles, three-fold rotationally symmetric (many.ts). Two against two against two
 * by default (a pair to each shard), or three against three, or each for itself.
 *
 * - three shards of the old crust, each a broad mesa with two halls on it, its ramps facing its neighbours;
 * - between each pair of shards a canyon runs from the basin at the middle out to the rim, crossed by a stair;
 * - the basin holds the rich veins under lairs and the ruins; the canyon floors hold the villages.
 * Twist: the Slides (src/core/Slides.ts). Each canyon's stair is shut by rockfall in turn, so which shards
 * border each other changes as the match goes on.
 */
import type { GameMap } from './GameMap';
import { dcos, dsin } from '../core/dmath';
import { generateMany, type ManySpec, type P } from './many';

/** A point `r` tiles from the centre, `deg` degrees round from the south (sector 0's middle). */
const pol = (r: number, deg: number): P => {
  const a = Math.PI / 2 + (deg * Math.PI) / 180;
  return [128 + dcos(a) * r, 128 + dsin(a) * r];
};
/** Where each canyon's stair is (sector 0's is on its clockwise edge), and the stair's radius. */
export const STAIR = { at: pol(78, 60), r: 6 };

export const SHERDS: ManySpec = {
  k: 3,
  angle: Math.PI / 2,
  seats: [
    { hall: pol(96, -24), vein: pol(108, -30), ley: pol(86, -36) },
    { hall: pol(96, 24), vein: pol(108, 30), ley: pol(86, 36) },
  ],
  lakes: [],
  rivers: [],
  massifs: [
    [...pol(116, 0), 10, 7, 0], // between the two halls, at the back
  ],
  ridges: [
    // canyon walls under the mesa's flanks, toward each neighbour: the stair is the gap
    { pts: [pol(40, 60), pol(130, 60)], w: 3.4, pass: [STAIR.at], passR: STAIR.r },
  ],
  plateaus: [
    // the shard: a broad mesa, a ramp toward the basin and one toward each canyon
    { c: pol(96, 0), rx: 70, rz: 40, ramps: [pol(56, 0), pol(84, -44), pol(84, 44)] },
  ],
  marsh: [],
  roads: [
    // hall to hall across the shard
    [pol(94, -24), pol(88, 0), pol(94, 24)],
    // down to the basin
    [pol(88, 0), pol(56, 0), pol(30, 0)],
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
    [...pol(78, -8), 45000, 7], // on the shard, a natural shared by the pair
    [...pol(100, 48), 50000, 7], // down in the canyon, by the stair
    [...pol(30, 30), 62000, 6], // rich, in the basin
  ],
  villages: [pol(64, 60), pol(110, 64)],
  leys: [pol(42, -18)],
  lairs: [pol(36, 42)],
  ruins: [
    [...pol(52, 22), 0],
    [...pol(118, 56), 1],
    [...pol(22, -40), 2],
  ],
  drift: 4,
};

export function generateSherds(map: GameMap, seed: number, sides: number, layout: number) {
  generateMany(map, seed, sides, layout, SHERDS);
}
