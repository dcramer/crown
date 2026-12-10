import { WALLOW } from '../core/Wallows';
import { Vec3 } from '../core/vec';
import { isSeat, BUILD_MENU, FACTION_SPELLS, RIDER_SPELL, SPELLS, buildingDef, unitDef, walksWoods, unitName, tableOf, type BuildingKey, type Make, type SpellKey, type Team, type UnitDef, type UnitKey, NEUTRAL, type Side } from '../core/defs';
import type { Game } from '../core/Game';
import { Entity, newAnim, type Anim } from './Entity';
import type { PathPoint } from '../world/Pathfinder';
import type { Domain, FlowField } from '../world/FlowField';
import { N, TILE, awayFromMiddle, tc, toTile } from '../world/GameMap';
import { angleDiff, rotateTowards, clamp } from '../core/util';
import { Building } from './Building';
import { srand, srange } from '../core/rng';
import { moonGlaive, nightEyed, shademeld, strikeFromShade } from '../core/Wild';
import { wonderLaid } from '../core/Wonder';
import { flows } from '../core/Flow';
import { assist } from '../core/Assist';
import { cleave, hymnTick } from '../core/Lionguard';
import { ROUT, drummed, panic, routCheck, sweep, tuskerTick } from '../core/Tuskborn';
import { boarHidden, boarStrikes } from '../core/Gnash';
import { isFire } from '../core/fire';
import { foundryTick } from '../core/Foundry';
import { ASHLAR, assistColossus, colossusLaid, colossusTick, mend, overcharge, soak, surge, wroughtTick } from '../core/Well';
import { datan2, dcos, dhypot, dsin } from '../core/dmath';
import { autocastTarget, knowsSpell } from '../core/Autocast';
import { stuffOf, unitHeight, unitMuzzle } from '../core/stature';

const RIME_CASTER: SpellKey[] = [...FACTION_SPELLS.rime, 'consume'];

export type Order =
  | { type: 'idle' }
  | { type: 'move'; x: number; z: number }
  | { type: 'attackMove'; x: number; z: number }
  | { type: 'patrol'; ax: number; az: number; bx: number; bz: number; leg: 0 | 1 }
  | { type: 'standGround' }
  | { type: 'attack'; target: Entity }
  | { type: 'attackGround'; x: number; z: number }
  | { type: 'build'; key: BuildingKey; tx: number; tz: number }
  | { type: 'repair'; target: Building }
  | { type: 'cast'; spell: SpellKey; target?: Entity; x?: number; z?: number }
  /** A worker joins the crew of a mine works or ley well. */
  | { type: 'staff'; target: Building }
  /** A Wellwrought Tender mends a wrought (src/core/Well.ts). */
  | { type: 'mend'; target: Unit }
  /** A Gnash Hogvester's round: crystal from the field to a Refinery (src/core/Gnash.ts). */
  | { type: 'haul' }
  /** A worker of a carrying people digs at a vein and carries the gold to a drop (src/core/Carry.ts). */
  | { type: 'mine'; target: Building }
  /** Keep close behind a friendly unit. */
  | { type: 'follow'; target: Unit }
  /** A Council Ingeneer speeds a factory's queue, or copies another Ingeneer's task (src/core/Assist.ts). */
  | { type: 'assist'; target: Building | Unit };

/** Where an order sends its unit, for queued formation moves and the waypoint lines. */
export function orderPoint(o: Order): { x: number; z: number } | null {
  switch (o.type) {
    case 'move':
    case 'attackMove':
    case 'attackGround':
      return o;
    case 'patrol':
      return { x: o.bx, z: o.bz };
    case 'attack':
    case 'repair':
    case 'staff':
    case 'mine':
    case 'follow':
    case 'mend':
    case 'assist':
      return o.target.pos;
    case 'build':
      return { x: (o.tx + 1) * TILE, z: (o.tz + 1) * TILE };
    case 'cast':
      return o.target ? o.target.pos : o.x !== undefined && o.z !== undefined ? { x: o.x, z: o.z } : null;
    default:
      return null;
  }
}

const tmp = new Vec3();
/** The one empty path every unit at rest shares (a fresh [] each step while engaged was garbage). Never written to. */
const NO_PATH: readonly PathPoint[] = Object.freeze([]);
/** What a Petardier picks for itself: a building (Game.canHit). */
const aBuilding = (e: Entity) => e.kind === 'building';
const aUnit = (e: Entity) => e.kind === 'unit';
// (halved with the units' bodies, 2026-12-09)
const AIR_Y = 1.2;
/**
 * Room (world units) two land soldiers at rest keep beyond separation's twice-their-radii: a sprite stands taller and
 * wider than its body, so an army stood shoulder to shoulder at a rally read as one blob you couldn't count. Fights
 * and marches keep the closer spacing (wider formation slots strand soldiers on awkward ground instead: the rest
 * spreads them once they stand).
 */
const REST_GAP = 0.5;

/** A Hogvester on the road of its round (it passes through its own side's bodies: see the separation). */
const driving = (u: Unit) => u.key === 'hogvester' && u.moving && u.order.type === 'haul';
/** A miner walking a load or back to its vein (Carry.ts): it passes through its side's other miners. */
const carrying = (u: Unit) => u.moving && u.order.type === 'mine';

export class Unit extends Entity {
  readonly kind = 'unit' as const;
  readonly key: UnitKey;
  readonly def: UnitDef;
  heading = 0;
  speed = 0;
  path: readonly PathPoint[] = NO_PATH;
  pathIdx = 0;
  order: Order = { type: 'idle' };
  target: Entity | null = null;
  mana = 0;
  inside: Building | Unit | null = null;
  bloodrageUntil = -1;
  /** A Scroll of the Long Road (the Pedlar's Wagon): quicker march until then. */
  strideUntil = -1;
  readonly anim: Anim = newAnim();
  /** Orders queued with shift (e.g. a line of walls). */
  orderQueue: Order[] = [];
  /** Spells this caster casts by itself (Autocast.ts). */
  autocast = new Set<SpellKey>();
  private autoT = 0;
  private cooldown = srand() * 0.3;
  private attackT = -1;
  private attackFor: Entity | null = null;
  private groundTarget: { x: number; z: number } | null = null;
  private scanT = srand() * 0.4;
  private repathT = 0;
  /** Till a chasing sword next looks for a foe right in front of it (Unit.engage). */
  private frontT = 0;
  /** Shared flow field of the group order this unit is carrying out (see Game.issueMove). */
  flow: FlowField | null = null;
  /** A group move's marching speed (its slowest member's, Game.issueMove), kept until the unit first fights; 0 for none. */
  pace = 0;
  private stuckT = 0;
  /** Stuck checks in a row that found no progress. */
  private stuckN = 0;
  private lastPos = new Vec3();
  private chaseGoal = new Vec3(1e9, 0, 1e9);
  /** The one point of a straight charge's path, kept on the foe (engage). */
  private charge: PathPoint = { x: 0, z: 0 };
  private workT = 0;
  private corpseT = 0;
  private wanderT = srange(2, 6);
  private guard = new Vec3();
  private wakeT = 0;
  /** Thornwild: walks through woods (slowed) and hides in them. */
  readonly woods: boolean;
  /** Held in place (roots, a stun, pinned, digging in) until this time. */
  rootedUntil = -1;
  /** What holds it, for the view alone (render/statusLook.ts; no rule reads them): roots (Wild.ts `root`), and a foe's stun. */
  rootsUntil = -1;
  dazedUntil = -1;
  /** A Chapel Friar's hymn: the foe sung at, and since when (Lionguard.ts). */
  hymnOn: Unit | null = null;
  hymnFrom = -1;
  /** Broken and running home until this time, deaf to orders (the Rout, Tuskborn.ts). */
  routUntil = -1;
  /** Within a Great Tusker's drum until this time (Tuskborn.ts). */
  drummedUntil = -1;
  /** A Great Tusker bolting from fire until this time. */
  stampedeUntil = -1;
  /** Rimebound chill (Rime.ts): stacks, until when they last, and Frozen solid until. */
  chill = 0;
  chillUntil = -1;
  frozenUntil = -1;
  /** A forest walker who strikes is seen for a few seconds, even under the trees. */
  revealUntil = -1;
  /** Rimeswarm: dug in (Swarm.ts); an Overlorn morphed into an Oversneer, which sees the hidden. */
  burrowed = false;
  seer = false;
  /** Wellwrought Ward: damage soaked before health, until spent or this time passes. */
  ward = 0;
  wardUntil = -1;
  /** Free Companies' shares: kills, the rank they've earned, and when a powder cart last stopped (Companies.ts). */
  kills = 0;
  rank = 0;
  /** Last time it moved: a powder cart unlimbers, a Night Elm melds into the shade (Wild.ts). */
  stillAt = 0;
  /** A set-up Trebuchet told to move rolls at this time, packed (`def.pack`); -1 while it isn't packing. */
  packUntil = -1;
  readonly bornAt: number;

  constructor(game: Game, key: UnitKey, team: Side, faction: Make, x: number, z: number, heading = 0) {
    super(game, team, faction);
    this.key = key;
    this.def = unitDef(faction, key);
    this.woods = walksWoods(faction, key);
    this.bornAt = game.time;
    this.hp = this.maxHp = this.def.hp;
    this.mana = this.def.mana ? 85 : 0;
    this.heading = heading;
    this.pos.set(x, this.groundY(x, z), z);
    this.guard.copy(this.pos);
    this.lastPos.copy(this.pos);
  }

  get name() {
    if (this.seer) return 'Oversneer';
    return unitName(this.faction, this.key, this.team === NEUTRAL ? undefined : this.game.players[this.team as Team].researched);
  }
  get radius() {
    return this.def.radius;
  }
  get stats() {
    // the neutral world (lair packs, critters) fights with its def's own numbers: nobody researches for it
    return this.team === NEUTRAL ? this.def : this.game.players[this.team as Team].unitStats(this.def);
  }
  get armor() {
    return this.stats.armor + (this.rank ? this.game.companies.rankArmor(this) : 0);
  }
  get sight() {
    return this.stats.sight;
  }
  /** Sight after the night takes its share: Night Elm eyes keep all of it. */
  get seeing() {
    const g = this.game;
    const m = this.team !== NEUTRAL && nightEyed(this) ? 1 : g.sightMul;
    // (a held Relic Shrine's relic: its holder's units nearby see a little farther, Shrines.ts)
    return this.sight * m * (g.sites.shrines?.sees(this) ?? 1);
  }
  /** In the woods (Thornwild), unseen until it attacks or a foe comes close. */
  get inWoods() {
    return this.woods && this.game.map.hasTree(toTile(this.pos.x), toTile(this.pos.z));
  }
  /** Unseen until it attacks or a foe comes close: a forest walker under the trees, a Gnash Stealth Boar, a Night Elm in Shademeld. */
  get concealed() {
    return !this.dead && !this.hidden && this.game.time > this.revealUntil && (this.inWoods || this.burrowed || boarHidden(this) || shademeld(this));
  }
  get rooted() {
    return this.rootedUntil > this.game.time;
  }
  get domain() {
    return this.def.domain;
  }
  get isWorker() {
    return !!this.def.worker;
  }
  get hidden() {
    return this.inside !== null;
  }
  get height() {
    return unitHeight(this.faction, this.key);
  }
  /** Where its shots and spells leave it. */
  muzzle(out: Vec3) {
    return out.set(this.pos.x, this.pos.y + unitMuzzle(this.faction, this.key), this.pos.z);
  }
  get moving() {
    return this.pathIdx < this.path.length;
  }
  get busy() {
    return this.order.type !== 'idle';
  }
  /** Standing about: idle, still, with no foe and no work (it keeps a looser spacing: REST_GAP). */
  private get atRest() {
    return this.order.type === 'idle' && this.speed === 0 && !this.moving && !this.target && this.anim.work < 0;
  }
  get maxMana() {
    if (this.def.mana) return this.def.mana;
    if (this.key === 'cavalry' && this.team !== NEUTRAL && this.game.players[this.team as Team].researched.has('paladin')) return 150;
    return 0;
  }
  /** Spells this unit can currently cast. */
  spellList(): SpellKey[] {
    // no one's beasts cast only what they are
    if (this.faction === 'neutral') return this.def.spells ?? [];
    // a Defroster also eats Rimelings (its fourth spell sits in the card's spare slot: HUD)
    if (this.key === 'caster') return this.faction === 'rime' ? RIME_CASTER : FACTION_SPELLS[this.faction];
    if (this.key === 'warden') return ['awaken'];
    if (this.key === 'councillor') return ['sluice', 'callstorm'];
    if (this.key === 'captain') return this.game.companies.nell.spells(this);
    if (this.def.spells) return this.def.spells;
    const ride = this.key === 'cavalry' && this.maxMana ? RIDER_SPELL[this.faction] : undefined;
    if (ride) return [ride];
    return [];
  }

  /** It has this spell and its side has learned it (a forged command could name any). */
  knows(spell: SpellKey) {
    return this.spellList().includes(spell) && knowsSpell(this, spell);
  }

  private groundY(x: number, z: number) {
    if (this.def.domain === 'air') return this.game.map.heightAt(x, z) * 0.3 + AIR_Y;
    return this.game.map.heightAt(x, z);
  }

  // ---------------------------------------------------------------------------
  // Orders

  private clearTask() {
    this.target = null;
    this.attackT = -1;
    this.groundTarget = null;
    this.anim.work = -1;
  }

  command(o: Order, fromQueue = false) {
    // a routed soldier hears no orders until it stops running
    if (this.dead || this.hidden || this.routUntil > this.game.time) return;
    // a Gnash Drudge seeds blossoms but raises nothing else: the Yurt's sidebar does (Gnash.ts)
    if (o.type === 'build' && this.faction === 'horn' && this.isWorker && o.key !== 'mineworks') return;
    // a burrowed unit comes up for anything but standing, or a Lurcher's strike
    if (this.burrowed && o.type !== 'idle' && o.type !== 'standGround' && !(o.type === 'attack' && this.def.burrowStrike)) this.game.swarm.unburrow(this);
    if (!fromQueue) this.orderQueue = [];
    this.clearTask();
    // a group move hands the field over just before commanding; any other order (or a queued one) drops it
    if (fromQueue || (o.type !== 'move' && o.type !== 'attackMove')) this.flow = null;
    this.order = o;
    this.pace = 0;
    this.repathT = 0;
    this.stuckN = 0;
    this.chaseGoal.set(1e9, 0, 1e9);
    switch (o.type) {
      case 'move':
      case 'attackMove':
        this.goTo(o.x, o.z);
        break;
      case 'patrol':
        this.goTo(o.bx, o.bz);
        break;
      case 'standGround':
      case 'idle':
        this.path = NO_PATH;
        this.guard.copy(this.pos);
        break;
      case 'attack':
        this.target = o.target;
        this.path = NO_PATH;
        break;
      case 'attackGround':
        this.groundTarget = { x: o.x, z: o.z };
        this.path = NO_PATH;
        break;
      case 'build':
      case 'repair':
      case 'mend':
      case 'cast':
      case 'follow':
      case 'assist':
        this.path = NO_PATH;
        break;
    }
  }

  /** Where this unit will be once its current and queued orders are done. */
  lastWaypoint(): { x: number; z: number } {
    for (let i = this.orderQueue.length - 1; i >= -1; i--) {
      const p = orderPoint(i < 0 ? this.order : this.orderQueue[i]);
      if (p) return p;
    }
    return this.pos;
  }

  stop() {
    this.command({ type: 'idle' });
  }

  /** Finish the current order without dropping shift-queued ones. */
  idle() {
    const q = this.orderQueue;
    this.command({ type: 'idle' });
    this.orderQueue = q;
  }

  /** Shift-queue an order after the current one. */
  enqueueOrder(o: Order) {
    if (this.order.type === 'idle' && !this.hidden) this.command(o);
    else this.orderQueue.push(o);
  }

  /** A summoned unit fades out (no corpse). */
  wither() {
    if (this.dead) return;
    const g = this.game;
    this.aimPoint(tmp);
    if (g.isVisible(this)) g.fx.magicBurst(tmp, [1.2, 4, 0.9], 12);
    g.perish(this);
  }

  /** Sapper: blow up here. */
  explode() {
    if (this.dead) return;
    const g = this.game;
    const r = (this.def.splash ?? 1) * TILE;
    this.aimPoint(tmp);
    g.fx.explosion(tmp, 2.2);
    g.sound.play('boom', this.pos);
    g.swarm.burst(this);
    for (const e of g.spatial.query(this.pos.x, this.pos.z, r + 6)) {
      if (e === this || e.dead || g.allied(e.team, this.team)) continue;
      if (e instanceof Unit && (e.domain === 'air' || e.hidden)) continue;
      if (e.distTo(this.pos.x, this.pos.z) <= r) e.damage(Math.round(this.def.basic * (0.75 + srand() * 0.25)), this);
    }
    g.perish(this);
  }

  goTo(x: number, z: number, goalTest?: (tx: number, tz: number) => boolean) {
    const d = this.def.domain;
    if (d === 'air') {
      this.path = [{ x: clamp(x, 2, N * TILE - 2), z: clamp(z, 2, N * TILE - 2) }];
    } else {
      const pf = this.walker();
      const g = this.game;
      const ux = toTile(this.pos.x),
        uz = toTile(this.pos.z);
      // across water it can't cross now (a drowned ford, an island): make for the near shore, where any search ends
      // anyway, rather than search the whole of this side for a way that isn't there
      if (!goalTest && d === 'land' && !g.map.landReachable(ux, uz, toTile(x), toTile(z), 1)) {
        const t = g.map.landToward(ux, uz, toTile(x), toTile(z));
        if (t) {
          x = tc(t[0]);
          z = tc(t[1]);
        }
      }
      let path = goalTest ? null : this.flowPath(x, z);
      const here = [uz * N + ux];
      // a long walk to where a field is laid already (soldiers sent one by one to one spot): walk it, not search again
      if (!path && !goalTest && dhypot(x - this.pos.x, z - this.pos.z) > 32 * TILE) path = this.takeFlow(g.flowField(this.walkDomain, x, z, here, 6, false), x, z);
      if (!path) {
        path = pf.find(this.pos.x, this.pos.z, x, z, { goalTest });
        // the search ran out of room short of the goal (a long way round a lake): its path would leave the unit
        // standing on the near shore, so take a field from the goal, which knows the whole way
        if (pf.gaveUp && !goalTest) path = this.takeFlow(g.flowField(this.walkDomain, x, z, here, 6), x, z) ?? path;
      }
      this.path = path;
    }
    this.pathIdx = 0;
    this.stuckT = 0;
    this.lastPos.copy(this.pos);
  }

  /**
   * The way to (x,z) down this unit's flow field, if it carries one to there. The map changing since the field was
   * made (a building raised anywhere, a chest taken) doesn't spoil it; only ground shut across its way does, and
   * then the group's field is remade once for the ground as it is now.
   */
  private flowPath(x: number, z: number) {
    const f = this.flow;
    if (!f || dhypot(tc(f.goal % N) - x, tc((f.goal / N) | 0) - z) >= 60) return null;
    const p = f.pathFrom(this.pos.x, this.pos.z, x, z);
    // (null on a field that never reached here: strayed past its edge, so A* finds the way back)
    if (p || f.version === this.game.map.version || !f.reaches(toTile(this.pos.x), toTile(this.pos.z))) return p;
    const nf = (this.flow = this.game.remakeFlow(f));
    return nf.pathFrom(this.pos.x, this.pos.z, x, z);
  }

  /** Follow this field to (x,z) from here, if it leads there. */
  private takeFlow(f: FlowField | null, x: number, z: number) {
    const p = f?.pathFrom(this.pos.x, this.pos.z, x, z) ?? null;
    if (p) this.flow = f;
    return p;
  }

  /** The ground this unit walks: forest walkers through the woods, the Colossus round the bridges (too heavy for any). */
  get walkDomain(): Domain {
    return this.woods ? 'wood' : this.key === 'colossus' ? 'heavy' : 'land';
  }

  private walker() {
    return this.game.pathfinder(this.walkDomain);
  }

  /** Open ground (no trees, buildings or water in the way) between here and a nearby point. */
  private clearLine(x: number, z: number, maxDist: number) {
    if (dhypot(x - this.pos.x, z - this.pos.z) > maxDist) return false;
    const pf = this.walker();
    const a = toTile(this.pos.z) * N + toTile(this.pos.x),
      b = toTile(z) * N + toTile(x);
    return !pf.blocked(toTile(x), toTile(z)) && pf.los(a, b);
  }

  /** Walk to a works (or well) and join its crew. */
  private updateStaff(dt: number) {
    const o = this.order as Extract<Order, { type: 'staff' }>;
    const b = o.target;
    const g = this.game;
    if (!this.isWorker || b.dead || !b.built || b.team !== this.team || !b.def.crew) return this.idle();
    if (b.inside >= b.def.crew) {
      if (this.team === g.localTeam) g.notify(this.team as Team, `The ${b.name} is fully crewed`, 'warn');
      return this.idle();
    }
    if (this.nearBuilding(b)) {
      this.path = NO_PATH;
      this.inside = b;
      b.inside++;
      g.deselect(this);
      return;
    }
    if (!this.moving) {
      this.repathT -= dt;
      if (this.repathT <= 0) {
        this.repathT = 1;
        this.goAdjacent(b);
      }
    }
  }

  /** Path to a tile adjacent to a building (or any tile satisfying test). */
  goAdjacent(b: Building, reach = 1) {
    const m = this.game.map;
    this.goTo(b.cx, b.cz, (tx, tz) => b.adjacentTile(tx, tz, reach) && m.landFree(tx, tz));
  }

  nearBuilding(b: Building, reach = 1.6) {
    return b.distTo(this.pos.x, this.pos.z) <= reach * TILE * 0.75 + this.radius;
  }

  // ---------------------------------------------------------------------------

  override damage(amount: number, from: Entity | null) {
    // the Pedlar's wagon is nobody's to hurt: no blow aims at it (Game.targetable), and no blast or lance takes it either
    if (this.key === 'pedlar') return;
    // an uprooted ancient is a walking wood: fire takes it twice as fast
    if (this.key === 'ancient' && isFire()) amount *= 2;
    super.damage(this.ward > 0 ? soak(this, amount) : amount, from);
    if (this.key === 'tusker' && !this.dead && isFire()) panic(this);
    if (from && from.faction === 'horn' && !this.dead && this.hp < this.maxHp * ROUT.below) routCheck(this, from);
  }

  protected override onDamaged(from: Entity | null) {
    if (this.dead || !from) return;
    if (this.team === this.game.localTeam) this.game.alertAttack(this, from);
    // workers caught in the open run for the nearest hall rather than fight
    if (this.isWorker && this.order.type === 'idle' && this.team !== NEUTRAL) {
      // the nearest standing seat, the first of equals (as the stable sort this replaced chose)
      let home: Building | null = null,
        best = Infinity;
      for (const b of this.game.players[this.team as Team].buildings) {
        if (b.dead || !b.built || !isSeat(b.key)) continue;
        const d = b.distTo(this.pos.x, this.pos.z);
        if (d < best) (home = b), (best = d);
      }
      if (home && best > 4) {
        const at = awayFromMiddle(home.cx, home.cz, home.size);
        this.command({ type: 'move', x: at.x, z: at.z });
        return;
      }
    }
    if (this.def.basic + this.def.piercing > 0 && !this.target && (this.order.type === 'idle' || this.order.type === 'standGround') && this.game.canHit(this, from)) {
      this.target = from;
    }
  }

  protected onDeath() {
    this.corpseT = 5.5;
    this.path = NO_PATH;
    this.anim.moving = false;
    this.anim.attack = -1;
    this.anim.work = -1;
    if (this.inside instanceof Building) this.inside.inside = Math.max(0, this.inside.inside - 1);
    const g = this.game;
    if (this.def.domain === 'air') {
      this.anim.dead = 0.01;
    } else if (this.key === 'siege') {
      this.aimPoint(tmp);
      g.fx.explosion(tmp, 1.2);
      if (this.key === 'siege' && g.isVisible(this)) g.fx.wreck(tmp);
    }
    // the faction's own death: a shaft of light, embers, or seed (presentation only)
    else if (this.team !== NEUTRAL && this.key !== 'critter' && g.isVisible(this)) g.fx.death(this.pos, this.faction);
    g.sound.play(this.key === 'critter' ? 'baa' : this.def.domain === 'land' && this.key !== 'siege' ? (this.faction === 'horn' ? 'growl' : 'death') : 'crash', this.pos);
  }

  ejectFrom(b: Building) {
    if (this.inside !== b) return;
    this.inside = null;
    // a crew member leaving its works frees a place in the crew
    if (b.def.crew) b.inside = Math.max(0, b.inside - 1);
    const spot = this.game.freeTileNear(b, this.def.domain, this.pos);
    if (spot) {
      this.pos.set(spot.x, this.groundY(spot.x, spot.z), spot.z);
    }
  }

  // ---------------------------------------------------------------------------

  update(dt: number) {
    const a = this.anim;
    a.time += dt;
    a.heading = this.heading;
    if (this.dead) {
      this.updateCorpse(dt);
      return;
    }
    if (this.hidden) {
      if (this.inside instanceof Building) this.updateInside(dt);
      return;
    }
    // a woken tree goes back to sleep
    if (this.def.lifetime && this.game.time - this.bornAt > this.def.lifetime) return this.wither();
    this.cooldown -= dt * this.game.rime.attackMul(this);
    const mm = this.maxMana;
    if (mm) this.mana = Math.min(mm, this.mana + dt * 0.9);
    // frozen solid (or a cocoon, or dug in with no spines): no step, no blow
    if (this.frozenUntil > this.game.time || (this.burrowed && !this.def.burrowStrike)) {
      this.attackT = -1;
      return;
    }
    if (this.order.type === 'idle' && this.orderQueue.length) this.command(this.orderQueue.shift()!, true);
    if (this.key === 'councillor' || this.key === 'golem') wroughtTick(this, dt);
    if (this.key === 'golem') foundryTick(this, dt);
    if (this.key === 'tusker') tuskerTick(this, dt);
    else if (this.key === 'colossus') colossusTick(this);
    // (the Empire's Monks sing the Friar's hymn)
    else if (this.key === 'caster' && this.faction === 'crown') hymnTick(this);
    // a Hogvester left idle goes back to its round
    if (this.key === 'hogvester' && this.order.type === 'idle') this.command({ type: 'haul' });
    if (this.autocast.size && (this.autoT -= dt) <= 0) this.tryAutocast();

    switch (this.order.type) {
      case 'idle':
        if (this.key === 'critter') this.wander(dt);
        // a boar keeps to its wallow until struck, then goes for whoever struck it (Wallows.ts)
        else if (this.key === 'boar') {
          const hit = this.lastAttacker;
          if (hit && !hit.dead && this.game.time - this.lastHitTime < WALLOW.angry && this.game.canHit(this, hit)) this.target = hit;
          if (this.target) this.engage(dt, true, WALLOW.leash * TILE);
        } else {
          this.acquire(dt, this.seeing * TILE, true);
          if (this.target) this.engage(dt, true, 6 * TILE);
        }
        break;
      case 'standGround':
        this.acquire(dt, this.stats.range * TILE + this.radius + 1);
        if (this.target) this.engage(dt, false);
        break;
      case 'move':
        if (this.def.mobileFire) this.fireOnTheMove(dt);
        if (!this.moving) this.finishMove();
        break;
      case 'attackMove':
      case 'patrol':
        this.acquire(dt, this.seeing * TILE, true);
        if (this.target) {
          this.pace = 0;
          if (!this.engage(dt, true)) {
            this.target = null;
            this.resumeMove();
          }
        } else if (!this.moving) this.finishMove();
        break;
      case 'attack': {
        const t = this.order.target;
        if (t.dead || !this.game.targetable(t) || !this.game.canHit(this, t)) {
          this.idle();
        } else {
          this.target = t;
          this.engage(dt, true);
        }
        break;
      }
      case 'attackGround':
        this.engageGround(dt);
        break;
      case 'build':
        this.updateBuild(dt);
        break;
      case 'repair':
        this.updateRepair(dt);
        break;
      case 'mend':
        mend(this, dt);
        break;
      case 'haul':
        this.game.gnash.harvest(this, dt);
        break;
      case 'mine':
        this.game.carry.mine(this, dt);
        break;
      case 'assist':
        assist(this, dt);
        break;
      case 'cast':
        this.updateCast(dt);
        break;
      case 'staff':
        this.updateStaff(dt);
        break;
      case 'follow':
        this.updateFollow(dt);
        break;
    }
    this.updateAttack(dt);
    this.move(dt);
  }

  private finishMove() {
    const o = this.order;
    if (o.type === 'patrol') {
      o.leg = o.leg ? 0 : 1;
      if (o.leg) this.goTo(o.ax, o.az);
      else this.goTo(o.bx, o.bz);
      return;
    }
    this.order = { type: 'idle' };
    this.guard.copy(this.pos);
  }

  private resumeMove() {
    const o = this.order;
    if (o.type === 'attackMove') this.goTo(o.x, o.z);
    else if (o.type === 'patrol') {
      if (o.leg) this.goTo(o.ax, o.az);
      else this.goTo(o.bx, o.bz);
    }
  }

  private wander(dt: number) {
    this.wanderT -= dt;
    if (this.wanderT <= 0 && !this.moving) {
      this.wanderT = srange(3, 8);
      const x = this.guard.x + srange(-6, 6),
        z = this.guard.z + srange(-6, 6);
      if (this.game.map.landFree(toTile(x), toTile(z))) this.goTo(x, z);
    }
  }

  // ---------------------------------------------------------------------------
  // Combat

  private canFight() {
    return this.def.basic + this.def.piercing > 0;
  }

  /** `help`: with no foe in sight, take up one a friend beside it is fighting (a fight's front is wider than one soldier's sight). */
  private acquire(dt: number, range: number, help = false) {
    if (!this.canFight() || this.def.explodes) return;
    if (this.target && (this.target.dead || !this.game.targetable(this.target))) this.target = null;
    if (this.target) return;
    this.scanT -= dt;
    if (this.scanT > 0) return;
    this.scanT = 0.3 + srand() * 0.15;
    this.target = this.game.findTarget(this, range, this.def.hitsAir, this.def.hitsGround, this.def.petard ? aBuilding : undefined);
    if (!this.target && help && !this.def.petard) this.target = this.friendsFoe(range + 4 * TILE);
  }

  private friendsFoe(range: number): Entity | null {
    const g = this.game;
    // near(): nothing in this loop queries again
    for (const o of g.spatial.near(this.pos.x, this.pos.z, 3 * TILE)) {
      if (o === this || o.kind !== 'unit' || o.dead || !g.allied(o.team, this.team)) continue;
      const t = (o as Unit).target;
      if (t && !t.dead && g.targetable(t) && g.canHit(this, t) && t.distTo(this.pos.x, this.pos.z) <= range) return t;
    }
    return null;
  }

  /** Effective attack reach in world units. */
  reach(t: Entity) {
    const r = this.stats.range;
    // separation holds land units (ra + rb) apart edge to edge, so a rider beside a footman must reach at least that far
    // (a Herald slips in at a corner too, where a building's round reach leaves a gap)
    // (a wall from the middle of any tile round it, a corner's included, once bodies halved: it was 0.95 past one
    // twice the size)
    if (r <= 1) return t.kind === 'unit' ? Math.max(1.05, this.radius + (t as Unit).radius + 0.15) : 1.25;
    return r * TILE;
  }

  inRange(t: Entity) {
    const d = t.distTo(this.pos.x, this.pos.z) - this.radius;
    if (this.def.minRange && d < this.def.minRange * TILE * 0.5) return false;
    return d <= this.reach(t);
  }

  /** Move toward / attack current target. Returns false if target lost. */
  private engage(dt: number, chase: boolean, leash = 1e9): boolean {
    const t = this.target;
    if (!t || t.dead || !this.game.canHit(this, t)) {
      this.target = null;
      return false;
    }
    if (this.inRange(t)) {
      this.path = NO_PATH;
      this.face(t.pos.x, t.pos.z, dt);
      // a Lurcher digs in before its spines can reach
      if (this.def.burrowStrike && !this.burrowed) {
        this.game.swarm.burrow(this, true);
        return true;
      }
      // a powder cart must unlimber before it fires
      if (this.def.unlimber && this.game.time - this.stillAt < this.def.unlimber) return true;
      if (this.cooldown <= 0 && this.attackT < 0 && Math.abs(angleDiff(this.heading, datan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z))) < 0.5) {
        this.attackT = 0;
        this.attackFor = t;
      }
      return true;
    }
    // dug in, it can't follow: a Lurcher sent after this foe comes up for it
    if (this.burrowed) {
      if (this.order.type === 'attack' && this.order.target === t) this.game.swarm.unburrow(this);
      else {
        this.target = null;
        return false;
      }
    }
    if (!chase) {
      this.target = null;
      return false;
    }
    if (dhypot(this.pos.x - this.guard.x, this.pos.z - this.guard.z) > leash && this.order.type === 'idle') {
      this.target = null;
      this.goTo(this.guard.x, this.guard.z);
      return false;
    }
    this.repathT -= dt;
    // a foe already in reach is the fight, not the one it walks after (SC2, WC3): first whoever just struck it, then the
    // likeliest in reach (a sword's, the foe in front of it). An attack order's own target is the player's, kept.
    this.frontT -= dt;
    if (this.frontT <= 0 && !this.def.petard && !(this.order.type === 'attack' && this.order.target === t)) {
      this.frontT = 0.25;
      const g = this.game;
      const hit = this.lastAttacker;
      const melee = this.stats.range <= 1;
      let near: Entity | null = null;
      if (hit && hit !== t && hit.kind === 'unit' && g.time - this.lastHitTime < 1 && g.canHit(this, hit) && this.inRange(hit)) near = hit;
      else {
        near = g.findTarget(this, melee ? this.radius * 2 + 1 : this.stats.range * TILE + this.radius, this.def.hitsAir, this.def.hitsGround, aUnit);
        if (near && (near === t || !(melee || this.inRange(near)))) near = null;
      }
      if (near) {
        this.target = near;
        return true;
      }
    }
    // a charge in the open keeps its eye on the foe, not where it stood at the last re-aim: walking to that, a footman
    // trailed a walking wagon just out of a sword's reach once bodies halved (2026-12-09)
    if (this.path.length === 1 && this.path[0] === this.charge) {
      this.charge.x = t.pos.x;
      this.charge.z = t.pos.z;
    }
    const moved = dhypot(t.pos.x - this.chaseGoal.x, t.pos.z - this.chaseGoal.z);
    if (this.repathT <= 0 && (moved > 2 || !this.moving)) {
      this.repathT = 0.7;
      this.chaseGoal.copy(t.pos);
      if (t instanceof Building && this.domain !== 'air') {
        // a tile it can strike from: the ring range tiles out reaches past the range at its corners, where two of three
        // archers sent at a Rockfall stood for good
        const m = this.game.map,
          R = this.reach(t) + this.radius,
          ring = Math.max(1, Math.floor(this.stats.range));
        this.goTo(t.cx, t.cz, (tx, tz) => t.adjacentTile(tx, tz, ring) && m.landFree(tx, tz) && t.distTo((tx + 0.5) * TILE, (tz + 0.5) * TILE) <= R);
      }
      else if (this.domain !== 'air' && this.clearLine(t.pos.x, t.pos.z, 16)) {
        // a foe a few strides away in the open: charge straight at it, no search needed
        this.charge.x = t.pos.x;
        this.charge.z = t.pos.z;
        this.path = [this.charge];
        this.pathIdx = 0;
        this.stuckT = 0;
        this.lastPos.copy(this.pos);
      } else this.goTo(t.pos.x, t.pos.z);
    }
    return true;
  }

  /** Stunned: no moving and no striking for a while. `dazed`: a foe's doing (Captain Nell's charge, a bog light), not its own pause. */
  stun(seconds: number, dazed = false) {
    this.rootedUntil = Math.max(this.rootedUntil, this.game.time + seconds);
    if (dazed) this.dazedUntil = Math.max(this.dazedUntil, this.rootedUntil);
    this.cooldown = Math.max(this.cooldown, seconds);
    this.attackT = -1;
    this.path = NO_PATH;
  }

  /** An Outrider shoots whatever is in reach without breaking stride. */
  private fireOnTheMove(dt: number) {
    this.acquire(dt, this.stats.range * TILE);
    const t = this.target;
    if (!t || !this.game.canHit(this, t) || !this.inRange(t)) return;
    if (this.cooldown <= 0 && this.attackT < 0) {
      this.attackT = 0;
      this.attackFor = t;
    }
  }

  private engageGround(dt: number) {
    const gt = this.groundTarget;
    if (!gt) return this.idle();
    const d = dhypot(gt.x - this.pos.x, gt.z - this.pos.z);
    if (d > this.stats.range * TILE) {
      if (!this.moving) this.goTo(gt.x, gt.z);
      return;
    }
    this.path = NO_PATH;
    this.face(gt.x, gt.z, dt);
    if (this.cooldown <= 0 && this.attackT < 0) {
      this.attackT = 0;
      this.attackFor = null;
    }
  }

  private windup() {
    return Math.min(0.42, this.def.cooldown * 0.35);
  }

  private updateAttack(dt: number) {
    if (this.attackT < 0) {
      this.anim.attack = -1;
      return;
    }
    const W = this.windup();
    const before = this.attackT;
    this.attackT += dt;
    this.anim.attack = Math.min(1, this.attackT / (W * 2));
    if (before < W && this.attackT >= W) this.strike();
    if (this.attackT >= W * 2) this.attackT = -1;
  }

  private strike() {
    const g = this.game;
    const s = this.stats;
    // bloodrage doubles a blow; a war banner (relic) lifts the whole army's by a fifth
    const t = this.attackFor;
    // the Wellwrought: Overcharge in a ley storm, and the Ley Lance's beam building on one target;
    // and a company soldier's shares, a hunter's quarry or a priced foe make it count for more
    const rage = (this.bloodrageUntil > g.time ? 2 : 1) * (this.team !== NEUTRAL && g.players[this.team as Team].bannerUntil > g.time ? 1.2 : 1) * g.companies.blow(this, t) * (this.faction === 'well' ? surge(this, t) : 1) * drummed(this);
    const pen = this.def.pierceArmor ?? 0;
    this.cooldown = this.def.cooldown / g.companies.haste(this);
    // a pinned man is flat on the ground: he doesn't fire till the suppression lifts (Company.ts)
    if (g.companies.company.pinned(this)) return;
    // a foe Captain Nell fought dirty misses its next blow
    if (g.companies.nell.misses(this)) return;
    boarStrikes(this);
    if (this.faction === 'wild') strikeFromShade(this);
    this.revealUntil = g.time + 3;
    if (this.def.explodes) {
      this.explode();
      return;
    }
    if (this.def.petard && g.companies.company.petard(this, t)) return;
    // a Mutelisk's blow leaps on from its target
    if (this.def.bounces) {
      if (t && !t.dead) g.swarm.glaive(this, t, s.basic * rage, s.piercing * rage);
      return;
    }
    // a Lurcher's spines run on through its target
    if (this.def.burrowStrike) {
      if (t && !t.dead && this.burrowed) g.swarm.spines(this, t, s.basic * rage, s.piercing * rage);
      return;
    }
    if (this.def.projectile === 'none') {
      // a blow begun lands on a foe that only walked on through the windup: checked at the bare reach, every swing at
      // a wagon or anything walking away missed, and the cooldown went on anyway. Out of that leash (pushed, blinked),
      // the swing is dropped unpaid and the chase goes on.
      const leash = t && t.kind === 'unit' ? (t as Unit).speed * this.windup() : 0;
      if (!t || t.dead || t.distTo(this.pos.x, this.pos.z) - this.radius > this.reach(t) + leash) {
        this.cooldown = 0;
        this.attackT = -1;
        return;
      }
      const dmg = g.combat.roll(this, t, s.basic * rage, s.piercing * rage, pen);
      t.damage(dmg, this);
      if (this.key === 'lionknight') cleave(this, t, dmg);
      else if (this.key === 'tusker') sweep(this, t, dmg);
      else if (this.key === 'cavalry' && this.faction === 'wild') moonGlaive(this, t, s.basic * rage, s.piercing * rage);
      t.aimPoint(tmp);
      if (g.isVisible(t)) {
        g.fx.hit(tmp, t.kind === 'building', this.faction, stuffOf(t));
        g.sound.play(this.key === 'worker' ? 'chop' : t.kind === 'building' ? 'thud' : 'clang', this.pos);
      }
      return;
    }
    // where the shot is drawn from (flight time and the landing point come from where it stands, Combat)
    this.muzzle(tmp);
    if (t && !t.dead) g.combat.launch(this, t, this.def.projectile, tmp, (e) => g.combat.roll(this, e, s.basic * rage, s.piercing * rage, pen), this.def.splash ?? 0);
    else if (this.groundTarget) g.combat.launchGround(this, this.groundTarget.x, this.groundTarget.z, this.def.projectile, tmp, s.basic * rage, this.def.splash ?? 1);
  }

  private face(x: number, z: number, dt: number) {
    const want = datan2(x - this.pos.x, z - this.pos.z);
    this.heading = rotateTowards(this.heading, want, (this.def.domain === 'land' ? 8 : 3) * dt);
  }

  private updateInside(dt: number) {
    const b = this.inside as Building;
    if (b.dead) {
      this.inside = null;
      this.idle();
      return;
    }
    if (this.order.type === 'build') {
      // constructing: handled by building progress (Ashlar raises it four times as fast)
      b.construct(this.key === 'councillor' ? dt * ASHLAR.build : dt);
      if (b.built) {
        b.builder = null;
        this.ejectFrom(b);
        this.idle();
        if (this.team === this.game.localTeam) this.game.say(this, 'workDone');
      }
    } else if (this.order.type === 'staff') {
      // a crew member stays inside until released (or the works falls)
    } else {
      this.ejectFrom(b);
    }
  }

  // ---------------------------------------------------------------------------
  // Build / repair

  private updateBuild(dt: number) {
    const o = this.order as Extract<Order, { type: 'build' }>;
    const g = this.game;
    const def = buildingDef(this.faction, o.key);
    const cx = (o.tx + def.size / 2) * TILE,
      cz = (o.tz + def.size / 2) * TILE;
    const dist = dhypot(Math.max(o.tx * TILE - this.pos.x, 0, this.pos.x - (o.tx + def.size) * TILE), Math.max(o.tz * TILE - this.pos.z, 0, this.pos.z - (o.tz + def.size) * TILE));
    if (dist > TILE * 1.2) {
      if (!this.moving) {
        this.repathT -= dt;
        if (this.repathT <= 0) {
          this.repathT = 1.5;
          const m = g.map;
          this.goTo(cx, cz, (tx, tz) => tx >= o.tx - 1 && tx <= o.tx + def.size && tz >= o.tz - 1 && tz <= o.tz + def.size && m.landFree(tx, tz));
          if (!this.path.length && dist > TILE * 3) {
            g.notify(this.team as Team, 'Cannot reach building site', 'warn');
            this.idle();
          } else if (!this.path.length) {
            // already on a tile round the site by the pathfinder's count, but out of reach (the far corner of a corner
            // tile): it stood there for good. Step straight at the site's nearest edge.
            this.path = [{ x: Math.max(o.tx * TILE, Math.min((o.tx + def.size) * TILE, this.pos.x)), z: Math.max(o.tz * TILE, Math.min((o.tz + def.size) * TILE, this.pos.z)) }];
            this.pathIdx = 0;
          }
        }
      }
      return;
    }
    this.path = NO_PATH;
    // resuming an existing site? (asked once there, not every step of the walk)
    let b: Building | null = g.siteAt(o.tx, o.tz, this.team as Team);
    const resumed = !!b;
    if (!b) {
      const p = g.players[this.team as Team];
      // a new site: only a worker (Ashlar is one) raises one, of what its people build, once they may
      const menu = BUILD_MENU[tableOf(this.faction)];
      const may = this.isWorker && (menu.basic.includes(o.key) || menu.advanced.includes(o.key)) && p.meets(def.requires);
      if (!may) return this.idle();
      const ok = g.canPlace(this.team as Team, o.key, o.tx, o.tz, this);
      if (!ok) {
        g.notify(this.team as Team, 'Cannot build there', 'warn');
        return this.idle();
      }
      // (the Supreme Council pay as the site rises: Flow.ts)
      const pays = !flows(p.faction, this.team);
      const lack = pays ? p.lacking(def.cost) : null;
      if (lack) {
        g.herald.notEnough(this.team as Team, p.faction, lack);
        return this.idle();
      }
      if (pays) p.spend(def.cost);
      b = g.startConstruction(o.key, this.team as Team, o.tx, o.tz);
      if (o.key === 'colossus') colossusLaid(b);
      else if (o.key === 'wonder') wonderLaid(b);
    }
    // a Rimeswarm Drain becomes the building it lays out; a site already rising grows by itself (Swarm.ts).
    // An Ice Wall is only frost: the Drain shapes it and walks on.
    if (this.faction === 'rime') return resumed || o.key === 'wall' ? this.idle() : g.swarm.consume(this, b);
    // the Thornwild plant a seed and walk on: the building grows by itself (Building.update)
    if (this.faction === 'wild') {
      this.anim.work = 0;
      if (g.isVisible(b)) {
        b.aimPoint(tmp);
        g.fx.magicBurst(tmp.setY(0.4), [1.2, 4, 0.9], 10);
      }
      if (this.team === g.localTeam) g.say(this, 'workDone');
      return this.idle();
    }
    if (b.builder && b.builder !== this && !b.builder.dead) {
      // Serfs raise the Colossus together: the rest work from beside the site
      // (the Supreme Council's Ingeneers assist any site the same way)
      if ((b.key === 'colossus' || b.key === 'wonder' || this.faction === 'well') && assistColossus(b, dt)) {
        this.face(b.cx, b.cz, dt);
        this.anim.work = ((this.workT += dt) % 0.8) / 0.8;
        if (!b.built && !b.dead) return;
      }
      return this.idle();
    }
    b.builder = this;
    this.inside = b;
    g.deselect(this);
  }

  private updateRepair(dt: number) {
    const o = this.order as Extract<Order, { type: 'repair' }>;
    const b = o.target;
    const g = this.game;
    // a Gnash Drudge sent into a foe building is going to capture it (Gnash.ts)
    const take = b.team !== this.team && b.team !== NEUTRAL;
    if (take ? !g.gnash.canCapture(this, b) : b.dead || b.hp >= b.maxHp || !b.built) {
      this.anim.work = -1;
      return this.idle();
    }
    // a bridge is mended from whichever bank is nearer: its middle may be open water
    const end = b.key === 'bridge' ? g.sites.bridgeEnd(b, this.pos.x, this.pos.z) : null;
    const near = end ? dhypot(end.x - this.pos.x, end.z - this.pos.z) < 3 : this.nearBuilding(b);
    if (!near) {
      if (!this.moving) {
        this.repathT -= dt;
        if (this.repathT <= 0) {
          this.repathT = 1;
          if (end) this.goTo(end.x, end.z);
          else this.goAdjacent(b);
        }
      }
      return;
    }
    this.path = NO_PATH;
    if (take) return g.gnash.capture(this, b);
    this.face(b.cx, b.cz, dt);
    this.workT += dt;
    this.anim.work = (this.workT % 0.8) / 0.8;
    const p = g.players[this.team as Team];
    // Lionguard serfs are the Vale's best masons
    const pulse = Math.max(4, b.maxHp * 0.012) * (this.faction === 'crown' ? 1.5 : 1);
    // the Council pays every step as it mends, and mends only as fast as the flow pays (Flow.ts)
    if (flows(p.faction, this.team)) {
      const hp = Math.min(b.maxHp - b.hp, pulse * (dt / 0.5));
      b.hp += hp * g.flow.pay(p.team, { gold: b.def.cost.gold, oil: 0 }, (hp / b.maxHp) * 0.3);
    }
    if (this.workT >= 0.5) {
      this.workT = 0;
      if (!flows(p.faction, this.team)) {
        const hp = Math.min(b.maxHp - b.hp, pulse);
        const cost = { gold: Math.ceil(b.def.cost.gold * (hp / b.maxHp) * 0.3), oil: 0 };
        if (!p.canAfford(cost)) {
          g.notify(p.team, 'Not enough gold to repair', 'warn');
          return this.idle();
        }
        p.spend(cost);
        b.hp += hp;
      }
      if (g.isVisible(b)) {
        b.aimPoint(tmp);
        g.fx.sparks(tmp, 3);
        g.sound.play('hammer', b.pos);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Spells

  private updateCast(dt: number) {
    const o = this.order as Extract<Order, { type: 'cast' }>;
    const sp = SPELLS[o.spell];
    const g = this.game;
    if (o.target && o.target.dead) return this.idle();
    const tx = o.target ? o.target.pos.x : o.x!,
      tz = o.target ? o.target.pos.z : o.z!;
    const d = o.target ? o.target.distTo(this.pos.x, this.pos.z) : dhypot(tx - this.pos.x, tz - this.pos.z);
    if (d > sp.range * TILE) {
      this.repathT -= dt;
      if (this.repathT <= 0) {
        this.repathT = 0.8;
        this.goTo(tx, tz);
      }
      return;
    }
    this.path = NO_PATH;
    this.face(tx, tz, dt);
    const cost = this.game.manaCost(sp.mana);
    if (this.mana < cost) {
      if (this.team === g.localTeam) g.notify(this.team as Team, 'Too drained', 'warn');
      return this.idle();
    }
    this.mana -= cost;
    this.anim.attack = 0;
    this.attackT = 0;
    this.attackFor = null;
    this.cooldown = 1;
    // where the shot is drawn from (flight time and the landing point come from where it stands, Combat)
    this.muzzle(tmp);
    g.combat.cast(this, o.spell, tmp, o.target ?? null, tx, tz);
    this.order = { type: 'idle' };
    this.guard.copy(this.pos);
  }

  /** Cast an autocast spell if one has a target, then carry on with what it was doing. */
  private tryAutocast() {
    this.autoT = 0.5;
    const t = this.order.type;
    if (t !== 'idle' && t !== 'attackMove' && t !== 'patrol' && t !== 'standGround' && t !== 'follow') return;
    for (const sk of this.autocast) {
      if (this.mana < this.game.manaCost(SPELLS[sk].mana) || !knowsSpell(this, sk)) continue;
      const target = autocastTarget(this, sk);
      if (!target) continue;
      if (t !== 'idle') this.orderQueue.unshift(this.order);
      this.command({ type: 'cast', spell: sk, target }, true);
      return;
    }
  }

  /** Stay a stride behind the unit being followed. */
  private updateFollow(dt: number) {
    const t = (this.order as Extract<Order, { type: 'follow' }>).target;
    if (t.dead || t.hidden) return this.idle();
    const d = dhypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
    if (d < this.radius + t.radius + TILE) {
      this.path = NO_PATH;
      return;
    }
    this.repathT -= dt;
    if (this.repathT <= 0 && (dhypot(t.pos.x - this.chaseGoal.x, t.pos.z - this.chaseGoal.z) > 2 || !this.moving)) {
      this.repathT = 0.7;
      this.chaseGoal.copy(t.pos);
      this.goTo(t.pos.x, t.pos.z);
    }
  }

  // ---------------------------------------------------------------------------
  // Locomotion

  /** A Trebuchet set up to throw packs up where it stands before it rolls: true while it packs. */
  private packingUp() {
    const pack = this.def.pack;
    if (!pack) return false;
    const t = this.game.time;
    if (this.packUntil < 0) {
      // (not yet set up, it rolls at once)
      if (t - this.stillAt < (this.def.unlimber ?? 0)) return false;
      this.packUntil = t + pack;
    }
    if (t < this.packUntil) return true;
    this.packUntil = -1;
    return false;
  }

  private move(dt: number) {
    const g = this.game;
    let want = 0;
    if (!this.moving) this.packUntil = -1;
    // forest walkers are slowed pushing through woods; roots hold anyone fast
    const speedMul = (this.bloodrageUntil > g.time ? 1.25 : 1) * (this.strideUntil > g.time ? 1.4 : 1) * g.companies.pace(this) * g.rime.moveMul(this) * (this.faction === 'well' ? overcharge(g) : 1) * TILE;
    if (this.moving && !this.packingUp()) {
      this.stillAt = g.time;
      const wp = this.path[this.pathIdx];
      const dx = wp.x - this.pos.x,
        dz = wp.z - this.pos.z;
      const d = dhypot(dx, dz);
      const last = this.pathIdx === this.path.length - 1;
      if (d < (last ? 0.35 : 1.0)) {
        this.pathIdx++;
      } else {
        const h = datan2(dx, dz);
        const diff = Math.abs(angleDiff(this.heading, h));
        const turn = this.def.domain === 'land' ? (this.key === 'siege' ? 4 : 10) : 3;
        this.heading = rotateTowards(this.heading, h, turn * dt);
        const t = this.order.type;
        want = (this.pace && (t === 'move' || t === 'attackMove') ? this.pace : this.def.speed) * speedMul * (last ? clamp(d / 1.5 + 0.3, 0, 1) : 1);
        // roads hurry soldiers along; fords and bog slow them
        if (this.def.domain === 'land') want *= this.game.map.speedAt(toTile(this.pos.x), toTile(this.pos.z));
        if (this.woods && g.map.hasTree(toTile(this.pos.x), toTile(this.pos.z))) want *= 0.7;
        if (this.rootedUntil > g.time) want = 0;
        if (diff > 1.0 && this.def.domain !== 'land') want *= 0.3;
      }
      this.stuckT += dt;
      if (this.stuckT > 1.2) {
        const prog = this.pos.distanceTo(this.lastPos);
        this.stuckT = 0;
        this.lastPos.copy(this.pos);
        if (prog < 0.4 && this.path.length) {
          // held off a foe by the bodies in front: the foe nearest now is the one to fight
          if (this.target && this.target.kind === 'unit' && this.order.type !== 'attack') this.target = null;
          const goal = this.path[this.path.length - 1];
          const d = dhypot(goal.x - this.pos.x, goal.z - this.pos.z);
          this.stuckN++;
          // near the goal and hemmed in by those who got there first: the crowd never lets the last few through, so
          // this is close enough, the more so the longer it holds (a group move would otherwise jostle at the back for good)
          const t = this.order.type;
          if (d < 2.5 + this.radius * 2 || (this.stuckN >= 3 && d < Math.min(16, 2 + this.stuckN * 2) * TILE && (t === 'move' || t === 'attackMove'))) {
            this.path = NO_PATH;
            this.pathIdx = 0;
          } else this.goTo(goal.x, goal.z);
        } else this.stuckN = 0;
      }
    }
    const accel = this.def.domain === 'land' ? 40 : 3;
    this.speed = this.speed < want ? Math.min(want, this.speed + accel * dt) : Math.max(want, this.speed - accel * 2 * dt);
    let fx = dsin(this.heading) * this.speed * dt;
    let fz = dcos(this.heading) * this.speed * dt;
    let nx = this.pos.x + fx;
    let nz = this.pos.z + fz;

    // separation
    let sx = 0,
      sz = 0;
    const domain = this.def.domain,
      radius = this.def.radius,
      spread = domain === 'land' ? 2.0 : 1,
      walking = this.speed > 0 && domain === 'land',
      // bending a stride round bodies never lengthens it, so this bounds how far it carries us (with room to spare)
      far = this.speed * dt * 3 + 1e-3,
      end = this.moving ? this.path[this.path.length - 1] : null,
      // still on the way, not arriving among those already standing where it is bound
      passing = walking && end !== null && dhypot(end.x - this.pos.x, end.z - this.pos.z) > 4 * TILE,
      rest = domain === 'land' && this.atRest ? REST_GAP : 0,
      drives = driving(this),
      carries = carrying(this);
    // near(): nothing in this loop queries again, so the shared array is safe
    for (const o of g.spatial.near(this.pos.x, this.pos.z, radius * spread + 2.2 + rest)) {
      if (o === this || o.kind !== 'unit' || o.dead) continue;
      const u = o as Unit;
      if (u.hidden || u.def.domain !== domain) continue;
      // a Hogvester driving its round and its own side pass through each other, as harvesters do since SC2 (a foe still
      // blocks it: the road is where it's caught; filling, it keeps its room, or a field's trucks sat stacked on one
      // tile). Loads in and empties out down a one-tile lane between buildings, or carts and an idle army at the
      // Refinery by the Yurt, jammed the dock for minutes
      if ((drives || driving(u)) && g.allied(u.team, this.team)) continue;
      // so does a miner on its way, through its own side's miners: two digging beside the camp, the one spot by both,
      // walled the other two off, and a walker met a walker head-on in the lane (a vein drew 16 a second, not 28)
      if (carries && u.order.type === 'mine' && u.team === this.team) continue;
      // a Great Tusker walks through foot soldiers (they are shoved aside by their own spacing)
      if (this.key === 'tusker' && u.def.radius <= 0.25) continue;
      // sprites are a full tile wide: keep land units nearly shoulder-to-shoulder, not stacked
      const min = (radius + u.def.radius) * spread + (rest && u.atRest ? rest : 0);
      // clear of us along one axis, past where any stride of ours could bring it in: nothing below can apply
      const reach = min * 1.1 + far;
      if (u.pos.x - this.pos.x > reach || this.pos.x - u.pos.x > reach || u.pos.z - this.pos.z > reach || this.pos.z - u.pos.z > reach) continue;
      // a friend standing idle steps aside for a walker passing by (its own spacing gives way): walked through. One
      // fighting or shooting, at work, or told to stand its ground holds its place, and is walked round; so is any friend
      // where the walker is bound (walked through there, a crowd at a rally point churned into a pile).
      const yields = passing && u.speed === 0 && !u.target && u.anim.work < 0 && u.order.type !== 'standGround' && g.allied(u.team, this.team);
      if (yields) continue;
      // any other body in the way is walked round, not through: the stride toward it is taken out (sliding past is
      // kept), unless it is walking on ahead the same way. Separation only undoes what a stride pushes in, a little each
      // step, and a crowd of strides outpushed it: that is how a fight packed into a ball.
      // a friend walking at us, the other way, is passed through, as Hogvesters pass their own: each took out its stride
      // toward the other, and two columns crossing in a two-tile gap stood face to face for minutes
      if (walking && u.speed > 0 && dsin(u.heading) * dsin(this.heading) + dcos(u.heading) * dcos(this.heading) < -0.5 && g.allied(u.team, this.team)) continue;
      if (walking) {
        const bx = u.pos.x - this.pos.x,
          bz = u.pos.z - this.pos.z;
        const ahead = fx * bx + fz * bz;
        if (ahead > 0 && bx < min * 1.1 && bx > -min * 1.1 && bz < min * 1.1 && bz > -min * 1.1) {
          const bd = dhypot(bx, bz);
          if (bd < min * 1.1 && bd > 1e-4 && !(u.anim.moving && dsin(u.heading) * bx + dcos(u.heading) * bz > 0.3 * bd)) {
            const w = bd <= min ? 1 : (min * 1.1 - bd) / (min * 0.1);
            const k = (ahead / bd) * w;
            fx -= (bx / bd) * k;
            fz -= (bz / bd) * k;
            // squarely behind it there is no slide left: step aside, the way it already leans (else by its id), so a
            // crowd behind a fight flows round to its flanks instead of waiting in a queue
            const lat = (fx * bz - fz * bx) / bd;
            const want = k * 0.6 - Math.abs(lat);
            if (want > 0) {
              const side = lat > 1e-9 ? want : lat < -1e-9 ? -want : this.id & 1 ? want : -want;
              fx += (bz / bd) * side;
              fz -= (bx / bd) * side;
            }
            nx = this.pos.x + fx;
            nz = this.pos.z + fz;
          }
        }
      }
      const ox = nx - u.pos.x,
        oz = nz - u.pos.z;
      // most candidates in a crowd are clear of us along one axis: no push, and no square root (the margin keeps
      // this exact: a distance can round an ulp under its larger axis, never 1e-6)
      if (ox > min + 1e-6 || ox < -min - 1e-6 || oz > min + 1e-6 || oz < -min - 1e-6) continue;
      const d = dhypot(ox, oz);
      if (d < min && d > 1e-4) {
        // fighters still give each other room (a melee stays a readable ring, not a pile)
        const push = (min - d) * (u.moving && !this.moving ? 0.8 : 0.5) * (this.anim.work >= 0 ? 0.6 : 1);
        if (this.speed === 0 && u.speed > 0 && g.allied(u.team, this.team)) {
          // a friend walking through: step aside off its line, not ahead of it (it would shove us all the way to its slot)
          const hx = dsin(u.heading),
            hz = dcos(u.heading);
          let lat = ox * hz - oz * hx;
          if (lat > -1e-4 && lat < 1e-4) lat = this.id & 1 ? 1e-4 : -1e-4;
          const ls = lat > 0 ? push : -push;
          sx += hz * ls;
          sz -= hx * ls;
        } else {
          sx += (ox / d) * push;
          sz += (oz / d) * push;
        }
      } else if (d <= 1e-4) {
        sx += srange(-0.1, 0.1);
        sz += srange(-0.1, 0.1);
      }
    }
    const maxPush = 6 * dt;
    const pl = dhypot(sx, sz);
    if (pl > maxPush) {
      sx *= maxPush / pl;
      sz *= maxPush / pl;
    }
    nx += sx;
    nz += sz;

    if (this.def.domain !== 'air') {
      if (this.canStand(this.pos.x, this.pos.z) && !this.canStand(nx, nz)) {
        if (this.canStand(nx, this.pos.z)) nz = this.pos.z;
        else if (this.canStand(this.pos.x, nz)) nx = this.pos.x;
        else {
          nx = this.pos.x;
          nz = this.pos.z;
        }
      }
    }
    nx = clamp(nx, 0.5, N * TILE - 0.5);
    nz = clamp(nz, 0.5, N * TILE - 0.5);
    const moved = dhypot(nx - this.pos.x, nz - this.pos.z);
    this.pos.x = nx;
    this.pos.z = nz;
    const gy = this.groundY(nx, nz);
    this.pos.y = this.def.domain === 'air' ? this.pos.y + (gy - this.pos.y) * Math.min(1, dt * 2) : gy;
    this.anim.moving = moved > 0.25 * dt;
    this.anim.speed = moved / Math.max(dt, 1e-4);
    // (dust kicked up: presentation, so a headless game never asks the fog)
    if (this.anim.moving && !g.opts.headless && g.isVisible(this)) {
      if (this.key === 'cavalry' || this.key === 'siege') {
        this.wakeT -= dt;
        if (this.wakeT <= 0) {
          this.wakeT = 0.18;
          g.fx.kick(this.pos, this.heading);
        }
      } else if (this.attackFor && this.def.domain === 'land') {
        // a charge kicks up the ground (presentation only: the timer is the view's own)
        this.wakeT -= dt;
        if (this.wakeT <= 0) {
          this.wakeT = 0.35 + Math.random() * 0.2;
          g.fx.kick(this.pos, this.heading, 0.7);
        }
      }
    }
  }

  /** Can this unit stand at a world point? (A method, not a closure made every step.) */
  private canStand(x: number, z: number) {
    const m = this.game.map;
    return this.woods ? m.woodFree(toTile(x), toTile(z)) : m.landFree(toTile(x), toTile(z));
  }

  private updateCorpse(dt: number) {
    const a = this.anim;
    if (this.corpseT <= 0) return;
    this.corpseT -= dt;
    a.dead = Math.min(1, a.dead + dt * 1.2);
    if (this.def.domain === 'air') {
      // fall to the ground
      const gy = this.game.map.heightAt(this.pos.x, this.pos.z);
      if (this.pos.y > gy + 0.2) {
        this.pos.y -= dt * 9;
        if (this.pos.y <= gy + 0.2) {
          this.pos.y = gy + 0.2;
          this.game.fx.explosion(this.pos, 1.1);
        }
      }
    }
    // the sim lets the dead go here; the drawn body lingers on the field a while (render/Looks.ts)
    if (this.corpseT <= 0) this.dispose();
  }
}
