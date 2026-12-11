// node walls.mjs <url> <outdir>: each people's 1x wall piece for every mask (0..15), raw (team placeholder kept), as <f>-<mask>.png
import { chromium } from '/home/dcramer/src/rts-8557ab7852640d08/elastic-cartwright-0e53f1/node_modules/playwright-core/index.mjs';
import { writeFileSync } from 'node:fs';
const [url, out] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome` });
const p = await b.newPage();
p.on('pageerror', (e) => console.error('pageerror', e.message));
await p.goto(`${url}/?gallery=pixel`);
await p.waitForTimeout(4000);
const data = await p.evaluate(async () => {
  const { wallSprite } = await import('/src/pixel/hero/farms.ts');
  const { copingWall } = await import('/src/pixel/hero/well.ts');
  const { paviseWall } = await import('/src/pixel/hero/coin.ts');
  const fs = { wild: (l) => wallSprite('wild', l), rime: (l) => wallSprite('rime', l), well: copingWall, coin: paviseWall };
  const res = {};
  for (const [f, fn] of Object.entries(fs))
    for (let l = 0; l < 16; l++) {
      const q = fn(l);
      const c = document.createElement('canvas'); c.width = q.w; c.height = q.h;
      const g = c.getContext('2d'); const im = g.createImageData(q.w, q.h);
      for (let i = 0; i < q.px.length; i++) { const v = q.px[i]; if (!v) continue; im.data[i * 4] = (v >> 16) & 255; im.data[i * 4 + 1] = (v >> 8) & 255; im.data[i * 4 + 2] = v & 255; im.data[i * 4 + 3] = 255; }
      g.putImageData(im, 0, 0);
      res[`${f}-${l}`] = c.toDataURL('image/png');
    }
  return res;
});
for (const [k, v] of Object.entries(data)) writeFileSync(`${out}/${k}.png`, Buffer.from(v.split(',')[1], 'base64'));
console.log(Object.keys(data).length);
await b.close();
