/**
 * The AI's army (docs/AI.md): production that never stops while there's gold, counter-picked from what
 * the side has seen, and every soldier in a group with a mission.
 *
 * - **guard**: a few at home, a deliberate hold, first to answer a raid;
 * - **army**: the field force, which defends, pushes, takes objectives or regroups;
 * - **raid**: quick units after the foe's outlying works;
 * - **scout**: one quick unit (an air scout once there is one) looking at what the foe holds;
 * - **tasks**: squads split off for a village, a lair, a ruin, a guarded vein or an escort.
 *
 * Each group weighs its strength against the foes around it and falls back from a fight it is losing.
 */
import { isSeat, unitDef, COUNTER, type Census, counterValue, ARMOUR_CLASSES, DAMAGE_KINDS, type UnitKey, type Cost, NEUTRAL, type Team } from '../core/defs';
import { Unit, type Order } from '../entities/Unit';
import { Building } from '../entities/Building';
import { TILE, tc } from '../world/GameMap';
import { srand } from '../core/rng';
import { dhypot } from '../core/dmath';
import { free, type Core, type Plan, type Pt } from './People';
import { monstersNear, type Economy } from './Economy';
import type { Seen } from './Intel';
import type { Game } from '../core/Game';
import { wonderClocks } from '../core/Wonder';
import { MUSTER, shortOfStones } from '../core/Muster';
import { ALTAR, favourOf } from '../core/Altars';
import { GNASH } from '../core/Gnash';
import { count, defineUsage } from '../core/usage';
import { rocksToBreak } from './rockfalls';
import { HIRE, hire, hireAgainAt, hireRefusal } from '../core/Hirelings';
import { DOOR } from '../core/Doors';

/** Two decimals, for the decision trace. */
const r2 = (x: number) => Math.round(x * 100) / 100;
/** Ours over theirs, for the decision trace: 99 when no foe is counted. */
const odds = (ours: number, theirs: number) => (theirs > 0 ? r2(Math.min(99, ours / theirs)) : 99);

const USE = {
  // (one AI of the two in each `wonder` game faces the Wonder: half a turn a side-game is every game)
  wonder: defineUsage({ id: 'ai.wonderRaze', about: 'times an AI turned its whole army on a foe Wonder', min: 0.4, scenario: 'wonder' }),
  // (the share of side-games whose eyes were on the foe's hall area and home vein by minute 6: a Normal scout sets out at
  // 1.5, and a soldier walks the Vale in about three; 0.7 in both gate windows, 186 side-games each, against about 0.17
  // when the scout was called home after 120 s)
  found: defineUsage({ id: 'ai.scoutFound', about: "side-games whose eyes were on the foe's hall area and home vein by minute 6", min: 0.5 }),
};

/** What the army needs from the AI beyond the plan's view of the core. */
export interface ArmyHost extends Core {
  readonly plan: Plan;
  readonly econ: Economy;
  foeTeam(): Team | null;
}

type Job = 'hold' | 'defend' | 'push' | 'regroup' | 'raid' | 'scout' | 'take';
interface Group {
  units: Unit[];
  job: Job;
  /** Where it's headed, and the building it's after (a push's target, a task's objective). */
  at: Pt | null;
  target: Building | null;
  /** When the job started; a regroup holds until `until`. */
  since: number;
  until: number;
}
interface Task extends Group {
  need: number;
  /** Give up after this long: the walk there, and a while to do the job. */
  limit: number;
  kind: 'village' | 'lair' | 'ruin' | 'guarded' | 'escort' | 'rocks' | 'altar';
}

/** A job for a squad: the place, how many go, and (a heap's) who. */
type TaskPick = { b: Building; need: number; kind: Task['kind']; squad?: Unit[] };

/** Units the army never takes: workers, wagons, summons, Hogvesters. */
/** Striking a foe in its reach now: an order would drop the target and the swing. */
// (not a neutral building it holds as its target: a Rimeswarm archer stood idle beside a lair it never struck, skipped
// by every send of a push, 8% of its side's soldiers idle in a game)
const fighting = (u: Unit) => !!u.target && !u.target.dead && u.inRange(u.target) && !(u.target instanceof Building && u.target.team === NEUTRAL);

const NOT_ARMY = new Set<UnitKey>(['camp', 'wagon', 'critter', 'hogvester', 'treant', 'borrowed', 'hand']);
/** After this (game seconds) every push is an all-in: it goes at half the foe's strength and never falls back. */
const ALL_IN = 40 * 60;
/** Each unit kind's fighting worth (Army.worth), worked out once. */
const POWER = new Map<object, number>();
/** How far from the group's middle a fight is weighed (world units). */
const FIGHT_R = 16 * TILE;

export class Army {
  private guard: Group = group('hold');
  private army: Group = group('regroup');
  private raid: Group = group('raid');
  private scout: Group = group('scout');
  /** Recruits trained while the army is away: they gather at the rally and go out together, never one by one. */
  private fresh: Group = group('regroup');
  /** One cheap soldier standing at a Watching Stone (the Winterfold): sight over the gate. */
  private keeper: Group = group('hold');
  private keeperT = 0;
  /** Two soldiers left by our Muster Stone (the Tithefields) while the army is away: a foe takes it only with none of ours by. */
  private post: Group = group('hold');
  /** Up to three soldiers holding a wild Bitterium field's heart to burn it (the Cinderwaste, the Wheelfen), against a Gnash foe. */
  private burners: Group = group('hold');
  private burnT = 0;
  /** How many set out to burn: one lost, the rest come back. */
  private burnN = 0;
  private tasks: Task[] = [];
  private member = new Map<Unit, Group>();
  /** Strength of the army when it last set out: a push that has bled away comes home. */
  private pushStrength = 0;
  private raidT = 0;
  /** The Fold Doors (the Vale): the arches, nearer home first, and the raid's way through them and who has come out. */
  private arches: Building[] | null = null;
  private raidDoor = false;
  private raidThru = new Set<Unit>();
  private pushDoor = false;
  /** When the push's leg to the doors gives up waiting: the walk there at its slowest soldier's pace, and more. */
  private pushDoorT = 0;
  private pushThru = new Set<Unit>();
  /** Who set out by the doors: the leg waits for them, not for recruits who joined on the way. */
  private pushLeg = new Set<Unit>();
  private scoutT = 0;
  /** The scout's places to look at (the foe's hall and home vein), and its present walk: where to, when it's overdue, and when to try it again if it stopped short. */
  private looks: Pt[] = [];
  private leg: { to: Pt; by: number; retry: number } | null = null;
  private found = false;
  private escortAt: Building | null = null;
  private threatNow = false;
  /** When idle soldiers of a push may next be sent on as a group. */
  private lateT = 0;
  /** When the army's search last chose a site. */
  private huntT = -Infinity;
  /** When a muster before a push gives up waiting for stragglers (-1: none under way). */
  private muster = -1;
  /** Recruits sent out together to the point behind a push's front, and push soldiers waiting for the column to close up. */
  private staged = 0;
  /** Where recruits for a push gather behind its front, and since when (null: they wait at the rally). */
  private stage: Pt | null = null;
  private stageT = 0;
  private waiting = new Set<Unit>();
  /** The column's middle as last sampled (distance to the push's goal, and when): a column whose middle isn't closing in isn't waited for. */
  private midD = Infinity;
  private midT = -1;
  private stalled = false;
  /** Times the army has pushed (plans scale siege and Wearers by it). */
  pushes = 0;

  constructor(private ai: ArmyHost) {
    this.scoutT = ai.level.scoutAt;
  }

  private get g() {
    return this.ai.game;
  }
  private get p() {
    return this.ai.player;
  }

  /** Soldiers standing, all groups. */
  size() {
    return this.member.size;
  }
  /** Out on a push or a raid. */
  committed(u: Unit) {
    const gr = this.member.get(u);
    return !!gr && (gr.job === 'push' || gr.job === 'raid');
  }
  /** Out scouting (a plan must not call it home either). */
  scouting(u: Unit) {
    return this.member.get(u) === this.scout;
  }
  /** Standing still on purpose: the guard at its post, a squad taking a place by presence, the people's own hold. */
  holds(u: Unit) {
    const gr = this.member.get(u);
    if (!gr) return false;
    if (gr === this.guard) return gr.job === 'hold';
    // (regrouping after a fight is falling back to mend and gather: on purpose too)
    if (gr === this.army) {
      // (in a defence, those beyond reach of the threat keep their posts)
      if (gr.job === 'defend') return !gr.at || dhypot(u.pos.x - gr.at.x, u.pos.z - gr.at.z) > this.ai.level.react;
      // (and a push at a target none can strike, a village it takes by standing in it, ahead of its column or out of a fold door, waiting for it)
      if (gr.job === 'push') return this.waiting.has(u) || (this.pushDoor && this.pushThru.has(u)) || (!!gr.target && !this.g.targetable(gr.target) && gr.target.distTo(u.pos.x, u.pos.z) < 12 * TILE);
      return gr.job === 'hold' || gr.job === 'regroup';
    }
    if (gr === this.fresh || gr === this.keeper || gr === this.post || gr === this.burners) return true;
    const t = gr as Task;
    return gr.job === 'take' && !!t.target && t.target.distTo(u.pos.x, u.pos.z) < 12 * TILE;
  }
  describe() {
    return `guard${this.guard.units.length}:${this.guard.job} army${this.army.units.length}:${this.army.job} raid${this.raid.units.length} scout${this.scout.units.length} keep${this.keeper.units.length} tasks${this.tasks.map((t) => `${t.kind}${t.units.length}`).join(',')} pushes${this.pushes}`;
  }

  /** Why the push last came home, and the side's kills and losses when it set out (for the decision trace only). */
  private pushWhy = '';
  private pushFrom = { kills: 0, lost: 0 };
  private tracePush(ended: boolean) {
    const gr = this.army,
      g = this.g,
      st = this.p.stats;
    if (!ended) {
      this.pushWhy = '';
      this.pushFrom = { kills: st.kills, lost: st.unitsLost };
      this.ai.trace?.('push.start', { t: r2(g.time), team: this.p.team, target: gr.target?.key ?? 'base', odds: odds(this.strength(gr.units), this.foeStrength()), size: gr.units.length });
    } else
      this.ai.trace?.('push.end', {
        t: r2(g.time),
        team: this.p.team,
        reason: this.pushWhy || (gr.job === 'defend' ? 'home' : gr.units.length ? 'other' : 'wiped'),
        odds: this.odds(gr),
        kills: st.kills - this.pushFrom.kills,
        losses: st.unitsLost - this.pushFrom.lost,
      });
  }

  /** A far vein is being claimed: send a squad to stand over it. */
  escort(b: Building) {
    this.escortAt = b;
  }

  think() {
    this.prune();
    this.enlist();
    this.produce();
    const hall = this.ai.hall();
    if (!hall) {
      // no seat: everyone guards whatever is left
      for (const u of this.member.keys()) if (u.order.type === 'idle') u.command({ type: 'attackMove', x: u.pos.x, z: u.pos.z });
      return;
    }
    const rally = this.ai.plan.rally(hall, this.ai.enemyBase());
    if (this.mopUp()) return;
    const threat = this.threat();
    this.threatNow = !!threat;
    this.runGuard(hall, threat);
    const was = this.army.job;
    this.runArmy(hall, rally, threat);
    if ((was === 'push') !== (this.army.job === 'push')) this.tracePush(was === 'push');
    this.flushSends();

    this.runTasks(rally);
    this.runRaid(rally, threat);
    this.runScout();
    this.runKeeper(hall);
    this.runPost(hall);
    this.runBurn(hall);
    this.hireOnTheWay();
    this.sappers();
    if (this.ai.level.focus) this.focusFire();
    if (this.ai.diff !== 'easy') this.dive();
    this.strikeRaiders();
  }

  /**
   * Soldiers that fight up close go for the foe's guns that lob over its line (splash, and a reach they can't fire
   * inside) when one is within 8 tiles, rather than the shield wall in front: the Council's Lobbers did most of the
   * Night Elms' dying, standing behind Mech Masons the Druids were busy with.
   */
  private dive() {
    const g = this.g;
    for (const u of this.member.keys()) {
      if (u.dead || u.hidden || u.domain !== 'land' || u.def.range > 3 || !(u.def.basic + u.def.piercing)) continue;
      if (u.order.type !== 'attack' && u.order.type !== 'attackMove') continue;
      const cur = u.order.type === 'attack' ? u.order.target : null;
      if (cur instanceof Unit && !cur.dead && cur.def.minRange && cur.def.splash) continue;
      let best: Unit | null = null,
        bestD = 8 * TILE;
      for (const e of g.spatial.near(u.pos.x, u.pos.z, bestD)) {
        if (!(e instanceof Unit) || e.dead || e.hidden || !e.def.minRange || !e.def.splash || g.allied(e.team, u.team) || e.team === NEUTRAL) continue;
        if (!g.canHit(u, e)) continue;
        const d = e.distTo(u.pos.x, u.pos.z);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      if (best) u.command({ type: 'attack', target: best });
    }
  }


  /**
   * An exploding unit picks no target of its own (Unit.acquire), and a push names one only as it sets out: any of
   * ours not already bursting on something goes for the nearest foe within 8 tiles, else its push's target. One
   * that joined a group later (a Brineling morphed after the push left) walked with the line unspent.
   */
  private sappers() {
    const g = this.g;
    for (const [u, gr] of this.member) {
      if (!u.def.explodes || u.dead || u.hidden || u.order.type === 'attack' || g.swarm.morphing(u)) continue;
      const foe = g.findTarget(u, 8 * TILE, false, true);
      if (foe) u.command({ type: 'attack', target: foe });
      // (not a target none can strike, a village taken by standing in it: it walks with the line)
      else if (gr === this.army && gr.job === 'push' && gr.target && !gr.target.dead && g.canHit(u, gr.target)) u.command({ type: 'attack', target: gr.target });
    }
  }

  // ---------------------------------------------------------------------------
  // Membership

  private prune() {
    for (const gr of this.allGroups()) {
      let n = 0;
      for (const u of gr.units) if (!u.dead && this.member.get(u) === gr) gr.units[n++] = u;
      gr.units.length = n;
    }
    for (const u of this.member.keys()) if (u.dead) this.member.delete(u);
    for (const u of this.noMend) if (u.dead) this.noMend.delete(u);
    this.tasks = this.tasks.filter((t) => t.units.length > 0);
  }

  private *allGroups(): Generator<Group> {
    yield this.guard;
    yield this.army;
    yield this.raid;
    yield this.scout;
    yield this.fresh;
    yield this.keeper;
    yield this.post;
    yield this.burners;
    yield* this.tasks;
  }

  /**
   * Group attack-moves from the guard's and the army's turn, sent together after it: one goal, one order. Each
   * group move lays a flow field (about 4 ms through the Thornwild's wood), and the guard, the army and its
   * recruits sent apart to one threat or one push laid one each. A unit ordered otherwise since stays out, and so
   * does one striking a foe in reach: a new order drops its target and its swing (an archer re-sent every 7 s in a
   * fight lost a shot each time), and the next send takes it on.
   */
  private sends: { at: Pt; units: Unit[]; orders: Order[] }[] = [];
  private send(units: Unit[], at: Pt) {
    let s = this.sends.find((q) => q.at.x === at.x && q.at.z === at.z);
    if (!s) this.sends.push((s = { at, units: [], orders: [] }));
    for (const u of units) {
      s.units.push(u);
      s.orders.push(u.order);
    }
  }
  private flushSends() {
    for (const s of this.sends) this.g.issueMove(s.units.filter((u, i) => !u.dead && u.order === s.orders[i] && !fighting(u)), s.at.x, s.at.z, 'attackMove');
    this.sends.length = 0;
  }

  private move(u: Unit, to: Group) {
    const from = this.member.get(u);
    if (from === to) return;
    if (from) from.units.splice(from.units.indexOf(u), 1);
    this.member.set(u, to);
    to.units.push(u);
  }

  /** New soldiers: an air scout scouts; the rest join the guard while it's short, else the army. */
  private enlist() {
    const plan = this.ai.plan;
    for (const u of this.p.units) {
      if (u.dead || this.member.has(u) || u.isWorker || NOT_ARMY.has(u.key) || plan.owns(u)) continue;
      if (u.hidden && u.inside) continue;
      if (u.key === 'scout') this.move(u, this.scout);
      // (not one that bursts: a Brineling kept home waits all game for a raider, and is spent at the front)
      else if (this.guard.units.length < this.guardWant() && u.def.basic + u.def.piercing > 0 && u.domain === 'land' && !u.def.explodes) this.move(u, this.guard);
      else this.move(u, this.army.job === 'push' ? this.fresh : this.army);
    }
  }

  private guardWant() {
    return Math.max(2, Math.min(6, Math.round(this.member.size * 0.15)));
  }

  // ---------------------------------------------------------------------------
  // Strength

  /**
   * What a soldier is worth in a fight: its toughness (health, armour) times its damage a second (reach
   * helps), scaled so a plain footman is about its price. By stats, not price: the Tuskborn's cheap frail
   * bodies and the Wellwrought's aether-dear wrought would fool a count of gold. Champions add a little.
   */
  static worth(u: Unit, hp = u.hp) {
    const d = u.def;
    let p = POWER.get(d);
    if (p === undefined) {
      const tough = d.hp * (1 + d.armor * 0.08);
      const hit = (Math.max(2, d.basic + d.piercing) * (1 + 0.1 * Math.min(6, Math.max(0, d.range - 1)))) / Math.max(0.5, d.cooldown);
      p = Math.sqrt(tough * hit) * 18 + (d.hero ? 600 : 0) + (d.mana ? 150 : 0);
      POWER.set(d, p);
    }
    return p * (0.3 + (0.7 * hp) / u.maxHp);
  }
  private strength(us: Unit[]) {
    let s = 0;
    for (const u of us) if (!u.dead) s += Army.worth(u);
    return s;
  }
  /** The foe's army as this side last saw it, and the towers it knows of (a push meets those too). */
  private foeStrength() {
    let s = 0;
    for (const t of this.g.foes(this.p.team)) {
      for (const r of this.ai.intel.armyOf(t, 300)) s += Army.worth(r.u, r.hp);
      for (const b of this.ai.intel.buildingsOf(t)) if (b.def.weapon) s += 500;
    }
    return s;
  }

  /** Is all we field under `share` of the strength we've seen against us (a war we're clearly losing)? */
  outmatched(share: number) {
    let mine = 0;
    for (const u of this.member.keys()) if (!u.dead) mine += Army.worth(u);
    const theirs = this.foeStrength();
    return theirs > 6000 && mine < theirs * share;
  }

  /** Our strength around a point, and the foe's there as we see it now (its soldiers in view, and the towers we know of). */
  private local(x: number, z: number) {
    const g = this.g,
      team = this.p.team,
      intel = this.ai.intel;
    let ours = 0,
      theirs = 0;
    for (const e of g.spatial.near(x, z, FIGHT_R)) {
      if (e instanceof Unit && e.team === team && !e.dead && !e.isWorker && !e.hidden && dhypot(e.pos.x - x, e.pos.z - z) <= FIGHT_R) ours += Army.worth(e);
    }
    for (const t of g.foes(team)) {
      for (const r of intel.inView(t)) if (!r.u.isWorker && dhypot(r.x - x, r.z - z) <= FIGHT_R) theirs += Army.worth(r.u, r.hp);
      for (const b of intel.buildingsOf(t)) if (b.def.weapon && dhypot(b.cx - x, b.cz - z) <= FIGHT_R) theirs += 700;
    }
    return { ours, theirs };
  }

  private centre(us: Unit[]): Pt {
    let x = 0,
      z = 0,
      n = 0;
    for (const u of us)
      if (!u.dead) {
        x += u.pos.x;
        z += u.pos.z;
        n++;
      }
    return n ? { x: x / n, z: z / n } : { x: 0, z: 0 };
  }

  /**
   * The front of a group: the middle of the soldiers within 12 tiles of the one nearest where it's headed. A column's
   * middle is often empty ground well behind the fight (a push 100 tiles long turned home at its own empty centre).
   */
  private front(gr: Group): Pt {
    const to = gr.at;
    if (!to) return this.centre(gr.units);
    let lead: Unit | null = null,
      ld = Infinity;
    for (const u of gr.units) {
      const d = u.dead ? Infinity : dhypot(u.pos.x - to.x, u.pos.z - to.z);
      if (d < ld) (lead = u), (ld = d);
    }
    if (!lead) return this.centre(gr.units);
    let x = 0,
      z = 0,
      n = 0;
    for (const u of gr.units)
      if (!u.dead && dhypot(u.pos.x - lead.pos.x, u.pos.z - lead.pos.z) <= 12 * TILE) {
        x += u.pos.x;
        z += u.pos.z;
        n++;
      }
    return { x: x / n, z: z / n };
  }

  /**
   * Losing badly: the whole group, wherever it stands, under `retreat` of the foes we see at its front (those it is
   * walking into). Falls back to the people's ground.
   */
  private losing(gr: Group) {
    const r = this.ai.level.retreat;
    // a war still undecided after 40 minutes is ended by an all-in: nobody falls back any more
    if (!r || gr.units.length === 0 || this.g.time > ALL_IN) return false;
    const { ours, theirs } = this.reading(gr);
    return theirs > 0 && ours < theirs * r;
  }
  /** Where a group's fight is judged (losing()): the whole group, against the foes we see at its front. */
  private reading(gr: Group) {
    const f = this.front(gr);
    return { ours: this.strength(gr.units), theirs: this.local(f.x, f.z).theirs };
  }
  /** The odds losing() judges a group by, for the decision trace. */
  private odds(gr: Group) {
    const { ours, theirs } = this.reading(gr);
    return odds(ours, theirs);
  }

  /** Well on top at its front (a recall doesn't call home a push that's winning). */
  private winning(gr: Group) {
    const f = this.front(gr);
    const theirs = this.local(f.x, f.z).theirs;
    return this.strength(gr.units) > theirs * 2 && (!gr.target || gr.target.distTo(f.x, f.z) < 25 * TILE);
  }

  /**
   * Back to the rally: fighting what it meets on the way, unless it's a retreat (a push beaten or bled), which is the
   * one walk the army takes past foes on purpose.
   */
  private regroup(gr: Group, rally: Pt, hold = 25, retreat = false) {
    gr.job = 'regroup';
    gr.target = null;
    gr.at = rally;
    gr.since = this.g.time;
    gr.until = this.g.time + hold;
    this.g.issueMove(gr.units, rally.x, rally.z, retreat ? 'move' : 'attackMove');
  }

  // ---------------------------------------------------------------------------
  // Threats at home

  /** Foe soldiers we see near any of our buildings (or that just struck one): where, and how strong. */
  private threat(): { at: Pt; strength: number; seat: boolean } | null {
    const g = this.g,
      p = this.p,
      intel = this.ai.intel;
    let x = 0,
      z = 0,
      n = 0,
      s = 0,
      seat = false;
    let hd = Infinity,
      hx = 0,
      hz = 0;
    const hit = this.p.buildings.filter((b) => !b.dead && this.g.time - b.lastHitTime <= 3);
    // ours, and an ally's within reach of home: a team-mate under attack next door is defended too
    const hall = this.ai.hall();
    const homes: Building[] = [...p.buildings];
    if (hall)
      for (const t of g.alliesOf(p.team))
        if (t !== p.team) for (const b of g.players[t].buildings) if (!b.dead && b.distTo(hall.cx, hall.cz) < 60 * TILE) homes.push(b);
    for (const t of g.foes(p.team))
      for (const r of intel.inView(t)) {
        const u = r.u;
        if (u.isWorker || u.domain !== 'land' || u.key === 'wagon' || u.key === 'critter') continue;
        let near: Building | null = null;
        for (const b of homes) if (!b.dead && b.distTo(r.x, r.z) < 20 * TILE) near = b;
        if (!near) continue;
        x += r.x;
        z += r.z;
        n++;
        s += Army.worth(u, r.hp);
        if (isSeat(near.key) || near.distTo(r.x, r.z) < 10 * TILE) seat ||= isSeat(near.key);
        // (the foe nearest a building of ours under attack is where the defence goes: the middle of two raids is empty
        // ground, and defenders stood idle there while both burned)
        for (const b of hit) {
          const d = b.distTo(r.x, r.z);
          if (d < 12 * TILE && d < hd) (hd = d), (hx = r.x), (hz = r.z);
        }
      }
    // a blow from out of sight (siege, a tower-sniper) still calls the guard
    if (!n)
      for (const b of p.buildings) {
        const a = b.lastAttacker;
        if (b.dead || !a || a.dead || g.time - b.lastHitTime > 3 || a.team === NEUTRAL) continue;
        return { at: { x: a.pos.x, z: a.pos.z }, strength: a instanceof Unit ? Army.worth(a) : 500, seat: isSeat(b.key) };
      }
    return n ? { at: hd < Infinity ? { x: hx, z: hz } : { x: x / n, z: z / n }, strength: s, seat } : null;
  }


  /** `all`: every unit comes, however far (else those within the level's reach). */
  private defend(gr: Group, at: Pt, all = false) {
    const react = this.ai.level.react;
    const near = all ? gr.units : gr.units.filter((u) => dhypot(u.pos.x - at.x, u.pos.z - at.z) < react);
    if (!near.length) return false;
    if (gr.job !== 'defend' || !gr.at || dhypot(gr.at.x - at.x, gr.at.z - at.z) > 8 * TILE) {
      gr.job = 'defend';
      gr.at = at;
      gr.since = this.g.time;
      this.send(near, at);
    } else for (const u of near) if (u.order.type === 'idle') u.command({ type: 'attackMove', x: at.x, z: at.z });
    return true;
  }

  /**
   * Any soldier of ours standing idle within 25 tiles of a building of ours struck in the last 3 s strikes back at
   * the raider, if it's in view, whatever its group's errand (squads on a task, recruits, a push's tail stood by
   * while works burned beside them). Not a scout.
   */
  private strikeRaiders() {
    const g = this.g,
      intel = this.ai.intel;
    let hit: { b: Building; a: Unit }[] | null = null;
    for (const b of this.p.buildings) {
      const a = b.lastAttacker;
      if (b.dead || !(a instanceof Unit) || a.dead || g.time - b.lastHitTime > 3 || !g.foes(this.p.team).includes(a.team as Team) || !intel.fresh(a)) continue;
      (hit ??= []).push({ b, a });
    }
    if (!hit) return;
    for (const [u, gr] of this.member) {
      if (u.dead || u.order.type !== 'idle' || u.target || gr === this.scout || u.def.basic + u.def.piercing <= 0) continue;
      for (const h of hit)
        if (h.b.distTo(u.pos.x, u.pos.z) < 25 * TILE && (u.domain === 'air' || h.a.domain !== 'air' || u.def.hitsAir)) {
          u.command({ type: 'attack', target: h.a });
          break;
        }
    }
  }


  /** The wounded sent home (pressPush), and those found not to mend there: they fight on rather than step back again. */
  private mending = new Map<Unit, { hp: number; t: number }>();
  private noMend = new Set<Unit>();
  /**
   * The wounded at home go out again with the next recruits once mended, or once 20 s pass without their health
   * rising: most peoples mend nowhere but by a healer or a held Mending House, and 32 Tuskborn at 2-24% health once
   * stood at the hall for half an hour, out of the war, while the push they'd left wandered on short.
   */
  private mended() {
    const t = this.g.time;
    for (const [u, m] of this.mending) {
      if (u.dead || this.member.get(u) !== this.guard) this.mending.delete(u);
      else if (u.hp >= u.maxHp * 0.7) this.mending.delete(u), this.move(u, this.fresh);
      else if (t - m.t >= 20) {
        if (u.hp > m.hp + 1) (m.hp = u.hp), (m.t = t);
        else this.mending.delete(u), this.noMend.add(u), this.move(u, this.fresh);
      }
    }
  }

  private runGuard(hall: Building, threat: ReturnType<Army['threat']>) {
    const gr = this.guard;
    this.mended();
    if (threat && this.defend(gr, threat.at)) return;
    // the post: in front of the hall, toward the foe
    const e = this.ai.enemyBase();
    const dx = e.x - hall.cx,
      dz = e.z - hall.cz,
      d = dhypot(dx, dz) || 1;
    const post = { x: hall.cx + (dx / d) * 10 * TILE * 0.6, z: hall.cz + (dz / d) * 10 * TILE * 0.6 };
    gr.job = 'hold';
    for (const u of gr.units) if (u.order.type === 'idle' && dhypot(u.pos.x - post.x, u.pos.z - post.z) > 6 * TILE) u.command({ type: 'attackMove', x: post.x + (srand() - 0.5) * 6, z: post.z + (srand() - 0.5) * 6 });
  }

  // ---------------------------------------------------------------------------
  // The field army

  private runArmy(hall: Building, rally: Pt, threat: ReturnType<Army['threat']>) {
    const gr = this.army,
      g = this.g;
    // a push whose last soldier fell is over: the recruits gathered meanwhile are the army now (it stood "pushing"
    // with nobody in it, and 75 Rimeswarm recruits idled at home while their tower was razed)
    if (gr.job === 'push' && !gr.units.length) {
      for (const u of [...this.fresh.units]) this.move(u, gr);
      this.regroup(gr, rally, 0);
    }
    if (!gr.units.length) return;
    const mine = this.strength(gr.units);
    // a foe's Wonder standing is the war: everything goes at it (home comes first only while there's time)
    const wonder = this.wonder();
    if (wonder && !(threat?.seat && wonder.left > 150)) return this.razeWonder(gr, wonder.b, rally);
    // home first: a threat the guard can't hold, or any threat while the army isn't away pushing
    if (threat && (gr.job !== 'push' || (threat.seat && threat.strength > this.strength(this.guard.units) * 1.2))) {
      // a seat beset by more than the guard can hold, and by a quarter of the army or more, calls the whole army home
      // however far (at Normal only those within 40 tiles came: 63 Rimeswarm stood regrouping 80 tiles off while the
      // Company's 12,000 razed their hall). Easy keeps its short reach; two riders don't recall a push.
      const recall = this.ai.diff !== 'easy' && threat.seat && threat.strength > this.strength(this.guard.units) * 1.2 && threat.strength > mine * 0.25;
      if (threat.strength > this.strength(this.guard.units) * 0.8 || gr.job !== 'push') if (this.defend(gr, threat.at, recall)) return;
    }
    if (gr.job === 'defend') this.regroup(gr, rally, 0);
    // workers stand idle waiting on a site with monsters on it: a squad goes now, push or no push
    const vein0 = this.ai.econ.guarded;
    if (vein0 && this.ai.econ.spareHands && !this.tasks.some((t) => t.target === vein0)) this.newTask(rally, { b: vein0, need: guardNeed(g, vein0), kind: 'guarded' });
    if (gr.job === 'push') {
      // a push that's bleeding, or losing where it stands, comes home to mend and gather
      if (this.wonderPush) {
        // (the Wonder fell, or its side went down: back to the war as it was)
        this.wonderPush = false;
        this.pushWhy = 'wonder';
        this.regroup(gr, rally, 0);
        return;
      }
      const why = this.losing(gr) ? 'losing' : mine < this.pushStrength * 0.35 && g.time < ALL_IN ? 'bled' : this.ai.plan.recall() && !this.winning(gr) && g.time < ALL_IN ? 'recall' : this.bleeding(hall) && !this.winning(gr) ? 'stones' : '';
      if (why) {
        this.pushWhy = why;
        if (why === 'losing') this.ai.trace?.('retreat', { t: r2(g.time), team: this.p.team, odds: this.odds(gr), ours: Math.round(this.reading(gr).ours), theirs: Math.round(this.reading(gr).theirs) });
        this.regroup(gr, rally, 30, true);
        return;
      }
      // its soldiers still near a raid at home turn on it, then walk on (they stood by while the works burned)
      if (threat)
        for (const u of gr.units)
          if (!u.target && u.order.type !== 'attack' && dhypot(u.pos.x - threat.at.x, u.pos.z - threat.at.z) < 20 * TILE && !(u.order.type === 'attackMove' && u.order.x === threat.at.x && u.order.z === threat.at.z))
            u.command({ type: 'attackMove', x: threat.at.x, z: threat.at.z });
      this.pressPush(gr);
      this.reinforce(gr, rally, threat);
      return;
    }
    this.reinforce(gr, rally, threat);
    if (g.time < gr.until) return;
    // the next vein has monsters on it: clearing it is the best thing an early army can do
    const vein = this.ai.econ.guarded;
    if (vein && !this.tasks.some((t) => t.target === vein) && this.newTask(rally, { b: vein, need: guardNeed(g, vein), kind: 'guarded' })) return;
    // a Rockfall that shortens the way to the foe, with no foe seen near it: a squad chips at it whenever the army is
    // home, ready to push or not (a push breaks it only on its way out, and seldom stands at the heap long enough)
    const heap = this.tasks.some((t) => t.kind === 'rocks') ? null : this.heapToBreak(gr.units.length - 2);
    if (heap && !this.foesNear(heap.b)) this.newTask(rally, { b: heap.b, need: heap.squad.length, kind: 'rocks', squad: heap.squad });
    // ready to go: strong enough for the hour, or near full supply with nothing to wait for
    const share = this.ai.plan.pushShare();
    const theirs = this.foeStrength();
    // a long wait at the rally lowers the bar: a good player doesn't stand still for five minutes
    const waited = gr.job === 'regroup' || gr.job === 'hold' ? Math.min(0.35, (g.time - gr.since) / 600) : 0;
    const floor = this.ai.econ.starved ? 0 : this.ai.plan.pushFloor + 400 * Math.min(6, this.pushes);
    const late = g.time > ALL_IN;
    // an ally already pushing the same foe: go with it, counting both armies
    const ally = this.allyPushing();
    const ready =
      gr.units.length >= 3 &&
      ((share < Infinity && mine + ally >= share * (1 - waited) * theirs + (ally ? floor / 2 : floor)) || this.p.foodUsed >= 190 || (late && mine >= theirs * 0.5) || (this.ai.econ.starved && gr.units.length >= 2));
    if (ready) {
      // it sets out together: gathered at its post first (half a minute at most), or a push leaves half itself behind
      const post = gr.at ?? rally;
      let near = 0;
      for (const u of gr.units) if (dhypot(u.pos.x - post.x, u.pos.z - post.z) < 10 * TILE) near++;
      if (near >= gr.units.length * 0.8 || (this.muster >= 0 && g.time >= this.muster)) {
        this.muster = -1;
        // (stragglers still on their way come on behind, with the next recruits; unless most are, when all go)
        if (near >= gr.units.length * 0.5)
          for (const u of gr.units.filter((u) => dhypot(u.pos.x - post.x, u.pos.z - post.z) >= 10 * TILE)) {
            this.move(u, this.fresh);
            u.command({ type: 'idle' });
          }
        return this.startPush(gr, this.strength(gr.units));
      }

      if (this.muster < 0) {
        this.muster = g.time + 45;
        this.send(gr.units.filter((u) => dhypot(u.pos.x - post.x, u.pos.z - post.z) >= 10 * TILE), post);
      }
      return;
    }
    this.muster = -1;
    // not strong enough yet: take something worth having on the way, else hold the front
    if (this.newTask(rally)) return;
    this.holdFront(gr, hall, rally);
  }

  /**
   * An army that isn't pushing holds ground forward of home, across the approach toward the foe, in formation:
   * map control, the first to meet a push, and close to whatever task comes up. The Thornwild hold their wood
   * and the Rimebound their rime's edge (the plan's rally); a people holding home (the Lionguard's night) the rally.
   */
  private holdFront(gr: Group, hall: Building, rally: Pt) {
    let post = rally;
    const stone = this.stone(hall);
    // (on the Tithefields the front is our Muster Stone, on our side of it: standing there takes it and holds it)
    if (stone) post = this.besideStone(stone, hall);
    else if (!this.ai.plan.holding()) {
      const e = this.ai.enemyBase();
      const dx = e.x - hall.cx,
        dz = e.z - hall.cz,
        d = dhypot(dx, dz) || 1;
      const r = Math.max(dhypot(rally.x - hall.cx, rally.z - hall.cz), Math.min(d * 0.3, 40 * TILE));
      post = { x: hall.cx + (dx / d) * r, z: hall.cz + (dz / d) * r };
    }
    if (gr.job !== 'hold' || !gr.at || dhypot(gr.at.x - post.x, gr.at.z - post.z) > 6 * TILE) {
      if (gr.job !== 'hold') gr.since = this.g.time;
      gr.job = 'hold';
      gr.at = post;
      this.g.issueMove(gr.units, post.x, post.z, 'attackMove');
    } else if (this.g.time >= this.lateT) {
      // stragglers (back from a task, a fight, the rally) take their places in the line
      const far = gr.units.filter((u) => u.order.type === 'idle' && dhypot(u.pos.x - post.x, u.pos.z - post.z) > 10 * TILE);
      if (far.length) {
        this.lateT = this.g.time + 6;
        this.g.issueMove(far, post.x, post.z, 'attackMove');
      }
    }
  }

  /** The strength of allied armies out pushing our foe right now (0: none). */
  private allyPushing() {
    const g = this.g,
      foe = this.ai.foeTeam();
    let s = 0;
    for (const a of g.ais) {
      if (a.army === this || !g.allied(a.player.team, this.p.team) || a.foeTeam() !== foe || !a.army.pushing()) continue;
      s += a.army.fieldStrength();
    }
    return s;
  }
  pushing() {
    return this.army.job === 'push';
  }
  /** The field army's strength, as `worth` counts it. */
  fieldStrength() {
    return this.strength(this.army.units);
  }

  /**
   * Recruits gather at the rally while the army is out (all join at once when it's home). Five or more walk out
   * together to a point 15 tiles behind the push's front, wait there for each other, and join it as one: five at a
   * time, sent straight at the target, they strung out and met the foe a few at a time.
   */
  private reinforce(army: Group, rally: Pt, threat: ReturnType<Army['threat']>) {
    const f = this.fresh,
      g = this.g;
    if (!f.units.length) {
      this.stage = null;
      return;
    }
    // (recruits already out on their way to a push don't turn back for a threat at home: the guard and the army see to it)
    if (threat && !this.stage && this.defend(f, threat.at)) return;
    f.job = 'regroup';

    const join = (at: Pt) => {

      const us = [...f.units];
      for (const u of us) this.move(u, army);
      this.send(us, at);
      this.stage = null;
    };
    if (army.job !== 'push') return join(army.at ?? rally);
    if (!this.stage) {
      if (f.units.length >= 5) {
        const front = this.front(army);
        const dx = rally.x - front.x,
          dz = rally.z - front.z,
          d = dhypot(dx, dz) || 1,
          back = Math.min(d, 15 * TILE);
        this.stage = { x: front.x + (dx / d) * back, z: front.z + (dz / d) * back };
        this.stageT = g.time;
        this.staged = f.units.length;
        this.send(f.units, this.stage);
      } else for (const u of f.units) if (u.order.type === 'idle' && dhypot(u.pos.x - rally.x, u.pos.z - rally.z) > 6 * TILE) u.command({ type: 'attackMove', x: rally.x + (srand() - 0.5) * 6, z: rally.z + (srand() - 0.5) * 6 });
      return;
    }
    // (the point keeps 15 tiles behind the front as it moves on)
    const front = this.front(army),
      dx = rally.x - front.x,
      dz = rally.z - front.z,
      d = dhypot(dx, dz) || 1,
      back = Math.min(d, 15 * TILE),
      to = { x: front.x + (dx / d) * back, z: front.z + (dz / d) * back };
    if (dhypot(to.x - this.stage.x, to.z - this.stage.z) > 15 * TILE) {
      this.stage = to;
      this.send(f.units, to);
      return;
    }
    const at = this.stage;
    let there = 0;

    for (const u of f.units) if (dhypot(u.pos.x - at.x, u.pos.z - at.z) < 8 * TILE) there++;
    // (gathered: most of those sent out; recruits trained since catch up with the push)
    if (there >= Math.min(this.staged, f.units.length) * 0.8 || g.time - this.stageT > 90) return join(army.at ?? this.front(army));
    if (g.time >= this.lateT) {
      const late = f.units.filter((u) => u.order.type === 'idle' && dhypot(u.pos.x - at.x, u.pos.z - at.z) > 6 * TILE);
      if (late.length) this.send(late, at);
    }
  }


  /**
   * A foe's Wonder whose clock runs (announced to every side, so no secret): the soonest to win, with its time
   * left; else one still rising, with no clock yet. Easy only wakes to a standing one, in its last two minutes.
   */
  private wonder(): { b: Building; left: number } | null {
    const g = this.g;
    for (const c of wonderClocks(g)) {
      if (g.allied(c.team, this.p.team) || g.players[c.team].defeated) continue;
      if (this.ai.diff === 'easy' && c.left > 120) continue;
      const b = g.players[c.team].buildings.find((x) => !x.dead && x.built && x.key === 'wonder');
      if (b && this.walkable(b)) return { b, left: c.left };
    }
    // one still rising (laid out, announced to every side) is cheaper to raze before its clock starts
    if (this.ai.diff === 'easy') return null;
    for (const t of g.foes(this.p.team))
      for (const b of g.players[t].buildings)
        if (!b.dead && !b.built && b.key === 'wonder' && this.walkable(b)) return { b, left: Infinity };
    return null;
  }

  /** Everything at the Wonder: the army, the guard, recruits, squads out on tasks; no falling back from it. */
  private razeWonder(gr: Group, w: Building, rally: Pt) {
    const g = this.g;
    if (!this.wonderPush || gr.target !== w) {
      this.wonderPush = true;
      count(g, this.p.team, USE.wonder);
      for (const t of [...this.tasks]) for (const u of [...t.units]) this.move(u, gr);
      this.tasks = [];
      for (const u of [...this.fresh.units]) this.move(u, gr);
      // the guard too: a Wonder standing is the war, and home can be rebuilt
      for (const u of [...this.guard.units]) this.move(u, gr);
      gr.job = 'push';
      gr.target = w;
      gr.at = { x: w.cx, z: w.cz };
      gr.since = gr.until = g.time;
      this.pushStrength = this.strength(gr.units);
      this.g.issueMove(gr.units, w.cx, w.cz, 'attackMove');
    }
    for (const u of this.fresh.units) this.move(u, gr);
    // (never the four-minute retarget: the Wonder is the target until it falls)
    gr.until = g.time;
    this.pressPush(gr);
    // siege and sappers go for the Wonder itself, not the towers round it
    for (const u of gr.units) if ((u.def.explodes || (u.def.range >= 6 && u.def.basic >= 20)) && u.order.type !== 'attack') u.command({ type: 'attack', target: w });
    // (nor a lair met on the road: whoever stops to shoot one goes on to the Wonder)
    for (const u of gr.units) if (u.order.type === 'attackMove' && u.target && u.target.team === NEUTRAL && !(u.target instanceof Unit)) u.command({ type: 'attack', target: w });
    void rally;
  }
  /** The army is out at a foe's Wonder. */
  private wonderPush = false;

  private startPush(gr: Group, mine: number) {
    gr.job = 'push';
    this.midT = -1;
    this.stalled = false;

    gr.since = this.g.time;
    // (during a push, `until` is when it last chose its target)
    gr.until = this.g.time;
    gr.target = this.rocksFirst(gr.units) ?? this.pushTarget(gr);
    this.pushStrength = mine;
    this.pushes++;
    const at = gr.target ? { x: gr.target.cx, z: gr.target.cz } : this.ai.enemyBase();
    gr.at = at;
    const burst = (u: Unit) => !!u.def.explodes && !!gr.target && this.g.canHit(u, gr.target);
    const sappers = gr.units.filter(burst);
    const rest = gr.units.filter((u) => !burst(u));
    const way = gr.target && rest.length ? this.doorFor(this.centre(rest), gr.target) : null;
    const door = way?.arch;
    this.pushDoor = !!door;
    if (way) this.pushDoorT = this.g.time + 30 + (1.5 * way.walk) / Math.max(0.5, Math.min(...rest.map((u) => u.def.speed)));
    this.pushThru.clear();
    this.pushLeg = new Set(door ? rest : []);
    this.g.issueMove(rest, door?.cx ?? at.x, door?.cz ?? at.z, 'attackMove');
    for (const s of sappers) if (gr.target) s.command({ type: 'attack', target: gr.target });
  }

  /**
   * A Rockfall that shortens the walk to the foe (rockfalls.ts): a push breaks it on the way out, and every push
   * after goes the short way. Only an army that breaks it within 45 s: three soldiers at minute 3 stood at the
   * heap for minutes. (A push sets out only with home safe, so nobody breaks a wall while losing at home.)
   */
  private rocksFirst(us: Unit[]): Building | null {
    const hall = this.ai.hall(),
      foe = this.ai.foeTeam();
    if (!hall || foe === null || this.ai.diff === 'easy') return null;
    const heap = rocksToBreak(this.g, this.p.team, hall, foe);
    if (!heap) return null;
    // (rollDamage's mean against the heap's armour)
    let rate = 0;
    for (const u of us) rate += Math.max(1, (Math.max(u.def.basic - heap.def.armor, 0) + u.def.piercing) * COUNTER[u.def.damageKind].fortified * 0.75) / Math.max(0.5, u.def.cooldown);
    return rate * 45 >= heap.hp ? heap : null;
  }

  /** The building a push goes for: an exposed outlying works when the foe is strong, the heart of the base when not. */
  private walk = new Map<Building, boolean>();
  private walkT = 0;
  /** Can a soldier walk from home to this building? (A path search, remembered for a minute.) */
  private walkable(b: Building) {
    const g = this.g,
      hall = this.ai.hall();
    if (!hall) return true;
    if (g.time - this.walkT > 60) {
      this.walk.clear();
      this.walkT = g.time;
    }
    let r = this.walk.get(b);
    if (r === undefined) this.walk.set(b, (r = g.map.landReachable(Math.floor(hall.cx / TILE), Math.floor(hall.cz / TILE), b.tx, b.tz, b.size)));
    return r;
  }

  private pushTarget(gr: Group): Building | null {
    const foe = this.ai.foeTeam();
    if (foe === null) return null;
    // (only what the army can walk to: a building across water stood a push still for minutes)
    const known = this.ai.intel.buildingsOf(foe).filter((b) => !this.ai.intel.razed(b) && this.walkable(b));
    if (!known.length) return null;
    const c = this.centre(gr.units);
    const seat = known.find((b) => isSeat(b.key));
    const strong = this.strength(gr.units) > this.foeStrength() * 1.3;
    if (seat && !strong) {
      const out = known.filter((b) => (b.key === 'mineworks' || b.key === 'leywell') && b.distTo(seat.cx, seat.cz) > 30 * TILE);
      const o = nearest(out, c);
      if (o) return o;
    }
    const core = seat ? known.filter((b) => b.distTo(seat.cx, seat.cz) < 25 * TILE) : known;
    // economy and the seat end wars; the nearest of them first, so the army isn't strung out
    const econ = core.filter((b) => b.key === 'farm' || b.key === 'mineworks' || b.key === 'leywell' || isSeat(b.key) || !!b.def.trains?.length);
    return nearest(econ.length ? econ : core, c) ?? nearest(known, c);
  }

  /**
   * Siege leads into a defended line: each siege engine (and sapper) in a push goes for the known foe tower nearest
   * the front, so the towers fall first while the line fights whatever defends them. A tower line the line itself
   * can't break (a Spillgate, a Storm Totem, a gate's towers) is what stalled long wars.
   */
  private siegeLeads(gr: Group) {
    const foe = this.ai.foeTeam();
    if (foe === null) return;
    const c = this.centre(gr.units);
    let towers: Building[] | null = null;
    for (const u of gr.units) {
      const siege = u.def.explodes || (u.def.range >= 6 && u.def.basic >= 20);
      if (!siege || u.order.type === 'attack') continue;
      towers ??= this.ai.intel.buildingsOf(foe).filter((b) => !this.ai.intel.razed(b) && !!b.def.weapon && b.distTo(c.x, c.z) < 12 * TILE);

      const t = nearest(towers, u.pos as Pt);
      if (t) u.command({ type: 'attack', target: t });
    }
  }

  /** Keep the push moving: a fallen target gives way to the next, and idle soldiers rejoin it. */
  private pressPush(gr: Group) {
    // a target still standing after four minutes is stuck behind something: pick the nearest one again
    const intel = this.ai.intel;
    if (gr.target && !intel.razed(gr.target) && this.g.time - gr.until > 240) gr.target = null;
    // a target whose side is no longer a foe (beaten, yielded) isn't one: on to the next foe at once
    if (gr.target && gr.target.key !== 'rocks' && !this.g.foes(this.p.team).includes(gr.target.team as Team)) gr.target = null;
    if (!gr.target || intel.razed(gr.target)) {
      this.pushDoor = false;
      gr.until = this.g.time;
      gr.target = this.pushTarget(gr);
      let at = gr.target ? { x: gr.target.cx, z: gr.target.cz } : this.ai.enemyBase();
      // nothing known to strike (a camp that packed up and ran, a foe gone to ground): search, site by site from where
      // the army stands, and see each one out. The search reckoned from home moved on whenever any eye fell on its
      // site, and an army of 138 turned about across the map every few seconds, jamming itself both ways in a choke.
      if (!gr.target && gr.at) {
        const c = this.centre(gr.units);
        if (dhypot(c.x - gr.at.x, c.z - gr.at.z) < 12 * TILE || this.g.time - this.huntT > 60) {
          at = this.ai.intel.searchPoint(c.x, c.z) ?? at;
          this.huntT = this.g.time;
        } else at = gr.at;
      }
      if (gr.at && dhypot(at.x - gr.at.x, at.z - gr.at.z) < 2 && this.g.time < this.lateT) return;
      this.lateT = this.g.time + 6;
      gr.at = at;
      const idle = gr.units.filter((u) => u.order.type === 'idle' || u.order.type === 'attackMove');
      this.send(idle, at);
      return;
    }
    if (this.pushDoor && this.doorLeg(gr)) return;
    // soldiers standing at the target strike it; stragglers are sent on together, every few seconds at most
    // (a group move plans a flow field, the dearest thing the AI asks of the engine)
    const at = gr.at!;
    // the column keeps together: a soldier well ahead of its middle, not fighting, waits for it to close up (columns
    // 100 tiles long met the foe a few at a time). Not near the target: there, everyone fights.
    const far = (u: Unit) => dhypot(u.pos.x - at.x, u.pos.z - at.z);
    const ds = gr.units.map(far).sort((a, b) => a - b);
    const mid = ds[ds.length >> 1];
    this.waiting.clear();
    // (not while its front is in a fight: then the column closes up by fighting)
    const f = this.front(gr);
    const contact = this.local(f.x, f.z).theirs > 0;
    // (every 10 s: has the middle gained 4 tiles? if not, a choke or a fight holds it, and the leaders blocked the road)
    if (this.g.time - this.midT >= 10) {
      this.stalled = this.midT >= 0 && this.midD - mid < 4 * TILE;
      this.midD = mid;
      this.midT = this.g.time;
    }
    for (const u of contact || this.stalled ? [] : gr.units) {

      const d = far(u);
      if (d < 20 * TILE || mid - d < 6 * TILE || u.target || this.g.time - u.lastHitTime < 3) continue;
      if (u.order.type === 'attackMove' && mid - d > 14 * TILE) u.command({ type: 'idle' });
      if (u.order.type === 'idle') this.waiting.add(u);
    }
    let late: Unit[] | null = null;
    for (const u of gr.units) {
      if (u.order.type !== 'idle' || this.waiting.has(u)) continue;
      // (one it can't strike, a village, it takes by standing there; while its defenders stand near, it's an
      // attack-move: an attack on the building walked past them)
      if (gr.target.distTo(u.pos.x, u.pos.z) < 10 * TILE) {
        if (!this.g.canHit(u, gr.target)) continue;
        if (this.g.findTarget(u, u.seeing * TILE, u.def.hitsAir, u.def.hitsGround) instanceof Unit) u.command({ type: 'attackMove', x: gr.target.cx, z: gr.target.cz });
        else u.command({ type: 'attack', target: gr.target });
      } else (late ??= []).push(u);
    }
    if (late && this.g.time >= this.lateT) {
      this.lateT = this.g.time + 6;
      this.send(late, at);
    }
    this.siegeLeads(gr);
    // wounded soldiers step back to mend (Hard): they're worth more alive (runGuard sends them out again)
    if (this.ai.level.wounded) {
      const hall = this.ai.hall();
      for (const u of [...gr.units])
        if (hall && !u.def.hero && u.hp < u.maxHp * 0.25 && u.target && !this.noMend.has(u)) {
          this.move(u, this.guard);
          this.mending.set(u, { hp: u.hp, t: this.g.time });
          u.command({ type: 'move', x: hall.cx, z: hall.cz + hall.size * TILE });
        }
    }
  }

  // ---------------------------------------------------------------------------
  // Tasks: squads for objectives

  private newTask(rally: Pt, want?: TaskPick): boolean {
    const most = this.ai.diff === 'easy' ? 1 : 2;
    if (this.tasks.length >= most) return false;
    const pick = want ?? this.pickTask(rally);
    if (!pick) return false;
    const gr = this.army;
    // clearing the next vein is worth taking the guard along
    const from = want && !this.threatNow ? [...gr.units, ...this.guard.units] : gr.units;
    let sq = pick.squad ?? from
      .filter((u) => u.domain === 'land' && u.def.basic + u.def.piercing > 0 && !u.def.explodes)
      .sort((a, b) => pick.b.distTo(a.pos.x, a.pos.z) - pick.b.distTo(b.pos.x, b.pos.z))
      .slice(0, pick.kind === 'guarded' || pick.kind === 'altar' ? undefined : pick.need);
    if (pick.kind === 'guarded' || pick.kind === 'altar') {
      // a pack is cleared by strength, not heads: the heads it needs, and more of the nearest while there are any,
      // until they're half as strong again as the whole pack (by heads alone, squads of eight and ten came back three
      // from a pack of golems; waiting for the strength left the Tithefields' lair veins unworked, idle hands at home)
      const pack = 1.5 * packWorth(this.g, pick.b);
      let s = 0,
        n = 0;
      while (n < sq.length && (n < pick.need || s < pack)) s += Army.worth(sq[n++]);
      sq = sq.slice(0, n);
      if (sq.length > pick.need) pick.need = sq.length;
    }
    // a squad leaves two behind at the rally, unless it's the whole job of the army now
    if (sq.length < pick.need || (from.length - sq.length < 2 && !want)) return false;
    const slow = Math.min(...sq.map((u) => u.def.speed));
    const walk = pick.b.distTo(this.centre(sq).x, this.centre(sq).z) / Math.max(0.5, slow);
    const t: Task = { ...group('take'), need: pick.need, kind: pick.kind, limit: (pick.kind === 'rocks' ? 360 : pick.kind === 'altar' ? 90 + ALTAR.hold : 90) + walk * 1.5, target: pick.b, at: { x: pick.b.cx, z: pick.b.cz + pick.b.size * TILE * 0.5 + 2 } };
    t.since = this.g.time;
    for (const u of sq) this.move(u, t);
    this.tasks.push(t);
    if (pick.kind === 'lair' || pick.kind === 'rocks') for (const u of sq) u.command({ type: 'attack', target: pick.b });
    else this.g.issueMove(sq, t.at!.x, t.at!.z, 'attackMove');
    if (pick.kind === 'escort') this.escortAt = null;
    return true;
  }

  private hirePosts: Building[] | null = null;
  /**
   * The Hireling Posts (Hirelings.ts): a soldier of ours beside one, the wait over and 500 gold to spare above the
   * reserve, hires a troll and two wargs on its way. No squad goes there for it: sending one, and holding the gold
   * while it walked, cost 22 Elo on Hollowcrown (the Company and the Council lost the most).
   */
  private hireOnTheWay() {
    const g = this.g,
      p = this.p;
    if (!g.map.posts.length || g.time < hireAgainAt(g, p.team) || p.gold - this.ai.econ.reserve.gold < HIRE.cost.gold) return;
    this.hirePosts ??= g.entities.filter((e): e is Building => e instanceof Building && e.key === 'post');
    for (const b of this.hirePosts) if (!b.dead && !hireRefusal(g, p.team, b)) return void hire(g, p.team, b.id);
  }

  private objList: Building[] = [];
  private objT = -1e9;
  /** Places worth a squad that the army can walk to (villages, ruins, veins, stones, lairs, altars, wallows), found every 15 s. */
  private objectives(hall: Building) {
    const g = this.g;
    if (g.time - this.objT < 15) return this.objList;
    this.objT = g.time;
    this.objList = [];
    for (const e of g.entities) {
      if (!(e instanceof Building) || e.dead) continue;
      if (e.key !== 'village' && !e.def.capturable && e.key !== 'goldmine' && e.key !== 'leystone' && e.key !== 'lair' && e.key !== 'altar' && e.key !== 'wallow') continue;
      if (e.key === 'goldmine' && e.gold <= 0) continue;
      if (g.map.landReachable(Math.floor(hall.cx / TILE), Math.floor(hall.cz / TILE), e.tx, e.tz, e.size)) this.objList.push(e);
    }
    return this.objList;
  }

  /** The nearest objective the army can spare a squad for. */
  private pickTask(rally: Pt): TaskPick | null {
    const g = this.g,
      p = this.p;
    const spare = this.army.units.length - 2;
    const hall = this.ai.hall();
    if (!hall || spare < 2) return null;
    const taken = new Set(this.tasks.map((t) => t.target));
    const wild = p.faction === 'wild';
    if (this.escortAt && !this.escortAt.dead && !taken.has(this.escortAt) && spare >= 3) return { b: this.escortAt, need: Math.min(spare, 4), kind: 'escort' };
    let best: TaskPick | null = null,
      bd = Infinity;
    const lairBand = p.faction === 'coin' ? 6 : 12;
    for (const e of this.objectives(hall)) {
      if (e.dead || taken.has(e)) continue;
      let kind: Task['kind'] | null = null,
        need = 0;
      if (e.key === 'village' && !g.allied(e.team, p.team) && !(wild && e.team === NEUTRAL)) {
        kind = 'village';
        need = 3 + monstersNear(g, e.cx, e.cz, 18) * 2 + this.foesNear(e);
      } else if (e.def.capturable && e.key !== 'village' && !g.allied(e.team, p.team)) {
        kind = 'ruin';
        need = 3 + this.foesNear(e);
      } else if (((e.key === 'goldmine' && e.gold > 0) || e.key === 'leystone' || e.key === 'wallow') && e.team === NEUTRAL) {
        // (a Boar Wallow's boars pay their killer: Wallows.ts)
        const m = monstersNear(g, e.cx, e.cz, 18);
        if (!m) continue;
        kind = 'guarded';
        need = guardNeed(g, e);
      } else if (e.key === 'lair') {
        kind = 'lair';
        need = lairBand;
      } else if (e.key === 'altar') {
        // (a minute stood by any altars, alone, earns the Favour once a game: neutralsAI.ts calls it; one squad at it)
        if (favourOf(g, p.team).state !== null || this.tasks.some((t) => t.kind === 'altar')) continue;
        kind = 'altar';
        // (sized like a guarded vein's, by the pack's strength: the Ring's lairs keep the way to some, and squads of
        // three died to their trolls on the walk, again and again)
        need = Math.max(3, guardNeed(g, e)) + this.foesNear(e);
      }
      if (!kind || need > spare) continue;
      const d = e.distTo(rally.x, rally.z) + (kind === 'lair' && p.faction === 'coin' ? -40 * TILE : 0);
      if (d > 110 * TILE || d >= bd) continue;
      bd = d;
      best = { b: e, need, kind };
    }
    return best;
  }

  /**
   * The heap rocksToBreak names, and three of the army's hardest hitters against it to chip at it while the army
   * holds (none on Easy). A heap sits in a slot of rock that one or two reach at a time whatever the squad (four
   * archers, one striking): a long job for a few, not a short one for many. What they break stays broken.
   */
  /** Foe soldiers seen near `b` in the last minute and a half. */
  private foesNear(b: Building) {
    let n = 0;
    for (const t of this.g.foes(this.p.team)) for (const r of this.ai.intel.armyOf(t)) if (b.distTo(r.x, r.z) < 16 * TILE) n++;
    return n;
  }

  private heapToBreak(spare: number): { b: Building; squad: Unit[] } | null {
    const hall = this.ai.hall(),
      foe = this.ai.foeTeam();
    if (!hall || foe === null || this.ai.diff === 'easy' || spare < 3) return null;
    const b = rocksToBreak(this.g, this.p.team, hall, foe);
    if (!b) return null;
    // (rollDamage's mean against the heap's armour)
    const rate = (u: Unit) => Math.max(1, (Math.max(u.def.basic - b.def.armor, 0) + u.def.piercing) * COUNTER[u.def.damageKind].fortified * 0.75) / Math.max(0.5, u.def.cooldown);
    const squad = this.army.units
      .filter((u) => u.domain === 'land' && u.def.basic + u.def.piercing > 0 && !u.def.explodes)
      .sort((x, y) => rate(y) - rate(x) || x.id - y.id)
      .slice(0, 3);
    return squad.length === 3 ? { b, squad } : null;
  }

  private runTasks(rally: Pt) {
    const g = this.g,
      p = this.p;
    for (const t of [...this.tasks]) {
      const b = t.target!;
      const done =
        b.dead ||
        (t.kind === 'village' || t.kind === 'ruin'
          ? g.allied(b.team, p.team) || (t.kind === 'village' && p.faction === 'wild' && b.team === NEUTRAL)
          : t.kind === 'guarded'
            ? monstersNear(g, b.cx, b.cz, 18) === 0
            : t.kind === 'escort'
              ? g.time - t.since > 90
              : t.kind === 'altar'
                ? favourOf(g, p.team).state !== null
                : false);
      if (done || g.time - t.since > t.limit || this.losing(t)) {
        // back to the army, wherever it is
        this.rejoin([...t.units], this.army.at ?? rally);
        this.tasks.splice(this.tasks.indexOf(t), 1);
        continue;
      }
      // (a guarded site's squad there turns on the monsters still keeping it: two wargs standing 7 tiles off, past its
      // sight, held one forever, the Empire's last vein unclaimed and nine of its hands idle the last eight minutes)
      const keeper = t.kind === 'guarded' ? nearestMonster(g, b.cx, b.cz, 18) : null;
      for (const u of t.units)
        if (u.order.type === 'idle') {
          if (t.kind === 'lair' || t.kind === 'rocks') u.command({ type: 'attack', target: b });
          // (an altar counts only those within its reach)
          else if (b.distTo(u.pos.x, u.pos.z) > (t.kind === 'altar' ? ALTAR.reach - 1 : 8) * TILE) u.command({ type: 'attackMove', x: t.at!.x + (srand() - 0.5) * 6, z: t.at!.z + (srand() - 0.5) * 6 });
          else if (keeper) u.command({ type: 'attack', target: keeper });
        }
    }
  }

  // ---------------------------------------------------------------------------
  // Raids and scouting

  private runRaid(rally: Pt, threat: ReturnType<Army['threat']>) {
    const gr = this.raid,
      g = this.g;
    const most = this.ai.plan.raiders * this.ai.level.raids;
    if (gr.units.length) {
      const hurt = gr.units.some((u) => u.hp < u.maxHp * 0.45);
      if (!gr.target || gr.target.dead || hurt || this.losing(gr) || g.time - gr.since > 90 || (threat?.seat ?? false)) {
        this.rejoin([...gr.units], rally);
        gr.target = null;
        this.raidT = g.time + 45;
        return;
      }
      if (this.raidDoor) return this.raidThrough(gr);
      for (const u of gr.units) if (u.order.type === 'idle') u.command({ type: 'attack', target: gr.target });
      return;
    }
    if (!most || g.time < this.raidT || !this.ai.plan.raidNow() || this.army.job === 'defend') return;
    const quick = this.army.units.filter((u) => u.def.speed >= 2.2 && u.domain === 'land' && !u.def.hero && u.def.basic + u.def.piercing > 0 && u.hp > u.maxHp * 0.8);
    if (quick.length < 3) return;
    const foe = this.ai.foeTeam();
    if (foe === null) return;
    const known = this.ai.intel.buildingsOf(foe);
    const c = this.centre(quick);
    // exposed works far from towers, the nearest first, but a works with plenty of gold left counts as nearer
    let prey: Building | null = null,
      best = Infinity;
    for (const b of known) {
      if (b.dead || !(b.key === 'mineworks' || b.key === 'leywell' || b.key === 'farm')) continue;
      if (known.some((t) => !t.dead && (!!t.def.weapon || isSeat(t.key)) && t.distTo(b.cx, b.cz) < 13 * TILE)) continue;
      const score = b.distTo(c.x, c.z) - (b.key === 'mineworks' ? Math.min(40 * TILE, b.gold / 300) : 0);
      if (score < best) {
        best = score;
        prey = b;
      }
    }
    if (!prey) {
      this.raidT = g.time + 30;
      return;
    }
    const band = quick.slice(0, Math.min(most, quick.length));
    const door = this.doorFor(c, prey)?.arch;
    this.raidDoor = !!door;
    this.raidThru.clear();
    for (const u of band) {
      this.move(u, gr);
      if (door) u.command({ type: 'move', x: door.cx, z: door.cz });
      else u.command({ type: 'attack', target: prey });
    }
    gr.job = 'raid';
    gr.target = prey;
    gr.since = g.time;
  }

  /**
   * The arch nearer home when the Fold Doors (src/core/Doors.ts) make the walk from `from` to `to` a fifth shorter
   * (paths, not the crow's line: the Vale's lanes bend), else null. On the Vale a push from home comes out of the
   * twin about 200 tiles from the foe's hall by the doors, against some 300 overland.
   */
  private doorFor(from: Pt, to: Building): { arch: Building; walk: number } | null {
    const g = this.g,
      hall = this.ai.hall();
    if (g.map.doors.length < 2 || !hall) return null;
    this.arches ??= g.entities.filter((e): e is Building => e instanceof Building && e.key === 'door').sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz));
    const [near, far] = this.arches;
    if (!near || !far) return null;
    const walk = this.walkLen(from, near.cx, near.cz);
    return walk + this.walkLen({ x: far.cx, z: far.cz }, to.cx, to.cz) < this.walkLen(from, to.cx, to.cz) * 0.8 ? { arch: near, walk } : null;
  }
  /** How far a soldier walks from `a` to (x, z): the land path's length. */
  private walkLen(a: Pt, x: number, z: number) {
    const path = this.g.pathfinder('land').find(a.x, a.z, x, z);
    let d = 0,
      px = a.x,
      pz = a.z;
    for (const q of path) {
      d += dhypot(q.x - px, q.z - pz);
      px = q.x;
      pz = q.z;
    }
    return d;
  }

  /** A raid going by the Fold Doors: to the arch, stand there till it folds, and from the twin on to the prey. */
  private raidThrough(gr: Group) {
    const [near, far] = this.arches!;
    for (const u of gr.units) {
      if (!this.raidThru.has(u) && far.distTo(u.pos.x, u.pos.z) <= (DOOR.reach + 1) * TILE) this.raidThru.add(u);
      if (u.order.type !== 'idle') continue;
      if (this.raidThru.has(u)) u.command({ type: 'attack', target: gr.target! });
      // (standing at the arch is how one goes through: leave it be)
      else if (near.distTo(u.pos.x, u.pos.z) > DOOR.reach * TILE) u.command({ type: 'move', x: near.cx, z: near.cz });
    }
  }

  /**
   * A push going by the Fold Doors: the column walks to the arch and stands there till each folds through; those
   * out of the twin gather six tiles past it, toward the target. True while that lasts: until all who set out are
   * through, or the walk there has taken half again its time (the rest then walk), when the push goes on from the far
   * side as any push does.
   */
  private doorLeg(gr: Group): boolean {
    const g = this.g,
      [near, far] = this.arches!,
      t = gr.target!;
    const dx = t.cx - far.cx,
      dz = t.cz - far.cz,
      d = dhypot(dx, dz) || 1;
    const out = { x: far.cx + (dx / d) * 6 * TILE, z: far.cz + (dz / d) * 6 * TILE };
    let left = 0;
    const go: Unit[] = [];
    for (const u of gr.units) {
      if (!this.pushThru.has(u) && far.distTo(u.pos.x, u.pos.z) <= (DOOR.reach + 1) * TILE) {
        this.pushThru.add(u);
        u.command({ type: 'attackMove', x: out.x, z: out.z });
      }
      if (this.pushThru.has(u)) continue;
      if (this.pushLeg.has(u)) left++;
      const at = near.distTo(u.pos.x, u.pos.z) <= DOOR.reach * TILE;
      // standing at the arch is how one goes through (one walking on into the arch, its goal, never stood still)
      if (at && u.order.type !== 'idle' && !u.target) u.command({ type: 'idle' });
      else if (!at && u.order.type === 'idle') go.push(u);
    }
    if (!left || g.time > this.pushDoorT) {
      this.pushDoor = false;
      this.pushThru.clear();
      this.pushLeg.clear();
      return false;
    }
    if (go.length && g.time >= this.lateT) {
      this.lateT = g.time + 6;
      g.issueMove(go, near.cx, near.cz, 'attackMove');
    }
    return true;
  }

  /**
   * A Watching Stone (the Winterfold, docs/MAP-HOMAGES.md §6): once the army is five strong, its cheapest soldier
   * stands at the stone nearer home for the sight over the gate (armies cross by the mere and the rocks, rarely by
   * the gates, so it's a lookout on the flank). It comes back when the foe is stronger there; beaten or killed,
   * the next goes out 90 s later.
   */
  private runKeeper(hall: Building) {
    const g = this.g,
      gr = this.keeper,
      sites = g.sites,
      shrines = sites.shrines;
    // a Watching Stone, or a Relic Shrine while its relic rests on it (a lifted one gives its holder nothing)
    const posts = [...(sites.stones?.stones ?? []), ...(shrines?.shrines.filter((b) => shrines.full(b)) ?? [])];
    const holder = (b: Building) => (b.key === 'shrine' ? shrines!.holder(b) : sites.stones!.holder(b));
    const u = gr.units[0];
    if (!u && gr.target) {
      // (killed at its post)
      gr.target = null;
      this.keeperT = g.time + 90;
    }
    if (u) {
      const b = gr.target!;
      const { ours, theirs } = this.local(b.cx, b.cz);
      if (!posts.includes(b)) {
        this.rejoin([u], this.army.at ?? this.centre(this.army.units));
        gr.target = null;
      } else if (theirs > ours) {
        this.rejoin([u], this.army.at ?? this.centre(this.army.units));
        gr.target = null;
        this.keeperT = g.time + 90;
      } else if (u.order.type === 'idle' && b.distTo(u.pos.x, u.pos.z) > 1.5 * TILE) u.command({ type: 'attackMove', x: b.cx, z: b.cz });
      return;
    }
    if (!posts.length || g.time < this.keeperT || this.army.job === 'defend' || this.army.units.length < 5 || this.ai.diff === 'easy') return;
    let b: Building | null = null;
    for (const s of posts) if (!b || s.distTo(hall.cx, hall.cz) < b.distTo(hall.cx, hall.cz)) b = s;
    const held = b && holder(b);
    if (!b || (held !== null && g.allied(held, this.p.team))) return;
    const cost = (x: Unit) => x.def.cost.gold + x.def.cost.oil;
    // (a cheap one: the Company's line is its squads, which its plan keeps, and a Ribauldequin is no lookout)
    const pick = this.army.units.filter((x) => x.domain === 'land' && !x.def.hero && !x.def.explodes && !x.hidden && cost(x) <= 450).sort((x, y) => cost(x) - cost(y) || b.distTo(x.pos.x, x.pos.z) - b.distTo(y.pos.x, y.pos.z))[0];
    if (!pick) return;
    this.move(pick, gr);
    gr.target = b;
    pick.command({ type: 'attackMove', x: b.cx, z: b.cz });
  }

  /**
   * The Muster Stone nearest home (the Tithefields, src/core/Muster.ts), from half a minute before the harvest brings
   * the Tithe Wall down: with four a side and three stones, the flanks take the end ones and the pockets the middle.
   */
  private stone(hall: Building): Building | null {
    if (!this.g.map.musters.length || this.g.time < MUSTER.from - 30) return null;
    let b: Building | null = null;
    for (const e of this.objectives(hall)) if (e.key === 'muster' && !e.dead && (!b || e.distTo(hall.cx, hall.cz) < b.distTo(hall.cx, hall.cz))) b = e;
    return b;
  }
  private besideStone(b: Building, hall: Building): Pt {
    const dx = hall.cx - b.cx,
      dz = hall.cz - b.cz,
      d = dhypot(dx, dz) || 1;
    return { x: b.cx + (dx / d) * 3 * TILE, z: b.cz + (dz / d) * 3 * TILE };
  }
  /** Our stone is the foe's (or no one's) and our alliance holds fewer than its foes: its Resolve bleeds. */
  private bleeding(hall: Building) {
    const b = this.stone(hall);
    return !!b && this.g.time >= MUSTER.from && !this.g.allied(b.team, this.p.team) && shortOfStones(this.g, this.g.alliance[this.p.team]);
  }

  /**
   * While our stone is ours and the army is away (a push, a task), two of its cheapest soldiers stand by it: a foe
   * takes a stone only with none of ours beside it, so two hold it against a raid until the army is back. Lost, they
   * rejoin, and the army comes for it (a push breaks off while our alliance bleeds; at home it holds there).
   */
  private runPost(hall: Building) {
    const gr = this.post,
      b = this.stone(hall);
    if (!b || !this.g.allied(b.team, this.p.team) || this.army.job === 'defend') {
      if (gr.units.length) this.rejoin([...gr.units], this.army.at ?? this.centre(this.army.units));
      return;
    }
    const at = this.besideStone(b, hall);
    const away = this.army.job === 'push' || dhypot((this.army.at ?? at).x - at.x, (this.army.at ?? at).z - at.z) > 12 * TILE;
    if (away && gr.units.length < 2 && this.army.units.length >= 6) {
      const cost = (x: Unit) => x.def.cost.gold + x.def.cost.oil;
      const pick = this.army.units.filter((x) => x.domain === 'land' && !x.def.hero && !x.def.explodes && !x.hidden && cost(x) <= 450).sort((x, y) => cost(x) - cost(y) || b.distTo(x.pos.x, x.pos.z) - b.distTo(y.pos.x, y.pos.z) || x.id - y.id)[0];
      if (pick) this.move(pick, gr);
    }
    for (const u of gr.units) if (u.order.type === 'idle' && dhypot(u.pos.x - at.x, u.pos.z - at.z) > 2 * TILE) u.command({ type: 'attackMove', x: at.x, z: at.z });
  }

  /**
   * Against a Gnash foe (and with no Gnash ally), the wild Bitterium field nearest home is burnt so their Hogvesters
   * can't strip it: the three soldiers soonest there hold its heart, while the army has six more and no foe is seen
   * by it. They give it up if one falls, to a stronger foe there, or after the walk and a minute, and try again 90 s
   * on. Not Easy.
   */
  private runBurn(hall: Building) {
    const g = this.g,
      gr = this.burners,
      team = this.p.team;
    const hearts = g.gnash.wildHearts();
    const at = gr.at;
    if (gr.units.length && at) {
      const standing = hearts.some((h) => h.x === at.x && h.z === at.z);
      const { ours, theirs } = this.local(at.x, at.z);
      if (!standing || theirs > ours || gr.units.length < this.burnN || g.time > gr.until || this.army.job === 'defend') {
        this.rejoin([...gr.units], this.army.at ?? this.centre(this.army.units));
        gr.at = null;
        if (standing) this.burnT = g.time + 90;
        return;
      }
      for (const u of gr.units) if (u.order.type === 'idle' && dhypot(u.pos.x - at.x, u.pos.z - at.z) > GNASH.wild.near * TILE * 0.7) u.command({ type: 'attackMove', x: at.x + (srand() - 0.5) * 1.5, z: at.z + (srand() - 0.5) * 1.5 });
      return;
    }
    if (!hearts.length || this.ai.diff === 'easy' || g.time < this.burnT || this.army.job === 'defend' || this.army.units.length < 6 + GNASH.wild.crew) return;
    if (!g.teams().some((t) => g.players[t].faction === 'horn' && !g.players[t].defeated) || g.teams().some((t) => g.allied(t, team) && g.players[t].faction === 'horn')) return;
    let h = hearts[0];
    for (const o of hearts) if (dhypot(o.x - hall.cx, o.z - hall.cz) < dhypot(h.x - hall.cx, h.z - hall.cz)) h = o;
    if (monstersNear(g, h.x, h.z, 36) || this.local(h.x, h.z).theirs > 0) return;
    // (the three there soonest: riders first, they're quick and the crystal stings foot; sorted by kind, a far siege
    // engine went, and a party fed in one by one as each fell died at the Gnash's field)
    const d = (u: Unit) => dhypot(u.pos.x - h.x, u.pos.z - h.z);
    const pick = this.army.units
      .filter((u) => u.domain === 'land' && !u.def.hero && !u.def.explodes && !u.hidden && u.def.basic + u.def.piercing > 0)
      .sort((a, b) => d(a) / a.def.speed - d(b) / b.def.speed || a.id - b.id)
      .slice(0, GNASH.wild.crew);
    if (pick.length < GNASH.wild.crew) return;
    this.burnN = pick.length;
    gr.at = { x: h.x, z: h.z };
    gr.until = g.time + 60 + (2 * Math.max(...pick.map(d))) / (Math.min(...pick.map((u) => u.def.speed)) * TILE);
    for (const u of pick) {
      this.move(u, gr);
      u.command({ type: 'attackMove', x: h.x, z: h.z });
    }
  }

  /**
   * One quick soldier walks to the foe's hall and its home vein, then to the site looked at least lately near it, then
   * goes back to the army; an air scout never stops. A walk is given what it takes, not a clock: 120 s from the pick
   * turned soldiers back two thirds of the way across the Vale, having seen nothing.
   */
  private runScout() {
    const gr = this.scout,
      g = this.g,
      intel = this.ai.intel;
    const foe = this.ai.foeTeam();
    if (foe === null) return;
    const s = g.map.starts[foe];
    const start = { x: tc(s.tx + 2), z: tc(s.tz + 2) };
    this.countFound(foe, start);
    if (!gr.units.length) {
      if (g.time < this.scoutT || this.army.job === 'defend') return;
      const pick = [...this.army.units, ...this.guard.units].filter((u) => u.domain === 'land' && !u.def.hero).sort((a, b) => b.def.speed - a.def.speed)[0];
      if (!pick) return;
      this.move(pick, gr);
      gr.since = g.time;
      gr.until = 0;
      this.scoutT = g.time + 180;
      this.leg = null;
      // the hall from its near edge, in sight but not on the doorstep among its guards, and the home vein: whichever
      // comes first on the way (one killed at the hall had then seen the vein, or never would)
      const d = dhypot(start.x - pick.pos.x, start.z - pick.pos.z) || 1;
      this.looks = [{ x: start.x - ((start.x - pick.pos.x) / d) * 4 * TILE, z: start.z - ((start.z - pick.pos.z) / d) * 4 * TILE }];
      const vein = this.homeVein(start);
      if (vein && dhypot(vein.x - start.x, vein.z - start.z) < 30 * TILE) this.looks.push(vein);
      this.looks.sort((a, b) => dhypot(a.x - pick.pos.x, a.z - pick.pos.z) - dhypot(b.x - pick.pos.x, b.z - pick.pos.z));
    }
    const u = gr.units[0];
    const soldier = u.key !== 'scout';
    if (soldier && this.leg && g.time > this.leg.by) return this.scoutHome(u);
    if (u.order.type !== 'idle') return;
    const leg = this.leg;
    // a walk that stopped short (a ford under the tide, a wall) is tried again, not counted as looked at
    if (leg && dhypot(leg.to.x - u.pos.x, leg.to.z - u.pos.z) > 6 * TILE) {
      if (g.time >= leg.retry) {
        leg.retry = g.time + 10;
        u.command({ type: 'move', x: leg.to.x, z: leg.to.z });
      }
      return;
    }
    // a soldier: the base, then one site more
    if (soldier && gr.until > this.looks.length) return this.scoutHome(u);
    // (the site from where the scout stands: from our hall, it was the one nearest home)
    const look = soldier && gr.until < this.looks.length ? this.looks[gr.until] : !intel.startScouted(foe) ? start : intel.searchPoint(u.pos.x, u.pos.z);
    if (!look) return;
    gr.until++;
    // twice the straight walk and half a minute more
    this.leg = { to: look, by: g.time + 30 + (2 * dhypot(look.x - u.pos.x, look.z - u.pos.z)) / (u.def.speed * TILE), retry: 0 };
    u.command({ type: 'move', x: look.x, z: look.z });
  }

  private scoutHome(u: Unit) {
    this.rejoin([u], this.army.at ?? this.ai.enemyBase());
  }

  /**
   * Soldiers back from a task, a raid, a post or scouting rejoin the army at `at`. One out pushing takes those near
   * its front at once; the rest wait with the recruits and come out with them (one by one, each walked the length
   * of the map into the foe alone).
   */
  private rejoin(us: Unit[], at: Pt) {
    const gr = this.army;
    if (gr.job !== 'push' || !gr.units.length) {
      for (const u of us) this.move(u, gr);
      this.send(us, at);
      return;
    }
    const front = this.front(gr),
      f = this.fresh;
    for (const u of us) {
      const near = dhypot(u.pos.x - front.x, u.pos.z - front.z) < 20 * TILE;
      this.move(u, near ? gr : f);
      if (near) this.send([u], gr.at ?? front);
      else if (this.stage) this.send([u], this.stage);
      else u.command({ type: 'idle' });
    }
  }

  /** The gate's scouting measure: eyes on the foe's hall area (one of its buildings about its start) and its home vein by minute 6 (a record; nothing reads it). */
  private countFound(foe: Team, start: Pt) {
    if (this.found || this.g.time > 360) return;
    const intel = this.ai.intel;
    if (!intel.buildingsOf(foe).some((b) => b.distTo(start.x, start.z) < 15 * TILE)) return;
    const vein = this.homeVein(start);
    if (vein && !intel.looked(vein.x, vein.z)) return;
    this.found = true;
    count(this.g, this.p.team, USE.found);
  }

  /** The vein nearest a start: its hall's own. */
  private homeVein(start: Pt): Pt | null {
    let best: Pt | null = null,
      bd = Infinity;
    for (const m of this.g.map.mines) {
      const v = { x: (m.tx + 1.5) * TILE, z: (m.tz + 1.5) * TILE },
        d = dhypot(v.x - start.x, v.z - start.z);
      if (d < bd) [bd, best] = [d, v];
    }
    return best;
  }

  // ---------------------------------------------------------------------------

  /** Endgame: the foe has no building we know of but has soldiers seen lately: everyone hunts. */
  private mopUp() {
    const foe = this.ai.foeTeam();
    if (foe === null) return false;
    const intel = this.ai.intel;
    if (!intel.startScouted(foe) || intel.buildingsOf(foe).length) return false;
    const prey = intel.unitsOf(foe).filter((r) => !r.gone);
    if (!prey.length) return false;
    for (const h of this.member.keys()) {
      if (h.order.type === 'attack' || (h.order.type === 'attackMove' && h.moving)) continue;
      let t: Seen | null = null,
        td = Infinity;
      for (const r of prey) {
        const d = dhypot(r.x - h.pos.x, r.z - h.pos.z);
        if (d < td && (h.domain === 'air' || r.u.domain !== 'air' || h.def.hitsAir)) (t = r), (td = d);
      }
      // one in view is chased; one seen a while ago is looked for where it was
      if (t && intel.fresh(t.u)) h.command({ type: 'attack', target: t.u });
      else if (t) h.command({ type: 'attackMove', x: t.x, z: t.z });
    }
    return true;
  }

  /** Hard: soldiers in a fight switch to the most wounded foe in reach. */
  /** Blows already aimed at a foe this think (focusFire): reused, cleared each time. */
  private aimed = new Map<Unit, number>();
  private focusFire() {
    const g = this.g,
      aimed = this.aimed;
    aimed.clear();
    // (a blow's mean: rollDamage's 0.5–1 roll, no counter)
    const blow = (u: Unit, e: Unit) => 0.75 * (Math.max(u.def.basic - g.armorOf(e), 0) + u.def.piercing);
    for (const u of this.member.keys()) {
      if (u.dead || u.hidden || u.domain !== 'land' || !(u.def.basic + u.def.piercing)) continue;
      if (u.order.type !== 'attack' && u.order.type !== 'attackMove') continue;
      const reach = (u.def.range + 2) * TILE;
      // (only a foe it can strike where it stands: the weakest a few tiles off, behind the foe's line, drew it past
      // whoever was in its reach; an explicit attack never looks round)
      // (and not one already aimed at to its death: every archer in reach on the same one-blow Rimeling wasted
      // nine shots in ten, and at Hard the Rimeswarm won 70% on the Vale, the Empire 33%)
      let best: Unit | null = null,
        bestF = 1.01;
      for (const e of g.spatial.near(u.pos.x, u.pos.z, reach)) {
        // (a Herald is never anyone's chosen target: it looks like one of their own)
        if (!(e instanceof Unit) || e.dead || e.hidden || g.allied(e.team, u.team) || e.team === NEUTRAL) continue;
        if (!g.canHit(u, e) || !u.inRange(e) || (aimed.get(e) ?? 0) >= e.hp) continue;
        const f = e.hp / e.maxHp;
        if (f < bestF) {
          bestF = f;
          best = e;
        }
      }
      const cur = u.order.type === 'attack' ? u.order.target : null;
      const held = cur instanceof Unit && !cur.dead && u.inRange(cur);
      const covered = held && (aimed.get(cur) ?? 0) >= cur.hp;
      let at: Unit | null = held ? cur : null;
      if (best && best !== cur && (!held || covered || bestF < cur.hp / cur.maxHp - 0.25)) u.command({ type: 'attack', target: (at = best) });
      // a focus that ran out of reach is followed as an attack-move, taking on whatever it meets
      else if (!best && cur instanceof Unit && !cur.dead && cur.distTo(u.pos.x, u.pos.z) > reach) u.command({ type: 'attackMove', x: cur.pos.x, z: cur.pos.z });
      if (at) aimed.set(at, (aimed.get(at) ?? 0) + blow(u, at));
    }
  }

  // ---------------------------------------------------------------------------
  // Production

  /** Every production building keeps a unit queued (two when gold allows), by the plan's mix weighed against what we've seen. */
  private produce() {
    const p = this.p,
      plan = this.ai.plan,
      econ = this.ai.econ;
    if (this.ai.diff === 'easy' && this.member.size >= 60) return;
    if (this.member.size) econ.armed = true;
    const census = this.ai.level.counter ? this.census() : null;
    let first = true;
    for (const b of econ.producers()) {
      const depth = p.gold - econ.reserve.gold > 1500 ? this.ai.level.depth : 1;
      // a Maw takes another as soon as its last cocoon is on a larva
      if (b.game.swarm.isMaw(b) ? !free(b) : b.queue.length >= depth) continue;
      if (p.foodUsed >= p.foodCap) return;
      // a plan that waits for its pick rolls from all it may train and saves for it: rolled among what was affordable
      // that moment, a dearer unit starved behind the cheap ones (Night Elms weighing Hauntresses 6 to the Sentinels' 1
      // trained 2 to 91). It waits for gold only: one whose aether isn't in the store isn't rolled (rerolled into the
      // next aether unit every 30 s, a Night Elm side on the Moot banked 5,047 gold with 44 aether). (Not for a swarm:
      // the Rimeswarm's Maws waiting on a Glacialisk or a Cold Maw hatched half the army.)
      const wait = plan.waitsForPick;
      const held = wait ? this.picks.get(b) : undefined;
      let k = held && this.g.time - held.t < 30 ? held.k : null;
      let total = 0;
      const opts: [UnitKey, number][] = [];
      for (const [k2, w0] of plan.mix(b)) {
        if (!b.def.trains?.includes(k2)) continue;
        const d = unitDef(p.faction, k2);
        if (!p.meets(d.requires) || (wait ? d.cost.oil > p.oil : !this.affordable(d.cost, first))) continue;
        const v = census ? counterValue(d, census) : 1;
        const w = w0 * v * v;
        opts.push([k2, w]);
        total += w;
      }
      if (!total) continue;
      if (!k || !opts.some(([o]) => o === k)) {
        let r = srand() * total;
        k = opts.find(([, w]) => (r -= w) <= 0)?.[0] ?? opts[opts.length - 1][0];
        if (wait) this.picks.set(b, { k, t: this.g.time });
      }
      if (!this.affordable(unitDef(p.faction, k).cost, first)) continue;
      if (b.enqueue('unit', k) === null) {
        this.picks.delete(b);
        first = false;
        econ.armed = true;
      }
    }
  }
  /** Can a soldier at this price be bought now (`first`: this think's first, which may dip into half the reserve)? */
  private affordable(c: Cost, first: boolean) {
    const p = this.p,
      econ = this.ai.econ;
    // (a first soldier not come by 2.5 min waits on nothing held back: behind the Empire's next Mining Camp and Mill
    // it came at 3.4. Sooner than that it waits as before: bought whatever was held, the Monks sang two hymns in three)
    if (!econ.armed && this.g.time > 150) return p.canAfford(c);
    return econ.canSpend(c, first && this.member.size < 10 && !econ.supplyShort);
  }
  /** Each producer's next unit, and when it was picked (a plan that waits for its pick). */
  private picks = new Map<Building, { k: UnitKey; t: number }>();

  /** What the foe fields, by armour and weapon, from what we've seen (null until we've seen enough). */
  private census(): Census | null {
    const c: Census = { armour: {} as Census['armour'], damage: {} as Census['damage'] };
    for (const a of ARMOUR_CLASSES) c.armour[a] = 0;
    for (const k of DAMAGE_KINDS) c.damage[k] = 0;
    let n = 0;
    for (const t of this.g.foes(this.p.team))
      for (const { u } of this.ai.intel.armyOf(t)) {
        c.armour[u.def.armourClass]++;
        c.damage[u.def.damageKind]++;
        n++;
      }

    return n >= 5 ? c : null;
  }
}

function group(job: Job): Group {
  return { units: [], job, at: null, target: null, since: 0, until: 0 };
}

function nearest<T extends { dead: boolean; distTo(x: number, z: number): number }>(xs: T[], at: Pt): T | null {
  let best: T | null = null,
    bd = Infinity;
  for (const x of xs) {
    if (x.dead) continue;
    const d = x.distTo(at.x, at.z);
    if (d < bd) {
      bd = d;
      best = x;
    }
  }
  return best;
}

/**
 * Soldiers wanted before a squad goes for a vein's pack (newTask then sizes it by strength): it counts the pack that
 * answers, about 18 tiles round, not only the monsters on the vein. Sized on those nine tiles, three went at seven and
 * fell, again and again, and an Empire stood on two veins and eleven workers to minute 16 (seed 100, Normal).
 */
function guardNeed(g: Game, v: Building) {
  return 2 + Math.ceil(monstersNear(g, v.cx, v.cz, 36) * 1.5);
}

/** The live monster nearest a point within `r`, or null. */
function nearestMonster(g: Game, x: number, z: number, r: number) {
  let best: Unit | null = null,
    bd = r;
  for (const e of g.spatial.query(x, z, r)) {
    if (!(e instanceof Unit) || e.dead || !e.def.monster) continue;
    const d = dhypot(e.pos.x - x, e.pos.z - z);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

/** The worth of the monsters about a site (the pack that answers). */
function packWorth(g: Game, v: Building) {
  let s = 0;
  for (const e of g.spatial.query(v.cx, v.cz, 36)) if (e instanceof Unit && !e.dead && !!e.def.monster && dhypot(e.pos.x - v.cx, e.pos.z - v.cz) < 36) s += Army.worth(e);
  return s;
}
