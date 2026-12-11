/**
 * The idle report (`/?sim=…&idle=1`, `tools/balance.mjs --idle`): how well each AI side keeps its
 * hands busy. Every second it notes which soldiers stand idle (and since when); every 10 s it samples
 * idle workers, idle soldiers, banked gold, supply against the cap and production buildings with an
 * empty queue. Read-only: it never touches the sim, so a game with the report on plays the same game.
 */
import type { Game } from './core/Game';
import { BUILD_MENU, RESEARCH, buildingDef, isSeat, unitDef, type BuildingKey, type Faction } from './core/defs';
import type { Unit } from './entities/Unit';
import { toTile } from './world/GameMap';

export interface IdleReport {
  /** Mean idle workers per sample, while there was work for them (a crew place free, a site to claim). */
  workers: number;
  /** Mean idle workers per sample with nothing left to work (the map's veins and stones spent or taken). */
  workersSpent: number;
  /** Mean idle soldiers per sample (not in a deliberate hold). */
  soldiers: number;
  /** Mean soldiers standing in a deliberate hold per sample (the guard at its post, a squad on a village, the people's own hold). */
  held: number;
  /** Of all soldier-samples: the share truly idle, and the share holding. */
  idleShare: number;
  heldShare: number;
  /** Share of soldier-samples that had stood idle more than 20 s. */
  idleLong: number;
  /** Mean banked gold after minute 8, beyond what the AI is saving for something planned (a tier, a champion). */
  goldLate: number;
  /** The same for aether (null: this people has nothing to spend aether on). */
  aetherLate: number | null;
  /** Share of samples from minute 2 on spent at the supply cap (below the 200 ceiling). */
  capped: number;
  /** Minutes to the first soldier (null if none). */
  firstSoldier: number | null;
  /** Mean production buildings standing with an empty queue. */
  producers: number;
  /** Soldiers standing at minutes 6, 12, 18 and 24. */
  army: number[];
  /** Workers at minutes 6, 12, 18 and 24. */
  crew: number[];
  /** AI cost (wall clock, this machine): ms per second of game, and the slowest single update. */
  aiMsPerSec: number;
  aiMaxMs: number;
  /** When things first happened (game minutes, null if never): first contact with a foe, the champion, the ultimate. */
  events: { contact: number | null; champion: number | null; ultimate: number | null };
  /** Minute by minute (`timeline`): see `Minute`. */
  timeline?: Minute[];
  /** Every 30 s (`trace`): minute, workers, idle workers, works and wells, gold, aether, supply, soldiers, idle producers, what the AI is doing. */
  trace?: string[];
}

/** One minute of one side (the timeline: `tools/ai-report.mjs`). Soldier states and missions are as the minute ends. */
export interface Minute {
  m: number;
  workers: number;
  workersIdle: number;
  /** Soldiers by state: truly idle, holding on purpose, moving, fighting (a target in reach), or busy otherwise (casting, building). */
  soldiers: { idle: number; held: number; moving: number; fighting: number; busy: number };
  /** What the AI's groups are doing (Army.describe). */
  missions: string;
  gold: number;
  /** Gold spent during the minute. */
  spent: number;
  supply: [number, number];
  /** Share of production-building seconds with something queued. */
  uptime: number;
  works: number;
  wells: number;
}

/** The ultimates (a champion is any other hero). */
const ULTIMATES = new Set(['tusker', 'colossus', 'priestess', 'hand']);

/**
 * Units that aren't soldiers for this report: workers, wagons, critters, summons, and the Gnash's Yak (a Yurt packed
 * up: the AI keeps a spare one waiting at home against the Yurt's loss, and `long` #1 counted it idle 6% of a game).
 */
const NOT_SOLDIER = new Set(['wagon', 'critter', 'treant', 'borrowed', 'hand', 'scout', 'ancient', 'camp']);
/** A worker standing idle, not counting a Night Elm Whisp resting in a tree: that is its aether (Elms.ts). */
/** Does this people have anything to spend aether on: a building, a unit it trains or a research that costs some? */
/**
 * A people whose aether has no sink light on gold before a tier: its bank is judged only once that tier stands.
 * The Rimeswarm earns aether by the rime tile, and until the Hivemaw its sinks are the Defroster (behind the Mound)
 * and the 1,800-gold Mutelisk; buying those out of the gold saved for the Hivemaw lost Normal games (docs/AI.md).
 */
const AETHER_FROM: Partial<Record<Faction, BuildingKey>> = { rime: 'castle' };

function spendsAether(f: Faction) {
  const keys: BuildingKey[] = ['hall', 'keep', 'castle', ...BUILD_MENU[f].basic, ...BUILD_MENU[f].advanced];
  return keys.some((k) => {
    const d = buildingDef(f, k);
    return d.cost.oil > 0 || (d.trains ?? []).some((u) => unitDef(f, u).cost.oil > 0) || (d.researches ?? []).some((r) => RESEARCH[r].cost.oil > 0);
  });
}

const idleHand = (u: Unit) => !u.hidden && u.order.type === 'idle' && !(u.faction === 'wild' && u.game.map.hasTree(toTile(u.pos.x), toTile(u.pos.z)));
export const soldier = (u: Unit) => !u.dead && !u.isWorker && !NOT_SOLDIER.has(u.key);

export class IdleSampler {
  private idleSince = new Map<Unit, number>();
  private n: number[];
  private sum: ReturnType<IdleSampler['acc']>[];
  private first: (number | null)[];
  private nextSec = 1;
  private nextSample = 10;
  private army: number[][];
  private crew: number[][];

  private traces: string[][];
  private aiMs: number[];
  private aiMax: number[];

  private events: IdleReport['events'][];
  private minutes: Minute[][];
  /** Per side this minute: production seconds busy and in all, and gold earned and banked when it began. */
  private upBusy: number[];
  private upAll: number[];
  private earned: number[];
  private banked: number[];

  constructor(
    private game: Game,
    private trace = false,
    private timeline = false,
  ) {
    const sides = game.players.map(() => 0);
    this.events = sides.map(() => ({ contact: null, champion: null, ultimate: null }));
    this.minutes = sides.map(() => []);
    this.upBusy = sides.map(() => 0);
    this.upAll = sides.map(() => 0);
    this.earned = game.players.map((p) => p.stats.gold);
    this.banked = game.players.map((p) => p.gold);
    this.n = sides.map(() => 0);
    this.sum = sides.map(() => this.acc());
    this.first = sides.map(() => null);
    this.army = sides.map(() => []);
    this.crew = sides.map(() => []);
    this.traces = sides.map(() => []);
    this.aiMs = sides.map(() => 0);
    this.aiMax = sides.map(() => 0);
    // time each AI's update (performance.now is the view's clock: it never reaches the sim)
    for (const ai of game.ais) {
      const run = ai.update.bind(ai),
        t = ai.player.team;
      ai.update = (dt: number) => {
        const t0 = performance.now();
        run(dt);
        const ms = performance.now() - t0;
        this.aiMs[t] += ms;
        if (ms > this.aiMax[t]) this.aiMax[t] = ms;
      };
    }
  }

  private acc() {
    return { workers: 0, soldiers: 0, held: 0, soldierN: 0, idleLong: 0, gold: 0, goldN: 0, oil: 0, oilN: 0, capped: 0, cappedN: 0, producers: 0, workersSpent: 0 };
  }

  /** Call after every step. */
  tick() {
    const g = this.game;
    if (g.time < this.nextSec) return;
    this.nextSec += 1;
    for (const p of g.players) {
      const ev = this.events[p.team];
      for (const b of p.buildings)
        if (!b.dead && b.built && !isSeat(b.key) && b.def.trains?.length) {
          this.upAll[p.team]++;
          if (b.queue.length) this.upBusy[p.team]++;
        }
      for (const u of p.units) {
        if (u.dead) continue;
        if (u.def.hero || ULTIMATES.has(u.key)) {
          if (ULTIMATES.has(u.key)) ev.ultimate ??= g.time / 60;
          else ev.champion ??= g.time / 60;
        }
        if (ev.contact === null && !u.isWorker && u.target && !u.target.dead && u.target.team !== p.team && u.target.team < g.players.length && !g.allied(u.target.team, p.team)) ev.contact = g.time / 60;
      }
      if (p.buildings.some((b) => !b.dead && b.key === 'colossus')) this.events[p.team].ultimate ??= g.time / 60;
    }
    for (const p of g.players)
      for (const u of p.units) {
        if (!soldier(u)) continue;
        if (u.order.type === 'idle' && !u.hidden && !this.held(u)) {
          if (!this.idleSince.has(u)) this.idleSince.set(u, g.time);
        } else this.idleSince.delete(u);
        if (this.first[p.team] === null) this.first[p.team] = g.time / 60;
      }
    for (const u of this.idleSince.keys()) if (u.dead) this.idleSince.delete(u);
    if (g.time < this.nextSample) return;
    this.nextSample += 10;
    const minute = Math.round(g.time / 60);
    for (const p of g.players) {
      const ai = g.ais.find((a) => a.player === p);
      // a side without a seat of power is beaten (or packing up to run): what it does then isn't its play
      if (p.defeated || !p.buildings.some((b) => !b.dead && isSeat(b.key))) continue;
      const s = this.sum[p.team];
      this.n[p.team]++;
      let soldiers = 0;
      for (const u of p.units) {
        if (u.dead) continue;
        if (u.isWorker) {
          // (idle with nothing left to work, the veins and stones all spent or taken, is counted apart)
          if (idleHand(u)) {
            if (ai?.econ.workFor() ?? true) s.workers++;
            else s.workersSpent++;
          }
          continue;
        }
        if (!soldier(u)) continue;
        soldiers++;
        const since = this.idleSince.get(u);
        if (since !== undefined) {
          s.soldiers++;
          if (g.time - since > 20) s.idleLong++;
        } else if (u.order.type === 'idle' && !u.hidden) s.held++;
      }
      s.soldierN += soldiers;
      // (gold the AI holds back for something planned, a tier or a champion, isn't idle: the target excepts it)
      if (g.time >= 8 * 60) {
        const reserve = g.ais.find((a) => a.player === p)?.econ.reserve;
        s.gold += Math.max(0, p.gold - (reserve?.gold ?? 0));
        s.goldN++;
        // (nor while broke: every aether sink costs gold, and a falling base with free aether isn't idle wealth)
        const spare = p.gold - (reserve?.gold ?? 0);
        if ((!AETHER_FROM[p.faction] || p.has(AETHER_FROM[p.faction]!)) && spare >= 500) {
          s.oil += Math.max(0, p.oil - (reserve?.oil ?? 0));
          s.oilN++;
        }
      }
      // (every side starts capped: four workers on a hall's four supply, until the first farm stands)
      if (g.time >= 120) {
        s.cappedN++;
        if (p.foodCap < 200 && p.foodUsed >= p.foodCap) s.capped++;
      }
      for (const b of p.buildings) if (!b.dead && b.built && !isSeat(b.key) && b.def.trains?.length && b.queue.length === 0) s.producers++;
      if (this.trace && g.time % 30 < 10) {
        const w = p.units.filter((u) => !u.dead && u.isWorker);
        const count = (k: string) => p.buildings.filter((b) => !b.dead && b.key === k).length;
        const prods = p.buildings.filter((b) => !b.dead && b.built && !isSeat(b.key) && b.def.trains?.length);
        const ai = g.ais.find((a) => a.player === p);
        this.traces[p.team].push(
          `${(g.time / 60).toFixed(1)}m w${w.length} idle${w.filter((u) => !u.hidden && u.order.type === 'idle').length} works${count('mineworks')} wells${count('leywell')} g${Math.round(p.gold)} a${Math.round(p.oil)} f${p.foodUsed}/${p.foodCap} army${soldiers} idleP${prods.filter((b) => !b.queue.length).length}/${prods.length} ${ai?.describe() ?? ''}`,
        );
      }
      if (this.timeline && g.time % 60 < 10) this.minute(p, minute);
      if (g.time % 360 < 10 && minute > 0 && minute <= 24) {
        this.army[p.team].push(soldiers);
        this.crew[p.team].push(p.units.filter((u) => !u.dead && u.isWorker).length);
      }
    }
  }

  private minute(p: Game['players'][number], m: number) {
    const t = p.team,
      g = this.game;
    const st = { idle: 0, held: 0, moving: 0, fighting: 0, busy: 0 };
    let workers = 0,
      workersIdle = 0;
    for (const u of p.units) {
      if (u.dead) continue;
      if (u.isWorker) {
        workers++;
        if (idleHand(u)) workersIdle++;
        continue;
      }
      if (!soldier(u) || u.hidden) continue;
      if (u.target && !u.target.dead) st.fighting++;
      else if (u.moving) st.moving++;
      else if (u.order.type === 'idle') st[this.idleSince.has(u) ? 'idle' : 'held']++;
      else st.busy++;
    }
    const earned = p.stats.gold - this.earned[t];
    const spent = Math.max(0, Math.round(earned - (p.gold - this.banked[t])));
    this.earned[t] = p.stats.gold;
    this.banked[t] = p.gold;
    const ai = g.ais.find((a) => a.player === p);
    this.minutes[t].push({
      m,
      workers,
      workersIdle,
      soldiers: st,
      missions: ai?.army.describe() ?? '',
      gold: Math.round(p.gold),
      spent,
      supply: [p.foodUsed, p.foodCap],
      uptime: this.upAll[t] ? Math.round((this.upBusy[t] / this.upAll[t]) * 100) / 100 : 0,
      works: p.buildings.filter((b) => !b.dead && b.key === 'mineworks').length,
      wells: p.buildings.filter((b) => !b.dead && b.key === 'leywell').length,
    });
    this.upBusy[t] = this.upAll[t] = 0;
  }

  private held(u: Unit) {
    return this.game.ais.some((a) => a.player.team === u.team && a.holds(u));
  }

  report(team: number): IdleReport {
    const s = this.sum[team],
      n = Math.max(1, this.n[team]);
    const r2 = (x: number) => Math.round(x * 100) / 100;
    const e2 = (x: number | null) => (x === null ? null : r2(x));
    return {
      workers: r2(s.workers / n),
      workersSpent: r2(s.workersSpent / n),
      soldiers: r2(s.soldiers / n),
      held: r2(s.held / n),
      idleShare: r2(s.soldiers / Math.max(1, s.soldierN)),
      heldShare: r2(s.held / Math.max(1, s.soldierN)),
      idleLong: r2(s.idleLong / Math.max(1, s.soldierN)),
      goldLate: Math.round(s.gold / Math.max(1, s.goldN)),
      // (judged on a minute of samples or more: a Hivemaw that stood 20 s before the base fell read 1,663 from two)
      aetherLate: spendsAether(this.game.players[team].faction) && s.oilN >= 6 ? Math.round(s.oil / s.oilN) : null,
      capped: r2(s.capped / Math.max(1, s.cappedN)),
      firstSoldier: this.first[team] === null ? null : r2(this.first[team]!),
      producers: r2(s.producers / n),
      army: this.army[team],
      crew: this.crew[team],
      aiMsPerSec: r2(this.aiMs[team] / Math.max(1, this.game.time)),
      aiMaxMs: r2(this.aiMax[team]),
      events: { contact: e2(this.events[team].contact), champion: e2(this.events[team].champion), ultimate: e2(this.events[team].ultimate) },
      ...(this.timeline ? { timeline: this.minutes[team] } : {}),
      ...(this.trace ? { trace: this.traces[team] } : {}),
    };
  }
}
