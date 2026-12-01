/**
 * "The Tithefields": four against four, north against south, 256×256 tiles, 180° rotationally symmetric (many.ts).
 *
 * Layout (the south team; the north is the same turned about):
 * - four halls along the back: two pockets in the middle on low ground, a flank at each end on a plateau;
 * - a team road behind a front ridge that runs the map's width, cut by three gates the team shares;
 * - past the gates, the tithe fields: open harvest ground split by hedgerows, villages, the flank veins under lairs;
 * - the Tithe Barn hill at the very middle, a rich vein on each team's face of it.
 * Twist: the Harvest Peace. The Tithe Wall closes the middle until the harvest is in, seven minutes, then comes
 * down for good (src/core/Shifts.ts, 'truce'). Flyers were never party to it.
 */
import { Ground, N, type GameMap } from './GameMap';
import { generateMany, type ManySpec } from './many';

export const TITHEFIELDS: ManySpec = {
  k: 2,
  angle: Math.PI / 2,
  seats: [
    // pockets first, so a smaller match keeps the middle
    { hall: [98, 216], vein: [88, 228], ley: [112, 226] },
    { hall: [158, 216], vein: [168, 228], ley: [144, 226] },
    { hall: [34, 202], vein: [22, 214], ley: [20, 190] },
    { hall: [222, 202], vein: [234, 214], ley: [236, 190] },
  ],
  lakes: [
    [128, 236, 6], // the millpond between the pockets' backs
  ],
  rivers: [],
  massifs: [
    [66, 240, 10, 7, 0.3], // between the west flank and pocket, at the back
    [190, 240, 10, 7, -0.3],
  ],
  ridges: [
    // the team front: the map's width, three gates
    { pts: [[0, 166], [256, 166]], w: 3.2, pass: [[64, 166], [128, 166], [192, 166]], passR: 5.5 },
  ],
  plateaus: [
    { c: [34, 206], rx: 24, rz: 19, ramps: [[58, 200], [44, 188]] },
    { c: [222, 206], rx: 24, rz: 19, ramps: [[198, 200], [212, 188]] },
    // the Tithe Barn hill: the north team's half meets this one at the middle
    { c: [128, 133], rx: 18, rz: 11, ramps: [[128, 144.5], [110.5, 136]] },
  ],
  marsh: [[128, 228, 9]],
  roads: [
    // the team road, hall to hall
    [[34, 198], [66, 202], [98, 210], [128, 212], [158, 210], [190, 202], [222, 198]],
    // through the three gates into the fields
    [[98, 210], [64, 174], [64, 140]],
    [[128, 212], [128, 172], [128, 150]],
    [[158, 210], [192, 174], [192, 140]],
  ],
  woods: [
    [66, 226, 10],
    [190, 226, 10],
    [8, 232, 16],
    [248, 232, 16],
    [96, 186, 6],
    [160, 186, 6],
  ],
  hedges: [
    // field boundaries in the middle: north–south runs, each with a gap halfway
    { pts: [[96, 132], [96, 162]], w: 1.2, gaps: [[96, 148]] },
    { pts: [[160, 132], [160, 162]], w: 1.2, gaps: [[160, 148]] },
    { pts: [[32, 132], [32, 160]], w: 1.2, gaps: [[32, 146]] },
    { pts: [[224, 132], [224, 160]], w: 1.2, gaps: [[224, 146]] },
    // and east–west across the outer fields
    { pts: [[4, 150], [26, 150]], w: 1.1, gaps: [] },
    { pts: [[230, 150], [252, 150]], w: 1.1, gaps: [] },
  ],
  clear: [
    [128, 196, 10], // the crossroads behind the centre gate
  ],
  wood: -0.2,
  mines: [
    // naturals, short of the front
    [114, 186, 45000, 7],
    [142, 186, 45000, 7],
    [24, 176, 45000, 7],
    [232, 176, 45000, 7],
    // the fields: flank veins under lairs, and a rich vein on the hill
    [14, 140, 55000, 7],
    [242, 140, 55000, 7],
    [140, 136, 60000, 6],
  ],
  villages: [
    [128, 186], // the team's own, behind the centre gate
    [64, 148],
    [192, 148],
    [48, 132],
  ],
  leys: [
    [176, 140], // contested, in the east fields
  ],
  lairs: [
    [118, 138], // on the hill, by its vein
    [22, 132],
    [234, 150],
  ],
  ruins: [
    [80, 136, 0],
    [208, 158, 1],
    [112, 156, 2],
  ],
  drift: 5,
  after(map, t) {
    // the Tithe Wall: six rows of rock right across the middle, rubble once the harvest is in (Shifts 'truce')
    const tiles: number[] = [];
    for (let z = N / 2 - 3; z < N / 2 + 3; z++)
      for (let x = 1; x < N - 1; x++) {
        const i = t.at(x, z);
        const g = map.ground[i];
        if (g === Ground.Water || g === Ground.Shallow || g === Ground.Cliff) continue;
        map.ground[i] = Ground.Rock;
        map.trees[i] = 0;
        map.road[i] = 0;
        tiles.push(i);
      }
    map.shifts.push({ kind: 'truce', tiles });
  },
};

export function generateTithefields(map: GameMap, seed: number, sides: number, layout: number) {
  generateMany(map, seed, sides, layout, TITHEFIELDS);
}
