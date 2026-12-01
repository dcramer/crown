/**
 * Every frame of one unit (8 facings × all frames, teams 0 and 1 stacked) on one sheet, scaled.
 *
 *   node tools/audit/sheet.mjs horn melee out.png [scale]
 */
import { chromium } from 'playwright-core';
const [f, k, out, sc = '5'] = process.argv.slice(2);
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage();
await p.goto((process.env.CROWN_URL ?? 'http://localhost:5201') + '/?gallery=pixel&u=worker&f=crown');
await p.waitForFunction(() => document.querySelectorAll('#app canvas').length > 0, null, { timeout: 60000 });
const url = await p.evaluate(async ([f, k, sc]) => {
  const { unitFrames } = await import('/src/pixel/sprites.ts');
  const S = +sc;
  const es = [0, 1].map((t) => unitFrames(f, k, t));
  const e = es[0];
  const W = e.frames[0][0].w, H = e.frames[0][0].h, n = e.frames[0].length;
  const c = document.createElement('canvas');
  c.width = n * W * S; c.height = 16 * H * S;
  const g = c.getContext('2d');
  g.fillStyle = '#5a6e4a'; g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingEnabled = false;
  es.forEach((e, t) => e.frames.forEach((row, d) => row.forEach((px, i) => g.drawImage(px.toCanvas(t), i * W * S, (t * 8 + d) * H * S, W * S, H * S))));
  return c.toDataURL();
}, [f, k, sc]);
const fs = await import('fs');
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await b.close();
