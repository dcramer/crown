/**
 * What a Council wrought leaves on the ground (fx/Effects.ts `bones`, `hit`): it doesn't bleed. Seen from above, in the
 * Council's own ramps (councilKit): a spill of dark oil with a faint sheen of ley in it, and, when its wreck has crumbled,
 * the broken block lying in it, its dead slot a black cut, bronze plates shed round it and chips of its stone.
 */
import { Pix, hash2 } from './Pix';
import { BRONZE, INK, LEY, LIME, SLOT, VERD, block, layer } from './councilKit';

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

/** Its stone gone dull: the block ramp without its sunlit top. */
const DEAD = LIME.slice(0, 5);

/** The wreck when its sprite has crumbled: `px` square, the broken block in its oil. */
export function wroughtRemains(px: number, seed: number): Pix {
  const p = new Pix(px, px);
  const c = px / 2,
    R = px / 2 - 1;
  const flip = seed & 1 ? -1 : 1;
  spill(p, c, c + 1, R, R * 0.68, seed);
  // the block split in two: the larger half on its foot, its slot a dead black cut; the smaller tipped off beside it
  const w = Math.round(R * 0.75),
    h = Math.round(R * 0.55);
  const bx = Math.round(c - w / 2 - flip * 2),
    by = Math.round(c - h / 2);
  layer(
    p,
    (l) => {
      block(l, bx, by, w, h, 2, DEAD);
      l.rect(bx + 1, by + 3, w - 3, 1, SLOT);
    },
    INK,
  );
  layer(
    p,
    (l) => {
      const sw = Math.round(R * 0.42);
      block(l, flip > 0 ? bx + w + 1 : bx - sw - 1, by + 2, sw, sw - 1, 1, DEAD);
    },
    INK,
  );
  layer(
    p,
    (l) => {
      // bronze plates shed round it, verdigris side or bare metal up, a rivet on each
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + hash2(i, 2, seed) * 0.9 + 0.4;
        const x = Math.round(c + Math.cos(a) * R * 0.75) - 1,
          y = Math.round(c + 1 + Math.sin(a) * R * 0.55);
        const r = i === 1 ? VERD : BRONZE;
        l.rect(x, y, 3, 1, r[3]);
        l.rect(x, y + 1, 3, 1, r[1]);
        l.set(x + (i & 1 ? 2 : 0), y, BRONZE[4]);
      }
    },
    INK,
  );
  // chips of its stone thrown out over the oil
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(hash2(i, 4, seed) * (px - 2)) + 1,
      y = Math.floor(hash2(i, 5, seed) * (px - 4)) + 2;
    if (p.col(x, y) === SLOT || p.col(x, y) === VERD[0]) p.set(x, y, LIME[i & 1 ? 3 : 2]);
  }
  return p;
}
