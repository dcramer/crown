/**
 * The Company of Zeroes' powder (ART-BIBLE §6: grey-white smoke, an amber muzzle flash): each shot a Company gun
 * looses, seen the first frame it is in the air, puffs at its muzzle. Every man fires on his own clock, so a
 * squad's volley ripples man by man. View only: reads Combat's shots in flight, writes nothing back.
 */
import type { Projectile } from '../core/Combat';
import type { FogOfWar } from '../world/FogOfWar';
import type { Effects } from './Effects';
import { isGunshot } from './Shots';

export class Gunsmoke {
  private seen = new WeakSet<Projectile>();

  frame(list: readonly Projectile[], fog: FogOfWar, fx: Effects) {
    for (const p of list) {
      if (this.seen.has(p)) continue;
      this.seen.add(p);
      const a = p.attacker as Projectile['attacker'] & { key?: string };
      const big = a.faction === 'coin' && (a.key === 'siege' || a.key === 'ribald') && p.kind === 'cannon';
      if (!big && !isGunshot(p)) continue;
      if (!fog.isVisible(p.start.x, p.start.z)) continue;
      const dx = p.end.x - p.start.x,
        dz = p.end.z - p.start.z,
        d = Math.hypot(dx, dz) || 1;
      fx.gunsmoke(p.start, dx / d, dz / d, big || a.key === 'ribald');
    }
  }
}
