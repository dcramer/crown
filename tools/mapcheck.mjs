#!/usr/bin/env node
/**
 * Static map fairness, in seconds, no simulation (src/mapFairness.ts): per seat, walking distances on the real
 * pathing grid to veins, ley stones, villages, ruins, lairs, neutrals, the centre and every other seat; gold and
 * sites within distance bands; the narrowest gap out of the base and on the way to the nearest foe; buildable ground near home;
 * and what particular peoples need (woods, room for rime, ley stones, lairs). Then it flags every metric whose
 * seats differ beyond the tolerance, over several layouts.
 *
 *   node tools/mapcheck.mjs [--map vale|winter|ring|all] [--seats 4] [--teams 0,0,1,1] [--layouts 100..109]
 *                           [--tol 0.1] [--json] [--verbose] [--jobs N]
 *
 * Default: every map, at each seat count it holds (the Ring at 3, 4, 6 and 8), on layouts 100–109 (the balance
 * runs' seeds draw these layouts). `--seats` picks one count; `--teams` gives alliances (0,0,1,1 is two against two).
 *
 * Two verdicts per map and seat count:
 *   FAIL  a metric whose seat averages over all the layouts differ beyond tolerance: the map itself favours a seat.
 *   warn  a metric that differs beyond tolerance on some layouts only: those layouts favour a seat; the share is shown.
 * A difference counts when it is over `--tol` of the metric's mean AND over its floor (6 tiles for distances,
 * 5000 gold, one site for counts, 10 tiles for areas). Exits 1 on any FAIL, so CI and map sessions can gate on it.
 */
import { availableParallelism } from 'node:os';
import { createPool, defaultJobs, loadSim } from './fastsim/pool.mjs';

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
/** Metrics always shown in the table (`--verbose` shows every one). */
const CORE = ['vein1', 'vein2', 'gold<80', 'ley1', 'village1', 'centre', 'foeNear', 'allyNear', 'foeTime', 'chokeOut', 'chokeFoe', 'build<20', 'woods30', 'rimeRoom16'];

const sim = await loadSim({ log });
const want = flag('--map', 'all');
const seatsArg = flag('--seats', null) ?? (teams ? String(teams.length) : null);
const cases = [];
for (const m of sim.MAPS) {
  if (want !== 'all' && m.id !== want) continue;
  const counts = seatsArg ? [Number(seatsArg)] : m.min === m.max ? [m.min] : [...new Set([m.min, 4, 6, m.max].filter((n) => n >= m.min && n <= m.max))];
  for (const seats of counts) if (seats >= m.min && seats <= m.max) cases.push({ map: m.id, seats, alliances: teams });
}
if (!cases.length) {
  log(`no map matches --map ${want}${seatsArg ? ` --seats ${seatsArg}` : ''}`);
  process.exit(2);
}

/** What counts as a real difference for each metric: [kind, floor]. */
const floorOf = (k) => (k.startsWith('gold') || k === 'vein1Gold' ? 5000 : /^(veins|leys|villages)</.test(k) || k === 'groveSites' ? 1 : k.startsWith('build') || k === 'woods30' || k === 'rimeRoom16' ? 10 : k.startsWith('choke') ? 2 : 6);
const spreadOf = (vals) => {
  const xs = vals.filter((v) => v !== null && v !== undefined);
  if (xs.length < vals.length) return { spread: Infinity, mean: null, unreachable: true };
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return { spread: Math.max(...xs) - Math.min(...xs), mean };
};
const over = (k, vals) => {
  const { spread, mean, unreachable } = spreadOf(vals);
  if (unreachable) return vals.some((v) => v !== null) ? 'unreachable for some seats' : null;
  return spread > floorOf(k) && spread > tol * Math.abs(mean) ? `${round(spread)} apart (${Math.round((spread / Math.max(1e-9, Math.abs(mean))) * 100)}%)` : null;
};
const round = (x) => (x === null || x === undefined ? null : Math.round(x * 10) / 10);

const t0 = Date.now();
const pool = await createPool({ jobs: Math.max(1, Math.min(Number(flag('--jobs', Math.min(8, defaultJobs(availableParallelism())))), cases.length * layouts.length)), label: 'mapcheck', log });
const reports = await Promise.all(cases.map((c) => Promise.all(layouts.map((layout) => pool.fairness({ ...c, layout })))));
await pool.close();

let fails = 0;
const out = [];
cases.forEach((c, ci) => {
  const rs = reports[ci];
  const keys = [...new Set(rs.flatMap((r) => r.seat.flatMap((s) => Object.keys(s))))];
  const seats = c.seats;
  // each seat's mean over the layouts, and per layout whether the seats differ
  const metrics = keys.map((k) => {
    const perLayout = rs.map((r) => r.seat.map((s) => s[k] ?? null));
    const means = Array.from({ length: seats }, (_, t) => {
      const xs = perLayout.map((v) => v[t]).filter((v) => v !== null);
      return xs.length === perLayout.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
    });
    const flaggedLayouts = perLayout.map((v, li) => ({ layout: rs[li].layout, why: over(k, v) })).filter((x) => x.why);
    return { key: k, means: means.map(round), systematic: over(k, means), flaggedLayouts };
  });
  const fail = metrics.filter((m) => m.systematic);
  const warn = metrics.filter((m) => !m.systematic && m.flaggedLayouts.length);
  fails += fail.length;
  out.push({ map: c.map, name: rs[0].map, seats, alliances: rs[0].alliances, layouts, verdict: fail.length ? 'FAIL' : warn.length ? 'warn' : 'ok', metrics, between: rs.map((r) => ({ layout: r.layout, between: r.between })) });
  if (json) return;
  // the table: one row per metric, a column per seat (mean over layouts), then the verdicts
  const label = `${rs[0].map} (${c.map}) · ${seats} seats${c.alliances ? ` · teams ${c.alliances.join(',')}` : ''} · layouts ${layouts[0]}..${layouts.at(-1)} · ${fail.length ? `FAIL ${fail.length}` : 'no systematic flags'} · ${warn.length} metric(s) uneven on some layouts`;
  log(`\n${label}`);
  const shown = verbose ? metrics : metrics.filter((m) => m.systematic || m.flaggedLayouts.length || CORE.includes(m.key));
  const w = 12;
  log(`  ${'metric'.padEnd(w)}${Array.from({ length: seats }, (_, t) => `seat ${t}`.padStart(8)).join('')}   verdict`);
  for (const m of shown) {
    const v = m.systematic ? `FAIL ${m.systematic}` : m.flaggedLayouts.length ? `warn on ${m.flaggedLayouts.length}/${layouts.length} layouts (${m.flaggedLayouts.slice(0, 4).map((x) => x.layout).join(', ')}${m.flaggedLayouts.length > 4 ? ', …' : ''})` : '';
    log(`  ${m.key.padEnd(w)}${m.means.map((x) => String(x ?? '—').padStart(8)).join('')}   ${v}`);
  }
});
if (json) process.stdout.write(JSON.stringify(out, null, 1) + '\n');
log(`\n${cases.length} map/seat case(s) × ${layouts.length} layouts in ${((Date.now() - t0) / 1000).toFixed(1)} s · ${fails ? `${fails} systematic flag(s): FAIL` : 'no systematic flags'}`);
process.exit(fails ? 1 : 0);
