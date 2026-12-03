/**
 * The Brotherhood of the Gnash's haulers (src/core/Gnash.ts), on the tribute wagon's sheet (wagon.ts: 32×32, 8 facings ×
 * idle, walk, attack, die):
 * - the **Hogvester**: a bristled war boar dragging a riveted iron sledge heaped with green Bitterium;
 * - the **Mobile Construction Yak**: a shaggy yak hauling a cart with the Construction Yurt folded on it, felt and poles.
 */
import { Pix } from './Pix';
import { flipX, teamed, tint } from './mw';
import type { FrameSet, MWFrames } from './mwUnits';

const INK = 0x171717;
// hides, dark → light (kept off the pack red: a redder brown turns team colour)
const BOAR = [0x2a2420, 0x3e3530, 0x564a40, 0x6e6052];
const YAK = [0x2c2218, 0x46362a, 0x5e4a38, 0x7a6450];
const TUSK = 0xe0d4b4;
const IRON = [0x26272a, 0x44474c, 0x62666c, 0x8a8e94];
const RUST = 0x7a4a2a;
const W = [0x4a3624, 0x6a4e36, 0x8a6a48, 0xa08058];
// Bitterium: sickly green, the one saturation the Gnash are allowed (docs/ART-DIRECTION.md: magic)
const XTAL = [0x1e3a14, 0x3e7a22, 0x6ab030, 0xb8f070];
const FELT = [0x6a6050, 0x8a7e68, 0xa89a80];
const TK = [0xff00f1, 0xff00f2, 0xff00f3, 0xff00f4];

const SETS: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];
const DIR8: ('down' | 'up' | 'right' | 'left')[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];

type Kind = 'hog' | 'yak';

function inked(fn: (q: Pix) => void): Pix {
  const q = new Pix(32, 32);
  fn(q);
  q.outline(INK);
  return q;
}

/** The load seen from the side, over the sledge or cart bed at (x, y). */
function loadSide(q: Pix, kind: Kind, x: number, y: number, step: number) {
  if (kind === 'hog') {
    // jagged shards heaped in the hopper, a lit face on each
    for (const [sx, h, lean] of [[x + 1, 5, 0], [x + 4, 7, 1], [x + 7, 6, -1], [x + 10, 4, 0]] as const)
      for (let i = 0; i < h; i++) {
        const w = Math.max(0, Math.floor((h - i) / 2));
        const cx = sx + (i > h / 2 ? lean : 0);
        q.rect(cx - w, y - i, w * 2 + 1, 1, (px) => (px < cx ? XTAL[3] : px === cx ? XTAL[2] : XTAL[1]));
      }
    if (step % 2) q.set(x + 4, y - 6, 0xe8ffc0);
  } else {
    // the folded yurt: a felt bundle, roof poles poking out, the team cloth over it
    q.ellipse(x + 6, y - 3, 7, 4, (px, py) => (py < y - 4 ? FELT[2] : px < x + 3 ? FELT[0] : FELT[1]));
    q.rect(x, y - 3, 13, 1, FELT[0]);
    q.rect(x + 1, y - 7, 10, 2, (px) => TK[px < x + 5 ? 3 : 2]);
    q.line(x - 2, y - 8, x + 3, y - 5, W[3]);
    q.line(x + 13, y - 9, x + 9, y - 5, W[3]);
  }
}

/** Facing right: the load behind, the beast ahead. */
function side(kind: Kind, step: number): Pix {
  const p = new Pix(32, 32);
  const hide = kind === 'hog' ? BOAR : YAK;
  // the bed: an iron hopper on runners (the Hogvester), a timber cart (the Yak)
  p.blit(
    inked((q) => {
      if (kind === 'hog') {
        q.rect(2, 18, 15, 6, (x, y) => (y === 18 ? IRON[3] : x === 2 ? IRON[1] : y > 22 ? IRON[1] : IRON[2]));
        for (let x = 4; x < 16; x += 4) q.set(x, 20, IRON[0]);
        q.set(9, 22, RUST);
        q.rect(1, 25, 17, 1, IRON[1]);
        q.set(17, 24, IRON[1]);
        q.set(1, 24, IRON[1]);
      } else {
        q.rect(3, 18, 13, 4, (x, y) => (y === 18 ? W[3] : x === 3 ? W[1] : W[2]));
        q.rect(3, 21, 13, 1, W[0]);
      }
      loadSide(q, kind, 3, 17, step);
    }),
    0,
    0,
  );
  if (kind === 'yak')
    p.blit(
      inked((q) => {
        q.ellipse(9, 24, 4, 4, W[1]);
        q.ellipse(9, 24, 2, 2, W[3]);
        const a = step * 0.8;
        q.line(Math.round(9 + Math.cos(a) * 3), Math.round(24 + Math.sin(a) * 3), Math.round(9 - Math.cos(a) * 3), Math.round(24 - Math.sin(a) * 3), W[0]);
      }),
      0,
      0,
    );
  // the traces to the harness
  p.blit(inked((q) => q.rect(16, 20, 4, 1, kind === 'hog' ? IRON[2] : W[1])), 0, 0);
  // the beast
  p.blit(
    inked((q) => {
      const sw = [0, 1, 0, -1][step % 4];
      const big = kind === 'yak' ? 1 : 0;
      for (const [lx, ph] of [
        [19, 1],
        [21, -1],
        [25, -1],
        [27, 1],
      ])
        q.rect(lx + sw * ph, 23, 2, 5, hide[0]);
      q.ellipse(23, 20 - big, 6 + big, 4 + big, (x, y) => (y < 18 - big ? hide[3] : y < 21 ? hide[2] : hide[1]));
      if (kind === 'hog') {
        // a bristled ridge along the back, a long snout low to the ground
        for (let x = 18; x < 28; x += 2) q.set(x, 16, hide[0]);
        q.rect(28, 19, 4, 3, (x, y) => (y < 20 ? hide[3] : hide[2]));
        q.set(31, 21, hide[0]);
        q.set(28, 18, INK);
      } else {
        // the shaggy skirt of hair to the knees, a low heavy head
        q.rect(17, 22, 13, 2, hide[1]);
        for (let x = 17; x < 30; x += 2) q.set(x, 24, hide[1]);
        q.rect(28, 18, 4, 5, (x, y) => (y < 20 ? hide[3] : hide[2]));
        q.set(29, 19, INK);
      }
    }),
    0,
    0,
  );
  if (kind === 'hog') {
    p.set(30, 20, TUSK);
    p.set(31, 19, TUSK);
    // the harness ring and a team rag tied to it
    p.set(26, 17, TK[2]);
    p.set(26, 18, TK[3]);
  } else {
    p.set(29, 16, TUSK);
    p.set(30, 15, TUSK);
    p.set(31, 15, TUSK);
    p.rect(25, 15, 1, 6, W[3]);
  }
  return p;
}

/** Toward the viewer: the beast's face in front, the load behind. */
function down(kind: Kind, step: number): Pix {
  const p = new Pix(32, 32);
  const hide = kind === 'hog' ? BOAR : YAK;
  p.blit(
    inked((q) => {
      if (kind === 'hog') {
        q.rect(7, 9, 18, 8, (x, y) => (y === 9 ? IRON[3] : y > 14 ? IRON[1] : IRON[2]));
        q.set(10, 12, IRON[0]);
        q.set(21, 12, IRON[0]);
        for (const [x, h] of [[10, 5], [14, 7], [18, 6], [22, 4]] as const)
          for (let i = 0; i < h; i++) {
            const w = Math.max(0, Math.floor((h - i) / 2));
            q.rect(x - w, 9 - i, w * 2 + 1, 1, (px) => (px < x ? XTAL[3] : px === x ? XTAL[2] : XTAL[1]));
          }
      } else {
        q.rect(8, 10, 16, 6, (x, y) => (y === 10 ? W[3] : W[2]));
        q.ellipse(16, 7, 8, 4, (x, y) => (y < 6 ? FELT[2] : FELT[1]));
        q.rect(10, 4, 12, 2, (x) => TK[x < 16 ? 3 : 2]);
        q.line(6, 2, 10, 6, W[3]);
        q.line(26, 2, 22, 6, W[3]);
      }
      q.rect(6, 12, 2, 6, kind === 'hog' ? IRON[1] : W[1]);
      q.rect(24, 12, 2, 6, kind === 'hog' ? IRON[1] : W[1]);
    }),
    0,
    0,
  );
  p.blit(
    inked((q) => {
      const sw = [0, 1, 0, -1][step % 4];
      q.rect(12, 25 + Math.max(0, sw), 2, 4, hide[0]);
      q.rect(18, 25 + Math.max(0, -sw), 2, 4, hide[0]);
      q.ellipse(16, 20, 5 + (kind === 'yak' ? 1 : 0), 5, (x, y) => (y < 18 ? hide[3] : hide[2]));
      q.rect(13, 21, 6, 6, (x, y) => (y < 23 ? hide[3] : hide[2]));
      q.set(14, 22, INK);
      q.set(17, 22, INK);
      if (kind === 'hog') q.rect(14, 25, 4, 2, hide[1]);
      else for (let x = 11; x < 22; x += 2) q.set(x, 25, hide[1]);
    }),
    0,
    0,
  );
  if (kind === 'hog') {
    p.set(13, 25, TUSK);
    p.set(12, 24, TUSK);
    p.set(18, 25, TUSK);
    p.set(19, 24, TUSK);
  } else {
    p.set(11, 19, TUSK);
    p.set(10, 18, TUSK);
    p.set(20, 19, TUSK);
    p.set(21, 18, TUSK);
  }
  p.rect(9, 18, 14, 1, kind === 'hog' ? IRON[3] : W[3]);
  return p;
}

/** Away from the viewer: the load's tail in front, the beast's back beyond it. */
function up(kind: Kind, step: number): Pix {
  const p = new Pix(32, 32);
  const hide = kind === 'hog' ? BOAR : YAK;
  p.blit(
    inked((q) => {
      const sw = [0, 1, 0, -1][step % 4];
      q.ellipse(16, 9, 5, 5, (x, y) => (y < 8 ? hide[3] : hide[2]));
      if (kind === 'hog') for (let y = 5; y < 13; y += 2) q.set(16, y, hide[0]);
      q.rect(13, 12 + Math.max(0, sw), 2, 3, hide[0]);
      q.rect(17, 12 + Math.max(0, -sw), 2, 3, hide[0]);
    }),
    0,
    0,
  );
  if (kind === 'yak') {
    p.set(11, 5, TUSK);
    p.set(21, 5, TUSK);
  }
  p.blit(
    inked((q) => {
      if (kind === 'hog') {
        q.rect(7, 16, 18, 10, (x, y) => (y > 23 ? IRON[1] : y === 16 ? IRON[3] : IRON[2]));
        for (let x = 9; x < 24; x += 4) q.set(x, 21, IRON[0]);
        for (const [x, h] of [[10, 5], [14, 6], [18, 7], [22, 4]] as const)
          for (let i = 0; i < h; i++) {
            const w = Math.max(0, Math.floor((h - i) / 2));
            q.rect(x - w, 17 - i, w * 2 + 1, 1, (px) => (px < x ? XTAL[3] : px === x ? XTAL[2] : XTAL[1]));
          }
      } else {
        q.rect(8, 17, 16, 8, (x, y) => (y > 22 ? W[1] : W[2]));
        q.ellipse(16, 15, 8, 4, (x, y) => (y < 14 ? FELT[2] : FELT[1]));
        q.rect(10, 12, 12, 2, (x) => TK[x < 16 ? 3 : 2]);
        q.rect(6, 19, 2, 8, W[1]);
        q.rect(24, 19, 2, 8, W[1]);
      }
    }),
    0,
    0,
  );
  return p;
}

function frames(kind: Kind, team: number): MWFrames {
  const draw = (view: 'side' | 'down' | 'up', step: number) => (view === 'side' ? side(kind, step) : view === 'down' ? down(kind, step) : up(kind, step));
  const out: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const view = D === 'left' || D === 'right' ? 'side' : D;
    const fx = (p: Pix) => teamed(D === 'left' ? flipX(p) : p, team);
    const row: Pix[] = [];
    for (const s of SETS)
      for (let i = 0; i < s.n; i++) {
        if (s.action === 'walk') row.push(fx(draw(view, i)));
        // (the Hogvester's "attack" is its work at the field: the load glints as it fills)
        else if (s.action === 'attack') row.push(fx(draw(view, i & 1 ? 1 : 0)));
        else if (s.action === 'die') row.push(tint(fx(draw(view, 0)), i === 0 ? 0.85 : i === 1 ? 0.6 : 0.4));
        else row.push(fx(draw(view, 0)));
      }
    out.push(row);
  }
  return { frames: out, w: 32, h: 32, ax: 16, ay: 28, sets: SETS.map((s) => ({ ...s })) };
}

export const hogvesterFrames = (team: number) => frames('hog', team);
export const yakFrames = (team: number) => frames('yak', team);
