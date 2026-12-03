/**
 * The Night Elms' seat and ancients (docs/factions/ART-BIBLE.md §3, "Buildings"): every building is a tree standing in
 * a moss ring. The ancients sleep on folded root-knees with boughs resting like arms and a heavy bark brow, an elm's
 * vase of night leaves over them; no faces (PARODY.md: two knots side by side read as eyes, so none are drawn). The
 * Tree of Strife is a great trunk that ages: the Tree of Aches broader and hung with moss, the Tree of Grudges
 * hollowed, its crown thinning, moonlight in the hollows.
 *
 * Painters work in canvas pixels on the hero layout: the canvas is `S` (= size × 16) wide and `S + top` tall, `F` the
 * footprint's top row. Each walks too (walkers.ts draws the same tree on its roots).
 */
import { Pix, hash2 } from '../Pix';
import { ASH, BARK, ELDER, INK, MOON, MOSS, NIGHTLEAF, STONE, TEAM, ball, blossoms, crown, hollow, lantern, layer, limb, mossRing, ribbon, rootKnee, speckle, tone, trunk } from './kit';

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

/**
 * A sleeping ancient on the hero layout: crouched on its haunches, roots folded under it like knees, boughs resting on
 * them like arms, a short gnarled trunk under a heavy bark brow, and the crown sitting on it the footprint's width.
 */
function ancient(p: Pix, F: number, S: number, kind: 'woes' | 'lure' | 'wynd') {
  const cx = S / 2,
    gy = F + S - 5;
  const seed = kind === 'woes' ? 3 : kind === 'lure' ? 7 : 11;
  const wynd = kind === 'wynd',
    lure = kind === 'lure';
  // the trunk's top under the crown, and the shoulders the boughs leave from
  const ty = gy - (lure ? 30 : 27);
  const half = S / 2;
  layer(p, (l) => mossRing(l, cx, gy - 1, half - 1, 5.5, seed), null);
  // short root toes behind, gripping the ground
  layer(p, (l) => {
    rootKnee(l, cx - 3, gy - 6, cx - 8, gy - 8, cx - 10, gy - 2, 2.2, ELDER, seed);
    rootKnee(l, cx + 3, gy - 6, cx + 8, gy - 8, cx + 10, gy - 2, 2.2, ELDER, seed + 1);
  });
  // the limbs the crown sits on
  const lean = wynd ? 4 : 0;
  layer(p, (l) => {
    limb(l, cx - 2, ty + 3, cx - 7, ty - 3, cx - 13 + lean, ty - 9, 2.2, ELDER);
    limb(l, cx + 2, ty + 3, cx + 8 + lean, ty - 4, cx + 14 + lean, ty - 10, 2.2, ELDER);
    limb(l, cx, ty + 1, cx + 1 + lean, ty - 7, cx - 1 + lean * 1.4, ty - 14, 1.8, ELDER);
  });
  // the crown: an elm's vase the footprint's width; the Wynd's swept east by a wind that isn't blowing
  // (each its own crown, so the three read apart at 1×: the Woes's low and broad, the Lure's tall, the Wynd's blown
  // into a wedge downwind)
  const cy = ty + (wynd ? 0 : 1),
    rx = lure ? half - 4 : wynd ? half - 3 : half - 1,
    ry = lure ? 26 : wynd ? 17 : 17;
  layer(p, (l) => {
    const cl = crown(l, cx + (wynd ? 3 : 0), cy, rx, ry, seed + 20, { lean: wynd ? 1.3 : 0, n: lure ? 26 : 22, size: 1.35, fill: 0.55 });
    blossoms(l, cl, lure ? 8 : 5, seed);
    if (wynd)
      for (let k = 0; k < 8; k++) {
        const x = Math.round(S - 5 + hash2(k, 1, seed) * 4),
          y = Math.round(cy - ry * 0.7 + hash2(k, 2, seed) * ry * 0.8);
        if (!l.has(x, y)) l.set(x, y, NIGHTLEAF[2 + (k & 1)]);
      }
  });
  // what hangs under the crown: team ribbons (the Wynd's streaming east); the Lure's moss beard
  layer(p, (l) => {
    if (wynd) {
      for (const [x, y, n] of [[cx - 12, ty + 2, 8], [cx + 10, ty + 1, 10]] as const)
        for (let j = 0; j < n; j++) for (let i = 0; i < 2; i++) l.set(x + j, y + i + Math.round(Math.sin(j * 0.9) * 0.8), TEAM[i === 0 ? 4 : j < 2 ? 3 : 2]);
    } else {
      ribbon(l, cx - 14, ty + 1, 7, -1);
      ribbon(l, cx + 12, ty, 7, 1);
    }
  });
  if (lure) layer(p, (l) => strands(l, cx - 16, cx + 16, (x) => cy + 2 - Math.abs(x - cx) * 0.25, seed, 5, 3), null);
  // the trunk: short, gnarled, leaning, swelling to the haunches
  layer(p, (l) => {
    trunk(l, cx, ty, gy - 3, (t) => 5 + t * t * 5 + Math.sin(t * 9) * 0.4, (t) => Math.sin(t * 2.5) * 1.2 + (wynd ? (1 - t) * 1.5 : 0), ELDER, seed);
    speckle(l, cx - 10, gy - 12, 20, 10, MOSS[2], 0.1, seed + 6, ELDER[1]);
  });
  // the heavy bark brow over where a face would be, and isn't: a bulge, the shadow under it
  layer(p, (l) => {
    limb(l, cx - 6, ty + 4, cx, ty + 1, cx + 6, ty + 4, 1.8, ELDER, 0.15, 0.05);
  });
  // the near knees, folded under it and spilling past the footprint's sides
  layer(p, (l) => {
    rootKnee(l, cx - 6, gy - 7, cx - 16, gy - 18, cx - half + 2, gy + 1, 4.6, ELDER, seed + 2);
    rootKnee(l, cx + 6, gy - 7, cx + 16, gy - 18, cx + half - 2, gy + 1, 4.6, ELDER, seed + 3);
  });
  // the boughs resting on the knees like arms, twig fingers hanging over them; the Lure's right reaches out with
  // its lure
  layer(p, (l) => {
    limb(l, cx - 5, ty + 7, cx - 15, ty + 4, cx - 16, gy - 15, 2.4, ELDER, 0.5);
    twigs(l, cx - 16, gy - 15, -1, ELDER);
    if (lure) {
      limb(l, cx + 5, ty + 7, cx + 15, ty - 1, cx + half - 3, ty + 4, 2.2, ELDER, 0.6);
    } else {
      // (the other arm let down to the ground before it: two arms on two knees made a crab)
      limb(l, cx + 5, ty + 7, cx + 13, ty + 9, cx + 11, gy - 3, 2.4, ELDER, 0.5);
      twigs(l, cx + 11, gy - 3, 1, ELDER);
    }
    // the Woes's arms bristle with thorns: the barracks is the angry one
    if (kind === 'woes')
      for (const [x, y, d] of [[cx - 9, ty + 4, -1], [cx - 13, ty + 5, -1], [cx + 9, ty + 4, 1], [cx + 13, ty + 5, 1], [cx - 15, gy - 21, -1], [cx + 15, gy - 21, 1]] as const) {
        l.set(x + d, y - 3, ASH[4]);
        l.set(x, y - 2, ASH[3]);
        l.set(x, y - 1, ASH[2]);
      }
  });
  // the hollow at its foot: a door a little too small, a team cloth over it, moonlight inside
  // (off the middle: centred under the brow, between two arms, it read as a mouth)
  layer(p, (l) => hollow(l, cx - 4, gy - 4, 2.6, 5));
  layer(p, (l) => {
    lantern(l, cx - 9, ty + 3, 3);
    if (lure) {
      lantern(l, cx + half - 3, ty + 4, 5);
      lantern(l, cx + 9, ty + 2, 3);
    }
    // the Wynd: a perch-nest in its east limbs, where an owl comes home
    if (wynd) {
      ball(l, cx + 13, ty - 7, 3.4, 1.8, BARK, 0.1);
      for (let x = cx + 10; x <= cx + 16; x += 2) l.set(x, ty - 8, BARK[4]);
    }
  });
}

/**
 * The Tree of Strife and its tiers (the seat, 4×4). A great trunk on buttress roots that fold like an ancient's knees,
 * a crown the width of the footprint, a hollow door lit from within, lanterns and team ribbons in the boughs.
 * `tier` 0 the Tree of Strife, 1 of Aches (broader, hung with moss), 2 of Grudges (hollowed, its crown thinning,
 * moonlight in the hollows, a head taller).
 */
function seat(p: Pix, F: number, S: number, tier: 0 | 1 | 2) {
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
    ribbon(l, cx - 21, by - 1, 8, -1);
    ribbon(l, cx + 19, by - 2, 8, 1);
    if (tier >= 1) ribbon(l, cx - 12, by - 4, 6, 0);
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
    lantern(l, cx - 16, by - 3, 4);
    lantern(l, cx + 15, by - 4, 5);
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
export const TREES: Record<AncientKind, { size: number; top: number; paint: (p: Pix, F: number, S: number) => void }> = {
  strife: { size: 4, top: 44, paint: (p, F, S) => seat(p, F, S, 0) },
  aches: { size: 4, top: 52, paint: (p, F, S) => seat(p, F, S, 1) },
  grudges: { size: 4, top: 60, paint: (p, F, S) => seat(p, F, S, 2) },
  woes: { size: 3, top: 26, paint: (p, F, S) => ancient(p, F, S, 'woes') },
  lure: { size: 3, top: 30, paint: (p, F, S) => ancient(p, F, S, 'lure') },
  wynd: { size: 3, top: 26, paint: (p, F, S) => ancient(p, F, S, 'wynd') },
  prosecutor: { size: 2, top: 36, paint: prosecutor },
};

void INK;
void tone;
void MOON;
