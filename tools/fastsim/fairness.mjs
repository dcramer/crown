/**
 * Map fairness verdicts over several layouts (tools/mapcheck.mjs, the matrix report, the gate): which metrics'
 * seats differ beyond tolerance on average (FAIL: the map favours a seat) or on some layouts only (warn).
 */

/** What counts as a real difference for each metric (tiles, gold, sites, area). */
export const floorOf = (k) =>
  k.startsWith('gold') || k.startsWith('seamGold') || k === 'vein1Gold'
    ? 5000
    : /^(veins|leys|villages)</.test(k) || ['stakeChain', 'exactors80'].includes(k)
      ? 1
      : k.startsWith('build') || ['woods30', 'rimeRoom16', 'bloomRoom', 'fireWoods60', 'marsh60'].includes(k)
        ? 10
        : k.startsWith('choke')
          ? 1.5
          : 6;

/**
 * What each people needs from every seat, as a floor (or a ceiling) rather than equality (docs/BALANCE.md, "Static
 * checks"): a seat short of one fails however equal the seats are. src/mapFairness.ts measures them.
 */
export const NEEDS = [
  { key: 'woods30', people: 'Night Elms', min: 100, about: 'trees within 30 tiles of the hall' },
  // soft: a Maw can stand off the rime and spread its own, so a seat short of room is a warning, never a FAIL
  { key: 'rimeRoom16', people: 'Rimeswarm', min: 400, soft: true, about: 'land within 16 tiles of the hall, for rime' },
  { key: 'relicTime', people: 'Empire', max: 130, about: 'walking time to the nearest relic source (lairs; shrines once built)' },
  { key: 'stakeChain', people: 'Company', min: 3, about: 'sites a chain of stakes from the hall holds, every link within 24 tiles' },
  { key: 'bloomRoom', people: 'Gnash', min: 60, about: 'open land within 4 tiles of the nearest vein within 40, for Bitterium' },
  { key: 'exactors80', people: 'Council', min: 2, about: 'vein points within an 80-tile walk, for Exactors' },
  { key: 'leys<140', people: 'Council', min: 3, about: 'ley stones within a 140-tile walk, for ley wells' },
];
const misses = (need, v) => v === null || v === undefined || (need.min !== undefined && v < need.min) || (need.max !== undefined && v > need.max);

/** A team map's own alliances for `seats` (MapInfo.sides: its seats split in order into that many sides); undefined for free-for-all. */
export const teamsOf = (info, seats) => (info.sides ? Array.from({ length: seats }, (_, k) => Math.floor((k * info.sides) / seats)) : undefined);

/** Every map at the seat counts worth checking (a range map at its ends, 4 and 6), each with its own teams. */
export function mapCases(maps, { only = 'all', seats = null, teams = null } = {}) {
  const out = [];
  for (const m of maps) {
    if (only !== 'all' && m.id !== only) continue;
    const counts = seats ? [seats] : m.min === m.max ? [m.min] : [...new Set([m.min, 4, 6, m.max].filter((n) => n >= m.min && n <= m.max))];
    for (const n of counts) if (n >= m.min && n <= m.max) out.push({ map: m.id, seats: n, alliances: teams ?? teamsOf(m, n) });
  }
  return out;
}

/** Metrics shown in every table (`--verbose` shows them all). */
export const CORE = ['vein1', 'vein2', 'gold<80', 'ley1', 'village1', 'centre', 'foeNear', 'allyNear', 'foeTime', 'chokeOut', 'chokeFoe', 'build<20', 'woods30', 'rimeRoom16', 'relicTime', 'stakeChain', 'bloomRoom', 'exactors80', 'leys<140'];

const round = (x) => (x === null || x === undefined ? null : Math.round(x * 10) / 10);

/** Why these per-seat values differ too much, or null. */
export function over(k, vals, tol) {
  const xs = vals.filter((v) => v !== null && v !== undefined);
  if (xs.length < vals.length) return xs.length ? 'unreachable for some seats' : null;
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const spread = Math.max(...xs) - Math.min(...xs);
  return spread > floorOf(k) && spread > tol * Math.abs(mean) ? `${round(spread)} apart (${Math.round((spread / Math.max(1e-9, Math.abs(mean))) * 100)}%)` : null;
}

/**
 * Which seats must match. Free for all: every seat. Teams: each team must hold the same set of positions, so
 * each team's values are sorted and compared rank by rank across the teams (a front seat with the other team's
 * front seat, a flank with a flank), whichever seat mirrors which.
 */
function groupsOf(vals, alliances) {
  const teams = alliances ? [...new Set(alliances)] : [];
  if (teams.length < 2 || teams.length === vals.length) return [vals];
  const sorted = teams.map((a) => vals.filter((_, k) => alliances[k] === a).sort((x, y) => (x ?? Infinity) - (y ?? Infinity)));
  return sorted[0].map((_, r) => sorted.map((t) => t[r]));
}
const overAll = (k, vals, alliances, tol) => {
  for (const g of groupsOf(vals, alliances)) {
    const why = over(k, g, tol);
    if (why) return why;
  }
  return null;
};

/** Judge one map and seat count from its per-layout reports (src/mapFairness.ts `analyseMap`). */
export function judge(reports, tol = 0.1) {
  const seats = reports[0].seats;
  const al = reports[0].alliances;
  const alliances = al && new Set(al).size < al.length ? al : null;
  const keys = [...new Set(reports.flatMap((r) => r.seat.flatMap((s) => Object.keys(s))))];
  const metrics = keys.map((k) => {
    const perLayout = reports.map((r) => r.seat.map((s) => s[k] ?? null));
    const means = Array.from({ length: seats }, (_, t) => {
      const xs = perLayout.map((v) => v[t]).filter((v) => v !== null);
      return xs.length === perLayout.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
    });
    const flaggedLayouts = perLayout.map((v, li) => ({ layout: reports[li].layout, why: overAll(k, v, alliances, tol) })).filter((x) => x.why);
    return { key: k, means: means.map(round), systematic: overAll(k, means, alliances, tol), flaggedLayouts };
  });
  // the needs: FAIL when a seat misses on average, warn when it misses on some layouts (or at all, for a soft need)
  for (const need of NEEDS) {
    const m = metrics.find((x) => x.key === need.key);
    if (!m) continue;
    const bar = need.min !== undefined ? `at least ${need.min}` : `at most ${need.max}`;
    const short = m.means.map((v, t) => (misses(need, v) ? t : -1)).filter((t) => t >= 0);
    const layoutsShort = reports.filter((r) => r.seat.some((s) => misses(need, s[need.key]))).map((r) => r.layout);
    m.need = { ...need, bar, seats: short, layouts: layoutsShort };
    if (short.length && need.soft) m.flaggedLayouts = layoutsShort.map((layout) => ({ layout, why: `short of the ${need.people}'s need (${bar})` }));
    else if (short.length) m.systematic = `${m.systematic ? `${m.systematic}; ` : ''}seat${short.length > 1 ? 's' : ''} ${short.join(', ')} short of the ${need.people}'s need (${bar})`;
    else if (layoutsShort.length && !m.flaggedLayouts.length) m.flaggedLayouts = layoutsShort.map((layout) => ({ layout, why: `short of the ${need.people}'s need (${bar})` }));
  }
  const fail = metrics.filter((m) => m.systematic);
  const warn = metrics.filter((m) => !m.systematic && m.flaggedLayouts.length);
  return { map: reports[0].mapId, name: reports[0].map, seats, alliances: reports[0].alliances, byTeam: !!alliances, layouts: reports.map((r) => r.layout), verdict: fail.length ? 'FAIL' : warn.length ? 'warn' : 'ok', fails: fail.map((m) => m.key), warns: warn.map((m) => m.key), metrics };
}
