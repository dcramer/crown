/** Kingdom of Valmire: timber-and-plaster over stone, slate and shingle roofs, blue-and-gold banners. */
import type { BuildingKey } from '../../core/defs';
import type { BDef } from '../buildingArt';
import { M, banner, barrel, block, chimney, crate, crops, door, fence, gable, haystack, mat, timbering, window, woodpile } from '../kit';
import { P } from '../palette';

export const CROWN_BUILDINGS: Partial<Record<BuildingKey, BDef>> = {
  farm: {
    top: 6,
    emitters: [{ p: [6, 34, -12], kind: 'smoke' }],
    build: (s) => {
      // cottage
      block(s, [-8, -12], 17, 9, 13, M.plaster);
      timbering(s, -25, 9, -3, 0, 13, 4);
      door(s, -2, -3, 5, 9);
      window(s, -17, 7, -3, 3, 3, true);
      window(s, 5, 7, -3, 3, 3);
      gable(s, [-8, -12], 13, 19, 13, 9, M.thatch);
      chimney(s, 6, -14, 18, 9);
      // crops in a fenced field
      crops(s, -28, 6, 28, 28, 3);
      fence(s, [-29, 30], [29, 30]);
      fence(s, [29, 4], [29, 30]);
      haystack(s, 21, -16, 6);
      barrel(s, 14, -5, 2.4, 5);
    },
  },

  hall: {
    top: 26,
    emitters: [{ p: [24, 68, -20], kind: 'smoke' }],
    build: (s) => {
      // stone ground floor
      block(s, [-4, -10], 40, 22, 15, M.stone);
      // jettied plaster upper floor
      s.box([-4, 15 + 6, -9], [42, 6, 23], M.plaster);
      timbering(s, -46, 38, 14, 15, 27, 7);
      gable(s, [-4, -9], 27, 44, 26, 17, M.slate);
      // great door and windows
      door(s, -4, 12, 10, 13);
      for (const x of [-30, -18, 10, 22]) window(s, x, 8, 12, 3, 5, x === -18 || x === 22, M.stone);
      for (const x of [-34, -22, -10, 2, 14, 26]) window(s, x, 21, 14, 3, 4, false);
      // round tower on the east end
      s.cyl([44, 0, -6], [44, 46, -6], 11, M.stone);
      s.cyl([44, 46, -6], [44, 47.5, -6], 12.5, mat(P.stone, { bias: 1 }));
      s.cyl([44, 47.5, -6], [44, 66, -6], 12.5, M.slate, 0.3);
      window(s, 44, 32, 4.5, 3, 5, true, M.stone);
      window(s, 44, 16, 4.5, 3, 4, false, M.stone);
      banner(s, 44, -6, 66, 10, 6);
      chimney(s, 24, -20, 38, 12);
      // steps and yard clutter
      s.box([-4, 1, 16], [9, 1, 4], M.cobble);
      barrel(s, -40, 18);
      barrel(s, -34, 20, 2.2, 4.5);
      crate(s, 24, 20);
      crate(s, 30, 22, 2.2);
      woodpile(s, -54, 4, 3);
      banner(s, -22, 16, 0, 16, 6);
      banner(s, 14, 16, 0, 16, 6);
    },
  },
};
