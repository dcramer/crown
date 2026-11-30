import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { BuildingType, Team, UnitType } from '../core/defs';
import { teamMaterials, type TeamMaterials } from './materials';
import { patchFog } from '../world/FogOfWar';

export interface AnimState {
  time: number;
  moving: boolean;
  speed: number;
  recoil: number;
  harvesting?: boolean;
  cargo?: number;
  active?: boolean;
  charge?: number;
  doorOpen?: number;
  muzzleIndex?: number;
}

export interface Model {
  root: THREE.Group;
  body: THREE.Object3D;
  turret?: THREE.Object3D;
  muzzles: THREE.Object3D[];
  height: number;
  /** Points where steam/smoke drifts from (buildings). */
  emitters: { obj: THREE.Object3D; kind: 'steam' | 'smoke' }[];
  animate: (dt: number, s: AnimState) => void;
}

// ---------------------------------------------------------------------------
// Geometry helpers (geometries are cached and shared between instances)

const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry) {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

function rbox(w: number, h: number, d: number, r: number, mat: THREE.Material) {
  const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  return mesh(cached(`rb${w},${h},${d},${rr}`, () => new RoundedBoxGeometry(w, h, d, 2, rr)), mat);
}
function box(w: number, h: number, d: number, mat: THREE.Material) {
  return mesh(cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), mat);
}
function cyl(rt: number, rb: number, h: number, seg: number, mat: THREE.Material, open = false) {
  return mesh(cached(`c${rt},${rb},${h},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open)), mat);
}
function sphere(r: number, mat: THREE.Material, ws = 16, hs = 12, phiLen = Math.PI * 2, thetaLen = Math.PI) {
  return mesh(cached(`s${r},${ws},${hs},${phiLen},${thetaLen}`, () => new THREE.SphereGeometry(r, ws, hs, 0, phiLen, 0, thetaLen)), mat);
}

function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
}

function add(parent: THREE.Object3D, ...children: THREE.Object3D[]) {
  parent.add(...children);
  return parent;
}

function marker(x: number, y: number, z: number) {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  return o;
}

const HALF_PI = Math.PI / 2;

// ---------------------------------------------------------------------------
// Vehicles

function treads(body: THREE.Object3D, m: TeamMaterials, x: number, w: number, h: number, len: number, wheelCount: number) {
  const wheels: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    add(body, at(rbox(w, h, len, h * 0.45, m.rubber), side * x, h / 2 + 0.04, 0));
    add(body, at(box(w + 0.12, 0.08, len + 0.15, m.hullDark), side * x, h + 0.08, 0));
    for (let i = 0; i < wheelCount; i++) {
      const z = (i / (wheelCount - 1) - 0.5) * (len - h * 0.9);
      const wh = at(cyl(h * 0.36, h * 0.36, 0.08, 12, m.metal), side * (x + w / 2 + 0.02), h * 0.45, z, 0, 0, HALF_PI);
      wheels.push(wh);
      body.add(wh);
    }
  }
  return wheels;
}

function buildStriker(m: TeamMaterials): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const wheels = treads(body, m, 0.98, 0.6, 0.64, 3.5, 4);
  add(
    body,
    at(rbox(1.62, 0.6, 3.25, 0.14, m.hull), 0, 0.82, 0),
    at(rbox(1.5, 0.34, 0.85, 0.1, m.hull), 0, 0.92, 1.45, 0.45),
    at(box(0.04, 0.16, 2.3, m.paint), 0.82, 0.9, -0.2),
    at(box(0.04, 0.16, 2.3, m.paint), -0.82, 0.9, -0.2),
    at(rbox(1.3, 0.16, 0.9, 0.05, m.hullDark), 0, 1.18, -1.2),
    at(box(0.9, 0.05, 0.5, m.metal), 0, 1.27, -1.25),
    at(box(0.2, 0.1, 0.06, m.lightWarm), 0.58, 0.98, 1.66),
    at(box(0.2, 0.1, 0.06, m.lightWarm), -0.58, 0.98, 1.66),
    at(box(0.14, 0.08, 0.05, m.lightRed), 0.65, 0.92, -1.64),
    at(box(0.14, 0.08, 0.05, m.lightRed), -0.65, 0.92, -1.64),
  );
  const turret = at(new THREE.Group(), 0, 1.12, -0.1);
  const barrel = at(new THREE.Group(), 0, 0.27, 0.9);
  add(
    barrel,
    at(cyl(0.075, 0.1, 1.9, 10, m.metal), 0, 0, 0.95, HALF_PI),
    at(cyl(0.13, 0.13, 0.28, 10, m.hullDark), 0, 0, 1.85, HALF_PI),
    at(cyl(0.13, 0.13, 0.4, 10, m.hullDark), 0, 0, 0.35, HALF_PI),
  );
  const muzzle = marker(0, 0, 2.05);
  barrel.add(muzzle);
  add(
    turret,
    at(rbox(1.3, 0.5, 1.65, 0.17, m.hull), 0, 0.25, 0),
    at(rbox(0.95, 0.08, 0.9, 0.03, m.paint), 0, 0.52, -0.2),
    at(cyl(0.22, 0.22, 0.12, 12, m.hullDark), 0.3, 0.56, -0.35),
    at(rbox(0.52, 0.38, 0.32, 0.06, m.hullDark), 0, 0.26, 0.82),
    at(cyl(0.012, 0.012, 1.3, 4, m.metal), -0.45, 1.1, -0.6),
    at(box(0.18, 0.1, 0.1, m.lightTeam), -0.5, 0.42, 0.62),
    at(rbox(0.5, 0.3, 0.5, 0.06, m.hullDark), 0, 0.2, -0.95),
    barrel,
  );
  body.add(turret);
  return {
    root,
    body,
    turret,
    muzzles: [muzzle],
    height: 2,
    emitters: [],
    animate(dt, s) {
      if (s.moving) for (const w of wheels) w.rotation.x += dt * s.speed * 3;
      barrel.position.z = 0.9 - s.recoil * 0.35;
    },
  };
}

function buildTitan(m: TeamMaterials): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const wheels = treads(body, m, 1.28, 0.8, 0.82, 4.3, 5);
  add(
    body,
    at(rbox(2.1, 0.75, 4.0, 0.18, m.hull), 0, 1.05, 0),
    at(rbox(1.95, 0.42, 1.0, 0.12, m.hull), 0, 1.15, 1.8, 0.45),
    at(box(0.04, 0.2, 3.0, m.paint), 1.06, 1.12, -0.2),
    at(box(0.04, 0.2, 3.0, m.paint), -1.06, 1.12, -0.2),
    at(rbox(1.7, 0.2, 1.1, 0.06, m.hullDark), 0, 1.5, -1.45),
    at(box(0.24, 0.12, 0.06, m.lightWarm), 0.75, 1.2, 2.05),
    at(box(0.24, 0.12, 0.06, m.lightWarm), -0.75, 1.2, 2.05),
    at(box(0.16, 0.1, 0.05, m.lightRed), 0.85, 1.15, -2.02),
    at(box(0.16, 0.1, 0.05, m.lightRed), -0.85, 1.15, -2.02),
  );
  const turret = at(new THREE.Group(), 0, 1.42, -0.15);
  const barrels: THREE.Group[] = [];
  const muzzles: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const b = at(new THREE.Group(), side * 0.3, 0.32, 1.1);
    add(
      b,
      at(cyl(0.085, 0.11, 2.3, 10, m.metal), 0, 0, 1.15, HALF_PI),
      at(cyl(0.15, 0.15, 0.32, 10, m.hullDark), 0, 0, 2.2, HALF_PI),
    );
    const mz = marker(0, 0, 2.45);
    b.add(mz);
    barrels.push(b);
    muzzles.push(mz);
    turret.add(b);
    // missile pods
    const pod = at(rbox(0.42, 0.42, 0.9, 0.06, m.hullDark), side * 0.98, 0.42, -0.1);
    turret.add(pod);
    for (let i = 0; i < 4; i++)
      turret.add(at(cyl(0.07, 0.07, 0.05, 8, m.lightRed), side * 0.98 + ((i % 2) - 0.5) * 0.18, 0.42 + ((i >> 1) - 0.5) * 0.18, 0.36, HALF_PI));
  }
  add(
    turret,
    at(rbox(1.7, 0.62, 2.1, 0.2, m.hull), 0, 0.31, 0),
    at(rbox(1.2, 0.1, 1.1, 0.04, m.paint), 0, 0.65, -0.3),
    at(rbox(0.9, 0.48, 0.36, 0.08, m.hullDark), 0, 0.32, 1.05),
    at(cyl(0.26, 0.26, 0.16, 12, m.hullDark), 0.4, 0.7, -0.5),
    at(cyl(0.012, 0.012, 1.6, 4, m.metal), -0.6, 1.3, -0.8),
    at(box(0.2, 0.12, 0.1, m.lightTeam), 0.55, 0.52, 0.86),
  );
  body.add(turret);
  return {
    root,
    body,
    turret,
    muzzles,
    height: 2.6,
    emitters: [],
    animate(dt, s) {
      if (s.moving) for (const w of wheels) w.rotation.x += dt * s.speed * 2.5;
      const i = s.muzzleIndex ?? 0;
      barrels[0].position.z = 1.1 - (i === 0 ? s.recoil : 0) * 0.4;
      barrels[1].position.z = 1.1 - (i === 1 ? s.recoil : 0) * 0.4;
    },
  };
}

function buildRaider(m: TeamMaterials): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const wheels: THREE.Object3D[] = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const w = new THREE.Group();
      at(w, sx * 0.88, 0.4, sz * 0.82);
      add(w, at(cyl(0.4, 0.4, 0.34, 14, m.rubber), 0, 0, 0, 0, 0, HALF_PI), at(cyl(0.2, 0.2, 0.36, 8, m.metal), 0, 0, 0, 0, 0, HALF_PI));
      wheels.push(w);
      body.add(w);
    }
  add(
    body,
    at(rbox(1.25, 0.32, 2.4, 0.12, m.hullDark), 0, 0.62, 0),
    at(rbox(1.15, 0.28, 0.75, 0.1, m.paint), 0, 0.8, 0.9, 0.2),
    at(rbox(1.2, 0.2, 0.7, 0.08, m.hull), 0, 0.82, -0.85),
    at(box(0.5, 0.35, 0.4, m.rubber), 0, 0.95, 0.15),
    at(box(0.18, 0.1, 0.05, m.lightWarm), 0.42, 0.85, 1.25),
    at(box(0.18, 0.1, 0.05, m.lightWarm), -0.42, 0.85, 1.25),
    // roll cage
    at(box(0.06, 0.7, 0.06, m.metal), 0.5, 1.15, 0.45),
    at(box(0.06, 0.7, 0.06, m.metal), -0.5, 1.15, 0.45),
    at(box(0.06, 0.7, 0.06, m.metal), 0.5, 1.15, -0.25),
    at(box(0.06, 0.7, 0.06, m.metal), -0.5, 1.15, -0.25),
    at(box(1.06, 0.06, 0.76, m.metal), 0, 1.5, 0.1),
    at(box(0.15, 0.1, 0.05, m.lightRed), 0.5, 0.8, -1.2),
    at(box(0.15, 0.1, 0.05, m.lightRed), -0.5, 0.8, -1.2),
  );
  const turret = at(new THREE.Group(), 0, 1.55, -0.55);
  const gun = new THREE.Group();
  add(
    gun,
    at(box(0.12, 0.14, 1.0, m.metal), 0, 0.12, 0.4),
    at(cyl(0.05, 0.05, 0.3, 6, m.metal), 0, 0.12, 0.98, HALF_PI),
    at(box(0.2, 0.2, 0.3, m.hullDark), 0.17, 0.08, 0.1),
  );
  const muzzle = marker(0, 0.12, 1.15);
  gun.add(muzzle);
  add(turret, at(cyl(0.18, 0.24, 0.2, 8, m.hullDark), 0, 0, 0), at(box(0.5, 0.35, 0.06, m.paint), 0, 0.25, 0.2), gun);
  body.add(turret);
  return {
    root,
    body,
    turret,
    muzzles: [muzzle],
    height: 1.9,
    emitters: [],
    animate(dt, s) {
      if (s.moving) for (const w of wheels) w.rotation.x += dt * s.speed * 2.6;
      gun.position.z = -s.recoil * 0.12;
      body.position.y = s.moving ? Math.sin(s.time * 22) * 0.025 : 0;
    },
  };
}

function buildHarvester(m: TeamMaterials): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const wheels = treads(body, m, 1.25, 0.78, 0.82, 4.3, 5);
  add(
    body,
    at(rbox(2.0, 0.65, 4.1, 0.14, m.hullDark), 0, 1.05, 0),
    at(rbox(1.7, 1.05, 1.25, 0.16, m.hull), 0, 1.85, 1.25),
    at(box(1.45, 0.42, 0.05, m.glass), 0, 2.0, 1.88),
    at(box(0.05, 0.35, 0.8, m.glass), 0.86, 2.0, 1.3),
    at(box(0.05, 0.35, 0.8, m.glass), -0.86, 2.0, 1.3),
    at(box(2.35, 0.18, 0.12, m.hazard), 0, 1.15, 2.08),
    at(cyl(0.1, 0.1, 1.0, 8, m.metal), 0.7, 2.6, 0.75),
    at(cyl(0.1, 0.1, 1.0, 8, m.metal), -0.7, 2.6, 0.75),
    at(box(0.22, 0.12, 0.05, m.lightWarm), 0.55, 1.6, 1.89),
    at(box(0.22, 0.12, 0.05, m.lightWarm), -0.55, 1.6, 1.89),
  );
  // hopper
  const hop = at(new THREE.Group(), 0, 1.4, -0.75);
  add(
    hop,
    at(box(2.1, 0.12, 2.3, m.hullDark), 0, 0, 0),
    at(rbox(0.14, 1.1, 2.3, 0.04, m.hull), 1.0, 0.55, 0),
    at(rbox(0.14, 1.1, 2.3, 0.04, m.hull), -1.0, 0.55, 0),
    at(rbox(2.1, 1.1, 0.14, 0.04, m.hull), 0, 0.55, -1.1),
    at(rbox(2.1, 0.9, 0.14, 0.04, m.hull), 0, 0.45, 1.1),
    at(box(0.03, 0.3, 2.0, m.paint), 1.08, 0.7, 0),
    at(box(0.03, 0.3, 2.0, m.paint), -1.08, 0.7, 0),
  );
  const cargo = new THREE.Group();
  const shardGeo = cached('cargoShard', () => new THREE.OctahedronGeometry(0.42, 0));
  for (let i = 0; i < 9; i++) {
    const s = mesh(shardGeo, m.crystal, false);
    s.position.set(((i % 3) - 1) * 0.6, 0.2, (Math.floor(i / 3) - 1) * 0.65);
    s.scale.set(1, 1.6, 1);
    s.rotation.set(Math.random(), Math.random() * 3, Math.random());
    cargo.add(s);
  }
  hop.add(cargo);
  body.add(hop);
  // front drum
  const drum = at(new THREE.Group(), 0, 0.62, 2.35);
  drum.add(at(cyl(0.42, 0.42, 2.3, 12, m.metal), 0, 0, 0, 0, 0, HALF_PI));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    drum.add(at(box(2.2, 0.12, 0.16, m.hullDark), 0, Math.cos(a) * 0.45, Math.sin(a) * 0.45, a));
  }
  add(body, drum, at(box(0.12, 0.5, 0.9, m.hullDark), 1.15, 0.85, 2.05), at(box(0.12, 0.5, 0.9, m.hullDark), -1.15, 0.85, 2.05));
  const beacon = at(cyl(0.12, 0.12, 0.16, 10, m.lightWarm), 0, 2.45, 1.5);
  body.add(beacon);
  return {
    root,
    body,
    muzzles: [],
    height: 3,
    emitters: [],
    animate(dt, s) {
      if (s.moving) for (const w of wheels) w.rotation.x += dt * s.speed * 2.5;
      if (s.harvesting) drum.rotation.x += dt * 9;
      const c = s.cargo ?? 0;
      cargo.visible = c > 0.02;
      cargo.position.y = -0.6 + c * 0.75;
      beacon.visible = !s.harvesting || Math.sin(s.time * 12) > 0;
    },
  };
}

function buildInfantry(m: TeamMaterials, rocket: boolean): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(1.25);
  root.add(body);
  const legs: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const leg = at(new THREE.Group(), side * 0.1, 0.62, 0);
    add(leg, at(box(0.15, 0.6, 0.17, m.cloth), 0, -0.3, 0), at(box(0.17, 0.12, 0.24, m.rubber), 0, -0.58, 0.03));
    legs.push(leg);
    body.add(leg);
  }
  const torso = at(new THREE.Group(), 0, 0.62, 0);
  add(
    torso,
    at(rbox(0.42, 0.5, 0.26, 0.07, m.paint), 0, 0.27, 0),
    at(box(0.32, 0.36, 0.14, m.hullDark), 0, 0.3, -0.18),
    at(sphere(0.12, m.skin, 10, 8), 0, 0.64, 0),
    at(sphere(0.145, m.hull, 12, 8, Math.PI * 2, Math.PI * 0.55), 0, 0.67, -0.01),
    at(box(0.2, 0.05, 0.04, m.lightTeam), 0, 0.66, 0.12),
    at(box(0.1, 0.42, 0.12, m.cloth), 0.27, 0.22, 0.08, -0.5),
    at(box(0.1, 0.42, 0.12, m.cloth), -0.27, 0.22, 0.08, -0.5),
  );
  let muzzle: THREE.Object3D;
  if (rocket) {
    const tube = at(new THREE.Group(), 0.24, 0.55, 0.05);
    add(
      tube,
      at(cyl(0.09, 0.09, 1.1, 10, m.hullDark), 0, 0, 0, HALF_PI),
      at(cyl(0.1, 0.1, 0.12, 10, m.paint), 0, 0, 0.2, HALF_PI),
      at(cyl(0.11, 0.09, 0.15, 10, m.metal), 0, 0, 0.58, HALF_PI),
    );
    muzzle = marker(0, 0, 0.65);
    tube.add(muzzle);
    torso.add(tube);
  } else {
    const rifle = at(new THREE.Group(), 0.12, 0.25, 0.28);
    add(rifle, at(box(0.06, 0.09, 0.7, m.metal), 0, 0, 0), at(box(0.05, 0.14, 0.08, m.metal), 0, -0.08, 0.05));
    muzzle = marker(0, 0, 0.38);
    rifle.add(muzzle);
    torso.add(rifle);
  }
  body.add(torso);
  return {
    root,
    body,
    muzzles: [muzzle],
    height: 1.8,
    emitters: [],
    animate(_dt, s) {
      const sw = s.moving ? Math.sin(s.time * 11) * 0.65 : 0;
      legs[0].rotation.x = sw;
      legs[1].rotation.x = -sw;
      torso.position.y = 0.62 + (s.moving ? Math.abs(Math.cos(s.time * 11)) * 0.04 : 0);
      torso.rotation.x = s.moving ? 0.12 : 0;
      torso.position.z = -s.recoil * 0.05;
    },
  };
}

export function buildUnitModel(type: UnitType, team: Team): Model {
  const m = teamMaterials(team);
  switch (type) {
    case 'striker':
      return buildStriker(m);
    case 'titan':
      return buildTitan(m);
    case 'raider':
      return buildRaider(m);
    case 'harvester':
      return buildHarvester(m);
    case 'trooper':
      return buildInfantry(m, false);
    case 'lancer':
      return buildInfantry(m, true);
  }
}

// ---------------------------------------------------------------------------
// Buildings. Origin = footprint centre at ground level. Front faces +z.

function slab(g: THREE.Object3D, m: TeamMaterials, w: number, d: number) {
  add(g, at(box(w - 0.1, 1.4, d - 0.1, m.concrete), 0, -0.5, 0));
  add(g, at(box(w - 0.05, 0.08, 0.12, m.hazard), 0, 0.2, d / 2 - 0.08));
}

function lathe(points: [number, number][], seg: number, mat: THREE.Material, key: string) {
  return mesh(cached(key, () => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg)), mat);
}

function buildHQ(m: TeamMaterials): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  slab(body, m, 6, 6);
  add(
    body,
    at(rbox(4.6, 2.3, 3.4, 0.22, m.hull), -0.2, 1.3, -0.8),
    at(box(4.66, 0.25, 3.46, m.paint), -0.2, 2.15, -0.8),
    at(rbox(3.0, 1.3, 1.7, 0.16, m.hullDark), 0.4, 0.8, 1.5),
    at(box(1.4, 0.8, 0.06, m.glass), 0.4, 0.75, 2.36),
    at(box(0.6, 0.12, 0.06, m.lightWarm), 0.4, 1.3, 2.37),
    at(cyl(0.95, 1.15, 2.6, 8, m.hull), -1.4, 3.6, -1.1),
    at(cyl(1.3, 1.0, 0.8, 8, m.hullDark), -1.4, 5.2, -1.1),
    at(cyl(1.32, 1.32, 0.28, 8, m.glass), -1.4, 5.2, -1.1),
    at(cyl(0.02, 0.02, 2.0, 4, m.metal), -1.0, 6.4, -1.3),
    at(box(0.6, 0.06, 0.6, m.lightTeam), 1.6, 2.48, -1.6),
  );
  const beacon = at(sphere(0.1, m.lightRed, 8, 6), -1.0, 7.42, -1.3);
  body.add(beacon);
  for (const [x, z] of [
    [-2.85, 2.85],
    [2.85, 2.85],
    [2.85, -2.85],
    [-2.85, -2.85],
  ])
    body.add(at(box(0.16, 0.1, 0.16, m.lightWarm), x, 0.24, z));
  const dish = at(new THREE.Group(), 1.2, 2.45, -1.5);
  const bowl = at(sphere(0.75, m.metal, 16, 8, Math.PI * 2, 0.85), 0, 0.7, 0, -1.1);
  (bowl.material as THREE.Material).side = THREE.DoubleSide;
  add(dish, at(cyl(0.08, 0.12, 0.7, 6, m.hullDark), 0, 0.35, 0), bowl);
  body.add(dish);
  const crane = at(new THREE.Group(), 2.35, 0.2, 2.35);
  add(
    crane,
    at(box(0.3, 4.8, 0.3, m.hazard), 0, 2.4, 0),
    at(box(0.22, 0.22, 4.2, m.paint), 0, 4.8, -1.3),
    at(box(0.5, 0.4, 0.6, m.hullDark), 0, 4.8, 0.9),
    at(cyl(0.015, 0.015, 2.5, 3, m.metal), 0, 3.6, -3.1),
    at(box(0.3, 0.2, 0.3, m.hullDark), 0, 2.35, -3.1),
  );
  body.add(crane);
  return {
    root,
    body,
    muzzles: [],
    height: 7,
    emitters: [],
    animate(dt, s) {
      crane.rotation.y = Math.sin(s.time * 0.25) * 1.2 + 0.4;
      dish.rotation.y += dt * 0.4;
      beacon.visible = Math.sin(s.time * 4) > 0.2;
    },
  };
}

function buildPower(m: TeamMaterials): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  slab(body, m, 4, 4);
  const towerPts: [number, number][] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    towerPts.push([0.62 + 0.42 * Math.pow(t - 0.68, 2) * 2.2, t * 3.4]);
  }
  const emitters: Model['emitters'] = [];
  for (const x of [-0.95, 0.95]) {
    const tw = at(lathe(towerPts, 20, m.concrete, 'cooltower'), x, 0.2, -0.75);
    (tw.material as THREE.Material).side = THREE.DoubleSide;
    body.add(tw);
    body.add(at(cyl(0.72, 0.72, 0.12, 20, m.paint, true), x, 3.0, -0.75));
    const e = marker(x, 3.7, -0.75);
    body.add(e);
    emitters.push({ obj: e, kind: 'steam' });
  }
  const coreMat = patchFog(
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(0.3, 0.9, 1.0), emissiveIntensity: 3 }),
    undefined,
    'plain',
  );
  add(
    body,
    at(rbox(3.4, 1.1, 1.3, 0.14, m.hull), 0, 0.75, 1.15),
    at(box(3.42, 0.14, 1.32, m.paint), 0, 1.15, 1.15),
    at(rbox(1.3, 0.5, 0.1, 0.03, coreMat), 0, 0.75, 1.82),
    at(cyl(0.12, 0.12, 2.0, 8, m.metal), 0, 1.5, 0.2, 0, 0, HALF_PI),
    at(cyl(0.12, 0.12, 1.4, 8, m.metal), 1.3, 1.0, 0.25, HALF_PI),
    at(cyl(0.12, 0.12, 1.4, 8, m.metal), -1.3, 1.0, 0.25, HALF_PI),
  );
  return {
    root,
    body,
    muzzles: [],
    height: 4,
    emitters,
    animate(_dt, s) {
      coreMat.emissiveIntensity = s.active === false ? 0.2 : 2.5 + Math.sin(s.time * 3) * 1.2;
    },
  };
}

function buildRefinery(m: TeamMaterials): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  slab(body, m, 6, 6);
  for (const [x, z, h] of [
    [-1.75, -1.55, 3.0],
    [-0.05, -1.85, 2.6],
  ]) {
    add(
      body,
      at(cyl(0.95, 0.95, h, 18, m.hull), x, h / 2 + 0.2, z),
      at(sphere(0.95, m.hull, 18, 8, Math.PI * 2, Math.PI / 2), x, h + 0.2, z),
      at(cyl(0.97, 0.97, 0.35, 18, m.crystal), x, h * 0.55, z),
      at(cyl(0.98, 0.98, 0.15, 18, m.paint), x, h * 0.85, z),
    );
  }
  const smoke = marker(2.3, 4.5, -2.1);
  add(
    body,
    at(rbox(2.3, 2.0, 2.4, 0.2, m.hull), 1.6, 1.2, -1.05),
    at(box(2.32, 0.2, 2.42, m.paint), 1.6, 1.9, -1.05),
    at(cyl(0.22, 0.28, 2.4, 10, m.hullDark), 2.3, 3.2, -2.1),
    at(box(1.0, 0.7, 0.06, m.glass), 1.6, 1.2, 0.17),
    at(cyl(0.18, 0.18, 2.6, 8, m.metal), -0.6, 0.6, 0.15, 0, 0, HALF_PI),
    at(box(3.0, 0.08, 2.2, m.concrete), 0, 0.24, 1.75),
    at(box(3.0, 0.1, 0.12, m.hazard), 0, 0.3, 0.7),
    at(box(0.12, 0.1, 2.2, m.hazard), 1.5, 0.3, 1.75),
    at(box(0.12, 0.1, 2.2, m.hazard), -1.5, 0.3, 1.75),
    smoke,
  );
  const chevrons: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const c = at(box(0.6, 0.04, 0.12, m.lightTeam), 0, 0.3, 2.5 - i * 0.55);
    chevrons.push(c);
    body.add(c);
  }
  return {
    root,
    body,
    muzzles: [],
    height: 4,
    emitters: [{ obj: smoke, kind: 'smoke' }],
    animate(_dt, s) {
      chevrons.forEach((c, i) => (c.visible = Math.floor(s.time * 3) % 3 !== i));
    },
  };
}

function buildBarracks(m: TeamMaterials): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  slab(body, m, 4, 4);
  const hut = mesh(cached('quonset', () => new THREE.CylinderGeometry(1.35, 1.35, 3.0, 18, 1, false, -HALF_PI, Math.PI)), m.hull);
  // Half-cylinder: axis along z, curved side up.
  at(hut, 0, 0.2, -0.3, -HALF_PI);
  body.add(hut);
  add(
    body,
    at(box(0.36, 0.08, 3.04, m.paint), 0, 1.53, -0.3),
    at(box(1.1, 1.0, 0.2, m.hullDark), 0, 0.7, 1.22),
    at(box(0.5, 0.1, 0.06, m.lightWarm), 0, 1.3, 1.33),
    at(box(2.5, 1.5, 0.1, m.hullDark), 0, 0.95, -1.78),
  );
  for (let i = 0; i < 5; i++) body.add(at(rbox(0.4, 0.22, 0.28, 0.08, m.cloth), -1.55 + (i % 2) * 0.05, 0.32 + Math.floor(i / 2) * 0.2, 1.2 - (i % 3) * 0.38));
  for (let i = 0; i < 4; i++) body.add(at(rbox(0.4, 0.22, 0.28, 0.08, m.cloth), 1.55, 0.32 + Math.floor(i / 2) * 0.2, 1.2 - (i % 2) * 0.4));
  const pole = at(cyl(0.03, 0.04, 3.2, 6, m.metal), 1.7, 1.8, -1.6);
  const flag = mesh(cached('flag', () => new THREE.PlaneGeometry(0.9, 0.55, 6, 1).translate(0.45, 0, 0)), m.paint, true);
  (flag.material as THREE.Material).side = THREE.DoubleSide;
  at(flag, 1.7, 3.1, -1.6);
  add(body, pole, flag);
  return {
    root,
    body,
    muzzles: [],
    height: 3.5,
    emitters: [],
    animate(_dt, s) {
      flag.rotation.y = Math.sin(s.time * 2.2) * 0.35 + 0.3;
    },
  };
}

function buildFactory(m: TeamMaterials): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  slab(body, m, 6, 6);
  const roof = mesh(cached('factoryRoof', () => new THREE.CylinderGeometry(2.45, 2.45, 4.4, 24, 1, false, -HALF_PI, Math.PI)), m.hullDark);
  roof.rotation.set(-HALF_PI, 0, 0);
  roof.scale.set(1, 1, 0.42);
  roof.position.set(0, 2.85, -0.6);
  const door = at(box(2.9, 2.1, 0.14, m.hullDark), 0, 1.25, 1.7);
  add(
    body,
    at(rbox(5.0, 2.7, 4.4, 0.22, m.hull), 0, 1.55, -0.6),
    roof,
    at(box(5.04, 0.3, 4.44, m.paint), 0, 2.55, -0.6),
    at(box(3.2, 2.3, 0.2, m.rubber), 0, 1.35, 1.6),
    at(box(3.3, 0.22, 0.16, m.hazard), 0, 2.6, 1.66),
    door,
    at(box(0.5, 0.12, 0.08, m.lightWarm), -1.0, 2.82, 1.68),
    at(box(0.5, 0.12, 0.08, m.lightWarm), 1.0, 2.82, 1.68),
    at(cyl(0.3, 0.3, 0.5, 10, m.metal), 1.3, 3.6, -1.3),
    at(cyl(0.3, 0.3, 0.5, 10, m.metal), -1.3, 3.6, -1.3),
    at(sphere(0.08, m.lightRed, 6, 6), 2.4, 2.98, -2.7),
    at(sphere(0.08, m.lightRed, 6, 6), -2.4, 2.98, -2.7),
    at(box(2.8, 0.06, 1.6, m.concrete), 0, 0.22, 2.2),
  );
  return {
    root,
    body,
    muzzles: [],
    height: 4,
    emitters: [],
    animate(_dt, s) {
      const o = s.doorOpen ?? 0;
      door.position.y = 1.25 + o * 2.0;
      door.scale.y = 1 - o * 0.85;
    },
  };
}

function buildUplink(m: TeamMaterials): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  slab(body, m, 4, 4);
  add(
    body,
    at(rbox(2.0, 1.1, 1.5, 0.12, m.hull), 0.7, 0.75, 0.9),
    at(box(2.02, 0.15, 1.52, m.paint), 0.7, 1.1, 0.9),
    at(box(0.9, 0.35, 0.06, m.glass), 0.7, 0.8, 1.66),
  );
  const tx = -0.5,
    tz = -0.5,
    H = 4.6;
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const leg = at(box(0.1, H, 0.1, m.metal), tx + sx * 0.42, H / 2 + 0.2, tz + sz * 0.42);
    leg.rotation.set(-sz * 0.08, 0, sx * 0.08);
    body.add(leg);
  }
  for (let i = 1; i <= 4; i++) {
    const y = (i / 5) * H + 0.2;
    const r = 0.42 * (1 - (i / 5) * 0.75) * 2;
    body.add(at(box(r, 0.06, 0.06, m.metal), tx, y, tz + r / 2));
    body.add(at(box(r, 0.06, 0.06, m.metal), tx, y, tz - r / 2));
    body.add(at(box(0.06, 0.06, r, m.metal), tx + r / 2, y, tz));
    body.add(at(box(0.06, 0.06, r, m.metal), tx - r / 2, y, tz));
  }
  const dish = at(new THREE.Group(), tx, H + 0.3, tz);
  const bowl = at(sphere(0.95, m.hull, 18, 8, Math.PI * 2, 0.8), 0, 0.2, 0.25, -1.25);
  (bowl.material as THREE.Material).side = THREE.DoubleSide;
  add(dish, bowl, at(cyl(0.02, 0.02, 0.9, 4, m.metal), 0, 0.5, 0.65, -0.3), at(sphere(0.07, m.lightTeam, 8, 6), 0, 0.8, 1.05));
  body.add(dish);
  const beacon = at(sphere(0.1, m.lightRed, 8, 6), tx, H + 1.5, tz);
  body.add(at(cyl(0.02, 0.02, 1.0, 4, m.metal), tx, H + 0.9, tz), beacon);
  return {
    root,
    body,
    muzzles: [],
    height: 6,
    emitters: [],
    animate(dt, s) {
      if (s.active !== false) dish.rotation.y += dt * 0.9;
      beacon.visible = Math.sin(s.time * 5) > 0;
    },
  };
}

function buildTower(m: TeamMaterials): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  add(body, at(cyl(0.88, 1.0, 1.4, 8, m.concrete), 0, 0.2, 0), at(cyl(0.9, 0.9, 0.14, 8, m.paint), 0, 0.82, 0), at(cyl(0.6, 0.75, 0.9, 8, m.hullDark), 0, 1.2, 0));
  const turret = at(new THREE.Group(), 0, 1.75, 0);
  const guns = new THREE.Group();
  add(guns, at(box(0.1, 0.1, 1.1, m.metal), 0.2, 0.1, 0.65), at(box(0.1, 0.1, 1.1, m.metal), -0.2, 0.1, 0.65));
  const mz1 = marker(0.2, 0.1, 1.25),
    mz2 = marker(-0.2, 0.1, 1.25);
  guns.add(mz1, mz2);
  add(
    turret,
    at(rbox(1.1, 0.55, 1.0, 0.14, m.hull), 0, 0.1, 0),
    at(rbox(0.7, 0.1, 0.6, 0.03, m.paint), 0, 0.4, -0.1),
    at(box(0.3, 0.08, 0.06, m.lightTeam), 0, 0.22, 0.51),
    guns,
  );
  body.add(turret);
  return {
    root,
    body,
    turret,
    muzzles: [mz1, mz2],
    height: 2.8,
    emitters: [],
    animate(_dt, s) {
      guns.position.z = -s.recoil * 0.12;
    },
  };
}

function buildCannon(m: TeamMaterials): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const crystalMat = m.crystal.clone();
  patchFog(crystalMat, undefined, 'plain');
  add(
    body,
    at(cyl(0.7, 1.0, 1.0, 6, m.hullDark), 0, 0.3, 0),
    at(cyl(0.3, 0.48, 2.8, 6, m.hull), 0, 2.2, 0),
    at(cyl(0.5, 0.5, 0.16, 6, m.paint), 0, 1.0, 0),
    at(cyl(0.38, 0.38, 0.14, 6, m.paint), 0, 3.2, 0),
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const fin = at(box(0.08, 2.2, 0.55, m.hullDark), Math.cos(a) * 0.45, 1.8, Math.sin(a) * 0.45);
    fin.rotation.y = -a;
    body.add(fin);
  }
  const focus = at(new THREE.Group(), 0, 4.0, 0);
  const shardGeo = cached('focusShard', () => new THREE.OctahedronGeometry(0.4, 0));
  const core = mesh(shardGeo, crystalMat);
  core.scale.set(1, 1.9, 1);
  focus.add(core);
  for (let i = 0; i < 3; i++) {
    const s = mesh(shardGeo, crystalMat);
    const a = (i / 3) * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.45, -0.25, Math.sin(a) * 0.45);
    s.scale.set(0.4, 0.9, 0.4);
    s.rotation.z = Math.cos(a) * 0.4;
    s.rotation.x = -Math.sin(a) * 0.4;
    focus.add(s);
  }
  const muzzle = marker(0, 0.6, 0);
  focus.add(muzzle);
  body.add(focus);
  return {
    root,
    body,
    turret: focus,
    muzzles: [muzzle],
    height: 5,
    emitters: [],
    animate(dt, s) {
      core.rotation.y += dt * (1 + (s.charge ?? 0) * 8);
      crystalMat.emissiveIntensity = s.active === false ? 0.3 : 1.5 + (s.charge ?? 0) * 10;
    },
  };
}

export function buildBuildingModel(type: BuildingType, team: Team): Model {
  const m = teamMaterials(team);
  switch (type) {
    case 'hq':
      return buildHQ(m);
    case 'power':
      return buildPower(m);
    case 'refinery':
      return buildRefinery(m);
    case 'barracks':
      return buildBarracks(m);
    case 'factory':
      return buildFactory(m);
    case 'uplink':
      return buildUplink(m);
    case 'tower':
      return buildTower(m);
    case 'cannon':
      return buildCannon(m);
  }
}
