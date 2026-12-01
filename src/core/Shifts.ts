/**
 * Ground that comes and goes on a schedule, a map twist (docs/MAPS.md). Each map lists groups of tiles
 * (`map.shifts`, from its generator), and each group's kind says when its tiles can be walked:
 *
 * - `mere`, the Winterfold's Hoarmere: open water by day, ice from nightfall until full light.
 * - `tide`, the Drowned March's fords: wadeable at low water, drowned for a minute at high water.
 *
 * A warning goes out ahead of each closing; when the ground goes, anyone still on it is hauled out at the nearest
 * shore, a third of their health lighter. Everything follows the clock alone, so every machine changes on one step.
 */
import type { Game } from './Game';
import { Ground, N, tc, toTile } from '../world/GameMap';
import { phaseAt } from './Weather';

/** A closing takes this share of each soaked unit's full health. */
const CHILL = 1 / 3;

export type ShiftKind = 'mere' | 'tide';

/** The tide's round: low water for most of it, high water for the last `TIDE.high` seconds. */
export const TIDE = { cycle: 240, high: 50, warn: 25 };

const KINDS: Record<ShiftKind, { walk: Ground; open(t: number): boolean; warn(t: number): boolean; opens: string; closes: string; warning: string }> = {
  mere: {
    walk: Ground.Ice,
    open: (t) => phaseAt(t) === 'night' || phaseAt(t) === 'dawn',
    warn: (t) => phaseAt(t) === 'dawn',
    opens: 'The mere freezes over: its ice holds until full light',
    closes: 'The mere thaws: the ice is gone',
    warning: 'The ice on the mere groans: it goes at full light',
  },
  tide: {
    walk: Ground.Ford,
    open: (t) => t % TIDE.cycle < TIDE.cycle - TIDE.high,
    warn: (t) => t % TIDE.cycle >= TIDE.cycle - TIDE.high - TIDE.warn,
    opens: 'The tide ebbs: the fords can be waded again',
    closes: 'High water: the fords are drowned',
    warning: `The tide is rising: the fords drown in ${TIDE.warn} seconds`,
  },
};

class Group {
  open: boolean;
  warned = false;
  /** Each tile's ground when it can't be walked (open water or its shallow rim), in `tiles` order. */
  private wet: Uint8Array;
  private on: Uint8Array;
  readonly box = { x0: N, z0: N, x1: 0, z1: 0 };
  readonly centre: { x: number; z: number };

  constructor(
    readonly kind: ShiftKind,
    readonly tiles: number[],
    g: Game,
  ) {
    const k = KINDS[kind];
    this.on = new Uint8Array(N * N);
    this.wet = Uint8Array.from(tiles, (i) => (g.map.ground[i] === k.walk ? Ground.Water : g.map.ground[i]));
    this.open = tiles.length > 0 && g.map.ground[tiles[0]] === k.walk;
    let sx = 0,
      sz = 0;
    for (const i of tiles) {
      this.on[i] = 1;
      const x = i % N,
        z = (i / N) | 0;
      sx += x;
      sz += z;
      this.box.x0 = Math.min(this.box.x0, x);
      this.box.z0 = Math.min(this.box.z0, z);
      this.box.x1 = Math.max(this.box.x1, x);
      this.box.z1 = Math.max(this.box.z1, z);
    }
    const n = Math.max(1, tiles.length);
    this.centre = { x: tc(Math.round(sx / n)), z: tc(Math.round(sz / n)) };
  }

  has(tile: number) {
    return this.on[tile] === 1;
  }

  set(g: Game, open: boolean) {
    this.open = open;
    const walk = KINDS[this.kind].walk;
    this.tiles.forEach((i, k) => (g.map.ground[i] = open ? walk : this.wet[k]));
  }
}

export class Shifts {
  readonly groups: Group[];

  constructor(private g: Game) {
    this.groups = g.map.shifts.map((s) => new Group(s.kind, s.tiles, g));
  }

  /** Can this kind's ground be walked now? (The AI and the HUD ask.) */
  open(kind: ShiftKind) {
    return this.groups.some((s) => s.kind === kind && s.open);
  }

  /** Once a second (Sites.tick). */
  tick() {
    const g = this.g;
    const said = new Set<string>();
    const tell = (text: string, kind: 'info' | 'warn') => {
      if (said.has(text)) return;
      said.add(text);
      for (const t of g.teams()) g.notify(t, text, kind);
    };
    let changed = false;
    for (const s of this.groups) {
      const k = KINDS[s.kind];
      const open = k.open(g.time);
      if (open !== s.open) {
        s.set(g, open);
        if (!open) this.haulOut(s);
        changed = true;
        const b = s.box;
        g.terrain.repaintSoon(b.x0 - 2, b.z0 - 2, b.x1 + 2, b.z1 + 2);
        g.alerts.push({ x: s.centre.x, z: s.centre.z, t: g.time });
        tell(open ? k.opens : k.closes, 'info');
      }
      const warn = s.open && k.warn(g.time);
      if (warn && !s.warned) tell(k.warning, 'warn');
      s.warned = warn;
    }
    if (changed) g.map.version++;
  }

  /** Everyone on ground that just went: out at the nearest open shore, and colder for it. */
  private haulOut(s: Group) {
    const g = this.g;
    for (const p of g.players)
      for (const u of p.units) {
        if (u.dead || u.hidden || u.domain !== 'land' || !s.has(toTile(u.pos.z) * N + toTile(u.pos.x))) continue;
        let spot: { x: number; z: number } | null = null;
        for (let r = 3; r <= 24 && !spot; r += 3) spot = g.landNear(u.pos.x, u.pos.z, r);
        if (spot) u.pos.set(spot.x, g.map.heightAt(spot.x, spot.z), spot.z);
        g.fx.splash(u.pos, 1);
        u.damage(u.maxHp * CHILL, null);
      }
  }
}
