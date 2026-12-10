/**
 * "The Wheelfen": four against four from the corners, 256×256 tiles, four-fold rotationally symmetric (many.ts).
 *
 * Layout (the south-west corner; the others are it turned a quarter at a time):
 * - two halls to a corner, one under each river arm; allies hold opposite corners, so a team is split by the fen;
 * - four rivers run from a mere at the heart to the middle of each edge and quarter the map, each crossed by a
 *   bridge near the edge and a ford halfway in, so the corners next to yours are the foe's;
 * - marsh along the rivers and round the mere, a rich vein under a lair on each corner's shore of it.
 * Twist: the Wellwrights' Wheel. A water-wheel on a pier in the mere still drives their sluices: at each bell it
 * drains one causeway across the mere and floods the other, so it joins one pair of opposite corners at a time
 * (src/core/Shifts.ts, 'sluice'). A Tar Derrick on the pier pays whoever holds it (src/core/Sites.ts), and Wild
 * Bitterium lies in each corner's fen, a field toward each hall's ford (src/world/bitterium.ts).
 */
import { Ground, N, type GameMap } from './GameMap';
import { layWild } from './bitterium';
import { generateMany, type ManySpec, type P } from './many';

/** The mere's radius, the pier's at its heart, and the Wheel's half-width (tiles). */
const WHEEL = { mere: 25, pier: 4, half: 1.6 };

/** A corner's two halls are mirror images across its diagonal: the south-west seat's point, and its twin's. */
const m = ([x, z]: P): P => [256 - z, 256 - x];
const twin = (p: P): P[] => [p, m(p)];
const twins = (r: [number, number, number]): [number, number, number][] => [r, [...m([r[0], r[1]]), r[2]]];

const WHEELFEN: ManySpec = {
  k: 4,
  angle: (Math.PI * 3) / 4,
  // corners in seat order: south-west and north-east are one team, north-west and south-east the other
  order: [0, 2, 1, 3],
  seats: [
    { hall: [34, 172], vein: [20, 182], ley: [46, 186] },
    { hall: m([34, 172]), vein: m([20, 182]), ley: m([46, 186]) },
  ],
  lakes: [[128, 128, WHEEL.mere]],
  rivers: [
    // the south arm, mere to edge (its turns are the west, north and east arms)
    // straight, so each corner stays its own mirror image across its diagonal; noise roughens the banks
    { pts: [[128, 150], [128, 262]], w: 3.6, bridges: [[128, 230]], fords: [[128, 180]] },
  ],
  massifs: [
    [13, 243, 16, 12, Math.PI / 4], // the corner behind both halls
  ],
  ridges: [],
  plateaus: [],
  marsh: [
    [98, 158, 10],
    [60, 196, 6],
  ],
  riverMarsh: true,
  roads: [
    // hall to hall, round the corner
    [[36, 176], [51, 205], m([36, 176])],
    // each hall to the crossings on its arm
    [[38, 168], [44, 146], [38, 136]],
    [m([38, 168]), m([44, 146]), m([38, 136])],
    // and down the diagonal to the Wheel's landing
    [[51, 205], [80, 176], [106, 150]],
  ],
  woods: [...twins([8, 210, 12]), ...twins([62, 168, 7])],
  hedges: [],
  clear: [[105, 151, 7]],
  wood: -0.06,
  mines: [
    [40, 216, 45000, 7], // shared natural, in the corner between the halls
    ...twin([72, 140]).map((p): [number, number, number, number] => [...p, 50000, 7]), // by each hall's ford
    [86, 170, 62000, 6], // rich, on the mere's shore
  ],
  villages: [
    ...twin([16, 140]), // by each hall's bridge
    [66, 190], // between the halls
  ],
  leys: twin([96, 146]), // contested, on the shore either side of the landing
  lairs: [[94, 162]], // by the rich vein
  ruins: [
    ...([[50, 140, 0], [72, 152, 1], [56, 192, 2]] as [number, number, 0 | 1 | 2][]).flatMap(([x, z, k]) => twin([x, z]).map((p): [number, number, 0 | 1 | 2] => [...p, k])),
  ],
  drift: 4,
  mirror: true,
  after(map, t) {
    // the pier at the heart, and the two causeways across the mere on the diagonals, flooded until the first bell
    // (Shifts 'sluice'). Which pair of corners the wheel joins first is the layout's draw.
    const c = 128,
      r = WHEEL.mere + 4;
    const ways: number[][] = [[], []];
    for (let z = c - r; z < c + r; z++)
      for (let x = c - r; x < c + r; x++) {
        const dx = x + 0.5 - c,
          dz = z + 0.5 - c;
        const i = t.at(x, z);
        if (dx * dx + dz * dz < WHEEL.pier * WHEEL.pier) {
          map.ground[i] = Ground.Dirt;
          continue;
        }
        const g = map.ground[i];
        if (g !== Ground.Water && g !== Ground.Shallow) continue;
        // across each diagonal: south-west to north-east (0), north-west to south-east (1)
        if (Math.abs(dx + dz) * Math.SQRT1_2 < WHEEL.half) ways[0].push(i);
        else if (Math.abs(dx - dz) * Math.SQRT1_2 < WHEEL.half) ways[1].push(i);
      }
    const first = t.layout & 1;
    ways.forEach((tiles, k) => {
      for (const i of tiles) map.ground[i] = Ground.Water;
      map.shifts.push({ kind: 'sluice', tiles, phase: k ^ first });
    });
    // the Command & Conquer homage (docs/MAP-HOMAGES.md): a Tar Derrick on the pier, the heart of the turn, reached
    // only over a drained causeway, so whichever pair of corners the wheel joins can take it until the next bell
    map.derricks.push({ tx: c - 1, tz: c - 1 });
  },
};

export function generateWheelfen(map: GameMap, seed: number, sides: number, layout: number) {
  generateMany(map, seed, sides, layout, WHEELFEN);
  // Wild Bitterium (the Command & Conquer lean): a field in each corner's fen toward each hall's ford, mirrored across
  // the corner's diagonal and turned a quarter at a time
  const mirror = ([x, z]: P): P => [N - 1 - z, N - 1 - x],
    turn = ([x, z]: P): P => [N - 1 - z, x];
  layWild(map, [70, 160], (p) => [p, turn(p), turn(turn(p)), turn(turn(turn(p)))].flatMap((q) => [q, mirror(q)]));
}
