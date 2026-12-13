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
import { BUILD_MENU, BUILDING_NAMES, buildingDef, isSeat, NEUTRAL, type BuildingKey, type Cost, type Team } from './defs';
import type { Game } from './Game';
import type { Command } from './Commands';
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

/** Wild fields burnt (the map's counter: MAP-HOMAGES `bitterium`). */
const BURNT = defineUsage({ id: 'bitterium.burnt', about: 'Wild Bitterium fields a side burnt', maps: ['waste', 'wheel'], feature: 'bitterium', after: 12, min: 0.25 });

/** Laid by a Stealth Boar's rider (Combat.ts): counted there. */
export const RUNES_LAID = defineUsage({ id: 'runes.laid', about: 'Rune Traps laid by Stealth Boars', people: 'horn', min: 0.5, after: 20 });

/** The numbers, in one place for the balance passes. */
export const GNASH = {
  /** A field: rings beyond the blossom's footprint, crystal a tile holds, gold a second the blossom pours, and what it is worth. */
  field: { reach: 4, cap: 300, pour: 26, worth: 1.25, regrow: 2, creep: 6, every: 2, head: 1200 },
  /**
   * A wild field (a map's): rings around its heart, and gold a second its store regrows into it; and its burning: the
   * seconds one soldier holds the heart to burn it, the most that hurry it, and how near (tiles) they stand.
   */
  wild: { reach: 3, regrow: 2, torch: 12, crew: 3, near: 1.5 },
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
  /** A wild field's burning so far, in soldier-seconds at its heart. */
  torch: number;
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
const isInfantry = (u: Unit) => u.domain === 'land' && u.def.radius <= 0.25 && u.key !== 'critter' && !u.def.hero;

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
    const f: Field = { b, vein, id, tiles, ring, open: 1, creepT: GNASH.field.creep, dry: vein.gold <= 0, box: [tx - R, tz - R, tx + s - 1 + R, tz + s - 1 + R], torch: 0 };
    this.fields.push(f);
    return f;
  }

  /**
   * A wild field of Bitterium the map lays at tile (tx,tz) (the maps' side, docs/MAP-HOMAGES.md): nobody's, it stings
   * infantry like any other, and any Gnash side's Hogvesters may strip it. `gold` is all it will ever give, a slow
   * regrowth into what's stripped; it blooms with a fifth of it, spread thin over the whole field (poured heart first
   * to the tile's cap, 1500 gold bloomed as one tile and never grew past five). Call it while the map is laid.
   */
  wild(tx: number, tz: number, gold: number) {
    this.active = true;
    const f = this.seed(null, { gold }, -(tz * N + tx) - 1, tx, tz, 1, GNASH.wild.reach);
    f.open = GNASH.wild.reach;
    const m = this.game.map,
      open = f.tiles.filter((t) => !m.occupied[t] && !m.trees[t]);
    const each = gold / 5 / Math.max(1, open.length);
    for (const t of open) {
      const put = Math.min(GNASH.field.cap - this.crystal[t], each);
      if (put <= 0) continue;
      this.crystal[t] += put;
      f.vein.gold -= put;
    }
    this.version++;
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

  /**
   * The others' way in (the one crystal rule): a wild field burns when soldiers of a side that isn't the Gnash hold its
   * heart, with no Gnash soldier and no foe of theirs beside it, for `torch` seconds (up to `crew` of them the faster).
   * Let go, the fire dies back as fast. Burnt, its crystal is gone and it grows no more. No order is needed: as with
   * the wrecks, whoever stands there does it, and an army walking through doesn't stand there long enough.
   */
  private torches(step: number) {
    const g = this.game,
      W = GNASH.wild;
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const f = this.fields[i];
      if (f.b) continue;
      const heart = -f.id - 1,
        hx = tc(heart % N),
        hz = tc((heart / N) | 0);
      let side = -1,
        n = 0,
        held = false;
      for (const e of g.spatial.near(hx, hz, W.near * TILE)) {
        if (!(e instanceof Unit) || e.dead || e.hidden || e.domain !== 'land' || e.team === NEUTRAL || e.def.monster || e.key === 'critter') continue;
        if (dhypot(e.pos.x - hx, e.pos.z - hz) > W.near * TILE) continue;
        if (e.faction === 'horn' || (side >= 0 && !g.allied(e.team, side as Team))) {
          held = true;
          break;
        }
        if (side < 0) side = e.team;
        n++;
      }
      if (held || !n) {
        f.torch = Math.max(0, f.torch - step);
        continue;
      }
      f.torch += step * Math.min(n, W.crew);
      tmp.set(hx, 0.2, hz);
      g.fx.flame(tmp, 0.8);
      if (f.torch < W.torch) continue;
      // burnt: what lies there goes up, and the store with it
      for (let k = 0; k < f.tiles.length; k++) {
        const t = f.tiles[k];
        if (this.crystal[t] <= 0) continue;
        this.crystal[t] = 0;
        if (k % 3 === 0) g.fx.flame(tmp.set(tc(t % N), 0.2, tc((t / N) | 0)), 1.2);
      }
      g.fx.scorch(tmp.set(hx, 0, hz), 3);
      f.vein.gold = 0;
      this.fields.splice(i, 1);
      this.version++;
      count(g, side as Team, BURNT);
      g.notify(side as Team, 'Wild Bitterium burnt: no Gnash will harvest that field', 'good');
      for (const p of g.players) if (p.faction === 'horn' && !g.allied(p.team, side as Team)) g.notify(p.team, 'A wild Bitterium field was burnt', 'warn');
    }
  }

  /** The hearts of the wild fields still unburnt, world points (for the AI). Reads only. */
  wildHearts(): { x: number; z: number }[] {
    const out: { x: number; z: number }[] = [];
    for (const f of this.fields) {
      if (f.b) continue;
      const heart = -f.id - 1;
      out.push({ x: tc(heart % N), z: tc((heart / N) | 0) });
    }
    return out;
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
  refinerySpot(team: Team, seat: Building, b: Building, clear = 2): [number, number] | null {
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
      const at = this.spotNear(team, 'refinery', b.cx + (by.cx - b.cx) * k, b.cz + (by.cz - b.cz) * k, 14, false, clear);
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
    g.vanish(u);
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
   * out of reach too, where a Yak would set up), with `clear` tiles free of buildings round it (the AI passes its own).
   */
  spotNear(team: Team, key: BuildingKey, x: number, z: number, r: number, anywhere = false, clear = 2): [number, number] | null {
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
          if (this.game.canPlace(team, key, tx, tz) && (anywhere || this.inReach(team, key, tx, tz)) && !this.onField(tx, tz, s) && this.ringClear(tx, tz, s, clear) && (key !== 'refinery' || !this.nearField(tx, tz, s))) return [tx, tz];
        }
    return null;
  }

  /**
   * No building within `k` tiles of a footprint (two keeps every lane between two buildings two tiles wide: see the AI's
   * CLEAR, src/ai/GnashAI.ts).
   */
  private ringClear(tx: number, tz: number, s: number, k: number) {
    const occ = this.game.map.occupied;
    for (let z = tz - k; z < tz + s + k; z++)
      for (let x = tx - k; x < tx + s + k; x++) {
        if (x >= tx && x < tx + s && z >= tz && z < tz + s) continue;
        if (x >= 0 && z >= 0 && x < N && z < N && occ[z * N + x]) return false;
      }
    return true;
  }

  /** Would a building there sit on crystal (better left for the Hogvesters)? */
  onField(tx: number, tz: number, s: number) {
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
      this.torches(GNASH.burn.every);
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
      mix(Math.round(f.torch * 64));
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

/** A Gnash Drudge seeds blossoms but raises nothing else: the Yurt's sidebar does (a Spirit Well too, on stones or a seep). */
export const drudgeRefuses = (u: Unit, key: BuildingKey) => u.faction === 'horn' && u.isWorker && key !== 'mineworks';
/** What the player hears when a Drudge is sent to raise one. */
export const drudgeRefusal = (key: BuildingKey) => `Drudges raise no ${BUILDING_NAMES.horn[key]}: place one from the ${BUILDING_NAMES.horn.hall}'s sidebar`;

/** Can this side's seat pack into a Mobile Construction Yak? */
export const yurt = (b: Building) => b.faction === 'horn' && b.team !== NEUTRAL && isSeat(b.key);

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
