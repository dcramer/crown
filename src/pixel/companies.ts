/**
 * The Free Companies' small pieces of art: rank pips over a soldier who has earned shares, and the
 * Company of Zeroes' stake flags. Their figures are in companiesUnits.ts.
 */
import * as THREE from 'three';
import { Pix } from './Pix';
import { PPU } from '../render/Renderer';

const pipTex = new Map<number, THREE.Texture>();
/** Ochre chevrons (one to three), and the captain's gold coin for Gold rank. */
const OCHRE = [0x3a2410, 0x8a5a22, 0xc8802a, 0xe8b45a];
const GOLD = [0x3a2a08, 0x8a6a1a, 0xd8b040, 0xf6e08a];

function pipCanvas(rank: number) {
  const W = 11,
    H = rank >= 4 ? 8 : 3 + rank * 3;
  const p = new Pix(W, H);
  if (rank >= 4) {
    // a coin: dark rim, a lit upper left, a struck mark in the middle
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        const d = Math.hypot(x - 3.5, y - 3.5);
        if (d > 3.9) continue;
        p.set(x + 1, y, d > 3 ? GOLD[0] : x + y < 6 ? GOLD[3] : GOLD[2]);
      }
    p.set(4, 3, GOLD[1]);
    p.set(5, 3, GOLD[1]);
    p.set(4, 4, GOLD[1]);
    p.set(5, 4, GOLD[1]);
    return p.toCanvas();
  }
  for (let i = 0; i < rank; i++) {
    const y0 = i * 3;
    // an inked chevron, two pixels thick, pointing up
    for (let x = 0; x < W; x++) {
      const h = Math.abs(x - 5);
      p.set(x, y0 + Math.min(2, h >> 1), OCHRE[0]);
      if (h < 5) p.set(x, y0 + Math.min(2, h >> 1) + 1, x < 5 ? OCHRE[3] : OCHRE[2]);
    }
  }
  return p.toCanvas();
}

/** Pips that float just over a unit's head. */
export function rankPips(rank: number, height: number): THREE.Object3D {
  let tex = pipTex.get(rank);
  const c = pipCanvas(rank);
  if (!tex) {
    tex = new THREE.CanvasTexture(c);
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    pipTex.set(rank, tex);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
  m.scale.set(c.width / PPU, c.height / PPU, 1);
  m.position.set(0, height + 0.45, 0);
  m.renderOrder = 40;
  return m;
}

const flagTex = new Map<string, THREE.Texture>();
/**
 * A stake (Company.ts): a pole and a pennant in its side's colour, dimmed while it doesn't link home.
 * A stand-in until the stake art is drawn (docs/factions/ART-TODO.md).
 */
export function stakeFlag(css: string, linked: boolean): THREE.Object3D {
  const id = css + linked;
  let tex = flagTex.get(id);
  if (!tex) {
    const p = new Pix(9, 16);
    const c = parseInt(css.slice(1), 16);
    const cloth = linked ? c : ((c >> 1) & 0x7f7f7f) + 0x202020;
    p.rect(1, 0, 1, 16, 0x4a3420);
    p.rect(2, 1, 6, 4, cloth);
    p.rect(2, 5, 4, 1, cloth);
    p.set(2, 1, 0xe8b45a);
    p.outline(0x171717);
    tex = new THREE.CanvasTexture(p.toCanvas());
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    flagTex.set(id, tex);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.scale.set(9 / PPU, 16 / PPU, 1);
  m.position.y = 8 / PPU;
  m.renderOrder = 5;
  return m;
}

let glintTex: THREE.Texture | null = null;
/** An item lying where a champion fell: a small iron-bound box catching the light. */
export function itemGlint(): THREE.Object3D {
  if (!glintTex) {
    const p = new Pix(9, 9);
    p.rect(1, 3, 7, 5, 0x46362a);
    p.rect(1, 3, 7, 1, 0x6a5240);
    p.rect(3, 3, 1, 5, 0x5c6066);
    p.rect(5, 3, 1, 5, 0x5c6066);
    p.set(4, 5, GOLD[3]);
    p.set(7, 1, GOLD[3]);
    p.set(8, 0, GOLD[2]);
    p.set(6, 2, GOLD[2]);
    p.outline(0x171717);
    glintTex = new THREE.CanvasTexture(p.toCanvas());
    glintTex.magFilter = glintTex.minFilter = THREE.NearestFilter;
    glintTex.colorSpace = THREE.SRGBColorSpace;
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glintTex, transparent: true, depthWrite: false }));
  m.scale.set(9 / PPU, 9 / PPU, 1);
  m.position.y = 0.6;
  m.renderOrder = 5;
  return m;
}
