#!/usr/bin/env node
/**
 * The compact AI report from game records (one line per game: run.mjs, `balance.mjs --record`, `matrix.mjs --record`):
 * per people the variety (opening clusters, modal share, entropy, composition clusters, first-attack CV), the dumb
 * counters' percentiles and the plausibility numbers; per matchup and map the arc (lead changes, comebacks, decided-at)
 * and the length; then the flags (thresholds.json).
 *
 *   node tools/verify-ai/report.mjs games.jsonl [more.jsonl …] [--base main-summary.json] [--json out.json]
 *                                   [--review 12] [--write-baseline]
 *
 * `--base` judges the dumb counters against main's summary (its 95th percentiles): without it, tools/verify-ai/
 * baseline.json is used when present. `--write-baseline` writes this run's summary there (run it on main).
 * `--review n`: the human-review queue, n games: the top anomalies, the shortest and the longest, the biggest
 * comebacks and one at random, each with its repro URL.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readLines, summarise, render, reviewQueue } from './lib.mjs';

const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const valued = new Set(['--base', '--json', '--review']);
const files = args.filter((a, i) => !a.startsWith('--') && !valued.has(args[i - 1]));
if (!files.length) {
  process.stderr.write('usage: node tools/verify-ai/report.mjs games.jsonl [--base summary.json] [--json out.json] [--review n] [--write-baseline]\n');
  process.exit(2);
}
const BASELINE = fileURLToPath(new URL('./baseline.json', import.meta.url));
const lines = files.flatMap(readLines);
const basePath = flag('--base', existsSync(BASELINE) && !args.includes('--write-baseline') ? BASELINE : null);
const base = basePath ? JSON.parse(readFileSync(basePath, 'utf8')) : null;
const s = summarise(lines, base);
process.stdout.write(render(s) + '\n');
if (basePath) process.stdout.write(`(dumb counters judged against ${basePath})\n`);
if (flag('--review', null)) {
  process.stdout.write('\nhuman review queue:\n');
  for (const r of reviewQueue(lines, Number(flag('--review')))) process.stdout.write(`  ${r.why.padEnd(22)} seed ${String(r.line.seed).padEnd(6)} ${r.line.sides.map((x) => `${x.faction}(${x.bot ?? x.difficulty})`).join(' v ')} · ${r.line.minutes} min · ${r.url}\n`);
}
if (flag('--json', null)) writeFileSync(flag('--json'), JSON.stringify(s, null, 1) + '\n');
if (args.includes('--write-baseline')) {
  writeFileSync(BASELINE, JSON.stringify({ ...s, about: 'main\'s AI summary (tools/verify-ai/report.mjs --write-baseline): the dumb counters\' percentiles the gate compares against', at: new Date().toISOString().slice(0, 10) }, null, 1) + '\n');
  process.stderr.write(`baseline written: ${BASELINE}\n`);
}
process.exit(0);
