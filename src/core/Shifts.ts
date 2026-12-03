/**
 * Ground that comes and goes on a schedule, a map twist (docs/MAPS.md). Each map lists groups of tiles
 * (`map.shifts`, from its generator), and each group's kind says when its tiles can be walked:
 *
 * - `mere`, the Winterfold's Hoarmere: open water by day, ice from nightfall until full light.
 * - `tide`, the Drowned March's fords: wadeable at low water, drowned for a minute at high water.
 * - `truce`, the Tithefields' Tithe Wall: rock across the middle until the harvest is in, then rubble for good.
 * - `sluice`, the Wheelfen's causeways: the wheel at the heart drains one diagonal and floods the other at each bell.
 * - `slide`, the Sherds' stairs: each canyon's stair is shut by rockfall in turn.
 * - `thin`, the Long Ice's river: frozen and walkable, until a crowd stands on one stretch; then it cracks, breaks
 *   (`THIN`) and freezes again a while later. The crowd, not the clock, decides; everything else is the clock's.
 *
 * A group's `phase` sets it apart from its kind's other groups (which causeway, which stair). A wall or a stair
 * shuts as rock (`shut`), the rest as water.
 *
 * A warning goes out ahead of each closing; when the ground goes, anyone still on it is hauled out at the nearest
 * shore, a third of their health lighter. Everything follows the clock alone, so every machine changes on one step.
 */
import type { Game } from './Game';
import { Ground, N, tc, toTile } from '../world/GameMap';
import { phaseAt } from './Weather';
import { count, defineUsage } from './usage';

/** A closing takes this share of each soaked unit's full health. */
const CHILL = 1 / 3;

export type ShiftKind = 'mere' | 'tide' | 'truce' | 'sluice' | 'slide' | 'thin';

/** The tide's round: low water for most of it, high water for the last `TIDE.high` seconds. */
export const TIDE = { cycle: 240, high: 50, warn: 25 };
/** The harvest is in at `ends` seconds; the warning goes out a minute before. */
export const TRUCE = { ends: 420, warn: 60 };
/** The wheel: both causeways flooded until `first`, then one drained for each `bell` in turn. */
export const SLUICE = { first: 300, bell: 180, warn: 20 };
/** Thin ice: more than `crowd` soldiers on one stretch cracks it, it breaks `warn` seconds later, and freezes again after `refreeze`. */
const THIN = { crowd: 12, warn: 4, refreeze: 90 };
/** The stairs: all open until `first`, then each shut for a `turn` in turn (three of them). */
export const SLIDE = { first: 300, turn: 240, warn: 20 };

interface Kind {
  /** The ground it can be walked as, and (rock for a wall, else water) the ground it shuts as. */
  walk: Ground;
  shut?: Ground;
  open(t: number, phase: number): boolean;
  /** A warning ahead of its closing (`warning`), and, if it may open later, ahead of its opening (`herald`). */
  warn(t: number, phase: number): boolean;
  herald?(t: number, phase: number): boolean;
  opens: string;
  closes: string;
  warning: string;
  heralding?: string;
}
const slideShut = (t: number, phase: number) => t >= SLIDE.first && Math.floor((t - SLIDE.first) / SLIDE.turn) % 3 === phase;
const sluiceOpen = (t: number, phase: number) => t >= SLUICE.first && Math.floor((t - SLUICE.first) / SLUICE.bell) % 2 === phase;

const KINDS: Record<ShiftKind, Kind> = {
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
  truce: {
    walk: Ground.Dirt,
    shut: Ground.Rock,
    open: (t) => t >= TRUCE.ends,
    warn: () => false,
    herald: (t) => t >= TRUCE.ends - TRUCE.warn,
    opens: 'The harvest is in: the Tithe Wall comes down, and the Peace with it',
    closes: '',
    warning: '',
    heralding: 'The last carts are in from the fields: the Harvest Peace ends in a minute',
  },
  sluice: {
    walk: Ground.Ford,
    open: sluiceOpen,
    warn: (t, phase) => sluiceOpen(t + SLUICE.warn, phase) !== sluiceOpen(t, phase),
    opens: 'The wheel turns: a causeway drains',
    closes: 'The wheel turns: a causeway floods',
    warning: `The wheel creaks: it turns in ${SLUICE.warn} seconds`,
  },
  thin: {
    walk: Ground.Ice,
    // (the crowd decides: see Shifts.thin)
    open: () => true,
    warn: () => false,
    opens: 'The river freezes over again',
    closes: 'The ice breaks under the army',
    warning: `The ice is cracking under the army: it breaks in ${THIN.warn} seconds`,
  },
  slide: {
    walk: Ground.Dirt,
    shut: Ground.Rock,
    open: (t, phase) => !slideShut(t, phase),
    warn: (t, phase) => slideShut(t + SLIDE.warn, phase),
    opens: 'The rockfall is cleared: a stair is open again',
    closes: 'A stair comes down in a rockfall',
    warning: `Stones are falling on a stair: it shuts in ${SLIDE.warn} seconds`,
  },
};

class Group {
  open: boolean;
  warned = false;
  /** Thin ice: when it breaks under a crowd (0: not cracking), and when it freezes again. */
  breakAt = 0;
  freezeAt = 0;
  /** Each tile's ground when it can't be walked (open water or its shallow rim), in `tiles` order. */
  private wet: Uint8Array;
  private on: Uint8Array;
  readonly box = { x0: N, z0: N, x1: 0, z1: 0 };
  readonly centre: { x: number; z: number };

  constructor(
    readonly kind: ShiftKind,
    readonly tiles: number[],
    readonly phase: number,
    g: Game,
  ) {
    const k = KINDS[kind];
    this.on = new Uint8Array(N * N);
    this.wet = Uint8Array.from(tiles, (i) => (g.map.ground[i] === k.walk ? (k.shut ?? Ground.Water) : g.map.ground[i]));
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
    // at once, not at the end of the tick: a unit hauled out (and a worker it sends running) paths over the ground as it is
    g.map.version++;
  }
}

/**
 * Unit-seconds a side's soldiers stand on open ground of a twist's kind: the AI has to use a map's twist, and the
 * tools fail one it ignores (src/core/usage.ts, tools/ai-report.mjs).
 */
const CROSSED: Partial<Record<ShiftKind, string>> = {
  mere: defineUsage({ id: 'mere.crossed', about: "unit-seconds a side's soldiers stand on the frozen mere", maps: ['winter'], feature: 'mere', after: 12, min: 50, scenario: 'winter' }),
  tide: defineUsage({ id: 'tide.forded', about: "unit-seconds a side's soldiers stand in the tide's fords at low water", maps: ['march'], feature: 'tide', after: 12, min: 200 }),
  thin: defineUsage({ id: 'thin.crossed', about: "unit-seconds a side's soldiers stand on the frozen river", maps: ['longice'], feature: 'thin', after: 12, min: 400 }),
};

export class Shifts {
  readonly groups: Group[];

  constructor(private g: Game) {
    this.groups = g.map.shifts.map((s) => new Group(s.kind, s.tiles, s.phase ?? 0, g));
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
      const open = s.kind === 'thin' ? this.thin(s, () => tell(k.warning, 'warn')) : k.open(g.time, s.phase);
      if (open !== s.open) {
        s.set(g, open);
        if (!open) this.haulOut(s);
        changed = true;
        const b = s.box;
        g.terrain.repaintSoon(b.x0 - 2, b.z0 - 2, b.x1 + 2, b.z1 + 2);
        g.alerts.push({ x: s.centre.x, z: s.centre.z, t: g.time });
        tell(open ? k.opens : k.closes, 'info');
      }
      const warn = s.open ? k.warn(g.time, s.phase) : !!k.herald?.(g.time, s.phase);
      if (warn && !s.warned) tell(s.open ? k.warning : k.heralding!, 'warn');
      s.warned = warn;
    }
    this.countCrossings();
    if (changed) {
      // ground that joins or parts the land (a stair shut, a ford drowned, a mere thawed): what a unit can reach
      // on foot (landReachable: workers, the AI) follows the ground as it is now
      g.map.relink();
    }
  }

  /** Whether a stretch of thin ice holds this second: it cracks under a crowd, breaks, and freezes again. */
  private thin(s: Group, warn: () => void): boolean {
    const g = this.g;
    if (!s.open) return g.time >= s.freezeAt;
    if (s.breakAt) {
      if (g.time < s.breakAt) return true;
      s.breakAt = 0;
      s.freezeAt = g.time + THIN.refreeze;
      return false;
    }
    let n = 0;
    for (const p of g.players)
      for (const u of p.units) if (!u.dead && !u.hidden && u.domain === 'land' && s.has(toTile(u.pos.z) * N + toTile(u.pos.x))) n++;
    if (n > THIN.crowd) {
      s.breakAt = g.time + THIN.warn;
      warn();
    }
    return true;
  }

  private countCrossings() {
    const open = this.groups.filter((s) => s.open && CROSSED[s.kind]);
    if (!open.length) return;
    const g = this.g;
    for (const p of g.players)
      for (const u of p.units) {
        if (u.dead || u.hidden || u.isWorker || u.domain !== 'land') continue;
        const tile = toTile(u.pos.z) * N + toTile(u.pos.x);
        const s = open.find((x) => x.has(tile));
        if (s) count(g, p.team, CROSSED[s.kind]!);
      }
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
