/**
 * "The Crowned Ring": the map for matches of three to eight sides (two play the Vale, mapgen.ts).
 * 256×256 tiles with n-fold symmetry: every side's sector is the same, so no seat is better than another.
 *
 * - the halls stand on a ring near the edge, each with its home vein, a second vein and a ley stone;
 * - a mountain ridge splits each pair of neighbours, broken by a pass halfway along;
 * - in each gap between neighbours, nearer the middle: a village, then a lair guarding a rich vein;
 * - a lake fills the heart of the realm, ringed with marsh: open water, and the long way round;
 * - roads run from every hall to the lake shore, woods fill what's left;
 * - a Relic Shrine by the shore in each sector (src/core/Shrines.ts), and a Wayside Altar between each pair of
 *   neighbours (src/core/Altars.ts).
 * Noise is read in a sector's own mirrored angle, so every side gets the same ground.
 */
import { createNoise2D } from 'simplex-noise';
import { clamp, mulberry32 } from '../core/util';
import { Ground, N, type GameMap } from './GameMap';
import { datan2, dcos, dhypot, dsin } from '../core/dmath';

type P = [number, number];

/**
 * `layout` 0 is the classic ring; anything else draws where the second vein, the rich vein and its lair, the
 * villages and the contested ley stone sit inside each sector (and how rich the veins are) from its own stream.
 * One draw serves every sector, so all seats stay alike. The hall, its home vein and home ley stone never move.
 */
export function generateRealm(map: GameMap, seed: number, n: number, layout = 0) {
  const M = N - 1;
  // the turn's centre: tile x spans [x, x + 1), so the half turn takes x to N - x for a point, M - x for a tile index
  const C = N / 2;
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
  const polar = (r: number, a: number): P => [C + dcos(a) * r, C + dsin(a) * r];
  const angleOf = (k: number) => a0 + k * sector;
  /** Noise every sector sees alike: sampled at the point's angle folded into half a sector. */
  const sym = (noise: (x: number, y: number) => number, x: number, z: number, f: number) => {
    const dx = x + 0.5 - C,
      dz = z + 0.5 - C;
    const r = dhypot(dx, dz);
    let a = (((datan2(dz, dx) - a0) % sector) + sector) % sector;
    if (a > sector / 2) a = sector - a;
    return noise(dcos(a) * r * f, dsin(a) * r * f);
  };
  /** Every sector's copy of a point given for the first. */
  const copies = (p: P): P[] => {
    const dx = p[0] - C,
      dz = p[1] - C;
    return Array.from({ length: n }, (_, k) => {
      const c = dcos(k * sector),
        s = dsin(k * sector);
      return [C + dx * c - dz * s, C + dx * s + dz * c] as P;
    });
  };

  // ---------------------------------------------------------------- the lake at the heart
  const lakeR = 15 + n;
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const d = dhypot(x + 0.5 - C, z + 0.5 - C) - lakeR * (1 + sym(nA, x, z, 0.08) * 0.18);
      if (d < -1.5) ground[at(x, z)] = Ground.Water;
      else if (d < 0) ground[at(x, z)] = Ground.Shallow;
      else if (d < 6 && sym(nB, x, z, 0.2) > 0.1) ground[at(x, z)] = Ground.Marsh;
    }

  // ---------------------------------------------------------------- ridges between neighbours
  const segDist = (x: number, z: number, a: P, b: P) => {
    const vx = b[0] - a[0],
      vz = b[1] - a[1];
    const t = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz), 0, 1);
    return dhypot(x - a[0] - vx * t, z - a[1] - vz * t);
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
        if (segDist(px, pz, p0, p1) > w || dhypot(px - pass[0], pz - pass[1]) < 5) continue;
        if (ground[at(x, z)] === Ground.Grass) ground[at(x, z)] = Ground.Rock;
      }
  }

  // ---------------------------------------------------------------- halls, veins, sites
  // at three sides a far rich vein and a neighbour's second sat right at a 140-tile walk, and a turn of a third
  // reads a walk a few tiles longer on the grid than the diagonal seat's, so one seat had both and another neither:
  // nearer the middle, every seat has both
  const startR = n === 3 ? 90 : 98;
  // one draw for every sector (fractions of a sector for angles, tiles for radii)
  const pick = mulberry32((layout * 7919 + 29) >>> 0);
  const range = (classic: number, lo: number, hi: number) => (layout ? lo + pick() * (hi - lo) : classic);
  const steps = (classic: number, lo: number, hi: number) => (layout ? lo + Math.floor(pick() * ((hi - lo) / 5000 + 1)) * 5000 : classic);
  const L = {
    secondR: range(26, 20, 32),
    secondA: range(-0.2, -0.3, -0.12),
    secondGold: steps(45000, 40000, 50000),
    richR: range(10, 8, 14),
    richA: range(0.5, 0.42, 0.58),
    richGold: steps(60000, 55000, 70000),
    lairR: range(17, 15, 20),
    lairA: range(0.42, 0.36, 0.48),
    gapR: range(26, 20, 32),
    gapA: range(0.36, 0.25, 0.4),
    homeVillageR: range(8, 4, 12),
    homeVillageA: range(-0.32, -0.4, -0.25),
    leyR: range(12, 10, 18),
    leyA: range(0, -0.12, 0.12),
    // Wellwright ruins: one of each kind per sector, halfway between the hall and the lake
    ruinR: [range(52, 47, 58), range(52, 47, 58), range(52, 47, 58)],
    ruinA: [range(-0.25, -0.3, -0.2), range(0.1, 0.05, 0.15), range(0.28, 0.22, 0.32)],
    ruinKinds: ((): (0 | 1 | 2)[] => {
      const k: (0 | 1 | 2)[] = [0, 1, 2];
      // a drawn layout shuffles which kind goes where (Fisher–Yates on the layout's stream)
      if (layout)
        for (let i = 2; i > 0; i--) {
          const j = Math.floor(pick() * (i + 1));
          [k[i], k[j]] = [k[j], k[i]];
        }
      return k;
    })(),
  };
  const clearings: { x: number; z: number; r: number }[] = [];
  /** Force a disc to open grass: the halls' and veins' ground is never left to chance. */
  const open = (x: number, z: number, r: number) => {
    clearings.push({ x, z, r });
    for (let tz = Math.floor(z - r); tz <= z + r; tz++)
      for (let tx = Math.floor(x - r); tx <= x + r; tx++) {
        if (!inB(tx, tz) || dhypot(tx + 0.5 - x, tz + 0.5 - z) > r) continue;
        const g = ground[at(tx, tz)];
        if (g !== Ground.Water && g !== Ground.Shallow) ground[at(tx, tz)] = Ground.Grass;
      }
  };
  for (let k = 0; k < n; k++) {
    const a = angleOf(k);
    const [hx, hz] = polar(startR, a);
    map.starts.push({ tx: Math.round(hx - 2), tz: Math.round(hz - 2) });
    open(hx, hz, 12);
    // home vein a walk round the ring from the hall (15 tiles, whatever the radius), a second one farther along
    const home = polar(startR + 3, a + 15 / startR);
    map.mines.push({ tx: Math.round(home[0] - 1.5), tz: Math.round(home[1] - 1.5), gold: 70000 });
    // out of the hall's clearing, so wide enough of its own that every turned seat's Bitterium has the same room
    open(home[0], home[1], 6);
    const second = polar(startR - L.secondR, a + sector * L.secondA);
    map.mines.push({ tx: Math.round(second[0] - 1.5), tz: Math.round(second[1] - 1.5), gold: L.secondGold });
    open(second[0], second[1], 6);
    // the rich vein in the gap toward the middle, under a lair
    const rich = polar(lakeR + L.richR, a + sector * L.richA);
    map.mines.push({ tx: Math.round(rich[0] - 1.5), tz: Math.round(rich[1] - 1.5), gold: L.richGold });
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
      const steps = Math.ceil(dhypot(bx - ax, bz - az) * 2);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const w = dsin(t * Math.PI) * 2;
        // the wander turns with the sector, so every hall's road wanders alike
        const ox = nC(t * 2.5 + s * 7, 1.3) * w,
          oz = nC(1.3, t * 2.5 + s * 7) * w;
        const c = dcos(k * sector),
          sn = dsin(k * sector);
        stampRoad(ax + (bx - ax) * t + ox * c - oz * sn, az + (bz - az) * t + ox * sn + oz * c);
      }
    }
  }

  // ---------------------------------------------------------------- woods
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = at(x, z);
      if (ground[i] !== Ground.Grass) continue;
      const r = dhypot(x + 0.5 - C, z + 0.5 - C);
      let d = sym(nB, x, z, 0.055) * 0.6 + sym(nA, x, z, 0.17) * 0.3 - 0.05;
      // beyond the ring it's deep forest, by distance from the middle alone, so a hall facing an edge and one facing
      // a corner have the same woods at their backs (the whole border lies past it)
      d += clamp((r - 120) / 7, 0, 1) * 1.1;
      if (clearings.some((c) => dhypot(x + 0.5 - c.x, z + 0.5 - c.z) < c.r)) continue;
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
  place(polar(startR - L.gapR, a + sector * L.gapA), 3, map.villages); // toward the gap, short of the pass
  // a home village along the ring; at three sides a sector's share put it 60 tiles round, past a Company stake
  // chain's reach, so there it stays within 20 (more sides keep their old spot, and their replays)
  const homeA = sector * L.homeVillageA;
  place(polar(startR - L.homeVillageR, a + (n === 3 ? Math.max(homeA, -20 / (startR - L.homeVillageR)) : homeA)), 3, map.villages);
  place(polar(startR - 14, a + 0.22), 2, map.leys); // home ley stone: every layout
  place(polar(lakeR + L.leyR, a + sector * L.leyA), 2, map.leys); // contested, down by the shore
  place(polar(lakeR + L.lairR, a + sector * L.lairA), 3, map.lairs); // beside the rich vein
  // the Age of Mythology homage (docs/MAP-HOMAGES.md): a Relic Shrine by the shore in each sector, a quarter round
  // from its ley stone toward the neighbour on the left (src/core/Shrines.ts)
  place(polar(lakeR + 7, a - sector * 0.25), 2, map.shrines);
  // and a Wayside Altar between each pair of neighbours, on the line between their sectors short of the ridge's inner
  // end, the same walk from both (src/core/Altars.ts)
  place(polar(ridgeIn - 7, a + sector / 2), 2, map.altars);
  // Wellwright ruins: one of each kind per sector, clear of every other site
  for (let k = 0; k < 3; k++) {
    const want = polar(L.ruinR[k], a + sector * L.ruinA[k]);
    for (const w of copies(want))
      search: for (let r = 0; r < 14; r++)
        for (let dz = -r; dz <= r; dz++)
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
            const tx = Math.round(w[0] - 1) + dx,
              tz = Math.round(w[1] - 1) + dz;
            if (!okSite(tx, tz, 2)) continue;
            if ([...map.villages, ...map.leys, ...map.lairs, ...map.ruins].some((o) => Math.abs(o.tx - tx) < 9 && Math.abs(o.tz - tz) < 9)) continue;
            map.ruins.push({ tx, tz, kind: L.ruinKinds[k] });
            for (let z = tz - 3; z < tz + 5; z++) for (let x = tx - 3; x < tx + 5; x++) if (inB(x, z) && x > 0 && z > 0 && x < M && z < M) trees[at(x, z)] = 0;
            break search;
          }
  }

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
