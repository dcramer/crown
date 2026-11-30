import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import { BUILDINGS, UNITS, type BuildingType, type UnitType } from '../core/defs';
import type { Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import { pick } from '../core/util';

/**
 * Simple but persistent opponent: keeps its economy running, rebuilds lost
 * structures, trains a mixed army and launches escalating attack waves.
 */
export class EnemyAI {
  private thinkTimer = 2;
  private waveTimer = 260;
  private waveNumber = 0;
  private defenders = new Set<Unit>();
  private attackers = new Set<Unit>();

  constructor(
    private game: Game,
    private player: Player,
  ) {}

  onUnitProduced(u: Unit) {
    if (u.def.id === 'harvester') return;
    const hq = this.hq();
    if (hq) u.moveTo(hq.cx - 8 + Math.random() * 16, hq.cz + 18 + Math.random() * 8);
  }

  private hq(): Building | undefined {
    return this.player.buildings.find((b) => b.def.id === 'hq' && !b.dead) ?? this.player.buildings.find((b) => !b.dead);
  }

  private count(type: BuildingType) {
    return this.player.buildings.filter((b) => !b.dead && b.def.id === type).length;
  }

  update(dt: number) {
    const p = this.player;
    // modest trickle so the AI never stalls completely
    p.credits += dt * 1.5;
    this.placeReadyBuildings();
    this.thinkTimer -= dt;
    this.waveTimer -= dt;
    this.defendBase();
    if (this.thinkTimer > 0) return;
    this.thinkTimer = 1.5;

    this.planBuildings();
    this.planUnits();
    if (this.waveTimer <= 0) this.launchWave();
  }

  private planBuildings() {
    const p = this.player;
    if (p.queues.structure.items.length || p.queues.structure.ready) return;
    const want: BuildingType | null =
      p.powerProduced - p.powerUsed < 20 && p.credits > 300
        ? 'power'
        : !this.count('refinery')
          ? 'refinery'
          : !this.count('barracks')
            ? 'barracks'
            : !this.count('factory')
              ? 'factory'
              : this.count('refinery') < 2 && p.credits > 4500 && this.game.time > 300
                ? 'refinery'
                : null;
    if (want && p.canProduce('building', want)) p.enqueue('building', want);
    if (!p.queues.defense.items.length && !p.queues.defense.ready && p.credits > 2500 && this.count('tower') < 5 && this.game.time > 240) {
      p.enqueue('building', 'tower');
    }
  }

  private placeReadyBuildings() {
    const p = this.player;
    for (const q of [p.queues.structure, p.queues.defense]) {
      if (!q.ready) continue;
      const type = q.ready.type as BuildingType;
      const hq = this.hq();
      if (!hq) return;
      const [w, h] = BUILDINGS[type].size;
      const off = BUILDINGS[type].category === 'defense' ? { x: -6 + Math.random() * 12, z: 10 + Math.random() * 6 } : { x: -8 + Math.random() * 16, z: -4 + Math.random() * 14 };
      const spot = this.game.findPlacement(1, type, Math.round(hq.tx + off.x - w / 2), Math.round(hq.tz + off.z - h / 2));
      if (spot) {
        q.ready = null;
        this.game.spawnBuilding(type, 1, spot[0], spot[1]);
      }
    }
  }

  private planUnits() {
    const p = this.player;
    const harvesters = p.units.filter((u) => u.def.id === 'harvester' && !u.dead).length;
    const refineries = this.count('refinery');
    if (refineries && harvesters < Math.min(3, refineries + 1) && p.queues.vehicle.items.length === 0 && p.credits > UNITS.harvester.cost) {
      p.enqueue('unit', 'harvester');
      return;
    }
    const army = p.units.filter((u) => !u.dead && u.def.weapon).length;
    if (army > 10 + this.waveNumber * 4 || army > 28) return;
    if (p.queues.infantry.items.length < 2 && p.credits > 300) {
      p.enqueue('unit', pick<UnitType>(['trooper', 'trooper', 'lancer']));
    }
    if (p.queues.vehicle.items.length < 1 && p.credits > 900) {
      const late = this.game.time > 420;
      const options: UnitType[] = late ? ['striker', 'striker', 'raider', 'titan'] : ['striker', 'raider', 'striker'];
      const t = pick(options);
      if (p.canProduce('unit', t)) p.enqueue('unit', t);
      else if (p.canProduce('unit', 'striker')) p.enqueue('unit', 'striker');
    }
  }

  private launchWave() {
    const p = this.player;
    this.waveNumber++;
    const size = Math.min(20, 4 + this.waveNumber * 2);
    const idle = p.units.filter((u) => !u.dead && u.def.weapon && !this.attackers.has(u) && (u.order.type === 'idle' || u.order.type === 'move'));
    if (idle.length < Math.min(size, 6)) {
      this.waveTimer = 30;
      return;
    }
    const wave = idle.slice(0, size);
    const target = this.pickTarget();
    if (!target) return;
    for (const u of wave) {
      this.attackers.add(u);
      this.defenders.delete(u);
    }
    this.game.issueMove(wave, target.x, target.z, true);
    this.waveTimer = Math.max(90, 170 - this.waveNumber * 10);
  }

  private pickTarget(): { x: number; z: number } | null {
    const enemy = this.game.players[0];
    const bs = enemy.buildings.filter((b) => !b.dead);
    // prefer economy targets now and then
    const ref = bs.filter((b) => b.def.id === 'refinery' || b.def.id === 'power');
    const list = ref.length && Math.random() < 0.5 ? ref : bs;
    if (list.length) {
      const b = pick(list);
      return { x: b.cx, z: b.cz };
    }
    const u = enemy.units.find((u) => !u.dead);
    return u ? { x: u.pos.x, z: u.pos.z } : null;
  }

  /** Pull nearby idle units to whatever is hitting our base. */
  private defendBase() {
    const g = this.game;
    for (const b of this.player.buildings) {
      if (b.dead || !b.lastAttacker || g.time - b.lastHitTime > 2) continue;
      const attacker = b.lastAttacker;
      if (attacker.dead) continue;
      for (const u of this.player.units) {
        if (u.dead || !u.def.weapon || this.attackers.has(u)) continue;
        if (u.order.type === 'attack') continue;
        if (Math.hypot(u.pos.x - b.cx, u.pos.z - b.cz) < 45) u.attack(attacker);
      }
      b.lastAttacker = null;
    }
    // attackers that finished their wave become available again
    for (const u of this.attackers) if (u.dead || u.order.type === 'idle') this.attackers.delete(u);
  }
}
