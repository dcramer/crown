/**
 * The Night Elms' seat and ancients (docs/factions/ART-BIBLE.md §3, "Buildings"): trees standing in moss rings on
 * folded root-knees, no faces (PARODY.md: two knots side by side read as eyes, so none are drawn), and each its own
 * shape at 1× (r7: one crown on one trunk each, a grove of them was one building): the Ancient of Woes a gate under a
 * thorn-crested helm, the Ancient of Lure a weeping curtain with its lure, the Ancient of Wynd a wind-bent roost in
 * shelves, the Prosecutor tall with its boulder. The Tree of Strife is a great trunk that ages: the Tree of Aches
 * broader and hung with moss, the Tree of Grudges hollowed, its crown thinning, moonlight in the hollows.
 *
 * Painters work in canvas pixels on the hero layout: the canvas is `S` (= size × 16) wide and `S + top` tall, `F` the
 * footprint's top row. Each walks too (walkers.ts draws the same tree on its roots).
 */
import { Pix, hash2 } from '../Pix';
import { ASH, BARK, ELDER, FEATHER, INK, MOON, MOSS, NIGHTLEAF, STONE, TEAM, ball, blossoms, crown, hollow, lantern, layer, limb, mossRing, ribbon, rootKnee, speckle, tone, trunk } from './kit';

export type AncientKind = 'woes' | 'lure' | 'wynd' | 'prosecutor' | 'strife' | 'aches' | 'grudges';

/** Moss hanging in strands from a bough's underside (the Tree of Aches, the Ancient of Lure's beard). */
function strands(l: Pix, x0: number, x1: number, y: (x: number) => number, seed: number, len = 5, every = 2) {
  for (let x = Math.round(x0); x <= x1; x += every) {
    const n = 1 + Math.round(hash2(x, 3, seed) * len);
    const y0 = Math.round(y(x));
    for (let j = 0; j < n; j++) l.set(x + (j > 3 && hash2(x, j, seed) < 0.3 ? 1 : 0), y0 + j, MOSS[j === 0 ? 3 : j < n - 1 ? 2 : 1]);
  }
}

/** Twig fingers at a bough's end, resting on the ground or a knee. */
function twigs(l: Pix, x: number, y: number, sd: number, r = BARK) {
  l.line(x, y, x - sd * 2, y + 4, r[2]);
  l.line(x, y, x + sd * 1, y + 5, r[2]);
  l.line(x, y, x + sd * 3, y + 3, r[1]);
}

/** The root toes an ancient grips the ground with, behind it, and the moss ring it stands in. */
function footing(p: Pix, cx: number, gy: number, half: number, seed: number, spread = 10) {
  layer(p, (l) => mossRing(l, cx, gy - 1, half - 1, 5.5, seed), null);
  layer(p, (l) => {
    rootKnee(l, cx - 3, gy - 6, cx - spread + 2, gy - 8, cx - spread, gy - 2, 2.2, ELDER, seed);
    rootKnee(l, cx + 3, gy - 6, cx + spread - 2, gy - 8, cx + spread, gy - 2, 2.2, ELDER, seed + 1);
  });
}

/** A thorn standing off a form from (x, y), `len` long, leaning `lean` px per px of height: pale and lit on its left. */
function thorn(l: Pix, x: number, y: number, len: number, lean: number) {
  for (let j = 0; j <= len; j++) {
    const w = 1.7 * (1 - j / len) + 0.35;
    const cx = x + lean * j;
    for (let xx = Math.floor(cx - w); xx <= cx + w; xx++) l.set(xx, y - j, ASH[xx < cx - 0.3 ? 3 : xx > cx + 0.6 ? 1 : 2]);
  }
}

/**
 * The Ancient of Woes (the barracks, 3×3), frame `i`: a tree of war. It crouches over a gate, two great root-legs
 * bowed into an arch with a war banner hung in it and the way through lit; its crown is low and flat as a helm, a
 * crest of pale thorns standing up out of it, its arms bristling.
 */
function woes(p: Pix, F: number, S: number, i = 0) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 3,
    half = S / 2;
  const ty = gy - 34;
  footing(p, cx, gy, half, seed, 12);
  // the crown: low and broad as a helm, the footprint's width
  layer(p, (l) => {
    const cl = crown(l, cx, ty - 2, half - 2, 11, seed + 20, { n: 22, size: 1.3, fill: 0.6 });
    blossoms(l, cl, 4, seed);
  });
  // the crest of thorns standing up out of it, splayed
  layer(p, (l) => {
    for (const [dx, len] of [[-16, 7], [-9, 10], [-2, 13], [5, 11], [12, 9], [18, 6]] as const) {
      const y = ty - 2 - Math.round(11 * Math.sqrt(Math.max(0, 1 - (dx / (half - 2)) ** 2)) * 0.62);
      thorn(l, cx + dx, y, len, dx * 0.035);
    }
  });
  // the body over the gate: a short trunk, broad as a shoulder, under a heavy brow
  layer(p, (l) => {
    trunk(l, cx, ty, gy - 18, (t) => 9 + t * 3, (t) => Math.sin(t * 2.5) * 0.6, ELDER, seed);
    limb(l, cx - 8, ty + 4, cx, ty + 1, cx + 8, ty + 4, 2, ELDER, 0.15, 0.05);
  });
  // the gate's legs: two great roots bowed into an arch, braced wide
  layer(p, (l) => {
    rootKnee(l, cx - 6, gy - 22, cx - 17, gy - 22, cx - 16, gy + 1, 5.2, ELDER, seed + 2);
    rootKnee(l, cx + 6, gy - 22, cx + 17, gy - 22, cx + 16, gy + 1, 5.2, ELDER, seed + 3);
  });
  // the gate: a tall arch under the brow, the way through lit at its floor, a war banner hung in its top
  layer(p, (l) => hollow(l, cx, gy - 9, 6.5, 13, false), null);
  layer(p, (l) => ribbon(l, cx - 2, gy - 21, 8, [0, 1, 0, -1][i & 3], 5));
  // the arms: boughs out to either side, bristling with thorns, a lantern hung off each
  layer(p, (l) => {
    limb(l, cx - 8, ty + 6, cx - 16, ty + 2, cx - half + 1, ty + 9, 2.4, ELDER, 0.5);
    limb(l, cx + 8, ty + 6, cx + 16, ty + 2, cx + half - 1, ty + 9, 2.4, ELDER, 0.5);
    for (const [x, y, d] of [[cx - 13, ty + 2, -1], [cx - 19, ty + 4, -1], [cx + 13, ty + 2, 1], [cx + 19, ty + 4, 1]] as const) {
      l.set(x + d, y - 3, ASH[4]);
      l.set(x, y - 2, ASH[3]);
      l.set(x, y - 1, ASH[2]);
    }
  });
  layer(p, (l) => {
    lantern(l, cx - half + 2, ty + 9, 3 + (i & 1));
    lantern(l, cx + half - 2, ty + 9, 3 + (i & 1));
  });
}

/**
 * The Ancient of Lure (the arcane, 3×3), frame `i`: a weeping ancient. A tall narrow crown over a curtain of hanging
 * leaf to the ground on every side, parted at the front on its door, and one limb crooked out over it like a fishing
 * rod, a great moon lantern on the end (the lure), swinging and pulsing while it works.
 */
function lure(p: Pix, F: number, S: number, i = 0) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 7,
    half = S / 2;
  const ty = gy - 46;
  footing(p, cx, gy, half, seed, 9);
  // the trunk, tall and narrow
  layer(p, (l) => trunk(l, cx - 1, ty, gy - 3, (t) => 3.5 + t * t * 5, (t) => Math.sin(t * 2.5) * 1.4, ELDER, seed));
  // the rod: a limb up out of the crown, crooked out over the front and down
  const lx = cx + 17 + [0, 1, 0, -1][i & 3],
    ly = ty - 3;
  layer(p, (l) => {
    limb(l, cx + 1, ty - 4, cx + 10, ty - 22, cx + 18, ty - 14, 2.2, ELDER, 0.75);
    l.line(cx + 18, ty - 14, lx, ly - 4, BARK[1]);
  });
  // the crown: tall and narrow
  layer(p, (l) => {
    const cl = crown(l, cx - 2, ty + 2, half - 9, 16, seed + 20, { n: 16, size: 1.15, fill: 0.55 });
    blossoms(l, cl, 6, seed);
  });
  // the curtain: leaf hanging in strands from the crown's rim nearly to the ground, flaring as it falls, parted at the
  // front, stirring while it works
  layer(p, (l) => {
    for (let x = cx - 16; x <= cx + 13; x += 2) {
      if (Math.abs(x - cx + 1) < 4) continue;
      const y0 = ty + 1 + Math.round(Math.abs(x - cx) * 0.25);
      const len = gy - 7 - y0 - Math.round(hash2(x, 1, seed) * 5);
      for (let j = 0; j < len; j++) {
        const xx = Math.round(x + ((x - cx) * 0.18 * j) / len + (i && j > len / 2 ? (((x >> 1) + i) & 1 ? 1 : 0) : 0));
        l.set(xx, y0 + j, NIGHTLEAF[j > len - 3 ? 4 : (x + j) % 5 === 0 ? 2 : 3]);
      }
      if (hash2(x, 2, seed) < 0.3) l.set(Math.round(x + (x - cx) * 0.18), y0 + len, MOON[3]);
    }
  });
  // the door between the parted strands, a team cloth over it, and ribbons tied in the curtain
  layer(p, (l) => hollow(l, cx - 1, gy - 5, 3, 6));
  layer(p, (l) => {
    ribbon(l, cx - 12, ty + 4, 7, -1);
    ribbon(l, cx + 9, ty + 3, 7, 1);
  });
  // the lure: a great moon lantern, pulsing
  layer(p, (l) => {
    const r = [3.2, 3.6, 4, 3.6][i & 3];
    l.ellipse(lx, ly + 1, r, r + 1, (x, y, nx, ny) => (nx * nx + ny * ny < 0.3 ? MOON[4] : ny < -0.5 ? MOON[2] : MOON[3]));
    l.rect(lx - 1, ly - 4, 3, 1, ELDER[3]);
    l.set(lx, ly + Math.round(r) + 2, MOON[1]);
  });
}

/**
 * The Ancient of Wynd (the aviary, 3×3), frame `i`: a roost. Tall and slender and bent by a wind that isn't blowing,
 * its leaf in flat shelves up it like a cedar's, nests on the shelves, an owl at its top (its wings up while it
 * works), team ribbons streaming east.
 */
function wynd(p: Pix, F: number, S: number, i = 0) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 11,
    half = S / 2;
  const top = 10;
  footing(p, cx, gy, half, seed, 11);
  const lean = (t: number) => (1 - t) ** 2 * 7 - 2;
  const at = (y: number) => cx + lean((y - top) / (gy - 3 - top));
  layer(p, (l) => {
    trunk(l, cx, top, gy - 3, (t) => 1.6 + t * t * 5.5, lean, ELDER, seed);
  });
  // the shelves of leaf, and the limbs carrying them
  const shelves: [number, number, number, number][] = [
    [-9, gy - 22, 15, 6],
    [9, gy - 40, 13, 5.5],
    [-4, gy - 56, 10, 5],
  ];
  layer(p, (l) => {
    for (const [dx, y] of shelves) limb(l, at(y + 6), y + 6, at(y + 6) + dx * 0.6, y + 3, at(y + 6) + dx * 1.3, y + 1, 2, ELDER, 0.6);
  });
  layer(p, (l) => {
    for (const [k, [dx, y, rx, ry]] of shelves.entries()) {
      const cl = crown(l, at(y) + dx, y + 1, rx, ry, seed + 20 + k * 7, { n: 9, size: 0.95, fill: 0.55, lean: 0.6 });
      blossoms(l, cl, 2, seed + k);
    }
  });
  // nests on the shelves
  layer(p, (l) => {
    for (const [x, y] of [[at(gy - 22) - 15, gy - 26], [at(gy - 40) + 16, gy - 44]] as const) {
      l.ellipse(x, y, 3.4, 1.8, (xx, yy, nx, ny) => (ny < -0.2 ? BARK[4] : BARK[(xx + yy) & 1 ? 2 : 1]));
      l.set(x - 1, y - 2, ASH[4]);
    }
  });
  // ribbons streaming east off the shelves' ends, flapping while it works
  layer(p, (l) => {
    for (const [x, y, n] of [[at(gy - 22) + 4, gy - 21, 10], [at(gy - 40) + 20, gy - 39, 6], [at(gy - 56) + 5, gy - 55, 8]] as const)
      for (let j = 0; j < n && x + j < S - 1; j++) for (let k = 0; k < 2; k++) l.set(x + j, y + k + Math.round(Math.sin(j * 0.9 + i * 1.7) * 0.8), TEAM[k === 0 ? 4 : j < 2 ? 3 : 2]);
  });
  // the owl at the top, on its perch
  layer(p, (l) => {
    const ox = Math.round(at(top + 2)),
      oy = top - 1;
    l.line(ox - 4, oy + 5, ox + 4, oy + 5, BARK[3]);
    ball(l, ox, oy + 1, 2.6, 3.4, FEATHER, 0.1);
    l.set(ox - 2, oy - 3, FEATHER[3]);
    l.set(ox + 2, oy - 3, FEATHER[3]);
    if (i & 1)
      for (const s of [-1, 1])
        for (let j = 1; j <= 4; j++) {
          l.set(ox + s * (2 + j), oy - j + 1, FEATHER[j < 3 ? 3 : 2]);
          l.set(ox + s * (2 + j), oy - j + 2, FEATHER[1]);
        }
  });
  layer(p, (l) => {
    const ox = Math.round(at(top + 2)),
      oy = top - 1;
    l.set(ox - 1, oy, MOON[4]);
    l.set(ox + 1, oy, MOON[4]);
  }, null);
  // the hollow at its foot
  layer(p, (l) => hollow(l, cx - 1, gy - 4, 2.6, 5));
}

/**
 * The Tree of Strife and its tiers (the seat, 4×4). A great trunk on buttress roots that fold like an ancient's knees,
 * a crown the width of the footprint, a hollow door lit from within, lanterns and team ribbons in the boughs.
 * `tier` 0 the Tree of Strife, 1 of Aches (broader, hung with moss), 2 of Grudges (hollowed, its crown thinning,
 * moonlight in the hollows, a head taller).
 */
function seat(p: Pix, F: number, S: number, tier: 0 | 1 | 2, i = 0) {
  const sw = [0, 1, 0, -1][i & 3];
  const cx = S / 2,
    gy = F + S - 5,
    seed = 31 + tier;
  const half = S / 2;
  const ty = gy - 40 - tier * 6;
  layer(p, (l) => mossRing(l, cx, gy - 2, half - 1, 7 + tier, seed), null);
  // the far roots behind the trunk
  layer(p, (l) => {
    rootKnee(l, cx - 6, gy - 10, cx - 14, gy - 13, cx - 20, gy - 6, 3, BARK, seed);
    rootKnee(l, cx + 6, gy - 10, cx + 14, gy - 13, cx + 20, gy - 6, 3, BARK, seed + 1);
  });
  // the great limbs into the crown
  layer(p, (l) => {
    limb(l, cx - 3, ty + 6, cx - 12, ty - 4, cx - 22, ty - 12, 3.6, BARK);
    limb(l, cx + 3, ty + 6, cx + 13, ty - 6, cx + 22, ty - 14, 3.6, BARK);
    limb(l, cx, ty + 2, cx + 2, ty - 12, cx - 3, ty - 24, 3, BARK);
  });
  // the crown: broader with each tier; the Tree of Grudges' thinning, its limbs showing through
  const rx = half - (tier === 0 ? 3 : 1),
    ry = 25 + tier * 3,
    cy = ty;
  layer(p, (l) => {
    const cl = crown(l, cx, cy, rx, ry, seed + 40, { n: tier === 2 ? 36 : 30 + tier * 4, thin: tier === 2 ? 0.22 : 0, size: 1.6 + tier * 0.1, fill: tier === 2 ? 0.45 : 0.5 });
    blossoms(l, cl, 7 + tier * 3, seed);
    if (tier === 2) {
      // the limbs bare through the thinning crown
      limb(l, cx - 10, ty - 8, cx - 16, ty - 14, cx - 20, ty - 22, 1.4, BARK);
      limb(l, cx + 10, ty - 10, cx + 16, ty - 16, cx + 21, ty - 24, 1.4, BARK);
      limb(l, cx - 2, ty - 16, cx - 6, ty - 26, cx - 4, ty - 34, 1.2, BARK);
    }
  });
  // boughs out to the sides under the crown, carrying the lanterns and the ribbons
  const by = ty + 7;
  layer(p, (l) => {
    limb(l, cx - 6, by, cx - 18, by - 6, cx - half + 4, by + 3, 2.6, BARK, 0.6);
    limb(l, cx + 6, by - 1, cx + 18, by - 7, cx + half - 4, by + 2, 2.6, BARK, 0.6);
  });
  layer(p, (l) => {
    ribbon(l, cx - 21, by - 1, 8, -1 + sw);
    ribbon(l, cx + 19, by - 2, 8, 1 + sw);
    if (tier >= 1) ribbon(l, cx - 12, by - 4, 6, sw);
  });
  if (tier === 1)
    // the Tree of Aches hung with moss along its boughs and the crown's underside
    layer(p, (l) => {
      strands(l, cx - half + 5, cx - 8, (x) => by + 3 - Math.max(0, Math.min(6, (x - (cx - half + 5)) * 0.4)), seed, 6, 2);
      strands(l, cx + 8, cx + half - 5, (x) => by + 2 - Math.max(0, Math.min(6, (cx + half - 5 - x) * 0.4)), seed + 1, 6, 2);
      strands(l, cx - 26, cx + 26, (x) => ty + 3 - Math.abs(x - cx) * 0.3, seed + 2, 4, 4);
    }, null);
  // the trunk: great and twisting, swelling into the buttresses
  layer(p, (l) => {
    trunk(l, cx, ty, gy - 4, (t) => 5.5 + tier * 0.8 + t * 2 + t * t * t * 9 + Math.sin(t * 11 + tier) * 0.6, (t) => Math.sin(t * 3 + 0.5) * 3, BARK, seed);
    speckle(l, cx - 16, gy - 20, 32, 18, MOSS[2], tier === 1 ? 0.2 : 0.1, seed + 6, BARK[1]);
    if (tier === 1) speckle(l, cx - 16, ty, 32, 30, MOSS[2], 0.08, seed + 8, BARK[1]);
  });
  // the fork: where the trunk parts into its great limbs
  layer(p, (l) => {
    limb(l, cx - 2, ty + 10, cx - 6, ty + 2, cx - 12, ty - 4, 3.4, BARK, 0.5);
    limb(l, cx + 2, ty + 10, cx + 7, ty + 1, cx + 13, ty - 5, 3.4, BARK, 0.5);
  });
  // the buttress roots, folded like knees, spilling past the footprint
  layer(p, (l) => {
    rootKnee(l, cx - 10, gy - 12, cx - 22, gy - 13, cx - half + 1, gy + 1, 5, BARK, seed + 2);
    rootKnee(l, cx + 10, gy - 12, cx + 22, gy - 13, cx + half - 1, gy + 1, 5, BARK, seed + 3);
    rootKnee(l, cx - 7, gy - 5, cx - 11, gy - 4, cx - 14, gy + 2, 3, BARK, seed + 4);
    rootKnee(l, cx + 7, gy - 5, cx + 11, gy - 4, cx + 14, gy + 2, 3, BARK, seed + 5);
  });
  // the door: a hollow at the foot, team cloth over it, moonlight within; the Tree of Grudges hollowed higher up too
  layer(p, (l) => {
    hollow(l, cx, gy - 6, 4, 7);
    if (tier >= 1) hollow(l, cx - 3, ty + 16, 2, 3, false);
    if (tier === 2) {
      hollow(l, cx + 4, ty + 25, 1.8, 3, false);
      hollow(l, cx + 1, ty + 9, 1.5, 2.4, false);
    }
  });
  // lanterns in the boughs
  layer(p, (l) => {
    lantern(l, cx - 16, by - 3, 4 + (i & 1));
    lantern(l, cx + 15, by - 4, 5 + (i & 1));
    if (tier >= 1) lantern(l, cx - 8, by + 1, 3);
    if (tier === 2) lantern(l, cx + 9, by, 6);
  });
}


/**
 * The Ancient Prosecutor (the tower, 2×2): a tall narrow ancient standing guard on planted roots, a thorned crown,
 * one bough raised with a boulder in its grip (it holds a grudge, and a foe), a team ribbon on the other.
 */
function prosecutor(p: Pix, F: number, S: number) {
  const cx = S / 2,
    gy = F + S - 4,
    seed = 51;
  const ty = gy - 44;
  layer(p, (l) => mossRing(l, cx, gy - 1, S / 2 - 1, 4.5, seed), null);
  // the limbs and a narrow crown, taller than wide
  layer(p, (l) => {
    limb(l, cx, ty + 4, cx - 3, ty - 4, cx - 7, ty - 10, 1.8, ELDER);
    limb(l, cx, ty + 4, cx + 3, ty - 6, cx + 6, ty - 12, 1.8, ELDER);
  });
  layer(p, (l) => {
    const cl = crown(l, cx, ty - 2, S / 2 - 5, 15, seed, { n: 12, size: 1.1 });
    blossoms(l, cl, 4, seed);
  });
  // the bough raised over its shoulder, a boulder gripped in its twigs
  layer(p, (l) => {
    limb(l, cx - 4, ty + 12, cx - 13, ty + 8, cx - 11, ty - 2, 2.4, ELDER, 0.5);
  });
  layer(p, (l) => {
    ball(l, cx - 11, ty - 5, 4.2, 3.6, STONE, 0.05);
    speckle(l, cx - 15, ty - 9, 9, 8, MOSS[2], 0.12, seed + 3, STONE[2]);
    // the twig fingers round it
    l.line(cx - 14, ty - 2, cx - 15, ty - 6, ELDER[3]);
    l.line(cx - 8, ty - 2, cx - 7, ty - 6, ELDER[3]);
  });
  // the other bough held low, thorned, its ribbon hanging
  layer(p, (l) => {
    limb(l, cx + 4, ty + 13, cx + 12, ty + 12, cx + 13, ty + 24, 2.2, ELDER);
    twigs(l, cx + 13, ty + 24, 1, ELDER);
    l.set(cx + 10, ty + 10, ASH[3]);
    l.set(cx + 13, ty + 14, ASH[3]);
  });
  layer(p, (l) => ribbon(l, cx + 9, ty + 13, 8, 1));
  // the trunk, upright and taller than an ancient's, a thorned brow at its top
  layer(p, (l) => {
    trunk(l, cx, ty, gy - 3, (t) => 4 + t * t * 4, (t) => Math.sin(t * 3) * 0.8, ELDER, seed);
    limb(l, cx - 5, ty + 5, cx, ty + 2, cx + 5, ty + 5, 1.8, ELDER, 0.2, 0.15);
    for (const x of [cx - 4, cx, cx + 4]) l.set(x, ty + 1 + (x === cx ? -1 : 0), ASH[3]);
  });
  // its roots planted wide, braced
  layer(p, (l) => {
    limb(l, cx - 3, gy - 10, cx - 11, gy - 12, cx - S / 2 + 2, gy, 3, ELDER);
    limb(l, cx + 3, gy - 10, cx + 11, gy - 12, cx + S / 2 - 2, gy, 3, ELDER);
    limb(l, cx, gy - 5, cx + 2, gy - 2, cx + 3, gy + 1, 2, ELDER);
    speckle(l, 0, gy - 12, S, 14, MOSS[3], 0.1, seed + 7, ELDER[3]);
  });
  // a slit of moonlight in its bark, where the grudge is kept
  layer(p, (l) => {
    for (let y = ty + 16; y < ty + 21; y++) l.set(cx + 1, y, y === ty + 16 ? 0x0c0a0e : MOON[y > ty + 18 ? 3 : 2]);
    l.set(cx + 2, ty + 19, MOON[1]);
  }, null);
}

/** Each tree's painter on the hero layout (size in tiles, top in px above the footprint). */
export const TREES: Record<AncientKind, { size: number; top: number; paint: (p: Pix, F: number, S: number, i?: number) => void }> = {
  strife: { size: 4, top: 44, paint: (p, F, S, i) => seat(p, F, S, 0, i) },
  aches: { size: 4, top: 52, paint: (p, F, S, i) => seat(p, F, S, 1, i) },
  grudges: { size: 4, top: 60, paint: (p, F, S, i) => seat(p, F, S, 2, i) },
  woes: { size: 3, top: 26, paint: woes },
  lure: { size: 3, top: 30, paint: lure },
  wynd: { size: 3, top: 26, paint: wynd },
  prosecutor: { size: 2, top: 36, paint: prosecutor },
};

void INK;
void tone;
void MOON;
