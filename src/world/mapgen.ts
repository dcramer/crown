/**
 * "The Sundered Vale": the 1v1 map, 256×256 tiles, 180° rotationally symmetric.
 *
 * Layout (south-west start vs north-east start):
 * - a meandering river runs corner to corner between the two halves, crossed by a bridge at the
 *   centre, a ford on each flank and a bridge out near each far corner;
 * - each base sits on a plateau with two ramps, and a hill on each side overlooks the centre;
 * - mountain massifs split each half into north, centre and south lanes;
 * - marsh lines the river in the lowlands, woods belt the edges and fill the gaps;
 * - roads (two tiles wide) link the bases to every crossing.
 * The hand-placed layout decides where things are; noise only roughens the edges.
 */
import { createNoise2D } from 'simplex-noise';
import { mulberry32, clamp } from '../core/util';
import { Ground, N, type GameMap } from './GameMap';

type P = [number, number];

export function generateVale(map: GameMap, seed: number) {
  // (inside the function: GameMap imports this module, so N isn't ready at module load)
  const M = N - 1;
  /** The 180° partner of a point (tile centre coordinates). */
  const rot = ([x, z]: P): P => [M - x, M - z];
  const rng = mulberry32(seed);
  const nA = createNoise2D(rng),
    nB = createNoise2D(rng),
    nC = createNoise2D(rng),
    nD = createNoise2D(rng);
  // noise that reads the same at a point and its rotated partner
  const sym = (n: (x: number, y: number) => number, x: number, z: number, f: number) => (n(x * f, z * f) + n((M - x) * f, (M - z) * f)) * 0.5;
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
    return 15 * Math.sin(2 * Math.PI * 1.5 * s) + 5 * Math.sin(2 * Math.PI * 3.5 * s) + 3 * (nA(t * 5, 0.5) - nA((1 - t) * 5, 0.5));
  };
  const halfW = (t: number) => 3.1 + 0.8 * Math.cos(2 * Math.PI * 2 * (t - 0.5));
  const river = (t: number): P => [t * M + off(t) * u[0], t * M + off(t) * u[1]];
  const riverDist = new Float32Array(N * N).fill(99);
  for (let k = -12; k <= 612; k++) {
    const t = k / 600;
    const [rx, rz] = river(t);
    const w = halfW(t) + 14;
    for (let z = Math.floor(rz - w); z <= rz + w; z++)
      for (let x = Math.floor(rx - w); x <= rx + w; x++) {
        if (!inB(x, z)) continue;
        const d = Math.hypot(x + 0.5 - rx, z + 0.5 - rz) - halfW(t);
        if (d < riverDist[at(x, z)]) riverDist[at(x, z)] = d;
      }
  }
  for (let i = 0; i < N * N; i++) {
    const d = riverDist[i] + nB((i % N) * 0.3, ((i / N) | 0) * 0.3) * 0.35;
    if (d < 0) ground[i] = Ground.Water;
    else if (d < 1.3) ground[i] = Ground.Shallow;
  }
  /** A crossing at parameter t: its centre and an approach point on each bank. */
  const crossing = (t: number) => {
    const c = river(t);
    const r = halfW(t) + 5;
    return { c, a: [c[0] - u[0] * r, c[1] - u[1] * r] as P, b: [c[0] + u[0] * r, c[1] + u[1] * r] as P };
  };
  const bridges = [0.5, 0.14, 0.86].map(crossing);
  const fords = [0.31, 0.69].map(crossing);

  // ---------------------------------------------------------------- mountains
  // [x, z, rx, rz, angle] on the south-west player's half; mirrored for the other
  const massifs: [number, number, number, number, number][] = [
    [72, 156, 17, 8, 0.6], // splits the centre lane from the north lane
    [26, 118, 9, 15, 0.2], // west wall of the north lane
    [124, 226, 15, 7, -0.15], // splits the south lane from the base approach
    [6, 249, 20, 14, 0.7], // corner behind the base
    [168, 250, 22, 6, 0], // south edge
    [3, 176, 6, 20, 0], // west edge
  ];
  const rockAt = (x: number, z: number) => {
    let v = -1;
    for (const [mx, mz, rx, rz, a] of massifs)
      for (const [qx, qz] of [[mx, mz] as P, rot([mx, mz])]) {
        const dx = x - qx,
          dz = z - qz;
        const c = Math.cos(a),
          s = Math.sin(a);
        const lx = (dx * c + dz * s) / rx,
          lz = (-dx * s + dz * c) / rz;
        v = Math.max(v, 1 - Math.hypot(lx, lz));
      }
    return v + sym(nC, x, z, 0.12) * 0.22 + sym(nD, x, z, 0.35) * 0.08;
  };
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) if (ground[at(x, z)] === Ground.Grass && rockAt(x + 0.5, z + 0.5) > 0) ground[at(x, z)] = Ground.Rock;

  // mountain ridges: long walls between the lanes, each broken by a pass
  const ridges: { pts: P[]; w: number; pass: P[] }[] = [
    // between the north and centre lanes
    { pts: [[58, 176], [70, 152], [84, 126]], w: 3.6, pass: [[72, 148]] },
    // between the centre and south lanes
    { pts: [[106, 204], [132, 198], [160, 202], [178, 196]], w: 3.4, pass: [[146, 199]] },
    // a spur off the west wall, so the north lane bends
    { pts: [[8, 92], [30, 88], [44, 76]], w: 3.2, pass: [] },
    // a spur off the south edge
    { pts: [[96, 252], [104, 238]], w: 3.4, pass: [] },
  ];
  const segDist = (x: number, z: number, a: P, b: P) => {
    const vx = b[0] - a[0],
      vz = b[1] - a[1];
    const t = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz), 0, 1);
    return Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t);
  };
  for (const r of ridges)
    for (const [pts, pass] of [
      [r.pts, r.pass],
      [r.pts.map(rot), r.pass.map(rot)],
    ] as [P[], P[]][])
      for (let z = 0; z < N; z++)
        for (let x = 0; x < N; x++) {
          const px = x + 0.5,
            pz = z + 0.5;
          let d = 1e9;
          for (let k = 0; k < pts.length - 1; k++) d = Math.min(d, segDist(px, pz, pts[k], pts[k + 1]));
          const w = r.w * (1 + sym(nC, x, z, 0.15) * 0.45);
          if (d > w || pass.some((q) => Math.hypot(px - q[0], pz - q[1]) < 4.5)) continue;
          if (ground[at(x, z)] === Ground.Grass) ground[at(x, z)] = Ground.Rock;
        }

  // lakes: still water in the lowlands
  const lakes: [number, number, number][] = [
    [68, 110, 5],
    [198, 214, 6],
    [100, 92, 5],
  ];
  for (const [lx, lz, r] of lakes)
    for (const c of [[lx, lz] as P, rot([lx, lz])])
      for (let z = Math.floor(c[1] - r - 3); z <= c[1] + r + 3; z++)
        for (let x = Math.floor(c[0] - r - 3); x <= c[0] + r + 3; x++) {
          if (!inB(x, z) || ground[at(x, z)] !== Ground.Grass) continue;
          const d = Math.hypot(x + 0.5 - c[0], z + 0.5 - c[1]) - r * (1 + sym(nD, x, z, 0.2) * 0.3);
          if (d < -1.2) ground[at(x, z)] = Ground.Water;
          else if (d < 0) ground[at(x, z)] = Ground.Shallow;
        }

  // ---------------------------------------------------------------- plateaus
  const s0: P = [34, 212]; // south-west hall (top-left tile of its 4×4 footprint)
  const plateaus: { c: P; rx: number; rz: number; ramps: P[] }[] = [
    { c: [38, 214], rx: 25, rz: 21, ramps: [[63, 211], [41, 192]] },
    { c: [104, 160], rx: 10, rz: 9, ramps: [[112, 151], [96, 168]] },
    // the west heights over the far bridge road, and a knoll on the south lane
    { c: [24, 72], rx: 13, rz: 10, ramps: [[30, 82]] },
    { c: [176, 222], rx: 9, rz: 7, ramps: [[170, 229]] },
  ];
  const ramps: P[] = [];
  for (const p of plateaus) {
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        for (const [c, sgn] of [
          [p.c, 1],
          [rot(p.c), -1],
        ] as [P, number][]) {
          void sgn;
          const v = 1 - Math.hypot((x + 0.5 - c[0]) / p.rx, (z + 0.5 - c[1]) / p.rz) + sym(nD, x, z, 0.1) * 0.18;
          if (v > 0 && ground[at(x, z)] !== Ground.Water && ground[at(x, z)] !== Ground.Shallow) level[at(x, z)] = 1;
        }
      }
    for (const r of p.ramps) ramps.push(r, rot(r));
  }
  const nearRamp = (x: number, z: number) => ramps.some(([rx, rz]) => Math.hypot(x + 0.5 - rx, z + 0.5 - rz) < 3.4);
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
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = at(x, z);
      if (ground[i] !== Ground.Grass || level[i] !== 0) continue;
      const d = riverDist[i];
      if (d > 2 && d < 11 && sym(nB, x, z, 0.07) + sym(nA, x, z, 0.25) * 0.25 > 0.5 - (11 - d) * 0.015) ground[i] = Ground.Marsh;
    }

  // ---------------------------------------------------------------- starts and mines
  map.starts.push({ tx: s0[0], tz: s0[1] }, { tx: M - s0[0] - 3, tz: M - s0[1] - 3 });
  const clearings: { x: number; z: number; r: number }[] = [];
  const addMine = (tx: number, tz: number, gold: number, clear: number) => {
    map.mines.push({ tx, tz, gold }, { tx: M - tx - 2, tz: M - tz - 2, gold });
    clearings.push({ x: tx + 1.5, z: tz + 1.5, r: clear }, { x: M - tx - 1.5, z: M - tz - 1.5, r: clear });
  };
  addMine(37, 202, 70000, 4.5); // main, on the plateau
  addMine(72, 226, 40000, 8); // natural, below the east ramp
  addMine(16, 150, 50000, 8); // north lane, under the west wall
  addMine(150, 214, 50000, 8); // south lane
  addMine(88, 128, 60000, 7); // rich and exposed, on the river bank by the north ford
  for (const s of map.starts) clearings.push({ x: s.tx + 2, z: s.tz + 2, r: 11 });

  // ---------------------------------------------------------------- roads
  const routes: P[][] = [
    // centre: base → east ramp → hill → central bridge
    [[36, 214], [63, 211], [84, 196], [96, 170], bridges[0].a],
    // north lane: north ramp → under the west wall → north ford
    [[41, 192], [44, 170], [40, 146], fords[0].a],
    // south lane: east ramp → natural → past the south massif → far bridge
    [[63, 211], [76, 220], [104, 236], [150, 238], [196, 236], bridges[2].a],
    // the far north-west bridge, reached up the west side
    [[40, 146], [30, 96], [26, 60], bridges[1].a],
    // fords and bridges join the far bank's roads through their mirror images
  ];
  const stampRoad = (x: number, z: number) => {
    for (const [qx, qz] of [
      [x, z],
      [M - x, M - z],
    ])
      for (let dz = 0; dz <= 1; dz++)
        for (let dx = 0; dx <= 1; dx++) {
          const tx = Math.floor(qx - 0.5) + dx,
            tz = Math.floor(qz - 0.5) + dz;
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
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        // a gentle wander, pinned at both ends
        const w = Math.sin(t * Math.PI) * 2.2;
        stampRoad(ax + (bx - ax) * t + nC(t * 2.5 + k * 7, 1.3) * w, az + (bz - az) * t + nC(1.3, t * 2.5 + k * 7) * w);
      }
    }

  // ---------------------------------------------------------------- crossings
  const span = (cr: { c: P }, t: number, kind: Ground, width: number) => {
    const [cx, cz] = cr.c;
    map.crossings.push({ x: cx, z: cz, ux: u[0], uz: u[1], hw: width / 2, len: halfW(t) + 2.2, kind: kind === Ground.Bridge ? 'bridge' : 'ford' });
    const v: P = [-u[1], u[0]]; // along the river
    for (let a = -12; a <= 12; a += 0.25)
      for (let b = -width / 2; b <= width / 2; b += 0.25) {
        const x = Math.floor(cx + u[0] * a + v[0] * b),
          z = Math.floor(cz + u[1] * a + v[1] * b);
        if (!inB(x, z)) continue;
        const i = at(x, z);
        if (ground[i] === Ground.Water || ground[i] === Ground.Shallow) ground[i] = kind;
        else if (Math.abs(a) < 9 && Math.abs(b) < 1.3 && (ground[i] === Ground.Marsh || ground[i] === Ground.Grass)) {
          ground[i] = Ground.Dirt;
          road[i] = 1;
        }
      }
  };
  [0.5, 0.14, 0.86].forEach((t, k) => span(bridges[k], t, Ground.Bridge, 2.6));
  [0.31, 0.69].forEach((t, k) => span(fords[k], t, Ground.Ford, 4));

  // ---------------------------------------------------------------- forests
  const woods: [number, number, number][] = [
    // [x, z, radius] dense stands on the south-west half (mirrored)
    [16, 232, 14], // behind the base: the home woodline
    [66, 238, 9],
    [56, 180, 10],
    [92, 214, 9],
    [30, 64, 16],
    [60, 100, 11],
    [140, 196, 12],
    [190, 222, 14],
    [118, 186, 7],
    [12, 200, 10],
    [160, 170, 10],
    [80, 60, 12],
    [130, 160, 6],
  ];
  const woodBonus = (x: number, z: number) => {
    let v = 0;
    for (const [wx, wz, r] of woods)
      for (const [qx, qz] of [[wx, wz] as P, rot([wx, wz])]) v = Math.max(v, 1 - Math.hypot(x - qx, z - qz) / r);
    return v;
  };
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = at(x, z);
      if (ground[i] !== Ground.Grass) continue;
      const edge = Math.min(x, z, M - x, M - z);
      let d = sym(nB, x, z, 0.055) * 0.6 + sym(nA, x + 40, z, 0.16) * 0.3 - 0.02;
      d += woodBonus(x + 0.5, z + 0.5) * 0.9;
      d += clamp(1 - edge / 8, 0, 1) * 0.8;
      if (riverDist[i] < 3) d -= 0.4;
      if (clearings.some((k) => Math.hypot(x + 0.5 - k.x, z + 0.5 - k.z) < k.r)) continue;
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
    // keep clear of mines and starts
    for (const mm of map.mines) if (Math.abs(mm.tx + 1.5 - (tx + size / 2)) < 6 && Math.abs(mm.tz + 1.5 - (tz + size / 2)) < 6) return false;
    for (const st of map.starts) if (Math.abs(st.tx + 2 - (tx + size / 2)) < 8 && Math.abs(st.tz + 2 - (tz + size / 2)) < 8) return false;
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
          return;
        }
  };
  for (const v of [
    [86, 232], // home, on the south road
    [36, 166], // north lane
    [90, 184], // centre, under the hill
    [80, 106], // contested, by the north ford
  ] as P[])
    place(v, 3, map.villages);
  for (const l of [
    [22, 198], // home, on the plateau
    [50, 124], // north lane
    [130, 172], // contested, by the central bridge
  ] as P[])
    place(l, 2, map.leys);
  for (const l of [
    [100, 140], // by the rich mine on the river bank
    [26, 140], // above the north lane's far vein
    [162, 224], // beside the south lane's vein
  ] as P[])
    place(l, 3, map.lairs);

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
}
