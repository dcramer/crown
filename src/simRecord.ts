/**
 * The game record (`GameSpec.record`, tools/verify-ai/): what each side did, told so a person reading a few numbers
 * can tell a good player from a busy one. One record per headless game: the opening, the unit mix, the timings, a
 * strength curve every 10 s, the "looks dumb" counters and the plausibility numbers (docs/AI.md, "How to verify").
 *
 * Black box on purpose: it watches units, buildings and the orders that reach them, never an AI's own fields, so it
 * judges any AI the ai-design session writes. Read-only: it reads sim state and wraps `ai.update`, `game.apply`,
 * `game.onDeath`, `Unit.command` and `Building.enqueue` only to watch them pass, so a game with the record on hashes
 * the same as one without (src/determinism.ts plays one each way). It never calls the AI's own methods: `Intel`
 * caches its answers per sweep, and a call from here at another moment would hand the AI a different answer.
 */
import type { Game } from './core/Game';
import { isSeat, type Team } from './core/defs';
import { Unit, type Order } from './entities/Unit';
import { Building, type QueueItem } from './entities/Building';
import type { Entity } from './entities/Entity';
import { TILE } from './world/GameMap';
import { soldier } from './simIdle';
import { isCamp } from './core/Carry';

/** One side's record. Times are game minutes (null: never); rates are per side unless named per unit. */
export interface SideRecord {
  team: number;
  /** The first 15 build, train, research and tier-up orders: `b:barracks`, `t:melee`, `r:feudal`, `u:keep`. */
  opening: string[];
  /** Every unit queued: [game minute, unit key] (the adaptation check reads production from it). */
  train: [number, string][];
  /** Soldiers' supply share by unit key at game minutes 5, 10 and 15 (null: the game didn't reach it). */
  mix: (Record<string, number> | null)[];
  times: {
    /** First sight of a foe's seat of power. */
    scout: number | null;
    /** First works, well or seat raised more than 45 tiles from the side's start. */
    expand: number | null;
    /** Each tier reached (2, then 3). */
    tiers: number[];
    /** First foe building struck, or foe worker slain, by this side. */
    attack: number | null;
  };
  /** Every 10 s: army worth (soldiers' cost, scaled by health) and economy worth (workers and standing buildings). */
  army: number[];
  econ: number[];
  dumb: {
    /** Soldier-minutes lived: the denominator of the per-unit rates. */
    soldierMin: number;
    /** Units whose move order went under a tile in 10 s, short of its goal; and the longest such stall (s). */
    stuck: number;
    stuckMax: number;
    /** Ordered goals that flipped A→B→A within 5 s. */
    oscillation: number;
    /** Pushes (half the soldiers in the foe's half), those that came home without a fight, and back-to-back turn-backs. */
    pushes: number;
    pushNoFight: number;
    retreatLoops: number;
    /** Army spread (tiles, median distance from the middle) at each push's first fight, or its deepest point without one. */
    pushSpread: number[];
    /** A building struck for 5 s while two or more idle soldiers stood within 25 tiles. */
    threatIgnored: number;
    /** Seconds spent striking a defence while an undefended worker or production building stood within 25 tiles of it. */
    wrongTarget: number;
    /** Shots in flight at a foe unit when it fell (wasted), and foe units slain. */
    overkillShots: number;
    kills: number;
    /** Fights entered away from home (35+ tiles from the side's buildings), and those at local odds under 0.5. */
    fights: number;
    badFights: number;
    /** Share of the map's 32×32 cells (8 tiles each) a unit of the side has stood in by game minute 10, and by the end. */
    scout10: number;
    scoutEnd: number;
  };
  /** The first few of each counted thing, said plainly with where and when (a person reviewing the game starts here). */
  examples: string[];
  /**
   * What the side's AI said of itself through its own trace hook (`ai.trace`, src/ai), when the build has one: calls per
   * kind, how its pushes ended (by its reason), the odds it retreated at, the strategies it drew, and what it took the foe
   * for (`recognised`; scored against the foe's own `strategy.draw` in the report).
   */
  said?: { kinds: Record<string, number>; pushEnd: Record<string, number>; retreatOdds: number[]; draws: string[]; recognised: string[] };
  plaus: {
    /** Orders (a group order counts once) issued by the side's AI or bot. */
    commands: number;
    /** The most in any 5 s of game time. */
    commandsMax5s: number;
    /** Seconds from the side's first sight of a foe force near its buildings to its first order answering it. */
    reactions: number[];
  };
}

export interface GameRecord {
  sides: SideRecord[];
}

const MARKS = [5, 10, 15];
/** Coarse cells for scout reach: 8 tiles each. */
const CELL = 8 * TILE;
const CELLS = 32;
const worth = (u: Unit | Building) => u.def.cost.gold + u.def.cost.oil;
const far = (x1: number, z1: number, x2: number, z2: number, d: number) => (x1 - x2) * (x1 - x2) + (z1 - z2) * (z1 - z2) > d * d;
/** Distance, by sqrt (exact in every engine): the record never feeds the sim, but keeps to the sim's arithmetic anyway. */
const dist = (x1: number, z1: number, x2: number, z2: number) => Math.sqrt((x1 - x2) * (x1 - x2) + (z1 - z2) * (z1 - z2));

/** What a goal is, for oscillation: a target, or a point. */
interface Goal {
  id: number;
  x: number;
  z: number;
  t: number;
}
interface Threat {
  x: number;
  z: number;
  seen: number;
  last: number;
  answered: boolean;
}
interface Push {
  start: number;
  soldiers: number;
  fought: boolean;
  spread: number | null;
  deepest: number;
  deepSpread: number;
}

// ---------------------------------------------------------------------------------------------------------------
// Watching orders pass. The wraps are put on once per thread and call whoever is watching (the record, the decision
// trace: src/simTrace.ts); with nobody watching they pass straight through.

export interface OrderWatcher {
  ordered(u: Unit, o: Order): void;
  queued(b: Building, kind: QueueItem['kind'], key: QueueItem['key']): void;
}
const watchers = new Set<OrderWatcher>();
let wrapped = false;
/** Watch every order a unit takes and every queue order taken; returns the unwatch. */
export function watchOrders(w: OrderWatcher): () => void {
  watchers.add(w);
  if (!wrapped) {
    wrapped = true;
    const command = Unit.prototype.command;
    Unit.prototype.command = function (this: Unit, o: Order, fromQueue?: boolean) {
      for (const x of watchers) x.ordered(this, o);
      return command.call(this, o, fromQueue);
    };
    const enqueue = Building.prototype.enqueue;
    Building.prototype.enqueue = function (this: Building, kind: QueueItem['kind'], key: QueueItem['key']) {
      const err = enqueue.call(this, kind, key);
      if (err === null) for (const x of watchers) x.queued(this, kind, key);
      return err;
    };
  }
  return () => void watchers.delete(w);
}

// The AI's own trace hook (`ai.trace?.(kind, data)`, owned by src/ai, null unless a tool sets it): one dispatcher per AI,
// so the record and the decision trace can both listen. Write-only: nothing the listeners do reaches the AI.
export type AITraceSink = (kind: string, data: Record<string, number | string>) => void;
const aiSinks = new WeakMap<object, Set<AITraceSink>>();
/** Listen to an AI's trace calls; returns the unlisten (the hook goes back to null with no one listening). */
export function hearAI(ai: object, sink: AITraceSink): () => void {
  const a = ai as { trace?: AITraceSink | null };
  let set = aiSinks.get(ai);
  if (!set) {
    const s = (set = new Set());
    aiSinks.set(ai, s);
    a.trace = (kind, data) => {
      for (const f of s) f(kind, data);
    };
  }
  set.add(sink);
  return () => {
    set.delete(sink);
    if (!set.size) {
      aiSinks.delete(ai);
      a.trace = null;
    }
  };
}

class Recorder implements OrderWatcher {
  private sides: SideRecord[];
  private n: number;
  private nextSec = 1;
  private nextSample = 10;
  private nextSight = 0;
  /** Who is giving orders now: an AI's team during its update, a side's during an applied command. */
  private acting: number | null = null;
  private inApply = false;
  /** This update's orders already counted, per side (a group order reaches each unit: it counts once). */
  private seenOrders: Set<string>;
  private orderTimes: number[][];
  private seenBuildings = new WeakSet<Building>();
  private seenQueue = new WeakSet<QueueItem>();
  private tier: number[];
  private goals = new Map<Unit, Goal[]>();
  private anchors = new Map<Unit, { o: Order; x: number; z: number; t: number; counted: boolean }>();
  private hitSince = new Map<Building, { t: number; flagged: boolean }>();
  private fightingLast = new Set<Unit>();
  private fightsAt: { x: number; z: number; t: number }[][];
  private cells: Uint8Array[];
  private cellsAt10: number[];
  private threats: Threat[][];
  /** Foe soldiers near a side's buildings (refreshed each second), checked for sight every 0.1 s. */
  private near: Unit[][];
  private push: (Push | null)[];
  private lastTurnBack: number[];
  private starts: { x: number; z: number }[];
  private unwatch: () => void;
  private unhear: (() => void)[] = [];

  constructor(private g: Game) {
    this.n = g.players.length;
    const each = <T>(f: () => T) => g.players.map(f);
    this.sides = g.players.map((p) => ({
      team: p.team,
      opening: [],
      train: [],
      mix: [],
      times: { scout: null, expand: null, tiers: [], attack: null },
      army: [],
      econ: [],
      dumb: { soldierMin: 0, stuck: 0, stuckMax: 0, oscillation: 0, pushes: 0, pushNoFight: 0, retreatLoops: 0, pushSpread: [], threatIgnored: 0, wrongTarget: 0, overkillShots: 0, kills: 0, fights: 0, badFights: 0, scout10: 0, scoutEnd: 0 },
      plaus: { commands: 0, commandsMax5s: 0, reactions: [] },
      examples: [],
    }));
    this.seenOrders = new Set();
    this.orderTimes = each(() => []);
    this.tier = g.players.map((p) => p.tier());
    this.fightsAt = each(() => []);
    this.cells = each(() => new Uint8Array(CELLS * CELLS));
    this.cellsAt10 = each(() => -1);
    this.threats = each(() => []);
    this.near = each(() => []);
    this.push = each(() => null);
    this.lastTurnBack = each(() => -1e9);
    this.starts = g.players.map((p) => ({ x: (g.map.starts[p.team].tx + 2) * TILE, z: (g.map.starts[p.team].tz + 2) * TILE }));
    for (const p of g.players) for (const b of p.buildings) this.seenBuildings.add(b);
    this.unwatch = watchOrders(this);
    for (const ai of g.ais) {
      const run = ai.update.bind(ai),
        t = ai.player.team;
      ai.update = (dt: number) => {
        this.acting = t;
        this.seenOrders.clear();
        try {
          run(dt);
        } finally {
          this.acting = null;
        }
      };
      this.unhear.push(hearAI(ai, (kind, d) => this.heard(t, kind, d)));
    }
    const apply = g.apply.bind(g);
    g.apply = (team: Team, c) => {
      // a bot's command is one order; an AI's applied command is one of its update's
      const outer = this.acting === null;
      if (outer) {
        this.acting = team;
        this.seenOrders.clear();
      }
      const at = 'x' in c && 'z' in c && typeof c.x === 'number' && typeof c.z === 'number' ? { x: c.x, z: c.z } : null;
      if (!this.inApply) this.count(team, `c:${JSON.stringify(c)}`, at);
      this.inApply = true;
      try {
        return apply(team, c);
      } finally {
        this.inApply = false;
        if (outer) this.acting = null;
      }
    };
    const death = g.onDeath.bind(g);
    g.onDeath = (e: Entity, killer: Entity | null) => {
      this.died(e, killer);
      death(e, killer);
    };
  }

  // ------------------------------------------------------------------ orders

  /** An order reaching a unit (Unit.command), from whoever is acting. */
  ordered(u: Unit, o: Order) {
    const t = this.acting;
    if (t === null || u.team !== t || this.inApply) {
      if (t !== null && this.inApply && u.team === t) this.goal(u, o);
      return;
    }
    const tg = 'target' in o && o.target ? o.target.id : -1;
    const pt = o.type === 'move' || o.type === 'attackMove' || o.type === 'attackGround' ? o : o.type === 'build' ? { x: o.tx * TILE, z: o.tz * TILE } : 'target' in o && o.target ? o.target.pos : null;
    const key = `${o.type}:${tg >= 0 ? tg : pt ? `${Math.round(pt.x / (6 * TILE))},${Math.round(pt.z / (6 * TILE))}` : ''}`;
    this.count(t, key, pt);
    this.goal(u, o);
  }

  queued(b: Building, kind: QueueItem['kind'], key: QueueItem['key']) {
    if (this.acting === null || b.team !== this.acting || this.inApply) return;
    this.count(this.acting, `q:${b.id}:${kind}:${key}`, null);
  }

  private count(team: number, key: string, pt: { x: number; z: number } | null) {
    if (this.seenOrders.has(key)) return;
    this.seenOrders.add(key);
    const s = this.sides[team];
    if (!s) return;
    s.plaus.commands++;
    const times = this.orderTimes[team];
    const now = this.g.time;
    times.push(now);
    while (times.length && now - times[0] > 5) times.shift();
    if (times.length > s.plaus.commandsMax5s) {
      s.plaus.commandsMax5s = times.length;
      if (times.length > 22) s.examples = [...s.examples.filter((e) => !e.startsWith('busiest')), `busiest ${this.min()}m: ${times.length} orders in 5 s, the last ${key}`];
    }
    // an order toward a threat the side has seen answers it
    if (pt)
      for (const th of this.threats[team])
        if (!th.answered && th.seen >= 0 && !far(pt.x, pt.z, th.x, th.z, 20 * TILE)) {
          th.answered = true;
          s.plaus.reactions.push(Math.round((now - th.seen) * 100) / 100);
        }
  }

  /** A→B→A within 5 s: the goal (a target, or a point within 4 tiles) came back after going elsewhere. */
  private goal(u: Unit, o: Order) {
    const pt = o.type === 'move' || o.type === 'attackMove' ? o : null;
    const id = o.type === 'attack' ? o.target.id : -1;
    if (!pt && id < 0) return;
    const now = this.g.time;
    const g: Goal = { id, x: pt?.x ?? 0, z: pt?.z ?? 0, t: now };
    const same = (a: Goal, b: Goal) => (a.id >= 0 || b.id >= 0 ? a.id === b.id : !far(a.x, a.z, b.x, b.z, 4 * TILE));
    const h = this.goals.get(u) ?? this.goals.set(u, []).get(u)!;
    const last = h[h.length - 1];
    if (last && same(last, g)) {
      last.t = now;
      return;
    }
    const prev = h[h.length - 2];
    if (prev && last && same(prev, g) && now - prev.t <= 5 && (g.id >= 0 || far(last.x, last.z, g.x, g.z, 8 * TILE)) && this.sides[u.team]) {
      this.sides[u.team].dumb.oscillation++;
      this.eg(u.team, 'oscillation', `${u.key} ${o.type} ${g.id >= 0 ? `#${prev.id}→#${last.id}→#${g.id}` : `${Math.round(prev.x / TILE)},${Math.round(prev.z / TILE)}→${Math.round(last.x / TILE)},${Math.round(last.z / TILE)}→back`} in ${Math.round((now - prev.t) * 10) / 10} s`, u.pos.x, u.pos.z);
    }
    h.push(g);
    if (h.length > 2) h.shift();
  }

  private died(e: Entity, killer: Entity | null) {
    if (!(e instanceof Unit) || !killer || killer.team >= this.n || e.team === killer.team) return;
    const s = this.sides[killer.team];
    if (e.team < this.n && this.g.allied(e.team, killer.team)) return;
    s.dumb.kills++;
    for (const p of this.g.combat.flying) if (p.target === e && p.team === killer.team && !p.splash) s.dumb.overkillShots++;
    if (e.isWorker && e.team < this.n && s.times.attack === null) s.times.attack = this.min();
  }

  // ------------------------------------------------------------------ the clock

  private min() {
    return Math.round((this.g.time / 60) * 100) / 100;
  }

  /** Call after every step. */
  tick() {
    const g = this.g;
    if (g.frameNo >= this.nextSight) {
      this.nextSight = g.frameNo + 6;
      for (let t = 0; t < this.n; t++) this.sight(t);
    }
    if (g.time < this.nextSec) return;
    this.nextSec += 1;
    for (let t = 0; t < this.n; t++) this.second(t);
    if (g.time >= this.nextSample) {
      this.nextSample += 10;
      for (let t = 0; t < this.n; t++) this.sample(t);
    }
  }

  private second(t: number) {
    const g = this.g,
      p = g.players[t],
      s = this.sides[t],
      now = g.time;
    if (p.defeated) return;
    // the opening: buildings laid out and queue orders, as they appear
    for (const b of p.buildings) {
      if (b.dead) continue;
      if (!this.seenBuildings.has(b)) {
        this.seenBuildings.add(b);
        this.note(s, `b:${b.key}`);
        if (s.times.expand === null && (b.def.crew || isCamp(b) || isSeat(b.key)) && far(b.cx, b.cz, this.starts[t].x, this.starts[t].z, 45 * TILE)) s.times.expand = this.min();
      }
      for (const q of b.queue)
        if (!this.seenQueue.has(q)) {
          this.seenQueue.add(q);
          this.note(s, `${q.kind === 'unit' ? 't' : q.kind === 'research' ? 'r' : 'u'}:${q.key}`);
          if (q.kind === 'unit') s.train.push([this.min(), q.key]);
        }
    }
    const tier = p.tier();
    if (tier > this.tier[t]) {
      for (let k = this.tier[t]; k < tier; k++) s.times.tiers.push(this.min());
      this.tier[t] = tier;
    }
    for (const m of MARKS) if (s.mix.length < MARKS.indexOf(m) + 1 && now >= m * 60) s.mix.push(this.mixNow(t));

    const foes = g.foes(t);
    // the foe's seat in sight, and its buildings struck. A Company camp or a Gnash Yurt packed on the road is still its seat.
    if (s.times.scout === null)
      for (const f of foes)
        for (const u of g.players[f].units) {
          if (u.dead || u.key !== 'camp') continue;
          const cargo = g.companies.cargo(u);
          if (cargo && isSeat(cargo) && this.seen(t, u.pos.x, u.pos.z, TILE)) s.times.scout = this.min();
        }
    for (const f of foes)
      for (const b of g.players[f].buildings) {
        if (b.dead) continue;
        if (s.times.scout === null && isSeat(b.key) && this.seen(t, b.cx, b.cz, (b.size / 2) * TILE)) s.times.scout = this.min();
        if (s.times.attack === null && b.lastAttacker?.team === t && now - b.lastHitTime < 1.05) s.times.attack = this.min();
        // striking a defence while softer prey stands by it undefended
        if (b.def.weapon && b.lastAttacker?.team === t && now - b.lastHitTime < 1.05 && this.softBy(f, b)) s.dumb.wrongTarget++;
      }

    // soldiers: stalls, fights, the push, scout reach, idle hands by a building under attack
    const st = this.starts[t];
    const foeStart = this.nearestFoeStart(t, st.x, st.z);
    let soldiers = 0,
      forward = 0;
    const fwd: Unit[] = [];
    let fighting = false;
    for (const u of p.units) {
      if (u.dead || u.hidden) continue;
      const cx = Math.min(CELLS - 1, Math.max(0, Math.floor(u.pos.x / CELL))),
        cz = Math.min(CELLS - 1, Math.max(0, Math.floor(u.pos.z / CELL)));
      this.cells[t][cz * CELLS + cx] = 1;
      this.stall(s, u, now);
      if (!soldier(u)) continue;
      soldiers++;
      const foeTarget = !!u.target && !u.target.dead && u.target.team < this.n && !g.allied(u.target.team, t);
      if (foeStart && far(u.pos.x, u.pos.z, st.x, st.z, dist(u.pos.x, u.pos.z, foeStart.x, foeStart.z))) {
        forward++;
        fwd.push(u);
        if (foeTarget) fighting = true;
      }
      if (foeTarget && !this.fightingLast.has(u)) this.engaged(t, u);
      if (foeTarget) this.fightingLast.add(u);
      else this.fightingLast.delete(u);
    }
    s.dumb.soldierMin += soldiers / 60;
    if (now >= 600 && this.cellsAt10[t] < 0) this.cellsAt10[t] = this.reach(t);
    this.pushStep(t, soldiers, forward, fwd, fighting, foeStart);
    this.threatened(t);
    // foe soldiers near our buildings: the candidates the sight check watches
    const near: Unit[] = (this.near[t] = []);
    for (const f of foes)
      for (const u of g.players[f].units) {
        if (u.dead || u.hidden || !soldier(u)) continue;
        if (this.nearOurs(t, u.pos.x, u.pos.z, 25 * TILE)) near.push(u);
      }
    for (const th of this.threats[t]) if (near.some((u) => !far(u.pos.x, u.pos.z, th.x, th.z, 30 * TILE))) th.last = now;
    this.threats[t] = this.threats[t].filter((th) => now - th.last < 20);
  }

  /** Keep the first three examples of each kind. */
  private eg(t: number, kind: string, what: string, x: number, z: number) {
    const s = this.sides[t];
    if (!s || s.examples.filter((e) => e.startsWith(kind)).length >= 3) return;
    s.examples.push(`${kind} ${this.min()}m @${Math.round(x / TILE)},${Math.round(z / TILE)}: ${what}`);
  }

  private note(s: SideRecord, what: string) {
    if (s.opening.length < 15) s.opening.push(what);
  }

  private mixNow(t: number): Record<string, number> {
    const out: Record<string, number> = {};
    let all = 0;
    for (const u of this.g.players[t].units) {
      if (!soldier(u) || u.hidden) continue;
      const f = u.def.food || 0.5;
      out[u.key] = (out[u.key] ?? 0) + f;
      all += f;
    }
    for (const k in out) out[k] = Math.round((out[k] / all) * 100) / 100;
    return out;
  }

  /** Is (x, z) within sight of one of this side's (or its allies') units or buildings? */
  private seen(t: number, x: number, z: number, pad: number) {
    const g = this.g;
    for (const e of g.spatial.near(x, z, 16 * TILE + pad)) {
      if (e.dead || !g.allied(e.team, t) || (e instanceof Unit && e.hidden)) continue;
      const r = (e instanceof Building ? e.sight + e.size / 2 : (e as Unit).seeing) * TILE + pad;
      if (!far(e.pos.x, e.pos.z, x, z, r)) return true;
    }
    return false;
  }

  private nearOurs(t: number, x: number, z: number, r: number) {
    for (const b of this.g.players[t].buildings) if (!b.dead && !far(b.cx, b.cz, x, z, r)) return true;
    return false;
  }

  private nearestFoeStart(t: number, x: number, z: number) {
    let best: { x: number; z: number } | null = null,
      bd = Infinity;
    for (const f of this.g.foes(t)) {
      const s = this.starts[f];
      const d = dist(s.x, s.z, x, z);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  }

  /** A unit with a move order that has gone under a tile in 10 s, short of its goal: stuck. */
  private stall(s: SideRecord, u: Unit, now: number) {
    const o = u.order;
    if ((o.type !== 'move' && o.type !== 'attackMove') || (u.target && !u.target.dead)) {
      this.anchors.delete(u);
      return;
    }
    const a = this.anchors.get(u);
    if (!a || a.o !== o || far(u.pos.x, u.pos.z, a.x, a.z, TILE)) {
      this.anchors.set(u, { o, x: u.pos.x, z: u.pos.z, t: now, counted: a?.o === o && a.counted });
      return;
    }
    if (now - a.t < 10 || !far(u.pos.x, u.pos.z, o.x, o.z, 6 * TILE)) return;
    if (!a.counted) {
      a.counted = true;
      s.dumb.stuck++;
      this.eg(s.team, 'stuck', `${u.key} on ${o.type} to ${Math.round(o.x / TILE)},${Math.round(o.z / TILE)}`, u.pos.x, u.pos.z);
    }
    if (now - a.t > s.dumb.stuckMax) s.dumb.stuckMax = Math.round(now - a.t);
  }

  /** A soldier of ours took a foe target: a new fight, if none is going on near it, weighed where it stands. */
  private engaged(t: number, u: Unit) {
    const g = this.g,
      now = g.time;
    const live = (this.fightsAt[t] = this.fightsAt[t].filter((f) => now - f.t < 20));
    const on = live.find((f) => !far(f.x, f.z, u.pos.x, u.pos.z, 20 * TILE));
    if (on) {
      on.t = now;
      return;
    }
    live.push({ x: u.pos.x, z: u.pos.z, t: now });
    // a fight at home is forced on the side; one 35 tiles from everything it owns, it chose
    if (this.nearOurs(t, u.pos.x, u.pos.z, 35 * TILE)) return;
    let ours = 0,
      theirs = 0;
    for (const e of g.spatial.near(u.pos.x, u.pos.z, 14 * TILE)) {
      if (e.dead || far(e.pos.x, e.pos.z, u.pos.x, u.pos.z, 14 * TILE) || e.team >= this.n) continue;
      const hp = e.maxHp ? e.hp / e.maxHp : 1;
      if (e instanceof Unit) {
        if (e.hidden || !soldier(e)) continue;
        if (g.allied(e.team, t)) ours += worth(e) * hp;
        else theirs += worth(e) * hp;
      } else if (e instanceof Building && e.def.weapon && !g.allied(e.team, t)) theirs += worth(e) * hp;
    }
    const s = this.sides[t];
    s.dumb.fights++;
    if (theirs > 0 && ours / theirs < 0.5) {
      s.dumb.badFights++;
      this.eg(t, 'badfight', `${Math.round(ours)} against ${Math.round(theirs)}`, u.pos.x, u.pos.z);
    }
  }

  /** The push: half the soldiers (four at least) in the foe's half starts one; under a sixth there ends it. */
  private pushStep(t: number, soldiers: number, forward: number, fwd: Unit[], fighting: boolean, foe: { x: number; z: number } | null) {
    const s = this.sides[t],
      now = this.g.time;
    let p = this.push[t];
    if (!p && forward >= Math.max(4, soldiers * 0.4)) p = this.push[t] = { start: now, soldiers: forward, fought: false, spread: null, deepest: Infinity, deepSpread: 0 };
    if (!p) return;
    if (fighting && !p.fought) {
      p.fought = true;
      p.spread = spread(fwd);
    }
    if (foe && fwd.length) {
      let d = 0;
      for (const u of fwd) d += dist(u.pos.x, u.pos.z, foe.x, foe.z);
      d /= fwd.length;
      if (d < p.deepest) {
        p.deepest = d;
        p.deepSpread = spread(fwd);
      }
    }
    if (forward >= Math.max(2, soldiers * 0.15) && soldiers > 0) return;
    this.push[t] = null;
    s.dumb.pushes++;
    s.dumb.pushSpread.push(p.spread ?? p.deepSpread);
    if (!p.fought) {
      s.dumb.pushNoFight++;
      if (now - this.lastTurnBack[t] < 180) s.dumb.retreatLoops++;
      this.lastTurnBack[t] = now;
    }
  }

  /** Our buildings under attack: a threat ignored when idle soldiers stand by for 5 s of it. */
  private threatened(t: number) {
    const g = this.g,
      now = g.time;
    for (const b of g.players[t].buildings) {
      const hit = !b.dead && !!b.lastAttacker && b.lastAttacker.team !== t && now - b.lastHitTime < 1.05;
      if (!hit) {
        this.hitSince.delete(b);
        continue;
      }
      const h = this.hitSince.get(b) ?? this.hitSince.set(b, { t: now, flagged: false }).get(b)!;
      if (h.flagged || now - h.t < 5) continue;
      let idle = 0;
      for (const e of g.spatial.near(b.cx, b.cz, 25 * TILE))
        if (e instanceof Unit && e.team === t && !e.dead && !e.hidden && soldier(e) && e.order.type === 'idle' && !(e.target && !e.target.dead) && !far(e.pos.x, e.pos.z, b.cx, b.cz, 25 * TILE)) idle++;
      if (idle >= 2) {
        h.flagged = true;
        this.sides[t].dumb.threatIgnored++;
        this.eg(t, 'ignored', `${b.key} struck by ${b.lastAttacker!.name} with ${idle} idle soldiers by`, b.cx, b.cz);
      }
    }
  }

  /** A worker or production building of `f` within 25 tiles of this defence, with no defence or soldier of theirs by it. */
  private softBy(f: number, tower: Building) {
    const g = this.g;
    // (a copy: `near()` hands back one reused array, and the walk below needs its own)
    for (const e of g.spatial.query(tower.cx, tower.cz, 25 * TILE)) {
      if (e.dead || e.team !== f || far(e.pos.x, e.pos.z, tower.cx, tower.cz, 25 * TILE)) continue;
      const soft = e instanceof Unit ? e.isWorker && !e.hidden : e instanceof Building && e.built && !!e.def.trains?.length && !isSeat(e.key);
      if (!soft) continue;
      let guarded = false;
      for (const o of g.spatial.near(e.pos.x, e.pos.z, 10 * TILE)) {
        if (o.dead || o.team !== f) continue;
        const r = o instanceof Building && o.def.weapon ? (o.def.weapon.range + 2) * TILE : o instanceof Unit && soldier(o) ? 8 * TILE : -1;
        if (r > 0 && !far(o.pos.x, o.pos.z, e.pos.x, e.pos.z, r)) {
          guarded = true;
          break;
        }
      }
      if (!guarded) return true;
    }
    return false;
  }

  /** Every 0.1 s: foe soldiers near our buildings that we now see open a threat (once per place, until it clears). */
  private sight(t: number) {
    const near = this.near[t];
    if (!near.length) return;
    const now = this.g.time;
    for (const u of near) {
      if (u.dead || u.hidden) continue;
      if (this.threats[t].some((th) => !far(th.x, th.z, u.pos.x, u.pos.z, 30 * TILE))) continue;
      if (!this.seen(t, u.pos.x, u.pos.z, 0)) continue;
      this.threats[t].push({ x: u.pos.x, z: u.pos.z, seen: now, last: now, answered: false });
    }
  }

  private reach(t: number) {
    let n = 0;
    for (const c of this.cells[t]) n += c;
    return Math.round((n / (CELLS * CELLS)) * 1000) / 1000;
  }

  private sample(t: number) {
    const s = this.sides[t],
      p = this.g.players[t];
    let army = 0,
      econ = 0;
    for (const u of p.units) {
      if (u.dead) continue;
      if (u.isWorker) econ += worth(u);
      else if (soldier(u)) army += worth(u) * (u.maxHp ? u.hp / u.maxHp : 1);
    }
    for (const b of p.buildings) if (!b.dead && b.built) econ += worth(b);
    s.army.push(Math.round(army));
    s.econ.push(Math.round(econ));
  }

  /** The AI's word on itself (its trace hook): kept beside the record's own reads, never in place of them. */
  private heard(t: number, kind: string, d: Record<string, number | string>) {
    const s = (this.sides[t].said ??= { kinds: {}, pushEnd: {}, retreatOdds: [], draws: [], recognised: [] });
    s.kinds[kind] = (s.kinds[kind] ?? 0) + 1;
    if (kind === 'push.end') s.pushEnd[String(d.reason ?? '?')] = (s.pushEnd[String(d.reason ?? '?')] ?? 0) + 1;
    else if (kind === 'retreat' && typeof d.odds === 'number') s.retreatOdds.push(Math.round(d.odds * 100) / 100);
    else if (kind === 'strategy.draw') s.draws.push(String(d.id ?? '?'));
    else if (kind === 'recognised') s.recognised.push(String(d.plan ?? '?'));
  }

  finish(): GameRecord {
    this.unwatch();
    for (const f of this.unhear) f();
    for (let t = 0; t < this.n; t++) {
      const d = this.sides[t].dumb;
      d.soldierMin = Math.round(d.soldierMin * 10) / 10;
      d.scout10 = this.cellsAt10[t] < 0 ? this.reach(t) : this.cellsAt10[t];
      d.scoutEnd = this.reach(t);
      while (this.sides[t].mix.length < MARKS.length) this.sides[t].mix.push(null);
    }
    return { sides: this.sides };
  }
}

/** Median distance (tiles) from the group's middle (the per-axis median), one decimal. */
function spread(us: Unit[]): number {
  if (!us.length) return 0;
  const med = (xs: number[]) => {
    xs.sort((a, b) => a - b);
    return xs[xs.length >> 1];
  };
  const mx = med(us.map((u) => u.pos.x)),
    mz = med(us.map((u) => u.pos.z));
  return Math.round((med(us.map((u) => dist(u.pos.x, u.pos.z, mx, mz))) / TILE) * 10) / 10;
}

/** Start recording a game: call `tick()` after every step and `finish()` once at the end. */
export function recordGame(g: Game): { tick(): void; finish(): GameRecord } {
  return new Recorder(g);
}
