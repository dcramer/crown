/**
 * The Company of Zeroes (docs/factions/free-companies.md), the Free Companies rebuilt as a Company of Heroes
 * homage: squads trained and fought as one and bought back man by man; stakes that pay only while they link
 * home; cover and the Ribald Gun's suppression; Retreat; and one Contract a game, whose call-in is paid in
 * Renown earned by kills. Bounty, shares, the moving camp and Captain Nell stay in Companies.ts and Nell.ts.
 *
 * The rest of the roster, each a Company of Heroes nod: Outriders take and pull flags fast (the recon jeep); the
 * Powder Cart lays a barrage on a point past its range (the mortar team); a Tallyman is a forward reinforcement
 * point (the medic and the half-track); the Hired Drake strafes and suppresses (the strafing run); the Petardier
 * lights a petard and runs (the demolition charge); a Spyglass Balloon over a stake is an observation post.
 *
 * All of it is sim state, ticked in sim order. Stakes are plain records the view draws (render/Props.ts).
 */
import { COUNTER, MAX_SIDES, NEUTRAL, isSeat, rollDamage, unitDef, type Team, type UnitKey } from './defs';
import type { Game } from './Game';
import type { Player } from './Player';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import { N, TILE, tc } from '../world/GameMap';
import { dcos, dhypot, dsin } from './dmath';
import { srand } from './rng';
import { announce } from './announce';
import { count, defineUsage } from './usage';
import { seamMined, seamYield } from './Seams';
import { RANKS } from './Companies';

export const ZERO = {
  /** Seconds a squad stands at a site to stake it, and how far past the site's edge counts as at it (tiles). */
  plant: 10,
  near: 2,
  /** Seconds a foe stands on a stake, unopposed, to pull the flag down. */
  pull: 5,
  /** Stakes link home through each other, each within this many tiles of the next (or of a camp building). */
  link: 24,
  /** What a linked stake pays a second: gold from a vein (out of the vein), aether from ley stones, gold from a village or ruin.
   * (A vein 10.5 from round 9: the Company earned second least and the Night Elms beat it 67–29.) */
  pay: { vein: 10.5, ley: 1.2, village: 4, ruin: 3 },
  /** A ranged blow on a man in cover keeps this much. */
  cover: 0.6,
  /**
   * How near a Shearman's centre a man stands to be in its cover, in tiles. A band sent to the wagon halts 1.4 to 3
   * tiles off it, so this takes in the front rank, not the stragglers behind.
   */
  wagonCover: 2.5,
  /**
   * The Ribald Gun: suppressed for `for` s after a volley (half pace, half a blow). `pinAt` volleys running pin the
   * man's whole squad: flat on the ground, not moving or firing, till the volleys stop and the suppression lifts.
   */
  suppress: { for: 3, pinAt: 9, slow: 0.5, blow: 0.75 },
  /** Retreat: pace, the share of each blow taken on the way, and how near home it stops (tiles). */
  retreat: { speed: 1.4, taken: 0.5, home: 6 },
  /** Buying back a man: within `reach` tiles of a camp building or `nell` of Captain Nell, one every `every` s. */
  reinforce: { reach: 8, nell: 6, every: 3 },
  /** Renown from a kill: this share of its bounty. */
  renown: 0.5,
  /** Outriders stake a site and pull a flag this many times quicker. */
  ride: 2.5,
  /** The Powder Cart's barrage: reach (tiles), shells, their scatter (tiles), seconds between, to unlimber first, and its Munitions (aether). */
  barrage: { reach: 14, shells: 4, spread: 2, every: 45, set: 2, cost: 60 },
  /** The Powder Battery's shells on a seat, as a share: a barrage softens an HQ for the men to take, it never razes one alone. */
  batterySeat: 1 / 3,
  /** The Petardier's petard: seconds on the fuse, how much harder it hits buildings, and its Munitions (aether). */
  petard: { fuse: 4, building: 1.5, cost: 40 },
  /** A Spyglass Balloon within `reach` tiles of a linked stake makes it an observation post: it pays this much more. */
  spot: { reach: 6, pay: 1.5 },
  /** Renown-free hire: the Lairbreaker Contract brings this brood with the Second Bridge Company. */
  brood: ['troll', 'warg', 'warg'] as UnitKey[],
};

export type ContractKey = 'lairbreaker' | 'siege' | 'riders';
export const CONTRACT_KEYS: ContractKey[] = ['lairbreaker', 'siege', 'riders'];

/** The three Contracts: one signed a game at the Fortified Camp, each with its call-in, paid in Renown. */
export const CONTRACTS: Record<ContractKey, { name: string; callin: string; desc: string; renown: number; every: number; warn: number }> = {
  lairbreaker: { name: 'Lairbreaker Contract', callin: 'Call in the Second Bridge Company', desc: 'Two squads of Triflemen and an Arbalest team at three chevrons march on from the road nearest the spot you pick, thirty seconds later. Every side hears the drums.', renown: 300, every: 300, warn: 30 },
  siege: { name: 'Siege Contract', callin: 'Powder Battery barrage', desc: 'A dozen shells fall round a spot you can see, ten seconds after every side is warned. An HQ takes them a third as hard.', renown: 150, every: 90, warn: 10 },
  riders: { name: 'Riders Contract', callin: 'Outrider sweep', desc: 'Two Outrider pairs ride out from the HQ to the spot you pick, and you see round it for thirty seconds.', renown: 100, every: 90, warn: 0 },
};

/** What a stake stands on. */
export type StakeKind = 'vein' | 'ley' | 'village' | 'ruin';

const kindOf = (b: Building): StakeKind | null =>
  b.team !== NEUTRAL && b.key !== 'village' && !b.def.capturable ? null : b.key === 'goldmine' ? (b.gold > 0 ? 'vein' : null) : b.key === 'leystone' ? 'ley' : b.key === 'village' ? 'village' : b.def.capturable ? 'ruin' : null;

export interface Squad {
  readonly id: number;
  readonly team: Team;
  readonly key: UnitKey;
  readonly size: number;
  men: Unit[];
  kills: number;
  rank: number;
  /** The site it stands at to stake, and for how long. */
  at: Building | null;
  atT: number;
  /** When it last bought a man back. */
  buyT: number;
}

export interface Stake {
  team: Team;
  site: Building;
  kind: StakeKind;
  tx: number;
  tz: number;
  x: number;
  z: number;
  /** Linked home through a chain of stakes: it pays. */
  linked: boolean;
  /** A Spyglass Balloon of its side hangs over it: an observation post, paying more. */
  spotted: boolean;
  /** Seconds a foe has stood on it. */
  pullT: number;
}

/** What the AI has to be seen doing with the company (docs/BALANCE.md, "The AI has to play the feature"). */
export const USE = {
  squads: defineUsage({ id: 'squads.mustered', about: 'squads trained', people: 'coin', min: 6, after: 12 }),
  reinforced: defineUsage({ id: 'squads.reinforced', about: 'men bought back into a squad', people: 'coin', min: 3, after: 12 }),
  stakes: defineUsage({ id: 'stakes.planted', about: 'stakes planted', people: 'coin', min: 3, after: 12 }),
  linked: defineUsage({ id: 'stakes.paid', about: 'stake-minutes paid while linked home', people: 'coin', min: 20, after: 12 }),
  cover: defineUsage({ id: 'cover.blows', about: 'ranged blows softened by cover', people: 'coin', min: 3, after: 12 }),
  bocage: defineUsage({ id: 'bocage.blows', about: 'ranged blows softened behind a bank or in a crater', people: 'coin', maps: ['tithe'], feature: 'bocage', min: 1, after: 12 }),
  pavise: defineUsage({ id: 'pavises.planted', about: 'Pavises raised', people: 'coin', min: 1, after: 12 }),
  // (a pin takes nine volleys running, so it comes about once in two games: balance round 2. 48 `company` games: 0.96 a
  // game, none in 28: a window of ten fell under 0.5 one time in five, one of twenty under 0.25 one in 110; src/scenarios.ts
  // `company` plays twenty)
  pinned: defineUsage({ id: 'foes.pinned', about: 'foes pinned by a Ribald Gun', people: 'coin', min: 0.25, after: 20 }),
  retreat: defineUsage({ id: 'squads.retreated', about: 'squads sent home on Retreat', people: 'coin', min: 1, after: 12 }),
  signed: defineUsage({ id: 'contract.signed', about: 'Contracts signed', people: 'coin', min: 0.5, after: 20 }),
  called: defineUsage({ id: 'callins.made', about: 'call-ins paid in Renown', people: 'coin', min: 0.5, after: 20 }),
  ridden: defineUsage({ id: 'stakes.ridden', about: 'stakes Outriders planted or pulled down', people: 'coin', min: 1, after: 20 }),
  barrage: defineUsage({ id: 'barrages.fired', about: 'Powder Cart barrages', people: 'coin', min: 1, after: 20 }),
  petard: defineUsage({ id: 'petards.lit', about: 'petards a Petardier lit', people: 'coin', min: 1, after: 20 }),
  spotted: defineUsage({ id: 'stakes.spotted', about: 'stake-minutes paid as an observation post (a Spyglass Balloon over it)', people: 'coin', min: 2, after: 20 }),
  tallied: defineUsage({ id: 'tally.reinforced', about: 'men bought back beside a Tallyman', people: 'coin', min: 1, after: 20 }),
  // (drakes are Counting House tier and come late: judged in long games)
  strafed: defineUsage({ id: 'drakes.strafed', about: 'infantry a Hired Drake suppressed', people: 'coin', min: 0.1, after: 20 }),
  // (only with the Lairbreaker Contract, about half the matchups: three a call-in)
  brood: defineUsage({ id: 'brood.hired', about: 'trolls and wargs come with the Lairbreaker Contract', people: 'coin', min: 0.5, after: 20 }),
  // (Lairbreaker is the Contract against the Tuskborn, the Night Elms and another company: about half the games)
  bridge: defineUsage({ id: 'bridge.called', about: 'times the Second Bridge Company marched on', people: 'coin', min: 0.3, after: 20 }),
};

/** A pending call-in: the Second Bridge Company on the road, a barrage in the air. */
interface Call {
  team: Team;
  /** A Contract's call-in, a Powder Cart's barrage, or a Petardier's petard. */
  kind: ContractKey | 'cart' | 'petard';
  at: number;
  x: number;
  z: number;
  ex: number;
  ez: number;
  /** Shells still to fall (a barrage). */
  left: number;
  /** The cart or Petardier it comes from: a barrage stops when its cart dies or moves; a petard's weight. */
  by?: Unit;
}

const isCoin = (g: Game, team: number) => team !== NEUTRAL && g.players[team]?.faction === 'coin';

export class Company {
  /** Does any side play the company? (Asked once the sides are seated.) */
  private on: boolean | null = null;
  readonly squads: Squad[] = [];
  private of = new Map<Unit, Squad>();
  readonly stakes: Stake[] = [];
  /** Men in cover now, and those of them whose cover is the land's own (a bank or a crater: the map's counter). */
  private covered = new Set<Unit>();
  private dug = new Set<Unit>();
  /** One side's Shearmen, refilled each cover tick. */
  private wagons: Unit[] = [];
  /** Suppressed men: until when, volleys running, and whether pinned. */
  private sup = new Map<Unit, { until: number; heat: number; pinned: boolean }>();
  /** Running home on Retreat: the order each man was given. */
  private running = new Map<Unit, { x: number; z: number }>();
  readonly renown: number[];
  /** A side holding its reinforcements (saving for something dearer): no man is bought back till it lets go. */
  readonly hold: boolean[];
  readonly contract: (ContractKey | null)[];
  private lastCall: number[];
  /** When each side last heard that a Petardier waits on Munitions. */
  private shortSaid: number[];
  /** When each Powder Cart team (or lone cart) last laid a barrage: keyed by squad id, or the cart. */
  private fired = new Map<number | Unit, number>();
  private calls: Call[] = [];
  private nextId = 1;
  private coverT = 0;
  private slowT = 0;
  private stakeT = 0;

  // (made before the sides are seated: Companies is)
  constructor(private g: Game) {
    this.renown = new Array(MAX_SIDES).fill(0);
    this.hold = new Array(MAX_SIDES).fill(false);
    this.contract = new Array(MAX_SIDES).fill(null);
    this.lastCall = new Array(MAX_SIDES).fill(-1e9);
    this.shortSaid = new Array(MAX_SIDES).fill(-1e9);
  }

  get active() {
    return (this.on ??= this.g.players.some((p) => p.faction === 'coin'));
  }

  // ---------------------------------------------------------------------------
  // Squads

  squadOf(u: Unit): Squad | undefined {
    return this.of.get(u);
  }

  /** A selection with every man of each squad in it: a squad is one selection. */
  expand(list: Entity[]): Entity[] {
    if (!this.of.size) return list;
    let out: Entity[] | null = null;
    for (const e of list) {
      const sq = e instanceof Unit ? this.of.get(e) : undefined;
      if (!sq) continue;
      out ??= list.slice();
      for (const m of sq.men) if (!out.includes(m)) out.push(m);
    }
    return out ?? list;
  }

  /** A trained (or called-in) man of a squad unit brings his mates: they step out beside him and follow his rally. */
  muster(u: Unit, from: Building | null, rank = 0): Squad | null {
    const g = this.g;
    const size = u.def.squad ?? 0;
    if (size < 2 || !isCoin(g, u.team) || this.of.has(u)) return null;
    const sq: Squad = { id: this.nextId++, team: u.team as Team, key: u.key, size, men: [u], kills: RANKS[rank]?.at ?? 0, rank, at: null, atT: 0, buyT: g.time };
    this.squads.push(sq);
    this.of.set(u, sq);
    for (let i = 1; i < size; i++) {
      const s = g.landNear(u.pos.x, u.pos.z, 3) ?? u.pos;
      const m = g.spawnUnit(u.key, sq.team, u.faction, s.x, s.z, u.heading);
      sq.men.push(m);
      this.of.set(m, sq);
      if (from?.rally) m.command({ type: 'move', x: from.rally.x + ((i % 3) - 1) * TILE * 0.7, z: from.rally.z + (i > 2 ? TILE * 0.7 : 0) });
    }
    if (rank) for (const m of sq.men) this.g.companies.setRank(m, rank, true);
    count(g, sq.team, USE.squads);
    return sq;
  }

  /** A kill by a squad man counts for the squad: enough and every man wears another chevron. True if it was a squad's. */
  share(u: Unit): boolean {
    const sq = this.of.get(u);
    if (!sq) return false;
    sq.kills++;
    while (sq.rank < 3 && sq.kills >= RANKS[sq.rank + 1].at) {
      sq.rank++;
      for (const m of sq.men) this.g.companies.setRank(m, sq.rank, m !== sq.men[0]);
    }
    return true;
  }

  /** The price of one man of a squad. */
  manPrice(sq: Squad) {
    const c = unitDef('coin', sq.key).cost;
    return { gold: Math.ceil(c.gold / sq.size), oil: Math.ceil(c.oil / sq.size) };
  }

  /** Beside a camp building or Captain Nell, a short squad buys a man back, one every few seconds while the gold lasts. */
  private reinforce() {
    const g = this.g,
      R = ZERO.reinforce;
    for (const sq of this.squads) {
      if (sq.men.length >= sq.size || g.time - sq.buyT < R.every || this.hold[sq.team]) continue;
      const lead = sq.men[0];
      if (lead.hidden || this.running.has(lead)) continue;
      const p = g.players[sq.team];
      const price = this.manPrice(sq);
      if (p.gold < price.gold || p.oil < price.oil || p.foodUsed + 1 > p.foodCap) continue;
      const at = this.nearCamp(lead, p);
      if (!at) continue;
      const s = g.landNear(lead.pos.x, lead.pos.z, 3);
      if (!s) continue;
      p.spend(price);
      const m = g.spawnUnit(sq.key, sq.team, lead.faction, s.x, s.z, lead.heading);
      sq.men.push(m);
      this.of.set(m, sq);
      if (sq.rank) g.companies.setRank(m, sq.rank, true);
      if (lead.order.type === 'move' || lead.order.type === 'attackMove') m.command({ ...lead.order });
      sq.buyT = g.time;
      p.foodStale = true;
      count(g, sq.team, USE.reinforced);
      if (at === 'tally') count(g, sq.team, USE.tallied);
    }
  }

  /** Hold the side's reinforcements, or buy them again. */
  setHold(team: Team, on: boolean) {
    this.hold[team] = on;
    return null;
  }

  /** Within reach of one of the side's own standing buildings ('camp': not a claimed village or ruin), or of its captain or a Tallyman ('tally'). */
  private nearCamp(u: Unit, p: Player): 'camp' | 'tally' | null {
    const R = ZERO.reinforce;
    let near: 'camp' | 'tally' | null = null;
    for (const e of this.g.spatial.query(u.pos.x, u.pos.z, R.reach * TILE + 5)) {
      if (e.team !== p.team || e.dead) continue;
      if (e instanceof Building) {
        if (e.built && e.key !== 'wall' && !e.def.capturable && e.distTo(u.pos.x, u.pos.z) <= R.reach * TILE) return 'camp';
      } else if (e instanceof Unit && (e.key === 'captain' || e.key === 'caster') && !e.hidden && dhypot(e.pos.x - u.pos.x, e.pos.z - u.pos.z) <= R.nell * TILE) {
        if (e.key === 'captain') return 'camp';
        near = 'tally';
      }
    }
    return near;
  }

  // ---------------------------------------------------------------------------
  // Stakes

  /** Our stake on this site, or anyone's. */
  stakeOn(site: Building, team?: Team) {
    for (const s of this.stakes) if (s.site === site && (team === undefined || s.team === team)) return s;
    return null;
  }

  /** Can a stake stand here (a live vein, ley stones, a village or a ruin)? */
  stakeable(b: Building) {
    return !b.dead && kindOf(b) !== null;
  }

  plant(team: Team, site: Building) {
    const kind = kindOf(site);
    if (!kind || this.stakeOn(site)) return null;
    const s: Stake = { team, site, kind, tx: site.tx, tz: site.tz, x: site.cx, z: site.cz, linked: false, spotted: false, pullT: 0 };
    this.stakes.push(s);
    this.link(team);
    count(this.g, team, USE.stakes);
    this.g.notify(team, s.linked ? `Stake planted at the ${site.name}` : `Stake planted at the ${site.name}, but it doesn't link home yet`, s.linked ? 'good' : 'warn');
    return s;
  }

  private pull(s: Stake, by: Team | null) {
    this.stakes.splice(this.stakes.indexOf(s), 1);
    if (s.kind === 'vein' && s.site.gold <= 0) this.g.notify(s.team, `The vein at our stake has run dry: the stake is down`, 'warn');
    else this.g.notify(s.team, `Our stake at the ${s.site.name} is down`, 'bad');
    if (by !== null) this.g.notify(by, `A foe's stake at the ${s.site.name} pulled down`, 'good');
    this.link(s.team);
  }

  /** Which of a side's stakes link home: a chain from the camp (any of its buildings), each within `link` tiles of the next. */
  link(team: Team) {
    const g = this.g,
      reach = ZERO.link * TILE;
    const mine = this.stakes.filter((s) => s.team === team);
    for (const s of mine) s.linked = false;
    const front: { x: number; z: number }[] = [];
    // (home is the camp: any of its standing buildings but a Pavise, a claimed village or ruin, or one packing up,
    // so a tent pitched forward carries the chain on; a camp on the road is no link)
    for (const b of g.players[team].buildings) if (!b.dead && b.built && b.key !== 'wall' && !b.def.capturable && b.packAt < 0) front.push({ x: b.cx, z: b.cz });
    while (front.length) {
      const at = front.pop()!;
      for (const s of mine)
        if (!s.linked && dhypot(s.x - at.x, s.z - at.z) <= reach) {
          s.linked = true;
          front.push(s);
        }
    }
  }

  /** Squads standing at a site stake it; a foe standing on a stake pulls it down; a stake whose site is gone falls. */
  private stakeTick(step: number) {
    const g = this.g;
    for (let i = this.stakes.length - 1; i >= 0; i--) {
      const s = this.stakes[i];
      // a vein run dry ends its stake (it pays nothing more, and the place may be staked elsewhere)
      if (s.kind === 'vein' && s.site.gold <= 0) {
        this.pull(s, null);
        continue;
      }
      // a village changes hands as a new building: follow it; a works raised on the vein ends the stake
      if (s.site.dead) {
        const again = g.spatial.query(s.x, s.z, 3).find((e): e is Building => e instanceof Building && !e.dead && e.tx === s.tx && e.tz === s.tz && kindOf(e) !== null);
        if (again) s.site = again;
        else {
          this.pull(s, null);
          continue;
        }
      }
      let foe: Team | null = null,
        held = false,
        rider = false;
      const r = (s.site.size / 2 + ZERO.near) * TILE;
      for (const e of g.spatial.query(s.x, s.z, r + 2)) {
        if (!(e instanceof Unit) || e.dead || e.hidden || e.team === NEUTRAL || e.domain !== 'land' || dhypot(e.pos.x - s.x, e.pos.z - s.z) > r) continue;
        if (g.allied(e.team, s.team)) held = true;
        else {
          foe = e.team as Team;
          if (this.rider(e)) rider = true;
        }
      }
      s.pullT = foe !== null && !held ? s.pullT + step * (rider ? ZERO.ride : 1) : 0;
      if (s.pullT >= ZERO.pull) {
        this.pull(s, foe);
        if (rider) count(g, foe!, USE.ridden);
      }
    }
    for (const sq of this.squads) {
      // (any man of it standing there will do: a Pikeneer may be off building)
      let site: Building | null = null;
      for (const m of sq.men) if (!site && !m.moving && !m.hidden && !this.running.has(m)) site = this.siteBy(m);
      if (!site || site !== sq.at) {
        sq.at = site;
        sq.atT = 0;
        continue;
      }
      if ((sq.atT += step * (this.rider(sq.men[0]) ? ZERO.ride : 1)) < ZERO.plant) continue;
      sq.at = null;
      // (a foe's flag has to come down first: standing there does it)
      if (!this.stakeOn(site) && this.plant(sq.team, site) && this.rider(sq.men[0])) count(g, sq.team, USE.ridden);
    }
    // a Spyglass Balloon hanging over a linked stake makes it an observation post
    for (const s of this.stakes) {
      s.spotted = false;
      if (!s.linked) continue;
      for (const e of g.spatial.query(s.x, s.z, ZERO.spot.reach * TILE + 2))
        if (e instanceof Unit && !e.dead && e.key === 'scout' && e.team === s.team && dhypot(e.pos.x - s.x, e.pos.z - s.z) <= ZERO.spot.reach * TILE) {
          s.spotted = true;
          break;
        }
    }
  }

  /** An Outrider of the company (they take and pull flags quickly). */
  private rider(u: Unit | undefined) {
    return !!u && u.key === 'cavalry' && u.faction === 'coin';
  }

  /** The stakeable site a man stands at, if any. */
  private siteBy(u: Unit): Building | null {
    for (const e of this.g.spatial.query(u.pos.x, u.pos.z, 4 * TILE + ZERO.near * TILE))
      if (e instanceof Building && kindOf(e) !== null && e.distTo(u.pos.x, u.pos.z) <= ZERO.near * TILE) return e;
    return null;
  }

  /** What a side's linked stakes pay a second (Game.economy); a vein's share comes out of the vein. */
  income(team: Team, step: number): { gold: number; oil: number } {
    let gold = 0,
      oil = 0,
      n = 0;
    if (!this.stakes.length) return { gold, oil };
    this.link(team);
    let spotted = 0;
    for (const s of this.stakes) {
      if (s.team !== team || !s.linked || (s.kind === 'vein' && s.site.gold <= 0)) continue;
      n++;
      const k = s.spotted ? ZERO.spot.pay : 1;
      if (s.spotted) spotted++;
      if (s.kind === 'ley') oil += ZERO.pay.ley * k;
      else if (s.kind === 'vein') {
        // (a Bright Seam pays half again: Seams.ts)
        const seam = seamYield(this.g, s.site);
        const take = Math.min(ZERO.pay.vein * k * seam * step, s.site.gold);
        s.site.gold -= take;
        if (seam > 1) seamMined(this.g, team, take);
        gold += take / step;
      } else gold += (s.kind === 'village' ? ZERO.pay.village : ZERO.pay.ruin) * k;
    }
    if (n) count(this.g, team, USE.linked, (n * step) / 60);
    if (spotted) count(this.g, team, USE.spotted, (spotted * step) / 60);
    return { gold, oil };
  }

  // ---------------------------------------------------------------------------
  // Cover and suppression

  inCover(u: Unit) {
    return this.covered.has(u);
  }

  suppressed(u: Unit) {
    const s = this.sup.get(u);
    return !!s && s.until > this.g.time;
  }

  /** Pinned: prone, neither moving nor firing, till the suppression lifts. */
  pinned(u: Unit) {
    if (!this.sup.size) return false;
    const s = this.sup.get(u);
    return !!s && s.pinned && s.until > this.g.time;
  }

  /**
   * Any Company infantry beside trees, a wall, a building, a bank (Bocage), a Pavise or its own side's Shearman (any of
   * the eight tiles round a man), or standing in an old crater.
   */
  private coverTick() {
    const g = this.g,
      m = g.map,
      wagons = this.wagons;
    this.covered.clear();
    this.dug.clear();
    for (const p of g.players) {
      if (p.faction !== 'coin') continue;
      wagons.length = 0;
      for (const u of p.units) if (u.key === 'shearman' && !u.dead) wagons.push(u);
      for (const u of p.units) {
        if (u.dead || u.hidden || !this.infantry(u)) continue;
        const tx = Math.floor(u.pos.x / TILE),
          tz = Math.floor(u.pos.z / TILE);
        let c = false,
          dug = m.inBounds(tx, tz) && m.craters[tz * N + tx] === 1;
        for (const w of wagons) {
          const dx = (w.pos.x - u.pos.x) / TILE,
            dz = (w.pos.z - u.pos.z) / TILE;
          if (dx * dx + dz * dz <= ZERO.wagonCover * ZERO.wagonCover) c = true;
        }
        for (let z = tz - 1; z <= tz + 1 && !c && !dug; z++)
          for (let x = tx - 1; x <= tx + 1; x++) {
            if ((x === tx && z === tz) || x < 0 || z < 0 || x >= N || z >= N) continue;
            const i = z * N + x;
            if (m.banks[i]) dug = true;
            if (m.trees[i] || m.occupied[i]) {
              c = true;
              break;
            }
          }
        if (dug) this.dug.add(u);
        if (c || dug) this.covered.add(u);
      }
    }
  }

  /** Infantry: men on foot, not champions, monsters, engines or wagons. */
  private infantry(u: Unit) {
    return u.domain === 'land' && !u.def.hero && !u.def.monster && u.def.radius <= 0.25 && !u.def.unlimber && !u.def.minRange;
  }

  /** A blow about to land (Entity.damage): halved on the run home, softened in cover; a Ribald Gun's volley suppresses. */
  taken(e: Entity, amount: number, from: Entity | null) {
    if (!(e instanceof Unit)) return amount;
    if (this.running.has(e)) amount *= ZERO.retreat.taken;
    const ranged = from instanceof Building ? !!from.def.weapon : from instanceof Unit && from.stats.range > 1.5;
    if (ranged && this.covered.has(e)) {
      amount *= ZERO.cover;
      count(this.g, e.team, USE.cover);
      if (this.dug.has(e)) count(this.g, e.team, USE.bocage);
    }
    if (from instanceof Unit && from.def.suppresses && this.infantry(e)) {
      this.volley(e, from);
      if (from.domain === 'air') count(this.g, from.team, USE.strafed);
    }
    return amount;
  }

  private volley(u: Unit, from: Unit) {
    const g = this.g,
      S = ZERO.suppress;
    let s = this.sup.get(u);
    if (!s) this.sup.set(u, (s = { until: 0, heat: 0, pinned: false }));
    if (s.until <= g.time) {
      s.heat = 0;
      s.pinned = false;
    }
    s.heat++;
    s.until = g.time + S.for;
    if (!s.pinned && s.heat < S.pinAt) return;
    // pinned, or kept pinned: the whole squad goes (or stays) down
    if (!s.pinned) count(g, from.team, USE.pinned);
    const sq = this.of.get(u);
    for (const m of sq ? sq.men : [u]) {
      let ms = this.sup.get(m);
      if (!ms) this.sup.set(m, (ms = { until: 0, heat: 0, pinned: false }));
      ms.until = Math.max(ms.until, s.until);
      ms.pinned = true;
      m.rootedUntil = Math.max(m.rootedUntil, ms.until);
    }
  }

  /** A blow's weight: a suppressed man strikes at half. */
  blow(u: Unit) {
    return this.sup.size && this.suppressed(u) ? ZERO.suppress.blow : 1;
  }

  /** A man's pace: half when suppressed, more on the run home. */
  pace(u: Unit) {
    let m = 1;
    if (this.running.size && this.running.has(u)) m *= ZERO.retreat.speed;
    if (this.sup.size && this.suppressed(u)) m *= ZERO.suppress.slow;
    return m;
  }

  // ---------------------------------------------------------------------------
  // Retreat

  /** Send these men (and every man of their squads) home: quicker, and taking half of every blow on the way (a pinned squad gets up and runs). */
  retreat(team: Team, units: Unit[]): string | null {
    const g = this.g;
    const men = new Set<Unit>();
    for (const u of units) {
      if (u.team !== team || u.dead || u.hidden || u.domain !== 'land' || !isCoin(g, team) || u.key === 'camp') continue;
      const sq = this.of.get(u);
      for (const m of sq ? sq.men : [u]) men.add(m);
    }
    if (!men.size) return null;
    const list = [...men];
    for (const m of list) {
      const s = this.sup.get(m);
      if (s?.pinned) {
        s.pinned = false;
        m.rootedUntil = Math.min(m.rootedUntil, g.time);
      }
    }
    const home = this.home(team, list[0]);
    if (!home) return 'Nowhere to fall back to';
    // short of the camp, on the side they come from
    const dx = list[0].pos.x - home.cx,
      dz = list[0].pos.z - home.cz,
      d = dhypot(dx, dz) || 1;
    const off = (home.size / 2 + 3) * TILE;
    g.issueMove(list, home.cx + (dx / d) * off, home.cz + (dz / d) * off, 'move');
    const squads = new Set<Squad | Unit>();
    for (const m of list) {
      if (m.order.type === 'move') this.running.set(m, { x: m.order.x, z: m.order.z });
      squads.add(this.of.get(m) ?? m);
    }
    count(g, team, USE.retreat, squads.size);
    return null;
  }

  /** The HQ nearest a man, else the nearest building of his side that stands. */
  private home(team: Team, u: Unit): Building | null {
    let best: Building | null = null,
      bd = Infinity;
    for (const b of this.g.players[team].buildings) {
      if (b.dead || !b.built || b.key === 'wall') continue;
      const d = b.distTo(u.pos.x, u.pos.z) - (isSeat(b.key) ? 1e6 : 0);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  retreating(u: Unit) {
    return this.running.has(u);
  }

  /** A retreat ends at home, or when the man is given another order. */
  private runTick() {
    for (const [u, o] of this.running) {
      const ord = u.order;
      if (u.dead || ord.type !== 'move' || ord.x !== o.x || ord.z !== o.z || dhypot(u.pos.x - o.x, u.pos.z - o.z) < ZERO.retreat.home * TILE * 0.5) this.running.delete(u);
    }
  }

  // ---------------------------------------------------------------------------
  // Contracts and call-ins

  signError(team: Team, c: ContractKey): string | null {
    const p = this.g.players[team];
    if (p.faction !== 'coin' || !(c in CONTRACTS)) return 'No contract to sign';
    if (this.contract[team]) return 'A Contract is already signed';
    if (!p.has('keep')) return 'Needs the Fortified Camp';
    return null;
  }

  sign(team: Team, c: ContractKey): string | null {
    const err = this.signError(team, c);
    if (err) return err;
    this.contract[team] = c;
    count(this.g, team, USE.signed);
    // the Lairbreaker Contract hires the brood: trolls and wargs at the Muster Post from now on
    const p = this.g.players[team];
    if (c === 'lairbreaker' && !p.researched.has('brood')) {
      p.researched.add('brood');
      this.g.notify(team, 'The brood will take our coin now: trolls and wargs for hire at the Muster Post', 'good');
    }
    this.g.notify(team, `${CONTRACTS[c].name} signed`, 'good');
    return null;
  }

  callError(team: Team): string | null {
    const c = this.contract[team];
    if (!c) return 'Sign a Contract at the Fortified Camp first';
    const C = CONTRACTS[c];
    const wait = C.every - (this.g.time - this.lastCall[team]);
    if (wait > 0) return `Not yet (${Math.ceil(wait)} s)`;
    if (this.renown[team] < C.renown) return `Needs ${C.renown} Renown`;
    if (!this.g.players[team].buildings.some((b) => !b.dead && b.built && isSeat(b.key))) return 'Needs an HQ';
    return null;
  }

  /** The signed Contract's call-in, toward (x,z), paid in Renown. */
  callIn(team: Team, x: number, z: number): string | null {
    const err = this.callError(team);
    if (err) return err;
    const g = this.g,
      c = this.contract[team]!,
      C = CONTRACTS[c];
    x = Math.max(TILE, Math.min(N * TILE - TILE, x));
    z = Math.max(TILE, Math.min(N * TILE - TILE, z));
    let ex = x,
      ez = z;
    if (c === 'lairbreaker') {
      const road = this.road(x, z, this.walkable(team));
      if (!road) return 'No road in from there';
      ex = road.x;
      ez = road.z;
      announce(g, { x: ex, z: ez, text: `Drums on the ${road.name} road: a company is coming`, textFor: (t) => (t === team ? `The Second Bridge Company is on the ${road.name} road: thirty seconds` : `Drums on the ${road.name} road: a company is coming`), reveal: C.warn + 10, r: 6 });
    } else if (c === 'siege') {
      // the battery fires on what the company can see: a gun across the map, laid blind on a seat, was a superweapon
      if (!g.sightOn(team, x, z)) return 'The Powder Battery needs the spot in sight';
      announce(g, { x, z, text: 'Powder smoke on the ridge: a barrage is coming', textFor: (t) => (t === team ? 'The Powder Battery has the range: ten seconds' : 'Powder smoke on the ridge: a barrage is coming'), reveal: C.warn + 8, r: 5 });
    } else {
      g.sites.sights.push({ team, x, z, r: 12, until: g.time + 30 });
      g.notify(team, 'The Outriders are away', 'good');
    }
    this.renown[team] -= C.renown;
    this.lastCall[team] = g.time;
    this.calls.push({ team, kind: c, at: g.time + C.warn, x, z, ex, ez, left: 12 });
    count(g, team, USE.called);
    return null;
  }

  /**
   * The map's edge nearest (x,z), then inward to the first open ground on `land`. The first open ground alone was
   * a glade the woods close off at two of the Vale's corners: the company stood in it for the rest of the game.
   */
  private road(x: number, z: number, land: Uint8Array) {
    const m = this.g.map;
    const tx = Math.max(0, Math.min(N - 1, Math.floor(x / TILE))),
      tz = Math.max(0, Math.min(N - 1, Math.floor(z / TILE)));
    const edges = [
      { d: tz, dx: 0, dz: 1, sx: tx, sz: 1, name: 'north' },
      { d: N - 1 - tz, dx: 0, dz: -1, sx: tx, sz: N - 2, name: 'south' },
      { d: tx, dx: 1, dz: 0, sx: 1, sz: tz, name: 'west' },
      { d: N - 1 - tx, dx: -1, dz: 0, sx: N - 2, sz: tz, name: 'east' },
    ].sort((a, b) => a.d - b.d);
    const open = (ex: number, ez: number) => m.landFree(ex, ez) && land[ez * N + ex] === 1;
    for (const e of edges) {
      let ex = e.sx,
        ez = e.sz;
      for (let i = 0; i < 60 && !open(ex, ez); i++) {
        ex += e.dx;
        ez += e.dz;
      }
      if (open(ex, ez)) return { x: tc(ex), z: tc(ez), name: e.name };
    }
    return null;
  }

  /**
   * The land this side's seat stands on, as far as feet go: trees, water and cliffs in the way, buildings not (a
   * walled camp still has its roads out). One flood per call-in.
   */
  private walkable(team: Team) {
    const g = this.g,
      m = g.map;
    const seat = g.players[team].buildings.find((b) => !b.dead && b.built && isSeat(b.key))!;
    const seen = new Uint8Array(N * N),
      q = new Int32Array(N * N);
    let n = 0;
    seen[(q[n++] = seat.tz * N + seat.tx)] = 1;
    for (let i = 0; i < n; i++) {
      const x = q[i] % N,
        z = (q[i] / N) | 0;
      for (let d = 0; d < 4; d++) {
        const nx = x + (d === 0 ? 1 : d === 1 ? -1 : 0),
          nz = z + (d === 2 ? 1 : d === 3 ? -1 : 0),
          k = nz * N + nx;
        if (!m.isLandTile(nx, nz) || m.trees[k] || seen[k]) continue;
        seen[k] = 1;
        q[n++] = k;
      }
    }
    return seen;
  }

  private arrive(c: Call) {
    const g = this.g;
    if (c.kind === 'siege' || c.kind === 'cart') return this.shell(c);
    if (c.kind === 'petard') return this.burst(c);
    const seat = g.players[c.team].buildings.find((b) => !b.dead && b.built && isSeat(b.key));
    const from = c.kind === 'riders' && seat ? { x: seat.cx, z: seat.cz + seat.size * TILE } : { x: c.ex, z: c.ez };
    const keys: UnitKey[] = c.kind === 'riders' ? ['cavalry', 'cavalry'] : ['melee', 'melee', 'ranged'];
    const men: Unit[] = [];
    for (const k of keys) {
      const s = g.landNear(from.x, from.z, 4);
      if (!s) continue;
      const u = g.spawnUnit(k, c.team, 'coin', s.x, s.z);
      const sq = this.muster(u, null, c.kind === 'lairbreaker' ? 3 : 0);
      men.push(...(sq ? sq.men : [u]));
    }
    if (c.kind === 'lairbreaker') count(g, c.team, USE.bridge);
    // the Lairbreaker Contract's brood marches with the company
    if (c.kind === 'lairbreaker')
      for (const k of ZERO.brood) {
        const s = g.landNear(from.x, from.z, 5);
        if (!s) continue;
        men.push(g.spawnUnit(k, c.team, 'coin', s.x, s.z));
        count(g, c.team, USE.brood);
      }
    g.issueMove(men, c.x, c.z, 'attackMove');
    g.notify(c.team, c.kind === 'riders' ? 'The Outriders are on the field' : 'The Second Bridge Company has arrived', 'good');
  }

  /** One shell of a barrage: it lands somewhere round the mark and bursts. Twelve, half a second apart. */
  private shell(c: Call) {
    const g = this.g;
    // a cart's barrage stops when the cart dies or is moved off
    if (c.kind === 'cart' && (!c.by || c.by.dead || c.by.moving)) return;
    const a = srand() * 6.2832,
      r = Math.sqrt(srand()) * (c.kind === 'cart' ? ZERO.barrage.spread : 3) * TILE;
    const sx = c.x + r * dcos(a),
      sz = c.z + r * dsin(a);
    // (a cart's kills are its own; the Powder Battery's are credited to the side; villages and bridges are spared)
    const by = c.kind === 'cart' ? c.by! : null;
    for (const e of g.spatial.query(sx, sz, 1.5 * TILE + 3)) {
      if (e.dead || e.team === c.team || (e.team !== NEUTRAL && g.allied(e.team, c.team)) || (e instanceof Unit && e.domain === 'air')) continue;
      if (e instanceof Building && (e.key === 'village' || e.key === 'bridge')) continue;
      if (e.distTo(sx, sz) > 1.5 * TILE) continue;
      const k = c.kind === 'siege' && e instanceof Building && isSeat(e.key) ? ZERO.batterySeat : 1;
      const n = rollDamage(70, 0, g.armorOf(e), COUNTER.siege[e instanceof Unit ? e.def.armourClass : 'fortified']);
      e.damage(k === 1 ? n : Math.max(1, Math.round(n * k)), by);
      if (!by && e.dead) g.companies.credit(e, c.team);
    }
    g.fx.explosion({ x: sx, y: g.map.heightAt(sx, sz), z: sz }, 1.2, 'coin');
    g.sound.play('boom', { x: sx, y: 0, z: sz });
    if (--c.left > 0) {
      c.at = g.time + 0.5;
      this.calls.push(c);
    }
  }

  // ---------------------------------------------------------------------------
  // The Powder Cart's barrage and the Petardier's petard

  /** Why these carts can't lay a barrage on (x,z), or null. */
  barrageError(team: Team, units: Unit[], x: number, z: number): string | null {
    const carts = this.carts(team, units);
    if (!carts.length) return 'No Powder Cart to fire';
    const ready = carts.filter((u) => this.reload(u) <= 0);
    if (!ready.length) return 'The carts are reloading';
    if (this.g.players[team].oil < ZERO.barrage.cost) return `Needs ${ZERO.barrage.cost} Munitions`;
    if (!ready.some((u) => dhypot(u.pos.x - x, u.pos.z - z) <= ZERO.barrage.reach * TILE)) return `Out of reach (${ZERO.barrage.reach} tiles)`;
    return null;
  }

  /** Every ready cart in reach halts, unlimbers, and lobs its shells round (x,z), seen or not. */
  barrage(team: Team, units: Unit[], x: number, z: number): string | null {
    const err = this.barrageError(team, units, x, z);
    if (err) return err;
    const g = this.g,
      B = ZERO.barrage;
    const p = g.players[team];
    for (const u of this.carts(team, units)) {
      if (this.reload(u) > 0 || dhypot(u.pos.x - x, u.pos.z - z) > B.reach * TILE || p.oil < B.cost) continue;
      p.spend({ gold: 0, oil: B.cost });
      // (one barrage a team: its crew stands with the gun)
      this.fired.set(this.fireKey(u), g.time);
      const sq = this.of.get(u);
      for (const m of sq ? sq.men : [u]) m.command({ type: 'standGround' });
      this.calls.push({ team, kind: 'cart', at: g.time + B.set, x, z, ex: x, ez: z, left: B.shells, by: u });
      count(g, team, USE.barrage);
    }
    return null;
  }

  private carts(team: Team, units: Unit[]) {
    return units.filter((u) => u.team === team && !u.dead && !u.hidden && u.key === 'siege' && u.faction === 'coin');
  }

  private fireKey(u: Unit) {
    return this.of.get(u)?.id ?? u;
  }

  /** Seconds till this cart (its team) can lay another barrage. */
  reload(u: Unit) {
    return Math.max(0, ZERO.barrage.every - (this.g.time - (this.fired.get(this.fireKey(u)) ?? -1e9)));
  }


  /**
   * A Petardier's strike (Unit.strike): it lights a petard on its mark, a building (Game.canHit keeps it off men), and
   * runs home. True if it was one.
   */
  petard(u: Unit, t: Entity | null): boolean {
    if (!u.def.petard || !t || t.dead) return false;
    const g = this.g,
      p = g.players[u.team as Team];
    // short of Munitions it waits at its mark for them, and says so (the HUD shows it waiting too)
    if (p.oil < ZERO.petard.cost) {
      if (g.time - this.shortSaid[p.team] >= 15) {
        this.shortSaid[p.team] = g.time;
        g.notify(p.team, `Not enough Munitions for the petard (${ZERO.petard.cost})`, 'warn');
      }
      return true;
    }
    p.spend({ gold: 0, oil: ZERO.petard.cost });
    this.calls.push({ team: u.team as Team, kind: 'petard', at: g.time + ZERO.petard.fuse, x: t.pos.x, z: t.pos.z, ex: 0, ez: 0, left: 1, by: u });
    count(g, u.team, USE.petard);
    g.sound.play('place', u.pos);
    this.retreat(u.team as Team, [u]);
    return true;
  }

  /** The petard goes off: its Petardier's weight on all round it, more on buildings. */
  private burst(c: Call) {
    const g = this.g,
      d = c.by ? c.by.def : unitDef('coin', 'sapper');
    const r = (d.splash ?? 1) * TILE;
    for (const e of g.spatial.query(c.x, c.z, r + 6)) {
      if (e.dead || e.team === c.team || (e.team !== NEUTRAL && g.allied(e.team, c.team)) || (e instanceof Unit && (e.domain === 'air' || e.hidden))) continue;
      if (e instanceof Building && (e.key === 'village' || e.key === 'bridge')) continue;
      if (e.distTo(c.x, c.z) <= r) e.damage(Math.round(d.basic * (e instanceof Building ? ZERO.petard.building : 1)), c.by ?? null);
    }
    g.fx.explosion({ x: c.x, y: g.map.heightAt(c.x, c.z), z: c.z }, 2.2, 'coin');
    g.sound.play('boom', { x: c.x, y: 0, z: c.z });
  }

  /** Renown for a kill: a share of its bounty. */
  earn(team: Team, bounty: number) {
    this.renown[team] += bounty * ZERO.renown;
  }

  // ---------------------------------------------------------------------------

  /** The company's start: its Pikeneers one squad, a stake on the home vein. */
  setup(p: Player, workers: Unit[], vein: Building | null) {
    if (!workers.length) return;
    const sq: Squad = { id: this.nextId++, team: p.team, key: workers[0].key, size: workers[0].def.squad ?? workers.length, men: workers.slice(), kills: 0, rank: 0, at: null, atT: 0, buyT: 0 };
    this.squads.push(sq);
    for (const m of sq.men) this.of.set(m, sq);
    if (vein) this.stakes.push({ team: p.team, site: vein, kind: 'vein', tx: vein.tx, tz: vein.tz, x: vein.cx, z: vein.cz, linked: true, spotted: false, pullT: 0 });
  }

  /** A Pavise up. */
  built(b: Building) {
    if (b.key === 'wall' && isCoin(this.g, b.team)) count(this.g, b.team, USE.pavise);
  }

  onDeath(e: Entity) {
    if (!(e instanceof Unit)) return;
    this.covered.delete(e);
    this.dug.delete(e);
    this.sup.delete(e);
    this.running.delete(e);
    this.fired.delete(e);
    const sq = this.of.get(e);
    if (!sq) return;
    this.of.delete(e);
    sq.men.splice(sq.men.indexOf(e), 1);
    // a wiped squad is gone
    if (!sq.men.length) {
      this.squads.splice(this.squads.indexOf(sq), 1);
      this.fired.delete(sq.id);
    }
  }

  tick(dt: number) {
    if (!this.active) return;
    const g = this.g;
    for (let i = this.calls.length - 1; i >= 0; i--)
      if (g.time >= this.calls[i].at) {
        const c = this.calls[i];
        this.calls.splice(i, 1);
        this.arrive(c);
      }
    if ((this.coverT += dt) >= 0.5) {
      this.coverT = 0;
      this.coverTick();
      this.runTick();
    }
    if ((this.slowT += dt) >= 2) {
      this.slowT = 0;
      for (const [u, s] of this.sup) if (u.dead || s.until <= g.time) this.sup.delete(u);
    }
    if ((this.stakeT += dt) < 1) return;
    const step = this.stakeT;
    this.stakeT = 0;
    this.stakeTick(step);
    this.reinforce();
  }

  hash() {
    let h = this.squads.length * 31 + this.stakes.length;
    for (const s of this.stakes) h = Math.imul(h ^ (s.tx * 256 + s.tz + (s.linked ? 1 << 20 : 0) + (s.spotted ? 1 << 21 : 0) + s.team * (1 << 22)), 0x01000193);
    for (const c of this.calls) h = Math.imul(h ^ (Math.floor(c.at * 10) + c.left * 7 + c.team * 4096 + (c.kind.length * 131 + c.kind.charCodeAt(0)) * 65536 + Math.floor(c.x) * 31 + Math.floor(c.z) * 17), 0x01000193);
    for (let t = 0; t < MAX_SIDES; t++) h = Math.imul(h ^ ((this.contract[t] ? this.contract[t]!.length * 7 + this.contract[t]!.charCodeAt(0) : 0) + Math.floor(this.lastCall[t] * 10)), 0x01000193);
    for (const sq of this.squads) h = Math.imul(h ^ (sq.men.length + sq.rank * 8 + Math.floor(sq.atT * 4) * 64), 0x01000193);
    for (const r of this.renown) h = Math.imul(h ^ Math.floor(r), 0x01000193);
    for (let t = 0; t < MAX_SIDES; t++) if (this.hold[t]) h ^= 1 << (24 + t);
    return h ^ (this.running.size << 8) ^ this.sup.size;
  }
}
