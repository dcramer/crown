/**
 * "The Long Ice": a 2v2 map in the winter theme, 256×256 tiles (built by duel.ts).
 *
 * Two against two across a frozen river, the river-crossing team map of docs/MAPS.md:
 * - the river runs the crease corner to corner, frozen solid: it can be crossed anywhere, but each of its eight
 *   stretches breaks under a crowd (src/core/Shifts.ts `thin`) and freezes again a minute and a half later;
 * - each side's two halls stand on terraces in its half, the west hall and the south hall, a shared vein between;
 * - spruce woods and outcrops split each half into three lanes down to the ice; rich veins on the banks;
 * - a row of Shallow Seams, small veins quick to work out, on each side's line from its corner to the middle;
 * - the Old Battlefield: wrecks of the last war along each bank, for workers to strip (src/core/Wrecks.ts).
 * Every seat is alike: the west hall's quarter is written out here, the south hall's is its reflection across the
 * line from the south-west corner to the middle, and duel.ts mirrors both for the far side.
 */
import { Ground, N, type GameMap } from './GameMap';
import { generateDuel, type DuelSpec, type P } from './duel';

const M = 255;
/** A point's reflection across the line from the south-west corner to the middle (a tile centre's is N − the other). */
const refl = ([x, z]: P): P => [M + 1 - z, M + 1 - x];
const reflTile = ([x, z]: P, s: number): P => [M - z - s + 1, M - x - s + 1];
const both = (ps: P[]): P[] => ps.flatMap((p) => [p, refl(p)]);
const bothR = (ws: [number, number, number][]) => ws.flatMap(([x, z, r]): [number, number, number][] => [[x, z, r], [...refl([x, z]), r]]);
const bothM = (ms: [number, number, number][]) => ms.flatMap(([x, z, g]): [number, number, number, number][] => [[x, z, g, 8], [...reflTile([x, z], 3), g, 8]]);

const WEST = { start: [30, 132] as P, vein: [32, 120] as P, ley: [16, 146] as P };

const LONG_ICE: DuelSpec = {
  river: null,
  channels: [{ pts: [[-4, -4], [18, 30], [44, 46], [70, 82], [94, 96], [112, 124], [127.5, 127.5]], w: 5 }],
  frozen: 8,
  massifs: [
    [6, 249, 18, 14, 0.7], // the corner behind both halls
    [3, 90, 6, 16, 0], // west edge (its reflection is the south edge)
    [165, 252, 16, 6, 0],
    [62, 96, 10, 5, -0.8], // outcrops splitting the lanes down to the ice
    [refl([62, 96])[0], refl([62, 96])[1], 10, 5, -0.8],
    [92, 150, 8, 5, -0.8],
  ],
  ridges: [],
  lakes: [],
  seats: [
    { start: WEST.start, vein: WEST.vein, ley: WEST.ley },
    { start: reflTile(WEST.start, 4), vein: reflTile(WEST.vein, 3), ley: reflTile(WEST.ley, 2) },
  ],
  plateaus: [
    { c: [32, 136], rx: 18, rz: 16, ramps: [[50, 138], [34, 120]] },
    { c: refl([32, 136]), rx: 16, rz: 18, ramps: [refl([50, 138]), refl([34, 120])] },
  ],
  picks: { natural: 2, lanes: 4, villages: 6, leys: 3, ruins: 4 },
  classic: {
    mines: [
      [70, 182, 45000, 8], // the shared vein between the halls (on the line)
      ...bothM([
        [20, 84, 50000], // up the west edge
        [58, 128, 45000], // below the terrace
      ]),
      [96, 112, 65000, 7], // rich, on the bank
      [reflTile([96, 112], 3)[0], reflTile([96, 112], 3)[1], 65000, 7],
    ],
    villages: both([
      [48, 72],
      [76, 140],
    ]),
    leys: both([[40, 100]]),
    lairs: both([[106, 120], [30, 50]]),
  },
  zones: {
    natural: [[70, 182], [56, 168], [86, 198]],
    lanes: both([
      [20, 84],
      [58, 128],
      [40, 60],
    ]),
    lairs: [
      { lair: [106, 120], vein: [96, 112] },
      { lair: refl([106, 120]), vein: refl([96, 112]) },
      { lair: [30, 50], vein: [18, 40] },
      { lair: refl([30, 50]), vein: refl([18, 40]) },
      { lair: [80, 100], vein: [72, 90] },
    ],
    villages: both([
      [48, 72],
      [76, 140],
      [24, 110],
    ]),
    leys: both([
      [40, 100],
      [66, 64],
    ]),
    ruins: both([
      [60, 150],
      [84, 118],
      [30, 70],
    ]),
  },
  routes: () => {
    const west: P[][] = [
      // east ramp → the shared vein
      [[50, 138], [62, 160], [70, 182]],
      // east ramp → down to the ice at the rich bank
      [[50, 138], [80, 128], [100, 110]],
      // north ramp → up the west edge and down to the ice by the far corner
      [[34, 120], [28, 84], [36, 46], [26, 30]],
    ];
    return [...west, ...west.map((r) => r.map(refl))];
  },
  woods: [
    [20, 232, 16], // the copse behind both halls
    ...bothR([
      [12, 108, 9],
      [50, 52, 12],
      [76, 108, 7],
      [44, 170, 9],
      [86, 160, 7],
    ]),
  ],
};

/** A Shallow Seam's gold: a fifth of a bank vein's, worked out in a few minutes. */
export const SHALLOW = 8000;

export function generateLongIce(map: GameMap, seed: number, layout = 0) {
  generateDuel(map, seed, layout, LONG_ICE);
  // the Supreme Commander homage (docs/MAP-HOMAGES.md, the mass points): Shallow Seams, a row of three small veins on
  // each side's own line from its corner to the middle, so its two halls walk alike to each; the far side's turned
  for (const [tx, tz] of shallowRow(map)) {
    for (const [x0, z0] of [[tx, tz], [M - 2 - tx, M - 2 - tz]]) for (let z = z0 - 1; z < z0 + 4; z++) for (let x = x0 - 1; x < x0 + 4; x++) map.trees[z * N + x] = 0;
    map.mines.push({ tx, tz, gold: SHALLOW }, { tx: M - 2 - tx, tz: M - 2 - tz, gold: SHALLOW });
    map.shallow.push({ tx, tz }, { tx: M - 2 - tx, tz: M - 2 - tz });
  }
  // and the Old Battlefield (the reclaim): the last war's wrecks frozen along each bank, nearer the halls the poorer
  // (src/core/Wrecks.ts); each with its three twins, so both of a side's halls and the far side's find them alike
  for (const [mark, gold] of WRECKS) {
    const at = wreckAt(map, mark);
    if (at) for (const [tx, tz] of twins4(at)) map.wrecks.push({ tx, tz, gold });
  }
}

/** Where the west hall's quarter wants its wrecks along the bank, and the gold in each. */
const WRECKS: [P, number][] = [
  [[44, 62], 150],
  [[60, 80], 250],
  [[74, 94], 400],
];

/** A 2×2 footprint's twins: itself, turned half round, reflected (the south hall's), and that turned. */
const twins4 = ([tx, tz]: P): P[] => [[tx, tz], [M - 1 - tx, M - 1 - tz], [M - 1 - tz, M - 1 - tx], [tz, tx]];

/** The 2×2 spot nearest `mark` on firm land of one level with a tile round it (wood is cut), off the road and the ice,
 * clear of every site and wreck, whose three twins are too, and far enough from both creases to stay four. */
function wreckAt(map: GameMap, [mx, mz]: P): P | null {
  const sites = [...map.mines, ...map.villages, ...map.lairs].map((v) => ({ ...v, s: 3 })).concat([...map.leys, ...map.ruins, ...map.wrecks].map((v) => ({ ...v, s: 2 })));
  const open = (tx: number, tz: number) => {
    for (let z = tz - 1; z < tz + 3; z++)
      for (let x = tx - 1; x < tx + 3; x++) {
        const i = z * N + x;
        if (!map.woodFree(x, z) || map.road[i] || map.ground[i] === Ground.Ice || map.level[i] !== map.level[tz * N + tx]) return false;
      }
    return sites.every((o) => o.tx >= tx + 6 || o.tx + o.s + 4 <= tx || o.tz >= tz + 6 || o.tz + o.s + 4 <= tz);
  };
  for (let r = 0; r < 12; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const tx = mx + dx,
          tz = mz + dz;
        if (Math.abs(tx + tz - (M - 1)) < 8 || Math.abs(tx - tz) < 4) continue;
        const all = twins4([tx, tz]);
        if (!all.every(([x, z]) => open(x, z))) continue;
        for (const [x0, z0] of all) for (let z = z0 - 1; z < z0 + 3; z++) for (let x = x0 - 1; x < x0 + 3; x++) map.trees[z * N + x] = 0;
        return [tx, tz];
      }
  return null;
}

/** Up to three spots on the line tx + tz = M − 2 (a 3×3 footprint's own reflection), each land or wood off the road, one
 * level, with a tile clear round it and clear of every site, as is its half-turned twin; the nearest to the mark first, 7 tiles apart. */
function shallowRow(map: GameMap): P[] {
  const sites = [...map.mines, ...map.villages, ...map.lairs].map((v) => ({ ...v, s: 3 })).concat([...map.leys, ...map.ruins].map((v) => ({ ...v, s: 2 })));
  const open = (tx: number, tz: number) => {
    // (woods are cut back for it: a seam in the spruce is still a seam)
    for (let z = tz - 1; z < tz + 4; z++) for (let x = tx - 1; x < tx + 4; x++) if (!map.woodFree(x, z) || map.road[z * N + x] || map.level[z * N + x] !== map.level[tz * N + tx]) return false;
    return sites.every((o) => o.tx >= tx + 6 || o.tx + o.s + 3 <= tx || o.tz >= tz + 6 || o.tz + o.s + 3 <= tz);
  };
  const row: P[] = [];
  // (from the shared vein's side of the field to short of the river: past 112 a seam's twin is in reach of it)
  for (let d = 0; d < 24 && row.length < 3; d++)
    for (const tx of d ? [92 + d, 92 - d] : [92]) {
      if (tx < 70 || tx > 112) continue;
      const tz = M - 2 - tx;
      if (row.length < 3 && row.every(([x]) => Math.abs(x - tx) >= 7) && open(tx, tz) && open(M - 2 - tx, M - 2 - tz)) row.push([tx, tz]);
    }
  return row;
}
