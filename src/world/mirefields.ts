/**
 * "The Mirefields": a 3v3 map in the swamp theme, 256×256 tiles (built by duel.ts).
 *
 * Three against three over a fen, the big team map of docs/MAPS.md:
 * - each side's three halls stand along its own corner of the map: the corner hall between the west and the south
 *   halls, on firm ground the marsh keeps clear of;
 * - a channel runs the crease, crossed by fords and one bridge, the Rush Bridge, by the middle;
 * - marsh everywhere the halls aren't, and bog lights drifting over it (src/core/Wisps.ts): walk into one and stand
 *   lost a while.
 * - by each Rush Bridge a Mending Spring and a Still Pool, one on either bank (src/core/Springs.ts);
 * - a stray flock of sheep in the reeds before each hall (src/core/Flocks.ts).
 * Every seat is alike between the west and south halls (each is the other's reflection across the line from the
 * south-west corner to the middle); the corner hall sits on that line, and duel.ts mirrors all three for the far side.
 */
import { N, type GameMap } from './GameMap';
import { dhypot } from '../core/dmath';
import { generateDuel, strayFlocks, type DuelSpec, type P } from './duel';

const M = 255;
/** A point's reflection across the line from the south-west corner to the middle (a tile centre's is N − the other). */
const refl = ([x, z]: P): P => [M + 1 - z, M + 1 - x];
const reflTile = ([x, z]: P, s: number): P => [M - z - s + 1, M - x - s + 1];
const both = (ps: P[]): P[] => ps.flatMap((p) => [p, refl(p)]);
const bothR = (ws: [number, number, number][]) => ws.flatMap(([x, z, r]): [number, number, number][] => [[x, z, r], [...refl([x, z]), r]]);

const WEST = { start: [14, 116] as P, vein: [16, 104] as P, ley: [4, 130] as P };

const MIREFIELDS: DuelSpec = {
  river: null,
  wet: 0.8,
  wisps: 4,
  channels: [
    { pts: [[-4, -4], [26, 36], [56, 58], [84, 94], [108, 110], [127.5, 127.5]], w: 3.5 },
    // a backwater between the corner hall and each flank
    { pts: [[60, 150], [84, 128], [96, 118]], w: 2.5 },
    { pts: [refl([60, 150]), refl([84, 128]), refl([96, 118])], w: 2.5 },
  ],
  spans: [
    { at: [40, 46], kind: 'ford' },
    { at: [72, 78], kind: 'ford' },
    { at: [117, 118], kind: 'bridge' }, // the Rush Bridge
    { at: [72, 139], kind: 'ford' }, // over each backwater
    { at: refl([72, 139]), kind: 'ford' },
  ],
  massifs: [
    [3, 60, 5, 16, 0], // west edge (and its reflection the south edge)
    [195, 252, 16, 5, 0],
  ],
  ridges: [],
  lakes: [
    ...([
      [40, 160, 6],
      [60, 104, 5],
    ] as [number, number, number][]).flatMap(([x, z, r]): [number, number, number][] => [[x, z, r], [...refl([x, z]), r]]),
  ],
  seats: [
    { start: [32, 220], vein: [44, 209], ley: [20, 234], village: [54, 199] }, // the corner hall, on the line (each its own reflection)
    { start: WEST.start, vein: WEST.vein, ley: WEST.ley },
    { start: reflTile(WEST.start, 4), vein: reflTile(WEST.vein, 3), ley: reflTile(WEST.ley, 2) },
  ],
  plateaus: [],
  picks: { natural: 3, lanes: 4, villages: 6, leys: 3, ruins: 6 },
  classic: {
    mines: [
      [66, 186, 45000, 8], // between the corner hall and the field (on the line)
      [36, 70, 50000, 8], // the west hall's far vein
      [reflTile([36, 70], 3)[0], reflTile([36, 70], 3)[1], 50000, 8],
      [40, 140, 45000, 8], // between the corner and west halls
      [reflTile([40, 140], 3)[0], reflTile([40, 140], 3)[1], 45000, 8],
      [100, 136, 65000, 7], // rich, by the Rush Bridge (on the line)
    ],
    villages: both([
      [24, 150],
      [70, 110],
    ]),
    leys: both([[50, 90]]),
    lairs: [[106, 140], [20, 50], refl([20, 50])],
  },
  zones: {
    natural: [[66, 186], [40, 140], refl([40, 140])],
    lanes: both([
      [36, 70],
      [80, 120],
      [16, 40],
    ]),
    lairs: [
      { lair: [106, 140], vein: [100, 136] },
      { lair: [20, 50], vein: [12, 40] },
      { lair: refl([20, 50]), vein: refl([12, 40]) },
      { lair: [60, 80], vein: [52, 72] },
      { lair: refl([60, 80]), vein: refl([52, 72]) },
    ],
    villages: both([
      [24, 150],
      [70, 110],
      [44, 50],
    ]),
    leys: both([
      [50, 90],
      [86, 150],
    ]),
    ruins: both([
      [52, 176],
      [34, 96],
      [90, 140],
    ]),
  },
  routes: () => {
    const west: P[][] = [
      // the west hall to the corner hall, and on to the backwater ford
      [[16, 122], [26, 170], [34, 220]],
      [[26, 170], [72, 139], [98, 120]],
      // the west hall up the flank to the fords
      [[16, 112], [24, 80], [40, 46]],
      [[24, 80], [72, 78]],
    ];
    return [...west, ...west.map((r) => r.map(refl)), [[36, 216], [66, 186], [104, 130]]];
  },
  woods: [
    [12, 244, 10],
    ...bothR([
      [8, 170, 9],
      [44, 30, 10],
      [90, 70, 8],
      [60, 128, 6],
    ]),
  ],
};

export function generateMirefields(map: GameMap, seed: number, layout = 0) {
  generateDuel(map, seed, layout, MIREFIELDS);
  // the medley's Warcraft nod (docs/MAP-HOMAGES.md): by the near Rush Bridge a Mending Spring on this side's bank and a
  // Still Pool on the far one, each beside the bridge's foot, upstream; the far bridge has their half-turned twins, so
  // each side has a spring at one bridge and a pool at the other
  for (const [want, list] of [[[106, 120], map.springs], [[120, 106], map.pools]] as [P, { tx: number; tz: number }[]][]) {
    const at = basinNear(map, want);
    if (at) list.push({ tx: at[0], tz: at[1] }, { tx: M - 1 - at[0], tz: M - 1 - at[1] });
  }
  // and Stray Flocks out in the reeds (Flocks.ts): one before the west hall and its reflection before the south, one on
  // the line before the corner hall, and the far side's half-turned twins
  map.flocks.push(...strayFlocks(map, [56, 116]), ...strayFlocks(map, [62, 193], true));
}

/** The nearest 2×2 spot to `want` (within 4 tiles) that is open land off the road with a tile clear round it, and clear
 * of every site, whose half-turned twin is too. */
function basinNear(map: GameMap, [wx, wz]: P): P | null {
  const sites = [...map.mines, ...map.villages, ...map.lairs].map((v) => ({ ...v, s: 3 })).concat([...map.leys, ...map.ruins].map((v) => ({ ...v, s: 2 })));
  const open = (tx: number, tz: number) => {
    for (let z = tz - 1; z < tz + 3; z++) for (let x = tx - 1; x < tx + 3; x++) if (!map.landFree(x, z) || map.road[z * N + x]) return false;
    return sites.every((o) => o.tx >= tx + 5 || o.tx + o.s + 3 <= tx || o.tz >= tz + 5 || o.tz + o.s + 3 <= tz);
  };
  let best: P | null = null;
  for (let tz = wz - 4; tz <= wz + 4; tz++)
    for (let tx = wx - 4; tx <= wx + 4; tx++) {
      if (!open(tx, tz) || !open(M - 1 - tx, M - 1 - tz)) continue;
      if (!best || dhypot(tx - wx, tz - wz) < dhypot(best[0] - wx, best[1] - wz)) best = [tx, tz];
    }
  return best;
}
