#!/usr/bin/env node
/**
 * Today's sprites as masks, for concept-sheets.py's "today, filled black" row: every roster unit's idle frame (team 0,
 * each look the Ages give it) in the south-east and east facings, cropped to its opaque box, and the south-east in
 * colour as a PNG data URL.
 *
 *   node tools/audit/concept-today.mjs out/today.json --url http://localhost:5201
 */
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const i = args.indexOf('--url');
const base = i >= 0 ? args.splice(i, 2)[1] : (process.env.CROWN_URL ?? 'http://localhost:5201');
const out = args[0] ?? 'today.json';
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage();
p.on('pageerror', (e) => console.error('pageerror:', e.message));
await p.goto(base + '/?gallery=pixel&u=worker&f=crown');
await p.waitForFunction(() => document.querySelectorAll('#app canvas').length > 0, null, { timeout: 120000 });
const res = await p.evaluate(async () => {
  const S = await import('/src/pixel/sprites.ts');
  const A = await import('/src/pixel/artcheck.ts');
  const crop = (q) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = 0; y < q.h; y++)
      for (let x = 0; x < q.w; x++)
        if (q.px[y * q.w + x]) {
          x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y);
        }
    const c = document.createElement('canvas');
    c.width = x1 - x0 + 1;
    c.height = y1 - y0 + 1;
    c.getContext('2d').drawImage(q.toCanvas(0, 1), -x0, -y0);
    const rows = [];
    for (let y = y0; y <= y1; y++) {
      let r = '';
      for (let x = x0; x <= x1; x++) r += q.px[y * q.w + x] ? '#' : '.';
      rows.push(r);
    }
    return { rows, png: c.toDataURL('image/png') };
  };
  const res = {};
  for (const f of Object.keys(A.ROSTER)) {
    res[f] = {};
    const all = A.drawnRoster(f, (f, k, v) => S.unitFrames(f, k, 0, v));
    for (const [k, d] of Object.entries(all)) {
      const idle = A.strips(d).idle.start;
      const se = crop(d.frames[1][idle]);
      res[f][k] = { se: se.rows, png: se.png, e: crop(d.frames[2][idle]).rows };
    }
  }
  return res;
});
writeFileSync(out, JSON.stringify(res));
for (const [f, r] of Object.entries(res))
  console.log(f, Object.entries(r).map(([k, v]) => `${k} ${v.se[0].length}x${v.se.length}`).join(', '));
await b.close();
