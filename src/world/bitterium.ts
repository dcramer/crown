/**
 * Wild Bitterium on the maps that lean toward Command & Conquer (docs/MAP-HOMAGES.md, the user's decision of
 * 2026-12-01): where a map lays its fields. The fields themselves are the Gnash's (`Gnash.ts wild`), raised by Game.
 */
import { N, type GameMap } from './GameMap';
import { dhypot } from '../core/dmath';

type P = [number, number];

/** All a wild field gives: a fifth blooms at once, the rest regrows into what's stripped. */
export const WILD_GOLD = 6000;

/**
 * A field at the tile nearest `mark` whose 7×7 lies on open ground off the road with no site's middle within 10 tiles, and one at
 * each of that tile's `images` under the map's symmetry, which must fit too; their trees are cut. False if none does
 * within 12 tiles.
 */
export function layWild(map: GameMap, [mx, mz]: P, images: (p: P) => P[]): boolean {
  // each site's middle (3×3, 2×2 and the 1×1 vents)
  const mid = (s: number) => (v: { tx: number; tz: number }) => ({ x: v.tx + s / 2, z: v.tz + s / 2 });
  const sites = [...[...map.mines, ...map.villages, ...map.lairs].map(mid(3)), ...[...map.leys, ...map.ruins, ...map.derricks].map(mid(2)), ...map.vents.map(mid(1))];
  const open = ([tx, tz]: P) => {
    for (let z = tz - 3; z <= tz + 3; z++) for (let x = tx - 3; x <= tx + 3; x++) if (!map.woodFree(x, z) || map.road[z * N + x]) return false;
    return sites.every((o) => dhypot(o.x - tx - 0.5, o.z - tz - 0.5) > 10);
  };
  for (let r = 0; r < 12; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const all = images([mx + dx, mz + dz]);
        if (!all.every(open)) continue;
        for (const [tx, tz] of all) {
          map.bitterium.push({ tx, tz, gold: WILD_GOLD });
          // (crystal grows under no tree: the field is a clearing)
          for (let z = tz - 3; z <= tz + 3; z++) for (let x = tx - 3; x <= tx + 3; x++) map.trees[z * N + x] = 0;
        }
        return true;
      }
  return false;
}
