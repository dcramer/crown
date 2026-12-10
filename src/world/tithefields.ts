/**
 * "The Tithefields": four against four, north against south, 256×256 tiles, 180° rotationally symmetric (many.ts).
 *
 * Layout (the south team; the north is the same turned about):
 * - four halls in a row along the back, each with the same kit of veins, sites and ruins about it (turned over for
 *   the two west halls), each straight across the fields from a foe's: pocket faces pocket, flank faces flank, so
 *   no seat is every foe's nearest (the AI marches on its nearest foe);
 * - a team front the width of the map, with a gate before each hall and the team road behind it;
 * - past the front, the tithe fields: hedgerows between the lanes, a village and a vein before each gate, rich veins
 *   under lairs at the fields' two ends, and the Tithe Barn hill at the very middle with two more on it.
 * Twist: the Harvest Peace. The Tithe Wall closes the middle until the harvest is in, seven minutes, then comes
 * down for good (src/core/Shifts.ts, 'truce'). Flyers were never party to it.
 * Homage: three Muster Stones on the wall's line, an optional win by the ticket bleed (src/core/Muster.ts).
 */
import { Ground, N, type GameMap } from './GameMap';
import { generateMany, type ManySpec, type P, type Seat } from './many';

/** The halls' columns, pockets first so they fill first; their row; the front's row. */
const SEATS = [98, 158, 38, 218];
const ROW = 212,
  FRONT = 166;
/** A point in a seat's kit: `dx` outward from the middle line (turned over for the west halls), `dz` behind the hall. */
const kit = (x: number) => (dx: number, dz: number): P => [x + (x < 128 ? -dx : dx), ROW + dz];
const seat = (x: number): Seat => {
  const at = kit(x);
  return { hall: at(0, 0), vein: at(12, 11), ley: at(-10, 7) };
};
/** Every seat's share of the land, from its kit. */
const each = <T>(fn: (at: (dx: number, dz: number) => P) => T[]): T[] => SEATS.flatMap((x) => fn(kit(x)));
type Mine = [number, number, number, number];
type Ruin = [number, number, 0 | 1 | 2];

const TITHEFIELDS: ManySpec = {
  k: 2,
  angle: Math.PI / 2,
  seats: SEATS.map(seat),
  lakes: [],
  rivers: [],
  massifs: [],
  ridges: [
    // the team front, the map's width, a gate before each hall
    { pts: [[-4, FRONT], [260, FRONT]], w: 3, pass: SEATS.map((x): P => [x, FRONT]), passR: 5 },
  ],
  plateaus: [
    // the Tithe Barn hill: the north team's half meets this one at the middle
    { c: [128, 131], rx: 16, rz: 12, ramps: [[116, 141], [140, 141]] },
  ],
  marsh: [],
  roads: [
    // the team road behind the front, hall to hall
    SEATS.slice()
      .sort((a, b) => a - b)
      .map((x): P => [x, ROW - 7]),
    // each hall out through its gate into the fields
    ...SEATS.map((x): P[] => [
      [x, ROW - 4],
      [x, FRONT + 4],
      [x, FRONT - 14],
    ]),
  ],
  woods: [
    [68, 228, 9],
    [128, 230, 10],
    [188, 228, 9],
    [8, 238, 14],
    [248, 238, 14],
  ],
  hedges: [
    // field boundaries between the lanes, each with a gap halfway: Bocage, earth banks (`tithe:-bocage` makes them
    // the old hedgerows of trees)
    { pts: [[68, 134], [68, 162]], w: 1.2, gaps: [[68, 148]], bank: true },
    { pts: [[188, 134], [188, 162]], w: 1.2, gaps: [[188, 148]], bank: true },
    { pts: [[128, 146], [128, 162]], w: 1.2, gaps: [], bank: true },
  ],
  // the last war's shell craters in the fields, mirrored east to west: off the lanes' roads and the sites
  craters: [
    [119, 156],
    [137, 156],
    [76, 144],
    [180, 144],
    [39, 142],
    [217, 142],
    [104, 160],
    [152, 160],
  ],
  clear: [],
  wood: -0.2,
  mines: [
    // each hall's natural, in front of it, and its field vein past the gate
    ...each((at): Mine[] => [
      [...at(12, -24), 45000, 7],
      [...at(10, -62), 52000, 7],
    ]),
    // rich veins: two on the hill for the pockets' lanes, one at each end of the fields for the flanks'
    [119, 137, 62000, 5],
    [137, 137, 62000, 5],
    [14, 138, 62000, 6],
    [242, 138, 62000, 6],
  ],
  villages: each((at) => [at(-12, -64)]),
  leys: each((at) => [at(15, -76)]),
  lairs: [
    [128, 141],
    [24, 134],
    [232, 134],
  ],
  ruins: each((at): Ruin[] => [
    [...at(-16, -14), 0],
    [...at(18, -38), 1],
    [...at(-14, -76), 2],
  ]),
  drift: 4,
  mirror: true,
  after(map, t) {
    // the Tithe Wall: six rows across the middle, rubble once the harvest is in (Shifts 'truce')
    const tiles: number[] = [];
    for (let z = N / 2 - 3; z < N / 2 + 3; z++)
      for (let x = 1; x < N - 1; x++) {
        const i = t.at(x, z);
        const g = map.ground[i];
        if (g === Ground.Water || g === Ground.Shallow || g === Ground.Cliff || g === Ground.Rock) continue;
        map.ground[i] = Ground.Rock;
        map.trees[i] = 0;
        map.road[i] = 0;
        tiles.push(i);
      }
    map.shifts.push({ kind: 'truce', tiles });
    // the Company of Heroes homage (docs/MAP-HOMAGES.md): three Muster Stones on the wall's own line, one on the Tithe
    // Barn hill and one at each end of the fields, so they are fought over only once the harvest is in (Muster.ts)
    for (const x of [36, N / 2 - 1, N - 2 - 36]) map.musters.push({ tx: x, tz: N / 2 - 1 });
  },
};

export function generateTithefields(map: GameMap, seed: number, sides: number, layout: number) {
  generateMany(map, seed, sides, layout, TITHEFIELDS);
}
