/**
 * What a Council wrought leaves on the ground (fx/Effects.ts `bones`, `hit`): it doesn't bleed. Seen from above, in the
 * Council's own ramps (councilKit): a spill of dark oil with a faint sheen of ley in it where a blow leaked it, and, when
 * its wreck has crumbled, a soaked patch with what it shed.
 */
import { Pix, hash2 } from './Pix';
import { BRONZE, LEY, LIME, SLOT, VERD } from './councilKit';

/** A ragged spill of oil, `rx` by `ry`, round (cx, cy): black at heart, a verdigris sheen at the rim, a thread of ley. */
function spill(p: Pix, cx: number, cy: number, rx: number, ry: number, seed: number) {
  p.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
    const d = nx * nx + ny * ny;
    if (d > 0.6 && hash2(x, y, seed) < (d - 0.6) * 2.2) return null;
    if (d > 0.72) return VERD[0];
    // the ley it leaked: a faint sea-green sheen lying on the oil, never lit
    if (Math.abs(nx * 0.8 - ny + 0.15) < 0.12 && d < 0.5) return hash2(x, y, seed + 1) < 0.5 ? LEY[1] : LEY[0];
    return SLOT;
  });
  // drops flung off it
  for (let i = 0; i < 4; i++) {
    const a = hash2(i, 7, seed) * Math.PI * 2,
      r = 1.15 + hash2(i, 8, seed) * 0.3;
    const x = Math.round(cx + Math.cos(a) * rx * r),
      y = Math.round(cy + Math.sin(a) * ry * r);
    if (p.inside(x, y)) p.set(x, y, i & 1 ? VERD[0] : SLOT);
  }
}

/** A stain where a blow leaked it: `px` square (8 for a world unit). */
export function wroughtLeak(px: number, seed: number): Pix {
  const p = new Pix(px, px);
  const c = px / 2;
  spill(p, c, c, c * 0.6, c * 0.45, seed);
  p.set(c - 1 + (seed & 1), c - 1, LEY[1]);
  return p;
}

/**
 * The wreck when its corpse has crumbled, `px` square: ground, not an object (a black block in tar read as a boulder
 * the eye went to before the fight). A soaked patch of oil a step or two under the dirt, dithered out at the edge and
 * never outlined, a short thread of ley on it, chips of its stone and bronze, and one plate tipped up on its edge.
 * Its things are sized for 8 pixels a world unit and grow with `px` (at the men's 16 they kept their size and shrank
 * to specks in a ring of dither).
 */
export function wroughtRemains(px: number, seed: number): Pix {
  const p = new Pix(px, px);
  const k = Math.max(1, Math.round(px / 16));
  const c = px / 2,
    R = px / 2 - 2 * k;
  p.ellipse(c, c + k, R, R * 0.62, (x, y, nx, ny) => {
    const d = nx * nx + ny * ny;
    // the edge breaks up into the dirt rather than ending on a line, in clumps of the patch's own grain
    if (d > 0.45 && hash2(Math.floor(x / k), Math.floor(y / k), seed) < (d - 0.45) * 1.8) return null;
    return d < 0.3 && hash2(x, y, seed + 2) < 0.7 ? LIME[0] : VERD[0];
  });
  // the ley it leaked: two or three pixels of sheen, no more
  const sx = Math.round(c + (-2 + (seed & 1) * 2) * k),
    sy = Math.round(c);
  for (let i = 0; i < 2 * k + (seed & 2 ? k : 0); i++) p.set(sx + i, sy + (i >= 2 * k ? 1 : 0), LEY[0]);
  // chips of its stone and bronze, dull: at the men's pixel each a little lump lit on its upper left
  for (let i = 0; i < 5 + (k - 1) * 3; i++) {
    const x = Math.round(c + (hash2(i, 4, seed) - 0.5) * R * 1.8),
      y = Math.round(c + k + (hash2(i, 5, seed) - 0.5) * R * 1.1);
    const lit = i % 5 < 3 ? LIME[2] : BRONZE[1];
    p.set(x, y, lit);
    if (k > 1) {
      p.set(x + 1, y, i % 5 < 3 ? LIME[1] : BRONZE[0]);
      p.set(x + 1, y + 1, SLOT);
    } else if (i === 0) p.set(x + 1, y, LIME[1]);
  }
  // one plate tipped up on its edge, its lit rim the only bright pixels on it, and its shadow
  const bx = Math.round(c + (seed & 1 ? 1 : -4) * k),
    by = Math.round(c - k);
  p.rect(bx, by, 3 * k, 1, BRONZE[2]);
  p.rect(bx, by + 1, 3 * k, k, BRONZE[1]);
  if (k > 1) {
    p.set(bx + 1, by + 1, BRONZE[2]);
    p.rect(bx + 1, by + 1 + k, 3 * k, 1, SLOT);
  }
  p.rect(bx + 3 * k, by + 1, 1, k, VERD[1]);
  return p;
}
