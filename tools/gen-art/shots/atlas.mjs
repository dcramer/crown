// node tools/gen-art/shots/atlas.mjs <dev server> <out.png>: the shots atlas exactly as a running game holds it (Shots.ts)
import { chromium } from '../../../node_modules/playwright-core/index.mjs';
import { writeFileSync } from 'node:fs';
const [url, out] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage();
await p.goto(url + '/?play=1&f=crown&e=horn&d=easy&seed=7');
await p.waitForFunction(() => window.game?.frameNo > 2, null, { timeout: 120000 });
const data = await p.evaluate(() => {
  let found = null;
  window.game.view.scene.traverse((o) => {
    const m = o.material?.uniforms?.map?.value;
    const img = m?.image;
    if (!found && img && img.width && img.height && img.width === img.height * 4 && o.material.uniforms.uOpacity) found = img.toDataURL('image/png');
  });
  return found;
});
if (!data) throw new Error('no shots atlas in the scene');
writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
await b.close();
