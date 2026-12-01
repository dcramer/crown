/** A sheep bursting (src/core/Sheep.ts): six frames of wool tufts flying out and drifting down. */
import * as THREE from 'three';
import { Pix } from './Pix';
import { PPU } from '../render/Renderer';

const WOOL = [0x8a8678, 0xb8b4a4, 0xdedad0, 0xf0ece2];
const INK = 0x171717;
const S = 32,
  N = 6;

const hash = (n: number) => {
  const v = Math.sin(n * 91.3 + 17.1) * 43758.5453;
  return v - Math.floor(v);
};

function frame(f: number): Pix {
  const q = new Pix(S, S);
  const t = f / (N - 1);
  if (f === 0) {
    // the moment it goes: a round white puff
    for (const [cx, cy, r] of [
      [16, 18, 6],
      [11, 17, 4],
      [21, 17, 4],
      [13, 13, 4],
      [19, 13, 4],
      [16, 22, 4],
    ])
      q.ellipse(cx, cy, r, r, (x, y) => (y < cy - r / 2 ? WOOL[3] : y < cy + r / 2 ? WOOL[2] : WOOL[1]));
  } else
    for (let k = 0; k < 14; k++) {
      const a = hash(k) * Math.PI * 2;
      const r = 3 + t * (8 + hash(k + 30) * 7);
      // tufts fly out, then settle a little as they lose speed
      const x = Math.round(16 + Math.cos(a) * r),
        y = Math.round(18 + Math.sin(a) * r * 0.7 + t * t * 5);
      const s = f < 4 ? 2 : 1;
      if (f >= 5 && k % 2) continue;
      q.ellipse(x, y, s, s, (px, py) => (py < y ? WOOL[3] : WOOL[k % 3]));
    }
  q.outline(INK);
  return q;
}

let tex: THREE.Texture | null = null;

export function woolBurst(): THREE.Mesh {
  if (!tex) {
    const strip = new Pix(S * N, S);
    for (let f = 0; f < N; f++) strip.blit(frame(f), f * S, 0);
    tex = new THREE.CanvasTexture(strip.toCanvas());
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.NoColorSpace;
  }
  const t = tex.clone();
  t.repeat.set(1 / N, 1);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, transparent: true, depthTest: false, depthWrite: false }));
  m.scale.set(S / PPU, S / PPU, 1);
  m.renderOrder = 24;
  m.userData.frames = N;
  return m;
}
