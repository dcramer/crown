import * as THREE from 'three';
import type { Faction, Team, UnitKey } from '../core/defs';
import { mats, type Mats } from './materials';
import { dyn, mergeSiblings } from './merge';
import { add, at, blade, bow, box, cached, cone, cyl, group, HALF_PI, ico, kiteShield, marker, mesh, rbox, roundShield, sphere, torus } from './geom';

export interface Anim {
  time: number;
  moving: boolean;
  speed: number;
  /** Attack phase 0..1, or -1. */
  attack: number;
  /** Looping work phase 0..1, or -1. */
  work: number;
  carry: 'gold' | 'lumber' | 'oil' | null;
  /** Death progress 0..1. */
  dead: number;
  cargo: number;
}

export interface Model {
  root: THREE.Group;
  body: THREE.Object3D;
  height: number;
  muzzle: THREE.Object3D;
  emitters: { obj: THREE.Object3D; kind: 'smoke' | 'fire' | 'magic' | 'steam' }[];
  animate: (dt: number, a: Anim) => void;
  setProgress?: (p: number) => void;
  flying?: boolean;
}

export const newAnim = (): Anim => ({ time: Math.random() * 10, moving: false, speed: 0, attack: -1, work: -1, carry: null, dead: 0, cargo: 0 });

const ease = (t: number) => t * t * (3 - 2 * t);
const seg = (p: number, a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)));

// ---------------------------------------------------------------------------
// Humanoid rig

type Pose = 'melee' | 'bow' | 'throw' | 'cast' | 'work';

interface HumanoidOpts {
  m: Mats;
  horn: boolean;
  torso: THREE.Material;
  legs: THREE.Material;
  arms: THREE.Material;
  head: (h: THREE.Group, m: Mats) => void;
  right?: THREE.Object3D;
  left?: THREE.Object3D;
  back?: THREE.Object3D;
  robe?: THREE.Material;
  pose: Pose;
  bulk?: number;
  seated?: boolean;
  extra?: (torso: THREE.Group) => void;
}

interface Humanoid {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  armR: THREE.Group;
  armL: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  handR: THREE.Object3D;
  carryGold: THREE.Object3D;
  carryWood: THREE.Object3D;
  animate: (dt: number, a: Anim) => void;
}

function humanoid(o: HumanoidOpts): Humanoid {
  const { m } = o;
  const bulk = o.bulk ?? 1;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const legL = at(new THREE.Group(), -0.11 * bulk, 0.76, 0);
  const legR = at(new THREE.Group(), 0.11 * bulk, 0.76, 0);
  for (const leg of [legL, legR]) {
    add(leg, at(box(0.15 * bulk, 0.42, 0.17 * bulk, o.legs), 0, -0.2, 0), at(box(0.14 * bulk, 0.34, 0.15 * bulk, o.legs), 0, -0.55, 0), at(box(0.16 * bulk, 0.1, 0.24 * bulk, o.m.leather), 0, -0.71, 0.04));
    body.add(leg);
  }
  if (o.robe) {
    legL.visible = legR.visible = false;
    body.add(at(cyl(0.2 * bulk, 0.36 * bulk, 0.82, 10, o.robe), 0, 0.41, 0));
  }
  if (o.seated) {
    legL.rotation.set(-1.2, 0, -0.5);
    legR.rotation.set(-1.2, 0, 0.5);
  }
  const torso = at(new THREE.Group(), 0, 0.78, 0);
  if (o.horn) torso.rotation.x = 0.16;
  add(
    torso,
    at(rbox(0.44 * bulk, 0.55, 0.28 * bulk, 0.08, o.torso), 0, 0.28, 0),
    at(box(0.46 * bulk, 0.08, 0.3 * bulk, o.m.leather), 0, 0.04, 0),
    at(box(0.07, 0.07, 0.03, o.m.gold), 0, 0.04, 0.155 * bulk),
  );
  const head = at(new THREE.Group(), 0, 0.72, 0.02);
  head.scale.setScalar(1.3);
  head.add(sphere(0.15, o.m.skin, 12, 9));
  if (o.horn) {
    // snout + brow
    head.add(at(box(0.13, 0.09, 0.12, o.m.skin), 0, -0.04, 0.12));
    head.add(at(box(0.2, 0.04, 0.06, o.m.fur), 0, 0.05, 0.11));
  }
  o.head(head, m);
  torso.add(head);
  const shoulderY = 0.5;
  const armR = at(new THREE.Group(), 0.29 * bulk, shoulderY, 0);
  const armL = at(new THREE.Group(), -0.29 * bulk, shoulderY, 0);
  for (const arm of [armR, armL]) {
    add(arm, at(sphere(0.09 * bulk, o.arms, 8, 6), 0, 0, 0), at(box(0.12 * bulk, 0.3, 0.13 * bulk, o.arms), 0, -0.15, 0), at(box(0.11 * bulk, 0.26, 0.12 * bulk, o.arms), 0, -0.4, 0.0), at(sphere(0.06 * bulk, o.m.skin, 6, 5), 0, -0.55, 0));
    torso.add(arm);
  }
  const handR = marker(0, -0.55, 0);
  armR.add(handR);
  const handL = marker(0, -0.55, 0);
  armL.add(handL);
  if (o.right) {
    o.right.scale.multiplyScalar(1.2);
    handR.add(o.right);
  }
  if (o.left) {
    o.left.scale.multiplyScalar(1.25);
    handL.add(o.left);
  }
  if (o.back) torso.add(o.back);
  o.extra?.(torso);
  body.add(torso);

  const carryGold = at(group(at(sphere(0.2, m.leather, 8, 6), 0, 0, 0), at(sphere(0.07, m.goldOre, 6, 4), 0.05, 0.16, 0.05)), 0, 0.3, -0.26);
  carryGold.visible = false;
  const carryWood = group();
  for (let i = 0; i < 3; i++) carryWood.add(at(cyl(0.07, 0.07, 0.9, 6, m.wood), (i - 1) * 0.1, 0.62, -0.05 + (i % 2) * 0.08, 0, 0, HALF_PI));
  carryWood.visible = false;
  torso.add(carryGold, carryWood);

  const animate = (dt: number, a: Anim) => {
    const t = a.time;
    const walk = a.moving && !o.seated ? Math.sin(t * 10) : 0;
    if (!o.seated) {
      legL.rotation.x = walk * 0.7;
      legR.rotation.x = -walk * 0.7;
    }
    body.position.y = a.moving && !o.seated ? Math.abs(Math.cos(t * 10)) * 0.05 : 0;
    carryGold.visible = a.carry === 'gold';
    carryWood.visible = a.carry === 'lumber';
    let rR = -walk * 0.45 + 0.1,
      rL = walk * 0.45 + 0.1,
      zR = 0,
      zL = 0;
    torso.rotation.y = 0;
    const p = a.attack >= 0 ? a.attack : a.work;
    if (a.carry && p < 0) {
      rR = rL = -0.5;
    }
    if (p >= 0) {
      const pose = a.attack >= 0 ? o.pose : 'work';
      if (pose === 'melee' || pose === 'work') {
        rR = p < 0.45 ? 0.2 + (-2.7 - 0.2) * ease(seg(p, 0, 0.45)) : p < 0.6 ? -2.7 + 3.3 * ease(seg(p, 0.45, 0.6)) : 0.6 - 0.4 * seg(p, 0.6, 1);
        if (pose === 'work') rL = rR * 0.8;
        torso.rotation.y = p < 0.45 ? -0.25 * ease(seg(p, 0, 0.45)) : -0.25 + 0.4 * seg(p, 0.45, 0.65);
      } else if (pose === 'bow') {
        const draw = p < 0.5 ? ease(seg(p, 0, 0.4)) : 1 - seg(p, 0.5, 0.9);
        rL = -1.55 * Math.max(draw, 0.3);
        rR = -1.45 * Math.max(draw, 0.3);
        zR = 0.3 * draw;
        torso.rotation.y = -0.4 * draw;
      } else if (pose === 'throw') {
        rR = p < 0.45 ? 0.2 - 3.0 * ease(seg(p, 0, 0.45)) : p < 0.6 ? -2.8 + 2.0 * ease(seg(p, 0.45, 0.6)) : -0.8 + 0.9 * seg(p, 0.6, 1);
        rL = -0.6;
        torso.rotation.y = p < 0.45 ? -0.35 : 0.2;
      } else if (pose === 'cast') {
        const k = Math.sin(Math.min(1, p) * Math.PI);
        rR = -2.4 * k + 0.1;
        rL = -1.2 * k + 0.1;
      }
    }
    armR.rotation.set(rR, 0, zR + 0.06);
    armL.rotation.set(rL, 0, zL - 0.06);
    if (a.dead > 0) {
      root.rotation.x = -Math.min(1, a.dead * 3) * HALF_PI;
      root.position.y = -a.dead * 0.25;
    } else root.rotation.x = 0;
  };
  return { root, body, torso, armR, armL, legL, legR, handR, carryGold, carryWood, animate };
}

// ---------------------------------------------------------------------------
// Heads & props

const helmetCrown = (h: THREE.Group, m: Mats) => {
  h.add(at(sphere(0.175, m.steel, 12, 8, Math.PI * 0.55), 0, 0.02, 0));
  h.add(at(cyl(0.26, 0.26, 0.025, 14, m.steel), 0, 0.02, 0));
  h.add(at(box(0.03, 0.12, 0.05, m.steel), 0, -0.04, 0.16));
};
const hoodCrown = (h: THREE.Group, m: Mats) => {
  h.add(at(sphere(0.18, m.cloth, 12, 8, Math.PI * 0.62), 0, 0.01, -0.02));
  h.add(at(cone(0.12, 0.22, 8, m.cloth), 0, 0.1, -0.15, -1.1));
};
const capSerf = (h: THREE.Group, m: Mats) => {
  h.add(at(sphere(0.165, m.leather, 10, 6, Math.PI * 0.5), 0, 0.03, 0));
  h.add(at(cyl(0.21, 0.21, 0.02, 12, m.hay), 0, 0.04, 0));
};
const wizardHat = (h: THREE.Group, m: Mats) => {
  h.add(at(cyl(0.26, 0.26, 0.02, 16, m.cloth), 0, 0.08, 0));
  h.add(at(cone(0.15, 0.48, 12, m.cloth), 0, 0.32, -0.03, -0.18));
  h.add(at(torus(0.15, 0.02, Math.PI * 2, m.gold, 4, 16), 0, 0.11, 0, HALF_PI));
  h.add(at(box(0.16, 0.08, 0.02, m.white), 0, -0.11, 0.14));
};
const hornPair = (h: THREE.Group, m: Mats, big: number) => {
  for (const s of [-1, 1]) {
    const horn = torus(0.13 * big, 0.035 * big, Math.PI * 0.9, m.bone, 5, 10);
    horn.position.set(s * 0.12, 0.1, -0.02);
    horn.rotation.set(0, s > 0 ? -0.4 : Math.PI + 0.4, s * 0.6);
    h.add(horn);
  }
};
const hornHead = (big: number, extra?: (h: THREE.Group, m: Mats) => void) => (h: THREE.Group, m: Mats) => {
  hornPair(h, m, big);
  h.add(at(box(0.04, 0.04, 0.02, m.fire), 0.06, 0.02, 0.145), at(box(0.04, 0.04, 0.02, m.fire), -0.06, 0.02, 0.145));
  extra?.(h, m);
};

function halberd(m: Mats) {
  const g = group(at(cyl(0.022, 0.022, 2.1, 6, m.woodDark), 0, 0.55, 0), at(blade(0.18, 0.32, m.steel), 0.02, 1.4, 0, 0, HALF_PI), at(cone(0.035, 0.28, 6, m.steel), 0, 1.72, 0));
  g.rotation.x = 0;
  return group(at(g, 0, 0, 0.05, HALF_PI * 0.0));
}
function greatAxe(m: Mats) {
  const g = group(at(cyl(0.035, 0.035, 1.35, 6, m.woodDark), 0, 0.35, 0), at(blade(0.36, 0.56, m.steel), 0.02, 0.86, 0, 0, HALF_PI), at(blade(0.36, 0.56, m.steel), -0.02, 0.86, 0, 0, -HALF_PI), at(sphere(0.06, m.bone, 6, 4), 0, 1.05, 0));
  g.rotation.x = HALF_PI;
  return g;
}
function sword(m: Mats) {
  const g = group(at(box(0.06, 0.9, 0.02, m.steel), 0, 0.52, 0), at(box(0.24, 0.04, 0.05, m.gold), 0, 0.08, 0), at(cyl(0.025, 0.025, 0.16, 5, m.leather), 0, -0.02, 0));
  g.rotation.x = HALF_PI;
  return g;
}
function pick(m: Mats, horn: boolean) {
  const head = horn ? torus(0.2, 0.03, Math.PI * 0.8, m.bone, 4, 8) : torus(0.2, 0.025, Math.PI * 0.8, m.iron, 4, 8);
  head.rotation.z = Math.PI * 0.1;
  const g = group(at(cyl(0.022, 0.022, 0.8, 5, m.wood), 0, 0.2, 0), at(head, 0, 0.45, 0, 0, 0, 0));
  g.rotation.x = HALF_PI;
  return g;
}
function spear(m: Mats) {
  const g = group(at(cyl(0.018, 0.018, 1.5, 5, m.wood), 0, 0.3, 0), at(cone(0.04, 0.22, 5, m.bone), 0, 1.15, 0), at(box(0.12, 0.02, 0.02, m.cloth), 0, 0.95, 0));
  g.rotation.x = HALF_PI;
  g.scale.setScalar(0.62);
  return g;
}
function staff(m: Mats, horn: boolean) {
  const g = group(at(cyl(0.025, 0.03, 1.6, 6, m.woodDark), 0, 0.35, 0));
  if (horn) {
    g.add(at(sphere(0.1, m.bone, 8, 6), 0, 1.2, 0), at(ico(0.07, m.magic), 0, 1.33, 0));
    hornPair(g as THREE.Group, m, 0.7);
    g.children[g.children.length - 1].position.y += 1.15;
    g.children[g.children.length - 2].position.y += 1.15;
  } else {
    g.add(at(torus(0.1, 0.02, Math.PI * 2, m.gold, 4, 12), 0, 1.22, 0), at(ico(0.08, m.magic, 1), 0, 1.22, 0));
  }
  return g;
}

// ---------------------------------------------------------------------------
// Quadrupeds

function quadruped(o: { body: THREE.Material; len: number; h: number; w: number; leg: number; boar: boolean; m: Mats; barding?: THREE.Material }) {
  const g = new THREE.Group();
  const torso = at(new THREE.Group(), 0, o.leg + o.h * 0.35, 0);
  const trunk = sphere(0.5, o.body, 14, 10);
  trunk.scale.set(o.w, o.h, o.len);
  torso.add(trunk);
  if (o.barding) {
    const b = sphere(0.52, o.barding, 14, 8, Math.PI * 0.55);
    b.scale.set(o.w * 1.04, o.h * 1.06, o.len * 0.86);
    b.position.y = 0.02;
    torso.add(b);
  }
  const neck = at(new THREE.Group(), 0, o.h * 0.25, o.len * 0.42);
  if (o.boar) {
    const head = sphere(0.3, o.body, 10, 8);
    head.scale.set(0.9, 0.85, 1.2);
    neck.add(at(head, 0, -0.05, 0.22));
    neck.add(at(cyl(0.12, 0.14, 0.12, 8, o.m.black), 0, -0.1, 0.55, HALF_PI));
    for (const s of [-1, 1]) neck.add(at(cone(0.04, 0.3, 5, o.m.bone), s * 0.12, -0.02, 0.5, -0.6, 0, s * -0.4));
    for (let i = 0; i < 6; i++) torso.add(at(cone(0.05, 0.22, 4, o.m.fur), 0, o.h * 0.48, o.len * (0.35 - i * 0.12), -0.3));
    for (const s of [-1, 1]) neck.add(at(cone(0.06, 0.15, 4, o.body), s * 0.16, 0.18, 0.1, 0, 0, s * 0.4));
  } else {
    const n = cyl(0.13, 0.2, 0.75, 8, o.body);
    n.rotation.x = -0.6;
    neck.add(at(n, 0, 0.25, 0.12, 0.7));
    const head = rbox(0.2, 0.22, 0.52, 0.08, o.body);
    neck.add(at(head, 0, 0.58, 0.4, 0.45));
    for (const s of [-1, 1]) neck.add(at(cone(0.04, 0.12, 4, o.body), s * 0.06, 0.74, 0.28));
    neck.add(at(box(0.05, 0.35, 0.3, o.m.fur), 0, 0.42, 0.05, 0.7));
    if (o.barding) neck.add(at(rbox(0.22, 0.16, 0.36, 0.05, o.m.steel), 0, 0.66, 0.45, 0.45));
  }
  torso.add(neck);
  const tail = dyn(at(cone(0.06, 0.45, 5, o.boar ? o.body : o.m.fur), 0, 0.05, -o.len * 0.5, -2.4));
  torso.add(tail);
  g.add(torso);
  const legs: THREE.Group[] = [];
  for (const [sx, sz] of [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    const leg = at(new THREE.Group(), sx * o.w * 0.3, o.leg + 0.05, sz * o.len * 0.32);
    add(leg, at(box(0.13, o.leg * 0.55, 0.15, o.body), 0, -o.leg * 0.25, 0), at(box(0.1, o.leg * 0.5, 0.1, o.body), 0, -o.leg * 0.72, 0), at(box(0.12, 0.08, 0.14, o.m.black), 0, -o.leg + 0.02, 0.02));
    legs.push(leg);
    g.add(leg);
  }
  const gallop = (t: number, moving: boolean) => {
    const k = moving ? 1 : 0;
    const s = t * 11;
    legs[0].rotation.x = Math.sin(s) * 0.7 * k;
    legs[1].rotation.x = Math.sin(s + 0.6) * 0.7 * k;
    legs[2].rotation.x = Math.sin(s + Math.PI) * 0.7 * k;
    legs[3].rotation.x = Math.sin(s + Math.PI + 0.6) * 0.7 * k;
    torso.rotation.x = Math.sin(s) * 0.06 * k;
    torso.position.y = o.leg + o.h * 0.35 + Math.abs(Math.sin(s)) * 0.08 * k;
    neck.rotation.x = Math.sin(s + 1) * 0.1 * k;
    tail.rotation.x = -2.4 + Math.sin(t * 3) * 0.2;
  };
  return { g, torso, gallop, top: o.h * 0.5 };
}

// ---------------------------------------------------------------------------
// Units

function infantry(key: UnitKey, faction: Faction, m: Mats): Model {
  const horn = faction === 'horn';
  let h: Humanoid;
  let muzzleParent: THREE.Object3D;
  if (key === 'worker') {
    h = humanoid({ m, horn, torso: horn ? m.hide : m.leather, legs: horn ? m.fur : m.woodDark, arms: horn ? m.skin : m.canvas, head: horn ? hornHead(0.6) : capSerf, right: pick(m, horn), pose: 'work', bulk: horn ? 1.1 : 1 });
    if (!horn) h.torso.add(at(box(0.3, 0.3, 0.02, m.cloth), 0, 0.3, 0.15));
    else h.torso.add(at(box(0.48, 0.12, 0.32, m.cloth), 0, 0.12, 0));
  } else if (key === 'melee') {
    h = horn
      ? humanoid({ m, horn, torso: m.skin, legs: m.fur, arms: m.skin, head: hornHead(1.25), right: greatAxe(m), left: at(roundShield(0.26, m.paint, m.iron), 0, 0.05, 0.1), pose: 'melee', bulk: 1.25, extra: (t) => t.add(at(box(0.52, 0.18, 0.34, m.fur), 0, 0.5, 0), at(box(0.06, 0.6, 0.31, m.cloth), 0.05, 0.28, 0, 0, 0, 0.5), at(sphere(0.12, m.bone, 6, 5), 0.32, 0.52, 0), at(sphere(0.12, m.bone, 6, 5), -0.32, 0.52, 0)) })
      : humanoid({ m, horn, torso: m.steel, legs: m.iron, arms: m.steel, head: helmetCrown, right: halberd(m), left: at(kiteShield(m.paint, m.gold), 0, 0.1, 0.1), pose: 'melee', extra: (t) => t.add(at(box(0.36, 0.46, 0.03, m.cloth), 0, 0.2, 0.15), at(box(0.14, 0.14, 0.03, m.gold), 0, 0.32, 0.17), at(box(0.4, 0.5, 0.04, m.cloth), 0, 0.2, -0.17, 0.12)) });
  } else if (key === 'ranged') {
    const quiver = group(at(cyl(0.07, 0.07, 0.5, 8, m.leather), 0, 0, 0), at(box(0.12, 0.12, 0.06, m.feather), 0, 0.28, 0));
    quiver.position.set(0.12, 0.35, -0.18);
    quiver.rotation.z = 0.4;
    if (horn) {
      const bundle = group();
      for (let i = 0; i < 4; i++) bundle.add(at(cyl(0.015, 0.015, 1.2, 4, m.wood), (i - 1.5) * 0.04, 0, 0));
      bundle.position.set(0, 0.35, -0.2);
      bundle.rotation.z = 0.5;
      h = humanoid({ m, horn, torso: m.hide, legs: m.fur, arms: m.skin, head: hornHead(0.9, (hh, mm) => hh.add(at(box(0.04, 0.22, 0.02, mm.feather), 0.1, 0.2, -0.05, 0, 0, -0.3))), right: spear(m), back: bundle, pose: 'throw', bulk: 1.1, extra: (t) => t.add(at(box(0.46, 0.12, 0.32, m.cloth), 0, 0.42, 0)) });
    } else {
      const b = bow(m.woodDark, m.white);
      b.rotation.set(0, HALF_PI, 0);
      h = humanoid({ m, horn, torso: m.leather, legs: m.leather, arms: m.leather, head: hoodCrown, left: at(group(b), 0, 0, 0.05), back: quiver, pose: 'bow', extra: (t) => t.add(at(box(0.46, 0.2, 0.3, m.leather), 0, 0.45, 0)) });
    }
  } else {
    // caster
    h = horn
      ? humanoid({ m, horn, torso: m.black, legs: m.black, arms: m.black, robe: m.black, head: hornHead(1.1, (hh, mm) => hh.add(at(sphere(0.19, mm.cloth, 10, 7, Math.PI * 0.6), 0, 0.02, -0.03))), right: staff(m, true), pose: 'cast', bulk: 1.05, extra: (t) => t.add(at(box(0.48, 0.1, 0.32, m.cloth), 0, 0.44, 0), at(sphere(0.07, m.bone, 6, 5), 0.18, 0.2, 0.15), at(sphere(0.07, m.bone, 6, 5), -0.15, 0.25, 0.15)) })
      : humanoid({ m, horn, torso: m.cloth, legs: m.cloth, arms: m.cloth, robe: m.cloth, head: wizardHat, right: staff(m, false), pose: 'cast', extra: (t) => t.add(at(box(0.08, 0.5, 0.02, m.gold), 0, 0.28, 0.15), at(box(0.06, 0.25, 0.02, m.white), 0, -0.05, 0.16)) });
    // staff points up at rest
    h.handR.children[0]?.rotation.set(0, 0, 0);
  }
  if (key === 'melee' && !horn) h.handR.children[0].rotation.set(0, 0, 0);
  muzzleParent = h.handR;
  const muzzle = marker(0, -0.2, 0.3);
  muzzleParent.add(muzzle);
  if (horn) {
    // team colour as cloth trim, shaped per unit so each type has its own outline
    const belt = at(box(0.5, 0.09, 0.34, m.leather), 0, 0.03, 0);
    const buckle = at(sphere(0.06, m.bone, 6, 4), 0, 0.03, 0.18);
    if (key === 'melee') {
      // war-chief: one spiked bone pauldron, team loincloth, war-paint stripe
      h.torso.add(belt, buckle, at(box(0.3, 0.42, 0.03, m.cloth), 0, -0.2, 0.15, -0.08), at(box(0.3, 0.42, 0.03, m.cloth), 0, -0.2, -0.15, 0.08));
      h.torso.add(at(rbox(0.22, 0.12, 0.26, 0.05, m.iron), 0.32, 0.55, 0), at(cone(0.04, 0.22, 4, m.bone), 0.36, 0.7, 0.02, 0, 0, -0.5), at(cone(0.04, 0.2, 4, m.bone), 0.3, 0.7, -0.08, 0, 0, -0.3));
      h.torso.add(at(box(0.4, 0.06, 0.02, m.cloth), 0, 0.36, 0.152, 0, 0, 0.35));
    } else if (key === 'ranged') {
      // skirmisher: team sash across the chest, headband, bare shoulders
      h.torso.add(belt, at(box(0.09, 0.62, 0.03, m.cloth), 0, 0.25, 0.155, 0, 0, 0.7), at(box(0.09, 0.62, 0.03, m.cloth), 0, 0.25, -0.155, 0, 0, 0.7), at(box(0.22, 0.3, 0.03, m.cloth), 0, -0.18, 0.15));
      h.torso.add(at(torus(0.16, 0.03, Math.PI * 2, m.cloth, 4, 12), 0, 0.72, 0.02, HALF_PI));
    } else if (key === 'caster') {
      // hexer: team-coloured hood mantle over the black robe, bone fetishes
      h.torso.add(at(sphere(0.3, m.cloth, 10, 6, Math.PI * 0.45), 0, 0.5, 0), at(box(0.12, 0.6, 0.03, m.cloth), 0, 0.0, 0.17));
    } else if (key === 'worker') {
      h.torso.add(belt, at(box(0.3, 0.3, 0.03, m.cloth), 0, -0.16, 0.15));
    }
  } else if (key === 'worker') {
    h.torso.add(at(box(0.36, 0.36, 0.03, m.cloth), 0, 0.28, -0.16));
  }
  const scale = horn ? 1.45 : 1.37;
  h.root.scale.setScalar(scale);
  const outer = new THREE.Group();
  outer.add(h.root);
  return { root: outer, body: h.body, height: 1.9 * scale, muzzle, emitters: [], animate: h.animate };
}

function cavalry(faction: Faction, m: Mats): Model {
  const horn = faction === 'horn';
  const q = horn ? quadruped({ body: m.fur, len: 1.5, h: 0.75, w: 0.85, leg: 0.5, boar: true, m }) : quadruped({ body: m.horse, len: 1.6, h: 0.7, w: 0.62, leg: 0.85, boar: false, m, barding: m.cloth });
  const rider = horn
    ? humanoid({ m, horn, torso: m.skin, legs: m.fur, arms: m.skin, head: hornHead(1.1), right: greatAxe(m), pose: 'melee', seated: true, bulk: 1.15, extra: (t) => t.add(at(box(0.5, 0.16, 0.34, m.cloth), 0, 0.48, 0)) })
    : humanoid({ m, horn, torso: m.steel, legs: m.steel, arms: m.steel, head: (hh, mm) => { helmetCrown(hh, mm); hh.add(at(box(0.03, 0.18, 0.2, mm.cloth), 0, 0.2, 0)); }, right: sword(m), left: at(kiteShield(m.paint, m.gold), 0, 0.1, 0.1), pose: 'melee', seated: true, extra: (t) => t.add(at(box(0.3, 0.4, 0.02, m.cloth), 0, 0.2, 0.15)) });
  rider.root.position.set(0, q.top - 0.7, -0.05);
  q.torso.add(rider.root);
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.add(q.g);
  body.scale.setScalar(1.18);
  root.add(body);
  if (horn) q.torso.add(at(box(0.9, 0.06, 1.0, m.cloth), 0, 0.42, -0.1));
  const muzzle = marker(0, -0.2, 0.3);
  rider.handR.add(muzzle);
  return {
    root,
    body,
    height: 2.8,
    muzzle,
    emitters: [],
    animate(dt, a) {
      q.gallop(a.time, a.moving);
      rider.animate(dt, { ...a, moving: false, dead: 0 });
      if (a.dead > 0) {
        body.rotation.z = Math.min(1, a.dead * 3) * HALF_PI;
        body.position.y = -a.dead * 0.3;
      }
    },
  };
}

function siege(faction: Faction, m: Mats): Model {
  const horn = faction === 'horn';
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const wood = horn ? m.woodDark : m.wood;
  add(
    body,
    at(box(1.3, 0.16, 2.2, wood), 0, 0.55, 0),
    at(box(0.14, 0.14, 2.3, wood), 0.6, 0.45, 0),
    at(box(0.14, 0.14, 2.3, wood), -0.6, 0.45, 0),
    at(box(0.12, 1.1, 0.12, wood), 0.45, 1.1, 0.2, 0, 0, -0.15),
    at(box(0.12, 1.1, 0.12, wood), -0.45, 1.1, 0.2, 0, 0, 0.15),
    at(box(1.0, 0.12, 0.12, wood), 0, 1.6, 0.2),
    at(cyl(0.08, 0.08, 1.2, 6, m.iron), 0, 0.75, -0.3, 0, 0, HALF_PI),
  );
  const wheels: THREE.Object3D[] = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const w = group(at(cyl(0.36, 0.36, 0.12, 12, wood), 0, 0, 0, 0, 0, HALF_PI), at(torus(0.36, 0.04, Math.PI * 2, m.iron, 4, 14), 0, 0, 0, 0, HALF_PI, 0));
      at(w, sx * 0.72, 0.38, sz * 0.75);
      wheels.push(w);
      body.add(w);
    }
  const arm = at(new THREE.Group(), 0, 0.75, -0.3);
  const ammo = dyn(horn ? group(at(sphere(0.17, m.bone, 8, 6), 0, 0, 0), at(box(0.05, 0.05, 0.03, m.black), 0.06, 0.02, 0.15), at(box(0.05, 0.05, 0.03, m.black), -0.06, 0.02, 0.15)) : ico(0.18, m.stoneDark));
  add(arm, at(box(0.12, 0.12, 1.7, wood), 0, 0, 0.8), at(cyl(0.22, 0.16, 0.14, 8, m.leather), 0, 0.05, 1.62), at(ammo, 0, 0.2, 1.62));
  arm.rotation.x = 0.35;
  body.add(arm);
  if (horn) {
    body.add(at(sphere(0.18, m.bone, 8, 6), 0, 1.75, 0.2), at(cone(0.05, 0.3, 5, m.bone), 0.5, 0.75, 1.1, 0.8), at(cone(0.05, 0.3, 5, m.bone), -0.5, 0.75, 1.1, 0.8));
    hornPair(body as THREE.Group, m, 1.1);
    body.children[body.children.length - 1].position.set(-0.12, 1.85, 0.2);
    body.children[body.children.length - 2].position.set(0.12, 1.85, 0.2);
  } else {
    body.add(at(box(0.5, 0.35, 0.02, m.cloth), 0, 1.3, 0.27), at(box(0.12, 0.12, 0.03, m.gold), 0, 1.3, 0.285));
  }
  const muzzle = marker(0, 0.2, 1.62);
  arm.add(muzzle);
  return {
    root,
    body,
    height: 2,
    muzzle,
    emitters: [],
    animate(dt, a) {
      if (a.moving) for (const w of wheels) w.rotation.x += dt * a.speed * 2.5;
      // arm: rest tilted back (0.35) -> fling forward to -1.7 at phase 0.5
      const p = a.attack;
      if (p >= 0) arm.rotation.x = p < 0.5 ? 0.35 + 0.25 * seg(p, 0, 0.5) : p < 0.58 ? 0.6 - 2.4 * seg(p, 0.5, 0.58) : -1.8 + 2.15 * ease(seg(p, 0.58, 1));
      else arm.rotation.x = 0.35;
      ammo.visible = p < 0 || p < 0.55 || p > 0.95;
      if (a.dead > 0) {
        body.rotation.z = a.dead * 0.5;
        body.position.y = -a.dead * 0.6;
      }
    },
  };
}

function wingGeometry(len: number, chord: number, bat: boolean) {
  return cached(`wing${len},${chord},${bat}`, () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.05);
    if (bat) {
      s.lineTo(len * 0.5, chord * 0.35);
      s.lineTo(len, 0.1);
      s.lineTo(len * 0.8, -chord * 0.35);
      s.lineTo(len * 0.62, -chord * 0.15);
      s.lineTo(len * 0.45, -chord * 0.55);
      s.lineTo(len * 0.28, -chord * 0.3);
      s.lineTo(len * 0.12, -chord * 0.5);
      s.lineTo(0, -chord * 0.4);
    } else {
      s.lineTo(len * 0.6, chord * 0.2);
      s.lineTo(len * 1.0, -chord * 0.05);
      for (let i = 0; i < 6; i++) {
        const x = len * (1 - i * 0.15);
        s.lineTo(x - len * 0.05, -chord * (0.45 + (i % 2) * 0.12));
      }
      s.lineTo(0, -chord * 0.5);
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false });
    g.rotateX(HALF_PI);
    g.computeVertexNormals();
    return g;
  });
}

function flyer(faction: Faction, m: Mats): Model {
  const horn = faction === 'horn';
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const bodyMat = horn ? m.scale : m.feather;
  const trunk = sphere(0.5, bodyMat, 14, 10);
  trunk.scale.set(0.75, 0.6, 1.5);
  body.add(trunk);
  const wings: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const w = at(new THREE.Group(), s * 0.3, 0.1, 0.1);
    const inner = mesh(wingGeometry(1.4, 1.0, horn), horn ? m.scale : m.feather);
    if (s < 0) inner.scale.x = -1;
    w.add(inner);
    if (horn) {
      // bony spar
      const spar = cyl(0.04, 0.03, 1.4, 5, m.bone);
      spar.rotation.z = HALF_PI;
      spar.position.x = s * 0.7;
      w.add(spar);
    } else {
      // stacked scalloped feather fans: dark primaries under cream secondaries under tawny coverts
      inner.visible = false;
      const layers: [number, number, THREE.Material, number][] = [
        [1.55, 1.05, m.fur, -0.04],
        [1.2, 0.85, m.white, 0.0],
        [0.85, 0.6, m.feather, 0.04],
      ];
      for (const [len, chord, mat, y] of layers) {
        const f = mesh(wingGeometry(len, chord, false), mat);
        f.position.y = y;
        f.position.z = 0.05;
        if (s < 0) f.scale.x = -1;
        w.add(f);
      }
      const ridge = cyl(0.06, 0.035, 0.9, 6, m.feather);
      ridge.rotation.z = HALF_PI;
      ridge.position.set(s * 0.45, 0.06, 0.05);
      w.add(ridge);
    }
    wings.push(w);
    body.add(w);
  }
  const head = at(new THREE.Group(), 0, 0.35, 0.8);
  if (horn) {
    const neck = cyl(0.15, 0.22, 0.6, 8, m.scale);
    neck.rotation.x = 1.0;
    body.add(at(neck, 0, 0.2, 0.6));
    head.add(at(rbox(0.28, 0.24, 0.5, 0.08, m.scale), 0, 0, 0.15), at(box(0.24, 0.06, 0.4, m.bone), 0, -0.12, 0.2));
    hornPair(head, m, 1.0);
    head.add(at(box(0.05, 0.05, 0.02, m.fire), 0.08, 0.05, 0.4), at(box(0.05, 0.05, 0.02, m.fire), -0.08, 0.05, 0.4));
    for (let i = 0; i < 5; i++) body.add(at(cone(0.06, 0.2, 4, m.bone), 0, 0.3, 0.4 - i * 0.25, -0.4));
  } else {
    head.add(sphere(0.25, m.white, 12, 9), at(cone(0.09, 0.3, 6, m.gold), 0, -0.05, 0.3, HALF_PI + 0.3));
    head.add(at(box(0.05, 0.05, 0.02, m.black), 0.12, 0.06, 0.18), at(box(0.05, 0.05, 0.02, m.black), -0.12, 0.06, 0.18));
  }
  body.add(head);
  const tail = at(new THREE.Group(), 0, 0, -0.75);
  if (horn) {
    let prev: THREE.Object3D = tail;
    for (let i = 0; i < 4; i++) {
      const sgm = at(new THREE.Group(), 0, 0, -0.3);
      sgm.add(at(cyl(0.12 - i * 0.025, 0.14 - i * 0.025, 0.32, 6, m.scale), 0, 0, -0.15, HALF_PI));
      prev.add(sgm);
      prev = sgm;
    }
    prev.add(at(cone(0.12, 0.25, 3, m.bone), 0, 0, -0.3, -HALF_PI));
  } else {
    for (let i = 0; i < 5; i++) tail.add(at(box(0.12, 0.03, 0.55, i % 2 ? m.white : m.feather), (i - 2) * 0.1, 0, -0.2, 0, (i - 2) * 0.18, 0));
  }
  body.add(tail);
  for (const s of [-1, 1]) body.add(at(cone(0.06, 0.35, 5, horn ? m.scale : m.gold), s * 0.25, -0.35, 0.2, Math.PI - 0.4));
  // team-colour saddle blanket with trim
  body.add(at(box(0.95, 0.06, 0.8, m.cloth), 0, 0.3, 0.05, 0.08), at(box(1.0, 0.07, 0.08, m.gold), 0, 0.31, 0.45, 0.08), at(box(0.5, 0.4, 0.04, m.cloth), 0.48, 0.12, 0.05, 0, 0, 1.2), at(box(0.5, 0.4, 0.04, m.cloth), -0.48, 0.12, 0.05, 0, 0, -1.2));
  // rider
  const rider = humanoid({
    m,
    horn,
    torso: horn ? m.skin : m.steel,
    legs: horn ? m.fur : m.leather,
    arms: horn ? m.skin : m.steel,
    head: horn ? hornHead(1) : helmetCrown,
    right: horn ? spear(m) : spear(m),
    pose: 'throw',
    seated: true,
    extra: (t) => t.add(at(box(0.48, 0.16, 0.3, m.cloth), 0, 0.42, 0)),
  });
  rider.root.scale.setScalar(0.85);
  rider.root.position.set(0, -0.15, 0.05);
  body.add(rider.root);
  const muzzle = marker(0, 0, 0.45);
  head.add(muzzle);
  return {
    root,
    body,
    height: 1.4,
    muzzle,
    emitters: [],
    flying: true,
    animate(dt, a) {
      const t = a.time;
      const flap = Math.sin(t * (a.moving ? 7 : 4));
      wings[0].rotation.z = flap * 0.55;
      wings[1].rotation.z = -flap * 0.55;
      body.position.y = -flap * 0.12;
      tail.rotation.y = Math.sin(t * 2) * 0.15;
      head.rotation.x = a.attack >= 0 ? -0.3 * Math.sin(a.attack * Math.PI) : 0;
      rider.animate(dt, { ...a, moving: false, dead: 0 });
      if (a.dead > 0) {
        body.rotation.z = a.dead * 2;
        wings[0].rotation.z = 0.8;
        wings[1].rotation.z = -0.8;
      }
    },
  };
}

// --- ships -----------------------------------------------------------------

function hull(len: number, w: number, d: number, mat: THREE.Material) {
  // Unit-size boat (length 1, width 1, height 1) built by extruding a top-view
  // outline upward and tapering the keel, so the sides read from above.
  const geo = cached('hull2', () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.5);
    sh.bezierCurveTo(0.32, 0.32, 0.5, 0.1, 0.5, -0.12);
    sh.bezierCurveTo(0.5, -0.35, 0.44, -0.47, 0.36, -0.5);
    sh.lineTo(-0.36, -0.5);
    sh.bezierCurveTo(-0.44, -0.47, -0.5, -0.35, -0.5, -0.12);
    sh.bezierCurveTo(-0.5, 0.1, -0.32, 0.32, 0, 0.5);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 10, steps: 3 });
    g.rotateX(-Math.PI / 2); // extrusion now along +y, outline in x/z (bow towards -z)
    g.rotateY(Math.PI); // bow towards +z
    g.translate(0, -1, 0);
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i); // -1 (keel) .. 0 (gunwale)
      const k = 0.62 + 0.38 * Math.pow(1 + y, 0.6);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * (0.85 + 0.15 * (1 + y)));
      // sheer: raise bow and stern a little
      const z = p.getZ(i);
      if (y > -0.01) p.setY(i, y + Math.pow(Math.abs(z) * 2, 3) * 0.25);
    }
    g.computeVertexNormals();
    return g;
  });
  const g = mesh(geo, mat);
  g.scale.set(w, d, len);
  return g;
}

function ship(key: UnitKey, faction: Faction, m: Mats): Model {
  const horn = faction === 'horn';
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const wood = horn ? m.woodDark : m.wood;
  let len = 3.2,
    w = 1.4,
    masts = 1,
    cannons = 0,
    sailW = 1.6,
    sailH = 1.5;
  if (key === 'tanker') [len, w, masts] = [2.8, 1.5, 0];
  if (key === 'destroyer') [len, w, masts, cannons, sailW] = [3.4, 1.2, 1, 1, 1.4];
  if (key === 'transport') [len, w, masts, sailW, sailH] = [3.8, 1.9, 1, 2.0, 1.7];
  if (key === 'battleship') [len, w, masts, cannons, sailW, sailH] = [4.4, 2.0, 2, 3, 2.0, 1.9];
  const hl = hull(len, w, 0.85, wood);
  hl.position.y = 0.62;
  body.add(hl);
  body.add(at(box(w * 0.86, 0.06, len * 0.8, m.woodDark), 0, 0.6, -0.05));
  // gunwale stripe
  const stripe = hull(len * 1.015, w * 1.03, 0.14, m.paint);
  stripe.position.y = 0.56;
  body.add(stripe);
  if (horn) {
    // dragon / ram prow
    const neck = group();
    for (let i = 0; i < 5; i++) neck.add(at(cyl(0.1 - i * 0.012, 0.11 - i * 0.012, 0.3, 6, wood), 0, i * 0.24, i * i * 0.025, -0.15 * i));
    neck.add(at(rbox(0.22, 0.2, 0.42, 0.06, wood), 0, 1.25, 0.32), at(box(0.05, 0.05, 0.02, m.fire), 0.08, 1.3, 0.53), at(box(0.05, 0.05, 0.02, m.fire), -0.08, 1.3, 0.53));
    hornPair(neck as THREE.Group, m, 1.2);
    neck.children[neck.children.length - 1].position.set(0.1, 1.38, 0.25);
    neck.children[neck.children.length - 2].position.set(-0.1, 1.38, 0.25);
    neck.position.set(0, 0.35, len * 0.45);
    body.add(neck);
    for (let i = 0; i < 5; i++)
      for (const s of [-1, 1]) {
        const sh = roundShield(0.18, i % 2 ? m.paint : m.hide, m.iron);
        sh.position.set(s * w * 0.47, 0.42, (i - 2) * len * 0.15);
        sh.rotation.y = s * HALF_PI;
        body.add(sh);
      }
  } else {
    // stern castle
    body.add(at(box(w * 0.8, 0.5, len * 0.22, wood), 0, 0.6, -len * 0.36), at(box(w * 0.82, 0.08, len * 0.23, m.paint), 0, 0.86, -len * 0.36));
    body.add(at(box(w * 0.5, 0.12, 0.04, m.window), 0, 0.62, -len * 0.475));
    body.add(at(cyl(0.02, 0.02, 1.2, 4, m.woodDark), 0, 0.6, len * 0.5, 1.2));
  }
  const sails: THREE.Object3D[] = [];
  for (let i = 0; i < masts; i++) {
    const z = masts === 1 ? 0.15 : i === 0 ? len * 0.18 : -len * 0.12;
    const h = sailH * (i === 0 ? 1 : 0.85);
    body.add(at(cyl(0.05, 0.07, h + 1.2, 6, m.woodDark), 0, 0.4 + (h + 1.2) / 2, z));
    body.add(at(cyl(0.03, 0.03, sailW * 1.1, 5, m.woodDark), 0, 0.4 + h + 0.6, z, 0, 0, HALF_PI));
    const sail = mesh(
      cached(`sail${sailW},${h}`, () => {
        const g = new THREE.CylinderGeometry(sailW * 1.2, sailW * 1.2, h, 12, 1, true, -0.45, 0.9);
        g.translate(0, 0, -sailW * 1.2 + 0.25);
        return g;
      }),
      m.cloth,
    );
    dyn(sail);
    sail.position.set(0, 0.4 + h / 2 + 0.55, z);
    body.add(sail);
    sails.push(sail);
    // team stripe on crown sails
    if (!horn) {
      const emblem = mesh(cached(`emb${sailW},${h}`, () => new THREE.CylinderGeometry(sailW * 1.21, sailW * 1.21, h * 0.3, 12, 1, true, -0.2, 0.4).translate(0, 0, -sailW * 1.21 + 0.25)), m.cloth);
      emblem.position.copy(sail.position);
      body.add(emblem);
    } else {
      for (let k = 0; k < 2; k++) {
        const st = mesh(cached(`strp${sailW},${h}`, () => new THREE.CylinderGeometry(sailW * 1.21, sailW * 1.21, h * 0.14, 12, 1, true, -0.45, 0.9).translate(0, 0, -sailW * 1.21 + 0.25)), m.canvas);
        st.position.copy(sail.position);
        st.position.y += (k - 0.5) * h * 0.4;
        body.add(st);
      }
    }
    body.add(at(box(0.25, 0.18, 0.02, m.cloth), 0.13, 0.4 + h + 1.6, z));
  }
  if (key === 'tanker') {
    for (let i = 0; i < 4; i++) body.add(at(cyl(0.22, 0.22, 0.5, 10, m.wood), (i % 2 - 0.5) * 0.55, 0.62, (Math.floor(i / 2) - 0.5) * 0.7));
    body.add(at(box(0.7, 0.6, 0.6, wood), 0, 0.68, -len * 0.33), at(pyramidish(m), 0, 0.98, -len * 0.33));
  }
  if (key === 'transport') body.add(at(box(w * 0.7, 0.3, len * 0.4, m.woodDark), 0, 0.5, 0.2), at(box(w * 0.72, 0.04, len * 0.42, m.hide), 0, 0.66, 0.2));
  const guns: THREE.Object3D[] = [];
  for (let i = 0; i < cannons; i++)
    for (const s of [-1, 1]) {
      const c = cyl(0.07, 0.08, 0.5, 8, m.iron);
      c.rotation.z = HALF_PI;
      c.position.set(s * w * 0.45, 0.5, (i - (cannons - 1) / 2) * 0.7);
      body.add(c);
      guns.push(c);
    }
  if (key === 'battleship' && horn) {
    for (let i = 0; i < 6; i++) body.add(at(cone(0.08, 0.4, 4, m.iron), (i % 2 ? 1 : -1) * w * 0.5, 0.5, (Math.floor(i / 2) - 1) * 0.9, 0, 0, (i % 2 ? -1 : 1) * HALF_PI));
    body.add(at(cyl(0.25, 0.2, 0.3, 8, m.iron), 0, 0.6, len * 0.3), at(ico(0.16, m.fire), 0, 0.82, len * 0.3));
  }
  const muzzle = marker(0, 0.6, len * 0.4);
  body.add(muzzle);
  for (const c of body.children) if (c !== hl && c !== stripe) c.position.y += 0.24;
  return {
    root,
    body,
    height: 2.5,
    muzzle,
    emitters: [],
    animate(dt, a) {
      const t = a.time;
      body.position.y = Math.sin(t * 1.3) * 0.06;
      body.rotation.z = Math.sin(t * 0.9) * 0.035;
      body.rotation.x = Math.sin(t * 1.1 + 1) * 0.025 + (a.moving ? -0.02 : 0);
      for (const s of sails) s.scale.z = 1 + Math.sin(t * 2) * 0.05;
      if (a.dead > 0) {
        body.rotation.z = a.dead * 0.6;
        body.position.y = -a.dead * 2.5;
      }
    },
  };
}
function pyramidish(m: Mats) {
  const c = cone(0.55, 0.35, 4, m.roof);
  c.rotation.y = Math.PI / 4;
  return c;
}

function sheep(m: Mats): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const wool = ico(0.38, m.white, 1);
  wool.scale.set(0.9, 0.75, 1.15);
  wool.position.y = 0.48;
  body.add(wool);
  const head = at(group(at(rbox(0.2, 0.22, 0.28, 0.07, m.black), 0, 0, 0.1), at(ico(0.13, m.white, 0), 0, 0.1, 0.02)), 0, 0.58, 0.38);
  body.add(head);
  const legs: THREE.Object3D[] = [];
  for (const [sx, sz] of [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    const l = at(group(at(box(0.07, 0.3, 0.07, m.black), 0, -0.15, 0)), sx * 0.15, 0.32, sz * 0.22);
    legs.push(l);
    body.add(l);
  }
  return {
    root,
    body,
    height: 0.9,
    muzzle: head,
    emitters: [],
    animate(_dt, a) {
      const s = a.moving ? Math.sin(a.time * 12) * 0.5 : 0;
      legs[0].rotation.x = legs[3].rotation.x = s;
      legs[1].rotation.x = legs[2].rotation.x = -s;
      head.rotation.x = a.moving ? 0 : Math.max(0, Math.sin(a.time * 0.7)) * 0.6;
      if (a.dead > 0) body.rotation.z = Math.min(1, a.dead * 3) * HALF_PI;
    },
  };
}


// --- workshop units ---------------------------------------------------------

function sapper(faction: Faction, m: Mats): Model {
  const horn = faction === 'horn';
  const keg = group(at(cyl(0.22, 0.22, 0.42, 10, m.wood), 0, 0, 0), at(torus(0.22, 0.025, Math.PI * 2, m.iron, 4, 12), 0, 0.12, 0, HALF_PI), at(torus(0.22, 0.025, Math.PI * 2, m.iron, 4, 12), 0, -0.12, 0, HALF_PI), at(cyl(0.02, 0.02, 0.25, 4, m.black), 0.1, 0.3, 0, 0, 0, -0.4));
  const fuse = dyn(at(sphere(0.05, m.fire, 6, 4), 0.16, 0.42, 0));
  keg.add(fuse);
  keg.position.set(0, 0.32, -0.26);
  const h = humanoid({
    m,
    horn,
    torso: horn ? m.hide : m.leather,
    legs: horn ? m.fur : m.woodDark,
    arms: horn ? m.skin : m.leather,
    head: horn ? hornHead(0.5) : (hh, mm) => {
      hh.add(at(sphere(0.17, mm.iron, 10, 6, Math.PI * 0.55), 0, 0.03, 0));
      hh.add(at(box(0.24, 0.1, 0.04, mm.black), 0, 0.02, 0.15));
      hh.add(at(box(0.18, 0.16, 0.08, mm.hay), 0, -0.13, 0.11));
    },
    right: group(at(cyl(0.03, 0.03, 0.4, 5, m.woodDark), 0, 0.1, 0), at(sphere(0.06, m.fire, 6, 4), 0, 0.32, 0)),
    back: keg,
    pose: 'throw',
    bulk: 1.3,
    extra: (t) => t.add(at(box(0.6, 0.1, 0.35, m.cloth), 0, 0.42, 0)),
  });
  h.root.scale.set(1.25, 1.0, 1.25);
  const outer = new THREE.Group();
  outer.add(h.root);
  const muzzle = marker(0, 0.5, 0.3);
  outer.add(muzzle);
  return {
    root: outer,
    body: h.body,
    height: 1.5,
    muzzle,
    emitters: [],
    animate(dt, a) {
      h.animate(dt, a);
      fuse.scale.setScalar(0.8 + Math.abs(Math.sin(a.time * 14)) * 0.6);
    },
  };
}

function scout(faction: Faction, m: Mats): Model {
  const horn = faction === 'horn';
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  let animate: (dt: number, a: Anim) => void;
  if (horn) {
    const balloon = sphere(0.9, m.hide, 16, 12);
    balloon.scale.set(0.9, 0.85, 1.5);
    balloon.position.y = 1.1;
    body.add(balloon);
    for (let i = 0; i < 4; i++) body.add(at(box(0.04, 0.04, 2.6, m.leather), Math.sin(i * 1.57) * 0.82, 1.1, Math.cos(i * 1.57) * 0.1));
    body.add(at(cone(0.5, 0.6, 4, m.cloth), 0, 1.1, -1.45, -HALF_PI));
    const skull2 = group(at(sphere(0.2, m.bone, 8, 6), 0, 0, 0), at(box(0.05, 0.05, 0.02, m.black), 0.07, 0.02, 0.18), at(box(0.05, 0.05, 0.02, m.black), -0.07, 0.02, 0.18));
    skull2.position.set(0, 1.1, 1.38);
    body.add(skull2);
    const gondola = group(at(box(0.7, 0.3, 0.9, m.woodDark), 0, 0, 0), at(box(0.72, 0.06, 0.92, m.cloth), 0, 0.15, 0));
    gondola.position.y = -0.1;
    body.add(gondola);
    for (const [x, z] of [[-0.3, -0.35], [0.3, -0.35], [-0.3, 0.35], [0.3, 0.35]]) body.add(at(cyl(0.01, 0.01, 0.8, 3, m.black), x, 0.35, z));
    const prop = dyn(group(at(box(0.08, 0.7, 0.04, m.wood), 0, 0, 0), at(box(0.7, 0.08, 0.04, m.wood), 0, 0, 0)));
    prop.position.set(0, 0, -0.5);
    body.add(prop);
    animate = (dt, a) => {
      prop.rotation.z += dt * 18;
      body.position.y = Math.sin(a.time * 1.2) * 0.12;
      body.rotation.z = Math.sin(a.time * 0.8) * 0.05;
    };
  } else {
    const frame = group(at(rbox(0.5, 0.4, 1.4, 0.12, m.wood), 0, 0, 0), at(cone(0.24, 0.5, 8, m.gold), 0, 0, 0.95, HALF_PI), at(box(0.04, 0.5, 0.6, m.cloth), 0, 0.3, -0.7), at(box(0.8, 0.04, 0.3, m.canvas), 0, 0.05, -0.75));
    body.add(frame);
    const pilot = group(at(sphere(0.14, m.skin, 8, 6), 0, 0.3, 0.2), at(sphere(0.16, m.leather, 8, 6, Math.PI * 0.5), 0, 0.33, 0.2), at(box(0.2, 0.06, 0.05, m.window), 0, 0.32, 0.34));
    body.add(pilot);
    const wings: THREE.Group[] = [];
    for (const sgn of [-1, 1]) {
      const w = dyn(new THREE.Group());
      w.position.set(sgn * 0.25, 0.15, 0.1);
      const sp = cyl(0.025, 0.025, 1.6, 4, m.woodDark);
      sp.rotation.z = HALF_PI;
      sp.position.x = sgn * 0.8;
      const cloth = box(1.6, 0.02, 0.6, m.canvas);
      cloth.position.set(sgn * 0.8, 0, -0.25);
      const stripe = box(0.3, 0.025, 0.6, m.cloth);
      stripe.position.set(sgn * 1.3, 0, -0.25);
      w.add(sp, cloth, stripe);
      wings.push(w);
      body.add(w);
    }
    const prop = dyn(group(at(box(0.06, 0.8, 0.04, m.wood), 0, 0, 0)));
    prop.position.set(0, 0, 1.22);
    body.add(prop);
    animate = (dt, a) => {
      const f = Math.sin(a.time * 9);
      wings[0].rotation.z = f * 0.45;
      wings[1].rotation.z = -f * 0.45;
      prop.rotation.z += dt * 25;
      body.position.y = -f * 0.08;
    };
  }
  const muzzle = marker(0, 0, 0.6);
  body.add(muzzle);
  return {
    root,
    body,
    height: 1.6,
    muzzle,
    emitters: [],
    flying: true,
    animate(dt, a) {
      animate(dt, a);
      if (a.dead > 0) {
        body.rotation.z = a.dead * 2;
      }
    },
  };
}

function submarine(faction: Faction, m: Mats): Model {
  const horn = faction === 'horn';
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  let animate: (dt: number, a: Anim) => void;
  if (horn) {
    const shell = sphere(1.0, m.fur, 14, 8, Math.PI * 0.5);
    shell.scale.set(1.05, 0.55, 1.3);
    body.add(shell);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const plate = cyl(0.28, 0.32, 0.08, 6, m.hide);
      plate.position.set(Math.sin(a) * 0.55, 0.42, Math.cos(a) * 0.7);
      plate.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
      body.add(plate);
    }
    body.add(at(cyl(0.3, 0.34, 0.08, 6, m.hide), 0, 0.56, 0));
    const head = dyn(group(at(sphere(0.3, m.skin, 10, 8), 0, 0, 0), at(box(0.06, 0.06, 0.03, m.fire), 0.12, 0.08, 0.25), at(box(0.06, 0.06, 0.03, m.fire), -0.12, 0.08, 0.25), at(box(0.26, 0.05, 0.2, m.bone), 0, -0.12, 0.22)));
    head.position.set(0, 0.12, 1.4);
    body.add(head);
    const flippers: THREE.Object3D[] = [];
    for (const [x, z] of [[-0.95, 0.6], [0.95, 0.6], [-0.85, -0.7], [0.85, -0.7]]) {
      const f = dyn(at(box(0.6, 0.06, 0.3, m.skin), x, 0.02, z));
      flippers.push(f);
      body.add(f);
    }
    animate = (_dt, a) => {
      flippers.forEach((f, i) => (f.rotation.y = Math.sin(a.time * 3 + i) * 0.4));
      head.rotation.y = Math.sin(a.time * 0.7) * 0.25;
    };
  } else {
    const hullMesh = sphere(0.6, m.gold, 16, 10);
    hullMesh.scale.set(1.0, 0.7, 2.6);
    hullMesh.position.y = 0.05;
    body.add(hullMesh);
    for (let i = 0; i < 5; i++) body.add(at(torus(0.6, 0.03, Math.PI * 2, m.iron, 4, 18), 0, 0.05, -1.0 + i * 0.5, 0, 0, 0));
    body.add(at(rbox(0.45, 0.5, 0.7, 0.1, m.iron), 0, 0.5, 0.1), at(cyl(0.12, 0.12, 0.05, 10, m.window), 0, 0.5, 0.47, HALF_PI), at(cyl(0.03, 0.03, 0.7, 5, m.iron), 0.1, 0.9, 0.2), at(box(0.12, 0.05, 0.15, m.iron), 0.1, 1.25, 0.27));
    body.add(at(box(0.04, 0.5, 0.5, m.cloth), 0, 0.2, -1.55), at(box(0.9, 0.04, 0.35, m.iron), 0, 0.05, -1.4));
    const screw = dyn(group(at(box(0.5, 0.08, 0.04, m.iron), 0, 0, 0), at(box(0.08, 0.5, 0.04, m.iron), 0, 0, 0)));
    screw.position.set(0, 0.05, -1.65);
    body.add(screw);
    animate = (dt, a) => {
      if (a.moving) screw.rotation.z += dt * 15;
    };
  }
  const muzzle = marker(0, 0.3, 1.4);
  body.add(muzzle);
  return {
    root,
    body,
    height: 1.2,
    muzzle,
    emitters: [],
    animate(dt, a) {
      animate(dt, a);
      body.position.y = -0.3 + Math.sin(a.time * 1.1) * 0.05;
      if (a.dead > 0) body.position.y = -0.3 - a.dead * 2;
    },
  };
}

const UNIT_DOMAIN: Record<UnitKey, 'land' | 'air' | 'sea'> = { worker: 'land', melee: 'land', ranged: 'land', cavalry: 'land', siege: 'land', caster: 'land', air: 'air', tanker: 'sea', destroyer: 'sea', transport: 'sea', battleship: 'sea', sapper: 'land', scout: 'air', submarine: 'sea', critter: 'land' };

export function buildUnitModel(key: UnitKey, faction: Faction, team: Team | 2): Model {
  const m = mats(faction, team);
  let model: Model;
  switch (key) {
    case 'worker':
    case 'melee':
    case 'ranged':
    case 'caster':
      model = infantry(key, faction, m);
      break;
    case 'cavalry':
      model = cavalry(faction, m);
      break;
    case 'siege':
      model = siege(faction, m);
      break;
    case 'air':
      model = flyer(faction, m);
      break;
    case 'critter':
      model = sheep(mats('crown', 2));
      break;
    case 'sapper':
      model = sapper(faction, m);
      break;
    case 'scout':
      model = scout(faction, m);
      break;
    case 'submarine':
      model = submarine(faction, m);
      break;
    default:
      model = ship(key, faction, m);
  }
  // chunkier presence next to buildings (the classic sprites were big and bold)
  const boost = key === 'critter' ? 1.1 : UNIT_DOMAIN[key] === 'land' ? 1.3 : 1.12;
  model.root.scale.multiplyScalar(boost);
  model.height *= boost;
  mergeSiblings(model.root);
  model.root.updateMatrixWorld(true);
  const ws = new THREE.Vector3();
  model.root.traverse((o) => {
    const mm = o as THREE.Mesh;
    if (!mm.isMesh) return;
    if (!mm.geometry.boundingSphere) mm.geometry.computeBoundingSphere();
    mm.getWorldScale(ws);
    // tiny trim pieces don't need their own shadow draw
    mm.castShadow = mm.geometry.boundingSphere!.radius * Math.max(ws.x, ws.y, ws.z) > 0.22;
    mm.receiveShadow = true;
  });
  return model;
}
