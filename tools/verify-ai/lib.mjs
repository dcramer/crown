/**
 * The AI verification's shared reading of game records (src/simRecord.ts): one line per game, the per-game arc,
 * the per-side counters as rates, and the clustering, percentiles and flags the report and the gate judge by.
 * Thresholds live in thresholds.json beside this file, versioned.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const TH = JSON.parse(readFileSync(fileURLToPath(new URL('./thresholds.json', import.meta.url)), 'utf8'));
/** Game seconds per real second at Normal (src/core/tempo.ts): lengths are judged in real minutes. */
export const TEMPO = 1.4;
const SAMPLE = 10;

// ------------------------------------------------------------------ one line per game

/**
 * The line a tool writes for one game: who played what where, how it ended, and the record. `bot` names a scripted
 * seat; `ai` the seat's build when a mixed bundle played it (tools/verify-ai/mixed.mjs).
 */
export function recordLine(spec, r, extra = {}) {
  return {
    seed: r.seed,
    index: r.index,
    map: spec.map ?? (spec.sides.length === 2 ? 'vale' : null),
    minutes: Math.round(r.minutes * 100) / 100,
    winAlliance: r.winAlliance,
    leader: r.leader,
    sides: r.sides.map((s, t) => ({ faction: s.faction, difficulty: s.difficulty, alliance: s.alliance, won: s.won, bot: spec.bots?.[t] ?? null, ...(spec.aiFrom?.[t] ? { ai: spec.aiFrom[t] } : {}), ...(spec.flatIncome ? { flat: true } : {}) })),
    ...(spec.flatIncome ? { flatIncome: true } : {}),
    ...extra,
    record: r.record,
  };
}

export function readLines(file) {
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .filter((l) => l.record);
}

/** The repro URL for a game: the very game, watched (docs/AI.md "How to verify"). */
export function repro(line) {
  const [a, b] = line.sides;
  return `/?play=1&f=${a.faction}&e=${b.faction}&d=${b.difficulty ?? 'normal'}&spectate=1${line.map ? `&map=${line.map}` : ''}&seed=${line.seed}`;
}

// ------------------------------------------------------------------ statistics

export const sum = (xs) => xs.reduce((a, b) => a + b, 0);
export const mean = (xs) => (xs.length ? sum(xs) / xs.length : null);
export function pct(xs, p) {
  const s = xs.filter((x) => x !== null && x !== undefined && Number.isFinite(x)).sort((a, b) => a - b);
  if (!s.length) return null;
  const i = (s.length - 1) * p;
  const lo = Math.floor(i);
  return s[lo] + (s[Math.min(s.length - 1, lo + 1)] - s[lo]) * (i - lo);
}
export const median = (xs) => pct(xs, 0.5);

const LOG_FACT = [0];
const lnC = (n, k) => {
  for (let i = LOG_FACT.length; i <= n; i++) LOG_FACT[i] = LOG_FACT[i - 1] + Math.log(i);
  return k < 0 || k > n ? -Infinity : LOG_FACT[n] - LOG_FACT[k] - LOG_FACT[n - k];
};
/** One-sided Fisher's exact test: the chance of `a` or more of `n` past the line when main had `b` of `nb`, if both share one rate. */
export function fisherOver(a, n, b, nb) {
  const N = n + nb,
    K = a + b;
  let p = 0;
  for (let x = a; x <= Math.min(n, K); x++) p += Math.exp(lnC(K, x) + lnC(N - K, n - x) - lnC(N, n));
  return Math.min(1, p);
}
export function cv(xs) {
  const s = xs.filter((x) => x !== null && x !== undefined);
  if (s.length < 2) return null;
  const m = mean(s);
  if (!m) return null;
  return Math.sqrt(sum(s.map((x) => (x - m) * (x - m))) / (s.length - 1)) / m;
}
export const r2 = (x) => (x === null || x === undefined || !Number.isFinite(x) ? null : Math.round(x * 100) / 100);
/** Shannon entropy in bits of counts. */
export function entropy(counts) {
  const n = sum(counts);
  return n ? -sum(counts.filter(Boolean).map((c) => (c / n) * Math.log2(c / n))) : 0;
}
/** Wilson score interval (95%) for k of n. */
export function wilson(k, n, z = 1.96) {
  if (!n) return [0, 1];
  const p = k / n,
    d = 1 + (z * z) / n,
    c = p + (z * z) / (2 * n),
    w = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [(c - w) / d, (c + w) / d];
}

// ------------------------------------------------------------------ clustering

/** Edit distance between two token lists. */
export function levenshtein(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}
const l1 = (a, b) => {
  let d = 0;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) d += Math.abs((a[k] ?? 0) - (b[k] ?? 0));
  return d;
};
/**
 * Leader clustering: each item joins the first cluster whose leader is within `max`, else leads a new one. Order
 * matters a little; items are taken most-common-first so the leaders are the typical ones. Returns cluster sizes,
 * largest first, and each cluster's leader.
 */
export function clusters(items, dist, max) {
  const key = (x) => JSON.stringify(x);
  const freq = new Map();
  for (const x of items) freq.set(key(x), (freq.get(key(x)) ?? 0) + 1);
  const order = [...items].sort((a, b) => freq.get(key(b)) - freq.get(key(a)));
  const out = [];
  for (const x of order) {
    const c = out.find((c) => dist(c.leader, x) <= max);
    if (c) c.n++;
    else out.push({ leader: x, n: 1 });
  }
  return out.sort((a, b) => b.n - a.n);
}
export const openingClusters = (openings) => clusters(openings, levenshtein, TH.variety.openingCluster);
export const mixClusters = (mixes) => clusters(mixes, l1, TH.variety.mixCluster);

// ------------------------------------------------------------------ the arc of one game

/**
 * The strength curve per alliance (army plus economy worth, every 10 s), and from it: lead changes with hysteresis
 * (a lead counts once over `lead` for `leadHoldSeconds`), the winner's largest deficit overcome, a comeback (the
 * winner trailed by `comebackDeficit`, held as long), and when the game was decided (the winner ahead by `lead` from
 * then to the end). Two-sided games only (null otherwise). The winner is the alliance that won, else the one ahead
 * on worth at the time limit.
 */
export function arc(line) {
  const alliances = [...new Set(line.sides.map((s) => s.alliance))];
  if (alliances.length !== 2) return null;
  const [A, B] = alliances;
  const n = Math.min(...line.record.sides.map((s) => s.army.length));
  if (!n) return null;
  const total = (al, i) => sum(line.sides.map((s, t) => (s.alliance === al ? line.record.sides[t].army[i] + line.record.sides[t].econ[i] : 0)));
  const lead = [];
  for (let i = 0; i < n; i++) {
    const a = total(A, i),
      b = total(B, i);
    lead.push((a - b) / Math.max(1, a, b));
  }
  const hold = Math.max(1, Math.round(TH.arc.leadHoldSeconds / SAMPLE));
  let leader = null,
    run = 0,
    runSide = null,
    changes = 0;
  for (const x of lead) {
    const side = x > TH.arc.lead ? A : x < -TH.arc.lead ? B : null;
    if (side !== null && side === runSide) run++;
    else {
      runSide = side;
      run = side === null ? 0 : 1;
    }
    if (side !== null && run >= hold && side !== leader) {
      if (leader !== null) changes++;
      leader = side;
    }
  }
  const winner = line.winAlliance ?? line.leader ?? null;
  let deficit = 0,
    comeback = false,
    decidedAt = null;
  if (winner !== null) {
    const sign = winner === A ? 1 : -1;
    // deficit: how far under the loser the winner stood, as a share of the loser's strength
    let held = 0;
    for (const x of lead) {
      const w = sign * x;
      const d = w < 0 ? -w : 0;
      deficit = Math.max(deficit, d);
      held = d >= TH.arc.comebackDeficit ? held + 1 : 0;
      if (held >= hold) comeback = true;
    }
    for (let i = n - 1; i >= 0; i--) {
      if (sign * lead[i] > TH.arc.lead) decidedAt = ((i + 1) * SAMPLE) / 60;
      else break;
    }
  }
  return { changes, deficit: r2(deficit), comeback, decidedAt: decidedAt === null ? null : r2(decidedAt), winner };
}

// ------------------------------------------------------------------ one side's counters, as rates

/** The dumb counters of one side-game as comparable rates (higher is worse for every one but scout reach). */
export function rates(line, t) {
  const s = line.record.sides[t];
  const d = s.dumb;
  const per100 = (x) => (d.soldierMin > 5 ? r2((x / d.soldierMin) * 100) : null);
  const perHour = (x) => (line.minutes > 1 ? r2((x / line.minutes) * 60) : null);
  return {
    stuck: per100(d.stuck),
    oscillation: per100(d.oscillation),
    retreatLoops: perHour(d.retreatLoops),
    threatIgnored: perHour(d.threatIgnored),
    wrongTarget: perHour(d.wrongTarget),
    overkill: d.kills >= 10 ? r2(d.overkillShots / d.kills) : null,
    badFights: d.fights >= 3 ? r2(d.badFights / d.fights) : null,
    pushNoFight: d.pushes >= 2 ? r2(d.pushNoFight / d.pushes) : null,
    pushSpread: d.pushSpread.length ? median(d.pushSpread) : null,
    // (lower is worse: the report and the gate turn it over)
    scoutMiss: r2(1 - d.scout10),
  };
}
export const DUMB = ['stuck', 'oscillation', 'retreatLoops', 'threatIgnored', 'wrongTarget', 'overkill', 'badFights', 'pushNoFight', 'pushSpread', 'scoutMiss'];

/** The AI sides of a line (not scripted seats). */
export const aiSides = (line) => line.sides.map((s, t) => (s.bot ? -1 : t)).filter((t) => t >= 0);

// ------------------------------------------------------------------ the summary and its flags

/**
 * Summarise records by people (variety, dumb counters, plausibility), matchup and map (arc, length). `base` is a
 * summary of main's records: with it, a dumb counter is flagged when too many side-games pass main's 95th percentile.
 */
export function summarise(lines, base = null) {
  const out = { games: lines.length, thresholds: TH.version, peoples: {}, matchups: {}, maps: {}, flags: [] };
  const flag = (where, kind, what, seeds = []) => out.flags.push({ where, kind, what, ...(seeds.length ? { seeds: [...new Set(seeds)].slice(0, 8) } : {}) });
  // per people: every AI side-game it played
  const by = new Map();
  for (const l of lines)
    for (const t of aiSides(l)) {
      const f = l.sides[t].faction;
      (by.get(f) ?? by.set(f, []).get(f)).push({ l, t });
    }
  for (const [f, games] of [...by].sort()) {
    const op = openingClusters(games.map(({ l, t }) => l.record.sides[t].opening));
    const modal = op[0].n / games.length;
    const ent = entropy(op.map((c) => c.n));
    const mixes = games.map(({ l, t }) => l.record.sides[t].mix[1]).filter(Boolean);
    const attacks = games.map(({ l, t }) => l.record.sides[t].times.attack).filter((x) => x !== null);
    const attackCv = cv(attacks);
    const r = games.map(({ l, t }) => ({ l, t, x: rates(l, t) }));
    const dumb = {};
    for (const k of DUMB) {
      const xs = r.map((g) => g.x[k]).filter((x) => x !== null);
      dumb[k] = { n: xs.length, p50: r2(median(xs)), p95: r2(pct(xs, 0.95)), max: r2(pct(xs, 1)) };
    }
    const time = (k) => r2(median(games.map(({ l, t }) => l.record.sides[t].times[k]).filter((x) => x !== null)));
    const p = {
      sideGames: games.length,
      openings: { clusters: op.length, modalShare: r2(modal), entropy: r2(ent), modal: op[0].leader.join(' ') },
      mixClusters: mixClusters(mixes).length,
      firstAttack: { median: r2(median(attacks)), cv: r2(attackCv), n: attacks.length },
      times: { scout: time('scout'), expand: time('expand'), attack: time('attack'), tier2: r2(median(games.map(({ l, t }) => l.record.sides[t].times.tiers[0]).filter((x) => x !== undefined))) },
      dumb,
      plausibility: {
        commandsMax5s: Math.max(...games.map(({ l, t }) => l.record.sides[t].plaus.commandsMax5s)),
        commandsPerMin: r2(median(games.map(({ l, t }) => l.record.sides[t].plaus.commands / Math.max(1, l.minutes)))),
        reactionP50: r2(median(games.flatMap(({ l, t }) => l.record.sides[t].plaus.reactions))),
        reactionMin: r2(pct(games.flatMap(({ l, t }) => l.record.sides[t].plaus.reactions), 0)),
      },
      stuckMax: Math.max(...games.map(({ l, t }) => l.record.sides[t].dumb.stuckMax)),
    };
    const heard = said(games);
    if (heard) p.said = heard;
    out.peoples[f] = p;
    const seedsOf = (pred) => games.filter(pred).map(({ l }) => l.seed);
    if (games.length >= 6) {
      if (modal > TH.variety.modalOpeningMax) flag(f, 'modalOpening', `modal opening in ${Math.round(modal * 100)}% of ${games.length} games (over ${TH.variety.modalOpeningMax * 100}%): ${p.openings.modal}`);
      if (ent < TH.variety.openingEntropyMin) flag(f, 'openingEntropy', `opening entropy ${r2(ent)} bits (under ${TH.variety.openingEntropyMin})`);
      if (attackCv !== null && attacks.length >= 6 && attackCv < TH.variety.attackCvMin) flag(f, 'attackCv', `first-attack time CV ${r2(attackCv)} (under ${TH.variety.attackCvMin}): every game attacks at about minute ${r2(median(attacks))}`);
    }
    if (p.stuckMax > TH.dumb.stuckMaxSeconds) flag(f, 'stuckMax', `a unit stuck ${p.stuckMax} s (over ${TH.dumb.stuckMaxSeconds})`, seedsOf(({ l, t }) => l.record.sides[t].dumb.stuckMax > TH.dumb.stuckMaxSeconds));
    if (p.plausibility.commandsMax5s > TH.plausibility.commandsMax5s) flag(f, 'commands5s', `${p.plausibility.commandsMax5s} orders in 5 s (over ${TH.plausibility.commandsMax5s})`, seedsOf(({ l, t }) => l.record.sides[t].plaus.commandsMax5s > TH.plausibility.commandsMax5s));
    if (p.plausibility.reactionMin !== null && p.plausibility.reactionMin < TH.plausibility.reactionMinSeconds) flag(f, 'reaction', `answered a threat ${p.plausibility.reactionMin} s after first seeing it (under ${TH.plausibility.reactionMinSeconds})`, seedsOf(({ l, t }) => l.record.sides[t].plaus.reactions.some((x) => x < TH.plausibility.reactionMinSeconds)));
    // against main: more side-games past main's 95th percentile than main's own, by Fisher's exact test. Every people ×
    // counter is a test (60), so each is held to familyAlpha / tests: a flat share flagged by chance in most runs.
    const bp = base?.peoples?.[f];
    if (bp && games.length >= TH.dumb.minSideGames)
      for (const k of DUMB) {
        const bk = bp.dumb?.[k];
        if (bk?.p95 === null || bk?.p95 === undefined || !bk.n) continue;
        const xs = r.filter((g) => g.x[k] !== null);
        const over = xs.filter((g) => g.x[k] > bk.p95);
        if (xs.length < TH.dumb.minSideGames) continue;
        const mainOver = bk.n - 1 - Math.floor((bk.n - 1) * 0.95);
        const p = fisherOver(over.length, xs.length, mainOver, bk.n);
        const tests = Object.keys(base.peoples).length * DUMB.length;
        if (p < TH.dumb.familyAlpha / tests) flag(f, `dumb:${k}`, `${k}: ${over.length} of ${xs.length} side-games past main's 95th percentile ${bk.p95} (main ${mainOver} of ${bk.n}; p ${p.toExponential(1)}, under ${TH.dumb.familyAlpha} / ${tests} tests)`, over.map((g) => g.l.seed));
      }
  }
  // per matchup and per map: the arc and the length
  const group = (keyOf) => {
    const m = new Map();
    for (const l of lines) {
      const k = keyOf(l);
      if (k) (m.get(k) ?? m.set(k, []).get(k)).push(l);
    }
    return m;
  };
  const arcOf = (ls) => {
    const arcs = ls.map(arc).filter(Boolean);
    const decided = ls.filter((l) => l.winAlliance !== null).map((l) => l.minutes / TEMPO);
    return {
      games: ls.length,
      leadChangeRate: r2(mean(arcs.map((a) => a.changes))),
      noLeadChange: r2(arcs.filter((a) => a.changes === 0).length / Math.max(1, arcs.length)),
      comebacks: r2(arcs.filter((a) => a.comeback).length / Math.max(1, arcs.filter((a) => a.winner !== null).length)),
      deficitP90: r2(pct(arcs.map((a) => a.deficit), 0.9)),
      decidedAt: r2(median(arcs.map((a) => a.decidedAt).filter((x) => x !== null))),
      medianReal: r2(median(decided)),
      timeouts: ls.filter((l) => l.winAlliance === null).length,
    };
  };
  const duel = (l) => l.sides.length === 2 && aiSides(l).length === 2;
  for (const [k, ls] of group((l) => (duel(l) ? l.sides.map((s) => s.faction).sort().join('-') : null))) out.matchups[k] = arcOf(ls);
  for (const [k, ls] of group((l) => (duel(l) ? l.map : null))) {
    const a = (out.maps[k] = arcOf(ls));
    if (ls.length < 10) continue;
    if (a.noLeadChange > TH.arc.noLeadChangeMax) flag(k, 'noLeadChange', `${Math.round(a.noLeadChange * 100)}% of games never changed leader (over ${TH.arc.noLeadChangeMax * 100}%)`);
    if (a.comebacks < TH.arc.comebackMin || a.comebacks > TH.arc.comebackMax) flag(k, 'comebacks', `comebacks in ${Math.round(a.comebacks * 100)}% of decided games (outside ${TH.arc.comebackMin * 100}–${TH.arc.comebackMax * 100}%)`);
    if (a.medianReal === null || a.medianReal < TH.arc.lengthRealMin || a.medianReal > TH.arc.lengthRealMax) flag(k, 'length', `median length ${a.medianReal ?? '-'} real minutes (outside ${TH.arc.lengthRealMin}–${TH.arc.lengthRealMax}; ${a.timeouts} of ${a.games} at the time limit)`);
  }
  return out;
}

/**
 * What a people's AI said of itself (its trace hook, `said` on each side's record) over its side-games, or null on a build
 * without the hook: push outcomes by its reason, retreat odds, and how often its read of the foe (`recognised`) named a
 * strategy the foe really drew (an AI foe's `strategy.draw` is the truth).
 */
function said(games) {
  const heard = games.filter(({ l, t }) => l.record.sides[t].said);
  if (!heard.length) return null;
  const pushEnd = {};
  let right = 0,
    reads = 0;
  for (const { l, t } of heard) {
    const s = l.record.sides[t].said;
    for (const [k, n] of Object.entries(s.pushEnd)) pushEnd[k] = (pushEnd[k] ?? 0) + n;
    const foes = l.sides.map((_, i) => i).filter((i) => l.sides[i].alliance !== l.sides[t].alliance);
    const truth = new Set(foes.flatMap((i) => l.record.sides[i].said?.draws ?? []));
    if (!truth.size) continue;
    for (const g of s.recognised) {
      reads++;
      if (truth.has(g)) right++;
    }
  }
  const odds = heard.flatMap(({ l, t }) => l.record.sides[t].said.retreatOdds);
  return { sideGames: heard.length, pushEnd, retreatOdds: { n: odds.length, p50: r2(median(odds)), p10: r2(pct(odds, 0.1)) }, recognition: reads ? { reads, right: r2(right / reads) } : null };
}

/** A compact text rendering of a summary. */
export function render(s) {
  const L = [];
  L.push(`${s.games} games · thresholds v${s.thresholds}`);
  L.push('');
  L.push('people  games  open: clusters modal entropy  mixes  1st-attack med/cv  scout/expand/tier2  stuck osc retreat ignored wrongT overkill badFight noFight spread scoutMiss (p50|p95)  cmd/5s react p50/min');
  for (const [f, p] of Object.entries(s.peoples)) {
    const d = (k) => `${p.dumb[k].p50 ?? '-'}|${p.dumb[k].p95 ?? '-'}`;
    L.push(
      `${f.padEnd(6)} ${String(p.sideGames).padStart(5)}  ${String(p.openings.clusters).padStart(8)} ${String(p.openings.modalShare).padStart(5)} ${String(p.openings.entropy).padStart(7)}  ${String(p.mixClusters).padStart(5)}  ${`${p.firstAttack.median ?? '-'}/${p.firstAttack.cv ?? '-'}`.padStart(17)}  ${`${p.times.scout ?? '-'}/${p.times.expand ?? '-'}/${p.times.tier2 ?? '-'}`.padStart(18)}  ${DUMB.map(d).join(' ')}  ${p.plausibility.commandsMax5s} ${p.plausibility.reactionP50 ?? '-'}/${p.plausibility.reactionMin ?? '-'}`,
    );
  }
  for (const [f, p] of Object.entries(s.peoples))
    if (p.said) L.push(`${f.padEnd(6)} says: pushes ended ${Object.entries(p.said.pushEnd).map(([k, n]) => `${k} ${n}`).join(', ') || '-'} · retreats at odds p50 ${p.said.retreatOdds.p50 ?? '-'} (n ${p.said.retreatOdds.n}) · read the foe right ${p.said.recognition ? `${Math.round(p.said.recognition.right * 100)}% of ${p.said.recognition.reads}` : '-'}`);
  const arcs = (title, m) => {
    L.push('');
    L.push(`${title.padEnd(12)} games  leadChg/game  noLeadChg  comebacks  deficit p90  decided@  median real min  timeouts`);
    for (const [k, a] of Object.entries(m)) L.push(`${k.padEnd(12)} ${String(a.games).padStart(5)}  ${String(a.leadChangeRate).padStart(12)}  ${String(a.noLeadChange).padStart(9)}  ${String(a.comebacks).padStart(9)}  ${String(a.deficitP90).padStart(11)}  ${String(a.decidedAt ?? '-').padStart(8)}  ${String(a.medianReal ?? '-').padStart(15)}  ${a.timeouts}`);
  };
  arcs('matchup', s.matchups);
  arcs('map', s.maps);
  L.push('');
  L.push(s.flags.length ? `FLAGS (${s.flags.length}):` : 'no flags');
  for (const f of s.flags) L.push(`  ${f.where}: ${f.what}${f.seeds ? ` · seeds ${f.seeds.join(', ')}` : ''}`);
  return L.join('\n');
}

// ------------------------------------------------------------------ the human-review queue

/**
 * Games worth a person's eyes, `n` in all: the top anomalies (dumb counters past their people's 95th percentile in
 * these games, a unit stuck 30 s, too many orders in 5 s, an inhumanly quick answer), the shortest and the longest
 * decided games, the biggest comebacks, and one at random (the day picks it, so a week's queue is stable). Each with
 * the URL that plays the very game.
 */
export function reviewQueue(lines, n = 12) {
  const p95 = new Map();
  for (const l of lines)
    for (const t of aiSides(l)) {
      const f = l.sides[t].faction;
      const x = rates(l, t);
      const m = p95.get(f) ?? p95.set(f, {}).get(f);
      for (const k of DUMB) if (x[k] !== null) (m[k] ??= []).push(x[k]);
    }
  for (const m of p95.values()) for (const k of Object.keys(m)) m[k] = pct(m[k], 0.95);
  const score = (l) => {
    let s = 0;
    const why = [];
    for (const t of aiSides(l)) {
      const x = rates(l, t),
        m = p95.get(l.sides[t].faction),
        rec = l.record.sides[t];
      for (const k of DUMB)
        if (x[k] !== null && m[k] !== null && x[k] > m[k] && m[k] > 0) {
          s++;
          why.push(k);
        }
      if (rec.dumb.stuckMax > TH.dumb.stuckMaxSeconds) (s += 2), why.push(`stuck ${rec.dumb.stuckMax}s`);
      if (rec.plaus.commandsMax5s > TH.plausibility.commandsMax5s) (s += 2), why.push(`${rec.plaus.commandsMax5s} orders/5s`);
      if (rec.plaus.reactions.some((r) => r < TH.plausibility.reactionMinSeconds)) (s += 2), why.push('instant answer');
    }
    return { s, why };
  };
  const urlOf = (l) => l.watch ?? repro(l);
  const out = [];
  const take = (l, why) => {
    if (l && !out.some((o) => o.line === l)) out.push({ line: l, why, url: urlOf(l) });
  };
  const scored = lines.map((l) => ({ l, ...score(l) })).sort((a, b) => b.s - a.s);
  for (const x of scored.slice(0, Math.max(1, n - 6))) if (x.s > 0) take(x.l, `anomaly ${x.s}: ${[...new Set(x.why)].slice(0, 3).join(', ')}`);
  const decided = lines.filter((l) => l.winAlliance !== null).sort((a, b) => a.minutes - b.minutes);
  take(decided[0], 'shortest');
  take(decided[decided.length - 1], 'longest');
  const comebacks = lines.map((l) => ({ l, a: arc(l) })).filter((x) => x.a?.winner !== null && x.a?.winner !== undefined).sort((a, b) => b.a.deficit - a.a.deficit);
  for (const x of comebacks.slice(0, 2)) take(x.l, `comeback from -${Math.round(x.a.deficit * 100)}%`);
  const day = Math.floor(Date.now() / 86400000);
  take(lines[(day * 2654435761) % Math.max(1, lines.length)], 'random');
  return out.slice(0, n);
}
