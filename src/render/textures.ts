import * as THREE from 'three';
import { mulberry32 } from '../core/util';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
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
