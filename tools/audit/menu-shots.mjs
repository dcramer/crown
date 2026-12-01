#!/usr/bin/env node
/**
 * The front end at two sizes: the main menu and the skirmish setup, 1920×1080 and 1280×720.
 *
 *   node tools/audit/menu-shots.mjs [--url http://localhost:5204] [--out dir] [--tag before]
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const base = arg('--url', 'http://localhost:5204');
const out = arg('--out', 'shots');
const tag = arg('--tag', 'menu');
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
for (const [w, h] of [[1920, 1080], [1280, 720]]) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto(base + '/');
  await p.waitForSelector('.title [data-m=skirmish]', { timeout: 90000 });
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `${out}/${tag}-title-${w}.png` });
  // the skirmish setup, where there is one
  if (await p.$('.title [data-m=skirmish]')) {
    await p.click('.title [data-m=skirmish]');
    await p.waitForTimeout(1200);
    await p.screenshot({ path: `${out}/${tag}-skirmish-${w}.png` });
    await p.keyboard.press('Escape');
    await p.click('.title [data-m=multiplayer]');
    await p.waitForTimeout(800);
    await p.screenshot({ path: `${out}/${tag}-multiplayer-${w}.png` });
  }
  await p.close();
}
await browser.close();
