/**
 * The Rimeswarm's brood as drawn (presentation only; reads the sim, never writes it):
 * - a Maw's larvae (`Building.larvae`, Swarm.ts) as pale grubs wriggling at its door, one per larva, up to six;
 * - a unit spinning a cocoon (`game.swarm.morphing`) wrapped in a pale egg until it hatches.
 * Instanced quads placed each frame (three draws in all, whatever the count); nothing allocated per frame.
 */
import * as THREE from 'three';
import { Pix } from '../pixel/Pix';
import { PPU } from '../render/Renderer';
import { QuadBatch } from '../render/QuadBatch';
import { NEUTRAL, isSeat } from '../core/defs';
import type { Game } from '../core/Game';

const INK = 0x171717;
/** The grub: 10×6, four frames (lying straight, arched; each mirrored). */
const GW = 10,
  GH = 6;

function tex(p: Pix) {
  const t = new THREE.CanvasTexture(p.toCanvas());
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** A fat pale grub, segmented, its head end dark with a violet glint, ink round it: lying straight, then arched. */
function grubTex() {
  const p = new Pix(GW * 4, GH);
  const pale = [0x7c7b86, 0xa6a5b0, 0xcac9d2, 0xdedde4];
  for (let f = 0; f < 4; f++) {
    const g = new Pix(GW, GH);
    const arch = f & 1;
    for (let x = 1; x <= 7; x++) {
      // three rows (two at the tail), lit on top, a darker crease between segments; the middle lifted when arched
      const up = arch && x >= 3 && x <= 6 ? 1 : 0;
      const y0 = (x === 1 ? 3 : 2) - up;
      for (let y = y0; y <= 4 - (up && x > 3 && x < 6 ? 1 : 0); y++) g.set(x, y, y === y0 ? pale[3] : x % 2 ? pale[2] : pale[1]);
      g.set(x, 4 - (up && x > 3 && x < 6 ? 1 : 0), pale[0]);
    }
    g.set(8, 2, 0x6a5c8e);
    g.set(8, 3, 0xb080ff);
    g.set(8, 4, 0x302842);
    g.outline(INK);
    p.blit(g, f * GW, 0, f >= 2);
  }
  return tex(p);
}

/** The cocoon: a pale egg of rime with frost-violet veins and a dim violet heart, 14×18. */
function cocoonTex() {
  const W = 14,
    H = 18;
  const p = new Pix(W, H);
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      // an egg: narrower at the top
      const ny = (y + 0.5 - H * 0.56) / (H * 0.44),
        rx = (W / 2 - 1) * (ny < 0 ? 1 + ny * 0.25 : 1);
      const nx = (x + 0.5 - W / 2) / rx;
      if (nx * nx + ny * ny > 1) continue;
      // lit from the upper left, shaded down the right, darker toward the foot
      const lit = -nx * 0.6 - ny * 0.5;
      let c = lit > 0.45 ? 0xdedde4 : lit > 0 ? 0xcac9d2 : lit > -0.45 ? 0xa6a5b0 : 0x7c7b86;
      // veins of frost-violet wrapping it, and a dim heart showing through
      // (bands bowed round the egg: speckled, it was a die)
      if ((y + Math.round(nx * nx * 3)) % 5 === 0 && Math.abs(nx) < 0.8 && y > 3) c = lit > 0 ? 0x8e84b8 : 0x6a5c8e;
      const hx = x + 0.5 - W / 2,
        hy = y + 0.5 - H * 0.6;
      if (hx * hx + hy * hy * 0.5 < 1.6) c = hx * hx + hy * hy < 0.6 ? 0x7a4ad0 : 0x4a3e66;
      p.set(x, y, c);
    }
  p.outline(INK);
  return tex(p);
}

const VERT = /* glsl */ `
attribute vec4 aPos; // x, y, z (the quad's foot); frame
uniform vec2 uSize;
uniform float uFrames;
varying vec2 vUv;
void main() {
  gl_Position = projectionMatrix * viewMatrix * vec4(aPos.xyz + vec3(position.x * uSize.x, (position.y + 0.5) * uSize.y, 0.0), 1.0);
  vUv = vec2((uv.x + aPos.w) / uFrames, uv.y);
}`;
const FRAG = /* glsl */ `
uniform sampler2D map;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.5) discard;
  gl_FragColor = c;
}`;

/** Alpha-tested like a sprite: depth-tested on the ground with the bodies, or over everything with the flyers. */
function batch(scene: THREE.Scene, map: THREE.Texture, w: number, h: number, frames: number, air: boolean) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { map: { value: map }, uSize: { value: new THREE.Vector2(w / PPU, h / PPU) }, uFrames: { value: frames } },
    transparent: true,
    depthTest: !air,
    depthWrite: !air,
  });
  const b = new QuadBatch(scene, mat, [['aPos', 4]]);
  // with the bodies (1), or just over the flyers (30)
  b.mesh.renderOrder = air ? 31 : 1;
  return b;
}

const put = (b: QuadBatch, x: number, y: number, z: number, frame: number) => {
  const o = b.next() * 4;
  b.d[o] = x;
  b.d[o + 1] = y;
  b.d[o + 2] = z;
  b.d[o + 3] = frame;
};
const snap = (v: number) => Math.round(v * PPU) / PPU;

/** Where the larvae lie, in art pixels from the door's foot (x right of the middle, y up from the sprite's foot). */
const LIE: [number, number][] = [
  [-6, 2],
  [6, 0],
  [-1, -2],
  [13, 3],
  [-14, 3],
  [3, 4],
];

export class Brood {
  private grubs: QuadBatch;
  private cocoons: QuadBatch;
  private airCocoons: QuadBatch;

  constructor(scene: THREE.Scene) {
    this.grubs = batch(scene, grubTex(), GW, GH, 4, false);
    const egg = cocoonTex();
    this.cocoons = batch(scene, egg, 14, 18, 1, false);
    this.airCocoons = batch(scene, egg, 14, 18, 1, true);
  }

  update(g: Game) {
    this.grubs.begin();
    this.cocoons.begin();
    this.airCocoons.begin();
    if (g.swarm.active) {
      const t = performance.now() / 1000;
      for (const p of g.players) {
        if (p.faction !== 'rime') continue;
        const own = p.team === g.localTeam;
        for (const b of p.buildings) {
          if (b.larvae <= 0 || !b.built || b.dead || b.team === NEUTRAL || !isSeat(b.key) || !g.view?.shown(b) || (!own && !g.isVisible(b))) continue;
          const r = g.view.look(b)!.model.root.position;
          // the body's plane stands on the footprint's south edge (pixel/sprites.ts buildingModel)
          const z = r.z + b.size + 0.05;
          for (let i = 0; i < Math.min(6, b.larvae); i++) {
            const [lx, ly] = LIE[i];
            // each wriggles on its own beat, now and then shuffling a pixel along
            const arch = Math.floor(t * 2.5 + i * 0.37) & 1;
            const shuffle = Math.round(Math.sin(t * 0.7 + i * 2.1 + b.id));
            put(this.grubs, snap(r.x + (lx + shuffle - GW / 2) / PPU + 0.5 / PPU), r.y + ly / PPU, z, arch + (i & 1 ? 2 : 0));
          }
        }
        for (const u of p.units) {
          if (u.frozenUntil <= g.time || !g.swarm.morphing(u) || !g.view?.shown(u) || (!own && !g.isVisible(u))) continue;
          const m = g.view.look(u)!.model,
            r = m.root.position;
          const air = u.domain === 'air';
          // (a flyer's egg raised onto its body: at its foot, the sac hung out over the top)
          put(air ? this.airCocoons : this.cocoons, snap(r.x), r.y + (m.sprite?.dy ?? 0) + (air ? 8 : 1) / PPU, r.z + 0.05, 0);
        }
      }
    }
    this.grubs.finish();
    this.cocoons.finish();
    this.airCocoons.finish();
  }
}
