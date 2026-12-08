#!/usr/bin/env node
/**
 * Council wrought against the Empire, the same every run (Math.random seeded): masons, lobbers and Mangooses with two
 * Ingeneers among them, against militia and archers. Shot mid-fight, after it (everyone in it struck down at once, the
 * dead lying), and once the corpses have crumbled to what they leave on the ground (in real time: the corpses age on the
 * drawn frame's clock).
 *
 *   node tools/audit/wrought-plate.mjs <out dir> [--dist dir | --url http://localhost:5296] [--night] [--scale 3]
 *
 * Writes `mid.png`, `after.png`, `ground.png` (1920×1080, world only).
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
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
const dist = opt('--dist', null);
const scale = Number(opt('--scale', '3'));
const out = args[0];
mkdirSync(out, { recursive: true });
const served = url ? null : await serveDist(dist ? resolve(dist) : undefined);
const base = served ? served.url : url;

const browser = await chromium.launch({ executablePath: browserPath(), args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));
await page.routeWebSocket(/./, () => {});
await page.goto(`${base}/?play=1&f=crown&e=well&d=normal&spectate=1&map=vale&seed=4242`);
await page.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 50 });
await page.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
await page.evaluate(() => window.game.terrain.paintAll());
await page.evaluate(
  ([night, scale]) => {
    const g = window.game;
    g.revealMap(true);
    g.setPaused(true);
    g.ais.length = 0;
    g.rig.setZoom(scale);
    if (night) {
      g.time = 360 + 45 + 60;
      g.weather.tick(0);
    }
    let s = 991;
    Math.random = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
    const C = { x: 258, z: 220 };
    g.rig.jumpTo(C.x, C.z);
    const block = (key, team, f, x0, z0, n, cols = 4) => {
      const us = [];
      for (let i = 0; i < n; i++) us.push(g.spawnUnit(key, team, f, x0 + (i % cols) * 1.6, z0 + Math.floor(i / cols) * 1.6, 0));
      return us;
    };
    const well = [...block('melee', 1, 'well', C.x + 3, C.z - 6, 8), ...block('ranged', 1, 'well', C.x + 9, C.z - 6, 4, 2), ...block('cavalry', 1, 'well', C.x + 3, C.z + 2, 2, 2), ...block('worker', 1, 'well', C.x + 7, C.z + 2, 2, 2)];
    const crown = [...block('melee', 0, 'crown', C.x - 6, C.z - 6, 12), ...block('ranged', 0, 'crown', C.x - 12, C.z - 6, 6, 2)];
    well.forEach((u, i) => u.command({ type: 'attack', target: crown[i % crown.length] }));
    crown.forEach((u, i) => u.command({ type: 'attack', target: well[i % well.length] }));
  },
  [night, scale],
);
// the spectator's director goes after the biggest fight: put the camera back before each shot
const shoot = async (name) => {
  await page.evaluate((scale) => {
    window.game.rig.setZoom(scale);
    window.game.rig.jumpTo(258, 218);
  }, scale);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${out}/${name}.png` });
};
await page.evaluate(() => window.game.setPaused(false));
await page.waitForTimeout(4000);
await shoot('mid');
// a little more fighting, then everyone in it falls at once, so the dead lie together and the ground can be read
await page.waitForTimeout(4000);
await page.evaluate(() => {
  const g = window.game;
  for (const u of [...g.entities]) if (u.kind === 'unit' && !u.dead && u.team !== 8 && Math.abs(u.pos.x - 258) < 30 && Math.abs(u.pos.z - 220) < 30) u.damage(99999, null);
});
await page.waitForTimeout(2500);
await shoot('after');
// the corpses lie 20 s, then crumble to what they leave
await page.waitForTimeout(22500);
await shoot('ground');
await browser.close();
served?.server.close();
