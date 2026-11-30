import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createNoise2D } from 'simplex-noise';
import { GameMap, N, TILE } from './GameMap';
import { patchFog } from './FogOfWar';
import { mulberry32 } from '../core/util';

function vc(geo: THREE.BufferGeometry, top: THREE.Color, bottom: THREE.Color, y0: number, y1: number) {
  // weld so canopies shade smoothly (painted look rather than faceted)
  const base = new THREE.BufferGeometry();
  base.setAttribute('position', geo.getAttribute('position'));
  if (geo.index) base.setIndex(geo.index);
  const g = mergeVertices(base, 1e-3);
  g.computeVertexNormals();
  const pos = g.getAttribute('position');
  const c = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, (pos.getY(i) - y0) / (y1 - y0)));
    tmp.copy(bottom).lerp(top, t);
    // painterly per-vertex leaf variation
    const v = 0.86 + ((Math.sin(pos.getX(i) * 12.9 + pos.getY(i) * 78.2 + pos.getZ(i) * 37.7) * 43758.5) % 1 + 1) % 1 * 0.28;
    tmp.multiplyScalar(v);
    c[i * 3] = tmp.r;
    c[i * 3 + 1] = tmp.g;
    c[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

function jitter(geo: THREE.BufferGeometry, amt: number, seed: number) {
  const rng = mulberry32(seed);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const map = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const k = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let o = map.get(k);
    if (!o) {
      o = [(rng() - 0.5) * amt, (rng() - 0.5) * amt, (rng() - 0.5) * amt];
      map.set(k, o);
    }
    pos.setXYZ(i, pos.getX(i) + o[0], pos.getY(i) + o[1], pos.getZ(i) + o[2]);
  }
  return geo;
}

function pine(): THREE.BufferGeometry {
  const bark = new THREE.Color(0.2, 0.12, 0.06);
  const parts = [vc(new THREE.CylinderGeometry(0.1, 0.16, 1.0, 6).translate(0, 0.5, 0), bark, bark.clone().multiplyScalar(0.6), 0, 1)];
  const dark = new THREE.Color(0.025, 0.09, 0.035),
    light = new THREE.Color(0.09, 0.24, 0.07);
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const r = 1.05 - i * 0.22;
    const h = 1.25 - i * 0.12;
    const y = 0.7 + i * 0.62;
    const cone = jitter(new THREE.ConeGeometry(r, h, 9, 2).translate(0, y + h / 2, 0), 0.12, i + 1);
    parts.push(vc(cone, light.clone().multiplyScalar(1 + i * 0.12), dark, y, y + h));
  }
  return mergeGeometries(parts)!;
}

function oak(): THREE.BufferGeometry {
  const bark = new THREE.Color(0.24, 0.15, 0.08);
  const parts = [vc(new THREE.CylinderGeometry(0.13, 0.2, 1.3, 6).translate(0, 0.65, 0), bark, bark.clone().multiplyScalar(0.6), 0, 1.3)];
  const dark = new THREE.Color(0.04, 0.12, 0.03),
    light = new THREE.Color(0.18, 0.34, 0.07);
  const blobs: [number, number, number, number][] = [
    [0, 1.95, 0, 0.95],
    [0.55, 1.65, 0.25, 0.68],
    [-0.5, 1.7, -0.2, 0.66],
    [0.15, 2.45, -0.25, 0.65],
    [-0.25, 2.25, 0.4, 0.55],
  ];
  blobs.forEach(([x, y, z, r], i) => {
    const s = jitter(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), 0.14, i + 7);
    parts.push(vc(s, light, dark, y - r, y + r));
  });
  return mergeGeometries(parts)!;
}

function stump(): THREE.BufferGeometry {
  const c = new THREE.Color(0.06, 0.035, 0.018);
  const top = new THREE.Color(0.16, 0.1, 0.05);
  return vc(new THREE.CylinderGeometry(0.2, 0.26, 0.3, 7).translate(0, 0.15, 0), top, c, 0.25, 0.3);
}

interface TreeInst {
  mesh: number; // 0 pine, 1 oak
  idx: number;
  matrix: THREE.Matrix4;
}

/** Instanced forest. Trees can be chopped down (become stumps). */
export class Forest {
  readonly group = new THREE.Group();
  private meshes: THREE.InstancedMesh[] = [];
  private stumps: THREE.InstancedMesh;
  private byTile = new Map<number, TreeInst[]>();
  private stumpIdx = new Map<number, number>();
  private shake = new Map<number, number>();
  readonly uniforms = { uTime: { value: 0 } };
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(private map: GameMap) {
    const rng = mulberry32(99);
    const kindNoise = createNoise2D(mulberry32(5));
    const mat = patchFog(
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 }),
      (shader) => {
        shader.uniforms.uTime = this.uniforms.uTime;
        shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
            float sway = (sin(uTime * 1.4 + ph) * 0.6 + sin(uTime * 2.3 + ph * 1.7) * 0.4) * 0.045 * max(0.0, position.y - 0.9);
            transformed.x += sway;
            transformed.z += sway * 0.5;
          #endif`,
        );
      },
      'tree',
    );
    const geos = [pine(), oak()];
    const lists: { m: THREE.Matrix4; c: THREE.Color; tile: number }[][] = [[], []];
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    for (let tz = 0; tz < N; tz++)
      for (let tx = 0; tx < N; tx++) {
        if (!map.hasTree(tx, tz)) continue;
        const tile = tz * N + tx;
        let edge = false;
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!map.hasTree(tx + dx, tz + dz)) edge = true;
        const kind = edge && rng() < 0.65 ? 0 : kindNoise(tx * 0.09, tz * 0.09) + (rng() - 0.5) * 0.6 > 0.05 ? 1 : 0;
        const count = rng() < 0.45 ? 2 : 1;
        for (let k = 0; k < count; k++) {
          const ox = count === 1 ? 0.5 + (rng() - 0.5) * 0.5 : 0.3 + rng() * 0.4;
          const oz = count === 1 ? 0.5 + (rng() - 0.5) * 0.5 : k === 0 ? 0.25 + rng() * 0.2 : 0.6 + rng() * 0.2;
          const x = (tx + ox) * TILE,
            z = (tz + oz) * TILE;
          const s = (count === 1 ? 1.25 : 0.98) * (0.82 + rng() * 0.35);
          q.setFromAxisAngle(up, rng() * Math.PI * 2);
          const m = new THREE.Matrix4().compose(new THREE.Vector3(x, map.heightAt(x, z) - 0.05, z), q, new THREE.Vector3(s, s * (0.9 + rng() * 0.3), s));
          const c = new THREE.Color().setHSL(0.24 + (rng() - 0.5) * 0.1, 0.28 + rng() * 0.22, 0.28 + rng() * 0.22);
          lists[kind].push({ m, c: c.multiplyScalar(kind === 1 ? 1.15 : 1.45), tile });
        }
      }
    geos.forEach((g, k) => {
      const im = new THREE.InstancedMesh(g, mat, Math.max(1, lists[k].length));
      lists[k].forEach((t, i) => {
        im.setMatrixAt(i, t.m);
        im.setColorAt(i, t.c);
        const arr = this.byTile.get(t.tile) ?? [];
        arr.push({ mesh: k, idx: i, matrix: t.m });
        this.byTile.set(t.tile, arr);
      });
      im.castShadow = true;
      im.receiveShadow = true;
      im.frustumCulled = false;
      this.meshes.push(im);
      this.group.add(im);
    });
    const stumpMat = patchFog(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), undefined, 'plain');
    this.stumps = new THREE.InstancedMesh(stump(), stumpMat, Math.max(1, this.byTile.size));
    let si = 0;
    for (const tile of this.byTile.keys()) {
      this.stumpIdx.set(tile, si);
      this.stumps.setMatrixAt(si++, this.zero);
    }
    this.stumps.castShadow = true;
    this.stumps.receiveShadow = true;
    this.stumps.frustumCulled = false;
    this.group.add(this.stumps);
  }

  /** Visually shake a tree being chopped. */
  hit(tile: number) {
    this.shake.set(tile, 0.35);
  }

  fell(tile: number) {
    const list = this.byTile.get(tile);
    if (!list) return;
    for (const t of list) {
      this.meshes[t.mesh].setMatrixAt(t.idx, this.zero);
      this.meshes[t.mesh].instanceMatrix.needsUpdate = true;
    }
    const si = this.stumpIdx.get(tile);
    if (si !== undefined) {
      const tx = tile % N,
        tz = (tile / N) | 0;
      const x = (tx + 0.1 + Math.random() * 0.8) * TILE,
        z = (tz + 0.1 + Math.random() * 0.8) * TILE;
      const s = 0.55 + Math.random() * 0.45;
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, this.map.heightAt(x, z) - 0.05, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6), new THREE.Vector3(s, s * (0.6 + Math.random() * 0.6), s));
      this.stumps.setMatrixAt(si, m);
      this.stumps.instanceMatrix.needsUpdate = true;
    }
    this.shake.delete(tile);
  }

  update(dt: number, time: number) {
    this.uniforms.uTime.value = time;
    if (!this.shake.size) return;
    const m = new THREE.Matrix4();
    const r = new THREE.Matrix4();
    for (const [tile, t] of this.shake) {
      const left = t - dt;
      const list = this.byTile.get(tile);
      if (list)
        for (const inst of list) {
          if (left <= 0) m.copy(inst.matrix);
          else {
            r.makeRotationZ(Math.sin(left * 40) * 0.06 * (left / 0.35));
            m.multiplyMatrices(inst.matrix, r);
          }
          this.meshes[inst.mesh].setMatrixAt(inst.idx, m);
          this.meshes[inst.mesh].instanceMatrix.needsUpdate = true;
        }
      if (left <= 0) this.shake.delete(tile);
      else this.shake.set(tile, left);
    }
  }
}
