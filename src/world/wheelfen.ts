/**
 * "The Wheelfen": four against four from the corners, 256×256 tiles, four-fold rotationally symmetric (many.ts).
 *
 * Layout (the south-west corner; the others are it turned a quarter at a time):
 * - two halls to a corner, one under each river arm; allies hold opposite corners, so a team is split by the fen;
 * - four rivers run from a mere at the heart to the middle of each edge and quarter the map, each crossed by a
 *   bridge near the edge and a ford halfway in, so the corners next to yours are the foe's;
 * - marsh along the rivers and round the mere, a rich vein under a lair on each corner's shore of it.
 * Twist: the Wellwrights' Wheel. A water-wheel on a pier in the mere still drives their sluices: at each bell it
 * drains one causeway across the mere and floods the other, so it joins one pair of opposite corners at a time
 * (src/core/Shifts.ts, 'sluice').
 */
import { Ground, type GameMap } from './GameMap';
import { generateMany, type ManySpec } from './many';

/** The mere's radius, the pier's at its heart, and the Wheel's half-width (tiles). */
export const WHEEL = { mere: 25, pier: 4, half: 1.6 };

export const WHEELFEN: ManySpec = {
  k: 4,
  angle: (Math.PI * 3) / 4,
  // corners in seat order: south-west and north-east are one team, north-west and south-east the other
  order: [0, 2, 1, 3],
  seats: [
    { hall: [34, 172], vein: [20, 182], ley: [46, 186] },
    { hall: [84, 222], vein: [74, 236], ley: [70, 210] },
  ],
  lakes: [[128, 128, WHEEL.mere]],
  rivers: [
    // the south arm, mere to edge (its turns are the west, north and east arms)
    { pts: [[128, 150], [124, 170], [131, 192], [126, 214], [128, 262]], w: 3.6, bridges: [[126.6, 230]], fords: [[127.2, 180]] },
  ],
  massifs: [
    [14, 244, 16, 12, 0.8], // the corner behind both halls
  ],
  ridges: [],
  plateaus: [],
  marsh: [
    [100, 160, 10],
    [58, 196, 6],
  ],
  riverMarsh: true,
  roads: [
    // hall to hall, round the corner
    [[34, 176], [50, 204], [80, 218]],
    // each hall to the crossings on its arm
    [[38, 168], [44, 146], [38, 136]],
    [[88, 218], [110, 222], [118, 228]],
    // and down to the Wheel's landing
    [[50, 204], [80, 180], [104, 152]],
  ],
  woods: [
    [8, 210, 12],
    [46, 250, 12],
    [62, 168, 7],
    [100, 196, 6],
  ],
  hedges: [],
  clear: [[104, 152, 7]],
  wood: -0.06,
  mines: [
    [38, 214, 45000, 7], // shared natural, in the corner between the halls
    [72, 140, 50000, 7], // by the west ford
    [114, 196, 50000, 7], // by the south ford
    [88, 166, 62000, 6], // rich, on the mere's shore
  ],
  villages: [
    [16, 140], // by the west bridge
    [112, 242], // by the south bridge
    [62, 186], // between the halls
  ],
  leys: [
    [96, 146], // contested, on the shore by the landing
  ],
  lairs: [
    [80, 158], // by the rich vein
  ],
  ruins: [
    [52, 138, 0],
    [116, 208, 1],
    [70, 168, 2],
  ],
  drift: 4,
  after(map, t) {
    // the pier at the heart, and the two causeways across the mere on the diagonals, flooded until the first bell
    // (Shifts 'sluice'). Which pair of corners the wheel joins first is the layout's draw.
    const c = 128,
      r = WHEEL.mere + 4;
    const ways: number[][] = [[], []];
    for (let z = c - r; z < c + r; z++)
      for (let x = c - r; x < c + r; x++) {
        const dx = x + 0.5 - c,
          dz = z + 0.5 - c;
        const i = t.at(x, z);
        if (dx * dx + dz * dz < WHEEL.pier * WHEEL.pier) {
          map.ground[i] = Ground.Dirt;
          continue;
        }
        const g = map.ground[i];
        if (g !== Ground.Water && g !== Ground.Shallow) continue;
        // across each diagonal: south-west to north-east (0), north-west to south-east (1)
        if (Math.abs(dx + dz) * Math.SQRT1_2 < WHEEL.half) ways[0].push(i);
        else if (Math.abs(dx - dz) * Math.SQRT1_2 < WHEEL.half) ways[1].push(i);
      }
    const first = t.layout & 1;
    ways.forEach((tiles, k) => {
      for (const i of tiles) map.ground[i] = Ground.Water;
      map.shifts.push({ kind: 'sluice', tiles, phase: k ^ first });
    });
  },
};

export function generateWheelfen(map: GameMap, seed: number, sides: number, layout: number) {
  generateMany(map, seed, sides, layout, WHEELFEN);
}
