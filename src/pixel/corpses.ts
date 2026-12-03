/**
 * The dead linger on the field (presentation only). The sim drops a unit 5.5 s after it dies, and every
 * scan and the state hash would carry it if it stayed, so instead its sprite, already on its last death
 * frame, is cut loose from the model and left lying for about twenty seconds, darkens and crumbles, then hands over
 * to the bones decal. A fixed pool: past MAX the oldest goes early. Headless games never call in here,
 * and nothing here is read back by the sim.
 */
import type * as THREE from 'three';
import type { UnitSprite } from './unitBatch';

const HOLD = 20;
const FADE = 2;
const MAX = 160;

interface Corpse {
  sprite: UnitSprite;
  t: number;
  done: (() => void) | null;
}
const fields = new WeakMap<THREE.Scene, Corpse[]>();

/** Leave a unit's sprite lying where it is; `done` runs when it fades (the bones). */
export function leaveCorpse(scene: THREE.Scene, sprite: UnitSprite, done: (() => void) | null) {
  let list = fields.get(scene);
  if (!list) fields.set(scene, (list = []));
  if (list.length >= MAX) finish(list.shift()!);
  // on the art grid, as the frame loop snaps live models
  sprite.leave();
  list.push({ sprite, t: 0, done });
}

function finish(c: Corpse) {
  c.sprite.gone = true;
  c.done?.();
}

/** Age the lying dead (the frame loop's, with the drawn frame's dt). */
export function tickCorpses(scene: THREE.Scene, dt: number) {
  const list = fields.get(scene);
  if (!list?.length) return;
  for (let i = list.length - 1; i >= 0; i--) {
    const c = list[i];
    c.t += dt;
    // in eighths, so the darkening and the crumbling go in visible steps (pixel/unitBatch.ts draws the fade)
    if (c.t > HOLD) c.sprite.opacity = Math.max(0, Math.ceil((1 - (c.t - HOLD) / FADE) * 8) / 8);
    if (c.t >= HOLD + FADE) {
      list.splice(i, 1);
      finish(c);
    }
  }
}
