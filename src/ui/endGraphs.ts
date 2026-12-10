/**
 * The end screen's parts, as WC2's and SC2's summaries have them: the winner's banner over the verdict,
 * the match's key moments, and tabs of the tally table and a line graph per series of the match's
 * Timeline (src/core/Timeline.ts), one line per side in its team colour. Hovering reads off every
 * side's value at that moment. Lines and rules are canvas; every word and number is HTML over it, so
 * the type is the HUD's (Alegreya Sans, lining numerals).
 */
import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import { buildingName, type Faction } from '../core/defs';
import { SERIES, type Series } from '../core/Timeline';
import { TEAM_CSS } from '../pixel/palette';
import { banner, toCanvas } from './heraldry';
import { sideShort } from './sideName';

const banners = new Map<string, string>();
/** A people's banner in its seat's colour (a red-seated Empire's banner is red, as its name under it is). */
const bannerUrl = (f: Faction, team: number) => banners.get(f + team) ?? banners.set(f + team, toCanvas(banner(f, team)).toDataURL()).get(f + team)!;

/** The verdict between banners: the winner's people raised on the left, the fallen lowered on the right. */
export function endHeroHtml(g: Game, verdict: string) {
  const won = g.players.filter((p) => !p.defeated);
  const lost = g.players.filter((p) => p.defeated);
  const ban = (p: Player, cls: string) => `<figure class="end-ban ${cls}" style="--c:${TEAM_CSS[p.team]}"><img src="${bannerUrl(p.faction, p.team)}" alt=""/><figcaption>${sideShort(g, p)}</figcaption></figure>`;
  return `<div class="end-hero">${won.length && won.length <= 2 ? `<div class="end-bans">${won.map((p) => ban(p, 'raised')).join('')}</div>` : ''}<div class="end-verdict">${verdict}</div>${lost.length && lost.length <= 2 ? `<div class="end-bans">${lost.map((p) => ban(p, 'fallen')).join('')}</div>` : ''}</div>`;
}

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/**
 * The match's turning points: what the rules recorded as it happened (src/core/Chronicle.ts: first blood, villages,
 * seats raised, grown and razed, sides beaten) and what the timeline shows (the lead in arms changing hands, each
 * side's army and income at their height), and the end. At most ten, the weightiest, in time order.
 */
export function keyMomentsHtml(g: Game) {
  g.timeline.finish();
  const t = g.timeline.t;
  const v = g.timeline.v;
  const who = (p: Player) => `<b style="color:${TEAM_CSS[p.team]}">${sideShort(g, p)}</b>`;
  // rank: 0 always told, then the lower first when there are too many
  const out: { at: number; line: string; rank: number }[] = [];
  const sides = g.players;
  const row = (s: Series, p: Player) => v[s][p.team] ?? [];
  const firstVillage = new Set<number>();
  const firstSeat = new Set<number>();
  for (const m of g.chronicle.moments) {
    const p = sides[m.side];
    const from = m.from !== undefined ? sides[m.from] : null;
    const at = m.t;
    if (m.k === 'blood') out.push({ at, line: `First blood: ${who(p)}${from ? ` over ${who(from)}` : ''}`, rank: 0 });
    else if (m.k === 'village' && from) out.push({ at, line: `${who(p)} takes a village from ${who(from)}`, rank: 3 });
    else if (m.k === 'village' && !firstVillage.has(m.side)) {
      firstVillage.add(m.side);
      out.push({ at, line: `${who(p)} takes its first village`, rank: 2 });
    } else if (m.k === 'seat' && m.key) {
      out.push({ at, line: `${who(p)} raises a new ${buildingName(p.faction, m.key)}`, rank: firstSeat.has(m.side) ? 4 : 2 });
      firstSeat.add(m.side);
    } else if (m.k === 'grown' && m.key) out.push({ at, line: `${who(p)} raises its ${buildingName(p.faction, m.key)}`, rank: 1 });
    else if (m.k === 'razed' && m.key && from) out.push({ at, line: `${who(p)} razes the ${buildingName(from.faction, m.key)} of ${who(from)}`, rank: 1 });
    else if (m.k === 'out' && sides.length > 2) out.push({ at, line: `${who(p)} ${p.surrendered ? 'yields' : 'is broken'}`, rank: 0 });
  }
  // the lead in arms changing hands (the latest two), once there are armies to speak of
  let lead: Player | null = null;
  const leads: typeof out = [];
  t.forEach((at, j) => {
    let best = sides[0],
      top = 0;
    for (const p of sides) {
      const x = row('army', p)[j] ?? 0;
      if (x > top) {
        top = x;
        best = p;
      }
    }
    if (top >= 400 && best !== lead) {
      if (lead) leads.push({ at, line: `The lead in arms passes to ${who(best)}`, rank: 3 });
      lead = best;
    }
  });
  out.push(...leads.slice(-2));
  // each side's army at its height (in a crowd of sides, only the greatest)
  const peaks = sides
    .map((p) => {
      const r = row('army', p);
      const j = r.reduce((b, x, i) => (x > r[b] ? i : b), 0);
      return { p, j, x: r[j] ?? 0 };
    })
    .filter((k) => k.x > 0)
    .sort((a, b) => b.x - a.x)
    .slice(0, sides.length > 2 ? 1 : 2);
  for (const k of peaks) out.push({ at: t[k.j], line: `${who(k.p)} army at its height: <em>${k.x.toLocaleString()}</em> gold in soldiers`, rank: 4 });
  // the richest moment
  let rich = { p: sides[0], j: -1, x: 0 };
  for (const p of sides)
    row('income', p).forEach((x, j) => {
      if (x > rich.x) rich = { p, j, x };
    });
  if (rich.j >= 0) out.push({ at: t[rich.j], line: `${who(rich.p)} income at its height: <em>${rich.x.toLocaleString()}</em> a minute`, rank: 5 });
  const won = sides.filter((p) => !p.defeated);
  out.push({ at: g.time, line: won.length ? `The field is held by ${won.map(who).join(' and ')}` : `No side is left standing`, rank: 0 });
  const kept = out
    .map((m, i) => ({ ...m, i }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .slice(0, 10)
    .sort((a, b) => a.at - b.at || a.i - b.i);
  return `<section class="end-moments"><h3>Key moments</h3><ol>${kept.map((m) => `<li><time>${clock(m.at)}</time><span>${m.line}</span></li>`).join('')}</ol></section>`;
}

/**
 * Orders a minute for each person's side, counted from the match's command log (every order a person gives is a
 * command). A computer's side reads null (some of its peoples' AIs issue a few commands; they aren't orders a
 * minute), and every side does when nothing was recorded.
 */
export function ordersPerMinute(g: Game): (number | null)[] {
  const person = (t: number) => (g.opts.online ? !g.opts.ai?.[t] : !g.opts.spectate && t === g.localTeam);
  const log = g.commandLog;
  const n = g.players.map(() => 0);
  for (const s of log ?? []) if (s.t < n.length) n[s.t]++;
  const min = Math.max(1 / 60, g.time / 60);
  // (a tenth under ten: a quiet side's two orders over a long match aren't none)
  return n.map((k, t) => (log && person(t) ? (k / min < 10 ? Math.round((10 * k) / min) / 10 : Math.round(k / min)) : null));
}

const LABEL: Record<Series, [string, string]> = {
  army: ['Army', 'The cost of every soldier standing'],
  income: ['Income', 'Gold and aether a minute'],
  workers: ['Workers', 'Workers alive'],
  kills: ['Kills', 'Enemies slain, all told'],
  tech: ['Tech', 'Upgrades researched and seats raised'],
};

export function endTabsHtml(table: string) {
  const tabs = [['tally', 'Tally'], ...SERIES.map((s) => [s, LABEL[s][0]])];
  return `<div class="end-tabs" role="tablist">${tabs.map(([k, n], i) => `<button role="tab" data-tab="${k}" aria-selected="${i === 0}">${n}</button>`).join('')}</div>
    <div class="end-panes"><div class="end-pane end-tally" data-pane="tally">${table}</div>
    <div class="end-pane end-graph hidden" data-pane="graph"><div class="eg-head"><b></b><span></span></div>
      <div class="eg-plot"><canvas></canvas><div class="eg-labels"></div><div class="eg-tip hidden"></div></div>
      <div class="eg-legend"></div></div></div>`;
}

/**
 * Wire the tabs inside `root` (built from endTabsHtml) to the game's timeline. Returns the key
 * handler for the end screen's layer: left and right step through the tabs.
 */
export function mountEndTabs(root: HTMLElement, g: Game): (e: KeyboardEvent) => boolean {
  g.timeline.finish();
  const graph = root.querySelector<HTMLElement>('[data-pane=graph]')!;
  const tally = root.querySelector<HTMLElement>('[data-pane=tally]')!;
  const canvas = graph.querySelector('canvas')!;
  const labels = graph.querySelector<HTMLElement>('.eg-labels')!;
  const tip = graph.querySelector<HTMLElement>('.eg-tip')!;
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('.end-tabs button')];
  const me = g.localTeam;
  const name = (i: number) => sideShort(g, g.players[i]);
  graph.querySelector('.eg-legend')!.innerHTML = g.players.map((p, i) => `<span style="--c:${TEAM_CSS[p.team]}"><i></i>${name(i)}${p.team === me && !g.opts.spectate ? ' (you)' : ''}</span>`).join('');
  // the local side last, so its line is on top
  const order = g.players.map((_, i) => i).sort((a, b) => Number(g.players[a].team === me) - Number(g.players[b].team === me));
  let series: Series | null = null;
  let hover = -1;
  const pick = (k: string) => {
    for (const t of tabs) t.setAttribute('aria-selected', String(t.dataset.tab === k));
    series = k === 'tally' ? null : (k as Series);
    tally.classList.toggle('hidden', !!series);
    graph.classList.toggle('hidden', !series);
    if (series) {
      graph.querySelector('.eg-head b')!.textContent = LABEL[series][0];
      graph.querySelector('.eg-head span')!.textContent = LABEL[series][1];
      hover = -1;
      draw();
    }
  };
  for (const t of tabs) t.onclick = () => pick(t.dataset.tab!);

  const PAD = { l: 48, r: 14, t: 10, b: 26 };
  // the plot's scales, as last drawn (hover reads them)
  let W = 0,
    tMax = 60;
  const x = (s: number) => Math.round(PAD.l + (s / tMax) * (W - PAD.l - PAD.r));
  const draw = () => {
    if (!series) return;
    const ink = getComputedStyle(root).getPropertyValue('--ink').trim() || '#0c0a08';
    W = canvas.clientWidth;
    const H = canvas.clientHeight;
    const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const t = g.timeline.t;
    const rows = g.players.map((p) => g.timeline.v[series!][p.team] ?? []);
    tMax = Math.max(60, t.at(-1) ?? 0);
    const top = Math.max(1, ...rows.flat());
    const step = niceStep(top);
    const vMax = step * Math.ceil(top / step);
    const y = (v: number) => Math.round(H - PAD.b - (v / vMax) * (H - PAD.t - PAD.b));
    let text = '';
    for (let v = 0; v <= vMax; v += step) {
      ctx.fillStyle = v ? 'rgba(78,58,28,0.55)' : '#4e3a1c';
      ctx.fillRect(PAD.l, y(v), W - PAD.l - PAD.r, 1);
      text += `<span class="v" style="top:${y(v)}px;right:${W - PAD.l + 8}px">${short(v)}</span>`;
    }
    const every = [60, 120, 300, 600].find((s) => tMax / s <= 8) ?? 900;
    for (let s = 0; s <= tMax; s += every) {
      ctx.fillStyle = 'rgba(78,58,28,0.35)';
      ctx.fillRect(x(s), PAD.t, 1, H - PAD.t - PAD.b);
      text += `<span class="t" style="left:${x(s)}px;top:${H - PAD.b + 6}px">${Math.round(s / 60)}m</span>`;
    }
    if (labels.dataset.k !== text) {
      labels.dataset.k = text;
      labels.innerHTML = text;
    }
    for (const pass of [0, 1])
      for (const i of order) {
        const r = rows[i];
        if (!r.length) continue;
        ctx.beginPath();
        r.forEach((v, j) => (j ? ctx.lineTo(x(t[j]) + 0.5, y(v) + 0.5) : ctx.moveTo(x(t[j]) + 0.5, y(v) + 0.5)));
        ctx.lineJoin = 'round';
        // an ink rim under each line, as the HUD's bars have, so crossing lines stay readable
        ctx.lineWidth = pass ? 2 : 4;
        ctx.strokeStyle = pass ? TEAM_CSS[g.players[i].team] : ink;
        ctx.stroke();
      }
    tip.classList.toggle('hidden', hover < 0 || hover >= t.length);
    if (hover < 0 || hover >= t.length) return;
    const hx = x(t[hover]);
    ctx.fillStyle = '#e0c890';
    ctx.fillRect(hx, PAD.t, 1, H - PAD.t - PAD.b);
    const ranked = order.map((i) => [i, rows[i][hover] ?? 0] as const).sort((a, b) => b[1] - a[1]);
    tip.innerHTML = `<b>${Math.floor(t[hover] / 60)}:${String(Math.floor(t[hover] % 60)).padStart(2, '0')}</b>${ranked.map(([i, v]) => `<span style="color:${TEAM_CSS[g.players[i].team]}">${name(i)} <em>${Math.round(v).toLocaleString()}</em></span>`).join('')}`;
    const right = hx + 12 + tip.offsetWidth > W;
    tip.style.left = `${right ? hx - 8 - tip.offsetWidth : hx + 8}px`;
  };
  canvas.addEventListener('pointermove', (e) => {
    const t = g.timeline.t;
    if (!t.length) return;
    const s = ((e.clientX - canvas.getBoundingClientRect().left) / (canvas.getBoundingClientRect().width / W) - PAD.l) * (tMax / (W - PAD.l - PAD.r));
    let best = 0;
    for (let j = 1; j < t.length; j++) if (Math.abs(t[j] - s) < Math.abs(t[best] - s)) best = j;
    if (best !== hover) {
      hover = best;
      draw();
    }
  });
  canvas.addEventListener('pointerleave', () => {
    hover = -1;
    draw();
  });

  return (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return false;
    const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    n.focus();
    pick(n.dataset.tab!);
    return true;
  };
}

/** The value rules' spacing: a whole 1, 2 or 5 times a power of ten, at most five rules up the axis. */
function niceStep(v: number) {
  for (let p = 1; ; p *= 10) for (const m of [1, 2, 5]) if (v / (m * p) <= 5) return m * p;
}

function short(v: number) {
  return v >= 10000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v));
}
