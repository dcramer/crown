/**
 * "Hollowcrown": a 1v1 map in the forest theme, 256×256 tiles, 180° rotationally symmetric (built by duel.ts).
 *
 * A hill to hold, the high-ground map of docs/MAPS.md (south-west start vs north-east start):
 * - a great hill fills the middle, its top hollowed like a crown: the richest veins and a lair up there, a cliff
 *   all round, and four ramps up (two on each side);
 * - the low road runs right round its foot, and a warg pack runs laps of it (src/core/Wargs.ts);
 * - no river: the halves meet all round the hill, and woods fill the corners between the halls and the road;
 * - its lairs graded Quiet, Restless and Hungry by how far out they lie (src/core/Dens.ts);
 * - a Hireling Post at the foot of each of the hill's ramps (src/core/Hirelings.ts).
 * Everything below is on the south-west half; duel.ts mirrors it for the north-east.
 */
import { N, type GameMap } from './GameMap';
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
  // a second ley stone a side down the south lane, past the south vein and well off the warg run: the Council's share
  // tracks the ley stones in a 140-tile walk, and Hollowcrown had 3
  seats: [{ start: [34, 212], vein: [37, 198], ley: [22, 198], village: [50, 196], outley: [130, 240] }],
  plateaus: [
    { c: [38, 214], rx: 25, rz: 21, ramps: [[63, 211], [41, 192]] },
    // the hill: one plateau at the middle (its own mirror), ramps toward each hall's two roads
    { c: [C, C], rx: HILL, rz: HILL, ramps: [round(35, 112), round(35, 158)] },
  ],
  // richer lanes: the drawn layouts left 137,000 gold in a 140-tile walk where the open duels have 165-170,000, and a
  // new vein out in these woods fed the Night Elms as much as the gold
  laneGold: [60000, 70000],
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
  // and a Hireling Post at the foot of each of the hill's ramps (src/core/Hirelings.ts), the far side's turned half round
  for (const deg of [112, 158]) {
    const [x, z] = round(HILL + 9, deg);
    const at = postAt(map, [Math.round(x), Math.round(z)]);
    if (at) map.posts.push({ tx: at[0], tz: at[1] }, { tx: N - 2 - at[0], tz: N - 2 - at[1] });
  }
}

/** The 2×2 spot nearest `mark` on land of one level with a tile clear round it (wood is cut) and off the road, clear of
 * every site and post, as is its half-turned twin. */
function postAt(map: GameMap, [mx, mz]: P): P | null {
  const sites = [...map.mines, ...map.villages, ...map.lairs].map((v) => ({ ...v, s: 3 })).concat([...map.leys, ...map.ruins, ...map.posts].map((v) => ({ ...v, s: 2 })));
  const open = (tx: number, tz: number) => {
    for (let z = tz - 1; z < tz + 3; z++)
      for (let x = tx - 1; x < tx + 3; x++) {
        const i = z * N + x;
        if (!map.woodFree(x, z) || map.road[i] || map.level[i] !== map.level[tz * N + tx]) return false;
      }
    return sites.every((o) => o.tx >= tx + 5 || o.tx + o.s + 3 <= tx || o.tz >= tz + 5 || o.tz + o.s + 3 <= tz);
  };
  for (let r = 0; r < 12; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const tx = mx + dx,
          tz = mz + dz;
        if (!open(tx, tz) || !open(N - 2 - tx, N - 2 - tz)) continue;
        for (const [x0, z0] of [[tx, tz], [N - 2 - tx, N - 2 - tz]]) for (let z = z0 - 1; z < z0 + 3; z++) for (let x = x0 - 1; x < x0 + 3; x++) map.trees[z * N + x] = 0;
        return [tx, tz];
      }
  return null;
}
