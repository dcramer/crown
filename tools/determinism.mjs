#!/usr/bin/env node
/**
 * Determinism check in headless Chromium: loads `/?determinism=<minutes>` (src/determinism.ts), which
 * replays a recorded command log on the same seed and plays AI against AI twice, comparing state
 * hashes every second. Exits non-zero on any mismatch.
 *
 *   node tools/determinism.mjs [--minutes 5] [--seed 12345] [--url http://localhost:5206] [--f wild --e crown]
 *
 * Needs a server: `npx vite --port 5206 --strictPort` (or `npm run preview`).
 */
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = args.indexOf(name);
  return i < 0 ? dflt : args[i + 1];
};
const base = flag('--url', process.env.CROWN_URL ?? 'http://localhost:5206');
const minutes = flag('--minutes', '5');
const seed = flag('--seed', '12345');
// peoples for the AI-vs-AI half, e.g. --f wild --e crown
const fe = ['--f', '--e'].map((k) => flag(k, '')).map((v, i) => (v ? `&${'fe'[i]}=${v}` : '')).join('');
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;

const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') console.error(`[console] ${m.text()}`);
});
const t0 = Date.now();
await page.goto(`${base}/?determinism=${minutes}&seed=${seed}${fe}`);
let last = '';
const timer = setInterval(async () => {
  const s = await page
    .locator('.sim-progress')
    .textContent()
    .catch(() => '');
  if (s && s !== last) console.log(`  ${s}`);
  last = s ?? '';
}, 2000);
await page.waitForFunction(() => window.determinismResult, null, { timeout: 0, polling: 1000 });
clearInterval(timer);
const r = await page.evaluate(() => window.determinismResult);
await browser.close();
for (const c of r.checks)
  console.log(
    `${c.ok ? 'PASS' : 'FAIL'} ${c.name}: ${c.frames} frames (${(c.frames / 3600).toFixed(1)} min), ${c.a.commands} commands, ${c.a.units} units alive, ${c.a.dead} deaths, ${c.a.ms} + ${c.b.ms} ms${c.firstMismatch === null ? '' : `; first mismatch at frame ${c.firstMismatch}`}`,
  );
console.log(`${r.ok ? 'PASS' : 'FAIL'} seed ${r.seed} in ${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(r.ok ? 0 : 1);
