#!/usr/bin/env node
/**
 * Map survey: one map at 1920×1080, fog off, in daylight. The war table (the whole map), then the south-west
 * hall, a point on the crease, and, on a map with ground that comes and goes (map.shifts), that ground both ways.
 * `--at x,z` (tiles, repeatable as x,z;x,z) adds close-ups.
 *
 *   node tools/audit/map.mjs outDir [--map winter] [--layout 0] [--scale 1] [--n 8]
 *
 * `--n` plays that many sides (a map for many players), every one an AI; absent, as many as the map holds at least.
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const out = args[0] ?? 'audit/map';
const map = flag('--map', 'winter');
const layout = flag('--layout', '0');
const scale = Number(flag('--scale', '1'));
const n = flag('--n', null);
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (e) => console.error('pageerror', e.message));
await p.goto(`${process.env.CROWN_URL ?? 'http://localhost:5201'}/?play=1&f=crown&e=horn&d=normal&spectate=1&map=${map}&layout=${layout}${n ? `&n=${n}` : ''}`);
// (the title's own battle behind the loading screen is a game too: wait for this map's)
await p.waitForFunction((id) => window.game && window.game.hud && window.game.opts.map === id, map, { timeout: 60000 });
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
  const sh = m.shifts[0];
  const ice = sh?.tiles ?? [];
  // the shifting tile nearest the middle of the map, so a scattered group (a tide's fords) shows one of its own
  let best = null;
  for (const i of ice) {
    const d = Math.hypot((i % N) - 128, ((i / N) | 0) - 128);
    if (!best || d < best.d) best = { d, i };
  }
  const spots = { hall: { x: s.tx * 2 + 4, z: s.tz * 2 - 10 } };
  if (best) spots.shift = { kind: sh.kind, x: (best.i % N) * 2, z: ((best.i / N) | 0) * 2 };
  return spots;
});
console.log(`${await p.evaluate(() => `${game.map.name}, ${game.players.length} sides`)}: painted in ${Date.now() - t0} ms`);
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
// a point on the crease
await shoot('crease', 116, 116 + 4);
for (const at of (flag('--at', '') || '').split(';').filter(Boolean)) {
  const [x, z] = at.split(',').map(Number);
  await shoot(`at-${x}-${z}`, x * 2, z * 2);
}
if (spots.shift) {
  // each kind's other state: the mere frozen at night, the tide in at high water, the wall down, a causeway
  // drained, a stair shut
  const other = { mere: 410, tide: 200, truce: 425, sluice: 305, slide: 305 }[spots.shift.kind] ?? 0;
  await shoot(`${spots.shift.kind}-start`, spots.shift.x, spots.shift.z);
  await p.evaluate((t) => {
    game.time = t;
    game.simulate(2);
    game.terrain.paintAll();
  }, other);
  await shoot(`${spots.shift.kind}-turned`, spots.shift.x, spots.shift.z);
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
