/**
 * The Night Elms' lesser buildings (ART-BIBLE §3, "Buildings"): every one a tree or a well standing in a moss ring,
 * night leaves over it, team ribbons in its boughs, and what it is for gathered at its roots.
 *
 * - The Moonwell: a basin of pale stone brimming with moonlight under a slender silver tree; it wanes as it's drawn.
 * - The Bowyer's Glade: a broad low tree arching over racks of pale bows and a straw butt.
 * - The Haunter's Hall: a great hollow stump, a moon-forge lit in its door, glaives hung on its flank.
 * - The Nightsabre Den: a den under a fallen elm's arching trunk, claw marks raked in the bark.
 * - The Altar of Elderly: an old bare-limbed elder over a stone altar between two moon-lettered stones.
 * - The Entangled Vein: a tree whose roots grip a gold-veined outcrop, the mine's mouth lit under them.
 * - The Wellspring: a spring of moonlight welling between the roots of a young elm.
 *
 * Painters on the hero layout, as trees.ts: canvas `S` (= size × 16) wide and `S + top` tall, `F` the footprint's top.
 */
import { Pix, hash2 } from '../Pix';
import { ASH, BARK, ELDER, LEATHER, MOON, MOSS, STONE, TEAM, ball, blossoms, crown, glaive, hollow, lantern, layer, limb, mossRing, ribbon, rootKnee, speckle, trunk } from './kit';

/** Gold in the rock, warm and few. */
const GOLD = [0x5a4422, 0x8a6a2e, 0xc09a44, 0xe8c870];
/** Straw for the butts, a dull wheat. */
const STRAW = [0x4a3e26, 0x6a5a38, 0x8c7a4e, 0xac9a66];
/** Pale bow-wood. */
const PALE = [0x5a524a, 0x7e7468, 0xa09484, 0xbcb09e];

/** A pale stone set upright, lit on its left, with an optional moon rune. */
function stone(l: Pix, x: number, gy: number, w: number, h: number, rune: boolean, seed: number) {
  for (let y = gy - h; y <= gy; y++) {
    const t = (y - (gy - h)) / h;
    const hw = w / 2 - (t < 0.2 ? (0.2 - t) * w * 1.6 : 0);
    for (let xx = Math.round(x - hw); xx <= Math.round(x + hw); xx++) {
      const nx = (xx - x) / Math.max(1, hw);
      l.set(xx, y, ASH[nx < -0.4 ? 3 : nx < 0.3 ? 2 : 1] - (hash2(xx, y, seed) < 0.12 ? 0x0a0a0a : 0));
    }
  }
  speckle(l, x - w, gy - h, w * 2, h, MOSS[2], 0.1, seed, ASH[1]);
  if (rune) {
    l.set(x, gy - Math.round(h * 0.6), MOON[4]);
    l.set(x, gy - Math.round(h * 0.6) + 1, MOON[3]);
    l.set(x - 1, gy - Math.round(h * 0.6) + 2, MOON[2]);
  }
}

/** The Moonwell, by level: 0 brimming, 1 waning, 2 low, 3 dry. */
export function moonwell(p: Pix, F: number, S: number, lv = 0) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 61;
  layer(p, (l) => mossRing(l, cx, gy - 1, S / 2 - 1, 4, seed), null);
  // the silver tree behind the basin: a real trunk forking into two limbs under a full crown in blossom (a stick
  // under a small cloud read as a lollipop)
  layer(p, (l) => {
    trunk(l, cx + 4, 20, gy - 6, (t) => 2.8 + t * t * 3.4, (t) => Math.sin(t * 4) * 1.2, ELDER, seed, false);
    limb(l, cx + 4, 26, cx - 1, 19, cx - 8, 14, 1.8, ELDER);
    limb(l, cx + 5, 24, cx + 9, 18, cx + 12, 12, 1.6, ELDER);
  });
  layer(p, (l) => {
    const cl = crown(l, cx + 2, 22, 13, 17, seed, { n: 14, size: 1.05, fill: 0.45 });
    blossoms(l, cl, lv < 2 ? 5 : 2, seed);
  });
  // (a broad banner: a narrow one was the farm's only side)
  layer(p, (l) => ribbon(l, cx + 6, 19, 7, 1, 4));
  // the basin: a ring of pale stone, the pool in it
  layer(p, (l) => {
    l.ellipse(cx, gy - 5, 12.5, 6, (x, y, nx, ny) => ASH[ny < -0.3 ? 3 : ny > 0.4 ? 1 : 2] - (hash2(x, y, seed) < 0.15 ? 0x0a0a0a : 0));
    // the stones' joints
    for (let a = 0.3; a < Math.PI * 2; a += 0.9) l.set(Math.round(cx + Math.cos(a) * 11.5), Math.round(gy - 5 + Math.sin(a) * 5.4), ASH[0]);
  });
  layer(p, (l) => {
    const depth = [0, 0.6, 1.4, 2.4][lv];
    l.ellipse(cx, gy - 5.6 + depth * 0.3, 9.4 - depth, 3.6 - depth * 0.5, (x, y, nx, ny) => {
      const r = nx * nx + ny * ny;
      if (lv === 3) return r < 0.5 ? 0x1a1816 : 0x262220;
      // moonlight on dark water: a pale core and its lilac ring on still black water (a pool lavender to its rim sat
      // a ΔE of 12–18 from every step of a steel-blue side's banner, teamcheck)
      const lit = [MOON[4], MOON[3], 0x3a3644, 0x2a2732, 0x1e1c24];
      const k = Math.min(4, Math.floor(r * 4) + lv);
      return hash2(x, y, seed + 2) < 0.18 ? lit[Math.min(4, k + 1)] : lit[k];
    });
  }, null);
  // the light rising off it, and two moon-lettered stones at the rim
  if (lv < 2)
    layer(p, (l) => {
      for (const [dx, dy] of [[-3, 2], [2, 4], [5, 1], [-1, 6]] as const) l.set(cx + dx, gy - 8 - dy, dy > 3 ? MOON[3] : MOON[4]);
    }, null);
  layer(p, (l) => {
    stone(l, cx - 12, gy - 3, 3, 7, lv < 3, seed + 5);
    stone(l, cx + 11, gy - 2, 3, 6, lv < 3, seed + 9);
  });
}

/** A rack of pale bows hung upright, strings toward us. */
function bows(l: Pix, x: number, gy: number, n: number) {
  l.rect(x - 1, gy - 14, n * 4 + 2, 1, BARK[3]);
  for (const px of [x - 1, x + n * 4]) l.rect(px, gy - 14, 1, 14, BARK[2]);
  for (let i = 0; i < n; i++) {
    const bx = x + 1 + i * 4;
    for (let y = 0; y < 11; y++) {
      const bend = Math.round(Math.sin((y / 10) * Math.PI) * 1.4);
      l.set(bx + bend, gy - 13 + y, PALE[y === 0 || y === 10 ? 3 : 2]);
    }
    l.line(bx, gy - 13, bx, gy - 3, PALE[0]);
  }
}

export function bowyer(p: Pix, F: number, S: number) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 71;
  const ty = gy - 28;
  layer(p, (l) => mossRing(l, cx, gy - 1, S / 2 - 1, 5, seed), null);
  // a broad low tree, its trunk parting in two arching legs over the glade
  layer(p, (l) => {
    limb(l, cx - 2, ty + 6, cx - 12, ty + 6, cx - 18, gy - 1, 3.4, BARK, 0.35);
    limb(l, cx + 2, ty + 6, cx + 12, ty + 8, cx + 17, gy - 1, 3.4, BARK, 0.35, 0.1);
  });
  layer(p, (l) => {
    const cl = crown(l, cx, ty - 4, S / 2 - 2, 13, seed, { n: 16 });
    blossoms(l, cl, 4, seed);
  });
  layer(p, (l) => {
    ribbon(l, cx - 15, ty + 4, 7, 1);
    ribbon(l, cx + 12, ty + 6, 6, -1);
  });
  // under the arch: the bow rack and a straw butt stuck with arrows
  layer(p, (l) => bows(l, cx - 11, gy - 2, 4));
  layer(p, (l) => {
    ball(l, cx + 9, gy - 6, 4.6, 4.6, STRAW, 0.05);
    l.ellipse(cx + 9, gy - 6, 2.6, 2.6, TEAM[3]);
    l.ellipse(cx + 9, gy - 6, 1.2, 1.2, STRAW[3]);
    for (const [dx, dy] of [[-1, -2], [1, 1], [2, -1]] as const) {
      l.line(cx + 9 + dx, gy - 6 + dy, cx + 6 + dx, gy - 8 + dy, PALE[3]);
      l.set(cx + 6 + dx, gy - 8 + dy, ASH[4]);
    }
    l.line(cx + 6, gy - 2, cx + 8, gy - 6, BARK[1]);
    l.line(cx + 12, gy - 2, cx + 10, gy - 6, BARK[1]);
  });
  layer(p, (l) => lantern(l, cx - 3, ty + 8, 4), null);
}

export function haunter(p: Pix, F: number, S: number) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 81;
  const ty = gy - 30;
  layer(p, (l) => mossRing(l, cx, gy - 1, S / 2 - 1, 5, seed), null);
  layer(p, (l) => {
    const cl = crown(l, cx - 1, ty - 4, S / 2 - 5, 11, seed, { n: 13 });
    blossoms(l, cl, 3, seed);
  });
  // a great hollow stump, broad and squat, roots braced
  layer(p, (l) => {
    trunk(l, cx, ty + 2, gy - 2, (t) => 9 + t * t * 6 + Math.sin(t * 9) * 0.6, (t) => Math.sin(t * 2.4) * 1.2, BARK, seed);
  });
  layer(p, (l) => {
    rootKnee(l, cx - 8, gy - 10, cx - 15, gy - 10, cx - S / 2 + 3, gy, 3.4, BARK, seed);
    rootKnee(l, cx + 8, gy - 10, cx + 15, gy - 9, cx + S / 2 - 3, gy, 3.4, BARK, seed + 1);
  });
  // the door, the moon-forge lit in it; glaives hung on the flank
  layer(p, (l) => hollow(l, cx - 1, gy - 3, 5.4, 9, true), null);
  layer(p, (l) => {
    l.rect(cx - 3, gy - 6, 5, 2, STONE[3]);
    l.rect(cx - 2, gy - 4, 3, 2, STONE[1]);
    l.set(cx - 1, gy - 8, MOON[4]);
    l.set(cx, gy - 9, MOON[3]);
    l.set(cx - 2, gy - 10, MOON[2]);
  }, null);
  layer(p, (l) => {
    // (a size under the forge's door: two big moon glaives were the forge's main colour, and a blue side's banner
    // sat on their lavender)
    glaive(l, cx + 10, ty + 14, 3.4, 0.4);
    glaive(l, cx - 11, ty + 12, 3, 1.3);
  });
  layer(p, (l) => ribbon(l, cx + 4, ty + 2, 7, 1));
}

export function den(p: Pix, F: number, S: number) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 91;
  layer(p, (l) => mossRing(l, cx, gy - 1, S / 2 - 1, 5, seed), null);
  // a fallen elm, its root-plate standing up at the back, its trunk the den's roof, a sapling crown from its back
  layer(p, (l) => {
    const cl = crown(l, cx + 5, gy - 28, 15, 7, seed, { n: 11, size: 0.85 });
    blossoms(l, cl, 2, seed);
  });
  layer(p, (l) => {
    limb(l, cx - 20, gy - 6, cx - 4, gy - 30, cx + 20, gy - 18, 7, BARK, 0.3);
  });
  layer(p, (l) => {
    rootKnee(l, cx - 14, gy - 14, cx - 20, gy - 10, cx - S / 2 + 2, gy, 3.6, BARK, seed);
    rootKnee(l, cx + 14, gy - 18, cx + 20, gy - 10, cx + S / 2 - 2, gy, 3.4, BARK, seed + 1);
  });
  // the den's mouth under it, a cat's stripes worn into the bark where they lie
  layer(p, (l) => hollow(l, cx - 2, gy - 2, 8, 9, false), null);
  // claw marks raked in the bark
  layer(p, (l) => {
    for (let k = 0; k < 3; k++) l.line(cx + 9 + k * 2, gy - 16, cx + 11 + k * 2, gy - 11, ELDER[4]);
  }, null);
  layer(p, (l) => ribbon(l, cx - 12, gy - 20, 7, 1));
  layer(p, (l) => lantern(l, cx + 4, gy - 16, 3), null);
}

export function altar(p: Pix, F: number, S: number) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 101;
  const ty = gy - 40;
  layer(p, (l) => mossRing(l, cx, gy - 1, S / 2 - 1, 5, seed), null);
  // an old elder, bare-limbed and pale, a thin crown left at its top
  layer(p, (l) => {
    for (const [x1, y1, w] of [[cx - 18, ty - 2, 2], [cx + 17, ty, 2], [cx - 8, ty - 10, 1.6], [cx + 9, ty - 12, 1.6]] as const) limb(l, cx, ty + 10, (cx + x1) / 2, ty + 4, x1, y1, w, ELDER, 0.6);
  });
  layer(p, (l) => {
    const cl = crown(l, cx, ty - 6, S / 2 - 6, 9, seed, { n: 12, thin: 0.3, size: 0.8 });
    blossoms(l, cl, 5, seed);
  });
  layer(p, (l) => trunk(l, cx, ty + 4, gy - 6, (t) => 3.6 + t * t * 6, (t) => Math.sin(t * 3.4) * 1.6, ELDER, seed));
  layer(p, (l) => {
    rootKnee(l, cx - 4, gy - 10, cx - 12, gy - 12, cx - 17, gy - 2, 2.8, ELDER, seed);
    rootKnee(l, cx + 4, gy - 10, cx + 12, gy - 12, cx + 16, gy - 2, 2.8, ELDER, seed + 1);
  });
  layer(p, (l) => {
    ribbon(l, cx - 15, ty + 1, 7, 1);
    ribbon(l, cx + 14, ty + 3, 6, -1);
  });
  // the altar: a slab on two blocks, a moon-bowl on it, a lettered stone either side
  layer(p, (l) => {
    l.rect(cx - 7, gy - 7, 14, 3, ASH[3]);
    l.rect(cx - 7, gy - 4, 14, 1, ASH[1]);
    l.rect(cx - 6, gy - 3, 3, 3, ASH[1]);
    l.rect(cx + 3, gy - 3, 3, 3, ASH[1]);
    l.rect(cx - 2, gy - 9, 4, 2, STONE[2]);
  });
  layer(p, (l) => {
    l.rect(cx - 1, gy - 10, 2, 1, MOON[4]);
    l.set(cx, gy - 12, MOON[3]);
    l.set(cx - 1, gy - 14, MOON[2]);
  }, null);
  layer(p, (l) => {
    stone(l, cx - 15, gy - 1, 4, 12, true, seed + 3);
    stone(l, cx + 15, gy, 4, 10, true, seed + 5);
  });
}

/** The Entangled Vein: 0 worked, 1 running thin (a few seams left), 2 spent (the gold gone, the crown thinning). */
export function vein(p: Pix, F: number, S: number, lv = 0) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 111;
  const ty = gy - 34;
  layer(p, (l) => mossRing(l, cx, gy - 1, S / 2 - 1, 5, seed), null);
  layer(p, (l) => {
    const cl = crown(l, cx + 3, ty - 2, S / 2 - 6, 10, seed, { n: 12, thin: lv === 2 ? 0.3 : 0 });
    blossoms(l, cl, lv ? 1 : 3, seed);
  });
  // the outcrop, gold in its seams
  layer(p, (l) => {
    ball(l, cx - 3, gy - 9, 16, 10, STONE, 0.02);
    ball(l, cx + 9, gy - 6, 9, 7, STONE, 0);
    for (let i = 0; i < [26, 7, 0][lv]; i++) {
      const x = Math.round(cx - 16 + hash2(i, 1, seed) * 30),
        y = Math.round(gy - 16 + hash2(i, 2, seed) * 12);
      if (l.has(x, y)) {
        l.set(x, y, GOLD[2 + (i & 1)]);
        if (l.has(x + 1, y)) l.set(x + 1, y, GOLD[1]);
      }
    }
  });
  layer(p, (l) => trunk(l, cx + 3, ty + 2, gy - 18, (t) => 2.8 + t * t * 3, (t) => Math.sin(t * 3) * 1, BARK, seed));
  // the roots gripping it, over and down into the ground
  layer(p, (l) => {
    rootKnee(l, cx + 1, gy - 19, cx - 12, gy - 22, cx - S / 2 + 3, gy - 1, 3, BARK, seed);
    rootKnee(l, cx + 5, gy - 19, cx + 16, gy - 18, cx + S / 2 - 3, gy, 3, BARK, seed + 1);
    limb(l, cx + 2, gy - 18, cx - 3, gy - 10, cx - 6, gy - 1, 2, BARK, 0.5);
  });
  // the mine's mouth under the roots, lit
  // (a team cloth drawn aside over it: one ribbon in the crown was all the side the vein showed)
  layer(p, (l) => hollow(l, cx - 10, gy - 1, 4.6, 7, true), null);
  if (lv < 2)
    layer(p, (l) => {
      l.set(cx - 10, gy - 3, GOLD[3]);
      l.set(cx - 11, gy - 2, GOLD[2]);
    }, null);
  layer(p, (l) => ribbon(l, cx + 12, ty + 8, 6, 1));
  layer(p, (l) => lantern(l, cx - 4, ty + 10, 4), null);
}

export function wellspring(p: Pix, F: number, S: number) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 121;
  layer(p, (l) => mossRing(l, cx, gy - 1, S / 2 - 1, 4, seed), null);
  layer(p, (l) => {
    limb(l, cx - 3, 25, cx - 8, 19, cx - 12, 14, 1.6, ELDER);
    limb(l, cx - 2, 24, cx + 4, 18, cx + 8, 13, 1.5, ELDER);
  });
  layer(p, (l) => {
    const cl = crown(l, cx - 2, 21, 12, 16, seed, { n: 12, size: 1, fill: 0.45 });
    blossoms(l, cl, 3, seed);
  });
  layer(p, (l) => trunk(l, cx - 3, 19, gy - 8, (t) => 2.4 + t * t * 3, (t) => Math.sin(t * 3.6) * 1.4, ELDER, seed, false));
  // the roots parting round the spring
  layer(p, (l) => {
    limb(l, cx - 4, gy - 10, cx - 12, gy - 9, cx - 14, gy - 2, 2.2, ELDER, 0.5);
    limb(l, cx - 2, gy - 10, cx + 8, gy - 11, cx + 13, gy - 3, 2.2, ELDER, 0.5);
  });
  layer(p, (l) => {
    l.ellipse(cx, gy - 4, 9, 3.4, (x, y, nx, ny) => {
      const r = nx * nx + ny * ny;
      return r < 0.25 ? MOON[4] : r < 0.6 ? (hash2(x, y, seed) < 0.3 ? MOON[4] : MOON[3]) : MOON[1];
    });
  });
  // light welling up off it
  layer(p, (l) => {
    for (const [dx, dy] of [[0, 3], [-2, 6], [2, 8], [0, 11], [-1, 14]] as const) l.set(cx + dx, gy - 4 - dy, dy > 8 ? MOON[2] : MOON[3]);
  }, null);
  layer(p, (l) => ribbon(l, cx + 1, 15, 6, 1));
  void LEATHER;
}
