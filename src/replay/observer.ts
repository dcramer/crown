/**
 * What a replay's watcher sees beside the battle, as in SC2's observer view: a panel with every side's
 * treasury, income, supply, workers and army, and a timeline of the whole match's armies (recorded with
 * the replay) to seek along. Both only read the sim.
 */
import type { Game } from '../core/Game';
import { FACTIONS } from '../core/defs';
import { TEAM_CSS } from '../pixel/palette';
import { FPS, type Recording } from './log';

/** The observer panel: one row per side. Call `update` a few times a second. */
export function observerPanel(g: Game) {
  const el = document.createElement('div');
  el.className = 'replay-obs';
  const head = '<tr><th></th><th title="Gold in hand">Gold</th><th title="Gold and aether a minute">Income</th><th title="Supply used / held">Supply</th><th title="Workers alive">Workers</th><th title="The cost of every soldier standing">Army</th></tr>';
  el.innerHTML = `<table>${head}${g.players.map((p) => `<tr data-t="${p.team}"><td style="color:${TEAM_CSS[p.team]}">${FACTIONS[p.faction].short}</td><td></td><td></td><td></td><td></td><td></td></tr>`).join('')}</table>`;
  const rows = g.players.map((p) => [...el.querySelectorAll<HTMLElement>(`tr[data-t="${p.team}"] td`)].slice(1));
  const n = (v: number) => Math.round(v).toLocaleString();
  return {
    el,
    update() {
      for (const p of g.players) {
        let army = 0,
          workers = 0;
        for (const u of p.units) {
          if (u.dead || u.removed) continue;
          if (u.isWorker) workers++;
          else army += u.def.cost.gold + u.def.cost.oil;
        }
        const vals = p.defeated ? ['—', '—', '—', '0', '0'] : [n(p.gold), n((p.income.gold + p.income.oil) * 60), `${p.foodUsed}/${p.foodCap}`, String(workers), n(army)];
        rows[p.team].forEach((td, i) => td.textContent !== vals[i] && (td.textContent = vals[i]));
        rows[p.team][0].parentElement!.classList.toggle('out', p.defeated);
      }
    },
  };
}

/** Every side's army across the whole recorded match, with a mark at `frame`. */
export function drawTimeline(c: HTMLCanvasElement, rec: Recording, frame: number) {
  const w = c.clientWidth,
    h = c.clientHeight;
  const dpr = window.devicePixelRatio || 1;
  if (c.width !== Math.round(w * dpr)) [c.width, c.height] = [Math.round(w * dpr), Math.round(h * dpr)];
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const end = Math.max(1, rec.frames);
  const x = (f: number) => (f / end) * w;
  const tl = rec.timeline;
  // what has played: the track behind it lit, and a gold rule along its foot
  const at = Math.round(x(frame));
  ctx.fillStyle = 'rgba(224, 200, 144, 0.14)';
  ctx.fillRect(0, 0, at, h);
  ctx.fillStyle = '#a8874a';
  ctx.fillRect(0, h - 3, at, 3);
  if (tl && tl.t.length > 1) {
    const top = Math.max(1, ...tl.army.flat());
    ctx.lineWidth = 1.5;
    tl.army.forEach((row, team) => {
      ctx.strokeStyle = TEAM_CSS[team];
      ctx.beginPath();
      row.forEach((v, i) => {
        const px = x(tl.t[i] * FPS),
          py = h - 2 - (v / top) * (h - 4);
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      });
      ctx.stroke();
    });
  }
  // the playhead: a bright rule with a cap, so it reads over every side's line
  ctx.fillStyle = '#0c0a08';
  ctx.fillRect(at - 2, 0, 4, h);
  ctx.fillStyle = '#e0c890';
  ctx.fillRect(at - 1, 0, 2, h);
  ctx.fillRect(at - 4, 0, 8, 3);
}
