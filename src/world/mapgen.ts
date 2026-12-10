/**
 * "The Sundered Vale": the 1v1 map, 256×256 tiles, 180° rotationally symmetric (built by duel.ts).
 *
 * Layout (south-west start vs north-east start):
 * - a meandering river runs corner to corner between the two halves, crossed by a bridge at the
 *   centre, a ford on each flank and a bridge out near each far corner;
 * - each base sits on a plateau with two ramps, and a hill on each side overlooks the centre, a Mending Spring on it;
 * - mountain massifs split each half into north, centre and south lanes;
 * - marsh lines the river in the lowlands, woods belt the edges and fill the gaps;
 * - roads (two tiles wide) link the bases to every crossing;
 * - the Fold Doors: an arch in each half's north lane, each stepping out of the other (src/core/Doors.ts).
 * Everything below is on the south-west half; duel.ts mirrors it for the north-east.
 */
import { N, type GameMap } from './GameMap';
import { generateDuel, type DuelSpec, type P } from './duel';

const VALE: DuelSpec = {
  river: { bridges: [0.5, 0.14, 0.86], fords: [0.31, 0.69] },
  massifs: [
    [72, 156, 17, 8, 0.6], // splits the centre lane from the north lane
    [26, 118, 9, 15, 0.2], // west wall of the north lane
    [124, 226, 15, 7, -0.15], // splits the south lane from the base approach
    [6, 249, 20, 14, 0.7], // corner behind the base
    [168, 250, 22, 6, 0], // south edge
    [3, 176, 6, 20, 0], // west edge
  ],
  ridges: [
    // between the north and centre lanes
    { pts: [[58, 176], [70, 152], [84, 126]], w: 3.6, pass: [[72, 148]] },
    // between the centre and south lanes
    { pts: [[106, 204], [132, 198], [160, 202], [178, 196]], w: 3.4, pass: [[146, 199]] },
    // a spur off the west wall, so the north lane bends
    { pts: [[8, 92], [30, 88], [44, 76]], w: 3.2, pass: [] },
    // a spur off the south edge
    { pts: [[96, 252], [104, 238]], w: 3.4, pass: [] },
  ],
  lakes: [
    [68, 110, 5],
    [198, 214, 6],
    [100, 92, 5],
  ],
  plateaus: [
    { c: [38, 214], rx: 25, rz: 21, ramps: [[63, 211], [41, 192]] },
    { c: [104, 160], rx: 10, rz: 9, ramps: [[112, 151], [96, 168]] },
    // the west heights over the far bridge road, and a knoll on the south lane
    { c: [24, 72], rx: 13, rz: 10, ramps: [[30, 82]] },
    { c: [176, 222], rx: 9, rz: 7, ramps: [[170, 229]] },
  ],
  seats: [{ start: [34, 212], vein: [37, 198], ley: [22, 198], village: [50, 196] }],
  // three contested ley stones a half: the Council's wells need three in reach of each hall (mapcheck `leys<140`)
  picks: { leys: 3 },
  classic: {
    mines: [
      [72, 226, 40000, 8], // natural, below the east ramp
      [16, 150, 50000, 8], // north lane, under the west wall
      [150, 214, 50000, 8], // south lane
      [88, 128, 60000, 7], // rich and exposed, on the river bank by the north ford
    ],
    villages: [
      [86, 232], // home, on the south road
      [36, 166], // north lane
      [90, 184], // centre, under the hill
      [80, 106], // contested, by the north ford
    ],
    leys: [
      [50, 124], // north lane
      [130, 172], // contested, by the central bridge
    ],
    lairs: [
      [100, 140], // by the rich mine on the river bank
      [26, 140], // above the north lane's far vein
      [162, 224], // beside the south lane's vein
    ],
  },
  zones: {
    natural: [[72, 226], [56, 182]],
    lanes: [[16, 150], [150, 214], [40, 104], [118, 236], [62, 150]],
    // the first picked guards the rich vein beside it
    lairs: [
      { lair: [100, 140], vein: [88, 128] },
      { lair: [26, 140], vein: [18, 126] },
      { lair: [162, 224], vein: [176, 214] },
      { lair: [60, 86], vein: [48, 76] },
      { lair: [130, 190], vein: [120, 178] },
    ],
    villages: [[86, 232], [36, 166], [90, 184], [80, 106], [122, 206], [58, 132]],
    leys: [[50, 124], [130, 172], [70, 162], [104, 108], [30, 96]],
    ruins: [[70, 190], [100, 204], [56, 150], [110, 172], [40, 130], [132, 226]],
  },
  routes: ({ bridges, fords }) => [
    // centre: base → east ramp → hill → central bridge
    [[36, 214], [63, 211], [84, 196], [96, 170], bridges[0].a],
    // north lane: north ramp → under the west wall → north ford
    [[41, 192], [44, 170], [40, 146], fords[0].a],
    // south lane: east ramp → natural → past the south massif → far bridge
    [[63, 211], [76, 220], [104, 236], [150, 238], [196, 236], bridges[2].a],
    // the far north-west bridge, reached up the west side
    [[40, 146], [30, 96], [26, 60], bridges[1].a],
    // fords and bridges join the far bank's roads through their mirror images
  ],
  woods: [
    [16, 232, 14], // behind the base: the home woodline
    [66, 238, 9],
    [56, 180, 10],
    [92, 214, 9],
    [30, 64, 16],
    [60, 100, 11],
    [140, 196, 12],
    [190, 222, 14],
    [118, 186, 7],
    [12, 200, 10],
    [160, 170, 10],
    [80, 60, 12],
    [130, 160, 6],
  ],
};

export function generateVale(map: GameMap, seed: number, layout = 0) {
  generateDuel(map, seed, layout, VALE);
  // the Warcraft homage (docs/MAP-HOMAGES.md): a Mending Spring on each half's hill, east of the road over it
  map.springs.push({ tx: 106, tz: 160 }, { tx: 254 - 106, tz: 254 - 160 });
  // and the Fold Doors: an arch in the north lane's clearing, its twin the same arch turned half round, on the far half
  const at = doorAt(map, [40, 114]);
  if (at) map.doors.push({ tx: at[0], tz: at[1] }, { tx: N - 2 - at[0], tz: N - 2 - at[1] });
}

/** The 2×2 spot nearest `mark` on land of one level with two tiles clear round it (wood is cut) and off the road, clear
 * of every site, as is its half-turned twin. */
function doorAt(map: GameMap, [mx, mz]: P): P | null {
  const sites = [...map.mines, ...map.villages, ...map.lairs].map((v) => ({ ...v, s: 3 })).concat([...map.leys, ...map.ruins].map((v) => ({ ...v, s: 2 })));
  const open = (tx: number, tz: number) => {
    for (let z = tz - 2; z < tz + 4; z++)
      for (let x = tx - 2; x < tx + 4; x++) {
        const i = z * N + x;
        if (!map.woodFree(x, z) || map.road[i] || map.level[i] !== map.level[tz * N + tx]) return false;
      }
    return sites.every((o) => o.tx >= tx + 6 || o.tx + o.s + 4 <= tx || o.tz >= tz + 6 || o.tz + o.s + 4 <= tz);
  };
  for (let r = 0; r < 16; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const tx = mx + dx,
          tz = mz + dz;
        if (!open(tx, tz) || !open(N - 2 - tx, N - 2 - tz)) continue;
        for (const [x0, z0] of [[tx, tz], [N - 2 - tx, N - 2 - tz]]) for (let z = z0 - 2; z < z0 + 4; z++) for (let x = x0 - 2; x < x0 + 4; x++) map.trees[z * N + x] = 0;
        return [tx, tz];
      }
  return null;
}
