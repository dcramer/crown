import { BUILDINGS, GLOOM, RESEARCH, START, ageSteps, unitDef, type BuildingKey, type Cost, type Faction, type ResearchKey, type Team, type UnitDef, type UnitKey } from './defs';
import type { Game } from './Game';
import { foundryFood } from './Foundry';
import type { Building } from '../entities/Building';
import type { Unit } from '../entities/Unit';

export interface Stats {
  unitsTrained: number;
  unitsLost: number;
  kills: number;
  buildingsBuilt: number;
  buildingsLost: number;
  razed: number;
  gold: number;
  oil: number;
}

/** A unit's fighting numbers once its side's research is counted (Player.unitStats). */
export interface UnitStats {
  readonly basic: number;
  readonly piercing: number;
  readonly armor: number;
  readonly range: number;
  readonly sight: number;
}

export class Player {
  gold = START.gold;
  /** Aether (the `oil` slot): from ley wells. */
  oil = START.oil;
  /** Income over the last second, for the HUD. */
  income = { gold: 0, oil: 0 };
  researched = new Set<ResearchKey>();
  buildings: Building[] = [];
  units: Unit[] = [];
  stats: Stats = { unitsTrained: 0, unitsLost: 0, kills: 0, buildingsBuilt: 0, buildingsLost: 0, razed: 0, gold: 0, oil: 0 };
  /** Gather-rate multiplier (AI difficulty). */
  harvestBonus = 1;
  /** A war banner (relic) lifts every soldier's damage until this time. */
  bannerUntil = -1;
  ai = false;
  defeated = false;
  /** Gave up (a lockstep match's surrender). */
  surrendered = false;

  constructor(
    readonly team: Team,
    readonly faction: Faction,
    private game: Game,
  ) {}

  // supply is read by every waiting producer each tick and by the HUD each frame, so it's worked out
  // once per game tick; starting a unit's training marks it stale (see Building)
  private foodAt = -1;
  private foodCache = { cap: 0, used: 0 };
  foodStale = true;
  private food() {
    if (this.foodStale || this.foodAt !== this.game.time) {
      let cap = 0,
        used = 0;
      for (const b of this.buildings) {
        if (b.dead) continue;
        if (b.built && b.def.food) cap += b.def.food;
        for (const q of b.queue)
          if (q.kind === 'unit' && q.started) {
            const d = unitDef(this.faction, q.key as UnitKey);
            used += d.food * (d.hatch ?? 1);
          }
      }
      for (const u of this.units) {
        if (u.dead || u.removed) continue;
        used += u.def.food;
        // a Fat Golem's order in hand (Foundry.ts)
        if (u.key === 'golem') used += foundryFood(u);
        // an Overlorn carries the Rimeswarm's supply
        if (u.def.feeds) cap += u.def.feeds;
      }
      this.foodCache = { cap: Math.min(200, cap), used };
      this.foodAt = this.game.time;
      this.foodStale = false;
    }
    return this.foodCache;
  }
  get foodCap() {
    return this.food().cap;
  }
  get foodUsed() {
    return this.food().used;
  }

  has(req: BuildingKey | ResearchKey): boolean {
    if (req in RESEARCH && !(req in BUILDINGS)) return this.researched.has(req as ResearchKey);
    // tier buildings satisfy lower tiers
    const ok = (k: BuildingKey) => this.buildings.some((b) => !b.dead && b.built && b.def.key === k);
    if (req === 'hall') return ok('hall') || ok('keep') || ok('castle');
    if (req === 'keep') return ok('keep') || ok('castle');
    return ok(req as BuildingKey);
  }

  meets(reqs: (BuildingKey | ResearchKey)[]) {
    return reqs.every((r) => this.has(r));
  }

  missing(reqs: (BuildingKey | ResearchKey)[]) {
    return reqs.filter((r) => !this.has(r));
  }

  canAfford(c: Cost) {
    return this.gold >= c.gold && this.oil >= c.oil;
  }

  /** Name of the first resource we lack, or null. */
  lacking(c: Cost): 'gold' | 'oil' | null {
    if (this.gold < c.gold) return 'gold';
    if (this.oil < c.oil) return 'oil';
    return null;
  }

  spend(c: Cost) {
    this.gold -= c.gold;
    this.oil -= c.oil;
  }

  refund(c: Cost, frac = 1) {
    this.gold += Math.floor(c.gold * frac);
    this.oil += Math.floor(c.oil * frac);
  }

  /** Each unit def's stats under this side's research, worked out once per research learnt (read per blow and per scan). */
  private statCache = new Map<UnitDef, UnitStats>();
  private statsFor = 0;

  /** Effective stats with upgrades applied. Shared: read, never change. */
  unitStats(def: UnitDef): UnitStats {
    // research is only ever learnt, never lost, so its count says when the cache is stale
    if (this.statsFor !== this.researched.size) {
      this.statCache.clear();
      this.statsFor = this.researched.size;
    }
    let s = this.statCache.get(def);
    if (!s) this.statCache.set(def, (s = this.upgraded(def)));
    return s;
  }

  private upgraded(def: UnitDef): UnitStats {
    let basic = def.basic,
      piercing = def.piercing,
      armor = def.armor,
      range = def.range,
      sight = def.sight;
    const r = this.researched;
    // (the Rimeswarm's Lurcher is a Hydrolisk underground: it takes the spines' upgrades, not the claws')
    const shoots = def.key === 'ranged' || def.key === 'longbow' || (this.faction === 'rime' && def.key === 'cavalry');
    if (!shoots && (def.key === 'melee' || def.key === 'cavalry' || def.key === 'bear')) {
      basic += (r.has('melee1') ? 2 : 0) + (r.has('melee2') ? 2 : 0);
      armor += (r.has('armor1') ? 2 : 0) + (r.has('armor2') ? 2 : 0);
    }
    if (shoots) {
      piercing += (r.has('ranged1') ? 1 : 0) + (r.has('ranged2') ? 1 : 0);
      if (r.has('ranger')) {
        range += 1;
        sight += 3;
      }
    }
    // the Empire's lines step up with each Age past the Dim, as they rename (Militia to Long Swordsman); its archers only
    // from the Castle Age (balance round 10: at +1 from the Feudal Age they pierced 11 to everyone else's 8, and won 57%)
    if (this.faction === 'crown') {
      const ages = ageSteps(r);
      if (def.key === 'melee' || def.key === 'cavalry') {
        basic += ages;
        armor += ages;
      } else if (def.key === 'ranged' || def.key === 'longbow') piercing += Math.max(0, ages - 1);
    }
    if (this.faction === 'crown' && def.key === 'worker' && r.has('gloom')) armor += GLOOM.armor;
    if (def.key === 'siege') basic += (r.has('siege1') ? 15 : 0) + (r.has('siege2') ? 15 : 0);
    return { basic, piercing, armor, range, sight };
  }

  tier() {
    if (this.has('castle')) return 3;
    if (this.has('keep')) return 2;
    return 1;
  }

  /** Drop the fallen from the side's lists (in place: no new arrays, no closures, every step). */
  update() {
    prune(this.buildings);
    prune(this.units);
  }
}

/** Remove the dead from a list in place, keeping the order. */
function prune(list: { dead: boolean }[]) {
  let n = 0;
  for (let i = 0; i < list.length; i++) if (!list[i].dead) list[n++] = list[i];
  list.length = n;
}
