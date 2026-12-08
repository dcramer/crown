/**
 * The Company's beasts (docs/factions/DISTINCTNESS.md, the outline pass): the Outriders' ponies, small, shaggy and
 * low, a step under the Empire's warhorse and never barded; and Captain Nell's mule, long ears up, a short deep body
 * and her fourteen shares in saddlebags bulging past both flanks. Drawn like mounts.ts's horse: on its 32-wide canvas
 * in three views, the legs plotted from a four-pose gait. Letters as mounts.ts's, and `u` the saddlebags.
 */
import { frontGait, frontLegs, legRows, onCanvas, type Gait } from './mounts';

const PONY_SIDE_BODY = [
  '......................c.c.......',
  '.....................mccc.......',
  '....................mmcccc......',
  '...................mmmckcccc....',
  '...................mmcccccccn...',
  '..........bbbbbb..mmmccc..cck...',
  '.......mcccttttttcmmccc.........',
  '......mmccctttttttcccc..........',
  '.....mm.cccttttttgcccc..........',
  '.....m..cttttttccccc............',
  '....m....m.m.m.m.m..............',
];
const PONY_FRONT_BODY = [
  '..........tttttttttttt..........',
  '.........mttccccccccttm.........',
  '........mmmttccccccttmm.........',
  '........m.mmccccccccmm.m........',
  '..........mccccccccccm..........',
  '..........m.m.m..m.m.m..........',
];
const PONY_HEAD = [
  '..........c..........c..........',
  '...........c........c...........',
  '...........cc......cc...........',
  '............ccmmmmcc............',
  '............cmmmmmmc............',
  '...........kccmmmmcck...........',
  '............cccnnccc............',
  '.............ccnncc.............',
  '.............cccccc.............',
  '.............cCCCCc.............',
  '.............ckCCkc.............',
];
const PONY_BACK_BODY = [
  '...........tttttttttt...........',
  '..........ttccccmmcctt..........',
  '..........mttccmmmcttm..........',
  '..........m.mccmmmcm.m..........',
  '............cccmmccc............',
  '............m.mmmm.m............',
];
const MULE_SIDE_BODY = [
  '......................c...c.....',
  '......................c...c.....',
  '......................c...c.....',
  '......................cc..c.....',
  '.......................c.cc.....',
  '.......................cccc.....',
  '......................mcccc.....',
  '......................mcckccc...',
  '.....................mmccccccc..',
  '.....................mccc..ccnn.',
  '..........bbbbbbbbb.mccc....nk..',
  '........mmmmttttttcccccc........',
  '.......mccuuuuttttcccccc........',
  '.......mcttttttttcccccc.........',
  '......mm.ttttttcccccccc.........',
  '......m..uuuuuucccccccc.........',
  '..........ttttcccccccc..........',
  '...........ccccccccc............',
];
const MULE_FRONT_BODY = [
  '..........uu.tttttt.uu..........',
  '.........uuuuccccccuuuu.........',
  '.........ttttcccccctttt.........',
  '.........uuuuccccccuuuu.........',
  '..........tt.cccccc.tt..........',
  '.............cccccc.............',
];
const MULE_HEAD = [
  '.......c................c.......',
  '.......cc..............cc.......',
  '........c..............c........',
  '........cc............cc........',
  '.........cc..........cc.........',
  '..........ccc......ccc..........',
  '............cccccccc............',
  '............kcccccck............',
  '.............ccnncc.............',
  '.............ccnncc.............',
  '.............ccnncc.............',
  '.............cccccc.............',
  '.............cCCCCc.............',
  '.............ckCCkc.............',
];
const MULE_BACK_BODY = [
  '..........uu.tttttt.uu..........',
  '.........uuuucccmmcuuuu.........',
  '.........ttttcccmmctttt.........',
  '.........uuuucccmmcuuuu.........',
  '..........tt.ccmmcc.tt..........',
  '.............ccmmcc.............',
];


const PONY_GAIT: Gait[] = [
  { hn: [8, 8, 8, 8, 8, 8], hf: [10, 10, 10, 10, 10, 10], fn: [19, 19, 19, 19, 19, 19], ff: [17, 17, 17, 17, 17, 17] },
  { hn: [8, 7, 6, 5, 4, 3], hf: [10, 11, 11, 12, 12, 13], fn: [19, 20, 21, 22, 23, 24], ff: [17, 16, 16, 15, 15, 14] },
  { hn: [8, 8, 8, 7, 6], hf: [10, 10, 10, 10, 10, 10], fn: [19, 19, 19, 19, 19, 19], ff: [17, 17, 18, 17, 16] },
  { hn: [8, 9, 9, 10, 10, 11], hf: [10, 9, 8, 7, 6, 5], fn: [19, 18, 18, 17, 17, 16], ff: [17, 18, 19, 20, 21, 22] },
];
const MULE_GAIT: Gait[] = [
  { hn: [9, 9, 9, 9, 9], hf: [11, 11, 11, 11, 11], fn: [20, 20, 20, 20, 20], ff: [18, 18, 18, 18, 18] },
  { hn: [9, 8, 6, 5, 4], hf: [11, 12, 13, 13, 14], fn: [20, 21, 22, 22, 23], ff: [18, 17, 16, 16, 15] },
  { hn: [9, 9, 9, 8], hf: [11, 11, 11, 11, 11], fn: [20, 20, 20, 20, 20], ff: [18, 18, 19, 18] },
  { hn: [9, 10, 11, 11, 12], hf: [11, 10, 8, 7, 6], fn: [20, 19, 18, 18, 17], ff: [18, 19, 20, 20, 21] },
];

/** The Outriders' pony: low and shaggy, its mane and a fringe of winter coat under its belly ragged in outline. */
export const PONY = {
  side: PONY_GAIT.map((g) => onCanvas(14, ...PONY_SIDE_BODY, ...legRows(6, g, 'c'))),
  down: frontGait(6, 12, 18).map((g) => onCanvas(19, ...PONY_FRONT_BODY, ...frontLegs(6, g, 'c'))),
  up: frontGait(6, 12, 18).map((g) => onCanvas(19, ...PONY_BACK_BODY, ...frontLegs(6, g, 'c'))),
  fore: { down: onCanvas(18, ...PONY_HEAD) },
  seat: 13,
  riderDx: -1,
};

/**
 * Captain Nell's mule: the ears are the shape, standing taller than its head, and the bags with a strip of the side's
 * cloth. Pale dun with a dark stripe down the back and a mealy muzzle, lighter than any boar (the Gnash's beasts are
 * dark, low and bristled: readers took a dark mule for one).
 */
export const MULE = {
  side: MULE_GAIT.map((g) => onCanvas(8, ...MULE_SIDE_BODY, ...legRows(5, g, 'c'))),
  down: frontGait(7, 13, 18).map((g) => onCanvas(18, ...MULE_FRONT_BODY, ...frontLegs(7, g, 'c'))),
  up: frontGait(7, 13, 18).map((g) => onCanvas(18, ...MULE_BACK_BODY, ...frontLegs(7, g, 'c'))),
  fore: { down: onCanvas(11, ...MULE_HEAD) },
  seat: 14,
  riderDx: -3,
};
