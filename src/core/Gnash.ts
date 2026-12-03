/**
 * The Brotherhood of the Gnash (`horn`; docs/factions/tuskborn.md, "The redesign"), a Command & Conquer homage:
 *
 * - **Bitterium.** A Drudge seeds a Bitter Blossom (their `mineworks`) on a vein. The vein's gold pours out as crystal on
 *   the tiles around it, a ring at a time, worth a quarter again what the vein held; a dry blossom still regrows a trickle.
 *   Infantry standing in it are hurt. The field is sim state: a per-tile amount, filled from each blossom's own list of
 *   tiles and emptied by the Hogvester standing on one, never by a scan of the map.
 * - **Hogvesters** fill at a field and haul the load to a Bitterium Refinery (each Refinery comes with one).
 * - **The Construction Yurt's sidebar.** Buildings are bought at the seat, one at a time, and placed whole within a few
 *   tiles of another Gnash building. A finished `hall` rolls out as a Mobile Construction Yak (Companies.ts packs and unpacks it).
 * - **Power.** Seats and Power Drums make it; the Coil, the Obelisk and the Raven Tower draw it. Short, the defences fall
 *   silent and every queue (the sidebar's too) runs at half speed.
 * - **Capture**, the **Prophet Ruk** coming back, and the **Stealth Boar**.
 */
import { Vec3 } from './vec';
import { BUILD_MENU, BUILDING_NAMES, buildingDef, isSeat, NEUTRAL, type BuildingKey, type Cost, type Team } from './defs';
import type { Game } from './Game';
import type { Command } from './Commands';
import type { Player } from './Player';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import { N, TILE, tc, toTile } from '../world/GameMap';
import { dhypot } from './dmath';
import { count, defineUsage } from './usage';
import { seizable } from './Companies';

/** What the AI gate checks the Gnash AI uses (src/core/usage.ts). */
const USE = {
  seeded: defineUsage({ id: 'blossoms.seeded', about: 'Bitter Blossoms seeded on veins', people: 'horn', min: 1, after: 12 }),
  hauled: defineUsage({ id: 'bitterium.hauled', about: 'Hogvester loads brought to a Refinery', people: 'horn', min: 20, after: 12 }),
  placed: defineUsage({ id: 'sidebar.placed', about: 'buildings put down from the Yurt\'s sidebar', people: 'horn', min: 4, after: 12 }),
  captured: defineUsage({ id: 'drudge.captured', about: 'foe buildings taken by a Drudge', people: 'horn', min: 0 }),
  ruk: defineUsage({ id: 'ruk.returned', about: 'times the Prophet Ruk walked back', people: 'horn', min: 0 }),
};

/** The numbers, in one place for the balance passes. */
export const GNASH = {
  /** A field: rings beyond the blossom's footprint, crystal a tile holds, gold a second the blossom pours, and what it is worth. */
  field: { reach: 4, cap: 300, pour: 24, worth: 1.25, regrow: 2, creep: 6, every: 2, head: 1200 },
  /** Infantry in crystal lose this a second (the Gnash's own `own`, none after Bitter Blood). */
  burn: { foe: 3, own: 1, every: 0.5 },
  /** A Hogvester's load and how fast it fills. */
  hog: { load: 300, rate: 30 },
  /** Power made and drawn. */
  power: { seat: 6, drum: 10, draw: { guardtower: 8, cannontower: 6, keep: 4, castle: 4 } as Partial<Record<BuildingKey, number>> },
  /** Production speed while short of power. */
  short: 0.5,
  /** A sidebar building goes down within this many tiles of another Gnash building. */
  reach: 6,
  /** A Drudge captures a foe building below this share of its health. */
  capture: 0.5,
  /** The Prophet comes back this long after she falls (s). */
  back: 90,
};

/** A sidebar item: bought, building, then waiting to be placed. */
export interface Slot {
  key: BuildingKey;
  progress: number;
  cost: Cost;
}

interface Field {
  b: Building;
  /** The field's tiles, inner ring first; `ring[i]` is each one's ring. */
  tiles: number[];
  ring: number[];
  /** Rings open so far (the creep). */
  open: number;
  creepT: number;
  dry: boolean;
}

interface Haul {
  load: number;
  tile: number;
  home: boolean;
  scan: number;
  repath: number;
  /** Walks begun toward this tile without reaching it, and the last tile given up on as out of reach. */
  tries: number;
  skip: number;
}

/** A stopped Hogvester's path (shared: a round allocates nothing). */
const STILL: Unit['path'] = Object.freeze([]);

const tmp = new Vec3();
const isInfantry = (u: Unit) => u.domain === 'land' && u.def.radius <= 0.5 && u.key !== 'critter' && !u.def.hero;

export class Gnash {
  /** Crystal on each tile, in gold. */
  readonly crystal = new Float64Array(N * N);
  /** Any Gnash side in the match: everything here is skipped when not. */
  readonly active: boolean;
  /** Bumped whenever a tile fills from nothing or empties (the overlay redraws). */
  version = 0;
  /** Each side's power: made and drawn. */
  readonly power: { made: number; used: number }[];
  /** Each side's sidebar. */
  readonly slot: (Slot | null)[];
  /** When each side's Prophet fell (-1: standing, or never raised). */
  private rukFell: number[];
  /** Gold hauled in over the last stretch, and its rate (for the income shown and the AI). */
  private hauled: number[];
  private haulRate: number[];
  private haulT = 0;
  private fields: Field[] = [];
  private hauls = new WeakMap<Unit, Haul>();
  private pourT = 0;
  private burnT = 0;
  private powerT = 0;

  constructor(private game: Game) {
    this.active = game.players.some((p) => p.faction === 'horn');
    this.power = game.players.map(() => ({ made: 0, used: 0 }));
    this.slot = game.players.map(() => null);
    this.rukFell = game.players.map(() => -1);
    this.hauled = game.players.map(() => 0);
    this.haulRate = game.players.map(() => 0);
  }

  // ---------------------------------------------------------------------------
  // Bitterium

  /** A blossom stands: its field's tiles, inner ring first (a rounded square, as the rime spreads). */
  private seed(b: Building) {
    const m = this.game.map,
      R = GNASH.field.reach,
      s = b.size;
    const tiles: number[] = [],
      ring: number[] = [];
    for (let r = 1; r <= R; r++)
      for (let z = b.tz - r; z < b.tz + s + r; z++)
        for (let x = b.tx - r; x < b.tx + s + r; x++) {
          if (!m.isLandTile(x, z)) continue;
          const dx = x < b.tx ? b.tx - x : x >= b.tx + s ? x - (b.tx + s - 1) : 0;
          const dz = z < b.tz ? b.tz - z : z >= b.tz + s ? z - (b.tz + s - 1) : 0;
          const d2 = dx * dx + dz * dz;
          if (d2 <= r * r + r && d2 > (r - 1) * (r - 1) + (r - 1)) {
            tiles.push(z * N + x);
            ring.push(r);
          }
        }
    this.fields.push({ b, tiles, ring, open: 1, creepT: GNASH.field.creep, dry: b.gold <= 0 });
  }

  /** Pour `gold` worth of crystal into the field's open rings, inner tiles first; returns what went down. */
  private pour(f: Field, gold: number) {
    const m = this.game.map,
      cap = GNASH.field.cap;
    let left = gold;
    for (let i = 0; i < f.tiles.length && left > 0; i++) {
      if (f.ring[i] > f.open) break;
      const t = f.tiles[i];
      // crystal grows over open ground and roads, never under a building or a tree
      if (m.occupied[t] || m.trees[t]) continue;
      const room = cap - this.crystal[t];
      if (room <= 0) continue;
      const put = Math.min(room, left);
      if (this.crystal[t] === 0) this.version++;
      this.crystal[t] += put;
      left -= put;
    }
    return gold - left;
  }

  private tickFields(step: number) {
    const F = GNASH.field;
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const f = this.fields[i];
      // a burnt blossom leaves its crystal on the ground, and grows no more
      if (f.b.dead || f.b.removed) {
        this.fields.splice(i, 1);
        continue;
      }
      f.creepT -= step;
      if (f.creepT <= 0 && f.open < F.reach) {
        f.open++;
        f.creepT = F.creep;
      }
      if (f.b.gold > 0) {
        const want = Math.min(F.pour * step, f.b.gold);
        f.b.gold -= this.pour(f, want * F.worth) / F.worth;
        if (f.b.gold <= 1e-6) {
          f.b.gold = 0;
          if (!f.dry) this.game.notify(f.b.team as Team, 'A Bitter Blossom has drunk its vein dry: it regrows slowly now', 'warn');
          f.dry = true;
        }
      } else this.pour(f, F.regrow * step);
    }
  }

  /** Infantry standing in crystal are hurt; the Gnash's own less, and not at all once they have Bitter Blood. */
  private burn(step: number) {
    const g = this.game,
      B = GNASH.burn;
    for (const p of g.players) {
      const rate = p.faction === 'horn' ? (p.researched.has('bitterblood') ? 0 : B.own) : B.foe;
      if (!rate) continue;
      for (const u of p.units) {
        if (u.dead || u.hidden || !isInfantry(u)) continue;
        if (this.crystal[toTile(u.pos.z) * N + toTile(u.pos.x)] > 0) u.damage(rate * step, null);
      }
    }
  }

  /** How much crystal lies on the tile under (x,z), for the HUD. */
  at(x: number, z: number) {
    return this.crystal[toTile(z) * N + toTile(x)];
  }

  // ---------------------------------------------------------------------------
  // Hogvesters

  /** The nearest tile with crystal on it, from any field. */
  private nearestCrystal(u: Unit, skip: number) {
    const map = this.game.map;
    let best = -1,
      bd = Infinity;
    for (const f of this.fields)
      for (const t of f.tiles) {
        if (this.crystal[t] <= 0 || t === skip || !map.landFree(t % N, (t / N) | 0)) continue;
        const d = dhypot(tc(t % N) - u.pos.x, tc((t / N) | 0) - u.pos.z);
        if (d < bd) {
          bd = d;
          best = t;
        }
      }
    return best;
  }

  private refineryFor(u: Unit): Building | null {
    let best: Building | null = null,
      bd = Infinity;
    for (const b of this.game.players[u.team as Team].buildings) {
      if (b.dead || !b.built || b.key !== 'refinery' || b.faction !== 'horn') continue;
      const d = b.distTo(u.pos.x, u.pos.z);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  /** Does this blossom's field still hold crystal? */
  holds(b: Building) {
    const f = this.fields.find((x) => x.b === b);
    return !!f && f.tiles.some((i) => this.crystal[i] > 0);
  }

  /** How much a Hogvester carries, for the HUD. */
  load(u: Unit) {
    return this.hauls.get(u)?.load ?? 0;
  }

  /** A Hogvester's round (its `draw` order): fill at a field, haul it to a Refinery, go again. */
  harvest(u: Unit, dt: number) {
    const g = this.game;
    let s = this.hauls.get(u);
    if (!s) this.hauls.set(u, (s = { load: 0, tile: -1, home: false, scan: 0, repath: 0, tries: 0, skip: -1 }));
    if (s.home) {
      const r = this.refineryFor(u);
      if (!r) return;
      if (r.distTo(u.pos.x, u.pos.z) > r.size * TILE * 0.5 + u.radius + 1.2) {
        s.repath -= dt;
        if (u.moving && s.repath > 0) return;
        s.repath = 2;
        u.goTo(r.cx, r.cz, (tx, tz) => r.adjacentTile(tx, tz, 1) && g.map.landFree(tx, tz));
        return;
      }
      u.path = STILL;
      const p = g.players[u.team as Team];
      const amt = s.load * p.harvestBonus;
      p.gold += amt;
      p.stats.gold += amt;
      this.hauled[p.team] += amt;
      if (u.team === g.localTeam && amt >= 1) {
        u.aimPoint(tmp);
        g.fx.floatText(tmp.setY(tmp.y + 1.2), `+${Math.round(amt)}`, '#9be05a');
      }
      if (s.load > 0) count(g, p.team, USE.hauled);
      s.load = 0;
      s.home = false;
      return;
    }
    if (s.tile < 0 || this.crystal[s.tile] <= 0) {
      s.tile = -1;
      s.scan -= dt;
      if (s.scan > 0) return;
      s.scan = 1;
      s.tile = this.nearestCrystal(u, s.skip);
      s.tries = 0;
      // nothing to fill at: haul home what it has, or wait
      if (s.tile < 0) {
        if (s.load > 0) s.home = true;
        return;
      }
      s.repath = 0;
    }
    const x = tc(s.tile % N),
      z = tc((s.tile / N) | 0);
    if (dhypot(x - u.pos.x, z - u.pos.z) > TILE * 0.7) {
      s.repath -= dt;
      if (u.moving && s.repath > 0) return;
      s.repath = 2;
      // a tile it can't get to (a building put down by it, a crowd): try another
      if (++s.tries > 4) {
        s.skip = s.tile;
        s.tile = -1;
        return;
      }
      u.goTo(x, z);
      return;
    }
    u.path = STILL;
    s.tries = 0;
    u.anim.work = (g.time % 0.8) / 0.8;
    const take = Math.min(GNASH.hog.rate * dt, GNASH.hog.load - s.load, this.crystal[s.tile]);
    this.crystal[s.tile] -= take;
    if (this.crystal[s.tile] <= 1e-6) {
      this.crystal[s.tile] = 0;
      this.version++;
      s.tile = -1;
      s.scan = 0;
    }
    s.load += take;
    if (s.load >= GNASH.hog.load - 1e-6) {
      u.anim.work = -1;
      s.home = true;
      s.repath = 0;
    }
  }

  /** Gold a second the side's Hogvesters have been bringing in lately. */
  haul(team: Team) {
    return this.haulRate[team];
  }

  // ---------------------------------------------------------------------------
  // Power

  private tickPower() {
    const g = this.game,
      P = GNASH.power;
    for (const p of g.players) {
      if (p.faction !== 'horn') continue;
      let made = 0,
        used = 0;
      for (const b of p.buildings) {
        if (b.dead || !b.built || b.faction !== 'horn') continue;
        if (isSeat(b.key)) made += P.seat;
        if (b.key === 'farm') made += P.drum;
        used += P.draw[b.key] ?? 0;
      }
      const was = this.power[p.team];
      if (used > made && was.used <= was.made) g.notify(p.team, 'Low power: the defences are silent and work runs at half speed', 'warn');
      was.made = made;
      was.used = used;
    }
  }

  /** Short of power. */
  short(team: Team) {
    const p = this.power[team];
    return !!p && p.used > p.made;
  }

  /** How fast a Gnash building's queue runs (half when short of power). */
  rate(b: Building) {
    return b.faction === 'horn' && b.team !== NEUTRAL && this.short(b.team as Team) ? GNASH.short : 1;
  }

  /** A Gnash defence falls silent when its side is short of power. */
  silent(b: Building) {
    return b.faction === 'horn' && b.team !== NEUTRAL && (GNASH.power.draw[b.key] ?? 0) > 0 && this.short(b.team as Team);
  }

  // ---------------------------------------------------------------------------
  // The sidebar

  /** The side's standing seat (the sidebar builds while one stands). */
  seat(team: Team) {
    return this.game.players[team].buildings.find((b) => !b.dead && b.built && isSeat(b.key) && b.packAt < 0) ?? null;
  }

  /** Why `buy` would refuse, or null. */
  buyError(team: Team, key: BuildingKey): string | null {
    const p = this.game.players[team];
    if (p.faction !== 'horn') return 'Only the Gnash build from a Yurt';
    const m = BUILD_MENU.horn;
    if (key === 'mineworks' || (!m.basic.includes(key) && !m.advanced.includes(key))) return 'Not on the sidebar';
    if (this.slot[team]) return 'The Yurt is busy';
    if (!this.seat(team)) return 'No Construction Yurt stands';
    const d = buildingDef('horn', key);
    if (!p.meets(d.requires)) return 'Requirements not met';
    const lack = p.lacking(d.cost);
    if (lack) return `Not enough ${lack === 'oil' ? 'aether' : lack}`;
    return null;
  }

  /** Start a building at the seat (the `yurt` command), or cancel what's there for a refund (no key). */
  buy(team: Team, key?: BuildingKey): string | null {
    const p = this.game.players[team];
    if (!key) {
      const s = this.slot[team];
      if (s) p.refund(s.cost);
      this.slot[team] = null;
      return null;
    }
    const err = this.buyError(team, key);
    if (err) return err;
    const cost = buildingDef('horn', key).cost;
    p.spend(cost);
    this.slot[team] = { key, progress: 0, cost };
    return null;
  }

  /** The sidebar's finished building, waiting to be placed. */
  ready(team: Team): BuildingKey | null {
    const s = this.slot[team];
    return s && s.progress >= 1 ? s.key : null;
  }

  /** Is (tx,tz) within reach of another of the side's buildings? Buildings on a site (a well on stones) go anywhere. */
  inReach(team: Team, key: BuildingKey, tx: number, tz: number) {
    const d = buildingDef('horn', key);
    if (d.placement === 'ley' || d.placement === 'mine') return true;
    for (const b of this.game.players[team].buildings) {
      // (a claimed village or ruin is held, not raised: it carries no one's reach)
      if (b.dead || !b.built || b.key === 'wall' || b.def.capturable) continue;
      const gx = Math.max(b.tx - (tx + d.size), tx - (b.tx + b.size), 0);
      const gz = Math.max(b.tz - (tz + d.size), tz - (b.tz + b.size), 0);
      if (Math.max(gx, gz) <= GNASH.reach) return true;
    }
    return false;
  }

  /** Why `place` would refuse, or null. */
  placeError(team: Team, tx: number, tz: number): string | null {
    const key = this.ready(team);
    if (!key) return 'Nothing is ready to place';
    if (!this.game.canPlace(team, key, tx, tz)) return 'Cannot build there';
    if (!this.inReach(team, key, tx, tz)) return `Too far: within ${GNASH.reach} tiles of another of your buildings`;
    return null;
  }

  /** Put the sidebar's finished building down whole (the `place` command). */
  place(team: Team, tx: number, tz: number): string | null {
    const err = this.placeError(team, tx, tz);
    if (err) return err;
    const key = this.slot[team]!.key;
    this.slot[team] = null;
    const b = this.game.startConstruction(key, team, tx, tz);
    b.progress = 1;
    b.finish();
    b.hp = b.maxHp;
    count(this.game, team, USE.placed);
    return null;
  }

  private tickSidebar(dt: number) {
    const g = this.game;
    for (const p of g.players) {
      const s = this.slot[p.team];
      if (!s || s.progress >= 1 || !this.seat(p.team)) continue;
      s.progress = Math.min(1, s.progress + (dt / buildingDef('horn', s.key).time) * (this.short(p.team) ? GNASH.short : 1));
      if (s.progress < 1) continue;
      // a new seat rolls out of the Yurt as a Mobile Construction Yak
      if (s.key === 'hall') {
        const seat = this.seat(p.team)!;
        const spot = g.freeTileNear(seat, 'land', seat.pos);
        if (!spot) {
          s.progress = 0.99;
          continue;
        }
        this.slot[p.team] = null;
        g.companies.wagon(seat.team as Team, 'horn', 'hall', spot.x, spot.z);
        g.notify(p.team, 'A Mobile Construction Yak rolls out', 'good');
      } else g.notify(p.team, `${BUILDING_NAMES.horn[s.key]} ready to place`, 'good');
      if (p.team === g.localTeam) g.sound.play('ready');
    }
  }

  // ---------------------------------------------------------------------------
  // Capture, the Prophet, the Stealth Boar

  /** Can this Drudge take that building? */
  canCapture(u: Unit, b: Entity) {
    const g = this.game;
    return u.faction === 'horn' && u.isWorker && b instanceof Building && !b.dead && seizable(b) && b.team !== NEUTRAL && !g.allied(b.team, u.team) && b.key !== 'wall' && b.hp < b.maxHp * GNASH.capture;
  }

  /** A Drudge beside a foe building walks in: the building is the Brotherhood's, and the Drudge is spent. */
  capture(u: Unit, b: Building) {
    const g = this.game;
    if (!this.canCapture(u, b)) return u.idle();
    g.companies.seize(b, u.team as Team, 'by a Drudge');
    count(g, u.team, USE.captured);
    u.hp = 0;
    u.dead = true;
    u.setSelected(false);
    g.deselect(u);
    u.dispose();
  }

  /** The Prophet can't be trained while she is on her way back. */
  rukPending(team: Team) {
    return this.rukFell[team] >= 0;
  }

  private tickRuk() {
    const g = this.game;
    for (const p of g.players) {
      const t = this.rukFell[p.team];
      if (t < 0 || g.time - t < GNASH.back) continue;
      const seat = this.seat(p.team);
      const spot = seat && g.freeTileNear(seat, 'land', seat.pos);
      if (!spot) continue;
      this.rukFell[p.team] = -1;
      const u = g.spawnUnit('oldtusk', p.team, p.faction, spot.x, spot.z);
      g.notify(p.team, `${u.name} is back. She disputes the whole thing`, 'good');
      count(g, p.team, USE.ruk);
    }
  }

  /** Something fell: the Prophet starts her walk back. */
  onDeath(e: Entity) {
    if (e instanceof Unit && e.key === 'oldtusk' && e.faction === 'horn' && e.team !== NEUTRAL) this.rukFell[e.team] = this.game.time;
  }

  /** A building stood: a blossom starts its field, and a Refinery comes with its Hogvester. */
  onBuilt(b: Building) {
    if (b.faction !== 'horn' || b.team === NEUTRAL) return;
    if (b.key === 'mineworks') {
      this.seed(b);
      count(this.game, b.team, USE.seeded);
    }
    if (b.key === 'refinery') {
      const spot = this.game.freeTileNear(b, 'land', b.pos);
      if (spot) this.game.spawnUnit('hogvester', b.team, 'horn', spot.x, spot.z).command({ type: 'haul' });
    }
  }

  /** The running start: the home vein's blossom already in bloom, and a Refinery beside it. */
  start(hall: Building, blossom: Building) {
    const g = this.game;
    const f = this.fields.find((x) => x.b === blossom);
    if (f) {
      f.open = 2;
      blossom.gold -= this.pour(f, GNASH.field.head * GNASH.field.worth) / GNASH.field.worth;
    }
    const spot = this.spotNear(hall.team as Team, 'refinery', (blossom.cx + hall.cx) / 2, (blossom.cz + hall.cz) / 2, 8);
    if (!spot) return;
    const r = g.startConstruction('refinery', hall.team as Team, spot[0], spot[1]);
    r.progress = 1;
    r.finish();
    r.hp = r.maxHp;
  }

  /** The nearest place within `r` tiles of (x,z) where the side may put this building down from the sidebar. */
  spotNear(team: Team, key: BuildingKey, x: number, z: number, r: number): [number, number] | null {
    const s = buildingDef('horn', key).size;
    const cx = toTile(x) - (s >> 1),
      cz = toTile(z) - (s >> 1);
    for (let d = 0; d <= r; d++)
      for (let dz = -d; dz <= d; dz++)
        for (let dx = -d; dx <= d; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== d) continue;
          const tx = cx + dx,
            tz = cz + dz;
          if (this.game.canPlace(team, key, tx, tz) && this.inReach(team, key, tx, tz) && !this.onField(tx, tz, s)) return [tx, tz];
        }
    return null;
  }

  /** Would a building there sit on crystal (better left for the Hogvesters)? */
  private onField(tx: number, tz: number, s: number) {
    for (let z = tz; z < tz + s; z++) for (let x = tx; x < tx + s; x++) if (this.crystal[z * N + x] > 0) return true;
    return false;
  }

  // ---------------------------------------------------------------------------
  // The tick

  tick(dt: number) {
    if (!this.active) return;
    const g = this.game;
    this.tickSidebar(dt);
    this.powerT -= dt;
    if (this.powerT <= 0) {
      this.powerT += 0.5;
      this.tickPower();
    }
    this.pourT -= dt;
    if (this.pourT <= 0) {
      this.pourT += GNASH.field.every;
      this.tickFields(GNASH.field.every);
    }
    this.burnT -= dt;
    if (this.burnT <= 0) {
      this.burnT += GNASH.burn.every;
      this.burn(GNASH.burn.every);
    }
    this.haulT += dt;
    if (this.haulT >= 10) {
      for (const p of g.players) {
        this.haulRate[p.team] = this.hauled[p.team] / this.haulT;
        this.hauled[p.team] = 0;
      }
      this.haulT = 0;
    }
    this.tickRuk();
  }

  /** Everything here the lockstep must agree on. */
  hash() {
    if (!this.active) return 0;
    let h = 0x811c9dc5;
    const mix = (v: number) => (h = Math.imul(h ^ (v | 0), 0x01000193));
    let total = 0;
    for (const f of this.fields) {
      mix(f.b.id);
      mix(f.open);
      for (const t of f.tiles) total += this.crystal[t];
    }
    mix(Math.round(total * 64));
    for (let i = 0; i < this.slot.length; i++) {
      const s = this.slot[i];
      if (s) for (let c = 0; c < s.key.length; c++) mix(s.key.charCodeAt(c));
      mix(s ? Math.round(s.progress * 1e6) : -1);
      mix(this.power[i].made * 1000 + this.power[i].used);
      mix(this.rukFell[i] < 0 ? -1 : Math.round(this.rukFell[i] * 30));
    }
    return h >>> 0;
  }
}

/** The Stealth Boar: a Gnash Tusk Rider, once the Altar has taught it, is unseen until it strikes. */
export function boarHidden(u: Unit) {
  return u.faction === 'horn' && u.key === 'cavalry' && u.team !== NEUTRAL && u.domain === 'land' && u.game.players[u.team as Team].researched.has('paladin');
}

/** Can this side's seat pack into a Mobile Construction Yak? */
export const yurt = (b: Building) => b.faction === 'horn' && b.team !== NEUTRAL && isSeat(b.key);

/** When each AI side's sidebar item came ready (the AI's own bookkeeping). */
const readySince = new WeakMap<Player, number>();

/** An own Yak, not yet unpacking (the AI's). */
const yakOf = (g: Game, p: Player) => p.units.find((u) => !u.dead && u.key === 'camp' && g.companies.cargo(u) === 'hall' && u.order.type === 'idle') ?? null;

/**
 * The AI's road to the sidebar (src/ai/Economy.ts assignBuilder): buy `key` when the Yurt is free, and put it down
 * at `spot` (or the nearest place in reach) once it's ready; a new seat is a Yak sent to unpack there. Returns
 * whether the build is under way.
 */
export function gnashBuild(g: Game, p: Player, key: BuildingKey, spot: [number, number]): boolean {
  const gn = g.gnash;
  // the shared plans ask for a watchtower; the Gnash's is the Coil
  if (key === 'tower') key = 'cannontower';
  if (key === 'hall') {
    const yak = yakOf(g, p);
    if (yak) return !g.apply(p.team, { k: 'unpack', u: [yak.id], tx: spot[0], tz: spot[1] });
    if (p.units.some((u) => !u.dead && u.key === 'camp')) return true;
  }
  const ready = gn.ready(p.team);
  if (ready === key) {
    const d = buildingDef('horn', key);
    const at = gn.placeError(p.team, spot[0], spot[1]) ? gn.spotNear(p.team, key, tc(spot[0]) + (d.size * TILE) / 2, tc(spot[1]) + (d.size * TILE) / 2, 10) : spot;
    return !!at && !gn.place(p.team, at[0], at[1]);
  }
  // already building at the Yurt: under way (the cost was paid when it was bought), so the plan doesn't ask again
  const slot = gn.slot[p.team];
  if (ready || slot) return !ready && slot?.key === key;
  return !gn.buy(p.team, key);
}

/**
 * What a Gnash AI sees to beyond the shared plan (src/ai/HornAI.ts): a Refinery by every blossom, two Hogvesters
 * to each, Power Drums ahead of the draw, whatever the Yurt has ready put down, and Drudges sent to take broken
 * foe buildings near home.
 */
export function gnashThink(g: Game, p: Player, canSpend: (c: Cost) => boolean) {
  const gn = g.gnash,
    team = p.team;
  const seat = gn.seat(team);
  if (!seat) return;
  let refineries = 0,
    hogs = 0;
  const lonely: Building[] = [];
  for (const b of p.buildings) {
    if (b.dead || !b.built) continue;
    if (b.key === 'refinery') {
      refineries++;
      hogs += b.queue.filter((q) => q.key === 'hogvester').length;
    } else if (b.key === 'mineworks' && (b.gold > 0 || gn.holds(b)) && !p.buildings.some((r) => !r.dead && r.key === 'refinery' && r.distTo(b.cx, b.cz) < 12 * TILE)) lonely.push(b);
  }
  for (const u of p.units) if (!u.dead && u.key === 'hogvester') hogs++;
  // the ready one goes down at once: a Refinery by the blossom that lacks one, a well on the nearest free stone,
  // anything else by the seat; one that finds no place in half a minute is sold back, so the Yurt never stands blocked
  const ready = gn.ready(team);
  if (ready) {
    const since = readySince.get(p) ?? g.time;
    readySince.set(p, since);
    const place = buildingDef('horn', ready).placement;
    if (place === 'land') {
      const by = ready === 'refinery' && lonely.length ? lonely[0] : seat;
      const at = gn.spotNear(team, ready, by.cx, by.cz, 14) ?? (by !== seat ? gn.spotNear(team, ready, seat.cx, seat.cz, 14) : null);
      if (at && !gn.place(team, at[0], at[1])) readySince.delete(p);
    } else if (place === 'ley') {
      const stone = nearestStone(g, team, seat);
      if (stone && !gn.place(team, stone.tx, stone.tz)) readySince.delete(p);
    }
    if (g.time - since > 30) {
      gn.buy(team);
      readySince.delete(p);
    }
  } else if (!gn.slot[team]) {
    const pw = gn.power[team];
    // power first (short, everything runs at half speed); a well for Drudges with nothing to do (no mine to crew,
    // the Gnash have little else for them); gold the Hands can't spend fast enough buys another Hand, ahead of a
    // Refinery that would only bank more (gold the plan holds back, for a tier or the Prophet, is left alone)
    const hands = p.buildings.filter((b) => !b.dead && b.key === 'barracks').length;
    let idle = 0;
    for (const u of p.units) if (!u.dead && u.isWorker && !u.hidden && u.order.type === 'idle') idle++;
    const want: BuildingKey | null =
      pw.made - pw.used < 4 ? 'farm'
      : idle >= 2 && nearestStone(g, team, seat) ? 'leywell'
      : hands && hands < 5 && canSpend({ gold: 1200, oil: 0 }) ? 'barracks'
      : lonely.length ? 'refinery'
      : null;
    if (want && !gn.buyError(team, want) && (want === 'farm' || canSpend(buildingDef('horn', want).cost))) gn.buy(team, want);
  }
  // two Hogvesters a Refinery
  if (hogs < refineries * 2) {
    const r = p.buildings.find((b) => !b.dead && b.built && b.key === 'refinery' && !b.queue.length);
    if (r && !r.queueError('unit', 'hogvester')) r.enqueue('unit', 'hogvester');
  }
  // a Drudge to a broken foe building near home
  const drudge = p.units.find((u) => !u.dead && u.isWorker && !u.hidden && u.order.type === 'idle');
  if (drudge)
    for (const t of g.foes(team))
      for (const b of g.players[t].buildings)
        if (gn.canCapture(drudge, b) && b.distTo(seat.cx, seat.cz) < 24 * TILE) return void drudge.command({ type: 'repair', target: b });
}

/** The nearest free ley stone within 45 tiles of the seat, with no monsters on it, where this side may put a Spirit Well. */
function nearestStone(g: Game, team: Team, seat: Building) {
  let best: Building | null = null,
    bd = 45 * TILE;
  for (const e of g.entities) {
    if (!(e instanceof Building) || e.dead || e.team !== NEUTRAL || e.key !== 'leystone') continue;
    const d = e.distTo(seat.cx, seat.cz);
    if (d < bd && g.canPlace(team, 'leywell', e.tx, e.tz) && !g.spatial.near(e.cx, e.cz, 18).some((m) => m instanceof Unit && !m.dead && m.def.monster)) {
      bd = d;
      best = e;
    }
  }
  return best;
}

/**
 * A scripted player's road to the sidebar (src/core/ScriptBot.ts, StyleBot.ts), by commands as a person would: put
 * whatever is ready down by the seat, else buy `key` when the Yurt is free.
 */
export function gnashBotBuild(g: Game, team: Team, key: BuildingKey | null, send: (c: Command) => void) {
  const gn = g.gnash;
  const seat = gn.seat(team);
  if (!seat) return;
  const ready = gn.ready(team);
  if (ready) {
    const at = gn.spotNear(team, ready, seat.cx, seat.cz, 16);
    send(at ? { k: 'place', tx: at[0], tz: at[1] } : { k: 'yurt', b: seat.id });
    return;
  }
  if (key === 'tower') key = 'cannontower';
  if (key && !gn.buyError(team, key)) send({ k: 'yurt', b: seat.id, key });
}
