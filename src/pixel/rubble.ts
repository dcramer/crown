/**
 * What a fallen building leaves on the ground (fx/Effects.ts `rubble`), seen from above as a `px`-square stamp: a heap
 * of its own stuff in broken chunks, lit from the upper left, timbers or limbs or plates sticking out of it, loose
 * bits spilt over a ragged patch of trodden, sooty ground. No ink: it lies in the ground rather than on it (an inked
 * disc with flecks in it read as a pit, and every people left the same one). The Rimeswarm leaves a husk instead
 * (rimeRemains.ts).
 */
import type { Faction } from '../core/defs';
import { Pix, hash2, rng, vnoise } from './Pix';
import { DAUB, RUBBLE, SLATE, STRAW, TIMBER, LIME as WHITEWASH } from './hero/empireKit';
import { BRONZE as COUNCIL_BRONZE, LEY, LIME as ASHLAR, VERD } from './councilKit';
import { BARK, LIMB, MOSS, SPRIG } from './elms/kit';
import { BONE, HIDE, SOOT, STONE as GNASH_STONE } from './gnash/kit';

interface Stuff {
  /** The heap's chunks, dark to light. */
  core: number[];
  /** What sticks out of it: beams, limbs, plates (dark to light). */
  beam: number[];
  /** Bits strewn on it and round it, each a palette (dark to light). */
  bits: number[][];
  /** One fleck of light left in the wreck (the Council's ley), or none. */
  glint?: number;
}

const STUFF: Record<Exclude<Faction, 'rime'>, Stuff> = {
  // rubble stone and charred timber, slates off the roof, limewash off the walls
  crown: { core: RUBBLE, beam: TIMBER, bits: [SLATE, WHITEWASH] },
  // a camp's wreck: daub and boards, its canvas in rags
  coin: { core: DAUB, beam: TIMBER, bits: [STRAW, RUBBLE] },
  // stone and soot-black lashed timber, hides and bone
  horn: { core: GNASH_STONE, beam: SOOT, bits: [HIDE, BONE] },
  // an ancient come down: splintered bark, pale heartwood, moss and leaf litter
  wild: { core: [BARK[0], BARK[2], BARK[3], BARK[4], LIMB[2]], beam: LIMB, bits: [MOSS, SPRIG] },
  // ashlar and verdigris, bronze plates and pipes, a last spark of ley in the slot
  well: { core: ASHLAR, beam: COUNCIL_BRONZE, bits: [VERD, COUNCIL_BRONZE], glint: LEY[3] },
};

/** Trodden earth and soot under the heap. */
const GROUND = [0x2a2119, 0x3d3024, 0x4b3c2c];

export function rubbleHeap(px: number, seed: number, faction: Faction): Pix {
  const s = STUFF[faction === 'rime' ? 'crown' : faction];
  const p = new Pix(px, px);
  const c = px / 2,
    R = px / 2 - 1;
  const rnd = rng(seed);
  // the ground: trodden earth darkened by soot at the heart, breaking up into the grass at its rim
  for (let y = 0; y < px; y++)
    for (let x = 0; x < px; x++) {
      const nx = (x + 0.5 - c) / R,
        ny = (y + 0.5 - c) / (R * 0.8);
      const d = Math.hypot(nx, ny) + (vnoise(x * 0.2, y * 0.2, seed) - 0.5) * 0.4;
      if (d > 0.95 || (d > 0.7 && hash2(x, y, seed) > (0.95 - d) * 4)) continue;
      p.set(x, y, GROUND[d < 0.5 && hash2(x, y, seed + 1) < 0.35 ? 0 : hash2(x, y, seed + 2) < 0.7 ? 2 : 1]);
    }
  // the heap: a few mounds, slumped to the south as a fallen wall lies
  const mounds: [number, number, number, number][] = [];
  const n = 3 + Math.floor(rnd() * 2) + (px > 40 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.8;
    const o = i === 0 ? 0 : R * (0.25 + rnd() * 0.2);
    const rx = R * (i === 0 ? 0.5 : 0.28 + rnd() * 0.14);
    mounds.push([c + Math.cos(a) * o, c + 1 + Math.sin(a) * o * 0.7, rx, rx * 0.72]);
  }
  // broken chunks: the mound's slope lit from the upper left, broken up two pixels wide so it reads as rubble rather
  // than a smooth hump (the vein spoil's heaps are drawn the same way: pixel/props.ts)
  const solid = new Uint8Array(px * px);
  for (let y = 0; y < px; y++)
    for (let x = 0; x < px; x++) {
      let t = -9,
        fx = 0,
        fy = 0;
      for (const [mx, my, rx, ry] of mounds) {
        const nx = (x + 0.5 - mx) / rx,
          ny = (y + 0.5 - my) / ry;
        const k = 1 - Math.hypot(nx, ny);
        if (k > t) (t = k), (fx = nx), (fy = ny);
      }
      const n = hash2(x, y, seed + 3);
      if (t > 0.05 + (n - 0.5) * 0.14) {
        solid[y * px + x] = 1;
        const v = -fx * 0.6 - fy * 0.8 + (hash2(x >> 1, y, seed + 4) - 0.5) * 0.9;
        p.set(x, y, s.core[v > 0.6 ? 4 : v > 0.15 ? 3 : v > -0.3 ? 2 : 1]);
      } else if (t > -0.25 && n < ((t + 0.25) / 0.3) * 0.3) {
        // a loose stone off the heap: its lit top, its shadow under it
        p.set(x, y, s.core[hash2(x, y, seed + 5) < 0.5 ? 3 : 2]);
        if (hash2(x, y, seed + 6) < 0.5) p.set(x, y + 1, GROUND[0]);
      }
    }
  // timbers, limbs or plates thrown across it, some out over the ground: dark, lit along their top edge
  const beams = 2 + Math.floor(px / 18);
  for (let i = 0; i < beams; i++) {
    const [mx, my, rx] = mounds[Math.floor(rnd() * mounds.length)];
    const a = rnd() * Math.PI;
    const len = R * (0.35 + rnd() * 0.45);
    const x0 = mx + (rnd() - 0.5) * rx,
      y0 = my + (rnd() - 0.5) * rx * 0.6;
    const dx = Math.cos(a) * len,
      dy = Math.sin(a) * len * 0.7;
    const steps = Math.ceil(len);
    for (let k = 0; k <= steps; k++) {
      const x = Math.round(x0 + (dx * k) / steps),
        y = Math.round(y0 + (dy * k) / steps);
      if (!p.inside(x, y) || !p.inside(x, y + 1)) continue;
      // (the far end splintered: a pixel missing here and there)
      if (k > steps - 3 && hash2(k, i, seed) < 0.4) continue;
      p.set(x, y, s.beam[Math.min(s.beam.length - 1, 3)]);
      p.set(x, y + 1, s.beam[1]);
      if (p.inside(x, y + 2) && !solid[(y + 2) * px + x]) p.set(x, y + 2, GROUND[0]);
      solid[y * px + x] = solid[(y + 1) * px + x] = 1;
    }
  }
  // bits strewn on the heap and spilt round it
  const bits = Math.floor(px * 0.9);
  for (let i = 0; i < bits; i++) {
    const x = Math.floor(hash2(i, 5, seed) * (px - 2)) + 1,
      y = Math.floor(hash2(i, 6, seed) * (px - 2)) + 1;
    const d = Math.hypot((x - c) / R, (y - c) / (R * 0.8));
    if (d > 0.92 || (d > 0.6 && hash2(i, 7, seed) < 0.5)) continue;
    const pal = s.bits[i % s.bits.length];
    p.set(x, y, pal[pal.length - 2]);
    if (hash2(i, 8, seed) < 0.5) p.set(x + 1, y, pal[pal.length - 3]);
    if (!solid[(y + 1) * px + x]) p.set(x, y + 1, GROUND[0]);
  }
  // the heap's form without ink: its lower and right edges a step darker, a pixel of shadow on the ground below it
  for (let y = px - 2; y >= 0; y--)
    for (let x = 0; x < px - 1; x++) {
      if (!solid[y * px + x]) continue;
      if (!solid[(y + 1) * px + x]) {
        if (hash2(x, y, seed + 9) < 0.85) p.set(x, y + 1, GROUND[0]);
        p.set(x, y, s.core[1]);
      } else if (!solid[y * px + x + 1]) p.set(x, y, s.core[Math.max(1, s.core.indexOf(p.col(x, y)) - 1)]);
    }
  if (s.glint !== undefined)
    for (let i = 0; i < 2; i++) {
      const [mx, my] = mounds[i];
      p.set(Math.round(mx), Math.round(my), s.glint);
    }
  return p;
}
