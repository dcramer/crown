/**
 * The Brotherhood of the Gnash's own buildings (src/core/Gnash.ts), cut from the Tuskborn's hides, logs and bones
 * (hero/horn.ts) with the green of Bitterium through all of it: the Construction Yurt and its crane, the Raven Tower's
 * hide ear, the Temple of Gnash, the Bitterium Refinery, the Obelisk of Night, the Power Drum and the Bitter Blossom.
 * The greens and the Obelisk's violet are magic, the one saturation the art direction allows besides the team's.
 */
import { Pix, hash2 } from '../Pix';
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { siteSprite } from './construction';
import { INK, TEAM as FTEAM, ball as fball, bar as fbar, column as fcolumn, layer as fl, slab as fslab, tone as ftone } from '../frames/kit';
import { W, BN, B1, B8, B5, T1, T2, T3, T5, GL, R, RD, RL, RX, layer, hideRoof, logs, planks, doorway, boulders, tusk, smallSkull, banner, warDrum, pole, shadeFrom, yard, flaps, tent, greatHall, citadel, cone, skull, tuskArch } from './horn';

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

/**
 * The side's dye on a hide: lit from the upper left and only a step darker at its hem, so it holds as one mass of the
 * side's colour. (Shaded down to the ramp's darkest step, the lower half of every hide sank into the timber by day and
 * the night stone after dark, and a Gnash base could not be told by its side: tools/audit/teamcheck.mjs.)
 */
function dyed(l: Pix, pts: [number, number][], v = 0.72) {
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
  l.poly(pts, (x, y) => ftone(FTEAM, v + 0.12 * (0.5 - (x - x0) / Math.max(1, x1 - x0)) - (0.2 * (y - y0)) / Math.max(1, y1 - y0), x, y));
}

/** A war-hide in the side's dye hung from a timber bar at (x, y), `w` wide and `h` long to a swallowtail, pegged in bone. */
function warHide(p: Pix, x: number, y: number, w: number, h: number, v = 0.72) {
  fl(p, (l) => {
    dyed(l, [[x, y + 1], [x + w, y + 1], [x + w, y + h], [x + w / 2, y + h - 2], [x, y + h]], v);
    l.rect(x - 1, y, w + 2, 1, T3);
    l.set(x - 1, y, GB[3]);
    l.set(x + w, y, GB[3]);
    // a great one bears the horns of Gnash in bone, high on its face
    if (w >= 10) {
      const cx = x + Math.floor(w / 2),
        sy = y + 3;
      for (const [dx, dy] of [[-3, 0], [2, 0], [-3, 1], [2, 1], [-2, 2], [1, 2], [-1, 3], [0, 3]] as const) l.set(cx + dx, sy + dy, dy < 2 ? GB[4] : GB[3]);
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
  // the side's war-hides on the walls either side of the arch (the eave's flaps alone were a line, and the hall the one
  // building a side is told by)
  warHide(p, 9, 51, 8, 12);
  warHide(p, 47, 51, 8, 12, 0.66);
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
  // the side's great hide hung under the deck, between the legs
  warHide(p, 26, 24, 12, 13);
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
  // the side's war-hides down both towers, under their slits (the wall's two small hides and the eave's flaps were all
  // its colour, and blue sank into the black stone)
  warHide(p, 3, 35, 10, 14);
  warHide(p, 51, 35, 10, 14, 0.66);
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
    // in the side's dye (in the art pack's red, a hood this size weathered to tar, weather.ts)
    dyed(l, [[2, 16], [32, 12], [26, 4], [8, 6]], 0.7);
    for (let y = 4; y < 16; y++) for (let x = 0; x < 34; x++) if (l.has(x, y) && (x + y) % 9 === 0) l.set(x, y, FTEAM[2]);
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
  // the side's hide nailed to the needle (it bore no colour at all: whose it was could not be told)
  warHide(p, 12, 30, 8, 13);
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
  // the side's hide hung from the frame over the drum (the drum's hoop alone was too thin to carry a side)
  warHide(p, 10, 11, 12, 12);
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
  // the side's claim: a war-hide on a bone stake driven into the torn rock beside it (the Blossom bore no colour at all)
  layer(p, (l) => {
    l.rect(45, 24, 1, 28, GB[2]);
    l.set(45, 23, GB[4]);
  });
  warHide(p, 37, 25, 8, 12);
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
    dyed(l, [[10, 48 + o], [14, 48 + o], [14, 57 + o], [12, 56 + o], [10, 58 + o]], 0.78);
    dyed(l, [[15, 48 + o], [18, 48 + o], [18.6, 58 + o], [16, 59 + o], [15, 57 + o]], 0.72);
    dyed(l, [[19, 48 + o], [22, 48 + o], [23, 58 + o], [21, 56 + o], [19, 57 + o]], 0.64);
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
const MB = [0x24160a, 0x4e3210, 0x8a601c, 0xc08a34, 0xf4d488];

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
      // a specular streak down each finger and a dark reflected edge: metal, not timber
      l.line(x0 + 1, top, x0 + 1, 19, MB[4]);
      l.line(x0 + 1, 24, x0 + 1, 28, MB[3]);
      l.line(x0 + 4, top + 2, x0 + 4, 29, MB[1]);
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
    dyed(l, [[15, 36], [33, 36], [33, 45], [24, 47], [15, 45]], 0.74);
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
    const nose = k > n - 4,
      band = k === 4 || k === n - 5;
    l.set(x - 1, y, nose ? GB[4] : band ? GS[1] : MB[4]);
    l.set(x, y, nose ? GB[3] : band ? GS[1] : MB[3]);
    l.set(x + 1, y, nose ? GB[2] : band ? GS[0] : MB[1]);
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
    dyed(l, [[4, 24], [17, 24], [19, 31], [2, 31]], 0.72);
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
  });
  // each rocket in its own outline, so two side by side stay two
  for (let k = 0; k < 2; k++) fl(p, (l) => rocket(l, 17 + k * 7, 47 - k * 2, 31 + k * 7, 29 - k * 2));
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
  lamp(p, 3, 32, 4);
  lamp(p, 43, 32, 4);
  fl(p, (l) => {
    l.rect(38, 6, 1, 26, T3);
    l.set(38, 5, GB[4]);
    // (a windsock as big as a hand, so the pad shows its side from across the field)
    dyed(l, [[39, 6], [47, 8], [47, 13], [39, 15]], 0.74);
  });
  // the deck: planks running across, the far edge lit, its front face of logs on their sides, on posts
  fl(p, (l) => {
    // (the planks run toward the eye, so the deck reads as lying flat, lit from above)
    for (let y = 31; y < 44; y++)
      for (let x = 2; x < 46; x++) {
        const plank = (x - 2) >> 2,
          seam = (x - 2) % 4 === 3;
        l.set(x, y, seam ? T2 : hash2(plank, (y + plank * 5) >> 2, 6) < 0.25 ? GL : T1);
      }
    l.line(2, 30, 45, 30, T2);
    l.line(3, 31, 44, 31, GL);
    for (let j = 0; j < 4; j++)
      for (let x = 2; x < 46; x++) {
        l.set(x, 44 + j * 2, j === 0 ? T2 : x % 11 === 0 ? T5 : T3);
        l.set(x, 45 + j * 2, 0x3a2a16);
      }
    for (const x of [3, 16, 31, 44]) l.rect(x, 52, 2, 3, T5);
  });
  // the deck's shadow on the ground under its front
  fl(p, (l) => l.rect(4, 55, 40, 1, 0x2a2418), null);
  // the landing ring and the snout at its heart, in bone paint (worn)
  fl(
    p,
    (l) => {
      l.ellipse(24, 37, 17, 5.6, (x, y, nx, ny) => (Math.sqrt(nx * nx + ny * ny) > 0.8 && hash2(x, y, 3) > 0.15 ? GB[3] : null));
      // the snout in the side's paint, inside its bone ring
      l.ellipse(24, 37, 8, 3.2, (x, y) => (hash2(x, y, 4) > 0.1 ? GB[3] : null));
      l.ellipse(24, 37, 6.6, 2.4, (x, y, nx) => ftone(FTEAM, 0.76 - nx * 0.12, x, y));
      l.rect(22, 37, 1, 1, GS[0]);
      l.rect(26, 37, 1, 1, GS[0]);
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

// ---------------------------------------------------------------------------
// the rest of the base: the Bloodforge, Boar Pens, Shrine of the Hand, Alchemist Den, Altar of Blood, Lookout, Spirit Well

// blood, kept under the red-to-cyan pass's reach (side 0's art turns any bright red to its team colour)
const BLOOD = [0x2a0c0a, 0x40100c, 0x5a1410] as const;
// the boar's hide and the night stone, as the units wear them
const HOG = [0x1a1410, 0x2c221c, 0x40322a, 0x564438, 0x6e5a4a];

/** A bronze brazier on three legs at (cx, by), a Bitterium flame in it. */
function brazier(p: Pix, cx: number, by: number) {
  fl(p, (l) => {
    l.line(cx - 3, by, cx - 1, by - 4, GS[1]);
    l.line(cx + 3, by, cx + 1, by - 4, GS[1]);
    l.line(cx, by, cx, by - 4, GS[2]);
    l.ellipse(cx, by - 5, 3.6, 1.8, (x, y, nx, ny) => ftone(MB, 0.6 - nx * 0.4 + (ny < 0 ? 0.2 : -0.1), x, y));
  });
  fl(
    p,
    (l) => {
      for (let j = 0; j < 6; j++) {
        const half = Math.max(0, 2.4 * (1 - j / 6));
        for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) l.set(x, by - 6 - j, j > 3 ? X[2] : x === cx ? X[4] : X[3]);
      }
    },
    null,
  );
}

// the hand burnt through the Shrine's stone: four fingers spread, the thumb out, light pouring through it
const HAND = [
  '.....##......',
  '..##.##.##...',
  '..##.##.##...',
  '..##.##.##.##',
  '..##.##.##.##',
  '..##.##.##.##',
  '..###########',
  '#.###########',
  '##.##########',
  '.############',
  '..##########.',
  '..##########.',
  '...########..',
  '....######...',
];

/** The hand print at (x, y), its top-left: an edge of deep crystal round a hollow full of Bitterium light. */
function handPrint(l: Pix, x: number, y: number) {
  const on = (i: number, j: number) => HAND[j]?.[i] === '#';
  for (let j = 0; j < HAND.length; j++)
    for (let i = 0; i < HAND[j].length; i++) {
      if (!on(i, j)) continue;
      const edge = !on(i + 1, j) || !on(i - 1, j) || !on(i, j + 1) || !on(i, j - 1);
      const heart = j >= 8 && j <= 10 && i >= 5 && i <= 8;
      l.set(x + i, y + j, edge ? X[1] : heart ? X[4] : X[3]);
    }
}

/**
 * The Bloodforge: a stone furnace domed like a kiln, its mouth white-hot with Bitterium fire, a bronze-banded stack
 * over it, the anvil and the quench trough before it, cleavers racked under a hide lean-to.
 */
function bloodforge(): Pix {
  const p = new Pix(48, 70);
  yard(p, 0, 62, 48, 8, 13);
  // the lean-to and its rack, at the right
  layer(p, (l) => {
    logs(l, 28, 42, 18, 22, false);
    shadeFrom(l, 40);
  });
  hideRoof(p, 37, 30, 11, 14, cone, { ribs: 3, seams: 99, seed: 4 });
  fl(p, (l) => {
    l.rect(29, 50, 16, 1, T3);
    for (let k = 0; k < 4; k++) {
      const x = 31 + k * 4;
      l.rect(x, 51, 1, 8, T3);
      l.rect(x - 1, 47, 3, 4, GB[3 - (k & 1)]);
      l.set(x - 1, 47, GB[4]);
    }
  });
  // the stack behind the furnace: stone, banded in bronze
  fl(p, (l) => {
    fcolumn(l, 14, 6, 40, 3.6, GT, 0.15);
    for (const y of [10, 20, 30]) {
      l.line(10, y, 18, y, MB[3]);
      l.line(10, y + 1, 18, y + 1, MB[1]);
      l.set(11, y, MB[4]);
    }
    l.rect(10, 5, 9, 2, GS[1]);
  });
  // the furnace
  fl(p, (l) => fball(l, 16, 48, 14, 12, GT, 0.12));
  fl(p, (l) => {
    for (let a = 0; a < 7; a++) {
      const t = Math.PI * (0.15 + (a / 6) * 0.7);
      l.rect(Math.round(16 - Math.cos(t) * 8), Math.round(52 - Math.sin(t) * 8), 2, 2, GT[1 + (a & 1)]);
    }
    l.ellipse(16, 53, 6, 5, (x, y, nx, ny) => {
      if (ny > 0.55) return GS[1];
      const d = Math.sqrt(nx * nx + ny * ny);
      return d < 0.45 ? X[4] : d < 0.75 ? X[3] : X[1];
    });
  });
  // the anvil and the trough before it
  fl(p, (l) => {
    l.rect(30, 61, 10, 2, GS[2]);
    l.rect(32, 63, 6, 3, GS[1]);
    l.rect(29, 60, 12, 1, GS[3]);
    l.rect(29, 60, 3, 1, GS[4]);
    l.line(36, 58, 41, 54, T3);
    l.rect(40, 52, 3, 3, GS[3]);
  });
  fl(p, (l) => {
    l.rect(2, 62, 10, 4, KEG[2]);
    l.rect(2, 62, 10, 1, KEG[4]);
    l.rect(3, 63, 8, 1, 0x2c3a30);
  });
  fl(p, (l) => dyed(l, [[19, 34], [26, 34], [26, 44], [22, 42], [19, 44]]));
  lamp(p, 45, 68, 5);
  return p;
}

/**
 * The Boar Pens: a long hide-roofed stall, its gate under an arch of tusks with a war boar looking out, and a pen of
 * rails before it trodden to mud.
 */
function boarPens(): Pix {
  const p = new Pix(48, 64);
  yard(p, 0, 46, 48, 18, 17);
  // the stall
  layer(p, (l) => {
    logs(l, 3, 28, 42, 20, false);
    shadeFrom(l, 34);
  });
  hideRoof(p, 24, 14, 23, 16, (t) => 0.3 + 0.7 * t, { ribs: 6, seams: 99, seed: 11, curve: 2 });
  // the gate, dark, and the boar in it: a broad snout, two tusks, small eyes
  doorway(p, 16, 32, 16, 16, false);
  fl(p, (l) => {
    fball(l, 24, 42, 6, 5, HOG, 0.15);
    fball(l, 24, 45, 3.4, 2.6, HOG, 0.3);
    l.rect(22, 45, 1, 1, GS[0]);
    l.rect(26, 45, 1, 1, GS[0]);
    l.set(21, 40, 0xc8a040);
    l.set(27, 40, 0xc8a040);
    for (const s of [-1, 1]) {
      l.line(24 + s * 4, 46, 24 + s * 6, 43, GB[4]);
      l.set(24 + s * 6, 42, GB[3]);
    }
  });
  tuskArch(p, 14, 34, 48, 22, 3);
  fl(p, (l) => dyed(l, [[17, 26], [31, 26], [31, 32], [24, 34], [17, 32]], 0.74));
  // the pen: posts and two rails, open at the gate
  fl(p, (l) => {
    for (const x of [2, 9, 16, 31, 38, 45]) l.rect(x, 50, 2, 12, T3);
    for (const [x0, x1] of [
      [2, 17],
      [31, 46],
    ])
      for (const y of [52, 57]) {
        l.line(x0, y, x1, y, T2);
        l.line(x0, y + 1, x1, y + 1, T5);
      }
  });
  // a trough at the corner
  fl(p, (l) => {
    l.rect(37, 59, 8, 3, KEG[2]);
    l.rect(37, 59, 8, 1, KEG[4]);
  });
  lamp(p, 2, 48, 6);
  lamp(p, 45, 48, 6);
  return p;
}

/**
 * The Shrine of the Hand: a slab of night stone on a stepped plinth, a hand print burnt through it in Bitterium light,
 * braziers either side and the side's drapes on bone stakes behind.
 */
function shrineOfTheHand(): Pix {
  const p = new Pix(48, 64);
  yard(p, 0, 56, 48, 8, 19);
  for (const x of [5, 42])
    fl(p, (l) => {
      l.rect(x, 18, 1, 26, GB[2]);
      l.set(x, 17, GB[4]);
      dyed(l, [[x + 1, 19], [x + 5, 20], [x + 5, 30], [x + 3, 28], [x + 1, 31]]);
    });
  // the plinth, two steps
  fl(p, (l) => {
    fslab(l, [[6, 46], [42, 46], [46, 54], [2, 54]], GT, 0.5, 0.3);
    fslab(l, [[11, 40], [37, 40], [40, 47], [8, 47]], GT, 0.62, 0.3);
    l.line(2, 54, 46, 54, GT[0]);
  });
  // the slab, leaning back a little, its top broken
  fl(p, (l) => {
    l.poly([[13, 42], [35, 42], [33, 8], [28, 5], [22, 7], [16, 4], [15, 9]], NS[1]);
    for (let y = 4; y < 42; y++)
      for (let x = 13; x < 36; x++) {
        if (!l.has(x, y)) continue;
        const k = x < 16 ? 3 : x > 31 ? 0 : hash2(x >> 1, y >> 2, 8) < 0.15 ? 2 : 1;
        l.set(x, y, NS[k]);
      }
  });
  fl(p, (l) => handPrint(l, 18, 16), null);
  brazier(p, 9, 48);
  brazier(p, 39, 48);
  return p;
}

/**
 * The Alchemist Den: a hide-roofed shed and, beside it, a great bronze still: the kettle, its coiled neck to a
 * condenser, Bitterium dripping green into a vat; kegs stacked against the wall.
 */
function alchemistDen(): Pix {
  const p = new Pix(48, 62);
  yard(p, 0, 54, 48, 8, 23);
  layer(p, (l) => {
    logs(l, 2, 34, 26, 22, false);
    shadeFrom(l, 22);
  });
  hideRoof(p, 15, 20, 14, 16, cone, { ribs: 4, seams: 99, seed: 5 });
  doorway(p, 9, 44, 9, 12);
  // the side's hide on the shed wall beside the door (the den showed no side but a roof's edge)
  warHide(p, 19, 37, 8, 12);
  // the kettle on its firebox
  fl(p, (l) => {
    l.rect(29, 48, 14, 8, GT[1]);
    l.rect(29, 48, 14, 1, GT[3]);
    l.rect(33, 51, 6, 4, X[1]);
    l.rect(34, 52, 4, 2, X[3]);
  });
  fl(p, (l) => {
    fball(l, 36, 40, 9, 8, MB, 0.15);
    l.ellipse(36, 32, 4, 2, (x, y, nx) => ftone(MB, 0.7 - nx * 0.4, x, y));
    l.rect(35, 27, 2, 4, MB[2]);
    l.set(35, 27, MB[4]);
    // rivets round its belly
    for (let k = 0; k < 6; k++) l.set(29 + k * 3, 41 + (k === 0 || k === 5 ? -1 : 0), MB[4]);
  });
  // the neck: up, over, and down in a coil to the condenser
  fl(p, (l) => {
    l.line(36, 27, 40, 22, MB[3]);
    l.line(40, 22, 45, 24, MB[3]);
    l.line(45, 24, 45, 36, MB[2]);
    for (const y of [28, 31, 34]) l.line(43, y, 47, y + 1, MB[3]);
  });
  fl(p, (l) => {
    fball(l, 44, 46, 3.4, 5, MB, 0.1);
    l.set(44, 52, X[3]);
  });
  // the vat it drips into
  fl(p, (l) => {
    fball(l, 44, 56, 3.4, 3.4, KEG, 0.2);
    l.ellipse(44, 53.5, 2.4, 1, X[2]);
    l.set(43, 53, X[4]);
  });
  for (const [x, y] of [
    [24, 58],
    [28, 59],
    [26, 54],
  ] as const)
    fl(p, (l) => {
      fball(l, x, y, 2.6, 3, KEG, 0.2);
      l.line(x - 2, y - 1, x + 2, y - 1, X[1]);
    });
  lamp(p, 2, 58, 5);
  return p;
}

/**
 * The Altar of Blood: a stepped stone altar under an arch of great tusks, the slab black with old blood, a boar's
 * skull set on it, Bitterium shards at its corners and braziers burning either side.
 */
function altarOfBlood(): Pix {
  const p = new Pix(48, 66);
  yard(p, 0, 58, 48, 8, 29);
  tuskArch(p, 8, 40, 46, 34, 4);
  // the steps
  fl(p, (l) => {
    fslab(l, [[4, 50], [44, 50], [47, 60], [1, 60]], GT, 0.48, 0.3);
    fslab(l, [[9, 44], [39, 44], [42, 51], [6, 51]], GT, 0.6, 0.3);
    for (let x = 18; x < 30; x++) for (const y of [52, 55, 58]) l.set(x, y, GT[4]);
  });
  // the slab and its stains
  fl(p, (l) => {
    fslab(l, [[12, 34], [36, 34], [37, 44], [11, 44]], GT, 0.42, 0.35);
    l.rect(12, 34, 24, 2, GT[3]);
    for (let k = 0; k < 7; k++) {
      const x = 14 + k * 3 + (hash2(k, 1, 30) > 0.5 ? 1 : 0);
      const len = 2 + Math.floor(hash2(k, 2, 30) * 7);
      for (let j = 0; j < len; j++) l.set(x, 36 + j, BLOOD[j < 2 ? 2 : j < len - 1 ? 1 : 0]);
    }
    l.rect(15, 34, 18, 2, BLOOD[1]);
    l.rect(18, 34, 9, 1, BLOOD[2]);
  });
  // the side's hide hung under the arch behind the skull (the altar bore no colour: whose it was could not be told)
  warHide(p, 18, 13, 12, 20);
  skull(p, 24, 27, true);
  cluster(p, 9, 46, 2, 7, 3);
  cluster(p, 39, 46, 2, 7, 5);
  brazier(p, 4, 58);
  brazier(p, 44, 58);
  return p;
}

/**
 * The Lookout: a timber tower on four legs, and on its platform the seeing-glass, a great disc of Bitterium in a
 * bronze ring turned to the horizon (the Gnash's one detector, lit while the drums turn).
 */
function lookout(): Pix {
  const p = new Pix(32, 56);
  yard(p, 0, 50, 32, 6, 31);
  // legs and braces
  fl(p, (l) => {
    pole(l, 7, 53, 10, 22, T2, T3);
    pole(l, 25, 53, 22, 22, T3, T5);
    l.line(9, 46, 23, 34, T3);
    l.line(23, 46, 9, 34, T3);
    l.line(9, 33, 23, 25, T5);
    l.line(23, 33, 9, 25, T5);
  });
  // the platform and its rail, a drape hung off the front
  fl(p, (l) => {
    l.rect(5, 21, 22, 3, T2);
    l.rect(5, 21, 22, 1, T1);
    l.rect(5, 23, 22, 1, T5);
    l.rect(6, 16, 1, 5, T3);
    l.rect(25, 16, 1, 5, T3);
    l.line(6, 16, 25, 16, T3);
  });
  fl(p, (l) => dyed(l, [[11, 24], [21, 24], [21, 32], [16, 34], [11, 32]], 0.74));
  // the glass: a bronze ring on a post, the crystal disc in it
  fl(p, (l) => {
    l.rect(15, 12, 2, 9, MB[1]);
    l.ellipse(16, 8, 7.5, 6.5, (x, y, nx, ny) => {
      const d = Math.sqrt(nx * nx + ny * ny);
      if (d > 0.78) return ftone(MB, 0.75 - nx * 0.35 - ny * 0.25, x, y);
      return d < 0.3 && nx < 0.1 && ny < 0.1 ? X[4] : nx + ny < -0.3 ? X[3] : nx + ny < 0.4 ? X[2] : X[1];
    });
  });
  return p;
}

/**
 * The Spirit Well: a ring of stones round a dark pool where the spirits rise in violet, a hide canopy over it on bone
 * poles, and a drum the Drudges beat to call them.
 */
function spiritWell(): Pix {
  const p = new Pix(32, 54);
  yard(p, 0, 46, 32, 8, 37);
  // the canopy's back poles
  fl(p, (l) => {
    l.rect(5, 18, 1, 26, GB[2]);
    l.rect(26, 18, 1, 26, GB[1]);
  });
  hideRoof(p, 16, 8, 14, 13, cone, { ribs: 4, seams: 99, seed: 9 });
  // the well: stones round a pool lit violet from below
  fl(p, (l) => {
    l.ellipse(16, 42, 12, 6.5, (x, y, nx, ny) => {
      const d = Math.sqrt(nx * nx + ny * ny);
      if (d > 0.62) return ftone(GT, 0.55 - ny * 0.35 - nx * 0.2 + (hash2(x >> 1, y, 37) < 0.3 ? 0.15 : 0), x, y);
      return d < 0.3 ? VI[2] : d < 0.5 ? VI[1] : VI[0];
    });
  });
  // the spirits rising from it
  fl(
    p,
    (l) => {
      for (let j = 0; j < 14; j++) {
        const x = Math.round(16 + Math.sin(j * 0.9) * 2);
        l.set(x, 39 - j, j < 5 ? VI[3] : VI[2]);
        if (j % 4 === 1) l.set(x + 1, 39 - j, VI[2]);
      }
    },
    null,
  );
  // the side's hides hung inside the front poles, framing the pool
  warHide(p, 6, 22, 5, 11);
  warHide(p, 21, 22, 5, 11, 0.66);
  // the front poles and the drum
  fl(p, (l) => {
    l.rect(4, 22, 1, 28, GB[3]);
    l.rect(27, 22, 1, 28, GB[2]);
    l.set(4, 21, GB[4]);
    l.set(27, 21, GB[4]);
  });
  warDrum(p, 26, 53, 8, 7);
  return p;
}

// ---------------------------------------------------------------------------
// the Yurt unfolding off its Yak (every Gnash seat comes off one: Companies.ts unpacks it as the hall's build stages)

/** A lattice wall's slats between rows y0 and y1 at column x (the trellis of a yurt, open between). */
function lattice(l: Pix, x: number, y0: number, y1: number, lit: number, dark: number) {
  for (let y = Math.round(y0); y <= Math.round(y1); y++) if ((x + y) % 4 === 0 || (x - y + 64) % 4 === 0) l.set(x, y, (x + y) % 4 === 0 ? lit : dark);
}

/** The crane that came on the Yak's back, its foot staked and its hook on the crown ring at (rx, ry). */
function unfoldCrane(p: Pix, rx: number, ry: number) {
  layer(p, (l) => {
    pole(l, 52, 76, 54, 18);
    pole(l, 60, 74, 55, 20, T3, T5);
    l.line(55, 18, rx, ry - 8, T2);
    l.line(55, 19, rx, ry - 7, T3);
    l.rect(54, 16, 3, 3, GZ[4]);
    l.line(rx, ry - 7, rx, ry - 3, B8);
  });
  // the crown ring, the roof's keystone, hung where the poles will meet
  layer(p, (l) => l.ellipse(rx, ry, 4, 2, (x, y, nx, ny) => (nx * nx + ny * ny > 0.3 ? (ny < 0 ? GL : T3) : null)));
}

/** Set down: the Yak's load on the plot, the lattice folded and strapped, the felt rolled, the team cloth on top, the jib up. */
function yurtSite(): Pix {
  const p = siteSprite('horn', 4, 20);
  unfoldCrane(p, 34, 44);
  layer(p, (l) => {
    l.rect(14, 62, 30, 12, (x, y) => ((x + y) % 4 === 0 ? T1 : (x - y + 64) % 4 === 0 ? T3 : T5));
    l.rect(14, 62, 30, 1, T2);
  });
  layer(p, (l) => {
    fball(l, 29, 60, 16, 4.4, [B8, B1, BN, BN, W], 0.2);
    fslab(l, [[18, 56], [40, 56], [42, 63], [36, 61], [29, 64], [22, 61], [16, 63]], [RX, RD, R, R, RL], 0.6, 0.4);
    for (const x of [20, 38]) l.line(x, 56, x, 74, T5);
  });
  // the roof poles bundled, laid down beside it
  layer(p, (l) => {
    for (let i = 0; i < 4; i++) l.line(42, 78 - i, 60, 72 - i, i % 2 ? T2 : T1);
  });
  return p;
}

/** Standing up: the lattice opened round the plot, the roof poles up to the ring on the crane's hook, felt going on. */
function yurtFrame(): Pix {
  const p = siteSprite('horn', 4, 20);
  const cx = 32,
    rx = 25,
    ry = 7,
    base = 66,
    tall = 11,
    ringY = 40;
  const arc = (x: number, back: boolean) => base + (back ? -1 : 1) * ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) * ((x - cx) / rx)));
  unfoldCrane(p, cx, ringY);
  // the far wall and the far poles
  layer(p, (l) => {
    for (let x = cx - rx; x <= cx + rx; x++) lattice(l, x, arc(x, true) - tall, arc(x, true), T2, T3);
    for (let x = cx - rx; x <= cx + rx; x += 5) l.line(cx, ringY + 1, x, Math.round(arc(x, true) - tall), T3);
  }, false);
  // the first felt laid over the far poles
  layer(p, (l) => fslab(l, [[cx - 2, ringY + 2], [cx - rx + 2, Math.round(arc(cx - rx + 2, true) - tall)], [cx - 6, Math.round(arc(cx - 6, true) - tall)]], [B8, B1, BN, BN, W], 0.6, 0.3));
  // the near wall, a door frame in it, and the near poles
  layer(p, (l) => {
    for (let x = cx - rx; x <= cx + rx; x++) if (Math.abs(x - cx) > 3) lattice(l, x, arc(x, false) - tall, arc(x, false), T1, T2);
    for (let x = cx - rx; x <= cx + rx; x++) l.set(x, Math.round(arc(x, false) - tall), T2);
  }, false);
  layer(p, (l) => {
    l.rect(cx - 4, Math.round(arc(cx, false)) - tall - 1, 2, tall + 1, T3);
    l.rect(cx + 3, Math.round(arc(cx, false)) - tall - 1, 2, tall + 1, T3);
    l.rect(cx - 4, Math.round(arc(cx, false)) - tall - 2, 9, 2, R);
    for (let x = cx - rx; x <= cx + rx; x += 5) if (Math.abs(x - cx) > 3) l.line(cx, ringY + 1, x, Math.round(arc(x, false) - tall), T2);
  });
  return p;
}

export const GNASH_HERO: Partial<Record<BuildingKey, Hero>> = {
  hall: { top: 20, draw: constructionYurt, site: yurtSite, frame: yurtFrame, emitters: [{ x: 32, y: -2, kind: 'smoke' }] },
  keep: { top: 28, draw: ravenTower, emitters: [{ x: 32, y: 40, kind: 'smoke' }] },
  castle: { top: 24, draw: temple, emitters: [{ x: 31, y: -2, kind: 'magic' }] },
  refinery: { top: 12, draw: refinery, emitters: [{ x: 37, y: -10, kind: 'smoke' }, { x: 18, y: 8, kind: 'magic' }] },
  guardtower: { top: 28, draw: obelisk, emitters: [{ x: 16, y: -24, kind: 'magic' }] },
  cannontower: { top: 34, draw: tuslaCoil, emitters: [{ x: 16, y: -26, kind: 'magic' }] },
  farm: { top: 20, draw: powerDrum, emitters: [{ x: 16, y: -18, kind: 'magic' }] },
  mineworks: { top: 12, draw: blossom, emitters: [{ x: 24, y: 2, kind: 'magic' }] },
  barracks: { top: 34, draw: handOfGnash, emitters: [{ x: 24, y: -28, kind: 'magic' }] },
  mill: { top: 18, draw: rocketPit, emitters: [{ x: 24, y: 28, kind: 'smoke' }] },
  aviary: { top: 14, draw: hellipad, emitters: [{ x: 3, y: 0, kind: 'magic' }] },
  smith: { top: 22, draw: bloodforge, emitters: [{ x: 14, y: -17, kind: 'smoke' }, { x: 16, y: 31, kind: 'magic' }] },
  stables: { top: 16, draw: boarPens },
  arcane: { top: 16, draw: shrineOfTheHand, emitters: [{ x: 24, y: 12, kind: 'magic' }] },
  workshop: { top: 14, draw: alchemistDen, emitters: [{ x: 36, y: 13, kind: 'steam' }, { x: 44, y: 39, kind: 'magic' }] },
  chapel: { top: 18, draw: altarOfBlood, emitters: [{ x: 4, y: 34, kind: 'magic' }, { x: 44, y: 34, kind: 'magic' }] },
  tower: { top: 24, draw: lookout, emitters: [{ x: 16, y: -16, kind: 'magic' }] },
  leywell: { top: 22, draw: spiritWell, emitters: [{ x: 16, y: 20, kind: 'magic' }] },
};
