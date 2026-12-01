/**
 * The Free Companies' mechanics, kept apart from the shared systems that call into them: bounty on
 * every kill, shares (rank by kills), hiring the brood once a lair falls, camps that pack into wagons
 * and move, caltrops, and the tallymen's and the captain's spells.
 */
import * as THREE from 'three';
import { NEUTRAL, TRIBUTE, buildingDef, isSeat, unitDef, type BuildingKey, type SpellKey, type Team } from './defs';
import type { Game } from './Game';
import { Building, type QueueItem } from '../entities/Building';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import { TILE, tc, toTile } from '../world/GameMap';
import { dhypot } from './dmath';
import { rankPips, caltropsMesh } from '../pixel/companies';

const tmp = new THREE.Vector3();

/** Gold for a kill: a share of the victim's price, flat sums for the wilds and a foe's tribute. */
export const BOUNTY = { share: 0.15, monster: 60, lair: 600, wagon: TRIBUTE };

/** Shares: a soldier's rank by kills, on the metal ladder. Gold rank is the captain's alone. */
export const RANKS = [
  { name: '', at: 0, mul: 1, armor: 0, regen: 0 },
  { name: 'Iron', at: 2, mul: 1.15, armor: 0, regen: 0 },
  { name: 'Bronze', at: 5, mul: 1.3, armor: 1, regen: 0 },
  { name: 'Silver', at: 10, mul: 1.5, armor: 1, regen: 0.012 },
  { name: 'Gold', at: 1e9, mul: 1.5, armor: 2, regen: 0.012 },
];
const IRON = 1,
  GOLD_RANK = 4;

/** Packing a camp takes a few seconds; setting it up again takes ten. */
export const PACK = { pack: 5, unpack: 10 };
/** Buildings that stay where they are dug in. */
const ROOTED = new Set<BuildingKey>(['mineworks', 'leywell', 'wall', 'thicket', 'grove']);

export const SPELL = { appraise: 15, appraiseMul: 1.25, pay: 150, payHeal: 50, writHp: 0.3, doublePay: 15, haste: 1.3, caltropsCost: 100, caltropsFor: 60, slow: 0.6 };

interface Packed {
  key: BuildingKey;
  hp: number;
  queue: QueueItem[];
  rally: THREE.Vector3 | null;
  /** Where the wagon is headed to set up, if anywhere. */
  at: { tx: number; tz: number } | null;
}

interface Field {
  tx: number;
  tz: number;
  team: Team;
  until: number;
  mesh: THREE.Object3D | null;
}

/** Does this belong to a Free Company? By its side, not its make: a lairbreaker another people hires earns no bounty or shares. */
export const isCompany = (e: Entity | null | undefined) => !!e && e.team !== NEUTRAL && e.game.players[e.team].faction === 'coin';

export class Companies {
  /** Camp wagons and what they carry. */
  private packed = new Map<Unit, Packed>();
  /** Buildings packing up, and when they're done. */
  private packing = new Map<Building, number>();
  /** Buildings being set up from a wagon, with what to give back when they stand. */
  private unpacking = new Map<Building, Packed>();
  /** Foes the tallymen have priced, and until when. */
  private marks = new Map<Entity, number>();
  /** Captain Nell's Double Pay, per side. */
  private doublePay = new Map<Team, { until: number; captain: Unit }>();
  private fields: Field[] = [];
  private tickT = 0;

  constructor(private g: Game) {}

  // -------------------------------------------------------------------------
  // Bounty and shares

  onDeath(e: Entity, killer: Entity | null) {
    const g = this.g;
    if (e instanceof Unit && e.key === 'camp') this.packed.delete(e);
    this.marks.delete(e);
    if (!killer || !isCompany(killer) || killer.team === e.team) return;
    const team = killer.team as Team;
    const p = g.players[team];
    // a fallen lair's brood will work for whoever broke it
    if (e instanceof Building && e.key === 'lair' && !p.researched.has('brood')) {
      p.researched.add('brood');
      g.notify(team, 'The brood will take our coin now: trolls and wargs for hire at the Muster Post', 'good');
    }
    let gold = this.bounty(e);
    if (!gold) return;
    if ((this.marks.get(e) ?? -1) > g.time || this.paidDouble(killer)) gold *= 2;
    gold = Math.round(gold);
    p.gold += gold;
    p.stats.gold += gold;
    if (team === g.localTeam && g.isVisible(e)) g.fx.floatText(e.pos.clone().setY(e.pos.y + 1.6), `+${gold}`, '#ffd36a');
    if (killer instanceof Unit && e instanceof Unit && !e.def.lifetime) this.share(killer);
  }

  private bounty(e: Entity): number {
    if (e instanceof Unit) {
      if (e.def.lifetime || e.key === 'critter') return 0;
      if (e.def.monster) return BOUNTY.monster;
      if (e.key === 'wagon') return BOUNTY.wagon;
      if (e.team === NEUTRAL) return 0;
      const camp = this.packed.get(e);
      if (camp) return buildingDef(e.faction, camp.key).cost.gold * BOUNTY.share;
      return unitDef(e.faction, e.key).cost.gold * BOUNTY.share;
    }
    const b = e as Building;
    if (b.key === 'lair') return BOUNTY.lair;
    if (b.team === NEUTRAL || b.key === 'thicket') return 0;
    return buildingDef(b.faction, b.key).cost.gold * BOUNTY.share;
  }

  /** A kill earns a soldier a share; enough shares and it ranks up. */
  private share(u: Unit) {
    if (u.isWorker || u.key === 'camp' || u.rank >= GOLD_RANK) return;
    u.kills++;
    while (u.rank < 3 && u.kills >= RANKS[u.rank + 1].at) this.setRank(u, u.rank + 1);
  }

  setRank(u: Unit, rank: number) {
    u.rank = rank;
    const max = Math.round(u.def.hp * RANKS[rank].mul);
    u.hp = Math.min(max, u.hp + max - u.maxHp);
    u.maxHp = max;
    if (this.g.opts.headless) return;
    const old = u.model.root.getObjectByName('pips');
    if (old) u.model.root.remove(old);
    const pips = rankPips(rank, u.model.height);
    pips.name = 'pips';
    u.model.root.add(pips);
    if (u.team === this.g.localTeam && rank < GOLD_RANK) this.g.notify(u.team as Team, `${u.name} made ${RANKS[rank].name} rank`, 'good');
  }

  /** A new soldier: the Lairbreaker and anyone trained near the captain start at Iron rank; she is Gold rank. */
  trained(u: Unit, from: Building) {
    if (!isCompany(u)) return;
    if (u.key === 'captain') return this.setRank(u, GOLD_RANK);
    if (u.isWorker || u.key === 'camp') return;
    const nell = this.g.players[u.team as Team].units.find((c) => c.key === 'captain' && !c.dead && !c.hidden);
    if (u.def.hunter || (nell && from.distTo(nell.pos.x, nell.pos.z) < 8 * TILE)) {
      u.kills = Math.max(u.kills, RANKS[IRON].at);
      this.setRank(u, IRON);
    }
  }

  /** What a blow is worth: rank, a hunter against monsters and champions, a priced foe. */
  strikeMul(u: Unit, t: Entity | null) {
    let m = RANKS[u.rank].mul;
    if (t && u.def.hunter && t instanceof Unit && (t.def.monster || t.def.hero || t.def.lifetime)) m *= 2;
    if (t && this.marks.size && (this.marks.get(t) ?? -1) > this.g.time) m *= SPELL.appraiseMul;
    return m;
  }

  /** Double Pay hurries the blows of everyone near the captain. */
  haste(u: Unit) {
    return this.paidDouble(u) ? SPELL.haste : 1;
  }

  rankArmor(u: Unit) {
    return RANKS[u.rank].armor;
  }

  private paidDouble(e: Entity) {
    if (!this.doublePay.size) return false;
    const dp = this.doublePay.get(e.team as Team);
    return !!dp && dp.until > this.g.time && !dp.captain.dead && dhypot(dp.captain.pos.x - e.pos.x, dp.captain.pos.z - e.pos.z) <= 5 * TILE;
  }

  /** Caltrops slow a foe's land units to 60%. */
  slow(u: Unit) {
    if (!this.fields.length || u.domain !== 'land') return 1;
    const tx = toTile(u.pos.x),
      tz = toTile(u.pos.z);
    for (const f of this.fields) if (f.team !== u.team && Math.abs(tx - f.tx) <= 1 && Math.abs(tz - f.tz) <= 1) return SPELL.slow;
    return 1;
  }

  // -------------------------------------------------------------------------
  // The camp moves

  /** Why `pack` would refuse, or null. */
  packError(b: Building): string | null {
    if (!isCompany(b) || b.dead) return 'Cannot pack that';
    if (!b.built) return 'Still going up';
    if (ROOTED.has(b.key)) return 'That stays dug in';
    if (this.packing.has(b)) return 'Already packing';
    return null;
  }

  pack(b: Building) {
    const err = this.packError(b);
    if (err) return err;
    this.packing.set(b, this.g.time + PACK.pack);
    b.packAt = this.g.time;
    return null;
  }

  /** Unpacking a wagon at (tx,tz): it drives there and sets up. */
  unpack(w: Unit, tx: number, tz: number): string | null {
    const c = this.packed.get(w);
    if (!c) return null;
    if (!this.g.canPlace(w.team as Team, c.key, tx, tz, w)) return 'Cannot set up there';
    const size = buildingDef('coin', c.key).size;
    c.at = { tx, tz };
    w.command({ type: 'move', x: (tx + size / 2) * TILE, z: (tz + size / 2) * TILE });
    return null;
  }

  /** What a wagon carries (for the HUD and the AI). */
  cargo(w: Unit): BuildingKey | null {
    return this.packed.get(w)?.key ?? null;
  }

  /** A side that still has a camp on the road isn't beaten. */
  hasCamp(team: Team) {
    for (const w of this.packed.keys()) if (w.team === team && !w.dead) return true;
    return false;
  }

  private finishPacking(b: Building) {
    const g = this.g;
    const c: Packed = { key: b.key, hp: b.hp, queue: b.queue, rally: b.rally, at: null };
    const sel = b.selected;
    b.queue = [];
    b.wither();
    const w = g.spawnUnit('camp', b.team as Team, 'coin', b.cx, b.cz);
    w.maxHp = b.maxHp;
    w.hp = c.hp;
    this.packed.set(w, c);
    if (sel && b.team === g.localTeam) {
      g.selection.push(w);
      w.setSelected(true);
    }
  }

  private setUp(w: Unit, c: Packed) {
    const g = this.g;
    const at = c.at!;
    w.hp = 0;
    w.dead = true;
    w.setSelected(false);
    g.deselect(w);
    w.dispose();
    this.packed.delete(w);
    const b = g.spawnBuilding(c.key, w.team as Team, 'coin', at.tx, at.tz, false);
    b.hp = c.hp;
    this.unpacking.set(b, c);
  }

  // -------------------------------------------------------------------------
  // Spells

  /** A tallyman's, a captain's or a camp hand's spell. Returns false to refund the caster's mana. */
  cast(caster: Unit, spell: SpellKey, target: Entity | null, x: number, z: number): boolean {
    const g = this.g;
    const team = caster.team as Team;
    const p = g.players[team];
    const no = (why: string) => {
      if (team === g.localTeam) g.notify(team, why, 'warn');
      return false;
    };
    switch (spell) {
      case 'appraise':
        if (!target || target.dead) return false;
        this.marks.set(target, g.time + SPELL.appraise);
        if (g.isVisible(target)) g.fx.floatText(target.pos.clone().setY(target.pos.y + 1.8), 'Appraised', '#ffd36a');
        return true;
      case 'paywounded': {
        if (p.gold < SPELL.pay) return no('Not enough gold to pay the wounded');
        p.gold -= SPELL.pay;
        for (const e of g.spatial.query(x, z, 3 * TILE)) {
          if (!(e instanceof Unit) || e.dead || e.hidden || e.team !== team || e.hp >= e.maxHp || dhypot(e.pos.x - x, e.pos.z - z) > 2 * TILE) continue;
          e.hp = Math.min(e.maxHp, e.hp + SPELL.payHeal);
          if (g.isVisible(e)) g.fx.healSwirl(e.aimPoint(tmp));
        }
        return true;
      }
      case 'writ': {
        if (!(target instanceof Building) || target.dead || target.team === NEUTRAL || target.team === team) return no('Only an enemy building can be seized');
        if (isSeat(target.key) || target.hp > target.maxHp * SPELL.writHp || !target.built || target.def.monster) return no('The writ needs a building under 30% health, and not a seat');
        this.seize(target, team);
        return true;
      }
      case 'doublepay':
        this.doublePay.set(team, { until: g.time + SPELL.doublePay, captain: caster });
        if (g.isVisible(caster)) g.fx.floatText(caster.pos.clone().setY(caster.pos.y + 2), 'Double pay!', '#ffd36a');
        return true;
      case 'caltrops': {
        if (p.gold < SPELL.caltropsCost) return no('Not enough gold for caltrops');
        p.gold -= SPELL.caltropsCost;
        const f: Field = { tx: toTile(x), tz: toTile(z), team, until: g.time + SPELL.caltropsFor, mesh: null };
        if (!g.opts.headless) {
          f.mesh = caltropsMesh();
          f.mesh.position.set(tc(f.tx), g.map.heightAt(tc(f.tx), tc(f.tz)) + 0.04, tc(f.tz));
          g.scene.add(f.mesh);
        }
        this.fields.push(f);
        return true;
      }
      default:
        return true;
    }
  }

  /** The writ's paperwork: the building changes hands and keeps its damage. */
  private seize(b: Building, team: Team) {
    const g = this.g;
    const was = g.players[b.team as Team];
    const i = was.buildings.indexOf(b);
    if (i >= 0) was.buildings.splice(i, 1);
    const hp = b.hp / b.maxHp;
    b.queue = [];
    b.wither();
    const nb = g.spawnBuilding(b.key, team, g.players[team].faction, b.tx, b.tz, true);
    nb.hp = Math.max(1, nb.maxHp * hp);
    g.notify(team, `${nb.name} seized`, 'good');
    g.notify(was.team, `${b.name} seized by writ`, 'bad');
  }

  // -------------------------------------------------------------------------

  tick(dt: number) {
    const g = this.g;
    for (const [b, t] of this.packing) {
      if (b.dead) this.packing.delete(b);
      else if (g.time >= t) {
        this.packing.delete(b);
        this.finishPacking(b);
      }
    }
    for (const [b, c] of this.unpacking) {
      if (b.dead) {
        this.unpacking.delete(b);
        continue;
      }
      const hp = b.hp;
      b.construct((dt * b.def.time) / PACK.unpack);
      b.hp = hp;
      if (b.built) {
        b.queue = c.queue;
        b.rally = c.rally;
        this.unpacking.delete(b);
      }
    }
    this.tickT += dt;
    if (this.tickT < 1) return;
    const step = this.tickT;
    this.tickT = 0;
    // a wagon that has reached its spot sets up once the ground is clear
    for (const [w, c] of this.packed) {
      if (!c.at || w.dead || w.moving) continue;
      const size = buildingDef('coin', c.key).size;
      const near = dhypot(w.pos.x - (c.at.tx + size / 2) * TILE, w.pos.z - (c.at.tz + size / 2) * TILE) < size * TILE;
      if (near && g.canPlace(w.team as Team, c.key, c.at.tx, c.at.tz, w)) this.setUp(w, c);
      else if (w.order.type === 'idle') {
        if (w.team === g.localTeam) g.notify(w.team as Team, 'The camp cannot set up there', 'warn');
        c.at = null;
      }
    }
    // Silver and Gold rank mend as they go
    for (const p of g.players) {
      if (p.faction !== 'coin') continue;
      for (const u of p.units) {
        const r = RANKS[u.rank].regen;
        if (r && !u.dead && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * r * step);
      }
    }
    for (const [e, t] of this.marks) if (t <= g.time || e.dead) this.marks.delete(e);
    for (const [t, dp] of this.doublePay) if (dp.until <= g.time) this.doublePay.delete(t);
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const f = this.fields[i];
      if (f.until > g.time) continue;
      if (f.mesh) g.scene.remove(f.mesh);
      this.fields.splice(i, 1);
    }
  }
}
