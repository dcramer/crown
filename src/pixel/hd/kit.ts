/** The HD models' shared kit: toon-shaded solids, limbs hung from pivots, and the poses they're baked in. */
import * as THREE from 'three';

/** Four flat light bands: shaded, not modelled. */
let steps: THREE.DataTexture | null = null;
export function toon(hex: number): THREE.MeshToonMaterial {
  if (!steps) {
    steps = new THREE.DataTexture(new Uint8Array([70, 70, 70, 255, 130, 130, 130, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 4, 1, THREE.RGBAFormat);
    steps.minFilter = steps.magFilter = THREE.NearestFilter;
    steps.needsUpdate = true;
  }
  return new THREE.MeshToonMaterial({ color: new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace), gradientMap: steps });
}

export const box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
export const cyl = (r0: number, r1: number, h: number, m: THREE.Material, seg = 10) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m);
export const ball = (r: number, m: THREE.Material) => new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), m);

export type Pose = { act: 'idle' } | { act: 'walk'; f: number } | { act: 'attack'; f: number } | { act: 'die'; f: number };

/** A limb hung from a pivot at its top: rotate the pivot to swing it. */
export function limb(len: number, r: number, m: THREE.Material, foot?: THREE.Mesh) {
  const pivot = new THREE.Group();
  const l = cyl(r, r * 0.85, len, m);
  l.position.y = -len / 2;
  pivot.add(l);
  if (foot) {
    foot.position.y = -len;
    pivot.add(foot);
  }
  return pivot;
}

