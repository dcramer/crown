/**
 * The Night Elms' lesser buildings (ART-BIBLE §3, "Buildings"): each standing in a moss ring, and each its own shape
 * at 1× (r7: they were all one blue-black tree, and a Moonwell couldn't be told from an Ancient):
 *
 * - The Moonwell: a low basin of pale stone brimming with moonlight, a stone crescent moon standing in its back rim;
 *   it wanes as it's drawn. No tree.
 * - The Wellspring: a spire of three roots braided round each other, a mote of moonlight caged at its top, a spring
 *   at its foot.
 * - The Bowyer's Glade: a hunters' lodge, a cone of bent poles thatched in night leaf, antlers lashed at its peak,
 *   a tall crescent bow stood against a ringed straw butt beside it.
 * - The Haunter's Hall: a great broken stump, hollow, a moon-forge burning in it and up out of its open top, two
 *   moon-glaives crossed on its shoulder, a whetstone beside it.
 * - The Nightsabre Den: a heap of pale boulders under a fallen elm's arching trunk, a great pale cat crouched on the
 *   trunk with its head up, a cat's eyes in the mouth.
 * - The Altar of Elderly: a henge, two standing stones and their lintel, banners hung in the gate, a bare silver
 *   elder behind it and the altar before it.
 * - The Entangled Vein: a gold-veined crag gripped by a stunted tree's roots, the mine's mouth lit under them.
 *
 * Painters on the hero layout, as trees.ts: canvas `S` (= size × 16) wide and `S + top` tall, `F` the footprint's top;
 * `i` is the frame (0 built, 1… its work frames: hero.ts `work`).
 */
import { Pix, hash2 } from '../Pix';
import { ASH, BARK, ELDER, LEATHER, MOON, MOON_HEART, MOSS, NIGHTLEAF, STONE, TEAM, ball, blossoms, crown, hollow, lantern, layer, limb, mossRing, ribbon, rootKnee, speckle, tone, trunk } from './kit';

/** Gold in the rock, warm and few. */
const GOLD = [0x5a4422, 0x8a6a2e, 0xc09a44, 0xe8c870];
/** Straw for the butts, a dull wheat. */
const STRAW = [0x4a3e26, 0x6a5a38, 0x8c7a4e, 0xac9a66];
/** Pale bow-wood. */
const PALE = [0x5a524a, 0x7e7468, 0xa09484, 0xbcb09e];
/** The Moonwell's stone: ash short of its bone-white top, so the water's silver is the lightest thing in the well (a dozen
 * bone-white crescents were the palest thing in an Elms base by day). */
const WELLSTONE = ASH.slice(0, 3);
/** Dark water and the hollow's dark. */
const DEEP = 0x0c0a0e;

/** A pale stone set upright, lit on its left, with an optional moon rune (`glow` 0 dim … 2 bright). */
function stone(l: Pix, x: number, gy: number, w: number, h: number, rune: boolean, seed: number, glow = 1) {
  for (let y = gy - h; y <= gy; y++) {
    const t = (y - (gy - h)) / h;
    const hw = w / 2 - (t < 0.2 ? (0.2 - t) * w * 1.6 : 0);
    for (let xx = Math.round(x - hw); xx <= Math.round(x + hw); xx++) {
      const nx = (xx - x) / Math.max(1, hw);
      l.set(xx, y, ASH[nx < -0.4 ? 3 : nx < 0.3 ? 2 : 1] - (hash2(xx, y, seed) < 0.12 ? 0x0a0a0a : 0));
    }
  }
  speckle(l, x - w, gy - h, w * 2, h, MOSS[2], 0.1, seed, ASH[1]);
  if (rune) rune3(l, x, gy - Math.round(h * 0.6), glow);
}

/** A moon rune: three points down a stone, bright to dim. */
function rune3(l: Pix, x: number, y: number, glow = 1) {
  const g = Math.max(0, Math.min(2, glow));
  l.set(x, y, MOON[2 + g]);
  l.set(x, y + 1, MOON[1 + g]);
  l.set(x - 1, y + 2, MOON[g]);
}

/**
 * The Moonwell, by level (0 brimming, 1 waning, 2 low, 3 dry), and frame `i` of its shimmer: a broad basin of pale
 * stone, its pool of moonlight on black water, a stone crescent standing in its back rim (the moon it's named for:
 * a tree over it made it one more tree in the grove).
 */
export function moonwell(p: Pix, F: number, S: number, lv = 0, i = 0) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 61,
    by = gy - 6,
    dry = lv === 3;
  layer(p, (l) => mossRing(l, cx, gy - 1, S / 2 - 1, 4, seed), null);
  // the crescent: a disc less a disc, open to the upper right, standing in the basin's back rim; pale stone, its
  // inner edge lit with moonlight while the well holds any
  const mx = cx - 1,
    my = by - 13,
    R = 11.5,
    ox = mx + 5,
    oy = my - 4,
    R2 = 9.6;
  layer(p, (l) => {
    for (let y = Math.floor(my - R); y <= my + R; y++)
      for (let x = Math.floor(mx - R); x <= mx + R; x++) {
        const d1 = Math.hypot(x + 0.5 - mx, y + 0.5 - my),
          d2 = Math.hypot(x + 0.5 - ox, y + 0.5 - oy);
        if (d1 > R || d2 <= R2) continue;
        const nx = (x + 0.5 - mx) / R,
          ny = (y + 0.5 - my) / R;
        if (d2 - R2 < 1.2 && !dry) l.set(x, y, lv < 2 ? MOON[3] : MOON[2]);
        else l.set(x, y, tone(WELLSTONE, 0.62 - nx * 0.4 - ny * 0.25 - (d1 > R - 1.2 && nx > 0 ? 0.2 : 0), x, y));
      }
    // the seams of its carved stone, and moss up its foot
    for (const t of [0.3, 0.55, 0.8]) {
      const a = Math.PI * (0.45 + t * 0.9);
      l.set(Math.round(mx + Math.cos(a) * (R - 3)), Math.round(my + Math.sin(a) * (R - 3)), ASH[1]);
    }
    speckle(l, mx - R, my + 4, R * 2, R, MOSS[2], 0.18, seed + 3, ASH[1]);
  });
  // a team banner hung off the crescent's back
  layer(p, (l) => ribbon(l, mx - 13, my - 3, 7, -1, 4));
  // the basin: its outer wall in front, its rim, the pool in it
  layer(p, (l) => {
    l.ellipse(cx, by + 2.5, 14, 6, (x, y, nx, ny) => (ny > -0.1 ? tone(STONE, 0.5 - nx * 0.3 + (hash2(x >> 1, y, seed) < 0.15 ? -0.15 : 0), x, y) : null));
    l.ellipse(cx, by, 14, 6, (x, y, nx, ny) => tone(WELLSTONE, 0.66 - ny * 0.3 - nx * 0.2 + (hash2(x, y, seed) < 0.12 ? -0.12 : 0), x, y));
    // the stones' joints, round the rim and down the wall
    for (let a = 0.2; a < Math.PI * 2; a += 0.75) {
      const x = Math.round(cx + Math.cos(a) * 12.6),
        y = Math.round(by + Math.sin(a) * 5.3);
      l.set(x, y, ASH[0]);
      if (Math.sin(a) > 0.2) l.set(x, y + 2, STONE[0]);
    }
  });
  layer(p, (l) => {
    const depth = [0, 0.6, 1.4, 2.4][lv];
    const lit = [MOON_HEART, MOON[3], 0x363a40, 0x272a30, 0x1c1e23];
    // a ripple ring running out across the pool, frame by frame
    const ring = [0.35, 0.55, 0.75, 0.9][i & 3];
    l.ellipse(cx, by - 0.5 + depth * 0.3, 10.4 - depth, 4 - depth * 0.5, (x, y, nx, ny) => {
      const r = nx * nx + ny * ny;
      if (dry) return r < 0.5 ? 0x1a1816 : 0x262220;
      // moonlight on dark water: a lavender heart and its silver ring on still black water (a pool lavender to its rim sat
      // a ΔE of 12–18 from every step of a steel-blue side's banner, teamcheck)
      const k = Math.min(4, Math.floor(r * 4) + lv);
      if (lv < 2 && Math.abs(Math.sqrt(r) - ring) < 0.07 && hash2(x, y, seed + i) < 0.7) return lit[Math.max(1, k - 1)];
      return hash2(x, y, seed + 2 + i) < 0.18 ? lit[Math.min(4, k + 1)] : lit[k];
    });
  }, null);
  // motes of light rising off it, a pixel higher each frame
  if (lv < 2)
    layer(p, (l) => {
      for (const [dx, dy] of [[-4, 2], [3, 5], [6, 1], [-1, 8], [1, 12]] as const) {
        const y = (dy + i * 2) % 14;
        l.set(cx + dx, by - 3 - y, y > 8 ? MOON[2] : y > 4 ? MOON[3] : MOON[4]);
      }
    }, null);
}

/**
 * The Wellspring, frame `i`: three roots braided round each other into a spire, opening near the top into a cage
 * round a mote of moonlight, a spring welling at its foot. Tall and thin where the Moonwell is low and broad.
 */
export function wellspring(p: Pix, F: number, S: number, i = 0) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 121;
  const base = gy - 5,
    tip = 3;
  const oy = Math.round(base - 0.785 * (base - tip));
  layer(p, (l) => mossRing(l, cx, gy - 1, S / 2 - 1, 4, seed), null);
  // the spring at its foot, between the roots
  layer(p, (l) => {
    l.ellipse(cx, gy - 3, 11, 3.6, (x, y, nx, ny) => {
      const r = nx * nx + ny * ny;
      if (r > 0.7) return ASH[ny < 0 ? 3 : 1];
      return r < 0.18 ? MOON[4] : r < 0.45 ? (hash2(x, y, seed + i) < 0.3 ? MOON[4] : MOON[3]) : 0x2a2732;
    });
  });
  // a strand's centre at t (0 foot … 1 tip): wide apart at the foot, braided tight, then parting round the cage
  const braid = (t: number) => 7 * (1 - t) ** 1.6 + 1.2;
  const bulge = (t: number) => (t > 0.6 && t < 0.97 ? Math.sin(((t - 0.6) / 0.37) * Math.PI) * 6 : 0);
  const strand = (l: Pix, k: number, front: boolean) => {
    for (let y = base; y >= tip; y--) {
      const t = (base - y) / (base - tip);
      const ph = t * 8.5 + (k * Math.PI * 2) / 3;
      const c = Math.max(0, Math.min(1, (t - 0.55) / 0.1));
      if ((c < 0.5 ? Math.cos(ph) > 0 : k !== 1) !== front) continue;
      const x = cx + Math.sin(ph) * braid(t) * (1 - c) + [-1, 0.15, 1][k] * bulge(t);
      const w = 2.6 * (1 - t) + 0.7;
      for (let yy = Math.floor(y - w * 0.6); yy <= y + w * 0.6; yy++)
        for (let xx = Math.floor(x - w); xx <= x + w; xx++) {
          const nx = (xx + 0.5 - x) / w;
          if (Math.abs(nx) > 1) continue;
          l.set(xx, yy, tone(ELDER, 0.55 - nx * 0.4 + (front ? 0.15 : -0.15), xx, yy));
        }
    }
  };
  layer(p, (l) => {
    for (let k = 0; k < 3; k++) strand(l, k, false);
  });
  // the mote in its cage: pulsing, frame by frame
  layer(p, (l) => {
    const r = [3.2, 3.7, 4.1, 3.7][i & 3];
    l.ellipse(cx, oy, r + 1.4, r + 1.4, (x, y, nx, ny) => (nx * nx + ny * ny > 0.75 ? (hash2(x, y, seed + i) < 0.5 ? MOON[1] : null) : MOON[2]));
    l.ellipse(cx - 0.4, oy - 0.4, r, r, (x, y, nx, ny) => (nx * nx + ny * ny < 0.35 ? MOON[4] : MOON[3]));
  }, null);
  layer(p, (l) => {
    for (let k = 0; k < 3; k++) strand(l, k, true);
    // where the roots leave the ground, spread toward the spring
    limb(l, cx - 2, base, cx - 7, base + 1, cx - 11, gy - 2, 2, ELDER, 0.5);
    limb(l, cx + 2, base, cx + 7, base + 1, cx + 11, gy - 1, 2, ELDER, 0.5);
    speckle(l, cx - 12, base - 8, 24, 12, MOSS[3], 0.12, seed + 4, ELDER[2]);
  });
  // a team cloth wound round the braid
  layer(p, (l) => ribbon(l, cx + 1, base - 18, 6, 1, 4));
  // motes circling the cage
  layer(p, (l) => {
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3 + i * 0.7;
      l.set(Math.round(cx + Math.cos(a) * 9), Math.round(oy + 2 + Math.sin(a) * 3), Math.sin(a) > 0 ? MOON[4] : MOON[3]);
    }
  }, null);
}

/**
 * The Bowyer's Glade, frame `i`: a hunters' lodge, a tall cone of bent poles thatched in night leaf, the poles
 * crossed past its peak and antlers lashed there, its door flap drawn back on lamplight; a tall crescent bow stood against a
 * butt beside it. A cone, where every ancient is a crown on a trunk.
 */
export function bowyer(p: Pix, F: number, S: number, i = 0) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 71;
  const apex = gy - 46,
    foot = gy - 2,
    half = 15;
  // the lodge stands left of the footprint's middle, the range's mark beside it
  const kx = cx - 5;
  layer(p, (l) => mossRing(l, cx, gy - 1, S / 2 - 1, 5, seed), null);
  // the poles behind, crossing past the peak
  layer(p, (l) => {
    for (const [dx, tx] of [[-half + 2, 5], [half - 2, -5], [-5, 2], [5, -2]] as const) l.line(kx + dx, foot, kx + tx, apex - 7, BARK[dx < 0 ? 3 : 2]);
  });
  // the thatch: rows of night leaf, each lapping the one under, lit down the left
  layer(p, (l) => {
    for (let y = apex; y <= foot; y++) {
      const t = (y - apex) / (foot - apex);
      const w = 2 + (half - 2) * t ** 0.8 + Math.sin(t * Math.PI) * 1.5;
      const row = Math.floor((y - apex) / 4),
        ry = (y - apex) % 4;
      for (let x = Math.round(kx - w); x <= Math.round(kx + w); x++) {
        const nx = (x + 0.5 - kx) / (w + 0.5);
        let v = 0.62 - nx * 0.42 - (ry === 3 ? 0.3 : ry === 0 ? -0.1 : 0);
        if ((x + row * 3) % 7 === 0 && ry > 0) v -= 0.2;
        l.set(x, y, tone(NIGHTLEAF, v + (hash2(x, y, seed) - 0.5) * 0.12, x, y));
      }
      // the hem of each row ragged, a leaf hanging past it
      if (ry === 3) for (let x = Math.round(kx - w); x <= kx + w; x += 3) if (hash2(x, row, seed) < 0.5) l.set(x - 1, y + 1, NIGHTLEAF[1]);
    }
    blossoms(l, [[kx - 6, apex + 22, 4], [kx + 4, apex + 12, 3], [kx - 2, apex + 32, 5]], 5, seed);
  });
  // the poles over the thatch, bound at the peak, and the antlers lashed there
  layer(p, (l) => {
    for (const [dx, tx] of [[-half + 1, 4], [half - 1, -4]] as const) {
      l.line(kx + dx, foot, kx + tx, apex - 8, BARK[3]);
      l.line(kx + dx + 1, foot, kx + tx + 1, apex - 8, BARK[1]);
    }
    l.rect(kx - 2, apex + 1, 5, 2, LEATHER[3]);
    for (const s of [-1, 1]) {
      const x0 = kx + s * 2,
        y0 = apex + 1;
      l.line(x0, y0, x0 + s * 7, y0 - 6, ASH[3]);
      l.line(x0 + s * 3, y0 - 2, x0 + s * 3, y0 - 6, ASH[4]);
      l.line(x0 + s * 5, y0 - 4, x0 + s * 7, y0 - 9, ASH[3]);
      l.set(x0 + s * 8, y0 - 7, ASH[2]);
    }
  });
  // a pennant streaming off the poles' tips
  layer(p, (l) => {
    for (let j = 0; j < 9; j++) for (let k = 0; k < 2; k++) l.set(kx + 5 + j, apex - 8 + k + Math.round(Math.sin(j * 0.8 + i * 1.6) * 0.9) + (j > 5 ? 1 : 0), TEAM[k === 0 ? 4 : 2]);
  });
  // the door: an arched mouth, the flap drawn back in team cloth, lamplight inside
  layer(p, (l) => {
    l.ellipse(kx + 1, foot - 7, 4.5, 8, (x, y, nx) => (y > foot ? null : foot - y < 2 ? (Math.abs(nx) < 0.5 ? MOON[3] : MOON[1]) : DEEP));
    for (let y = foot - 13; y <= foot; y++) for (let k = 0; k < 3; k++) l.set(kx - 5 + k - Math.round((y - (foot - 13)) * 0.15), y, TEAM[k === 0 ? 4 : k === 2 ? 2 : 3]);
  });
  // the range's mark: a tall crescent bow of pale wood stood up against a ringed straw butt on its legs, the bow's
  // tips over the lodge's peak
  layer(p, (l) => {
    const sx = cx + 21,
      y0 = gy - 60,
      y1 = gy - 3;
    l.line(sx, y0 + 1, sx, y1 - 1, PALE[0]);
    for (let y = y0; y <= y1; y++) {
      const t = (y - y0) / (y1 - y0),
        x = Math.round(sx - Math.sin(t * Math.PI) * 9);
      const w = t > 0.12 && t < 0.88 ? 2 : 1;
      for (let k = 0; k < w; k++) l.set(x + k, y, PALE[k === 0 ? 3 : 1]);
    }
    const gyp = Math.round((y0 + y1) / 2);
    l.rect(sx - 10, gyp - 2, 3, 5, LEATHER[3]);
  });
  layer(p, (l) => {
    const bx = cx + 16,
      bby = gy - 13;
    l.line(bx - 4, gy - 1, bx - 1, bby, BARK[2]);
    l.line(bx + 4, gy - 1, bx + 1, bby, BARK[2]);
    l.line(bx + 1, gy - 1, bx, bby, BARK[1]);
    l.ellipse(bx, bby, 6.5, 6.5, (x, y, nx, ny) => {
      const r = Math.sqrt(nx * nx + ny * ny);
      return r > 0.84 ? STRAW[ny + nx < 0 ? 3 : 1] : r > 0.6 ? ASH[4] : r > 0.36 ? TEAM[3] : ASH[4];
    });
    l.rect(bx - 1, bby - 1, 2, 2, TEAM[4]);
    for (const [dx, dy] of [[-2, -2], [1, 2], [2, -1]] as const) {
      l.line(bx + dx, bby + dy, bx - 4 + dx, bby - 3 + dy, PALE[3]);
      l.set(bx - 4 + dx, bby - 3 + dy, ASH[4]);
    }
  });
}

/**
 * The Haunter's Hall, frame `i`: a great broken stump, hollow, no crown, its splintered rim open to the sky and a
 * moon-forge burning in it, the light rising out of its top and lit in its door; two moon-glaives crossed on its shoulder, a whetstone beside it.
 */
export function haunter(p: Pix, F: number, S: number, i = 0) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 81;
  const top = gy - 34,
    hw0 = 13;
  layer(p, (l) => mossRing(l, cx, gy - 1, S / 2 - 1, 5, seed), null);
  // the light standing up out of its open top, flaring as the forge works
  layer(p, (l) => {
    const hgt = [10, 14, 12, 16][i & 3];
    for (let y = top - hgt; y < top + 2; y++) {
      const t = (top + 2 - y) / (hgt + 2);
      const w = (1 - t) * 6 + 0.5;
      // (pale and grey-violet, never the lavender's middle steps: a column of those sat a ΔE of 14 from a blue side's banner)
      for (let x = Math.round(cx - w); x <= cx + w; x++) if (hash2(x, y, seed + i) < 0.75 - t * 0.5) l.set(x, y, t > 0.6 ? 0x3a3644 : Math.abs(x - cx) < w * 0.4 ? MOON[4] : MOON[3]);
    }
  }, null);
  // the stump: broad, squat, its bark furrowed, flaring into its roots
  layer(p, (l) => {
    trunk(l, cx, top, gy - 2, (t) => hw0 + t * t * t * 6 + Math.sin(t * 9) * 0.5, (t) => Math.sin(t * 2.4) * 0.8, BARK, seed);
    // the splintered rim: teeth of broken wood standing up round the open top
    for (let x = cx - hw0; x <= cx + hw0; x++) {
      const h = hash2(x >> 1, 1, seed) < 0.45 ? 2 + Math.floor(hash2(x >> 1, 2, seed) * 6) : 0;
      for (let y = top - h; y < top; y++) l.set(x, y, tone(BARK, 0.6 - ((x - cx) / hw0) * 0.4, x, y));
    }
  });
  // the hollow top: a cut ring of pale heartwood round the dark, the forge's glow at its heart
  layer(p, (l) => {
    l.ellipse(cx, top + 1, hw0 - 1, 3.6, (x, y, nx, ny) => {
      const r = nx * nx + ny * ny;
      if (r > 0.62) return ny < 0 ? ELDER[3] : ELDER[4];
      return r < 0.2 ? MOON[3] : r < 0.4 ? 0x3a3644 : DEEP;
    });
  }, null);
  layer(p, (l) => {
    rootKnee(l, cx - 9, gy - 10, cx - 16, gy - 10, cx - S / 2 + 2, gy, 3.6, BARK, seed);
    rootKnee(l, cx + 9, gy - 10, cx + 16, gy - 9, cx + S / 2 - 2, gy, 3.6, BARK, seed + 1);
  });
  // the door, the forge lit in it: an anvil stone, the moon-iron white on it
  layer(p, (l) => hollow(l, cx - 1, gy - 4, 5, 9, true), null);
  layer(p, (l) => {
    l.rect(cx - 3, gy - 5, 6, 2, STONE[3]);
    l.rect(cx - 2, gy - 3, 4, 2, STONE[1]);
    l.set(cx, gy - 6, MOON[4]);
    l.set(cx - 1, gy - 6, i ? MOON[4] : MOON[3]);
    // sparks off the anvil while it works
    if (i) for (let k = 0; k < 3; k++) l.set(cx - 2 + ((k * 3 + i * 2) % 6), gy - 8 - ((k + i) % 3) * 2, MOON[4]);
  }, null);
  // the smith's mark: two moon-glaives crossed on the stump's shoulder, their crescent blades standing over its rim
  // (the Hauntress's thrown disc drawn this big read as smoke off the forge)
  layer(p, (l) => {
    for (const [bx, by, tx, ty] of [[cx + 6, top + 13, cx + 19, top - 12], [cx + 20, top + 13, cx + 8, top - 12]] as const) {
      l.line(bx, by, tx, ty, LEATHER[2]);
      l.line(bx + 1, by, tx + 1, ty, LEATHER[1]);
      const n = Math.hypot(tx - bx, ty - by),
        dx = (tx - bx) / n,
        dy = (ty - by) / n;
      for (let y = ty - 6; y <= ty + 6; y++)
        for (let x = tx - 6; x <= tx + 6; x++) {
          const ax = x + 0.5 - tx,
            ay = y + 0.5 - ty;
          const o = ax * ax + ay * ay,
            ix = ax + dx * 2.2,
            iy = ay + dy * 2.2;
          if (o > 4.6 * 4.6 || ix * ix + iy * iy < 4 * 4) continue;
          l.set(x, y, o > 3.8 * 3.8 ? MOON[4] : MOON[3]);
        }
    }
  });
  // and the whetstone beside it: a stone wheel on a trestle, its crank
  layer(p, (l) => {
    const wx = 6,
      wy = gy - 13;
    l.line(wx - 4, gy - 1, wx, wy, BARK[2]);
    l.line(wx + 4, gy - 1, wx, wy, BARK[3]);
    l.ellipse(wx, wy, 5.5, 5.5, (x, y, nx, ny) => {
      const r = nx * nx + ny * ny;
      return r > 0.7 ? STONE[ny < 0 ? 4 : 2] : r > 0.45 ? STONE[0] : r > 0.08 ? STONE[nx + ny < 0 ? 3 : 2] : BARK[1];
    });
    l.line(wx, wy, wx + 3, wy - 3, BARK[3]);
  });
  // a team banner hung down its face from the rim
  layer(p, (l) => ribbon(l, cx + 4, top + 2, 8, 0, 4));
}

/**
 * The Nightsabre Den, frame `i`: a heap of pale boulders under a fallen elm's arching trunk, its root-plate standing up
 * at the back, a cat's eyes in the dark of its mouth (they look about while it works), claw marks in the bark.
 */
export function den(p: Pix, F: number, S: number, i = 0) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 91;
  layer(p, (l) => mossRing(l, cx, gy - 1, S / 2 - 1, 5, seed), null);
  // the boulders heaped behind and either side
  layer(p, (l) => {
    ball(l, cx - 12, gy - 10, 10, 9, ASH, -0.05);
    ball(l, cx + 11, gy - 9, 9, 8, ASH, -0.08);
    ball(l, cx + 1, gy - 15, 9, 7, ASH, -0.02);
    speckle(l, 0, gy - 26, S, 24, MOSS[2], 0.08, seed + 2);
  });
  // the root-plate of the fallen elm standing up at the back left, roots splayed
  layer(p, (l) => {
    l.ellipse(cx - 17, gy - 22, 5, 8, (x, y, nx, ny) => tone(BARK, 0.5 - nx * 0.3 - ny * 0.2, x, y));
    for (const [dx, dy] of [[-5, -9], [-1, -11], [3, -8], [-7, -3]] as const) l.line(cx - 17, gy - 22, cx - 17 + dx, gy - 22 + dy, BARK[2]);
  });
  // the trunk, the den's roof, arching over the mouth
  layer(p, (l) => {
    limb(l, cx - 16, gy - 18, cx - 2, gy - 32, cx + 21, gy - 14, 5.5, BARK, 0.35);
    // claw marks raked in the bark
    for (let k = 0; k < 3; k++) l.line(cx + 5 + k * 2, gy - 26, cx + 7 + k * 2, gy - 21, ELDER[4]);
  });
  // the den's mouth, the cat's eyes in it
  layer(p, (l) => hollow(l, cx, gy - 3, 8, 9, false), null);
  layer(p, (l) => {
    const e = [0, -1, 1][i % 3];
    if (i !== 3) {
      for (const dx of [-2, 2]) {
        l.set(cx + dx + e, gy - 7, MOON[4]);
        l.set(cx + dx + e, gy - 6, MOON[2]);
      }
    }
  }, null);
  layer(p, (l) => ribbon(l, cx - 9, gy - 24, 7, 1));
  layer(p, (l) => lantern(l, cx + 12, gy - 18, 3), null);
  // claw rakes in the boulder beside the door
  layer(p, (l) => {
    for (let k = 0; k < 3; k++) l.line(cx + 10 + k * 2, gy - 15, cx + 13 + k * 2, gy - 8, ASH[0]);
  }, null);
  // the stable's mark: a great cat crouched along the trunk over the mouth, its head up in profile, ears high
  layer(p, (l) => {
    const hx = cx + 10,
      hy = gy - 38;
    // the tail hung down the trunk's back
    l.line(cx - 10, gy - 33, cx - 14, gy - 28, ASH[2]);
    l.line(cx - 14, gy - 28, cx - 13, gy - 24, ASH[1]);
    ball(l, cx - 1, gy - 33, 9, 3.4, ASH, -0.04);
    for (const sx of [-7, -4, -1, 2, 5]) {
      l.set(cx + sx, gy - 36, ASH[0]);
      l.set(cx + sx - 1, gy - 35, ASH[1]);
    }
    // a team cloth thrown over its back, as the riders' saddles are (the pale cat had thinned the side's colour under
    // teamcheck's building bar)
    for (let x = cx - 6; x <= cx + 3; x++)
      for (let y = gy - 36; y <= gy - 30; y++) if (l.has(x, y) || y >= gy - 32) l.set(x, y, TEAM[y === gy - 36 ? 4 : x === cx - 6 || x === cx + 3 ? 2 : 3]);
    for (let x = cx - 6; x <= cx + 3; x += 2) l.set(x, gy - 29, MOON[3]);
    // a forepaw over the trunk's edge
    l.rect(hx - 2, gy - 32, 3, 4, ASH[3]);
    l.rect(hx - 2, gy - 29, 4, 1, ASH[4]);
    ball(l, hx, hy, 4.8, 4.4, ASH, 0.12);
    ball(l, hx + 3.4, hy + 1.6, 1.9, 1.6, ASH, 0.36);
    for (const [ex, c] of [[-2, ASH[2]], [1, ASH[3]]] as const) {
      l.set(hx + ex, hy - 4, c);
      l.set(hx + ex, hy - 5, c);
      l.set(hx + ex + 1, hy - 4, c);
      l.set(hx + ex, hy - 6, ASH[0]);
    }
    l.set(hx + 5, hy + 1, ASH[0]);
    l.set(hx + 3, hy + 3, ASH[1]);
    l.set(hx + 4, hy + 3, ASH[1]);
    l.set(hx + 1, hy - 1, ASH[0]);
    l.set(hx + 2, hy - 1, ASH[0]);
    l.set(hx - 2, hy + 1, ASH[0]);
  });
  layer(p, (l) => l.set(cx + 12, gy - 38, MOON[3]), null);
}

/**
 * The Altar of Elderly, frame `i`: a henge, two tall standing stones and their lintel, team banners hung in the gate
 * and a moon rune cut in each stone, pulsing while it works; a bare silver elder behind it, the altar before it, a
 * lesser stone either side.
 */
export function altar(p: Pix, F: number, S: number, i = 0) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 101;
  const lt = gy - 29;
  layer(p, (l) => mossRing(l, cx, gy - 1, S / 2 - 1, 5, seed), null);
  // the elder behind: pale, bare, its limbs up past the lintel, a thin crown in blossom
  layer(p, (l) => {
    for (const [x1, y1, w] of [[cx - 14, lt - 14, 1.8], [cx + 13, lt - 12, 1.8], [cx - 5, lt - 20, 1.4], [cx + 6, lt - 21, 1.4]] as const) limb(l, cx, lt + 8, (cx + x1) / 2, lt - 2, x1, y1, w, ELDER, 0.6, 0.15);
    trunk(l, cx, lt - 2, gy - 8, (t) => 2.6 + t * 2, (t) => Math.sin(t * 3.4) * 1.2, ELDER, seed, false);
  });
  // its twigs forking off the limbs' ends, a moon blossom at each tip (a thin crown in clumps read as lollipops)
  layer(p, (l) => {
    for (const [x, y, d] of [[cx - 14, lt - 14, -1], [cx + 13, lt - 12, 1], [cx - 5, lt - 20, -1], [cx + 6, lt - 21, 1]] as const) {
      for (const [dx, dy] of [[d * 3, -3], [0, -4], [-d * 2, -2]] as const) {
        l.line(x, y, x + dx, y + dy, ELDER[3]);
        l.set(x + dx, y + dy - 1, hash2(x, dx, seed) < 0.5 ? MOON[4] : MOON[3]);
      }
    }
  }, null);
  // the gate: two standing stones and the lintel over them
  const stoneAt = (l: Pix, x: number) => {
    for (let y = lt + 4; y <= gy - 1; y++)
      for (let xx = x - 4; xx <= x + 4; xx++) {
        const t = (y - lt) / (gy - lt);
        if (Math.abs(xx - x) > 3.5 + t * 0.8) continue;
        const nx = (xx - x) / 4;
        l.set(xx, y, tone(ASH, 0.7 - nx * 0.45 + (hash2(xx, y >> 1, seed) < 0.12 ? -0.15 : 0), xx, y));
      }
    speckle(l, x - 5, gy - 12, 10, 12, MOSS[2], 0.22, seed + x, ASH[1]);
  };
  layer(p, (l) => {
    stoneAt(l, cx - 13);
    stoneAt(l, cx + 13);
  });
  layer(p, (l) => {
    for (let y = lt - 1; y <= lt + 5; y++)
      for (let x = cx - 20; x <= cx + 20; x++) {
        const sag = Math.abs(x - cx) > 18 && y === lt - 1 ? 1 : 0;
        if (sag) continue;
        l.set(x, y, tone(ASH, y === lt - 1 ? 0.95 : y === lt + 5 ? 0.15 : 0.6 - ((x - cx) / 20) * 0.25, x, y));
      }
    speckle(l, cx - 20, lt, 40, 3, MOSS[3], 0.1, seed + 9, ASH[2]);
  });
  // the runes, pulsing while it works
  const g = [1, 2, 2, 1][i & 3];
  layer(p, (l) => {
    rune3(l, cx - 13, lt + 10, g);
    rune3(l, cx + 13, lt + 10, g);
    for (const x of [cx - 4, cx, cx + 4]) l.set(x, lt + 2, MOON[1 + g]);
  }, null);
  // the banners hung in the gate from the lintel
  layer(p, (l) => {
    ribbon(l, cx - 6, lt + 5, 9, i ? 1 : 0, 3);
    ribbon(l, cx + 4, lt + 5, 9, i ? -1 : 0, 3);
  });
  // the altar before it, a moon-bowl on it, light rising off it
  layer(p, (l) => {
    l.rect(cx - 6, gy - 7, 12, 3, ASH[3]);
    l.rect(cx - 6, gy - 4, 12, 1, ASH[1]);
    l.rect(cx - 5, gy - 3, 3, 3, ASH[1]);
    l.rect(cx + 2, gy - 3, 3, 3, ASH[1]);
    l.rect(cx - 2, gy - 9, 4, 2, STONE[2]);
  });
  layer(p, (l) => {
    l.rect(cx - 1, gy - 10, 2, 1, MOON[4]);
    l.set(cx, gy - 12 - (i & 1), MOON[3]);
    l.set(cx - 1, gy - 15 - (i & 1), MOON[2]);
  }, null);
  layer(p, (l) => {
    stone(l, cx - 21, gy + 1, 3, 7, true, seed + 3, g - 1);
    stone(l, cx + 21, gy + 1, 3, 6, true, seed + 5, g - 1);
  });
}

/**
 * The Entangled Vein: 0 worked, 1 running thin (a few seams left), 2 spent (the gold gone, the tree thinning). A crag
 * of pale rock seamed with gold, a stunted tree on its shoulder gripping it with roots down to the ground, the mine's
 * mouth lit under them. The rock is the mass: a crown over it was one more tree.
 */
export function vein(p: Pix, F: number, S: number, lv = 0, i = 0) {
  const cx = S / 2,
    gy = F + S - 5,
    seed = 111;
  layer(p, (l) => mossRing(l, cx, gy - 1, S / 2 - 1, 5, seed), null);
  // the crag, gold in its seams, glinting by turns
  // (a crag in flat facets, peaked: round boulders under an arching root were the Den again)
  layer(p, (l) => {
    const facet = (pts: [number, number][], v: number) => l.poly(pts, (x, y) => tone(STONE, v + (hash2(x >> 1, y >> 1, seed) - 0.5) * 0.12, x, y));
    facet([[cx - 20, gy], [cx - 17, gy - 14], [cx - 9, gy - 30], [cx - 4, gy - 22], [cx - 6, gy]], 0.8);
    facet([[cx - 6, gy], [cx - 4, gy - 22], [cx - 9, gy - 30], [cx + 2, gy - 36], [cx + 6, gy - 20], [cx + 4, gy]], 0.55);
    facet([[cx + 4, gy], [cx + 6, gy - 20], [cx + 2, gy - 36], [cx + 13, gy - 24], [cx + 20, gy - 8], [cx + 20, gy]], 0.3);
    facet([[cx - 9, gy - 30], [cx + 2, gy - 36], [cx - 1, gy - 31]], 0.95);
    // its ledges: dark cracks across it
    for (const [x0, y0, x1, y1] of [[cx - 14, gy - 16, cx - 6, gy - 19], [cx + 2, gy - 12, cx + 12, gy - 15], [cx - 10, gy - 7, cx - 2, gy - 6]] as const) l.line(x0, y0, x1, y1, STONE[0]);
    for (let k = 0; k < [30, 8, 0][lv]; k++) {
      const x = Math.round(cx - 17 + hash2(k, 1, seed) * 32),
        y = Math.round(gy - 27 + hash2(k, 2, seed) * 22);
      if (l.has(x, y)) {
        l.set(x, y, GOLD[(k + i) % 3 === 0 ? 3 : 2]);
        if (l.has(x + 1, y)) l.set(x + 1, y, GOLD[1]);
      }
    }
  });
  // the stunted tree on its shoulder, and a thin crown
  const tx = cx + 7,
    ty = gy - 38;
  layer(p, (l) => {
    const cl = crown(l, tx + 1, ty - 3, 10, 7, seed, { n: 8, thin: lv === 2 ? 0.35 : 0, size: 0.8 });
    blossoms(l, cl, lv ? 1 : 3, seed);
  });
  layer(p, (l) => trunk(l, tx, ty, gy - 27, (t) => 2 + t * t * 2.4, (t) => Math.sin(t * 3) * 1.2, BARK, seed));
  // the roots gripping the crag, over it and down into the ground like fingers
  layer(p, (l) => {
    // (hugging its faces: roots arched out to the footprint's edges made the crag a dome again)
    rootKnee(l, tx - 1, gy - 28, cx - 7, gy - 30, cx - 15, gy - 1, 2.4, BARK, seed);
    rootKnee(l, tx + 2, gy - 28, cx + 14, gy - 22, cx + 19, gy, 2.4, BARK, seed + 1);
    limb(l, tx, gy - 27, cx + 1, gy - 18, cx - 3, gy - 1, 1.8, BARK, 0.5);
  });
  // the mine's mouth under the roots, lit, a team cloth drawn aside over it
  layer(p, (l) => hollow(l, cx - 10, gy - 1, 4.6, 7, true), null);
  if (lv < 2)
    layer(p, (l) => {
      l.set(cx - 10, gy - 3, GOLD[3]);
      l.set(cx - 11, gy - 2, GOLD[2]);
    }, null);
  layer(p, (l) => ribbon(l, tx + 5, ty + 1, 6, 1));
  layer(p, (l) => lantern(l, tx - 6, ty + 2, 4), null);
}
