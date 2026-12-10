/**
 * The many-sided generator: a 256×256 map for four to eight sides with k-fold rotational symmetry, drawn from a
 * `ManySpec` (the large maps of docs/MAPS.md). The Crowned Ring (realm.ts) predates it and keeps its own code, so
 * its old replays still replay.
 *
 * A spec gives sector 0's share of the land in tiles (x east, z south, the centre at 128,128). Each feature is drawn
 * with all its turned copies, so a sector's edges see their neighbours' features; then every tile outside sector
 * 0's wedge is copied from its turned partner inside it. Every sector holds the same ground: exactly for halves and
 * quarters (a quarter turn maps tiles onto tiles), and as near as the grid allows for thirds, sixths and eighths.
 * Sites (veins, villages, ley stones, lairs, ruins) are placed in sector 0 and turned, so they match too.
 *
 * In order: water (lakes, rivers), rock (massifs, ridges and passes), plateaus and cliffs, marsh, halls and veins,
 * roads, woods and hedgerows, the copy, crossings, sites, ruins, the border.
 */
import { createNoise2D } from 'simplex-noise';
import { clamp, mulberry32 } from '../core/util';
import { Ground, N, type GameMap } from './GameMap';
import { datan2, dcos, dhypot, dsin } from '../core/dmath';

export type P = [number, number];

/** One seat in sector 0: the hall's centre, its home vein's and its home ley stone's (every layout keeps them). */
export interface Seat {
  hall: P;
  vein: P;
  ley: P;
}

export interface ManySpec {
  /** Rotational copies: 2 (halves), 3, 4 (quarters), 6 or 8. */
  k: number;
  /** Sector 0's middle direction, radians (0 east, π/2 south): its wedge spans half a sector either side. */
  angle: number;
  /** Sectors in seat order, so a team's seats run together (MapInfo.sides); 0..k−1 when absent. */
  order?: number[];
  /** Sector 0's seats, in the order they fill. A match seats `sides / k` in each sector. */
  seats: Seat[];
  /** Still water: [x, z, radius]. */
  lakes: [number, number, number][];
  /** Rivers along a polyline, `w` tiles either side of it, crossed by bridges and fords at these points. */
  rivers: { pts: P[]; w: number; bridges: P[]; fords: P[] }[];
  /** Rock massifs: [x, z, rx, rz, angle]. */
  massifs: [number, number, number, number, number][];
  /** Mountain walls along a polyline, `w` tiles from it, broken by passes (discs of radius `passR`, 4.5). */
  ridges: { pts: P[]; w: number; pass: P[]; passR?: number }[];
  /** High ground: centre, radii, ramps up. */
  plateaus: { c: P; rx: number; rz: number; ramps: P[]; /** Half the ramps' width (4.2). */ rampW?: number }[];
  /** Boggy ground: [x, z, radius]; rivers grow their own along the banks when `riverMarsh`. */
  marsh: [number, number, number][];
  riverMarsh?: boolean;
  /** Roads: polylines. */
  roads: P[][];
  /** Dense stands of wood: [x, z, radius]. */
  woods: [number, number, number][];
  /**
   * Hedgerows: narrow lines of trees, `w` tiles either side, open at the gaps (discs of radius 3); or with `bank`,
   * Bocage: an earth bank along the line (`GameMap.banks`), a tile or two wide.
   */
  hedges: { pts: P[]; w: number; gaps: P[]; bank?: boolean }[];
  /** Old shell craters (`GameMap.craters`): sector 0's centres, each a scar of about three tiles across. */
  craters?: P[];
  /** Ground kept clear of trees: [x, z, radius]. */
  clear: [number, number, number][];
  /** Wood everywhere: added to the noise (higher is thicker). */
  wood: number;
  /** Beyond this distance from the centre the land thickens to solid wood (the square's corners past a ring). */
  rim?: number;
  /** The classic layout's veins: [x, z, gold, clearing]. */
  mines: [number, number, number, number][];
  villages: P[];
  leys: P[];
  lairs: P[];
  /** Wellwright ruins: [x, z, kind]. */
  ruins: [number, number, 0 | 1 | 2][];
  /** How far a drawn layout may move a site, in tiles (one draw per site, every sector alike). */
  drift: number;
  /**
   * Sector 0's sites are mirror images across its middle line (its seats' kits, twin for twin): a drawn layout then
   * moves, enriches and places each twin as the mirror image of the other, so the seats in a sector stay alike.
   */
  mirror?: boolean;
  /** Last: anything a map's twist needs (its tiles), with the generator's tools. */
  after?(map: GameMap, t: ManyTools): void;
}

export interface ManyTools {
  /** Every sector's copy of a point given for sector 0, in sector order. */
  copies(p: P): P[];
  /** Tile index. */
  at(x: number, z: number): number;
  /** The match's layout (0 classic): a twist may draw from it, as the sites do. */
  layout: number;
}

/** A bank's half-width (tiles: one or two tiles wide), and a crater's radius. */
const BANK = 0.75,
  CRATER = 1.6;

export function generateMany(map: GameMap, seed: number, sides: number, layout: number, spec: ManySpec) {
  // (inside the function: GameMap imports this module, so N isn't ready at module load)
  const { k } = spec;
  const M = N - 1;
  const C = N / 2;
  const sector = (Math.PI * 2) / k;
  /** Halves and quarters turn tiles onto tiles. */
  const exact = k === 2 || k === 4;
  const rng = mulberry32(seed * 131 + k);
  const nA = createNoise2D(rng),
    nB = createNoise2D(rng),
    nC = createNoise2D(rng),
    nD = createNoise2D(rng);
  const { ground, level, trees, road, banks, craters } = map;
  const at = (x: number, z: number) => z * N + x;
  const inB = (x: number, z: number) => x >= 0 && z >= 0 && x < N && z < N;
  ground.fill(Ground.Grass);
  level.fill(0);
  trees.fill(0);
  road.fill(0);

  /** A point turned `s` sectors about the centre. */
  const turn = ([x, z]: P, s: number): P => {
    let dx = x - C,
      dz = z - C;
    s = ((s % k) + k) % k;
    if (exact) {
      for (let q = (s * 4) / k; q > 0; q--) [dx, dz] = [-dz, dx];
      return [C + dx, C + dz];
    }
    const c = dcos(s * sector),
      n = dsin(s * sector);
    return [C + dx * c - dz * n, C + dx * n + dz * c];
  };
  const copies = (p: P): P[] => Array.from({ length: k }, (_, s) => turn(p, s));
  /** Noise every sector sees alike and that meets itself across the wedges' edges: read at the angle folded into half a sector. */
  const sym = (noise: (x: number, y: number) => number, x: number, z: number, f: number) => {
    const dx = x + 0.5 - C,
      dz = z + 0.5 - C;
    const r = dhypot(dx, dz);
    let a = (((datan2(dz, dx) - spec.angle) % sector) + sector) % sector;
    if (a > sector / 2) a = sector - a;
    return noise(dcos(a) * r * f, dsin(a) * r * f);
  };
  /** Each tile's sector (0..k−1). */
  const sectorOf = new Uint8Array(N * N);
  const start = spec.angle - sector / 2;
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const rel = (((datan2(z + 0.5 - C, x + 0.5 - C) - start) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      sectorOf[at(x, z)] = Math.min(k - 1, Math.floor(rel / sector));
    }
  /** Run `fn` on every tile within `r` of each copy of a point (tile centres). */
  const discs = (p: P, r: number, fn: (x: number, z: number, d: number, i: number) => void) => {
    for (const [cx, cz] of copies(p))
      for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++)
        for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
          if (!inB(x, z)) continue;
          const d = dhypot(x + 0.5 - cx, z + 0.5 - cz);
          if (d <= r) fn(x, z, d, at(x, z));
        }
  };
  const segDist = (x: number, z: number, a: P, b: P) => {
    const vx = b[0] - a[0],
      vz = b[1] - a[1];
    const t = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz), 0, 1);
    return dhypot(x - a[0] - vx * t, z - a[1] - vz * t);
  };
  /** Distance from a tile centre to the nearest copy of a polyline, within `reach` (else Infinity). */
  const lineField = (pts: P[], reach: number, fn: (x: number, z: number, d: number, i: number) => void) => {
    for (let s = 0; s < k; s++) {
      const q = pts.map((p) => turn(p, s));
      const x0 = Math.max(0, Math.floor(Math.min(...q.map((p) => p[0])) - reach)),
        x1 = Math.min(M, Math.ceil(Math.max(...q.map((p) => p[0])) + reach)),
        z0 = Math.max(0, Math.floor(Math.min(...q.map((p) => p[1])) - reach)),
        z1 = Math.min(M, Math.ceil(Math.max(...q.map((p) => p[1])) + reach));
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          let d = Infinity;
          for (let j = 0; j < q.length - 1; j++) d = Math.min(d, segDist(x + 0.5, z + 0.5, q[j], q[j + 1]));
          if (d <= reach) fn(x, z, d, at(x, z));
        }
    }
  };
  const wet = (g: number) => g === Ground.Water || g === Ground.Shallow;

  // ---------------------------------------------------------------- water
  for (const [lx, lz, r] of spec.lakes)
    discs([lx, lz], r * 1.35 + 2, (x, z, d, i) => {
      const e = d - r * (1 + sym(nD, x, z, 0.12) * 0.25);
      if (e < -1.3) ground[i] = Ground.Water;
      else if (e < 0) ground[i] = Ground.Shallow;
    });
  const riverDist = new Float32Array(N * N).fill(99);
  for (const rv of spec.rivers)
    lineField(rv.pts, rv.w + 14, (x, z, d, i) => {
      const e = d - rv.w * (1 + sym(nB, x, z, 0.09) * 0.25);
      if (e < riverDist[i]) riverDist[i] = e;
    });
  for (let i = 0; i < N * N; i++) {
    if (riverDist[i] < 0) ground[i] = Ground.Water;
    else if (riverDist[i] < 1.3) ground[i] = Ground.Shallow;
  }

  // ---------------------------------------------------------------- rock
  for (const [mx, mz, rx, rz, a] of spec.massifs)
    copies([mx, mz]).forEach(([qx, qz], cs) => {
      const s = Math.max(rx, rz) * 1.3 + 2;
      for (let z = Math.floor(qz - s); z <= qz + s; z++)
        for (let x = Math.floor(qx - s); x <= qx + s; x++) {
          if (!inB(x, z) || ground[at(x, z)] !== Ground.Grass) continue;
          const ang = a + cs * sector;
          const dx = x + 0.5 - qx,
            dz = z + 0.5 - qz;
          const c = dcos(ang),
            n = dsin(ang);
          const v = 1 - dhypot((dx * c + dz * n) / rx, (-dx * n + dz * c) / rz) + sym(nC, x, z, 0.12) * 0.22 + sym(nD, x, z, 0.35) * 0.08;
          if (v > 0) ground[at(x, z)] = Ground.Rock;
        }
    });
  for (const r of spec.ridges) {
    const passes = r.pass.flatMap(copies);
    const pr = r.passR ?? 4.5;
    lineField(r.pts, r.w * 1.5, (x, z, d, i) => {
      if (d > r.w * (1 + sym(nC, x, z, 0.15) * 0.45) || ground[i] !== Ground.Grass) return;
      if (passes.some((p) => dhypot(x + 0.5 - p[0], z + 0.5 - p[1]) < pr)) return;
      ground[i] = Ground.Rock;
    });
  }

  // ---------------------------------------------------------------- plateaus
  // a ramp is a cut across the edge on the line from the plateau's middle out through the ramp's point: slid onto
  // the ellipse's edge along that line, and long enough to meet the cliff wherever the noise has moved it
  const ramps: [P, P, number][] = spec.plateaus.flatMap((p) =>
    p.ramps.flatMap((r0) => {
      const ex = r0[0] - p.c[0],
        ez = r0[1] - p.c[1];
      const k = 1 / dhypot(ex / p.rx, ez / p.rz);
      const edge: P = [p.c[0] + ex * k, p.c[1] + ez * k];
      return copies(edge).map((q, s): [P, P, number] => {
        const c = turn(p.c, s);
        const l = dhypot(q[0] - c[0], q[1] - c[1]) || 1;
        const ux = (q[0] - c[0]) / l,
          uz = (q[1] - c[1]) / l;
        return [[q[0] - ux * 7, q[1] - uz * 7], [q[0] + ux * 7, q[1] + uz * 7], p.rampW ?? 4.2];
      });
    }),
  );
  for (const p of spec.plateaus)
    discs(p.c, Math.max(p.rx, p.rz) * 1.25, (x, z, _d, i) => {
      // an ellipse turned with its copy: measured in sector 0 by turning the tile back; its edge wanders by about
      // three tiles whatever its size
      const s = nearestCopy(p.c, x + 0.5, z + 0.5);
      const [lx, lz] = turn([x + 0.5, z + 0.5], -s);
      const v = (1 - dhypot((lx - p.c[0]) / p.rx, (lz - p.c[1]) / p.rz)) * Math.min(p.rx, p.rz) + sym(nD, x, z, 0.1) * 3;
      if (v > 0 && !wet(ground[i])) level[i] = 1;
    });
  function nearestCopy(p: P, x: number, z: number) {
    let best = 0,
      bd = Infinity;
    copies(p).forEach((q, s) => {
      const d = dhypot(x - q[0], z - q[1]);
      if (d < bd) [bd, best] = [d, s];
    });
    return best;
  }
  const nearRamp = (x: number, z: number) => ramps.some(([a, b, w]) => segDist(x + 0.5, z + 0.5, a, b) < w);
  const cliffs: number[] = [];
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      if (level[at(x, z)] !== 1 || nearRamp(x, z)) continue;
      let edge = false;
      for (let dz = -1; dz <= 1 && !edge; dz++) for (let dx = -1; dx <= 1 && !edge; dx++) if (inB(x + dx, z + dz) && level[at(x + dx, z + dz)] === 0) edge = true;
      if (edge) cliffs.push(at(x, z));
    }
  for (const i of cliffs) if (ground[i] === Ground.Grass || ground[i] === Ground.Rock) ground[i] = Ground.Cliff;

  // ---------------------------------------------------------------- marsh
  for (const [mx, mz, r] of spec.marsh)
    discs([mx, mz], r * 1.3, (x, z, d, i) => {
      if (ground[i] === Ground.Grass && level[i] === 0 && d < r * (0.75 + sym(nB, x, z, 0.16) * 0.4)) ground[i] = Ground.Marsh;
    });
  if (spec.riverMarsh)
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        const i = at(x, z),
          d = riverDist[i];
        if (ground[i] === Ground.Grass && level[i] === 0 && d > 2 && d < 10 && sym(nB, x, z, 0.07) + sym(nA, x, z, 0.25) * 0.25 > 0.45 - (10 - d) * 0.02) ground[i] = Ground.Marsh;
      }

  // ---------------------------------------------------------------- halls and veins
  // a drawn layout moves each site once, in sector 0, by its own stream: every sector moves alike
  const pick = mulberry32((layout * 7919 + 41) >>> 0);
  /** Sector 0's mirror line (its middle), and a point's image across it. */
  const ux = dcos(spec.angle),
    uz = dsin(spec.angle);
  const reflect = ([x, z]: P): P => {
    const dx = x - C,
      dz = z - C,
      d = dx * ux + dz * uz;
    return [C + 2 * d * ux - dx, C + 2 * d * uz - dz];
  };
  const key = ([x, z]: P) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
  /** What a drawn layout drew for each site so far (where it went, and its richness), by where it was wanted. */
  const drawn = new Map<string, { p: P; gold: number }>();
  const twinOf = (p: P) => (spec.mirror ? drawn.get(key(reflect(p))) : undefined);
  const drift = (p: P): P => {
    if (!layout) return p;
    const t = twinOf(p);
    if (t) return reflect(t.p);
    const a = pick() * Math.PI * 2,
      d = Math.sqrt(pick()) * spec.drift;
    const q: P = [p[0] + dcos(a) * d, p[1] + dsin(a) * d];
    drawn.set(key(p), { p: q, gold: 0 });
    return q;
  };
  const clearings: { x: number; z: number; r: number }[] = [];
  /** Force a disc to open ground: halls and veins are never left to chance. */
  const open = (p: P, r: number) =>
    discs(p, r, (_x, _z, _d, i) => {
      if (!wet(ground[i])) ground[i] = Ground.Grass;
    });
  const clear = (p: P, r: number) => {
    for (const [x, z] of copies(p)) clearings.push({ x, z, r });
  };
  const per = clamp(Math.floor(sides / k), 1, spec.seats.length);
  const seats = spec.seats.slice(0, per);
  for (const s of seats) {
    open(s.hall, 12);
    clear(s.hall, 12);
    open(s.vein, 4.5);
    clear(s.vein, 4.5);
  }
  const veins: { c: P; gold: number }[] = seats.map((s) => ({ c: s.vein, gold: 70000 }));
  for (const [x, z, gold, r] of spec.mines) {
    const twin = twinOf([x, z]);
    let c = drift([x, z]);
    if (wet(ground[at(Math.floor(c[0]), Math.floor(c[1]))]) || ground[at(Math.floor(c[0]), Math.floor(c[1]))] === Ground.Cliff) c = [x, z];
    const g = !layout ? gold : twin ? twin.gold : clamp(gold + (Math.floor(pick() * 5) - 2) * 5000, 35000, 75000);
    const own = drawn.get(key([x, z]));
    if (own) own.gold = g;
    open(c, r);
    clear(c, r);
    veins.push({ c, gold: g });
  }

  // ---------------------------------------------------------------- roads
  const stampRoad = (x: number, z: number) => {
    for (const [qx, qz] of copies([x, z]))
      for (let dz = 0; dz <= 1; dz++)
        for (let dx = 0; dx <= 1; dx++) {
          const tx = Math.floor(qx - 0.5) + dx,
            tz = Math.floor(qz - 0.5) + dz;
          if (!inB(tx, tz)) continue;
          const i = at(tx, tz);
          if (wet(ground[i]) || ground[i] === Ground.Cliff) continue;
          ground[i] = Ground.Dirt;
          road[i] = 1;
        }
  };
  spec.roads.forEach((pts, r) => {
    for (let s = 0; s < pts.length - 1; s++) {
      const [ax, az] = pts[s],
        [bx, bz] = pts[s + 1];
      const steps = Math.ceil(dhypot(bx - ax, bz - az) * 2);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const w = dsin(t * Math.PI) * 2;
        stampRoad(ax + (bx - ax) * t + nC(t * 2.5 + s * 7 + r * 13, 1.3) * w, az + (bz - az) * t + nC(1.3, t * 2.5 + s * 7 + r * 13) * w);
      }
    }
  });

  // ---------------------------------------------------------------- woods
  const woodBonus = (x: number, z: number) => {
    let v = 0;
    for (const [wx, wz, r] of spec.woods) for (const [qx, qz] of copies([wx, wz])) v = Math.max(v, 1 - dhypot(x - qx, z - qz) / r);
    return v;
  };
  const clearAt = (x: number, z: number) => {
    for (const [cx, cz, r] of spec.clear) for (const [qx, qz] of copies([cx, cz])) if (dhypot(x - qx, z - qz) < r) return true;
    return false;
  };
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = at(x, z);
      if (ground[i] !== Ground.Grass || sectorOf[i]) continue;
      const px = x + 0.5,
        pz = z + 0.5;
      if (clearings.some((c) => dhypot(px - c.x, pz - c.z) < c.r) || nearRamp(x, z) || clearAt(px, pz)) continue;
      const edge = Math.min(x, z, M - x, M - z);
      let d = sym(nB, x, z, 0.055) * 0.6 + sym(nA, x, z, 0.17) * 0.3 + spec.wood;
      d += woodBonus(px, pz) * 0.9;
      d += clamp(1 - edge / 8, 0, 1) * 0.8;
      if (spec.rim) d += clamp((dhypot(px - C, pz - C) - spec.rim) / 10, 0, 1) * 0.7;
      if (riverDist[i] < 3) d -= 0.4;
      if (d > 0.14) trees[i] = 1;
    }
  for (const h of spec.hedges) {
    const gaps = h.gaps.flatMap(copies);
    lineField(h.pts, h.w + 1, (x, z, d, i) => {
      if (d > h.w || ground[i] !== Ground.Grass || gaps.some((p) => dhypot(x + 0.5 - p[0], z + 0.5 - p[1]) < 3)) return;
      if (clearings.some((c) => dhypot(x + 0.5 - c.x, z + 0.5 - c.z) < c.r)) return;
      if (!h.bank) trees[i] = 1;
      else if (d <= BANK) {
        banks[i] = 1;
        trees[i] = 0;
      }
    });
  }
  // a few snags in the marsh
  for (let i = 0; i < N * N; i++) if (ground[i] === Ground.Marsh && sym(nD, i % N, (i / N) | 0, 0.7) > 0.62) trees[i] = 1;
  for (let i = 0; i < N * N; i++) if (road[i]) trees[i] = banks[i] = 0;

  // ---------------------------------------------------------------- the copy: every sector takes sector 0's ground
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = at(x, z),
        s = sectorOf[i];
      if (!s) continue;
      const [sx, sz] = turn([x + 0.5, z + 0.5], -s);
      if (!inB(Math.floor(sx), Math.floor(sz))) {
        // a corner the turn carries off the map: wood, like the rest of the rim
        [ground[i], level[i], trees[i], road[i], banks[i]] = [Ground.Grass, 0, 1, 0, 0];
        continue;
      }
      const j = at(Math.floor(sx), Math.floor(sz));
      ground[i] = ground[j];
      level[i] = level[j];
      trees[i] = trees[j];
      road[i] = road[j];
      banks[i] = banks[j];
    }
  // old shell craters, every copy of each, on firm ground off the roads and banks (the shell took any tree there)
  for (const c of spec.craters ?? [])
    discs(c, CRATER, (_x, _z, _d, i) => {
      if ((ground[i] !== Ground.Grass && ground[i] !== Ground.Dirt) || banks[i] || road[i]) return;
      craters[i] = 1;
      trees[i] = 0;
    });

  // ---------------------------------------------------------------- starts and veins
  /** A footprint's top-left for each sector, from sector 0's. */
  const foot = (tx: number, tz: number, size: number): P[] => copies([tx + size / 2, tz + size / 2]).map(([x, z]) => [Math.round(x - size / 2), Math.round(z - size / 2)]);
  const order = spec.order ?? Array.from({ length: k }, (_, s) => s);
  for (const s of order)
    for (const seat of seats) {
      const [tx, tz] = foot(Math.round(seat.hall[0] - 2), Math.round(seat.hall[1] - 2), 4)[s];
      map.starts.push({ tx, tz });
    }
  for (const v of veins)
    for (const [tx, tz] of foot(Math.round(v.c[0] - 1.5), Math.round(v.c[1] - 1.5), 3)) map.mines.push({ tx, tz, gold: v.gold });

  // ---------------------------------------------------------------- crossings
  for (const rv of spec.rivers)
    for (const [list, kind, width] of [
      [rv.bridges, Ground.Bridge, 2.6],
      [rv.fords, Ground.Ford, 4],
    ] as [P[], Ground, number][])
      for (const c0 of list) {
        // across the river: perpendicular to its nearest segment
        let best = 0,
          bd = Infinity;
        for (let j = 0; j < rv.pts.length - 1; j++) {
          const d = segDist(c0[0], c0[1], rv.pts[j], rv.pts[j + 1]);
          if (d < bd) [bd, best] = [d, j];
        }
        const a = rv.pts[best],
          b = rv.pts[best + 1];
        const l = dhypot(b[0] - a[0], b[1] - a[1]);
        for (let s = 0; s < k; s++) {
          const [cx, cz] = turn(c0, s);
          const [ax, az] = turn(a, s),
            [bx, bz] = turn(b, s);
          const v: P = [(bx - ax) / l, (bz - az) / l];
          const u: P = [-v[1], v[0]];
          map.crossings.push({ x: cx, z: cz, ux: u[0], uz: u[1], hw: width / 2, len: rv.w + 2.2, kind: kind === Ground.Bridge ? 'bridge' : 'ford' });
          for (let p = -rv.w - 8; p <= rv.w + 8; p += 0.25)
            for (let q = -width / 2; q <= width / 2; q += 0.25) {
              const x = Math.floor(cx + u[0] * p + v[0] * q),
                z = Math.floor(cz + u[1] * p + v[1] * q);
              if (!inB(x, z)) continue;
              const i = at(x, z);
              trees[i] = 0;
              if (wet(ground[i])) ground[i] = kind;
              else if (Math.abs(q) < 1.3 && (ground[i] === Ground.Marsh || ground[i] === Ground.Grass)) {
                ground[i] = Ground.Dirt;
                road[i] = 1;
              }
            }
        }
      }

  // ---------------------------------------------------------------- villages, ley stones, lairs, ruins
  const okSite = (tx: number, tz: number, size: number) => {
    const lv = level[at(clamp(tx, 0, M), clamp(tz, 0, M))];
    for (let z = tz - 1; z <= tz + size; z++)
      for (let x = tx - 1; x <= tx + size; x++) {
        if (!inB(x, z) || x < 2 || z < 2 || x > M - 2 || z > M - 2) return false;
        const g = ground[at(x, z)];
        if ((g !== Ground.Grass && g !== Ground.Dirt) || level[at(x, z)] !== lv) return false;
      }
    for (const mm of map.mines) if (Math.abs(mm.tx + 1.5 - (tx + size / 2)) < 6 && Math.abs(mm.tz + 1.5 - (tz + size / 2)) < 6) return false;
    for (const st of map.starts) if (Math.abs(st.tx + 2 - (tx + size / 2)) < 9 && Math.abs(st.tz + 2 - (tz + size / 2)) < 9) return false;
    for (const o of [...map.villages, ...map.leys, ...map.lairs, ...map.ruins]) if (Math.abs(o.tx - tx) < size + 3 && Math.abs(o.tz - tz) < size + 3) return false;
    return true;
  };
  /** Where each site's sector-0 copy went, by where it was wanted: its twin is placed as its mirror image. */
  const placedAt = new Map<string, P>();
  /**
   * Every sector's copy of a site, near where it's wanted. Halves and quarters search sector 0 for a spot whose every
   * copy is good, so the copies match exactly; the rest search each copy on its own, as the Ring does. In a mirrored
   * sector a twin goes where its twin went, turned over, when that ground is good.
   */
  const place = (want: P, size: number, push: (tx: number, tz: number) => void) => {
    let first: P | null = null;
    const cleared = (tx: number, tz: number) => {
      first ??= [tx, tz];
      push(tx, tz);
      for (let z = tz - 3; z < tz + size + 3; z++) for (let x = tx - 3; x < tx + size + 3; x++) if (inB(x, z) && x > 0 && z > 0 && x < M && z < M) trees[at(x, z)] = 0;
    };
    const ring = (fn: (dx: number, dz: number) => boolean) => {
      for (let r = 0; r < 14; r++)
        for (let dz = -r; dz <= r; dz++)
          for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r && fn(dx, dz)) return;
    };
    const twin = spec.mirror ? placedAt.get(key(reflect(want))) : undefined;
    const [tx0, tz0] = twin ? reflect([twin[0] + size / 2, twin[1] + size / 2]).map((v) => Math.round(v - size / 2)) : [Math.round(want[0] - size / 2), Math.round(want[1] - size / 2)];
    if (exact)
      ring((dx, dz) => {
        const fs = foot(tx0 + dx, tz0 + dz, size);
        if (!fs.every(([x, z]) => okSite(x, z, size))) return false;
        for (const [x, z] of fs) cleared(x, z);
        return true;
      });
    else
      for (const [wx, wz] of foot(tx0, tz0, size))
        ring((dx, dz) => {
          if (!okSite(wx + dx, wz + dz, size)) return false;
          cleared(wx + dx, wz + dz);
          return true;
        });
    if (first) placedAt.set(key(want), first);
  };
  for (const s of seats) place(s.ley, 2, (tx, tz) => map.leys.push({ tx, tz }));
  for (const v of spec.villages) place(drift(v), 3, (tx, tz) => map.villages.push({ tx, tz }));
  for (const l of spec.leys) place(drift(l), 2, (tx, tz) => map.leys.push({ tx, tz }));
  for (const l of spec.lairs) place(drift(l), 3, (tx, tz) => map.lairs.push({ tx, tz }));
  // a drawn layout swaps which kind of ruin stands where, the same way for every seat, so each keeps one of each
  const perm: (0 | 1 | 2)[] = [0, 1, 2];
  if (layout)
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(pick() * (i + 1));
      [perm[i], perm[j]] = [perm[j], perm[i]];
    }
  spec.ruins.forEach(([x, z, kind]) => place(drift([x, z]), 2, (tx, tz) => map.ruins.push({ tx, tz, kind: perm[kind] })));

  spec.after?.(map, { copies, at, layout });

  // ---------------------------------------------------------------- border
  for (let e = 0; e < N; e++)
    for (const [x, z] of [
      [e, 0],
      [e, M],
      [0, e],
      [M, e],
    ])
      if (ground[at(x, z)] !== Ground.Rock && ground[at(x, z)] !== Ground.Water) {
        ground[at(x, z)] = Ground.Grass;
        trees[at(x, z)] = 1;
      }
}
