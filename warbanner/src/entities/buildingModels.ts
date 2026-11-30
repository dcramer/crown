import * as THREE from 'three';
import type { BuildingKey, Faction, Team } from '../core/defs';
import { mats, type Mats } from './materials';
import { add, at, box, cached, cone, cyl, gable, group, HALF_PI, ico, marker, mesh, pyramid, rbox, roundShield, sphere, torus } from './geom';
import type { Model } from './unitModels';
import { patchFog } from '../world/FogOfWar';
import { dyn, flattenStatic } from './merge';

interface BAnim {
  time: number;
  active: boolean;
}

type Builder = (m: Mats) => { body: THREE.Group; height: number; emitters?: Model['emitters']; tick?: (dt: number, a: BAnim) => void };

// ---------------------------------------------------------------------------
// shared pieces

const mossMat = patchFog(new THREE.MeshStandardMaterial({ color: 0x3f5a22, roughness: 0.95, flatShading: true }), undefined, 'p');
/** Creeping ivy / moss clumps along the foot of a wall (local x span, at depth z). */
function ivy(len: number, z: number, y = 0.15, n = 7) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const r = 0.18 + Math.random() * 0.22;
    const c = mesh(cached('ivyBlob', () => new THREE.IcosahedronGeometry(1, 0)), mossMat);
    c.scale.set(r * 1.3, r * (0.8 + Math.random() * 1.4), r * 0.6);
    c.position.set(-len / 2 + Math.random() * len, y + r * 0.6, z);
    g.add(c);
  }
  return g;
}

function banner(m: Mats, h = 2.2, w = 0.55) {
  const g = group(at(cyl(0.03, 0.04, h, 5, m.woodDark), 0, h / 2, 0), at(sphere(0.06, m.gold, 6, 5), 0, h + 0.04, 0));
  const flag = mesh(cached(`flag${w}`, () => new THREE.PlaneGeometry(w, w * 1.5, 4, 1).translate(w / 2, 0, 0)), m.cloth);
  (flag.material as THREE.Material).side = THREE.DoubleSide;
  flag.position.y = h - w * 0.8;
  g.add(flag);
  g.userData.flag = flag;
  return g;
}

function wave(root: THREE.Object3D, t: number) {
  root.traverse((o) => {
    if (o.userData.flag) {
      const f = o.userData.flag as THREE.Object3D;
      f.rotation.y = Math.sin(t * 2.3 + o.position.x) * 0.35;
    }
  });
}

/** Packed-earth pad with an irregular cobble rim and clutter around the base. */
function plinth(g: THREE.Group, m: Mats, S: number, _mat?: THREE.Material) {
  g.add(at(box(S - 0.9, 1.2, S - 0.9, m.earth), 0, -0.57, 0));
  const half = S / 2 - 0.45;
  const step = 0.42;
  for (let t = -half; t < half; t += step) {
    for (const [x, z] of [
      [t, -half],
      [half, t],
      [-t, half],
      [-half, -t],
    ]) {
      if (Math.random() < 0.18) continue;
      const w = 0.22 + Math.random() * 0.22;
      const c = rbox(w, 0.12 + Math.random() * 0.08, w * (0.7 + Math.random() * 0.5), 0.05, Math.random() < 0.5 ? m.stone : m.stoneDark);
      c.position.set(x + (Math.random() - 0.5) * 0.12, 0.03, z + (Math.random() - 0.5) * 0.12);
      c.rotation.y = Math.random() * 3;
      g.add(c);
    }
  }
  clutter(g, m, S);
}

function barrel(m: Mats) {
  return group(at(cyl(0.2, 0.2, 0.46, 10, m.wood), 0, 0.23, 0), at(torus(0.205, 0.02, Math.PI * 2, m.iron, 4, 12), 0, 0.1, 0, HALF_PI), at(torus(0.205, 0.02, Math.PI * 2, m.iron, 4, 12), 0, 0.36, 0, HALF_PI));
}
function crate(m: Mats) {
  return group(at(box(0.42, 0.42, 0.42, m.woodDark), 0, 0.21, 0), at(box(0.44, 0.06, 0.06, m.wood), 0, 0.21, 0.21, 0, 0, 0.75), at(box(0.44, 0.06, 0.06, m.wood), 0, 0.21, 0.21, 0, 0, -0.75));
}
function cart(m: Mats) {
  const c = group(at(box(0.7, 0.25, 0.45, m.wood), 0, 0.35, 0), at(box(0.04, 0.04, 0.8, m.woodDark), 0, 0.3, 0.55, -0.2));
  for (const sx of [-0.38, 0.38]) c.add(at(cyl(0.2, 0.2, 0.06, 10, m.woodDark), sx, 0.2, 0, 0, 0, HALF_PI));
  c.add(at(cyl(0.18, 0.18, 0.2, 8, m.hay), 0, 0.55, 0, 0, 0, HALF_PI));
  return c;
}
function woodpile(m: Mats) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) g.add(at(cyl(0.08, 0.08, 0.7, 6, m.wood), (i % 3) * 0.17 - 0.17, 0.08 + Math.floor(i / 3) * 0.15, 0, HALF_PI));
  return g;
}
function sack(m: Mats) {
  const s1 = sphere(0.2, m.canvas, 8, 6);
  s1.scale.set(1, 0.8, 0.9);
  s1.position.y = 0.15;
  return group(s1, at(cyl(0.05, 0.08, 0.1, 6, m.canvas), 0, 0.33, 0));
}

/** Scatter barrels, crates and sacks near the footprint corners. */
function clutter(g: THREE.Group, m: Mats, S: number) {
  const n = S >= 6 ? 4 : S >= 4 ? 3 : 0;
  const corners: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  corners.sort(() => Math.random() - 0.5);
  for (let i = 0; i < n; i++) {
    const [cx, cz] = corners[i];
    const base = new THREE.Group();
    base.position.set(cx * (S / 2 - 0.5), 0.05, cz * (S / 2 - 0.5));
    const k = 2 + Math.floor(Math.random() * 3);
    for (let j = 0; j < k; j++) {
      const r = Math.random();
      const p = r < 0.3 ? barrel(m) : r < 0.55 ? crate(m) : r < 0.72 ? sack(m) : r < 0.86 ? woodpile(m) : cart(m);
      p.position.set((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6);
      p.rotation.y = Math.random() * 6;
      base.add(p);
    }
    g.add(base);
  }
}

function timberHouse(m: Mats, w: number, d: number, h: number, roofH: number, opts: { door?: boolean; windows?: number; roof?: THREE.Material; noDormers?: boolean } = {}) {
  const g = new THREE.Group();
  g.add(at(box(w, 0.45, d, m.stone), 0, 0.22, 0));
  g.add(at(box(w - 0.1, h, d - 0.1, m.plaster), 0, 0.45 + h / 2, 0));
  // beams
  const posts = Math.max(2, Math.round(w / 1.1));
  for (let i = 0; i <= posts; i++) {
    const x = -w / 2 + 0.05 + (i / posts) * (w - 0.1);
    for (const z of [d / 2 - 0.03, -d / 2 + 0.03]) g.add(at(box(0.11, h, 0.06, m.woodDark), x, 0.45 + h / 2, z));
  }
  for (const z of [d / 2 - 0.03, -d / 2 + 0.03]) g.add(at(box(w, 0.1, 0.07, m.woodDark), 0, 0.45 + h * 0.5, z), at(box(w, 0.12, 0.07, m.woodDark), 0, 0.45 + h - 0.05, z));
  for (const x of [w / 2 - 0.03, -w / 2 + 0.03]) g.add(at(box(0.07, h, d, m.woodDark), x, 0.45 + h / 2, 0));
  // diagonal braces
  for (let i = 0; i < posts; i++) {
    const x = -w / 2 + ((i + 0.5) / posts) * w;
    if (i % 2) g.add(at(box(0.08, h * 0.55, 0.06, m.woodDark), x, 0.45 + h * 0.25, d / 2 - 0.02, 0, 0, i % 4 === 1 ? 0.6 : -0.6));
  }
  const nw = opts.windows ?? Math.max(1, posts - 1);
  for (let i = 0; i < nw; i++) {
    const x = -w / 2 + ((i + 0.5) / nw) * w;
    if (opts.door && Math.abs(x) < 0.5) continue;
    const wy = 0.45 + h * 0.72;
    g.add(at(box(0.32, 0.36, 0.05, m.window), x, wy, d / 2 + 0.01));
    g.add(at(box(0.4, 0.05, 0.08, m.woodDark), x, wy - 0.2, d / 2 + 0.02), at(box(0.4, 0.05, 0.06, m.woodDark), x, wy + 0.2, d / 2 + 0.02));
    // shutters + flower box
    g.add(at(box(0.15, 0.36, 0.03, m.paint), x - 0.25, wy, d / 2 + 0.04, 0, -0.5), at(box(0.15, 0.36, 0.03, m.paint), x + 0.25, wy, d / 2 + 0.04, 0, 0.5));
    g.add(at(box(0.38, 0.1, 0.12, m.wood), x, wy - 0.27, d / 2 + 0.07));
    for (let k = 0; k < 3; k++) g.add(at(sphere(0.05, k % 2 ? m.fire : m.crop, 5, 4), x - 0.12 + k * 0.12, wy - 0.2, d / 2 + 0.09));
  }
  if (opts.door) g.add(at(rbox(0.6, 1.0, 0.1, 0.05, m.woodDark), 0, 0.95, d / 2 + 0.02), at(sphere(0.04, m.gold, 6, 4), 0.18, 0.95, d / 2 + 0.09));
  const roof = gable(d + 0.5, w + 0.6, roofH, opts.roof ?? m.roof);
  roof.rotation.y = HALF_PI;
  roof.position.y = 0.45 + h;
  g.add(roof);
  g.add(at(box(0.12, 0.12, w + 0.7, m.woodDark), 0, 0.45 + h + roofH, 0, 0, HALF_PI));
  // ridge roll and slope bands give roofs a hand-made texture from above
  const ridge = cyl(0.13, 0.13, w + 0.62, 8, opts.roof ?? m.roof);
  ridge.rotation.z = HALF_PI;
  ridge.position.y = 0.45 + h + roofH;
  g.add(ridge);
  const slope = Math.atan2(roofH, d / 2 + 0.25);
  for (const sgn of [-1, 1])
    for (const f of [0.33, 0.66]) {
      const band = box(w + 0.55, 0.05, 0.1, m.woodDark);
      band.position.set(0, 0.45 + h + roofH * (1 - f) + 0.03, sgn * (d / 2 + 0.25) * f);
      band.rotation.x = sgn * slope;
      g.add(band);
    }
  // darker eave underside band all round, and value banding across the shingle rows
  for (const z of [d / 2 + 0.2, -d / 2 - 0.2]) g.add(at(box(w + 0.55, 0.14, 0.24, m.woodDark), 0, 0.45 + h - 0.02, z));
  const tilt = Math.atan2(roofH, d / 2 + 0.25);
  const slopeLen = Math.hypot(roofH, d / 2 + 0.25);
  for (const sgn of [-1, 1])
    for (let r = 0; r < 4; r++) {
      const f = (r + 0.5) / 4;
      const band = box(w + 0.5, 0.03, slopeLen / 8, r % 2 ? m.woodDark : m.stoneDark);
      band.position.set(0, 0.45 + h + roofH * (1 - f) + 0.05, sgn * (d / 2 + 0.25) * f);
      band.rotation.x = sgn * tilt;
      (band.material as THREE.Material) = r % 2 ? m.woodDark : m.roof;
      band.scale.set(1, 1, 1);
      if (r % 2 === 0) continue;
      g.add(band);
    }
  // dormers break up long rooflines
  if (w >= 3 && !opts.noDormers) {
    const nD = w >= 4.5 ? 2 : 1;
    for (let i = 0; i < nD; i++) {
      const x = nD === 1 ? 0 : (i - 0.5) * w * 0.45;
      const dm = new THREE.Group();
      dm.add(at(box(0.6, 0.5, 0.5, m.plaster), 0, 0.25, 0), at(box(0.36, 0.3, 0.04, m.window), 0, 0.25, 0.26), at(box(0.66, 0.06, 0.56, m.woodDark), 0, 0.02, 0));
      const dr = gable(0.75, 0.6, 0.35, opts.roof ?? m.roof);
      dr.position.y = 0.5;
      dm.add(dr);
      dm.position.set(x, 0.45 + h + roofH * 0.38, (d / 2 + 0.25) * 0.55);
      g.add(dm);
    }
  }
  // eave boards and gable bargeboards
  for (const z of [d / 2 + 0.28, -d / 2 - 0.28]) g.add(at(box(w + 0.62, 0.08, 0.1, m.woodDark), 0, 0.45 + h + 0.04, z));
  for (const x of [w / 2 + 0.3, -w / 2 - 0.3])
    for (const sgn of [-1, 1]) {
      const len = Math.hypot(d / 2 + 0.25, roofH);
      g.add(at(box(0.08, len, 0.1, m.woodDark), x, 0.45 + h + roofH / 2, (sgn * (d / 2 + 0.25)) / 2, -sgn * Math.atan2(d / 2 + 0.25, roofH), 0, 0));
    }
  return g;
}

function stoneTower(m: Mats, r: number, h: number, top: 'cone' | 'crenel', roofMat?: THREE.Material) {
  const g = new THREE.Group();
  g.add(at(cyl(r, r * 1.1, h, 12, m.stone), 0, h / 2, 0));
  g.add(at(cyl(r * 1.12, r * 1.12, 0.12, 12, m.stoneDark), 0, h * 0.35, 0));
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    g.add(at(box(0.1, 0.3, 0.05, m.window), Math.sin(a) * r * 1.0, h * (0.5 + i * 0.12), Math.cos(a) * r * 1.0, 0, a));
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.5;
    g.add(at(box(0.06, 0.34, 0.06, m.black), Math.sin(a) * r * 1.02, h * 0.78, Math.cos(a) * r * 1.02, 0, a));
  }
  g.add(at(cyl(r * 1.13, r * 1.17, 0.18, 12, m.stoneDark), 0, 0.12, 0));
  for (let i = 0; i < 4; i++) {
    const a = Math.random() * Math.PI * 2;
    const c = mesh(cached('ivyBlob', () => new THREE.IcosahedronGeometry(1, 0)), mossMat);
    const rr = 0.2 + Math.random() * 0.2;
    c.scale.set(rr * 1.3, rr * (1 + Math.random()), rr * 0.7);
    c.position.set(Math.sin(a) * r * 1.08, 0.25, Math.cos(a) * r * 1.08);
    c.rotation.y = a;
    g.add(c);
  }
  if (top === 'cone') {
    g.add(at(cyl(r * 1.15, r * 1.15, 0.2, 12, m.stoneDark), 0, h, 0));
    g.add(at(cone(r * 1.3, r * 2.2, 12, roofMat ?? m.roof), 0, h + 0.1 + r * 1.1, 0));
    g.add(at(sphere(0.07, m.gold, 6, 5), 0, h + 0.15 + r * 2.2, 0));
  } else {
    g.add(at(cyl(r * 1.2, r * 1.15, 0.35, 12, m.stone), 0, h + 0.1, 0));
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      g.add(at(box(0.3, 0.32, 0.22, m.stone), Math.sin(a) * r * 1.08, h + 0.42, Math.cos(a) * r * 1.08, 0, a));
    }
  }
  return g;
}

function crenellatedWall(m: Mats, len: number, h: number, mat?: THREE.Material) {
  const g = new THREE.Group();
  g.add(at(box(len, h, 0.5, mat ?? m.stone), 0, h / 2, 0));
  const n = Math.floor(len / 0.5);
  for (let i = 0; i < n; i += 2) g.add(at(box(0.3, 0.3, 0.52, mat ?? m.stone), -len / 2 + 0.25 + i * 0.5, h + 0.15, 0));
  return g;
}

function palisade(m: Mats, len: number, h: number) {
  const g = new THREE.Group();
  const n = Math.max(2, Math.round(len / 0.28));
  for (let i = 0; i < n; i++) {
    const hh = h * (0.85 + ((i * 7919) % 13) / 60);
    g.add(at(cyl(0.13, 0.15, hh, 6, m.woodDark), -len / 2 + (i + 0.5) * (len / n), hh / 2, 0), at(cone(0.13, 0.3, 6, m.woodDark), -len / 2 + (i + 0.5) * (len / n), hh + 0.15, 0));
  }
  g.add(at(box(len, 0.1, 0.12, m.leather), 0, h * 0.35, 0.12), at(box(len, 0.16, 0.13, m.paint), 0, h * 0.7, 0.13));
  return g;
}

function bigHorns(m: Mats, s: number) {
  const g = new THREE.Group();
  for (const side of [-1, 1]) {
    const h = torus(0.7 * s, 0.13 * s, Math.PI * 0.95, m.bone, 7, 16);
    h.position.set(side * 0.55 * s, 0, 0);
    h.rotation.set(0, side > 0 ? 0 : Math.PI, side * 0.2);
    g.add(h);
    g.add(at(cone(0.13 * s, 0.4 * s, 7, m.bone), side * 1.25 * s, 0.05 * s, 0, 0, 0, -side * 2.8));
  }
  g.add(at(rbox(0.6 * s, 0.5 * s, 0.4 * s, 0.1 * s, m.bone), 0, 0, 0.05));
  g.add(at(box(0.12 * s, 0.12 * s, 0.05, m.black), 0.14 * s, 0.05 * s, 0.26 * s), at(box(0.12 * s, 0.12 * s, 0.05, m.black), -0.14 * s, 0.05 * s, 0.26 * s));
  return g;
}

function skull(m: Mats, s = 1) {
  return group(at(sphere(0.16 * s, m.bone, 8, 6), 0, 0, 0), at(box(0.18 * s, 0.1 * s, 0.14 * s, m.bone), 0, -0.1 * s, 0.05 * s), at(box(0.05 * s, 0.05 * s, 0.02, m.black), 0.05 * s, 0, 0.15 * s), at(box(0.05 * s, 0.05 * s, 0.02, m.black), -0.05 * s, 0, 0.15 * s));
}

function brazier(m: Mats, h = 1.0) {
  const fire = marker(0, h + 0.25, 0);
  const g = group(at(cyl(0.06, 0.1, h, 6, m.iron), 0, h / 2, 0), at(cyl(0.32, 0.16, 0.25, 8, m.iron), 0, h + 0.05, 0), at(ico(0.22, m.fire), 0, h + 0.2, 0), fire);
  g.userData.fire = fire;
  return g;
}

function longhouse(m: Mats, w: number, d: number, h: number) {
  const g = new THREE.Group();
  g.add(at(box(w, 0.3, d, m.stoneDark), 0, 0.15, 0));
  // log walls
  const logs = Math.round(h / 0.26);
  for (let i = 0; i < logs; i++) {
    const y = 0.3 + 0.13 + i * 0.26;
    for (const z of [d / 2 - 0.13, -d / 2 + 0.13]) g.add(at(cyl(0.14, 0.14, w + 0.2, 7, m.woodDark), 0, y, z, 0, 0, HALF_PI));
    for (const x of [w / 2 - 0.13, -w / 2 + 0.13]) g.add(at(cyl(0.14, 0.14, d + 0.2, 7, m.wood), x, y + 0.13, 0, HALF_PI));
  }
  const roof = mesh(cached(`hroof${w},${d}`, () => new THREE.CylinderGeometry(d / 2 + 0.4, d / 2 + 0.4, w + 0.5, 14, 1, false, -HALF_PI, Math.PI).rotateZ(HALF_PI)), m.hide);
  roof.scale.set(1, 0.75, 1);
  roof.position.y = 0.3 + h;
  g.add(roof);
  for (let i = 0; i < 4; i++) g.add(at(cyl(0.05, 0.05, d + 1.0, 5, m.woodDark), -w / 2 + 0.3 + (i / 3) * (w - 0.6), 0.3 + h + 0.1, 0, HALF_PI, 0, 0));
  // painted team-colour bands across the hide roof
  for (const x of [-w * 0.3, w * 0.3]) {
    const band = mesh(cached(`hband${d}`, () => new THREE.CylinderGeometry(d / 2 + 0.43, d / 2 + 0.43, 0.35, 14, 1, true, -HALF_PI, Math.PI).rotateZ(HALF_PI)), m.paint);
    band.scale.set(1, 0.76, 1);
    band.position.set(x, 0.3 + h, 0);
    g.add(band);
  }
  g.add(at(rbox(0.9, 1.2, 0.15, 0.08, m.black), 0, 0.9, d / 2 + 0.05));
  // carved door posts with skulls and a hide drape
  for (const sx of [-0.62, 0.62]) {
    g.add(at(cyl(0.11, 0.13, 1.8, 6, m.wood), sx, 1.0, d / 2 + 0.14), at(sphere(0.12, m.bone, 7, 5), sx, 1.98, d / 2 + 0.16));
    g.add(at(box(0.04, 0.04, 0.02, m.black), sx + 0.04, 1.99, d / 2 + 0.27), at(box(0.04, 0.04, 0.02, m.black), sx - 0.04, 1.99, d / 2 + 0.27));
  }
  g.add(at(box(1.4, 0.12, 0.08, m.woodDark), 0, 1.75, d / 2 + 0.16), at(box(0.7, 0.5, 0.03, m.hide), -0.3, 1.35, d / 2 + 0.14, 0, 0, 0.1));
  return g;
}

function tent(m: Mats, r: number, h: number) {
  const g = group(at(cone(r, h, 9, m.hide), 0, h / 2, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    g.add(at(cyl(0.03, 0.03, 0.8, 4, m.woodDark), Math.sin(a) * 0.12, h + 0.2, Math.cos(a) * 0.12, Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3));
  }
  g.add(at(box(0.5, 0.7, 0.05, m.black), 0, 0.35, r * 0.62, -0.45));
  g.add(at(cyl(r * 0.92, r * 0.98, 0.15, 9, m.cloth, true), 0, h * 0.25, 0), at(cyl(r * 0.55, r * 0.6, 0.12, 9, m.cloth, true), 0, h * 0.55, 0));
  g.add(at(cone(0.06, 0.5, 4, m.bone), 0.14, h + 0.45, 0, 0, 0, -0.4), at(cone(0.06, 0.5, 4, m.bone), -0.14, h + 0.45, 0, 0, 0, 0.4));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    g.add(at(cyl(0.04, 0.05, 0.4, 4, m.woodDark), Math.sin(a) * r * 1.05, 0.15, Math.cos(a) * r * 1.05, Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5));
  }
  return g;
}

function fence(m: Mats, len: number, horn: boolean) {
  const g = new THREE.Group();
  const n = Math.max(2, Math.round(len / 0.6));
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + (i / n) * len;
    g.add(at(cyl(0.05, 0.05, 0.6, 5, m.wood), x, 0.3, 0));
    if (horn) g.add(at(cone(0.05, 0.15, 5, m.wood), x, 0.67, 0));
  }
  g.add(at(box(len, 0.05, 0.05, m.wood), 0, 0.42, 0), at(box(len, 0.05, 0.05, m.wood), 0, 0.22, 0));
  return g;
}

function logPile(m: Mats, n: number) {
  const g = new THREE.Group();
  let k = 0;
  for (let row = 0; k < n; row++)
    for (let i = 0; i < 4 - row && k < n; i++, k++) g.add(at(cyl(0.17, 0.17, 1.4, 8, m.wood), (i - (3 - row) / 2) * 0.35, 0.17 + row * 0.3, 0, HALF_PI));
  return g;
}

const cropMats = new Map<number, THREE.Material>();
function cropMat(color: number) {
  let mm = cropMats.get(color);
  if (!mm) {
    mm = patchFog(new THREE.MeshStandardMaterial({ color, roughness: 0.9 }), undefined, 'p');
    cropMats.set(color, mm);
  }
  return mm;
}
function crops(m: Mats, w: number, d: number) {
  const g = new THREE.Group();
  g.add(at(box(w, 0.06, d, m.leather), 0, 0.03, 0));
  const kinds = [0xc9a83a, 0xd8b84a, 0x6f8f2e, 0x4f7a34, 0xa88a3a];
  const crop = cropMat(kinds[Math.floor(Math.random() * kinds.length)]);
  const rows = Math.round(w / 0.4);
  const tall = 0.22 + Math.random() * 0.2;
  const per = Math.round(d / 0.28);
  for (let i = 0; i < rows; i++) {
    const x = -w / 2 + (i + 0.5) * (w / rows);
    g.add(at(box(0.08, 0.03, d * 0.94, m.black), x + w / rows / 2, 0.065, 0));
    for (let j = 0; j < per; j++) {
      const hgt = tall * (0.8 + Math.random() * 0.4);
      g.add(at(cone(0.09, hgt, 5, crop), x + (Math.random() - 0.5) * 0.06, 0.06 + hgt / 2, -d / 2 + (j + 0.5) * (d / per)));
    }
  }
  return g;
}

// ---------------------------------------------------------------------------
// Crown buildings

const crown: Partial<Record<BuildingKey, Builder>> = {
  hall: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 8, m.stone);
    const house = timberHouse(m, 5.6, 3.8, 2.2, 2.0, { door: true, windows: 4 });
    house.position.set(-0.3, 0.15, -0.4);
    g.add(house);
    const tower = new THREE.Group();
    add(tower, at(box(1.6, 4.6, 1.6, m.stone), 0, 2.3, 0), at(box(1.75, 0.18, 1.75, m.stoneDark), 0, 3.6, 0), at(box(0.4, 0.6, 0.05, m.window), 0, 4.0, 0.81), at(pyramid(2.2, 2.0, m.roof), 0, 4.6, 0), at(sphere(0.1, m.gold, 6, 5), 0, 6.65, 0));
    add(tower, at(torus(0.25, 0.06, Math.PI * 2, m.gold, 5, 12), 0, 4.0, 0.84));
    tower.position.set(2.5, 0.15, 1.6);
    g.add(tower);
    g.add(at(box(0.5, 1.4, 0.5, m.stone), -2.2, 3.7, -1.2));
    g.add(at(banner(m, 2.6), -3.4, 0.15, 3.2), at(banner(m, 2.6), 1.0, 0.15, 3.3));
    g.add(at(box(1.4, 0.5, 0.8, m.wood), -1.2, 0.4, 2.9));
    return { body: g, height: 6.6, emitters: [{ obj: marker(-2.2, 4.5, -1.2), kind: 'smoke' }] };
  },
  keep: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 8, m.stone);
    const main = group(at(box(5.0, 3.4, 3.6, m.stone), 0, 1.7, 0), at(box(5.2, 0.2, 3.8, m.stoneDark), 0, 3.4, 0));
    for (let i = 0; i < 9; i++) main.add(at(box(0.32, 0.35, 0.32, m.stone), -2.4 + i * 0.6, 3.67, 1.75), at(box(0.32, 0.35, 0.32, m.stone), -2.4 + i * 0.6, 3.67, -1.75));
    for (let i = 0; i < 4; i++) main.add(at(box(0.3, 0.55, 0.05, m.window), -1.8 + i * 1.2, 2.3, 1.81));
    main.add(at(rbox(1.0, 1.5, 0.15, 0.1, m.woodDark), 0, 0.85, 1.82), at(box(1.4, 0.15, 0.2, m.stoneDark), 0, 1.65, 1.85));
    const roof = gable(3.2, 4.6, 1.5, m.roof);
    roof.rotation.y = HALF_PI;
    roof.position.y = 3.4;
    main.add(roof);
    main.add(ivy(4.8, 1.82, 0, 9), ivy(4.8, -1.82, 0, 6));
    main.add(at(roundShield(0.35, m.paint, m.gold), 1.2, 2.5, 1.84), at(roundShield(0.35, m.paint, m.gold), -1.2, 2.5, 1.84));
    main.position.set(0, 0.15, -0.5);
    g.add(main);
    for (const x of [-2.8, 2.8]) {
      const t = stoneTower(m, 0.85, 4.4, 'cone');
      t.position.set(x, 0.15, 1.8);
      g.add(t);
    }
    g.add(at(banner(m, 3.0), 0, 3.6, -0.5));
    return { body: g, height: 7.2 };
  },
  castle: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 8, m.stone);
    const keep = group(at(box(3.6, 5.2, 3.2, m.stone), 0, 2.6, 0), at(box(3.8, 0.2, 3.4, m.stoneDark), 0, 5.2, 0));
    for (let i = 0; i < 6; i++)
      for (const z of [1.6, -1.6]) keep.add(at(box(0.36, 0.4, 0.36, m.stone), -1.6 + i * 0.64, 5.5, z));
    for (let i = 0; i < 3; i++) keep.add(at(box(0.3, 0.6, 0.05, m.window), -1.0 + i, 3.6, 1.61));
    keep.add(at(pyramid(3.2, 2.0, m.roof), 0, 5.3, 0), at(banner(m, 2.4), 0, 7.2, 0));
    keep.add(ivy(3.4, 1.62, 0, 8));
    keep.position.set(0, 0.15, -0.6);
    g.add(keep);
    for (const [x, z] of [
      [-3.1, -3.1],
      [3.1, -3.1],
      [-3.1, 3.1],
      [3.1, 3.1],
    ]) {
      const t = stoneTower(m, 0.85, z > 0 ? 4.0 : 5.0, 'cone');
      t.position.set(x, 0.15, z);
      g.add(t);
    }
    for (const [x, z, ry, len] of [
      [0, 3.1, 0, 4.6],
      [-3.1, 0, HALF_PI, 4.6],
      [3.1, 0, HALF_PI, 4.6],
    ] as const) {
      const w = crenellatedWall(m, len, 2.2);
      w.position.set(x, 0.15, z);
      w.rotation.y = ry;
      g.add(w);
    }
    g.add(at(rbox(1.4, 1.8, 0.3, 0.2, m.black), 0, 1.05, 3.3), at(box(1.6, 0.2, 0.4, m.gold), 0, 2.0, 3.35));
    g.add(at(banner(m, 1.4), -0.9, 2.3, 3.3), at(banner(m, 1.4), 0.9, 2.3, 3.3));
    return { body: g, height: 7.6 };
  },
  farm: (m) => {
    const g = new THREE.Group();
    g.add(at(box(3.3, 0.4, 3.3, m.earth), 0, -0.17, 0));
    const thatch = patchFog(m.thatch.clone(), undefined, 'tex');
    thatch.color.offsetHSL((Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.12);
    const house = timberHouse(m, 1.7, 1.4, 1.0, 1.0, { door: true, windows: 1, roof: thatch });
    house.position.set(-0.85, 0, -0.9);
    house.rotation.y = HALF_PI;
    g.add(house);
    const field = crops(m, 2.0, 1.8);
    field.position.set(0.8, 0.1, 0.7);
    g.add(field);
    const f1 = fence(m, 3.6, false);
    f1.position.set(0, 0, 1.8);
    const f2 = fence(m, 3.4, false);
    f2.position.set(1.8, 0, 0);
    f2.rotation.y = HALF_PI;
    g.add(f1, f2);
    for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) g.add(at(cyl(0.3, 0.3, 0.5, 10, m.hay), 0.4 + Math.random() * 1.1, 0.25, -1.4 + Math.random() * 0.6, HALF_PI * Math.round(Math.random()), Math.random() * 3));
    if (Math.random() < 0.6) g.add(at(barrel(m), -1.6, 0, 1.3));
    return { body: g, height: 2.6 };
  },
  barracks: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stone);
    const house = timberHouse(m, 4.6, 2.6, 1.9, 1.6, { door: true, windows: 4 });
    house.position.set(0, 0.15, -0.9);
    g.add(house);
    const sign = roundShield(0.45, m.paint, m.gold);
    sign.position.set(0, 2.25, 0.46);
    g.add(sign);
    for (const s of [-1, 1]) g.add(at(box(0.08, 1.2, 0.02, m.steel), s * 0.2, 2.25, 0.52, 0, 0, s * 0.7));
    // training dummy and rack
    g.add(at(cyl(0.06, 0.06, 1.4, 5, m.wood), 1.8, 0.85, 1.9), at(cyl(0.22, 0.2, 0.6, 8, m.hay), 1.8, 1.25, 1.9), at(box(0.8, 0.08, 0.08, m.wood), 1.8, 1.25, 1.9));
    g.add(at(box(1.4, 0.1, 0.12, m.wood), -1.6, 1.0, 1.9));
    for (let i = 0; i < 4; i++) g.add(at(cyl(0.02, 0.02, 1.7, 4, m.woodDark), -2.1 + i * 0.32, 0.95, 1.85, 0.1), at(box(0.1, 0.18, 0.02, m.steel), -2.1 + i * 0.32, 1.8, 1.95));
    g.add(at(banner(m, 2.8), -2.6, 0.15, 0.6), at(banner(m, 2.8), 2.6, 0.15, 0.6));
    return { body: g, height: 4.2 };
  },
  mill: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    const house = timberHouse(m, 2.4, 2.2, 1.6, 1.3, { door: true, windows: 1 });
    house.position.set(-1.5, 0.15, -1.2);
    g.add(house);
    // open shed
    for (const [x, z] of [
      [0.3, -1.5],
      [2.6, -1.5],
      [0.3, 0.6],
      [2.6, 0.6],
    ])
      g.add(at(cyl(0.1, 0.1, 2.0, 6, m.woodDark), x, 1.15, z));
    const roof = gable(2.8, 2.6, 1.0, m.roof);
    roof.position.set(1.45, 2.15, -0.45);
    g.add(roof);
    const saw = group(at(cyl(0.65, 0.65, 0.03, 20, m.steel), 0, 0, 0, HALF_PI), at(cyl(0.1, 0.1, 0.2, 8, m.iron), 0, 0, 0, HALF_PI));
    dyn(saw);
    saw.position.set(1.45, 0.95, -0.45);
    saw.rotation.y = HALF_PI;
    g.add(saw, at(box(2.2, 0.3, 0.5, m.wood), 1.45, 0.45, -0.45));
    const pile = logPile(m, 9);
    pile.position.set(-1.0, 0.15, 1.6);
    g.add(pile);
    for (let i = 0; i < 5; i++) g.add(at(box(1.6, 0.08, 0.3, m.wood), 1.5, 0.2 + i * 0.09, 1.8));
    return { body: g, height: 3.6, tick: (dt, a) => a.active && (saw.rotation.x += dt * 12) };
  },
  smith: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stone);
    const house = group(at(box(3.6, 2.0, 2.6, m.stone), 0, 1.0, 0));
    const roof = gable(2.9, 3.9, 1.3, m.roof);
    roof.rotation.y = HALF_PI;
    roof.position.y = 2.0;
    house.add(roof, at(box(0.9, 4.4, 0.9, m.stoneDark), 1.2, 2.2, -0.6), at(box(1.0, 0.2, 1.0, m.stone), 1.2, 4.4, -0.6));
    house.add(at(rbox(1.3, 1.0, 0.1, 0.1, m.black), -0.6, 0.68, 1.31), at(rbox(1.0, 0.45, 0.06, 0.08, m.ember), -0.6, 0.45, 1.35), at(box(1.5, 0.15, 0.2, m.stoneDark), -0.6, 1.2, 1.35));
    house.position.set(-0.4, 0.15, -0.7);
    g.add(house);
    // awning & anvil
    for (let i = 0; i < 6; i++) g.add(at(box(0.34, 0.08, 1.4, i % 2 ? m.canvas : m.cloth), 0.75 + i * 0.34, 1.9, 1.4, 0.25));
    g.add(at(cyl(0.05, 0.05, 1.8, 4, m.woodDark), 2.5, 0.95, 2.0), at(cyl(0.05, 0.05, 1.8, 4, m.woodDark), 0.7, 0.95, 2.0));
    
    g.add(at(box(0.5, 0.25, 0.25, m.iron), 1.6, 0.75, 1.3), at(box(0.25, 0.4, 0.2, m.iron), 1.6, 0.4, 1.3), at(cyl(0.28, 0.28, 0.4, 10, m.wood), 0.9, 0.35, 1.0));
    house.add(at(box(1.05, 0.15, 1.05, m.stoneDark), 1.2, 4.5, -0.6), at(box(1.15, 0.08, 1.15, m.black), 1.2, 4.6, -0.6));
    const sridge = cyl(0.11, 0.11, 3.9, 8, m.roof);
    sridge.rotation.z = HALF_PI;
    sridge.position.y = 3.3;
    house.add(sridge);
    const sign = group(at(box(0.04, 0.04, 0.8, m.iron), 0, 0, 0.4), at(box(0.5, 0.36, 0.05, m.wood), 0, -0.25, 0.75), at(box(0.3, 0.08, 0.06, m.iron), 0, -0.2, 0.78), at(box(0.12, 0.12, 0.06, m.iron), 0, -0.3, 0.78));
    sign.position.set(-1.7, 1.7, 0.6);
    g.add(sign, at(banner(m, 2.4), -2.4, 0.15, 2.0));
    const rack = group(at(box(1.0, 0.08, 0.08, m.wood), 0, 0.9, 0), at(box(1.0, 0.08, 0.08, m.wood), 0, 0.4, 0));
    for (let i = 0; i < 4; i++) rack.add(at(box(0.05, 0.9, 0.02, m.steel), -0.35 + i * 0.23, 0.75, 0.05));
    rack.position.set(2.3, 0.15, 0.4);
    rack.rotation.y = -HALF_PI;
    g.add(rack);
    const fire = marker(-1.0, 0.9, 1.3);
    g.add(fire);
    return { body: g, height: 4.6, emitters: [{ obj: marker(0.8, 4.8, -1.3), kind: 'smoke' }, { obj: fire, kind: 'fire' }] };
  },
  stables: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    const barn = group(at(box(3.8, 1.8, 2.4, m.wood), 0, 0.9, 0));
    for (let i = 0; i < 5; i++) barn.add(at(box(0.08, 1.8, 0.05, m.woodDark), -1.8 + i * 0.9, 0.9, 1.21));
    barn.add(at(box(1.0, 1.3, 0.05, m.woodDark), 0, 0.65, 1.23), at(box(0.06, 1.3, 0.06, m.wood), 0, 0.65, 1.26, 0, 0, 0.65), at(box(0.06, 1.3, 0.06, m.wood), 0, 0.65, 1.26, 0, 0, -0.65));
    const roof = gable(2.8, 4.1, 1.4, m.roof);
    roof.rotation.y = HALF_PI;
    roof.position.y = 1.8;
    barn.add(roof, at(box(0.6, 0.4, 0.05, m.black), 0, 2.4, 1.0));
    const bridge = cyl(0.11, 0.11, 4.2, 8, m.roof);
    bridge.rotation.z = HALF_PI;
    bridge.position.y = 3.2;
    barn.add(bridge, at(cyl(0.02, 0.02, 0.9, 4, m.iron), 0, 3.6, 0), at(box(0.5, 0.06, 0.02, m.iron), 0.12, 3.9, 0), at(cone(0.06, 0.2, 4, m.iron), 0.38, 3.9, 0, 0, 0, -HALF_PI));
    for (const x of [-1.9, 1.9]) barn.add(at(box(0.12, 1.8, 0.12, m.woodDark), x, 0.9, 1.22));
    barn.add(at(box(3.9, 0.1, 0.1, m.woodDark), 0, 1.8, 1.24), at(banner(m, 1.4, 0.4), 1.5, 1.8, 1.3));
    barn.position.set(0, 0.15, -1.1);
    g.add(barn);
    const f = fence(m, 5.0, false);
    f.position.set(0, 0.15, 2.6);
    g.add(f, at(cyl(0.35, 0.35, 0.6, 10, m.hay), -2.0, 0.45, 1.3), at(cyl(0.35, 0.35, 0.6, 10, m.hay), -1.3, 0.45, 1.6), at(box(1.2, 0.3, 0.4, m.wood), 1.6, 0.3, 1.5), at(box(1.0, 0.04, 0.3, m.window), 1.6, 0.46, 1.5));
    // a saddled horse waiting by the trough
    const horse = group(at(box(0.5, 0.45, 1.1, m.horse), 0, 0.85, 0), at(box(0.22, 0.5, 0.25, m.horse), 0, 1.2, 0.55, -0.5), at(box(0.2, 0.2, 0.4, m.horse), 0, 1.4, 0.8), at(box(0.52, 0.12, 0.5, m.cloth), 0, 1.1, -0.05));
    for (const [x, z] of [[-0.18, 0.4], [0.18, 0.4], [-0.18, -0.4], [0.18, -0.4]]) horse.add(at(box(0.1, 0.6, 0.1, m.horse), x, 0.3, z));
    horse.position.set(0.4, 0.15, 1.9);
    horse.rotation.y = 1.2;
    g.add(horse);
    return { body: g, height: 3.4 };
  },
  arcane: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stone);
    const t = stoneTower(m, 1.05, 5.2, 'cone', m.paint);
    t.position.set(0.3, 0.15, -0.4);
    g.add(t);
    g.add(at(torus(1.25, 0.08, Math.PI * 2, m.gold, 5, 24), 0.3, 3.6, -0.4, HALF_PI));
    const annex = timberHouse(m, 1.8, 1.6, 1.2, 1.0, { door: true, windows: 1, roof: m.paint });
    annex.position.set(-1.6, 0.15, 1.0);
    g.add(annex);
    const orb = group(ico(0.4, m.magic, 1), at(torus(0.65, 0.03, Math.PI * 2, m.gold, 4, 24), 0, 0, 0, 0.5), at(torus(0.75, 0.03, Math.PI * 2, m.gold, 4, 24), 0, 0, 0, -0.8, 0.6));
    dyn(orb);
    orb.position.set(0.3, 8.6, -0.4);
    g.add(orb);
    return { body: g, height: 9, emitters: [{ obj: orb, kind: 'magic' }], tick: (dt, a) => {
      orb.rotation.y += dt * 0.8;
      orb.children[1].rotation.x += dt * 1.3;
      orb.children[2].rotation.z += dt * 1.1;
      orb.position.y = 8.6 + Math.sin(a.time * 1.5) * 0.15;
    } };
  },
  aviary: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stone);
    const t = stoneTower(m, 1.1, 5.0, 'crenel');
    t.position.set(0, 0.15, -0.3);
    g.add(t);
    const nest = group(at(torus(1.0, 0.35, Math.PI * 2, m.hay, 6, 16), 0, 0, 0, HALF_PI), at(sphere(0.25, m.white, 8, 6), 0.2, 0.1, 0.1), at(sphere(0.22, m.white, 8, 6), -0.25, 0.1, -0.1));
    nest.position.set(0, 5.75, -0.3);
    g.add(nest, at(cyl(0.05, 0.05, 2.4, 5, m.woodDark), 1.6, 5.4, -0.3, 0, 0, HALF_PI));
    g.add(at(banner(m, 2.2), -2.3, 0.15, 1.8), at(cyl(0.6, 0.7, 0.6, 10, m.hay), 1.8, 0.45, 1.8));
    return { body: g, height: 6.6 };
  },
  shipyard: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    const house = timberHouse(m, 2.6, 2.0, 1.5, 1.2, { door: true, windows: 2 });
    house.position.set(-1.4, 0.15, -1.6);
    g.add(house);
    // pier towards +z (water side)
    g.add(at(box(2.2, 0.12, 4.6, m.wood), 1.2, 0.25, 1.0));
    for (let i = 0; i < 5; i++) for (const x of [0.2, 2.2]) g.add(at(cyl(0.1, 0.1, 2.0, 6, m.woodDark), x, -0.6, -0.8 + i * 1.0));
    // ship ribs on slipway
    for (let i = 0; i < 5; i++) {
      const rib = torus(0.75, 0.05, Math.PI, m.wood, 4, 10);
      rib.rotation.set(0, 0, Math.PI);
      rib.position.set(-1.3, 1.0, 0.0 + i * 0.5);
      g.add(rib);
    }
    g.add(at(box(0.12, 0.12, 2.6, m.woodDark), -1.3, 0.28, 1.0));
    const crane = group(at(box(0.18, 3.2, 0.18, m.woodDark), 0, 1.6, 0), at(box(0.14, 0.14, 2.2, m.woodDark), 0, 3.1, 0.9, -0.2), at(cyl(0.01, 0.01, 1.5, 3, m.black), 0, 2.5, 1.9));
    dyn(crane);
    crane.position.set(2.3, 0.15, -1.6);
    g.add(crane, at(banner(m, 2.2), 2.4, 0.3, 3.1));
    for (let i = 0; i < 3; i++) g.add(at(cyl(0.22, 0.22, 0.5, 10, m.wood), -2.3 + i * 0.5, 0.4, 0.4));
    return { body: g, height: 4, tick: (_dt, a) => (crane.rotation.y = Math.sin(a.time * 0.3) * 0.6) };
  },
  oilrig: (m) => {
    const g = new THREE.Group();
    for (const [x, z] of [
      [-2.2, -2.2],
      [2.2, -2.2],
      [-2.2, 2.2],
      [2.2, 2.2],
    ])
      g.add(at(cyl(0.18, 0.22, 3.0, 7, m.woodDark), x, -1.0, z));
    g.add(at(box(5.2, 0.25, 5.2, m.wood), 0, 0.6, 0));
    const der = group();
    for (const [x, z] of [
      [-0.7, -0.7],
      [0.7, -0.7],
      [-0.7, 0.7],
      [0.7, 0.7],
    ])
      der.add(at(box(0.12, 4.2, 0.12, m.iron), x * 0.75, 2.1, z * 0.75, z * 0.08, 0, -x * 0.08));
    for (let i = 1; i < 5; i++) der.add(at(box(1.2 - i * 0.12, 0.06, 0.06, m.iron), 0, i * 0.85, 0.55 - i * 0.05), at(box(1.2 - i * 0.12, 0.06, 0.06, m.iron), 0, i * 0.85, -0.55 + i * 0.05));
    der.position.set(-1.0, 0.7, -0.8);
    g.add(der);
    const beam = group(at(box(0.15, 0.15, 2.4, m.iron), 0, 0, 0), at(box(0.3, 0.5, 0.3, m.iron), 0, -0.2, 1.2));
    dyn(beam);
    beam.position.set(1.0, 2.1, 0.6);
    g.add(beam, at(box(0.3, 1.4, 0.3, m.iron), 1.0, 1.4, 0.6));
    for (let i = 0; i < 4; i++) g.add(at(cyl(0.25, 0.25, 0.55, 10, m.iron), 1.6 - (i % 2) * 0.55, 1.0, -1.4 - Math.floor(i / 2) * 0.55));
    g.add(at(banner(m, 2.0), -2.2, 0.7, 2.2));
    return { body: g, height: 5, tick: (_dt, a) => a.active && (beam.rotation.x = Math.sin(a.time * 2.5) * 0.3) };
  },
  tower: (m) => {
    const g = new THREE.Group();
    for (const [x, z] of [
      [-0.8, -0.8],
      [0.8, -0.8],
      [-0.8, 0.8],
      [0.8, 0.8],
    ])
      g.add(at(cyl(0.1, 0.12, 3.4, 6, m.woodDark), x, 1.7, z, z * 0.06, 0, -x * 0.06));
    g.add(at(box(2.0, 0.15, 2.0, m.wood), 0, 3.3, 0), at(box(2.0, 0.6, 0.06, m.wood), 0, 3.65, 1.0), at(box(2.0, 0.6, 0.06, m.wood), 0, 3.65, -1.0), at(box(0.06, 0.6, 2.0, m.wood), 1.0, 3.65, 0), at(box(0.06, 0.6, 2.0, m.wood), -1.0, 3.65, 0));
    g.add(at(pyramid(2.4, 1.0, m.roof), 0, 4.4, 0));
    for (const [x, z] of [
      [-0.9, -0.9],
      [0.9, -0.9],
      [-0.9, 0.9],
      [0.9, 0.9],
    ])
      g.add(at(cyl(0.04, 0.04, 1.0, 4, m.woodDark), x, 3.9, z));
    g.add(at(box(1.4, 0.06, 0.06, m.wood), 0, 1.3, 0.85, 0, 0, 0.6), at(box(1.4, 0.06, 0.06, m.wood), 0, 1.3, -0.85, 0, 0, -0.6));
    return { body: g, height: 5.4 };
  },
  guardtower: (m) => {
    const g = new THREE.Group();
    const t = stoneTower(m, 1.0, 4.4, 'crenel');
    g.add(t, at(banner(m, 1.6), 0.6, 4.6, 0));
    return { body: g, height: 5.4 };
  },
  cannontower: (m) => {
    const g = new THREE.Group();
    const t = stoneTower(m, 1.15, 3.2, 'crenel');
    g.add(t);
    const gun = group(at(cyl(0.18, 0.24, 1.4, 10, m.iron), 0, 0, 0.5, HALF_PI), at(box(0.6, 0.35, 0.7, m.woodDark), 0, -0.2, 0));
    gun.position.set(0, 3.65, 0);
    gun.name = 'turret';
    dyn(gun);
    g.add(gun);
    return { body: g, height: 4.4 };
  },
};

// ---------------------------------------------------------------------------
// Horn buildings

const horn: Partial<Record<BuildingKey, Builder>> = {
  hall: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 8, m.stoneDark);
    const lh = longhouse(m, 5.6, 3.6, 1.8);
    lh.position.set(0, 0.15, -0.6);
    g.add(lh);
    const horns = bigHorns(m, 1.4);
    horns.position.set(0, 3.4, 1.3);
    g.add(horns);
    const b1 = brazier(m),
      b2 = brazier(m);
    b1.position.set(-1.2, 0.15, 2.2);
    b2.position.set(1.2, 0.15, 2.2);
    g.add(b1, b2);
    for (const x of [-3.3, 3.3]) {
      const p = palisade(m, 3.0, 1.6);
      p.position.set(x, 0.15, 1.6);
      p.rotation.y = HALF_PI;
      g.add(p);
    }
    const totem = group(at(cyl(0.22, 0.25, 2.6, 7, m.wood), 0, 1.3, 0), at(skull(m, 1.2), 0, 2.7, 0.05));
    totem.position.set(-2.8, 0.15, 3.1);
    g.add(totem, at(banner(m, 2.8), 2.9, 0.15, 3.1));
    // tusks along the roof ridge and stakes along the eaves
    for (let i = 0; i < 5; i++) {
      const x = -2.2 + i * 1.1;
      g.add(at(cone(0.09, 0.7, 5, m.bone), x, 4.05, -0.2, -0.35), at(cone(0.09, 0.7, 5, m.bone), x, 4.05, -1.0, 0.35));
      g.add(at(cone(0.07, 0.6, 4, m.woodDark), x, 2.0, 1.5, 0.9), at(cone(0.07, 0.6, 4, m.woodDark), x, 2.0, -2.7, -0.9));
    }
    return { body: g, height: 5, emitters: [{ obj: b1.userData.fire, kind: 'fire' }, { obj: b2.userData.fire, kind: 'fire' }] };
  },
  keep: (m) => {
    const r = horn.hall!(m);
    const g = r.body;
    for (const [x, z, ry] of [
      [0, -3.6, 0],
      [-3.6, -0.5, HALF_PI],
      [3.6, -0.5, HALF_PI],
    ] as const) {
      const p = palisade(m, 7.0, 2.2);
      p.position.set(x, 0.15, z);
      p.rotation.y = ry;
      g.add(p);
    }
    for (const x of [-3.2, 3.2]) {
      const tw = group(at(cyl(0.12, 0.12, 3.6, 5, m.woodDark), -0.5, 1.8, -0.5), at(cyl(0.12, 0.12, 3.6, 5, m.woodDark), 0.5, 1.8, -0.5), at(cyl(0.12, 0.12, 3.6, 5, m.woodDark), -0.5, 1.8, 0.5), at(cyl(0.12, 0.12, 3.6, 5, m.woodDark), 0.5, 1.8, 0.5), at(box(1.4, 0.15, 1.4, m.wood), 0, 3.5, 0), at(cone(1.1, 1.2, 4, m.hide), 0, 4.2, 0, 0, Math.PI / 4));
      tw.position.set(x, 0.15, -3.0);
      g.add(tw);
    }
    for (let i = 0; i < 6; i++) g.add(at(cone(0.08, 0.7, 5, m.bone), -2.5 + i, 3.4, 0.9, 0.4));
    return { ...r, height: 5.6 };
  },
  castle: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 8, m.stoneDark);
    const core = group(at(box(5.0, 3.2, 3.8, m.stoneDark), 0, 1.6, 0), at(box(5.2, 0.3, 4.0, m.iron), 0, 3.2, 0));
    for (let i = 0; i < 8; i++) core.add(at(cone(0.12, 0.8, 5, m.iron), -2.3 + i * 0.66, 3.7, 1.9), at(cone(0.12, 0.8, 5, m.iron), -2.3 + i * 0.66, 3.7, -1.9));
    const roof = mesh(cached('croof', () => new THREE.CylinderGeometry(2.3, 2.3, 5.4, 14, 1, false, -HALF_PI, Math.PI).rotateZ(HALF_PI)), m.hide);
    roof.position.y = 3.35;
    roof.scale.y = 0.6;
    core.add(roof, at(rbox(1.4, 1.8, 0.2, 0.2, m.black), 0, 0.9, 1.92));
    core.position.set(0, 0.15, -0.6);
    g.add(core);
    const horns = bigHorns(m, 1.6);
    horns.position.set(0, 3.9, 1.5);
    g.add(horns);
    const sk = skull(m, 2.2);
    sk.position.set(0, 2.3, 1.45);
    g.add(sk);
    for (const [x, z] of [
      [-3.1, -3.0],
      [3.1, -3.0],
      [-3.1, 2.8],
      [3.1, 2.8],
    ]) {
      const t = group(at(cyl(0.8, 1.0, 4.2, 8, m.stoneDark), 0, 2.1, 0), at(cone(1.1, 1.6, 8, m.hide), 0, 5.0, 0));
      for (let i = 0; i < 6; i++) t.add(at(cone(0.06, 0.5, 4, m.bone), Math.sin(i) * 1.0, 4.4, Math.cos(i) * 1.0, Math.cos(i) * 1.1, 0, -Math.sin(i) * 1.1));
      t.position.set(x, 0.15, z);
      g.add(t);
    }
    const b1 = brazier(m, 1.3),
      b2 = brazier(m, 1.3);
    b1.position.set(-1.6, 0.15, 2.6);
    b2.position.set(1.6, 0.15, 2.6);
    g.add(b1, b2, at(banner(m, 3.0), 0, 3.5, -1.6));
    return { body: g, height: 6.5, emitters: [{ obj: b1.userData.fire, kind: 'fire' }, { obj: b2.userData.fire, kind: 'fire' }] };
  },
  farm: (m) => {
    const g = new THREE.Group();
    g.add(at(box(3.3, 0.4, 3.3, m.earth), 0, -0.17, 0));
    const thatchH = patchFog(m.thatch.clone(), undefined, 'tex');
    thatchH.color.offsetHSL((Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.15);
    const hut = group(at(cyl(0.75, 0.8, 0.9, 10, m.wood), 0, 0.45, 0), at(cone(1.05, 1.1 + Math.random() * 0.3, 10, thatchH), 0, 1.45, 0), at(box(0.4, 0.6, 0.05, m.black), 0, 0.35, 0.78), at(skull(m, 0.6), 0, 0.85, 0.82), at(cone(0.05, 0.45, 4, m.bone), 0.1, 2.15, 0, 0, 0, -0.3), at(cone(0.05, 0.45, 4, m.bone), -0.1, 2.15, 0, 0, 0, 0.3));
    for (const sx of [-0.45, 0.45]) hut.add(at(cyl(0.035, 0.035, 0.9, 4, m.woodDark), sx + 1.2, 0.45, 0.8));
    hut.add(at(box(0.95, 0.04, 0.04, m.woodDark), 1.2, 0.88, 0.8), at(box(0.3, 0.4, 0.02, m.hide), 1.05, 0.65, 0.81), at(box(0.25, 0.3, 0.02, m.fur), 1.38, 0.7, 0.81));
    hut.position.set(-0.9, 0, -0.9);
    g.add(hut);
    for (const [x, z, ry, len] of [
      [0.4, 1.75, 0, 2.8],
      [1.75, 0.3, HALF_PI, 2.8],
    ] as const) {
      const f = fence(m, len, true);
      f.position.set(x, 0, z);
      f.rotation.y = ry;
      g.add(f);
    }
    // trampled pen floor with a feeding trough, haystack and a tilled patch
    g.add(at(box(2.6, 0.03, 2.6, m.earth), 0.5, 0.02, 0.5), at(cyl(0.3, 0.3, 0.45, 10, m.hay), 1.1, 0.3, -0.9), at(box(0.8, 0.25, 0.3, m.wood), 0.3, 0.2, 0.9));
    const plot = crops(m, 1.2, 1.2);
    plot.position.set(-0.9, 0, 1.0);
    g.add(plot);
    // team-colour wrap and banner on the hut
    g.add(at(cyl(0.82, 0.82, 0.2, 10, m.paint, true), -0.9, 0.7, -0.9), at(banner(m, 2.0, 0.4), -1.75, 0, -1.7));
    // a few goats in the pen
    for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) {
      const goat = goatModel(m, Math.random() < 0.5);
      goat.position.set(-0.1 + Math.random() * 1.4, 0.06, -0.1 + Math.random() * 1.4);
      goat.rotation.y = Math.random() * Math.PI * 2;
      g.add(goat);
    }
    const s = skull(m, 0.8);
    s.position.set(-1.7, 1.0, 1.7);
    g.add(s, at(cyl(0.04, 0.04, 1.0, 4, m.wood), -1.7, 0.5, 1.7));
    return { body: g, height: 2.6 };
  },
  barracks: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    const t1 = tent(m, 1.5, 2.6),
      t2 = tent(m, 1.1, 2.0);
    t1.position.set(-0.6, 0.15, -0.6);
    t2.position.set(1.5, 0.15, -1.2);
    g.add(t1, t2);
    const rack = group(at(box(1.6, 0.1, 0.1, m.wood), 0, 1.0, 0));
    for (let i = 0; i < 3; i++) rack.add(at(blade1(m), -0.5 + i * 0.5, 1.0, 0.05));
    rack.position.set(1.3, 0.15, 1.6);
    g.add(rack);
    const pole = group(at(cyl(0.06, 0.06, 3.2, 5, m.woodDark), 0, 1.6, 0), at(skull(m, 1.0), 0, 3.3, 0), at(banner(m, 2.6), 0.05, 0, 0));
    pole.position.set(-2.2, 0.15, 1.8);
    g.add(pole);
    const back = palisade(m, 5.4, 1.5);
    back.position.set(0, 0.15, -2.6);
    const side = palisade(m, 3.6, 1.3);
    side.position.set(2.6, 0.15, -0.6);
    side.rotation.y = HALF_PI;
    g.add(back, side);
    for (let i = 0; i < 4; i++) g.add(at(cone(0.07, 0.9, 4, m.bone), -2.4 + i * 0.5, 0.5, 2.7, -0.7));
    const b = brazier(m, 0.8);
    b.position.set(0.2, 0.15, 1.6);
    g.add(b);
    return { body: g, height: 3.8, emitters: [{ obj: b.userData.fire, kind: 'fire' }] };
  },
  mill: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    const p1 = logPile(m, 10),
      p2 = logPile(m, 7);
    p1.position.set(-1.2, 0.15, -1.3);
    p2.position.set(1.2, 0.15, 1.4);
    p2.rotation.y = HALF_PI;
    g.add(p1, p2);
    const lean = group(at(cyl(0.08, 0.08, 2.0, 5, m.woodDark), -1, 1.0, -0.8), at(cyl(0.08, 0.08, 2.0, 5, m.woodDark), 1, 1.0, -0.8), at(box(2.4, 0.08, 1.8, m.hide), 0, 1.7, 0, 0.3), at(box(0.5, 0.09, 1.82, m.paint), -0.6, 1.71, 0, 0.3), at(box(0.5, 0.09, 1.82, m.paint), 0.6, 1.71, 0, 0.3), at(box(2.45, 0.1, 0.12, m.bone), 0, 1.98, -0.85, 0.3), at(cyl(0.05, 0.05, 2.5, 5, m.woodDark), 0, 1.45, 0.85, 0, 0, HALF_PI));
    // log drying rack and bone-trimmed sawpit
    const rack = group(at(cyl(0.06, 0.06, 1.6, 5, m.woodDark), -0.7, 0.8, 0), at(cyl(0.06, 0.06, 1.6, 5, m.woodDark), 0.7, 0.8, 0));
    for (let i = 0; i < 4; i++) rack.add(at(cyl(0.12, 0.12, 1.7, 7, m.wood), 0, 0.35 + i * 0.32, 0.05, 0, 0, HALF_PI));
    rack.position.set(-1.8, 0.15, -0.3);
    rack.rotation.y = HALF_PI;
    g.add(rack);
    g.add(at(box(1.6, 0.1, 0.9, m.black), 0.9, 0.2, 1.5), at(cone(0.07, 0.5, 4, m.bone), 0.1, 0.4, 1.95, -0.6), at(cone(0.07, 0.5, 4, m.bone), 1.7, 0.4, 1.95, -0.6));
    lean.position.set(1.0, 0.15, -1.0);
    g.add(lean, at(cyl(0.4, 0.45, 0.6, 9, m.wood), -1.2, 0.45, 1.3), at(box(0.06, 0.5, 0.25, m.steel), -1.2, 0.95, 1.3, 0, 0, 0.4));
    const pole = group(at(cyl(0.06, 0.06, 2.6, 5, m.woodDark), 0, 1.3, 0), at(banner(m, 2.4), 0.05, 0, 0));
    pole.position.set(2.3, 0.15, -2.2);
    g.add(pole);
    return { body: g, height: 3 };
  },
  smith: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    const dome = sphere(1.6, m.stoneDark, 14, 8, Math.PI * 0.5);
    dome.position.set(-0.5, 0.15, -0.6);
    g.add(dome, at(rbox(1.2, 0.9, 0.3, 0.1, m.black), -0.5, 0.58, 0.95), at(rbox(0.9, 0.4, 0.12, 0.08, m.ember), -0.5, 0.42, 1.08), at(cyl(0.4, 0.55, 3.0, 8, m.stoneDark), 0.8, 2.0, -1.3), at(cyl(0.45, 0.45, 0.2, 8, m.iron), 0.8, 3.5, -1.3));
    g.add(at(box(0.5, 0.25, 0.25, m.iron), 1.5, 0.75, 1.2), at(box(0.25, 0.4, 0.2, m.iron), 1.5, 0.4, 1.2));
    const s = skull(m, 1.0);
    s.position.set(-0.5, 1.85, 0.9);
    g.add(s, at(banner(m, 2.4), -2.3, 0.15, 1.8));
    for (let i = 0; i < 3; i++) g.add(at(torus(0.1, 0.03, Math.PI * 2, m.iron, 4, 8), 2.0, 1.3 - i * 0.16, -0.4, 0, i * 0.8));
    const fire = marker(-0.5, 0.9, 1.1);
    g.add(fire);
    return { body: g, height: 3.8, emitters: [{ obj: marker(0.8, 3.8, -1.3), kind: 'smoke' }, { obj: fire, kind: 'fire' }] };
  },
  stables: (m) => {
    const g = new THREE.Group();
    g.add(at(box(5.8, 0.4, 5.8, m.leather), 0, -0.05, 0));
    const hut = group(at(cyl(1.0, 1.1, 1.2, 10, m.wood), 0, 0.6, 0), at(cone(1.4, 1.3, 10, m.hide), 0, 1.85, 0), at(box(0.6, 0.8, 0.05, m.black), 0, 0.45, 1.08));
    hut.position.set(-1.4, 0.15, -1.4);
    g.add(hut);
    for (const [x, z, ry] of [
      [0.6, 2.7, 0],
      [2.7, 0.6, HALF_PI],
      [0.6, -2.7, 0],
    ] as const) {
      const p = palisade(m, 4.2, 1.0);
      p.position.set(x, 0.15, z);
      p.rotation.y = ry;
      g.add(p);
    }
    g.add(at(box(1.4, 0.3, 0.4, m.wood), 1.2, 0.35, 0.8), at(cyl(0.35, 0.35, 0.5, 10, m.hay), 1.6, 0.4, -1.2));
    for (let i = 0; i < 3; i++) g.add(at(skull(m, 0.7), -2.6 + i * 0.3, 1.2, 2.75));
    return { body: g, height: 3 };
  },
  arcane: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      g.add(at(box(0.5, 1.8 + (i % 3) * 0.4, 0.35, m.stoneDark), Math.sin(a) * 2.2, 1.0, Math.cos(a) * 2.2, 0, a, (i % 2 ? 0.08 : -0.08)));
    }
    g.add(at(box(1.6, 0.8, 1.0, m.stone), 0, 0.55, 0), at(skull(m, 1.4), 0, 1.25, 0));
    const orb = group(ico(0.35, m.magic, 1));
    dyn(orb);
    orb.position.set(0, 2.2, 0);
    g.add(orb);
    for (const x of [-1, 1]) {
      const t = group(at(cyl(0.1, 0.12, 2.6, 6, m.woodDark), 0, 1.3, 0), at(skull(m, 0.9), 0, 2.6, 0.05));
      hornPairB(t, m);
      t.position.set(x * 1.3, 0.15, 1.6);
      g.add(t);
    }
    return { body: g, height: 3.6, emitters: [{ obj: orb, kind: 'magic' }], tick: (dt, a) => {
      orb.rotation.y += dt;
      orb.position.y = 2.2 + Math.sin(a.time * 2) * 0.2;
    } };
  },
  aviary: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    const rocks = [
      [0, 1.2, -0.3, 1.8],
      [0.4, 2.8, -0.2, 1.3],
      [-0.2, 4.1, -0.4, 1.0],
      [-1.4, 0.8, 0.8, 1.0],
      [1.5, 0.7, 1.0, 0.9],
    ];
    for (const [x, y, z, r] of rocks) g.add(at(ico(r, m.stoneDark, 0), x, y, z, x, y, z));
    const nest = group(at(torus(0.9, 0.3, Math.PI * 2, m.woodDark, 6, 16), 0, 0, 0, HALF_PI));
    for (let i = 0; i < 5; i++) nest.add(at(cyl(0.04, 0.04, 0.8, 4, m.bone), Math.sin(i) * 0.8, 0.2, Math.cos(i) * 0.8, 0.8, i, 0));
    nest.position.set(-0.2, 5.0, -0.4);
    g.add(nest, at(banner(m, 2.2), 2.3, 0.15, -2.0));
    for (let i = 0; i < 4; i++) g.add(at(skull(m, 0.8), -2.0 + i * 0.6, 0.3, 2.2));
    return { body: g, height: 5.8 };
  },
  shipyard: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    const lh = longhouse(m, 2.6, 2.0, 1.2);
    lh.position.set(-1.4, 0.15, -1.7);
    g.add(lh);
    g.add(at(box(2.2, 0.12, 4.6, m.woodDark), 1.2, 0.25, 1.0));
    for (let i = 0; i < 5; i++) for (const x of [0.2, 2.2]) g.add(at(cyl(0.12, 0.12, 2.0, 6, m.woodDark), x, -0.6, -0.8 + i * 1.0), at(cone(0.12, 0.3, 6, m.woodDark), x, 0.55, -0.8 + i * 1.0));
    for (let i = 0; i < 5; i++) {
      const rib = torus(0.7, 0.06, Math.PI, m.bone, 4, 10);
      rib.rotation.set(0, 0, Math.PI);
      rib.position.set(-1.3, 1.0, i * 0.5);
      g.add(rib);
    }
    g.add(at(banner(m, 2.4), 2.4, 0.3, 3.1));
    const b = brazier(m, 0.9);
    b.position.set(0.0, 0.15, -2.4);
    g.add(b);
    return { body: g, height: 3.6, emitters: [{ obj: b.userData.fire, kind: 'fire' }] };
  },
  oilrig: (m) => {
    const r = crown.oilrig!(m);
    r.body.add(at(skull(m, 1.2), -2.2, 1.0, 2.6), at(bigHorns(m, 0.6), -1.0, 5.2, -0.8));
    return r;
  },
  tower: (m) => {
    const g = new THREE.Group();
    for (const [x, z] of [
      [-0.8, -0.8],
      [0.8, -0.8],
      [-0.8, 0.8],
      [0.8, 0.8],
    ])
      g.add(at(cyl(0.12, 0.14, 3.4, 6, m.woodDark), x, 1.7, z, z * 0.08, 0, -x * 0.08));
    g.add(at(box(2.0, 0.15, 2.0, m.wood), 0, 3.3, 0), at(cone(1.6, 1.4, 4, m.hide), 0, 4.3, 0, 0, Math.PI / 4));
    // painted hide railings and tusks at the corners
    for (const [x, z, ry] of [[0, 0.98, 0], [0, -0.98, 0], [0.98, 0, HALF_PI], [-0.98, 0, HALF_PI]] as const) g.add(at(box(1.9, 0.5, 0.05, m.cloth), x, 3.65, z, 0, ry, 0));
    for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) g.add(at(cone(0.07, 0.8, 4, m.bone), x, 3.95, z, z * 0.5, 0, -x * 0.5));
    g.add(at(skull(m, 0.9), 0, 3.0, 0.95), at(box(0.12, 1.6, 0.12, m.woodDark), 0, 1.6, 0.9, 0.2), at(cyl(0.04, 0.04, 1.2, 4, m.woodDark), 0.4, 1.2, 0.8, 0.4));
    return { body: g, height: 5.2 };
  },
  guardtower: (m) => {
    const r = horn.tower!(m);
    const g = r.body;
    g.add(palisadeRing(m, 1.0, 0.7, 3.4));
    for (let i = 0; i < 3; i++) g.add(at(cyl(0.015, 0.015, 1.2, 4, m.wood), -0.6 + i * 0.5, 4.0, -0.9, 0.3));
    return { body: g, height: 5.4 };
  },
  cannontower: (m) => {
    const g = new THREE.Group();
    g.add(at(cyl(1.0, 1.2, 3.0, 8, m.stoneDark), 0, 1.5, 0), at(cyl(1.1, 1.1, 0.25, 8, m.iron), 0, 3.0, 0));
    const b = brazier(m, 0.4);
    b.scale.setScalar(2);
    b.position.set(0, 2.9, 0);
    b.name = 'turret';
    dyn(b);
    g.add(b);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.add(at(cone(0.07, 0.6, 4, m.iron), Math.sin(a) * 1.1, 2.6, Math.cos(a) * 1.1, Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2));
    }
    return { body: g, height: 4.6, emitters: [{ obj: b.userData.fire, kind: 'fire' }] };
  },
};

function goatModel(m: Mats, dark: boolean) {
  const coat = dark ? m.fur : m.white;
  const g = new THREE.Group();
  const body = sphere(0.22, coat, 8, 6);
  body.scale.set(0.8, 0.75, 1.3);
  body.position.y = 0.38;
  g.add(body, at(sphere(0.11, coat, 7, 5), 0, 0.5, 0.3), at(cone(0.025, 0.14, 4, m.bone), 0.05, 0.62, 0.27, -0.5), at(cone(0.025, 0.14, 4, m.bone), -0.05, 0.62, 0.27, -0.5));
  for (const [x, z] of [[-0.09, 0.15], [0.09, 0.15], [-0.09, -0.15], [0.09, -0.15]]) g.add(at(box(0.05, 0.26, 0.05, m.black), x, 0.13, z));
  return g;
}

function blade1(m: Mats) {
  return group(at(cyl(0.025, 0.025, 1.2, 4, m.woodDark), 0, 0, 0), at(box(0.35, 0.28, 0.03, m.steel), 0.12, 0.45, 0));
}
function hornPairB(g: THREE.Object3D, m: Mats) {
  for (const s of [-1, 1]) g.add(at(torus(0.2, 0.05, Math.PI * 0.9, m.bone, 5, 10), s * 0.2, 2.75, 0, 0, s > 0 ? -0.4 : Math.PI + 0.4, s * 0.6));
}
function palisadeRing(m: Mats, r: number, h: number, y: number) {
  const g = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.add(at(cyl(0.08, 0.08, h, 5, m.woodDark), Math.sin(a) * r, y + h / 2, Math.cos(a) * r), at(cone(0.08, 0.2, 5, m.woodDark), Math.sin(a) * r, y + h + 0.1, Math.cos(a) * r));
  }
  return g;
}

// ---------------------------------------------------------------------------
// Neutral

function goldMine(): ReturnType<Builder> {
  const m = mats('crown', 2);
  const rockMat = patchFog(new THREE.MeshStandardMaterial({ color: 0x5e4632, roughness: 0.9, flatShading: true }), undefined, 'p');
  const g = new THREE.Group();
  const rocks: [number, number, number, number][] = [
    [0, 0.9, -0.6, 2.1],
    [-1.6, 0.6, 0.2, 1.3],
    [1.6, 0.7, 0.1, 1.4],
    [-0.9, 1.6, -1.2, 1.2],
    [1.0, 1.5, -1.3, 1.1],
  ];
  rocks.forEach(([x, y, z, r], i) => {
    const rock = ico(r, rockMat, 1);
    rock.position.set(x, y, z);
    rock.rotation.set(i, i * 2, i * 3);
    rock.scale.set(1, 0.75, 1);
    g.add(rock);
  });
  add(g, at(box(1.6, 1.5, 0.6, m.black), 0, 0.75, 1.1), at(box(0.2, 1.8, 0.2, m.wood), 0.8, 0.9, 1.4), at(box(0.2, 1.8, 0.2, m.wood), -0.8, 0.9, 1.4), at(box(2.0, 0.25, 0.25, m.wood), 0, 1.85, 1.4));
  const lantern = dyn(at(sphere(0.1, m.window, 6, 5), 0.6, 1.55, 1.55));
  g.add(lantern);
  for (let i = 0; i < 10; i++) {
    const a = i * 1.9;
    const vein = box(0.5 + (i % 3) * 0.2, 0.08, 0.12, m.goldOre);
    vein.position.set(Math.sin(a) * 1.5, 1.0 + (i % 4) * 0.3, Math.cos(a) * 1.1 - 0.5);
    vein.rotation.set(i, a, i * 0.7);
    g.add(vein);
  }
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4;
    const r = 1.2 + (i % 4) * 0.3;
    g.add(at(ico(0.13 + (i % 3) * 0.05, m.goldOre), Math.sin(a) * r, 0.5 + (i % 5) * 0.35, Math.cos(a) * r * 0.7 - 0.3, i, i, i));
  }
  // rails + cart
  g.add(at(box(0.08, 0.05, 1.8, m.iron), 0.3, 0.05, 2.1), at(box(0.08, 0.05, 1.8, m.iron), -0.3, 0.05, 2.1));
  const cart = group(at(box(0.8, 0.45, 0.6, m.wood), 0, 0.4, 0), at(ico(0.25, m.goldOre), 0, 0.65, 0), at(ico(0.2, m.goldOre), 0.2, 0.6, 0.1));
  cart.position.set(0, 0, 2.3);
  g.add(cart);
  return {
    body: g,
    height: 3,
    tick: (_dt, a) => {
      lantern.scale.setScalar(a.active ? 1.6 + Math.sin(a.time * 8) * 0.2 : 1);
    },
  };
}

function oilPatch(): ReturnType<Builder> {
  const m = mats('crown', 2);
  const g = new THREE.Group();
  const slick = mesh(cached('slick', () => new THREE.CircleGeometry(2.6, 24).rotateX(-HALF_PI)), m.oil, false);
  slick.position.y = 0.0;
  slick.scale.set(1, 1, 0.85);
  g.add(slick);
  const bubbles: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const b = dyn(sphere(0.12, m.oil, 6, 4));
    b.position.set(Math.sin(i * 2.3) * 1.4, 0.02, Math.cos(i * 1.7) * 1.2);
    bubbles.push(b);
    g.add(b);
  }
  return {
    body: g,
    height: 0.5,
    tick: (_dt, a) => bubbles.forEach((b, i) => b.scale.setScalar(0.4 + Math.abs(Math.sin(a.time * 1.3 + i * 1.7)))),
  };
}


// ---------------------------------------------------------------------------
// Later additions: walls, workshop, chapel, refinery, foundry

/** Wall segment; `links` bitmask N=1 E=2 S=4 W=8 connects to neighbours. */
function wall(m: Mats, horn: boolean, links: number): ReturnType<Builder> {
  const g = new THREE.Group();
  const dirs: [number, number, number][] = [
    [1, 0, -1],
    [2, 1, 0],
    [4, 0, 1],
    [8, -1, 0],
  ];
  if (horn) {
    g.add(at(cyl(0.2, 0.24, 2.0, 7, m.woodDark), 0, 1.0, 0), at(cone(0.2, 0.4, 7, m.woodDark), 0, 2.2, 0));
    for (const [bit, dx, dz] of dirs) {
      if (!(links & bit)) continue;
      for (let i = 1; i <= 2; i++) {
        const h = 1.6 + ((i * 37 + bit) % 5) * 0.08;
        g.add(at(cyl(0.16, 0.19, h, 6, m.woodDark), dx * i * 0.36, h / 2, dz * i * 0.36), at(cone(0.16, 0.32, 6, m.woodDark), dx * i * 0.36, h + 0.16, dz * i * 0.36));
      }
      g.add(at(box(dx ? 0.8 : 0.08, 0.1, dz ? 0.8 : 0.08, m.leather), dx * 0.45, 0.9, dz * 0.45));
    }
    if (!links) g.add(at(skull(m, 0.6), 0, 1.6, 0.22));
  } else {
    g.add(at(box(0.95, 1.7, 0.95, m.stone), 0, 0.85, 0), at(box(1.05, 0.14, 1.05, m.stoneDark), 0, 1.72, 0));
    for (const [x, z] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) g.add(at(box(0.26, 0.3, 0.26, m.stone), x, 1.94, z));
    for (const [bit, dx, dz] of dirs) {
      if (!(links & bit)) continue;
      g.add(at(box(dx ? 0.6 : 0.8, 1.45, dz ? 0.6 : 0.8, m.stone), dx * 0.7, 0.72, dz * 0.7));
      g.add(at(box(0.26, 0.28, 0.26, m.stone), dx * 0.75, 1.6, dz * 0.75));
    }
  }
  g.add(at(box(1.9, 0.3, 1.9, m.stoneDark), 0, -0.1, 0));
  return { body: g, height: 2.2 };
}

const crown2: Partial<Record<BuildingKey, Builder>> = {
  workshop: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    const house = group(at(box(3.6, 1.9, 2.4, m.stone), 0, 0.95, 0), at(box(3.7, 0.16, 2.5, m.woodDark), 0, 1.9, 0));
    const roof = gable(2.6, 3.9, 1.1, m.roof);
    roof.rotation.y = HALF_PI;
    roof.position.y = 1.95;
    house.add(roof, at(box(0.7, 3.8, 0.7, m.stoneDark), -1.3, 1.9, -0.6), at(box(1.2, 0.8, 0.06, m.window), 0.7, 0.9, 1.22));
    house.position.set(-0.3, 0.15, -1.0);
    g.add(house);
    const gear = dyn(group(at(cyl(0.9, 0.9, 0.16, 16, m.gold), 0, 0, 0, HALF_PI)));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      gear.add(at(box(0.22, 0.22, 0.16, m.gold), Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0, 0, 0, a));
    }
    gear.add(at(cyl(0.2, 0.2, 0.2, 8, m.iron), 0, 0, 0, HALF_PI));
    gear.position.set(0.9, 1.6, 0.32);
    g.add(gear);
    // tethered test balloon
    const bal = dyn(group(at(sphere(0.6, m.cloth, 12, 10), 0, 0, 0), at(box(0.3, 0.2, 0.3, m.wood), 0, -0.85, 0), at(cyl(0.01, 0.01, 2.6, 3, m.black), 0, -2.0, 0)));
    bal.position.set(1.9, 4.2, 1.6);
    g.add(bal);
    for (let i = 0; i < 3; i++) g.add(at(cyl(0.2, 0.2, 0.45, 10, m.wood), -2.1 + i * 0.45, 0.4, 1.9));
    return { body: g, height: 5, emitters: [{ obj: marker(-1.6, 4.2, -1.6), kind: 'smoke' }], tick: (dt, a) => {
      gear.rotation.z += dt * (a.active ? 2 : 0.4);
      bal.position.y = 4.2 + Math.sin(a.time * 1.2) * 0.15;
    } };
  },
  chapel: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stone);
    const nave = group(at(box(2.4, 2.2, 4.0, m.plaster), 0, 1.1, 0), at(box(2.5, 0.2, 4.1, m.stone), 0, 0.1, 0));
    const roof = gable(2.9, 4.4, 1.6, m.roof);
    roof.position.y = 2.2;
    nave.add(roof);
    for (let i = 0; i < 3; i++)
      for (const x of [-1.21, 1.21]) nave.add(at(box(0.05, 0.9, 0.45, i % 2 ? m.magic : m.window), x, 1.3, -1.2 + i * 1.2));
    nave.add(at(cyl(0.45, 0.45, 0.06, 16, m.magic), 0, 1.6, 2.02, HALF_PI), at(rbox(0.8, 1.2, 0.1, 0.1, m.woodDark), 0, 0.7, 2.02));
    nave.position.set(-0.6, 0.15, 0);
    g.add(nave);
    const tower = group(at(box(1.2, 4.2, 1.2, m.stone), 0, 2.1, 0), at(box(0.4, 0.6, 0.05, m.black), 0, 3.6, 0.61), at(cone(0.95, 2.4, 4, m.roof), 0, 5.4, 0, 0, Math.PI / 4), at(box(0.06, 0.7, 0.06, m.gold), 0, 7.0, 0), at(box(0.4, 0.06, 0.06, m.gold), 0, 7.1, 0));
    tower.position.set(1.7, 0.15, 1.2);
    g.add(tower, at(banner(m, 2.2), 2.4, 0.15, -1.8));
    return { body: g, height: 7.4, emitters: [{ obj: marker(-0.6, 2.4, 2.2), kind: 'magic' }] };
  },
  refinery: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    for (const [x, z, r, h] of [[-1.5, -1.4, 0.9, 2.4], [0.4, -1.6, 0.75, 2.0]]) {
      g.add(at(cyl(r, r, h, 14, m.iron), x, h / 2 + 0.15, z), at(sphere(r, m.iron, 14, 6, Math.PI / 2), x, h + 0.15, z), at(cyl(r + 0.02, r + 0.02, 0.18, 14, m.paint), x, h * 0.7, z));
    }
    g.add(at(box(1.8, 1.6, 1.6, m.stone), 1.8, 0.95, -1.0), at(cyl(0.2, 0.25, 2.6, 8, m.stoneDark), 2.3, 2.6, -1.4));
    g.add(at(cyl(0.12, 0.12, 3.6, 6, m.iron), 0, 0.6, 0.3, 0, 0, HALF_PI), at(cyl(0.12, 0.12, 2.0, 6, m.iron), -1.5, 0.6, -0.4, HALF_PI));
    g.add(at(box(2.0, 0.12, 2.6, m.wood), 0.8, 0.25, 1.6));
    for (let i = 0; i < 6; i++) g.add(at(cyl(0.22, 0.22, 0.5, 10, m.black), -2.2 + (i % 3) * 0.5, 0.4 + Math.floor(i / 3) * 0.5, 1.5));
    return { body: g, height: 4, emitters: [{ obj: marker(2.3, 4.0, -1.4), kind: 'smoke' }] };
  },
  foundry: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    const hall = group(at(box(4.4, 2.4, 2.6, m.stoneDark), 0, 1.2, 0));
    const roof = gable(2.9, 4.7, 1.0, m.roof);
    roof.rotation.y = HALF_PI;
    roof.position.y = 2.4;
    hall.add(roof, at(rbox(1.7, 1.3, 0.1, 0.15, m.black), -0.8, 0.82, 1.31), at(rbox(1.3, 0.5, 0.06, 0.1, m.ember), -0.8, 0.5, 1.35));
    for (const x of [0.9, 1.7]) hall.add(at(cyl(0.3, 0.38, 3.0, 8, m.stone), x, 3.0, -0.5));
    hall.position.set(0, 0.15, -1.0);
    g.add(hall);
    for (let i = 0; i < 2; i++) g.add(at(cyl(0.16, 0.2, 1.4, 10, m.iron), 0.6 + i * 1.1, 0.4, 1.6, HALF_PI), at(box(0.5, 0.35, 0.6, m.woodDark), 0.6 + i * 1.1, 0.3, 1.0));
    g.add(at(box(0.5, 0.25, 0.25, m.iron), -1.8, 0.75, 1.4), at(box(0.25, 0.4, 0.2, m.iron), -1.8, 0.4, 1.4));
    const fire = marker(-0.8, 1.0, 0.4);
    g.add(fire);
    return { body: g, height: 4.5, emitters: [{ obj: marker(0.9, 4.6, -1.5), kind: 'smoke' }, { obj: marker(1.7, 4.6, -1.5), kind: 'smoke' }, { obj: fire, kind: 'fire' }] };
  },
};

const horn2: Partial<Record<BuildingKey, Builder>> = {
  workshop: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    const hut = group(at(cyl(1.2, 1.4, 1.6, 9, m.wood), 0, 0.8, 0), at(cone(1.7, 1.6, 9, m.hide), 0, 2.4, 0, 0.12), at(box(0.7, 1.0, 0.05, m.black), 0, 0.55, 1.35));
    hut.position.set(-0.9, 0.15, -0.9);
    g.add(hut);
    const pot = group(at(sphere(0.65, m.iron, 12, 8), 0, 0.55, 0), at(cyl(0.55, 0.55, 0.06, 12, m.magic), 0, 0.9, 0), at(cyl(0.05, 0.05, 1.2, 4, m.iron), 0.7, 0.6, 0), at(cyl(0.05, 0.05, 1.2, 4, m.iron), -0.7, 0.6, 0));
    pot.position.set(1.2, 0.15, 0.8);
    g.add(pot);
    for (let i = 0; i < 5; i++) g.add(at(cyl(0.22, 0.22, 0.45, 10, m.wood), -2.2 + (i % 3) * 0.48, 0.4 + Math.floor(i / 3) * 0.45, 1.8));
    g.add(at(skull(m, 1.0), 1.2, 1.7, 0.8));
    const bal = dyn(group(at(sphere(0.6, m.hide, 10, 8), 0, 0, 0), at(cyl(0.01, 0.01, 2.6, 3, m.black), 0, -1.6, 0)));
    bal.position.set(2.0, 3.6, -1.8);
    g.add(bal);
    const bub = marker(1.2, 1.2, 0.8);
    g.add(bub);
    return { body: g, height: 4.2, emitters: [{ obj: bub, kind: 'magic' }], tick: (_dt, a) => (bal.position.y = 3.6 + Math.sin(a.time) * 0.2) };
  },
  chapel: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    g.add(at(box(2.4, 0.7, 1.4, m.stoneDark), 0, 0.5, 0), at(box(2.0, 0.06, 1.0, m.ember), 0, 0.88, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(at(cone(0.22, 2.2 + (i % 2) * 0.8, 5, m.bone), Math.sin(a) * 2.2, 1.2 + (i % 2) * 0.4, Math.cos(a) * 2.2, Math.cos(a) * 0.15, 0, -Math.sin(a) * 0.15));
    }
    const horns = bigHorns(m, 1.1);
    horns.position.set(0, 2.1, -1.4);
    g.add(horns);
    for (const x of [-1.6, 1.6]) {
      const b = brazier(m, 1.0);
      b.position.set(x, 0.15, 1.6);
      g.add(b);
    }
    const glow = marker(0, 1.1, 0);
    g.add(glow, at(banner(m, 2.6), -2.4, 0.15, -2.2));
    return { body: g, height: 4.5, emitters: [{ obj: glow, kind: 'fire' }] };
  },
  refinery: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    g.add(at(cyl(1.4, 1.5, 0.3, 14, m.stoneDark), -0.8, 0.3, -0.6), at(cyl(1.3, 1.3, 0.05, 14, m.oil), -0.8, 0.46, -0.6));
    g.add(at(cyl(0.7, 0.8, 1.6, 9, m.wood), 1.6, 0.95, -1.4), at(cone(1.0, 0.9, 9, m.hide), 1.6, 2.2, -1.4));
    for (let i = 0; i < 5; i++) g.add(at(cyl(0.22, 0.22, 0.48, 10, m.black), 0.6 + (i % 3) * 0.48, 0.4 + Math.floor(i / 3) * 0.46, 1.6));
    g.add(at(skull(m, 1), -0.8, 0.9, 0.9), at(banner(m, 2.4), -2.4, 0.15, 2.2));
    return { body: g, height: 3.2, emitters: [{ obj: marker(-0.8, 0.6, -0.6), kind: 'smoke' }] };
  },
  foundry: (m) => {
    const g = new THREE.Group();
    plinth(g, m, 6, m.stoneDark);
    g.add(at(sphere(1.7, m.stoneDark, 12, 8, Math.PI * 0.5), -0.5, 0.15, -0.6), at(rbox(1.3, 0.9, 0.3, 0.1, m.black), -0.5, 0.52, 1.05), at(rbox(1.0, 0.4, 0.12, 0.08, m.ember), -0.5, 0.38, 1.18));
    for (const x of [0.6, 1.6]) g.add(at(cyl(0.35, 0.5, 3.4, 7, m.iron), x, 1.85, -1.4), at(cone(0.35, 0.5, 7, m.iron), x, 3.8, -1.4));
    for (let i = 0; i < 6; i++) g.add(at(cone(0.08, 0.6, 4, m.iron), -2.2 + i * 0.6, 1.9, -0.6, 0, 0, (i - 2.5) * 0.15));
    g.add(at(cyl(0.18, 0.22, 1.4, 10, m.iron), 1.4, 0.4, 1.5, HALF_PI), at(skull(m, 1.0), -0.5, 1.6, 0.9));
    const fire = marker(-0.5, 0.8, 1.2);
    g.add(fire);
    return { body: g, height: 4.2, emitters: [{ obj: marker(0.6, 4.2, -1.4), kind: 'smoke' }, { obj: marker(1.6, 4.2, -1.4), kind: 'smoke' }, { obj: fire, kind: 'fire' }] };
  },
};

// ---------------------------------------------------------------------------

export function buildBuildingModel(key: BuildingKey, faction: Faction, team: Team | 2, links = 0): Model {
  let r: ReturnType<Builder>;
  if (key === 'goldmine') r = goldMine();
  else if (key === 'oilpatch') r = oilPatch();
  else if (key === 'wall') r = wall(mats(faction, team), faction === 'horn', links);
  else {
    const set = faction === 'crown' ? { ...crown, ...crown2 } : { ...horn, ...horn2 };
    r = set[key]!(mats(faction, team));
  }
  const root = new THREE.Group();
  root.add(r.body);
  if (key !== 'goldmine' && key !== 'oilpatch' && key !== 'wall' && key !== 'oilrig') r.body.scale.set(1.08, 1.12, 1.08);
  flattenStatic(r.body);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const anim: BAnim = { time: 0, active: false };
  const turret = r.body.getObjectByName('turret') ?? undefined;
  return {
    root,
    body: r.body,
    height: r.height,
    muzzle: turret ?? marker(0, r.height * 0.8, 0),
    emitters: r.emitters ?? [],
    animate(dt, a) {
      anim.time = a.time;
      anim.active = a.work >= 0;
      wave(r.body, a.time);
      r.tick?.(dt, anim);
    },
  };
}
