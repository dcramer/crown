/** Gold mines and oil seeps (neutral). */
import type { BuildingKey } from '../../core/defs';
import type { BDef } from '../buildingArt';
import { M, mat } from '../kit';
import { P } from '../palette';
import { hash2 } from '../Pix';
import { Solid, mul, rotX, rotY, type V3 } from '../Raster';

/** Cracked stone: voronoi slabs with dark fissures. */
const texCrag = (seed: number) => (_p: V3, n: V3, w: V3) => {
  const C = 7;
  const u = w[0] + n[0] * 3,
    v = w[1] - w[2];
  const cx = Math.floor(u / C),
    cy = Math.floor(v / C);
  let d1 = 1e9,
    d2 = 1e9,
    id = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const px = (cx + i + 0.2 + hash2(cx + i, cy + j, seed) * 0.6) * C,
        py = (cy + j + 0.2 + hash2(cx + i, cy + j, seed + 1) * 0.6) * C;
      const d = Math.hypot(u - px, v - py);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = (cx + i) * 31 + cy + j;
      } else if (d < d2) d2 = d;
    }
  if (d2 - d1 < 0.9) return -2;
  return hash2(id, 3, seed) < 0.3 ? -1 : hash2(id, 4, seed) > 0.8 ? 1 : 0;
};

/** A heap of gold nuggets rather than one smooth blob. */
function nuggets(s: Solid, x: number, y: number, z: number, r: number, seed: number) {
  for (let i = 0; i < 7; i++) {
    const a = hash2(i, seed, 1) * Math.PI * 2,
      d = hash2(i, seed, 2) * r * 0.8;
    s.sphere([x + Math.cos(a) * d, y + (r - d) * 0.5, z + Math.sin(a) * d * 0.7], 1.4 + hash2(i, seed, 3) * 1.2, M.gold);
  }
}

export const NEUTRAL_BUILDINGS: Partial<Record<BuildingKey, BDef>> = {
  goldmine: {
    top: 44,
    noStages: true,
    build: (s) => {
      // a craggy outcrop filling the footprint
      const crag = { ...M.rock, tex: texCrag(5) };
      // overlapping faceted peaks, tallest at the back
      s.hip([-2, 0, -14], 42, 30, 30, crag, rotY(0.12));
      s.hip([-24, 0, -4], 20, 18, 20, crag, rotY(0.7));
      s.hip([26, 0, -6], 20, 18, 24, crag, rotY(-0.5));
      s.hip([8, 6, -26], 18, 14, 34, crag, rotY(0.4));
      s.hip([-16, 4, -28], 14, 12, 26, crag, rotY(-0.3));
      // rounded boulders tumbling around the foot of the hill
      for (let i = 0; i < 12; i++) {
        const a = Math.PI * (0.05 + (i / 11) * 0.9),
          d = 34 + hash2(i, 2, 11) * 8;
        const x = Math.cos(a) * d * 1.15,
          z = -Math.sin(a) * d * 0.7 + 10;
        if (Math.abs(x) < 18 && z > 0) continue;
        const r = 4 + hash2(i, 3, 11) * 4;
        s.box([x, r * 0.6, z], [r, r * 0.75, r * 0.85], crag, mul(rotY(hash2(i, 4, 11) * 3), rotX(0.2 + hash2(i, 5, 11) * 0.4)), r * 0.45);
      }
      for (let i = 0; i < 10; i++) {
        const a = hash2(i, 1, 7) * Math.PI,
          d = 30 + hash2(i, 2, 7) * 12;
        const x = Math.cos(a) * d * (i % 2 ? 1 : -1),
          z = -Math.sin(a) * d * 0.6 + 6;
        const r = 5 + hash2(i, 3, 7) * 5;
        s.box([x, r * 0.55, z], [r, r * 0.7, r * 0.8], crag, mul(rotY(hash2(i, 4, 7) * 3), rotX(0.3 + hash2(i, 5, 7) * 0.4)), 1.2);
      }
      // the mine mouth: a black tunnel in a heavy timber portal
      s.box([0, 9, 14], [11, 10, 4], M.dark);
      for (const x of [-13, 13]) s.box([x, 11, 17], [2.2, 11, 2.2], M.logs);
      s.box([0, 23, 17.5], [16, 2.4, 2.6], M.logs);
      s.box([0, 26.5, 17], [10, 1.4, 1.6], mat(P.wood, { bias: 2 }));
      s.dot([-6, 25.8, 19], P.gold[6]);
      s.dot([6, 25.8, 19], P.gold[6]);
      // rails running out of the tunnel
      for (const x of [-4, 4]) s.box([x, 0.5, 30], [0.7, 0.5, 15], M.iron);
      for (let z = 18; z < 46; z += 5) s.box([0, 0.3, z], [6.5, 0.4, 1], M.planks);
      // ore cart heaped with gold, and a spilled pile
      s.box([0, 4.5, 36], [6, 3, 4.5], mat(P.wood, { bias: 1 }));
      nuggets(s, 0, 7, 36, 5, 3);
      for (const x of [-5, 5]) s.cyl([x, 1.8, 33], [x, 1.8, 39], 1.6, M.iron);
      nuggets(s, -24, 1, 30, 6, 1);
      nuggets(s, 25, 1, 27, 4, 2);
      // veins of ore in the rock face
      for (let i = 0; i < 9; i++) s.sphere([(hash2(i, 9, 3) - 0.5) * 64, 12 + hash2(i, 8, 3) * 20, 8 + hash2(i, 7, 3) * 4], 1.3, M.gold);
      // a lantern on a post
      s.cyl([18, 0, 20], [18, 16, 20], 0.8, M.logs);
      s.box([18, 15, 21.5], [1.6, 2, 1.2], mat(P.fire, { emit: 5, contour: false }));
    },
  },
  oilpatch: {
    top: 0,
    noStages: true,
    build: (s) => {
      for (let i = 0; i < 7; i++) {
        const a = hash2(i, 1, 3) * Math.PI * 2,
          d = hash2(i, 2, 3) * 18;
        s.ell([Math.cos(a) * d, 0.2, Math.sin(a) * d], [16 - d * 0.4, 0.4, 12 - d * 0.3], mat(P.oil, { gloss: 1.5, bias: 1, flat: 0.5 }));
      }
    },
  },
};
