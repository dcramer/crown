#!/usr/bin/env node
/**
 * Balance runner: AI-vs-AI games through `/?sim` (src/sim.ts), headless, on several pages at once.
 * Each page loads once (baking the art once) and is then handed game after game (`simPlay`). Seeds
 * are fixed, so a before/after of a pacing change plays the very same games. Prints one JSON line
 * per game as it finishes, then a summary line.
 *
 *   node tools/balance.mjs [--games 20] [--fa crown,horn] [--d normal] [--vs hard] [--max 60]
 *                          [--seed0 100] [--layout 0] [--jobs N] [--url http://localhost:5206] [--dist dir] [--idle] [--quiet]
 *
 * Game i (0-based) uses seed seed0+i, and sides alternate the way /?sim alternates them, so game i
 * is the same game in every run with the same flags. The seed also draws the game's map layout
 * (since 0aa525d, so numbers recorded before it don't compare); `--layout n` plays every game on
 * layout n instead (0 is the classic map). `--url` points at any server (a dev server
 * running a baseline worktree, say); without it the runner serves dist/ (run `npm run build` first).
 * `--dist` serves another built copy (a frozen baseline). `--jobs` defaults to one less than the number of cores.
 * `--idle` adds the idle report (src/simIdle.ts) to every side and a per-faction summary: idle workers and
 * soldiers, soldiers idle over 20 s, gold banked after minute 8, time at the supply cap, first soldier,
 * production buildings with nothing queued, and army and worker counts at minutes 6, 12, 18 and 24.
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
const layout = flag('--layout', null);
const jobs = Math.max(1, Math.min(games, Number(flag('--jobs', Math.max(1, availableParallelism() - 1)))));
const quiet = args.includes('--quiet');
const idle = args.includes('--idle');
const log = (s) => !quiet && process.stderr.write(s + '\n');

const served = flag('--url', null) ? null : await serveDist(flag('--dist', undefined));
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
  let page = null;
  let pageError = null;
  const round = (x) => (x === null || x === undefined ? null : Math.round(x * 100) / 100);
  while (next < games) {
    const i = next++;
    const start = Date.now();
    let r = null;
    try {
      if (!page) {
        // first game: load the page (the art is baked once per page), which plays game i
        page = await ctx.newPage();
        pageError = null;
        page.on('pageerror', (e) => (pageError = e.message));
        const q = new URLSearchParams({ sim: '1', first: String(i), seed0: String(seed0), fa, d: diff, max: String(max) });
        if (vs) q.set('vs', vs);
        if (layout !== null) q.set('layout', layout);
        if (idle) q.set('idle', '1');
        if (args.includes('--trace')) q.set('trace', '1');
        // a loaded machine can take a while to serve and parse the bundle
        await page.goto(`${base}/?${q}`, { timeout: 180_000 });
        // poll rather than waitForFunction, so a page error ends the wait at once
        while (!pageError) {
          const done = await page.evaluate(() => window.simResults?.length === 1);
          if (done === true) break;
          await new Promise((res) => setTimeout(res, 500));
        }
        if (!pageError) r = (await page.evaluate(() => window.simResults))[0];
      } else {
        // later games reuse the page: no reload, no re-baking
        r = await page.evaluate((i) => window.simPlay(i), i);
      }
    } catch (e) {
      pageError ??= String(e.message ?? e).split('\n')[0];
    }
    if (pageError || !r) {
      failed = true;
      log(`game ${i}: ${pageError ?? 'no result'}`);
      // start the next game on a fresh page
      await page?.close().catch(() => {});
      page = null;
      continue;
    }
    const line = {
      i: r.index,
      seed: r.seed,
      minutes: round(r.minutes),
      winner: r.winner,
      timeout: r.winner === null,
      sides: r.sides.map((s) => ({ faction: s.faction, difficulty: s.difficulty, won: s.won, seatFell: round(s.seatFell), defeated: round(s.defeated), tier: s.tier, ...(s.idle ? { idle: s.idle, trained: s.trained, kills: s.stats.kills, lost: s.stats.unitsLost, gold: Math.round(s.stats.gold) } : {}) })),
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
  layout: layout === null ? 'per seed' : Number(layout),
  meanMinutes: r2(mean),
  medianMinutes: r2(median),
  in20to35: inWindow,
  in20to35Share: results.length ? r2(inWindow / results.length) : null,
  wins,
  timeouts: results.filter((r) => r.timeout).length,
  wallSeconds: Math.round((Date.now() - t0) / 1000),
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
  `\n${results.length} games in ${summary.wallSeconds} s · mean ${mean?.toFixed(1) ?? '-'} · median ${median?.toFixed(1) ?? '-'} min (decided) · ${inWindow}/${results.length} (${Math.round((summary.in20to35Share ?? 0) * 100)}%) in 20–35 min · wins ${Object.entries(wins).map(([f, n]) => `${f} ${n}`).join(', ')} · time limit ${summary.timeouts}`,
);
process.exit(failed ? 1 : 0);
