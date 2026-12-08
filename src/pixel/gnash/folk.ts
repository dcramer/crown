/**
 * The Brotherhood of the Gnash on foot (ART-BIBLE §2): squat, broad and low, the lowest line infantry of the six.
 * Tuskborn have an ashen umber hide, a heavy jaw and two tusks up past it; their coats are soot-black hide, their
 * helms tarnished bronze, a pale wolf pelt over the shoulders. Team colour is a trim, about an eighth of each figure
 * seen from every side: a strip of tabard or cape, a wrap, a band, and one dyed thing per role. Painted over pelt,
 * sleeves and drapes at once (a fifth of each man, and the lightest thing on him) it ran a packed army into one red
 * mass; the hide, bone and bronze between the patches are what part one man from the next.
 *
 * Each role has its own outline in flat black (docs/factions/DISTINCTNESS.md, "The outline pass"):
 *
 * - The **Drudge**: a sack with legs. Hornless, bent double under a dark, lumpy seed sack wider than his back, slung
 *   behind his left shoulder and rising behind his head, never over it; Bitterium in its mouth, his bare banded head
 *   and tusks in front, a mending mallet swung down to the ground at work.
 * - The **Conscript**: a low wedge behind a disc. A dark domed helm of sooty bronze and pale ram's horns curled down
 *   to the jaw beside the tusks, a round shield held forward (his biggest shape: sooty bronze, a lit boss, a riveted
 *   team rim), a war kilt of dyed tongues under it, no pelt, legs wide, the head ahead of the shoulders, a cleaver
 *   kept low.
 * - The **Rocket Shoulder**: a lump under a long tube. A leather cap with small ram's hooks and goggles, a fat bronze
 *   tube longer than he is tall level on his far shoulder, a team band on its tail and its breech lit green; he drops
 *   to one knee to fire, the backblast out behind.
 * - The **Blackened Hand**: the one tall Gnash in the line, a zealot in a soot hood and a robe to the ground, a team
 *   stole, a bone mask, a staff with a lit crystal in its crook over her head and one black hand always raised.
 * - The **Sabotusk**: a sprinter bent double, goggles and a team head-wrap, a tarred keg of Bitterium charge strapped
 *   high on his back, its fuse lit.
 * - **The Prophet Ruk**: Grandmother Ruk Ninewinters, 1.4x a Conscript, white braids, a prophet's hide mantle, a staff
 *   whose bronze claw holds a shard, and a war drum at her hip that she beats.
 * - The **Borrowed Dead**: a grave-grey corpse lent back by Kesk, shambling, arms out, Kesk's coin tied to its brow.
 *
 * The head rule (docs/factions/DISTINCTNESS.md): no pale level line across the top of a Gnash head, the Company's brim,
 * and nothing over the crown, the Warden's antlers.
 *
 * Painted in rig units: x forward (profile) or to the viewer's right (head-on), y up from the ground, 1 px a unit.
 */
import { Pix, hash2 } from '../Pix';
import type { Ramp } from '../palette';
import { BITTER, BONE, BRONZE, DEAD, DYE, FIRE, FUR, GREY, HIDE, HOLLOW, HOT, SKIN, SOOT, STRAP, TEAM, UNIT_INK, ball, bar, column, shard, slab, tone } from './kit';
import { BOB, STRIDE, quarterX, type Ask, type Painter } from '../elms/rig';

type Arms = 'cleaver' | 'rocket' | 'censer' | 'keg' | 'mallet' | 'staff' | 'claws';
export type Gear = 'helm' | 'rider' | 'cap' | 'hood' | 'braids' | 'bare' | 'dead' | 'wrap';

interface Folk {
  /** Hip, shoulder and head-centre heights. */
  hip: number;
  sh: number;
  hy: number;
  /** Head radius. */
  hr: number;
  /** Half-width of the torso at the shoulder. */
  broad: number;
  /** How far the head and shoulders lean forward of the hips in profile (a hunch). */
  hunch: number;
  coat: Ramp;
  legs: Ramp;
  skin: Ramp;
  /** A robe to the shins over the legs. */
  robe?: Ramp;
  /** How far the feet stand apart past the hips head-on (the dead's bow-legged shamble). */
  splay?: number;
  /** How far the robe's hem flares past the shoulders head-on and from behind (the Hand's bell of soot). */
  flare?: number;
  gear: Gear;
  arms: Arms;
  shield?: boolean;
  /** What rides on the back: a seed sack (the Drudge). */
  sack?: boolean;
  /**
   * The team drape: a cape down the back (`cape`), a short mantle (`mantle`), a tabard down the front only, a long stole
   * down front and back (`stole`), a loincloth front and back (`rag`).
   */
  drape: 'cape' | 'mantle' | 'tabard' | 'stole' | 'rag';
  /** What the loincloth is (`rag`): the team's dye unless he wears leather (the Sabotusk, whose side is his wrap and keg). */
  cloth?: Ramp;
  /** A team hide over both shoulders, ragged at its hem. */
  pelt?: boolean;
  /** A war kilt of dyed tongues from the belt to the knees (the Conscript: his side's colour, under the shield). */
  kilt?: boolean;
  /** A broad team band round the robe's hem (the Prophet: her braids and mantle hide her shoulders). */
  hem?: boolean;
  /** The Rocket Spotter's marker: a pole up off the back, a bronze sighting tube on it, the team's pennant flying. */
  spotter?: boolean;
  /** Bone tusks up from the jaw (the dead's are broken stubs). */
  tusks: 'full' | 'stub';
  /** Its diagonals painted three-quarters (`quarter`) rather than squeezed from the head-on drawing. */
  quarter?: boolean;
  /** How far the feet stand apart in profile at rest (the Conscript's wide stance, the Sabotusk's sprint). */
  stance?: number;
  /** A war drum at the hip (the Prophet). */
  drum?: boolean;
  /** Painter canvas. */
  w: number;
  h: number;
  foot: number;
}

const r = Math.round;

/**
 * An attack moves the whole upper body, by step (wind-up, strike, follow-through): rows up (drawn up into the
 * wind-up, down into the blow), and in profile how far the shoulders go forward. At 1x a swing made by an arm alone
 * was a few pixels, and head-on it barely showed at all.
 */
const LEAN: Record<Arms, { up: number[]; fwd: number[] }> = {
  cleaver: { up: [1, -1, 0], fwd: [-0.8, 1.4, 0.6] },
  mallet: { up: [1, -1, 0], fwd: [-0.6, 1.4, 0.6] },
  claws: { up: [1, -1, 0], fwd: [-0.4, 1.8, 0.8] },
  keg: { up: [-1, 1, -1], fwd: [-0.6, 0, 1.6] },
  // the rocket's: crouched to aim, the kick of the shot straightening him, then settling back
  rocket: { up: [0, 0, 0], fwd: [0.4, 0.4, -0.8] },
  censer: { up: [1, -1, 0], fwd: [-0.6, 1.2, 0.4] },
  staff: { up: [1, -1, 0], fwd: [-0.6, 1, 0.2] },
};

/**
 * A death's pose, drawn from the parts (the struck figure sheared and the falling one bent at its joints were a lump):
 * struck (0), recoiling, head snapped back, arms thrown, what he carries jolted; going down (1), on his knees and
 * pitching forward, head dropping, what he held leaving his hands; or lying (2), the corpse's plan (`corpsePlan`). −1
 * alive.
 */
type Fall = -1 | 0 | 1 | 2;

function paint(f: Folk, a: Ask, fall: Fall = -1): Pix {
  const p = new Pix(f.w, f.h);
  const ox = f.w / 2;
  // a diagonal: the head-on (or back) body turned three-quarters, under the profile's arms (as the profile, SE, E and
  // NE were one drawing)
  const q = a.view === 'side' ? a.turn : 0;
  const X = q ? quarterX(ox, q) : (x: number) => ox + x,
    Y = (y: number) => f.foot - y;
  const walking = a.act === 'walk';
  // (struck, the near foot staggers back)
  const stride = walking ? STRIDE[a.i] : fall === 0 ? -0.6 : 0;
  const bob = walking ? BOB[a.i] * 0.7 : 0;
  const st = a.act === 'attack' ? a.i : -1;
  const lean = st >= 0 ? LEAN[f.arms].up[st] : 0;
  if (st >= 0 && a.view === 'side') f = { ...f, hunch: f.hunch + LEAN[f.arms].fwd[st] };
  // struck, he straightens and rocks back; going down, the knees go and the body pitches over them; lying, a little curled
  if (fall >= 0 && a.view === 'side') f = { ...f, hunch: fall === 0 ? f.hunch - 2.6 : fall === 1 ? f.hunch + (f.sh - f.hip) * 0.3 : f.hunch * 0.5 };
  const hip0 = fall === 1 ? f.hip * 0.5 : f.hip,
    sh0 = fall === 1 ? hip0 + (f.sh - f.hip) * 0.78 : fall === 0 ? f.sh + 0.4 : f.sh,
    hy0 = fall === 1 || fall === 0 ? sh0 + f.hy - f.sh : f.hy;
  // the rocketeer drops to one knee to fire: a pose inside the cooldown, nothing set up
  const kneel = f.arms === 'rocket' && st >= 0 ? 2.4 : 0;
  const hip = hip0 - bob - kneel,
    sh = sh0 - bob + lean - kneel,
    hy = hy0 - bob + lean - kneel;
  const view = a.view;
  const P = view === 'side' ? (_x: number, v: number) => X(v) : (x: number) => X(x);
  const ctx: Ctx = { p, f, a, X, Y, st, hip, sh, hy, stride, q, kneel, fall, P };
  if (q && f.quarter) return quarter(ctx);
  if (f.spotter && fall < 2) marker(ctx);
  if (q) {
    // the profile's arms, foreshortened, from the near shoulder: the far one behind the body, the near one over it
    // (the rocket's tube kept its length and rode back on the shoulder: shortened, its team band hid behind his head)
    const rk = f.arms === 'rocket';
    const arms = { ...ctx, X: (x: number) => ox + (q > 0 ? -0.8 : 0.6) - (rk ? 2 : 0) + x * (rk ? 1 : 0.8) };
    farArmSide(arms);
    // (the keg hugged across the chest as head-on: in the near hand alone it was lost on the coat)
    front(ctx, q < 0, f.arms === 'keg' ? undefined : () => {
      nearArmSide(arms);
      // the shield held out ahead on the far arm
      if (f.shield) shieldSide({ ...arms, X: (x: number) => arms.X(x) + 1.4 });
    });
  } else if (view === 'side') side(ctx);
  else front(ctx, view === 'up');
  return p;
}

interface Ctx {
  p: Pix;
  f: Folk;
  a: Ask;
  X: (x: number) => number;
  Y: (y: number) => number;
  /** Attack step (0 windup, 1 strike, 2 follow-through), or −1. */
  st: number;
  hip: number;
  sh: number;
  hy: number;
  stride: number;
  /** A diagonal's turn (1 toward the camera, −1 away), or 0. */
  q: number;
  /** How far he has dropped to one knee (the rocketeer firing), or 0. */
  kneel: number;
  fall: Fall;
  /** The screen x of a point `x` across the body (head-on) and `v` along its facing (in profile); a diagonal has both. */
  P: (x: number, v: number) => number;
}

/** The spotter's marker pole behind the shoulders, the pennant streaming back from it as he walks. */
function marker(c: Ctx) {
  const { p, f, a, X, Y, sh, hy } = c;
  const side = a.view === 'side';
  const px = r(side ? X(-f.hunch - 1.6) : X(a.view === 'up' ? 2.4 : -2.4));
  const top = r(Y(hy + 7));
  const flap = a.act === 'walk' ? a.i & 1 : 0;
  const away = side ? -1 : a.view === 'up' ? 1 : -1;
  part(p, (l) => {
    l.line(px, r(Y(sh - 2)), px, top, STRAP[3]);
    l.rect(px - 1, top - 1, 3, 1, BRONZE[4]);
    l.set(px + (side ? 1 : 0), top, BRONZE[2]);
    for (let i = 1; i <= 4; i++) for (let j = 0; j < 3 - (i >> 1); j++) l.set(px + away * i, top + 1 + j + (i > 2 ? flap : 0), TEAM[j === 0 ? 3 : 2]);
  });
}

/** Draw on a fresh layer, ink it, stack it. */
function part(p: Pix, fn: (l: Pix) => void, ink: number | null = UNIT_INK) {
  const l = new Pix(p.w, p.h);
  fn(l);
  if (ink !== null) l.outline(ink);
  p.blit(l, 0, 0);
}

/** A leg from the hip down to the foot: 2 px of breeches, a darker boot wrapped in strap, the toe forward. */
function leg(l: Pix, fx: number, fy: number, hx: number, hy: number, c: Ramp, lit: number, toe: number) {
  bar(l, r(hx - 1), r(hy), r(fx - 1), r(fy) - 1, 2, c[lit]);
  l.rect(r(fx - 1), r(fy) - 2, 2, 2, STRAP[Math.max(0, lit - 1)]);
  if (toe) l.set(r(fx + (toe > 0 ? 1 : -2)), r(fy) - 1, STRAP[Math.max(0, lit - 1)]);
}

/** An arm from the shoulder (sx, sy) to the hand (hx, hy): coat sleeve, then a skin fist. */
function arm(l: Pix, sx: number, sy: number, hx: number, hy: number, c: Ramp, lit: number, skin: Ramp, fist = skin[2]) {
  bar(l, r(sx), r(sy), r(hx), r(hy), 2, c[lit]);
  // a bronze pauldron at the shoulder (it was a team hide: with the pelt and the drape it dyed the whole upper body,
  // and a packed line ran into one red mass)
  bar(l, r(sx), r(sy), r(sx + (hx - sx) * 0.3), r(sy + (hy - sy) * 0.3), 2, BRONZE[Math.min(4, lit + 1)]);
  l.rect(r(hx), r(hy), 2, 2, fist);
  l.set(r(hx), r(hy), lighter(skin, fist));
}
const lighter = (rp: Ramp, c: number) => rp[Math.min(rp.length - 1, rp.indexOf(c) + 1)] ?? c;

/** Dyed hide (or fur, in `R`): lit from the upper left and falling to its hem, so a mass reads as cloth with a turn, not a sticker. */
function hide(l: Pix, pts: [number, number][], v: number, fall = 0.4, R: Ramp = DYE) {
  let x0 = 1e9,
    x1 = -1e9,
    y0 = 1e9,
    y1 = -1e9;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  // (the dye a step down from the fur's lighting: it sits in its middle steps, under the pelt and the bone in value)
  const v0 = R === DYE ? v - 0.07 : v;
  l.poly(pts, (x, y) => tone(R, v0 + 0.16 * (0.5 - (x - x0) / Math.max(1, x1 - x0)) - (fall * (y - y0)) / Math.max(1, y1 - y0), x, y));
}

/** A ragged hem under whatever is on `l`: every other column a pixel longer, in the dye's dark step. */
function fringe(l: Pix, c = TEAM[1]) {
  for (let x = 0; x < l.w; x++) {
    let y = l.h - 1;
    while (y >= 0 && !l.has(x, y)) y--;
    if (y >= 0 && (x & 1)) l.set(x, y + 1, c);
  }
}

// ---------------------------------------------------------------------------
// profile, facing right

function side(c: Ctx) {
  const { p, f, X, Y, hip, sh, stride } = c;
  const hx = f.hunch;
  const B = f.broad * 0.72;
  const sway = c.a.act === 'walk' ? [0, 1, 0, 1][c.a.i] * 0.7 : 0;
  // the cape or mantle hanging behind, stirring as he walks: the cape a wolfskin with its dyed strip down the back seen
  // edge-on, a band along its trailing edge (all dye, it met the shield of the man behind and a file ran red)
  if (f.drape === 'cape' || f.drape === 'mantle') {
    // (the cape to the hips, so the legs stand clear under the wedge of his back)
    const cape = f.drape === 'cape',
      low = cape ? hip - 0.6 : hip - 1;
    part(p, (l) => {
      hide(l, [[X(hx - 0.8), Y(sh + 0.8)], [X(hx - B - 1), Y(sh)], [X(-B - 1.8 - sway), Y(low)], [X(-0.8 - sway), Y(low - 0.6)], [X(0.4), Y(hip)]], 0.6, 0.4, cape ? FUR : TEAM);
      if (cape) hide(l, [[X(hx - B + 1.2), Y(sh + 0.4)], [X(hx - B - 1), Y(sh)], [X(-B - 1.8 - sway), Y(low)], [X(-B + 1.2 - sway), Y(low - 0.2)]], 0.62);
    });
  }
  // the seed sack bowing him double: on his back behind the head, rising over it there, wider than his back (the
  // outline pass: a sack with legs)
  if (f.sack && c.fall < 1) part(p, (l) => sackLoad(l, X(hx - 5.8), Y(sh + 3.6 + jolt(c)), 5.8, 5, -1));
  // the far arm (shield arm), behind the body
  if (c.fall >= 0) fallGear(c, false);
  else farArmSide(c);
  // the legs: the far one in shade, then the near one; a robe over them for the Hand. Kneeling, the far foot planted
  // ahead with its knee up, the near knee on the ground and its shin back along it
  if (c.kneel)
    part(p, (l) => {
      bar(l, r(X(-0.4)), r(Y(hip)), r(X(2.6)), r(Y(hip - 0.6)), 2, f.legs[1]);
      bar(l, r(X(2.4)), r(Y(hip - 0.6)), r(X(2.8)), r(Y(0)) - 1, 2, f.legs[1]);
      l.rect(r(X(2.6)), r(Y(0)) - 1, 3, 1, STRAP[0]);
      bar(l, r(X(0)), r(Y(hip)), r(X(-0.8)), r(Y(0.6)), 2, f.legs[2]);
      bar(l, r(X(-0.8)), r(Y(0.6)), r(X(-4)), r(Y(0.6)), 2, f.legs[2]);
      l.rect(r(X(-4.6)), r(Y(0)) - 2, 2, 2, STRAP[1]);
    });
  else if (!f.robe && c.fall > 0) part(p, (l) => knelt(l, c));
  else if (!f.robe) {
    // (a long reach so the planted foot keeps up with his pace; the stance's crossed stride already covers it)
    const sp = f.stance ?? 0,
      reach = f.arms === 'keg' || !f.stance ? 3.2 : 2.2;
    part(p, (l) => leg(l, X(0) + r(-stride * reach - sp), Y(0), X(-0.2), Y(hip), f.legs, 1, 1));
    part(p, (l) => leg(l, X(0) + r(stride * reach + sp), Y(0), X(0.4), Y(hip), f.legs, 2, 1));
  }
  if (f.kilt) part(p, (l) => kilt(l, X(-B - 0.6), X(B + 0.8), Y(hip), c, 0.6));
  part(p, (l) => {
    if (f.robe) {
      slab(l, [[X(-1.8), Y(hip + 1)], [X(2), Y(hip + 1)], [X(2.6 + stride * 0.6), Y(0.6)], [X(-2.8 + stride * 0.3), Y(0.6)]], f.robe, 0.55, 0.35);
      l.rect(r(X(1 + stride * 1.4)), r(Y(0.6)), 2, 1, STRAP[1]);
      if (f.hem) hide(l, [[X(-2.4 + stride * 0.2), Y(3.6)], [X(2.4 + stride * 0.5), Y(3.6)], [X(2.6 + stride * 0.6), Y(0.6)], [X(-2.8 + stride * 0.3), Y(0.6)]], 0.62, 0.35);
    }
    // the torso: a barrel of soot hide, deep in the chest, leaning into the hunch
    slab(l, [[X(-B), Y(hip)], [X(B), Y(hip)], [X(hx + B + 0.4), Y(sh - 0.6)], [X(hx + B - 0.6), Y(sh + 0.4)], [X(hx - B), Y(sh + 0.4)]], f.coat, 0.62, 0.3);
    // the belt and its bronze buckle
    l.line(r(X(-B)), r(Y(hip + 0.8)), r(X(B)), r(Y(hip + 0.8)), STRAP[0]);
    l.set(r(X(B - 0.6)), r(Y(hip + 0.8)), BRONZE[3]);
    // (a cape-wearer's tabard too, as head-on; never over a kilt, which with it made one panel chest to knee: a surcoat)
    if (f.drape === 'tabard' || (f.drape === 'cape' && !f.kilt)) hide(l, [[X(hx + 0.4), Y(sh)], [X(hx + B + 0.2), Y(sh - 0.6)], [X(B + 0.6), Y(hip - 1.6)], [X(0.6), Y(hip - 1)]], 0.66);
    if (f.drape === 'mantle') hide(l, [[X(hx - 2), Y(sh + 0.8)], [X(hx + B + 0.6), Y(sh + 0.4)], [X(hx + B + 0.8), Y(sh - 2.2)], [X(hx - 2.4), Y(sh - 2.6)]], 0.66, 0.3);
  });
  // the stole down the front of the robe to its hem
  if (f.drape === 'stole') part(p, (l) => hide(l, [[X(hx + B - 2.4), Y(sh + 0.2)], [X(hx + B + 0.4), Y(sh - 0.2)], [X(B + 0.8 + stride * 0.4), Y(1.4)], [X(B - 2 + stride * 0.4), Y(1.4)]], 0.7, 0.3));
  // the loincloth: a wrap round the hips and a long flap in front that swings with the stride
  if (f.drape === 'rag')
    part(p, (l) => {
      hide(l, [[X(-B - 0.2), Y(hip + 0.4)], [X(B + 0.2), Y(hip + 0.4)], [X(B + 0.4), Y(hip * 0.72)], [X(-B - 0.4), Y(hip * 0.68)]], 0.62, 0.3, f.cloth);
      hide(l, [[X(B - 2.2), Y(hip)], [X(B + 0.2), Y(hip)], [X(B + 0.4 + stride * 0.6), Y(hip * 0.45)], [X(B - 2 + stride * 0.6), Y(hip * 0.48)]], 0.6, 0.3, f.cloth);
      fringe(l, (f.cloth ?? DYE)[0]);
    });
  // the wolf pelt over the shoulders
  if (f.pelt)
    part(p, (l) => {
      hide(l, [[X(hx - B - 0.6), Y(sh + 1.2)], [X(hx + B + 0.2), Y(sh + 1)], [X(hx + B + 0.8), Y(sh - 1.8)], [X(hx - B - 0.8), Y(sh - 2.4)]], 0.74, 0.5, FUR);
      fringe(l, FUR[1]);
    });
  // the Sabotusk's charge strapped high on his back, its fuse up behind his head
  if (f.arms === 'keg' && c.fall < 1) part(p, (l) => kegBack(l, X(hx - 1.8), Y(sh + 2.4 + jolt(c)), c, 9));
  if (f.drum) drumAt(c, X(hx + B + 1.4), Y(hip + 0.6), 2.2);
  // (the head over the arm, so an arm's ink never eats the tusks; over the rocket's tube too, which rides the far
  // shoulder behind his cheek)
  if (c.fall >= 0) fallGear(c, true);
  else {
    nearArmSide(c);
    if (f.shield) shieldSide(c);
  }
  head(c, X(hx + 0.4 + HEAD_FALL[c.fall + 1][0]), Y(sh) + 1 + HEAD_FALL[c.fall + 1][1], 'side');
}

/**
 * Where the head goes as he falls, by `fall` + 1: [forward, rows down in profile, rows down head-on]. Struck it snaps
 * back; going down it drops (head-on, a row less: the pitched body is short there, and the head hid it).
 */
const HEAD_FALL = [[0, 0, 0], [-1, -1, -1], [1.2, 2, 1], [0.4, 0, 0]];
/** How far what rides his back (the sack, the keg) jumps when he is struck. */
const jolt = (c: Ctx) => (c.fall === 0 ? 1.2 : 0);

/**
 * The legs in profile as he goes down (`fall` 1), both knees on the ground and the shins back along it; or lying
 * (2), curled, the knees drawn up before him.
 */
function knelt(l: Pix, c: Ctx) {
  const { f, X, Y, hip } = c;
  for (const [dx, lit] of [[-0.6, 1], [0.4, 2]]) {
    const [kx, ky, fx, fy] = c.fall === 1 ? [1.8, 0.8, -2.6, 0.8] : [3, hip * 0.55, 0.6, 0];
    bar(l, r(X(dx)), r(Y(hip)), r(X(kx + dx)), r(Y(ky)), 2, f.legs[lit]);
    bar(l, r(X(kx + dx)), r(Y(ky)), r(X(fx + dx)), r(Y(fy)), 2, f.legs[lit]);
    l.rect(r(X(fx + dx)) - 1, r(Y(fy)) - 1, 2, 2, STRAP[lit - 1]);
  }
}

/**
 * The Sabotusk's keg strapped high across his shoulders (the outline pass: a sprinter bent double, the charge high on
 * his back): its fuse sputters as he runs, and flares when he lights it to throw himself at the wall.
 */
function kegBack(l: Pix, x: number, y: number, c: Ctx, w = 7) {
  keg(l, x, y, c.a.i, w);
  // (a ball of fire, no rays: rays over his head stood up as antlers)
  if (c.st === 1) flare(l, r(x) + (w >> 1) - 2, r(y) - 5, 2, FIRE, false);
  else if (c.st === 0) l.set(r(x) + (w >> 1) - 2, r(y) - 5, FIRE[3]);
}

/**
 * The Prophet's war drum at her hip: a short bronze-hooped barrel with a pale hide head, a team band round it. Struck
 * (the Blood Drum), a ring of green beats out from it.
 */
function drumAt(c: Ctx, x: number, y: number, rx: number) {
  part(c.p, (l) => {
    const x0 = r(x - rx),
      w = r(rx * 2) + 1,
      y0 = r(y) - 2;
    l.rect(x0, y0, w, 5, (px, py) => (py === y0 || py === y0 + 4 ? BRONZE[py === y0 ? 4 : 1] : py === y0 + 2 ? TEAM[px < x0 + 2 ? 3 : 2] : STAVE[px < x0 + 2 ? 3 : 1]));
    l.rect(x0, y0 - 1, w, 1, (px) => RAWHIDE[px < x0 + 2 ? 4 : 3]);
    if (c.st === 1) for (let i = 0; i < 12; i++) if (i % 2) l.set(r(x + Math.cos((i / 12) * Math.PI * 2) * (rx + 3)), r(y + Math.sin((i / 12) * Math.PI * 2) * 2.4), BITTER[3]);
  });
}

function farArmSide(c: Ctx) {
  const { p, f, X, Y, st, sh, hip } = c;
  const hx = f.hunch;
  if (f.shield) return;
  if (f.arms === 'rocket') {
    // the far hand out ahead, bracing the tube from under it
    const kick = st === 2 ? -1 : 0;
    part(p, (l) => arm(l, X(hx - 0.4), Y(sh - 0.6), X(hx + 6.4 + kick), Y(sh - 1.2), f.coat, 1, f.skin, f.skin[1]));
    return;
  }
  if (f.arms === 'claws') {
    // the dead's far arm out before him too, a step higher than the near
    const [hx2, hy2] = st === 0 ? [hx + 0.8, sh + 3.8] : st === 1 ? [hx + 4.4, sh - 2] : st === 2 ? [hx + 3.4, hip + 1] : [hx + 4.4, sh + 0.4];
    part(p, (l) => arm(l, X(hx - 0.2), Y(sh - 0.4), X(hx2), Y(hy2), f.coat, 0, f.skin, f.skin[1]));
    return;
  }
  if (f.arms === 'staff' || f.arms === 'censer') {
    // the staff in the far hand, upright and planted forward
    part(p, (l) => {
      const fwd = st === 1 ? 1.4 : st === 0 ? -0.6 : 0;
      arm(l, X(hx - 0.4), Y(sh - 0.6), X(hx + 2.4 + fwd), Y(sh - 3.4 + staffLift(c)), f.coat, 1, f.skin);
    });
    staffSide(c, X(hx + 3.2 + (st === 1 ? 1.4 : st === 0 ? -0.6 : 0)));
    return;
  }
  // a plain far arm swinging opposite the near leg
  part(p, (l) => arm(l, X(hx - 0.2), Y(sh - 0.4), X(hx + 0.6 - c.stride * 1.4), Y(c.hip), f.coat, 0, f.skin, f.skin[1]));
}

/**
 * The Conscript's shield in profile, on the far arm but drawn over the chest and the cleaver's arm: held forward and a
 * little turned, a sooty bronze face, a riveted team rim and a lit boss (behind the body it was lost, and it is the
 * line's sign at a glance). A face dyed whole was the biggest red thing in a file seen side-on; a pale face in a
 * dyed rim was the Empire's "blue oval shield" (gnash2): the boss is what a kite or oval shield doesn't have.
 */
function shieldSide(c: Ctx) {
  const { p, f, X, Y, st, sh } = c;
  const hx = f.hunch;
  part(p, (l) => {
    const fwd = st === 1 ? 1 : 0;
    // (its top clear of the jaw: tucked under it, the helm ate the face of the shield in every side facing; a disc
    // as tall as his body, the wedge's face in the outline pass)
    const cx = X(hx + 5 + fwd),
      cy = Y(sh - 3.2);
    // (the outline pass's size: a step bigger with the ram's horns, it cluttered his middle)
    disc(l, cx, cy, 3, 5.6);
    boss(l, r(cx) - 1, r(cy) - 1);
  });
}

function staffSide(c: Ctx, x: number) {
  const { p, f, Y } = c;
  const lift = staffLift(c);
  const top = f.hy + 6 + lift;
  part(p, (l) => {
    l.line(r(x), r(Y(top)), r(x), r(Y(0.2 + lift)), BONE[2]);
    l.line(r(x) - 1, r(Y(top - 1)), r(x) - 1, r(Y(1 + lift)), BONE[3]);
    if (f.arms === 'staff') {
      // the Prophet's crown: a bronze claw holding a shard of Bitterium
      l.line(r(x) - 2, r(Y(top + 2)), r(x), r(Y(top)), BRONZE[3]);
      l.line(r(x) + 2, r(Y(top + 2)), r(x), r(Y(top)), BRONZE[2]);
      shard(l, r(x), r(Y(top + 1)), 5, 3, 0);
      prayer(l, r(x) - 1, r(Y(top - 0.6)), -1);
    } else handCrystal(l, r(x), r(Y(top)), c.st === 1);
  });
}

/** The Hand's staff head: a bronze crook closed round a lit shard of Bitterium, high over the hood; flaring as she casts. */
function handCrystal(l: Pix, x: number, y: number, cast: boolean) {
  l.line(x - 1, y + 1, x - 1, y - 2, BRONZE[3]);
  l.line(x + 1, y + 1, x + 1, y - 2, BRONZE[1]);
  l.set(x, y - 3, BRONZE[4]);
  // (the crystal in its light steps only: its deep greens sat on a green side's dye, teamcheck ΔE 19)
  l.set(x, y - 2, BITTER[3]);
  l.set(x, y - 1, BITTER[4]);
  l.set(x, y, BITTER[3]);
  // (a glow without rays: a rayed flare over the crook was a cross, the Empire's)
  if (cast) l.ellipse(x, y - 1, 2.2, 2.2, (_x, _y, nx, ny) => (nx * nx + ny * ny < 0.3 ? BITTER[4] : BITTER[3]));
}

function nearArmSide(c: Ctx) {
  const { p, f, X, Y, st, sh, hip } = c;
  const hx = f.hunch;
  const sx = X(hx + 0.2),
    sy = Y(sh - 0.4);
  part(p, (l) => {
    switch (f.arms) {
      case 'cleaver': {
        // raised back over the shoulder, then the chop down in front
        const [hx2, hy2, bx, by] =
          st === 0 ? [hx - 1.4, sh + 1.4, hx - 4.6, sh + 4.4] : st === 1 ? [hx + 3.6, sh - 1, hx + 8, sh - 3.6] : st === 2 ? [hx + 2.6, hip - 0.4, hx + 5, hip - 4.4] : [hx + 2.4, sh - 2.8, hx + 5.6, sh - 0.6];
        arm(l, sx, sy, X(hx2), Y(hy2), f.coat, 2, f.skin);
        cleaver(l, X(hx2) + 0.5, Y(hy2), X(bx), Y(by));
        break;
      }
      case 'rocket': {
        // a bronze tube on the far shoulder, level with his cheek and behind his head, long out behind him and out in
        // front: the man stands whole under and before it, face, tusks, pelt, tabard, the near fist on the grip and the
        // far hand bracing it ahead (a four-row tube across his chest, over a red pelt and loincloth, was the whole
        // figure: a launcher on legs). Lit top, dark belly, a team band on its tail; the breech lit green; the
        // warhead's bone nose in the mouth until it fires, then a flash and the kick.
        const kick = st === 2 ? -1 : 0;
        // (longer than he is tall, the outline pass: a kneeling lump under a long tube)
        const yT = r(Y(sh)) - 2,
          xa = r(X(hx - 10)) + kick,
          xb = r(X(hx + 11)) + kick;
        fatTube(l, xa, xb, yT, st, true);
        // the near arm down and forward to the grip under the tube, the fist on it
        arm(l, sx, sy + 1, X(hx + 3.4 + kick), Y(sh - 1.4), f.coat, 3, f.skin);
        l.set(r(X(hx + 3.4 + kick)) + 1, yT + 4, STRAP[2]);
        break;
      }
      case 'keg': {
        // sprinting, the arm pumping; reaching back over his shoulder to the fuse, then flung forward as it flares
        const [hx2, hy2] = st === 0 ? [hx - 1.4, sh + 2.6] : st === 1 ? [hx + 3.6, sh + 0.6] : st === 2 ? [hx + 3, sh - 1] : [hx + 1.2 + c.stride * 1.8, hip + 1];
        arm(l, sx, sy, X(hx2), Y(hy2), f.coat, 2, f.skin);
        break;
      }
      case 'mallet': {
        // at work: raised before his face, then driven down to the ground ahead of him
        const [hx2, hy2, mx, my] = st === 0 ? [hx + 1.6, sh + 1.6, hx + 2.6, sh + 4.4] : st === 1 ? [hx + 3, sh - 3.4, hx + 5, 1] : st === 2 ? [hx + 2.8, sh - 3.6, hx + 5.2, 1.2] : [hx + 0.8, hip + 0.6, hx + 2.4, hip - 2.2];
        arm(l, sx, sy, X(hx2), Y(hy2), f.coat, 2, f.skin);
        l.line(r(X(hx2)) + 1, r(Y(hy2)), r(X(mx)), r(Y(my)), BONE[1]);
        l.rect(r(X(mx)) - 1, r(Y(my)) - 1, 3, 2, BRONZE[2]);
        l.set(r(X(mx)) - 1, r(Y(my)) - 1, BRONZE[4]);
        break;
      }
      case 'censer': {
        // the blackened hand: raised before her always (the outline pass), up over her head as she casts, then thrust
        // out flaring green
        const [hx2, hy2] = st === 1 ? [hx + 5.4, sh + 2] : st === 0 ? [hx + 1.6, sh + 5] : st === 2 ? [hx + 4.6, sh - 1] : [hx + 4.8, sh + 3.4];
        arm(l, sx, sy, X(hx2), Y(hy2), f.coat, 2, f.skin, SOOT[0]);
        if (st === 0 || st === 2) l.set(r(X(hx2)) + 2, r(Y(hy2)), BITTER[3]);
        if (st === 1) flare(l, r(X(hx2)) + 4, r(Y(hy2)) + 1, 2.4);
        break;
      }
      case 'staff': {
        // the Prophet's free hand on her drum: raised high, then beaten down on its head (the Blood Drum)
        const dx = f.broad * 0.72 + 1.4;
        const [hx2, hy2] = st === 1 ? [hx + dx, hip + 1.6] : st === 0 ? [hx + dx - 0.6, sh + 3.4] : st === 2 ? [hx + dx + 0.4, hip + 3] : [hx + 0.6 - c.stride, hip + 0.6];
        arm(l, sx, sy, X(hx2), Y(hy2), f.coat, 2, f.skin);
        break;
      }
      case 'claws': {
        // reaching: both arms straight out in front, raised over the head, raked down, then hanging low
        const [hx2, hy2] = st === 0 ? [hx + 1.6, sh + 3.4] : st === 1 ? [hx + 5, sh - 3.6] : st === 2 ? [hx + 3.8, hip] : [hx + 5.2, sh - 0.6];
        arm(l, sx, sy, X(hx2), Y(hy2), f.coat, 2, f.skin);
        l.set(r(X(hx2)) + 2, r(Y(hy2)) + 1, f.skin[3]);
        break;
      }
    }
  });
}

/** A burst at (cx, cy) in a ramp's light end (Bitterium's by default, or fire): a white heart, a ball, four rays. */
export function flare(l: Pix, cx: number, cy: number, rad: number, R: Ramp = BITTER, rays = true) {
  const n = R.length;
  l.ellipse(cx, cy, rad, rad, (_x, _y, nx, ny) => (nx * nx + ny * ny < 0.2 ? R[n - 1] : nx * nx + ny * ny < 0.55 ? R[n - 2] : R[n - 3]));
  // (rays on the diagonals: four square to the axes made every flash a cross, the Empire's mark)
  if (!rays) return;
  const k = r(rad * 0.75) + 1;
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    l.set(r(cx) + dx * k, r(cy) + dy * k, R[n - 2]);
    l.set(r(cx) + dx * (k + 1), r(cy) + dy * (k + 1), R[n - 3]);
  }
}

/** The rocket's backblast: a green-lit flash at the breech and a plume of smoke widening out behind it (`dir` −1 to the left). */
function backblast(l: Pix, x: number, y: number, dir: number) {
  puff(l, x + dir * 10, y - 1, 3.6, 3);
  puff(l, x + dir * 6, y, 3, 2.4);
  flare(l, x + dir * 2, y, 1.6, FIRE);
}

/** A puff of grey smoke, broken at its edge. */
export function puff(l: Pix, cx: number, cy: number, rx: number, ry: number) {
  l.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => (nx * nx + ny * ny > 0.6 && (x + y) % 3 === 0 ? null : ny < -0.2 ? GREY[4] : nx > 0.3 ? GREY[2] : GREY[3]));
}

/** A bronze cleaver from the fist at (x0, y0) to the blade's tip at (x1, y1): a short haft, a broad blade, one lit edge. */
function cleaver(l: Pix, x0: number, y0: number, x1: number, y1: number) {
  const mx = x0 + (x1 - x0) * 0.35,
    my = y0 + (y1 - y0) * 0.35;
  l.line(r(x0), r(y0), r(mx), r(my), STRAP[3]);
  bar(l, r(mx) - 1, r(my), r(x1) - 1, r(y1), 3, BRONZE[2]);
  l.line(r(mx), r(my), r(x1), r(y1), BRONZE[3]);
  l.line(r(mx) + 1, r(my), r(x1) + 1, r(y1), BRONZE[4]);
  l.set(r(x1) + 1, r(y1), BONE[4]);
}

/**
 * The Drudge's seed sack: dark soot-brown hide, lumpy with the seed in it, a belly and a hump to its neck that leans
 * `lean` (−1 left, 1 right) up behind his head. Pale and round over his head it was the Company's brim.
 */
function sack(l: Pix, cx: number, cy: number, rx: number, ry: number, lean: number) {
  ball(l, cx, cy, rx, ry, SACK, 0.08);
  ball(l, cx + lean * rx * 0.35, cy - ry * 0.75, rx * 0.62, ry * 0.6, SACK, 0.14);
  ball(l, cx - lean * rx * 0.55, cy + ry * 0.35, rx * 0.5, ry * 0.5, SACK, 0);
  // a patch of the side's dyed hide sewn on its belly (a band round it, it was a brim)
  l.ellipse(cx - lean * 0.6, cy + ry * 0.12, rx * 0.46, ry * 0.44, (x, y, nx, ny) => (nx * nx + ny * ny > 0.8 && (x + y) & 1 ? STRAP[1] : tone(DYE, 0.7 - nx * 0.12 - ny * 0.2, x, y)));
}

/**
 * A keg of Bitterium charge, as big as his chest: tarred staves bound in bronze, a band of the team's paint round its
 * middle, the fist daubed in bone, a green slot, a lit fuse spitting fire. `w` across: its round end in profile, its
 * length head-on and from behind, where he carries it across his belly wider than he is.
 */
function keg(l: Pix, x: number, y: number, i: number, w = 6) {
  const x0 = r(x) - (w >> 1),
    y0 = r(y) - 3;
  // (painted all over, a keg was the biggest red thing in a crowd: the band is one unbroken face, the daub and the slot
  // beside it)
  const band = (px: number) => Math.abs(px - x0 - (w - 1) / 2) < Math.max(1, w / 6);
  l.rect(x0, y0, w, 6, (px, py) =>
    py === y0 || py === y0 + 5 ? BRONZE[py === y0 ? 4 : 2] : band(px) ? TEAM[py === y0 + 1 ? 3 : py === y0 + 4 ? 1 : 2] : px === x0 + w - 1 ? STAVE[0] : px <= x0 + 1 ? STAVE[3] : STAVE[(px - x0) * 2 >= w + 2 ? 1 : 2],
  );
  const dx = w - 2;
  l.set(x0 + dx, y0 + 3, BONE[4]);
  l.set(x0 + dx, y0 + 4, BITTER[3]);
  l.set(x0 + dx, y0 - 1, STRAP[2]);
  l.set(x0 + dx + (i & 1), y0 - 2, FIRE[2 + (i & 1)]);
}

// ---------------------------------------------------------------------------
// three-quarters, toward the camera (SE, `q` 1) and away (NE, −1)

/**
 * A diagonal painted as one: the body a turned barrel, its broad face (the chest, or from behind the back) toward its
 * facing and its near flank beside it, about as wide as head-on, the far shoulder turning away; legs, arms and gear
 * swinging along the facing as in profile; the head its own three-quarter drawing. (Squeezed from the head-on drawing,
 * the near half whole and the far half halved, it stood narrower than the profile.)
 */
function quarter(c: Ctx): Pix {
  const { p, f, Y, st, hip, sh, q, stride } = c;
  const B = f.broad,
    D = B * 0.72,
    h = f.hunch;
  // the screen x of a point `x` across the body (as the head-on or from-behind drawing has it: the near side is −q)
  // and `v` along its facing (forward is to the right both ways)
  const ox = f.w / 2;
  const P = (x: number, v: number) => ox + 0.82 * x + 0.62 * v;
  const nr = -q;
  const toward = q > 0;
  // the torso's edges at a height: its back-and-near corner (or far-and-back, turned away) to its front-and-far
  const lvl = (y: number, w: number, v: number): [number, number, number] => [P(-w, -D + v), P(w, D + v), P(nr * w, -nr * D + v)];
  const L = [lvl(sh + 0.4, B, h), lvl(sh - 1.6, B + 0.2, h * 0.8), lvl(hip, B - 0.8, 0)];
  const ys = [Y(sh + 0.4), Y(sh - 1.6), Y(hip)];
  // the plane between the broad face and the flank at a row
  const edge = (y: number) => (y < ys[1] ? L[0][2] + ((L[1][2] - L[0][2]) * (y - ys[0])) / (ys[1] - ys[0]) : L[1][2] + ((L[2][2] - L[1][2]) * (y - ys[1])) / (ys[2] - ys[1]));
  const qc: Ctx = { ...c, X: (v: number) => P(0, v), P };
  const alive = c.fall < 0,
    held = c.fall < 1;

  if (f.spotter) marker(qc);
  // the sack over his left shoulder in every facing, so it sweeps across his back as he turns: toward the camera that
  // is the far one, the sack humped behind his head (set out past it, hump and crystal read as the Hexer's staff:
  // rolecheck 0.29); turned away it is the near side of his back, in front of it, as from behind. (Behind the near
  // shoulder, it jumped from his left head-on to his right.)
  if (f.sack && toward && held) part(p, (l) => sackLoad(l, P(1.4, -D - 3.4), Y(sh + 3.6 + jolt(c)), 5.8, 5.2, -1));
  if (f.arms === 'keg' && toward && held) part(p, (l) => kegBack(l, P(0, -D - 0.6), Y(sh + 3 + jolt(c)), c, 6));
  // the Conscript's wolfskin cape hanging behind him, seen past his back toward the camera (its dyed strip down the back
  // hidden, as head-on)
  if (f.drape === 'cape' && toward) part(p, (l) => hide(l, [[P(-B - 0.4, -D + h - 0.6), Y(sh)], [P(B + 0.4, -D + h - 0.6), Y(sh)], [P(B + 1.2, -D - 1), Y(hip)], [P(-B - 1.2, -D - 1), Y(hip)]], 0.5, 0.4, FUR));
  // the shield on the far arm: toward the camera held out ahead over the chest; turned away its strapped back past his
  // far side, as from behind
  const sx = toward ? P(q * (B - 1), D + h + 1.2) : P(q * (B + 1.2), h - 1.4) - 1.6,
    sy = Y(sh - 3);
  if (!alive) fallGear(qc, false);
  else if (f.shield) {
    if (!toward)
      part(p, (l) => {
        arm(l, P(q * B, h), Y(sh - 0.4), sx + 1, sy + 1, f.coat, 0, f.skin, f.skin[1]);
        shieldFace(l, sx, Y(sh - 2.6), true);
      });
  }
  // the far arm, behind the body
  else if (f.arms === 'rocket') part(p, (l) => arm(l, P(q * B, h - 0.4), Y(sh - 0.6), P(q * (B + 0.6), h + 6.4 + (st === 2 ? -1 : 0)), Y(sh - 1.2), f.coat, 1, f.skin, f.skin[1]));
  else if (f.arms === 'claws') {
    // the dead's far arm out before it too, a step higher than the near
    const [v, y] = st === 0 ? [h + 0.8, sh + 3.8] : st === 1 ? [h + 4.4, sh - 2] : st === 2 ? [h + 3.4, hip + 1] : [h + 4.4, sh + 0.4];
    part(p, (l) => arm(l, P(q * B, h), Y(sh - 0.4), P(q * (B + 0.4), v), Y(y), f.coat, 0, f.skin, f.skin[1]));
  } else if (f.arms !== 'staff' && f.arms !== 'censer') part(p, (l) => arm(l, P(q * B, h), Y(sh - 0.4), P(q * (B + 0.4), h + 0.6 - stride * 1.4), Y(hip), f.coat, 0, f.skin, f.skin[1]));
  // the staff in the far hand, upright and planted ahead as in profile: past the far shoulder toward the camera, behind
  // the body turned away (its crystal over the head either way)
  const staffV = h + 2.4 + (st === 1 ? 1.4 : st === 0 ? -0.6 : 0);
  const staff = () => {
    part(p, (l) => arm(l, P(q * B, h), Y(sh - 0.6), P(q * (B + 0.6), staffV - 0.8), Y(sh - 3.4 + staffLift(c)), f.coat, toward ? 1 : 0, f.skin));
    staffSide(c, P(q * (B + 0.6), staffV));
  };
  if ((f.arms === 'staff' || f.arms === 'censer') && !toward && alive) staff();
  // the legs, the far one first: the stride carries the near foot forward as in profile, the back foot's heel up
  if (!f.robe)
    part(p, (l) => {
      const reach = f.arms === 'keg' || !f.stance ? 3.2 : 2.2;
      for (const sd of [-nr, nr]) {
        const fv = (sd === nr ? 1 : -1) * (stride * reach + (f.stance ?? 0));
        leg(l, P(sd * 1.8, fv), Y(fv < 0 ? 1 : 0), P(sd * 1.5, 0), Y(hip), f.legs, sd === nr ? 2 : 1, 1);
      }
    });
  if (f.kilt) part(p, (l) => kilt(l, L[2][0] - 0.8, L[2][1] + 0.8, Y(hip), c, toward ? 0.66 : 0.56));
  // the robe to the ground, its hem flared and swinging with the stride, a dyed band round it (the Prophet)
  if (f.robe)
    part(p, (l) => {
      const fl = 0.6 + (f.flare ?? 0);
      slab(l, [[P(-B + 0.4, -D * 0.8), Y(hip + 1)], [P(B - 0.4, D * 0.8), Y(hip + 1)], [P(B + fl, D + stride * 0.6), Y(0.6)], [P(-B - fl, -D + stride * 0.3), Y(0.6)]], f.robe!, toward ? 0.58 : 0.5, 0.35);
      if (f.hem) hide(l, [[P(-B + 0.1, -D), Y(3.6)], [P(B - 0.1, D), Y(3.6)], [P(B + fl, D + stride * 0.6), Y(0.6)], [P(-B - fl, -D + stride * 0.3), Y(0.6)]], toward ? 0.64 : 0.56, 0.35);
    });
  part(p, (l) => {
    // the torso: the broad face at its middle light, the flank lit (the viewer's left) or in shade (the right)
    const pts: [number, number][] = [[L[0][0], ys[0]], [L[0][1], ys[0]], [L[1][1], ys[1]], [L[2][1], ys[2]], [L[2][0], ys[2]], [L[1][0], ys[1]]];
    const flank = toward ? 0.74 : 0.5;
    l.poly(pts, (x, y) => tone(f.coat, (x + 0.5 < edge(y) === toward ? flank : 0.62) - (0.3 * (y - ys[0])) / (ys[2] - ys[0]), x, y));
    l.line(r(L[2][0]), r(Y(hip + 0.8)), r(L[2][1]), r(Y(hip + 0.8)), STRAP[0]);
    if (toward) l.set(r(P(0, D)), r(Y(hip + 0.8)), BRONZE[3]);
    // the tabard down the chest, turned with it
    const T = Math.min(B - 0.6, 2.8);
    if (toward && f.drape === 'tabard')
      hide(l, [[P(-T, D + h), Y(sh + 0.2)], [P(T, D + h), Y(sh + 0.2)], [P(T - 0.2, D), Y(hip - 2)], [P(0, D), Y(hip - 2.8)], [P(-T + 0.2, D), Y(hip - 2)]], 0.66);
    // the sack's sling over the near shoulder, short of the tabard
    if (toward && f.sack) l.line(r(P(-B + 0.4, D + h)), r(Y(sh)), r(P(-T - 0.4, D)), r(Y(hip + 0.6)), STRAP[3]);
  });
  // the stole down the face toward us (the chest, or turned away the back) to the hem; toward the camera as broad as
  // head-on, since the SE Hand is read by her blue front (narrower, she read as turned away)
  const sw = toward ? 2.4 : 1.6;
  if (f.drape === 'stole') part(p, (l) => hide(l, [[P(-sw, q * D + h), Y(sh + 0.4)], [P(sw, q * D + h), Y(sh + 0.4)], [P(sw + 0.2, q * D), Y(1.2)], [P(-sw - 0.2, q * D), Y(1.2)]], toward ? 0.66 : 0.56, 0.35));
  // the mantle over both shoulders
  if (f.drape === 'mantle') part(p, (l) => hide(l, [[L[0][0] - 0.8, Y(sh + 1)], [L[0][1] + 0.8, Y(sh + 1)], [L[0][1] + 1.2, Y(sh - 2.4)], [L[0][0] - 1.2, Y(sh - 2.4)]], toward ? 0.64 : 0.56, 0.3));
  // the cape over his back turned away: the wolfskin, its dyed strip down the middle
  if (f.drape === 'cape' && !toward)
    part(p, (l) => {
      const T = Math.min(B - 1, 2.6);
      hide(l, [[P(-B - 0.2, -D + h), Y(sh + 0.6)], [P(B + 0.2, -D + h), Y(sh + 0.6)], [P(B + 1, -D - 0.6), Y(3)], [P(-B - 1, -D - 0.6), Y(3)]], 0.58, 0.4, FUR);
      hide(l, [[P(-T, -D + h), Y(sh + 0.6)], [P(T, -D + h), Y(sh + 0.6)], [P(T + 0.6, -D - 0.6), Y(3)], [P(0, -D - 0.6), Y(2.2)], [P(-T - 0.6, -D - 0.6), Y(3)]], 0.58);
    });
  if (f.shield && toward && alive)
    part(p, (l) => {
      // (between the face-on disc and the profile's edge-on oval: turned an eighth)
      const fx = sx + (st === 1 ? 1 : 0);
      disc(l, fx, sy, 3.6, 5);
      boss(l, r(fx) - 1, r(sy) - 1);
    });
  // the cleaver in the near hand, swung along the facing as in profile; at rest hung down at his side, as head-on and
  // from behind (held forward as in profile, where the shield hides it, it stood out turned away as a level spear)
  if (f.arms === 'cleaver' && alive)
    part(p, (l) => {
      const [hx2, hy2, bx, by] =
        st === 0 ? [h - 1.4, sh + 1.4, h - 4.6, sh + 4.4] : st === 1 ? [h + 3.6, sh - 1, h + 8, sh - 3.6] : st === 2 ? [h + 2.6, hip - 0.4, h + 5, hip - 4.4] : [h + 0.8, hip + 1.2, h + 2, hip - 3.4];
      const n = nr * (B + 0.2);
      arm(l, P(nr * B, h + 0.2), Y(sh - 0.4), P(n, hx2), Y(hy2), f.coat, 2, f.skin);
      cleaver(l, P(n, hx2) + 0.5, Y(hy2), P(n, bx), Y(by));
    });
  // the loincloth on the face toward us, swinging with the stride
  if (f.drape === 'rag')
    part(p, (l) => {
      const sw = stride * 0.6,
        v = q * D;
      hide(l, [[P(-2, v), Y(hip + 0.4)], [P(2, v), Y(hip + 0.4)], [P(1.6, v + sw), Y(hip * 0.4)], [P(-1.6, v + sw), Y(hip * 0.4)]], toward ? 0.64 : 0.56, 0.3, f.cloth);
      fringe(l, (f.cloth ?? DYE)[0]);
    });
  // the wolf pelt over both shoulders, its near side lit toward the camera
  if (f.pelt)
    part(p, (l) => {
      hide(l, [[L[0][0] - 0.4, Y(sh + 1.2)], [L[0][1] + 0.4, Y(sh + 1.2)], [L[0][1] + 0.8, Y(sh - 1.8)], [L[0][0] - 0.8, Y(sh - 1.8)]], toward ? 0.74 : 0.6, 0.5, FUR);
      fringe(l, FUR[1]);
    });
  const hc = P(0, h + (toward ? 0.6 : 0)) + 0.5;
  if (f.arms === 'rocket' && alive) tube3(qc, P, B, hc);
  else if (f.arms === 'mallet' && alive)
    part(p, (l) => {
      // the near hand's mallet swung along the facing as in profile; at rest it hangs at his side, clear of the tabard
      const [hx2, hy2, mx, my] = st === 0 ? [h + 1.6, sh + 1.6, h + 2.6, sh + 4.4] : st === 1 ? [h + 3, sh - 3.4, h + 5, 1] : st === 2 ? [h + 2.8, sh - 3.6, h + 5.2, 1.2] : [0.4 + stride, hip + 0.6, 2 + stride, hip - 2.2];
      const n = nr * (B + 0.2);
      arm(l, P(nr * B, h + 0.2), Y(sh - 0.4), P(n, hx2), Y(hy2), f.coat, 2, f.skin);
      const hx = r(P(n, hx2)),
        tx = r(P(n, mx));
      l.line(hx + 1, r(Y(hy2)), tx, r(Y(my)), BONE[1]);
      l.rect(tx - 1, r(Y(my)) - 1, 3, 2, BRONZE[2]);
      l.set(tx - 1, r(Y(my)) - 1, BRONZE[4]);
    });
  if ((f.arms === 'staff' || f.arms === 'censer') && toward && alive) staff();
  // the Prophet's drum at her hip on the near side
  if (f.drum) drumAt(c, P(nr * (B + 0.4), D * 0.8 + 1.2), Y(hip + 0.4), 2.2);
  // the near hand as in profile: the Hand's black hand raised, the Prophet's on her drum, the dead's reaching
  if ((f.arms === 'censer' || f.arms === 'staff' || f.arms === 'claws') && alive)
    part(p, (l) => {
      const dx = B * 0.72 + 1.4;
      const [v, y] =
        f.arms === 'censer'
          ? st === 1 ? [h + 5.4, sh + 2] : st === 0 ? [h + 1.6, sh + 5] : st === 2 ? [h + 4.6, sh - 1] : [h + 4.8, sh + 3.4]
          : f.arms === 'staff'
            ? st === 1 ? [h + dx, hip + 1.6] : st === 0 ? [h + dx - 0.6, sh + 3.4] : st === 2 ? [h + dx + 0.4, hip + 3] : [h + 0.6 - stride, hip + 0.6]
            : st === 0 ? [h + 1.6, sh + 3.4] : st === 1 ? [h + 5, sh - 3.6] : st === 2 ? [h + 3.8, hip] : [h + 5.2, sh - 0.6];
      const n = nr * (B + 0.2);
      arm(l, P(nr * B, h + 0.2), Y(sh - 0.4), P(n, v), Y(y), f.coat, 2, f.skin, f.arms === 'censer' ? SOOT[0] : undefined);
      const hx = r(P(n, v));
      if (f.arms === 'censer' && (st === 0 || st === 2)) l.set(hx + 2, r(Y(y)), BITTER[3]);
      if (f.arms === 'censer' && st === 1) flare(l, hx + 4, r(Y(y)) + 1, 2.4);
      if (f.arms === 'claws') l.set(hx + 2, r(Y(y)) + 1, f.skin[3]);
    });
  // the Sabotusk's near arm pumping as he runs, or reaching up to his fuse
  if (f.arms === 'keg' && alive)
    part(p, (l) => {
      const [v, y] = st === 0 ? [h - 1.4, sh + 2.6] : st >= 1 ? [h + 3.6, sh + 0.6] : [h + 1.2 + stride * 1.8, hip + 1];
      arm(l, P(nr * B, h + 0.2), Y(sh - 0.4), P(nr * (B + 0.2), v), Y(y), f.coat, 2, f.skin);
    });
  if (!alive) fallGear(qc, true);
  const [hdv, , hdy] = HEAD_FALL[c.fall + 1];
  headAt(p, f.gear, f.skin, toward ? 'three' : 'back3', hc + hdv * 0.62, Y(sh) + 1 + hdy);
  if (f.arms === 'keg' && !toward && held) part(p, (l) => kegBack(l, P(0, -D - 0.6), Y(sh + 2.2 + jolt(c)), c, 8));
  if (f.sack && !toward && held) part(p, (l) => sackLoad(l, P(-1.8, -D - 1.6), Y(sh + 3.2 + jolt(c)), 5.8, 5.2, -1));
  return p;
}

/**
 * The rocket's tube on the far shoulder, three-quarters: its full length kept, its tail out past the head (`hc` its
 * middle) so the team band stays clear of it and its mouth out past the other side. Level as in profile (sloped with the
 * turn, a thin tube read as a Company gun), its mouth half turned to us toward the camera.
 */
function tube3(c: Ctx, P: (x: number, v: number) => number, B: number, hc: number) {
  const { p, f, Y, st, sh, q } = c;
  const h = f.hunch,
    kick = st === 2 ? -1 : 0;
  const xs = r(hc) - 1;
  const xa = xs - 10 + kick,
    xb = xs + 11 + kick;
  const y0 = r(Y(sh)) - 2;
  part(p, (l) => {
    fatTube(l, xa, xb, y0, st, q > 0);
    // the near arm across to the grip under the tube, the fist on it
    const gx = xs + 3 + kick;
    arm(l, P(-q * B, h + 0.2), Y(sh - 0.4) + 1, gx, y0 + 3, f.coat, 3, f.skin);
  });
}

/**
 * The rocket's tube level from its breech at `xa` to its mouth at `xb`, its top row `y` − 1: a fat bronze tube five
 * rows deep (three, it was a Company gun's slim barrel), lit along its top; a team band on its tail between two bronze
 * rings, the breech lit green; the bell mouth flared a step proud, dark inside and the warhead's bone nose in it when
 * it turns to us (`open`), a flash on the shot, smoke after.
 */
function fatTube(l: Pix, xa: number, xb: number, y: number, st: number, open: boolean) {
  const RING = [BRONZE[4], BRONZE[3], BRONZE[2], BRONZE[2], BRONZE[1]];
  for (let x = xa; x <= xb; x++) for (let j = 0; j < 5; j++) l.set(x, y - 1 + j, j === 0 && x < xa + 2 ? BRONZE[3] : RING[j]);
  l.rect(xb, y - 2, 2, 7, (x, yy) => (yy === y - 2 ? BRONZE[4] : yy === y + 4 ? BRONZE[1] : open && x === xb + 1 && yy > y - 1 && yy < y + 3 ? HOLLOW : BRONZE[3]));
  if (open && st !== 1 && st !== 2) {
    l.set(xb + 1, y + 1, BONE[4]);
    l.set(xb + 2, y + 1, BONE[3]);
  }
  if (st === 1) {
    l.rect(xb + 2, y - 1, 2, 5, FIRE[2]);
    l.rect(xb + 2, y, 2, 3, FIRE[3]);
    l.set(xb + 4, y + 1, FIRE[1]);
  }
  for (let x = xa + 1; x <= xa + 4; x++) for (let j = 0; j < 5; j++) l.set(x, y - 1 + j, TEAM[j < 1 ? 3 : j < 4 ? 2 : 1]);
  for (const bx of [xa, xa + 5]) l.rect(bx, y - 1, 1, 5, (_x, yy) => BRONZE[yy === y - 1 ? 4 : 1]);
  // the breech lit green
  l.rect(xa - 1, y - 1, 1, 5, BITTER[2]);
  l.rect(xa - 1, y, 1, 3, BITTER[3]);
  l.set(xa - 1, y + 1, BITTER[4]);
  if (st === 1) backblast(l, xa - 1, y + 1, -1);
  if (st === 2) puff(l, xb + 3, y - 2, 3, 2.2);
}

/**
 * The Drudge's sack on his back, its neck tied under a load of Bitterium: two shards out of its mouth, a dull body
 * with a lit face and a glint, the same in every facing he turns. The crystal is the base's (round 10: dull, its lit
 * face the only bright step) turned a step toward yellow, off every side's green; each step is a few pixels, so no one
 * of them becomes a body colour a green side's trim sinks into. (Two bright shards in every facing did: teamcheck ΔE
 * 19; shown in some facings and not others, they flickered as he turned.)
 */
function sackLoad(l: Pix, cx: number, cy: number, rx: number, ry: number, lean = 0) {
  sack(l, cx, cy, rx, ry, lean);
  // its neck, tied with a cord of the side's dye, and the seed glowing in its open mouth
  const x = r(cx + lean * rx * 0.35),
    y = r(cy - ry * 1.35) + 1;
  l.rect(x - 1, y + 1, 3, 1, (px) => TEAM[px === x - 1 ? 3 : 2]);
  // (the crystal low in its mouth, a few lit pixels: standing tall out of it, it spiked the sack, and a pair of points
  // on top of him read as horns, where the Drudge is the hornless one)
  l.stamp(x - 1, y - 1, ['.G.', 'LML'], { G: LOAD[3], L: LOAD[2], M: LOAD[1] });
}

// ---------------------------------------------------------------------------
// head-on and from behind

/** Head-on or from behind; on a diagonal (`c.q`), the body only, its arms left to `arms` (drawn before the head). */
function front(c: Ctx, back: boolean, arms?: () => void) {
  const { p, f, a, X, Y, st, hip, sh, q } = c;
  const B = f.broad;
  const walking = a.act === 'walk';
  // (the Sabotusk is sprinting even at rest: a knee always up, two rows high)
  const sprint = f.arms === 'keg';
  const lift = (sd: number) => (sprint ? ((walking && a.i >= 2) === sd > 0 ? 2 : 0) : walking && ((a.i === 1 && sd < 0) || (a.i === 3 && sd > 0)) ? 1 : 0);
  // the weapon side: the right hand, on the viewer's left head-on and on the right from behind
  const ws = back ? 1 : -1;
  // what goes behind the body: the cape seen head-on, the shield from behind, the tube's mouth from behind
  // (the cape a wolfskin seen past his sides, its dyed strip down the back hidden head-on)
  // (the cape stops at the hips: hung to the calves it filled the gap between the legs, and the stance was lost)
  if (!back && (f.drape === 'cape' || f.drape === 'mantle'))
    part(p, (l) => hide(l, [[X(-B - 0.4), Y(sh)], [X(B + 0.4), Y(sh)], [X(B + 1.2), Y(hip)], [X(-B - 1.2), Y(hip)]], 0.5, 0.4, f.drape === 'cape' ? FUR : TEAM));
  const alive = c.fall < 0,
    held = c.fall < 1;
  if (back && f.shield && !q && alive) part(p, (l) => shieldFace(l, X(-ws * (B + 1.2)), Y(sh - 2.6), true));
  // (the sack behind him and round him, over his head and out past both shoulders: a sack with legs)
  if (!back && f.sack && held) part(p, (l) => sackLoad(l, X(3.6), Y(sh + 3.2 + jolt(c)), 5.6, 5, 1));
  // the Sabotusk's keg across his shoulders behind his head
  if (!back && f.arms === 'keg' && held) part(p, (l) => kegBack(l, X(0), Y(sh + 2.4 + jolt(c)), c, 10));
  if (!alive && !q) fallGear(c, false);
  // the staff behind the free hand
  if ((f.arms === 'staff' || f.arms === 'censer') && !q && alive) staffFront(c, X(-ws * (B + 1.6)), back);
  // the rocket's tube running away up the screen behind his shoulder from the ring of its end, so it is long head-on
  // and from behind too (only its ring, he was a lump with no tube at all)
  if (f.arms === 'rocket' && !q && alive)
    part(p, (l) => {
      const tx = X(ws * (B + 1.4)),
        ty = Y(sh + 1.4) - (st === 2 ? 1 : 0);
      column(l, tx, ty - 6, ty, 2.2, BRONZE, 0.1);
      for (let y = r(ty - (back ? 4 : 6)); y <= r(ty - (back ? 2 : 4)); y++) for (let x = r(tx - 2.2); x <= r(tx + 2.2); x++) l.set(x, y, TEAM[x < tx ? 3 : 2]);
      if (!back) l.rect(r(tx) - 1, r(ty - 7), 3, 1, BITTER[3]);
    });
  if (!f.robe)
    part(p, (l) => {
      for (const sd of [-1, 1]) {
        // (turned, the legs stand nearly as far apart as head-on, or the near leg hid the far one, and the stride
        // carries each foot forward or back past the other)
        const fx = X(sd * (q ? 2 : 1.5)) - (sd > 0 ? 1 : 0);
        const sw = q && walking ? c.stride * 1.6 * (sd < 0 ? 1 : -1) : 0;
        // (struck, the feet stagger wider; going down, the knees go out from under him)
        const give = c.fall === 0 ? 0.6 : c.fall === 1 ? 1.4 : 0;
        leg(l, fx + sd * ((f.splay ?? 0) + give) + sw, Y(lift(sd)), fx, Y(hip), f.legs, sd < 0 ? 2 : 1, 0);
      }
    });
  if (f.kilt) part(p, (l) => kilt(l, X(-B - 0.6), X(B + 0.6), Y(hip), c, back ? 0.56 : 0.66));
  part(p, (l) => {
    const fl = 0.6 + (f.flare ?? 0);
    if (f.robe) slab(l, [[X(-B + 0.4), Y(hip + 1)], [X(B - 0.4), Y(hip + 1)], [X(B + fl), Y(0.6)], [X(-B - fl), Y(0.6)]], f.robe, 0.55, 0.35);
    if (f.hem) hide(l, [[X(-B + 0.1), Y(3.6)], [X(B - 0.1), Y(3.6)], [X(B + 0.6), Y(0.6)], [X(-B - 0.6), Y(0.6)]], back ? 0.56 : 0.64, 0.35);
    // the torso: broad at the shoulder, a barrel to the belt
    slab(l, [[X(-B), Y(sh + 0.4)], [X(B), Y(sh + 0.4)], [X(B + 0.2), Y(sh - 1.6)], [X(B - 0.8), Y(hip)], [X(-B + 0.8), Y(hip)], [X(-B - 0.2), Y(sh - 1.6)]], f.coat, 0.64, 0.3);
    // the belt
    l.line(r(X(-B + 0.8)), r(Y(hip + 0.8)), r(X(B - 0.8)), r(Y(hip + 0.8)), STRAP[0]);
    if (!back) l.set(r(X(0)), r(Y(hip + 0.8)), BRONZE[3]);
    // the team drape: a tabard down the front, a cape over the back, a mantle on the shoulders. The tabard and the cape
    // a strip down the middle, never the width of the man: the coat either side of it is what parts him from the next
    const T = Math.min(B - 1, 2.6);
    if (!back && (f.drape === 'tabard' || (f.drape === 'cape' && !f.kilt))) hide(l, [[X(-T), Y(sh + 0.2)], [X(T), Y(sh + 0.2)], [X(T - 0.2), Y(hip - 2)], [X(0), Y(hip - 2.8)], [X(-T + 0.2), Y(hip - 2)]], 0.66);
    if (back && f.drape === 'cape') {
      hide(l, [[X(-B - 0.2), Y(sh + 0.6)], [X(B + 0.2), Y(sh + 0.6)], [X(B + 1), Y(3 + lift(1))], [X(-B - 1), Y(3 + lift(-1))]], 0.58, 0.4, FUR);
      hide(l, [[X(-T), Y(sh + 0.6)], [X(T), Y(sh + 0.6)], [X(T + 0.6), Y(3 + lift(1))], [X(0), Y(2.2)], [X(-T - 0.6), Y(3 + lift(-1))]], 0.58);
    }
    if (f.drape === 'mantle') hide(l, [[X(-B - 1), Y(sh + 1)], [X(B + 1), Y(sh + 1)], [X(B + 1.4), Y(sh - 2.4)], [X(-B - 1.4), Y(sh - 2.4)]], back ? 0.56 : 0.64, 0.3);
    // the sack's sling across his chest
    if (!back && f.sack) bar(l, r(X(-B + 0.6)), r(Y(sh)), r(X(B - 1.6)), r(Y(hip + 0.6)), 2, STRAP[3]);
    if (back && f.arms === 'keg') {
      // the harness straps crossing his back
      l.line(r(X(-B + 1)), r(Y(sh)), r(X(B - 1)), r(Y(hip + 1)), STRAP[2]);
    }
  });
  // the stole: a broad band from the shoulders to the hem, front and back
  if (f.drape === 'stole') part(p, (l) => hide(l, [[X(-1.6), Y(sh + 0.4)], [X(1.6), Y(sh + 0.4)], [X(1.8), Y(1.2)], [X(-1.8), Y(1.2)]], back ? 0.56 : 0.66, 0.35));
  // the loincloth front and back, swinging a pixel with the stride
  if (f.drape === 'rag')
    part(p, (l) => {
      const sw = walking ? [0, 0.6, 0, -0.6][a.i] : 0;
      hide(l, [[X(-2), Y(hip + 0.4)], [X(2), Y(hip + 0.4)], [X(1.6 + sw), Y(hip * 0.4)], [X(-1.6 + sw), Y(hip * 0.4)]], back ? 0.56 : 0.64, 0.3, f.cloth);
      fringe(l, (f.cloth ?? DYE)[0]);
    });
  // the wolf pelt over both shoulders, hanging past them
  if (f.pelt)
    part(p, (l) => {
      hide(l, [[X(-B - 0.6), Y(sh + 1.2)], [X(B + 0.6), Y(sh + 1.2)], [X(B + 1.2), Y(sh - 1.8)], [X(-B - 1.2), Y(sh - 1.8)]], back ? 0.6 : 0.74, 0.5, FUR);
      fringe(l, FUR[1]);
    });
  // the shield held out before him, its rim standing past his shield side (behind the body it was no shape at all)
  if (!back && f.shield && !q && alive) part(p, (l) => shieldFace(l, X(-ws * (B - 0.2)) - (st === 1 ? 1 : 0), Y(sh - 3), false));
  if (f.drum) drumAt(c, X(ws * (B + 1.2)), Y(hip + 0.4), 2.2);
  if (arms) arms();
  else if (!alive) fallGear(c, true);
  else armsFront(c, back, ws);
  // (the dead's head lolls toward its lower hand; turned toward the camera, the face looks ahead of the chest)
  // (the sprinter's head down under his keg, bent double)
  head(c, X(f.gear === 'dead' && st < 0 && alive ? ws : 0) + (q > 0 ? 1 : 0), Y(sh - (sprint && held ? 1.6 : 0)) + 1 + HEAD_FALL[c.fall + 1][2], back ? 'up' : 'down');
  if (back && f.sack && held)
    part(p, (l) => {
      // the sack humped high over his left shoulder, half his head behind it: from behind a porter is his load (slung
      // low under the head, it was all but hidden, and he was one more small back among the Sabotusk and the dead)
      sackLoad(l, X(-3.6), Y(sh + 3 + jolt(c)), 5.6, 5, -1);
      l.line(r(X(-2.6)), r(Y(sh - 1.6)), r(X(2.6)), r(Y(sh - 1.6)), STRAP[1]);
    });
  if (back && f.arms === 'keg' && held) part(p, (l) => kegBack(l, X(0), Y(sh + 2 + jolt(c)), c, 10));
}

/** The Conscript's shield face-on: sooty bronze in a riveted team rim, a big lit boss; from behind, strapped hide in bronze. */
function shieldFace(l: Pix, cx: number, cy: number, back: boolean) {
  if (back) {
    l.ellipse(cx, cy, 4.2, 4.4, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.6 ? BRONZE[ny < -0.2 ? 3 : 1] : STRAP[nx < 0 ? 2 : 1]));
    l.line(r(cx) - 1, r(cy), r(cx) + 1, r(cy), STRAP[3]);
    return;
  }
  disc(l, cx, cy, 4.2, 4.4);
  boss(l, r(cx) - 1, r(cy) - 1);
}

/**
 * A shield's face: sooty bronze lit from the upper left, its edge a 1 px rim of the side's dye broken by bronze
 * rivets every third pixel round it.
 */
function disc(l: Pix, cx: number, cy: number, rx: number, ry: number) {
  const inside = (x: number, y: number) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
  const rim: [number, number, number][] = [];
  l.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
    if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) {
      rim.push([x, y, Math.atan2(ny, nx)]);
      return null;
    }
    return tone(BRONZE, 0.2 - nx * 0.08 - ny * 0.1, x, y);
  });
  rim.sort((a, b) => a[2] - b[2]);
  rim.forEach(([x, y, a], i) => l.set(x, y, i % 3 === 1 ? BRONZE[a < 0 ? 4 : 3] : TEAM[a < 0 ? 3 : 2]));
}

/** The boss: 2 × 2 of the brightest bronze, its top-left the hottest glint, the brightest point on his front. */
function boss(l: Pix, x0: number, y0: number) {
  l.rect(x0, y0, 2, 2, BRONZE[4]);
  l.set(x0, y0, HOT[1]);
}

/**
 * The war kilt: tongues of the side's dye hung from the belt (`y`, the hip) to the knees between `x0` and `x1`, two
 * pixels wide with a gap of ground or leg between (one panel under the chest read as the Empire's surcoat), the
 * outer ones longest and the middle ones short of the crotch, so the wide stance still shows between the legs in flat
 * black (all one length, the kilt closed it into a box); swinging with the stride.
 */
function kilt(l: Pix, x0: number, x1: number, y: number, c: Ctx, v: number) {
  const sw = c.a.act === 'walk' ? [0, 1, 0, -1][c.a.i] : 0;
  const top = r(y),
    knee = r(c.Y(c.fall === 1 ? 0.6 : c.f.hip * 0.55)),
    n = Math.floor((r(x1) - r(x0) + 2) / 3);
  for (let x = r(x0), i = 0; i < n; x += 3, i++) {
    const end = knee + (i === 0 || i === n - 1 ? 1 : -1);
    for (let yy = top; yy <= end; yy++) {
      const dx = yy > top + 2 ? sw : 0;
      for (let j = 0; j < 2; j++) l.set(x + j + dx, yy, tone(DYE, v + (j ? -0.08 : 0.06) - (0.3 * (yy - top)) / Math.max(1, end - top), x + j, yy));
    }
  }
}

/** The Prophet's prayer hide: a team streamer tied under the claw, hanging down beside the staff to a ragged tail. */
function prayer(l: Pix, x: number, y: number, dir: number) {
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 3; i++) {
      if (j === 6 && i !== 1) continue;
      l.set(x + dir * i, y + j, TEAM[i === 0 ? 3 : j > 4 ? 1 : 2]);
    }
}

/** The Hand's staff lifted with both her arms as she casts; the Prophet's stays planted while she beats her drum. */
const staffLift = (c: Ctx) => (c.f.arms === 'censer' && (c.st === 0 || c.st === 1) ? 2 : 0);

function staffFront(c: Ctx, x: number, back: boolean) {
  const { p, f, Y } = c;
  const lift = staffLift(c);
  const top = f.hy + 6 + lift;
  part(p, (l) => {
    l.line(r(x), r(Y(top)), r(x), r(Y(0.2 + lift)), back ? BONE[1] : BONE[2]);
    if (f.arms === 'staff') {
      l.line(r(x) - 2, r(Y(top + 2)), r(x), r(Y(top)), BRONZE[3]);
      l.line(r(x) + 2, r(Y(top + 2)), r(x), r(Y(top)), BRONZE[2]);
      shard(l, r(x), r(Y(top + 1)), 5, 3, 0);
      prayer(l, r(x) + 1, r(Y(top - 0.6)), 1);
    } else handCrystal(l, r(x), r(Y(top)), c.st === 1);
  });
}

function armsFront(c: Ctx, back: boolean, ws: number) {
  const { p, f, X, Y, st, sh, hip } = c;
  const B = f.broad;
  // the dead's hands head-on by step (at rest, wind-up, strike, follow-through): out from the shoulders, how far and
  // how high; at rest one reaching up past the head and the other out wide to grab, lopsided, the shambling reach
  // that tells it from the living at 1x (held at the shoulder's height, both hands were inside a Sabotusk's outline)
  const CLAW = [[B + 4, -0.4], [B + 0.6, 3], [B - 1.4, -4.2], [B + 2, -4]];
  const REST_OFF = [B + 3.4, 1.8];
  const wx2 = (sd: number, d: number) => X(sd * d) - (sd > 0 ? 1 : 0);
  part(p, (l) => {
    // the free arm (shield or staff) on the off side
    const os = -ws;
    if (f.arms === 'rocket') {
      // both hands on the tube: it rides the right shoulder, its mouth toward us head-on, the green breech from behind
      // (the mouth a ring as wide as his head, riding over the shoulder line: a small ring was lost in the drape)
      const tx = X(ws * (B + 1.4)),
        ty = Y(sh + 1.4) - (st === 2 ? 1 : 0);
      arm(l, X(os * B), Y(sh - 0.6), tx - ws * 2.4, Y(sh - 1.6), f.coat, 1, f.skin);
      arm(l, X(ws * B), Y(sh - 0.6), tx, Y(sh - 2.4), f.coat, 2, f.skin);
      l.ellipse(tx, ty, 3.2, 3.2, (x, y, nx, ny) => {
        const d = nx * nx + ny * ny;
        if (d < 0.32) return back ? BITTER[st === 1 ? 4 : d < 0.12 ? 4 : 3] : HOLLOW;
        if (d < 0.5) return back ? BRONZE[1] : BRONZE[ny < 0 ? 4 : 2];
        // the mouth's bronze collar, lit from above
        return BRONZE[ny < -0.3 ? 4 : ny < 0.3 ? 3 : 1];
      });
      if (!back && st !== 1 && st !== 2) l.set(r(tx), r(ty), BONE[3]);
      // the shot: a burst of fire at the mouth head-on, the backblast from the breech from behind; then the smoke
      if (st === 1) flare(l, tx, ty, back ? 3 : 3.6, back ? BITTER : FIRE);
      if (st === 2) puff(l, tx + ws * 1.5, ty - 4, 3.4, 2.6);
      return;
    }
    if (f.arms === 'keg') {
      // sprinting, the arms pumping; one reaching up to the fuse on his back, then flung out as it flares
      const pump = c.a.act === 'walk' ? [0, 1, 0, -1][c.a.i] * 1.4 : 0.8;
      arm(l, X(os * B), Y(sh - 0.6), X(os * (B + 0.8)) - (os > 0 ? 1 : 0), Y(hip + 1 + pump), f.coat, 1, f.skin);
      const [ax, ay] = st === 0 ? [1.6, sh + 3.4] : st === 1 || st === 2 ? [B + 2.4, sh + 1] : [B + 0.8, hip + 1 - pump];
      arm(l, X(ws * B), Y(sh - 0.6), X(ws * ax) - (ws > 0 ? 1 : 0), Y(ay), f.coat, 2, f.skin);
      return;
    }
    if (f.shield) {
      if (back) arm(l, X(os * B), Y(sh - 0.6), X(os * (B + 1)), Y(sh - 3), f.coat, 1, f.skin);
    } else if (f.arms === 'staff' || f.arms === 'censer') arm(l, X(os * B), Y(sh - 0.6), X(os * (B + 1.4)) - (os < 0 ? 1 : 0), Y(sh - 3 + staffLift(c)), f.coat, 1, f.skin);
    else if (f.arms === 'claws') {
      const [ox, oy] = st < 0 ? REST_OFF : CLAW[st + 1];
      arm(l, X(os * B), Y(sh - 0.6), wx2(os, ox), Y(sh + oy), f.coat, 1, f.skin);
    }
    else arm(l, X(os * B), Y(sh - 0.6), X(os * (B + 0.6)) - (os > 0 ? 1 : 0), Y(hip + 0.4), f.coat, 1, f.skin, f.skin[1]);
    // the weapon arm
    const wx = (d: number) => X(ws * d) - (ws > 0 ? 1 : 0);
    switch (f.arms) {
      case 'cleaver': {
        // (wound up, the cleaver is drawn back level at the chest, out past his side: raised, it stood in the horn)
        const [ax, ay] = st === 0 ? [B + 1.2, sh - 1.8] : st === 1 ? [B - 1.4, sh - 2] : st === 2 ? [B - 0.6, hip] : [B + 0.8, hip + 1];
        arm(l, X(ws * B), Y(sh - 0.6), wx(ax), Y(ay), f.coat, 2, f.skin);
        // the blade up from the fist (raised), or forward and down
        // (at rest the blade hangs down past the shield: held up, it stood a spike over the horns)
        const up = st === 0;
        const bx = wx(ax) + (ws > 0 ? 1 : 0);
        if (up) {
          const tx = r(bx + ws * 5);
          bar(l, r(bx + ws), r(Y(ay)), tx, r(Y(ay + 0.6)), 3, BRONZE[2]);
          l.line(r(bx + ws), r(Y(ay)) - 1, tx, r(Y(ay + 0.6)) - 1, BRONZE[4]);
          l.set(tx, r(Y(ay + 0.6)), BONE[4]);
        } else {
          bar(l, r(bx) - 1, r(Y(ay - 1)), r(bx - ws * 1.2) - 1, r(Y(ay - 5)), 3, BRONZE[2]);
          l.line(r(bx), r(Y(ay - 1)), r(bx - ws * 1.2), r(Y(ay - 5)), BRONZE[4]);
        }
        break;
      }
      case 'mallet': {
        const [ax, ay] = st === 0 ? [B + 0.4, sh + 2.4] : st === 1 || st === 2 ? [B - 0.2, hip] : [B + 0.6, hip + 0.6];
        arm(l, X(ws * B), Y(sh - 0.6), wx(ax), Y(ay), f.coat, 2, f.skin);
        const up = st === 0;
        const hx = wx(ax) + (ws > 0 ? 1 : 0);
        l.line(r(hx), r(Y(ay + (up ? 1 : -1))), r(hx), r(Y(ay + (up ? 3 : -2))), BONE[1]);
        l.rect(r(hx) - 1, r(Y(ay + (up ? 4 : -2))), 3, 2, BRONZE[2]);
        l.set(r(hx) - 1, r(Y(ay + (up ? 4 : -2))), BRONZE[4]);
        break;
      }
      case 'censer': {
        // the black hand raised high, thrust at us flaring green, then flung out low
        const [ax, ay] = st === 0 ? [B + 0.4, sh + 4.8] : st === 1 ? [B - 1.2, sh + 1.4] : st === 2 ? [B + 1.6, sh - 1] : [B + 0.8, sh + 3];
        arm(l, X(ws * B), Y(sh - 0.6), wx(ax), Y(ay), f.coat, 2, f.skin, SOOT[0]);
        const hx = r(wx(ax)) + (ws > 0 ? 1 : 0),
          hy = r(Y(ay));
        if (st === 0 || st === 2) l.set(hx, hy - 1, BITTER[3]);
        if (st === 1) flare(l, hx, hy + 1, 2.8);
        break;
      }
      case 'staff': {
        // the free hand on the drum at her hip: raised, then beaten down on it
        const [ax, ay] = st === 1 ? [B + 1.2, hip + 2.2] : st === 0 ? [B + 1, sh + 3] : st === 2 ? [B + 1.4, hip + 3.4] : [B + 0.6, hip + 0.6];
        arm(l, X(ws * B), Y(sh - 0.6), wx(ax), Y(ay), f.coat, 2, f.skin);
        break;
      }
      case 'claws': {
        const [ax, ay] = CLAW[st + 1];
        arm(l, X(ws * B), Y(sh - 0.6), wx(ax), Y(sh + ay), f.coat, 2, f.skin);
        break;
      }
    }
  });
}

// ---------------------------------------------------------------------------
// heads: pixel by pixel, since a face is a dozen pixels and a procedural ellipse lost the eyes

/** A head drawn as rows (left to right, facing right in profile), and which row is the jaw (it sits on the shoulders). */
interface HeadArt {
  down: string[];
  side: string[];
  up: string[];
  /** Three-quarters, facing right: toward the camera (SE) and away (NE). */
  three?: string[];
  back3?: string[];
  jaw: number;
}
export type HeadView = 'side' | 'down' | 'up' | 'three' | 'back3';

// Every face is the same six-pixel block under its gear (a shadowed brow, two sunk eyes, the snout, a dark mouth, the
// heavy jaw) with a tusk standing up past the jaw on either side: the tusks are what say Tuskborn at 1x, so they sit
// outside the face's outline, never inside it. The gear is the role: horns for the line, a cap and goggles for the
// rockets, a soot hood with a dyed hem for the Hand, a team wrap for the sappers, a team headband for the Drudge.
const HEADS: Record<Gear, HeadArt> = {
  // a dark bowl helm of sooty bronze under a black bristle crest, the highest thing on him, and a ram's horn of pale
  // bone each side, the only pale thing on the head: rooted on the dome at the brow, swept out and down, and hung to a
  // free point beside the tusk, ground between it and the face and under it (the head sits four rows up on the shoulders
  // for that; the shield side's a row shorter, clear of the shield's rim). In profile the horn curls at the temple and runs forward and down the cheek to the tusk. The flat black
  // is a peaked dome with two points hanging either side of the face, never a bell, a brim or a pair of goggles
  helm: {
    down: ['.........xx.........', '........UxxU........', '.......UdxxdU.......', '.....mmUddddUmm.....', '...Mm..KeKKeK..mM...', '..M....SKkkKS....t..', '..t...tSqiiqSt......', '......TsSSSSsT......'],
    side: ['........xxx...', '.......UxxxU..', '......UdmmdU..', '......UmUdddU.', '.......mqKKeK.', '.......qmSKkk.', '.......sqmiit.', '........sqtT..'],
    up: ['.........xx.........', '........UxxU........', '.......UdxxdU.......', '.....mmUddddUmm.....', '...Mm..sSSSSs..mM...', '..M....sSSSSs....M..', '..t...tsSSSSst...t..', '.......ssSSss.......'],
    three: ['.........xx.........', '........UxxU........', '.......UdxxdU.......', '.....mmUddddUmm.....', '...Mm..sSKeKKe.mM...', '..M....sSSKkkk...t..', '..t...tsSSqiit......', '......TssSSsT.......'],
    back3: ['.........xx.........', '........UxxU........', '.......UdxxdU.......', '.....mmUddddUmm.....', '...Mm..sSSSSKk.mM...', '..M....sSSSSKk...M..', '..t...tsSSSSSi...t..', '.......ssSSssT......'],
    jaw: 11,
  },
  // the Tusk Rider's: the same helm, the horns hung close (he rides low over the boar's neck, the curls hidden in its bristle)
  rider: {
    down: ['.......xx.......', '.....UUxxUU.....', '....UdbxxddU....', '....UddddddU....', '..m.UKeKKeKU.m..', '.mM.qSKkkKSq.Mm.', '.Mm.tSqiiqSt.mM.', '..mMTsSSSSsTMm..'],
    side: ['.......xxxx...', '......UddddU..', '.....UddbdddU.', '.....UddddddU.', '...m..UsSKKeK.', '..mM..UsSSKkk.', '..Mm...sSSiit.', '...MmmmMssST..'],
    up: ['.......xx.......', '.....UUxxUU.....', '....UdbxxddU....', '....UddddddU....', '..m.UsSSSSsU.m..', '.mM.qsSSSSsq.Mm.', '.Mm.tsSSSSst.mM.', '..mM.ssSSss.Mm..'],
    three: ['.......xx.......', '.....UUxxUU.....', '....UdbxxddU....', '....UddddddU....', '..m.UsSKeKKe.m..', '.mM.qsSSKkkk.mM.', '.Mm.tsSSqiit.mM.', '..mMTssSSsT.Mm..'],
    back3: ['.......xx.......', '.....UUxxUU.....', '....UdbxxddU....', '....UddddddU....', '..m.UsSSSSKk.m..', '.mM.qsSSSSKk.Mm.', '.Mm.tsSSSSSi.mM.', '..mM.ssSSssTMm..'],
    jaw: 7,
  },
  // a round leather cap with ear flaps, goggles pushed up on the brow, the lenses lit green; a small ram's hook of bone
  // curled down from each temple (the head rule)
  cap: {
    down: ['....cCCc....', '...cCCCCc...', '.mCogoogoCm.', 'mMCKeKKeKCMm', 'M.CSKkkKSC.M', '.mtSqiiqStm.', '..TsSSSSsT..'],
    side: ['...cCCc...', '..cCCCCCc.', '.mCoogo...', 'mMCsSKeK..', 'M.CsSSKkk.', '.m.sSSiit.', '....ssST..'],
    up: ['....cCCc....', '...cCCCCc...', '.mcCCCCCCcm.', 'mMCooooooCMm', 'M.CsSSSSsC.M', '.mtsSSSSstm.', '...ssSSss...'],
    three: ['....cCCc....', '...cCCCCCc..', '.mCCoogogom.', 'mMCsSKeKe.Mm', 'M.CsSSKkkk.M', '.mtsSSqiit.m', '..TssSSsT...'],
    back3: ['....cCCc....', '...cCCCCCc..', '.mcCCCCCCCm.', 'mMCoooooCoMm', 'M.CsSSSSKk.M', '.mtsSSSSitm.', '...ssSSsT...'],
    jaw: 6,
  },
  // a deep peaked hood of soot cloth, its tip and its hem on the shoulders dyed, a bone mask with close-set holes in its
  // shadow (dyed whole, every Hand in a crowd was a red cone)
  hood: {
    down: ['...rr...', '..AAah..', '.AAaahh.', 'AAhmmhhZ', 'AameemhZ', 'ahmMMmZZ', 'nrhMMhrn', '.nNhhNn.'],
    side: ['..rr....', '.AAah...', 'AAaaah..', 'Aaahhmm.', 'aahhhem.', 'ahhZhMm.', 'rnnNhM..', 'nNN.....'],
    up: ['...rr...', '..AAah..', '.AAaahh.', 'AAaaahhZ', 'Aaaahhhh', 'aahhhhZZ', 'rnnnnNNN', '.nNNNNN.'],
    three: ['...rr...', '..AAah..', '.AAaahh.', 'AAahmmhZ', 'AaameemZ', 'aahmMMmZ', 'rnnhMMhr', '.nNNhhN.'],
    jaw: 6,
  },
  // white hair drawn back, braids down over the shoulders to bone beads
  braids: {
    down: ['..wWw..', '.wWWWWv', 'wWSKSWv', 'WeSKSeW', 'WtSqStW', 'vTsSsTv', 'v.sss.v', 'v.....v', 'T.....T'],
    side: ['.wWWw..', 'wWWWWW.', 'wWWSKe.', 'WWsSSSq', 'vWsSSqt', 'v.sssT.', 'v......', 'T......'],
    up: ['..wWw..', '.wWWWWv', 'wWWWWWv', 'WWWWWWv', 'vWWWWWv', 'v.WWW.v', 'v.....v', 'T.....T'],
    three: ['..wWw..', '.wWWWWv', 'wWWSKSe', 'WWeSKSe', 'vWtSqSt', 'v.TsSsT', 'v..sss.', 'v......', 'T......'],
    jaw: 6,
  },
  // bare and shaved, a team headband tied round the brow (the Drudge)
  bare: {
    down: ['..sSSs..', '.sSKKSs.', '.RRrrnN.', '.KeKKeK.', '.SKkkKS.', 'tSqiiqSt', 'TsSSSSsT'],
    side: ['.sSSs...', 'sSSKKS..', 'RRrrnN..', 'NsSKKeK.', '.sSSSKkk', '.sSSSiit', '..ssssT.'],
    up: ['..sSSs..', '.sSSSSs.', '.RRrrnN.', '.sSNNSs.', '.sSNSSs.', 'tsSSSSst', '.ssSSss.'],
    three: ['..sSSs..', '.sSSKKs.', '.RRRrrN.', '.sSKeKe.', '.sSSKkkk', 'tsSSqiit', 'TssSSsT.'],
    back3: ['..sSSs..', '.sSSSSs.', '.RRrrnN.', '.NNsSSs.', '.NsSSSKk', '.sSSSSit', '..ssSsT.'],
    jaw: 6,
  },
  // grave-grey under a team rag drawn over the skull like a shroud, Kesk's coin tied on its brow, the tusks broken, the
  // eyes lit (a rag only across the brow was one row of the side on the smallest of them)
  dead: {
    down: ['.nrrrn', 'nrRRrN', 'nr$rnN', 'SeKSeS', 'sSqqSs', '.TsST.'],
    side: ['.nrrrn.', 'nrRRrn.', 'Nn$rrn.', '.sSKeS.', '.sSSSq.', '..ssT..'],
    up: ['.nrrrn', 'nrRRrN', 'nrrrnN', 'sSNNSs', '.sSSs.'],
    three: ['.nrrrn', 'nrRRrN', 'nrr$rN', 'sSeKSe', 'ssSqqS', '..sST.'],
    jaw: 5,
  },
  // a team head-wrap knotted behind, its tails hanging, goggles down over the eyes (the Sabotusk)
  wrap: {
    down: ['..rRRn..', '.rRRRRn.', '.ogoogo.', '.qKKKKq.', '.SKkkKS.', 'tSqiiqSt', 'TsSSSSsT'],
    side: ['..rRRn..', 'NrRRRRn.', 'nN.oogo.', '.NsSKKK.', '..sSSKkk', '..sSSiit', '...ssST.'],
    up: ['..rRRn..', '.rRRRRn.', '.nrRRnN.', '.oNnnNo.', '.sNnNSs.', 'tsNSSNst', '.ssSSss.'],
    jaw: 6,
  },
};

/** The head, its jaw on the shoulder line at `jawY`, centred on `cx` (a pixel boundary head-on). */
function head(c: Ctx, cx: number, jawY: number, view: HeadView) {
  headAt(c.p, c.f.gear, c.f.skin, view, cx, jawY);
}

/** A Tuskborn head stamped on `p` (riders and gunners wear the same heads as the foot). */
export function headAt(p: Pix, gear: Gear, sk: Ramp, view: HeadView, cx: number, jawY: number) {
  const art = HEADS[gear];
  const rows = art[view] ?? (view === 'three' ? art.down : art.up);
  const key: Record<string, number> = {
    x: SOOT[0],
    b: BRONZE[2],
    d: BRONZE[1],
    U: BRONZE[0],
    K: sk[3],
    S: sk[2],
    s: sk[1],
    q: sk[0],
    e: gear === 'dead' ? BITTER[3] : HOLLOW,
    t: BONE[4],
    T: BONE[3],
    c: STRAP[3],
    C: STRAP[2],
    o: BRONZE[3],
    g: BITTER[3],
    h: SOOT[2],
    H: SOOT[3],
    A: SOOT[4],
    a: SOOT[3],
    Z: SOOT[1],
    m: BONE[3],
    M: BONE[2],
    w: GREY[4],
    W: GREY[3],
    v: GREY[2],
    $: BRONZE[4],
    k: sk[4],
    i: HOLLOW,
    G: BITTER[4],
    R: TEAM[3],
    r: TEAM[3],
    n: TEAM[2],
    N: TEAM[1],
  };
  const w = rows[0].length;
  const x0 = view === 'side' ? r(cx - (w - 1) / 2) : r(cx - w / 2);
  const y0 = r(jawY) - art.jaw;
  part(p, (l) => l.stamp(x0, y0, rows, key));
}

// ---------------------------------------------------------------------------

const base = { w: 30, h: 26, foot: 22 };
// the line's clothes, lighter than soot and off the skin's brown: in soot a crowd at 1× read as a dark smear with only drapes in it
const JERKIN = [0x32241a, 0x523c2a, 0x765a3e, 0x967652, 0xb4946a];
const BREECH = [0x241c16, 0x3a2e24, 0x504034, 0x665444, 0x7c6854];
const QUILT = [0x302e2c, 0x504c46, 0x706a62, 0x908a80, 0xb0aa9e];
// the Drudge's sack (the beasts' dark hide) and the Sabotusk's tarred staves: the people's own stuff, where team paint was
const SACK = HIDE;
const STAVE = [0x2a1e14, 0x45321f, 0x604630, 0x7c5e40];
// the Drudge's load of Bitterium: shade, body, lit face, glint (sackLoad)
const LOAD = [0x3e5420, 0x5e7a26, 0xa6c840, 0xeaf8a8];
// stretched rawhide: the drum's head
const RAWHIDE = [0x4a3c2a, 0x6e5a3e, 0x927a56, 0xb09a72, 0xc8b48a];

// (the bodies a step taller and broader than the first pass: at 1x the line stood smaller than a Rimeling)
// (the Drudge and the Borrowed wear the side's tabard: a loincloth and a sack were too small to carry a side at 1x)
export const DRUDGE_F: Folk = { ...base, quarter: true, hip: 3.6, sh: 6.8, hy: 8.2, hr: 2.3, broad: 3, hunch: 3.6, coat: [0x2a201a, 0x3e3026, 0x544232, 0x6a5640, 0x806a50], legs: BREECH, skin: SKIN, gear: 'bare', arms: 'mallet', sack: true, drape: 'tabard', tusks: 'full' };
export const CONSCRIPT_F: Folk = { ...base, quarter: true, hip: 5, sh: 9.8, hy: 11.8, hr: 2.5, broad: 5.2, hunch: 3.2, splay: 2.6, stance: 2.6, coat: QUILT, legs: BREECH, skin: SKIN, gear: 'helm', arms: 'cleaver', shield: true, drape: 'cape', kilt: true, tusks: 'full' };
export const ROCKET_F: Folk = { ...base, w: 48, quarter: true, hip: 5.4, sh: 10.4, hy: 12.6, hr: 2.4, broad: 3.9, hunch: 1.2, coat: JERKIN, legs: BREECH, skin: SKIN, gear: 'cap', arms: 'rocket', drape: 'rag', pelt: true, tusks: 'full' };
export const SPOTTER_F: Folk = { ...ROCKET_F, coat: QUILT, gear: 'helm', spotter: true };
export const HAND_F: Folk = { ...base, quarter: true, h: 32, foot: 28, hip: 7.4, sh: 13.6, hy: 16, hr: 2.4, broad: 2.8, hunch: 0.6, coat: SOOT, legs: SOOT, robe: SOOT, flare: 1.8, skin: SKIN, gear: 'hood', arms: 'censer', drape: 'stole', tusks: 'full' };
export const SABO_F: Folk = { ...base, quarter: true, hip: 5.4, sh: 8, hy: 9, hr: 2.3, broad: 2.8, hunch: 5.6, stance: 3.6, splay: 1.2, coat: [0x2a201a, 0x3e3026, 0x544232, 0x6a5640, 0x806a50], legs: BREECH, skin: SKIN, gear: 'wrap', arms: 'keg', drape: 'rag', cloth: STRAP, tusks: 'full' };
// (1.4x a Conscript, the outline pass: at a step over the line she was one more robe in a crowd)
export const RUK_F: Folk = { quarter: true, w: 40, h: 42, foot: 38, hip: 9.2, sh: 18.4, hy: 21.2, hr: 3, broad: 5.4, hunch: 1.4, coat: [0x1e1814, 0x30261e, 0x44362a, 0x5a4836, 0x705a44], legs: SOOT, robe: [0x1e1814, 0x30261e, 0x44362a, 0x5a4836, 0x705a44], skin: SKIN, gear: 'braids', arms: 'staff', drape: 'mantle', pelt: true, hem: true, drum: true, tusks: 'full' };
export const DEAD_F: Folk = { ...base, quarter: true, hip: 5.8, sh: 10.8, hy: 12.6, hr: 2.3, broad: 2.6, hunch: 2.2, coat: [0x1e1c1c, 0x2e2a28, 0x403a36, 0x544c46, 0x6a6058], legs: [0x1e1c1c, 0x2e2a28, 0x403a36, 0x544c46], skin: DEAD, splay: 1.4, gear: 'dead', arms: 'claws', drape: 'tabard', pelt: true, tusks: 'stub' };

/** A Folk as a rig painter; the dead shuffle at half stride. Each falls from its parts and lies along its heading. */
export function folk(f: Folk): Painter {
  return { w: f.w, h: f.h, foot: f.foot, paint: (a) => paint(f, a), fall: (a, i) => paint(f, a, i ? 1 : 0), corpse: () => ({ plan: corpsePlan(f), depth: 0.6, spill: true }) };
}

// ---------------------------------------------------------------------------
// the fall

/**
 * The arms as he falls (`c.fall`) and what he carried, drawn `over` the body or behind it. A hand is placed `out` past
 * its shoulder (seen head-on), `v` along the facing (in profile) and `y` up, so one pose serves every view (`c.P`):
 * struck, both arms thrown up and the weapon hand flung back; going down, the hands dropping to the ground ahead.
 */
function fallGear(c: Ctx, over: boolean) {
  const { p, f, a, Y, P, sh, hip, fall } = c;
  const B = f.broad,
    h = f.hunch;
  const headOn = a.view !== 'side',
    profile = a.view === 'side' && !c.q,
    away = a.view === 'up' || c.q < 0;
  // the weapon hand's side: head-on the figure's right (the viewer's left), from behind the viewer's right; turned, the near side
  const ws = headOn ? (a.view === 'up' ? 1 : -1) : c.q ? -c.q : 1,
    os = -ws;
  const at = (s: number, out: number, v: number) => P(s * (B + out), v);
  const W = [[2.6, h - 2.4, sh + 3.2], [1, h + 2.4, 1.4], [0.4, h + 1.6, sh + 4.6]][fall];
  const O = [[2.2, h + 1.8, sh + 3.8], [1.2, h + 3.4, 2], [1, h + 3.6, sh - 1.4]][fall];
  const limb = (s: number, [o, v, y]: number[], fist?: number) =>
    part(p, (l) => arm(l, P(s * B, h + (s === ws ? 0.2 : -0.2)), Y(sh - 0.4), at(s, o, v), Y(y), f.coat, s === ws ? 2 : 1, f.skin, fist));
  // the far arm: behind the body in profile and turned, beside it head-on
  const far = over === headOn;
  const staffed = f.arms === 'staff' || f.arms === 'censer';
  // the shield and the staff stay where they are alive: the shield before him unless he is turned away, the staff
  // behind him unless he is turned toward us
  const shieldOver = !away,
    staffOver = c.q > 0;
  const top = c.hy + 6;
  const staff = fall === 0 ? [[1.6, h + 2.6, 0.2], [3.6, h - 1.6, top]] : [[1.6, h + 1.4, 0.6], [8, h + 9.5, top * 0.5]];

  if (far && !(f.shield && fall === 0)) {
    if (staffed && fall === 0) {
      // the free hand still on the staff where it crosses his shoulder
      const [b, t] = staff,
        k = (sh - 2.6 - b[2]) / (t[2] - b[2]);
      limb(os, [b[0] + k * (t[0] - b[0]), b[1] + k * (t[1] - b[1]), sh - 2.6]);
    } else limb(os, O);
  }
  if (staffed && fall < 2 && over === staffOver)
    part(p, (l) => {
      const [b, t] = staff;
      staffAt(l, f, at(os, b[0], b[1]), Y(b[2]), at(os, t[0], t[1]), Y(t[2]));
    });
  if (f.shield && fall < 2 && over === shieldOver) {
    // struck, knocked up against him; going down, it slips off the arm and falls on its rim before him
    const [x, y, rx, ry] =
      fall === 0
        ? [at(os, 0.8, h + 3.6), Y(sh - 1.6), ...(profile ? [3, 5.6] : headOn ? [4.2, 4.4] : [3.6, 5])]
        : profile
          ? [P(0, h + 6), Y(3.6), 2.4, 3.6]
          : headOn
            ? [P(os * 1.2, 0), Y(2.2), 4.4, 2.4]
            : [P(os * B * 0.6, h + 5.4), Y(2.8), 3.4, 2.6];
    if (fall === 0) limb(os, [0.8, h + 3.6, sh - 1.6]);
    part(p, (l) => {
      if (away) {
        l.ellipse(x, y, rx, ry, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.6 ? BRONZE[ny < -0.2 ? 3 : 1] : STRAP[nx < 0 ? 2 : 1]));
        return;
      }
      disc(l, x, y, rx, ry);
      boss(l, r(x) - 1, r(y) - 1);
    });
  }
  if (f.arms === 'rocket' && fall < 2) {
    if (fall === 0 && headOn && !over)
      // head-on its tail jumps up behind his shoulder
      part(p, (l) => {
        const tx = P(ws * (B + 1.4), 0),
          ty = Y(sh + 3.8);
        column(l, tx, ty - 6, ty, 2.2, BRONZE, 0.1);
        for (let y = r(ty - 6); y <= r(ty - 4); y++) for (let x = r(tx - 2.2); x <= r(tx + 2.2); x++) l.set(x, y, TEAM[x < tx ? 3 : 2]);
        l.ellipse(tx, ty, 3.2, 3.2, (_x, _y, nx, ny) => (nx * nx + ny * ny < 0.32 ? HOLLOW : BRONZE[ny < -0.3 ? 4 : ny < 0.3 ? 3 : 1]));
      });
    // struck, jolted up off the shoulder and back; going down, it falls behind him, level
    else if (fall === 0 && !headOn && over)
      part(p, (l) => {
        const cx = P(0, h) - 1.5;
        fatTube(l, r(cx - 10), r(cx + 11), r(Y(sh)) - 4, -1, !away);
      });
    else if (fall === 1 && !over)
      part(p, (l) => {
        const cx = headOn ? P(ws * (B + 5), 0) : P(os * B * 0.5, h - 9);
        const half = headOn ? 7 : 10.5;
        fatTube(l, r(cx - half), r(cx + half), r(Y(4.4)), -1, !away);
      });
  }
  if (f.arms === 'keg' && fall === 1 && over === away)
    // the keg slipping off his back behind him
    part(p, (l) => keg(l, headOn ? P(os * (B + (away ? 1.6 : 2.4)), 0) : P(os * 1.6, -B - 3.2), Y(hip + 2.6), 1, headOn && away ? 8 : 7));
  if (over) {
    if (f.sack && fall === 1)
      // the sack rolling forward over his shoulder as he pitches
      part(p, (l) => sackLoad(l, headOn ? P(os * (B + 0.6), 0) : P(os * 1.4, h - 1.2), Y(sh + 2.2), 5.4, 4.6, headOn ? os : 1));
    limb(ws, W, f.arms === 'censer' ? SOOT[0] : undefined);
    part(p, (l) => {
      const [o, v, y] = W;
      if (f.arms === 'cleaver' && fall === 0) cleaver(l, at(ws, o, v) + 0.5, Y(y), at(ws, 4.4, h - 4.8), Y(sh + 6.4));
      if (f.arms === 'cleaver' && fall === 1) cleaver(l, at(ws, 2, h + 4.4), Y(3.4), at(ws, 4.6, h + 7.6), Y(1));
      if (f.arms === 'mallet' && fall < 2) {
        const [x0, y0, x1, y1] = fall === 0 ? [at(ws, o, v) + 1, Y(y), at(ws, 3.4, h - 4), Y(sh + 6)] : [at(ws, 1.6, h + 4), Y(2), at(ws, 2.8, h + 7), Y(0.8)];
        l.line(r(x0), r(y0), r(x1), r(y1), BONE[1]);
        l.rect(r(x1) - 1, r(y1) - 1, 3, 2, BRONZE[2]);
        l.set(r(x1) - 1, r(y1) - 1, BRONZE[4]);
      }
      if (f.arms === 'claws') l.set(r(at(ws, o, v)) + 2, r(Y(y)) + 1, f.skin[3]);
    });
  }
}

/** A staff from its foot (x0, y0) to its head (x1, y1), tipping as it falls: the Prophet's claw and shard, the Hand's crook. */
function staffAt(l: Pix, f: Folk, x0: number, y0: number, x1: number, y1: number) {
  l.line(r(x0), r(y0), r(x1), r(y1), BONE[2]);
  l.line(r(x0) - 1, r(y0) - 1, r(x1) - 1, r(y1) + 1, BONE[3]);
  if (f.arms === 'staff') {
    l.line(r(x1) - 2, r(y1) - 2, r(x1), r(y1), BRONZE[3]);
    l.line(r(x1) + 2, r(y1) - 2, r(x1), r(y1), BRONZE[2]);
    shard(l, r(x1), r(y1) - 1, 5, 3, 0);
    prayer(l, r(x1) - 1, r(y1) + 1, -1);
  } else handCrystal(l, r(x1), r(y1), false);
}

/**
 * The corpse as seen from above, for the rig to lay along his heading (elms/rig.ts `laid`): face down, head the way he
 * faced, his back and what he wears on it up, one arm flung out past his head and the other bent at his side; what he
 * carried on the ground beside him: the Drudge's sack spilt and his mallet past his hand, the Conscript's shield and
 * cleaver, the rocket's tube along his back, the Sabotusk's keg rolled off it, the staff beside its bearer. `u` runs
 * from the hips up the body to the head, `v` across it (−v the far side once laid at E).
 */
function corpsePlan(f: Folk): Pix {
  const p = new Pix(f.w, f.h);
  const T = f.sh - f.hip + 0.6,
    L = f.hip,
    Bw = f.broad * 0.8;
  const Uf = (u: number) => f.w / 2 + u - (T - L) / 2,
    Vf = (v: number) => f.h / 2 + v,
    U = (u: number) => r(Uf(u)),
    V = (v: number) => r(Vf(v));
  // a limb two pixels thick from (u0, v0) to (u1, v1)
  const limb = (l: Pix, u0: number, v0: number, u1: number, v1: number, c: number) => {
    l.line(U(u0), V(v0), U(u1), V(v1), c);
    l.line(U(u0), V(v0) + 1, U(u1), V(v1) + 1, c);
  };
  // the legs back from the hips, a little apart, boots at their ends; a robed man is one heap of cloth
  if (f.robe) robed(p, f, T, L, Bw, Uf, Vf);
  else
    part(p, (l) => {
      for (const sd of [-1, 1]) {
        const out = sd * (2 + (f.splay ?? 0) * 0.4);
        limb(l, 0, sd * 1.2 - 0.5, -L + 1.2, out - 0.5, f.legs[sd < 0 ? 2 : 1]);
        l.rect(U(-L), V(out) - 1, 2, 2, STRAP[sd < 0 ? 2 : 1]);
      }
    });
  if (f.kilt)
    part(p, (l) => {
      for (let v = -Bw + 0.4, i = 0; v <= Bw; v += 3, i++) l.rect(U(-L * 0.55), V(v), U(0.4) - U(-L * 0.55), 2, (x, y) => tone(DYE, i & 1 ? 0.54 : 0.66, x, y));
    });
  if (f.drape === 'rag') part(p, (l) => hide(l, [[U(0.6), V(-1.6)], [U(0.6), V(1.6)], [U(-L * 0.6), V(1.2)], [U(-L * 0.6), V(-1.2)]], 0.6, 0.3, f.cloth));
  if (!f.robe) part(p, (l) => {
    // the back, broad and lit along its far edge, the belt across the hips
    slab(l, [[U(0), V(-Bw + 0.6)], [U(T), V(-Bw - 0.2)], [U(T), V(Bw + 0.2)], [U(0), V(Bw - 0.6)]], f.coat, 0.66, 0.36);
    l.line(U(0.6), V(-Bw + 0.6), U(0.6), V(Bw - 0.6), STRAP[0]);
    if (f.drape === 'cape') {
      hide(l, [[U(T), V(-Bw - 0.6)], [U(T), V(Bw + 0.6)], [U(-0.8), V(Bw + 1.2)], [U(-0.8), V(-Bw - 1.2)]], 0.6, 0.4, FUR);
      hide(l, [[U(T), V(-1.2)], [U(T), V(1.2)], [U(-0.8), V(1.6)], [U(-0.8), V(-1.6)]], 0.6, 0.3);
    }
    if (f.drape === 'stole') hide(l, [[U(T), V(-1.4)], [U(T), V(1.4)], [U(-L + 1), V(1.6)], [U(-L + 1), V(-1.6)]], 0.62, 0.3);
    if (f.drape === 'mantle') hide(l, [[U(T + 0.4), V(-Bw - 1)], [U(T + 0.4), V(Bw + 1)], [U(T - 2.6), V(Bw + 1.2)], [U(T - 2.6), V(-Bw - 1.2)]], 0.62, 0.3);
    if (f.pelt) hide(l, [[U(T + 0.4), V(-Bw - 0.8)], [U(T + 0.4), V(Bw + 0.8)], [U(T - 2.2), V(Bw + 1)], [U(T - 2.2), V(-Bw - 1)]], 0.72, 0.5, FUR);
  });
  // one arm flung out past the head, the other bent at his side
  if (!f.robe) part(p, (l) => {
    const fist = f.arms === 'censer' ? SOOT[0] : f.skin[2];
    limb(l, T - 0.6, -Bw, T + 3.6, -Bw - 1.6, f.coat[2]);
    l.rect(U(T + 3.6), V(-Bw - 1.6), 2, 2, fist);
    limb(l, T - 0.6, Bw - 1, T - 3.4, Bw + 1.8, f.coat[1]);
    l.rect(U(T - 3.8), V(Bw + 1.8), 2, 2, f.skin[1]);
  });
  // the back of his head, its crown along the way he fell
  const art = HEADS[f.gear],
    rows = art.up,
    hw = rows[0].length;
  const hp = new Pix(hw + 2, rows.length + 2);
  headAt(hp, f.gear, f.skin, 'up', (hw + 2) / 2, art.jaw + 1);
  const hr = new Pix(hp.h, hp.w);
  for (let y = 0; y < hp.h; y++) for (let x = 0; x < hp.w; x++) hr.px[x * hr.w + (hp.h - 1 - y)] = hp.px[y * hp.w + x];
  p.blit(hr, U(T) - 2, V(0) - (hr.h >> 1));
  part(p, (l) => {
    if (f.sack) {
      sack(l, U(T - 2.6), V(-Bw - 5.4), 4.2, 3.4, 1);
      // its load spilt out of its mouth
      l.stamp(U(T + 1.4), V(-Bw - 7), ['.G..', 'LMLG', '.L.M'], { G: LOAD[3], L: LOAD[2], M: LOAD[1] });
    }
    if (f.arms === 'mallet') {
      l.line(U(T + 5), V(-Bw - 0.4), U(T + 8), V(-Bw + 1.2), BONE[1]);
      l.rect(U(T + 8) - 1, V(-Bw + 1.2) - 1, 2, 3, BRONZE[2]);
      l.set(U(T + 8) - 1, V(-Bw + 1.2) - 1, BRONZE[4]);
    }
    if (f.shield) {
      disc(l, U(0.6), V(Bw + 5), 4.4, 4);
      boss(l, U(0.6) - 1, V(Bw + 5) - 1);
    }
    if (f.arms === 'cleaver') cleaver(l, U(T + 5), V(-Bw - 0.6), U(T + 8.6), V(-Bw + 1.6));
    if (f.arms === 'rocket') fatTube(l, U(-L - 3), U(T + 8), V(-Bw - 4), -1, false);
    if (f.spotter) {
      // the marker's pole beside him, its pennant on the ground
      l.line(U(-L), V(Bw + 2.6), U(T + 7), V(Bw + 2.6), STRAP[3]);
      l.rect(U(T + 7) - 1, V(Bw + 1.6), 3, 1, BRONZE[4]);
      for (let i = 1; i <= 3; i++) l.rect(U(T + 7) - i, V(Bw + 2.6) + 1, 1, 4 - i, TEAM[i === 1 ? 3 : 2]);
    }
    if (f.arms === 'keg') keg(l, U(T - 2.4), V(-Bw - 4), 0, 7);
    if (f.arms === 'staff' || f.arms === 'censer') {
      // dropped from his flung hand, its foot slid out away from him
      const x1 = U(T + 6),
        y = V(-Bw - 6.8),
        x0 = U(-L + 2.4),
        y0 = V(-Bw - (f.flare ?? 0) * 0.6 - 9.2);
      l.line(x0, y0, x1, y, BONE[2]);
      l.line(x0 + 1, y0 + 1, x1 - 1, y + 1, BONE[3]);
      if (f.arms === 'staff') {
        l.line(x1, y - 2, x1 + 2, y, BRONZE[3]);
        l.line(x1, y + 2, x1 + 2, y, BRONZE[2]);
        l.stamp(x1 + 1, y - 1, ['GL', 'LM'], { G: BITTER[4], L: BITTER[3], M: BITTER[2] });
      } else l.stamp(x1, y - 1, ['oL', 'MG', 'oL'], { o: BRONZE[3], G: BITTER[3], L: BITTER[2], M: BRONZE[1] });
    }
  });
  return centred(p);
}

/** The Hand and the Ruk face down: one ragged heap of robe, wide at the shoulders and the spread hem, a sleeve flung out past the head. */
function robed(p: Pix, f: Folk, T: number, L: number, Bw: number, Uf: (u: number) => number, Vf: (v: number) => number) {
  const R = f.robe!,
    s = f.w,
    fl = (f.flare ?? 0) * 0.6 + 0.6,
    u0 = -L - 0.4,
    u1 = T + 0.8;
  // half the robe's width along the body: spread at the hem, pinched at the waist, out at the shoulders
  const knots: [number, number][] = [[u0, Bw + fl + 1.8], [-L * 0.5, Bw * 0.75 + fl * 0.3], [0, Bw * 0.72], [T - 2.8, Bw + 1.6], [T - 0.6, Bw + 1], [u1, Bw - 1.2]];
  const half = (u: number) => {
    for (let i = 1; i < knots.length; i++)
      if (u <= knots[i][0]) {
        const [a, ha] = knots[i - 1],
          [b, hb] = knots[i];
        return ha + ((hb - ha) * (u - a)) / (b - a);
      }
    return knots[knots.length - 1][1];
  };
  // the skirt slewed toward the ground's side, as the legs went under it
  const mid = (u: number) => (u < 0 ? (-u / L) * 1.6 : 0);
  // lobes of cloth along each edge, every other one pushed out
  const jag = (i: number, k: number) => (i & 1 ? 0.9 : -0.5) * (k === 1 ? 1 : -1) * (i % 4 === k ? 0.4 : 1) + (hash2(i, k, s) - 0.5) * 0.8;
  const us: number[] = [];
  for (let u = u0; u < u1 - 0.8; u += 2) us.push(u);
  us.push(u1);
  const pts: [number, number][] = [];
  us.forEach((u, i) => pts.push([Uf(u), Vf(mid(u) - half(u) - jag(i, 1))]));
  for (let i = us.length - 1; i >= 0; i--) pts.push([Uf(us[i]), Vf(mid(us[i]) + half(us[i]) + jag(i, 2))]);
  // the hem in tongues of uneven length
  const hh = half(u0);
  for (let v = hh - 1, i = 0; v > -hh + 0.6; v -= 1.5, i++) pts.push([Uf(u0 + 1.2 - (i & 1 ? 2.6 : 0.6) * hash2(i, 3, s) - (i & 1)), Vf(mid(u0) + v)]);
  part(p, (l) => {
    l.poly(pts, (x, y) => {
      const u = x + 0.5 - Uf(0),
        v = y + 0.5 - Vf(0) - mid(u),
        w = half(u);
      // a hem of the Ruk's colour showing in places along the ragged edge
      if (f.hem && u < u0 + 2.2 && hash2(Math.floor((v + 20) / 2.4), 5, s) > 0.5) return tone(DYE, 0.6 - (v + w) / (4 * w), x, y);
      return tone(R, 0.62 - (0.36 * (v + w)) / (2 * w), x, y);
    });
    // folds fanning up from the hem and one under the flung arm: a dark crease, lit along its far side
    const fold = (a: number, b: number, c: number, e: number) => {
      const x0 = r(Uf(a)),
        y0 = r(Vf(b + mid(a))),
        x1 = r(Uf(c)),
        y1 = r(Vf(e + mid(c)));
      l.line(x0, y0 - 1, x1, y1 - 1, R[3]);
      l.line(x0, y0, x1, y1, R[0]);
    };
    const n = f.hem ? 3 : 2;
    for (let k = 1; k <= n; k++) {
      const v = -hh + (2 * hh * k) / (n + 1);
      fold(u0 + 1.4, v * 0.8, -L * 0.3 + (hash2(k, 4, s) - 0.5) * 3, v * 0.25);
    }
    fold(T - 2, -Bw + 0.4, T - 5.4, -Bw * 0.3);
    // the Hand's stole down his back, slipping off his hip to the ground
    if (f.drape === 'stole')
      for (let x = r(Uf(-L + 0.4)); x <= r(Uf(T - 1)); x++) {
        const u = x + 0.5 - Uf(0),
          c = r(Vf(u > 0 ? (u % 4 < 2 ? -0.4 : 0.4) : mid(u) + (-u / L) * (Bw + fl + 1.6))),
          wd = u < -L * 0.4 ? 1 : 2;
        for (let y = c - 1; y < c + wd; y++) l.set(x, y, tone(DYE, 0.66 - (0.3 * (y - c + 1)) / 2, x, y));
        if (u < -L + 1.6 && x & 1) l.set(x, c + wd, DYE[0]);
      }
  });
  // the sleeves: one flung out past his head, the hand out of its cuff; the other bent under him at his side
  part(p, (l) => {
    const fist = f.arms === 'censer' ? SOOT[0] : f.skin[2];
    slab(l, [[Uf(T - 3), Vf(-Bw - 1)], [Uf(T - 0.6), Vf(-Bw)], [Uf(T + 2.6), Vf(-Bw - 3.4)], [Uf(T + 1), Vf(-Bw - 5.8)]], R, 0.74, 0.3);
    l.rect(r(Uf(T + 2.2)), r(Vf(-Bw - 5.6)), 2, 2, fist);
    l.set(r(Uf(T + 3.2)), r(Vf(-Bw - 5.6)), fist);
    l.set(r(Uf(T + 3.2)), r(Vf(-Bw - 4.4)), fist);
    slab(l, [[Uf(T - 1.8), Vf(Bw + 0.4)], [Uf(T - 3.8), Vf(Bw + 0.6)], [Uf(T - 5.4), Vf(Bw + 3)], [Uf(T - 3.4), Vf(Bw + 3.2)]], R, 0.5, 0.2);
    l.rect(r(Uf(T - 6.4)), r(Vf(Bw + 2.2)), 2, 2, f.arms === 'censer' ? SOOT[0] : f.skin[1]);
  });
  if (f.drape === 'mantle')
    part(p, (l) => {
      // the mantle across his shoulders, its lower edge torn
      const m: [number, number][] = [[Uf(T - 0.4), Vf(-Bw - 1.4)], [Uf(T - 0.4), Vf(Bw + 1.4)]];
      for (let v = Bw + 1.8, i = 0; v > -Bw - 2; v -= 1.3, i++) m.push([Uf(T - 4.4 - (i & 1 ? 2 : 0.4) * (0.5 + hash2(i, 6, s))), Vf(v)]);
      hide(l, m, 0.62, 0.3);
    });
  if (f.pelt)
    part(p, (l) => l.ellipse(Uf(T - 0.8), Vf(0), 1.8, Bw - 0.4, (x, y, nx, ny) => (nx * nx + ny * ny > 0.5 && hash2(x, y, s) > 0.5 ? null : tone(FUR, 0.8 - ny * 0.2, x, y))));
  if (f.gear === 'braids')
    part(
      p,
      (l) => {
        // his white hair loose: locks back over the mantle, two more out on the ground beside his head
        for (let k = 0; k < 6; k++) {
          const a = -1 + (2 * k) / 5,
            x0 = r(Uf(T + 0.6)),
            y0 = r(Vf(a * 1.6)),
            x1 = r(Uf(T - 4 - hash2(k, 7, s) * 2.2)),
            y1 = r(Vf(a * (Bw + 0.6)));
          l.line(x0, y0, x1, y1, GREY[k & 1 ? 3 : 4]);
          l.set(x1, y1 + (a < 0 ? -1 : 1), GREY[2]);
        }
        for (const sd of [-1, 1]) {
          l.line(r(Uf(T + 2)), r(Vf(sd * 3)), r(Uf(T + 5.4)), r(Vf(sd * 5)), GREY[3]);
          l.line(r(Uf(T + 1)), r(Vf(sd * 3)), r(Uf(T + 3.6)), r(Vf(sd * 5.6)), GREY[2]);
        }
      },
      null,
    );
}

/** `q` moved so its opaque box sits in the middle of the canvas. */
function centred(q: Pix): Pix {
  let x0 = q.w,
    x1 = -1,
    y0 = q.h,
    y1 = -1;
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) if (q.px[y * q.w + x]) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
  const o = new Pix(q.w, q.h);
  if (x1 >= 0) o.blit(q, r((q.w - (x1 + 1 - x0)) / 2) - x0, r((q.h - (y1 + 1 - y0)) / 2) - y0);
  return o;
}
