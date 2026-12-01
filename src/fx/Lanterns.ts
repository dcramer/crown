/**
 * Night lights carried by the armies (presentation only; reads the sim, never writes it):
 * - every Lionguard soldier abroad after dark has a lantern (Lionguard.ts `lanternLit`): a warm pool
 *   on the ground about a tile and a half across and a point of flame at hand height. It is the cue
 *   for "foes see you from afar after dark", so it reads across the screen, dim, in the grim grade;
 * - a Tuskborn hidden by the dark shows only a pair of eye-glints (your own, and a foe's once seen).
 * Instanced quads placed each frame, at most N of each; nothing allocated per frame.
 */
import * as THREE from 'three';
import { Pix } from '../pixel/Pix';
import { PPU } from '../render/Renderer';
import { Unit } from '../entities/Unit';
import { lanternLit } from '../core/Lionguard';
import type { Game } from '../core/Game';
import { QuadBatch } from '../render/QuadBatch';

const N = 160;

function tex(p: Pix) {
  const t = new THREE.CanvasTexture(p.toCanvas());
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/**
 * The lantern's pool: a 24×12 ellipse in three solid stepped bands of dim amber, added to the ground.
 * No dither: a checker of lit pixels under every soldier read as screen-door noise across an army.
 * Kept to a small lift (about +15% value through the night grade): a warm patch, not a spotlight.
 */
function poolTex() {
  const W = 24,
    H = 12;
  const p = new Pix(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = Math.hypot((x + 0.5 - W / 2) / (W / 2), (y + 0.5 - H / 2) / (H / 2));
      if (d < 1) p.set(x, y, d < 0.45 ? 0x30200c : d < 0.75 ? 0x201408 : 0x120c04);
    }
  return tex(p);
}

/** The flame: 3×4, a white-gold heart in an amber tongue with a dark iron cage line under it. */
function flameTex() {
  const p = new Pix(3, 5);
  p.set(1, 0, 0xe0a040);
  p.set(0, 1, 0xc07020);
  p.set(1, 1, 0xfff0b0);
  p.set(2, 1, 0xc07020);
  p.set(1, 2, 0xffd070);
  p.rect(0, 3, 3, 1, 0x4a3a28);
  p.set(1, 4, 0x2a2018);
  return tex(p);
}

/** Two pin-points of amber, a pixel apart (added over the face, so they read as a glint, not paint). */
function eyesTex() {
  const p = new Pix(3, 1);
  p.set(0, 0, 0xffb830);
  p.set(2, 0, 0xffb830);
  return tex(p);
}

const VERT = /* glsl */ `
attribute vec4 aPos; // x, y, z; opacity
uniform vec2 uSize;
varying vec2 vUv;
varying float vOpacity;
void main() {
  gl_Position = projectionMatrix * viewMatrix * vec4(aPos.xyz + vec3(position.xy * uSize, 0.0), 1.0);
  vUv = uv;
  vOpacity = aPos.w;
}`;
const FRAG = /* glsl */ `
uniform sampler2D map;
uniform float uAlphaTest;
varying vec2 vUv;
varying float vOpacity;
void main() {
  vec4 c = vec4(1.0, 1.0, 1.0, vOpacity) * texture2D(map, vUv);
  if (c.a < uAlphaTest) discard;
  gl_FragColor = c;
}`;

/** One instanced quad for every light of a kind (an army's worth of lanterns is three draws, not 480). */
function pool(scene: THREE.Scene, map: THREE.Texture, w: number, h: number, additive: boolean, order: number) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { map: { value: map }, uSize: { value: new THREE.Vector2(w / PPU, h / PPU) }, uAlphaTest: { value: additive ? -1 : 0.5 } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const b = new QuadBatch(scene, mat, [['aPos', 4]]);
  b.mesh.renderOrder = order;
  return b;
}

const put = (b: QuadBatch, x: number, y: number, z: number, opacity: number) => {
  const o = b.next() * 4;
  b.d[o] = x;
  b.d[o + 1] = y;
  b.d[o + 2] = z;
  b.d[o + 3] = opacity;
};

export class Lanterns {
  private pools: QuadBatch;
  private flames: QuadBatch;
  private eyes: QuadBatch;

  constructor(scene: THREE.Scene) {
    // on the ground under the shadows and team marks
    this.pools = pool(scene, poolTex(), 24, 12, true, -5);
    // over the unit sprites (which draw above the effects' 12), under the fog overlay at 50
    this.flames = pool(scene, flameTex(), 3, 5, false, 40);
    this.eyes = pool(scene, eyesTex(), 3, 1, true, 40);
  }

  update(g: Game) {
    this.pools.begin();
    this.flames.begin();
    this.eyes.begin();
    if (g.phase === 'night') {
      const t = performance.now() / 1000;
      for (const p of g.players)
        for (const u of p.units) {
          if (!u.model.root.visible) continue;
          if (this.pools.n < N && lanternLit(u)) {
            const fl = 0.8 + 0.2 * Math.sin(t * 9 + u.id * 1.7) * Math.sin(t * 3.3 + u.id);
            put(this.pools, snap(u.pos.x), 0.04, snap(u.pos.z) + 0.02, fl);
            // carried low at the side, swinging a pixel with the stride
            put(this.flames, snap(u.pos.x + 0.4 + (u.anim.moving ? Math.sin(t * 8 + u.id) * 0.06 : 0)), snap(u.pos.y + 0.75), u.pos.z + 0.03, 1);
          }
          if (this.eyes.n < N && u.faction === 'horn' && u.domain === 'land' && u.concealed && (u.team === g.localTeam || g.isVisible(u as Unit)))
            // a slow blink now and then (a quarter second in every nine)
            put(this.eyes, snap(u.pos.x), snap(u.pos.y + 1.2), u.pos.z + 0.03, (t + u.id * 1.3) % 9 < 0.25 ? 0 : 1);
        }
    }
    this.pools.finish();
    this.flames.finish();
    this.eyes.finish();
  }
}

const snap = (v: number) => Math.round(v * PPU) / PPU;
