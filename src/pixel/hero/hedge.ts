/**
 * The Thornwild's Bramble Hedge (wall): a thorn hedge on its tile, running out along each link to its
 * neighbours (1 N, 2 E, 4 S, 8 W), sharpened stakes crossed through it. Grown, not laid
 * (docs/lore/THORNWILD.md). A round clipped knot read as a shrub, not a barrier: the top is serrated
 * with thorns and every tile carries a crossed pair of stakes, so a run reads as an abatis.
 */
import { Pix, hash2, vnoise } from '../Pix';

const INK = 0x171717;
// (a step lighter, with a lit crown: through the screen grade the hedge went near-black, a row of dark balls)
const OAK = [0x2e3c24, 0x44582e, 0x5c7440, 0x7a9254, 0x94aa66];
const BARK = [0x241c15, 0x372a1f, 0x4d3c2c, 0x65503a];
const STAKE = [0x5e4c38, 0x8a7458, 0xa68e6c, 0xc2aa86];
const BONE = [0x8e8674, 0xb0a890, 0xcec6aa];

function layer(p: Pix, fn: (q: Pix) => void) {
  const q = new Pix(p.w, p.h);
  fn(q);
  q.outline(INK);
  p.blit(q, 0, 0);
}

/** A sharpened stake from its foot (x0,y0) to its point (x1,y1): two pixels of pale split wood, lit left. */
function stake(q: Pix, x0: number, y0: number, x1: number, y1: number) {
  q.line(x0, y0, x1, y1, STAKE[3]);
  q.line(x0 + 1, y0, x1 + 1, y1 + 1, STAKE[1]);
  q.line(x0 + 1, y0 + 1, x1 + 1, y1 + 2, STAKE[0]);
  q.set(x1, y1, BONE[2]);
}

export function wildWall(links: number, wallTop: number): Pix {
  const p = new Pix(16, 16 + wallTop);
  const by = wallTop + 14,
    top = by - 8;
  // the stakes first: the hedge grows up round their feet
  layer(p, (q) => {
    stake(q, 3, by - 3, 11, by - 15);
    stake(q, 12, by - 3, 4, by - 15);
  });
  layer(p, (q) => {
    q.ellipse(8, by - 4, 6.5, 5, OAK[2]);
    if (links & 8) q.rect(0, top + 1, 8, by - top - 1, OAK[2]);
    if (links & 2) q.rect(8, top + 1, 8, by - top - 1, OAK[2]);
    if (links & 1) q.rect(3, 0, 10, by - 4, OAK[2]);
    if (links & 4) q.rect(3, by - 5, 10, p.h - by + 5, OAK[2]);
    const m = q.clone();
    // a serrated crown of thorny shoots: a spike every other column, two high on the lit side
    for (let x = 0; x < 16; x++) {
      let y = 0;
      while (y < q.h && !m.has(x, y)) y++;
      if (y >= q.h || y < 2) continue;
      if ((x + (links & 1)) % 2 === 0) {
        const h = hash2(x, 1, 7) < 0.5 ? 2 : 1;
        for (let k = 1; k <= h; k++) q.set(x, y - k, k === h ? BARK[3] : OAK[3]);
      }
    }
    // the side ends (no link) get thorns sticking out sideways
    for (let y = 0; y < q.h; y++)
      for (const [x, dx] of [[0, -1], [15, 1]] as const) {
        let xx = x;
        while (xx >= 0 && xx < 16 && !m.has(xx, y)) xx -= dx;
        if (xx < 0 || xx > 15 || !m.has(xx, y)) continue;
        if (y % 3 === 0 && xx + dx >= 0 && xx + dx < 16) q.set(xx + dx, y, BARK[3]);
      }
    // shade: lit along its crown and upper left, dark at the foot, leafy lumps
    const s = q.clone();
    for (let y = 0; y < q.h; y++)
      for (let x = 0; x < 16; x++) {
        if (!m.has(x, y)) continue;
        const t = (y - top) / (by - top);
        let i = t < 0.2 ? 3 : t < 0.55 ? 2 : t < 0.85 ? 1 : 0;
        if (!s.has(x, y - 1)) i = 4;
        if (vnoise(x * 0.6, y * 0.6, 11) < 0.3) i = Math.max(0, i - 1);
        q.set(x, y, OAK[i]);
      }
    // bramble stems through it, hooked with thorns
    for (let x = 0; x < 16; x++)
      for (let y = 0; y < q.h; y++) {
        if (!m.has(x, y)) continue;
        if ((x + y * 2) % 7 === 0 && hash2(x, y, 9) < 0.7) q.set(x, y, BARK[1]);
        else if ((x + y * 2) % 7 === 1 && y > top + 1 && hash2(x, y, 10) < 0.2) q.set(x, y - 1, BARK[3]);
      }
  });
  return p;
}
