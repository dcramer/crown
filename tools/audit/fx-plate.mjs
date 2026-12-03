#!/usr/bin/env node
/**
 * A fixed plate of ground marks and hit flashes for before/after captures of the effects that draw them
 * (src/fx/Effects.ts decals, src/fx/factionFx.ts blows and deaths): blood of every size, scorches, bones, rubble,
 * marks heaped on each other, a fading stain, and each people's hit and death flash at several frames. The game
 * is paused and Math.random seeded, so two builds draw the same plate.
 *
 *   node tools/audit/fx-plate.mjs <out dir> [--url http://localhost:5377]
 *
 * Writes day-3x, day-1x, night-3x, night-1x (.png, 1920×1080). Without --url it serves dist/. Pair two runs
 * with tools/audit/compare.py.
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

for (const night of [false, true])
  for (const scale of [3, 1]) {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));
    await page.goto(`${base}/?play=1&f=crown&e=horn&d=normal&spectate=1&map=vale&seed=4242`);
    await page.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 50 });
    await page.evaluate(() => window.game.terrain.paintAll());
    await page.evaluate(
      async ([night, scale]) => {
        const g = window.game;
        g.revealMap(true);
        g.setPaused(true);
        g.rig.setZoom(scale);
        if (night) {
          g.time = 360 + 45 + 60;
          g.weather.tick(0);
        }
        let s = 12345;
        Math.random = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
        const fx = g.view.fx;
        // an open stretch of grass near the middle (the perf scene's field)
        const C = { x: 258, z: 220 };
        g.rig.jumpTo(C.x, C.z);
        const at = (dx, dz) => ({ x: C.x + dx, y: g.map.heightAt(C.x + dx, C.z + dz), z: C.z + dz });
        // the first marks, then 26 s on: a 32 s stain is fading (its alpha 0.64), a scorch has gone under the alpha test
        fx.blood(at(-12, -8), 0.9, 32);
        fx.blood(at(-9, -8), 2.2, 32);
        fx.scorch(at(-6, -8), 1.2);
        fx.bones(at(-3, -8));
        fx.update(26);
        // (the birds and leaves drew on the stream in that update as many times as the frames before left them)
        s = 54321;
        // every size of stain, scorch and rubble in rows
        [0.7, 0.8, 0.9, 1, 1.1, 1.6, 2.2, 2.4, 3.2].forEach((sz, i) => fx.blood(at(-16 + i * 3.2, -3), sz, 50));
        [1.2, 3, 6, 9].forEach((sz, i) => fx.scorch(at(-14 + i * 7, 3), sz));
        fx.bones(at(14, 3));
        fx.bones(at(16, 3.5));
        // a heap: stains, a scorch and bones over each other, north to south and at one depth
        for (let i = 0; i < 14; i++) fx.blood(at(8 + (i % 5) * 0.5, -9 + Math.floor(i / 5) * 0.6), 0.7 + (i % 4) * 0.15, 50);
        fx.scorch(at(9, -8.4), 1.2);
        fx.bones(at(9.5, -8.2));
        for (let i = 0; i < 4; i++) fx.blood(at(13, -8), 1 + i * 0.3, 50);
        // hits and deaths through the public calls, so any build draws them: each people's blow on each stuff (a
        // build without stuffs ignores it) and each people's death, caught at different frames
        const peoples = ['crown', 'horn', 'wild', 'well', 'rime', 'coin'];
        const stuffs = ['flesh', 'mail', 'plate', 'chitin', 'wood', 'stone'];
        for (let k = 0; k < 6; k++) {
          fx.death(at(-9 + k * 3.6, -18), peoples[k]);
          fx.fsprites.update(0.1);
        }
        for (let k = 0; k < 12; k++) {
          const p = at(-16 + k * 3, -14);
          p.y += 1;
          fx.hit(p, false, peoples[k % 6], stuffs[(k + Math.floor(k / 6)) % 6]);
          fx.fsprites.update(0.025);
        }
        // rubble last: a build that makes a texture per rubble draws on Math.random for its uuid, and would turn every
        // mark after it differently
        fx.rubble(at(-14, 11), 4, 'crown');
        fx.rubble(at(-6, 11), 6, 'horn');
        fx.rubble(at(4, 11), 8, 'wild');
        fx.rubble(at(14, 11), 6, 'rime');
        // a few frames for everything to be drawn
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(ok))));
      },
      [night, scale],
    );
    await page.screenshot({ path: `${out}/${night ? 'night' : 'day'}-${scale}x.png` });
    await page.close();
  }
await browser.close();
served?.server.close();
