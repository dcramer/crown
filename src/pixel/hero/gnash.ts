/**
 * The Brotherhood of the Gnash's own buildings (src/core/Gnash.ts), cut from the Tuskborn's hides, logs and bones
 * (hero/horn.ts) with the green of Bitterium through all of it: the Construction Yurt and its crane, the Raven Tower's
 * hide ear, the Temple of Gnash, the Bitterium Refinery, the Obelisk of Night, the Power Drum and the Bitter Blossom.
 * The greens and the Obelisk's violet are magic, the one saturation the art direction allows besides the team's.
 */
import { Pix, hash2 } from '../Pix';
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { W, BN, B1, B8, B5, T1, T2, T3, T5, GL, G1, G2, G3, R, RD, RL, RX, layer, edges, hideRoof, logs, planks, doorway, boulders, tusk, smallSkull, banner, warDrum, pole, shadeFrom, yard, flaps, tent, greatHall, citadel } from './horn';

// Bitterium: deep → lit, and the glint
const X = [0x2e5a22, G3, G2, G1, 0xd8ffa8] as const;
// the Obelisk's night stone and its violet charge
const NS = [0x14121a, 0x26222e, 0x3a3446, 0x544c62] as const;
const VI = [0x4a2a6a, 0x7c529b, 0xa87ad0, 0xe0c8ff] as const;

/** A jagged Bitterium shard from (x, by) up `h` px, leaning `lean`: a lit left face, a shaded right, a glint at the tip. */
function shard(l: Pix, x: number, by: number, h: number, w: number, lean = 0) {
  for (let j = 0; j < h; j++) {
    const t = j / h;
    const half = Math.max(0.5, (w / 2) * (1 - t));
    const cx = x + lean * t;
    for (let i = Math.round(cx - half); i <= Math.round(cx + half); i++) l.set(i, by - j, i < cx - 0.5 ? X[3] : i < cx + 0.5 ? X[2] : X[1]);
  }
  l.set(Math.round(x + lean), by - h + 1, X[4]);
}

/** A cluster of shards on the ground at (cx, by), `n` of them, `h` px for the tallest. */
function cluster(p: Pix, cx: number, by: number, n: number, h: number, seed = 1) {
  layer(p, (l) => {
    for (let i = 0; i < n; i++) {
      const dx = (hash2(i, 1, seed) - 0.5) * n * 3;
      const hh = Math.max(3, Math.round(h * (0.5 + hash2(i, 2, seed) * 0.5)));
      shard(l, Math.round(cx + dx), by - Math.round(hash2(i, 3, seed) * 2), hh, 2 + Math.round(hash2(i, 4, seed) * 2), Math.round((hash2(i, 5, seed) - 0.5) * 4));
    }
  });
}

// ---------------------------------------------------------------------------

/** The Construction Yurt: the great hide hall, a timber crane over it lifting a crate, crystal lamps by the door. */
function constructionYurt(): Pix {
  const p = new Pix(64, 84);
  // the crane's mast and back leg, behind the hall
  layer(p, (l) => {
    pole(l, 52, 60, 55, 2);
    pole(l, 61, 58, 56, 4, T3, T5);
  });
  p.blit(greatHall(), 0, 0);
  // the boom out over the roof, a rope down to a crate swinging above the smoke hole
  layer(p, (l) => {
    l.line(56, 3, 22, 8, T2);
    l.line(56, 4, 22, 9, T3);
    l.rect(55, 1, 3, 3, T1);
    l.line(56, 3, 60, 18, B8);
  });
  layer(p, (l) => {
    l.rect(24, 9, 1, 6, B8);
    l.rect(20, 15, 9, 6, T1);
    l.rect(20, 15, 9, 1, GL);
    l.rect(20, 20, 9, 1, T3);
    l.line(20, 15, 28, 20, T3);
  });
  // a lashed ladder up the mast
  layer(p, (l) => {
    for (let y = 14; y < 58; y += 4) l.rect(52, y, 4, 1, T3);
  }, false);
  // Bitterium lamps on stakes either side of the door
  for (const x of [20, 43]) {
    layer(p, (l) => {
      l.rect(x, 70, 1, 12, T3);
      l.rect(x - 1, 66, 3, 4, X[2]);
      l.set(x - 1, 66, X[4]);
      l.set(x + 1, 69, X[1]);
    });
  }
  return p;
}

/** The Raven Tower: a tall log tower over a hide hut, a great stretched-hide ear turning on its top, ravens on the rail. */
function ravenTower(): Pix {
  const p = new Pix(64, 92);
  yard(p, 2, 80, 60, 10, 41);
  boulders(p, 6, 74, 52, 9, 42);
  // the hut at its foot
  hideRoof(p, 31.5, 52, 27, 22, tent, { ribs: 4, seams: 7, seed: 43 });
  flaps(p, 6, 58, 72);
  layer(p, (l) => {
    logs(l, 8, 74, 48, 8, false);
    shadeFrom(l, 46);
  });
  doorway(p, 26, 74, 12, 9, false);
  // the tower: four splayed legs, braced, a plank deck
  layer(p, (l) => {
    pole(l, 18, 60, 24, 22);
    pole(l, 45, 60, 39, 22);
    l.line(21, 52, 41, 34, T3);
    l.line(42, 52, 22, 34, T3);
    l.line(23, 34, 40, 26, T2);
  });
  layer(p, (l) => planks(l, 17, 18, 30, 6));
  layer(p, (l) => {
    for (const x of [18, 26, 37, 45]) l.rect(x, 13, 1, 5, T3);
    l.rect(18, 13, 28, 1, T2);
  });
  // the ear: a tilted dish of hide on a bent frame, the rim lashed with sinew, a bone at its heart
  layer(p, (l) => {
    l.rect(31, 6, 2, 12, T3);
    l.ellipse(32, 5, 13, 6, (x, y, nx, ny) => (nx * nx + ny * ny > 0.75 ? T3 : ny < -0.2 ? RL : nx > 0.4 ? RD : R));
    for (let x = 21; x < 44; x += 3) l.set(x, 5 + Math.round(Math.abs(x - 32) * 0.2), RX);
  });
  layer(p, (l) => {
    l.rect(31, 3, 3, 3, BN);
    l.set(31, 3, W);
  });
  // ravens: black on the rail and one on the rim
  const raven = (x: number, y: number) =>
    layer(p, (l) => {
      l.rect(x, y, 3, 2, NS[1]);
      l.set(x + 3, y - 1, NS[2]);
      l.set(x - 1, y + 1, NS[0]);
      l.set(x + 3, y, GL);
    }, false);
  raven(20, 11);
  raven(40, 11);
  raven(42, 2);
  banner(p, 4, 56, 24);
  return p;
}

/** The Temple of Gnash: the black citadel, its hall crowned with a spire of raw Bitterium that glows. */
function temple(): Pix {
  const p = new Pix(64, 88);
  p.blit(citadel(), 0, 0);
  // the crown of crystal over the smoke hole, ringed with tusks
  layer(p, (l) => {
    shard(l, 31, 22, 20, 6, 0);
    shard(l, 26, 22, 12, 4, -3);
    shard(l, 37, 22, 13, 4, 3);
  });
  tusk(p, 23, 24, 9, -1, 2);
  tusk(p, 40, 24, 9, 1, 2);
  // green light spilling down the gate
  layer(p, (l) => {
    for (let x = 26; x < 38; x += 2) l.set(x, 79, X[2]);
  }, false);
  return p;
}

/** The Bitterium Refinery: a hopper ramp the Hogvesters back up to, a great vat of green boiling under hide, pipes to a stack. */
function refinery(): Pix {
  const p = new Pix(48, 60);
  yard(p, 0, 50, 48, 10, 51);
  // the stack at the back
  layer(p, (l) => {
    l.rect(34, 2, 6, 30, B8);
    l.rect(34, 2, 2, 30, B1);
    l.rect(38, 2, 2, 30, B5);
    for (const y of [8, 18, 28]) l.rect(33, y, 8, 2, B5);
  });
  // the vat: staves bound in iron, its top boiling green
  layer(p, (l) => {
    for (let y = 20; y < 46; y++) for (let x = 6; x < 30; x++) l.set(x, y, x < 9 ? T2 : x > 26 ? T5 : (x - 6) % 4 === 1 ? T5 : T3);
    for (const y of [24, 34, 43]) for (let x = 6; x < 30; x++) l.set(x, y, x < 9 ? B1 : x > 26 ? B5 : B8);
    l.ellipse(18, 20, 12, 4, (x, y, nx, ny) => (nx * nx + ny * ny > 0.7 ? T5 : ny < -0.2 ? X[3] : nx > 0.3 ? X[1] : X[2]));
  });
  layer(p, (l) => {
    for (const [x, y] of [[14, 18], [20, 19], [24, 17]] as const) {
      l.set(x, y, X[4]);
      l.set(x, y - 2, X[3]);
    }
  }, false);
  // a hide hood over half the vat, on poles
  layer(p, (l) => {
    l.rect(4, 12, 1, 12, T3);
    l.rect(31, 10, 1, 14, T3);
  });
  layer(p, (l) => {
    l.poly([[2, 16], [32, 12], [26, 4], [8, 6]], R);
    for (let y = 4; y < 16; y++) for (let x = 0; x < 34; x++) if (l.has(x, y) && (x + y) % 7 === 0) l.set(x, y, RD);
    edges(l, R, RL, RX);
  });
  // a pipe from the vat to the stack
  layer(p, (l) => {
    l.rect(29, 30, 6, 3, B8);
    l.rect(29, 30, 6, 1, B1);
  });
  // the hopper ramp in front, where a Hogvester tips its load, and the spill of crystal at its foot
  layer(p, (l) => {
    l.poly([[22, 58], [46, 58], [46, 44], [30, 44]], T2);
    for (let x = 24; x < 46; x += 4) l.line(x, 57, x + 4, 45, T3);
    l.rect(30, 44, 16, 2, T1);
  });
  cluster(p, 38, 50, 4, 5, 52);
  cluster(p, 8, 54, 3, 5, 53);
  banner(p, 42, 24, 20);
  return p;
}

/** The Obelisk of Night: a tall needle of black stone on a tusk-ringed plinth, a violet stone at its tip. */
function obelisk(): Pix {
  const p = new Pix(32, 60);
  boulders(p, 2, 50, 28, 8, 61);
  layer(p, (l) => {
    l.poly([[11, 50], [21, 50], [19, 10], [13, 10]], NS[1]);
    l.poly([[13, 10], [19, 10], [16, 3]], NS[2]);
    // a lit left face and a near-black right
    for (let y = 3; y < 50; y++)
      for (let x = 0; x < 32; x++) {
        if (!l.has(x, y)) continue;
        if (x < 15) l.set(x, y, NS[2]);
        else if (x > 17) l.set(x, y, NS[0]);
      }
    // carved runes down the face, faintly violet
    for (let y = 16; y < 46; y += 6) {
      l.set(14, y, VI[0]);
      l.set(14, y + 1, VI[1]);
    }
  });
  // the violet charge at its tip
  layer(p, (l) => {
    l.poly([[16, 0], [19, 5], [16, 9], [13, 5]], VI[2]);
    l.set(15, 3, VI[3]);
    l.set(17, 6, VI[1]);
  });
  tusk(p, 7, 52, 10, -1, 2);
  tusk(p, 25, 52, 10, 1, 2);
  smallSkull(p, 16, 46);
  return p;
}

/** The Power Drum: a great war drum on a timber frame, a lightning rod over it crackling green, the team hoop round its foot. */
function powerDrum(): Pix {
  const p = new Pix(32, 52);
  yard(p, 1, 42, 30, 9, 71);
  layer(p, (l) => {
    pole(l, 3, 48, 6, 10);
    pole(l, 28, 48, 25, 10, T3, T5);
    l.rect(5, 10, 22, 2, T2);
  });
  warDrum(p, 16, 47, 20, 18);
  // the rod: an iron spike over the frame, green sparks dancing off it
  layer(p, (l) => {
    l.rect(15, 0, 2, 11, B8);
    l.set(15, 0, B1);
  });
  layer(p, (l) => {
    for (const [x, y] of [[13, 3], [19, 5], [12, 7], [20, 1]] as const) l.set(x, y, X[3]);
    l.set(18, 3, X[4]);
  }, false);
  return p;
}

/** The Bitter Blossom: a thorny flower of crystal broken up out of the vein, its petals jagged shards, its heart aglow. */
function blossom(): Pix {
  const p = new Pix(48, 60);
  // the vein's rocks torn open
  boulders(p, 2, 50, 44, 9, 81);
  cluster(p, 8, 52, 4, 8, 82);
  cluster(p, 40, 53, 4, 7, 83);
  // the petals: great shards fanning out from the heart, the back ones darker
  layer(p, (l) => {
    for (const [lean, h] of [[-14, 22], [14, 22], [-6, 30], [6, 30], [0, 34]] as const) shard(l, 24, 44, h, 7, lean);
  });
  layer(p, (l) => {
    for (const [lean, h, x] of [[-18, 14, 18], [18, 14, 30], [-9, 18, 21], [9, 18, 27]] as const) shard(l, x, 48, h, 6, lean);
  });
  // a crown of thorns (bone-pale) round the heart
  layer(p, (l) => {
    for (let i = 0; i < 7; i++) {
      const x = 16 + i * 3;
      l.line(x, 46, x + (i % 2 ? 2 : -2), 40, i % 2 ? B1 : BN);
    }
  });
  // the glowing heart
  layer(p, (l) => {
    l.ellipse(24, 44, 5, 3, (x, y, nx, ny) => (nx * nx + ny * ny < 0.3 ? X[4] : X[3]));
  });
  return p;
}

export const GNASH_HERO: Partial<Record<BuildingKey, Hero>> = {
  hall: { top: 20, draw: constructionYurt, emitters: [{ x: 32, y: -2, kind: 'smoke' }] },
  keep: { top: 28, draw: ravenTower, emitters: [{ x: 32, y: 40, kind: 'smoke' }] },
  castle: { top: 24, draw: temple, emitters: [{ x: 31, y: -2, kind: 'magic' }] },
  refinery: { top: 12, draw: refinery, emitters: [{ x: 37, y: -10, kind: 'smoke' }, { x: 18, y: 8, kind: 'magic' }] },
  guardtower: { top: 28, draw: obelisk, emitters: [{ x: 16, y: -24, kind: 'magic' }] },
  farm: { top: 20, draw: powerDrum, emitters: [{ x: 16, y: -18, kind: 'magic' }] },
  mineworks: { top: 12, draw: blossom, emitters: [{ x: 24, y: 2, kind: 'magic' }] },
};
