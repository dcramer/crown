/**
 * The Wellwright ruins (Sites.ts): pale dressed stone gone to moss, bronze gone to verdigris, and each
 * still doing the one thing it was built for. The Cinderwaste dresses two of them as tech buildings instead (a timber
 * Tar Derrick, a Field Infirmary's tent). Neutral, they fly a grey rag; held, the holder's colours
 * (the team placeholder ramp, swapped at bake time). `F` is the y of the footprint's top row.
 */
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2 } from '../Pix';

const INK = 0x171717;
const ST = [0x4a463e, 0x6a6458, 0x8a8476, 0xa8a090, 0xc4bca8]; // dressed stone, deep → lit
const BRONZE = [0x3e3a2a, 0x6a5232, 0x8a6a3a, 0xb08850];
const VERD = [0x3a5a4c, 0x5a7a6a, 0x7a9a86];
const MOSS = [0x34482c, 0x4a6a3a, 0x5d8448];
const W = [0x4a3624, 0x6a4e36, 0x8a6a48];
const LEY = [0x45285e, 0x7c529b, 0xc8a8ff, 0xeee0ff];
const MEND = [0x3a6a52, 0x6aa884, 0xb8e8c0, 0xe8fff0];
const TK = [0xff00f0, 0xff00f1, 0xff00f2, 0xff00f3, 0xff00f4, 0xff00f5];

function hero(top: number, fn: (p: Pix, F: number) => void, emitters?: Hero['emitters']): Hero {
  return {
    top,
    emitters,
    draw: () => {
      const p = new Pix(32, 32 + top);
      fn(p, top);
      return p;
    },
  };
}

function layer(p: Pix, fn: (q: Pix) => void, ink = true) {
  const q = new Pix(p.w, p.h);
  fn(q);
  if (ink) q.outline(INK);
  p.blit(q, 0, 0);
}

/** Coursed stone: a block pattern with lit tops, the odd block mossed or missing its face. */
const masonry = (seed: number, x0: number, top: number) => (x: number, y: number) => {
  const row = Math.floor((y - top) / 3);
  const joint = (y - top) % 3 === 2 || (x - x0 + (row % 2) * 3) % 6 === 5;
  if (joint) return ST[1];
  const v = hash2(Math.floor((x - x0 + (row % 2) * 3) / 6), row, seed);
  if (v < 0.12) return MOSS[1];
  return (y - top) % 3 === 0 ? ST[4] : v < 0.5 ? ST[3] : ST[2];
};

/** Trodden ground with scattered fallen blocks. */
function rubbleYard(p: Pix, F: number, seed: number) {
  layer(p, (q) => q.ellipse(16, F + 22, 15, 9, (x, y) => (hash2(x, y, seed) < 0.15 ? MOSS[0] : hash2(x, y, seed + 1) < 0.5 ? 0x6a5a3a : 0x7a6a44)), false);
  layer(p, (q) => {
    for (let k = 0; k < 4; k++) {
      const x = 3 + Math.floor(hash2(k, seed, 7) * 26),
        y = F + 22 + Math.floor(hash2(k, seed, 9) * 8);
      q.rect(x, y, 3, 2, (xx, yy) => (yy === y ? ST[3] : ST[2]));
    }
  });
}

/** A rag of a flag on a pole, flying left: grey while nobody holds the ruin, the holder's colour once someone does. */
function rag(p: Pix, x: number, y: number, h: number) {
  layer(p, (q) => {
    q.rect(x, y - h, 1, h, W[1]);
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 6 - (j === 4 ? 2 : 0); i++) {
        if (i === 5 && j % 2) continue; // a torn edge
        q.set(x - 1 - i, y - h + 1 + j, TK[j === 0 ? 5 : j < 2 ? 4 : j < 4 ? 3 : 2]);
      }
  });
}

/** The Pumphouse: a squat vaulted housing, a bronze beam that still nods, and a basin of raw aether. */
function pumphouse(p: Pix, F: number) {
  rubbleYard(p, F, 3);
  // the basin, out front: a stone lip round faintly glowing water
  layer(p, (q) => {
    q.ellipse(10, F + 23, 7, 4, (x, y) => (y < F + 22 ? ST[4] : ST[2]));
    q.ellipse(10, F + 23, 5, 2, (x, y) => (hash2(x, y, 4) < 0.2 ? LEY[2] : y < F + 23 ? LEY[1] : LEY[0]));
  });
  p.set(8, F + 22, LEY[3]);
  // the housing
  layer(p, (q) => {
    q.rect(14, F + 2, 16, 17, masonry(5, 14, F + 2));
    // a round-headed doorway, dark inside
    q.rect(19, F + 10, 6, 9, ST[0]);
    q.ellipse(21, F + 10, 3, 2, ST[0]);
    q.rect(20, F + 12, 4, 7, 0x22201c);
    // the roof's broken vault: one side still slabbed, the other open to the sky
    q.poly(
      [
        [13, F + 3],
        [22, F - 5],
        [26, F - 3],
        [18, F + 3],
      ],
      (x, y) => (y < F - 2 ? ST[4] : ST[3]),
    );
    q.rect(26, F - 1, 4, 4, ST[2]);
  });
  // the pump: an A-frame of bronze with the walking beam across it, a pipe down to the basin
  layer(p, (q) => {
    q.line(21, F - 2, 23, F - 10, BRONZE[1]);
    q.line(26, F - 2, 24, F - 10, BRONZE[1]);
    q.line(14, F - 9, 29, F - 12, BRONZE[3]);
    q.line(14, F - 8, 29, F - 11, BRONZE[2]);
    q.rect(23, F - 12, 2, 2, VERD[2]);
    q.rect(14, F - 8, 1, 7, VERD[1]);
    // the counterweight, a verdigris block on the beam's far end
    q.rect(27, F - 11, 3, 3, VERD[1]);
    q.rect(10, F + 17, 4, 1, VERD[1]);
    q.rect(13, F + 4, 1, 14, VERD[0]);
  });
  // verdigris streaks down the stone under the beam
  for (const x of [16, 17, 28]) for (let y = F + 3; y < F + 8 + (x % 3); y++) p.set(x, y, VERD[1]);
  rag(p, 30, F + 4, 12);
}

/** The Old Watchfire: the stump of a round tower, its top cracked open, an iron brazier burning on it. */
function watchfire(p: Pix, F: number) {
  rubbleYard(p, F, 11);
  layer(p, (q) => {
    // the drum of the tower, rounded by its shading
    q.rect(7, F - 18, 18, 38, (x, y) => {
      const c = masonry(12, 7, F - 18)(x, y);
      if (c === MOSS[1]) return c;
      return x < 10 ? (c === ST[4] ? ST[3] : ST[1]) : x > 21 ? (c === ST[4] ? ST[2] : ST[1]) : c;
    });
    // a broken crown: the wall stands higher on the left
    for (let x = 7; x < 25; x++) {
      const h = x < 12 ? 6 : x < 16 ? 3 : x < 20 ? 1 : 0;
      q.rect(x, F - 18 - h, 1, h, x % 3 ? ST[3] : ST[4]);
    }
    // an arrow slit and the low door, part buried
    q.rect(15, F - 8, 2, 5, 0x22201c);
    q.rect(14, F + 12, 5, 8, 0x22201c);
    q.ellipse(16, F + 12, 2, 1, 0x22201c);
  });
  // the brazier: an iron bowl on three legs, coals glowing
  layer(p, (q) => {
    q.line(13, F - 19, 15, F - 23, ST[0]);
    q.line(20, F - 19, 18, F - 23, ST[0]);
    q.ellipse(16, F - 24, 5, 2, ST[0]);
    q.rect(12, F - 25, 9, 1, 0x4a3a2a);
    q.set(14, F - 25, 0xe8c560);
    q.set(17, F - 25, 0xffe8a0);
  });
  // ivy up the shaded side
  for (let y = F - 10; y < F + 18; y++) if (hash2(y, 1, 13) < 0.6) p.set(7 + (y % 2), y, MOSS[y % 3 === 0 ? 2 : 1]);
  rag(p, 30, F + 6, 14);
}

/** The Mending House: a small vaulted shrine, half its roof gone, a spring of pale green water inside. */
function mendinghouse(p: Pix, F: number) {
  rubbleYard(p, F, 21);
  layer(p, (q) => {
    // back wall and two piers
    q.rect(4, F - 2, 24, 18, masonry(22, 4, F - 2));
    q.rect(3, F + 2, 4, 18, masonry(23, 3, F + 2));
    q.rect(25, F + 2, 4, 18, masonry(24, 25, F + 2));
    // the vault: whole over the left pier, fallen on the right
    q.poly(
      [
        [2, F + 3],
        [10, F - 8],
        [17, F - 8],
        [19, F - 4],
        [8, F + 3],
      ],
      (x, y) => (y < F - 5 ? ST[4] : ST[3]),
    );
    q.rect(22, F - 4, 2, 5, ST[2]);
    // the open front, dim inside
    q.rect(7, F + 4, 18, 16, (x, y) => (y < F + 8 ? 0x2a2824 : 0x34302a));
  });
  // the spring: a round basin in the floor, its water lit from within
  layer(p, (q) => {
    q.ellipse(16, F + 16, 6, 3, (x, y) => (y < F + 15 ? ST[4] : ST[2]));
    q.ellipse(16, F + 16, 4, 2, (x, y) => (hash2(x, y, 25) < 0.25 ? MEND[2] : y < F + 16 ? MEND[1] : MEND[0]));
  });
  p.set(15, F + 15, MEND[3]);
  // a carved keystone with a hand on it (the Wellwrights' mark for a place of rest)
  layer(p, (q) => {
    q.rect(12, F - 7, 4, 4, ST[4]);
    q.rect(13, F - 6, 2, 2, VERD[1]);
  });
  // moss over the fallen side, and a cloth hung across the doorway's corner in the holder's colour
  for (let x = 17; x < 25; x++) if (hash2(x, 3, 27) < 0.7) p.set(x, F - 3 + (x % 2), MOSS[2]);
  layer(p, (q) => {
    for (let y = 0; y < 7; y++) q.rect(7, F + 4 + y, Math.max(1, 4 - Math.floor(y / 2)), 1, TK[y < 2 ? 4 : 3]);
  });
  rag(p, 30, F + 4, 12);
}

const TAR = [0x0e0d0c, 0x1c1a18, 0x34302c, 0x6a645c]; // tar, deep → its sheen
const CANVAS = [0x5a5444, 0x7a725c, 0x9a9076, 0xb4aa8c];
// (an oxblood no brighter than 90 red: the bake turns any brighter red cyan on side 0's art, mw.ts toCyan)
const BLOOD = [0x3a1410, 0x4c1a12, 0x5a2016];

/** Black ground round a tar pit: oiled dirt, a few spilled pools. */
function tarYard(p: Pix, F: number, seed: number) {
  layer(p, (q) => q.ellipse(16, F + 22, 15, 9, (x, y) => (hash2(x, y, seed) < 0.18 ? TAR[1] : hash2(x, y, seed + 1) < 0.5 ? 0x4a4234 : 0x5a5040)), false);
  for (let k = 0; k < 3; k++) {
    const x = 4 + Math.floor(hash2(k, seed, 3) * 24),
      y = F + 24 + Math.floor(hash2(k, seed, 5) * 5);
    p.rect(x, y, 2 + (k % 2), 1, TAR[1]);
  }
}

/** The Tar Derrick: a timber lattice tower over a pit of tar, a nodding beam drawing it up, barrels stacked by. */
function derrick(p: Pix, F: number) {
  tarYard(p, F, 31);
  // the pit, glossy black with one bright sheen
  layer(p, (q) => {
    q.ellipse(14, F + 20, 8, 4, (x, y) => (y < F + 18 ? W[0] : TAR[1]));
    q.ellipse(14, F + 20, 6, 2, (x, y) => (hash2(x, y, 33) < 0.15 ? TAR[2] : TAR[0]));
  });
  p.rect(11, F + 19, 2, 1, TAR[3]);
  // the tower: two splayed legs, cross-braced, a crown block at the top
  layer(p, (q) => {
    q.line(6, F + 18, 12, F - 22, W[1]);
    q.line(7, F + 18, 13, F - 22, W[2]);
    q.line(22, F + 18, 16, F - 22, W[1]);
    q.line(21, F + 18, 15, F - 22, W[0]);
    for (const y of [F + 10, F + 1, F - 8, F - 16]) {
      const t = (F + 18 - y) / 40,
        l = Math.round(7 + 6 * t),
        r = Math.round(21 - 6 * t);
      q.line(l, y, r, y, W[1]);
    }
    q.line(8, F + 10, 19, F + 1, W[0]);
    q.line(9, F + 1, 18, F - 8, W[0]);
    q.line(11, F - 8, 17, F - 16, W[0]);
    q.rect(11, F - 25, 7, 3, W[2]);
    q.rect(12, F - 24, 5, 1, W[1]);
  });
  // the pump beside it: a beam on a post, its horse-head dipping over the pit
  layer(p, (q) => {
    q.rect(24, F + 6, 2, 12, W[1]);
    q.line(19, F + 9, 31, F + 3, W[2]);
    q.line(19, F + 10, 31, F + 4, W[1]);
    q.rect(17, F + 9, 3, 4, ST[0]);
    q.rect(29, F + 2, 3, 3, ST[1]);
    q.rect(18, F + 13, 1, 6, ST[0]);
  });
  // tar run down the legs, a barrel or two
  for (const [x, y0] of [[8, F + 6], [20, F + 9]]) for (let y = y0; y < y0 + 6; y++) p.set(x, y, TAR[1]);
  layer(p, (q) => {
    q.rect(25, F + 19, 4, 5, (x, y) => (y === F + 21 ? ST[0] : x === 25 ? W[0] : W[1]));
    q.rect(29, F + 21, 3, 4, (x, y) => (y === F + 23 ? ST[0] : W[0]));
  });
  rag(p, 31, F - 2, 12);
}

/** The Field Infirmary: a sagging canvas tent, its flap tied back, cots inside, a striped banner on a pole. */
function infirmary(p: Pix, F: number) {
  rubbleYard(p, F, 41);
  layer(p, (q) => {
    // the tent: a ridge pole, canvas falling to both sides, stained at the hem
    q.poly(
      [
        [2, F + 18],
        [9, F - 4],
        [23, F - 6],
        [30, F + 16],
      ],
      (x, y) => {
        if (y > F + 14) return CANVAS[0];
        const lit = x < 16 ? CANVAS[2] : CANVAS[1];
        return hash2(x, y, 43) < 0.08 ? CANVAS[0] : (x + y) % 7 === 0 ? CANVAS[1] : lit;
      },
    );
    q.line(9, F - 4, 23, F - 6, CANVAS[3]);
    // the open flap, dark inside, a cot's end showing
    q.poly(
      [
        [11, F + 18],
        [15, F + 2],
        [20, F + 18],
      ],
      0x2a2620,
    );
    q.rect(13, F + 14, 6, 2, CANVAS[1]);
    q.rect(13, F + 16, 1, 2, W[0]);
    q.rect(18, F + 16, 1, 2, W[0]);
    // the tied-back flap
    q.poly(
      [
        [15, F + 2],
        [10, F + 18],
        [8, F + 17],
      ],
      CANVAS[3],
    );
    // guy ropes and pegs
    q.line(2, F + 18, 0, F + 22, W[0]);
    q.line(30, F + 16, 31, F + 21, W[0]);
  });
  // a stretcher on trestles out front, a stained sheet on it
  layer(p, (q) => {
    q.rect(20, F + 20, 9, 2, CANVAS[2]);
    q.rect(23, F + 20, 3, 1, BLOOD[0]);
    q.rect(20, F + 22, 1, 2, W[0]);
    q.rect(28, F + 22, 1, 2, W[0]);
  });
  // the banner: a pole by the door, a cloth of red and white quarters (faded, frayed)
  layer(p, (q) => {
    q.rect(5, F - 16, 1, 30, W[1]);
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 7 - (j === 7 ? 2 : 0); i++) q.set(6 + i, F - 15 + j, (i < 3) !== j < 4 ? BLOOD[j < 2 ? 2 : 1] : j < 2 ? 0xc8c0aa : 0xa89e88);
  });
  rag(p, 30, F + 2, 12);
}

/** A Muster Stone (Muster.ts): a ring of three grey menhirs on trodden turf, a levy's banner pole in their midst flying the
 * holder's colours (a grey rag while nobody holds it). */
function muster(p: Pix, F: number) {
  layer(p, (q) => q.ellipse(16, F + 20, 15, 9, (x, y) => (hash2(x, y, 41) < 0.2 ? MOSS[0] : hash2(x, y, 42) < 0.5 ? 0x6a5a3a : 0x7a6a44)), false);
  // the back stone, then the two in front of the pole (so the pole stands among them)
  const menhir = (x: number, base: number, h: number, seed: number) =>
    layer(p, (q) => {
      for (let y = 0; y < h; y++) {
        const w = y < 2 ? 3 : y < 4 ? 5 : 6;
        const x0 = x - (w >> 1) + (y < 3 && hash2(seed, 1, 43) < 0.5 ? 1 : 0);
        q.rect(x0, base - h + y, w, 1, (xx) => (xx === x0 ? ST[3] : xx >= x0 + w - 2 ? ST[0] : hash2(xx, y, seed) < 0.12 ? MOSS[1] : ST[2]));
      }
      q.rect(x - 2, base - 1, 6, 1, ST[0]);
    });
  menhir(11, F + 14, 17, 1);
  rag(p, 22, F + 20, 28);
  menhir(5, F + 26, 14, 2);
  menhir(27, F + 25, 15, 3);
}

/** A Wayside Altar (Altars.ts): a low slab of old stone on two squat legs, worn offerings at its foot and a bronze bowl
 * on top where a flame still gutters (the emitter keeps it alive). */
function altar(p: Pix, F: number) {
  layer(p, (q) => q.ellipse(16, F + 19, 14, 8, (x, y) => (hash2(x, y, 51) < 0.25 ? MOSS[0] : hash2(x, y, 52) < 0.5 ? 0x6a5a3a : 0x7a6a44)), false);
  layer(p, (q) => {
    // the legs, then the slab: a lit top, a dressed face
    q.rect(7, F + 15, 5, 7, (x) => (x === 7 ? ST[3] : x === 11 ? ST[0] : ST[1]));
    q.rect(20, F + 15, 5, 7, (x) => (x === 20 ? ST[3] : x === 24 ? ST[0] : ST[1]));
    q.rect(4, F + 10, 24, 3, (x, y) => (y === F + 10 ? ST[4] : hash2(x, y, 53) < 0.1 ? MOSS[1] : ST[3]));
    q.rect(4, F + 13, 24, 3, (x, y) => ((x + (y === F + 14 ? 3 : 0)) % 7 === 6 ? ST[0] : hash2(x, y, 54) < 0.12 ? MOSS[1] : ST[2]));
    // a carved band of old marks along its face
    for (let x = 6; x < 26; x += 4) q.set(x, F + 14, VERD[0]);
  });
  // the bowl and its flame
  layer(p, (q) => {
    q.rect(12, F + 7, 8, 3, (x, y) => (y === F + 7 ? BRONZE[3] : x < 14 ? BRONZE[2] : BRONZE[1]));
    q.rect(14, F + 3, 4, 4, (x, y) => (y < F + 5 ? (x === 15 ? 0xfff0b0 : 0xffb040) : 0xe06a20));
    q.set(15, F + 2, 0xffd070);
  }, false);
  // offerings at its foot: a cup and a few stones
  layer(p, (q) => {
    q.rect(5, F + 22, 3, 2, BRONZE[2]);
    q.rect(24, F + 23, 2, 1, ST[3]);
    q.rect(27, F + 22, 2, 2, ST[2]);
  });
}

export const RUINS_HERO: Partial<Record<BuildingKey, Hero>> = {
  muster: hero(22, muster),
  altar: hero(8, altar, [{ x: 16, y: 3, kind: 'fire' }]),
  // (emitters stand from the footprint's top row F, as every hero's do: counted from the canvas top, the Watchfire's
  // flame burned halfway down the tower's face and the basins' motes rose out of the yard below them)
  pumphouse: hero(16, pumphouse, [{ x: 10, y: 22, kind: 'magic' }]),
  watchfire: hero(28, watchfire, [{ x: 16, y: -25, kind: 'fire' }]),
  mendinghouse: hero(10, mendinghouse, [{ x: 16, y: 15, kind: 'magic' }]),
  derrick: hero(26, derrick, [{ x: 14, y: -26, kind: 'smoke' }]),
  infirmary: hero(16, infirmary),
};
