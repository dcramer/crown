/**
 * A Rimeswarm building's hurt (sprites.ts buildingModel's damage stages): flesh doesn't char. Light damage cracks the
 * plates, dark ichor running from the cracks and the Mouth's violet seeping from a split or two; heavy damage tears
 * the plates open on raw sinew, bites chunks out of the silhouette and pools ichor at the foot. Painted over the baked
 * sheet, every frame alike, view only.
 */
import { BLOOD, CHITIN, GLOW, SINEW } from './rimeKit';

const hash = (n: number) => {
  const v = Math.sin(n * 91.7 + 13.3) * 43758.5453;
  return v - Math.floor(v);
};

export function rimeWounds(c: HTMLCanvasElement, fw: number, fh: number, stage: number) {
  const ctx = c.getContext('2d')!;
  const d = ctx.getImageData(0, 0, c.width, c.height);
  const a = d.data,
    W = c.width,
    H = c.height;
  const op = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && a[(y * W + x) * 4 + 3] > 0;
  const put = (x: number, y: number, v: number) => {
    if (!op(x, y)) return;
    const o = (y * W + x) * 4;
    a[o] = (v >> 16) & 255;
    a[o + 1] = (v >> 8) & 255;
    a[o + 2] = v & 255;
  };
  for (let fy = 0; fy < H; fy += fh)
    for (let fx = 0; fx < W; fx += fw) {
      // the opaque rows of this frame, so wounds land on the body and not in empty sky
      let top = fy + fh,
        foot = fy;
      for (let y = fy; y < fy + fh; y++)
        for (let x = fx; x < fx + fw; x++)
          if (op(x, y)) {
            top = Math.min(top, y);
            foot = Math.max(foot, y);
          }
      if (foot <= top) continue;
      const span = foot - top;
      // cracks: jagged runs across the plates, ichor dripping from their low ends, a violet seep at a split
      const cracks = stage === 1 ? 4 : 8;
      for (let i = 0; i < cracks; i++) {
        const k = i * 7.3 + stage * 1.9 + fx * 0.01;
        let x = fx + Math.round(fw * (0.18 + hash(k) * 0.64)),
          y = top + Math.round(span * (0.3 + hash(k + 1) * 0.55));
        if (!op(x, y)) continue;
        const len = 4 + Math.round(hash(k + 2) * (stage === 1 ? 5 : 9));
        const dir = hash(k + 3) < 0.5 ? -1 : 1;
        for (let s = 0; s < len; s++) {
          put(x, y, s % 3 === 1 ? CHITIN[0] : 0x120c16);
          x += dir;
          if (hash(k + s * 1.3) < 0.45) y += hash(k + s) < 0.5 ? 1 : -1;
        }
        // the drip
        const drip = 1 + Math.round(hash(k + 4) * (stage === 1 ? 2 : 4));
        for (let j = 1; j <= drip; j++) put(x, y + j, BLOOD[j === drip ? 2 : 1]);
        if (hash(k + 5) < (stage === 1 ? 0.35 : 0.6)) {
          put(x - dir, y, GLOW[2]);
          put(x - dir * 2, y, GLOW[1]);
        }
      }
      if (stage < 2) continue;
      // torn plates: blotches of raw sinew with dark ichor at their heart
      for (let i = 0; i < 4; i++) {
        const k = i * 5.1 + 3.7 + fx * 0.013;
        const cx = fx + fw * (0.2 + hash(k) * 0.6),
          cy = top + span * (0.35 + hash(k + 1) * 0.45);
        const r = Math.max(2, fw * 0.06 * (0.8 + hash(k + 2) * 0.6));
        for (let y = Math.floor(cy - r); y <= cy + r; y++)
          for (let x = Math.floor(cx - r * 1.3); x <= cx + r * 1.3; x++) {
            const ang = Math.atan2(y - cy, x - cx);
            const rr = r * (1 + 0.3 * Math.sin(ang * 3 + k));
            const dd = Math.hypot((x - cx) / 1.3, y - cy) / rr;
            if (dd > 1 || !op(x, y)) continue;
            put(x, y, dd < 0.35 ? BLOOD[0] : dd < 0.6 ? BLOOD[1] : dd < 0.85 ? SINEW[1 + ((x + y) & 1)] : SINEW[0]);
          }
      }
      // a bite out of the crown: jagged, its new edge raw
      const topOf = (x: number) => {
        for (let y = fy; y < fy + fh; y++) if (op(x, y)) return y;
        return -1;
      };
      for (let b = 0; b < 2; b++) {
        const bw = Math.max(4, Math.round(fw * 0.18)),
          bx = fx + Math.round(fw * (0.2 + hash(fx * 0.37 + b * 3.1 + 5) * 0.55));
        for (let x = bx; x < bx + bw && x < fx + fw; x++) {
          const t0 = topOf(x);
          if (t0 < 0) continue;
          const depth = Math.round((4 + hash(x * 1.7) * 5) * Math.sin(((x - bx) / bw) * Math.PI));
          for (let y = t0; y < t0 + depth; y++) a[(y * W + x) * 4 + 3] = 0;
          put(x, t0 + depth, SINEW[1]);
          put(x, t0 + depth + 1, hash(x * 2.3) < 0.4 ? BLOOD[1] : SINEW[2]);
        }
      }
      // ichor pooled along the foot
      for (let x = fx + 2; x < fx + fw - 2; x++) {
        if (hash(x * 0.71 + fx) > 0.4) continue;
        for (let y = foot; y > foot - 3; y--) if (op(x, y)) put(x, y, BLOOD[(x + y) & 1]);
      }
    }
  ctx.putImageData(d, 0, 0);
}
