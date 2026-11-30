import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BUILDINGS, UNITS, type BuildingType, type UnitType } from '../core/defs';
import { buildBuildingModel, buildUnitModel } from '../entities/models';
import { fowUniforms } from '../world/FogOfWar';

/** Renders real 3D thumbnails of every unit/building for the build sidebar. */
export function renderIcons(): Record<string, string> {
  const W = 192,
    H = 144;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  const key = new THREE.DirectionalLight(0xfff0dd, 3);
  key.position.set(-4, 8, 6);
  const rim = new THREE.DirectionalLight(0x88bbff, 2.5);
  rim.position.set(5, 3, -6);
  scene.add(key, rim, new THREE.AmbientLight(0x404858, 1));
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 200);

  const prevFow = fowUniforms.uFowOn.value;
  fowUniforms.uFowOn.value = 0;
  const out: Record<string, string> = {};
  const shoot = (id: string, model: THREE.Object3D) => {
    scene.add(model);
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    box.min.y = Math.max(box.min.y, 0);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const radius = size.length() * 0.5;
    const dist = radius / Math.sin(THREE.MathUtils.degToRad(15)) * 0.82;
    const dir = new THREE.Vector3(0.75, 0.62, 1).normalize();
    camera.position.copy(center).addScaledVector(dir, dist);
    camera.lookAt(center);
    renderer.render(scene, camera);
    out[id] = renderer.domElement.toDataURL('image/png');
    scene.remove(model);
  };
  for (const t of Object.keys(UNITS) as UnitType[]) {
    const m = buildUnitModel(t, 0);
    m.animate(0, { time: 1, moving: false, speed: 0, recoil: 0, cargo: 0.8 });
    if (m.turret) m.turret.rotation.y = 0;
    shoot(t, m.root);
  }
  for (const t of Object.keys(BUILDINGS) as BuildingType[]) {
    const m = buildBuildingModel(t, 0);
    m.animate(0, { time: 1, moving: false, speed: 0, recoil: 0, active: true });
    shoot(t, m.root);
  }
  fowUniforms.uFowOn.value = prevFow;
  pmrem.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
