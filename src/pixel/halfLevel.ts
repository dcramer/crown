/**
 * A sprite sheet's half level, for the wide zooms. Drawn 2:1 (Renderer.density 2, scales 2 and 3), a sheet at the
 * units' and towns' density was point-sampled, every other texel dropped: men, wagons and timbers went to speckle and
 * shimmered as they moved, and the frame changed character the moment a zoom crossed 4× (director r32). As a second
 * mip level the GPU takes this instead wherever a sheet is drawn 2:1, and the base wherever it is not.
 *
 * Each 2×2 block keeps one of its own texels, so the palette and the alpha flags (team paint at 254, the woods' ink
 * and leaf classes) come through whole: on the silhouette the darkest, so the outline holds; inside, a dark line's
 * texel where two of the four are much darker than the rest (a beam, a rib), else the one nearest the block's mean, so
 * a stray light or dark texel doesn't win. Under two opaque texels it stays clear. (A box average blurred every colour
 * into its neighbour's; the darkest everywhere sank the sprites to ink; the mean alone washed out a village's timbers.)
 */
import * as THREE from 'three';

export function halfLevel(src: ArrayLike<number>, w: number, h: number): Uint8ClampedArray {
  const W = w >> 1,
    H = h >> 1,
    out = new Uint8ClampedArray(W * H * 4),
    at = new Int32Array(4),
    op = new Int32Array(4),
    lum = new Int32Array(4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      at[0] = (2 * y * w + 2 * x) * 4;
      at[1] = at[0] + 4;
      at[2] = at[0] + w * 4;
      at[3] = at[2] + 4;
      let n = 0,
        r = 0,
        g = 0,
        b = 0;
      for (let k = 0; k < 4; k++)
        if (src[at[k] + 3] > 127) {
          op[n++] = at[k];
          r += src[at[k]];
          g += src[at[k] + 1];
          b += src[at[k] + 2];
        }
      if (n < 2) continue;
      let pick = op[0];
      if (n < 4) {
        let lo = Infinity;
        for (let k = 0; k < n; k++) {
          const i = op[k],
            l = 299 * src[i] + 587 * src[i + 1] + 114 * src[i + 2];
          if (l < lo) (lo = l), (pick = i);
        }
      } else {
        // a dark line through the block (a beam, a rib, a seam: two of its four texels) keeps its darker texel
        for (let k = 0; k < 4; k++) lum[k] = 299 * src[op[k]] + 587 * src[op[k] + 1] + 114 * src[op[k] + 2];
        let d0 = 0;
        for (let k = 1; k < 4; k++) if (lum[k] < lum[d0]) d0 = k;
        let d1 = d0 ? 0 : 1;
        for (let k = 0; k < 4; k++) if (k !== d0 && lum[k] < lum[d1]) d1 = k;
        let third = Infinity;
        for (let k = 0; k < 4; k++) if (k !== d0 && k !== d1) third = Math.min(third, lum[k]);
        if (lum[d1] < third * 0.7) pick = op[d1];
        else {
          let best = Infinity;
          for (let k = 0; k < n; k++) {
            const i = op[k],
              dr = src[i] * n - r,
              dg = src[i + 1] * n - g,
              db = src[i + 2] * n - b,
              d = dr * dr + dg * dg + db * db;
            if (d < best) (best = d), (pick = i);
          }
        }
      }
      const o = (y * W + x) * 4;
      out[o] = src[pick];
      out[o + 1] = src[pick + 1];
      out[o + 2] = src[pick + 2];
      out[o + 3] = src[pick + 3];
    }
  return out;
}

/** Give a canvas sheet's texture its half level (`data` the canvas's own pixels). Before any clone: a clone copies
 *  the levels it has then. */
export function withHalf(t: THREE.Texture, c: HTMLCanvasElement, data: ArrayLike<number>) {
  if (c.width < 2 || c.height < 2) return;
  const half = document.createElement('canvas');
  half.width = c.width >> 1;
  half.height = c.height >> 1;
  half.getContext('2d')!.putImageData(new ImageData(halfLevel(data, c.width, c.height) as Uint8ClampedArray<ArrayBuffer>, half.width, half.height), 0, 0);
  t.mipmaps = [c, half];
  t.minFilter = THREE.NearestMipmapNearestFilter;
}
