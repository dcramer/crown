/**
 * The Tuskborn Marauder as a 3D model for the HD bake: the pilot's second unit, to see whether two peoples
 * part at HD. A hunched, broad orc in grey-green hide: a horned black helm with a team band, tusks up past
 * the cheeks, spiked pauldrons over bare arms, a team kilt, and a great axe on his shoulder.
 */
import * as THREE from 'three';
import { R } from '../doll';
import { LIGHT_CYAN } from '../mw';
import { ball, box, cyl, limb, toon, type Pose } from './kit';

export function marauder(team: number, pose: Pose): THREE.Group {
  const orc = toon(R.orc[2]),
    hide = toon(R.hide[1]),
    dark = toon(R.dark[1]),
    bone = toon(R.bone[2]),
    steel = toon(R.steel[2]),
    teamC = toon(team === 0 ? LIGHT_CYAN[1] : R.team[1]),
    wood = toon(R.wood[1]),
    ink = toon(0x1a1612);
  const root = new THREE.Group();
  root.scale.setScalar(1.25);
  const body = new THREE.Group();
  root.add(body);
  const walk = pose.act === 'walk' ? Math.sin((pose.f / 4) * Math.PI * 2) : 0;
  const bob = pose.act === 'walk' ? Math.abs(walk) * 0.05 : 0;

  // short thick legs in hide breeches, heavy boots, a wide stance
  for (const sd of [-1, 1]) {
    const leg = limb(0.62, 0.13, hide, box(0.24, 0.15, 0.34, dark));
    leg.position.set(sd * 0.19, 0.72, 0);
    leg.rotation.x = sd * walk * 0.4;
    body.add(leg);
  }
  // a team kilt, a hide jerkin over a barrel chest, hunched forward
  const kilt = cyl(0.36, 0.42, 0.3, teamC, 10);
  kilt.position.y = 0.7 + bob;
  body.add(kilt);
  const chest = new THREE.Group();
  chest.position.y = 0.85 + bob;
  chest.rotation.x = 0.22;
  body.add(chest);
  const torso = box(0.8, 0.62, 0.48, hide);
  torso.position.y = 0.33;
  chest.add(torso);
  const belly = box(0.6, 0.3, 0.06, orc);
  belly.position.set(0, 0.25, 0.25);
  chest.add(belly);
  // spiked black pauldrons
  for (const sd of [-1, 1]) {
    const pa = ball(0.22, dark);
    pa.scale.set(1.2, 0.8, 1.1);
    pa.position.set(sd * 0.46, 0.62, 0);
    chest.add(pa);
    for (const dz of [-0.08, 0.08]) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 5), bone);
      sp.position.set(sd * 0.5, 0.78, dz);
      chest.add(sp);
    }
  }
  // the head sunk between the shoulders and thrust forward: a broad jaw, tusks, a horned helm
  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.12);
  chest.add(head);
  const skull = ball(0.22, orc);
  skull.scale.set(1.1, 0.95, 1);
  head.add(skull);
  const jaw = box(0.36, 0.14, 0.24, orc);
  jaw.position.set(0, -0.12, 0.06);
  head.add(jaw);
  for (const sd of [-1, 1]) {
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.18, 5), bone);
    tusk.position.set(sd * 0.13, -0.04, 0.18);
    tusk.rotation.z = sd * -0.3;
    head.add(tusk);
    const eye = box(0.05, 0.035, 0.02, ink);
    eye.position.set(sd * 0.08, 0.04, 0.21);
    head.add(eye);
  }
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), dark);
  helm.position.y = 0.04;
  head.add(helm);
  const band = cyl(0.245, 0.245, 0.06, teamC, 12);
  band.position.y = 0.06;
  head.add(band);
  for (const sd of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 6), bone);
    horn.position.set(sd * 0.26, 0.2, 0);
    horn.rotation.z = sd * -0.7;
    head.add(horn);
  }
  // thick bare arms; the off arm swings, the axe arm carries the great axe
  const off = limb(0.5, 0.1, orc, ball(0.1, orc));
  off.position.set(-0.5, 0.55, 0);
  off.rotation.x = -walk * 0.35;
  chest.add(off);
  const arm = limb(0.5, 0.1, orc, ball(0.1, orc));
  arm.position.set(0.5, 0.55, 0);
  chest.add(arm);
  const axe = new THREE.Group();
  const haft = cyl(0.04, 0.04, 1.5, wood, 6);
  haft.position.y = 0.45;
  axe.add(haft);
  const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 12, 1, false, 0, Math.PI), steel);
  blade.rotation.z = Math.PI / 2;
  blade.position.set(0, 1.05, 0.02);
  axe.add(blade);
  axe.position.y = -0.5;
  arm.add(axe);

  if (pose.act === 'attack') {
    const a = [-2.6, -1.2, 0.6][Math.min(2, pose.f)];
    arm.rotation.x = a;
    chest.rotation.x = 0.22 + [0, 0.1, 0.25][Math.min(2, pose.f)];
  } else arm.rotation.x = walk * 0.25 - 0.2;

  if (pose.act === 'die') {
    const t = [0.35, 1.2, Math.PI / 2][Math.min(2, pose.f)];
    body.rotation.z = -t;
    body.position.set(pose.f === 0 ? 0 : -0.2, pose.f === 0 ? -0.05 : 0.25, 0);
  }
  return root;
}
