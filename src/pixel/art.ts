/**
 * The art a drawn game gives its entities' looks (render/model.ts `Art`): sprite models for units and
 * buildings, and corpses left lying (selection marks are render/SelectMarks.ts). render/GameView.ts makes one per game.
 */
import * as THREE from 'three';
import type { XYZ } from '../core/vec';
import type { Art, Model } from '../render/model';
import { buildingModel, unitModel } from './sprites';
import { leaveCorpse } from './corpses';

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
    corpse(model: Model, done) {
      if (model.sprite) leaveCorpse(scene, model.sprite, done);
      else done?.();
    },
  };
}
