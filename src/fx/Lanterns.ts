/**
 * Night lights carried by the armies (presentation only; reads the sim, never writes it):
 * - a Tuskborn hidden by the dark shows only a pair of eye-glints (your own, and a foe's once seen).
 * Instanced quads placed each frame, at most N of each; nothing allocated per frame.
 */
import * as THREE from 'three';
import { Pix } from '../pixel/Pix';
import { PPU } from '../render/Renderer';
import { Unit } from '../entities/Unit';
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
  private eyes: QuadBatch;

  constructor(scene: THREE.Scene) {
    // over the unit sprites (which draw above the effects' 12), under the fog overlay at 50
    this.eyes = pool(scene, eyesTex(), 3, 1, true, 40);
  }

  update(g: Game) {
    this.eyes.begin();
    if (g.phase === 'night') {
      const t = performance.now() / 1000;
      for (const p of g.players)
        for (const u of p.units) {
          if (!u.model.root.visible) continue;
          if (this.eyes.n < N && u.faction === 'horn' && u.domain === 'land' && u.concealed && (u.team === g.localTeam || g.isVisible(u as Unit)))
            // a slow blink now and then (a quarter second in every nine)
            put(this.eyes, snap(u.pos.x), snap(u.pos.y + 1.2), u.pos.z + 0.03, (t + u.id * 1.3) % 9 < 0.25 ? 0 : 1);
        }
    }
    this.eyes.finish();
  }
}

const snap = (v: number) => Math.round(v * PPU) / PPU;
