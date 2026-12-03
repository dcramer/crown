/**
 * Style frame: the Empire of Ages (ART-BIBLE.md §5). A realm that rebuilds itself every Age: rubble stone and
 * limewashed timber in the Feudal Age, dressed stone in the Castle Age, white stone and gold in the Imperious.
 * Wide, upright and orderly; brown wool on its Monks, gold kept for bells and reliquaries. Team colour is banners,
 * pennants and the Monk's stole.
 */
import { Pix, hash2 } from '../Pix';
import { TEAM, ball, layer, slab, speckle, tone, type StyleFrame } from './kit';

/** Undyed brown wool: the Monk's habit. */
const HABIT = [0x24180f, 0x382618, 0x4e3622, 0x664830, 0x7e5c3e];
const SKIN = [0x4a3022, 0x6c4c3a, 0x92664c, 0xb08262];
/** Rubble stone, the Feudal plinth. */
const STONE = [0x29282b, 0x3b393b, 0x504d4c, 0x67635e, 0x7f7a72, 0x969086];
/** Grey timber and its seams. */
const TIMBER = [0x1e1610, 0x30241a, 0x463626, 0x5c4a36];
/** Limewash between the timbers: never white. */
const LIMEWASH = [0x4e483e, 0x6a6354, 0x878070, 0xa29a86];
/** Dark wooden shingles. */
const SHINGLE = [0x1e1614, 0x2e211c, 0x413026, 0x574132, 0x6c5240];
/** Bell bronze and gold: the accent, kept small. */
const GOLD = [0x4a3008, 0x6e4c10, 0x9a7020, 0xc49a38, 0xe0c060];
const DARK = 0x0e0a08;

/**
 * The Monk: the caster. A brown habit, a rope girdle, the tonsure bare to the sky, a crook taller than he is, and
 * a team stole down his front. 14×22.
 */
function monk(): Pix {
  const p = new Pix(14, 22);
  // the crook, behind the near hand
  layer(p, (l) => {
    l.line(10, 21, 10, 3, TIMBER[3]);
    l.line(11, 20, 11, 4, TIMBER[2]);
    // the crook's hook
    l.line(10, 3, 11, 1, TIMBER[3]);
    l.line(12, 1, 13, 2, TIMBER[3]);
    l.line(13, 3, 13, 4, TIMBER[2]);
  });
  // the habit: a long bell of wool, wide sleeves
  layer(p, (l) => {
    for (let y = 8; y <= 21; y++) {
      const t = (y - 8) / 13;
      const w = 3 + t * 2.2;
      for (let x = Math.round(6 - w); x <= Math.round(6 + w); x++) {
        const nx = (x + 0.5 - 6) / (w + 0.5);
        const fold = (x + (y >> 2)) % 3 === 0 && y > 12 ? -0.12 : 0;
        l.set(x, y, tone(HABIT, 0.6 - nx * 0.35 - t * 0.12 + fold, x, y));
      }
    }
    // the hood fallen back on the shoulders
    ball(l, 6, 8, 3.6, 1.8, HABIT, 0.15);
  });
  // the stole, the girdle
  layer(
    p,
    (l) => {
      l.rect(5, 9, 2, 12, TEAM[3]);
      l.rect(5, 9, 1, 12, TEAM[4]);
      l.rect(5, 20, 2, 1, TEAM[2]);
      l.rect(2, 13, 9, 1, 0x8a7c5c);
      l.set(4, 14, 0x8a7c5c);
      l.set(4, 15, 0x6e6248);
    },
    null,
  );
  // the sleeve and hand on the crook
  layer(p, (l) => {
    slab(l, [[8, 10], [10, 11], [11, 14], [8, 14]], HABIT, 0.5, 0.2);
    l.set(10, 12, SKIN[2]);
    l.set(10, 13, SKIN[1]);
  });
  // the head: tonsured, the ring of hair, eyes down
  layer(p, (l) => {
    ball(l, 6, 5, 2.6, 2.8, SKIN, 0.2);
    l.set(5, 3, SKIN[3]);
    for (const [x, y] of [[3, 5], [4, 4], [8, 4], [9, 5], [3, 6], [9, 6]] as const) l.set(x, y, 0x3a2a1e);
    l.set(5, 6, SKIN[0]);
    l.set(7, 6, SKIN[0]);
  });
  return p;
}

/** A pennant on a staff from (x, by) up `h`, flying `w` px. */
function pennant(l: Pix, x: number, by: number, h: number, w: number) {
  l.line(x, by, x, by - h, TIMBER[3]);
  slab(l, [[x + 1, by - h], [x + w, by - h + 1], [x + 1, by - h + 3]], TEAM, 0.75, 0.3);
}

/**
 * The Town Sentry in the Feudal Age: the seat, 4×4. A wide rubble-stone ground floor with arrow slits and a great
 * arched gate (the Villeins run in at the bell), a limewashed timber storey over it, a broad hipped roof of dark
 * shingles with lean-tos either side, and at the ridge a square bell-cote: the bronze bell in an open arch, a short
 * spire, a team pennant. Team banners flank the gate. 64×74.
 */
function townSentry(): Pix {
  const p = new Pix(64, 74);
  // the lean-tos either side, behind the hall
  layer(p, (l) => {
    slab(l, [[2, 50], [18, 50], [18, 70], [2, 70]], STONE, 0.55, 0.35);
    slab(l, [[46, 50], [62, 50], [62, 70], [46, 70]], STONE, 0.42, 0.3);
  });
  layer(p, (l) => {
    slab(l, [[19, 41], [1, 47], [1, 51], [19, 51]], SHINGLE, 0.62, 0.3);
    slab(l, [[45, 41], [63, 47], [63, 51], [45, 51]], SHINGLE, 0.45, 0.3);
  });
  // the hall's ground floor: rubble stone
  layer(p, (l) => {
    slab(l, [[12, 50], [52, 50], [52, 71], [12, 71]], STONE, 0.6, 0.25);
    // the coursing: irregular stones
    for (let y = 51; y < 71; y += 3)
      for (let x = 12 + ((y * 7) % 5); x < 52; x += 4 + Math.round(hash2(x, y, 1) * 3)) {
        l.set(x, y, STONE[1]);
        l.set(x + 1, y + 1, STONE[4]);
      }
    for (let x = 12; x < 52; x++) l.set(x, 50, STONE[5]);
    // arrow slits either side of the gate
    for (const x of [17, 22, 41, 46]) {
      l.rect(x, 55, 1, 5, DARK);
      l.set(x, 57, DARK);
    }
    speckle(l, 12, 66, 40, 5, STONE[0], 0.3, 2);
  });
  // the timber storey: limewash between dark timbers
  layer(p, (l) => {
    slab(l, [[13, 38], [51, 38], [51, 50], [13, 50]], LIMEWASH, 0.6, 0.2);
    for (let x = 13; x <= 51; x += 6) l.rect(x, 38, 1, 12, TIMBER[1]);
    l.rect(13, 38, 39, 1, TIMBER[2]);
    l.rect(13, 49, 39, 1, TIMBER[1]);
    // braces
    for (let x = 13; x < 50; x += 12) {
      l.line(x, 49, x + 6, 39, TIMBER[1]);
    }
    // two shuttered windows, lamplit
    for (const x of [21, 40]) {
      l.rect(x, 42, 3, 4, 0x3a3a52);
      l.set(x + 1, 43, 0xe8c560);
    }
    speckle(l, 13, 38, 39, 12, LIMEWASH[1], 0.07, 5, LIMEWASH[2]);
  });
  // the great hipped roof
  layer(p, (l) => {
    slab(l, [[9, 39], [55, 39], [46, 20], [18, 20]], SHINGLE, 0.62, 0.32);
    // shingle courses
    for (let y = 22; y < 39; y += 3) for (let x = 0; x < 64; x++) if (l.has(x, y) && (x + y) % 4 !== 0) l.set(x, y, SHINGLE[1]);
    for (let y = 23; y < 39; y += 3) for (let x = 0; x < 64; x += 4) if (l.has(x + (y % 2), y)) l.set(x + (y % 2), y, SHINGLE[3]);
    // the hips
    l.line(18, 20, 9, 39, SHINGLE[4]);
    l.line(46, 20, 55, 39, SHINGLE[0]);
    l.line(18, 20, 46, 20, SHINGLE[4]);
  });
  // the bell-cote: a square stone tower at the ridge, the bell in its arch
  layer(p, (l) => {
    slab(l, [[26, 8], [38, 8], [38, 25], [26, 25]], STONE, 0.66, 0.25);
    l.rect(37, 8, 1, 17, STONE[1]);
    // the open arch
    l.rect(29, 12, 6, 8, DARK);
    l.set(29, 12, STONE[3]);
    l.set(34, 12, STONE[3]);
    // the bell
    slab(l, [[31, 13], [33, 13], [34, 17], [30, 17]], GOLD, 0.8, 0.4);
    l.set(32, 18, GOLD[1]);
    l.line(32, 12, 32, 13, TIMBER[2]);
    l.rect(26, 21, 12, 1, STONE[5]);
  });
  // the spire and its pennant
  layer(p, (l) => {
    slab(l, [[25, 9], [39, 9], [32, 0]], SHINGLE, 0.6, 0.3);
    l.line(32, 0, 25, 9, SHINGLE[4]);
  });
  // the gate: a great arch, its doors open a crack, and the gold slot beside it
  layer(p, (l) => {
    for (let y = 56; y <= 71; y++) {
      const half = y < 60 ? Math.sqrt(Math.max(0, 25 - (60 - y) * (60 - y) * 1.6)) : 5;
      for (let x = Math.round(32 - half); x <= Math.round(32 + half); x++) l.set(x, y, x === 32 ? DARK : tone(TIMBER, 0.55 - Math.abs(x - 32) * 0.03, x, y));
    }
    for (let y = 58; y < 71; y += 4) for (let x = 27; x <= 37; x++) if (l.has(x, y) && x !== 32) l.set(x, y, TIMBER[0]);
  });
  layer(p, (l) => {
    l.rect(39, 64, 5, 3, GOLD[1]);
    l.rect(40, 65, 3, 1, DARK);
    l.rect(40, 66, 3, 1, GOLD[3]);
  });
  // the banners flanking the gate
  layer(p, (l) => {
    for (const x of [24, 36]) {
      slab(l, [[x, 51], [x + 4, 51], [x + 4, 61], [x + 2, 59], [x, 61]], TEAM, x < 32 ? 0.75 : 0.6, 0.45);
      l.set(x + 2, 54, GOLD[3]);
      l.set(x + 1, 55, GOLD[2]);
      l.set(x + 3, 55, GOLD[2]);
    }
  });
  // a pennant on each lean-to
  layer(p, (l) => {
    pennant(l, 4, 46, 10, 5);
    pennant(l, 59, 46, 10, 5);
  });
  return p;
}

export const EMPIRE: StyleFrame = {
  id: 'crown',
  people: 'The Empire of Ages',
  unit: { name: 'Monk', paint: monk },
  building: { name: 'Town Sentry (Feudal Age)', tiles: 4, paint: townSentry },
};
