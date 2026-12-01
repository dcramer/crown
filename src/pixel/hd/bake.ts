/**
 * HD unit sprites, baked from 3D (the user's "Full HD 2D" direction: Age of Empires II-like clarity, still
 * a 2D game). A unit is a small Three.js model; this renders it through the game's own oblique projection
 * (screen y = world y - world z, as PixelCamera) from eight headings, oversampled and box-filtered down
 * so edges are smooth, then rings it with a soft dark outline so it holds against the ground.
 */
import * as THREE from 'three';

/** World-pixels per world unit at which the HD sprites are baked (4x the pixel art's PPU 8). */
export const HD_PPU = 32;
const SS = 3; // oversampling per axis
const SUN = new THREE.Vector3(-0.5, 0.85, 0.28).normalize();

let gl: THREE.WebGLRenderer | null = null;

/** A sprite frame: straight RGBA, `w`×`h`, the feet at (`ax`, `ay`). */
export interface HdFrame {
  canvas: HTMLCanvasElement;
  ax: number;
  ay: number;
}

/**
 * Bake `model` (feet on y = 0, facing +z, the viewer, at rotation 0) seen from `heading` radians, into a
 * frame `w`×`h` world units wide and tall with the feet `foot` units above its bottom edge.
 */
export function bake(model: THREE.Object3D, heading: number, w: number, h: number, foot = 0.4): HdFrame {
  const W = Math.round(w * HD_PPU),
    H = Math.round(h * HD_PPU);
  if (!gl) {
    gl = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
    gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    gl.setPixelRatio(1);
  }
  gl.setSize(W * SS, H * SS, false);
  gl.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  // a cool sky and a dark ground fill under a warm low sun from the upper left, as the game's grade expects
  scene.add(new THREE.HemisphereLight(0xb8c0c8, 0x2a241c, 1.3));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.4);
  sun.position.copy(SUN);
  scene.add(sun);
  // a cool rim from behind and above, so the far edge of a dark figure parts from the ground
  const rim = new THREE.DirectionalLight(0xa8b8d0, 1.1);
  rim.position.set(0.6, 0.7, -0.8);
  scene.add(rim);
  const pivot = new THREE.Group();
  pivot.rotation.y = heading;
  pivot.add(model);
  scene.add(pivot);

  // the oblique projection: x' = x / (w/2), y' = (y - z - yc) / (h/2), depth from z
  const cam = new THREE.Camera();
  const yc = h / 2 - foot;
  const D = 20;
  cam.projectionMatrix.set(2 / w, 0, 0, 0, 0, 2 / h, -2 / h, -yc * (2 / h), 0, 0, -1 / D, 0, 0, 0, 0, 1);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.matrixWorldInverse.identity();
  gl.render(scene, cam);
  pivot.remove(model);

  const big = new Uint8Array(W * SS * H * SS * 4);
  const ctx = gl.getContext();
  ctx.readPixels(0, 0, W * SS, H * SS, ctx.RGBA, ctx.UNSIGNED_BYTE, big);

  // box-filter down (alpha-weighted), flipping GL's bottom-up rows
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      for (let j = 0; j < SS; j++)
        for (let i = 0; i < SS; i++) {
          const sy = (H - 1 - y) * SS + (SS - 1 - j);
          const o = (sy * W * SS + x * SS + i) * 4;
          const al = big[o + 3];
          r += big[o] * al;
          g += big[o + 1] * al;
          b += big[o + 2] * al;
          a += al;
        }
      const o = (y * W + x) * 4;
      if (a) {
        out[o] = r / a;
        out[o + 1] = g / a;
        out[o + 2] = b / a;
      }
      out[o + 3] = a / (SS * SS);
    }
  outline(out, W, H);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.getContext('2d')!.putImageData(new ImageData(out, W, H), 0, 0);
  return { canvas, ax: W / 2, ay: H - Math.round(foot * HD_PPU) };
}

/** A soft dark ring one pixel outside the silhouette, so a unit holds against any ground. */
function outline(px: Uint8ClampedArray, W: number, H: number) {
  const a0 = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) a0[i] = px[i * 4 + 3];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (a0[i] > 200) continue;
      let m = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx,
          yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < W && yy < H) m = Math.max(m, a0[yy * W + xx]);
      }
      if (m < 128) continue;
      const k = m / 255;
      const o = i * 4;
      const a = px[o + 3] / 255;
      // under a translucent edge pixel, the ring shows through
      const na = a + k * (1 - a);
      px[o] = (px[o] * a + 0x1c * k * (1 - a)) / na;
      px[o + 1] = (px[o + 1] * a + 0x17 * k * (1 - a)) / na;
      px[o + 2] = (px[o + 2] * a + 0x12 * k * (1 - a)) / na;
      px[o + 3] = na * 255;
    }
}
