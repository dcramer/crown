/**
 * Unit figures drawn with the paper-doll kit at 24px, MiniWorld style.
 * Views: down (front), up (back), side (facing right; left is mirrored).
 */
import { Doll, R, legs, part, type Mats, type Part, type View } from './doll';
import type { Pix } from './Pix';

export type Act = 'walk' | 'attack';

export interface FigureSpec {
  mats: Mats;
  head: Record<View, Part>;
  torso: Record<View, Part>;
  /** Weapon-hand arm and the other arm. */
  arm: Part;
  /** Weapon in three poses: raised, mid-swing, struck. */
  weapon?: [Part, Part, Part];
  /** Off-hand gear (shield), front view and side view. */
  shield?: { front: Part; side: Part };
  stout?: boolean;
  /** Long robe: legs hidden, hem drawn instead. */
  robe?: Part;
  /**
   * Ridden beast: per-view parts with two walk poses; the rider sits on its back, `seat` rows above
   * the infantry waist. `fore` is drawn over the rider's lap (the head, seen from the front).
   */
  mount?: { down: [Part, Part]; up: [Part, Part]; side: [Part, Part]; fore?: Partial<Record<View, Part>>; seat: number };
  /** Load on the back when hauling (workers). */
  carry?: { gold: Part; lumber: Part };
}

/** Mounted units get a bigger cell so the beast (and the rider on it) towers over infantry. */
export const MOUNT_CELL = 40;

/** Feet land two rows above the bottom: row 22 of a 24×24 frame, row 38 of a mounted 40×40 one. */
export function figure(s: FigureSpec, view: View, act: Act, frame: number, carry?: 'gold' | 'lumber' | 'oil'): Pix {
  const mounted = !!s.mount;
  const size = mounted ? MOUNT_CELL : 24;
  const d = new Doll(size, size);
  const m = s.mats;
  const bob = act === 'walk' && frame % 2 === 1 ? 1 : 0;
  const cx = size / 2;
  const legY = 19;
  // rider parts keep their 24px coordinates relative to the foot line; `seat` lifts them onto the mount
  const rise = (mounted ? s.mount!.seat : 0) - (size - 24);
  const torsoY = 13 + bob - rise;
  const headY = 3 + bob - rise;
  if (mounted) d.put(s.mount![view][act === 'walk' ? frame % 2 : 0], cx, size - 1, m, 0);
  const swing = act === 'attack' ? Math.min(2, frame) : -1;
  // weapon hand position per view
  const handF = { x: cx - 6, y: torsoY + 4 };
  const handS = { x: cx + 4, y: torsoY + 3 };

  // back-most first
  if (view === 'up' && s.weapon) d.put(s.weapon[0], cx + 4, torsoY + 1, m, 0);
  if (view === 'side' && s.shield) d.put(s.shield.side, cx - 4, torsoY + 1, m, 0);
  if (mounted) {
    /* legs hidden by the mount */
  } else if (s.robe) d.put(s.robe, cx, legY - 1, m, 1);
  else d.put(legs(view, act === 'walk' ? frame : 0, s.stout), view === 'side' ? cx - 1 : cx - 4 + 4, legY, m, 1);
  d.put(s.torso[view], cx, torsoY, m, 2);
  const fore = s.mount?.fore?.[view];
  if (fore) d.put(fore, cx, size - 1, m, 2.5);
  if (view === 'down') {
    d.put(s.arm, handF.x + 1, torsoY + 1, m, 3);
    if (s.weapon) d.put(s.weapon[swing < 0 ? 0 : swing], handF.x, handF.y, m, 4);
    if (s.shield) d.put(s.shield.front, cx + 5, torsoY + 1, m, 4);
  } else if (view === 'up') {
    if (s.shield) d.put(s.shield.front, cx - 5, torsoY + 1, m, 4);
  }
  d.put(s.head[view], cx, headY, m, 5);
  if (carry && s.carry) d.put(carry === 'lumber' ? s.carry.lumber : s.carry.gold, view === 'side' ? cx - 4 : cx, headY - 2, m, 8);
  if (view === 'side') {
    d.put(s.arm, handS.x - 1, torsoY + 1, m, 6);
    if (s.weapon) d.put(s.weapon[swing < 0 ? 0 : swing], handS.x, handS.y, m, 7);
  }
  return d.render();
}

// ---------------------------------------------------------------------------
// Crown footman (Halberdier) exemplar

const sword: [Part, Part, Part] = [
  part(1, 6, '.w.', '.w.', '.w.', '.w.', '.w.', 'ggg', '.d.'),
  part(1, 5, '....w', '...w.', '..w..', '.w...', 'gg...', 'dg...'),
  part(0, 1, '.g.....', 'dgwwwww', '.g.....'),
];

export const FOOTMAN: FigureSpec = {
  mats: { h: R.steel, t: R.team, g: R.gold, b: R.leather, l: R.steel, s: R.skin, w: R.steel, d: R.wood },
  head: {
    down: part(6, 0, '...tttt.....', '..hhhhhhhh..', '.hhhhhhhhhh.', '.hhhhhhhhhh.', 'hhhhhhhhhhhh', 'hhkkkkkkkkhh', 'hhhhhkkhhhhh', 'hhhhhkkhhhhh', '.hhhhhhhhhh.', '..hhhhhhhh..'),
    up: part(6, 0, '....tttt....', '..hhhhhhhh..', '.hhhhhhhhhh.', '.hhhhhhhhhh.', 'hhhhhhhhhhhh', 'hhhhhhhhhhhh', 'hhhhhhhhhhhh', 'hhhhhhhhhhhh', '.hhhhhhhhhh.', '..hhhhhhhh..'),
    side: part(5, 0, '..tttt....', '.hhhhhhh..', 'hhhhhhhhh.', 'hhhhhhhhhh', 'hhhhhhhhhh', 'hhhhhkkkkh', 'hhhhhhhkkh', 'hhhhhhhkhh', '.hhhhhhhh.', '..hhhhhh..'),
  },
  torso: {
    down: part(5, 0, 'hhtttttthh', 'hhttgtttth', '.htgggttth', '.httgttth.', '.bbbbbbbb.', '.tttttttt.'),
    up: part(5, 0, 'hhtttttthh', 'hhtttttthh', '.htttttth.', '.htttttth.', '.bbbbbbbb.', '.tttttttt.'),
    side: part(3, 0, 'hhhhtt', 'hhhttt', '.hhttt', '.hhtt.', '.bbbb.', '.tttt.'),
  },
  arm: part(1, 0, 'hh', 'hh', 'hh', 'ss'),
  weapon: sword,
  shield: {
    front: part(3, 0, '.ttttt.', 'ttttttt', 'tttgttt', 'ttgggtt', 'tttgttt', 'ttttttt', '.ttttt.', '..ttt..'),
    side: part(1, 0, 'tt', 'tt', 'tg', 'tt', 'tt', 'tt'),
  },
};

// ---------------------------------------------------------------------------
// Horn marauder exemplar: hulking orc, horned helm, big axe

const axe: [Part, Part, Part] = [
  part(3, 9, '.w...w.', 'ww...ww', 'wwwdwww', 'wwwdwww', 'ww.d.ww', '.w.d.w.', '...d...', '...d...', '...d...', '...d...', '...d...'),
  part(1, 6, '....wwww', '...wwwww', '....wdww', '...d.ww.', '..d.....', '.d......', 'd.......'),
  part(0, 3, '........w..', '.......www.', '......wwwww', 'ddddddddddw', '......wwwww', '.......www.', '........w..'),
];

export const MARAUDER: FigureSpec = {
  stout: true,
  mats: { h: R.iron, o: R.orc, t: R.team, b: R.leather, l: R.hide, s: R.orc, w: R.steel, d: R.wood, n: R.bone, f: R.fur },
  head: {
    down: part(7, 0, 'nn..........nn', '.nn.hhhhhh.nn.', '..nhhhhhhhhn..', '...hhhhhhhh...', '...oooooooo...', '..ookoooooko..', '..oooooooooo..', '..onoooooono..', '...oooooooo...', '....oooooo....'),
    up: part(7, 0, 'nn..........nn', '.nn.hhhhhh.nn.', '..nhhhhhhhhn..', '...hhhhhhhh...', '...hhhhhhhh...', '..oooooooooo..', '..oooooooooo..', '..oooooooooo..', '...oooooooo...', '....oooooo....'),
    side: part(5, 0, '.nn.......', '..nhhhhh..', '..hhhhhhh.', '..hhhhhhh.', '..ooooooo.', '.ooooookoo', '.oooooooo.', '.ooooooon.', '..ooooooo.', '...oooo...'),
  },
  torso: {
    down: part(6, 0, 'hhhhoooohhhh', 'hhhhhoohhhhh', '.ohhhhhhhho.', '.oohhhhhhoo.', '.tttttttttt.', '.ffffffffff.'),
    up: part(6, 0, 'hhhhhhhhhhhh', 'hhhhhhhhhhhh', '.ohhhhhhhho.', '.oohhhhhhoo.', '.tttttttttt.', '.ffffffffff.'),
    side: part(3, 0, 'hhhhoo', 'hhhhho', '.hhhho', '.hhhh.', '.tttt.', '.ffff.'),
  },
  arm: part(1, 0, 'hh', 'oo', 'hh', 'oo'),
  weapon: axe,
};

// ---------------------------------------------------------------------------
// shared props

const pick: [Part, Part, Part] = [
  part(1, 6, 'www.', '.dww', '.d..', '.d..', '.d..', '.d..', '.d..'),
  part(1, 4, '..ww', '.dw.', 'd.w.', 'd...', 'd...'),
  part(0, 2, '.....w', 'ddddww', '.....w'),
];
const bow: [Part, Part, Part] = [
  part(1, 4, '.d.', 'd..', 'd..', 'd..', 'd..', 'd..', 'd..', '.d.'),
  part(1, 4, '.d..', 'd.w.', 'd..w', 'd...', 'd...', 'd..w', 'd.w.', '.d..'),
  part(0, 4, '.d.', 'd..', 'dww', 'd..', 'd..', 'd..', 'd..', '.d.'),
];
const staff = (gem: string): [Part, Part, Part] => [
  part(1, 6, `.${gem}.`, `${gem}${gem}${gem}`, '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.'),
  part(1, 5, `..${gem}${gem}`, `..${gem}${gem}`, '.d..', '.d..', 'd...', 'd...'),
  part(0, 1, `.......${gem}`, `dddddd${gem}${gem}`, `.......${gem}`),
];
const spear: [Part, Part, Part] = [
  part(1, 7, '.w.', '.w.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.'),
  part(1, 5, '....w', '...w.', '..d..', '.d...', 'd....', 'd....'),
  part(0, 1, '..........', 'dddddddww.', '..........'),
];
const carry = {
  gold: part(3, 2, '..bb...', '.bbbb..', 'bbbgbb.', 'bbgggb.', '.bbbb..'),
  lumber: part(4, 1, 'ddddddddd', 'ddddddddd', '.ddddddd.'),
};

// ---------------------------------------------------------------------------
// Crown

export const SERF: FigureSpec = {
  mats: { h: R.gold, c: R.cloth, t: R.team, b: R.leather, l: R.leather, s: R.skin, w: R.steel, d: R.wood, g: R.gold },
  head: {
    down: part(7, 0, '....hhhhhh....', '..hhhhhhhhhh..', 'hhhhhhhhhhhhhh', '...ssssssss...', '..ssksssskss..', '..ssssssssss..', '...ssssssss...', '....ssssss....'),
    up: part(7, 0, '....hhhhhh....', '..hhhhhhhhhh..', 'hhhhhhhhhhhhhh', '...hhhhhhhh...', '..ssssssssss..', '..ssssssssss..', '...ssssssss...', '....ssssss....'),
    side: part(6, 0, '...hhhhhh...', '.hhhhhhhhhh.', 'hhhhhhhhhhhh', '..ssssssss..', '..ssssssks..', '..ssssssss..', '...sssssss..', '....ssss....'),
  },
  torso: {
    down: part(5, 0, '.cccccccc.', 'cccttccccc', 'cccttccccc', '.cccccccc.', '.bbbbbbbb.', '.cccccccc.'),
    up: part(5, 0, '.cccccccc.', 'cccccccccc', 'cccccccccc', '.cccccccc.', '.bbbbbbbb.', '.cccccccc.'),
    side: part(3, 0, '.cccc.', 'cccctt', 'cccccc', '.cccc.', '.bbbb.', '.cccc.'),
  },
  arm: part(1, 0, 'cc', 'cc', 'cc', 'ss'),
  weapon: pick,
  carry,
};

export const LONGBOWMAN: FigureSpec = {
  mats: { h: R.green, t: R.team, b: R.leather, l: R.leather, s: R.skin, w: R.steel, d: R.wood, c: R.cloth },
  head: {
    down: part(6, 0, '....hhhh....', '..hhhhhhhh..', '.hhhhhhhhhh.', 'hhhssssssshh', 'hhsskssksshh', 'hhssssssssh.', '.hhssssssh..', '..hhhhhhh...'),
    up: part(6, 0, '....hhhh....', '..hhhhhhhh..', '.hhhhhhhhhh.', 'hhhhhhhhhhhh', 'hhhhhhhhhhhh', 'hhhhhhhhhhh.', '.hhhhhhhhh..', '..hhhhhhh...'),
    side: part(5, 0, '...hhhh...', '.hhhhhhh..', 'hhhhhhhhh.', 'hhhhssssss', 'hhhhssskss', 'hhhhssssss', '.hhhhssss.', '..hhhhh...'),
  },
  torso: {
    down: part(5, 0, 'hhbttttbhh', 'hbbttttbbh', '.bbttttbb.', '.bbbbbbbb.', '.dddddddd.', '.cccccccc.'),
    up: part(5, 0, 'hhbbbbbbhh', 'hbbdddbbbh', '.bbdddbbb.', '.bbbbbbbb.', '.dddddddd.', '.cccccccc.'),
    side: part(3, 0, 'hhbbtt', 'hbbbtt', '.bbbtt', '.bbbb.', '.dddd.', '.cccc.'),
  },
  arm: part(1, 0, 'bb', 'bb', 'bb', 'ss'),
  weapon: bow,
};

export const MAGUS: FigureSpec = {
  mats: { h: R.purple, t: R.team, g: R.gold, s: R.skin, d: R.wood, e: [0x4e88c8, 0x7ab0e8, 0xbfe0ff, 0xffffff], n: R.bone },
  head: {
    down: part(6, 6, '.....h......', '....hhh.....', '....hhhh....', '...hhhhh....', '...hhhhhh...', '..tttttttt..', 'hhhhhhhhhhhh', '..ssssssss..', '..sksssskss.', '..nnssssnn..', '...nnnnnn...', '....nnnn....'),
    up: part(6, 6, '.....h......', '....hhh.....', '....hhhh....', '...hhhhh....', '...hhhhhh...', '..tttttttt..', 'hhhhhhhhhhhh', '..hhhhhhhh..', '..hhhhhhhh..', '..hhhhhhhh..', '...hhhhhh...', '....hhhh....'),
    side: part(5, 6, '....h.....', '...hhh....', '...hhhh...', '..hhhhh...', '..hhhhhh..', '.tttttttt.', 'hhhhhhhhhh', '..hhssssss', '..hhssskss', '..hhnnsnnn', '...hnnnnn.', '....nnnn..'),
  },
  torso: {
    down: part(5, 0, 'hhhgghhhhh', 'hhhhghhhhh', '.hhhghhhh.', '.hhhghhhh.', '.tttttttt.', '.hhhhhhhh.'),
    up: part(5, 0, 'hhhhhhhhhh', 'hhhhhhhhhh', '.hhhhhhhh.', '.hhhhhhhh.', '.tttttttt.', '.hhhhhhhh.'),
    side: part(3, 0, 'hhhhgh', 'hhhhgh', '.hhhgh', '.hhhh.', '.tttt.', '.hhhh.'),
  },
  robe: part(6, 0, '..hhhhhhhh..', '..hhhhhhhh..', '.hhhhhhhhhh.', '.hhhhhhhhhh.', 'hhhhhhhhhhhh'),
  arm: part(1, 0, 'hh', 'hh', 'hh', 'ss'),
  weapon: staff('e'),
};

export const SAPPER: FigureSpec = {
  stout: true,
  mats: { h: R.steel, n: R.bone, s: R.skin, t: R.team, b: R.leather, l: R.leather, d: R.wood, w: R.iron, c: R.cloth },
  head: {
    down: part(6, 0, '...hhhhhh...', '.hhhhhhhhhh.', 'hhhhhhhhhhhh', '..ssssssss..', '..sksssskss.', '.nnnssssnnn.', '.nnnnnnnnnn.', '..nnnnnnnn..', '...nnnnnn...', '....nnnn....'),
    up: part(6, 0, '...hhhhhh...', '.hhhhhhhhhh.', 'hhhhhhhhhhhh', '..hhhhhhhh..', '..ssssssss..', '..ssssssss..', '...ssssss...', '............'),
    side: part(5, 0, '..hhhhhh..', '.hhhhhhhhh', 'hhhhhhhhhh', '..sssssss.', '..ssssskss', '..snnnnnnn', '..nnnnnnn.', '...nnnnn..', '....nnn...'),
  },
  torso: {
    down: part(5, 0, 'bbtttttbbb', 'bbttttttbb', '.bbbbbbbb.', '.bbbbbbbb.', '.cccccccc.', '.cccccccc.'),
    up: part(5, 0, 'bbbbbbbbbb', 'bbbbbbbbbb', '.bbbbbbbb.', '.bbbbbbbb.', '.cccccccc.', '.cccccccc.'),
    side: part(3, 0, 'bbbbtt', 'bbbbtt', '.bbbbb', '.bbbb.', '.cccc.', '.cccc.'),
  },
  arm: part(1, 0, 'bb', 'bb', 'bb', 'ss'),
  // a powder keg held overhead, lit fuse
  weapon: [
    part(3, 6, '...t...', '..ddd..', '.ddddd.', '.dwwwd.', '.ddddd.', '..ddd..', '...s...'),
    part(3, 6, '....t..', '..ddd..', '.ddddd.', '.dwwwd.', '.ddddd.', '..ddd..', '...s...'),
    part(1, 4, '.ddd..', 'ddddd.', 'dwwwdt', 'ddddd.', '.ddd..'),
  ],
};

// ---------------------------------------------------------------------------
// Horn

export const DRUDGE: FigureSpec = {
  mats: { o: R.orc, b: R.leather, l: R.hide, s: R.orc, w: R.steel, d: R.wood, t: R.team, f: R.fur, n: R.bone, g: R.gold },
  head: {
    down: part(6, 0, '...oooooo...', '.oooooooooo.', 'oooooooooooo', 'ooookookoooo', 'oooooooooooo', '.oonoooonoo.', '..oooooooo..', '...oooooo...'),
    up: part(6, 0, '...oooooo...', '.oooooooooo.', 'oooooooooooo', 'oooooooooooo', 'oooooooooooo', '.oooooooooo.', '..oooooooo..', '...oooooo...'),
    side: part(5, 0, '..oooooo..', '.oooooooo.', 'oooooooooo', 'ooooooookoo', 'oooooooooo', '.ooooooon.', '..oooooo..', '...oooo...'),
  },
  torso: {
    down: part(5, 0, '.oobbbboo.', 'ooobbbbooo', '.oobbbboo.', '.oobbbboo.', '.dddddddd.', '.tttttttt.'),
    up: part(5, 0, '.bbbbbbbb.', 'obbbbbbbbo', '.bbbbbbbb.', '.bbbbbbbb.', '.dddddddd.', '.tttttttt.'),
    side: part(3, 0, '.obbb.', 'oobbbb', '.obbbb', '.obbb.', '.dddd.', '.tttt.'),
  },
  arm: part(1, 0, 'oo', 'oo', 'oo', 'oo'),
  weapon: pick,
  carry,
};

export const SPEARHURLER: FigureSpec = {
  mats: { h: R.leather, o: R.orc, l: R.hide, s: R.orc, t: R.team, b: R.leather, w: R.steel, d: R.wood, f: R.fur, n: R.bone },
  head: {
    down: part(6, 0, '..tt....tt..', '..tthhhhtt..', '.hhhhhhhhhh.', 'oooooooooooo', 'oookooookooo', 'oooooooooooo', '.oonoooonoo.', '..oooooooo..', '...oooooo...'),
    up: part(6, 0, '..tt....tt..', '..tthhhhtt..', '.hhhhhhhhhh.', 'hhhhhhhhhhhh', 'oooooooooooo', 'oooooooooooo', '.oooooooooo.', '..oooooooo..', '...oooooo...'),
    side: part(5, 0, '.tt.......', '.tthhhhh..', 'hhhhhhhhh.', 'oooooooooo', 'ooooooookoo', 'oooooooooo', '.ooooooon.', '..oooooo..', '...oooo...'),
  },
  torso: {
    down: part(5, 0, 'ttoooooootf', 'tbbbbbbbbt.', '.bboooobb..', '.oooooooo.', '.tttttttt.', '.ffffffff.'),
    up: part(5, 0, 'ffoooooooff', 'fbdddddbbf.', '.bdddddbb..', '.oooooooo.', '.tttttttt.', '.ffffffff.'),
    side: part(3, 0, 'ffooo.', 'fbbbbb', '.bbooo', '.oooo.', '.tttt.', '.ffff.'),
  },
  arm: part(1, 0, 'oo', 'oo', 'oo', 'oo'),
  weapon: spear,
};

export const HEXER: FigureSpec = {
  mats: { h: R.dark, o: R.orc, t: R.team, n: R.bone, d: R.wood, e: [0x2f7a28, 0x57b03a, 0x98e05a, 0xe0ffb0], s: R.orc },
  head: {
    down: part(6, 0, '....hhhh....', '..hhhhhhhh..', '.hhhhhhhhhh.', 'hhhooooooohh', 'hhookoookohh', 'hhoooooooohh', '.hhonoonohh.', '..hhoooohh..', '...hhhhhh...'),
    up: part(6, 0, '....hhhh....', '..hhhhhhhh..', '.hhhhhhhhhh.', 'hhhhhhhhhhhh', 'hhhhhhhhhhhh', 'hhhhhhhhhhhh', '.hhhhhhhhhh.', '..hhhhhhhh..', '...hhhhhh...'),
    side: part(5, 0, '...hhhh...', '.hhhhhhh..', 'hhhhhhhhh.', 'hhhhoooooo', 'hhhhoooook', 'hhhhoooooo', '.hhhhooon.', '..hhhhoo..', '...hhhh...'),
  },
  torso: {
    down: part(5, 0, 'hhhnnnnhhh', 'hhhhtthhhh', '.hhhtthhh.', '.hhhhhhhh.', '.hhhhhhhh.', '.hhhhhhhh.'),
    up: part(5, 0, 'hhhhhhhhhh', 'hhhhhhhhhh', '.hhhhhhhh.', '.hhhhhhhh.', '.hhhhhhhh.', '.hhhhhhhh.'),
    side: part(3, 0, 'hhhnnn', 'hhhhtt', '.hhhtt', '.hhhh.', '.hhhh.', '.hhhh.'),
  },
  robe: part(6, 0, '..hhhhhhhh..', '..hhhhhhhh..', '.hhhhhhhhhh.', '.hhhhhhhhhh.', 'hhhhhhhhhhhh'),
  arm: part(1, 0, 'hh', 'hh', 'hh', 'oo'),
  weapon: [
    part(1, 7, 'nnn', 'nkn', 'nnn', '.e.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.'),
    part(1, 5, '..nnn', '..nkn', '..ee.', '.d...', 'd....', 'd....'),
    part(0, 1, '.......nnn', 'dddddddnkn', '.......nnn'),
  ],
};

export const BLASTKIN: FigureSpec = {
  stout: true,
  mats: { o: R.orc, h: R.leather, t: R.team, b: R.leather, l: R.hide, s: R.orc, w: R.dark, d: R.wood, n: R.bone, g: R.gold },
  head: {
    down: part(7, 0, 'oo..........oo', '.ooohhhhhhooo.', '..oohhhhhhoo..', '...oooooooo...', '..oookoookoo..', '...oooooooo...', '....onoono....', '.....oooo.....'),
    up: part(7, 0, 'oo..........oo', '.ooohhhhhhooo.', '..oohhhhhhoo..', '...hhhhhhhh...', '..oooooooooo..', '...oooooooo...', '....oooooo....', '.....oooo.....'),
    side: part(5, 0, '.o........', '..oohhhhh.', '..ohhhhhhh', '..oooooooo', '..ooooooko', '..oooooooo', '...oooonn.', '....oooo..'),
  },
  torso: {
    down: part(5, 0, '.bbttttbb.', 'bbbttttbbb', '.bbbbbbbb.', '.oooooooo.', '.tttttttt.', '.bbbbbbbb.'),
    up: part(5, 0, '.bbbbbbbb.', 'bbbbbbbbbb', '.bbbbbbbb.', '.oooooooo.', '.tttttttt.', '.bbbbbbbb.'),
    side: part(3, 0, '.bbbt.', 'bbbbtt', '.bbbbb', '.oooo.', '.tttt.', '.bbbb.'),
  },
  arm: part(1, 0, 'oo', 'oo', 'oo', 'oo'),
  // a round black bomb with a sputtering fuse
  weapon: [
    part(2, 6, '...g.', '..d..', '.www.', 'wwwww', 'wwnww', '.www.', '..o..'),
    part(2, 6, '..g..', '..d..', '.www.', 'wwwww', 'wwnww', '.www.', '..o..'),
    part(0, 2, '.www..', 'wwwwwd', 'wwnwwg', '.www..'),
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
  mats: { h: R.steel, t: R.team, g: R.gold, b: R.leather, l: R.steel, s: R.skin, w: R.steel, d: R.wood, c: R.wood, m: R.dark, f: R.dark },
  head: {
    down: part(6, 2, '.....tt.....', '....tttt....', '...tttttt...', '..hhhhhhhh..', '.hhhhhhhhhh.', '.hhhhhhhhhh.', 'hhhhhhhhhhhh', 'hhkkkkkkkkhh', 'hhhhhgghhhhh', 'hhhkhgghkhhh', '.hhhhhhhhhh.', '..hhhhhhhh..'),
    up: part(6, 2, '.....tt.....', '....tttt....', '...tttttt...', '..hhhtthhh..', '.hhhhtthhhh.', '.hhhhhhhhhh.', 'hhhhhhhhhhhh', 'hhhhhhhhhhhh', 'hhhhhhhhhhhh', 'hhhhhhhhhhhh', '.hhhhhhhhhh.', '..hhhhhhhh..'),
    side: part(5, 2, '....tt....', '..tttt....', 'ttttttt...', 'thhhhhhh..', 'hhhhhhhhh.', 'hhhhhhhhhh', 'hhhhhhhhhh', 'hhhhhkkkkh', 'hhhhhhhhgh', 'hhhhhhhkhh', '.hhhhhhhh.', '..hhhhhh..'),
  },
  torso: FOOTMAN.torso,
  arm: part(1, 0, 'hh', 'hh', 'hh', 'hh'),
  weapon: lance,
  shield: {
    front: part(3, 0, 'hhhhhhh', 'httgtth', 'htgggth', 'httgtth', 'httgtth', '.httth.', '..hth..', '...h...'),
    side: part(1, 0, 'hh', 'tt', 'tg', 'tt', 'tt', '.t'),
  },
  mount: { down: [horseFront(0), horseFront(1)], up: [horseBack(0), horseBack(1)], side: [horseSide(0), horseSide(1)], fore: { down: horseHead }, seat: 11 },
};
