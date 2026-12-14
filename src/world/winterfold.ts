/**
 * "The Winterfold": a 1v1 map in the winter theme, 256×256 tiles, 180° rotationally symmetric (built by duel.ts).
 *
 * Layout (south-west start vs north-east start), the chokepoint map of docs/MAPS.md:
 * - no river: the crease is a mountain spine, the Rimewall, corner to corner, cut by two narrow gates;
 * - the Hoarmere at its heart: open water by day, ice by night (src/core/Shifts.ts), the only broad way across;
 * - each base on a plateau with two ramps; a ridge splits each half into a north lane and a south lane;
 * - roads from each base to each gate, woods (spruce, in this theme) belting the edges.
 * Everything below is on the south-west half; duel.ts mirrors it for the north-east.
 */
import { Ground, N, mirror, type GameMap } from './GameMap';
import { generateDuel, type DuelSpec } from './duel';

const WINTERFOLD: DuelSpec = {
  river: null,
  mere: 15,
  massifs: [
    [6, 249, 20, 14, 0.7], // corner behind the base
    [150, 252, 24, 7, 0], // south edge
    [3, 150, 7, 24, 0], // west edge
    [96, 132, 9, 6, 0.8], // a shoulder of the spine over the north gate's approach
  ],
  ridges: [
    // the Rimewall: the spine along the crease, from the far corner into the mere (which stops it), cut by the
    // north gate (its mirror is the south gate). Twelve tiles wide: at seven, armies jammed in it and the
    // Thornwild and the Wellwrought lost 6-18 (docs/BALANCE.md)
    { pts: [[0, 0], [60, 62], [96, 94], [128, 128]], w: 6.5, pass: [[58, 58]], passR: 6, slot: true },
    // between the north and south lanes, broken by a pass
    { pts: [[70, 196], [94, 176], [118, 160]], w: 3.6, pass: [[96, 174]] },
  ],
  lakes: [
    [76, 142, 5],
    [152, 206, 5],
  ],
  plateaus: [
    { c: [38, 214], rx: 25, rz: 21, ramps: [[63, 211], [41, 192]] },
    // a knoll over the south gate road
    { c: [140, 188], rx: 9, rz: 8, ramps: [[132, 194]] },
  ],
  // the outley, down the south lane past its vein (the north lane has its stone): the spine and the plateau left the
  // hall three ley stones within reach, and the Council's share follows them (docs/BALANCE.md)
  seats: [{ start: [34, 212], vein: [37, 198], ley: [22, 198], village: [50, 196], outley: [146, 238] }],
  classic: {
    mines: [
      [72, 226, 40000, 8], // natural, below the east ramp
      [24, 140, 50000, 8], // north lane, under the west wall
      [128, 226, 50000, 8], // south lane
      [104, 112, 60000, 7], // rich and exposed, on the mere's shore
    ],
    villages: [
      [88, 232], // home, on the south road
      [40, 166], // north lane
      [98, 196], // between the lanes
      [62, 92], // contested, by the north gate
    ],
    leys: [
      [52, 140], // north lane
      [150, 160], // contested, on the south gate road
    ],
    lairs: [
      [114, 124], // by the rich vein on the mere's shore
      [20, 112], // up the north lane, short of the corner
      [176, 214], // beyond the south lane's vein
    ],
  },
  zones: {
    natural: [[72, 226], [56, 182]],
    lanes: [[24, 140], [128, 226], [40, 104], [170, 236], [70, 150]],
    lairs: [
      { lair: [114, 124], vein: [104, 112] },
      { lair: [20, 112], vein: [12, 98] },
      { lair: [176, 214], vein: [190, 206] },
      { lair: [44, 66], vein: [32, 56] },
      { lair: [150, 186], vein: [160, 176] },
    ],
    villages: [[88, 232], [40, 166], [98, 196], [62, 92], [130, 208], [70, 128]],
    leys: [[52, 140], [150, 160], [80, 160], [112, 140], [30, 84]],
    ruins: [[70, 190], [110, 214], [60, 150], [124, 176], [36, 120], [160, 236]],
  },
  routes: () => [
    // north: north ramp → up the north lane → the north gate
    [[41, 192], [46, 166], [50, 124], [52, 90], [58, 58]],
    // to the mere's shore, off the north road
    [[50, 124], [86, 116], [106, 118]],
    // south: east ramp → natural → down the south lane → the south gate (the north gate's mirror)
    [[63, 211], [80, 222], [120, 230], [166, 220], [197, 197]],
  ],
  woods: [
    [16, 232, 14], // behind the base: the home woodline
    [66, 238, 9],
    [56, 180, 10],
    [96, 214, 9],
    [30, 64, 14],
    [70, 110, 8],
    [120, 196, 10],
    [200, 230, 14],
    [12, 196, 10],
    [174, 196, 8],
    [44, 36, 10],
    // spruce at the gates' mouths and on the mere's shore: cover for the Thornwild where every army must pass
    [46, 74, 9],
    [184, 212, 9],
    [96, 150, 7],
  ],
};

export function generateWinterfold(map: GameMap, seed: number, layout = 0) {
  generateDuel(map, seed, layout, WINTERFOLD);
  // the StarCraft homage (docs/MAP-HOMAGES.md §6), each feature switched off in maps.ts
  map.stones.push({ tx: 58, tz: 58 }, { tx: mirror(58, 1), tz: mirror(58, 1) });
  rockfall(map, 102);
  brightSeams(map);
}

/** The Rockfall's heap is this many tiles a side (defs.ts `rocks`). */
const HEAP = 4;

/**
 * A third way through the Rimewall, shut by a heap of boulders: a slot five diagonals wide across the spine at
 * x + z = 2c, open up to the heap from either side, and its mirror on the far half. The heap stands on the spine's
 * middle, so each side walks up to it and nobody walks round it.
 */
function rockfall(map: GameMap, c: number) {
  const band: number[] = [];
  let off = 0;
  for (let z = c - 14; z <= c + 14; z++)
    for (let x = c - 14; x <= c + 14; x++) {
      const i = z * N + x;
      if (Math.abs(x + z - 2 * c) > 2 || map.ground[i] !== Ground.Rock) continue;
      band.push(i);
      off += x - z;
    }
  // the spine's middle across the slot (x - z there), odd so the heap sits square on the band
  let o = Math.round(off / band.length);
  if (!(o & 1)) o += o * band.length < off ? 1 : -1;
  const tx = (2 * c - (HEAP - 1) + o) / 2,
    tz = (2 * c - (HEAP - 1) - o) / 2;
  const shut = band.filter((i) => Math.abs((i % N) - ((i / N) | 0) - o) <= HEAP - 1);
  const turn = (i: number) => (N - 1 - ((i / N) | 0)) * N + (N - 1 - (i % N));
  for (const i of band) if (!shut.includes(i)) map.ground[i] = map.ground[turn(i)] = Ground.Dirt;
  map.rocks.push({ tx, tz, shut, cut: band }, { tx: mirror(tx, HEAP), tz: mirror(tz, HEAP), shut: shut.map(turn), cut: band.map(turn) });
}

/** The richest vein in each half beyond the halls' own (the rich shore vein, or the lair's) is a Bright Seam. */
function brightSeams(map: GameMap) {
  // veins come in mirrored pairs, the halls' own first (duel.ts addMine)
  const first = 2 * WINTERFOLD.seats.length;
  let best = -1;
  for (let i = first; i < map.mines.length; i += 2) if (best < 0 || map.mines[i].gold > map.mines[best].gold) best = i;
  if (best >= 0) map.seams.push(...[map.mines[best], map.mines[best + 1]].map(({ tx, tz }) => ({ tx, tz })));
}
