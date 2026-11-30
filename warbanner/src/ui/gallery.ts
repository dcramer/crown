import * as THREE from 'three';
import { GameRenderer } from '../render/Renderer';
import { buildUnitModel, newAnim, type Model } from '../entities/unitModels';
import { buildBuildingModel } from '../entities/buildingModels';
import type { BuildingKey, Faction, UnitKey } from '../core/defs';
import { fowUniforms } from '../world/FogOfWar';

/** Debug view: every model for both factions on a grass plane. */
export function gallery(container: HTMLElement, which: 'units' | 'buildings') {
  fowUniforms.uFowOn.value = 0;
  const r = new GameRenderer(container);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3f7a26, roughness: 0.95 }));
  ground.receiveShadow = true;
  r.scene.add(ground);
  const models: Model[] = [];
  const units: UnitKey[] = ['worker', 'melee', 'ranged', 'cavalry', 'siege', 'caster', 'air', 'sapper', 'scout', 'tanker', 'destroyer', 'transport', 'battleship', 'submarine', 'critter'];
  const blds: BuildingKey[] = (new URLSearchParams(location.search).get('set') === 'new' ? ['workshop', 'chapel', 'refinery', 'foundry', 'wall', 'wall'] : ['hall', 'keep', 'castle', 'farm', 'barracks', 'mill', 'smith', 'stables', 'arcane', 'aviary', 'shipyard', 'oilrig', 'tower', 'guardtower', 'cannontower', 'goldmine', 'oilpatch']) as BuildingKey[];
  const factions: Faction[] = ['crown', 'horn'];
  factions.forEach((f, fi) => {
    if (which === 'units')
      units.forEach((k, i) => {
        const m = buildUnitModel(k, f, fi as 0 | 1);
        m.root.position.set((i % 8) * 4.5 - 16, m.flying ? 3 : 0, fi * 12 + Math.floor(i / 8) * 5.5 - 8);
        r.scene.add(m.root);
        models.push(m);
      });
    else
      blds.forEach((k, i) => {
        const m = buildBuildingModel(k, f, fi as 0 | 1, k === 'wall' ? (i % 2 ? 10 : 5) : 0);
        m.root.position.set((i % 6) * 10 - 25, 0, fi * 30 + Math.floor(i / 6) * 10 - 25);
        r.scene.add(m.root);
        models.push(m);
      });
  });
  const cam = r.camera;
  const q = new URLSearchParams(location.search);
  const dist = Number(q.get('d') ?? (which === 'units' ? 48 : 120));
  const fx = Number(q.get('x') ?? 0),
    fz = Number(q.get('z') ?? (which === 'units' ? 4 : 5));
  cam.position.set(fx, dist * 0.8, fz + dist * 0.62);
  cam.lookAt(fx, 0, fz);
  r.updateShadow(new THREE.Vector3(0, 0, 5), dist);
  const anim = newAnim();
  let last = performance.now();
  const loop = () => {
    requestAnimationFrame(loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    anim.time += dt;
    const phase = (anim.time % 1.6) / 1.6;
    models.forEach((m, i) => m.animate(dt, { ...anim, moving: i % 2 === 0, attack: i % 2 ? phase : -1, work: -1 }));
    r.render(dt);
  };
  loop();
  (window as unknown as { gal: unknown }).gal = { r, models };
}
