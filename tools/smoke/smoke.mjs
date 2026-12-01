#!/usr/bin/env node
/**
 * Smoke test for the production build. Serves `dist/` (run `npm run build` first) the way a
 * static host does, then drives headless Chromium through every entry point:
 *
 *   menu `/` · a game · spectate · the gallery · the war table (Tab) · `game.simulate(600)` ·
 *   a two-game balance sim that must leave `window.simResults` · the determinism check
 *   (`/?determinism`, src/determinism.ts: a command-log replay and AI vs AI on one seed must hash
 *   the same every second).
 *
 * A page error, an uncaught rejection or a failed same-origin request fails the run.
 *
 *   npm run smoke                      # serve dist/ on a free port and test it
 *   node tools/smoke/smoke.mjs --url https://example.vercel.app   # test a live deploy instead
 *
 * Vercel previews sit behind deployment protection: set VERCEL_BYPASS to the project's
 * "Protection Bypass for Automation" secret to test one with --url.
 *
 * Env: CHROME=<path> picks the browser (default: the local playwright cache if present, else
 * playwright's own Chromium, which CI installs). SMOKE_SIM_MAX=<minutes> caps each sim game
 * (default 40). SMOKE_SIM_GAMES=<n> (default 2). SMOKE_DETERMINISM_MIN=<minutes> per run (default 6, long enough for fights).
 * SMOKE_ONLY=<regex> runs only the checks whose names match.
 */
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(import.meta.url), '../../..');
const dist = join(root, 'dist');
const args = process.argv.slice(2);
const urlArg = args.includes('--url') ? args[args.indexOf('--url') + 1] : null;
const simMax = Number(process.env.SMOKE_SIM_MAX ?? 40);
const simGames = Number(process.env.SMOKE_SIM_GAMES ?? 2);
const detMin = Number(process.env.SMOKE_DETERMINISM_MIN ?? 6);
const only = process.env.SMOKE_ONLY ? new RegExp(process.env.SMOKE_ONLY, 'i') : null;

// --- a minimal static host: files only, no SPA fallback, like Vercel serving dist/ ---------
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.webm': 'video/webm',
};
function serve() {
  if (!existsSync(join(dist, 'index.html'))) {
    console.error('dist/index.html is missing: run `npm run build` first');
    process.exit(2);
  }
  const server = createServer((req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(dist, path));
    if (!file.startsWith(dist) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)));
}

// --- browser ----------------------------------------------------------------------------
function browserPath() {
  if (process.env.CHROME) return process.env.CHROME;
  const local = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
  if (!process.env.CI && existsSync(local)) return local;
  return undefined; // playwright's own download
}

const server = urlArg ? null : await serve();
const base = (urlArg ?? `http://127.0.0.1:${server.address().port}`).replace(/\/$/, '');
const origin = new URL(base).origin;
const browser = await chromium.launch({
  executablePath: browserPath(),
  // software WebGL so the run is the same on a laptop and a GPU-less CI box
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
console.log(`smoke: ${base} · ${browser.version()}`);

const failures = [];
const t0 = Date.now();

/** Open a page and collect everything that counts as breakage while `fn` drives it. */
async function check(name, path, fn, timeout = 90_000) {
  if (only && !only.test(name)) return;
  const start = Date.now();
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    extraHTTPHeaders: process.env.VERCEL_BYPASS ? { 'x-vercel-protection-bypass': process.env.VERCEL_BYPASS } : undefined,
  });
  const problems = [];
  // a page error fails the check at once instead of waiting out the timeout
  let broke;
  const broken = new Promise((_, rej) => (broke = rej));
  broken.catch(() => {});
  page.on('pageerror', (e) => {
    problems.push(`page error: ${e.message}`);
    broke(new Error('aborted after page error'));
  });
  page.on('requestfailed', (r) => {
    if (r.url().startsWith(origin)) problems.push(`request failed: ${r.url()} (${r.failure()?.errorText})`);
  });
  page.on('response', (r) => {
    if (r.url().startsWith(origin) && r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(`    [console.error] ${m.text().slice(0, 200)}`);
  });
  page.setDefaultTimeout(timeout);
  let detail = '';
  try {
    await page.goto(base + path, { waitUntil: 'load' });
    detail = (await Promise.race([fn(page), broken])) ?? '';
    await page.waitForTimeout(300); // let any trailing async error land
  } catch (e) {
    const msg = String(e.message ?? e).split('\n')[0];
    if (!problems.length || msg !== 'aborted after page error') problems.push(msg);
  }
  await page.close();
  const secs = ((Date.now() - start) / 1000).toFixed(1);
  if (problems.length) {
    failures.push(name);
    console.log(`FAIL ${name} (${secs}s)`);
    for (const p of problems) console.log(`    ${p}`);
  } else console.log(`ok   ${name} (${secs}s)${detail ? ` · ${detail}` : ''}`);
}

const gameReady = (page) => page.waitForFunction(() => window.game && window.game.hud && window.game.state === 'playing');
/** A few real animation frames, so the renderer runs on whatever state we just made. */
const frames = (page, n = 10) =>
  page.evaluate((n) => new Promise((r) => {
    let i = 0;
    const f = () => (++i >= n ? r() : requestAnimationFrame(f));
    requestAnimationFrame(f);
  }), n);

await check('menu', '/', async (page) => {
  await page.waitForSelector('.title .menu-panel .go');
  await page.waitForSelector('.keyart .ka-champ', { state: 'attached' });
  await frames(page);
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return { cinzel: document.fonts.check('800 32px Cinzel'), alegreya: document.fonts.check('500 16px "Alegreya Sans"') };
  });
  if (!fonts.cinzel || !fonts.alegreya) throw new Error(`fonts not loaded: ${JSON.stringify(fonts)}`);
  return 'fonts ok';
});

await check('game + war table + simulate(600)', '/?play=1&f=crown&e=horn&d=normal', async (page) => {
  await gameReady(page);
  await frames(page);
  // the war table: Tab opens it, Tab closes it
  await page.keyboard.press('Tab');
  await frames(page);
  const open = await page.evaluate(() => window.table.open && getComputedStyle(window.table.canvas).display !== 'none');
  if (!open) throw new Error('war table did not open on Tab');
  await page.keyboard.press('Tab');
  await frames(page);
  if (await page.evaluate(() => window.table.open)) throw new Error('war table did not close on Tab');
  // ten minutes of game time, then draw the result
  const before = await page.evaluate(() => window.game.time);
  const ms = await page.evaluate(() => {
    const s = performance.now();
    window.game.simulate(600);
    return performance.now() - s;
  });
  await frames(page);
  const st = await page.evaluate(() => ({ time: window.game.time, entities: window.game.entities.length }));
  if (st.time - before < 599) throw new Error(`simulate(600) only advanced ${st.time - before}s`);
  return `simulate(600) in ${(ms / 1000).toFixed(1)}s, ${st.entities} entities`;
}, 180_000);

await check('spectate', '/?play=1&f=crown&e=horn&d=normal&spectate=1', async (page) => {
  await gameReady(page);
  await frames(page);
  await page.evaluate(() => window.game.simulate(60));
  await frames(page);
});

// bare `/?gallery` draws nothing until asked; it only has to come up clean
await check('gallery', '/?gallery', async (page) => {
  await page.waitForFunction(() => document.getElementById('app').style.display === 'flex');
});
// every unit and building, both factions: exercises the whole sprite pipeline
await check('gallery (all units + buildings)', '/?gallery&u=all&b=all', async (page) => {
  await page.waitForFunction(() => document.querySelectorAll('#app canvas').length > 0);
  return `${await page.evaluate(() => document.querySelectorAll('#app canvas').length)} sprites`;
});

await check(`balance sim (${simGames} games, max ${simMax} min)`, `/?sim=${simGames}&max=${simMax}`, async (page) => {
  await page.waitForFunction((n) => window.simResults && window.simResults.length >= n, simGames, { polling: 1000, timeout: 240_000 });
  const rs = await page.evaluate(() => window.simResults);
  for (const r of rs) if (!(r.minutes > 0) || r.sides?.length !== 2) throw new Error(`malformed sim result: ${JSON.stringify(r).slice(0, 200)}`);
  return rs.map((r) => `${r.winner ?? 'time limit'} @ ${r.minutes.toFixed(1)}m`).join(', ');
}, 300_000);

await check(`determinism (${detMin} min, seed 12345)`, `/?determinism=${detMin}&seed=12345`, async (page) => {
  await page.waitForFunction(() => window.determinismResult, null, { polling: 1000, timeout: 300_000 });
  const r = await page.evaluate(() => window.determinismResult);
  const lines = r.checks.map((c) => `${c.name}: ${c.ok ? 'same' : `differs at frame ${c.firstMismatch}`} (${c.frames} frames, ${c.a.dead} deaths)`);
  if (!r.ok) throw new Error(`not deterministic: ${lines.join('; ')}`);
  return lines.join('; ');
}, 330_000);

await browser.close();
server?.close();
const total = ((Date.now() - t0) / 1000).toFixed(1);
if (failures.length) {
  console.log(`\nsmoke FAILED (${failures.length}): ${failures.join(', ')} · ${total}s`);
  process.exit(1);
}
console.log(`\nsmoke passed · ${total}s`);
