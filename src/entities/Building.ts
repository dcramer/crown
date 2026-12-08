import { Vec3 } from '../core/vec';
import { buildingDef, unitDef, RESEARCH, type BuildingDef, type BuildingKey, type Cost, type Make, type ResearchKey, type Team, type UnitKey, buildingName, UNIT_NAMES, NEUTRAL, type Side } from '../core/defs';
import type { Game } from '../core/Game';
import { Entity, newAnim } from './Entity';
import { N, TILE } from '../world/GameMap';
import { rand, rotateTowards, angleDiff } from '../core/util';
import { Unit } from './Unit';
import { sentryHaste } from '../core/Lionguard';
import { SWARM } from '../core/Swarm';
import { flows } from '../core/Flow';
import { HEAL, growthRate, root } from '../core/Wild';
import { COLOSSUS, ashlarReady, colossusRise, drawShot, markExactor, powered } from '../core/Well';
import { wardstoneTick } from '../core/Ward';
import { stormStrike } from '../core/Tuskborn';
import { datan2, dhypot } from '../core/dmath';
import { buildingHeight } from '../core/stature';

export interface QueueItem {
  kind: 'unit' | 'research' | 'upgrade';
  key: UnitKey | ResearchKey | BuildingKey;
  progress: number;
  time: number;
  cost: Cost;
  started: boolean;
}

const tmp = new Vec3();
/** Seconds a destroyed building takes to come down (render/Looks.ts sinks it over them). */
export const DYING = 1.4;

export class Building extends Entity {
  readonly kind = 'building' as const;
  key: BuildingKey;
  def: BuildingDef;
  readonly tx: number;
  readonly tz: number;
  readonly size: number;
  readonly cx: number;
  readonly cz: number;
  readonly baseY: number;
  built = false;
  progress = 0;
  builder: Unit | null = null;
  queue: QueueItem[] = [];
  /** A Rimeswarm Maw's larvae (-1 until it first works) and the growth toward the next (Swarm.ts). */
  larvae = -1;
  larvaT = 0;
  /** A Supreme Council Ward Generator's pool, and when it was last struck (Ward.ts `wardstoned`). */
  shield = 0;
  shieldHit = -1e9;
  rally: Vec3 | null = null;
  gold = 0;
  /** A Council Mass Exactor raised to Mark II (Well.ts markExactor). */
  mark2 = false;
  inside = 0;
  facing = 0;
  /** Free Companies: packing up into a camp wagon since this time (Companies.ts); production pauses. */
  packAt = -1;
  readonly anim = newAnim();
  /** Seconds left of its fall once destroyed (render/Looks.ts flickers it out). */
  dying = 0;
  private boomT = 0;
  private cooldown = 0;
  private target: Entity | null = null;
  private scanT = 0;
  private turretYaw = 0;
  /** A thicket withers away at this time. */
  expireAt = -1;
  /** Thornwild: cached growth rate of a planted seed (trees nearby speed it). */
  private growT = 0;
  private grow = 1;

  constructor(game: Game, key: BuildingKey, team: Side, faction: Make, tx: number, tz: number, built: boolean) {
    const def = buildingDef(faction, key);
    super(game, team, faction);
    this.key = key;
    this.def = def;
    this.tx = tx;
    this.tz = tz;
    this.size = def.size;
    this.cx = (tx + def.size / 2) * TILE;
    this.cz = (tz + def.size / 2) * TILE;
    this.baseY = def.placement === 'land' ? this.footprintHeight() : -0.12;
    this.pos.set(this.cx, this.baseY, this.cz);
    this.maxHp = def.hp;
    this.hp = built ? def.hp : Math.max(1, def.hp * 0.1);
    this.built = built;
    this.progress = built ? 1 : 0;
    // a farm turns by where it stands: varied, yet the same on every machine (no random draw in the sim)
    if (key === 'farm') this.facing = ((tx * 7 + tz * 13) & 3) * (Math.PI / 2);
    // a bridge's marker stands on the deck it guards and must not block it
    // (an aether pool lies on open ground and blocks nothing)
    if (key !== 'bridge') this.setOccupancy(1);
    // hashed plot variant, mixed before the modulo (unmixed, the low bits of tx and tz decided it, and
    // farms laid out on a regular grid round a hall came out the same plot)
    if (key === 'farm') {
      let h = Math.imul(tx, 73856093) ^ Math.imul(tz, 19349663);
      h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
      this.setLinks(1 + ((h ^ (h >>> 13)) >>> 0) % 12);
    }
  }

  get name() {
    return buildingName(this.faction, this.key, this.team === NEUTRAL ? undefined : this.game.players[this.team as Team]?.researched);
  }
  get radius() {
    return (this.size * TILE) / 2;
  }
  get height() {
    return buildingHeight(this.faction, this.key);
  }
  get armor() {
    return this.def.armor;
  }
  get sight() {
    return this.built ? this.def.sight + this.game.gnash.radar(this) : 2;
  }
  get neutral() {
    return this.team === NEUTRAL;
  }
  get producing() {
    return this.queue.length > 0;
  }

  private footprintHeight() {
    let s = 0,
      n = 0;
    for (let z = 0; z <= this.size; z++)
      for (let x = 0; x <= this.size; x++) {
        s += this.game.map.heightAt((this.tx + x) * TILE, (this.tz + z) * TILE);
        n++;
      }
    return s / n;
  }

  setOccupancy(delta: 1 | -1) {
    const occ = this.game.map.occupied,
      walls = this.game.map.walls;
    for (let z = this.tz; z < this.tz + this.size; z++)
      for (let x = this.tx; x < this.tx + this.size; x++) {
        if (x < 0 || z < 0 || x >= N || z >= N) continue;
        occ[z * N + x] = Math.max(0, occ[z * N + x] + delta);
        if (this.key === 'wall') walls[z * N + x] = Math.max(0, walls[z * N + x] + delta);
      }
    this.game.map.version++; // walkability changed: shared flow fields are stale
  }

  /** A bridge is burnt, not destroyed: it breaks at zero and can be rebuilt. */
  broken = false;
  override damage(amount: number, from: Entity | null) {
    if (this.key === 'bridge') {
      if (this.broken) return;
      if (this.hp - amount <= 0) {
        this.hp = 1;
        this.broken = true;
        this.game.sites.breakBridge(this);
        return;
      }
    }
    super.damage(amount, from);
  }

  /** A thicket's thorns fall away (no rubble, no loss counted). */
  wither() {
    if (this.dead) return;
    this.hp = 0;
    this.dead = true;
    this.setSelected(false);
    this.game.deselect(this);
    this.setOccupancy(-1);
    if (this.game.isVisible(this)) {
      tmp.set(this.cx, this.baseY + 0.5, this.cz);
      this.game.fx.chips(tmp);
    }
    this.dispose();
  }

  /** Send the crew of a works (or well) back out: all of it, or `n` of it. */
  releaseCrew(n = Infinity) {
    for (const u of this.game.players[this.team as Team]?.units ?? []) {
      if (n <= 0) break;
      if (u.dead || u.inside !== this) continue;
      n--;
      u.ejectFrom(this);
      u.command({ type: 'idle' });
    }
  }

  occupiesTile(tx: number, tz: number) {
    return tx >= this.tx && tx < this.tx + this.size && tz >= this.tz && tz < this.tz + this.size;
  }

  /** Tile is in the ring just outside the footprint. */
  adjacentTile(tx: number, tz: number, reach = 1) {
    return tx >= this.tx - reach && tx < this.tx + this.size + reach && tz >= this.tz - reach && tz < this.tz + this.size + reach && !this.occupiesTile(tx, tz);
  }

  override distTo(x: number, z: number) {
    const x0 = this.tx * TILE,
      x1 = (this.tx + this.size) * TILE,
      z0 = this.tz * TILE,
      z1 = (this.tz + this.size) * TILE;
    return dhypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
  }

  override aimPoint(out: Vec3, r: () => number = Math.random) {
    const S = this.size * TILE;
    return out.set(this.cx + (r() - 0.5) * 0.6 * S, this.baseY + this.height * (0.2 + r() * 0.25), this.cz + (r() - 0.5) * 0.6 * S);
  }

  /** Called by the builder each frame. */
  construct(dt: number) {
    if (this.built || this.dead) return;
    let d = dt / this.def.time;
    if (flows(this.faction, this.team)) d *= this.game.flow.pay(this.team as Team, this.def.cost, d);
    this.progress = Math.min(1, this.progress + d);
    this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.9 * d);
    // a rising Colossus is only scaffold: a quarter of what walks out of it
    if (this.key === 'colossus') this.hp = Math.min(this.hp, this.maxHp * COLOSSUS.scaffold);
    // (the Supreme Council's works raise no dust: their beams lay them, sparking at the weld: fx/Beams.ts)
    if (this.faction !== 'well' && Math.random() < dt * 6 && this.game.isVisible(this)) {
      tmp.set(this.cx + rand(-0.5, 0.5) * this.size * TILE, this.baseY + rand(0.2, 1.5), this.cz + rand(-0.5, 0.5) * this.size * TILE);
      if (this.faction === 'wild') {
        if (Math.random() < 0.35) this.game.fx.magicMote(tmp, 'wild');
      } else {
        // sparks where the hammers fall, on the frame; dust kicked up at its foot (stood at the same height, it
        // hung in the air over the site)
        if (Math.random() < 0.5) this.game.fx.sparks(tmp, 2);
        tmp.y = this.baseY;
        tmp.z = this.cz + rand(0, 0.5) * this.size * TILE;
        this.game.fx.dust(tmp, 1.2);
      }
    }
    if (this.progress >= 1) this.finish();
  }

  finish() {
    this.built = true;
    this.progress = 1;
    this.game.onBuildingComplete(this);
    // the Colossus's scaffold falls away and it walks
    if (this.key === 'colossus') colossusRise(this);
  }

  cancelConstruction() {
    if (this.built) return;
    if (flows(this.faction, this.team)) this.game.flow.refund(this.team as Team, this.def.cost, this.progress, 0.75);
    else this.game.players[this.team as Team]?.refund(this.def.cost, 0.75);
    this.game.swarm.unmorph(this);
    this.hp = 0;
    this.dead = true;
    this.game.onDeath(this, null);
    this.onDeath();
  }

  // -- production -----------------------------------------------------------

  canQueue(): boolean {
    return this.built && !this.dead && this.queue.length < (this.game.swarm.isMaw(this) ? SWARM.queue : 5);
  }

  /** Why this can't be queued here now, or its price. Changes nothing. */
  private queueCheck(kind: QueueItem['kind'], key: QueueItem['key']): string | { cost: Cost; time: number } {
    const p = this.game.players[this.team as Team];
    if (!p || !this.canQueue()) return 'Queue full';
    let cost: Cost, time: number;
    // only what this building offers (a forged command could name anything)
    const offers = kind === 'unit' ? this.def.trains : kind === 'research' ? this.def.researches : this.def.upgradesTo;
    if (!offers?.includes(key as never)) return 'Not here';
    if (kind === 'unit') {
      const d = unitDef(p.faction, key as UnitKey);
      if (!p.meets(d.requires)) return 'Requirements not met';
      if (key === 'councillor' && !ashlarReady(this.game, p.team)) return 'Ashlar cannot be woken yet';
      if (key === 'oldtusk' && p.faction === 'horn' && this.game.gnash.rukPending(p.team)) return 'The Prophet is already on her way back';
      if (d.hero && (p.units.some((u) => !u.dead && u.key === key) || p.buildings.some((b) => !b.dead && b.queue.some((q) => q.key === key)))) return `Only one ${UNIT_NAMES[p.faction][key as UnitKey]} may walk the land`;
      cost = d.cost;
      time = d.time;
    } else if (kind === 'research') {
      const r = RESEARCH[key as ResearchKey];
      if (r.local ? this.mark2 || this.queue.some((q) => q.key === key) : p.researched.has(r.key) || this.game.researching(p.team, r.key)) return 'Already researched';
      if (!p.meets(r.requires)) return 'Requirements not met';
      cost = r.cost;
      time = r.time;
    } else {
      const d = buildingDef(p.faction, key as BuildingKey);
      // a Maw's cocoons don't hold up its tier
      if (this.game.swarm.isMaw(this) ? this.queue.some((q) => q.kind !== 'unit') : this.queue.length) return 'Busy';
      if (!p.meets(d.requires)) return 'Requirements not met';
      cost = d.cost;
      time = d.time;
    }
    // the Supreme Council pay as it rises (Flow.ts): nothing need be in hand to start
    const lack = flows(p.faction, this.team) ? null : p.lacking(cost);
    if (lack) return `Not enough ${lack === 'oil' ? 'aether' : lack}`;
    return { cost, time };
  }

  /** Why `enqueue` would refuse this now, or null. */
  queueError(kind: QueueItem['kind'], key: QueueItem['key']): string | null {
    const c = this.queueCheck(kind, key);
    return typeof c === 'string' ? c : null;
  }

  enqueue(kind: QueueItem['kind'], key: QueueItem['key']): string | null {
    const c = this.queueCheck(kind, key);
    if (typeof c === 'string') return c;
    if (!flows(this.faction, this.team)) this.game.players[this.team as Team].spend(c.cost);
    this.queue.push({ kind, key, progress: 0, time: c.time, cost: c.cost, started: false });
    return null;
  }

  cancelQueue(index: number) {
    const it = this.queue[index];
    if (!it) return;
    this.queue.splice(index, 1);
    if (flows(this.faction, this.team)) this.game.flow.refund(this.team as Team, it.cost, it.progress);
    else this.game.players[this.team as Team]?.refund(it.cost);
    this.game.swarm.cancelled(this, it);
  }

  private updateQueue(dt: number) {
    if (this.game.swarm.isMaw(this)) return this.game.swarm.updateQueue(this, dt);
    const it = this.queue[0];
    if (!it) return;
    const p = this.game.players[this.team as Team];
    if (it.kind === 'unit' && !it.started) {
      const d = unitDef(p.faction, it.key as UnitKey);
      // (a squad's men all eat: Company.ts)
      const food = d.food * (d.squad ?? 1);
      if (p.foodUsed + food > p.foodCap) {
        this.game.warnFood(p.team);
        return;
      }
    }
    if (!it.started && it.kind === 'unit') p.foodStale = true;
    it.started = true;
    it.progress += (dt / it.time) * (flows(this.faction, this.team) ? this.game.flow.pay(this.team as Team, it.cost, dt / it.time) : 1);
    if (it.progress < 1) return;
    this.queue.shift();
    this.finishOrder(it);
  }

  /** Work on the queue from beside it (a Council Ingeneer assisting, Assist.ts), while the building may work. */
  assistQueue(dt: number) {
    if (this.built && !this.dead && this.packAt < 0 && (this.faction !== 'well' || powered(this))) this.updateQueue(dt);
  }

  /** A finished order: the unit steps out, the research is known, or the building becomes its upgrade. */
  finishOrder(it: QueueItem) {
    const p = this.game.players[this.team as Team];
    if (it.kind === 'unit') this.game.spawnTrained(this, it.key as UnitKey);
    else if (it.kind === 'research' && RESEARCH[it.key as ResearchKey].local) markExactor(this);
    else if (it.kind === 'research') {
      p.researched.add(it.key as ResearchKey);
      this.game.onResearched(p.team, it.key as ResearchKey);
    } else this.upgradeTo(it.key as BuildingKey);
  }

  /** Wall connection bitmask (N=1 E=2 S=4 W=8). */
  links = 0;

  setLinks(links: number) {
    if (!this.dead) this.links = links;
  }

  private upgradeTo(key: BuildingKey) {
    const frac = this.hp / this.maxHp;
    this.key = key;
    this.def = buildingDef(this.faction, key);
    this.maxHp = this.def.hp;
    this.hp = Math.max(this.hp, this.maxHp * frac);
    this.game.onUpgraded(this);
  }

  // -- update ---------------------------------------------------------------

  update(dt: number) {
    const g = this.game;
    this.anim.time += dt;
    if (this.dead) {
      this.updateDying(dt);
      return;
    }
    if (this.expireAt > 0 && g.time > this.expireAt) return this.wither();
    if (!this.built) {
      // the Night Elms' buildings grow by themselves once planted (faster near trees), and a Drain becomes its
      // building; an ancient rooting from a walk takes its own time (Companies.ts)
      if ((this.faction === 'wild' || this.faction === 'rime') && this.team !== NEUTRAL && !g.companies.settingUp(this)) {
        this.growT -= dt;
        if (this.growT <= 0) {
          this.growT = 3;
          this.grow = this.faction === 'rime' ? 1 : growthRate(this);
        }
        this.construct(dt * this.grow);
      }
      return;
    }
    // and once grown they mend themselves when left alone
    if (this.faction === 'wild' && this.team !== NEUTRAL && this.key !== 'thicket' && this.hp < this.maxHp && g.time - this.lastHitTime > HEAL.after) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * HEAL.rate * dt);
    this.anim.work = this.producing || (this.key === 'goldmine' && this.inside > 0) ? 0 : -1;
    // a Wellwrought building off the grid pauses its work and its weapon falls silent
    const live = this.faction !== 'well' || powered(this);
    // a Gnash side short of power works at half speed, and its defences fall silent (Gnash.ts)
    if (this.packAt < 0 && live) this.updateQueue(dt * g.gnash.rate(this));
    if (this.def.weapon && live && !g.gnash.silent(this)) this.updateTower(dt);
    if (this.key === 'wardstone') {
      // off the grid a Ward Generator's dome falls and it drinks nothing
      if (live) wardstoneTick(this, dt);
      else this.shield = 0;
    }
  }

  private updateTower(dt: number) {
    const w = this.def.weapon!;
    const g = this.game;
    this.cooldown -= dt;
    // inside a whiteout a tower falls silent, and one a Herald visited is blind for a while
    if (g.rime.silenced(this)) return;
    if (this.target && (this.target.dead || this.target.distTo(this.cx, this.cz) > w.range * TILE + 1 || !g.targetable(this.target))) this.target = null;
    this.scanT -= dt;
    if (!this.target && this.scanT <= 0) {
      this.scanT = 0.35;
      this.target = g.findTarget(this, w.range * TILE, w.hitsAir, true);
    }
    const t = this.target;
    if (!t) return;
    const desired = datan2(t.pos.x - this.cx, t.pos.z - this.cz);
    this.turretYaw = rotateTowards(this.turretYaw, desired, 3 * dt);
    if (this.cooldown > 0 || Math.abs(angleDiff(this.turretYaw, desired)) > 0.3) return;
    // a Spillgate spends aether on every shot; the Obelisk of Night charges before every bolt
    if (this.faction === 'well' && !drawShot(this)) return;
    if (this.faction === 'horn' && this.key === 'guardtower' && !g.gnash.charged(this, t, dt)) return;
    // a ley storm throws a tower's aim off (the Wellwrought's never misfire: the storm is theirs)
    this.cooldown = (w.cooldown * (this.game.storm === 'raging' && this.faction !== 'well' ? 1.6 : 1)) / sentryHaste(this);
    // the Storm Totem: lightning that leaps through packed ranks, paid for in aether
    if (this.faction === 'horn' && this.key === 'cannontower') {
      stormStrike(this, t);
      return;
    }
    if (w.projectile === 'none') {
      // the Briar Ward: roots burst up under the foe and hold it fast
      t.damage(g.combat.roll(this, t, w.basic, w.piercing), this);
      if (t instanceof Unit) root(t, 2.2);
      if (g.isVisible(t)) {
        t.aimPoint(tmp);
        g.fx.magicBurst(tmp.setY(0.3), [1.2, 4, 0.9], 10);
        g.fx.chips(tmp);
        g.sound.play('thunk', t.pos);
      }
      return;
    }
    tmp.set(this.cx, this.baseY + this.height * 0.85, this.cz);
    g.combat.launch(this, t, w.projectile, tmp, (e) => g.combat.roll(this, e, w.basic, w.piercing), w.splash ?? 0);
  }

  protected override onDamaged(from: Entity | null) {
    if (this.team === this.game.localTeam && from) this.game.alertAttack(this, from);
  }

  protected onDeath() {
    this.dying = DYING;
    this.setOccupancy(-1);
    // the rubble is laid as it falls, so the building comes down onto it
    if (this.key !== 'goldmine') this.game.fx.rubble(new Vec3(this.cx, this.baseY, this.cz), this.size * TILE, this.faction);
    if (this.builder && !this.builder.dead) this.builder.ejectFrom(this);
    // a site cancelled or razed is given up: its builders don't lay it again (and pay again) where it stood
    if (!this.built && this.team !== NEUTRAL)
      for (const u of this.game.players[this.team].units) if (u.order.type === 'build' && u.order.key === this.key && u.order.tx === this.tx && u.order.tz === this.tz) u.idle();
    this.queue.length = 0;
  }

  private updateDying(dt: number) {
    if (this.dying <= 0) return;
    const g = this.game;
    this.dying -= dt;
    this.boomT -= dt;
    if (this.boomT <= 0) {
      this.boomT = 0.25;
      // on its south face, where the screen shows it (a blast behind the middle went off in the air over the roof), and
      // lower as it comes down (render/Looks.ts sinks it)
      tmp.set(this.cx + rand(-0.4, 0.4) * this.size * TILE, this.baseY + rand(0.3, this.height * 0.6 * (this.dying / DYING) + 0.3), this.cz + (this.size * TILE) / 2);
      g.fx.collapse(tmp, 0.8 + this.size * 0.3, this.faction);
    }
    if (this.dying <= 0) {
      g.sound.play('collapse', this.pos);
      this.dispose();
    }
  }
}
