/**
 * "The Cinderwaste": a 1v1 map in the wasteland theme, 256×256 tiles, 180° rotationally symmetric (built by duel.ts).
 *
 * An open plain round a crater, the open map of docs/MAPS.md (south-west start vs north-east start):
 * - no river and no wall between the halves: the plain is open, broken only by mesas and outcrops;
 * - the Scar at the heart, a crater ringed by a rim of rock with four breaches, holds the rich veins and a lair;
 * - vents (src/core/Vents.ts) in the Scar and along the plain burst in mirrored pairs every minute or so;
 * - each hall on a mesa with two ramps; tar pools here and there;
 * - its ruins are tech buildings: Tar Derricks pay gold, Field Infirmaries mend (`map.tech`), and strongboxes turn up
 *   twice as often (`map.crates`);
 * - Wild Bitterium in the Scar, a field on each half (`map.bitterium`, Gnash.ts `wild`).
 * Everything below is on the south-west half; duel.ts mirrors it for the north-east.
 */
import { N, type GameMap } from './GameMap';
import { generateDuel, type DuelSpec, type P } from './duel';
import { dcos, dsin } from '../core/dmath';

const C = 127.5;
/** The Scar's rim on the south-west side, from one end of the crease round to the other (its mirror closes it). */
const rim: P[] = Array.from({ length: 13 }, (_, k) => {
  const a = Math.PI * (0.25 + k / 12);
  return [C + dcos(a) * 30, C + dsin(a) * 30] as P;
});
const onRim = (deg: number): P => [C + dcos((deg * Math.PI) / 180) * 30, C + dsin((deg * Math.PI) / 180) * 30];

const CINDERWASTE: DuelSpec = {
  river: null,
  forest: -0.27,
  massifs: [
    [6, 249, 18, 12, 0.7], // corner behind the base
    [70, 140, 8, 5, 0.9], // outcrops on the plain
    [140, 212, 7, 5, -0.4],
    [24, 120, 6, 9, 0.2],
    [112, 250, 14, 5, 0],
  ],
  ridges: [
    // the Scar's rim, breached toward each hall's two roads
    { pts: rim, w: 3, pass: [onRim(110), onRim(160)], passR: 5 },
  ],
  lakes: [
    [60, 96, 4],
    [176, 176, 4],
  ],
  seats: [{ start: [34, 212], vein: [37, 198], ley: [22, 198], village: [50, 196] }],
  picks: { leys: 3 },
  plateaus: [
    { c: [38, 214], rx: 24, rz: 20, ramps: [[61, 211], [41, 193]] },
    // mesas over the plain
    { c: [96, 186], rx: 10, rz: 8, ramps: [[104, 192], [88, 180]] },
    { c: [40, 140], rx: 9, rz: 9, ramps: [[48, 146]] },
  ],
  vents: [
    [118, 140], // in the Scar
    [134, 150],
    [86, 160], // on the plain, by the roads
    [150, 214],
  ],
  classic: {
    mines: [
      [70, 226, 40000, 8], // natural, below the east ramp
      [22, 160, 50000, 8], // west plain
      [150, 236, 50000, 8], // south plain
      [112, 126, 60000, 7], // rich, in the Scar
    ],
    villages: [
      [86, 232], // home
      [34, 176], // west plain
      [120, 206], // south plain, under the mesa
      [70, 110], // out toward the far half
    ],
    leys: [
      [56, 160], // west plain
      [178, 226], // south plain, far
    ],
    lairs: [
      [124, 134], // in the Scar
      [20, 96], // the far west
      [190, 234], // the far south
    ],
  },
  zones: {
    natural: [[70, 226], [56, 186]],
    lanes: [[22, 160], [150, 236], [40, 100], [180, 214], [80, 140]],
    lairs: [
      { lair: [124, 134], vein: [112, 126] },
      { lair: [20, 96], vein: [12, 80] },
      { lair: [190, 234], vein: [206, 244] },
      { lair: [56, 76], vein: [44, 66] },
      { lair: [150, 190], vein: [162, 196] },
    ],
    villages: [[86, 232], [34, 176], [120, 206], [70, 110], [150, 166], [40, 70]],
    leys: [[56, 160], [178, 226], [100, 160], [140, 236], [30, 100]],
    ruins: [[64, 186], [118, 222], [44, 128], [92, 124], [160, 198], [24, 60]],
  },
  routes: () => [
    // north: up the west plain and into the Scar by its western breach
    [[41, 193], [40, 170], [56, 150], [90, 140], onRim(160)],
    // south: along the south plain into the Scar by its southern breach
    [[61, 211], [90, 214], [110, 190], onRim(110)],
    // the long way round the west
    [[40, 170], [26, 120], [40, 70], [70, 40]],
  ],
  woods: [
    [16, 232, 10],
    [60, 244, 6],
    [12, 190, 7],
    [100, 240, 6],
    [30, 80, 8],
    [150, 196, 5],
  ],
};

export function generateCinderwaste(map: GameMap, seed: number, layout = 0) {
  generateDuel(map, seed, layout, CINDERWASTE);
  // the map's Command & Conquer lean (docs/MAP-HOMAGES.md): its Pumphouses stand as Tar Derricks, its Mending Houses as Field Infirmaries
  map.tech = true;
  // and its strongboxes (the crates) turn up twice as often
  map.crates = 2;
  // and Wild Bitterium in the Scar: a field on each half, turned half round, nobody's, stinging infantry, stripped
  // only by the Gnash's Hogvesters
  const at = fieldAt(map, [106, 138]);
  if (at) map.bitterium.push({ tx: at[0], tz: at[1], gold: WILD_GOLD }, { tx: N - 1 - at[0], tz: N - 1 - at[1], gold: WILD_GOLD });
}

/** All a wild field gives: a fifth blooms at once, the rest regrows into what's stripped. */
const WILD_GOLD = 6000;

/** The tile nearest `mark` whose field (7×7 round it) lies on open ground clear of every site, as does its twin's. */
function fieldAt(map: GameMap, [mx, mz]: P): P | null {
  const sites = [...map.mines, ...map.villages, ...map.lairs].map((v) => ({ x: v.tx + 1.5, z: v.tz + 1.5 })).concat([...map.leys, ...map.ruins, ...map.vents].map((v) => ({ x: v.tx + 0.5, z: v.tz + 0.5 })));
  const open = (tx: number, tz: number) => {
    for (let z = tz - 3; z <= tz + 3; z++) for (let x = tx - 3; x <= tx + 3; x++) if (!map.woodFree(x, z)) return false;
    return sites.every((o) => Math.abs(o.x - tx - 0.5) > 6 || Math.abs(o.z - tz - 0.5) > 6);
  };
  for (let r = 0; r < 12; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++)
        if (Math.max(Math.abs(dx), Math.abs(dz)) === r && open(mx + dx, mz + dz) && open(N - 1 - mx - dx, N - 1 - mz - dz)) return [mx + dx, mz + dz];
  return null;
}
