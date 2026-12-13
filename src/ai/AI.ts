/**
 * The computer player (docs/AI.md): a shared core that plays every competent player's habits
 * (Economy.ts, Army.ts), and a plan per people that says how a good player plays them
 * (LionAI, HornAI, WildAI, RimeAI, WellAI, CompaniesAI). It acts only on what its side has seen
 * (Intel.ts), and everything it does goes through the sim deterministically (srand, dmath).
 */
import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import { isSeat, FACTIONS, buildingDef, type BuildingKey, type Cost, type Team } from '../core/defs';
import type { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import { tc } from '../world/GameMap';
import { Intel } from './Intel';
import { useNeutrals } from './neutralsAI';
import { LEVELS, type Core, type Diff, type Level, type Plan, type Pt, type Trace } from './People';
import { Economy } from './Economy';
import { Army } from './Army';
import { LionPlan } from './LionAI';
import { HornPlan } from './HornAI';
import { WildPlan } from './WildAI';
import { RimePlan } from './RimeAI';
import { WellPlan } from './WellAI';
import { CompaniesPlan } from './CompaniesAI';
import { AetherSpender } from './Aether';

const PLANS = { crown: LionPlan, horn: HornPlan, wild: WildPlan, rime: RimePlan, well: WellPlan, coin: CompaniesPlan };

export class AI implements Core {
  readonly intel: Intel;
  readonly level: Level;
  readonly plan: Plan;
  readonly econ: Economy;
  readonly army: Army;
  readonly aether: AetherSpender;
  trace: Trace = null;
  private thinkT = 1;
  private intelT = 0;
  private foeT: Team | null = null;

  constructor(
    readonly game: Game,
    readonly player: Player,
    readonly diff: Diff,
  ) {
    this.level = LEVELS[diff];
    this.intel = new Intel(game, player.team);
    this.econ = new Economy(this);
    this.army = new Army(this);
    this.aether = new AetherSpender(this);
    this.plan = new PLANS[player.faction](this);
  }

  onTrained(_u: Unit) {}
  onDeath(e: Entity) {
    this.plan.onDeath(e);
  }

  /** Is this soldier standing still on purpose (a defensive hold)? The idle report doesn't count it. */
  holds(u: Unit) {
    return this.army.holds(u);
  }

  update(dt: number) {
    if (this.foeT === null || this.game.players[this.foeT].defeated) this.foeT = this.chooseFoe();
    this.intelT -= dt;
    if (this.intelT <= 0) {
      this.intelT = 2;
      this.intel.sweep();
    }
    this.thinkT -= dt;
    if (this.thinkT > 0) return;
    this.thinkT = this.level.think;
    this.foeT = this.chooseFoe();
    if (this.yields()) return;
    this.econ.think();
    this.army.think();
    this.plan.think(this.diff !== 'easy' || this.game.time % 10 < 6);
    this.aether.think(); // after the plan: its own spending comes first
    useNeutrals(this.game, this.player, this); // map homages: the pedlar, the eel and the altars' Favour (src/ai/neutralsAI.ts)
  }

  /**
   * The foe to fight: the nearest, as the game picks it, unless another foe's army has been seen broken (under half
   * of ours) with its seat known, which is finished off first. Many-sided wars dragged on while every side fought
   * its neighbour and nobody finished anyone.
   */
  private chooseFoe(): Team | null {
    const g = this.game,
      team = this.player.team;
    const near = g.pickFoe(team);
    const foes = g.foes(team);
    if (foes.length < 2) return near;
    const hall = this.hall();
    const mine = this.army.fieldStrength();
    let best: Team | null = null,
      bd = Infinity;
    for (const t of foes) {
      const seat = this.intel.buildingsOf(t).find((b) => isSeat(b.key));
      if (!seat || !hall) continue;
      let seen = 0;
      for (const s of this.intel.armyOf(t, 300)) seen += Army.worth(s.u, s.hp);
      if (seen >= mine * 0.5) continue;
      const d = seat.distTo(hall.cx, hall.cz);
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    return best ?? near;
  }

  /** One line on what it's doing, for the sim's trace. A pure read: what it says must not move the game it describes. */
  describe() {
    return `${this.army.describe()} reserve${this.econ.reserve.gold} aether:${this.aether.wants}/${this.aether.held} ${this.econ.describe()}`;
  }

  // ---------------------------------------------------------------------------
  // The core, as the plans and managers see it

  hall() {
    const bs = this.player.buildings;
    return bs.find((b) => !b.dead && b.built && isSeat(b.key)) ?? bs.find((b) => !b.dead);
  }
  foeTeam() {
    return this.foeT;
  }
  get pushes() {
    return this.army.pushes;
  }
  armySize() {
    return this.army.size();
  }
  committed(u: Unit) {
    return this.army.committed(u);
  }
  scouting(u: Unit) {
    return this.army.scouting(u);
  }
  aetherStuck() {
    return this.aether.stuck;
  }
  escort(b: Parameters<Army['escort']>[0]) {
    this.army.escort(b);
  }
  guardedSite() {
    return this.econ.guarded;
  }
  canSpend(c: Cost, half = false) {
    return this.econ.canSpend(c, half);
  }
  producersShort() {
    return this.econ.producersShort();
  }
  findSpot = (k: BuildingKey, x: number, z: number, minR: number, maxR: number) => this.econ.findSpot(k, x, z, minR, maxR);
  assignBuilder(k: BuildingKey, spot: [number, number]) {
    return this.econ.assignBuilder(k, spot);
  }

  /** Where the foe is, as far as this side knows: its seat, its other buildings, its last-seen units, else a search. */
  enemyBase(): Pt {
    const foe = this.foeT;
    const home = this.hall();
    if (foe === null) return { x: home?.cx ?? 0, z: home?.cz ?? 0 };
    const known = this.intel.buildingsOf(foe);
    const b = known.find((b) => isSeat(b.key)) ?? known[0];
    if (b) return { x: b.cx, z: b.cz };
    // no buildings known: the units seen last (workers first: they decide defeat), else a search
    const left = this.intel.unitsOf(foe).filter((s) => !s.gone && s.u.domain === 'land');

    const prey = left.find((s) => s.u.isWorker) ?? left[0];
    if (prey) return { x: prey.x, z: prey.z };

    const look = this.intel.startScouted(foe) ? this.intel.searchPoint(home?.cx ?? 0, home?.cz ?? 0) : null;
    if (look) return look;
    const s = this.game.map.starts[foe];
    return { x: tc(s.tx + 2), z: tc(s.tz + 2) };
  }

  /**
   * A lost game is conceded, as an RTS AI does, instead of making the winner raze every farm: the seat of
   * power has been gone a while, there is no army to speak of against a big one, and no gold to rebuild.
   */
  private seatGoneAt = -1;
  private yields(): boolean {
    const p = this.player,
      g = this.game;
    if (p.defeated) return true;
    // a long war it is clearly losing is conceded too: after minute 40, two minutes running with under a
    // quarter of the strength it has seen against it (the old AI's waves broke such wars; a careful one won't)
    if (g.time > 40 * 60 && this.army.outmatched(0.25)) {
      if (this.outmatchedAt < 0) this.outmatchedAt = g.time;
      if (g.time - this.outmatchedAt >= 120) return this.concede();
    } else this.outmatchedAt = -1;
    if (p.buildings.some((b) => !b.dead && isSeat(b.key))) {
      this.seatGoneAt = -1;
      return false;
    }
    if (this.seatGoneAt < 0) this.seatGoneAt = g.time;
    if (g.time - this.seatGoneAt < 45) return false;
    const mine = this.army.size();
    const theirs = g.foes(p.team).reduce((n: number, f) => n + this.intel.armyOf(f).length, 0);
    // a seat long gone with no army and no gold is beaten even by a foe it can't see (the Thornwild hide)
    const blind = g.time - this.seatGoneAt >= 90;
    // gold for a hall is hope only with a worker to raise it, and after a while only if a new seat is rising
    const rising = p.buildings.some((b) => !b.dead && !b.built && isSeat(b.key));
    const canRebuild = (rising || !blind) && p.canAfford(buildingDef(p.faction, 'hall').cost) && p.units.some((u) => !u.dead && u.isWorker);
    if (mine >= 6 || (!blind && (theirs < 20 || theirs < mine * 4)) || canRebuild) return false;
    return this.concede();
  }
  private outmatchedAt = -1;
  private concede() {
    const g = this.game,
      p = this.player;
    g.surrender(p.team);
    for (const f of g.foes(p.team)) g.notify(f, `The ${FACTIONS[p.faction].short} yield`, 'good');
    return true;
  }
}
