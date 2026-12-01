import * as THREE from 'three';
import { type Faction, type Team, NEUTRAL, type Side } from '../core/defs';
import type { Game } from '../core/Game';
import type { Model } from './model';
import { dhypot } from '../core/dmath';
import { wardstoned } from '../core/Lionguard';

let nextId = 1;
/** Ids are part of the lockstep state (commands name entities by id): every game numbers from 1. */
export function resetEntityIds() {
  nextId = 1;
}
let ringTex: THREE.Texture | null = null;
/** Unit square outline standing upright (x −½..½, y 0..1): the classic selection box. */
// selection marker: four corner brackets around the sprite (a full box cut through neighbours)
const B = 0.24;
const ringGeo = new THREE.BufferGeometry().setAttribute(
  'position',
  new THREE.Float32BufferAttribute(
    [
      [-0.5, 0, -0.5 + B, 0], [-0.5, 0, -0.5, B],
      [0.5, 0, 0.5 - B, 0], [0.5, 0, 0.5, B],
      [-0.5, 1, -0.5 + B, 1], [-0.5, 1, -0.5, 1 - B],
      [0.5, 1, 0.5 - B, 1], [0.5, 1, 0.5, 1 - B],
    ].flatMap(([x0, y0, x1, y1]) => [x0, y0, 0, x1, y1, 0]),
    3,
  ),
);
/** Compact marker for crowds and the 1× view: a short underline at the unit's feet. */
// compact mark: a short double bar over the head (an underline at the feet vanished into the grass)
const footGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.24, 0.9, 0, 0.24, 0.9, 0, -0.24, 0.875, 0, 0.24, 0.875, 0], 3));
let compactRings = false;
/** Switch unit selection markers between corner brackets and compact underlines. */
export function setCompactRings(on: boolean) {
  compactRings = on;
}
export function unitRingGeometry() {
  return compactRings ? footGeo : ringGeo;
}
const ringMats = new Map<string, THREE.LineBasicMaterial>();

function thinRing() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.stroke();
  // classic corner ticks
  ctx.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2) + Math.PI / 4;
    ctx.beginPath();
    ctx.arc(64, 64, 58, a - 0.18, a + 0.18);
    ctx.stroke();
  }
  return new THREE.CanvasTexture(c);
}

export function ringMaterial(kind: 'own' | 'ally' | 'enemy' | 'neutral') {
  let m = ringMats.get(kind);
  if (!m) {
    // own green, allies teal, foes red, the neutral world gold
    const c = kind === 'own' ? 0x38f048 : kind === 'ally' ? 0x40d0e0 : kind === 'enemy' ? 0xf04030 : 0xf0e060;
    // transparent pass, so renderOrder puts marks over the sprites (opaque ones drew first and were hidden)
    m = new THREE.LineBasicMaterial({ color: c, depthTest: false, depthWrite: false, transparent: true });
    ringMats.set(kind, m);
  }
  return m;
}
void thinRing;
void ringTex;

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
  ring: THREE.LineSegments;
  abstract readonly kind: 'unit' | 'building';
  abstract get radius(): number;
  abstract get armor(): number;
  abstract get sight(): number;
  abstract get name(): string;

  constructor(
    public game: Game,
    public team: Side,
    public faction: Faction,
    public model: Model,
  ) {
    game.scene.add(model.root);
    if (model.sprite && !game.opts.headless) game.sprites.add(model.sprite);
    model.root.traverse((o) => (o.userData.entity = this));
    this.ring = new THREE.LineSegments(ringGeo, ringMaterial(team === NEUTRAL ? 'neutral' : team === game.localTeam ? 'own' : game.allied(team, game.localTeam) ? 'ally' : 'enemy'));
    this.ring.visible = false;
    this.ring.renderOrder = 60;
    this.ring.frustumCulled = false;
    game.scene.add(this.ring);
  }

  setSelected(s: boolean) {
    this.selected = s;
    this.ring.visible = s && !this.dead;
    this.model.setSelected?.(s);
    if (s && this.kind === 'unit') this.ring.geometry = unitRingGeometry();
  }

  distTo(x: number, z: number): number {
    return Math.max(0, dhypot(x - this.pos.x, z - this.pos.z) - this.radius);
  }

  /** Where shots land. `r` is the randomness: the sim passes `srand`, effects leave the default. */
  aimPoint(out: THREE.Vector3, _r: () => number = Math.random) {
    return out.copy(this.pos).setY(this.pos.y + this.model.height * 0.45);
  }

  damage(amount: number, from: Entity | null) {
    if (this.dead) return;
    amount = this.game.rime.hit(this, amount, from);
    amount = wardstoned(this, amount, from);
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
