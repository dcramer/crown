/** Grimhorn Warbands: hide tents, rough log palisades, bone and tusk trophies, red war paint. */
import type { BuildingKey } from '../../core/defs';
import type { BDef } from '../buildingArt';
import { M, TEAMM, barrel, fence, mat } from '../kit';
import { P } from '../palette';
import { rotY, rotZ } from '../Raster';

export const HORN_BUILDINGS: Partial<Record<BuildingKey, BDef>> = {
  farm: {
    top: 8,
    emitters: [{ p: [-10, 30, -12], kind: 'smoke' }],
    build: (s) => {
      // hide hut: a squat cone of stitched skins over poles
      s.cyl([-10, 0, -12], [-10, 24, -12], 15, M.hide, 2);
      s.cyl([-10, 22, -12], [-10, 30, -12], 2.2, mat(P.wood, { bias: 1 }), 0.8);
      for (const a of [0.6, 2.2, 3.7, 5.2]) s.cap([-10 + Math.cos(a) * 3, 24, -12 + Math.sin(a) * 3], [-10 + Math.cos(a) * 6, 33, -12 + Math.sin(a) * 6], 0.6, 0.4, M.bone);
      // stitched seams + painted team band
      s.torus([-10, 9, -12], 12.6, 0.7, TEAMM);
      s.box([-10, 6, 1.5], [3.5, 6, 1], M.dark);
      s.cap([-14, 13, 2], [-6, 13, 2], 0.9, 0.9, M.bone);
      // goat pen of rough stakes
      fence(s, [2, -4], [29, -4], M.logs);
      fence(s, [29, -4], [29, 28], M.logs);
      fence(s, [2, 28], [29, 28], M.logs);
      fence(s, [2, -4], [2, 10], M.logs);
      for (const [x, z, a] of [
        [12, 6, 0.4],
        [21, 16, -0.6],
        [11, 20, 2.6],
      ]) {
        s.ell([x, 4, z], [4, 2.6, 2.4], mat(P.furWhite, { bias: 0 }), rotY(a));
        s.sphere([x + Math.cos(a) * 4.5, 6, z - Math.sin(a) * 4.5], 1.8, mat(P.furWhite, { bias: 0 }));
        s.cap([x + Math.cos(a) * 4.5, 7.5, z - Math.sin(a) * 4.5], [x + Math.cos(a) * 3.5, 9.5, z - Math.sin(a) * 3.5], 0.6, 0.2, M.bone);
      }
      // drying rack with meat
      s.cyl([-26, 0, 12], [-26, 12, 12], 0.7, M.logs);
      s.cyl([-12, 0, 12], [-12, 12, 12], 0.7, M.logs);
      s.cap([-27, 11, 12], [-11, 11, 12], 0.6, 0.6, M.logs);
      for (const x of [-23, -19, -15]) s.ell([x, 8, 12], [1.4, 2.6, 1], mat(P.red, { bias: 1 }), rotZ(0.1));
      barrel(s, -26, 24, 2.4, 4.5);
    },
  },
};
