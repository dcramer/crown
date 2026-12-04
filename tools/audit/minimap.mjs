#!/usr/bin/env node
/**
 * The minimap on every map: the canvas as the HUD draws it at 1080p, the whole map seen (`reveal`) and as a side
 * really sees it half a minute in (`fog`), by day and at night, plus one real HUD screenshot each way. Times
 * `drawMinimap` (the whole draw on its timer) and `renderTerrain` (the ground's resample) in the page.
 *
 *   node tools/audit/minimap.mjs out/ --url http://localhost:5281 [--maps winter,vale] [--cb]
 *
 * `--cb` turns the colour-blind palette on. Writes `<map>-{reveal,fog,night}.png` (the canvas, 1:1),
 * `<map>-hud-{day,night}.png` and `minimap.json` (timings). `minimap-sheet.py` measures and lays out the sheet.
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const flag = (n) => {
  const i = args.indexOf(n);
  if (i < 0) return false;
  args.splice(i, 1);
  return true;
};
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5281');
const maps = opt('--maps', 'vale,winter,march,waste,crown,ring,moot,longice,mire,tithe,wheel,hearth,sherds').split(',');
const cb = flag('--cb');
const out = args[0] ?? 'audit/minimap';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } });
await ctx.addInitScript((cb) => {
  try {
    localStorage.setItem('crown.settings.v1', JSON.stringify({ colourBlind: cb }));
  } catch {}
}, cb);
const results = {};
const save = async (p, name) => {
  // a few frames first: the minimap shows what the view has posed (view.shown)
  await p.waitForTimeout(400);
  const url = await p.evaluate(() => {
    hud.drawMinimap();
    return hud.mini.toDataURL('image/png');
  });
  writeFileSync(`${out}/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
};
for (const map of maps) {
  const p = await ctx.newPage();
  p.on('pageerror', (err) => console.error('pageerror:', err.message));
  await p.routeWebSocket(/./, () => {});
  await p.goto(`${base}/?play=1&f=crown&e=horn&d=easy&seed=7&map=${map}`);
  await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
  // the painter finished, half a minute played (the AI's men out, some ground explored), then held still; a
  // diagonal of the local side's men, a foe's and beasts across the map, so the dots are judged on woods,
  // snow, water and road alike
  await p.evaluate(() => {
    const g = game;
    g.view.terrain.paintAll();
    g.simulate(30);
    const foe = g.players.findIndex((q, t) => t !== g.localTeam && !g.allied(g.localTeam, t));
    for (let i = 1; i < 16; i++) {
      const x = i * 32,
        z = 512 - i * 32;
      try {
        g.spawnUnit('melee', g.localTeam, g.players[g.localTeam].faction, x, z, 0);
        g.spawnUnit('melee', foe, g.players[foe].faction, x + 10, z + 10, 0);
        g.spawnUnit('critter', 8, 'neutral', x - 10, z - 10, 0);
      } catch {}
    }
    g.setPaused(true);
  });
  await p.evaluate(() => game.revealMap(true));
  await save(p, `${map}-reveal`);
  await p.evaluate(() => game.revealMap(false));
  await save(p, `${map}-fog`);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/${map}-hud-day.png` });
  const t = await p.evaluate(() => {
    const h = hud;
    for (let i = 0; i < 20; i++) h.drawMinimap();
    let t0 = performance.now();
    for (let i = 0; i < 200; i++) h.drawMinimap();
    const draw = (performance.now() - t0) / 200;
    t0 = performance.now();
    for (let i = 0; i < 40; i++) h.renderTerrain();
    const terrain = (performance.now() - t0) / 40;
    return { draw, terrain, size: h.mini.width };
  });
  await p.evaluate(() => {
    game.time = 360 + 45 + 60;
    game.weather.tick(0);
    game.revealMap(true);
  });
  await save(p, `${map}-night`);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/${map}-hud-night.png` });
  results[map] = t;
  console.log(map, JSON.stringify(t));
  await p.close();
}
writeFileSync(`${out}/minimap.json`, JSON.stringify(results, null, 1));
await b.close();
