/**
 * The dead linger on the field (presentation only). The sim drops a unit 5.5 s after it dies, and every
 * scan and the state hash would carry it if it stayed, so instead its body mesh, already on its last
 * death frame, is lifted off the model and left in the scene for about twenty seconds, fades, and then
 * hands over to the bones decal. A fixed pool: past MAX the oldest goes early. Headless games never call
 * in here, and nothing here is read back by the sim.
 */
import * as THREE from 'three';
import { PPU } from '../render/Renderer';

const HOLD = 20;
const FADE = 2;
const MAX = 160;

interface Corpse {
  mesh: THREE.Object3D;
  mat: THREE.MeshBasicMaterial;
  t: number;
  done: (() => void) | null;
}
const fields = new WeakMap<THREE.Scene, Corpse[]>();

/** Leave `body` (a unit model's sprite) lying where it is; `done` runs when it fades (the bones). */
export function leaveCorpse(scene: THREE.Scene, root: THREE.Object3D, body: THREE.Mesh, done: (() => void) | null) {
  let list = fields.get(scene);
  if (!list) fields.set(scene, (list = []));
  if (list.length >= MAX) finish(scene, list.shift()!);
  root.updateMatrixWorld(true);
  scene.attach(body);
  // on the art grid, as the frame loop snaps live models
  const p = body.position;
  p.set(Math.round(p.x * PPU) / PPU, Math.round(p.y * PPU) / PPU, Math.round(p.z * PPU) / PPU);
  const mat = body.material as THREE.MeshBasicMaterial;
  mat.transparent = true;
  // (a downed flyer drew over everything; on the ground it sorts with the rest)
  mat.depthTest = true;
  body.renderOrder = 1;
  list.push({ mesh: body, mat, t: 0, done });
}

function finish(scene: THREE.Scene, c: Corpse) {
  scene.remove(c.mesh);
  c.mat.map?.dispose();
  c.mat.dispose();
  c.done?.();
}

/** Age the lying dead (the frame loop's, with the drawn frame's dt). */
export function tickCorpses(scene: THREE.Scene, dt: number) {
  const list = fields.get(scene);
  if (!list?.length) return;
  for (let i = list.length - 1; i >= 0; i--) {
    const c = list[i];
    c.t += dt;
    if (c.t > HOLD) c.mat.opacity = Math.max(0, 1 - (c.t - HOLD) / FADE);
    if (c.t >= HOLD + FADE) {
      list.splice(i, 1);
      finish(scene, c);
    }
  }
}
