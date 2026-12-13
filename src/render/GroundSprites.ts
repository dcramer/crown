/**
 * The ground's fine pieces: art at 4 texels an art pixel laid flat over the painted ground, so where the frame has
 * that many texels (density 4, render/Renderer.ts: the opening zoom and closer) the ground's sharpest lines match the
 * towns and the men standing on them. At the wider zooms the painter's own coarser drawing shows, the same design.
 *
 * - Bridges (PixelTerrain.bridgeArt): the painter's bridge on the fine grid, which at an angle stepped in
 *   6-screen-px stairs. One atlas, one draw.
 * - Cliffs (PixelTerrain.cliffTile): the painter's cliff a tile at a time, its faces drawn on the fine grid in bevelled
 *   slabs. Atlas pages of 256 tiles, one draw each, a tile slotted in as it is drawn; a tile the painter repaints is
 *   drawn again.
 * - Flat doodads (render/DecorArt.ts): banks, craters, walls, ruins, boardwalks and the like, worked onto the fine
 *   grid, coloured from the painting.
 *
 * Everything is drawn after the first frame, a few ms a frame, a cliff tile once the painter has painted under it
 * (nearest the view first), the painter's own showing until it is done. View-only: headless games never build it.
 */
import * as THREE from 'three';
import type { GameMap } from '../world/GameMap';
import { N } from '../world/GameMap';
import type { PixelTerrain, Rect } from '../world/PixelTerrain';
import { PPU } from './Renderer';
import { DecorArt } from './DecorArt';

/** Texels an art pixel. */
const D = 4;
/** Milliseconds a frame for drawing pieces. */
const BUDGET = 3;
/** Art pixels a tile, texels a cliff tile, and a cliff page's side in tiles. */
const TPX = 16;
const CT = TPX * D;
const PAGE = 16;

type Art = ReturnType<PixelTerrain['bridgeArt']>;
type Bridge = { bridge: number; broken: boolean; ax: number; ay: number; job: Art | null };
type Page = { tex: THREE.DataTexture; pos: THREE.BufferAttribute; mesh: THREE.Mesh; used: number };

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// (opaque where drawn, as the ground is: the frame's alpha is the unit mask, render/Renderer.ts)
const FRAG = /* glsl */ `
  uniform sampler2D map; varying vec2 vUv;
  void main() { vec4 c = texture2D(map, vUv); if (c.a < 0.5) discard; gl_FragColor = vec4(c.rgb, 1.0); }`;

function texture(data: Uint8Array, w: number, h: number) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.flipY = false;
  return t;
}

function mesh(g: THREE.BufferGeometry, tex: THREE.Texture) {
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: tex } }, depthWrite: false, depthTest: false, vertexShader: VERT, fragmentShader: FRAG }));
  // over the painted ground, under the rime and the Bitterium; hidden until something is drawn in it (the empty atlas
  // isn't uploaded on the first frame)
  m.renderOrder = -9.5;
  m.frustumCulled = false;
  m.visible = false;
  return m;
}

export class GroundSprites {
  private bridgeMesh: THREE.Mesh | null = null;
  private bridgeTex!: THREE.DataTexture;
  private bridges: Bridge[] = [];
  private W = 0;
  /** Tiles a cliff may show in; those painted under and waiting to be drawn (in the painter's order, nearest the
   * view first); and each drawn tile's slot. */
  private cliffs: Set<number>;
  private ready: number[] = [];
  private queued = new Set<number>();
  private slot = new Map<number, number>();
  private pages: Page[] = [];
  private head = 0;
  private decor: DecorArt;

  constructor(
    private scene: THREE.Scene,
    private terrain: PixelTerrain,
    private map: GameMap,
  ) {
    this.buildBridges();
    this.cliffs = new Set(terrain.cliffTiles());
    this.decor = new DecorArt(scene, terrain);
    terrain.onRepaint = (R) => this.repainted(R);
    terrain.onPaintAll = () => this.finish();
  }

  /** Draw everything still waiting now (captures and measurements, after the painter's own paintAll). */
  finish() {
    for (const b of this.bridges) while (b.job && !b.job.step(Infinity));
    this.frame(4, Infinity);
  }

  /**
   * The cliff tiles under a rect the painter has painted (and a pixel round it, which a tile reads at its edge),
   * queued to be drawn: the first time, or again.
   */
  private repainted(R: Rect) {
    this.decor.repainted(R.x0, R.y0, R.x1, R.y1);
    if (!this.cliffs.size) return;
    for (let tz = Math.max(0, ((R.y0 - 1) / TPX) | 0); tz <= Math.min(N - 1, (R.y1 / TPX) | 0); tz++)
      for (let tx = Math.max(0, ((R.x0 - 1) / TPX) | 0); tx <= Math.min(N - 1, (R.x1 / TPX) | 0); tx++) {
        const i = tz * N + tx;
        if (this.cliffs.has(i) && !this.queued.has(i)) {
          this.queued.add(i);
          this.ready.push(i);
        }
      }
  }

  private buildBridges() {
    const map = this.map;
    const arts = map.crossings.flatMap((c, i) => (c.kind === 'bridge' ? [{ i, art: this.terrain.bridgeArt(i, D) }] : []));
    if (!arts.length) return;
    // shelves, tallest first
    arts.sort((a, b) => b.art.h - a.art.h);
    const W = (this.W = Math.max(1024, ...arts.map((a) => a.art.w)));
    let x = 0,
      y = 0,
      shelf = 0;
    const at: [number, number][] = [];
    for (const { art } of arts) {
      if (x + art.w > W) {
        x = 0;
        y += shelf;
        shelf = 0;
      }
      at.push([x, y]);
      x += art.w;
      shelf = Math.max(shelf, art.h);
    }
    const H = y + shelf;
    this.bridgeTex = texture(new Uint8Array(W * H * 4), W, H);
    const pos: number[] = [],
      uv: number[] = [],
      index: number[] = [];
    arts.forEach(({ i, art }, k) => {
      const [ax, ay] = at[k];
      this.bridges.push({ bridge: i, broken: !!map.crossings[i].broken, ax, ay, job: art });
      // flat on the ground, its texel rows the map's rows (north first, as the painter's)
      const x0 = art.x0 / PPU,
        z0 = art.y0 / PPU,
        x1 = x0 + art.w / D / PPU,
        z1 = z0 + art.h / D / PPU;
      const n = pos.length / 3;
      pos.push(x0, 0, z0, x1, 0, z0, x0, 0, z1, x1, 0, z1);
      uv.push(ax / W, ay / H, (ax + art.w) / W, ay / H, ax / W, (ay + art.h) / H, (ax + art.w) / W, (ay + art.h) / H);
      index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    this.bridgeMesh = mesh(g, this.bridgeTex);
    this.scene.add(this.bridgeMesh);
  }

  /** A cliff page: 256 tile cells, each a quad laid on its tile when the cell is taken (degenerate till then). */
  private newPage(): Page {
    const S = PAGE * CT,
      tex = texture(new Uint8Array(S * S * 4), S, S);
    tex.needsUpdate = true;
    const n = PAGE * PAGE,
      pos = new THREE.BufferAttribute(new Float32Array(n * 12), 3),
      uv = new Float32Array(n * 8),
      index: number[] = [];
    for (let c = 0; c < n; c++) {
      const u0 = (c % PAGE) / PAGE,
        v0 = ((c / PAGE) | 0) / PAGE,
        u1 = u0 + 1 / PAGE,
        v1 = v0 + 1 / PAGE;
      uv.set([u0, v0, u1, v0, u0, v1, u1, v1], c * 8);
      index.push(c * 4, c * 4 + 2, c * 4 + 1, c * 4 + 1, c * 4 + 2, c * 4 + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', pos);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(index);
    const p = { tex, pos, mesh: mesh(g, tex), used: 0 };
    this.scene.add(p.mesh);
    this.pages.push(p);
    return p;
  }

  /** Draw one cliff tile into its slot (taking one if it has none and something shows), clearing it if nothing does. */
  private drawCliff(i: number) {
    const tx = i % N,
      tz = (i / N) | 0;
    const rgba = this.terrain.cliffTile(tx, tz, D);
    let s = this.slot.get(i);
    if (s === undefined) {
      if (!rgba) return;
      let p = this.pages[this.pages.length - 1];
      if (!p || p.used === PAGE * PAGE) p = this.newPage();
      s = (this.pages.length - 1) * PAGE * PAGE + p.used++;
      this.slot.set(i, s);
      const c = s % (PAGE * PAGE),
        x0 = (tx * TPX) / PPU,
        z0 = (tz * TPX) / PPU,
        x1 = x0 + TPX / PPU,
        z1 = z0 + TPX / PPU;
      (p.pos.array as Float32Array).set([x0, 0, z0, x1, 0, z0, x0, 0, z1, x1, 0, z1], c * 12);
      p.pos.needsUpdate = true;
    }
    const p = this.pages[(s / (PAGE * PAGE)) | 0],
      c = s % (PAGE * PAGE),
      S = PAGE * CT,
      cx = (c % PAGE) * CT,
      cy = ((c / PAGE) | 0) * CT,
      dst = p.tex.image.data as Uint8Array;
    for (let y = 0; y < CT; y++) {
      const o = ((cy + y) * S + cx) * 4;
      if (rgba) dst.set(rgba.subarray(y * CT * 4, (y + 1) * CT * 4), o);
      else dst.fill(0, o, o + CT * 4);
    }
    this.terrain.uploadTo(p.tex, dst, S, 4, { x0: cx, y0: cy, x1: cx + CT, y1: cy + CT });
  }

  /** Shown when the frame has the texels for it; the pieces still to draw drawn a few ms more. */
  frame(density: number, budget = BUDGET) {
    const fine = density >= D;
    const until = performance.now() + budget;
    for (const b of this.bridges) {
      const broken = !!this.map.crossings[b.bridge].broken;
      if (broken !== b.broken) {
        b.broken = broken;
        b.job = this.terrain.bridgeArt(b.bridge, D);
      }
      if (!b.job || performance.now() >= until || !b.job.step(until)) continue;
      const art = b.job,
        dst = this.bridgeTex.image.data as Uint8Array;
      for (let y = 0; y < art.h; y++) dst.set(art.rgba.subarray(y * art.w * 4, (y + 1) * art.w * 4), ((b.ay + y) * this.W + b.ax) * 4);
      this.bridgeTex.needsUpdate = true;
      b.job = null;
    }
    if (this.bridgeMesh) this.bridgeMesh.visible = fine && this.bridgeTex.version > 0;
    // cliff tiles, in the order the painter painted them
    while (this.head < this.ready.length && performance.now() < until) {
      const i = this.ready[this.head++];
      this.queued.delete(i);
      this.drawCliff(i);
    }
    if (this.head === this.ready.length) this.ready.length = this.head = 0;
    for (const p of this.pages) p.mesh.visible = fine && p.used > 0;
    this.decor.frame(fine, until, budget === Infinity);
  }
}
