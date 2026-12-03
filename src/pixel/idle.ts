/**
 * A unit at rest breathes. A sheet drawn with one idle frame gets four: the pose held, then its head and
 * shoulders settled a pixel onto the waist and held, so a standing army isn't a field of statues. A people's own
 * art that draws a longer idle (a banner stirring, a beast shifting its weight) keeps its own.
 */
import { Pix } from './Pix';
import type { FrameSet } from './mwUnits';

/** The pose with everything above two fifths of its height lowered a pixel onto what's below. */
export function settle(p: Pix): Pix {
  let top = -1,
    bot = -1;
  for (let y = 0; y < p.h && top < 0; y++) for (let x = 0; x < p.w; x++) if (p.px[y * p.w + x]) (top = y), (x = p.w);
  for (let y = p.h - 1; y >= 0 && bot < 0; y--) for (let x = 0; x < p.w; x++) if (p.px[y * p.w + x]) (bot = y), (x = p.w);
  const q = p.clone();
  if (top < 0 || bot - top < 8) return q;
  const cut = top + Math.round((bot - top + 1) * 0.4);
  for (let y = cut; y > top; y--)
    for (let x = 0; x < p.w; x++) {
      const v = p.px[(y - 1) * p.w + x];
      // (the cut's own row keeps what the lowered row doesn't cover: the waist stays whole)
      if (v || y < cut) q.px[y * p.w + x] = v;
    }
  for (let x = 0; x < p.w; x++) q.px[top * p.w + x] = 0;
  return q;
}

/** Frames with a one-frame idle widened to a breath; anything else as it came. */
export function breathe(frames: Pix[][], sets: FrameSet[]): { frames: Pix[][]; sets: FrameSet[] } {
  let at = 0;
  for (const s of sets) {
    if (s.action === 'idle') break;
    at += s.n;
  }
  const idle = sets.find((s) => s.action === 'idle');
  if (!idle || idle.n !== 1) return { frames, sets };
  return {
    frames: frames.map((row) => {
      const b = row[at],
        d = settle(b);
      return [...row.slice(0, at), b, b, d, d, ...row.slice(at + 1)];
    }),
    sets: sets.map((s) => (s.action === 'idle' ? { ...s, n: 4 } : s)),
  };
}
