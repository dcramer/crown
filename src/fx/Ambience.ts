/**
 * World life that means nothing to the match: crows crossing high overhead with their shadows on
 * the ground, leaves falling out of the woods, a rabbit or a crow on the grass now and then.
 * Presentation only (Math.random, never srand; reads nothing from the sim): pooled sprites,
 * spawned in view and dropped once they leave it. The fog overlay (renderOrder 50) hides them
 * where the player can't see; spawning also skips fogged tiles so nothing lives in the dark.
 */
import * as THREE from 'three';
import { Pix } from '../pixel/Pix';
import { PPU } from '../render/Renderer';
import { fowUniforms } from '../render/FogView';
import { Ground, N, TILE, type GameMap } from '../world/GameMap';

/** A slow gust value in −1..1, the same everywhere at a given moment (seconds). */
export function wind(t = performance.now() / 1000) {
  return 0.6 * Math.sin(t * 0.13) + 0.3 * Math.sin(t * 0.37 + 1.3) + 0.1 * Math.sin(t * 1.1 + 0.4);
}

function makeTexture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** Draw rows of a frame: each char maps to a colour through `pal` ('.' is empty). */
function rows(p: Pix, ox: number, art: string[], pal: Record<string, number>) {
  for (let y = 0; y < art.length; y++)
    for (let x = 0; x < art[y].length; x++) {
      const c = pal[art[y][x]];
      if (c !== undefined) p.set(ox + x, y, c);
    }
}

// crows seen from above: wings up, level, down (7×4)
const CROW = [
  ['b.....b', '.g...g.', '..wHw..', '...t...'],
  ['.......', 'bggHggb', '..www..', '...t...'],
  ['...H...', '.gwwwg.', 'b..t..b', '.......'],
];
// a rabbit side-on, sitting and mid-hop (6×5), and a crow on the ground, standing and pecking (6×4)
const RABBIT = [
  ['.....e.', '....hh.', '.rRRrhk', 'LrrrrB.', '.d..dd.'],
  ['......e', 'L...rhh', 'rRRRrr.', '.rrrB..', 'd....d.'],
];
const GCROW = [
  ['..HH..', 'bwwwHk', '.www..', '.t.t..'],
  ['......', '..ww..', 'bwwwHH', '.t.t.k'],
];
const PAL = {
  b: 0x1a1a1e, // wing tip
  g: 0x3a3a44, // wing, catching the light
  w: 0x2a2521, // body
  H: 0x3a332c, // head / lit back
  t: 0x141210, // tail
  k: 0x5a5040, // beak
  e: 0x4a3e32, // ear
  h: 0x6a5a48, // rabbit head
  L: 0x9a8c74, // scut
  d: 0x3a3028, // rabbit belly and feet
  r: 0x786852, // rabbit body
  R: 0x988670, // rabbit back, lit
  B: 0x4a3e30, // rabbit haunch shade
};

/** A strip of frames; `ink` frames get a 1px margin and an ink outline (art w×h inside a (w+2)×(h+2) cell). */
function strip(frames: string[][], w: number, h: number, ink = false) {
  const m = ink ? 1 : 0;
  const cw = w + 2 * m;
  const p = new Pix(cw * frames.length, h + 2 * m);
  frames.forEach((f, i) => {
    const q = new Pix(cw, h + 2 * m);
    for (let y = 0; y < f.length; y++)
      for (let x = 0; x < f[y].length; x++) {
        const c = PAL[f[y][x] as keyof typeof PAL];
        if (c !== undefined) q.set(m + x, m + y, c);
      }
    // a warm dark edge, not black: a black-lined critter read as a stain on the grass
    if (ink) q.outline(0x2e251c);
    p.blit(q, i * cw, 0);
  });
  return makeTexture(p.toCanvas());
}

interface Sprite {
  m: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  tex: THREE.Texture;
  n: number;
}

function sprite(scene: THREE.Scene, base: THREE.Texture, frames: number, w: number, h: number, order: number, alphaTest = 0.5): Sprite {
  const tex = base.clone();
  tex.repeat.set(1 / frames, 1);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest, depthTest: false, depthWrite: false });
  const m = new THREE.Mesh(QUAD, mat);
  m.scale.set(w / PPU, h / PPU, 1);
  m.renderOrder = order;
  m.visible = false;
  m.frustumCulled = false;
  scene.add(m);
  return { m, mat, tex, n: frames };
}
const QUAD = new THREE.PlaneGeometry(1, 1);

function frame(s: Sprite, i: number) {
  s.tex.offset.x = (i % s.n) / s.n;
}
/** Place on the art-pixel grid so nothing shimmers between pixels. */
function place(s: Sprite, x: number, y: number, z: number) {
  s.m.position.set(Math.round(x * PPU) / PPU, Math.round(y * PPU) / PPU, Math.round(z * PPU) / PPU);
}

const FLOCK = 6;
const LEAVES = 20;
const CRITTERS = 3;
const LEAF_TINT = [0xa09a50, 0xc09040, 0xaa5a30, 0x908048, 0xb0a458];

export class Ambience {
  private birds: Sprite[] = [];
  private shadows: Sprite[] = [];
  /** per bird: offset from the flock centre (x, z), height, flap phase, glide timer */
  private bOx = new Float32Array(FLOCK);
  private bOz = new Float32Array(FLOCK);
  private bY = new Float32Array(FLOCK);
  private bPh = new Float32Array(FLOCK);
  private bGlide = new Float32Array(FLOCK);
  private flockN = 0;
  private fx = 0;
  private fz = 0;
  private fvx = 0;
  private fvz = 0;
  private flockT = 8 + Math.random() * 10;

  private leaves: Sprite[] = [];
  private lx = new Float32Array(LEAVES);
  private ly = new Float32Array(LEAVES);
  private lz = new Float32Array(LEAVES);
  private lvy = new Float32Array(LEAVES);
  private lph = new Float32Array(LEAVES);
  /** seconds lying on the ground; < 0 while still falling */
  private lRest = new Float32Array(LEAVES);
  private leafT = 0;

  private critters: Sprite[] = [];
  /** 0 rabbit, 1 crow */
  private cKind = new Uint8Array(CRITTERS);
  private cx = new Float32Array(CRITTERS);
  private cz = new Float32Array(CRITTERS);
  private cDir = new Float32Array(CRITTERS);
  private cAge = new Float32Array(CRITTERS);
  private cHop = new Float32Array(CRITTERS);
  private cWait = new Float32Array(CRITTERS);
  private cFlee = new Float32Array(CRITTERS);
  private critterT = 6 + Math.random() * 10;
  private t = 0;

  constructor(
    scene: THREE.Scene,
    private map: GameMap,
    private camera: THREE.Camera,
  ) {
    const crow = strip(CROW, 7, 4);
    // a soft 5×2 dithered oval, not a stroke (a dash read as a stone fleck)
    const sp = new Pix(5, 2);
    for (const [x, y] of [[1, 0], [3, 0], [0, 1], [2, 1], [4, 1]]) sp.set(x, y, 0x0c0a08);
    const shadow = makeTexture(sp.toCanvas());
    const lp = new Pix(6, 2);
    // a leaf flat (diagonal, lit and dark halves) and edge-on: tinted per leaf through the material
    rows(lp, 0, ['ab.', '.ba'], { a: 0xffffff, b: 0xb0b0b0 });
    rows(lp, 3, ['.a.', '.b.'], { a: 0xffffff, b: 0xb0b0b0 });
    const leaf = makeTexture(lp.toCanvas());
    const rabbit = strip(RABBIT, 7, 5, true);
    const gcrow = strip(GCROW, 6, 4);
    for (let i = 0; i < FLOCK; i++) {
      this.birds.push(sprite(scene, crow, 3, 7, 4, 14));
      const s = sprite(scene, shadow, 1, 5, 2, -3, 0.05);
      s.mat.opacity = 0.4;
      this.shadows.push(s);
    }
    for (let i = 0; i < LEAVES; i++) this.leaves.push(sprite(scene, leaf, 2, 3, 2, 11, 0.05));
    for (let i = 0; i < CRITTERS; i++) {
      // even slots rabbits, odd slots ground crows; the kind is fixed per slot so textures never swap
      this.cKind[i] = i & 1;
      this.critters.push(sprite(scene, i & 1 ? gcrow : rabbit, 2, i & 1 ? 6 : 9, i & 1 ? 4 : 7, 2));
    }
  }

  /** The view rectangle in world units. */
  private get view() {
    const c = this.camera as unknown as { cx: number; cz: number; viewW: number; viewH: number };
    return c;
  }

  /** Lit enough to be worth living in (the blurred fog texture: 255 in sight, ~128 remembered). */
  private seen(tx: number, tz: number) {
    const d = fowUniforms.uFowTex.value.image.data as Uint8Array;
    return d[tz * N + tx] > 170;
  }

  update(dt: number) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.1);
    this.t += dt;
    const v = this.view;
    if (v.cx === undefined) return;
    this.updateBirds(dt, v.cx, v.cz, v.viewW, v.viewH);
    this.updateLeaves(dt, v.cx, v.cz, v.viewW, v.viewH);
    this.updateCritters(dt, v.cx, v.cz, v.viewW, v.viewH);
  }

  /** Force a flock, a flurry of leaves and a critter into view now (audits and tuning). */
  debugBurst() {
    for (let i = 0; i < this.flockN; i++) this.birds[i].m.visible = this.shadows[i].m.visible = false;
    this.flockN = 0;
    this.flockT = 0;
    this.critterT = 0;
    this.leafT = -3;
  }

  // ---- crows overhead --------------------------------------------------------------------------

  private updateBirds(dt: number, cx: number, cz: number, w: number, h: number) {
    if (!this.flockN) {
      this.flockT -= dt;
      if (this.flockT > 0) return;
      this.flockT = 25 + Math.random() * 35;
      this.spawnFlock(cx, cz, w, h);
      return;
    }
    this.fx += this.fvx * dt;
    this.fz += this.fvz * dt;
    let any = false;
    for (let i = 0; i < this.flockN; i++) {
      const b = this.birds[i],
        s = this.shadows[i];
      const x = this.fx + this.bOx[i],
        z = this.fz + this.bOz[i];
      // flap for a beat, then glide on level wings
      this.bGlide[i] -= dt;
      if (this.bGlide[i] < -1.6) this.bGlide[i] = 0.8 + Math.random() * 1.6;
      this.bPh[i] += dt * 9;
      frame(b, this.bGlide[i] > 0 ? 1 : Math.floor(this.bPh[i]) % 4 === 3 ? 1 : Math.floor(this.bPh[i]) % 4 === 0 ? 0 : 2);
      place(b, x, this.bY[i], z);
      // the shadow falls a little down-sun of the point under the bird
      place(s, x + 1.5, 0.02, z + 0.8);
      // screen position: up is y − (z − cz)
      const sy = this.bY[i] - (z - cz);
      if (Math.abs(x - cx) < w / 2 + 12 && Math.abs(sy) < h / 2 + 12) any = true;
      if (Math.abs(x + 1.5 - cx) < w / 2 + 12 && Math.abs(z + 0.8 - cz) < h / 2 + 12) any = true;
    }
    if (!any) {
      for (let i = 0; i < this.flockN; i++) this.birds[i].m.visible = this.shadows[i].m.visible = false;
      this.flockN = 0;
    }
  }

  private spawnFlock(cx: number, cz: number, w: number, h: number) {
    const n = 2 + Math.floor(Math.random() * (FLOCK - 1));
    // come in just past a random point of the view's rim (an ellipse on screen), aimed near the
    // middle, and keep going; screen up is y − (z − cz), so the flock sits 12 units "north" of its shadow
    const a = Math.random() * Math.PI * 2;
    const tx = cx + (Math.random() - 0.5) * w * 0.5,
      tz = cz + 12 + (Math.random() - 0.5) * h * 0.5;
    this.fx = cx + Math.cos(a) * (w / 2 + 6);
    this.fz = cz + 12 - Math.sin(a) * (h / 2 + 6);
    const dx = tx - this.fx,
      dz = tz - this.fz;
    const d = Math.hypot(dx, dz) || 1;
    const speed = 6 + Math.random() * 3;
    this.fvx = (dx / d) * speed;
    this.fvz = (dz / d) * speed;
    // a loose V: each bird trails the leader to alternate sides
    const px = -this.fvz / speed,
      pz = this.fvx / speed;
    for (let i = 0; i < n; i++) {
      const rank = Math.ceil(i / 2),
        side = i & 1 ? 1 : -1;
      const back = rank * 1.6 + Math.random() * 0.8,
        out = rank * 1.4 * side + (Math.random() - 0.5) * 0.6;
      this.bOx[i] = (-this.fvx / speed) * back + px * out;
      this.bOz[i] = (-this.fvz / speed) * back + pz * out;
      this.bY[i] = 11 + Math.random() * 2.5;
      this.bPh[i] = Math.random() * 4;
      this.bGlide[i] = Math.random() * 1.5;
      this.birds[i].m.visible = true;
      this.shadows[i].m.visible = true;
    }
    this.flockN = n;
  }

  // ---- leaves out of the woods -----------------------------------------------------------------

  private updateLeaves(dt: number, cx: number, cz: number, w: number, h: number) {
    this.leafT -= dt;
    // a few tries per spawn tick for a wooded, seen tile in view
    while (this.leafT <= 0) {
      this.leafT += 0.35 + Math.random() * 0.5;
      const slot = this.freeLeaf();
      if (slot < 0) break;
      for (let k = 0; k < 16; k++) {
        const tx = Math.floor((cx + (Math.random() - 0.5) * w) / TILE),
          tz = Math.floor((cz + (Math.random() - 0.5) * h) / TILE);
        if (tx < 0 || tz < 0 || tx >= N || tz >= N - 1) continue;
        // the wood's southern edge: the leaf drifts down over the canopy and lands on open ground in
        // front of it (inside a wood it would fall into the trees and never be seen)
        if (!this.map.trees[tz * N + tx] || this.map.trees[(tz + 1) * N + tx] || !this.seen(tx, tz + 1)) continue;
        this.lx[slot] = (tx + Math.random()) * TILE;
        this.lz[slot] = (tz + 1 + Math.random() * 0.8) * TILE;
        this.ly[slot] = 2.2 + Math.random() * 1.6;
        this.lvy[slot] = 0.45 + Math.random() * 0.35;
        this.lph[slot] = Math.random() * 6.28;
        this.lRest[slot] = -1;
        const s = this.leaves[slot];
        s.mat.color.setHex(LEAF_TINT[Math.floor(Math.random() * LEAF_TINT.length)]);
        s.mat.opacity = 1;
        s.m.visible = true;
        break;
      }
    }
    const gust = wind();
    for (let i = 0; i < LEAVES; i++) {
      const s = this.leaves[i];
      if (!s.m.visible) continue;
      if (this.lRest[i] >= 0) {
        // lying on the ground, then gone
        this.lRest[i] += dt;
        s.mat.opacity = Math.max(0, 1 - (this.lRest[i] - 1.5) / 1.5);
        if (this.lRest[i] > 3) s.m.visible = false;
        continue;
      }
      this.lph[i] += dt * 3.2;
      this.ly[i] -= this.lvy[i] * dt;
      this.lx[i] += (gust * 0.5 + 0.15) * dt;
      if (this.ly[i] <= 0.05) {
        this.ly[i] = 0.05;
        this.lRest[i] = 0;
        frame(s, 0);
      } else frame(s, Math.sin(this.lph[i] * 1.7) > 0 ? 0 : 1);
      place(s, this.lx[i] + Math.sin(this.lph[i]) * 0.35, this.ly[i], this.lz[i]);
      if (Math.abs(this.lx[i] - cx) > w / 2 + 4 || Math.abs(this.lz[i] - cz) > h / 2 + 4) s.m.visible = false;
    }
  }

  private freeLeaf() {
    for (let i = 0; i < LEAVES; i++) if (!this.leaves[i].m.visible) return i;
    return -1;
  }

  // ---- critters on the grass -------------------------------------------------------------------

  private updateCritters(dt: number, cx: number, cz: number, w: number, h: number) {
    this.critterT -= dt;
    if (this.critterT <= 0) {
      this.critterT = 12 + Math.random() * 20;
      this.spawnCritter(cx, cz, w, h);
    }
    for (let i = 0; i < CRITTERS; i++) {
      const s = this.critters[i];
      if (!s.m.visible) continue;
      this.cAge[i] += dt;
      if (!this.cFlee[i] && this.cAge[i] > 6 + ((i * 2.3) % 5)) {
        // startled: bolt for the nearer side edge
        this.cFlee[i] = 1;
        this.cDir[i] = this.cx[i] > cx ? (Math.random() - 0.5) * 0.6 : Math.PI + (Math.random() - 0.5) * 0.6;
      }
      let y = 0;
      if (this.cHop[i] > 0) {
        // a hop: a short arc forward (fleeing: longer, quicker hops)
        const len = this.cFlee[i] ? 0.28 : 0.4;
        this.cHop[i] -= dt / len;
        const k = Math.max(0, this.cHop[i]);
        const step = (this.cFlee[i] ? 4.5 : 1.6) * dt;
        this.cx[i] += Math.cos(this.cDir[i]) * step;
        this.cz[i] += Math.sin(this.cDir[i]) * step * 0.6;
        y = Math.sin(k * Math.PI) * (this.cKind[i] ? 0.25 : 0.4);
        frame(s, 1);
        if (this.cHop[i] <= 0) this.cWait[i] = this.cFlee[i] ? 0.05 : 0.6 + Math.random() * 1.8;
      } else {
        this.cWait[i] -= dt;
        // the crow pecks while it waits; the rabbit sits still
        frame(s, this.cKind[i] && Math.sin(this.cAge[i] * 7 + i) > 0.6 ? 1 : 0);
        if (this.cWait[i] <= 0) {
          this.cHop[i] = 1;
          if (!this.cFlee[i] && Math.random() < 0.4) this.cDir[i] += (Math.random() - 0.5) * 2;
        }
      }
      s.m.scale.x = ((Math.cos(this.cDir[i]) < 0 ? -1 : 1) * (this.cKind[i] ? 6 : 9)) / PPU;
      place(s, this.cx[i], y + (this.cKind[i] ? 2 : 3.5) / PPU, this.cz[i]);
      if (Math.abs(this.cx[i] - cx) > w / 2 + 2 || Math.abs(this.cz[i] - cz) > h / 2 + 2) s.m.visible = false;
    }
  }

  private spawnCritter(cx: number, cz: number, w: number, h: number) {
    let slot = -1;
    const start = Math.floor(Math.random() * CRITTERS);
    for (let k = 0; k < CRITTERS; k++) if (!this.critters[(start + k) % CRITTERS].m.visible) slot = (start + k) % CRITTERS;
    if (slot < 0) return;
    for (let k = 0; k < 10; k++) {
      // the outer band of the view, where it won't sit under the player's cursor
      const ex = Math.random() < 0.5 ? -1 : 1;
      const x = cx + ex * (0.3 + Math.random() * 0.15) * w,
        z = cz + (Math.random() - 0.5) * h * 0.7;
      const tx = Math.floor(x / TILE),
        tz = Math.floor(z / TILE);
      if (tx < 1 || tz < 1 || tx >= N - 1 || tz >= N - 1) continue;
      if (this.map.groundAt(tx, tz) !== Ground.Grass || !this.map.landFree(tx, tz) || this.map.trees[tz * N + tx] || !this.seen(tx, tz)) continue;
      this.cx[slot] = x;
      this.cz[slot] = z;
      // wander along the edge, then flee outward
      this.cDir[slot] = ex > 0 ? (Math.random() - 0.5) * 1.2 : Math.PI + (Math.random() - 0.5) * 1.2;
      this.cAge[slot] = 0;
      this.cHop[slot] = 0;
      this.cWait[slot] = 0.8 + Math.random();
      this.cFlee[slot] = 0;
      this.critters[slot].m.visible = true;
      return;
    }
  }
}
