#!/usr/bin/env node
/**
 * The outline pass's sheet (docs/factions/DISTINCTNESS.md): a people's roster in flat black at 4× on mid-grey, idle,
 * a walk step and the three attack beats, facing S, SE and E, so each role's shape is judged with colour taken away.
 *
 *   node tools/audit/flat-black.mjs out.png --url http://localhost:5201 --f horn [--u cavalry,siege,hogvester,tankard]
 *
 * `--u` sets the rows and their order, and may name a unit off the art checks' roster (the Hogvester).
 */
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  return i < 0 ? d : args.splice(i, 2)[1];
};
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5201');
const f = opt('--f', 'horn');
const only = opt('--u', '');
const out = args[0] ?? `flat-${f}.png`;
const b = await chromium.launch({ executablePath: process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome` });
const p = await b.newPage();
await p.goto(base + '/?gallery=pixel&u=worker&f=crown');
await p.waitForFunction(() => document.querySelectorAll('#app canvas').length > 0, null, { timeout: 120000 });
const url = await p.evaluate(async ([f, only]) => {
  const S = await import('/src/pixel/sprites.ts');
  const A = await import('/src/pixel/artcheck.ts');
  const Z = 4, CELL = 66, LAB = 90;
  const keys = only ? only.split(',') : A.ROSTER[f];
  const all = A.drawnRoster(f, (f, k, v) => S.unitFrames(f, k, 0, v));
  // (a unit off the roster the art checks hold, the Hogvester, drawn too when asked for by name)
  for (const k of keys)
    if (!all[k])
      try {
        all[k] = S.unitFrames(f, k, 0, '');
      } catch {}
  const units = keys.filter((k) => all[k]);
  const cols = [];
  for (const [dir, dn] of [[0, 'S'], [1, 'SE'], [2, 'E']]) for (const [act, i, n] of [['idle', 0, 'idle'], ['walk', 1, 'walk'], ['attack', 0, 'atk1'], ['attack', 1, 'atk2'], ['attack', 2, 'atk3']]) cols.push({ dir, act, i, label: `${dn} ${n}` });
  const c = document.createElement('canvas');
  c.width = LAB + cols.length * CELL * Z;
  c.height = 30 + units.length * CELL * Z;
  const g = c.getContext('2d');
  g.fillStyle = '#7a7a7a';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#000';
  g.font = '16px monospace';
  cols.forEach((col, j) => g.fillText(col.label, LAB + j * CELL * Z + 8, 20));
  units.forEach((k, r) => {
    const d = all[k];
    const st = A.strips(d);
    g.fillStyle = '#000';
    g.fillText(k, 6, 30 + r * CELL * Z + 30);
    cols.forEach((col, j) => {
      const s = st[col.act];
      if (!s) return;
      const q = d.frames[col.dir][s.start + Math.min(col.i, s.n - 1)];
      const ox = LAB + j * CELL * Z + ((CELL - q.w) / 2) * Z,
        oy = 30 + r * CELL * Z + ((CELL - q.h) / 2) * Z;
      for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) if (q.px[y * q.w + x]) g.fillRect(ox + x * Z, oy + y * Z, Z, Z);
    });
  });
  return c.toDataURL('image/png');
}, [f, only]);
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await b.close();
console.log(out);
