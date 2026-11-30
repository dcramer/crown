import * as THREE from 'three';
import { BUILDINGS, type BuildingDef, type BuildingType, type Team } from '../core/defs';
import type { Game } from '../core/Game';
import { Entity } from './Entity';
import { buildBuildingModel, type AnimState } from './models';
import { MAP_TILES, TILE } from '../world/constants';
import { rotateTowards, angleDiff, rand } from '../core/util';
import type { Unit } from './Unit';
import { selectionBracket } from './selection';

const tmp = new THREE.Vector3();
const BUILD_TIME = 2.6;

/** Buildings whose front row of tiles stays walkable (docks / exits). */
const OPEN_FRONT: Partial<Record<BuildingType, boolean>> = { refinery: true, factory: true };

export class Building extends Entity {
  readonly kind = 'building' as const;
  readonly def: BuildingDef;
  readonly tx: number;
  readonly tz: number;
  readonly w: number;
  readonly h: number;
  readonly cx: number;
  readonly cz: number;
  readonly baseY: number;
  rally: THREE.Vector3;
  dockedBy: Unit | null = null;
  pulse = 0;
  doorTimer = 0;
  built = false;
  private buildT = 0;
  private turretYaw = 0;
  private target: Entity | null = null;
  private cooldown = 0;
  private scanTimer = 0;
  private charge = 0;
  private recoil = 0;
  private muzzleIdx = 0;
  private anim: AnimState = { time: Math.random() * 10, moving: false, speed: 0, recoil: 0, doorOpen: 0 };
  private emitTimer = 0;
  private firePoints: THREE.Vector3[] = [];
  private dying = 0;
  private boomTimer = 0;
  private bracket: THREE.Mesh;

  constructor(game: Game, type: BuildingType, team: Team, tx: number, tz: number, instant = false) {
    const def = BUILDINGS[type];
    super(game, team, buildBuildingModel(type, team));
    this.def = def;
    this.tx = tx;
    this.tz = tz;
    [this.w, this.h] = def.size;
    this.cx = (tx + this.w / 2) * TILE;
    this.cz = (tz + this.h / 2) * TILE;
    this.baseY = game.terrain.footprintInfo(tx, tz, this.w, this.h).avg;
    this.pos.set(this.cx, this.baseY, this.cz);
    this.hp = this.maxHp = def.hp;
    this.rally = new THREE.Vector3(this.cx, 0, this.cz + this.h * TILE * 0.5 + 4);
    this.turretYaw = team === 0 ? Math.PI * 0.75 : -Math.PI * 0.25;
    this.model.root.position.copy(this.pos);
    this.model.root.traverse((o) => (o.userData.entity = this));
    this.bracket = selectionBracket(team, this.w * TILE + 0.8, this.h * TILE + 0.8);
    this.bracket.position.y = 0.3;
    this.bracket.visible = false;
    this.model.root.add(this.bracket);
    for (let i = 0; i < 4; i++)
      this.firePoints.push(new THREE.Vector3(rand(-0.35, 0.35) * this.w * TILE, this.model.height * rand(0.35, 0.7), rand(-0.35, 0.35) * this.h * TILE));
    this.setOccupancy(1);
    if (instant) {
      this.buildT = BUILD_TIME;
      this.built = true;
    }
    this.applyBuildAnim();
  }

  get name() {
    return this.def.name;
  }
  get radius() {
    return (Math.max(this.w, this.h) * TILE) / 2;
  }
  get armor() {
    return 'building' as const;
  }
  get sight() {
    return this.def.sight;
  }
  get dockPoint() {
    return { x: this.cx, z: this.cz + TILE };
  }
  /** Where produced units appear. */
  get exitPoint() {
    if (this.def.id === 'factory') return { x: this.cx, z: this.cz + TILE * 0.9 };
    return { x: this.cx, z: this.cz + this.h * TILE * 0.5 + 0.9 };
  }

  get active(): boolean {
    if (!this.built || this.dead) return false;
    if (this.def.power < 0 && this.game.players[this.team].lowPower) return false;
    return true;
  }

  setSelected(s: boolean) {
    this.selected = s;
    this.bracket.visible = s;
  }

  override distTo(x: number, z: number): number {
    const x0 = this.tx * TILE,
      x1 = (this.tx + this.w) * TILE,
      z0 = this.tz * TILE,
      z1 = (this.tz + this.h) * TILE;
    const dx = Math.max(x0 - x, 0, x - x1),
      dz = Math.max(z0 - z, 0, z - z1);
    return Math.hypot(dx, dz);
  }

  override aimPoint(out: THREE.Vector3) {
    return out.set(this.cx + rand(-0.3, 0.3) * this.w * TILE, this.baseY + this.model.height * rand(0.2, 0.45), this.cz + rand(-0.3, 0.3) * this.h * TILE);
  }

  private setOccupancy(delta: 1 | -1) {
    const occ = this.game.pathfinder.occupied;
    const rows = OPEN_FRONT[this.def.id] ? this.h - 1 : this.h;
    for (let z = this.tz; z < this.tz + rows; z++)
      for (let x = this.tx; x < this.tx + this.w; x++) {
        const i = z * MAP_TILES + x;
        occ[i] = Math.max(0, occ[i] + delta);
      }
  }

  /** All footprint tiles, including open fronts (for placement checks). */
  occupiesTile(tx: number, tz: number) {
    return tx >= this.tx && tx < this.tx + this.w && tz >= this.tz && tz < this.tz + this.h;
  }

  protected override onDamaged() {
    if (this.team === 0) this.game.notifyAttack(this);
  }

  protected onDeath() {
    this.dying = 1.6;
    this.bracket.visible = false;
    this.setOccupancy(-1);
    if (this.dockedBy) this.dockedBy = null;
    this.game.onBuildingLost(this);
  }

  private applyBuildAnim() {
    const t = Math.min(1, this.buildT / BUILD_TIME);
    const e = 1 - Math.pow(1 - t, 3);
    this.model.body.position.y = -(1 - e) * (this.model.height + 1.5);
    this.model.body.scale.set(1, 0.6 + 0.4 * e, 1);
  }

  update(dt: number) {
    const g = this.game;
    this.anim.time += dt;
    if (this.dead) {
      this.updateDying(dt);
      return;
    }
    const visible = g.isVisibleToPlayer(this);
    if (!this.built) {
      this.buildT += dt;
      this.applyBuildAnim();
      if (visible && Math.random() < 0.6) {
        tmp.set(this.cx + rand(-0.5, 0.5) * this.w * TILE, this.baseY, this.cz + rand(-0.5, 0.5) * this.h * TILE);
        g.fx.dust(tmp, 1.6);
        if (Math.random() < 0.4) {
          tmp.y += rand(0, this.model.height * 0.8);
          g.fx.impactSpark(tmp, 2);
        }
      }
      if (this.buildT >= BUILD_TIME) {
        this.built = true;
        this.applyBuildAnim();
        g.onBuildingComplete(this);
      }
      this.model.animate(dt, this.anim);
      return;
    }

    const active = this.active;
    this.anim.active = active;

    // ambient emitters
    if (active && visible) {
      this.emitTimer -= dt;
      if (this.emitTimer <= 0) {
        this.emitTimer = 0.18;
        for (const e of this.model.emitters) {
          e.obj.getWorldPosition(tmp);
          if (e.kind === 'steam') g.fx.steam(tmp);
          else g.fx.chimney(tmp);
        }
      }
    }
    // damage fires
    const hpf = this.hp / this.maxHp;
    if (hpf < 0.6 && visible) {
      const n = hpf < 0.3 ? 4 : hpf < 0.45 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        if (Math.random() < 0.5) {
          tmp.copy(this.firePoints[i]).add(this.pos);
          g.fx.burn(tmp, 1 + (0.6 - hpf) * 2);
        }
      }
    }

    if (this.def.weapon) this.updateDefense(dt, active);

    this.doorTimer = Math.max(0, this.doorTimer - dt);
    const targetDoor = this.doorTimer > 0 ? 1 : 0;
    this.anim.doorOpen! += (targetDoor - this.anim.doorOpen!) * Math.min(1, dt * 4);
    this.pulse = Math.max(0, this.pulse - dt * 2);
    this.anim.recoil = this.recoil;
    this.anim.charge = this.charge;
    if (this.model.turret && this.def.id !== 'cannon') this.model.turret.rotation.y = this.turretYaw;
    this.model.animate(dt, this.anim);
  }

  private updateDefense(dt: number, active: boolean) {
    const w = this.def.weapon!;
    const g = this.game;
    this.cooldown -= dt;
    this.recoil = Math.max(0, this.recoil - dt * 6);
    if (!active) {
      this.charge = Math.max(0, this.charge - dt);
      return;
    }
    if (this.target && (this.target.dead || this.target.distTo(this.cx, this.cz) > w.range + 1)) this.target = null;
    this.scanTimer -= dt;
    if (!this.target && this.scanTimer <= 0) {
      this.scanTimer = 0.3;
      this.target = g.findTarget(this, w.range);
    }
    const t = this.target;
    if (!t) {
      this.charge = Math.max(0, this.charge - dt);
      this.turretYaw += dt * 0.3;
      return;
    }
    const desired = Math.atan2(t.pos.x - this.cx, t.pos.z - this.cz);
    this.turretYaw = rotateTowards(this.turretYaw, desired, 4 * dt);
    const aimed = Math.abs(angleDiff(this.turretYaw, desired)) < 0.1 || this.def.id === 'cannon';
    if (!aimed) return;
    if (this.def.id === 'cannon') {
      if (this.cooldown > 0) return;
      if (this.charge === 0) g.sound.play('charge', this.pos);
      this.charge = Math.min(1, this.charge + dt / 0.7);
      if (this.charge < 1) return;
      this.charge = 0;
    } else if (this.cooldown > 0) return;
    this.cooldown = w.cooldown;
    this.recoil = 1;
    this.model.root.updateMatrixWorld(true);
    const muzzle = this.model.muzzles[this.muzzleIdx++ % this.model.muzzles.length];
    muzzle.getWorldPosition(tmp);
    g.combat.fire(this, w, tmp, t, 0);
  }

  private updateDying(dt: number) {
    const g = this.game;
    if (this.dying <= 0) return;
    this.dying -= dt;
    this.boomTimer -= dt;
    if (this.boomTimer <= 0) {
      this.boomTimer = 0.22;
      tmp.set(this.cx + rand(-0.45, 0.45) * this.w * TILE, this.baseY + rand(0.5, this.model.height * 0.6), this.cz + rand(-0.45, 0.45) * this.h * TILE);
      g.fx.explosion(tmp, 1.2 + this.w * 0.25, { debris: 2 });
      g.sound.play('explosion', tmp);
    }
    this.model.body.position.y -= dt * (this.model.height / 1.6) * 0.7;
    this.model.body.rotation.z += dt * 0.05;
    if (this.dying <= 0) {
      tmp.set(this.cx, this.baseY + 1, this.cz);
      g.fx.explosion(tmp, 2 + this.w * 0.5, { debris: 10 });
      g.fx.scorch(tmp, this.w * TILE * 1.6);
      g.sound.play('bigExplosion', tmp);
      this.dispose();
    }
  }
}
