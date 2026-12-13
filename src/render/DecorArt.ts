/**
 * The flat doodads at 4 texels an art pixel (PixelTerrain.flatDecor: banks, craters, field walls, ruins, boardwalks,
 * bones, spoil, vents, the Wheel), laid over the painted ground where the frame has the texels (render/GroundSprites.ts).
 *
 * Each doodad's art is worked once onto the fine grid as a pattern, not colours: for every texel, which of the art
 * pixel's neighbours it takes its colour from (outlines and the edges between tones cut to diagonals, the ink thinned
 * to half an art pixel with the stone's shaded rim inside it) and how much lighter or darker (the stone's lit brow and
 * shaded foot). The colour itself is read from the painting at draw time, so the doodad keeps everything the painter
 * gave it (the theme's tone, a plateau's light, a cast shadow over it), and a grain fixed to the ground breaks each tone
 * so no two stones of one stamp read alike. One instanced draw.
 */
import * as THREE from 'three';
import { N } from '../world/GameMap';
import type { PixelTerrain } from '../world/PixelTerrain';
import type { Doodad } from '../pixel/props';
import { SHADOW } from '../pixel/trees';
import { PPU } from './Renderer';

const D = 4;
const TPX = 16;
const AW = 2048;

const VERT = /* glsl */ `
  attribute vec4 iRect; attribute vec4 iUv; attribute float iFlip;
  varying vec2 vA; varying vec2 vP; varying float vF;
  void main() {
    vec2 c = position.xz;
    vP = iRect.xy + c * iRect.zw;
    vA = vec2(mix(iUv.x, iUv.z, iFlip > 0.5 ? 1.0 - c.x : c.x), mix(iUv.y, iUv.w, c.y));
    vF = iFlip > 0.5 ? -1.0 : 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x / ${PPU.toFixed(1)}, 0.0, vP.y / ${PPU.toFixed(1)}, 1.0);
  }`;
const FRAG = /* glsl */ `
  uniform sampler2D atlas; uniform sampler2D ground; uniform float SIZE;
  varying vec2 vA; varying vec2 vP; varying float vF;
  float hq(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p){ vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u);
    return mix(mix(hq(i), hq(i + vec2(1.0, 0.0)), u.x), mix(hq(i + vec2(0.0, 1.0)), hq(i + vec2(1.0, 1.0)), u.x), u.y); }
  void main() {
    vec4 a = texture2D(atlas, vA);
    if (a.a < 0.5) discard;
    float code = floor(a.r * 255.0 / 28.0 + 0.5);
    vec2 off = vec2((mod(code, 3.0) - 1.0) * vF, floor(code / 3.0) - 1.0);
    vec3 c = texture2D(ground, (floor(vP) + off + 0.5) / SIZE).rgb;
    vec2 T = floor(vP * 4.0);
    // the grain: a soft mottle a few texels across and a fine tooth, with the odd pit
    float g = a.b;
    float m = a.g * 2.0 * (1.0 + g * ((vn(T * 0.31) - 0.5) * 0.16 + (hq(T) - 0.5) * 0.07 - step(hq(T + 17.3), 0.035) * 0.12));
    gl_FragColor = vec4(min(c * m, 1.0), 1.0);
  }`;

/**
 * Each texel of a doodad's fine pattern: [source neighbour 0–8 (x−1..x+1, then y), shade ×128, grain 0–255, drawn].
 * Two passes on the fine grid: the art's edges cut to diagonals (EPX: a texel past the line between its art pixel's two
 * neighbours on that side takes theirs), then the ink thinned by a texel on each side, the ground's colour outside it
 * and the tone's inside, lit where the ink is the tone's brow (above or sunward of it) and shaded at its foot.
 */
function pattern(d: Doodad, out: Uint8Array, ow: number, ox: number, oy: number) {
  const p = d.pix,
    w = p.w,
    h = p.h,
    W = w * D,
    H = h * D;
  const at = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return 0;
    const v = p.px[y * w + x];
    return v && (v & 0xffffff) !== SHADOW ? v & 0xffffff : 0;
  };
  const ink = (c: number) => c !== 0 && ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11 < 34;
  // pass 1: each texel's class (0 open ground, 1 ink, 2 tone) and the art pixel its colour comes from
  const cls = new Int8Array(W * H),
    srx = new Int16Array(W * H),
    sry = new Int16Array(W * H);
  for (let Y = 0; Y < H; Y++)
    for (let X = 0; X < W; X++) {
      const ax = (X / D) | 0,
        ay = (Y / D) | 0,
        fu = (X % D + 0.5) / D,
        fv = (Y % D + 0.5) / D;
      let c = at(ax, ay),
        sx = ax;
      if (Math.abs(fu - 0.5) + Math.abs(fv - 0.5) >= 0.49) {
        const nx = ax + (fu < 0.5 ? -1 : 1),
          nxv = at(nx, ay),
          nyv = at(ax, ay + (fv < 0.5 ? -1 : 1));
        if (nxv === nyv && nxv !== c) {
          c = nxv;
          sx = nx;
        }
      }
      const k = Y * W + X;
      cls[k] = c === 0 ? 0 : ink(c) ? 1 : 2;
      srx[k] = sx;
      sry[k] = ay;
    }
  // pass 2: the ink thinned, and the grain
  const cl = (X: number, Y: number) => (X < 0 || Y < 0 || X >= W || Y >= H ? 0 : cls[Y * W + X]);
  for (let Y = 0; Y < H; Y++)
    for (let X = 0; X < W; X++) {
      const k = Y * W + X,
        ax = (X / D) | 0,
        ay = (Y / D) | 0,
        o = ((oy + Y) * ow + ox + X) * 4;
      let c = cls[k],
        sx = srx[k],
        sy = sry[k],
        shade = 1;
      if (c === 1) {
        // the open ground first (the outline's outer texel), then a tone: lit if the ink is its brow (the tone below or
        // right of it, the sun up and to the west), shaded if its foot
        for (const [dx, dy, lit] of [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [-1, 0, 0.82], [1, 0, 1.06], [0, -1, 0.8], [0, 1, 1.12]] as const) {
          const n = cl(X + dx, Y + dy);
          if (lit === 0 ? n !== 0 : n !== 2) continue;
          const X2 = X + dx,
            Y2 = Y + dy,
            inb = X2 >= 0 && Y2 >= 0 && X2 < W && Y2 < H;
          const nsx = inb ? srx[Y2 * W + X2] : Math.floor(X2 / D),
            nsy = inb ? sry[Y2 * W + X2] : Math.floor(Y2 / D);
          if (Math.abs(nsx - ax) > 1 || Math.abs(nsy - ay) > 1) continue;
          c = n;
          sx = nsx;
          sy = nsy;
          shade = lit || 1;
          break;
        }
      }
      if (c === 0 && sx === ax && sy === ay && !at(ax, ay)) {
        // open ground, left to the painting, but for the corners the ground's own fine pass would fill with the
        // doodad's ink (a corner between two of its pixels): those the ground's, or they stood out of the thinned line
        const fu = (X % D) + 0.5 - D / 2,
          fv = (Y % D) + 0.5 - D / 2;
        if (Math.abs(fu) + Math.abs(fv) < 0.49 * D || !at(ax + (fu < 0 ? -1 : 1), ay) || !at(ax, ay + (fv < 0 ? -1 : 1))) {
          out[o + 3] = 0;
          continue;
        }
      }
      out[o] = (sx - ax + 1 + (sy - ay + 1) * 3) * 28;
      out[o + 1] = Math.round(shade * 128);
      out[o + 2] = c === 2 ? 255 : 0;
      out[o + 3] = 255;
    }
}

export class DecorArt {
  private kinds = new Map<Doodad, { x: number; y: number; done: boolean }>();
  private todo: Doodad[] = [];
  private tex: THREE.DataTexture | null = null;
  private H = 0;
  private geo = new THREE.InstancedBufferGeometry();
  private rect = new THREE.InstancedBufferAttribute(new Float32Array(4), 4);
  private uv = new THREE.InstancedBufferAttribute(new Float32Array(4), 4);
  private flip = new THREE.InstancedBufferAttribute(new Float32Array(1), 1);
  private mesh: THREE.Mesh | null = null;
  /** Tiles the painter has painted: a doodad shows once all its corners have been. */
  private painted = new Uint8Array(N * N);
  private dirty = true;
  private built = 0;

  constructor(
    scene: THREE.Scene,
    private terrain: PixelTerrain,
  ) {
    const list = terrain.flatDecor();
    if (!list.length) return;
    // every doodad the map may show (a spent vein's dull spoil included), shelved into one atlas, tallest first
    const all = new Set<Doodad>();
    for (const e of terrain.allFlatDecor()) all.add(e);
    const ds = [...all].sort((a, b) => b.pix.h - a.pix.h);
    let x = 0,
      y = 0,
      shelf = 0;
    for (const d of ds) {
      const w = d.pix.w * D,
        h = d.pix.h * D;
      if (x + w > AW) {
        x = 0;
        y += shelf;
        shelf = 0;
      }
      this.kinds.set(d, { x, y, done: false });
      x += w;
      shelf = Math.max(shelf, h);
    }
    this.H = Math.ceil((y + shelf) / 16) * 16;
    this.tex = new THREE.DataTexture(new Uint8Array(AW * this.H * 4), AW, this.H, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter;
    this.tex.generateMipmaps = false;
    this.tex.flipY = false;
    this.todo = ds;
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 1], 3));
    this.geo.setAttribute('position', q.getAttribute('position'));
    this.geo.setIndex([0, 2, 1, 1, 2, 3]);
    this.setAttrs(1);
    const mat = new THREE.ShaderMaterial({
      uniforms: { atlas: { value: this.tex }, ground: { value: terrain.tex }, SIZE: { value: terrain.tex.image.width } },
      depthWrite: false,
      depthTest: false,
      vertexShader: VERT,
      fragmentShader: FRAG,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    // over the painted ground and the cliffs' fine tiles, under the rime and the Bitterium
    this.mesh.renderOrder = -9.4;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  private setAttrs(n: number) {
    this.rect = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.uv = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.flip = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    this.geo.setAttribute('iRect', this.rect);
    this.geo.setAttribute('iUv', this.uv);
    this.geo.setAttribute('iFlip', this.flip);
  }

  repainted(x0: number, y0: number, x1: number, y1: number) {
    if (!this.mesh) return;
    for (let tz = Math.max(0, (y0 / TPX) | 0); tz < Math.min(N, Math.ceil(y1 / TPX)); tz++) this.painted.fill(1, tz * N + Math.max(0, (x0 / TPX) | 0), tz * N + Math.min(N, Math.ceil(x1 / TPX)));
    this.dirty = true;
  }

  /** Work the patterns still to do within the budget; the instances rebuilt (at most a few times a second) as the painting changes. */
  frame(fine: boolean, until: number, now = false) {
    if (!this.mesh || !this.tex) return;
    let drew = false;
    while (this.todo.length && performance.now() < until) {
      const d = this.todo.pop()!,
        k = this.kinds.get(d)!;
      pattern(d, this.tex.image.data as Uint8Array, AW, k.x, k.y);
      k.done = true;
      drew = true;
    }
    if (drew) {
      this.tex.needsUpdate = true;
      this.dirty = true;
    }
    const t = performance.now();
    if (this.dirty && (now || t - this.built > 300)) this.build(t);
    this.mesh.visible = fine && this.geo.instanceCount > 0;
  }

  private build(t: number) {
    this.dirty = false;
    this.built = t;
    const list = this.terrain.flatDecor(),
      P = this.painted,
      tile = (x: number, y: number) => P[Math.min(N - 1, Math.max(0, (y / TPX) | 0)) * N + Math.min(N - 1, Math.max(0, (x / TPX) | 0))];
    if (this.flip.count < list.length) this.setAttrs(list.length);
    const R = this.rect.array as Float32Array,
      U = this.uv.array as Float32Array,
      F = this.flip.array as Float32Array;
    let n = 0;
    for (const e of list) {
      const k = this.kinds.get(e.d),
        w = e.d.pix.w,
        h = e.d.pix.h;
      if (!k?.done || !tile(e.px, e.py) || !tile(e.px + w - 1, e.py) || !tile(e.px, e.py + h - 1) || !tile(e.px + w - 1, e.py + h - 1)) continue;
      R.set([e.px, e.py, w, h], n * 4);
      U.set([k.x / AW, k.y / this.H, (k.x + w * D) / AW, (k.y + h * D) / this.H], n * 4);
      F[n++] = e.flip ? 1 : 0;
    }
    this.rect.needsUpdate = this.uv.needsUpdate = this.flip.needsUpdate = true;
    this.geo.instanceCount = n;
  }
}
