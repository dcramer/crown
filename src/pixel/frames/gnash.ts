/**
 * Style frame: the Brotherhood of the Gnash (ART-BIBLE.md §2). Hide, bone and tarnished bronze gone black with soot,
 * and Bitterium's sick green in every lamp, breech and seam: a horde that found a war machine and lashed it to a
 * beast. Team colour is the hide drapes and the banners, broad and low.
 */
import { Pix, hash2 } from '../Pix';
import { TEAM, ball, bar, column, layer, slab, speckle, tone, type StyleFrame } from './kit';

/** Soot-black hide and tarred timber: the Brotherhood's black. */
const SOOT = [0x161210, 0x241c18, 0x342822, 0x46372e, 0x5a4a3e];
/** Tarnished bronze. */
const BRONZE = [0x2e2212, 0x4a3618, 0x6a4f22, 0x8c6c32, 0xb08e4a];
/** Bone and tusk. */
const BONE = [0x4a4030, 0x6e6248, 0x948666, 0xb8aa86, 0xd4c8a4];
/** Mammoth wool, dark and matted. */
const WOOL = [0x1a120c, 0x2c1e14, 0x42301f, 0x5a432c, 0x735a3c];
/** Bitterium: deep → glint (hue ~95°, yellower than any team green). */
const BITTER = [0x1e3a16, 0x2e5a22, 0x4e8a34, 0x7cc04a, 0xc8f08c];
/** Field stone under the coil. */
const STONE = [0x2a2622, 0x3c3630, 0x504840, 0x665c50, 0x7c7262];

/** A tusk from the jaw at (x0, y0) sweeping through (x1, y1) to (x2, y2), `w` thick at the root, banded in bronze. */
function tusk(l: Pix, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w: number, bands: number[]) {
  for (let i = 0; i <= 36; i++) {
    const t = i / 36,
      u = 1 - t;
    const x = u * u * x0 + 2 * u * t * x1 + t * t * x2,
      y = u * u * y0 + 2 * u * t * y1 + t * t * y2;
    const r = Math.max(0.5, w * (1 - t * 0.75));
    const band = bands.some((b) => Math.abs(t - b) < 0.04);
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        const dx = xx + 0.5 - x,
          dy = yy + 0.5 - y;
        if (dx * dx + dy * dy > r * r) continue;
        l.set(xx, yy, band ? BRONZE[dy < 0 ? 4 : 2] : BONE[dy < -r * 0.3 ? 4 : dy < r * 0.3 ? 3 : 2]);
      }
  }
}

/** A pillar leg from the body down to the ground at `by`, wool to the knee, a bone-nailed foot. */
function leg(l: Pix, cx: number, y0: number, by: number, hw: number, dark: number) {
  column(l, cx, y0, by - 1, (t) => hw * (1 - t * 0.12), WOOL, -dark);
  for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) l.set(x, by, x % 2 ? BONE[2] : WOOL[0]);
  // the shag hanging over the knee
  for (let x = Math.round(cx - hw - 1); x <= Math.round(cx + hw + 1); x++) if (hash2(x, 1, cx) < 0.7) l.set(x, y0 + 4 + Math.round(hash2(x, 2, cx) * 2), WOOL[1]);
}

/**
 * The Mammoth Tusker: the ultimate. A war mammoth, its back sloping from a high shoulder, wool hanging to its
 * feet; four tusks, two great and two lesser, banded in bronze; a tall soot-timber howdah plated in bronze with twin
 * Bitterium tubes over the brow; team hides slung down from the howdah, and a sack of crystal for the tubes. 46×40.
 */
function mammothTusker(): Pix {
  const p = new Pix(46, 40);
  // the far legs, in shadow, mostly hidden by the wool
  layer(p, (l) => {
    leg(l, 10, 30, 38, 2.4, 0.3);
    leg(l, 26, 30, 38, 2.4, 0.3);
  });
  // the body: the shoulder hump high, the back sloping to the rump; wool hanging in a skirt
  layer(p, (l) => {
    ball(l, 16, 25, 11, 8.5, WOOL, 0.06);
    ball(l, 26, 21, 9, 10, WOOL, 0.12);
    for (let x = 6; x <= 34; x++) {
      const top = 28;
      if (!l.has(x, top)) continue;
      const n = 4 + Math.round(hash2(x, 3, 1) * 3);
      for (let k = 0; k < n; k++) if (!l.has(x, top + k) || k > 1) l.set(x, top + k, k > n - 2 ? WOOL[0] : tone(WOOL, 0.45 - k * 0.05, x, top + k));
    }
    // locks of wool down the flank
    for (let x = 7; x < 34; x += 2) l.line(x, 22 + (x % 3), x + (x % 4 === 0 ? 1 : 0), 31, WOOL[1]);
    speckle(l, 4, 12, 32, 18, WOOL[3], 0.05, 2, WOOL[2]);
  });
  // the near feet under the skirt
  layer(p, (l) => {
    leg(l, 13, 33, 39, 3, 0);
    leg(l, 29, 33, 39, 3, 0.05);
  });
  // the howdah: a tall soot-timber box, plated, spiked
  layer(p, (l) => {
    slab(l, [[12, 7], [25, 7], [26, 18], [11, 18]], SOOT, 0.62, 0.45);
    slab(l, [[11, 5], [26, 5], [26, 8], [11, 8]], BRONZE, 0.72, 0.2);
    for (let x = 13; x < 25; x += 4) {
      l.rect(x, 10, 3, 6, BRONZE[1]);
      l.set(x, 10, BRONZE[3]);
      l.set(x + 1, 12, 0x0c0806);
      l.set(x + 1, 13, 0x0c0806);
    }
    for (const x of [11, 15, 19, 22, 26]) {
      l.set(x, 4, BONE[3]);
      l.set(x, 3, BONE[4]);
    }
  });
  // the head: a high domed skull, low and forward, the trunk hanging to the ground
  layer(p, (l) => {
    ball(l, 36, 22, 6, 7, WOOL, 0.12);
    ball(l, 36, 16, 4.5, 4, WOOL, 0.22);
    column(l, 38.5, 25, 36, (t) => 1.9 - t * 0.8, WOOL, 0);
    l.set(39, 37, WOOL[2]);
    l.set(40, 36, WOOL[2]);
    // a bronze brow plate, and an eye under it lit by the crystal
    slab(l, [[31, 16], [39, 15], [40, 19], [32, 19]], BRONZE, 0.7, 0.3);
    l.set(37, 21, 0x0c0806);
    l.set(37, 20, BITTER[3]);
  });
  // the lesser tusks, then the great
  layer(p, (l) => {
    tusk(l, 36, 28, 40, 33, 43, 29, 1.4, [0.5]);
    tusk(l, 34, 28, 37, 33, 40, 31, 1.1, []);
  });
  layer(p, (l) => tusk(l, 37, 27, 45, 33, 44, 21, 2, [0.35, 0.6]));
  // team hides slung from the howdah down the flank, ragged
  layer(p, (l) => {
    slab(l, [[10, 16], [27, 16], [27, 24], [24, 27], [21, 24], [17, 27], [14, 24], [10, 26]], TEAM, 0.75, 0.5);
    for (let x = 11; x < 27; x += 3) l.set(x, 17, BRONZE[3]);
    // the Gnash fist, daubed in bone paint
    l.rect(18, 19, 3, 3, BONE[2]);
    l.set(21, 19, BONE[3]);
    l.set(18, 22, BONE[1]);
  });
  // the twin tubes over the brow, a green glow at each mouth
  layer(p, (l) => {
    bar(l, 24, 7, 34, 5, 1, BRONZE[2]);
    bar(l, 24, 8, 34, 6, 1, BRONZE[0]);
    bar(l, 24, 11, 35, 9, 1, BRONZE[2]);
    bar(l, 24, 12, 35, 10, 1, BRONZE[0]);
    l.rect(34, 4, 2, 3, BRONZE[3]);
    l.rect(35, 8, 2, 3, BRONZE[3]);
    l.set(36, 5, BITTER[4]);
    l.set(37, 9, BITTER[4]);
  });
  // the sack of crystal slung behind, shards poking out
  layer(p, (l) => {
    ball(l, 7, 19, 3.5, 4, SOOT, 0.2);
    for (const [x, y, h] of [[5, 15, 3], [7, 14, 4], [9, 16, 2]] as const) for (let k = 0; k < h; k++) l.set(x, y + k, k ? BITTER[2] : BITTER[4]);
  });
  return p;
}

/** A bronze coil ring round the mast, seen from above and in front: lit rim, wound wire, dark underside. */
function ring(l: Pix, cx: number, cy: number, r: number) {
  l.ellipse(cx, cy, r, Math.max(1.6, r * 0.3), (x, y, nx, ny) => {
    const d = Math.sqrt(nx * nx + ny * ny);
    if (d < 0.62 && ny < 0.2) return null;
    if (ny > 0.35) return BRONZE[d > 0.85 ? 0 : 1];
    const wire = x & 1;
    return tone(BRONZE, 0.62 - ny * 0.3 - nx * 0.3 - (wire ? 0.14 : 0), x, y);
  });
}

/**
 * The Tusla Coil: a defence, 2×2. A tarred mast on a cairn of field stone and logs, wound with bronze rings that
 * narrow upward to a bronze claw holding a Bitterium shard, green arcs crawling over it; a team hide lashed round
 * the foot and bone stakes against the infantry. 32×70.
 */
function tuslaCoil(): Pix {
  const p = new Pix(32, 70);
  // the cairn: stones and logs round the mast's foot
  layer(p, (l) => {
    ball(l, 16, 61, 13, 7, STONE, 0.05);
    for (let k = 0; k < 9; k++) {
      const x = 5 + k * 2.6 + hash2(k, 1, 4) * 2,
        y = 58 + hash2(k, 2, 4) * 6;
      ball(l, x, y, 2.4 + hash2(k, 3, 4), 1.8, STONE, 0.1 + hash2(k, 4, 4) * 0.15);
    }
  });
  layer(p, (l) => {
    // two logs laid across the front, ends cut pale
    slab(l, [[4, 63], [27, 62], [27, 65], [4, 66]], SOOT, 0.6, 0.3);
    l.rect(4, 63, 2, 3, BONE[1]);
    l.rect(26, 62, 2, 3, BONE[1]);
  });
  // the mast, tarred, lashed with hide
  layer(p, (l) => {
    column(l, 16, 14, 60, (t) => 2 + t * 1.2, SOOT, 0.1);
    for (const y of [46, 52, 56]) for (let x = 13; x <= 19; x++) if (l.has(x, y)) l.set(x, y, x & 1 ? 0x523621 : 0x684a30);
  });
  // the team hide round the foot, and a bone stake either side
  layer(p, (l) => {
    slab(l, [[11, 48], [21, 48], [22, 58], [19, 56], [16, 59], [13, 56], [10, 58]], TEAM, 0.75, 0.6);
    bar(l, 4, 51, 7, 60, 1, BONE[3]);
    bar(l, 27, 51, 24, 60, 1, BONE[2]);
    l.set(4, 50, BONE[4]);
    l.set(27, 50, BONE[4]);
  });
  // the coil: rings narrowing upward
  layer(p, (l) => {
    ring(l, 16, 44, 9.5);
    ring(l, 16, 37, 8);
    ring(l, 16, 31, 6.5);
    ring(l, 16, 26, 5);
  });
  // the crown: a bronze claw and its shard
  layer(p, (l) => {
    for (const [x0, x1] of [[11, 13], [21, 19]] as const) {
      l.line(16, 20, x0, 15, BRONZE[3]);
      l.line(x0, 15, x1, 10, BRONZE[2]);
    }
    l.rect(15, 17, 3, 4, BRONZE[2]);
    for (let j = 0; j < 12; j++) {
      const half = Math.max(0.5, 2.6 * (1 - j / 12));
      for (let x = Math.round(16 - half); x <= Math.round(16 + half); x++) l.set(x, 17 - j, x < 16 ? BITTER[3] : x === 16 ? BITTER[2] : BITTER[1]);
    }
    l.set(16, 5, BITTER[4]);
    l.set(15, 9, BITTER[4]);
  });
  // the arcs crawling down to the rings
  layer(
    p,
    (l) => {
      let x = 14,
        y = 10;
      for (const [dx, dy] of [[-2, 2], [-1, 2], [-2, 1], [-1, 3], [-2, 2], [1, 2]]) {
        l.line(x, y, x + dx, y + dy, BITTER[4]);
        x += dx;
        y += dy;
      }
      x = 18;
      y = 12;
      for (const [dx, dy] of [[2, 2], [1, 3], [3, 1], [0, 3], [2, 2]]) {
        l.line(x, y, x + dx, y + dy, BITTER[3]);
        x += dx;
        y += dy;
      }
      l.set(6, 25, BITTER[3]);
      l.set(27, 31, BITTER[3]);
    },
    null,
  );
  return p;
}

export const GNASH: StyleFrame = {
  id: 'horn',
  people: 'The Brotherhood of the Gnash',
  unit: { name: 'Mammoth Tusker', paint: mammothTusker },
  building: { name: 'Tusla Coil', tiles: 2, paint: tuslaCoil },
};
