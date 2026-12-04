#!/usr/bin/env node
/**
 * The AI verification tiers (docs/AI.md, "How to verify"), one command each. Every tier writes its game lines and a
 * summary to `--dir` and exits 1 when it fails.
 *
 *   node tools/verify-ai/gate.mjs --tier commit [--url http://localhost:5291]   every AI commit, minutes:
 *       the watchers change nothing (same.mjs; plus the browser determinism check when --url is given), the exploiter
 *       suite at its targets, and 60 games on 30 paired seeds (20 side-games a people, the least the dumb counters are
 *       judged on) whose flags are judged against main's (baseline.json, the same seeds): a flag main does not trip fails.
 *   node tools/verify-ai/gate.mjs --tier merge [--base origin/main]             before an AI merge, about an hour:
 *       SPRT against main per difficulty (sprt.mjs), and the variety and arc flags on 30 paired seeds against main's.
 *   node tools/verify-ai/gate.mjs --tier weekly [--frozen ref,ref]              weekly:
 *       the full matrix (matrix.mjs --record), a pool rating (this tree's AI, frozen builds and the scripted bots,
 *       every one against every one: Elo beside a Nash-averaged score), and the human-review queue with repro URLs.
 *
 *   [--dir out/] [--max 60] (game minutes for the games the gate plays itself) [--pairs 6] (the pool's seeds per pairing)
 *   [--no-matrix] (the weekly tier without the matrix: the pool rating and the queue alone)
 */
import '../fastsim/newest-node.mjs';
import { availableParallelism, tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPool, defaultJobs, loadSim } from '../fastsim/pool.mjs';
import { TH, recordLine, readLines, summarise, render, reviewQueue, r2 } from './lib.mjs';
import { pairings, pairedSpec } from './run.mjs';
import { sameGames } from './same.mjs';
import { exploitSuite } from './exploit.mjs';
import { mixedBundle, commitOf } from './mixed.mjs';
import { sprt } from './sprt.mjs';

const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const log = (s) => process.stderr.write(s + '\n');
const root = fileURLToPath(new URL('../..', import.meta.url));
const tier = flag('--tier', 'commit');
const dir = flag('--dir', join(tmpdir(), 'crown-verify', `gate-${tier}-${new Date().toISOString().slice(0, 10)}`));
mkdirSync(dir, { recursive: true });
const BASELINE = fileURLToPath(new URL('./baseline.json', import.meta.url));
const base = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : null;
const sim = await loadSim({ log });
const max = Number(flag('--max', 60));
const results = [];
const check = (name, ok, said) => {
  results.push({ name, ok, said });
  log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${said}`);
};

/** Flags this run trips that main's baseline does not (by where and kind): the regressions. */
const newFlags = (s, kinds = null) => {
  const had = new Set((base?.flags ?? []).map((f) => `${f.where}|${f.kind}`));
  return s.flags.filter((f) => !had.has(`${f.where}|${f.kind}`) && (!kinds || kinds.some((k) => f.kind.startsWith(k))));
};

/** `pairs` seeds × both seats of AI-vs-AI games on this tree, every pairing of peoples in turn. */
async function pairedRun(pool, pairs, file) {
  const out = createWriteStream(file);
  const opt = { pairs: pairings('all', sim.ALL_FACTIONS), seed0: Number(flag('--seed0', 100)), d: 'normal', vs: null, max, map: null, flat: false };
  const lines = await Promise.all(
    Array.from({ length: 2 * pairs }, async (_, i) => {
      const spec = pairedSpec(i, opt);
      const line = recordLine(spec, await pool.run(spec));
      out.write(JSON.stringify(line) + '\n');
      return line;
    }),
  );
  out.end();
  return lines;
}

const node = (script, ...a) => spawnSync(process.execPath, [join(root, script), ...a], { stdio: 'inherit', cwd: root }).status;

const t0 = Date.now();
if (tier === 'commit') {
  const pool = await createPool({ jobs: defaultJobs(availableParallelism()), label: 'verify-ai gate', log });
  const same = await sameGames({ games: 6, max: 20, pool });
  check('the record and the trace change nothing', same.bad === 0, `${same.games - same.bad} of ${same.games} games identical`);
  if (flag('--url', null)) check('browser determinism', node('tools/determinism.mjs', '--url', flag('--url')) === 0, 'tools/determinism.mjs');
  const ex = await exploitSuite({ games: 6, max: 40, pool, sim, out: createWriteStream(join(dir, 'exploit.jsonl')), say: log });
  const miss = ex.rows.filter((r) => !r.pass);
  check('exploiter suite', !miss.length, `${ex.rows.length - miss.length} of ${ex.rows.length} at target${miss.length ? `; missed ${miss.map((r) => `${r.kind}/${r.d} ${r.wins}/${r.games}`).join(', ')}` : ''}`);
  const lines = await pairedRun(pool, 30, join(dir, 'games.jsonl'));
  await pool.close();
  const s = summarise(lines, base);
  writeFileSync(join(dir, 'summary.txt'), render(s) + '\n');
  const fresh = newFlags(s);
  check('dumb counters and flags against main', !fresh.length, fresh.length ? fresh.map((f) => `${f.where}: ${f.what}${f.seeds ? ` (seeds ${f.seeds.join(', ')})` : ''}`).join('; ') : `${lines.length} games, no flag main does not trip${base ? '' : ' (no baseline.json: every flag counts)'}`);
} else if (tier === 'merge') {
  const ref = flag('--base', 'origin/main');
  const bundle = await mixedBundle([ref], { log });
  const pool = await createPool({ jobs: defaultJobs(availableParallelism()), label: 'verify-ai gate', log, bundle });
  const S = TH.sprt;
  const out = createWriteStream(join(dir, 'sprt.jsonl'));
  for (const d of ['normal', 'hard']) {
    const r = await sprt({ pool, sim, tags: { base: bundle.tags[0], test: null }, d, max: Math.round(60 * sim.TEMPO), maxPairs: Number(flag('--max-pairs', 600)), seed0: 1000, ...S, out, say: log });
    check(`SPRT ${d} against ${ref}`, r.verdict !== 'H0' && r.verdict !== 'error', `${r.verdict === 'H1' ? 'no regression' : r.verdict === 'H0' ? 'a regression' : r.verdict} after ${r.pairs} pairs · penta ${r.penta.join('/')} · elo ${r.elo} [${r.lo}, ${r.hi}] · LLR ${r.llr} in (${r.bounds.join(', ')})`);
  }
  out.end();
  const lines = await pairedRun(pool, 30, join(dir, 'games.jsonl'));
  await pool.close();
  const s = summarise(lines, base);
  writeFileSync(join(dir, 'summary.txt'), render(s) + '\n');
  const fresh = newFlags(s, ['modalOpening', 'openingEntropy', 'attackCv', 'noLeadChange', 'comebacks', 'length']);
  check('variety and arc against main', !fresh.length, fresh.length ? fresh.map((f) => `${f.where}: ${f.what}`).join('; ') : `${lines.length} games, no variety or arc flag main does not trip`);
} else if (tier === 'weekly') {
  if (!args.includes('--no-matrix')) check('the matrix', node('tools/matrix.mjs', '--record', join(dir, 'matrix.jsonl'), '--json', join(dir, 'matrix.json'), '--quiet') === 0, join(dir, 'matrix.json'));
  const frozen = (flag('--frozen', null) ?? ['origin/main', ...spawnSync('git', ['tag', '--list', 'ai-frozen-*'], { cwd: root, encoding: 'utf8' }).stdout.split('\n').filter(Boolean)].join(',')).split(',');
  const bundle = await mixedBundle(frozen, { log });
  const pool = await createPool({ jobs: defaultJobs(availableParallelism()), label: 'verify-ai gate', log, bundle });
  const r = await poolRating(pool, frozen, bundle.tags, Number(flag('--pairs', 6)));
  await pool.close();
  writeFileSync(join(dir, 'pool.json'), JSON.stringify(r, null, 1) + '\n');
  log('\npool rating (normal; Elo by Bradley–Terry, 0 the mean; Nash: the score against the Nash mix of the pool, 0 = unexploitable):');
  for (const p of r.players) log(`  ${p.name.padEnd(22)} elo ${String(p.elo).padStart(6)}  nash ${String(p.nash).padStart(6)}  mix ${p.mix}`);
  const tree = r.players.find((p) => p.name === 'tree');
  check('pool rating', true, `this tree: elo ${tree.elo}, nash ${tree.nash} (rank ${r.players.indexOf(tree) + 1} of ${r.players.length})`);
  const lines = [...(existsSync(join(dir, 'matrix.jsonl')) ? readLines(join(dir, 'matrix.jsonl')) : []), ...readLines(join(dir, 'pool.jsonl'))];
  // (only games a URL can play again: a bot seat or another build's AI has none)
  const q = reviewQueue(lines.filter((l) => l.watch || !l.sides.some((x) => x.bot || x.ai)), 12);
  const text = q.map((x) => `${x.why.padEnd(22)} seed ${String(x.line.seed).padEnd(6)} ${x.line.sides.map((s) => `${s.faction}(${s.bot ?? s.difficulty})`).join(' v ')} · ${x.line.minutes} min · ${x.url}`).join('\n');
  writeFileSync(join(dir, 'review.txt'), text + '\n');
  log(`\nhuman review queue (${join(dir, 'review.txt')}):\n${text}`);
} else {
  log(`unknown tier ${tier}: commit, merge or weekly`);
  process.exit(2);
}

/**
 * Every player of the pool against every other, `pairs` seeds × both seats: this tree's AI, each frozen build's AI
 * (normal), and the scripted bots (each plays its own people; an AI cycles the peoples). Elo from a Bradley–Terry fit;
 * the Nash average (Balduzzi et al., "Re-evaluating evaluation", 2018) from the antisymmetric payoff p − ½ against the
 * pool's Nash mix (found by multiplicative weights), so a cluster of near-copies can't inflate anyone's rating.
 */
async function poolRating(pool, refs, tags, pairs) {
  const bots = ['rush', 'turtle', 'expand', ...sim.SCENARIOS.filter((s) => s.name.startsWith('x-')).map((s) => s.name.slice(2))];
  const botPeople = Object.fromEntries(sim.SCENARIOS.filter((s) => s.name.startsWith('x-')).map((s) => [s.name.slice(2), s.peoples(0, 0)]));
  const players = [{ name: 'tree', ai: null }, ...refs.map((r, i) => ({ name: `${r}@${tags[i].slice(0, 7)}`, ai: tags[i] })), ...bots.map((b) => ({ name: `bot:${b}`, bot: b }))];
  const n = players.length;
  const pts = Array.from({ length: n }, () => new Array(n).fill(0));
  const games = Array.from({ length: n }, () => new Array(n).fill(0));
  const out = createWriteStream(join(dir, 'pool.jsonl'));
  const fs = sim.ALL_FACTIONS;
  const jobs = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      if (players[i].bot && players[j].bot) continue; // two scripts meeting say nothing of the AI
      for (let k = 0; k < 2 * pairs; k++) jobs.push([i, j, k]);
    }
  await Promise.all(
    jobs.map(async ([i, j, k]) => {
      const seat = k & 1 ? [j, i] : [i, j];
      const ps = seat.map((x) => players[x]);
      const spec = {
        index: k,
        seed: 2000 + (k >> 1),
        sides: ps.map((p, s) => (p.bot ? (botPeople[p.bot] ?? 'crown') : fs[((k >> 1) + s) % fs.length])),
        difficulties: ['normal', 'normal'],
        maxMin: max,
        ...(ps.some((p) => p.bot) ? { bots: ps.map((p) => p.bot ?? null) } : {}),
        ...(ps.some((p) => p.ai) ? { aiFrom: ps.map((p) => p.ai ?? null) } : {}),
      };
      const r = await pool.run(spec);
      out.write(JSON.stringify(recordLine(spec, r, { pool: ps.map((p) => p.name) })) + '\n');
      const w = r.winAlliance ?? r.leader;
      const p0 = w === null ? 0.5 : w === r.sides[0].alliance ? 1 : 0;
      pts[seat[0]][seat[1]] += p0;
      pts[seat[1]][seat[0]] += 1 - p0;
      games[seat[0]][seat[1]]++;
      games[seat[1]][seat[0]]++;
    }),
  );
  out.end();
  // Bradley–Terry by minorization–maximization, with half a draw against everyone so a clean sweep stays finite
  const g = new Array(n).fill(1);
  for (let it = 0; it < 500; it++)
    for (let i = 0; i < n; i++) {
      let w = 0,
        d = 0;
      for (let j = 0; j < n; j++) {
        if (i === j || !games[i][j]) continue;
        w += pts[i][j] + 0.5;
        d += (games[i][j] + 1) / (g[i] + g[j]);
      }
      if (d) g[i] = w / d;
    }
  const elo = g.map((x) => 400 * Math.log10(x));
  const meanElo = elo.reduce((a, b) => a + b, 0) / n;
  // the antisymmetric payoff, and its Nash mix by multiplicative weights (the time-average converges for zero-sum)
  const A = pts.map((row, i) => row.map((p, j) => (games[i][j] ? p / games[i][j] - 0.5 : 0)));
  let x = new Array(n).fill(1 / n);
  const avg = new Array(n).fill(0);
  const T = 20000;
  for (let t = 1; t <= T; t++) {
    const u = A.map((row) => row.reduce((a, v, j) => a + v * x[j], 0));
    const eta = 1 / Math.sqrt(t);
    const w = x.map((xi, i) => xi * Math.exp(eta * u[i]));
    const z = w.reduce((a, b) => a + b, 0);
    x = w.map((v) => v / z);
    for (let i = 0; i < n; i++) avg[i] += x[i] / T;
  }
  const nash = A.map((row) => row.reduce((a, v, j) => a + v * avg[j], 0));
  return {
    games: jobs.length,
    commits: { tree: commitOf('HEAD') + '+worktree', frozen: refs.map((r, i) => `${r} ${tags[i]}`) },
    players: players
      .map((p, i) => ({ name: p.name, elo: Math.round(elo[i] - meanElo), nash: r2(nash[i]), mix: r2(avg[i]), score: r2(pts[i].reduce((a, b) => a + b, 0) / Math.max(1, games[i].reduce((a, b) => a + b, 0))) }))
      .sort((a, b) => b.nash - a.nash || b.elo - a.elo),
  };
}

const failed = results.filter((r) => !r.ok);
writeFileSync(join(dir, 'gate.json'), JSON.stringify({ tier, at: new Date().toISOString(), results }, null, 1) + '\n');
log(`\n${tier} tier: ${failed.length ? `FAILED ${failed.length} of ${results.length}` : `passed ${results.length} of ${results.length}`} · ${Math.round((Date.now() - t0) / 1000)} s · ${dir}`);
process.exit(failed.length ? 1 : 0);
