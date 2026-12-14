#!/usr/bin/env node
/**
 * SPRT non-regression of the AI against another build, Fishtest style (docs/AI.md, "How to verify"). The two AIs meet
 * in one game (a mixed bundle, mixed.mjs): each seed is played twice with the seats swapped, every people meeting
 * every people (mirrors included) in turn, and each pair of games is scored pentanomially (0, ½, 1, 1½ or 2 for the
 * test AI). A generalized SPRT on the pair scores, logistic Elo, stops as soon as it is decided: H0 elo = elo0 (a
 * regression) against H1 elo = elo1, α = β = 0.05 (thresholds.json, [-15, +5] by default). Run per difficulty.
 *
 *   node tools/verify-ai/sprt.mjs [--base origin/main] [--test <ref>] [--d normal,hard] [--max 84] [--max-pairs 1500]
 *                                 [--seed0 1000] [--elo0 -15 --elo1 5] [--out file.jsonl] [--json summary.json]
 *                                 [--resume a.jsonl,b.jsonl] [--map vale]
 *
 * `--base` is the build the test AI must not lose to (default origin/main); `--test` is this working tree's AI unless
 * a ref is given. The rules (everything but src/ai) are always this tree's. A game at the time limit counts for the
 * side a third ahead on worth, else as a draw. Exits 0 when H1 is accepted for every difficulty (no regression),
 * 1 on a regression, 2 when the cap came first (inconclusive).
 *
 * A behaviour fix (one that takes visibly odd play away and needn't win more) is tested for non-regression only:
 * `--elo0 -10 --elo1 0`. `--resume` carries a run on from earlier runs' `--out` lines: their pairs of the same base
 * and test commits count, and their seeds are not played again (`--test` must name a ref; a working tree has no commit
 * to match). `--out` may be one of the files resumed: it is appended to. `--map` plays every pair on that map (the
 * Vale when not given); resumed pairs count only on the same map.
 *
 * A pair the change never touched (both games the same game: the same winning side at the same length) says nothing
 * about it and is left out of the ratio and the Elo; the verdict prints how many there were. Counted in, a change
 * that fired in 2 pairs of 40 passed on the 38 split pairs alone (½ each, no spread, the ratio climbing ~0.1 a pair).
 */
import '../fastsim/newest-node.mjs';
import { availableParallelism } from 'node:os';
import { createWriteStream, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createPool, defaultJobs, loadSim } from '../fastsim/pool.mjs';
import { mixedBundle } from './mixed.mjs';
import { recordLine, TH, r2 } from './lib.mjs';

const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const log = (s) => process.stderr.write(s + '\n');

/** Expected score at `elo` (logistic). */
const score = (elo) => 1 / (1 + Math.pow(10, -elo / 400));
/** Elo from a score. */
const eloOf = (s) => (s <= 0 ? -Infinity : s >= 1 ? Infinity : -400 * Math.log10(1 / s - 1));

/**
 * The GSPRT log-likelihood ratio from pentanomial counts (pair scores 0, ¼, ½, ¾, 1 as a share of 2 points), by the
 * normal approximation Fishtest uses: N·(s1 − s0)·(2μ − s0 − s1) / (2σ²).
 */
export function llr(penta, elo0, elo1) {
  const N = penta.reduce((a, b) => a + b, 0);
  if (N < 2) return 0;
  const xs = [0, 0.25, 0.5, 0.75, 1];
  const mu = penta.reduce((a, n, i) => a + n * xs[i], 0) / N;
  let v = penta.reduce((a, n, i) => a + n * (xs[i] - mu) * (xs[i] - mu), 0) / N;
  // (a run with no spread yet, every pair alike, is not evidence of none)
  if (v < 1e-3) v = 1e-3;
  const s0 = score(elo0),
    s1 = score(elo1);
  return (N * (s1 - s0) * (2 * mu - s0 - s1)) / (2 * v);
}

/** Elo with a 95% interval from pentanomial counts (per pair, normal approximation). */
export function eloOfPenta(penta) {
  const N = penta.reduce((a, b) => a + b, 0);
  const xs = [0, 0.25, 0.5, 0.75, 1];
  const mu = penta.reduce((a, n, i) => a + n * xs[i], 0) / N;
  const sd = Math.sqrt(penta.reduce((a, n, i) => a + n * (xs[i] - mu) * (xs[i] - mu), 0) / N / N);
  return { elo: r2(eloOf(mu)), lo: r2(eloOf(mu - 1.96 * sd)), hi: r2(eloOf(mu + 1.96 * sd)), score: r2(mu) };
}

/** Pairs already played by earlier runs (their `--out` lines) of the same base and test commits at `d`: the pentanomial and their seeds. */
export function resumed(files, d, tags, map = 'vale') {
  const by = new Map();
  for (const f of files)
    for (const l of existsSync(f) ? readFileSync(f, 'utf8').split('\n') : []) {
      if (!l) continue;
      const r = JSON.parse(l);
      if (r.sprt !== d || r.test !== tags.test || r.base !== tags.base || (r.map ?? 'vale') !== map) continue;
      const seat = r.sides.findIndex((s) => s.ai === r.test);
      const w = r.winAlliance ?? r.leader;
      const p = by.get(r.seed) ?? { n: 0, pts: 0, games: [] };
      p.n++;
      p.pts += w == null ? 0.5 : w === r.sides[seat].alliance ? 1 : 0;
      p.games.push(r);
      by.set(r.seed, p);
    }
  const penta = [0, 0, 0, 0, 0],
    seeds = new Set();
  let same = 0;
  for (const [seed, p] of by) {
    if (p.n !== 2) continue;
    seeds.add(seed);
    if (samePair(p.games[0], p.games[1])) same++;
    else penta[Math.round(p.pts * 2)]++;
  }
  return { penta, seeds, same };
}

/** Both games of a pair the same game: the change never fired (the same side won, or none, at the same minute). */
export function samePair(a, b) {
  return (a.winAlliance ?? a.leader ?? null) === (b.winAlliance ?? b.leader ?? null) && a.minutes === b.minutes;
}

export async function sprt({ pool, sim, tags, d, max, maxPairs, seed0, elo0, elo1, alpha, beta, out = null, say = log, prior = null, map = null }) {
  const lower = Math.log(beta / (1 - alpha)),
    upper = Math.log((1 - beta) / alpha);
  const fs = sim.ALL_FACTIONS;
  const pairings = fs.flatMap((a, i) => fs.slice(i).map((b) => [a, b]));
  const penta = prior ? [...prior.penta] : [0, 0, 0, 0, 0];
  let same = prior?.same ?? 0,
    pairs = penta.reduce((a, b) => a + b, 0),
    started = pairs + same,
    next = 0,
    verdict = null,
    errors = 0;
  const decide = (L) => {
    if (verdict === null && pairs >= 10 && L >= upper) verdict = 'H1';
    else if (verdict === null && pairs >= 10 && L <= lower) verdict = 'H0';
  };
  // (resumed pairs may decide it already)
  decide(llr(penta, elo0, elo1));
  // the test AI's points from one game: 1 a win, ½ a draw (or a time limit with neither a third ahead), 0 a loss
  const points = (r, seat) => {
    const w = r.winAlliance ?? r.leader;
    return w === null ? 0.5 : w === r.sides[seat].alliance ? 1 : 0;
  };
  const playPair = async (k) => {
    const [a, b] = pairings[k % pairings.length];
    const seed = (seed0 + k) >>> 0;
    const spec = (testSeat) => ({ index: k, seed, sides: [a, b], difficulties: [d, d], maxMin: max, aiFrom: testSeat === 0 ? [tags.test, tags.base] : [tags.base, tags.test], ...(map ? { map } : {}) });
    const [g0, g1] = await Promise.all([pool.run(spec(0)), pool.run(spec(1))]);
    const lines = [[g0, spec(0)], [g1, spec(1)]].map(([g, s]) => recordLine(s, g, { sprt: d, test: tags.test ?? 'tree', base: tags.base }));
    for (const l of lines) out?.write(JSON.stringify(l) + '\n');
    return samePair(lines[0], lines[1]) ? null : points(g0, 0) + points(g1, 1);
  };
  // keep the pool full; stop handing out pairs once decided, and let those in flight finish
  const workers = Array.from({ length: Math.max(1, Math.floor(pool.jobs / 2)) }, async () => {
    while (verdict === null && started < maxPairs) {
      const k = next++;
      if (prior?.seeds.has((seed0 + k) >>> 0)) continue;
      started++;
      let p;
      try {
        p = await playPair(k);
      } catch (e) {
        errors++;
        say(`  pair ${k}: ${String(e.message ?? e).split('\n')[0]}`);
        if (errors > 3) verdict = 'error';
        continue;
      }
      if (p === null) {
        same++;
        continue;
      }
      penta[Math.round(p * 2)]++;
      pairs++;
      const L = llr(penta, elo0, elo1);
      if (pairs % 20 === 0) {
        const e = eloOfPenta(penta);
        say(`  ${d}: ${pairs} pairs (+${same} unchanged) · penta ${penta.join('/')} · elo ${e.elo} [${e.lo}, ${e.hi}] · LLR ${r2(L)} (${r2(lower)}, ${r2(upper)})`);
      }
      decide(L);
    }
  });
  await Promise.all(workers);
  const L = llr(penta, elo0, elo1);
  return { d, pairs, same, games: 2 * (pairs + same), penta, llr: r2(L), bounds: [r2(lower), r2(upper)], elo0, elo1, ...eloOfPenta(penta), verdict: verdict ?? 'inconclusive' };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const sim = await loadSim({ log });
  const base = flag('--base', 'origin/main');
  const test = flag('--test', null);
  const bundle = await mixedBundle(test ? [base, test] : [base], { log });
  const tags = { base: bundle.tags[0], test: test ? bundle.tags[1] : null };
  const pool = await createPool({ jobs: defaultJobs(availableParallelism()), label: 'verify-ai sprt', log, bundle });
  const outFile = flag('--out', null);
  const resume = flag('--resume', null)?.split(',') ?? [];
  if (resume.length && !test) throw new Error('--resume needs --test <ref>: a working tree has no commit to match');
  // (read before --out opens: it may be one of them)
  const priors = new Map(flag('--d', 'normal,hard').split(',').map((d) => [d, resume.length ? resumed(resume, d, tags, flag('--map', 'vale')) : null]));
  const out = outFile ? createWriteStream(outFile, { flags: resume.length ? 'a' : 'w' }) : null;
  const S = { elo0: Number(flag('--elo0', TH.sprt.elo0)), elo1: Number(flag('--elo1', TH.sprt.elo1)), alpha: TH.sprt.alpha, beta: TH.sprt.beta };
  const t0 = Date.now();
  const results = [];
  for (const d of flag('--d', 'normal,hard').split(',')) {
    const prior = priors.get(d);
    log(`sprt ${d}: test ${test ?? 'this tree'} against base ${base} (${tags.base}) · H0 ${S.elo0} / H1 ${S.elo1} Elo · α ${S.alpha} β ${S.beta}${prior ? ` · resuming ${prior.seeds.size} pairs` : ''}`);
    const r = await sprt({ pool, sim, tags, d, max: Number(flag('--max', Math.round(60 * sim.TEMPO))), maxPairs: Number(flag('--max-pairs', 1500)), seed0: Number(flag('--seed0', 1000)), ...S, out, prior, map: flag('--map', null) });
    results.push(r);
    log(`${r.verdict === 'H1' ? 'PASS' : r.verdict === 'H0' ? 'FAIL' : 'OPEN'} ${d}: ${r.verdict === 'H1' ? 'no regression' : r.verdict === 'H0' ? 'a regression' : r.verdict} after ${r.pairs} pairs (${r.games} games, ${r.same} pairs unchanged and not counted) · penta ${r.penta.join('/')} · elo ${r.elo} [${r.lo}, ${r.hi}] · LLR ${r.llr} in (${r.bounds.join(', ')})`);
  }
  await pool.close();
  out?.end();
  if (flag('--json', null)) writeFileSync(flag('--json'), JSON.stringify({ base, test: test ?? 'tree', results }, null, 1) + '\n');
  log(`sprt done in ${Math.round((Date.now() - t0) / 1000)} s`);
  process.exit(results.some((r) => r.verdict === 'H0' || r.verdict === 'error') ? 1 : results.every((r) => r.verdict === 'H1') ? 0 : 2);
}
