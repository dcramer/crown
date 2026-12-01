/**
 * Map fairness verdicts over several layouts (tools/mapcheck.mjs, the matrix report, the gate): which metrics'
 * seats differ beyond tolerance on average (FAIL: the map favours a seat) or on some layouts only (warn).
 */

/** What counts as a real difference for each metric (tiles, gold, sites, area). */
export const floorOf = (k) =>
  k.startsWith('gold') || k === 'vein1Gold' ? 5000 : /^(veins|leys|villages)</.test(k) || k === 'groveSites' ? 1 : k.startsWith('build') || k === 'woods30' || k === 'rimeRoom16' ? 10 : k.startsWith('choke') ? 1.5 : 6;

/** Metrics shown in every table (`--verbose` shows them all). */
export const CORE = ['vein1', 'vein2', 'gold<80', 'ley1', 'village1', 'centre', 'foeNear', 'allyNear', 'foeTime', 'chokeOut', 'chokeFoe', 'build<20', 'woods30', 'rimeRoom16'];

const round = (x) => (x === null || x === undefined ? null : Math.round(x * 10) / 10);

/** Why these per-seat values differ too much, or null. */
export function over(k, vals, tol) {
  const xs = vals.filter((v) => v !== null && v !== undefined);
  if (xs.length < vals.length) return xs.length ? 'unreachable for some seats' : null;
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const spread = Math.max(...xs) - Math.min(...xs);
  return spread > floorOf(k) && spread > tol * Math.abs(mean) ? `${round(spread)} apart (${Math.round((spread / Math.max(1e-9, Math.abs(mean))) * 100)}%)` : null;
}

/** Judge one map and seat count from its per-layout reports (src/mapFairness.ts `analyseMap`). */
export function judge(reports, tol = 0.1) {
  const seats = reports[0].seats;
  const keys = [...new Set(reports.flatMap((r) => r.seat.flatMap((s) => Object.keys(s))))];
  const metrics = keys.map((k) => {
    const perLayout = reports.map((r) => r.seat.map((s) => s[k] ?? null));
    const means = Array.from({ length: seats }, (_, t) => {
      const xs = perLayout.map((v) => v[t]).filter((v) => v !== null);
      return xs.length === perLayout.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
    });
    const flaggedLayouts = perLayout.map((v, li) => ({ layout: reports[li].layout, why: over(k, v, tol) })).filter((x) => x.why);
    return { key: k, means: means.map(round), systematic: over(k, means, tol), flaggedLayouts };
  });
  const fail = metrics.filter((m) => m.systematic);
  const warn = metrics.filter((m) => !m.systematic && m.flaggedLayouts.length);
  return { map: reports[0].mapId, name: reports[0].map, seats, alliances: reports[0].alliances, layouts: reports.map((r) => r.layout), verdict: fail.length ? 'FAIL' : warn.length ? 'warn' : 'ok', fails: fail.map((m) => m.key), warns: warn.map((m) => m.key), metrics };
}
