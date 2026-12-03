/**
 * An item lying where a champion fell. The Company's chevrons, stakes and squad marks are in companyMarks.ts
 * (drawn by render/CompanyView.ts); their figures are in companiesUnits.ts.
 */
import * as THREE from 'three';
import { Pix } from './Pix';
import { PPU } from '../render/Renderer';

/** The captain's gold, for the glint on a fallen champion's things. */
const GOLD = [0x3a2a08, 0x8a6a1a, 0xd8b040, 0xf6e08a];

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
