import * as THREE from 'three';
import type { Team } from '../core/defs';
import { makeRingTexture } from '../render/textures';

let ringTex: THREE.Texture | null = null;
let bracketTex: THREE.Texture | null = null;
const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const mats = new Map<string, THREE.MeshBasicMaterial>();

function bracketTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 6;
  ctx.shadowColor = 'white';
  ctx.shadowBlur = 6;
  const m = 8,
    L = 34;
  ctx.beginPath();
  for (const [x, y, dx, dy] of [
    [m, m, 1, 1],
    [s - m, m, -1, 1],
    [m, s - m, 1, -1],
    [s - m, s - m, -1, -1],
  ]) {
    ctx.moveTo(x, y + dy * L);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * L, y);
  }
  ctx.stroke();
  return new THREE.CanvasTexture(c);
}

function mat(team: Team, kind: 'ring' | 'bracket') {
  const key = team + kind;
  let m = mats.get(key);
  if (!m) {
    const tex = kind === 'ring' ? (ringTex ??= makeRingTexture()) : (bracketTex ??= bracketTexture());
    m = new THREE.MeshBasicMaterial({
      map: tex,
      color: team === 0 ? new THREE.Color(0.3, 1.6, 0.5) : new THREE.Color(1.8, 0.35, 0.3),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    mats.set(key, m);
  }
  return m;
}

export function selectionRing(team: Team, size: number) {
  const m = new THREE.Mesh(geo, mat(team, 'ring'));
  m.scale.set(size, 1, size);
  m.renderOrder = 5;
  return m;
}

export function selectionBracket(team: Team, w: number, d: number) {
  const m = new THREE.Mesh(geo, mat(team, 'bracket'));
  m.scale.set(w, 1, d);
  m.renderOrder = 5;
  return m;
}
