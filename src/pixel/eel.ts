/**
 * The Sunder's eel (src/core/Eel.ts): the ripples that warn of it, and the strike. Both are one-shot
 * pixel strips played by `Effects.play`. Slate-black hide, a bone-pale belly and teeth; the only colour
 * is the wet red of its mouth.
 */
import * as THREE from 'three';
import { Pix } from './Pix';
import { PPU } from '../render/Renderer';

const INK = 0x101414;
const HIDE = [0x161c1c, 0x222a2a, 0x323c3a, 0x46524e];
const BELLY = [0x6a6a58, 0x8a8a72];
const TOOTH = 0xd8d4c0;
const MAW = [0x2a1012, 0x5a1c1e];
const EYE = 0xb8c49a;
const FOAM = [0x7a9aa4, 0xb4d4dc, 0xf2f6ee];
const DARK = 0x0e1a1e;

const SW = 40,
  SH = 48,
  WL = 40; // waterline in the strike cell

/** Hash for stable speckle (no Math.random: the same strip every time). */
const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function foamRing(q: Pix, cx: number, cy: number, rx: number, ry: number, broken: number, seed: number) {
  for (let a = 0; a < 64; a++) {
    if (hash(seed * 64 + a) < broken) continue;
    const t = (a / 64) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(t) * rx),
      y = Math.round(cy + Math.sin(t) * ry);
    q.set(x, y, FOAM[y < cy ? 2 : 1]);
    if (hash(seed * 31 + a) < 0.3) q.set(x, y - 1, FOAM[0]);
  }
}

/** The neck rising out of the water from (20, WL) to (hx, hy), thickest at the water. */
function neck(q: Pix, hx: number, hy: number) {
  const n = Math.max(1, WL - hy);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const y = WL - i;
    const x = Math.round(20 + (hx - 20) * t * t);
    const w = Math.round(5 - t * 2);
    for (let dx = -w; dx <= w; dx++) {
      // a pale belly toward the viewer's left, lit flank, a dark dorsal ridge on the right; scale rings every few rows
      const c = dx === -w ? BELLY[0] : dx === -w + 1 ? BELLY[1] : dx >= w - 1 ? HIDE[0] : y % 4 === 0 ? HIDE[1] : dx < 0 ? HIDE[3] : HIDE[2];
      q.set(x + dx, y, c);
    }
    if (i % 4 === 2) q.set(x + w + 1, y, HIDE[1]); // fin spines
  }
}

/** The head at (x, y) facing left; `gape` 0 (shut) to 4 (wide). */
function head(q: Pix, x: number, y: number, gape: number) {
  // upper jaw and skull
  q.poly(
    [
      [x + 5, y - 3],
      [x - 7, y - 2 - gape],
      [x - 8, y - gape],
      [x + 6, y + 2],
    ],
    (px, py) => (py < y - 2 ? HIDE[3] : HIDE[2]),
  );
  // lower jaw
  q.poly(
    [
      [x + 5, y + 2],
      [x - 7, y + 2 + gape],
      [x - 6, y + 4 + gape],
      [x + 5, y + 5],
    ],
    (px, py) => (py > y + 3 + gape / 2 ? BELLY[0] : HIDE[1]),
  );
  if (gape) {
    // the maw, and teeth along both jaws
    q.poly(
      [
        [x + 4, y + 1],
        [x - 6, y - gape + 1],
        [x - 6, y + 2 + gape],
      ],
      MAW[1],
    );
    q.set(x + 2, y + 1, MAW[0]);
    for (let k = 0; k < 4; k++) {
      q.set(x - 6 + k * 3, y - gape + 1 + Math.floor((k * gape) / 4), TOOTH);
      q.set(x - 5 + k * 3, y + 1 + gape - Math.floor((k * gape) / 4), TOOTH);
    }
  }
  q.set(x + 1, y - 2, EYE);
  q.set(x + 2, y - 2, INK);
  // barbels trailing back
  q.set(x - 4, y + 4 + gape, HIDE[3]);
  q.set(x - 3, y + 5 + gape, HIDE[3]);
}

function strikeFrame(f: number): Pix {
  const q = new Pix(SW, SH);
  const water = (rx: number) => q.ellipse(20, WL, rx, 2, DARK);
  if (f === 0) {
    water(8);
    foamRing(q, 20, WL, 9, 2, 0.35, 1);
  } else if (f === 1) {
    water(10);
    q.ellipse(20, WL - 2, 5, 3, (x, y) => (y < WL - 3 ? HIDE[3] : HIDE[2]));
    for (let k = 0; k < 10; k++) q.set(12 + Math.round(hash(k) * 16), WL - 3 - Math.round(hash(k + 9) * 6), FOAM[2]);
    foamRing(q, 20, WL, 11, 2, 0.2, 2);
  } else if (f <= 4) {
    // rising (2), up and gaping (3), the bite (4)
    const hy = f === 2 ? 26 : f === 3 ? 12 : 16;
    const hx = f === 4 ? 14 : 18;
    water(11);
    neck(q, hx + 4, hy + 2);
    head(q, hx, hy, f === 3 ? 4 : f === 2 ? 2 : 0);
    foamRing(q, 20, WL, 11, 2, 0.15, f);
    for (let k = 0; k < 6; k++) q.set(14 + Math.round(hash(k + f * 7) * 12), WL - 2 - Math.round(hash(k + f * 13) * (f === 2 ? 10 : 4)), FOAM[k % 2 ? 1 : 2]);
  } else if (f === 5) {
    // plunging back: the neck bows into a tall splash
    water(12);
    neck(q, 12, 28);
    for (let k = 0; k < 40; k++) {
      const a = hash(k + 50) * Math.PI;
      const r = 2 + hash(k + 90) * 14;
      q.set(Math.round(20 + Math.cos(a) * r * 0.9), Math.round(WL - 1 - Math.sin(a) * r), FOAM[k % 3]);
    }
  } else {
    // the water closing over it
    water(f === 6 ? 12 : 9);
    foamRing(q, 20, WL, f === 6 ? 13 : 15, f === 6 ? 3 : 4, f === 6 ? 0.1 : 0.55, f);
    if (f === 6) for (let k = 0; k < 12; k++) q.set(14 + Math.round(hash(k + 70) * 12), WL - 1 - Math.round(hash(k + 80) * 5), FOAM[1]);
  }
  q.outline(INK);
  return q;
}

/** Dark water swelling in rings, a fin breaking the surface on some frames: the five-second warning. */
function rippleFrame(f: number): Pix {
  const q = new Pix(40, 18);
  const r = 5 + f * 4;
  q.ellipse(20, 9, Math.min(16, r * 0.8), Math.min(6, r * 0.3), DARK);
  foamRing(q, 20, 9, r, r * 0.4, 0.25 + f * 0.12, 11 + f);
  if (f > 0) foamRing(q, 20, 9, Math.max(3, r - 6), Math.max(1, (r - 6) * 0.4), 0.35, 21 + f);
  if (f === 1 || f === 2) {
    // a dorsal fin's edge slicing past, the length of a man
    for (let k = 0; k < 7; k++) q.rect(14 + f * 2 + k, 8 - (k < 2 ? k : k > 4 ? 6 - k : 2), 1, 1 + (k < 2 ? k : k > 4 ? 6 - k : 2), k % 2 ? HIDE[3] : HIDE[2]);
  }
  return q;
}

function strip(frames: Pix[]) {
  const w = frames[0].w,
    h = frames[0].h;
  const s = new Pix(w * frames.length, h);
  frames.forEach((p, i) => s.blit(p, i * w, 0));
  return s;
}

let strikeTex: THREE.Texture | null = null;
let rippleTex: THREE.Texture | null = null;

function texture(p: Pix, n: number) {
  const t = new THREE.CanvasTexture(p.toCanvas());
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  t.repeat.set(1 / n, 1);
  return t;
}

function mesh(tex: THREE.Texture, w: number, h: number, n: number, order: number) {
  const t = tex.clone();
  t.repeat.set(1 / n, 1);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, transparent: true, depthTest: false, depthWrite: false }));
  m.scale.set(w / PPU, h / PPU, 1);
  m.renderOrder = order;
  m.userData.frames = n;
  return m;
}

/** The eel taking a soldier: eight frames, from the swell to the water closing. */
export function eelStrike(): THREE.Mesh {
  if (!strikeTex) strikeTex = texture(strip([0, 1, 2, 3, 4, 5, 6, 7].map(strikeFrame)), 8);
  return mesh(strikeTex, SW, SH, 8, 24);
}

/** One ring of the warning ripples: four frames, spreading. */
export function eelRipple(): THREE.Mesh {
  if (!rippleTex) rippleTex = texture(strip([0, 1, 2, 3].map(rippleFrame)), 4);
  return mesh(rippleTex, 40, 18, 4, -1);
}

/** For the sprite gallery: the strike strip and the ripple strip as plain pixels. */
export function eelStrips(): Pix[] {
  return [strip([0, 1, 2, 3, 4, 5, 6, 7].map(strikeFrame)), strip([0, 1, 2, 3].map(rippleFrame))];
}
