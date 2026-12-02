/**
 * The matrix's per-people numbers (docs/BALANCE.md, "The plan after the homages"): each people's share of wins on a
 * map against the 42–58% band, a map feature's on/off A/B, mixed teams' pair synergy, and income by the clock.
 * Pure functions over game results (src/simCore.ts `GameResult`), so `npm test` covers them.
 */
import { verdict, wilson, Z95, r2, mean } from './stats.mjs';

/** Each people on each map: its share of wins against all others, pooled, inside 42–58%. */
export const BAND = 0.58;
/** No pair of peoples on one team above 60% against the field. */
export const SYNERGY = 0.6;

/**
 * Each people's wins and decided games in `games`. `winOf(r)` is the alliance a game counts for (null: undecided).
 * A game where a people stands on both sides (a mirror) says nothing about it and is skipped for it.
 */
export function shares(games, winOf) {
  const per = new Map();
  for (const r of games) {
    const w = winOf(r);
    if (w === null || w === undefined) continue;
    const al = new Map();
    for (const s of r.sides) (al.get(s.faction) ?? al.set(s.faction, new Set()).get(s.faction)).add(s.alliance);
    for (const [f, as] of al) {
      if (as.size > 1) continue;
      const x = per.get(f) ?? per.set(f, { wins: 0, n: 0 }).get(f);
      x.n++;
      if (as.has(w)) x.wins++;
    }
  }
  return per;
}

/** The band per people: wins, games, share, intervals and a verdict against 42–58% (✓ fine, ✗ broken, as a pairing's). */
export function band(games, winOf, opts = {}) {
  return [...shares(games, winOf)]
    .map(([faction, { wins, n }]) => {
      const v = verdict(wins, n, { line: BAND, ...opts, played: n });
      return { faction, wins, n, p: r2(v.p), ci80: [r2(v.ci80.lo), r2(v.ci80.hi)], ci95: [r2(v.ci95.lo), r2(v.ci95.hi)], verdict: v.verdict };
    })
    .sort((a, b) => a.faction.localeCompare(b.faction));
}

/** Newcombe's interval (from two Wilson intervals) for the difference of two proportions, k1/n1 − k2/n2. */
export function diff(k1, n1, k2, n2, z = Z95) {
  if (!n1 || !n2) return { d: null, lo: -1, hi: 1 };
  const a = wilson(k1, n1, z),
    b = wilson(k2, n2, z);
  const p1 = k1 / n1,
    p2 = k2 / n2;
  const d = p1 - p2;
  return { d, lo: d - Math.sqrt((p1 - a.lo) ** 2 + (b.hi - p2) ** 2), hi: d + Math.sqrt((a.hi - p1) ** 2 + (p2 - b.lo) ** 2) };
}

/**
 * A feature's A/B: each people's share with the feature on less its share with it off, the same seeds and pairings,
 * with a 95% interval. `moved` when the interval excludes zero; `outOfBand` when either side's share leaves the band.
 */
export function abDelta(on, off) {
  return on.flatMap((a) => {
    const b = off.find((x) => x.faction === a.faction);
    if (!b) return [];
    const x = diff(a.wins, a.n, b.wins, b.n);
    return [{ faction: a.faction, on: a.p, off: b.p, nOn: a.n, nOff: b.n, delta: r2(x.d), ci95: [r2(x.lo), r2(x.hi)], moved: x.lo > 0 || x.hi < 0, outOfBand: a.verdict === 'broken' || b.verdict === 'broken' }];
  });
}

/** Every unordered pair of distinct peoples (the mixed teams to sample). */
export const pairsOf = (fs) => fs.flatMap((a, i) => fs.slice(i + 1).map((b) => [a, b]));
/** The field the pairs face, the same for every pair: every pair of peoples, a people's mirror included. */
export const fieldOf = (fs) => fs.flatMap((a, i) => fs.slice(i).map((b) => [a, b]));

/**
 * Seats for game i of a mixed-team cell on a two-sided map: the pair takes side i % 2 (so both sides), the field
 * faces it, each side's seats alternating its two peoples; the field turns every two games, the same for every pair.
 */
export function mixedSides(alliances, pair, field, i) {
  const fl = field[Math.floor(i / 2) % field.length];
  const mine = i % 2;
  const rank = [0, 0];
  return { pairSide: mine, sides: alliances.map((al) => (al === mine ? pair : fl)[rank[al]++ % 2]) };
}

/**
 * Income per people: the mean gold plus aether a minute over each window (src/simCore.ts INCOME_AT), and each
 * window's spread across the peoples: (highest − lowest) / mean of the peoples' means. The faction target is 10%.
 */
export function income(games, windows) {
  const per = new Map();
  for (const r of games)
    for (const s of r.sides) {
      if (!s.income) continue;
      const xs = per.get(s.faction) ?? per.set(s.faction, windows.map(() => [])).get(s.faction);
      s.income.forEach((v, k) => v !== null && v !== undefined && xs[k].push(v));
    }
  const byPeople = Object.fromEntries([...per].sort(([a], [b]) => a.localeCompare(b)).map(([f, xs]) => [f, xs.map((v) => (v.length ? Math.round(mean(v)) : null))]));
  const spread = windows.map((_, k) => {
    const v = Object.values(byPeople)
      .map((x) => x[k])
      .filter((x) => x !== null);
    return v.length > 1 ? r2((Math.max(...v) - Math.min(...v)) / mean(v)) : null;
  });
  return { at: windows, byPeople, spread };
}
