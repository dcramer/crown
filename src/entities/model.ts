import * as THREE from 'three';
import type { XYZ } from '../core/vec';
import type { UnitSprite } from '../pixel/unitBatch';

/** Animation state an entity hands to its sprite each frame. */
export interface Anim {
  time: number;
  /** Which way it faces (radians; a unit's sim heading, handed over for its sprite row). */
  heading: number;
  moving: boolean;
  speed: number;
  /** Attack phase 0..1, or -1. */
  attack: number;
  /** Looping work phase 0..1, or -1. */
  work: number;
  /** Death progress 0..1. */
  dead: number;
  cargo: number;
}

/** What the simulation needs from an entity's visual. */
export interface Model {
  root: THREE.Group;
  body: THREE.Object3D;
  height: number;
  muzzle: THREE.Object3D;
  emitters: { obj: THREE.Object3D; kind: 'smoke' | 'fire' | 'magic' | 'steam' }[];
  animate: (dt: number, a: Anim) => void;
  setProgress?: (p: number) => void;
  /** A one-frame hit flash (presentation only; unit models). */
  flash?: () => void;
  /** Local selection, for posture only (unit models; view state, never read by the sim). */
  setSelected?: (on: boolean) => void;
  flying?: boolean;
  /** A unit's batched sprite (pixel/unitBatch.ts), drawn in place of meshes under the root. */
  sprite?: UnitSprite;
}

export const newAnim = (): Anim => ({ time: Math.random() * 10, heading: 0, moving: false, speed: 0, attack: -1, work: -1, dead: 0, cargo: 0 });

const at = new THREE.Vector3();
/** Where a part of a model stands in the world (a muzzle, a chimney): drawing only, never a rule's input. */
export function worldPos(o: THREE.Object3D, out: XYZ) {
  o.getWorldPosition(at);
  out.x = at.x;
  out.y = at.y;
  out.z = at.z;
  return out;
}
