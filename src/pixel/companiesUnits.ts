/**
 * The Company of Zeroes' men (docs/factions/ART-BIBLE.md §6), on the paper-doll kit (doll.ts, dollUnits.ts):
 * sellswords in patched ochre, drab and madder, each his own man under a hat of his own (a kettle hat, a sallet,
 * a felt cap, a hood, a slouch hat with a feather), a team sash across every chest so a spread squad still reads
 * as one side. Weapons ride at the port, on the diagonal.
 *
 * A squad is several units, so each man is a look of his key (render/companyLook.ts picks it from plain state):
 * `m0`…`m4` a man, a trailing `p` the same man prone (pinned), `gun` the weapon a team crews (the Ribald Gun's
 * cart, the Powder Cart's gun, `gun1` set up). The Ribald Gun and the Powder Cart are drawn here as objects with
 * a crewman beside them; the prone poses are drawn here too. Everything else goes through mwUnits' dollFrames.
 */
import type { UnitKey } from '../core/defs';
import { Doll, R, part, type Mats, type Part, type View } from './doll';
import { CELL, FIRE, figure, type FigureSpec } from './dollUnits';
import { HORSE } from './mounts';
import { Pix } from './Pix';
import { buckle, fallen, flipX, teamed, tint, topple } from './mw';
import { downed } from './flyers';
import { settle } from './idle';
import type { FrameSet, MWFrames } from './mwUnits';
import { COIN, DRAB, LEATHER, MADDER, OCHRE, SACK, STEEL } from './companiesPalette';

const P = part;

// ---------------------------------------------------------------------------
// Materials: the bible's ramps, their four lighter steps for the doll (whose step 0 is a part's shadow)

const OCH = OCHRE.slice(1);
// (a lit step over the bible's drab: on swamp ground the darkest coats sank, ART-BIBLE production fix 2)
const DRB = [DRAB[1], DRAB[2], DRAB[3], 0x7c8662];
const MAD = [MADDER[1], MADDER[2], MADDER[3], 0x8a6650];
const LTH = LEATHER.slice(1);
const STL = STEEL.slice(1);
/** Felt for slouch hats and caps: a dark dun. */
const FELT = [0x3a3022, 0x524432, 0x6c5a42, 0x847056];
/** Dark felt for the other half of the slouch hats: a sooty grey-brown. */
const SABLE = [0x2c2826, 0x403a36, 0x58504a, 0x6e665e];
const HAIR = [0x2a1e16, 0x3e2c1e, 0x584030, 0x6e5440];
/** The ledger's pages and the writs: old paper, pale, never white. */
const PAGES = [0x8a8068, 0xaea488, 0xcfc6a6, 0xe2d9b8];
/** Gun barrels: darker than the hats' steel, so a handgun never reads as a blade. */
const GUNMETAL = [0x1c2024, 0x2a3034, 0x3c4448, 0x566064];
const GREYBEARD = [0x5a5650, 0x78746a, 0x96907e, 0xb0a890];
/** Powder smoke, never pure white (ART-DIRECTION rule 3). */
const SMOKE = [0x6e6a62, 0x8e8a80, 0xb0aca2, 0xccc8bc];
/** Bronze for the petard and the guns, gone dark with handling. */
const BRONZE = [0x4a3820, 0x6a5232, 0x8e7044, 0xb09060];
const BRASS = COIN.slice(0);
/** Horse coats: a dun and a bay, so a pair of Outriders differ. */
const DUN = [0x46392a, 0x66543c, 0x86704e, 0xa08a64];
const BAY = [0x30241a, 0x4a382a, 0x64503c, 0x7e6850];
const BLACKHORSE = [0x2a2420, 0x3e3630, 0x564c44, 0x6e6258];

// ---------------------------------------------------------------------------
// Heads: hat 'h' (and 'H' its dark band), hair or beard 'a', skin 's', ink 'k', feather 'n'. Anchored at the chin.

type Hat = 'kettle' | 'sallet' | 'cap' | 'hood' | 'slouch' | 'morion';
// (team cloth 't' on every hat, the topmost thing seen from the camera: with only a thin sash the side read off the
// foot ring alone. Each role wears one hat family, so a squad reads by its hats: Pikeneers broad kettle brims,
// Triflemen plumed slouch hats, the Arbalest Team crested sallets, sappers morions, crews caps and hoods. The side's
// cloth is a crown, a band, a crest or a comb, never the brim or the whole hat: brims of it ran on from man to man,
// and a packed company was one mass of its colour under its hats.)
const HEADS: Record<Hat, Record<View, Part>> = {
  // a broad brim (wider than the shoulders: the Pikeneers' outline) under a shallow dome; their side flies on the pike
  kettle: {
    down: P(6, 5, '....hhhh....', '...hhhhhh...', 'hhhhhhhhhhhh', '...skssks...', '...ssssss...', '....ssss....'),
    up: P(6, 5, '....hhhh....', '...hhhhhh...', 'hhhhhhhhhhhh', '...aaaaaa...', '...ssssss...', '....ssss....'),
    side: P(6, 5, '....hhhh....', '...hhhhhh...', 'hhhhhhhhhhhh', '....asssss..', '....asssks..', '.....ssss...'),
  },
  // a deep bowl flaring to a tail behind, a team crest painted down its ridge
  sallet: {
    down: P(5, 6, '...tttt...', '..htttth..', '.hhtttthh.', '.hhhhhhhh.', '..skssks..', '..ssssss..', '...ssss...'),
    up: P(5, 6, '...tttt...', '..htttth..', '.hhtttthh.', '.hhhhhhhh.', 'hhhhhhhhhh', '..ssssss..', '...ssss...'),
    side: P(5, 6, '....tttt..', '...httttt.', '..hhtttthh', '.hhhhhhhh.', 'hhh.ssskss', 'hh..sssss.', '.....sss..'),
  },
  // a soft felt cap slumped to one side, its crown of the side's cloth, over a dark band
  cap: {
    down: P(5, 6, '..ttttt...', '.tttttthh.', 'hhhhhhhhh.', '.HHHHHHHH.', '..skssks..', '..ssssss..', '...ssss...'),
    up: P(5, 6, '...ttttt..', '.hhtttttt.', '.hhhhhhhhh', '.HHHHHHHH.', '..aaaaaa..', '..ssssss..', '...ssss...'),
    side: P(5, 6, '..tttt....', '.tttttth..', 'hhhhhhhhh.', '.HHHHHHHH.', '...asssss.', '...asssks.', '....ssss..'),
  },
  // a hood with its cape round the neck, the face in its shadow, its peak of the side's cloth
  hood: {
    down: P(5, 6, '...tttt...', '..tttttt..', '.htttttth.', '.hhsssshh.', '.hskssksh.', '.hhsssshh.', '..hhhhhh..'),
    up: P(5, 6, '...tttt...', '..tttttt..', '.htttttth.', '.hhhhhhhh.', '.hhhhhhhh.', '.hhhhhhhh.', '..hhhhhh..'),
    side: P(5, 6, '...tttt...', '..tttttt..', '.htttttth.', '.hhhhssss.', '.hhhhssks.', '.hhhhssss.', '..hhhhhh..'),
  },
  // a wide felt slouch hat under a big plume dyed in the side's colour, over a beard: the handgunner's
  slouch: {
    down: P(5, 5, '......yyy.', '...hhhyyy.', '..hhhhhhy.', 'hhhhhhhhhh', '..skssks..', '..ssssss..', '..aaaaaa..', '...aaaa...'),
    up: P(5, 5, '.yyy......', '.yyyhhh...', '.yhhhhhh..', 'hhhhhhhhhh', '..aaaaaa..', '..aaaaaa..'),
    side: P(5, 5, 'yyy.......', 'yyyyhh....', '.yhhhhhh..', 'hhhhhhhhhh', '...asssss.', '...asssks.', '...aaaaa..', '....aaa...'),
  },
  // an iron morion, its comb in team paint, its brim turned up: the sapper's
  morion: {
    down: P(4, 5, '..tttt..', '.tttttt.', 'h.tttt.h', 'hhhhhhhh', '.skssks.', '..ssss..'),
    up: P(4, 5, '..tttt..', '.tttttt.', 'h.tttt.h', 'hhhhhhhh', '.aaaaaa.', '..ssss..'),
    side: P(4, 5, '.ttt....', '.tttttt.', 'h.tttt.h', 'hhhhhhhh', '..aassks', '...ssss.'),
  },
};

// ---------------------------------------------------------------------------
// Bodies: coat 'c', a patch 'p', belt 'b', hands 's', and the side's cloth 't': a sash from the shoulder across the
// breast to a knot at the hip, its ends hung below the belt. (A doublet particoloured, half the man in the side's
// colour, ran on from man to man and a packed company was one mass of it; a sash alone held no solid patch at 1×,
// so the knot is its patch.)

const TORSO: Record<View, Part> = {
  down: P(5, 0, '.ttcccccc.', 'cctttcccpc', 'cccctttcpc', 'ccccctttcc', 'bbbbbtttbb', '.scccttts.'),
  up: P(5, 0, '.cccccctt.', 'ccccctttcc', 'cpctttcccc', 'cptttccccc', 'bbtttbbbbb', '.stttcccs.'),
  side: P(3, 0, '..tcc..', '.cttcc.', '.ctttcc', '.ctttcc', '.btttbb', '.ctttc.'),
};
/** The patch on the other breast and the sash over the other shoulder, so two men in one coat still differ. */
const TORSO_L: Record<View, Part> = {
  down: P(5, 0, '.cccccctt.', 'pcccctttcc', 'pcctttcccc', 'cctttccccc', 'bbtttbbbbb', '.stttcccs.'),
  up: P(5, 0, '.ttcccccc.', 'cctttccccp', 'cccctttccp', 'ccccctttcc', 'bbbbbtttbb', '.scccttts.'),
  side: P(3, 0, '..tcc..', '.cttcc.', 'pcttccc', 'pctttcc', '.btttbb', '.ctttc.'),
};
/**
 * The weapon arm: a sleeve 'j' (the coat's, or another), slashed once across to show the side's cloth under it the
 * way sellswords slash their sleeves, a patched cuff, the hand.
 */
const ARM = P(1, 4, 'jj', 'tt', 'jj', 'qq', 'ss');

// ---------------------------------------------------------------------------
// Weapons, anchored at the grip: rest, aimed (or mid-swing), struck (fired)

/**
 * A long handgun: at rest a heavy wooden stock across the belly and a dark two-pixel barrel slanting up and out past
 * the outline (up-left head-on, so in profile, mirrored, it rides up in front of the face); aimed level; fired,
 * with the flash at the muzzle and the smoke rolling off it. Wood 'd', gun iron 'x', fire 'e', smoke 'v'. (A
 * one-pixel barrel inside the outline was a stick; laid across the chest it hid the sash and in profile it lay
 * behind the head; in bright steel a broad barrel passed for a greatsword.)
 */
const handgun: [Part, Part, Part] = [
  P(6, 8, 'xx.......', 'xx.......', '.xx......', '.xx......', '..xx.....', '..xdd....', '...ddd...', '....ddd..', '.....dddd', '.......dd'),
  P(1, 1, '.....xxxxx', 'ddddxxxxxx', 'ddd.......'),
  P(1, 2, '.........v', '.....xxxxe', 'ddddxxxxxe', 'ddd.....e.'),
];
/**
 * The Ribald crew's handgun at rest, held upright at the port, muzzle up beside the head (thrust out like the
 * Triflemen's, a crewman away from his gun was one of them); aimed and fired as theirs.
 */
const portGun: [Part, Part, Part] = [P(1, 9, '.x', '.x', '.x', '.x', '.x', 'xx', 'xd', '.d', '.d', 'dd', 'd.'), handgun[1], handgun[2]];
/**
 * A pike far over the head, a team pennon under its head (the Pikeneers stake what they hold): the squad's hedge.
 * Lowered to the charge, then thrust; the pennon hangs from the shaft behind the head. At rest the pennon is a
 * swallow-tailed banner flown out from the shaft, away from his hat: a three-pixel tag on a pole read as the Arbalesters' crest or the
 * Petardiers' comb, and from behind the Pikeneer was a hat like theirs. Three rows deep, not five: at five it was the
 * biggest patch of the side's colour in a packed company.
 */
const pike: [Part, Part, Part] = [
  P(5, 17, '.....w.', '....www', '.....w.', '.ttttw.', '..tttd.', '.ttttd.', '.....d.', '.....d.', ...Array<string>(13).fill('.....d.')),
  P(1, 9, '..........ww', '.........www', '........dw..', '.......dtt..', '......dttt..', '.....d.tt...', '....d.......', '...d........', '..d.........', '.d..........', 'd...........'),
  P(2, 1, '.............w.', 'ddddddddddddwww', '.........tttdw.', '..........tt...'),
];
/**
 * A heavy crossbow, held across the body: a broad steel bow ('w') over a two-pixel wooden stock ('d'), a bolt ('n')
 * when spanned. Rest (shouldered, pointing up), aimed, loosed. (The bow as wide as the shoulders: at five pixels
 * the arbalester's outline was the handgunner's.)
 */
const crossbow: [Part, Part, Part] = [
  P(4, 7, '....n....', '.wwwnwww.', 'ww..d..ww', 'w...dd..w', '....dd...', '....dd...', '....dd...', '....dd...', '....d....'),
  P(1, 3, '.......w..', '.......w..', '.......w..', 'ddddddddnn', 'dddddd.w..', '.d.....w..', '.......w..'),
  P(1, 3, '......w...', '.......w..', '.......w..', 'dddddddd..', 'dddddd.w..', '.d.....w..', '......w...'),
];
/** A linstock: a staff with a forked iron head holding a smouldering match. */
const linstock: [Part, Part, Part] = [
  P(1, 12, 'v.v', 'e.e', 'i.i', '.i.', ...Array<string>(12).fill('.d.')),
  P(1, 6, '......e', '.....ei', '....ii.', '...d...', '..d....', '.d.....', 'd......'),
  P(0, 2, '.......vv', '......ee.', 'ddddddii.', '.......e.'),
];
/**
 * The petard, a bronze bell with its fuse lit at the crown, held in both arms before his belly, mouth forward: one
 * low round mass at his waist in every facing and every frame (PETARD_HELD, his shield), so his hand holds nothing
 * else. Seen from the camera's height, head-on the crown with its fuse rides over the dark mouth; in profile the mouth
 * looks ahead. It hangs in a sling of the side's cloth, his team colour where the bell hides his sash. Wider than
 * he is, past the Tallyman's coat and the Triflemen's shoulders. His blow is the fuse flaring as he sets it: a spark,
 * and the flare with its smoke.
 * (Hugged at one hip with a keg at the other, the Petardier was a Trifleman with a bundle, melee ~ sapper sil 0.305;
 * slung across his back, the bell was a horn head-on, a buckler in profile and a barrel from behind.)
 */
const PETARD_HELD = {
  front: P(8, 4, '............e....', '...........i.....', '....mmmmmmmmm....', '..mmmmmmmmmmmmm..', '.ttttttttttttttt.', 'smmmmmzzzzzmmmmms', 'smmmmzzzzzzzmmmms', '.mmmmzzzzzzzmmmm.', '...mmmmmmmmmmm...'),
  side: P(2, 4, '.e........', '.i........', '..mmmmm...', '.mmmmmmmm.', 'tttttttttt', 'mmmmmmmmzz', 'smmmmmmmzz', '.mmmmmmmmm', '..mmmmmm..'),
  // from behind, under his body: the rim past both hips and the fuse's glow over his shoulder, no mouth
  back: {
    up: P(9, 4, '...............e...', '..............ee...', '...................', '...................', '..mmmmmmmmmmmmmmm..', 'smmmmmmmmmmmmmmmmms', 'smmmmmmmmmmmmmmmmms', '.mmmmmmmmmmmmmmmmm.', '....mmmmmmmmmmm....'),
    side: P(2, 4, '.....e....', '....ee....', '..........', '..........', '.mmmmmmmm.', 'mmmmmmmmmm', 'smmmmmmmmm', '.mmmmmmmmm', '..mmmmmm..'),
  },
};
// (beside his head, over the fuse: centred, the head hid them)
const SPARK = { down: P(-3, 4, '.e.', 'e.e'), side: P(2, 4, '.e.', 'e.e'), up: P(6, 4, '.e.', 'e.e') };
const FLARE = { down: P(-2, 6, '.v.v.', 'vveve', '.eee.', 'e.e.e'), side: P(3, 6, '.v.v.', 'vveve', '.eee.', 'e.e.e'), up: P(6, 6, '.v.v.', 'vveve', '.eee.', 'e.e.e') };
const fuse: [Part, Part, Part] = [P(0, 0), SPARK.down, FLARE.down];
/** A horseman's petronel: a short gun, carried upright, levelled, fired. */
const petronel: [Part, Part, Part] = [
  P(1, 7, '.w.', '.w.', '.w.', '.w.', '.d.', '.d.', 'dd.', 'd..'),
  P(1, 1, '.......', 'dddwwww', 'd......'),
  P(1, 2, '.........vv', '........vvv', 'dddwwwwev..', 'd.....ee...'),
];
/** Captain Nell's sabre, curved, held high. */
const sabre: [Part, Part, Part] = [
  P(3, 6, '.w....', '..w...', '..w...', '...w..', '...gd.', '....g.'),
  P(1, 5, '......w', '.....w.', '...ww..', '.gw....', '..g....', '.d.g...', 'g......'),
  P(0, 1, '.g.....', 'dgwwww.', '.g....w'),
];
/**
 * The Tallyman carries no weapon: a quill in his hand over the open ledger (TALLYMAN's shield), and for his writs a
 * sheet held up high with the company's brass seal on it, that flashes as the writ is served. Pages 'u'.
 * (A balance on a staff flying the pennant was one more pole over a man's hat, beside the Pikeneers' pikes, the
 * Petardier's linstock and the Arbalesters' bows.)
 */
const quill = P(0, 3, 'u', 'u', 'd', 'd');
const WRIT = P(1, 6, 'uuu', 'uuu', 'uuu', 'uuu', 'ugu', '.s.', '.s.');
const WRIT_SERVED = P(2, 7, '..e..', '.uuu.', 'euuue', '.uuu.', '.uuu.', 'eugue', '..s..', '..s..');
const tallyQuill: [Part, Part, Part] = [quill, WRIT, WRIT_SERVED];
/**
 * A lairbreaker's cleaver: a broad slab of a blade on a long haft, for hide no sword will cut. At rest it leans out
 * from his shoulder (held upright, its blade sat over his skull inside the Arbalesters' pavise).
 */
const cleaver: [Part, Part, Part] = [
  P(9, 8, 'wwww......', 'wwwww.....', 'wwwwww....', '.wwwwd....', '..www.d...', '.......d..', '........d.', '.........d', '.........d'),
  P(1, 6, '....wwww', '...wwwww', '..dwwww.', '..d.ww..', '.d......', '.d......', 'd.......'),
  P(1, 2, '.......www', '......wwww', 'ddddddwwww', '.......www'),
];

// ---------------------------------------------------------------------------
// Attacks, beat by beat: each weapon's own four frames (wind-up, aim, the blow as it lands, recovery). The shared
// swing changed only the weapon part, so a gun or a crossbow aimed and fired in one pose and from behind nothing
// moved at all; here the arm comes up to the shoulder, the body leans into the shot and is thrown back by it.

/** A weapon part per view, at the grip; a view left out takes the side's. */
type Grip = Part | Partial<Record<View, Part>>;
interface Beat {
  w: Grip;
  /** The weapon arm: 'raised' brings the hand to the chest, 'high' to the shoulder (the man's own arm, folded). */
  arm?: 'raised' | 'high';
  /** The upper body moved toward the foe (negative: thrown back), a pixel at a time. */
  lean?: number;
  /** The horse's pose from its gait: it shifts its feet under a rider who fights. */
  gait?: number;
}

/** A part drawn as seen from behind: the back view mirrors the weapon about its grip, so it's written mirrored. */
const seen = (ax: number, ay: number, ...rows: string[]): Part => {
  const w = Math.max(...rows.map((r) => r.length));
  return P(w - 1 - ax, ay, ...rows.map((r) => [...r.padEnd(w, '.')].reverse().join('')));
};

const armCache = new WeakMap<Part, { raised: Part; high: Part }>();
function armsOf(arm: Part) {
  let a = armCache.get(arm);
  if (!a) {
    const r = arm.rows;
    armCache.set(arm, (a = { raised: P(arm.ax, Math.max(0, arm.ay - 2), r[0], ...r.slice(3)), high: P(arm.ax, 0, ...[...r].reverse().slice(0, 3)) }));
  }
  return a;
}

/** Everything above the waist row moved by (dx, dy); rising, the waist row stretches into the gap. */
function moveUpper(p: Pix, cut: number, dx: number, dy: number): Pix {
  const q = p.clone(),
    w = p.w;
  for (let y = 0; y <= cut; y++) for (let x = 0; x < w; x++) q.px[y * w + x] = 0;
  const lay = (x: number, y: number, v: number) => {
    if (v && x >= 0 && y >= 0 && x < w && y < p.h) q.px[y * w + x] = v;
  };
  for (let y = 0; y <= cut; y++) for (let x = 0; x < w; x++) lay(x + dx, y + dy, p.px[y * w + x]);
  for (let y = cut + dy + 1; y <= cut; y++) for (let x = 0; x < w; x++) if (!q.px[y * w + x + dx]) lay(x + dx, y, p.px[cut * w + x]);
  return q;
}

/** A man's attack from its beats (FigureSpec.strike). */
function strikeOf(s: FigureSpec, beats: Beat[]): FigureSpec['strike'] {
  return (view, i, turn) => {
    const b = beats[i];
    const w = 'rows' in b.w ? b.w : b.w[view] ?? b.w.side!;
    const lean = b.lean ?? 0;
    const m = s.mount;
    const mount = m && {
      ...m,
      [view]: [m[view][(b.gait ?? 0) % m[view].length]],
      riderDx: (m.riderDx ?? 0) + (view === 'side' ? lean : 0),
      seat: m.seat + (view === 'down' ? -lean : view === 'up' ? lean : 0),
    };
    const arm = b.arm ? armsOf(s.arm)[b.arm] : s.arm;
    const p = figure({ ...s, weapon: [w, w, w], arm, mount }, view, 'attack', 0, undefined, turn ? { turn } : undefined);
    if (m || !lean) return p;
    return moveUpper(p, CELL - 2 - (s.squat ? 4 : 5), view === 'side' ? lean : 0, view === 'down' ? lean : view === 'up' ? -lean : 0);
  };
}

/** A gun's beats, its barrel `n` long: brought to the shoulder, aimed, fired (the kick throws him back), rammed. */
function gunBeats(n: number): Beat[] {
  const x = 'x'.repeat(n);
  const col = (s: string, k = n) => Array<string>(k).fill(s);
  const back = (...rows: string[]) => seen(0, rows.length - 1, ...rows);
  const aim = {
    side: P(3, 1, 'ddd' + x, '...dd'),
    down: P(1, 2, 'dd..', 'ddd.', '.dxx', '..xx', '...x'),
    up: back(...col('...x'), '..dx', '..dd', '.dd.', 'dd..'),
  };
  const fire = {
    side: P(3, 2, '.'.repeat(n + 3) + 'ev', 'ddd' + x + 'ee', '...dd' + '.'.repeat(n - 2) + 've'),
    down: P(1, 2, 'dd...', 'ddd..', '.dxx.', '..xx.', '..exe', '.eeev', '..vv.'),
    up: back('..vv', '..ev', '..ee', '...e', ...col('...x'), '..dx', '..dd', '.dd.', 'dd..'),
  };
  const ram = {
    side: P(1, n + 3, 'w.', 'w.', ...col('x.'), 'xd', '.d', 'dd', '.d'),
    down: P(0, n + 2, 'w', 'w', ...col('x'), 'd', 'd', 'd'),
    up: back('..w', '..w', ...col('..x'), '.dd', 'dd.'),
  };
  return [{ w: aim, arm: 'raised' }, { w: aim, arm: 'raised', lean: 1 }, { w: fire, arm: 'raised', lean: -1 }, { w: ram }];
}

const GUN_BEATS = gunBeats(6);
const PETRONEL_BEATS = gunBeats(4).map((b, i) => ({ ...b, gait: [0, 1, 3, 0][i] }));

/** The pike: drawn back, levelled, thrust home (in profile the head reached past the frame and never showed), recovered. */
const PIKE_LEVEL = ['...........w.', 'ddddddddddwww', '........tttw.', '.........tt..'];
const PIKE_BEATS: Beat[] = [
  { w: { side: pike[1], down: pike[1], up: P(1, 14, ...pike[0].rows) }, lean: -1 },
  { w: { side: P(8, 1, ...PIKE_LEVEL), down: pike[1], up: P(1, 14, ...pike[0].rows) }, lean: -1 },
  // head-on, levelled at the viewer: down the screen from the shoulder to a head at his feet
  { w: { side: P(5, 1, ...PIKE_LEVEL), down: P(1, 4, 'd..', 'd..', 'dd.', '.d.', '.d.', '.d.', '.dd', '.tw', '.ww', '..w'), up: pike[0] }, arm: 'raised', lean: 1 },
  { w: pike[1] },
];

/** The crossbow: shouldered, aimed, loosed (the prod's arms fly forward, the kick sets him back), spanned stooping. */
const CROSSBOW_BEATS: Beat[] = (() => {
  const aim = {
    side: crossbow[1],
    down: P(4, 1, '....n....', 'wwwwdwwww', 'w...d...w', '....d....'),
    up: seen(0, 5, '.wwwww', 'w..n..w', '...d..', '..dd..', '.dd...', 'dd....'),
  };
  const loose = {
    side: crossbow[2],
    down: P(4, 1, '.........', '.wwwdwww.', 'w...d...w', '....d....'),
    up: seen(0, 5, 'w.....w', '.wwwww.', '...d..', '..dd..', '.dd...', 'dd....'),
  };
  const span = { side: P(0, 0, 'dd..', '.dd.', '.dd.', 'wwww'), down: crossbow[0], up: crossbow[0] };
  return [{ w: aim, arm: 'raised' }, { w: aim, arm: 'raised', lean: 1 }, { w: loose, arm: 'raised', lean: -1 }, { w: span, lean: 1 }];
})();

/** The linstock: raised, lowered to the touch-hole, the match flares, and back. */
const LINSTOCK_BEATS: Beat[] = [
  { w: { side: linstock[0], down: linstock[0], up: linstock[0] }, arm: 'raised', lean: -1 },
  { w: { side: linstock[1], down: linstock[1], up: P(1, 12, ...linstock[0].rows) } },
  { w: { side: linstock[2], down: linstock[2], up: seen(1, 11, 'v.v', '.e.', 'eee', 'iei', '.i.', ...Array<string>(7).fill('.d.')) }, lean: 1 },
  { w: { side: linstock[1], down: linstock[1], up: P(1, 12, ...linstock[0].rows) } },
];

/** The petard: braced, pushed in against the gate, the fuse flaring, and he backs off. */
const PETARD_BEATS: Beat[] = [
  { w: SPARK, lean: -1 },
  { w: SPARK, lean: 1 },
  { w: FLARE, lean: 1 },
  { w: SPARK, lean: -1 },
];

/** The Tallyman serves a writ: the sheet held out, raised, its seal flashing, and back to the ledger. */
const TALLY_BEATS: Beat[] = [
  { w: WRIT, arm: 'raised', lean: -1 },
  { w: WRIT, arm: 'high' },
  { w: WRIT_SERVED, arm: 'high', lean: 1 },
  { w: quill, arm: 'raised' },
];

/** The cleaver: hauled up, cocked behind the skull, brought down, and the follow-through. */
const CLEAVER_BEATS: Beat[] = [
  { w: cleaver[0], arm: 'high', lean: -1 },
  { w: P(6, 8, 'wwww....', 'wwwww...', 'wwwww...', '.wwwd...', '..ww.d..', '.....d..', '......d.', '.......d', '......dd'), arm: 'high', lean: -1 },
  { w: cleaver[2], lean: 1 },
  { w: cleaver[1] },
];

/** Nell's sabre: raised, cocked, the cut, the recovery, her charger shifting under her. */
const SABRE_BEATS: Beat[] = [
  { w: sabre[0], arm: 'high', lean: -1 },
  { w: sabre[1], gait: 1 },
  { w: sabre[2], lean: 1, gait: 3 },
  { w: sabre[1] },
];

// ---------------------------------------------------------------------------
// Packs, anchored at the torso's top centre

const pk = (down: Part, side: Part, up: Part) => ({ down, side, up });

/** A bundle of sharpened stakes: the Pikeneers stake the ground they hold. */
const STAKES = pk(P(1, 6, 'd.d', 'ddd', 'ddd', 'bbb', 'ddd', 'ddd', 'ddd'), P(5, 6, 'd.d', 'ddd', 'ddd', 'bbb', 'ddd', 'ddd', 'ddd'), P(1, 6, 'd.d', 'ddd', 'ddd', 'bbb', 'ddd', 'ddd', 'ddd'));
/** A coil of rope over the shoulder. */
const ROPE = pk(P(-3, 6, '.rrr.', 'r...r', 'r...r', '.rrr.'), P(7, 6, '.rrr.', 'r...r', 'r...r', '.rrr.'), P(3, 6, '.rrr.', 'r...r', 'r...r', '.rrr.'));
/** A powder flask and a bandolier of charges: the handgunner's kit. */
const FLASK = pk(P(-4, -2, 'g', 'm', 'm'), P(4, -2, 'g', 'm', 'm'), P(4, -3, 'g', 'm', 'm'));
/**
 * A tall pavise slung on the back, over the head: the crossbowman's outline. Its face is sackcloth stretched on the
 * board, a broad pale of the side's paint down the middle with the coin on it. (Two thin stripes of paint read as
 * nobody's; painted edge to edge, every back in a packed company was one wall of its colour.)
 */
const PAVISE_ROWS = ['.wwwwwwwwww.', 'wuuuttttuuuw', 'wuuuttttuuuw', 'wuuutggtuuuw', 'wuuutggtuuuw', 'wuuuttttuuuw', 'wuuuttttuuuw', 'wuuuttttuuuw', 'wuuuttttuuuw', 'wUUUTTTTUUUw', '.wwwwwwwwww.'];
/**
 * In profile the board slung on the back shows a strip of its face, its pale and the coin, standing up past the hat:
 * (edge-on, three pixels of sackcloth, an arbalester walking by was a man with a crossbow, as like a Trifleman as not)
 */
const PAVISE_SLUNG = P(8, 11, '.wwww.', 'wuttuw', 'wuttuw', 'wutguw', 'wutguw', 'wuttuw', 'wuttuw', 'wuttuw', 'wuttuw', 'wuttuw', 'wUTTUw', '.wwww.');
const PAVISE = pk(P(6, 10, ...PAVISE_ROWS), PAVISE_SLUNG, P(6, 10, ...PAVISE_ROWS));
/**
 * The same pavise carried before the body on the off arm: the pavisier walks behind a painted wall. (Full size, wider
 * than he is: a narrow board at his side left him a Trifleman's outline from behind.)
 */
const PAVISE_HELD = {
  front: P(6, 0, ...PAVISE_ROWS.slice(0, 10), PAVISE_ROWS[10]),
  side: P(1, 0, '.w.', 'wtw', 'wtw', 'wtw', 'wtw', 'wtw', 'wtw', 'wtw', 'wTw', '.w.'),
};
/** A rammer with a sponge head over the shoulder: the Powder Cart's loader. */
const RAMMER = pk(P(-2, 11, 'vv', 'vv', '.d', '.d', '.d', '.d', '.d', '.d', '.d', '.d', '.d', '.d', '.d'), P(5, 11, 'vv', 'vv', 'd.', 'd.', 'd.', 'd.', 'd.', 'd.', 'd.', 'd.', 'd.', 'd.', 'd.'), P(4, 11, 'vv', 'vv', '.d', '.d', '.d', '.d', '.d', '.d', '.d', '.d', '.d', '.d', '.d'));

// ---------------------------------------------------------------------------
// The men

interface Man {
  hat: Hat;
  /** The hat's ramp: steel for iron hats, felt or cloth for the rest. */
  hatR: number[];
  coat: number[];
  patch: number[];
  legs: number[];
  cuff?: number[];
  beard?: number[];
  /** The patch on the left breast. */
  left?: boolean;
  /** The weapon arm's sleeve, if not the coat's. */
  sleeve?: number[];
  /** A slouch hat's plume. */
  plume?: number[];
}

const mats = (m: Man, extra: Mats = {}): Mats => ({
  h: m.hatR,
  a: m.beard ?? HAIR,
  s: R.skin,
  n: R.bone,
  c: m.coat,
  j: m.sleeve ?? m.coat,
  y: m.plume ?? OCH,
  x: GUNMETAL,
  p: m.patch,
  t: TRIM,
  b: LTH,
  l: m.legs,
  q: m.cuff ?? LTH,
  d: R.wood,
  w: STL,
  i: STL,
  e: FIRE,
  v: SMOKE,
  g: BRASS,
  m: BRONZE,
  r: [0x5e5440, 0x7a6e54, 0x968a6c, 0xb0a484],
  u: SACK.slice(1),
  ...extra,
});

function spec(m: Man, weapon: [Part, Part, Part], o: Partial<FigureSpec> = {}): FigureSpec {
  return armed({ mats: mats(m), head: HEADS[m.hat], torso: m.left ? TORSO_L : TORSO, arm: ARM, weapon, ...o });
}

/** Each weapon's own attack. */
const BEATS = new Map<[Part, Part, Part], Beat[]>([
  [handgun, GUN_BEATS],
  [portGun, GUN_BEATS],
  [petronel, PETRONEL_BEATS],
  [pike, PIKE_BEATS],
  [crossbow, CROSSBOW_BEATS],
  [linstock, LINSTOCK_BEATS],
  [fuse, PETARD_BEATS],
  [tallyQuill, TALLY_BEATS],
  [cleaver, CLEAVER_BEATS],
  [sabre, SABRE_BEATS],
]);
/** The figure with its weapon's own attack and its own idle. */
function armed(s: FigureSpec): FigureSpec {
  const beats = s.weapon && BEATS.get(s.weapon);
  if (beats) s.strike = strikeOf(s, beats);
  s.rest = restOf(s);
  return s;
}

// ---------------------------------------------------------------------------
// Idles: a man at rest holds his pose, fidgets (his weapon hefted a pixel and let down, a plume stirring, the
// Tallyman's balance tipping, a horse dropping its head to crop), and breathes (idle.ts).

/** A head's plume (`ch`) blown a pixel back off the hat, the hat left whole. */
function stir(p: Part, ch: string): Part {
  if (!p.rows.some((r) => r.includes(ch))) return p;
  const back = p.rows.findIndex((r) => r.includes(ch)) === 0 && p.rows[0].indexOf(ch) > p.rows[0].length / 2 ? 1 : -1;
  return P(p.ax, p.ay, ...p.rows.map((r) => [...r].map((c, i) => (r[i - back] === ch ? ch : c === ch ? '.' : c)).join('')));
}
const stirred = (head: Record<View, Part>, ch: string): Record<View, Part> => ({ down: stir(head.down, ch), up: stir(head.up, ch), side: stir(head.side, ch) });

/** A horse in profile with its head dropped a row (forward of the neck), and head-on its head lowered. */
function cropping(m: NonNullable<FigureSpec['mount']>): NonNullable<FigureSpec['mount']> {
  const dip = (p: Part) => {
    const saddle = p.rows.findIndex((r) => r.includes('b'));
    return P(p.ax, p.ay, ...p.rows.map((r, j) => (j >= saddle || j === 0 ? (j === 0 ? r.slice(0, 22) + '.'.repeat(Math.max(0, r.length - 22)) : r) : r.slice(0, 22) + p.rows[j - 1].slice(22))));
  };
  const fore = m.fore?.down;
  return { ...m, side: m.side.map(dip), fore: fore ? { ...m.fore, down: P(fore.ax, fore.ay - 1, ...fore.rows) } : m.fore };
}

/** A man's idle (FigureSpec.rest): at rest, the fidget, the fidget on a breath, the breath. */
function restOf(s: FigureSpec): FigureSpec['rest'] {
  const w = s.weapon;
  const fidget: FigureSpec = {
    ...s,
    head: stirred(stirred(s.head, 'y'), 'p'),
    weapon: w && [P(w[0].ax, w[0].ay + 1, ...w[0].rows), w[1], w[2]],
    mount: s.mount && cropping(s.mount),
  };
  return {
    n: 4,
    draw: (view, i, turn) => {
      const p = figure(i === 1 || i === 2 ? fidget : s, view, 'walk', 0, undefined, turn ? { turn } : undefined);
      return i >= 2 ? settle(p) : p;
    },
  };
}

/**
 * The side's cloth, its lit edge at the ramp's middle: the doll's rim light took the top step, the sky's lift on every
 * man's top edge (mwUnits skylit, litHats) washed it near white, and the seat recolour (mw.ts toTeamHue) passed it by,
 * so on a yellow or green side each hat kept a pale blue crown that broke its one solid patch of colour.
 */
const TEAM = [R.team[0], R.team[1], R.team[2], R.team[2]];
/**
 * The men's trim (sash, slashes, hat bands, crests), a step deeper again, its body at the ramp's middle step and only
 * its lit edge at the third: a dye under the coats' value, never the lightest thing on a man. (At the side's lit step
 * every sash and hat shone brighter than the ochre round it, and a packed company read as one mass of its colour.)
 */
const TRIM = [R.team[0], R.team[0], R.team[1], R.team[2]];
/**
 * The Triflemen: five handgunners, each his own man under a felt slouch hat, its plume the side's colour. (One wore a
 * cap, and stood on a Ribald Gun crewman's outline to the pixel.)
 */
const TRIFLE: Man[] = [
  { hat: 'slouch', hatR: FELT, plume: TRIM, coat: DRB, patch: OCH, legs: LTH, sleeve: MAD },
  { hat: 'slouch', hatR: SABLE, plume: TRIM, coat: OCH, patch: MAD, legs: DRB, left: true, sleeve: DRB },
  { hat: 'slouch', hatR: SABLE, plume: TRIM, coat: OCH, patch: DRB, legs: MAD, sleeve: DRB },
  { hat: 'slouch', hatR: FELT, plume: TRIM, coat: MAD, patch: OCH, legs: LTH, left: true, sleeve: OCH },
  { hat: 'slouch', hatR: SABLE, plume: TRIM, coat: DRB, patch: MAD, legs: OCH, beard: HAIR, sleeve: OCH },
];
/** The Pikeneers: three, shorter, in the company's working kit under broad kettle hats (they build and stake as well as hold). */
const PIKE: Man[] = [
  { hat: 'kettle', hatR: STL, coat: OCH, patch: DRB, legs: LTH, beard: GREYBEARD, sleeve: MAD },
  { hat: 'kettle', hatR: FELT, coat: DRB, patch: MAD, legs: LTH, left: true, sleeve: OCH },
  { hat: 'kettle', hatR: STL, coat: MAD, patch: OCH, legs: DRB, sleeve: DRB },
];
/** The Arbalest Team: the arbalester, the pavisier and the spanner, in crested sallets and a hood peaked in the side's cloth. */
const ARB: Man[] = [
  { hat: 'sallet', hatR: STL, coat: OCH, patch: MAD, legs: LTH, sleeve: MAD },
  { hat: 'sallet', hatR: STL, coat: DRB, patch: OCH, legs: MAD, left: true, sleeve: OCH },
  { hat: 'hood', hatR: MAD, coat: OCH, patch: DRB, legs: DRB },
];
/** The crews of the Ribald Gun, the Powder Cart and the petard: no iron, a cap crowned and a hood peaked in the side's cloth. */
const CREW: Man[] = [
  { hat: 'cap', hatR: FELT, coat: MAD, patch: OCH, legs: LTH },
  { hat: 'hood', hatR: DRB, coat: OCH, patch: DRB, legs: MAD, left: true },
];
const SAPPERS: Man[] = [
  { hat: 'morion', hatR: STL, coat: OCH, patch: MAD, legs: LTH, beard: HAIR, sleeve: DRB },
  { hat: 'morion', hatR: STL, coat: DRB, patch: OCH, legs: LTH, left: true, sleeve: MAD },
];

const TRIFLEMEN = TRIFLE.map((m, i) => spec(m, handgun, { pack: i % 2 ? undefined : FLASK }));
const PIKENEERS = PIKE.map((m, i) => spec(m, pike, { squat: true, pack: [STAKES, ROPE, undefined][i] }));
// (the spanner's pavise on his back as well: with only a bolt bag he was any man of the company)
const ARBALESTS = ARB.map((m, i) => spec(m, crossbow, { build: 'stout', pack: [PAVISE, undefined, PAVISE][i], ...(i === 1 ? { shield: PAVISE_HELD, shieldFore: true } : {}) }));
// (each with a sponge-rammer over his shoulder, the gun's: with a flask or a keg on his back, a crewman was a Trifleman)
const RIBALD_CREW = CREW.map((m) => spec(m, portGun, { pack: RAMMER }));
const CART_CREW = [spec(CREW[0], linstock), spec(CREW[1], linstock, { pack: RAMMER })];
/** The inside of the petard's mouth: dark bronze. */
const KNEEL_LIFT = 3;
const MOUTH = [0x1e160c, 0x2c2012, 0x3a2c18, 0x4a3820];
// (both men carry a petard and set it, the hand at the middle of the belly under it: on his side, the bell sat off
// the body head-on and from behind)
const PETARDIERS = SAPPERS.map((m) => {
  const s = armed({ ...spec(m, fuse, { build: 'stout', squat: true }), mats: mats(m, { z: MOUTH }), handX: 0, arm: P(0, 1, 'j', 's'), shield: PETARD_HELD, shieldFore: true });
  // on his knees he hugs the bell to his chest (at his belly, the cut at the hips took its lower half)
  const lift = (p: Part): Part => ({ ...p, ay: p.ay + KNEEL_LIFT });
  const { front, side, back } = PETARD_HELD;
  return { ...s, kneel: { ...s, shield: { front: lift(front), side: lift(side), back: { up: lift(back.up), side: lift(back.side) } } } };
});

/**
 * The company's horses under a deep caparison of the side's cloth: in profile the saddle cloth let down a row with
 * its trim at the new hem; head-on and from behind the cloth closed across the chest and rump. (On the shared
 * horse's narrow cloth an Outrider's side was a strip at 1×.)
 */
function caparison(p: Part, profile: boolean, depth = 1): Part {
  const rows = [...p.rows];
  let x0 = 1e9,
    x1 = -1,
    last = -1;
  rows.forEach((r, j) => {
    for (let i = 0; i < r.length; i++)
      if (r[i] === 't') {
        x0 = Math.min(x0, i);
        x1 = Math.max(x1, i);
        last = j;
      }
  });
  if (last < 0) return p;
  const swap = (j: number, f: (ch: string, i: number) => string) => (rows[j] = [...rows[j]].map((ch, i) => (i >= x0 && i <= x1 ? f(ch, i) : ch)).join(''));
  if (profile) {
    swap(last, (ch) => (ch === 'g' ? 't' : ch));
    for (let d = 1; d <= depth && last + d < rows.length; d++) swap(last + d, (ch, i) => (ch === 'c' ? (d < depth || (i - x0) & 1 ? 't' : 'g') : ch));
  } else for (let j = 1; j <= Math.min(2, last); j++) swap(j, (ch) => (ch === 'c' ? 't' : ch));
  return P(p.ax, p.ay, ...rows);
}
const barded = (depth: number) => ({ ...HORSE, side: HORSE.side.map((p) => caparison(p, true, depth)), down: HORSE.down.map((p) => caparison(p, false)), up: HORSE.up.map((p) => caparison(p, false)) });
const COMPANY_HORSE = barded(1);
/** The captain's charger, its caparison a row deeper again. */
const CHARGER = barded(2);

/** A rider's coat is 'o' (on a horse, 'c' is the mount's coat). */
const recoat = (p: Part) => P(p.ax, p.ay, ...p.rows.map((r) => r.replace(/c/g, 'o')));
const RIDER_TORSO: Record<View, Part> = { down: recoat(TORSO.down), up: recoat(TORSO.up), side: recoat(TORSO.side) };
/** Outriders ride in pairs: two men, two coats, two horses. */
const RIDERS = ([
  [{ hat: 'cap', hatR: FELT, coat: OCH, patch: MAD, legs: LTH } as Man, DUN],
  [{ hat: 'kettle', hatR: STL, coat: DRB, patch: OCH, legs: LTH, left: true, sleeve: MAD } as Man, BAY],
] as const).map(([m, coat]): FigureSpec => armed({ ...spec(m, petronel), mats: mats(m, { c: coat, o: m.coat, m: R.dark, f: R.dark, y: R.bone }), torso: RIDER_TORSO, arm: ARM, mount: COMPANY_HORSE }));

const TALLYMAN: FigureSpec = armed({
  // the company's paymaster, the one man who carries no weapon: a tall black hat, a long dark coat to the ground under a
  // stole of the side's cloth, his ledger open before him, a quill, and his purse at the belt
  mats: { h: R.dark, t: TRIM, g: BRASS, o: OCH, s: R.skin, d: R.wood, n: R.bone, a: GREYBEARD, l: [0x4a3c2c, 0x6a5a44, 0x8a7a5e, 0xa49676], b: LTH, q: LTH, u: PAGES, e: FIRE },
  head: {
    down: P(4, 7, '..hhhh..', '..hhhh..', '..tttt..', '.hhhhhh.', '.hhhhhh.', '.skssks.', '.ssssss.', '..aaaa..'),
    up: P(4, 7, '..hhhh..', '..hhhh..', '..tttt..', '.hhhhhh.', '.hhhhhh.', '.hhhhhh.', '.ssssss.', '..ssss..'),
    side: P(4, 7, '..hhhh..', '..hhhh..', '..tttt..', '.hhhhhh.', '.hhhhhh.', '..hssks.', '..hssss.', '..aaaa..'),
  },
  torso: {
    down: P(5, 0, '.hhhhhhhh.', 'hhottttohh', 'hhottttohh', 'hhottttohh', 'ssottttoss', '..thhhht..'),
    up: P(5, 0, '.hhhhhhhh.', 'hhottttohh', 'hhottttohh', 'hhottttohh', 'ssottttoss', '..hhhhhh..'),
    side: P(3, 0, '.hhhh..', 'hhtttt.', '.otttt.', '.gtttgg', '.htttt.', '.hhhht.'),
  },
  // (the stole's ends down the robe in the side's cloth: in ochre trim on black, the paymaster was nobody's; its hem in
  // ochre, edged under the stole too: a hem of the side's cloth ran on into the next man's)
  // (flared to a bell at the hem, a paymaster's long coat: straight, he stood on the Pikeneers' outline)
  // (flared wider again to the ground, and his purse at the hip: without the staff he was a short man in black)
  robe: P(7, 4, '...htthhtthq..', '..hhtthhtthqq.', '.hhhtthhtthhh.', 'hhhhtthhtthhhh', 'oooooooooooooo'),
  // (his writing hand over the ledger: a whole sleeve down the middle covered the stole)
  handX: 0,
  arm: P(0, 1, 'h', 's'),
  weapon: tallyQuill,
  // the ledger held open at his belt, under the stole: pale pages either side of the spine in a leather binding (the
  // palest thing on any Zero, his mark at 1×); in profile, held out before him
  shield: { front: P(4, -3, 'qqqqqqqqq', 'quuuquuuq', 'quuuquuuq', 'qqqqqqqqq'), side: P(0, -3, 'qqq', 'uuu', 'uuu', 'qqq') },
  shieldFore: true,
});

const CAPTAIN: FigureSpec = armed({
  // Captain Nell Fourteen-Shares: a broad hat with a plume of the side's colour and the coin on its band, a long
  // ochre coat over a steel breastplate, a sabre, on a black horse under the side's caparison
  mats: { h: FELT, p: R.team, t: R.team, o: OCH, i: STL, b: LTH, l: LTH, s: R.skin, w: STL, d: R.wood, g: BRASS, c: BLACKHORSE, m: R.dark, f: R.dark, n: R.bone, a: HAIR },
  head: {
    down: P(5, 6, '......pp..', '.....ppp..', '..hhhhhh..', 'hhhhghhhhh', '..aaaaaa..', '..skssks..', '..ssssss..', '...ssss...'),
    up: P(5, 6, '..pp......', '..ppp.....', '..hhhhhh..', 'hhhhhhhhhh', '..aaaaaa..', '..aaaaaa..', '..aaaaaa..', '...ssss...'),
    side: P(5, 6, 'ppp.......', '.ppp......', '..hhhhhh..', 'hhhhhhhghh', '...aassss.', '...aasssks', '...aassss.', '.....sss..'),
  },
  torso: {
    down: P(5, 0, '.oooooooo.', 'ooittttioo', 'ooittttioo', 'ooittttioo', 'ogbbbbbbgo', '.oooooooo.'),
    up: P(5, 0, '.oooooooo.', 'oooooooooo', 'oottttttoo', 'oooooooooo', 'ogbbbbbbgo', '.oooooooo.'),
    side: P(3, 0, '.ooo...', 'oitttt.', 'oitttt.', 'oitttt.', 'ogbbbg.', '.ooooo.'),
  },
  // (her coat's sleeves slashed and lined in the side's cloth: on the big black horse she was nobody's at 1×)
  arm: P(1, 4, 'ttt', 'ooo', '.tt', '.oo', '.ss'),
  weapon: sabre,
  mount: CHARGER,
});

const LAIRBREAKER: FigureSpec = armed({
  build: 'stout',
  handX: -5,
  // a troll's skull for a helm, a mantle of warg fur, a cleaver for hide, and a jack of the side's cloth under it all
  // (in ochre under the fur, only his sash was the side's: the company's champion was nobody's at 1×)
  mats: { h: R.bone, n: R.bone, f: R.fur, t: TEAM, b: LTH, l: LTH, s: R.skin, w: STL, d: R.wood, o: TEAM, k: R.dark },
  head: {
    // (a stripe of the side's paint down the skull, the topmost thing seen: grown a half step, the jack alone fell
    // under a tenth of him)
    // (the troll's horns spread wide of the skull, a bull's span: close in, under the Arbalesters' pavise he was one
    // more stout man with a board over his head)
    down: P(6, 6, 'n..........n', 'nn........nn', '.nnhhtthhnn.', '..hkhtthkh..', '..hhhtthhh..', '...skssks...', '...ssssss...', '....ssss....'),
    up: P(6, 6, 'n..........n', 'nn........nn', '.nnhhtthhnn.', '..hhhtthhh..', '..hhhtthhh..', '...ffffff...', '...ffffff...', '....ffff....'),
    side: P(6, 6, 'n.........', 'nnn.......', '..ntttthh.', '..hhhhhkhh', '..hhhhhhhh', '.....hsssk', '.....sssss', '......sss.'),
  },
  torso: {
    down: P(6, 0, 'ffffffffffff', 'ffttttttffff', '.ootttttooo.', '.ootttttooo.', '.oooooottoo.', '..ssbbbbss..'),
    up: P(6, 0, 'ffffffffffff', 'fttttttttttf', '.tttttttttt.', '.ottttoooot.', '.oobbbbbboo.', '..ssbbbbss..'),
    side: P(4, 0, 'fffff...', 'ffftttt.', '.otttto.', '.ootttoo', '.oootto.', '.obbbbo.'),
  },
  // (sleeves of the jack from the elbow: fur to it, his side was a waistcoat under a skull)
  arm: P(2, 4, 'fff', 'ttt', 'ttt', 'ttt', '.ss'),
  weapon: cleaver,
});

// ---------------------------------------------------------------------------
// Looks

const MEN: Partial<Record<UnitKey, FigureSpec[]>> = {
  worker: PIKENEERS,
  melee: TRIFLEMEN,
  ranged: ARBALESTS,
  ribald: RIBALD_CREW,
  siege: CART_CREW,
  sapper: PETARDIERS,
  cavalry: RIDERS,
};
/** How many different men a key draws (render/companyLook.ts deals them out). */
export const COIN_MEN: Partial<Record<UnitKey, number>> = Object.fromEntries(Object.entries(MEN).map(([k, v]) => [k, v!.length]));

/** The figure for a Company unit's look, or null when the look is an object (a gun) or not a man. */
export function coinDoll(k: UnitKey, variant: string): FigureSpec | null {
  if (k === 'caster') return TALLYMAN;
  if (k === 'captain') return CAPTAIN;
  if (k === 'lairbreaker') return LAIRBREAKER;
  const men = MEN[k];
  if (!men || variant.startsWith('gun')) return null;
  return men[(Number(variant.slice(1, 2)) || 0) % men.length];
}

/** The old single figures some callers still name (the codex and the gallery's doll row). */
export const COIN_DOLLS: Partial<Record<UnitKey, FigureSpec>> = { worker: PIKENEERS[0], melee: TRIFLEMEN[0], ranged: ARBALESTS[0], ribald: RIBALD_CREW[0], caster: TALLYMAN, sapper: PETARDIERS[0], cavalry: RIDERS[0], lairbreaker: LAIRBREAKER, captain: CAPTAIN };

// ---------------------------------------------------------------------------
// Frames drawn here: the prone, the Ribald Gun, the Powder Cart

const SETS: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];
type Dir = 'down' | 'up' | 'right' | 'left';
const DIR8: Dir[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];
const INK = 0x171717;

/**
 * A man pinned flat: on his belly behind his weapon, his hat up and his face to the foe. In profile he lies along
 * the ground with his head raised at the front; head-on his hat and shoulders are in front and his back and boots
 * run away up the screen; from behind it's boot soles, back and sash, and the hat beyond. `crawl` shifts a knee.
 */
function prone(s: FigureSpec, view: View, crawl: number): Pix {
  const d = new Doll(24, 24);
  const m = s.mats,
    cx = 12,
    foot = 22;
  if (view === 'side') {
    // boots at the back, legs, the coat and sash, elbows planted; the head raised at the front
    d.put(P(0, 2, crawl ? '.bb...cccttcc...' : '......cccttcc...', crawl ? '..llllcccccttcc.' : '.bllllcccccttcc.', 'bb.llllbbbbbccss'), cx - 9, foot, m, 1);
    d.put(s.head.side, cx + 5, foot - 2, m, 5);
    // the weapon laid out in front of him
    d.put(P(0, 0, 'dddwwwwww'), cx + 4, foot - 1, m, 6);
  } else if (view === 'down') {
    // seen from the front: his back and legs run away up the screen above the hat, his elbows planted wide either
    // side of it and the muzzle beside his cheek toward us (drawn tall, he read as a head on its own)
    d.put(P(5, 7, crawl ? '..bb....bb' : '...bb..bb.', '...ll..ll.', '...bbbbbb.', '..cttcccc.', '..ccttccc.', '..ccccttc.', '.cccccccct', '.ccccccccc'), cx, foot - 5, m, 1);
    d.put(P(0, 2, 'cc.', 'cq.', '.ss'), cx - 7, foot, m, 4);
    d.put(P(2, 2, '.cc', '.qc', 'ss.'), cx + 7, foot, m, 4);
    d.put(s.head.down, cx, foot, m, 5);
    d.put(P(0, 3, 'd', 'd', 'w', 'w'), cx + 4, foot + 1, m, 6);
  } else {
    // from behind: the hat beyond, the back with the sash, the belt, legs and boot soles nearest
    d.put(s.head.up, cx, foot - 5, m, 1);
    d.put(P(0, 0, 'w', 'w', 'w'), cx + 4, foot - 10, m, 2);
    d.put(P(6, 0, 'ss.cccccc.ss', '.scccccttcs.', '...ccttccc..', '...bbbbbbb..', '...ll..ll...', crawl ? '..bb...bb...' : '...bb..bb...'), cx, foot - 5, m, 3);
  }
  return d.render({ volume: true });
}

/** Every frame of a man pinned: prone, a crawl as he moves, and the same shape going still as he dies. */
export function proneFrames(s: FigureSpec, team: number): MWFrames {
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const view: View = D === 'left' || D === 'right' ? 'side' : D;
    const fx = (p: Pix) => teamed(D === 'left' ? flipX(p) : p, team);
    const still = fx(prone(s, view, 0)),
      crawl = fx(prone(s, view, 1));
    frames.push([still, still, crawl, still, crawl, still, still, still, still, tint(still, 0.92, 14), tint(still, 0.85), tint(still, 0.78)]);
  }
  return { frames, w: 24, h: 24, ax: 12, ay: 22, sets: SETS.map((x) => ({ ...x })) };
}

// --- the objects the teams crew

const WOOD = [0x2a2018, 0x40322a, 0x58463a, 0x705a48, 0x86705a];
const IRON = [0x1c2024, 0x2e3438, 0x464e54, 0x646c72, 0x8a9296];
const FLASH = [0xd09a40, 0xf0c060, 0xfff0c0];

/** A spoked wheel side-on; `sx` narrows it for the three-quarter views, `turn` steps the spokes. */
function wheel(p: Pix, cx: number, cy: number, r: number, turn: number, sx = 1) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r * sx); x <= Math.ceil(cx + r * sx); x++) {
      const d = Math.hypot((x - cx) / sx, y - cy);
      if (d > r + 0.3) continue;
      if (d > r - 1.2) p.set(x, y, x + y < cx + cy ? WOOD[4] : WOOD[2]);
      else if (d < 1.4) p.set(x, y, IRON[3]);
      else {
        const a = Math.atan2(y - cy, (x - cx) / sx) + (turn ? Math.PI / 6 : 0);
        const k = (((a / (Math.PI / 3)) % 1) + 1) % 1;
        p.set(x, y, k < 0.2 || k > 0.8 ? WOOD[3] : 0x1e1812);
      }
    }
}

/** Lay `src` over `dst` at (dx, dy). */
const over = (dst: Pix, src: Pix, dx: number, dy: number) => dst.blit(src, dx, dy);

/** What a gun's crewman is doing: walking, his attack's beat, raising his match at rest, or gone (the wreck). */
type Crew = 'walk' | 'attack' | 'raise' | 'none';
/** A crewman (raw, untinted) to stand by his gun. */
const crewman = (s: FigureSpec, view: View, act: Crew, i: number, turn?: 'down' | 'up') =>
  act === 'none' ? new Pix(CELL, CELL) : act === 'walk' ? figure(s, view, act, i, undefined, turn ? { turn } : undefined) : s.strike!(view, act === 'raise' ? 0 : i, turn);

/**
 * The Ribald Gun: a little two-wheeled cart, a mantlet of planks in the side's paint across its front with iron
 * spikes, and a rack of small barrels (five, in two tiers) poking through it; the gunner stands at the trail with
 * his linstock. Its volley runs barrel by barrel: two flashes, three more, then the smoke. Facing right.
 */
function ribaldSide(turn: number, fire: number, tq: number, act: Crew, i: number): Pix {
  const p = new Pix(32, 32);
  const ax = 15,
    ay = 24;
  // (the gunner turned toward the camera or away with the cart: toward on both, SE and NE were one drawing)
  const man = crewman(CART_CREW[0], 'side', act, i, tq > 0 ? 'down' : tq < 0 ? 'up' : undefined);
  over(p, man, -5, 30 - 22);
  const q = new Pix(32, 32);
  if (tq) wheel(q, ax + 5, ay, 5, turn, 0.5);
  // the trail and its handles back to the gunner
  q.line(ax - 3, ay - 2, 5, ay + 4, WOOD[2]);
  q.line(ax - 3, ay - 1, 5, ay + 5, WOOD[1]);
  // the bed
  q.rect(ax - 5, ay - 5, 12, 3, WOOD[2]);
  q.rect(ax - 5, ay - 5, 12, 1, WOOD[3]);
  // the barrels: two tiers of iron tubes, lit along the top
  for (let tier = 0; tier < 2; tier++)
    for (let x = ax - 4; x < ax + 9; x++) {
      const y = ay - 7 - tier * 2;
      q.set(x, y, IRON[3 - tier]);
      q.set(x, y + 1, IRON[1]);
    }
  for (const bx of [ax - 2, ax + 3]) q.rect(bx, ay - 10, 1, 6, IRON[0]);
  // the mantlet: planks in the side's paint (lit, mid, shaded), a bare top board, seams, spikes forward
  q.rect(ax + 8, ay - 14, 3, 13, WOOD[3]);
  q.rect(ax + 8, ay - 14, 1, 13, WOOD[4]);
  q.rect(ax + 8, ay - 13, 3, 11, R.team[2]);
  q.rect(ax + 8, ay - 13, 1, 11, R.team[3]);
  q.rect(ax + 10, ay - 13, 1, 11, R.team[1]);
  for (const sy of [ay - 9, ay - 5]) q.rect(ax + 8, sy, 3, 1, R.team[0]);
  q.set(ax + 9, ay - 12, BRASS[2]);
  for (const sy of [ay - 13, ay - 6]) q.line(ax + 11, sy, ax + 13, sy - 1, IRON[4]);
  for (const sx of [ax + 8, ax + 10]) q.line(sx, ay - 15, sx + 2, ay - 18, IRON[3]);
  wheel(q, ax, ay + 1, 6, turn, tq ? 0.55 : 1);
  q.outline(INK);
  over(p, q, 0, 0);
  // the volley: muzzles past the mantlet flash in turn, then the smoke rolls forward
  const mx = ax + 12;
  if (fire === 1) {
    for (const y of [ay - 9, ay - 7]) {
      p.set(mx, y, FLASH[1]);
      p.set(mx + 1, y, FLASH[2]);
      p.set(mx + 2, y, FLASH[0]);
    }
    p.set(mx + 1, ay - 8, FLASH[0]);
  } else if (fire === 2) {
    for (const [x, y, r] of [[mx + 2, ay - 9, 2.5], [mx + 4, ay - 7, 2], [mx + 1, ay - 11, 1.6]] as const) p.ellipse(x, y, r, r * 0.8, SMOKE[2]);
    p.ellipse(mx + 3, ay - 10, 1.5, 1, SMOKE[3]);
    p.set(mx, ay - 7, FLASH[1]);
  } else if (fire === 3) {
    for (const [x, y, r] of [[mx + 4, ay - 11, 3], [mx + 7, ay - 9, 2.5]] as const) p.ellipse(x, y, r, r * 0.8, SMOKE[1]);
    p.ellipse(mx + 3, ay - 12, 1.6, 1, SMOKE[3]);
  }
  return p;
}

/** Head-on: the painted mantlet with the muzzles through it, both wheels, the gunner's head over the top. */
function ribaldFront(turn: number, fire: number, act: Crew, i: number): Pix {
  const p = new Pix(32, 32);
  const cx = 16,
    ay = 25;
  over(p, crewman(CART_CREW[0], 'down', act, i), 4, 1);
  const q = new Pix(32, 32);
  for (const wx of [5, 25]) {
    q.rect(wx, ay - 6, 3, 12, WOOD[2]);
    q.rect(wx, ay - 6, 1, 12, WOOD[4]);
    q.set(wx + 1, ay + (turn ? 2 : -2), WOOD[4]);
  }
  q.rect(8, ay - 1, 17, 2, WOOD[1]);
  // the mantlet: two painted leaves of the side's colour either side of a bare centre plank with the coin on it
  // (a solid painted board was a red cabinet; two thin bands were nobody's at 1×)
  q.rect(9, ay - 13, 15, 12, WOOD[3]);
  q.rect(9, ay - 13, 15, 1, WOOD[4]);
  for (const x of [9, 18]) {
    q.rect(x, ay - 13, 6, 12, R.team[2]);
    q.rect(x, ay - 13, 6, 1, R.team[3]);
    q.rect(x, ay - 13, 1, 12, R.team[3]);
    // plank seams, and the iron straps across: boards with paint on, not a painted box
    for (const sx of [x + 2, x + 5]) q.rect(sx, ay - 12, 1, 11, R.team[0]);
  }
  q.rect(15, ay - 12, 1, 11, WOOD[2]);
  for (const sy of [ay - 10, ay - 3]) q.rect(9, sy, 15, 1, IRON[2]);
  q.rect(cx - 1, ay - 12, 2, 2, BRASS[2]);
  q.set(cx - 1, ay - 12, BRASS[3]);
  // the muzzles through it, two tiers
  for (const [x, y] of [[11, ay - 8], [13, ay - 8], [17, ay - 8], [19, ay - 8], [21, ay - 8], [12, ay - 5], [16, ay - 5], [20, ay - 5]]) {
    q.set(x, y, IRON[3]);
    q.set(x, y + 1, INK);
  }
  // spikes over the top: a row of iron points, the cart's crown (a pixel each, the mantlet was a box like any cart's)
  for (const x of [10, 13, 16, 19, 22]) {
    q.rect(x, ay - 16, 1, 3, IRON[3]);
    q.set(x, ay - 17, IRON[4]);
  }
  q.outline(INK);
  over(p, q, 0, 0);
  if (fire === 1) for (const x of [11, 17, 21]) p.ellipse(x, ay - 7, 1.2, 1.2, FLASH[2]);
  else if (fire === 2) {
    for (const x of [13, 19]) p.ellipse(x, ay - 7, 1.2, 1.2, FLASH[2]);
    p.ellipse(16, ay - 17, 4, 2, SMOKE[2]);
  } else if (fire === 3) p.ellipse(16, ay - 19, 5, 2.5, SMOKE[1]);
  return p;
}

/** From behind: the gunner nearest, the barrels' breeches over the bed, the mantlet's plain back. */
function ribaldBack(turn: number, fire: number, act: Crew, i: number): Pix {
  const p = new Pix(32, 32);
  const ay = 22;
  const q = new Pix(32, 32);
  for (const wx of [5, 25]) {
    q.rect(wx, ay - 6, 3, 12, WOOD[2]);
    q.rect(wx + 2, ay - 6, 1, 12, WOOD[4]);
    q.set(wx + 1, ay + (turn ? 2 : -2), WOOD[4]);
  }
  q.rect(9, ay - 14, 15, 7, WOOD[2]);
  q.rect(9, ay - 14, 15, 1, WOOD[3]);
  // the paint lapped over the mantlet's top board and down its edges, its spikes beyond
  for (const x of [10, 13, 16, 19, 22]) q.rect(x, ay - 18, 1, 3, IRON[2]);
  q.rect(9, ay - 15, 15, 1, R.team[3]);
  for (const x of [9, 22]) q.rect(x, ay - 14, 2, 7, R.team[1]);
  for (let x = 10; x < 23; x += 2) {
    q.set(x, ay - 7, IRON[3]);
    q.set(x, ay - 6, IRON[1]);
  }
  q.rect(8, ay - 5, 17, 3, WOOD[2]);
  q.rect(8, ay - 5, 17, 1, WOOD[3]);
  q.outline(INK);
  over(p, q, 0, 0);
  if (fire >= 2) p.ellipse(16, ay - 18, 5, 2.5, SMOKE[fire === 2 ? 2 : 1]);
  over(p, crewman(CART_CREW[0], 'up', act, i), 4, 30 - 22);
  return p;
}

/** Every frame of the Ribald Gun and its gunner: the volley runs barrel by barrel and kicks the cart back. */
export function ribaldFrames(team: number): MWFrames {
  return gunTeam(
    team,
    (view, dir, turn, fire, kick, act, i) => {
      const tq = dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0;
      const p = view === 'side' ? ribaldSide(turn, fire, tq, act, i) : view === 'down' ? ribaldFront(turn, fire, act, i) : ribaldBack(turn, fire, act, i);
      return kick ? nudge(p, view === 'side' ? -kick : 0, view === 'down' ? -kick : view === 'up' ? kick : 0) : p;
    },
    [0, 1, 2, 3],
    [0, 1, 1, 0],
    [1, 2, 2, 3],
  );
}

/**
 * The Powder Cart's gun: a bronze piece on a two-wheeled carriage, the side's band on its cheeks, a keg on the
 * trail; its layer stands at the breech with his linstock. `set`: unlimbered, the trail's spade dug in and the
 * layer kneeling to the sights; on the move, he walks at the trail. Facing right.
 */
function gunSide(turn: number, recoil: number, fire: number, tq: number, set: boolean, act: Crew, i: number): Pix {
  const p = new Pix(32, 32);
  const ax = 15 - recoil,
    ay = 22;
  // (the gunner turned toward the camera or away with the cart: toward on both, SE and NE were one drawing)
  const man = crewman(CART_CREW[0], 'side', act, i, tq > 0 ? 'down' : tq < 0 ? 'up' : undefined);
  if (!set) over(p, man, -7, 30 - 22);
  const q = new Pix(32, 32);
  if (tq) wheel(q, ax + 4, ay, 6, turn, 0.5);
  // the trail to the ground, its spade dug in when set
  q.line(ax - 2, ay - 1, 3, ay + 6, WOOD[2]);
  q.line(ax - 2, ay, 3, ay + 7, WOOD[1]);
  if (set) {
    q.rect(1, ay + 6, 3, 2, IRON[2]);
    q.set(1, ay + 8, IRON[1]);
  }
  // the powder chest on the trail, in the side's paint with an iron strap
  q.rect(4, ay + 1, 5, 4, R.team[1]);
  q.rect(4, ay + 1, 5, 1, R.team[3]);
  q.rect(4, ay + 2, 1, 3, R.team[2]);
  q.rect(4, ay + 3, 5, 1, IRON[2]);
  // cheek with a team band
  q.rect(ax - 6, ay - 6, 13, 5, WOOD[3]);
  q.rect(ax - 6, ay - 6, 13, 1, WOOD[4]);
  q.rect(ax - 6, ay - 5, 13, 4, R.team[2]);
  q.rect(ax - 6, ay - 5, 13, 1, R.team[3]);
  q.rect(ax - 6, ay - 2, 13, 1, R.team[1]);
  // the barrel: bronze tapering to the muzzle, rings at the reinforce and the muzzle, a knob at the breech
  for (let k = 0; k < 18; k++) {
    const x = ax - 6 + k;
    const t = k < 5 ? 5 : k < 12 ? 4 : 3;
    const y0 = ay - 11 - (k > 9 ? 1 : 0);
    for (let j = 0; j < t; j++) q.set(x, y0 + j, j === 0 ? BRONZE[3] : j === t - 1 ? BRONZE[0] : j === 1 ? BRONZE[2] : BRONZE[1]);
  }
  q.rect(ax - 8, ay - 10, 2, 3, BRONZE[1]);
  q.rect(ax + 11, ay - 13, 1, 5, BRONZE[3]);
  q.rect(ax + 4, ay - 12, 1, 5, BRONZE[3]);
  wheel(q, ax, ay + 2, 7, turn, tq ? 0.55 : 1);
  q.outline(INK);
  over(p, q, 0, 0);
  if (set) over(p, man, -6, 30 - 22);
  if (fire === 1) {
    p.rect(ax + 13, ay - 13, 4, 4, FLASH[1]);
    p.rect(ax + 14, ay - 12, 2, 2, FLASH[2]);
    p.set(ax + 17, ay - 12, FLASH[0]);
    p.set(ax + 14, ay - 14, FLASH[0]);
    p.set(ax + 14, ay - 9, FLASH[0]);
  } else if (fire === 2) {
    p.ellipse(ax + 16, ay - 13, 4, 3, SMOKE[2]);
    p.ellipse(ax + 14, ay - 15, 2, 1.2, SMOKE[3]);
    p.ellipse(ax + 19, ay - 11, 2, 1.5, SMOKE[1]);
  }
  return p;
}

function gunFront(turn: number, recoil: number, fire: number, set: boolean, act: Crew, i: number): Pix {
  const p = new Pix(32, 32);
  const cx = 16,
    ay = 22 + recoil;
  over(p, crewman(CART_CREW[0], 'down', act, i), 4, 0);
  const q = new Pix(32, 32);
  for (const wx of [6, 24]) {
    q.rect(wx, ay - 6, 3, 14, WOOD[2]);
    q.rect(wx, ay - 6, 1, 14, WOOD[4]);
    q.set(wx + 1, ay + (turn ? 1 : -1), WOOD[4]);
  }
  q.rect(9, ay - 1, 15, 2, WOOD[1]);
  q.rect(10, ay - 5, 13, 4, R.team[2]);
  q.rect(10, ay - 5, 13, 1, R.team[3]);
  q.rect(10, ay - 2, 13, 1, R.team[1]);
  q.ellipse(cx, ay - 8, 4, 4, BRONZE[1]);
  q.ellipse(cx - 1, ay - 9, 3, 3, BRONZE[3]);
  q.ellipse(cx, ay - 8, 2, 2, INK);
  q.outline(INK);
  over(p, q, 0, 0);
  if (fire === 1) p.ellipse(cx, ay - 8, 2.5, 2.5, FLASH[2]);
  else if (fire === 2) p.ellipse(cx, ay - 12, 4, 2.5, SMOKE[2]);
  return p;
}

function gunBack(turn: number, recoil: number, fire: number, set: boolean, act: Crew, i: number): Pix {
  const p = new Pix(32, 32);
  const ay = 19 - recoil;
  const q = new Pix(32, 32);
  for (const wx of [6, 24]) {
    q.rect(wx, ay - 6, 3, 14, WOOD[2]);
    q.rect(wx + 2, ay - 6, 1, 14, WOOD[4]);
    q.set(wx + 1, ay + (turn ? 1 : -1), WOOD[4]);
  }
  q.rect(10, ay - 1, 13, 2, WOOD[1]);
  q.rect(14, ay, 4, 9, WOOD[3]);
  q.rect(14, ay, 1, 9, WOOD[4]);
  if (set) q.rect(14, ay + 9, 4, 2, IRON[2]);
  q.rect(10, ay - 5, 13, 4, R.team[2]);
  q.rect(10, ay - 5, 13, 1, R.team[3]);
  q.rect(10, ay - 2, 13, 1, R.team[1]);
  q.ellipse(16, ay - 7, 4, 3, BRONZE[2]);
  q.set(16, ay - 9, BRONZE[3]);
  q.outline(INK);
  over(p, q, 0, 0);
  if (fire === 2) p.ellipse(16, ay - 14, 4, 2.5, SMOKE[2]);
  over(p, crewman(CART_CREW[0], 'up', act, i), set ? -2 : 4, 30 - 22);
  return p;
}

/** Every frame of the Powder Cart's gun and its layer, limbered or set up. */
export function powderGunFrames(team: number, set: boolean): MWFrames {
  return gunTeam(
    team,
    (view, dir, turn, fire, recoil, act, i) => {
      const tq = dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0;
      return view === 'side' ? gunSide(turn, recoil, fire, tq, set, act, i) : view === 'down' ? gunFront(turn, recoil, fire, set, act, i) : gunBack(turn, recoil, fire, set, act, i);
    },
    [0, 1, 2, 0],
    [0, 1, 1, 0],
    [1, 2, 3, 0],
  );
}

/** A whole frame moved (a gun's kick). */
function nudge(p: Pix, dx: number, dy: number): Pix {
  const q = new Pix(p.w, p.h);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.px[y * p.w + x]) q.set(x + dx, y + dy, p.px[y * p.w + x]);
  return q;
}

/** The powder going up: a ragged fire in a roll of smoke puffs, splinters flung off it (one round puff was a coin). */
function burst(p: Pix, cx: number, cy: number): Pix {
  const q = p.clone();
  for (const [x, y, r, c] of [[-4, 0, 3, 0], [3, -1, 3.5, 0], [0, -5, 3, 1], [-2, 2, 2.6, 1], [5, 3, 2, 1], [-6, -3, 1.8, 2]] as const) q.ellipse(cx + x, cy + y, r, r * 0.8, SMOKE[c]);
  q.ellipse(cx, cy, 3, 2.2, FIRE[1]);
  for (const [x, y] of [[-1, -3], [1, -4], [2, -2], [-3, -1], [3, 1]]) q.set(cx + x, cy + y, FIRE[2]);
  q.ellipse(cx, cy, 1.5, 1, FIRE[3]);
  for (const [x, y] of [[-9, -7], [8, -8], [10, -2], [-10, 1], [6, -11]]) q.set(cx + x, cy + y, WOOD[3]);
  return q;
}

const GUN_SETS: FrameSet[] = [
  { action: 'idle', n: 4 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];

/**
 * A crewed gun's frames from its drawing, facing right (`draw`: the view, the facing, a wheel's turn, the shot's
 * stage, the kick, what the gunner does): its idle, the gunner lifting his match to blow on it; the walk; the
 * shot; and its death: the powder goes up under it, then the wreck, the carriage flattened and the gunner thrown
 * down beside it, smoking, then cold (tinted where it stood, a dead gun read as a live one in shadow).
 */
function gunTeam(team: number, draw: (view: View, dir: number, turn: number, fire: number, kick: number, act: Crew, i: number) => Pix, fires: number[], kicks: number[], beats: number[]): MWFrames {
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const view: View = D === 'left' || D === 'right' ? 'side' : D;
    const fx = (p: Pix) => teamed(D === 'left' ? flipX(p) : p, team);
    const at = (turn: number, fire: number, kick: number, act: Crew, i: number) => draw(view, dir, turn, fire, kick, act, i);
    const rest = at(0, 0, 0, 'walk', 0),
      raise = at(0, 0, 0, 'raise', 0);
    const row: Pix[] = [rest, rest, raise, raise];
    for (let i = 0; i < 4; i++) row.push(at(i % 2, 0, 0, 'walk', i));
    for (let i = 0; i < 4; i++) row.push(at(0, fires[i], kicks[i], 'attack', beats[i]));
    const wreck = downed(at(0, 0, 0, 'none', 0), false);
    over(wreck, fallen(crewman(CART_CREW[0], view === 'up' ? 'up' : 'side', 'walk', 0)), view === 'side' ? -9 : -6, 7);
    const smoking = wreck.clone();
    smoking.ellipse(17, 22, 2.5, 1.6, SMOKE[1]);
    smoking.ellipse(19, 19, 1.6, 1.2, SMOKE[2]);
    smoking.set(16, 25, FIRE[2]);
    const out = row.map(fx);
    out.push(tint(fx(burst(buckle(rest, 0.8), 16, 20)), 0.95, 8), fx(smoking), tint(fx(wreck), 0.8));
    frames.push(out);
  }
  return { frames, w: 32, h: 32, ax: 16, ay: 29, sets: GUN_SETS.map((x) => ({ ...x })) };
}

/**
 * ART-BIBLE production fix 2: a lit top edge on every man (his hat first), so a squad keeps its shape on swamp,
 * wasteland and volcanic ground. The first colour under the outline in each column is lifted toward the sky;
 * team colour is left at full value, and the fallen keep their colour.
 */
export function litHats(m: MWFrames, k = 0.36, keep?: Set<number>): MWFrames {
  let at = 0,
    die = 1e9;
  for (const st of m.sets) {
    if (st.action === 'die') die = at;
    at += st.n;
  }
  const lit = (p: Pix) => {
    const q = p.clone();
    for (let x = 0; x < p.w; x++) {
      let y = 0;
      while (y < p.h && !p.px[y * p.w + x]) y++;
      // past the outline to the first colour of the form
      y++;
      const v = y < p.h ? p.px[y * p.w + x] : 0;
      if (!v || (v & 0xfffff0) === 0xff00f0 || (v & 0xffffff) === INK || keep?.has(v & 0xffffff)) continue;
      const r = (v >> 16) & 255,
        g = (v >> 8) & 255,
        b = v & 255;
      // (team colour stays at full value: the red placeholder, or side 0's cyan once swapped)
      if ((r > 1.45 * g && r > 1.45 * b && r > 90) || Math.max(r, g, b) - Math.min(r, g, b) > 70) continue;
      const mix = (c: number, l: number) => Math.round(c + (l - c) * k);
      q.px[y * p.w + x] = 0x1000000 | (mix(r, 0xe0) << 16) | (mix(g, 0xd8) << 8) | mix(b, 0xc4);
    }
    // side 0's cyan that the sky's lift (mwUnits skylit) washed toward white on an edge goes back to a cyan the seat
    // recolour (mw.ts toTeamHue) takes, at the same value: washed, it escaped, and every other side's hats and crests
    // kept a pale blue rim that broke their one solid patch of colour. (No Company ramp sits at hue 155–196: steel,
    // even lifted, is under a tenth saturated.)
    for (let i = 0; i < q.px.length; i++) {
      const v = q.px[i];
      if (!v || v >>> 24 !== 1) continue;
      const r = (v >> 16) & 255,
        g = (v >> 8) & 255,
        b = v & 255;
      const mx = Math.max(r, g, b),
        mn = Math.min(r, g, b);
      if (mx <= 60 || mx - mn < 0.1 * mx) continue;
      const hue = mx === r ? (((g - b) / (mx - mn) + 6) % 6) * 60 : mx === g ? ((b - r) / (mx - mn) + 2) * 60 : ((r - g) / (mx - mn) + 4) * 60;
      if (hue >= 155 && hue < 196 && mx - mn < 0.3 * mx) q.px[i] = 0x1000000 | (Math.round(mx * 0.62) << 16) | (Math.round(mx * 0.96) << 8) | mx;
    }
    return q;
  };
  return { ...m, frames: m.frames.map((r) => r.map((p, i) => (i >= die ? p : lit(p)))) };
}


/**
 * A man getting up off his belly (a pinned man's suppression lifted): his standing idle sunk on bent knees, the
 * thighs folded out of sight, for the half second between prone and standing. Every frame but the falls is it.
 */
export function risingFrames(m: MWFrames): MWFrames {
  const fold = 3;
  const crouch = (p: Pix) => {
    const q = new Pix(p.w, p.h),
      knee = m.ay - 2;
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++) {
        const from = y >= knee ? y : y - fold;
        if (from >= 0) q.px[y * p.w + x] = p.px[from * p.w + x];
      }
    return q;
  };
  let at = 0,
    die = 1e9;
  for (const st of m.sets) {
    if (st.action === 'die') die = at;
    at += st.n;
  }
  return { ...m, frames: m.frames.map((r) => r.map((p, i) => (i >= die ? p : crouch(r[0])))) };
}

// --- the Spyglass Balloon

const CLOTH = [0x4e4636, 0x6c624c, 0x8e8468, 0xb0a686, 0xcec4a4];
const WICKER = [0x3a2a1a, 0x5a4228, 0x7a5c36, 0x9a7a48];

/**
 * The Spyglass Balloon, drawn at full size (it was a 16px grid doubled): an envelope sewn from eight gores of
 * canvas, one patched in the Company's ochre and one in the side's cloth, lit from the upper left, a team band round its
 * belly and a rope net down to the load ring; under it a wicker basket with sandbags hung off its sides and an
 * observer in a kettle hat, his brass spyglass turned the way the balloon is going. `sway` swings the envelope a
 * pixel over the basket and the glass a pixel up.
 */
/** `spin`: gores turned round by one each (a diagonal: 1 toward the camera, −1 away). */
function balloon(view: View, sway: number, spin = 0): Pix {
  const p = new Pix(36, 36);
  const cx = 18 + sway,
    cy = 11,
    rx = 11,
    ry = 10;
  const belly = rx * Math.sqrt(1 - (4 / ry) * (4 / ry));
  const half = (y: number) => (y <= cy + 4 ? rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) * ((y - cy) / ry))) : Math.max(2.5, belly * (1 - (y - cy - 4) / 9)));
  const at = (u: number) => ((Math.asin(Math.max(-1, Math.min(1, u))) / (Math.PI / 2) + 1) / 2) * 8;
  for (let y = 2; y <= 22; y++) {
    const w = half(y);
    for (let x = Math.ceil(cx - w); x <= Math.floor(cx + w); x++) {
      const u = (x - cx) / Math.max(w, 0.5);
      const g = at(u),
        gore = (Math.floor(g) + spin + 8) % 8;
      const seam = g % 1 < 0.14 && Math.abs(u) < 0.92;
      const ramp = gore === 2 ? OCH : gore === 5 ? R.team : CLOTH;
      // the light from the upper left, the shade under the belly
      const lit = -u * 0.55 - ((y - cy) / ry) * 0.6 + 0.35;
      let i = Math.max(0, Math.min(ramp.length - 1, Math.round(lit * (ramp.length - 1) + (ramp === CLOTH ? 1 : 0.6))));
      if (seam) i = Math.max(0, i - 2);
      p.set(x, y, ramp[i]);
    }
  }
  // the team band round its belly, lit on the left
  for (const [y, k] of [[12, 0], [13, 0], [14, 1]] as const) {
    const w = half(y);
    for (let x = Math.ceil(cx - w); x <= Math.floor(cx + w); x++) {
      const u = (x - cx) / w;
      p.set(x, y, R.team[u < -0.3 ? 3 - k : u > 0.45 ? 1 : 2 - k]);
    }
  }
  // the net: rope lines from the band down to the ring
  for (const dx of [-7, -3, 3, 7]) p.line(cx + dx, 15, cx + Math.sign(dx) * 2, 21, LTH[1]);
  p.rect(cx - 3, 22, 7, 1, LTH[2]);
  // the shrouds to the basket's corners, the basket swinging under the envelope
  const bx = 18;
  p.line(cx - 3, 22, bx - 5, 26, LTH[0]);
  p.line(cx + 3, 22, bx + 5, 26, LTH[0]);
  // the observer over the rim, his kettle hat, his spyglass
  const away = view === 'up' || spin < 0;
  p.rect(bx - 2, 24, 3, 2, away ? DRB[1] : 0xb08868);
  if (!away) p.set(bx - 2, 24, 0xc8a080);
  p.rect(bx - 3, 23, 5, 1, STL[2]);
  p.rect(bx - 2, 22, 3, 1, STL[3]);
  if (view === 'side') {
    p.line(bx + 1, 24 - sway, bx + 6, 23 - sway, BRASS[2]);
    p.set(bx + 6, 23 - sway, BRASS[3]);
  } else if (view === 'down') {
    p.rect(bx + 1, 25, 2, 2, BRASS[2]);
    p.set(bx + 1, 25, BRASS[3]);
  }
  // the basket: woven wicker, a lit rim, sandbags off its sides
  for (let y = 26; y <= 30; y++) for (let x = bx - 5; x <= bx + 5; x++) p.set(x, y, WICKER[((x + y) & 1) + (x < bx ? 1 : 0)]);
  p.rect(bx - 5, 26, 11, 1, WICKER[3]);
  p.rect(bx - 5, 30, 11, 1, WICKER[0]);
  for (const sx of [-7, 6]) {
    p.rect(bx + sx, 27, 2, 3, DRB[1]);
    p.set(bx + sx, 27, DRB[3]);
  }
  // a team streamer off the basket's corner, back from the heading
  if (view === 'side') {
    p.line(bx - 6, 26, bx - 9, 25 + sway, R.team[2]);
    p.set(bx - 9, 25 + sway, R.team[1]);
  }
  p.outline(INK);
  return p;
}

/** Every frame of the Spyglass Balloon: it hangs and sways, and comes down deflated. */
export function balloonFrames(team: number): MWFrames {
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const view: View = D === 'left' || D === 'right' ? 'side' : D;
    const fx = (p: Pix) => teamed(D === 'left' ? flipX(p) : p, team);
    // the diagonals: the envelope's gores turned a step round and the observer toward the camera or away (round, a
    // balloon's profile served SE, E and NE alike)
    const spin = dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0;
    const a = fx(balloon(view, 0, spin)),
      b = fx(balloon(view, 1, spin)),
      c = fx(balloon(view, -1, spin));
    // (between, the envelope tips over and goes down: struck, then lying, and its fall was one frame)
    frames.push([a, a, b, a, c, a, b, a, c, tint(a, 0.92, 14), tint(topple(a, 28, D === 'left' ? -35 : 35), 0.9), tint(downed(a, false), 0.85)]);
  }
  return { frames, w: 36, h: 36, ax: 18, ay: 28, sets: SETS.map((x) => ({ ...x })) };
}
