import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Mark an object (and its subtree) as animated so it is never merged. */
export function dyn<T extends THREE.Object3D>(o: T): T {
  o.userData.dyn = true;
  return o;
}

function prep(g: THREE.BufferGeometry, m: THREE.Matrix4) {
  let geo = g.index ? g.toNonIndexed() : g.clone();
  for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name);
  if (!geo.getAttribute('uv')) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count * 2), 2));
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  geo.applyMatrix4(m);
  if (m.determinant() < 0) {
    // mirrored transform flips triangle winding; swap two vertices per triangle
    for (const name of Object.keys(geo.attributes)) {
      const a = geo.getAttribute(name) as THREE.BufferAttribute;
      const n = a.itemSize;
      const arr = a.array as Float32Array;
      for (let t = 0; t < a.count; t += 3)
        for (let k = 0; k < n; k++) {
          const i1 = (t + 1) * n + k,
            i2 = (t + 2) * n + k;
          const tmp = arr[i1];
          arr[i1] = arr[i2];
          arr[i2] = tmp;
        }
    }
  }
  geo.morphAttributes = {};
  return geo;
}

function isStatic(o: THREE.Object3D, stop: THREE.Object3D) {
  for (let p: THREE.Object3D | null = o; p && p !== stop; p = p.parent) if (p.userData.dyn || p.userData.flag) return false;
  return true;
}

function bake(meshes: THREE.Mesh[], into: THREE.Object3D, rel: (m: THREE.Mesh) => THREE.Matrix4) {
  const byMat = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; shadow: boolean }>();
  for (const m of meshes) {
    const mat = m.material as THREE.Material;
    const e = byMat.get(mat) ?? { geos: [], shadow: false };
    e.geos.push(prep(m.geometry, rel(m)));
    e.shadow ||= m.castShadow;
    byMat.set(mat, e);
  }
  for (const m of meshes) m.parent?.remove(m);
  for (const [mat, e] of byMat) {
    const merged = mergeGeometries(e.geos, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = e.shadow;
    mesh.receiveShadow = true;
    into.add(mesh);
  }
}

/** Flatten every static mesh under `root` into one mesh per material (buildings). */
export function flattenStatic(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as unknown as THREE.InstancedMesh).isInstancedMesh && isStatic(m, root) && !m.children.length) meshes.push(m);
  });
  if (meshes.length < 2) return;
  bake(meshes, root, (m) => new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
  // prune empty groups
  const empty: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o !== root && !(o as THREE.Mesh).isMesh && o.children.length === 0 && !o.userData.dyn && o.type === 'Group') empty.push(o);
  });
  for (const o of empty) o.parent?.remove(o);
}

/** Merge leaf meshes that share a parent (keeps rig joints animatable). */
export function mergeSiblings(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const parents = new Set<THREE.Object3D>();
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.parent && !o.children.length) parents.add(o.parent);
  });
  for (const p of parents) {
    if (p.userData.dyn) continue;
    const leaves = p.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh && !c.children.length && !c.userData.dyn && c.visible);
    if (leaves.length < 2) continue;
    bake(leaves, p, (m) => m.matrix.clone());
  }
}
