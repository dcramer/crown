#!/usr/bin/env node
/**
 * Hits, blood and powder smoke in a crowd, the same every run: four fights on an open field (Empire against Gnash
 * hand to hand, Night Elms against Council wrought, a Company gun line and its Ribald against a Rimeswarm rush, Empire
 * archers and Gnash riders at a burning barracks), with Math.random seeded, then shot four times a
 * tenth of a second apart once the blows are falling (in real time, so two runs differ a little).
 *
 *   node tools/audit/melee-plate.mjs <out dir> [--url http://localhost:5441] [--night] [--scale 3]
 *
 * Writes `<scale>x-f<n>.png` (1920×1080, world only). Pair two runs with tools/audit/compare.py.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { serveDist, browserPath } from '../smoke/serve.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const night = args.includes('--night');
if (night) args.splice(args.indexOf('--night'), 1);
const url = opt('--url', null);
const scale = Number(opt('--scale', '3'));
const out = args[0];
mkdirSync(out, { recursive: true });
const served = url ? null : await serveDist();
const base = served ? served.url : url;

const browser = await chromium.launch({ executablePath: browserPath(), args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));
await page.routeWebSocket(/./, () => {});
await page.goto(`${base}/?play=1&f=crown&e=coin&d=normal&spectate=1&map=vale&seed=4242`);
await page.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 50 });
await page.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
await page.evaluate(() => window.game.terrain.paintAll());
await page.evaluate(
  ([night, scale]) => {
    const g = window.game;
    g.revealMap(true);
    g.setPaused(true);
    // no generals: the plate's armies do only what it tells them
    g.ais.length = 0;
    g.rig.setZoom(scale);
    if (night) {
      g.time = 360 + 45 + 60;
      g.weather.tick(0);
    }
    let s = 777;
    Math.random = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
    const C = { x: 258, z: 220 };
    g.rig.jumpTo(C.x, C.z);
    const block = (key, team, f, x0, z0, n, cols = 4) => {
      const us = [];
      for (let i = 0; i < n; i++) us.push(g.spawnUnit(key, team, f, x0 + (i % cols) * 1.6, z0 + Math.floor(i / cols) * 1.6, 0));
      return us;
    };
    const fight = (a, b) => {
      a.forEach((u, i) => u.command({ type: 'attack', target: b[i % b.length] }));
      b.forEach((u, i) => u.command({ type: 'attack', target: a[i % a.length] }));
    };
    // hand to hand: the Empire's militia and the Gnash's conscripts
    fight(block('melee', 0, 'crown', C.x - 30, C.z - 14, 8), block('melee', 1, 'horn', C.x - 21, C.z - 14, 8));
    // wood against stone: Night Elm druids and Council masons
    fight(block('melee', 0, 'wild', C.x + 6, C.z - 14, 8), block('melee', 1, 'well', C.x + 15, C.z - 14, 8));
    // a Company gun line and its Ribald, a Rimeswarm rush coming on
    const guns = [...block('melee', 0, 'coin', C.x - 32, C.z + 6, 8), ...block('ribald', 0, 'coin', C.x - 30, C.z + 11, 1)];
    fight(guns, block('melee', 1, 'rime', C.x - 18, C.z + 6, 10, 5));
    // archers and riders at a barracks: arrows into flesh, axes into timber
    const bar = g.spawnBuilding('barracks', 1, 'horn', Math.floor((C.x + 18) / 2), Math.floor((C.z + 4) / 2), true);
    const riders = block('cavalry', 0, 'crown', C.x + 8, C.z + 6, 4, 2);
    for (const u of riders) u.command({ type: 'attack', target: bar });
    fight(block('ranged', 0, 'crown', C.x + 4, C.z + 12, 6, 3), block('melee', 1, 'horn', C.x + 14, C.z + 14, 6, 3));
  },
  [night, scale],
);
// the fight runs in real time (the Company's smoke is drawn from the shots in flight each drawn frame, which a
// stepped game skips): a second and a half for the lines to close, then four frames a tenth of a second apart
await page.evaluate(() => window.game.setPaused(false));
await page.waitForTimeout(1500);
for (let f = 0; f < 4; f++) {
  if (f) await page.waitForTimeout(100);
  await page.screenshot({ path: `${out}/${scale}x-f${f}.png` });
}
await browser.close();
served?.server.close();
