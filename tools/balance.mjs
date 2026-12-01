#!/usr/bin/env node
/**
 * Balance runner: AI-vs-AI games through `/?sim` (src/sim.ts), headless, one game per page with
 * several pages at once, on fixed seeds, so a before/after of a pacing change plays the very same
 * games. Prints one JSON line per game as it finishes, then a summary line.
 *
 *   node tools/balance.mjs [--games 20] [--fa crown,horn] [--d normal] [--vs hard] [--max 60]
 *                          [--seed0 100] [--jobs N] [--url http://localhost:5206] [--quiet]
 *
 * Game i (0-based) uses seed seed0+i, and sides alternate the way /?sim alternates them, so game i
 * is the same game in every run with the same flags. `--url` points at any server (a dev server
 * running a baseline worktree, say); without it the runner serves dist/ (run `npm run build` first).
 * `--jobs` defaults to one less than the number of cores.
 *
 * Per game: index, seed, minutes, winner (faction, or null at the time limit) and, per side, when
 * its last seat of power fell and when it was defeated (game minutes). The summary has mean and
 * median length (decided games), the share of all games decided within 20–35 minutes, wins per
 * faction and time-limit games. Progress goes to stderr, so `> out.jsonl` keeps only the JSON.
 */
import { chromium } from 'playwright-core';
import { availableParallelism } from 'node:os';
import { serveDist, browserPath, CHROME_ARGS } from './smoke/serve.mjs';

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = args.indexOf(name);
  return i < 0 ? dflt : args[i + 1];
};
const games = Math.max(1, Number(flag('--games', 20)));
const fa = flag('--fa', 'crown,horn');
const diff = flag('--d', 'normal');
const vs = flag('--vs', null);
const max = Number(flag('--max', 60));
const seed0 = Number(flag('--seed0', 100));
const jobs = Math.max(1, Math.min(games, Number(flag('--jobs', Math.max(1, availableParallelism() - 1)))));
const quiet = args.includes('--quiet');
const log = (s) => !quiet && process.stderr.write(s + '\n');

const served = flag('--url', null) ? null : await serveDist();
const base = (flag('--url', null) ?? served.url).replace(/\/$/, '');
const browser = await chromium.launch({ executablePath: browserPath(), args: CHROME_ARGS });
log(`balance: ${games} games · ${fa} · ${diff}${vs ? ` vs ${vs}` : ''} · max ${max} min · seeds ${seed0}..${seed0 + games - 1} · ${jobs} pages · ${base}`);

const t0 = Date.now();
const results = [];
let next = 0;
let failed = false;

async function worker() {
  // one context per worker: its own renderer process, so the pages really run in parallel
  const ctx = await browser.newContext({ viewport: { width: 800, height: 600 } });
  const page = await ctx.newPage();
  let pageError = null;
  page.on('pageerror', (e) => (pageError = e.message));
  while (next < games) {
    const i = next++;
    pageError = null;
    const q = new URLSearchParams({ sim: '1', first: String(i), seed0: String(seed0), fa, d: diff, max: String(max) });
    if (vs) q.set('vs', vs);
    const start = Date.now();
    await page.goto(`${base}/?${q}`);
    // poll rather than waitForFunction, so a page error ends the wait at once
    while (!pageError) {
      const done = await page.evaluate(() => window.simResults?.length === 1).catch((e) => (pageError = String(e.message ?? e)));
      if (done === true) break;
      await new Promise((r) => setTimeout(r, 500));
    }
    if (pageError) {
      failed = true;
      log(`game ${i}: page error: ${pageError}`);
      continue;
    }
    const r = (await page.evaluate(() => window.simResults))[0];
    const round = (x) => (x === null || x === undefined ? null : Math.round(x * 100) / 100);
    const line = {
      i: r.index,
      seed: r.seed,
      minutes: round(r.minutes),
      winner: r.winner,
      timeout: r.winner === null,
      sides: r.sides.map((s) => ({ faction: s.faction, difficulty: s.difficulty, won: s.won, seatFell: round(s.seatFell), defeated: round(s.defeated), tier: s.tier })),
    };
    results.push(line);
    process.stdout.write(JSON.stringify(line) + '\n');
    log(`  game ${i} (seed ${r.seed}): ${r.winner ?? 'time limit'} at ${r.minutes.toFixed(1)} min · ${((Date.now() - start) / 1000).toFixed(0)} s · ${results.length}/${games} done`);
  }
  await ctx.close();
}

await Promise.all(Array.from({ length: jobs }, worker));
await browser.close();
served?.server.close();

const decided = results.filter((r) => !r.timeout).map((r) => r.minutes).sort((a, b) => a - b);
const mean = decided.length ? decided.reduce((a, b) => a + b, 0) / decided.length : null;
const median = decided.length ? (decided.length % 2 ? decided[(decided.length - 1) / 2] : (decided[decided.length / 2 - 1] + decided[decided.length / 2]) / 2) : null;
const inWindow = decided.filter((m) => m >= 20 && m <= 35).length;
const wins = {};
for (const f of fa.split(',')) wins[f] = 0;
for (const r of results) if (r.winner) wins[r.winner] = (wins[r.winner] ?? 0) + 1;
const r2 = (x) => (x === null ? null : Math.round(x * 100) / 100);
const summary = {
  summary: true,
  games: results.length,
  fa,
  d: diff,
  vs,
  max,
  seed0,
  meanMinutes: r2(mean),
  medianMinutes: r2(median),
  in20to35: inWindow,
  in20to35Share: results.length ? r2(inWindow / results.length) : null,
  wins,
  timeouts: results.filter((r) => r.timeout).length,
  wallSeconds: Math.round((Date.now() - t0) / 1000),
};
process.stdout.write(JSON.stringify(summary) + '\n');
log(
  `\n${results.length} games in ${summary.wallSeconds} s · mean ${mean?.toFixed(1) ?? '-'} · median ${median?.toFixed(1) ?? '-'} min (decided) · ${inWindow}/${results.length} (${Math.round((summary.in20to35Share ?? 0) * 100)}%) in 20–35 min · wins ${Object.entries(wins).map(([f, n]) => `${f} ${n}`).join(', ')} · time limit ${summary.timeouts}`,
);
process.exit(failed ? 1 : 0);
