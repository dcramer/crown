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
 */
export function wroughtRemains(px: number, seed: number): Pix {
  const p = new Pix(px, px);
  const c = px / 2,
    R = px / 2 - 2;
  p.ellipse(c, c + 1, R, R * 0.62, (x, y, nx, ny) => {
    const d = nx * nx + ny * ny;
    // the edge breaks up into the dirt rather than ending on a line
    if (d > 0.45 && hash2(x, y, seed) < (d - 0.45) * 1.8) return null;
    return d < 0.3 && hash2(x, y, seed + 2) < 0.7 ? LIME[0] : VERD[0];
  });
  // the ley it leaked: two or three pixels of sheen, no more
  const sx = Math.round(c - 2 + (seed & 1) * 2),
    sy = Math.round(c);
  p.set(sx, sy, LEY[0]);
  p.set(sx + 1, sy, LEY[0]);
  if (seed & 2) p.set(sx + 2, sy + 1, LEY[0]);
  // chips of its stone and bronze, single pixels and pairs, dull
  for (let i = 0; i < 5; i++) {
    const x = Math.round(c + (hash2(i, 4, seed) - 0.5) * R * 1.8),
      y = Math.round(c + 1 + (hash2(i, 5, seed) - 0.5) * R * 1.1);
    p.set(x, y, i < 3 ? LIME[2] : BRONZE[1]);
    if (i === 0) p.set(x + 1, y, LIME[1]);
  }
  // one plate tipped up on its edge, its lit rim the only bright pixels on it
  const bx = Math.round(c + (seed & 1 ? 1 : -4)),
    by = Math.round(c - 1);
  p.rect(bx, by, 3, 1, BRONZE[2]);
  p.rect(bx, by + 1, 3, 1, BRONZE[1]);
  p.set(bx + 3, by + 1, VERD[1]);
  return p;
}
