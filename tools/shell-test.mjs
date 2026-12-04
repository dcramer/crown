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
 * Part 2 checks keys against layers: with a unit selected, F10 then Esc closes the menu; a held arrow key
 * under the menu doesn't move the camera even when the game isn't paused (as online, where the
 * menu can't pause); the war-table key (`) with the codex open doesn't open it.
 *
 * Part 4 sets up the Crowned Ring for four (you and three computers, two teams) and starts a
 * two-against-two.
 *
 * Part 5 is the game as one page: it films every way between screens (Start, Quit, Restart, Play
 * Again, Main Menu, a replay and back, Watch a Battle, a room joined and left) and fails on a frame
 * that shows nothing (flat, or all but black) and on any page load. The browser's Back must stay
 * in the game: in a battle it asks first, over a dialog it closes the dialog, from the codex,
 * a replay, a watched battle or a room it returns to the title. Then each deep link (`?play`,
 * `?replay`, `?room`, `#codex/…`, `#about`) as a fresh page.
 *
 * Part 6 plays a page older than the site: the codex chunk answers 404, as a redeploy leaves it. The
 * codex must say Crown was updated, with a Refresh on the title, and only a note in a battle (no
 * reload there), and the refresh is offered once the battle is left.
 */
import { chromium } from 'playwright-core';

const base = process.env.CROWN_URL ?? 'http://localhost:5204';
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
// --gpu: the real GPU (frame rates mean something there); otherwise software GL, as in CI
const gpu = process.argv.includes('--gpu') ? ['--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] : ['--use-angle=swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', ...gpu, '--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
// a second page decodes the filmed frames (part 5)
const lab = await browser.newPage();
await lab.setContent('<canvas width=160 height=100></canvas>');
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
const atTitle = async (settle = 1500) => {
  await page.waitForSelector('.title .start', { timeout: 120000 });
  await page.waitForFunction(() => !document.querySelector('.curtain, #boot'), null, { timeout: 120000 });
  await page.waitForTimeout(settle);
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
  // (a 1 v 1 has no team column: down goes on to seat 2's who)
  check('left and right change your people; down walks to the next control', f1 !== f0 && (await seats())[0].f === f0 && down === '1:who', `${f0} → ${f1}, focus ${down}`);
  await page.keyboard.press('Enter');
};
/** Home → Start Battle. */
const begin = () => page.click('.title .start');
const inGame = async () => {
  await page.waitForFunction(() => window.game && window.hud && !document.querySelector('.title') && !document.querySelector('.curtain, #boot'), null, { timeout: 120000 });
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
/** Battle → F10 → Quit → yes. */
const quitByMenu = async () => {
  await page.keyboard.press('F10');
  await page.click('[data-a=quit]');
  await page.click('.shell-modal.confirm .yes');
};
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
await page.keyboard.down('ArrowRight');
await page.waitForTimeout(700);
await page.keyboard.up('ArrowRight');
const f1 = await page.evaluate(() => ({ x: game.rig.focus.x, z: game.rig.focus.z }));
check('a held right arrow under the menu leaves the camera (game running)', f0.state === 'playing' && Math.hypot(f1.x - f0.x, f1.z - f0.z) < 0.01, `moved ${Math.hypot(f1.x - f0.x, f1.z - f0.z).toFixed(2)}`);
// the same key with the menu closed does move it: the check above can fail
await page.keyboard.press('Escape');
await page.evaluate(() => input.setSelection([]));
await page.mouse.move(640, 400);
await page.keyboard.down('ArrowRight');
await page.waitForTimeout(700);
await page.keyboard.up('ArrowRight');
const f2 = await page.evaluate(() => ({ x: game.rig.focus.x, z: game.rig.focus.z }));
check('control: a held right arrow with no dialog moves the camera', Math.hypot(f2.x - f1.x, f2.z - f1.z) > 0.5);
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

console.log('Part 5: one page, no blank frames, Back stays in the game');
if (await page.evaluate(() => table.open)) await page.keyboard.press('Backquote');
await page.setViewportSize({ width: 1280, height: 800 });
await quitByMenu();
await atTitle(500);
const cdp = await page.context().newCDPSession(page);
let film = [];
cdp.on('Page.screencastFrame', (f) => {
  film.push(f.data);
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
});
/** Luma spread and the share of near-black pixels in one frame, on a 160×100 thumbnail. */
const look = (b64) =>
  lab.evaluate(async (b64) => {
    const bm = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + b64)).blob());
    const g = document.querySelector('canvas').getContext('2d');
    g.drawImage(bm, 0, 0, 160, 100);
    const d = g.getImageData(0, 0, 160, 100).data;
    let s = 0, s2 = 0, dark = 0;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      s += l;
      s2 += l * l;
      if (l < 24) dark++;
    }
    const n = d.length / 4, m = s / n;
    return { sd: Math.sqrt(Math.max(0, s2 / n - m * m)), dark: dark / n };
  }, b64);
/** Film `act` until `until` and a moment after: every frame must show something, and nothing may load the page. */
const filmed = async (name, act, until) => {
  const loads = (await probe()).loads;
  film = [];
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 50, maxWidth: 640, maxHeight: 400 });
  const t0 = Date.now();
  await act();
  await until();
  const ms = Date.now() - t0;
  await page.waitForTimeout(300);
  await cdp.send('Page.stopScreencast');
  let blank = 0;
  for (const f of film) {
    const v = await look(f);
    if (v.sd < 6 || v.dark > 0.97) blank++;
  }
  const loaded = (await probe()).loads - loads;
  check(`${name}: no blank frame, no page load`, film.length > 3 && !blank && !loaded, `${film.length} frames, ${blank} blank, ${loaded} loads, ${ms} ms`);
};
const url = () => page.url().slice(base.replace(/\/$/, '').length);
const confirmUp = () => page.$('.shell-modal.confirm').then((e) => !!e);
const inBattle = () => page.evaluate(() => !!window.game && !!window.hud && !document.querySelector('.title'));
const loads0 = (await probe()).loads;

await filmed('title → battle', begin, inGame);
await filmed('battle → menu → quit → title', quitByMenu, () => atTitle(300));
const len = await page.evaluate(() => history.length);
await begin();
await inGame();
await quitByMenu();
await atTitle(300);
check('a battle and back again adds no history entries', (await page.evaluate(() => history.length)) === len, `${len} → ${await page.evaluate(() => history.length)}`);

await begin();
await inGame();
await page.goBack();
await page.waitForTimeout(300);
check('Back in a battle asks before leaving', (await confirmUp()) && (await inBattle()) && url().startsWith('/?play'), url());
await page.click('.shell-modal.confirm .close');
await page.waitForTimeout(300);
check('Cancel stays in the battle', !(await confirmUp()) && (await inBattle()) && url().startsWith('/?play'));
await page.keyboard.press('F10');
await page.click('[data-a=settings]');
await page.goBack();
await page.waitForTimeout(300);
check('Back over a dialog closes only that dialog', (await menuOpen()) && !(await page.$('.settings')) && (await inBattle()), url());
await page.goBack();
await page.waitForTimeout(300);
check('Back again closes the menu', !(await menuOpen()) && (await inBattle()));
await filmed('battle → restart', async () => {
  await page.keyboard.press('F10');
  await page.click('[data-a=restart]');
  await page.click('.shell-modal.confirm .yes');
  await page.waitForFunction(() => !window.game);
}, inGame);
await page.evaluate(() => game.issue({ k: 'surrender' }));
await page.waitForSelector('.modal.end', { timeout: 30000 });
await filmed('the end screen → Play Again', async () => {
  await page.click('.modal.end [data-a=again]');
  await page.waitForFunction(() => !window.game);
}, inGame);
// a minute of play, so the match is kept as a replay
await page.evaluate(() => game.simulate(62, game.constructor.STEP));
await page.evaluate(() => game.issue({ k: 'surrender' }));
await page.waitForSelector('.modal.end', { timeout: 30000 });
await filmed('the end screen → Main Menu', () => page.click('.modal.end [data-a=menu]'), () => atTitle(300));

await page.click('[data-m=replays]');
await page.waitForSelector('.archive [data-a=watch]');
await filmed('title → a replay', () => page.click('.archive [data-a=watch]'), async () => {
  await page.waitForSelector('.rp-leave', { timeout: 120000 });
  await page.waitForFunction(() => !document.querySelector('.curtain'));
});
const replayUrl = url();
await filmed('a replay → Leave → title', () => page.click('.rp-leave'), () => atTitle(300));
await page.goForward();
await page.waitForSelector('.rp-leave', { timeout: 120000 });
await page.waitForFunction(() => !document.querySelector('.curtain'));
check('Forward returns to the replay', url() === replayUrl, url());
await page.goBack();
await atTitle(300);
check('Back from a replay is the title, without asking', !(await confirmUp()) && url() === '/', url());

for (const [m, sel, hash] of [['codex', '.codex', '#codex'], ['about', '.about', '#about']]) {
  await page.click(`[data-m=${m}]`);
  await page.waitForSelector(sel);
  const opened = url();
  await page.goBack();
  await page.waitForTimeout(300);
  const closed = !(await page.$(sel)) && url() === '/';
  await page.goForward();
  await page.waitForSelector(sel);
  const again = url() === opened;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check(`${m}: its link is ${hash}…, Back closes it, Forward opens it, Esc closes it`, opened.startsWith(`/${hash}`) && closed && again && !(await page.$(sel)) && url() === '/', opened);
}
await page.click('[data-m=settings]');
await page.keyboard.press('Escape');

await filmed('title → Watch a Battle', () => page.click('[data-m=watch]'), inGame);
await filmed('a watched battle → Back → title, without asking', () => page.goBack(), () => atTitle(300));
await filmed('title → join a room', async () => {
  await page.fill('.mp-code', 'ZZZZ');
  await page.click('.mp-join');
}, () => page.waitForSelector('.fe.room'));
check('the room keeps the battle behind it', (await page.evaluate(() => document.querySelectorAll('#app canvas').length)) === 1);
await filmed('a room → Back → title', () => page.goBack(), () => atTitle(300));
// an open seat makes Start open a room for friends
await page.click('.fe-seat[data-i="1"] .fe-cycle[data-k=who] .next');
await page.click('.fe-seat[data-i="1"] .fe-cycle[data-k=who] .next');
await filmed('title → open a room', begin, () => page.waitForSelector('.fe.room'));
await filmed('a room → Leave → title', () => page.click('.fe.room [data-a=leave]'), () => atTitle(300));
await page.click('.fe-seat[data-i="1"] .fe-cycle[data-k=who] .prev');
await page.click('.fe-seat[data-i="1"] .fe-cycle[data-k=who] .prev');
check('no page load through all of it, and still on the game', (await probe()).loads === loads0 && page.url().startsWith(base), url());

// each link straight in: the boot loader, then that screen
// the same browser profile: the replay is kept there
const fresh = await context.newPage();
fresh.on('pageerror', (e) => errors.push(e.message));
const settled = () => fresh.waitForFunction(() => !document.querySelector('#boot, .curtain'), null, { timeout: 120000 });
for (const [path, sel] of [
  ['/?play=1&f=crown&e=horn&d=normal', '.hud'],
  [replayUrl, '.rp-leave'],
  ['/?room=ABCD&net=bc', '.fe.room'],
  ['/#codex/units/crown/cavalry', '.codex .cx-card.on'],
  ['/#about', '.about'],
]) {
  await fresh.goto('about:blank');
  const t0 = Date.now();
  // (not to load: the page loads once its first screen is built, by when the loader has gone)
  await fresh.goto(base.replace(/\/$/, '') + path, { waitUntil: 'commit' });
  const boot = await fresh.waitForSelector('#boot', { state: 'attached', timeout: 30000 }).catch(() => null);
  await fresh.waitForSelector(sel, { timeout: 120000 });
  await settled();
  check(`a link to ${path} opens on that screen, the boot loader first`, !!boot && fresh.url().endsWith(path), `${boot ? '' : 'no boot loader · '}${fresh.url().endsWith(path) ? '' : `at ${fresh.url()} · `}${Date.now() - t0} ms`);
}
await fresh.close();

console.log('Part 4: a two-against-two with computer seats');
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
// (a save from before game modes, its teams chosen seat by seat: it opens as custom teams, and with teams together
// the halls go team by team, so the sides' alliances run 1, 1, 2, 2)
check('four seats, three of them the computer, start a two-against-two', label.trim() === 'Start Battle' && m.sides === 4 && m.ais === 3 && m.allies === '101,101,102,102', JSON.stringify(m));
console.log('Part 6: a page older than the site');
// a deploy renames the lazy chunks: this page's codex is gone from the server
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const old = await ctx.newPage();
  old.on('pageerror', (e) => errors.push(e.message));
  let reloads = -1;
  old.on('load', () => reloads++);
  await ctx.route((u) => /\/(assets\/codex-[\w-]+\.js|src\/ui\/codex\.ts)$/.test(u.pathname), (r) => r.fulfill({ status: 404, body: 'gone' }));
  const note = () => old.evaluate(() => { const n = document.querySelector('.stale-note'); return n ? { text: n.textContent, refresh: !!n.querySelector('.refresh') } : null; });
  await old.goto(base);
  await old.waitForSelector('.title .start', { timeout: 120000 });
  await old.waitForFunction(() => !document.querySelector('#boot, .curtain'), null, { timeout: 120000 });
  await old.click('[data-m=codex]');
  await old.waitForSelector('.stale-note', { timeout: 15000 }).catch(() => {});
  const out = await note();
  check('out of a battle, the codex that won\'t load says Crown was updated, with Refresh', !!out?.refresh && /updated/.test(out.text) && !(await old.$('.codex')), JSON.stringify(out));
  await old.click('.stale-note .close');
  await old.click('.title .start');
  await old.waitForFunction(() => window.game && window.hud && !document.querySelector('.curtain'), null, { timeout: 120000 });
  await old.evaluate(() => document.querySelector('.stale-note')?.remove());
  await old.keyboard.press('F10');
  await old.click('[data-a=codex]');
  await old.waitForSelector('.stale-note', { timeout: 15000 }).catch(() => {});
  const mid = await note();
  check('in a battle, it says so and offers no reload', !!mid && !mid.refresh && /battle is over/.test(mid.text) && reloads === 0 && (await old.evaluate(() => !!window.game)), JSON.stringify(mid));
  await old.keyboard.press('Escape');
  await old.keyboard.press('F10');
  await old.click('[data-a=quit]');
  await old.click('.shell-modal.confirm .yes');
  await old.waitForSelector('.title .start', { timeout: 120000 });
  await old.waitForSelector('.stale-note .refresh', { timeout: 15000 }).catch(() => {});
  const after = await note();
  check('back at the title, the refresh is offered', !!after?.refresh && reloads === 0, JSON.stringify(after));
  await ctx.close();
}
check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
console.log(failed ? 'SHELL TEST FAILED' : 'SHELL TEST PASSED');
process.exit(failed ? 1 : 0);
