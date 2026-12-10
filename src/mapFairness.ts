/**
 * Static map fairness (tools/mapcheck.mjs): for one map, seat count and layout, what each seat has within reach
 * on the real pathing grid, with no simulation. It sets a match up (halls, works, neutrals, every building's
 * footprint) and measures from each hall: walking distance to veins, ley stones, villages, ruins, lairs,
 * neutral packs, the centre and every other seat; what lies within distance bands; the narrowest gap on the way
 * out of the base and on the way to the nearest foe; buildable ground near home; and what particular peoples lean on
 * (woods for the Thornwild, open land for rime, ley and ruins for the Wellwrought, lairs for the Free
 * Companies). `compare` then flags any metric whose seats differ beyond a tolerance.
 *
 * Distances are in tiles walked by the land pathfinder's rules (8 ways, no corner cutting, trees and
 * buildings block). `time` weighs each step by the ground's speed (roads quicker, fords and marsh slower).
 */
import { Game } from './core/Game';
import { BUILDINGS, NEUTRAL, type Faction } from './core/defs';
import { Unit } from './entities/Unit';
import { veinGolds } from './core/Veins';
import { Ground, N, type GameMap } from './world/GameMap';
import { FIRE } from './core/Wildfire';
import type { MapId } from './world/maps';

export interface FairnessSpec {
  map?: MapId;
  seats: number;
  layout: number;
  /** An alliance id per seat; absent, every seat stands alone (free for all, or a duel). */
  alliances?: number[];
  /** Map features switched off, by id (`MapInfo.features`). */
  off?: string[];
}

/** One seat's numbers, flat, so seats compare metric by metric. Distances in tiles; null where unreachable. */
export type SeatMetrics = Record<string, number | null>;

export interface FairnessReport {
  map: string;
  mapId: MapId | undefined;
  seats: number;
  layout: number;
  alliances: number[];
  seat: SeatMetrics[];
  /** Walking distance between every pair of halls. */
  between: (number | null)[][];
  ms: number;
}

const SQRT2 = Math.SQRT2;
const DIRS: [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, 1, SQRT2],
  [-1, -1, SQRT2],
];
/** Walking-distance bands for what lies within reach of each hall. */
export const BANDS = [40, 80, 140];
/** The longest link of a stake chain (docs/factions/free-companies.md): each stake within this many tiles of the next. */
export const STAKE_LINK = 24;
const STAKE_ENOUGH = 8;
/** How far round a vein Bitterium spreads (docs/factions/tuskborn.md), in tiles. */
export const BLOOM_R = 4;

/**
 * How many sites a chain of stakes from the hall can hold: sites (veins, ley stones, villages, ruins) joined when
 * within `STAKE_LINK` tiles of each other, the hall being the chain's first link; sites the hall can't walk to don't count.
 */
export function stakeChain(hall: { x: number; z: number }, sites: { x: number; z: number; reachable: boolean }[]): number {
  const linked = new Uint8Array(sites.length);
  const queue = [hall];
  let n = 0;
  while (queue.length) {
    const a = queue.pop()!;
    sites.forEach((b, i) => {
      if (linked[i] || !b.reachable || Math.hypot(b.x - a.x, b.z - a.z) > STAKE_LINK) return;
      linked[i] = 1;
      n++;
      queue.push(b);
    });
  }
  return n;
}

interface Field {
  dist: Float32Array;
}

/** Dijkstra from `sources` over `free` tiles; `cost(i)` weighs entering tile i. */
function field(sources: number[], free: (x: number, z: number) => boolean, cost?: (i: number) => number): Field {
  const dist = new Float32Array(N * N).fill(Infinity);
  const heap: number[] = [];
  const key = (i: number) => dist[i];
  const push = (i: number) => {
    heap.push(i);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (key(heap[p]) <= key(heap[k])) break;
      [heap[p], heap[k]] = [heap[k], heap[p]];
      k = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const l = 2 * k + 1,
          r = l + 1;
        let m = k;
        if (l < heap.length && key(heap[l]) < key(heap[m])) m = l;
        if (r < heap.length && key(heap[r]) < key(heap[m])) m = r;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]];
        k = m;
      }
    }
    return top;
  };
  for (const s of sources) {
    dist[s] = 0;
    push(s);
  }
  const done = new Uint8Array(N * N);
  while (heap.length) {
    const cur = pop();
    if (done[cur]) continue;
    done[cur] = 1;
    const cx = cur % N,
      cz = (cur / N) | 0;
    for (const [dx, dz, c] of DIRS) {
      const nx = cx + dx,
        nz = cz + dz;
      if (!free(nx, nz)) continue;
      if (dx && dz && (!free(cx + dx, cz) || !free(cx, cz + dz))) continue;
      const ni = nz * N + nx;
      const nd = dist[cur] + (cost ? c * cost(ni) : c);
      if (nd < dist[ni]) {
        dist[ni] = nd;
        push(ni);
      }
    }
  }
  return { dist };
}

/** Open tiles touching a footprint (the ring a worker or soldier stands on to reach it). */
function ring(m: GameMap, tx: number, tz: number, size: number, free: (x: number, z: number) => boolean): number[] {
  const out: number[] = [];
  for (let z = tz - 1; z <= tz + size; z++)
    for (let x = tx - 1; x <= tx + size; x++) {
      if (x >= tx && x < tx + size && z >= tz && z < tz + size) continue;
      if (m.inBounds(x, z) && free(x, z)) out.push(z * N + x);
    }
  return out;
}

const reach = (f: Field, tiles: number[]) => {
  let best = Infinity,
    at = -1;
  for (const i of tiles)
    if (f.dist[i] < best) {
      best = f.dist[i];
      at = i;
    }
  return { d: best, at };
};
const fin = (d: number) => (Number.isFinite(d) ? Math.round(d * 10) / 10 : null);

/**
 * Each open tile's clearance: the straight-line distance, squared, from its centre to the nearest blocked tile's or
 * past the map's edge (1 beside one). Straight-line, not steps, so a gap reads the same width at any angle: a k-fold
 * map turns its seats by 45°, 60° or 120°, and counting steps 8 ways read a diagonal gap at 1/√2 of its width.
 */
export function clearance(free: (x: number, z: number) => boolean): Int32Array {
  // Felzenszwalb's exact transform: each column, then each row, on a grid one tile wider all round (the edge blocks)
  const W = N + 2,
    BIG = 1 << 28;
  const g = new Int32Array(W * W);
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) g[z * W + x] = free(x - 1, z - 1) && x > 0 && z > 0 && x <= N && z <= N ? BIG : 0;
  const f = new Float64Array(W),
    d = new Float64Array(W),
    v = new Int32Array(W),
    zs = new Float64Array(W + 1);
  const pass = (at: (k: number) => number) => {
    for (let q = 0; q < W; q++) f[q] = g[at(q)];
    let k = 0;
    v[0] = 0;
    zs[0] = -Infinity;
    zs[1] = Infinity;
    for (let q = 1; q < W; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= zs[k]) {
        k--;
        s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k++;
      v[k] = q;
      zs[k] = s;
      zs[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < W; q++) {
      while (zs[k + 1] < q) k++;
      d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
    for (let q = 0; q < W; q++) g[at(q)] = Math.min(BIG, d[q]);
  };
  for (let x = 0; x < W; x++) pass((q) => q * W + x);
  for (let z = 0; z < W; z++) pass((q) => z * W + q);
  const c = new Int32Array(N * N);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) c[z * N + x] = g[(z + 1) * W + x + 1];
  return c;
}

/**
 * The narrowest gap every walk from `a` to any of `b` must pass, as a width in tiles (2 × clearance − 1): the widest
 * path's bottleneck. Tiles join from the most open down, and the clearance at which a and b first connect is it.
 */
export function bottleneck(c: Int32Array, a: number[], b: number[]): number | null {
  const parent = new Int32Array(N * N).fill(-1);
  const find = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const order: number[] = [];
  for (let i = 0; i < N * N; i++) if (c[i]) order.push(i);
  order.sort((i, j) => c[j] - c[i] || i - j);
  const aSet = new Set(a),
    bSet = new Set(b);
  const bIn: number[] = [];
  let aRoot = -1;
  for (let k = 0; k < order.length; ) {
    const lv = c[order[k]];
    for (; k < order.length && c[order[k]] === lv; k++) {
      const i = order[k];
      parent[i] = i;
      const x = i % N,
        z = (i / N) | 0;
      for (const [dx, dz] of DIRS) {
        const j = (z + dz) * N + x + dx;
        if (x + dx < 0 || x + dx >= N || z + dz < 0 || z + dz >= N || parent[j] < 0) continue;
        // a diagonal step needs its corners open (as a walker does), not as clear: else a diagonal gap's walk
        // zigzags off its middle
        if (dx && dz && (!c[z * N + x + dx] || !c[(z + dz) * N + x])) continue;
        parent[find(j)] = find(i);
      }
      if (aSet.has(i)) aRoot = i;
      if (bSet.has(i)) bIn.push(i);
    }
    if (aRoot >= 0 && bIn.some((j) => find(j) === find(aRoot))) return Math.round((2 * Math.sqrt(lv) - 1) * 10) / 10;
  }
  return null;
}

export function analyseMap(spec: FairnessSpec, host: HTMLElement): FairnessReport {
  const t0 = performance.now();
  const sides: Faction[] = Array.from({ length: spec.seats }, () => 'crown');
  // a match set up and never stepped: halls, works and neutrals all stand where a real one puts them.
  // `online` seats no AI, so nothing draws from the sim's random stream beyond setup.
  const game = new Game(host, { faction: 'crown', enemyFaction: 'crown', sides, difficulty: 'normal', spectate: true, online: true, headless: true, seed: spec.layout, layout: spec.layout, map: spec.map, alliances: spec.alliances, featuresOff: spec.off });
  const m = game.map;
  const alliances = game.alliance.slice();
  const land = (x: number, z: number) => m.landFree(x, z);
  const wood = (x: number, z: number) => m.woodFree(x, z);
  // ground that comes and goes (src/core/Shifts.ts: a mere that freezes, fords the tide drowns), turned the
  // other way from how the match starts
  const shifting = new Set(m.shifts.flatMap((s) => s.tiles));
  const turned = (x: number, z: number) => (m.inBounds(x, z) && shifting.has(z * N + x) ? !m.isLandTile(x, z) && m.occupied[z * N + x] === 0 : land(x, z));
  const slow = (i: number) => 1 / m.speedAt(i % N, (i / N) | 0);
  const halls = game.players.map((p) => p.buildings.find((b) => b.key === 'hall')!);
  // the land as it lies, without the seats' own starting works in the way (for gap widths)
  const own = new Set<number>();
  for (const p of game.players) for (const b of p.buildings) for (let z = b.tz; z < b.tz + b.size; z++) for (let x = b.tx; x < b.tx + b.size; x++) own.add(z * N + x);
  const open = (x: number, z: number) => land(x, z) || (m.inBounds(x, z) && own.has(z * N + x));
  const clear = clearance(open);
  const hallTiles = (t: number) => {
    const out: number[] = [];
    for (let z = halls[t].tz; z < halls[t].tz + halls[t].size; z++) for (let x = halls[t].tx; x < halls[t].tx + halls[t].size; x++) out.push(z * N + x);
    return out;
  };
  const hallRing = (t: number, free = land) => ring(m, halls[t].tx, halls[t].tz, halls[t].size, free);
  // the gold each vein really holds (veins run dry: Veins.ts)
  const golds = veinGolds(m);
  const mines = m.mines.map((v, i) => ({ tx: v.tx, tz: v.tz, size: 3, gold: golds[i] }));
  const leys = m.leys.map((v) => ({ ...v, size: 2 }));
  const villages = m.villages.map((v) => ({ ...v, size: 3 }));
  const lairs = m.lairs.map((v) => ({ ...v, size: 3 }));
  const ruins = m.ruins.map((v) => ({ ...v, size: 2 }));
  const packs = game.entities.filter((e): e is Unit => e instanceof Unit && e.team === NEUTRAL && !e.dead && game.isMonster(e)).map((u) => (Math.floor(u.pos.z / 2) * N + Math.floor(u.pos.x / 2)) as number);
  // the centre: the walkable ground nearest the middle of the map (a lake's whole shore, where the middle is water)
  const centre: number[] = [];
  {
    const r2 = (i: number) => ((i % N) + 0.5 - N / 2) ** 2 + (((i / N) | 0) + 0.5 - N / 2) ** 2;
    let r0 = Infinity;
    for (let i = 0; i < N * N; i++) if (land(i % N, (i / N) | 0)) r0 = Math.min(r0, Math.sqrt(r2(i)));
    for (let i = 0; i < N * N; i++) if (land(i % N, (i / N) | 0) && Math.sqrt(r2(i)) <= r0 + 6) centre.push(i);
  }
  // a pack's ground: open tiles within two of each neutral unit
  const packGround: number[] = [];
  for (const i of packs)
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++) {
        const x = (i % N) + dx,
          z = ((i / N) | 0) + dz;
        if (land(x, z)) packGround.push(z * N + x);
      }
  const landF = halls.map((_, t) => field(hallRing(t), land));
  const timeF = halls.map((_, t) => field(hallRing(t), land, slow));
  const woodF = halls.map((_, t) => field(hallRing(t, wood), wood, (i) => (m.trees[i] ? 1.5 : 1)));
  const turnedF = shifting.size ? halls.map((_, t) => field(hallRing(t, turned), turned)) : null;
  // the twists' ground (docs/MAPS.md), where a map has one: the shore of ground that comes and goes, the warg road
  const shore: number[] = [];
  for (const i of shifting) for (const j of [i - 1, i + 1, i - N, i + N]) if (j >= 0 && j < N * N && !shifting.has(j) && land(j % N, (j / N) | 0)) shore.push(j);
  const road = m.run.map((p) => p.tz * N + p.tx).filter((i) => land(i % N, (i / N) | 0));
  const between = halls.map((_, a) => halls.map((_, b) => (a === b ? 0 : fin(reach(landF[a], hallRing(b)).d))));
  // the Winterfold's homage (docs/MAP-HOMAGES.md §6): its stones, its Rockfalls' heaps, and the land with them broken
  const stones = m.stones.map((v) => ({ ...v, size: 1 }));
  const heaps = m.rocks.map((v) => ({ ...v, size: BUILDINGS.rocks.size }));
  const shrines = m.shrines.map((v) => ({ ...v, size: BUILDINGS.shrine.size }));
  const springs = m.springs.map((v) => ({ ...v, size: BUILDINGS.spring.size }));
  const pools = m.pools.map((v) => ({ ...v, size: BUILDINGS.pool.size }));
  const wallows = m.wallows.map((v) => ({ ...v, size: BUILDINGS.wallow.size }));
  const derricks = m.derricks.map((v) => ({ ...v, size: BUILDINGS.derrick.size }));
  const flocks = m.flocks.map((v) => ({ ...v, size: 1 }));
  const wrecks = m.wrecks.map((v) => ({ ...v, size: BUILDINGS.wreck.size }));
  const seeps = m.seeps.map((v) => ({ ...v, size: 2 }));
  const doors = m.doors.map((v) => ({ ...v, size: BUILDINGS.door.size }));
  const posts = m.posts.map((v) => ({ ...v, size: BUILDINGS.post.size }));
  const fields = m.bitterium.map((v) => ({ ...v, size: 1 }));
  const musters = m.musters.map((v) => ({ ...v, size: BUILDINGS.muster.size }));
  const altars = m.altars.map((v) => ({ ...v, size: BUILDINGS.altar.size }));
  // the Tithefields' Bocage: open tiles where a Company man is dug in (in a crater, or beside a bank: Company.ts)
  const cover: number[] = [];
  if (m.banks.some((v) => v) || m.craters.some((v) => v))
    for (let i = 0; i < N * N; i++) {
      const x = i % N,
        z = (i / N) | 0;
      if (!land(x, z)) continue;
      let dug = m.craters[i] === 1;
      for (let dz = -1; dz <= 1 && !dug; dz++) for (let dx = -1; dx <= 1; dx++) if (m.inBounds(x + dx, z + dz) && m.banks[(z + dz) * N + x + dx]) dug = true;
      if (dug) cover.push(i);
    }
  const broken = new Set(m.rocks.flatMap((r) => r.shut));
  for (const h of heaps) for (let z = h.tz; z < h.tz + h.size; z++) for (let x = h.tx; x < h.tx + h.size; x++) broken.add(z * N + x);
  const opened = (x: number, z: number) => land(x, z) || (m.inBounds(x, z) && broken.has(z * N + x));
  const openedF = heaps.length ? halls.map((_, t) => field(hallRing(t, opened), opened, slow)) : null;

  const seat = halls.map((hall, t) => {
    const f = landF[t];
    const out: SeatMetrics = {};
    const dTo = (s: { tx: number; tz: number; size: number }, fl = f, free = land) => reach(fl, ring(m, s.tx, s.tz, s.size, free)).d;
    const sorted = <T extends { tx: number; tz: number; size: number }>(xs: T[]) => xs.map((s) => ({ s, d: dTo(s) })).sort((a, b) => a.d - b.d);
    // veins: the nearest three, and gold within each band
    const ms = sorted(mines);
    ms.slice(0, 3).forEach((x, k) => (out[`vein${k + 1}`] = fin(x.d)));
    out.vein1Gold = ms[0]?.s.gold ?? null;
    for (const band of BANDS) {
      out[`gold<${band}`] = ms.filter((x) => x.d < band).reduce((a, x) => a + x.s.gold, 0);
      out[`veins<${band}`] = ms.filter((x) => x.d < band).length;
    }
    const ls = sorted(leys);
    out.ley1 = fin(ls[0]?.d ?? Infinity);
    out.ley2 = fin(ls[1]?.d ?? Infinity);
    for (const band of BANDS) out[`leys<${band}`] = ls.filter((x) => x.d < band).length;
    const vs = sorted(villages);
    out.village1 = fin(vs[0]?.d ?? Infinity);
    for (const band of BANDS) out[`villages<${band}`] = vs.filter((x) => x.d < band).length;
    out.lair1 = fin(sorted(lairs)[0]?.d ?? Infinity);
    for (const kind of [0, 1, 2]) out[`ruin${kind}`] = fin(sorted(ruins.filter((r) => r.kind === kind))[0]?.d ?? Infinity);
    // the nearest monster pack (not critters or the pedlar)
    out.neutrals = fin(reach(f, packGround).d);
    out.centre = fin(reach(f, centre).d);
    // the narrowest gap on any way out of the base: to anywhere 60 tiles' walk or more from the hall (its ramp or gate)
    const outside: number[] = [];
    for (let i = 0; i < N * N; i++) if (f.dist[i] >= 60 && f.dist[i] < 64) outside.push(i);
    out.chokeOut = bottleneck(clear, hallTiles(t), outside);
    // foes and allies
    const foes = halls.map((_, u) => u).filter((u) => u !== t && alliances[u] !== alliances[t]);
    const allies = halls.map((_, u) => u).filter((u) => u !== t && alliances[u] === alliances[t]);
    const near = (us: number[]) => us.map((u) => ({ u, d: between[t][u] ?? Infinity })).sort((a, b) => a.d - b.d)[0];
    const foe = near(foes);
    out.foeNear = fin(foe?.d ?? Infinity);
    out.foeFar = fin(Math.max(...foes.map((u) => between[t][u] ?? Infinity)));
    if (allies.length) out.allyNear = fin(near(allies).d);
    if (foe) {
      out.foeTime = fin(reach(timeF[t], hallRing(foe.u)).d);
      // the narrowest gap on any way to that foe (ramps, gates, bridges, gaps in the woods)
      out.chokeFoe = bottleneck(clear, hallTiles(t), hallTiles(foe.u));
      // the Thornwild walk the woods: how much of the walk they save
      out.woodFoe = fin(reach(woodF[t], hallRing(foe.u, wood)).d);
      if (turnedF) out.foeTurned = fin(reach(turnedF[t], hallRing(foe.u, turned)).d);
      // with the Rockfalls broken (shut, the slot is rock and foeTime stands)
      if (openedF) out.foeTimeOpen = fin(reach(openedF[t], hallRing(foe.u, opened)).d);
    }
    // buildable ground near home (open firm ground within a short walk)
    for (const r of [20, 35]) {
      let n = 0;
      for (let i = 0; i < N * N; i++) if (f.dist[i] <= r && m.buildable(i % N, (i / N) | 0)) n++;
      out[`build<${r}`] = n;
    }
    // woods round home (the Thornwild's groves, cover and walk) and land rime can cover
    const hx = hall.tx + hall.size / 2,
      hz = hall.tz + hall.size / 2;
    let trees = 0,
      landTiles = 0;
    for (let z = Math.floor(hz - 30); z <= hz + 30; z++)
      for (let x = Math.floor(hx - 30); x <= hx + 30; x++) {
        if (!m.inBounds(x, z) || Math.hypot(x + 0.5 - hx, z + 0.5 - hz) > 30) continue;
        const i = z * N + x;
        if (m.trees[i]) trees++;
        if (Math.hypot(x + 0.5 - hx, z + 0.5 - hz) <= 16 && m.isLandTile(x, z)) landTiles++;
      }
    out.woods30 = trees;
    out.rimeRoom16 = landTiles;
    // each twist's reach from this hall (only on a map that has it): every seat must meet it alike
    if (shore.length) out.twistGround = fin(reach(f, shore).d);
    if (road.length) out.runRoad = fin(reach(f, road).d);
    // the walk to the nearer and the farther Watching Stone and Rockfall, and Bright Seam gold within a walk
    for (const [key, xs] of [['stone', stones], ['rocks', heaps], ['shrine', shrines], ['spring', springs], ['pool', pools], ['wallow', wallows], ['derrick', derricks], ['flock', flocks], ['wreck', wrecks], ['seep', seeps], ['door', doors], ['post', posts], ['bitterium', fields], ['altar', altars]] as const) {
      if (!xs.length) continue;
      const ds = xs.map((x) => dTo(x)).sort((a, b) => a - b);
      out[`${key}Near`] = fin(ds[0]);
      out[`${key}Far`] = fin(ds[ds.length - 1]);
    }
    // the Bocage: the walk to the nearest cover, and how much of it lies within a walk of home
    if (cover.length) {
      out.bocageNear = fin(reach(f, cover).d);
      for (const band of BANDS.slice(1)) out[`bocage<${band}`] = cover.filter((i) => f.dist[i] < band).length;
    }
    // the Muster Stones stand in the Tithe Wall: the walk to them once it is down
    if (musters.length && turnedF) {
      const ds = musters.map((x) => dTo(x, turnedF[t], turned)).sort((a, b) => a - b);
      out.musterNear = fin(ds[0]);
      out.musterFar = fin(ds[ds.length - 1]);
    }
    if (m.seams.length) {
      const seams = ms.filter((x) => m.seams.some((v) => v.tx === x.s.tx && v.tz === x.s.tz));
      for (const band of BANDS.slice(1, 3)) out[`seamGold${band}`] = seams.filter((x) => x.d < band).reduce((a, x) => a + x.s.gold, 0);
    }
    if (m.wildfire || m.wisps) {
      let strikable = 0,
        marsh = 0;
      for (let z = Math.floor(hz - 60); z <= hz + 60; z++)
        for (let x = Math.floor(hx - 60); x <= hx + 60; x++) {
          if (!m.inBounds(x, z)) continue;
          const d = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
          const i = z * N + x;
          if (m.wildfire && d <= 60 && m.trees[i] && m.starts.every((s) => Math.hypot(s.tx + 2 - x, s.tz + 2 - z) >= FIRE.clear)) strikable++;
          if (m.wisps && d <= 60 && m.ground[i] === Ground.Marsh) marsh++;
        }
      // woods lightning may strike within 60 tiles (Wildfire keeps off the halls' own), and the bog lights' marsh
      if (m.wildfire) out.fireWoods60 = strikable;
      if (m.wisps) out.marsh60 = marsh;
    }
    // what the rebuilt peoples lean on (docs/BALANCE.md, "Static checks"): floors, judged in tools/fastsim/fairness.mjs
    // the Empire's Monks walk relics home: the time to the nearest relic sources (lairs and Relic Shrines)
    const relics = [...lairs, ...shrines].map((s) => reach(timeF[t], ring(m, s.tx, s.tz, s.size, land)).d).sort((a, b) => a - b);
    out.relicTime = fin(relics[0] ?? Infinity);
    // the Company's stakes: sites a chain of links within STAKE_LINK tiles can hold from the hall, counted to
    // STAKE_ENOUGH (past that a chain is the whole map, and seats differing there is noise)
    const mid = (s: { tx: number; tz: number; size: number }) => ({ x: s.tx + s.size / 2, z: s.tz + s.size / 2 });
    out.stakeChain = Math.min(STAKE_ENOUGH, stakeChain(
      { x: hx, z: hz },
      [...mines, ...leys, ...villages, ...ruins].map((s) => ({ ...mid(s), reachable: Number.isFinite(dTo(s)) })),
    ));
    // the Gnash's Bitterium: open land within BLOOM_R of the nearest vein a short walk away (the crystal's room to spread)
    const home = ms.find((x) => x.d < BANDS[0]);
    let bloom = 0;
    if (home)
      for (let z = home.s.tz - BLOOM_R; z < home.s.tz + home.s.size + BLOOM_R; z++)
        for (let x = home.s.tx - BLOOM_R; x < home.s.tx + home.s.size + BLOOM_R; x++) {
          const inside = x >= home.s.tx && x < home.s.tx + home.s.size && z >= home.s.tz && z < home.s.tz + home.s.size;
          if (!inside && m.inBounds(x, z) && m.isLandTile(x, z) && !m.trees[z * N + x]) bloom++;
        }
    out.bloomRoom = bloom;
    // the Council's crewless Exactors: vein points within a middling walk (Shallow Seams join once built)
    out.exactors80 = ms.filter((x) => x.d < BANDS[1]).length;
    return out;
  });
  game.dispose();
  return { map: m.name, mapId: spec.map, seats: spec.seats, layout: spec.layout, alliances, seat, between, ms: Math.round(performance.now() - t0) };
}
