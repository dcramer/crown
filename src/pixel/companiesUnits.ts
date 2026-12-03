/**
 * The Free Companies' figures, on the paper-doll kit (doll.ts, dollUnits.ts): sellswords in patched
 * motley and mismatched captured gear, ochre and leather, the team colour as a block on the chest.
 * Grim and muted per docs/ART-DIRECTION.md. Warm ramps stay under the team swap's red threshold (r < 1.45 g).
 */
import type { UnitKey } from '../core/defs';
import { R, part, type Part } from './doll';
import { ASH, bow, carry, type FigureSpec } from './dollUnits';
import { HORSE } from './mounts';

const P = part;

/** The companies' ochre: faded mustard wool, the colour of their pennants. */
const OCHRE = [0x4a3418, 0x6e4e24, 0x946a34, 0xb08848];
/** A second, cooler patch of motley: washed-out slate. */
const SLATE = [0x2c3036, 0x464c54, 0x626a72, 0x808890];
/** Felt for hats: a dark dun. */
const FELT = [0x2e261c, 0x473a2a, 0x5f4e38, 0x786448];
/** A dun horse, lighter than the Lionguard's bay so an Outrider reads apart from a Knight. */
const DUN = [0x46392a, 0x66543c, 0x86704e, 0xa08a64];

/** A tent mallet: the camp hand's tool and club. */
const mallet: [Part, Part, Part] = [
  P(2, 7, 'wwwww', 'wwwww', '..d..', '..d..', '..d..', '..d..', '..d..', '..d..'),
  P(1, 4, '...ww', '..www', '.dww.', '.d...', 'd....'),
  P(0, 2, '.....ww', '.....ww', 'ddddddw', '.....ww'),
];
/** A broad falchion: a heavy, cheap chopping blade. */
const falchion: [Part, Part, Part] = [
  P(4, 6, 'ww.....', 'www....', '.www...', '..www..', '...ww..', '....gd.', '.....g.'),
  P(1, 5, '.....ww', '....www', '...ww..', '.gw....', '..g....', '.d.g...', 'g......'),
  P(0, 1, '.g.....', 'dgwwwww', '.g.wwww'),
];
/**
 * A heavy crossbow, held across the body: the steel bow ('w') over a wooden stock ('d'), a bolt ('n')
 * when spanned. Rest (shouldered, pointing up), aimed, loosed.
 */
const crossbow: [Part, Part, Part] = [
  P(2, 6, '..n..', 'wwnww', 'w.d.w', '..d..', '..d..', '..d..', '..d..', '..d..'),
  P(1, 2, '.....w.', '.....w.', 'ddddnnn', '.d...w.', '.....w.'),
  P(1, 2, '.....w.', '......w', 'dddddd.', '.d....w', '.....w.'),
];
/** A lairbreaker's cleaver: a broad slab of a blade on a long haft, for hide no sword will cut. */
const cleaver: [Part, Part, Part] = [
  P(3, 11, '.wwww', 'wwwww', 'wwwww', 'wwww.', 'www..', '.d...', '.d...', '.d...', '.d...', '.d...', '.d...', '.d...', '.d...'),
  P(1, 6, '....wwww', '...wwwww', '..dwwww.', '..d.ww..', '.d......', '.d......', 'd.......'),
  P(1, 2, '.......www', '......wwww', 'ddddddwwww', '.......www'),
];
/** A cavalry sabre, curved, held high. */
const sabre: [Part, Part, Part] = [
  P(3, 6, '.w....', '..w...', '..w...', '...w..', '...gd.', '....g.'),
  P(1, 5, '......w', '.....w.', '...ww..', '.gw....', '..g....', '.d.g...', 'g......'),
  P(0, 1, '.g.....', 'dgwwww.', '.g....w'),
];
/** A petard: a bell-shaped iron charge on a short pole, fuse lit. */
// (in bronze: in dark iron the petard was a lump)
const petard: [Part, Part, Part] = [
  P(2, 8, '..f..', '..f..', '.mmm.', 'mmmmm', 'mvmmm', 'mmmmm', '..d..', '..d..', '..s..'),
  P(2, 8, '...f.', '..ff.', '.mmm.', 'mmmmm', 'mvmmm', 'mmmmm', '..d..', '..d..', '..s..'),
  P(0, 2, '....mmm..', '..dmmmmff', 'ddmmvmm..', '....mmm..'),
];

const CAMP_HAND: FigureSpec = {
  squat: true,
  // a wide felt hat over a leather jerkin: the worker's silhouette
  mats: { h: FELT, c: R.leather, t: R.team, b: OCHRE, l: R.leather, s: R.skin, w: R.iron, d: R.wood, g: R.gold },
  head: {
    down: P(5, 5, '...hhhh...', '..hhhhhh..', 'hhhhhhhhhh', '..skssks..', '..ssssss..', '...ssss...'),
    up: P(5, 5, '...hhhh...', '..hhhhhh..', 'hhhhhhhhhh', '..ssssss..', '..ssssss..', '...ssss...'),
    side: P(5, 5, '...hhhh...', '..hhhhhh..', 'hhhhhhhhhh', '....sssss.', '....sssks.', '.....sss..'),
  },
  torso: {
    down: P(5, 0, '..bbbbbb..', '.bttttttb.', 'cckttttkcc', 'cckttttkcc', 'cckttttkcc', 'sskcccckss'),
    up: P(5, 0, '..bbbbbb..', '.bttttttb.', 'cckttttkcc', 'cckttttkcc', 'cckttttkcc', 'sskcccckss'),
    side: P(3, 0, '.bbb...', 'bbtttc.', 'cctttt.', '.ctttt.', '.ttttt.', '.ccccc.'),
  },
  arm: P(1, 4, 'bb', 'bb', 'cc', 'cc', 'ss'),
  weapon: mallet,
  carry,
  // a wooden pack frame with a rolled ochre bedroll (a mallet alone left him the other peoples' worker)
  // (up behind his shoulders, the bedroll across the top: out at the side it read as a horn)
  pack: { down: P(4, 11, '.bbbbbb.', 'bbbbbbbb', '.bbbbbb.', 'd......d', 'dddddddd', 'd......d', 'd......d', 'dddddddd'), side: P(7, 11, '.bbbbbb.', 'bbbbbbbb', '.bbbbbb.', 'd......d', 'dddddddd', 'd......d', 'd......d', 'dddddddd'), up: P(4, 11, '.bbbbbb.', 'bbbbbbbb', '.bbbbbb.', 'd......d', 'dddddddd', 'd......d', 'd......d', 'dddddddd') },
};

const SELLSWORD: FigureSpec = {
  // a kettle hat and mismatched sleeves (one ochre, one slate), a buckler: patched motley
  mats: { h: R.iron, i: R.steel, t: R.team, o: OCHRE, q: SLATE, b: R.leather, l: SLATE, s: R.skin, w: R.steel, d: R.wood, g: R.gold, n: R.bone },
  // a wide slashed mercenary's hat with a plume (under an iron dome like the Arbalest's, the two were twins
  // in a blind test)
  head: {
    down: P(5, 6, '.......nn.', '..oooooon.', '.oooooooo.', 'oooooooooo', '..skssks..', '..ssssss..', '...ssss...'),
    up: P(5, 6, '.nn.......', '.noooooo..', '.oooooooo.', 'oooooooooo', '..bbbbbb..', '..ssssss..', '...ssss...'),
    side: P(5, 6, '.nn.......', '.noooooo..', '.oooooooo.', 'oooooooooo', '....sssss.', '....sssks.', '.....sss..'),
  },
  torso: {
    down: P(5, 0, '.ootttqq..', 'oottttttqq', '.ottttttq.', '.bttttttb.', '.bttttttb.', '.ssbbbbss.'),
    up: P(5, 0, '.qqtttoo..', 'qqttttttoo', '.qttttttq.', '.bttttttb.', '.bttttttb.', '.ssbbbbss.'),
    side: P(3, 0, '..ooo..', '.otttbb', 'ottttbb', '.ttttb.', '.btttb.', '.bbbbb.'),
  },
  arm: P(1, 4, 'ooo', 'ooo', '.oo', '.bb', '.ss'),
  weapon: falchion,
  shield: {
    front: P(2, 0, '.www.', 'wiiiw', 'wigiw', 'wiiiw', '.www.'),
    side: P(1, 0, '.w', 'wi', 'wg', 'wi', '.w'),
  },
};

// a planked board rimmed in steel with the company's stripe down it and a bone boss (all in team paint, it read
// as a banner, and side on as a floating red bar)
const PAVISE = ['.wwwwwwwwww.', 'wddddttddddw', 'wdkddttddkdw', 'wddddttddddw', 'wdddnttndddw', 'wdddnttndddw', 'wddddttddddw', 'wdkddttddkdw', 'wddddttddddw', 'wddddttddddw', '.wwwwwwwwww.'];
const ARBALEST: FigureSpec = {
  build: 'stout',
  // a brimmed iron sallet and a padded gambeson; the heavy crossbow is the silhouette
  mats: { h: R.iron, t: R.team, b: R.cloth, c: OCHRE, l: R.leather, s: R.skin, w: R.steel, d: R.wood, n: R.bone, g: R.gold },
  head: {
    down: P(4, 5, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.kkkkkk.', '.ssssss.', '..ssss..'),
    up: P(4, 5, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.hhhhhh.', '.ssssss.', '..ssss..'),
    side: P(4, 5, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '...skkk.', '...ssss.', '...sss..'),
  },
  torso: {
    down: P(5, 0, '.cccccccc.', 'cbttttttbc', 'cbttttttbc', '.bttttttb.', '.bttttttb.', '..cccccc..'),
    up: P(5, 0, '.cccccccc.', 'cbttttttbc', 'cbttttttbc', '.bttttttb.', '.bttttttb.', '..cccccc..'),
    side: P(3, 0, '.ccc...', 'cbtttb.', 'cbtttt.', '.btttt.', '.btttb.', '.cccc..'),
  },
  arm: P(1, 4, 'cc', 'cc', 'bb', 'bb', 'ss'),
  weapon: crossbow,
  // a tall pavise in the company's paint slung on the back, over the head: the crossbowman's outline
  pack: {
    down: P(6, 10, ...PAVISE),
    side: P(7, 10, ...PAVISE.map((r) => r.slice(0, 3))),
    up: P(6, 10, ...PAVISE),
  },
};

const TALLYMAN: FigureSpec = {
  // Orm's tallyman: a tall black cap, a dark robe trimmed in ochre, a staff topped with a coin
  mats: { h: R.dark, t: R.team, g: R.gold, o: OCHRE, s: R.skin, d: R.wood, n: R.bone, e: R.gold },
  head: {
    down: P(4, 7, '..hhhh..', '..hhhh..', '..hhhh..', '.oooooo.', '.hhhhhh.', '.skssks.', '.ssssss.', '..ssss..'),
    up: P(4, 7, '..hhhh..', '..hhhh..', '..hhhh..', '.oooooo.', '.hhhhhh.', '.hhhhhh.', '.ssssss.', '..ssss..'),
    side: P(4, 7, '..hhhh..', '..hhhh..', '..hhhh..', '.oooooo.', '.hhhhhh.', '..hssks.', '..hssss.', '...sss..'),
  },
  torso: {
    down: P(5, 0, '.hhhhhhhh.', 'hhkttttkhh', 'hokttttkoh', 'hhkttttkhh', 'sskttttkss', '..thhhht..'),
    up: P(5, 0, '.hhhhhhhh.', 'hhkttttkhh', 'hokttttkoh', 'hhkttttkhh', 'sskttttkss', '..hhhhhh..'),
    side: P(3, 0, '.hhhh..', 'hhtttt.', '.otttt.', '.gtttgg', '.htttt.', '.hhhht.'),
  },
  robe: P(5, 4, '.hohhhhoh.', '.hohhhhoh.', 'hhohhhhohh', 'hhohhhhohh', 'oooooooooo'),
  arm: P(1, 4, 'hhh', 'hhh', 'hhh', '.hh', '.ss'),
  // a balance scale held up, gold pans on a beam (a coin-topped staff made him one more robed caster)
  weapon: [
    P(3, 7, '...g...', 'ggggggg', 'g..d..g', 'g..d..g', 'ggg.ggg', '...d...', '...d...', '...d...'),
    P(3, 9, '...g...', 'ggggggg', 'g..d..g', 'g..d..g', 'ggg.ggg', '...d...', '...d...', '...d...', '...d...', '...d...'),
    P(1, 3, '....g...', '.gggggg.', '.g..d.g.', 'ggg.dggg', '....d...', '...d....'),
  ],
};

const PETARDIER: FigureSpec = {
  build: 'stout',
  squat: true,
  mats: { h: FELT, n: R.bone, s: R.skin, t: R.team, b: R.leather, l: R.leather, d: R.wood, i: R.iron, c: OCHRE, g: R.gold, v: ASH, m: [0x5e4a2e, 0x7e6640, 0x9a8258, 0xb49c70], f: [0x8a3a10, 0xd06a20, 0xf0a040, 0xffd870] },
  head: {
    // an iron morion, crested, its brim turned up (in the felt hat he was the Camp Hand's twin)
    down: P(4, 5, '...ii...', '.iiiiii.', 'i.iiii.i', 'iiiiiiii', '.skssks.', '..ssss..'),
    up: P(4, 5, '...ii...', '.iiiiii.', 'i.iiii.i', 'iiiiiiii', '.ssssss.', '..ssss..'),
    side: P(4, 5, '..ii....', '.iiiiii.', 'i.iiii.i', 'iiiiiiii', '..ssskss', '...ssss.'),
  },
  torso: {
    down: P(5, 0, '.cccccccc.', 'ccttttttcc', 'bbkttttkbb', 'bbkttttkbb', 'sskttttkss', '..bbbbbb..'),
    up: P(5, 0, '.cccccccc.', 'ccttttttcc', 'bbkttttkbb', 'bbkttttkbb', 'sskttttkss', '..bbbbbb..'),
    side: P(4, 0, '.ccccc..', 'cccttcb.', 'bbbtttb.', '.bbtttb.', '.ggtttg.', '.bbbbbb.'),
  },
  arm: P(1, 4, 'ccc', 'ccc', '.bb', '.bb', '.ss'),
  weapon: petard,
};

const LAIRBREAKER: FigureSpec = {
  build: 'stout',
  handX: -5,
  // a troll's skull for a helm, a mantle of warg fur, a cleaver for hide: a monster hunter by silhouette
  mats: { h: R.bone, n: R.bone, f: R.fur, t: R.team, b: R.leather, l: R.leather, s: R.skin, w: R.steel, d: R.wood, o: OCHRE, k: R.dark },
  head: {
    down: P(4, 6, 'n......n', 'nn....nn', '.hhhhhh.', 'hkhhhhkh', 'hhhhhhhh', '.skssks.', '.ssssss.', '..ssss..'),
    up: P(4, 6, 'n......n', 'nn....nn', '.hhhhhh.', 'hhhhhhhh', 'hhhhhhhh', '.ffffff.', '.ffffff.', '..ffff..'),
    side: P(4, 6, '.n......', 'nn......', '.hhhhhh.', 'hhhhhkhh', 'hhhhhhhh', '...hsssk', '...sssss', '....sss.'),
  },
  torso: {
    down: P(6, 0, 'ffffffffffff', 'fffttttttfff', '.bbttttttbb.', '.bbttttttbb.', '.oottttttoo.', '..ssbbbbss..'),
    up: P(6, 0, 'ffffffffffff', 'ffffffffffff', '.ffffffffff.', '.bbttttttbb.', '.oobbbbbboo.', '..ssbbbbss..'),
    side: P(4, 0, 'fffff...', 'ffftttb.', '.bbtttb.', '.bbtttb.', '.ootttb.', '.bbbbbb.'),
  },
  arm: P(2, 4, 'fff', 'fff', 'bbb', '.bb', '.ss'),
  weapon: cleaver,
};

const OUTRIDER: FigureSpec = {
  // a light horse archer: a felt cap with an ochre band, a quilted coat, a short recurve, on a dun horse
  mats: { h: FELT, t: R.team, o: OCHRE, b: R.cloth, l: R.leather, s: R.skin, w: R.bone, d: R.wood, v: ASH, y: R.bone, c: DUN, m: R.dark, f: R.dark, n: R.bone, g: R.gold, i: R.iron },
  head: {
    down: P(3, 6, '..hh..', '.hhhh.', 'oooooo', 'hssssh', 'hksskh', '.ssss.', '.ssss.'),
    up: P(3, 6, '..hh..', '.hhhh.', 'oooooo', 'hhhhhh', 'hhhhhh', '.ssss.', '.ssss.'),
    side: P(3, 6, '.hh....', 'hhhh...', 'ooooo..', 'hhhsss.', 'hhhssks', '.hssss.', '..sss..'),
  },
  torso: {
    down: P(5, 0, '.oooooooo.', 'obttttttbo', '.bttttttb.', '.bttttttb.', '.bttttttb.', '.ssbbbbss.'),
    up: P(5, 0, '.oooooooo.', 'obttttttbo', '.bttttttb.', '.bttttttb.', '.bttttttb.', '.ssbbbbss.'),
    side: P(3, 0, '.ooo...', 'obtttb.', 'bbtttt.', '.btttt.', '.btttb.', '.bbbbb.'),
  },
  arm: P(1, 4, 'ooo', 'bbb', '.bb', '.bb', '.ss'),
  weapon: bow,
  mount: HORSE,
};

const CAPTAIN: FigureSpec = {
  // Captain Nell Fourteen-Shares: a broad hat with a pale plume, a long ochre coat over a steel breastplate,
  // a sabre, on a dark horse with an ochre caparison
  mats: { h: FELT, p: R.bone, t: R.team, o: OCHRE, i: R.steel, b: R.leather, l: R.leather, s: R.skin, w: R.steel, d: R.wood, g: R.gold, c: [0x2a2420, 0x3e3630, 0x564c44, 0x6e6258], m: R.dark, f: R.dark, n: R.bone },
  head: {
    down: P(5, 6, '......pp..', '.....ppp..', '..hhhhhh..', 'hhhhhhhhhh', '..ssssss..', '..skssks..', '..ssssss..', '...ssss...'),
    up: P(5, 6, '..pp......', '..ppp.....', '..hhhhhh..', 'hhhhhhhhhh', '..hhhhhh..', '..hhhhhh..', '..ssssss..', '...ssss...'),
    side: P(5, 6, 'ppp.......', '.ppp......', '..hhhhhh..', 'hhhhhhhhhh', '....hssss.', '....sssks.', '....sssss.', '.....sss..'),
  },
  torso: {
    down: P(5, 0, '.oooooooo.', 'ooittttioo', 'ooittttioo', 'ooittttioo', 'ogittttigo', '.oooooooo.'),
    up: P(5, 0, '.oooooooo.', 'oooooooooo', 'oottttttoo', 'oooooooooo', 'ogoooooogo', '.oooooooo.'),
    side: P(3, 0, '.ooo...', 'oitttt.', 'oitttt.', 'oitttt.', 'ogtttg.', '.ooooo.'),
  },
  arm: P(1, 4, 'ooo', 'ooo', '.oo', '.oo', '.ss'),
  weapon: sabre,
  mount: HORSE,
};

export const COIN_DOLLS: Partial<Record<UnitKey, FigureSpec>> = {
  worker: CAMP_HAND,
  melee: SELLSWORD,
  ranged: ARBALEST,
  // (a stand-in until the Ribald Gun's cart is drawn: docs/factions/ART-TODO.md)
  ribald: ARBALEST,
  caster: TALLYMAN,
  sapper: PETARDIER,
  cavalry: OUTRIDER,
  lairbreaker: LAIRBREAKER,
  captain: CAPTAIN,
};
