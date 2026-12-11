#!/usr/bin/env node
/**
 * A fixed plate of every shot in flight (src/fx/Shots.ts): arrows at several headings, a spear, the Town Sentry's fire
 * arrow, the Company's lead ball, a fireball, the thrown axe's frames, stones, a cannonball, the Lobber's shell and each
 * people's mote, laid among a few archers for scale. The game is paused and the shots are put straight into the
 * view's list, so two builds draw the same plate.
 *
 *   node tools/audit/shots-plate.mjs <out dir> [--url http://localhost:5377]
 *
 * Writes day-6x, day-3x, night-6x (.png, 1920×1080). Without --url it serves dist/. Pair two runs with
 * tools/audit/compare.py.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { serveDist, browserPath } from '../smoke/serve.mjs';

const args = process.argv.slice(2);
const out = args[0];
const served = args.includes('--url') ? null : await serveDist();
const base = served ? served.url : args[args.indexOf('--url') + 1];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: browserPath(), args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

for (const [night, scale] of [[false, 6], [false, 3], [true, 6]]) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));
  await page.goto(`${base}/?play=1&f=crown&e=horn&d=normal&spectate=1&map=vale&seed=4242`);
  await page.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 50 });
  await page.evaluate(() => window.game.terrain.paintAll());
  await page.evaluate(
    async ([night, scale]) => {
      const g = window.game;
      g.revealMap(true);
      const C = { x: 258, z: 220 };
      // a few archers of each side for scale, spawned before the pause and never moving
      for (let i = 0; i < 3; i++) {
        g.spawnUnit('ranged', 0, 'crown', C.x - 7, C.z - 2 + i * 1.5);
        g.spawnUnit('ranged', 1, 'coin', C.x + 7, C.z - 2 + i * 1.5);
      }
      g.setPaused(true);
      g.rig.setZoom(scale);
      if (night) {
        g.time = 360 + 45 + 60;
        g.weather.tick(0);
      }
      g.rig.jumpTo(C.x, C.z);
      const list = g.combat.flying;
      list.length = 0;
      const shot = (kind, dx, dz, attacker, rot = 0, t = 0.5) => list.push({ kind, pos: { x: C.x + dx, y: g.map.heightAt(C.x + dx, C.z + dz) + 1, z: C.z + dz }, t, rot, attacker });
      const unit = (faction, key) => ({ faction, key, kind: 'unit' });
      // row 1: shafts at several headings
      [0, 0.5, -0.5, Math.PI, 1.4].forEach((r, i) => shot('arrow', -5 + i * 1.6, -3, unit('crown', 'ranged'), r));
      shot('spear', 3.4, -3, unit('horn', 'ranged'), 0.2);
      shot('arrow', 5.2, -3, { faction: 'crown', key: 'hall', kind: 'building' }, -0.2);
      // row 2: the Company's lead balls, a fireball, the axe's four frames
      [0, 0.3].forEach((r, i) => shot('arrow', -5 + i * 1.6, -1, unit('coin', 'melee'), r));
      shot('fireball', -1.6, -1, unit('crown', 'caster'));
      for (let f = 0; f < 4; f++) shot('skull', 0 + f * 1.4, -1, unit('horn', 'siege'), 0, (f + 0.5) / 14);
      // row 3: stones, a cannonball, the Lobber's shell
      shot('boulder', -4, 1, unit('crown', 'siege'));
      shot('cannon', -2.4, 1, unit('coin', 'shearman'));
      shot('boulder', -0.8, 1, unit('well', 'siege'));
      // row 4: each people's mote
      ['crown', 'horn', 'wild', 'well', 'rime', 'coin'].forEach((f, i) => shot('bolt', -4 + i * 1.6, 3, unit(f, 'caster')));
      await new Promise((r) => setTimeout(r, 1500));
    },
    [night, scale],
  );
  await page.screenshot({ path: `${out}/${night ? 'night' : 'day'}-${scale}x.png` });
  await page.close();
}
await browser.close();
served?.server.close();
