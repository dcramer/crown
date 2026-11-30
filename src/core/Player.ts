import { BUILDINGS, UNITS, type BuildingType, type Team, type UnitType } from './defs';
import type { Game } from './Game';
import type { Building } from '../entities/Building';
import type { Unit } from '../entities/Unit';

export type QueueKind = 'structure' | 'defense' | 'infantry' | 'vehicle';

export interface QueueItem {
  kind: 'unit' | 'building';
  type: UnitType | BuildingType;
  progress: number;
  spent: number;
}

export class ProdQueue {
  items: QueueItem[] = [];
  /** Finished building waiting to be placed. */
  ready: QueueItem | null = null;
  constructor(readonly kind: QueueKind) {}
  count(type: string) {
    return this.items.filter((i) => i.type === type).length;
  }
}

export function itemCost(item: { kind: 'unit' | 'building'; type: string }) {
  return item.kind === 'unit' ? UNITS[item.type as UnitType].cost : BUILDINGS[item.type as BuildingType].cost;
}
export function itemTime(item: { kind: 'unit' | 'building'; type: string }) {
  return item.kind === 'unit' ? UNITS[item.type as UnitType].buildTime : BUILDINGS[item.type as BuildingType].buildTime;
}

export class Player {
  credits: number;
  powerProduced = 0;
  powerUsed = 0;
  readonly queues: Record<QueueKind, ProdQueue> = {
    structure: new ProdQueue('structure'),
    defense: new ProdQueue('defense'),
    infantry: new ProdQueue('infantry'),
    vehicle: new ProdQueue('vehicle'),
  };
  buildings: Building[] = [];
  units: Unit[] = [];
  private fundsWarned = 0;

  constructor(
    readonly team: Team,
    credits: number,
    private game: Game,
  ) {
    this.credits = credits;
  }

  get lowPower() {
    return this.powerUsed > this.powerProduced;
  }

  has(type: BuildingType, requireBuilt = true) {
    return this.buildings.some((b) => !b.dead && b.def.id === type && (!requireBuilt || b.built));
  }

  meetsRequirements(req: BuildingType[]) {
    return req.every((r) => this.has(r));
  }

  canProduce(kind: 'unit' | 'building', type: string) {
    if (kind === 'unit') return this.meetsRequirements(UNITS[type as UnitType].requires);
    const d = BUILDINGS[type as BuildingType];
    return d.buildable && this.meetsRequirements(d.requires);
  }

  queueFor(kind: 'unit' | 'building', type: string): ProdQueue {
    if (kind === 'unit') return UNITS[type as UnitType].producer === 'barracks' ? this.queues.infantry : this.queues.vehicle;
    return BUILDINGS[type as BuildingType].category === 'defense' ? this.queues.defense : this.queues.structure;
  }

  enqueue(kind: 'unit' | 'building', type: string): boolean {
    if (!this.canProduce(kind, type)) return false;
    const q = this.queueFor(kind, type);
    if (kind === 'building' && (q.items.length > 0 || q.ready)) return false;
    if (q.items.length >= 9) return false;
    q.items.push({ kind, type: type as UnitType | BuildingType, progress: 0, spent: 0 });
    return true;
  }

  /** Cancel the last queued instance of a type (refunding what was spent). */
  cancel(kind: 'unit' | 'building', type: string): boolean {
    const q = this.queueFor(kind, type);
    if (q.ready && q.ready.type === type) {
      this.credits += q.ready.spent;
      q.ready = null;
      return true;
    }
    for (let i = q.items.length - 1; i >= 0; i--) {
      if (q.items[i].type === type) {
        this.credits += q.items[i].spent;
        q.items.splice(i, 1);
        return true;
      }
    }
    return false;
  }

  private producerFor(q: ProdQueue): Building | null {
    const want: BuildingType = q.kind === 'infantry' ? 'barracks' : q.kind === 'vehicle' ? 'factory' : 'hq';
    let best: Building | null = null;
    for (const b of this.buildings) if (!b.dead && b.built && b.def.id === want) best = best ?? b;
    return best;
  }

  update(dt: number) {
    this.buildings = this.buildings.filter((b) => !b.dead);
    this.units = this.units.filter((u) => !u.dead);
    let prod = 0,
      used = 0;
    for (const b of this.buildings) {
      if (!b.built) continue;
      if (b.def.power > 0) prod += b.def.power * Math.max(0.5, b.hp / b.maxHp);
      else used -= b.def.power;
    }
    this.powerProduced = Math.round(prod);
    this.powerUsed = used;
    const speed = this.lowPower ? 0.45 : 1;

    for (const q of Object.values(this.queues)) {
      if (q.ready) continue;
      const item = q.items[0];
      if (!item) continue;
      const producer = this.producerFor(q);
      if (!producer) continue;
      if (!this.canProduce(item.kind, item.type)) {
        // lost prerequisite: refund
        this.credits += item.spent;
        q.items.shift();
        continue;
      }
      const cost = itemCost(item);
      const dp = (dt / itemTime(item)) * speed;
      const step = Math.min(cost * dp, cost - item.spent);
      if (this.credits < step) {
        if (this.team === 0 && this.game.time - this.fundsWarned > 8) {
          this.fundsWarned = this.game.time;
          this.game.announce('Insufficient funds', 'warn');
        }
        continue;
      }
      this.credits -= step;
      item.spent += step;
      item.progress = Math.min(1, item.progress + dp);
      if (item.progress >= 1) {
        q.items.shift();
        if (item.kind === 'building') {
          q.ready = item;
          if (this.team === 0) this.game.announce('Construction complete', 'good', 'ready');
        } else {
          this.game.spawnProduced(this, item.type as UnitType, producer);
        }
      }
    }
  }
}
