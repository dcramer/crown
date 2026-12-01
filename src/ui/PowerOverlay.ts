/**
 * The Wellwrought's grid as the local player sees it while placing a building: every tile in reach
 * of a live node (or a Cistern Golem), and, while placing a conduit, every tile where one would be
 * live. View only: it reads the sim's grid (src/core/Well.ts) and never rebuilds it.
 */
import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { BuildingKey } from '../core/defs';
import type { Building } from '../entities/Building';
import { N, TILE } from '../world/GameMap';
import { GRID, liveNodes, needsPower } from '../core/Well';

const EDGE = new THREE.Color(0x48e8dc).multiplyScalar(1.3);
const FILL = new THREE.Color(0x1f8c86);

export class PowerOverlay {
  private mesh: THREE.InstancedMesh;
  private on = new Uint8Array(N * N);
  private drawn: readonly Building[] | null = null;
  private reach = 0;
  private golemT = 0;
  private key: BuildingKey | null = null;

  constructor(private game: Game) {
    const geo = new THREE.PlaneGeometry(TILE, TILE).rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false, depthTest: false }), 4096);
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 39;
    game.scene.add(this.mesh);
  }

  /** Placing `key`: draw the grid if this side has one. */
  show(key: BuildingKey) {
    const g = this.game;
    this.key = g.players[g.localTeam].faction === 'well' && (needsPower(key) || key === 'conduit' || key === 'wall') ? key : null;
    this.drawn = null;
    this.mesh.visible = !!this.key;
    this.update(0);
  }

  hide() {
    this.key = null;
    this.mesh.visible = false;
  }

  update(dt: number) {
    if (!this.key) return;
    const g = this.game;
    const nodes = liveNodes(g, g.localTeam);
    const reach = this.key === 'conduit' || this.key === 'wall' ? GRID.chain : GRID.cover;
    const golems = g.players[g.localTeam].units.filter((u) => u.key === 'golem' && !u.dead);
    this.golemT -= dt;
    // the grid only changes when a node is raised or falls; golems walk, so their reach is redrawn often
    if (nodes === this.drawn && reach === this.reach && (!golems.length || this.golemT > 0)) return;
    this.drawn = nodes;
    this.reach = reach;
    this.golemT = 0.25;
    const on = this.on;
    on.fill(0);
    const R = reach * reach;
    for (const n of nodes)
      for (let z = Math.max(0, n.tz - reach); z < Math.min(N, n.tz + n.size + reach); z++)
        for (let x = Math.max(0, n.tx - reach); x < Math.min(N, n.tx + n.size + reach); x++) {
          const gx = Math.max(n.tx - x - 1, x - (n.tx + n.size), 0),
            gz = Math.max(n.tz - z - 1, z - (n.tz + n.size), 0);
          if (gx * gx + gz * gz <= R) on[z * N + x] = 1;
        }
    if (reach === GRID.cover)
      for (const u of golems) {
        const cx = u.pos.x / TILE,
          cz = u.pos.z / TILE;
        for (let z = Math.max(0, Math.floor(cz - reach)); z <= Math.min(N - 1, Math.ceil(cz + reach)); z++)
          for (let x = Math.max(0, Math.floor(cx - reach)); x <= Math.min(N - 1, Math.ceil(cx + reach)); x++) if ((x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2 <= R) on[z * N + x] = 1;
      }
    this.paint();
  }

  private paint() {
    const g = this.game;
    const on = this.on;
    const m4 = new THREE.Matrix4();
    let i = 0;
    for (let z = 1; z < N - 1; z++)
      for (let x = 1; x < N - 1; x++) {
        if (!on[z * N + x] || !g.fog.isExplored(x * TILE + 1, z * TILE + 1)) continue;
        if (i >= this.mesh.count && !this.grow()) break;
        const wx = (x + 0.5) * TILE,
          wz = (z + 0.5) * TILE;
        m4.makeTranslation(wx, Math.max(-0.05, g.map.heightAt(wx, wz)) + 0.08, wz);
        this.mesh.setMatrixAt(i, m4);
        // the edge of the reach is drawn brighter, so its shape reads at a glance
        const edge = !on[z * N + x - 1] || !on[z * N + x + 1] || !on[(z - 1) * N + x] || !on[(z + 1) * N + x];
        this.mesh.setColorAt(i, edge ? EDGE : FILL);
        i++;
      }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  /** More instances than the mesh holds: swap in one twice the size. */
  private grow() {
    const old = this.mesh;
    const cap = old.instanceMatrix.count * 2;
    if (cap > N * N) return false;
    this.mesh = new THREE.InstancedMesh(old.geometry, old.material, cap);
    this.mesh.visible = old.visible;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = old.renderOrder;
    for (let j = 0; j < old.count; j++) {
      const m = new THREE.Matrix4();
      old.getMatrixAt(j, m);
      this.mesh.setMatrixAt(j, m);
      const c = new THREE.Color();
      old.getColorAt(j, c);
      this.mesh.setColorAt(j, c);
    }
    this.mesh.count = old.count;
    this.game.scene.remove(old);
    old.dispose();
    this.game.scene.add(this.mesh);
    return true;
  }
}
