/**
 * Ridden beasts for the paper-doll kit: the Crown's barded warhorse and the Horn's war-boar.
 * Each is drawn on a 32×32 canvas (rows written in canvas columns, x = 0..31) in three views with a
 * four-pose walk: stand, stride, passing, opposite stride: a trot, the diagonal pairs together, so in passing the pair
 * the stride left behind (near hind, far fore) is the one lifted (it was both far legs, and the near hind slid forward
 * on the ground through the half of the cycle the far fore stepped). Bodies and heads are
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
export function legRows(n: number, g: Gait, coat: string, hoof = 'f', thick = 2, flare = true, width = MOUNT_CELL): string[] {
  const grid = Array.from({ length: n }, () => Array(width).fill('.'));
  const draw = (xs: Leg, near: boolean) =>
    xs.forEach((x, j) => {
      const last = j === xs.length - 1;
      const ch = last ? (near ? hoof : hoof.toUpperCase()) : near ? coat : coat.toUpperCase();
      // thigh and forearm are a pixel thicker than the cannon
      const w = j === 0 && flare ? thick + 1 : thick;
      for (let i = 0; i < w; i++) if (x + i >= 0 && x + i < width) grid[j][x + i] = ch;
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
  '.....................mcccc.cccnn', // 14 cheek, a pale muzzle (dark on dark, the head was a wedge)
  '....................mmccc....cnk', // 15 nostril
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
  // passing: near hind and far fore lifted, swinging through
  { hn: [8, 8, 8, 7, 6], hf: [11, 11, 10, 10, 10, 10, 10], fn: [21, 21, 21, 21, 21, 21, 21], ff: [18, 18, 19, 18, 17] },
  // opposite stride
  { hn: [8, 8, 9, 9, 10, 10, 11], hf: [11, 10, 9, 8, 8, 7, 7], fn: [21, 21, 20, 20, 19, 19, 18], ff: [18, 18, 19, 20, 20, 21, 21] },
];
const horseSide = HORSE_GAIT.map((g) => onCanvas(9, ...HORSE_SIDE_BODY, ...legRows(7, g, 'c')));

/** Head-on: the chest between the saddle-cloth's flaps, two straight forelegs (hind legs hidden behind). */
const HORSE_FRONT_BODY = [
  // the saddle-cloth: a narrow cloth over the withers flaring into a short fringed skirt (a band as wide
  // as the horse on two long panels read as the rider sat on a table)
  '.........tttttttttttttt.........',
  '........ttcccccccccccctt........',
  '.......tttccccccccccccttt.......',
  '.......g.gccccccccccccg.g.......',
  '............cccccccc............',
  '............cccccccc............',
  '.............cccccc.............',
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
const horseFront = frontGait(6, 10, 20).map((g) => onCanvas(18, ...HORSE_FRONT_BODY, ...frontLegs(6, g, 'c')));
/** The head, drawn below the rider's lap: ears, forelock, a narrow pale blaze down the face (steel melted
 * into the rider's armour; a wide blaze read as a seat), dark muzzle. */
const horseHeadFront = onCanvas(
  18,
  // (longer and a pixel wider each side, the muzzle low between the forelegs: the narrow head hid under
  // the rider's lap, and head-on he sat on a four-legged stool)
  '...........cc......cc...........',
  '...........ccmmmmmmcc...........',
  '...........cccmmmmccc...........',
  '..........kccccnncccck..........',
  '...........ccccnncccc...........',
  '............cccnnccc............',
  '............cccnnccc............',
  '............cccccccc............',
  '.............cccccc.............',
  '.............cccccc.............',
  '.............ccCCcc.............',
  '.............cCCCCc.............',
  '.............ckCCkc.............',
);

/** From behind: the round rump, the tail down the middle, hind legs. */
const HORSE_BACK_BODY = [
  // the cloth's skirt either side of the rump, the tail down the middle
  '.........tttttttttttttt.........',
  '........ttcccccccccccctt........',
  '.......tttcccccmmcccccttt.......',
  '.......g.gcccccmmcccccg.g.......',
  '............cccmmccc............',
  '............cccmmccc............',
  '............cccmmccc............',
];
const horseBack = frontGait(6, 10, 20).map((g) => {
  const rows = frontLegs(6, g, 'c');
  // the tail hangs between the hind legs
  for (let j = 0; j < 3; j++) rows[j] = rows[j].slice(0, 15) + (j < 2 ? 'mm' : '.m') + rows[j].slice(17);
  return onCanvas(18, ...HORSE_BACK_BODY, ...rows);
});

export const HORSE = { down: horseFront, up: horseBack, side: horseSide, fore: { down: horseHeadFront }, seat: 14 };

// ---------------------------------------------------------------------------
// Dame Isolde's charger: a breed of its own, not the warhorse grown (docs/factions/DISTINCTNESS.md). A dapple grey,
// 1.4 the warhorse's size on its own canvas, the neck arched and the head tucked, a long tail, feathered fetlocks, in a
// white housing with a gilt hem and a gilt lion on the flank; the team only in the band above the hem.
// Letters as the warhorse's, plus q/Q the housing and n the feathering.

/** The charger's canvas, 1.4 the warhorse's. */
export const CHARGER_CELL = 44;
const onBig = (top: number, ...rows: string[]): Part => part(CHARGER_CELL / 2, CHARGER_CELL - 1 - top, ...rows);

/** Profile, facing right. */
const CHARGER_SIDE_BODY = [
  '...............................c.c..........',
  '...............................mccc.........',
  '.............................mcchhhg........',
  '............................mmckhhhg........',
  '...........................mmccchhhhg.......',
  '..........................mmccccchhhh.......',
  '.........................mmcccc...cccc......',
  '........................mmccccc...ccccc.....',
  '........................mmccccc...cccCC.....',
  '.......................mmccccccc...cCCk.....',
  '.......................mmcccccccc...........',
  '..............bb.....bbmcccccccccc..........',
  '.......mmqqqqqbbbbbbbbbbqqqqqqqqccc.........',
  '.....m.qqqqqqqqqqqqqqqqqqqqqqqqqccc.........',
  '....m.qqqqqqqqqqqqqqqqqqqqqqqqqqccccc.......',
  '....m.qqqqqqqqqqqgqgqqqqqqqqqqqqccccc.......',
  '....m.qqqqqqqqqqgggqqqqqqqqqqqqqccccc.......',
  '....m.qqqqqqqqqqqgggqqqqqqqqqqqqccccc.......',
  '....m..qqqqqqqqqqgqgqqqqqqqqqqqqcccc........',
  '....m..tttttttttttttttttttttttttcccc........',
  '....m...ttttttttttttttttttttttttccc.........',
  '....m....tttttttttttttttttttttttc...........',
  '.....m...gQgQgQgQgQgQgQgQgQgQgQgc...........',
];
/** Legs plotted as the warhorse's, tapering: a broad thigh and forearm, a slim cannon, the fetlock feathered over the hoof. */
function chargerLegs(n: number, g: Gait): string[] {
  const grid = Array.from({ length: n }, () => Array<string>(CHARGER_CELL).fill('.'));
  const draw = (xs: Leg, near: boolean) =>
    xs.forEach((x, j) => {
      const left = xs.length - 1 - j;
      const [ch, x0, x1] = left === 0 ? ['f', x, x + 2] : left === 1 ? ['n', x - 1, x + 3] : j === 0 ? ['c', x - 1, x + 3] : j < 4 ? ['c', x, x + 2] : ['c', x + 1, x + 2];
      for (let i = x0; i <= x1; i++) if (i >= 0 && i < CHARGER_CELL) grid[j][i] = near ? ch : ch.toUpperCase();
    });
  draw(g.hf, false);
  draw(g.ff, false);
  draw(g.hn, true);
  draw(g.fn, true);
  return grid.map((r) => r.join(''));
}
const CHARGER_GAIT: Gait[] = [
  { hn: [10, 10, 10, 9, 9, 9, 9, 9, 9, 9], hf: [13, 13, 13, 12, 12, 12, 12, 12, 12, 12], fn: [30, 30, 30, 30, 30, 30, 30, 30, 30, 30], ff: [27, 27, 27, 27, 27, 27, 27, 27, 27, 27] },
  { hn: [10, 10, 9, 8, 8, 7, 7, 6, 6, 5], hf: [13, 13, 13, 14, 14, 15, 15, 16, 16, 17], fn: [30, 30, 31, 31, 32, 32, 33, 33, 34, 34], ff: [27, 27, 26, 26, 25, 25, 24, 24, 23, 23] },
  { hn: [10, 10, 10, 10, 9, 8, 8], hf: [13, 13, 13, 12, 12, 12, 12, 12, 12, 12], fn: [30, 30, 30, 30, 30, 30, 30, 30, 30, 30], ff: [27, 27, 28, 28, 27, 26, 26] },
  { hn: [10, 10, 11, 11, 12, 12, 13, 13, 14, 14], hf: [13, 12, 11, 10, 10, 9, 9, 8, 8, 7], fn: [30, 30, 29, 29, 28, 28, 27, 27, 26, 26], ff: [27, 27, 28, 28, 29, 29, 30, 30, 31, 31] },
];
const chargerSide = CHARGER_GAIT.map((g) => onBig(10, ...CHARGER_SIDE_BODY, ...chargerLegs(10, g)));

/** Rows drawn as their left half and mirrored: the charger head-on and from behind is symmetric. */
const mirror = (...halves: string[]) => halves.map((h) => h.padEnd(CHARGER_CELL / 2, '.') + [...h.padEnd(CHARGER_CELL / 2, '.')].reverse().join(''));
/** Head-on: the housing's flaps either side of the bare chest, the team band, the gilt fringe. */
const CHARGER_FRONT_BODY = mirror(
  '..............qqqqqqqq',
  '.............qqqcccccc',
  '............qqqqcccccc',
  '............qqqqcccccc',
  '...........tttttcccccc',
  '...........tttttcccccc',
  '...........tttttcccccc',
  '...........g.g.gcccccc',
  '................cccccc',
  '................cccccc',
  '.................ccccc',
);
const chargerFront = frontGait(10, 15, 26).map((g) => onBig(22, ...CHARGER_FRONT_BODY, ...frontFeathered(g)));
/** Head-on legs: both forelegs near, feathered. */
function frontFeathered(g: Gait): string[] {
  return chargerLegs(10, { hn: g.fn, fn: g.ff, hf: g.hn, ff: g.hf });
}
/** The head, over the rider's lap: ears, a silver forelock, the plate down the face with its gilt rib, a dark muzzle. */
const chargerHeadFront = onBig(
  22,
  ...mirror(
    '.................cc',
    '.................ccmm',
    '..................cmmm',
    '..................kchh',
    '...................chg',
    '...................chg',
    '...................chg',
    '...................chh',
    '...................ccc',
    '...................ccc',
    '...................cCC',
    '...................kCC',
  ),
);
/** From behind: the housing over the round rump, the tail down the middle. */
const CHARGER_BACK_BODY = mirror(
  '..............qqqqqqqq',
  '.............qqqqqqqqq',
  '............qqqqqqqqqm',
  '............qqqqqqqqqm',
  '...........ttttttttttm',
  '...........ttttttttttm',
  '...........ttttttttttm',
  '...........g.g.g.g.g.m',
  '................ccccm',
  '................ccccm',
  '.................cccm',
);
const chargerBack = frontGait(10, 15, 26).map((g) => {
  const rows = frontFeathered(g);
  for (let j = 0; j < 4; j++) rows[j] = rows[j].slice(0, 21) + 'mm' + rows[j].slice(23);
  return onBig(22, ...CHARGER_BACK_BODY, ...rows);
});

export const CHARGER = { down: chargerFront, up: chargerBack, side: chargerSide, fore: { down: chargerHeadFront }, seat: 22, riderDx: -3, cell: CHARGER_CELL, heel: 10 };

// ---------------------------------------------------------------------------
// War-boar (Tusk Rider): a humped, bristling brute, head low, tusks up, short strong legs; the ridge in
// grizzled bristle (m) and bone tusks curling up past a dark snout, or it read as a brown table
// (the tusk curls two rows higher, clear of the snout: tucked against it, a blind test saw a bear or a dog)

const BOAR_SIDE_BODY = [
  '.....................m.m.m......', // 14 grizzled bristles on the shoulder hump, ahead of the saddle
  '...................mmmmmmmm.....', // 15 the ridge
  '..............fffffffffffffff...', // 16 hump, ear
  '..........ffbbbbbffffffffff.....', // 17 saddle, brow
  '........fffftttttfffffffffff....', // 18 cloth
  '.......fffftttttttfffffffffkf.n.', // 19 eye; the team blanket hangs down the flank (a saddle strip alone left the boar no side in profile)
  '......ffffftttttttfffffffffffppn', // 20 a dark snout disc
  '.....q.ffffftgtgtffffffffffffpnk', // 21 nostril, tusk tip; the blanket's fringe; a dark tail tuft (in grizzle it read as a second tusk, and the boar faced both ways)
  '....qq.ffffffffffffffffffffffnp.', // 22 tusk
  '........fffffffffffffffffffnn...', // 23 tusk root at the jaw
  '.........fffffffffffffffff......', // 24 belly
  '...........fffffffffffff........', // 25
];
const BOAR_GAIT: Gait[] = [
  { hn: [10, 10, 10, 10, 10], hf: [13, 13, 13, 13, 13], fn: [22, 22, 22, 22, 22], ff: [19, 19, 19, 19, 19] },
  { hn: [10, 9, 8, 8, 7], hf: [13, 13, 14, 14, 15], fn: [22, 22, 23, 24, 24], ff: [19, 19, 18, 17, 17] },
  { hn: [10, 10, 10, 9], hf: [13, 13, 13, 13, 13], fn: [22, 22, 22, 22, 22], ff: [19, 19, 19, 18] },
  { hn: [10, 10, 11, 12, 12], hf: [13, 12, 11, 11, 10], fn: [22, 22, 21, 20, 20], ff: [19, 19, 20, 21, 21] },
];
// short, thick legs (four rows, three wide) and the body a row lower: on five-row posts the boar stood
// like a table under its rider
const short4 = (xs: Leg) => (xs.length > 4 ? [...xs.slice(0, 3), xs[xs.length - 1]] : xs.slice(0, 3));
const boarSide = BOAR_GAIT.map((g) =>
  onCanvas(15, ...BOAR_SIDE_BODY, ...legRows(4, { hn: short4(g.hn), hf: short4(g.hf), fn: short4(g.fn), ff: short4(g.ff) }, 'f', 'q', 3)),
);

const BOAR_FRONT_BODY = [
  '..........m..mmmmmm..m..........', // 17 grizzled bristles
  '........ffffffffffffffff........', // 18 a broad humped brute, wider than his rider
  '.......fttbbbbbbbbbbbbttf.......', // 19 saddle, cloth
  '.......fttffffffffffffttf.......', // 20
  '.......ftgffffffffffffgtf.......', // 21
  '.......ffffffffffffffffff.......', // 22
  '........ffffffffffffffff........', // 23
  '.........ffffffffffffff.........', // 24
  '..........ffffffffffff..........', // 25
];
const boarLegsFront = (g: Gait) => legRows(4, { hn: g.fn, fn: g.ff, hf: g.hn, ff: g.hf }, 'f', 'q', 3, false);
const boarFront = frontGait(4, 9, 20).map((g) => onCanvas(18, ...BOAR_FRONT_BODY, ...boarLegsFront(g)));
/** The boar's head-on face below the rider's lap (two rows lower than his lap hid it): ears, small eyes, a broad snout, tusks curling up. */
const boarHeadFront = onCanvas(
  20,
  '...........ff......ff...........', // 19 ears
  '........nn.ffffffffff.nn........', // 20 tusk tips, two pixels thick, curling up and out past the face
  '........nn.fkffffffkf.nn........', // 21 eyes
  '.........nnffffffffffnn.........', // 22
  '..........nfppppppppfn..........', // 23 a broad pale snout
  '...........fpkppppkpf...........', // 24 nostrils
  '............fppppppf............', // 25
  '.............ffffff.............', // 26 chin
);
// from behind: the rump and a dark tail tuft (in grizzle the tuft read as nothing)
const BOAR_BACK_BODY = BOAR_FRONT_BODY.map((r, j) => (j === 6 || j === 7 ? r.slice(0, 15) + 'qq' + r.slice(17) : j === 8 ? r.slice(0, 15) + 'q' + r.slice(16) : r));
const boarBack = frontGait(4, 9, 20).map((g) => onCanvas(18, ...BOAR_BACK_BODY, ...boarLegsFront(g)));

export const BOAR = { down: boarFront, up: boarBack, side: boarSide, fore: { down: boarHeadFront }, seat: 12, riderDx: -3 };

