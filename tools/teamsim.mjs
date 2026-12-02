#!/usr/bin/env node
/**
 * Balance for the maps for many players, in Node (tools/fastsim): every seat an AI, the teams the map's own
 * (MapInfo.sides, or each for itself), and the same peoples on twin seats of every team, rotated by seed, so a
 * team's wins measure its seats rather than its peoples. Prints wins by team, how often each seat was the first of
 * its team to fall, and game lengths; `--json` writes every result.
 *
 *   node tools/teamsim.mjs --map tithe [--games 12] [--seed0 400] [--max 84] [--d normal] [--same] [--json out.json]
 *
 * `--same` seats one people everywhere (a mirror match, the people rotating by seed): seat fairness alone.
 *
 * Games queue for the machine-wide sim slots like tools/balance.mjs.
 */
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
import { createPool, defaultJobs, loadSim } from './fastsim/pool.mjs';

const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const mapId = flag('--map', 'tithe');
const games = Number(flag('--games', 12));
const seed0 = Number(flag('--seed0', 400));
const maxFlag = flag('--max', null);
const diff = flag('--d', 'normal');
const json = flag('--json', null);

const { MAPS, ALL_FACTIONS, TEMPO } = await loadSim();
// game minutes: an hour of real time at Normal (src/core/tempo.ts)
const maxMin = maxFlag === null ? Math.round(60 * TEMPO) : Number(maxFlag);
const info = MAPS.find((m) => m.id === mapId);
if (!info) throw new Error(`no map ${mapId}`);
const n = info.max;
const teams = info.sides ?? n;
const per = n / teams;
const alliances = Array.from({ length: n }, (_, i) => Math.floor(i / per));
// twin seats share a people on a team map; in a free-for-all every seat has its own, rotated by seed
const twins = args.includes('--same') ? 1 : info.sides ? per : n;
const specs = Array.from({ length: games }, (_, g) => {
  const seed = seed0 + g;
  return {
    index: g,
    seed,
    map: mapId,
    sides: alliances.map((_, i) => ALL_FACTIONS[((i % twins) + seed) % ALL_FACTIONS.length]),
    difficulties: alliances.map(() => diff),
    alliances: info.sides ? alliances : undefined,
    maxMin,
  };
});

const pool = await createPool({ jobs: defaultJobs(availableParallelism()), label: `teamsim ${mapId}` });
const results = [];
await Promise.all(
  specs.map(async (s) => {
    const r = await pool.run(s);
    results.push(r);
    const fell = r.sides.map((x) => (x.defeated === null ? '-' : x.defeated.toFixed(1))).join(' ');
    console.log(`seed ${s.seed}: ${r.minutes.toFixed(1)} min, ${r.winAlliance === null ? 'time limit' : `${info.sides ? 'team' : 'seat'} ${r.winAlliance} won`} · fell ${fell}`);
  }),
);
await pool.close();
results.sort((a, b) => a.seed - b.seed);

const wins = Array(teams).fill(0);
const firstOut = Array(n).fill(0);
for (const r of results) {
  if (r.winAlliance !== null) wins[r.winAlliance]++;
  // the first of each team to fall
  for (let t = 0; t < teams; t++) {
    const seats = alliances.map((a, i) => i).filter((i) => alliances[i] === t);
    const out = seats.filter((i) => r.sides[i].defeated !== null).sort((a, b) => r.sides[a].defeated - r.sides[b].defeated);
    if (out.length) firstOut[out[0]]++;
  }
}
const mins = results.map((r) => r.minutes);
const ended = results.filter((r) => r.winAlliance !== null);
console.log(`\n${info.name}: ${games} games, seeds ${seed0}–${seed0 + games - 1}, ${diff}, up to ${maxMin} min`);
console.log(`wins by ${info.sides ? 'team' : 'seat'}: ${wins.join(' / ')} · time limit ${games - ended.length}`);
console.log(`first of its team to fall, by seat: ${firstOut.join(' ')}`);
console.log(`length: median ${mins.sort((a, b) => a - b)[Math.floor(mins.length / 2)].toFixed(1)} min, ended games ${ended.length ? Math.min(...ended.map((r) => r.minutes)).toFixed(1) : '-'}–${ended.length ? Math.max(...ended.map((r) => r.minutes)).toFixed(1) : '-'} min`);
if (json) writeFileSync(json, JSON.stringify(results, null, 1));
