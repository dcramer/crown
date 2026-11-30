import * as THREE from 'three';
import { UNITS, type Team, type UnitDef, type UnitType } from '../core/defs';
import type { Game } from '../core/Game';
import { angleDiff, rotateTowards, clamp, rand } from '../core/util';
import { Entity } from './Entity';
import { buildUnitModel, type AnimState } from './models';
import type { PathPoint } from '../world/Pathfinder';
import { MAP_TILES, tileCenter } from '../world/constants';
import type { Building } from './Building';
import { selectionRing } from './selection';

export type Order =
  | { type: 'idle' }
  | { type: 'move'; x: number; z: number; attackMove: boolean }
  | { type: 'attack'; target: Entity }
  | { type: 'harvest' };

type HarvState = 'seek' | 'toField' | 'harvesting' | 'toRefinery' | 'docking' | 'unloading';

export const HARVEST_CAPACITY = 700;

const tmp = new THREE.Vector3();
const nrm = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const qTilt = new THREE.Quaternion();
const qYaw = new THREE.Quaternion();

export class Unit extends Entity {
  readonly kind = 'unit' as const;
  readonly def: UnitDef;
  heading = 0;
  /** Turret yaw in world space. */
  turretYaw = 0;
  speed = 0;
  path: PathPoint[] = [];
  pathIdx = 0;
  order: Order = { type: 'idle' };
  target: Entity | null = null;
  guardPos = new THREE.Vector3();
  private cooldown = Math.random() * 0.5;
  private recoil = 0;
  private muzzleIdx = 0;
  private scanTimer = Math.random() * 0.4;
  private repathTimer = 0;
  private stuckTimer = 0;
  private lastProgress = new THREE.Vector3();
  private chaseGoal = new THREE.Vector3(1e9, 0, 1e9);
  private anim: AnimState = { time: Math.random() * 10, moving: false, speed: 0, recoil: 0 };
  private dying = 0;
  private dustTimer = 0;
  private ring: THREE.Mesh;
  private tiltQ = new THREE.Quaternion();

  // harvester
  cargo = 0;
  harvState: HarvState = 'seek';
  harvTile = -1;
  private harvTimer = 0;
  private dock: Building | null = null;
  private waitTimer = 0;

  constructor(game: Game, type: UnitType, team: Team, x: number, z: number, heading = 0) {
    const def = UNITS[type];
    super(game, team, buildUnitModel(type, team));
    this.def = def;
    this.hp = this.maxHp = def.hp;
    this.pos.set(x, game.terrain.heightAt(x, z), z);
    this.heading = heading;
    this.turretYaw = heading;
    this.guardPos.copy(this.pos);
    this.lastProgress.copy(this.pos);
    this.ring = selectionRing(team, def.radius * 2.6);
    this.ring.visible = false;
    this.ring.position.y = 0.12;
    this.model.root.add(this.ring);
    this.model.root.traverse((o) => (o.userData.entity = this));
    if (type === 'harvester') this.order = { type: 'harvest' };
    this.syncModel(0);
  }

  get name() {
    return this.def.name;
  }
  get radius() {
    return this.def.radius;
  }
  get armor() {
    return this.def.armor;
  }
  get sight() {
    return this.def.sight;
  }
  get isHarvester() {
    return this.def.id === 'harvester';
  }
  get moving() {
    return this.path.length > 0 && this.pathIdx < this.path.length;
  }

  setSelected(s: boolean) {
    this.selected = s;
    this.ring.visible = s;
  }

  // -------------------------------------------------------------------------
  // Orders

  moveTo(x: number, z: number, attackMove = false) {
    this.order = { type: 'move', x, z, attackMove };
    this.target = null;
    this.setPath(x, z);
    if (this.dock) this.releaseDock();
  }

  attack(target: Entity) {
    if (!this.def.weapon || target.team === this.team) return;
    this.order = { type: 'attack', target };
    this.target = target;
    this.path = [];
    this.repathTimer = 0;
    this.chaseGoal.set(1e9, 0, 1e9);
  }

  stop() {
    this.order = { type: 'idle' };
    this.target = null;
    this.path = [];
    this.guardPos.copy(this.pos);
    if (this.dock) this.releaseDock();
  }

  harvest(tile?: number) {
    if (!this.isHarvester) return;
    this.order = { type: 'harvest' };
    this.target = null;
    if (tile !== undefined && tile >= 0) {
      this.harvTile = tile;
      this.harvState = 'toField';
      this.setPath(tileCenter(tile % MAP_TILES), tileCenter((tile / MAP_TILES) | 0));
    } else {
      this.harvState = this.cargo >= HARVEST_CAPACITY ? 'toRefinery' : 'seek';
    }
  }

  returnCargo() {
    if (!this.isHarvester) return;
    this.order = { type: 'harvest' };
    this.harvState = 'toRefinery';
  }

  private setPath(x: number, z: number) {
    this.path = this.game.pathfinder.find(this.pos.x, this.pos.z, x, z);
    this.pathIdx = 0;
    this.stuckTimer = 0;
    this.lastProgress.copy(this.pos);
  }

  // -------------------------------------------------------------------------

  protected override onDamaged(from: Entity | null) {
    if (this.dead) return;
    if (from && from.team !== this.team && this.def.weapon && !this.target && this.order.type === 'idle') {
      if (from.distTo(this.pos.x, this.pos.z) < this.def.sight + 4) this.target = from;
    }
    if (this.team === 0) this.game.notifyAttack(this);
  }

  protected onDeath(_killer: Entity | null) {
    this.ring.visible = false;
    if (this.dock) this.releaseDock();
    const g = this.game;
    if (this.def.infantry) {
      this.dying = 2.2;
      g.sound.play('death', this.pos);
    } else {
      this.aimPoint(tmp);
      const big = this.def.id === 'titan' || this.def.id === 'harvester';
      g.fx.explosion(tmp, big ? 2.2 : 1.5, { debris: big ? 8 : 5 });
      g.sound.play(big ? 'bigExplosion' : 'explosion', this.pos);
      if (this.cargo > 0) {
        for (let i = 0; i < 20; i++)
          g.fx.glow.spawn({ x: tmp.x, y: tmp.y, z: tmp.z, vx: rand(-6, 6), vy: rand(3, 10), vz: rand(-6, 6), life: 1, size: 0.4, r: 0.5, g: 5, b: 4, gravity: 15 });
      }
      this.dispose();
    }
  }

  private releaseDock() {
    if (this.dock && this.dock.dockedBy === this) this.dock.dockedBy = null;
    this.dock = null;
  }

  // -------------------------------------------------------------------------

  update(dt: number) {
    this.anim.time += dt;
    if (this.dead) {
      if (this.dying > 0) this.updateDying(dt);
      return;
    }
    this.cooldown -= dt;
    this.recoil = Math.max(0, this.recoil - dt * 4);

    switch (this.order.type) {
      case 'idle':
        this.autoTarget(dt, true);
        if (this.target) this.engage(dt, true);
        else this.idleTurret(dt);
        break;
      case 'move': {
        const o = this.order;
        if (o.attackMove) {
          this.autoTarget(dt, false);
          if (this.target) {
            if (!this.engage(dt, true)) this.target = null;
            if (this.target) break;
            this.setPath(o.x, o.z);
          }
        } else if (this.def.weapon && this.def.turret) {
          // vehicles with turrets can shoot while driving
          this.autoTarget(dt, false, true);
          if (this.target) this.aimAndFire(dt, this.target, false);
          else this.idleTurret(dt);
        }
        if (!this.moving) {
          this.order = { type: 'idle' };
          this.guardPos.copy(this.pos);
        }
        break;
      }
      case 'attack': {
        const t = this.order.target;
        if (t.dead) {
          this.order = { type: 'idle' };
          this.target = null;
          this.path = [];
          this.guardPos.copy(this.pos);
        } else {
          this.target = t;
          this.engage(dt, true);
        }
        break;
      }
      case 'harvest':
        this.updateHarvest(dt);
        break;
    }

    this.moveStep(dt);
    this.syncModel(dt);
  }

  private idleTurret(dt: number) {
    if (this.def.turret) this.turretYaw = rotateTowards(this.turretYaw, this.heading, 1.5 * dt);
  }

  /** Look for enemies. `leash` limits how far idle units chase. */
  private autoTarget(dt: number, leash: boolean, rangeOnly = false) {
    if (!this.def.weapon) return;
    if (this.target && !this.target.dead) {
      if (leash && this.order.type === 'idle') {
        const fromGuard = Math.hypot(this.pos.x - this.guardPos.x, this.pos.z - this.guardPos.z);
        if (fromGuard > 14 && this.target.distTo(this.pos.x, this.pos.z) > this.def.weapon.range) {
          this.target = null;
          this.setPath(this.guardPos.x, this.guardPos.z);
        }
      }
      if (rangeOnly && this.target && this.target.distTo(this.pos.x, this.pos.z) > this.def.weapon.range) this.target = null;
      return;
    }
    this.target = null;
    this.scanTimer -= dt;
    if (this.scanTimer > 0) return;
    this.scanTimer = 0.35 + Math.random() * 0.1;
    const range = rangeOnly ? this.def.weapon.range : this.def.sight;
    this.target = this.game.findTarget(this, range);
  }

  /** Chase & attack current target. Returns false if target lost. */
  private engage(dt: number, chase: boolean): boolean {
    const t = this.target;
    const w = this.def.weapon;
    if (!t || t.dead || !w) {
      this.target = null;
      return false;
    }
    const d = t.distTo(this.pos.x, this.pos.z);
    if (d > w.range) {
      if (!chase) {
        this.target = null;
        return false;
      }
      this.repathTimer -= dt;
      const moved = Math.hypot(t.pos.x - this.chaseGoal.x, t.pos.z - this.chaseGoal.z);
      if (this.repathTimer <= 0 && (moved > 3 || !this.moving)) {
        this.repathTimer = 0.8;
        this.chaseGoal.copy(t.pos);
        this.setPath(t.pos.x, t.pos.z);
      }
      if (this.def.turret) this.aimAndFire(dt, t, false);
    } else {
      this.path = [];
      this.aimAndFire(dt, t, true);
    }
    return true;
  }

  private aimAndFire(dt: number, t: Entity, rotateBody: boolean) {
    const w = this.def.weapon!;
    const desired = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
    let aimErr: number;
    if (this.def.turret) {
      this.turretYaw = rotateTowards(this.turretYaw, desired, 3.2 * dt);
      aimErr = Math.abs(angleDiff(this.turretYaw, desired));
    } else {
      if (rotateBody) this.heading = rotateTowards(this.heading, desired, this.def.turnRate * dt);
      aimErr = Math.abs(angleDiff(this.heading, desired));
    }
    if (aimErr < 0.12 && this.cooldown <= 0 && t.distTo(this.pos.x, this.pos.z) <= w.range) {
      this.cooldown = w.cooldown * rand(0.92, 1.08);
      const salvo = w.salvo ?? 1;
      for (let i = 0; i < salvo; i++) {
        const muzzle = this.model.muzzles[this.muzzleIdx % this.model.muzzles.length];
        this.anim.muzzleIndex = this.muzzleIdx % this.model.muzzles.length;
        this.muzzleIdx++;
        this.model.root.updateMatrixWorld(true);
        muzzle.getWorldPosition(tmp);
        this.game.combat.fire(this, w, tmp, t, i * 0.12);
      }
      this.recoil = 1;
    }
  }

  // -------------------------------------------------------------------------
  // Harvesting

  private updateHarvest(dt: number) {
    const g = this.game;
    const cr = g.crystals;
    switch (this.harvState) {
      case 'seek': {
        if (this.cargo >= HARVEST_CAPACITY) {
          this.harvState = 'toRefinery';
          return;
        }
        const t = cr.nearest(this.pos.x, this.pos.z, 1e9, g.claimedTiles(this));
        if (t < 0) {
          if (this.cargo > 0) this.harvState = 'toRefinery';
          return;
        }
        this.harvTile = t;
        this.setPath(tileCenter(t % MAP_TILES), tileCenter((t / MAP_TILES) | 0));
        this.harvState = 'toField';
        break;
      }
      case 'toField': {
        if (!cr.hasCrystal(this.harvTile)) {
          this.harvState = 'seek';
          return;
        }
        const tx = tileCenter(this.harvTile % MAP_TILES),
          tz = tileCenter((this.harvTile / MAP_TILES) | 0);
        if (Math.hypot(tx - this.pos.x, tz - this.pos.z) < 1.6) {
          this.path = [];
          this.harvState = 'harvesting';
          this.harvTimer = 0;
        } else if (!this.moving) {
          this.setPath(tx, tz);
          if (!this.path.length) this.harvState = 'seek';
        }
        break;
      }
      case 'harvesting': {
        this.harvTimer += dt;
        if (this.harvTimer >= 0.4) {
          this.harvTimer = 0;
          const got = cr.harvest(this.harvTile, 25);
          this.cargo += got;
          tmp.set(Math.sin(this.heading), 0, Math.cos(this.heading)).multiplyScalar(2.3).add(this.pos);
          g.fx.dust(tmp, 1.2);
          for (let i = 0; i < 3; i++)
            g.fx.glow.spawn({ x: tmp.x, y: tmp.y + 0.5, z: tmp.z, vx: rand(-2, 2), vy: rand(2, 5), vz: rand(-2, 2), life: 0.5, size: 0.25, r: 0.4, g: 4, b: 3.4, gravity: 10 });
          if (this.cargo >= HARVEST_CAPACITY) {
            this.cargo = HARVEST_CAPACITY;
            this.harvState = 'toRefinery';
          } else if (!cr.hasCrystal(this.harvTile)) {
            const next = cr.nearest(this.pos.x, this.pos.z, 14, g.claimedTiles(this));
            if (next >= 0) {
              this.harvTile = next;
              this.harvState = 'toField';
              this.setPath(tileCenter(next % MAP_TILES), tileCenter((next / MAP_TILES) | 0));
            } else this.harvState = this.cargo > 0 ? 'toRefinery' : 'seek';
          }
        }
        break;
      }
      case 'toRefinery': {
        const ref = g.nearestRefinery(this);
        if (!ref) {
          this.path = [];
          return;
        }
        this.dock = ref;
        const dp = ref.dockPoint;
        this.setPath(dp.x, dp.z);
        this.harvState = 'docking';
        break;
      }
      case 'docking': {
        const ref = this.dock;
        if (!ref || ref.dead) {
          this.dock = null;
          this.harvState = 'toRefinery';
          return;
        }
        const dp = ref.dockPoint;
        const d = Math.hypot(dp.x - this.pos.x, dp.z - this.pos.z);
        if (ref.dockedBy && ref.dockedBy !== this) {
          // wait for the pad to clear
          if (d < 8) this.path = [];
          this.waitTimer += dt;
          if (this.waitTimer > 1 && !this.moving && d > 8) this.setPath(dp.x, dp.z);
          return;
        }
        if (d < 1.2) {
          ref.dockedBy = this;
          this.path = [];
          this.harvState = 'unloading';
          this.harvTimer = 0;
        } else if (!this.moving) {
          this.setPath(dp.x, dp.z);
          if (d < 6) {
            // nudge onto the pad directly
            this.path = [{ x: dp.x, z: dp.z }];
            this.pathIdx = 0;
          }
        }
        break;
      }
      case 'unloading': {
        const ref = this.dock;
        if (!ref || ref.dead) {
          this.harvState = 'toRefinery';
          return;
        }
        this.heading = rotateTowards(this.heading, Math.PI, 1.5 * dt);
        this.harvTimer += dt;
        if (this.harvTimer >= 0.2) {
          this.harvTimer = 0;
          const amt = Math.min(50, this.cargo);
          this.cargo -= amt;
          g.players[this.team].credits += amt;
          ref.pulse = 1;
          if (this.cargo <= 0) {
            this.cargo = 0;
            this.releaseDock();
            this.harvState = 'seek';
            // back off the pad
            this.path = [{ x: this.pos.x, z: this.pos.z + 4 }];
            this.pathIdx = 0;
          }
        }
        break;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Locomotion

  private moveStep(dt: number) {
    const g = this.game;
    let desiredSpeed = 0;
    if (this.moving) {
      const wp = this.path[this.pathIdx];
      const dx = wp.x - this.pos.x,
        dz = wp.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      const last = this.pathIdx === this.path.length - 1;
      if (d < (last ? 0.45 : 1.4)) {
        this.pathIdx++;
        if (this.pathIdx >= this.path.length) this.path = [];
      } else {
        const want = Math.atan2(dx, dz);
        const diff = Math.abs(angleDiff(this.heading, want));
        this.heading = rotateTowards(this.heading, want, this.def.turnRate * dt);
        desiredSpeed = this.def.speed * (last ? clamp(d / 2.5 + 0.25, 0, 1) : 1);
        if (!this.def.infantry && diff > 0.8) desiredSpeed *= 0.12;
        else if (!this.def.infantry) desiredSpeed *= 1 - diff * 0.6;
      }
      // stuck detection
      this.stuckTimer += dt;
      if (this.stuckTimer > 1.2) {
        const prog = this.pos.distanceTo(this.lastProgress);
        this.stuckTimer = 0;
        this.lastProgress.copy(this.pos);
        if (prog < 0.6 && this.path.length) {
          const goal = this.path[this.path.length - 1];
          if (Math.hypot(goal.x - this.pos.x, goal.z - this.pos.z) < 3 + this.radius * 2) this.path = [];
          else this.path = g.pathfinder.find(this.pos.x, this.pos.z, goal.x, goal.z);
          this.pathIdx = 0;
        }
      }
    }
    // terrain slows units in water fords
    const h = g.terrain.heightAt(this.pos.x, this.pos.z);
    if (h < 0) desiredSpeed *= 0.65;
    const accel = this.def.infantry ? 30 : this.def.speed * 1.6;
    if (this.speed < desiredSpeed) this.speed = Math.min(desiredSpeed, this.speed + accel * dt);
    else this.speed = Math.max(desiredSpeed, this.speed - accel * 2 * dt);

    let nx = this.pos.x + Math.sin(this.heading) * this.speed * dt;
    let nz = this.pos.z + Math.cos(this.heading) * this.speed * dt;

    // separation from nearby units
    let sx = 0,
      sz = 0;
    for (const o of g.spatial.query(this.pos.x, this.pos.z, this.radius + 2)) {
      if (o === this || o.kind !== 'unit' || o.dead) continue;
      const ox = nx - o.pos.x,
        oz = nz - o.pos.z;
      const d = Math.hypot(ox, oz);
      const min = this.radius + o.radius;
      if (d < min && d > 1e-4) {
        const ou = o as Unit;
        let push = (min - d) * (ou.moving && !this.moving ? 0.8 : 0.5);
        if (this.dock && this.harvState === 'unloading') push = 0;
        sx += (ox / d) * push;
        sz += (oz / d) * push;
      } else if (d <= 1e-4) {
        sx += rand(-0.1, 0.1);
        sz += rand(-0.1, 0.1);
      }
    }
    const maxPush = 4 * dt;
    const pl = Math.hypot(sx, sz);
    if (pl > maxPush) {
      sx *= maxPush / pl;
      sz *= maxPush / pl;
    }
    nx += sx;
    nz += sz;

    const pf = g.pathfinder;
    const currentlyBlocked = pf.blockedWorld(this.pos.x, this.pos.z);
    if (!currentlyBlocked && pf.blockedWorld(nx, nz)) {
      if (!pf.blockedWorld(nx, this.pos.z)) nz = this.pos.z;
      else if (!pf.blockedWorld(this.pos.x, nz)) nx = this.pos.x;
      else {
        nx = this.pos.x;
        nz = this.pos.z;
      }
    }
    const moved = Math.hypot(nx - this.pos.x, nz - this.pos.z);
    this.pos.x = nx;
    this.pos.z = nz;
    this.pos.y = g.terrain.heightAt(nx, nz);
    this.anim.moving = moved > 0.2 * dt;
    this.anim.speed = moved / Math.max(dt, 1e-4);

    if (!this.def.infantry && this.anim.moving && this.speed > 1.5) {
      this.dustTimer -= dt;
      if (this.dustTimer <= 0) {
        this.dustTimer = 0.12;
        tmp.set(-Math.sin(this.heading), 0, -Math.cos(this.heading)).multiplyScalar(this.radius).add(this.pos);
        if (this.pos.y > 0.2 && g.isVisibleToPlayer(this)) g.fx.dust(tmp, this.radius * 0.8);
      }
    }
  }

  private syncModel(dt: number) {
    const root = this.model.root;
    root.position.copy(this.pos);
    if (!this.def.infantry) {
      this.game.terrain.normalAt(this.pos.x, this.pos.z, nrm);
      qTilt.setFromUnitVectors(UP, nrm);
      qYaw.setFromAxisAngle(UP, this.heading);
      qTilt.multiply(qYaw);
      if (dt === 0) this.tiltQ.copy(qTilt);
      else this.tiltQ.slerp(qTilt, Math.min(1, dt * 8));
      root.quaternion.copy(this.tiltQ);
    } else {
      root.rotation.set(0, this.heading, 0);
    }
    if (this.model.turret) this.model.turret.rotation.y = angleDiff(this.heading, this.turretYaw);
    this.anim.recoil = this.recoil;
    this.anim.harvesting = this.harvState === 'harvesting' && this.order.type === 'harvest';
    this.anim.cargo = this.cargo / HARVEST_CAPACITY;
    this.model.animate(dt, this.anim);
  }

  private updateDying(dt: number) {
    this.dying -= dt;
    const t = 1 - this.dying / 2.2;
    const root = this.model.root;
    root.rotation.x = -Math.min(1, t * 5) * Math.PI * 0.5;
    root.position.y = this.pos.y + 0.15 - Math.max(0, t - 0.6) * 1.5;
    if (this.dying <= 0) this.dispose();
  }

  /** World-space position of the forward point (used by AI/formations). */
  forward(out: THREE.Vector3, dist: number) {
    return out.set(Math.sin(this.heading), 0, Math.cos(this.heading)).multiplyScalar(dist).add(this.pos);
  }
}

