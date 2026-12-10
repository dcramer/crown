/**
 * The lair monsters (docs/ART-DIRECTION.md: grim, worn, no toy shapes): the hill troll, a stooped
 * grey brute about 21px tall with a tree-branch club, and the warg, a big dark wolf about a horse's
 * length. Both are drawn as shapes painted into part grids, then shaded and inked by the
 * paper-doll kit (doll.ts), so they match the units' look. Views: down (front), up (back), side
 * (facing right; left is mirrored), with a 4-pose walk and a 3-pose attack.
 *
 * Team colour (the pack-red placeholder in `R.team`) is a tattered rag on the troll and a leather
 * collar on the warg, so a troll won by a relic shows its new master. Neutral monsters (team 2)
 * get a dull undyed rag instead (see `neutralRags` in mwUnits.ts).
 */
import { Doll, R, part, type Mats, type Part, type View } from './doll';
import { legRows, frontGait, frontLegs, type Gait } from './mounts';
import type { Pix } from './Pix';

/** A character grid the size of the canvas, painted with simple shapes, then turned into a Part. */
export class Grid {
  readonly c: string[][];
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.c = Array.from({ length: h }, () => Array(w).fill('.'));
  }
  set(x: number, y: number, ch: string) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y][x] = ch;
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, ch: string, rag = 0, seed = 1) {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
        // a ragged (shaggy) edge: the rim wobbles by up to `rag` pixels
        const wob = rag ? (Math.sin(x * 2.3 + y * 1.7 + seed) * 0.5 + 0.5) * rag : 0;
        if (d <= 1 + wob / Math.max(rx, ry)) this.set(x, y, ch);
      }
  }
  rect(x: number, y: number, w: number, h: number, ch: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, ch);
  }
  /** A thick line, `w0` wide at the start tapering to `w1` at the end. */
  line(x0: number, y0: number, x1: number, y1: number, ch: string, w0 = 1, w1 = w0) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = x0 + (x1 - x0) * t,
        y = y0 + (y1 - y0) * t,
        r = (w0 + (w1 - w0) * t) / 2;
      for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) if (Math.hypot(xx + 0.5 - x, yy + 0.5 - y) <= r + 0.25) this.set(xx, yy, ch);
    }
  }
  rows() {
    return this.c.map((r) => r.join(''));
  }
  part(): Part {
    return part(0, 0, ...this.rows());
  }
}

// ---------------------------------------------------------------------------
// Hill troll

export const TROLL_CELL = 30;
const TROLL_FOOT = 28;

const TROLL_MATS: Mats = {
  // grey, lichen-stained hide: low saturation so it reads as stone-grey troll, not grass
  s: [0x2e2f28, 0x47483c, 0x646654, 0x84866e],
  d: R.hide,
  t: R.team,
  w: R.wood,
  n: R.bone,
  e: [0x8a6a1c, 0xb08a2a, 0xd0a83c, 0xe8c658],
  m: [0x1c1c18, 0x2c2c26, 0x3e3e34, 0x52524a],
};

/** Club pose per attack frame: [hand x, hand y, head x, head y] in front/side space. */
type Club = [number, number, number, number];

function trollFrame(view: View, act: 'walk' | 'attack', frame: number): Pix {
  const W = TROLL_CELL;
  const d = new Doll(W, W);
  const cx = 15;
  const bob = act === 'walk' && frame % 2 === 1 ? 1 : 0;
  const lift = act === 'walk' ? (frame === 1 ? -1 : frame === 3 ? 1 : 0) : 0; // -1 left foot up, +1 right
  const swing = act === 'attack' ? Math.min(2, frame) : -1;

  // ---- legs: short, bowed, thick; big flat feet
  const legs = new Grid(W, W);
  const leg = (x: number, up: boolean) => {
    const top = 21 + bob;
    const foot = TROLL_FOOT - (up ? 1 : 0);
    legs.line(x, top, x + (x < cx ? -1 : 1), foot - 1, 's', 4, 3);
    legs.rect(x + (x < cx ? -3 : -1), foot, 5, 1, 'S');
  };
  if (view === 'side') {
    // profile: one leg forward, one back, by walk frame
    const fwd = frame % 4 === 1 ? 2 : frame % 4 === 3 ? -2 : 0;
    legs.line(13 - fwd, 21 + bob, 12 - fwd * 1.5, TROLL_FOOT - 1, 's', 4, 3);
    legs.rect(11 - fwd * 1.5, TROLL_FOOT, 5, 1, 'S');
    legs.line(16 + fwd, 21 + bob, 17 + fwd * 1.5, TROLL_FOOT - 1, 's', 4, 3);
    legs.rect(16 + fwd * 1.5, TROLL_FOOT, 5, 1, 'S');
  } else {
    leg(cx - 3, lift < 0);
    leg(cx + 3, lift > 0);
  }
  d.put(legs.part(), 0, 0, TROLL_MATS, 1);

  // ---- body: a hunched hump over a pot belly; in profile the hump rides high at the back
  const body = new Grid(W, W);
  if (view === 'side') {
    body.ellipse(13, 12 + bob, 6.5, 5, 's', 1.2, 3); // hump
    body.ellipse(15, 17 + bob, 6, 5.2, 's'); // belly
  } else {
    // two rounded shoulder masses either side of the head (not one slab), over a pot belly
    body.ellipse(cx - 5, 12 + bob, 4.2, 3.6, 's', 1, 3);
    body.ellipse(cx + 5, 12 + bob, 4.2, 3.6, 's', 1, 4);
    body.ellipse(cx, 13 + bob, 4, 3, 's');
    body.ellipse(cx, 17 + bob, 6.6, 5.2, 's'); // belly
  }
  // a dark mossy mane along the spine (back view shows it best)
  if (view === 'up') for (let y = 8; y < 16; y++) body.set(cx + ((y * 7) % 3) - 1, y + bob, 'm');
  else if (view === 'side') for (let x = 8; x < 15; x++) body.set(x, 7 + bob + (x % 2), 'm');
  // loincloth of hide, ragged hem, and the team rag knotted at the hip
  const lc = view === 'side' ? 10 : 8;
  body.rect(lc, 20 + bob, view === 'side' ? 10 : 15, 2, 'd');
  for (let x = lc + 1; x < lc + (view === 'side' ? 9 : 14); x += 2) body.set(x, 22 + bob, 'd');
  const rx = view === 'side' ? 11 : cx + 3;
  body.rect(rx, 19 + bob, 3, 3, 't');
  body.set(rx, 22 + bob, 't');
  body.set(rx + 2, 23 + bob, 't');
  d.put(body.part(), 0, 0, TROLL_MATS, 2);

  // ---- head: small, low, sunk between the shoulders; heavy brow, underbite, two tusks
  const head = new Grid(W, W);
  if (view === 'down') {
    // the head juts forward between the shoulders: a lank tuft, heavy brow, glinting eyes,
    // an underbite wider than the brow with two tusks
    head.ellipse(cx, 9 + bob, 3.4, 3, 's');
    head.rect(cx - 2, 5 + bob, 5, 2, 'm');
    head.rect(cx - 3, 8 + bob, 7, 1, 'S'); // brow
    head.set(cx - 2, 9 + bob, 'e');
    head.set(cx + 2, 9 + bob, 'e');
    head.set(cx, 10 + bob, 'S'); // nose
    head.rect(cx - 4, 11 + bob, 9, 2, 's'); // jaw
    head.set(cx - 3, 10 + bob, 'n');
    head.set(cx + 3, 10 + bob, 'n');
    head.rect(cx - 1, 12 + bob, 3, 1, 'k');
  } else if (view === 'side') {
    // thrust forward and down from the hump
    head.ellipse(20, 12 + bob, 3, 2.7, 's');
    head.rect(19, 10 + bob, 4, 1, 'S');
    head.set(21, 11 + bob, 'e');
    head.rect(20, 14 + bob, 4, 1, 's');
    head.set(22, 13 + bob, 'n');
    head.set(23, 12 + bob, 'k'); // nostril
  } else {
    head.ellipse(cx, 9 + bob, 3, 2.4, 's');
    head.rect(cx - 1, 7 + bob, 3, 1, 'm');
  }
  // ---- arms: long, hanging to the knees; the club arm by attack pose
  const arms = new Grid(W, W);
  const club = new Grid(W, W);
  // the club: a knotted tree branch, thick at the head with a few stubs
  const drawClub = ([hx, hy, kx, ky]: Club) => {
    club.line(hx, hy, kx, ky, 'w', 2, 3.6);
    club.ellipse(kx, ky, 2.4, 2.4, 'w');
    club.set(kx - 2, ky - 2, 'W');
    club.set(kx + 2, ky + 1, 'W');
    club.set((hx + kx) / 2 + 1, (hy + ky) / 2, 'W');
  };
  if (view === 'side') {
    // the near arm hangs before the belly, knuckles near the knee; the club rests on the shoulder
    const poses: Club[] = [
      [21, 21, 16, 4],
      [22, 12, 18, 1],
      [25, 16, 28, 9],
      [24, 24, 28, 27],
    ];
    const [hx, hy] = (swing < 0 ? poses[0] : poses[swing + 1]) as Club;
    arms.line(16, 10 + bob, (16 + hx) / 2 + 1, (10 + hy) / 2 + 2, 's', 3.4, 3);
    arms.line((16 + hx) / 2 + 1, (10 + hy) / 2 + 2, hx, hy + bob, 's', 3, 3);
    arms.ellipse(hx, hy + bob + 1, 1.8, 1.8, 's');
    drawClub((swing < 0 ? [21, 21 + bob, 16, 4 + bob] : swing === 0 ? [22, 12, 18, 1] : swing === 1 ? [25, 16, 28, 9] : [24, 24, 28, 27]) as Club);
  } else {
    const sx = view === 'down' ? 1 : -1;
    // the empty arm hangs, knuckles by the knee
    const ex = cx - 8 * sx;
    arms.line(ex, 10 + bob, ex - 1.5 * sx, 21 + bob, 's', 3.6, 3);
    arms.ellipse(ex - 1.5 * sx, 22 + bob, 2, 1.8, 's');
    // the club arm
    const hx = cx + 8 * sx;
    const poses: Club[] = [
      [hx + sx, 20, hx + 3 * sx, 5], // at rest on the shoulder
      [hx, 8, hx - 1 * sx, -1], // raised overhead
      [hx - 1 * sx, 13, hx - 8 * sx, 6], // swinging across
      [hx - 2 * sx, 19, hx - 6 * sx, 27], // smashed down in front
    ];
    const cp = swing < 0 ? poses[0] : poses[swing + 1];
    arms.line(hx, 10 + bob, cp[0], cp[1] + bob, 's', 3.6, 3);
    arms.ellipse(cp[0], cp[1] + bob + 1, 2, 1.8, 's');
    drawClub([cp[0], cp[1] + bob, cp[2], cp[3] + bob]);
  }
  if (view === 'up') {
    // from behind the club and its arm go first, then the bulk of the back over them
    d.put(club.part(), 0, 0, TROLL_MATS, 0);
    d.put(arms.part(), 0, 0, TROLL_MATS, 2.5);
    d.put(head.part(), 0, 0, TROLL_MATS, 1.5);
  } else {
    d.put(head.part(), 0, 0, TROLL_MATS, 4);
    d.put(arms.part(), 0, 0, TROLL_MATS, 5);
    d.put(club.part(), 0, 0, TROLL_MATS, 5);
  }
  return d.render({ volume: true });
}

// ---------------------------------------------------------------------------
// Warg

export const WARG_CELL = 32;

const WARG_MATS: Mats = {
  // a dark, grizzled pelt with a darker ruff; pale amber eyes; old-bone teeth
  f: [0x1e1b18, 0x332e28, 0x4a433a, 0x645a4c],
  m: [0x121110, 0x201d1a, 0x302b26, 0x423b33],
  q: R.dark,
  e: [0x8a6a1c, 0xb08a2a, 0xd0a83c, 0xe8c658],
  n: R.bone,
  t: R.team,
};

/** Side gait (facing right), four poses: hind near/far, fore near/far, x of each leg row. */
const WARG_GAIT: Gait[] = [
  { hn: [8, 8, 8, 7, 7, 7], hf: [11, 11, 11, 10, 10, 10], fn: [21, 21, 21, 21, 21, 21], ff: [18, 18, 18, 18, 18, 18] },
  { hn: [8, 7, 6, 5, 4, 3], hf: [11, 11, 12, 13, 14, 14], fn: [21, 22, 23, 24, 25, 26], ff: [18, 17, 16, 15, 15, 14] },
  { hn: [8, 8, 8, 7], hf: [11, 11, 11, 10, 10, 10], fn: [21, 21, 21, 21, 21, 21], ff: [18, 18, 19, 18] },
  { hn: [8, 9, 10, 11, 12, 12], hf: [11, 10, 9, 8, 7, 6], fn: [21, 20, 19, 18, 18, 17], ff: [18, 19, 20, 21, 22, 23] },
];

function wargFrame(view: View, act: 'walk' | 'attack', frame: number): Pix {
  const W = WARG_CELL;
  const d = new Doll(W, W);
  const swing = act === 'attack' ? Math.min(2, frame) : -1;
  // the lunge: crouch, spring forward, bite
  const lunge = swing === 1 ? 2 : swing === 2 ? 3 : 0;
  const crouch = swing === 0 ? 1 : 0;
  const pose = act === 'walk' ? frame % 4 : swing === 1 || swing === 2 ? 1 : 0;

  if (view === 'side') {
    const g = new Grid(W, W);
    const by = 19 + crouch,
      dx = lunge;
    // tail: a thick brush hanging from the rump, swaying with the walk
    const sway = act === 'walk' ? [0, 1, 0, -1][frame % 4] : -1;
    g.line(6 + dx, by - 2, 2 + dx + sway, by + 4, 'f', 3, 2);
    g.set(1 + dx + sway, by + 5, 'm');
    // body: deep chest, tucked waist
    g.ellipse(12 + dx, by, 7, 3.4, 'f', 0.8, 2);
    g.ellipse(19 + dx, by, 5, 4.2, 'f', 0.8, 5);
    // ruff: a dark shaggy mane over the shoulders and neck
    g.ellipse(20 + dx, by - 3, 4.2, 2.6, 'm', 1.4, 7);
    for (let x = 9; x < 17; x += 2) g.set(x + dx, by - 4 + (x % 3 === 0 ? 0 : 1), 'm');
    // team collar
    g.rect(22 + dx, by - 3, 2, 4, 't');
    // head: low and forward, long snout, ears back
    const hy = by - 4 + crouch + (swing === 2 ? 1 : 0);
    g.ellipse(25 + dx, hy, 3.2, 2.6, 'f');
    g.rect(26 + dx, hy, 5, 2, 'f'); // snout
    g.set(30 + dx, hy, 'k'); // nose
    g.set(25 + dx, hy - 1, 'e');
    g.line(23 + dx, hy - 2, 22 + dx, hy - 5, 'm', 2, 1); // ear
    if (swing === 2) {
      // jaws open on the bite
      g.rect(26 + dx, hy + 2, 4, 1, 'k');
      g.rect(26 + dx, hy + 3, 4, 1, 'f');
      g.set(27 + dx, hy + 2, 'n');
      g.set(29 + dx, hy + 2, 'n');
    } else {
      g.rect(27 + dx, hy + 1, 3, 1, 'F');
      g.set(28 + dx, hy + 1, 'n');
    }
    // legs from the gait table, under the body
    const rows = legRows(6, shiftGait(WARG_GAIT[pose], dx), 'f', 'q');
    rows.forEach((r, j) => {
      for (let x = 0; x < W; x++) if (r[x] !== '.') g.set(x, by + 3 + j - crouch, r[x]);
    });
    d.put(g.part(), 0, 0, WARG_MATS, 1);
  } else {
    // head-on or from behind: chest (or rump), ruff, head (or tail), forelegs
    const g = new Grid(W, W);
    const front = view === 'down';
    const by = 20 + crouch;
    const legs = frontLegs(7, frontGait(7, 12, 18)[act === 'walk' ? frame % 4 : 0], 'f', 'q');
    legs.forEach((r, j) => {
      for (let x = 0; x < W; x++) if (r[x] !== '.') g.set(x, by + 2 + j - (crouch ? 1 : 0), r[x]);
    });
    g.ellipse(16, by, 6, 4.4, 'f', 0.8, 3);
    if (front) {
      g.ellipse(16, by - 4, 6.2, 3.2, 'm', 1.6, 7); // ruff around the neck
      g.rect(13, by - 1, 6, 1, 't'); // collar
      const hy = by - 5 + crouch;
      // a wolf's head: wide skull, short swept ears, a long muzzle tapering down to the nose
      g.ellipse(16, hy - 1, 4, 2.8, 'f');
      g.line(13, hy - 2, 11, hy - 4, 'm', 2, 1); // ears, laid back
      g.line(19, hy - 2, 21, hy - 4, 'm', 2, 1);
      g.set(14, hy - 1, 'e');
      g.set(18, hy - 1, 'e');
      g.rect(15, hy + 1, 3, 3, 'f'); // muzzle toward the viewer
      g.rect(15, hy + 4, 3, 1, 'F');
      g.set(16, hy + 4, 'k'); // nose
      if (swing === 2) {
        g.rect(15, hy + 5, 3, 1, 'k');
        g.set(15, hy + 5, 'n');
        g.set(17, hy + 5, 'n');
      }
    } else {
      g.ellipse(16, by - 4, 5.4, 2.6, 'm', 1.4, 7);
      g.ellipse(16, by - 6, 3.4, 2.4, 'f');
      g.line(13, by - 7, 11, by - 9, 'm', 2, 1);
      g.line(19, by - 7, 21, by - 9, 'm', 2, 1);
      // tail hanging over the rump
      g.line(16, by - 1, 16 + (act === 'walk' ? [0, 1, 0, -1][frame % 4] : 0), by + 6, 'm', 3, 2);
    }
    d.put(g.part(), 0, 0, WARG_MATS, 1);
  }
  return d.render({ volume: true });
}

// ---------------------------------------------------------------------------
// Wild boar (a Boar Wallow's, Wallows.ts): low and wedge-shaped, the shoulders humped high under a bristle ridge, a
// long head carried low, a pale snout disc and two hooked tusks; short legs, a wisp of a tail. Brown-grey, mud on the
// legs and belly. No team colour: no one owns a boar.

const BOAR_MATS: Mats = {
  // a brown-grey hide a step lighter than the warg's, so the two never read alike; near-black bristles; dark eyes
  // (red ones read as a wound); a dull pink-grey snout; mud-caked legs
  f: [0x3a2c20, 0x56422e, 0x705840, 0x8a7052],
  m: [0x1e1812, 0x2e241a, 0x3e3224, 0x50422e],
  q: [0x2a2018, 0x3a2c1e, 0x4a3a28, 0x5a4832],
  e: [0x0c0a08, 0x14100c, 0x1c1610, 0x241c14],
  n: R.bone,
  s: [0x6a5048, 0x86685c, 0xa08070, 0xb89888],
};

/** Side gait (facing right): a short trot, the legs close under the body. */
const BOAR_GAIT: Gait[] = [
  { hn: [9, 9, 9, 9], hf: [11, 11, 11, 11], fn: [19, 19, 19, 19], ff: [17, 17, 17, 17] },
  { hn: [9, 8, 7, 6], hf: [11, 11, 12, 13], fn: [19, 20, 21, 22], ff: [17, 16, 15, 15] },
  { hn: [9, 9, 9, 9], hf: [11, 11, 11, 11], fn: [19, 19, 19, 19], ff: [17, 17, 17, 17] },
  { hn: [9, 10, 11, 12], hf: [11, 10, 9, 8], fn: [19, 18, 17, 17], ff: [17, 18, 19, 20] },
];

function boarFrame(view: View, act: 'walk' | 'attack', frame: number): Pix {
  const W = WARG_CELL;
  const d = new Doll(W, W);
  const swing = act === 'attack' ? Math.min(2, frame) : -1;
  // the gore: head down, then a hooking jerk up and forward
  const lunge = swing === 1 ? 1 : swing === 2 ? 2 : 0;
  const duck = swing === 0 || swing === 1 ? 1 : 0;
  const pose = act === 'walk' ? frame % 4 : 0;
  const g = new Grid(W, W);
  if (view === 'side') {
    const by = 21,
      dx = lunge;
    // tail: a short wisp with a tuft
    g.line(5 + dx, by - 2, 4 + dx, by + 1, 'm', 1, 1);
    // body: a wedge, deep at the shoulder, falling to the rump; mud on the belly
    g.ellipse(11 + dx, by, 6, 3.2, 'f', 0.8, 2);
    g.ellipse(17 + dx, by - 1, 5.2, 4.2, 'f', 0.8, 5);
    g.rect(9 + dx, by + 2, 9, 1, 'q');
    // the bristle ridge, highest over the shoulders
    for (let x = 8; x < 21; x++) g.set(x + dx, by - (x < 13 ? 3 : x < 18 ? 5 : 4) - (x % 2), 'm');
    g.ellipse(17 + dx, by - 4, 3.6, 1.6, 'm', 1.2, 7);
    // head: long and low, wedge to the snout
    const hy = by - 1 + duck - (swing === 2 ? 2 : 0);
    g.ellipse(23 + dx, hy, 3, 2.6, 'f');
    g.rect(24 + dx, hy, 4, 2, 'f');
    g.rect(28 + dx, hy, 1, 2, 's'); // the snout disc
    g.set(23 + dx, hy - 1, 'e');
    g.line(21 + dx, hy - 2, 20 + dx, hy - 4, 'm', 2, 1); // ear
    // the tusk, hooked up from the jaw past the snout's top
    g.set(26 + dx, hy + 2, 'n');
    g.set(27 + dx, hy + 2, 'n');
    g.set(28 + dx, hy + 1, 'n');
    g.set(28 + dx, hy, 'n');
    g.set(28 + dx, hy - 1, swing === 2 ? 'n' : '.');
    const rows = legRows(4, shiftGait(BOAR_GAIT[pose], dx), 'f', 'q', 2, false);
    rows.forEach((r, j) => {
      for (let x = 0; x < W; x++) if (r[x] !== '.') g.set(x, by + 3 + j, j >= 2 ? 'q' : r[x]);
    });
  } else {
    const front = view === 'down';
    const by = 21;
    const legs = frontLegs(4, frontGait(4, 13, 17)[act === 'walk' ? frame % 4 : 0], 'f', 'q');
    legs.forEach((r, j) => {
      for (let x = 0; x < W; x++) if (r[x] !== '.') g.set(x, by + 2 + j, j >= 2 ? 'q' : r[x]);
    });
    g.ellipse(16, by - 1, 5.6, 4.4, 'f', 0.8, 3);
    g.ellipse(16, by - 5, 4.4, 1.8, 'm', 1.4, 7); // the ridge, seen end-on
    if (front) {
      const hy = by - 1 + duck - (swing === 2 ? 1 : 0);
      g.ellipse(16, hy, 3.4, 2.8, 'f');
      g.line(13, hy - 2, 11, hy - 4, 'm', 2, 1);
      g.line(19, hy - 2, 21, hy - 4, 'm', 2, 1);
      g.set(14, hy - 1, 'e');
      g.set(18, hy - 1, 'e');
      g.rect(15, hy + 2, 3, 2, 's'); // the snout disc, toward the viewer
      g.set(15, hy + 3, 'q');
      g.set(17, hy + 3, 'q');
      // tusks either side of the snout, hooked up and out
      for (const [x, o] of [[14, -1], [18, 1]] as const) {
        g.set(x, hy + 4, 'n');
        g.set(x + o, hy + 3, 'n');
        g.set(x + o, hy + 2, 'n');
        g.set(x + 2 * o, hy + 1, 'n');
      }
    } else {
      g.line(16, by - 2, 16 + (act === 'walk' ? [0, 1, 0, -1][frame % 4] : 0), by + 2, 'm', 1, 1);
    }
  }
  d.put(g.part(), 0, 0, BOAR_MATS, 1);
  return d.render({ volume: true });
}

function shiftGait(g: Gait, dx: number): Gait {
  const s = (l: number[]) => l.map((x) => x + dx);
  return { hn: s(g.hn), hf: s(g.hf), fn: s(g.fn), ff: s(g.ff) };
}

/** A monster frame: `kind` troll or warg, view, walk (frames 0..3) or attack (0..2). */
export function monsterFrame(kind: 'troll' | 'warg' | 'mammoth' | 'colossus' | 'rowan' | 'bear' | 'boar', view: View, act: 'walk' | 'attack', frame: number): Pix {
  if (kind === 'boar') return boarFrame(view, act, frame);
  return kind === 'troll' ? trollFrame(view, act, frame) : kind === 'warg' ? wargFrame(view, act, frame) : kind === 'bear' ? bearFrame(view, act, frame) : kind === 'mammoth' ? mammothFrame(view, act, frame) : kind === 'rowan' ? rowanFrame(view, act, frame) : colossusFrame(view, act, frame);
}

// ---------------------------------------------------------------------------
// The Night Elms' Druid of the Clause in bear shape: a heavy brown bear, hump-shouldered, a tan muzzle and round
// ears, a leaf mantle over the hump and a leaf behind the ear, and a team-dyed sash hanging from the mantle

export const BEAR_CELL = 32;

const BEAR_MATS: Mats = {
  // a warm brown pelt and a darker grizzled hump (warm ramps under the team swap's red test)
  f: [0x2a2018, 0x463426, 0x624a36, 0x7e6448],
  m: [0x1c1610, 0x30261c, 0x46382a, 0x5e4c38],
  l: R.green,
  q: R.dark,
  e: [0x6a5a1c, 0x8e7a2a, 0xb09a3c, 0xcab658],
  n: R.bone,
  // the muzzle, a dull tan
  u: [0x5a4634, 0x7e6650, 0x9c8468, 0xb49e80],
  t: R.team,
};

/** Side gait (facing right): short, thick legs and a rolling walk. */
const BEAR_GAIT: Gait[] = [
  { hn: [7, 7, 7, 7, 7], hf: [10, 10, 10, 10, 10], fn: [20, 20, 20, 20, 20], ff: [17, 17, 17, 17, 17] },
  { hn: [7, 6, 5, 4, 4], hf: [10, 10, 11, 12, 12], fn: [20, 21, 22, 23, 23], ff: [17, 16, 15, 14, 14] },
  { hn: [7, 7, 7, 7, 7], hf: [10, 10, 10, 10], fn: [20, 20, 20, 20, 20], ff: [17, 17, 17, 17] },
  { hn: [7, 8, 9, 10, 10], hf: [10, 9, 8, 7, 7], fn: [20, 19, 18, 17, 17], ff: [17, 18, 19, 20, 20] },
];

function bearFrame(view: View, act: 'walk' | 'attack', frame: number): Pix {
  const W = BEAR_CELL;
  const d = new Doll(W, W);
  const swing = act === 'attack' ? Math.min(2, frame) : -1;
  // the blow: rear back with a paw raised, then bring it down in front
  const crouch = swing === 0 ? 1 : 0;
  const rear = swing === 1 ? 2 : 0;
  const pose = act === 'walk' ? frame % 4 : 0;
  const g = new Grid(W, W);
  if (view === 'side') {
    const by = 20 + crouch,
      dx = swing === 2 ? 2 : 0;
    // the rump low, a stub of tail
    g.ellipse(6 + dx, by - 1, 1.6, 1.4, 'm');
    // body: a deep barrel, the shoulders humped high over the forelegs (the bear's own outline), lifting on the rear
    g.ellipse(12 + dx, by, 7.6, 4.8, 'f', 0.9, 2);
    g.ellipse(18 + dx, by - 2 - rear, 5.6, 5.4, 'f', 0.9, 5);
    g.ellipse(17 + dx, by - 6 - rear, 4, 2.2, 'm', 1.2, 7);
    // the leaf mantle over the hump, scalloped, and the team sash hanging from it
    g.ellipse(16 + dx, by - 7 - rear, 4.4, 1.6, 'l', 1.2, 3);
    for (const x of [13, 15, 17, 19]) g.set(x + dx, by - 5 - rear, 'l');
    g.rect(15 + dx, by - 6 - rear, 2, 6, 't');
    // the head: low and heavy, a short blunt muzzle, a round ear, the druid's bark antlers swept back
    const hx = 24 + dx,
      hy = by - 3 - rear * 2 + crouch;
    g.ellipse(hx, hy, 3.8, 3.2, 'f');
    // a pale tan muzzle, blunt, with a black nose: the bear's own face (in the pelt's brown it read as a boar)
    g.rect(hx + 2, hy, 4, 2, 'u');
    g.set(hx + 5, hy, 'k');
    g.set(hx + 1, hy - 1, 'e');
    // a round ear, and a leaf tucked behind it: the druid's, the only antler-and-leaf left of him (antlers on a
    // bear read as a bull or a moose)
    g.ellipse(hx - 2, hy - 3, 1.6, 1.6, 'm');
    g.set(hx - 2, hy - 3, 'F');
    g.line(hx - 3, hy - 4, hx - 6, hy - 5, 'l', 2, 1);
    if (swing >= 1) {
      // jaws open on the blow
      g.rect(hx + 2, hy + 2, 3, 1, 'k');
      g.set(hx + 3, hy + 2, 'n');
    }
    // legs from the gait table; on the blow the near foreleg is a raised paw with pale claws
    const gait = BEAR_GAIT[pose];
    const near = swing >= 1 ? { ...gait, fn: [] as number[] } : gait;
    const rows = legRows(5, shiftGait(near, dx), 'f', 'q', 3);
    rows.forEach((r, j) => {
      for (let x = 0; x < W; x++) if (r[x] !== '.') g.set(x, by + 3 + j - crouch, r[x]);
    });
    if (swing === 1) {
      g.line(20 + dx, by - 2, 25 + dx, by - 7, 'f', 3, 2);
      for (let i = 0; i < 3; i++) g.set(26 + dx, by - 9 + i, 'n');
    } else if (swing === 2) {
      g.line(20 + dx, by - 1, 26 + dx, by + 5, 'f', 3, 2);
      for (let i = 0; i < 3; i++) g.set(26 + dx + i, by + 7, 'n');
    }
    d.put(g.part(), 0, 0, BEAR_MATS, 1);
  } else {
    // head-on or from behind: a broad body, the hump and mantle, forelegs planted wide
    const front = view === 'down';
    const by = 20 + crouch;
    const legs = frontLegs(6, frontGait(6, 10, 19)[pose], 'f', 'q');
    legs.forEach((r, j) => {
      for (let x = 0; x < W; x++) if (r[x] !== '.') g.set(x, by + 2 + j - crouch, r[x]);
      for (let x = 0; x < W; x++) if (r[x] !== '.') g.set(x + 1, by + 2 + j - crouch, r[x]);
    });
    g.ellipse(16, by, 8.4, 5.4, 'f', 0.9, 3);
    g.ellipse(16, by - 4 - rear, 7, 3.2, 'm', 1.2, 7);
    g.ellipse(16, by - 6 - rear, 5.4, 1.8, 'l', 1.2, 3);
    if (front) {
      // the sash down the chest, the head toward us: wide skull, round ears, antlers spread, the muzzle
      g.rect(12, by - 3 - rear, 2, 6, 't');
      const hy = by - 3 - rear * 2 + crouch;
      g.ellipse(16, hy, 4.4, 3.4, 'f');
      // round ears with a lighter inside, a leaf crown between them
      g.ellipse(12, hy - 3, 1.7, 1.7, 'm');
      g.ellipse(20, hy - 3, 1.7, 1.7, 'm');
      g.set(12, hy - 3, 'F');
      g.set(20, hy - 3, 'F');
      g.line(14, hy - 3, 18, hy - 3, 'l', 2, 2);
      g.set(14, hy - 1, 'e');
      g.set(18, hy - 1, 'e');
      g.rect(14, hy + 1, 5, 2, 'u');
      g.set(16, hy + 1, 'k');
      g.set(15, hy + 1, 'k');
      if (swing >= 1) {
        // both paws up, claws out
        for (const s of [-1, 1]) {
          g.line(16 + s * 5, by - 1, 16 + s * 8, by - 6 - rear, 'f', 3, 2);
          for (let i = -1; i <= 1; i++) g.set(16 + s * 8 + i, by - 8 - rear, 'n');
        }
        g.rect(15, hy + 3, 3, 1, 'k');
      }
    } else {
      g.rect(18, by - 3 - rear, 2, 6, 't');
      g.ellipse(16, by - 7 - rear, 3.2, 2.4, 'f');
      g.ellipse(13, by - 9 - rear, 1.5, 1.5, 'm');
      g.ellipse(19, by - 9 - rear, 1.5, 1.5, 'm');
      g.line(14, by - 9 - rear, 18, by - 9 - rear, 'l', 2, 2);
      g.ellipse(16, by + 3, 1.4, 1.2, 'm');
    }
    d.put(g.part(), 0, 0, BEAR_MATS, 1);
  }
  return d.render({ volume: true });
}

// ---------------------------------------------------------------------------
// Old Rowan of the Low Brake (Thornwild): the heartwood druid uprooted, his glade walking with him

/** Between the mammoth and the Colossus. */
export const ROWAN_CELL = 40;
const ROWAN_FOOT = 38;

const ROWAN_MATS: Mats = {
  // (bark, moss and leaf a step lighter, like the Woken Oak's: darker, he was a pillar near the ground's value)
  r: [0x3a2e22, 0x564636, 0x74624c, 0x927e64], // old bark
  m: [0x34422a, 0x4a5c36, 0x627848, 0x7c925a], // moss
  l: [0x2a3a22, 0x3e522e, 0x56703e, 0x728c52], // fern and sapling leaf
  e: [0x8a6a1c, 0xb08a2a, 0xd0a83c, 0xe8c658], // ember eyes deep in the knots
  // rowan berries: a dark, old red, kept at r <= 90 so the team swap never takes them for team cloth
  // (amber-orange and a step brighter, kept under the team swap's red: dark red, the berries were lost)
  b: [0x5a3e1a, 0x7a5822, 0x9a6c26, 0xb88430],
  d: [0x2a2016, 0x3e3022, 0x54432f, 0x6a5840], // soil
  t: R.team,
};

/**
 * An ancient man-shaped rowan stump: a broad ridged trunk with a face in the bark (a heavy brow, ember
 * eyes, a split mouth over a beard of moss), a crown of thin branches hung with dark berries and team
 * ribbons, moss, ferns and saplings on his shoulders and back, and roots trailing for legs. The walk drags
 * the roots in turn; the attack heaves both branch-arms overhead and slams them into the ground.
 */
function rowanFrame(view: View, act: 'walk' | 'attack', frame: number): Pix {
  const W = ROWAN_CELL;
  const d = new Doll(W, W);
  const F = ROWAN_FOOT;
  const cx = W / 2;
  const side = view === 'side',
    back = view === 'up';
  const bob = act === 'walk' && frame % 2 === 1 ? 1 : 0;
  const step = act === 'walk' ? [0, 1, 0, -1][frame % 4] : 0;
  const slam = act === 'attack' ? Math.min(2, frame) : -1;
  const g = new Grid(W, W);
  // the crown of thin branches first (behind the head), berries and ribbons at their ends
  // (clear of the cell's top row by two: the berries and the overhead slam were cut flat)
  // (spread wide and half as tall as it was: a tall ring of berries read as a gold crown on a pillar, and
  // flattened onto the trunk he was a boulder)
  const tips: [number, number][] = side ? [[cx - 10, 7], [cx - 4, 4], [cx + 3, 5], [cx + 9, 8]] : [[cx - 13, 8], [cx - 7, 4], [cx, 3], [cx + 7, 4], [cx + 13, 8]];
  for (const [x, y] of tips) g.line(cx + (x < cx ? -1 : 1), 11 + bob, x, y + bob, 'r', 1.4, 1);
  for (const [i, [x, y]] of tips.entries()) {
    g.rect(x - 2, y + bob - 1, 4, 4, 'b');
    g.set(x + 2, y + bob + 2, 'b');
    if (i % 2) g.rect(x, y + bob + 1, 1, 3, 't');
  }
  // roots for legs, trailing and dragged in turn
  // (splayed wide of the trunk: tucked under it, he stood on a post)
  const roots = side ? [[-4, -9 - step * 2], [3, 9 + step * 2], [0, 1]] : [[-4, -12 + step], [-1, -5], [2, 5], [4, 12 - step]];
  for (const [x0, x1] of roots) g.line(cx + x0, 29 + bob, cx + x1, F - (Math.abs(x1) > 7 ? 1 : 0), 'r', 3.4, 1.4);
  // the trunk: broad, ridged, a little wider at the foot
  // (broad as a giant: narrower, he read as a thin stump or a pillar in every blind test)
  // (broader still and his shoulders lower: at 7.5 he was a tall brown trunk, a dead tree or a tower, in
  // three more blind tests)
  // (as broad side on: a round trunk is, and the diagonals units stand on show the profile, a pillar at 7.5)
  const hw = side ? 9 : 9.5;
  g.line(cx, 13 + bob, cx, 30 + bob, 'r', hw * 2 - 1, hw * 2 + 3);
  for (const x of side ? [-2, 1] : [-4, -1, 2, 4]) g.line(cx + x, 14 + bob, cx + x + (x > 0 ? 1 : -1), 29 + bob, 'R', 1, 1);
  // moss and ferns over the shoulders (heavier down the back), saplings rising from them
  g.ellipse(cx, 12 + bob, hw + 2, 2, 'm', 1.2, 3);
  if (back) g.ellipse(cx, 19 + bob, hw, 6, 'm', 1.4, 5);
  for (const [x, h] of side ? [[cx - 4, 5]] : [[cx - 6, 6], [cx + 6, 4]]) {
    g.line(x, 11 + bob, x + (x < cx ? -1 : 1), 11 - h + bob, 'r', 1, 1);
    g.ellipse(x + (x < cx ? -1 : 1), 10 - h + bob, 2, 1.6, 'l', 0.8, x);
  }
  g.rect(cx - hw - 2, 12 + bob, 2, 2, 'l');
  if (!side) g.rect(cx + hw, 12 + bob, 2, 2, 'l');
  // the face in the bark
  if (!back) {
    const fx = side ? cx + 1 : cx;
    g.rect(fx - (side ? 1 : 3), 15 + bob, side ? 4 : 6, 1, 'R');
    g.set(fx - (side ? -1 : 2), 16 + bob, 'e');
    if (!side) g.set(fx + 2, 16 + bob, 'e');
    g.rect(fx - (side ? -1 : 1), 19 + bob, side ? 2 : 3, 2, 'k');
    g.ellipse(fx + (side ? 1 : 0), 22.5 + bob, side ? 1.6 : 2, 1.6, 'm', 0.8, 9);
  }
  // berry clusters heavy on both shoulders (at the crown's tips alone they were a gold rim on a stump)
  for (const sd of side ? [-1] : [-1, 1]) {
    const bx = cx + sd * (hw - 1);
    g.rect(bx - 2, 11 + bob, 5, 4, 'b');
    g.rect(bx - 1 + sd, 15 + bob, 3, 2, 'b');
  }
  // team ribbons tied round the trunk
  g.rect(cx - hw, 26 + bob, hw * 2, 1, 't');
  g.set(cx - hw + 1, 27 + bob, 't');
  g.set(cx - hw + 1, 28 + bob, 't');
  // branch-arms: hanging; heaved overhead; slammed into the ground in front, root-fists splayed
  for (const sd of side ? [1] : [-1, 1]) {
    const sx = cx + sd * (hw - 1);
    const [ex, ey] = slam < 0 ? [cx + sd * (hw + 5), 27 + bob] : slam === 0 ? [cx + sd * (hw + 3), 5] : slam === 1 ? [cx + sd * 3, 4] : [cx + sd * (side ? 8 : 4), F - 1];
    g.line(sx, 14 + bob, ex, ey, 'r', 3.2, 2.2);
    g.ellipse(ex, ey, 2.2, 1.8, 'r', 0.8, sd + 2);
    if (slam === 2) for (const k of [-2, 0, 2]) g.set(ex + k, F, 'd');
  }
  d.put(g.part(), 0, 0, ROWAN_MATS, 1);
  return d.render({ volume: true });
}

/** Old Rowan fallen: a mound of turned soil and torn roots, a few berries, a sapling, embers in the heart. */
export function rowanMound(settled: boolean): Pix {
  const W = ROWAN_CELL;
  const d = new Doll(W, W);
  const g = new Grid(W, W);
  const cx = W / 2,
    F = ROWAN_FOOT;
  const h = settled ? 5 : 8;
  g.ellipse(cx, F - h / 2, 13, h / 2 + 1, 'd', 1.4, 4);
  for (const [x0, y0, x1, y1] of [[-10, -2, -15, -5], [-4, -h, -6, -h - 4], [5, -h + 1, 9, -h - 3], [11, -2, 16, -4]]) g.line(cx + x0, F + y0, cx + x1, F + y1, 'r', 2.2, 1);
  g.ellipse(cx - 3, F - h + 1, 4, 1.6, 'm', 0.8, 2);
  g.line(cx + 2, F - h, cx + 3, F - h - 5, 'r', 1, 1);
  g.ellipse(cx + 3, F - h - 6, 1.6, 1.2, 'l');
  for (const [x, y] of [[-7, -3], [8, -2], [1, -h + 1]]) g.set(cx + x, F + y, 'b');
  // smouldering: fire does him double, so the heartwood still glows
  for (const [x, y] of [[-1, -2], [2, -3], [5, -1]]) g.set(cx + x, F + y, 'e');
  d.put(g.part(), 0, 0, ROWAN_MATS, 1);
  return d.render({ volume: true });
}

// ---------------------------------------------------------------------------
// The Colossus of Saint Oswy (Lionguard): a walking bell-tower with a Pyre saint's bones inside

/** Clearly larger than the mammoth: the biggest thing on the field. */
export const COLOSSUS_CELL = 44;
const COLOSSUS_FOOT = 42;

const COLOSSUS_MATS: Mats = {
  // weathered limestone, moss in the joints, the saint's light a muted gold, a bronze bell
  s: [0x4e4a42, 0x6e685c, 0x8e8676, 0xaaa290],
  m: [0x2c3424, 0x3e4a30, 0x55603e, 0x6c7650],
  g: [0x5a4820, 0x7a6230, 0x9a7e42, 0xb49a5a],
  b: [0x3e3020, 0x5e4a30, 0x7e6642, 0x9e8456],
  t: R.team,
  w: R.wood,
};

/**
 * A pale stone bell-tower on two stepped buttresses: coursed masonry with moss in its joints, a lancet
 * window glowing faintly gold where a chest would be, an open belfry with the bell swinging as it walks,
 * a steep roof over it, great stone fists on long arms and team banners hanging from its shoulders.
 * The walk is heavy (a pixel of bob, the bell swaying); the attack heaves a fist high and slams it down.
 */
function colossusFrame(view: View, act: 'walk' | 'attack', frame: number): Pix {
  const W = COLOSSUS_CELL;
  const d = new Doll(W, W);
  const F = COLOSSUS_FOOT;
  const bob = act === 'walk' && frame % 2 === 1 ? 1 : 0;
  const swing = act === 'walk' ? [0, 1, 0, -1][frame % 4] : 0;
  const slam = act === 'attack' ? Math.min(2, frame) : -1;
  const g = new Grid(W, W);
  const side = view === 'side',
    back = view === 'up';
  const cx = W / 2;
  const hw = side ? 6 : 8; // the tower's half-width
  // buttress legs: stepped stone piers, wider at the foot; they step in turn
  const st = act === 'walk' ? [0, 1, 0, -1][frame % 4] : 0;
  for (const [lx, lift] of side ? [[cx - 4 + st * 2, st > 0 ? 1 : 0], [cx + 3 - st * 2, st < 0 ? 1 : 0]] : [[cx - 6, st > 0 ? 1 : 0], [cx + 6, st < 0 ? 1 : 0]]) {
    // (tapered piers splaying to a stepped foot, a joint course at the knee: square pillars made a toy)
    g.line(lx, 30 + bob, lx, F - 6 - lift, 's', 5, 7);
    g.rect(lx - 4, F - 3 - lift, 9, 3, 's');
    g.rect(lx - 3, 35 + bob, 7, 1, 'S');
    g.line(lx - 2, 30 + bob, lx - 3, F - 5 - lift, 'S', 1, 1);
  }
  // the tower body, coursed, with moss in the joints
  g.rect(cx - hw, 12 + bob, hw * 2, 19, 's');
  // coursed in uneven blocks: broken bed joints and staggered head joints (full-width bands every three
  // rows read as a fridge)
  for (let y = 14; y < 31; y += 3)
    for (let x = cx - hw; x < cx + hw; x++) {
      if ((x * 7 + y * 3) % 6) g.set(x, y + bob, 'S');
      if ((x + y * 2) % 5 === 0 && y + 1 < 31) g.set(x, y + 1 + bob, 'S');
    }
  // moss in the joints and down the weather side, and two old cracks (clean, even blocks read as a fridge)
  for (const [x, y] of [[cx - hw + 1, 17], [cx + hw - 2, 20], [cx - 2, 26], [cx + 3, 14], [cx - hw + 2, 29], [cx - hw + 1, 18], [cx - hw + 2, 23], [cx + hw - 3, 28], [cx + 1, 21]]) g.set(x, y + bob, 'm');
  g.line(cx + hw - 3, 13 + bob, cx + hw - 5, 19 + bob, 'S', 1, 1);
  g.line(cx - hw + 3, 24 + bob, cx - hw + 5, 29 + bob, 'S', 1, 1);
  // the saint's window: a pointed lancet, faintly gold (from behind, shuttered dark stone)
  if (!back) {
    const wx = side ? cx + 1 : cx;
    g.rect(wx - 2, 18 + bob, 4, 8, 'k');
    g.rect(wx - 1, 19 + bob, 2, 6, 'g');
    g.set(wx - 1, 17 + bob, 'k');
    g.set(wx, 17 + bob, 'k');
    g.set(wx, 20 + bob, 'G');
  }
  // the belfry: an open arch with the bell inside, swinging; a steep roof over it
  // (a wide round-headed arch, a timber headstock and a bell with a flared lip: a 2px bronze blob in a
  // small slot read as a heart in a robot's face)
  g.rect(cx - hw + 1, 4 + bob, hw * 2 - 2, 8, 's');
  g.rect(cx - 4, 5 + bob, 8, 7, 'k');
  g.set(cx - 4, 5 + bob, 's');
  g.set(cx + 3, 5 + bob, 's');
  if (back) {
    // from behind, timber louvres close the arch and the bell is hidden (the same open belfry front and
    // back, the tower never turned)
    for (let y = 6; y < 12; y += 2) g.rect(cx - 3, y + bob, 6, 1, 'w');
  } else {
    g.rect(cx - 3, 5 + bob, 6, 1, 'w');
    const bx = cx + swing;
    // (the bell in lit gilt bronze, not dark bronze: in brown it read as a figure standing in a window)
    g.rect(bx - 1, 6 + bob, 2, 1, 'g');
    g.rect(bx - 2, 7 + bob, 4, 3, 'g');
    g.rect(bx - 3, 10 + bob, 6, 1, 'g');
    g.set(bx - swing, 11 + bob, 'b');
  }
  for (let y = 0; y < 4; y++) g.rect(cx - 1 - y * 2, y + bob, 2 + y * 4, 1, 'S');
  g.set(cx, -1 + bob, 's');
  // shoulders (their banners go on after the arms, or the arms hid them)
  for (const sd of side ? [-1] : [-1, 1]) g.rect(sd < 0 ? cx - hw - 4 : cx + hw, 12 + bob, 4, 4, 's');
  // arms and fists: hanging at rest; one heaved up over the belfry, then slammed down in front
  // (knuckle grooves and a dark wrist joint: a plain block at the end of the arm merged into the leg piers)
  const fist = (x: number, y: number) => {
    g.rect(x - 2, y - 2, 5, 5, 's');
    g.rect(x - 2, y - 3, 5, 1, 'k');
    g.rect(x - 2, y + 2, 5, 1, 'S');
    for (const kx of [x - 1, x + 1]) g.rect(kx, y - 1, 1, 3, 'S');
  };
  const armX = side ? cx + hw : cx + hw + 3;
  const restY = 27 + bob;
  if (!side) {
    g.line(cx - hw - 2, 14 + bob, cx - hw - 4, restY, 's', 4, 3);
    fist(cx - hw - 4, restY + 2);
  }
  const [fx, fy] = slam < 0 ? [armX + 1, restY + 2] : slam === 0 ? [armX - 2, 3] : slam === 1 ? [armX + 3, 14] : [armX + 4, F - 3];
  g.line(armX - 1, 14 + bob, fx, fy, 's', 4, 3);
  fist(fx, fy);
  // the team banners hanging from the shoulders over the arms, swallow-tailed
  for (const sd of side ? [-1] : [-1, 1]) {
    const bx = sd < 0 ? cx - hw - 4 : cx + hw;
    g.rect(bx, 15 + bob, 4, 9, 't');
    g.rect(bx, 15 + bob, 4, 1, 'w');
    g.set(bx, 24 + bob, 't');
    g.set(bx + 3, 24 + bob, 't');
  }
  d.put(g.part(), 0, 0, COLOSSUS_MATS, 1);
  return d.render({ volume: true });
}

// ---------------------------------------------------------------------------
// The Great Tusker: Tarrag the Mammoth-Wife's war mammoth (Tuskborn)

/** A touch bigger than the troll: the biggest thing that walks. */
export const MAMMOTH_CELL = 36;
const MAMMOTH_FOOT = 34;

const MAMMOTH_MATS: Mats = {
  // shaggy hair in soot and old brown, the skin under it a shade warmer; bone tusks capped in iron
  h: [0x2a2018, 0x3e3024, 0x56442f, 0x6e5a40],
  s: [0x2e2620, 0x443a30, 0x5c4e40, 0x766654],
  n: R.bone,
  i: R.iron,
  w: R.wood,
  t: R.team,
  d: R.hide,
  o: R.orc,
};

/**
 * Shaggy and slow under a fortified timber howdah hung with team hides, a war-drum and two spear points
 * over its rail; long curved tusks capped in iron. The walk heaves (a pixel of bob and sway); the attack
 * sweeps the tusks sideways across the front (it hits everything round its target).
 */
function mammothFrame(view: View, act: 'walk' | 'attack', frame: number): Pix {
  const W = MAMMOTH_CELL;
  const d = new Doll(W, W);
  const F = MAMMOTH_FOOT;
  const bob = act === 'walk' && frame % 2 === 1 ? 1 : 0;
  const sway = act === 'walk' ? [0, 1, 0, -1][frame % 4] : 0;
  const sweep = act === 'attack' ? [-1, 0, 1][Math.min(2, frame)] : 0;
  const g = new Grid(W, W);
  const howdah = (x: number, y: number, w: number) => {
    // a crewman's horned head and a team banner on its pole over a crenellated timber rail, then the box,
    // the hide hangings and the drum (two bare spear poles over a plain box read as a pair of ears)
    const mx = x + (w >> 1);
    g.rect(mx - 1, y - 3, 3, 3, 'o');
    g.set(mx - 2, y - 4, 'n');
    g.set(mx + 2, y - 4, 'n');
    g.line(x + 1, y, x + 1, y - 8, 'w', 1);
    g.rect(x + 2, y - 8, 4, 2, 't');
    g.set(x + 2, y - 6, 't');
    g.set(x + 4, y - 6, 't');
    for (let i = x; i < x + w; i += 3) g.rect(i, y - 1, 2, 1, 'w');
    g.rect(x, y, w, 5, 'w');
    g.rect(x, y, w, 1, 'W');
    for (let i = x + 1; i < x + w; i += 3) g.rect(i, y + 1, 1, 4, 'W');
    g.rect(x - 1, y + 5, w + 2, 3, 't');
    for (let i = x; i < x + w + 1; i += 2) g.set(i, y + 8, 't');
    g.ellipse(x + w - 1, y + 3, 2, 2, 'd');
    g.set(x + w - 1, y + 3, 'n');
  };
  if (view === 'side') {
    const st = act === 'walk' ? [0, 2, 0, -2][frame % 4] : 0;
    // far legs, near legs: thick pillars, stepping in pairs
    g.line(13 - st, 22 + bob, 13 - st, F, 'H', 4, 4);
    g.line(25 + st, 22 + bob, 25 + st, F, 'H', 4, 4);
    g.line(10 + st, 22 + bob, 10 + st, F, 'h', 5, 4);
    g.line(22 - st, 22 + bob, 22 - st, F, 'h', 5, 4);
    // the shaggy barrel, hair hanging ragged below it, a stub of tail
    g.ellipse(17 + sway, 19 + bob, 11, 7, 'h', 1.4, 2);
    for (let x = 8; x < 27; x += 2) g.line(x + sway, 24 + bob, x + sway, 26 + bob + (x % 3), 'h', 1);
    g.line(6 + sway, 18 + bob, 4 + sway, 23 + bob, 'h', 2, 1);
    // the head: a high dome, a small dark eye, the trunk hanging and curling
    const hx = 28 + sway,
      hy = 16 + bob - (sweep < 0 ? 1 : 0);
    g.ellipse(hx, hy, 4.5, 5, 'h', 1, 5);
    g.ellipse(hx - 1, hy - 4, 3.5, 2.5, 'h', 1, 6);
    // a dark ear flap behind the eye parts the head from the barrel (all one shag, the head vanished)
    g.ellipse(hx - 3, hy + 1, 2.4, 3.8, 'd', 1, 7);
    // (a pale brow over a dark eye: an ink eye on dark hide was invisible)
    g.set(hx + 1, hy - 1, 'k');
    g.set(hx, hy - 2, 'n');
    g.set(hx + 1, hy - 2, 'n');
    // the tusk from the mouth, down and forward, curling up, an iron cap at the tip; swung up, level,
    // then low; the trunk hangs over it (drawn after it, the tusk read as a claw on the trunk's end)
    const tx = hx + 1,
      ty = hy + 4;
    // (long and thick enough to curl out past the trunk: at six pixels it hid behind it and the war
    // mammoth read as a brown block with no tusks)
    const mid: [number, number] = [tx + 4, ty + 6 + sweep],
      tip: [number, number] = [tx + 8, ty + 1 + sweep * 2];
    g.line(tx, ty, mid[0], mid[1], 'n', 3, 2.5);
    g.line(mid[0], mid[1], tip[0], tip[1], 'n', 2.5, 1.5);
    g.set(tip[0], tip[1], 'i');
    g.set(tip[0], tip[1] - 1, 'i');
    // (the trunk in the hide's own dark, not the bare-skin grey: grey, it read as another beast's head)
    g.line(hx + 3, hy + 2, hx + 4 + sweep, hy + 11, 'd', 3, 2);
    g.set(hx + 5 + sweep, hy + 11, 'd');
    howdah(10 + sway, 7 + bob, 12);
  } else {
    const cx = W / 2 + sway;
    const back = view === 'up';
    // four pillar legs: the near pair wide and low, the far pair a step in and darker
    const st = act === 'walk' ? [0, 1, 0, -1][frame % 4] : 0;
    g.line(cx - 5, 22 + bob, cx - 5, F - 1, 'H', 4, 4);
    g.line(cx + 5, 22 + bob, cx + 5, F - 1, 'H', 4, 4);
    g.line(cx - 8, 22 + bob, cx - 8, F - (st > 0 ? 1 : 0), 'h', 5, 4);
    g.line(cx + 8, 22 + bob, cx + 8, F - (st < 0 ? 1 : 0), 'h', 5, 4);
    g.ellipse(cx, 19 + bob, 10, 7, 'h', 1.4, 3);
    for (let x = cx - 9; x <= cx + 9; x += 2) g.line(x, 24 + bob, x, 26 + bob + ((x * 3) % 2), 'h', 1);
    if (back) {
      // the rump: a tail and the howdah's back over it
      g.line(cx, 20 + bob, cx, 27 + bob, 'h', 2, 1);
      howdah(cx - 7, 6 + bob, 14);
    } else {
      howdah(cx - 7, 5 + bob, 14);
      // ears like hides either side, the domed head, the trunk down the middle
      // (dark ear flaps round a face and trunk in the lighter bare skin: all in one shag, head-on the beast
      // was a brown wall with two white chevrons)
      g.ellipse(cx - 7, 17 + bob, 3, 4, 'H', 1, 7);
      g.ellipse(cx + 7, 17 + bob, 3, 4, 'H', 1, 8);
      g.ellipse(cx, 17 + bob, 5.5, 5.5, 'h', 1, 9);
      g.ellipse(cx, 13 + bob, 4, 2.5, 'h', 1, 10);
      g.ellipse(cx, 18 + bob, 3, 3.5, 's', 0, 11);
      g.set(cx - 2, 16 + bob, 'k');
      g.set(cx + 2, 16 + bob, 'k');
      g.line(cx, 19 + bob, cx + sweep * 2, 30 + bob, 's', 3, 1.5);
      // the tusks curve out and up either side of the trunk, swept across by the attack
      for (const sd of [-1, 1]) {
        const tx = cx + sd * 3,
          ty = 21 + bob;
        const mid: [number, number] = [cx + sd * 8 + sweep * 3, ty + 5],
          tip: [number, number] = [cx + sd * 10 + sweep * 4, ty + 1];
        g.line(tx, ty, mid[0], mid[1], 'n', 2, 2);
        g.line(mid[0], mid[1], tip[0], tip[1], 'n', 2, 1.5);
        g.set(tip[0], tip[1], 'i');
        g.set(tip[0], tip[1] - 1, 'i');
      }
    }
  }
  d.put(g.part(), 0, 0, MAMMOTH_MATS, 1);
  return d.render({ volume: true });
}

// ---------------------------------------------------------------------------
// Thornwild: the Mossback (siege), a walking stump that hurls stones, and the Woken Oak (treant)

const WOOD_MATS: Mats = {
  // (a step lighter: at the closer zoom the Stoneroot's bulk sat at black, a dark slab with no material)
  r: [0x3a2e22, 0x564636, 0x74624c, 0x927e64], // bark
  m: [0x283220, 0x3a4a2c, 0x50623a, 0x687a4a], // moss
  // (a step lighter, near the map's own broadleaf crowns: darker, the Woken Oak's canopy was a black hole)
  l: [0x2a3a22, 0x3e522e, 0x56703e, 0x728c52], // leaves
  e: [0x8a6a1c, 0xb08a2a, 0xd0a83c, 0xe8c658], // ember eyes in a knot
  // (a lighter stone: mid-grey on bark, the boulder that names the Stoneroot was lost and it read as a crate)
  g: [0x6a6a64, 0x86867e, 0xa4a49a, 0xbebeb4], // stone
  t: R.team,
};

export const STUMP_CELL = 30;

/** The Mossback: a squat stump on root legs, moss on its crown, a boulder hefted in a branch arm. */
function mossbackFrame(view: View, act: 'walk' | 'attack', frame: number, away = false): Pix {
  const W = STUMP_CELL;
  const d = new Doll(W, W);
  const g = new Grid(W, W);
  const cx = 15;
  const bob = act === 'walk' && frame % 2 === 1 ? 1 : 0;
  const swing = act === 'attack' ? Math.min(2, frame) : -1;
  const step = act === 'walk' ? [0, 1, 0, -1][frame % 4] : 0;
  // root legs: three splayed roots each side, stepping
  for (const [side, s] of [
    [-1, step],
    [1, -step],
  ]) {
    g.line(cx + side * 4, 21 + bob, cx + side * 8 + s, 27, 'r', 3, 2);
    g.line(cx + side * 2, 22 + bob, cx + side * 4 - s, 28, 'r', 3, 2);
  }
  // the stump: a wide, ridged trunk, cut flat and mossy on top
  // (bark furrowed unevenly, a ragged snapped crown sprouting twigs, the foot flared into the roots: ridges
  // every third pixel under a flat moss lid read as planks, and the Stoneroot as a crate on legs)
  g.ellipse(cx, 16 + bob, 8, 7, 'r', 0.8, 4);
  g.ellipse(cx, 20 + bob, 9.5, 2.6, 'r', 0.6, 9);
  for (const sd of [-1, 1]) {
    g.line(cx + sd * 6, 11 + bob, cx + sd * 10, 5 + bob, 'r', 1.6, 1);
    g.line(cx + sd * 9, 7 + bob, cx + sd * 12, 6 + bob, 'r', 1, 1);
    g.set(cx + sd * 10, 4 + bob, 'l');
    g.set(cx + sd * 12, 5 + bob, 'l');
  }
  g.ellipse(cx, 10 + bob, 8, 2.5, 'm', 1.8, 6);
  for (const [x, y0, y1, b] of [[cx - 5, 13, 19, -1], [cx - 2, 12, 17, 1], [cx + 2, 14, 21, -1], [cx + 5, 12, 18, 1]]) {
    const ym = Math.round((y0 + y1) / 2);
    g.line(x, y0 + bob, x + b, ym + bob, 'R', 1, 1);
    g.line(x + b, ym + bob, x, y1 + bob, 'R', 1, 1);
  }
  // a knot face, a split mouth (its ember eyes go on after shading, below); from behind, moss
  // creeping down the bark instead
  // (`away`: a profile turned from the camera shows bark and moss, no face)
  const fx = view === 'side' ? cx + 4 : cx;
  const face = view !== 'up' && !away;
  if (face) g.rect(fx - 1, 18 + bob, 3, 1, 'k');
  else for (const [x, y] of [[cx - 4, 12], [cx - 3, 13], [cx + 2, 12], [cx + 3, 14], [cx - 1, 15], [cx + 4, 16]]) g.set(x, y + bob, 'm');
  // a team rag tied round the trunk
  g.rect(cx - 7, 20 + bob, 15, 1, 't');
  // a boulder: lumpy, dark underneath, cracked (a smooth pale ellipse read as a flat cream box, a placeholder,
  // in battle reviews)
  const rock = (x: number, y: number, rx: number, ry: number) => {
    g.ellipse(x, y, rx, ry, 'g', 0.9, 7);
    g.ellipse(x + 0.5, y + ry * 0.55, rx * 0.8, ry * 0.45, 'G');
    g.line(x - 1, y - ry + 1, x + 1, y, 'G', 1, 1);
    g.set(Math.round(x + 1), Math.round(y + 1), 'G');
  };
  // stones gripped in the roots at its feet
  for (const x of [cx - 6, cx + 5]) g.ellipse(x, 25 + bob, 1.8, 1.4, 'g');
  if (view === 'side') {
    // in profile, the branch arm and its boulder: resting at the side, raised high, then flung forward
    const arm =
      swing < 0 ? [cx + 8, 14, cx + 11, 10] : swing === 0 ? [cx + 8, 12, cx + 8, 2] : swing === 1 ? [cx + 8, 12, cx + 12, 4] : [cx + 8, 13, cx + 14, 12];
    g.line(arm[0], arm[1] + bob, arm[2], arm[3] + bob, 'r', 3, 2);
    if (swing < 2) rock(arm[2], arm[3] - 2 + bob, 4, 3.4);
  } else {
    // head-on and from behind, the boulder borne overhead in two root-arms, heaved up, then gone and
    // the arms flung out (one arm at the side made every facing the same stump)
    // (borne no higher than the boulder's own height below the cell's top: raised to row 2 it was cut flat)
    const hand = swing < 0 ? 7 : swing === 0 ? 5 : swing === 1 ? 6 : 14;
    const reach = swing === 2 ? 9 : 4;
    // (from behind the boulder rides off-centre on the arm toward its throw, over a mossy shoulder line:
    // the back was the front with its eyes taken out)
    const bx = view === 'up' ? 2 : 0;
    for (const sd of [-1, 1]) g.line(cx + sd * 6, 14 + bob, cx + sd * reach + bx, hand + bob, 'r', 2.6, 2);
    if (swing < 1) rock(cx + bx, hand - 3 + bob, 5, 3.6);
    if (view === 'up') g.line(cx - 7, 11 + bob, cx + 7, 11 + bob, 'm', 2, 1);
  }
  d.put(g.part(), 0, 0, WOOD_MATS, 1);
  const out = d.render({ volume: true });
  // the ember eyes after shading: in profile they sit on the shaded right flank, and the volume ramp
  // put them out (the face showed only on the mirrored, west-facing frames)
  if (face)
    // (narrow ember slits deep in the knots: round yellow eyes tipped into cartoon)
    for (const x of view === 'side' ? [fx - 2, fx + 2] : [fx - 3, fx + 2]) {
      out.rect(x, 15 + bob, 2, 1, WOOD_MATS.e[1]);
      out.set(x, 15 + bob, WOOD_MATS.e[2]);
    }
  return out;
}

export const OAK_CELL = 32;

/** The Woken Oak: a walking tree with a leafy crown, branch arms, a knot face and root feet. */
function oakFrame(view: View, act: 'walk' | 'attack', frame: number): Pix {
  const W = OAK_CELL;
  const d = new Doll(W, W);
  const cx = 16;
  const bob = act === 'walk' && frame % 2 === 1 ? 1 : 0;
  const swing = act === 'attack' ? Math.min(2, frame) : -1;
  const step = act === 'walk' ? [0, 1, 0, -1][frame % 4] : 0;
  const body = new Grid(W, W);
  // roots for feet
  body.line(cx - 2, 24 + bob, cx - 6 + step, 30, 'r', 3, 2);
  body.line(cx + 2, 24 + bob, cx + 6 - step, 30, 'r', 3, 2);
  // the trunk, ridged
  body.line(cx, 12 + bob, cx, 25 + bob, 'r', 6, 7);
  for (const x of [cx - 2, cx + 1]) body.line(x, 14 + bob, x, 24 + bob, 'R', 1, 1);
  if (view !== 'up') {
    body.set(cx - 2, 17 + bob, 'e');
    body.set(cx + 1, 17 + bob, 'e');
    body.rect(cx - 1, 20 + bob, 2, 2, 'k');
  }
  body.rect(cx - 3, 22 + bob, 7, 1, 't');
  d.put(body.part(), 0, 0, WOOD_MATS, 1);
  // branch arms: hanging, then raised and swept down as a club
  const arms = new Grid(W, W);
  const reach = swing < 0 ? 0 : swing === 0 ? -6 : swing === 1 ? -2 : 4;
  arms.line(cx - 3, 15 + bob, cx - 9, 20 + bob + reach * 0.3, 'r', 2.4, 1.6);
  arms.line(cx + 3, 15 + bob, cx + 9, 20 + bob + reach, 'r', 2.4, 1.6);
  arms.ellipse(cx - 9, 20 + bob, 2.4, 2, 'l');
  arms.ellipse(cx + 9, 20 + bob + reach, 2.4, 2, 'l');
  d.put(arms.part(), 0, 0, WOOD_MATS, view === 'up' ? 0.5 : 2);
  // the crown: three leaf masses over the trunk
  const crown = new Grid(W, W);
  crown.ellipse(cx, 7 + bob, 9, 5.5, 'l', 1.4, 3);
  crown.ellipse(cx - 6, 10 + bob, 5, 4, 'l', 1.2, 5);
  crown.ellipse(cx + 6, 10 + bob, 5, 4, 'l', 1.2, 7);
  d.put(crown.part(), 0, 0, WOOD_MATS, 3);
  return d.render({ volume: true });
}

/** A Thornwild creature frame: the Mossback (siege) or the Woken Oak (treant). */
export function woodFrame(kind: 'mossback' | 'oak', view: View, act: 'walk' | 'attack', frame: number, away = false): Pix {
  return kind === 'mossback' ? mossbackFrame(view, act, frame, away) : oakFrame(view, act, frame);
}
