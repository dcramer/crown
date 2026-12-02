#!/usr/bin/env node
/**
 * The UI audit's captures (docs/UI-AUDIT.md): every screen and HUD state at one viewport, named as
 * the audit cites them (title-*, battle-NN-*, watch-*, mobile-*). Some states are staged through
 * window.game (a selection, an empty purse, spawned units): this is a camera, not a test.
 *
 *   node tools/audit/ui-states.mjs http://127.0.0.1:5242 1920 1080 out/1080 [title|battle|watch|mobile ...]
 *   GPU=1 node tools/audit/ui-states.mjs …   # the real GPU (much faster than software GL)
 *   ENGINE=firefox node tools/audit/ui-states.mjs …   # or webkit: Playwright's own builds
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, devices, firefox, webkit } from 'playwright-core';
const [url, W, H, out, ...phases] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const want = (p) => !phases.length || phases.includes(p);
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const gpu = process.env.GPU === '1';
// ENGINE=firefox or webkit for the same captures in another engine (Playwright's own builds)
const engine = process.env.ENGINE ?? 'chromium';
const browser =
  engine === 'firefox'
    ? await firefox.launch()
    : engine === 'webkit'
      ? await webkit.launch()
      : await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', ...(gpu ? ['--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] : ['--use-angle=swiftshader']), '--autoplay-policy=no-user-gesture-required'] });
const log = [];
const errs = [];
async function ctx(opts) {
  const c = await browser.newContext(opts ?? { viewport: { width: +W, height: +H } });
  const p = await c.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  return p;
}
const shot = async (page, name) => {
  try {
    await page.screenshot({ path: `${out}/${name}.png` });
    log.push(name);
  } catch (e) {
    log.push(`${name} FAILED ${e.message.split('\n')[0]}`);
  }
};
const titleReady = (page) => page.waitForFunction(() => !document.getElementById('boot')?.offsetParent && !!document.querySelector('.go.start'), null, { timeout: 120_000 });
const frames = (page, n = 4) => page.evaluate((n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const tryDo = async (name, fn) => {
  try {
    await fn();
  } catch (e) {
    log.push(`${name} THREW ${e.message.split('\n')[0]}`);
  }
};
const esc = async (page) => { await page.keyboard.press('Escape'); await frames(page, 3); };

if (want('title')) {
  const page = await ctx();
  await page.goto(`${url}/`, { waitUntil: 'commit' });
  await page.waitForTimeout(300);
  await shot(page, 'title-00-boot');
  await titleReady(page);
  await page.waitForTimeout(1500);
  await shot(page, 'title-01');
  await tryDo('title-hover', async () => { await page.hover('.go.start'); await shot(page, 'title-02-hover-start'); });
  await tryDo('title-focus', async () => { await page.mouse.move(1, 1); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await shot(page, 'title-03-keyboard-focus'); });
  for (const m of ['settings', 'codex', 'about', 'replays']) {
    await tryDo(m, async () => {
      await page.click(`.fe-more [data-m=${m}]`);
      await page.waitForTimeout(1200);
      await shot(page, `title-1-${m}`);
      if (m === 'codex') {
        // a second page of the codex
        const tabs = await page.$$('.modal.codex [role=tab], .modal.codex .cx-tab, .modal.codex nav button');
        if (tabs[2]) { await tabs[2].click(); await page.waitForTimeout(400); await shot(page, 'title-1-codex-tab3'); }
      }
      if (m === 'settings') {
        await page.evaluate(() => document.querySelector('.modal .panel')?.scrollTo(0, 99999));
        await shot(page, 'title-1-settings-scrolled');
      }
      await esc(page);
    });
  }
  // stale-chunk note and broken card (simulated through the real functions in the page)
  await tryDo('stale', async () => {
    await page.evaluate(async () => { const m = await import('/src/ui/chunks.ts'); m.noteStale(new Error('test')); });
    await page.waitForTimeout(300);
    await shot(page, 'title-2-stale-note');
  });
  await page.context().close();
}

if (want('battle')) {
  const page = await ctx();
  await page.goto(`${url}/?play=1&f=crown&e=horn&d=normal`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.game && window.game.time > 1 && window.game.state === 'playing', null, { timeout: 120_000 });
  await page.waitForTimeout(800);
  await shot(page, 'battle-00-start');
  // fast forward a bit so the economy runs and tips might appear
  await page.evaluate(() => { const g = window.game; for (let i = 0; i < 400; i++) g.step(); });
  await frames(page, 10);
  await shot(page, 'battle-01-after-20s');
  // single worker
  const sel = (fn) => page.evaluate(fn);
  await tryDo('one-worker', async () => {
    await sel(() => { const g = window.game; const u = g.players[0].units.find((u) => !u.dead && !u.hidden); window.input.setSelection([u]); g.rig.jumpTo(u.pos.x, u.pos.z); });
    await frames(page, 6);
    await shot(page, 'battle-02-one-worker');
  });
  await tryDo('hover-cmd', async () => {
    const b = await page.$$('.card .cmd');
    for (const x of b) { if (await x.evaluate((e) => !!e.innerHTML.trim())) { await x.hover(); break; } }
    await frames(page, 4);
    await shot(page, 'battle-03-tooltip-cmd');
  });
  await tryDo('build-menu', async () => {
    await page.keyboard.press('b');
    await frames(page, 4);
    await shot(page, 'battle-04-build-menu');
    const b = await page.$$('.card .cmd');
    // hover the last non-empty (most expensive likely)
    let last = null;
    for (const x of b) if (await x.evaluate((e) => !!e.innerHTML.trim() && !e.classList.contains('off'))) last = x;
    if (last) { await last.hover(); await frames(page, 4); await shot(page, 'battle-05-tooltip-build'); }
  });
  await tryDo('broke', async () => {
    await page.evaluate(() => { const p = window.game.players[0]; p.gold = 0; });
    await frames(page, 30);
    await shot(page, 'battle-06-broke-build-menu');
    const b = await page.$$('.card .cmd');
    if (b[1]) { await b[1].click(); await frames(page, 6); await shot(page, 'battle-07-cant-afford-click'); }
    await page.evaluate(() => { const p = window.game.players[0]; p.gold = 5000; p.oil = 5000; });
    await esc(page);
  });
  await tryDo('placement', async () => {
    await page.keyboard.press('b');
    await frames(page, 3);
    const b = await page.$$('.card .cmd');
    await b[0].click();
    await page.mouse.move(+W / 2, +H / 2);
    await frames(page, 6);
    await shot(page, 'battle-08-placement');
    // over the hall: invalid
    const hp = await page.evaluate(() => { const g = window.game; const hall = g.players[0].buildings[0]; const s = window.input.toScreen(hall.pos); return s; });
    await page.mouse.move(hp.x, hp.y);
    await frames(page, 6);
    await shot(page, 'battle-09-placement-invalid');
    await page.mouse.click(hp.x, hp.y);
    await frames(page, 6);
    await shot(page, 'battle-10-placement-invalid-click');
    await esc(page);
    await esc(page);
  });
  await tryDo('multi', async () => {
    await sel(() => { const g = window.game; const p = g.players[0]; const hall = p.buildings[0]; for (const [k, i] of [['melee', 0], ['melee', 1], ['melee', 2], ['ranged', 3], ['ranged', 4], ['melee', 5]]) { try { g.spawnUnit(k, 0, 'crown', hall.pos.x + 14 + i * 1.5, hall.pos.z + 14); } catch {} } const army = p.units.filter((u) => !u.dead && !u.hidden); window.input.setSelection(army); g.rig.jumpTo(hall.pos.x + 14, hall.pos.z + 14); });
    await frames(page, 8);
    await shot(page, 'battle-11-multi');
  });
  await tryDo('groups', async () => {
    await page.keyboard.press('Control+1');
    await frames(page, 4);
    await shot(page, 'battle-12-group-bound');
  });
  await tryDo('waypoints', async () => {
    await page.keyboard.down('Shift');
    await page.mouse.click(+W * 0.3, +H * 0.4, { button: 'right' });
    await page.mouse.click(+W * 0.6, +H * 0.35, { button: 'right' });
    await page.keyboard.up('Shift');
    await frames(page, 6);
    await shot(page, 'battle-13-waypoints');
  });
  await tryDo('hall', async () => {
    await sel(() => { const g = window.game; const b = g.players[0].buildings[0]; window.input.setSelection([b]); g.rig.jumpTo(b.pos.x, b.pos.z); });
    await frames(page, 4);
    const b = await page.$$('.card .cmd');
    await b[0].click(); await b[0].click(); await b[0].click();
    await page.mouse.click(+W * 0.7, +H * 0.4, { button: 'right' });
    await frames(page, 6);
    await shot(page, 'battle-14-hall-queue-rally');
    await b[0].hover();
    await frames(page, 4);
    await shot(page, 'battle-15-hall-tooltip');
  });
  await tryDo('enemy', async () => {
    await sel(() => { const g = window.game; const b = g.players[1].buildings[0]; window.input.setSelection([b]); g.rig.jumpTo(b.pos.x, b.pos.z); });
    await frames(page, 6);
    await shot(page, 'battle-16-enemy-selected');
  });
  await tryDo('nothing', async () => {
    await sel(() => { const g = window.game; window.input.setSelection([]); const b = g.players[0].buildings[0]; g.rig.jumpTo(b.pos.x, b.pos.z); });
    await frames(page, 6);
    await shot(page, 'battle-17-nothing-selected');
  });
  await tryDo('supply', async () => {
    await sel(() => { const g = window.game; const p = g.players[0]; const hall = p.buildings[0]; for (let i = 0; i < 12; i++) try { g.spawnUnit('melee', 0, 'crown', hall.pos.x + 10 + (i % 6), hall.pos.z + 18 + (i / 6 | 0)); } catch {} window.input.setSelection([hall]); });
    await frames(page, 4);
    const b = await page.$$('.card .cmd');
    await b[0].click();
    await frames(page, 6);
    await shot(page, 'battle-18-supply-blocked');
  });
  await tryDo('attack-alert', async () => {
    await sel(() => { const g = window.game; const p = g.players[0]; const hall = p.buildings[0]; for (let i = 0; i < 6; i++) g.spawnUnit('melee', 1, 'horn', hall.pos.x + 4 + i, hall.pos.z + 6); g.rig.jumpTo(hall.pos.x + 60, hall.pos.z + 60); });
    for (let i = 0; i < 4; i++) { await page.evaluate(() => { const g = window.game; for (let i = 0; i < 40; i++) g.step(); }); await frames(page, 3); }
    await shot(page, 'battle-19-under-attack');
  });
  await tryDo('menu', async () => {
    await page.keyboard.press('F10');
    await page.waitForSelector('[data-a=resume]', { state: 'visible' });
    await shot(page, 'battle-20-menu');
    await page.click('[data-a=settings]');
    await page.waitForTimeout(500);
    await shot(page, 'battle-21-settings');
    await esc(page);
    await page.waitForSelector('[data-a=resume]', { state: 'visible', timeout: 2000 }).catch(() => page.keyboard.press('F10'));
    await page.click('[data-a=help]');
    await page.waitForTimeout(400);
    await shot(page, 'battle-22-field-manual');
    await esc(page);
    await page.waitForSelector('[data-a=resume]', { state: 'visible', timeout: 2000 }).catch(() => page.keyboard.press('F10'));
    await page.click('[data-a=about]');
    await page.waitForTimeout(1000);
    await shot(page, 'battle-23-about');
    await esc(page);
    await page.waitForSelector('[data-a=resume]', { state: 'visible', timeout: 2000 }).catch(() => page.keyboard.press('F10'));
    await page.click('[data-a=quit]');
    await page.waitForTimeout(300);
    await shot(page, 'battle-24-confirm-quit');
    await esc(page);
    await esc(page);
  });
  await tryDo('wartable', async () => {
    await page.keyboard.press('Backquote');
    await page.waitForTimeout(600);
    await shot(page, 'battle-25-war-table');
    await page.keyboard.press('Backquote');
    await frames(page, 4);
  });
  await tryDo('end', async () => {
    await page.evaluate(() => { const g = window.game; for (let i = 0, n = Math.round(65 / g.constructor.STEP); i < n; i++) g.step(); });
    await page.keyboard.press('F10');
    await page.click('[data-a=surrender]');
    await page.click('.modal.confirm .yes');
    await page.waitForSelector('[data-a=again]', { state: 'visible', timeout: 30_000 });
    await page.waitForTimeout(800);
    await shot(page, 'battle-26-end');
    const tabs = await page.$$('.end-tabs [role=tab]');
    for (let i = 1; i < tabs.length; i++) { await tabs[i].click(); await page.waitForTimeout(200); await shot(page, `battle-27-end-tab${i}`); }
    await page.click('[data-a=menu]');
    await titleReady(page);
    await page.click('.fe-more [data-m=replays]');
    await page.waitForSelector('.ar-row', { timeout: 15_000 });
    await page.waitForTimeout(400);
    await shot(page, 'battle-28-replays-list');
    await page.click('.ar-row [data-a=watch]');
    await page.waitForFunction(() => location.search.includes('replay=') && window.game && window.game.time > 0.5, null, { timeout: 60_000 });
    await page.waitForTimeout(1500);
    await shot(page, 'battle-29-replay-viewer');
  });
  await page.context().close();
}

if (want('watch')) {
  const page = await ctx();
  await page.goto(`${url}/`, { waitUntil: 'commit' });
  await titleReady(page);
  await page.click('.fe-more [data-m=watch]');
  await page.waitForFunction(() => window.game && window.game.opts.spectate && window.game.time > 1, null, { timeout: 120_000 });
  await page.evaluate(() => { const g = window.game; for (let i = 0; i < 2400; i++) g.step(); });
  await page.waitForTimeout(1500);
  await shot(page, 'watch-00');
  await tryDo('watch-sel', async () => {
    await page.evaluate(() => { const g = window.game; const u = g.players[1].units.find((u) => !u.dead && !u.hidden); window.input.setSelection([u]); g.rig.jumpTo(u.pos.x, u.pos.z); });
    await frames(page, 6);
    await shot(page, 'watch-01-selected');
  });
  await page.context().close();
}

if (want('mobile')) {
  for (const dev of ['iPhone 13', 'iPhone 13 landscape']) {
    const page = await ctx({ ...devices[dev] });
    await page.goto(`${url}/`, { waitUntil: 'commit' });
    await titleReady(page).catch(() => page.waitForSelector('.fe-more [data-m=watch]', { timeout: 120_000 }));
    await page.waitForTimeout(1000);
    const tag = dev.replace(/ /g, '-');
    await shot(page, `mobile-${tag}-title`);
    await tryDo('mwatch', async () => {
      await page.tap('.fe-more [data-m=watch]');
      await page.waitForFunction(() => window.game && window.game.opts.spectate && window.game.time > 1, null, { timeout: 120_000 });
      await page.evaluate(() => { const g = window.game; for (let i = 0; i < 2400; i++) g.step(); });
      await page.waitForTimeout(1500);
      await shot(page, `mobile-${tag}-watch`);
    });
    await page.context().close();
  }
}

writeFileSync(`${out}/log.json`, JSON.stringify({ log, errs }, null, 2));
console.log(JSON.stringify({ log, errs }, null, 1));
await browser.close();
