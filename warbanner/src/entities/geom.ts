import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const cache = new Map<string, THREE.BufferGeometry>();
export function cached(key: string, make: () => THREE.BufferGeometry) {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
}

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

function scaleUV(g: THREE.BufferGeometry, s: number) {
  const uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined;
  if (!uv) return g;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * s, uv.getY(i) * s);
  return g;
}

export const box = (w: number, h: number, d: number, mat: THREE.Material) =>
  mesh(cached(`b${w},${h},${d}`, () => scaleUV(new THREE.BoxGeometry(w, h, d), Math.max(1, (w + h + d) / 3))), mat);
export const rbox = (w: number, h: number, d: number, r: number, mat: THREE.Material) => {
  const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  return mesh(cached(`rb${w},${h},${d},${rr}`, () => scaleUV(new RoundedBoxGeometry(w, h, d, 2, rr), Math.max(1, (w + h + d) / 3))), mat);
};
export const cyl = (rt: number, rb: number, h: number, seg: number, mat: THREE.Material, open = false) =>
  mesh(cached(`c${rt},${rb},${h},${seg},${open}`, () => scaleUV(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), Math.max(1, h))), mat);
export const cone = (r: number, h: number, seg: number, mat: THREE.Material) => mesh(cached(`k${r},${h},${seg}`, () => scaleUV(new THREE.ConeGeometry(r, h, seg), Math.max(1, h * 1.5))), mat);
export const sphere = (r: number, mat: THREE.Material, ws = 14, hs = 10, thetaLen = Math.PI) =>
  mesh(cached(`s${r},${ws},${hs},${thetaLen}`, () => new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, thetaLen)), mat);
export const ico = (r: number, mat: THREE.Material, detail = 0) => mesh(cached(`i${r},${detail}`, () => new THREE.IcosahedronGeometry(r, detail)), mat);
export const torus = (r: number, tube: number, arc: number, mat: THREE.Material, rs = 6, ts = 16) =>
  mesh(cached(`t${r},${tube},${arc},${rs},${ts}`, () => new THREE.TorusGeometry(r, tube, rs, ts, arc)), mat);

export function lathe(key: string, pts: [number, number][], seg: number, mat: THREE.Material) {
  return mesh(cached(key, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg)), mat);
}

/** Gable roof: triangular prism, ridge along z. Base at y=0. */
export function gable(w: number, d: number, h: number, mat: THREE.Material) {
  return mesh(
    cached(`gable${w},${d},${h}`, () => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2, 0);
      s.lineTo(w / 2, 0);
      s.lineTo(0, h);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
      g.translate(0, 0, -d / 2);
      g.computeVertexNormals();
      return scaleUV(g, 0.35);
    }),
    mat,
  );
}

/** Four-sided pyramid roof. */
export function pyramid(w: number, h: number, mat: THREE.Material) {
  return mesh(
    cached(`pyr${w},${h}`, () => {
      const g = new THREE.ConeGeometry(w * Math.SQRT1_2, h, 4, 1);
      g.rotateY(Math.PI / 4);
      g.translate(0, h / 2, 0);
      return scaleUV(g, 2);
    }),
    mat,
  );
}

/** Kite shield shape, facing +z. */
export function kiteShield(mat: THREE.Material, rim: THREE.Material) {
  const g = new THREE.Group();
  const face = mesh(
    cached('kite', () => {
      const s = new THREE.Shape();
      s.moveTo(-0.2, 0.22);
      s.quadraticCurveTo(0, 0.28, 0.2, 0.22);
      s.lineTo(0.18, -0.05);
      s.quadraticCurveTo(0.1, -0.25, 0, -0.36);
      s.quadraticCurveTo(-0.1, -0.25, -0.18, -0.05);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 });
      geo.computeVertexNormals();
      return geo;
    }),
    mat,
  );
  g.add(face);
  const boss = sphere(0.05, rim, 8, 6);
  boss.position.set(0, 0.02, 0.06);
  g.add(boss);
  return g;
}

export function roundShield(r: number, mat: THREE.Material, rim: THREE.Material) {
  const g = new THREE.Group();
  const face = cyl(r, r, 0.05, 14, mat);
  face.rotation.x = Math.PI / 2;
  const ring = torus(r, 0.02, Math.PI * 2, rim, 5, 18);
  const boss = sphere(r * 0.22, rim, 8, 6);
  boss.position.z = 0.03;
  g.add(face, ring, boss);
  return g;
}

/** Bow arc in the x/y plane. */
export function bow(mat: THREE.Material, string: THREE.Material) {
  const g = new THREE.Group();
  const arc = torus(0.55, 0.022, Math.PI * 0.85, mat, 5, 14);
  arc.rotation.z = Math.PI / 2 - Math.PI * 0.425;
  g.add(arc);
  const s = cyl(0.006, 0.006, 1.05, 3, string);
  s.position.x = 0.12;
  g.add(s);
  return g;
}

export function blade(w: number, h: number, mat: THREE.Material) {
  return mesh(
    cached(`blade${w},${h}`, () => {
      const s = new THREE.Shape();
      s.moveTo(0, -h / 2);
      s.quadraticCurveTo(w * 1.2, 0, 0, h / 2);
      s.lineTo(0, -h / 2);
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false });
      geo.translate(0, 0, -0.01);
      geo.computeVertexNormals();
      return geo;
    }),
    mat,
  );
}

export function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
}
export function add(parent: THREE.Object3D, ...children: THREE.Object3D[]) {
  parent.add(...children);
  return parent;
}
export function group(...children: THREE.Object3D[]) {
  const g = new THREE.Group();
  if (children.length) g.add(...children);
  return g;
}
export function marker(x: number, y: number, z: number) {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  return o;
}
export const HALF_PI = Math.PI / 2;
