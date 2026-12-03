/**
 * Things on the ground the rules keep as plain records and the view draws: the Tuskborn's runes, the Company
 * of Zeroes' stakes and their soldiers' rank pips, items lying where a champion fell, and the Rimebound's
 * crust and whiteout mist. Each frame matches meshes to the sim's lists; nothing here writes to the sim.
 */
import * as THREE from 'three';
import type { Game } from '../core/Game';
import { Unit } from '../entities/Unit';
import { tc } from '../world/GameMap';
import type { Effects } from '../fx/Effects';
import { stakeFlag, itemGlint, rankPips } from '../pixel/companies';
import { TEAM_CSS } from '../pixel/palette';
import { RimeOverlay } from './RimeOverlay';

const runeGeo = new THREE.RingGeometry(0.35, 0.55, 6).rotateX(-Math.PI / 2);
const runeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.5, 0.3), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
const mist = new THREE.Vector3();

type Drawn = { obj: THREE.Object3D; seen: number };

export class Props {
  private frameNo = 0;
  private runes = new Map<object, Drawn>();
  /** Stakes, and whether each was drawn linked. */
  private stakes = new Map<object, Drawn & { linked: boolean }>();
  private glints = new Map<object, Drawn>();
  /** The rank each unit's pips show. */
  private pips = new Map<Unit, number>();
  private rime: RimeOverlay | null = null;

  constructor(
    private g: Game,
    private scene: THREE.Scene,
    private fx: Effects,
  ) {}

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
    for (const s of g.companies.company.stakes) {
      // (a stake that links home again, or stops, is drawn anew)
      const d = this.stakes.get(s);
      if (d && d.linked !== s.linked) {
        this.scene.remove(d.obj);
        this.stakes.delete(s);
      }
      const drawn = this.place(this.stakes, s, f, () => {
        const m = stakeFlag(TEAM_CSS[s.team], s.linked);
        const x = tc(s.tx) - 1,
          z = tc(s.tz) - 1;
        m.position.set(x, g.map.heightAt(x, z) + m.position.y, z);
        return m;
      }) as Drawn & { linked: boolean };
      drawn.linked = s.linked;
      drawn.obj.visible = s.team === g.viewTeam || g.fog.isVisible(s.x, s.z);
    }
    this.sweep(this.stakes, f);
    for (const it of g.items.ground)
      this.place(this.glints, it, f, () => {
        const m = itemGlint();
        m.position.set(it.x, g.map.heightAt(it.x, it.z) + 0.05, it.z);
        return m;
      }).obj.visible = g.fog.isExplored(it.x, it.z);
    this.sweep(this.glints, f);
    this.rankPips();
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

  /** A Free Company soldier wears its rank: pips over its head, swapped when it climbs. */
  private rankPips() {
    for (const e of this.g.entities) {
      if (!(e instanceof Unit) || !e.rank || this.pips.get(e) === e.rank) continue;
      const root = this.g.view?.look(e)?.model.root;
      if (!root) continue;
      const old = root.getObjectByName('pips');
      if (old) root.remove(old);
      const pips = rankPips(e.rank, e.height);
      pips.name = 'pips';
      root.add(pips);
      this.pips.set(e, e.rank);
    }
    for (const u of this.pips.keys()) if (u.removed) this.pips.delete(u);
  }

  /** The crust, and whiteout mist where someone can see it. */
  private rimeFrame(dt: number) {
    const g = this.g,
      r = g.rime;
    if (!this.rime) {
      this.rime = new RimeOverlay();
      this.scene.add(this.rime.mesh);
    }
    this.rime.refresh(r.owner, r.version);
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
