/**
 * Rules-test scenarios: a real headless Game (no AI unless asked), and the few verbs a rules test needs.
 * Spawn things, issue commands the way a player does (`game.apply`, so they pass the command layer), step the
 * fixed sim clock, assert. Every scenario is a pure function of its seed, so a test that passes once passes always.
 *
 *   import { scenario } from './scenario';
 *   const s = scenario({ sides: ['crown', 'horn'] });
 *   const a = s.spawn('melee', 0, s.home(0).x + 20, s.home(0).z);
 *   s.order(0, [a], { type: 'move', x: a.pos.x + 10, z: a.pos.z });
 *   s.until(() => !a.moving, 10);
 *
 * Coordinates are world units (two to a tile: `TILE`); `s.tile(tx, tz)` gives a tile's centre. Each side plays
 * as an online seat would: its own sight decides what its soldiers may fight (GameOptions.online), and nobody's
 * view is special. Run with `npm test` (tools/test/run.mjs).
 */
import { Game, type GameOptions } from '../src/core/Game';
import { NEUTRAL, type BuildingKey, type Faction, type Side, type Team, type UnitKey } from '../src/core/defs';
import { orderCmd, type Command } from '../src/core/Commands';
import { Unit, type Order } from '../src/entities/Unit';
import { Building } from '../src/entities/Building';
import { N, TILE, tc, toTile } from '../src/world/GameMap';
import type { MapId } from '../src/world/maps';
import type { Player } from '../src/core/Player';
import { loadMW } from '../src/pixel/mw';

// the art sheets every model is cut from (a headless game still builds its models)
await loadMW();

export interface ScenarioOptions {
  /** Each seat's people, in seat order (default Lionguard against Tuskborn). */
  sides?: Faction[];
  /** Default the Sundered Vale for two, the Crowned Ring for more. */
  map?: MapId;
  seed?: number;
  /** Where the expansions lie; default 0, the hand-placed layout, so tests don't move when layouts do. */
  layout?: number;
  alliances?: number[];
  /** AI seats by side (null for none). Default: no AI anywhere. */
  ai?: GameOptions['ai'];
  /** Map features to switch off by id (`MapInfo.features`). */
  featuresOff?: string[];
  /** Keep the lair packs, guards and critters (default: they're cleared, so nothing wanders into a test). */
  neutrals?: boolean;
}

export class Scenario {
  readonly game: Game;

  constructor(o: ScenarioOptions = {}) {
    const sides = o.sides ?? ['crown', 'horn'];
    this.game = new Game(host(), {
      faction: sides[0],
      enemyFaction: sides[1],
      sides,
      difficulty: 'normal',
      spectate: false,
      online: true,
      headless: true,
      seed: o.seed ?? 1,
      layout: o.layout ?? 0,
      map: o.map,
      featuresOff: o.featuresOff,
      alliances: o.alliances,
      ai: o.ai ?? sides.map(() => null),
    });
    if (!o.neutrals) this.clearNeutrals();
  }

  player(team: Team): Player {
    return this.game.players[team];
  }

  /** The centre of a side's starting hall. */
  home(team: Team): { x: number; z: number } {
    const hall = this.player(team).buildings.find((b) => b.key === 'hall');
    if (hall) return { x: hall.cx, z: hall.cz };
    const s = this.game.map.starts[team];
    return { x: tc(s.tx) + TILE * 1.5, z: tc(s.tz) + TILE * 1.5 };
  }

  /** A tile's centre, in world units. */
  tile(tx: number, tz: number) {
    return { x: tc(tx), z: tc(tz) };
  }

  /** The centre of the open land tile nearest (x,z): somewhere a unit can stand. */
  land(x: number, z: number): { x: number; z: number } {
    const m = this.game.map,
      tx = toTile(x),
      tz = toTile(z);
    for (let r = 0; r < 40; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          if (m.landFree(tx + dx, tz + dz) && !this.standing(tx + dx, tz + dz)) return this.tile(tx + dx, tz + dz);
        }
    throw new Error(`no open land near ${x},${z}`);
  }

  /**
   * The top-left tile of the nearest `w`×`h`-tile clearing to (x,z): open land (no trees, water or rock), one level, nothing standing
   * on it. For tests that need room (a march, a wall to go round).
   */
  clearing(w: number, h: number, x: number, z: number): { tx: number; tz: number } {
    const m = this.game.map;
    const ok = (tx: number, tz: number) => {
      const lv = m.level[tz * N + tx];
      for (let j = tz; j < tz + h; j++) for (let i = tx; i < tx + w; i++) if (!m.inBounds(i, j) || !m.landFree(i, j) || m.level[j * N + i] !== lv) return false;
      return !this.game.entities.some((e) => !e.removed && e.pos.x >= tx * TILE - 4 && e.pos.x < (tx + w) * TILE + 4 && e.pos.z >= tz * TILE - 4 && e.pos.z < (tz + h) * TILE + 4);
    };
    const cx = toTile(x),
      cz = toTile(z);
    for (let r = 0; r < N; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r && ok(cx + dx, cz + dz)) return { tx: cx + dx, tz: cz + dz };
    throw new Error(`no ${w}x${h} clearing on this map`);
  }

  /** Is a unit standing on this tile? (A scan, not the spatial grid: that is only rebuilt as the sim steps.) */
  private standing(tx: number, tz: number) {
    return this.game.entities.some((e) => e instanceof Unit && !e.removed && toTile(e.pos.x) === tx && toTile(e.pos.z) === tz);
  }

  /** The top-left tile of the nearest spot where `team` may place `key` (Game.canPlace), searching out from (x,z). */
  site(team: Team, key: BuildingKey, x: number, z: number): { tx: number; tz: number } {
    const tx = toTile(x),
      tz = toTile(z);
    for (let r = 0; r < 40; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          if (this.game.canPlace(team, key, tx + dx, tz + dz)) return { tx: tx + dx, tz: tz + dz };
        }
    throw new Error(`nowhere to place a ${key} near ${x},${z}`);
  }

  /** A unit of `team`'s people (the horn's monsters for NEUTRAL), standing on open land nearest (x,z). */
  spawn(key: UnitKey, team: Side, x: number, z: number): Unit {
    const p = this.land(x, z);
    const faction = team === NEUTRAL ? 'horn' : this.player(team).faction;
    return this.game.spawnUnit(key, team, faction, p.x, p.z);
  }

  /** A building of `team`'s with its top-left at (tx,tz): finished unless `built` is false. */
  building(key: BuildingKey, team: Team, tx: number, tz: number, built = true): Building {
    const b = this.game.spawnBuilding(key, team, this.player(team).faction, tx, tz, built);
    if (built) this.game.onBuildingComplete(b);
    return b;
  }

  /** A command from `team`, through the same door a player's goes (the command log included). */
  issue(team: Team, c: Command): string | null {
    return this.game.apply(team, c);
  }

  /** Order these units of `team`'s (`queue`: shift-queued). */
  order(team: Team, units: Unit[], o: Order, queue = false): string | null {
    return this.issue(team, orderCmd(units, o, queue));
  }

  /** Step the sim this many game seconds, in its fixed steps. */
  step(seconds: number) {
    const n = Math.round(seconds / Game.STEP);
    for (let i = 0; i < n; i++) this.game.step();
  }

  /** Step until `done()` holds, at most `seconds`; the game seconds it took. Throws on the time limit. */
  until(done: () => boolean, seconds: number, what = 'condition'): number {
    const t0 = this.game.time;
    const n = Math.round(seconds / Game.STEP);
    for (let i = 0; i < n; i++) {
      if (done()) return this.game.time - t0;
      this.game.step();
    }
    if (done()) return this.game.time - t0;
    throw new Error(`${what} not met within ${seconds} game seconds`);
  }

  /** A side's living units, of one kind if given. */
  units(team: Side, key?: UnitKey): Unit[] {
    return this.game.entities.filter((e): e is Unit => e instanceof Unit && !e.dead && e.team === team && (!key || e.key === key));
  }

  /** A side's standing buildings, of one kind if given. */
  buildings(team: Side, key?: BuildingKey): Building[] {
    return this.game.entities.filter((e): e is Building => e instanceof Building && !e.dead && e.team === team && (!key || e.key === key));
  }

  /** Take every neutral unit (lair packs, guards, critters) off the map, quietly: no deaths, no drops. */
  clearNeutrals() {
    // (the next step drops them from the game, as it drops anything removed)
    for (const e of this.game.entities) if (e instanceof Unit && e.team === NEUTRAL) e.dispose();
  }

  /** Done: free what the game holds. */
  dispose() {
    this.game.dispose();
  }
}

/** A scenario, built and ready: see the module comment. */
export function scenario(o: ScenarioOptions = {}): Scenario {
  return new Scenario(o);
}

/** Somewhere for a game's (headless) renderer to hang its canvas: for tests that build a Game themselves. */
export function host(): HTMLElement {
  return document.createElement('div');
}

export { N, TILE, tc, toTile };
