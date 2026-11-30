/**
 * Unit figures drawn with the paper-doll kit at 28px, MiniWorld style, with heroic proportions:
 * an 8px head on a broad 8-row torso and 7-row legs, about three heads tall.
 * Views: down (front), up (back), side (facing right; left is mirrored).
 */
import { Doll, R, legs, part, type Build, type Mats, type Part, type View } from './doll';
import type { Pix } from './Pix';

export type Act = 'walk' | 'attack';

export interface FigureSpec {
  mats: Mats;
  /** Heads are anchored at the chin: the anchor row sits just above the torso (beards hang below). */
  head: Record<View, Part>;
  /** 8 rows, anchored at the top centre. */
  torso: Record<View, Part>;
  /** The weapon arm, anchored at the hand. */
  arm: Part;
  /** Front-view hand column, relative to the cell centre (default −5). */
  handX?: number;
  /** Weapon in three poses: raised, mid-swing, struck; anchored at the grip. */
  weapon?: [Part, Part, Part];
  /** Off-hand gear (shield), front view and side view, anchored at the top centre. */
  shield?: { front: Part; side: Part };
  build?: Build;
  /** Short legs: a stocky, low figure. */
  squat?: boolean;
  /** Long robe: legs hidden, hem drawn instead (anchored at the bottom centre, on the foot line). */
  robe?: Part;
  /**
   * Ridden beast: per-view parts with two walk poses; the rider sits on its back, its waist `seat`
   * rows above the infantry waist line. `fore` is drawn over the rider's lap (the head, seen from the front).
   */
  mount?: { down: [Part, Part]; up: [Part, Part]; side: [Part, Part]; fore?: Partial<Record<View, Part>>; seat: number };
  /** Load on the back when hauling (workers). */
  carry?: { gold: Part; lumber: Part };
}

/** Infantry cell. */
export const CELL = 28;
/** Mounted units get a bigger cell so the beast (and the rider on it) towers over infantry. */
export const MOUNT_CELL = 40;

/** Feet land two rows above the bottom: row 26 of a 28×28 frame, row 38 of a mounted 40×40 one. */
export function figure(s: FigureSpec, view: View, act: Act, frame: number, carry?: 'gold' | 'lumber' | 'oil'): Pix {
  const mounted = !!s.mount;
  const size = mounted ? MOUNT_CELL : CELL;
  const d = new Doll(size, size);
  const m = s.mats;
  const bob = act === 'walk' && frame % 2 === 1 ? 1 : 0;
  const cx = size / 2;
  const foot = size - 2;
  const legY = foot - (s.squat ? 4 : 6);
  // the rider's waist rests on the mount's back
  const waist = mounted ? MOUNT_CELL - 6 - s.mount!.seat : legY - 1;
  const torsoY = waist - 7 + bob;
  const neck = torsoY - 1;
  if (mounted) d.put(s.mount![view][act === 'walk' ? frame % 2 : 0], cx, size - 1, m, 0);
  const swing = act === 'attack' ? Math.min(2, frame) : -1;
  const weapon = s.weapon?.[swing < 0 ? 0 : swing];
  const hx = s.handX ?? -5;
  // weapon hand: front view on the viewer's left, back view mirrored, side view at the chest
  const handF = { x: cx + hx, y: torsoY + 6 };
  const handB = { x: cx - 1 - hx, y: torsoY + 6 };
  const handS = { x: cx + 4, y: torsoY + 6 };
  const load = carry && s.carry ? (carry === 'lumber' ? s.carry.lumber : s.carry.gold) : null;

  // back-most first
  if (view === 'up' && s.weapon) d.put(s.weapon[0], handB.x, handB.y, m, 0);
  if (view === 'down' && load) d.put(load, cx + 4, torsoY - 3, m, 0.5);
  // the kite shield hangs on the far arm, peeking out behind the back
  if (view === 'side' && s.shield) d.put(s.shield.side, cx - 4, torsoY + 1, m, 0);
  if (mounted) {
    /* legs hidden by the mount */
  } else if (s.robe) d.put(s.robe, cx, foot, m, 1);
  else d.put(legs(view, act === 'walk' ? frame : 0, s.build, s.squat), cx, legY, m, 1);
  d.put(s.torso[view], cx, torsoY, m, 2);
  const fore = s.mount?.fore?.[view];
  if (fore) d.put(fore, cx, size - 1, m, 2.5);
  if (view === 'down') {
    d.put(s.arm, handF.x, handF.y, m, 3);
    if (weapon) d.put(weapon, handF.x, handF.y, m, 4);
    if (s.shield) d.put(s.shield.front, cx - 1 - hx + 1, torsoY + 1, m, 4);
  } else if (view === 'up') {
    if (s.shield) d.put(s.shield.front, cx + hx - 1, torsoY + 1, m, 4);
  }
  // in profile the weapon arm swings in front of the face when striking, but rests behind it
  // (so a bow string or haft never hides the face); the rest pose is drawn blade-outward for the
  // front view, so it is mirrored here to face forward
  const front = swing >= 0;
  if (view === 'side') {
    d.put(reach(s.arm), handS.x, handS.y, m, front ? 6 : 4.4);
    if (weapon) d.put(weapon, handS.x, handS.y, m, front ? 7 : 4.6, !front);
  }
  d.put(s.head[view], cx, neck, m, 5);
  if (load && view === 'up') d.put(load, cx + 1, torsoY + 1, m, 8);
  if (load && view === 'side') d.put(load, cx - 4, torsoY + 1, m, 8);
  return d.render({ volume: true });
}

/** The weapon arm in profile: the 7-row hanging arm bent forward at the elbow, still anchored at the hand. */
const reachCache = new WeakMap<Part, Part>();
function reach(arm: Part): Part {
  let r = reachCache.get(arm);
  if (!r) {
    const shift = [0, 0, 0, 1, 1, 2, 2];
    const rows = arm.rows.map((row, j) => '.'.repeat(shift[j] ?? 2) + row + '.'.repeat(2 - (shift[j] ?? 2)));
    r = part(arm.ax + 2, arm.ay, ...rows);
    reachCache.set(arm, r);
  }
  return r;
}

/** A part with its anchor at (ax, ay); alias kept short for the tables below. */
const P = part;

// ---------------------------------------------------------------------------
// Weapons and tools, anchored at the grip: raised (idle/walk), mid-swing, struck

const sword: [Part, Part, Part] = [
  P(1, 8, '.w.', '.w.', '.w.', '.w.', '.w.', '.w.', '.w.', 'ggg', '.d.', '.g.'),
  P(1, 6, '.......w', '......w.', '.....w..', '....w...', '.g.w....', '..g.....', '.d.g....', 'g.......'),
  P(0, 1, '.g.......', 'dgwwwwwww', '.g.......'),
];
/** A single-bit bearded war axe: the blade faces outward, clear of the head. */
const axe: [Part, Part, Part] = [
  P(6, 13, '......w.', 'w.....d.', 'ww...wd.', 'wwwwwwdw', 'wwwwwwdw', 'wwwwwwdw', 'ww...wd.', 'w.....d.', '......d.', '......d.', '......d.', '......d.', '......d.', '......d.', '......d.'),
  P(1, 7, '....www...', '...wwwww..', '..wwwwwww.', '...wwdwww.', '....dwww..', '...d.ww...', '..d.......', '.d........', 'd.........'),
  P(1, 1, '.......w..w', 'ddddddddddd', '.......wwww', '.......wwww', '........www', '.........ww'),
];
const spear: [Part, Part, Part] = [
  P(1, 17, '.w.', 'www', 'www', '.w.', '.t.', '.t.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.'),
  P(3, 6, '.........w', '........ww', '.......ww.', '......tt..', '.....d....', '....d.....', '...d......', '..d.......', '.d........', 'd.........'),
  P(6, 1, '............ww.', 'ddddddddddtwwww', '............ww.'),
];
/**
 * A longbow taller than its archer (24 rows), in profile facing right: wood bowed forward, string
 * behind. `pull` draws the string back to the chest; `arrow` nocks one. The rest pose is mirrored so
 * the wood faces outward in the front view (profile views mirror it back).
 */
function longbow(pull: boolean, arrow: boolean, mirror = false): Part {
  const rows: string[] = [];
  for (let r = 0; r < 24; r++) {
    const e = Math.min(r, 23 - r);
    const b = e === 0 ? 2 : e === 1 ? 3 : e <= 3 ? 4 : 5;
    const st = pull ? Math.round((Math.abs(r - 12) / 12) * 2) : 2;
    const row = Array(9).fill('.');
    if (e > 0) row[st] = 'c';
    row[b] = 'd';
    if (arrow && r === 12) for (let i = st + 1; i < 9; i++) if (row[i] === '.') row[i] = 'w';
    rows.push(mirror ? row.reverse().join('') : row.join(''));
  }
  return P(mirror ? 3 : 5, 15, ...rows);
}
const bow: [Part, Part, Part] = [longbow(false, false, true), longbow(true, true), longbow(false, false)];
/** A tall staff topped with a 3-wide, 4-row `top`. */
const staff = (top: [string, string, string, string]): [Part, Part, Part] => [
  P(1, 17, ...top, '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.'),
  P(1, 7, ...top.map((r) => '....' + r), '.....d.', '....d..', '....d..', '...d...', '..d....', '.d.....', '.d.....'),
  P(4, 2, '...........' + top[0], '...........' + top[1], 'ddddddddddd' + top[2], '...........' + top[3]),
];
/** A miner's pick held upright, its curved head at shoulder height. */
const pick: [Part, Part, Part] = [
  P(3, 9, '.wwwww.', 'w..d..w', '...d...', '...d...', '...d...', '...d...', '...d...', '...d...', '...d...', '...d...', '...d...'),
  P(1, 6, '....ww', '...dw.', '..d.w.', '..d...', '.d....', '.d....', 'd.....'),
  P(0, 2, '........w', '........w', 'ddddddddw', '........w', '.........'),
];
/** Haul on the back: a gold sack or a bundle of logs. */
const carry = {
  gold: P(3, 2, '...bb...', '..bbbb..', '.bbbbbb.', 'bbbggbbb', 'bbggggbb', 'bbbggbbb', '.bbbbbb.'),
  lumber: P(4, 1, 'dddddddddd', 'dddddddddd', 'dddddddddd', '.dddddddd.'),
};

// ---------------------------------------------------------------------------
// Crown footman: nasal helm, steel pauldrons over a team tabard, kite shield and sword

export const FOOTMAN: FigureSpec = {
  mats: { h: R.steel, i: R.iron, t: R.team, g: R.gold, b: R.leather, l: R.iron, s: R.skin, w: R.steel, d: R.wood },
  head: {
    down: P(4, 7, '...tt...', '..hhhh..', '.hhhhhh.', 'hhhhhhhh', 'hskhhksh', 'hsshhssh', '.hssssh.', '..ssss..'),
    up: P(4, 7, '...tt...', '..hhhh..', '.hhhhhh.', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', '.iiiiii.', '..iiii..'),
    side: P(4, 7, '..tt....', '.hhhhh..', 'hhhhhhh.', 'hhhhhhhh', 'ihhhskhs', 'iihhssss', '.iihsss.', '..iiss..'),
  },
  torso: {
    down: P(6, 0, '.hhtttttthh.', 'hhhttggtthhh', 'hhhtggggthhh', '.iittggttii.', '.iittggttii.', '.iibbggbbii.', '.ssttttttss.', '..tttttttt..'),
    up: P(6, 0, '.hhtttttthh.', 'hhhtttttthhh', 'hhhtttttthhh', '.iittttttii.', '.iittttttii.', '.iibbbbbbii.', '.ssttttttss.', '..tttttttt..'),
    side: P(3, 0, '..ttt..', '.tttttt', 'itttttt', 'itttttt', '.ttttt.', '.bbbbb.', '.ttttt.', '.ttttt.'),
  },
  arm: P(1, 6, 'hhh', 'hhh', 'hhh', '.ii', '.ii', '.bb', '.ss'),
  weapon: sword,
  shield: {
    front: P(3, 0, '.wwwww.', 'wttgttw', 'wttgttw', 'wgggggw', 'wttgttw', 'wttgttw', '.wtgtw.', '.wtgtw.', '..wtw..', '...w...'),
    side: P(3, 0, '.www', 'wttw', 'wtgw', 'wggw', 'wtgw', 'wtgw', '.wtw', '.wtw', '..ww', '...w'),
  },
};

// ---------------------------------------------------------------------------
// Horn marauder: hulking orc, horned black helm, spiked pauldrons, bare arms, a huge axe

export const MARAUDER: FigureSpec = {
  build: 'stout',
  handX: -6,
  mats: { h: R.dark, o: R.orc, t: R.team, b: R.leather, l: R.hide, s: R.orc, w: R.steel, d: R.wood, n: R.bone, f: R.fur },
  head: {
    down: P(5, 8, 'n.........n', 'nn.......nn', '.nnhhhhhnn.', '.hhhhhhhhh.', '.hhhhhhhhh.', '.ookoookoo.', '.ooooooooo.', '.onoooooono.', '..ooooooo..'),
    up: P(5, 8, 'n.........n', 'nn.......nn', '.nnhhhhhnn.', '.hhhhhhhhh.', '.hhhhhhhhh.', '.hhhhhhhhh.', '.ooooooooo.', '.ooooooooo.', '..ooooooo..'),
    side: P(4, 8, 'n.........', 'nn........', '.nnhhhhh..', '.hhhhhhhh.', '.hhhhhhhhh', '.hhooooko.', '..oooooooo', '..ooooooon', '...ooooo..'),
  },
  torso: {
    down: P(7, 0, 'nhhhoooooohhhn', 'hhhhttoooohhhh', 'hhhhottooohhhh', '.ookoottookoo.', '.ookooottokoo.', '.ookttttttkoo.', '.ookffffffkoo.', '....ffffff....'),
    up: P(7, 0, 'nhhhoooooohhhn', 'hhhhooootthhhh', 'hhhhoottoohhhh', '.ookoottookoo.', '.ookttooookoo.', '.ookttttttkoo.', '.ookffffffkoo.', '....ffffff....'),
    side: P(4, 0, '.nhhh...', 'nhhhhoo.', 'hhhhooto', '.ooootto', '.oootto.', '.tttttt.', '.ffffff.', '.ffffff.'),
  },
  arm: P(1, 6, 'nhhh', 'hhhh', 'hhhh', 'ooo.', 'ooo.', 'bbb.', 'ooo.'),
  weapon: axe,
};

// ---------------------------------------------------------------------------
// Crown

export const SERF: FigureSpec = {
  mats: { h: R.gold, c: R.cloth, t: R.team, b: R.leather, l: R.leather, s: R.skin, w: R.steel, d: R.wood, g: R.gold },
  head: {
    down: P(5, 6, '...hhhh...', '..hhhhhh..', 'hhhhhhhhhh', '..ssssss..', '..skssks..', '..ssssss..', '...ssss...'),
    up: P(5, 6, '...hhhh...', '..hhhhhh..', 'hhhhhhhhhh', '..hhhhhh..', '..ssssss..', '..ssssss..', '...ssss...'),
    side: P(5, 6, '...hhhh...', '..hhhhhh..', 'hhhhhhhhhh', '..sssssss.', '..sssssks.', '..ssssss..', '...ssss...'),
  },
  torso: {
    down: P(5, 0, '..cccccc..', '.cccttccc.', 'cckcttckcc', 'cckcccckcc', 'cckcccckcc', 'cckttttkcc', 'sskcccckss', '..cccccc..'),
    up: P(5, 0, '..cccccc..', '.cccccccc.', 'cckcccckcc', 'cckcccckcc', 'cckcccckcc', 'cckttttkcc', 'sskcccckss', '..cccccc..'),
    side: P(3, 0, '.cccc..', 'cccccc.', 'ccccct.', '.cccct.', '.ccccc.', '.ttttt.', '.ccccc.', '.ccccc.'),
  },
  arm: P(1, 6, 'cc', 'cc', 'cc', 'cc', 'cc', 'cc', 'ss'),
  weapon: pick,
  carry,
};

export const LONGBOWMAN: FigureSpec = {
  build: 'lean',
  mats: { h: R.green, t: R.team, b: R.leather, l: R.leather, s: R.skin, w: R.steel, d: R.wood, c: R.cloth, n: R.bone },
  head: {
    down: P(4, 7, '...hh...', '..hhhh..', '.hhhhhh.', 'hhsssshh', 'hskssksh', 'hssssssh', 'hhsssshh', '.hhhhhh.'),
    up: P(4, 7, '...hh...', '..hhhh..', '.hhhhhh.', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', '.hhhhhh.', '.hhhhhh.'),
    side: P(4, 7, '.hh.....', 'hhhhh...', 'hhhhhhh.', 'hhhhssss', 'hhhhskss', 'hhhhssss', '.hhhsss.', '.hhhh...'),
  },
  torso: {
    down: P(5, 0, '.hhhhhhhh.', 'hhhhhhhhhh', 'bbkbttbkbb', 'bbkttttkbb', 'bbkttttkbb', 'bbkbbbbkbb', 'sskttttkss', '..tttttt..'),
    up: P(5, 0, '.hhhhhhnh.', 'hhhhhhbbhh', 'bbkttbbkbb', 'bbkttbbkbb', 'bbktbbtkbb', 'bbkbbbbkbb', 'sskttttkss', '..tttttt..'),
    side: P(3, 0, 'nhhh...', 'bhhhhh.', 'bbtttt.', 'bbtttt.', '.btttt.', '.bbbbb.', '.tttt..', '.tttt..'),
  },
  arm: P(0, 6, 'bb', 'bb', 'bb', 'bb', 'bb', 'bb', 'ss'),
  weapon: bow,
};

export const MAGUS: FigureSpec = {
  mats: { h: R.purple, t: R.team, g: R.gold, s: R.skin, d: R.wood, e: [0x4e88c8, 0x7ab0e8, 0xbfe0ff, 0xffffff], n: R.bone },
  head: {
    down: P(5, 10, '.......h..', '......hh..', '.....hh...', '....hhh...', '....hhhh..', '...hhhhh..', '..tttttt..', 'hhhhhhhhhh', '..ssssss..', '..skssks..', '..nssssn..', '..nnnnnn..', '...nnnn...', '....nn....'),
    up: P(5, 10, '.......h..', '......hh..', '.....hh...', '....hhh...', '....hhhh..', '...hhhhh..', '..tttttt..', 'hhhhhhhhhh', '..hhhhhh..', '..hhhhhh..', '..hhhhhh..'),
    side: P(5, 10, '...h......', '...hh.....', '....hh....', '....hhh...', '...hhhh...', '...hhhhh..', '..tttttt..', 'hhhhhhhhhh', '..hhssss..', '..hhssks..', '..hhnssss.', '...hnnnn..', '....nnn...', '....nn....'),
  },
  torso: {
    down: P(5, 0, '.hhhhhhhh.', 'hhhthhthhh', 'hhkthhtkhh', 'hhkthhtkhh', 'hhkthhtkhh', 'hhkggggkhh', 'sskthhtkss', '..thhhht..'),
    up: P(5, 0, '.hhhhhhhh.', 'hhhhhhhhhh', 'hhkhhhhkhh', 'hhkhhhhkhh', 'hhkhhhhkhh', 'hhkggggkhh', 'sskhhhhkss', '..hhhhhh..'),
    side: P(3, 0, '.hhhh..', 'hhhhht.', 'hhhhht.', '.hhhht.', '.hhhht.', '.gggggg', '.hhhht.', '.hhhht.'),
  },
  robe: P(6, 6, '..hthhhhth..', '..hthhhhth..', '.hhthhhhthh.', '.hhthhhhthh.', '.hhthhhhthh.', 'hhhthhhhthhh', 'gggggggggggg'),
  arm: P(1, 6, 'hhh', 'hhh', 'hhh', 'hhh', 'hhh', '.hh', '.ss'),
  weapon: staff(['geg', 'eee', 'geg', '.g.']),
};

export const SAPPER: FigureSpec = {
  build: 'stout',
  squat: true,
  mats: { h: R.steel, n: R.bone, s: R.skin, t: R.team, b: R.leather, l: R.leather, d: R.wood, w: R.iron, c: R.cloth, g: R.gold },
  head: {
    down: P(4, 6, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.ssssss.', '.skssks.', 'nnssssnn', 'nnnnnnnn', '.nnnnnn.', '..nnnn..'),
    up: P(4, 6, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.hhhhhh.', '.ssssss.', '.ssssss.', '..ssss..'),
    side: P(4, 6, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '..sssss.', '..ssskss', '..snnnnn', '..nnnnnn', '...nnnn.', '....nn..'),
  },
  torso: {
    down: P(6, 0, '..bbbbbbbb..', '.bbtbbbbtbb.', 'bbbtbbbbtbbb', 'bbktbbbbtkbb', 'bbkcccccckbb', 'bbkcccccckbb', 'sskggggggkss', '..cccccccc..'),
    up: P(6, 0, '..bbbbbbbb..', '.bbbbbbbbbb.', 'bbbbbbbbbbbb', 'bbkbbbbbbkbb', 'bbkcccccckbb', 'bbkcccccckbb', 'sskggggggkss', '..cccccccc..'),
    side: P(4, 0, '..bbbb..', '.bbbbbb.', 'bbbbbtb.', 'bbbbbtb.', '.cccccc.', '.cccccc.', '.gggggg.', '.cccccc.'),
  },
  arm: P(1, 6, 'bbb', 'bbb', 'bbb', '.bb', '.bb', '.bb', '.ss'),
  // a powder keg held overhead, lit fuse
  weapon: [
    P(3, 8, '...t...', '...g...', '..ddd..', '.ddddd.', '.wwwww.', '.ddddd.', '.wwwww.', '..ddd..', '...s...'),
    P(3, 8, '....t..', '...g...', '..ddd..', '.ddddd.', '.wwwww.', '.ddddd.', '.wwwww.', '..ddd..', '...s...'),
    P(1, 3, '.ddd...', 'ddddd..', 'wdwdwgt', 'ddddd..', 'wdwdw..', '.ddd...'),
  ],
};

// ---------------------------------------------------------------------------
// Horn: bright olive skin against dark hide, black iron and fur; a team strip on every unit

export const DRUDGE: FigureSpec = {
  mats: { o: R.orc, h: R.hide, b: R.leather, l: R.hide, s: R.orc, w: R.steel, d: R.wood, t: R.team, f: R.fur, n: R.bone, g: R.gold },
  head: {
    down: P(5, 6, '..tttttt..', '.tttttttt.', 'oooooooooo', '.ookookoo.', '..oooooo..', '..onoono..', '...oooo...'),
    up: P(5, 6, '..tttttt..', '.tttttttt.', 'oottttttoo', '.oottttoo.', '..oooooo..', '..oooooo..', '...oooo...'),
    side: P(5, 6, '..tttttt..', '.tttttttt.', 'tooooooooo', 'oooooookoo', '..ooooooo.', '..ooooooon', '...ooooo..'),
  },
  torso: {
    down: P(5, 0, '..hhhhhh..', 'oohhhhhhoo', 'ookhhhhkoo', 'ookhhhhkoo', 'ookhhhhkoo', 'ookddddkoo', 'ookhhhhkoo', '..hhhhhh..'),
    up: P(5, 0, '..hhhhhh..', 'oohhhhhhoo', 'ookhhhhkoo', 'ookhhhhkoo', 'ookhhhhkoo', 'ookddddkoo', 'ookhhhhkoo', '..hhhhhh..'),
    side: P(3, 0, '.hhhh..', 'ohhhhh.', 'ohhhhh.', '.hhhhh.', '.hhhhh.', '.ddddd.', '.hhhhh.', '.hhhhh.'),
  },
  arm: P(1, 6, 'oo', 'oo', 'oo', 'oo', 'oo', 'bb', 'oo'),
  weapon: pick,
  carry,
};

export const SPEARHURLER: FigureSpec = {
  build: 'lean',
  mats: { h: R.hide, o: R.orc, l: R.hide, s: R.orc, t: R.team, b: R.leather, w: R.steel, d: R.wood, f: R.fur, n: R.bone },
  head: {
    down: P(5, 7, '....tt....', '...tttt...', '..oottoo..', 'oooooooooo', '.ookookoo.', '..oooooo..', '..onoono..', '...oooo...'),
    up: P(5, 7, '....tt....', '...tttt...', '..oottoo..', 'oooottoooo', '.oooooooo.', '..oooooo..', '..oooooo..', '...oooo...'),
    side: P(4, 7, '...tt....', '..tttt...', '.ttooooo.', 'oooooooo.', '.oooooko.', '..oooooo.', '..oooooon', '...oooo..'),
  },
  torso: {
    down: P(5, 0, '.hhhoohhh.', 'hhhhoohhhh', 'ookhoohkoo', 'ookhoohkoo', 'ookhoohkoo', 'ookttttkoo', 'ookffffkoo', '..ffffff..'),
    up: P(5, 0, '.hhhhhhhh.', 'hhhhhhhhhh', 'ookhhhhkoo', 'ookhhhhkoo', 'ookhhhhkoo', 'ookttttkoo', 'ookffffkoo', '..ffffff..'),
    side: P(3, 0, '.hhhh..', 'hhhhoo.', 'hhhhoo.', '.hhhoo.', '.hhhoo.', '.ttttt.', '.fffff.', '.fffff.'),
  },
  arm: P(0, 6, 'hh', 'hh', 'oo', 'oo', 'oo', 'oo', 'oo'),
  handX: -6,
  weapon: spear,
};

export const HEXER: FigureSpec = {
  mats: { h: R.dark, o: R.orc, t: R.team, n: R.bone, d: R.wood, e: [0x2f7a28, 0x57b03a, 0x98e05a, 0xe0ffb0], s: R.orc, k: R.dark },
  head: {
    down: P(4, 8, '....h...', '...hh...', '..hhhh..', '.hhhhhh.', 'hhhhhhhh', 'hhoooohh', 'hoeooeoh', 'hhnoonhh', '.hhhhhh.'),
    up: P(4, 8, '....h...', '...hh...', '..hhhh..', '.hhhhhh.', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', '.hhhhhh.'),
    side: P(4, 8, '..h.....', '..hh....', '.hhhh...', 'hhhhhh..', 'hhhhhhh.', 'hhhhoooo', 'hhhhooeo', 'hhhhoooo', '.hhhhon.'),
  },
  torso: {
    down: P(5, 0, '.hhnnnnhh.', 'hhhtnnthhh', 'hhkthhtkhh', 'hhkthhtkhh', 'hhkthhtkhh', 'hhkttttkhh', 'ookthhtkoo', '..thhhht..'),
    up: P(5, 0, '.hhhhhhhh.', 'hhhhhhhhhh', 'hhkhhhhkhh', 'hhkhhhhkhh', 'hhkhhhhkhh', 'hhkttttkhh', 'ookhhhhkoo', '..hhhhhh..'),
    side: P(3, 0, '.hhhn..', 'hhhhnt.', 'hhhhht.', '.hhhht.', '.hhhht.', '.tttttt', '.hhhht.', '.hhhht.'),
  },
  robe: P(6, 6, '..hthhhhth..', '..hthhhhth..', '.hhthhhhthh.', '.hhthhhhthh.', '.hhthhhhthh.', 'hhhthhhhthhh', 'hhhhhhhhhhhh'),
  arm: P(1, 6, 'hhh', 'hhh', 'hhh', 'hhh', 'hhh', '.hh', '.oo'),
  weapon: staff(['nnn', 'nkn', '.n.', 'nen']),
};

export const BLASTKIN: FigureSpec = {
  build: 'stout',
  squat: true,
  mats: { o: R.orc, h: R.leather, t: R.team, b: R.hide, l: R.hide, s: R.orc, w: R.dark, d: R.wood, n: R.bone, g: R.gold, e: R.gold },
  head: {
    down: P(6, 6, 'o...hhhh...o', 'oo.hhhhhh.oo', '.oohhhhhhoo.', '..oeeooeeo..', '..oekooeko..', '...oooooo...', '....onno....'),
    up: P(6, 6, 'o...hhhh...o', 'oo.hhhhhh.oo', '.oohhhhhhoo.', '..ohhhhhho..', '..oooooooo..', '...oooooo...', '....oooo....'),
    side: P(4, 6, 'o..hhhh..', 'oo.hhhhh.', '.oohhhhhh', '..ooooeeo', '..ooooeko', '...oooooo', '....oonn.'),
  },
  torso: {
    down: P(6, 0, '..tttttttt..', '.bbttttttbb.', 'oobbbbbbbboo', 'ookbbbbbbkoo', 'ookbbbbbbkoo', 'ookhhhhhhkoo', 'ookbbbbbbkoo', '..bbbbbbbb..'),
    up: P(6, 0, '..tttttttt..', '.bbbbttbbbb.', 'oobbbbbbbboo', 'ookbbbbbbkoo', 'ookbbbbbbkoo', 'ookhhhhhhkoo', 'ookbbbbbbkoo', '..bbbbbbbb..'),
    side: P(4, 0, '..tttt..', '.btttttt', 'obbbbbt.', 'obbbbbb.', '.bbbbbb.', '.hhhhhh.', '.bbbbbb.', '.bbbbbb.'),
  },
  arm: P(1, 6, 'ooo', 'ooo', '.oo', '.oo', '.oo', '.hh', '.oo'),
  // a round black bomb with a sputtering fuse
  weapon: [
    P(3, 8, '....g..', '...gd..', '...d...', '..www..', '.wwwww.', 'wwnwwww', 'wnwwwww', '.wwwww.', '..wow..'),
    P(3, 8, '..g....', '..dg...', '...d...', '..www..', '.wwwww.', 'wwnwwww', 'wnwwwww', '.wwwww.', '..wow..'),
    P(0, 3, '..www...', '.wwwww..', 'wwnwwwdg', 'wnwwwww.', '.wwwww..', '..www...'),
  ],
};

// ---------------------------------------------------------------------------
// Horn Tusk Rider: a marauder on a bristling war-boar

/** Mount rows drawn in canvas columns (x = 0..MOUNT_CELL-1); `top` = canvas row of the first string. */
const onCanvas = (top: number, ...rows: string[]): Part => part(MOUNT_CELL / 2, MOUNT_CELL - 1 - top, ...rows);

const boarSide = (stride: number): Part =>
  onCanvas(
    20,
    '..................F..F..F..F',
    '...............F.FF.FF.FF.FF',
    '............F.FFFFFFFFFFFFFFFF',
    '.........Fffffffffffffffffffff',
    '...F...fffffffffffffffffffffff',
    '...FFfffffffffbbbbbbbbbbffffff',
    '....fffffffffftttttlltttfffffff',
    '....fffffffffftttttlltttfffffff',
    '...ffffffffffftttttlltttfffffff',
    '...ffffffffffftttttlltttfffffff',
    '...fffffffffffnnnnbbbnnnfffffff',
    '...fffffffffffffffffffffffffffff',
    '....ffffffffffffffffffffffffffff',
    '.....ffffffffffffffffffffffffff',
    '......ffffffffffffffffffffffff',
    ...(stride
      ? [
          '.......fff.FF..........FF..fff',
          '......fff...FF........FF....fff',
          '.....fff....FF........FF.....fff',
          '.....fff.....FF......FF......fff',
          '.....hhh.....HH......HH......hhh',
        ]
      : [
          '.......fff.FF..........FF..fff',
          '.......fff.FF..........FF..fff',
          '.......fff.FF..........FF..fff',
          '.......fff.FF..........FF..fff',
          '.......hhh.HH..........HH..hhh',
        ]),
  );
const boarFront = (stride: number): Part =>
  onCanvas(
    23,
    '............ffffffffffffffff',
    '..........ffffffffffffffffffff',
    '.........fttffffffffffffffffttf',
    '.........fllffffffffffffffffllf',
    '........ftllfffffffffffffffflltf',
    '........ftllfffffffffffffffflltf',
    '........ftbbffffffffffffffffbbtf',
    '........ffffffffffffffffffffffff',
    '........ffffffffffffffffffffffff',
    '.........ffffffffffffffffffffff',
    '..........ffffffffffffffffffff',
    ...(stride
      ? [
          '...........fff............fff',
          '...........fff.FF......FF.fff',
          '...........hhh.FF......FF.fff',
          '...............FF......FF.fff',
          '...............HH......HH.hhh',
        ]
      : [
          '...........fff............fff',
          '...........fff.FF......FF.fff',
          '...........fff.FF......FF.fff',
          '...........fff.FF......FF.fff',
          '...........hhh.HH......HH.hhh',
        ]),
  );
const boarBack = (stride: number): Part =>
  onCanvas(
    23,
    '............fffffffFFfffffff',
    '..........fffffffffFFfffffffff',
    '.........fttfffffffFFfffffffttf',
    '.........fllffffffffffffffffllf',
    '........ftllfffffffffffffffflltf',
    '........ftllfffffffffffffffflltf',
    '........ftbbffffffffffffffffbbtf',
    '........fffffffffffFFfffffffffff',
    '........ffffffffffffFfffffffffff',
    '.........ffffffffffffffffffffff',
    '..........ffffffffffffffffffff',
    ...(stride
      ? [
          '...........fff............fff',
          '...........fff.FF......FF.fff',
          '...........fff.FF......FF.hhh',
          '...........fff.FF......FF',
          '...........hhh.HH......HH',
        ]
      : [
          '...........fff............fff',
          '...........fff.FF......FF.fff',
          '...........fff.FF......FF.fff',
          '...........fff.FF......FF.fff',
          '...........hhh.HH......HH.hhh',
        ]),
  );
/** The boar's tusked head, drawn over the rider's lap in the front view. */
const boarHead = onCanvas(
  23,
  '.............FF..........FF',
  '.............FFffffffffffFF',
  '.............ffFFffffffFFff',
  '............nffkffffffffkffn',
  '............nffffffffffffffn',
  '............nffffppppppffffn',
  '.............nffppkppkppffn',
  '.............fnffppppppffnf',
  '..............ffffffffffff',
  '...............ffffffffff',
  '.................ffffff',
);
/** The boar's head in profile, drawn over the body so an ink seam sets it apart. */
const boarHeadSide = onCanvas(
  21,
  '..............................F',
  '.............................FF',
  '............................ffff',
  '...........................ffffffff',
  '...........................fffffffff',
  '...........................fffffkfff',
  '...........................fffffffffpp',
  '...........................ffffffffnpkp',
  '............................fffffffnppp',
  '............................ffffffnnpp',
  '.............................ffffn',
  '..............................fff',
);

export const TUSK_RIDER: FigureSpec = {
  ...MARAUDER,
  mats: { ...MARAUDER.mats, h: R.iron, f: R.fur, n: R.bone, k: R.dark, p: [0x7a4a3a, 0x9a6050, 0xb87a64, 0xd09880] },
  mount: { down: [boarFront(0), boarFront(1)], up: [boarBack(0), boarBack(1)], side: [boarSide(0), boarSide(1)], fore: { down: boarHead, side: boarHeadSide }, seat: 10 },
};

// ---------------------------------------------------------------------------
// Crown Knight: a plate-armoured rider on a barded warhorse, couched lance

const horseSide = (stride: number): Part =>
  onCanvas(
    11,
    '...........................c.c',
    '..........................mcccc',
    '.........................mmccchhh',
    '.........................mcckcchhhh',
    '........................mmcccccchhhhc',
    '........................mcccccccchhhcc',
    '........................mccccccccccckc',
    '.......................mmcccccc..cccc',
    '.......................mcccccccc',
    '......................mmcccccccc',
    '...............bb.....mcccccccccc',
    '.......mmttttttbbbtttttbbgtttttttt',
    '......mmttttttttttttttttttttttttttt',
    '.....mmttttttttttttlltttttttttttttt',
    '....mm.tttgttttttttlltttttttttgtttt',
    '....mm.ttgggtttttttllttttttttgggttt',
    '...mm.ttttgttttttttlltttttttttgtttt',
    '...mm.ttttgtttttttbbbtttttttttgtttt',
    '...mm.ttttttttttttttttttttttttttttt',
    '...mm.ttttttttttttttttttttttttttttt',
    '...m...gtgtgtgtgtgtgtgtgtgtgtgtgtgt',
    ...(stride
      ? [
          '........ccc.CC............CC..ccc',
          '.......ccc..CC............CC...ccc',
          '.......ccc...CC..........CC....ccc',
          '......ccc....CC..........CC.....ccc',
          '......ccc.....CC........CC......ccc',
          '.....ccc......CC........CC.......ccc',
          '.....fff......FF........FF.......fff',
        ]
      : [
          '........ccc.CC............CC..ccc',
          '........ccc.CC............CC..ccc',
          '........ccc.CC............CC..ccc',
          '........ccc.CC............CC..ccc',
          '........ccc.CC............CC..ccc',
          '........ccc.CC............CC..ccc',
          '........fff.FF............FF..fff',
        ]),
  );
const horseFront = (stride: number): Part =>
  onCanvas(
    22,
    '..........tttttttttttttttttttt',
    '.........tttttttttttttttttttttt',
    '.........tllttttttttttttttttllt',
    '.........tlltgttttttttttttgtllt',
    '.........tllgggttttttttttgggllt',
    '.........tlltgttttttttttttgtllt',
    '.........tbbttttttttttttttttbbt',
    '.........tttttttttttttttttttttt',
    '.........tttttttttttttttttttttt',
    '.........gtgtgtgtgtgtgtgtgtgtgt',
    ...(stride
      ? [
          '...........ccc.CC......CC.ccc',
          '...........ccc.CC......CC.ccc',
          '...........ccc.CC......CC.ccc',
          '...........ccc.CC......CC.ccc',
          '...........fff.CC......CC.ccc',
          '...............CC......CC.ccc',
          '...............FF......FF.fff',
        ]
      : [
          '...........ccc.CC......CC.ccc',
          '...........ccc.CC......CC.ccc',
          '...........ccc.CC......CC.ccc',
          '...........ccc.CC......CC.ccc',
          '...........ccc.CC......CC.ccc',
          '...........ccc.CC......CC.ccc',
          '...........fff.FF......FF.fff',
        ]),
  );
const horseBack = (stride: number): Part =>
  onCanvas(
    22,
    '..........tttttttttttttttttttt',
    '.........tttttttttttttttttttttt',
    '.........tllttttttgmmgttttttllt',
    '.........tllttttttgmmgttttttllt',
    '.........tlltttttttmmtttttttllt',
    '.........tbbttttttmmmmttttttbbt',
    '.........tttttttttmmmmttttttttt',
    '.........tttttttttmmmmttttttttt',
    '.........tttttttttmmmmttttttttt',
    '.........gtgtgtgtgmmmmgtgtgtgtg',
    ...(stride
      ? [
          '...........ccc....mmmm....ccc',
          '...........ccc.....mm.....ccc',
          '...........ccc.CC......CC.ccc',
          '...........ccc.CC......CC.ccc',
          '...........ccc.CC......CC.fff',
          '...........ccc.CC......CC',
          '...........fff.FF......FF',
        ]
      : [
          '...........ccc....mmmm....ccc',
          '...........ccc.....mm.....ccc',
          '...........ccc.CC......CC.ccc',
          '...........ccc.CC......CC.ccc',
          '...........ccc.CC......CC.ccc',
          '...........ccc.CC......CC.ccc',
          '...........fff.FF......FF.fff',
        ]),
  );
/** The horse's head, drawn over the rider's lap in the front view. */
const horseHead = onCanvas(
  22,
  '.................cc..cc',
  '.................cchhcc',
  '................cchhhhcc',
  '................cchhhhcc',
  '................kchhhhck',
  '................cchhhhcc',
  '.................cchhcc',
  '.................cchhcc',
  '.................cccccc',
  '.................cccccc',
  '.................ckccck',
  '..................cccc',
);

const lance: [Part, Part, Part] = [
  part(1, 16, '..w', '..w', 'ttd', '.td', '..d', '..d', '..d', '..d', '..d', '..d', '..d', '..d', '..d', '..d', '..d', '..d', '.hd', '..d', '..d'),
  part(2, 6, '.........w', '........w.', '......td..', '.....ttd..', '....hd....', '...hh.....', '..d.......', '.d........', 'd.........'),
  part(3, 1, '....h.........', 'ddddhhdddddwww', '....h...ttt...', '.........tt...'),
];

export const KNIGHT: FigureSpec = {
  mats: { h: R.steel, i: R.iron, t: R.team, g: R.gold, b: R.leather, l: R.steel, s: R.skin, w: R.steel, d: R.wood, c: R.wood, m: R.dark, f: R.dark },
  head: {
    down: P(4, 9, '...tt...', '..tttt..', '...tt...', '.hhhhhh.', 'hhhhhhhh', 'hhhhhhhh', 'hkkkkkkh', 'hhhgghhh', 'hkhgghkh', '.hhhhhh.'),
    up: P(4, 9, '...tt...', '..tttt..', '...tt...', '.hhhhhh.', 'hhhtthhh', 'hhhtthhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', '.hhhhhh.'),
    side: P(4, 9, '..tt....', '.tttt...', '..tt....', '.hhhhhh.', 'hhhhhhhh', 'hhhhhhhh', 'hhhhkkkh', 'hhhhhhgh', 'hhhhhkhh', '.hhhhhh.'),
  },
  torso: FOOTMAN.torso,
  arm: P(1, 6, 'hhh', 'hhh', 'hhh', '.hh', '.hh', '.hh', '.hh'),
  weapon: lance,
  shield: {
    front: P(3, 0, 'hhhhhhh', 'httgtth', 'htgggth', 'httgtth', 'httgtth', '.httth.', '..hth..', '...h...'),
    side: P(1, 0, 'hh', 'tt', 'tg', 'tt', 'tt', '.t'),
  },
  mount: { down: [horseFront(0), horseFront(1)], up: [horseBack(0), horseBack(1)], side: [horseSide(0), horseSide(1)], fore: { down: horseHead }, seat: 11 },
};
