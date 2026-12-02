import type { Entity } from '../entities/Entity';
import type { Unit } from '../entities/Unit';
import { WORLD } from '../world/GameMap';

const CELL = 8;
const N = Math.ceil(WORLD / CELL);

/** Uniform grid broadphase, rebuilt every frame. */
export class Spatial {
  private cells: Entity[][] = Array.from({ length: N * N }, () => []);
  /**
   * Entities in each cell. The cell arrays are overwritten in place, never truncated: emptying one
   * with `length = 0` drops its storage, and every step would then reallocate it.
   */
  private count = new Int32Array(N * N);
  /** Cells filled by the last rebuild, so the next one clears only those. */
  private used = new Int32Array(N * N);
  private usedN = 0;
  /** Last query that returned each entity, indexed by entity id (ids restart each game). */
  private stamp = new Uint32Array(1024);
  private queryId = 0;
  private result: Entity[] = [];

  rebuild(entities: readonly Entity[]) {
    for (let i = 0; i < this.usedN; i++) this.count[this.used[i]] = 0;
    this.usedN = 0;
    for (const e of entities) {
      // a unit inside a building or a transport is nowhere on the map
      if (e.removed || (e.kind === 'unit' && (e as Unit).hidden)) continue;
      const r = e.kind === 'building' ? e.radius : 0;
      const x0 = Math.max(0, Math.floor((e.pos.x - r) / CELL)),
        x1 = Math.min(N - 1, Math.floor((e.pos.x + r) / CELL));
      const z0 = Math.max(0, Math.floor((e.pos.z - r) / CELL)),
        z1 = Math.min(N - 1, Math.floor((e.pos.z + r) / CELL));
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const k = z * N + x;
          const n = this.count[k]++;
          if (!n) this.used[this.usedN++] = k;
          this.cells[k][n] = e;
        }
      if (e.id >= this.stamp.length) {
        const grown = new Uint32Array(Math.max(e.id + 1, this.stamp.length * 2));
        grown.set(this.stamp);
        this.stamp = grown;
      }
    }
  }

  /** Candidates whose cell overlaps the circle; callers do exact distance tests. A fresh array. */
  query(x: number, z: number, r: number): Entity[] {
    return this.near(x, z, r).slice();
  }

  /**
   * The same candidates, in the same order, without the copy: the array is reused by the next
   * query, so only for a caller that is done with it before anything else queries (a hot loop).
   */
  near(x: number, z: number, r: number): readonly Entity[] {
    const out = this.result;
    let n = 0;
    const id = ++this.queryId;
    const stamp = this.stamp;
    const x0 = Math.max(0, Math.floor((x - r) / CELL)),
      x1 = Math.min(N - 1, Math.floor((x + r) / CELL));
    const z0 = Math.max(0, Math.floor((z - r) / CELL)),
      z1 = Math.min(N - 1, Math.floor((z + r) / CELL));
    for (let cz = z0; cz <= z1; cz++)
      for (let cx = x0; cx <= x1; cx++) {
        const k = cz * N + cx,
          c = this.cells[k],
          m = this.count[k];
        for (let j = 0; j < m; j++) {
          const e = c[j];
          if (stamp[e.id] === id) continue;
          stamp[e.id] = id;
          out[n++] = e;
        }
      }
    out.length = n;
    return out;
  }
}
