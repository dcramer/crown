/**
 * Ridden beasts for the paper-doll kit: the Crown's barded warhorse and the Horn's war-boar.
 * Each is drawn on a 32×32 canvas (rows written in canvas columns, x = 0..31) in three views with a
 * four-pose walk: stand, stride, passing (a hoof lifted), opposite stride. Bodies and heads are
 * hand-drawn; legs are plotted from per-row x positions so the gait stays consistent.
 * Letters: c/C coat (C = far side, forced dark), m mane and tail, f/F hooves (q on the boar, whose coat is f), h head armour,
 * k ink (eyes, nostrils), t team cloth, g gold trim, b saddle leather, n bone (tusks), p snout.
 */
import { part, type Part } from './doll';

/** Mounted units get a bigger cell so the beast (and the rider on it) stands half a head over infantry. */
export const MOUNT_CELL = 32;

/** Rows drawn in canvas columns; `top` = canvas row of the first string. */
export const onCanvas = (top: number, ...rows: string[]): Part => part(MOUNT_CELL / 2, MOUNT_CELL - 1 - top, ...rows);

/** A leg as the x of its left pixel on each row, from the body down to the hoof (fewer rows = lifted). */
export type Leg = number[];
export interface Gait {
  /** near hind, far hind, near fore, far fore */
  hn: Leg;
  hf: Leg;
  fn: Leg;
  ff: Leg;
}

/** Plot four legs into `n` blank rows: far legs first (forced dark), near legs over them. */
export function legRows(n: number, g: Gait, coat: string, hoof = 'f', thick = 2, flare = true): string[] {
  const grid = Array.from({ length: n }, () => Array(MOUNT_CELL).fill('.'));
  const draw = (xs: Leg, near: boolean) =>
    xs.forEach((x, j) => {
      const last = j === xs.length - 1;
      const ch = last ? (near ? hoof : hoof.toUpperCase()) : near ? coat : coat.toUpperCase();
      // thigh and forearm are a pixel thicker than the cannon
      const w = j === 0 && flare ? thick + 1 : thick;
      for (let i = 0; i < w; i++) if (x + i >= 0 && x + i < MOUNT_CELL) grid[j][x + i] = ch;
    });
  draw(g.hf, false);
  draw(g.ff, false);
  draw(g.hn, true);
  draw(g.fn, true);
  return grid.map((r) => r.join(''));
}

// ---------------------------------------------------------------------------
// Warhorse (Crown Knight): a bay destrier with a steel chanfron and a team saddle-cloth

/** Profile, facing right: arched neck, long head angled down, deep chest, tail off the rump. */
const HORSE_SIDE_BODY = [
  '........................c.c.....', // 9  ears
  '.......................mcccc....', // 10 poll
  '......................mmcchhh...', // 11 steel plate on the forehead
  '......................mcckchhh..', // 12 eye
  '.....................mmcccccchh.', // 13
  '.....................mcccc.ccccc', // 14 cheek, muzzle
  '....................mmccc....cck', // 15 nostril
  '....................mcccc.......', // 16 throat
  '...................mmcccc.......', // 17 neck
  '.......ccccbbbbbbbbccccc........', // 18 rump, saddle, withers
  '.....mccccctttttttttccccc.......', // 19 tail root, saddle-cloth
  '....mmccccctttttttttcccccc......', // 20 chest
  '....m.cccccgtgtgtgtgcccccc......', // 21 trim
  '....m.ccccccccccccccccccc.......', // 22 barrel
  '....m..ccccccccccccccccc........', // 23 belly
];
const HORSE_GAIT: Gait[] = [
  // stand
  { hn: [8, 8, 7, 7, 7, 7, 7], hf: [11, 11, 10, 10, 10, 10, 10], fn: [21, 21, 21, 21, 21, 21, 21], ff: [18, 18, 18, 18, 18, 18, 18] },
  // stride: near hind back, near fore reaching
  { hn: [8, 7, 6, 5, 5, 4, 4], hf: [11, 11, 11, 12, 12, 13, 13], fn: [21, 21, 22, 23, 23, 24, 24], ff: [18, 18, 17, 17, 16, 16, 15] },
  // passing: far hind and far fore lifted
  { hn: [8, 8, 7, 7, 7, 7, 7], hf: [11, 11, 11, 10, 9], fn: [21, 21, 21, 21, 21, 21, 21], ff: [18, 18, 19, 18, 17] },
  // opposite stride
  { hn: [8, 8, 9, 9, 10, 10, 11], hf: [11, 10, 9, 8, 8, 7, 7], fn: [21, 21, 20, 20, 19, 19, 18], ff: [18, 18, 19, 20, 20, 21, 21] },
];
const horseSide = HORSE_GAIT.map((g) => onCanvas(9, ...HORSE_SIDE_BODY, ...legRows(7, g, 'c')));

/** Head-on: the chest between the saddle-cloth's flaps, two straight forelegs (hind legs hidden behind). */
const HORSE_FRONT_BODY = [
  '..........tt........tt..........', // 18 cloth flaps either side
  '.........ttt........ttt.........', // 19
  '.........tgt.cccccc.tgt.........', // 20 chest
  '.........ttt.cccccc.ttt.........', // 21
  '.........ggg.cccccc.ggg.........', // 22 trim
  '.............cccccc.............', // 23
  '............cccccccc............', // 24 forearms
];
/** Head-on gaits: the two forelegs (near), hind legs drawn behind them; a lifted leg is shorter. */
export const frontGait = (n: number, l: number, r: number): Gait[] => {
  const leg = (x: number, lift: number) => Array(n - lift).fill(x);
  return [
    { fn: leg(l, 0), ff: leg(r, 0), hn: leg(l, 0), hf: leg(r, 0) },
    { fn: leg(l, 2), ff: leg(r, 0), hn: leg(l, 0), hf: leg(r, 0) },
    { fn: leg(l, 0), ff: leg(r, 0), hn: leg(l, 0), hf: leg(r, 0) },
    { fn: leg(l, 0), ff: leg(r, 2), hn: leg(l, 0), hf: leg(r, 0) },
  ];
};
/** Head-on legs: both forelegs are on the near side. */
export const frontLegs = (n: number, g: Gait, coat: string, hoof = 'f') =>
  legRows(n, { hn: g.fn, fn: g.ff, hf: g.hn, ff: g.hf }, coat, hoof, 2, false);
const horseFront = frontGait(6, 12, 18).map((g) => onCanvas(18, ...HORSE_FRONT_BODY, ...frontLegs(6, g, 'c')));
/** The head, drawn over the rider's lap: ears, forelock, a steel blaze down the face, dark muzzle. */
const horseHeadFront = onCanvas(
  17,
  '.............c....c.............', // 17 ears
  '.............cmmmmc.............', // 18 forelock
  '.............cchhcc.............', // 19 chanfron
  '............kcchhcck............', // 20 eyes
  '.............chhhhc.............', // 21
  '..............chhc..............', // 22
  '..............cccc..............', // 23
  '..............cccc..............', // 24
  '..............cCCc..............', // 25 muzzle
  '..............kCCk..............', // 26 nostrils
);

/** From behind: the round rump, the tail down the middle, hind legs. */
const HORSE_BACK_BODY = [
  '..........tt........tt..........', // 18
  '.........ttt.cccccc.ttt.........', // 19
  '.........tgtcccccccctgt.........', // 20
  '.........tttccmmmmccttt.........', // 21 tail root
  '.........gggcccmmcccggg.........', // 22
  '............cccmmccc............', // 23
  '............cccmmccc............', // 24
];
const horseBack = frontGait(6, 12, 18).map((g) => {
  const rows = frontLegs(6, g, 'c');
  // the tail hangs between the hind legs
  for (let j = 0; j < 3; j++) rows[j] = rows[j].slice(0, 15) + (j < 2 ? 'mm' : '.m') + rows[j].slice(17);
  return onCanvas(18, ...HORSE_BACK_BODY, ...rows);
});

export const HORSE = { down: horseFront, up: horseBack, side: horseSide, fore: { down: horseHeadFront }, seat: 14 };

// ---------------------------------------------------------------------------
// War-boar (Tusk Rider): a humped, bristling brute, head low, tusks up, short strong legs

const BOAR_SIDE_BODY = [
  '...................F.F.F........', // 14 bristles on the hump
  '.................FfFfFfF........', // 15
  '...............Ffffffffff.f.....', // 16 hump, ear
  '..........ffbbbbbffffffffffff...', // 17 saddle, brow
  '........fffftttttfffffffffffff..', // 18 cloth
  '.......ffffftttttfffffffffkffff.', // 19 eye
  '......fffffgtgtgtffffffffffffppp', // 20 snout
  '.....m.ffffffffffffffffffffffppk', // 21 nostril
  '.....m.fffffffffffffffffffffnfff', // 22 tusk
  '........ffffffffffffffffffnn.ff.', // 23 tusk, jaw
  '.........ffffffffffffffffff.....', // 24 belly
  '...........fffffffffffffff......', // 25
];
const BOAR_GAIT: Gait[] = [
  { hn: [10, 10, 10, 10, 10], hf: [13, 13, 13, 13, 13], fn: [22, 22, 22, 22, 22], ff: [19, 19, 19, 19, 19] },
  { hn: [10, 9, 8, 8, 7], hf: [13, 13, 14, 14, 15], fn: [22, 22, 23, 24, 24], ff: [19, 19, 18, 17, 17] },
  { hn: [10, 10, 10, 10, 10], hf: [13, 13, 13, 12], fn: [22, 22, 22, 22, 22], ff: [19, 19, 19, 18] },
  { hn: [10, 10, 11, 12, 12], hf: [13, 12, 11, 11, 10], fn: [22, 22, 21, 20, 20], ff: [19, 19, 20, 21, 21] },
];
const boarSide = BOAR_GAIT.map((g) => onCanvas(14, ...BOAR_SIDE_BODY, ...legRows(5, g, 'f', 'q')));

const BOAR_FRONT_BODY = [
  '...........F..FFFF..F...........', // 17 bristles
  '..........ffffffffffff..........', // 18
  '.........fttbbbbbbbbttf.........', // 19 saddle, cloth
  '.........fttffffffffttf.........', // 20
  '.........ftgffffffffgtf.........', // 21
  '.........ffffffffffffff.........', // 22
  '..........ffffffffffff..........', // 23
  '...........ffffffffff...........', // 24
  '............ffffffff............', // 25
];
const boarFront = frontGait(5, 11, 19).map((g) => onCanvas(17, ...BOAR_FRONT_BODY, ...frontLegs(5, g, 'f', 'q')));
/** The boar's head-on face over the rider's lap: ears, small eyes, a broad snout, tusks curling up. */
const boarHeadFront = onCanvas(
  17,
  '...........ff......ff...........', // 17 ears
  '...........ffffffffff...........', // 18
  '............fkffffkf............', // 19 eyes
  '...........nffffffffn...........', // 20 tusk tips
  '...........nfppppppfn...........', // 21 snout
  '............fpkppkpf............', // 22 nostrils
  '.............fppppf.............', // 23
  '..............ffff..............', // 24 chin
);
const BOAR_BACK_BODY = BOAR_FRONT_BODY.map((r, j) => (j === 6 || j === 7 ? r.slice(0, 15) + 'mm' + r.slice(17) : r));
const boarBack = frontGait(5, 11, 19).map((g) => onCanvas(17, ...BOAR_BACK_BODY, ...frontLegs(5, g, 'f', 'q')));

export const BOAR = { down: boarFront, up: boarBack, side: boarSide, fore: { down: boarHeadFront }, seat: 13 };

// ---------------------------------------------------------------------------
// Great hart (Thornwild Hart Rider): the horse's frame without its steel, a deer coat and a
// spread of antlers ('n') over the ears

const HART_ANTLERS = [
  '......................n...n.n...', // 6
  '.......................n.n.n....', // 7
  '........................nn.n....', // 8
];
const HART_SIDE_BODY = HORSE_SIDE_BODY.map((r) => r.replace(/h/g, 'c'));
const hartSide = HORSE_GAIT.map((g) => onCanvas(6, ...HART_ANTLERS, ...HART_SIDE_BODY, ...legRows(7, g, 'c')));
const hartHeadFront = onCanvas(
  14,
  '..........n..........n..........', // 14 antler tips
  '...........n.n....n.n...........', // 15
  '............nn....nn............', // 16
  '.............c....c.............', // 17 ears
  '.............cmmmmc.............', // 18 forelock
  '.............cccccc.............', // 19
  '............kcccccck............', // 20 eyes
  '.............cccccc.............', // 21
  '..............cccc..............', // 22
  '..............cccc..............', // 23
  '..............cCCc..............', // 24 muzzle
  '..............kCCk..............', // 25
);
export const HART = { down: horseFront, up: horseBack, side: hartSide, fore: { down: hartHeadFront }, seat: 14 };
