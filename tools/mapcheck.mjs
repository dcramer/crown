#!/usr/bin/env node
/**
 * Static map fairness, in seconds, no simulation (src/mapFairness.ts): per seat, walking distances on the real
 * pathing grid to veins, ley stones, villages, ruins, lairs, neutrals, the centre and every other seat; gold and
 * sites within distance bands; the narrowest gap out of the base and on the way to the nearest foe; buildable ground near home;
 * and what particular peoples need (woods, room for rime, ley stones, lairs). Then it flags every metric whose
 * seats differ beyond the tolerance, over several layouts.
 *
 *   node tools/mapcheck.mjs [--map vale|winter|ring|all|waste:-vents] [--seats 4] [--teams 0,0,1,1] [--layouts 100..109]
 *                           [--tol 0.1] [--json] [--verbose] [--jobs N]
 *
 * Default: every map, at each seat count it holds (the Ring at 3, 4, 6 and 8), on layouts 100–109 (the balance
 * runs' seeds draw these layouts). A team map plays its own teams (MapInfo.sides: seats split in order); `--seats`
 * picks one count; `--teams` gives alliances outright (0,0,1,1 is two against two).
 *
 * Free for all, every seat must match; on a team map each team must hold the same positions, so each team's seat
 * values are sorted and compared rank by rank across the teams (a front seat with a front seat).
 *
 * `--map waste:-vents` checks a map with features switched off (MapInfo.features), as the matrix's A/B plays it.
 *
 * Besides equality, every seat must meet each rebuilt people's needs (tools/fastsim/fairness.mjs NEEDS): woods for the
 * Night Elms, open land for the Rimeswarm, relics in reach for the Empire, a stake chain of three sites for the Company,
 * room round a near vein for the Gnash's Bitterium, and vein points for the Council's Exactors. A seat short on
 * average is a FAIL, short on some layouts a warn.
 *
 * Two verdicts per map and seat count:
 *   FAIL  a metric whose seat averages over all the layouts differ beyond tolerance: the map itself favours a seat.
 *   warn  a metric that differs beyond tolerance on some layouts only: those layouts favour a seat; the share is shown.
 * A difference counts when it is over `--tol` of the metric's mean AND over its floor (6 tiles for distances, one step (2 tiles) for gap widths,
 * 5000 gold, one site for counts, 10 tiles for areas). Exits 1 on any FAIL, so CI and map sessions can gate on it.
 */
import './fastsim/newest-node.mjs'; // first: re-runs this tool on the newest Node installed
import { availableParallelism } from 'node:os';
import { createPool, defaultJobs, loadSim } from './fastsim/pool.mjs';
import { CORE, judge, mapCases } from './fastsim/fairness.mjs';

const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const range = (s) =>
  s.includes('..')
    ? (([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))(s.split('..').map(Number))
    : s.split(',').map(Number);
const layouts = range(flag('--layouts', '100..109'));
const tol = Number(flag('--tol', 0.1));
const json = args.includes('--json');
const verbose = args.includes('--verbose');
const teams = flag('--teams', null)?.split(',').map(Number);
const log = (s) => process.stderr.write(s + '\n');

const sim = await loadSim({ log });
// `--map waste:-vents` checks the map with features switched off (MapInfo.features), as the matrix's A/B plays it
const [want, ...offs] = flag('--map', 'all').split(':-');
const seatsArg = flag('--seats', null) ?? (teams ? String(teams.length) : null);
const cases = mapCases(sim.MAPS, { only: want, seats: seatsArg ? Number(seatsArg) : null, teams }).map((c) => (offs.length ? { ...c, off: offs } : c));
if (!cases.length) {
  log(`no map matches --map ${want}${seatsArg ? ` --seats ${seatsArg}` : ''}`);
  process.exit(2);
}

const t0 = Date.now();
const pool = await createPool({ jobs: Math.max(1, Math.min(Number(flag('--jobs', Math.min(8, defaultJobs(availableParallelism())))), cases.length * layouts.length)), label: 'mapcheck', log });
const reports = await Promise.all(cases.map((c) => Promise.all(layouts.map((layout) => pool.fairness({ ...c, layout })))));
await pool.close();

let fails = 0;
const out = [];
cases.forEach((c, ci) => {
  const j = judge(reports[ci], tol);
  const { metrics, seats } = j;
  fails += j.fails.length;
  out.push({ ...j, between: reports[ci].map((r) => ({ layout: r.layout, between: r.between })) });
  if (json) return;
  // the table: one row per metric, a column per seat (mean over layouts), then the verdicts
  log(`\n${j.name} (${c.map}${c.off ? `, without ${c.off.join(', ')}` : ''}) · ${seats} seats${c.alliances ? ` · teams ${c.alliances.join(',')} (team against team, rank by rank)` : ''} · layouts ${layouts[0]}..${layouts.at(-1)} · ${j.fails.length ? `FAIL ${j.fails.length}` : 'no systematic flags'} · ${j.warns.length} metric(s) uneven on some layouts`);
  const shown = verbose ? metrics : metrics.filter((m) => m.systematic || m.flaggedLayouts.length || CORE.includes(m.key));
  log(`  ${'metric'.padEnd(12)}${Array.from({ length: seats }, (_, t) => `seat ${t}`.padStart(8)).join('')}   verdict`);
  for (const m of shown) {
    const v = m.systematic ? `FAIL ${m.systematic}` : m.flaggedLayouts.length ? `warn on ${m.flaggedLayouts.length}/${layouts.length} layouts (${m.flaggedLayouts.slice(0, 4).map((x) => x.layout).join(', ')}${m.flaggedLayouts.length > 4 ? ', …' : ''})` : '';
    log(`  ${m.key.padEnd(12)}${m.means.map((x) => String(x ?? '—').padStart(8)).join('')}   ${v}`);
  }
});
if (json) process.stdout.write(JSON.stringify(out, null, 1) + '\n');
log(`\n${cases.length} map/seat case(s) × ${layouts.length} layouts in ${((Date.now() - t0) / 1000).toFixed(1)} s · ${fails ? `${fails} systematic flag(s): FAIL` : 'no systematic flags'}`);
// exit once stdout has drained: a pipe takes 64 KB at a time, and exiting sooner cuts the JSON short
process.stdout.write('', () => process.exit(fails ? 1 : 0));
