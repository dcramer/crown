#!/usr/bin/env node
/**
 * The home screen (the match setup) at two sizes, 1920×1080 and 1280×720: as it first opens, and set
 * up for four in two teams.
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
// four seats in two teams: you and a computer, against a computer and a friend's open seat
const FOUR = JSON.stringify({
  map: 'ring',
  n: 4,
  seats: [
    { who: 'you', f: 'crown', team: 1 },
    { who: 'hard', f: 'horn', team: 2 },
    { who: 'normal', f: 'wild', team: 1 },
    { who: 'open', f: 'any', team: 2 },
    ...Array.from({ length: 4 }, () => ({ who: 'normal', f: 'any', team: 0 })),
  ],
});
for (const [w, h] of [[1920, 1080], [1280, 720]]) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto(base + '/');
  await p.evaluate(() => localStorage.removeItem('crown.match'));
  await p.reload();
  await p.waitForSelector('.title .start', { timeout: 90000 });
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `${out}/${tag}-home-${w}.png` });
  await p.evaluate((s) => localStorage.setItem('crown.match', s), FOUR);
  await p.reload();
  await p.waitForSelector('.title .start', { timeout: 90000 });
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `${out}/${tag}-four-${w}.png` });
  await p.evaluate(() => localStorage.removeItem('crown.match'));
  await p.close();
}
await browser.close();
