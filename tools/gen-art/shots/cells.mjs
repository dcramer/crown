// node tools/gen-art/shots/cells.mjs <dev server>: our shots at 1x, each cell as Shots.ts draws it, into src/<name>.png
import { chromium } from '../../../node_modules/playwright-core/index.mjs';
import { writeFileSync } from 'node:fs';
const url = process.argv[2] ?? 'http://localhost:5173';
const b = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome` });
const p = await b.newPage();
await p.goto(url + '/?gallery=pixel');
await p.waitForTimeout(3000);
const cells = await p.evaluate(async () => {
  const { loadMW, crop, sheet } = await import('/src/pixel/mw.ts');
  const { shotPix, motePix, MOTE_ORDER } = await import('/src/fx/factionFx.ts');
  await loadMW();
  const png = (pix) => pix.toCanvas().toDataURL('image/png');
  const out = {
    arrow: png(crop(sheet('arrow'), 16, 16, 16, 16)),
    spear: png(crop(sheet('spear'), 0, 0, 16, 16)),
    fireball: png(crop(sheet('fireball'), 0, 0, 16, 16)),
    axe: png(crop(sheet('axe'), 0, 0, 64, 16)),
    stones: png(shotPix()),
    motes: png(motePix()),
  };
  out.order = MOTE_ORDER;
  return out;
});
for (const [k, v] of Object.entries(cells)) if (k !== 'order') writeFileSync(new URL(`src/${k}.png`, import.meta.url), Buffer.from(v.split(',')[1], 'base64'));
console.log('motes', cells.order.join(','));
await b.close();
