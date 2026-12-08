#!/usr/bin/env node
/**
 * Two Ward Generators (fx/Wards.ts) on open grass at the game's own zoom, Council soldiers inside and outside
 * their domes and a Lionguard file walking up from the south: by day and at night, idle and struck. The game is
 * paused, so two builds draw the same plate (the dome's pulse is caught where it stands at the shot).
 *
 *   node tools/audit/ward-plate.mjs <out dir> --url http://localhost:5281 [--map vale] [--strip]
 *
 * Writes day-idle, day-struck, night-idle, night-struck (.png, 1920×1080); --strip also writes four frames of the
 * idle domes 0.8 s apart on their clock (pulse-0 … pulse-3), for the pulse. --only day-idle,… takes just those.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const out = args[0];
const base = flag('--url', 'http://localhost:5281');
const map = flag('--map', 'vale');
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

const shots = [
  ['day-idle', false, false],
  ['day-struck', false, true],
  ['night-idle', true, false],
  ['night-struck', true, true],
];
const only = flag('--only', '');
for (const [name, night, struck] of shots) {
  if (only && !only.split(',').includes(name)) continue;
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));
  await page.goto(`${base}/?play=1&f=well&e=crown&d=easy&map=${map}&seed=4242`);
  await page.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 50 });
  await page.addStyleTag({ content: 'body *{visibility:hidden !important} #app > canvas:first-child{visibility:visible !important}' });
  await page.evaluate(
    ([night]) => {
      const g = window.game;
      g.view.terrain.paintAll();
      g.setPaused(true);
      g.revealMap(true);
      g.fog.update([]);
      if (night) {
        g.time = 360 + 45 + 60;
        g.weather.tick(0);
      }
      // an open stretch of grass near the middle (the perf scene's field)
      const C = { x: 258, z: 220 };
      const tx = Math.floor(C.x / 2),
        tz = Math.floor(C.z / 2);
      g.players[0].oil = 500;
      const stones = [g.spawnBuilding('wardstone', 0, 'well', tx - 10, tz - 2, true), g.spawnBuilding('wardstone', 0, 'well', tx + 1, tz, true)];
      for (const s of stones) s.shield = 1200;
      // a Ley Well behind them, so the grid powers both
      g.spawnBuilding('leywell', 0, 'well', tx - 4, tz - 6, true);
      // round each stone's centre
      const put = (s, key, team, f, x, z, face = 0) => g.spawnUnit(key, team, f, s.cx + x, s.cz + z, face);
      const [w, e] = stones;
      // inside the west dome, at its edge and just outside it
      put(w, 'melee', 0, 'well', -4, 1);
      put(w, 'ranged', 0, 'well', 3, 2);
      put(w, 'caster', 0, 'well', -2, 5);
      put(w, 'melee', 0, 'well', 5.5, 4.5);
      put(w, 'melee', 0, 'well', -9, 0);
      // inside the east dome and round it
      put(e, 'siege', 0, 'well', -3, 4);
      put(e, 'ranged', 0, 'well', 3, -1);
      put(e, 'melee', 0, 'well', 2, 4);
      put(e, 'cavalry', 0, 'well', 9, 3);
      // the Lionguard coming up from the south, one already under the east dome
      for (let k = 0; k < 5; k++) put(w, k % 2 ? 'ranged' : 'melee', 1, 'crown', 4 + k * 3.2, 11 + (k % 2), Math.PI);
      put(e, 'melee', 1, 'crown', -5, 5.5, Math.PI);
      g.rig.jumpTo((w.cx + e.cx) / 2, w.cz + 3);
      window.__stones = stones;
    },
    [night],
  );
  // a few drawn frames, so every look and the domes are up
  await page.waitForTimeout(900);
  if (struck)
    await page.evaluate(() => {
      const g = window.game;
      const [a, b] = window.__stones;
      b.shield = 900;
      for (const [s, dx, dz] of [
        [a, 2, 3],
        [b, -3, 4],
      ])
        g.view.fx.wardFlare(s, { x: s.cx + dx, y: 1.5, z: s.cz + dz });
    });
  await page.waitForTimeout(struck ? 140 : 0);
  await page.screenshot({ path: `${out}/${name}.png` });
  if (args.includes('--strip') && name === 'day-idle')
    for (let i = 0; i < 4; i++) {
      // (a paused game draws slowly, so the domes' clock is set rather than waited on)
      await page.evaluate((t) => {
        const w = window.game.view.fx.wards;
        if (w.time) w.time.value = t;
      }, i * 0.8);
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${out}/pulse-${i}.png` });
    }
  await page.close();
}
await browser.close();
