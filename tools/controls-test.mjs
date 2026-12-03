#!/usr/bin/env node
/**
 * The command shortcuts, driven through real keys and clicks in headless Chromium: shift-queued
 * right-clicks and targeted orders, Space through the alerts, the idle-worker and select-army keys,
 * Tab through a mixed selection, several barracks training together, spell autocast and follow,
 * and rebinding keys in Settings (swap on conflict, fixed camera keys, the card by position).
 *
 *   npx vite --port 5204 &
 *   CROWN_URL=http://localhost:5204 node tools/controls-test.mjs [--shot out.png]
 */
import { chromium } from 'playwright-core';

const base = process.env.CROWN_URL ?? 'http://localhost:5204';
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const shotAt = process.argv.indexOf('--shot');
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

let failed = false;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` · ${detail}` : ''}`);
  if (!ok) failed = true;
};
const ev = (f, a) => page.evaluate(f, a);
const frames = (n = 6) => ev((n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);

await page.goto(`${base}/?play=1&f=crown&e=horn&d=easy`);
await page.waitForFunction(() => window.game && window.game.hud && window.game.state === 'playing', null, { timeout: 60000 });
await frames();

// a quiet stage beside our hall: the enemy is far away, our purse is deep
const stage = await ev(() => {
  const g = window.game;
  const p = g.players[g.localTeam];
  p.gold = p.oil = 20000;
  const hall = p.buildings.find((b) => b.key === 'hall');
  g.rig.jumpTo(hall.cx + 10, hall.cz + 4);
  return { x: hall.cx + 10, z: hall.cz + 4, team: g.localTeam, faction: p.faction };
});
await frames();
/** A screen point for a world point. */
const scr = (x, z) => ev(([x, z]) => {
  const v = window.input.toScreen(new window.game.camera.position.constructor(x, window.game.map.heightAt(x, z), z));
  return { x: Math.round(v.x), y: Math.round(v.y) };
}, [x, z]);
const spawn = (key, dx, dz) => ev(([key, x, z, t, f]) => window.game.spawnUnit(key, t, f, x, z).id, [key, stage.x + dx, stage.z + dz, stage.team, stage.faction]);
const select = (ids) => ev((ids) => window.input.setSelection(ids.map((id) => window.game.entityById(id))), ids);
const unit = (id) => ev((id) => { const u = window.game.entityById(id); return { order: u.order.type, queue: u.orderQueue.map((o) => o.type), x: u.pos.x, z: u.pos.z, auto: [...u.autocast], mana: u.mana, hp: u.hp }; }, id);

// 1. shift-queue: a right-click, then shift + right-click; a targeted attack-move with shift keeps the mode open
const squad = [await spawn('melee', 0, 0), await spawn('melee', 1.5, 0), await spawn('melee', 3, 0)];
await select(squad);
await frames(2);
let a = await scr(stage.x + 6, stage.z + 8),
  b = await scr(stage.x - 6, stage.z + 10);
await page.mouse.click(a.x, a.y, { button: 'right' });
await page.keyboard.down('Shift');
await page.mouse.click(b.x, b.y, { button: 'right' });
await page.keyboard.up('Shift');
let u = await unit(squad[0]);
check('right-click moves, shift + right-click queues a second leg', u.order === 'move' && u.queue.join() === 'move', JSON.stringify(u));
await page.keyboard.press('a');
await page.keyboard.down('Shift');
const c = await scr(stage.x + 2, stage.z + 14);
await page.mouse.click(c.x, c.y);
check('shift + attack target keeps the attack mode open', (await ev(() => window.input.mode?.kind)) === 'attack');
await page.mouse.click(a.x, a.y);
await page.keyboard.up('Shift');
u = await unit(squad[0]);
check('shift-queued attack-moves join the queue', u.queue.join() === 'move,attackMove,attackMove', u.queue.join());
await page.keyboard.down('Shift');
await frames(3);
if (shotAt > 0) await page.screenshot({ path: process.argv[shotAt + 1] });
await page.keyboard.up('Shift');
await page.keyboard.press('Escape');
await ev(() => window.game.simulate(30));
u = await unit(squad[0]);
check('the queue plays out to the end', u.order === 'idle' && !u.queue.length, JSON.stringify(u));

// 2. follow: right-click a friend
const leader = await spawn('ranged', -4, 0);
await select([squad[1]]);
await frames(2);
const lp = await ev((id) => { const e = window.game.entityById(id); return [e.pos.x, e.pos.z]; }, leader);
const ls = await scr(lp[0], lp[1]);
await page.mouse.click(ls.x, ls.y - 6, { button: 'right' });
check('right-click a friendly unit follows it', (await unit(squad[1])).order === 'follow', (await unit(squad[1])).order);
await ev(([id, x, z]) => window.game.issueMove([window.game.entityById(id)], x, z, 'move'), [leader, stage.x - 10, stage.z + 16]);
await ev(() => window.game.simulate(15));
const fl = await unit(squad[1]),
  ld = await unit(leader);
check('the follower keeps close', Math.hypot(fl.x - ld.x, fl.z - ld.z) < 5, `${Math.hypot(fl.x - ld.x, fl.z - ld.z).toFixed(1)} apart`);

// 3. Space: the latest attack, then the one before
await ev(([x, z]) => {
  const g = window.game;
  g.alerts.push({ x: x + 60, z, t: g.time - 1 }, { x, z: z + 60, t: g.time });
}, [stage.x, stage.z]);
await frames(2);
await page.keyboard.press(' ');
let t = await ev(() => ({ x: window.game.rig.target.x, z: window.game.rig.target.z }));
check('Space jumps to the latest alert', Math.abs(t.x - stage.x) < 3 && Math.abs(t.z - (stage.z + 66)) < 3, JSON.stringify(t));
await page.keyboard.press(' ');
t = await ev(() => ({ x: window.game.rig.target.x, z: window.game.rig.target.z }));
check('Space again goes to the one before', Math.abs(t.x - (stage.x + 60)) < 3, JSON.stringify(t));

// 4. idle workers and the army
await spawn('worker', -2, -3);
await page.keyboard.press('.');
let sel = await ev(() => window.game.selection.map((e) => ({ key: e.key, order: e.order.type })));
check('. picks one idle worker', sel.length === 1 && sel[0].key === 'worker' && sel[0].order === 'idle', JSON.stringify(sel));
const idle = await ev(() => window.input.idleWorkers().length);
await page.keyboard.press('Control+Period');
check('Ctrl + . picks every idle worker', (await ev(() => window.game.selection.length)) === idle, `${idle} idle`);
await page.keyboard.press('F2');
sel = await ev(() => window.game.selection.map((e) => e.key));
check('F2 selects the army, no workers', sel.length >= 4 && !sel.includes('worker'), sel.join());

// 5. Tab through a mixed selection
const w = await spawn('worker', 4, -3);
await select([...squad, leader, w]);
await frames(4);
const card = () => ev(() => [...document.querySelectorAll('.card .cmd')].map((b) => b.dataset.cmd ?? '').join('|'));
const types = await ev(() => window.input.selectionTypes());
const before = await card();
await page.keyboard.press('Tab');
await page.keyboard.press('Tab');
await frames(10);
const active = await ev(() => window.input.activeKey());
check('Tab moves the active type', active === types[2], `${types} → ${active}`);
check('the card follows the worker', (await card()).includes('Build Basic Structure') && !before.includes('Build Basic Structure'), await card());
check('Tab no longer opens the war table', !(await ev(() => window.table.open)));

// 6. several barracks train together
const bar = await ev(([x, z, t, f]) => {
  const g = window.game;
  const tx = Math.floor(x / 2) + 6,
    tz = Math.floor(z / 2) - 8;
  return [g.spawnBuilding('barracks', t, f, tx, tz, true).id, g.spawnBuilding('barracks', t, f, tx + 5, tz, true).id];
}, [stage.x, stage.z, stage.team, stage.faction]);
const bp = await ev((id) => { const b = window.game.entityById(id); window.game.rig.jumpTo(b.cx + 4, b.cz); return [b.cx, b.cz]; }, bar[0]);
await frames(4);
const bs = await scr(bp[0], bp[1]);
await page.mouse.dblclick(bs.x, bs.y);
await frames(4);
check('double-click selects both barracks', (await ev(() => window.game.selection.filter((e) => e.key === 'barracks').length)) === 2, await ev(() => window.game.selection.map((e) => `${e.key}@${e.team}`).join()));
const hot = await ev(() => window.hud.cmds[0].key);
for (let i = 0; i < 4; i++) await page.keyboard.press(hot.toLowerCase());
const qs = await ev((ids) => ids.map((id) => window.game.entityById(id).queue.length), bar);
check('four orders spread two and two', qs.join() === '2,2', qs.join());

// 7. autocast: right-click the heal button, then a wounded friend gets healed
const rider = await ev(([x, z, t, f]) => {
  const g = window.game;
  g.players[t].researched.add('paladin');
  const r = g.spawnUnit('cavalry', t, f, x, z);
  r.mana = 150;
  g.rig.jumpTo(x, z);
  return r.id;
}, [stage.x + 20, stage.z, stage.team, stage.faction]);
const hurt = await ev(([x, z, t, f]) => { const u = window.game.spawnUnit('melee', t, f, x, z); u.hp = 10; return u.id; }, [stage.x + 22, stage.z + 2, stage.team, stage.faction]);
await select([rider]);
await frames(6);
const idx = await ev(() => [...document.querySelectorAll('.card .cmd')].findIndex((b) => b.querySelector('img') && b.dataset.cmd && !['Move', 'Stop', 'Attack', 'Patrol', 'Stand Ground'].includes(b.dataset.cmd)));
await page.locator('.card .cmd').nth(idx).click({ button: 'right' });
await frames(4);
check('right-clicking the spell turns autocast on', (await unit(rider)).auto.includes('heal'), JSON.stringify((await unit(rider)).auto));
check('the button shows it', await ev((i) => document.querySelectorAll('.card .cmd')[i].classList.contains('auto'), idx));
await ev(() => window.game.simulate(4));
const hu = await unit(hurt);
check('the wounded friend is healed by itself', hu.hp > 10, `hp ${hu.hp}`);
await page.locator('.card .cmd').nth(idx).click({ button: 'right' });
check('right-click again turns it off', !(await unit(rider)).auto.length);

// 8. rebinding (Settings → Keys): a taken key swaps, a camera key is refused, the new keys work
await page.keyboard.press('Escape');
await page.keyboard.press('F10');
await page.click('.game-menu [data-a=settings]');
const keyOf = (id) => page.textContent(`button.key[data-id=${id}]`);
await page.click('button.key[data-id=menu]');
await page.keyboard.press('F9');
await page.click('button.key[data-id=idle]');
await page.keyboard.press('F9');
check('binding a held key swaps the two', (await keyOf('idle')) === 'F9' && (await keyOf('menu')) === 'Full stop', `${await keyOf('idle')} / ${await keyOf('menu')}`);
await page.click('button.key[data-id=army]');
await page.keyboard.press('d');
check('a fixed key (D) is refused', (await keyOf('army')) === 'F2');
await page.click('[data-seg=grid] button[data-v=grid]');
await page.click('.shell-modal.settings .close');
await page.keyboard.press('Escape');
const menuOpen = () => ev(() => !document.querySelector('.game-menu').closest('.modal').classList.contains('hidden'));
await page.keyboard.press('F10');
check('the old menu key is free', !(await menuOpen()));
await page.keyboard.press('Period');
check('the new menu key opens it', await menuOpen());
await page.keyboard.press('Escape');
const hall = await ev(() => window.game.players[window.game.localTeam].buildings.find((b) => b.key === 'hall' && !b.dead)?.id);
await select([hall]);
await frames(6);
const q0 = await ev((id) => window.game.entityById(id).queue.length, hall);
await page.keyboard.press('r');
check('by position, the first slot is R', (await ev((id) => window.game.entityById(id).queue.length, hall)) === q0 + 1);
await ev(() => localStorage.removeItem('crown.keys.v2'));

check('no page errors', !errors.length, errors.join(' | '));
await browser.close();
process.exit(failed ? 1 : 0);
