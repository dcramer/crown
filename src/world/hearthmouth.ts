/**
 * "The Hearthmouth": eight sides, each for itself, 256×256 tiles, eight-fold rotationally symmetric (many.ts).
 * Where the Ring keeps its halls on a ring and a lake at the heart, this one turns them inward:
 *
 * - eight valleys like the spokes of a wheel, walled from each other by long ridges, a hall at the back of each;
 * - a narrow back pass through each ridge, near the rim: the only way to a neighbour that misses the middle;
 * - every valley opens through a gap in a crater wall onto the Hearth floor, the richest ground on the map;
 * - at the very heart, the Hearthmouth itself: a pit where the Deep Hearth's heat leaks up.
 * - the Hearth floor's veins are Bright Seams (src/core/Seams.ts).
 * Twist: the Spill (src/core/Spill.ts). The pit spills its brood on whoever stands strongest, and late in the war on the weakest.
 */
import type { GameMap } from './GameMap';
import { dcos, dhypot, dsin } from '../core/dmath';
import { generateMany, type ManySpec, type P } from './many';

/** A point `r` tiles from the centre, `deg` degrees round from the south (sector 0's middle), clockwise from above. */
const pol = (r: number, deg: number): P => {
  const a = Math.PI / 2 + (deg * Math.PI) / 180;
  return [128 + dcos(a) * r, 128 + dsin(a) * r];
};
/** The pit's radius, the crater wall's, and the half-sector the ridges stand on (degrees). */
export const HEARTH = { pit: 10, wall: 38, edge: 22.5 };

const HEARTHMOUTH: ManySpec = {
  k: 8,
  angle: Math.PI / 2,
  seats: [{ hall: pol(98, 0), vein: pol(106, -9), ley: pol(94, 10) }],
  lakes: [[128, 128, HEARTH.pit]],
  rivers: [],
  massifs: [],
  ridges: [
    // the valley walls, on the sector edges, from the crater to the rim; a back pass near the rim
    { pts: [pol(HEARTH.wall, HEARTH.edge), pol(126, HEARTH.edge)], w: 3.4, pass: [pol(110, HEARTH.edge)], passR: 6.5 },
    // the crater wall, a gap where each valley comes in
    { pts: [pol(HEARTH.wall, -HEARTH.edge), pol(HEARTH.wall, -12), pol(HEARTH.wall, 0), pol(HEARTH.wall, 12), pol(HEARTH.wall, HEARTH.edge)], w: 2.8, pass: [pol(HEARTH.wall, 0)], passR: 8 },
  ],
  plateaus: [
    // the hall's shelf, a ramp down toward the mouth
    { c: pol(100, 0), rx: 20, rz: 20, ramps: [pol(82, -4)], rampW: 6.5 },
  ],
  marsh: [],
  roads: [
    // the valley road: hall to mouth to the pit's shore
    [pol(94, 0), pol(80, -4), pol(60, 4), pol(HEARTH.wall, 0), pol(HEARTH.pit + 5, 0)],
    // and round the Hearth floor
    [pol(HEARTH.pit + 9, -HEARTH.edge), pol(HEARTH.pit + 9, 0), pol(HEARTH.pit + 9, HEARTH.edge)],
  ],
  woods: [
    [...pol(70, 15), 7],
    [...pol(118, -14), 10],
  ],
  hedges: [],
  clear: [
    [128, 128, HEARTH.wall - 3], // the Hearth floor: ash, no trees
  ],
  wood: -0.08,
  rim: 124,
  mines: [
    [...pol(74, -11), 45000, 7], // the valley's own, down the shelf
    [...pol(52, 13), 50000, 7], // short of the mouth
    [...pol(25, HEARTH.edge), 65000, 5], // the Hearth floor, between two mouths
  ],
  villages: [pol(62, -10)],
  leys: [pol(HEARTH.pit + 6, 12)],
  lairs: [pol(46, -12)],
  ruins: [
    [...pol(84, 14), 0],
    [...pol(58, 0), 1],
    [...pol(104, -15), 2],
  ],
  drift: 3,
  after(map) {
    map.spill = { x: 128, z: 128, r: HEARTH.pit };
    // the tower-defence medley's StarCraft nod (docs/MAP-HOMAGES.md): the Hearth floor's veins, inside the crater wall,
    // are Bright Seams (src/core/Seams.ts)
    for (const v of map.mines) if (dhypot(v.tx + 1.5 - 128, v.tz + 1.5 - 128) < HEARTH.wall) map.seams.push({ tx: v.tx, tz: v.tz });
  },
};

export function generateHearthmouth(map: GameMap, seed: number, sides: number, layout: number) {
  generateMany(map, seed, sides, layout, HEARTHMOUTH);
}
