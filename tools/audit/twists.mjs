#!/usr/bin/env node
/**
 * Each map twist at the default 3× zoom, in both its states: the Winterfold's mere and the Long
 * Ice (thawed, frozen), the Drowned March's fords (low, high water), the Wheelfen's causeways, the
 * Sherds' sliding canyons, the Tithefields' truce, the Cinderwaste's vents (at rest, bursting) and
 * the Mirefields' bog lights. Captures for docs/art-audit/world/.
 *
 *   node tools/audit/twists.mjs out/ [--only winter,march] [--url http://localhost:5271]
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5271');
const only = opt('--only', '');
const out = args[0] ?? 'audit/twists';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

/** [map, shift kind or 'vents' / 'wisps'] */
const TWISTS = [
  ['winter', 'mere'],
  ['longice', 'thin'],
  ['march', 'tide'],
  ['wheel', 'sluice'],
  ['sherds', 'slide'],
  ['tithe', 'truce'],
  ['waste', 'vents'],
  ['mire', 'wisps'],
];

for (const [map, kind] of TWISTS) {
  if (only && !only.split(',').includes(map)) continue;
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (e) => console.error('pageerror:', e.message));
  try {
    await p.goto(`${base}/?play=1&f=crown&e=horn&d=easy&seed=7&map=${map}`);
    await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 90000 });
    // a second or two of play, so the twist systems exist
    await p.evaluate(() => {
      game.revealMap(true);
      game.rig.r.setScale(3);
      game.rig.zoom = 3;
      game.simulate(2);
    });
    const at = await p.evaluate((kind) => {
      const g = game,
        s = g.sites;
      if (kind === 'vents') {
        const v = g.map.vents[0];
        return v ? { x: v.tx * 2 + 1, z: v.tz * 2 + 1 } : null;
      }
      if (kind === 'wisps') {
        const l = s.wisps?.lights?.[0];
        return l ? { x: l.x, z: l.z } : null;
      }
      const grp = s.shifts?.groups?.find((q) => q.kind === kind);
      if (!grp) return null;
      const N = Math.round(Math.sqrt(g.map.ground.length));
      const t = grp.tiles[Math.floor(grp.tiles.length / 2)];
      window.__grp = grp;
      return { x: (t % N) * 2 + 1, z: Math.floor(t / N) * 2 + 1 };
    }, kind);
    if (!at) {
      console.log(map, kind, 'not found');
      await p.close();
      continue;
    }
    await p.evaluate(({ x, z }) => {
      game.setPaused(true);
      game.rig.jumpTo(x, z);
    }, at);
    await p.waitForTimeout(1500);
    await p.screenshot({ path: `${out}/twist-${map}-a.png` });
    // the other state
    await p.evaluate((kind) => {
      const g = game;
      g.setPaused(false);
      if (kind === 'vents') {
        const v = g.sites.vents;
        v.pair = 0;
        v.burst = g.time + 0.3;
        g.simulate(1.2);
      } else if (kind === 'wisps') g.simulate(3);
      else {
        __grp.set(g, !__grp.open);
        const N = Math.round(Math.sqrt(g.map.ground.length));
        const xs = __grp.tiles.map((t) => t % N),
          zs = __grp.tiles.map((t) => Math.floor(t / N));
        g.terrain.repaintSoon(Math.min(...xs) - 2, Math.min(...zs) - 2, Math.max(...xs) + 2, Math.max(...zs) + 2);
        g.simulate(0.3);
      }
      g.setPaused(true);
    }, kind);
    await p.waitForTimeout(2500);
    await p.screenshot({ path: `${out}/twist-${map}-b.png` });
    console.log(map, kind);
  } catch (e) {
    console.log(map, 'fail', e.message.slice(0, 100));
  }
  await p.close();
}
await browser.close();
