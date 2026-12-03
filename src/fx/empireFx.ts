/**
 * The Empire's own effects (presentation only; the sim has already struck). Dame Isolde's Breaching Charge goes up
 * as black powder does: a white flash, a column of dirty powder smoke standing over the wall, the keg's staves and
 * the scraps of its ribbon thrown wide (docs/PARODY.md: it comes gift-wrapped), gilt sparks. The shared explosion
 * still goes off under it.
 */
import type { XYZ } from '../core/vec';
import { rand } from '../core/util';
import type { Effects } from './Effects';

/** The Breaching Charge's blast (Combat's `charge` area, the only Empire blast of its size). */
export const BREACH_SCALE = 1.6;

export function breachBurst(fx: Effects, pos: XYZ) {
  // the powder column: dark, dense, climbing slowly and spreading
  for (let i = 0; i < 9; i++)
    fx.smoke.spawn({ x: pos.x + rand(-0.5, 0.5), y: pos.y + 0.4 + i * 0.35, z: pos.z + 0.05, vx: rand(-0.4, 0.4), vy: rand(1.2, 2.2), life: rand(1.6, 2.4), size: 0.8 + i * 0.08, sizeEnd: 2.4, r: 0.2, g: 0.18, b: 0.16, a: 1.4, r2: 0.42, g2: 0.4, b2: 0.38, drag: 1.4 });
  // the ribbon's scraps and the keg's staves, thrown up and fluttering down
  for (let i = 0; i < 14; i++) {
    const stave = i % 3 === 0;
    fx.smoke.spawn({ x: pos.x, y: pos.y + 0.6, z: pos.z + 0.08, vx: rand(-6, 6), vy: rand(6, 11), vz: rand(-2, 2), life: rand(1.1, 1.7), size: stave ? 0.22 : 0.16, sizeEnd: stave ? 0.2 : 0.12, r: stave ? 0.42 : 0.86, g: stave ? 0.3 : 0.16, b: stave ? 0.18 : 0.2, a: 2, gravity: stave ? 14 : 7, drag: stave ? 0.4 : 1.8 });
  }
  // gilt sparks, and the white instant of the powder taking
  for (let i = 0; i < 16; i++) fx.glow.spawn({ x: pos.x, y: pos.y + 0.4, z: pos.z + 0.1, vx: rand(-7, 7), vy: rand(5, 12), vz: rand(-4, 4), life: rand(0.4, 0.8), size: rand(0.08, 0.16), r: 3, g: 2.3, b: 0.9, gravity: 18, drag: 0.6 });
  fx.glow.spawn({ x: pos.x, y: pos.y + 0.6, z: pos.z + 0.12, life: 0.12, size: 3.2, sizeEnd: 1, r: 3.4, g: 3.2, b: 2.8 });
}
