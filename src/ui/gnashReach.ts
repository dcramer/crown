/**
 * The Gnash sidebar's reach as the player sees it while placing a finished building (view only: it asks Gnash.ts
 * `inReach`, never decides it): a faint Bitterium wash over every tile the building may stand on, and a bright line
 * round its edge, so the ghost's red past the reach has a border to read against.
 */
import * as THREE from 'three';
import type { Game } from '../core/Game';
import { buildingDef, type BuildingKey, type Team } from '../core/defs';
import { N, TILE } from '../world/GameMap';

const CAP = 4096;
const wash = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: false });

export class GnashReach {
  private fill: THREE.InstancedMesh;
  private edge: THREE.InstancedMesh;
  private key: BuildingKey | null = null;
  private at = 0;

  constructor(private game: Game) {
    const tile = new THREE.PlaneGeometry(TILE, TILE).rotateX(-Math.PI / 2),
      line = new THREE.PlaneGeometry(TILE, TILE * 0.14).rotateX(-Math.PI / 2);
    this.fill = this.layer(tile, wash(0x78d034, 0.1), 39);
    this.edge = this.layer(line, wash(0xaaff5a, 0.7), 40);
  }

  private layer(geo: THREE.BufferGeometry, mat: THREE.Material, order: number) {
    const m = new THREE.InstancedMesh(geo, mat, CAP);
    m.visible = false;
    m.count = 0;
    m.frustumCulled = false;
    m.renderOrder = order;
    this.game.scene.add(m);
    return m;
  }

  /** Placing `key` from the sidebar (a Yak sets up anywhere, so not while one is out): show where it may stand. */
  show(key: BuildingKey) {
    const g = this.game,
      team = g.localTeam as Team;
    const p = g.players[team];
    this.key = p.faction === 'horn' && g.gnash.isReady(team, key) && !p.units.some((u) => !u.dead && u.key === 'camp') ? key : null;
    this.fill.visible = this.edge.visible = !!this.key;
    this.at = performance.now();
    if (this.key) this.paint();
  }

  hide() {
    this.key = null;
    this.fill.visible = this.edge.visible = false;
  }

  /** Every frame while placing: repainted twice a second, as buildings finish or fall. */
  frame() {
    const now = performance.now();
    if (!this.key || now - this.at < 500) return;
    this.at = now;
    this.paint();
  }

  private paint() {
    const g = this.game,
      team = g.localTeam as Team,
      key = this.key!;
    const size = buildingDef('horn', key).size;
    // a tile is in reach if the building could stand with that tile under its middle
    const off = Math.floor(size / 2);
    const own = g.players[team].buildings.filter((b) => !b.dead && b.built && b.faction === 'horn');
    let x0 = N,
      z0 = N,
      x1 = 0,
      z1 = 0;
    for (const b of own) {
      x0 = Math.min(x0, b.tx - 12);
      z0 = Math.min(z0, b.tz - 12);
      x1 = Math.max(x1, b.tx + b.size + 12);
      z1 = Math.max(z1, b.tz + b.size + 12);
    }
    x0 = Math.max(1, x0);
    z0 = Math.max(1, z0);
    x1 = Math.min(N - 1, x1);
    z1 = Math.min(N - 1, z1);
    const W = Math.max(0, x1 - x0),
      in_ = new Uint8Array(W * Math.max(0, z1 - z0));
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) in_[(z - z0) * W + x - x0] = g.fog.isExplored(x * TILE + 1, z * TILE + 1) && g.gnash.inReach(team, key, x - off, z - off) ? 1 : 0;
    const at = (x: number, z: number) => x >= x0 && x < x1 && z >= z0 && z < z1 && in_[(z - z0) * W + x - x0] === 1;
    const m4 = new THREE.Matrix4(),
      turn = new THREE.Matrix4().makeRotationY(Math.PI / 2);
    let nf = 0,
      ne = 0;
    const side = (sx: number, sy: number, sz: number, upright: boolean) => {
      if (ne >= CAP) return;
      m4.makeTranslation(sx, sy, sz);
      if (upright) m4.multiply(turn);
      this.edge.setMatrixAt(ne++, m4);
    };
    for (let z = z0; z < z1; z++)
      for (let x = x0; x < x1; x++) {
        if (!at(x, z) || nf >= CAP) continue;
        const wx = (x + 0.5) * TILE,
          wz = (z + 0.5) * TILE,
          h = Math.max(-0.05, g.map.heightAt(wx, wz)) + 0.08;
        this.fill.setMatrixAt(nf++, m4.makeTranslation(wx, h, wz));
        const k = TILE * 0.43;
        if (!at(x - 1, z)) side(wx - k, h + 0.01, wz, true);
        if (!at(x + 1, z)) side(wx + k, h + 0.01, wz, true);
        if (!at(x, z - 1)) side(wx, h + 0.01, wz - k, false);
        if (!at(x, z + 1)) side(wx, h + 0.01, wz + k, false);
      }
    this.fill.count = nf;
    this.edge.count = ne;
    this.fill.instanceMatrix.needsUpdate = this.edge.instanceMatrix.needsUpdate = true;
  }
}
