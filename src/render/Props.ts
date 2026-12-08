/**
 * Things on the ground the rules keep as plain records and the view draws: the Tuskborn's runes, the Company
 * of Zeroes' stakes and marks (CompanyView.ts), items lying where a champion fell, and the Rimebound's
 * crust and whiteout mist. Each frame matches meshes to the sim's lists; nothing here writes to the sim.
 */
import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { Effects } from '../fx/Effects';
import { itemGlint } from '../pixel/companies';
import { CompanyView } from './CompanyView';
import { RimeOverlay } from './RimeOverlay';

const runeGeo = new THREE.RingGeometry(0.35, 0.55, 6).rotateX(-Math.PI / 2);
const runeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.5, 0.3), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
const mist = new THREE.Vector3();

type Drawn = { obj: THREE.Object3D; seen: number };

export class Props {
  private frameNo = 0;
  private runes = new Map<object, Drawn>();
  private glints = new Map<object, Drawn>();
  private rime: RimeOverlay | null = null;
  private company: CompanyView;

  constructor(
    private g: Game,
    private scene: THREE.Scene,
    private fx: Effects,
  ) {
    this.company = new CompanyView(g, scene, fx);
  }

  frame(dt: number) {
    const g = this.g,
      f = ++this.frameNo;
    for (const r of g.combat.runes) {
      const d = this.place(this.runes, r, f, () => {
        const m = new THREE.Mesh(runeGeo, runeMat);
        m.position.set(r.x, Math.max(-0.05, g.map.heightAt(r.x, r.z)) + 0.08, r.z);
        // only its layer sees a rune
        m.visible = r.team === g.localTeam && !g.opts.spectate;
        return m;
      });
      d.obj.rotation.y += dt;
    }
    this.sweep(this.runes, f);
    for (const it of g.items.ground)
      this.place(this.glints, it, f, () => {
        const m = itemGlint();
        m.position.set(it.x, g.map.heightAt(it.x, it.z) + 0.05, it.z);
        return m;
      }).obj.visible = g.fog.isExplored(it.x, it.z);
    this.sweep(this.glints, f);
    this.company.frame(dt);
    if (g.rime.active) this.rimeFrame(dt);
  }

  private place<T extends object>(drawn: Map<T, Drawn>, key: T, f: number, make: () => THREE.Object3D) {
    let d = drawn.get(key);
    if (!d) {
      d = { obj: make(), seen: f };
      this.scene.add(d.obj);
      drawn.set(key, d);
    }
    d.seen = f;
    return d;
  }

  private sweep<T extends object>(drawn: Map<T, Drawn>, f: number) {
    for (const [k, d] of drawn)
      if (d.seen !== f) {
        this.scene.remove(d.obj);
        drawn.delete(k);
      }
  }

  /** The crust, and whiteout mist where someone can see it. */
  private rimeFrame(dt: number) {
    const g = this.g,
      r = g.rime;
    if (!this.rime) {
      this.rime = new RimeOverlay(g.map.theme === 'winter');
      this.scene.add(this.rime.mesh);
    }
    this.rime.refresh(r.owner, r.version, dt);
    for (const c of r.clouds) {
      if (!g.fog.isVisible(c.x, c.z)) continue;
      for (let k = 0; k < 3; k++) {
        if (Math.random() > dt * 12) continue;
        const a = Math.random() * 6.283,
          d = Math.sqrt(Math.random()) * c.r;
        this.fx.steam(mist.set(c.x + Math.cos(a) * d, 0.2, c.z + Math.sin(a) * d));
      }
    }
  }
}
