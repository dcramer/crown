/**
 * The Lionguard Wardstone's dome (Lionguard.ts `WARD`), presentation only. A lit dome (built, its owner
 * holding aether) is a faint pale-gold ring on the ground at its reach that breathes slowly; a dark dome
 * shows nothing. A blow it softens (`wardstoned`) flashes a patch of hex light on the dome's surface over
 * the spot and brightens the ring for a moment. Fixed pools; nothing allocated per frame.
 */
import * as THREE from 'three';
import { Pix } from '../pixel/Pix';
import { PPU } from '../render/Renderer';
import { TILE } from '../world/GameMap';
import { WARD } from '../core/Lionguard';
import type { Game } from '../core/Game';
import type { Building } from '../entities/Building';

const N = 24;
const GROUND = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

/** The dome's reach from the stone's centre (the rule measures from its edge). */
export function wardRadius(size: number) {
  return WARD.r * TILE + (size * TILE) / 2;
}

const rings = new Map<number, THREE.Texture>();
/** A 1 px ring at `px` across, every other pixel lit, with a sparser second ring a pixel inside. */
function ringTex(px: number) {
  let t = rings.get(px);
  if (t) return t;
  const p = new Pix(px, px);
  const r = px / 2 - 0.5;
  for (let y = 0; y < px; y++)
    for (let x = 0; x < px; x++) {
      const d = Math.hypot(x + 0.5 - px / 2, y + 0.5 - px / 2);
      if (Math.abs(d - r) < 0.5 && (x + y) & 1) p.set(x, y, 0xd8c078);
      else if (Math.abs(d - (r - 2)) < 0.5 && (x + y) % 4 === 0) p.set(x, y, 0x8a7440);
    }
  t = new THREE.CanvasTexture(p.toCanvas());
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.NoColorSpace;
  rings.set(px, t);
  return t;
}

export class Wards {
  private meshes: THREE.Mesh[] = [];
  private stones: (Building | null)[] = new Array(N).fill(null);
  private flash = new Float32Array(N);
  private used = 0;

  constructor(scene: THREE.Scene) {
    for (let i = 0; i < N; i++) {
      const m = new THREE.Mesh(GROUND, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.renderOrder = -1;
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      this.meshes.push(m);
    }
  }

  update(g: Game, dt: number) {
    let n = 0;
    const t = performance.now() / 1000;
    for (const p of g.players) {
      if (p.faction !== 'crown' || p.oil <= 0) continue;
      for (const b of p.buildings) {
        if (n >= N) break;
        if (b.key !== 'wardstone' || !b.built || b.dead || !b.model.root.visible) continue;
        const m = this.meshes[n];
        const px = Math.round(wardRadius(b.size) * 2 * PPU);
        const mat = m.material as THREE.MeshBasicMaterial;
        if (mat.map !== ringTex(px)) {
          mat.map = ringTex(px);
          mat.needsUpdate = true;
        }
        m.scale.set(px / PPU, 1, px / PPU);
        m.position.set(b.cx, Math.max(0, b.baseY) + 0.03, b.cz);
        if (this.stones[n] !== b) this.flash[n] = 0;
        this.stones[n] = b;
        this.flash[n] = Math.max(0, this.flash[n] - dt);
        mat.opacity = 0.32 + 0.08 * Math.sin(t * 1.3 + b.id) + this.flash[n] * 1.6;
        m.visible = true;
        n++;
      }
    }
    for (let i = n; i < this.used; i++) {
      this.meshes[i].visible = false;
      this.stones[i] = null;
    }
    this.used = n;
  }

  /** A blow softened by `stone`'s dome: brighten its ring for a moment. */
  struck(stone: Building) {
    const i = this.stones.indexOf(stone);
    if (i >= 0) this.flash[i] = 0.35;
  }
}
