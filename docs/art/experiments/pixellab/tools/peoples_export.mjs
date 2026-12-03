// Each people's core roster, one idle and one mid-attack frame facing south and east, side 0, from a dev server on :5291.
// The Company twice: ours, and the PixelLab sheets (?anim=pl) as a battle loads them.
//   node tools/peoples_export.mjs coin/peoples
import { chromium } from '/home/dcramer/src/rts-8557ab7852640d08/elastic-cartwright-0e53f1/node_modules/playwright-core/index.mjs';
import { writeFileSync } from 'node:fs';
const out = process.argv[2], base = `http://localhost:${process.env.PORT ?? 5291}`;
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const KEYS = ['worker', 'melee', 'ranged', 'cavalry', 'siege', 'sapper', 'caster', 'captain'];
const b = await chromium.launch({ executablePath: exe });
async function grab(q, factions, tag) {
  const p = await b.newPage({ viewport: { width: 800, height: 600 } });
  p.on('pageerror', (e) => console.error('pageerror', e.message));
  await p.goto(base + q);
  await p.waitForTimeout(9000);
  const res = await p.evaluate(async ({ factions, KEYS }) => {
    const { unitSheet } = await import('/src/pixel/sprites.ts');
    const { preloadPL } = await import('/src/pixel/plSheets.ts');
    await preloadPL();
    const o = {};
    for (const f of factions)
      for (const k of KEYS) {
        const v = f === 'coin' && !['caster', 'captain'].includes(k) ? 'm0' : '';
        let s;
        try { s = unitSheet(f, k, 0, v); } catch { continue; }
        const map = {}; let c = 0;
        for (const fr of s.spec.frames ?? [{ action: 'idle', n: 1 }, { action: 'walk', n: 4 }, { action: 'attack', n: 4 }, { action: 'die', n: 3 }]) { map[fr.action] = c; c += fr.n; }
        const cells = [[0, map.idle ?? 0], [0, (map.attack ?? 0) + 2], [2, map.idle ?? 0], [2, (map.attack ?? 0) + 2]];
        o[`${f}-${k}`] = cells.map(([r, col]) => {
          const cv = document.createElement('canvas'); cv.width = s.fw; cv.height = s.fh;
          cv.getContext('2d').drawImage(s.canvas, col * s.fw, r * s.fh, s.fw, s.fh, 0, 0, s.fw, s.fh);
          return { url: cv.toDataURL('image/png'), ax: s.ax, ay: s.ay };
        });
      }
    return o;
  }, { factions, KEYS });
  const meta = {};
  for (const [k, cells] of Object.entries(res)) {
    meta[`${tag}${k}`] = cells.map((c, i) => { const fn = `${tag}${k}-${i}.png`; writeFileSync(`${out}/${fn}`, Buffer.from(c.url.split(',')[1], 'base64')); return { file: fn, ax: c.ax, ay: c.ay }; });
  }
  await p.close();
  return meta;
}
// (the PixelLab sheets from a battle page: it loads them before building any sprite, where the gallery draws the Company first)
const meta = { ...(await grab('/?gallery=pixel', ['crown', 'horn', 'wild', 'well', 'rime', 'coin'], '')), ...(await grab('/?play=1&f=coin&e=crown&d=easy&seed=7&map=vale&anim=pl', ['coin'], 'pl-')) };
writeFileSync(out + '/meta.json', JSON.stringify(meta, null, 1));
console.log(Object.keys(meta).length, 'units');
await b.close();
