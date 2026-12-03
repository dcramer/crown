/**
 * The Company of Zeroes' barrage shells as drawn (ART-BIBLE §6: "barrage shells fall at an angle"). The sim
 * lands a shell in one step (Company.shell), so the view holds that shell's blast back a moment and spends it
 * bringing the shell down onto the spot from up the sky on the slant, smoking, a spark at its fuse; then the
 * shared explosion goes off where the sim put it. Presentation only: the blow already landed in the sim.
 */
import type { XYZ } from '../core/vec';
import { rand } from '../core/util';
import type { Effects } from './Effects';

/** Seconds a shell is seen falling, and where it comes from: up and to the upper left of the screen. */
export const FALL = 0.32;
// (on the screen, world height and depth both run up the screen: a slant needs as much x as it has height)
const FROM = { x: -9, y: 10, z: -1.5 };

export interface Shell {
  x: number;
  y: number;
  z: number;
  /** 0 at the top of its fall … 1 on the ground. */
  t: number;
}

export class CompanyFx {
  /** Shells in the air now (render/CompanyView.ts draws the round shot itself). */
  readonly shells: Shell[] = [];
  private fire = false;
  constructor(private fx: Effects) {}

  /** A Company shell's blast, held back while the shell falls. True if it is taken. */
  incoming(pos: XYZ): boolean {
    if (this.fire) return false;
    this.shells.push({ x: pos.x, y: pos.y, z: pos.z, t: 0 });
    return true;
  }

  /** Where a falling shell is now. */
  at(s: Shell, out: XYZ) {
    const k = 1 - s.t;
    out.x = s.x + FROM.x * k;
    out.y = s.y + FROM.y * k;
    out.z = s.z + FROM.z * k;
    return out;
  }

  update(dt: number) {
    const fx = this.fx;
    const p = { x: 0, y: 0, z: 0 };
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      // a smoke trail laid along the whole stretch fallen this frame, so the slant reads in a still
      const t0 = s.t;
      s.t = Math.min(1, s.t + dt / FALL);
      for (let k = 0; k < 6; k++) {
        const u = t0 + ((s.t - t0) * (k + 0.5)) / 6;
        const q = 1 - u;
        fx.smoke.spawn({ x: s.x + FROM.x * q + rand(-0.05, 0.05), y: s.y + FROM.y * q, z: s.z + FROM.z * q, vy: 0.4, life: rand(0.6, 0.9), size: 0.5, sizeEnd: 1.1, r: 0.72, g: 0.7, b: 0.66, a: 1, drag: 1 });
      }
      this.at(s, p);
      fx.glow.spawn({ x: p.x, y: p.y + 0.15, z: p.z, life: 0.08, size: 0.22, sizeEnd: 0.08, r: 5, g: 3, b: 1 });
      if (s.t < 1) continue;
      this.shells.splice(i, 1);
      this.fire = true;
      fx.explosion(s, 1.2, 'coin');
      this.fire = false;
    }
  }
}
