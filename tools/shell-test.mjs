#!/usr/bin/env node
/**
 * The shell, in headless Chromium: screens swap without page loads and leave nothing behind, and
 * dialogs own the keyboard (src/main.ts `show`, src/ui/layer.ts, AGENTS.md → Screens and dialogs).
 *
 *   npx vite --port 5204 &            # any dev server
 *   CROWN_URL=http://localhost:5204 node tools/shell-test.mjs [--gpu]
 *
 * Part 1 plays home → Start Battle → F10 → Quit → home three times, the first time by keyboard
 * alone (left and right change a seat's people, up and down walk the controls, Enter starts). After each return the
 * title must have exactly what the first one had: one live AudioContext, the same window
 * listeners, one game canvas and one frame loop, about the same frame rate, no page load and no
 * page error.
 *
 * Part 2 checks keys against layers: with a unit selected, F10 then Esc closes the menu; a held D
 * under the menu doesn't move the camera even when the game isn't paused (as online, where the
 * menu can't pause); the war-table key (`) with the codex open doesn't open it.
 *
 * Part 4 sets up the Crowned Ring for four (you and three computers, two teams) and starts a
 * two-against-two.
 */
import { chromium } from 'playwright-core';

const base = process.env.CROWN_URL ?? 'http://localhost:5204';
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
// --gpu: the real GPU (frame rates mean something there); otherwise software GL, as in CI
const gpu = process.argv.includes('--gpu') ? ['--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] : ['--use-angle=swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', ...gpu, '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

let failed = false;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` · ${detail}` : ''}`);
  if (!ok) failed = true;
};

// count what a screen leaves running: frame loops, audio contexts, window listeners, page loads
await page.addInitScript(() => {
  const pending = new Set();
  const raf = window.requestAnimationFrame.bind(window);
  const caf = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => {
    const id = raf((t) => {
      pending.delete(id);
      cb(t);
    });
    pending.add(id);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    pending.delete(id);
    caf(id);
  };
  let audio = 0;
  const AC = window.AudioContext;
  window.AudioContext = class extends AC {
    constructor(...a) {
      super(...a);
      audio++;
    }
    close() {
      audio--;
      return super.close();
    }
  };
  const live = new Set();
  const add = window.addEventListener.bind(window);
  const rem = window.removeEventListener.bind(window);
  const key = (t, f, o) => `${t}|${typeof o === 'boolean' ? o : !!o?.capture}|${f && (f.__probe ??= Math.random())}`;
  window.addEventListener = (t, f, o) => {
    const k = key(t, f, o);
    live.add(k);
    o?.signal?.addEventListener('abort', () => live.delete(k));
    return add(t, f, o);
  };
  window.removeEventListener = (t, f, o) => {
    live.delete(key(t, f, o));
    return rem(t, f, o);
  };
  let loads = 0;
  addEventListener('load', () => loads++);
  window.__probe = () => ({ loops: pending.size, audio, listeners: live.size, loads, gameCanvases: document.querySelectorAll('#app canvas').length });
});
const probe = () => page.evaluate(() => window.__probe());
/** Frames a second on the title, over two seconds once its first busy seconds are past. Software GL is slow and noisy, so this only catches a real slide. */
const fps = async () => {
  await page.waitForTimeout(2000);
  return page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => (++n, performance.now() - t0 < 2000 ? requestAnimationFrame(f) : r(n / 2)); requestAnimationFrame(f); }));
};
const atTitle = async () => {
  await page.waitForSelector('.title .start', { timeout: 120000 });
  await page.waitForTimeout(1500);
};
const focused = () => page.evaluate(() => { const a = document.activeElement; const c = a?.closest('.fe-cycle'); return c ? `${c.closest('.fe-seat')?.dataset.i ?? '-'}:${c.dataset.k}` : a?.className; });
const seats = () => page.evaluate(() => JSON.parse(localStorage.getItem('crown.match') ?? '{}').seats ?? []);
/** The same, by keyboard: change your people with left and right, walk down a control, Enter starts. */
const beginByKeys = async () => {
  await page.focus('.fe-seat[data-i="0"] .fe-cycle[data-k=f] .val');
  const f0 = (await seats())[0]?.f;
  await page.keyboard.press('ArrowRight');
  const f1 = (await seats())[0].f;
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowDown');
  const down = await focused();
  check('left and right change your people; down walks to the next control', f1 !== f0 && (await seats())[0].f === f0 && down === '0:team', `${f0} → ${f1}, focus ${down}`);
  await page.keyboard.press('Enter');
};
/** Home → Start Battle. */
const begin = () => page.click('.title .start');
const inGame = async () => {
  await page.waitForFunction(() => window.game && window.hud && !document.querySelector('.title') && !document.querySelector('.loading-card'), null, { timeout: 120000 });
  await page.waitForTimeout(800);
};
/** Until the camera stops gliding (a new battle eases in to its seat): movement is only ours after. */
const settle = () =>
  page.waitForFunction(
    () =>
      new Promise((r) => {
        const a = { ...game.rig.focus };
        setTimeout(() => r(Math.hypot(game.rig.focus.x - a.x, game.rig.focus.z - a.z) < 0.01), 400);
      }),
    null,
    { timeout: 30000, polling: 100 },
  );
const menuOpen = () => page.evaluate(() => !document.querySelector('.game-menu').closest('.modal').classList.contains('hidden'));

console.log('Part 1: three battles, back to the title each time');
await page.goto(base);
await atTitle();
await page.mouse.click(5, 5); // the gesture that lets the title's sound start
await page.waitForTimeout(500);
const first = await probe();
const rates = [await fps()];
console.log(`  title   ${JSON.stringify(first)} · ${rates[0]} fps`);
check('the first title has one audio context, one game canvas and one frame loop', first.audio === 1 && first.gameCanvases === 1 && first.loops === 1);
for (let round = 1; round <= 3; round++) {
  await (round === 1 ? beginByKeys() : begin());
  await inGame();
  await page.keyboard.press('F10');
  await page.click('[data-a=quit]');
  await page.click('.shell-modal.confirm .yes');
  await atTitle();
  const now = await probe();
  rates.push(await fps());
  console.log(`  title ${round} ${JSON.stringify(now)} · ${rates[round]} fps`);
  check(`return ${round}: same as the first title`, now.audio === 1 && now.listeners === first.listeners && now.gameCanvases === 1 && now.loops === 1, now.listeners !== first.listeners ? `listeners ${first.listeners} → ${now.listeners}` : '');
}
// a leak shows as a slide over the visits, not as the noise between two of them
check('the title frame rate holds over three returns', rates[3] >= Math.max(rates[0], rates[1]) * 0.6, rates.join(' → ') + ' fps');
check('one page load in all', (await probe()).loads === 1);

console.log('Part 2: keys and layers');
await begin();
await inGame();
await page.evaluate(() => input.setSelection(game.players[game.localTeam].units.slice(0, 1)));
await page.keyboard.press('F10');
const opened = await menuOpen();
await page.keyboard.press('Escape');
check('a unit selected: F10 opens the menu and Esc closes it', opened && !(await menuOpen()) && (await page.evaluate(() => game.selection.length)) === 1);
// online the menu can't pause the game: pretend so, and the camera must still not move
await page.evaluate(() => {
  game.setPaused = () => {};
});
await settle();
await page.keyboard.press('F10');
const f0 = await page.evaluate(() => ({ x: game.rig.focus.x, z: game.rig.focus.z, state: game.state }));
await page.keyboard.down('d');
await page.waitForTimeout(700);
await page.keyboard.up('d');
const f1 = await page.evaluate(() => ({ x: game.rig.focus.x, z: game.rig.focus.z }));
check('a held D under the menu leaves the camera (game running)', f0.state === 'playing' && Math.hypot(f1.x - f0.x, f1.z - f0.z) < 0.01, `moved ${Math.hypot(f1.x - f0.x, f1.z - f0.z).toFixed(2)}`);
// the same key with the menu closed does move it: the check above can fail
await page.keyboard.press('Escape');
await page.evaluate(() => input.setSelection([]));
await page.mouse.move(640, 400);
await page.keyboard.down('d');
await page.waitForTimeout(700);
await page.keyboard.up('d');
const f2 = await page.evaluate(() => ({ x: game.rig.focus.x, z: game.rig.focus.z }));
check('control: a held D with no dialog moves the camera', Math.hypot(f2.x - f1.x, f2.z - f1.z) > 0.5);
await page.keyboard.press('F10');
await page.click('[data-a=codex]');
await page.waitForSelector('.codex .cx-card');
await page.keyboard.press('Backquote');
check('` with the codex open leaves the war table shut', !(await page.evaluate(() => table.open)));
await page.keyboard.press('Escape');
await page.keyboard.press('Escape');
await page.keyboard.press('Backquote');
check('control: ` with no dialog opens the war table', await page.evaluate(() => table.open));

console.log('Part 3: HUD layout');
// a narrow screen and a full queue: the selection panel's columns must not slide over each other
// (the queue column once covered the health bar and stats at 1280×720)
await page.keyboard.press('Backquote');
await page.setViewportSize({ width: 1280, height: 720 });
await page.evaluate(() => {
  const me = game.players[game.localTeam];
  me.gold = me.oil = 50000;
  Object.defineProperty(me, 'foodCap', { get: () => 200 });
  const hall = me.buildings.find((b) => b.key === 'hall');
  const b = game.spawnBuilding('barracks', game.localTeam, me.faction, hall.tx + 6, hall.tz + 1, true);
  for (let i = 0; i < 5; i++) b.enqueue('unit', 'melee');
  input.setSelection([b]);
});
await page.waitForTimeout(600);
const clash = await page.evaluate(() => {
  const r = (sel) => document.querySelector(`.single > ${sel}`)?.getBoundingClientRect();
  const parts = ['.portrait', '.who', '.stats', '.sel-side'].map((s) => [s, r(s)]).filter(([, b]) => b);
  const bad = [];
  for (let i = 0; i < parts.length; i++)
    for (let j = i + 1; j < parts.length; j++) {
      const [a, A] = parts[i],
        [b, B] = parts[j];
      if (A.left < B.right - 1 && B.left < A.right - 1 && A.top < B.bottom - 1 && B.top < A.bottom - 1) bad.push(`${a}/${b}`);
    }
  const queued = document.querySelectorAll('.queue img').length;
  return { bad, queued, parts: parts.length };
});
check('1280×720, a barracks with a full queue: no panel column overlaps another', clash.parts === 4 && !clash.bad.length && clash.queued >= 5, JSON.stringify(clash));

console.log('Part 4: a two-against-two with computer seats');
if (await page.evaluate(() => table.open)) await page.keyboard.press('Backquote');
await page.keyboard.press('F10');
await page.click('[data-a=quit]');
await page.click('.shell-modal.confirm .yes');
await atTitle();
await page.evaluate(() =>
  localStorage.setItem(
    'crown.match',
    JSON.stringify({
      map: 'ring',
      n: 4,
      seats: [
        { who: 'you', f: 'crown', team: 1 },
        { who: 'easy', f: 'horn', team: 2 },
        { who: 'normal', f: 'wild', team: 1 },
        { who: 'hard', f: 'any', team: 2 },
        ...Array.from({ length: 4 }, () => ({ who: 'normal', f: 'any', team: 0 })),
      ],
    }),
  ),
);
await page.reload();
await atTitle();
const label = await page.textContent('.title .start');
await begin();
await inGame();
await page.evaluate(() => game.simulate(20));
const m = await page.evaluate(() => ({ sides: game.players.length, ais: game.ais.length, allies: game.alliance.join(',') }));
check('four seats, three of them the computer, start a two-against-two', label.trim() === 'Start Battle' && m.sides === 4 && m.ais === 3 && m.allies === '101,102,101,102', JSON.stringify(m));
check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
console.log(failed ? 'SHELL TEST FAILED' : 'SHELL TEST PASSED');
process.exit(failed ? 1 : 0);
