// Export every Company of Zeroes man's own unit sheet (sides 0, 1, 3) and its spec, from a dev server on :5291.
//   node tools/coin_export.mjs coin/ours
import { chromium } from '/home/dcramer/src/rts-8557ab7852640d08/elastic-cartwright-0e53f1/node_modules/playwright-core/index.mjs';
import { writeFileSync } from 'node:fs';
const out = process.argv[2], base = `http://localhost:${process.env.PORT ?? 5291}`;
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage({ viewport: { width: 800, height: 600 } });
p.on('pageerror', (e) => console.error('pageerror', e.message));
await p.goto(base + '/?gallery=pixel');
await p.waitForTimeout(6000);
const res = await p.evaluate(async () => {
  const { unitSheet } = await import('/src/pixel/sprites.ts');
  const { COIN_MEN } = await import('/src/pixel/companiesUnits.ts');
  const looks = [];
  for (const [k, n] of Object.entries(COIN_MEN)) for (let i = 0; i < n; i++) looks.push([k, 'm' + i]);
  looks.push(['caster', ''], ['captain', '']);
  const o = {};
  for (const [k, v] of looks)
    for (const team of [0, 1, 3]) {
      const s = unitSheet('coin', k, team, v);
      o[`${k}-${v || 'm0'}-t${team}`] = { url: s.canvas.toDataURL('image/png'), key: k, variant: v, fw: s.fw, fh: s.fh, cols: s.cols, rows: s.rows, ax: s.ax, ay: s.ay, sets: s.spec.frames };
    }
  return o;
});
const meta = {};
for (const [k, v] of Object.entries(res)) {
  writeFileSync(`${out}/${k}.png`, Buffer.from(v.url.split(',')[1], 'base64'));
  delete v.url; meta[k] = v;
}
writeFileSync(out + '/meta.json', JSON.stringify(meta, null, 1));
for (const [k, v] of Object.entries(meta)) if (k.endsWith('t1')) console.log(k, v.fw, v.fh, v.cols, v.rows, v.ax, v.ay, JSON.stringify(v.sets));
await b.close();
