#!/usr/bin/env node
/**
 * The watchers change nothing: plays each game plain and again with the game record and the decision trace on
 * (src/simRecord.ts, src/simTrace.ts), and fails unless the end-state hash, frame count and winner agree. The
 * browser's determinism check (tools/determinism.mjs) does the same hash by hash; this is the quick Node half the
 * commit tier runs. Also times each, so a watcher grown slow shows.
 *
 *   node tools/verify-ai/same.mjs [--games 6] [--max 20] [--seed0 300]
 */
import '../fastsim/newest-node.mjs';
import { availableParallelism } from 'node:os';
import { createPool, defaultJobs, loadSim } from '../fastsim/pool.mjs';

const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const log = (s) => process.stderr.write(s + '\n');

export async function sameGames({ games = 6, max = 20, seed0 = 300, pool }) {
  const sim = await loadSim();
  const fs = sim.ALL_FACTIONS;
  let bad = 0;
  const ms = { plain: 0, watched: 0 };
  await Promise.all(
    Array.from({ length: games }, async (_, i) => {
      const base = { index: i, seed: seed0 + i, sides: [fs[i % fs.length], fs[(i + 2) % fs.length]], difficulties: [i % 3 === 0 ? 'hard' : 'normal', 'normal'], maxMin: max };
      const [a, b] = await Promise.all([pool.run(base), pool.run({ ...base, record: true, traced: true })]);
      ms.plain += a.ms;
      ms.watched += b.ms;
      const ok = a.hash === b.hash && a.frames === b.frames && a.winner === b.winner;
      if (!ok) bad++;
      log(`  ${ok ? 'same' : 'DIFFERENT'} seed ${a.seed} ${base.sides.join('-')}: ${a.hash.toString(16)}@${a.frames} vs ${b.hash.toString(16)}@${b.frames} · ${(a.ms / 1000).toFixed(1)} s plain, ${(b.ms / 1000).toFixed(1)} s watched`);
    }),
  );
  return { bad, games, overhead: ms.plain ? ms.watched / ms.plain - 1 : 0 };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const games = Number(flag('--games', 6));
  const pool = await createPool({ jobs: Math.min(2 * games, defaultJobs(availableParallelism())), label: 'verify-ai same', log });
  const r = await sameGames({ games, max: Number(flag('--max', 20)), seed0: Number(flag('--seed0', 300)), pool });
  await pool.close();
  log(`${r.bad ? 'FAIL' : 'PASS'} the record and the trace change nothing: ${r.games - r.bad} of ${r.games} games identical · watching costs ${Math.round(r.overhead * 100)}% more time`);
  process.exit(r.bad ? 1 : 0);
}
