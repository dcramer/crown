/**
 * Determinism check: `/?determinism=<minutes>` (default 5) plays the same game twice and compares
 * state hashes every second of game time. `tools/determinism.mjs` runs it in headless Chromium.
 *
 * 1. **Command log.** Two scripted players (src/core/ScriptBot.ts) play a lockstep-mode game through
 *    commands only, and every command is recorded with its frame. A second game on the same seed is
 *    then driven by the log alone, the way the other machine in a networked match is. Any difference
 *    means the sim is not a function of (seed, commands).
 *    The same again with four sides on the ring map (src/world/realm.ts).
 * 2. **AI vs AI.** The single-player AI on both sides, twice on one seed and for twice as long: the AI
 *    and everything it reaches draw from the seeded stream too.
 * 3. **Headless vs drawn.** The same AI game with `headless: false`: skipping effects, terrain painting
 *    and animation (`GameOptions.headless`) must not move the sim.
 *
 * `seed=<n>` picks the seed. The result is left on `window.determinismResult`.
 */
import { Game, type GameOptions } from './core/Game';
import { ScriptBot } from './core/ScriptBot';
import type { Stamped } from './core/Commands';
import type { Team } from './core/defs';
import { ALL_FACTIONS, type Faction } from './core/defs';

interface Run {
  hashes: number[];
  units: number;
  dead: number;
  commands: number;
  ms: number;
}

export interface DeterminismResult {
  ok: boolean;
  seed: number;
  minutes: number;
  checks: { name: string; ok: boolean; frames: number; firstMismatch: number | null; a: Run; b: Run }[];
}

const HASH_EVERY = 60;

async function play(host: HTMLElement, opts: GameOptions, frames: number, drive: (g: Game) => void, record: boolean, status: (s: string) => void): Promise<Run & { log: Stamped[] }> {
  const t0 = performance.now();
  const g = new Game(host, { headless: true, ...opts });
  if (record) g.commandLog = [];
  const hashes: number[] = [];
  let dead = 0;
  const count = g.onDeath.bind(g);
  g.onDeath = (e, k) => {
    dead++;
    count(e, k);
  };
  while (g.frameNo < frames) {
    drive(g);
    g.step();
    if (g.frameNo % HASH_EVERY === 0) hashes.push(g.stateHash());
    if (g.frameNo % 1800 === 0) {
      status(`${Math.floor(g.frameNo / 3600)}:${String(Math.floor((g.frameNo / 60) % 60)).padStart(2, '0')}`);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  const units = g.entities.filter((e) => e.kind === 'unit' && !e.dead).length;
  const log = (g.commandLog ?? []).map((c) => ({ f: c.f, t: c.t, c: c.c }));
  g.dispose();
  return { hashes, units, dead, commands: log.length, ms: Math.round(performance.now() - t0), log };
}

const compare = (name: string, a: Run, b: Run) => {
  let first: number | null = null;
  const n = Math.max(a.hashes.length, b.hashes.length);
  for (let i = 0; i < n; i++)
    if (a.hashes[i] !== b.hashes[i]) {
      first = (i + 1) * HASH_EVERY;
      break;
    }
  return { name, ok: first === null && a.hashes.length > 0, frames: a.hashes.length * HASH_EVERY, firstMismatch: first, a: strip(a), b: strip(b) };
};
const strip = (r: Run): Run => ({ hashes: r.hashes.slice(-3), units: r.units, dead: r.dead, commands: r.commands, ms: r.ms });

export async function runDeterminism(app: HTMLElement, params: URLSearchParams) {
  const minutes = Math.max(0.5, Number(params.get('determinism')) || 5);
  const seed = Number(params.get('seed')) || 12345;
  const frames = Math.round(minutes * 60 * 60);
  app.innerHTML = `<div class="sim"><h1>Determinism check</h1><p class="sim-sub">seed ${seed} · ${minutes} min of game time per run</p><div class="sim-progress"></div><pre class="sim-report"></pre></div>`;
  const progress = app.querySelector<HTMLElement>('.sim-progress')!;
  const report = app.querySelector<HTMLElement>('.sim-report')!;
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;width:320px;height:200px;left:-10000px;top:0;overflow:hidden';
  document.body.appendChild(host);
  const say = (what: string) => (s: string) => (progress.textContent = `${what} · ${s}`);

  const online: GameOptions = { faction: 'crown', enemyFaction: 'horn', difficulty: 'normal', spectate: false, online: true, seed };
  // 1: scripted players through commands, then the log alone
  const bots = [new ScriptBot(0, seed), new ScriptBot(1, seed)];
  const recorded = await play(host, online, frames, (g) => bots.forEach((b) => b.update(g, (c) => g.apply(b.team, c))), true, say('command log: recording'));
  const byFrame = new Map<number, Stamped[]>();
  for (const s of recorded.log) byFrame.get(s.f)?.push(s) ?? byFrame.set(s.f, [s]);
  const replayed = await play(host, online, frames, (g) => byFrame.get(g.frameNo)?.forEach((s) => g.apply(s.t, s.c)), false, say('command log: replaying'));
  // 1b: the same with four sides on the ring map
  const four: GameOptions = { ...online, sides: ['crown', 'horn', 'wild', 'crown'] };
  const bots4 = [0, 1, 2, 3].map((t) => new ScriptBot(t as Team, seed));
  const rec4 = await play(host, four, frames, (g) => bots4.forEach((b) => b.update(g, (c) => g.apply(b.team, c))), true, say('four sides: recording'));
  const byFrame4 = new Map<number, Stamped[]>();
  for (const s of rec4.log) byFrame4.get(s.f)?.push(s) ?? byFrame4.set(s.f, [s]);
  const rep4 = await play(host, four, frames, (g) => byFrame4.get(g.frameNo)?.forEach((s) => g.apply(s.t, s.c)), false, say('four sides: replaying'));
  // 2: the AI on both sides, twice
  // `f`/`e` pick the AI-vs-AI peoples (default Tuskborn vs Lionguard), e.g. `&f=wild&e=crown`
  const pickF = (k: string, d: Faction) => (ALL_FACTIONS.includes(params.get(k) as Faction) ? (params.get(k) as Faction) : d);
  const ai: GameOptions = { faction: pickF('f', 'horn'), enemyFaction: pickF('e', 'crown'), difficulty: 'hard', spectate: true, seed };
  // the AIs take longer to come to blows, so they get twice as long
  const ai1 = await play(host, ai, frames * 2, () => {}, false, say('AI vs AI: first'));
  const ai2 = await play(host, ai, frames * 2, () => {}, false, say('AI vs AI: second'));
  // 3: headless (no effects, terrain painting or animation) must not change the sim
  const drawn = await play(host, { ...ai, headless: false }, frames * 2, () => {}, false, say('AI vs AI: drawn'));
  host.remove();

  const checks = [compare('command log replay', recorded, replayed), compare('command log replay, four sides', rec4, rep4), compare('AI vs AI', ai1, ai2), compare('headless vs drawn', ai1, drawn)];
  const result: DeterminismResult = { ok: checks.every((c) => c.ok), seed, minutes, checks };
  (window as unknown as { determinismResult: DeterminismResult }).determinismResult = result;
  progress.textContent = result.ok ? 'PASS' : 'FAIL';
  report.textContent = JSON.stringify(result, null, 2);
  console.log('determinismResult', JSON.stringify(result));
}
