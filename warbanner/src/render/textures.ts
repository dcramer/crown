import * as THREE from 'three';
import { createNoise4D } from 'simplex-noise';
import { mulberry32 } from '../core/util';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

/** Tileable fbm noise via 4D torus mapping. Returns values in roughly [-1, 1]. */
function tileableNoise(size: number, octaves: number, baseFreq: number, seed: number): Float32Array {
  const n4 = createNoise4D(mulberry32(seed));
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      let amp = 1,
        f = baseFreq,
        sum = 0,
        norm = 0;
      for (let o = 0; o < octaves; o++) {
        sum += amp * n4(Math.cos(u) * f, Math.sin(u) * f, Math.cos(v) * f, Math.sin(v) * f);
        norm += amp;
        amp *= 0.5;
        f *= 2;
      }
      out[y * size + x] = sum / norm;
    }
  }
  return out;
}

/** Grayscale detail map (linear data) + matching normal map for terrain micro detail. */
export function makeTerrainDetail(): { map: THREE.Texture; normal: THREE.Texture } {
  const size = 256;
  const n = tileableNoise(size, 5, 0.9, 7);
  const grit = tileableNoise(size, 2, 6, 11);
  const [c, ctx] = canvas(size, size);
  const img = ctx.createImageData(size, size);
  const h = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const v = n[i] * 0.7 + grit[i] * 0.3;
    h[i] = v;
    const g = Math.round((0.84 + v * 0.16) * 255);
    img.data[i * 4] = g;
    img.data[i * 4 + 1] = g;
    img.data[i * 4 + 2] = g;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.NoColorSpace;
  map.anisotropy = 8;

  const [c2, ctx2] = canvas(size, size);
  const img2 = ctx2.createImageData(size, size);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  const strength = 3.0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img2.data[i] = Math.round((-dx / len * 0.5 + 0.5) * 255);
      img2.data[i + 1] = Math.round((dy / len * 0.5 + 0.5) * 255);
      img2.data[i + 2] = Math.round((1 / len * 0.5 + 0.5) * 255);
      img2.data[i + 3] = 255;
    }
  }
  ctx2.putImageData(img2, 0, 0);
  const normal = new THREE.CanvasTexture(c2);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.colorSpace = THREE.NoColorSpace;
  normal.anisotropy = 8;
  return { map, normal };
}

/** Subtle panel/grime texture for metal & concrete surfaces (linear data). */
export function makeGrimeTexture(): THREE.Texture {
  const size = 256;
  const n = tileableNoise(size, 4, 1.4, 21);
  const [c, ctx] = canvas(size, size);
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const g = Math.round((0.86 + n[i] * 0.14) * 255);
    img.data[i * 4] = g;
    img.data[i * 4 + 1] = g;
    img.data[i * 4 + 2] = g;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // panel lines
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * 64);
    ctx.lineTo(size, i * 64);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, size);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

export function makeGlowSprite(): THREE.Texture {
  const s = 64;
  const [c, ctx] = canvas(s, s);
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  return t;
}

export function makeSmokeSprite(): THREE.Texture {
  const s = 128;
  const [c, ctx] = canvas(s, s);
  const rng = mulberry32(5);
  for (let i = 0; i < 26; i++) {
    const r = s * (0.12 + rng() * 0.18);
    const a = rng() * Math.PI * 2;
    const d = rng() * s * 0.2;
    const x = s / 2 + Math.cos(a) * d;
    const y = s / 2 + Math.sin(a) * d;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.28)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }
  return new THREE.CanvasTexture(c);
}

export function makeScorchTexture(): THREE.Texture {
  const s = 128;
  const [c, ctx] = canvas(s, s);
  const rng = mulberry32(9);
  // ragged, brown-black burn with a soft fade and a few cinder flecks
  for (let i = 0; i < 60; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.pow(rng(), 0.7) * s * 0.3;
    const r = s * (0.05 + rng() * 0.12);
    const x = s / 2 + Math.cos(a) * d,
      y = s / 2 + Math.sin(a) * d;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${38 + rng() * 20},${26 + rng() * 12},${14 + rng() * 8},${0.1 + rng() * 0.08 * (1 - d / (s * 0.3))})`);
    g.addColorStop(1, 'rgba(30,22,14,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2,
      d = rng() * s * 0.4;
    ctx.fillStyle = `rgba(${60 + rng() * 40},${45 + rng() * 25},${30 + rng() * 15},${0.35 + rng() * 0.3})`;
    ctx.fillRect(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d, 1 + rng() * 2.5, 1 + rng() * 2.5);
  }
  return new THREE.CanvasTexture(c);
}

export function makeRingTexture(): THREE.Texture {
  const s = 128;
  const [c, ctx] = canvas(s, s);
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 7;
  ctx.shadowColor = 'white';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s / 2 - 12, 0, Math.PI * 2);
  ctx.stroke();
  return new THREE.CanvasTexture(c);
}

/** Teardrop flame tongue (white, tinted per particle). */
export function makeFlameSprite(): THREE.Texture {
  const w = 64,
    h = 128;
  const [c, ctx] = canvas(w, h);
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w - 0.5;
      const v = (y + 0.5) / h; // 0 top .. 1 bottom
      // body widest near the bottom, tapering to a point at the top
      const width = 0.42 * Math.pow(Math.sin(Math.min(1, v * 1.05) * Math.PI * 0.62), 1.3);
      const d = Math.abs(u) / Math.max(width, 1e-3);
      const edge = Math.max(0, 1 - d);
      const base = Math.min(1, (1 - v) * 6);
      const a = Math.pow(edge, 1.4) * base * Math.min(1, v * 3);
      const core = Math.pow(edge, 4) * Math.min(1, v * 2);
      const i = (y * w + x) * 4;
      // painted gradient: white-yellow core -> orange body -> dark red tips
      const heat = Math.min(1, Math.pow(core, 1.5) * 0.9 + edge * 0.12 * v);
      const r = 150 + 105 * Math.min(1, heat * 1.8 + v * 0.4);
      const g = 25 + 215 * Math.pow(heat, 1.1);
      const b = 8 + 170 * Math.pow(heat, 2.6);
      img.data[i] = Math.round(r);
      img.data[i + 1] = Math.round(Math.min(255, g));
      img.data[i + 2] = Math.round(Math.min(255, b));
      img.data[i + 3] = Math.round(Math.min(1, a) * 255);
    }
  ctx.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
}
