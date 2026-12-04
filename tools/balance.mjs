#!/usr/bin/env node
/**
 * Balance runner: AI-vs-AI games, headless, many at once. By default the games run in Node on worker
 * threads (tools/fastsim/: no browser, the same sim code as `/?sim`); `--engine browser` plays them in
 * headless Chromium pages instead. Seeds are fixed, so a before/after of a pacing change plays the very
 * same games. Prints one JSON line per game as it finishes, then a summary line.
 *
 *   node tools/balance.mjs [--games 20] [--fa crown,horn] [--d normal] [--vs hard] [--max 84]
 *                          [--seed0 100] [--layout 0] [--map winter] [--seats a,b,c,d] [--swap] [--jobs N] [--idle [--trace]] [--quiet]
 *                          [--engine node|browser] [--url http://localhost:5206] [--dist dir] [--check N] [--no-lock] [--record file.jsonl]
 *
 * Game i (0-based) uses seed seed0+i, and sides alternate the way /?sim alternates them, so game i
 * is the same game in every run with the same flags. The seed also draws the game's map layout
 * (since 0aa525d, so numbers recorded before it don't compare); `--layout n` plays every game on
 * layout n instead (0 is the classic map), and `--map id` on that map (src/world/maps.ts). `--seats` plays a
 * team game instead of `--fa`: every seat's people in seat order, the first half one team and the second the
 * other (a 2v2 map's seats run its south-west halls first); odd games swap the teams' seats.
 * Browser engine: `--url` points at any server (a dev server running a baseline worktree, say);
 * without it the runner serves dist/ (run `npm run build` first), or `--dist` another built copy.
 * `--url` or `--dist` alone imply `--engine browser`.
 * `--check N` plays the first N games in both engines and fails unless every end-state hash, winner
 * and length agree (needs a fresh `npm run build`).
 * Every game takes a machine-wide CPU slot first (tools/fastsim/slots.mjs), so runs from several
 * sessions queue instead of oversubscribing the machine; `--no-lock` skips that. `--jobs` defaults to
 * the slot count, capped at the cores less two.
 * `--swap` seats a duel's two sides on each other's halls (GameOptions.swapHalls). Every map is a half turn of itself,
 * so with `--fa x,x` the seat line (in the summary) should hold level both ways: an edge that follows the hall is a rule
 * tied to a compass direction. The matrix plays it per people as its seat check (tools/matrix.mjs).
 * `--record file.jsonl` writes every game's record (src/simRecord.ts: opening, mix, timings, strength curve, the dumb
 * counters), a line each, for `node tools/verify-ai/report.mjs file.jsonl` (docs/AI.md, "How to verify").
 * `--idle` adds the idle report (src/simIdle.ts) to every side and a per-faction summary: idle workers and
 * soldiers, soldiers idle over 20 s, gold banked after minute 8, time at the supply cap, first soldier,
 * production buildings with nothing queued, and army and worker counts at minutes 6, 12, 18 and 24.
 *
 * Per game: index, seed, minutes, winner (faction, or null at the time limit), the end-state hash and,
 * per side, when its last seat of power fell and when it was defeated (game minutes). The summary has mean and
 * median length (decided games) in game and real minutes, the share of all games decided within 20–35 real minutes at Normal, wins per
 * faction, time-limit games and games per minute. Progress goes to stderr, so `> out.jsonl` keeps only the JSON.
 */
import './fastsim/newest-node.mjs'; // first: re-runs this tool on the newest Node installed
import { availableParallelism } from 'node:os';
import { createPool, defaultJobs, loadSim } from './fastsim/pool.mjs';
import { createBrowserPool } from './fastsim/browser.mjs';

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = args.indexOf(name);
  return i < 0 ? dflt : args[i + 1];
};
const games = Math.max(1, Number(flag('--games', 20)));
const fa = flag('--fa', 'crown,horn');
const diff = flag('--d', 'normal');
const vs = flag('--vs', null);
const maxFlag = flag('--max', null);
const seed0 = Number(flag('--seed0', 100));
const layout = flag('--layout', null);
const map = flag('--map', null);
const url = flag('--url', null);
const dist = flag('--dist', undefined);
const engine = flag('--engine', url || dist ? 'browser' : 'node');
const check = Number(flag('--check', 0));
const lock = !args.includes('--no-lock');
const jobs = Math.max(1, Math.min(games, Number(flag('--jobs', defaultJobs(availableParallelism())))));
const quiet = args.includes('--quiet');
const idle = args.includes('--idle');
const trace = args.includes('--trace');
const swap = args.includes('--swap');
// --record file: the game record (src/simRecord.ts) of every game, a line each, for tools/verify-ai/report.mjs
const recordTo = flag('--record', null);
const recordOut = recordTo ? (await import('node:fs')).createWriteStream(recordTo) : null;
const { recordLine } = recordTo ? await import('./verify-ai/lib.mjs') : {};
const log = (s) => !quiet && process.stderr.write(s + '\n');

const sim = await loadSim({ log });
// the cap is in game minutes: an hour of real time at Normal (src/core/tempo.ts) unless --max says otherwise
const max = maxFlag === null ? Math.round(60 * sim.TEMPO) : Number(maxFlag);
const facs = fa.split(',');
const seats = flag('--seats', null)?.split(',');
const teamSpec = (i) => {
  const h = seats.length / 2;
  const order = i % 2 ? [...seats.slice(h), ...seats.slice(0, h)] : seats;
  return { index: i, seed: (seed0 + i) >>> 0, sides: order, difficulties: order.map(() => diff), alliances: order.map((_, k) => (k < h ? 0 : 1)), maxMin: Math.max(5, max), idle, trace, ...(layout !== null ? { layout: Number(layout) } : {}), ...(map !== null ? { map } : {}) };
};
const spec = (i) => ({ ...(seats ? teamSpec(i) : sim.pairSpec(i, facs, diff, vs, seed0, Math.max(5, max), { ...(layout !== null ? { layout: Number(layout) } : {}), ...(map !== null ? { map } : {}), idle, trace, ...(swap ? { swap } : {}) })), ...(recordTo ? { record: true } : {}) });
const round = (x) => (x === null || x === undefined ? null : Math.round(x * 100) / 100);

if (check) {
  // the same games both ways: the Node sim must agree with the browser to the bit
  const n = Math.min(check, games);
  const node = await createPool({ jobs: Math.min(jobs, n), lock, label: 'balance --check', log });
  const web = await createBrowserPool({ jobs: Math.min(jobs, n), url, dist, lock, label: 'balance --check' });
  log(`check: ${n} games in Node and in Chromium (${web.base}) · ${fa} · max ${max} min`);
  let bad = 0;
  await Promise.all(
    Array.from({ length: n }, async (_, i) => {
      const [a, b] = await Promise.all([node.run(spec(i)), web.run(spec(i))]);
      const same = a.hash === b.hash && a.winner === b.winner && a.frames === b.frames;
      if (!same) bad++;
      log(`  game ${i} (seed ${a.seed}): node ${a.hash.toString(16)} ${a.winner ?? 'time limit'} @${a.frames} · browser ${b.hash.toString(16)} ${b.winner ?? 'time limit'} @${b.frames} · ${same ? 'same' : 'DIFFERENT'} · ${(a.ms / 1000).toFixed(1)} s vs ${(b.ms / 1000).toFixed(1)} s`);
    }),
  );
  await node.close();
  await web.close();
  log(bad ? `check FAILED: ${bad} of ${n} games differ` : `check passed: ${n} of ${n} games identical`);
  process.exit(bad ? 1 : 0);
}

const pool = engine === 'browser' ? await createBrowserPool({ jobs, url, dist, lock, label: `balance ${fa}` }) : await createPool({ jobs, lock, label: `balance ${fa}`, log });
log(`balance: ${games} games · ${fa} · ${diff}${vs ? ` vs ${vs}` : ''} · max ${max} min · seeds ${seed0}..${seed0 + games - 1} · ${jobs} ${engine === 'browser' ? `pages · ${pool.base}` : `Node ${process.version} workers`}`);

const t0 = Date.now();
const results = [];
let failed = false;
await Promise.all(
  Array.from({ length: games }, async (_, i) => {
    let r;
    try {
      r = await pool.run(spec(i));
    } catch (e) {
      failed = true;
      log(`game ${i}: ${String(e.message ?? e).split('\n')[0]}`);
      return;
    }
    const line = {
      i: r.index,
      seed: r.seed,
      minutes: round(r.minutes),
      winner: r.winner,
      timeout: r.winner === null,
      hash: r.hash,
      sides: r.sides.map((s) => ({ faction: s.faction, difficulty: s.difficulty, won: s.won, seatFell: round(s.seatFell), defeated: round(s.defeated), tier: s.tier, ...(s.idle ? { idle: s.idle, trained: s.trained, kills: s.stats.kills, lost: s.stats.unitsLost, gold: Math.round(s.stats.gold) } : {}) })),
    };
    results.push(line);
    recordOut?.write(JSON.stringify(recordLine(spec(i), r)) + '\n');
    process.stdout.write(JSON.stringify(line) + '\n');
    log(`  game ${i} (seed ${r.seed}): ${r.winner ?? 'time limit'} at ${r.minutes.toFixed(1)} min · ${(r.ms / 1000).toFixed(0)} s · ${results.length}/${games} done`);
  }),
);
await pool.close();
recordOut?.end();

const decided = results.filter((r) => !r.timeout).map((r) => r.minutes).sort((a, b) => a - b);
const mean = decided.length ? decided.reduce((a, b) => a + b, 0) / decided.length : null;
const median = decided.length ? (decided.length % 2 ? decided[(decided.length - 1) / 2] : (decided[decided.length / 2 - 1] + decided[decided.length / 2]) / 2) : null;
// the pacing target is what a player sits through: 20–35 real minutes at Normal
const real = (m) => m / sim.TEMPO;
const inWindow = decided.filter((m) => real(m) >= 20 && real(m) <= 35).length;
const wins = {};
for (const f of fa.split(',')) wins[f] = 0;
for (const r of results) if (r.winner) wins[r.winner] = (wins[r.winner] ?? 0) + 1;
// wins by seat (side order): a mirror's seat line
const seatWins = [0, 1].map((k) => results.filter((r) => r.sides[k]?.won).length);
const r2 = (x) => (x === null ? null : Math.round(x * 100) / 100);
const summary = {
  summary: true,
  games: results.length,
  fa,
  d: diff,
  vs,
  max,
  seed0,
  layout: layout === null ? 'per seed' : Number(layout),
  map: map ?? 'by players',
  meanMinutes: r2(mean),
  medianMinutes: r2(median),
  realMeanMinutes: mean === null ? null : r2(real(mean)),
  realMedianMinutes: median === null ? null : r2(real(median)),
  in20to35: inWindow,
  in20to35Share: results.length ? r2(inWindow / results.length) : null,
  wins,
  seatWins,
  swap,
  timeouts: results.filter((r) => r.timeout).length,
  wallSeconds: Math.round((Date.now() - t0) / 1000),
  gamesPerMinute: r2((results.length * 60000) / (Date.now() - t0)),
  engine,
};
// the idle report, per faction: means over every game it played
if (idle) {
  const per = {};
  for (const r of results) for (const s of r.sides) if (s.idle) (per[s.faction] ??= []).push(s.idle);
  const mean = (xs) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : null);
  summary.idle = {};
  for (const [f, xs] of Object.entries(per)) {
    const col = (k) => mean(xs.map((x) => x[k]).filter((v) => v !== null));
    const at = (k, i) => mean(xs.map((x) => x[k][i]).filter((v) => v !== undefined));
    summary.idle[f] = { aiMsPerSec: col('aiMsPerSec'), aiMaxMs: Math.max(...xs.map((x) => x.aiMaxMs ?? 0)), workers: col('workers'), soldiers: col('soldiers'), idleLong: col('idleLong'), goldLate: col('goldLate'), capped: col('capped'), firstSoldier: col('firstSoldier'), producers: col('producers'), army: [0, 1, 2, 3].map((i) => at('army', i)), crew: [0, 1, 2, 3].map((i) => at('crew', i)) };
  }
  for (const [f, x] of Object.entries(summary.idle)) log(`  ${f.padEnd(5)} idle workers ${x.workers} · idle soldiers ${x.soldiers} · idle >20s ${Math.round(x.idleLong * 100)}% · gold after 8 min ${x.goldLate} · capped ${Math.round(x.capped * 100)}% · first soldier ${x.firstSoldier} min · idle producers ${x.producers} · army@6/12/18/24 ${x.army.join('/')} · workers ${x.crew.join('/')} · AI ${x.aiMsPerSec} ms per game second, slowest update ${x.aiMaxMs} ms`);
}
process.stdout.write(JSON.stringify(summary) + '\n');
log(
  `\n${results.length} games in ${summary.wallSeconds} s (${summary.gamesPerMinute}/min, ${engine}) · mean ${mean?.toFixed(1) ?? '-'} · median ${median?.toFixed(1) ?? '-'} game min (decided; ${summary.realMeanMinutes ?? '-'} · ${summary.realMedianMinutes ?? '-'} real) · ${inWindow}/${results.length} (${Math.round((summary.in20to35Share ?? 0) * 100)}%) in 20–35 real min · wins ${Object.entries(wins).map(([f, n]) => `${f} ${n}`).join(', ')} · seat 0 ${seatWins[0]}–${seatWins[1]} seat 1${swap ? ' (halls swapped)' : ''} · time limit ${summary.timeouts}`,
);
process.exit(failed ? 1 : 0);
