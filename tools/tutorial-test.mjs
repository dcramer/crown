#!/usr/bin/env node
/**
 * End-to-end test of the guided first game and the one-time tips, in headless Chromium.
 *
 *   npx vite --port 5204 &            # any dev server
 *   CROWN_URL=http://localhost:5204 node tools/tutorial-test.mjs [--shots dir]
 *
 * Part 1 plays the tutorial the way a player would: real keys, wheel, clicks and right-clicks
 * where the step is about the input (camera, selecting, right-clicking a vein, the war table),
 * and unit orders where it is about the outcome (placing buildings, fighting the lair). Long waits
 * are skipped with `game.simulate`. It fails if any step doesn't advance on its own.
 *
 * Part 2 checks each first-time tip appears exactly once, and not again after a reload.
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const shotsAt = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
if (shotsAt) mkdirSync(shotsAt, { recursive: true });
const base = process.env.CROWN_URL ?? 'http://localhost:5204';
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

let failed = false;
const log = (...a) => console.log(...a);
const fail = (msg) => {
  failed = true;
  console.error('FAIL:', msg);
};
const shot = async (name) => {
  if (shotsAt) await page.screenshot({ path: `${shotsAt}/${name}.png` });
};
const ev = (fn, arg) => page.evaluate(fn, arg);
const stepId = () => ev(() => window.tutorial.step?.id ?? 'finished');
const frames = (n = 3) => ev((n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);

/** Run the sim forward in chunks until the tutorial leaves `id` (or the budget runs out). */
async function until(id, seconds, chunk = 2, every = null) {
  for (let t = 0; t <= seconds; t += chunk) {
    await frames(2);
    if ((await stepId()) !== id) return true;
    if (every) await every(t);
    await ev((c) => window.game.simulate(c), chunk);
  }
  await frames(2);
  return (await stepId()) !== id;
}
async function expectStep(id) {
  const s = await stepId();
  if (s !== id) {
    await shot('stuck');
    throw new Error(`expected step ${id}, at ${s}`);
  }
  log(`  step: ${id} (game time ${Math.round(await ev(() => window.game.time))}s, gold ${Math.round(await ev(() => window.game.players[0].gold))})`);
  const card = await ev(() => {
    const h = document.querySelector('.tut-card h2');
    // pixel-font words are images: their alt text is the word
    return h ? h.textContent.trim() || [...h.querySelectorAll('img')].map((i) => i.alt).join(' ') : null;
  });
  if (!card) fail(`no card for ${id}`);
}
/** Screen position of a world spot after centring the camera on it. */
async function look(x, z) {
  await ev(([x, z]) => window.game.rig.jumpTo(x, z), [x, z]);
  await frames(3);
  return ev(([x, z]) => {
    const THREE_V = { x, y: 0.3, z };
    const v = new window.game.camera.position.constructor(THREE_V.x, THREE_V.y, THREE_V.z);
    return window.input.toScreen(v);
  }, [x, z]);
}

/** Select a worker who is out in the field, running the clock until one comes out of a building. */
async function selectFreeWorker() {
  for (let t = 0; t < 90; t += 2) {
    const ok = await ev(() => {
      const u = window.game.players[0].units.find((u) => u.isWorker && !u.hidden && !u.dead && u.order.type !== 'build');
      if (u) window.hud.input.setSelection([u]);
      return !!u;
    });
    if (ok) return true;
    await ev(() => window.game.simulate(2));
  }
  return false;
}

/** Right-click an entity on screen: centre on it, find a pixel where it is what the cursor picks. */
async function rightClickOn(getter) {
  const at = await ev(`(() => { const e = (${getter})(); return e && { x: e.pos.x, z: e.pos.z }; })()`);
  if (!at) return false;
  await look(at.x, at.z);
  const pt = await ev(`(() => {
    const e = (${getter})();
    const V = window.game.camera.position.constructor;
    const c = window.input.toScreen(new V(e.pos.x, 0.3, e.pos.z));
    for (let r = 0; r < 60; r += 4)
      for (const [dx, dy] of [[0, 0], [0, -r], [r, -r], [-r, -r], [r, 0], [-r, 0], [0, r]])
        if (window.input.pick(c.x + dx, c.y + dy) === e) return { x: c.x + dx, y: c.y + dy };
    return null;
  })()`);
  if (!pt) return false;
  await page.mouse.click(pt.x, pt.y, { button: 'right' });
  await frames(2);
  return true;
}

// ---------------------------------------------------------------------------
log('Part 1: the guided game');
await page.goto(base + '/');
await page.evaluate(() => localStorage.clear());
await page.waitForSelector('.tutorial-btn.fresh', { timeout: 90000 });
log('  menu shows a highlighted Tutorial button');
await page.click('.tutorial-btn');
await page.waitForFunction(() => window.tutorial && window.game && window.game.hud, null, { timeout: 90000 });
await page.waitForTimeout(800);
if (await ev(() => window.game.ais.length !== 0)) fail('the enemy AI should be passive');

// 1. camera: hold D, then roll the wheel
await expectStep('camera');
await shot('01-camera');
await page.mouse.move(800, 400);
await page.keyboard.down('d');
for (let i = 0; i < 60 && !(await ev(() => window.tutorial.panned)); i++) await page.waitForTimeout(100);
await page.keyboard.up('d');
await page.mouse.wheel(0, 400);
await page.waitForTimeout(300);
await frames(3);

// 2. select a worker with a real click
await expectStep('select');
const worker = await ev(() => {
  const u = window.game.players[0].units.find((u) => u.isWorker && !u.hidden && u.order.type === 'idle');
  return { id: u.id, x: u.pos.x, z: u.pos.z };
});
await ev(() => window.game.rig.setZoom(3));
let p = await look(worker.x, worker.z);
await page.mouse.click(p.x, p.y - 6);
await frames(3);
if ((await stepId()) === 'select') {
  log('  (click missed the sprite; selecting directly)');
  await ev((id) => window.hud.input.setSelection(window.game.players[0].units.filter((u) => u.id === id)), worker.id);
}
await frames(3);

// 3. right-click the marked vein
await expectStep('mine');
await shot('03-mine');
if (!(await rightClickOn('() => window.tutorial.vein'))) fail('could not find the vein on screen');
const ordered = await ev(() => window.game.selection.some((u) => u.order?.type === 'build' && u.order.key === 'mineworks'));
if (!ordered) fail('right-clicking the vein did not order a Mine Works');
if (!(await until('mine', 120))) fail('mine step did not advance');

// 4. staff it: once the works stands, right-click it with the builder
await expectStep('staff');
if (!(await until('staff', 120, 2, async () => {
  const ready = await ev(() => window.tutorial.works?.built);
  if (!ready) return;
  const w = await ev(() => {
    const u = window.game.players[0].units.find((u) => u.isWorker && !u.hidden && !u.dead && u.order.type !== 'staff');
    if (u) window.hud.input.setSelection([u]);
    return !!u;
  });
  if (w) await rightClickOn('() => window.tutorial.works');
}))) fail('staff step did not advance');

// 5. ley well: another worker right-clicks the ley stones
await expectStep('ley');
if (!(await selectFreeWorker())) fail('no worker came free for the ley well');
if (!(await rightClickOn('() => window.tutorial.ley'))) fail('could not find the ley stones on screen');
if (!(await until('ley', 120))) fail('ley step did not advance');

// 6. farm and barracks: the Build button glows; the buildings are placed by order
await expectStep('base');
// every worker is inside a building now (two crew the home works, one the new, one raises the well):
// the card says so and lights the hall's Train button
await frames(3);
const hint = await ev(() => ({ hint: !!document.querySelector('.tut-card .tut-hint'), busy: !window.game.players[0].units.some((u) => u.isWorker && !u.hidden && !u.dead) }));
if (hint.busy && !hint.hint) fail('with every worker busy, the card should say how to get another');
if (hint.busy) log('  every worker busy: the card says to train another');
if (!(await selectFreeWorker())) fail('no worker came free for the farm and barracks');
// headless frames are slow: give the card a few to redraw and the guide one more to light it
const glowing = (sel) => page.waitForSelector(sel, { timeout: 4000 }).then(() => true, () => false);
const glowBuild = await glowing('.cmd.tut-glow[data-cmd="Build Basic Structure"]');
if (!glowBuild) {
  const d = await ev(() => ({ cmds: [...document.querySelectorAll('.hud .card .cmd')].map((b) => `${b.dataset.cmd ?? '-'}${b.classList.contains('tut-glow') ? '*' : ''}`), sel: window.game.selection.map((e) => `${e.key}:${e.order?.type}:${e.hidden}`), step: window.tutorial.step?.id }));
  fail(`Build Basic Structure should glow ${JSON.stringify(d)}`);
}
await page.click('.cmd[data-cmd="Build Basic Structure"]');
const glowFarm = await glowing('.cmd.tut-glow[data-cmd="Build Farm"]');
if (!glowFarm) fail('Build Farm should glow');
await shot('06-base');
await page.keyboard.press('Escape');
await ev(() => {
  const g = window.game;
  const me = g.players[0];
  const hall = me.buildings.find((b) => b.key === 'hall');
  const ws = me.units.filter((u) => u.isWorker && !u.hidden && !u.dead);
  const spot = (key, size, skip) => {
    for (let r = 4; r < 20; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          const tx = hall.tx + dx, tz = hall.tz + dz;
          if (skip.some((s) => Math.abs(s.tx - tx) < size + 2 && Math.abs(s.tz - tz) < size + 2)) continue;
          if (g.canPlace(0, key, tx, tz)) return { tx, tz };
        }
  };
  const a = spot('farm', 2, []);
  const b = spot('barracks', 3, [a]);
  // player actions go through commands, as the HUD's would (AGENTS.md)
  g.issue({ k: 'order', u: [ws[0].id], o: { type: 'build', key: 'farm', tx: a.tx, tz: a.tz } });
  // one worker free: it raises the barracks after the farm (a shift-queued order)
  g.issue({ k: 'order', u: [(ws[1] ?? ws[0]).id], o: { type: 'build', key: 'barracks', tx: b.tx, tz: b.tz }, ...(ws[1] ? {} : { q: 1 }) });
});
if (!(await until('base', 60))) fail('base step did not advance');

// 7. train four soldiers by clicking the glowing button
await expectStep('train');
if (!(await until('train', 200, 2, async () => {
  const ready = await ev(() => {
    const b = window.game.players[0].buildings.find((b) => b.key === 'barracks' && b.built);
    if (!b) return false;
    if (!window.game.selection.includes(b)) window.hud.input.setSelection([b]);
    return b.queue.length + window.tutorial.soldiers().length < 4;
  });
  if (!ready) return;
  if (!(await glowing('.cmd.tut-glow[data-cmd^="Train"]'))) return fail('the Train button should glow');
  const btn = await page.$('.cmd.tut-glow[data-cmd^="Train"]');
  await btn.click();
}))) fail('train step did not advance');

// 8. claim the village: soldiers right-click beside it
await expectStep('village');
const vil = await ev(() => {
  window.hud.input.setSelection(window.tutorial.soldiers());
  return { x: window.tutorial.village.cx, z: window.tutorial.village.cz + 6 };
});
p = await look(vil.x, vil.z);
await page.mouse.click(p.x, p.y, { button: 'right' });
await shot('08-village');
if (!(await until('village', 200))) fail('village step did not advance');

// 9. the war table: ` (Backquote), drag a box around the army, right-click by the lair
await expectStep('table');
await page.keyboard.press('Backquote');
await page.waitForTimeout(300);
if (!(await ev(() => window.table.open))) fail('Backquote did not open the war table');
await ev(() => window.table.update(0.016));
const box = await ev(() => {
  const t = window.table;
  const us = window.tutorial.soldiers();
  const pts = us.map((u) => t.toScreen(u.pos.x, u.pos.z));
  const l = t.toScreen(window.tutorial.lair.cx, window.tutorial.lair.cz + 8);
  const r = document.querySelector('canvas.war-table').getBoundingClientRect();
  return { x0: Math.min(...pts.map((q) => q.x)) - 20 + r.left, y0: Math.min(...pts.map((q) => q.y)) - 20 + r.top, x1: Math.max(...pts.map((q) => q.x)) + 20 + r.left, y1: Math.max(...pts.map((q) => q.y)) + 20 + r.top, lx: l.x + r.left, ly: l.y + r.top, n: us.length };
});
await page.mouse.move(box.x0, box.y0);
await page.mouse.down();
await page.mouse.move(box.x1, box.y1, { steps: 4 });
await page.mouse.up();
const picked = await ev(() => window.game.selection.length);
log(`  boxed ${picked} of ${box.n} soldiers on the table`);
if (!picked) fail('box select on the war table picked nothing');
await shot('09-table');
await page.mouse.click(box.lx, box.ly, { button: 'right' });
await frames(3);
await page.keyboard.press('Backquote');
if (!(await until('table', 4))) fail('table step did not advance');

// 10. the lair: march on, fight, then step onto the relic
await expectStep('lair');
if (!(await until('lair', 400, 3, async () => {
  await ev(() => {
    const t = window.tutorial;
    const us = t.soldiers();
    const relic = window.game.entities.find((e) => e.key === 'relic' && !e.dead);
    if (relic) {
      const go = us.filter((u) => u.order.type !== 'move').map((u) => u.id);
      if (go.length) window.game.issue({ k: 'order', u: go, o: { type: 'move', x: relic.cx, z: relic.cz } });
    } else if (!t.lair.dead) {
      // anyone not already on the lair (idle, or done chasing a beast) is sent at it
      const free = us.filter((u) => !(u.order.type === 'attack' && u.order.target === t.lair) && !u.target).map((u) => u.id);
      if (free.length) window.game.issue({ k: 'order', u: free, o: { type: 'attack', target: t.lair.id } });
    }
  });
}))) {
  const s = await ev(() => {
    const g = window.game, t = window.tutorial;
    const relic = g.entities.find((e) => e.key === 'relic' && !e.dead);
    const beasts = g.entities.filter((e) => e.def?.monster && !e.dead && !e.def.size && e.distTo(t.lair.cx, t.lair.cz) < 30).length;
    return { lair: t.lair.hp, dead: t.lair.dead, army: t.soldiers().length, orders: t.soldiers().map((u) => u.order.type), beasts, relic: !!relic, pending: g.sitePending('relic'), time: Math.round(g.time) };
  });
  fail(`lair step did not advance (${JSON.stringify(s)})`);
}

// 11. night falls on its own (the tutorial hurries the dusk)
await expectStep('night');
await shot('11-night');
if (!(await until('night', 60, 1))) fail('night step did not advance');
await frames(3);
const final = await ev(() => {
  const h = document.querySelector('.tut-final h2');
  return { card: h ? h.textContent.trim() || [...h.querySelectorAll('img')].map((i) => i.alt).join(' ') : undefined, stored: localStorage.getItem('crown.tutorial') };
});
if (final.card !== 'The Realm Is Yours') fail(`final card missing: ${final.card}`);
if (final.stored !== 'done') fail(`localStorage crown.tutorial = ${final.stored}`);
log(`  finished at game time ${Math.round(await ev(() => window.game.time))}s; stored "${final.stored}"`);
await shot('12-final');
await page.click('.tut-stay');
if (await ev(() => !!document.querySelector('.tut-card'))) fail('Keep playing should close the card');

// skip works and is remembered
await page.goto(base + '/?play=1&f=horn&e=crown&d=easy&tutorial=1');
await page.waitForFunction(() => window.tutorial, null, { timeout: 90000 });
await page.click('.tut-skip');
const skipped = await ev(() => ({ card: !!document.querySelector('.tut-card'), stored: localStorage.getItem('crown.tutorial') }));
if (skipped.card || skipped.stored !== 'skipped') fail(`skip: ${JSON.stringify(skipped)}`);
else log('  skip closes the card and is remembered');

// ---------------------------------------------------------------------------
log('Part 2: first-time tips');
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
    // food: the start is 4 / 4; queue a worker at the hall
    const hall = me.buildings.find((b) => b.key === 'hall');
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
await shot('20-tip');
await page.reload();
await page.waitForFunction(() => window.tips && window.game?.hud, null, { timeout: 90000 });
await watchTips();
const again = await provoke(false);
if (again.length) fail(`tips came back after a reload: ${JSON.stringify(again)}`);
else log('  no tips repeat in the next game');

if (errors.length) fail(`page errors: ${errors.join(' | ')}`);
await browser.close();
log(failed ? 'TUTORIAL TEST FAILED' : 'TUTORIAL TEST PASSED');
process.exit(failed ? 1 : 0);
