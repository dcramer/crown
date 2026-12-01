import { N, TILE } from './GameMap';

/**
 * Sight, the sim's half of the fog: what each tile shows now and what has ever been seen. The rules
 * read it (single-player targeting, visibility). The fog's texture, blur and shaders are drawn from it
 * by src/render/FogView.ts, which headless games never build.
 */
export class FogOfWar {
  readonly visible = new Float32Array(N * N);
  readonly explored = new Uint8Array(N * N);
  revealAll = false;
  /** Bumped by every update(), so the view (src/render/FogView.ts) knows when to redraw. */
  version = 0;

  /** The sim's half: what each tile shows now and what has ever been seen. Cheap enough for every sight tick. */
  update(sources: { x: number; z: number; r: number }[]) {
    const vis = this.visible;
    vis.fill(0);
    for (const s of sources) {
      const cx = s.x / TILE,
        cz = s.z / TILE,
        r = s.r;
      const x0 = Math.max(0, Math.floor(cx - r - 1)),
        x1 = Math.min(N - 1, Math.ceil(cx + r + 1));
      const z0 = Math.max(0, Math.floor(cz - r - 1)),
        z1 = Math.min(N - 1, Math.ceil(cz + r + 1));
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
          const v = Math.min(1, Math.max(0, (r - d) / 2.2 + 0.6));
          const i = z * N + x;
          if (v > vis[i]) vis[i] = v;
          if (v > 0.3) this.explored[i] = 1;
        }
    }
    if (this.revealAll) {
      vis.fill(1);
      this.explored.fill(1);
    }
    this.version++;
  }

  visibleTile(tx: number, tz: number) {
    if (tx < 0 || tz < 0 || tx >= N || tz >= N) return false;
    return this.visible[tz * N + tx] > 0.35;
  }
  isVisible(x: number, z: number): boolean {
    return this.visibleTile(Math.floor(x / TILE), Math.floor(z / TILE));
  }
  isExplored(x: number, z: number): boolean {
    const tx = Math.floor(x / TILE),
      tz = Math.floor(z / TILE);
    if (tx < 0 || tz < 0 || tx >= N || tz >= N) return false;
    return this.explored[tz * N + tx] === 1;
  }
}
