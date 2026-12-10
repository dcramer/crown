/**
 * Where an AI lays a building at home: a town, not a placement grid. As in an AoE2 player's base, the houses go in
 * rows along the back and the sides, touching each other; the production buildings stand in a row on the side the
 * foe comes from; the rest close by the hall, to its flanks; and a lane is left round every block. The ring search it
 * replaced scattered each building a tile from every other, every way round the hall: a chessboard of cottages.
 */
import { buildingDef, type BuildingDef, type BuildingKey } from '../core/defs';
import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import type { Building } from '../entities/Building';
import { dhypot } from '../core/dmath';
import { N } from '../world/GameMap';

type Role = 'house' | 'front' | 'flank';

/** What a building is to the town: supply (houses), production (the front row), or anything else (beside the hall). */
function roleOf(def: BuildingDef): Role {
  if (def.trains?.length) return 'front';
  if (def.food && !def.weapon) return 'house';
  return 'flank';
}

/** How far the search reaches from the hall's middle, in tiles, and the sort keys it reuses (no allocation a call). */
const REACH = 18;
const SIDE = 2 * REACH + 1;
const keys = new Float64Array(SIDE * SIDE);
/** The most houses in one row: a block of four leaves room to walk round it. */
const ROW = 4;
/** Sites our workers are on their way to lay (not yet on the map): a house ordered a second ago counts as standing. */
const MAX_PLANS = 32;
const planKey: BuildingKey[] = [];
const plan = new Int32Array(MAX_PLANS * 3);
let plans = 0;

export interface TownSite {
  /** Placeable, off the veins, seats and the lanes between them (Economy.fits after Economy.nearKeep). */
  fits(key: BuildingKey, tx: number, tz: number, size: number): boolean;
}

/** `lane`: the tiles kept clear round a block (the Gnash keep two, for their Hogvesters). */
export function townSpot(g: Game, p: Player, hall: Building, key: BuildingKey, site: TownSite, lane = 1): [number, number] | null {
  const def = buildingDef(p.faction, key);
  const role = roleOf(def);
  const size = def.size;
  const hx = hall.tx + hall.size / 2,
    hz = hall.tz + hall.size / 2;
  // the front: toward the nearest foe's start (known from the map, as in any classic RTS), else the map's middle
  let fx = N / 2 - hx,
    fz = N / 2 - hz,
    best = Infinity;
  for (const q of g.players)
    if (q.team !== p.team && !g.allied(q.team, p.team) && !q.defeated && g.map.starts[q.team]) {
      const s = g.map.starts[q.team];
      const d = dhypot(s.tx + 2 - hx, s.tz + 2 - hz);
      if (d < best) {
        best = d;
        fx = s.tx + 2 - hx;
        fz = s.tz + 2 - hz;
      }
    }
  const fl = dhypot(fx, fz) || 1;
  fx /= fl;
  fz /= fl;
  plans = 0;
  for (const u of p.units) {
    const o = u.order;
    if (u.dead || o.type !== 'build' || plans >= MAX_PLANS) continue;
    planKey[plans] = o.key;
    plan[plans * 3] = o.tx;
    plan[plans * 3 + 1] = o.tz;
    plan[plans * 3 + 2] = buildingDef(p.faction, o.key).size;
    plans++;
  }
  const hr = hall.size / 2;
  const half = size / 2;
  // (and their Moonwells stand apart and all round, pools in a glade, not a row at the back a raid takes in one pass)
  const grows = p.faction === 'wild';
  const rows = role === 'house' && !grows;
  let n = 0;
  for (let dz = -REACH; dz <= REACH; dz++)
    for (let dx = -REACH; dx <= REACH; dx++) {
      // the footprint's middle, from the hall's middle (tiles)
      const tx = Math.floor(hx + dx - half),
        tz = Math.floor(hz + dz - half);
      const rx = tx + half - hx,
        rz = tz + half - hz;
      // an apron of three tiles round the hall, where the workers come and go
      const gap = Math.max(Math.abs(rx), Math.abs(rz)) - hr - half;
      if (gap < 3) continue;
      const d = dhypot(rx, rz);
      const along = rx * fx + rz * fz,
        side = Math.abs(rz * fx - rx * fz);
      let s: number;
      if (role === 'house') s = d + (grows ? 0 : 1.2 * Math.max(0, along + hr));
      else if (role === 'front') s = 1.5 * Math.abs(along - (hr + half + 5)) + 0.6 * side;
      else s = d + 0.8 * Math.abs(along);
      // the Night Elms' base grows out of the wood (docs/factions/thornwild.md): each tree beside it draws it in
      if (grows) s -= 0.3 * Math.min(6, treesBy(g, tx, tz, size));
      // (a little of the tile's own, the same each game, so equal spots don't line up in a lattice)
      s += ((((tx * 73856093) ^ (tz * 19349663)) >>> 0) % 997) / 997 * 0.6;
      keys[n++] = Math.floor((s + 64) * 32) * 4096 + ((dz + REACH) * SIDE + (dx + REACH));
    }
  keys.fill(Infinity, n);
  keys.sort();
  for (let i = 0; i < n; i++) {
    const idx = keys[i] % 4096;
    const dx = (idx % SIDE) - REACH,
      dz = Math.floor(idx / SIDE) - REACH;
    const tx = Math.floor(hx + dx - half),
      tz = Math.floor(hz + dz - half);
    if (!site.fits(key, tx, tz, size) || planned(tx, tz, size)) continue;
    if (rows ? !houseRing(g, p, key, tx, tz, size, hx, hz, lane) : !ringClear(g, tx, tz, size, lane)) continue;
    return [tx, tz];
  }
  return null;
}

/** A lane all round. */
function ringClear(g: Game, tx: number, tz: number, size: number, lane: number) {
  const m = g.map;
  for (let z = tz - lane; z < tz + size + lane; z++)
    for (let x = tx - lane; x < tx + size + lane; x++) {
      if (x >= tx && x < tx + size && z >= tz && z < tz + size) continue;
      if (m.occupied[z * N + x] || planned(x, z, 1)) return false;
    }
  return true;
}

/** Tree tiles in the ring of tiles round an `s`-square at (tx, tz). */
function treesBy(g: Game, tx: number, tz: number, s: number) {
  const t = g.map.trees;
  let n = 0;
  for (let z = tz - 1; z <= tz + s; z++)
    for (let x = tx - 1; x <= tx + s; x++)
      if ((x < tx || x >= tx + s || z < tz || z >= tz + s) && x >= 0 && z >= 0 && x < N && z < N && t[z * N + x]) n++;
  return n;
}

/** Does an `s`-square at (tx, tz) overlap a planned site? */
function planned(tx: number, tz: number, s: number) {
  for (let i = 0; i < plans; i++) {
    const px = plan[i * 3],
      pz = plan[i * 3 + 1],
      ps = plan[i * 3 + 2];
    if (tx < px + ps && tx + s > px && tz < pz + ps && tz + s > pz) return true;
  }
  return false;
}

/**
 * A house's lane, but for the ends of its row: it may touch a house of its own lined up beside it, along the row's
 * way round the hall (a row on the hall's east or west runs north and south), while the row stays four or fewer.
 */
function houseRing(g: Game, p: Player, key: BuildingKey, tx: number, tz: number, size: number, hx: number, hz: number, lane: number) {
  const m = g.map;
  const alongX = Math.abs(tz + size / 2 - hz) >= Math.abs(tx + size / 2 - hx);
  let row = 1;
  for (let z = tz - lane; z < tz + size + lane; z++)
    for (let x = tx - lane; x < tx + size + lane; x++) {
      if (x >= tx && x < tx + size && z >= tz && z < tz + size) continue;
      if (!m.occupied[z * N + x] && !planned(x, z, 1)) continue;
      // an end of the row: the side strip (no corner), with a house of ours square on to it
      const endX = (x < tx || x >= tx + size) && z >= tz && z < tz + size,
        endZ = (z < tz || z >= tz + size) && x >= tx && x < tx + size;
      if (alongX ? !endX : !endZ) return false;
      const dir = alongX ? (x < tx ? -1 : 1) : z < tz ? -1 : 1;
      if (!houseAt(p, key, alongX ? tx + dir * size : tx, alongX ? tz : tz + dir * size)) return false;
    }
  for (let dir = -1; dir <= 1; dir += 2)
    for (let k = 1; k <= ROW && houseAt(p, key, alongX ? tx + dir * k * size : tx, alongX ? tz : tz + dir * k * size); k++) row++;
  return row <= ROW;
}

function houseAt(p: Player, key: BuildingKey, tx: number, tz: number) {
  for (const b of p.buildings) if (!b.dead && b.key === key && b.tx === tx && b.tz === tz) return true;
  for (let i = 0; i < plans; i++) if (planKey[i] === key && plan[i * 3] === tx && plan[i * 3 + 1] === tz) return true;
  return false;
}

