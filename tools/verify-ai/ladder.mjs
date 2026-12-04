#!/usr/bin/env node
/**
 * The honest ladder (docs/AI.md, "How to verify"): Hard against Normal and Normal against Easy, each people in its
 * mirror (only the difficulty differs), every seed played twice with the seats swapped. The higher level should win
 * 70% or more (thresholds.json). Then the same with every income bonus off (`GameSpec.flatIncome`: Hard's ×1.35 and
 * Easy's ×0.8), so what is left is the quality of the decisions alone.
 *
 *   node tools/verify-ai/ladder.mjs [--pairs 24] [--max 84] [--seed0 700] [--rungs hard-normal,normal-easy] [--no-flat]
 *                                   [--out file.jsonl] [--json summary.json]
 *
 * A game at the time limit counts for the side a third ahead on worth (`leader`), as the matrix's points do; the
 * outright share is printed beside it.
 */
import '../fastsim/newest-node.mjs';
import { availableParallelism } from 'node:os';
import { createWriteStream, writeFileSync } from 'node:fs';
import { createPool, defaultJobs, loadSim } from '../fastsim/pool.mjs';
import { recordLine, TH, wilson, r2, median, TEMPO } from './lib.mjs';
import { pairedSpec } from './run.mjs';

const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const log = (s) => process.stderr.write(s + '\n');

export async function ladder({ pairs = 24, max = 84, seed0 = 700, rungs = [['hard', 'normal'], ['normal', 'easy']], flat = true, pool, sim, out = null, say = log }) {
  const mirrors = sim.ALL_FACTIONS.map((f) => [f, f]);
  const runs = rungs.flatMap(([hi, lo]) => [{ hi, lo, flat: false }, ...(flat ? [{ hi, lo, flat: true }] : [])]);
  const rows = await Promise.all(
    runs.map(async ({ hi, lo, flat }) => {
      const opt = { pairs: mirrors, seed0, d: hi, vs: lo, max, map: null, flat };
      const res = await Promise.all(
        Array.from({ length: 2 * pairs }, async (_, i) => {
          const spec = pairedSpec(i, opt);
          const r = await pool.run(spec);
          out?.write(JSON.stringify(recordLine(spec, r, { rung: `${hi}-${lo}${flat ? '-flat' : ''}` })) + '\n');
          const hiSeat = spec.difficulties.indexOf(hi);
          const al = r.sides[hiSeat].alliance;
          const w = r.winAlliance ?? r.leader;
          return { people: spec.sides[0], won: w === al, lost: w !== null && w !== al, outright: r.winAlliance === al, minutes: r.minutes, seed: r.seed };
        }),
      );
      const wins = res.filter((x) => x.won).length;
      const [lo95, hi95] = wilson(wins, res.length);
      const by = {};
      for (const f of sim.ALL_FACTIONS) {
        const xs = res.filter((x) => x.people === f);
        by[f] = r2(xs.filter((x) => x.won).length / Math.max(1, xs.length));
      }
      const row = { rung: `${hi} v ${lo}`, flat, games: res.length, wins, rate: r2(wins / res.length), lo: r2(lo95), hi: r2(hi95), outright: r2(res.filter((x) => x.outright).length / res.length), upsets: res.filter((x) => x.lost).length, medianReal: r2(median(res.map((x) => x.minutes / TEMPO))), byPeople: by, pass: wins / res.length >= TH.ladder.target };
      say(`${row.pass ? 'ok  ' : 'MISS'} ${row.rung.padEnd(16)} ${flat ? 'bonus off' : 'bonus on '} ${hi} wins ${wins}/${res.length} (${Math.round(row.rate * 100)}%, 95% ${Math.round(lo95 * 100)}–${Math.round(hi95 * 100)}%; ${Math.round(row.outright * 100)}% outright; target ${TH.ladder.target * 100}%) · upsets ${row.upsets} · per people ${Object.entries(by).map(([f, x]) => `${f} ${Math.round(x * 100)}%`).join(', ')}`);
      return row;
    }),
  );
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const sim = await loadSim({ log });
  const pool = await createPool({ jobs: defaultJobs(availableParallelism()), label: 'verify-ai ladder', log });
  const outFile = flag('--out', null);
  const out = outFile ? createWriteStream(outFile) : null;
  const rungs = flag('--rungs', 'hard-normal,normal-easy').split(',').map((r) => r.split('-'));
  const t0 = Date.now();
  const rows = await ladder({ pairs: Number(flag('--pairs', 24)), max: Number(flag('--max', Math.round(60 * sim.TEMPO))), seed0: Number(flag('--seed0', 700)), rungs, flat: !args.includes('--no-flat'), pool, sim, out });
  await pool.close();
  out?.end();
  log(`ladder: ${rows.filter((r) => r.pass).length} of ${rows.length} rungs at the ${TH.ladder.target * 100}% target · ${Math.round((Date.now() - t0) / 1000)} s`);
  if (flag('--json', null)) writeFileSync(flag('--json'), JSON.stringify(rows, null, 1) + '\n');
  process.exit(rows.every((r) => r.pass) ? 0 : 1);
}
