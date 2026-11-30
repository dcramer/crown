/**
 * Unit figures drawn with the paper-doll kit at 24px, MiniWorld style, with heroic proportions at
 * roughly Warcraft II scale: a 6px head on a broad 6-row torso and 5-row legs, about three heads
 * tall (17–18px, a little over a tile). Workers and goblins stand a row or two shorter.
 * Views: down (front), up (back), side (facing right; left is mirrored).
 */
import { Doll, R, legs, part, type Build, type Mats, type Part, type View } from './doll';
import type { Pix } from './Pix';

export type Act = 'walk' | 'attack';

export interface FigureSpec {
  mats: Mats;
  /** Heads are anchored at the chin: the anchor row sits just above the torso (beards hang below). */
  head: Record<View, Part>;
  /** Usually 6 rows (5 for squat units), anchored at the top centre; its last row is the waist. */
  torso: Record<View, Part>;
  /** The weapon arm, anchored at the hand; its top row lines up with the torso's. */
  arm: Part;
  /** Front-view hand column, relative to the cell centre (default −4). */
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
   * rows above the bottom of the cell. `fore` is drawn over the rider's lap (the head, seen from the front).
   */
  mount?: { down: [Part, Part]; up: [Part, Part]; side: [Part, Part]; fore?: Partial<Record<View, Part>>; seat: number };
  /** Load on the back when hauling (workers). */
  carry?: { gold: Part; lumber: Part };
}

/** Infantry cell. */
export const CELL = 24;
/** Mounted units get a bigger cell so the beast (and the rider on it) stands half a head over infantry. */
export const MOUNT_CELL = 32;

/** Feet land two rows above the bottom: row 22 of a 24×24 frame, row 30 of a mounted 32×32 one. */
export function figure(s: FigureSpec, view: View, act: Act, frame: number, carry?: 'gold' | 'lumber' | 'oil'): Pix {
  const mounted = !!s.mount;
  const size = mounted ? MOUNT_CELL : CELL;
  const d = new Doll(size, size);
  const m = s.mats;
  const bob = act === 'walk' && frame % 2 === 1 ? 1 : 0;
  const cx = size / 2;
  const foot = size - 2;
  const leg = legs(view, act === 'walk' ? frame : 0, s.build, s.squat);
  const legY = foot - (leg.rows.length - 1);
  const torso = s.torso[view];
  // the rider's waist rests on the mount's back
  const waist = mounted ? size - 1 - s.mount!.seat : legY - 1;
  const torsoY = waist - (torso.rows.length - 1) + bob;
  const neck = torsoY - 1;
  if (mounted) d.put(s.mount![view][act === 'walk' ? frame % 2 : 0], cx, size - 1, m, 0);
  const swing = act === 'attack' ? Math.min(2, frame) : -1;
  const weapon = s.weapon?.[swing < 0 ? 0 : swing];
  const hx = s.handX ?? -4;
  // weapon hand: front view on the viewer's left, back view mirrored, side view at the chest
  const handY = torsoY + s.arm.ay;
  const handF = { x: cx + hx, y: handY };
  const handB = { x: cx - 1 - hx, y: handY };
  const handS = { x: cx + 3, y: handY };
  const load = carry && s.carry ? (carry === 'lumber' ? s.carry.lumber : s.carry.gold) : null;

  // back-most first
  // seen from behind, the weapon is the front view's mirror image
  if (view === 'up' && s.weapon) d.put(s.weapon[0], handB.x, handB.y, m, 0, true);
  if (view === 'down' && load) d.put(load, cx + 3, torsoY - 2, m, 0.5);
  // the kite shield hangs on the far arm, peeking out behind the back
  if (view === 'side' && s.shield) d.put(s.shield.side, cx - 3, torsoY + 1, m, 0);
  if (mounted) {
    /* legs hidden by the mount */
  } else if (s.robe) d.put(s.robe, cx, foot, m, 1);
  else d.put(leg, cx, legY, m, 1);
  d.put(torso, cx, torsoY, m, 2);
  const fore = s.mount?.fore?.[view];
  if (fore) d.put(fore, cx, size - 1, m, 2.5);
  // the weapon shares its arm's group: a 1px haft or blade crossing the arm would otherwise ink
  // over the whole limb at this size
  if (view === 'down') {
    d.put(s.arm, handF.x, handF.y, m, 3);
    if (weapon) d.put(weapon, handF.x, handF.y, m, 3);
    if (s.shield) d.put(s.shield.front, cx - hx, torsoY + 1, m, 4);
  } else if (view === 'up') {
    if (s.shield) d.put(s.shield.front, cx + hx - 1, torsoY + 1, m, 4);
  }
  // in profile the weapon arm swings in front of the face when striking, but rests behind it
  // (so a bow string or haft never hides the face); the rest pose is drawn blade-outward for the
  // front view, so it is mirrored here to face forward
  const front = swing >= 0;
  if (view === 'side') {
    d.put(reach(s.arm), handS.x, handS.y, m, front ? 6 : 4.4);
    if (weapon) d.put(weapon, handS.x, handS.y, m, front ? 6 : 4.4, !front);
  }
  d.put(s.head[view], cx, neck, m, 5);
  if (load && view === 'up') d.put(load, cx + 1, torsoY + 1, m, 8);
  if (load && view === 'side') d.put(load, cx - 3, torsoY + 1, m, 8);
  return d.render({ volume: true });
}

/** The weapon arm in profile: the hanging arm bent forward at the elbow, still anchored at the hand. */
const reachCache = new WeakMap<Part, Part>();
function reach(arm: Part): Part {
  let r = reachCache.get(arm);
  if (!r) {
    const n = arm.rows.length;
    // upper arm hangs straight, forearm angles forward two columns
    const shift = (j: number) => (j < n * 0.4 ? 0 : j < n * 0.7 ? 1 : 2);
    const rows = arm.rows.map((row, j) => '.'.repeat(shift(j)) + row + '.'.repeat(2 - shift(j)));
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
  P(5, 5, 'w......', '.w.....', '..w....', '...w...', '....wg.', '....gd.', '......g'),
  P(1, 5, '......w', '.....w.', '....w..', '.g.w...', '..g....', '.d.g...', 'g......'),
  P(0, 1, '.g......', 'dgwwwwww', '.g......'),
];
/** A single-bit bearded war axe: the blade faces outward, clear of the head. */
const axe: [Part, Part, Part] = [
  P(6, 12, '......w.', 'w.....d.', 'ww...wd.', 'www.wwdw', 'wwwwwwdw', 'wwwwwwdw', 'www.wwd.', 'ww...wd.', 'w.....d.', '......d.', '......d.', '......d.', '......d.', '......d.'),
  P(1, 6, '...wwww..', '..wwwwww.', '..wwwdwww', '...dwwww.', '..d.www..', '.d...w...', 'd........'),
  P(1, 1, '......ww.w', 'dddddddddd', '......wwww', '......wwww', '.......www', '........ww'),
];
const spear: [Part, Part, Part] = [
  P(1, 14, '.w.', 'www', '.w.', '.t.', '.t.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.'),
  P(3, 5, '........w', '.......ww', '......tt.', '.....d...', '....d....', '...d.....', '..d......', '.d.......', 'd........'),
  P(5, 1, '...........w.', 'dddddddddttww', '...........w.'),
];
/**
 * A longbow taller than its archer (18 rows), in profile facing right: wood bowed forward, string
 * behind. `pull` draws the string back to the chest; `arrow` nocks one. The rest pose is mirrored so
 * the wood faces outward in the front view (profile views mirror it back).
 */
function longbow(pull: boolean, arrow: boolean, mirror = false): Part {
  const n = 18;
  const rows: string[] = [];
  for (let r = 0; r < n; r++) {
    const e = Math.min(r, n - 1 - r);
    const b = e === 0 ? 2 : e === 1 ? 3 : e <= 3 ? 4 : 5;
    const st = pull ? Math.round((Math.abs(r - 9) / 9) * 2) : 2;
    const row = Array(8).fill('.');
    if (e > 0) row[st] = 'c';
    row[b] = 'd';
    if (arrow && r === 9) for (let i = st + 1; i < 8; i++) if (row[i] === '.') row[i] = 'w';
    rows.push(mirror ? row.reverse().join('') : row.join(''));
  }
  return P(mirror ? 2 : 5, 11, ...rows);
}
const bow: [Part, Part, Part] = [longbow(false, false, true), longbow(true, true), longbow(false, false)];
/** A tall staff topped with a 3-wide, 4-row `top`. */
const staff = (top: [string, string, string, string]): [Part, Part, Part] => [
  P(1, 13, ...top, '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.'),
  P(1, 6, ...top.map((r) => '...' + r), '....d.', '...d..', '...d..', '..d...', '.d....', '.d....'),
  P(3, 2, '.........' + top[0], '.........' + top[1], 'ddddddddd' + top[2], '.........' + top[3]),
];
/** The hexer's staff: a horned skull with glowing eyes on a tall haft. */
const SKULL = ['.nnn.', 'nenen', '.nnn.', '.ndn.'];
const skullStaff: [Part, Part, Part] = [
  P(2, 13, ...SKULL, ...Array(16).fill('..d..')),
  P(1, 6, ...SKULL.map((r) => '..' + r), '....d..', '...d...', '...d...', '..d....', '.d.....', '.d.....'),
  P(3, 2, ...SKULL.map((r, j) => (j === 2 ? 'ddddddddd' : '.........') + r)),
];
/** A miner's pick held upright, its curved head at face height. */
const pick: [Part, Part, Part] = [
  P(2, 7, '.www.', 'w.d.w', '..d..', '..d..', '..d..', '..d..', '..d..', '..d..', '..d..'),
  P(1, 4, '...ww', '..dw.', '..d.w', '.d...', '.d...', 'd....'),
  P(0, 1, '......w', 'ddddddw', '......w'),
];
/** Haul on the back: a gold sack or a bundle of logs. */
const carry = {
  gold: P(3, 2, '..bb..', '.bbbb.', 'bbggbb', 'bggggb', '.bbbb.'),
  lumber: P(4, 1, 'dddddddd', 'dddddddd', '.dddddd.'),
};

// ---------------------------------------------------------------------------
// Crown footman: crested helm, steel pauldrons over a team tabard, kite shield and sword

export const FOOTMAN: FigureSpec = {
  mats: { h: R.steel, i: R.iron, t: R.team, g: R.gold, b: R.leather, l: R.iron, s: R.skin, w: R.steel, d: R.wood },
  head: {
    down: P(3, 5, '..tt..', '.hhhh.', 'hhhhhh', 'hksskh', 'hssssh', '.ssss.'),
    up: P(3, 5, '..tt..', '.hhhh.', 'hhhhhh', 'hhhhhh', 'hhhhhh', '.iiii.'),
    side: P(3, 5, '.tt....', 'hhhhh..', 'hhhhhh.', 'ihhhskh', 'iihssss', '.iisss.'),
  },
  torso: {
    down: P(5, 0, '.hhtttthh.', 'hhhtttthhh', '.iittttii.', '.iittttii.', '.iibggbii.', '.ssttttss.'),
    up: P(5, 0, '.hhtttthh.', 'hhhtttthhh', '.iittttii.', '.iittttii.', '.iibbbbii.', '.ssttttss.'),
    side: P(3, 0, '..ttt..', '.tttttt', 'itttttt', '.ttttt.', '.bbbbb.', '.ttttt.'),
  },
  arm: P(1, 4, 'hhh', 'hhh', '.ii', '.ii', '.ss'),
  weapon: sword,
  shield: {
    front: P(2, 0, 'wwwww', 'wtgtw', 'wgggw', 'wtgtw', 'wtgtw', '.wtw.', '..w..'),
    side: P(2, 0, '.ww', 'wtw', 'wgw', 'wtw', 'wtw', '.ww', '..w'),
  },
};

// ---------------------------------------------------------------------------
// Horn marauder: hulking orc, horned black helm, spiked pauldrons, bare arms, a huge axe

export const MARAUDER: FigureSpec = {
  build: 'stout',
  handX: -6,
  mats: { h: R.dark, o: R.orc, t: R.team, a: R.hide, b: R.leather, l: R.hide, s: R.orc, w: R.steel, d: R.wood, n: R.bone, f: R.fur },
  // the head sinks a row into the shoulders (chin on the torso's top row): a hunched brute under a
  // horned helm, with a jaw wider than the brow and two bone tusks either side of a dark mouth
  head: {
    down: P(5, 6, 'n........n', 'nn.hhhh.nn', '.nhhhhhhn.', '.ookookoo.', '.oooooooo.', 'oonoooonoo', 'oonOOOOnoo', '.oooooooo.'),
    up: P(5, 6, 'n........n', 'nn.hhhh.nn', '.nhhhhhhn.', '.hhhhhhhh.', '.hhhhhhhh.', 'oooooooooo', 'oooooooooo', '.oooooooo.'),
    side: P(3, 6, 'n.........', 'nn.hhh....', '.nhhhhhh..', '.hhhhhhko.', '..hhoooooo', '..oooonOn.', '..oooooono', '...oooooo.'),
  },
  // spiked black pauldrons over thick bare arms; a dark hide jerkin with a team sash, fur kilt
  torso: {
    down: P(8, 0, 'nhnhoooooooohnhn', 'hhhhffffffffhhhh', 'oookattaaaaakooo', 'aaakaaattaaakaaa', 'oookaaaaattakooo', '....ffffffff....'),
    up: P(8, 0, 'nhnhoooooooohnhn', 'hhhhffffffffhhhh', 'oookaaaaattakooo', 'aaakaaattaaakaaa', 'oookattaaaaakooo', '....ffffffff....'),
    side: P(5, 0, '.nhnhaaa..', 'nhhhhaaaa.', 'hhhhattaa.', '.aaaaatta.', '.aaaaaatt.', '.ffffffff.'),
  },
  arm: P(2, 4, 'nhnh', 'hhhh', 'oooo', 'aaa.', 'ooo.'),
  weapon: axe,
};

// ---------------------------------------------------------------------------
// Crown

export const SERF: FigureSpec = {
  squat: true,
  mats: { h: R.gold, c: R.cloth, t: R.team, b: R.leather, l: R.leather, s: R.skin, w: R.steel, d: R.wood, g: R.gold },
  head: {
    down: P(4, 5, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.skssks.', '.ssssss.', '..ssss..'),
    up: P(4, 5, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.hhhhhh.', '.ssssss.', '..ssss..'),
    side: P(4, 5, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '..ssssss', '..ssssks', '...ssss.'),
  },
  torso: {
    down: P(5, 0, '..cccccc..', '.cccttccc.', 'cckcttckcc', 'cckcccckcc', 'cckttttkcc', 'sskcccckss'),
    up: P(5, 0, '..cccccc..', '.cccccccc.', 'cckcccckcc', 'cckcccckcc', 'cckttttkcc', 'sskcccckss'),
    side: P(3, 0, '.cccc..', 'cccccc.', 'ccccct.', '.cccct.', '.ttttt.', '.ccccc.'),
  },
  arm: P(1, 4, 'cc', 'cc', 'cc', 'cc', 'ss'),
  weapon: pick,
  carry,
};

export const LONGBOWMAN: FigureSpec = {
  build: 'lean',
  mats: { h: R.green, t: R.team, b: R.leather, l: R.leather, s: R.skin, w: R.steel, d: R.wood, c: R.cloth, n: R.bone },
  head: {
    down: P(3, 5, '..hh..', '.hhhh.', 'hhsshh', 'hksskh', 'hssssh', '.hhhh.'),
    up: P(3, 5, '..hh..', '.hhhh.', 'hhhhhh', 'hhhhhh', 'hhhhhh', '.hhhh.'),
    side: P(3, 5, 'hh.....', 'hhhhh..', 'hhhhhh.', 'hhhssss', 'hhhssks', '.hhhss.'),
  },
  torso: {
    down: P(5, 0, '.hhhhhhhh.', 'bhhhhhhhhb', 'bbkttttkbb', 'bbkbbbbkbb', 'sskttttkss', '..tttttt..'),
    up: P(5, 0, '.hhhhhnnh.', 'hhhhhhbbhh', 'bbkttbbkbb', 'bbkbbbbkbb', 'sskttttkss', '..tttttt..'),
    side: P(3, 0, 'nhhh...', 'bhhhhh.', 'bbtttt.', '.btttt.', '.bbbbb.', '.tttt..'),
  },
  arm: P(0, 4, 'bb', 'bb', 'bb', 'bb', 'ss'),
  weapon: bow,
};

export const MAGUS: FigureSpec = {
  mats: { h: R.purple, t: R.team, g: R.gold, s: R.skin, d: R.wood, e: [0x4e88c8, 0x7ab0e8, 0xbfe0ff, 0xffffff], n: R.bone },
  head: {
    down: P(4, 6, '.....h..', '....hh..', '..hhhh..', '.tttttt.', 'hhhhhhhh', '.skssks.', '.nssssn.', '.nnnnnn.', '..nnnn..', '...nn...'),
    up: P(4, 6, '.....h..', '....hh..', '..hhhh..', '.tttttt.', 'hhhhhhhh', '.hhhhhh.', '.hhhhhh.'),
    side: P(4, 6, '.h......', '.hh.....', '..hhh...', '.tttttt.', 'hhhhhhhh', '.hhssks.', '.hhnsss.', '..hnnnn.', '...nnn..', '...nn...'),
  },
  torso: {
    down: P(5, 0, '.hhhhhhhh.', 'hhkthhtkhh', 'hhkthhtkhh', 'hhkggggkhh', 'sskthhtkss', '..thhhht..'),
    up: P(5, 0, '.hhhhhhhh.', 'hhkhhhhkhh', 'hhkhhhhkhh', 'hhkggggkhh', 'sskhhhhkss', '..hhhhhh..'),
    side: P(3, 0, '.hhhh..', 'hhhhht.', '.hhhht.', '.gggggg', '.hhhht.', '.hhhht.'),
  },
  robe: P(5, 4, '.hthhhhth.', '.hthhhhth.', 'hhthhhhthh', 'hhthhhhthh', 'gggggggggg'),
  arm: P(1, 4, 'hhh', 'hhh', 'hhh', '.hh', '.ss'),
  weapon: staff(['geg', 'eee', 'geg', '.g.']),
};

export const SAPPER: FigureSpec = {
  build: 'stout',
  squat: true,
  mats: { h: R.steel, n: R.bone, s: R.skin, t: R.team, b: R.leather, l: R.leather, d: R.wood, w: R.iron, c: R.cloth, g: R.gold },
  head: {
    down: P(4, 4, '.hhhhhh.', 'hhhhhhhh', '.ssssss.', '.skssks.', 'nnssssnn', 'nnnnnnnn', '.nnnnnn.', '..nnnn..'),
    up: P(4, 4, '.hhhhhh.', 'hhhhhhhh', '.hhhhhh.', '.ssssss.', '.ssssss.'),
    side: P(4, 4, '.hhhhhh.', 'hhhhhhhh', '..sssss.', '..ssskss', '..snnnnn', '..nnnnnn', '...nnnn.', '....nn..'),
  },
  torso: {
    down: P(5, 0, '.bbbbbbbb.', 'bbtbbbbtbb', 'bbktbbtkbb', 'bbkcccckbb', 'sskggggkss', '..cccccc..'),
    up: P(5, 0, '.bbbbbbbb.', 'bbtbbbbtbb', 'bbktbbtkbb', 'bbkcccckbb', 'sskggggkss', '..cccccc..'),
    side: P(4, 0, '.bbbbb..', 'bbbbbtb.', 'bbbbbtb.', '.cccccc.', '.gggggg.', '.cccccc.'),
  },
  arm: P(1, 4, 'bbb', 'bbb', '.bb', '.bb', '.ss'),
  // a powder keg held at the hip, lit fuse
  weapon: [
    P(2, 6, '..t..', '..g..', '.ddd.', 'wwwww', 'ddddd', '.ddd.', '..s..'),
    P(2, 6, '...t.', '..g..', '.ddd.', 'wwwww', 'ddddd', '.ddd.', '..s..'),
    P(1, 2, '.ddd...', 'ddddd..', 'wdwdwgt', 'ddddd..', '.ddd...'),
  ],
};

// ---------------------------------------------------------------------------
// Horn: bright olive skin against dark hide, black iron and fur; a team strip on every unit

// Every Horn face shares one structure: the head sinks a row into the shoulders (chin on the torso's
// top row), the jaw is wider than the brow, and two bone tusks rise from it either side of a dark
// mouth; in profile the jaw juts past the snout with the near tusk at its front, the far one behind.

/** Worker: small and stooped, team-red cap and vest over bare arms, a pick. */
export const DRUDGE: FigureSpec = {
  squat: true,
  // cap and vest are team colour: a Tuskborn crowd separates into red workers and dark-armoured warriors
  mats: { o: R.orc, h: R.team, a: R.hide, b: R.leather, l: R.hide, s: R.orc, w: R.steel, d: R.wood, t: R.team, f: R.fur, n: R.bone, g: R.gold },
  head: {
    down: P(4, 4, '..hhhh..', '.hhhhhh.', 'ookookoo', '.noooon.', '.nOOOOn.', '..oooo..'),
    up: P(4, 4, '..hhhh..', '.hhhhhh.', 'oohhhhoo', '.oooooo.', '.oooooo.', '..oooo..'),
    side: P(3, 4, '..hhhh...', '.hhhhhh..', 'ohhhhkoo.', '..ooooooo', '..oonOn..', '...ooono.'),
  },
  torso: {
    down: P(5, 0, '..tttttt..', 'otttttttto', 'okttttttko', 'okttttttko', 'okaaaaaako', '..aaaaaa..'),
    up: P(5, 0, '..tttttt..', 'otttttttto', 'okttttttko', 'okttttttko', 'okaaaaaako', '..aaaaaa..'),
    side: P(3, 0, '.ttt...', 'tttttt.', 'tttttt.', '.ttttt.', '.aaaaa.', '.aaaaa.'),
  },
  arm: P(1, 4, 'oo', 'oo', 'oo', 'aa', 'oo'),
  weapon: pick,
  carry,
};

/** Ranged: leaner than the marauder but still broad, hide hood with a team crest, fur mantle, a long spear. */
export const SPEARHURLER: FigureSpec = {
  build: 'lean',
  mats: { h: R.hide, o: R.orc, l: R.hide, s: R.orc, t: R.team, a: R.hide, b: R.leather, w: R.steel, d: R.wood, f: R.fur, n: R.bone },
  head: {
    down: P(4, 6, '...tt...', '..htth..', '.hhtthh.', 'hhhhhhhh', 'hokookoh', 'onoooono', 'onOOOOno', '.oooooo.'),
    up: P(4, 6, '...tt...', '..htth..', '.hhtthh.', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'oohhhhoo', '.oooooo.'),
    side: P(3, 6, '..ttt....', '.hhhhh...', 'hhhhhhh..', 'hhhhhko..', 'hhhooooo.', 'hhoonOn..', '.hoooonoo', '..oooooo.'),
  },
  torso: {
    down: P(6, 0, 'fffoooooofff', 'ffffhhhhffff', 'oookhhhhkooo', 'aaakhhhhkaaa', 'oookttttkooo', '...ffffff...'),
    up: P(6, 0, 'fffoooooofff', 'ffffffffffff', 'oookhhhhkooo', 'aaakhhhhkaaa', 'oookttttkooo', '...ffffff...'),
    side: P(4, 0, 'ffff....', 'fffffhh.', '.hhhhhh.', '.hhhhhh.', '.tttttt.', '.ffffff.'),
  },
  arm: P(1, 4, 'fff', 'fff', 'ooo', 'aaa', 'oo.'),
  handX: -5,
  weapon: spear,
};

/** Caster: hunched under a bent black hood, glowing eyes, bone necklace, a skull staff. */
export const HEXER: FigureSpec = {
  mats: { h: R.dark, o: R.orc, t: R.team, n: R.bone, d: R.wood, e: [0x2f7a28, 0x57b03a, 0x98e05a, 0xe0ffb0], s: R.orc, k: R.dark },
  head: {
    down: P(4, 5, '..hhh...', '.hhhhh..', 'hhhhhhhh', 'hheooehh', 'hnoooonh', 'hnOOOOnh', '.hooooh.'),
    up: P(4, 5, '..hhh...', '.hhhhh..', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', '.hhhhhh.'),
    side: P(3, 5, '.hhh.....', 'hhhhhh...', 'hhhhhhhh.', 'hhhhhoeo.', 'hhhhoooo.', 'hhhonOn..', '.hhooono.'),
  },
  torso: {
    down: P(5, 0, '.hhnnnnhh.', 'hhhtnnthhh', 'hhkthhtkhh', 'hhkttttkhh', 'ookthhtkoo', '..thhhht..'),
    up: P(5, 0, '.hhhhhhhh.', 'hhhhhhhhhh', 'hhkhhhhkhh', 'hhkttttkhh', 'ookhhhhkoo', '..hhhhhh..'),
    side: P(3, 0, 'hhhhn..', 'hhhhnt.', 'hhhhht.', '.tttttt', '.hhhht.', '.hhhht.'),
  },
  robe: P(5, 4, '.hthhhhth.', '.hthhhhth.', 'hhthhhhthh', 'hhthhhhthh', 'hhhhhhhhhh'),
  arm: P(1, 4, 'hhh', 'hhh', 'hhh', '.hh', '.oo'),
  weapon: skullStaff,
};

/** Sapper: squat, hide cap with brass goggles pushed up, a team bandolier, a black bomb with a lit fuse. */
export const BLASTKIN: FigureSpec = {
  build: 'stout',
  squat: true,
  mats: { o: R.orc, h: R.hide, t: R.team, a: R.hide, b: R.hide, l: R.hide, s: R.orc, w: R.dark, d: R.wood, n: R.bone, g: R.gold, e: R.gold },
  head: {
    down: P(5, 4, '...hhhh...', '.heweeweh.', 'oookookooo', '..noooon..', '..nOOOOn..', '...oooo...'),
    up: P(5, 4, '...hhhh...', '.heeeeeeh.', 'oohhhhhhoo', '..oooooo..', '..oooooo..', '...oooo...'),
    side: P(4, 4, '..hhhh...', '.hhhhhew.', 'oohhhkoo.', '..ooooooo', '..oonOn..', '...ooono.'),
  },
  torso: {
    down: P(5, 0, '..aaaaaa..', 'ookttttkoo', 'ookaaaakoo', 'ookaggakoo', '..aaaaaa..'),
    up: P(5, 0, '..aaaaaa..', 'ookttttkoo', 'ookaaaakoo', 'ookaaaakoo', '..aaaaaa..'),
    side: P(4, 0, '..aaaa..', '.atttta.', 'oaaaaaa.', '.aaggaa.', '.aaaaaa.'),
  },
  arm: P(1, 4, 'ooo', '.oo', '.oo', '.aa', '.oo'),
  // a big round black bomb with a sputtering fuse
  weapon: [
    P(2, 7, '...g.', '..d..', '.www.', 'wwwww', 'wnwww', 'wwwww', '.www.', '..o..'),
    P(2, 7, '.g...', '..d..', '.www.', 'wwwww', 'wnwww', 'wwwww', '.www.', '..o..'),
    P(0, 2, '.www...', 'wwwww..', 'wnwwwdg', 'wwwww..', '.www...'),
  ],
};

// ---------------------------------------------------------------------------
// Horn Tusk Rider: a marauder on a bristling war-boar

/** Mount rows drawn in canvas columns (x = 0..MOUNT_CELL-1); `top` = canvas row of the first string. */
const onCanvas = (top: number, ...rows: string[]): Part => part(MOUNT_CELL / 2, MOUNT_CELL - 1 - top, ...rows);
/** Front/back mount rows, centred: each row is padded to `w` columns about the cell centre. */
const centred = (top: number, ...rows: string[]): Part => onCanvas(top, ...rows.map((r) => '.'.repeat(MOUNT_CELL / 2 - r.length / 2) + r));

const boarSide = (stride: number): Part =>
  onCanvas(
    16,
    '.............F..F..F............',
    '.........F.FFFFFFFFFF...........',
    '......FFffffffffffffffff........',
    '....Fffffffbbbbbbbbbfffff.......',
    '....fffffffttttlltttffffff......',
    '...ffffffffttttlltttfffffff.....',
    '...ffffffffttttlltttfffffff.....',
    '...ffffffffnnnnbbnnnfffffff.....',
    '...ffffffffffffffffffffffff.....',
    '....fffffffffffffffffffffff.....',
    '.....fffffffffffffffffffff......',
    ...(stride
      ? ['......fff.FF.......FF..fff......', '.....fff...FF.....FF....fff.....', '....fff....FF.....FF.....fff....', '....hhh....HH.....HH.....hhh....']
      : ['......fff.FF.......FF.fff.......', '......fff.FF.......FF.fff.......', '......fff.FF.......FF.fff.......', '......hhh.HH.......HH.hhh.......']),
  );
const boarFront = (stride: number): Part =>
  centred(
    17,
    '..ffffffffffffffff..',
    '.fttffffffffffffttf.',
    'ftllfffffffffffflltf',
    'ftllfffffffffffflltf',
    'ftbbffffffffffffbbtf',
    'ffffffffffffffffffff',
    'ffffffffffffffffffff',
    '.ffffffffffffffffff.',
    '..ffffffffffffffff..',
    ...(stride
      ? ['..fff.FF....FF.fff..', '..fff.FF....FF.fff..', '..hhh.FF....FF.fff..', '......FF....FF.fff..', '......HH....HH.hhh..']
      : ['..fff.FF....FF.fff..', '..fff.FF....FF.fff..', '..fff.FF....FF.fff..', '..fff.FF....FF.fff..', '..hhh.HH....HH.hhh..']),
  );
const boarBack = (stride: number): Part =>
  centred(
    17,
    '..fffffffFFfffffff..',
    '.fttfffffFFfffffttf.',
    'ftllfffffffffffflltf',
    'ftllfffffffffffflltf',
    'ftbbffffffffffffbbtf',
    'fffffffffFFfffffffff',
    'ffffffffffFfffffffff',
    '.ffffffffffffffffff.',
    '..ffffffffffffffff..',
    ...(stride
      ? ['..fff.FF....FF.fff..', '..fff.FF....FF.fff..', '..fff.FF....FF.hhh..', '..fff.FF....FF......', '..hhh.HH....HH......']
      : ['..fff.FF....FF.fff..', '..fff.FF....FF.fff..', '..fff.FF....FF.fff..', '..fff.FF....FF.fff..', '..hhh.HH....HH.hhh..']),
  );
/** The boar's tusked head, drawn over the rider's lap in the front view. */
const boarHead = centred(
  16,
  '.FF......FF.',
  '.FFffffffFF.',
  '.ffkffffkff.',
  'nfffppppfffn',
  'nffpkppkpffn',
  '.nffppppffn.',
  '..ffffffff..',
  '...ffffff...',
);
/** The boar's head in profile, drawn over the body so an ink seam sets it apart. */
const boarHeadSide = onCanvas(
  17,
  '.......................F........',
  '......................FFf.......',
  '.....................ffffff.....',
  '.....................fffkfff....',
  '.....................ffffffffpp.',
  '.....................fffffffnpkp',
  '......................ffffffnppp',
  '......................fffffnn...',
  '.......................ffff.....',
);

export const TUSK_RIDER: FigureSpec = {
  ...MARAUDER,
  mats: { ...MARAUDER.mats, h: R.iron, f: R.fur, n: R.bone, k: R.dark, p: [0x7a4a3a, 0x9a6050, 0xb87a64, 0xd09880] },
  mount: { down: [boarFront(0), boarFront(1)], up: [boarBack(0), boarBack(1)], side: [boarSide(0), boarSide(1)], fore: { down: boarHead, side: boarHeadSide }, seat: 14 },
};

// ---------------------------------------------------------------------------
// Crown Knight: a plate-armoured rider on a barded warhorse, couched lance

const horseSide = (stride: number): Part =>
  onCanvas(
    9,
    '.......................c.c......',
    '......................mcccc.....',
    '.....................mmcchhh....',
    '.....................mcckchhh...',
    '....................mmccccchhhc.',
    '....................mcccccccckc.',
    '....................mcccccc.ccc.',
    '...................mmcccccc.....',
    '...........bb......mcccccccc....',
    '......mmtttttbbbtttbbgttttttt...',
    '.....mmtttttttttttttttttttttt...',
    '....mm.ttgttttttllttttttgtttt...',
    '....mm.tgggtttttllttttttgggtt...',
    '...mm..ttgtttttbbbtttttttgttt...',
    '...mm..tttttttttttttttttttttt...',
    '...m...gtgtgtgtgtgtgtgtgtgtgt...',
    ...(stride
      ? [
          '........ccc.CC.......CC.ccc.....',
          '.......ccc..CC.......CC..ccc....',
          '.......ccc...CC.....CC...ccc....',
          '......ccc....CC.....CC....ccc...',
          '......ccc....CC.....CC....ccc...',
          '......fff....FF.....FF....fff...',
        ]
      : [
          '........ccc.CC.......CC.ccc.....',
          '........ccc.CC.......CC.ccc.....',
          '........ccc.CC.......CC.ccc.....',
          '........ccc.CC.......CC.ccc.....',
          '........ccc.CC.......CC.ccc.....',
          '........fff.FF.......FF.fff.....',
        ]),
  );
const horseFront = (stride: number): Part =>
  centred(
    17,
    '.tttttttttttttttt.',
    'tttttttttttttttttt',
    'tlltgttttttttgtllt',
    'tllgggttttttgggllt',
    'tlltgttttttttgtllt',
    'tbbttttttttttttbbt',
    'tttttttttttttttttt',
    'gtgtgtgtgtgtgtgtgt',
    ...(stride
      ? ['.ccc.CC....CC.ccc.', '.ccc.CC....CC.ccc.', '.ccc.CC....CC.ccc.', '.fff.CC....CC.ccc.', '.....CC....CC.ccc.', '.....FF....FF.fff.']
      : ['.ccc.CC....CC.ccc.', '.ccc.CC....CC.ccc.', '.ccc.CC....CC.ccc.', '.ccc.CC....CC.ccc.', '.ccc.CC....CC.ccc.', '.fff.FF....FF.fff.']),
  );
const horseBack = (stride: number): Part =>
  centred(
    17,
    '.tttttttttttttttt.',
    'tttttttttttttttttt',
    'tllttttgmmgttttllt',
    'tllttttgmmgttttllt',
    'tlltttttmmtttttllt',
    'tbbttttmmmmttttbbt',
    'tttttttmmmmttttttt',
    'gtgtgtgmmmmtgtgtgt',
    ...(stride
      ? ['.ccc...mmmm...ccc.', '.ccc....mm....ccc.', '.ccc.CC....CC.ccc.', '.ccc.CC....CC.fff.', '.ccc.CC....CC.....', '.fff.FF....FF.....']
      : ['.ccc...mmmm...ccc.', '.ccc....mm....ccc.', '.ccc.CC....CC.ccc.', '.ccc.CC....CC.ccc.', '.ccc.CC....CC.ccc.', '.fff.FF....FF.fff.']),
  );
/** The horse's head, drawn over the rider's lap in the front view. */
const horseHead = centred(15, 'cc..cc', 'cchhcc', 'chhhhc', 'chhhhc', 'khhhhk', 'cchhcc', '.chhc.', '.cccc.', '.cccc.', '.kcck.');

const lance: [Part, Part, Part] = [
  P(1, 13, '..w', '..w', 'ttd', '.td', '..d', '..d', '..d', '..d', '..d', '..d', '..d', '..d', '..d', '.hd', '..d', '..d', '..d'),
  P(2, 5, '........w', '.......w.', '.....td..', '....ttd..', '...hd....', '..hh.....', '.d.......', 'd........'),
  P(3, 1, '....h.......', 'ddddhhddddww', '....h..ttt..', '........tt..'),
];

export const KNIGHT: FigureSpec = {
  mats: { h: R.steel, i: R.iron, t: R.team, g: R.gold, b: R.leather, l: R.steel, s: R.skin, w: R.steel, d: R.wood, c: R.wood, m: R.dark, f: R.dark },
  head: {
    down: P(3, 6, '..tt..', '.tttt.', '.hhhh.', 'hhhhhh', 'hkkkkh', 'hhgghh', '.hhhh.'),
    up: P(3, 6, '..tt..', '.tttt.', '.hhhh.', 'hhtthh', 'hhhhhh', 'hhhhhh', '.hhhh.'),
    side: P(3, 6, '.tt....', 'tttt...', '.hhhhh.', 'hhhhhhh', 'hhhhkkk', 'hhhhhgh', '.hhhhh.'),
  },
  torso: FOOTMAN.torso,
  arm: P(1, 4, 'hhh', 'hhh', '.hh', '.hh', '.hh'),
  weapon: lance,
  shield: {
    front: P(2, 0, 'hhhhh', 'htgth', 'hgggh', 'htgth', '.hth.', '..h..'),
    side: P(1, 0, 'hh', 'tg', 'tt', '.t'),
  },
  mount: { down: [horseFront(0), horseFront(1)], up: [horseBack(0), horseBack(1)], side: [horseSide(0), horseSide(1)], fore: { down: horseHead }, seat: 14 },
};
