#!/usr/bin/env node
/**
 * Trodden yards and footpaths painted onto finished ground, for before/after checks of the terrain painter's edits
 * (`PixelTerrain.paintDirt`, `paintPath`): yards of every building size, two overlapping, one against a wood, and
 * paths between them, on the Vale's open middle, then every queued repaint finished.
 *
 *   node tools/audit/yard-plate.mjs <out dir> [--url http://localhost:5377]
 *
 * Writes day-3x, day-1x, night-3x, night-1x (.png, 1920×1080) and prints a hash of the whole painted terrain (colour
 * and canopy) and the softened wear map, which must match between two builds to the bit, plus what each edit cost
 * on the main thread. Without --url it serves dist/. Pair two runs' images with tools/audit/compare.py.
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
    await page.evaluate(() => window.game.view.terrain.paintAll());
    const r = await page.evaluate(
      async ([night, scale]) => {
        const g = window.game,
          t = g.view.terrain;
        g.revealMap(true);
        g.setPaused(true);
        g.rig.setZoom(scale);
        if (night) {
          g.time = 360 + 45 + 60;
          g.weather.tick(0);
        }
        const C = { x: 258, z: 220 };
        g.rig.jumpTo(C.x, C.z);
        const tx = Math.floor(C.x / 2),
          tz = Math.floor(C.z / 2);
        // each edit timed, then painted out before the next as the frames after it would (two yards placed in the same
        // frame paint from both yards' wear)
        const ms = [];
        const timed = (f) => {
          const t0 = performance.now();
          f();
          ms.push(performance.now() - t0);
          t.paintAll();
        };
        // a yard of each size, two overlapping, and paths between them
        timed(() => t.paintDirt(tx - 12, tz - 4, 2));
        timed(() => t.paintDirt(tx - 7, tz - 5, 3));
        timed(() => t.paintDirt(tx - 1, tz - 6, 4));
        timed(() => t.paintDirt(tx + 2, tz - 4, 3));
        timed(() => t.paintDirt(tx + 8, tz - 2, 2));
        timed(() => t.paintPath(C.x - 22, C.z + 4, C.x - 12, C.z - 4));
        timed(() => t.paintPath(C.x + 8, C.z - 6, C.x + 22, C.z + 8));
        // a few frames to draw them
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(ok))));
        const hash = (a) => {
          const u = new Uint32Array(a.buffer, a.byteOffset, a.byteLength >> 2);
          let h = 2166136261;
          for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619) >>> 0;
          return h.toString(16);
        };
        return { data: hash(t.data), canopy: hash(t.canopy), wear: hash(t.soft.wear), ms };
      },
      [night, scale],
    );
    if (!night && scale === 3) console.log(`terrain ${r.data} canopy ${r.canopy} soft wear ${r.wear}; edits ${r.ms.map((v) => v.toFixed(1)).join(' ')} ms`);
    await page.screenshot({ path: `${out}/${night ? 'night' : 'day'}-${scale}x.png` });
    await page.close();
  }
await browser.close();
served?.server.close();
