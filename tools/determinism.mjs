#!/usr/bin/env node
/**
 * Determinism check in headless Chromium: loads `/?determinism=<minutes>` (src/determinism.ts), which
 * replays a recorded command log on the same seed and plays AI against AI twice, comparing state
 * hashes every second. Exits non-zero on any mismatch.
 *
 *   node tools/determinism.mjs [--minutes 5] [--seed 12345] [--url http://localhost:5206] [--f wild --e crown]
 *                              [--engines chromium,firefox,webkit]
 *
 * `--engines` runs the page in each browser engine and also requires every check's hash sequence to
 * match across them: that is what lets a Chrome player and a Firefox player share a match.
 *
 * Needs a server: `npx vite --port 5206 --strictPort` (or `npm run preview`).
 */
import { chromium, firefox, webkit } from 'playwright-core';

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
// browser engines to run in; with more than one, every check's hashes must also match across engines
const engines = flag('--engines', 'chromium').split(',');
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const { existsSync } = await import('node:fs');
const launchers = {
  chromium: () => chromium.launch({ ...(existsSync(exe) ? { executablePath: exe } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }),
  firefox: () => firefox.launch(),
  webkit: () => webkit.launch(),
};

async function runIn(engine) {
  const browser = await launchers[engine]();
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on('pageerror', (e) => console.error(`[${engine} pageerror] ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(`[${engine} console] ${m.text()}`);
  });
  await page.goto(`${base}/?determinism=${minutes}&seed=${seed}${fe}`);
  let last = '';
  const timer = setInterval(async () => {
    const s = await page
      .locator('.sim-progress')
      .textContent()
      .catch(() => '');
    if (s && s !== last) console.log(`  ${engine}: ${s}`);
    last = s ?? '';
  }, 2000);
  // a page error (say, no WebGL in this engine) fails the run at once instead of waiting forever
  const broken = new Promise((_, rej) => page.on('pageerror', (e) => rej(new Error(`${engine}: ${e.message}`))));
  try {
    await Promise.race([page.waitForFunction(() => window.determinismResult, null, { timeout: 0, polling: 1000 }), broken]);
  } catch (e) {
    clearInterval(timer);
    await browser.close();
    console.log(`FAIL ${e.message}`);
    process.exit(1);
  }
  clearInterval(timer);
  const out = await page.evaluate(() => ({ r: window.determinismResult, hashes: window.determinismHashes }));
  await browser.close();
  return out;
}

const t0 = Date.now();
let ok = true;
const runs = {};
for (const engine of engines) {
  const { r, hashes } = await runIn(engine);
  runs[engine] = hashes;
  for (const c of r.checks)
    console.log(
      `${c.ok ? 'PASS' : 'FAIL'} ${engines.length > 1 ? `[${engine}] ` : ''}${c.name}: ${c.frames} frames (${(c.frames / 3600).toFixed(1)} min), ${c.a.commands} commands, ${c.a.units} units alive, ${c.a.dead} deaths, ${c.a.ms} + ${c.b.ms} ms${c.firstMismatch === null ? '' : `; first mismatch at frame ${c.firstMismatch}`}`,
    );
  ok &&= r.ok;
}
// across engines: the same seed and commands must give the same state in every browser
for (const engine of engines.slice(1))
  for (const [name, a] of Object.entries(runs[engines[0]])) {
    const b = runs[engine][name] ?? [];
    const i = a.findIndex((h, k) => h !== b[k]);
    const same = i < 0 && a.length === b.length;
    ok &&= same;
    console.log(`${same ? 'PASS' : 'FAIL'} ${engines[0]} vs ${engine}, ${name}${same ? '' : `: first mismatch at frame ${(i + 1) * 60}`}`);
  }
console.log(`${ok ? 'PASS' : 'FAIL'} seed ${seed} in ${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(ok ? 0 : 1);
