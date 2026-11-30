import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MAP_TILES, TILE, tileCenter } from './constants';
import { patchFog } from './FogOfWar';
import type { Terrain } from './Terrain';
import { BASE_CENTERS } from './Terrain';
import { mulberry32 } from '../core/util';

function colored(geo: THREE.BufferGeometry, color: THREE.Color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new Float32Array(g.getAttribute('position').count * 3);
  for (let i = 0; i < c.length; i += 3) {
    c[i] = color.r;
    c[i + 1] = color.g;
    c[i + 2] = color.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}

function pineGeometry() {
  const trunk = colored(new THREE.CylinderGeometry(0.12, 0.18, 1.2, 6).translate(0, 0.6, 0), new THREE.Color(0.22, 0.13, 0.07));
  const parts = [trunk];
  const leaf = new THREE.Color(0.06, 0.16, 0.06);
  for (let i = 0; i < 3; i++) {
    const r = 1.15 - i * 0.3;
    parts.push(colored(new THREE.ConeGeometry(r, 1.5, 7).translate(0, 1.4 + i * 0.75, 0), leaf.clone().multiplyScalar(1 + i * 0.18)));
  }
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  return g;
}

function broadleafGeometry() {
  const trunk = colored(new THREE.CylinderGeometry(0.14, 0.2, 1.4, 6).translate(0, 0.7, 0), new THREE.Color(0.25, 0.16, 0.09));
  const leaf = new THREE.Color(0.11, 0.2, 0.06);
  const parts = [trunk];
  const blobs: [number, number, number, number][] = [
    [0, 2.1, 0, 1.05],
    [0.55, 1.8, 0.2, 0.75],
    [-0.5, 1.85, -0.15, 0.7],
    [0.1, 2.6, -0.3, 0.7],
  ];
  for (const [x, y, z, r] of blobs) parts.push(colored(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z), leaf.clone().multiplyScalar(0.85 + Math.random() * 0.4)));
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  return g;
}

function rockGeometry() {
  const g = new THREE.DodecahedronGeometry(0.7, 0);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const rng = mulberry32(3);
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) * (0.8 + rng() * 0.5), pos.getY(i) * (0.55 + rng() * 0.3), pos.getZ(i) * (0.8 + rng() * 0.5));
  const out = colored(g, new THREE.Color(0.11, 0.1, 0.095));
  out.computeVertexNormals();
  return out;
}

/** Trees and boulders. Forest clusters block movement. */
export class Props {
  readonly group = new THREE.Group();

  constructor(terrain: Terrain, avoid: (tx: number, tz: number) => boolean, connected: () => boolean) {
    const rng = mulberry32(777);
    const mat = patchFog(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, flatShading: true }), undefined, 'props');
    const trees: THREE.Matrix4[][] = [[], []];
    const rocks: THREE.Matrix4[] = [];
    const tint: THREE.Color[][] = [[], []];
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);

    const addTree = (x: number, z: number, kind: number, scale: number) => {
      const y = terrain.heightAt(x, z) - 0.1;
      q.setFromAxisAngle(up, rng() * Math.PI * 2);
      const s = scale * (0.75 + rng() * 0.55);
      trees[kind].push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * (0.85 + rng() * 0.4), s)));
      tint[kind].push(new THREE.Color().setHSL(0.2 + rng() * 0.12, 0.35, 0.45 + rng() * 0.25));
    };

    const nearBase = (x: number, z: number, r: number) => BASE_CENTERS.some((b) => Math.hypot(b.x - x, b.z - z) < r);
    const nearFord = (x: number, z: number, r: number) => terrain.fords.some((f) => Math.hypot(f.x - x, f.z - z) < r);

    // Forest clusters on open ground (block pathing; must keep the map connected).
    for (let c = 0; c < 160; c++) {
      const cx = 8 + Math.floor(rng() * (MAP_TILES - 16));
      const cz = 8 + Math.floor(rng() * (MAP_TILES - 16));
      const wx = tileCenter(cx),
        wz = tileCenter(cz);
      if (nearBase(wx, wz, 54) || nearFord(wx, wz, 26)) continue;
      const r = 1 + Math.floor(rng() * 2.5);
      const tiles: number[] = [];
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.hypot(dx, dz) > r + 0.3 || rng() < 0.2) continue;
          const tx = cx + dx,
            tz = cz + dz;
          if (terrain.isBlockedTile(tx, tz) || avoid(tx, tz)) continue;
          if (terrain.heightAt(tileCenter(tx), tileCenter(tz)) < 0.8) continue;
          tiles.push(tz * MAP_TILES + tx);
        }
      if (!tiles.length) continue;
      for (const t of tiles) terrain.blocked[t] = 1;
      if (!connected()) {
        for (const t of tiles) terrain.blocked[t] = 0;
        continue;
      }
      const kind = rng() < 0.55 ? 0 : 1;
      for (const t of tiles) {
        const tx = t % MAP_TILES,
          tz = (t / MAP_TILES) | 0;
        const n = 2 + Math.floor(rng() * 2);
        for (let i = 0; i < n; i++) addTree(tx * TILE + 0.2 + rng() * 1.6, tz * TILE + 0.2 + rng() * 1.6, rng() < 0.85 ? kind : 1 - kind, 1);
      }
    }

    // Scattered trees on slopes / near cliffs (already impassable), and boulders.
    for (let i = 0; i < 2600; i++) {
      const x = 6 + rng() * (TILE * MAP_TILES - 12);
      const z = 6 + rng() * (TILE * MAP_TILES - 12);
      const tx = Math.floor(x / TILE),
        tz = Math.floor(z / TILE);
      const h = terrain.heightAt(x, z);
      if (h < 0.6 || avoid(tx, tz)) continue;
      const n = terrain.normalAt(x, z);
      if (terrain.isBlockedTile(tx, tz)) {
        if (n.y > 0.72 && h < 13 && rng() < 0.55) addTree(x, z, 0, 1.1);
        else if (rng() < 0.25) rocks.push(this.rockMatrix(x, z, h, rng, 1.6));
      } else if (!nearBase(x, z, 40) && rng() < 0.04) {
        rocks.push(this.rockMatrix(x, z, h, rng, 0.7));
      }
    }

    const geos = [pineGeometry(), broadleafGeometry()];
    geos.forEach((g, k) => {
      if (!trees[k].length) return;
      const im = new THREE.InstancedMesh(g, mat, trees[k].length);
      trees[k].forEach((m, i) => {
        im.setMatrixAt(i, m);
        im.setColorAt(i, tint[k][i].multiplyScalar(1.6));
      });
      im.castShadow = true;
      im.receiveShadow = true;
      this.group.add(im);
    });
    if (rocks.length) {
      const im = new THREE.InstancedMesh(rockGeometry(), mat, rocks.length);
      rocks.forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = true;
      im.receiveShadow = true;
      this.group.add(im);
    }
  }

  private rockMatrix(x: number, z: number, h: number, rng: () => number, scale: number) {
    const e = new THREE.Euler(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5);
    const s = scale * (0.5 + rng() * 1.1);
    return new THREE.Matrix4().compose(new THREE.Vector3(x, h - 0.15 * s, z), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(s, s, s));
  }
}
