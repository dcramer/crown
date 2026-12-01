import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import { isSeat, FACTIONS, BUILDINGS, BUILD_MENU, RESEARCH, FACTION_SPELLS, RIDER_SPELL, buildingDef, unitDef, type BuildingKey, type ResearchKey, type UnitKey, NEUTRAL, type Team } from '../core/defs';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { N, TILE, tc } from '../world/GameMap';
import { srand, spick } from '../core/rng';
import { WildPlan } from './WildAI';
import { Intel } from './Intel';
import { WellPlan } from './WellAI';
import { RimePlan } from './RimeAI';
import { CompaniesPlan } from './CompaniesAI';
import { dcos, dhypot, dsin } from '../core/dmath';
import { useNeutrals } from './neutralsAI';
import { DAY, dayPos } from '../core/Weather';
import { ChampionPlan, RowanPlan } from './ChampionAI';
import { heraldHidden } from '../core/Lionguard';

type Diff = 'easy' | 'normal' | 'hard';

/**
 * Computer opponent in the spirit of the classic: steady economy, a scripted
 * build order through the tech tiers, upgrades, a small navy and escalating
 * attack waves.
 */
/** The navy is parked (see docs/DESIGN.md): the AI raises no shipyards. */
const NAVY: boolean = false;

export class AI {
  private thinkT = 1;
  private waveT: number;
  private wave = 0;
  private attackers = new Set<Unit>();
  /** When each attacker was sent: a wave stuck marching (unreachable target) is released. */
  private attackSent = new Map<Unit, number>();
  private raidT = 120;
  /** Village → the squad sent to claim it (keyed by footprint). */
  private squads = new Map<string, Unit[]>();
  private squadT = new Map<string, number>();
  private squadB = new Map<string, Building>();
  private rigTanker = new Set<Unit>();
  /** Hold resources back for an expansion or tier upgrade. */
  private saving = false;
  /** Gold income has dried up (every reachable mine is spent or taken): fight with what we have. */
  private starved = false;
  private reserve = { gold: 0, lumber: 0, oil: 0 };
  /** Cost of the structure we want but cannot afford yet (army waits for it). */
  private blocked = { gold: 0, lumber: 0, oil: 0 };
  /** The Thornwild's own tactics (groves, woods, twilight, spells); null for the other peoples. */
  private wild: WildPlan | null;
  /** The Wellwrought's (wells for supply, conduits, mending, storm waves); null for the other peoples. */
  private well: WellPlan | null;
  /** The Rimebound's (rime, spires, storms, Hild, Whitesingers); null for the other peoples. */
  private rime: RimePlan | null;
  /** The Free Companies' (lairs, the brood, Nell, tallymen, a camp that runs); null for the other peoples. */
  private coin: CompaniesPlan | null;

  constructor(
    private game: Game,
    readonly player: Player,
    private diff: Diff,
  ) {
    this.waveT = diff === 'easy' ? 300 : diff === 'hard' ? 150 : 200;
    // personality: a Hard AI sometimes tries one early rush (seeded chance and timing; other levels draw nothing)
    if (diff === 'hard' && srand() < 0.5) this.rushAt = 170 + srand() * 80;
    this.intel = new Intel(game, player.team);
    this.wild = player.faction === 'wild' ? new WildPlan(game, player, this.intel) : null;
    this.well = player.faction === 'well' ? new WellPlan(game, player) : null;
    this.rime = player.faction === 'rime' ? new RimePlan(game, player, this.intel) : null;
    this.coin = player.faction === 'coin' ? new CompaniesPlan(game, player, this.intel) : null;
    this.champion = player.faction === 'crown' || player.faction === 'horn' ? new ChampionPlan(game, player, this.intel) : null;
    this.rowan = player.faction === 'wild' ? new RowanPlan(game, player, this.intel) : null;
  }

  onTrained(u: Unit) {
    // (workers, and the Wellwrought's Drawers, which go straight to their round)
    if (u.isWorker || u.key === 'drawer') return;
    const hall = this.hall();
    if (hall && !u.def.tanker && u.domain === 'land') {
      const toward = this.enemyBase();
      // the Thornwild wait under the trees
      const wood = this.wild?.rally(hall, toward) ?? this.rime?.rally(hall, toward);
      if (wood) {
        u.command({ type: 'move', x: wood.x + (srand() - 0.5) * 6, z: wood.z + (srand() - 0.5) * 6 });
        return;
      }
      const dx = toward.x - hall.cx,
        dz = toward.z - hall.cz;
      const d = dhypot(dx, dz) || 1;
      u.command({ type: 'move', x: hall.cx + (dx / d) * 16 + (srand() - 0.5) * 8, z: hall.cz + (dz / d) * 16 + (srand() - 0.5) * 8 });
    }
  }

  /** Is this soldier standing still on purpose (a defensive hold)? The idle report doesn't count it. */
  holds(_u: Unit) {
    return false;
  }

  onDeath(e: Entity) {
    if (e instanceof Unit && e.key === 'warden' && e.team === this.player.team) this.wardenFell = this.game.time;
    if (e instanceof Unit && e.team === this.player.team) this.rime?.onDeath(e);
    this.champion?.onDeath(e);
    if (e instanceof Unit) {
      this.attackers.delete(e);
      this.attackSent.delete(e);
      this.rigTanker.delete(e);
    }
  }

  /** When the Green Warden last fell: a new one is raised no sooner than four minutes after. */
  private wardenFell = -1e9;
  /** asymmetry (docs/factions): the Lion Knight or the Old Tusk; null for the other peoples. */
  private champion: ChampionPlan | null;
  /** asymmetry: the Thornwild's Old Rowan; null for the other peoples. */
  private rowan: RowanPlan | null;
  private wardenDue() {
    return !this.units('warden').length && this.game.time - this.wardenFell > 240;
  }

  /** Can this people raise this building at all? */
  private menu(k: BuildingKey) {
    const m = BUILD_MENU[this.player.faction];
    return m.basic.includes(k) || m.advanced.includes(k) || k === 'keep' || k === 'castle';
  }

  private bdef(k: BuildingKey) {
    return buildingDef(this.player.faction, k);
  }

  private hall(): Building | undefined {
    return this.player.buildings.find((b) => !b.dead && b.built && isSeat(b.key)) ?? this.player.buildings.find((b) => !b.dead);
  }

  /** Build orders handed out (worker -> when, where); a site never started is abandoned. */
  private buildOrders = new Map<Unit, { t: number; key: string; limit: number }>();
  private badSpots = new Set<string>();

  /** Drop build orders whose worker never got a site going in the time the walk should take (unreachable or blocked spot). */
  private expireBuildOrders() {
    for (const [w, o] of this.buildOrders) {
      const still = !w.dead && w.order.type === 'build';
      if (!still) {
        this.buildOrders.delete(w);
        continue;
      }
      if (this.game.time - o.t > o.limit) {
        this.badSpots.add(o.key);
        this.buildOrders.delete(w);
        w.command({ type: 'idle' } as never);
      }
    }
  }

  private count(k: BuildingKey, includeSites = true) {
    // a tower counts in all its forms, or every upgrade would call for a new one
    const kin = (key: BuildingKey) => key === k || (k === 'tower' && (key === 'guardtower' || key === 'cannontower'));
    const pending = this.player.units.filter((u) => !u.dead && u.order.type === 'build' && kin(u.order.key) && !u.hidden).length;
    return this.player.buildings.filter((b) => !b.dead && kin(b.key) && (includeSites || b.built)).length + (includeSites ? pending : 0);
  }

  /** Can we afford this while keeping the savings reserve intact? */
  private canSpend(c: { gold: number; lumber: number; oil: number }, low = false) {
    const p = this.player,
      r = this.reserve,
      b = low ? this.blocked : { gold: 0, lumber: 0, oil: 0 };
    return p.gold - r.gold - b.gold >= c.gold && p.lumber - r.lumber - b.lumber >= c.lumber && p.oil - r.oil - b.oil >= c.oil;
  }

  private units(k: UnitKey) {
    return this.player.units.filter((u) => !u.dead && u.key === k);
  }

  private enemyBase(): { x: number; z: number } {
    const foe = this.foe();
    if (!foe) return { x: this.player.buildings[0]?.cx ?? 0, z: this.player.buildings[0]?.cz ?? 0 };
    const known = this.intel.buildingsOf(foe.team);
    const b = known.find((b) => isSeat(b.key)) ?? known[0];
    if (b) return { x: b.cx, z: b.cz };
    // no buildings known: go after the units seen last (workers first: they decide defeat), else their start
    const left = this.intel.unitsOf(foe.team).filter((u) => !u.dead && !u.hidden && u.domain === 'land');
    const prey = left.find((u) => u.isWorker) ?? left[0];
    if (prey) return { x: prey.pos.x, z: prey.pos.z };
    // their start is bare: search the sites they may have built on out of sight
    const home = this.hall();
    const look = this.intel.startScouted(foe.team) ? this.intel.searchPoint(home?.cx ?? 0, home?.cz ?? 0) : null;
    if (look) return look;
    const s = this.game.map.starts[foe.team];
    return { x: tc(s.tx + 2), z: tc(s.tz + 2) };
  }

  /** The side this AI is fighting (the nearest standing foe; re-picked every update), or null if none stands. */
  private foeT: Team | null = null;
  private foe(): Player | null {
    return this.foeT === null ? null : this.game.players[this.foeT];
  }
  /** Every standing foe (not allied): threats near home and claims count all of them. */
  private foesAll(): Player[] {
    return this.game.foes(this.player.team).map((t) => this.game.players[t]);
  }

  /** What this side has seen of its foes: the AI acts on it, never on the foes' true state. */
  readonly intel: Intel;
  private intelT = 0;

  update(dt: number) {
    this.foeT = this.game.pickFoe(this.player.team);
    this.intelT -= dt;
    if (this.intelT <= 0) {
      this.intelT = 2;
      this.intel.sweep();
    }
    this.expireBuildOrders();
    this.waveT -= dt;
    this.thinkT -= dt;
    this.defend();
    if (this.thinkT > 0) return;
    // difficulty changes how quickly the AI reacts, not just how much it earns
    this.thinkT = this.diff === 'easy' ? 1.8 : this.diff === 'hard' ? 0.5 : 0.9;
    this.economy();
    this.construction();
    this.research();
    this.army();
    this.claimVillages();
    this.navy();
    this.rime?.think(this.hall(), this.enemyBase());
    // a clear edge is pressed at once rather than waiting out the wave timer
    // (pacing: an edge of 40% is enough, so a side that wins a defence counter-pushes while the foe rebuilds)
    if (this.waveT > 10 && this.diff !== 'easy') {
      const mine = this.player.units.filter((u) => !u.dead && !u.isWorker && u.domain === 'land' && u.key !== 'wagon' && !this.attackers.has(u)).length;
      const theirs = this.foesAll().reduce((n, f) => n + this.intel.armyOf(f.team).length, 0);
      if (mine >= theirs * 1.4 + 4) this.waveT = 10;
    }
    this.raid();
    if (this.rushAt > 0 && this.game.time >= this.rushAt) this.rush();
    if (this.yields()) return;
    if (this.waveT <= 0) this.attack();
    useNeutrals(this.game, this.player); // map homages: pedlar, ruins, eel (src/ai/neutralsAI.ts)
  }

  // ---------------------------------------------------------------------------

  private economy() {
    const p = this.player;
    const hall = this.hall();
    if (!hall) return;
    const workers = this.units('worker');
    const tier = p.tier();
    // a few builders, plus enough hands to staff every works and well we hold
    const builders = this.diff === 'easy' ? 3 : this.diff === 'hard' ? 5 : 4;
    const sites = p.buildings.filter((b) => !b.dead && b.built && b.def.crew);
    const slots = sites.reduce((n, b) => n + (b.def.crew ?? 0), 0);
    const want = Math.min(this.diff === 'easy' ? 10 : this.diff === 'hard' ? 30 : 22, builders + slots);
    if (workers.length < want && hall.built && hall.queue.length === 0 && p.foodUsed < p.foodCap && p.gold >= 400) hall.enqueue('unit', 'worker');

    // spare hands go to work inside the nearest works (or well) with room, gold first
    const free = workers.filter((w) => !w.hidden && w.order.type === 'idle');
    const pending = (b: Building) => p.units.filter((u) => !u.dead && u.order.type === 'staff' && u.order.target === b).length;
    // builders already out on a job count toward the reserve; the rest of the reserve stays idle
    const building = workers.filter((w) => !w.hidden && w.order.type === 'build').length;
    const keepIdle = Math.max(0, builders - building);
    for (const w of free.slice(keepIdle)) {
      const b = sites
        .filter((x) => x.inside + pending(x) < (x.def.crew ?? 0))
        .sort((a, c) => (a.key === 'mineworks' ? 0 : 1) - (c.key === 'mineworks' ? 0 : 1) || a.distTo(w.pos.x, w.pos.z) - c.distTo(w.pos.x, w.pos.z))[0];
      if (!b) break;
      w.command({ type: 'staff', target: b });
    }

    // idle workers left at a far site walk home, out of raiders' way
    for (const w of workers) if (!w.hidden && w.order.type === 'idle' && hall.distTo(w.pos.x, w.pos.z) > 30) w.command({ type: 'move', x: hall.cx + (srand() - 0.5) * 8, z: hall.cz + hall.size + 2 });

    // claim sites: mine works on the safest veins first, then a ley well or three for aether
    const claiming = (key: BuildingKey, b: Building) => p.units.some((u) => !u.dead && u.order.type === 'build' && u.order.key === key && u.order.tx === b.tx && u.order.tz === b.tz);
    // one claim at a time, and only home veins until the barracks stands: the army comes first
    const busy = p.units.some((u) => !u.dead && u.order.type === 'build' && (u.order.key === 'mineworks' || u.order.key === 'leywell'));
    const home = (b: Building) => p.has('barracks') || b.distTo(hall.cx, hall.cz) < 90;
    // (the Wellwrought need wells before more veins: they are supply and aether both)
    const wellsFirst = !!this.well && this.count('leywell') < 2 && !!this.safeSite('leystone', hall, (b) => !claiming('leywell', b));
    const vein = busy || wellsFirst ? null : this.safeSite('goldmine', hall, (b) => !claiming('mineworks', b) && home(b));
    if (vein && p.gold >= buildingDef(p.faction, 'mineworks').cost.gold && !this.badSpots.has(`mineworks:${vein.tx},${vein.tz}`)) this.assignBuilder('mineworks', [vein.tx, vein.tz]);
    const wellWant = this.well?.wellWant() ?? (this.diff === 'easy' ? 1 : tier >= 2 ? 2 : 1);
    if (!busy && this.count('leywell') < wellWant && this.menu('leywell')) {
      const ley = this.safeSite('leystone', hall, (b) => !claiming('leywell', b));
      if (ley && p.gold >= buildingDef(p.faction, 'leywell').cost.gold + (vein ? buildingDef(p.faction, 'mineworks').cost.gold : 0) && !this.badSpots.has(`leywell:${ley.tx},${ley.tz}`)) this.assignBuilder('leywell', [ley.tx, ley.tz]);
    }

    // the Thornwild plant groves beside works, wells and free sites near home
    if (this.wild && !busy) this.wild.plantGroves(hall, (c) => this.canSpend(c), (k, x, z, a, b) => this.findSpot(k, x, z, a, b), (k, s) => this.assignBuilder(k, s));
    // the Wellwrought lay conduits ahead of their buildings and mend their wrought
    if (this.well) this.well.economy(hall, (c) => this.canSpend(c), (k, x, z, a, b) => this.findSpot(k, x, z, a, b), (k, s) => this.assignBuilder(k, s));

    // a side with no income and an empty treasury fights with what it has
    this.starved = p.income.gold <= 3 && p.gold < 400;
    this.saving = false;
    this.reserve = { gold: 0, lumber: 0, oil: 0 };
    // save up for the next tier
    const tierUp: BuildingKey | null = hall.key === 'hall' && p.has('barracks') && this.game.time > (this.diff === 'hard' ? 240 : 320) ? 'keep' : hall.key === 'keep' && p.meets(buildingDef(p.faction, 'castle').requires) && this.game.time > 560 ? 'castle' : null;
    // save for the next tier only once an army stands (or the clock says it's high time)
    const army = p.units.filter((u) => !u.dead && !u.isWorker && u.domain === 'land' && u.key !== 'wagon').length;
    if (tierUp && hall.queue.length === 0 && !this.starved && (army >= 6 || this.game.time > 540)) this.reserve = { ...this.bdef(tierUp).cost };
    if (workers.length < Math.min(want, 4)) this.reserve.gold += 400;
    // the Thornwild save for the Green Warden once the Elder Oak has grown
    if (this.wild && p.has('keep') && this.wardenDue() && !p.buildings.some((b) => b.queue.some((q) => q.key === 'warden'))) this.reserve.gold += 900;
    if (this.rime) this.reserve.gold += this.rime.hildReserve();
    if (this.champion) this.reserve.gold += this.champion.reserve();
  }

  /** The nearest neutral vein or ley stones we can reach that no enemy tower or hall overlooks. */
  private safeSite(key: 'goldmine' | 'leystone', hall: Building, ok: (b: Building) => boolean): Building | null {
    const foes = this.foesAll();
    const threats = foes.flatMap((f) => this.intel.buildingsOf(f.team).filter((b) => b.def.weapon || isSeat(b.key)));
    const foeArmy = foes.flatMap((f) => this.intel.armyOf(f.team));
    return (
      this.game.entities
        .filter((e): e is Building => e instanceof Building && e.key === key && !e.dead && e.team === NEUTRAL)
        .filter((b) => ok(b) && !threats.some((t) => t.distTo(b.cx, b.cz) < 30) && foeArmy.filter((u) => b.distTo(u.pos.x, u.pos.z) < 20).length < 3 && !this.monstersNear(b.cx, b.cz, 18))
        .filter((b) => this.game.map.landReachable(Math.floor(hall.cx / TILE), Math.floor(hall.cz / TILE), b.tx, b.tz, b.size))
        .sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz))[0] ?? null
    );
  }

  /** Live monsters within `r` of a point. */
  private monstersNear(x: number, z: number, r: number) {
    return this.game.spatial.query(x, z, r).filter((e) => e instanceof Unit && !e.dead && !!e.def.monster && dhypot(e.pos.x - x, e.pos.z - z) < r).length;
  }

  /**
   * Squads of idle soldiers go after objectives: villages we don't hold, veins and ley stones
   * with monster guards, monster lairs (for their relics) once the army can spare a dozen.
   * Each squad is sized to what guards the place and released when the job is done.
   */
  private claimVillages() {
    const p = this.player;
    const g = this.game;
    const hall = this.hall();
    if (!hall) return;
    const done = (b: Building) => b.dead || (b.key === 'village' ? g.allied(b.team, p.team) : b.key === 'lair' ? false : this.monstersNear(b.cx, b.cz, 18) === 0);
    for (const [k, sq] of this.squads) {
      const b = this.squadB.get(k);
      const alive = sq.filter((u) => !u.dead);
      if (!b || done(b) || !alive.length || g.time - (this.squadT.get(k) ?? 0) > 150) {
        this.squads.delete(k);
        this.squadB.delete(k);
        this.squadT.delete(k);
        continue;
      }
      // keep them at it: a lair is struck down, other places are held until taken or cleared
      for (const u of alive)
        if (u.order.type === 'idle') {
          if (b.key === 'lair') u.command({ type: 'attack', target: b });
          else if (b.distTo(u.pos.x, u.pos.z) > 7) u.command({ type: 'attackMove', x: b.cx + (srand() - 0.5) * 6, z: b.cz + b.size + 2 });
        }
    }
    // treasure: the nearest idle soldier fetches a chest close to home
    for (const c of g.entities) {
      if (!(c instanceof Building) || c.key !== 'crate' && c.key !== 'relic' || c.dead) continue;
      if (c.distTo(hall.cx, hall.cz) > 140 || this.monstersNear(c.cx, c.cz, 16)) continue;
      if (p.units.some((u) => !u.dead && u.order.type === 'move' && dhypot(u.order.x - c.cx, u.order.z - c.cz) < 2)) continue;
      const u = p.units
        .filter((x) => !x.dead && !x.hidden && !x.isWorker && x.key !== 'wagon' && x.domain === 'land' && x.order.type === 'idle' && !this.attackers.has(x))
        .sort((a, b) => c.distTo(a.pos.x, a.pos.z) - c.distTo(b.pos.x, b.pos.z))[0];
      if (u && c.distTo(u.pos.x, u.pos.z) < 90) u.command({ type: 'move', x: c.cx, z: c.cz });
    }
    if (this.squads.size >= (this.diff === 'easy' ? 1 : 2)) return;
    const busy = new Set([...this.squads.values()].flat());
    const idle = p.units.filter((u) => !u.dead && !u.isWorker && u.domain === 'land' && u.key !== 'critter' && u.key !== 'wagon' && u.order.type === 'idle' && !this.attackers.has(u) && !busy.has(u));
    const base = this.diff === 'easy' ? 2 : this.diff === 'hard' ? 4 : 3;
    const foeUnits = this.foesAll().flatMap((f) => this.intel.unitsOf(f.team));
    const reach = (b: Building) => g.map.landReachable(Math.floor(hall.cx / TILE), Math.floor(hall.cz / TILE), b.tx, b.tz, b.size);
    type Job = { b: Building; need: number };
    const jobs: Job[] = [];
    for (const e of g.entities) {
      // only places worth sending a squad to: test the cheap things before the spatial query
      if (!(e instanceof Building) || e.dead) continue;
      if (e.key !== 'village' && e.key !== 'goldmine' && e.key !== 'leystone' && e.key !== 'lair') continue;
      if (this.squads.has(`${e.key}:${e.tx},${e.tz}`)) continue;
      const guards = this.monstersNear(e.cx, e.cz, 18);
      // the Thornwild cannot take a village, only free one the foe holds
      if (e.key === 'village' && !g.allied(e.team, p.team) && !(this.wild && e.team === NEUTRAL)) {
        if (foeUnits.filter((u) => !u.dead && !u.isWorker && e.distTo(u.pos.x, u.pos.z) < 16).length >= base) continue;
        jobs.push({ b: e, need: base + guards * 2 });
      } else if ((e.key === 'goldmine' || e.key === 'leystone') && guards) jobs.push({ b: e, need: 2 + guards * 2 });
      else if (e.key === 'lair' && this.coin?.lairBand(idle.length)) jobs.push({ b: e, need: this.coin.lairBand(idle.length) });
      else if (e.key === 'lair' && idle.length >= 16) jobs.push({ b: e, need: 12 });
    }
    const job = jobs
      .filter((j) => j.need <= idle.length - 2 && reach(j.b))
      .sort((a, b) => a.b.distTo(hall.cx, hall.cz) - b.b.distTo(hall.cx, hall.cz))[0];
    if (!job) return;
    const v = job.b;
    const sq = idle.sort((a, b) => v.distTo(a.pos.x, a.pos.z) - v.distTo(b.pos.x, b.pos.z)).slice(0, job.need);
    const k = `${v.key}:${v.tx},${v.tz}`;
    this.squads.set(k, sq);
    this.squadB.set(k, v);
    this.squadT.set(k, g.time);
    if (v.key === 'lair') for (const u of sq) u.command({ type: 'attack', target: v });
    else g.issueMove(sq, v.cx, v.cz + v.size + 2, 'attackMove');
  }

  /** Retarget fighters onto the most wounded enemy unit in (or near) their reach. */
  private focusFire() {
    const g = this.game;
    for (const u of this.player.units) {
      if (u.dead || u.hidden || u.isWorker || u.domain !== 'land' || !(u.def.basic + u.def.piercing)) continue;
      if (u.order.type !== 'attack' && u.order.type !== 'attackMove') continue;
      const reach = (u.def.range + 2) * TILE;
      let best: Unit | null = null,
        bestF = 1.01;
      for (const e of g.spatial.query(u.pos.x, u.pos.z, reach)) {
        // (a Herald is never anyone's chosen target: it looks like one of their own)
        if (!(e instanceof Unit) || e.dead || e.hidden || g.allied(e.team, u.team) || e.team === NEUTRAL || heraldHidden(e)) continue;
        if (!g.canHit(u, e)) continue;
        const f = e.hp / e.maxHp;
        if (f < bestF) {
          bestF = f;
          best = e;
        }
      }
      const cur = u.order.type === 'attack' ? u.order.target : null;
      if (best && best !== cur && (!(cur instanceof Unit) || cur.dead || bestF < cur.hp / cur.maxHp - 0.25)) u.command({ type: 'attack', target: best });
    }
  }

  private construction() {
    const p = this.player;
    const hall = this.hall();
    if (!hall) {
      // rebuild from scratch if we still have a worker
      const w = this.units('worker')[0];
      if (w && p.canAfford(buildingDef(p.faction, 'hall').cost)) {
        const spot = this.findSpot('hall', w.pos.x, w.pos.z, 0, 14);
        if (spot) this.assignBuilder('hall', spot);
      }
      return;
    }
    const sites = p.buildings.filter((b) => !b.dead && !b.built).length;
    // a rich treasury raises more buildings at once
    // workers do nothing but build now, so the crew raises several sites at once
    const maxSites = Math.min(4, 1 + Math.floor(this.units('worker').length / 3) + Math.floor(p.gold / 4000));
    if (sites >= maxSites) return;
    // halls: upgrades
    if (hall.built && hall.queue.length === 0) {
      if (hall.key === 'hall' && p.has('barracks') && p.canAfford(buildingDef(p.faction, 'keep').cost) && this.game.time > (this.diff === 'hard' ? 240 : 320)) hall.enqueue('upgrade', 'keep');
      else if (hall.key === 'keep' && p.meets(buildingDef(p.faction, 'castle').requires) && p.canAfford(buildingDef(p.faction, 'castle').cost) && this.game.time > 560) hall.enqueue('upgrade', 'castle');
    }
    const food = p.foodCap - p.foodUsed;
    const farming = p.buildings.some((b) => b.key === 'farm' && !b.built && !b.dead);
    let want: BuildingKey | null = null;
    const producers = p.buildings.filter((b) => !b.dead && (b.key === 'barracks' || b.key === 'stables')).length;
    // farms run ahead of production: every barracks can eat a farm's worth of food at once
    // (the Wellwrought raise no farms: their supply is their wells)
    if (!this.well && food <= 2 + producers * 2 && (!farming || food <= 0) && p.foodCap < 200) want = 'farm';
    else {
      const order: [BuildingKey, number][] = [
        ['barracks', 1],
        ['mill', 1],
        ['farm', 4],
        ['smith', 1],
        ['shipyard', 1],
        ['stables', 1],
        ['barracks', 2],
        ['farm', 7],
        ['foundry', 1],
        ['workshop', 1],
        ['tower', 2],
        // asymmetry (docs/factions): the Lionguard raise Wardstones over the approach (only they can)
        ['wardstone', 2],
        ['refinery', 1],
        ['arcane', 1],
        ['chapel', 1],
        ['aviary', 1],
        ['farm', 10],
      ];
      if (this.rime) order.push(['tower', this.rime.spires()]);
      // then keep adding production while gold piles up: big wars need many barracks
      // a treasury piling up becomes production at once, not after the whole tech list (pacing: AIs banked 20-50k)
      const rich = Math.floor(p.gold / 2500);
      if (rich > 0) {
        order.splice(order.findIndex(([k, n]) => k === 'barracks' && n === 2) + 1, 0, ['barracks', Math.min(this.diff === 'easy' ? 3 : 7, 2 + rich)]);
        order.push(['farm', 40]);
      }
      for (const [k, n] of order) {
        if (this.count(k) >= n || this.coin?.skip(k)) continue;
        // the navy is parked while the land war is redesigned
        if (!NAVY && (k === 'shipyard' || k === 'refinery' || k === 'foundry')) continue;
        // what this people can't raise at all (the Rimebound's chapel)
        if (!this.menu(k)) continue;
        const def = this.bdef(k);
        if (!p.meets(def.requires)) continue;
        want = k;
        break;
      }
    }
    if (!want) {
      this.blocked = { gold: 0, lumber: 0, oil: 0 };
      // tower upgrades (a Briar Ward has none)
      for (const t of this.wild || this.well || this.coin ? [] : p.buildings) {
        if (t.key === 'tower' && t.built && t.queue.length === 0) {
          const to: BuildingKey = p.has('smith') && srand() < 0.4 ? 'cannontower' : 'guardtower';
          if (p.meets(this.bdef(to).requires) && this.canSpend(this.bdef(to).cost)) t.enqueue('upgrade', to);
        }
      }
      return;
    }
    const def = this.bdef(want);
    if (want === 'farm' ? !p.canAfford(def.cost) : !this.canSpend(def.cost)) {
      this.blocked = { ...def.cost };
      return;
    }
    this.blocked = { gold: 0, lumber: 0, oil: 0 };
    let spot: [number, number] | null;
    if (want === 'shipyard' || want === 'refinery' || want === 'foundry') spot = this.coastSpot(hall, want);
    else if (want === 'tower' || want === 'wardstone') {
      const e = this.enemyBase();
      const dx = e.x - hall.cx,
        dz = e.z - hall.cz,
        d = dhypot(dx, dz);
      spot = this.rime ? this.rime.towerSpot(hall, e, (k, x, z, a, b) => this.findSpot(k, x, z, a, b)) : this.findSpot(want, hall.cx + (dx / d) * (want === 'wardstone' ? 12 : 18), hall.cz + (dz / d) * (want === 'wardstone' ? 12 : 18), 0, 8);
    } else spot = (want === 'farm' && this.diff === 'easy' ? this.farmWallSpot(hall) : null) ?? this.findSpot(want, hall.cx, hall.cz, 5, 16);
    // the Rimebound build only on their rime: any rime near any of their buildings
    if (!spot && this.rime) spot = this.rime.spot(want, hall, (k, x, z, a, b) => this.findSpot(k, x, z, a, b));
    // no room on the rime: raise a Rime Spire at its edge to spread more
    if (!spot && this.rime && want !== 'tower' && this.canSpend(this.bdef('tower').cost)) {
      spot = this.rime.towerSpot(hall, this.enemyBase(), (k, x, z, a, b) => this.findSpot(k, x, z, a, b));
      if (spot) want = 'tower';
    }
    if (spot) this.assignBuilder(want, spot);
  }

  private assignBuilder(key: BuildingKey, spot: [number, number]) {
    const ws = this.units('worker').filter((w) => !w.hidden && w.order.type !== 'build');
    if (!ws.length) return false;
    const cx = tc(spot[0]),
      cz = tc(spot[1]);
    ws.sort((a, b) => (a.carry ? 1 : 0) - (b.carry ? 1 : 0) || dhypot(a.pos.x - cx, a.pos.z - cz) - dhypot(b.pos.x - cx, b.pos.z - cz));
    ws[0].command({ type: 'build', key, tx: spot[0], tz: spot[1] });
    // time allowed to get a site going: the walk there (at a worker's pace) plus a minute's slack
    const walk = dhypot(ws[0].pos.x - cx, ws[0].pos.z - cz) / Math.max(0.5, ws[0].def.speed);
    this.buildOrders.set(ws[0], { t: this.game.time, key: `${key}:${spot[0]},${spot[1]}`, limit: 60 + walk * 1.6 });
    return true;
  }

  /** Spiral search for a valid footprint that keeps mines & halls accessible. */
  private findSpot(key: BuildingKey, x: number, z: number, minR: number, maxR: number): [number, number] | null {
    const g = this.game;
    const size = this.bdef(key).size;
    const cx = Math.floor(x / TILE),
      cz = Math.floor(z / TILE);
    const keepOut = g.entities.filter((e): e is Building => e instanceof Building && !e.dead && (e.key === 'goldmine' || isSeat(e.key)) && dhypot(e.cx - x, e.cz - z) < 50);
    const cands: [number, number, number][] = [];
    for (let r = minR; r <= maxR; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const tx = cx + dx - Math.floor(size / 2),
            tz = cz + dz - Math.floor(size / 2);
          cands.push([tx, tz, r + srand() * 1.5]);
        }
    cands.sort((a, b) => a[2] - b[2]);
    for (const [tx, tz] of cands) {
      if (key !== 'hall') {
        let bad = false;
        for (const k of keepOut) {
          const gap = k.key === 'goldmine' ? 2 : 1;
          if (tx < k.tx + k.size + gap && tx + size + gap > k.tx && tz < k.tz + k.size + gap && tz + size + gap > k.tz) bad = true;
        }
        // keep a corridor free between halls and mines
        if (!bad) for (const h of keepOut.filter((k) => k.key !== 'goldmine')) for (const m of keepOut.filter((k) => k.key === 'goldmine')) if (dhypot(h.cx - m.cx, h.cz - m.cz) < 30 && this.segHitsRect(h.cx, h.cz, m.cx, m.cz, tx, tz, size)) bad = true;
        if (bad) continue;
      }
      if (!g.canPlace(this.player.team, key, tx, tz)) continue;
      // leave a one-tile ring free so units are never boxed in
      if (!this.ringClear(tx, tz, size)) continue;
      return [tx, tz];
    }
    return null;
  }

  private segHitsRect(ax: number, az: number, bx: number, bz: number, tx: number, tz: number, size: number) {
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

  private ringClear(tx: number, tz: number, size: number) {
    const m = this.game.map;
    let blocked = 0;
    for (let z = tz - 1; z <= tz + size; z++)
      for (let x = tx - 1; x <= tx + size; x++) {
        if (x >= tx && x < tx + size && z >= tz && z < tz + size) continue;
        if (m.occupied[z * N + x]) blocked++;
      }
    return blocked === 0;
  }

  private coastSpot(hall: Building, key: BuildingKey = 'shipyard'): [number, number] | null {
    const m = this.game.map;
    let best: [number, number] | null = null,
      bd = 1e9;
    for (let tz = 2; tz < N - 5; tz++)
      for (let tx = 2; tx < N - 5; tx++) {
        const d = dhypot(tc(tx) - hall.cx, tc(tz) - hall.cz);
        if (d > 120 || d > bd) continue; // the lake sits further from some starts: search wide, keep the nearest
        if (!m.touchesWater(tx, tz, 3)) continue;
        if (this.badSpots.has(`${key}:${tx},${tz}`)) continue;
        if (!this.game.canPlace(this.player.team, key, tx, tz)) continue;
        // must face open water connected to the sea
        let deep = 0;
        for (let z = tz - 3; z < tz + 6; z++) for (let x = tx - 3; x < tx + 6; x++) if (m.groundAt(x, z) === 3) deep++;
        if (deep < 6) continue;
        bd = d;
        best = [tx, tz];
      }
    return best;
  }

  private research() {
    const p = this.player;
    if (p.gold < (this.diff === 'easy' ? 2500 : 1200)) return;
    const wants: ResearchKey[] = ['melee1', 'ranged1', 'armor1', 'ranger', 'melee2', 'ranged2', 'armor2', 'siege1', 'paladin', 'spell2', 'spell3', 'hull1', 'ship1'];
    for (const r of wants) {
      if (p.researched.has(r) || this.game.researching(p.team, r)) continue;
      const at = p.buildings.find((b) => b.built && !b.dead && b.def.researches?.includes(r) && b.queue.length === 0);
      if (!at || !this.canSpend(RESEARCH[r].cost, true)) continue;
      if (at.enqueue('research', r) === null) return;
    }
  }

  /** Armies in the hundreds: food (200) is the real ceiling. */
  private cap() {
    return this.diff === 'easy' ? 50 : this.diff === 'hard' ? 160 : 110;
  }

  private army() {
    const p = this.player;
    const armySize = p.units.filter((u) => !u.dead && !u.isWorker && u.domain === 'land' && u.key !== 'critter').length;
    if (armySize >= this.cap()) return;
    const reserve = 300 + this.reserve.gold + this.blocked.gold;
    for (const b of p.buildings) {
      if (!b.built || b.dead || b.queue.length >= 2) continue;
      if (b.key === 'barracks') {
        const opts: UnitKey[] = ['melee', 'melee'];
        if (p.has('mill')) opts.push('ranged', 'ranged');
        if (this.rime && p.has('mill')) for (const k of this.rime.mix()) if (k === 'ranged' || p.has('stables')) opts.push(k);
        if (p.has('stables')) opts.push('cavalry', 'cavalry');
        if (p.has('smith') && this.units('siege').length < 2 + Math.floor(this.wave / 2)) opts.push('siege');
        if (this.coin) opts.push(...this.coin.troops());
        const k = spick(opts);
        // (the Wellwrought's soldiers cost aether the next tier needs too)
        if (p.gold - unitDef(p.faction, k).cost.gold > reserve && (!this.well || this.canSpend(unitDef(p.faction, k).cost))) b.enqueue('unit', k);
      } else if (b.key === 'arcane' && this.units('caster').length < 4 + Math.floor(this.wave / 2)) {
        if (p.gold - reserve > 1200) b.enqueue('unit', 'caster');
      } else if (b.key === 'aviary' && this.units('air').length < 4 + Math.floor(this.wave / 3)) {
        if (p.gold - reserve > 2500) b.enqueue('unit', 'air');
      } else if (b.key === 'workshop' && this.rime) {
        this.rime.train(b, p.gold - reserve, this.wave);
      } else if (b.key === 'workshop') {
        if (this.units('scout').length < 1 && p.gold - reserve > 500) b.enqueue('unit', 'scout');
        else if (this.wave >= 2 && this.units('sapper').length < 2 && p.gold - reserve > 700) b.enqueue('unit', 'sapper');
      }
    }
    // the Thornwild: the Green Warden is raised once the Elder Oak has grown
    if (this.wild && p.has('keep') && this.wardenDue() && p.gold >= 900 && p.oil >= 100) {
      const seat = p.buildings.find((b) => b.built && !b.dead && b.def.trains?.includes('warden') && b.queue.length === 0);
      if (seat && !p.buildings.some((b) => b.queue.some((q) => q.key === 'warden'))) seat.enqueue('unit', 'warden');
    }
    // asymmetry: the Lionguard's and the Tuskborn's champions, the Thornwild's Old Rowan
    this.rowan?.act((u) => this.attackers.has(u));
    if (this.champion) {
      this.champion.raise();
      this.champion.herald();
      this.champion.friars();
      this.champion.colossus(this.hall() ?? null, (k, x, z, a, b) => this.findSpot(k, x, z, a, b));
      if (this.diff !== 'easy' || srand() < 0.6) this.champion.use();
    }
    if (this.rime) {
      this.rime.hero();
      if (this.diff !== 'easy' || srand() < 0.6) this.rime.spells();
      if (this.diff === 'hard') this.focusFire();
      return;
    }
    if (this.coin) {
      this.coin.captain();
      if (this.diff !== 'easy' || srand() < 0.6) this.coin.spells(this.hall());
      this.coin.camp(this.hall(), this.enemyBase(), (k, x, z, a, b) => this.findSpot(k, x, z, a, b));
      this.coin.callin(this.hall(), this.enemyBase());
      if (this.diff === 'hard') this.focusFire();
      return;
    }
    if (this.wild) {
      if (this.diff !== 'easy' || srand() < 0.6) this.wild.spells(this.hall());
      if (this.diff === 'hard') this.focusFire();
      return;
    }
    if (this.well) {
      this.well.train(this.wave);
      if (this.diff !== 'easy' || srand() < 0.6) this.well.spells();
      if (this.diff === 'hard') this.focusFire();
      return;
    }
    // paladins / bloodsworn riders use their spell
    for (const c of this.units('cavalry')) {
      if (!c.maxMana || c.order.type === 'cast') continue;
      if (RIDER_SPELL[p.faction] === 'heal' && c.mana >= 40) {
        const hurt = p.units.find((u) => !u.dead && !u.hidden && u.domain === 'land' && u.hp < u.maxHp * 0.6 && dhypot(u.pos.x - c.pos.x, u.pos.z - c.pos.z) < 12);
        if (hurt) c.command({ type: 'cast', spell: 'heal', target: hurt });
      } else if (RIDER_SPELL[p.faction] === 'runes' && c.mana >= 75) {
        const foe = this.game.findTarget(c, 7 * TILE, false, true);
        if (foe instanceof Unit) c.command({ type: 'cast', spell: 'runes', x: foe.pos.x, z: foe.pos.z });
      }
    }
    // hard: the army focus-fires, ganging up on the weakest enemy within reach
    if (this.diff === 'hard') this.focusFire();
    // easy: spellcasters only sometimes remember to cast
    if (this.diff === 'easy' && srand() < 0.6) return;
    // casters: use spells opportunistically
    for (const c of this.units('caster')) {
      if (c.order.type === 'cast' || c.mana < 100) continue;
      const foe = this.game.findTarget(c, 8 * TILE, true, true);
      if (!foe) continue;
      // peoples who borrow the Lionguard's spells cast them as the Lionguard do
      if (FACTION_SPELLS[p.faction][0] === 'fireball') {
        if (p.researched.has('spell2') && c.mana >= 125) c.command({ type: 'cast', spell: 'blizzard', x: foe.pos.x, z: foe.pos.z });
        else c.command({ type: 'cast', spell: 'fireball', x: foe.pos.x, z: foe.pos.z });
      } else {
        if (p.researched.has('spell3') && c.mana >= 150) c.command({ type: 'cast', spell: 'plague', x: foe.pos.x, z: foe.pos.z });
        // asymmetry: the Tuskborn's hexers borrow the dead back where the fighting is
        else c.command({ type: 'cast', spell: 'kesksloan', x: foe.pos.x, z: foe.pos.z });
      }
    }
  }

  private navy() {
    const p = this.player;
    const yard = p.buildings.find((b) => b.key === 'shipyard' && b.built && !b.dead);
    if (!yard) return;
    const tankers = this.units('tanker');
    const ships = this.units('destroyer').length + this.units('battleship').length + this.units('submarine').length;
    if (yard.queue.length === 0) {
      if (tankers.length < 1 && p.gold >= 600) yard.enqueue('unit', 'tanker');
      else if (ships < (this.diff === 'hard' ? 5 : 3) && p.oil >= 700 && this.canSpend({ gold: 1000, lumber: 350, oil: 700 })) {
        const r = srand();
        const k: UnitKey = p.has('foundry') && p.has('keep') && r < 0.35 && p.oil >= 1000 ? 'battleship' : p.has('workshop') && r > 0.7 ? 'submarine' : 'destroyer';
        yard.enqueue('unit', k);
      }
    }
    for (const t of tankers) {
      if (t.order.type !== 'idle') continue;
      const rig = this.game.nearestRig(t);
      if (rig) {
        t.command({ type: 'gather', res: 'oil', source: rig });
        continue;
      }
      if (p.canAfford(BUILDINGS.oilrig.cost) && !p.buildings.some((b) => b.key === 'oilrig' && !b.dead)) {
        const patch = this.game.entities
          .filter((e): e is Building => e instanceof Building && e.key === 'oilpatch' && !e.dead)
          .sort((a, b) => a.distTo(yard.cx, yard.cz) - b.distTo(yard.cx, yard.cz))[0];
        if (patch && patch.distTo(yard.cx, yard.cz) < 60) t.command({ type: 'build', key: 'oilrig', tx: patch.tx, tz: patch.tz });
      }
    }
    // warships guard the rig / harass
    for (const s of [...this.units('destroyer'), ...this.units('battleship'), ...this.units('submarine')]) {
      if (s.order.type !== 'idle') continue;
      const rig = p.buildings.find((b) => b.key === 'oilrig' && !b.dead) ?? yard;
      if (this.wave >= 3 && srand() < 0.3) {
        const e = this.enemyBase();
        s.command({ type: 'attackMove', x: e.x, z: e.z });
      } else if (dhypot(s.pos.x - rig.cx, s.pos.z - rig.cz) > 14) s.command({ type: 'attackMove', x: rig.cx + (srand() - 0.5) * 10, z: rig.cz + (srand() - 0.5) * 10 });
    }
  }

  private attack() {
    const p = this.player;
    const foeP = this.foe();
    if (!foeP) return;
    const mopUp = this.intel.startScouted(foeP.team) && !this.intel.buildingsOf(foeP.team).length && this.intel.unitsOf(foeP.team).length > 0;
    if (mopUp) {
      // endgame: every idle soldier chases the nearest straggler until none are left
      const hunters = p.units.filter((u) => !u.dead && !u.isWorker && u.key !== 'critter' && u.key !== 'wagon' && (u.domain === 'land' || u.domain === 'air') && (u.order.type === 'idle' || u.order.type === 'move' || u.order.type === 'attackMove'));
      const prey = this.intel.unitsOf(foeP.team).filter((u) => !u.dead && !u.hidden);
      for (const h of hunters) {
        const t = prey.sort((a, b) => dhypot(a.pos.x - h.pos.x, a.pos.z - h.pos.z) - dhypot(b.pos.x - h.pos.x, b.pos.z - h.pos.z))[0];
        if (t && (h.domain === 'air' || t.domain !== 'sea')) h.command({ type: 'attack', target: t });
      }
      this.waveT = 6;
      return;
    }
    const army = p.units.filter((u) => !u.dead && !u.isWorker && u.key !== 'critter' && u.key !== 'wagon' && u.key !== 'scout' && u.key !== 'hand' && (u.domain === 'land' || u.domain === 'air') && !this.attackers.has(u) && (u.order.type === 'idle' || u.order.type === 'move'));
    // a starved side can't grow its army any further, so it fights with whatever it has
    // waves grow as the war goes on, so late attacks are real armies
    let need = this.starved ? 1 : Math.min(this.diff === 'easy' ? 14 : this.diff === 'hard' ? 40 : 28, 4 + this.wave * 3);
    // the Thornwild time their waves to dusk and dawn
    if (this.wild && !this.starved) need = Math.ceil(need * this.wild.waveNeed());
    // asymmetry (docs/factions): the Tuskborn wait for the dark, the Lionguard hold at night
    else if (!this.starved) need = Math.ceil(need * clockNeed(this.game, p.faction));
    // the Wellwrought go few and heavy, soonest when the ley storm breaks
    if (this.well && !this.starved) need = Math.ceil(need * this.well.waveNeed());
    // against a broken foe there is no reason to wait for a full wave
    const foeArmy = this.intel.armyOf(foeP.team).length;
    // a wave smaller than the army defending is fed to it piecemeal: wait until it can match them
    // (the Thornwild strike outnumbered, from the woods: they match a smaller share, least at twilight)
    if (!this.starved) need = Math.max(need, Math.min(Math.ceil(foeArmy * (this.wild?.matchShare() ?? this.rime?.matchShare() ?? this.well?.matchShare() ?? this.coin?.matchShare() ?? 0.75)), this.cap() * 0.7));
    // a war still undecided this late is ended by an all-in: everything goes once it can match half the foe
    const late = this.game.time > 38 * 60;
    if (late) need = Math.min(need, Math.max(6, Math.ceil(foeArmy * 0.5)));
    need = Math.min(need, Math.max(6, Math.ceil(foeArmy * 1.5) + 4));
    if (army.length < need || this.rime?.holdWave()) {
      this.waveT = 25;
      return;
    }
    this.wave++;
    const keep = late ? 0 : Math.min(3, Math.floor(army.length * 0.2));
    const group = army.slice(keep);
    const foe = foeP;
    // land waves never chase oil rigs: they stand in water and an army would march at them forever
    const targets = this.intel.buildingsOf(foe.team).filter((b) => b.key !== 'oilrig');
    const near = (x: number, z: number) => (a: Building, b: Building) => a.distTo(x, z) - b.distTo(x, z);
    if (foeArmy < 8 && this.wave > 2 && targets.length > 1) {
      // a broken foe: split up and raze what's left all at once, instead of one building at a time
      const lead = group[0].pos;
      const picks = targets.sort(near(lead.x, lead.z)).slice(0, Math.ceil(group.length / 12));
      group.forEach((u, i) => {
        const b = picks[i % picks.length];
        this.attackers.add(u);
        this.attackSent.set(u, this.game.time);
        u.command({ type: 'attackMove', x: b.cx, z: b.cz });
      });
      this.waveT = 20;
      return;
    }
    // waves strike the heart of the base, where losses end the war; far works are for raiders
    const seat = targets.find((b) => b.def.seat);
    const core = seat ? targets.filter((b) => b.distTo(seat.cx, seat.cz) < 45) : targets;
    const econ = core.filter((b) => b.key === 'farm' || b.key === 'mineworks' || b.key === 'leywell' || b.def.seat);
    const tgt = (econ.length && srand() < 0.6 ? spick(econ) : null) ?? (core.length ? core : targets).sort(near(group[0].pos.x, group[0].pos.z))[0];
    const dest = tgt ? { x: tgt.cx, z: tgt.cz } : this.enemyBase();
    for (const u of group) {
      this.attackers.add(u);
      this.attackSent.set(u, this.game.time);
    }
    const sappers = group.filter((u) => u.def.explodes);
    const rest = group.filter((u) => !u.def.explodes);
    this.game.issueMove(rest, dest.x, dest.z, 'attackMove');
    for (const sp of sappers) {
      const b = targets.filter((t) => t.key !== 'wall').sort((a, c) => (a.def.weapon ? 0 : 1) - (c.def.weapon ? 0 : 1) || a.distTo(sp.pos.x, sp.pos.z) - c.distTo(sp.pos.x, sp.pos.z))[0];
      if (b) sp.command({ type: 'attack', target: b });
    }
    for (const sc of this.units('scout')) if (sc.order.type === 'idle') sc.command({ type: 'move', x: dest.x, z: dest.z });
    const base = this.diff === 'easy' ? 200 : this.diff === 'hard' ? 90 : 120;
    // a broken foe is finished off at once rather than given time to rebuild
    this.waveT = late ? 40 : Math.max(80, base - this.wave * 8);
  }

  /** Spare cavalry raid the enemy's works and wells, away from their towers. */
  private raid() {
    if (this.diff === 'easy') return;
    this.raidT -= this.diff === 'hard' ? 1.5 : 1;
    if (this.raidT > 0) return;
    this.raidT = 90;
    const p = this.player;
    const g = this.game;
    const riders = p.units.filter((u) => !u.dead && u.key === 'cavalry' && u.order.type === 'idle' && !this.attackers.has(u));
    if (riders.length < 4) return;
    const foe = this.foe();
    if (!foe) return;
    const known = this.intel.buildingsOf(foe.team);
    const towers = known.filter((b) => b.def.weapon);
    const prey = known
      .filter((b) => (b.key === 'mineworks' || b.key === 'leywell') && !towers.some((t) => t.distTo(b.cx, b.cz) < 24))
      .sort((a, b) => a.distTo(riders[0].pos.x, riders[0].pos.z) - b.distTo(riders[0].pos.x, riders[0].pos.z))[0];
    if (!prey) return;
    const band = riders.slice(0, 6);
    for (const u of band) {
      this.attackers.add(u);
      this.attackSent.set(u, g.time);
      u.command({ type: 'attack', target: prey });
    }
  }

  /**
   * A lost game is conceded, as an RTS AI does, instead of making the winner raze every farm: the seat of
   * power has been gone a while, there is no army to speak of against a big one, and no gold to rebuild.
   * (Pacing: the hunt for the last buildings took 6-9 minutes of every decided game.)
   */
  private seatGoneAt = -1;
  private yields(): boolean {
    const p = this.player,
      g = this.game;
    if (p.defeated) return true;
    if (p.buildings.some((b) => !b.dead && isSeat(b.key))) {
      this.seatGoneAt = -1;
      return false;
    }
    if (this.seatGoneAt < 0) this.seatGoneAt = g.time;
    if (g.time - this.seatGoneAt < 45) return false;
    const soldiers = (pl: Player) => pl.units.filter((u) => !u.dead && !u.isWorker && u.domain === 'land' && u.key !== 'wagon' && u.key !== 'critter').length;
    const mine = soldiers(p);
    const theirs = this.foesAll().reduce((n, f) => n + this.intel.armyOf(f.team).length, 0);
    // a seat long gone with no army and no gold to rebuild is beaten even by a foe it can't see (the
    // Thornwild hide in the woods and in Old Rowan's glade: their victims never saw them coming)
    const blind = g.time - this.seatGoneAt >= 90;
    // gold for a hall is hope only with a worker left to raise it, and, once a while has passed, only if a
    // new seat is actually going up (a side banking gold it can't spend never yielded, and dragged on)
    const rising = p.buildings.some((b) => !b.dead && !b.built && isSeat(b.key));
    const canRebuild = (rising || !blind) && p.canAfford(buildingDef(p.faction, 'hall').cost) && p.units.some((u) => !u.dead && u.isWorker);
    if (mine >= 6 || (!blind && (theirs < 20 || theirs < mine * 4)) || canRebuild) return false;
    g.surrender(p.team);
    for (const f of g.foes(p.team)) g.notify(f, `The ${FACTIONS[p.faction].short} yield`, 'good');
    return true;
  }

  /** Hard personality: the early rush. When its moment comes, every soldier it has goes, once. */
  private rushAt = -1;
  private rush() {
    const army = this.player.units.filter((u) => !u.dead && !u.hidden && !u.isWorker && u.domain === 'land' && u.key !== 'wagon' && u.key !== 'critter' && !this.attackers.has(u) && u.def.basic + u.def.piercing > 0);
    const late = this.game.time > this.rushAt + 90;
    if (army.length < 5 && !late) return;
    this.rushAt = -1;
    const foe = this.foe();
    if (!foe || army.length < 3) return;
    const dest = this.enemyBase();
    for (const u of army) {
      this.attackers.add(u);
      this.attackSent.set(u, this.game.time);
    }
    this.game.issueMove(army, dest.x, dest.z, 'attackMove');
    this.wave++;
  }

  /**
   * Easy personality: farms go up in a ring round the hall, as if to wall it in, with gaps where the
   * plan was lost. The ring point is picked by how many farms stand, so it is deterministic.
   */
  private farmWallSpot(hall: Building): [number, number] | null {
    const n = this.count('farm');
    const slots = 16;
    // every fourth slot is skipped: the gaps in a wall built badly
    const slot = n + Math.floor(n / 3);
    if (slot >= slots * 2) return null;
    const a = ((slot % slots) / slots) * Math.PI * 2;
    const r = (hall.size / 2 + 5 + Math.floor(slot / slots) * 3) * TILE;
    return this.findSpot('farm', hall.cx + dcos(a) * r, hall.cz + dsin(a) * r, 0, 1);
  }

  /** Rally idle troops at home against intruders. */
  private defend() {
    const p = this.player;
    const g = this.game;
    for (const b of p.buildings) {
      if (b.dead || !b.lastAttacker || g.time - b.lastHitTime > 2) continue;
      const foe = b.lastAttacker;
      b.lastAttacker = null;
      if (foe.dead) continue;
      for (const u of p.units) {
        if (u.dead || u.isWorker || u.hidden || this.attackers.has(u) || u.key === 'critter') continue;
        if (u.order.type === 'attack' || !(u.def.basic + u.def.piercing) || u.def.explodes) continue;
        if (!g.canHit(u, foe)) continue;
        // pacing: only the troops close by answer (it was 50: every soldier piled on, and attackers died 2:1)
        if (dhypot(u.pos.x - b.cx, u.pos.z - b.cz) < 30) u.command({ type: 'attack', target: foe });
      }
      // desperate: workers fight back near the hall
      if (p.units.filter((u) => !u.dead && !u.isWorker).length < 2 && foe instanceof Unit && foe.domain === 'land') {
        for (const w of this.units('worker').slice(0, 4)) if (!w.hidden && dhypot(w.pos.x - b.cx, w.pos.z - b.cz) < 20) w.command({ type: 'attack', target: foe });
      }
    }
    for (const u of this.attackers) {
      const stuck = this.game.time - (this.attackSent.get(u) ?? this.game.time) > 150 && u.order.type !== 'attack';
      if (u.dead || u.order.type === 'idle' || stuck) {
        this.attackers.delete(u);
        this.attackSent.delete(u);
        if (stuck && !u.dead) u.command({ type: 'idle' } as never);
      }
    }
  }
}

/** asymmetry (docs/factions): a wave's size by the clock. The Tuskborn strike in the dark and wait for it when it's close; the Lionguard push by day. */
function clockNeed(g: Game, f: string) {
  const ph = g.phase;
  if (f === 'horn') {
    if (ph === 'night') return 0.75;
    return ph === 'dusk' || (ph === 'day' && DAY.day - dayPos(g.time) < 60) ? 1.6 : 1;
  }
  if (f === 'crown') return ph === 'night' ? 1.4 : 1;
  return 1;
}
