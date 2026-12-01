/**
 * Night lights carried by the armies (presentation only; reads the sim, never writes it):
 * - every Lionguard soldier abroad after dark has a lantern (Lionguard.ts `lanternLit`): a warm pool
 *   on the ground about a tile and a half across and a point of flame at hand height. It is the cue
 *   for "foes see you from afar after dark", so it reads across the screen, dim, in the grim grade;
 * - a Tuskborn hidden by the dark shows only a pair of eye-glints (your own, and a foe's once seen).
 * Fixed pools of quads, placed each frame; nothing allocated per frame.
 */
import * as THREE from 'three';
import { Pix } from '../pixel/Pix';
import { PPU } from '../render/Renderer';
import { Unit } from '../entities/Unit';
import { lanternLit } from '../core/Lionguard';
import type { Game } from '../core/Game';

const N = 160;
const QUAD = new THREE.PlaneGeometry(1, 1);

function tex(p: Pix) {
  const t = new THREE.CanvasTexture(p.toCanvas());
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/**
 * The lantern's pool: a 24×12 ellipse in three Bayer-dithered rings of amber, added to the ground.
 * Strong in the texture because the night grade takes most of it back: what shows is a dim warm patch.
 */
function poolTex() {
  const W = 24,
    H = 12;
  const p = new Pix(W, H);
  const bay = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = Math.hypot((x + 0.5 - W / 2) / (W / 2), (y + 0.5 - H / 2) / (H / 2));
      if (d >= 1) continue;
      const k = 1 - d;
      const b = (bay[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      if (k > 0.55 || (k > 0.25 && b < 0.6) || b < k * 1.5) p.set(x, y, k > 0.55 ? 0xa05a18 : k > 0.25 ? 0x6a3a0e : 0x3a2008);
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

function pool(scene: THREE.Scene, map: THREE.Texture, w: number, h: number, additive: boolean, order: number) {
  const out: THREE.Mesh[] = [];
  for (let i = 0; i < N; i++) {
    const m = new THREE.Mesh(QUAD, new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: additive ? 0 : 0.5, depthTest: false, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.scale.set(w / PPU, h / PPU, 1);
    m.renderOrder = order;
    m.visible = false;
    m.frustumCulled = false;
    scene.add(m);
    out.push(m);
  }
  return out;
}

export class Lanterns {
  private pools: THREE.Mesh[];
  private flames: THREE.Mesh[];
  private eyes: THREE.Mesh[];
  private used = 0;
  private eyesUsed = 0;

  constructor(scene: THREE.Scene) {
    this.pools = pool(scene, poolTex(), 24, 12, true, 0);
    // over the unit sprites (which draw above the effects' 12), under the fog overlay at 50
    this.flames = pool(scene, flameTex(), 3, 5, false, 40);
    this.eyes = pool(scene, eyesTex(), 3, 1, true, 40);
  }

  update(g: Game) {
    let n = 0,
      e = 0;
    if (g.phase === 'night') {
      const t = performance.now() / 1000;
      for (const p of g.players)
        for (const u of p.units) {
          if (!u.model.root.visible) continue;
          if (n < N && lanternLit(u)) {
            const fl = 0.8 + 0.2 * Math.sin(t * 9 + u.id * 1.7) * Math.sin(t * 3.3 + u.id);
            const pm = this.pools[n];
            pm.visible = true;
            pm.position.set(snap(u.pos.x), 0.04, snap(u.pos.z) + 0.02);
            (pm.material as THREE.MeshBasicMaterial).opacity = fl;
            const fm = this.flames[n++];
            fm.visible = true;
            // carried low at the side, swinging a pixel with the stride
            fm.position.set(snap(u.pos.x + 0.4 + (u.anim.moving ? Math.sin(t * 8 + u.id) * 0.06 : 0)), snap(u.pos.y + 0.75), u.pos.z + 0.03);
          }
          if (e < N && u.faction === 'horn' && u.domain === 'land' && u.concealed && (u.team === g.localTeam || g.isVisible(u as Unit))) {
            const em = this.eyes[e++];
            em.visible = true;
            em.position.set(snap(u.pos.x), snap(u.pos.y + 1.2), u.pos.z + 0.03);
            // a slow blink now and then (a quarter second in every nine)
            (em.material as THREE.MeshBasicMaterial).opacity = (t + u.id * 1.3) % 9 < 0.25 ? 0 : 1;
          }
        }
    }
    for (let i = n; i < this.used; i++) this.pools[i].visible = this.flames[i].visible = false;
    for (let i = e; i < this.eyesUsed; i++) this.eyes[i].visible = false;
    this.used = n;
    this.eyesUsed = e;
  }
}

const snap = (v: number) => Math.round(v * PPU) / PPU;
