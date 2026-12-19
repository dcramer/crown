#!/usr/bin/env node
/**
 * The balance matrix: every pairing of peoples on every map (and seat setup), AI against AI on Normal, run in
 * Node (tools/fastsim/), with:
 *   - each seed played in both seat orders (a pairing's games come in matched pairs: a seed's layout luck cancels);
 *   - a sequential stop: games go in batches (both seat orders), and a pairing ends once it is clearly in
 *     balance (80% Wilson interval inside the 62/38 line, after 24 games) or clearly not (95% interval past
 *     it, after 16), else at 48;
 *   - a cache by build hash, shared by every session and worktree (tools/fastsim/cache.mjs): a game already
 *     played on these sources is never played again, and a pairing a change didn't touch carries over from
 *     the last build once two of its games replay bit-identical;
 *   - seat win rates per map, and the hall check: each people's mirror on every one-against-one map, each seed
 *     played on the halls as drawn and on the halls swapped (below), game length and timeouts, the idle report per people, and the static map
 *     fairness check (tools/mapcheck.mjs) for each map;
 *   - per map and mode, each people's share of wins against all others (the 42–58% band) and its income at
 *     5, 10 and 20 real minutes (tools/fastsim/peoples.mjs);
 *   - a terminal table, an HTML report (one page: the grid per map, confidence by colour, map fairness, trends
 *     against the last run), the run in the history, and with --write-docs the table in docs/BALANCE.md.
 *
 *   node tools/matrix.mjs [--fa all|crown,horn,…] [--pairs crown-horn,wild-rime] [--maps vale,winter,ring:2v2,ring:ffa4|all]
 *                         [--seed0 100] [--max 84] [--games N | --min-games 16 --min-fine 24 --max-games 48 --batch 8]
 *                         [--line 0.62] [--jobs N] [--no-lock] [--no-cache] [--html file] [--write-docs] [--json file] [--quiet] [--record file.jsonl]
 *                         [--hall-games 16 | --no-hall-check] [--d normal|hard|easy]
 *   node tools/matrix.mjs --gate [--update-baseline]      the CI regression gate (see below)
 *
 * Maps: an id plays its seats one against one (pairs). `id:2v2`, `id:3v3`, `id:4v4` play teams of one people
 * against teams of another (alliances 0,0,1,1 … in seat order); `id:0,1,0,1` gives alliances outright; `id:ffaN`
 * plays N seats free for all, the peoples rotating round the seats (one cell per map: each people's share of
 * wins against 1/N). Default: every one-against-one map. `all` adds 2v2 and ffa4 on every map that holds four.
 * `id:mixed` (a two-sided team map) plays every pair of peoples as allies against a fixed field that turns every two
 * games, the same for every pair: each cell is that pair's wins against the field, judged against 60/40.
 *
 * Features: `id:-vents` (any number: `id:-a:-b`) plays the map with those features switched off (MapInfo.features),
 * beside the map as made on the same seeds and pairings, and reports each people's share with them on less off, with
 * a 95% interval (the A/B). `--neutral` plays the neutral pool instead of `--maps`: the Vale, and the Tourney once it
 * exists, with every homage feature off (docs/BALANCE.md, "The plan after the homages").
 *
 * The hall check: a one-against-one map is a half turn of itself, so in a mirror neither hall should win more. Each
 * people plays itself `--hall-games` times (default 16; off in the gate, and with `--no-hall-check`), every seed twice:
 * once as drawn, once with the seats on each other's halls (GameOptions.swapHalls). A hall that wins more than its
 * share is a rule tied to a compass direction (a fixed "+z of the hall", a scan from the north-west); a seat that wins
 * more on both halls is one tied to seat order. Each is flagged OFF when its 95% interval leaves a half.
 *
 * `--points`: a game at the time limit counts for the side clearly ahead on worth (a third more standing, by cost).
 *
 * Gate (`--gate`): on every one-against-one map, three pairings that cover the six peoples once (a different split
 * on each map, so five maps cover all fifteen), 8 games of up to 30 minutes each, plus the map check. Short games
 * keep it cheap on CI, so the gate judges on points (`--points`): a game still going at 30 minutes counts for
 * the side a third ahead on worth, and for nobody when it's closer. It fails on a pairing past the line with 95% confidence, a map-fairness
 * FAIL not accepted in tools/balance-baseline.json, or an idle regression against the baseline's idle report.
 * `--rotate n` plays only the n-th map's pairings (CI passes its run number, so successive runs cover every map;
 * the map check still covers them all). `--update-baseline` writes the baseline from this run (accepting today's map flags and idle numbers);
 * `--maps-baseline` rewrites only the accepted map flags, from the map check alone (seconds).
 */
import './fastsim/newest-node.mjs'; // first: re-runs this tool on the newest Node installed
import { availableParallelism } from 'node:os';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createPool, defaultJobs, loadSim } from './fastsim/pool.mjs';
import { openCache, gameKey, appendRun, runs, SEATING } from './fastsim/cache.mjs';
import { verdict, offShare, mean, median, r2 } from './fastsim/stats.mjs';
import { judge, mapCases, teamsOf } from './fastsim/fairness.mjs';
import { root } from './fastsim/build.mjs';
import { renderHtml, renderDocs, trendFor } from './fastsim/report.mjs';
import { band, abDelta, pairsOf, fieldOf, mixedSides, income, SYNERGY } from './fastsim/peoples.mjs';

const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const has = (k) => args.includes(k);
const gate = has('--gate');
const quiet = has('--quiet');
const log = (s) => !quiet && process.stderr.write(s + '\n');
const say = (s) => process.stderr.write(s + '\n');

const sim = await loadSim({ log });
const FACTIONS = sim.ALL_FACTIONS;
/**
 * The gate's pairings on the k-th map: the k-th of the five ways to split the six peoples into three pairs
 * (a round-robin's rounds), so every map sees every people once and successive maps see different pairings.
 */
const matching = (k, fs) => {
  const r = k % 5;
  const at = (i) => fs[((i % 5) + 5) % 5];
  return [[at(r), fs[5]], [at(r + 1), at(r - 1)], [at(r + 2), at(r - 2)]];
};

// ------------------------------------------------------------------ settings
const fixed = flag('--games', gate ? '8' : null);
const S = {
  seed0: Number(flag('--seed0', 100)),
  // game minutes: the gate's short games, or an hour of real time at Normal
  max: Number(flag('--max', gate ? 30 : Math.round(60 * sim.TEMPO))),
  line: Number(flag('--line', 0.62)),
  batch: Number(flag('--batch', 8)),
  minGames: Number(fixed ?? flag('--min-games', 16)),
  minFine: Number(fixed ?? flag('--min-fine', 24)),
  maxGames: Number(fixed ?? flag('--max-games', 48)),
  // a game at the time limit counts for the side clearly ahead on worth (src/simCore.ts `leader`)
  points: gate || has('--points'),
  // the AIs' difficulty, both seats (Hard keeps its income bonus: docs/BALANCE.md)
  d: flag('--d', 'normal'),
};
if (fixed) S.batch = Number(fixed);
// the docs table and the gate are Normal's
if (S.d !== 'normal' && (gate || has('--write-docs'))) throw new Error('--d is for a study run: the gate and --write-docs are at Normal');
const fa = flag('--fa', 'all') === 'all' ? FACTIONS : flag('--fa').split(',');
const pairs = flag('--pairs', null)?.split(',').map((p) => p.split('-')) ?? fa.flatMap((a, i) => fa.slice(i + 1).map((b) => [a, b]));
const jobs = Math.max(1, Number(flag('--jobs', process.env.CI ? availableParallelism() : defaultJobs(availableParallelism()))));
const useCache = !has('--no-cache');
// --record file: every game's record (src/simRecord.ts) a line each, for tools/verify-ai/report.mjs; records are never
// cached (they are large), so a recorded run plays its games again
const recordTo = flag('--record', null);
const recordOut = recordTo ? (await import('node:fs')).createWriteStream(recordTo) : null;
const { recordLine } = recordTo ? await import('./verify-ai/lib.mjs') : {};
const hallGames = gate || has('--no-hall-check') ? 0 : Math.max(2, Number(flag('--hall-games', 16)) & ~1);

/**
 * Map setups: `vale`, `ring:2v2`, `ring:0,1,0,1`, `ring:ffa4`. A bare id plays the map as it's made: one against
 * one, its own teams (MapInfo.sides: two sides as pairings, more as peoples rotating round the sides), or free
 * for all at its fewest seats.
 */
function setups() {
  const want = flag('--maps', null);
  const natural = (info) => {
    if (info.min <= 2 && info.max >= 2) return { id: info.id, map: info.id, kind: 'pair', seats: 2, alliances: undefined, name: info.name };
    const alliances = teamsOf(info, info.min);
    if (info.sides === 2) return { id: info.id, map: info.id, kind: 'pair', seats: info.min, alliances, name: info.name };
    return { id: info.id, map: info.id, kind: 'ffa', seats: info.min, alliances, name: info.name };
  };
  const duels = sim.MAPS.filter((m) => m.min <= 2 && m.max >= 2).map((m) => m.id);
  // the neutral pool (docs/BALANCE.md): the Vale and the Tourney, every homage feature off
  const neutral = ['vale', 'tourney']
    .map((id) => sim.MAPS.find((m) => m.id === id))
    .filter(Boolean)
    .map((m) => [m.id, ...(m.features ?? []).map((f) => `-${f.id}`)].join(':'));
  const list = has('--neutral') ? neutral : !want ? duels : want === 'all' ? sim.MAPS.map((m) => m.id) : want.split(/,(?![0-9])/);
  const out = list.map((s) => {
    const [map, ...rest] = s.split(':');
    const off = rest.filter((t) => t.startsWith('-')).map((t) => t.slice(1));
    const how = rest.find((t) => !t.startsWith('-'));
    const info = sim.MAPS.find((m) => m.id === map);
    if (!info) throw new Error(`no map ${map} (maps: ${sim.MAPS.map((m) => m.id).join(', ')})`);
    for (const f of off) if (!info.features?.some((x) => x.id === f)) throw new Error(`${info.name} has no feature "${f}" (it has: ${info.features?.map((x) => x.id).join(', ') || 'none'})`);
    const base = (setup) => ({ ...setup, id: s, ...(off.length ? { off, name: `${info.name}, without ${off.join(', ')}` } : {}) });
    if (!how) return base(natural(info));
    if (how === 'mixed') {
      const alliances = teamsOf(info, info.min);
      if (!alliances || new Set(alliances).size !== 2) throw new Error(`${s}: mixed teams need a two-sided team map`);
      return base({ map, kind: 'mixed', seats: info.min, alliances, name: info.name });
    }
    const ffa = how.match(/^ffa(\d)$/);
    if (ffa) return base({ map, kind: 'ffa', seats: Number(ffa[1]), name: info.name });
    const vs = how.match(/^(\d)v\1$/);
    const alliances = vs ? Array.from({ length: 2 * Number(vs[1]) }, (_, k) => (k < Number(vs[1]) ? 0 : 1)) : how.split(',').map(Number);
    return base({ map, kind: 'pair', seats: alliances.length, alliances, name: info.name });
  });
  // a setup with features off is half an A/B: play the map as made on the same seeds beside it (not for the neutral pool)
  if (!has('--neutral'))
    for (const st of [...out]) {
      if (!st.off) continue;
      const onId = st.id.split(':').filter((t) => !t.startsWith('-')).join(':');
      let on = out.find((x) => x.id === onId);
      if (!on) out.splice(out.indexOf(st), 0, (on = { ...st, id: onId, off: undefined, name: sim.MAPS.find((m) => m.id === st.map).name }));
      st.abOf = onId;
    }
  return out;
}
// --rotate n (CI): play only the n-th map setup (n modulo their count), so a run fits a small runner and
// successive runs cover every map; the map check still covers every map
const rotate = flag('--rotate', null);
const SETUPS = rotate === null ? setups() : ((all) => [all[Number(rotate) % all.length]])(setups());
for (const s of SETUPS) {
  const info = sim.MAPS.find((m) => m.id === s.map);
  if (s.seats < info.min || s.seats > info.max) throw new Error(`${info.name} holds ${info.min}–${info.max} players, not ${s.seats} (${s.id})`);
}

// ------------------------------------------------------------------ cells and their games
/**
 * The spec of game i of a cell. A pair plays each seed twice, once in each seat order (seed0 + i>>1, sides
 * reversed on odd i): a seed whose layout favours one people then cancels in the seat line, and the pairing's
 * games come in matched pairs. Free-for-all and mixed teams rotate the peoples, one seed a game.
 */
function specOf(cell, i) {
  const off = cell.setup.off ? { off: cell.setup.off } : {};
  const pairSeed = (S.seed0 + (i >> 1)) >>> 0;
  const base = { index: i, seed: (S.seed0 + i) >>> 0, maxMin: Math.max(5, S.max), map: cell.setup.map, idle: true, ...off };
  if (cell.setup.kind === 'mixed') return { ...base, sides: mixedSides(cell.setup.alliances, [cell.a, cell.b], FIELD, i).sides, difficulties: Array(cell.setup.seats).fill(S.d), alliances: cell.setup.alliances };
  if (cell.setup.kind === 'ffa') {
    // each side (a seat, or a team's seats) a people, rotating with the game
    const side = (k) => cell.setup.alliances?.[k] ?? k;
    return { ...base, sides: Array.from({ length: cell.setup.seats }, (_, k) => fa[(i + side(k)) % fa.length]), difficulties: Array(cell.setup.seats).fill(S.d), ...(cell.setup.alliances ? { alliances: cell.setup.alliances } : {}) };
  }
  // the hall check: seed k twice, as drawn and with the halls swapped
  if (cell.mirror) return { ...sim.pairSpec(i, [cell.a, cell.a], S.d, null, S.seed0, Math.max(5, S.max), { map: cell.setup.map, idle: true, ...off }), seed: pairSeed, ...(i & 1 ? { swap: true } : {}) };
  if (!cell.setup.alliances) return { ...sim.pairSpec(i, [cell.a, cell.b], S.d, null, S.seed0, Math.max(5, S.max), { map: cell.setup.map, idle: true, ...off }), seed: pairSeed };
  return { ...base, seed: pairSeed, sides: cell.setup.alliances.map((al) => ((al + i) % 2 === 0 ? cell.a : cell.b)), difficulties: Array(cell.setup.seats).fill(S.d), alliances: cell.setup.alliances };
}

const pairsFor = (setup, k) => (gate && !flag('--pairs', null) ? matching(k + (rotate === null ? 0 : Number(rotate) % setups().length), FACTIONS) : pairs);
const FIELD = fieldOf(fa);
const cells = SETUPS.flatMap((setup, k) =>
  setup.kind === 'ffa'
    ? [{ id: setup.id, setup, games: [] }]
    : [
        ...(setup.kind === 'mixed' ? pairsOf(fa) : pairsFor(setup, k)).map(([a, b]) => ({ id: `${setup.id}|${a}-${b}`, setup, a, b, games: [] })),
        ...(hallGames && setup.kind === 'pair' && !setup.alliances ? fa.map((f) => ({ id: `${setup.id}|${f}-${f}|halls`, setup, a: f, b: f, mirror: true, games: [] })) : []),
      ],
);
/** The hall a game counts for in the hall check: the winner's seat, turned over on a swapped game; else null. */
const hallOf = (r) => (winOf(r) === null ? null : winSeat(r) ^ (r.index & 1));

const commit = (() => {
  try {
    return execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim() + (execSync('git status --porcelain -- src', { cwd: root }).toString().trim() ? '+dirty' : '');
  } catch {
    return 'unknown';
  }
})();
const pool = await createPool({ jobs, lock: !has('--no-lock'), label: gate ? 'matrix --gate' : 'matrix', log });
const cache = openCache(pool.hash, { enabled: useCache });
let played = 0,
  cached = 0,
  carried = 0;
const t0 = Date.now();
say(`matrix: ${cells.length} cells (${gate ? '3 pairings, a different matching per map' : `${pairs.length} pairings`} × ${SETUPS.filter((s) => s.kind === 'pair').length} map setups${SETUPS.some((s) => s.kind === 'ffa') ? ` + ${SETUPS.filter((s) => s.kind === 'ffa').length} free-for-all` : ''}${SETUPS.some((s) => s.kind === 'mixed') ? ` + ${pairsOf(fa).length} mixed pairs × ${SETUPS.filter((s) => s.kind === 'mixed').length} team maps` : ''}) · ${fixed ? `${fixed} games each` : `${S.minGames}–${S.maxGames} games, sequential stop`} · max ${S.max} min · seeds from ${S.seed0} · build ${pool.hash} (${commit}) · ${jobs} workers on Node ${process.version}`);

const same = (x, y) => x.hash === y.hash && x.frames === y.frames && x.winner === y.winner;
/** Play game i of a cell, or take it from the cache. */
async function game(cell, i) {
  const spec = specOf(cell, i);
  const key = gameKey(spec);
  const hit = cache.get(key);
  if (hit && !recordOut) {
    cached++;
    return hit;
  }
  const r = await pool.run(recordOut ? { ...spec, record: true } : spec);
  if (recordOut) {
    recordOut.write(JSON.stringify(recordLine(spec, r, { cell: cell.id })) + '\n');
    delete r.record;
    if (hit) return hit;
  }
  delete r.ms;
  for (const s of r.sides) delete s.trained;
  cache.put(key, r);
  played++;
  return r;
}

/**
 * Builds a matrix ran from a clean commit: the only ones a cell carries from. The cache is shared across worktrees, and
 * an experiment's build (a `+dirty` one) whose change fires in only some games passes the two-game probe below: a
 * patched Rimeswarm AI's games were once carried into a main baseline that way.
 */
const cleanBuilds = new Set(runs().filter((r) => r.commit && !r.commit.endsWith('+dirty') && r.commit !== 'unknown').map((r) => r.hash));

/** Carry a cell over from an older clean build if two of its games replay bit-identical. */
async function carry(cell) {
  if (cache.get(gameKey(specOf(cell, 0)))) return;
  const prior = cache.prior((i) => gameKey(specOf(cell, i)), Math.min(S.minGames, S.maxGames), S.maxGames, (h) => cleanBuilds.has(h));
  if (!prior) return;
  // the two longest games: the most room for a change to show
  const probe = prior.results
    .map((r, i) => ({ r, i }))
    .sort((x, y) => y.r.frames - x.r.frames)
    .slice(0, 2);
  const now = await Promise.all(probe.map((p) => game(cell, p.i)));
  if (now.every((r, k) => same(r, probe[k].r))) {
    prior.results.forEach((r, i) => cache.get(gameKey(specOf(cell, i))) || cache.put(gameKey(specOf(cell, i)), r));
    cell.carried = prior.hash;
    carried += prior.results.length - 2;
  } else cell.carryFailed = prior.hash;
}

/** The alliance a game counts for: its winner, or with `--points` the side clearly ahead at the time limit; else null. */
const winOf = (r) => r.winAlliance ?? (S.points ? (r.leader ?? null) : null);
/** The faction of the alliance a game counts for. */
const winFaction = (r) => (winOf(r) === null ? null : r.sides.find((s) => s.alliance === winOf(r)).faction);
/** The seat a game counts for (the first of its alliance's). */
const winSeat = (r) => r.sides.findIndex((s) => s.alliance === winOf(r));

/** Wins for a pair cell: games that count for a's side, for b's, and time limits that count for neither. */
function tally(cell) {
  let a = 0,
    b = 0,
    t = 0;
  if (cell.setup.kind === 'mixed') {
    // a: the pair's wins, b: the field's
    for (const r of cell.games) {
      const w = winOf(r);
      if (w === null) t++;
      else if (w === mixedSides(cell.setup.alliances, [cell.a, cell.b], FIELD, r.index).pairSide) a++;
      else b++;
    }
    return { a, b, t };
  }
  for (const r of cell.games) {
    const f = winFaction(r);
    if (f === null) t++;
    else if (f === cell.a) a++;
    else b++;
  }
  return { a, b, t };
}

async function runCell(cell) {
  await carry(cell);
  if (cell.mirror) {
    cell.games = await Promise.all(Array.from({ length: hallGames }, (_, i) => game(cell, i)));
    const h0 = cell.games.filter((r) => hallOf(r) === 0).length,
      h1 = cell.games.filter((r) => hallOf(r) === 1).length;
    log(`  ${cell.setup.id.padEnd(10)} ${`${cell.a} mirror`.padEnd(11)} hall 0 ${h0}–${h1} hall 1 · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    return;
  }
  for (let i = 0; i < S.maxGames; ) {
    const n = Math.min(S.batch, S.maxGames - i);
    const got = await Promise.all(Array.from({ length: n }, (_, k) => game(cell, i + k)));
    cell.games.push(...got);
    i += n;
    if (cell.setup.kind === 'ffa') continue;
    const { a, b } = tally(cell);
    cell.v = verdict(a, a + b, { ...S, ...(cell.setup.kind === 'mixed' ? { line: SYNERGY } : {}), played: cell.games.length });
    if (cell.v.done) break;
  }
  const { a, b, t } = cell.setup.kind === 'ffa' ? { a: 0, b: 0, t: 0 } : tally(cell);
  if (cell.setup.kind !== 'ffa') log(`  ${cell.setup.id.padEnd(10)} ${`${cell.a}–${cell.b}`.padEnd(11)} ${String(a).padStart(2)}–${String(b).padEnd(2)} ${t ? `${t} to` : '    '} ${cell.v.verdict.padEnd(6)} after ${cell.games.length}${cell.carried ? ` · carried from ${cell.carried}` : ''} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  else log(`  ${cell.setup.id} free for all: ${cell.games.length} games · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

// the map check runs beside the games (seconds of work), once per map, seat count and alliances
const fairKey = (s) => `${s.map}:${s.seats}${s.alliances ? `:${s.alliances.join('')}` : ''}${s.off?.length ? s.off.map((f) => `:-${f}`).join('') : ''}`;
const fairCases = gate ? mapCases(sim.MAPS) : [...new Map(SETUPS.map((s) => [fairKey(s), s])).values()].map((s) => ({ map: s.map, seats: s.seats, alliances: s.alliances, ...(s.off ? { off: s.off } : {}) }));
const fairnessP = Promise.all(
  fairCases.map(async (c) => {
    const reports = await Promise.all(Array.from({ length: 10 }, (_, k) => pool.fairness({ ...c, layout: S.seed0 + k })));
    return { key: fairKey(c), ...judge(reports) };
  }),
);
if (has('--maps-baseline')) {
  // just the map check, into the baseline's accepted flags (the idle numbers stay)
  const basePath = join(root, 'tools/balance-baseline.json');
  const base = existsSync(basePath) ? JSON.parse(readFileSync(basePath, 'utf8')) : { idle: {} };
  base.mapFlags = Object.fromEntries((await fairnessP).map((f) => [f.key, f.fails]));
  writeFileSync(basePath, JSON.stringify(base, null, 1) + '\n');
  await pool.close();
  say(`baseline map flags written for ${fairCases.length} map/seat cases: ${basePath}`);
  process.exit(0);
}
await Promise.all(cells.map(runCell));
const fairness = await fairnessP;
await pool.close();
recordOut?.end();

// ------------------------------------------------------------------ the summary
const lengthOf = (games) => {
  const decided = games.filter((r) => r.winAlliance !== null && r.winAlliance !== undefined).map((r) => r.minutes);
  return {
    games: games.length,
    mean: r2(mean(decided)),
    median: r2(median(decided)),
    // what a player sits through at Normal (src/core/tempo.ts): the sim counts game minutes
    realMean: r2(mean(decided) / sim.TEMPO),
    realMedian: r2(median(decided) / sim.TEMPO),
    // the pacing target is judged in real minutes at Normal (docs/BALANCE.md)
    in20to35: r2(games.length ? decided.filter((m) => m / sim.TEMPO >= 20 && m / sim.TEMPO <= 35).length / games.length : null),
    over50: decided.filter((m) => m / sim.TEMPO > 50).length,
    timeouts: games.length - decided.length,
    // the pace band (docs/BALANCE.md §2): a mean of 20–35 real minutes, and timeouts at most a quarter
    pace: !games.length ? null : mean(decided) / sim.TEMPO >= 20 && mean(decided) / sim.TEMPO <= 35 && games.length - decided.length <= games.length / 4 ? 'ok' : 'off',
  };
};
const IDLE_KEYS = ['workers', 'soldiers', 'idleLong', 'goldLate', 'capped', 'firstSoldier', 'producers'];
const idleOf = (games) => {
  const per = {};
  for (const r of games) for (const s of r.sides) if (s.idle) (per[s.faction] ??= []).push(s.idle);
  const out = {};
  for (const [f, xs] of Object.entries(per)) {
    out[f] = Object.fromEntries(IDLE_KEYS.map((k) => [k, r2(mean(xs.map((x) => x[k]).filter((v) => v !== null && v !== undefined)))]));
    out[f].army = [0, 1, 2, 3].map((i) => r2(mean(xs.map((x) => x.army[i]).filter((v) => v !== undefined))));
    out[f].crew = [0, 1, 2, 3].map((i) => r2(mean(xs.map((x) => x.crew[i]).filter((v) => v !== undefined))));
  }
  return out;
};
const summary = {
  time: new Date().toISOString(),
  commit,
  // 'paired': each seed in both seat orders (2026-12-03); runs before it played seed i in one order only
  seating: SEATING,
  hash: pool.hash,
  tempo: sim.TEMPO,
  // each people's short name (src/core/defs.ts), for the report and the docs table
  names: Object.fromEntries(Object.entries(sim.FACTIONS).map(([f, x]) => [f, x.short])),
  gate,
  settings: { ...S, fixed: fixed !== null },
  setups: SETUPS.map((setup) => {
    const mine = cells.filter((c) => c.setup === setup && !c.mirror);
    const games = mine.flatMap((c) => c.games);
    // seats (one against one) or sides of the table (teams): who wins from where
    const slots = setup.alliances ? new Set(setup.alliances).size : setup.seats;
    const slotOf = (r) => (setup.alliances ? winOf(r) : winSeat(r));
    const decided = games.filter((r) => winOf(r) !== null);
    const seat = Array.from({ length: slots }, (_, k) => ({ seat: k, wins: decided.filter((r) => slotOf(r) === k).length, n: decided.length }));
    for (const s of seat) Object.assign(s, offShare(s.wins, s.n, 1 / slots));
    const out = { id: setup.id, map: setup.map, name: setup.name, kind: setup.kind, seats: setup.seats, alliances: setup.alliances ?? null, off: setup.off ?? null, abOf: setup.abOf ?? null, seat, length: lengthOf(games), idle: idleOf(games) };
    // each people's share of wins against all others here (mixed teams: the pairs' games, mirrors skipped)
    out.band = band(games, winOf, { minGames: S.minGames, minFine: S.minFine });
    out.income = income(games, sim.INCOME_AT);
    if (setup.kind === 'ffa') {
      const fs = [...new Set(games.flatMap((r) => r.sides.map((s) => s.faction)))];
      out.factions = fs.map((f) => {
        const n = decided.filter((r) => r.sides.some((s) => s.faction === f)).length;
        const wins = decided.filter((r) => winFaction(r) === f).length;
        return { faction: f, wins, n, ...offShare(wins, n, 1 / slots) };
      });
    } else
      out.cells = mine.map((c) => {
        const { a, b, t } = tally(c);
        return { id: c.id, a: c.a, b: c.b, winsA: a, winsB: b, timeouts: t, played: c.games.length, verdict: c.v.verdict, p: r2(c.v.p), ci95: [r2(c.v.ci95.lo), r2(c.v.ci95.hi)], ci80: [r2(c.v.ci80.lo), r2(c.v.ci80.hi)], length: lengthOf(c.games), carried: c.carried ?? null };
      });
    out.fairness = fairness.find((f) => f.key === fairKey(setup)) ?? null;
    const mirrors = cells.filter((c) => c.setup === setup && c.mirror);
    if (mirrors.length) {
      // the hall check: each people's mirrors, and all of them pooled
      const line = (gs) => {
        const d = gs.filter((r) => winOf(r) !== null);
        const hall = d.filter((r) => hallOf(r) === 0).length,
          seat = d.filter((r) => winSeat(r) === 0).length;
        return { n: d.length, hall0: hall, seat0: seat, hall: offShare(hall, d.length, 0.5), seat: offShare(seat, d.length, 0.5) };
      };
      out.halls = { all: line(mirrors.flatMap((c) => c.games)), byPeople: Object.fromEntries(mirrors.map((c) => [c.a, line(c.games)])) };
    }
    return out;
  }),
  games: { played, cached, carried },
  wallSeconds: Math.round((Date.now() - t0) / 1000),
};
// each feature's A/B: the peoples' shares with it on less with it off
summary.ab = summary.setups.filter((st) => st.abOf).map((st) => ({ on: st.abOf, off: st.id, features: st.off, peoples: abDelta(summary.setups.find((x) => x.id === st.abOf).band, st.band) }));
const history = runs();
appendRun(summary);

// ------------------------------------------------------------------ the terminal table
const tty = process.stderr.isTTY;
const paint = (v, s) => (!tty ? s : `\x1b[${{ fine: 32, ok: 32, lean: 33, broken: 31 }[v] ?? 0}m${s}\x1b[0m`);
const mark = { fine: '✓', ok: ' ', lean: '!', broken: '✗' };
for (const st of summary.setups) {
  say(`\n${st.name} (${st.id})${st.alliances ? ` · teams ${st.alliances.join(',')}` : ''} · ${st.length.games} games · mean ${st.length.mean ?? '-'} · median ${st.length.median ?? '-'} game min (${st.length.realMean ?? '-'} · ${st.length.realMedian ?? '-'} real) · ${Math.round((st.length.in20to35 ?? 0) * 100)}% in 20–35 real · ${st.length.over50} past 50 real · ${st.length.timeouts} timeouts${st.length.pace === 'off' ? ' · PACE OUT OF BAND (20–35 real, timeouts ≤ ¼)' : st.length.pace ? ' · pace ok' : ''}`);
  if (st.cells) {
    const fs = [...new Set(st.cells.flatMap((c) => [c.a, c.b]))];
    const prev = trendFor(history, st.id, summary);
    say(`  ${''.padEnd(6)}${fs.slice(1).map((f) => f.padStart(13)).join('')}`);
    for (const a of fs.slice(0, -1)) {
      let row = `  ${a.padEnd(6)}`;
      for (const b of fs.slice(1)) {
        const c = st.cells.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
        if (!c || a === b || fs.indexOf(b) <= fs.indexOf(a)) {
          row += ''.padStart(13);
          continue;
        }
        const [wa, wb] = c.a === a ? [c.winsA, c.winsB] : [c.winsB, c.winsA];
        const d = prev?.[c.id];
        const arrow = d === undefined || d === null ? ' ' : Math.abs(d) < 0.08 ? ' ' : d > 0 ? '↑' : '↓';
        row += paint(c.verdict, `${`${wa}–${wb}`.padStart(7)}${c.timeouts ? `+${c.timeouts}` : '  '}${mark[c.verdict]}${arrow}`.padStart(13));
      }
      say(row);
    }
    say(
      st.kind === 'mixed'
        ? `  each cell: that pair as allies against the field (every pair in turn) · ✓ clearly inside ${SYNERGY * 100}/${Math.round((1 - SYNERGY) * 100)} · ! past it, not yet sure · ✗ past it with 95% confidence`
        : `  ✓ clearly inside the line · ! past it, not yet sure · ✗ past it with 95% confidence · +n timeouts · ↑↓ moved 8+ points since the last run (row people)`,
    );
  }
  if (st.band.length) say(`  peoples (share of wins against all others, band 42–58%): ${st.band.map((b) => paint(b.verdict, `${b.faction} ${Math.round((b.p ?? 0) * 100)}% [${Math.round(b.ci80[0] * 100)}–${Math.round(b.ci80[1] * 100)}] ${b.wins}/${b.n}${mark[b.verdict].trim()}`)).join(' · ')}`);
  const inc = st.income;
  if (Object.keys(inc.byPeople).length) say(`  income at ${inc.at.join('/')} real min (gold + aether a minute): ${Object.entries(inc.byPeople).map(([f, x]) => `${f} ${x.map((v) => v ?? '–').join('/')}`).join(' · ')} · spread ${inc.spread.map((v) => (v === null ? '–' : `${Math.round(v * 100)}%`)).join('/')}`);
  if (st.factions) say(`  wins by people: ${st.factions.map((f) => `${f.faction} ${f.wins}/${f.n}${f.off ? ' (off 1/' + st.seats + ')' : ''}`).join(' · ')}`);
  say(`  seats: ${st.seat.map((s) => `${st.alliances ? 'team' : 'seat'} ${s.seat} ${s.wins}/${s.n} [${r2(s.lo)}–${r2(s.hi)}]${s.off ? ' OFF' : ''}`).join(' · ')}`);
  if (st.halls) {
    const h = st.halls.all,
      pct = (x) => `[${Math.round(x.lo * 100)}–${Math.round(x.hi * 100)}%]`;
    say(`  halls (each people's mirror, every seed on both halls): hall 0 ${h.hall0}/${h.n} ${pct(h.hall)}${h.hall.off ? ' OFF: a rule tied to a compass direction' : ''} · seat 0 ${h.seat0}/${h.n} ${pct(h.seat)}${h.seat.off ? ' OFF: a rule tied to seat order' : ''} · ${Object.entries(st.halls.byPeople).map(([f, x]) => `${f} ${x.hall0}–${x.n - x.hall0}${x.hall.off ? ' OFF' : ''}`).join(' · ')}`);
  }
  if (st.fairness) say(`  map check (${st.fairness.seats} seats, 10 layouts): ${st.fairness.verdict}${st.fairness.fails.length ? ` · ${st.fairness.fails.join(', ')}` : ''}`);
}
for (const ab of summary.ab)
  say(`\nA/B: ${ab.on} with ${ab.features.join(', ')} on, less off (the same seeds): ${ab.peoples.length ? '' : 'no decided games yet'}${ab.peoples.map((x) => `${x.faction} ${x.delta >= 0 ? '+' : ''}${Math.round((x.delta ?? 0) * 100)} [${Math.round(x.ci95[0] * 100)}, ${Math.round(x.ci95[1] * 100)}]${x.moved ? ' moved' : ''}${x.outOfBand ? ' OUT OF BAND' : ''}`).join(' · ')}`);
say(`\n${played} games played, ${cached} from the cache (${carried} carried from an older build) in ${summary.wallSeconds} s · ${played ? r2((played * 60) / Math.max(1, summary.wallSeconds)) : 0} played/min`);

// ------------------------------------------------------------------ the report, the docs, the gate
const htmlPath = resolve(flag('--html', join(root, 'balance-report', gate ? 'gate.html' : 'index.html')));
if (!has('--no-html')) {
  mkdirSync(dirname(htmlPath), { recursive: true });
  writeFileSync(htmlPath, renderHtml(summary, history));
  say(`report: ${htmlPath}`);
}
if (flag('--json', null)) writeFileSync(flag('--json'), JSON.stringify(summary, null, 1));
if (has('--write-docs')) {
  const doc = join(root, 'docs/BALANCE.md');
  const text = readFileSync(doc, 'utf8');
  const [b, e] = ['<!-- matrix:begin -->', '<!-- matrix:end -->'];
  if (!text.includes(b)) throw new Error(`docs/BALANCE.md has no ${b} … ${e} section`);
  writeFileSync(doc, text.slice(0, text.indexOf(b) + b.length) + '\n' + renderDocs(summary) + '\n' + text.slice(text.indexOf(e)));
  say('docs/BALANCE.md: the table is updated');
}

if (gate) {
  const basePath = join(root, 'tools/balance-baseline.json');
  const base = existsSync(basePath) ? JSON.parse(readFileSync(basePath, 'utf8')) : { mapFlags: {}, idle: {} };
  // an older baseline kept one idle report for all maps: not comparable, so dropped
  const perMap = (idle) => Object.fromEntries(Object.entries(idle ?? {}).filter(([, v]) => !('workers' in v)));
  base.idle = perMap(base.idle);
  const problems = [];
  for (const st of summary.setups) for (const c of st.cells ?? []) if (c.verdict === 'broken') problems.push(`${st.id} ${c.a}–${c.b}: ${c.winsA}–${c.winsB} is past the ${S.line * 100}/${Math.round((1 - S.line) * 100)} line with 95% confidence`);
  for (const f of fairness) for (const k of f.fails) if (!(base.mapFlags[f.key] ?? []).includes(k)) problems.push(`${f.name} (${f.key} seats): map check FAIL on ${k} (${f.metrics.find((m) => m.key === k).systematic}), not in the baseline`);
  // idle: per map (the gate rotates maps, and one map's numbers aren't another's), per people, against that map's baseline
  const idleNow = {};
  for (const st of summary.setups) idleNow[st.map] = idleOf(cells.filter((c) => c.setup.map === st.map).flatMap((c) => c.games));
  const worse = { workers: (b) => b * 1.5 + 0.5, soldiers: (b) => b * 1.5 + 1, idleLong: (b) => b + 0.15, goldLate: (b) => b * 1.5 + 1000, producers: (b) => b * 1.5 + 0.5, firstSoldier: (b) => b + 1.5 };
  for (const [map, per] of Object.entries(idleNow)) {
    if (!base.idle?.[map]?.[Object.keys(per)[0]]) say(`idle: no baseline for ${map} yet, not checked`);
    for (const [f, x] of Object.entries(per))
      for (const [k, limit] of Object.entries(worse)) {
        const b = base.idle?.[map]?.[f]?.[k];
        if (typeof b === 'number' && x[k] !== null && x[k] > limit(b)) problems.push(`${map}: ${f} idle ${k}: ${x[k]} (baseline ${b}, limit ${r2(limit(b))})`);
      }
  }
  if (has('--update-baseline')) {
    const next = { note: 'Written by node tools/matrix.mjs --gate --update-baseline: the accepted map-check flags and the gate idle report.', commit, mapFlags: Object.fromEntries(fairness.map((f) => [f.key, f.fails])), idle: { ...perMap(base.idle), ...idleNow } };
    writeFileSync(basePath, JSON.stringify(next, null, 1) + '\n');
    say(`baseline written: ${basePath}`);
  } else if (problems.length) {
    say(`\nGATE FAILED:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    process.exit(1);
  } else say('\ngate passed');
}
