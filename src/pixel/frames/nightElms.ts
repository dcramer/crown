/**
 * Style frame: the Night Elms (ART-BIBLE.md §3). The old wood after dark: grey bark and moss, leaves gone the
 * blue-grey of a tree at night, pale ash for the great-cats, and moonlight (a cold lavender) for every glaive, lamp
 * and blossom. Team colour is the rider's cloak and the ribbons hung in the boughs.
 */
import { Pix, hash2 } from '../Pix';
import { TEAM, ball, bar, layer, slab, speckle, tone, type StyleFrame } from './kit';

/** Bark: warm grey-brown, a step lighter than the forest's so a walking tree keeps an edge in the wood. */
const BARK = [0x1e1812, 0x2e241a, 0x403226, 0x544434, 0x6a5844];
/** Moss on the roots. */
const MOSS = [0x24301e, 0x334228, 0x445634, 0x5a6c42];
/** Night leaves: blue-grey, under a third saturated (sides 2–7 repaint saturated blues as team colour). */
const NIGHTLEAF = [0x1c2026, 0x262e36, 0x36424c, 0x4a5862, 0x627078];
/** The great-cat's pale ash fur, violet in the shade. */
const ASH = [0x3e3c46, 0x5c5a66, 0x807e8a, 0xa6a2ac, 0xc8c2c8];
/** Moonlight, the Night Elms' magic: lavender, past the blues. */
const MOON = [0x302650, 0x4c3e82, 0x8070c4, 0xb4a6ea, 0xe6e0fa];
/** Dark leather and bark-plate on a rider. */
const LEATHER = [0x1e1614, 0x30241e, 0x44342a, 0x5a4636];

/** A moon glaive: three crescent blades round a hub at (cx, cy), radius `r`, the edges lit with moonlight. */
function glaive(l: Pix, cx: number, cy: number, r: number, turn: number) {
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const dx = x + 0.5 - cx,
        dy = y + 0.5 - cy;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > r + 0.3 || d < 1) continue;
      // three blades, each a crescent sweeping back from its tip
      const a = (Math.atan2(dy, dx) - turn + Math.PI * 4) % ((Math.PI * 2) / 3);
      const reach = 0.35 + (a / ((Math.PI * 2) / 3)) * 0.75;
      if (d / r > reach) continue;
      l.set(x, y, d / r > reach - 0.3 ? MOON[4] : MOON[2]);
    }
  l.set(Math.round(cx), Math.round(cy), LEATHER[3]);
}

/**
 * The Hauntress: the cavalry. A hooded rider leaning low on a pale striped great-cat in a long prowl, her team cloak
 * streaming back, antler tines swept back from her hood, a moon glaive raised to throw. 30×27.
 */
function hauntress(): Pix {
  const p = new Pix(30, 24);
  // the tail, long, curling up at the tip
  layer(p, (l) => {
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const x = 7 - t * 6,
        y = 15 - Math.sin(t * 2.4) * 5 + t * 1;
      l.set(Math.round(x), Math.round(y), i % 4 === 3 ? ASH[0] : ASH[2]);
      l.set(Math.round(x), Math.round(y) + 1, ASH[1]);
    }
  });
  // the far legs, in shade
  layer(p, (l) => {
    bar(l, 9, 17, 7, 22, 2, ASH[1]);
    bar(l, 20, 17, 23, 22, 2, ASH[1]);
  });
  // the cat: long, low, the shoulders high; dark stripes across the back
  layer(p, (l) => {
    ball(l, 14, 16, 8.5, 3.6, ASH, 0.12);
    ball(l, 21, 15, 4.2, 3.8, ASH, 0.16);
    for (const x of [8, 11, 14, 17, 20]) {
      l.set(x, 13, ASH[0]);
      l.set(x + 1, 13, ASH[0]);
      l.set(x + 1, 14, ASH[0]);
      l.set(x + 1, 15, ASH[1]);
    }
    // the pale belly
    for (let x = 9; x < 21; x++) if (l.has(x, 19)) l.set(x, 19, ASH[3]);
  });
  // the near legs mid-stride, broad paws
  layer(p, (l) => {
    bar(l, 11, 18, 9, 22, 2, ASH[2]);
    bar(l, 21, 17, 24, 22, 2, ASH[3]);
    l.rect(8, 23, 3, 1, ASH[2]);
    l.rect(24, 23, 3, 1, ASH[3]);
    l.rect(23, 22, 1, 1, ASH[3]);
  });
  // the head: broad, low and forward, ears back, a dark muzzle and a moonlit eye
  layer(p, (l) => {
    ball(l, 26, 14, 3.6, 3.2, ASH, 0.2);
    l.rect(28, 15, 2, 2, ASH[1]);
    l.set(29, 15, ASH[0]);
    l.set(24, 11, ASH[3]);
    l.set(23, 11, ASH[2]);
    l.set(26, 13, MOON[4]);
    l.set(25, 14, ASH[0]);
    l.set(27, 17, ASH[0]);
  });
  // the saddle cloth, in team colour
  layer(p, (l) => slab(l, [[11, 12], [19, 12], [19, 16], [15, 17], [11, 16]], TEAM, 0.7, 0.4));
  // the rider: low over the cat's neck, cloak streaming back
  layer(p, (l) => {
    slab(l, [[15, 7], [18, 8], [13, 12], [6, 12], [9, 9]], TEAM, 0.6, 0.5);
    slab(l, [[16, 7], [19, 8], [18, 12], [15, 12]], LEATHER, 0.55, 0.3);
    l.set(17, 13, LEATHER[1]);
  });
  // the hood, the tines swept back from it
  layer(p, (l) => {
    ball(l, 19, 6.5, 2, 2, LEATHER, 0.2);
    l.set(20, 7, 0x0c0a0e);
    l.set(20, 6, MOON[3]);
    l.line(18, 5, 15, 3, BARK[4]);
    l.set(16, 2, BARK[3]);
  });
  // the raised arm and the glaive over her head, on a taller canvas so the blades clear the top
  const q = new Pix(30, 27);
  q.blit(p, 0, 3);
  layer(q, (l) => {
    l.line(19, 12, 22, 8, LEATHER[3]);
    glaive(l, 23, 4.5, 4.4, 0.5);
  });
  return q;
}

/** A root from the trunk at (x0, y0) arching to the ground at (x1, y1), folded like a knee. */
function root(l: Pix, x0: number, y0: number, kx: number, ky: number, x1: number, y1: number, w: number) {
  for (let i = 0; i <= 30; i++) {
    const t = i / 30,
      u = 1 - t;
    const x = u * u * x0 + 2 * u * t * kx + t * t * x1,
      y = u * u * y0 + 2 * u * t * ky + t * t * y1;
    const r = Math.max(0.8, w * (1 - t * 0.6));
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        const dx = xx + 0.5 - x,
          dy = yy + 0.5 - y;
        if (dx * dx + dy * dy > r * r) continue;
        l.set(xx, yy, tone(BARK, 0.62 - dy / r * 0.3 - dx / r * 0.15, xx, yy));
      }
  }
}

/**
 * The Ancient of Woes: the barracks, 3×3. An ancient asleep on its haunches: roots folded under it like knees, two
 * boughs resting like arms, a trunk gnarled and leaning that splits into the crown, a hollow at its foot lit faintly
 * from inside (a door slightly too small), a broad ragged crown of night leaves with moon blossoms, team ribbons hung
 * in the boughs and a moon lantern. 52×68.
 */
function ancientOfWoes(): Pix {
  const p = new Pix(52, 68);
  const cx = 26;
  // moss at the foot
  layer(
    p,
    (l) => {
      l.ellipse(cx, 62, 24, 5.5, (x, y, nx, ny) => (nx * nx + ny * ny > 0.75 && hash2(x, y, 3) < 0.5 ? null : tone(MOSS, 0.6 - ny * 0.3, x, y)));
    },
    null,
  );
  // the limbs the crown hangs from, behind the leaves' front
  layer(p, (l) => {
    root(l, cx - 1, 30, cx - 8, 22, cx - 16, 14, 2.4);
    root(l, cx + 1, 30, cx + 8, 20, cx + 15, 12, 2.4);
    root(l, cx, 28, cx + 1, 18, cx - 2, 8, 2);
  });
  // the crown: an elm's vase, the limbs fanning up and the leaves hanging from them in clumps, gaps between
  layer(p, (l) => {
    const clumps: [number, number, number][] = [];
    for (let k = 0; k < 34; k++) {
      // along an arch over the limbs, drooping at the ends
      const t = hash2(k, 1, 12);
      const a = Math.PI * (0.08 + 0.84 * t);
      const rr = 0.7 + hash2(k, 2, 12) * 0.35;
      clumps.push([cx - Math.cos(a) * 21 * rr, 24 - Math.sin(a) * 19 * rr + (Math.abs(t - 0.5) > 0.36 ? 6 : 0), 3 + hash2(k, 3, 12) * 2.6]);
    }
    for (const [bx, by, r] of clumps)
      ball(l, bx, by, r, r * 0.82, NIGHTLEAF, 0.08, (x, y) => {
        const nx = (x + 0.5 - bx) / r,
          ny = (y + 0.5 - by) / (r * 0.82);
        return nx * nx + ny * ny > 0.6 && hash2(x, y, 4) < 0.5;
      });
    // hanging fringes under the clumps: an elm droops
    for (const [bx, by, r] of clumps)
      for (let i = -1; i <= 1; i += 2) {
        const x = Math.round(bx + i * r * 0.5),
          y0 = Math.round(by + r * 0.7);
        const n = 1 + Math.round(hash2(x, y0, 5) * 2);
        for (let j = 0; j < n; j++) if (!l.has(x, y0 + j)) l.set(x, y0 + j, NIGHTLEAF[1]);
      }
    // the limbs showing through the gaps
    root(l, cx - 6, 24, cx - 9, 21, cx - 12, 18, 1.2);
    root(l, cx + 5, 24, cx + 9, 21, cx + 11, 19, 1.2);
    // moon blossoms
    for (let k = 0; k < 12; k++) {
      const x = Math.round(5 + hash2(k, 3, 8) * 42),
        y = Math.round(4 + hash2(k, 4, 8) * 20);
      if (l.has(x, y)) l.set(x, y, MOON[hash2(k, 5, 8) < 0.4 ? 4 : 3]);
    }
  });
  // the boughs resting like arms, twig fingers down
  layer(p, (l) => {
    root(l, cx - 6, 33, cx - 16, 29, cx - 20, 42, 2.8);
    root(l, cx + 6, 33, cx + 16, 28, cx + 20, 41, 2.8);
    for (const [x, y] of [[cx - 20, 42], [cx + 20, 41]] as const) {
      l.line(x, y, x - 2, y + 4, BARK[2]);
      l.line(x, y, x + 1, y + 5, BARK[2]);
      l.line(x, y, x + 3, y + 3, BARK[1]);
    }
  });
  // team ribbons hanging from the boughs
  layer(p, (l) => {
    slab(l, [[cx - 15, 31], [cx - 13, 31], [cx - 12, 44], [cx - 14, 42], [cx - 16, 44]], TEAM, 0.75, 0.5);
    slab(l, [[cx + 13, 30], [cx + 15, 30], [cx + 16, 42], [cx + 14, 40], [cx + 12, 43]], TEAM, 0.55, 0.45);
  });
  // the trunk: gnarled, leaning, swelling to the roots
  layer(p, (l) => {
    for (let y = 26; y <= 58; y++) {
      const t = (y - 26) / 32;
      const w = 5 + t * t * 7 + Math.sin(y * 0.7) * 0.6;
      const c = cx + Math.sin(t * 2.5) * 1.5;
      for (let x = Math.round(c - w); x <= Math.round(c + w); x++) {
        const nx = (x + 0.5 - c) / (w + 0.5);
        l.set(x, y, tone(BARK, 0.25 + 0.6 * Math.max(0, -nx * 0.6 + Math.sqrt(Math.max(0, 1 - nx * nx)) * 0.55) + (hash2(x, y >> 2, 4) < 0.15 ? -0.15 : 0), x, y));
      }
    }
    // furrows twisting down the bark
    for (let k = 0; k < 7; k++) {
      const x0 = cx - 6 + k * 2;
      for (let y = 28; y < 57; y++) {
        const x = Math.round(x0 + Math.sin(y * 0.18 + k) * 1.2 + (x0 - cx) * ((y - 28) / 40));
        if (l.has(x, y) && hash2(k, y >> 3, 5) < 0.8) l.set(x, y, BARK[0]);
      }
    }
    speckle(l, 14, 44, 24, 14, MOSS[2], 0.1, 6, BARK[1]);
  });
  // the roots folded under it like knees
  layer(p, (l) => {
    root(l, cx - 7, 48, cx - 20, 44, cx - 22, 62, 4.2);
    root(l, cx + 7, 48, cx + 20, 44, cx + 22, 62, 4.2);
    root(l, cx - 4, 54, cx - 10, 57, cx - 13, 64, 2.8);
    root(l, cx + 4, 54, cx + 10, 57, cx + 13, 64, 2.8);
    speckle(l, 0, 42, 52, 24, MOSS[3], 0.12, 7, BARK[3]);
  });
  // the hollow: a door slightly too small, a team cloth over it, moonlight inside
  layer(p, (l) => {
    l.ellipse(cx, 54, 4, 6, (x, y, _nx, ny) => (ny < -0.2 ? 0x0c0a0e : tone(MOON, 0.3 + ny * 0.3, x, y)));
    slab(l, [[cx - 4, 48], [cx + 4, 48], [cx + 3, 51], [cx - 3, 51]], TEAM, 0.65, 0.3);
    bar(l, cx - 6, 46, cx + 6, 46, 1, BARK[4]);
  });
  // the moon lantern hanging from the left bough
  layer(p, (l) => {
    l.line(cx - 11, 30, cx - 11, 35, BARK[1]);
    l.rect(cx - 12, 36, 3, 3, MOON[3]);
    l.set(cx - 11, 37, MOON[4]);
  });
  return p;
}

export const NIGHT_ELMS: StyleFrame = {
  id: 'wild',
  people: 'The Night Elms',
  unit: { name: 'Hauntress', paint: hauntress },
  building: { name: 'Ancient of Woes', tiles: 3, paint: ancientOfWoes },
};
