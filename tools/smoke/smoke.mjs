#!/usr/bin/env node
/**
 * Smoke test for the production build. Serves `dist/` (run `npm run build` first) the way a
 * static host does, then drives headless Chromium through every entry point:
 *
 *   startup to the first frame (the title and a game) · menu `/` · a game · spectate · the gallery · the war table (`) · `game.simulate(600)` ·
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
 * SMOKE_STARTUP_MS=<ms> caps the main thread's CPU time from navigation to the first drawn frame
 * (default 4500: CI's 2-core runner takes 1.5 s for the title and 2.0 for a game since docs/PERF.md's
 * startup work, 7.0 and 5.6 before it). SMOKE_ONLY=<regex> runs only the checks whose names match.
 */
import { chromium } from 'playwright-core';
import { serveDist, browserPath, CHROME_ARGS } from './serve.mjs';

const args = process.argv.slice(2);
const urlArg = args.includes('--url') ? args[args.indexOf('--url') + 1] : null;
const simMax = Number(process.env.SMOKE_SIM_MAX ?? 40);
const simGames = Number(process.env.SMOKE_SIM_GAMES ?? 2);
const detMin = Number(process.env.SMOKE_DETERMINISM_MIN ?? 6);
const startupMs = Number(process.env.SMOKE_STARTUP_MS ?? 4500);
const only = process.env.SMOKE_ONLY ? new RegExp(process.env.SMOKE_ONLY, 'i') : null;

const served = urlArg ? null : await serveDist();
const server = served?.server;
const base = (urlArg ?? served.url).replace(/\/$/, '');
const origin = new URL(base).origin;
const browser = await chromium.launch({
  executablePath: browserPath(),
  // software WebGL so the run is the same on a laptop and a GPU-less CI box
  args: CHROME_ARGS,
});
console.log(`smoke: ${base} · ${browser.version()}`);

const failures = [];
const t0 = Date.now();

/** Open a page and collect everything that counts as breakage while `fn` drives it. */
async function check(name, path, fn, timeout = 90_000, before = null) {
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
    await before?.(page);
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

/**
 * Startup to the first frame. The gate is the page's main-thread CPU time from navigation to its
 * first WebGL draw (a game's, for a game), read from a Chrome trace: wall time swings with whatever
 * else the machine runs, CPU time much less. AGENTS.md budgets about 3 s of wall time.
 */
const firstDraw = () => {
  const hook = (P) => {
    for (const f of ['drawArrays', 'drawElements']) {
      const o = P[f];
      P[f] = function (...a) {
        if (!window.__firstFrame && (!location.search.includes('play') || window.game)) {
          window.__firstFrame = performance.now();
          console.timeStamp('smoke-first-frame');
        }
        return o.apply(this, a);
      };
    }
  };
  hook(WebGL2RenderingContext.prototype);
  hook(WebGLRenderingContext.prototype);
};
async function startup(name, path) {
  await check(name, path, async (page) => {
    let trace;
    try {
      await page.waitForFunction(() => window.__firstFrame);
    } finally {
      trace = JSON.parse((await browser.stopTracing()).toString()).traceEvents;
    }
    const wall = await page.evaluate(() => window.__firstFrame);
    const mark = trace.find((e) => e.name === 'TimeStamp' && e.args?.data?.message === 'smoke-first-frame');
    const main = trace.find((e) => e.name === 'thread_name' && e.args.name === 'CrRendererMain' && e.pid === mark.pid);
    let cpu = 0;
    for (const e of trace) if (e.pid === mark.pid && e.tid === main.tid && e.name === 'RunTask' && e.ph === 'X' && e.ts <= mark.ts) cpu += (e.tdur ?? 0) / 1000;
    const line = `first frame at ${(wall / 1000).toFixed(1)}s wall, ${(cpu / 1000).toFixed(1)}s main-thread CPU (cap ${(startupMs / 1000).toFixed(1)}s)`;
    if (cpu > startupMs) throw new Error(`slow startup: ${line}`);
    return line;
  }, 90_000, async (page) => {
    await page.addInitScript(firstDraw);
    await browser.startTracing(page, { categories: ['toplevel', 'devtools.timeline', 'disabled-by-default-devtools.timeline'] });
  });
}
await startup('startup: title', '/');
await startup('startup: game', '/?play=1&f=crown&e=horn&d=normal');

await check('menu', '/', async (page) => {
  await page.waitForSelector('.title .start');
  await page.waitForSelector('.fe-map canvas', { state: 'attached' });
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
  // the war table: the ` key (Backquote) opens it and closes it
  await page.keyboard.press('Backquote');
  await frames(page);
  const open = await page.evaluate(() => window.table.open && getComputedStyle(window.table.canvas).display !== 'none');
  if (!open) throw new Error('war table did not open on Backquote');
  await page.keyboard.press('Backquote');
  await frames(page);
  if (await page.evaluate(() => window.table.open)) throw new Error('war table did not close on Backquote');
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
  // every instanced batch draws all it holds: three.js clamps a draw to the capacity it saw first, and a batch that
  // grew past it once drew only that for good (woods past their first 1,024 trees went bare, render/QuadBatch.ts)
  await page.waitForTimeout(600);
  await frames(page);
  const clipped = await page.evaluate(() => {
    const out = [];
    let most = 0;
    window.game.view.scene.traverse((o) => {
      const g = o.geometry;
      if (!o.visible || !g?.isInstancedBufferGeometry) return;
      most = Math.max(most, g.instanceCount);
      if (g._maxInstanceCount !== undefined && g.instanceCount > g._maxInstanceCount) out.push(`${g.instanceCount} held, ${g._maxInstanceCount} drawn (order ${o.renderOrder})`);
    });
    return { out, most };
  });
  if (clipped.out.length) throw new Error(`instanced batches clipped: ${clipped.out.join('; ')}`);
  return `simulate(600) in ${(ms / 1000).toFixed(1)}s, ${st.entities} entities, batches whole (largest ${clipped.most})`;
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
