import * as THREE from 'three';
import type { Faction, Team } from '../core/defs';
import type { Game } from '../core/Game';
import type { Model } from './unitModels';
import { makeRingTexture } from '../render/textures';

let nextId = 1;
let ringTex: THREE.Texture | null = null;
const ringGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const ringMats = new Map<string, THREE.MeshBasicMaterial>();

export function ringMaterial(kind: 'own' | 'enemy' | 'neutral') {
  let m = ringMats.get(kind);
  if (!m) {
    ringTex ??= makeRingTexture();
    const c = kind === 'own' ? new THREE.Color(0.3, 1.5, 0.4) : kind === 'enemy' ? new THREE.Color(1.6, 0.3, 0.25) : new THREE.Color(1.4, 1.3, 0.5);
    m = new THREE.MeshBasicMaterial({ map: ringTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    ringMats.set(kind, m);
  }
  return m;
}

export abstract class Entity {
  readonly id = nextId++;
  readonly pos = new THREE.Vector3();
  hp = 1;
  maxHp = 1;
  dead = false;
  removed = false;
  selected = false;
  lastHitTime = -100;
  lastAttacker: Entity | null = null;
  ring: THREE.Mesh;
  abstract readonly kind: 'unit' | 'building';
  abstract get radius(): number;
  abstract get armor(): number;
  abstract get sight(): number;
  abstract get name(): string;

  constructor(
    public game: Game,
    public team: Team | 2,
    public faction: Faction,
    public model: Model,
  ) {
    game.scene.add(model.root);
    model.root.traverse((o) => (o.userData.entity = this));
    this.ring = new THREE.Mesh(ringGeo, ringMaterial(team === 2 ? 'neutral' : team === game.localTeam ? 'own' : 'enemy'));
    this.ring.visible = false;
    this.ring.renderOrder = 5;
    game.scene.add(this.ring);
  }

  setSelected(s: boolean) {
    this.selected = s;
    this.ring.visible = s && !this.dead;
  }

  distTo(x: number, z: number): number {
    return Math.max(0, Math.hypot(x - this.pos.x, z - this.pos.z) - this.radius);
  }

  aimPoint(out: THREE.Vector3) {
    return out.copy(this.pos).setY(this.pos.y + this.model.height * 0.45);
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
