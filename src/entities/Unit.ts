import * as THREE from 'three';
import { isSeat, BUILD_MENU, FACTION_SPELLS, RIDER_SPELL, SPELLS, buildingDef, unitDef, walksWoods, unitName, type BuildingKey, type Faction, type SpellKey, type Team, type UnitDef, type UnitKey, NEUTRAL, type Side } from '../core/defs';
import type { Game } from '../core/Game';
import { notEnough } from '../ui/notices';
import { Entity } from './Entity';
import { newAnim, type Anim } from './model';
import { unitModel } from '../pixel/sprites';
import type { PathPoint } from '../world/Pathfinder';
import type { FlowField } from '../world/FlowField';
import { N, TILE, tc, toTile } from '../world/GameMap';
import { angleDiff, rotateTowards, clamp } from '../core/util';
import { Building } from './Building';
import { srand, srange } from '../core/rng';
import { twilight } from '../core/Wild';
import { assistColossus, cleave, colossusLaid, colossusTick, heraldDeed, hymnTick, lanternSightMul, sunsWatch } from '../core/Lionguard';
import { ROUT, dayBlind, drummed, nightCloaked, nightFury, panic, routCheck, sweep, tuskerTick } from '../core/Tuskborn';
import { isFire } from '../core/fire';
import { rowanTick } from '../core/Rowan';
import { ASHLAR, draw, mend, overcharge, soak, spout, surge, wroughtTick } from '../core/Well';
import { datan2, dcos, dhypot, dsin } from '../core/dmath';
import { autocastTarget, knowsSpell } from '../core/Autocast';
import { leaveCorpse } from '../pixel/corpses';

export type Order =
  | { type: 'idle' }
  | { type: 'move'; x: number; z: number }
  | { type: 'attackMove'; x: number; z: number }
  | { type: 'patrol'; ax: number; az: number; bx: number; bz: number; leg: 0 | 1 }
  | { type: 'standGround' }
  | { type: 'attack'; target: Entity }
  | { type: 'attackGround'; x: number; z: number }
  | { type: 'gather'; res: 'gold' | 'lumber' | 'oil'; source?: Building; tile?: number }
  | { type: 'return' }
  | { type: 'build'; key: BuildingKey; tx: number; tz: number }
  | { type: 'repair'; target: Building }
  | { type: 'cast'; spell: SpellKey; target?: Entity; x?: number; z?: number }
  | { type: 'board'; transport: Unit }
  | { type: 'unload'; x: number; z: number }
  /** A worker joins the crew of a mine works or ley well. */
  | { type: 'staff'; target: Building }
  /** A Wellwrought Tender mends a wrought (src/core/Well.ts). */
  | { type: 'mend'; target: Unit }
  /** A Wellwrought Drawer's own round: fill at ley stones and storm pools, carry it home (src/core/Well.ts). */
  | { type: 'draw' }
  /** Keep close behind a friendly unit. */
  | { type: 'follow'; target: Unit };

/** Where an order sends its unit, for queued formation moves and the waypoint lines. */
export function orderPoint(o: Order): { x: number; z: number } | null {
  switch (o.type) {
    case 'move':
    case 'attackMove':
    case 'attackGround':
    case 'unload':
      return o;
    case 'patrol':
      return { x: o.bx, z: o.bz };
    case 'attack':
    case 'repair':
    case 'staff':
    case 'follow':
    case 'mend':
      return o.target.pos;
    case 'board':
      return o.transport.pos;
    case 'build':
      return { x: (o.tx + 1) * TILE, z: (o.tz + 1) * TILE };
    case 'cast':
      return o.target ? o.target.pos : o.x !== undefined && o.z !== undefined ? { x: o.x, z: o.z } : null;
    case 'gather':
      return o.source?.pos ?? null;
    default:
      return null;
  }
}

type GatherState = 'seek' | 'toSource' | 'working' | 'toDepot';

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const AIR_Y = 2.4;
const SEA_Y = 0;

export class Unit extends Entity {
  readonly kind = 'unit' as const;
  readonly key: UnitKey;
  readonly def: UnitDef;
  heading = 0;
  speed = 0;
  path: PathPoint[] = [];
  pathIdx = 0;
  order: Order = { type: 'idle' };
  target: Entity | null = null;
  mana = 0;
  carry: 'gold' | 'lumber' | 'oil' | null = null;
  inside: Building | Unit | null = null;
  passengers: Unit[] = [];
  bloodrageUntil = -1;
  /** A Scroll of the Long Road (the Pedlar's Wagon): quicker march until then. */
  strideUntil = -1;
  gatherState: GatherState = 'seek';
  lastGather: Extract<Order, { type: 'gather' }> | null = null;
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
  /** Shared flow field of the group order this unit is carrying out (see Game.issueMove). */
  flow: FlowField | null = null;
  /** A group move's marching speed (its slowest member's, Game.issueMove), kept until the unit first fights; 0 for none. */
  pace = 0;
  private stuckT = 0;
  private lastPos = new THREE.Vector3();
  private chaseGoal = new THREE.Vector3(1e9, 0, 1e9);
  private workT = 0;
  private corpseT = 0;
  private wanderT = srange(2, 6);
  private guard = new THREE.Vector3();
  private wakeT = 0;
  private dockTile = -1;
  /** Thornwild: walks through woods (slowed) and hides in them. */
  readonly woods: boolean;
  /** Held in place by roots (Briar Ward, Entangle) until this time. */
  rootedUntil = -1;
  /** Under Old Rowan's walking glade until this time: as hidden as under the trees (Rowan.ts). */
  gladeUntil = -1;
  /** A Chapel Friar's hymn: the foe sung at, and since when (Lionguard.ts). */
  hymnOn: Unit | null = null;
  hymnFrom = -1;
  /** Broken and running home until this time, deaf to orders (the Rout, Tuskborn.ts). */
  routUntil = -1;
  /** A Herald's deed: the building he is at work in, and when it is done (Lionguard.ts). */
  deedOn: Building | null = null;
  deedAt = -1;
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
  private stillAt = 0;
  readonly bornAt: number;

  constructor(game: Game, key: UnitKey, team: Side, faction: Faction, x: number, z: number, heading = 0) {
    // a Herald looks like one of their own workers to the side it walks among (view only: rules never read a model)
    const disguised = key === 'herald' && team !== NEUTRAL && !game.opts.spectate && !game.allied(team, game.localTeam);
    super(game, team, faction, disguised ? unitModel('worker', game.players[game.localTeam].faction, game.localTeam) : unitModel(key, faction, team));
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
    // selection box hugging the sprite
    const bw = Math.max(1.4, this.def.radius * 2.2 + 0.2);
    this.ring.scale.set(bw, Math.max(1.6, this.model.height + 0.3), 1);
    this.sync(0);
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
    return this.stats.armor + (this.rank ? this.game.companies.rankArmor(this) : 0) + sunsWatch(this);
  }
  get sight() {
    const s = this.stats.sight - dayBlind(this);
    return this.faction === 'wild' && this.team !== NEUTRAL && twilight(this.game) ? s * 1.3 : s;
  }
  /** Sight after the night takes its share: Lionguard lanterns keep more of it, Tuskborn eyes all of it. */
  get seeing() {
    const g = this.game;
    const m = this.team === NEUTRAL ? g.sightMul : this.faction === 'crown' ? lanternSightMul(g) : this.faction === 'horn' ? 1 : g.sightMul;
    return this.sight * m;
  }
  /** In the woods (Thornwild), unseen until it attacks or a foe comes close. */
  get inWoods() {
    return this.woods && (this.gladeUntil > this.game.time || this.game.map.hasTree(toTile(this.pos.x), toTile(this.pos.z)));
  }
  /** Unseen until it attacks or a foe comes close: a forest walker under the trees, or a Tuskborn in the dark. */
  get concealed() {
    return !this.dead && !this.hidden && this.game.time > this.revealUntil && (this.inWoods || this.burrowed || nightCloaked(this));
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
  get moving() {
    return this.pathIdx < this.path.length;
  }
  get busy() {
    return this.order.type !== 'idle';
  }
  get maxMana() {
    if (this.def.mana) return this.def.mana;
    if (this.key === 'cavalry' && this.team !== NEUTRAL && this.game.players[this.team as Team].researched.has('paladin')) return 150;
    return 0;
  }
  /** Spells this unit can currently cast. */
  spellList(): SpellKey[] {
    if (this.key === 'caster') return FACTION_SPELLS[this.faction];
    if (this.key === 'warden') return ['awaken'];
    if (this.key === 'councillor') return ['sluice', 'callstorm'];
    if (this.key === 'captain') return this.game.companies.nell.spells(this);
    if (this.isWorker && this.faction === 'coin') return ['caltrops'];
    if (this.def.spells) return this.def.spells;
    if (this.maxMana && this.key === 'cavalry') return [RIDER_SPELL[this.faction]];
    return [];
  }

  private groundY(x: number, z: number) {
    if (this.def.domain === 'air') return this.game.map.heightAt(x, z) * 0.3 + AIR_Y;
    if (this.def.domain === 'sea') return SEA_Y;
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
    // a burrowed unit comes up for anything but standing, or a Lurcher's strike
    if (this.burrowed && o.type !== 'idle' && o.type !== 'standGround' && !(o.type === 'attack' && this.def.burrowStrike)) this.game.swarm.unburrow(this);
    if (!fromQueue) this.orderQueue = [];
    this.clearTask();
    // a group move hands the field over just before commanding; any other order (or a queued one) drops it
    if (fromQueue || (o.type !== 'move' && o.type !== 'attackMove')) this.flow = null;
    this.order = o;
    this.pace = 0;
    this.repathT = 0;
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
        this.path = [];
        this.guard.copy(this.pos);
        break;
      case 'attack':
        this.target = o.target;
        this.path = [];
        break;
      case 'attackGround':
        this.groundTarget = { x: o.x, z: o.z };
        this.path = [];
        break;
      case 'gather':
        this.lastGather = o;
        this.gatherState = this.carry && this.carry !== o.res ? 'toDepot' : this.carry ? 'toDepot' : 'seek';
        if (this.carry && this.carry !== o.res) this.carry = null;
        this.path = [];
        break;
      case 'return':
        this.path = [];
        break;
      case 'build':
      case 'repair':
      case 'mend':
      case 'draw':
      case 'cast':
      case 'board':
      case 'unload':
      case 'follow':
        this.path = [];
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
    this.hp = 0;
    this.dead = true;
    this.setSelected(false);
    g.onDeath(this, null);
    this.dispose();
  }

  /** Sapper: blow up here. */
  explode() {
    if (this.dead) return;
    const g = this.game;
    const r = (this.def.splash ?? 1) * TILE;
    this.aimPoint(tmp);
    g.fx.explosion(tmp, 2.2);
    g.sound.play('boom', this.pos);
    for (const e of g.spatial.query(this.pos.x, this.pos.z, r + 6)) {
      if (e === this || e.dead || g.allied(e.team, this.team)) continue;
      if (e instanceof Unit && (e.domain === 'air' || e.hidden)) continue;
      if (e.distTo(this.pos.x, this.pos.z) <= r) e.damage(Math.round(this.def.basic * (0.75 + srand() * 0.25)), this);
    }
    this.hp = 0;
    this.dead = true;
    this.setSelected(false);
    g.onDeath(this, null);
    this.dispose();
  }

  goTo(x: number, z: number, goalTest?: (tx: number, tz: number) => boolean) {
    const d = this.def.domain;
    if (d === 'air') {
      this.path = [{ x: clamp(x, 2, N * TILE - 2), z: clamp(z, 2, N * TILE - 2) }];
    } else {
      // the Colossus is too heavy for any bridge: it keeps to the fords
      const pf = d === 'sea' ? this.game.seaPath : this.woods ? this.game.woodPath : this.key === 'colossus' ? this.game.heavyPath : this.game.landPath;
      const f = this.flow;
      const shared = !goalTest && f && f.version === this.game.map.version && dhypot(tc(f.goal % N) - x, tc((f.goal / N) | 0) - z) < 60 ? f.pathFrom(this.pos.x, this.pos.z, x, z) : null;
      this.path = shared ?? pf.find(this.pos.x, this.pos.z, x, z, { goalTest });
    }
    this.pathIdx = 0;
    this.stuckT = 0;
    this.lastPos.copy(this.pos);
  }

  /** Open ground (no trees, buildings or water in the way) between here and a nearby point. */
  private clearLine(x: number, z: number, maxDist: number) {
    if (dhypot(x - this.pos.x, z - this.pos.z) > maxDist) return false;
    const pf = this.def.domain === 'sea' ? this.game.seaPath : this.woods ? this.game.woodPath : this.key === 'colossus' ? this.game.heavyPath : this.game.landPath;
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
      this.path = [];
      this.inside = b;
      b.inside++;
      this.model.root.visible = false;
      this.ring.visible = false;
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
  private goAdjacent(b: Building, reach = 1) {
    const land = this.def.domain === 'land';
    const m = this.game.map;
    this.goTo(b.cx, b.cz, (tx, tz) => b.adjacentTile(tx, tz, reach) && (land ? m.landFree(tx, tz) : m.seaFree(tx, tz)));
  }

  private nearBuilding(b: Building, reach = 1.6) {
    return b.distTo(this.pos.x, this.pos.z) <= reach * TILE * 0.75 + this.radius;
  }

  // ---------------------------------------------------------------------------

  override damage(amount: number, from: Entity | null) {
    // the Pedlar's wagon is nobody's to hurt: no blow aims at it (Game.targetable), and no blast or lance takes it either
    if (this.key === 'pedlar') return;
    // Old Rowan is a walking wood: fire takes him twice as fast
    if (this.key === 'rowan' && isFire()) amount *= 2;
    super.damage(this.ward > 0 ? soak(this, amount) : amount, from);
    if (this.key === 'tusker' && !this.dead && isFire()) panic(this);
    if (from && from.faction === 'horn' && !this.dead && this.hp < this.maxHp * ROUT.below) routCheck(this, from);
  }

  protected override onDamaged(from: Entity | null) {
    if (this.dead || !from) return;
    if (this.team === this.game.localTeam) this.game.alertAttack(this, from);
    // workers caught in the open run for the nearest hall rather than fight
    if (this.isWorker && this.order.type === 'idle' && this.team !== NEUTRAL) {
      const home = this.game.players[this.team as Team].buildings.filter((b) => !b.dead && b.built && isSeat(b.key)).sort((a, b) => a.distTo(this.pos.x, this.pos.z) - b.distTo(this.pos.x, this.pos.z))[0];
      if (home && home.distTo(this.pos.x, this.pos.z) > 4) {
        this.command({ type: 'move', x: home.cx, z: home.cz + home.size });
        return;
      }
    }
    if (this.def.basic + this.def.piercing > 0 && !this.target && (this.order.type === 'idle' || this.order.type === 'standGround') && this.game.canHit(this, from)) {
      this.target = from;
    }
  }

  protected onDeath() {
    this.corpseT = this.def.domain === 'sea' ? 4 : 5.5;
    this.path = [];
    this.anim.moving = false;
    this.anim.attack = -1;
    this.anim.work = -1;
    if (this.inside instanceof Building) this.inside.inside = Math.max(0, this.inside.inside - 1);
    // a fallen Colossus's gallery climbs down out of the rubble; a sunk ship's passengers drown
    if (this.domain === 'land') this.dropPassengers();
    for (const p of this.passengers) {
      p.inside = null;
      p.hp = 0;
      p.dead = true;
      this.game.onDeath(p, null);
      p.dispose();
    }
    this.passengers = [];
    const g = this.game;
    if (this.def.domain === 'air') {
      this.anim.dead = 0.01;
    } else if (this.def.domain === 'sea' || this.key === 'siege') {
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
    this.model.root.visible = true;
  }

  // ---------------------------------------------------------------------------

  update(dt: number) {
    const a = this.anim;
    a.time += dt;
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
      this.sync(dt);
      return;
    }
    if (this.order.type === 'idle' && this.orderQueue.length) this.command(this.orderQueue.shift()!, true);
    if (this.key === 'councillor' || this.key === 'golem') wroughtTick(this, dt);
    if (this.key === 'tusker') tuskerTick(this, dt);
    else if (this.key === 'colossus') colossusTick(this, dt);
    else if (this.key === 'friar') hymnTick(this);
    else if (this.key === 'rowan') rowanTick(this, dt);
    // a Drawer left idle goes back to its round
    if (this.key === 'drawer' && this.order.type === 'idle') this.command({ type: 'draw' });
    if (this.autocast.size && (this.autoT -= dt) <= 0) this.tryAutocast();

    switch (this.order.type) {
      case 'idle':
        if (this.key === 'critter') this.wander(dt);
        else {
          this.acquire(dt, this.seeing * TILE, this.sight * TILE);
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
        this.acquire(dt, this.seeing * TILE, this.sight * TILE);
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
      case 'gather':
        this.updateGather(dt);
        break;
      case 'return':
        this.updateReturn(dt);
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
      case 'draw':
        draw(this, dt);
        break;
      case 'cast':
        this.updateCast(dt);
        break;
      case 'staff':
        this.updateStaff(dt);
        break;
      case 'board':
        this.updateBoard(dt);
        break;
      case 'unload':
        this.updateUnload(dt);
        break;
      case 'follow':
        this.updateFollow(dt);
        break;
    }
    this.updateAttack(dt);
    this.move(dt);
    this.sync(dt);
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

  /** `lit`: how far off a foe's lantern catches the eye after dark. */
  private acquire(dt: number, range: number, lit = range) {
    if (!this.canFight() || this.def.explodes) return;
    if (this.target && (this.target.dead || !this.game.targetable(this.target))) this.target = null;
    if (this.target) return;
    // a Herald picks no fights
    if (this.key === 'herald') return;
    this.scanT -= dt;
    if (this.scanT > 0) return;
    this.scanT = 0.3 + srand() * 0.15;
    this.target = this.game.findTarget(this, range, this.def.hitsAir, this.def.hitsGround, lit);
  }

  /** Effective attack reach in world units. */
  reach(t: Entity) {
    const r = this.stats.range;
    // separation holds land units (ra + rb) apart edge to edge, so a rider beside a footman must reach at least that far
    // (a Herald slips in at a corner too, where a building's round reach leaves a gap)
    if (r <= 1) return t.kind === 'unit' ? Math.max(1.05, this.radius + (t as Unit).radius + 0.15) : this.key === 'herald' ? 1.8 : 0.95;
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
      this.path = [];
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
    const moved = dhypot(t.pos.x - this.chaseGoal.x, t.pos.z - this.chaseGoal.z);
    if (this.repathT <= 0 && (moved > 2 || !this.moving)) {
      this.repathT = 0.7;
      this.chaseGoal.copy(t.pos);
      if (t instanceof Building && this.domain !== 'air') this.goAdjacent(t, Math.max(1, Math.floor(this.stats.range)));
      else if (this.domain !== 'air' && this.clearLine(t.pos.x, t.pos.z, 16)) {
        // a foe a few strides away in the open: charge straight at it, no search needed
        this.path = [{ x: t.pos.x, z: t.pos.z }];
        this.pathIdx = 0;
        this.stuckT = 0;
        this.lastPos.copy(this.pos);
      } else this.goTo(t.pos.x, t.pos.z);
    }
    return true;
  }

  /** Stunned (Captain Nell's charge): no moving and no striking for a while. */
  stun(seconds: number) {
    this.rootedUntil = Math.max(this.rootedUntil, this.game.time + seconds);
    this.cooldown = Math.max(this.cooldown, seconds);
    this.attackT = -1;
    this.path = [];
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
    this.path = [];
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
    const rage = (this.bloodrageUntil > g.time ? 2 : 1) * (this.team !== NEUTRAL && g.players[this.team as Team].bannerUntil > g.time ? 1.2 : 1) * g.companies.blow(this, t) * (this.faction === 'well' ? surge(this, t) : 1) * nightFury(this) * drummed(this);
    const pen = this.def.pierceArmor ?? 0;
    this.cooldown = this.def.cooldown / g.companies.haste(this);
    // a foe Captain Nell fought dirty misses its next blow
    if (g.companies.nell.misses(this)) return;
    this.revealUntil = g.time + 3;
    if (this.def.explodes) {
      this.explode();
      return;
    }
    // a Lurcher's spines run on through its target
    if (this.def.burrowStrike) {
      if (t && !t.dead && this.burrowed) g.swarm.spines(this, t, s.basic * rage, s.piercing * rage);
      return;
    }
    if (this.def.projectile === 'none') {
      if (!t || t.dead || !this.inRange(t)) return;
      // a Herald doesn't strike: it walks in
      if (this.key === 'herald') {
        if (t instanceof Building) heraldDeed(this, t);
        return;
      }
      const dmg = g.combat.roll(this, t, s.basic * rage, s.piercing * rage, pen);
      t.damage(dmg, this);
      if (this.key === 'lionknight') cleave(this, t, dmg);
      else if (this.key === 'tusker') sweep(this, t, dmg);
      t.aimPoint(tmp);
      if (g.isVisible(t)) {
        g.fx.hit(tmp, t.kind === 'building', this.faction);
        g.sound.play(this.key === 'worker' ? 'chop' : t.kind === 'building' ? 'thud' : 'clang', this.pos);
      }
      return;
    }
    // the Spout's jet scalds a whole line
    if (this.faction === 'well' && this.key === 'ranged' && t && !t.dead) return spout(this, t, s.basic * rage, s.piercing * rage);
    // where the shot is drawn from (view only: flight time and the landing point come from sim positions, Combat)
    this.model.root.updateMatrixWorld(true);
    this.model.muzzle.getWorldPosition(tmp);
    if (t && !t.dead) g.combat.launch(this, t, this.def.projectile, tmp, (e) => g.combat.roll(this, e, s.basic * rage, s.piercing * rage, pen), this.def.splash ?? 0);
    else if (this.groundTarget) g.combat.launchGround(this, this.groundTarget.x, this.groundTarget.z, this.def.projectile, tmp, s.basic * rage, this.def.splash ?? 1);
  }

  private face(x: number, z: number, dt: number) {
    const want = datan2(x - this.pos.x, z - this.pos.z);
    this.heading = rotateTowards(this.heading, want, (this.def.domain === 'land' ? 8 : 3) * dt);
  }

  // ---------------------------------------------------------------------------
  // Harvesting

  private depotFor(kind: 'gold' | 'lumber' | 'oil'): Building | null {
    const p = this.game.players[this.team as Team];
    let best: Building | null = null,
      bd = 1e9;
    for (const b of p.buildings) {
      if (!b.accepts(kind)) continue;
      if (this.domain === 'sea' && b.key !== 'shipyard' && b.key !== 'refinery') continue;
      if (this.domain === 'land' && b.key === 'shipyard' && kind !== 'lumber') continue;
      const d = b.distTo(this.pos.x, this.pos.z);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  private updateGather(dt: number) {
    const o = this.order as Extract<Order, { type: 'gather' }>;
    const g = this.game;
    const m = g.map;
    if (this.carry && this.gatherState !== 'toDepot') this.gatherState = 'toDepot';
    switch (this.gatherState) {
      case 'seek': {
        if (o.res === 'gold') {
          if (!o.source || o.source.dead || o.source.gold <= 0) {
            // a spent mine sends its miners to the next one nearby, never on a trek across the map
            const next = g.nearestMine(this.pos.x, this.pos.z);
            o.source = next && next.distTo(this.pos.x, this.pos.z) < 40 ? next : undefined;
          }
          if (!o.source) return this.idle();
          this.goAdjacent(o.source);
          this.gatherState = 'toSource';
        } else if (o.res === 'lumber') {
          const hint = o.tile !== undefined && o.tile >= 0 ? o.tile : -1;
          const hx = hint >= 0 ? hint % N : -1,
            hz = hint >= 0 ? (hint / N) | 0 : -1;
          const nearTree = (tx: number, tz: number) => {
            if (!m.landFree(tx, tz)) return false;
            for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (m.hasTree(tx + dx, tz + dz) && !m.occupied[(tz + dz) * N + tx + dx]) return true;
            return false;
          };
          if (hint >= 0 && m.hasTree(hx, hz)) this.goTo(tc(hx), tc(hz), (tx, tz) => Math.abs(tx - hx) <= 1 && Math.abs(tz - hz) <= 1 && m.landFree(tx, tz));
          else this.goTo(this.pos.x, this.pos.z, nearTree);
          if (!this.path.length && !this.adjacentTree()) return this.idle();
          this.gatherState = 'toSource';
        } else {
          if (!o.source || o.source.dead || !o.source.built) o.source = g.nearestRig(this) ?? undefined;
          if (!o.source) return this.idle();
          this.goAdjacent(o.source);
          this.gatherState = 'toSource';
        }
        break;
      }
      case 'toSource': {
        if (o.res === 'lumber') {
          const t = this.adjacentTree(o.tile);
          if (t >= 0 && (!this.moving || this.pathIdx >= this.path.length - 1)) {
            o.tile = t;
            this.path = [];
            this.gatherState = 'working';
            this.workT = 0;
          } else if (!this.moving) this.gatherState = 'seek';
          return;
        }
        const src = o.source;
        if (!src || src.dead || (o.res === 'gold' && src.gold <= 0)) {
          this.gatherState = 'seek';
          o.source = undefined;
          return;
        }
        if (this.nearBuilding(src)) {
          this.path = [];
          this.gatherState = 'working';
          this.workT = 0;
          if (o.res === 'gold') {
            this.inside = src;
            src.inside++;
            this.model.root.visible = false;
            this.ring.visible = false;
            g.deselect(this);
          }
        } else if (!this.moving) {
          this.repathT -= dt;
          if (this.repathT <= 0) {
            this.repathT = 1;
            this.goAdjacent(src);
          }
        }
        break;
      }
      case 'working': {
        if (o.res === 'lumber') {
          const tile = o.tile ?? -1;
          if (tile < 0 || !m.trees[tile]) {
            this.anim.work = -1;
            this.gatherState = 'seek';
            return;
          }
          this.face(tc(tile % N), tc((tile / N) | 0), dt);
          const prev = this.workT;
          this.workT += dt;
          this.anim.work = (this.workT % 0.9) / 0.9;
          if (Math.floor(prev / 0.9) !== Math.floor(this.workT / 0.9)) {
            g.forest.hit(tile);
            if (g.isVisible(this)) {
              tmp.set(tc(tile % N), m.heightAt(this.pos.x, this.pos.z) + 0.8, tc((tile / N) | 0));
              g.fx.chips(tmp);
              g.sound.play('chop', this.pos);
            }
          }
          if (this.workT >= 6) {
            this.anim.work = -1;
            g.fellTree(tile);
            this.carry = 'lumber';
            this.gatherState = 'toDepot';
          }
        } else if (o.res === 'oil') {
          this.workT += dt;
          if (this.workT >= 4) {
            const rig = o.source;
            if (rig) {
              rig.gold -= 100;
              if (rig.gold <= 0) {
                this.game.notify(this.team as Team, 'Oil platform has run dry', 'warn');
                rig.damage(rig.hp + 1, null);
              }
            }
            this.carry = 'oil';
            this.gatherState = 'toDepot';
          }
        }
        break;
      }
      case 'toDepot':
        this.deliver(dt, () => {
          this.gatherState = 'seek';
        });
        break;
    }
  }

  private adjacentTree(prefer?: number): number {
    const m = this.game.map;
    const tx = toTile(this.pos.x),
      tz = toTile(this.pos.z);
    if (prefer !== undefined && prefer >= 0 && m.trees[prefer] && Math.abs((prefer % N) - tx) <= 1 && Math.abs(((prefer / N) | 0) - tz) <= 1) return prefer;
    let best = -1,
      bd = 1e9;
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!m.hasTree(tx + dx, tz + dz)) continue;
        const t = (tz + dz) * N + tx + dx;
        const d = dhypot(tc(tx + dx) - this.pos.x, tc(tz + dz) - this.pos.z);
        if (d < bd) {
          bd = d;
          best = t;
        }
      }
    return best;
  }

  /** Walk cargo to a depot; call done() after depositing. */
  private deliver(dt: number, done: () => void) {
    if (!this.carry) return done();
    const depot = this.depotFor(this.carry);
    if (!depot) {
      this.path = [];
      return;
    }
    if (this.nearBuilding(depot, this.domain === 'sea' ? 2.2 : 1.6)) {
      this.path = [];
      this.game.players[this.team as Team].deposit(this.carry, this.carry === 'oil' && depot.key === 'refinery' ? 125 : 100);
      if (this.team === this.game.localTeam) this.game.fx.coin(depot, this.carry);
      this.carry = null;
      done();
      return;
    }
    if (!this.moving) {
      this.repathT -= dt;
      if (this.repathT <= 0) {
        this.repathT = 1;
        this.goAdjacent(depot, this.domain === 'sea' ? 2 : 1);
      }
    }
  }

  private updateReturn(dt: number) {
    if (!this.carry) {
      if (this.lastGather) this.command(this.lastGather);
      else this.idle();
      return;
    }
    this.deliver(dt, () => {
      if (this.lastGather) this.command(this.lastGather);
      else this.idle();
    });
  }

  private updateInside(dt: number) {
    const b = this.inside as Building;
    if (b.dead) {
      this.inside = null;
      this.model.root.visible = true;
      this.idle();
      return;
    }
    if (this.order.type === 'gather' && this.order.res === 'gold') {
      this.workT += dt;
      if (this.workT >= 2.2) {
        const take = Math.min(100, b.gold);
        b.gold -= take;
        b.inside = Math.max(0, b.inside - 1);
        this.carry = 'gold';
        this.gatherState = 'toDepot';
        const depot = this.depotFor('gold');
        this.inside = null;
        const spot = this.game.freeTileNear(b, 'land', depot ? depot.pos : this.pos);
        if (spot) this.pos.set(spot.x, this.game.map.heightAt(spot.x, spot.z), spot.z);
        this.model.root.visible = true;
        if (b.gold <= 0) this.game.depleteMine(b);
        this.sync(0);
      }
    } else if (this.order.type === 'build') {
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
          const free = this.domain === 'sea' ? (x: number, z: number) => m.seaFree(x, z) : (x: number, z: number) => m.landFree(x, z);
          this.goTo(cx, cz, (tx, tz) => tx >= o.tx - 1 && tx <= o.tx + def.size && tz >= o.tz - 1 && tz <= o.tz + def.size && free(tx, tz));
          if (!this.path.length && dist > TILE * 3) {
            g.notify(this.team as Team, 'Cannot reach building site', 'warn');
            this.idle();
          }
        }
      }
      return;
    }
    this.path = [];
    // resuming an existing site? (asked once there, not every step of the walk)
    let b: Building | null = g.siteAt(o.tx, o.tz, this.team as Team);
    const resumed = !!b;
    if (!b) {
      const p = g.players[this.team as Team];
      // a new site: only a worker (or Ashlar, laying her grid) raises one, of what its people build, once they may
      const menu = BUILD_MENU[this.faction];
      const may = (this.isWorker || (this.key === 'councillor' && o.key === 'conduit')) && (menu.basic.includes(o.key) || menu.advanced.includes(o.key)) && p.meets(def.requires);
      if (!may) return this.idle();
      const ok = g.canPlace(this.team as Team, o.key, o.tx, o.tz, this);
      if (!ok) {
        g.notify(this.team as Team, 'Cannot build there', 'warn');
        return this.idle();
      }
      const lack = p.lacking(def.cost);
      if (lack) {
        g.notify(this.team as Team, notEnough(p.faction, lack), 'warn');
        return this.idle();
      }
      p.spend(def.cost);
      b = g.startConstruction(o.key, this.team as Team, o.tx, o.tz);
      if (o.key === 'colossus') colossusLaid(b);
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
      if (b.key === 'colossus' && assistColossus(b, dt)) {
        this.face(b.cx, b.cz, dt);
        this.anim.work = ((this.workT += dt) % 0.8) / 0.8;
        if (!b.built && !b.dead) return;
      }
      return this.idle();
    }
    b.builder = this;
    this.inside = b;
    this.model.root.visible = false;
    this.ring.visible = false;
    g.deselect(this);
  }

  private updateRepair(dt: number) {
    const o = this.order as Extract<Order, { type: 'repair' }>;
    const b = o.target;
    const g = this.game;
    if (b.dead || b.hp >= b.maxHp || !b.built) {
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
    this.path = [];
    this.face(b.cx, b.cz, dt);
    this.workT += dt;
    this.anim.work = (this.workT % 0.8) / 0.8;
    if (this.workT >= 0.5) {
      this.workT = 0;
      const p = g.players[this.team as Team];
      // Lionguard serfs are the Vale's best masons
      const hp = Math.min(b.maxHp - b.hp, Math.max(4, b.maxHp * 0.012) * (this.faction === 'crown' ? 1.5 : 1));
      const k = (hp / b.maxHp) * 0.3;
      const cost = { gold: Math.ceil(b.def.cost.gold * k), lumber: Math.ceil(b.def.cost.lumber * k), oil: 0 };
      if (!p.canAfford(cost)) {
        g.notify(p.team, 'Not enough gold to repair', 'warn');
        return this.idle();
      }
      p.spend(cost);
      b.hp += hp;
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
    this.path = [];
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
    // where the shot is drawn from (view only: flight time and the landing point come from sim positions, Combat)
    this.model.root.updateMatrixWorld(true);
    this.model.muzzle.getWorldPosition(tmp);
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
      this.path = [];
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
  // Transports

  private updateBoard(dt: number) {
    const o = this.order as Extract<Order, { type: 'board' }>;
    const t = o.transport;
    // the Colossus's gallery takes Lionguard longbowmen only
    if (t.dead || t.team !== this.team || t.passengers.length >= (t.def.capacity ?? 0) || (t.key === 'colossus' && (this.key !== 'ranged' || this.faction !== 'crown'))) return this.idle();
    const d = dhypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
    if (d < 6.5 || (d < 9 && !this.moving && !t.moving)) {
      t.passengers.push(this);
      this.inside = t;
      this.model.root.visible = false;
      this.ring.visible = false;
      this.path = [];
      this.order = { type: 'idle' };
      this.game.deselect(this);
      return;
    }
    this.repathT -= dt;
    if (this.repathT <= 0 || !this.moving) {
      this.repathT = 1;
      const m = this.game.map;
      const ttx = toTile(t.pos.x),
        ttz = toTile(t.pos.z);
      this.goTo(t.pos.x, t.pos.z, (x, z) => m.landFree(x, z) && Math.abs(x - ttx) <= 2 && Math.abs(z - ttz) <= 2);
      // bring an idle transport to the nearest shore by us
      if (t.domain === 'sea' && t.order.type === 'idle' && !t.moving) {
      const ux = toTile(this.pos.x),
          uz = toTile(this.pos.z);
        t.goTo(this.pos.x, this.pos.z, (x, z) => {
          if (!m.seaFree(x, z) || dhypot(x - ux, z - uz) > 6) return false;
          for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (m.isLandTile(x + dx, z + dz)) return true;
          return false;
        });
      }
    }
  }

  /** Everyone carried climbs out onto the land around it (the Colossus's gallery). */
  private dropPassengers() {
    const g = this.game;
    const out = this.passengers;
    this.passengers = [];
    for (const p of out) {
      const spot = g.landNear(this.pos.x, this.pos.z, 4);
      p.inside = null;
      if (spot) p.pos.set(spot.x, g.map.heightAt(spot.x, spot.z), spot.z);
      p.model.root.visible = true;
      p.command({ type: 'idle' });
    }
  }

  /** Transport: move next to the shore near (x,z) and drop everyone. */
  private updateUnload(dt: number) {
    const o = this.order as Extract<Order, { type: 'unload' }>;
    const g = this.game;
    const m = g.map;
    if (!this.passengers.length) return this.idle();
    // the Colossus lets its gallery down where it stands
    if (this.domain === 'land') {
      this.dropPassengers();
      this.order = { type: 'idle' };
      return;
    }
    const coastal = (tx: number, tz: number) => {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (m.landFree(tx + dx, tz + dz)) return true;
      return false;
    };
    const tx = toTile(this.pos.x),
      tz = toTile(this.pos.z);
    const near = dhypot(o.x - this.pos.x, o.z - this.pos.z) < 14;
    if (coastal(tx, tz) && (near || (this.dockTile === 1 && !this.moving))) {
      this.dockTile = 0;
      this.path = [];
      const out = this.passengers;
      this.passengers = [];
      for (const p of out) {
        const spot = g.landNear(this.pos.x, this.pos.z, 4);
        p.inside = null;
        if (spot) p.pos.set(spot.x, m.heightAt(spot.x, spot.z), spot.z);
        p.model.root.visible = true;
        p.command({ type: 'idle' });
        if (spot) p.goTo(spot.x + srange(-1, 1), spot.z + srange(-1, 1));
      }
      this.order = { type: 'idle' };
      return;
    }
    if (!this.moving) {
      this.repathT -= dt;
      if (this.repathT <= 0) {
        this.repathT = 1.5;
        const gx = toTile(o.x),
          gz = toTile(o.z);
        this.goTo(o.x, o.z, (x, z) => m.seaFree(x, z) && coastal(x, z) && dhypot(x - gx, z - gz) < 7);
        if (!this.path.length) this.goTo(o.x, o.z, (x, z) => m.seaFree(x, z) && coastal(x, z));
        this.dockTile = 1;
        if (!this.path.length) {
          g.notify(this.team as Team, 'Cannot find a landing site', 'warn');
          this.idle();
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Locomotion

  private move(dt: number) {
    const g = this.game;
    let want = 0;
    // Thornwild: quicker at dusk and dawn, slowed pushing through woods; roots hold anyone fast
    const speedMul = (this.bloodrageUntil > g.time ? 1.25 : 1) * (this.strideUntil > g.time ? 1.4 : 1) * (this.faction === 'wild' && this.team !== NEUTRAL && twilight(g) ? 1.2 : 1) * g.companies.slow(this) * g.rime.moveMul(this) * (this.faction === 'well' ? overcharge(g) : 1) * TILE;
    if (this.moving) {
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
          const goal = this.path[this.path.length - 1];
          if (dhypot(goal.x - this.pos.x, goal.z - this.pos.z) < 2.5 + this.radius * 2) {
            this.path = [];
            this.pathIdx = 0;
          } else this.goTo(goal.x, goal.z);
        }
      }
    }
    const accel = this.def.domain === 'land' ? 40 : 3;
    this.speed = this.speed < want ? Math.min(want, this.speed + accel * dt) : Math.max(want, this.speed - accel * 2 * dt);
    let nx = this.pos.x + dsin(this.heading) * this.speed * dt;
    let nz = this.pos.z + dcos(this.heading) * this.speed * dt;

    // separation
    let sx = 0,
      sz = 0;
    // near(): nothing in this loop queries again, so the shared array is safe
    for (const o of g.spatial.near(this.pos.x, this.pos.z, this.radius + 2.2)) {
      if (o === this || o.kind !== 'unit' || o.dead) continue;
      const u = o as Unit;
      if (u.hidden || u.def.domain !== this.def.domain) continue;
      // a Great Tusker walks through foot soldiers (they are shoved aside by their own spacing)
      if (this.key === 'tusker' && u.def.radius <= 0.5) continue;
      const ox = nx - u.pos.x,
        oz = nz - u.pos.z;
      const d = dhypot(ox, oz);
      // sprites are a full tile wide: keep land units nearly shoulder-to-shoulder, not stacked
      const min = (this.radius + u.radius) * (this.def.domain === 'land' ? 2.0 : 1);
      if (d < min && d > 1e-4) {
        // fighters still give each other room (a melee stays a readable ring, not a pile)
        const push = (min - d) * (u.moving && !this.moving ? 0.8 : 0.5) * (this.anim.work >= 0 ? 0.6 : 1);
        sx += (ox / d) * push;
        sz += (oz / d) * push;
      } else if (d <= 1e-4) {
        sx += srange(-0.1, 0.1);
        sz += srange(-0.1, 0.1);
      }
    }
    const maxPush = 3 * dt;
    const pl = dhypot(sx, sz);
    if (pl > maxPush) {
      sx *= maxPush / pl;
      sz *= maxPush / pl;
    }
    nx += sx;
    nz += sz;

    if (this.def.domain !== 'air') {
      const m = g.map;
      const free = this.def.domain === 'sea' ? (x: number, z: number) => m.seaFree(toTile(x), toTile(z)) : this.woods ? (x: number, z: number) => m.woodFree(toTile(x), toTile(z)) : (x: number, z: number) => m.landFree(toTile(x), toTile(z));
      if (free(this.pos.x, this.pos.z) && !free(nx, nz)) {
        if (free(nx, this.pos.z)) nz = this.pos.z;
        else if (free(this.pos.x, nz)) nx = this.pos.x;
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
    if (this.anim.moving && g.isVisible(this)) {
      if (this.def.domain === 'sea') {
        this.wakeT -= dt;
        if (this.wakeT <= 0) {
          this.wakeT = 0.1;
          tmp.set(-dsin(this.heading), 0, -dcos(this.heading)).multiplyScalar(this.radius * 1.2).add(this.pos);
          g.fx.wake(tmp);
        }
      } else if (this.key === 'cavalry' || this.key === 'siege') {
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

  /** The root follows the sim (shots are drawn from its muzzle); the rest of the unit's look is `draw`. */
  sync(_dt: number) {
    this.model.root.position.copy(this.pos);
  }

  /** Pose the sprite for this drawn frame (the frame loop's; never the sim's: headless games skip it). */
  draw(dt: number) {
    if (this.removed) return;
    if (this.dead) {
      if (this.corpseT > 0) this.model.animate(dt, this.anim);
      return;
    }
    if (this.hidden) return;
    const sea = this.def.domain === 'sea';
    this.ring.position.set(this.pos.x, this.pos.y - (sea ? this.ring.scale.y * 0.35 : 0.15), this.pos.z + 0.01);
    this.anim.carry = this.carry;
    this.anim.cargo = this.passengers.length;
    this.anim.heading = this.heading;
    this.model.animate(dt, this.anim);
    // your own hidden Thornwild show faintly so you can still find them (at 0.62 they were ghosts on the woods'
    // edge, grey-green on grey-green; a light fade keeps the cue and the figure)
    // (not a flyer: drawn high over open ground, its veil read as a see-through glitch in battle reviews)
    const veil = this.concealed && this.def.domain !== 'air' && this.team === this.game.localTeam && !this.game.opts.spectate ? 0.8 : 1;
    this.model.sprite!.opacity = veil;
    if (this.rootedUntil > this.game.time && Math.random() < dt * 6 && this.game.isVisible(this)) this.game.fx.magicMote(this.pos, 'wild');
    if ((this.frozenUntil > this.game.time ? 8 : this.chillUntil > this.game.time ? this.chill : 0) * dt > Math.random() && this.game.isVisible(this)) this.game.fx.magicMote(this.pos, 'rime');
    if (this.bloodrageUntil > this.game.time && Math.random() < dt * 8 && this.game.isVisible(this)) {
      this.aimPoint(tmp2);
      this.game.fx.rageMote(tmp2);
    }
  }

  private updateCorpse(dt: number) {
    const a = this.anim;
    if (this.corpseT <= 0) return;
    this.corpseT -= dt;
    a.dead = Math.min(1, a.dead + dt * (this.def.domain === 'sea' ? 0.25 : 1.2));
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
      this.model.root.position.y = this.pos.y;
    }
    if (this.def.domain === 'sea' && this.corpseT < 3.5) this.model.root.visible = Math.floor(this.corpseT * 8) % 2 === 0 || this.corpseT > 1.5;
    if (this.corpseT <= 0) {
      // the sim lets the dead go here; the drawn body lingers on the field, then leaves its bones (view only)
      const bones = this.def.domain === 'land' && this.key !== 'siege';
      if (!this.game.opts.headless && this.def.domain !== 'sea') {
        const at = this.pos.clone();
        leaveCorpse(this.game.scene, this.model.sprite!, bones ? () => this.game.fx.bones(at) : null);
      } else if (bones) this.game.fx.bones(this.pos);
      this.dispose();
    }
  }
}
