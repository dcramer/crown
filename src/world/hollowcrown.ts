/**
 * "Hollowcrown": a 1v1 map in the forest theme, 256×256 tiles, 180° rotationally symmetric (built by duel.ts).
 *
 * A hill to hold, the high-ground map of docs/MAPS.md (south-west start vs north-east start):
 * - a great hill fills the middle, its top hollowed like a crown: the richest veins and a lair up there, a cliff
 *   all round, and four ramps up (two on each side);
 * - the low road runs right round its foot, and a warg pack runs laps of it (src/core/Wargs.ts);
 * - no river: the halves meet all round the hill, and woods fill the corners between the halls and the road;
 * - its lairs graded Quiet, Restless and Hungry by how far out they lie (src/core/Dens.ts).
 * Everything below is on the south-west half; duel.ts mirrors it for the north-east.
 */
import type { GameMap } from './GameMap';
import { generateDuel, type DuelSpec, type P } from './duel';
import { dcos, dhypot, dsin } from '../core/dmath';

const C = 127.5;
/** The hill's radius, in tiles. */
const HILL = 36;
const round = (r: number, deg: number): P => [C + dcos((deg * Math.PI) / 180) * r, C + dsin((deg * Math.PI) / 180) * r];
/** The low road round the hill's foot: the south-west half, from one end of the crease to the other. */
const ROAD = Array.from({ length: 7 }, (_, k) => round(52, 45 + k * 30));

const HOLLOWCROWN: DuelSpec = {
  river: null,
  massifs: [
    [6, 249, 20, 14, 0.7], // corner behind the base
    [4, 150, 6, 18, 0], // west edge
    [110, 252, 18, 6, 0], // south edge
  ],
  ridges: [],
  lakes: [
    [44, 110, 5],
    [150, 220, 5],
  ],
  seats: [{ start: [34, 212], vein: [37, 198], ley: [22, 198], village: [50, 196] }],
  plateaus: [
    { c: [38, 214], rx: 25, rz: 21, ramps: [[63, 211], [41, 192]] },
    // the hill: one plateau at the middle (its own mirror), ramps toward each hall's two roads
    { c: [C, C], rx: HILL, rz: HILL, ramps: [round(35, 112), round(35, 158)] },
  ],
  run: ROAD,
  classic: {
    mines: [
      [72, 226, 40000, 8], // natural, below the east ramp
      [18, 150, 50000, 8], // west
      [150, 236, 50000, 8], // south
      [114, 132, 60000, 7], // rich, on the hill
    ],
    villages: [
      [86, 232], // home
      [36, 166], // west, under the woods
      [120, 196], // south, by the low road
      [64, 112], // out toward the far half
    ],
    leys: [
      [56, 150], // west
      [126, 116], // on the hill
    ],
    lairs: [
      [124, 140], // on the hill, by the rich vein
      [22, 84], // the far west
      [176, 232], // the far south
    ],
  },
  zones: {
    natural: [[72, 226], [56, 182]],
    lanes: [[18, 150], [150, 236], [40, 96], [190, 214], [80, 170]],
    lairs: [
      { lair: [124, 140], vein: [114, 132] },
      { lair: [22, 84], vein: [12, 70] },
      { lair: [176, 232], vein: [190, 242] },
      { lair: [60, 70], vein: [48, 60] },
      { lair: [160, 196], vein: [170, 206] },
    ],
    villages: [[86, 232], [36, 166], [120, 196], [64, 112], [150, 210], [44, 70]],
    leys: [[56, 150], [126, 116], [90, 186], [150, 226], [30, 110]],
    ruins: [[70, 186], [104, 206], [50, 136], [118, 150], [30, 96], [176, 210]],
  },
  routes: () => [
    // each hall's two roads to the low road, under its two ramps
    [[41, 192], [44, 170], round(52, 150)],
    [[63, 211], [74, 222], [96, 220], round(52, 120)],
    // the far west, up past the west vein
    [[44, 170], [24, 150], [20, 100], [14, 70]],
    // and up each ramp onto the hill
    [round(52, 112), round(30, 112)],
    [round(52, 158), round(30, 158)],
  ],
  woods: [
    [16, 232, 14],
    [56, 180, 10],
    [92, 214, 9],
    [34, 50, 12],
    [12, 200, 10],
    [190, 222, 14],
    [70, 90, 10],
    [160, 180, 8],
    [100, 236, 8],
  ],
};

export function generateHollowcrown(map: GameMap, seed: number, layout = 0) {
  generateDuel(map, seed, layout, HOLLOWCROWN);
  // the Warcraft III homage (docs/MAP-HOMAGES.md, creep camps by level): each pair of lairs graded by how far it lies
  // from the nearer hall, a Quiet Den the nearest, Restless between, a Hungry Den the farthest (src/core/Dens.ts); a
  // lair up on the hill is the farthest whatever the crow says, past the cliff and up a ramp
  const far = (l: { tx: number; tz: number }) =>
    Math.round(Math.min(...map.starts.map((s) => dhypot(l.tx + 1.5 - s.tx - 2, l.tz + 1.5 - s.tz - 2))) + (dhypot(l.tx + 1.5 - C, l.tz + 1.5 - C) < HILL ? 1000 : 0));
  const ds = [...new Set(map.lairs.map(far))].sort((a, b) => a - b);
  for (const l of map.lairs) l.grade = Math.round((ds.indexOf(far(l)) * 2) / Math.max(1, ds.length - 1)) as 0 | 1 | 2;
}
