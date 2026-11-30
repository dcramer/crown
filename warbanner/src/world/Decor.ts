import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GameMap, Ground, N, TILE } from './GameMap';
import { patchFog } from './FogOfWar';
import { mulberry32 } from '../core/util';

function colorize(g: THREE.BufferGeometry, bottom: THREE.Color, top: THREE.Color, h: number) {
  const geo = g.index ? g.toNonIndexed() : g;
  const pos = geo.getAttribute('position');
  const c = new Float32Array(pos.count * 3);
  const t = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    t.copy(bottom).lerp(top, Math.min(1, Math.max(0, pos.getY(i) / h)));
    c.set([t.r, t.g, t.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  geo.deleteAttribute('uv');
  return geo;
}

function tuft(): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const b = new THREE.ConeGeometry(0.045, 0.38 + (i % 3) * 0.1, 3, 1);
    b.translate(0, 0.2, 0);
    b.rotateZ((Math.random() - 0.5) * 0.7);
    b.rotateX((Math.random() - 0.5) * 0.7);
    b.translate((Math.random() - 0.5) * 0.25, 0, (Math.random() - 0.5) * 0.25);
    blades.push(colorize(b, new THREE.Color(0.05, 0.14, 0.03), new THREE.Color(0.32, 0.55, 0.12), 0.5));
  }
  const g = mergeGeometries(blades)!;
  g.computeVertexNormals();
  return g;
}

function flower(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const x = (Math.random() - 0.5) * 0.3,
      z = (Math.random() - 0.5) * 0.3;
    parts.push(colorize(new THREE.CylinderGeometry(0.012, 0.012, 0.25, 3).translate(x, 0.12, z), new THREE.Color(0.1, 0.25, 0.05), new THREE.Color(0.2, 0.4, 0.1), 0.25));
    parts.push(colorize(new THREE.IcosahedronGeometry(0.05, 0).translate(x, 0.26, z), new THREE.Color(1, 1, 1), new THREE.Color(1, 1, 1), 1));
  }
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  return g;
}

function reeds(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const h = 0.7 + Math.random() * 0.5;
    const r = new THREE.CylinderGeometry(0.015, 0.03, h, 3).translate(0, h / 2, 0);
    r.rotateZ((Math.random() - 0.5) * 0.3);
    r.translate((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4);
    parts.push(colorize(r, new THREE.Color(0.2, 0.25, 0.08), new THREE.Color(0.55, 0.55, 0.22), h));
    if (i % 2 === 0) parts.push(colorize(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 5).translate(0, h, 0).translate((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4), new THREE.Color(0.32, 0.18, 0.08), new THREE.Color(0.32, 0.18, 0.08), 1));
  }
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  return g;
}

function bush(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const blobs: [number, number, number, number][] = [
    [0, 0.32, 0, 0.42],
    [0.32, 0.24, 0.12, 0.3],
    [-0.28, 0.22, -0.1, 0.3],
  ];
  for (const [x, y, z, r] of blobs) parts.push(colorize(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), new THREE.Color(0.03, 0.08, 0.02), new THREE.Color(0.12, 0.22, 0.05), 0.7));
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  return g;
}

function pebble(): THREE.BufferGeometry {
  const g = new THREE.DodecahedronGeometry(0.12, 0);
  g.scale(1, 0.6, 1);
  return colorize(g, new THREE.Color(0.04, 0.034, 0.026), new THREE.Color(0.13, 0.11, 0.085), 0.15);
}

function boulder(): THREE.BufferGeometry {
  const g = new THREE.DodecahedronGeometry(0.8, 1);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const rng = mulberry32(17);
  for (let i = 0; i < p.count; i++) {
    const k = 0.8 + rng() * 0.35;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return colorize(g, new THREE.Color(0.035, 0.03, 0.022), new THREE.Color(0.2, 0.16, 0.115), 0.8);
}

/** Ground clutter: grass, flowers, reeds, pebbles and boulders. */
export class Decor {
  readonly group = new THREE.Group();
  readonly uniforms = { uTime: { value: 0 } };
  private byTile = new Map<number, { mesh: THREE.InstancedMesh; idx: number }[]>();
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(map: GameMap) {
    const rng = mulberry32(31);
    const swayMat = patchFog(
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
      (shader) => {
        shader.uniforms.uTime = this.uniforms.uTime;
        shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            float ph = instanceMatrix[3].x * 0.5 + instanceMatrix[3].z * 0.3;
            float s = sin(uTime * 2.0 + ph) * 0.08 * position.y;
            transformed.x += s; transformed.z += s * 0.6;
          #endif`,
        );
      },
      'sway',
    );
    const rockMat = patchFog(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), undefined, 'rock');
    const rockMat2 = patchFog(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), undefined, 'bush');
    const lists = { tuft: [] as THREE.Matrix4[], flower: [] as THREE.Matrix4[], reed: [] as THREE.Matrix4[], pebble: [] as THREE.Matrix4[], boulder: [] as THREE.Matrix4[], bush: [] as THREE.Matrix4[] };
    const bcol: THREE.Color[] = [];
    const fcol: THREE.Color[] = [];
    const tcol: THREE.Color[] = [];
    const q = new THREE.Quaternion(),
      up = new THREE.Vector3(0, 1, 0);
    const tiles: Record<string, number[]> = { tuft: [], flower: [], reed: [], pebble: [], boulder: [], bush: [] };
    const place = (list: THREE.Matrix4[], x: number, z: number, s: number, yOff = 0) => {
      q.setFromAxisAngle(up, rng() * Math.PI * 2);
      const name = Object.keys(lists).find((k) => lists[k as keyof typeof lists] === list)!;
      tiles[name].push(Math.floor(z / TILE) * N + Math.floor(x / TILE));
      list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, map.heightAt(x, z) + yOff, z), q, new THREE.Vector3(s, s * (0.8 + rng() * 0.5), s)));
    };
    const palette = [new THREE.Color(1, 0.95, 0.85), new THREE.Color(1, 0.85, 0.2), new THREE.Color(0.75, 0.45, 1), new THREE.Color(1, 0.35, 0.3), new THREE.Color(0.5, 0.75, 1)];
    for (let tz = 1; tz < N - 1; tz++)
      for (let tx = 1; tx < N - 1; tx++) {
        const i = tz * N + tx;
        const g = map.ground[i];
        const x0 = tx * TILE,
          z0 = tz * TILE;
        if (g === Ground.Grass && !map.trees[i]) {
          // clumped meadow: dense tussocks in patches, bare in others
          const clump = Math.sin(tx * 0.61 + Math.sin(tz * 0.37) * 2) * Math.cos(tz * 0.53 + Math.sin(tx * 0.29) * 2);
          const n = map.shore[i] <= 1 ? 0 : clump > 0.35 ? 5 + Math.floor(rng() * 4) : clump > -0.2 ? 1 + Math.floor(rng() * 2) : rng() < 0.3 ? 1 : 0;
          for (let k = 0; k < n; k++) {
            place(lists.tuft, x0 + rng() * TILE, z0 + rng() * TILE, 0.7 + rng() * 0.7);
            tcol.push(new THREE.Color().setHSL(0.19 + rng() * 0.08, 0.38, 0.34 + rng() * 0.16).multiplyScalar(1.35));
          }
          const meadow = Math.sin(tx * 0.23 + 1.7) * Math.cos(tz * 0.31 + 0.4);
          const fn = meadow > 0.55 ? 3 + Math.floor(rng() * 3) : rng() < 0.08 ? 1 : 0;
          const fc = palette[Math.floor(meadow * 13 + tx * 0.1) & 3];
          for (let k = 0; k < fn; k++) {
            place(lists.flower, x0 + rng() * TILE, z0 + rng() * TILE, 0.9 + rng() * 0.5);
            fcol.push(rng() < 0.8 ? fc : palette[Math.floor(rng() * palette.length)]);
          }
          // occasional mossy rock outcrops break up open fields
          const outcrop = Math.sin(tx * 0.53 + 4) * Math.sin(tz * 0.41 + 2);
          if (outcrop > 0.93 && rng() < 0.7) for (let k = 0; k < 3; k++) place(lists.boulder, x0 + rng() * TILE, z0 + rng() * TILE, 0.35 + rng() * 0.5, -0.1);
          if (map.shore[i] === 1 && rng() < 0.12) place(lists.boulder, x0 + rng() * TILE, z0 + rng() * TILE, 0.3 + rng() * 0.4, -0.15);
          if (map.shore[i] === 1 && rng() < 0.55) place(lists.reed, x0 + rng() * TILE, z0 + rng() * TILE, 0.9 + rng() * 0.5, -0.1);
          // shrubs fringe the forests and dot open fields
          let nearTree = false;
          for (let dz = -1; dz <= 1 && !nearTree; dz++) for (let dx = -1; dx <= 1; dx++) if (map.hasTree(tx + dx, tz + dz)) nearTree = true;
          if (rng() < (nearTree ? 0.35 : 0.025) && map.shore[i] > 1) {
            place(lists.bush, x0 + rng() * TILE, z0 + rng() * TILE, 0.7 + rng() * 0.6, -0.05);
            bcol.push(new THREE.Color().setHSL(0.22 + rng() * 0.08, 0.35, 0.4 + rng() * 0.2).multiplyScalar(1.6));
          }
        } else if (g === Ground.Dirt && !map.trees[i]) {
          if (rng() < 0.6) place(lists.pebble, x0 + rng() * TILE, z0 + rng() * TILE, 0.6 + rng() * 1.2, 0.02);
          const clumpD = Math.sin(tx * 0.71 + 3) * Math.cos(tz * 0.47 + 1);
          if (rng() < (clumpD > 0.3 ? 0.9 : 0.25)) {
            place(lists.tuft, x0 + rng() * TILE, z0 + rng() * TILE, 0.5 + rng() * 0.4);
            tcol.push(new THREE.Color().setHSL(0.16, 0.32, 0.36).multiplyScalar(1.25));
          }
        } else if (g === Ground.Rock) {
          for (let k = 0; k < 2; k++) place(lists.boulder, x0 + 0.3 + rng() * 1.4, z0 + 0.3 + rng() * 1.4, 0.7 + rng() * 0.9, -0.1);
        } else if (g === Ground.Shallow && rng() < 0.08 && map.shore[i] === 0) {
          // reeds in the shallows near land
          let nearLand = false;
          for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (map.isLandTile(tx + dx, tz + dz)) nearLand = true;
          if (nearLand) place(lists.reed, x0 + rng() * TILE, z0 + rng() * TILE, 1, -0.3);
        }
      }
    const make = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], colors?: THREE.Color[], shadow = false) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      const name = Object.keys(lists).find((k) => lists[k as keyof typeof lists] === list)!;
      list.forEach((m, i) => {
        im.setMatrixAt(i, m);
        if (colors) im.setColorAt(i, colors[i]);
        const t = tiles[name][i];
        const arr = this.byTile.get(t) ?? [];
        arr.push({ mesh: im, idx: i });
        this.byTile.set(t, arr);
      });
      im.castShadow = shadow;
      im.receiveShadow = true;
      im.frustumCulled = false;
      this.group.add(im);
    };
    make(tuft(), swayMat, lists.tuft, tcol);
    make(flower(), swayMat, lists.flower, fcol);
    make(reeds(), swayMat, lists.reed, undefined, true);
    make(pebble(), rockMat, lists.pebble);
    make(boulder(), rockMat, lists.boulder, undefined, true);
    make(bush(), rockMat2, lists.bush, bcol);
  }

  /** Remove clutter under a new building footprint. */
  clear(tx: number, tz: number, size: number) {
    for (let z = tz; z < tz + size; z++)
      for (let x = tx; x < tx + size; x++) {
        const arr = this.byTile.get(z * N + x);
        if (!arr) continue;
        for (const { mesh, idx } of arr) {
          mesh.setMatrixAt(idx, this.zero);
          mesh.instanceMatrix.needsUpdate = true;
        }
        this.byTile.delete(z * N + x);
      }
  }

  update(t: number) {
    this.uniforms.uTime.value = t;
  }
}
