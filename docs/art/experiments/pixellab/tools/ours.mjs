// Export our own Hild and Pikeneer sheets (native px) and the proportions page.
import { chromium } from '/home/dcramer/src/rts-8557ab7852640d08/elastic-cartwright-0e53f1/node_modules/playwright-core/index.mjs';
import { writeFileSync } from 'node:fs';
const out = process.argv[2], base = 'http://localhost:5291';
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage({ viewport: { width: 1800, height: 1200 } });
p.on('pageerror', (e) => console.error('pageerror', e.message));
await p.goto(base + '/?gallery=pixel&proportions');
await p.waitForTimeout(8000);
await p.screenshot({ path: out + '/proportions-page.png', fullPage: true });
const res = await p.evaluate(async () => {
  const { unitSheet } = await import('/src/pixel/sprites.ts');
  const o = {};
  for (const [name, f, k, v] of [['hild', 'rime', 'hild', ''], ['pikeneer', 'coin', 'worker', 'm0']])
    for (const team of [0, 1, 3]) {
      const s = unitSheet(f, k, team, v);
      o[`${name}-t${team}`] = { url: s.canvas.toDataURL('image/png'), fw: s.fw, fh: s.fh, cols: s.cols, rows: s.rows, ax: s.ax, ay: s.ay, sets: s.spec.frames };
    }
  return o;
});
for (const [k, v] of Object.entries(res)) {
  writeFileSync(`${out}/${k}-sheet.png`, Buffer.from(v.url.split(',')[1], 'base64'));
  delete v.url;
}
writeFileSync(out + '/meta.json', JSON.stringify(res, null, 1));
console.log(JSON.stringify(res['hild-t0']), JSON.stringify(res['pikeneer-t0']));
await b.close();
