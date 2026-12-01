/**
 * Bespoke neutral map features (flat MiniWorld-style pixel art): the gold mine.
 *
 * Draw functions work in canvas pixels; `F` is the y of the footprint's top row
 * (= the hero's `top`), so `F + n` is n pixels into the footprint.
 */
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2 } from '../Pix';

// hero.ts imports this module, so mirror the pack palette here rather than importing it.
const INK = 0x171717;
const WHITE = 0xf4f4f4;
const G1 = 0xd8d8d8; // rock lit
const G2 = 0xb1b1b1; // rock
const G3 = 0x818181; // rock shade
const G4 = 0x515151; // rock deep
const W1 = 0xd3a061; // timber lit
const W2 = 0xbc8b4d; // timber
const W3 = 0x93674d; // timber shade
const DIRT = 0x99703b;
const MUD = 0x50391c;
const GOLD = 0xe8c560;
const LEAF = 0x76ca6d;
const LEAF_DK = 0x5d9c56;

const ROCK = [G4, G3, G2, G1];

function hero(size: number, top: number, fn: (p: Pix, F: number, S: number) => void): Hero {
  return {
    top,
    draw: () => {
      const S = size * 16;
      const p = new Pix(S, S + top);
      fn(p, top, S);
      return p;
    },
  };
}

/** Draw on a fresh layer, ring it in ink, and stack it onto `p`. */
function layer(p: Pix, fn: (q: Pix) => void, ink = true) {
  const q = new Pix(p.w, p.h);
  fn(q);
  if (ink) q.outline(INK);
  p.blit(q, 0, 0);
}

/**
 * A faceted rock mass: the polygon is split into angular faces (nearest of scattered
 * seeds), each toned by how its slope of a dome faces the upper-left light. Face seams
 * fall a step darker, the top edge catches a lit row and the foot sinks into shade.
 */
function crag(p: Pix, pts: [number, number][], seed: number, faces: number, bias = 0) {
  const xs = pts.map((q) => q[0]),
    ys = pts.map((q) => q[1]);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  const cx = (x0 + x1) / 2,
    cy = y0 + (y1 - y0) * 0.62;
  const seeds: [number, number, number][] = [];
  for (let i = 0; i < faces; i++) {
    const sx = x0 + hash2(i, 1, seed) * (x1 - x0),
      sy = y0 + hash2(i, 2, seed) * (y1 - y0);
    const nx = (sx - cx) / ((x1 - x0) / 2),
      ny = (sy - cy) / ((y1 - y0) / 2);
    const lit = -nx * 1.4 - ny * 0.6 + (hash2(i, 3, seed) - 0.5) * 0.8 + bias;
    seeds.push([sx, sy, lit > 0.8 ? 3 : lit > 0.05 ? 2 : lit > -0.65 ? 1 : 0]);
  }
  const near = (x: number, y: number) => {
    let best = 0,
      bd = 1e9;
    for (let i = 0; i < seeds.length; i++) {
      const dx = x - seeds[i][0],
        dy = (y - seeds[i][1]) * 1.4;
      const d = dx * dx + dy * dy;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  };
  layer(p, (q) => {
    q.poly(pts, G2);
    const o = q.clone();
    for (let y = 0; y < q.h; y++)
      for (let x = 0; x < q.w; x++) {
        if (!q.has(x, y)) continue;
        const n = near(x, y);
        let t = seeds[n][2];
        // seams: the face below / right of a boundary drops a step
        const up = seeds[near(x, y - 1)][2],
          left = seeds[near(x - 1, y)][2];
        if (up !== t || left !== t) t = Math.max(0, Math.min(t, up, left) - 1);
        if (!q.has(x, y - 1)) t = 3;
        else if (!q.has(x, y + 1) || !q.has(x, y + 2)) t = Math.min(t, 0);
        else if (!q.has(x + 1, y)) t = Math.min(t, 1);
        o.set(x, y, ROCK[t]);
      }
    q.px.set(o.px);
  });
}

/** A seam of gold through the rock: a 1px vein over a shade lip, set only on rock. */
function vein(p: Pix, pts: [number, number][], sparkle: number[] = []) {
  const isRock = (x: number, y: number) => ROCK.includes(p.col(x, y)) && p.has(x, y);
  const px: [number, number][] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const q = new Pix(p.w, p.h);
    q.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 1);
    for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) if (q.has(x, y)) px.push([x, y]);
  }
  for (const [x, y] of px) if (isRock(x, y + 1)) p.set(x, y + 1, DIRT);
  for (const [x, y] of px) if (isRock(x, y) || p.col(x, y) === DIRT) p.set(x, y, GOLD);
  for (const i of sparkle) {
    const [x, y] = px[Math.min(px.length - 1, i)];
    p.set(x, y, WHITE);
  }
}

/** A chunk of exposed ore: a gold nugget with a white glint, ringed in ink. */
function nugget(p: Pix, x: number, y: number, big = false) {
  layer(p, (q) => {
    q.rect(x, y, big ? 3 : 2, 2, GOLD);
    if (big) q.rect(x + 1, y - 1, 1, 1, GOLD);
    q.set(x + (big ? 2 : 1), y + 1, DIRT);
  });
  p.set(x, y, WHITE);
}

/** Four-point star glint: white core, gold arms. */
function glint(p: Pix, x: number, y: number) {
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    p.set(x + dx, y + dy, GOLD);
  p.set(x, y, WHITE);
}

/** A squared timber, lit on its left (upright) or top (beam) face. */
function post(q: Pix, x: number, y: number, w: number, h: number) {
  q.rect(x, y, w, h, W2);
  if (w >= h) {
    q.rect(x, y, w, 1, W1);
    q.rect(x, y + h - 1, w, 1, W3);
  } else {
    q.rect(x, y, 1, h, W1);
    q.rect(x + w - 1, y, 1, h, W3);
  }
}

/** Heap of gold ore: nuggets piled into a mound with glints. */
function orePile(q: Pix, cx: number, by: number, hw: number, h: number, seed: number) {
  q.poly(
    [
      [cx - hw, by],
      [cx - hw + 2, by - h + 1],
      [cx - 1, by - h],
      [cx + 2, by - h],
      [cx + hw - 1, by - h + 2],
      [cx + hw, by],
    ],
    (x, y) => {
      const v = hash2(x >> 1, y >> 1, seed);
      if (y === by - 1) return DIRT;
      return v < 0.25 ? DIRT : v > 0.85 ? WHITE : GOLD;
    },
  );
}

// ---------------------------------------------------------------------------

export function goldMine(p: Pix, F: number, S: number) {
  void S;
  // trodden apron at the mine's mouth
  layer(
    p,
    (q) => {
      q.ellipse(24, F + 41, 23, 7, (x, y) => {
        const v = hash2(x, y, 4);
        return v < 0.1 ? MUD : v < 0.3 ? W3 : DIRT;
      });
    },
    false,
  );
  // the hill: a tall back crag and two lower shoulders
  crag(
    p,
    [
      [3, F + 38],
      [3, F + 22],
      [5, F + 8],
      [9, 13],
      [14, 8],
      [18, 9],
      [21, 12],
      [25, 6],
      [30, 3],
      [35, 6],
      [40, 13],
      [43, F + 6],
      [45, F + 22],
      [45, F + 38],
    ],
    7,
    30,
  );
  crag(
    p,
    [
      [0, F + 44],
      [1, F + 28],
      [4, F + 19],
      [9, F + 14],
      [14, F + 17],
      [17, F + 26],
      [17, F + 44],
    ],
    3,
    9,
    0.25,
  );
  crag(
    p,
    [
      [31, F + 44],
      [31, F + 26],
      [35, F + 15],
      [41, F + 11],
      [46, F + 16],
      [47, F + 28],
      [47, F + 44],
    ],
    5,
    9,
    -0.15,
  );
  // grass clinging to the shoulders
  for (const [x, y, w] of [
    [5, F + 18, 4],
    [37, F + 11, 4],
    [11, 12, 3],
  ] as const) {
    p.rect(x, y, w, 1, LEAF);
    p.set(x + 1, y - 1, LEAF);
    p.set(x + w - 1, y, LEAF_DK);
  }

  // gold seams through the rock
  vein(p, [[8, F + 4], [11, F + 1], [14, F + 3], [17, F - 2]], [2]);
  vein(p, [[25, 9], [27, 12], [31, 13], [33, 16]], [3]);
  vein(p, [[30, F + 3], [34, F + 1], [37, F + 4], [40, F + 3]], [4]);
  vein(p, [[3, F + 31], [6, F + 29], [9, F + 31], [12, F + 28]], [3]);
  vein(p, [[34, F + 24], [38, F + 21], [41, F + 23], [44, F + 20]], [2]);
  vein(p, [[15, 14], [19, 17], [21, 16]], [1]);
  nugget(p, 6, F + 24, true);
  nugget(p, 38, F + 31);
  nugget(p, 14, 21);
  nugget(p, 41, F + 13, true);
  glint(p, 31, 8);
  glint(p, 10, F + 9);
  glint(p, 43, F + 27);

  // the timbered mouth: a dark shaft framed by props and a heavy lintel
  const mx = 15,
    my = F + 18,
    mw = 18,
    mh = F + 40 - my;
  layer(p, (q) => {
    q.rect(mx, my + 2, mw, mh - 2, INK);
    q.rect(mx + 2, my, mw - 4, 2, INK);
  });
  // depth: receding props and a lit gleam of rail inside
  p.rect(mx + 3, my + 6, 1, mh - 6, MUD);
  p.rect(mx + mw - 4, my + 6, 1, mh - 6, MUD);
  p.rect(mx + 3, my + 5, mw - 6, 1, MUD);
  p.rect(mx + 5, my + 9, 1, mh - 9, MUD);
  p.rect(mx + mw - 6, my + 9, 1, mh - 9, MUD);
  p.rect(mx + 5, my + 8, mw - 10, 1, MUD);
  layer(p, (q) => {
    post(q, mx - 1, my + 1, 3, mh);
    post(q, mx + mw - 2, my + 1, 3, mh);
  });
  // knee braces
  layer(p, (q) => {
    q.line(mx + 2, my + 5, mx + 5, my + 2, W3);
    q.line(mx + mw - 3, my + 5, mx + mw - 6, my + 2, W3);
  }, false);
  layer(p, (q) => {
    post(q, mx - 3, my - 2, mw + 6, 4);
    // log ends at the lintel tips
    q.set(mx - 3, my - 1, W1);
    q.set(mx + mw + 2, my - 1, W3);
  });
  // spikes holding the lintel
  p.set(mx, my, G4);
  p.set(mx + mw - 1, my, G4);

  // lantern hanging from the lintel's right end
  const lx = mx + mw + 1,
    ly = my + 2;
  p.set(lx, ly, INK);
  layer(p, (q) => {
    q.rect(lx - 1, ly + 1, 3, 1, G4);
    q.rect(lx - 1, ly + 2, 3, 3, GOLD);
    q.rect(lx - 1, ly + 5, 3, 1, G4);
  });
  p.set(lx, ly + 3, WHITE);
  p.set(lx + 1, ly + 4, DIRT);

  // rails out of the shaft and round to the right
  const ry = F + 41;
  layer(
    p,
    (q) => {
      // sleepers
      for (let y = my + 13; y <= ry; y += 3) q.rect(mx + 3, y, mw - 6, 1, W3);
      for (let x = mx + mw - 1; x <= 46; x += 3) q.rect(x, ry - 3, 1, 7, W3);
      // the rails, lit on top
      q.rect(mx + 5, my + 12, 1, ry - my - 12, G3);
      q.rect(mx + mw - 6, my + 12, 1, ry - my - 15, G3);
      q.rect(mx + mw - 6, ry - 3, 47 - (mx + mw - 6), 1, G1);
      q.rect(mx + 5, ry + 1, 47 - (mx + 5), 1, G1);
      q.rect(mx + 5, ry + 2, 47 - (mx + 5), 1, G4);
      q.rect(mx + mw - 6, ry - 2, 47 - (mx + mw - 6), 1, G4);
    },
    false,
  );

  // ore cart parked on the rails, heaped with gold
  const cx = 31,
    cy = F + 31;
  layer(p, (q) => orePile(q, cx + 6, cy + 1, 7, 6, 9));
  layer(p, (q) => {
    q.poly(
      [
        [cx, cy],
        [cx + 13, cy],
        [cx + 12, cy + 8],
        [cx + 1, cy + 8],
      ],
      W2,
    );
    // plank courses, an iron rim and corner straps
    q.rect(cx + 1, cy + 4, 11, 1, W3);
    q.rect(cx + 1, cy + 6, 11, 1, W1);
    q.rect(cx + 1, cy + 7, 11, 1, W3);
    q.rect(cx, cy, 13, 1, G1);
    q.rect(cx, cy + 1, 13, 1, G3);
    for (const x of [cx + 1, cx + 11]) {
      q.rect(x, cy + 2, 1, 6, G4);
      q.set(x, cy + 3, G2);
    }
  });
  // wheels on the rails
  layer(p, (q) => {
    for (const x of [cx + 3, cx + 9]) {
      q.rect(x - 1, cy + 9, 3, 2, G4);
      q.set(x, cy + 9, G2);
    }
  });

  // spill of ore by the mouth
  layer(p, (q) => orePile(q, 8, F + 44, 4, 3, 12));
}

export const NEUTRAL_HERO: Partial<Record<BuildingKey, Hero>> = {
  goldmine: hero(3, 18, goldMine),
};
