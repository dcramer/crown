/**
 * The two-sided generator: a 256×256 map for one against one, 180° rotationally symmetric, drawn from a
 * `DuelSpec` (the Sundered Vale is mapgen.ts, the Winterfold winterfold.ts). Everything is placed on the
 * south-west start's half and mirrored, so both starts face the same map.
 *
 * In order: the divide (a river with its crossings, or nothing: ridges then make the crease), massifs,
 * ridges with their passes, lakes (one may be a mere that freezes, `map.shifts`), plateaus and cliffs, marsh
 * along the river, starts and veins, roads, crossings, a drawn layout's veins, woods, sites, ruins, the border.
 * The hand-placed spec decides where things are; noise only roughens the edges.
 */
import { createNoise2D } from 'simplex-noise';
import { mulberry32, clamp } from '../core/util';
import { Ground, N, type GameMap } from './GameMap';
import { dcos, dhypot, dsin } from '../core/dmath';

export type P = [number, number];
/** A river crossing: its centre and an approach point on each bank (the routes run to these). */
export type Crossing = { c: P; a: P; b: P };

export interface DuelSpec {
  /** A river corner to corner along the crease, crossed at these points along it (0..1); null for none. */
  river: { bridges: number[]; fords: number[] } | null;
  /**
   * The channels frozen over (src/core/Shifts.ts `thin`), in this many stretches along the crease, each breaking
   * under a crowd on its own.
   */
  frozen?: number;
  /** Channels of water along polylines, `w` tiles either side (the swamp's: islands instead of one river). */
  channels?: { pts: P[]; w: number }[];
  /**
   * Crossings over the channels, each across the channel nearest it. A `tide` ford drowns at high water
   * (src/core/Shifts.ts `tide`); a bridge burns like the Vale's.
   */
  spans?: { at: P; kind: 'bridge' | 'ford' | 'tide' }[];
  /**
   * Half of a closed road a warg pack runs laps of (src/core/Wargs.ts), in order; the other half is its mirror, so
   * it should end where its mirror begins. Also laid as a road.
   */
  run?: P[];
  /** Lightning sets the woods alight now and then (src/core/Wildfire.ts). */
  wildfire?: boolean;
  /** Pairs of bog lights drifting over the marsh (src/core/Wisps.ts). */
  wisps?: number;
  /** Vents that burst now and then (src/core/Vents.ts): tiles, each with its mirror. */
  vents?: P[];
  /** Open ground where wild woods give way: [x, z, radius], each with its mirror. */
  fields?: [number, number, number][];
  /** Wild woods besides the stands: 0 is the Vale's, below it sparser (a waste), above it denser. */
  forest?: number;
  /** How far marsh spreads from the water, 0 (the Vale) to 1 (a fen). */
  wet?: number;
  /** Rock massifs: [x, z, rx, rz, angle]. */
  massifs: [number, number, number, number, number][];
  /**
   * Mountain walls along a polyline, `w` tiles from it, each broken by passes: a disc of radius `passR` (4.5), or
   * with `slot`, a cut straight through the wall `passR` tiles either side of the pass (a gate of even width).
   */
  ridges: { pts: P[]; w: number; pass: P[]; passR?: number; slot?: boolean }[];
  /** Still water: [x, z, radius]. */
  lakes: [number, number, number][];
  /** A lake at the map's heart, this radius, that freezes by night (src/core/Shifts.ts `mere`). */
  mere?: number;
  /**
   * The halls on the south-west half, each with its home vein's top-left tile and its home ley stone (in every
   * layout): one for a duel, more for a team map. Sides are numbered these first, then their mirrors in order.
   * `village`, where given, is a home village in every layout too: the third link of a Company stake chain
   * (docs/MAP-HOMAGES.md §2c), within 24 tiles of the home vein or ley stone. `outley`, where given, is a second ley
   * stone in every layout, out along a lane: for a map whose shape leaves the hall few within reach. `outvein`, where
   * given, is a lane vein in every drawn layout besides the lanes it draws: for a map whose drawn layouts leave the
   * hall lean in gold within reach (the classic layout's veins are placed by hand).
   */
  seats: { start: P; vein: P; ley: P; village?: P; outley?: P; outvein?: P }[];
  /** High ground: centre, radii, ramps up. */
  plateaus: { c: P; rx: number; rz: number; ramps: P[] }[];
  /** The classic layout (0): veins [x, z, gold, clearing], villages, contested ley stones, lairs. */
  classic: { mines: [number, number, number, number][]; villages: P[]; leys: P[]; lairs: P[] };
  /** How many of each a drawn layout picks on a half (default a duel's: 1 natural, 2 lanes, 3 lairs, 4 villages, 2 leys, 3 ruins). */
  picks?: Partial<Record<'natural' | 'lanes' | 'lairs' | 'villages' | 'leys' | 'ruins', number>>;
  /** Where a drawn layout may put the expansions. */
  zones: {
    natural: P[];
    lanes: P[];
    lairs: { lair: P; vein: P }[];
    villages: P[];
    leys: P[];
    /** Ruins: the classic layout takes the first three, in kind order. */
    ruins: P[];
  };
  /** Roads, given the river's crossings (empty without a river). */
  routes(x: { bridges: Crossing[]; fords: Crossing[] }): P[][];
  /** Dense stands of wood: [x, z, radius]. */
  woods: [number, number, number][];
}

/**
 * A duel map. `seed` shapes the terrain (noise); `layout` places the expansions: 0 is the spec's classic map,
 * anything else draws zones, spots and vein richness from its own stream. Every pick is mirrored, and each start
 * always keeps its home vein and ley stone where they are.
 */
export function generateDuel(map: GameMap, seed: number, layout: number, spec: DuelSpec) {
  // (inside the function: GameMap imports this module, so N isn't ready at module load)
  const M = N - 1;
  /** The 180° partner of a point (tile centre coordinates). */
  // A point's mirror is N − x: tile t's centre is t + 0.5 and its mirror tile M − t's is N − (t + 0.5). (Mirroring
  // points as M − x put every feature, road and woodline on the north-east half a tile off its twin: thousands of
  // tiles walked differently, and the home ley stone was 67 tiles' walk from one hall and 42 from the other.)
  const rot = ([x, z]: P): P => [N - x, N - z];
  const rng = mulberry32(seed);
  const nA = createNoise2D(rng),
    nB = createNoise2D(rng),
    nC = createNoise2D(rng),
    nD = createNoise2D(rng);
  // noise that reads the same at a point and its rotated partner
  // (on tile indices: tile x's mirror is M − x; `o` shifts the field without breaking the symmetry)
  const sym = (n: (x: number, y: number) => number, x: number, z: number, f: number, o = 0) => (n(x * f + o, z * f) + n((M - x) * f + o, (M - z) * f)) * 0.5;
  const { ground, level, trees, road } = map;
  const at = (x: number, z: number) => z * N + x;
  const inB = (x: number, z: number) => x >= 0 && z >= 0 && x < N && z < N;
  ground.fill(Ground.Grass);
  level.fill(0);
  trees.fill(0);
  road.fill(0);

  // ---------------------------------------------------------------- river
  // centreline along the x=z diagonal; u points across it toward the north-east player
  const u: P = [Math.SQRT1_2, -Math.SQRT1_2];
  // offsets odd about t=0.5 keep the river symmetric under the rotation
  const off = (t: number) => {
    const s = t - 0.5;
    return 15 * dsin(2 * Math.PI * 1.5 * s) + 5 * dsin(2 * Math.PI * 3.5 * s) + 3 * (nA(t * 5, 0.5) - nA((1 - t) * 5, 0.5));
  };
  const halfW = (t: number) => 3.1 + 0.8 * dcos(2 * Math.PI * 2 * (t - 0.5));
  // (from the first tile's centre to the last's, so the river's own mirror is itself)
  const river = (t: number): P => [0.5 + t * M + off(t) * u[0], 0.5 + t * M + off(t) * u[1]];
  const riverDist = new Float32Array(N * N).fill(99);
  if (spec.river)
  for (let k = -12; k <= 612; k++) {
    const t = k / 600;
    const [rx, rz] = river(t);
    const w = halfW(t) + 14;
    for (let z = Math.floor(rz - w); z <= rz + w; z++)
      for (let x = Math.floor(rx - w); x <= rx + w; x++) {
        if (!inB(x, z)) continue;
        const d = dhypot(x + 0.5 - rx, z + 0.5 - rz) - halfW(t);
        if (d < riverDist[at(x, z)]) riverDist[at(x, z)] = d;
      }
  }
  if (spec.river)
  for (let i = 0; i < N * N; i++) {
    const d = riverDist[i] + sym(nB, i % N, (i / N) | 0, 0.3) * 0.35;
    if (d < 0) ground[i] = Ground.Water;
    else if (d < 1.3) ground[i] = Ground.Shallow;
  }
  /** A crossing at parameter t: its centre and an approach point on each bank. */
  const crossing = (t: number) => {
    const c = river(t);
    const r = halfW(t) + 5;
    return { c, a: [c[0] - u[0] * r, c[1] - u[1] * r] as P, b: [c[0] + u[0] * r, c[1] + u[1] * r] as P };
  };
  const bridges = (spec.river?.bridges ?? []).map(crossing);
  const fords = (spec.river?.fords ?? []).map(crossing);

  // ---------------------------------------------------------------- channels
  const segDist = (x: number, z: number, a: P, b: P) => {
    const vx = b[0] - a[0],
      vz = b[1] - a[1];
    const t = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz), 0, 1);
    return dhypot(x - a[0] - vx * t, z - a[1] - vz * t);
  };
  const lines = (spec.channels ?? []).flatMap((c) => [c, { pts: c.pts.map(rot), w: c.w }]);
  /** The channels' own tiles (a frozen map freezes these, not its lakes). */
  const chan = new Uint8Array(N * N);
  if (lines.length) {
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        let d = 99;
        for (const c of lines) for (let k = 0; k < c.pts.length - 1; k++) d = Math.min(d, segDist(x + 0.5, z + 0.5, c.pts[k], c.pts[k + 1]) - c.w);
        const i = at(x, z);
        riverDist[i] = Math.min(riverDist[i], d);
        const e = d + sym(nB, x, z, 0.3) * 0.35;
        if (e < 0) ground[i] = Ground.Water;
        else if (e < 1.3) ground[i] = Ground.Shallow;
        if (e < 1.3) chan[i] = 1;
      }
  }
  /** The way across the channel nearest a point: a unit vector across its nearest segment, and its half-width. */
  const across = (p: P): { n: P; len: number } => {
    let best = { d: 1e9, n: [1, 0] as P, len: 4 };
    for (const c of lines)
      for (let k = 0; k < c.pts.length - 1; k++) {
        const d = segDist(p[0], p[1], c.pts[k], c.pts[k + 1]);
        if (d >= best.d) continue;
        const vx = c.pts[k + 1][0] - c.pts[k][0],
          vz = c.pts[k + 1][1] - c.pts[k][1],
          l = dhypot(vx, vz);
        best = { d, n: [-vz / l, vx / l], len: c.w + 2.2 };
      }
    return best;
  };

  // ---------------------------------------------------------------- the mere
  // carved before the rock, so walls drawn into it stop at its shore and seal it: by day, the way across is round
  if (spec.mere) {
    const C = N / 2,
      r = spec.mere;
    const ice: number[] = [];
    map.shifts.push({ kind: 'mere', tiles: ice });
    for (let z = Math.floor(C - r - 4); z <= C + r + 4; z++)
      for (let x = Math.floor(C - r - 4); x <= C + r + 4; x++) {
        const d = dhypot(x + 0.5 - C, z + 0.5 - C) - r * (1 + sym(nD, x, z, 0.07) * 0.2);
        if (d >= 0) continue;
        ground[at(x, z)] = d < -1.2 ? Ground.Water : Ground.Shallow;
        ice.push(at(x, z));
      }
  }

  // ---------------------------------------------------------------- mountains
  // [x, z, rx, rz, angle] on the south-west player's half; mirrored for the other
  const { massifs, ridges, lakes, plateaus } = spec;
  const rockAt = (x: number, z: number) => {
    let v = -1;
    for (const [mx, mz, rx, rz, a] of massifs)
      for (const [qx, qz] of [[mx, mz] as P, rot([mx, mz])]) {
        const dx = x - qx,
          dz = z - qz;
        const c = dcos(a),
          s = dsin(a);
        const lx = (dx * c + dz * s) / rx,
          lz = (-dx * s + dz * c) / rz;
        v = Math.max(v, 1 - dhypot(lx, lz));
      }
    return v + sym(nC, x - 0.5, z - 0.5, 0.12) * 0.22 + sym(nD, x - 0.5, z - 0.5, 0.35) * 0.08;
  };
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) if (ground[at(x, z)] === Ground.Grass && rockAt(x + 0.5, z + 0.5) > 0) ground[at(x, z)] = Ground.Rock;

  // mountain ridges: long walls between the lanes, each broken by a pass
  for (const r of ridges)
    for (const [pts, pass] of [
      [r.pts, r.pass],
      [r.pts.map(rot), r.pass.map(rot)],
    ] as [P[], P[]][]) {
      const pr = r.passR ?? 4.5;
      // a slot cuts across the wall's overall run
      const ex = pts[pts.length - 1][0] - pts[0][0],
        ez = pts[pts.length - 1][1] - pts[0][1],
        el = dhypot(ex, ez);
      const inPass = (px: number, pz: number) =>
        pass.some((q) => (r.slot ? Math.abs(((px - q[0]) * ex + (pz - q[1]) * ez) / el) < pr && dhypot(px - q[0], pz - q[1]) < pr + r.w * 2 : dhypot(px - q[0], pz - q[1]) < pr));
      for (let z = 0; z < N; z++)
        for (let x = 0; x < N; x++) {
          const px = x + 0.5,
            pz = z + 0.5;
          let d = 1e9;
          for (let k = 0; k < pts.length - 1; k++) d = Math.min(d, segDist(px, pz, pts[k], pts[k + 1]));
          const w = r.w * (1 + sym(nC, x, z, 0.15) * 0.45);
          if (d > w || inPass(px, pz)) continue;
          if (ground[at(x, z)] === Ground.Grass) ground[at(x, z)] = Ground.Rock;
        }
    }

  // lakes: still water in the lowlands
  for (const [lx, lz, r] of lakes)
    for (const c of [[lx, lz] as P, rot([lx, lz])])
      for (let z = Math.floor(c[1] - r - 3); z <= c[1] + r + 3; z++)
        for (let x = Math.floor(c[0] - r - 3); x <= c[0] + r + 3; x++) {
          if (!inB(x, z) || ground[at(x, z)] !== Ground.Grass) continue;
          const d = dhypot(x + 0.5 - c[0], z + 0.5 - c[1]) - r * (1 + sym(nD, x, z, 0.2) * 0.3);
          if (d < -1.2) ground[at(x, z)] = Ground.Water;
          else if (d < 0) ground[at(x, z)] = Ground.Shallow;
        }

  // ---------------------------------------------------------------- plateaus
  const ramps: P[] = [];
  for (const p of plateaus) {
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        for (const [c, sgn] of [
          [p.c, 1],
          [rot(p.c), -1],
        ] as [P, number][]) {
          void sgn;
          const v = 1 - dhypot((x + 0.5 - c[0]) / p.rx, (z + 0.5 - c[1]) / p.rz) + sym(nD, x, z, 0.1) * 0.18;
          if (v > 0 && ground[at(x, z)] !== Ground.Water && ground[at(x, z)] !== Ground.Shallow) level[at(x, z)] = 1;
        }
      }
    for (const r of p.ramps) ramps.push(r, rot(r));
  }
  const nearRamp = (x: number, z: number) => ramps.some(([rx, rz]) => dhypot(x + 0.5 - rx, z + 0.5 - rz) < 3.4);
  // cliff band: high tiles that touch low ground, except at the ramps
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
  // (a wetter map spreads it further from the water, but never onto a hall's ground)
  const wet = spec.wet ?? 0;
  const halls = spec.seats.flatMap(({ start: s }) => [[s[0] + 2, s[1] + 2] as P, rot([s[0] + 2, s[1] + 2])]);
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = at(x, z);
      if (ground[i] !== Ground.Grass || level[i] !== 0) continue;
      const d = riverDist[i];
      if (wet && halls.some((h) => dhypot(x + 0.5 - h[0], z + 0.5 - h[1]) < 20)) continue;
      if (d > 2 && d < 11 + wet * 10 && sym(nB, x, z, 0.07) + sym(nA, x, z, 0.25) * 0.25 > 0.5 - (11 - d) * 0.015 - wet * 0.25) ground[i] = Ground.Marsh;
    }

  // ---------------------------------------------------------------- starts and mines
  for (const half of [0, 1]) for (const { start: s } of spec.seats) map.starts.push(half ? { tx: M - s[0] - 3, tz: M - s[1] - 3 } : { tx: s[0], tz: s[1] });
  const clearings: { x: number; z: number; r: number }[] = [];
  const addMine = (tx: number, tz: number, gold: number, clear: number) => {
    map.mines.push({ tx, tz, gold }, { tx: M - tx - 2, tz: M - tz - 2, gold });
    clearings.push({ x: tx + 1.5, z: tz + 1.5, r: clear }, { x: N - tx - 1.5, z: N - tz - 1.5, r: clear });
  };
  for (const { vein } of spec.seats) addMine(vein[0], vein[1], 70000, 4.5); // each hall's main: every layout
  if (!layout) for (const [x, z, gold, clear] of spec.classic.mines) addMine(x, z, gold, clear);
  for (const s of map.starts) clearings.push({ x: s.tx + 2, z: s.tz + 2, r: 11 });
  // a drawn layout's own stream, apart from the terrain's
  const pick = mulberry32((layout * 7919 + 17) >>> 0);
  const shuffled = <T>(a: readonly T[]): T[] => {
    const out = [...a];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(pick() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  /** A spot somewhere in a zone: up to `r` tiles from its centre. */
  const jitter = (c: P, r: number): P => {
    const a = pick() * Math.PI * 2,
      d = Math.sqrt(pick()) * r;
    return [c[0] + dcos(a) * d, c[1] + dsin(a) * d];
  };
  // how many of each a drawn layout puts on a half (a team map's halves hold more halls, so more)
  const P = { natural: 1, lanes: 2, lairs: 3, villages: 4, leys: 2, ruins: 3, ...spec.picks };
  const lairZones = layout ? shuffled(spec.zones.lairs).slice(0, P.lairs) : [];

  // ---------------------------------------------------------------- roads
  const routes = spec.routes({ bridges, fords });
  if (spec.run) {
    routes.push(spec.run);
    for (const half of [0, 1]) for (const p of spec.run) map.run.push(half ? { tx: M - Math.round(p[0]), tz: M - Math.round(p[1]) } : { tx: Math.round(p[0]), tz: Math.round(p[1]) });
  }
  const stampRoad = (x: number, z: number) => {
    // a two-tile road, each tile with its exact mirror
    for (let dz = 0; dz <= 1; dz++)
      for (let dx = 0; dx <= 1; dx++)
        for (const [tx, tz] of [
          [Math.floor(x - 0.5) + dx, Math.floor(z - 0.5) + dz],
          [M - Math.floor(x - 0.5) - dx, M - Math.floor(z - 0.5) - dz],
        ]) {
          if (!inB(tx, tz)) continue;
          const i = at(tx, tz);
          const g = ground[i];
          if (g === Ground.Water || g === Ground.Shallow || g === Ground.Ford || g === Ground.Bridge) continue;
          // a road climbs a cliff only where a ramp is; elsewhere it cuts a pass through rock
          if (g === Ground.Cliff) continue;
          ground[i] = Ground.Dirt;
          road[i] = 1;
        }
  };
  for (const pts of routes)
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k],
        [bx, bz] = pts[k + 1];
      const steps = Math.ceil(dhypot(bx - ax, bz - az) * 2);
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        // a gentle wander, pinned at both ends
        const w = dsin(t * Math.PI) * 2.2;
        stampRoad(ax + (bx - ax) * t + nC(t * 2.5 + k * 7, 1.3) * w, az + (bz - az) * t + nC(1.3, t * 2.5 + k * 7) * w);
      }
    }

  // ---------------------------------------------------------------- crossings
  /** A crossing at `c` across water whose normal is `u`, `len` tiles to either bank; `out` collects its ford tiles. */
  const spanAt = (c: P, u: P, len: number, kind: Ground, width: number, out?: number[]) => {
    const [cx, cz] = c;
    map.crossings.push({ x: cx, z: cz, ux: u[0], uz: u[1], hw: width / 2, len, kind: kind === Ground.Bridge ? 'bridge' : 'ford' });
    const v: P = [-u[1], u[0]]; // along the river
    for (let a = -12; a <= 12; a += 0.25)
      for (let b = -width / 2; b <= width / 2; b += 0.25) {
        const x = Math.floor(cx + u[0] * a + v[0] * b),
          z = Math.floor(cz + u[1] * a + v[1] * b);
        if (!inB(x, z)) continue;
        // each tile with its exact mirror: rounding each half's crossing on its own left a diagonal bridge a tile
        // narrower on one side than its twin (and at high water on the March, every army crosses a bridge)
        for (const i of [at(x, z), at(M - x, M - z)])
          if (ground[i] === Ground.Water || ground[i] === Ground.Shallow) {
            ground[i] = kind;
            out?.push(i);
          } else if (Math.abs(a) < 9 && Math.abs(b) < 1.3 && (ground[i] === Ground.Marsh || ground[i] === Ground.Grass)) {
            ground[i] = Ground.Dirt;
            road[i] = 1;
          }
      }
  };
  spec.river?.bridges.forEach((t, k) => spanAt(bridges[k].c, u, halfW(t) + 2.2, Ground.Bridge, 2.6));
  spec.river?.fords.forEach((t, k) => spanAt(fords[k].c, u, halfW(t) + 2.2, Ground.Ford, 4));
  if (spec.spans?.length) {
    const tide: number[] = [];
    for (const s of spec.spans)
      for (const [c, k] of [
        [s.at, 1],
        [rot(s.at), -1],
      ] as [P, number][]) {
        const { n, len } = across(c);
        spanAt(c, [n[0] * k, n[1] * k], len, s.kind === 'bridge' ? Ground.Bridge : Ground.Ford, s.kind === 'bridge' ? 2.6 : 4, s.kind === 'tide' ? tide : undefined);
      }
    if (tide.length) map.shifts.push({ kind: 'tide', tiles: tide });
  }

  // ---------------------------------------------------------------- a drawn layout's veins
  // after the roads, so no vein sits on one; before the woods, so each gets its clearing
  if (layout) {
    const okVein = (tx: number, tz: number) => {
      for (const [qx, qz] of [
        [tx, tz],
        [M - tx - 2, M - tz - 2],
      ]) {
        const lv = level[at(qx + 1, qz + 1)];
        for (let z = qz - 1; z <= qz + 3; z++)
          for (let x = qx - 1; x <= qx + 3; x++) {
            if (!inB(x, z) || x < 3 || z < 3 || x > M - 3 || z > M - 3) return false;
            const g = ground[at(x, z)];
            if ((g !== Ground.Grass && g !== Ground.Dirt && g !== Ground.Marsh) || road[at(x, z)] || level[at(x, z)] !== lv) return false;
          }
      }
      // the halves must not crowd each other, and veins keep their distance from halls and other veins
      if (dhypot(tx - (M - tx - 2), tz - (M - tz - 2)) < 24) return false;
      for (const st of map.starts) if (dhypot(st.tx + 2 - (tx + 1.5), st.tz + 2 - (tz + 1.5)) < 18) return false;
      for (const mm of map.mines) if (dhypot(mm.tx - tx, mm.tz - tz) < 14) return false;
      return true;
    };
    const vein = (want: P, gold: number, clear: number) => {
      for (let r = 0; r < 10; r++)
        for (let dz = -r; dz <= r; dz++)
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
            const tx = Math.round(want[0] - 1.5) + dx,
              tz = Math.round(want[1] - 1.5) + dz;
            if (!okVein(tx, tz)) continue;
            addMine(tx, tz, gold, clear);
            return true;
          }
      return false;
    };
    // richness in steps of 5,000: a natural is modest, lanes middling, the guarded vein rich
    const gold = (lo: number, hi: number) => lo + Math.floor(pick() * ((hi - lo) / 5000 + 1)) * 5000;
    for (const { outvein } of spec.seats) if (outvein) vein(outvein, 50000, 8);
    let naturals = 0;
    for (const z of shuffled(spec.zones.natural)) if (naturals < P.natural && vein(jitter(z, 4), gold(35000, 45000), 8)) naturals++;
    let lanes = 0;
    for (const z of shuffled(spec.zones.lanes)) if (lanes < P.lanes && vein(jitter(z, 6), gold(45000, 55000), 8)) lanes++;
    for (const l of lairZones) if (vein(jitter(l.vein, 3), gold(55000, 70000), 7)) break;
  }

  // ---------------------------------------------------------------- forests
  const { woods } = spec;
  const forest = spec.forest ?? 0;
  const fields = (spec.fields ?? []).flatMap(([x, z, r]) => [[x, z, r], [N - x, N - z, r]]);
  /** How open a field keeps the ground here (0 outside every field). */
  const fieldAt = (x: number, z: number) => {
    let v = 0;
    for (const [fx, fz, r] of fields) v = Math.max(v, 1 - dhypot(x - fx, z - fz) / r);
    return Math.min(1, v * 2);
  };
  const woodBonus = (x: number, z: number) => {
    let v = 0;
    for (const [wx, wz, r] of woods)
      for (const [qx, qz] of [[wx, wz] as P, rot([wx, wz])]) v = Math.max(v, 1 - dhypot(x - qx, z - qz) / r);
    return v;
  };
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = at(x, z);
      if (ground[i] !== Ground.Grass) continue;
      const edge = Math.min(x, z, M - x, M - z);
      let d = sym(nB, x, z, 0.055) * 0.6 + sym(nA, x, z, 0.16, 6.4) * 0.3 - 0.02;
      d += woodBonus(x + 0.5, z + 0.5) * 0.9 + forest;
      if (fields.length) d -= fieldAt(x + 0.5, z + 0.5);
      d += clamp(1 - edge / 8, 0, 1) * 0.8;
      if (riverDist[i] < 3) d -= 0.4;
      if (clearings.some((k) => dhypot(x + 0.5 - k.x, z + 0.5 - k.z) < k.r)) continue;
      if (nearRamp(x, z)) continue;
      if (d > 0.12) trees[i] = 1;
    }
  // a few dead trees and snags in the marsh
  for (let i = 0; i < N * N; i++) if (ground[i] === Ground.Marsh && sym(nD, i % N, (i / N) | 0, 0.7) > 0.62) trees[i] = 1;
  // keep roads and their shoulders open
  for (let i = 0; i < N * N; i++) if (road[i]) trees[i] = 0;

  // ---------------------------------------------------------------- villages and ley stones
  // each is placed on the south-west half near its intended spot (nearest firm, level, dry ground),
  // then mirrored; its footprint and a margin are cleared on both sides
  const okSite = (tx: number, tz: number, size: number) => {
    const lv = level[at(tx, tz)];
    for (let z = tz - 1; z <= tz + size; z++)
      for (let x = tx - 1; x <= tx + size; x++) {
        if (!inB(x, z) || x < 2 || z < 2 || x > M - 2 || z > M - 2) return false;
        const g = ground[at(x, z)];
        if ((g !== Ground.Grass && g !== Ground.Dirt) || level[at(x, z)] !== lv) return false;
        const mx = M - x,
          mz = M - z;
        const gm = ground[at(mx, mz)];
        if ((gm !== Ground.Grass && gm !== Ground.Dirt) || level[at(mx, mz)] !== lv) return false;
      }
    // keep clear of mines and starts (and, in a drawn layout, of each other and the far half)
    for (const mm of map.mines) if (Math.abs(mm.tx + 1.5 - (tx + size / 2)) < 6 && Math.abs(mm.tz + 1.5 - (tz + size / 2)) < 6) return false;
    for (const st of map.starts) if (Math.abs(st.tx + 2 - (tx + size / 2)) < 8 && Math.abs(st.tz + 2 - (tz + size / 2)) < 8) return false;
    if (layout) {
      for (const o of [...map.villages, ...map.leys, ...map.lairs]) if (Math.abs(o.tx - tx) < 9 && Math.abs(o.tz - tz) < 9) return false;
      if (dhypot(tx - (M - tx - size + 1), tz - (M - tz - size + 1)) < 16) return false;
    }
    return true;
  };
  const place = (want: P, size: number, out: { tx: number; tz: number }[]) => {
    for (let r = 0; r < 14; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const tx = Math.round(want[0]) + dx,
            tz = Math.round(want[1]) + dz;
          if (!okSite(tx, tz, size)) continue;
          out.push({ tx, tz }, { tx: M - tx - size + 1, tz: M - tz - size + 1 });
          for (const [qx, qz] of [
            [tx, tz],
            [M - tx - size + 1, M - tz - size + 1],
          ])
            for (let z = qz - 3; z < qz + size + 3; z++) for (let x = qx - 3; x < qx + size + 3; x++) if (inB(x, z) && x > 0 && z > 0 && x < M && z < M) trees[at(x, z)] = 0;
          return true;
        }
    return false;
  };
  if (layout) {
    // a drawn layout: the home ley stone stays; the rest come from their zones, each somewhere inside it
    for (const { ley, outley } of spec.seats) for (const l of [ley, outley]) if (l) place(l, 2, map.leys);
    for (const { village } of spec.seats) if (village) place(village, 3, map.villages);
    let n = 0;
    for (const z of shuffled(spec.zones.villages)) if (n < P.villages && place(jitter(z, 5), 3, map.villages)) n++;
    n = 0;
    for (const z of shuffled(spec.zones.leys)) if (n < P.leys && place(jitter(z, 5), 2, map.leys)) n++;
    for (const l of lairZones) place(jitter(l.lair, 3), 3, map.lairs);
  } else {
    for (const { village } of spec.seats) if (village) place(village, 3, map.villages);
    for (const v of spec.classic.villages) place(v, 3, map.villages);
    for (const l of [...spec.seats.flatMap((s) => (s.outley ? [s.ley, s.outley] : [s.ley])), ...spec.classic.leys]) place(l, 2, map.leys);
    for (const l of spec.classic.lairs) place(l, 3, map.lairs);
  }

  // ---------------------------------------------------------------- Wellwright ruins
  // one of each kind on each half, off the home plateau and clear of every other site, mirrored
  const ruinOk = (tx: number, tz: number) => {
    if (!okSite(tx, tz, 2) || level[at(tx, tz)] !== 0) return false;
    // both copies, since a 2×2 mirrors a tile off from a 3×3
    for (const [qx, qz] of [
      [tx, tz],
      [M - tx - 1, M - tz - 1],
    ])
      for (const o of [...map.villages, ...map.leys, ...map.lairs, ...map.ruins]) if (Math.abs(o.tx - qx) < 9 && Math.abs(o.tz - qz) < 9) return false;
    for (const st of map.starts) if (dhypot(st.tx + 2 - (tx + 1), st.tz + 2 - (tz + 1)) < 30) return false;
    return dhypot(tx - (M - tx - 1), tz - (M - tz - 1)) >= 20;
  };
  const ruin = (want: P, kind: 0 | 1 | 2) => {
    for (let r = 0; r < 14; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const tx = Math.round(want[0] - 1) + dx,
            tz = Math.round(want[1] - 1) + dz;
          if (!ruinOk(tx, tz)) continue;
          map.ruins.push({ tx, tz, kind }, { tx: M - tx - 1, tz: M - tz - 1, kind });
          for (const [qx, qz] of [
            [tx, tz],
            [M - tx - 1, M - tz - 1],
          ])
            for (let z = qz - 3; z < qz + 5; z++) for (let x = qx - 3; x < qx + 5; x++) if (inB(x, z) && x > 0 && z > 0 && x < M && z < M) trees[at(x, z)] = 0;
          return true;
        }
    return false;
  };
  if (layout) {
    const kinds = shuffled([0, 1, 2] as const);
    let n = 0;
    for (const z of shuffled(spec.zones.ruins)) if (n < P.ruins && ruin(jitter(z, 5), kinds[n % 3])) n++;
  } else spec.zones.ruins.slice(0, P.ruins).forEach((z, k) => ruin(z, (k % 3) as 0 | 1 | 2));

  // ---------------------------------------------------------------- vents, on open ground
  for (const [vx, vz] of spec.vents ?? []) {
    map.vents.push({ tx: Math.round(vx), tz: Math.round(vz) }, { tx: M - Math.round(vx), tz: M - Math.round(vz) });
    for (const [qx, qz] of [
      [vx, vz],
      [M - vx, M - vz],
    ])
      for (let z = Math.floor(qz - 3); z <= qz + 3; z++) for (let x = Math.floor(qx - 3); x <= qx + 3; x++) if (inB(x, z)) trees[at(x, z)] = 0;
  }

  map.wildfire = !!spec.wildfire;
  map.wisps = spec.wisps ?? 0;

  // ---------------------------------------------------------------- border
  for (let k = 0; k < N; k++)
    for (const [x, z] of [
      [k, 0],
      [k, M],
      [0, k],
      [M, k],
    ])
      if (ground[at(x, z)] !== Ground.Rock && ground[at(x, z)] !== Ground.Water) {
        ground[at(x, z)] = Ground.Grass;
        trees[at(x, z)] = 1;
      }

  // ---------------------------------------------------------------- the channels frozen over, stretch by stretch
  // (last, after the border has taken its edge tiles, so every stretch starts whole)
  if (spec.frozen) {
    const n = spec.frozen;
    const stretches: number[][] = Array.from({ length: n }, () => []);
    for (let i = 0; i < N * N; i++) {
      if (!chan[i] || (ground[i] !== Ground.Water && ground[i] !== Ground.Shallow)) continue;
      ground[i] = Ground.Ice;
      stretches[Math.min(n - 1, Math.floor((((i % N) + ((i / N) | 0)) / (2 * M)) * n))].push(i);
    }
    for (const tiles of stretches) if (tiles.length) map.shifts.push({ kind: 'thin', tiles });
  }
}

/**
 * Stray Flocks for a map whose two halves are each their own reflection across the line from the south-west corner to
 * the middle (the Moot, the Mirefields; core/Flocks.ts): the tile nearest `mark` with walkable land of one level three
 * tiles round, off the road and clear of every site, as are its reflection and both their half-turned twins, in the
 * order spot, its twin, reflection, its twin. `onLine`: one spot on the line itself (tx + tz = 255), and its twin;
 * there the road may run by (a corner hall's road keeps to the line).
 * Wood under a flock is cut.
 */
export function strayFlocks(map: GameMap, [mx, mz]: P, onLine = false): { tx: number; tz: number }[] {
  const M = N - 1;
  const sites = [...map.mines, ...map.villages, ...map.lairs, ...map.wallows].map((v) => ({ ...v, s: 3 })).concat([...map.leys, ...map.ruins, ...map.shrines, ...map.springs, ...map.pools].map((v) => ({ ...v, s: 2 })));
  const open = (tx: number, tz: number) => {
    for (let z = tz - 3; z <= tz + 3; z++) for (let x = tx - 3; x <= tx + 3; x++) if (!map.woodFree(x, z) || (!onLine && map.road[z * N + x]) || map.level[z * N + x] !== map.level[tz * N + tx]) return false;
    return sites.every((o) => Math.abs(o.tx + o.s / 2 - tx) > 6 || Math.abs(o.tz + o.s / 2 - tz) > 6);
  };
  const twins = (tx: number, tz: number): P[] => (onLine ? [[tx, tz], [M - tx, M - tz]] : [[tx, tz], [M - tx, M - tz], [M - tz, M - tx], [tz, tx]]);
  for (let r = 0; r < 24; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const tx = mx + dx,
          tz = onLine ? M - tx : mz + dz;
        if (onLine && dz) continue;
        const all = twins(tx, tz);
        if (!all.every(([x, z]) => open(x, z))) continue;
        for (const [x0, z0] of all) for (let z = z0 - 3; z <= z0 + 3; z++) for (let x = x0 - 3; x <= x0 + 3; x++) map.trees[z * N + x] = 0;
        return all.map(([x, z]) => ({ tx: x, tz: z }));
      }
  return [];
}

