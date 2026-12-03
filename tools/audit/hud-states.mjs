#!/usr/bin/env node
/**
 * The HUD audit's captures (docs/HUD-AUDIT.md): a mid-game console in each state a player reads it
 * in, per people. States are staged through window.game (spawned armies, a queue, a hurt unit, an
 * attack): this is a camera, not a test. The verify-crown journeys prove the behaviour.
 *
 *   node tools/audit/hud-states.mjs http://127.0.0.1:5242 1920 1080 out/1080 [crown rime coin horn]
 *   GPU=1 node tools/audit/hud-states.mjs …   # the real GPU (much faster than software GL)
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
const [url, W, H, out, ...peoples] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const gpu = process.env.GPU === '1';
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', ...(gpu ? ['--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] : ['--use-angle=swiftshader']), '--autoplay-policy=no-user-gesture-required'] });
const errs = [];
const frames = (page, n = 4) => page.evaluate((n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);

for (const f of peoples.length ? peoples : ['crown', 'rime', 'coin', 'horn']) {
  const c = await browser.newContext({ viewport: { width: +W, height: +H } });
  const page = await c.newPage();
  page.on('pageerror', (e) => errs.push(`${f}: ${e.message}`));
  await page.goto(`${url}/?play=1&f=${f}&e=${f === 'crown' ? 'horn' : 'crown'}&d=easy`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.game && window.game.time > 1 && window.game.state === 'playing', null, { timeout: 120_000 });
  const shot = async (name) => {
    await frames(page, 8);
    // no onboarding tip over the captures
    await page.evaluate(() => document.querySelector('.tut-off')?.click());
    // the production tab steps back up on the HUD's next slow tick
    await page.waitForTimeout(250);
    await frames(page, 2);
    await page.screenshot({ path: `${out}/${f}-${name}.png` }); };
  // a minute and a half of economy, then an army beside the seat
  await page.evaluate(() => {
    const g = window.game;
    for (let i = 0; i < 1800; i++) g.step();
    const p = g.players[g.localTeam];
    p.gold = 4000; p.oil = 2000;
    const seat = p.buildings.find((b) => b.def.seat) ?? p.buildings[0];
    const kinds = ['melee', 'melee', 'melee', 'melee', 'ranged', 'ranged', 'ranged', 'caster', 'cavalry', 'cavalry'];
    const made = [];
    kinds.forEach((k, i) => { try { made.push(g.spawnUnit(k, p.team, p.faction, seat.cx + 6 + (i % 5) * 1.6, seat.cz + 6 + Math.floor(i / 5) * 1.6)); } catch {} });
    for (const u of made.slice(0, 3)) u.hp = Math.round(u.maxHp * 0.4);
    window.__army = made;
    g.rig.jumpTo(seat.cx + 4, seat.cz + 4);
  });
  await page.waitForTimeout(300);
  await shot('01-nothing');
  await page.evaluate(() => window.input.setSelection(window.__army.filter((u) => !u.dead)));
  await shot('02-army');
  await page.keyboard.press('Tab');
  await shot('03-army-tab');
  await page.keyboard.press('Control+1');
  await page.evaluate(() => { const g = window.game; const p = g.players[g.localTeam]; window.input.setSelection(p.units.filter((u) => u.isWorker && !u.hidden).slice(0, 4)); });
  await page.keyboard.press('Control+2');
  await page.evaluate(() => { const g = window.game; const p = g.players[g.localTeam]; const many = []; for (let i = 0; i < 24; i++) many.push(g.spawnUnit(i % 3 ? 'melee' : 'ranged', p.team, p.faction, window.__army[0].pos.x + (i % 6), window.__army[0].pos.z + 4 + Math.floor(i / 6))); window.input.setSelection([...window.__army, ...many].filter((u) => !u.dead)); });
  await shot('04-big-selection');
  await page.evaluate(() => { const u = window.__army.find((u) => u.maxMana); if (u) window.input.setSelection([u]); });
  await shot('05-caster');
  const spell = await page.$('.card .cmd.auto, .card .cmd:nth-child(7)');
  if (spell) { await spell.hover(); await shot('06-caster-tooltip'); }
  await page.mouse.move(W / 2, H / 3);
  // the seat with a queue
  await page.evaluate(() => { const g = window.game; const p = g.players[g.localTeam]; const seat = p.buildings.find((b) => b.def.seat && b.built) ?? p.buildings[0]; window.input.setSelection([seat]); });
  await frames(page, 4);
  const train = await page.$('.card .cmd:not(.empty)');
  if (train) { await train.click(); await train.click(); await train.click(); await train.hover(); }
  await shot('07-seat-queue');
  await page.mouse.move(W / 2, H / 3);
  // an attack on the base
  await page.evaluate(() => {
    const g = window.game; const p = g.players[g.localTeam]; const foe = g.players.find((q) => q.team !== p.team);
    const seat = p.buildings.find((b) => b.def.seat) ?? p.buildings[0];
    for (let i = 0; i < 6; i++) g.spawnUnit('melee', foe.team, foe.faction, seat.cx - 6 + (i % 3), seat.cz - 6 + Math.floor(i / 3));
    window.input.setSelection([]);
    g.rig.jumpTo(seat.cx + 40, seat.cz + 40);
    for (let i = 0; i < 120; i++) g.step();
  });
  await shot('08-under-attack');
  // mid-game: half the map explored, scouts out, an attack and a finished building in the log
  await page.evaluate(() => {
    const g = window.game; const p = g.players[g.localTeam];
    const seat = p.buildings.find((b) => b.def.seat) ?? p.buildings[0];
    const N = 256, ex = g.fog.explored, sx = Math.floor(seat.cx / 4), sz = Math.floor(seat.cz / 4);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (Math.abs(x - sx) + Math.abs(z - sz) < 150) ex[z * N + x] = 1;
    for (let i = 0; i < 6; i++) g.spawnUnit('cavalry', p.team, p.faction, seat.cx + (i - 2) * 60, seat.cz + (i % 2 ? -1 : 1) * 70);
    for (let i = 0; i < 30; i++) g.step();
    const farm = p.buildings.find((b) => !b.def.seat) ?? seat;
    g.hud?.alert?.(farm.cx, farm.cz, `${farm.name} complete`);
    g.rig.jumpTo(seat.cx, seat.cz);
  });
  await frames(page, 30);
  await shot('09-explored-alerts');
  const mm = await page.$('.mm-frame');
  if (mm) await mm.screenshot({ path: `${out}/${f}-09-minimap.png` });
  // several training halls selected: each one's whole queue
  await page.evaluate(() => {
    const g = window.game; const p = g.players[g.localTeam];
    const seat = p.buildings.find((b) => b.def.seat) ?? p.buildings[0];
    const trainer = p.buildings.find((b) => b.built && b.def.trains?.length);
    const halls = [];
    for (let i = 0; i < 3; i++) { try { halls.push(g.spawnBuilding('barracks', p.team, p.faction, seat.tx - 10 + i * 4, seat.tz + 8, true)); } catch {} }
    const bs = halls.length ? halls : [trainer].filter(Boolean);
    if (trainer && !bs.includes(trainer)) bs.push(trainer);
    for (const b of bs) for (const k of (b.def.trains ?? []).slice(0, 3)) b.enqueue('unit', k);
    window.input.setSelection(bs);
  });
  await shot('10-building-queues');
  await page.evaluate(() => document.querySelector('.pt-head')?.click());
  await shot('11-tab-folded');
  await page.evaluate(() => document.querySelector('.pt-head')?.click());
  await c.close();
}
console.log(JSON.stringify({ errs }, null, 1));
await browser.close();
