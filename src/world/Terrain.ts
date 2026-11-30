import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';
import { mulberry32, smoothstep, lerp, s2l, clamp } from '../core/util';
import { MAP_TILES, TILE, WORLD, PLAYER_BASE, ENEMY_BASE } from './constants';
import { patchFog } from './FogOfWar';
import { makeTerrainDetail } from '../render/textures';

const RES = WORLD; // one vertex per world unit
const VS = RES + 1;

type RGB = [number, number, number];
const srgb = (r: number, g: number, b: number): RGB => [s2l(r), s2l(g), s2l(b)];
const mix3 = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

const C = {
  grassA: srgb(0.24, 0.3, 0.12),
  grassB: srgb(0.36, 0.4, 0.17),
  dry: srgb(0.52, 0.46, 0.27),
  dirt: srgb(0.42, 0.33, 0.22),
  pad: srgb(0.46, 0.4, 0.31),
  sand: srgb(0.7, 0.62, 0.45),
  mud: srgb(0.3, 0.27, 0.2),
  rock: srgb(0.46, 0.42, 0.38),
  rockDark: srgb(0.29, 0.27, 0.26),
  crystal: srgb(0.12, 0.3, 0.32),
};

export const BASE_CENTERS = [
  { x: PLAYER_BASE.x * TILE + 12, z: PLAYER_BASE.z * TILE - 6 },
  { x: ENEMY_BASE.x * TILE - 4, z: ENEMY_BASE.z * TILE + 14 },
];

export class Terrain {
  readonly heights = new Float32Array(VS * VS);
  /** Terrain-blocked tiles (water, cliffs, map border). */
  readonly blocked = new Uint8Array(MAP_TILES * MAP_TILES);
  readonly colors = new Float32Array(VS * VS * 3);
  minH = 0;
  maxH = 1;
  fords: { x: number; z: number }[] = [];
  mesh!: THREE.Mesh;
  heightTex!: THREE.DataTexture;
  private river: { x: number; z: number }[] = [];

  constructor(seed = 1337) {
    let s = seed;
    for (let attempt = 0; attempt < 12; attempt++, s += 101) {
      this.generate(s);
      this.computeBlocked();
      if (this.connected()) break;
    }
    this.computeColors();
    this.buildMesh();
    this.buildHeightTexture();
  }

  private generate(seed: number) {
    const rng = mulberry32(seed);
    const nA = createNoise2D(rng),
      nB = createNoise2D(rng),
      nC = createNoise2D(rng),
      nD = createNoise2D(rng);
    const fbm = (n: (x: number, y: number) => number, x: number, z: number, oct: number) => {
      let a = 1,
        f = 1,
        s = 0,
        norm = 0;
      for (let o = 0; o < oct; o++) {
        s += a * n(x * f, z * f);
        norm += a;
        a *= 0.5;
        f *= 2.03;
      }
      return s / norm;
    };

    // River polyline crossing the map diagonally between the bases.
    this.river = [];
    for (let i = 0; i <= 160; i++) {
      const t = i / 160;
      const x = -12 + t * (WORLD + 24);
      const z = 92 + 76 * t + 16 * Math.sin(t * 7 + 1) + 6 * Math.sin(t * 19 + 2);
      this.river.push({ x, z });
    }
    this.fords = [0.24, 0.52, 0.8].map((t) => this.river[Math.round(t * 160)]);

    const riverDist = (x: number, z: number) => {
      let best = 1e9;
      const r = this.river;
      for (let i = 0; i < r.length - 1; i++) {
        const ax = r[i].x,
          az = r[i].z,
          bx = r[i + 1].x,
          bz = r[i + 1].z;
        const dx = bx - ax,
          dz = bz - az;
        const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
        const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
        if (d < best) best = d;
      }
      return best;
    };

    let minH = 1e9,
      maxH = -1e9;
    for (let vz = 0; vz < VS; vz++) {
      for (let vx = 0; vx < VS; vx++) {
        const x = vx,
          z = vz;
        let h = 1.7 + fbm(nA, x * 0.011, z * 0.011, 4) * 1.4;

        // Ridged mountain ranges in masked regions.
        const mask = smoothstep(0.05, 0.5, fbm(nB, x * 0.0068, z * 0.0068, 2));
        const r1 = 1 - Math.abs(nC(x * 0.021, z * 0.021));
        const r2 = 1 - Math.abs(nC(x * 0.055 + 31, z * 0.055 - 17));
        let mountain = (Math.pow(r1, 2.2) * 0.75 + Math.pow(r2, 3) * 0.25) * mask * 16;

        const edge = Math.min(x, z, WORLD - x, WORLD - z);
        const edgeM = smoothstep(20, 1, edge) * (11 + 7 * (nD(x * 0.03, z * 0.03) * 0.5 + 0.5));

        for (const b of BASE_CENTERS) mountain *= smoothstep(34, 60, Math.hypot(x - b.x, z - b.z));
        for (const f of this.fords) mountain *= smoothstep(16, 38, Math.hypot(x - f.x, z - f.z));
        h += mountain;

        // Terraced cliffs.
        if (h > 3.4) {
          const step = 3.0;
          const k = (h - 3.4) / step;
          const fl = Math.floor(k);
          const terr = 3.4 + (fl + smoothstep(0.45, 0.85, k - fl)) * step;
          h = lerp(h, terr, 0.8);
        }
        h += edgeM;

        // River carve with shallow fords.
        const d = riverDist(x, z);
        const w = 6.5 + 2.2 * nD(x * 0.02, z * 0.02);
        if (d < w + 10) {
          let ford = 0;
          for (const f of this.fords) ford = Math.max(ford, smoothstep(17, 8, Math.hypot(x - f.x, z - f.z)));
          const bed = lerp(-3.2, -0.3, ford);
          const t = smoothstep(w + 9, w - 2, d);
          h = lerp(h, bed, t);
        }

        // Flatten base plateaus.
        for (const b of BASE_CENTERS) {
          const t = smoothstep(48, 32, Math.hypot(x - b.x, z - b.z));
          if (t > 0) h = lerp(h, 2.0 + nA(x * 0.05, z * 0.05) * 0.08, t);
        }

        this.heights[vz * VS + vx] = h;
        if (h < minH) minH = h;
        if (h > maxH) maxH = h;
      }
    }
    this.minH = minH;
    this.maxH = maxH;
  }

  private computeBlocked() {
    const H = this.heights;
    for (let tz = 0; tz < MAP_TILES; tz++) {
      for (let tx = 0; tx < MAP_TILES; tx++) {
        let mn = 1e9,
          mx = -1e9;
        for (let dz = 0; dz <= TILE; dz++)
          for (let dx = 0; dx <= TILE; dx++) {
            const h = H[(tz * TILE + dz) * VS + tx * TILE + dx];
            if (h < mn) mn = h;
            if (h > mx) mx = h;
          }
        const border = tx < 2 || tz < 2 || tx >= MAP_TILES - 2 || tz >= MAP_TILES - 2;
        this.blocked[tz * MAP_TILES + tx] = border || mn < -0.75 || mx - mn > 1.7 || mx > 10 ? 1 : 0;
      }
    }
  }

  connected(): boolean {
    const N = MAP_TILES;
    const seen = new Uint8Array(N * N);
    const start = PLAYER_BASE.z * N + PLAYER_BASE.x;
    if (this.blocked[start]) return false;
    const q = [start];
    seen[start] = 1;
    while (q.length) {
      const i = q.pop()!;
      const x = i % N,
        z = (i / N) | 0;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx,
          nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
        const j = nz * N + nx;
        if (seen[j] || this.blocked[j]) continue;
        seen[j] = 1;
        q.push(j);
      }
    }
    return seen[ENEMY_BASE.z * N + ENEMY_BASE.x] === 1;
  }

  private computeColors() {
    const n1 = createNoise2D(mulberry32(91)),
      n2 = createNoise2D(mulberry32(92)),
      n3 = createNoise2D(mulberry32(93));
    const H = this.heights;
    for (let vz = 0; vz < VS; vz++) {
      for (let vx = 0; vx < VS; vx++) {
        const i = vz * VS + vx;
        const h = H[i];
        const gx = (H[vz * VS + Math.min(VS - 1, vx + 1)] - H[vz * VS + Math.max(0, vx - 1)]) / 2;
        const gz = (H[Math.min(VS - 1, vz + 1) * VS + vx] - H[Math.max(0, vz - 1) * VS + vx]) / 2;
        const slope = Math.hypot(gx, gz);

        const a = n1(vx * 0.03, vz * 0.03) * 0.5 + 0.5;
        const b = n2(vx * 0.012, vz * 0.012) * 0.5 + 0.5;
        const c = n3(vx * 0.07, vz * 0.07) * 0.35 + n3(vx * 0.21 + 9, vz * 0.21) * 0.15 + 0.5;
        let col = mix3(C.grassA, C.grassB, a);
        col = mix3(col, C.dry, smoothstep(0.5, 0.85, b) * 0.55);
        col = mix3(col, C.dirt, smoothstep(0.62, 0.8, c) * 0.8);
        for (const bc of BASE_CENTERS) {
          const d = Math.hypot(vx - bc.x, vz - bc.z);
          col = mix3(col, C.pad, smoothstep(30, 12, d) * smoothstep(0.35, 0.75, c) * 0.7);
        }
        col = mix3(col, C.sand, smoothstep(1.2, 0.35, h));
        col = mix3(col, C.mud, smoothstep(-0.2, -1.2, h));
        const strata = 0.5 + 0.5 * Math.sin(h * 2.2 + a * 3);
        const rockC = mix3(C.rock, C.rockDark, strata * 0.7);
        col = mix3(col, rockC, Math.max(smoothstep(0.42, 0.85, slope), smoothstep(5.5, 8.5, h) * 0.85));
        this.colors[i * 3] = col[0];
        this.colors[i * 3 + 1] = col[1];
        this.colors[i * 3 + 2] = col[2];
      }
    }
  }

  /** Tint ground near crystal tiles. */
  tintCrystalGround(tiles: number[]) {
    for (const t of tiles) {
      const tx = t % MAP_TILES,
        tz = (t / MAP_TILES) | 0;
      const cx = tx * TILE + 1,
        cz = tz * TILE + 1;
      for (let vz = Math.max(0, cz - 3); vz <= Math.min(RES, cz + 3); vz++)
        for (let vx = Math.max(0, cx - 3); vx <= Math.min(RES, cx + 3); vx++) {
          const d = Math.hypot(vx - cx, vz - cz);
          const k = smoothstep(3.2, 0.5, d) * 0.22;
          const i = (vz * VS + vx) * 3;
          this.colors[i] = lerp(this.colors[i], C.crystal[0], k);
          this.colors[i + 1] = lerp(this.colors[i + 1], C.crystal[1], k);
          this.colors[i + 2] = lerp(this.colors[i + 2], C.crystal[2], k);
        }
    }
    const attr = this.mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    (attr.array as Float32Array).set(this.colors);
    attr.needsUpdate = true;
  }

  private buildMesh() {
    const geo = new THREE.PlaneGeometry(WORLD, WORLD, RES, RES);
    geo.rotateX(-Math.PI / 2);
    geo.translate(WORLD / 2, 0, WORLD / 2);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = Math.round(pos.getX(i)),
        z = Math.round(pos.getZ(i));
      pos.setY(i, this.heights[z * VS + x]);
    }
    geo.computeVertexNormals();
    // PlaneGeometry vertex order after rotation is z-major, matching the heights/colors layout.
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors.slice(), 3));

    const detail = makeTerrainDetail();
    detail.map.repeat.set(48, 48);
    detail.normal.repeat.set(48, 48);
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.93,
      metalness: 0,
      map: detail.map,
      normalMap: detail.normal,
      normalScale: new THREE.Vector2(0.9, 0.9),
    });
    patchFog(mat, undefined, 'terrain');
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = true;
    this.mesh.name = 'terrain';
  }

  private buildHeightTexture() {
    // Half-float so the water shader gets smooth depth (8-bit banding shows up in shallow fords).
    const data = new Uint16Array(VS * VS);
    for (let i = 0; i < VS * VS; i++) data[i] = THREE.DataUtils.toHalfFloat((this.heights[i] - this.minH) / (this.maxH - this.minH));
    this.heightTex = new THREE.DataTexture(data, VS, VS, THREE.RedFormat, THREE.HalfFloatType);
    this.heightTex.magFilter = THREE.LinearFilter;
    this.heightTex.minFilter = THREE.LinearFilter;
    this.heightTex.needsUpdate = true;
  }

  heightAt(x: number, z: number): number {
    x = clamp(x, 0, RES - 0.001);
    z = clamp(z, 0, RES - 0.001);
    const x0 = Math.floor(x),
      z0 = Math.floor(z);
    const fx = x - x0,
      fz = z - z0;
    const H = this.heights;
    const i = z0 * VS + x0;
    const a = H[i],
      b = H[i + 1],
      c = H[i + VS],
      d = H[i + VS + 1];
    // Match the triangulation of PlaneGeometry (diagonal from (x0, z0+1) to (x0+1, z0)).
    if (fx + fz <= 1) return a + (b - a) * fx + (c - a) * fz;
    return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }

  normalAt(x: number, z: number, out = new THREE.Vector3()): THREE.Vector3 {
    const e = 0.75;
    const hl = this.heightAt(x - e, z),
      hr = this.heightAt(x + e, z);
    const hd = this.heightAt(x, z - e),
      hu = this.heightAt(x, z + e);
    return out.set(hl - hr, 2 * e, hd - hu).normalize();
  }

  /** Ray-march the heightfield. */
  raycast(ray: THREE.Ray, out = new THREE.Vector3()): THREE.Vector3 | null {
    const o = ray.origin,
      d = ray.direction;
    let prevT = 0;
    let t = 0;
    const step = 0.6;
    for (let i = 0; i < 1500; i++) {
      const px = o.x + d.x * t,
        py = o.y + d.y * t,
        pz = o.z + d.z * t;
      if (py < this.heightAt(px, pz)) {
        let lo = prevT,
          hi = t;
        for (let k = 0; k < 12; k++) {
          const m = (lo + hi) / 2;
          const my = o.y + d.y * m;
          if (my < this.heightAt(o.x + d.x * m, o.z + d.z * m)) hi = m;
          else lo = m;
        }
        return out.copy(d).multiplyScalar(hi).add(o);
      }
      if (py < this.minH - 1 && d.y < 0) break;
      prevT = t;
      t += step;
    }
    // Fallback: intersect the base plane.
    if (Math.abs(d.y) < 1e-5) return null;
    const tp = (1.5 - o.y) / d.y;
    if (tp < 0) return null;
    return out.copy(d).multiplyScalar(tp).add(o);
  }

  isBlockedTile(tx: number, tz: number) {
    if (tx < 0 || tz < 0 || tx >= MAP_TILES || tz >= MAP_TILES) return true;
    return this.blocked[tz * MAP_TILES + tx] === 1;
  }

  /** Average height & flatness over a footprint, for building placement. */
  footprintInfo(tx: number, tz: number, w: number, h: number) {
    let mn = 1e9,
      mx = -1e9,
      sum = 0,
      n = 0;
    for (let z = tz * TILE; z <= (tz + h) * TILE; z++)
      for (let x = tx * TILE; x <= (tx + w) * TILE; x++) {
        const v = this.heights[clamp(z, 0, RES) * VS + clamp(x, 0, RES)];
        mn = Math.min(mn, v);
        mx = Math.max(mx, v);
        sum += v;
        n++;
      }
    return { avg: sum / n, min: mn, max: mx };
  }
}
