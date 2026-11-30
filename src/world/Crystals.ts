import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MAP_TILES, TILE, tileCenter } from './constants';
import { patchFog } from './FogOfWar';
import type { Terrain } from './Terrain';
import { mulberry32 } from '../core/util';

const SHARDS = 4;
export const CRYSTAL_MAX = 500;

function shardGeometry(): THREE.BufferGeometry {
  const body = new THREE.CylinderGeometry(0.22, 0.3, 1.1, 6, 1);
  body.translate(0, 0.55, 0);
  const tip = new THREE.ConeGeometry(0.22, 0.55, 6, 1);
  tip.translate(0, 1.375, 0);
  const g = mergeGeometries([body.toNonIndexed(), tip.toNonIndexed()])!;
  g.computeVertexNormals();
  return g;
}

export class CrystalField {
  readonly amount = new Float32Array(MAP_TILES * MAP_TILES);
  readonly mesh: THREE.InstancedMesh;
  readonly material: THREE.MeshStandardMaterial;
  private tileList: number[] = [];
  private shardBase: { tile: number; m: THREE.Matrix4; s: number }[] = [];
  private tileShardStart = new Map<number, number>();
  private regrowTimer = 0;
  private dirty = new Set<number>();
  private origAmount = new Float32Array(MAP_TILES * MAP_TILES);

  constructor(private terrain: Terrain, seeds: { x: number; z: number; r: number }[]) {
    const rng = mulberry32(4242);
    for (const s of seeds) {
      const r = s.r;
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          const tx = s.x + dx,
            tz = s.z + dz;
          const d = Math.hypot(dx, dz) / r;
          if (d > 1 || rng() < d * 0.65) continue;
          if (terrain.isBlockedTile(tx, tz)) continue;
          if (terrain.heightAt(tileCenter(tx), tileCenter(tz)) < 0.4) continue;
          const i = tz * MAP_TILES + tx;
          if (this.amount[i] > 0) continue;
          this.amount[i] = CRYSTAL_MAX * (0.55 + 0.45 * (1 - d));
          this.origAmount[i] = this.amount[i];
          this.tileList.push(i);
        }
    }

    const geo = shardGeometry();
    this.material = new THREE.MeshStandardMaterial({
      color: 0x7fffe6,
      emissive: new THREE.Color(0.1, 1.0, 0.85),
      emissiveIntensity: 1.6,
      roughness: 0.18,
      metalness: 0.2,
      flatShading: true,
    });
    patchFog(this.material, undefined, 'crystal');
    const count = this.tileList.length * SHARDS;
    this.mesh = new THREE.InstancedMesh(geo, this.material, Math.max(1, count));
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.name = 'crystals';

    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const color = new THREE.Color();
    let k = 0;
    for (const t of this.tileList) {
      const tx = t % MAP_TILES,
        tz = (t / MAP_TILES) | 0;
      this.tileShardStart.set(t, k);
      for (let j = 0; j < SHARDS; j++) {
        const x = tx * TILE + 0.3 + rng() * 1.4;
        const z = tz * TILE + 0.3 + rng() * 1.4;
        const y = terrain.heightAt(x, z) - 0.15;
        e.set((rng() - 0.5) * 0.9, rng() * Math.PI * 2, (rng() - 0.5) * 0.9);
        q.setFromEuler(e);
        const s = 0.55 + rng() * 0.75;
        const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
        this.shardBase.push({ tile: t, m, s });
        color.setHSL(0.45 + rng() * 0.08, 0.8, 0.55 + rng() * 0.2);
        this.mesh.setColorAt(k, color);
        k++;
      }
    }
    for (const t of this.tileList) this.refreshTile(t);
    this.mesh.instanceMatrix.needsUpdate = true;
    terrain.tintCrystalGround(this.tileList);
  }

  get tiles(): readonly number[] {
    return this.tileList;
  }

  private refreshTile(t: number) {
    const start = this.tileShardStart.get(t);
    if (start === undefined) return;
    const frac = this.amount[t] / CRYSTAL_MAX;
    const m = new THREE.Matrix4();
    const sc = new THREE.Matrix4();
    for (let j = 0; j < SHARDS; j++) {
      const b = this.shardBase[start + j];
      // shards disappear one by one as the tile depletes
      const vis = Math.min(1, Math.max(0, frac * SHARDS - j * 0.6));
      const s = b.s * (vis > 0 ? 0.35 + 0.65 * vis : 0.0001);
      sc.makeScale(s, s * (0.7 + 0.6 * vis), s);
      m.multiplyMatrices(b.m, sc);
      this.mesh.setMatrixAt(start + j, m);
    }
  }

  /** Take up to `want` credits worth of crystal from a tile. */
  harvest(t: number, want: number): number {
    const have = this.amount[t];
    const take = Math.min(have, want);
    this.amount[t] = have - take;
    this.dirty.add(t);
    return take;
  }

  hasCrystal(t: number) {
    return this.amount[t] > 5;
  }

  tileAt(x: number, z: number): number {
    const tx = Math.floor(x / TILE),
      tz = Math.floor(z / TILE);
    if (tx < 0 || tz < 0 || tx >= MAP_TILES || tz >= MAP_TILES) return -1;
    return tz * MAP_TILES + tx;
  }

  /** Nearest tile with crystals to a world position, optionally excluding some tiles. */
  nearest(x: number, z: number, maxDist = 1e9, exclude?: Set<number>): number {
    let best = -1,
      bd = maxDist * maxDist;
    for (const t of this.tileList) {
      if (this.amount[t] <= 5 || exclude?.has(t)) continue;
      const cx = tileCenter(t % MAP_TILES),
        cz = tileCenter((t / MAP_TILES) | 0);
      const d = (cx - x) ** 2 + (cz - z) ** 2;
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    return best;
  }

  update(dt: number, time: number) {
    this.material.emissiveIntensity = 1.35 + Math.sin(time * 1.7) * 0.35;
    this.regrowTimer += dt;
    if (this.regrowTimer > 1) {
      this.regrowTimer = 0;
      for (const t of this.tileList) {
        if (this.amount[t] < this.origAmount[t]) {
          this.amount[t] = Math.min(this.origAmount[t], this.amount[t] + 4);
          this.dirty.add(t);
        }
      }
    }
    if (this.dirty.size) {
      for (const t of this.dirty) this.refreshTile(t);
      this.dirty.clear();
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
