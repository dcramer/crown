import { Vec3 } from '../core/vec';
import type * as THREE from 'three';
import { type Faction, NEUTRAL, type Side } from '../core/defs';
import type { Game } from '../core/Game';
import type { Model } from './model';
import { dhypot } from '../core/dmath';
import { wardstoned } from '../core/Lionguard';

/** Animation state an entity hands to its sprite each frame. */
export interface Anim {
  time: number;
  /** Which way it faces (radians; a unit's sim heading, handed over for its sprite row). */
  heading: number;
  moving: boolean;
  speed: number;
  /** Attack phase 0..1, or -1. */
  attack: number;
  /** Looping work phase 0..1, or -1. */
  work: number;
  /** Death progress 0..1. */
  dead: number;
  cargo: number;
}

export const newAnim = (): Anim => ({ time: Math.random() * 10, heading: 0, moving: false, speed: 0, attack: -1, work: -1, dead: 0, cargo: 0 });

let nextId = 1;
/** Ids are part of the lockstep state (commands name entities by id): every game numbers from 1. */
export function resetEntityIds() {
  nextId = 1;
}
export abstract class Entity {
  readonly id = nextId++;
  readonly pos = new Vec3();
  hp = 1;
  maxHp = 1;
  dead = false;
  removed = false;
  selected = false;
  lastHitTime = -100;
  lastAttacker: Entity | null = null;
  ring: THREE.LineSegments;
  abstract readonly kind: 'unit' | 'building';
  abstract get radius(): number;
  abstract get armor(): number;
  abstract get sight(): number;
  abstract get name(): string;
  /** How tall it stands over its feet (core/stature.ts: the art's numbers, which rules may read). */
  abstract get height(): number;

  constructor(
    public game: Game,
    public team: Side,
    public faction: Faction,
    public model: Model,
  ) {
    game.scene.add(model.root);
    if (model.sprite && !game.opts.headless) game.sprites.add(model.sprite);
    model.root.traverse((o) => (o.userData.entity = this));
    this.ring = game.art.ring(team === NEUTRAL ? 'neutral' : team === game.localTeam ? 'own' : game.allied(team, game.localTeam) ? 'ally' : 'enemy');
    game.scene.add(this.ring);
  }

  setSelected(s: boolean) {
    this.selected = s;
    this.ring.visible = s && !this.dead;
    this.model.setSelected?.(s);
    if (s && this.kind === 'unit') this.game.art.shapeRing(this.ring);
  }

  distTo(x: number, z: number): number {
    return Math.max(0, dhypot(x - this.pos.x, z - this.pos.z) - this.radius);
  }

  /** Where shots land. `r` is the randomness: the sim passes `srand`, effects leave the default. */
  aimPoint(out: Vec3, _r: () => number = Math.random) {
    return out.copy(this.pos).setY(this.pos.y + this.height * 0.45);
  }

  damage(amount: number, from: Entity | null) {
    if (this.dead) return;
    amount = this.game.rime.hit(this, amount, from);
    amount = wardstoned(this, amount, from);
    // the Company of Zeroes: cover, a retreat, a Ribald Gun's volley (Company.ts)
    if (this.game.companies.company.active) amount = this.game.companies.company.taken(this, amount, from);
    // Captain Nell's Last Contract: no one beside her falls
    if (this.hp - amount < 1 && this.game.companies.nell.unbreakable(this)) amount = Math.max(0, this.hp - 1);
    this.hp -= amount;
    this.lastHitTime = this.game.time;
    this.model.flash?.();
    if (from && !this.game.allied(from.team, this.team)) this.lastAttacker = from;
    this.onDamaged(from);
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.setSelected(false);
      this.game.onDeath(this, from);
      this.onDeath(from);
    }
  }

  protected onDamaged(_from: Entity | null) {}
  protected abstract onDeath(killer: Entity | null): void;
  abstract update(dt: number): void;

  dispose() {
    if (this.removed) return;
    this.removed = true;
    this.game.scene.remove(this.model.root);
    this.game.scene.remove(this.ring);
  }
}
