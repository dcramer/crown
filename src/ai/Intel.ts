/**
 * What an AI side knows of its foes: only what its own (and allied) eyes have seen. No map-hack.
 *
 * Every sweep, each of the side's units and buildings looks around it, at its own sight reach and under
 * the same detection rules the soldiers fight by (`Game.detected`: woods, Nightsight, stealth). Foe
 * buildings seen are remembered until a sweep finds them gone; foe soldiers are remembered as last seen
 * (where, how hurt, when: a `Seen`), never as they are now, and forgotten when seen to fall or after five
 * minutes. Callers read a remembered soldier's place and health from its `Seen`, never from its unit, and
 * a remembered building's fall from the sweep, never from `dead`. The foe's start is known from the
 * outset, as in any RTS. Deterministic: it reads sim state only, in entity order.
 */
import type { Game } from '../core/Game';
import type { Team } from '../core/defs';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { TILE } from '../world/GameMap';

/** How long a sighted soldier keeps counting toward a foe's army estimate (seconds). */
const UNIT_MEMORY = 90;
/** How long a soldier is remembered at all: a foe's army at home, out of sight, still counts when weighing a push. */
const LONG_MEMORY = 300;
/** Seen in the last sweep or two (a sweep every 2 s): where it stands now is known, not guessed. */
const FRESH = 4.5;

/**
 * A foe soldier as this side last saw it. `u` is for what anyone knows on sight (its kind, people, armour, its
 * full health) and for an order while it's in view (`Intel.fresh`); never for where it is now or whether it lives.
 */
export interface Seen {
  u: Unit;
  x: number;
  z: number;
  hp: number;
  t: number;
  /** An eye has since fallen on (x, z) and it wasn't there: it lives, as far as we know, but not there. */
  gone: boolean;
}

export class Intel {
  /** Foe buildings seen, still believed standing. */
  private buildings = new Set<Building>();
  /** Foe soldiers seen, as last seen. */
  private units = new Map<Unit, Seen>();

  constructor(
    private game: Game,
    private team: Team,
  ) {}

  /** Look through every eye the side has (call about once a second). */
  sweep() {
    const g = this.game;
    this.cache.clear();
    for (const e of g.entities) {
      if (e.dead || !g.allied(e.team, this.team)) continue;
      if (e instanceof Unit && e.hidden) continue;
      const r = (e instanceof Building ? e.sight + e.size / 2 : (e as Unit).seeing) * TILE;
      for (const o of g.spatial.query(e.pos.x, e.pos.z, r + 4)) this.look(e, o, r);
    }
    // what is remembered but has gone (razed, or slain) is forgotten once an eye falls on its spot
    for (const b of this.buildings) if (b.dead && this.inSight(b.cx, b.cz)) this.buildings.delete(b);
    // (a soldier is known to have fallen only if an eye is on where it fell)
    for (const [u, s] of this.units) {
      if (g.time - s.t > LONG_MEMORY || (u.dead && this.inSight(u.pos.x, u.pos.z))) this.units.delete(u);
      else if (s.t < g.time && !s.gone && this.inSight(s.x, s.z)) s.gone = true;
    }

    for (const t of g.foes(this.team)) {
      const st = g.map.starts[t];
      if (st && this.inSight((st.tx + 2) * TILE, (st.tz + 2) * TILE)) this.scouted.add(t);
    }
    // where a foe could have built out of sight: every vein, ley stone and village, and when we last looked
    if (!this.sites.length) for (const s of [...g.map.mines, ...g.map.leys, ...g.map.villages]) this.sites.push({ x: (s.tx + 1.5) * TILE, z: (s.tz + 1.5) * TILE, t: -1 });
    for (const s of this.sites) if (this.inSight(s.x, s.z)) s.t = g.time;
  }
  private sites: { x: number; z: number; t: number }[] = [];
  /** The place to search for a foe that has no building we know of: the site looked at least recently, nearest first. */
  searchPoint(x: number, z: number): { x: number; z: number } | null {
    let best: { x: number; z: number; t: number } | null = null,
      bs = Infinity;
    for (const s of this.sites) {
      const score = s.t * 4 + Math.abs(s.x - x) + Math.abs(s.z - z);
      if (score < bs) {
        bs = score;
        best = s;
      }
    }
    return best;
  }
  /** Has an eye of ours fallen on the vein, stone or village at (x, z)? */
  looked(x: number, z: number) {
    return this.sites.some((s) => s.t >= 0 && Math.abs(s.x - x) < 1 && Math.abs(s.z - z) < 1);
  }
  /** Foes whose start this side has laid eyes on. */
  private scouted = new Set<number>();
  /** Has this side seen where `team` started? (Until then, no known buildings means "not found yet".) */
  startScouted(team: number) {
    return this.scouted.has(team);
  }

  private look(eye: Entity, o: Entity, r: number) {
    const g = this.game;
    if (o.dead || o.team === eye.team || g.allied(o.team, this.team) || !g.foes(this.team).includes(o.team as Team)) return;
    if (o.distTo(eye.pos.x, eye.pos.z) > r) return;
    if (o instanceof Building) {
      if (g.detected(o, this.team)) this.buildings.add(o);
    }
    else if (o instanceof Unit && !o.hidden && g.detected(o, this.team)) {
      let s = this.units.get(o);
      if (!s) this.units.set(o, (s = { u: o, x: 0, z: 0, hp: 0, t: 0, gone: false }));
      s.x = o.pos.x;
      s.z = o.pos.z;
      s.hp = o.hp;
      s.t = g.time;
      s.gone = false;
    }
  }

  private inSight(x: number, z: number) {
    const g = this.game;
    for (const e of g.spatial.query(x, z, 30)) {
      if (e.dead || !g.allied(e.team, this.team) || (e instanceof Unit && e.hidden)) continue;
      const r = (e instanceof Building ? e.sight + e.size / 2 : (e as Unit).seeing) * TILE;
      if (e.distTo(x, z) <= r) return true;
    }
    return false;
  }

  /** Known to have fallen: an eye is on where it stood (or a sweep already found it gone). A fall out of sight isn't known. */
  razed(b: Building) {
    return b.dead && (!this.buildings.has(b) || this.inSight(b.cx, b.cz));
  }

  /** Answers worked out once per sweep
 (the AI asks the same questions many times a think). Read-only to callers. */
  private cache = new Map<string, Building[] | Seen[]>();

  /** The buildings of `team` this side believes stand (a razed one lingers until seen gone). */
  buildingsOf(team: number): Building[] {
    const k = `b${team}`;
    let out = this.cache.get(k) as Building[] | undefined;
    if (!out) this.cache.set(k, (out = [...this.buildings].filter((b) => b.team === team)));
    return out;
  }

  /** Land soldiers of `team` seen in the last minute and a half (`memory`: or longer; `FRESH`: in view now). */
  armyOf(team: number, memory = UNIT_MEMORY): Seen[] {
    const k = `a${team}:${memory}`;
    let out = this.cache.get(k) as Seen[] | undefined;
    if (out) return out;
    const t0 = this.game.time - memory;
    out = [];
    for (const s of this.units.values()) {
      const u = s.u;
      if (s.t >= t0 && u.team === team && !u.isWorker && u.domain === 'land' && u.key !== 'wagon' && u.key !== 'critter') out.push(s);
    }
    this.cache.set(k, out);
    return out;
  }

  /** Every unit of `team` in view now (workers and flyers too), as seen this sweep or the last. */
  inView(team: number): Seen[] {
    const k = `v${team}`;
    let out = this.cache.get(k) as Seen[] | undefined;
    if (out) return out;
    out = this.unitsOf(team, FRESH).filter((s) => !s.gone);

    this.cache.set(k, out);
    return out;
  }

  /** Seen in the last sweep or two: where it stands now is known, not guessed. */
  fresh(u: Unit) {
    const s = this.units.get(u);
    return s !== undefined && this.game.time - s.t < FRESH;
  }

  /** Every foe unit seen in the last minute and a half (workers too), for hunting stragglers. */
  unitsOf(team: number, memory = UNIT_MEMORY): Seen[] {
    const t0 = this.game.time - memory;
    const out: Seen[] = [];
    for (const s of this.units.values()) if (s.t >= t0 && s.u.team === team) out.push(s);
    return out;
  }
}
