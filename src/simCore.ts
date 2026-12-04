/**
 * One AI-vs-AI game, start to finish, with nothing drawn: the play loop shared by the balance page
 * (`/?sim`, src/sim.ts) and the Node runner (tools/fastsim/), so both play the very same game from
 * the same spec. DOM-free: it needs only a host element for the (headless) renderer.
 */
import { Game, type GameOptions } from './core/Game';
import { isSeat, type Faction, type Team } from './core/defs';
import { mapFor, type MapId } from './world/maps';
import { usageOf } from './core/usage';
import { TEMPO } from './core/tempo';
import { IdleSampler, type IdleReport } from './simIdle';
import { dcos, dsin } from './core/dmath';
import { stage, type StageKey } from './stages';
import { recordGame, type GameRecord } from './simRecord';
import { traceGame } from './simTrace';

/** A finished Wonder on the first free ground near a seat's hall, its clock started as if it had just risen. */
function raiseWonder(game: Game, seat: number) {
  const hall = game.players[seat].buildings.find((b) => !b.dead && isSeat(b.key));
  if (!hall) return;
  for (let r = 6; r < 30; r++)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const tx = Math.round(hall.tx + 2 + dcos(a) * r),
        tz = Math.round(hall.tz + 2 + dsin(a) * r);
      if (!game.canPlace(seat as Team, 'wonder', tx, tz)) continue;
      game.onBuildingComplete(game.spawnBuilding('wonder', seat as Team, game.players[seat].faction, tx, tz, true));
      return;
    }
}
import type { BotKind } from './core/StyleBot';

export type Difficulty = GameOptions['difficulty'];

export interface GameSpec {
  index: number;
  /** The game's seed (also its layout unless `layout` is set); absent, a fresh one. */
  seed?: number;
  /** Each seat's people, in seat (start) order. */
  sides: Faction[];
  difficulties: Difficulty[];
  /** An alliance id per seat ([0, 0, 1, 1] is two against two); absent, every seat stands alone. */
  alliances?: number[];
  layout?: number;
  map?: MapId;
  /** Map features switched off, by id (`MapInfo.features`): a feature's A/B. */
  off?: string[];
  /** A duel's seats on each other's halls (GameOptions.swapHalls): the seat check. */
  swap?: boolean;
  maxMin: number;
  idle?: boolean;
  /** With `idle`: a line every 30 s per side on what it holds and what its AI is doing. */
  trace?: boolean;
  /** With `idle`: a row per minute per side (src/simIdle.ts `Minute`). */
  timeline?: boolean;
  /** Seats given a finished Wonder beside their hall at `at` game minutes, its clock started then (the `wonder` scenario). */
  wonders?: { seats: number[]; at: number };
  /** A situation staged for these seats at `at` game minutes (src/stages.ts): a targeted scenario's setup. */
  stage?: { key: StageKey; seats: number[]; at: number };
  /** Scripted players by seat (src/core/StyleBot.ts): a seat with a bot has no AI. */
  bots?: (BotKind | null)[];
  /** The game record (src/simRecord.ts, tools/verify-ai/): the strategy fingerprint, the strength curve, the dumb counters. */
  record?: boolean;
  /** The AI decision trace (src/simTrace.ts): `GameResult.trace`, a line per AI update that gave orders. */
  traced?: boolean;
  /** Every side harvests at the plain rate (Hard's ×1.35 and Easy's ×0.8 off): the ladder's decisions-only run. */
  flatIncome?: boolean;
  /** Seats whose AI comes from another build (a mixed bundle, tools/verify-ai/mixed.mjs): the build's tag per seat. */
  aiFrom?: (string | null)[];
}

/**
 * Tool hooks (tools/verify-ai/mixed.mjs): a mixed bundle sets `swapAI` to seat another build's AI where a spec's
 * `aiFrom` asks, before the first step. Nothing else ever sets it.
 */
export const simHooks: { swapAI: ((game: Game, spec: GameSpec) => void) | null } = { swapAI: null };

export interface SideResult {
  faction: Faction;
  difficulty: string;
  /** Seat (start position) index; also the side's team. */
  seat: number;
  alliance: number;
  won: boolean;
  stats: Record<string, number>;
  trained: Record<string, number>;
  tier: number;
  /** Game minutes when this side last stood without a seat of power (hall, keep, castle); null if it never fell. */
  seatFell: number | null;
  /** Game minutes when this side was defeated; null if it never was. */
  defeated: number | null;
  /** The idle report (`idle`): see src/simIdle.ts. */
  idle?: IdleReport;
  /** What this side has standing at the end: the cost of its living units and buildings, gold plus aether. */
  worth: number;
  /**
   * Income, gold plus aether a minute, over the windows ending at INCOME_AT real minutes (0–5, 5–10, 10–20): every
   * rise in the treasury, from mining, tax, bounty or anything else. null for a window the game didn't reach.
   */
  income: (number | null)[];
  /** The usage counters that apply to this side (src/core/usage.ts). */
  usage: Record<string, number>;
}

/** The real minutes at Normal that `SideResult.income`'s windows end at. */
export const INCOME_AT = [5, 10, 20];

export interface GameResult {
  index: number;
  seed: number;
  minutes: number;
  /** The first winning side's people; null at the time limit. */
  winner: Faction | null;
  /** The winning alliance; null at the time limit. */
  winAlliance: number | null;
  sides: SideResult[];
  /**
   * At the time limit, the alliance ahead on worth (the cost of everything it still has standing: units and
   * buildings, gold plus aether) by at least a third over the next; null if decided, or nobody is that far ahead.
   * Short games (the CI gate) count it as a win on points.
   */
  leader: number | null;
  /** `Game.stateHash()` when the game ended: a Node run and a browser run of one spec must agree on it. */
  hash: number;
  frames: number;
  /** The game record (`GameSpec.record`). */
  record?: GameRecord;
  /** The decision trace (`GameSpec.traced`). */
  trace?: string[];
}

/**
 * The classic `/?sim` pairing for game i: two peoples alternating seats, and with `vs` two
 * difficulties alternating every other game, so game i is the same game in every run.
 */
export function pairSpec(i: number, facs: [Faction, Faction], diff: Difficulty, vs: Difficulty | null, seed0: number | null, maxMin: number, rest: Partial<GameSpec> = {}): GameSpec {
  const swap = vs ? Math.floor(i / 2) % 2 === 1 : false;
  const d0 = vs ? (swap ? vs : diff) : diff,
    d1 = vs ? (swap ? diff : vs) : diff;
  return { index: i, seed: seed0 === null ? undefined : (seed0 + i) >>> 0, sides: [facs[i % 2], facs[(i + 1) % 2]], difficulties: [d0, d1], maxMin, ...rest };
}

/** Play one game. `onSlice` runs after every 30 s of game time (the page yields there to draw progress). */
export async function playGame(spec: GameSpec, host: HTMLElement, onSlice?: (game: Game) => void | Promise<void>): Promise<GameResult> {
  const { sides, difficulties: ds } = spec;
  // two lone sides take the original path (AI on side 1 made first), so results recorded before this
  // module still replay; anything bigger seats an AI per side in side order
  const duel = sides.length === 2 && !spec.alliances && !spec.bots;
  const opts: GameOptions = duel
    ? { faction: sides[0], enemyFaction: sides[1], difficulty: ds[1], difficulty0: ds[0], spectate: true, headless: true, seed: spec.seed, layout: spec.layout, map: spec.map, featuresOff: spec.off, swapHalls: spec.swap }
    : { faction: sides[0], enemyFaction: sides[1], sides, ai: ds.map((d, i) => (spec.bots?.[i] ? null : d)), bots: spec.bots, alliances: spec.alliances, difficulty: ds[1], spectate: true, headless: true, seed: spec.seed, layout: spec.layout, map: spec.map, featuresOff: spec.off, swapHalls: spec.swap };
  const game = new Game(host, opts);
  if (spec.flatIncome) for (const p of game.players) p.harvestBonus = 1;
  if (spec.aiFrom) simHooks.swapAI?.(game, spec);
  const trained: Record<string, number>[] = game.players.map(() => ({}));
  game.onUnitTrained = (t, k) => (trained[t][k] = (trained[t][k] ?? 0) + 1);
  const seatFell: (number | null)[] = game.players.map(() => null);
  const defeated: (number | null)[] = game.players.map(() => null);
  const frames = Math.round((spec.maxMin * 60) / Game.STEP);
  const sampler = spec.idle ? new IdleSampler(game, !!spec.trace, !!spec.timeline) : null;
  const recorder = spec.record ? recordGame(game) : null;
  const tracer = spec.traced ? traceGame(game) : null;
  let raised = false,
    staged = false;
  // income: every rise in gold plus aether, step by step, read off at each window's end
  const treasury = game.players.map((p) => p.gold + p.oil);
  const earned = game.players.map(() => 0);
  const marks = INCOME_AT.map((m) => Math.round((m * 60 * TEMPO) / Game.STEP));
  const atMark: number[][] = game.players.map(() => []);
  // a duel ends when either side falls (as /?sim always did); a bigger match when one alliance stands
  const over = duel ? () => game.players.some((p) => p.defeated) : () => new Set(game.players.filter((p) => !p.defeated).map((p) => game.alliance[p.team])).size <= 1;
  while (game.frameNo < frames && !over()) {
    // 30 s of game time per slice, watching for each side's fall every second
    for (let k = 0; k < 30 / Game.STEP && game.frameNo < frames; k++) {
      game.step();
      if (spec.wonders && !raised && game.time >= spec.wonders.at * 60) {
        raised = true;
        for (const seat of spec.wonders.seats) raiseWonder(game, seat);
      }
      if (spec.stage && !staged && game.time >= spec.stage.at * 60) {
        staged = true;
        stage(game, spec.stage.key, spec.stage.seats);
      }
      sampler?.tick();
      recorder?.tick();
      const mark = marks.indexOf(game.frameNo);
      game.players.forEach((p, t) => {
        const now = p.gold + p.oil;
        if (now > treasury[t]) earned[t] += now - treasury[t];
        treasury[t] = now;
        if (mark >= 0) atMark[t][mark] = earned[t];
      });
      const done = over();
      if (game.frameNo % 60 && !done) continue;
      game.players.forEach((p, t) => {
        if (seatFell[t] === null && !p.buildings.some((b) => !b.dead && isSeat(b.key))) seatFell[t] = game.time / 60;
        if (defeated[t] === null && p.defeated) defeated[t] = game.time / 60;
      });
      if (done) break;
    }
    await onSlice?.(game);
  }
  game.players.forEach((p, t) => {
    if (defeated[t] === null && p.defeated) defeated[t] = game.time / 60;
  });
  const standing = game.players.filter((p) => !p.defeated);
  const decided = over();
  const winAlliance = decided && standing.length ? game.alliance[standing[0].team] : null;
  const won = (t: number) => winAlliance !== null && game.alliance[t] === winAlliance;
  const worth = game.players.map((p) => {
    let w = 0;
    for (const u of p.units) if (!u.dead) w += u.def.cost.gold + u.def.cost.oil;
    for (const b of p.buildings) if (!b.dead) w += b.def.cost.gold + b.def.cost.oil;
    return w;
  });
  const byAlliance = new Map<number, number>();
  game.players.forEach((p, t) => byAlliance.set(game.alliance[t], (byAlliance.get(game.alliance[t]) ?? 0) + worth[t]));
  const ranked = [...byAlliance].sort((a, b) => b[1] - a[1]);
  const leader = winAlliance === null && ranked.length > 1 && ranked[0][1] >= ranked[1][1] * (4 / 3) ? ranked[0][0] : null;
  const result: GameResult = {
    index: spec.index,
    seed: game.seed,
    minutes: game.time / 60,
    winner: winAlliance === null ? null : game.players.find((p) => won(p.team))!.faction,
    winAlliance,
    leader,
    sides: game.players.map((p, t) => ({
      faction: p.faction,
      difficulty: ds[t],
      seat: t,
      alliance: game.alliance[t],
      won: won(t),
      stats: { ...p.stats } as unknown as Record<string, number>,
      trained: trained[t],
      tier: p.tier(),
      seatFell: seatFell[t],
      defeated: defeated[t],
      idle: sampler?.report(t),
      worth: worth[t],
      income: INCOME_AT.map((m, k) => (atMark[t][k] === undefined ? null : Math.round((atMark[t][k] - (k ? atMark[t][k - 1] : 0)) / (m - (k ? INCOME_AT[k - 1] : 0))))),
      usage: usageOf(game, t, p.faction, mapFor(sides.length, spec.map).id, spec.off),
    })),
    hash: game.stateHash() >>> 0,
    frames: game.frameNo,
    ...(recorder ? { record: recorder.finish() } : {}),
    ...(tracer ? { trace: tracer.finish() } : {}),
  };
  game.dispose();
  return result;
}
