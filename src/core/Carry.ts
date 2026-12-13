/**
 * Carrying peoples (the user's call, 2026-12-07: each people gathers as its homage does). A worker of a people with a
 * rule here digs a load at a vein (the neutral `goldmine`, whose gold it draws down) and walks it to the nearest of its
 * side's drop sites, then goes back for more: the `mine` order. A vein takes so many miners at once.
 *
 * The Empire (Age of Empires) drops at the Town Sentry or a Mining Camp put down beside a vein. The peoples that stay at
 * the resource (the Elms, the Council, the Company) and the Gnash's Hogvesters (Gnash.ts) have no rule here.
 * Sim state only; the vein runs dry as a works' does (Veins.ts).
 */
import type { Game } from './Game';
import type { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import { buildingDef, VEIN, type BuildingKey, type Faction, type Team } from './defs';
import type { Player } from './Player';
import { dhypot } from './dmath';
import { TILE } from '../world/GameMap';
import { seamMined, seamYield } from './Seams';
import { count, defineUsage } from './usage';
import { Vec3 } from './vec';

export interface CarryRule {
  /** Gold a worker carries. */
  load: number;
  /** Gold a second it digs. */
  dig: number;
  /** Its side's buildings it drops a load at. */
  drops: readonly BuildingKey[];
  /** Miners a vein takes at once. */
  miners: number;
  /** How near a drop must stand to a vein for its miners to work it, in tiles (from the vein's centre to the drop's edge). */
  reach: number;
  /** Workers the match starts mining (the rest are free to build). */
  start: number;
  /** Gold a second a vein yields with `miners` working it from a drop beside it, measured (tests/carry.test.ts pins it): the AI's sums. */
  draw: number;
}

export const CARRY: Partial<Record<Faction, CarryRule>> = {
  // (a Villein digs 11 a second: at 13 the Empire earned the most of the six and won 58–60%, balance round 9)
  crown: { load: 40, dig: 11, drops: ['hall', 'keep', 'castle', 'mineworks'], miners: 4, reach: 6, start: 2, draw: 25 },
  // the Rimeswarm (StarCraft's Zerg): no camps, the Maw is the drop; short loads streamed home, a vein's Maw serves it
  // from its own ring (6–8 tiles out; the first Maw stands in its home vein's: seatStart)
  rime: { load: 12, dig: 16, drops: ['hall', 'keep', 'castle'], miners: 5, reach: 9, start: 4, draw: 29 },
};

const DROPPED = defineUsage({ id: 'carry.dropped', about: 'loads of gold carried to a drop site', people: 'crown', min: 20, after: 12 });

interface Trip {
  load: number;
  home: boolean;
  repath: number;
  /** The drop it is walking to (picked again each repath: a nearer one may have gone up). */
  drop: Building | null;
}

const tmp = new Vec3();
/** A digging miner's path (shared: a round allocates nothing). */
const STILL: Unit['path'] = Object.freeze([]) as unknown as Unit['path'];

/** Tiles clear between a camp and its vein: wider than a worker's reach of both, so every load is a walk (at one tile two
 * Villeins dug and dropped without a step, a crew at a works in all but name, and walled the other two off). */
const CAMP_GAP = 4;

/** A vein one of the side's drops stands beside: where its miners may go. */
export function served(g: Game, team: Team, vein: Building, rule: CarryRule) {
  for (const b of g.players[team].buildings) if (!b.dead && rule.drops.includes(b.key) && b.distTo(vein.cx, vein.cz) < rule.reach * TILE) return true;
  return false;
}

/** The nearest vein one of the side's drops serves, with room left: where a bot sends its idle hands, and how many it takes. */
export function veinToMine(g: Game, team: Team, near: { x: number; z: number }): { vein: Building; room: number } | null {
  const rule = CARRY[g.players[team].faction];
  if (!rule) return null;
  let best: Building | null = null,
    bd = Infinity;
  for (const e of g.entities) {
    if (!(e instanceof Building) || !g.carry.room(e, rule) || !served(g, team, e, rule)) continue;
    const d = e.distTo(near.x, near.z);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best ? { vein: best, room: rule.miners - g.carry.minersAt(best).length } : null;
}

/** Gold a second a full vein of miners takes (for the AI's sums: how long a vein lasts). */
export const fullDraw = (rule: CarryRule) => rule.draw;

/** Does this building take its side's loads? */
export const isDrop = (b: Building) => !!CARRY[b.faction as Faction]?.drops.includes(b.key);

/** A people's drop camp (the Empire's Mining Camp): put down beside a vein, never on it. */
export const isCamp = (b: Building) => b.key === 'mineworks' && isDrop(b);

/**
 * Where a camp goes beside a vein: CAMP_GAP tiles clear of it and within the people's reach (as served() measures it, so
 * not a corner of the ring), on the side nearest `toward`, where the side may build.
 */
export function campSpot(g: Game, team: Team, vein: Building, toward: { x: number; z: number }): { tx: number; tz: number } | null {
  const faction = g.players[team].faction,
    s = buildingDef(faction, 'mineworks').size,
    vs = vein.size,
    reach = (CARRY[faction]?.reach ?? 0) * TILE;
  let best: { tx: number; tz: number } | null = null,
    bd = Infinity;
  for (let tz = vein.tz - s - CAMP_GAP; tz <= vein.tz + vs + CAMP_GAP; tz++)
    for (let tx = vein.tx - s - CAMP_GAP; tx <= vein.tx + vs + CAMP_GAP; tx++) {
      const gap = Math.max(vein.tx - (tx + s), tx - (vein.tx + vs), vein.tz - (tz + s), tz - (vein.tz + vs));
      if (gap !== CAMP_GAP) continue;
      const edge = dhypot(Math.max(tx * TILE - vein.cx, 0, vein.cx - (tx + s) * TILE), Math.max(tz * TILE - vein.cz, 0, vein.cz - (tz + s) * TILE));
      if (edge >= reach || !g.canPlace(team, 'mineworks', tx, tz)) continue;
      const d = dhypot((tx + s / 2) * TILE - toward.x, (tz + s / 2) * TILE - toward.z);
      if (d < bd) {
        bd = d;
        best = { tx, tz };
      }
    }
  return best;
}

/**
 * Where a people whose seat is its only drop raises its first: the map's start, moved into its home vein's ring (the
 * nearest legal spot to the vein, on the start's side), as a Zerg's hatchery stands at its minerals. Others: the start.
 */
export function seatStart(g: Game, faction: Faction, team: Team, tx: number, tz: number): { tx: number; tz: number } {
  const rule = CARRY[faction];
  if (!rule || rule.drops.includes('mineworks')) return { tx, tz };
  const size = buildingDef(faction, 'hall').size;
  const sx = (tx + size / 2) * TILE,
    sz = (tz + size / 2) * TILE;
  let vein: Building | null = null,
    vd = 40 + (size / 2) * TILE * Math.SQRT2;
  for (const e of g.entities)
    if (e instanceof Building && e.key === 'goldmine' && !e.dead && dhypot(e.cx - sx, e.cz - sz) < vd) {
      vd = dhypot(e.cx - sx, e.cz - sz);
      vein = e;
    }
  if (!vein) return { tx, tz };
  let best = { tx, tz },
    bs = Infinity;
  for (let z = vein.tz - 12; z <= vein.tz + 12; z++)
    for (let x = vein.tx - 12; x <= vein.tx + 12; x++) {
      const x0 = x * TILE,
        z0 = z * TILE,
        x1 = (x + size) * TILE,
        z1 = (z + size) * TILE;
      const edge = dhypot(Math.max(x0 - vein.cx, 0, vein.cx - x1), Math.max(z0 - vein.cz, 0, vein.cz - z1));
      if (edge >= rule.reach * TILE) continue;
      const score = edge + 0.25 * dhypot((x + size / 2) * TILE - sx, (z + size / 2) * TILE - sz);
      if (score < bs && g.canPlace(team, 'hall', x, z)) {
        bs = score;
        best = { tx: x, tz: z };
      }
    }
  return best;
}

/** The match's running start for a carrying people: a camp beside the home vein (if it keeps camps), its first miners on it. */
export function startCarry(g: Game, p: Player, hall: Building, workers: Unit[], home: Building) {
  const rule = CARRY[p.faction as Faction];
  if (!rule) return;
  if (rule.drops.includes('mineworks')) {
    const at = campSpot(g, p.team, home, hall.pos);
    if (at) {
      const camp = g.startConstruction('mineworks', p.team, at.tx, at.tz);
      camp.progress = 1;
      camp.finish();
      camp.hp = camp.maxHp;
    }
  }
  for (const w of workers.slice(0, rule.start)) w.command({ type: 'mine', target: home });
}

export class Carry {
  private trips = new WeakMap<Unit, Trip>();
  /** Who is sent to mine each vein (pruned as it is read). */
  private miners = new Map<Building, Unit[]>();
  /** Gold carried home over the last stretch, and its rate (the income shown, the AI). */
  private carried: number[];
  private rate: number[];
  private rateT = 0;

  constructor(private game: Game) {
    this.carried = game.players.map(() => 0);
    this.rate = game.players.map(() => 0);
  }

  /** Whether this worker carries, and its people's rule. */
  rule(u: Unit): CarryRule | undefined {
    return u.isWorker ? CARRY[u.faction as Faction] : undefined;
  }

  /** The miners a vein has now: those still sent to it. */
  minersAt(vein: Building): Unit[] {
    const list = this.miners.get(vein);
    if (!list) return [];
    let n = 0;
    for (const u of list) if (!u.dead && u.order.type === 'mine' && u.order.target === vein) list[n++] = u;
    list.length = n;
    return list;
  }

  /** Room for one more miner at this vein for this side. */
  room(vein: Building, rule: CarryRule) {
    return vein.key === 'goldmine' && !vein.dead && vein.gold > 0 && this.minersAt(vein).length < rule.miners;
  }

  /** How much a worker carries, for the HUD and its look. */
  load(u: Unit) {
    return this.trips.get(u)?.load ?? 0;
  }

  /** Gold a second the side's miners have been carrying home lately. */
  income(team: Team) {
    return this.rate[team];
  }

  /** The `mine` order: dig a load at the vein, carry it to the nearest drop, go again. */
  mine(u: Unit, dt: number) {
    const o = u.order;
    if (o.type !== 'mine') return;
    const g = this.game;
    const rule = this.rule(u);
    const vein = o.target;
    if (!rule) return u.idle();
    let s = this.trips.get(u);
    if (!s) this.trips.set(u, (s = { load: 0, home: false, repath: 0, drop: null }));
    const list = this.miners.get(vein) ?? [];
    if (!list.includes(u)) {
      // a full vein turns a newcomer away to the nearest with room, or leaves it idle
      if (this.minersAt(vein).length >= rule.miners || vein.dead || vein.gold <= 0) {
        const next = this.nearestVein(u, rule);
        if (next && next !== vein) return u.command({ type: 'mine', target: next });
        if (u.team === g.localTeam) g.notify(u.team as Team, vein.gold > 0 ? `The ${vein.name} has all the miners it takes` : `The ${vein.name} is worked out`, 'warn');
        return s.load > 0 ? this.goHome(u, s, rule, dt) : u.idle();
      }
      list.push(u);
      this.miners.set(vein, list);
    }
    if (s.home || s.load >= rule.load - 1e-6) return this.goHome(u, s, rule, dt);
    if (vein.dead || vein.gold <= 0) {
      if (s.load > 0) return this.goHome(u, s, rule, dt);
      const next = this.nearestVein(u, rule);
      return next ? u.command({ type: 'mine', target: next }) : u.idle();
    }
    if (!u.nearBuilding(vein)) return this.walk(u, s, vein, dt);
    u.path = STILL;
    u.anim.work = (g.time % 0.8) / 0.8;
    const k = seamYield(g, vein);
    const take = Math.min(rule.dig * k * dt, rule.load - s.load, vein.gold);
    const before = vein.gold;
    vein.gold -= take;
    s.load += take;
    if (k > 1) seamMined(g, u.team, take);
    if (before > VEIN.warn && vein.gold <= VEIN.warn) this.tell(u, vein, `The ${vein.name} is running thin: ${Math.round(vein.gold)} gold left`, 'warn');
    if (vein.gold <= 1e-6) {
      vein.gold = 0;
      this.tell(u, vein, `The ${vein.name} is worked out: mine a new vein`, 'bad');
    }
    if (s.load >= rule.load - 1e-6 || vein.gold <= 0) {
      u.anim.work = -1;
      s.home = true;
      s.repath = 0;
    }
  }

  /** Walk the load to the nearest drop and pay it in. */
  private goHome(u: Unit, s: Trip, rule: CarryRule, dt: number) {
    s.home = true;
    if (!s.drop || s.drop.dead || s.repath <= 0) s.drop = this.dropFor(u, rule);
    const drop = s.drop;
    if (!drop) return;
    if (!u.nearBuilding(drop)) return this.walk(u, s, drop, dt);
    const g = this.game;
    const p = g.players[u.team as Team];
    const amt = s.load * p.harvestBonus;
    p.gold += amt;
    p.stats.gold += amt;
    this.carried[p.team] += amt;
    if (amt > 0) count(g, p.team, DROPPED);
    if (u.team === g.localTeam && amt >= 1) {
      u.aimPoint(tmp);
      g.fx.floatText(tmp.setY(tmp.y + 1.2), `+${Math.round(amt)}`, '#f0d060');
    }
    s.load = 0;
    s.home = false;
    s.repath = 0;
    s.drop = null;
    // its vein ran dry while it walked: on to the nearest with room, or rest here
    const o = u.order;
    if (o.type === 'mine' && (o.target.dead || o.target.gold <= 0)) {
      const next = this.nearestVein(u, rule);
      if (next) u.command({ type: 'mine', target: next });
      else u.idle();
    }
  }

  private walk(u: Unit, s: Trip, b: Building, dt: number) {
    s.repath -= dt;
    if (u.moving && s.repath > 0) return;
    s.repath = 2;
    u.goAdjacent(b);
  }

  /** The nearest of the side's finished drop sites. */
  private dropFor(u: Unit, rule: CarryRule): Building | null {
    let best: Building | null = null,
      bd = Infinity;
    for (const b of this.game.players[u.team as Team].buildings) {
      if (b.dead || !b.built || !rule.drops.includes(b.key)) continue;
      const d = b.distTo(u.pos.x, u.pos.z);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  /** The nearest vein with gold and room, within reach of one of the side's drops. */
  nearestVein(u: Unit, rule: CarryRule): Building | null {
    let best: Building | null = null,
      bd = Infinity;
    for (const e of this.game.entities) {
      if (!(e instanceof Building) || !this.room(e, rule)) continue;
      const d = e.distTo(u.pos.x, u.pos.z);
      if (d < bd && d < 24) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  private tell(u: Unit, vein: Building, text: string, kind: 'warn' | 'bad') {
    const g = this.game;
    g.notify(u.team as Team, text, kind);
    if (u.team === g.localTeam) g.alerts.push({ x: vein.cx, z: vein.cz, t: g.time });
  }

  /** Once a step: the income rate, smoothed over ten seconds as the Gnash's haul is. */
  tick(dt: number) {
    this.rateT += dt;
    if (this.rateT < 10) return;
    for (let t = 0; t < this.rate.length; t++) {
      this.rate[t] += (this.carried[t] / this.rateT - this.rate[t]) / 3;
      this.carried[t] = 0;
    }
    this.rateT = 0;
  }
}
