/** Gold mines and oil seeps (neutral). */
import type { BuildingKey } from '../../core/defs';
import type { BDef } from '../buildingArt';
import { M, mat } from '../kit';
import { P } from '../palette';
import { hash2 } from '../Pix';
import { mul, rotX, rotY } from '../Raster';

export const NEUTRAL_BUILDINGS: Partial<Record<BuildingKey, BDef>> = {
  goldmine: {
    top: 10,
    noStages: true,
    build: (s) => {
      // craggy hill
      for (let i = 0; i < 14; i++) {
        const a = hash2(i, 1, 7) * Math.PI * 2,
          d = 10 + hash2(i, 2, 7) * 26;
        const x = Math.cos(a) * d,
          z = Math.sin(a) * d * 0.8 - 6;
        const r = 8 + hash2(i, 3, 7) * 7;
        // faceted crags rather than round boulders
        s.box([x, r * 0.5, z], [r, r * 0.8, r * 0.8], M.rock, mul(rotY(hash2(i, 4, 7) * 3), rotX(0.3 + hash2(i, 5, 7) * 0.5)), 1.5);
      }
      s.box([0, 14, -12], [22, 16, 18], M.rock, mul(rotY(0.5), rotX(0.35)), 3);
      s.box([-6, 26, -14], [12, 10, 10], M.rock, mul(rotY(-0.4), rotX(0.5)), 2);
      // timbered mouth on the south face
      s.box([0, 9, 14], [9, 9, 3], M.dark);
      s.box([-10, 10, 15], [1.5, 10, 1.5], M.logs);
      s.box([10, 10, 15], [1.5, 10, 1.5], M.logs);
      s.box([0, 20, 15], [12, 1.8, 2], M.logs);
      // gold veins & ore cart
      for (let i = 0; i < 16; i++) {
        const a = hash2(i, 5, 9) * Math.PI * 2;
        s.sphere([Math.cos(a) * (12 + i), 14 + hash2(i, 6, 9) * 16, -6 + Math.sin(a) * 10], 1.4, M.gold);
      }
      s.box([18, 4, 24], [6, 3, 4], M.planks);
      s.ell([18, 7.5, 24], [5, 2.4, 3.2], M.gold);
      for (const x of [13, 23]) s.cyl([x, 1.8, 20], [x, 1.8, 28], 1.8, M.iron);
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
