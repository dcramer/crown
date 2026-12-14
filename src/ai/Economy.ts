/**
 * The AI's economy (docs/AI.md): workers trained to need and never idle, supply ahead of the cap,
 * veins taken on a schedule, the people's opening and tech, tiers, research, and gold that piles up
 * turned into production. It holds back gold only for something planned.
 */
import { seamYield } from '../core/Seams';
import { isSeat, BUILD_MENU, RESEARCH, VEIN, REFINE, buildingDef, unitDef, NEUTRAL, type BuildingKey, type Cost } from '../core/defs';
import type { Game } from '../core/Game';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import { N, TILE, tc } from '../world/GameMap';
import { srand } from '../core/rng';
import { dhypot } from '../core/dmath';
import { free, holdGold, type Core, type Plan } from './People';
import { gnashBuild } from './GnashAI';
import { Mining } from './Mining';
import { townSpot } from './Town';

/** What the economy needs from the AI beyond the plan's view of the core. */
export interface EconomyHost extends Core {
  readonly plan: Plan;
  /** Soldiers standing (the army's head count). */
  armySize(): number;
  /** Ask the army to see a far vein claimed safely. */
  escort(at: Building): void;
  /** The aether fallback (Aether.ts): the gold it is saving toward a sink. */
  readonly aether: { held: number };
}

const ZERO: Cost = { gold: 0, oil: 0 };

export class Economy {
  /** Held back this think for something planned: a tier, a champion, the next opening building. */
  reserve: Cost = { ...ZERO };
  /** The part of the reserve owed to sites a builder is walking to lay: never halved, or the builder arrives broke. */
  private committed: Cost = { ...ZERO };
  /** Saving for supply this think: production gets no share of the savings. */
  supplyShort = false;
  /** Income has dried up and the treasury is empty: the army fights with what it has. */
  starved = false;
  private buildOrders = new Map<Unit, { t: number; key: string; limit: number }>();
  /** Sites whose builder never got going (blocked, unreachable), and when: tried again after five minutes. */
  private badSpots = new Map<string, number>();
  private nextExpand = 0;
  /** Since when the building list has waited on gold (null: it isn't waiting). */
  private waiting: number | null = null;
  /** Two or more workers stand idle with nothing to crew: claims may reach further, and the army clears for them at once. */
  spareHands = false;
  /** A vein or stone worth claiming (or clearing) was found this think. */
  private claimable = false;
  /** The nearest vein (or ley stone) a monster pack sits on, when that's the next one to take: the army clears it. */
  guarded: Building | null = null;
  /** Neutral veins and ley stones, and every seat of power (refreshed every few seconds). */
  private veins: Building[] = [];
  private stones: Building[] = [];
  private seats: Building[] = [];
  private sitesT = -1e9;

  /** A carrying people's mining (Mining.ts), null for the others. */
  private mining: Mining | null;

  /** A soldier has been trained or queued (Army.produce says so). */
  armed = false;

  constructor(private ai: EconomyHost) {
    this.mining = Mining.for(ai.game, ai.player.team);
  }

  private get g() {
    return this.ai.game;
  }
  private get p() {
    return this.ai.player;
  }

  describe() {
    const hall = this.ai.hall();
    if (!hall) return '';
    const vs = this.veins.map((v) => Math.round(v.distTo(hall.cx, hall.cz) / TILE) + (monstersNear(this.g, v.cx, v.cz, 18) ? 'm' : '')).sort();
    const ss = this.stones.map((v) => Math.round(v.distTo(hall.cx, hall.cz) / TILE) + (monstersNear(this.g, v.cx, v.cz, 18) ? 'm' : '')).sort();
    // (not supplyWanted(): it asks the plan, and the Rimeswarm's plan hatches an Overlorn when asked, so a traced
    // game played differently from an untraced one)
    return `seats${this.count("hall")} veins[${vs.join(',')}] stones[${ss.join(',')}] guarded${this.guarded ? Math.round(this.guarded.distTo(hall.cx, hall.cz) / TILE) : '-'} bad${this.badSpots.size} hallq${hall.queue.map((q) => q.key).join('+')}`;
  }

  think() {
    const hall = this.ai.hall();
    this.expireBuildOrders();
    if (this.g.time - this.sitesT > 5) this.refreshSites();
    if (!hall) return this.rebuildHall();
    this.starved = this.p.income.gold <= 3 && this.p.gold < 400;
    this.planReserve(hall);
    // the first production building comes before anything greedy: a worker past the sixth, a second works
    const first = this.firstProducer(hall);
    // and then the first soldier before a worker past the eighth: with the gold a little slower, Empire workers took
    // each 400 as it came and the first soldier waited a minute behind them (3.6–3.9 min, from 2.0–2.7). (Past the
    // sixth, as above, cost its Monks two hymns in three: the opening's workers come back late into the war.)
    const arming = !first && !this.armed && this.g.time < 300 && !this.supplyShort && this.producers().length > 0;
    this.trainWorkers(hall, first ? 6 : arming ? 8 : Infinity);
    this.placeWorkers(hall);
    if (!first) this.build(hall);
    this.research();
    // (the people's own economy, groves and conduits, waits for the first production building too)
    if (!first || this.p.faction === 'well') this.ai.plan.economy();
  }

  /**
   * Can we afford this and keep what's held back? `half`: only half of it (one producer keeps training while we save),
   * but all of what a builder is walking to lay (a Company's tent builder came home to 358 gold, the squads having
   * spent half its 625, and gave up: 90 s at the supply cap).
   */
  canSpend(c: Cost, half = false) {
    const p = this.p,
      k = half ? 0.5 : 1,
      r = this.reserve,
      w = this.committed;
    // (a cost with no aether in it is never held up by aether saved for something else)
    return p.gold - w.gold - (r.gold - w.gold) * k >= c.gold && (!c.oil || p.oil - w.oil - (r.oil - w.oil) * k >= c.oil);
  }

  // ---------------------------------------------------------------------------
  // Workers

  private workers() {
    return this.p.units.filter((u) => !u.dead && u.isWorker);
  }

  /** Every crew place in our works and wells, those still rising included. */
  private crewSlots() {
    let n = this.mining?.crewSlots(this.veins) ?? 0;
    // (a works about to run dry needs no new hands)
    const ley = this.ai.plan.aetherWanted();
    for (const b of this.p.buildings) if (!b.dead && b.def.crew && b.def.crewYield && !(b.key === 'mineworks' && b.built && this.secondsLeft(b) < 150) && (ley || b.key !== 'leywell')) n += b.def.crew;
    return n;
  }

  /** Seconds of gold a works has left at its present draw (Infinity for anything else). */
  private secondsLeft(b: Building) {
    if (b.key !== 'mineworks') return Infinity;
    // a Bitter Blossom: its field and what its vein still holds (Gnash.ts)
    if (b.faction === 'horn') return this.g.gnash.secondsLeft(b);
    const draw = (b.def.yields?.gold ?? 0) + (b.def.crewYield?.gold ?? 0) * Math.min(b.inside, b.def.crew ?? 0);
    return draw > 0 ? b.gold / draw : Infinity;
  }

  /** Is there work for a spare worker: a crew place free, or a site worth claiming (or clearing)? */
  workFor() {
    if (this.claimable) return true;
    if (this.mining) {
      this.mining.count();
      if (this.mining.room(this.veins)) return true;
    }
    const ley = this.ai.plan.aetherWanted();
    for (const b of this.p.buildings) if (!b.dead && b.built && b.def.crew && b.def.crewYield && b.inside < b.def.crew && this.secondsLeft(b) > 30 && (ley || b.key !== 'leywell')) return true;
    return false;
  }

  /**
   * Until the first production building stands or rises, it is what gold is for (after a farm when supply is
   * out). Returns true while it is still owed, so the rest of the build waits.
   */
  private firstProducer(hall: Building) {
    const p = this.p;
    const plan = this.ai.plan;
    const k = plan.opening[0]?.[0];
    if (!k || this.count(k) > 0 || this.producers().length) return false;
    const supply = this.supplyWanted();
    if (supply && p.foodCap <= p.foodUsed) {
      if (p.canAfford(this.bdef(supply).cost)) {
        const spot = this.spotFor(supply, hall);
        if (spot) this.assignBuilder(supply, spot);
      }
      return true;
    }
    const c = this.bdef(k).cost;
    if (p.canAfford(c)) {
      const spot = this.spotFor(k, hall);
      if (spot) this.assignBuilder(k, spot);
    } else this.reserve.gold += c.gold;
    return true;
  }

  /** `hold`: no worker past this many. */
  private trainWorkers(hall: Building, hold: number) {
    const p = this.p;
    // a Rimeswarm Drain hatches at whichever Maw has a larva free (and the ones in cocoons count)
    if (this.g.swarm.isMaw(hall)) hall = p.buildings.filter((b) => b.built && !b.dead && this.g.swarm.isMaw(b) && free(b)).sort((a, b) => b.larvae - a.larvae)[0] ?? hall;
    if (!hall.built || !free(hall)) return;
    let have = 0;
    for (const u of p.units) if (!u.dead && u.isWorker) have++;
    if (this.g.swarm.isMaw(hall)) for (const b of p.buildings) for (const q of b.queue) if (q.key === 'worker') have++;
    if (have >= hold) return;
    const want = Math.min(40, Math.round((this.crewSlots() + 1 + this.ai.plan.builders()) * this.ai.level.workers));
    const cost = unitDef(p.faction, 'worker').cost;
    if (have < want && p.foodUsed < p.foodCap && this.canSpend(cost)) hall.enqueue('unit', 'worker');
  }

  /** Spare hands crew the nearest works with room (mine works first), else mend a hurt building, else walk home. */
  private placeWorkers(hall: Building) {
    const p = this.p;
    const ley = this.ai.plan.aetherWanted();
    const crews = p.buildings.filter((b) => !b.dead && b.built && b.def.crew && b.def.crewYield && (ley || b.key !== 'leywell'));
    const coming = new Map<Building, number>();
    for (const u of p.units) if (!u.dead && !u.hidden && u.order.type === 'staff') coming.set(u.order.target, (coming.get(u.order.target) ?? 0) + 1);
    let repairing = p.units.some((u) => !u.dead && u.order.type === 'repair');
    this.mining?.count();
    for (const w of p.units) {
      if (w.dead || !w.isWorker || w.hidden || w.order.type !== 'idle' || this.buildOrders.has(w) || this.ai.plan.errand(w)) continue;
      if (this.mining?.place(w, this.veins)) continue;
      let best: Building | null = null,
        bs = Infinity;
      for (const b of crews) {
        if (b.inside + (coming.get(b) ?? 0) >= (b.def.crew ?? 0)) continue;
        const s = b.distTo(w.pos.x, w.pos.z) - (b.key === 'mineworks' ? 60 : 0);
        if (s < bs) {
          bs = s;
          best = b;
        }
      }
      if (best) {
        w.command({ type: 'staff', target: best });
        coming.set(best, (coming.get(best) ?? 0) + 1);
        continue;
      }
      if (!repairing && p.gold > 600) {
        const hurt = p.buildings.find((b) => !b.dead && b.built && b.hp < b.maxHp * 0.6 && b.distTo(hall.cx, hall.cz) < 60 && this.g.time - b.lastHitTime > 10);
        if (hurt) {
          w.command({ type: 'repair', target: hurt });
          repairing = true;
          continue;
        }
      }
      if (hall.distTo(w.pos.x, w.pos.z) > 30) w.command({ type: 'move', x: hall.cx + (srand() - 0.5) * 8, z: hall.cz + hall.size + 2 });
    }
    // aether not wanted: a well's hand moves to a vein with room, one a tick
    if (ley) return;
    const vein = crews.find((b) => b.key === 'mineworks' && b.inside + (coming.get(b) ?? 0) < (b.def.crew ?? 0) && this.secondsLeft(b) > 30);
    const well = vein && p.buildings.find((b) => !b.dead && b.key === 'leywell' && b.inside > 0);
    const hand = well && p.units.find((u) => !u.dead && u.inside === well);
    if (hand) {
      hand.ejectFrom(well);
      hand.command({ type: 'staff', target: vein });
    }
  }

  /** Workers standing idle with nothing to crew. */
  private idleWorkers() {
    let n = 0;
    for (const w of this.p.units) if (!w.dead && w.isWorker && !w.hidden && w.order.type === 'idle' && !this.buildOrders.has(w)) n++;
    return n;
  }

  /** Send a worker to build: an idle one, else one pulled out of the crew nearest the site. */
  assignBuilder(key: BuildingKey, spot: [number, number]) {
    const p = this.p;
    // the Gnash build at the Yurt, not with Drudges (Gnash.ts)
    if (p.faction === 'horn' && key !== 'mineworks') return gnashBuild(this.g, p, key, spot);
    const cx = tc(spot[0]),
      cz = tc(spot[1]);
    let w: Unit | null = null,
      wd = Infinity;
    for (const u of p.units) {
      if (u.dead || !u.isWorker || u.hidden || u.order.type === 'build' || u.order.type === 'staff' || u.order.type === 'mine' || this.ai.plan.errand(u)) continue;
      const d = dhypot(u.pos.x - cx, u.pos.z - cz) + (u.order.type === 'idle' ? 0 : 40);
      if (d < wd) {
        wd = d;
        w = u;
      }
    }
    // no free hands, or only far ones (a Whisp drawing aether in a far wood walked two minutes to a Moonwell a raid had
    // razed, the side capped the while, with hands at the veins beside it): the miner nearest the site gives up its trip
    if (!w || wd > 24 * TILE) {
      const m = this.mining?.nearestMiner(cx, cz);
      if (m && (!w || dhypot(m.pos.x - cx, m.pos.z - cz) < wd)) w = m;
    }
    if (!w || (wd > 24 * TILE && !this.mining)) {
      // or the crew nearest the site gives one up
      let works: Building | null = null,
        bd = w ? wd : Infinity;
      for (const b of p.buildings) {
        if (b.dead || !b.def.crew || !b.def.crewYield || b.inside <= 0) continue;
        const d = b.distTo(cx, cz);
        if (d < bd) {
          bd = d;
          works = b;
        }
      }
      const hand = works && p.units.find((u) => !u.dead && u.inside === works);
      if (hand) {
        hand.ejectFrom(works!);
        w = hand;
      }
      if (!w) return false;
    }
    w.command({ type: 'build', key, tx: spot[0], tz: spot[1] });
    // its gold is held from now, not from the next think: in this one the army spent it on a soldier, the builder came
    // to a site it couldn't pay for and gave up, and an Empire's Houses waited a minute, capped (once bodies halved and
    // the first House went a walk off the hall instead of beside it)
    const c = this.bdef(key).cost;
    this.reserve.gold += c.gold;
    this.reserve.oil += c.oil;
    // time allowed to get a site going: the walk there (at a worker's pace) plus a minute's slack
    const walk = dhypot(w.pos.x - cx, w.pos.z - cz) / Math.max(0.5, w.def.speed);
    this.buildOrders.set(w, { t: this.g.time, key: `${key}:${spot[0]},${spot[1]}`, limit: 60 + walk * 1.6 });
    return true;
  }

  /** Drop build orders whose worker never got a site going in the time the walk should take. */
  private expireBuildOrders() {
    for (const [w, o] of this.buildOrders) {
      if (w.dead || w.order.type !== 'build') {
        this.buildOrders.delete(w);
        continue;
      }
      if (this.g.time - o.t > o.limit) {
        this.badSpots.set(o.key, this.g.time);
        this.buildOrders.delete(w);
        w.command({ type: 'idle' });
      }
    }
  }

  private rebuildHall() {
    const p = this.p;
    const w = p.units.find((u) => !u.dead && u.isWorker && !u.hidden);
    if (!w || !p.canAfford(buildingDef(p.faction, 'hall').cost) || p.units.some((u) => !u.dead && u.order.type === 'build' && u.order.key === 'hall')) return;
    const spot = this.findSpot('hall', w.pos.x, w.pos.z, 0, 14);
    if (spot) this.assignBuilder('hall', spot);
  }

  // ---------------------------------------------------------------------------
  // What to build

  private bdef(k: BuildingKey) {
    return buildingDef(this.p.faction, k);
  }
  private menu(k: BuildingKey) {
    const m = BUILD_MENU[this.p.faction];
    return m.basic.includes(k) || m.advanced.includes(k);
  }

  /** How many of a building we have, rising or ordered (a tower counts in all its forms). */
  count(k: BuildingKey) {
    const kin = (key: BuildingKey) => key === k || (k === 'tower' && (key === 'guardtower' || key === 'cannontower')) || (k === 'hall' && isSeat(key));
    let n = 0;
    for (const b of this.p.buildings) if (!b.dead && kin(b.key)) n++;
    for (const u of this.p.units) if (!u.dead && !u.hidden && u.order.type === 'build' && kin(u.order.key)) n++;
    return n;
  }

  private rising() {
    let n = 0;
    for (const b of this.p.buildings) if (!b.dead && !b.built) n++;
    for (const u of this.p.units) if (!u.dead && !u.hidden && u.order.type === 'build') n++;
    return n;
  }

  /**
   * Production buildings this people trains its soldiers at now (not a Chapel kept for two Friars, nor a Maw before
   * the Spawning Floe: nothing hatches there yet, and counted, it let a Maw claim go before the Floe at one Tithefields
   * seat, the first Rimeling at minute 3.7).
   */
  producers() {
    const p = this.p;
    return p.buildings.filter((b) => !b.dead && b.built && (!isSeat(b.key) || this.g.swarm.isMaw(b)) && !!b.def.trains?.length && this.ai.plan.mix(b).some(([k]) => p.meets(unitDef(p.faction, k).requires)));
  }

  /** Gold held back for a tier (once an army stands) and for the plan's champion. */
  /** The part of the reserve held for the next tier (this think). */
  private tierHeld = 0;
  private planReserve(hall: Building) {
    this.supplyShort = false;
    this.reserve = { ...ZERO };
    this.committed = { ...ZERO };
    const tier = this.tierWanted(hall);
    if (tier && free(hall) && !this.starved && (this.ai.armySize() >= 6 || this.g.time > this.tierAt(tier) + 120)) {
      const c = this.bdef(tier).cost;
      this.reserve = { gold: holdGold(this.p, c), oil: c.oil };
    }
    this.tierHeld = this.reserve.gold;
    this.reserve.gold += this.ai.plan.reserve();
    this.reserve.oil += this.ai.plan.reserveAether();
    this.reserve.gold += this.ai.aether.held;
    // a building is paid for when its site is laid: whatever a builder is walking to lay, the gold stays for it
    // (once a site, however many builders; nothing once it's laid)
    const p = this.p;
    let seen: Set<string> | null = null;
    for (const u of p.units) {
      if (u.dead || u.hidden || u.order.type !== 'build') continue;
      const o = u.order;
      const id = `${o.key}:${o.tx},${o.tz}`;
      if (seen?.has(id) || p.buildings.some((b) => !b.dead && b.tx === o.tx && b.tz === o.tz)) continue;
      (seen ??= new Set()).add(id);
      const c = this.bdef(o.key).cost;
      this.committed.gold += c.gold;
      this.committed.oil += c.oil;
    }
    this.reserve.gold += this.committed.gold;
    this.reserve.oil += this.committed.oil;
  }

  private tierAt(k: BuildingKey) {
    const d = this.ai.diff;
    if (k === 'keep') return d === 'hard' ? 240 : d === 'easy' ? 420 : 300;
    return d === 'hard' ? 480 : d === 'easy' ? 840 : 600;
  }

  private tierWanted(hall: Building): BuildingKey | null {
    const p = this.p;
    if (this.ai.plan.tierWaits()) return null;
    if (hall.key === 'hall' && p.has('barracks') && this.g.time > this.tierAt('keep')) return 'keep';
    if (hall.key === 'keep' && p.meets(this.bdef('castle').requires) && this.g.time > this.tierAt('castle')) return 'castle';
    return null;
  }

  private build(hall: Building) {
    const p = this.p;
    // tiers come out of the hall's queue
    const tier = this.tierWanted(hall);
    if (tier && hall.built && free(hall) && p.canAfford(this.bdef(tier).cost) && (this.ai.armySize() >= 6 || this.g.time > this.tierAt(tier) + 120)) hall.enqueue('upgrade', tier);

    let sites = this.rising();
    const maxSites = Math.min(5, 2 + Math.floor(this.workers().length / 8) + Math.floor(p.gold / 1500));
    const go = (k: BuildingKey, spot: [number, number] | null) => {
      if (!spot || this.bad(`${k}:${spot[0]},${spot[1]}`) || !this.assignBuilder(k, spot)) return false;
      sites++;
      return true;
    };
    // supply first: free supply never runs below what the production buildings will use while a farm rises
    const supply = this.supplyWanted();
    if (supply && p.canAfford(this.bdef(supply).cost)) go(supply, this.spotFor(supply, hall));
    // (and a farm we can't pay for yet is what the next gold is for: all of it, a capped army can't train)
    else if (supply) {
      this.reserve.gold += this.bdef(supply).cost.gold;
      this.supplyShort = true;
    }
    // then income: a works pays for itself in half a minute, so a free vein comes before anything else
    this.expand(hall);
    if (sites >= maxSites) return;
    // production to match income: a barracks keeps busy on about 30 gold a second
    const fk = this.ai.plan.factory;
    if (this.producersShort() && p.gold - this.reserve.gold >= this.bdef(fk).cost.gold) {
      go(fk, this.spotFor(fk, hall));
      if (sites >= maxSites) return;
    }
    const want = this.nextBuilding();
    if (want) {
      const c = this.bdef(want).cost;
      if (p.canAfford(c) && p.gold - this.reserve.gold >= c.gold) {
        if (go(want, this.spotFor(want, hall))) this.waiting = null;
      }
      // the first production building is worth waiting for; a later one once the list has waited two minutes (the
      // soldiers spend every coin first, and a dear one, the Empire's Monastery, stalled the whole list)
      else if (!this.producers().length || this.g.time - (this.waiting ??= this.g.time) > 120) {
        this.reserve.gold += c.gold;
        this.reserve.oil += c.oil;
      }
      return;
    }
    // nothing on the list: gold piling up anyway becomes another barracks, then towers' upgrades
    const busy = this.producers().every((b) => !free(b) || b.key !== fk);
    if (busy && this.count(fk) < (this.ai.diff === 'easy' ? 2 : 9) && p.gold - this.reserve.gold > 1500) go(fk, this.spotFor(fk, hall));
    this.upgradeTowers();
  }

  /** Fewer barracks than the income keeps busy (a Gnash Hand bought at the Yurt and not yet down counts). */
  producersShort() {
    const p = this.p,
      fk = this.ai.plan.factory;
    const n = this.count(fk) + (p.faction === 'horn' ? this.g.gnash.holdsKey(p.team, fk) : 0);
    return p.has(fk) && n < Math.min(this.ai.diff === 'easy' ? 2 : 9, this.productionIncome());
  }

  /**
   * How many barracks the income keeps busy: one for about 30 gold a second; for the Council, whose wrought
   * wait on aether, one for about 3 aether a second, counting what their Cisterns can refine.
   */
  private productionIncome() {
    const p = this.p;
    if (p.faction !== 'well') return Math.floor(p.income.gold / 30);
    const cisterns = this.count('leywell');
    return Math.max(1, Math.floor((p.income.oil + Math.min(cisterns * REFINE.aether, (p.income.gold * REFINE.aether) / REFINE.gold)) / 3));
  }

  /** The supply building we need now, or null. */
  private supplyWanted(): BuildingKey | null {
    const p = this.p;
    if (this.ai.plan.supply()) return null;
    // the Wellwrought raise no farms: their supply is wells (expand()), and once the stones run out, another Wellhouse
    const k: BuildingKey = this.menu('farm') ? 'farm' : 'hall';
    let rising = 0;
    for (const b of p.buildings) if (!b.dead && !b.built && b.key === k) rising++;
    for (const u of p.units) if (!u.dead && !u.hidden && u.order.type === 'build' && u.order.key === k) rising++;
    // (at most sixteen seats: a Wellhouse is 1,200 gold for six supply and nothing else)
    if (k === 'hall' && this.count('hall') >= 16) return null;
    const food = this.bdef(k).food ?? 4;
    if (p.foodCap + rising * food >= 200 || rising >= 2) return null;
    const head = 4 + this.producers().length * 4;
    return p.foodCap - p.foodUsed + rising * food < head ? k : null;
  }

  /** The next building the plan wants (opening, then tech), or null. */
  private nextBuilding(): BuildingKey | null {
    const p = this.p,
      plan = this.ai.plan;
    for (const list of [plan.opening, plan.tech])
      for (const [k, n] of list) {
        if (this.count(k) >= n || !this.menu(k)) continue;
        if (!p.meets(this.bdef(k).requires)) continue;
        return k;
      }
    return null;
  }

  private spotFor(k: BuildingKey, hall: Building): [number, number] | null {
    const own = this.ai.plan.spot(k);
    if (own) return own;
    if (k === 'tower' || k === 'wardstone') {
      const e = this.ai.enemyBase();
      const dx = e.x - hall.cx,
        dz = e.z - hall.cz,
        d = dhypot(dx, dz) || 1;
      const r = k === 'wardstone' ? 12 : 18;
      return this.findSpot(k, hall.cx + (dx / d) * r, hall.cz + (dz / d) * r, 0, 8);
    }
    // (a seat wants room: search further out)
    if (isSeat(k)) return this.findSpot(k, hall.cx, hall.cz, 10, 30);
    this.nearKeep(hall.cx, hall.cz);
    return townSpot(this.g, this.p, hall, k, this) ?? this.findSpot(k, hall.cx, hall.cz, 5, 16);
  }

  /** Lionguard and Tuskborn watchtowers grow into bow or bombard towers once gold allows. */
  private upgradeTowers() {
    for (const t of this.p.buildings) {
      if (t.key !== 'tower' || !t.built || t.dead || t.queue.length || !t.def.upgradesTo?.length) continue;
      const to: BuildingKey = this.p.has('smith') && t.id % 3 === 0 ? 'cannontower' : 'guardtower';
      if (this.p.meets(this.bdef(to).requires) && this.canSpend(this.bdef(to).cost)) t.enqueue('upgrade', to);
    }
  }

  // ---------------------------------------------------------------------------
  // Veins and wells: expansion on a schedule

  /** Can a walker get from the hall to this site? (A path search: remembered until the next refresh.) */
  private reachable = new Map<Building, boolean>();
  private reach(b: Building, hall: Building) {
    let r = this.reachable.get(b);
    if (r === undefined) this.reachable.set(b, (r = this.g.map.landReachable(Math.floor(hall.cx / TILE), Math.floor(hall.cz / TILE), b.tx, b.tz, b.size)));
    return r;
  }

  private refreshSites() {
    this.sitesT = this.g.time;
    this.reachable.clear();
    this.veins = [];
    this.stones = [];
    this.seats = [];
    for (const e of this.g.entities) {
      if (!(e instanceof Building) || e.dead) continue;
      // (a spent vein stays on the map as a dead goldmine: nothing to claim there)
      if (e.team === NEUTRAL && e.key === 'goldmine' && e.gold > 0) this.veins.push(e);
      else if (e.team === NEUTRAL && e.key === 'leystone') this.stones.push(e);
      else if (isSeat(e.key)) this.seats.push(e);
    }
  }

  /** Wells to hold: one, two from the Keep; the Wellwrought every stone they can (supply and aether). */
  private wellsWanted() {
    if (!this.menu('leywell')) return 0;
    // (but not with aether piling up unspent and supply to spare: one more then only turns the gold that's short into
    // aether that banks, 1,500 to 2,000 of it with the gold at 50)
    if (this.p.faction === 'well') return this.ai.plan.aetherWanted() || this.p.foodCap - this.p.foodUsed < 10 ? 8 : 0;
    if (this.ai.diff === 'easy') return 1;
    if (!this.ai.plan.aetherWanted()) return 0;
    // (a well's crew is two more hands at work when the veins have run dry)
    return (this.p.tier() >= 2 ? 2 : 1) + (this.spareHands ? 2 : 0);
  }

  /** Claim the next vein or ley stone: home ones at once, far ones on the schedule (with an escort). */
  private expand(hall: Building) {
    const p = this.p,
      g = this.g;
    // one claim of each kind at a time
    let veinBusy = false,
      wellBusy = false;
    for (const u of p.units)
      if (!u.dead && !u.hidden && u.order.type === 'build') {
        if (u.order.key === 'mineworks') veinBusy = true;
        if (u.order.key === 'leywell') wellBusy = true;
      }
    // the next claim is due on the schedule, as soon as hands stand idle, or when a works is running dry
    this.spareHands = this.idleWorkers() >= 2;
    const due = g.time >= this.nextExpand || this.idleWorkers() >= 1 || this.runningDry();
    const home = (b: Building) => b.distTo(hall.cx, hall.cz) < 45 * TILE;
    const wantWell = this.count('leywell') < this.wellsWanted();
    const ley = wantWell && !wellBusy ? this.safeSite(this.stones, hall, (b) => home(b) || due || p.faction === 'well') : null;
    const well = () => {
      if (!ley || p.gold - this.reserve.gold < this.bdef('leywell').cost.gold || !this.go('leywell', ley)) return false;
      if (!home(ley)) this.ai.escort(ley);
      return true;
    };
    // the Council takes wells before veins (they are supply and aether both), until aether piles up unspent: then
    // it's Mass that's short, and the next claim is a vein
    const wellsFirst = p.faction === 'well' && p.oil - this.reserve.oil < 800;
    // (with the veins gone, spare hands want a well: the army clears the pack off the next stone)
    this.guarded = (wellsFirst && wantWell ? this.nextGuarded(hall, this.stones) : null) ?? this.nextGuarded(hall, this.veins) ?? (wantWell && this.spareHands ? this.nextGuarded(hall, this.stones) : null);
    if (wellsFirst && well()) return true;
    // (a carrying people claims a vein by putting a camp beside it: one its drops already serve is claimed. It fills
    // the veins it has with miners before it walks to the next, unless one is running dry)
    const filling = !!this.mining?.short(this.veins) && !this.runningDry();
    const vein = veinBusy || filling ? null : this.safeSite(this.mining?.unserved(this.veins) ?? this.veins, hall, (b) => home(b) || (due && this.ai.armySize() >= 4));
    this.claimable = !!vein || !!ley || !!this.guarded;
    const cost = this.bdef(this.mining?.claims ?? 'mineworks').cost.gold;
    // a works pays for itself in half a minute: once the first soldiers are coming, it's what gold is saved for
    // (once the first soldier is out: the army comes first)
    // (after what's already held back this think: the farm, a builder on its way, a tier, a champion)
    // (with hands standing idle the works comes before the tier: an Empire saving for its Keep stood five Villeins
    // idle three minutes on the Tithefields once its back vein ran dry)
    const free = p.gold - this.reserve.gold + (this.spareHands ? this.tierHeld : 0);
    if (vein && free < cost && this.ai.armySize() >= 1) this.reserve.gold += cost;
    if (vein && free >= cost && (this.mining ? this.goCamp(vein, hall) || this.ai.plan.claimVein(vein) : this.go('mineworks', vein))) {
      if (!home(vein)) {
        this.nextExpand = g.time + this.ai.level.expandEvery;
        this.ai.escort(vein);
      }
      return true;
    }
    return !wellsFirst && well();
  }

  /** Send a builder to put a drop camp down beside a vein (Mining.ts). */
  private goCamp(vein: Building, hall: Building) {
    const at = this.mining!.campAt(vein, hall);
    return !!at && !this.bad(`mineworks:${at.tx},${at.tz}`) && this.assignBuilder('mineworks', [at.tx, at.tz]);
  }

  /** A works of ours that will be spent within about two and a half minutes at its present draw (veins run dry). */
  private runningDry() {
    if (this.mining?.runningDry(this.veins)) return true;
    for (const b of this.p.buildings) if (!b.dead && b.built && b.key === 'mineworks' && this.secondsLeft(b) < 150) return true;
    return false;
  }

  /** The nearest reachable free site with monsters on it and no foe near: what the army clears for us next. */
  private nextGuarded(hall: Building, list: Building[]) {
    let best: Building | null = null,
      bd = 120 * TILE;
    for (const b of list) {
      if (b.dead || b.team !== NEUTRAL) continue;
      const d = b.distTo(hall.cx, hall.cz);
      if (d >= bd || !monstersNear(this.g, b.cx, b.cz, 18) || !this.ours(b, hall)) continue;
      if (!this.reach(b, hall)) continue;
      bd = d;
      best = b;
    }
    return best;
  }

  private bad(key: string) {
    const t = this.badSpots.get(key);
    return t !== undefined && this.g.time - t < 300;
  }

  private go(k: BuildingKey, site: Building) {
    if (this.bad(`${k}:${site.tx},${site.tz}`)) return false;
    return this.assignBuilder(k, [site.tx, site.tz]);
  }

  /** Is this nearer our hall than any foe's start (our side of the map)? The Wellwrought take every ley stone they can hold. */
  private ours(b: Building, hall: Building) {
    if (b.key === 'leystone' && this.p.faction === 'well') return true;
    // spare hands with nothing to crew (the home veins spent) reach past the middle, if it's safe there
    if (this.spareHands) return true;
    const d = b.distTo(hall.cx, hall.cz);
    for (const t of this.g.foes(this.p.team)) {
      const s = this.g.map.starts[t];
      if (b.distTo(tc(s.tx + 2), tc(s.tz + 2)) < d) return false;
    }
    // (nor a living ally's home vein: its own miners fill it)
    for (const q of this.g.players) {
      const s = this.g.map.starts[q.team];
      if (q.team !== this.p.team && !q.defeated && s && this.g.allied(q.team, this.p.team) && b.distTo(tc(s.tx + 2), tc(s.tz + 2)) < d) return false;
    }
    return true;
  }

  /** The nearest free site on our side that we can reach, that no foe tower or seat overlooks and no pack or army guards. */
  private safeSite(list: Building[], hall: Building, ok: (b: Building) => boolean): Building | null {
    const g = this.g,
      intel = this.ai.intel;
    const foes = g.foes(this.p.team);
    let best: Building | null = null,
      bd = Infinity;
    for (const b of list) {
      if (b.dead || b.team !== NEUTRAL) continue;
      // (a thin vein counts as further off: one that's nearly spent isn't worth a works; a Bright Seam, paying half
      // again a load, wins a tie. Ranked a third nearer, works went out too far and fell: seams.mined dropped a fifth)
      const d = b.distTo(hall.cx, hall.cz) + (b.key === 'goldmine' && b.gold < VEIN.warn * 2 ? 40 * TILE : 0) - (b.key === 'goldmine' && seamYield(g, b) > 1 ? 10 * TILE : 0);
      if (d >= bd || !ok(b) || !this.ours(b, hall)) continue;
      if (this.bad(`mineworks:${b.tx},${b.tz}`) || this.bad(`leywell:${b.tx},${b.tz}`)) continue;
      let unsafe = false;
      for (const t of foes) {
        for (const x of intel.buildingsOf(t)) if ((x.def.weapon || isSeat(x.key)) && x.distTo(b.cx, b.cz) < 30) unsafe = true;
        if (!unsafe && intel.armyOf(t).filter((s) => !s.gone && b.distTo(s.x, s.z) < 20).length >= 3) unsafe = true;

      }
      if (unsafe || monstersNear(g, b.cx, b.cz, 18)) continue;
      if (!this.reach(b, hall)) continue;
      bd = d;
      best = b;
    }
    return best;
  }

  // ---------------------------------------------------------------------------

  private research() {
    const p = this.p;
    // (and none before a first soldier, an upgrade for nobody: with the Ribald team at 750, the Company's 700 spare went
    // on Ranged I at minute 2.3 and its first squad came at 3.6)
    if (!this.ai.armySize() || p.gold - this.reserve.gold < (this.ai.diff === 'easy' ? 2000 : 700)) return;
    for (const r of this.ai.plan.research) {
      if (p.researched.has(r) || this.g.researching(p.team, r)) continue;
      const at = p.buildings.find((b) => b.built && !b.dead && b.def.researches?.includes(r) && free(b));
      if (!at || !this.canSpend(RESEARCH[r].cost)) continue;
      if (at.enqueue('research', r) === null) return;
    }
  }

  // ---------------------------------------------------------------------------
  // Placement

  /** Spiral search for a free footprint that keeps veins and halls reachable and leaves a ring clear. */
  findSpot(key: BuildingKey, x: number, z: number, minR: number, maxR: number): [number, number] | null {
    const size = this.bdef(key).size;
    const cx = Math.floor(x / TILE),
      cz = Math.floor(z / TILE);
    this.nearKeep(x, z);
    const cands: [number, number, number][] = [];
    for (let r = minR; r <= maxR; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          cands.push([cx + dx - Math.floor(size / 2), cz + dz - Math.floor(size / 2), r + srand() * 1.5]);
        }
    cands.sort((a, b) => a[2] - b[2]);
    for (const [tx, tz] of cands) if (this.fits(key, tx, tz, size) && this.ringClear(tx, tz, size)) return [tx, tz];
    return null;
  }

  private mines: Building[] = [];
  private halls: Building[] = [];
  /** The veins, works and seats within reach of a search about (x, z), for `fits` to keep clear. */
  nearKeep(x: number, z: number) {
    const near = (b: Building) => dhypot(b.cx - x, b.cz - z) < 50;
    const mines = this.mines,
      halls = this.halls;
    mines.length = halls.length = 0;
    for (const b of this.veins) if (near(b)) mines.push(b);
    for (const b of this.p.buildings) if (!b.dead && b.key === 'mineworks' && near(b)) mines.push(b);
    for (const b of this.seats) if (!b.dead && near(b)) halls.push(b);
  }

  /** A footprint that may stand: off the veins and seats (`nearKeep` first), off the lanes between them, placeable. */
  fits(key: BuildingKey, tx: number, tz: number, size: number) {
    if (key !== 'hall') {
      for (const k of this.mines) if (overlaps(k, k.key === 'goldmine' || k.key === 'mineworks' ? 2 : 1, tx, tz, size)) return false;
      for (const k of this.halls) if (overlaps(k, 1, tx, tz, size)) return false;
      // keep a corridor free between halls and mines
      for (const h of this.halls) for (const m of this.mines) if (dhypot(h.cx - m.cx, h.cz - m.cz) < 30 && segHitsRect(h.cx, h.cz, m.cx, m.cz, tx, tz, size)) return false;
    }
    return this.g.canPlace(this.p.team, key, tx, tz);
  }

  ringClear(tx: number, tz: number, size: number) {
    const m = this.g.map;
    for (let z = tz - 1; z <= tz + size; z++)
      for (let x = tx - 1; x <= tx + size; x++) {
        if (x >= tx && x < tx + size && z >= tz && z < tz + size) continue;
        if (m.occupied[z * N + x]) return false;
      }
    return true;
  }
}

/** A footprint within `gap` tiles of a building's. */
function overlaps(k: Building, gap: number, tx: number, tz: number, size: number) {
  return tx < k.tx + k.size + gap && tx + size + gap > k.tx && tz < k.tz + k.size + gap && tz + size + gap > k.tz;
}

function segHitsRect(ax: number, az: number, bx: number, bz: number, tx: number, tz: number, size: number) {
  const x0 = (tx - 1) * TILE,
    z0 = (tz - 1) * TILE,
    x1 = (tx + size + 1) * TILE,
    z1 = (tz + size + 1) * TILE;
  for (let i = 0; i <= 20; i++) {
    const x = ax + ((bx - ax) * i) / 20,
      z = az + ((bz - az) * i) / 20;
    if (x > x0 && x < x1 && z > z0 && z < z1) return true;
  }
  return false;
}

/** Live monsters within `r` of a point. */
export function monstersNear(g: Game, x: number, z: number, r: number) {
  let n = 0;
  for (const e of g.spatial.query(x, z, r)) if (e instanceof Unit && !e.dead && !!e.def.monster && dhypot(e.pos.x - x, e.pos.z - z) < r) n++;
  return n;
}
