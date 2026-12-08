/**
 * The Brotherhood of the Gnash (`horn`; docs/factions/tuskborn.md, "The redesign"), a Command & Conquer homage:
 *
 * - **Bitterium.** A Drudge seeds a Bitter Blossom (their `mineworks`) on a vein. The vein's gold pours out as crystal on
 *   the tiles around it, a ring at a time, worth a quarter again what the vein held, and regrows as it is stripped
 *   until the vein is dry; then the field is the last of it. A map may lay wild fields (`wild`), nobody's, that any
 *   Gnash side's Hogvesters may strip. Infantry standing in crystal are hurt. The field is sim state: a per-tile amount,
 *   filled from each field's own list of tiles and emptied by the Hogvester standing on one, never by a scan of the map.
 * - **Hogvesters** fill at a field and haul the load to a Bitterium Refinery (each Refinery comes with one).
 * - **The Construction Yurt's sidebar.** Buildings are bought at the seat, one at a time, and placed whole within a few
 *   tiles of another Gnash building. A finished `hall` rolls out as a Mobile Construction Yak (Companies.ts packs and unpacks it).
 * - **Power.** Seats and Power Drums make it; the Coil, the Obelisk and the Raven Tower draw it. Short, the defences fall
 *   silent and every queue (the sidebar's too) runs at half speed.
 * - **Capture**, the **Prophet Ruk** coming back at the Temple, the **Stealth Boar**, the **Obelisk's** charge and the
 *   **Raven Tower's** radar.
 * - **A lost seat stays lost.** Only a standing Gnash Yurt builds, and only a Yak makes another: lose both and the
 *   Brotherhood builds no more.
 */
import { Vec3 } from './vec';
import { BUILD_MENU, BUILDING_NAMES, buildingDef, isSeat, NEUTRAL, RESEARCH, type BuildingKey, type Cost, type Team } from './defs';
import type { Game } from './Game';
import type { Command } from './Commands';
import type { Player } from './Player';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import { N, TILE, tc, toTile } from '../world/GameMap';
import { dhypot } from './dmath';
import { count, defineUsage } from './usage';
import { seamMined, seamYield } from './Seams';
import { seizable } from './Companies';

/** What the AI gate checks the Gnash AI uses (src/core/usage.ts). */
const USE = {
  seeded: defineUsage({ id: 'blossoms.seeded', about: 'Bitter Blossoms seeded on veins', people: 'horn', min: 1, after: 12 }),
  hauled: defineUsage({ id: 'bitterium.hauled', about: 'Hogvester loads brought to a Refinery', people: 'horn', min: 20, after: 12 }),
  placed: defineUsage({ id: 'sidebar.placed', about: 'buildings put down from the Yurt\'s sidebar', people: 'horn', min: 4, after: 12 }),
  // (judged where the army breaks buildings: against the Rimeswarm in the long duels it almost never does)
  captured: defineUsage({ id: 'drudge.captured', about: 'foe buildings taken by a Drudge', people: 'horn', min: 0.1, after: 12, scenario: 'capture' }),
  // (fielded, not returned: her walk back is the Temple's, not a choice, and a fall at the right hour is luck)
  ruk: defineUsage({ id: 'ruk.fielded', about: 'times the Prophet Ruk took the field (trained, or back out of the Temple)', people: 'horn', min: 0.5, after: 12, unit: 'oldtusk' }),
  tusker: defineUsage({ id: 'tusker.raised', about: 'Mammoth Tuskers raised at the Temple', people: 'horn', min: 0.25, after: 20, unit: 'tusker' }),
  blood: defineUsage({ id: 'bitterblood.learned', about: 'Bitter Blood learned at a Refinery', people: 'horn', min: 0.5, after: 12 }),
  altar: defineUsage({ id: 'altar.raised', about: 'Altars of Blood put down', people: 'horn', min: 0.5, after: 20 }),
  boar: defineUsage({ id: 'boar.struck', about: 'blows a Stealth Boar struck from hiding', people: 'horn', min: 1, after: 20 }),
  obelisk: defineUsage({ id: 'obelisk.raised', about: 'Obelisks of Night put down', people: 'horn', min: 0.5, after: 20 }),
};

/** Laid by a Stealth Boar's rider (Combat.ts): counted there. */
export const RUNES_LAID = defineUsage({ id: 'runes.laid', about: 'Rune Traps laid by Stealth Boars', people: 'horn', min: 0.5, after: 20 });

/** The numbers, in one place for the balance passes. */
export const GNASH = {
  /** A field: rings beyond the blossom's footprint, crystal a tile holds, gold a second the blossom pours, and what it is worth. */
  field: { reach: 4, cap: 300, pour: 28, worth: 1.25, regrow: 2, creep: 6, every: 2, head: 1200 },
  /** A wild field (a map's): rings around its heart, and gold a second its store regrows into it. */
  wild: { reach: 3, regrow: 2 },
  /** Infantry in crystal lose this a second (the Gnash's own `own`, none after Bitter Blood). */
  burn: { foe: 3, own: 1, every: 0.5 },
  /** A Hogvester's load and how fast it fills (a load the more for the road home: still ten seconds' filling). */
  hog: { load: 420, rate: 42 },
  /**
   * Clear tiles a Refinery keeps between itself and any field's outer ring, so a load is hauled down a road where it
   * can be caught (a Refinery on the field's edge filled and unloaded in place: C&C's harvester drives).
   */
  standoff: 6,
  /** Power made and drawn. */
  power: { seat: 6, drum: 10, draw: { guardtower: 8, cannontower: 6, keep: 4, castle: 4 } as Partial<Record<BuildingKey, number>> },
  /** Production speed while short of power. */
  short: 0.5,
  /** A sidebar building goes down within this many tiles of another Gnash building. */
  reach: 6,
  /** A Drudge captures a foe building below this share of its health. */
  capture: 0.5,
  /** The Prophet comes back at the Temple this long after she falls (s). */
  back: 90,
  /** The Obelisk of Night charges this long before each bolt (s). */
  charge: 1.2,
  /** A powered Raven Tower (and the Temple above it) sees this many tiles farther. */
  radar: 10,
  /** The most Yurts the AI unfolds to build faster when it banks (each standing Yurt is a sidebar slot). */
  yurtsWanted: 4,
};

/** A sidebar item: bought, building, then waiting to be placed. */
export interface Slot {
  key: BuildingKey;
  progress: number;
  cost: Cost;
}

interface Field {
  /** The blossom (null: a wild field, nobody's). */
  b: Building | null;
  /** Where its gold comes from: the blossom's vein, or a wild field's own store. */
  vein: { gold: number };
  /** For the hash: the blossom's id, or a wild field's heart tile (negated). */
  id: number;
  /** The field's tiles, inner ring first; `ring[i]` is each one's ring. */
  tiles: number[];
  ring: number[];
  /** Rings open so far (the creep). */
  open: number;
  creepT: number;
  dry: boolean;
  /** The tiles its outer ring reaches, inclusive: x0, z0, x1, z1. */
  box: [number, number, number, number];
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
  /** Any Gnash side in the match, or a wild field: everything here is skipped when not. */
  active: boolean;
  /** Bumped whenever a tile fills from nothing or empties (the overlay redraws). */
  version = 0;
  /** Each side's power: made and drawn. */
  readonly power: { made: number; used: number }[];
  /** Each side's sidebar: what its Yurts are building, one thing to a standing Yurt (C&C 3's queue a yard). */
  readonly slots: Slot[][];
  /** When each side's Prophet fell (-1: standing, or never raised). */
  private rukFell: number[];
  /** Gold hauled in over the last stretch, and its rate (for the income shown and the AI). */
  private hauled: number[];
  private haulRate: number[];
  private haulT = 0;
  private fields: Field[] = [];
  private hauls = new WeakMap<Unit, Haul>();
  /** Each Obelisk's charge: its target, how far it has come, and when it last charged (a lapse starts over). */
  private charges = new WeakMap<Building, { t: Entity; at: number; last: number }>();
  private pourT = 0;
  private burnT = 0;
  private powerT = 0;

  constructor(private game: Game) {
    this.active = game.players.some((p) => p.faction === 'horn');
    this.power = game.players.map(() => ({ made: 0, used: 0 }));
    this.slots = game.players.map(() => []);
    this.rukFell = game.players.map(() => -1);
    this.hauled = game.players.map(() => 0);
    this.haulRate = game.players.map(() => 0);
  }

  // ---------------------------------------------------------------------------
  // Bitterium

  /** A field around the `s`-square at (tx,tz): its tiles out to `R` rings, inner ring first (a rounded square, as the rime spreads). */
  private seed(b: Building | null, vein: { gold: number }, id: number, tx: number, tz: number, s: number, R: number) {
    const m = this.game.map;
    const tiles: number[] = [],
      ring: number[] = [];
    // a wild field's heart is crystal too
    if (s === 1 && m.isLandTile(tx, tz)) {
      tiles.push(tz * N + tx);
      ring.push(1);
    }
    // each ring pours the side facing the map's middle first, then clockwise: a field filled from the north-west
    // corner piled one seat's crystal behind its vein and the other's in front (mirrored seats hauled unequally)
    const mid = N / 2,
      fx = tx + s / 2 - mid,
      fz = tz + s / 2 - mid;
    const key = (t: number) => {
      const px = (t % N) + 0.5 - mid,
        pz = ((t / N) | 0) + 0.5 - mid;
      return [px * px + pz * pz, fx * (pz - fz) - fz * (px - fx)];
    };
    const byKey = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1];
    for (let r = 1; r <= R; r++) {
      const at: number[] = [];
      for (let z = tz - r; z < tz + s + r; z++)
        for (let x = tx - r; x < tx + s + r; x++) {
          if (!m.isLandTile(x, z)) continue;
          const dx = x < tx ? tx - x : x >= tx + s ? x - (tx + s - 1) : 0;
          const dz = z < tz ? tz - z : z >= tz + s ? z - (tz + s - 1) : 0;
          const d2 = dx * dx + dz * dz;
          if (d2 <= r * r + r && d2 > (r - 1) * (r - 1) + (r - 1)) at.push(z * N + x);
        }
      const keys = new Map(at.map((t) => [t, key(t)]));
      at.sort((a, b) => byKey(keys.get(a)!, keys.get(b)!));
      for (const t of at) {
        tiles.push(t);
        ring.push(r);
      }
    }
    const f: Field = { b, vein, id, tiles, ring, open: 1, creepT: GNASH.field.creep, dry: vein.gold <= 0, box: [tx - R, tz - R, tx + s - 1 + R, tz + s - 1 + R] };
    this.fields.push(f);
    return f;
  }

  /**
   * A wild field of Bitterium the map lays at tile (tx,tz) (the maps' side, docs/MAP-HOMAGES.md): nobody's, it stings
   * infantry like any other, and any Gnash side's Hogvesters may strip it. `gold` is all it will ever give, a slow
   * regrowth into what's stripped; it blooms with a fifth of it. Call it while the map is laid, before the first step.
   */
  wild(tx: number, tz: number, gold: number) {
    this.active = true;
    const f = this.seed(null, { gold }, -(tz * N + tx) - 1, tx, tz, 1, GNASH.wild.reach);
    f.open = GNASH.wild.reach;
    f.vein.gold -= this.pour(f, gold / 5);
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
      const b = f.b;
      // a burnt blossom leaves its crystal on the ground, and grows no more
      if (b && (b.dead || b.removed)) {
        this.fields.splice(i, 1);
        continue;
      }
      // what's stripped regrows from the vein until the vein is dry: then what lies there is the last of it
      if (f.dry) continue;
      if (b) {
        f.creepT -= step;
        if (f.creepT <= 0 && f.open < F.reach) {
          f.open++;
          f.creepT = F.creep;
        }
      }
      // (a blossom on a Bright Seam grows its field half again as fast: Seams.ts)
      const seam = b ? seamYield(this.game, b) : 1;
      const rate = b ? F.pour * seam : GNASH.wild.regrow,
        worth = b ? F.worth : 1;
      const want = Math.min(rate * step, f.vein.gold);
      const poured = this.pour(f, want * worth) / worth;
      f.vein.gold -= poured;
      if (seam > 1) seamMined(this.game, b!.team, poured);
      if (f.vein.gold <= 1e-6) {
        f.vein.gold = 0;
        f.dry = true;
        if (b) this.game.notify(b.team as Team, 'A Bitter Blossom has drunk its vein dry: its field will not grow back', 'warn');
      }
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

  /** Seconds a blossom's field and vein would last two Hogvesters (Infinity for anything else; the AI's runningDry). */
  secondsLeft(b: Building) {
    const f = this.fields.find((x) => x.b === b);
    if (!f) return Infinity;
    let left = f.vein.gold * GNASH.field.worth;
    for (const t of f.tiles) left += this.crystal[t];
    return left / 20;
  }

  /** How much a Hogvester carries, for the HUD. */
  load(u: Unit) {
    return this.hauls.get(u)?.load ?? 0;
  }

  /** A Hogvester's round (its `haul` order): fill at a field, haul it to a Refinery, go again. */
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

  /**
   * The Obelisk of Night charges before every bolt (Building.updateTower asks, each step it could fire): true when the
   * charge is full. A new target, or a lapse (the drums failed and it fell silent), starts it over.
   */
  charged(b: Building, t: Entity, dt: number) {
    const g = this.game;
    let c = this.charges.get(b);
    if (!c) this.charges.set(b, (c = { t, at: 0, last: -1 }));
    if (c.t !== t || g.time - c.last > 0.25) {
      c.t = t;
      c.at = 0;
      if (g.isVisible(b)) g.fx.obeliskCharge(b);
    }
    c.last = g.time;
    c.at += dt;
    if (c.at < GNASH.charge) return false;
    c.at = 0;
    return true;
  }

  /** How much farther a Gnash seat sees: the Raven Tower's radar (the Temple keeps it), while the drums keep up. */
  radar(b: Building) {
    return this.active && b.faction === 'horn' && (b.key === 'keep' || b.key === 'castle') && b.team !== NEUTRAL && !this.short(b.team as Team) ? GNASH.radar : 0;
  }

  // ---------------------------------------------------------------------------
  // The sidebar

  /** The side's standing Yurt (the sidebar builds while one stands; a foe's seat a Drudge takes stays its people's, no Yurt). */
  seat(team: Team) {
    return this.game.players[team].buildings.find((b) => !b.dead && b.built && isSeat(b.key) && b.faction === 'horn' && b.packAt < 0) ?? null;
  }

  /** How many things the sidebar builds at once: one for each standing Yurt. */
  yurts(team: Team) {
    let n = 0;
    for (const b of this.game.players[team].buildings) if (!b.dead && b.built && isSeat(b.key) && b.faction === 'horn' && b.packAt < 0) n++;
    return n;
  }

  /** Has the sidebar a Yurt free to start something? */
  free(team: Team) {
    return this.slots[team].length < this.yurts(team);
  }

  /** Why `buy` would refuse, or null. */
  buyError(team: Team, key: BuildingKey): string | null {
    const p = this.game.players[team];
    if (p.faction !== 'horn') return 'Only the Gnash build from a Yurt';
    const m = BUILD_MENU.horn;
    if (key === 'mineworks' || (!m.basic.includes(key) && !m.advanced.includes(key))) return 'Not on the sidebar';
    if (!this.seat(team)) return 'No Construction Yurt stands';
    if (!this.free(team)) return this.yurts(team) > 1 ? 'Every Yurt is busy' : 'The Yurt is busy';
    const d = buildingDef('horn', key);
    if (!p.meets(d.requires)) return 'Requirements not met';
    const lack = p.lacking(d.cost);
    if (lack) return `Not enough ${lack === 'oil' ? 'aether' : lack}`;
    return null;
  }

  /** Start a building at a free Yurt (the `yurt` command), or cancel for a full refund (no key): the newest still building, else the newest. */
  buy(team: Team, key?: BuildingKey): string | null {
    const p = this.game.players[team];
    const list = this.slots[team];
    if (!key) {
      let i = list.length - 1;
      while (i >= 0 && list[i].progress >= 1) i--;
      if (i < 0) i = list.length - 1;
      if (i >= 0) p.refund(list.splice(i, 1)[0].cost);
      return null;
    }
    const err = this.buyError(team, key);
    if (err) return err;
    const cost = buildingDef('horn', key).cost;
    p.spend(cost);
    list.push({ key, progress: 0, cost });
    return null;
  }

  /** Sell a finished building back unplaced, for a full refund (the AI's, when it finds no place for it). */
  sell(team: Team, key: BuildingKey) {
    const list = this.slots[team];
    const i = list.findIndex((s) => s.key === key && s.progress >= 1);
    if (i >= 0) this.game.players[team].refund(list.splice(i, 1)[0].cost);
  }

  /** The sidebar's first finished building, waiting to be placed. */
  ready(team: Team): BuildingKey | null {
    return this.slots[team].find((s) => s.progress >= 1)?.key ?? null;
  }

  /** Is one of these finished, waiting to be placed? */
  isReady(team: Team, key: BuildingKey) {
    return this.slots[team].some((s) => s.key === key && s.progress >= 1);
  }

  /** Is one of these on the sidebar, finished or not? */
  holdsKey(team: Team, key: BuildingKey) {
    return this.slots[team].filter((s) => s.key === key).length;
  }

  /**
   * Is (tx,tz) within reach of another of the side's own Gnash buildings? Buildings on a site (a well on stones) go
   * anywhere, and don't reach: a blossom or a well far out is no foothold (a Yak is).
   */
  inReach(team: Team, key: BuildingKey, tx: number, tz: number) {
    const d = buildingDef('horn', key);
    if (d.placement === 'ley' || d.placement === 'mine') return true;
    for (const b of this.game.players[team].buildings) {
      // (a claimed village or ruin is held, not raised: it carries no one's reach)
      if (b.dead || !b.built || b.key === 'wall' || b.def.capturable || b.faction !== 'horn' || b.def.placement !== 'land') continue;
      const gx = Math.max(b.tx - (tx + d.size), tx - (b.tx + b.size), 0);
      const gz = Math.max(b.tz - (tz + d.size), tz - (b.tz + b.size), 0);
      if (Math.max(gx, gz) <= GNASH.reach) return true;
    }
    return false;
  }

  /** Why `place` would refuse, or null (`key`: which finished building; default the first). */
  placeError(team: Team, tx: number, tz: number, want?: BuildingKey): string | null {
    const key = want && this.isReady(team, want) ? want : want ? null : this.ready(team);
    if (!key) return 'Nothing is ready to place';
    if (!this.game.canPlace(team, key, tx, tz)) return 'Cannot build there';
    if (!this.inReach(team, key, tx, tz)) return `Too far: within ${GNASH.reach} tiles of another of your buildings`;
    if (key === 'refinery' && this.nearField(tx, tz, buildingDef('horn', key).size)) return `Too near the crystal: a Refinery stands ${GNASH.standoff} tiles off a field`;
    return null;
  }

  /** Would an `s`-square at (tx,tz) stand within the standoff of any field's outer ring (a Refinery may not)? */
  nearField(tx: number, tz: number, s: number) {
    const k = GNASH.standoff;
    for (const f of this.fields) {
      const [x0, z0, x1, z1] = f.box;
      if (tx + s + k > x0 && tx - k <= x1 && tz + s + k > z0 && tz - k <= z1) return true;
    }
    return false;
  }

  /**
   * Does this Refinery serve this blossom: within a few tiles past the standoff off its field, measured the way the
   * standoff is (square off the field's box: by distance, one off the field's corner never counted, and the AI bought
   * Refinery after Refinery for the same blossom)?
   */
  serves(r: Building, b: Building) {
    return this.servesAt(r.tx, r.tz, r.size, b);
  }

  private servesAt(tx: number, tz: number, s: number, b: Building) {
    const f = this.fields.find((x) => x.b === b);
    if (!f) return false;
    const [x0, z0, x1, z1] = f.box;
    const gx = Math.max(x0 - (tx + s), tx - x1 - 1, 0),
      gz = Math.max(z0 - (tz + s), tz - z1 - 1, 0);
    return Math.max(gx, gz) <= GNASH.standoff + 4;
  }

  /**
   * Where the side may put a Refinery down to serve blossom `b`: past the field and its standoff on the way to the seat,
   * else on the way to the nearest building that gives reach there (a Yak set up on the blossom's far side), or null
   * (the nearest spot in reach can lie by home, serving nothing: one bought for a far blossom went down 23 tiles off
   * it, and the next was bought).
   */
  refinerySpot(team: Team, seat: Building, b: Building): [number, number] | null {
    let foot: Building | null = null,
      best = 18 * TILE;
    for (const x of this.game.players[team].buildings) {
      if (x === seat || x.dead || !x.built || x.faction !== 'horn' || x.def.placement !== 'land' || x.key === 'wall' || x.def.capturable) continue;
      const d = x.distTo(b.cx, b.cz);
      if (d < best) (best = d), (foot = x);
    }
    const s = buildingDef('horn', 'refinery').size;
    for (const by of foot ? [seat, foot] : [seat]) {
      const d = dhypot(by.cx - b.cx, by.cz - b.cz) || 1,
        k = Math.min(1, ((b.size / 2 + GNASH.field.reach + GNASH.standoff + 2) * TILE) / d);
      const at = this.spotNear(team, 'refinery', b.cx + (by.cx - b.cx) * k, b.cz + (by.cz - b.cz) * k, 14);
      if (at && this.servesAt(at[0], at[1], s, b)) return at;
    }
    return null;
  }

  /** Put a finished building down whole (the `place` command; `key` picks which, default the first finished). */
  place(team: Team, tx: number, tz: number, want?: BuildingKey): string | null {
    const err = this.placeError(team, tx, tz, want);
    if (err) return err;
    const list = this.slots[team];
    const key = list.splice(list.findIndex((s) => s.progress >= 1 && (!want || s.key === want)), 1)[0].key;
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
      const list = this.slots[p.team];
      if (!list.length) continue;
      // one thing to a standing Yurt: with Yurts lost, what's beyond them waits
      const n = this.yurts(p.team);
      for (let i = 0; i < list.length && i < n; i++) {
        const s = list[i];
        if (s.progress >= 1) continue;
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
          list.splice(i--, 1);
          g.companies.wagon(seat.team as Team, 'horn', 'hall', spot.x, spot.z);
          g.notify(p.team, 'A Mobile Construction Yak rolls out', 'good');
        } else g.notify(p.team, `${BUILDING_NAMES.horn[s.key]} ready to place`, 'good');
        if (p.team === g.localTeam) g.sound.play('ready');
      }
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
    if (g.isVisible(b)) g.fx.seized(b, u.team);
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

  /** The side's standing Temple of Gnash (the seat's last tier), where the Prophet walks back out. */
  private temple(team: Team) {
    return this.game.players[team].buildings.find((b) => !b.dead && b.built && b.key === 'castle' && b.faction === 'horn') ?? null;
  }

  private tickRuk() {
    const g = this.game;
    for (const p of g.players) {
      const t = this.rukFell[p.team];
      if (t < 0 || g.time - t < GNASH.back) continue;
      const temple = this.temple(p.team);
      const spot = temple && g.freeTileNear(temple, 'land', temple.pos);
      if (temple && !spot) continue;
      this.rukFell[p.team] = -1;
      // the Temple fell while she was away: nobody to walk back to, so she is trained again like anyone
      if (!spot) {
        g.notify(p.team, 'No Temple stands for the Prophet to walk back to', 'warn');
        continue;
      }
      const u = g.spawnUnit('oldtusk', p.team, p.faction, spot.x, spot.z);
      g.notify(p.team, `${u.name} is back. She disputes the whole thing`, 'good');
      count(g, p.team, USE.ruk);
    }
  }

  /** Something fell: with a Temple standing, the Prophet starts her walk back (without one she is simply dead). */
  onDeath(e: Entity) {
    if (e instanceof Unit && e.key === 'oldtusk' && e.faction === 'horn' && e.team !== NEUTRAL && this.temple(e.team as Team)) this.rukFell[e.team] = this.game.time;
  }

  /** A side learned something: Bitter Blood is counted for the AI gate. */
  onResearched(team: Team, key: string) {
    if (key === 'bitterblood') count(this.game, team, USE.blood);
  }

  /** A unit came out of a building: a Mammoth Tusker or the Prophet is counted for the AI gate. */
  trained(u: Unit) {
    if (u.faction !== 'horn' || u.team === NEUTRAL) return;
    if (u.key === 'tusker') count(this.game, u.team, USE.tusker);
    if (u.key === 'oldtusk') count(this.game, u.team, USE.ruk);
  }

  /** A building stood: a blossom starts its field, and a Refinery comes with its Hogvester. */
  onBuilt(b: Building) {
    if (b.faction !== 'horn' || b.team === NEUTRAL) return;
    if (b.key === 'mineworks') {
      this.seed(b, b, b.id, b.tx, b.tz, b.size, GNASH.field.reach);
      count(this.game, b.team, USE.seeded);
    }
    if (b.key === 'chapel') count(this.game, b.team, USE.altar);
    if (b.key === 'guardtower') count(this.game, b.team, USE.obelisk);
    if (b.key === 'refinery') {
      const spot = this.game.freeTileNear(b, 'land', b.pos);
      if (spot) this.game.spawnUnit('hogvester', b.team, 'horn', spot.x, spot.z).command({ type: 'haul' });
    }
  }

  /** The running start: the home vein's blossom already in bloom, and a Refinery by the Yurt, a haul away. */
  start(hall: Building, blossom: Building) {
    const g = this.game;
    const f = this.fields.find((x) => x.b === blossom);
    if (f) {
      f.open = 2;
      blossom.gold -= this.pour(f, GNASH.field.head * GNASH.field.worth) / GNASH.field.worth;
    }
    const spot = this.spotNear(hall.team as Team, 'refinery', hall.cx, hall.cz, 12);
    if (!spot) return;
    const r = g.startConstruction('refinery', hall.team as Team, spot[0], spot[1]);
    r.progress = 1;
    r.finish();
    r.hp = r.maxHp;
  }

  /**
   * The nearest place within `r` tiles of (x,z) where the side may put this building down from the sidebar (`anywhere`:
   * out of reach too, where a Yak would set up).
   */
  spotNear(team: Team, key: BuildingKey, x: number, z: number, r: number, anywhere = false): [number, number] | null {
    const s = buildingDef('horn', key).size;
    // on the far half each ring is tried in the half-turned order: scanned from the north-west always, one seat's
    // works went toward the middle and the other's toward its edge
    const sum = x + z - N * TILE,
      f = sum > 0 || (sum === 0 && x > (N * TILE) / 2) ? -1 : 1;
    // the footprint centred on (x,z), a tie rounded toward the scan's start, so the half-turned twin of a query lands on
    // the half-turned twin of its spot (a tile apart before, and a Refinery by the hall on the far side of it)
    const at = (v: number) => (f > 0 ? Math.floor(v + 0.5) : Math.ceil(v - 0.5));
    const cx = at(x / TILE - s / 2),
      cz = at(z / TILE - s / 2);
    for (let d = 0; d <= r; d++)
      for (let dz = -d; dz <= d; dz++)
        for (let dx = -d; dx <= d; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== d) continue;
          const tx = cx + dx * f,
            tz = cz + dz * f;
          if (this.game.canPlace(team, key, tx, tz) && (anywhere || this.inReach(team, key, tx, tz)) && !this.onField(tx, tz, s) && this.ringClear(tx, tz, s) && (key !== 'refinery' || !this.nearField(tx, tz, s))) return [tx, tz];
        }
    return null;
  }

  /**
   * No building within two tiles of a footprint, so every lane between two of them is two tiles wide: a Hand of Gnash
   * set hard against the Yurt once walled a five-tile nook shut with 9 soldiers inside, 31 by minute 40 (seed 107),
   * and one tile kept clear round each (shared by two neighbours, a one-tile lane) still made the only way out of the
   * base one tile wide, where a push met carts and trucks head on: 198 stalls in one game, 313 in another.
   */
  private ringClear(tx: number, tz: number, s: number) {
    const occ = this.game.map.occupied;
    for (let z = tz - 2; z <= tz + s + 1; z++)
      for (let x = tx - 2; x <= tx + s + 1; x++) {
        if (x >= tx && x < tx + s && z >= tz && z < tz + s) continue;
        if (x >= 0 && z >= 0 && x < N && z < N && occ[z * N + x]) return false;
      }
    return true;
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
        // eased over about half a minute: a Hogvester's load is a lump, so a bare ten-second count read 8, 38 or 68 as
        // a delivery fell inside the window or not, and whatever reads the rate (the AI's second Hand before its Mill)
        // decided on which side of a window each hall's haul landed
        this.haulRate[p.team] += (this.hauled[p.team] / this.haulT - this.haulRate[p.team]) / 3;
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
      mix(f.id);
      mix(f.open);
      for (const t of f.tiles) total += this.crystal[t];
    }
    mix(Math.round(total * 64));
    for (let i = 0; i < this.slots.length; i++) {
      mix(this.slots[i].length);
      for (const s of this.slots[i]) {
        for (let c = 0; c < s.key.length; c++) mix(s.key.charCodeAt(c));
        mix(Math.round(s.progress * 1e6));
      }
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

/** A Stealth Boar strikes out of hiding (Unit's attack, before the blow reveals it): counted for the AI gate. */
export function boarStrikes(u: Unit) {
  if (u.key === 'cavalry' && u.concealed && boarHidden(u)) count(u.game, u.team, USE.boar);
}

/** Can this side's seat pack into a Mobile Construction Yak? */
export const yurt = (b: Building) => b.faction === 'horn' && b.team !== NEUTRAL && isSeat(b.key);

/** AI sides that have seen a foe that hides near their buildings (a Lookout is due). */
const sawHidden = new WeakSet<Player>();

/** When each AI side's sidebar item came ready (the AI's own bookkeeping). */
const readySince = new WeakMap<Player, number>();

/** Gold each AI side's Gnash errand is saving for (a Yak, a Refinery): HornPlan's reserve holds it back. */
const owed = new WeakMap<Player, number>();
export const gnashOwed = (p: Player) => owed.get(p) ?? 0;

/** An own Yak, not yet unpacking (the AI's). */
const yakOf = (g: Game, p: Player) => p.units.find((u) => !u.dead && u.key === 'camp' && g.companies.cargo(u) === 'hall' && u.order.type === 'idle') ?? null;

/**
 * The AI's road to the sidebar (src/ai/Economy.ts assignBuilder): buy `key` when the Yurt is free, and put it down
 * at `spot` (or the nearest place in reach) once it's ready; a new seat is a Yak sent to unpack there. Returns
 * whether the build is under way.
 */
export function gnashBuild(g: Game, p: Player, key: BuildingKey, spot: [number, number]): boolean {
  const gn = g.gnash;
  // the shared plans ask for a watchtower meaning a defence: the Gnash's is the Coil (the Lookout, their detector,
  // is gnashThink's to raise when a foe that hides shows up)
  if (key === 'tower') key = 'cannontower';
  if (key === 'hall') {
    const yak = yakOf(g, p);
    if (yak) return !g.apply(p.team, { k: 'unpack', u: [yak.id], tx: spot[0], tz: spot[1] });
    if (p.units.some((u) => !u.dead && u.key === 'camp')) return true;
  }
  if (gn.isReady(p.team, key)) {
    const d = buildingDef('horn', key);
    const at = gn.placeError(p.team, spot[0], spot[1], key) ? gn.spotNear(p.team, key, tc(spot[0]) + (d.size * TILE) / 2, tc(spot[1]) + (d.size * TILE) / 2, 10) : spot;
    return !!at && !gn.place(p.team, at[0], at[1], key);
  }
  // already building at a Yurt: under way (the cost was paid when it was bought), so the plan doesn't ask again
  if (gn.holdsKey(p.team, key)) return true;
  return gn.free(p.team) && !gn.buy(p.team, key);
}

/**
 * What a Gnash AI sees to beyond the shared plan (src/ai/HornAI.ts): a Refinery by every blossom and a Yak out to a
 * blossom too far for one, two Hogvesters to each Refinery, Power Drums ahead of the draw, a spare Yak against the
 * Yurt's loss, a Tusla Coil by the Yurt, the Obelisk toward the foe, the Altar, Bitter Blood and the Stealth Boar,
 * whatever the Yurt has ready put down, and Drudges sent to take broken foe buildings near home or where the army is.
 */
export function gnashThink(g: Game, p: Player, canSpend: (c: Cost) => boolean, planWaits = false) {
  const gn = g.gnash,
    team = p.team;
  const seat = gn.seat(team);
  const yak = yakOf(g, p);
  // the Yurt is gone (or packed): the spare Yak sets up where it stands
  if (!seat) {
    const at = yak && gn.spotNear(team, 'hall', yak.pos.x, yak.pos.z, 12, true);
    if (yak && at) g.apply(team, { k: 'unpack', u: [yak.id], tx: at[0], tz: at[1] });
    return;
  }
  let refineries = 0,
    hogs = 0,
    coil = false,
    obelisk = false;
  const lonely: Building[] = [];
  for (const b of p.buildings) {
    if (b.dead || !b.built) continue;
    if (b.key === 'refinery') {
      refineries++;
      hogs += b.queue.filter((q) => q.key === 'hogvester').length;
    } else if (b.key === 'mineworks' && (b.gold > 0 || gn.holds(b)) && !p.buildings.some((r) => !r.dead && r.key === 'refinery' && gn.serves(r, b))) lonely.push(b);
    else if (b.key === 'cannontower' && b.distTo(seat.cx, seat.cz) < 12 * TILE) coil = true;
    else if (b.key === 'guardtower') obelisk = true;
  }
  for (const u of p.units) if (!u.dead && u.key === 'hogvester') hogs++;
  const yaks = p.units.some((u) => !u.dead && u.key === 'camp');
  // a blossom with no Refinery in reach (blossoms are no foothold): the Yak goes out and sets up beside it
  const reach = (b: Building) => p.buildings.some((x) => !x.dead && x.built && x.faction === 'horn' && x.def.placement === 'land' && x.key !== 'wall' && x.distTo(b.cx, b.cz) < 18 * TILE);
  // a Refinery only for a blossom it can be put down to serve: one bought for a far one went down at the Yurt, the
  // blossom stayed lonely, and the next was bought (13 Refineries by minute 22, 11 at home); a blossom in reach with no
  // such spot (the standoff and the reach rule both to keep) gets the Yak too
  const near = lonely.filter(reach);
  let fed: [number, number] | null = null;
  for (const b of near) if ((fed = gn.refinerySpot(team, seat, b))) break;
  const far = lonely.find((b) => !reach(b)) ?? (near.length && !fed ? near[0] : null);
  if (far && yak) {
    const at = gn.spotNear(team, 'hall', far.cx, far.cz, 10, true);
    if (at) g.apply(team, { k: 'unpack', u: [yak.id], tx: at[0], tz: at[1] });
  }
  // gold banking, or an army capped while the Drums wait their turn: another Yurt is another slot, so the spare Yak
  // sets up by the seat (and the sidebar buys the next spare)
  const yurts = gn.yurts(team);
  const rich = yurts < GNASH.yurtsWanted && (canSpend({ gold: 2500, oil: 0 }) || (p.foodCap < 200 && p.foodUsed >= p.foodCap - 1 && canSpend({ gold: 1000, oil: 0 })));
  if (rich && !far && yak) {
    const at = gn.spotNear(team, 'hall', seat.cx, seat.cz, 14, true);
    if (at) g.apply(team, { k: 'unpack', u: [yak.id], tx: at[0], tz: at[1] });
  }
  // a foe that hides has come near: a Lookout (the one Gnash detector) goes by the seat
  if (!sawHidden.has(p))
    for (const t of g.foes(team))
      for (const u of g.players[t].units)
        if (u.concealed && p.buildings.some((b) => !b.dead && b.distTo(u.pos.x, u.pos.z) < 20 * TILE)) sawHidden.add(p);
  const lookout = p.buildings.some((b) => !b.dead && b.key === 'tower' && b.faction === 'horn') || gn.holdsKey(team, 'tower') > 0;
  // the ready one goes down at once: a Refinery by the blossom that lacks one, a well on the nearest free stone,
  // anything else by the seat; one that finds no place in half a minute is sold back, so the Yurt never stands blocked
  const ready = gn.ready(team);
  if (ready) {
    const since = readySince.get(p) ?? g.time;
    readySince.set(p, since);
    const place = buildingDef('horn', ready).placement;
    if (place === 'land') {
      // (the Obelisk on the side toward the foe, where the fights come)
      const foe = g.foes(team).map((t) => g.players[t].buildings.find((b) => !b.dead && isSeat(b.key))).find((b) => b);
      const k = foe ? 10 * TILE / (dhypot(foe.cx - seat.cx, foe.cz - seat.cz) || 1) : 0;
      // (a Refinery goes where it serves its blossom or nowhere, and is sold back below: refinerySpot, past the field's
      // standoff on the way to the seat, so the haul road runs home)
      const by = ready === 'guardtower' && foe ? { cx: seat.cx + (foe.cx - seat.cx) * k, cz: seat.cz + (foe.cz - seat.cz) * k } : seat;
      const at = ready === 'refinery' ? fed : (gn.spotNear(team, ready, by.cx, by.cz, 14) ?? (by !== seat ? gn.spotNear(team, ready, seat.cx, seat.cz, 14) : null));
      if (at && !gn.place(team, at[0], at[1], ready)) readySince.delete(p);
    } else if (place === 'ley') {
      const stone = nearestStone(g, team, seat);
      if (stone && !gn.place(team, stone.tx, stone.tz, ready)) readySince.delete(p);
    }
    if (readySince.has(p) && g.time - since > 30) {
      gn.sell(team, ready);
      readySince.delete(p);
    }
  }
  if (gn.free(team)) {
    const pw = gn.power[team];
    // power first (short, everything runs at half speed), and supply (the core's farm waits behind this slot, and a
    // capped army banks what it can't train: the Drum is both); a well for Drudges with nothing to do (no mine to crew,
    // the Gnash have little else for them); a Yak for a far blossom; the Coil by the Yurt, the Altar and the Obelisk as
    // they open; a spare Yak once the Raven Tower stands; gold the Hands can't spend fast enough buys another Hand,
    // ahead of a Refinery that would only bank more (gold the plan holds back, for a tier or the Prophet, is left alone)
    const hands = p.buildings.filter((b) => !b.dead && b.key === 'barracks').length;
    const seats = p.buildings.filter((b) => !b.dead && isSeat(b.key)).length;
    // what the other Yurts are already building counts: a Drum on the way is power and supply on the way
    const drums = gn.holdsKey(team, 'farm');
    let idle = 0;
    for (const u of p.units) if (!u.dead && u.isWorker && !u.hidden && u.order.type === 'idle') idle++;
    const want: BuildingKey | null =
      pw.made + drums * GNASH.power.drum - pw.used < 4 || (p.foodCap < 200 && p.foodCap + drums * buildingDef('horn', 'farm').food! - p.foodUsed < 4 + hands * 4) ? 'farm'
      : sawHidden.has(p) && !lookout ? 'tower'
      : rich && !yaks && seats < GNASH.yurtsWanted ? 'hall'
      : idle >= 2 && nearestStone(g, team, seat) ? 'leywell'
      : far && !yaks && seats < 4 ? 'hall'
      : hands >= 2 && !coil ? 'cannontower'
      : p.has('stables') && !p.has('chapel') ? 'chapel'
      : p.has('keep') && !obelisk ? 'guardtower'
      : p.has('keep') && !yaks ? 'hall'
      : hands && hands < 5 && canSpend({ gold: 1200, oil: 0 }) ? 'barracks'
      : fed ? 'refinery'
      : null;
    // what the Gnash's own errand needs is saved for (the plan's reserve holds it), unless the plan's own next building
    // is open to buy: then the errand waits for gold to spare, and leaves the Yurt to the plan (or the tech starves)
    const saved = !!want && !planWaits && want !== 'farm' && want !== 'leywell' && want !== 'barracks';
    // (held only while gold is what's lacking: a want blocked by aether or a requirement holds nothing back)
    // (one of a kind at a time on the sidebar, but Drums, which count what's on the way above)
    const err = want && (want !== 'farm' && gn.holdsKey(team, want) ? 'Already building' : gn.buyError(team, want));
    owed.set(p, saved && (!err || err === 'Not enough gold') ? buildingDef('horn', want!).cost.gold : 0);
    if (want && !err && (want === 'farm' || (saved ? p.canAfford(buildingDef('horn', want).cost) : (want === 'leywell' || !planWaits) && canSpend(buildingDef('horn', want).cost)))) {
      gn.buy(team, want);
      owed.set(p, 0);
    }
  } else owed.set(p, 0);
  // Bitter Blood at a Refinery, the Stealth Boar at the Altar
  for (const [at, r] of [['refinery', 'bitterblood'], ['chapel', 'paladin']] as const) {
    const b = !p.researched.has(r) && p.buildings.find((x) => !x.dead && x.built && x.key === at && !x.queue.length);
    if (b && !b.queueError('research', r) && canSpend(RESEARCH[r].cost)) b.enqueue('research', r);
  }
  // two Hogvesters a Refinery
  if (hogs < refineries * 2) {
    const r = p.buildings.find((b) => !b.dead && b.built && b.key === 'refinery' && !b.queue.length);
    if (r && !r.queueError('unit', 'hogvester')) r.enqueue('unit', 'hogvester');
  }
  engineer(g, p, seat);
}

/** Each AI side's engineer: a Drudge that walks behind the push to take what the army breaks. */
const engineers = new WeakMap<Player, Unit>();

/** A Drudge to a broken foe building near home or near it; with none, it follows a push (C&C's engineer). */
function engineer(g: Game, p: Player, seat: Building) {
  const team = p.team;
  let e = engineers.get(p);
  if (!e || e.dead || !e.isWorker) {
    // (only with hands to spare: four Drudges at least)
    e = p.units.filter((u) => !u.dead && u.isWorker).length >= 4 ? p.units.find((u) => !u.dead && u.isWorker && !u.hidden && u.order.type === 'idle') : undefined;
    if (!e) return;
    engineers.set(p, e);
  }
  // already walking into a foe's building: let it
  if (e.order.type === 'repair' && e.order.target.team !== team) return;
  // another errand took it (a blossom to seed, a well to staff): it's that errand's, and the next idle hand is the engineer
  if (e.hidden || e.order.type === 'repair' || e.order.type === 'build') return void engineers.delete(p);
  for (const t of g.foes(team))
    for (const b of g.players[t].buildings)
      if (g.gnash.canCapture(e, b) && (b.distTo(seat.cx, seat.cz) < 24 * TILE || b.distTo(e.pos.x, e.pos.z) < 14 * TILE)) return void e.command({ type: 'repair', target: b });
  // a foe building the push is breaking, near it: wait at its side, to walk in the moment it's broken
  let near: Building | null = null,
    nd = 16 * TILE;
  for (const t of g.foes(team))
    for (const b of g.players[t].buildings) {
      if (b.dead || !seizable(b) || b.key === 'wall' || b.hp >= b.maxHp * 0.9) continue;
      const d = b.distTo(e.pos.x, e.pos.z);
      if (d < nd) (nd = d), (near = b);
    }
  if (near) {
    const r = (near.size / 2 + 1.5) * TILE,
      dc = dhypot(e.pos.x - near.cx, e.pos.z - near.cz) || 1;
    if (dc > r + TILE) e.command({ type: 'move', x: near.cx + ((e.pos.x - near.cx) / dc) * r, z: near.cz + ((e.pos.z - near.cz) / dc) * r });
    return;
  }
  // the push: it follows a soldier well out from home (five or more out), or stays by the Yurt
  let lead: Unit | null = null,
    n = 0;
  for (const u of p.units)
    if (!u.dead && !u.isWorker && u.domain === 'land' && u.key !== 'hogvester' && u.key !== 'camp' && u.distTo(seat.cx, seat.cz) > 25 * TILE) {
      n++;
      lead ??= u;
    }
  const o = e.order;
  if (n >= 5 && lead) {
    if (o.type !== 'follow' || o.target.dead || o.target.distTo(seat.cx, seat.cz) <= 25 * TILE) e.command({ type: 'follow', target: lead });
  } else if (o.type === 'follow' || (o.type === 'idle' && e.distTo(seat.cx, seat.cz) > 12 * TILE)) e.command({ type: 'move', x: seat.cx, z: seat.cz });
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
