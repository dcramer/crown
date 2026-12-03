/**
 * How a good player plays the Company of Zeroes (docs/AI.md, docs/factions/free-companies.md): stakes
 * planted outward in a chain from the HQ (cut links first, foe flags pulled on the way), a squad or two
 * kept on that duty, any squad down to a third of its men sent home on Retreat to refill, Pavises at the
 * rally, Ribald Guns in the line, one Contract signed by the foe it faces and its call-in spent as the
 * Renown comes in. And as before: Captain Nell paying double in a fight, tallymen pricing foes, paying the
 * wounded and seizing broken buildings, and a camp that packs up and runs when its seat is about to fall.
 */
import { buildingDef, isSeat, unitDef, type BuildingKey, type SpellKey, type UnitKey, NEUTRAL } from '../core/defs';
import type { Skill } from '../core/Nell';
import { ZERO, type ContractKey, type Squad } from '../core/Company';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import { TILE } from '../world/GameMap';
import { dhypot } from '../core/dmath';
import { Plan, type Pt } from './People';
import { monstersNear } from './Economy';

/** The skills the AI's captain prefers, best first. */
const PREFER: Skill[] = ['last', 'doublepay', 'ledger', 'watch', 'charge', 'dirty'];

export class CompaniesPlan extends Plan {
  override opening: [BuildingKey, number][] = [['barracks', 1], ['mill', 1], ['tower', 1]];
  override tech: [BuildingKey, number][] = [['smith', 1], ['stables', 1], ['barracks', 2], ['workshop', 1], ['arcane', 1], ['barracks', 3], ['barracks', 4]];
  /** A company eats from bounty, so it fights outnumbered rather than sit at home. */
  override share = 0.6;
  override raiders = 5;
  override pushFloor = 1500;
  /** When Nell was last seen alive: a new captain is hired no sooner than three minutes after. */
  private nellSeen = -1e9;
  /** Squads on stake duty (by id), the site each is sent to, and since when. */
  private duty = new Map<number, { site: Building; since: number }>();
  /** Squads that stake for good: the first Triflemen, a second later. */
  private stakers = new Set<number>();
  /** Squads gone home to refill, and until when the plan keeps them. */
  private refit = new Map<number, number>();
  /** Sites that wouldn't take a stake (unreachable, held), and when. */
  private badSite = new Map<Building, number>();
  private sitesT = -1e9;
  private sites: Building[] = [];

  /** The usual line with Ribald Guns, plenty of Outriders, Lairbreakers, and the brood once a lair has fallen. */
  override mix(b: Building): [UnitKey, number][] {
    const out = super.mix(b);
    if (b.key !== 'barracks') return out;
    const p = this.p;
    for (const o of out) if (o[0] === 'cavalry') o[1] = 3;
    for (const o of out) if (o[0] === 'ranged') o[1] = 3;
    if (p.has('mill')) out.push(['ribald', 2]);
    if (p.meets(unitDef(p.faction, 'lairbreaker').requires) && this.count('lairbreaker') < 3 + this.count('troll')) out.push(['lairbreaker', 2]);
    if (p.researched.has('brood')) out.push(['warg', 1], ['troll', 1]);
    return out;
  }

  /** Camp wagons, and squads on stake duty or gone home to refill (asked as each soldier is enlisted). */
  override owns(u: Unit) {
    if (u.key === 'camp') return true;
    const sq = this.co.squadOf(u);
    if (!sq) return false;
    if (this.stakers.has(sq.id) || this.refit.has(sq.id)) return true;
    // the first Triflemen squad stakes the map; a second from the eighth minute
    if (sq.key === 'melee' && this.stakers.size < (this.g.time > 480 ? 2 : 1)) {
      this.stakers.add(sq.id);
      return true;
    }
    return false;
  }

  private get co() {
    return this.g.companies.company;
  }

  /** The core sends a hand to raise works on a vein; the company stakes veins instead. */
  override economy() {
    this.noWorks();
  }

  override think(spells: boolean) {
    const hall = this.core.hall();
    this.noWorks();
    this.captain();
    if (spells) this.spells(hall);
    this.camp(hall, this.core.enemyBase());
    for (const id of this.stakers) if (!this.squad(id)) this.stakers.delete(id);
    this.stakes(hall);
    this.retreats(hall);
    this.contract();
    this.callin(hall, this.core.enemyBase());
    if (hall) this.pavise(hall);
    if (hall) this.cookTents(hall);
    this.pikeneers();
  }

  private noWorks() {
    for (const u of this.p.units) if (!u.dead && u.order.type === 'build' && (u.order.key === 'mineworks' || u.order.key === 'leywell')) u.command({ type: 'idle' });
  }

  /** A second squad of Pikeneers once the camp is going, to build while the first stakes. */
  private pikeneers() {
    const p = this.p;
    if (this.g.time > 150 && this.count('worker') < 6 && p.gold > 600 && p.foodUsed + 3 <= p.foodCap) this.train('worker');
  }

  // ---------------------------------------------------------------------------
  // Stakes

  /** Every site a stake could stand on (refreshed every few seconds). */
  private allSites() {
    if (this.g.time - this.sitesT > 5) {
      this.sitesT = this.g.time;
      this.sites = this.g.entities.filter((e): e is Building => e instanceof Building && this.co.stakeable(e));
    }
    return this.sites;
  }

  /**
   * Stake outward in a chain: the next site within a link of something linked home, a site that relinks a cut
   * stake first, nearest home next. Pikeneers take it while they've nothing to build, the staker squads always.
   */
  private stakes(hall: Building | undefined) {
    const g = this.g,
      p = this.p,
      co = this.co;
    if (!hall) return;
    const reach = ZERO.link * TILE;
    const nodes = this.nodes();
    const cut = co.stakes.filter((s) => s.team === p.team && !s.linked);
    const taken = new Set([...this.duty.values()].map((d) => d.site));
    const want: Building[] = [];
    for (const b of this.allSites()) {
      if (b.dead || taken.has(b) || co.stakeOn(b, p.team) || (this.badSite.get(b) ?? -1e9) > g.time - 180) continue;
      if (!nodes.some((n) => dhypot(n.x - b.cx, n.z - b.cz) <= reach)) continue;
      if (monstersNear(g, b.cx, b.cz, 14) || this.foesNear(b.cx, b.cz, 14) >= 3) continue;
      want.push(b);
    }
    const score = (b: Building) => b.distTo(hall.cx, hall.cz) - (cut.some((s) => dhypot(s.x - b.cx, s.z - b.cz) <= reach) ? 200 : 0) - (b.key === 'goldmine' ? 30 : 0);
    want.sort((a, b) => score(a) - score(b) || a.id - b.id);
    // squads at work: done when the stake stands, given up after a minute and a half
    for (const [id, d] of this.duty) {
      const sq = this.squad(id);
      const done = !!co.stakeOn(d.site, p.team);
      if (!sq || done || d.site.dead || g.time - d.since > 90 || this.refit.has(id)) {
        if (sq && !done && g.time - d.since > 90) this.badSite.set(d.site, g.time);
        this.duty.delete(id);
        continue;
      }
      this.goStand(sq, d.site);
    }
    for (const sq of co.squads) {
      if (sq.team !== p.team || this.duty.has(sq.id) || this.refit.has(sq.id)) continue;
      const pikes = sq.key === 'worker';
      if (!(pikes ? sq.men.some((m) => m.order.type === 'idle' || m.order.type === 'standGround') : this.stakers.has(sq.id))) continue;
      const site = want.shift();
      if (!site) {
        // nothing to stake: stand guard on the stake furthest out (a held stake can't be pulled down)
        this.guardStake(sq, hall);
        continue;
      }
      this.duty.set(sq.id, { site, since: g.time });
      this.goStand(sq, site);
    }
  }

  /** To the near side of the site, then stand there (standing is how a stake is planted). */
  private goStand(sq: Squad, site: Building) {
    // (a Pikeneer the economy sent to build stays at it)
    const men = sq.men.filter((m) => m.order.type !== 'build' && m.order.type !== 'repair' && !m.hidden);
    const lead = men[0];
    if (!lead) return;
    if (site.distTo(lead.pos.x, lead.pos.z) <= ZERO.near * TILE * 0.8) {
      for (const m of men) if (m.order.type !== 'standGround' && !m.moving) m.command({ type: 'standGround' });
      return;
    }
    const dx = lead.pos.x - site.cx,
      dz = lead.pos.z - site.cz,
      d = dhypot(dx, dz) || 1;
    const off = (site.size / 2 + 1) * TILE;
    const x = site.cx + (dx / d) * off,
      z = site.cz + (dz / d) * off;
    const o = lead.order;
    // (a man the economy pulled off and let go catches up)
    const go = o.type !== 'move' || dhypot(o.x - x, o.z - z) > 4 * TILE ? men : men.filter((m) => m.order.type === 'idle');
    if (go.length) this.g.issueMove(go, x, z, 'move');
  }

  /** What a stake links to: the camp's standing buildings (not Pavises) and our stakes that link home. */
  private nodes() {
    const nodes: { x: number; z: number }[] = this.p.buildings.filter((b) => !b.dead && b.built && b.key !== 'wall').map((b) => ({ x: b.cx, z: b.cz }));
    for (const s of this.co.stakes) if (s.team === this.p.team && s.linked) nodes.push(s);
    return nodes;
  }

  /**
   * A Cook Tent or Watch Wagon goes up toward the nearest vein or ley stones just out of a link's reach, so the
   * chain can be carried on to it (any camp building links).
   */
  override spot(k: BuildingKey): [number, number] | null {
    if (k !== 'farm' && k !== 'tower') return null;
    const hall = this.core.hall();
    if (!hall) return null;
    const reach = ZERO.link * TILE,
      nodes = this.nodes();
    let best: Building | null = null,
      bd = Infinity;
    for (const b of this.allSites()) {
      if (b.dead || (b.key !== 'goldmine' && b.key !== 'leystone') || this.co.stakeOn(b, this.p.team) || monstersNear(this.g, b.cx, b.cz, 14)) continue;
      let near = Infinity;
      for (const n of nodes) near = Math.min(near, dhypot(n.x - b.cx, n.z - b.cz));
      if (near <= reach || near > reach * 2.2) continue;
      const d = b.distTo(hall.cx, hall.cz);
      if (d < bd && this.g.map.landReachable(Math.floor(hall.cx / TILE), Math.floor(hall.cz / TILE), b.tx, b.tz, b.size)) {
        bd = d;
        best = b;
      }
    }
    if (!best) return null;
    // two thirds of a link short of it, on the way from home
    const dx = hall.cx - best.cx,
      dz = hall.cz - best.cz,
      d = dhypot(dx, dz) || 1;
    const r = Math.min(d * 0.6, reach * 0.6);
    return this.core.findSpot(k, best.cx + (dx / d) * r, best.cz + (dz / d) * r, 0, 6);
  }

  /** A squad with no site to take holds the linked stake furthest from home. */
  private guardStake(sq: Squad, hall: Building) {
    let far: Building | null = null,
      fd = -1;
    for (const s of this.co.stakes) {
      if (s.team !== this.p.team || !s.linked) continue;
      const d = dhypot(s.x - hall.cx, s.z - hall.cz);
      if (d > fd) {
        fd = d;
        far = s.site;
      }
    }
    if (far) this.goStand(sq, far);
    else for (const m of sq.men) if (m.order.type === 'idle') m.command({ type: 'standGround' });
  }

  private squad(id: number) {
    return this.co.squads.find((s) => s.id === id);
  }

  // ---------------------------------------------------------------------------
  // Retreat, the Contract, Pavises

  /** A squad down to a third of its men runs home on Retreat, and the plan keeps it there till it has refilled. */
  private retreats(hall: Building | undefined) {
    const g = this.g,
      p = this.p,
      co = this.co;
    for (const [id, until] of this.refit) {
      const sq = this.squad(id);
      if (!sq || g.time > until || (sq.men.length >= sq.size && !co.retreating(sq.men[0]))) this.refit.delete(id);
    }
    if (!hall) return;
    for (const sq of co.squads) {
      if (sq.team !== p.team || sq.key === 'worker' || this.refit.has(sq.id) || sq.men.length * 3 > sq.size) continue;
      const lead = sq.men[0];
      if (lead.hidden || hall.distTo(lead.pos.x, lead.pos.z) < 14 * TILE) continue;
      if (g.apply(p.team, { k: 'retreat', u: sq.men.map((m) => m.id) }) === null) {
        this.refit.set(sq.id, g.time + 60);
        this.duty.delete(sq.id);
      }
    }
  }

  /** One Contract, by the foe: Siege against a turtle, Riders against a slow people, Lairbreaker otherwise. */
  private contract() {
    const g = this.g,
      p = this.p;
    if (this.co.contract[p.team] || !p.has('keep')) return;
    const foe = g.pickFoe(p.team);
    const f = foe === null ? null : g.players[foe].faction;
    const towers = foe === null ? 0 : this.core.intel.buildingsOf(foe).filter((b) => !b.dead && !!b.def.weapon).length;
    const c: ContractKey = f === 'crown' || towers >= 3 ? 'siege' : f === 'well' || f === 'rime' ? 'riders' : 'lairbreaker';
    g.apply(p.team, { k: 'contract', c });
  }

  /** A Pavise where the army gathers, and one more for each tier. */
  private pavise(hall: Building) {
    const p = this.p;
    if (!p.has('barracks') || p.gold < 300) return;
    let n = 0;
    for (const b of p.buildings) if (!b.dead && b.key === 'wall') n++;
    for (const u of p.units) if (!u.dead && u.order.type === 'build' && u.order.key === 'wall') n++;
    if (n >= 1 + p.tier()) return;
    const at = this.rally(hall, this.core.enemyBase());
    const spot = this.core.findSpot('wall', at.x, at.z, 1, 6);
    if (spot) this.core.assignBuilder('wall', spot);
  }

  /** Squads eat three or four places at a time: a Cook Tent goes up further ahead of need than the core's. */
  private cookTents(hall: Building) {
    const p = this.p,
      d = buildingDef(p.faction, 'farm');
    if (p.foodCap >= 200 || !p.canAfford(d.cost)) return;
    let rising = 0;
    for (const b of p.buildings) if (!b.dead && !b.built && b.key === 'farm') rising++;
    for (const u of p.units) if (!u.dead && !u.hidden && u.order.type === 'build' && u.order.key === 'farm') rising++;
    if (rising >= 2) return;
    const producers = p.buildings.filter((b) => !b.dead && b.built && !isSeat(b.key) && !!b.def.trains?.length).length;
    if (p.foodCap - p.foodUsed + rising * (d.food ?? 0) >= 6 + producers * 6) return;
    const spot = this.spot('farm') ?? this.core.findSpot('farm', hall.cx, hall.cz, 2, 14);
    if (spot) this.core.assignBuilder('farm', spot);
  }

  private foesNear(x: number, z: number, r: number) {
    let n = 0;
    for (const t of this.g.foes(this.p.team)) for (const u of this.core.intel.armyOf(t, 60)) if (!u.dead && dhypot(u.pos.x - x, u.pos.z - z) < r * TILE) n++;
    return n;
  }

  // ---------------------------------------------------------------------------
  // The captain, the tallymen, the call-in, the camp

  /** Hire Captain Nell once the camp is fortified (once: after that she comes back by herself), and pick her skills. */
  private captain() {
    const p = this.p,
      g = this.g;
    // skills by a fixed preference, from the two on offer
    const offer = g.companies.nell.offer(p.team);
    if (offer) g.apply(p.team, { k: 'skill', s: PREFER.find((s) => offer.includes(s)) ?? offer[0] });
    if (this.count('captain')) {
      this.nellSeen = g.time;
      return;
    }
    if (g.companies.nell.of(p.team) || g.time - this.nellSeen < 180 || !p.has('keep') || p.gold < 900 || p.oil < 100) return;
    if (p.buildings.some((b) => b.queue.some((q) => q.key === 'captain'))) return;
    const seat = p.buildings.find((b) => b.built && !b.dead && b.def.trains?.includes('captain') && b.queue.length === 0);
    seat?.enqueue('unit', 'captain');
  }

  /** The tallymen and the captain use what they know. */
  private spells(_hall: Building | undefined) {
    const p = this.p;
    for (const u of p.units) {
      if (u.dead || u.hidden || u.order.type === 'cast') continue;
      if (u.key === 'captain') this.nell(u);
      else if (u.key === 'caster') this.tally(u);
    }
  }

  /** Captain Nell in a fight: Last Contract when the line is breaking, then Double Pay, the watch, a charge. */
  private nell(u: Unit) {
    const g = this.g;
    const spells = u.spellList();
    const foe = g.findTarget(u, 6 * TILE, false, true);
    if (!foe) return;
    const near = this.allies(u.pos, 5 * TILE);
    const can = (s: SpellKey, mana: number) => spells.includes(s) && u.mana >= g.manaCost(mana);
    if (can('last', 150) && near >= 6 && this.hurt(u.pos, 5 * TILE) >= 4) return u.command({ type: 'cast', spell: 'last', x: u.pos.x, z: u.pos.z });
    if (can('doublepay', 100) && near >= 5) return u.command({ type: 'cast', spell: 'doublepay', x: u.pos.x, z: u.pos.z });
    if (can('watch', 120) && this.foes(u.pos, 7 * TILE) >= 4) return u.command({ type: 'cast', spell: 'watch', x: u.pos.x, z: u.pos.z });
    // ride down a caster, a siege engine or a champion
    if (can('charge', 60) && foe instanceof Unit && (foe.key === 'caster' || foe.key === 'siege' || foe.def.hero)) u.command({ type: 'cast', spell: 'charge', target: foe });
  }

  /**
   * The Contract's call-in as soon as the Renown is there: against a push on the camp, else the barrage on the
   * foe tower or seat nearest home, the company and the Outriders at the foe's seat.
   */
  private callin(hall: Building | undefined, enemy: Pt) {
    const g = this.g,
      p = this.p,
      c = this.co.contract[p.team];
    const foe = g.pickFoe(p.team);
    if (!c || foe === null || this.co.callError(p.team)) return;
    const push = hall ? this.foeUnits().filter((e) => !e.hidden && !e.isWorker && e.domain === 'land' && hall.distTo(e.pos.x, e.pos.z) < 40 * TILE) : [];
    let at: Pt = enemy;
    if (push.length >= 5) at = { x: push.reduce((s, e) => s + e.pos.x, 0) / push.length, z: push.reduce((s, e) => s + e.pos.z, 0) / push.length };
    else if (c === 'siege' && hall) {
      const t = this.core.intel
        .buildingsOf(foe)
        .filter((b) => !b.dead && (b.def.weapon || isSeat(b.key)))
        .sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz))[0];
      if (t) at = { x: t.cx, z: t.cz };
    }
    g.apply(p.team, { k: 'callin', x: at.x, z: at.z });
  }

  private tally(u: Unit) {
    const g = this.g,
      p = this.p;
    // a broken building within reach: seize it
    if (p.researched.has('spell3') && u.mana >= g.manaCost(120)) {
      const b = g
        .foes(p.team)
        .flatMap((t) => this.core.intel.buildingsOf(t))
        .find((x) => !x.dead && x.built && !isSeat(x.key) && x.hp < x.maxHp * 0.28 && x.distTo(u.pos.x, u.pos.z) < 9 * TILE);
      if (b) return u.command({ type: 'cast', spell: 'writ', target: b });
    }
    // a knot of wounded: pay them
    if (p.researched.has('spell2') && p.gold >= 450 && u.mana >= g.manaCost(30)) {
      const hurt = p.units.find((a) => !a.dead && !a.hidden && a.domain === 'land' && a.hp < a.maxHp * 0.55 && dhypot(a.pos.x - u.pos.x, a.pos.z - u.pos.z) < 10 && this.hurt(a.pos, 2 * TILE) >= 3);
      if (hurt) return u.command({ type: 'cast', spell: 'paywounded', x: hurt.pos.x, z: hurt.pos.z });
    }
    // the dearest foe in reach: price it
    if (u.mana < g.manaCost(50)) return;
    let best: Unit | null = null,
      bv = 0;
    for (const e of g.spatial.query(u.pos.x, u.pos.z, 9 * TILE)) {
      if (!(e instanceof Unit) || e.dead || e.hidden || g.allied(e.team, p.team) || e.team === NEUTRAL || dhypot(e.pos.x - u.pos.x, e.pos.z - u.pos.z) > 8 * TILE || !g.canHit(u, e)) continue;
      const v = unitDef(e.faction, e.key).cost.gold + (e.def.hero ? 2000 : 0);
      if (v > bv) {
        bv = v;
        best = e;
      }
    }
    if (best && bv >= 500) u.command({ type: 'cast', spell: 'appraise', target: best });
  }

  /**
   * A seat about to fall packs up and runs, and a wagon on the road sets up again somewhere safe.
   */
  private camp(hall: Building | undefined, enemy: Pt) {
    const g = this.g,
      p = this.p;
    if (hall && isSeat(hall.key) && hall.built && hall.packAt < 0 && hall.hp < hall.maxHp * 0.3) {
      const foes = this.count2(hall, false, 14 * TILE);
      if (foes >= 6 && foes > this.count2(hall, true, 14 * TILE) * 2) g.apply(p.team, { k: 'pack', b: hall.id });
    }
    for (const w of p.units) {
      if (w.dead || w.order.type !== 'idle') continue;
      const key = g.companies.cargo(w);
      if (!key) continue;
      // away from the foe, toward whatever else we still hold
      const home = p.buildings.find((b) => !b.dead && b.built) ?? null;
      const dx = w.pos.x - enemy.x,
        dz = w.pos.z - enemy.z,
        d = dhypot(dx, dz) || 1;
      const x = home ? (home.cx + w.pos.x) / 2 : w.pos.x + (dx / d) * 20,
        z = home ? (home.cz + w.pos.z) / 2 : w.pos.z + (dz / d) * 20;
      const spot = this.core.findSpot(key, x, z, 2, 14);
      if (spot) g.apply(p.team, { k: 'unpack', u: [w.id], tx: spot[0], tz: spot[1] });
    }
  }

  /** Every standing foe's units (all sides not allied with ours). */
  private foeUnits() {
    return this.g.foes(this.p.team).flatMap((t) => this.core.intel.unitsOf(t).filter((u) => !u.dead));
  }
  /** Soldiers within `r` of a building: ours and our allies', or our foes'. */
  private count2(at: Building, friends: boolean, r: number) {
    const g = this.g;
    return g.spatial.query(at.cx, at.cz, r + at.radius).filter((e) => e instanceof Unit && !e.dead && !e.isWorker && e.team !== NEUTRAL && g.allied(e.team, this.p.team) === friends && at.distTo(e.pos.x, e.pos.z) < r).length;
  }
  private allies(at: Pt, r: number) {
    return this.g.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && e.team === this.p.team && !e.isWorker && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
  private foes(at: Pt, r: number) {
    return this.g.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && e.team !== NEUTRAL && !this.g.allied(e.team, this.p.team) && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
  private hurt(at: Pt, r: number) {
    return this.g.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && e.team === this.p.team && e.hp < e.maxHp * 0.7 && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
}
