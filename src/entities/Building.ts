import * as THREE from 'three';
import { buildingDef, unitDef, RESEARCH, type BuildingDef, type BuildingKey, type Cost, type Faction, type ResearchKey, type Team, type UnitKey, BUILDING_NAMES, UNIT_NAMES, NEUTRAL, type Side } from '../core/defs';
import type { Game } from '../core/Game';
import { Entity } from './Entity';
import { buildingModel, type SpriteBuildingModel } from '../pixel/sprites';
import type { Stage } from '../pixel/mwBuildings';
import { N, TILE } from '../world/GameMap';
import { newAnim } from './model';
import { patchFog } from '../render/FogView';
import { rand, rotateTowards, angleDiff } from '../core/util';
import { Unit } from './Unit';
import { HEAL, growthRate, root } from '../core/Wild';
import { ashlarReady, drawShot, powered } from '../core/Well';
import { COLOSSUS, colossusRise, wardstoneTick } from '../core/Lionguard';
import { stormStrike } from '../core/Tuskborn';
import { datan2, dhypot } from '../core/dmath';
import { veinLook } from '../core/Veins';

export interface QueueItem {
  kind: 'unit' | 'research' | 'upgrade';
  key: UnitKey | ResearchKey | BuildingKey;
  progress: number;
  time: number;
  cost: Cost;
  started: boolean;
}

const tmp = new THREE.Vector3();
const scaffoldMat = new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.9 });
const rubbleGeo = new THREE.DodecahedronGeometry(1, 0);
const charCache = new Map<string, THREE.Material>();
function charred(m: THREE.Material, stage: number): THREE.Material {
  const key = m.uuid + stage;
  let c = charCache.get(key);
  if (!c) {
    const sm = m as THREE.MeshStandardMaterial;
    if (!sm.isMeshStandardMaterial) return m;
    const clone = sm.clone();
    clone.color.multiplyScalar(stage === 2 ? 0.32 : 0.55).lerp(new THREE.Color(0.08, 0.06, 0.05), stage === 2 ? 0.35 : 0.15);
    clone.roughness = 1;
    patchFog(clone, undefined, 'char' + (clone.map ? 't' : ''));
    charCache.set(key, clone);
    c = clone;
  }
  return c;
}
const rubbleStone = patchFog(new THREE.MeshStandardMaterial({ color: 0x5a554e, roughness: 0.95, flatShading: true }), undefined, 'p');
const rubbleWood = patchFog(new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.95, flatShading: true }), undefined, 'p');
const rubbleChar = patchFog(new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 1, flatShading: true }), undefined, 'p');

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
  /** A Herald blinded this tower until this time (Lionguard.ts). */
  blindUntil = -1;
  queue: QueueItem[] = [];
  rally: THREE.Vector3 | null = null;
  gold = 0;
  /** View only: the stage drawn for what is left in a vein (updateVeinLook). */
  private shownVein: Stage = 'built';
  inside = 0;
  facing = 0;
  /** Free Companies: packing up into a camp wagon since this time (Companies.ts); production pauses. */
  packAt = -1;
  private anim = newAnim();
  private scaffold: THREE.Group | null = null;
  private firePts: THREE.Vector3[] = [];
  private damageStage = 0;
  private rubble: THREE.Group | null = null;
  private emitT = 0;
  private dying = 0;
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

  constructor(game: Game, key: BuildingKey, team: Side, faction: Faction, tx: number, tz: number, built: boolean) {
    const def = buildingDef(faction, key);
    super(game, team, faction, buildingModel(key, faction, team));
    this.key = key;
    this.def = def;
    this.tx = tx;
    this.tz = tz;
    this.size = def.size;
    this.cx = (tx + def.size / 2) * TILE;
    this.cz = (tz + def.size / 2) * TILE;
    const m = game.map;
    this.baseY = def.placement === 'land' || def.placement === 'coast' ? this.footprintHeight() : -0.12;
    this.pos.set(this.cx, this.baseY, this.cz);
    this.maxHp = def.hp;
    this.hp = built ? def.hp : Math.max(1, def.hp * 0.1);
    this.built = built;
    this.progress = built ? 1 : 0;
    if (key === 'shipyard') this.facing = this.waterFacing();
    else if (key === 'farm' || key === 'wall') this.facing = key === 'farm' ? Math.floor(Math.random() * 4) * (Math.PI / 2) : 0;
    this.placeModel();
    // fire points on the drawn sprite: on the south face (z only shifts screen height in this
    // projection, so a point behind the centre floated above the roof), across the footprint,
    // between 15% and 80% of the sprite's height
    const spriteH = Math.abs(this.model.root.children[0]?.scale.y ?? this.size * TILE);
    for (let i = 0; i < 6; i++)
      this.firePts.push(new THREE.Vector3((i / 5 - 0.5) * 0.7 * this.size * TILE + rand(-0.2, 0.2), spriteH * rand(0.15, 0.8), (this.size * TILE) / 2));
    // a bridge's marker stands on the deck it guards and must not block it
    // (an aether pool lies on open ground and blocks nothing)
    if (key !== 'bridge' && key !== 'puddle') this.setOccupancy(1);
    this.applyProgress();
    // hashed plot variant, mixed before the modulo (unmixed, the low bits of tx and tz decided it, and
    // farms laid out on a regular grid round a hall came out the same plot)
    if (key === 'farm') {
      let h = Math.imul(tx, 73856093) ^ Math.imul(tz, 19349663);
      h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
      this.setLinks(1 + ((h ^ (h >>> 13)) >>> 0) % 12);
    }
    // selection box around the whole drawn building: an upright frame on the south edge, as
    // tall as the sprite quad (which stands on that edge and already spans footprint + roof)
    const body = this.model.root.children[0];
    this.ring.scale.set(this.size * TILE, (body ? Math.abs(body.scale.y) : this.size * TILE) + 0.2, 1);
    void m;
  }

  get name() {
    return BUILDING_NAMES[this.faction][this.key];
  }
  get radius() {
    return (this.size * TILE) / 2;
  }
  get armor() {
    return this.def.armor;
  }
  get sight() {
    return this.built ? this.def.sight : 2;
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

  private waterFacing() {
    // rotate so the pier (+z) faces the nearest water
    let bx = 0,
      bz = 0;
    for (let z = this.tz - 3; z <= this.tz + this.size + 3; z++)
      for (let x = this.tx - 3; x <= this.tx + this.size + 3; x++) {
        if (this.game.map.seaFree(x, z) || this.game.map.groundAt(x, z) >= 2) {
          bx += x + 0.5 - (this.tx + this.size / 2);
          bz += z + 0.5 - (this.tz + this.size / 2);
        }
      }
    const a = datan2(bx, bz);
    return Math.round(a / (Math.PI / 2)) * (Math.PI / 2);
  }

  private placeModel() {
    this.model.root.position.copy(this.pos);
    this.model.root.rotation.y = this.facing;
    this.ring.position.set(this.cx, 0, this.cz + (this.size * TILE) / 2);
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

  /** Send the crew of a works (or well) back out. */
  releaseCrew() {
    for (const u of this.game.players[this.team as Team]?.units ?? []) {
      if (u.dead || u.inside !== this) continue;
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

  override aimPoint(out: THREE.Vector3, r: () => number = Math.random) {
    const S = this.size * TILE;
    return out.set(this.cx + (r() - 0.5) * 0.6 * S, this.baseY + this.model.height * (0.2 + r() * 0.25), this.cz + (r() - 0.5) * 0.6 * S);
  }

  accepts(kind: 'gold' | 'lumber' | 'oil') {
    return this.built && !this.dead && !!this.def.accepts?.includes(kind);
  }

  private get sprite() {
    return this.model as SpriteBuildingModel;
  }

  private makeScaffold() {
    this.applyProgress();
  }

  private makeScaffold3d() {
    const g = new THREE.Group();
    const S = this.size * TILE;
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 5);
    const n = this.size + 1;
    for (let i = 0; i < n; i++)
      for (const [x, z] of [
        [-S / 2 + (i / (n - 1)) * S, -S / 2 + 0.1],
        [-S / 2 + (i / (n - 1)) * S, S / 2 - 0.1],
        [-S / 2 + 0.1, -S / 2 + (i / (n - 1)) * S],
        [S / 2 - 0.1, -S / 2 + (i / (n - 1)) * S],
      ]) {
        const p = new THREE.Mesh(poleGeo, scaffoldMat);
        p.position.set(x, 0, z);
        p.castShadow = true;
        g.add(p);
      }
    const planks = new THREE.Mesh(new THREE.BoxGeometry(S, 0.06, 0.25), scaffoldMat);
    g.add(planks);
    const planks2 = planks.clone();
    planks2.rotation.y = Math.PI / 2;
    g.add(planks2);
    // dirt patch
    const dirt = new THREE.Mesh(new THREE.BoxGeometry(S - 0.2, 0.1, S - 0.2), new THREE.MeshStandardMaterial({ color: 0x6b5236, roughness: 1 }));
    dirt.position.y = 0.02;
    dirt.receiveShadow = true;
    g.add(dirt);
    g.position.copy(this.pos);
    this.scaffold = g;
    this.game.scene.add(g);
    this.applyProgress();
  }

  private applyProgress() {
    const p = this.progress;
    this.sprite.setStage(this.built ? 'built' : p < 0.34 ? 'site' : p < 0.75 ? 'frame' : 'built');
    if (p >= 0) return;
    const body = this.model.body;
    if (this.built) {
      body.scale.y = 1;
      body.position.y = 0;
      body.visible = true;
      return;
    }
    body.visible = p > 0.12;
    const k = Math.max(0.05, (p - 0.12) / 0.88);
    body.scale.y = 0.25 + 0.75 * k;
    body.position.y = 0;
    if (this.scaffold) {
      const h = Math.max(0.6, this.model.height * (0.35 + 0.65 * Math.min(1, p * 1.4)));
      this.scaffold.children.forEach((c, i) => {
        if (i < this.scaffold!.children.length - 3) {
          c.scale.y = h;
          c.position.y = h / 2;
        } else if (i < this.scaffold!.children.length - 1) c.position.y = h * 0.6;
      });
    }
  }

  /** Called by the builder each frame. */
  construct(dt: number) {
    if (this.built || this.dead) return;
    const d = dt / this.def.time;
    this.progress = Math.min(1, this.progress + d);
    this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.9 * d);
    // a rising Colossus is only scaffold: a quarter of what walks out of it
    if (this.key === 'colossus') this.hp = Math.min(this.hp, this.maxHp * COLOSSUS.scaffold);
    this.applyProgress();
    if (Math.random() < dt * 6 && this.game.isVisible(this)) {
      tmp.set(this.cx + rand(-0.5, 0.5) * this.size * TILE, this.baseY + rand(0.2, 1.5), this.cz + rand(-0.5, 0.5) * this.size * TILE);
      if (this.faction === 'wild') {
        if (Math.random() < 0.35) this.game.fx.magicMote(tmp, 'wild');
      } else {
        this.game.fx.dust(tmp, 1.2);
        if (Math.random() < 0.5) this.game.fx.sparks(tmp, 2);
      }
    }
    if (this.progress >= 1) this.finish();
  }

  finish() {
    this.built = true;
    this.progress = 1;
    if (this.scaffold) {
      this.game.scene.remove(this.scaffold);
      this.scaffold = null;
    }
    this.applyProgress();
    this.game.onBuildingComplete(this);
    // the Colossus's scaffold falls away and it walks
    if (this.key === 'colossus') colossusRise(this);
  }

  cancelConstruction() {
    if (this.built) return;
    this.game.players[this.team as Team]?.refund(this.def.cost, 0.75);
    this.hp = 0;
    this.dead = true;
    this.game.onDeath(this, null);
    this.onDeath();
  }

  // -- production -----------------------------------------------------------

  canQueue(): boolean {
    return this.built && !this.dead && this.queue.length < 5;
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
      if (d.hero && (p.units.some((u) => !u.dead && u.key === key) || p.buildings.some((b) => !b.dead && b.queue.some((q) => q.key === key)))) return `Only one ${UNIT_NAMES[p.faction][key as UnitKey]} may walk the land`;
      cost = d.cost;
      time = d.time;
    } else if (kind === 'research') {
      const r = RESEARCH[key as ResearchKey];
      if (p.researched.has(r.key) || this.game.researching(p.team, r.key)) return 'Already researched';
      if (!p.meets(r.requires)) return 'Requirements not met';
      cost = r.cost;
      time = r.time;
    } else {
      const d = buildingDef(p.faction, key as BuildingKey);
      if (this.queue.length) return 'Busy';
      if (!p.meets(d.requires)) return 'Requirements not met';
      cost = d.cost;
      time = d.time;
    }
    const lack = p.lacking(cost);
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
    this.game.players[this.team as Team].spend(c.cost);
    this.queue.push({ kind, key, progress: 0, time: c.time, cost: c.cost, started: false });
    return null;
  }

  cancelQueue(index: number) {
    const it = this.queue[index];
    if (!it) return;
    this.queue.splice(index, 1);
    this.game.players[this.team as Team]?.refund(it.cost);
  }

  private updateQueue(dt: number) {
    const it = this.queue[0];
    if (!it) return;
    const p = this.game.players[this.team as Team];
    if (it.kind === 'unit' && !it.started) {
      const food = unitDef(p.faction, it.key as UnitKey).food;
      if (p.foodUsed + food > p.foodCap) {
        this.game.warnFood(p.team);
        return;
      }
    }
    if (!it.started && it.kind === 'unit') p.foodStale = true;
    it.started = true;
    it.progress += dt / it.time;
    if (it.progress < 1) return;
    this.queue.shift();
    if (it.kind === 'unit') this.game.spawnTrained(this, it.key as UnitKey);
    else if (it.kind === 'research') {
      p.researched.add(it.key as ResearchKey);
      this.game.onResearched(p.team, it.key as ResearchKey);
    } else this.upgradeTo(it.key as BuildingKey);
  }

  /** Wall connection bitmask (N=1 E=2 S=4 W=8). */
  links = 0;

  setLinks(links: number) {
    if (links === this.links || this.dead) return;
    this.links = links;
    const vis = this.model.root.visible;
    this.game.scene.remove(this.model.root);
    this.model = buildingModel(this.key, this.faction, this.team, links);
    this.game.scene.add(this.model.root);
    this.model.root.visible = vis;
    this.model.root.traverse((o) => (o.userData.entity = this));
    this.placeModel();
    this.applyProgress();
  }

  private upgradeTo(key: BuildingKey) {
    const frac = this.hp / this.maxHp;
    this.game.scene.remove(this.model.root);
    this.key = key;
    this.def = buildingDef(this.faction, key);
    this.model = buildingModel(key, this.faction, this.team);
    this.sprite.setStage('built');
    this.game.scene.add(this.model.root);
    this.model.root.traverse((o) => (o.userData.entity = this));
    this.placeModel();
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
      // the Thornwild's buildings grow by themselves once planted (faster near trees)
      if (this.faction === 'wild' && this.team !== NEUTRAL) {
        this.growT -= dt;
        if (this.growT <= 0) {
          this.growT = 3;
          this.grow = growthRate(this);
        }
        this.construct(dt * this.grow);
      }
      if (!this.game.opts.headless) this.model.animate(dt, this.anim);
      return;
    }
    // and once grown they mend themselves when left alone
    if (this.faction === 'wild' && this.team !== NEUTRAL && this.key !== 'thicket' && this.hp < this.maxHp && g.time - this.lastHitTime > HEAL.after) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * HEAL.rate * dt);
    this.anim.work = this.producing || (this.key === 'goldmine' && this.inside > 0) ? 0 : -1;
    if (this.key === 'oilrig') this.anim.work = 0;
    // a Wellwrought building off the grid pauses its work and its weapon falls silent
    const live = this.faction !== 'well' || powered(this);
    if (this.packAt < 0 && live) this.updateQueue(dt);
    if (this.def.weapon && live) this.updateTower(dt);
    if (this.key === 'wardstone') wardstoneTick(this, dt);
    const vis = g.isVisible(this);
    if (vis) {
      this.emitT -= dt;
      if (this.emitT <= 0) {
        this.emitT = 0.15;
        for (const e of live ? this.model.emitters : []) {
          e.obj.getWorldPosition(tmp);
          if (e.kind === 'smoke') g.fx.chimney(tmp);
          else if (e.kind === 'fire') g.fx.flame(tmp, 0.5);
          else if (e.kind === 'magic') g.fx.magicMote(tmp, this.faction);
          else g.fx.steam(tmp);
        }
      }
      const hpf = this.hp / this.maxHp;
      this.updateDamageLook(hpf);
      if (this.key === 'goldmine' || this.key === 'mineworks') this.updateVeinLook();
      if (hpf < 0.5 && !this.neutral) {
        const n = hpf < 0.15 ? 6 : hpf < 0.25 ? 4 : hpf < 0.4 ? 3 : 2;
        for (let i = 0; i < n; i++) {
          if (Math.random() < 0.8) {
            tmp.copy(this.firePts[i]).add(this.pos);
            g.fx.burn(tmp, (hpf < 0.25 ? 1.4 : 1.0) * Math.min(1.4, 0.7 + this.size * 0.15));
          }
        }
      }
    }
    if (!this.game.opts.headless) this.model.animate(dt, this.anim);
  }

  /**
   * A vein's look follows what is left in it, as last seen (view only: reads gold, changes nothing the sim sees):
   * thin from the moment its owner is told it runs thin, spent when empty (Veins.ts `veinLook`). A works keeps
   * its site and frame stages until it is built.
   */
  private updateVeinLook() {
    if (this.key === 'mineworks' && !this.built) return;
    const st = veinLook(this.gold);
    if (st === this.shownVein) return;
    this.shownVein = st;
    this.sprite.setStage(st);
  }

  /** Broken timbers and stones pile up as the building takes damage. */
  private updateDamageLook(hpf: number) {
    const stage = this.neutral || this.key === 'wall' ? 0 : hpf < 0.25 ? 2 : hpf < 0.55 ? 1 : 0;
    if (stage === this.damageStage) return;
    this.damageStage = stage;
    this.sprite.setTint(stage === 2 ? 0.78 : stage === 1 ? 0.9 : 1);
    if (stage === 2) this.game.fx.scorch(new THREE.Vector3(this.cx + (Math.random() - 0.5) * this.size, this.baseY, this.cz + (Math.random() - 0.5) * this.size), this.size * TILE * (stage === 2 ? 1.1 : 0.8));
    if (stage >= 0) return;
    const g = new THREE.Group();
    const mats = [rubbleStone, rubbleWood, rubbleChar];
    const S = this.size * TILE;
    const n = stage === 2 ? 16 : 7;
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(rubbleGeo, mats[i % 3]);
      const sc = 0.15 + Math.random() * 0.3;
      mesh.scale.set(sc * (1 + Math.random()), sc, sc * (1 + Math.random() * 2));
      const side = Math.floor(Math.random() * 4);
      const t = (Math.random() - 0.5) * S * 0.9;
      const e = S / 2 - 0.2 - Math.random() * 0.5;
      mesh.position.set(side === 0 ? t : side === 1 ? e : side === 2 ? -t : -e, 0.1, side === 0 ? -e : side === 1 ? t : side === 2 ? e : -t);
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      mesh.castShadow = true;
      g.add(mesh);
    }
    this.charBody(stage);
    this.game.fx.scorch(new THREE.Vector3(this.cx + (Math.random() - 0.5) * this.size, this.baseY, this.cz + (Math.random() - 0.5) * this.size), this.size * TILE * (stage === 2 ? 1.3 : 0.9));
    this.rubble = g;
    this.model.root.add(g);
  }

  /** Blacken the building's surfaces as it burns (restored on repair). */
  private charBody(stage: number) {
    this.model.body.traverse((o) => {
      const mm = o as THREE.Mesh;
      if (!mm.isMesh || Array.isArray(mm.material)) return;
      const orig = (mm.userData.origMat as THREE.Material | undefined) ?? mm.material;
      mm.userData.origMat = orig;
      mm.material = stage ? charred(orig, stage) : orig;
    });
  }

  private updateTower(dt: number) {
    const w = this.def.weapon!;
    const g = this.game;
    this.cooldown -= dt;
    // inside a whiteout a tower falls silent, and one a Herald visited is blind for a while
    if (g.rime.silenced(this) || this.blindUntil > g.time) return;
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
    const turret = this.model.muzzle;
    if (turret.name === 'turret') turret.rotation.y = this.turretYaw;
    if (this.cooldown > 0 || Math.abs(angleDiff(this.turretYaw, desired)) > 0.3) return;
    // a Spillgate spends aether on every shot
    if (this.faction === 'well' && !drawShot(this)) return;
    // a ley storm throws a tower's aim off (the Wellwrought's never misfire: the storm is theirs)
    this.cooldown = w.cooldown * (this.game.storm === 'raging' && this.faction !== 'well' ? 1.6 : 1);
    // the Storm Totem: lightning that leaps through packed ranks, paid for in aether
    if (this.faction === 'horn' && this.key === 'cannontower') {
      if (!stormStrike(this, t)) this.cooldown = 0.5;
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
    tmp.set(this.cx, this.baseY + this.model.height * 0.85, this.cz);
    g.combat.launch(this, t, w.projectile, tmp, (e) => g.combat.roll(this, e, w.basic, w.piercing), w.splash ?? 0);
  }

  protected override onDamaged(from: Entity | null) {
    if (this.team === this.game.localTeam && from) this.game.alertAttack(this, from);
  }

  protected onDeath() {
    this.dying = 1.4;
    this.setOccupancy(-1);
    if (this.scaffold) {
      this.game.scene.remove(this.scaffold);
      this.scaffold = null;
    }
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
    if (this.boomT <= 0 && this.key !== 'oilpatch') {
      this.boomT = 0.25;
      tmp.set(this.cx + rand(-0.45, 0.45) * this.size * TILE, this.baseY + rand(0.3, this.model.height * 0.6), this.cz + rand(-0.45, 0.45) * this.size * TILE);
      g.fx.collapse(tmp, 0.8 + this.size * 0.3);
    }
    // the sprite crumbles: flicker out during the blasts
    if (this.dying < 0.9) this.model.body.visible = this.key === 'oilpatch' ? false : Math.floor(this.dying * 12) % 3 !== 0 && this.dying > 0.35;
    if (this.dying <= 0) {
      if (this.key !== 'oilpatch' && this.key !== 'goldmine') g.fx.rubble(new THREE.Vector3(this.cx, this.baseY, this.cz), this.size * TILE);
      if (this.key !== 'oilpatch') g.sound.play('collapse', this.pos);
      this.dispose();
    }
  }
}
