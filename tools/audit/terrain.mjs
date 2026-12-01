#!/usr/bin/env node
/**
 * Terrain survey: finds one spot of each terrain feature on the map (cliff, river, ford, bridge,
 * marsh, mountain, road, forest edge, open meadow) and shoots it at 2× and 1×, in daylight, fog off.
 *
 *   node tools/audit/terrain.mjs outDir [--scales 2,1]
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const args = process.argv.slice(2);
const si = args.indexOf('--scales');
const scales = (si >= 0 ? args.splice(si, 2)[1] : '2,1').split(',').map(Number);
const out = args[0] ?? 'audit/terrain';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto((process.env.CROWN_URL ?? 'http://localhost:5201') + '/?play=1&f=crown&e=horn&d=normal&spectate=1');
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 60000 });
const spots = await p.evaluate(() => {
  const g = game;
  g.revealMap(true);
  // the map paints in background chunks: finish it now
  g.terrain.paintAll();
  g.renderer.setNight(0);
  g.renderer.setStorm(0);
  g.renderer.setNight = () => {};
  g.renderer.setStorm = () => {};
  document.querySelector('.hud').style.display = 'none';
  const m = g.map;
  const N = Math.round(Math.sqrt(m.ground.length));
  const find = (test) => {
    // the matching tile with the most matching neighbours (a good example, not a stray tile)
    let best = null;
    for (let z = 4; z < N - 4; z += 2)
      for (let x = 4; x < N - 4; x += 2) {
        if (!test(x, z)) continue;
        let s = 0;
        for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (test(x + dx, z + dz)) s++;
        if (!best || s > best.s) best = { x, z, s };
      }
    return best;
  };
  const G = (x, z) => m.ground[z * N + x];
  const near = (x, z, k, r = 3) => {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (G(x + dx, z + dz) === k) return true;
    return false;
  };
  const res = {
    cliff: find((x, z) => G(x, z) === 5),
    river: find((x, z) => G(x, z) === 3 && near(x, z, 0, 4)),
    ford: find((x, z) => G(x, z) === 6),
    bridge: find((x, z) => G(x, z) === 7),
    marsh: find((x, z) => G(x, z) === 8),
    mountain: find((x, z) => G(x, z) === 4),
    road: find((x, z) => G(x, z) === 1 && !near(x, z, 3, 3)),
    forest: find((x, z) => m.trees[z * N + x] && near(x, z, 0, 2) && !m.trees[(z + 2) * N + x]),
    meadow: find((x, z) => G(x, z) === 0 && !m.trees[z * N + x] && !near(x, z, 1, 4) && !near(x, z, 5, 4)),
  };
  return Object.fromEntries(Object.entries(res).filter(([, v]) => v).map(([k, v]) => [k, { x: v.x * 2 + 1, z: v.z * 2 + 1 }]));
});
for (const [name, s] of Object.entries(spots))
  for (const sc of scales) {
    await p.evaluate(([x, z, sc]) => {
      game.rig.r.setScale(sc);
      game.rig.zoom = sc;
      game.rig.jumpTo(x, z);
    }, [s.x, s.z, sc]);
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${out}/${name}-${sc}x.png` });
    console.log(`${out}/${name}-${sc}x.png`);
  }
await b.close();
