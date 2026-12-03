/**
 * What a dead Rimeswarm building leaves on the ground (fx/Effects.ts `rubble`): no stones or planks, a husk. Seen from
 * above, a `px`-square stamp: a pool of the Mouth's ichor frozen violet in a ragged rime crust, the carapace fallen in
 * round it as split plates, ice shards standing out of the wreck, and the throat a dark hole at its heart.
 */
import { Pix, hash2 } from './Pix';
import { BLD_INK, CHITIN, GLOW, HOLLOW, ICE, RIME, SINEW, blade, layer, shell, skirt, tone } from './rimeKit';

export function rimeRemains(px: number, seed: number): Pix {
  const p = new Pix(px, px);
  const c = px / 2,
    R = px / 2 - 1;
  // the crust and the frozen pool on it: ichor dark at the edge, lit violet deeper in, cracked with rime
  layer(p, (l) => skirt(l, c, c, R, R * 0.8, seed), null);
  layer(
    p,
    (l) =>
      l.ellipse(c, c + 1, R * 0.62, R * 0.46, (x, y, nx, ny) => {
        const d = nx * nx + ny * ny;
        if (d > 0.7 && hash2(x, y, seed + 3) < (d - 0.7) * 3) return null;
        if (Math.abs(Math.sin(x * 0.7 + y * 1.3 + seed) + Math.cos(x * 0.3 - y * 0.5)) < 0.06) return RIME[3];
        if (d < 0.5 && hash2(x, y, seed + 4) < 0.04) return GLOW[3];
        return d > 0.6 ? SINEW[1] : tone(GLOW, 0.5 - d * 0.6 - ny * 0.15, x, y);
      }),
    BLD_INK,
  );
  // the carapace fallen in: broken plates ringing the pool, some tipped up and lit, a gap where the throat split
  const n = 5 + Math.floor(px / 16);
  layer(
    p,
    (l) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + hash2(i, 0, seed) * 0.6;
        if (Math.abs(a - Math.PI * 1.5) < 0.5) continue;
        const r = R * (0.55 + hash2(i, 1, seed) * 0.15);
        const sz = R * (0.16 + hash2(i, 2, seed) * 0.1);
        shell(l, c + Math.cos(a) * r, c + Math.sin(a) * r * 0.8, sz * 1.3, sz, { bands: 2, plate: 0.5, dir: Math.cos(a) < 0 ? -1 : 1, bias: -0.1, seed: seed + i });
      }
    },
    BLD_INK,
  );
  // the throat: a dark hole with the last of the light in it
  layer(
    p,
    (l) =>
      l.ellipse(c, c, R * 0.2, R * 0.14, (x, y, nx, ny) => (nx * nx + ny * ny < 0.25 ? GLOW[1] : HOLLOW)),
    BLD_INK,
  );
  // shards of ice and broken horn standing out of the wreck, leaning out from the middle
  layer(
    p,
    (l) => {
      for (let i = 0; i < 4 + (px >> 4); i++) {
        const a = hash2(i, 3, seed) * Math.PI * 2;
        const r = R * (0.25 + hash2(i, 4, seed) * 0.4);
        const x = c + Math.cos(a) * r,
          y = c + Math.sin(a) * r * 0.8;
        const h = 3 + hash2(i, 5, seed) * 4;
        blade(l, x, y, x + Math.cos(a) * h * 0.4, y - h * 0.5, x + Math.cos(a) * h * 0.7, y - h, 1.4, hash2(i, 6, seed) < 0.3);
      }
      // chips of chitin and ice thrown wide over the crust
      for (let i = 0; i < px; i++) {
        const x = Math.floor(hash2(i, 7, seed) * px),
          y = Math.floor(hash2(i, 8, seed) * px);
        const d = ((x - c) / R) ** 2 + ((y - c) / (R * 0.8)) ** 2;
        if (d < 0.45 || d > 0.85) continue;
        l.set(x, y, hash2(i, 9, seed) < 0.5 ? CHITIN[2] : ICE[2]);
      }
    },
    BLD_INK,
  );
  return p;
}
