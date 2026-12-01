/**
 * Balance simulator: `/?sim=20` runs that many AI-vs-AI games back to back without drawing,
 * alternating which faction holds which start, then reports win rates, game length and what
 * each faction built. Options: `d=easy|normal|hard`, `max=<minutes>` (default 60),
 * `fa=<faction>,<faction>` for the matchup (default `crown,horn`; also `wild`).
 * `seed0=<n>` gives game i the seed n + i, so a before/after runs the very same games (without it
 * each game gets a fresh seed, still recorded); `first=<i>` starts at game i, so a script can hand
 * one game to each of several pages (tools/balance.mjs). Games step at `Game.STEP` (1/60 s, as
 * lockstep play does), and each side's result says when its last seat of power fell and when it
 * was defeated. Each game's seed also draws its map layout; `layout=<n>` puts every game on layout n
 * instead (0 is the classic hand-placed map).
 * The raw results are also left on `window.simResults` for scripting.
 */
import { Game } from './core/Game';
import { mapById } from './world/maps';
import { ALL_FACTIONS, FACTIONS, UNIT_NAMES, isSeat, type Faction } from './core/defs';
import type { GameOptions } from './core/Game';
import { IdleSampler, type IdleReport } from './simIdle';

interface SideResult {
  faction: Faction;
  difficulty: string;
  won: boolean;
  stats: Record<string, number>;
  trained: Record<string, number>;
  tier: number;
  /** Game minutes when this side last stood without a seat of power (hall, keep, castle); null if it never fell. */
  seatFell: number | null;
  /** Game minutes when this side was defeated; null if it never was. */
  defeated: number | null;
  /** The idle report (`idle=1`): see src/simIdle.ts. */
  idle?: IdleReport;
}
interface GameResult {
  index: number;
  seed: number;
  minutes: number;
  winner: Faction | null;
  sides: [SideResult, SideResult];
}

let FACS: Faction[] = ['crown', 'horn'];

export async function runSim(app: HTMLElement, params: URLSearchParams) {
  const n = Math.max(1, Math.min(200, Number(params.get('sim')) || 10));
  const diff = (params.get('d') ?? 'normal') as GameOptions['difficulty'];
  const maxMin = Math.max(5, Number(params.get('max')) || 60);
  // optional: pit a second difficulty against the first (sides and factions both alternate)
  const vs = params.get('vs') as GameOptions['difficulty'] | null;
  const seed0 = params.has('seed0') ? Number(params.get('seed0')) : null;
  const first = Math.max(0, Number(params.get('first')) || 0);
  const layout = params.has('layout') ? Number(params.get('layout')) : undefined;
  const map = mapById(params.get('map') ?? undefined)?.id;
  const idle = params.has('idle');
  const fa = (params.get('fa') ?? 'crown,horn').split(',').filter((f): f is Faction => ALL_FACTIONS.includes(f as Faction));
  FACS = fa.length === 2 && fa[0] !== fa[1] ? fa : ['crown', 'horn'];
  document.title = `Crown — balance sim (${n} games)`;
  app.innerHTML = `<div class="sim"><h1>Balance sim</h1><p class="sim-sub">${n} AI-vs-AI games · ${vs ? `${diff} vs ${vs}` : diff} · up to ${maxMin} min each · sides alternate</p><div class="sim-progress"></div><div class="sim-report"></div></div>`;
  const progress = app.querySelector<HTMLElement>('.sim-progress')!;
  const report = app.querySelector<HTMLElement>('.sim-report')!;
  // games render into a hidden host; nothing is drawn while they simulate
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;width:320px;height:200px;left:-10000px;top:0;overflow:hidden';
  document.body.appendChild(host);

  const results: GameResult[] = [];
  (window as unknown as { simResults: GameResult[] }).simResults = results;
  /** Play game i (its seed, sides and difficulties follow from i alone) and return its result. */
  const playOne = async (i: number): Promise<GameResult> => {
    const f0 = FACS[i % 2],
      f1 = FACS[(i + 1) % 2];
    const swap = vs ? Math.floor(i / 2) % 2 === 1 : false;
    const d0 = vs ? (swap ? vs : diff) : diff,
      d1 = vs ? (swap ? diff : vs) : diff;
    const game = new Game(host, { faction: f0, enemyFaction: f1, difficulty: d1, difficulty0: d0, spectate: true, headless: true, seed: seed0 === null ? undefined : (seed0 + i) >>> 0, layout, map });
    const trained: [Record<string, number>, Record<string, number>] = [{}, {}];
    game.onUnitTrained = (t, k) => (trained[t][k] = (trained[t][k] ?? 0) + 1);
    const seatFell: (number | null)[] = game.players.map(() => null);
    const defeated: (number | null)[] = game.players.map(() => null);
    const frames = Math.round((maxMin * 60) / Game.STEP);
    const sampler = idle ? new IdleSampler(game) : null;
    while (game.frameNo < frames && !game.players.some((p) => p.defeated)) {
      // 30 s of game time per slice, watching for each side's fall every second
      for (let k = 0; k < 30 / Game.STEP && game.frameNo < frames; k++) {
        game.step();
        sampler?.tick();
        const over = game.players.some((p) => p.defeated);
        if (game.frameNo % 60 && !over) continue;
        game.players.forEach((p, t) => {
          if (seatFell[t] === null && !p.buildings.some((b) => !b.dead && isSeat(b.key))) seatFell[t] = game.time / 60;
          if (defeated[t] === null && p.defeated) defeated[t] = game.time / 60;
        });
        if (over) break;
      }
      progress.textContent = `Game ${i + 1}/${first + n}: ${FACTIONS[f0].short} vs ${FACTIONS[f1].short} · ${Math.floor(game.time / 60)}:${String(Math.floor(game.time % 60)).padStart(2, '0')}`;
      await new Promise((r) => setTimeout(r, 0));
    }
    const loser = game.players.find((p) => p.defeated);
    const winner = loser ? game.players.find((p) => p !== loser)! : null;
    game.players.forEach((p, t) => {
      if (defeated[t] === null && p.defeated) defeated[t] = game.time / 60;
    });
    const result: GameResult = {
      index: i,
      seed: game.seed,
      minutes: game.time / 60,
      winner: winner ? winner.faction : null,
      sides: game.players.map((p, t) => ({ faction: p.faction, difficulty: t === 0 ? d0 : d1, won: p === winner, stats: { ...p.stats } as unknown as Record<string, number>, trained: trained[p.team as 0 | 1], tier: p.tier(), seatFell: seatFell[t], defeated: defeated[t], idle: sampler?.report(t) })) as [SideResult, SideResult],
    };
    game.dispose();
    return result;
  };
  // a script can keep the page and ask for more games: `await simPlay(i)` (tools/balance.mjs does)
  (window as unknown as { simPlay: (i: number) => Promise<GameResult> }).simPlay = async (i) => {
    const r = await playOne(i);
    results.push(r);
    report.innerHTML = renderReport(results, results.length);
    return r;
  };
  for (let i = first; i < first + n; i++) {
    results.push(await playOne(i));
    report.innerHTML = renderReport(results, n);
  }
  progress.textContent = `Done: ${n} games.`;
  console.log('simResults', JSON.stringify(results));
}

function renderReport(rs: GameResult[], n: number): string {
  const by = (f: Faction) => rs.flatMap((r) => r.sides.filter((s) => s.faction === f));
  const wins = (f: Faction) => rs.filter((r) => r.winner === f).length;
  const draws = rs.filter((r) => !r.winner).length;
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const fmt = (x: number) => (x >= 1000 ? Math.round(x).toLocaleString() : x.toFixed(x < 10 ? 1 : 0));
  const statKeys = ['unitsTrained', 'unitsLost', 'kills', 'buildingsBuilt', 'buildingsLost', 'gold', 'oil'];
  const statLabel: Record<string, string> = { unitsTrained: 'Units trained', unitsLost: 'Units lost', kills: 'Kills', buildingsBuilt: 'Buildings raised', buildingsLost: 'Buildings lost', gold: 'Gold earned', oil: 'Aether drawn' };
  const rows = statKeys.map((k) => `<tr><td>${statLabel[k]}</td>${FACS.map((f) => `<td>${fmt(avg(by(f).map((s) => s.stats[k] ?? 0)))}</td>`).join('')}</tr>`).join('');
  const mix = (f: Faction) => {
    const tot: Record<string, number> = {};
    for (const s of by(f)) for (const [k, v] of Object.entries(s.trained)) tot[k] = (tot[k] ?? 0) + v;
    const games = Math.max(1, by(f).length);
    return Object.entries(tot)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `<li>${UNIT_NAMES[f][k as keyof (typeof UNIT_NAMES)['crown']] ?? k}<b>${(v / games).toFixed(1)}</b></li>`)
      .join('');
  };
  const decided = rs.length - draws;
  const pct = (w: number) => (decided ? Math.round((w / decided) * 100) : 0);
  const games = rs
    .map((r) => `<tr><td>${r.index + 1}</td><td>${FACTIONS[r.sides[0].faction].short} vs ${FACTIONS[r.sides[1].faction].short}</td><td>${r.winner ? FACTIONS[r.winner].short : 'Time limit'}</td><td>${r.minutes.toFixed(1)}</td></tr>`)
    .join('');
  return `
    <h2>Results (${rs.length}/${n})</h2>
    <table class="sim-wins"><tr><th></th>${FACS.map((f) => `<th>${FACTIONS[f].name}</th>`).join('')}<th>Time limit</th></tr>
      <tr><td>Wins</td>${FACS.map((f) => `<td>${wins(f)} <small>(${pct(wins(f))}%)</small></td>`).join('')}<td>${draws}</td></tr>
      ${(() => {
        const ds = [...new Set(rs.flatMap((r) => r.sides.map((x) => x.difficulty)))];
        if (ds.length < 2) return '';
        return `<tr><td>Wins by difficulty</td><td colspan="3">${ds.map((d) => `${d}: ${rs.filter((r) => r.sides.some((x) => x.won && x.difficulty === d)).length}`).join(' · ')}</td></tr>`;
      })()}
      <tr><td>Avg game length</td><td colspan="3">${avg(rs.filter((r) => r.winner).map((r) => r.minutes)).toFixed(1)} min (decided games)</td></tr></table>
    <h2>Average per game</h2>
    <table class="sim-stats"><tr><th></th>${FACS.map((f) => `<th>${FACTIONS[f].name}</th>`).join('')}</tr>${rows}</table>
    <h2>Units trained per game</h2>
    <div class="sim-mix">${FACS.map((f) => `<div><h3>${FACTIONS[f].name}</h3><ul>${mix(f)}</ul></div>`).join('')}</div>
    <h2>Games</h2>
    <table class="sim-games"><tr><th>#</th><th>Start 1 vs start 2</th><th>Winner</th><th>Minutes</th></tr>${games}</table>`;
}
