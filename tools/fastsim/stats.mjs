/**
 * The statistics the balance tools agree on: Wilson score intervals, and the verdict on a pairing's win rate
 * against the balance line (62/38, i.e. 15–9 of 24: docs/BALANCE.md).
 */
export const Z95 = 1.96;
export const Z80 = 1.2816;

/** Wilson score interval for k successes in n trials. */
export function wilson(k, n, z = Z95) {
  if (!n) return { lo: 0, hi: 1, p: null };
  const p = k / n;
  const d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return { lo: Math.max(0, c - h), hi: Math.min(1, c + h), p };
}

/**
 * Where a win rate (k of n decided games for the first side) stands against the line:
 *   broken  the 95% interval lies wholly past the line: clearly out of balance
 *   fine    the 80% interval lies wholly inside the line (after `minFine` games): clearly in balance
 *   lean    past the line, but not with confidence
 *   ok      inside the line, but not with confidence
 * `done` says the sequential stop may end the pairing here.
 */
export function verdict(k, n, { line = 0.62, minGames = 16, minFine = 24, maxGames = 48, played = n } = {}) {
  const ci95 = wilson(k, n, Z95);
  const ci80 = wilson(k, n, Z80);
  const lo = 1 - line;
  const p = n ? k / n : 0.5;
  let v = p > line || p < lo ? 'lean' : 'ok';
  if (n >= minGames && (ci95.lo > line || ci95.hi < lo)) v = 'broken';
  else if (n >= minFine && ci80.lo >= lo && ci80.hi <= line) v = 'fine';
  const done = v === 'broken' || v === 'fine' || played >= maxGames;
  return { verdict: v, done, p: n ? p : null, ci95, ci80 };
}

/** Is a seat's (or a faction's) share of wins off its fair share with 95% confidence? */
export function offShare(k, n, fair) {
  const ci = wilson(k, n, Z95);
  return { ...ci, fair, off: n > 0 && (ci.lo > fair || ci.hi < fair) };
}

export const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
export const r2 = (x) => (x === null || x === undefined ? null : Math.round(x * 100) / 100);
