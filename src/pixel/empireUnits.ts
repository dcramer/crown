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
import { ASH, SAPPER, carry, figure, type FigureSpec } from './dollUnits';
import { CHARGER, HORSE } from './mounts';
import { Pix } from './Pix';
import { STRIKE, buckle, flipX, teamed, tint, topple } from './mw';
import type { FrameSet, MWFrames } from './mwUnits';

const P = part;

// ---------------------------------------------------------------------------
// Materials

/** Undyed brown wool: the Monk's habit (the bible's Habit ramp, its four lighter steps). */
const HABIT = [0x382618, 0x4e3622, 0x664830, 0x7e5c3e];
/** Padded linen: the archers' and the Crossbowman's jacks and coifs. Never white. */
const QUILT = [0x4e483e, 0x6a6354, 0x878070, 0xa29a86];
/**
 * The levy's quilt: pale undyed linen, lit about L* 67-71, a step under the Long Swordsman's surcoat and yellower, its
 * quilting forced dark (the knight stays the brighter, crisper white).
 */
const LEVY = [0x7a735f, 0x979079, 0xaba38b, 0xb6ae96];
const CAP = [0x3e2c20, 0x5a4230, 0x765a42, 0x907456];
const HAIR = [0x2a1e16, 0x3e2c1e, 0x584030, 0x6e5440];
/** Mail: ringed with forced-dark pixels in the parts, so it reads as mail, not cloth. */
const MAIL = [0x34363a, 0x50545a, 0x6e7278, 0x8e9296];
/** Plate, the Imperious Age's: brighter and cleaner than the line's steel. */
const PLATE = [0x4a4e54, 0x767c84, 0xa4aab0, 0xc8ccca];
/** The Militia's cudgel: pale knotted ash, so it shows against the gambeson. */
const CUDGEL = [0x6a5038, 0x8e7050, 0xae9068, 0xc8ae84];
const ROPE = [0x5e5440, 0x7a6e54, 0x968a6c, 0xb0a484];
/** A relic's pale gold glow. */
const GLOW = [0xa08040, 0xc8a858, 0xe0c878, 0xf0e0a8];
/** The bowmen's hoods and coifs: dark wool, the dark top over the surcoat's white. */
const HOOD = [0x221c16, 0x30281f, 0x42372a, 0x564838];
/** Caparison skirts: dark dyed wool, the Cavalierish's. */
const WOOL = [0x2c2a2e, 0x403c40, 0x585256, 0x6e686a];
const BAY = [0x382a1e, 0x52402e, 0x6c5640, 0x86705a];
const WHITE = [0x8a887e, 0xaeaaa0, 0xcac6b8, 0xdedacc];
/** Dame Isolde's charger: a dapple grey, a step under her white housing. */
/** The lining of Dame Isolde's cape, deep slate (L* 25-35): the dark between her white cape and her white horse. */
const SLATE = [0x2c3037, 0x3a3f47, 0x454b54, 0x50565f];
const DAPPLE = [0x6c6a66, 0x8c8984, 0xaba7a0, 0xc4c0b6];
/** The Empire's white: an off-white linen surcoat, lit about L* 75 (never pure white), from the Long Swordsman on. */
const SURCOAT = [0x8a8474, 0xaca592, 0xc0b9a2, 0xcac3ac];
/** The cavalry's housings: off-white a step under the surcoat, so the rider stays the brightest white. */
const SHIELD_FACE = [0x7c7768, 0x9c9684, 0xb0aa96, 0xbab4a0];
/** The Villein's undyed fawn wool, yellower and lighter than the Monk's habit. */
const FAWN = [0x4a3c2a, 0x66543a, 0x82704e, 0x9c8a66];
/** The archers' green-brown jerkin. */
const JERKIN = [0x2e3224, 0x434634, 0x5c5c44, 0x747056];
/** Dame Isolde's hair, grey at the temples: thirty-one years on. */
const GREYHAIR = [0x5e5a54, 0x807a70, 0xa09a8e, 0xbab4a8];
/** The Villein's straw hat: dull and a step darker than his linen, so the surcoat stays his lightest thing. */
const STRAW = [0x3e3420, 0x56482c, 0x6e5e3c, 0x84724c];
/** The Villein's burlap sack. */
const BURLAP = [0x4a4030, 0x665a42, 0x847658, 0x9e906e];
/** The turnip tops out of the sack's mouth: drab olive-brown earth, a step under the burlap (green is the Elms'). */
const TOPS = [0x302e20, 0x46432e, 0x5c583e, 0x716a4e];
/** The Monk's crook lamp, dim amber (under the team swap's red test; the Hymn's ring is his bright light). */
const LAMP = [0x6a5430, 0x8a7040, 0xb09050, 0xc8a860];
/**
 * The dye shaded a step lighter, for colour set on pale linen or worn low on dark hose: at night the dye's darkest
 * step sank into the cloth round it (the darker sides, teal and violet, lost to the body under the night grade), and
 * on the bowmen's and the Villein's small crosses it held no 3×3 for the dark seats.
 */
const DYE_SOFT = [R.team[0], R.team[1], R.team[1], R.team[2]];

// ---------------------------------------------------------------------------
// Weapons and tools, anchored at the grip: raised (idle/walk), mid-swing, struck

/** The Militia's cudgel: a knotted club, iron-studded. */
// (its head as broad as his own: a knob a stick wide read as a bow stave at 1×)
const club: [Part, Part, Part] = [
  // (low over the kite's rim, never over his head)
  P(2, 10, '.ooo.', 'ooioo', 'ooooo', 'oiooo', 'ooooo', '.ooo.', '..d..', '..d..', '..d..', '..d..', '..d..'),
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
  // (carried low over the kite's rim, its point at his shoulder, never over his head: raised on the diagonal at rest it
  // stood over his helm, and only the wind-up may lift it)
  plot([
    ...trace([2, -2], [12, -5]).flatMap(([x, y]): [number, number, string][] => [[x, y, 'w'], [x, y + 1, 'w']]),
    [0, -2, 'g'], [1, -1, 'g'], [2, 0, 'g'], [0, 0, 'd'], [-1, 1, 'g'],
  ]),
  P(2, 10, '...........ww', '..........www', '.........www.', '........www..', '.......www...', '......www....', '.....www.....', '....www......', '..g.ww.......', '..ggw........', '.ggg.........', '.dg..........', 'g............'),
  P(1, 1, '.g..w..............', 'dgwwwwwwwwwwwwwwwwww', '.gwwwwwwwwwwwwwwwwww', '.g..w..............'),
];
/**
 * The lance carried upright, its swallow-tailed team pennon high over his helm (the outline pass: the cavalry's shape is
 * a level horse with an upright lance; leant, its pennon was beside his head). Drawn mirrored at rest in profile, so the
 * pennon flies back.
 */
const UPRIGHT = P(0, 21, 'w....', 'w....', 'dtttt', 'dttt.', 'dtttt', ...Array<string>(19).fill('d....'));
/** A lance coming down: the shaft up and forward from the hand at 45°, `up` rows, the pennon under its head, the butt `butt` behind. */
function lowered(up: number, butt: number): Part {
  const pts: [number, number, string][] = trace([-butt, butt], [up, -up]).map(([x, y]) => [x, y, 'd']);
  for (const [x, y] of trace([up - 4, -up + 3], [up - 2, -up + 3])) pts.push([x, y, 't'], [x - 1, y + 1, 't']);
  pts.push([up, -up, 'w'], [up + 1, -up - 1, 'w'], [0, 0, 'a']);
  return plot(pts);
}
/** The Knight's lance: upright, lowered, levelled for the charge with the pennon under its head. */
const lance: [Part, Part, Part] = [
  UPRIGHT,
  // (coming down and levelled, its head well out past the horse's: at the old length it lay along the neck and the
  // charge had no lance in outline)
  lowered(10, 3),
  P(3, 1, '....a...................', 'ddddaaddddddddddddddddww', '....a..........tttt.....', '................ttt.....', '.................t......'),
];
/** The Scout's light spear, a team pennon under the head: the Scout's flag where the Knight carries a shield. */
const lightSpear: [Part, Part, Part] = [
  // (upright, its pennon high over his helm, as the Knight's)
  P(1, 20, '.w...', 'www..', '.wtt.', '.dttt', '.dtt.', '.dt..', ...Array<string>(18).fill('.d...')),
  lowered(9, 3),
  P(5, 1, '..................w.', 'ddddddddddddddddttww', '...............ttt..', '................t...'),
];
/**
 * Dame Isolde's greatsword, swung wide. At rest it is raised, leaning out about 45° (forward in profile, the part
 * mirrored there): upright, it was the cavalry's lance and she read as a knight on a white horse (the r13 blind read).
 */
const greatsword: [Part, Part, Part] = [
  plot([
    ...trace([-2, -2], [-11, -11]).flatMap(([x, y]): [number, number, string][] => [[x, y, 'w'], [x + 1, y, 'w'], [x, y + 1, 'w']]),
    [-12, -12, 'w'],
    ...trace([-3, 1], [1, -3]).map(([x, y]): [number, number, string] => [x, y, 'g']),
    [0, 0, 'd'], [1, 1, 'd'], [2, 2, 'g'],
  ]),
  P(2, 7, '.......ww', '......www', '.....www.', '....www..', '...www...', '..gww....', '.ggg.....', 'd.g......'),
  P(1, 1, '.g..........', 'dgwwwwwwwwww', '.gwwwwwwwwww', '.g..........'),
];
/** A Monk's crook, a head taller than he is: carried, lifted for the Hymn, planted. */
// (the hook curled out, away from him, and as wide as his head: curled in over his own head it was a stick)
// (a small lamp hung in the hook, dim amber: the Hymn's ring is his bright light)
const CROOK = ['.ddd.', 'd...d', 'x...d', 'x...d', '....d', ...Array<string>(26).fill('....d')];
/** The crook leaning forward, `k` columns a row from its foot (the cast's: raised high and forward). */
const leaning = (k: number) => {
  const n = CROOK.length,
    w = 5 + Math.round((n - 1) * k);
  return CROOK.map((r, j) => {
    const s = Math.round((n - 1 - j) * k);
    return '.'.repeat(s) + r + '.'.repeat(w - 5 - s);
  });
};
// (the outline pass: planted beside him with its lit hook well over his head; for the cast lifted high, then raised
// high and forward. Lifted straight up and held out, the hook ran off the top of his cell and never moved)
// (the leant crook's grip: its shaft's column on the hand's row, 21 under the top)
const LEANT = 4 + Math.round((CROOK.length - 22) * 0.25);
const crook: [Part, Part, Part] = [P(4, 19, ...CROOK), P(4, 21, ...CROOK), P(LEANT, 21, ...leaning(0.25))];
/** The cast leant outward head-on (the crook is on the viewer's left there), forward in profile. */
const CROOK_OUT = P(leaning(0.25)[0].length - 1 - LEANT, 21, ...leaning(0.25).map((r) => [...r].reverse().join('')));

// ---------------------------------------------------------------------------
// The bowmen's span (docs/factions/DISTINCTNESS.md, "The outline pass"): the arm and the bow out level from the
// shoulder, wider than the man, where the line's mass is low and in front (the kite). Drawn as a pose, not a part:
// the arm, the limbs, the string, the arrow and the drawing arm laid point by point.

type Pt = [number, number];
/** The pixels of a line from a to b. */
function trace(a: Pt, b: Pt): Pt[] {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))));
  return Array.from({ length: n + 1 }, (_, i) => [Math.round(a[0] + ((b[0] - a[0]) * i) / n), Math.round(a[1] + ((b[1] - a[1]) * i) / n)] as Pt);
}
/** Pixels laid in order (a later one over an earlier), as one part anchored at (0, 0). */
function plot(pts: [number, number, string][]): Part {
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs),
    y0 = Math.min(...ys);
  const g = Array.from({ length: Math.max(...ys) - y0 + 1 }, () => Array<string>(Math.max(...xs) - x0 + 1).fill('.'));
  for (const [x, y, c] of pts) g[y - y0][x - x0] = c;
  return P(-x0, -y0, ...g.map((r) => r.join('')));
}

/**
 * A shot's pose, in the torso's frame (its top centre at 0, 0; forward is +x, down +y). The bow arm runs from
 * `shoulder` to the fist at `hold` (the grip, or a crossbow's stock); the bow stands at `grip` across the `aim` (its
 * angle below level), `half` rows a limb, the tips set back `depth` (the draw's weight) and flicked forward `flick`
 * (a recurve's). The string is drawn `nock` back from the grip, the arrow laid on it, the drawing arm's elbow at
 * `elbow`. A crossbow (`stock`) lays its stock from the nock to the prod and its string to a nut two short of it.
 */
interface Shot {
  shoulder: Pt;
  grip: Pt;
  hold?: Pt;
  aim: number;
  half: number;
  depth: number;
  flick: number;
  nock: number;
  arrow: boolean;
  elbow?: Pt;
  stock?: boolean;
}
/** `sx`: the forward axis scaled about the shoulder (a turned facing's foreshortening; negative, mirrored). */
function shot(o: Shot, sleeve: string, sx = 1): Part {
  const a: Pt = [Math.cos(o.aim), Math.sin(o.aim)],
    b: Pt = [-a[1], a[0]];
  const G = o.grip;
  const limb = (k: number): Pt => {
    const t = Math.abs(k) / o.half;
    const back = o.depth * t * t - (t > 0.7 ? (o.flick * (t - 0.7)) / 0.3 : 0);
    return [G[0] + b[0] * k - a[0] * back, G[1] + b[1] * k - a[1] * back];
  };
  const top = limb(-o.half),
    bot = limb(o.half);
  const N: Pt = [G[0] - a[0] * o.nock, G[1] - a[1] * o.nock];
  const pts: [number, number, string][] = [];
  const lay = (ps: Pt[], c: string, thick = false) => {
    for (const [x, y] of ps) {
      pts.push([x, y, c]);
      if (thick) pts.push([x, y + 1, c]);
    }
  };
  if (o.elbow) lay(trace(o.elbow, N), sleeve, true);
  // the string: to the nock, or to a crossbow's nut, or braced straight between the tips
  const nut: Pt = o.stock ? [G[0] - a[0] * 2, G[1] - a[1] * 2] : N;
  if (o.nock > 0) lay([...trace(top, nut), ...trace(bot, nut)], 'y');
  else lay(trace(top, bot), 'y');
  if (o.stock) lay(trace(N, G), 'd', true);
  for (let k = -o.half; k < o.half; k++) lay(trace(limb(k), limb(k + 1)), 'v');
  lay([top, bot].map((p) => p.map(Math.round) as Pt), 'n');
  if (o.arrow) {
    const head: Pt = [G[0] + a[0] * 3, G[1] + a[1] * 3];
    lay(trace(N, head), 'd');
    lay([head.map(Math.round) as Pt], 'w');
  }
  const fist = o.hold ?? G;
  lay(trace(o.shoulder, fist), sleeve, true);
  lay([fist.map(Math.round) as Pt], 's', true);
  if (o.elbow) lay([N.map(Math.round) as Pt], 's');
  const sh = o.shoulder[0];
  return plot(pts.map(([x, y, c]) => [Math.round(sh + (x - sh) * Math.abs(sx)) * Math.sign(sx), Math.round(y), c]));
}

/** No arm of its own: the pose's part holds it (shot). */
const NO_ARM = P(0, 4, '.', '.', '.', '.', '.');

/**
 * The quiver on the back, its arrows spiking up behind the far shoulder, fanned so they stay apart in the outline
 * (low at the hip, the quiver vanished into the body; one bundle on the back was the footman's hump).
 */
const QUIVER_PTS: [number, number, string][] = [
  ...trace([-2, 5], [-4, 0]).flatMap(([x, y]): [number, number, string][] => [[x, y, 'b'], [x - 1, y, 'b']]),
  ...trace([-4, -1], [-4, -4]).map(([x, y]): [number, number, string] => [x, y, 'y']),
  ...trace([-5, -1], [-8, -4]).map(([x, y]): [number, number, string] => [x, y, 'y']),
];
const quiverAt = (sx: number, dy = 0) => plot(QUIVER_PTS.map(([x, y, c]) => [x * Math.sign(sx), y + dy, c]));

/** The turned body (the three-quarter facing's: the front torso with its far side cut). */
const turnedTorso = (t: Part): Part => ({ rows: t.rows.map((r) => r.slice(2)), ax: t.ax - 2, ay: t.ay });

/**
 * A bowman in his three poses (nocked low and forward on the march and at rest, at full draw, just loosed), each a
 * span at the shoulder. Facing S the body turns three-quarter (the turned torso, the bow out on the far side,
 * foreshortened), so the span still shows; from behind the same, over his back. `headOn` reshapes the bow facing S
 * (the Archer's: a D with its string, upright, and the quiver's tips low behind the same shoulder; its flicked limbs
 * and the quiver across from it made a winged figure with three points about the head).
 */
function bowman(spec: FigureSpec, nocked: Shot, drawn: Shot, loosed: Shot, headOn?: Partial<Shot>[]): FigureSpec {
  const sleeve = spec.arm.rows[2].replace(/\./g, '')[0];
  const posed = (o: Shot, i: number): FigureSpec => ({
    ...spec,
    weapon: undefined,
    bowlike: false,
    offHand: true,
    arm: NO_ARM,
    torso: { ...spec.torso, down: turnedTorso(spec.torso.down) },
    pack: { side: merged(quiverAt(1), shot(o, sleeve)), down: headOn ? merged(quiverAt(-1, 3), shot({ ...o, ...headOn[i] }, sleeve, 0.7)) : merged(quiverAt(1), shot(o, sleeve, 0.7)), up: merged(shot(o, sleeve), quiverAt(1)) },
  });
  const [rest, aim, loose] = [nocked, drawn, loosed].map(posed);
  return { ...rest, strike: (view, i, turn) => figure([rest, aim, loose, aim][i], view, 'walk', 0, undefined, { turn }) };
}

/** The Archer's recurve: short, its tips flicked forward. Nocked low and forward on the diagonal, drawn to the ear. */
const RECURVE = { half: 8, flick: 1 };
const ARCHER_SHOTS: [Shot, Shot, Shot] = [
  { shoulder: [3, 1], grip: [12, 3], aim: 0.3, ...RECURVE, depth: 2.5, nock: 6, arrow: true, elbow: [4, 4] },
  { shoulder: [3, 0], grip: [11, 0], hold: [10, 0], aim: 0, ...RECURVE, depth: 3, nock: 10, arrow: true, elbow: [-5, -1] },
  // (just loosed, the string still coming home: braced straight, the bow was a bar beside him, a pole)
  { shoulder: [3, 0], grip: [11, 0], hold: [10, 0], aim: 0, ...RECURVE, depth: 2.5, nock: 5, arrow: false, elbow: [-5, -1] },
];
/** Facing S, the recurve as a D: braced upright out at arm's length at rest (clear of him), drawn and loosed beside him. */
const ARCHER_HEAD_ON: Partial<Shot>[] = [
  { aim: 0, flick: 0, half: 6, depth: 3, grip: [16, 4], nock: 0, arrow: false, elbow: undefined },
  { flick: 0, grip: [14, 0], hold: [13, 0] },
  { flick: 0, grip: [14, 0], hold: [13, 0] },
];
/** The Longbowman's stave: taller than he is, strung and bent, held out at arm's length; drawn, a long shallow arc. */
const STAVE = { half: 12, flick: 0 };
const LONGBOW_SHOTS: [Shot, Shot, Shot] = [
  { shoulder: [3, 1], grip: [11, 0], aim: 0.1, ...STAVE, depth: 3.5, nock: 4, arrow: true, elbow: [3, 4] },
  { shoulder: [3, 0], grip: [13, 0], hold: [12, 0], aim: 0, ...STAVE, depth: 3, nock: 12, arrow: true, elbow: [-5, -1] },
  { shoulder: [3, 0], grip: [13, 0], hold: [12, 0], aim: 0, ...STAVE, depth: 3, nock: 6, arrow: false, elbow: [-5, -1] },
];
/** The crossbow: carried low and forward on the diagonal, levelled at the shoulder, the prod across its head. */
const XBOW = { half: 3, flick: 0, stock: true, arrow: false };
const XBOW_SHOTS: [Shot, Shot, Shot] = [
  { shoulder: [3, 1], grip: [12, 4], hold: [7, 3], aim: 0.15, ...XBOW, depth: 1, nock: 10, elbow: [2, 5] },
  { shoulder: [3, 0], grip: [12, 0], hold: [8, 0], aim: 0, ...XBOW, depth: 1, nock: 11, elbow: [-4, 1] },
  { shoulder: [3, 0], grip: [12, -1], hold: [8, -1], aim: -0.1, ...XBOW, depth: 0, nock: 11, elbow: [-4, 1] },
];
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
// The Empire's body (round 13, docs/factions/DISTINCTNESS.md: 1.1 the old doll's height, 0.9 its width). The Gnash
// are broad and low; an Empire man is a small head (five wide, not six) on narrow shoulders (nine, not ten) over long
// legs (seven rows, not five), a point on top: a tall man, not a taller hat. Feet to crown, the line and the bowmen
// stand 20-21 art px against the old doll's 19 and 11 wide against 12; the Monk 24 under his robe, the Villein 18, bent.

/** Every Empire man on foot but the Villein and the Monk: two rows let into the legs, a lean stance, the narrow shoulder. */
const TALL = { cell: 28, long: 2, build: 'lean' as const, handX: -3 };

// ---------------------------------------------------------------------------
// The Villein

/**
 * The surcoat's skirt over his thighs, `n` rows from the waist (`body` torso rows above it), the cross's strip run down
 * it to the hem, carried with `pack` (a pack goes on over the legs, so the skirt hides the hips and the shins stride
 * below it). A surcoat to the knee is the people's white panel: cut at the belt, it was a band under the head and
 * the cross was a few pixels between the arms.
 */
function skirted(pack: Record<View, Part>, body: number, n: number): Record<View, Part> {
  const rows = (w: string, last: string) => [...Array<string>(n - 1).fill(w), last];
  const front = P(5, -body, ...rows('..eetttee.', '.eEetttEe.'));
  return { down: merged(front, pack.down), up: merged(front, pack.up), side: merged(P(3, -body, ...rows('.ettte.', '.Ettte.')), pack.side) };
}

/**
 * The Villein's sack (the outline pass): undyed burlap, lumpy, its neck tied with leather; a third of his height and
 * more, rising behind his head. Never round: a round shape behind a man is the Gnash Conscript's shield (pass 4b's
 * read). The mattock rides head-down inside its outline: lashed across it, past its edge, it was a crossbowman's stock
 * (the r13 blind read).
 */
// (a load, lumpy, its neck tied and a turnip's top poking out of its mouth, no higher than the lump beside it)
const SACK_SIDE = ['..n.n....', '...nb.qq.', '.qqbbqqqq', 'qqqqqQqqq', 'qqqqqqqqq', '.qqqqqQqq', 'qqqqqqqqq', 'qqQqqqqqq', '.qqqqqqq.', '..qqq.qq.'];
const SACK_FRONT = ['....n.n....', '.qq..b..qq.', 'qqqqbbbqqqq', 'qqqqqQqqqqq', 'qqqqqqqqqqq', '.qqqQqqqqqq', 'qqqqqqqqqqq', 'qqqqqqqqqQq', '.qqqqqqqqq.', '..qqq..qq..'];
/** The mattock lashed on: a haft down the sack from its neck, the iron slanting across its foot (never a level bar). */
const lashed = (top: Pt, foot: Pt, iron: [Pt, Pt]): [number, number, string][] => [...trace(top, foot).map(([x, y]): [number, number, string] => [x, y, 'd']), ...trace(...iron).map(([x, y]): [number, number, string] => [x, y, 'w'])];
const sackOf = (rows: string[], ax: number, ay: number, tool: [number, number, string][]) => merged(P(ax, ay, ...rows), plot(tool));
const SACK: Record<View, Part> = {
  // (on his back, out behind him and up over his head; the haft upright down the sack's back, the iron at its foot)
  side: sackOf(SACK_SIDE, 10, 8, lashed([-8, -5], [-8, -1], [[-9, -1], [-7, 1]])),
  // (head-on, behind him and over his far shoulder)
  down: sackOf(SACK_FRONT, 0, 8, lashed([2, -5], [2, -1], [[1, -1], [3, 1]])),
  // (from behind, slung over his left shoulder: square on his back, he was the Man-at-Arms' kite from behind)
  up: sackOf(SACK_FRONT, 9, 8, lashed([-7, -5], [-7, -1], [[-8, -1], [-6, 1]])),
};

/**
 * Bent 20-30° at the waist under the sack: in profile the torso leans forward, two columns over its five rows (about 27°), and the
 * head hangs low, ahead of his toes (head-on and from behind the head sinks into the shoulders).
 */
const leant = (p: Part, cols: number[]): Part => {
  const w = Math.max(...p.rows.map((r, j) => r.length + cols[j]));
  return { ...p, rows: p.rows.map((r, j) => ('.'.repeat(cols[j]) + r).padEnd(w, '.')) };
};

/**
 * The mattock at work, from shoulder height to the ground (never over his head: raised high, it was the line's blade):
 * taken off the sack and held low, cocked back over his shoulder, struck into the ground before him.
 */
const mattock: [Part, Part, Part] = [
  plot([...trace([0, 0], [4, 3]).map(([x, y]): [number, number, string] => [x, y, 'd']), ...trace([5, 1], [5, 5]).map(([x, y]): [number, number, string] => [x, y, 'w'])]),
  plot(lashed([0, 0], [-5, -5], [[-7, -4], [-4, -7]])),
  plot(lashed([0, 0], [5, 4], [[6, 2], [6, 6]])),
];

const VILLEIN: FigureSpec = {
  long: 0,
  // (the hand off the surcoat's white, as the bowmen's)
  handX: -6,
  // a wide, flat, low-crowned straw hat with the side's band on its crown, the people's surcoat in undyed linen (the
  // levy's, a step under the soldiers' white) with the side's cross on it over fawn wool sleeves, a big burlap sack on
  // his back with the mattock lashed to it
  overhead: true,
  mats: { t: DYE_SOFT, e: LEVY, h: STRAW, c: FAWN, b: R.leather, l: CAP, s: R.skin, f: HAIR, w: R.steel, d: R.wood, g: R.gold, q: BURLAP, n: TOPS },
  head: {
    // (the brim the widest thing about him, low, its edges drooping a row below its middle: a level brim is the Company's
    // mark, and a flat bright line across the head read as a crossbow at 3x, the empire9 read; the band round the crown
    // is his alone, DISTINCTNESS.md 9b492e33 and 4c)
    // (head-on the head sits on the collar, not sunk to the chest: sunk, it hid all but two rows of the linen, his people
    // read; in profile it hangs low and forward, ahead of his toes)
    down: P(7, 4, '.....hhhhh.....', '.....ttttt.....', '..hhhhhhhhhhh..', 'hhh..fkskf..hhh', '.....fsssf.....', '......sss......'),
    up: P(7, 4, '.....hhhhh.....', '.....ttttt.....', '..hhhhhhhhhhh..', 'hhh..fffff..hhh', '.....fffff.....', '......fff......'),
    // (its back end two wide and a column further back: at work the near arm comes up before the face, and its ink
    // took a one-pixel end)
    side: P(2, 2, '...hhhh....', '...tttt....', '.hhhhhhhhh.', 'hh..fsks..h', '....fsss...', '.....ss....'),
  },
  // (a short body, a row under the line's: the hand stands a head under the soldiers he feeds)
  torso: {
    // (pass 4b: the strip three wide with two of white either side, the bar one row: a solid cross was the line's)
    // (no belt head-on: inked, it cut the panel in two at 1x; the linen runs unbroken from the collar to the hem)
    down: P(5, 0, '..eetttee.', '.ettttttte', '..eetttee.', '..eetttee.', '..eetttee.'),
    up: P(5, 0, '..eetttee.', '.ettttttte', '..eetttee.', '..bbtttbb.', '..eetttee.'),
    // (bent: the back humped under the sack, the chest thrust forward over his feet, the cross on the side panel)
    side: leant(P(3, 0, 'eettee.', 'ttttttt', 'eetttee', 'bbtttbb', 'eetttee'), [2, 2, 1, 1, 0]),
  },
  arm: P(1, 4, 'tt', 'tt', 'cc', 'cC', 'ss'),
  carry,
  pack: skirted(SACK, 5, 2),
  // the work: the mattock off the sack, cocked back at his shoulder, struck into the ground, cocked again
  // (he stoops a row into the blow: the swing alone, beside his sack, hardly changed him, least of all from the front)
  strike: (view, i, turn) => {
    const p = figure(view === 'down' ? SWINGING_FRONT : SWINGING, view, 'attack', [0, 1, 2, 1][i], undefined, { turn });
    return i === 2 ? stooped(p) : p;
  },
};
/** A frame lowered a row, its feet kept on the ground line. */
function stooped(p: Pix): Pix {
  const q = new Pix(p.w, p.h);
  for (let y = p.h - 3; y >= 0; y--) for (let x = 0; x < p.w; x++) q.px[(y + 1) * p.w + x] = p.px[y * p.w + x];
  for (let x = 0; x < p.w; x++) if (p.px[(p.h - 2) * p.w + x]) q.px[(p.h - 2) * p.w + x] = p.px[(p.h - 2) * p.w + x];
  return q;
}
/** At work the sack keeps its place and the mattock comes off it into his hands. */
const SWINGING: FigureSpec = { ...VILLEIN, weapon: mattock, pack: skirted({ side: P(10, 8, ...SACK_SIDE), down: P(0, 8, ...SACK_FRONT), up: P(9, 8, ...SACK_FRONT) }, 5, 2) };
/** Head-on the blow lands beside his feet on the mattock's side, out from him (struck before him, it was inside his outline). */
const SWINGING_FRONT: FigureSpec = { ...SWINGING, weapon: [mattock[0], plot(lashed([0, 0], [-5, -6], [[-8, -5], [-4, -8]])), plot(lashed([0, 0], [-4, 5], [[-6, 4], [-6, 8]]))] };

// ---------------------------------------------------------------------------
// The Militia line: one man re-equipped every Age, from levy to knight, behind one dark kite (docs/factions/
// DISTINCTNESS.md, "The line in a pack"): the one Empire role whose front is dark, so a pack reads as a wall of dark
// kites set in white. The side's cross is on the kite's face and nowhere else on him.

/**
 * The dye's middle-to-light steps: the line's cross, on the kite's dark face (the one place the dye is lighter than
 * what's round it).
 */
const DYE_LIGHT = [R.team[1], R.team[2], R.team[2], R.team[3]];
/** The kite's faces by Age, one value: tarred plank, iron, blued steel. */
const TAR = [0x201912, 0x2e241a, 0x3e3124, 0x504030];
/** The kite's back: dark wood, a step over the tarred face. */
const BACKWOOD = [0x2a2018, 0x3e3024, 0x524030, 0x64503c];
const IRON_FACE = [0x1e1f23, 0x2c2e34, 0x3c3f46, 0x51555c];
const BLUED = [0x181c28, 0x232a3a, 0x30394e, 0x424d66];
/** The blued steel rim: light, so the dark kite keeps its outline at night. */
const BLUED_RIM = [0x56627a, 0x7a879e, 0xa2aec2, 0xc8d0dc];

const LINE_MATS: Mats = { v: TAR, r: ROPE, u: BACKWOOD, a: R.leather, s: R.skin, f: HAIR, c: QUILT, t: DYE_LIGHT, b: R.leather, l: R.cloth, h: R.steel, m: MAIL, w: R.steel, d: R.wood, o: CUDGEL, g: R.gold, i: R.iron, p: PLATE, e: SURCOAT };

/**
 * The kite, the line's in every Age: the biggest shape on the man, chin to shin, held across his body with its dark
 * face ('v') to us under a light rim ('r') and the side's cross on it; in profile two-thirds as wide as tall. Walking
 * away its back is dark wood ('u'), showing past him. The Age changes only the face's finish and the rim. `bash`:
 * shoved out as the blow lands (behind it, the sword's stroke hardly showed head-on).
 */
const kite = (bash: boolean) => ({
  // (11 wide, over his whole body from below the shoulders to the shin: 9 wide on the shield arm, its face was two
  // dark pixels either side of the cross and the kite read as a blue strip)
  front: P(6, bash ? 1 : 2, 'rrrrrrrrrrr', 'rvvvtttvvvr', 'rtttttttttr', 'rtttttttttr', 'rvvvtttvvvr', 'rvvvtttvvvr', 'rvvvtttvvvr', '.rvvtttvvr.', '.rvvtttvvr.', '..rvtttvr..', '...rvtvr...', '....rrr....'),
  side: P(bash ? 2 : 4, 0, 'rrrrrrrrr', 'rvvtttvvr', 'rtttttttr', 'rtttttttr', 'rvvtttvvr', 'rvvtttvvr', '.rvtttvr.', '.rvtttvr.', '..rvtvr..', '...rvr...', '....r....'),
  // (walking straight away its back, off to the shield-arm side so it shows past him; on the diagonals away its face
  // still turns to the camera, across his body)
  back: {
    up: P(7, 0, 'rrrrrrrrrrr', 'ruuuuuuuuur', 'ruuuuuuuuur', 'ruuuuuuuuur', 'ruuuuuuuuur', 'ruuuuuuuuur', '.ruuuuuuur.', '.ruuuuuuur.', '..ruuuuur..', '...ruuur...', '....rrr....'),
  },
});
const KITE = kite(false), KITE_BASH = kite(true);
/** The braced stance: the line's feet set wide under the kite (the bowmen and the hand stand lean). */
const LINE = { ...TALL, build: 'normal' as const, overhead: true, shield: KITE, shieldFore: true, shieldOver: true };

const MILITIA: FigureSpec = {
  ...LINE,
  mats: { ...LINE_MATS, c: LEVY },
  // a peaked leather cap over a padded linen coif (bare, the face was half the man; in a hood of the side's dye, a
  // packed line was a row of red heads), its peak the line's point
  head: {
    down: P(2, 5, '..a..', '.aaa.', 'aaaaa', 'ckskc', 'csssc', '.ccc.'),
    up: P(2, 5, '..a..', '.aaa.', 'aaaaa', 'ccccc', 'cCcCc', '.ccc.'),
    side: P(2, 5, '..aa..', '.aaaa.', 'aaaaaa', 'ccssks', 'cccsss', '.cccc.'),
  },
  // the levy's pale linen gambeson, quilted (its seams forced dark) and flared to the thigh, nipped at a leather belt:
  // no surcoat and no tabard (the surcoat is the knight's)
  torso: {
    down: P(4, 0, '.ccccccc.', 'cCccCccCc', '.cCcccCc.', '.bbbbbbb.', '.cCcCcCc.', 'cCcccccCc'),
    up: P(4, 0, '.ccccccc.', 'cCccCccCc', '.cCcccCc.', '.bbbbbbb.', '.cCcCcCc.', 'cCcccccCc'),
    side: P(3, 0, '.cccc..', 'ccCccc.', 'cccCcc.', '.bbbbb.', 'cCccCc.', 'ccCcccc'),
  },
  arm: P(1, 4, 'ccc', 'cCc', 'ccc', '.cc', '.ss'),
  weapon: club,
  // the kite in tarred plank bound with rope (the round board is the Gnash's)
};

const MAN_AT_ARMS: FigureSpec = {
  ...LINE,
  // the kite faced in iron under a steel rim
  mats: { ...LINE_MATS, l: MAIL, v: IRON_FACE, r: R.steel },
  // a broad-brimmed kettle helm with a ridged crown over a mail coif
  head: {
    down: P(3, 5, '...h...', '..hhh..', 'hhhhhhh', '.mkskm.', '.msssm.', '..mmm..'),
    up: P(3, 5, '...h...', '..hhh..', 'hhhhhhh', '.mmmmm.', '.mMmMm.', '..mmm..'),
    side: P(3, 5, '...h...', '..hhh..', 'hhhhhhh', '.mmsks.', '.mmsss.', '..mmm..'),
  },
  // a mail hauberk to the thigh
  torso: {
    down: P(4, 0, '.mmmmmmm.', 'mMmmmmmMm', '.mmMmMmm.', '.bbbbbbb.', '.mmmmmmm.', 'mMmmmmmMm'),
    up: P(4, 0, '.mmmmmmm.', 'mMmmmmmMm', '.mmMmMmm.', '.bbbbbbb.', '.mmmmmmm.', 'mMmmmmmMm'),
    side: P(3, 0, '.mmmm..', 'mmmmmm.', 'mMmmMm.', '.bbbbb.', '.mmmmm.', 'mMmmmmm'),
  },
  arm: P(1, 4, 'mmm', 'mMm', 'mmm', '.mm', '.ss'),
  weapon: sword,
  strike: (view, i, turn) => figure({ ...MAN_AT_ARMS, shield: STRIKE[i] === 2 ? KITE_BASH : KITE }, view, 'attack', STRIKE[i], undefined, { turn }),
};

const LONG_SWORDSMAN: FigureSpec = {
  ...LINE,
  // the kite in blued steel under a blued rim
  mats: { ...LINE_MATS, l: MAIL, v: BLUED, r: BLUED_RIM },
  // a flat-topped great helm under a gilt crest, its eye slit dark and a gilt cross below it
  head: {
    down: P(2, 6, '..g..', '..g..', 'hhhhh', 'hhhhh', 'hkkkh', 'hhghh', '.mmm.'),
    up: P(2, 6, '..g..', '..g..', 'hhhhh', 'hhhhh', 'hhhhh', 'hhhhh', '.mmm.'),
    side: P(2, 6, '..g...', '..g...', '.hhhh.', 'hhhhhh', 'hhhkkk', 'hhhhgh', '.mmmm.'),
  },
  // the Empire's white: a linen surcoat over mail, belted in leather with a gilt buckle, its skirts split over mail
  // chausses
  torso: {
    down: P(4, 0, '.meeeeem.', 'mmeeeeemm', '.eeeeeee.', '.bbbgbbb.', '.eeeEeee.', 'eeeeEeeee'),
    up: P(4, 0, '.meeeeem.', 'mmeeeeemm', '.eeeeeee.', '.bbbbbbb.', '.eeeEeee.', 'eeeeEeeee'),
    side: P(3, 0, '.mmee..', 'mmeeee.', 'mMeeee.', '.bbbgb.', '.eeeee.', 'eeeEeee'),
  },
  arm: P(1, 4, 'mmm', 'mMm', 'mmm', '.mm', '.ii'),
  weapon: longsword,
};

const LONGER_SWORDSMAN: FigureSpec = {
  ...LINE,
  // the kite in blued steel under a gilt rim
  mats: { ...LINE_MATS, l: PLATE, b: R.iron, h: PLATE, q: WOOL, v: BLUED, r: R.gold },
  // a visored armet under a tall white plume in a gilt socket, a gilt gorget
  head: {
    down: P(2, 7, '.ee..', '..ee.', '..g..', '.ppp.', 'ppppp', 'pkkkp', 'ppppp', '.pgp.'),
    up: P(2, 7, '.ee..', '..ee.', '..g..', '.ppp.', 'ppppp', 'ppppp', 'ppppp', '.ppp.'),
    side: P(2, 7, '.ee...', '..ee..', '..g...', '.pppp.', 'pppppp', 'ppppkk', 'pppppp', '.ppg..'),
  },
  // full plate, pauldrons, the white tabard, a dark wool cloak down his back; the two-hander in his hand and the
  // kite on his other arm
  torso: {
    down: P(4, 0, 'ppppppppp', 'ppeeeeepp', '.peeeeep.', '.iiigiii.', '.eeeEeee.', 'eeeeEeeee'),
    up: P(4, 0, 'ppppppppp', '.qqqqqqq.', '.qQqqqQq.', '.qqqqqqq.', '.qqqqqqq.', 'qqQqqqQqq'),
    side: P(3, 0, '.ppppp.', 'qppeee.', 'qppeee.', 'qqiiii.', 'qqeeee.', 'qqeeeee'),
  },
  arm: P(1, 4, 'ppp', 'ppp', 'ppp', '.pp', '.ii'),
  weapon: longerSword,
  // the Imperious Age's cloak to his calves: either side of his legs head-on, a long fall behind in profile
  pack: {
    down: P(5, -1, '.qqqqqqqqq.', ...Array<string>(9).fill('qqqqqqqqqqq'), 'qQqqqqqqqQq', '.Q.......Q.'),
    side: P(6, -1, '.qq', 'qqq', 'qqq', 'qqq', 'qqq', 'qqq', 'Qqq', 'Qqq', 'Qqq', 'Qq.', 'Qq.', 'Q..'),
    up: P(3, -1, '.qqqqq.', 'qqqqqqq', ...Array<string>(9).fill('qQqqqQq'), '.QqqqQ.'),
  },
};

// ---------------------------------------------------------------------------
// The archers: slight, a short body on the long legs, the bow held clear of him, the quiver at the hip. Over the
// leather the people's white surcoat and its cross (docs/factions/DISTINCTNESS.md), framed dark: a dark hood above
// (under the Castle's cap and the Imperious sallet a dark coif), dark hose below.

/** Leather and a green-brown jerkin: the woodsman's colours, the archer's own inside the people. */
const ARCHER_MATS: Mats = { a: CAP, h: R.iron, s: R.skin, f: HAIR, c: QUILT, t: DYE_SOFT, e: SURCOAT, b: R.leather, l: CAP, m: MAIL, w: R.steel, d: R.wood, v: ASH, y: R.bone, n: R.bone, g: R.gold, i: R.iron, o: HOOD, j: JERKIN };

/**
 * The people's mark on a man on foot: the white surcoat and the side's cross, the strip collar to hem down his middle
 * and the bar shoulder to shoulder, front and back alike, `belt` across the white either side of the strip, and
 * `below` rows under the belt to a flared hem over his thighs. The skirt is let in from his legs (`long` cut to match),
 * so he stands as tall as before: cut at the belt, the white was a band under his hood and the cross a few pixels
 * between his arms.
 */
const surcoat = (belt: string, below: number) => {
  const fill = (r: string) => Array<string>(below - 1).fill(r);
  // (pass 4b, the bowmen's: the strip three wide down his middle with two of white either side, the bar shoulder to
  // shoulder: four wide and a column off, on a lean man the white was a pixel or two and every foot unit read as the line)
  // (a column of nothing first, so the turned facings, which cut two columns off the far side, keep both whites)
  const front = ['..eetttee.', '.ettttttte', '..eetttee.', `..${belt}${belt}ttt${belt}${belt}.`, ...fill('..eetttee.'), '.eEetttEee'];
  // (in profile three-quarter on, the panel to us: edge-on, the strip was a sliver under the bow arm)
  const side = front.map((r) => r.slice(2));
  return { down: P(5, 0, ...front), up: P(5, 0, ...front), side: P(3, 0, ...side) };
};

/** The Archer of the Dim and Feudal Ages: a dark hood with its tip up and back, the surcoat over a green-brown jerkin, a bow at his own height. */
const ARCHER: FigureSpec = {
  ...TALL,
  overhead: true,
  // (the hand a column out from the old -4, so the arm hangs off the surcoat's white, not over it)
  handX: -6,
  // (the bowmen a row shorter in the leg than the line: at one height the Archer stood in the Militiaman's outline;
  // the surcoat's skirt takes the row his legs gave it)
  long: 0,
  mats: ARCHER_MATS,
  head: {
    // (no dyed band: the head band is the Villein's alone, the outline pass's 4c ruling; the bowmen keep the cross)
    down: P(2, 5, '..o..', '.ooo.', 'ooooo', 'oksko', 'ossso', 'ooooo'),
    up: P(2, 5, '..o..', '.ooo.', 'ooooo', 'ooooo', 'oOoOo', 'ooooo'),
    side: P(2, 5, 'o.....', '.ooo..', 'ooooo.', 'ooosks', 'ooosss', 'ooooo.'),
  },
  torso: surcoat('b', 2),
  arm: P(0, 4, 'tt', 'tt', 'jj', 'bb', 'ss'),
};

/** The Castle Age's: an iron skullcap over a dark coif, the surcoat belted in iron over leather brigandine sleeves. */
const ARCHER_CASTLE: FigureSpec = {
  ...ARCHER,
  head: {
    down: P(2, 5, '..h..', '.hhh.', 'hhhhh', 'oksko', 'ossso', 'ooooo'),
    up: P(2, 5, '..h..', '.hhh.', 'hhhhh', 'ooooo', 'oOoOo', 'ooooo'),
    side: P(2, 5, '..h...', '.hhhh.', 'hhhhh.', 'ooosks', 'ooosss', 'ooooo.'),
  },
  torso: surcoat('i', 2),
  arm: P(0, 4, 'tt', 'tt', 'aa', 'bb', 'ss'),
};

/** The Imperious Age's: a brimmed steel sallet with a gilt finial over a dark coif, the surcoat over mail, a gilt belt. */
const ARCHER_IMPERIOUS: FigureSpec = {
  ...ARCHER,
  mats: { ...ARCHER_MATS, h: R.steel },
  head: {
    down: P(3, 6, '...g...', '..hhh..', '.hhhhh.', 'hhhhhhh', '.oksko.', '.ossso.', '.ooooo.'),
    up: P(3, 6, '...g...', '..hhh..', '.hhhhh.', 'hhhhhhh', '.ooooo.', '.oOoOo.', '.ooooo.'),
    side: P(3, 6, '..g....', '.hhh...', 'hhhhh..', 'hhhhhhh', '.oosks.', '.oosss.', '.oooo..'),
  },
  torso: surcoat('g', 2),
  arm: P(0, 4, 'tt', 'tt', 'mm', 'bb', 'ss'),
};

/**
 * The Crossbowman: one tall man, a kettle hat over a dark coif, a padded jack, the crossbow carried low and forward,
 * levelled at the shoulder, loosed (no pavise: the board is the Company's).
 */
const CROSSBOWMAN: FigureSpec = {
  ...TALL,
  // (no heave from behind: a crossbow is levelled and loosed, never swung)
  mats: { ...ARCHER_MATS, h: R.steel },
  // a kettle hat over a dark coif, the surcoat to the thigh over a padded jack's sleeves
  head: {
    down: P(3, 5, '...h...', '..hhh..', 'hhhhhhh', '.oksko.', '.ossso.', '..ooo..'),
    up: P(3, 5, '...h...', '..hhh..', 'hhhhhhh', '.ooooo.', '.oOoOo.', '..ooo..'),
    side: P(3, 5, '...h...', '..hhh..', 'hhhhhhh', '.oosks.', '.oosss.', '..ooo..'),
  },
  long: 0,
  // (the pass-4 surcoat: the strip four wide a column off the middle, the bar shoulder to shoulder, to the thigh)
  torso: (() => {
    const front = ['.ettttee.', 'ettttttte', '.ettttee.', '.bttttbb.', '.ettttee.', '.ettttee.', '.ettttee.', 'eEttttEee'];
    const side = ['.ttte..', 'tttttt.', 'ttttt..', '.tttbb.', '.tttee.', '.tttee.', '.tttee.', '.tttEe.'];
    return { down: P(4, 0, ...front), up: P(4, 0, ...front), side: P(3, 0, ...side) };
  })(),
  arm: P(1, 4, 'ttt', 'cCc', 'ccc', '.cc', '.ss'),
};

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
/**
 * The Longbowman: a tall-crowned, narrow-brimmed felt hat over a dark hood and its collar (the wide flat brim is the
 * Villein's), the surcoat over green-brown leather, a dark yew stave taller than he is.
 */
const LONGBOWMAN: FigureSpec = {
  ...TALL,
  // (a taller cell: the stave stands over his hat)
  cell: 32,
  overhead: true,
  handX: -6,
  // (the surcoat to his thighs takes the two rows his legs were let out by)
  long: 0,
  mats: ARCHER_MATS,
  head: {
    // (the crown dark and undyed: a dyed flat crown is the Company's, and the head band the Villein's)
    down: P(3, 7, '..aaa..', '..aaa..', '.aaaaa.', '.aaaaa.', 'aaaaaaa', '.oksko.', '.ossso.', '.ooooo.'),
    up: P(3, 7, '..aaa..', '..aaa..', '.aaaaa.', '.aaaaa.', 'aaaaaaa', '.ooooo.', '.ooooo.', '.ooooo.'),
    side: P(3, 7, '..aaa..', '..aaa..', '.aaaaa.', '.aaaaa.', 'aaaaaaa', '.oosks.', 'oooss..', 'ooooo..'),
  },
  // the hood's dark collar on his shoulders, the surcoat and its cross below it (pass 4b: the strip three wide, two
  // of white either side, the bar two rows to hold the side's tenth; three-quarter on in profile, as the Archer's)
  torso: (() => {
    const front = ['..ooooooo.', '.ettttttte', '.ettttttte', '..eetttee.', '..bbtttbb.', '..eetttee.', '..eetttee.', '.eEetttEee'];
    return { down: P(5, 0, ...front), up: P(5, 0, ...front), side: P(3, 0, ...front.map((r) => r.slice(2))) };
  })(),
  arm: P(0, 4, 'tt', 'tt', 'jj', 'jj', 'ss'),
};

/** The bowmen in their shots (bowman): the Archer's recurve, the Crossbowman's levelled crossbow, the Longbowman's stave. */
const HELD_ARCHERS = [ARCHER, ARCHER_CASTLE, ARCHER_IMPERIOUS].map((s) => bowman(s, ...ARCHER_SHOTS, ARCHER_HEAD_ON));
const HELD_CROSSBOWMAN = bowman(CROSSBOWMAN, ...XBOW_SHOTS);
const HELD_LONGBOWMAN = bowman({ ...LONGBOWMAN, mats: { ...ARCHER_MATS, v: R.leather } }, ...LONGBOW_SHOTS);

// ---------------------------------------------------------------------------
// The Powder Sapper

/**
 * The Powder Sapper's barrow, its keg lashed on and iron-banded (his side is on his pale), its fuse lit; the wheel at the front on the ground. Carried as a shield: ahead of him in profile, before his legs
 * head-on, and from behind only its handles and the keg's sides past him.
 */
const BARROW = {
  side: P(0, 0, '...............', '.......f.......', '....vvvvvv.....', 'dd..uuuuuu.....', '.dd.vvvvvv.....', '..dduuuuuu.....', '...dvvvvvv.iii.', '...duuuuuui.d.i', '...dddddddidddi', '....d.....i.d.i', '....d......iii.'),
  // (head-on, coming at us: the wheel in front on the ground under the keg, the handles running back up to his hands
  // either side of him; the keg across his whole front, wider than he is, was a lump)
  front: P(10, 0, '...............', '.d...........d.', '..d....f....d..', '...d.vvvvv.d...', '....dvuvuvd....', '....vuvvvuv....', '....vuvvvuv....', '.....vvvvv.....', '......iii......', '......idi......', '......iii......'),
  back: {
    up: P(8, 0, '................', '................', '.vvvvvvvvvvvvvv.', 'duuuuuuuuuuuuuud', 'vvvvvvvvvvvvvvvv', 'uuuuuuuuuuuuuuuu', 'vvvvvvvvvvvvvvvv', '.uuuuuuuuuuuuuu.'),
    side: P(0, 0, '...............', '.......f.......', '....vvvvvv.....', 'dd..uuuuuu.....', '.dd.vvvvvv.....', '..dduuuuuu.....', '...dvvvvvv.iii.', '...duuuuuui.d.i', '...dddddddidddi', '....d.....i.d.i', '....d......iii.'),
  },
};
/**
 * The Powder Sapper's barrow in profile (the outline pass, the user's "go bolder"): one wheel at the front on the
 * ground, the keg in its bed, the handles back to his hands, longer than he is tall. Drawn about his hand (one row
 * under the anchor), tipped `tilt` about the axle (the handles lifted), the keg in the bed (0), sliding off its nose
 * (1) or out on the ground before the wheel (2), the spokes at `spin`.
 */
const KEG = ['...f..', '.vvvv.', 'vuvvuv', 'vuvvuv', 'vuvvuv', '.vvvv.'];
const WHEELS = [
  ['..iii..', '.i.d.i.', 'i..d..i', 'idddddi', 'i..d..i', '.i.d.i.', '..iii..'],
  ['..iii..', '.id.di.', 'i.d.d.i', 'i..d..i', 'i.d.d.i', '.id.di.', '..iii..'],
];
function barrowSide(tilt: number, keg: 0 | 1 | 2, spin: number): Part {
  const body = new Map<string, string>();
  const rows = (m: Map<string, string>, x0: number, y0: number, rs: string[]) => rs.forEach((r, j) => [...r].forEach((c, i) => c !== '.' && m.set(`${x0 + i},${y0 + j}`, c)));
  // the handles from behind his hand down to the bed, the bed, and its leg
  for (const [x, y] of trace([-1, 2], [7, 6])) body.set(`${x},${y}`, 'd');
  rows(body, 6, 5, ['ddddddddd', 'uuuuuuuuu', 'ddddddddd']);
  rows(body, 8, 8, ['d', 'd']);
  if (keg === 0) rows(body, 8, -1, KEG);
  if (keg === 1) rows(body, 11, 0, KEG);
  // tipped about the axle by inverse sampling, so the boards stay whole
  const [ax, ay] = [16, 6],
    c = Math.cos(tilt),
    s = Math.sin(tilt);
  const out = new Map<string, string>();
  for (let y = -12; y <= 12; y++)
    for (let x = -6; x <= 22; x++) {
      const ch = body.get(`${Math.round(ax + (x - ax) * c + (y - ay) * s)},${Math.round(ay - (x - ax) * s + (y - ay) * c)}`);
      if (ch) out.set(`${x},${y}`, ch);
    }
  rows(out, 13, 3, WHEELS[spin & 1]);
  if (keg === 2) rows(out, 16, 4, KEG);
  return plot([...out].map(([k, v]) => [...(k.split(',').map(Number) as Pt), v]));
}
/** The barrow as a shield: the profile drawn here, head-on and from behind the old one's. */
const barrowed = (tilt: number, keg: 0 | 1 | 2, spin: number) => ({ ...BARROW, side: barrowSide(tilt, keg, spin), back: { ...BARROW.back, side: barrowSide(tilt, keg, spin) } });
/**
 * The Powder Sapper (docs/factions/DISTINCTNESS.md): a man leaning 30° into a barrow with his keg on it, the Sapper's
 * dyed jack and bearded face on the Empire's long legs; the one Empire man on foot longer than he is tall.
 */
const POWDER_SAPPER: FigureSpec = {
  ...TALL,
  // (a taller, wider cell, and in profile he stands back in it: the barrow runs out before him)
  cell: 32,
  back: 9,
  // (the old doll's legs: on the Empire's long ones, barrow and all, he stood in an Archer's or a Militiaman's outline)
  long: 0,
  overhead: false,
  mats: { ...SAPPER.mats, a: CAP, e: HAIR, c: R.leather, i: R.iron, l: DYE_SOFT, t: DYE_SOFT },
  // a leather cap, a full beard; his head a row into his shoulders and two pixels forward in profile: leaning into the barrow
  head: {
    down: P(2, 4, '..a..', '.aaa.', 'aaaaa', 'akska', 'seees', '.eee.'),
    up: P(2, 4, '..a..', '.aaa.', 'aaaaa', 'aaaaa', 'aeeea', '.eee.'),
    // (in profile hung forward over the leant body)
    side: P(-2, 3, '..aa..', '.aaaa.', 'aaaaaa', 'aaasks', '.aeeee', '..eee.'),
  },
  // the Sapper's dyed jack and hose, unbelted: one suit of the dye (the barrow's shafts cross him from behind)
  torso: {
    down: P(4, 0, '.ttttttt.', 'tTtttttTt', '.ttttttt.', '.ttttttt.', '.ttttttt.', '.tTtttTt.'),
    up: P(4, 0, '.ttttttt.', 'tTtttttTt', '.ttttttt.', '.ttttttt.', '.ttttttt.', '.tTtttTt.'),
    // (leant 30° into the barrow: the shoulders three columns over the hips)
    side: leant(P(3, 0, '.tttt..', 'tttttt.', 'tTtttt.', '.ttttt.', '.ttttt.', '.tTttt.'), [3, 3, 2, 1, 1, 0]),
  },
  arm: P(1, 4, 'ccc', 'cCc', 'ccc', '.cc', '.ss'),
  shield: barrowed(0, 0, 0),
  shieldFore: true,
  // pushing, the wheel turning
  walk: (view, i, turn) => figure({ ...POWDER_SAPPER, shield: barrowed(0, 0, i) }, view, 'walk', i, undefined, { turn }),
  // his blow: the handles heaved up and the keg tipped out at the wall, then he runs (upright, in stride, the barrow
  // dropped); head-on and from behind the barrow run forward
  strike: (view, i, turn) =>
    view === 'side'
      ? figure(
          i === 3 ? { ...POWDER_SAPPER, torso: { ...POWDER_SAPPER.torso, side: P(3, 0, '.tttt..', 'tttttt.', 'tTtttt.', '.ttttt.', '.ttttt.', '.tTttt.') }, head: { ...POWDER_SAPPER.head, side: P(1, 4, '..aa..', '.aaaa.', 'aaaaaa', 'aaasks', '.aeeee', '..eee.') }, shield: barrowed(0, 2, 0) } : { ...POWDER_SAPPER, shield: barrowed(i ? 0.35 : 0, ([0, 1, 2] as const)[i], 0) },
          view,
          i === 3 ? 'walk' : 'attack',
          i === 3 ? 1 : [0, 1, 2][i],
          undefined,
          { turn },
        )
      : figure({ ...POWDER_SAPPER, shield: shoved([0, 2, 4, 2][i]) }, view, 'attack', [0, 1, 2, 1][i], undefined, { turn }),
};
/** The barrow run `n` pixels on: ahead in profile, lifted at the handles head-on, away up the screen from behind. */
function shoved(n: number): typeof BARROW {
  if (!n) return BARROW;
  const on = (q: Part): Part => ({ ...q, ax: q.ax - n });
  return { side: on(BARROW.side), front: { ...BARROW.front, ay: BARROW.front.ay + (n >> 1) }, back: { up: { ...BARROW.back.up, ay: BARROW.back.up.ay + n }, side: on(BARROW.back.side) } };
}

// ---------------------------------------------------------------------------
// The Monk

/** The Monk's other hand, raised in blessing: beside his head head-on, before his face in profile. */
const BLESSING: Record<View, Part> = {
  down: P(-4, 5, 's.', 'so', 'oo', '.o', '.o'),
  side: P(-4, 5, 's.', 'so', '.o', '.o'),
  up: P(6, 5, '.s', 'os', 'oo', 'o.', 'o.'),
};
const BLESSING_RELIC: Record<View, Part> = { down: merged(BLESSING.down, RELIC.down), side: merged(BLESSING.side, RELIC.side), up: merged(BLESSING.up, RELIC.up) };

const MONK: FigureSpec = {
  ...TALL,
  // the tallest man on foot: his robe over legs a row longer than the line's, in a taller cell for his crook's hook
  // over his head
  cell: 36,
  long: 5,
  // (the crook's hand off the scapular's white)
  handX: -6,
  // the hood fallen back on his shoulders, the tonsure bare, a ring of hair; brown habit, rope girdle, the people's
  // white over it as a scapular with the side's cross
  overhead: true,
  mats: { o: HABIT, s: R.skin, f: HAIR, t: DYE, e: SURCOAT, r: ROPE, d: R.wood, g: R.gold, y: GLOW, l: HABIT, b: R.leather, i: R.steel, x: LAMP },
  head: {
    down: P(2, 4, '.sss.', 'fsssf', 'fkskf', 'sssss', '.sss.'),
    up: P(2, 4, '.sss.', 'fsssf', 'fffff', 'fffff', '.fff.'),
    side: P(2, 4, '.ssss.', 'fsssss', 'ffssks', 'fffsss', '.fsss.'),
  },
  // the white scapular down his middle, front and back, to the hem, the cross's strip on it and its bar across his
  // chest; the habit nipped at a rope girdle
  torso: {
    // (the cross collar to hem and shoulder to shoulder, as the people mark has it) (the outline pass, 4c: the scapular a narrow strip, a pixel of white either side of the cross's, and the brown
    // habit the most of him; seven wide, a white panel and a dark hood were the line's look)
    down: P(4, 0, '.ooeteoo.', 'ttttttttt', 'ooettteoo', 'ooettteoo', 'rrettterr', 'ooettteoo', 'ooettteoo'),
    up: P(4, 0, '.ooeteoo.', 'ttttttttt', 'ooettteoo', 'ooettteoo', 'rrettterr', 'ooettteoo', 'ooettteoo'),
    side: P(3, 0, '.ooet..', 'otttttt', 'oooett.', '.ooett.', '.rrett.', '.ooett.', '.ooett.'),
  },
  // the habit flares from the girdle to the ground, a hem nearly twice his shoulders: a triangle no soldier's stance makes
  // (a bell: the hem two and a half times his shoulders, to the ground, no legs)
  robe: P(9, 9, ...[9, 9, 11, 11, 13, 13, 15, 17, 19, 19].map((w, j) => {
    // (the cross's strip four wide down the skirt, a pixel over the chest's: at three, the relic's gold left him under
    // the side's 10%)
    const o = 'o'.repeat((w - 7) / 2);
    return ('.'.repeat((19 - w) / 2) + o + 'oetttte' + o + '.'.repeat((19 - w) / 2)).replace(/^(\.*)o/, j === 9 ? '$1O' : '$1o');
  })),
  arm: P(1, 4, 'ooo', 'ooo', 'ooo', '.oo', '.ss'),
  weapon: crook,
  pack: BLESSING,
};
const MONK_RELIC: FigureSpec = { ...MONK, pack: BLESSING_RELIC };
/** Singing the Hymn of Turning: the crook lifted and held out, a ring of light over the bare tonsure. */
MONK.strike = (view, i, turn) => figure(view === 'side' ? MONK : { ...MONK, weapon: [crook[0], crook[1], CROOK_OUT] }, view, 'attack', [0, 1, 2, 1][i], undefined, { turn });
const MONK_HYMN: FigureSpec = { ...MONK, weapon: [crook[1], crook[1], crook[1]], halo: [0xb89a50, 0xe8d088, 0xfff0c0] };
const MONK_HYMN_RELIC: FigureSpec = { ...MONK_HYMN, pack: BLESSING_RELIC };

// ---------------------------------------------------------------------------
// Horsemen

/**
 * A horse's part in the people's housing: off-white linen (a step under the rider's surcoat) with the side's cross on
 * the flank, the strip in columns `cross` and the bar along rows `bar` and the next. It covers the coat and the saddle-cloth (the
 * letters in `over`) from row `top` to `bottom` between x0 and x1, then `skirt` rows to a hem of gilt and dark wool;
 * the Ages lengthen it, and the horse's head, neck and legs stay dark.
 */
function housing(p: Part, top: number, bottom: number, skirt: number, x0: number, x1: number, cross: [number, number], bar: number, over = 'cCtTg'): Part {
  const cloth = (x: number, j: number, far = false) => {
    const c = j === bar || j === bar + 1 || (x >= cross[0] && x <= cross[1]) ? 't' : 'v';
    return far ? c.toUpperCase() : c;
  };
  const rows = p.rows.map((r, j) => {
    const a = [...r];
    if (j >= top && j <= bottom) for (let x = x0; x <= x1; x++) if (over.includes(a[x])) a[x] = cloth(x, j, a[x] === 'C' || a[x] === 'T');
    if (j > bottom && j <= bottom + skirt) for (let x = x0; x <= x1; x++) a[x] = j === bottom + skirt ? (x % 3 === 0 ? 'g' : 'Q') : cloth(x, j);
    return a.join('');
  });
  return part(p.ax, p.ay, ...rows);
}
type Mount = NonNullable<FigureSpec['mount']>;
/** The housing to the body's depth (side rows 9-14, head-on and behind 0-6) and `skirt` rows below it (`front` head-on). */
/** The cavalry's canvas: room over the rider for the upright lance's pennon. */
const LANCE_CELL = 38;
const housed = (skirt: number, front: number): Mount => ({
  ...HORSE,
  cell: LANCE_CELL,
  side: HORSE.side.map((p) => housing(p, 9, 14, skirt, 5, 25, [14, 16], 11)),
  down: HORSE.down.map((p) => housing(p, 0, 6, front, 8, 23, [14, 17], 2)),
  up: HORSE.up.map((p) => housing(p, 0, 6, front, 8, 23, [14, 17], 2)),
});
/** The Scout's: a short housing, the barrel from the girth to the loin, the bay bare round it (the Feudal Age's). */
const CLOTHED: Mount = {
  ...HORSE,
  cell: LANCE_CELL,
  side: HORSE.side.map((p) => housing(p, 9, 14, 0, 9, 21, [14, 16], 11)),
  down: HORSE.down.map((p) => housing(p, 0, 5, 0, 8, 23, [14, 17], 2)),
  up: HORSE.up.map((p) => housing(p, 0, 5, 0, 8, 23, [14, 17], 2)),
};
/** The Knight's: to the belly, no skirt (the Castle Age's). */
const HOUSED = housed(0, 0);
/** The Cavalierish's: a caparison over the gaskin. */
const BARDED = housed(2, 1);
/** The Paladin's: to the hock and never lower, the legs in stride below it (the cavalry rule; to the hooves, a box). */
const TRAPPED = housed(3, 2);

const RIDER_MATS: Mats = { a: R.steel, m: MAIL, s: R.skin, f: HAIR, t: DYE, b: R.leather, w: R.steel, d: R.wood, g: R.gold, i: R.iron, p: PLATE, c: BAY, h: R.steel, n: R.bone, q: WOOL, l: R.leather, e: SURCOAT, y: GLOW, v: SHIELD_FACE };

/** Scout Cavalry: a mail coif and an open nasal helm, the surcoat and its cross, a pennoned light spear; a white saddle-cloth. */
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
    down: P(5, 0, '.eettttee.', 'etttttttte', '.eettttee.', '.eEttttEe.', '.bbttttbb.', '.settttes.'),
    up: P(5, 0, '.eettttee.', 'etttttttte', '.eettttee.', '.eEttttEe.', '.bbttttbb.', '.settttes.'),
    side: P(3, 0, '..eet..', '.tttttt', 'eEeeett', '.eeeett', '.bbbtt.', '.eeett.'),
  },
  // dark mail sleeves, leather bracers
  arm: P(1, 4, 'ttt', 'mmm', '.mm', '.bb', '.ss'),
  weapon: lightSpear,
  mount: CLOTHED,
};

/** The Knight: a great helm under a gilt crest, the white surcoat and its cross over mail, lance and kite shield. */
const KNIGHT: FigureSpec = {
  overhead: true,
  mats: { ...RIDER_MATS, m: R.dark, f: R.dark },
  head: {
    down: P(3, 7, '..gg..', '..gg..', 'aaaaaa', 'aaaaaa', 'akkkka', 'aaggaa', 'aaaaaa', '.aaaa.'),
    up: P(3, 7, '..gg..', '..gg..', 'aaaaaa', 'aaaaaa', 'aaaaaa', 'aaaaaa', 'aaaaaa', '.aaaa.'),
    side: P(3, 7, '..gg...', '..gg...', '.aaaaa.', 'aaaaaaa', 'aaaakkk', 'aaaaaga', 'aaaaaaa', '.aaaaa.'),
  },
  torso: {
    down: P(5, 0, '.eettttee.', 'mttttttttm', '.eettttee.', '.eEttttEe.', '.bbttttbb.', '.settttes.'),
    up: P(5, 0, '.eettttee.', 'mttttttttm', '.eettttee.', '.eEttttEe.', '.bbttttbb.', '.settttes.'),
    side: P(3, 0, '..mee..', '.mttttt', 'mmeeett', '.eeeett', '.bbbtt.', '.eeett.'),
  },
  arm: P(1, 4, 'ttt', 'mmm', '.mm', '.mm', '.ii'),
  weapon: lance,
  shield: {
    front: P(3, 0, 'iiiiiii', 'ieeteei', 'ittttti', 'ieeteei', '.ietei.', '..iti..', '...i...'),
    side: P(2, 0, 'ii.', 'eti', 'tti', 'eti', '.ti', '..i'),
  },
  mount: HOUSED,
};

/** The Cavalierish: plate under a white plume, the white tabard and its cross, the horse in a white caparison to the knees. */
const CAVALIERISH: FigureSpec = {
  ...KNIGHT,
  mats: { ...RIDER_MATS, a: PLATE, m: R.dark, f: R.dark, h: PLATE },
  head: {
    down: P(3, 8, '.ee...', '..ee..', '..gg..', '.aaaa.', 'aaaaaa', 'akkkka', 'aaaaaa', 'aaaaaa', '.agga.'),
    up: P(3, 8, '.ee...', '..ee..', '..gg..', '.aaaa.', 'aaaaaa', 'aaaaaa', 'aaaaaa', 'aaaaaa', '.aaaa.'),
    side: P(3, 8, 'ee.....', '.ee....', '..gg...', '.aaaaa.', 'aaaaaaa', 'aaaaakk', 'aaaaaaa', 'aaaaaaa', '.aaga..'),
  },
  torso: {
    down: P(5, 0, 'aaaaaaaaaa', 'atttttttta', '.eettttee.', '.eEttttEe.', '.iittttii.', '.settttes.'),
    up: P(5, 0, 'aaaaaaaaaa', 'atttttttta', '.eettttee.', '.eEttttEe.', '.iittttii.', '.settttes.'),
    side: P(3, 0, '.aaaa..', 'attttta', 'aaeetta', '.aeett.', '.iiitt.', '.aett..'),
  },
  arm: P(1, 4, 'aaa', 'aaa', '.aa', '.aa', '.ii'),
  mount: BARDED,
};

/**
 * The Paladin, who heals (Sun's Mercy): plate under a gilt sun crest, the tabard's cross belted in gilt, on a bay
 * trapped in white to the fetlocks.
 */
const PALADIN: FigureSpec = {
  ...CAVALIERISH,
  mats: { ...RIDER_MATS, a: PLATE, m: R.dark, f: R.dark, h: PLATE },
  mount: TRAPPED,
  head: {
    down: P(3, 8, 'g.gg.g', '.gyyg.', 'g.gg.g', '.aaaa.', 'aaaaaa', 'akkkka', 'aaggaa', 'aaaaaa', '.agga.'),
    up: P(3, 8, 'g.gg.g', '.gyyg.', 'g.gg.g', '.aaaa.', 'aaaaaa', 'aaaaaa', 'aaaaaa', 'aaaaaa', '.aaaa.'),
    side: P(3, 8, 'g.g....', '.gyg...', 'g.g....', '.aaaaa.', 'aaaaaaa', 'aaaaakk', 'aaaaaga', 'aaaaaaa', '.aaga..'),
  },
  torso: {
    down: P(5, 0, 'aaaaaaaaaa', 'atttttttta', '.eettttee.', '.eEttttEe.', '.ggttttgg.', '.settttes.'),
    up: P(5, 0, 'aaaaaaaaaa', 'atttttttta', '.eettttee.', '.eEttttEe.', '.ggttttgg.', '.settttes.'),
    side: P(3, 0, '.aaaa..', 'attttta', 'aaeetta', '.aeett.', '.gggtt.', '.aett..'),
  },
};

/**
 * Dame Isolde's pack: a broad white cape edged in gold, streaming back from her shoulders over the charger's quarters
 * (her tell: no other rider wears one), and her ribboned keg. Her standard is gone: upright on its pole it read as a
 * lance and she was called cavalry.
 */
// (her standard furled on the saddle behind her, a gilt finial over it: the side's one patch on her that isn't trim)
const FURLED = P(10, -7, 'g......', 'gttttt.', 'gtttttt', 'gtttttt', 'gtttttt', 'gtttttt', '.ttttt.', '..ttt..', '...t...');
/**
 * Her cape at rest, and flung out as the blow lands (so the stroke shows from behind, where the cape covers her arm):
 * white outside with a gilt edge, lined in slate. It billows up and back over the croup, above the horse's back line:
 * flying level it lay on the white horse and the two were one pale mass, so the shape is in the outline and the dark
 * lining parts them where it flares.
 */
const isoldePack = (flung: boolean): Record<View, Part> => ({
  // (head-on its wings show past her shoulders, the lining turned out at their tips)
  down: merged(
    flung
      ? P(9, 2, 'qq..............qq', 'qqq............qqq', 'zqqq..........qqqz', 'gzqq..........qqzg', '.gzz..........zzg.', '..g............g..')
      : P(7, 2, 'qq..........qq', 'qqq........qqq', 'zqq........qqz', 'gzz........zzg', '.gg........gg.'),
    RIBBON_KEG.down,
  ),
  side: merged(
    FURLED,
    flung
      ? P(20, 7, 'gg.....................', 'gqqq...................', 'gqqqqqq................', 'zgqqqqqqqqq............', 'zzzqqqqqqqqqQqqqqqqq...', '.zzzzzqqqqqqqqqqqqqqqq.', '...zzzzzzzzqqqqqqqqqqqq', '......zzzzzzzzzzzqqqqq.')
      : P(18, 4, 'gg...................', 'gqqq.................', 'gqqqqqq..............', 'zgqqqqqqqqq..........', 'zzzqqqqqqqqqQqqqqqq..', '.zzzzzqqqqqqqqqqqqqq.', '...zzzzzzzzqqqqqqqqqq', '......zzzzzzzzzzqqq..'),
    RIBBON_KEG.side,
  ),
  // (from behind the white outside, the slate lining showing where its hem flares either side)
  up: merged(
    flung
      ? P(10, -1, '...qqqqqqqqqqqq.', '.qqqqqqqqqqqqqqq', 'qqqQqqqqqqqqQqq.', 'qqqqqqqqqqqqqqq.', 'qqQqqqqqqqqQqqq.', 'gqqqqqqqqqqqqqg.', 'zggqqqqqqqqqqggz', 'zz.ggggggggggg.z')
      : P(9, -1, '...qqqqqqqqqqqq...', '..qqqqqqqqqqqqqq..', '.zqqQqqqqqqqqQqqz.', 'zzqqqqqqqqqqqqqqzz', 'zgqqQqqqqqqqqQqqgz', 'zgqqqqqqqqqqqqqqgz', '.gqqqqqqqqqqqqqqg.', '..gggggggggggggg..'),
    RIBBON_KEG.up,
  ),
});
const ISOLDE_PACK = isoldePack(false), ISOLDE_FLUNG = isoldePack(true);

/**
 * Isolde's caparison, hers alone (the named exception to the cavalry's hock rule): white with the side's cross, hung to
 * the fetlocks under a gilt hem. In profile it takes the barrel and the legs to their last three rows; head-on and
 * from behind, its flaps either side.
 */
function caparison(p: Part, view: View): Part {
  const rows = p.rows.map((r) => [...r]);
  if (view === 'side') {
    for (let j = 13; j <= 29; j++)
      for (let x = 6; x <= 31; x++) {
        // (the hem dagged, a tongue every third column: hung square, it was a crate on legs)
        if ((j <= 18 && !'qQgG'.includes(rows[j][x])) || (j === 29 && x % 3 === 2)) continue;
        rows[j][x] = j === 29 ? (x % 2 ? 'g' : 'Q') : (x >= 17 && x <= 19) || j === 15 || j === 16 ? 't' : 'q';
      }
  } else
    for (let j = 1; j <= 17; j++)
      for (const x of [11, 12, 13, 14, 15, 28, 29, 30, 31, 32]) {
        if (j <= 6 && !'qQ'.includes(rows[j][x])) continue;
        rows[j][x] = j === 17 ? (x % 2 ? 'g' : 'Q') : x === 13 || x === 30 ? 't' : 'q';
      }
  return part(p.ax, p.ay, ...rows.map((r) => r.join('')));
}
const CAPARISONED = { ...CHARGER, side: CHARGER.side.map((p) => caparison(p, 'side')), down: CHARGER.down.map((p) => caparison(p, 'down')), up: CHARGER.up.map((p) => caparison(p, 'up')) };

/**
 * Dame Isolde, the Maid of Wendmere, thirty-one years on: a veteran bare-faced under a tall white plume, grey at the
 * temples, the white tabard and its pale over plate, a white cape, her keg behind; on a white charger, the Empire's
 * only pale mount (trapped to the hem in the team, she rode the Paladin's horse).
 */
/**
 * Isolde grown whole, horse and rider together, to about 1.4 the cavalry (DISTINCTNESS.md; the empire9 read showed her
 * details don't move her read without the mass): her horse 1.43 the cavalry's length, and 1.43-1.49 their height from
 * hoof to helm, plume, crest and lance left out. (Her stature reads less, 1.32: the cavalry's canvas carries the lance.)
 */
export const ISOLDE_SCALE = 1.15;
const ISOLDE: FigureSpec = {
  ...CAVALIERISH,
  mats: { ...RIDER_MATS, a: PLATE, m: GREYHAIR, f: R.dark, h: PLATE, c: DAPPLE, q: WHITE, n: WHITE, v: ASH, u: R.steel, y: GREYHAIR, z: SLATE },
  mount: CAPARISONED,
  head: {
    // a great white plume from the helm, streaming back (no gilt band: it read as a circlet)
    down: P(3, 12, '..qq..', '.qqqq.', 'qqqqqq', 'qqqqqq', '.qqQq.', '.qqqq.', '..qq..', '.aaaa.', 'aaaaaa', 'assssa', 'askska', 'yssssy', '.yssy.'),
    up: P(3, 12, '..qq..', '.qqqq.', 'qqqqqq', 'qqqqqq', '.qQqq.', '.qqqq.', '..qq..', '.aaaa.', 'aaaaaa', 'aaaaaa', 'yaaaay', 'yyyyyy', '.yyyy.'),
    side: P(5, 12, '.....qqq.', '...qqqqqq', '.qqqqqqqq', 'qqqqqQqq.', 'qqqqqqq..', '.qqqQqq..', '...qqq...', '...aaaaa.', '..aaaaaaa', '..yaassss', '..yyassks', '..yyysss.', '...yyss..'),
  },
  torso: {
    down: P(5, 0, 'aaaaaaaaaa', 'aaetttteaa', '.aettttea.', '.aettttea.', '.gggggggg.', '.sattttas.'),
    up: P(5, 0, 'aaaaaaaaaa', 'aaetttteaa', '.aettttea.', '.aettttea.', '.gggggggg.', '.sattttas.'),
    side: P(3, 0, '.aaaa..', 'aaettaa', 'aaettta', '.aettt.', '.ggggg.', '.aeet..'),
  },
  weapon: greatsword,
  shield: undefined,
  pack: ISOLDE_PACK,
  strike: (view, i, turn) => {
    const pose = [0, 1, 2, 1][i];
    return figure({ ...ISOLDE, pack: pose === 2 ? ISOLDE_FLUNG : ISOLDE_PACK }, view, 'attack', pose, undefined, { turn });
  },
};

/**
 * The lance strikes at the gallop: the horse plunges through its stride as the lance comes down, and head-on or from
 * behind the rider closes up, shield drawn in across him and lance arm in (on a horse standing square, head-on the
 * couched lance was a few pixels of a big sprite, and the charge never moved).
 */
const GALLOP = [1, 2, 3, 2];
// (at rest in profile the horse stands in stride, a level horse with its legs apart: square, four legs were a box)
for (const s of [SCOUT, KNIGHT, CAVALIERISH, PALADIN]) {
  const m = s.mount!;
  s.rest = { n: 1, draw: (view, _i, turn) => figure(view === 'side' ? { ...s, mount: { ...m, side: [m.side[1]] } } : s, view, 'walk', 0, undefined, { turn }) };
}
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
      return look >= 4 ? HELD_CROSSBOWMAN : HELD_ARCHERS[Math.max(1, look) - 1];
    case 'longbow':
      return HELD_LONGBOWMAN;
    case 'caster':
      // (look bit 1: a relic on his back; bit 2: singing)
      return [MONK, MONK_RELIC, MONK_HYMN, MONK_HYMN_RELIC][look & 3];
    case 'cavalry':
      return [SCOUT, SCOUT, KNIGHT, CAVALIERISH, PALADIN][Math.min(4, look)];
    case 'lionknight':
      return ISOLDE;
    // (the barrow awaits the owner's yes on the concept shapes: delete this case for the keg carried upright, the shared Sapper)
    case 'sapper':
      return POWDER_SAPPER;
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
  n: SURCOAT,
};
/**
 * The mantlet: the people's white with the side's cross, hung on the frame (`w` wide, the strip four columns at its
 * middle, the bar two rows: one, on the broad low mantlet the side fell under a tenth of the engine).
 */
const mantlet = (w: number, h: number, hem: string) => {
  const s0 = (w - 4) >> 1;
  const row = (c: string) => c.repeat(s0) + 'tttt' + c.repeat(w - 4 - s0);
  return [row('n'), 't'.repeat(w), 't'.repeat(w), ...Array<string>(h - 4).fill(row('n')), hem];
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
    // the white mantlet and its cross, broad and low between the legs, gilt-fringed (raised, the engine was otherwise
    // bare timber; under the pivot and the hung weight, so the arm and the counterweight stay the outline)
    f.stamp(13, 27, mantlet(16, 6, '.g.g.gttttg.g.g.'));
    // a team banner on a staff lashed to the upright
    f.line(26, 33, 26, 14, 'd').stamp(27, 14, bannerAt(sway)).dot(26, 13, 'g');
  } else if (pose === 0) {
    // the frame's timbers stacked on the bed under the white mantlet laid on them and roped down, the banner at the tail
    f.fill(6, 31, 22, 1, 'e').fill(7, 27, 20, 4, 'n').fill(15, 27, 4, 4, 't').fill(7, 28, 20, 1, 't').fill(11, 27, 1, 4, 'r').fill(22, 27, 1, 4, 'r');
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
    fr.stamp(12, 26, mantlet(16, 6, '.g.g.gttttg.g.g.'));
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
  if (pose === 0) bed.fill(12, 30, 16, 3, 'n').fill(18, 30, 4, 3, 't').fill(12, 31, 16, 2, 't').fill(15, 30, 1, 3, 'r').fill(24, 30, 1, 3, 'r').line(31, 32, 31, 18, 'd').stamp(32, 18, bannerAt(sway)).dot(31, 17, 'g');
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
