import * as THREE from 'three';
import type { ArmorType, Team } from '../core/defs';
import type { Game } from '../core/Game';
import type { Model } from './models';

let nextId = 1;

export abstract class Entity {
  readonly id = nextId++;
  readonly pos = new THREE.Vector3();
  hp = 1;
  maxHp = 1;
  dead = false;
  /** Fully removed from the world (after death animations). */
  removed = false;
  selected = false;
  lastHitTime = -100;
  lastAttacker: Entity | null = null;
  abstract readonly kind: 'unit' | 'building';
  abstract readonly radius: number;
  abstract readonly armor: ArmorType;
  abstract readonly sight: number;
  abstract readonly name: string;

  constructor(
    public game: Game,
    public team: Team,
    public model: Model,
  ) {
    game.scene.add(model.root);
  }

  get alive() {
    return !this.dead;
  }

  /** Horizontal distance from a point to this entity's edge. */
  distTo(x: number, z: number): number {
    return Math.max(0, Math.hypot(x - this.pos.x, z - this.pos.z) - this.radius);
  }

  /** Point to aim at (centre mass). */
  aimPoint(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.pos).setY(this.pos.y + this.model.height * 0.4);
  }

  damage(amount: number, from: Entity | null) {
    if (this.dead) return;
    this.hp -= amount;
    this.lastHitTime = this.game.time;
    if (from && from.team !== this.team) this.lastAttacker = from;
    this.onDamaged(from);
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.selected = false;
      this.onDeath(from);
    }
  }

  protected onDamaged(_from: Entity | null) {}
  protected abstract onDeath(killer: Entity | null): void;
  abstract update(dt: number): void;

  /** Remove from scene immediately. */
  dispose() {
    this.removed = true;
    this.game.scene.remove(this.model.root);
  }
}
