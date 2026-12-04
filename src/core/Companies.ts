/**
 * The Free Companies' mechanics, kept apart from the shared systems that call into them: bounty on
 * every kill, chevrons (veterancy by kills), camps that pack into wagons and move, and the tallymen's
 * and the captain's spells. The Company of Zeroes' squads, stakes, cover,
 * Retreat and Contracts are Company.ts, reached through `company`.
 */
import { Vec3 } from './vec';
import { NEUTRAL, TRIBUTE, buildingDef, isSeat, unitDef, type BuildingKey, type Faction, type SpellKey, type Team } from './defs';
import type { Game } from './Game';
import { Building, type QueueItem } from '../entities/Building';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import { TILE } from '../world/GameMap';
import { dhypot } from './dmath';
import { Nell } from './Nell';
import { Company } from './Company';
import { ITEMS, type ItemKey } from './items';
import { srand } from './rng';
import { count, defineUsage } from './usage';

/** Captain Nell on the field, hired or back from a fall (docs/BALANCE.md, "The AI has to play the feature"). */
const NELL_USE = defineUsage({ id: 'nell.fielded', unit: 'captain', about: 'times Captain Nell took the field (hired, or back from a fall)', people: 'coin', min: 1, after: 20 });

const tmp = new Vec3();

/** Gold for a kill: a share of the victim's price, flat sums for the wilds and a foe's tribute (a half of it is Renown too). */
const BOUNTY = { share: 0.08, monster: 40, lair: 400, wagon: TRIBUTE };

/**
 * Chevrons, the one veterancy ladder: kills earn them (a squad's kills are the squad's, and every man wears its
 * chevrons; a man alone counts his own). The last step is the captain's standing, not a chevron.
 */
export const RANKS = [
  { name: '', at: 0, mul: 1, armor: 0, regen: 0 },
  { name: 'One chevron', at: 4, mul: 1.1, armor: 0, regen: 0 },
  { name: 'Two chevrons', at: 10, mul: 1.2, armor: 1, regen: 0 },
  { name: 'Three chevrons', at: 20, mul: 1.35, armor: 1, regen: 0.012 },
  { name: 'Captain', at: 1e9, mul: 1.15, armor: 1, regen: 0.003 },
];
const ONE = 1,
  CAPTAIN = 4;

/** Packing a camp takes a few seconds; setting it up again takes ten (render/Looks.ts strikes the canvas over the first). */
export const PACK = { pack: 5, unpack: 10 };
/** Buildings that stay where they are dug in. */
const ROOTED = new Set<BuildingKey>(['mineworks', 'leywell', 'wall', 'thicket']);
/** The Night Elms' ancients (the seat, the Ancients of Woes, Lure and Wynd, the Prosecutor): they uproot, and how quick; Moonwells mend them (Elms.ts). */
export const ANCIENTS = new Set<BuildingKey>(['hall', 'keep', 'castle', 'barracks', 'arcane', 'aviary', 'tower']);
export const UPROOT = { pack: 2, unpack: 5 };
// (0.2: a sturdier Militia rushes less, and 0.25 sat right at what the AI does: balance round 5)
// (judged where the home is stormed: a random game seldom reaches the hall, and windows of them read 0.2 to 1.0 against
// a 0.2 floor; staged, 1.43 a game over 60, and a floor of 1 fails a ten-game window about one time in a hundred)
const UPROOTED = defineUsage({ id: 'ancients.uprooted', about: 'Night Elm ancients uprooted (to meet a rush or a raid, or to mend)', people: 'wild', min: 1, scenario: 'besieged' });

/** The Rimeswarm's Shrunken Colony pulls itself up quickly and roots slowly, on rime only (Rime.ts placement). */
export const CRAWL = { pack: 2, unpack: 8 };
const CRAWLED = defineUsage({ id: 'colonies.crawled', about: 'Shrunken Colonies that crawled and rooted again', people: 'rime', min: 0.1, after: 25 });

/**
 * Who packs up and moves: the Free Companies' camps into wagons, the Night Elms' ancients onto their roots, the
 * Gnash's Yurt into a Yak, a Shrunken Colony onto its claws.
 */
const movers = {
  coin: { unit: 'camp', times: PACK, can: (k: BuildingKey) => !ROOTED.has(k), no: 'That stays dug in' },
  wild: { unit: 'ancient', times: UPROOT, can: (k: BuildingKey) => ANCIENTS.has(k), no: 'Only an ancient can uproot' },
  // the Gnash's Construction Yurt packs into a Mobile Construction Yak (Gnash.ts)
  horn: { unit: 'camp', times: PACK, can: (k: BuildingKey) => isSeat(k), no: 'Only the Yurt packs' },
  rime: { unit: 'camp', times: CRAWL, can: (k: BuildingKey) => k === 'tower', no: 'Only a Shrunken Colony crawls' },
} as const;
const mover = (e: Entity) => (e.team === NEUTRAL ? undefined : e.faction === 'coin' || e.faction === 'wild' || e.faction === 'horn' || e.faction === 'rime' ? movers[e.faction] : undefined);

const SPELL = { appraise: 15, appraiseMul: 1.25, pay: 150, payHeal: 50, writHp: 0.3, doublePay: 15, haste: 1.3 };

interface Packed {
  key: BuildingKey;
  hp: number;
  queue: QueueItem[];
  rally: Vec3 | null;
  /** Where the wagon is headed to set up, if anywhere. */
  at: { tx: number; tz: number } | null;
}

/** Does this belong to a Free Company? By its side, not its make: a lairbreaker another people hires earns no bounty or shares. */
/** What a writ or a Drudge may take: a finished building, never a monster's lair or a Wonder (raised, never taken). */
export const seizable = (b: Building) => b.built && !b.def.monster && b.key !== 'wonder';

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
  private tickT = 0;
  /** Captain Nell's levels, skills and return (Nell.ts). */
  readonly nell: Nell;
  /** The Company of Zeroes: squads, stakes, cover, Retreat, Contracts (Company.ts). */
  readonly company: Company;

  constructor(private g: Game) {
    this.nell = new Nell(g);
    this.company = new Company(g);
  }

  // -------------------------------------------------------------------------
  // Bounty and chevrons

  onDeath(e: Entity, killer: Entity | null) {
    if (e instanceof Unit) this.packed.delete(e);
    this.marks.delete(e);
    this.nell.onDeath(e, killer);
    this.company.onDeath(e);
    if (!killer || !isCompany(killer) || killer.team === e.team) return;
    this.pay(e, killer.team as Team, killer);
  }

  /** A kill with no one to credit but the side (the Powder Battery's shells): its bounty and Renown all the same. */
  credit(e: Entity, team: Team) {
    if (e.team !== team && this.g.players[team].faction === 'coin') this.pay(e, team, null);
  }

  private pay(e: Entity, team: Team, killer: Entity | null) {
    const g = this.g;
    const p = g.players[team];
    let gold = this.bounty(e);
    if (!gold) return;
    if ((this.marks.get(e) ?? -1) > g.time || (killer && this.paidDouble(killer))) gold *= 2;
    gold *= g.items.bountyMul(team, e.pos.x, e.pos.z);
    gold = Math.round(gold);
    p.gold += gold;
    p.stats.gold += gold;
    this.company.earn(team, gold);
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

  /** A kill counts toward a soldier's chevrons (its squad's, if it has one). */
  private share(u: Unit) {
    if (u.isWorker || u.key === 'camp' || u.rank >= CAPTAIN) return;
    if (this.company.share(u)) return;
    u.kills++;
    while (u.rank < 3 && u.kills >= RANKS[u.rank + 1].at) this.setRank(u, u.rank + 1);
  }

  setRank(u: Unit, rank: number, quiet = false) {
    u.rank = rank;
    const max = Math.round(u.def.hp * RANKS[rank].mul);
    u.hp = Math.min(max, u.hp + max - u.maxHp);
    u.maxHp = max;
    if (!quiet && u.team === this.g.localTeam && rank < CAPTAIN) this.g.notify(u.team as Team, `${u.name}: ${RANKS[rank].name.toLowerCase()}`, 'good');
  }

  /**
   * A new soldier: the Lairbreaker starts with a chevron, and with Ledger Mind so does anyone trained near
   * the captain (two at its third rank). The captain stands above the chevrons and takes up her side's record.
   */
  trained(u: Unit, from: Building) {
    if (!isCompany(u)) return;
    if (u.key === 'captain') {
      this.setRank(u, CAPTAIN);
      count(this.g, u.team, NELL_USE);
      return this.nell.arrive(u);
    }
    if (u.key === 'camp') return;
    // (a Company's Pikeneers come as a squad too)
    if (u.isWorker) return void this.company.muster(u, from);
    const team = u.team as Team;
    const ledger = this.nell.rank(team, 'ledger');
    const nell = ledger ? this.g.players[team].units.find((c) => c.key === 'captain' && !c.dead && !c.hidden) : undefined;
    const rank = nell && from.distTo(nell.pos.x, nell.pos.z) < 8 * TILE ? (ledger >= 3 ? 2 : 1) : u.def.hunter ? ONE : 0;
    if (this.company.muster(u, from, rank)) return;
    if (rank) {
      u.kills = Math.max(u.kills, RANKS[rank].at);
      this.setRank(u, rank);
    }
  }

  /**
   * What a blow is worth: rank (and the captain's level), a hunter against monsters and champions, a
   * priced foe, Old Colours nearby. The captain's blow also marks its target for Dirty Fighting.
   */
  blow(u: Unit, t: Entity | null) {
    let m = RANKS[u.rank].mul * this.g.items.damageMul(u) * this.company.blow(u);
    if (u.key === 'captain' && isCompany(u)) {
      m *= this.nell.levelMul(u);
      this.nell.struck(u, t);
    }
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

  /** A man's pace: suppressed, or running home (Company.ts). */
  pace(u: Unit) {
    return this.company.pace(u);
  }

  // -------------------------------------------------------------------------
  // The camp moves

  /** Why `pack` would refuse, or null. */
  packError(b: Building): string | null {
    const m = mover(b);
    if (!m || b.dead) return 'Cannot pack that';
    if (!b.built) return 'Still going up';
    if (!m.can(b.key)) return m.no;
    if (this.packing.has(b)) return 'Already packing';
    return null;
  }

  pack(b: Building) {
    const err = this.packError(b);
    if (err) return err;
    this.packing.set(b, this.g.time + mover(b)!.times.pack);
    b.packAt = this.g.time;
    if (b.faction === 'wild') count(this.g, b.team, UPROOTED);
    return null;
  }

  /** Unpacking a wagon at (tx,tz): it drives there and sets up. */
  unpack(w: Unit, tx: number, tz: number): string | null {
    const c = this.packed.get(w);
    if (!c) return null;
    if (!this.g.canPlace(w.team as Team, c.key, tx, tz, w)) return 'Cannot set up there';
    const size = buildingDef(w.faction, c.key).size;
    c.at = { tx, tz };
    w.command({ type: 'move', x: (tx + size / 2) * TILE, z: (tz + size / 2) * TILE });
    return null;
  }

  /** What a wagon or an uprooted ancient carries (for the HUD and the AI). */
  cargo(w: Unit): BuildingKey | null {
    return this.packed.get(w)?.key ?? null;
  }

  /** Is this a camp being set up (or an ancient rooting) from a wagon? */
  settingUp(b: Building) {
    return this.unpacking.has(b);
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
    const w = g.spawnUnit(mover(b)!.unit, b.team as Team, b.faction, b.cx, b.cz);
    w.maxHp = b.maxHp;
    w.hp = c.hp;
    this.packed.set(w, c);
    if (sel && b.team === g.localTeam) {
      g.selection.push(w);
      w.setSelected(true);
    }
  }

  /** A wagon carrying `key`, packed and on the road (the Gnash's sidebar rolls a Yak out this way). */
  wagon(team: Team, faction: Faction, key: BuildingKey, x: number, z: number, hp?: number) {
    const w = this.g.spawnUnit('camp', team, faction, x, z);
    w.maxHp = buildingDef(faction, key).hp;
    w.hp = hp ?? w.maxHp;
    this.packed.set(w, { key, hp: w.hp, queue: [], rally: null, at: null });
    return w;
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
    const b = g.spawnBuilding(c.key, w.team as Team, w.faction, at.tx, at.tz, false);
    b.hp = c.hp;
    this.unpacking.set(b, c);
    if (b.faction === 'rime') count(g, b.team, CRAWLED);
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
        if (!(target instanceof Building) || target.dead || target.team === NEUTRAL || g.allied(target.team, team)) return no('Only an enemy building can be seized');
        if (target.key === 'wonder') return no('A Wonder cannot be seized');
        if (isSeat(target.key) || target.hp > target.maxHp * SPELL.writHp || !seizable(target)) return no('The writ needs a building under 30% health, and not a seat');
        this.seize(target, team);
        return true;
      }
      case 'charge':
      case 'watch':
      case 'last':
        return this.nell.cast(caster, spell, target);
      case 'doublepay':
        this.doublePay.set(team, { until: g.time + this.nell.doublePayFor(team), captain: caster });
        if (g.isVisible(caster)) {
          g.fx.floatText(caster.pos.clone().setY(caster.pos.y + 2), 'Double pay!', '#ffd36a');
          g.fx.captainCalls('doublepay', caster.id, caster.pos, this.nell.doublePayFor(team));
        }
        return true;
      default:
        return true;
    }
  }

  /**
   * The writ's paperwork (or a Gnash Drudge's): the building changes hands and keeps its damage, its people's make
   * (a hall stays a hall) and its vein's gold. The loser lets it go as at a death, the taker takes it up as at a build.
   * Callers check `seizable` first.
   */
  seize(b: Building, team: Team, how = 'by writ') {
    const g = this.g;
    const was = g.players[b.team as Team];
    const i = was.buildings.indexOf(b);
    if (i >= 0) was.buildings.splice(i, 1);
    const hp = b.hp / b.maxHp;
    b.queue = [];
    b.releaseCrew();
    b.wither();
    this.onDeath(b, null);
    g.released(b);
    const nb = g.spawnBuilding(b.key, team, b.faction, b.tx, b.tz, true);
    nb.hp = Math.max(1, nb.maxHp * hp);
    nb.gold = b.gold;
    g.joined(nb);
    g.notify(team, `${nb.name} seized`, 'good');
    g.notify(was.team, `${b.name} seized ${how}`, 'bad');
  }

  // -------------------------------------------------------------------------
  // Loot

  /**
   * A company that has hired its captain turns a strongbox or a relic into one of her items, held by her
   * or kept in the strongroom while she's down. Returns the line to tell the player, or null for the usual boon.
   */
  loot(team: Team, kind: 'crate' | 'relic'): string | null {
    if (this.g.players[team].faction !== 'coin' || !this.nell.of(team)) return null;
    const pool: ItemKey[] = kind === 'crate' ? ['purse', 'stone'] : ['colours', 'collar'];
    const k = pool[Math.floor(srand() * pool.length)];
    const nell = this.nell.of(team)!.unit;
    if (nell && !nell.dead && this.g.items.give(nell, k)) return `Found the ${ITEMS[k].name}`;
    this.g.items.keep(team, k);
    return `Found the ${ITEMS[k].name}: it waits in the strongroom`;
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
      b.construct((dt * b.def.time) / mover(b)!.times.unpack);
      b.hp = hp;
      if (b.built) {
        b.queue = c.queue;
        b.rally = c.rally;
        this.unpacking.delete(b);
      }
    }
    this.nell.tick();
    this.company.tick(dt);
    this.tickT += dt;
    if (this.tickT < 1) return;
    const step = this.tickT;
    this.tickT = 0;
    // a wagon that has reached its spot sets up once the ground is clear
    for (const [w, c] of this.packed) {
      if (!c.at || w.dead || w.moving) continue;
      const size = buildingDef(w.faction, c.key).size;
      const near = dhypot(w.pos.x - (c.at.tx + size / 2) * TILE, w.pos.z - (c.at.tz + size / 2) * TILE) < size * TILE;
      if (near && g.canPlace(w.team as Team, c.key, c.at.tx, c.at.tz, w)) this.setUp(w, c);
      else if (w.order.type === 'idle') {
        if (w.team === g.localTeam) g.notify(w.team as Team, w.faction === 'wild' ? 'The ancient cannot root there' : w.faction === 'rime' ? 'The colony roots only on our rime' : 'The camp cannot set up there', 'warn');
        c.at = null;
      }
    }
    // three chevrons and the captain mend as they go
    for (const p of g.players) {
      if (p.faction !== 'coin') continue;
      for (const u of p.units) {
        const r = RANKS[u.rank].regen;
        if (r && !u.dead && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * r * step);
      }
    }
    for (const [e, t] of this.marks) if (t <= g.time || e.dead) this.marks.delete(e);
    for (const [t, dp] of this.doublePay) if (dp.until <= g.time) this.doublePay.delete(t);
  }
}
