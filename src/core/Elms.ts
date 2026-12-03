/**
 * The Night Elms' living economy and their ultimate (docs/factions/thornwild.md): Moonwells that store the night's
 * light and spend it mending their own, Whisps drawing aether from the trees, the Whisp's Detonate, and the
 * Priestess of the Gloam's Starfell. The rest of their rules are in Wild.ts; uprooting is Companies' pack and unpack.
 */
import { Vec3 } from './vec';
import type { Stage } from '../pixel/mwBuildings';
import { NEUTRAL, SPELLS, UNITS, type Team } from './defs';
import { ANCIENTS } from './Companies';
import type { Game } from './Game';
import type { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import { N, TILE, toTile } from '../world/GameMap';
import { announce } from './announce';
import { count, defineUsage } from './usage';

/** The numbers, in one place for the balance passes. */
export const ELMS = {
  /** A Moonwell's store: what it holds, what it starts with, what it gathers a second (twice that at night). */
  well: { max: 300, start: 100, fill: 1.2, reach: 4, hp: 10, mana: 5 },
  /** A Whisp parked in a tree draws this much aether a second; only so many trees count for a side. */
  whisp: { aether: 0.12, trees: 10 },
  /** Starfell: the dark before it, how long it falls, how often a star lands, what each does, what breaks it. */
  starfell: { warn: 2, length: 25, every: 1.5, damage: 45, breaks: 150 },
  /** Seconds a Druid of the Clause takes to change shape, either way. */
  shift: 2,
};

const WHISP_AETHER = defineUsage({ id: 'whisps.aether', about: 'aether Whisps drew resting in the trees', people: 'wild', after: 10, min: 30 });
const BEARS = defineUsage({ id: 'bears.shifted', about: 'Druids of the Clause shifted into bear shape', people: 'wild', after: 15, min: 0.5 });
const DETONATED = defineUsage({ id: 'whisps.detonated', about: 'Whisps detonated', people: 'wild', after: 12, min: 0.1 });
const WITH_WARDEN = defineUsage({ id: 'starfell.warden', about: 'Starfells called with the Green Warden beside her', people: 'wild', after: 20, min: 0.1 });
const STARFELL = defineUsage({ id: 'starfell.called', about: 'Starfells called', people: 'wild', unit: 'priestess', after: 20, min: 0.25 });

const tmp = new Vec3();

interface Fall {
  priestess: Unit;
  /** When it was called (the sky starts to darken), the first star, and the end. */
  called: number;
  start: number;
  until: number;
  next: number;
  /** Damage she has taken since she began, against the break. */
  taken: number;
  lastHp: number;
}

export class Elms {
  /** Each Moonwell's store, in insertion (sim) order. */
  private wells = new Map<Building, number>();
  private falls: Fall[] = [];
  private wellT = 0;
  private trees = new Set<number>();

  constructor(private g: Game) {}

  // -------------------------------------------------------------------------
  // Moonwells

  /** A Moonwell's store from 0 to 1 (the art dims the pool as it empties). */
  wellFill(b: Building) {
    return (this.wells.get(b) ?? ELMS.well.start) / ELMS.well.max;
  }

  /** The look a Moonwell shows for its store: its pool dims in a few steps as it empties (view only). */
  wellLook(b: Building): Stage {
    const f = this.wellFill(b);
    return f >= 0.5 ? 'built' : f >= 0.25 ? 'wane' : f >= 0.06 ? 'low' : 'dry';
  }

  /** Once a second: each grown Moonwell gathers light and tops up the hurt and drained of its side nearby. */
  private moonwells(step: number) {
    const g = this.g,
      W = ELMS.well;
    const fill = W.fill * (g.phase === 'night' ? 2 : 1) * step;
    for (const [b] of this.wells) if (b.dead) this.wells.delete(b);
    for (const p of g.players) {
      if (p.faction !== 'wild') continue;
      for (const b of p.buildings) {
        if (b.key !== 'farm' || b.dead || !b.built) continue;
        let store = Math.min(W.max, (this.wells.get(b) ?? W.start) + fill);
        const reach = (W.reach + b.size / 2) * TILE;
        for (const e of g.spatial.query(b.cx, b.cz, reach + 2)) {
          if (store < 1) break;
          if (e.dead || e.team !== b.team || e.distTo(b.cx, b.cz) > reach) continue;
          // the ancients drink too, rooted or walking: health only, the same 10 a second
          if (!(e instanceof Unit)) {
            const a = e as Building;
            if (!a.built || !ANCIENTS.has(a.key)) continue;
            const hp = Math.min(e.maxHp - e.hp, W.hp * step, store);
            if (hp > 0) {
              e.hp += hp;
              store -= hp;
            }
            continue;
          }
          if (e.hidden) continue;
          const hp = Math.min(e.maxHp - e.hp, W.hp * step, store);
          if (hp > 0) {
            e.hp += hp;
            store -= hp;
          }
          const mana = Math.min(e.maxMana - e.mana, W.mana * step, store);
          if (mana > 0) {
            e.mana += mana;
            store -= mana;
          }
          if ((hp > 0 || mana > 0) && g.isVisible(e)) g.fx.healSwirl(e.aimPoint(tmp), true);
        }
        this.wells.set(b, store);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Whisps at the trees

  /** Aether a second a side's Whisps draw from the trees they rest in (each tree once; the woods are not felled). */
  whispAether(team: Team) {
    const g = this.g,
      p = g.players[team];
    if (p.faction !== 'wild') return 0;
    const trees = this.trees;
    trees.clear();
    for (const u of p.units) {
      if (u.dead || !u.isWorker || u.hidden || u.order.type !== 'idle' || u.moving) continue;
      const tx = toTile(u.pos.x),
        tz = toTile(u.pos.z);
      if (g.map.hasTree(tx, tz)) trees.add(tz * N + tx);
    }
    const a = Math.min(trees.size, ELMS.whisp.trees) * ELMS.whisp.aether;
    if (a) count(g, team, WHISP_AETHER, a);
    return a;
  }

  // -------------------------------------------------------------------------
  // Detonate

  /** The Whisp bursts: foe casters near it lose their aether, summoned things go home, and the Whisp is spent. */
  detonate(w: Unit, r: number) {
    const g = this.g;
    for (const e of g.spatial.query(w.pos.x, w.pos.z, r + 2)) {
      if (!(e instanceof Unit) || e.dead || e.hidden || e.team === NEUTRAL || g.allied(e.team, w.team) || e.distTo(w.pos.x, w.pos.z) > r) continue;
      if (e.def.lifetime) e.wither();
      else if (e.mana > 0) {
        e.mana = 0;
        if (g.isVisible(e)) g.fx.moonBurst(e.aimPoint(tmp), 6);
      }
    }
    count(g, w.team, DETONATED);
    w.aimPoint(tmp);
    if (g.isVisible(w)) g.fx.detonate(tmp);
    w.hp = 0;
    w.dead = true;
    w.setSelected(false);
    g.onDeath(w, null);
    w.dispose();
  }

  // -------------------------------------------------------------------------
  // The Druid of the Clause's bear shape (the `morph` command)

  shiftError(u: Unit): string | null {
    if (u.faction !== 'wild' || (u.key !== 'melee' && u.key !== 'bear')) return 'Cannot change shape';
    const p = this.g.players[u.team as Team];
    return u.key === 'melee' && !p.meets(UNITS.bear.requires) ? 'Requires the Tree of Aches' : null;
  }

  /** A Druid of the Clause takes bear shape, or a bear its druid's: the same wounds, and a moment's stillness while it changes. */
  shift(u: Unit): string | null {
    const err = this.shiftError(u);
    if (err) return err;
    const g = this.g;
    const into = u.key === 'melee' ? 'bear' : 'melee';
    const n = g.spawnUnit(into, u.team as Team, u.faction, u.pos.x, u.pos.z, u.heading);
    n.hp = Math.max(1, Math.round(n.maxHp * (u.hp / u.maxHp)));
    n.stun(ELMS.shift);
    if (u.selected && u.team === g.localTeam) {
      g.selection.push(n);
      n.setSelected(true);
    }
    for (const ai of g.ais) if (ai.player.team === u.team) ai.onTrained(n);
    if (into === 'bear') count(g, u.team as Team, BEARS);
    if (g.isVisible(n)) g.fx.moonBurst(n.aimPoint(tmp), 10);
    // gone without dying: no corpse, no kill
    u.hp = 0;
    u.dead = true;
    u.setSelected(false);
    g.deselect(u);
    u.dispose();
    return null;
  }

  // -------------------------------------------------------------------------
  // Starfell

  /** Is she calling the stars (or about to)? */
  falling(u: Unit) {
    return this.falls.some((f) => f.priestess === u);
  }

  /** The Priestess calls Starfell where she stands. False (refund) if she already is. */
  starfell(u: Unit) {
    const g = this.g,
      S = ELMS.starfell;
    if (this.falling(u)) return false;
    const start = g.time + S.warn;
    this.falls.push({ priestess: u, called: g.time, start, until: start + S.length, next: start, taken: 0, lastHp: u.hp });
    u.command({ type: 'idle' });
    const team = u.team as Team;
    count(g, team, STARFELL);
    if (g.isVisible(u)) g.fx.starfellCalled(u.id, u.pos, SPELLS.starfell.radius! * TILE, S.warn + S.length);
    if (g.players[team].units.some((w) => !w.dead && w.key === 'warden' && w.distTo(u.pos.x, u.pos.z) < 10 * TILE)) count(g, team, WITH_WARDEN);
    announce(g, {
      x: u.pos.x,
      z: u.pos.z,
      text: 'The sky darkens: stars are about to fall',
      textFor: (t) => (t === team ? 'Starfell: the Priestess calls down the stars' : 'The sky darkens: stars are about to fall'),
      reveal: S.warn + S.length,
      r: 8,
      color: 0xb8c8ff,
    });
    return true;
  }

  private fall(f: Fall) {
    const g = this.g,
      S = ELMS.starfell,
      u = f.priestess;
    const o = u.order.type;
    // she can't move while the stars fall: an order to move (not to attack) ends it, and so do enough wounds
    if (o === 'move' || o === 'cast') return false;
    if (u.hp < f.lastHp) f.taken += f.lastHp - u.hp;
    f.lastHp = u.hp;
    if (f.taken >= S.breaks) {
      g.notify(u.team as Team, 'Starfell is broken', 'warn');
      return false;
    }
    u.stun(0.2);
    if (g.time < f.next) return true;
    f.next += S.every;
    const r = SPELLS.starfell.radius! * TILE;
    const seen = g.isVisible(u);
    for (const e of g.spatial.query(u.pos.x, u.pos.z, r + 2)) {
      if (!(e instanceof Unit) || e.dead || e.hidden || e.key === 'critter' || g.allied(e.team, u.team) || e.distTo(u.pos.x, u.pos.z) > r) continue;
      e.damage(S.damage, u);
      if (seen || g.isVisible(e)) g.fx.starOn(e.pos);
    }
    if (seen) g.fx.starfall(u.pos.x, u.pos.z, r);
    return g.time < f.until;
  }

  /** Presentation: how far the sky has darkened for a Starfell (0 none … 0.75), seen by every side. */
  dark() {
    let d = 0;
    const t = this.g.time;
    for (const f of this.falls) d = Math.max(d, t < f.start ? (0.75 * (t - f.called)) / (f.start - f.called) : 0.75);
    return d;
  }

  // -------------------------------------------------------------------------

  tick(dt: number) {
    for (let i = this.falls.length - 1; i >= 0; i--) {
      const f = this.falls[i];
      if (f.priestess.dead || !this.fall(f)) this.falls.splice(i, 1);
    }
    this.wellT += dt;
    if (this.wellT < 1) return;
    const step = this.wellT;
    this.wellT = 0;
    this.moonwells(step);
  }

  /** For the state hash: what the stores hold. */
  hash() {
    let h = this.falls.length;
    for (const v of this.wells.values()) h = (Math.imul(h, 31) + Math.round(v * 16)) | 0;
    return h;
  }
}

