/**
 * The Brotherhood of the Gnash's own buildings (src/core/Gnash.ts), cut from the Tuskborn's hides, logs and bones
 * (hero/horn.ts) with the green of Bitterium through all of it: the Construction Yurt and its crane, the Raven Tower's
 * hide ear, the Temple of Gnash, the Bitterium Refinery, the Obelisk of Night, the Power Drum and the Bitter Blossom.
 * The greens and the Obelisk's violet are magic, the one saturation the art direction allows besides the team's.
 */
import { Pix, hash2 } from '../Pix';
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { INK, TEAM as FTEAM, ball as fball, bar as fbar, column as fcolumn, layer as fl, slab as fslab, tone as ftone } from '../frames/kit';
import { W, BN, B1, B8, B5, T1, T2, T3, T5, GL, R, RD, RL, RX, layer, edges, hideRoof, logs, planks, doorway, boulders, tusk, smallSkull, banner, warDrum, pole, shadeFrom, yard, flaps, tent, greatHall, citadel } from './horn';

// Bitterium: deep → lit, and the glint, a step brighter and yellower than looks right raw (ART-BIBLE production fix 3:
// the screen grade takes a third off greens); the two lit steps sit in lighting.ts's MAGIC band and glow at night
const X = [0x3a6a24, 0x5ea42c, 0x82d83e, 0xaaff5a, 0xc8ffa0] as const;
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

/**
 * The Tusla Coil (ART-BIBLE §2, the approved style frame): a tarred mast on a cairn of field stone and logs, wound with
 * bronze rings that narrow upward to a bronze claw holding a Bitterium shard, green arcs crawling over it; team hides
 * lashed round the foot and bone stakes against the infantry. Its shard drawn a step brighter than the frame's, which
 * came out dull after the grade. The live arcs and the strike are the view's (fx/Arcs.ts).
 */
function tuslaCoil(): Pix {
  const p = new Pix(32, 66);
  const o = -4;
  const STONE = [0x2a2622, 0x3c3630, 0x504840, 0x665c50, 0x7c7262];
  const SOOT = [0x181412, 0x2a201c, 0x3c302a, 0x524238, 0x6a5848];
  const BRONZE = [0x2e2212, 0x4a3618, 0x6a4f22, 0x8c6c32, 0xb08e4a];
  const BONE = [0x4a4030, 0x6e6248, 0x948666, 0xb8aa86, 0xd4c8a4];
  fl(p, (l) => {
    fball(l, 16, 61 + o, 13, 7, STONE, 0.05);
    for (let k = 0; k < 9; k++) fball(l, 5 + k * 2.6 + hash2(k, 1, 4) * 2, 58 + o + hash2(k, 2, 4) * 6, 2.4 + hash2(k, 3, 4), 1.8, STONE, 0.1 + hash2(k, 4, 4) * 0.15);
  });
  fl(p, (l) => {
    fslab(l, [[4, 63 + o], [27, 62 + o], [27, 65 + o], [4, 66 + o]], SOOT, 0.6, 0.3);
    l.rect(4, 63 + o, 2, 3, BONE[1]);
    l.rect(26, 62 + o, 2, 3, BONE[1]);
  });
  // the mast, tarred, lashed with hide
  fl(p, (l) => {
    fcolumn(l, 16, 14 + o, 60 + o, (t) => 2 + t * 1.2, SOOT, 0.1);
    for (const y of [46, 52, 56]) for (let x = 13; x <= 19; x++) if (l.has(x, y + o)) l.set(x, y + o, x & 1 ? 0x523621 : 0x684a30);
  });
  // team hides round the foot, three of them lashed on (a team mass this big weathers to tar), a bone stake either side
  fl(p, (l) => {
    fslab(l, [[10, 48 + o], [14, 48 + o], [14, 57 + o], [12, 56 + o], [10, 58 + o]], FTEAM, 0.72, 0.6);
    fslab(l, [[15, 48 + o], [18, 48 + o], [18.6, 58 + o], [16, 59 + o], [15, 57 + o]], FTEAM, 0.62, 0.6);
    fslab(l, [[19, 48 + o], [22, 48 + o], [23, 58 + o], [21, 56 + o], [19, 57 + o]], FTEAM, 0.5, 0.6);
    for (const x of [14, 18]) l.line(x, 48 + o, x, 57 + o, BONE[1]);
    fbar(l, 4, 51 + o, 7, 60 + o, 1, BONE[3]);
    fbar(l, 27, 51 + o, 24, 60 + o, 1, BONE[2]);
    l.set(4, 50 + o, BONE[4]);
    l.set(27, 50 + o, BONE[4]);
  });
  // the coil: rings narrowing upward, the wire wound round each
  const ring = (l: Pix, cx: number, cy: number, rr: number) =>
    l.ellipse(cx, cy, rr, Math.max(1.6, rr * 0.3), (x, y, nx, ny) => {
      const d = Math.sqrt(nx * nx + ny * ny);
      if (d < 0.62 && ny < 0.2) return null;
      if (ny > 0.35) return BRONZE[d > 0.85 ? 0 : 1];
      return ftone(BRONZE, 0.62 - ny * 0.3 - nx * 0.3 - (x & 1 ? 0.14 : 0), x, y);
    });
  fl(p, (l) => {
    ring(l, 16, 44 + o, 9.5);
    ring(l, 16, 37 + o, 8);
    ring(l, 16, 31 + o, 6.5);
    ring(l, 16, 26 + o, 5);
  });
  // the crown: a bronze claw and its shard
  fl(p, (l) => {
    for (const [x0, x1] of [[11, 13], [21, 19]] as const) {
      l.line(16, 20 + o, x0, 15 + o, BRONZE[3]);
      l.line(x0, 15 + o, x1, 10 + o, BRONZE[2]);
    }
    l.rect(15, 17 + o, 3, 4, BRONZE[2]);
    for (let j = 0; j < 13; j++) {
      const half = Math.max(0.5, 2.8 * (1 - j / 13));
      for (let x = Math.round(16 - half); x <= Math.round(16 + half); x++) l.set(x, 17 + o - j, x < 16 ? X[3] : x === 16 ? X[2] : X[1]);
    }
    l.set(16, 5 + o, X[4]);
    l.set(15, 9 + o, X[4]);
    l.set(15, 12 + o, X[4]);
  });
  // the arcs crawling down to the rings
  fl(
    p,
    (l) => {
      let x = 14,
        y = 10 + o;
      for (const [dx, dy] of [[-2, 2], [-1, 2], [-2, 1], [-1, 3], [-2, 2], [1, 2]]) {
        l.line(x, y, x + dx, y + dy, X[3]);
        x += dx;
        y += dy;
      }
      x = 18;
      y = 12 + o;
      for (const [dx, dy] of [[2, 2], [1, 3], [3, 1], [0, 3], [2, 2]]) {
        l.line(x, y, x + dx, y + dy, X[2]);
        x += dx;
        y += dy;
      }
    },
    null,
  );
  return p;
}

// ---------------------------------------------------------------------------
// the production buildings that were the Tuskborn's: the Hand of Gnash, the Rocket Pit, the Hellipad

const GS = [0x181412, 0x2a201c, 0x3c302a, 0x524238, 0x6a5848];
const GZ = [0x2e2212, 0x4a3618, 0x6a4f22, 0x8c6c32, 0xb08e4a];
const GB = [0x4a4030, 0x6e6248, 0x948666, 0xb8aa86, 0xd4c8a4];
const GT = [0x2a2622, 0x3c3630, 0x504840, 0x665c50, 0x7c7262];
const KEG = [0x3a2414, 0x583a1e, 0x785636, 0x9a6c42, 0xb48452];
// the fist's bronze, polished: a wider ramp than the gear's, so it reads as metal from the field
const MB = [0x22160a, 0x4a3216, 0x7e5a2c, 0xb4863a, 0xecc878];

/** A crystal lamp: a shard in a bronze cage on a post, `h` px of post under it. */
function lamp(p: Pix, x: number, by: number, h: number) {
  fl(p, (l) => {
    l.rect(x, by - h, 2, h, T3);
    l.rect(x, by - h, 1, h, T2);
    l.rect(x - 1, by - h - 1, 4, 1, GZ[2]);
    l.rect(x - 1, by - h - 6, 4, 1, GZ[3]);
    l.line(x - 1, by - h - 5, x - 1, by - h - 2, GZ[1]);
    l.line(x + 2, by - h - 5, x + 2, by - h - 2, GZ[1]);
    l.rect(x, by - h - 5, 2, 4, X[3]);
    l.set(x, by - h - 5, X[4]);
    l.set(x + 1, by - h - 2, X[2]);
  });
}

/**
 * The Hand of Gnash: a long log hall under hide, and out of its roof a great bronze fist, knuckles to the sky, a
 * Bitterium shard clenched in it and the side's hide bound round the wrist (the Hand of Nod, as the Gnash would cast it).
 */
function handOfGnash(): Pix {
  const p = new Pix(48, 82);
  yard(p, 0, 74, 48, 8, 5);
  // the hall
  layer(p, (l) => {
    logs(l, 3, 56, 42, 22, false);
    shadeFrom(l, 34);
  });
  hideRoof(p, 24, 44, 23, 16, (t) => 0.35 + 0.65 * t, { ribs: 5, seams: 99, seed: 7, curve: 2 });
  doorway(p, 6, 64, 9, 14);
  doorway(p, 33, 64, 9, 14);
  // the forearm rising through the roof
  fl(p, (l) => {
    fcolumn(l, 24, 30, 56, (t) => 6 + t * 2, MB, 0.05);
    for (const x of [21, 27]) l.line(x, 40, x, 54, MB[1]);
  });
  // the shard clenched in the fist, breaking out above the knuckles (drawn first: the fingers close over its foot)
  fl(p, (l) => {
    shard(l, 24, 16, 15, 5, 1);
    l.set(23, 7, X[4]);
  });
  fl(p, (l) => {
    // the back of the hand round the fingers
    fslab(l, [[12, 14], [36, 14], [38, 30], [33, 36], [15, 36], [10, 30]], MB, 0.28, 0.3);
    // four fingers curled toward us, each a column lit from the left, the knuckle on top, the bend across the middle
    for (let i = 0; i < 4; i++) {
      const x0 = 12 + i * 6,
        top = i === 0 || i === 3 ? 14 : 12;
      for (let y = top; y <= 30; y++)
        for (let x = x0; x < x0 + 5; x++) {
          if ((y === top || y === 30) && (x === x0 || x === x0 + 4)) continue;
          const nx = (x - x0 - 2) / 2.5;
          const v = 0.7 - nx * 0.32 - ((y - top) / 18) * 0.25 - i * 0.05 + (y === 21 || y === 22 ? -0.3 : 0);
          l.set(x, y, ftone(MB, v, x, y));
        }
      l.set(x0 + 1, top, MB[4]);
      l.set(x0 + 1, top + 1, MB[4]);
      l.line(x0 + 5, top + 1, x0 + 5, 29, INK);
    }
    // the thumb across the front of the first two fingers
    for (let x = 9; x <= 25; x++) {
      const y = Math.round(31 - (x - 9) * 0.25);
      l.set(x, y - 2, MB[4]);
      l.set(x, y - 1, MB[3]);
      l.set(x, y, MB[2]);
      l.set(x, y + 1, MB[1]);
    }
    l.set(26, 26, MB[3]);
    l.set(26, 27, MB[2]);
    // a bone ring on the middle finger
    l.line(24, 18, 28, 18, GB[3]);
    l.set(24, 18, GB[4]);
  });
  // the side's hide bound round the wrist, lashed in bone
  fl(p, (l) => {
    fslab(l, [[15, 36], [33, 36], [33, 45], [24, 47], [15, 45]], FTEAM, 0.66, 0.5);
    l.line(15, 39, 33, 39, GB[1]);
    l.line(15, 43, 33, 43, GB[1]);
    for (const x of [18, 22, 26, 30]) l.set(x, 41, GB[3]);
  });
  lamp(p, 2, 78, 7);
  lamp(p, 44, 78, 7);
  banner(p, 40, 48, 22);
  return p;
}

/** A rocket lying from its tail (x0, y0) to its nose (x1, y1): a bronze tube lit along its top, a bone warhead, green fins. */
function rocket(l: Pix, x0: number, y0: number, x1: number, y1: number) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let k = 0; k <= n; k++) {
    const x = Math.round(x0 + ((x1 - x0) * k) / n),
      y = Math.round(y0 + ((y1 - y0) * k) / n);
    const nose = k > n - 3;
    l.set(x, y - 1, nose ? GB[4] : MB[4]);
    l.set(x, y, nose ? GB[3] : MB[2]);
    l.set(x, y + 1, nose ? GB[1] : MB[1]);
  }
  l.set(x0 - 1, y0 - 2, X[3]);
  l.set(x0 - 1, y0 + 2, X[2]);
  l.set(x0, y0 - 2, X[2]);
  l.set(x0, y0 + 2, X[1]);
}

/**
 * The Rocket Pit: a log-revetted pit dug into the ground, a launch ramp of two rails laid back at the sky over it
 * with its rockets on it, powder kegs bound in green, a hide awning over the filling bench.
 */
function rocketPit(): Pix {
  const p = new Pix(48, 66);
  yard(p, 0, 58, 48, 8, 9);
  // the bank thrown up round the pit, and the pit itself, staked round its lip
  fl(p, (l) => fball(l, 24, 48, 23, 11, GT, 0.05));
  fl(
    p,
    (l) => {
      l.ellipse(24, 48, 16, 7, (_x, _y, _nx, ny) => (ny < -0.4 ? T3 : ny < 0.2 ? T5 : 0x3a2a16));
      for (let a = 0; a < 14; a++) {
        const t = (a / 14) * Math.PI * 2;
        l.rect(Math.round(24 + Math.cos(t) * 16), Math.round(48 + Math.sin(t) * 7) - 3, 1, 3, Math.sin(t) > 0 ? T2 : T3);
      }
    },
    null,
  );
  // the filling bench under its hide awning, at the back left
  fl(p, (l) => {
    fslab(l, [[4, 24], [17, 24], [19, 31], [2, 31]], FTEAM, 0.6, 0.5);
    l.line(2, 31, 19, 31, GB[1]);
    l.rect(3, 31, 1, 9, T3);
    l.rect(18, 31, 1, 9, T3);
    l.rect(4, 36, 14, 3, T2);
    l.rect(6, 34, 3, 2, KEG[3]);
  });
  // the launch ramp: two rails on trestles from the pit up toward the sky, three rockets laid on it
  fl(p, (l) => {
    pole(l, 33, 50, 33, 30, T3, T5);
    pole(l, 41, 46, 41, 22, T3, T5);
    pole(l, 14, 52, 44, 14, T3, T5);
    pole(l, 19, 54, 47, 18, T3, T5);
    for (let k = 0; k < 3; k++) rocket(l, 18 + k * 4, 46 - k * 1, 34 + k * 4, 26 - k * 1);
  });
  // kegs, bound in Bitterium-green iron
  for (const [x, y] of [
    [5, 60],
    [10, 62],
    [43, 61],
  ] as const)
    fl(p, (l) => {
      fball(l, x, y - 3, 3, 3.6, KEG, 0.2);
      l.line(x - 3, y - 5, x + 3, y - 5, X[1]);
      l.line(x - 3, y - 1, x + 3, y - 1, X[1]);
    });
  lamp(p, 2, 56, 6);
  return p;
}

/**
 * The Hellipad: a raised log deck, the landing ring painted on it in bone with the snout of Gnash at its heart,
 * crystal lamps at the corners, a windsock in the side's colours and the fuel kegs stacked by the ramp.
 */
function hellipad(): Pix {
  const p = new Pix(48, 62);
  yard(p, 0, 54, 48, 8, 11);
  // the back lamps and the windsock stand behind the deck
  lamp(p, 3, 26, 4);
  lamp(p, 43, 26, 4);
  fl(p, (l) => {
    l.rect(38, 4, 1, 22, T3);
    l.set(38, 3, GB[4]);
    fslab(l, [[39, 4], [46, 6], [45, 9], [39, 8]], FTEAM, 0.62, 0.5);
  });
  // the deck: planks running across, the far edge lit, its front face of logs on their sides, on posts
  fl(p, (l) => {
    // (the planks run toward the eye, so the deck reads as lying flat, lit from above)
    for (let y = 24; y < 44; y++)
      for (let x = 2; x < 46; x++) {
        const plank = (x - 2) >> 2,
          seam = (x - 2) % 4 === 3;
        l.set(x, y, seam ? T2 : hash2(plank, (y + plank * 5) >> 3, 6) < 0.25 ? GL : T1);
      }
    l.line(2, 24, 45, 24, T2);
    for (let j = 0; j < 3; j++)
      for (let x = 2; x < 46; x++) {
        l.set(x, 44 + j * 2, x % 11 === 0 ? T5 : T3);
        l.set(x, 45 + j * 2, T5);
      }
    for (const x of [3, 16, 31, 44]) l.rect(x, 50, 2, 4, T5);
  });
  // the landing ring and the snout at its heart, in bone paint (worn)
  fl(
    p,
    (l) => {
      l.ellipse(24, 34, 16, 8.5, (x, y, nx, ny) => (Math.sqrt(nx * nx + ny * ny) > 0.8 && hash2(x, y, 3) > 0.15 ? GB[3] : null));
      l.ellipse(24, 34, 6.5, 4, (x, y) => (hash2(x, y, 4) > 0.1 ? GB[3] : null));
      l.ellipse(24, 34, 4.6, 2.6, T2);
      l.rect(22, 33, 1, 2, GS[0]);
      l.rect(26, 33, 1, 2, GS[0]);
    },
    null,
  );
  // the ramp up the left side
  fl(p, (l) => fslab(l, [[0, 46], [6, 42], [9, 54], [2, 56]], KEG, 0.5, 0.4));
  // kegs of the bitter fuel stacked on the ground at the right
  for (const [x, y] of [
    [40, 58],
    [45, 58],
    [42.5, 54],
  ] as const)
    fl(p, (l) => {
      fball(l, x, y, 2.6, 3, KEG, 0.2);
      l.line(Math.round(x - 2), Math.round(y - 1), Math.round(x + 2), Math.round(y - 1), X[1]);
    });
  lamp(p, 3, 46, 4);
  lamp(p, 33, 46, 4);
  return p;
}

export const GNASH_HERO: Partial<Record<BuildingKey, Hero>> = {
  hall: { top: 20, draw: constructionYurt, emitters: [{ x: 32, y: -2, kind: 'smoke' }] },
  keep: { top: 28, draw: ravenTower, emitters: [{ x: 32, y: 40, kind: 'smoke' }] },
  castle: { top: 24, draw: temple, emitters: [{ x: 31, y: -2, kind: 'magic' }] },
  refinery: { top: 12, draw: refinery, emitters: [{ x: 37, y: -10, kind: 'smoke' }, { x: 18, y: 8, kind: 'magic' }] },
  guardtower: { top: 28, draw: obelisk, emitters: [{ x: 16, y: -24, kind: 'magic' }] },
  cannontower: { top: 34, draw: tuslaCoil, emitters: [{ x: 16, y: -26, kind: 'magic' }] },
  farm: { top: 20, draw: powerDrum, emitters: [{ x: 16, y: -18, kind: 'magic' }] },
  mineworks: { top: 12, draw: blossom, emitters: [{ x: 24, y: 2, kind: 'magic' }] },
  barracks: { top: 34, draw: handOfGnash, emitters: [{ x: 24, y: -28, kind: 'magic' }] },
  mill: { top: 18, draw: rocketPit, emitters: [{ x: 24, y: 28, kind: 'smoke' }] },
  aviary: { top: 14, draw: hellipad, emitters: [{ x: 3, y: -6, kind: 'magic' }] },
};
