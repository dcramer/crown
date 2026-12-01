/**
 * Siege engines drawn as objects with the paper-doll kit, 32×32 per frame:
 * the Crown Mangonel (dressed timber, iron fittings, team pennant) and the Horn
 * Skullflinger (lashed logs, skulls and tusks, a skull in the cup).
 * Views: down (front), up (back), side (facing right; left is mirrored).
 */
import { Doll, R, part, type Mats, type Part, type View } from './doll';
import { Pix } from './Pix';
import { ASH } from './dollUnits';
import { buckle, flipX, teamed, tint } from './mw';
import type { FrameSet, MWFrames } from './mwUnits';

export type SiegeKind = 'mangonel' | 'skullflinger';

/** Same layout as the figure sheets: idle 1, walk 4, attack 4, die 3. */
const SETS: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];
const DIR8: ('down' | 'up' | 'right' | 'left')[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];

/** A 32×32 char grid drawn in canvas coordinates, turned into a kit part. */
class Sketch {
  g: string[][] = Array.from({ length: 32 }, () => Array<string>(32).fill('.'));
  dot(x: number, y: number, ch: string) {
    if (x >= 0 && y >= 0 && x < 32 && y < 32) this.g[y][x] = ch;
    return this;
  }
  fill(x: number, y: number, w: number, h: number, ch: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, ch);
    return this;
  }
  /** Rows of chars with their top-left at (x, y); '.' is skipped. */
  stamp(x: number, y: number, rows: string[], flip = false) {
    rows.forEach((r, j) => {
      for (let i = 0; i < r.length; i++) {
        const ch = r[flip ? r.length - 1 - i : i];
        if (ch !== '.') this.dot(x + i, y + j, ch);
      }
    });
    return this;
  }
  /** Bresenham line; `thick` 2 doubles it below (shallow) or to the right (steep). */
  line(x0: number, y0: number, x1: number, y1: number, ch: string, thick = 1) {
    const steep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
    const dx = Math.abs(x1 - x0),
      dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1,
      sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.dot(x0, y0, ch);
      if (thick > 1) this.dot(steep ? x0 + 1 : x0, steep ? y0 : y0 + 1, ch);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
    return this;
  }
  part(): Part {
    return part(0, 0, ...this.g.map((r) => r.join('')));
  }
}

/** One ramp step darker: parts on the far side of the engine. */
const far = (m: Mats): Mats => Object.fromEntries(Object.entries(m).map(([k, r]) => [k, [r[0], r[0], r[1], r[2]]]));

interface Style {
  horn: boolean;
  mats: Mats;
}
/**
 * Engine timber and fittings a step or two lighter than a soldier's: dark wood, iron and fur, ink-lined
 * at this size and through the grade, read as black boxes on the field.
 */
const TIMBER = [0x4e3e2c, 0x6e5a42, 0x8e7858, 0xa8926e];
const LOGS = [0x463828, 0x64523c, 0x84704f, 0x9e8866];
const STYLE: Record<SiegeKind, Style> = {
  // d timber, i iron, r rope skein, b leather pad, t team, s stone
  mangonel: { horn: false, mats: { p: ASH, d: TIMBER, i: R.steel, r: R.cloth, b: R.leather, t: R.team, s: R.cloth, g: R.gold } },
  // d bark logs, e cut ends, b hide lashings, n bone, t team, s skull ammo
  skullflinger: { horn: true, mats: { p: ASH, d: LOGS, e: TIMBER, i: LOGS, r: R.leather, b: R.leather, t: R.team, s: R.bone, n: R.bone, g: R.bone } },
};

// ---------------------------------------------------------------------------
// shared stamps

// an iron-shod wheel: rim, hub and open spokes, turned 45° between walk frames (a solid disc of light and
// dark wood read as a checker, not a wheel)
const WHEEL_IRON = [
  ['..iii..', '.i.d.i.', 'i..d..i', 'iddDddi', 'i..d..i', '.i.d.i.', '..iii..'],
  ['..iii..', '.id.di.', 'i.d.d.i', 'i..D..i', 'i.d.d.i', '.id.di.', '..iii..'],
];
const SKULL = ['.nnn.', 'nnnnn', 'nkdkn', '.nnn.', '.n.n.'];
const STONE = ['.ss.', 'ssss', 'ssss', '.ss.'];
const SKULL_AMMO = ['.ss.', 'ssss', 'sksk', '.ss.'];

// ---------------------------------------------------------------------------
// side view (facing right; throws to the right)

/** Bucket (or hide sling) per arm pose, top-left corner and rows; `c` = cup material. */
const SIDE_CUP: [number, number, string[]][] = [
  [1, 14, ['c....c', 'cccccc', '.iiii.']],
  [6, 7, ['c...', 'c...', 'cc..', 'icc.', '.ccc']],
  [14, 5, ['cc.', 'ic.', 'ic.', 'ic.', 'cc.']],
];

/** arm: 0 cocked (loaded), 1 release, 2 follow-through, 3 wrecked. */
function side(st: Style, wheel: number, arm: number): Doll {
  const d = new Doll(32, 32);
  const m = st.mats;
  const H = st.horn;
  const wreck = arm === 3;
  const W = WHEEL_IRON;

  // far side: post and wheels
  const back = new Sketch();
  if (!wreck) back.fill(20, 11, 2, 10, 'd');
  // the Tuskborn engine is dragged on a sledge of log runners, the Lionguard's rolls on iron-shod wheels
  // (two carts on the same wheels were one silhouette in two palettes)
  if (H) back.fill(4, 26, 24, 2, 'e').stamp(27, 24, ['.e', 'ee', 'e.']);
  else {
    back.stamp(7, 21, W[wheel]);
    back.stamp(22, wreck ? 22 : 21, W[1 - wheel]);
  }
  d.put(back.part(), 0, 0, far(m), 0);

  // banner on top of the far post (its pole runs two rows into the post: ending at its top, the turned
  // diagonals opened a gap and the pennant hung in the air)
  const flag = new Sketch();
  if (!wreck) {
    if (H) flag.line(21, 3, 21, 14, 'd').line(20, 9, 20, 14, 'd').stamp(19, 0, ['.nnn.', 'nkdkn', '.nnn.']).stamp(22, 4, ['tttt', 'tttt', 'tTtt', 't.t.']);
    else flag.line(21, 3, 21, 14, 'd').line(20, 9, 20, 14, 'd').dot(21, 2, 'g').stamp(22, 3, ['tttt', 'ttt.', 'tt..']);
  }
  d.put(flag.part(), 0, 0, m, 1);

  // throwing arm, pivoting in the skein at (14, 22)
  const a = new Sketch();
  const ammo = H ? SKULL_AMMO : STONE;
  const cup = (rows: string[]) => rows.map((r) => r.replace(/c/g, H ? 'b' : 'd').replace(/i/g, H ? 'b' : 'i'));
  if (arm < 3) {
    const [x, y, rows] = SIDE_CUP[arm];
    if (arm === 0) a.line(14, 21, 6, 17, 'd', 2);
    else if (arm === 1) a.line(14, 21, 9, 11, 'd', 2);
    else a.line(14, 21, 15, 9, 'd', 2);
    a.stamp(x, y, cup(rows));
    if (arm === 0) a.stamp(2, 11, ammo);
    if (arm === 1) a.stamp(11, 2, ammo);
  } else {
    // snapped arm lying across the frame, its broken ends splintered in fresh pale wood: the one light
    // accent on a wreck (all scorched timber, it read as a mud pile)
    a.line(6, 20, 16, 18, 'd', 2);
    a.line(17, 17, 23, 16, 'd');
    a.stamp(15, 16, ['.p.', 'pp.', '.pp']).stamp(17, 15, ['p.', '.p']);
  }
  d.put(a.part(), 0, 0, m, 2);

  // near frame: rail, post, crossbar, brace
  const f = new Sketch();
  f.fill(3, 22, 26, 3, 'd');
  if (H) {
    f.stamp(2, 22, ['e', 'E', 'e']).stamp(28, 22, ['e', 'E', 'e']);
    for (const x of [7, 17, 24]) f.fill(x, 22, 1, 3, 'b');
  } else {
    f.fill(3, 22, 1, 3, 'i').fill(28, 22, 1, 3, 'i');
    for (const x of [9, 17, 24]) f.fill(x, 22, 1, 3, 'i');
  }
  if (!wreck) {
    // the Tuskborn engine squats low on a short post, the Lionguard's stands tall: two outlines, not
    // one frame in two palettes
    if (H) f.fill(18, 16, 2, 6, 'd').line(26, 21, 21, 18, 'd', 2);
    else f.fill(18, 13, 2, 9, 'd').line(26, 21, 21, 15, 'd', 2);
    if (H) {
      f.stamp(17, 13, ['.ee.', 'eEEe', 'eEEe', '.ee.']);
      f.fill(18, 19, 2, 1, 'b');
    } else {
      f.stamp(17, 10, ['iiii', 'bddi', 'bddi', 'iiii']);
      f.fill(18, 17, 2, 1, 'i');
    }
  } else {
    f.line(18, 21, 22, 15, 'd', 2);
  }
  // a team-dyed panel over the rail, hide for the Tuskborn and canvas for the Lionguard: team colour
  // as a mass on the engine, not just its pennant
  if (!wreck) f.stamp(7, 18, H ? ['tttttt', 'tntttn', 't.t.t.'] : ['tttttt', 'tttttt', '.t..t.']);
  if (H) {
    // two bone tusks lashed to the front beam: the skull it throws is the one white head in profile (a
    // boar skull on the front and tusks off the back made three, round the arm, and noise)
    f.stamp(26, 16, ['...n', '..n.', 'nn..']);
  }
  d.put(f.part(), 0, 0, m, 3);

  // torsion skein (rope coil) at the pivot
  const sk = new Sketch();
  sk.stamp(13, 20, ['.r.', 'rrr', 'rir', 'rrr']);
  d.put(sk.part(), 0, 0, m, 4);

  // near wheels, or the near runner curling up at the front, lashed in hide
  const w = new Sketch();
  if (H) {
    w.fill(2, 26, 26, 2, 'e').stamp(27, 23, ['.ee', 'ee.', 'e..']);
    for (const x of [6, 14, 22]) w.fill(x, 25, 1, 3, 'b');
    if (wreck) w.stamp(1, 27, ['d.tt', 'dttt.', '.t.t']);
  } else {
    w.stamp(5, 23, W[wheel]);
    // the wreck: the near fore wheel off and lying flat by the bed, and the torn team pennant in the mud
    // (in game a flame covers the middle, and every wreck read as one cart with a bonfire)
    if (wreck) w.stamp(22, 27, ['.dddddd.', 'ddd.dddd', '.dddddd.']).stamp(1, 27, ['d.tt', 'dttt.', '.t.t']);
    else w.stamp(20, 23, W[1 - wheel]);
  }
  d.put(w.part(), 0, 0, m, 5);
  return d;
}

// ---------------------------------------------------------------------------
// front and back views share the chassis seen end-on

// wheels edge-on: the tread rolls past as moving notches
const EDGE_IRON = [
  ['.i.', 'idi', 'iDi', 'idi', 'iDi', 'idi', 'iDi', 'idi', '.i.'],
  ['.i.', 'iDi', 'idi', 'iDi', 'idi', 'iDi', 'idi', 'iDi', '.i.'],
];
// the Skullflinger's log runners seen end-on: a lashed log low on the ground, no wheel
const EDGE_LOG = [
  ['...', '...', '...', '...', '.d.', 'ddd', 'dbd', 'ddd', '.d.'],
  ['...', '...', '...', '...', '.d.', 'ddd', 'dbd', 'ddd', '.d.'],
];

const cupRows = (H: boolean, w: number) => {
  const c = H ? 'b' : 'i';
  return [c + '.'.repeat(w - 2) + c, c.repeat(w)];
};

/** Rails, near beam and skein; `skein` = row of the rope bundle. */
function chassis(f: Sketch, H: boolean, skein: number) {
  f.fill(9, 13, 2, 10, 'd').fill(21, 13, 2, 10, 'd');
  f.stamp(11, skein, ['rRrRrRrRrR', 'RrRrRrRrRr']);
  f.fill(8, 22, 16, 3, 'd');
  if (H) {
    f.stamp(8, 22, ['e', 'E', 'e']).stamp(23, 22, ['e', 'E', 'e']);
    f.fill(12, 22, 1, 3, 'b').fill(19, 22, 1, 3, 'b');
  } else {
    f.fill(8, 22, 1, 3, 'i').fill(23, 22, 1, 3, 'i').fill(15, 22, 2, 3, 'i');
  }
}

/**
 * The Lionguard's A-frame of two leaning posts and a crossbar whose top is at row `top`; the Tuskborn's
 * a single forked log, tusk-tipped, the sling slung in the fork (two A-frames head-on were one engine).
 */
function aFrame(f: Sketch, H: boolean, base: number, top: number) {
  if (H) {
    f.fill(15, top + 4, 2, base - top - 4, 'd');
    f.line(15, top + 4, 11, top, 'd', 2).line(16, top + 4, 20, top, 'd', 2);
    f.dot(10, top - 1, 'n').dot(21, top - 1, 'n').dot(11, top - 1, 'n').dot(20, top - 1, 'n');
    f.fill(14, top + 6, 4, 1, 'b').fill(14, top + 9, 4, 1, 'b');
    return;
  }
  f.line(10, base, 13, top + 1, 'd', 2).line(21, base, 18, top + 1, 'd', 2);
  f.fill(12, top, 8, 2, 'd');
  f.fill(12, top, 1, 2, 'i').fill(19, top, 1, 2, 'i').fill(14, top + 1, 4, 1, 'b');
}

function banner(f: Sketch, H: boolean, x: number, y: number, left: boolean) {
  f.line(x, y + 1, x, y + 4, 'd');
  if (H) f.dot(x, y, 'n').stamp(left ? x - 3 : x + 1, y + 1, ['ttt', 'tTt', 't.t']);
  else f.dot(x, y, 'g').stamp(left ? x - 4 : x + 1, y + 1, left ? ['tttt', '.ttt', '..tt'] : ['tttt', 'ttt.', 'tt..']);
}

/** Facing the viewer; throws toward the viewer. */
function front(st: Style, wheel: number, arm: number): Doll {
  const d = new Doll(32, 32);
  const m = st.mats;
  const H = st.horn;
  const wreck = arm === 3;
  const E = H ? EDGE_LOG : EDGE_IRON;
  const ammo = H ? SKULL_AMMO : STONE;

  // rear wheels and rear beam, up the screen
  const bk = new Sketch();
  bk.stamp(6, 13, E[1 - wheel]).stamp(23, 13, E[1 - wheel]);
  bk.fill(9, 12, 14, 2, 'd');
  d.put(bk.part(), 0, 0, far(m), 0);

  // arm behind the crossbar: lying back loaded, then swinging up
  const a = new Sketch();
  if (arm === 0) a.fill(15, 12, 2, 4, 'd').stamp(14, 7, ammo).stamp(13, 10, cupRows(H, 6));
  // (raised two rows short of the cell's top: at row 0 the stone and cup were cut flat with no outline)
  else if (arm === 1) a.fill(15, 6, 2, 10, 'd').stamp(14, 2, ammo).stamp(13, 4, cupRows(H, 6));
  d.put(a.part(), 0, 0, m, 1);

  const f = new Sketch();
  chassis(f, H, 15);
  if (!wreck) aFrame(f, H, 20, 5);
  d.put(f.part(), 0, 0, m, 2);

  // in front: the arm slamming the crossbar, trophies, banner
  const fr = new Sketch();
  // the throw comes at the viewer: the arm swung down over the front, its empty cup low before the frame
  // (slammed upright against the crossbar, the head-on strike barely moved)
  if (arm === 2) fr.fill(15, 12, 2, 8, 'd').stamp(13, 19, H ? ['bbbbbb', 'bkkkkb', '.bbbb.'] : ['iiiiii', 'iDDDDi', '.iiii.']);
  if (wreck) fr.line(9, 18, 22, 13, 'd', 2);
  // the team panel across the front of the frame (see `side`)
  if (!wreck) fr.fill(10, 16, 12, 2, 't');
  if (H) {
    // (the skull alone: tusks either side as well made the engine head-on read as a throne)
    fr.stamp(13, 20, SKULL);
  }
  if (!wreck) banner(fr, H, 20, 0, false);
  d.put(fr.part(), 0, 0, m, 3);

  const w = new Sketch();
  w.stamp(5, 21, E[wheel]).stamp(24, wreck ? 22 : 21, E[wheel]);
  d.put(w.part(), 0, 0, m, 4);
  return d;
}

/** Facing away; throws away from the viewer. */
function back(st: Style, wheel: number, arm: number): Doll {
  const d = new Doll(32, 32);
  const m = st.mats;
  const H = st.horn;
  const wreck = arm === 3;
  const E = H ? EDGE_LOG : EDGE_IRON;
  const ammo = H ? SKULL_AMMO : STONE;

  // front wheels and front beam, up the screen
  const bk = new Sketch();
  bk.stamp(6, 13, E[1 - wheel]).stamp(23, 13, E[1 - wheel]);
  bk.fill(9, 12, 14, 2, 'd');
  if (H) bk.stamp(5, 9, ['n..', 'nn.', '.nn']).stamp(24, 9, ['..n', '.nn', 'nn.']);
  d.put(bk.part(), 0, 0, far(m), 0);

  const fr = new Sketch();
  if (!wreck) {
    aFrame(fr, H, 16, 4);
    if (H) fr.stamp(14, 6, SKULL);
    banner(fr, H, 11, 0, true);
  }
  d.put(fr.part(), 0, 0, m, 1);

  const f = new Sketch();
  chassis(f, H, 17);
  d.put(f.part(), 0, 0, m, 2);

  // the arm is nearer than the crossbar in every pose
  const a = new Sketch();
  if (arm === 0) a.fill(15, 18, 2, 2, 'd').stamp(14, 17, ammo).stamp(12, 20, cupRows(H, 8));
  else if (arm === 1) a.fill(15, 11, 2, 7, 'd').stamp(14, 5, ammo).stamp(13, 9, cupRows(H, 6));
  else if (arm === 2) a.fill(15, 6, 2, 12, 'd').stamp(13, 3, cupRows(H, 6).reverse());
  else a.line(9, 19, 22, 15, 'd', 2);
  d.put(a.part(), 0, 0, m, 3);

  const w = new Sketch();
  w.stamp(5, 21, E[wheel]).stamp(24, wreck ? 22 : 21, E[wheel]);
  d.put(w.part(), 0, 0, m, 4);
  return d;
}

/** The whole engine a pixel lower: a wheel dropping into a rut. */
function jolt(p: Pix): Pix {
  const q = new Pix(p.w, p.h);
  for (let y = p.h - 2; y >= 0; y--) for (let x = 0; x < p.w; x++) q.px[(y + 1) * p.w + x] = p.px[y * p.w + x];
  return q;
}

/** The whole engine a pixel higher: the sledge heaved over a ridge, the other half of its lurch. */
function heave(p: Pix): Pix {
  const q = new Pix(p.w, p.h);
  for (let y = 1; y < p.h; y++) for (let x = 0; x < p.w; x++) q.px[(y - 1) * p.w + x] = p.px[y * p.w + x];
  return q;
}

/** Two puffs of dust at the runners' heels (the sledge's walk beat). */
function dust(p: Pix, i: number): Pix {
  const q = p.clone();
  const x = i === 1 ? 2 : 4;
  q.set(x, 28, 0x8e7a5a);
  q.set(x + 2, 29, 0x6a5a42);
  return q;
}

function draw(kind: SiegeKind, view: View, wheel: number, arm: number): Pix {
  const st = STYLE[kind];
  return (view === 'side' ? side : view === 'down' ? front : back)(st, wheel, arm).render({ flat: true });
}

/** All frames for one siege engine, in the `MWFrames` layout units use. */
export function siegeFrames(kind: SiegeKind, team: number): MWFrames {
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const view: View = D === 'left' || D === 'right' ? 'side' : D;
    // the diagonals turned a quarter toward the camera or away (one profile served all three each way):
    // foreshortened, the far half set back a pixel (sheared column by column like a flyer, the frame, arm
    // and wheels broke into steps and tangled)
    const tilt = dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0;
    const fx = (p: Pix) => {
      const q = tilt ? foreshorten(p, tilt) : p;
      return teamed(D === 'left' ? flipX(q) : q, team);
    };
    const row: Pix[] = [];
    for (const s of SETS)
      for (let i = 0; i < s.n; i++) {
        if (s.action === 'idle') row.push(fx(draw(kind, view, 0, 0)));
        // the wheels turn between frames, and the frame jolts a pixel on the second turn (a two-frame toggle)
        // (the sledge has no wheels to turn: it kicks up dust behind its runners on the other beats)
        // (the jolt in profile only: head-on it pushed a wheel's tip into a stray tick under the rim)
        else if (s.action === 'walk') row.push(fx(i === 2 && view === 'side' ? jolt(draw(kind, view, 0, 0)) : kind === 'skullflinger' && i % 2 ? dust(i === 1 ? heave(draw(kind, view, 0, 0)) : draw(kind, view, 0, 0), i) : draw(kind, view, i % 2, 0)));
        else if (s.action === 'attack') row.push(fx(draw(kind, view, 0, [0, 1, 2, 1][i])));
        else {
          // the wreck is always the broken engine in profile (snapped arm, tilted wheel): head-on it was a
          // dark arch under the flames that read as nothing
          const body = fx(i === 0 ? draw(kind, view, 0, 0) : draw(kind, 'side', 0, 3));
          // the hit: the live colours, barely lifted (a pale wash read as a grey statue in the crowd)
          // the wreck stays scorched timber, not a black hole (at 0.6, through the grade, it went solid black)
          row.push(i === 0 ? tint(buckle(body, 0.85), 0.92, 14) : tint(body, i === 1 ? 0.95 : 0.8));
        }
      }
    frames.push(row);
  }
  return { frames, w: 32, h: 32, ax: 16, ay: 29, sets: SETS.map((s) => ({ ...s })) };
}

/** A profile seen a quarter turned: narrowed to 0.82 about its centre, its far (left) half a pixel higher
 * when turned toward the camera, lower when turned away. */
function foreshorten(src: Pix, tilt: number): Pix {
  const out = new Pix(src.w, src.h);
  const cx = src.w / 2;
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const sx = Math.round(cx + (x - cx) / 0.82);
      const sy = y + (x < cx - 2 ? tilt : 0);
      if (sx < 0 || sy < 0 || sx >= src.w || sy >= src.h) continue;
      const v = src.px[sy * src.w + sx];
      if (v) out.px[y * src.w + x] = v;
    }
  return out;
}
