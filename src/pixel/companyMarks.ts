/**
 * The Company of Zeroes' small marks (docs/factions/ART-BIBLE.md §6), cut once into one atlas for
 * render/CompanyView.ts: the rank bars and the captain's small coin (the HUD keeps the gilt badge), the squad-state marks (cover, suppressed,
 * pinned, the white flag of a retreat, a refill's glint), the stake with its pennant in every pose (run up,
 * flying, lowered, limp), the observation post's spyglass, the petard on its plank, a barrage shell and the
 * Second Bridge Company's drum. Team cloth is the placeholder ramp (TEAM_KEY), which the batch's shader swaps
 * for the side's own; nothing else here is team coloured.
 */
import { Pix } from './Pix';
import { TEAM_KEY } from './palette';

const INK = 0x1a120e;
/** The bible's coin ramp: the sigil, chevrons, Renown. */
export const COIN = [0x6e4c10, 0x9a7020, 0xc49a38, 0xe0c060];
const LEATHER = [0x20140c, 0x342214, 0x4c321e];
/**
 * The cover shield's green-grey: the drab ramp lifted, and kept under the grade's green band (saturation under
 * 0.12): at the drab's own #667050 the grade's pull on greens took it to near-black over the grass.
 */
const DRAB = [0x50564a, 0x787f70, 0xa2aa98, 0xc6ccbc];
const STEEL = [0x2e3438, 0x464e54, 0x646c72, 0x8a9296];
/** The marks' steel, two steps up: a kettle hat that holds against moonlit grass. */
const STEEL_HI = [0x646c72, 0x8a9296, 0xb8c0c4];
const MADDER = [0x2e1a16, 0x48281e, 0x5a3e2e, 0x745240];
const WOOD = [0x1e150e, 0x302216, 0x463220, 0x5e462c, 0x7a5c3a];
const BONE = [0x8e8676, 0xb4ac98, 0xd8d0bc, 0xece6d4];
const STONE = [0x3a3632, 0x56504a, 0x726a62, 0x8c847a];
const BRONZE = [0x4a3418, 0x6e5228, 0x94743a, 0xb89452];
const FUSE = [0x8a5a20, 0xe0a040, 0xffd870];
const T = TEAM_KEY;

/** Atlas size, and a cell: x, y, w, h in atlas pixels. */
export const ATLAS_W = 128,
  ATLAS_H = 96;
export type Cell = readonly [number, number, number, number];
const c16 = (i: number, row: number): Cell => [(i % 8) * 16, row * 16, 16, 16];

export const MARK = {
  /** Over the head: one to three short bronze bars (index 1..3), the captain's small coin (4). */
  rank: [c16(0, 0), c16(0, 0), c16(1, 0), c16(2, 0), c16(3, 0)] as Cell[],
  cover: c16(4, 0),
  suppressed: c16(5, 0),
  pinned: c16(6, 0),
  /** The white flag over a squad running home, two flaps. */
  retreat: [c16(7, 0), c16(0, 1)] as Cell[],
  /** A man bought back: four frames of a gold glint. */
  spark: [c16(1, 1), c16(2, 1), c16(3, 1), c16(4, 1)] as Cell[],
  /** An observation post over a stake: a brass spyglass, glinting on the second frame. */
  spyglass: [c16(5, 1), c16(6, 1)] as Cell[],
  shell: c16(7, 1),
  /** The Second Bridge Company's drum, sticks up and down. */
  drum: [c16(0, 2), c16(1, 2)] as Cell[],
  /** A petard on its plank, the fuse burning down over four frames. */
  petard: [c16(2, 2), c16(3, 2), c16(4, 2), c16(5, 2)] as Cell[],
};

/** Stake cells, 16×24 below the marks: drop 0, 3, 6, 9, 12 px flying (flaps A and B), then limp at 0, 4, 8, 12. */
export const STAKE_W = 16,
  STAKE_H = 24;
const stakeCell = (i: number): Cell => [(i % 8) * STAKE_W, 48 + Math.floor(i / 8) * STAKE_H, STAKE_W, STAKE_H];
export const STAKE_DROPS = [0, 3, 6, 9, 12];
export const STAKE = {
  fly: (drop: number, flap: number) => stakeCell(Math.min(4, Math.round(drop / 3)) * 2 + (flap & 1)),
  limp: (drop: number) => stakeCell(10 + Math.min(3, Math.round(drop / 4))),
};

/** Draw on a fresh cell-sized Pix, ink it, and place it bottom-centred in its cell. */
function put(atlas: Pix, cell: Cell, w: number, h: number, draw: (p: Pix) => void, ink = true) {
  const p = new Pix(w + 2, h + 2);
  p.ox = p.oy = 1;
  draw(p);
  p.ox = p.oy = 0;
  if (ink) p.outline(INK);
  atlas.blit(p, cell[0] + Math.floor((cell[2] - p.w) / 2), cell[1] + cell[3] - p.h);
}

/** The gilt ramp's lit edge: a chevron's top, the coin's upper rim (pale enough to hold through the night grade). */
const GILT = 0xf8e8a8;

/**
 * A stripe badge: `rank` bare gilt chevrons, inked apart (on a leather patch the gaps went brown and the stack
 * read as one striped block at 1×). Each is two rows, a lit top over a gold body, stacked three rows apart: one
 * ink row parts them, and the badge's height counts its rank. 9 wide, 3·rank + 1 tall.
 */
function chevrons(p: Pix, rank: number) {
  for (let i = 0; i < rank; i++)
    for (let x = 0; x < 9; x++) {
      const d = Math.abs(x - 4),
        y = i * 3 + ((d + 1) >> 1);
      // lit along the top and the left arm, a step down on the right
      p.set(x, y, x <= 4 ? GILT : COIN[3]);
      p.set(x, y + 1, x < 4 ? COIN[3] : COIN[2]);
    }
}

/**
 * The rank over a lead's head, always on, so quiet: `rank` short bars of dull bronze, inked apart, no wider than his
 * head and two rows a rank. (The gilt chevrons there, 9 wide, were the loudest thing on the field: two veteran
 * leads side by side made a wall of gold.) 5 wide, 2·rank − 1 tall.
 */
function bars(p: Pix, rank: number) {
  for (let i = 0; i < rank; i++) for (let x = 0; x < 5; x++) p.set(x, i * 2, x === 0 ? BRONZE[3] : BRONZE[2]);
}

/** The captain's standing over the head: a small dull coin. 5×5. */
function smallCoin(p: Pix) {
  p.ellipse(2.5, 2.5, 2.5, 2.5, (x, y, nx, ny) => (nx + ny < -0.4 ? BRONZE[3] : BRONZE[2]));
  p.set(2, 2, BRONZE[0]);
}

/** The captain's gold coin, struck with the company's zero. 9×9. */
function coin(p: Pix) {
  p.ellipse(4.5, 4.5, 4.5, 4.5, (x, y, nx, ny) => (nx * nx + ny * ny > 0.62 ? (nx + ny < -0.3 ? GILT : COIN[1]) : nx + ny < -0.5 ? GILT : COIN[3]));
  // the zero: an oval ring sunk into the face
  for (const [x, y] of [[4, 2], [3, 3], [5, 3], [3, 4], [5, 4], [3, 5], [5, 5], [4, 6]]) p.set(x, y, COIN[1]);
}

const KEY = (m: Record<string, number>) => m;
/** Tracers: a hot head, a gold body, an amber tail (bright and warm, which the night grade keeps as a glow). */
const SHOT = KEY({ o: 0xfff8e0, '=': FUSE[2], '-': FUSE[1] });

/**
 * In cover: a small heater shield, flat-topped and square-shouldered, its face a mid drab under a lit rim. 7×7.
 * (Round-topped, tapering, and filled with the ramp's palest steps, it was a white map pin stuck over the squad.)
 */
function cover(p: Pix) {
  p.stamp(0, 0, ['LLLLLLL', 'LmmmmmD', 'LmmmmmD', 'LmmmmmD', '.mmmmD.', '..mmD..', '...D...'], KEY({ L: DRAB[2], m: DRAB[1], D: DRAB[0] }));
  // the boss
  p.set(3, 2, DRAB[3]);
  p.set(4, 3, DRAB[0]);
}

/** Heads down: a man's eyes under a kettle hat ducked low, two tracers flying over it. 13×8. */
function suppressed(p: Pix) {
  p.stamp(0, 0, ['o===--', '', '......o===--'], SHOT);
  p.stamp(1, 4, ['...LLLH....', '..LHHHHHD..', 'LHHHHHHHHHD', '..SeSSeS...'], KEY({ L: STEEL_HI[2], H: STEEL_HI[1], D: STEEL_HI[0], S: 0xc09070, e: INK }));
}

/** Pinned flat: a man face down under three tracers, his coat in madder. 13×7. */
function pinned(p: Pix) {
  p.stamp(0, 0, ['o==--...o==--', '', '..o==--'], SHOT);
  p.stamp(0, 4, ['.LH..........', 'LHHMMMMMMMM..', '.SSCCCCCCCCBB'], KEY({ L: STEEL_HI[2], H: STEEL_HI[1], S: 0xa8785a, M: MADDER[3], C: MADDER[2], B: LEATHER[2] }));
}

/** The white flag on a short pole, flapping. 9×13. */
function flag(p: Pix, flap: number) {
  for (let y = 1; y < 13; y++) p.set(1, y, y < 2 ? WOOD[4] : WOOD[3]);
  p.set(1, 0, BONE[3]);
  const rows = flap ? ['CCCCCCc', 'CCCCCcc', 'cCCCCCc', 'ccCCCcs', '.ssss..'] : ['CCCCCc.', 'CCCCCCc', 'CCCCCCc', 'cCCCcss', 'ccss...'];
  p.stamp(2, 1, rows, KEY({ C: BONE[2], c: BONE[1], s: BONE[0] }));
  p.set(2, 1, BONE[3]);
  p.set(3, 1, BONE[3]);
}

/** A gold glint, grown and gone over four frames. 7×7. */
function spark(p: Pix, f: number) {
  const W = 0xf4ecc4;
  if (f === 0) {
    p.set(3, 3, W);
    p.set(3, 2, COIN[3]);
    p.set(3, 4, COIN[3]);
  } else if (f === 1 || f === 2) {
    const r = f === 1 ? 2 : 3;
    for (let i = 1; i <= r; i++) {
      const c = i === r ? COIN[2] : COIN[3];
      p.set(3 - i, 3, c);
      p.set(3 + i, 3, c);
      p.set(3, 3 - i, c);
      p.set(3, 3 + i, c);
    }
    if (f === 2) for (const [x, y] of [[2, 2], [4, 2], [2, 4], [4, 4]]) p.set(x, y, COIN[2]);
    p.set(3, 3, W);
  } else {
    p.set(2, 3, COIN[1]);
    p.set(4, 3, COIN[1]);
    p.set(3, 2, COIN[1]);
    p.set(3, 4, COIN[1]);
    p.set(3, 3, COIN[2]);
  }
}

/** A brass spyglass, drawn out, the big lens to the right. 11×5. */
function spyglass(p: Pix, glint: boolean) {
  p.stamp(0, 0, ['......BBBLL', '.bbbBBBBBBL', 'dbbbBBBBBBL', '.dddDDDDDDL', '......DDD..'], KEY({ b: BRONZE[2], B: BRONZE[3], d: BRONZE[0], D: BRONZE[1], L: STEEL[3] }));
  if (glint) {
    p.set(10, 1, 0xf4ecc4);
    p.set(10, 0, COIN[3]);
  }
}

/** A round shot, dark iron, lit on its upper left, its fuse sparking. 5×5. */
function shell(p: Pix) {
  p.stamp(0, 0, ['.LII.', 'LIIID', 'IIIDD', 'IIDDD', '.DDD.'], KEY({ L: STEEL[2], I: STEEL[1], D: STEEL[0] }));
  p.set(4, 0, FUSE[2]);
}

/** A side drum, sticks up or down. 11×10. */
function drum(p: Pix, f: number) {
  const sticks = f ? ['.w.......w.', '..w.....w..', '...w...w...'] : ['...........', 'ww.......ww', '..ww...ww..'];
  p.stamp(0, 0, sticks, KEY({ w: WOOD[4] }));
  p.stamp(1, 3, ['.HHHHHHH.', 'HhhhhhhhH', 'OOOOOOOOO', 'MMxMMMxMM', 'MxMMMxMMM', 'OOOOOOOOO', '.ddddddd.'], KEY({ H: BONE[2], h: BONE[1], O: COIN[1], M: MADDER[3], x: MADDER[1], d: MADDER[0] }));
}

/** A petard: a bronze bell, mouth down on its plank, the fuse burning down. 13×11. */
function petard(p: Pix, f: number) {
  // the plank
  p.stamp(0, 9, ['WWWWWWWWWWWWW', 'wwwwwwwwwwwww'], KEY({ W: WOOD[4], w: WOOD[2] }));
  // the bell, lit on its upper left
  p.stamp(3, 3, ['..LBB..', '.LBBBD.', '.BBBBD.', 'LBBBBBD', 'LBBBBDD', 'DDDDDDD'], KEY({ L: BRONZE[3], B: BRONZE[2], D: BRONZE[1] }));
  p.set(6, 2, BRONZE[1]);
  // the fuse, shorter each frame, a spark at its end
  const fuse: [number, number][] = [[6, 1], [7, 0], [8, 0], [9, 1], [10, 1], [11, 0]];
  const n = fuse.length - f * 1.5;
  for (let i = 0; i < Math.floor(n); i++) p.set(fuse[i][0], fuse[i][1], STONE[1]);
  const tip = fuse[Math.max(0, Math.floor(n) - 1)];
  p.set(tip[0], tip[1], FUSE[2]);
  p.set(tip[0] + 1, tip[1], FUSE[1]);
}

/** The stake's pole, its finial and the ring of stones it stands in (16×24, foot at row 22). */
function pole(p: Pix) {
  // stones: a lumpy ring, each a lit top and a shaded foot, gaps between
  for (const [x, w] of [[2, 3], [6, 2], [10, 3], [13, 2]] as const) {
    p.rect(x, 21, w, 1, STONE[2]);
    p.rect(x, 22, w, 1, STONE[1]);
    p.set(x, 21, STONE[3]);
  }
  p.rect(4, 20, 2, 1, STONE[1]);
  p.rect(10, 20, 3, 1, STONE[1]);
  // the pole: two pixels, lit left
  for (let y = 2; y < 22; y++) {
    p.set(7, y, WOOD[4]);
    p.set(8, y, WOOD[2]);
  }
  p.set(7, 1, BRONZE[3]);
  p.set(8, 1, BRONZE[2]);
  p.set(7, 0, COIN[3]);
}

/** The pennant flying from the pole at `top`: a team swallowtail with the coin sigil by the hoist. */
function pennant(p: Pix, top: number, flap: number) {
  const rows = flap ? ['TTTTTT.', 'TTTTTTT', 'TTTT...', 'TTTTTT.', 'TTTTTTT'] : ['TTTTTTT', 'TTTTTT.', 'TTTT...', 'TTTTTTT', 'TTTTTT.'];
  rows.forEach((r, j) => {
    for (let i = 0; i < r.length; i++) {
      if (r[i] !== 'T') continue;
      // lit along its top, a fold in shade a third of the way out, the fly a step darker
      const fold = i === (flap ? 4 : 3);
      p.set(9 + i, top + j, T[j === 0 ? 4 : fold ? 1 : j >= 3 ? 2 : 3]);
    }
  });
  p.set(10, top + 1, COIN[3]);
  p.set(11, top + 1, COIN[2]);
  p.set(10, top + 2, COIN[2]);
  p.set(11, top + 2, COIN[1]);
}

/** The pennant hanging limp down the pole: a foe has hold of the stake. */
function limp(p: Pix, top: number) {
  const rows = ['TTT', 'TTT', 'TTT', 'TT.', 'TT.', 'T..', 'T..'];
  rows.forEach((r, j) => {
    for (let i = 0; i < r.length; i++) if (r[i] === 'T') p.set(9 + i, top + j, T[i === 0 ? 3 : j > 3 ? 1 : 2]);
  });
  p.set(9, top + 1, COIN[2]);
}

let atlasPix: Pix | null = null;
/** The whole atlas, team cloth left as the placeholder ramp. */
export function markAtlas(): Pix {
  if (atlasPix) return atlasPix;
  const a = new Pix(ATLAS_W, ATLAS_H);
  for (let r = 1; r <= 3; r++) put(a, MARK.rank[r], 5, 2 * r - 1, (p) => bars(p, r));
  put(a, MARK.rank[4], 5, 5, smallCoin);
  put(a, MARK.cover, 7, 7, cover);
  put(a, MARK.suppressed, 13, 8, suppressed);
  put(a, MARK.pinned, 13, 7, pinned);
  MARK.retreat.forEach((c, f) => put(a, c, 9, 13, (p) => flag(p, f)));
  MARK.spark.forEach((c, f) => put(a, c, 7, 7, (p) => spark(p, f), false));
  MARK.spyglass.forEach((c, f) => put(a, c, 11, 5, (p) => spyglass(p, f === 1)));
  put(a, MARK.shell, 5, 5, shell);
  MARK.drum.forEach((c, f) => put(a, c, 11, 10, (p) => drum(p, f)));
  MARK.petard.forEach((c, f) => put(a, c, 13, 11, (p) => petard(p, f)));
  // the stakes: each pose drawn whole and inked as one silhouette
  const stake = (cell: Cell, flag: (p: Pix) => void) => {
    const p = new Pix(STAKE_W, STAKE_H);
    pole(p);
    flag(p);
    p.outline(INK);
    a.blit(p, cell[0], cell[1]);
  };
  for (const d of STAKE_DROPS) for (const f of [0, 1]) stake(STAKE.fly(d, f), (p) => pennant(p, 2 + d, f));
  for (const d of [0, 4, 8, 12]) stake(STAKE.limp(d), (p) => limp(p, 2 + d));
  atlasPix = a;
  return a;
}

/** The atlas as an RGBA canvas, team cloth left raw (the shader swaps it). */
export function markCanvas(): HTMLCanvasElement {
  const a = markAtlas();
  const c = document.createElement('canvas');
  c.width = a.w;
  c.height = a.h;
  const ctx = c.getContext('2d')!;
  const id = ctx.createImageData(a.w, a.h);
  for (let i = 0; i < a.px.length; i++) {
    const v = a.px[i];
    if (!v) continue;
    id.data[i * 4] = (v >> 16) & 255;
    id.data[i * 4 + 1] = (v >> 8) & 255;
    id.data[i * 4 + 2] = v & 255;
    id.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(id, 0, 0);
  return c;
}

const boxes = new Map<Cell, Cell>();
/** The drawn pixels' box within a cell (x, y, w, h), so marks set side by side sit a pixel apart, not by cell. */
export function drawnBox(cell: Cell): Cell {
  let b = boxes.get(cell);
  if (!b) {
    const a = markAtlas();
    let x0 = cell[2],
      y0 = cell[3],
      x1 = -1,
      y1 = -1;
    for (let y = 0; y < cell[3]; y++)
      for (let x = 0; x < cell[2]; x++)
        if (a.has(cell[0] + x, cell[1] + y)) {
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x);
          y1 = Math.max(y1, y);
        }
    boxes.set(cell, (b = [x0, y0, x1 - x0 + 1, y1 - y0 + 1]));
  }
  return b;
}

const badges = new Map<string, HTMLCanvasElement>();
/** The HUD's badge as a canvas at `scale`: the gilt chevrons (or the captain's coin), louder than the mark over the head. */
export function rankBadge(rank: number, scale = 1): HTMLCanvasElement {
  const id = `${rank}:${scale}`;
  let c = badges.get(id);
  if (!c) {
    const r = Math.max(1, Math.min(4, rank)),
      p = new Pix(11, r > 3 ? 11 : 3 * r + 3);
    p.ox = p.oy = 1;
    if (r > 3) coin(p);
    else chevrons(p, r);
    p.ox = p.oy = 0;
    p.outline(INK);
    badges.set(id, (c = p.toCanvas(0, scale)));
  }
  return c;
}

const badgeUrls = new Map<number, string>();
/** The badge as a data URL at twice its size, the HUD's pixel scale. */
export function rankBadgeUrl(rank: number): string {
  let u = badgeUrls.get(rank);
  if (!u) badgeUrls.set(rank, (u = rankBadge(rank, 2).toDataURL()));
  return u;
}
