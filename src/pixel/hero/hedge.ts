/**
 * The Thornwild's Bramble Hedge (wall): a clipped knot of thorny hedge on its tile, running out
 * along each link to its neighbours (1 N, 2 E, 4 S, 8 W). Grown, not laid (docs/lore/THORNWILD.md).
 */
import { Pix, hash2 } from '../Pix';

const INK = 0x171717;
// (a step lighter, with a lit crown: through the screen grade the hedge went near-black, a row of dark balls)
const OAK = [0x2e3c24, 0x44582e, 0x5c7440, 0x7a9254, 0x94aa66];
const BONE = [0x8e8674, 0xb0a890, 0xcec6aa];

function layer(p: Pix, fn: (q: Pix) => void) {
  const q = new Pix(p.w, p.h);
  fn(q);
  q.outline(INK);
  p.blit(q, 0, 0);
}

export function wildWall(links: number, wallTop: number): Pix {
  const p = new Pix(16, 16 + wallTop);
  const by = wallTop + 12;
  const blob = (cx: number, cy: number, rx: number, ry: number, seed: number) =>
    layer(p, (q) => {
      q.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => (ny + nx * 0.4 < -0.6 ? OAK[4] : ny + nx * 0.4 < -0.2 ? OAK[3] : ny > 0.5 ? OAK[0] : hash2(x, y, seed) < 0.18 ? OAK[1] : OAK[2]));
      for (let i = 0; i < 4; i++) q.set(Math.round(cx + (hash2(i, seed, 1) - 0.5) * rx * 2), Math.round(cy - ry + hash2(i, seed, 2) * ry), BONE[1]);
    });
  if (links & 1) blob(8, by - 9, 5, 5, 1);
  if (links & 8) blob(3, by - 4, 5, 5, 8);
  if (links & 2) blob(13, by - 4, 5, 5, 2);
  blob(8, by - 4, 6, 6, 3);
  if (links & 4) blob(8, by + 1, 5, 4, 4);
  return p;
}
