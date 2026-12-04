/**
 * The Empire of Ages' units (docs/factions/ART-BIBLE.md §5): the paper-doll kit dressed per Age. The lines step
 * up in kit with each Age, visibly: the Militia's leather cap and club, the Man-at-Arms' kettle helm, mail and
 * sword, the Long Swordsman's great helm and surcoat, the Longer Swordsman's plate and absurdly long blade. On a man
 * the side's colour is trim in the dye's darker steps (`DYE`), about an eighth of him: a tabard strip down his
 * middle, a pale on his shield, a cap band or a hood, set against quilt, buff, mail, plate and linen lighter than it
 * (dyed from hood to hem, a packed army was one mass of its colour). Horses and the engine wear it broad:
 * caparisons, pennons and banners. Each role keeps its own outline: shields on the line,
 * bows clear of the body and a quiver at the hip (on the back it made archer and footman one humped shape), a
 * pavise on the Crossbowman's back.
 * The view picks a look from plain sim state (render/Looks.ts `unitLook`); the Trebuchet's are packed,
 * unpacking and unpacked.
 */
import type { UnitKey } from '../core/defs';
import { DYE, R, part, Doll, type Mats, type Part, type View } from './doll';
import { ASH, carry, figure, longbow, type FigureSpec } from './dollUnits';
import { HORSE } from './mounts';
import { Pix } from './Pix';
import { STRIKE, buckle, flipX, teamed, tint, topple } from './mw';
import type { FrameSet, MWFrames } from './mwUnits';

const P = part;

// ---------------------------------------------------------------------------
// Materials

/** Undyed brown wool: the Monk's habit (the bible's Habit ramp, its four lighter steps). */
const HABIT = [0x382618, 0x4e3622, 0x664830, 0x7e5c3e];
/** Padded linen: the Militia's gambeson, the archers' jacks. Never white. */
const QUILT = [0x4e483e, 0x6a6354, 0x878070, 0xa29a86];
const CAP = [0x3e2c20, 0x5a4230, 0x765a42, 0x907456];
const HAIR = [0x2a1e16, 0x3e2c1e, 0x584030, 0x6e5440];
/** Mail: ringed with forced-dark pixels in the parts, so it reads as mail, not cloth. */
const MAIL = [0x34363a, 0x50545a, 0x6e7278, 0x8e9296];
/** Plate, the Imperious Age's: brighter and cleaner than the line's steel. */
const PLATE = [0x4a4e54, 0x767c84, 0xa4aab0, 0xc8ccca];
/** The Militia's cudgel: pale knotted ash, so it shows against the gambeson. */
const CUDGEL = [0x6a5038, 0x8e7050, 0xae9068, 0xc8ae84];
const STRAW = [0x6e5e34, 0x8e7c48, 0xae9a5e, 0xc8b478];
/** (a step darker than straw: as pale as the hat, the basket on his back read as a club head or a sack) */
const WICKER = [0x3a2c1a, 0x56422a, 0x74603e, 0x907a52];
const ROPE = [0x5e5440, 0x7a6e54, 0x968a6c, 0xb0a484];
/** A relic's pale gold glow. */
const GLOW = [0xa08040, 0xc8a858, 0xe0c878, 0xf0e0a8];
const HOOD = [0x3a3226, 0x524636, 0x6c5c46, 0x857258];
/** Caparisons: dark dyed wool for the Cavalierish, pale linen for the Paladin and Dame Isolde. */
const WOOL = [0x2c2a2e, 0x403c40, 0x585256, 0x6e686a];
const LINEN = [0x6a6454, 0x8a8370, 0xa8a08a, 0xc0b8a0];
const BAY = [0x382a1e, 0x52402e, 0x6c5640, 0x86705a];
const GREY = [0x5a5854, 0x7a7872, 0x9a968e, 0xb4b0a6];
const WHITE = [0x8a887e, 0xaeaaa0, 0xcac6b8, 0xdedacc];
const FLAX = [0x7e7058, 0xa09070, 0xc0b088, 0xd4c8a0];
/**
 * The dye shaded a step lighter, for colour set on pale linen or worn low on dark hose: at night the dye's darkest
 * step sank into the cloth round it (the darker sides, teal and violet, lost to the body under the night grade).
 */
const DYE_SOFT = [R.team[0], R.team[1], R.team[1], R.team[2]];

// ---------------------------------------------------------------------------
// Weapons and tools, anchored at the grip: raised (idle/walk), mid-swing, struck

/**
 * A Villein's mattock carried over the shoulder: a tool, never a weapon. Head-on its haft crosses his chest to the
 * far shoulder; in profile it rides back over his shoulder, its head behind his hat. (Held up and out at his side,
 * from every side it was a soldier's blade at the guard, and walking away he was the Militia with his club.)
 */
const mattock: [Part, Part, Part] = [
  P(1, 12, '.......w....', '.......wwdww', '.........d.w', '........d...', '........d...', '.......d....', '......d.....', '.....d......', '....d.......', '...d........', '...d........', '..d.........', '.d..........', 'd...........'),
  P(1, 5, '..www', '..dww', '..d.w', '.d...', '.d...', 'd....'),
  P(0, 1, '........', 'ddddddww', '......ww', '.......w'),
];
/** The Militia's cudgel: a knotted club, iron-studded. */
// (its head as broad as his own: a knob a stick wide read as a bow stave at 1×)
const club: [Part, Part, Part] = [
  P(2, 11, '.ooo.', 'ooioo', 'ooooo', 'oiooo', 'ooooo', '.ooo.', '..d..', '..d..', '..d..', '..d..', '..d..', '..d..'),
  P(1, 5, '....ooo..', '...ooiooo', '...oooooo', '...ooooo.', '..d.ooo..', '.d.......', 'd........'),
  P(0, 2, '.....ooo..', '....oooooi', 'dddooooooo', '....ooiooo', '.....ooo..'),
];
/** The Man-at-Arms' arming sword, at the guard like the Long Swordsman's (upright, it was an Archer's bow stave). */
const sword: [Part, Part, Part] = [
  P(4, 8, 'w.....', 'w.....', '.w....', '.w....', '..w...', '..w...', '..ggg.', '...d..', '....d.', '....g.'),
  P(1, 5, '......w', '.....w.', '....w..', '.g.w...', '..g....', '.d.g...', 'g......'),
  P(0, 1, '.g......', 'dgwwwwww', '.g......'),
];
/**
 * The Long Swordsman's hand-and-a-half sword, held at the guard with its point slanting out past his shoulder (carried
 * upright it stood against his great helm, steel on steel, and from every side he was a box: an archer, a monk or a
 * crossbowman's board at 1×).
 */
const longsword: [Part, Part, Part] = [
  P(5, 10, 'w......', 'w......', '.w.....', '.w.....', '..w....', '..w....', '...w...', '...w...', '...ggg.', '....d..', '.....d.', '.....g.'),
  P(2, 7, '........w', '.......w.', '......w..', '.....w...', '....w....', '..gw.....', '.ggg.....', '.dg......', 'g........'),
  P(1, 1, '.g..........', 'dgwwwwwwwwww', '.g..........'),
];
/**
 * The Longer Swordsman's blade: a two-hander as tall as two men, parrying hooks and all (the joke in the art).
 * Carried on his shoulder as the landsknechts did, head-on it crosses his chest and runs out past the far shoulder; in
 * profile it slopes back over him. (Upright at his side it stood where an Archer's bow or a Monk's crook does.)
 */
const longerSword: [Part, Part, Part] = [
  P(1, 14, '..............w.', '.............ww.', '............www', '...........www.', '..........www..', '.........www...', '........www....', '.......www.....', '......www......', '.....www.......', '....w.w........', '..gww..........', '.ggg...........', '.dg............', 'd..............', 'g..............'),
  P(2, 10, '...........ww', '..........www', '.........www.', '........www..', '.......www...', '......www....', '.....www.....', '....www......', '..g.ww.......', '..ggw........', '.ggg.........', '.dg..........', 'g............'),
  P(1, 1, '.g..w..............', 'dgwwwwwwwwwwwwwwwwww', '.gwwwwwwwwwwwwwwwwww', '.g..w..............'),
];
/** The Knight's lance with a swallow-tailed team pennon below its head, flown out past his helm. */
const lance: [Part, Part, Part] = [
  P(4, 13, '.......w', '.......w', '...tttdt', '....ttdt', '.....td.', '......d.', '......d.', '......d.', '.....d..', '.....d..', '.....d..', '.....d..', '....d...', '....ad..', '....d...', '....d...', '...d....'),
  P(2, 5, '........w', '.......w.', '....ttd..', '...tttd..', '....ad...', '..aa.....', '.d.......', 'd........'),
  P(3, 1, '....a.......', 'ddddaaddddww', '....a.tttt..', '.......ttt..', '........t...'),
];
/** The Scout's light spear, a team pennon under the head: the Scout's flag where the Knight carries a shield. */
const lightSpear: [Part, Part, Part] = [
  P(1, 14, '.w...', 'www..', '.wtt.', '.dttt', '.dtt.', '.dt..', ...Array<string>(14).fill('.d...')),
  P(3, 5, '........w', '.......ww', '.....ttt.', '....ttd..', '....d....', '...d.....', '..d......', '.d.......', 'd........'),
  P(5, 1, '...........w.', 'dddddddddttww', '........ttt..', '.........t...'),
];
/** Dame Isolde's greatsword, swung wide. */
const greatsword: [Part, Part, Part] = [
  P(2, 14, '..w..', '.www.', '.www.', '.www.', '.www.', '.www.', '.www.', '.www.', '.www.', 'ggggg', '.gdg.', '..d..', '..d..', '..g..'),
  P(2, 7, '.......ww', '......www', '.....www.', '....www..', '...www...', '..gww....', '.ggg.....', 'd.g......'),
  P(1, 1, '.g..........', 'dgwwwwwwwwww', '.gwwwwwwwwww', '.g..........'),
];
/** A Monk's crook, a head taller than he is: carried, lifted for the Hymn, planted. */
// (the hook curled out, away from him, and as wide as his head: curled in over his own head it was a stick)
const CROOK = ['.ddd.', 'd...d', 'd...d', '.d..d', '....d', ...Array<string>(15).fill('....d')];
// (lifted and held out, then planted: lifted straight up, the hook ran off the top of his cell and never moved)
const crook: [Part, Part, Part] = [P(4, 15, ...CROOK), P(7, 16, ...CROOK), P(4, 11, ...CROOK)];
/** The Crossbowman's crossbow: carried butt-down, levelled, loosed (the prod flattened). */
const crossbow: [Part, Part, Part] = [
  P(2, 8, 'wwwww', '..d..', '..d..', '..d..', '..d..', '..i..', '..d..', '..d..', '..d..'),
  P(0, 2, '.......w', '.......w', 'dddddiwd', '.......w', '.......w'),
  P(0, 2, '........', '......w.', 'dddddiwd', '......w.', '........'),
];
/** Archers' bows: the Archer's at his own height, the Longbowman's two rows past both ends of it. */
const archerBow: [Part, Part, Part] = [longbow(false, false, true, 13), longbow(true, true, false, 13), longbow(false, false, false, 13)];
/** (the yew as tall as the cell, its lower nock at his feet: a bow a head taller than the Archer's read as the same bow) */
const yew = (p: Part): Part => ({ ...p, ay: 12 });
const yewBow: [Part, Part, Part] = [yew(longbow(false, false, true, 23)), yew(longbow(true, true, false, 23)), yew(longbow(false, false, false, 23))];

/**
 * Quivers at the hip, fletching up and back (slung on the back, the fletching and quiver top stood beside the head
 * and every archer wore the footman's hump).
 */
const QUIVER: Record<View, Part> = {
  down: P(-4, -2, 'y.', 'yd', 'bb', 'bb', '.b'),
  side: P(6, -1, 'y...', '.yd.', '..bb', '..bb', '...b'),
  up: P(4, -2, '.y', 'dy', 'bb', 'bb', 'b.'),
};
/**
 * The Crossbowman's pavise, slung on his back: a board taller than he is, painted in the team round a gilt pale. From
 * the front it stands round his hat and past both shoulders; from behind it hides the whole man, a walking wall.
 * (Shoulder-high, from behind it was the Long Swordsman's box with a hat on it.)
 */
// (bare boards with the side's pale down the middle, round a gilt cross: painted edge to edge, from behind a file of
// crossbowmen was a wall of the side's colour)
const PAVISE: Record<View, Part> = {
  down: P(7, 8, '.dddddddddddd.', 'ddddtttgtttddd', 'dDddtttgtttdDd', 'ddddtttgtttddd', 'ddddtttgtttddd', 'dDddtttgtttdDd', 'ddddtttgtttddd', 'ddddtttgtttddd', 'dDddtttgtttdDd', 'ddddtttgtttddd', 'ddddtttgtttddd', 'dDddtttgtttdDd', 'dddddddddddddd'),
  // (in profile and on the diagonals its face half turned to us, standing well over his head: edge-on, a strip
  // behind his back, it was any man's basket, cloak or sword on the shoulder)
  side: P(8, 11, '.dddd.', ...Array<string>(15).fill('dttgdd'), 'ddddd.'),
  up: P(7, 9, '.dddddddddddd.', 'ddddtttgtttddd', 'dDddtttgtttdDd', 'ddddtttgtttddd', 'dddgggggggggdd', 'ddddtttgtttddd', 'dDddtttgtttdDd', 'ddddtttgtttddd', 'ddddtttgtttddd', 'dDddtttgtttdDd', 'ddddtttgtttddd', 'ddddtttgtttddd', 'dDddtttgtttdDd', 'dddddddddddddd'),
};
/**
 * The Villein's wicker back-basket, on his back from the shoulders to the waist, a dyed cloth tied over the load (stood
 * up beside his head it was a pale round blob there, and walking away he was the Militia with his club; bare wicker
 * over his back, the team was a tenth of him).
 */
const BASKET: Record<View, Part> = {
  // (head-on it's behind him: peeking over his shoulder it sat where the Sapper's keg does)
  down: P(0, 0, '.'),
  // (the cloth hangs three rows over the load's top: at two it was a strip, and the hand carried no side from behind)
  side: P(9, 1, '.tttt.', 'tttttt', 'tTtttt', 'tQqQqq', 'qqqqqq', 'qQqQqq', '.qqqq.'),
  up: P(2, 2, '.ttt.', 'ttttt', 'tTttt', 'qQqQq', 'qqqqq', '.qqq.'),
};
/** A relic carried home: a small gabled casket of gold, glowing pale through its grille. */
const RELIC: Record<View, Part> = {
  down: P(-2, 4, '..g..', '.ggg.', 'gyyyg', 'gygyg', 'ggggg'),
  side: P(8, 4, '..g..', '.ggg.', 'gyyyg', 'gygyg', 'ggggg'),
  up: P(2, 3, '..g..', '.ggg.', 'gyyyg', 'gygyg', 'ggggg'),
};
/** Dame Isolde's Breaching Charge behind the saddle, its ribbon tied in a bow (docs/PARODY.md). */
const RIBBON_KEG: Record<View, Part> = {
  down: P(-3, -2, '.t.t', '..t.', 'vvvv', 'uvvu', 'vvvv'),
  side: P(8, -2, '.t.t..', '..t...', 'vvvv..', 'uvvu..', 'vvvv..'),
  up: P(1, -2, '.t.t', '..t.', 'vvvv', 'uvvu', 'vvvv'),
};

// ---------------------------------------------------------------------------
// The Villein

const VILLEIN: FigureSpec = {
  squat: true,
  // a broad straw hat with a dyed crown, a pale linen smock under a dyed apron, a wicker basket with a dyed cloth
  // tied over the load: the field hand, pale from hat to hem, his side in the hat, the apron and the cloth (in a
  // dyed smock under a hat he was the Militia at 1×; dyed across the shoulders, a crowd of hands was one red mass)
  overhead: true,
  mats: { y: STRAW, t: DYE_SOFT, c: LINEN, b: R.leather, l: LINEN, s: R.skin, f: HAIR, w: R.steel, d: R.wood, g: R.gold, q: WICKER },
  head: {
    // (the brim wider than his shoulders: the widest thing about him, a pale bar over a short man)
    down: P(6, 5, '...tttttt...', 'yyyyyyyyyyyy', '...ffffff...', '...skssks...', '...ssssss...', '....ssss....'),
    up: P(6, 5, '...tttttt...', 'yyyyyyyyyyyy', '...ffffff...', '...ffffff...', '...ffffff...', '....ssss....'),
    side: P(6, 5, '...ttttt....', 'yyyyyyyyyyyy', '....ffsss...', '....fssks...', '....fssss...', '.....sss....'),
  },
  // (a short body, a row under the line's: the hand stands a head under the soldiers he feeds)
  torso: {
    down: P(5, 0, '.cccccccc.', 'ccttttttcc', 'ccttttttcc', 'ccttttttcc', '.cttttttc.'),
    up: P(5, 0, '.cccccccc.', 'cccccccccc', 'cCccccccCc', 'ccctttTccc', '.cccccccc.'),
    side: P(3, 0, '.cccc..', 'ccccctt', 'cCccctt', '.ccctt.', '.cccct.'),
  },
  arm: P(1, 4, 'cc', 'cc', 'cc', 'cC', 'ss'),
  weapon: mattock,
  carry,
  pack: BASKET,
  // the rigs' blow (mw.ts STRIKE): the mattock held up, held, brought down as the blow lands, swung back up (as
  // [0, 1, 2, 1], the mid-swing showed again after the blow, a second blow to the eye)
  strike: (view, i, turn) => figure(VILLEIN, view, 'attack', [0, 2, 1][STRIKE[i]], undefined, { turn }),
};

// ---------------------------------------------------------------------------
// The Militia line: one man re-equipped every Age

const LINE_MATS: Mats = { a: R.leather, s: R.skin, f: HAIR, c: QUILT, t: DYE, b: R.leather, l: R.cloth, h: R.steel, m: MAIL, w: R.steel, d: R.wood, o: CUDGEL, g: R.gold, i: R.iron, p: PLATE };

const MILITIA: FigureSpec = {
  overhead: true,
  mats: LINE_MATS,
  // a leather cap over a padded coif, close round the face (bare, the face was half the man; in a hood of the side's
  // dye, a packed line was a row of red heads)
  head: {
    down: P(3, 5, '.aaaa.', 'aaaaaa', 'cssssc', 'cksskc', 'cssssc', '.cccc.'),
    up: P(3, 5, '.aaaa.', 'aaaaaa', 'aaaaaa', 'aAaaAa', 'cCccCc', '.cccc.'),
    side: P(3, 5, '..aaa..', '.aaaaa.', 'aaaaaaa', 'ccsssks', 'cccssss', '.ccccc.'),
  },
  // an undyed quilted gambeson (its stitching in the dark step) with a tabard strip of the side's dye down its
  // middle, front and back, a leather belt (quilted in the dye from hood to hem, a packed line was one mass)
  torso: {
    down: P(5, 0, '.ccttttcc.', 'cCcttttcCc', 'cCcttttcCc', 'cCcttttcCc', '.bbttttbb.', '.cttttttc.'),
    up: P(5, 0, '.ccttttcc.', 'cCcttttcCc', 'cCcttttcCc', 'cCcttttcCc', '.bbttttbb.', '.cttttttc.'),
    side: P(3, 0, '..cct..', '.tccctt', 'tcCcctt', '.tcCctt', '.bbbbb.', '.tcctt.'),
  },
  // (a band of the dye round each sleeve, as a levy wore his lord's colour)
  arm: P(1, 4, 'ccc', 'ttt', '.cc', '.cc', '.ss'),
  weapon: club,
  // a round board shield, bare wood painted with a pale of the side's dye through its iron boss: the line's mark
  // (archers carry none), and with the tabard strip all the colour he wears
  shield: {
    // (as broad as his chest: at five pixels it hid inside his outline and he passed for an archer)
    front: P(3, 0, '..DDD..', '.DtttD.', 'DdtttdD', 'DdtitdD', 'DdtttdD', '.DtttD.', '..DDD..'),
    side: P(0, 1, '.DDDD.', 'DdttdD', 'DtttdD', 'DttidD', 'DtttdD', 'DtttdD', 'DdttdD', '.DDDD.'),
  },
  // (side-on it's held before him: slung on his back it sat where the Villein's basket does, and the two were one man)
  shieldFore: true,
};

const MAN_AT_ARMS: FigureSpec = {
  overhead: true,
  mats: { ...LINE_MATS, l: MAIL },
  // a broad-brimmed kettle helm over the line's dyed hood (the Militia's, kept under the steel)
  head: {
    down: P(4, 5, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.tksskt.', '.tsssst.', '..tttt..'),
    up: P(4, 5, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.tttttt.', '.tTttTt.', '..tttt..'),
    side: P(3, 5, '..hhh...', '.hhhhh..', 'hhhhhhhh', '.tttsks.', '.tttsss.', '..tttt..'),
  },
  // a mail hauberk, a tabard strip over it front and back, mail sleeves and skirt (a broad tabard with wide sleeves
  // and a dyed shield: a packed line was one mass of its colour)
  torso: {
    down: P(5, 0, '.mmttttmm.', 'mmmttttmmm', 'mMmttttmMm', 'mmmttttmmm', '.bbttttbb.', '.MmttttmM.'),
    up: P(5, 0, '.mmttttmm.', 'mmmttttmmm', 'mMmttttmMm', 'mmmttttmmm', '.bbttttbb.', '.MmttttmM.'),
    side: P(3, 0, '..mmt..', '.tmmmtt', 'tMmmmTt', '.tmMmtt', '.bbbbb.', '.Mmmtt.'),
  },
  arm: P(1, 4, 'mmm', 'mMm', '.mm', '.mm', '.ss'),
  weapon: sword,
  // a heater shield, iron-rimmed, a pale of the side's dye on a steel field under a gilt chief: wider than his body,
  // so the line reads; in profile it's carried before him, the sword over its rim (hung behind, it was a Villein's
  // basket or an Archer's quiver, and the man in front of it anyone with a stick)
  shield: {
    front: P(2, 0, 'iiiiiii', 'igggggi', 'iwtttwi', 'iwtttwi', 'iwtttwi', 'iwtttwi', '.iwtwi.', '..iii..'),
    side: P(1, 0, 'iiiii', 'iggti', 'iwtti', 'iwtti', 'iwtti', '.iwti', '..ii.'),
  },
  shieldFore: true,
};

const LONG_SWORDSMAN: FigureSpec = {
  // (mail chausses under the surcoat's hem: with its skirts dyed to his shins as well, the line was a dyed mass)
  overhead: true,
  mats: { ...LINE_MATS, l: MAIL },
  // a flat-topped great helm, its eye slit dark and a gilt cross below it
  head: {
    down: P(3, 6, 'hhhhhh', 'hhhhhh', 'hkkkkh', 'hhgghh', 'hhgghh', 'hhhhhh', '.mmmm.'),
    up: P(3, 6, 'hhhhhh', 'hhhhhh', 'hhhhhh', 'hhhhhh', 'hhhhhh', 'hhhhhh', '.mmmm.'),
    side: P(3, 6, '.hhhhh.', 'hhhhhhh', 'hhhhkkk', 'hhhhhgh', 'hhhhhgh', 'hhhhhhh', '.mmmmm.'),
  },
  // a long team surcoat over mail, a gold charge on the breast, team ailettes on the shoulders, mail chausses below
  torso: {
    down: P(5, 0, '.tttttttt.', 'mttttttttm', 'mtttggtttm', 'mtTttttTtm', '.bbbbbbbb.', '.tTttttTt.'),
    up: P(5, 0, '.tttttttt.', 'mttttttttm', 'mttttttttm', 'mtTttttTtm', '.bbbbbbbb.', '.tTttttTt.'),
    side: P(3, 0, '..ttt..', '.mttttt', 'mMtttgt', '.mttttt', '.bbbbb.', '.tTttt.'),
  },
  arm: P(1, 4, 'ttt', 'mMm', '.mm', '.mm', '.ii'),
  weapon: longsword,
};

const LONGER_SWORDSMAN: FigureSpec = {
  overhead: true,
  mats: { ...LINE_MATS, l: PLATE, b: R.iron, h: PLATE, q: WOOL },
  // a visored armet under a team plume, a gilt gorget
  head: {
    down: P(3, 7, '...tt.', '..tt..', '.pppp.', 'pppppp', 'pkkkkp', 'pppppp', 'pppppp', '.pggp.'),
    up: P(3, 7, '...tt.', '..tt..', '.pppp.', 'pppppp', 'pppppp', 'pppppp', 'pppppp', '.pppp.'),
    side: P(3, 7, '..tt...', '.tt....', '.ppppp.', 'ppppppp', 'pppppkk', 'ppppppp', 'ppppppp', '.ppgp..'),
  },
  // full plate, broad pauldrons, a team tabard, and a dark wool cloak down his back under them, a pale of the dye
  // down its middle (a team cloak to his calves made the man from behind a sheet of his colour)
  torso: {
    down: P(6, 0, 'pppppppppppp', 'qppttttttppq', 'q.pttggttp.q', '..pttttttp..', '..iiiiiiii..', '..pTttttTp..'),
    up: P(6, 0, 'pppppppppppp', '.qqqqttqqqq.', '..qQqttqQq..', '..qqqttqqq..', '..qqqttqqq..', '..qQqttqQq..'),
    side: P(4, 0, '..ppppp.', 'qpptttp.', 'qpptttgp', 'qqptttt.', '.qiiiii.', '.qpttt..'),
  },
  arm: P(1, 4, 'ppp', 'ppp', '.pp', '.pp', '.ii'),
  weapon: longerSword,
  // the Imperious Age's cloak to his calves: either side of his legs head-on, a long fall behind in profile
  pack: {
    // (head-on, its dyed lining either side of his legs; in profile the lining shows inside the fall)
    down: P(6, -1, '.tttttttttt.', 'tttttttttttt', 'tttttttttttt', 'tttttttttttt', 'tttttttttttt', 'tttttttttttt', 'tTttttttttTt', 'tTttttttttTt', '.T........T.'),
    side: P(6, -1, '.qt', 'qtt', 'qtt', 'qtt', 'qtt', 'Qtt', 'Qtt', 'Qt.', 'Q..'),
    up: P(4, -1, '.qqttqq.', 'qqqttqqq', 'qQqttqQq', 'qQqttqQq', 'qQqttqQq', 'qQqttqQq', '.QqttqQ.'),
  },
};

// ---------------------------------------------------------------------------
// The archers

const ARCHER_MATS: Mats = { a: CAP, h: R.iron, s: R.skin, f: HAIR, c: QUILT, t: DYE, b: R.leather, l: R.cloth, m: MAIL, w: R.steel, d: R.wood, v: ASH, y: R.bone, n: R.bone, g: R.gold, i: R.iron, o: HOOD };

/**
 * The Archer of the Dim and Feudal Ages: a peaked felt cap with a dyed band and a feather swept back, a buff jack to
 * mid-thigh with a dyed strip, dyed hose, a bow at his own height held clear of him.
 */
const ARCHER: FigureSpec = {
  build: 'lean',
  overhead: true,
  handX: -5,
  // (hose in the side's dye: his colour low on him, under the cap's band and the jack's strip)
  mats: { ...ARCHER_MATS, l: DYE_SOFT },
  head: {
    // (the feather stands a head's height over the cap: the archer's mark at range, as the shield is the line's)
    // (a felt cap with a dyed band: dyed whole, a packed company was a field of red caps)
    down: P(3, 7, '.....n', '....n.', '...an.', '..aaaa', 'tttttt', 'skssks', 'ssssss', '.ssss.'),
    up: P(3, 7, 'n.....', '.n....', '.na...', '.aaa..', 'tttttt', 'ffffff', 'ffffff', '.ssss.'),
    side: P(3, 8, 'n......', '.n.....', '..naa..', '.aaaaaa', 'tttttt.', 'ffsssks', 'ffsssss', '.fssss.'),
  },
  // a buff felt jack with a dyed strip down its middle, front and back (a team jack from cap to hem made a
  // packed company one mass of its colour)
  torso: {
    down: P(5, 0, '.aaattaaa.', 'aaattttaaa', 'aAattttaAa', 'aaattttaaa', 'ssbbbbbbss', '.aAaaaaAa.'),
    up: P(5, 0, '.aaattaaa.', 'aaattttaaa', 'aAattttaAa', 'aaattttaaa', 'ssbbbbbbss', '.aAaaaaAa.'),
    side: P(3, 0, '.aaaa..', 'taaatt.', 'taAatt.', '.aaatt.', '.bbbbb.', '.aAaa..'),
  },
  arm: P(0, 4, 'aa', 'aa', 'aa', 'cc', 'ss'),
  weapon: archerBow,
  bowlike: true,
  pack: QUIVER,
};

/** The Castle Age's: an iron skullcap over a padded team coif, a brigandine faced in team velvet. */
const ARCHER_CASTLE: FigureSpec = {
  ...ARCHER,
  // (his hose undyed: the velvet and the coif carry his side)
  mats: ARCHER_MATS,
  head: {
    down: P(3, 5, '..hh..', '.hhhh.', 'hhhhhh', 'tksskt', 'tsssst', '.tttt.'),
    up: P(3, 5, '..hh..', '.hhhh.', 'hhhhhh', 'tttttt', 'tTttTt', '.tttt.'),
    side: P(3, 5, '.hh....', 'hhhhh..', 'hhhhhh.', 'tttssks', 'tttssss', '.tttss.'),
  },
  // a buff brigandine, its rivets gilt, faced down the middle in the side's dyed velvet
  torso: {
    down: P(5, 0, '.aattttaa.', 'agattttaga', 'aAattttaAa', 'aaattttaaa', 'ssiiiiiiss', '.mmmmmmmm.'),
    up: P(5, 0, '.aattttaa.', 'agattttaga', 'aAattttaAa', 'aaattttaaa', 'ssiiiiiiss', '.mmmmmmmm.'),
    side: P(3, 0, '.aaaa..', 'tagatt.', 'taAatt.', '.aaatt.', '.iiiii.', '.mmmm..'),
  },
  arm: P(0, 4, 'aa', 'aa', 'bb', 'bb', 'ss'),
};

/** The Imperious Age's: a brimmed sallet over a dyed coif, a mail shirt under a long team surcoat. */
const ARCHER_IMPERIOUS: FigureSpec = {
  ...ARCHER,
  mats: { ...ARCHER_MATS, l: MAIL, h: R.steel },
  head: {
    down: P(4, 7, '....tt..', '...tt...', '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.tksskt.', '.tsssst.', '..tttt..'),
    up: P(4, 7, '....tt..', '...tt...', '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.hhhhhh.', '.tttttt.', '..tttt..'),
    side: P(3, 7, '.tt.....', 'tt.t....', '.hhhh...', 'hhhhhh..', 'hhhhhhhh', '.tttsks.', '.tttsss.', '..tttt..'),
  },
  // (the surcoat a panel down his middle, the mail shirt either side of it: to his sides, a packed company was a
  // sheet of the side's colour)
  torso: {
    down: P(5, 0, '.mmmmmmmm.', 'mmttttttmm', 'mmtwwtttmm', 'mmwwwwttmm', 'mMtwwttTMm', 'ssgggggggs', 'mmttttttmm'),
    up: P(5, 0, '.mmmmmmmm.', 'mmttttttmm', 'mmttttttmm', 'mmttttttmm', 'mMtTttTtMm', 'ssgggggggs', 'mmttttttmm'),
    side: P(3, 0, '.mmmm..', 'mmttttt', 'mmwwttt', 'mwwwwtt', 'mMwwttt', '.ggggg.', 'mmttt..'),
  },
  arm: P(0, 4, 'mm', 'mm', 'mm', 'mm', 'ss'),
};

/** The Crossbowman: a kettle hat, a padded jack under a tabard strip, a crossbow carried butt-down, a pavise on his back. */
const CROSSBOWMAN: FigureSpec = {
  // (no heave from behind: a crossbow is levelled and loosed, never swung)
  mats: { ...ARCHER_MATS, h: R.steel },
  head: {
    down: P(4, 5, '...hh...', '..hhhh..', 'hhhhhhhh', '.skssks.', '.ssssss.', '..ssss..'),
    up: P(4, 5, '...hh...', '..hhhh..', 'hhhhhhhh', '.ffffff.', '.ffffff.', '..ssss..'),
    side: P(3, 5, '...hh...', '..hhhh..', 'hhhhhhhh', '.ffsssks', '.ffssss.', '..ssss..'),
  },
  torso: {
    down: P(5, 0, '.ccttttcc.', 'cccttttccc', 'cCcttttcCc', 'cccttttccc', 'ssbbbbbbss', '.cctttTcc.'),
    up: P(5, 0, '.ccttttcc.', 'cccttttccc', 'cCcttttcCc', 'cccttttccc', 'ssbbbbbbss', '.ccttttcc.'),
    side: P(3, 0, '.cccc..', 'ccccttt', 'cCcctt.', '.ccctt.', '.bbbbb.', '.cccct.'),
  },
  arm: P(1, 4, 'ccc', 'cCc', '.cc', '.cc', '.ss'),
  weapon: crossbow,
  pack: PAVISE,
  strike: (view, i, turn) => pavisier(view, [0, 1, 2, 1][i], turn),
};

/**
 * The Crossbowman shoots from behind his pavise, planted before him: head-on and in profile it stands to his waist and
 * the crossbow rests on its top; walking away, it stands ahead of him and his back shows, his elbows out and the prod
 * across his shoulders. (Slung, from behind the board hid the whole shot, and he loosed without moving.)
 */
// (the infantry cell's centre column and torso top, as figure() lays this build out)
const CX = 12,
  TORSO = 12;
const PLANTED: Record<'down' | 'up', Part> = {
  down: P(7, 0, '.dddddddddddd.', 'ddddtttgtttddd', 'dDddtttgtttdDd', 'dddgggggggggdd', 'ddddtttgtttddd', 'dDddtttgtttdDd', 'dddddddddddddd'),
  // its back, bare boards and battens: the painted face is toward the enemy
  up: P(7, 9, '.dddddddddddd.', 'dddddddddddddd', 'dDDDDDDDDDDDDd', 'dddddddddddddd', 'dddddddddddddd', 'dddddddddddddd', 'dddddddddddddd', 'dDDDDDDDDDDDDd', 'dddddddddddddd', 'dddddddddddddd', '.dddddddddddd.'),
};
/** Seen from behind at the aim and the loose: the elbows out at his shoulders, the prod across them. */
const PROD: Part[] = [
  P(8, 2, '....wwwwwwwww...', 'tt..y.......y.tt', '.tt..........tt.'),
  P(8, 3, '...w.........w..', '....wwwwwwwww...', 'tt............tt', '.tt..........tt.'),
];
/** Head-on, levelled at the viewer over the board: the prod across his chest, then snapped forward on the loose. */
const XBOW_AT_US: [Part, Part, Part] = [crossbow[0], P(0, 5, 'wwwwwwwww', 'y...d...y', '....i....'), P(0, 4, 'w.......w', '.wwwdwww.', '....i....')];
const CROSSBOW_BARE: FigureSpec = { ...CROSSBOWMAN, pack: undefined, strike: undefined };
function pavisier(view: View, pose: number, turn?: 'down' | 'up'): Pix {
  // (in profile and on the diagonals the board stays slung: there the shot shows past it)
  if (view === 'side') return figure(CROSSBOWMAN, view, 'attack', pose, undefined, { turn });
  const away = view === 'up';
  const spec: FigureSpec = away ? (pose > 0 ? { ...CROSSBOW_BARE, pack: { down: PROD[0], side: PROD[0], up: PROD[pose - 1] } } : CROSSBOW_BARE) : { ...CROSSBOW_BARE, weapon: XBOW_AT_US };
  const man = figure(spec, view, 'attack', pose);
  const d = new Doll(24, 24);
  // ahead of him when he faces away, its top over his head; before him, to his hips
  if (away) d.put(PLANTED.up, CX, TORSO + 1, CROSSBOWMAN.mats, 0);
  else d.put(PLANTED.down, CX, TORSO + 6, CROSSBOWMAN.mats, 0);
  const board = d.render({ volume: true });
  // behind him the board fills only where he isn't; before him, it covers him
  for (let j = 0; j < man.px.length; j++) if (away ? !man.px[j] && board.px[j] : board.px[j]) man.px[j] = board.px[j];
  return man;
}

/** The Longbowman: a hood and liripipe over a quilted jack, a yew bow past both his ends. */
/** Parts laid one over another at their anchors (later ones on top), as one part. */
function merged(...ps: Part[]): Part {
  const x0 = Math.min(...ps.map((p) => -p.ax)),
    y0 = Math.min(...ps.map((p) => -p.ay)),
    x1 = Math.max(...ps.map((p) => Math.max(...p.rows.map((r) => r.length)) - p.ax)),
    y1 = Math.max(...ps.map((p) => p.rows.length - p.ay));
  const g = Array.from({ length: y1 - y0 }, () => Array<string>(x1 - x0).fill('.'));
  for (const p of ps) p.rows.forEach((r, j) => [...r].forEach((c, i) => c !== '.' && (g[j - p.ay - y0][i - p.ax - x0] = c)));
  return part(-x0, -y0, ...g.map((r) => r.join('')));
}
/** A stake two pixels thick from one point to another (relative to the anchor), sharpened pale at both ends. */
function stake(xa: number, ya: number, xb: number, yb: number): Part {
  const n = Math.max(Math.abs(xb - xa), Math.abs(yb - ya));
  const pts: [number, number, string][] = [];
  for (let i = 0; i <= n; i++) {
    const x = Math.round(xa + ((xb - xa) * i) / n),
      y = Math.round(ya + ((yb - ya) * i) / n);
    const end = i === 0 || i === n;
    pts.push([x, y, end ? 'n' : 'd']);
    if (!end) pts.push([x + 1, y, 'd']);
  }
  const x0 = Math.min(...pts.map((p) => p[0])),
    y0 = Math.min(...pts.map((p) => p[1]));
  const w = Math.max(...pts.map((p) => p[0])) - x0 + 1,
    h = Math.max(...pts.map((p) => p[1])) - y0 + 1;
  const g = Array.from({ length: h }, () => Array<string>(w).fill('.'));
  for (const [x, y, c] of pts) g[y - y0][x - x0] = c;
  return part(-x0, -y0, ...g.map((r) => r.join('')));
}
/**
 * The Longbowman's pack: his quiver, and the sharpened stake every bowman carried to plant before the line, slung
 * across his back (two bowmen were one outline at 1×; the stake's slant is his alone).
 */
const STAKED: Record<View, Part> = {
  down: merged(stake(7, -8, -7, 9), QUIVER.down),
  side: merged(stake(3, -10, -9, 10), QUIVER.side),
  up: merged(stake(-7, -8, 7, 9), QUIVER.up),
};

const LONGBOWMAN: FigureSpec = {
  build: 'lean',
  // (the coat's skirts to the knee: the legs' cloth rows)
  overhead: true,
  // the hood and its cape dyed, the coat undyed quilt to the knee: the Archer wears his colour in his cap and a strip
  // down his buff jack, so the two bowmen part by where the colour sits (both in team coats, they were one blue
  // figure with a bow); and the yew in his left hand as a bowman holds it, on the other side from the Archer's
  offHand: true,
  mats: { ...ARCHER_MATS, l: QUILT, o: DYE, t: QUILT },
  head: {
    down: P(3, 5, '..oo..', '.oooo.', 'oossoo', 'okssko', 'osssso', '.oooo.'),
    up: P(3, 5, '..oo..', '.oooo.', 'oooooo', 'oooooo', 'oooooo', '.oooo.'),
    // the liripipe trailing down his back
    side: P(4, 5, '..oo....', '.ooooo..', 'oooooo..', 'oooossss', 'o.oossks', 'o..oss..'),
  },
  // the hood's cape over his shoulders, a long quilted coat to the knee below it
  torso: {
    down: P(5, 0, '.oooooooo.', 'tttttttttt', 'tTttttttTt', 'tttttttttt', 'ssbbbbbbss', '.tttTTttt.'),
    up: P(5, 0, '.oooooooo.', 'oooooooooo', 'tTttttttTt', 'tttttttttt', 'ssbbbbbbss', '.tttTTttt.'),
    side: P(3, 0, 'ooooo..', 'otttto.', 'tTtttt.', '.ttttt.', '.bbbbb.', '.ttTt..'),
  },
  arm: P(0, 4, 'oo', 'tt', 'tt', 'cc', 'ss'),
  weapon: yewBow,
  bowlike: true,
  pack: STAKED,
};

// ---------------------------------------------------------------------------
// The Monk

const MONK: FigureSpec = {
  // the hood fallen back on his shoulders, the tonsure bare, a ring of hair; brown habit, rope girdle, team stole
  overhead: true,
  mats: { o: HABIT, s: R.skin, f: HAIR, t: DYE, r: ROPE, d: R.wood, g: R.gold, y: GLOW, l: HABIT, b: R.leather },
  head: {
    down: P(3, 5, '.ssss.', 'fssssf', 'fksskf', 'ssssss', '.ssss.', '..ss..'),
    up: P(3, 5, '.ssss.', 'fssssf', 'ffffff', 'ffffff', '.ffff.', '..ss..'),
    side: P(3, 5, '.ssss..', 'fssssss', 'ffsssks', 'fffssss', '.fssss.', '..ss...'),
  },
  // a broad team scapular over the habit, front and back, to the hem (a stole two pixels wide vanished at range)
  torso: {
    down: P(5, 0, 'oottttttoo', 'oottttttoo', 'ootTttTtoo', 'oottttttoo', 'rrttttttrr', 'oottttttoo'),
    up: P(5, 0, 'oottttttoo', 'oottttttoo', 'ootTttTtoo', 'oottttttoo', 'rrrrrrrrrr', 'oottttttoo'),
    side: P(3, 0, 'toottt.', 'toottto', 'toottto', '.oottto', '.rrrrr.', 'toottto'),
  },
  // the habit falls in a bell to a broad hem (straight, it stood the Monk on legs like any soldier's)
  // (to a hem broader than any soldier's stance: at a stance's width, a Monk was a swordsman in a long coat at 1×)
  robe: P(7, 4, '...oottttoo...', '..ooottttoO...', '.oooottTtooooo', 'ooooootttToooo', 'oooooooooooooo'),
  arm: P(1, 4, 'ooo', 'ooo', 'ooo', '.oo', '.ss'),
  weapon: crook,
};
const MONK_RELIC: FigureSpec = { ...MONK, pack: RELIC };
/** Singing the Hymn of Turning: the crook lifted and held out, a ring of light over the bare tonsure. */
const MONK_HYMN: FigureSpec = { ...MONK, weapon: [crook[1], crook[1], crook[1]], halo: [0xb89a50, 0xe8d088, 0xfff0c0] };
const MONK_HYMN_RELIC: FigureSpec = { ...MONK_HYMN, pack: RELIC };

// ---------------------------------------------------------------------------
// Horsemen

/**
 * A horse's part redrawn: `coat` rows recoloured as a caparison down to the knees, with a gilt hem. `cloth` picks
 * the dye by column and by rows below the body's top (the caparison's 'q', or the team's 't').
 */
type Cloth = (x: number, depth: number) => string;
function caparison(p: Part, body: [number, number], skirt: number, x0: number, x1: number, cloth: Cloth = () => 'q'): Part {
  const rows = p.rows.map((r, j) => {
    const a = [...r];
    if (j >= body[0] && j <= body[1]) for (let x = x0; x <= x1; x++) if (a[x] === 'c' || a[x] === 'C') a[x] = cloth(x, j - body[0]);
    if (j > body[1] && j <= body[1] + skirt) for (let x = x0; x <= x1; x++) a[x] = j === body[1] + skirt ? (x % 3 === 0 ? 'g' : 'Q') : cloth(x, j - body[0]);
    return a.join('');
  });
  return part(p.ax, p.ay, ...rows);
}
type Mount = NonNullable<FigureSpec['mount']>;
const barded = (cloth?: Cloth): Mount => ({
  ...HORSE,
  side: HORSE.side.map((p) => caparison(p, [9, 14], 2, 5, 25, cloth)),
  down: HORSE.down.map((p) => caparison(p, [1, 6], 2, 8, 23, cloth)),
  up: HORSE.up.map((p) => caparison(p, [1, 6], 2, 8, 23, cloth)),
});
/** The Cavalierish's: the team over the body, dark wool skirts below (team to the hem, it was a red barrel). */
const BARDED = barded((_, d) => (d < 6 ? 't' : 'q'));
/** The Paladin's: pale linen paled in the team, two columns each (upright strips, the Empire's grammar). */
const PALED = barded((x) => ((x >> 1) % 2 ? 't' : 'q'));
/** Dame Isolde's: the team all over, to the hem. */
const TRAPPED = barded(() => 't');
/**
 * The Knight's bay under a team housing from withers to croup, no skirt: the step between the Scout's bare horse
 * and the Castle Age's caparison.
 */
const HOUSED: Mount = {
  ...HORSE,
  side: HORSE.side.map((p) => caparison(p, [9, 12], 0, 7, 21, () => 't')),
  down: HORSE.down.map((p) => caparison(p, [1, 3], 0, 9, 22, () => 't')),
  up: HORSE.up.map((p) => caparison(p, [1, 4], 0, 9, 22, () => 't')),
};

const RIDER_MATS: Mats = { a: R.steel, m: MAIL, s: R.skin, f: HAIR, t: DYE, b: R.leather, w: R.steel, d: R.wood, g: R.gold, i: R.iron, p: PLATE, c: BAY, h: R.steel, n: R.bone, q: WOOL, l: R.leather };

/** Scout Cavalry: a mail coif and an open nasal helm, a team jack, a pennoned light spear; a bare horse. */
const SCOUT: FigureSpec = {
  // (the chanfron's letter on the bay coat: no head armour)
  overhead: true,
  mats: { ...RIDER_MATS, h: BAY, m: R.dark, f: R.dark, l: R.steel },
  head: {
    down: P(3, 6, '..aa..', '.aaaa.', 'aaaaaa', 'mkaakm', 'mssssm', 'mmssmm', '.mmmm.'),
    up: P(3, 6, '..aa..', '.aaaa.', 'aaaaaa', 'mmmmmm', 'mmmmmm', 'mmmmmm', '.mmmm.'),
    side: P(3, 6, '.aa....', 'aaaaa..', 'aaaaaa.', 'mmmmsks', 'mmmssss', 'mmmmss.', '.mmmm..'),
  },
  torso: {
    down: P(5, 0, '.tttttttt.', 'tttttttttt', '.ttTttTtt.', '.tttttttt.', '.bbbbbbbb.', '.stttttts.'),
    up: P(5, 0, '.tttttttt.', 'tttttttttt', '.ttTttTtt.', '.tttttttt.', '.bbbbbbbb.', '.stttttts.'),
    side: P(3, 0, '..ttt..', '.tttttt', 'ttTtttt', '.tttttt', '.bbbbb.', '.ttttt.'),
  },
  // a padded jack dyed in the team, leather bracers
  arm: P(1, 4, 'ttt', 'ttt', '.tt', '.bb', '.ss'),
  weapon: lightSpear,
  mount: HORSE,
};

/** The Knight: a great helm crested in the team, a long surcoat over mail, lance and heater shield. */
const KNIGHT: FigureSpec = {
  overhead: true,
  mats: { ...RIDER_MATS, m: R.dark, f: R.dark },
  head: {
    down: P(3, 6, '..tt..', '.tttt.', 'aaaaaa', 'aaaaaa', 'akkkka', 'aaggaa', '.aaaa.'),
    up: P(3, 6, '..tt..', '.tttt.', 'aaaaaa', 'aaaaaa', 'aaaaaa', 'aaaaaa', '.aaaa.'),
    side: P(3, 6, '.tt....', 'tttt...', '.aaaaa.', 'aaaaaaa', 'aaaakkk', 'aaaaaga', '.aaaaa.'),
  },
  torso: {
    down: P(5, 0, '.mmttttmm.', 'mmttttttmm', '.mttggttm.', '.mttttttm.', '.mttttttm.', '.stttttts.'),
    up: P(5, 0, '.mmttttmm.', 'mmttttttmm', '.mttttttm.', '.mttttttm.', '.mttttttm.', '.stttttts.'),
    side: P(3, 0, '..mmm..', '.mtttt.', 'mmttttt', '.ttttt.', '.btttb.', '.ttttt.'),
  },
  arm: P(1, 4, 'ttt', 'mmm', '.mm', '.mm', '.ii'),
  weapon: lance,
  shield: {
    front: P(2, 0, 'aaaaaa', 'atttta', 'atggta', 'atttta', 'atttta', '.atta.', '..aa..'),
    side: P(2, 0, 'aa.', 'tta', 'tga', 'tta', '.ta', '..a'),
  },
  mount: HOUSED,
};

/** The Cavalierish: plate under a team plume, the horse in a team caparison with dark wool skirts and a gilt hem. */
const CAVALIERISH: FigureSpec = {
  ...KNIGHT,
  mats: { ...RIDER_MATS, a: PLATE, m: R.dark, f: R.dark, h: PLATE },
  head: {
    down: P(3, 7, '...tt.', '..tt..', '.aaaa.', 'aaaaaa', 'akkkka', 'aaaaaa', 'aaaaaa', '.agga.'),
    up: P(3, 7, '...tt.', '..tt..', '.aaaa.', 'aaaaaa', 'aaaaaa', 'aaaaaa', 'aaaaaa', '.aaaa.'),
    side: P(3, 7, '..tt...', '.tt....', '.aaaaa.', 'aaaaaaa', 'aaaaakk', 'aaaaaaa', 'aaaaaaa', '.aaga..'),
  },
  torso: {
    down: P(5, 0, 'aaaaaaaaaa', 'aattttttaa', '.attggtta.', '.atttttta.', '.iiiiiiii.', '.sattttas.'),
    up: P(5, 0, 'aaaaaaaaaa', 'aattttttaa', '.atttttta.', '.atttttta.', '.iiiiiiii.', '.saaaaaas.'),
    side: P(3, 0, '.aaaa..', 'aatttaa', 'aatttta', '.atttt.', '.iiiii.', '.attt..'),
  },
  arm: P(1, 4, 'aaa', 'aaa', '.aa', '.aa', '.ii'),
  mount: BARDED,
};

/** The Paladin: gilt-crested plate on a grey horse in pale linen paled with the team. */
const PALADIN: FigureSpec = {
  ...CAVALIERISH,
  mats: { ...RIDER_MATS, a: PLATE, m: R.dark, f: R.dark, h: PLATE, c: GREY, q: LINEN },
  mount: PALED,
  head: {
    down: P(3, 7, '..tt..', '.gttg.', '.aaaa.', 'aaaaaa', 'akkkka', 'aaggaa', 'aaaaaa', '.agga.'),
    up: P(3, 7, '..tt..', '.gttg.', '.aaaa.', 'aaaaaa', 'aaaaaa', 'aaaaaa', 'aaaaaa', '.aaaa.'),
    side: P(3, 7, '.tt....', 'gttg...', '.aaaaa.', 'aaaaaaa', 'aaaaakk', 'aaaaaga', 'aaaaaaa', '.aaga..'),
  },
};

/** Dame Isolde, the Maid of Wendmere: a young knight bare-faced under a tall plume, on a white horse in linen and gold, her ribboned keg behind the saddle. */
const ISOLDE: FigureSpec = {
  ...CAVALIERISH,
  mats: { ...RIDER_MATS, a: PLATE, m: FLAX, f: R.dark, h: PLATE, c: WHITE, q: LINEN, v: ASH, u: R.steel, y: FLAX },
  mount: TRAPPED,
  head: {
    down: P(3, 7, '..tt..', '..tt..', '.aaaa.', 'aaaaaa', 'assssa', 'askska', 'yssssy', '.yssy.'),
    up: P(3, 7, '..tt..', '..tt..', '.aaaa.', 'aaaaaa', 'aaaaaa', 'yaaaay', 'yyyyyy', '.yyyy.'),
    side: P(3, 7, '.tt....', '.tt....', '.aaaaa.', 'aaaaaaa', 'yaassss', 'yyassks', 'yyysss.', '.yyss..'),
  },
  torso: {
    down: P(5, 0, 'aaaaaaaaaa', 'aaattttaaa', '.aattttaa.', '.aattttaa.', '.gggggggg.', '.sattttas.'),
    up: P(5, 0, 'aaaaaaaaaa', 'aaattttaaa', '.aattttaa.', '.aattttaa.', '.gggggggg.', '.sattttas.'),
    side: P(3, 0, '.aaaa..', 'aatttaa', 'aatttta', '.atttt.', '.ggggg.', '.attt..'),
  },
  weapon: greatsword,
  shield: undefined,
  pack: RIBBON_KEG,
};

/**
 * The lance strikes at the gallop: the horse plunges through its stride as the lance comes down, and head-on or from
 * behind the rider closes up, shield drawn in across him and lance arm in (on a horse standing square, head-on the
 * couched lance was a few pixels of a big sprite, and the charge never moved).
 */
const GALLOP = [1, 2, 3, 2];
for (const s of [KNIGHT, CAVALIERISH, PALADIN]) {
  const m = s.mount!;
  const stride = (view: View, i: number): FigureSpec => ({ ...s, handX: i && view !== 'side' ? -2 : s.handX, mount: { ...m, [view]: [m[view][GALLOP[i] % m[view].length]] } });
  s.strike = (view, i, turn) => figure(stride(view, i), view, 'attack', [0, 1, 2, 1][i], undefined, { turn });
}

// ---------------------------------------------------------------------------

/** Each unit's looks, by the number the view hands its model (render/Looks.ts `unitLook`). */
export const EMPIRE_LOOKS: Partial<Record<UnitKey, { look: number; name: string }[]>> = {
  worker: [{ look: 0, name: 'Villein' }],
  melee: [
    { look: 0, name: 'Militia' },
    { look: 1, name: 'Man-at-Arms' },
    { look: 2, name: 'Long Swordsman' },
    { look: 3, name: 'Longer Swordsman' },
  ],
  ranged: [
    { look: 1, name: 'Archer' },
    { look: 2, name: 'Archer (Castle)' },
    { look: 3, name: 'Archer (Imperious)' },
    { look: 4, name: 'Crossbowman' },
  ],
  longbow: [{ look: 0, name: 'Longbowman' }],
  caster: [
    { look: 0, name: 'Monk' },
    { look: 1, name: 'Monk with a relic' },
    { look: 2, name: 'Monk singing the Hymn' },
    { look: 3, name: 'Monk singing, with a relic' },
  ],
  cavalry: [
    { look: 1, name: 'Scout Cavalry' },
    { look: 2, name: 'Knight' },
    { look: 3, name: 'Cavalierish' },
    { look: 4, name: 'Paladin' },
  ],
  lionknight: [{ look: 0, name: 'Dame Isolde' }],
  siege: [
    { look: 0, name: 'Trebuchet (packed)' },
    { look: 1, name: 'Trebuchet (unpacking)' },
    { look: 2, name: 'Trebuchet (unpacked)' },
  ],
};

export function empireDoll(k: UnitKey, look: number): FigureSpec | null {
  switch (k) {
    case 'worker':
      return VILLEIN;
    case 'melee':
      return [MILITIA, MAN_AT_ARMS, LONG_SWORDSMAN, LONGER_SWORDSMAN][Math.min(3, look)];
    case 'ranged':
      return look >= 4 ? CROSSBOWMAN : look === 3 ? ARCHER_IMPERIOUS : look === 2 ? ARCHER_CASTLE : ARCHER;
    case 'longbow':
      return LONGBOWMAN;
    case 'caster':
      // (look bit 1: a relic on his back; bit 2: singing)
      return [MONK, MONK_RELIC, MONK_HYMN, MONK_HYMN_RELIC][look & 3];
    case 'cavalry':
      return [SCOUT, SCOUT, KNIGHT, CAVALIERISH, PALADIN][Math.min(4, look)];
    case 'lionknight':
      return ISOLDE;
  }
  return null;
}

// ---------------------------------------------------------------------------
// The Trebuchet: a long cart with its arm laid down, then the frame raised and the counterweight hung

const T = 40;
/** A 40×40 char grid drawn in canvas coordinates, turned into a kit part. */
class Grid {
  g: string[][] = Array.from({ length: T }, () => Array<string>(T).fill('.'));
  dot(x: number, y: number, ch: string) {
    if (x >= 0 && y >= 0 && x < T && y < T) this.g[y][x] = ch;
    return this;
  }
  fill(x: number, y: number, w: number, h: number, ch: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, ch);
    return this;
  }
  stamp(x: number, y: number, rows: string[]) {
    rows.forEach((r, j) => {
      for (let i = 0; i < r.length; i++) if (r[i] !== '.') this.dot(x + i, y + j, r[i]);
    });
    return this;
  }
  /** A line `thick` pixels wide (doubled below when shallow, to the right when steep). */
  line(x0: number, y0: number, x1: number, y1: number, ch: string, thick = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    const steep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n),
        y = Math.round(y0 + ((y1 - y0) * i) / n);
      this.dot(x, y, ch);
      if (thick > 1) this.dot(steep ? x + 1 : x, steep ? y : y + 1, ch);
    }
    return this;
  }
  part(): Part {
    return part(0, 0, ...this.g.map((r) => r.join('')));
  }
}
const ENGINE: Mats = {
  d: [0x4e3e2c, 0x6e5a42, 0x8e7858, 0xa8926e],
  e: [0x3e3022, 0x56442f, 0x6e5a42, 0x8a7458],
  i: R.steel,
  r: ROPE,
  t: R.team,
  g: R.gold,
  s: [0x5a5650, 0x7a766c, 0x9a958a, 0xb4ae9e],
  b: R.leather,
  p: [0x8a7a5a, 0xa89670, 0xc4b088, 0xd8c8a0],
};
const far = (m: Mats): Mats => Object.fromEntries(Object.entries(m).map(([k, r]) => [k, [r[0], r[0], r[1], r[2]]]));

const WHEEL = [
  ['..iii..', '.i.d.i.', 'i..d..i', 'iddDddi', 'i..d..i', '.i.d.i.', '..iii..'],
  ['..iii..', '.id.di.', 'i.d.d.i', 'i..D..i', 'i.d.d.i', '.id.di.', '..iii..'],
];
const EDGE = [
  ['.i.', 'idi', 'iDi', 'idi', 'iDi', 'idi', '.i.'],
  ['.i.', 'iDi', 'idi', 'iDi', 'idi', 'iDi', '.i.'],
];
const STONE = ['.ss.', 'ssss', 'ssss', '.ss.'];
/** The counterweight: an iron-bound box, its boards painted in the team round a gilt cross (bare, the engine was all timber). */
const BOX = ['iiiiiii', 'tttgttt', 'ttgggtt', 'tttgttt', 'iiiiiii'];
/** The engine's banner, hung square from its staff with a tail cut in it (a three-pixel pennon was lost at range). */
const BANNER = ['tttt', 'tttt', 'tgtt', 'tttt', 't.tt'];
/** The banner stirred by the wind, its fly lifted and its tail cut flicking (the engine's idle). */
const BANNER_B = ['ttt..', 'ttttt', 'tgttt', 'tttt.', 'tt.t.'];
const bannerAt = (sway: number) => (sway % 2 ? BANNER_B : BANNER);
/** The sling's pouch at the end of its ropes, swinging a pixel either way at rest (`sway` 0..3). */
const SWING = [0, 1, 0, -1];

/**
 * The engine's poses: 0 packed on its cart, 1 unpacking (the frame up, the arm still down), 2 unpacked at rest
 * (arm up, counterweight hung low), 3 cocked (arm hauled down, the weight high), 4 the throw, 5 wrecked.
 */
type Pose = 0 | 1 | 2 | 3 | 4 | 5;

/**
 * A three-quarter turn of the profile: the long axis shortened and sloped (`slope` rows per column, down toward the
 * front when it comes at the viewer), the far side's frame lifted off the near one by `far`, the arm between them.
 */
type Quarter = { slope: number; far: [number, number] };
function warp(g: Grid, q: Quarter | null, depth: 0 | 0.5 | 1): Part {
  if (!q) return g.part();
  const out = new Grid();
  const ox = Math.round(q.far[0] * depth),
    oy = Math.round(q.far[1] * depth);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const ch = g.g[y][x];
      if (ch !== '.') out.dot(Math.round(T / 2 + (x - T / 2) * 0.78) + ox, y + Math.round((x - T / 2) * q.slope) + oy, ch);
    }
  return out.part();
}

/** Profile, facing right; throws to the right. The ground line is row 37. With `q`, the same turned a quarter. */
function side(pose: Pose, wheel: number, q: Quarter | null = null, sway = 0): Doll {
  const d = new Doll(T, T);
  const m = ENGINE;
  const back = new Grid();
  // the far wheels, the far rail of the bed and the far upright
  back.stamp(7, 31, WHEEL[1 - wheel]).stamp(27, 31, WHEEL[wheel]).fill(2, 33, 36, 2, 'e');
  if (pose >= 1 && pose <= 4) back.line(13, 34, 20, 10, 'd', 2).line(28, 34, 21, 10, 'd', 2);
  d.put(warp(back, q, 1), 0, 0, far(m), 0);
  // turned, the bed shows its deck and the cross-ties between the rails
  if (q) {
    const deck = new Grid();
    deck.fill(4, 33, 32, 1, 'e');
    for (const x of [4, 14, 24, 34]) deck.fill(x, 33, 1, 2, 'd');
    d.put(warp(deck, q, 0.5), 0, 0, m, 0.5);
  }

  // the throwing arm about the pivot at (21, 11)
  const arm = new Grid();
  const px = 21,
    py = 11;
  if (pose === 0) {
    // stowed at a slant on a trestle, its head up over the cart's nose and the sling hanging from it, the
    // counterweight box lashed on at its butt (laid flat along the bed, the engine read as a cart of timber)
    const sw = SWING[sway % 4];
    arm.line(6, 29, 33, 9, 'd', 2).line(19, 31, 21, 21, 'd').line(25, 31, 22, 21, 'd');
    arm.line(34, 10, 34 + sw, 17, 'r').stamp(33 + sw, 18, ['pp', 'pp']);
    arm.stamp(4, 26, BOX);
  } else if (pose === 1) {
    // the arm still lies low, run up to the axle from the ground behind; the box waits on the ground
    arm.line(px, py, 3, 33, 'd', 2).stamp(1, 33, ['rrr', 'r.r']);
    arm.stamp(27, 32, BOX);
  } else if (pose === 2) {
    // at rest: the long arm standing up and back over the frame, the sling hanging; the weight hung low
    arm.line(px, py + 3, 17, 0, 'd', 2).line(17, 1, 15 + SWING[sway % 4], 8, 'r').stamp(14 + SWING[sway % 4], 9, ['pp']);
    arm.line(px, py, px + 4, py + 5, 'd', 2);
    arm.line(px + 4, py + 6, px + 4, py + 11, 'i').stamp(px + 1, py + 12, BOX);
  } else if (pose === 3) {
    // cocked: the arm hauled down to the trough behind, the stone in its sling; the weight swung high
    arm.line(px, py, 4, 31, 'd', 2).stamp(1, 31, STONE).line(4, 31, 2, 33, 'r');
    arm.line(px, py, px + 5, py - 4, 'd', 2);
    arm.line(px + 6, py - 3, px + 6, py, 'i').stamp(px + 3, py + 1, BOX);
  } else if (pose === 4) {
    // the throw: the arm whipped up over the top and forward, the sling flung out ahead, the weight dropped
    arm.line(px, py + 2, 29, 0, 'd', 2).line(30, 0, 36, 3, 'r').stamp(35, 1, STONE);
    arm.line(px, py, px - 3, py + 5, 'd', 2);
    arm.line(px - 3, py + 6, px - 3, py + 12, 'i').stamp(px - 6, py + 13, BOX);
  } else {
    // wrecked: the frame down, the snapped arm across it, splintered ends in fresh wood
    arm.line(5, 30, 20, 25, 'd', 2).line(22, 24, 33, 28, 'd').stamp(19, 23, ['.p.', 'pp.', '.pp']);
    arm.stamp(28, 32, BOX);
  }
  d.put(warp(arm, q, 0.5), 0, 0, m, 1);

  // the near frame: the long bed on its axles, the upright and its raking brace, the axle-block at the pivot
  const f = new Grid();
  f.fill(2, 33, 36, 2, 'e').fill(2, 33, 1, 2, 'i').fill(37, 33, 1, 2, 'i');
  for (const x of [10, 20, 30]) f.fill(x, 33, 1, 2, 'i');
  if (pose >= 1 && pose <= 4) {
    f.line(14, 34, 21, 10, 'd', 2).line(29, 34, 22, 10, 'd', 2).line(17, 24, 26, 24, 'd');
    f.stamp(19, 9, ['iiii', 'iddi', 'iiii']);
    // a team hanging under the cross-brace, gilt-hemmed (raised, the engine was otherwise bare timber)
    f.fill(18, 25, 8, 4, 't').stamp(18, 29, ['t.gt.gt.']);
    // a team banner on a staff lashed to the upright
    f.line(26, 33, 26, 14, 'd').stamp(27, 14, bannerAt(sway)).dot(26, 13, 'g');
  } else if (pose === 0) {
    // the frame's timbers stacked on the bed under a team tarpaulin roped down, the banner at the tail
    f.fill(6, 31, 22, 1, 'e').fill(8, 29, 16, 2, 't').fill(9, 28, 14, 1, 't').fill(12, 28, 1, 3, 'r').fill(19, 28, 1, 3, 'r');
    f.line(2, 32, 2, 16, 'd').stamp(3, 16, bannerAt(sway)).dot(2, 15, 'g');
  } else {
    f.line(12, 32, 22, 27, 'd', 2);
    f.stamp(2, 35, ['d.tt', 'dttt', '.t.t']);
  }
  d.put(warp(f, q, 0), 0, 0, m, 2);

  // the near wheels
  const w = new Grid();
  w.stamp(5, 31, WHEEL[wheel]);
  if (pose === 5) w.stamp(26, 36, ['.ddddddd.', 'ddd.dddd.']);
  else w.stamp(28, 31, WHEEL[1 - wheel]);
  d.put(warp(w, q, 0), 0, 0, m, 3);
  return d;
}

/** Head-on (throws toward the viewer when `toward`, else away): the two A-frames, the arm edge-on between them. */
function end(pose: Pose, wheel: number, toward: boolean, sway = 0): Doll {
  const d = new Doll(T, T);
  const m = ENGINE;
  const bk = new Grid();
  bk.stamp(9, 28, EDGE[1 - wheel]).stamp(28, 28, EDGE[1 - wheel]);
  bk.fill(11, 30, 18, 2, 'e');
  d.put(bk.part(), 0, 0, far(m), 0);

  const up = pose >= 1 && pose <= 4;
  const fr = new Grid();
  if (up) {
    // two uprights either side, braced, the axle across their tops
    fr.line(11, 34, 14, 9, 'd', 2).line(28, 34, 25, 9, 'd', 2).fill(13, 8, 14, 2, 'd').fill(13, 8, 1, 2, 'i').fill(26, 8, 1, 2, 'i');
    fr.fill(12, 24, 16, 1, 'd');
    fr.fill(13, 25, 14, 4, 't').stamp(13, 29, ['t.gt.gt.gt.gt']);
    fr.line(30, 34, 30, 14, 'd').stamp(31, 14, bannerAt(sway)).dot(30, 13, 'g');
  }
  d.put(fr.part(), 0, 0, m, 1);

  // the arm and weight, edge-on: nearer than the frame thrown toward the viewer, behind it thrown away
  const a = new Grid();
  if (pose === 0) {
    // packed, the slanted arm seen end-on rising over the bed on its trestle, the sling swinging from its head
    const sw = SWING[sway % 4];
    a.fill(19, 9, 2, 18, 'd').line(15, 29, 18, 21, 'd').line(24, 29, 21, 21, 'd');
    a.line(21, 9, 22 + sw, 15, 'r').stamp(22 + sw, 16, ['pp', 'pp']);
    a.stamp(17, 26, BOX).fill(16, 29, 8, 1, 'e');
  } else if (pose === 1) a.fill(19, 9, 2, 22, 'd').stamp(17, 32, BOX);
  else if (pose === 2) a.fill(19, 0, 2, 12, 'd').fill(20, 12, 1, 8, 'i').stamp(17, 20, BOX).line(21, 1, 23 + SWING[sway % 4], 7, 'r').stamp(22 + SWING[sway % 4], 8, ['pp']);
  else if (pose === 3) a.fill(19, 10, 2, 18, 'd').stamp(18, 28, STONE).stamp(17, 3, BOX);
  else if (pose === 4) a.fill(19, 1, 2, 10, 'd').stamp(18, toward ? 34 : 0, STONE).stamp(17, 22, BOX);
  else a.line(10, 33, 30, 27, 'd', 2).stamp(16, 32, BOX);
  d.put(a.part(), 0, 0, m, toward ? 3 : 0.5);

  const bed = new Grid();
  bed.fill(9, 33, 22, 2, 'e').fill(9, 33, 1, 2, 'i').fill(30, 33, 1, 2, 'i').fill(19, 33, 2, 2, 'i');
  // packed: the tarpaulin's end over the stacked timbers, the banner beside it
  if (pose === 0) bed.fill(12, 30, 16, 3, 't').fill(15, 30, 1, 3, 'r').fill(24, 30, 1, 3, 'r').line(31, 32, 31, 18, 'd').stamp(32, 18, bannerAt(sway)).dot(31, 17, 'g');
  d.put(bed.part(), 0, 0, m, 2);

  const w = new Grid();
  w.stamp(6, 30, EDGE[wheel]).stamp(31, 30, EDGE[wheel]);
  d.put(w.part(), 0, 0, m, 4);
  return d;
}

const DIR8: ('down' | 'up' | 'right' | 'left')[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];
const SETS: FrameSet[] = [
  // (its own idle: the banner stirring and the sling swinging; an engine doesn't breathe)
  { action: 'idle', n: 4 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];

/** The diagonals: coming toward the viewer the front dips and the far side shows above-right; going away, above-left. */
const TOWARD: Quarter = { slope: 0.15, far: [3, -3] };
const AWAY: Quarter = { slope: -0.15, far: [-3, -3] };

function trebuchet(team: number, look: number): MWFrames {
  const rest: Pose = look >= 2 ? 2 : look === 1 ? 1 : 0;
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const q = dir === 1 || dir === 7 ? TOWARD : dir === 3 || dir === 5 ? AWAY : null;
    const draw = (pose: Pose, wheel = 0, d = D, sway = 0) => (d === 'left' || d === 'right' ? side(pose, wheel, q, sway) : end(pose, wheel, d === 'down', sway)).render({ flat: true });
    const fx = (p: Pix) => teamed(D === 'left' ? flipX(p) : p, team);
    const row: Pix[] = [0, 1, 2, 3].map((sway) => fx(draw(rest, 0, D, sway)));
    // it rolls packed, its wheels turning
    for (let i = 0; i < 4; i++) row.push(fx(draw(0, i % 2)));
    // cocked, thrown, swung through, hauled back
    for (const p of [3, 4, 2, 3] as Pose[]) row.push(fx(draw(p)));
    const body = row[0];
    const wreck = fx(draw(5, 0, D === 'up' || D === 'down' ? 'right' : D));
    // (between, the frame racks over as the axle goes)
    row.push(tint(buckle(body, 0.85), 0.92, 14), tint(topple(buckle(body, 0.62), 36, D === 'left' ? -12 : 12), 0.92), tint(wreck, 0.8));
    frames.push(row);
  }
  return { frames, w: T, h: T, ax: T / 2, ay: 36, sets: SETS.map((s) => ({ ...s })) };
}

export function empireEngine(k: UnitKey, team: number, look: number): MWFrames | null {
  return k === 'siege' ? trebuchet(team, look) : null;
}

/** The Trebuchet's portrait (pixel/busts.ts): its three-quarter view in the pose of its look, cut to 32 square on the bottom edge. */
export function empireEngineBust(team: number, look: number): Pix[] {
  const row = trebuchet(team, look).frames[1];
  return (look ? [row[0], row[0]] : [row[4], row[5]]).map((src) => {
    let x0 = src.w,
      x1 = -1,
      y1 = -1;
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++)
        if (src.px[y * src.w + x]) {
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y1 = y;
        }
    const out = new Pix(32, 32);
    const ox = Math.round(16 - (x0 + x1 + 1) / 2),
      oy = 31 - y1;
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const sx = x - ox,
          sy = y - oy;
        if (sx >= 0 && sy >= 0 && sx < src.w && sy < src.h) out.px[y * 32 + x] = src.px[sy * src.w + sx];
      }
    return out;
  });
}

/**
 * A carried relic's light: the casket's grille brightened and a sparse ring of pale gold round it, uninked, so it
 * reads as light spilling rather than more gold (frames already in team colours; the relic is the only GLOW).
 */
export function relicLight(fr: MWFrames): MWFrames {
  const lit = new Set(GLOW);
  for (const row of fr.frames)
    for (const p of row) {
      const src = p.px.slice();
      for (let y = 0; y < p.h; y++)
        for (let x = 0; x < p.w; x++) {
          const v = src[y * p.w + x];
          if (!lit.has(v)) continue;
          if (v === GLOW[2] || v === GLOW[3]) p.px[y * p.w + x] = 0xfff8d8;
          for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [-1, -2], [1, -2], [-2, -1], [2, -1]])
            if ((x + dx + y + dy) % 2 === 0 && x + dx >= 0 && x + dx < p.w && y + dy >= 0 && !src[(y + dy) * p.w + x + dx]) p.px[(y + dy) * p.w + x + dx] = GLOW[1];
        }
    }
  return fr;
}
