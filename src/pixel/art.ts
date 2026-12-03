/**
 * The art a drawn game gives its entities' looks (render/model.ts `Art`): sprite models for units and
 * buildings, selection marks, and corpses left lying. render/GameView.ts makes one per game.
 */
import * as THREE from 'three';
import type { XYZ } from '../core/vec';
import type { Art, Model, RingKind } from '../render/model';
import { buildingModel, unitModel } from './sprites';
import { leaveCorpse } from './corpses';

// selection marker: four corner brackets round the sprite, standing upright (x −½..½, y 0..1)
const B = 0.24;
const ringGeo = new THREE.BufferGeometry().setAttribute(
  'position',
  new THREE.Float32BufferAttribute(
    [
      [-0.5, 0, -0.5 + B, 0], [-0.5, 0, -0.5, B],
      [0.5, 0, 0.5 - B, 0], [0.5, 0, 0.5, B],
      [-0.5, 1, -0.5 + B, 1], [-0.5, 1, -0.5, 1 - B],
      [0.5, 1, 0.5 - B, 1], [0.5, 1, 0.5, 1 - B],
    ].flatMap(([x0, y0, x1, y1]) => [x0, y0, 0, x1, y1, 0]),
    3,
  ),
);
// compact mark for crowds and the 1× view: a short double bar over the head (an underline at the feet vanished into the grass)
const footGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.24, 0.9, 0, 0.24, 0.9, 0, -0.24, 0.875, 0, 0.24, 0.875, 0], 3));
let compactRings = false;
/** Switch unit selection marks between corner brackets and compact bars. */
export function setCompactRings(on: boolean) {
  compactRings = on;
}

const ringMats = new Map<RingKind, THREE.LineBasicMaterial>();
function ringMaterial(kind: RingKind) {
  let m = ringMats.get(kind);
  if (!m) {
    // own green, allies teal, foes red, the neutral world gold
    const c = kind === 'own' ? 0x38f048 : kind === 'ally' ? 0x40d0e0 : kind === 'enemy' ? 0xf04030 : 0xf0e060;
    // transparent pass, so renderOrder puts marks over the sprites (opaque ones drew first and were hidden)
    m = new THREE.LineBasicMaterial({ color: c, depthTest: false, depthWrite: false, transparent: true });
    ringMats.set(kind, m);
  }
  return m;
}

const at = new THREE.Vector3();

export function pixelArt(scene: THREE.Scene): Art {
  return {
    worldPos(o: THREE.Object3D, out: XYZ) {
      o.getWorldPosition(at);
      out.x = at.x;
      out.y = at.y;
      out.z = at.z;
      return out;
    },
    unit: unitModel,
    building: buildingModel,
    ring(kind) {
      const r = new THREE.LineSegments(ringGeo, ringMaterial(kind));
      r.visible = false;
      r.renderOrder = 60;
      r.frustumCulled = false;
      return r;
    },
    shapeRing(ring) {
      ring.geometry = compactRings ? footGeo : ringGeo;
    },
    corpse(model: Model, done) {
      if (model.sprite) leaveCorpse(scene, model.sprite, done);
      else done?.();
    },
  };
}
