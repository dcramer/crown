/**
 * Game results kept across runs, sessions and worktrees, by build hash (tools/fastsim/build.mjs): a game is a
 * pure function of its spec and the sources, so a result under the same hash never needs playing again.
 * Results under an older hash carry over a pairing at a time once replaying two of its games gives the very
 * same end-state hashes (tools/matrix.mjs): a change that touches a pairing almost never leaves a 30-minute
 * game's state bit-identical.
 *
 *   ~/.cache/crown-balance/games/<hash>.jsonl   one line per game: { key, r }
 *   ~/.cache/crown-balance/runs.jsonl           one line per matrix run (the trend's history)
 *
 * CROWN_BALANCE_CACHE moves it. The newest 40 hashes are kept.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const CACHE_DIR = process.env.CROWN_BALANCE_CACHE ?? join(homedir(), '.cache/crown-balance');
const GAMES = join(CACHE_DIR, 'games');
const KEEP = 40;

/** How the matrix seats a pair's games (tools/matrix.mjs specOf). A result keeps its game index, so games
 * from another scheme never stand in for these: the key carries it, and trends compare like with like. */
export const SEATING = 'paired';

/** One game's cache key: everything that decides the game (and the index it was played as), in a fixed order. */
export const gameKey = (s) => JSON.stringify([SEATING, s.map ?? null, s.sides, s.difficulties, s.alliances ?? null, s.seed ?? null, s.layout ?? null, s.maxMin, ...(s.off?.length ? [s.off] : []), ...(s.swap ? ['swap'] : [])]);

function load(file) {
  const out = new Map();
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    return out; // none yet, or another run pruned it
  }
  for (const line of text.split('\n')) {
    if (!line) continue;
    try {
      const { key, r } = JSON.parse(line);
      out.set(key, r);
    } catch {} // a line cut short by a killed run
  }
  return out;
}

/** The game files, newest first. Another run may prune one while this one lists them, so a file gone missing is skipped. */
function byAge() {
  const out = [];
  for (const f of readdirSync(GAMES)) {
    if (!f.endsWith('.jsonl')) continue;
    try {
      out.push({ f, t: statSync(join(GAMES, f)).mtimeMs });
    } catch {}
  }
  return out.sort((a, b) => b.t - a.t);
}

export function openCache(hash, { enabled = true } = {}) {
  mkdirSync(GAMES, { recursive: true });
  const file = join(GAMES, `${hash}.jsonl`);
  const mine = enabled ? load(file) : new Map();
  // older hashes, newest first, loaded when first asked for
  let older = null;
  const olderHashes = () =>
    (older ??= byAge()
      .filter(({ f }) => f !== `${hash}.jsonl`)
      .map(({ f }) => ({ hash: f.replace(/\.jsonl$/, ''), games: null })));
  // keep the newest KEEP hashes
  for (const { f } of byAge().slice(KEEP)) if (f !== `${hash}.jsonl`) rmSync(join(GAMES, f), { force: true });
  return {
    hash,
    get: (key) => (enabled ? mine.get(key) : undefined),
    put(key, r) {
      mine.set(key, r);
      appendFileSync(file, JSON.stringify({ key, r }) + '\n');
    },
    /**
     * The newest older build that played games 0, 1, 2, … of a series (`keyAt(i)`) at least `min` deep: its hash
     * and those results, in order. Null if none.
     */
    prior(keyAt, min, max, allow = () => true) {
      if (!enabled) return null;
      for (const o of olderHashes()) {
        if (!allow(o.hash)) continue;
        o.games ??= load(join(GAMES, `${o.hash}.jsonl`));
        const results = [];
        for (let i = 0; i < max && o.games.has(keyAt(i)); i++) results.push(o.games.get(keyAt(i)));
        if (results.length >= min) return { hash: o.hash, results };
      }
      return null;
    },
  };
}

export function appendRun(summary) {
  mkdirSync(CACHE_DIR, { recursive: true });
  appendFileSync(join(CACHE_DIR, 'runs.jsonl'), JSON.stringify(summary) + '\n');
}

/** Earlier matrix runs, oldest first. */
export function runs() {
  const f = join(CACHE_DIR, 'runs.jsonl');
  if (!existsSync(f)) return [];
  return readFileSync(f, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}
