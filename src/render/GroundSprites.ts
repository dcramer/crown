/**
 * The ground's fine pieces: art at 4 texels an art pixel laid flat over the painted ground, so where the frame has
 * that many texels (density 4, render/Renderer.ts: the opening zoom and closer) the ground's sharpest lines match the
 * towns and the men standing on them. At the wider zooms the painter's own coarser drawing shows, the same design.
 * Bridges now (PixelTerrain.bridgeArt: the painter's bridge on the fine grid, which at an angle stepped in 6-screen-px
 * stairs); cliff runs when their art is drawn. One atlas, one draw. A piece is drawn after the first frame, a few ms a
 * frame, the painter's own showing until it is done; a burnt or rebuilt bridge is drawn again the same way.
 * View-only: headless games never build it.
 */
import * as THREE from 'three';
import type { GameMap } from '../world/GameMap';
import type { PixelTerrain } from '../world/PixelTerrain';
import { PPU } from './Renderer';

/** Texels an art pixel. */
const D = 4;
/** Milliseconds a frame for drawing pieces. */
const BUDGET = 3;

type Art = ReturnType<PixelTerrain['bridgeArt']>;
type Piece = { bridge: number; broken: boolean; ax: number; ay: number; job: Art | null };

export class GroundSprites {
  private mesh: THREE.Mesh | null = null;
  private atlas!: THREE.DataTexture;
  private pieces: Piece[] = [];
  private W = 0;

  constructor(
    scene: THREE.Scene,
    private terrain: PixelTerrain,
    private map: GameMap,
  ) {
    const arts = map.crossings.flatMap((c, i) => (c.kind === 'bridge' ? [{ i, art: terrain.bridgeArt(i, D) }] : []));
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
    this.atlas = new THREE.DataTexture(new Uint8Array(W * H * 4), W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.atlas.magFilter = this.atlas.minFilter = THREE.NearestFilter;
    this.atlas.generateMipmaps = false;
    this.atlas.flipY = false;
    const pos: number[] = [],
      uv: number[] = [],
      index: number[] = [];
    arts.forEach(({ i, art }, k) => {
      const [ax, ay] = at[k];
      this.pieces.push({ bridge: i, broken: !!map.crossings[i].broken, ax, ay, job: art });
      // flat on the ground, its texel rows the map's rows (north first, as the painter's)
      const x0 = art.x0 / PPU,
        z0 = art.y0 / PPU,
        x1 = x0 + art.w / D / PPU,
        z1 = z0 + art.h / D / PPU;
      const u0 = ax / W,
        v0 = ay / H,
        u1 = (ax + art.w) / W,
        v1 = (ay + art.h) / H;
      const n = pos.length / 3;
      pos.push(x0, 0, z0, x1, 0, z0, x0, 0, z1, x1, 0, z1);
      uv.push(u0, v0, u1, v0, u0, v1, u1, v1);
      index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.atlas } },
      depthWrite: false,
      depthTest: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      // (opaque where drawn, as the ground is: the frame's alpha is the unit mask, render/Renderer.ts)
      fragmentShader: /* glsl */ `
        uniform sampler2D map; varying vec2 vUv;
        void main() { vec4 c = texture2D(map, vUv); if (c.a < 0.5) discard; gl_FragColor = vec4(c.rgb, 1.0); }`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    // over the painted ground, under the rime and the Bitterium
    this.mesh.renderOrder = -9.5;
    this.mesh.frustumCulled = false;
    // (hidden until a piece is drawn: the empty atlas isn't uploaded on the first frame)
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** Shown when the frame has the texels for it; the pieces still to draw drawn a few ms more. */
  frame(density: number) {
    if (!this.mesh) return;
    this.mesh.visible = density >= D && this.atlas.version > 0;
    const until = performance.now() + BUDGET;
    for (const p of this.pieces) {
      const broken = !!this.map.crossings[p.bridge].broken;
      if (broken !== p.broken) {
        p.broken = broken;
        p.job = this.terrain.bridgeArt(p.bridge, D);
      }
      if (!p.job || performance.now() >= until || !p.job.step(until)) continue;
      const art = p.job,
        dst = this.atlas.image.data as Uint8Array;
      for (let y = 0; y < art.h; y++) dst.set(art.rgba.subarray(y * art.w * 4, (y + 1) * art.w * 4), ((p.ay + y) * this.W + p.ax) * 4);
      this.atlas.needsUpdate = true;
      p.job = null;
    }
  }
}
