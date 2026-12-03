/**
 * The end screen's tabs: the tally table, then a line graph per series of the match's Timeline
 * (src/core/Timeline.ts), one line per side in its team colour. Hovering reads off every side's
 * value at that moment. Lines and rules are canvas; every word and number is HTML over it, so the
 * type is the HUD's (Alegreya Sans, lining numerals).
 */
import type { Game } from '../core/Game';
import { FACTIONS } from '../core/defs';
import { SERIES, type Series } from '../core/Timeline';
import { TEAM_CSS } from '../pixel/palette';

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
  const name = (i: number) => FACTIONS[g.players[i].faction].short;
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
