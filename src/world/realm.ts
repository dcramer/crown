/**
 * "The Crowned Ring": the map for matches of three to eight sides (two play the Vale, mapgen.ts).
 * 256×256 tiles with n-fold symmetry: every side's sector is the same, so no seat is better than another.
 *
 * - the halls stand on a ring near the edge, each with its home vein, a second vein and a ley stone;
 * - a mountain ridge splits each pair of neighbours, broken by a pass halfway along;
 * - in each gap between neighbours, nearer the middle: a village, then a lair guarding a rich vein;
 * - a lake fills the heart of the realm, ringed with marsh: the shipyards' water, and the long way round;
 * - roads run from every hall to the lake shore, woods fill what's left.
 * Noise is read in a sector's own mirrored angle, so every side gets the same ground.
 */
import { createNoise2D } from 'simplex-noise';
import { clamp, mulberry32 } from '../core/util';
import { Ground, N, type GameMap } from './GameMap';

type P = [number, number];

export function generateRealm(map: GameMap, seed: number, n: number) {
  const M = N - 1;
  const C = M / 2;
  const rng = mulberry32(seed * 31 + n);
  const nA = createNoise2D(rng),
    nB = createNoise2D(rng),
    nC = createNoise2D(rng);
  const { ground, level, trees, road } = map;
  const at = (x: number, z: number) => z * N + x;
  const inB = (x: number, z: number) => x >= 0 && z >= 0 && x < N && z < N;
  ground.fill(Ground.Grass);
  level.fill(0);
  trees.fill(0);
  road.fill(0);

  const sector = (Math.PI * 2) / n;
  // the first hall sits to the south-west, as the Vale's does
  const a0 = Math.PI * 0.75;
  const polar = (r: number, a: number): P => [C + Math.cos(a) * r, C + Math.sin(a) * r];
  const angleOf = (k: number) => a0 + k * sector;
  /** Noise every sector sees alike: sampled at the point's angle folded into half a sector. */
  const sym = (noise: (x: number, y: number) => number, x: number, z: number, f: number) => {
    const dx = x - C,
      dz = z - C;
    const r = Math.hypot(dx, dz);
    let a = (((Math.atan2(dz, dx) - a0) % sector) + sector) % sector;
    if (a > sector / 2) a = sector - a;
    return noise(Math.cos(a) * r * f, Math.sin(a) * r * f);
  };
  /** Every sector's copy of a point given for the first. */
  const copies = (p: P): P[] => {
    const dx = p[0] - C,
      dz = p[1] - C;
    return Array.from({ length: n }, (_, k) => {
      const c = Math.cos(k * sector),
        s = Math.sin(k * sector);
      return [C + dx * c - dz * s, C + dx * s + dz * c] as P;
    });
  };

  // ---------------------------------------------------------------- the lake at the heart
  const lakeR = 15 + n;
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const d = Math.hypot(x + 0.5 - C, z + 0.5 - C) - lakeR * (1 + sym(nA, x, z, 0.08) * 0.18);
      if (d < -1.5) ground[at(x, z)] = Ground.Water;
      else if (d < 0) ground[at(x, z)] = Ground.Shallow;
      else if (d < 6 && sym(nB, x, z, 0.2) > 0.1) ground[at(x, z)] = Ground.Marsh;
    }

  // ---------------------------------------------------------------- ridges between neighbours
  const segDist = (x: number, z: number, a: P, b: P) => {
    const vx = b[0] - a[0],
      vz = b[1] - a[1];
    const t = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz), 0, 1);
    return Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t);
  };
  const ridgeIn = lakeR + 22,
    ridgeOut = 132,
    passR = (ridgeIn + 112) / 2;
  for (let k = 0; k < n; k++) {
    const a = angleOf(k) + sector / 2;
    const p0 = polar(ridgeIn, a),
      p1 = polar(ridgeOut, a);
    const pass = polar(passR, a);
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        const px = x + 0.5,
          pz = z + 0.5;
        const w = 3.6 * (1 + sym(nC, x, z, 0.15) * 0.45);
        if (segDist(px, pz, p0, p1) > w || Math.hypot(px - pass[0], pz - pass[1]) < 5) continue;
        if (ground[at(x, z)] === Ground.Grass) ground[at(x, z)] = Ground.Rock;
      }
  }

  // ---------------------------------------------------------------- halls, veins, sites
  const startR = 98;
  const clearings: { x: number; z: number; r: number }[] = [];
  /** Force a disc to open grass: the halls' and veins' ground is never left to chance. */
  const open = (x: number, z: number, r: number) => {
    clearings.push({ x, z, r });
    for (let tz = Math.floor(z - r); tz <= z + r; tz++)
      for (let tx = Math.floor(x - r); tx <= x + r; tx++) {
        if (!inB(tx, tz) || Math.hypot(tx + 0.5 - x, tz + 0.5 - z) > r) continue;
        const g = ground[at(tx, tz)];
        if (g !== Ground.Water && g !== Ground.Shallow) ground[at(tx, tz)] = Ground.Grass;
      }
  };
  for (let k = 0; k < n; k++) {
    const a = angleOf(k);
    const [hx, hz] = polar(startR, a);
    map.starts.push({ tx: Math.round(hx - 2), tz: Math.round(hz - 2) });
    open(hx, hz, 12);
    // home vein beside the hall, a second one out along the ring
    const home = polar(startR + 3, a + 0.11);
    map.mines.push({ tx: Math.round(home[0] - 1.5), tz: Math.round(home[1] - 1.5), gold: 70000 });
    open(home[0], home[1], 4.5);
    const second = polar(startR - 26, a - sector * 0.2);
    map.mines.push({ tx: Math.round(second[0] - 1.5), tz: Math.round(second[1] - 1.5), gold: 45000 });
    open(second[0], second[1], 6);
    // the rich vein in the gap toward the middle, under a lair
    const rich = polar(lakeR + 10, a + sector / 2);
    map.mines.push({ tx: Math.round(rich[0] - 1.5), tz: Math.round(rich[1] - 1.5), gold: 60000 });
    open(rich[0], rich[1], 7);
  }

  // ---------------------------------------------------------------- roads: every hall to the shore
  const stampRoad = (x: number, z: number) => {
    for (let dz = 0; dz <= 1; dz++)
      for (let dx = 0; dx <= 1; dx++) {
        const tx = Math.floor(x - 0.5) + dx,
          tz = Math.floor(z - 0.5) + dz;
        if (!inB(tx, tz)) continue;
        const i = at(tx, tz);
        const g = ground[i];
        if (g === Ground.Water || g === Ground.Shallow) continue;
        ground[i] = Ground.Dirt;
        road[i] = 1;
      }
  };
  for (let k = 0; k < n; k++) {
    const a = angleOf(k);
    const pts: P[] = [polar(startR - 4, a), polar(startR - 40, a + 0.05), polar(lakeR + 4, a)];
    for (let s = 0; s < pts.length - 1; s++) {
      const [ax, az] = pts[s],
        [bx, bz] = pts[s + 1];
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const w = Math.sin(t * Math.PI) * 2;
        stampRoad(ax + (bx - ax) * t + nC(t * 2.5 + s * 7, 1.3) * w, az + (bz - az) * t + nC(1.3, t * 2.5 + s * 7) * w);
      }
    }
  }

  // ---------------------------------------------------------------- woods
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = at(x, z);
      if (ground[i] !== Ground.Grass) continue;
      const edge = Math.min(x, z, M - x, M - z);
      const r = Math.hypot(x + 0.5 - C, z + 0.5 - C);
      let d = sym(nB, x, z, 0.055) * 0.6 + sym(nA, x + 40, z, 0.16) * 0.3 - 0.05;
      d += clamp(1 - edge / 8, 0, 1) * 0.8;
      // the corners beyond the ring are deep forest
      d += clamp((r - 122) / 10, 0, 1) * 0.6;
      if (clearings.some((c) => Math.hypot(x + 0.5 - c.x, z + 0.5 - c.z) < c.r)) continue;
      if (d > 0.14) trees[i] = 1;
    }
  for (let i = 0; i < N * N; i++) if (road[i]) trees[i] = 0;

  // ---------------------------------------------------------------- villages, ley stones, lairs
  const okSite = (tx: number, tz: number, size: number) => {
    for (let z = tz - 1; z <= tz + size; z++)
      for (let x = tx - 1; x <= tx + size; x++) {
        if (!inB(x, z) || x < 2 || z < 2 || x > M - 2 || z > M - 2) return false;
        const g = ground[at(x, z)];
        if (g !== Ground.Grass && g !== Ground.Dirt) return false;
      }
    for (const mm of map.mines) if (Math.abs(mm.tx + 1.5 - (tx + size / 2)) < 6 && Math.abs(mm.tz + 1.5 - (tz + size / 2)) < 6) return false;
    for (const st of map.starts) if (Math.abs(st.tx + 2 - (tx + size / 2)) < 9 && Math.abs(st.tz + 2 - (tz + size / 2)) < 9) return false;
    return true;
  };
  /** Each sector's copy of a site, at the nearest good spot to where it's wanted; cleared around. */
  const place = (want: P, size: number, out: { tx: number; tz: number }[]) => {
    for (const w of copies(want))
      search: for (let r = 0; r < 14; r++)
        for (let dz = -r; dz <= r; dz++)
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
            const tx = Math.round(w[0] - size / 2) + dx,
              tz = Math.round(w[1] - size / 2) + dz;
            if (!okSite(tx, tz, size)) continue;
            out.push({ tx, tz });
            for (let z = tz - 3; z < tz + size + 3; z++) for (let x = tx - 3; x < tx + size + 3; x++) if (inB(x, z) && x > 0 && z > 0 && x < M && z < M) trees[at(x, z)] = 0;
            break search;
          }
  };
  const a = angleOf(0);
  place(polar(startR - 26, a + sector * 0.36), 3, map.villages); // toward the gap, short of the pass
  place(polar(startR - 8, a - sector * 0.32), 3, map.villages); // a home village along the ring
  place(polar(startR - 14, a + 0.22), 2, map.leys); // home ley stone
  place(polar(lakeR + 12, a), 2, map.leys); // contested, down the road on the shore
  place(polar(lakeR + 17, a + sector * 0.42), 3, map.lairs); // beside the rich vein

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
