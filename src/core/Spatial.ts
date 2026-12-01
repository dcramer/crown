import type { Entity } from '../entities/Entity';
import { WORLD } from '../world/GameMap';

const CELL = 8;
const N = Math.ceil(WORLD / CELL);

/** Uniform grid broadphase, rebuilt every frame. */
export class Spatial {
  private cells: Entity[][] = Array.from({ length: N * N }, () => []);
  /** Cells filled by the last rebuild, so the next one clears only those. */
  private used = new Int32Array(N * N);
  private usedN = 0;
  /** Last query that returned each entity, indexed by entity id (ids restart each game). */
  private stamp = new Uint32Array(1024);
  private queryId = 0;
  private result: Entity[] = [];

  rebuild(entities: Iterable<Entity>) {
    for (let i = 0; i < this.usedN; i++) this.cells[this.used[i]].length = 0;
    this.usedN = 0;
    for (const e of entities) {
      if (e.removed) continue;
      const r = e.kind === 'building' ? e.radius : 0;
      const x0 = Math.max(0, Math.floor((e.pos.x - r) / CELL)),
        x1 = Math.min(N - 1, Math.floor((e.pos.x + r) / CELL));
      const z0 = Math.max(0, Math.floor((e.pos.z - r) / CELL)),
        z1 = Math.min(N - 1, Math.floor((e.pos.z + r) / CELL));
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const c = this.cells[z * N + x];
          if (!c.length) this.used[this.usedN++] = z * N + x;
          c.push(e);
        }
      if (e.id >= this.stamp.length) {
        const grown = new Uint32Array(Math.max(e.id + 1, this.stamp.length * 2));
        grown.set(this.stamp);
        this.stamp = grown;
      }
    }
  }

  /** Candidates whose cell overlaps the circle; callers do exact distance tests. Result is reused. */
  query(x: number, z: number, r: number): Entity[] {
    const out = this.result;
    out.length = 0;
    const id = ++this.queryId;
    const stamp = this.stamp;
    const x0 = Math.max(0, Math.floor((x - r) / CELL)),
      x1 = Math.min(N - 1, Math.floor((x + r) / CELL));
    const z0 = Math.max(0, Math.floor((z - r) / CELL)),
      z1 = Math.min(N - 1, Math.floor((z + r) / CELL));
    for (let cz = z0; cz <= z1; cz++)
      for (let cx = x0; cx <= x1; cx++)
        for (const e of this.cells[cz * N + cx]) {
          if (stamp[e.id] === id) continue;
          stamp[e.id] = id;
          out.push(e);
        }
    return out.slice();
  }
}
