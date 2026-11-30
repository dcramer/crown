import type { Entity } from '../entities/Entity';
import { WORLD } from '../world/constants';

const CELL = 8;
const N = Math.ceil(WORLD / CELL);

/** Uniform grid broadphase, rebuilt every frame. */
export class Spatial {
  private cells: Entity[][] = Array.from({ length: N * N }, () => []);
  private stamp = new Map<number, number>();
  private queryId = 0;
  private result: Entity[] = [];

  rebuild(entities: Iterable<Entity>) {
    for (const c of this.cells) c.length = 0;
    for (const e of entities) {
      if (e.removed) continue;
      const r = e.kind === 'building' ? e.radius : 0;
      const x0 = Math.max(0, Math.floor((e.pos.x - r) / CELL)),
        x1 = Math.min(N - 1, Math.floor((e.pos.x + r) / CELL));
      const z0 = Math.max(0, Math.floor((e.pos.z - r) / CELL)),
        z1 = Math.min(N - 1, Math.floor((e.pos.z + r) / CELL));
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.cells[z * N + x].push(e);
    }
  }

  /** Candidates whose cell overlaps the circle; callers do exact distance tests. Result is reused. */
  query(x: number, z: number, r: number): Entity[] {
    const out = this.result;
    out.length = 0;
    const id = ++this.queryId;
    const x0 = Math.max(0, Math.floor((x - r) / CELL)),
      x1 = Math.min(N - 1, Math.floor((x + r) / CELL));
    const z0 = Math.max(0, Math.floor((z - r) / CELL)),
      z1 = Math.min(N - 1, Math.floor((z + r) / CELL));
    for (let cz = z0; cz <= z1; cz++)
      for (let cx = x0; cx <= x1; cx++)
        for (const e of this.cells[cz * N + cx]) {
          if (this.stamp.get(e.id) === id) continue;
          this.stamp.set(e.id, id);
          out.push(e);
        }
    return out.slice();
  }
}
