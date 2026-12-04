#!/usr/bin/env node
/**
 * Play recorded AI-vs-AI games (src/simRecord.ts) on paired seeds, seats swapped: seed k is played twice, once in
 * each seat order, so a layout's luck cancels. Writes one line per game (tools/verify-ai/lib.mjs `recordLine`) and,
 * unless --quiet, the compact report (report.mjs) at the end.
 *
 *   node tools/verify-ai/run.mjs [--pairs 30] [--fa all|crown,horn] [--d normal] [--vs hard] [--flat]
 *                                [--map vale] [--max 84] [--seed0 100] [--out file.jsonl] [--jobs N] [--base summary.json]
 *
 * `--fa all` (the default) walks the fifteen pairings of the six peoples, one pairing per seed. `--vs` gives the
 * second seat of each pair that difficulty (seats still swap). `--flat` turns every side's income bonus off.
 */
import '../fastsim/newest-node.mjs';
import { availableParallelism } from 'node:os';
import { createWriteStream, readFileSync } from 'node:fs';
import { createPool, defaultJobs, loadSim } from '../fastsim/pool.mjs';
import { recordLine, summarise, render } from './lib.mjs';

const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const log = (s) => process.stderr.write(s + '\n');

export function pairings(fa, all) {
  const fs = fa === 'all' ? all : fa.split(',');
  if (fs.length === 2) return [fs];
  return fs.flatMap((a, i) => fs.slice(i + 1).map((b) => [a, b]));
}

/** Game i: seed seed0 + (i >> 1), the pairing for that seed, seats swapped on odd i. */
export function pairedSpec(i, { pairs, seed0, d, vs, max, map, flat }) {
  const k = i >> 1;
  const [a, b] = pairs[k % pairs.length];
  const sides = i & 1 ? [b, a] : [a, b];
  const diffs = vs ? (i & 1 ? [vs, d] : [d, vs]) : [d, d];
  return { index: i, seed: (seed0 + k) >>> 0, sides, difficulties: diffs, maxMin: max, record: true, ...(map ? { map } : {}), ...(flat ? { flatIncome: true } : {}) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const sim = await loadSim({ log });
  const opt = {
    pairs: pairings(flag('--fa', 'all'), sim.ALL_FACTIONS),
    seed0: Number(flag('--seed0', 100)),
    d: flag('--d', 'normal'),
    vs: flag('--vs', null),
    max: Number(flag('--max', Math.round(60 * sim.TEMPO))),
    map: flag('--map', null),
    flat: args.includes('--flat'),
  };
  const games = 2 * Number(flag('--pairs', 30));
  const out = flag('--out', null);
  const file = out ? createWriteStream(out) : null;
  const pool = await createPool({ jobs: Math.min(games, Number(flag('--jobs', defaultJobs(availableParallelism())))), label: 'verify-ai run', log });
  log(`verify-ai run: ${games} games (${games / 2} seeds × both seats) · ${opt.pairs.length} pairing(s) · ${opt.d}${opt.vs ? ` vs ${opt.vs}` : ''}${opt.flat ? ' · income bonus off' : ''} · max ${opt.max} game min · build ${pool.hash}`);
  const lines = [];
  const t0 = Date.now();
  await Promise.all(
    Array.from({ length: games }, async (_, i) => {
      const spec = pairedSpec(i, opt);
      const r = await pool.run(spec);
      const line = recordLine(spec, r);
      lines.push(line);
      file?.write(JSON.stringify(line) + '\n');
      if (lines.length % 10 === 0) log(`  ${lines.length}/${games} · ${Math.round((Date.now() - t0) / 1000)} s`);
    }),
  );
  await pool.close();
  file?.end();
  const base = flag('--base', null) ? JSON.parse(readFileSync(flag('--base'), 'utf8')) : null;
  if (!args.includes('--quiet')) process.stdout.write(render(summarise(lines, base)) + '\n');
}
