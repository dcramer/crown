/**
 * "The Drowned March": a 1v1 map in the swamp theme, 256×256 tiles, 180° rotationally symmetric (built by duel.ts).
 *
 * Islands with fords, the swamp map of docs/MAPS.md (south-west start vs north-east start):
 * - a channel down the crease splits round the Moot Isle at the heart (the rich veins, a lair on each shore);
 * - each hall stands on its own island inside a moat, with a bridge north and a ford south;
 * - beyond the moat each half is two islands, north and south, joined by a ford;
 * - the fords drown at high water (src/core/Shifts.ts `tide`): for fifty seconds in every four minutes the only way
 *   across is bridge to bridge over the Moot Isle (moat, north island, isle, and the same on the far side). The
 *   eel lives in every ford;
 * - Black Seeps in the shallows: ley sites any people may raise a well on, drawn as tar pools.
 * Everything below is on the south-west half; duel.ts mirrors it for the north-east.
 */
import { Ground, N, type GameMap } from './GameMap';
import { generateDuel, type DuelSpec, type P } from './duel';

const DROWNED_MARCH: DuelSpec = {
  river: null,
  wet: 0.6,
  // islands keep veins and stones apart: a drawn layout places a vein and a stone more than a duel's usual
  picks: { lanes: 3, leys: 3 },
  channels: [
    // the crease, from the far corner to the Moot Isle's north tip
    { pts: [[0, 0], [40, 46], [80, 84], [104, 104]], w: 4.5 },
    // the isle's south-west shore, round to its south tip (its mirror is the north-east shore)
    { pts: [[104, 104], [96, 126], [124, 156], [151, 151]], w: 4 },
    // the home moat
    { pts: [[0, 146], [46, 150], [84, 170], [104, 206], [112, 255]], w: 3.5 },
    // between the north and south islands
    { pts: [[84, 170], [104, 150], [110, 140]], w: 3 },
  ],
  spans: [
    { at: [52, 152], kind: 'bridge' }, // the moat bridge, north
    { at: [106, 226], kind: 'tide' }, // the moat ford, south
    { at: [98, 156], kind: 'tide' }, // north island to south island
    { at: [64, 66], kind: 'tide' }, // across the crease, to the far half's south island
    { at: [90, 93], kind: 'tide' }, // and nearer the middle (the walk between the halls was a fifth longer than the Vale's)
    { at: [18, 20], kind: 'tide' }, // out by the far corner
    { at: [100, 116], kind: 'bridge' }, // onto the Moot Isle from the north island: at high water, the only way over
    { at: [128, 155], kind: 'tide' }, // onto the Moot Isle from the south island
  ],
  massifs: [
    [6, 249, 16, 12, 0.7], // corner behind the base
    [3, 196, 5, 12, 0], // west edge
  ],
  ridges: [],
  lakes: [
    [40, 92, 4],
    [166, 214, 5],
  ],
  // a Watchfire up by the moat bridge: the moat and the fords left the hall few stake sites within reach (villages<80
  // 1.7 a seat against the Vale's 3.4), and a village there was free tribute for all but the Night Elms
  seats: [{ start: [34, 212], vein: [37, 198], ley: [22, 198], village: [50, 196], watchfire: [40, 168] }],
  plateaus: [],
  classic: {
    mines: [
      [68, 230, 40000, 8], // natural, on the home island
      [34, 124, 50000, 8], // north island
      [150, 222, 50000, 8], // south island
      [116, 130, 60000, 7], // rich, on the Moot Isle
    ],
    villages: [
      [80, 236], // home
      [44, 126], // north island
      [140, 194], // south island
      [58, 92], // by the crease ford
    ],
    leys: [
      [66, 118], // north island
      [126, 212], // south island (a Wellwrought's supply is its wells: the far stone starved them)
    ],
    lairs: [
      [118, 142], // the Moot Isle, by the rich vein
      [20, 86], // up the north island
      [190, 226], // the south island's far end
    ],
  },
  zones: {
    natural: [[68, 230], [60, 196]],
    lanes: [[34, 124], [150, 222], [40, 76], [176, 240], [70, 134]],
    // a drawn layout picks three: any three hold one within a 130-second walk (the Empire's relics, mapcheck), since
    // only the Moot Isle's and the south island's far end lie past it
    lairs: [
      { lair: [118, 142], vein: [116, 130] },
      { lair: [20, 86], vein: [14, 70] },
      { lair: [190, 226], vein: [204, 236] },
      { lair: [52, 104], vein: [40, 96] },
      { lair: [138, 202], vein: [160, 200] },
    ],
    villages: [[80, 236], [44, 126], [140, 194], [58, 92], [124, 220], [30, 92]],
    leys: [[66, 118], [126, 212], [86, 132], [130, 238], [20, 130]],
    ruins: [[60, 182], [128, 212], [36, 100], [150, 176], [76, 110], [196, 246]],
  },
  routes: () => [
    // north: the moat bridge, up the north island to the far bridge
    [[40, 210], [50, 180], [52, 152], [44, 126], [30, 70], [18, 20]],
    // south: the moat ford, along the south island
    [[60, 218], [90, 226], [106, 226], [140, 224], [178, 232]],
    // the north island to its fords on the Moot Isle and the crease
    [[44, 126], [80, 112], [100, 116]],
    [[44, 126], [58, 92], [64, 66]],
  ],
  woods: [
    [16, 234, 13],
    [60, 244, 8],
    [70, 190, 8],
    [20, 160, 9],
    [30, 46, 10],
    [80, 140, 7],
    [130, 236, 9],
    [180, 210, 9],
    [210, 244, 10],
    [120, 190, 8],
  ],
};

export function generateDrownedMarch(map: GameMap, seed: number, layout = 0) {
  generateDuel(map, seed, layout, DROWNED_MARCH);
  // the Warcraft II homage (docs/MAP-HOMAGES.md, the oil patches): Black Seeps, ley sites in the shallows that any
  // people raise its own ley well on; one on the crease, with its half-turned twin
  for (const mark of SEEPS) {
    const at = seepAt(map, mark);
    if (!at) continue;
    for (const [tx, tz] of [at, [N - 2 - at[0], N - 2 - at[1]]]) {
      // the pool stands in shallows, wherever the bank drops off
      for (let z = tz; z < tz + 2; z++) for (let x = tx; x < tx + 2; x++) map.ground[z * N + x] = Ground.Shallow;
      map.seeps.push({ tx, tz });
      map.leys.push({ tx, tz });
    }
  }
}

/** Where the south-west half wants its seep: the crease short of the middle (a second in the home moat put the March's
 * wells too near home). */
const SEEPS: P[] = [[56, 60]];

/** The 2×2 spot nearest `mark` all in water at the bank, with walkable land beside it to raise a well from,
 * clear of the crossings and every site, whose half-turned twin is too. */
function seepAt(map: GameMap, [mx, mz]: P): P | null {
  const sites = [...map.mines, ...map.villages, ...map.lairs].map((v) => ({ ...v, s: 3 })).concat([...map.leys, ...map.ruins].map((v) => ({ ...v, s: 2 })));
  const wet = (x: number, z: number) => map.inBounds(x, z) && (map.ground[z * N + x] === Ground.Shallow || map.ground[z * N + x] === Ground.Water);
  const ok = (tx: number, tz: number) => {
    for (let z = tz; z < tz + 2; z++) for (let x = tx; x < tx + 2; x++) if (!wet(x, z)) return false;
    let shore = 0;
    for (let k = 0; k < 2; k++) for (const [x, z] of [[tx + k, tz - 1], [tx + k, tz + 2], [tx - 1, tz + k], [tx + 2, tz + k]]) if (map.landFree(x, z)) shore++;
    if (shore < 2) return false;
    if (map.crossings.some((c) => Math.abs(c.x - (tx + 1)) < 7 && Math.abs(c.z - (tz + 1)) < 7)) return false;
    return sites.every((o) => o.tx >= tx + 6 || o.tx + o.s + 4 <= tx || o.tz >= tz + 6 || o.tz + o.s + 4 <= tz);
  };
  for (let r = 0; r < 14; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const tx = mx + dx,
          tz = mz + dz;
        if (ok(tx, tz) && ok(N - 2 - tx, N - 2 - tz)) return [tx, tz];
      }
  return null;
}
