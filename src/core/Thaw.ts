/**
 * The Winterfold's Hoarmere (docs/MAPS.md): a mere at the map's heart that freezes when night falls and thaws at
 * full light. By day it is water and the gates are the only ways across; by night its ice is a broad road over the
 * middle. Dawn warns that the ice groans, and when it goes, anyone still on it is hauled out at the nearest shore,
 * a third of their health lighter.
 *
 * Its tiles are `map.ice` (duel.ts); a map without them never builds one. The state follows the clock alone
 * (Weather's phases), so every machine freezes and thaws on the same step.
 */
import type { Game } from './Game';
import { Ground, N, tc, toTile } from '../world/GameMap';
import { phaseAt } from './Weather';

/** A thaw takes this share of each soaked unit's full health. */
const CHILL = 1 / 3;

export class Thaw {
  private frozen = false;
  private warned = false;
  private onIce: Uint8Array;
  /** Each ice tile's ground by day (open water or its shallow rim), in `map.ice` order. */
  private open: Uint8Array;
  /** The mere's bounds in tiles, for repainting. */
  private box = { x0: N, z0: N, x1: 0, z1: 0 };
  private centre: { x: number; z: number };

  constructor(private g: Game) {
    this.onIce = new Uint8Array(N * N);
    this.open = Uint8Array.from(g.map.ice, (i) => g.map.ground[i]);
    let sx = 0,
      sz = 0;
    for (const i of g.map.ice) {
      this.onIce[i] = 1;
      const x = i % N,
        z = (i / N) | 0;
      sx += x;
      sz += z;
      this.box = { x0: Math.min(this.box.x0, x), z0: Math.min(this.box.z0, z), x1: Math.max(this.box.x1, x), z1: Math.max(this.box.z1, z) };
    }
    const n = Math.max(1, g.map.ice.length);
    this.centre = { x: tc(Math.round(sx / n)), z: tc(Math.round(sz / n)) };
  }

  /** Is the mere frozen now (walkable)? */
  get ice() {
    return this.frozen;
  }

  /** Once a second (Sites.tick). */
  tick() {
    const phase = phaseAt(this.g.time);
    const cold = phase === 'night' || phase === 'dawn';
    if (cold && !this.frozen) this.set(true);
    else if (!cold && this.frozen) this.set(false);
    if (phase === 'dawn' && !this.warned) {
      this.warned = true;
      for (const t of this.g.teams()) this.g.notify(t, 'The ice on the mere groans: it goes at full light', 'warn');
    } else if (phase !== 'dawn') this.warned = false;
  }

  private set(frozen: boolean) {
    const g = this.g;
    const m = g.map;
    this.frozen = frozen;
    m.ice.forEach((i, k) => (m.ground[i] = frozen ? Ground.Ice : this.open[k]));
    if (!frozen) this.haulOut();
    m.version++;
    const b = this.box;
    g.terrain.repaintSoon(b.x0 - 2, b.z0 - 2, b.x1 + 2, b.z1 + 2);
    for (const t of g.teams()) g.notify(t, frozen ? 'The mere freezes over: its ice holds until full light' : 'The mere thaws: the ice is gone', 'info');
    g.alerts.push({ x: this.centre.x, z: this.centre.z, t: g.time });
  }

  /** Everyone on the ice when it goes: out at the nearest open shore, and colder for it. */
  private haulOut() {
    const g = this.g;
    for (const p of g.players)
      for (const u of p.units) {
        if (u.dead || u.hidden || u.domain !== 'land' || !this.onIce[toTile(u.pos.z) * N + toTile(u.pos.x)]) continue;
        let spot: { x: number; z: number } | null = null;
        for (let r = 3; r <= 24 && !spot; r += 3) spot = g.landNear(u.pos.x, u.pos.z, r);
        if (spot) u.pos.set(spot.x, g.map.heightAt(spot.x, spot.z), spot.z);
        g.fx.splash(u.pos, 1);
        u.damage(u.maxHp * CHILL, null);
      }
  }
}
