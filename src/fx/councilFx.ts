/**
 * The Supreme Council's moments that the rules leave to the view (ART-BIBLE §4), read each drawn frame from plain sim
 * state and drawn with Effects' own pools (no draw call of their own):
 * - Ashlar shattering: a ley-white ring blown out to the burst's reach (Well.ts `shatter`), seen as her grid goes dark;
 * - the Fat Golem's belly hatch: steam and ley at its belly while an order nears done, a gust as the unit steps out
 *   (Foundry.ts).
 */
import type { Game } from '../core/Game';
import type { Team } from '../core/defs';
import type { Unit } from '../entities/Unit';
import { ASHLAR, gridDark } from '../core/Well';
import { foundryOf } from '../core/Foundry';
import { TILE } from '../world/GameMap';
import { unitHeight } from '../core/stature';
import type { Effects } from './Effects';

/** Ley-white, as Effects' glow motes take a colour (above 1 is hotter). */
export const LEY_WHITE: [number, number, number] = [4.2, 6, 5.4];
export const LEY: [number, number, number] = [1.4, 4.4, 3.2];

export class CouncilFx {
  /** Each side's Ashlar (the one who fell keeps her last place), and its grid's blackout last frame. */
  private ashlar = new Map<Team, Set<Unit>>();
  private dark = new Map<Team, number>();
  /** Each golem's order in hand last frame and how far along it was. */
  private forging = new WeakMap<Unit, { it: object | null; at: number }>();
  private look = 0;

  constructor(private fx: Effects) {}

  view(g: Game, dt: number) {
    const now = performance.now() / 1000;
    // (who is Ashlar is looked up twice a second, not every frame)
    const scan = now - this.look > 0.5;
    if (scan) this.look = now;
    for (const p of g.players) {
      if (p.faction !== 'well') continue;
      const t = p.team;
      // her grid went dark this frame: she shattered where she last stood
      const dark = gridDark(g, t);
      let seen = this.ashlar.get(t);
      if (!seen) this.ashlar.set(t, (seen = new Set()));
      if (dark > (this.dark.get(t) ?? 0) + 1)
        for (const her of seen) if (her.dead && (g.fog.isVisible(her.pos.x, her.pos.z) || t === g.localTeam)) this.shatter(her);
      this.dark.set(t, dark);
      if (scan) for (const her of seen) if (her.dead) seen.delete(her);
      const raging = g.storm === 'raging';
      for (const u of p.units) {
        if (u.dead) continue;
        if (scan && u.key === 'councillor') seen.add(u);
        if (u.key === 'golem') this.hatch(g, u, dt);
        // Overcharge: ley crackles over the wrought, short threads over its body every second or so (the slot's flare
        // alone was lost by day)
        if (raging && Math.random() < dt * 2.6 && g.isVisible(u)) this.crackle(u);
      }
    }
  }

  private crackle(u: Unit) {
    const h = unitHeight(u.faction, u.key),
      w = u.radius * 0.8;
    const y = u.pos.y + h * (0.3 + Math.random() * 0.5);
    const x = u.pos.x + (Math.random() - 0.5) * w;
    this.fx.arcs.add('ley', { x, y, z: u.pos.z + 0.3 }, { x: x + (Math.random() < 0.5 ? -1 : 1) * w * (1 + Math.random() * 0.8), y: y + (Math.random() - 0.4) * h * 0.5, z: u.pos.z + 0.3 }, 0.14 + Math.random() * 0.1);
    if (Math.random() < 0.5) this.fx.magicBurst({ x, y, z: u.pos.z + 0.3 }, LEY_WHITE, 2);
  }

  private shatter(u: Unit) {
    const at = { x: u.pos.x, y: u.pos.y + 0.6, z: u.pos.z };
    // the ring to the burst's reach, a second one close behind it, and the slot's light blown out of her
    // (a ring is seen through the first half of its life, so it is sized to reach the burst's edge by then)
    this.fx.shock(at, 'well', ASHLAR.burstReach * TILE * 2);
    this.fx.shock(at, 'well', ASHLAR.burstReach * TILE * 1.2);
    for (let i = 0; i < 3; i++) this.fx.magicBurst(at, i ? LEY : LEY_WHITE, 20);
  }

  private hatch(g: Game, u: Unit, dt: number) {
    const it = foundryOf(u)[0] ?? null;
    const was = this.forging.get(u);
    this.forging.set(u, { it, at: it?.progress ?? 0 });
    if (!g.isVisible(u)) return;
    const belly = { x: u.pos.x, y: u.pos.y + 0.7, z: u.pos.z + 0.35 };
    // the order it held is done: the hatch blows open and the new wrought steps out
    if (was?.it && was.it !== it && was.at > 0.9) {
      this.fx.steam(belly);
      this.fx.steam(belly);
      this.fx.magicBurst(belly, LEY_WHITE, 12);
      this.fx.shock(belly, 'well', 1.4);
    } else if (it && it.progress > 0.8 && Math.random() < dt * 3) {
      // nearly done: the hatch's seams leak steam and ley
      this.fx.steam(belly);
      this.fx.magicBurst(belly, LEY, 2);
    }
  }
}
