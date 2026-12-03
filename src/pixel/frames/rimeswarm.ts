/**
 * Style frame: the Rimeswarm (ART-BIBLE.md §1). A swarm hatched, not built: frost-violet chitin under bone-white
 * plates, mauve sinew where the plates part, ice for every blade and tooth, and the Mouth's violet light in every
 * hollow. Team colour is the dorsal frill on a beast and the membranes slung between a building's spines.
 */
import { Pix, hash2 } from '../Pix';
import { TEAM, ball, layer, slab, speckle, tone, type StyleFrame } from './kit';

/** Frost-violet chitin, the swarm's body. */
const CHITIN = [0x1c1826, 0x2a2438, 0x3c3352, 0x544870, 0x6e6290];
/** Bone-white plates: cool, never white. */
const PLATE = [0x4a4852, 0x6a6874, 0x8e8c98, 0xb0aebb, 0xcac9d2];
/** Sinew where the plates part: a cold mauve, the one warm thing on them. */
const SINEW = [0x2a1824, 0x442838, 0x5e3a4c, 0x7a5062];
/** Ice: teeth, claws, spines. */
const ICE = [0x4e5a66, 0x7a8a96, 0xa6b6c0, 0xd2dee4];
/** The rime crust, the creep. */
const RIME = [0x5e6a74, 0x76828c, 0x909ca4, 0xa8b2b8];
/** The Mouth's light, deep → bright. */
const GLOW = [0x2a1648, 0x4a2a8a, 0x7a4ad0, 0xb080ff, 0xe0c8ff];
const HOLLOW = 0x0e0c14;

/** The Drain: the worker, a hatched thing on four legs with two ice sickles raised to cut the frost, and no face. 18×16. */
function drain(): Pix {
  const p = new Pix(18, 16);
  // the abdomen dragging behind, segmented, plated
  layer(p, (l) => {
    ball(l, 5, 8, 4, 3.2, CHITIN, 0.1);
    for (const x of [3, 6]) for (let y = 5; y < 12; y++) if (l.has(x, y)) l.set(x, y, CHITIN[0]);
    l.set(4, 6, PLATE[3]);
    l.set(5, 6, PLATE[2]);
    l.set(7, 6, PLATE[2]);
  });
  // four legs, splayed
  layer(p, (l) => {
    for (const [x0, y0, x1, y1] of [[6, 10, 3, 14], [8, 11, 7, 15], [11, 11, 12, 15], [12, 10, 15, 14]] as const) {
      l.line(x0, y0, x1, y1, CHITIN[2]);
      l.set(x1, y1, ICE[2]);
    }
  });
  // the body: dark chitin, two bone plates on the back and the team frill on the ridge
  layer(p, (l) => {
    ball(l, 10, 9, 4.6, 3.4, CHITIN, 0.12);
    ball(l, 9, 8, 2.6, 1.8, PLATE, 0.1);
    l.set(11, 7, PLATE[2]);
    l.set(12, 8, PLATE[1]);
    for (const x of [7, 8, 9, 10, 11]) l.set(x, 6, TEAM[x === 8 || x === 10 ? 5 : 3]);
    l.set(9, 5, TEAM[4]);
    // the head: a hollow under the lip, a pin of violet
    l.rect(12, 10, 2, 2, HOLLOW);
    l.set(13, 10, GLOW[4]);
    l.set(14, 11, SINEW[3]);
  });
  // the sickles: two ice blades raised over the head, hooked forward
  layer(p, (l) => {
    l.line(12, 8, 12, 3, ICE[2]);
    l.line(12, 2, 14, 1, ICE[3]);
    l.set(15, 2, ICE[1]);
    l.line(14, 9, 15, 5, ICE[1]);
    l.line(15, 4, 17, 4, ICE[2]);
    l.set(17, 5, ICE[1]);
  });
  return p;
}

/** A curved ice horn from (x0, y0) bending through (x1, y1) to its tip at (x2, y2), `w` thick at the root. */
function horn(l: Pix, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w: number) {
  for (let i = 0; i <= 40; i++) {
    const t = i / 40,
      u = 1 - t;
    const x = u * u * x0 + 2 * u * t * x1 + t * t * x2;
    const y = u * u * y0 + 2 * u * t * y1 + t * t * y2;
    const r = Math.max(0.5, w * (1 - t * 0.9));
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        const dx = xx + 0.5 - x,
          dy = yy + 0.5 - y;
        if (dx * dx + dy * dy > r * r) continue;
        l.set(xx, yy, dx < -r * 0.3 ? ICE[2] : dx < r * 0.3 ? (t < 0.25 ? PLATE[2] : ICE[1]) : t < 0.25 ? PLATE[1] : ICE[0]);
      }
  }
  l.set(Math.round(x2), Math.round(y2), ICE[3]);
}

/** A larva on the lip: a pale grub, three segments, a dark end. */
function larva(l: Pix, x: number, y: number, flip = false) {
  const s = flip ? -1 : 1;
  for (let i = 0; i < 4; i++) l.set(x + i * s, y, i === 3 ? SINEW[2] : i & 1 ? PLATE[2] : PLATE[3]);
  for (let i = 0; i < 3; i++) l.set(x + i * s, y - 1, PLATE[i === 1 ? 4 : 3]);
}

/**
 * A grown mass: lobes (cx, cy, rx, ry) unioned with a ragged edge and lit as one. Each lobe's shoulder is armoured in
 * bands of bone plate that follow its curve (a woodlouse's shell, not masonry), with chitin bulging bare at the
 * crown and sinew showing at the foot.
 */
function grown(l: Pix, lobes: [number, number, number, number][], seed: number) {
  for (let y = 0; y < l.h; y++)
    for (let x = 0; x < l.w; x++) {
      let best = 2,
        nx = 0,
        ny = 0,
        ang = 0,
        li = 0;
      lobes.forEach(([cx, cy, rx, ry], i) => {
        const ax = (x + 0.5 - cx) / rx,
          ay = (y + 0.5 - cy) / ry;
        const a = Math.atan2(ay, ax);
        const rag = 1 + 0.06 * (hash2(Math.round(a * 8), i, seed) - 0.5) + 0.03 * Math.sin(a * 7 + cx);
        const d = Math.sqrt(ax * ax + ay * ay) / rag;
        if (d < best) [best, nx, ny, ang, li] = [d, ax / rag, ay / rag, a, i];
      });
      if (best > 1) continue;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const v = 0.22 + 0.78 * Math.max(0, nx * -0.55 + ny * -0.62 + nz * 0.56);
      const band = best * 2.6;
      const ring = Math.floor(band),
        f = band - ring;
      const sector = (ang + ring * 0.7 + li) * (2.2 + ring) / Math.PI;
      const sf = sector - Math.floor(sector);
      const plated = ring === 1 && ny < 0.3 && Math.floor(sector) % 3 !== 2;
      if (!plated) {
        l.set(x, y, ny > 0.55 && hash2(x >> 1, y, seed + li) < 0.3 ? tone(SINEW, v * 0.85, x, y) : tone(CHITIN, v + 0.05, x, y));
      } else if (f > 0.86 || sf < 0.08) {
        l.set(x, y, CHITIN[0]);
      } else {
        // each plate lit along its upper lip and darkening to its overlap
        l.set(x, y, tone(PLATE, v + (f < 0.25 ? 0.22 : 0) - f * 0.18, x, y));
      }
    }
}

/**
 * The Hatchmaw: the seat, 4×4. A frost pit opening in the ground and the thing grown round it: a ragged mound of
 * violet chitin armoured in bone plates, a pit in its crown with the Mouth's light deep in it, ice fangs round the
 * lip, larvae waiting, ice horns swept back with torn team membranes slung between them, all on a skirt of rime.
 * 64×62.
 */
function hatchmaw(): Pix {
  const p = new Pix(64, 62);
  // the rime skirt: the creep it spreads, ragged at the edge
  layer(
    p,
    (l) => {
      l.ellipse(32, 50, 31.5, 11.5, (x, y, nx, ny) => {
        const d = nx * nx + ny * ny;
        if (d > 0.74 && hash2(x, y, 9) < (d - 0.74) * 4) return null;
        return tone(RIME, 0.75 - ny * 0.2 - d * 0.35, x, y);
      });
      speckle(l, 0, 38, 64, 24, RIME[3], 0.05, 4);
      speckle(l, 0, 38, 64, 24, ICE[0], 0.04, 5);
    },
    null,
  );
  // the horns behind, swept back, and the membranes torn between them
  layer(p, (l) => {
    horn(l, 17, 36, 10, 21, 3, 8, 4.2);
    horn(l, 47, 36, 54, 21, 61, 10, 4.2);
    horn(l, 36, 28, 35, 15, 30, 4, 3.4);
  });
  layer(p, (l) => {
    slab(l, [[5, 12], [9, 20], [14, 32], [11, 29], [8, 33], [6, 24]], TEAM, 0.8, 0.55);
    slab(l, [[59, 13], [55, 21], [50, 32], [53, 29], [56, 32], [58, 23]], TEAM, 0.5, 0.45);
  });
  // the mound
  layer(p, (l) =>
    grown(
      l,
      [
        [32, 36, 23, 13],
        [13, 45, 11, 7.5],
        [51, 44, 11, 8],
        [24, 47, 10, 6],
        [41, 48, 9, 5.5],
      ],
      5,
    ),
  );
  // the pit in its crown, torn open rather than round: the front lip thick with sinew, the back a thin rim of fangs
  layer(p, (l) => {
    const rag = (x: number) => 0.8 + 0.35 * hash2(x >> 1, 0, 6);
    for (let x = 18; x <= 44; x++) {
      const t = (x - 31) / 13;
      if (Math.abs(t) > 1) continue;
      const half = Math.sqrt(1 - t * t);
      const top = Math.round(34 - 4.5 * half * rag(x)),
        bot = Math.round(34 + 5.5 * half * rag(x + 40));
      for (let y = top; y <= bot; y++) {
        const k = (y - top) / Math.max(1, bot - top);
        const depth = Math.min(k, 1 - k) * 2 * half;
        l.set(x, y, k > 0.72 ? tone(SINEW, 0.75 - (k - 0.72) * 2, x, y) : depth < 0.25 ? HOLLOW : tone(GLOW, 0.12 + depth * 0.85 - Math.abs(t) * 0.35, x, y));
      }
    }
    // ice fangs, uneven, leaning in
    for (const [x, y, n] of [[21, 33, 2], [25, 31, 2], [29, 30, 3], [34, 30, 2], [38, 31, 3], [41, 33, 1]] as const) for (let k = 0; k < n; k++) l.set(x, y + k, ICE[3 - k]);
    for (const [x, y] of [[24, 37], [29, 38], [36, 38], [40, 36]] as const) l.set(x, y, ICE[3]);
  });
  // the Mouth's light rising out of it
  for (const [x, y, c] of [[30, 25, 2], [34, 22, 1], [28, 19, 1], [33, 27, 3]] as const) p.set(x, y, GLOW[c + 1]);
  // larvae on the rime by the walls
  layer(p, (l) => {
    larva(l, 17, 54);
    larva(l, 47, 54, true);
    larva(l, 32, 56);
  });
  // frost creeping up the walls
  speckle(p, 0, 44, 64, 12, RIME[2], 0.1, 11, CHITIN[0]);
  speckle(p, 0, 44, 64, 12, RIME[1], 0.08, 12, CHITIN[1]);
  return p;
}

export const RIMESWARM: StyleFrame = {
  id: 'rime',
  people: 'The Rimeswarm',
  unit: { name: 'Drain', paint: drain },
  building: { name: 'Hatchmaw', tiles: 4, paint: hatchmaw },
};
