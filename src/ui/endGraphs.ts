/**
 * The end screen's tabs: the tally table, then a line graph per series of the match's Timeline
 * (src/core/Timeline.ts), one line per side in its team colour. Hovering reads off every side's
 * value at that moment.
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
    <div class="end-pane" data-pane="tally">${table}</div>
    <div class="end-pane end-graph hidden" data-pane="graph"><div class="eg-head"><b></b><span></span></div><canvas></canvas><div class="eg-legend"></div></div>`;
}

/** Wire the tabs inside `root` (built from endTabsHtml) to the game's timeline. */
export function mountEndTabs(root: HTMLElement, g: Game) {
  g.timeline.finish();
  const graph = root.querySelector<HTMLElement>('[data-pane=graph]')!;
  const tally = root.querySelector<HTMLElement>('[data-pane=tally]')!;
  const canvas = graph.querySelector('canvas')!;
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('.end-tabs button')];
  const me = g.localTeam;
  graph.querySelector('.eg-legend')!.innerHTML = g.players
    .map((p) => `<span style="--c:${TEAM_CSS[p.team]}"><i></i>${FACTIONS[p.faction].short}${p.team === me ? ' (you)' : ''}</span>`)
    .join('');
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
  // left and right step through the tabs, as in any tab strip
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    n.focus();
    pick(n.dataset.tab!);
  });

  const PAD = { l: 52, r: 16, t: 14, b: 28 };
  const draw = () => {
    if (!series) return;
    const css = getComputedStyle(root);
    const tok = (n: string, f: string) => css.getPropertyValue(n).trim() || f;
    const W = canvas.clientWidth,
      H = canvas.clientHeight;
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
    const tMax = Math.max(60, t.at(-1) ?? 0);
    const step = niceStep(Math.max(1, ...rows.flat()));
    const vMax = step * Math.max(1, Math.ceil(Math.max(1, ...rows.flat()) / step));
    const x = (s: number) => Math.round(PAD.l + (s / tMax) * (W - PAD.l - PAD.r));
    const y = (v: number) => Math.round(H - PAD.b - (v / vMax) * (H - PAD.t - PAD.b));
    ctx.font = "13px 'Alegreya Sans', sans-serif";
    ctx.textBaseline = 'middle';
    // value rules and labels
    for (let v = 0; v <= vMax; v += step) {
      ctx.fillStyle = v ? 'rgba(78,58,28,0.55)' : tok('--gold-lo', '#4e3a1c');
      ctx.fillRect(PAD.l, y(v), W - PAD.l - PAD.r, 1);
      ctx.fillStyle = tok('--dim', '#9a8e76');
      ctx.textAlign = 'right';
      ctx.fillText(short(v), PAD.l - 8, y(v));
    }
    // minute marks along the bottom
    const every = [60, 120, 300, 600].find((s) => tMax / s <= 8) ?? 900;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let s = 0; s <= tMax; s += every) {
      ctx.fillStyle = 'rgba(78,58,28,0.35)';
      ctx.fillRect(x(s), PAD.t, 1, H - PAD.t - PAD.b);
      ctx.fillStyle = tok('--dim', '#9a8e76');
      ctx.fillText(`${Math.round(s / 60)}m`, x(s), H - PAD.b + 8);
    }
    // the local side last, so its line is on top
    const order = g.players.map((_, i) => i).sort((a, b) => Number(g.players[a].team === me) - Number(g.players[b].team === me));
    for (const pass of [0, 1])
      for (const i of order) {
        const r = rows[i];
        if (!r.length) continue;
        ctx.beginPath();
        r.forEach((v, j) => (j ? ctx.lineTo(x(t[j]) + 0.5, y(v) + 0.5) : ctx.moveTo(x(t[j]) + 0.5, y(v) + 0.5)));
        ctx.lineJoin = 'round';
        // an ink rim under each line, as the HUD's bars have, so crossing lines stay readable
        ctx.lineWidth = pass ? 2 : 4;
        ctx.strokeStyle = pass ? TEAM_CSS[g.players[i].team] : tok('--ink', '#0c0a08');
        ctx.stroke();
      }
    if (hover >= 0 && hover < t.length) {
      const hx = x(t[hover]);
      ctx.fillStyle = tok('--gold-hi', '#e0c890');
      ctx.fillRect(hx, PAD.t, 1, H - PAD.t - PAD.b);
      const ranked = order.map((i) => [i, rows[i][hover] ?? 0] as const).sort((a, b) => b[1] - a[1]);
      const lines: [string, string][] = [
        [`${Math.floor(t[hover] / 60)}:${String(Math.floor(t[hover] % 60)).padStart(2, '0')}`, tok('--gold-hi', '#e0c890')],
        ...ranked.map(([i, v]): [string, string] => [`${FACTIONS[g.players[i].faction].short}  ${Math.round(v).toLocaleString()}`, TEAM_CSS[g.players[i].team]]),
      ];
      ctx.font = "600 13px 'Alegreya Sans', sans-serif";
      const bw = Math.max(...lines.map(([l]) => ctx.measureText(l).width)) + 20,
        bh = lines.length * 17 + 10;
      const bx = hx + bw + 12 > W ? hx - bw - 8 : hx + 8;
      ctx.fillStyle = 'rgba(8,6,4,0.92)';
      ctx.fillRect(bx, PAD.t, bw, bh);
      ctx.strokeStyle = tok('--gold-lo', '#4e3a1c');
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, PAD.t + 0.5, bw - 1, bh - 1);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      lines.forEach(([l, c], k) => {
        ctx.fillStyle = c;
        ctx.fillText(l, bx + 10, PAD.t + 6 + k * 17);
      });
    }
  };
  canvas.addEventListener('pointermove', (e) => {
    const t = g.timeline.t;
    if (!t.length) return;
    const r = canvas.getBoundingClientRect();
    const s = ((e.clientX - r.left - PAD.l) / (r.width - PAD.l - PAD.r)) * Math.max(60, t.at(-1)!);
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
}

/** The value rules' spacing: a whole 1, 2 or 5 times a power of ten, at most five rules up the axis. */
function niceStep(v: number) {
  for (let p = 1; ; p *= 10) for (const m of [1, 2, 5]) if (v / (m * p) <= 5) return m * p;
}

function short(v: number) {
  return v >= 10000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v));
}
