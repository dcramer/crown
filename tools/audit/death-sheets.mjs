#!/usr/bin/env node
/**
 * Deaths as drawn, for a before/after pair (art round 12, docs/art/production/director/r12/deaths): run it on two
 * builds and pair the sheets with tools/audit/compare.py.
 *
 *   node tools/audit/death-sheets.mjs out/ --url http://localhost:5441 [--f crown,horn] [--units cavalry,bear --dirs 0,1,2]
 *
 * Writes, per people:
 *  - `<people>-fall.png`: every unit (each look), standing and its three death frames in the five drawn facings (S, SE,
 *    E, NE, N; the west mirrors the east) at 4×, each facing's four again at 1× after it;
 *  - `<people>-mid.png`: the middle death frame (shown 0.4-0.8 s) of the line (worker, melee, ranged, cavalry) at 8×,
 *    head-on and side-on;
 *  - `<people>-seq.png`: the melee's and the ranged's death on the view's clock (sprites.ts DEATH_FALL), a tenth of a
 *    second a frame from the last blow to 1.2 s, head-on and side-on, at 3× and 1×.
 * `--units` keeps the fall sheet to those keys (and their looks) and `--dirs` to those facings (0 S, 1 SE, 2 E), for a
 * round that redraws a few units (round 13's beasts, docs/art/production/director/r13/falls).
 * and across peoples:
 *  - `horse-corpse.png`: every rider's last death frame in all eight facings, at 4× and 1×;
 *  - `worker-attack.png`: the Empire worker's attack in the five drawn facings at 4×, the hit frame (the third: the
 *    blow lands at half the swing) ticked in gold.
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5461');
const only = opt('--f', 'crown,horn,wild,well,coin,rime');
const units = opt('--units', '');
const dirs = opt('--dirs', '0,1,2,3,4');
const out = args[0] ?? 'audit/deaths';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage();
p.on('pageerror', (err) => console.error('pageerror:', err.message));
await p.goto(`${base}/?gallery=pixel`);
await p.waitForTimeout(2500);
const sheets = await p.evaluate(async ([only, units, dirs]) => {
  const S = await import('/src/pixel/sprites.ts');
  const A = await import('/src/pixel/artcheck.ts');
  const FALL = S.DEATH_FALL ?? 0.8;
  const res = {};
  const canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.fillStyle = '#26281f';
    x.fillRect(0, 0, w, h);
    x.font = '13px monospace';
    return [c, x];
  };
  const cell = (x, q, X, Y, w, h, Z, bg = '#4a5a3c') => {
    x.fillStyle = bg;
    x.fillRect(X, Y, w * Z, h * Z);
    x.drawImage(q.toCanvas(0, Z), X, Y);
  };
  const text = (x, s, X, Y, c = '#e8e0c8') => {
    x.fillStyle = c;
    x.fillText(s, X, Y);
  };
  const dieOf = (d) => {
    const st = A.strips(d);
    return { idle: st.idle.start, die: Array.from({ length: st.die.n }, (_, j) => st.die.start + j), atk: st.attack ? Array.from({ length: st.attack.n }, (_, j) => st.attack.start + j) : [st.idle.start, st.idle.start, st.idle.start] };
  };
  const FAC = dirs.split(',').map(Number),
    FN = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
  const rosters = {};
  for (const f of only.split(',')) {
    const all = A.drawnRoster(f, (f, k, v) => S.unitFrames(f, k, 1, v));
    const keep = units ? units.split(',') : null;
    rosters[f] = Object.fromEntries(Object.entries(all).filter(([k]) => (f !== 'crown' || !/:(2)$/.test(k)) && (!keep || keep.includes(k.split(':')[0]))));
    // (a kept key off the roster, the Hogvester or the Bear, drawn in its plain look)
    for (const k of keep ?? [])
      if (!Object.keys(rosters[f]).some((r) => r.split(':')[0] === k))
        try {
          rosters[f][k] = S.unitFrames(f, k, 1, '');
        } catch {
          // not this people's
        }
  }
  for (const [f, all] of Object.entries(rosters)) {
    const keys = Object.keys(all);
    // every facing, four frames at 4x, then at 1x
    {
      const Z = 4,
        cw = Math.max(...keys.map((k) => all[k].frames[0][0].w)),
        ch = Math.max(...keys.map((k) => all[k].frames[0][0].h));
      const fw = 4 * (cw * Z + 2) + 4 * (cw + 2) + 18;
      const [c, x] = canvas(140 + FAC.length * fw, 30 + keys.length * (ch * Z + 4));
      text(x, `${f}: standing, then the death frames (0, ${FALL / 2}, ${FALL} s), in ${FAC.map((d) => FN[d]).join(' ')}, at 4x and 1x`, 6, 18);
      keys.forEach((k, i) => {
        const d = all[k],
          ix = dieOf(d),
          Y = 30 + i * (ch * Z + 4);
        text(x, k, 6, Y + 20, '#f0d890');
        FAC.forEach((dir, fi) => {
          const X0 = 140 + fi * fw;
          if (i === 0) text(x, FN[dir], X0, 28 - 14 + 0, '#9a9a8a');
          [ix.idle, ...ix.die].forEach((n, j) => {
            const q = d.frames[dir][n];
            cell(x, q, X0 + j * (cw * Z + 2), Y, cw, ch, Z, j ? '#5a6648' : '#4a5a3c');
            x.drawImage(q.toCanvas(0, 1), X0 + 4 * (cw * Z + 2) + j * (cw + 2), Y + ch * Z - ch);
          });
        });
      });
      res[`${f}-fall`] = c.toDataURL('image/png');
    }
    // the middle frame at 8x, S and E
    {
      const line = keys.filter((k) => /^(worker|melee|ranged|cavalry)(:|$)/.test(k));
      if (!line.length) continue;
      const Z = 8,
        cw = Math.max(...line.map((k) => all[k].frames[0][0].w)),
        ch = Math.max(...line.map((k) => all[k].frames[0][0].h));
      const [c, x] = canvas(20 + line.length * (2 * cw * Z + 30), 40 + ch * Z + 30);
      text(x, `${f}: the middle death frame (${FALL / 2}-${FALL} s) at 8x, S | E`, 6, 18);
      line.forEach((k, i) => {
        const d = all[k],
          ix = dieOf(d),
          X = 20 + i * (2 * cw * Z + 30);
        text(x, k, X, 34, '#f0d890');
        [0, 2].forEach((dir, j) => cell(x, d.frames[dir][ix.die[1]], X + j * (cw * Z + 4), 40, cw, ch, Z));
      });
      res[`${f}-mid`] = c.toDataURL('image/png');
    }
    // the melee and the ranged dying, a tenth of a second a frame
    {
      const two = keys.filter((k) => /^(melee|ranged)(:1)?$/.test(k) || (f === 'crown' && /^(melee|ranged):3$/.test(k)));
      if (!two.length) continue;
      const ts = Array.from({ length: 14 }, (_, i) => Math.round((i - 1) * 10) / 100);
      const Z = 3,
        cw = Math.max(...two.map((k) => all[k].frames[0][0].w)),
        ch = Math.max(...two.map((k) => all[k].frames[0][0].h));
      const rows = two.flatMap((k) => [0, 2].map((dir) => [k, dir]));
      const [c, x] = canvas(150 + ts.length * (cw * Z + 2) + 20 + ts.length * (cw + 2), 40 + rows.length * (ch * Z + 6));
      text(x, `${f}: dying on the view's clock, a frame every 0.1 s from the last blow (-0.1 s) to 1.2 s, 3x then 1x`, 6, 18);
      ts.forEach((t, j) => text(x, `${t}`, 150 + j * (cw * Z + 2), 34, '#9a9a8a'));
      rows.forEach(([k, dir], i) => {
        const d = all[k],
          ix = dieOf(d),
          Y = 40 + i * (ch * Z + 6);
        text(x, `${k} ${FN[dir]}`, 6, Y + 20, '#f0d890');
        ts.forEach((t, j) => {
          const n = t < 0 ? ix.atk[2] : ix.die[Math.min(ix.die.length - 1, Math.floor((t * (ix.die.length - 1)) / FALL + 1e-9))];
          const q = d.frames[dir][n];
          cell(x, q, 150 + j * (cw * Z + 2), Y, cw, ch, Z);
          x.drawImage(q.toCanvas(0, 1), 150 + ts.length * (cw * Z + 2) + 20 + j * (cw + 2), Y + ch * Z - ch);
        });
      });
      res[`${f}-seq`] = c.toDataURL('image/png');
    }
  }
  // the riders' corpses in every facing
  {
    const riders = [];
    for (const [f, all] of Object.entries(rosters)) for (const k of Object.keys(all)) if (/^(cavalry|lionknight|captain|priestess)(:|$)/.test(k) && all[k].frames[0][0].w >= 32) riders.push([`${f} ${k}`, all[k]]);
    if (!riders.length) return res;
    const Z = 4,
      cw = Math.max(...riders.map(([, d]) => d.frames[0][0].w)),
      ch = Math.max(...riders.map(([, d]) => d.frames[0][0].h));
    const [c, x] = canvas(170 + 8 * (cw * Z + 2) + 20 + 8 * (cw + 2), 40 + riders.length * (ch * Z + 6));
    text(x, 'riders: the last death frame in every facing, at 4x and 1x', 6, 18);
    for (let dir = 0; dir < 8; dir++) text(x, FN[dir], 170 + dir * (cw * Z + 2), 34, '#9a9a8a');
    riders.forEach(([k, d], i) => {
      const ix = dieOf(d),
        Y = 40 + i * (ch * Z + 6);
      text(x, k, 6, Y + 20, '#f0d890');
      for (let dir = 0; dir < 8; dir++) {
        const q = d.frames[dir][ix.die[ix.die.length - 1]];
        cell(x, q, 170 + dir * (cw * Z + 2), Y, cw, ch, Z);
        x.drawImage(q.toCanvas(0, 1), 170 + 8 * (cw * Z + 2) + 20 + dir * (cw + 2), Y + ch * Z - ch);
      }
    });
    res['horse-corpse'] = c.toDataURL('image/png');
  }
  // the Empire worker's attack
  if (rosters.crown) {
    const d = rosters.crown.worker,
      ix = dieOf(d),
      Z = 4,
      cw = d.frames[0][0].w,
      ch = d.frames[0][0].h;
    const [c, x] = canvas(80 + 4 * (cw * Z + 2) + 30, 30 + FAC.length * (ch * Z + 10));
    text(x, 'crown worker: attack frames 0-3, the hit frame ticked', 6, 18);
    FAC.forEach((dir, i) => {
      const Y = 30 + i * (ch * Z + 10);
      text(x, FN[dir], 6, Y + 20, '#f0d890');
      ix.atk.forEach((n, j) => {
        cell(x, d.frames[dir][n], 80 + j * (cw * Z + 2), Y, cw, ch, Z);
        if (j === 2) {
          x.fillStyle = '#e8c040';
          x.fillRect(80 + j * (cw * Z + 2), Y + ch * Z + 2, cw * Z, 4);
        }
      });
    });
    res['worker-attack'] = c.toDataURL('image/png');
  }
  return res;
}, [only, units, dirs]);
await b.close();
for (const [n, url] of Object.entries(sheets)) {
  writeFileSync(`${out}/${n}.png`, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`${out}/${n}.png`);
}
