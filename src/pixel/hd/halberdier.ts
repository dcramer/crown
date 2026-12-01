/**
 * The Lionguard Halberdier as a 3D model for the HD bake (bake.ts): the HD pilot unit. Built from plain
 * solids in the pixel art's materials, with four-step toon shading so it reads painted, not real: kettle
 * helm with a team plume, mail under a team tabard, steel pauldrons, a halberd held upright.
 * Poses: idle, a four-step walk, a three-step chop, and a three-step fall.
 */
import * as THREE from 'three';
import { R } from '../doll';
import { LIGHT_CYAN } from '../mw';

/** Four flat light bands: shaded, not modelled. */
let steps: THREE.DataTexture | null = null;
function toon(hex: number): THREE.MeshToonMaterial {
  if (!steps) {
    steps = new THREE.DataTexture(new Uint8Array([70, 70, 70, 255, 130, 130, 130, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 4, 1, THREE.RGBAFormat);
    steps.minFilter = steps.magFilter = THREE.NearestFilter;
    steps.needsUpdate = true;
  }
  return new THREE.MeshToonMaterial({ color: new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace), gradientMap: steps });
}

const box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (r0: number, r1: number, h: number, m: THREE.Material, seg = 10) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m);
const ball = (r: number, m: THREE.Material) => new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), m);

export type Pose = { act: 'idle' } | { act: 'walk'; f: number } | { act: 'attack'; f: number } | { act: 'die'; f: number };

/** A limb hung from a pivot at its top: rotate the pivot to swing it. */
function limb(len: number, r: number, m: THREE.Material, foot?: THREE.Mesh) {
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

export function halberdier(team: number, pose: Pose): THREE.Group {
  const steel = toon(R.steel[2]),
    dark = toon(R.iron[1]),
    mail = toon(R.iron[2]),
    teamC = toon(team === 0 ? LIGHT_CYAN[1] : R.team[1]),
    skin = toon(R.skin[2]),
    cloth = toon(R.cloth[1]),
    leather = toon(R.leather[1]),
    wood = toon(R.wood[2]);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  // the pixel Halberdier's height (about 2.75 world units on the full doll)
  root.scale.setScalar(1.25);

  const walk = pose.act === 'walk' ? Math.sin((pose.f / 4) * Math.PI * 2) : 0;
  const bob = pose.act === 'walk' ? Math.abs(walk) * 0.04 : 0;

  // legs: hip pivots, the stride swinging them
  for (const sd of [-1, 1]) {
    const leg = limb(0.8, 0.1, cloth, box(0.2, 0.14, 0.32, leather));
    (leg.children[1] as THREE.Mesh).position.z = 0.05;
    leg.position.set(sd * 0.14, 0.92, 0);
    leg.rotation.x = sd * walk * 0.45;
    body.add(leg);
  }
  // mail body, belt, team tabard front and back, pauldrons
  const torso = box(0.62, 0.66, 0.34, mail);
  torso.position.y = 1.25 + bob;
  body.add(torso);
  const belt = box(0.64, 0.08, 0.36, leather);
  belt.position.y = 0.96 + bob;
  body.add(belt);
  for (const z of [0.16, -0.16]) {
    const tab = box(0.4, 0.8, 0.03, teamC);
    tab.position.set(0, 1.15 + bob, z * 1.12);
    body.add(tab);
  }
  for (const sd of [-1, 1]) {
    const pa = ball(0.19, steel);
    pa.scale.set(1.15, 0.75, 1.05);
    pa.position.set(sd * 0.36, 1.55 + bob, 0);
    body.add(pa);
  }
  // head: face, kettle helm with a broad brim, a team plume
  // (heroic proportions, a head bigger than life: at life size the figure was a pin beside the pixel art)
  const head = ball(0.21, skin);
  head.position.y = 1.8 + bob;
  body.add(head);
  const crown = cyl(0.18, 0.21, 0.16, steel);
  crown.position.y = 2.04 + bob;
  body.add(crown);
  // (a narrow brim set high: in this projection a flat disc draws as a tall ellipse, and a wide brim at
  // the brow hid the whole face)
  const brim = cyl(0.25, 0.25, 0.04, steel, 14);
  brim.position.y = 1.95 + bob;
  body.add(brim);
  const plume = box(0.07, 0.16, 0.22, teamC);
  plume.position.set(0, 2.18 + bob, -0.02);
  body.add(plume);

  // arms: the off arm swings with the stride; the weapon arm holds the halberd
  const off = limb(0.52, 0.08, mail, ball(0.08, skin));
  off.position.set(-0.4, 1.52 + bob, 0);
  off.rotation.x = -walk * 0.4;
  body.add(off);
  const arm = limb(0.52, 0.08, mail, ball(0.08, skin));
  arm.position.set(0.4, 1.52 + bob, 0);
  body.add(arm);
  // the halberd hangs from the hand: shaft, axe blade, back spike, top spike
  const pole = new THREE.Group();
  const shaft = cyl(0.035, 0.035, 2.5, wood, 6);
  shaft.position.y = 0.6;
  pole.add(shaft);
  const blade = box(0.04, 0.36, 0.3, steel);
  blade.position.set(0, 1.65, 0.16);
  pole.add(blade);
  const spike = box(0.04, 0.07, 0.16, dark);
  spike.position.set(0, 1.65, -0.1);
  pole.add(spike);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 6), steel);
  tip.position.y = 2.0;
  pole.add(tip);
  pole.position.y = -0.5;
  arm.add(pole);

  if (pose.act === 'attack') {
    // raised back over the shoulder, swung through level, chopped down
    const a = [-2.3, -0.9, 0.7][Math.min(2, pose.f)];
    arm.rotation.x = a;
    pole.rotation.x = a < 0 ? 0.3 : 0.6;
    body.rotation.x = [0, 0.08, 0.15][Math.min(2, pose.f)];
  } else arm.rotation.x = walk * 0.2 - 0.1;

  if (pose.act === 'die') {
    // a stagger, then down on his side: across the view (fallen along the depth axis, this projection
    // stood him back up)
    const t = [0.35, 1.2, Math.PI / 2][Math.min(2, pose.f)];
    body.rotation.z = t;
    body.position.set(pose.f === 0 ? 0 : 0.2, pose.f === 0 ? -0.05 : 0.2, 0);
  }
  return root;
}
