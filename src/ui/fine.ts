/**
 * The HUD sits a pixel scale finer than the world: its art (frames, icons, portraits, glyphs) is
 * enlarged with Scale2x / Scale3x (the AdvMAME filters) and shown 1:1, not blown up by nearest
 * neighbour. Edges and diagonals come out smooth, flat areas stay flat and no new colours appear, so
 * the console keeps the world's palette while reading as finer work.
 */

function pixels(src: HTMLCanvasElement) {
  return new Uint32Array(src.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, src.width, src.height).data.buffer);
}

function canvasOf(w: number, h: number, px: Uint32Array) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  new Uint32Array(img.data.buffer).set(px);
  ctx.putImageData(img, 0, 0);
  return c;
}

export function scale2x(src: HTMLCanvasElement): HTMLCanvasElement {
  const w = src.width,
    h = src.height;
  const s = pixels(src);
  const o = new Uint32Array(w * h * 4);
  const at = (x: number, y: number) => s[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const E = s[y * w + x],
        B = at(x, y - 1),
        D = at(x - 1, y),
        F = at(x + 1, y),
        H = at(x, y + 1);
      const i = y * 2 * (w * 2) + x * 2;
      if (B !== H && D !== F) {
        o[i] = D === B ? D : E;
        o[i + 1] = B === F ? F : E;
        o[i + w * 2] = D === H ? D : E;
        o[i + w * 2 + 1] = H === F ? F : E;
      } else o[i] = o[i + 1] = o[i + w * 2] = o[i + w * 2 + 1] = E;
    }
  return canvasOf(w * 2, h * 2, o);
}

export function scale3x(src: HTMLCanvasElement): HTMLCanvasElement {
  const w = src.width,
    h = src.height;
  const s = pixels(src);
  const W = w * 3;
  const o = new Uint32Array(W * h * 3);
  const at = (x: number, y: number) => s[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const A = at(x - 1, y - 1),
        B = at(x, y - 1),
        C = at(x + 1, y - 1),
        D = at(x - 1, y),
        E = at(x, y),
        F = at(x + 1, y),
        G = at(x - 1, y + 1),
        H = at(x, y + 1),
        I = at(x + 1, y + 1);
      const r = [E, E, E, E, E, E, E, E, E];
      if (B !== H && D !== F) {
        r[0] = D === B ? D : E;
        r[1] = (D === B && E !== C) || (B === F && E !== A) ? B : E;
        r[2] = B === F ? F : E;
        r[3] = (D === B && E !== G) || (D === H && E !== A) ? D : E;
        r[5] = (B === F && E !== I) || (H === F && E !== C) ? F : E;
        r[6] = D === H ? D : E;
        r[7] = (D === H && E !== I) || (H === F && E !== G) ? H : E;
        r[8] = H === F ? F : E;
      }
      const i = y * 3 * W + x * 3;
      for (let k = 0; k < 9; k++) o[i + Math.floor(k / 3) * W + (k % 3)] = r[k];
    }
  return canvasOf(W, h * 3, o);
}

/** Enlarge pixel art by a whole factor: 2, 3, 4 (2·2) and 6 (3·2) smoothly, others by nearest neighbour. */
export function upscale(src: HTMLCanvasElement, k: number): HTMLCanvasElement {
  if (k === 2) return scale2x(src);
  if (k === 3) return scale3x(src);
  if (k === 4) return scale2x(scale2x(src));
  if (k === 6) return scale2x(scale3x(src));
  const c = document.createElement('canvas');
  c.width = Math.round(src.width * k);
  c.height = Math.round(src.height * k);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = k < 1;
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/** A crop of `src` as its own canvas (the upscalers work on whole canvases). */
export function crop(src: HTMLCanvasElement, x: number, y: number, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')!.drawImage(src, x, y, w, h, 0, 0, w, h);
  return c;
}
