import * as THREE from 'three';
import type { XYZ } from '../core/vec';
import type { UnitSprite } from '../pixel/unitBatch';
import type { Stage } from '../pixel/mwBuildings';
import type { BuildingKey, Faction, Side, UnitKey } from '../core/defs';
import type { Anim } from './Entity';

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


const at = new THREE.Vector3();
/** Where a part of a model stands in the world (a muzzle, a chimney): drawing only, never a rule's input. */
function worldPos(o: THREE.Object3D, out: XYZ) {
  o.getWorldPosition(at);
  out.x = at.x;
  out.y = at.y;
  out.z = at.z;
  return out;
}

/** A building's look: a model that also shows its construction stage and its damage. */
export interface BuildingModel extends Model {
  setStage(st: Stage): void;
  setTint(k: number): void;
}

/** The colour a selection mark is drawn in, as this machine sees the side. */
export type RingKind = 'own' | 'ally' | 'enemy' | 'neutral';

/**
 * Where entities get their looks: pixel/art.ts when a game is drawn (render/GameView.ts hands it over), `bareArt`
 * when it's headless. Entities never import art themselves, and nothing here is read by a rule.
 */
export interface Art {
  unit(key: UnitKey, faction: Faction, team: Side): Model;
  building(key: BuildingKey, faction: Faction, team: Side, links?: number): BuildingModel;
  /** A selection mark, hidden until its entity is selected. */
  ring(kind: RingKind): THREE.LineSegments;
  /** Give a unit's mark the current shape (corner brackets, or compact bars in a crowd). */
  shapeRing(ring: THREE.LineSegments): void;
  /** Leave a dead unit's sprite lying on the field; `done` runs when it fades. */
  corpse(model: Model, done: (() => void) | null): void;
  /** Where a part of a model stands in the world (a muzzle, a chimney): drawing only, never a rule's input. */
  worldPos(o: THREE.Object3D, out: XYZ): XYZ;
}

/** Bare models and the world position of their parts, for both kinds of art. */
export const artBase = { worldPos };

const bareModel = (): BuildingModel => {
  const root = new THREE.Group(),
    body = new THREE.Object3D(),
    muzzle = new THREE.Object3D();
  root.add(body, muzzle);
  const nothing = () => {};
  return { root, body, muzzle, height: 1.5, emitters: [], animate: nothing, setStage: nothing, setTint: nothing };
};

/** A headless game's art: bare transforms with no sprite, sheet or texture behind them. */
export const bareArt: Art = {
  unit: bareModel,
  building: bareModel,
  ring: () => new THREE.LineSegments(),
  shapeRing: () => {},
  corpse: () => {},
  worldPos,
};
