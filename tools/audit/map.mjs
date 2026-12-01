#!/usr/bin/env node
/**
 * Map survey: one map at 1920×1080, fog off, in daylight. The war table (the whole map), then the south-west
 * hall, each of its approaches, and, on a map with a freezing mere, the mere by day and frozen.
 *
 *   node tools/audit/map.mjs outDir [--map winter] [--layout 0] [--scale 1] [--n 8]
 *
 * `--n` plays that many sides (a map for many players), every one an AI.
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const out = args[0] ?? 'audit/map';
const map = flag('--map', 'winter');
const layout = flag('--layout', '0');
const scale = Number(flag('--scale', '1'));
const n = flag('--n', '2');
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (e) => console.error('pageerror', e.message));
await p.goto(`${process.env.CROWN_URL ?? 'http://localhost:5201'}/?play=1&f=crown&e=horn&d=normal&spectate=1&map=${map}&layout=${layout}&n=${n}`);
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 60000 });
const t0 = Date.now();
const spots = await p.evaluate(() => {
  const g = game;
  g.revealMap(true);
  g.terrain.paintAll();
  g.renderer.setNight(0);
  g.renderer.setStorm(0);
  g.renderer.setNight = () => {};
  g.renderer.setStorm = () => {};
  const m = g.map;
  const N = 256;
  const s = m.starts[0];
  let ix = 0,
    iz = 0;
  const ice = m.shifts.find((s) => s.kind === 'mere')?.tiles ?? [];
  for (const i of ice) (ix += i % N), (iz += (i / N) | 0);
  const spots = { hall: { x: s.tx * 2 + 4, z: s.tz * 2 - 10 } };
  if (ice.length) spots.mere = { x: (ix / ice.length) * 2, z: (iz / ice.length) * 2 };
  return spots;
});
console.log(`painted in ${Date.now() - t0} ms`);
await p.evaluate(() => (document.querySelector('.hud').style.display = 'none'));
const shoot = async (name, x, z, sc = scale) => {
  await p.evaluate(([x, z, sc]) => {
    game.rig.r.setScale(sc);
    game.rig.zoom = sc;
    game.rig.jumpTo(x, z);
  }, [x, z, sc]);
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/${map}-${name}.png` });
  console.log(`${out}/${map}-${name}.png`);
};
await shoot('hall', spots.hall.x, spots.hall.z);
// the north gate: where the north road meets the spine (a point along the crease)
await shoot('gate', 116, 116 + 4);
if (spots.mere) {
  await shoot('mere-day', spots.mere.x, spots.mere.z);
  await p.evaluate(() => {
    game.time = 410;
    game.simulate(2);
    game.terrain.paintAll();
  });
  await shoot('mere-frozen', spots.mere.x, spots.mere.z);
}
// the whole map on the war table
await p.evaluate(() => {
  document.querySelector('.hud').style.display = '';
  game.hud.warTable?.toggle(true);
});
await p.waitForTimeout(1000);
await p.screenshot({ path: `${out}/${map}-table.png` });
console.log(`${out}/${map}-table.png`);
await b.close();
