/**
 * The Wellwrought's grid as the player sees it (view only: it reads the sim's grid in src/core/Well.ts
 * and never rebuilds it):
 * - the field on the ground, while placing one of their buildings (where a conduit would be live, while
 *   placing a conduit or wall) and while a hall, Cistern, conduit or wall is selected;
 * - a struck-through bolt over each building off the grid, and the building dimmed, its windows dark;
 * - a notice when a cut takes buildings off the grid, and another when they come back.
 */
import * as THREE from 'three';
import type { Game } from '../core/Game';
import { BUILDING_NAMES, tableOf, type BuildingKey, type Team } from '../core/defs';
import type { Building } from '../entities/Building';
import { N, TILE } from '../world/GameMap';
import { Pix } from '../pixel/Pix';
import { PPU } from '../render/Renderer';
import { GRID, canPower, chained, gridDark, isNode, liveNodes, needsPower, powered } from '../core/Well';

/** An unpowered building's sprite: darker and colder, as if its lamps were out. */
const DIM = new THREE.Color(0.5, 0.56, 0.66);
const WHITE = new THREE.Color(1, 1, 1);
const MARKS = 64;

/** The off-grid mark: an aether bolt struck through, on a dark disc. */
function boltTex() {
  const rows = [
    '...#######...',
    '..#.......#..',
    '.#rr...BB..#.',
    '#..rr.BB....#',
    '#...rBB.....#',
    '#...BrBBB...#',
    '#..BBBBrr...#',
    '#....BB.rr..#',
    '#...BB...rr.#',
    '.#.BB.....r#.',
    '..#.......#..',
    '...#######...',
  ];
  const p = new Pix(13, 12);
  rows.forEach((r, y) =>
    [...r].forEach((c, x) => {
      if (c === '#') p.set(x, y, 0x10181c);
      else if (c === 'B') p.set(x, y, 0x7fe8e2);
      else if (c === 'r') p.set(x, y, 0xa8483a);
      else if (Math.hypot(x - 6, y - 5.5) < 5.6) p.set(x, y, 0x1a2328);
    }),
  );
  const t = new THREE.CanvasTexture(p.toCanvas());
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
}

type Layers = { fill: THREE.InstancedMesh; edge: THREE.InstancedMesh };

const wash = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: false });

/** The HUD's line for a building off the grid, and why. */
export function offGridLine(b: Building) {
  const dark = gridDark(b.game, b.team as Team);
  const conduit = BUILDING_NAMES[tableOf(b.faction)].conduit;
  if (dark > 0) return `Off the grid: dark ${Math.ceil(dark)} s more, since Ashlar fell`;
  if (!needsPower(b.key)) return `Off the grid: links to no live node within ${GRID.chain} tiles`;
  return `Off the grid: raise a ${conduit} within ${GRID.cover} tiles`;
}

/**
 * What the grid says about placing `key` at (tx, tz): why it is refused (off the grid), or, for a conduit
 * that would link to nothing, a warning (it may still be laid, ahead of the chain).
 */
export function gridWhy(g: Game, team: Team, key: BuildingKey, tx: number, tz: number): { refuse?: string; warn?: string } | null {
  if (g.players[team].faction !== 'well') return null;
  const conduit = BUILDING_NAMES.well.conduit;
  if (needsPower(key) && !canPower(g, team, key, tx, tz)) return { refuse: `Off the grid: build within ${GRID.cover} tiles of a live ${conduit}` };
  if (key === 'conduit' && !chained(g, team, tx, tz)) return { warn: `This ${conduit} links to nothing yet: lay it within ${GRID.chain} tiles of the grid` };
  return null;
}

export class PowerOverlay {
  /** The live grid's field. */
  private field: Layers;
  /** The field a conduit or wall being placed would cover: one fixed pattern, moved with the ghost. */
  private ghost: Layers;
  private on = new Uint8Array(N * N);
  private drawn: readonly Building[] | null = null;
  private reach = 0;
  private golemT = 0;
  /** The building being placed, if it is one of theirs that the grid concerns. */
  private key: BuildingKey | null = null;
  private marks: THREE.InstancedMesh;
  private markT = 0;
  private last = 0;
  /** Buildings drawn dimmed, with the model they were dimmed on (an upgrade swaps the model). */
  private dimmed = new Map<Building, THREE.Object3D>();
  /** Buildings seen with power: only those can be cut. */
  private wasOn = new WeakSet<Building>();
  private off = new Set<Building>();

  constructor(private game: Game) {
    // a faint aether wash over every tile in reach, and a thin bright line round its edge
    const tile = new THREE.PlaneGeometry(TILE, TILE).rotateX(-Math.PI / 2),
      line = new THREE.PlaneGeometry(TILE, TILE * 0.14).rotateX(-Math.PI / 2);
    this.field = { fill: this.layer(tile, wash(0x5ad8d2, 0.13), 39), edge: this.layer(line, wash(0x9ff8f2, 0.75), 40) };
    this.ghost = { fill: this.layer(tile, wash(0x5ad8d2, 0.07), 39), edge: this.layer(line, wash(0x9ff8f2, 0.4), 40) };
    const R = GRID.cover * GRID.cover;
    const covers = (x: number, z: number) => Math.max(-x - 1, x - 1, 0) ** 2 + Math.max(-z - 1, z - 1, 0) ** 2 <= R;
    this.draw(this.ghost, -GRID.cover - 1, -GRID.cover - 1, GRID.cover + 2, GRID.cover + 2, covers, () => 0);
    const mat = new THREE.MeshBasicMaterial({ map: boltTex(), transparent: true, alphaTest: 0.5, depthWrite: false, depthTest: false });
    this.marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(26 / PPU, 24 / PPU), mat, MARKS);
    this.marks.count = 0;
    this.marks.frustumCulled = false;
    this.marks.renderOrder = 42;
    game.scene.add(this.marks);
  }

  /** Placing `key`: draw the grid if this side has one. */
  show(key: BuildingKey) {
    const g = this.game;
    this.key = g.players[g.localTeam].faction === 'well' && (needsPower(key) || key === 'conduit' || key === 'wall') ? key : null;
    this.drawn = null;
    this.update(0);
  }

  hide() {
    this.key = null;
    this.ghost.fill.visible = this.ghost.edge.visible = false;
  }

  /** The ghost of a conduit or wall stands at (tx, tz): show what it would cover there. */
  ghostAt(tx: number, tz: number, y: number) {
    const on = this.key === 'conduit' || this.key === 'wall';
    for (const m of [this.ghost.fill, this.ghost.edge]) {
      m.visible = on;
      m.position.set(tx * TILE, Math.max(-0.05, y) + 0.09, tz * TILE);
    }
  }

  /** Every frame: the field (placing, or a node selected), the marks' pulse, and a look at the grid four times a second. */
  frame() {
    const now = performance.now();
    const dt = Math.min(0.25, (now - (this.last || now)) / 1000);
    this.last = now;
    this.update(dt);
    this.markT -= dt;
    if (this.markT <= 0) {
      this.markT = 0.25;
      this.watch();
    }
    if (this.marks.count) (this.marks.material as THREE.MeshBasicMaterial).opacity = 0.6 + 0.4 * Math.abs(Math.sin(now / 400));
  }

  private nodeSelected() {
    const g = this.game;
    for (const e of g.selection) {
      const b = e as Building;
      if (b.kind === 'building' && b.team === g.localTeam && b.faction === 'well' && b.built && isNode(b.key)) return true;
    }
    return false;
  }

  update(dt: number) {
    const g = this.game;
    const reach = this.key ? (this.key === 'conduit' || this.key === 'wall' ? GRID.chain : GRID.cover) : this.nodeSelected() ? GRID.cover : 0;
    this.field.fill.visible = this.field.edge.visible = reach > 0;
    if (!reach) return;
    const nodes = liveNodes(g, g.localTeam);
    const golems = reach === GRID.cover ? g.players[g.localTeam].units.filter((u) => u.key === 'golem' && !u.dead) : [];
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
      for (let z = Math.max(0, n.tz - reach - 1); z <= Math.min(N - 1, n.tz + n.size + reach); z++)
        for (let x = Math.max(0, n.tx - reach - 1); x <= Math.min(N - 1, n.tx + n.size + reach); x++) {
          const gx = Math.max(n.tx - x - 1, x - (n.tx + n.size), 0),
            gz = Math.max(n.tz - z - 1, z - (n.tz + n.size), 0);
          if (gx * gx + gz * gz <= R) on[z * N + x] = 1;
        }
    for (const u of golems) {
      const cx = u.pos.x / TILE,
        cz = u.pos.z / TILE;
      for (let z = Math.max(0, Math.floor(cz - reach) - 1); z <= Math.min(N - 1, Math.ceil(cz + reach)); z++)
        for (let x = Math.max(0, Math.floor(cx - reach) - 1); x <= Math.min(N - 1, Math.ceil(cx + reach)); x++) if (Math.max(x - cx, 0, cx - x - 1) ** 2 + Math.max(z - cz, 0, cz - z - 1) ** 2 <= R) on[z * N + x] = 1;
    }
    this.paint();
  }

  /** Which of the watched side's buildings are off the grid: mark and dim them, and say so when a cut takes some. */
  private watch() {
    const g = this.game;
    const team = g.viewTeam;
    const p = g.players[team];
    const m4 = new THREE.Matrix4();
    let n = 0;
    const off = new Set<Building>();
    const cut: Building[] = [];
    let back = 0;
    if (p?.faction === 'well') {
      for (const b of p.buildings) {
        if (b.dead || !b.built || b.faction !== 'well' || !(needsPower(b.key) || b.key === 'conduit' || b.key === 'wall')) continue;
        const lit = powered(b);
        this.dim(b, !lit);
        if (lit) {
          if (this.off.has(b)) back++;
          this.wasOn.add(b);
          continue;
        }
        off.add(b);
        if (!this.off.has(b) && this.wasOn.has(b) && needsPower(b.key)) cut.push(b);
        // walls are many and small: the dimming says it, a mark over each would litter the line
        if (b.key === 'wall' || n >= MARKS) continue;
        m4.makeTranslation(b.cx, b.baseY + b.height + 1.2, b.cz + b.size * TILE * 0.5 + 0.05);
        this.marks.setMatrixAt(n++, m4);
      }
    }
    for (const b of this.dimmed.keys()) if (!off.has(b)) this.dim(b, false);
    this.marks.count = n;
    this.marks.visible = n > 0;
    this.marks.instanceMatrix.needsUpdate = true;
    if (team === g.localTeam && !g.opts.spectate && gridDark(g, team) === 0) {
      if (cut.length) g.notify(team, cut.length === 1 ? `${cut[0].name} is off the grid` : `${cut.length} buildings are off the grid`, 'bad');
      else if (back && !off.size) g.notify(team, 'The grid is whole again', 'good');
    }
    this.off = off;
  }

  private dim(b: Building, on: boolean) {
    const had = this.dimmed.get(b);
    const m = this.game.view?.look(b)?.model;
    if (!m) return void this.dimmed.delete(b);
    if (on ? had === m.root : !had) return;
    const mat = (m.body as THREE.Mesh).material as THREE.MeshBasicMaterial;
    mat.color.copy(on && !b.dead ? DIM : WHITE);
    // the windows' night glow goes out with the power
    for (const c of m.root.children) if (((c as THREE.Mesh).material as THREE.ShaderMaterial)?.uniforms?.uGlow) c.visible = !on;
    if (on && !b.dead) this.dimmed.set(b, m.root);
    else this.dimmed.delete(b);
  }

  private layer(geo: THREE.BufferGeometry, mat: THREE.Material, order: number, cap = 1024) {
    const m = new THREE.InstancedMesh(geo, mat, cap);
    m.visible = false;
    m.count = 0;
    m.frustumCulled = false;
    m.renderOrder = order;
    this.game.scene.add(m);
    return m;
  }

  /** `m` with room for `n` instances: a mesh twice the size swapped in when it is full. */
  private room(m: THREE.InstancedMesh, n: number) {
    if (n < m.instanceMatrix.count) return m;
    const old = m;
    m = this.layer(old.geometry, old.material as THREE.Material, old.renderOrder, old.instanceMatrix.count * 2);
    m.visible = old.visible;
    this.game.scene.remove(old);
    old.dispose();
    return m;
  }

  private paint() {
    const g = this.game;
    const on = this.on;
    this.draw(this.field, 1, 1, N - 1, N - 1, (x, z) => on[z * N + x] === 1 && g.fog.isExplored(x * TILE + 1, z * TILE + 1), (wx, wz) => Math.max(-0.05, g.map.heightAt(wx, wz)) + 0.08);
  }

  /** Lay the tiles of [x0, x1) × [z0, z1) that `at` holds into a fill and an edge layer. */
  private draw(l: Layers, x0: number, z0: number, x1: number, z1: number, at: (x: number, z: number) => boolean, y: (wx: number, wz: number) => number) {
    const m4 = new THREE.Matrix4();
    const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2);
    let nf = 0,
      ne = 0;
    const side = (sx: number, sy: number, sz: number, upright: boolean) => {
      l.edge = this.room(l.edge, ne);
      m4.makeTranslation(sx, sy, sz);
      if (upright) m4.multiply(turn);
      l.edge.setMatrixAt(ne++, m4);
    };
    for (let z = z0; z < z1; z++)
      for (let x = x0; x < x1; x++) {
        if (!at(x, z)) continue;
        const wx = (x + 0.5) * TILE,
          wz = (z + 0.5) * TILE,
          h = y(wx, wz);
        l.fill = this.room(l.fill, nf);
        l.fill.setMatrixAt(nf++, m4.makeTranslation(wx, h, wz));
        // the edge of the reach: a line along each side that faces a tile out of it
        const k = TILE * 0.43;
        if (!at(x - 1, z)) side(wx - k, h + 0.01, wz, true);
        if (!at(x + 1, z)) side(wx + k, h + 0.01, wz, true);
        if (!at(x, z - 1)) side(wx, h + 0.01, wz - k, false);
        if (!at(x, z + 1)) side(wx, h + 0.01, wz + k, false);
      }
    l.fill.count = nf;
    l.edge.count = ne;
    l.fill.instanceMatrix.needsUpdate = l.edge.instanceMatrix.needsUpdate = true;
  }
}
