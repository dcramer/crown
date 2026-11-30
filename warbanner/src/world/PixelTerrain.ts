/**
 * The whole map painted as one 32px-per-tile pixel-art image: grass, dirt, sand,
 * coast, water and crags per pixel, then forest canopies and props stamped on top
 * in north→south order so crowns overlap into a dense wood. Felling a tree or
 * trampling a building apron repaints just that patch.
 */
import * as THREE from 'three';
import { Ground, N, TILE, WORLD, type GameMap } from './GameMap';
import { P, bayer, rgb, type Ramp } from '../pixel/palette';
import { Pix, hash2, vnoise } from '../pixel/Pix';
import { Solid, paint, orthoView, texSpeckle, rotY, rotX, mul } from '../pixel/Raster';

const TPX = 32;
const SIZE = N * TPX;
const NG = SIZE / 4 + 2;

type Rect = { x0: number; y0: number; x1: number; y1: number };

// ---------------------------------------------------------------------------
// tree / prop sprites

interface Stamp {
  pix: Pix;
  ax: number;
  ay: number;
}

function leafyTree(seed: number, scale = 1): Stamp {
  const s = new Solid();
  const leaf = { ramp: P.leaf, tex: texSpeckle(0.32, seed), bias: 1 };
  s.cyl([0, 0, 0], [0, 9, 0], 2.2 * scale, { ramp: P.wood, bias: 1 });
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + hash2(seed, i, 1);
    const r = (6 + hash2(seed, i, 2) * 3) * scale;
    s.sphere([Math.cos(a) * 6 * scale, (15 + hash2(seed, i, 3) * 5) * scale, Math.sin(a) * 5 * scale], r, leaf);
  }
  s.sphere([0, 21 * scale, 0], 8.5 * scale, leaf);
  const r = paint(s, orthoView(0.75), 52, 54, 26, 46, { shadow: [0.8, -0.2] });
  return { pix: r.pix, ax: 26, ay: 46 };
}

function pineTree(seed: number, scale = 1): Stamp {
  const s = new Solid();
  const nd = { ramp: P.pine, tex: texSpeckle(0.28, seed), bias: 1 };
  s.cyl([0, 0, 0], [0, 6, 0], 1.8, { ramp: P.wood, bias: 1 });
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const y = (5 + i * 7) * scale;
    const r = (12 - i * 2.6) * scale * (0.9 + hash2(seed, i, 4) * 0.2);
    s.cyl([0, y, 0], [0, y + 11 * scale, 0], r, nd, 0.4);
  }
  const r = paint(s, orthoView(0.75), 44, 58, 22, 50, { shadow: [0.8, -0.2] });
  return { pix: r.pix, ax: 22, ay: 50 };
}

function stump(seed: number): Stamp {
  const s = new Solid();
  s.cyl([0, 0, 0], [0, 3.5, 0], 3, { ramp: P.wood, bias: 1 });
  s.cyl([0, 3.4, 0], [0, 3.6, 0], 2.6, { ramp: P.thatch, bias: 1, flat: 1 });
  s.cap([2, 0.5, 1], [6, 0.3, 3 + hash2(seed, 1, 1) * 2], 0.9, 0.5, { ramp: P.wood });
  const r = paint(s, orthoView(0.75), 20, 16, 9, 11);
  return { pix: r.pix, ax: 9, ay: 11 };
}

function bush(seed: number): Stamp {
  const s = new Solid();
  const leaf = { ramp: P.leaf, tex: texSpeckle(0.35, seed), bias: 2 };
  for (let i = 0; i < 4; i++) s.sphere([(hash2(seed, i, 1) - 0.5) * 7, 3 + hash2(seed, i, 2) * 2, (hash2(seed, i, 3) - 0.5) * 4], 3 + hash2(seed, i, 4) * 1.5, leaf);
  const r = paint(s, orthoView(0.75), 20, 16, 10, 12, { shadow: [0.8, -0.2] });
  return { pix: r.pix, ax: 10, ay: 12 };
}

function boulder(seed: number): Stamp {
  const s = new Solid();
  const m = { ramp: P.rock, tex: texSpeckle(0.2, seed), bias: 1 };
  s.box([0, 2.5, 0], [4 + hash2(seed, 1, 1) * 2, 2.6, 3], m, mul(rotY(hash2(seed, 2, 2) * 3), rotX(0.3)), 1.2);
  if (hash2(seed, 3, 3) > 0.4) s.box([4, 1.4, 2], [2.2, 1.6, 2], m, rotY(hash2(seed, 4, 4) * 3), 0.8);
  const r = paint(s, orthoView(0.75), 22, 16, 10, 12, { shadow: [0.8, -0.2] });
  return { pix: r.pix, ax: 10, ay: 12 };
}

// ---------------------------------------------------------------------------

export class PixelTerrain {
  readonly mesh: THREE.Mesh;
  readonly group = new THREE.Group();
  readonly water = new THREE.Group();
  private data = new Uint8Array(SIZE * SIZE * 4);
  private tex: THREE.DataTexture;
  private noiseA = new Float32Array(NG * NG);
  private noiseB = new Float32Array(NG * NG);
  private wear = new Float32Array(N * N);
  private leafy: Stamp[] = [];
  private pines: Stamp[] = [];
  private stumps: Stamp[] = [];
  private bushes: Stamp[] = [];
  private boulders: Stamp[] = [];
  private felled = new Uint8Array(N * N);
  private dirty: Rect | null = null;
  private uniforms = { map: { value: null as THREE.Texture | null }, uTime: { value: 0 } };
  renderer: THREE.WebGLRenderer | null = null;

  constructor(private map: GameMap) {
    for (let i = 0; i < NG * NG; i++) {
      const x = i % NG,
        y = Math.floor(i / NG);
      this.noiseA[i] = vnoise(x / 5, y / 5, 11) * 0.6 + vnoise(x / 2, y / 2, 12) * 0.4;
      this.noiseB[i] = vnoise(x / 18, y / 18, 21) * 0.65 + vnoise(x / 7, y / 7, 22) * 0.35;
    }
    for (let i = 0; i < 5; i++) this.leafy.push(leafyTree(100 + i, 0.95 + (i % 3) * 0.07));
    for (let i = 0; i < 3; i++) this.pines.push(pineTree(200 + i, 0.95 + i * 0.06));
    for (let i = 0; i < 3; i++) this.stumps.push(stump(300 + i));
    for (let i = 0; i < 4; i++) this.bushes.push(bush(400 + i));
    for (let i = 0; i < 4; i++) this.boulders.push(boulder(500 + i));

    this.repaint({ x0: 0, y0: 0, x1: SIZE, y1: SIZE });
    this.tex = new THREE.DataTexture(this.data, SIZE, SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.tex.magFilter = THREE.NearestFilter;
    this.tex.minFilter = THREE.NearestFilter;
    this.tex.generateMipmaps = false;
    this.tex.flipY = false;
    this.tex.needsUpdate = true;
    this.uniforms.map.value = this.tex;
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      depthWrite: false,
      depthTest: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D map; uniform float uTime; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
          vec4 c = texture2D(map, uv);
          if (c.a < 0.995) {
            // water: drifting glints, a few pixels each, stepping like hand animation
            vec2 p = floor(uv * ${SIZE.toFixed(1)});
            vec2 cell = floor(vec2(p.x / 9.0, p.y / 5.0));
            float r = h(cell);
            float ph = fract(r * 7.0 + floor(uTime * 6.0) / 24.0);
            float lx = mod(p.x + floor(r * 9.0), 9.0);
            float ly = mod(p.y, 5.0);
            float on = step(0.82, ph) * step(ly, 0.5) * step(lx, 2.5 * (1.0 - abs(ph - 0.91) * 8.0));
            c.rgb = mix(c.rgb, vec3(0.55, 0.75, 0.86), on * 0.85);
          }
          gl_FragColor = vec4(c.rgb, 1.0);
        }`,
    });
    const g = new THREE.PlaneGeometry(WORLD, WORLD);
    g.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.position.set(WORLD / 2, 0, WORLD / 2);
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
  }

  // ---- field sampling -------------------------------------------------------

  private tileVal(tx: number, tz: number, f: (g: Ground, i: number) => number) {
    tx = Math.max(0, Math.min(N - 1, tx));
    tz = Math.max(0, Math.min(N - 1, tz));
    const i = tz * N + tx;
    return f(this.map.ground[i] as Ground, i);
  }

  /** Bilinear blend of a per-tile value at a pixel. */
  private field(px: number, py: number, f: (g: Ground, i: number) => number) {
    const u = px / TPX - 0.5,
      v = py / TPX - 0.5;
    const x0 = Math.floor(u),
      y0 = Math.floor(v);
    const fx = u - x0,
      fy = v - y0;
    const a = this.tileVal(x0, y0, f),
      b = this.tileVal(x0 + 1, y0, f),
      c = this.tileVal(x0, y0 + 1, f),
      d = this.tileVal(x0 + 1, y0 + 1, f);
    const sx = fx * fx * (3 - 2 * fx),
      sy = fy * fy * (3 - 2 * fy);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }

  private noise(arr: Float32Array, px: number, py: number) {
    const u = px / 4,
      v = py / 4;
    const x = Math.floor(u),
      y = Math.floor(v);
    const fx = u - x,
      fy = v - y;
    const i = y * NG + x;
    return arr[i] + (arr[i + 1] - arr[i]) * fx + (arr[i + NG] - arr[i]) * fy + (arr[i] - arr[i + 1] - arr[i + NG] + arr[i + NG + 1]) * fx * fy;
  }

  private put(px: number, py: number, c: number, water = false) {
    const o = (py * SIZE + px) * 4;
    const [r, g, b] = rgb(c);
    this.data[o] = r;
    this.data[o + 1] = g;
    this.data[o + 2] = b;
    this.data[o + 3] = water ? 250 : 255;
  }

  private pick(r: Ramp, v: number, x: number, y: number) {
    // ordered dither between two ramp steps for soft, painterly gradients
    const f = Math.max(0, Math.min(r.length - 1.001, v));
    const i = Math.floor(f);
    return r[f - i > bayer(x, y) ? Math.min(r.length - 1, i + 1) : i];
  }

  // ---- painting -------------------------------------------------------------

  private repaint(R: Rect) {
    const m = this.map;
    const isW = (g: Ground) => (g === Ground.Water || g === Ground.Shallow ? 1 : 0);
    for (let y = R.y0; y < R.y1; y++)
      for (let x = R.x0; x < R.x1; x++) {
        const nA = this.noise(this.noiseA, x, y),
          nB = this.noise(this.noiseB, x, y);
        const jit = (nA - 0.5) * 0.42;
        const w = this.field(x, y, isW) + jit;
        if (w > 0.5) {
          // water: deeper (darker) away from shore
          const shore = this.field(x, y, (_g, i) => Math.min(6, m.shore[i]));
          const shallow = this.field(x, y, (g) => (g === Ground.Shallow ? 1 : 0));
          const e = w - 0.5;
          let v = 4.6 - Math.min(3.2, shore * 0.65) + shallow * 1.2 + (nB - 0.5) * 1.4;
          if (e < 0.05) v = 6.2; // surf line
          else if (e < 0.09) v += 1.2;
          let c = this.pick(P.water, v, x, y);
          // wave squiggles: short horizontal highlights
          if (e > 0.12 && hash2(Math.floor(x / 7), y, 5) < 0.06 && x % 7 < 3) c = P.water[Math.min(7, Math.round(v) + 2)];
          if (e < 0.05 && hash2(x, y, 7) < 0.35) c = P.water[7];
          this.put(x, y, c, true);
          continue;
        }
        const e = 0.5 - w; // distance onto land
        if (e < 0.16) {
          // beach: dark wet sand at the waterline, then dry sand
          const v = e < 0.05 ? 1.2 : 2.6 + (nB - 0.5) * 2 + (e - 0.05) * 6;
          let c = this.pick(P.sand, v, x, y);
          if (hash2(x, y, 9) < 0.04) c = P.sand[Math.max(0, Math.round(v) - 2)];
          this.put(x, y, c);
          continue;
        }
        const rock = this.field(x, y, (g) => (g === Ground.Rock ? 1 : 0)) + jit * 1.2;
        if (rock > 0.5) {
          this.put(x, y, this.crag(x, y, rock));
          continue;
        }
        const dirt = this.field(x, y, (g, i) => Math.max(g === Ground.Dirt ? 1 : 0, this.wear[i])) + (nA - 0.5) * 0.55;
        if (dirt > 0.5) {
          let v = 3.2 + (nB - 0.5) * 2.4 + Math.min(1, (dirt - 0.5) * 3) * 0.3;
          if (dirt < 0.56) v -= 1; // darker rim where grass gives way
          let c = this.pick(P.dirt, v, x, y);
          const hh = hash2(x, y, 13);
          if (hh < 0.012) c = P.rock[5];
          else if (hh < 0.03) c = P.dirt[1];
          this.put(x, y, c);
          continue;
        }
        // grass: broad light/dark patches, dithered, with tufts
        let v = 3.25 + (nB - 0.5) * 2.2 + (nA - 0.5) * 0.35;
        if (dirt > 0.4) v -= (dirt - 0.4) * 6; // shade at the dirt edge
        if (rock > 0.38) v -= (rock - 0.38) * 8;
        this.put(x, y, this.pick(P.grass, v, x, y));
      }
    this.grassDetail(R);
    this.props(R);
  }

  /** Chunky boulders: voronoi cells lit from the upper left with dark cracks. */
  private crag(x: number, y: number, k: number) {
    const C = 11;
    const cx = Math.floor(x / C),
      cy = Math.floor(y / C);
    let d1 = 1e9,
      d2 = 1e9,
      bx = 0,
      by = 0,
      bid = 0;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const gx = cx + i,
          gy = cy + j;
        const px = (gx + 0.15 + hash2(gx, gy, 31) * 0.7) * C,
          py = (gy + 0.15 + hash2(gx, gy, 32) * 0.7) * C;
        const d = Math.hypot(x - px, (y - py) * 1.15);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          bx = x - px;
          by = y - py;
          bid = gx * 7 + gy * 13;
        } else if (d < d2) d2 = d;
      }
    if (d2 - d1 < 1.2) return P.rock[0];
    const lit = (-bx - by) / (C * 0.9) + 0.25 - d1 / (C * 1.6);
    let v = 3.2 + lit * 2.2 + hash2(bid, 1, 33) * 0.8 + Math.min(1, (k - 0.5) * 2) * 0.4;
    if (d2 - d1 < 2.4) v -= 1.2;
    return this.pick(P.rock, v, x, y);
  }

  private grassDetail(R: Rect) {
    const t0x = Math.floor(R.x0 / TPX),
      t1x = Math.ceil(R.x1 / TPX),
      t0y = Math.floor(R.y0 / TPX),
      t1y = Math.ceil(R.y1 / TPX);
    for (let tz = t0y; tz < t1y; tz++)
      for (let tx = t0x; tx < t1x; tx++) {
        if (tx < 0 || tz < 0 || tx >= N || tz >= N) continue;
        const g = this.map.ground[tz * N + tx];
        if (g !== Ground.Grass) continue;
        for (let k = 0; k < 7; k++) {
          const x = tx * TPX + Math.floor(hash2(tx * 7 + k, tz, 41) * 30) + 1,
            y = tz * TPX + Math.floor(hash2(tx, tz * 7 + k, 42) * 30) + 1;
          if (x < R.x0 || x >= R.x1 - 1 || y < R.y0 + 1 || y >= R.y1) continue;
          if (!this.isGrassPx(x, y)) continue;
          const kind = hash2(tx, tz, 43 + k);
          if (kind < 0.07) {
            // a little flower
            const col = kind < 0.025 ? P.furWhite[6] : kind < 0.05 ? P.gold[5] : P.purple[5];
            this.put(x, y, col);
            this.put(x, y + 1, P.grass[1]);
          } else {
            // grass tuft: a bright blade over darker roots
            this.put(x, y, P.grass[6]);
            this.put(x - 1, y + 1, P.grass[2]);
            this.put(x + 1, y + 1, P.grass[2]);
            if (kind > 0.6) this.put(x + 1, y, P.grass[5]);
          }
        }
      }
  }

  private isGrassPx(x: number, y: number) {
    const o = (y * SIZE + x) * 4;
    const g = this.data[o + 1];
    return this.data[o + 3] === 255 && g > this.data[o] && g > this.data[o + 2] + 10;
  }

  private stamp(st: Stamp, cx: number, cy: number, R: Rect, flip = false) {
    const p = st.pix;
    for (let y = 0; y < p.h; y++) {
      const py = cy - st.ay + y;
      if (py < R.y0 || py >= R.y1) continue;
      for (let x = 0; x < p.w; x++) {
        const px = cx - st.ax + x;
        if (px < R.x0 || px >= R.x1) continue;
        const v = p.px[y * p.w + (flip ? p.w - 1 - x : x)];
        if (v) this.put(px, py, v & 0xffffff);
      }
    }
  }

  /** Trees, stumps, bushes and rocks overlapping the rect, in painter's order. */
  private props(R: Rect) {
    const m = this.map;
    const tz0 = Math.max(0, Math.floor(R.y0 / TPX) - 1),
      tz1 = Math.min(N - 1, Math.ceil(R.y1 / TPX) + 2);
    const tx0 = Math.max(0, Math.floor(R.x0 / TPX) - 1),
      tx1 = Math.min(N - 1, Math.ceil(R.x1 / TPX) + 1);
    for (let tz = tz0; tz <= tz1; tz++)
      for (let tx = tx0; tx <= tx1; tx++) {
        const i = tz * N + tx;
        const h = hash2(tx, tz, 51);
        const bx = tx * TPX + 16 + Math.floor((hash2(tx, tz, 52) - 0.5) * 8),
          by = tz * TPX + 24 + Math.floor((hash2(tx, tz, 53) - 0.5) * 6);
        if (m.trees[i]) {
          // pines along forest edges, broadleaf in the deep wood
          let edge = 0;
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!m.trees[(tz + dz) * N + tx + dx]) edge++;
          const pine = edge > 0 ? h < 0.55 : h < 0.18;
          const set = pine ? this.pines : this.leafy;
          this.stamp(set[Math.floor(hash2(tx, tz, 54) * set.length)], bx, by, R, h > 0.5);
        } else if (this.felled[i]) {
          this.stamp(this.stumps[Math.floor(h * this.stumps.length)], bx, by - 6, R, h > 0.5);
        } else if (m.ground[i] === Ground.Grass && !m.occupied[i] && this.wear[i] < 0.3) {
          if (h < 0.05) this.stamp(this.bushes[Math.floor(hash2(tx, tz, 55) * this.bushes.length)], bx, by, R, h < 0.025);
          else if (h < 0.075 || (h < 0.2 && this.nearRock(tx, tz))) this.stamp(this.boulders[Math.floor(hash2(tx, tz, 56) * this.boulders.length)], bx, by, R, h < 0.06);
        }
      }
  }

  private nearRock(tx: number, tz: number) {
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) if (this.map.groundAt(tx + dx, tz + dz) === Ground.Rock) return true;
    return false;
  }

  // ---- edits ----------------------------------------------------------------

  private touch(tx0: number, tz0: number, tx1: number, tz1: number) {
    const R: Rect = {
      x0: Math.max(0, tx0 * TPX - 24),
      y0: Math.max(0, tz0 * TPX - 48),
      x1: Math.min(SIZE, (tx1 + 1) * TPX + 24),
      y1: Math.min(SIZE, (tz1 + 1) * TPX + 16),
    };
    this.repaint(R);
    const d = this.dirty;
    this.dirty = d ? { x0: Math.min(d.x0, R.x0), y0: Math.min(d.y0, R.y0), x1: Math.max(d.x1, R.x1), y1: Math.max(d.y1, R.y1) } : R;
  }

  fell(tile: number) {
    this.felled[tile] = 1;
    const tx = tile % N,
      tz = Math.floor(tile / N);
    this.touch(tx, tz, tx, tz);
  }
  hit(_tile: number) {}

  /** Trodden ground around a building. */
  paintDirt(tx: number, tz: number, size: number) {
    for (let z = tz - 1; z <= tz + size; z++)
      for (let x = tx - 1; x <= tx + size; x++) {
        if (x < 0 || z < 0 || x >= N || z >= N) continue;
        const inside = x >= tx && x < tx + size && z >= tz && z < tz + size;
        this.wear[z * N + x] = Math.max(this.wear[z * N + x], inside ? 0.75 : 0.42);
      }
    this.touch(tx - 1, tz - 1, tx + size, tz + size);
  }

  /** A worn footpath between two world points. */
  paintPath(x0: number, z0: number, x1: number, z1: number) {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (TILE * 0.5));
    let a = N,
      b = N,
      c = 0,
      d = 0;
    for (let i = 0; i <= n; i++) {
      const tx = Math.floor((x0 + ((x1 - x0) * i) / n) / TILE),
        tz = Math.floor((z0 + ((z1 - z0) * i) / n) / TILE);
      if (tx < 0 || tz < 0 || tx >= N || tz >= N) continue;
      if (this.map.ground[tz * N + tx] !== Ground.Grass) continue;
      this.wear[tz * N + tx] = Math.max(this.wear[tz * N + tx], 0.62);
      a = Math.min(a, tx);
      b = Math.min(b, tz);
      c = Math.max(c, tx);
      d = Math.max(d, tz);
    }
    if (c >= a) this.touch(a, b, c, d);
  }

  clear(_tx: number, _tz: number, _size: number) {}

  update(t: number) {
    this.uniforms.uTime.value = t;
    if (this.dirty) {
      this.upload(this.dirty);
      this.dirty = null;
    }
  }

  private upload(R: Rect) {
    const r = this.renderer;
    const w = R.x1 - R.x0,
      h = R.y1 - R.y0;
    if (!r || w * h > SIZE * SIZE * 0.25) {
      this.tex.needsUpdate = true;
      return;
    }
    const props = r.properties.get(this.tex) as { __webglTexture?: WebGLTexture };
    if (!props.__webglTexture) {
      this.tex.needsUpdate = true;
      return;
    }
    const gl = r.getContext() as WebGL2RenderingContext;
    const sub = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) sub.set(this.data.subarray(((R.y0 + y) * SIZE + R.x0) * 4, ((R.y0 + y) * SIZE + R.x1) * 4), y * w * 4);
    r.state.bindTexture(gl.TEXTURE_2D, props.__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, R.x0, R.y0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, sub);
  }

  /** Colour of the minimap pixel for a tile (sampled from the painting). */
  tileColor(tx: number, tz: number): [number, number, number] {
    const o = ((tz * TPX + 16) * SIZE + tx * TPX + 16) * 4;
    return [this.data[o], this.data[o + 1], this.data[o + 2]];
  }
}
