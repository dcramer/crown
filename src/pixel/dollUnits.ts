/**
 * Unit figures drawn with the paper-doll kit at 24px, MiniWorld style, with heroic proportions at
 * roughly Warcraft II scale: a 6px head on a broad 6-row torso and 5-row legs, about three heads
 * tall (17–18px, a little over a tile). Workers and goblins stand a row or two shorter.
 * Views: down (front), up (back), side (facing right; left is mirrored).
 */
import { Doll, R, legs, part, type Build, type Mats, type Part, type View } from './doll';
import type { Pix } from './Pix';
import { BOAR, HORSE, MOUNT_CELL } from './mounts';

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
  /** The shield carried in front of the body in profile (a tower shield), not hung behind it. */
  shieldFore?: boolean;
  /** A ring of light floating over the head, this ramp (dark to bright), painted after the outline so its hole stays open. */
  halo?: number[];
  build?: Build;
  /** Short legs: a stocky, low figure. */
  squat?: boolean;
  /** Long robe: legs hidden, hem drawn instead (anchored at the bottom centre, on the foot line). */
  robe?: Part;
  /**
   * Ridden beast (mounts.ts): per-view parts with a walk cycle (pose 0 is the stand); the rider sits on its back, its waist `seat`
   * rows above the bottom of the cell. `fore` is drawn over the rider's lap (the head, seen from the front).
   */
  mount?: { down: Part[]; up: Part[]; side: Part[]; fore?: Partial<Record<View, Part>>; seat: number; riderDx?: number };
  /** Load on the back when hauling (workers). */
  carry?: { gold: Part; lumber: Part };
  /** Gear always on the back (a sapper's keg), anchored at the torso's top centre; drawn over the back seen from behind. */
  pack?: Record<View, Part>;
  /** The summoned dead fall to bones: a collapsing heap, then the settled one, drawn on the foot line (no body, no blood). */
  heap?: [Part, Part];
}

/** Infantry cell. */
export const CELL = 24;
export { MOUNT_CELL };

/** Feet land two rows above the bottom: row 22 of a 24×24 frame, row 30 of a mounted 32×32 one. */
/**
 * `opts.turn` draws a side-view body with the front or back head: the diagonal facings (toward or
 * away from the viewer), which otherwise repeat the plain profile.
 */
export function figure(s: FigureSpec, view: View, act: Act, frame: number, carry?: 'gold' | 'lumber' | 'oil', opts?: { compact?: boolean; turn?: 'down' | 'up' }): Pix {
  const mounted = !!s.mount;
  const size = mounted ? MOUNT_CELL : CELL;
  const d = new Doll(size, size);
  const m = s.mats;
  const bob = act === 'walk' && frame % 2 === 1 ? 1 : 0;
  // (a mount in profile sits 2px back from centre: its snout ran off the cell's leading edge)
  let cx = size / 2 - (mounted && view === 'side' ? 2 : 0);
  const foot = size - 2;
  // Infantry are about 12px tall (three-quarters of a tile, half a tree): the full doll's parts lose
  // a head row (helmet or hat), two body rows, the thigh and shin rows, and length from long hafts.
  // Riders keep the full doll; the whole mounted frame is shrunk afterwards (mwUnits.ts).
  // `compact` is the old way to a 12px soldier (cutting head, body and leg rows), which made
  // big-headed toys. Infantry now keep the full doll's proportions and are shrunk whole to three
  // quarters afterwards (mwUnits.ts), like mounts; `compact` stays for any caller that wants it.
  const small = !!opts?.compact && !mounted;
  // the diagonals stand on the front (or back) stance under the three-quarter body (on the profile's
  // stride, SE and NE were the side view by a few pixels)
  const legView = view === 'side' && opts?.turn && !mounted ? opts.turn : view;
  const leg = legs(legView, act === 'walk' ? frame : 0, s.build, small ? (s.squat ? 3 : 2) : s.squat ? 1 : 0);
  const legY = foot - (leg.rows.length - 1);
  // the diagonals on foot: a three-quarter body, the front (or back) torso with its far shoulder cut
  // away over the profile's legs and arm (with only the head turned, SE, E and NE were one pose)
  const tq = view === 'side' && opts?.turn && !mounted ? s.torso[opts.turn] : null;
  const body = tq ? { rows: tq.rows.map((r) => r.slice(2)), ax: tq.ax - 2, ay: tq.ay } : s.torso[view];
  const torso = small ? shorter(body, body.rows.length >= 6 ? [2, 3] : [2], 5) : body;
  const arm = small ? shorter(s.arm, [2], 5) : s.arm;
  const hv = view === 'side' && opts?.turn ? opts.turn : view;
  const headP = small ? shorter(s.head[hv], [Math.max(1, s.head[hv].ay - 4)], 5) : s.head[hv];
  const shield = s.shield && small ? { front: shorter(s.shield.front, [3, 4], 6), side: shorter(s.shield.side, [3, 4], 6) } : s.shield;
  // the rider's waist rests on the mount's back
  const waist = mounted ? size - 1 - s.mount!.seat : legY - 1;
  const torsoY = waist - (torso.rows.length - 1) + bob;
  const neck = torsoY - 1;
  if (mounted) {
    const poses = s.mount![view];
    d.put(poses[act === 'walk' ? frame % poses.length : 0], cx, size - 1, m, 0);
    // in profile the rider sits back toward the beast's haunches, so its head leads (centred on a
    // squat boar, the side view was a box with no front)
    if (view === 'side') cx += s.mount!.riderDx ?? 0;
  }
  const swing = act === 'attack' ? Math.min(2, frame) : -1;
  const weaponP = s.weapon?.[swing < 0 ? 0 : swing];
  const weapon = weaponP && small ? trimShaft(weaponP, 5) : weaponP;
  const hx = s.handX ?? -4;
  // weapon hand: front view on the viewer's left, back view mirrored, side view at the chest
  // the arm swings through the walk: the weapon hand a pixel higher on the second passing step (the two
  // passing frames were one pose, so a 4-frame walk showed three)
  const handY = torsoY + arm.ay + (act === 'walk' && frame % 4 === 2 ? -1 : 0);
  const handF = { x: cx + hx, y: handY };
  const handB = { x: cx - 1 - hx, y: handY };
  const handS = { x: cx + 3, y: handY };
  const load = carry && s.carry ? (carry === 'lumber' ? s.carry.lumber : s.carry.gold) : null;

  // back-most first
  // seen from behind, the weapon is the front view's mirror image
  // a blow struck up-screen: the weapon heaved up over the head, then brought down (drawn at rest it
  // never moved; the swing frames' diagonals hid behind the back)
  // a bow is never put under the body (the torso goes on after these and covered it: archers lost their
  // bow from behind, walking away and while drawing); it goes on after the torso instead
  const isBow = s.weapon === bow || s.weapon === shortbow;
  const late: (() => void)[] = [];
  if (view === 'up' && s.weapon) {
    const w0 = small ? trimShaft(s.weapon[0], 5) : s.weapon[0];
    const put = (dx = 0) => d.put(w0, handB.x + dx, handB.y + (swing === 1 ? -2 : swing === 2 ? 1 : 0), m, 0, true);
    // (a bow slung out past the shoulder: at the hand its stave lay inside the back's outline)
    if (isBow) late.push(() => put(4));
    else put();
  }
  if (view === 'down' && load) d.put(load, cx + 3, torsoY - 2, m, 0.5);
  // the kite shield hangs on the far arm, peeking out behind the back
  // (a tower shield carried before the body in profile: behind it, the Pier Guard showed only his maul)
  if (view === 'side' && shield && !s.shieldFore) d.put(shield.side, cx - 3, torsoY + 1, m, 0);
  // (in front of the weapon arm too: under it, the maul's arm and head hid the slab's face and cross)
  if (view === 'side' && shield && s.shieldFore) late.push(() => d.put(shield.side, cx + 3, torsoY + 1, m, 6.5));
  if (mounted) {
    /* legs hidden by the mount */
  } else if (s.robe) {
    // the robe exactly as tall as the legs it hides, so it meets the waist (two rows short, both outlines
    // closed over the gap and every robed figure wore a band of solid ink at the knees)
    d.put(robeFit(s.robe, leg.rows.length), cx + (act === 'walk' ? [0, 1, 0, -1][frame % 4] : 0), foot, m, 1); // the hem swings with the stride
  }
  else d.put(leg, cx, legY, m, 1);
  // (later puts cover earlier ones: the pack goes behind the body, except seen from behind)
  // walking away on a diagonal, the weapon rides on the far shoulder behind the body: the outline then
  // breaks the other side from the toward-camera diagonal (SE and NE were one silhouette)
  // (not an archer: walking away with the bow on the far shoulder, he drew it in the near hand, and the bow
  // jumped hands every time he stopped to shoot)
  // (no longer for anyone: the weapon rode the far shoulder at rest but struck from the near hand, and it
  // jumped hands every time a unit walking away began to fight)
  const farArm = false;
  if (farArm) {
    d.put(reach(arm), cx - 4, handY, m, 0.4, true);
    if (weapon) {
      const put = (x: number) => d.put(weapon, x, handY, m, 0.4);
      if (isBow) late.push(() => put(cx - 8));
      else put(cx - 4);
    }
  }
  // an archer's draw in profile goes behind the body, so the tabard stays in view (drawn over it, the arm
  // blanked the team colour on every shot); the bow still reaches out past the outline
  const bowDraw = view === 'side' && swing >= 0 && (s.weapon === bow || s.weapon === shortbow);
  if (bowDraw) {
    d.put(reach(arm), cx + 3, handY, m, 0.4);
    // (three pixels further forward than the hand: anchored at it, the drawn bow lay inside the body's
    // outline and every archer shot empty-handed)
    if (weapon) late.push(() => d.put(weapon, cx + 6, handY, m, 0.4));
  }
  if (s.pack && view !== 'up') d.put(s.pack[view], cx, torsoY, m, 0.5);
  d.put(torso, cx, torsoY, m, 2);
  for (const f of late) f();
  const fore = s.mount?.fore?.[view];
  if (fore) d.put(fore, cx, size - 1, m, 2.5);
  // the weapon shares its arm's group: a 1px haft or blade crossing the arm would otherwise ink
  // over the whole limb at this size
  if (view === 'down') {
    d.put(arm, handF.x, handF.y, m, 3);
    // a resting bow is held out at the side, clear of the body (over the torso it vanished into the cloth)
    // (the windup is raised over the helm, so it goes on after the head, below; under it, a broad
    // brute's axe vanished and his swing read as a flinch)
    if (weapon && swing !== 1) {
      d.put(weapon, handF.x - ((s.weapon === bow || s.weapon === shortbow) && swing < 0 ? 3 : 0), handF.y, m, 3);
      // the fist closed over the haft (put first, the haft ran through the hand and the hand was gone)
      if (!isBow) d.put(fistOf(arm), handF.x, handF.y, m, 3);
    }
    if (shield) d.put(shield.front, cx - hx, torsoY + 1, m, 4);
  } else if (view === 'up') {
    // the weapon arm from behind, swinging with the walk (with no arm the back view's passing frames were
    // one pose)
    if (!mounted) d.put(arm, handB.x, handB.y, m, 3, true);
    if (shield) d.put(shield.front, cx + hx - 1, torsoY + 1, m, 4);
  }
  // in profile the weapon arm swings in front of the face when striking, but rests behind it
  // (so a bow string or haft never hides the face); the rest pose is drawn blade-outward for the
  // front view, so it is mirrored here to face forward
  const front = swing >= 0;
  if (view === 'side' && !farArm && !bowDraw) {
    d.put(reach(arm), handS.x, handS.y, m, front ? 6 : 4.4);
    // an archer at rest holds the bow out before him, its arc forward (laid mirrored along his body, the
    // stave read as a stick and the archer as a spearman)
    // (every weapon: a staff laid behind the head left a robed figure with no focus, a pick behind the cap a
    // worker with no tool, and a club or pike behind the shoulder a soldier who passed for an archer)
    const restBow = !front;
    // (bows unmirrored, arc forward; anything else mirrored as before, blade forward clear of the head: laid
    // unmirrored, the Marauder's axe blade lay over his dark helm and vanished)
    if (weapon) d.put(weapon, handS.x + (restBow && isBow ? 1 : restBow ? 2 : 0), handS.y, m, front || restBow ? 6 : 4.4, !front && !(restBow && isBow));
  }
  d.put(headP, cx, neck, m, 5);
  if (view === 'down' && weapon && swing === 1) d.put(weapon, handF.x, handF.y, m, 6);
  if (s.pack && view === 'up') d.put(s.pack.up, cx, torsoY, m, 6);
  if (load && view === 'up') d.put(load, cx + 1, torsoY + 1, m, 8);
  if (load && view === 'side') d.put(load, cx - 3, torsoY + 1, m, 8);
  const out = d.render({ volume: true });
  // (inked like the rest, a ring this small closed into a striped cap: the Whitesinger's halo read as a hat)
  if (s.halo) {
    // three rows over the head's outline: a full bar, the two ends with the sky between, a full bar
    // (a row of sky between ring and head, and in the ramp's violet, not its white: close and pale, the ring read
    // as a hat brim)
    const y0 = neck - headP.ay - 5,
      r = view === 'side' ? 2 : 3;
    for (let x = -r; x < r; x++) {
      out.set(cx + x, y0, s.halo[1]);
      out.set(cx + x, y0 + 2, s.halo[0]);
    }
    out.set(cx - r - 1, y0 + 1, s.halo[2]);
    out.set(cx + r, y0 + 1, s.halo[2]);
  }
  return out;
}

/** A heap frame (FigureSpec.heap) on the infantry cell. */
export function heapFrame(s: FigureSpec, settled: boolean): Pix {
  const d = new Doll(CELL, CELL);
  d.put(s.heap![settled ? 1 : 0], CELL / 2, CELL - 2, s.mats, 0);
  return d.render({ volume: true });
}

/**
 * A part with the `drop` rows removed, if it has at least `min` rows (the anchor row moves up by
 * the rows cut above it). Used to take rows out of infantry heads, bodies, arms, robes and shields.
 */
const shortCache = new WeakMap<Part, Map<string, Part>>();
/** A robe cut or let out to `n` rows: middle rows dropped, or the row above the hem repeated. */
const robeCache = new Map<Part, Map<number, Part>>();
function robeFit(p: Part, n: number): Part {
  const R = p.rows.length;
  if (R === n || R < 2) return p;
  let m = robeCache.get(p);
  if (!m) robeCache.set(p, (m = new Map()));
  let r = m.get(n);
  if (!r) {
    if (R > n) r = shorter(p, [1, 2, 3, 4, 5].slice(0, R - n), 0);
    else r = part(p.ax, p.ay + n - R, ...p.rows.slice(0, R - 1), ...Array<string>(n - R).fill(p.rows[R - 2]), p.rows[R - 1]);
    m.set(n, r);
  }
  return r;
}

function shorter(p: Part, drop: number[], min: number): Part {
  if (p.rows.length < min) return p;
  let m = shortCache.get(p);
  if (!m) shortCache.set(p, (m = new Map()));
  const k = drop.join(',');
  let r = m.get(k);
  if (!r) {
    r = part(p.ax, p.ay - drop.filter((j) => j < p.ay).length, ...p.rows.filter((_, j) => !drop.includes(j)));
    m.set(k, r);
  }
  return r;
}

/**
 * A long weapon cut down by up to `n` rows of bare haft (rows that are a single pixel wide),
 * taken from below the grip first, so spears, staves and bows suit a 12px soldier.
 */
const shaftCache = new WeakMap<Part, Part>();
function trimShaft(p: Part, n: number): Part {
  // (never a bow: its stave rows are single pixels too, and trimmed to a stub it vanished at rest)
  if (p.rows.length < 10 || p.rows.some((row) => row.includes('v'))) return p;
  let r = shaftCache.get(p);
  if (!r) {
    const bare = (row: string) => row.replace(/\./g, '').length === 1;
    const below = p.rows.map((row, j) => j).filter((j) => j > p.ay && bare(p.rows[j]));
    const above = p.rows.map((row, j) => j).filter((j) => j < p.ay - 1 && bare(p.rows[j])).reverse();
    // keep a pixel or two of haft below the hand, take the rest from the middle of the upper haft
    const cut = [...below.slice(1), ...above.slice(Math.floor(above.length / 3))].slice(0, n);
    r = part(p.ax, p.ay - cut.filter((j) => j < p.ay).length, ...p.rows.filter((_, j) => !cut.includes(j)));
    shaftCache.set(p, r);
  }
  return r;
}

/** The weapon arm in profile: the hanging arm bent forward at the elbow, still anchored at the hand. */
const reachCache = new WeakMap<Part, Part>();
/** The arm's last row (the hand) alone, anchored where it sits in the arm. */
const fistCache = new WeakMap<Part, Part>();
function fistOf(arm: Part): Part {
  let f = fistCache.get(arm);
  if (!f) fistCache.set(arm, (f = part(arm.ax, arm.ay - (arm.rows.length - 1), arm.rows[arm.rows.length - 1])));
  return f;
}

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
/** A halberd: spike and axe blade high on a long shaft, held upright at rest; raised, then chopped down. */
const halberd: [Part, Part, Part] = [
  P(1, 15, '.w..', '.ww.', '.www', 'wwww', '.www', '.ww.', '.d..', '.d..', '.d..', '.d..', '.d..', '.d..', '.d..', '.d..', '.d..', '.d..', '.d..', '.d..', '.d..', '.d..'),
  // the windup: heaved up and back over the shoulder at full length (a short diagonal read as a sword)
  P(11, 10, 'ww..........', 'www.........', 'wwdw........', '.ww.d.......', '.....d......', '......d.....', '.......d....', '........d...', '.........d..', '..........d.', '...........d'),
  // the strike: a full-length chop forward and down at 45° (a level thrust hid half its shaft behind
  // the body and read as a 6px stub)
  P(3, 3, 'd..........', '.d.........', '..d........', '...d.......', '....d......', '.....d.....', '......d.ww.', '.......dwww', '........ww.', '.........w.'),
];
export const spear: [Part, Part, Part] = [
  P(1, 14, '.w.', 'www', '.w.', '.t.', '.t.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.'),
  P(3, 5, '........w', '.......ww', '......tt.', '.....d...', '....d....', '...d.....', '..d......', '.d.......', 'd........'),
  P(5, 1, '...........w.', 'dddddddddttww', '...........w.'),
];
/**
 * A longbow as tall as its archer (13 rows), in profile facing right: wood bowed forward, string
 * behind. `pull` draws the string back to the chest; `arrow` nocks one. The rest pose is mirrored so
 * the wood faces outward in the front view (profile views mirror it back).
 */
/** A longbow taller than the archer, its upper limb past his head: at 13 rows it hid in his outline. */
function longbow(pull: boolean, arrow: boolean, mirror = false, n = 17): Part {
  const rows: string[] = [];
  for (let r = 0; r < n; r++) {
    const e = Math.min(r, n - 1 - r);
    const b = e === 0 ? 2 : e === 1 ? 3 : e <= 3 ? 4 : 5;
    const st = pull ? Math.round((Math.abs(r - (n - 1) / 2) / ((n - 1) / 2)) * 2) : 2;
    const row = Array(8).fill('.');
    // the stave in pale ash ('v'), so the bow reads as an arc off the dark body; the pale string ('y') only
    // when drawn (at rest its gap to the stave filled with ink, a black bar down the archer)
    if (e > 0 && pull) row[st] = 'y';
    row[b] = 'v';
    if (arrow && r === (n - 1) / 2) for (let i = st + 1; i < 8; i++) if (row[i] === '.') row[i] = 'w';
    rows.push(mirror ? row.reverse().join('') : row.join(''));
  }
  return P(mirror ? 2 : 5, Math.round(n * 0.65), ...rows);
}
/** Fuse fire, kept under the red→team swap's test (an orange past it turned a Lionguard fuse cyan). */
export const FIRE = [0x96681c, 0xc8902c, 0xe8b040, 0xffd870];
/** Pale ash for bow staves: light enough to read as an arc against a dark archer. */
export const ASH = [0x6a5a42, 0x8e7a5a, 0xb09a76, 0xccb892];
export const bow: [Part, Part, Part] = [longbow(false, false, true), longbow(true, true), longbow(false, false)];
/** A short bow (the Thornwild's): half the longbow's height, so the two archers aren't one silhouette. */
export const shortbow: [Part, Part, Part] = [longbow(false, false, true, 11), longbow(true, true, false, 11), longbow(false, false, false, 11)];
/** A tall staff topped with a 3-wide, 4-row `top`. */
// the cast: the staff lifted high, then planted with a thump (swung level, its 1px haft fell between the
// shrink's kept rows and the caster was left holding an orb in mid-air)
const shaft16 = Array(16).fill('.d.');
export const staff = (top: [string, string, string, string]): [Part, Part, Part] => [
  P(1, 13, ...top, ...shaft16),
  P(1, 16, ...top, ...shaft16),
  P(1, 12, ...top, ...shaft16),
];
/** The hexer's staff: a horned skull with glowing eyes on a tall haft. */
// (a witch-light over the skull: a pale tip alone gave the Hexer no focus at 1:1)
const SKULL = ['.nen.', 'nenen', '.nnn.', '.ndn.'];
const skullStaff: [Part, Part, Part] = [
  P(2, 13, ...SKULL, ...Array(16).fill('..d..')),
  P(2, 16, ...SKULL, ...Array(16).fill('..d..')),
  P(2, 12, ...SKULL, ...Array(16).fill('..d..')),
];
/** A miner's pick held upright, its curved head at face height. */
export const pick: [Part, Part, Part] = [
  // the head a solid T standing over the worker's own (a thin hooked head at face height never read at 1:1)
  // (two rows thick: one row of steel over the cap was taken for a feather)
  P(2, 10, 'wwwww', 'wwdww', 'w.d.w', '..d..', '..d..', '..d..', '..d..', '..d..', '..d..', '..d..', '..d..', '..d..'),
  P(1, 4, '..www', '..dww', '..d.w', '.d...', '.d...', 'd....'),
  P(0, 1, '......w', 'ddddddw', '......w'),
];
/** Haul on the back: a gold sack or a bundle of logs. */
export const carry = {
  gold: P(3, 2, '..bb..', '.bbbb.', 'bbggbb', 'bggggb', '.bbbb.'),
  lumber: P(4, 1, 'dddddddd', 'dddddddd', '.dddddd.'),
};

// ---------------------------------------------------------------------------
// Crown Halberdier: crested helm, steel pauldrons over a team tabard, a halberd held high

export const FOOTMAN: FigureSpec = {
  mats: { h: R.steel, i: R.iron, t: R.team, g: R.gold, b: R.leather, l: R.iron, s: R.skin, w: R.steel, d: R.wood },
  head: {
    down: P(3, 5, '..tt..', '.hhhh.', 'hhhhhh', 'hksskh', 'hssssh', '.ssss.'),
    up: P(3, 5, '..tt..', '.hhhh.', 'hhhhhh', 'hhhhhh', 'hhhhhh', '.iiii.'),
    side: P(3, 5, '.tt....', 'hhhhh..', 'hhhhhh.', 'ihhhskh', 'iihssss', '.iisss.'),
  },
  torso: {
    down: P(5, 0, '.hhtttthh.', 'hhtttttthh', '.itttttti.', '.itttttti.', '.itttttti.', '.ssttttss.'),
    up: P(5, 0, '.hhtttthh.', 'hhtttttthh', '.itttttti.', '.itttttti.', '.itttttti.', '.ssttttss.'),
    side: P(3, 0, '..ttt..', '.tttttt', 'itttttt', '.ttttt.', '.btttb.', '.ttttt.'),
  },
  arm: P(1, 4, 'hhh', 'hhh', '.ii', '.ii', '.ss'),
  // the Halberdier's polearm, held upright well over the helm (lore: a levy with a polearm and a
  // breastplate); two-handed, so no shield. With a short sword he read as a generic footman.
  weapon: halberd,
};

// ---------------------------------------------------------------------------
// Horn marauder: hulking orc, horned black helm, spiked pauldrons, bare arms, a huge axe

export const MARAUDER: FigureSpec = {
  build: 'stout',
  handX: -6,
  mats: { h: R.dark, o: R.orc, t: R.team, a: R.hide, b: R.leather, l: R.hide, s: R.orc, w: R.steel, d: R.wood, n: R.bone, f: R.fur },
  // (horns a pixel past the helm, not out to the cell's edge: as wide as his body he looked a chibi toy)
  // the chin rests on a dark collar (sunk a row into the shoulders, he had no head): a hunched brute under a
  // horned helm, with a jaw wider than the brow and two bone tusks either side of a dark mouth
  head: {
    // a red band round the helm, seen from every side (at 2-5 px of team colour on his diagonals the
    // commonest Tuskborn carried his side only in his ring), tusks curling up outside the jaw (inside it they were lost and he had no face), a braid down his back
    // (the tusks two pixels thick where they leave the jaw: at one they were lost at play scale)
    // (tusks three rows tall from the jaw corners up past the cheeks: shorter, under the helm and band, the
    // Marauder read as a tanned Viking)
    // (the tusks inside the jaw's corners, rising past the lip: on the outline they read as ears or hair)
    down: P(5, 7, '.n......n.', '.nnhhhhnn.', '..tttttt..', '.ookookoo.', 'oooooooooo', 'onoooooono', 'onOOOOOOno', '..oooooo..'),
    // (a topknot over the helm from behind: with his head sunk in his shoulders, the back view was a barrel)
    up: P(5, 7, '.n..ff..n.', '.nnhffhnn.', '..tttttt..', '.hhhffhhh.', '.hhhffhhh.', 'ooooffoooo', 'ooooffoooo', '.oooffooo.'),
    side: P(3, 7, '.n........', '.nnhhh....', '..tttttt..', '.hhhhhhko.', '..hhooooon', '..oooonOnn', '..oooooono', '...oooooo.'),
  },
  // spiked black pauldrons over thick bare arms; a dark hide jerkin, a team mantle and a team-dyed kilt
  // (a fur kilt left the team colour a small patch on a near-black body)
  torso: {
    // a dark hide collar under the jaw, then a team mantle across the shoulders and a team kilt below a
    // leather belt (his head sank into an olive chest, a headless box; a sash slung corner to corner read
    // on the red side as sword cuts)
    // (no team mantle: band, mantle, armband and kilt stacked four red stripes, and a crowd read as tyres)
    down: P(8, 0, 'nhnhaaaaaaaahnhn', 'hhhhaaaaaaaahhhh', 'oookaaaaaaaakooo', 'aaakaaaaaaaakaaa', 'oookbbbbbbbbkooo', '....tttttttt....'),
    // (from behind, hide across the shoulders and only the kilt in team: three bands stacked, he was a barrel)
    up: P(8, 0, 'nhnhaaaaaaaahnhn', 'hhhhaaaaaaaahhhh', 'oookaaaaaaaakooo', 'aaakaaaaaaaakaaa', 'oookbbbbbbbbkooo', '....tttttttt....'),
    side: P(5, 0, '.nhnhaaa..', 'nhhhtttta.', 'hhhhaaaaa.', '.aaaaaaaa.', '.abbbbbba.', '.tttttttt.'),
  },
  // a team armband: in profile the pauldrons and arm hid his sash, and his side carried no colour
  arm: P(2, 4, 'nhnh', 'hhhh', 'tttt', 'ttt.', 'ooo.'),
  weapon: axe,
};

// ---------------------------------------------------------------------------
// Crown

/** Burlap, pale and coarse: the Serf's sack. */
const SACKCLOTH = [0x6a5a40, 0x8a7856, 0xa8966e, 0xc2b088];
export const SERF: FigureSpec = {
  squat: true,
  // a team-dyed hood over an undyed tunic and a leather apron: the worker's own read, not a soldier's
  // tabard (in the team tunic he was the same grey-blue figure as the halberdier and the bowman)
  mats: { h: R.team, c: R.cloth, t: R.team, b: R.leather, l: R.leather, s: R.skin, w: R.steel, d: R.wood, g: R.gold, q: SACKCLOTH },
  head: {
    down: P(4, 5, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.skssks.', '.ssssss.', '..ssss..'),
    up: P(4, 5, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.hhhhhh.', '.ssssss.', '..ssss..'),
    side: P(4, 5, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '..ssssss', '..ssssks', '...ssss.'),
  },
  torso: {
    down: P(5, 0, '..tttttt..', '.cccccccc.', 'cccbbbbccc', 'cccbbbbccc', 'cccbbbbccc', 'sscbbbbcss'),
    up: P(5, 0, '..tttttt..', '.cccccccc.', 'cccccccccc', 'cccccccccc', 'cbbbbbbbbc', 'sscccccccs'),
    side: P(3, 0, '.tttt..', 'cccccc.', 'cccbbb.', '.ccbbb.', '.cccbb.', '.ccccc.'),
  },
  arm: P(1, 4, 'cc', 'cc', 'cc', 'cc', 'ss'),
  weapon: pick,
  carry,
  // a burlap sack humped on his back (with only a pick over the shoulder, five peoples' workers were one doll)
  pack: { down: P(-2, 4, '..qq...', '.qqqqq.', 'qqqqqqq', 'qqqqqqq', 'qqqqqqq', '.qqqqq.'), side: P(10, 4, '..qq...', '.qqqqq.', 'qqqqqqq', 'qqqqqqq', 'qqqqqqq', '.qqqqq.'), up: P(3, 4, '..qq...', '.qqqqq.', 'qqqqqqq', 'qqqqqqq', 'qqqqqqq', '.qqqqq.') },
};

export const LONGBOWMAN: FigureSpec = {
  build: 'lean',
  // grey-brown wool, not dark leather: in leather under the grade the archer read as a black column
  // (a steel-grey hood: moss green was the Thornwild's material, and he read as one of theirs)
  mats: { h: R.iron, t: R.team, b: R.cloth, l: R.cloth, s: R.skin, w: R.steel, d: R.wood, c: R.cloth, n: R.bone, v: ASH, y: R.bone },
  head: {
    down: P(3, 5, '..hh..', '.hhhh.', 'hhsshh', 'hksskh', 'hssssh', '.hhhh.'),
    up: P(3, 5, '..hh..', '.hhhh.', 'hhhhhh', 'hhhhhh', 'hhhhhh', '.hhhh.'),
    side: P(3, 5, 'hh.....', 'hhhhh..', 'hhhhhh.', 'hhhssss', 'hhhssks', '.hhhss.'),
  },
  torso: {
    down: P(5, 0, '.hhhhhhhh.', 'bhtttttthb', 'bttttttttb', 'bttttttttb', 'ssttttttss', '.tttttttt.'),
    up: P(5, 0, '.hhhhhnnh.', 'hhtttttthh', 'bttttttttb', 'bttttttttb', 'ssttttttss', '.tttttttt.'),
    side: P(3, 0, 'nhhh...', 'bhttth.', 'bbtttt.', '.btttt.', '.btttb.', '.tttt..'),
  },
  arm: P(0, 4, 'bb', 'bb', 'bb', 'bb', 'ss'),
  weapon: bow,
};

export const MAGUS: FigureSpec = {
  mats: { h: R.purple, t: R.team, g: R.gold, s: R.skin, d: R.wood, e: [0x4e88c8, 0x7ab0e8, 0xbfe0ff, 0xe8f4ff], n: R.bone },
  head: {
    // a deep cowl with a team band, the face in its shadow over a grey beard (a pointed wizard's hat was a
    // storybook mage, too cartoon for a grim war-mage)
    down: P(4, 5, '...hh...', '..hhhh..', '.hhhhhh.', 'hhtttthh', 'hskssksh', 'hhsssshh', '.hnssnh.', '.hnnnnh.', '..nnnn..', '...nn...'),
    up: P(4, 5, '...hh...', '..hhhh..', '.hhhhhh.', 'hhtttthh', 'hhhhhhhh', 'hhhhhhhh', '.hhhhhh.'),
    side: P(4, 5, '..hh....', '.hhhh...', 'hhhhhh..', 'hhtttth.', 'hhhssks.', 'hhhssss.', '.hhnsss.', '..hnnnn.', '...nnn..', '...nn...'),
  },
  torso: {
    down: P(5, 0, '.hhhhhhhh.', 'hhkttttkhh', 'hhkttttkhh', 'hhkttttkhh', 'sskttttkss', '..thhhht..'),
    up: P(5, 0, '.hhhhhhhh.', 'hhkttttkhh', 'hhkttttkhh', 'hhkttttkhh', 'sskttttkss', '..hhhhhh..'),
    side: P(3, 0, '.hhhh..', 'hhtttt.', '.htttt.', '.gtttgg', '.htttt.', '.hhhht.'),
  },
  robe: P(5, 4, '.hthhhhth.', '.hthhhhth.', 'hhthhhhthh', 'hhthhhhthh', 'gggggggggg'),
  arm: P(1, 4, 'hhh', 'hhh', 'hhh', '.hh', '.ss'),
  weapon: staff(['geg', 'eee', 'geg', '.g.']),
  // a bound grimoire in the off hand, gold-clasped: his mark beside the tall hat (the casters shared an outline)
  shield: {
    front: P(2, 0, 'kkkk.', 'khhgk', 'khhhk', 'kgghk', 'kkkk.'),
    side: P(1, 0, 'kk', 'hg', 'hh', 'kk'),
  },
};

/** A keg on the back (v pale stave, u band, f fuse fire): over the shoulder head-on, behind in profile, on one shoulder blade from behind (the team panel shows beside it). */
// a tall powder keg on his back, standing a head over his own with a team hoop and a lit fuse: the
// sapper's outline from every side (a keg at the shoulder kept the Serf's outline, and the two were one unit)
// (a cord with a small spark off to one side: a three-pronged flare read as a gold crown)

export const SAPPER: FigureSpec = {
  build: 'stout',
  squat: true,
  // a pale keg with a bright steel band and a burning fuse (fire may be saturated): a brown keg on brown
  // leather vanished, and he read as a serf
  // (the keg dark staved oak, its steel hoops bright: pale with a team band it was a blue and white bundle, and
  // charcoal-grey a rock)
  mats: { h: R.steel, n: R.bone, s: R.skin, t: R.team, b: R.leather, l: R.leather, d: R.wood, w: R.steel, c: R.cloth, g: R.gold, v: [0x5a4028, 0x7a5a38, 0x9a784c, 0xb89664], f: FIRE, u: [0x22201e, 0x2e2a26, 0x3c3630, 0x4e463e] },
  head: {
    down: P(4, 4, '.hhhhhh.', 'hhhhhhhh', '.ssssss.', '.skssks.', 'nnssssnn', 'nnnnnnnn', '.nnnnnn.', '..nnnn..'),
    up: P(4, 4, '.hhhhhh.', 'hhhhhhhh', '.hhhhhh.', '.ssssss.', '.ssssss.'),
    side: P(4, 4, '.hhhhhh.', 'hhhhhhhh', '..sssss.', '..ssskss', '..snnnnn', '..nnnnnn', '...nnnn.', '....nn..'),
  },
  torso: {
    down: P(5, 0, '.bbbbbbbb.', 'bbttttttbb', 'bbkttttkbb', 'bbkttttkbb', 'sskttttkss', '..cccccc..'),
    up: P(5, 0, '.bbbbbbbb.', 'bbttttttbb', 'bbkttttkbb', 'bbkttttkbb', 'sskttttkss', '..cccccc..'),
    side: P(4, 0, '.bbbbb..', 'bbbtttb.', 'bbbtttb.', '.cctttc.', '.ggtttg.', '.cccccc.'),
  },
  arm: P(1, 4, 'bbb', 'bbb', '.bb', '.bb', '.ss'),
  // a powder keg held at the hip, lit fuse
  weapon: [
    // a keg wider than his hip, so it breaks his outline (at 5px it hid in the body and he read as a serf)
    // (team-painted hoops: 0.7% of him was team colour, and the keg itself is the thing to see)
    // (bright steel hoops on the black keg, not team paint: in team colour on the dark wood it read as a rock)
    // (held out at his side, clear of the body: hugged to the chest it read as a sack)
    // (a barrel's outline: bulging between two dark iron hoops near its ends, on lighter oak; steel hoops on dark
    // oak in alternate rows shaded to one grey lump, a bowl or an anvil in blind tests)
    P(5, 9, '...f...', '...f...', '...g...', '.vvvvv.', '.uuuuu.', 'vvvvvvv', 'vvvvvvv', 'vvvvvvv', '.uuuuu.', '.vvvvv.', '...s...'),
    P(5, 9, '....f..', '...ff..', '...g...', '.vvvvv.', '.uuuuu.', 'vvvvvvv', 'vvvvvvv', 'vvvvvvv', '.uuuuu.', '.vvvvv.', '...s...'),
    P(1, 3, '.vvvvvv..', 'vuvvvuv..', 'vuvvvuvff', 'vuvvvuv..', '.vvvvvv..'),
  ],
  // (one keg, in hand: with a second slung on his back, the two grey lumps read as axe heads or pauldrons)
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
    down: P(5, 0, '..tttttt..', 'otttttttto', 'okttttttko', 'okttttttko', 'okttttttko', '..aaaaaa..'),
    up: P(5, 0, '..tttttt..', 'otttttttto', 'okttttttko', 'okttttttko', 'okttttttko', '..aaaaaa..'),
    side: P(3, 0, '.ttt...', 'tttttt.', 'tttttt.', '.ttttt.', '.attta.', '.aaaaa.'),
  },
  arm: P(1, 4, 'oo', 'oo', 'oo', 'aa', 'oo'),
  weapon: pick,
  carry,
  // a lumpy hide sack of ore slung high on the back, bone-tied: from behind he and the Serf were one figure
  pack: {
    // (a great sack, wider than he is and up past his shoulders: a fist-sized one left him the Marauder's
    // outline)
    down: P(-2, 8, '..ff..', '.ffff.', 'ffnfff', 'ffffff', 'fnffff', 'ffffff', '.ffff.'),
    side: P(9, 8, '..ff...', '.fffff.', 'ffnffff', 'fffffff', 'fnfffff', 'fffffff', '.fffff.'),
    up: P(4, 6, '...ff...', '..ffff..', '.ffnfff.', 'ffffffff', 'fffnffff', 'ffffffff', '.ffffff.'),
  },
};

/** Ranged: leaner than the marauder but still broad, hide hood with a team crest, fur mantle, a long spear. */
// a team-dyed quiver of javelins, the points standing out of it (a bare bundle of three read as a pitchfork)
// (only the points over the rim: tall tips over a bare bundle read as a pitchfork, even in a quiver)
// (a hide quiver with the team on its strap: all red with pale ticks, it read as a red box)
const JAVELINS = ['w.w.w', 'w.w.w', 'd.d.d', 'bbbbb', 'bdbdb', 'ttttt', 'bdbdb', 'bbbbb', '.bbb.'];
export const SPEARHURLER: FigureSpec = {
  build: 'lean',
  mats: { h: R.hide, o: R.orc, l: R.hide, s: R.orc, t: R.team, a: R.hide, b: R.leather, w: R.steel, d: R.wood, f: R.fur, n: R.bone },
  head: {
    down: P(4, 6, '...tt...', '..htth..', '.hhtthh.', 'hhhhhhhh', 'hokookoh', 'noooooon', 'nnOOOOnn', '.oooooo.'),
    up: P(4, 6, '...tt...', '..htth..', '.hhtthh.', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'oohhhhoo', '.oooooo.'),
    side: P(3, 6, '..ttt....', '.hhhhh...', 'hhhhhhh..', 'hhhhhko..', 'hhhooooo.', 'hhoonOn..', '.hoooonoo', '..oooooo.'),
  },
  torso: {
    // team on fur shoulder mantles and the kilt, hide on the chest (a centred red square read as a lamp)
    down: P(6, 0, 'tttoooooottt', 'tttaaaaaattt', 'oookaaaakooo', 'aaakaaaakaaa', 'oookaaaakooo', '...tttttt...'),
    up: P(6, 0, 'tttoooooottt', 'tttaaaaaattt', 'oooaaaaaaooo', 'aaaaaaaaaaaa', 'oooaaaaaaooo', '...tttttt...'),
    side: P(4, 0, 'tttt....', 'tttaaah.', '.hhaaah.', '.hhaaah.', '.tttttt.', '.tttttt.'),
  },
  arm: P(1, 4, 'ttt', 'fff', 'ooo', 'aaa', 'oo.'),
  handX: -5,
  weapon: spear,
  // a bundle of javelins over the shoulder, points above his head, team-wrapped: the thrower's tell (with
  // one spear held upright he read as a Drudge with a tool)
  pack: { down: P(-3, 8, ...JAVELINS), side: P(7, 8, ...JAVELINS), up: P(7, 8, ...JAVELINS) },
};

/** Caster: hunched under a bent black hood, glowing eyes, bone necklace, a skull staff. */
export const HEXER: FigureSpec = {
  // hooded with two bone horns, standing tall in a robe to the ground (hunched squat, he was the third
  // stocky orc beside the Drudge and the Marauder)
  // a dusky grey-violet hood and cloak: in the near-black ramp his back views were a black blob
  mats: { h: [0x2a2430, 0x403848, 0x585064, 0x726a80], o: R.orc, t: R.team, n: R.bone, d: R.wood, e: [0x2f7a28, 0x57b03a, 0x98e05a, 0xe0ffb0], s: R.orc, k: R.dark },
  head: {
    down: P(4, 6, 'n......n', 'n.hhh..n', 'nhhhhhhn', 'hhhhhhhh', 'hheooehh', 'hnoooonh', 'hnOOOOnh', '.hooooh.'),
    up: P(4, 6, 'n......n', 'n.hhh..n', 'nhhhhhhn', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', '.hhhhhh.'),
    side: P(3, 6, 'n........', 'nhhh.....', 'nhhhhh...', 'hhhhhhhh.', 'hhhhhoeo.', 'hhhhoooo.', 'hhhonOn..', '.hhooono.'),
  },
  torso: {
    down: P(5, 0, '.hhnnnnhh.', 'hhtttttthh', 'hhkttttkhh', 'hhkttttkhh', 'ookttttkoo', '..thhhht..'),
    up: P(5, 0, '.hhhhhhhh.', 'hhtttttthh', 'hhkttttkhh', 'hhkttttkhh', 'ookttttkoo', '..hhhhhh..'),
    side: P(3, 0, 'hhhhn..', 'hhtttt.', 'hhtttt.', '.tttttt', '.htttt.', '.hhhht.'),
  },
  robe: P(5, 4, '.hthhhhth.', '.hthhhhth.', 'hhthhhhthh', 'hhthhhhthh', 'hhhhhhhhhh'),
  arm: P(1, 4, 'hhh', 'hhh', 'hhh', '.hh', '.oo'),
  weapon: skullStaff,
  // a skull fetish hung on his back, its sockets lit (from behind he was a dark cylinder, a bin)
  pack: { down: P(0, 0, '.'), side: P(6, -1, 'nn', 'en', 'nn'), up: P(2, -1, '.nnn.', 'nenen', '.nnn.', '..n..') },
};

/** Sapper: squat, hide cap with brass goggles pushed up, a team bandolier, a black bomb with a lit fuse. */
// (lit iron, not black, and a fuse burning three pixels high: black on his dark hide it was found by elimination)
const BOMB = ['....ff.', '....k..', '...kd..', '.hhhhh.', 'hnnhhhh', 'hnhhhhh', 'uuuuuuu', 'hhhhhhh', 'hhhhhhh', '.hhhhh.'];
export const BLASTKIN: FigureSpec = {
  build: 'stout',
  squat: true,
  // an iron bomb with a highlight and a burning fuse (black on brown, it vanished and he read as a Drudge)
  // a dark iron cap with two short horns over dark goggle lenses and his tusked face, and team-hooped kegs
  // (a team hood over brass goggles read as a tan dome with no face, and with no head he was a rock)
  mats: { o: R.orc, h: R.iron, t: R.team, a: R.hide, b: R.hide, l: R.hide, s: R.orc, w: R.dark, d: R.wood, n: R.bone, g: R.gold, e: [0x4e4028, 0x6a5834, 0x867044, 0xa08a56], f: FIRE, v: ASH, u: R.team },
  head: {
    down: P(5, 5, 'n........n', '.n.hhhh.n.', '.heweeweh.', 'oookookooo', '..noooon..', '..nOOOOn..', '...oooo...'),
    up: P(5, 5, 'n........n', '.n.hhhh.n.', '.heeeeeeh.', 'oohhhhhhoo', '..oooooo..', '..oooooo..', '...oooo...'),
    side: P(4, 5, '.n.......', '..nhhh...', '.hhhhhew.', 'oohhhkoo.', '..ooooooo', '..oonOn..', '...ooono.'),
  },
  torso: {
    down: P(5, 0, '..aaaaaa..', 'ookttttkoo', 'ookttttkoo', 'ookttttkoo', '..tttttt..'),
    up: P(5, 0, '..aaaaaa..', 'ookttttkoo', 'ookttttkoo', 'ookttttkoo', '..tttttt..'),
    side: P(4, 0, '..aaaa..', '.atttta.', 'oaattta.', '.aattta.', '.aattta.'),
  },
  arm: P(1, 4, 'ooo', '.oo', '.oo', '.aa', '.oo'),
  // a big round black bomb with a sputtering fuse
  weapon: [
    // a bomb wider than his fist, so it breaks his outline
    P(3, 9, '....f..', '....f..', '...d...', '.wwwww.', 'wwwwwww', 'wnwwwww', 'wwwwwww', 'wwwwwww', '.wwwww.', '...o...'),
    P(3, 9, '..f....', '..f....', '...d...', '.wwwww.', 'wwwwwww', 'wnwwwww', 'wwwwwww', 'wwwwwww', '.wwwww.', '...o...'),
    P(0, 3, '.wwwww...', 'wwwwwww..', 'wnwwwwwdf', 'wwwwwww..', '.wwwww...'),
  ],
  // a great iron bomb on his back over his head, team-banded, the fuse sputtering: his own outline (with
  // the Lionguard's keg he was their sapper in olive)
  pack: { down: P(-1, 11, ...BOMB), side: P(8, 11, ...BOMB), up: P(7, 11, ...BOMB) },
};

// ---------------------------------------------------------------------------
// Horn Tusk Rider: a marauder on a bristling war-boar

export const TUSK_RIDER: FigureSpec = {
  ...MARAUDER,
  // the boar's own coat, lit along the spine and dark at the belly (in the rider's fur they fused into
  // one lump, and a near-black coat made a rider over a hole); the pale snout and tusks carry the read
  // (the snout a pale, dull hide: salmon-pink read as team red, and dark brown lost the face altogether)
  mats: { ...MARAUDER.mats, h: R.iron, f: [0x342618, 0x4e3a28, 0x6a523a, 0x86684c], n: R.bone, k: R.dark, m: [0x4a4036, 0x6a5e50, 0x8a7e6c, 0xa89a84], q: R.dark, p: [0x7a6656, 0x9a8270, 0xb49c86, 0xcab49c] },
  // a bare iron cap and a boar spear: the horned helm and pale axe were the Marauder's read, and the
  // brightest thing on the sprite, so the rider read as a Marauder on a table
  head: {
    down: P(5, 6, '..........', '...hhhh...', '..hhhhhh..', '.ookookoo.', '.oooooooo.', 'oonoooonoo', 'oonOOOOnoo', '.oooooooo.'),
    up: P(5, 6, '..........', '...hhhh...', '..hhhhhh..', '.hhhhhhhh.', '.hhhhhhhh.', 'oooooooooo', 'oooooooooo', '.oooooooo.'),
    side: P(3, 6, '..........', '...hhh....', '..hhhhhh..', '.hhhhhhko.', '..hhoooooo', '..oooonOn.', '..oooooono', '...oooooo.'),
  },
  weapon: spear,
  mount: BOAR,
};

// ---------------------------------------------------------------------------
// Crown Knight: a plate-armoured rider on a barded warhorse, couched lance

const lance: [Part, Part, Part] = [
  // (at rest slanted forward, a pixel every four rows: dead upright, it cut the rider and his horse in two)
  P(1, 13, '....w', '....w', '..ttd', '...td', '...d.', '...d.', '...d.', '...d.', '..d..', '..d..', '..d..', '..d..', '.d...', '.hd..', '.d...', '.d...', 'd....'),
  P(2, 5, '........w', '.......w.', '.....td..', '....ttd..', '...hd....', '..hh.....', '.d.......', 'd........'),
  P(3, 1, '....h.......', 'ddddhhddddww', '....h..ttt..', '........tt..'),
];

export const KNIGHT: FigureSpec = {
  // a dull bay destrier: brown coat, black mane, tail and hooves (kept under the red→team hue swap's threshold;
  // a brighter tan horse outshone its rider and the team colour)
  mats: { h: R.steel, i: R.iron, t: R.team, g: R.gold, b: R.leather, l: R.steel, s: R.skin, w: R.steel, d: R.wood, c: [0x382a1e, 0x52402e, 0x6c5640, 0x86705a], m: R.dark, f: R.dark, n: R.bone },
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
  mount: HORSE,
};

// ---------------------------------------------------------------------------
// Champions (docs/factions): a mark above their people's ranks, each its own outline

/** A heavy two-handed blade, swung wide: raised, mid-cleave, struck level. */
const greatsword: [Part, Part, Part] = [
  // (a guard wider than the blade: as wide, the sword was a pale bar)
  P(2, 14, '..w..', '.www.', '.www.', '.www.', '.www.', '.www.', '.www.', '.www.', '.www.', 'ggggg', '.gdg.', '..d..', '..d..', '..g..'),
  P(2, 7, '.......ww', '......www', '.....www.', '....www..', '...www...', '..gww....', '.ggg.....', 'd.g......'),
  P(1, 1, '.g..........', 'dgwwwwwwwwww', '.gwwwwwwwwww', '.g..........'),
];
/** A keg with a ribbon bow (docs/PARODY.md): the Lion Knight's Breaching Charge, slung behind the saddle. */
const RIBBON_KEG: Record<View, Part> = {
  // (down at the saddle: slung at the rider's shoulder, the keg read as a second head)
  down: P(-3, -2, '.g.g', '..g.', 'vvvv', 'uvvu', 'vvvv'),
  side: P(8, -2, '.g.g..', '..g...', 'vvvv..', 'uvvu..', 'vvvv..'),
  up: P(1, -2, '.g.g', '..g.', 'vvvv', 'uvvu', 'vvvv'),
};

/**
 * Dame Isolde Varrow, the Lion Knight: worn plate under a gold-maned lion-mask helm, a short blue cloak,
 * a greatsword swung wide, her Breaching Charge behind the saddle with its ribbon, on a pale grey warhorse
 * in the team caparison. Fifty, thirty-one years in the title: dulled steel, not polish.
 */
export const LION_KNIGHT: FigureSpec = {
  ...KNIGHT,
  mats: { ...KNIGHT.mats, h: [0x3e4046, 0x5c5f66, 0x7e8188, 0xa0a2a6], c: [0x4e4e4a, 0x6c6c66, 0x8a8a84, 0xa6a49c], v: ASH, u: R.steel },
  head: {
    // a lion's head for a helm: ear nubs and a ragged mane in two golds round the visor (a smooth gold ring
    // read as a tan blob)
    down: P(3, 7, 'g.tt.g', 'GgttgG', 'gghhgg', 'GhkkhG', 'ghhhhg', 'GghhgG', 'gGggGg', '.G..G.'),
    up: P(3, 7, '..tt..', '.gttg.', 'gghhgg', 'ghhhhg', 'ghhhhg', 'gthhtg', '.tttt.', '..tt..'),
    side: P(3, 7, '.tt....', 'gttg...', 'gghhhh.', 'ghhhkkh', 'ghhhhgh', 'gghhhh.', '.gggh..', '..gg...'),
  },
  weapon: greatsword,
  shield: undefined,
  pack: RIBBON_KEG,
};

/** A war maul: an iron block on a long haft, raised, swinging, struck. */
const maul: [Part, Part, Part] = [
  P(3, 11, '.iiiii.', 'iiiiiii', 'iiiiiii', '.iiiii.', '...d...', '...d...', '...d...', '...d...', '...d...', '...d...', '...d...', '...d...'),
  P(1, 6, '...iiii', '..iiiii', '..iiiii', '...iii.', '..d....', '.d.....', 'd......'),
  P(0, 2, '.......iii', 'dddddddiii', '.......iii', '.......iii'),
];

/**
 * Grandmother Ruk Ninewinters, the Old Tusk: broad and stooped under a bone-and-hide mantle, long tusks
 * ringed with her nine winters in red, milky half-blind eyes, a war-drum on her hip and a maul. Wide and
 * low where the Lion Knight is tall and mounted.
 */
export const OLD_TUSK: FigureSpec = {
  build: 'stout',
  handX: -8,
  mats: {
    ...MARAUDER.mats,
    // a weathered hide a step lighter than the Brutes', so her bone-studded mantle and ringed tusks show
    // (the hood a step darker than the mantle: in one hide her head merged into her shoulders)
    h: [0x2e261e, 0x463a2e, 0x5e4e3e, 0x766452],
    a: [0x4a3e32, 0x665646, 0x84705a, 0x9e8a70],
    // (the maul head in bright steel, so it carries at play zoom like the Brute's axe)
    i: R.steel,
    y: [0x8a8a80, 0xa8a89c, 0xc4c4b6, 0xd8d8cc],
    r: [0x3a0c0a, 0x4e1210, 0x5a1410, 0x5a1410],
  },
  // tusks two pixels thick curving up and out from the jaw corners, a red ring round each, a gap of air
  // between them and the mantle (one-pixel tusks on the jaw's edge merged into the mantle's bone studs)
  head: {
    // long white hair round a lined face with dark eyes, the tusks plain bone (red rings either side of the face read as a
    // second pair of eyes, and a dark hood over a boxy body left no old woman at all)
    down: P(7, 5, '....yyyyyy....', '...yyyyyyyy...', 'nn.yokookoy.nn', 'nn.yooOOooy.nn', '.nnyOOOOOOynn.', '..nnyooooynn..', '....yooooy....'),
    up: P(7, 5, '....yyyyyy....', '...yyyyyyyy...', 'nn.yyyyyyyy.nn', 'nn.yyyyyyyy.nn', '.nnyyyyyyyynn.', '..nnyyyyyynn..', '....yyyyyy....'),
    side: P(4, 5, '.yyyyy.....', 'yyyyyyy....', 'yyyyyoy..nn', 'yyyooooo.nn', 'yyoooOOonn.', '.yoooonnn..', '..oooo.....'),
  },
  torso: {
    // the mantle: hide studded with bone across her shoulders, over the oxblood sash
    // (a column wider each side than a Brute's: a champion, broad and stooped, should outweigh her clan)
    down: P(9, 0, 'nnanaaaaaaaaaanann', 'aaaaaattaaaaafaaaa', 'aoookaattaaaakoooa', 'aaaakaaaattaakaaaa', '.oookaaaaaattkooo.', '.....tttttttt.....'),
    // (the sash across her back too: from behind it hid under her hips and she carried no colour)
    up: P(9, 0, 'nnanaaaaaaaaaanann', 'aaaaaaaaaaaaaaaaaa', 'aoookaattaaaakoooa', 'aaaakaaaattaakaaaa', '.oookaaaaaattkooo.', '.....tttttttt.....'),
    side: P(5, 0, 'nanattta..', 'aaaatttaa.', 'aaaatttaa.', '.aaatttta.', '.aaattttt.', '.tttttttt.'),
  },
  arm: P(2, 4, 'aaaa', 'oooo', 'tttt', 'ooo.', 'ooo.'),
  weapon: maul,
  // a trophy pole on her back, a skull over a team pennant, standing above her head: the champion's
  // outline (a war-drum at her hip read as a hubcap, and she stood no taller than her clan)
  pack: {
    down: P(-5, 10, '.nnn..', '.knk..', '..nttt', '..dttt', '..dtt.', '..dt..', '..d...', '..d...', '..d...', '..d...', '..d...', '..d...', '..d...', '..d...'),
    side: P(6, 10, '.nnn..', '.knk..', '..nttt', '..dttt', '..dtt.', '..dt..', '..d...', '..d...', '..d...', '..d...', '..d...', '..d...', '..d...', '..d...'),
    up: P(9, 10, '.nnn..', '.knk..', '..nttt', '..dttt', '..dtt.', '..dt..', '..d...', '..d...', '..d...', '..d...', '..d...', '..d...', '..d...', '..d...'),
  },
};

// ---------------------------------------------------------------------------
// Lionguard Herald: the spy nobody stops. A serf's build in a borrowed undyed smock and a flat cap
// (no team hood: the serf's is his mark), a satchel on the hip and a clipboard held to the chest. Team
// colour only in a small cloth patch, so he passes in a crowd of the other side's workers.

/** The clipboard: a board, a sheet of paper and an iron clip; at the chest, raised to note something, held out. */
const clipboard: [Part, Part, Part] = [
  // (four wide and pale, a dark clip and two lines of writing: at three wide it was lost at 1:1)
  // (plain paper under a dark clip: ruled with ink it read as letters, a B and an 8)
  // (paper in a dark wooden frame: all pale paper it was a pale square at the default zoom)
  P(2, 3, 'DiiD', 'DnnD', 'DnnD', 'DnnD', 'DnnD', 'DDDD'),
  P(2, 5, 'DiiD', 'DnnD', 'DnnD', 'DnnD', 'DnnD', 'DDDD'),
  P(0, 1, '..iD', 'DnnnD', 'DnnnD', 'DDDDD'),
];

export const HERALD: FigureSpec = {
  squat: true,
  mats: { p: R.leather, c: R.cloth, t: R.team, b: R.leather, l: R.cloth, s: R.skin, n: R.bone, i: R.iron, d: R.wood },
  head: {
    // a team band round the cap, seen from every side (the breast patch hid behind his arm in profile)
    // (the band on the crown of the cap, a brim row of leather under it: at the brim, right over the eyes,
    // it read as a blindfold)
    // a tall-crowned, wide-brimmed hat, the band round its crown (a band on a low cap read as the Serf's
    // and the Sapper's headband: the three were one figure in a blind test)
    down: P(5, 6, '...pppp...', '...pppp...', '...tttt...', 'pppppppppp', '..skssks..', '..ssssss..', '...ssss...'),
    up: P(5, 6, '...pppp...', '...pppp...', '...tttt...', 'pppppppppp', '..ssssss..', '..ssssss..', '...ssss...'),
    side: P(5, 6, '...pppp...', '...pppp...', '...tttt...', 'pppppppppp', '....ssssss', '....ssssks', '.....ssss.'),
  },
  // the satchel strap across the smock, a team patch sewn on the breast
  torso: {
    down: P(5, 0, '..bccccc..', '.ccbcttcc.', 'cccbcttccc', 'ccccbccccc', 'cccccbcccc', 'sscccccbss'),
    up: P(5, 0, '..ccccbc..', '.ccccbccc.', 'ccccbccccc', 'cccbcccccc', 'ccbccccccc', 'sscccccccs'),
    side: P(3, 0, '.bccc..', 'cbcttc.', 'ccbttc.', '.ccbcc.', '.cccbc.', '.ccccc.'),
  },
  arm: P(1, 4, 'cc', 'cc', 'cc', 'cc', 'ss'),
  weapon: clipboard,
  pack: {
    down: P(-4, -3, 'bbb.', 'bbbb', 'bbbb'),
    side: P(6, -3, '.bbb', 'bbbb', 'bbbb'),
    up: P(5, -3, '.bbb', 'bbbb', 'bbbb'),
  },
};

// ---------------------------------------------------------------------------
// Tuskborn Borrowed Dead (Kesk's Loan): a skeleton in whatever it died in, anyone's gear, rusted and
// ill-fitting: a kettle helm slipped over one eye, one rusted pauldron and half a breastplate, a notched
// sword. Hunched, with the waist a bare spine. Team colour is a scrap of grave-cloth at the hips and a
// rag tied on the arm. It is summoned, so it dies into a heap of bones, not a pool of blood.

const RUST = [0x3a2418, 0x5a3e26, 0x7a5a36, 0x94703e];
const PITTED = [0x3a3430, 0x5a4e44, 0x7a6a5a, 0x948270];
/** Grave-cold bone: cooler and greyer than the living's bone trim (in warm bone it read as a peasant in a tunic). */
const DEADBONE = [0x5e5e58, 0x88887e, 0xb0aea2, 0xd0cec0];

export const BORROWED: FigureSpec = {
  build: 'lean',
  mats: { n: DEADBONE, r: PITTED, t: R.team, l: DEADBONE, b: RUST, w: PITTED, g: RUST, d: R.wood },
  head: {
    // a bare skull, sockets and a toothed jaw, and ribs in bold bars (under a rusted helm, with fine ribs, a
    // blind test saw a pale hooded figure, not a skeleton)
    down: P(4, 5, '..nnnn..', '.nnnnnn.', 'nnnnnnnn', 'nkknnkkn', 'nkknnkkn', '.nknknk.'),
    up: P(4, 5, '..nnnn..', '.nnnnnn.', 'nnnnnnnn', 'nnnnnnnn', 'nnnnnnnn', '.nnnnnn.'),
    side: P(2, 5, '.nnn...', 'nnnnn..', 'nnnnnn.', 'nnnkkn.', 'nnnkkn.', '.nnknkn'),
  },
  torso: {
    down: P(4, 0, '.nnnnnn.', 'knknknkn', 'nnnnnnnn', 'knknknkn', '..knnk..', '.tttttt.'),
    up: P(4, 0, '.nnnnnn.', 'nnnnnnnn', 'nnnknnnn', 'nnnknnnn', '..knnk..', '.tttttt.'),
    side: P(3, 0, '.nnnn..', 'knknkn.', 'nnnnnn.', 'knknkn.', '..knk..', '.tttt..'),
  },
  arm: P(1, 4, 'rr', 'tt', '.n', '.n', 'nn'),
  // the notched sword hangs point-down at rest, dragged (held up like a soldier's, every Borrowed Dead
  // seemed to be cheering); raised and struck as anyone's
  weapon: [P(1, 1, '.d.', 'gdg', '.w.', '.w.', '.w.', '.w.', '.w.'), sword[1], sword[2]],
  heap: [
    P(6, 5, '....rrr.....', '...rnnnr....', '...nknkn.n..', '.n..nnnnnn..', 'nnnttttnn.nn', '.nn.tt.nnnn.'),
    P(6, 4, '.....rrr....', '....rnnnn...', '.nn.nknkn.n.', 'nnnnnttnnnnn', '.n.nnttttn.n'),
  ],
};

// ---------------------------------------------------------------------------
// Lionguard Chapel Friar: round and earnest, tonsured, in a coarse undyed habit belted with rope and a
// small team scapular down the front. The handbell in one hand, an open hymnal in the other; his "attack"
// is the hymn: the bell rung overhead, mouth open in song.

const HABIT = [0x3e342a, 0x5a4c3c, 0x76664e, 0x928062];
const ROPE = [0x5a4e34, 0x7a6c4a, 0x9a8a62, 0xb4a47a];

/** The handbell, gripped by its handle: hanging at the side, lifted overhead, rung (tilted). */
const handbell: [Part, Part, Part] = [
  // (held up at the shoulder at rest: hanging at his side it was lost in the habit)
  // (a bell five wide with a flared lip and a dark mouth: three wide it was a pale lump on his shoulder)
  // (rung up clear of him on a short handle, the hand below: held at his shoulder it read as a sack)
  // (rung high on a long handle, above his head: level with his face it read as a torch or a ladle)
  // (a bell seven wide, flaring to a dark mouth: five wide on its handle it read as a torch or a mace)
  P(3, 13, '...g...', '..ggg..', '..ggg..', '.ggggg.', 'ggggggg', '.kkkkk.', '...d...', '...d...', '...d...', '...d...', '...d...', '...d...', '...d...', '...d...'),
  P(3, 15, '...g...', '..ggg..', '..ggg..', '.ggggg.', 'ggggggg', '.kkkkk.', '...d...', '...d...', '...d...', '...d...', '...d...', '...d...', '...d...', '...d...', '...d...', '...d...'),
  P(1, 6, '...ggg', '..gggg', '.gggk.', 'gggg..', '.d....', '.d....', 'd.....'),
];

export const FRIAR: FigureSpec = {
  build: 'stout',
  handX: -5,
  mats: { c: HABIT, y: ROPE, t: R.team, s: R.skin, h: R.leather, g: R.gold, d: R.wood, n: R.bone, b: R.leather, l: HABIT },
  head: {
    // the tonsure: a bald crown over a fringe of hair; the mouth open in song
    down: P(3, 5, '.ssss.', 'hhhhhh', 'hksskh', 'hssssh', '.skks.', '..ss..'),
    up: P(3, 5, '.ssss.', 'hhhhhh', 'hhhhhh', 'hhhhhh', '.hhhh.', '..ss..'),
    side: P(3, 5, '.sss...', 'hhhhh..', 'hhhsks.', 'hhsssss', '.hsskk.', '..sss..'),
  },
  torso: {
    down: P(5, 0, '.ccc' + 'tt' + 'ccc.', 'cccc' + 'tt' + 'cccc', 'cccc' + 'tt' + 'cccc', 'yyyyyyyyyy', 'cccc' + 'tt' + 'cccc', 'sccccccccs'),
    up: P(5, 0, '.ccc' + 'tt' + 'ccc.', 'cccc' + 'tt' + 'cccc', 'cccc' + 'tt' + 'cccc', 'yyyyyyyyyy', 'cccccccccc', 'sccccccccs'),
    // (the scapular over the shoulder too: in profile the bell arm hid its front)
    side: P(3, 0, '.cttc..', 'ccttct.', 'cccctt.', 'yyyyyy.', 'cccctt.', '.ccccc.'),
  },
  // the habit to the ankles, the rope's end hanging at the front
  // (sandals under the hem, not a dark band across it: with one he knelt on a plinth)
  robe: P(5, 4, '.ccccycc..', '.ccccycc..', '.cccccccc.', 'cccccccccc', 'ccbbccbbcc'),
  // a team cuff on the sleeve: in profile the bell arm hid the scapular
  arm: P(1, 4, 'cc', 'cc', 'cc', 'tt', 'ss'),
  weapon: handbell,
  // the open hymnal in the off hand
  shield: {
    // (a dark cover with pale page edges: an open white page with two inked lines read as a cassette)
    front: P(3, 0, 'bbbbbb', 'bnnnnb', 'bbbbbb'),
    side: P(1, 0, 'bb', 'bn', 'bb'),
  },
};
