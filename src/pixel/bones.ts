/**
 * What's left of a soldier once his corpse crumbles (fx/Effects.ts `bones`), seen from above at the men's own pixel
 * (16 to the world unit, 2 world units across): a skull on its side, a long bone, a few ribs and loose bones, in dirty
 * bone lit from the upper left, each with a line of shadow under its lower right. At 8 to the unit the same bones
 * were three chunky dashes beside men drawn twice as fine.
 */
import { Pix, hash2 } from './Pix';

/** Dirty bone, dark to lit, and the shadow it throws (the ground under it, not ink). */
const BONE = [0x5e5546, 0x7a705c, 0x968c73, 0xaca286];
const SHADE = 0x2e2820;
const HOLE = 0x1e1a14;

/** A bone from (x0, y0) to (x1, y1), knobbed at both ends, its upper edge lit and its shadow to the lower right. */
function bone(p: Pix, x0: number, y0: number, x1: number, y1: number, knob = true) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) pts.push([Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n)]);
  for (const [x, y] of pts) if (!p.has(x + 1, y + 1)) p.set(x + 1, y + 1, SHADE);
  for (const [x, y] of pts) p.set(x, y, BONE[2]);
  // the lit edge on the shaft's upper side, every other pixel brighter
  pts.forEach(([x, y], i) => i % 2 === 0 && i > 0 && i < n && p.set(x, y, BONE[3]));
  if (!knob) return;
  for (const [x, y] of [pts[0], pts[n]]) {
    p.set(x + 1, y + 2, SHADE);
    p.set(x + 2, y + 1, SHADE);
    p.set(x - 1, y, BONE[2]);
    p.set(x + 1, y, BONE[1]);
    p.set(x, y + 1, BONE[1]);
    p.set(x, y - 1, BONE[3]);
  }
}

/** A skull on its side round (cx, cy), facing `face` (1 right, -1 left): the vault, a socket, the cheek and teeth. */
function skull(p: Pix, cx: number, cy: number, face: number) {
  p.ellipse(cx + 1, cy + 1, 2.7, 2.2, SHADE);
  p.ellipse(cx, cy, 2.7, 2.2, (x, y, nx, ny) => (nx + ny < -0.7 ? BONE[3] : nx + ny > 0.6 ? BONE[1] : BONE[2]));
  // the socket and the nose, dark, toward its face; the brow over them lit
  const fx = cx + face * 2;
  p.rect(fx - (face > 0 ? 1 : 0), cy - 1, 2, 2, HOLE);
  p.set(fx - face, cy - 2, BONE[3]);
  p.set(fx + face, cy + 1, HOLE);
  // the jaw a pixel apart under it, teeth in alternate bone and gap
  for (let i = 0; i < 4; i++) p.set(cx + face * (i - 1), cy + 3, i % 2 ? BONE[1] : BONE[2]);
  for (let i = 0; i < 4; i++) if (!p.has(cx + face * (i - 1) + 1, cy + 4)) p.set(cx + face * (i - 1) + 1, cy + 4, SHADE);
}

/** One of a few heaps, 32 pixels square (2 world units at 16): which bones lie where varies by `seed`. */
export function bonesStamp(seed: number): Pix {
  const p = new Pix(32, 32);
  const r = (i: number) => hash2(i, 3, seed);
  const face = seed & 1 ? 1 : -1;
  // the ribs: short curved bones in a fan, where the chest lay
  const rx = 15 + Math.round(r(1) * 3),
    ry = 17 + Math.round(r(2) * 2);
  // (whole and in order they read as a drawing of a skeleton: some are broken off or gone)
  for (let i = 0; i < 3; i++) {
    const y = ry + i * 2;
    if (r(30 + i) < 0.75) bone(p, rx - 3 + (r(40 + i) < 0.4 ? 1 : 0), y, rx, y - 1, false);
    if (r(50 + i) < 0.6) bone(p, rx + 1, y - 1, rx + 4 - (r(60 + i) < 0.4 ? 1 : 0), y, false);
  }
  // what's left of the spine, a knuckle a pixel
  for (let i = 0; i < 6; i++) if (r(70 + i) < 0.8) p.set(rx + (i & 1 ? 0 : 1), ry - 1 + i, i % 2 ? BONE[1] : BONE[2]);
  // a long bone thrown clear, and a shorter one crossed under it
  const lx = 6 + Math.round(r(3) * 4);
  bone(p, lx, 22 + Math.round(r(4) * 3), lx + 7, 25 + Math.round(r(5) * 3));
  bone(p, 20 + Math.round(r(6) * 3), 10, 26, 13 + Math.round(r(7) * 3));
  // the skull, rolled off to one side, and two or three loose bits
  skull(p, face > 0 ? 9 + Math.round(r(8) * 2) : 22 - Math.round(r(8) * 2), 11 + Math.round(r(9) * 2), face);
  for (let i = 0; i < 3; i++) {
    const x = 4 + Math.round(r(10 + i) * 23),
      y = 6 + Math.round(r(20 + i) * 21);
    if (p.has(x, y) || p.has(x + 1, y)) continue;
    p.set(x, y, BONE[2]);
    p.set(x + 1, y, BONE[1]);
    p.set(x + 1, y + 1, SHADE);
  }
  return p;
}
