// The references for the generated trees and rocks (route 2, render/TreeSprites.ts): each stamp the Vale draws as a
// sprite, raw at 1× as the painter has it (its cast-shadow key left out: the bake keeps the shadow), and how often a
// whole painted Vale stands each one, so the commonest are drawn first. Needs a dev server. MAP=winter exports the
// Winterfold's (snow on every bough) to ours-winter/.
//   PORT=5294 node tools/gen-art/trees/export.mjs   ->  tools/gen-art/trees/ours/<id>.png, ours.json
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const map = process.env.MAP ?? 'vale';
const out = new URL(map === 'vale' ? './ours/' : `./ours-${map}/`, import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome` });
const p = await b.newPage();
p.on('pageerror', (e) => console.error('pageerror', e.message));
await p.goto(`http://localhost:${process.env.PORT ?? 5173}/?play=1&f=crown&e=horn&d=easy&map=${map}`);
await p.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 100 });
const res = await p.evaluate(async () => {
  const { SHADOW } = await import('/src/pixel/trees.ts');
  const t = game.view.terrain;
  t.paintAll();
  const count = t.spriteKinds.map(() => 0);
  for (const at of t.spriteAt.values()) for (let j = 0; j < at.length; j += 6) count[at[j]]++;
  return t.spriteKinds.map(({ id, st }, k) => {
    const { w, h } = st.pix;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d'),
      im = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const v = st.pix.px[i];
      if (!v || (v & 0xffffff) === SHADOW) continue;
      im.data[i * 4] = (v >> 16) & 255;
      im.data[i * 4 + 1] = (v >> 8) & 255;
      im.data[i * 4 + 2] = v & 255;
      im.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
    return { id, w, h, ax: st.ax, ay: st.ay, count: count[k], png: c.toDataURL('image/png').split(',')[1] };
  });
});
const meta = {};
for (const r of res.sort((a, b) => b.count - a.count)) {
  writeFileSync(`${out}${r.id}.png`, Buffer.from(r.png, 'base64'));
  meta[r.id] = { w: r.w, h: r.h, ax: r.ax, ay: r.ay, count: r.count };
}
writeFileSync(`${out}ours.json`, JSON.stringify(meta, null, 1) + '\n');
console.log(Object.entries(meta).map(([id, m]) => `${id} ${m.count}`).join('\n'));
await b.close();
