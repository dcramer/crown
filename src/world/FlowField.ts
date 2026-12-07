import { N, tc, toTile } from './GameMap';
import { DX, DZ, type PathPoint, type Pathfinder } from './Pathfinder';

/**
 * The search's costs are whole numbers, tenths of a step: 10 straight, 14 diagonal, half again through woods. That
 * lets it keep its frontier in buckets by key (Dial's queue) rather than a heap, so a tile costs a few array writes.
 */
const STEP = [10, 10, 10, 10, 14, 14, 14, 14];
/** Keys pending at once lie within one move's cost plus the heuristic's change across it, under this. */
const RING = 64;
/** How far past the soldiers (tenths of a step) a field is laid, for those who stray or fall behind. */
const MARGIN = 80;

/** Scratch for the search, shared by every field (one is made at a time): the bucket ring, its entries, each tile's key. */
let head: Int32Array | null = null;
let entTile: Int32Array | null = null;
let entNext: Int32Array | null = null;
let keys: Int32Array | null = null;
let sought: Uint8Array | null = null;

/** Which ground a field is laid over: open land, land and woods (forest walkers), or land without bridges (the Colossus). */
export type Domain = 'land' | 'wood' | 'heavy';

/**
 * Distance-to-goal over the grid, searched out from one goal tile. An army ordered to one place
 * shares a single field: each soldier walks downhill from wherever it stands, so a hundred-unit
 * order costs one search instead of a hundred.
 *
 * Given the tiles it must `reach` (the soldiers' own), the search is an A* from the goal toward
 * them, and stops a margin past the last: it lays a corridor from the soldiers to the goal rather
 * than the whole map, and every tile it settles still has its exact distance. With none, it lays
 * the whole map (Dijkstra).
 *
 * A field stays a good guide after the map changes (a farm raised, a chest picked up, the mere freezing): `pathFrom`
 * steps round ground shut since it was made, and says so (null) only when the change leaves no way down from here,
 * the cue to remake it (Unit.flowPath).
 */
export class FlowField {
  readonly dist = new Float32Array(N * N).fill(Infinity);
  readonly goal: number;
  readonly made: number;

  constructor(
    private pf: Pathfinder,
    readonly domain: Domain,
    gtx: number,
    gtz: number,
    readonly version: number,
    now: number,
    readonly reach: readonly number[] = [],
  ) {
    this.goal = gtz * N + gtx;
    this.made = now;
    const dist = this.dist;
    const steps = pf.grid();
    const heads = (head ??= new Int32Array(RING));
    const tile = (entTile ??= new Int32Array(N * N * 4));
    const next = (entNext ??= new Int32Array(N * N * 4));
    const key = (keys ??= new Int32Array(N * N));
    const want = (sought ??= new Uint8Array(N * N));
    heads.fill(-1);
    // the heuristic: octile distance to the soldiers' middle, less their spread. It never overestimates the way to
    // the nearest of them, and changes by no more than a step costs, so each tile is settled at its exact distance.
    // (a soldier on shut ground starts from beside it: pathFrom looks a few tiles round, inside the margin)
    let pending = 0,
      mx = 0,
      mz = 0;
    for (const t of reach)
      if (steps[t] !== 0 && !want[t]) {
        want[t] = 1;
        pending++;
        mx += t % N;
        mz += (t / N) | 0;
      }
    const aim = pending > 0;
    mx /= pending || 1;
    mz /= pending || 1;
    let spread = 0;
    if (aim) for (const t of reach) if (want[t]) spread = Math.max(spread, octile(Math.abs((t % N) - mx), Math.abs(((t / N) | 0) - mz)));
    const hf = (i: number) => (aim ? Math.max(0, Math.floor(octile(Math.abs((i % N) - mx), Math.abs(((i / N) | 0) - mz)) - spread)) : 0);
    // entries: a tile pushed again at a lower key leaves its old entry behind, skipped when its bucket comes round
    let at = hf(this.goal),
      stop = Infinity;
    dist[this.goal] = 0;
    key[this.goal] = at;
    tile[0] = this.goal;
    next[0] = -1;
    heads[at % RING] = 0;
    let used = 1,
      live = 1;
    while (live > 0 && at <= stop) {
      const b = at % RING;
      const e = heads[b];
      if (e < 0) {
        at++;
        continue;
      }
      heads[b] = next[e];
      live--;
      const cur = tile[e];
      if (key[cur] !== at) continue;
      key[cur] = -1; // settled
      if (want[cur]) {
        want[cur] = 0;
        if (--pending === 0) stop = at + MARGIN;
      }
      const d0 = dist[cur];
      const cx = cur % N,
        cz = (cur / N) | 0;
      for (let k = 0; k < 8; k++) {
        const nx = cx + DX[k],
          nz = cz + DZ[k];
        if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
        const ni = nz * N + nx;
        const sc = steps[ni];
        if (sc === 0) continue;
        // no corner cutting, matching the A* pathfinder
        if (k >= 4 && (steps[cz * N + nx] === 0 || steps[nz * N + cx] === 0)) continue;
        // (a settled tile never passes: its dist is already no more than d0)
        const nd = d0 + (sc === 1 ? STEP[k] : Math.round(STEP[k] * sc));
        if (!(nd < dist[ni]) || used >= tile.length) continue;
        dist[ni] = nd;
        const kn = nd + hf(ni);
        key[ni] = kn;
        tile[used] = ni;
        next[used] = heads[kn % RING];
        heads[kn % RING] = used++;
        live++;
      }
    }
    // (tiles it never reached: out of reach of the goal)
    if (pending) for (const t of reach) want[t] = 0;
  }

  reaches(tx: number, tz: number) {
    return tx >= 0 && tz >= 0 && tx < N && tz < N && this.dist[tz * N + tx] < Infinity;
  }

  /** The tile a soldier at (tx,tz) sets out from down this field: its own, or a step off shut ground; null if neither is on it. */
  start(tx: number, tz: number): [number, number] | null {
    if (this.reaches(tx, tz)) return [tx, tz];
    const o = this.pf.nearestOpen(tx, tz, 3);
    return o && this.reaches(o[0], o[1]) ? o : null;
  }

  /**
   * Waypoints from (sx,sz) toward (gx,gz), which should lie near the field's goal (a soldier's
   * slot in the formation). Walks downhill until the slot is in plain sight, then heads straight
   * for it; corners are smoothed by line of sight. A slot the goal can't see is reached up its own way down the
   * field. Null when the start can't reach the goal, when a field laid as a corridor never reached the slot, or when
   * ground shut since the field was made leaves no way further down (a mere thawed, a wall raised across the way).
   */
  pathFrom(sx: number, sz: number, gx: number, gz: number): PathPoint[] | null {
    const pf = this.pf;
    const st = this.start(toTile(sx), toTile(sz));
    if (!st) return null;
    const [tx, tz] = st;
    // a slot in the water or a wood stands on the nearest ground to it, not on the field's one goal tile, so a
    // formation spread over a shore lines the shore rather than crowding one spot
    if (pf.blocked(toTile(gx), toTile(gz))) {
      const o = pf.nearestOpen(toTile(gx), toTile(gz), 4);
      if (o && this.reaches(o[0], o[1])) {
        gx = tc(o[0]);
        gz = tc(o[1]);
      }
    }
    const gTile = toTile(gz) * N + toTile(gx);
    const slotOpen = !pf.blocked(toTile(gx), toTile(gz));
    const tiles: number[] = [tz * N + tx];
    let cur = tiles[0],
      seen = false;
    for (let steps = 0; steps < N * 4; steps++) {
      if (slotOpen && (cur === gTile || (steps % 3 === 0 && pf.los(cur, gTile)))) {
        seen = true;
        break;
      }
      if (cur === this.goal) {
        // (on a third step the check above has just looked)
        seen = slotOpen && steps % 3 !== 0 && pf.los(cur, gTile);
        break;
      }
      cur = this.down(cur);
      // short of the goal with nowhere lower to step: the ground has shut across the field's way
      if (cur < 0) return null;
      tiles.push(cur);
    }
    // a slot a whole-map field never reached is shut in, behind a wall: the way ends at the goal, outside it (below).
    // A field laid toward its soldiers is only a corridor, and knows nothing past its edge: a slot off it (one handed a
    // unit with a field kept from an earlier order) isn't this field's to lead to, and the caller searches the way.
    if (slotOpen && this.dist[gTile] === Infinity && this.reach.length) return null;
    // the last leg to the slot is smoothed with the rest: seen from where the walk stopped, the slot may not be seen
    // from the corner before it, and a straight leg past a cliff's edge walks into the face for good. At the goal with
    // the slot out of sight (up a cliff from it; a field kept from an earlier order), the slot's own way down the field,
    // walked back up from where it meets ours, is the last stretch.
    if (slotOpen && cur !== gTile && this.dist[gTile] < Infinity) {
      if (seen) tiles.push(gTile);
      else {
        const up: number[] = [];
        let t = gTile,
          at: number;
        while ((at = onWay(this.dist, tiles, t)) < 0) {
          up.push(t);
          t = this.down(t);
          if (t < 0) return null;
        }
        tiles.length = at + 1;
        for (let i = up.length - 1; i >= 0; i--) tiles.push(up[i]);
      }
    }
    const out: PathPoint[] = [];
    let anchor = 0;
    for (let i = 1; i < tiles.length; i++) {
      if (!pf.los(tiles[anchor], tiles[i])) {
        anchor = i - 1;
        out.push({ x: tc(tiles[anchor] % N), z: tc((tiles[anchor] / N) | 0) });
      }
    }
    if (slotOpen && this.dist[gTile] < Infinity) out.push({ x: gx, z: gz });
    else out.push({ x: tc(cur % N), z: tc((cur / N) | 0) });
    return out;
  }

  /** The open neighbour one step lower down the field from tile `i`, or -1 if none. */
  private down(i: number): number {
    const pf = this.pf,
      dist = this.dist;
    const cx = i % N,
      cz = (i / N) | 0;
    let best = -1,
      bd = dist[i];
    for (let k = 0; k < 8; k++) {
      const nx = cx + DX[k],
        nz = cz + DZ[k];
      if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
      const ni = nz * N + nx;
      if (dist[ni] < bd) {
        // (a tile the field once crossed may be shut now: blocked costs nothing on a field made since)
        if (pf.blocked(nx, nz) || (k >= 4 && (pf.blocked(cx + DX[k], cz) || pf.blocked(cx, cz + DZ[k])))) continue;
        bd = dist[ni];
        best = ni;
      }
    }
    return best;
  }
}

/** Where tile `t` stands on a way walked down a field (each tile strictly lower than the last), or -1. */
function onWay(dist: Float32Array, way: number[], t: number) {
  const d = dist[t];
  let lo = 0,
    hi = way.length - 1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1,
      dm = dist[way[m]];
    if (dm === d) return way[m] === t ? m : -1;
    if (dm > d) lo = m + 1;
    else hi = m - 1;
  }
  return -1;
}

/** Tenths of a step between two points dx, dz tiles apart, on the field's own costs. */
function octile(dx: number, dz: number) {
  return 10 * (dx + dz) - 6 * Math.min(dx, dz);
}
