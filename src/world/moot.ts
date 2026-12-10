/**
 * "The Moot": a 2v2 map in the forest theme, 256×256 tiles (built by duel.ts).
 *
 * Two against two round an open field, the team map of docs/MAPS.md:
 * - each side's two halls sit in its corner of the map, the west hall and the south hall, sharing a pocket vein
 *   between them; the far side's two are their 180° mirror;
 * - the Moot Hill stands in the middle of an open field, a ramp toward each hall, with the rich veins on top;
 * - lightning sets the dry woods alight now and then (src/core/Wildfire.ts), so the field widens as they burn;
 * - two Relic Shrines on the hill (src/core/Shrines.ts), each on the line between the corners;
 * - a Boar Wallow in each side's half of the field, on that line too (src/core/Wallows.ts);
 * - a stray flock of sheep in the field before each hall (src/core/Flocks.ts).
 * Every seat is alike: the west hall's quarter is written out here, the south hall's is its reflection across the
 * line from the south-west corner to the middle, and duel.ts mirrors both for the far side.
 */
import { N, type GameMap } from './GameMap';
import { generateDuel, type DuelSpec, type P } from './duel';

const M = 255;
/** A point's reflection across the line from the south-west corner to the middle (a tile centre's is N − the other). */
const refl = ([x, z]: P): P => [M + 1 - z, M + 1 - x];
/** A footprint's top-left tile reflected, for a footprint `s` tiles square. */
const reflTile = ([x, z]: P, s: number): P => [M - z - s + 1, M - x - s + 1];
/** A point and its reflection. */
const both = (ps: P[]): P[] => ps.flatMap((p) => [p, refl(p)]);
/** A wood [x, z, radius] and its reflection. */
const bothR = (ws: [number, number, number][]) => ws.flatMap(([x, z, r]): [number, number, number][] => [[x, z, r], [...refl([x, z]), r]]);

const WEST = { start: [18, 140] as P, vein: [33, 137] as P, ley: [6, 154] as P };
const C = M / 2;

const MOOT: DuelSpec = {
  river: null,
  wildfire: true,
  // the field round the hill, open but for a few stands
  fields: [
    [C, C, 52],
    [80, 175, 20],
    // the top of each hall's ramp to the north (its reflection the east), kept open now its vein stands aside
    [22, 130, 8],
    [...refl([22, 130]), 8],
  ],
  massifs: [
    [6, 249, 18, 14, 0.7], // the corner behind both halls
    [3, 96, 6, 18, 0], // west edge, and its reflection the south edge
    [159, 252, 18, 6, 0],
  ],
  ridges: [],
  lakes: [
    [60, 80, 5],
    [175, 195, 5],
  ],
  seats: [
    { start: WEST.start, vein: WEST.vein, ley: WEST.ley },
    { start: reflTile(WEST.start, 4), vein: reflTile(WEST.vein, 3), ley: reflTile(WEST.ley, 2) },
  ],
  plateaus: [
    { c: [22, 144], rx: 19, rz: 17, ramps: [[41, 146], [22, 127]] },
    { c: refl([22, 144]), rx: 17, rz: 19, ramps: [refl([41, 146]), refl([22, 127])] },
    // the Moot Hill: ramps west and south (and their mirrors east and north)
    { c: [C, C], rx: 15, rz: 15, ramps: [[C - 15, C], [C, C + 15]] },
  ],
  picks: { natural: 2, lanes: 4, villages: 6, leys: 3, ruins: 4 },
  classic: {
    mines: [
      [59, 194, 45000, 8], // the pocket between the two halls (on the line, so its own reflection)
      [28, 96, 50000, 8], // the west hall's lane
      [reflTile([28, 96], 3)[0], reflTile([28, 96], 3)[1], 50000, 8],
      [70, 150, 45000, 8], // toward the field
      [reflTile([70, 150], 3)[0], reflTile([70, 150], 3)[1], 45000, 8],
      [118, 134, 65000, 7], // rich, on the hill
    ],
    villages: both([
      [44, 100],
      [64, 136],
    ]),
    leys: both([[40, 118]]),
    lairs: [[24, 58], refl([24, 58]), [117, 131]],
  },
  zones: {
    natural: [[59, 194], [46, 176], [80, 210]],
    lanes: both([
      [28, 96],
      [70, 150],
      [14, 70],
    ]),
    lairs: [
      { lair: [117, 131], vein: [118, 134] },
      { lair: [24, 58], vein: [12, 50] },
      { lair: refl([24, 58]), vein: refl([12, 50]) },
      { lair: [80, 112], vein: [90, 104] },
      { lair: refl([80, 112]), vein: refl([90, 104]) },
    ],
    villages: both([
      [44, 100],
      [64, 136],
      [36, 70],
    ]),
    leys: both([
      [40, 118],
      [90, 140],
    ]),
    ruins: both([
      [50, 162],
      [92, 110],
      [30, 80],
    ]),
  },
  routes: () => {
    const west: P[][] = [
      // east ramp → the pocket
      [[41, 146], [52, 170], [60, 194]],
      // north ramp → up the lane
      [[22, 127], [26, 100], [24, 60]],
      // east ramp → across the field to the hill's west ramp
      [[41, 146], [80, 136], [C - 15, C]],
    ];
    return [...west, ...west.map((r) => r.map(refl))];
  },
  woods: [
    [20, 236, 16], // the copse behind both halls
    ...bothR([
      [10, 110, 10],
      [50, 60, 14],
      [86, 124, 7],
      [40, 176, 9],
      [70, 100, 8],
    ]),
  ],
};

export function generateMoot(map: GameMap, seed: number, layout = 0) {
  generateDuel(map, seed, layout, MOOT);
  // the Age of Empires homage (docs/MAP-HOMAGES.md): a Relic Shrine on the hill toward each side, both on the line
  // between the corners, so a side's two halls walk alike to each; the far one is the near one turned half round
  map.shrines.push({ tx: 124, tz: 130 }, { tx: M - 1 - 124, tz: M - 1 - 130 });
  // and a Boar Wallow in each side's half of the field, on the same line (Wallows.ts): the open tile nearest the mark
  const w = wallowAt(map);
  if (w) map.wallows.push({ tx: w[0], tz: w[1] }, { tx: M - 1 - w[0], tz: M - 1 - w[1] });
  // and a stray flock out in the field before each hall (Flocks.ts): the west hall's, its reflection for the south
  // hall, and both turned half round for the far side (twins next to each other, so their sheep stand turned too)
  const f = flockAt(map);
  if (f) {
    const r: P = [M - f[1], M - f[0]];
    for (const p of [f, r]) map.flocks.push({ tx: p[0], tz: p[1] }, { tx: M - p[0], tz: M - p[1] });
    // (a flock may graze a glade: the wood under it is cleared)
    for (const fl of map.flocks) for (let z = fl.tz - 3; z <= fl.tz + 3; z++) for (let x = fl.tx - 3; x <= fl.tx + 3; x++) map.trees[z * N + x] = 0;
  }
}

/** The tile nearest [62, 120] with walkable land of one level three tiles round (wood is cut), off the road and clear of every site, as are its
 * reflection and both their half-turned twins. */
function flockAt(map: GameMap): P | null {
  const sites = [...map.mines, ...map.villages, ...map.lairs, ...map.wallows].map((v) => ({ ...v, s: 3 })).concat([...map.leys, ...map.ruins, ...map.shrines].map((v) => ({ ...v, s: 2 })));
  const open = (tx: number, tz: number) => {
    for (let z = tz - 3; z <= tz + 3; z++) for (let x = tx - 3; x <= tx + 3; x++) if (!map.woodFree(x, z) || map.road[z * N + x] || map.level[z * N + x] !== map.level[tz * N + tx]) return false;
    return sites.every((o) => Math.abs(o.tx + o.s / 2 - tx) > 6 || Math.abs(o.tz + o.s / 2 - tz) > 6);
  };
  const all = (tx: number, tz: number) => open(tx, tz) && open(M - tz, M - tx) && open(M - tx, M - tz) && open(tz, tx);
  for (let r = 0; r < 24; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        if (all(62 + dx, 120 + dz)) return [62 + dx, 120 + dz];
      }
  return null;
}

/** The 2×2 spot on the line between the corners (tx + tz = M − 1) nearest [92, 162] that is open land off the road
 * with a tile clear round it and clear of every site, as is its half-turned twin. */
function wallowAt(map: GameMap): P | null {
  const sites = [...map.mines, ...map.villages, ...map.lairs].map((v) => ({ ...v, s: 3 })).concat([...map.leys, ...map.ruins, ...map.shrines].map((v) => ({ ...v, s: 2 })));
  const open = (tx: number, tz: number) => {
    for (let z = tz - 1; z < tz + 3; z++) for (let x = tx - 1; x < tx + 3; x++) if (!map.landFree(x, z) || map.road[z * N + x]) return false;
    return sites.every((o) => o.tx >= tx + 6 || o.tx + o.s + 4 <= tx || o.tz >= tz + 6 || o.tz + o.s + 4 <= tz);
  };
  for (let d = 0; d < 24; d++)
    for (const tx of [92 + d, 92 - d]) {
      const tz = M - 1 - tx;
      if (open(tx, tz) && open(M - 1 - tx, M - 1 - tz)) return [tx, tz];
    }
  return null;
}
