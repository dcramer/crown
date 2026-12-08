import type * as THREE from 'three';
import type { XYZ } from '../core/vec';
import type { UnitSprite } from '../pixel/unitBatch';
import type { Stage } from '../pixel/mwBuildings';
import type { BuildingKey, Faction, Side, UnitKey } from '../core/defs';
import type { Anim } from '../entities/Entity';

/** An entity's look (render/Looks.ts poses it from the sim each frame; the sim never sees it). */
export interface Model {
  root: THREE.Group;
  body: THREE.Object3D;
  emitters: { obj: THREE.Object3D; kind: 'smoke' | 'fire' | 'magic' | 'steam' }[];
  animate: (dt: number, a: Anim) => void;
  /** A one-frame hit flash (unit models). */
  flash?: () => void;
  /** Local selection, for posture only (unit models). */
  setSelected?: (on: boolean) => void;
  /** A form the sprite shows beyond its Anim: 'burrow' (dug in), 'seer' (an Oversneer), or '' (unit models). */
  setForm?: (form: string) => void;
  /** A unit's batched sprite (pixel/unitBatch.ts), drawn in place of meshes under the root. */
  sprite?: UnitSprite;
}

/** A building's look: a model that also shows its construction stage and its damage. */
export interface BuildingModel extends Model {
  setStage(st: Stage): void;
  setTint(k: number): void;
  /** A Council work rising: laid up to `k` of its height, the plan above (1: whole). */
  setRise?(k: number): void;
  /** A building coming down: `k` of its height sunk into its footprint, shaken `shake` art pixels sideways. */
  setSink?(k: number, shake: number): void;
}

/** The colour a selection mark is drawn in, as this machine sees the side (render/SelectMarks.ts). */
export type RingKind = 'own' | 'ally' | 'enemy' | 'neutral';

/** Where looks come from: pixel/art.ts, which render/GameView.ts hands to its Looks. */
export interface Art {
  /** `variant`: a look within the key (an uprooted ancient's building, an Empire unit's Age kit: render/Looks.ts `unitVariant`). */
  unit(key: UnitKey, faction: Faction, team: Side, variant?: string): Model;
  building(key: BuildingKey, faction: Faction, team: Side, links?: number): BuildingModel;
  /** Leave a dead unit's sprite lying on the field; `done` runs when it fades. */
  corpse(model: Model, done: (() => void) | null): void;
  /** Where a part of a model stands in the world (a chimney). */
  worldPos(o: THREE.Object3D, out: XYZ): XYZ;
}
