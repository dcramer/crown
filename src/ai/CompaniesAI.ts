/**
 * How a good player plays the Company of Zeroes (docs/AI.md, docs/factions/free-companies.md): stakes
 * planted outward in a chain from the HQ (cut links first, foe flags pulled on the way), a squad or two
 * kept on that duty, any squad down to a third of its men sent home on Retreat to refill, Pavises at the
 * rally, Ribald Guns in the line, one Contract signed by the foe it faces and its call-in spent as the
 * Renown comes in. And as before: Captain Nell paying double in a fight, tallymen pricing foes, paying the
 * wounded and seizing broken buildings, and a camp that packs up and runs when its seat is about to fall.
 * The rest of the roster: an Outrider pair on the flags, the Powder Carts' barrage on whatever is in reach,
 * Petardiers sent to the building the army is already at, a Spyglass Balloon over the stake furthest out, and
 * the Munitions spent as they come (barrages, petards, Outriders, carts and drakes).
 */
import { seamYield } from '../core/Seams';
import { buildingDef, isSeat, unitDef, type BuildingKey, type SpellKey, type UnitKey, NEUTRAL } from '../core/defs';
import type { Skill } from '../core/Nell';
import { ZERO, type ContractKey, type Squad } from '../core/Company';
import type { Entity } from '../entities/Entity';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import { TILE } from '../world/GameMap';
import { dhypot } from '../core/dmath';
import { Plan, type Pt } from './People';
import { monstersNear } from './Economy';

/** The skills the AI's captain prefers, best first. */
const PREFER: Skill[] = ['last', 'doublepay', 'ledger', 'watch', 'charge', 'dirty'];

/** The squads that stake for good, besides one Outrider pair. */
const FOOT = new Set<string | undefined>(['melee', 'ranged']);

export class CompaniesPlan extends Plan {
  override opening: [BuildingKey, number][] = [['barracks', 1], ['mill', 1], ['tower', 1]];
  // (the Powder Store before a second Muster Post: the Petardiers and the Spyglass Balloon come from it)
  override tech: [BuildingKey, number][] = [['smith', 1], ['workshop', 1], ['arcane', 1], ['stables', 1], ['barracks', 2], ['barracks', 3], ['aviary', 1], ['barracks', 4]];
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
    const p = this.p;
    // (Munitions piling up: the drakes, the carts and the Outriders are what aether buys)
    const rich = p.oil > 400;
    if (b.key === 'aviary') return p.oil >= 250 ? [['air', 1]] : [];
    const out = super.mix(b);
    if (b.key !== 'barracks') return out;
    for (const o of out) if (o[0] === 'cavalry') o[1] = rich ? 5 : 3;
    if (rich && p.has('smith') && !out.some((o) => o[0] === 'siege')) out.push(['siege', 2]);
    // (the Triflemen's handguns are the line, as riflemen are; the Arbalest Team is for armour)
    for (const o of out) if (o[0] === 'melee') o[1] = 5;
    for (const o of out) if (o[0] === 'ranged') o[1] = 2;
    if (p.has('mill')) out.push(['ribald', 2]);
    if (p.meets(unitDef(p.faction, 'lairbreaker').requires) && this.count('lairbreaker') < 3 + this.count('troll')) out.push(['lairbreaker', 2]);
    if (p.researched.has('brood')) out.push(['warg', 1], ['troll', 1]);
    return out;
  }

  /**
   * Squads are dear and the barracks never idles, so the next building on the list is saved for first: without
   * it a company fought the whole war from one Muster Post.
   */
  override reserve() {
    // a Cook Tent comes before anything else when the cap is near or one was razed
    if (this.tentDue(true)) return buildingDef(this.p.faction, 'farm').cost.gold;
    const hall = this.core.hall();
    if (hall && this.forwardDue(hall)) return buildingDef(this.p.faction, 'farm').cost.gold;
    // the Drake Pens standing and no drake yet: a drake is 1800, which squads would always spend first
    // (gold is kept back only for what the aether is nearly there for: short of ley, banked gold buys nothing)
    const p = this.p,
      want = this.drakeDue() ? unitDef(p.faction, 'air').cost : this.nextTech()?.cost;
    return want && p.oil >= want.oil - 100 ? want.gold : 0;
  }

  /** The Drake Pens stand and no drake is out: the first one is saved for, gold and aether both. */
  private drakeDue() {
    return this.p.has('aviary') && !this.count('air');
  }

  /** Aether the barrages and petards leave alone while the first drake is saved for. */
  private drakeOil() {
    return this.drakeDue() ? unitDef(this.p.faction, 'air').cost.oil : 0;
  }

  /** Our Cook Tents razed and not yet rebuilt. */
  private razed = 0;

  override onDeath(e: Entity) {
    if (e instanceof Building && e.team === this.p.team && e.key === 'farm' && e.built) this.razed++;
    if (e instanceof Unit) this.sapAt.delete(e);
    else if (e instanceof Building) this.sapBad.delete(e);
  }

  /** Tents rising or on their way. */
  private tentsRising() {
    const p = this.p;
    let n = 0;
    for (const b of p.buildings) if (!b.dead && !b.built && b.key === 'farm') n++;
    for (const u of p.units) if (!u.dead && !u.hidden && u.order.type === 'build' && u.order.key === 'farm') n++;
    return n;
  }

  /**
   * Is a Cook Tent wanted now: one razed, or the cap within two squads per producer (squads eat three or four
   * places at a time)? `urgent` asks for half that lead: the point at which the gold is saved for it ahead of squads.
   */
  private tentDue(urgent = false) {
    const p = this.p,
      d = buildingDef(p.faction, 'farm');
    if (p.foodCap >= 200) return false;
    const rising = this.tentsRising(),
      free = p.foodCap - p.foodUsed;
    // (a third at once only when the cap is all but reached: a push trains every producer's squad together)
    if (rising >= (free < 8 ? 3 : 2)) return false;
    if (this.razed > rising) return true;
    const producers = p.buildings.filter((b) => !b.dead && b.built && !isSeat(b.key) && !!b.def.trains?.length).length;
    // (eight places a producer: two squads each; and never under twelve: a tent stands about 70 s after it is
    // asked for, the Pikeneers walking home from their stakes, and the first Muster Post and the HQ eat that much
    // in the time: at eight, a Company on the Moot sat at its cap a minute and a half with the gold in hand)
    const lead = Math.max(12, producers * 8);
    return free + rising * (d.food ?? 0) < (urgent ? lead / 2 : lead);
  }

  /** The first building on the tech list still wanted, if its needs are met (from the fifth minute: the opening is the core's). */
  private nextTech() {
    const p = this.p;
    if (this.g.time < 300) return null;
    for (const [k, n] of this.tech) {
      let have = 0;
      for (const b of p.buildings) if (!b.dead && b.key === k) have++;
      for (const u of p.units) if (!u.dead && u.order.type === 'build' && u.order.key === k) have++;
      if (have >= n) continue;
      const d = buildingDef(p.faction, k);
      return p.meets(d.requires) ? d : null;
    }
    return null;
  }

  /** What the reserve saved for: raised as soon as the gold is there (the core's own check counts it twice). */
  private techUp(hall: Building) {
    const d = this.nextTech();
    if (!d || !this.p.canAfford(d.cost)) return;
    const spot = this.core.findSpot(d.key, hall.cx, hall.cz, 2, 18);
    if (spot) this.core.assignBuilder(d.key, spot);
  }

  /** Camp wagons, and squads on stake duty or gone home to refill (asked as each soldier is enlisted). */
  override owns(u: Unit) {
    if (u.key === 'camp' || u.key === 'scout') return true;
    // a Hired Drake is the plan's own while it strafes foot
    if (u.key === 'air') return u.order.type === 'attack' && u.order.target instanceof Unit && !u.order.target.dead;
    // a Petardier marches with the army, and is the plan's own once it goes for a building
    if (u.key === 'sapper') return (u.order.type === 'attack' && u.order.target instanceof Building) || this.co.retreating(u);
    const sq = this.co.squadOf(u);
    if (!sq) return false;
    if (this.stakers.has(sq.id) || this.refit.has(sq.id)) return true;
    // one Outrider pair rides the flags: it takes them two and a half times quicker
    if (sq.key === 'cavalry' && ![...this.stakers].some((id) => this.squad(id)?.key === 'cavalry')) {
      this.stakers.add(sq.id);
      return true;
    }
    // the first foot squad stakes the map, Triflemen or an Arbalest Team; a second from the eighth minute (Triflemen
    // alone: an opening of Ribald Guns and Arbalests staked nothing past its first vein to minute 15)
    if ((sq.key === 'melee' || sq.key === 'ranged') && [...this.stakers].filter((id) => FOOT.has(this.squad(id)?.key)).length < (this.g.time > 480 ? 2 : 1)) {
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
    if (hall) this.forwardCamp(hall);
    if (hall) this.techUp(hall);
    this.wagons();
    this.pikeneers();
    this.munitions();
    this.barrage();
    this.reinforcing();
    this.petardiers();
    this.drakes();
    this.balloon(hall);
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
    // (no ley stones held: Munitions buy the Counting House, the drakes and the barrages, so the stones come first)
    const dry = !co.stakes.some((s) => s.team === p.team && s.linked && s.kind === 'ley');
    const score = (b: Building) => b.distTo(hall.cx, hall.cz) - (cut.some((s) => dhypot(s.x - b.cx, s.z - b.cz) <= reach) ? 200 : 0) - (b.key === 'goldmine' ? 30 * seamYield(g, b) : 0) - (dry && b.key === 'leystone' ? 120 : 0);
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
      // (the Outriders ride for the furthest site on the list: they're quick there and quick to stake it)
      const site = sq.key === 'cavalry' ? want.pop() : want.shift();
      if (!site) {
        // nothing to stake: stand guard on the stake furthest out (a held stake can't be pulled down)
        this.guardStake(sq, hall);
        continue;
      }
      this.duty.set(sq.id, { site, since: g.time });
      this.goStand(sq, site);
    }
  }

  /** To the near side of the site, then stand there (standing is how a stake is planted, and how one is held). */
  private goStand(sq: Squad, site: Building, guard = false) {
    // (a Pikeneer the economy sent to build stays at it)
    const men = sq.men.filter((m) => m.order.type !== 'build' && m.order.type !== 'repair' && !m.hidden);
    const lead = men[0];
    if (!lead) return;
    // a man already where a stake plants (still, within `near` of the site's edge) stands there: sent on to one
    // spot beside the vein, three Pikeneers jostled for it, none stood, and a vein in reach went unstaked to minute 13.
    // One is enough, and the rest stand easy: a ring of them holding their ground walled a wagon into the camp.
    let at: Unit | null = null;
    for (const m of men) if (site.distTo(m.pos.x, m.pos.z) <= ZERO.near * TILE * 0.9 && (!at || m.order.type === 'standGround')) at = m;
    if (at) {
      if (at.order.type !== 'standGround') at.command({ type: 'standGround' });
      if (!guard) {
        for (const m of men) if (m !== at && m.order.type === 'standGround') m.command({ type: 'idle' });
        return;
      }
      // a squad holding the far stake stands as a body, as a post (at ease, its men chased what came and won fewer
      // fights), anywhere about it: held to the planting reach, the men a few tiles off stood idle there for minutes
      for (const m of men) {
        if (m === at || m.order.type !== 'idle') continue;
        if (site.distTo(m.pos.x, m.pos.z) <= 5 * TILE) m.command({ type: 'standGround' });
        else this.g.issueMove([m], at.pos.x, at.pos.z, 'move');
      }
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
   * A Cook Tent goes up behind the HQ, away from the foe (a razed tent is supply lost). A Watch Wagon goes up
   * toward the nearest vein or ley stones just out of a link's reach, so the chain can be carried on to it (any
   * camp building links).
   */
  override spot(k: BuildingKey): [number, number] | null {
    if (k !== 'farm' && k !== 'tower') return null;
    const hall = this.core.hall();
    if (!hall) return null;
    if (k === 'farm') {
      const foe = this.core.enemyBase(),
        dx = hall.cx - foe.x,
        dz = hall.cz - foe.z,
        d = dhypot(dx, dz) || 1;
      return this.core.findSpot('farm', hall.cx + (dx / d) * 10 * TILE, hall.cz + (dz / d) * 10 * TILE, 1, 14);
    }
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
    if (far) this.goStand(sq, far, true);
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
      // (nor its man out scouting: a squad short of men, its one far off on the walk, ran home with him before he'd seen the foe)
      if (lead.hidden || hall.distTo(lead.pos.x, lead.pos.z) < 14 * TILE || sq.men.some((m) => this.core.scouting(m))) continue;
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
    const towers = foe === null ? 0 : this.core.intel.buildingsOf(foe).filter((b) => !!b.def.weapon).length;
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

  /**
   * Munitions spent as they come: the core's production weighs gold alone, so the units aether buys (Outriders,
   * Powder Carts, Tallymen, drakes) are queued here, each to a modest count, while the gold is there for them.
   */
  private munitions() {
    const p = this.p,
      t = this.g.time,
      hall = this.core.hall();
    // (what the next tier costs in aether stays in the chest: the Counting House is 500 of it)
    const next = hall?.def.upgradesTo?.[0];
    const keep = next ? buildingDef(p.faction, next).cost.oil : 0;
    if (p.oil - keep < 150 || this.tentDue(true)) return;
    // (the dearest first: a drake is a long save, and the rest would always spend it first)
    const want: [UnitKey, number][] = [
      ['air', 1 + Math.floor(t / 900)],
      ['caster', 1 + Math.floor(t / 900)],
      ['cavalry', 2 + Math.floor(t / 300)],
      ['siege', 1 + Math.floor(t / 600)],
    ];
    for (const [k, n] of want) {
      const d = unitDef(p.faction, k);
      // (the first drake saved for: nothing else is bought with the aether till it's out)
      if (k === 'air' && this.drakeDue() && p.meets(d.requires) && !p.canAfford(d.cost)) return;
      if (this.count(k) >= n * (d.squad ?? 1) || !p.meets(d.requires) || !p.canAfford(d.cost) || p.oil - d.cost.oil < keep || p.foodUsed + (d.squad ?? 1) > p.foodCap) continue;
      const b = p.buildings.find((x) => x.built && !x.dead && x.def.trains?.includes(k) && x.queue.length < 2 && !x.queue.some((q) => q.key === k));
      if (b && b.enqueue('unit', k) === null) return;
      // a drake wanted and its pens standing: save for it rather than spend the aether elsewhere
      if (k === 'air' && b) return;
    }
  }

  /**
   * Buy men back only out of what isn't saved for the next Cook Tent or building on the list, except while a squad
   * out on a push is short: a line left to bleed while the gold waited on a drake bought nobody back at its
   * Tallyman (tally.reinforced 0.85 a game, half the games none).
   */
  private reinforcing() {
    const p = this.p,
      saving = this.reserve(),
      front = this.co.squads.some((sq) => sq.team === p.team && sq.men.length > 0 && sq.men.length < sq.size && this.core.committed(sq.men[0])),
      hold = saving > 0 && p.gold < saving + 200 && !front;
    if (hold !== this.co.hold[p.team]) this.g.apply(p.team, { k: 'hold', on: hold ? 1 : 0 });
  }

  // ---------------------------------------------------------------------------
  // The carts, the Petardiers, the balloon

  /** Each ready Powder Cart lays its barrage on the nearest foe building in reach, else on a knot of foes. */
  private barrage() {
    const g = this.g,
      p = this.p,
      reach = ZERO.barrage.reach * TILE;
    if (p.oil < ZERO.barrage.cost + this.drakeOil()) return;
    for (const cart of p.units) {
      if (cart.dead || cart.hidden || cart.key !== 'siege' || this.co.reload(cart) > 0) continue;
      let at: Pt | null = null,
        bd = reach;
      for (const t of g.foes(p.team))
        for (const b of this.core.intel.buildingsOf(t)) {
          const d = b.distTo(cart.pos.x, cart.pos.z);
          if (d < bd) {
            bd = d;
            at = { x: b.cx, z: b.cz };
          }
        }
      if (!at)
        for (const { u: e, x, z } of this.foeUnits())
          if (!e.isWorker && e.domain === 'land' && dhypot(x - cart.pos.x, z - cart.pos.z) < reach && this.foes({ x, z }, 3 * TILE) >= 4) {
            at = { x, z };
            break;
          }
      if (at) g.apply(p.team, { k: 'barrage', u: [cart.id], x: at.x, z: at.z });
    }
  }

  /** Each Petardier's mark, since when and how far off it was; marks given up on, till when. */
  private sapAt = new Map<Unit, { t: Entity; at: number; d: number }>();
  private sapBad = new Map<Building, number>();

  /** A Petardier team or two from the Powder Store, marching with the army; each goes for a foe building that comes within reach. */
  private petardiers() {
    const g = this.g,
      p = this.p;
    // (one sapper team, two from the fifteenth minute)
    const teams = (g.time > 900 ? 2 : 1) * (unitDef(p.faction, 'sapper').squad ?? 1);
    if (p.has('workshop') && this.count('sapper') < teams && p.gold > 700 && p.oil >= ZERO.petard.cost) this.train('sapper');
    for (const u of p.units) {
      if (u.dead || u.hidden || u.key !== 'sapper' || this.co.retreating(u)) continue;
      const o = u.order;
      if (o.type === 'attack' && o.target instanceof Building) {
        // a mark it gets no nearer to in 20 s (behind a wall, in the woods) is left for two minutes
        const t = o.target,
          d = t.distTo(u.pos.x, u.pos.z),
          since = this.sapAt.get(u);
        if (!since || since.t !== t) this.sapAt.set(u, { t, at: g.time, d });
        else if (g.time - since.at > 20) {
          if (since.d - d < 2 * TILE) {
            this.sapBad.set(t, g.time + 120);
            u.command({ type: 'idle' });
          } else this.sapAt.set(u, { t, at: g.time, d });
        }
        continue;
      }
      if (p.oil < ZERO.petard.cost + this.drakeOil()) continue;
      // (on a push, any foe building seen within 30 tiles: the army is going that way, and a mark beats lighting by luck)
      let mark: Building | null = null,
        bd = (this.core.committed(u) ? 30 : 14) * TILE;
      for (const t of g.foes(p.team))
        for (const b of this.core.intel.buildingsOf(t)) {
          if ((this.sapBad.get(b) ?? 0) > g.time) continue;
          const d = b.distTo(u.pos.x, u.pos.z);
          if (d < bd) {
            bd = d;
            mark = b;
          }
        }
      if (mark) u.command({ type: 'attack', target: mark });
    }
  }

  /** Each Hired Drake strafes the nearest foe foot within 40 tiles: its blows keep their heads down. */
  private drakes() {
    const p = this.p;
    for (const u of p.units) {
      if (u.dead || u.key !== 'air') continue;
      const o = u.order;
      if (o.type === 'attack' && o.target instanceof Unit && !o.target.dead) continue;
      let mark: Unit | null = null,
        bd = 40 * TILE;
      for (const { u: e, x, z } of this.foeUnits()) {
        if (e.domain !== 'land' || e.def.hero || e.def.monster || e.def.radius > 0.25) continue;
        const d = dhypot(x - u.pos.x, z - u.pos.z);
        if (d < bd) {
          bd = d;
          mark = e;
        }
      }
      if (mark) u.command({ type: 'attack', target: mark });
    }
  }

  /** A Spyglass Balloon once three stakes link home, hung over the linked stake furthest out: an observation post. */
  private balloon(hall: Building | undefined) {
    const g = this.g,
      p = this.p;
    if (!hall) return;
    const linked = this.co.stakes.filter((s) => s.team === p.team && s.linked);
    if (p.has('workshop') && linked.length >= 3 && this.count('scout') < (linked.length >= 6 ? 2 : 1) && p.gold > 1000) this.train('scout');
    const taken = new Set<object>();
    for (const u of p.units) {
      if (u.dead || u.key !== 'scout') continue;
      let best: (typeof linked)[number] | null = null,
        bd = -1;
      for (const s of linked) {
        const d = dhypot(s.x - hall.cx, s.z - hall.cz);
        if (!taken.has(s) && d > bd && !monstersNear(g, s.x, s.z, 10)) {
          bd = d;
          best = s;
        }
      }
      if (!best) continue;
      taken.add(best);
      const o = u.order;
      if (dhypot(u.pos.x - best.x, u.pos.z - best.z) > 2 * TILE && (o.type !== 'move' || dhypot(o.x - best.x, o.z - best.z) > TILE)) g.issueMove([u], best.x, best.z, 'move');
      else if (o.type === 'idle') u.command({ type: 'standGround' });
    }
  }

  /**
   * Squads eat three or four places at a time: a Cook Tent goes up further ahead of need than the core's, a razed
   * one is put back first, and the gold for it is saved ahead of squads (reserve()).
   */
  private cookTents(hall: Building) {
    const p = this.p,
      d = buildingDef(p.faction, 'farm');
    if (!this.tentDue() || !p.canAfford(d.cost)) return;
    const rebuild = this.razed > this.tentsRising();
    const spot = this.spot('farm') ?? this.core.findSpot('farm', hall.cx, hall.cz, 2, 14);
    if (spot && this.core.assignBuilder('farm', spot) && rebuild) this.razed--;
  }

  /**
   * A forward camp: a Cook Tent beside the linked stake nearest the foe, so a squad at the front refills there
   * rather than walking home (a claimed village or ruin is no camp). Put back when razed, from the fifth minute.
   */
  private forwardCamp(hall: Building) {
    const p = this.p;
    const at = this.forwardDue(hall);
    if (!at || !p.canAfford(buildingDef(p.faction, 'farm').cost)) return;
    const spot = this.core.findSpot('farm', at.x, at.z, 2, 8);
    if (spot) this.core.assignBuilder('farm', spot);
  }

  /** Where a forward camp is wanted: the linked stake nearest the foe, 20 tiles or more out, with no camp building of ours by it. */
  private forwardDue(hall: Building): Pt | null {
    const g = this.g,
      p = this.p;
    if (g.time < 300) return null;
    const foe = this.core.enemyBase();
    let at: Pt | null = null,
      bd = Infinity;
    for (const s of this.co.stakes) {
      if (s.team !== p.team || !s.linked || dhypot(s.x - hall.cx, s.z - hall.cz) < 20 * TILE) continue;
      const d = dhypot(s.x - foe.x, s.z - foe.z);
      if (d < bd) {
        bd = d;
        at = { x: s.x, z: s.z };
      }
    }
    if (!at) return null;
    const reach = ZERO.reinforce.reach * TILE;
    for (const b of p.buildings) if (!b.dead && b.key !== 'wall' && !b.def.capturable && b.distTo(at.x, at.z) < reach) return null;
    for (const u of p.units) if (!u.dead && u.order.type === 'build' && u.order.key === 'farm' && dhypot(u.order.tx * TILE - at.x, u.order.tz * TILE - at.z) < reach) return null;
    return at;
  }

  /** A Watch Wagon carried out to the next site past a link's reach, while the chain has somewhere to go. */
  private wagons() {
    const p = this.p,
      d = buildingDef(p.faction, 'tower');
    if (this.g.time < 360 || !p.canAfford(d.cost) || p.gold < d.cost.gold + 400) return;
    let n = 0,
      rising = 0;
    for (const b of p.buildings) if (!b.dead && b.key === 'tower') (b.built ? n++ : rising++);
    for (const u of p.units) if (!u.dead && u.order.type === 'build' && u.order.key === 'tower') rising++;
    if (rising || n >= 2 + Math.floor(this.g.time / 360)) return;
    const spot = this.spot('tower');
    if (spot) this.core.assignBuilder('tower', spot);
  }

  private foesNear(x: number, z: number, r: number) {
    let n = 0;
    for (const t of this.g.foes(this.p.team)) for (const s of this.core.intel.armyOf(t, 60)) if (!s.gone && dhypot(s.x - x, s.z - z) < r * TILE) n++;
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
   * The Contract's call-in as soon as the Renown is there: against a push on the camp, else the barrage on a seen
   * foe building (towers and seats first, the nearest home), the company and the Outriders at the foe's seat.
   */
  private callin(hall: Building | undefined, enemy: Pt) {
    const g = this.g,
      p = this.p,
      c = this.co.contract[p.team];
    const foe = g.pickFoe(p.team);
    if (!c || foe === null || this.co.callError(p.team)) return;
    const push = hall ? this.foeUnits().filter((s) => !s.u.isWorker && s.u.domain === 'land' && hall.distTo(s.x, s.z) < 40 * TILE) : [];
    let at: Pt | null = enemy;
    if (push.length >= 5) at = { x: push.reduce((a, s) => a + s.x, 0) / push.length, z: push.reduce((a, s) => a + s.z, 0) / push.length };
    else if (c === 'siege') {
      // the battery fires only on what the company sees: the nearest seen foe building, towers and seats first
      // (a few of the nearest, each a walk over the entities; none seen, the Renown waits)
      const from = hall ?? this.p.units.find((u) => !u.dead);
      at = null;
      if (from) {
        const seen = this.core.intel
          .buildingsOf(foe)
          .filter((b) => !b.dead)
          .sort((a, b) => a.distTo(from.pos.x, from.pos.z) - b.distTo(from.pos.x, from.pos.z))
          .slice(0, 8)
          .filter((b) => g.sightOn(p.team, b.cx, b.cz));
        const t = seen.find((b) => b.def.weapon || isSeat(b.key)) ?? seen[0];
        if (t) at = { x: t.cx, z: t.cz };
      }
    }
    if (c === 'siege' && at && !g.sightOn(p.team, at.x, at.z)) at = null;
    if (at) g.apply(p.team, { k: 'callin', x: at.x, z: at.z });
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
    if (u.mana >= g.manaCost(50)) {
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
      if (best && bv >= 500) return u.command({ type: 'cast', spell: 'appraise', target: best });
    }
    // out on a push, to the nearest squad short of men: it buys them back beside its Tallyman (on the push's own
    // orders he trailed the squads that needed him by 15 to 60 tiles and more)
    if (!this.core.committed(u) || u.order.type === 'move') return;
    let near: Unit | null = null,
      nd = Infinity;
    for (const sq of this.co.squads) {
      const lead = sq.men[0];
      if (sq.team !== p.team || !lead || sq.men.length >= sq.size || !this.core.committed(lead)) continue;
      const d = dhypot(lead.pos.x - u.pos.x, lead.pos.z - u.pos.z);
      if (d < nd) {
        nd = d;
        near = lead;
      }
    }
    if (near && nd > 4 * TILE) u.command({ type: 'move', x: near.pos.x, z: near.pos.z });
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

  /** Every standing foe's units in view now (all sides not allied with ours). */
  private foeUnits() {
    return this.g.foes(this.p.team).flatMap((t) => this.core.intel.inView(t));
  }

  /** Soldiers within `r` of a building: ours and our allies', or our foes'. */
  private count2(at: Building, friends: boolean, r: number) {
    const g = this.g;
    return g.spatial.query(at.cx, at.cz, r + at.radius).filter((e) => e instanceof Unit && !e.dead && !e.isWorker && e.team !== NEUTRAL && g.allied(e.team, this.p.team) === friends && at.distTo(e.pos.x, e.pos.z) < r).length;
  }
  private allies(at: Pt, r: number) {
    return this.g.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && e.team === this.p.team && !e.isWorker && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
  /** Foe units in view within `r` of a point. */
  private foes(at: Pt, r: number) {
    let n = 0;
    for (const s of this.foeUnits()) if (dhypot(s.x - at.x, s.z - at.z) < r) n++;
    return n;
  }

  private hurt(at: Pt, r: number) {
    return this.g.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && e.team === this.p.team && e.hp < e.maxHp * 0.7 && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
}
