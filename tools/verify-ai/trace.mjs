#!/usr/bin/env node
/**
 * The decision trace of one game, written to a file (src/simTrace.ts; docs/AI.md, "How to verify"): a line per AI update
 * that gave orders, with each group's job, the orders and where they pointed, and the threat as it stood, plus whatever
 * the AI writes to `game.trace`. Tracing is write-only: the end hash is printed beside the untraced run's (they agree).
 *
 *   node tools/verify-ai/trace.mjs --seed 101 --fa horn,crown [--d normal] [--vs hard] [--map vale] [--max 84] [--out trace.txt]
 *   node tools/verify-ai/trace.mjs --line games.jsonl:12 [--out trace.txt]    the 13th game of a record file (any tool's)
 *   node tools/verify-ai/trace.mjs --replay recording.json [--out trace.txt]  a replay or save (src/replay/log.ts Recording)
 *   [--from 10 --to 20]   only lines between these game minutes
 */
import '../fastsim/newest-node.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { loadSim } from '../fastsim/pool.mjs';
import { installShims } from '../fastsim/shims.mjs';
import { mixedBundle } from './mixed.mjs';

const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const log = (s) => process.stderr.write(s + '\n');

let sim = await loadSim({ log });
let spec = null,
  rec = null;
if (flag('--replay', null)) rec = JSON.parse(readFileSync(flag('--replay'), 'utf8'));
else if (flag('--line', null)) {
  const [file, n] = flag('--line').split(/:(?=\d+$)/);
  const line = JSON.parse(readFileSync(file, 'utf8').split('\n').filter(Boolean)[Number(n ?? 0)]);
  const bots = line.sides.map((s) => s.bot ?? null);
  const aiFrom = line.sides.map((s) => s.ai ?? null);
  spec = { index: line.index ?? 0, seed: line.seed, sides: line.sides.map((s) => s.faction), difficulties: line.sides.map((s) => s.difficulty), maxMin: Math.ceil(line.minutes) + 1, ...(line.map && line.map !== 'vale' ? { map: line.map } : {}), ...(bots.some(Boolean) ? { bots } : {}), ...(aiFrom.some(Boolean) ? { aiFrom } : {}), ...(line.sides.some((s) => s.flat) ? { flatIncome: true } : {}), ...(new Set(line.sides.map((s) => s.alliance)).size < line.sides.length ? { alliances: line.sides.map((s) => s.alliance) } : {}) };
} else {
  const [a, b] = flag('--fa', 'crown,horn').split(',');
  const d = flag('--d', 'normal');
  spec = { index: 0, seed: Number(flag('--seed', 100)), sides: [a, b], difficulties: [d, flag('--vs', d)], maxMin: Number(flag('--max', Math.round(60 * sim.TEMPO))), ...(flag('--map', null) ? { map: flag('--map') } : {}) };
}
// another build's AI in a seat: that build's bundle
if (spec?.aiFrom) {
  const tags = [...new Set(spec.aiFrom.filter(Boolean))];
  const b = await mixedBundle(tags, { log });
  installShims();
  sim = await import(b.file);
}
const host = document.createElement('div');
const from = Number(flag('--from', 0)),
  to = Number(flag('--to', Infinity));
const inWindow = (l) => {
  const [m, s] = l.split(' ')[0].split(':').map(Number);
  const t = m + s / 60;
  return t >= from && t <= to;
};
let lines, summary;
if (rec) {
  const r = sim.traceRecording(rec, host);
  lines = r.lines;
  summary = `replay of ${rec.opts.faction} v ${rec.opts.enemyFaction} seed ${rec.opts.seed} · ${r.frames} frames · end hash ${(r.hash >>> 0).toString(16)}${r.same === null ? '' : r.same ? ' (the recording\'s: the replay is the game)' : ' (NOT the recording\'s: another build, or the trace moved the sim)'}`;
} else {
  const plain = await sim.playGame(spec, host);
  const traced = await sim.playGame({ ...spec, traced: true }, host);
  lines = traced.trace;
  summary = `${spec.sides.join(' v ')} seed ${spec.seed} · ${traced.winner ?? 'time limit'} at ${traced.minutes.toFixed(1)} min · end hash ${traced.hash.toString(16)} traced, ${plain.hash.toString(16)} untraced${traced.hash === plain.hash ? ' (same: the trace changed nothing)' : ' (DIFFERENT: the trace moved the sim)'}`;
  if (traced.hash !== plain.hash) process.exitCode = 1;
}
const kept = lines.filter(inWindow);
const out = flag('--out', `ai-trace-${rec ? rec.opts.seed : spec.seed}.txt`);
writeFileSync(out, `# ${summary}\n# time side people level | what each group is doing (ai.describe) | orders this update | nearest foe force to the hall\n${kept.join('\n')}\n`);
log(`${summary}\n${kept.length} trace lines → ${out}`);
