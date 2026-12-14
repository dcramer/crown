#!/usr/bin/env node
/**
 * The AI behaviour harness (docs/AI.md, "Measuring it"): plays the scenario sims (src/scenarios.ts) headless in
 * Node and judges every AI side against the targets: idle workers, soldiers idle over 20 s outside a hold, the
 * first soldier, banked gold, time at the supply cap, and each scenario's outcome (an AI the rush or the turtle
 * beat fails). Prints one line per game and a verdict per scenario; exits 1 if any fails.
 *
 *   node tools/ai-report.mjs [--scenario duel,turtle,…|all] [--games 6] [--max 30] [--d normal] [--seed0 100]
 *                            [--json out.json] [--timeline] [--trace] [--quick] [--map id]
 *
 * `--json` writes every game's full result, each AI side's report with its minute-by-minute timeline when
 * `--timeline` is given: workers busy and idle, soldiers by state (idle, holding, moving, fighting), the groups'
 * missions, gold banked and spent, supply, production uptime, works and wells, and when the first contact, the
 * champion and the ultimate came. `--quick` is the CI gate: duel, long (every people twice for 30 minutes), capture (the Gnash against a turtle, eight times), commander (Ashlar falls), company and elms (staged homes for their late counters), besieged (a warband storms the Night Elms' hall: their uproots), winter (the Winterfold's map counters: the only scenario on the map), moot (the Moot's: shrines, flocks, the market), hollowcrown (Hollowcrown's: the Hireling Posts), hivemaw, council and imperious (the Rimeswarm's, the Council's and the Empire's late starts) and empire (the Empire 30 minutes against each people, twice), turtle, rush, the 2v2 and the free-for-all, 2 games of 12 minutes each unless a scenario says otherwise,
 * idling only. To watch any game it plays: /?watch=<scenario>&i=<game>&seed0=<seed0> (see docs/AI.md).
 *
 * Usage lines (docs/BALANCE.md, "The AI has to play the feature"): every usage counter a people module or map feature
 * registers (src/core/usage.ts `defineUsage`) is pooled over the AI sides it applies to, in games long enough for it
 * (its `after`), as a mean per side-game over two or more (one game judges nothing, and a counter given only one fails), and printed with its floor; one below its floor (a mechanic or feature the AI ignores) is a FAIL.
 * `--map id` plays every scenario on that map instead, to judge a map feature's counter: `--scenario duel --map winter`.
 */
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { createPool, defaultJobs, loadSim } from './fastsim/pool.mjs';

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = args.indexOf(name);
  return i < 0 ? dflt : args[i + 1];
};
const quick = args.includes('--quick');
const sim = await loadSim({ log: (s) => process.stderr.write(s + '\n') });
const want = flag('--scenario', quick ? 'duel,long,wonder,capture,commander,hivemaw,council,imperious,empire,company,elms,besieged,winter,moot,hollowcrown,turtle,rush,2v2,ffa' : 'all');
const names = (want === 'all' ? sim.SCENARIOS.map((s) => s.name) : want.split(',')).filter(Boolean);
// the quick gate plays each scenario's own count and length (`Scenario.quick`), else two of 12 minutes
const gamesFor = (sc) => Number(flag('--games', quick ? (sc.quick?.games ?? 2) : 6));
const maxFor = (sc) => Number(flag('--max', quick ? (sc.quick?.max ?? 12) : 30));
const diff = flag('--d', 'normal');
const seed0 = Number(flag('--seed0', 100));
const timeline = args.includes('--timeline');
const trace = args.includes('--trace');
const json = flag('--json', null);
const map = flag('--map', null);
const jobs = Math.min(names.length * 6, Number(flag('--jobs', defaultJobs(availableParallelism()))));

const pool = await createPool({ jobs, label: 'ai-report' });
const t0 = Date.now();
const out = [];
/** Per usage counter: its count and the AI side-games it was judged over. */
const used = new Map();
const r1 = (x) => (x === null || x === undefined ? '-' : Math.round(x * 10) / 10);
let failed = 0;
// the dearest games queue first (game minutes times seats): the pool takes games in the order asked, and a
// four-sided game left to the end of the queue would set the wall time on its own
const cost = (name) => {
  const sc = sim.SCENARIOS.find((s) => s.name === name);
  return sc ? maxFor(sc) * sc.seats.length : 0;
};
await Promise.all(
  [...names].sort((a, b) => cost(b) - cost(a)).map(async (name) => {
    const sc = sim.SCENARIOS.find((s) => s.name === name);
    if (!sc) throw new Error(`no scenario ${name}`);
    const ai = sim.aiSeats(sc);
    const games = gamesFor(sc),
      max = maxFor(sc);
    const fails = [];
    await Promise.all(
      Array.from({ length: games }, async (_, i) => {
        const r = await pool.run(sim.scenarioSpec(sc, i, seed0, max, diff, { timeline, trace, ...(map ? { map } : {}) }));
        // (a staged seat's purse is the stage's, not banked income: its bank isn't judged)
        const targets = (t) => (sc.stage?.seats.includes(t) ? { ...sim.TARGETS, goldLate: Infinity, aetherLate: Infinity } : sim.TARGETS);
        const problems = ai.flatMap((t) => sim.judge(r, t, targets(t)).map((p) => `${r.sides[t].faction}: ${p}`));
        // the outcome counts in a full-length game, and in the gate for a scenario built for it
        // (a scenario built for the gate, with its own quick length, is judged there too)
        const bad = (!quick || sc.quick) && sc.outcome ? sc.outcome(r, ai) : null;
        if (bad) problems.push(bad);
        if (problems.length) fails.push(i);
        for (const t of ai)
          for (const [id, n] of Object.entries(r.sides[t].usage ?? {})) {
            const def = sim.USAGE.find((d) => d.id === id);
            if (!def) continue;
            // a counter with a home (its own scenario, or its people's for a late one) is judged there alone, from
            // the home's minute; any other from its own (a game cut at its limit ends a step short of it)
            const home = sim.homeOf(def);
            if (home && home.name !== name) continue;
            // a staged seat counts only what its scenario is built to judge (the stage's own Ages and purse are not its doing)
            if (!home && sc.stage?.seats.includes(t)) continue;
            if (r.minutes < (home ? home.after : (def.after ?? 0)) - 0.01) continue;
            const u = used.get(id) ?? used.set(id, { n: 0, games: 0 }).get(id);
            u.n += n;
            u.games++;
          }
        const who = r.sides.map((s, t) => `${s.faction}${sc.seats[t] ? `(${sc.seats[t]})` : ''}`).join(' v ');
        const side = (t) => {
          const x = r.sides[t].idle;
          return `${r.sides[t].faction} W${x.workers} S${x.soldiers}/hold${x.held} >20s${Math.round(x.idleLong * 100)}% 1st${r1(x.firstSoldier)} contact${r1(x.events.contact)} champ${r1(x.events.champion)} ult${r1(x.events.ultimate)} gold${x.goldLate} aether${x.aetherLate ?? '-'} cap${Math.round(x.capped * 100)}%`;
        };
        const end = r.winner ? `${r.sides.filter((s) => s.won).map((s) => s.faction).join('+')} won ${r1(r.minutes)}m` : `time limit ${r1(r.minutes)}m`;
        process.stdout.write(`${problems.length ? 'FAIL' : 'ok  '} ${name.padEnd(6)} #${i} seed ${r.seed} · ${who} · ${end} · ${ai.map(side).join(' · ')}${problems.length ? ` · ${problems.join('; ')}` : ''}\n`);
        out.push({ scenario: name, i, seed: r.seed, minutes: r.minutes, winner: r.winner, problems, sides: r.sides.map((s, t) => ({ faction: s.faction, bot: sc.seats[t] ?? null, won: s.won, defeated: s.defeated, report: s.idle, usage: s.usage })) });
      }),
    );
    // a scenario of ten games or more lets one in ten miss a target: a game a hair over a mean (idle hands 1.55 of
    // 1.5, aether 1,505 of 1,500) came about once in 300, a different side and target each time, so more games only
    // met it more often; a habit misses in more. Fewer games, and every outcome (the turtle, the rush), allow none.
    const allowed = sc.outcome ? 0 : Math.floor(games / 10);
    if (fails.length > allowed) failed++;
    process.stderr.write(`${fails.length > allowed ? 'FAIL' : 'PASS'} ${name}: ${games - fails.length} of ${games} games within the targets${fails.length ? ` (failed: #${fails.join(', #')}${allowed ? `; ${allowed} allowed` : ''})` : ''} · ${sc.about}${map ? ` (played on ${map})` : ''}\n`);
  }),
);
await pool.close();
if (json) writeFileSync(json, JSON.stringify(out, null, 1));
// the usage lines: every registered counter, judged where it had games enough
let unused = 0;
for (const d of sim.USAGE) {
  const u = used.get(d.id);
  const min = d.min ?? 1;
  // a floor of nothing judges nothing: a counter must name what the AI has to reach
  if (!(min > 0)) {
    unused++;
    process.stderr.write(`FAIL usage ${d.id}: floor ${min} judges nothing (give it a floor above 0, or a scenario that shows it) · ${d.about}\n`);
    continue;
  }
  const home = sim.homeOf(d);
  const where = [d.people && `the ${d.people}`, d.maps && `on ${d.maps.join('/')}`, d.feature && `feature ${d.feature}`, home && `judged in ${home.name}`].filter(Boolean).join(', ') || 'every side';
  // a counter whose home played and gave it no game is a fail: silent passes hid a dozen once
  if (!u?.games && home && names.includes(home.name)) {
    unused++;
    process.stderr.write(`FAIL usage ${d.id}: its home scenario ${home.name} gave it no AI side-game of ${home.after}+ minutes (${where}) · ${d.about}\n`);
    continue;
  }
  if (!u?.games) {
    process.stderr.write(`  -   usage ${d.id}: not judged (no AI side here${d.after ? ` in a game of ${d.after}+ minutes` : ''}; ${where}) · ${d.about}\n`);
    continue;
  }
  // a rare counter is a rate over a people's games, never one game's luck: one side-game judges nothing, and a
  // counter the run gave only one is a fail (a scenario must play it twice), so none slips by unjudged
  if (u.games < 2) {
    unused++;
    process.stderr.write(`FAIL usage ${d.id}: one AI side-game only${d.after ? ` of ${d.after}+ minutes` : ''}, which judges nothing (play it in two or more: more games, or a scenario that shows it; ${where}) · ${d.about}\n`);
    continue;
  }
  const per = u.n / u.games;
  const bad = per < min;
  if (bad) unused++;
  process.stderr.write(`${bad ? 'FAIL' : 'ok  '} usage ${d.id}: ${r1(per)} a game over ${u.games} AI side-games (floor ${min}; ${where}) · ${d.about}\n`);
}
// every champion and ultimate a people can raise should have a counter naming it (UsageDef.unit): listed, for its owner
for (const { people, unit } of sim.championsByPeople())
  if (!sim.USAGE.some((d) => d.unit === unit && (!d.people || d.people === people))) process.stderr.write(`  !   mechanic ${people} ${unit}: no usage counter names it (defineUsage({ …, unit: '${unit}' }))\n`);
if (unused) failed++;
process.stderr.write(`${failed ? `ai-report FAILED: ${failed - (unused ? 1 : 0)} of ${names.length} scenarios${unused ? `, ${unused} usage counter(s) under their floor` : ''}` : `ai-report passed: ${names.length} scenarios`} · ${Math.round((Date.now() - t0) / 1000)} s · targets ${JSON.stringify(sim.TARGETS)}\n`);
process.exit(failed ? 1 : 0);
