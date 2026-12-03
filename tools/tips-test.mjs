#!/usr/bin/env node
/**
 * The one-time tips (src/ui/Tips.ts), in headless Chromium: each appears exactly once in a normal
 * game when its moment comes (a village in sight, nightfall, a raid on the works, out of supply), and
 * not again after a reload.
 *
 *   npx vite --port 5204 &            # any dev server
 *   CROWN_URL=http://localhost:5204 node tools/tips-test.mjs
 */
import { chromium } from 'playwright-core';

const base = process.env.CROWN_URL ?? 'http://localhost:5204';
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

let failed = false;
const log = (...a) => console.log(...a);
const fail = (msg) => {
  failed = true;
  console.error('FAIL:', msg);
};
const ev = (fn, arg) => page.evaluate(fn, arg);

await page.goto(base + '/?play=1&f=crown&e=horn&d=easy');
await page.waitForFunction(() => window.game?.hud, null, { timeout: 90000 });
await page.evaluate(() => localStorage.removeItem('crown.tips'));
const watchTips = () =>
  ev(() => {
    window.__tips = [];
    new MutationObserver((ms) => {
      // tips live inside .hud and their words may already be pixel-font images (read the alt text then)
      for (const m of ms)
        for (const n of m.addedNodes)
          if (n.classList?.contains('tut-tip')) {
            const h = n.querySelector('h2');
            window.__tips.push(h.textContent.trim() || [...h.querySelectorAll('img')].map((i) => i.alt).join(' '));
          }
    }).observe(document.body, { childList: true, subtree: true });
  });
/** Bring on each tip's moment. With `expect`, wait for each tip to show; without, give it time not to. */
const provoke = (expect) =>
  ev(async (expect) => {
    const g = window.game;
    const me = g.players[0];
    // the tips check twice a second of frame time, and headless frames are slow: wait for the card
    let n = 0;
    const wait = async () => {
      n++;
      for (let t = 0; t < (expect ? 60 : 15); t++) {
        if (expect && window.__tips.length >= Math.min(n, 4)) return;
        await new Promise((r) => setTimeout(r, 100));
      }
    };
    const dismiss = () => document.querySelector('.tut-tip .tut-ok')?.click();
    // food: workers up to the cap (the opening leaves room), then one more queued at the hall
    const hall = me.buildings.find((b) => b.key === 'hall');
    for (let i = 0; me.foodUsed < me.foodCap && i < 24; i++, me.foodStale = true) g.spawnUnit('worker', 0, me.faction, hall.cx - 6 + (i % 4) * 1.4, hall.cz + 7 + Math.floor(i / 4) * 1.4);
    g.issue({ k: 'queue', b: hall.id, kind: 'unit', key: 'worker' });
    g.simulate(1);
    await wait();
    dismiss();
    // a village in sight: an idle worker walks out until it can see one
    const v = g.entities.filter((e) => e.key === 'village' && e.team !== 0 && e.team !== 1).sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz))[0];
    const w = me.units.find((u) => u.isWorker && !u.hidden && u.order.type === 'idle');
    g.issue({ k: 'move', u: [w.id], x: v.cx, z: v.cz + 6, m: 'move' });
    for (let t = 0; t < 120 && !g.fog.isVisible(v.cx, v.cz); t++) g.simulate(1);
    await wait();
    dismiss();
    // a raid on the works
    const works = me.buildings.find((b) => b.key === 'mineworks');
    const foe = g.players[1].units[0];
    works.damage(5, foe);
    await wait();
    dismiss();
    // night
    g.time += 6 * 60 + 50 - (g.time % 630);
    g.simulate(0.2);
    await wait();
    dismiss();
    await wait();
    dismiss();
    for (let k = 0; k < 3; k++) {
      works.damage(5, foe);
      g.issue({ k: 'queue', b: hall.id, kind: 'unit', key: 'worker' });
      g.simulate(0.5);
      await wait();
    }
    return window.__tips;
  }, expect);

await page.goto(base + '/?play=1&f=crown&e=horn&d=easy');
await page.waitForFunction(() => window.tips && window.game?.hud, null, { timeout: 90000 });
await watchTips();
const first = await provoke(true);
log(`  tips shown: ${JSON.stringify(first)}`);
const want = ['A Village', 'Night Falls', 'Your Works Is Raided', 'Out of Supply'];
for (const t of want) {
  const n = first.filter((x) => x === t).length;
  if (n !== 1) fail(`tip "${t}" shown ${n} times`);
}
await page.reload();
await page.waitForFunction(() => window.tips && window.game?.hud, null, { timeout: 90000 });
await watchTips();
const again = await provoke(false);
if (again.length) fail(`tips came back after a reload: ${JSON.stringify(again)}`);
else log('  no tips repeat in the next game');

if (errors.length) fail(`page errors: ${errors.join(' | ')}`);
await browser.close();
log(failed ? 'TIPS TEST FAILED' : 'TIPS TEST PASSED');
process.exit(failed ? 1 : 0);
