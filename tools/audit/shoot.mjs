#!/usr/bin/env node
/**
 * One quick screenshot of any Crown URL, for iterating on a single sprite or panel.
 *
 *   node tools/audit/shoot.mjs '/?gallery=pixel&u=cavalry&f=both&scale=4' out.png [--eval 'js'] [--wait ms] [--full] [--size 1366x768]
 *
 * `--eval` runs in the page once `window.game` (or the gallery) is ready; `--full` grows the
 * viewport to the page's content (galleries).
 */
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const full = args.includes('--full');
if (full) args.splice(args.indexOf('--full'), 1);
const js = opt('--eval', '');
const wait = Number(opt('--wait', '600'));
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5201');
const [vw, vh] = opt('--size', '1920x1080').split('x').map(Number);
const [path, out] = args;
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: vw, height: vh } });
p.on('pageerror', (e) => console.error('pageerror:', e.message));
await p.goto(base + path);
if (path.includes('play=')) await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 60000 });
else if (path.includes('gallery')) await p.waitForFunction(() => document.querySelectorAll('#app canvas').length > 0, null, { timeout: 60000 });
else await p.waitForTimeout(2000);
if (js) await p.evaluate(js);
if (full) {
  const size = await p.evaluate(() => {
    for (const el of [document.documentElement, document.body, document.getElementById('app')]) el.style.cssText += ';overflow:visible;height:auto;position:static';
    const a = document.getElementById('app');
    return { width: Math.max(800, Math.ceil(a.scrollWidth) + 20), height: Math.ceil(a.scrollHeight) + 20 };
  });
  await p.setViewportSize(size);
}
await p.waitForTimeout(wait);
await p.screenshot({ path: out });
await b.close();
console.log(out);
