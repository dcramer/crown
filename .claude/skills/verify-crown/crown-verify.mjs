#!/usr/bin/env node
/**
 * Drive the real Crown game in headless Chromium and keep the proof.
 *
 *   node .claude/skills/verify-crown/crown-verify.mjs launch [run-id]   # start a dev server for this run
 *   node .claude/skills/verify-crown/crown-verify.mjs doctor  <run-dir>  # is it worth driving?
 *   node .claude/skills/verify-crown/crown-verify.mjs drive   <run-dir> <journey> [--gpu] [--device iphone|iphone-landscape|pixel|ipad] [--engine firefox|webkit] [--size 1920x1080]
 *   node .claude/skills/verify-crown/crown-verify.mjs stop    <run-dir>  # kill only what launch started
 *
 * A run dir holds url, vite.pid, vite.log and artifacts/<journey>/ (screenshots + journey.json).
 * stop never deletes the run dir: the artifacts are the proof.
 */
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { createConnection } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = execFileSync('git', ['-C', here, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const [cmd, arg, ...rest] = process.argv.slice(2);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const die = (msg) => {
  console.error(`FAIL ${msg}`);
  process.exit(1);
};

const portFree = (port) =>
  new Promise((res) => {
    const s = createConnection({ port, host: '127.0.0.1' });
    s.once('connect', () => (s.destroy(), res(false)));
    s.once('error', () => res(true));
  });

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const runDir = (d) => {
  if (!d || !existsSync(join(d, 'url'))) die(`no run dir at ${d} (run launch first)`);
  return { dir: resolve(d), url: readFileSync(join(d, 'url'), 'utf8').trim(), pid: Number(readFileSync(join(d, 'vite.pid'), 'utf8')) };
};

async function launch(id = `${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`) {
  const dir = join(process.env.CROWN_VERIFY_DIR ?? '/tmp/crown-verify', id);
  mkdirSync(join(dir, 'artifacts'), { recursive: true });
  if (!existsSync(join(root, 'node_modules'))) execFileSync('npm', ['install', '--silent'], { cwd: root, stdio: 'inherit' });
  let port = 0;
  for (let p = 5240; p < 5300 && !port; p++) if (await portFree(p)) port = p;
  if (!port) die('no free port in 5240-5299');
  const log = openSync(join(dir, 'vite.log'), 'w');
  const vite = spawn(join(root, 'node_modules/.bin/vite'), ['--port', String(port), '--strictPort', '--host', '127.0.0.1', '--bypass-lock'], { cwd: root, detached: true, stdio: ['ignore', log, log] });
  vite.unref();
  const url = `http://127.0.0.1:${port}`;
  writeFileSync(join(dir, 'vite.pid'), String(vite.pid));
  writeFileSync(join(dir, 'url'), url);
  for (let i = 0; i < 90; i++) {
    try {
      const html = await (await fetch(`${url}/`)).text();
      if (html.includes('id="boot"')) {
        console.log(`ok launch ${url} pid ${vite.pid}`);
        console.log(dir);
        return;
      }
    } catch {}
    if (!alive(vite.pid)) die(`vite exited; see ${join(dir, 'vite.log')}`);
    await wait(1000);
  }
  die(`server not serving the page after 90 s; see ${join(dir, 'vite.log')}`);
}

/** The browser engine (--engine chromium|firefox|webkit): Firefox and WebKit are Playwright's own builds. */
let engine = 'chromium';

async function browserPage(gpu, device, size = [1600, 900]) {
  const pw = await import('playwright-core');
  const { devices } = pw;
  let browser;
  if (engine !== 'chromium') browser = await pw[engine].launch({ firefoxUserPrefs: { 'media.autoplay.default': 0 } });
  else {
    const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
    if (!existsSync(exe)) die(`no Chromium at ${exe} (set CHROME)`);
    const flags = gpu ? ['--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] : ['--use-angle=swiftshader'];
    browser = await pw.chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', ...flags, '--autoplay-policy=no-user-gesture-required'] });
  }
  // a phone or tablet (--device): its viewport, touch and pixel ratio, from Playwright's descriptors
  // a desktop is 1600x900 (the battle at 3x) unless --size asks for another (1920x1080 opens at 4x)
  const page = await (await browser.newContext(device ? { ...devices[DEVICES[device]] } : { viewport: { width: size[0], height: size[1] } })).newPage();
  const errors = [];
  let loads = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  // (Firefox fires a load for the new tab's about:blank first: not one of ours)
  page.on('load', () => page.url() !== 'about:blank' && loads++);
  return { browser, page, errors, loads: () => loads };
}

/** The title is usable: the boot loader is gone and Start Battle is on screen. */
const titleReady = (page) => page.waitForFunction(() => !document.getElementById('boot')?.offsetParent && !!document.querySelector('.go.start'), null, { timeout: 90_000 });

async function doctor(d) {
  const { url, pid } = runDir(d);
  const problems = [];
  if (!alive(pid)) problems.push(`vite pid ${pid} is not running`);
  try {
    const owner = execFileSync('ss', ['-ltnpH', `sport = :${new URL(url).port}`], { encoding: 'utf8' });
    if (!owner.includes(`pid=${pid}`) && !owner.includes('node')) problems.push(`port ${new URL(url).port} is not owned by pid ${pid}`);
  } catch {}
  const head = execFileSync('git', ['-C', root, 'rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8' }).trim();
  const { browser, page, errors } = await browserPage(false);
  try {
    await page.goto(`${url}/`, { waitUntil: 'commit' });
    await titleReady(page);
    const tag = (await page.textContent('.build-tag'))?.trim() ?? '';
    if (!tag.includes(head)) problems.push(`build tag "${tag}" does not name HEAD ${head} (stale server or another checkout)`);
    if (errors.length) problems.push(`page errors: ${errors.join(' | ')}`);
    console.log(`build ${tag} · url ${url} · pid ${pid}`);
  } catch (e) {
    problems.push(`title never became usable: ${e.message.split('\n')[0]}`);
  } finally {
    await browser.close();
  }
  if (problems.length) die(problems.join('; '));
  console.log('ok doctor');
}

// ---------------------------------------------------------------------------
// Input journeys (features/input.md). They stage a quiet field beside our hall (gold, units, a barracks)
// through window.game, logged as scaffolding, then click and drag with the real mouse.

const frames = (page, n = 4) => page.evaluate((n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);

/** From the title: seat 1's people set to `short`, then Start Battle. */
async function battleAs(j, short) {
  await titleReady(j.page);
  const cyc = '.fe-seat[data-i="0"] .fe-cycle[data-k=f]';
  for (let i = 0; i < 10 && (await j.page.textContent(`${cyc} .val`))?.trim() !== short; i++) await j.page.click(`${cyc} .next`);
  j.expect((await j.page.textContent(`${cyc} .val`))?.trim() === short, `seat 1 plays the ${short}`);
  await j.page.click('.go.start');
  await j.page.waitForFunction(() => window.game && window.game.time > 1 && window.game.state === 'playing', null, { timeout: 90_000 });
}

/** Scaffolding: a deep purse, a finished barracks, and `units` ([key, dx, dz, neutral?]) spawned east of the hall, the camera on them. */
// (dz 20: south of the barracks this spawns, so no staged unit stands behind its tower and loses the pick to it)
const stage = (page, units, dx = 16, dz = 20) =>
  page.evaluate(([units, dx, dz]) => {
    const g = window.game;
    const p = g.players[g.localTeam];
    p.gold = p.oil = 20000;
    const hall = p.buildings.find((b) => b.key === 'hall');
    const x = hall.cx + dx,
      z = hall.cz + dz;
    if (!p.buildings.some((b) => b.key === 'barracks')) g.spawnBuilding('barracks', g.localTeam, p.faction, Math.floor(hall.cx / 2) - 3, Math.floor(hall.cz / 2) + 4, true);
    const ids = units.map(([k, ux, uz, neutral]) => g.spawnUnit(k, neutral ? 8 : g.localTeam, neutral ? 'horn' : p.faction, x + ux, z + uz).id);
    g.rig.jumpTo(x, z);
    return { x, z, ids, faction: p.faction, scale: g.renderer.scale };
  }, [units, dx, dz]);

/** A point on one of these units that nothing else is drawn over, the camera on it (the game's pick is read, never driven). */
const clearPointOf = async (page, ids) => {
  for (const id of ids) {
    await page.evaluate((id) => { const u = window.game.entityById(id); window.game.rig.jumpTo(u.pos.x, u.pos.z); }, id);
    await page.waitForTimeout(250);
    const d = await drawn(page, id);
    for (const q of Object.values(d.pts)) if (await page.evaluate(([x, y, id]) => window.game.hud.input.pick(x, y)?.id === id, [q.x, q.y, id])) return { id, ...q };
  }
  return null;
};

/**
 * Where a unit is drawn, worked out apart from the game's picking: its root through the camera, its
 * frame's anchor, and the opaque pixels of its current cell read from the sheet. Points to click (the
 * topmost opaque pixel: a head, a spear tip, a wing; the outermost left and right: a weapon, an arm),
 * its opaque box, and whether the old pick (a circle round 45% of the height) held each point.
 */
const drawn = (page, id) =>
  page.evaluate((id) => {
    const g = window.game,
      u = g.entityById(id),
      m = g.view.look(u).model,
      s = m.sprite,
      sh = s.sheet,
      k = g.renderer.scale;
    const P = m.root.position;
    const V = P.constructor;
    const rs = window.input.toScreen(new V(P.x, P.y + s.dy, P.z));
    const fx = rs.x - sh.ax * k,
      fy = rs.y - sh.ay * k;
    const a = sh.canvas.getContext('2d').getImageData(s.col * sh.fw, s.row * sh.fh, sh.fw, sh.fh).data;
    let top = null, left = null, right = null, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = 0; y < sh.fh; y++)
      for (let x = 0; x < sh.fw; x++) {
        if (a[(y * sh.fw + x) * 4 + 3] < 128) continue;
        if (!top) top = { x, y };
        if (!left || x < left.x) left = { x, y };
        if (!right || x > right.x) right = { x, y };
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
      }
    const at = (q) => ({ x: Math.round(fx + (q.x + 0.5) * k), y: Math.round(fy + (q.y + 0.5) * k) });
    const c = window.input.toScreen(new V(u.pos.x, u.pos.y + u.height * 0.45, u.pos.z));
    const r = Math.max(12, u.radius * 1.2 * 8 * k);
    const pts = { head: at(top), left: at(left), right: at(right), middle: at({ x: (x0 + x1) / 2 - 0.5, y: (y0 + y1) / 2 - 0.5 }) };
    const old = Object.fromEntries(Object.entries(pts).map(([n, q]) => [n, Math.hypot(q.x - c.x, q.y - c.y) < r]));
    const oldBox = window.input.toScreen(new V(u.pos.x, u.pos.y + u.height * 0.3, u.pos.z));
    return { key: u.key, air: u.domain === 'air', pts, old, box: { x0: fx + x0 * k, y0: fy + y0 * k, x1: fx + x1 * k, y1: fy + y1 * k }, oldPoint: { x: oldBox.x, y: oldBox.y } };
  }, id);

const selected = (page) => page.evaluate(() => window.game.selection.map((e) => e.id));

/** Wall names and which build menu holds them, for each people that raises walls (defs.ts BUILD_MENU). */
const WALLS = [
  ['Empire', 'Palisade Wall', 'Basic'],
  ['Night Elms', 'Bramble Hedge', 'Advanced'],
  ['Council', 'Coping Wall', 'Basic'],
  ['Rimeswarm', 'Ice Wall', 'Basic'],
  ['Company', 'Pavise', 'Basic'],
];
const WALL_RUN = 8;

/** One people: select two workers with a box, open the wall card, Shift-drag a line of WALL_RUN, check it stands. */
async function wallLine(j, [short, name, menu]) {
  const page = j.page;
  await battleAs(j, short);
  const st = await stage(page, [['worker', -1, 0], ['worker', 1, 0]], 12, 10);
  await frames(page, 6);
  // a run of tiles near the workers where every segment can stand (scaffolding: the test picks a fair spot)
  const run = await page.evaluate(([x, z, n]) => {
    const g = window.game, t = g.localTeam;
    const ok = (tx, tz) => g.canPlace(t, 'wall', tx, tz) && g.fog.isExplored(tx * 2 + 1, tz * 2 + 1);
    for (let r = 2; r < 14; r++)
      for (let dz = -r; dz <= r; dz++) {
        const tz = Math.floor(z / 2) + dz, tx0 = Math.floor(x / 2) - Math.floor(n / 2) + (dz & 1 ? r : -r) % 3;
        let all = true;
        for (let i = 0; i < n && all; i++) all = ok(tx0 + i, tz);
        if (all) return { tx0, tz };
      }
    return null;
  }, [st.x, st.z, WALL_RUN]);
  j.expect(!!run, `${short}: found ${WALL_RUN} free tiles in a row to wall`);
  if (!run) return;
  await page.evaluate(([tx, tz]) => window.game.rig.jumpTo(tx * 2 + 8, tz * 2), [run.tx0, run.tz]);
  await frames(page, 4);
  const ws = await Promise.all(st.ids.map((id) => drawn(page, id)));
  const bx0 = Math.min(...ws.map((w) => w.box.x0)) - 6, by0 = Math.min(...ws.map((w) => w.box.y0)) - 6;
  const bx1 = Math.max(...ws.map((w) => w.box.x1)) + 6, by1 = Math.max(...ws.map((w) => w.box.y1)) + 6;
  await page.mouse.move(bx0, by0);
  await page.mouse.down();
  await page.mouse.move(bx1, by1, { steps: 4 });
  await page.mouse.up();
  const sel = await selected(page);
  j.expect(st.ids.every((id) => sel.includes(id)), `${short}: a box round the two workers selects them`);
  await page.click(`.card .cmd[data-cmd="Build ${menu} Structure"]`);
  await page.click(`.card .cmd[data-cmd="Build ${name}"]`);
  const scr = (tx, tz) => page.evaluate(([tx, tz]) => { const g = window.game; const v = window.input.toScreen(new g.camera.position.constructor(tx * 2 + 1, 0, tz * 2 + 1)); return { x: Math.round(v.x), y: Math.round(v.y) }; }, [tx, tz]);
  const a = await scr(run.tx0, run.tz),
    b = await scr(run.tx0 + WALL_RUN - 1, run.tz);
  await page.mouse.move(a.x, a.y);
  await frames(page, 2);
  await page.keyboard.down('Shift');
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 10 });
  await frames(page, 3);
  const preview = await page.evaluate(() => ({ tiles: window.input.line.length, ok: window.input.lineOk.filter(Boolean).length }));
  await j.step(`${short}: Shift-drag previews a line of ${name}s`, { preview, from: a, to: b });
  j.expect(preview.tiles === WALL_RUN && preview.ok === WALL_RUN, `${short}: the preview shows ${WALL_RUN} buildable segments (${preview.ok}/${preview.tiles})`);
  await page.mouse.up();
  await page.keyboard.up('Shift');
  const orders = await page.evaluate((ids) => ids.flatMap((id) => { const u = window.game.entityById(id); return [u.order, ...u.orderQueue].filter((o) => o.type === 'build' && o.key === 'wall').map((o) => `${o.tx},${o.tz}`); }), st.ids);
  const want = Array.from({ length: WALL_RUN }, (_, i) => `${run.tx0 + i},${run.tz}`);
  j.expect(want.every((t) => orders.includes(t)), `${short}: the workers hold a build order for every segment (${orders.length})`);
  // scaffolding: fast-forward with the real fixed step until the line stands (or a minute and a half)
  const walls = await page.evaluate(([tx0, tz, n]) => {
    const g = window.game;
    const count = () => g.players[g.localTeam].buildings.filter((b) => b.key === 'wall' && !b.dead && b.tz === tz && b.tx >= tx0 && b.tx < tx0 + n).length;
    for (let i = 0, m = Math.round(90 / g.constructor.STEP); i < m && count() < n; i++) g.step();
    return count();
  }, [run.tx0, run.tz, WALL_RUN]);
  await frames(page, 3);
  await j.step(`${short}: the line stands (fast-forwarded, scaffolding)`, { walls, orders });
  j.expect(walls === WALL_RUN, `${short}: ${WALL_RUN} ${name} segments stand on the line (${walls})`);
  await page.keyboard.press('Escape');
  await page.keyboard.press('F10');
  await page.click('[data-a=quit]');
  await page.click('.modal.confirm .yes');
}

/** A journey is a list of named steps; each records what was done and what state followed. */
// ---------------------------------------------------------------------------
// Mobile observer journeys (features/mobile-observer.md). A phone or tablet watches; these drive it with real
// touches (Chrome's touch input over CDP: one finger to drag, two to pinch) on Playwright's device descriptors.

/** `--device` names: the descriptor each emulates (viewport, touch, mobile, device pixel ratio). */
const DEVICES = { iphone: 'iPhone 13', 'iphone-landscape': 'iPhone 13 landscape', pixel: 'Pixel 7', ipad: 'iPad Pro 11' };

/** Real touches: tap, a one-finger drag and a two-finger pinch, each sent as the browser's own touch input. */
async function touchscreen(page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  return {
    tap: (x, y) => page.touchscreen.tap(x, y),
    async drag(x0, y0, x1, y1, steps = 10) {
      await send('touchStart', [{ x: x0, y: y0, id: 1 }]);
      const at = (i) => [{ x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps, id: 1 }];
      for (let i = 1; i < steps; i++) {
        await send('touchMove', at(i));
        await frames(page, 1);
      }
      // a flick lets go at once after its last move: both sent together, so no frame falls between them
      await Promise.all([send('touchMove', at(steps)), send('touchEnd', [])]);
    },
    /** Two fingers either side of (cx, cy), from `d0` apart to `d1`. */
    async pinch(cx, cy, d0, d1, steps = 10) {
      const at = (d) => [{ x: cx - d / 2, y: cy, id: 1 }, { x: cx + d / 2, y: cy, id: 2 }];
      await send('touchStart', at(d0));
      for (let i = 1; i <= steps; i++) {
        await send('touchMove', at(d0 + ((d1 - d0) * i) / steps));
        await frames(page, 1);
      }
      await send('touchEnd', []);
    },
  };
}

/** The camera (where it is headed and where it is) and the zoom. */
const cam = (page) => page.evaluate(() => { const r = window.game.rig; return { x: +r.focus.x.toFixed(2), z: +r.focus.z.toFixed(2), tx: +r.target.x.toFixed(2), tz: +r.target.z.toFixed(2), scale: window.game.renderer.scale }; });

/** Elements under `sel` that are on screen but smaller than a fingertip (about 44 px) either way. */
const smallTargets = (page, sel) =>
  page.$$eval(sel, (els) => els.filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map((e) => ({ e, r: e.getBoundingClientRect() })).filter(({ r }) => r.width < 43 || r.height < 39).map(({ e, r }) => `${e.className || e.tagName}:${e.textContent.trim().slice(0, 16)} ${Math.round(r.width)}x${Math.round(r.height)}`));

/** Nothing sticks out of the screen sideways (a phone would scroll the page). */
const fitsWidth = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

/** Title (a phone or tablet) → Watch a Battle → spectating, by taps. */
async function mobileWatch(j) {
  await JOURNEYS['mobile-title'](j);
  await j.page.tap('.fe-more [data-m=watch]');
  await j.page.waitForFunction(() => window.game && window.game.time > 1 && window.game.hud, null, { timeout: 90_000 });
  await frames(j.page, 6);
  const s = await j.page.evaluate(() => ({ url: location.search, compact: document.querySelector('.hud')?.classList.contains('compact'), card: !!document.querySelector('.hud .card')?.offsetParent, board: !!document.querySelector('.info .obs') }));
  await j.step('watching a battle', s);
  j.expect(s.url.includes('spectate=1'), 'the URL marks a watched battle');
  j.expect(s.compact && !s.card, 'the observer console is compact, with no command card');
  j.expect(s.board, 'the observer board shows every side');
  const small = await smallTargets(j.page, '.hud .menu-btn, .hud .obs-side, .hud .obs-fold');
  j.expect(!small.length, `the HUD's buttons are a fingertip wide (${small.join(', ')})`);
  j.expect(await fitsWidth(j.page), 'the HUD fits the screen sideways');
}

const JOURNEYS = {
  async 'mobile-title'(j) {
    await j.page.goto(`${j.url}/`, { waitUntil: 'commit' });
    await titleReady(j.page);
    await frames(j.page, 4);
    const s = await j.page.evaluate(() => ({
      touch: document.documentElement.classList.contains('touch'),
      watchOnly: !!document.querySelector('.fe.watch-only'),
      note: document.querySelector('.fe-watchnote')?.textContent ?? '',
      start: !!document.querySelector('.go.start')?.offsetParent,
      seats: !!document.querySelector('.fe-seat')?.offsetParent,
      entries: [...document.querySelectorAll('.fe-more [data-m]')].filter((b) => b.offsetParent).map((b) => b.dataset.m),
      join: !!document.querySelector('.mp-code')?.offsetParent && document.querySelector('.mp-join')?.textContent,
      viewport: document.querySelector('meta[name=viewport]')?.content,
    }));
    await j.step(`title on ${j.device}`, s);
    j.expect(s.touch && s.watchOnly, 'a touchscreen gets the watch-only title');
    j.expect(/mouse and keyboard/.test(s.note), 'a note says why a seat cannot be taken');
    j.expect(!s.start && !s.seats, 'no seats and no Start Battle on a touchscreen');
    j.expect(['watch', 'replays'].every((m) => s.entries.includes(m)), 'Watch a Battle and Replays are offered');
    j.expect(s.join === 'Watch', "a room's code can be entered, to watch it");
    j.expect(/viewport-fit=cover/.test(s.viewport ?? '') && /user-scalable=no/.test(s.viewport ?? ''), 'the viewport covers the notch and the page does not zoom');
    const small = await smallTargets(j.page, '.fe-more button, .mp-join, .mp-code');
    j.expect(!small.length, `every control is a fingertip wide (${small.join(', ')})`);
    j.expect(await fitsWidth(j.page), 'the title fits the screen sideways');
  },
  async 'mobile-watch'(j) {
    const { page } = j;
    await mobileWatch(j);
    const t = await touchscreen(page);
    const { w, h } = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    // pan: a finger dragged left and up moves the view right and down, by as much ground as it crossed
    const c0 = await cam(page);
    await t.drag(w * 0.7, h * 0.45, w * 0.3, h * 0.3);
    await frames(page, 4);
    const c1 = await cam(page);
    await j.step('one finger dragged the view', { before: c0, after: c1 });
    j.expect(c1.x > c0.x + 3 && c1.z > c0.z + 1, `a drag pans the camera (${c0.x},${c0.z} → ${c1.x},${c1.z})`);
    // the glide: let go mid-flick and the view runs on a little
    await page.waitForTimeout(400);
    const c2 = await cam(page);
    j.expect(c2.tx > c1.tx, `the view glides on after the flick (${c1.tx} → ${c2.tx})`);
    // pinch: fingers apart zoom in, together zoom out, within the zoom's range
    await t.pinch(w / 2, h * 0.4, 80, Math.min(w - 20, 260));
    await frames(page, 3);
    const z1 = await cam(page);
    await j.step('pinched apart', { scale: [c2.scale, z1.scale] });
    j.expect(z1.scale > c2.scale && z1.scale <= 5, `pinching apart zooms in (${c2.scale} → ${z1.scale})`);
    await t.pinch(w / 2, h * 0.4, Math.min(w - 20, 260), 60);
    await frames(page, 3);
    const z2 = await cam(page);
    await j.step('pinched together', { scale: [z1.scale, z2.scale] });
    j.expect(z2.scale < z1.scale && z2.scale >= 1, `pinching together zooms out (${z1.scale} → ${z2.scale})`);
    // the minimap: a tap jumps there, a drag scrubs along
    const mm = await page.$eval('.minimap', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    j.expect(mm.w >= 88, `the minimap is big enough to aim at (${Math.round(mm.w)} px)`);
    await t.tap(mm.x + mm.w * 0.8, mm.y + mm.h * 0.25);
    await frames(page, 30);
    const m1 = await cam(page);
    await j.step('tapped the minimap', { cam: m1 });
    j.expect(Math.abs(m1.tx / 512 - 0.8) < 0.08, `a minimap tap jumps the view there (x ${m1.tx} of 512)`);
    await t.drag(mm.x + mm.w * 0.8, mm.y + mm.h * 0.25, mm.x + mm.w * 0.3, mm.y + mm.h * 0.6);
    await frames(page, 30);
    const m2 = await cam(page);
    await j.step('dragged along the minimap', { cam: m2 });
    j.expect(Math.abs(m2.tx / 512 - 0.3) < 0.08, `a drag on the minimap scrubs the view along (x ${m2.tx} of 512)`);
    // a unit: the minimap to any side's people out in the open (early on one side's may all be in mines and sites;
    // a Company squad selects as one, so its men are passed over), then a tap on one shows it (read-only), a double tap follows it
    // (workers duck into mines and sites, so the one aimed at is chosen afresh on each try)
    const onScreen = () => page.evaluate(() => {
      const g = window.game, i = window.input;
      const u = g.players.flatMap((p) => p.units).find((u) => { if (u.dead || u.hidden || !g.view.shown(u) || g.companies.company.expand([u]).length > 1) return false; const s = i.toScreen(u.pos); return s.x > 30 && s.x < innerWidth - 30 && s.y > 90 && s.y < innerHeight - 200; });
      return u?.id;
    });
    let id, sel = [];
    for (let i = 0; i < 8 && !(sel.length === 1 && sel[0] === id); i++) {
      id = await onScreen();
      if (!id) {
        const at = await page.evaluate(() => { const g = window.game, u = g.players.flatMap((p) => p.units).find((u) => !u.dead && !u.hidden && g.companies.company.expand([u]).length === 1); return u && { x: u.pos.x / 512, z: u.pos.z / 512 }; });
        if (!at) { await frames(page, 90); continue; }
        await t.tap(mm.x + mm.w * at.x, mm.y + mm.h * at.z);
        await frames(page, 40);
        id = await onScreen();
      }
      if (!id) continue;
      const d = await drawn(page, id);
      await t.tap(d.pts.middle.x, d.pts.middle.y);
      await frames(page, 2);
      sel = await selected(page);
    }
    await frames(page, 6);
    const info = await page.evaluate(() => ({ name: document.querySelector('.hud .info .name')?.textContent ?? '', cmds: [...document.querySelectorAll('.hud .card .cmd[data-cmd]')].filter((b) => b.offsetParent).length }));
    await j.step('tapped a unit: its info', { selected: sel, ...info });
    j.expect(sel.length === 1 && sel[0] === id, `a tap on a unit shows it (selected ${sel.join(',') || 'nothing'})`);
    j.expect(!!info.name && info.cmds === 0, `its info shows, with nothing to command (${info.name})`);
    // (a busy software-GL frame can hold a tap back past the double tap's 400 ms: up to three tries)
    let first;
    for (let i = 0; i < 3 && first !== id; i++) {
      const d = await drawn(page, id);
      await t.tap(d.pts.middle.x, d.pts.middle.y);
      await t.tap(d.pts.middle.x, d.pts.middle.y);
      first = await page.evaluate(() => window.input.observer.following?.id);
    }
    await page.waitForTimeout(1500);
    // (a worker that ducks into a mine or a site meanwhile ends the follow: then only the start is checked)
    const f = await page.evaluate((id) => { const u = window.game.entityById(id), r = window.game.rig; return { first: null, following: window.input.observer.following?.id, hidden: u.hidden, dist: Math.hypot(u.pos.x - r.target.x, u.pos.z - r.target.z) }; }, id);
    f.first = first;
    await j.step('double-tapped: following the unit', f);
    j.expect(first === id, `a double tap follows the unit (following ${first})`);
    j.expect(f.following === id ? f.dist < 1 : f.hidden, `the camera stays on it while it is out (${f.dist.toFixed(2)} away, following ${f.following})`);
    await t.drag(w * 0.5, h * 0.4, w * 0.4, h * 0.35);
    j.expect(!(await page.evaluate(() => window.input.observer.following)), 'a drag stops following');
    // the side: the watched side cycles, and the camera goes to its seat
    const side0 = await page.textContent('.obs-side');
    await page.tap('.obs-side');
    await frames(page, 10);
    const side1 = await page.textContent('.obs-side');
    await j.step('next side', { sides: [side0, side1] });
    j.expect(side0 !== side1, `the side button moves to the next side (${side0} → ${side1})`);
    // the board folds away and back
    await page.tap('.obs-fold');
    await frames(page, 2);
    const folded = await page.evaluate(() => !document.querySelector('.hud .info')?.offsetParent);
    await j.step('board folded', { folded });
    await page.tap('.obs-fold');
    await frames(page, 2);
    j.expect(folded && (await page.evaluate(() => !!document.querySelector('.hud .info')?.offsetParent)), 'the board folds away and comes back');
  },
  async 'mobile-replay'(j) {
    const { page } = j;
    await mobileWatch(j);
    // scaffolding: a battle is kept as a replay once it has run a minute (game.step: the real fixed step)
    await page.evaluate(() => { const g = window.game; for (let i = 0, n = Math.round(65 / g.constructor.STEP); i < n; i++) g.step(); });
    await j.step('watched battle fast-forwarded past one minute (scaffolding)');
    await page.tap('.hud .menu-btn');
    await page.tap('[data-a=quit]');
    await page.tap('.modal.confirm .yes');
    await titleReady(page);
    await page.tap('.fe-more [data-m=replays]');
    await page.waitForSelector('.ar-row', { timeout: 15_000 });
    await j.step('replay list');
    await page.tap('.ar-row [data-a=watch]');
    await page.waitForFunction(() => location.search.includes('replay=') && window.game && window.game.time > 0.5 && document.querySelector('.replay-bar'), null, { timeout: 60_000 });
    await frames(page, 6);
    const bar = await page.$eval('.replay-bar', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    await j.step('replay playing', { bar });
    const small = await smallTargets(page, '.replay-bar button, .replay-bar select, .replay-bar .rp-tl');
    j.expect(!small.length, `the replay's controls are a fingertip wide (${small.join(', ')})`);
    j.expect(bar.x >= 0 && bar.x + bar.w <= (await page.evaluate(() => innerWidth)) + 1 && (await fitsWidth(page)), 'the replay bar fits the screen');
    await page.tap('.rp-play');
    const paused = await page.evaluate(() => window.game.lockstep.paused);
    await page.tap('.rp-play');
    const resumed = !(await page.evaluate(() => window.game.lockstep.paused));
    await page.tap('.rp-speeds [data-s="4"]');
    const speed = await page.evaluate(() => window.game.lockstep.speed);
    await j.step('play, pause and speed by taps', { paused, resumed, speed });
    j.expect(paused && resumed, 'a tap pauses and another plays on');
    j.expect(speed === 4, 'a tap sets the speed (4×)');
    // scrub: a finger along the timeline seeks forward, then back
    const tl = await page.$eval('.rp-tl', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top + r.height / 2, w: r.width }; });
    const end = await page.evaluate(() => Number(document.querySelector('.rp-seek').max));
    const t = await touchscreen(page);
    await t.drag(tl.x + tl.w * 0.1, tl.y, tl.x + tl.w * 0.75, tl.y);
    await page.waitForFunction((f) => window.game.frameNo >= f && !document.querySelector('.replay-bar.seeking'), end * 0.7, { timeout: 60_000 });
    const fwd = await page.evaluate(() => window.game.frameNo);
    await j.step('scrubbed forward by touch', { frame: fwd, end });
    j.expect(fwd >= end * 0.7, `a drag along the timeline seeks forward (${fwd} of ${end})`);
    await t.drag(tl.x + tl.w * 0.75, tl.y, tl.x + tl.w * 0.25, tl.y);
    await page.waitForFunction((f) => window.game && window.game.frameNo < f && document.querySelector('.replay-bar'), end * 0.5, { timeout: 60_000 });
    // (going back rebuilds the replay at that frame, under the curtain: let it lift)
    await page.waitForTimeout(1500);
    const back = await page.evaluate(() => ({ frame: window.game.frameNo, url: location.search }));
    await j.step('scrubbed back by touch', back);
    j.expect(Math.abs(back.frame - end * 0.25) < end * 0.1, `a drag back seeks back (${back.frame} of ${end})`);
  },
  async 'mobile-room'(j) {
    // A friend hosts a room on a desktop; the phone opens the room's link, takes a watcher's place, and watches the battle.
    const { page } = j;
    const code = 'M' + Math.random().toString(36).slice(2, 7).toUpperCase();
    const host = await (await page.context().browser().newContext({ viewport: { width: 1280, height: 800 } })).newPage();
    try {
      await host.goto(`${j.url}/?room=${code}`, { waitUntil: 'commit' });
      await host.waitForFunction(() => window.net?.isHost() && document.querySelector('.fe-seat[data-i="1"]'), null, { timeout: 60_000 });
      await page.goto(`${j.url}/?room=${code}`, { waitUntil: 'commit' });
      await page.waitForFunction(() => document.querySelector('.fe.room.watch-only') && /\(you\)/.test(document.querySelector('.fe-watchers .names')?.textContent ?? ''), null, { timeout: 60_000 });
      const s = await page.evaluate(() => ({ note: document.querySelector('.fe-watchnote')?.textContent, seatButton: !!document.querySelector('[data-a=watch]')?.offsetParent, watchers: document.querySelector('.fe-watchers .names')?.textContent }));
      await j.step('the room, watching', s);
      j.expect(!!s.note && !s.seatButton, 'the phone watches, with a note and no way to take a seat');
      j.expect(await fitsWidth(page), 'the room fits the screen sideways');
      // the host seats the computer in seat 2 and starts
      const who = '.fe-seat[data-i="1"] .fe-cycle[data-k=who]';
      for (let i = 0; i < 6 && (await host.textContent(`${who} .val`))?.trim() !== 'Normal AI'; i++) await host.click(`${who} .next`);
      await host.waitForSelector('.start:not([disabled])', { timeout: 15_000 });
      await host.click('.start');
      await page.waitForFunction(() => window.game && window.game.time > 1 && window.game.opts.spectate && window.game.opts.online && window.game.hud, null, { timeout: 90_000 });
      await frames(page, 6);
      const t = await touchscreen(page);
      const { w, h } = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      const c0 = await cam(page);
      await t.drag(w * 0.7, h * 0.4, w * 0.3, h * 0.3);
      await frames(page, 4);
      const c1 = await cam(page);
      const hud = await page.evaluate(() => ({ url: location.search, compact: document.querySelector('.hud')?.classList.contains('compact'), board: !!document.querySelector('.info .obs') }));
      await j.step('watching the online battle', { ...hud, before: c0, after: c1 });
      j.expect(hud.compact && hud.board, 'the online observer gets the compact console and the board');
      j.expect(c1.x > c0.x + 3, `a drag pans the online observer's view (${c0.x} → ${c1.x})`);
    } finally {
      await host.context().close();
    }
  },
  async 'mobile-many'(j) {
    // Eight sides watched on the device (the Hearthmouth): every side's row on the board, none cut off, and the side button
    // visits each. (One map per journey: a second would be a second page load.)
    const { page } = j;
    for (const [q, n] of [['map=hearth&n=8', 8]]) {
      await page.goto(`${j.url}/?play=1&spectate=1&d=normal&seed=77&${q}`, { waitUntil: 'commit' });
      await page.waitForFunction(() => window.game && window.game.time > 1 && window.game.hud, null, { timeout: 120_000 });
      await page.evaluate(() => window.game.simulate(120)); // scaffolding: two minutes in, so every row has numbers
      await frames(page, 20);
      const s = await page.evaluate(() => {
        const info = document.querySelector('.hud .info').getBoundingClientRect();
        const rows = [...document.querySelectorAll('.obs-r')].map((e) => e.getBoundingClientRect());
        return {
          sides: window.game.players.length,
          rows: rows.length,
          rowH: Math.min(...rows.map((r) => Math.round(r.height))),
          cut: rows.filter((r) => r.bottom > info.bottom + 1 || r.top < info.top - 1 || r.right > info.right + 1).length,
        };
      });
      const seen = new Set();
      for (let i = 0; i <= n; i++) {
        seen.add(await page.evaluate(() => window.game.hud.watchedTeam));
        await page.tap('.obs-side');
        await page.waitForTimeout(120);
      }
      await j.step(`${n} sides watched (${q})`, { ...s, sidesVisited: seen.size });
      j.expect(s.sides === n && s.rows === n, `the board has a row for each of the ${n} sides (${s.rows})`);
      j.expect(!s.cut, `no row is cut off the board (${s.cut})`);
      j.expect(s.rowH >= 18, `rows stay readable (${s.rowH} px)`);
      j.expect(seen.size === n, `the side button visits every side (${seen.size} of ${n})`);
      j.expect(await fitsWidth(page), 'the HUD fits the screen sideways');
    }
  },
  async 'mobile-perf'(j) {
    // A mid-game battle watched on the device, with the CPU slowed 4× (a phone's CPU next to the dev box).
    const { page } = j;
    await page.goto(`${j.url}/?play=1&f=crown&e=horn&d=hard&spectate=1&seed=4242`, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.game && window.game.time > 1 && window.game.hud, null, { timeout: 90_000 });
    // scaffolding: eight minutes of the match run without drawing, the terrain painted, then the camera to the biggest fight
    const st = await page.evaluate(() => {
      const g = window.game;
      for (let i = 0, n = Math.round(480 / g.constructor.STEP); i < n; i++) g.step();
      // (the background painter has long finished eight minutes into a match; fast-forwarding drew no frames for it)
      g.terrain.paintAll();
      const army = g.players.flatMap((p) => p.units.filter((u) => !u.dead && !u.hidden && !u.isWorker));
      let best = null, most = -1;
      for (const u of army) {
        const n = army.filter((v) => Math.hypot(v.pos.x - u.pos.x, v.pos.z - u.pos.z) < 20).length;
        if (n > most) [best, most] = [u, n];
      }
      if (best) g.rig.jumpTo(best.pos.x, best.pos.z);
      return { time: Math.round(g.time), units: g.players.reduce((s, p) => s + p.units.filter((u) => !u.dead).length, 0), nearCamera: most };
    });
    await frames(page, 30);
    await j.step('mid-game, camera on the biggest army (scaffolding)', st);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const r = await page.evaluate(
      () =>
        new Promise((res) => {
          // where a frame's time goes (as tools/perf-scene.mjs splits it), averaged over the frames drawn
          const g = window.game, acc = {};
          const wrap = (o, k, name) => {
            if (!o || typeof o[k] !== 'function') return;
            const f = o[k];
            acc[name] = 0;
            o[k] = function (...a) { const s = performance.now(); const v = f.apply(this, a); acc[name] += performance.now() - s; return v; };
          };
          wrap(g, 'tick', 'sim');
          for (const ai of g.ais) wrap(ai, 'update', 'ai');
          wrap(g.fog, 'update', 'fog');
          wrap(g.view.fx, 'update', 'effects');
          wrap(g.view.terrain, 'update', 'terrain');
          wrap(g.hud, 'update', 'hud');
          wrap(g.view.sprites, 'build', 'sprites');
          wrap(g.renderer, 'render', 'render');
          const ts = [];
          const t0 = performance.now();
          const f = (t) => {
            ts.push(t);
            if (t - t0 < 8000) requestAnimationFrame(f);
            else {
              const d = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b);
              const ms = Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, +(v / (ts.length - 1)).toFixed(2)]));
              res({ ms, fps: +((ts.length - 1) / ((ts[ts.length - 1] - ts[0]) / 1000)).toFixed(1), p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), scale: window.game.renderer.scale, time: Math.round(window.game.time) });
            }
          };
          requestAnimationFrame(f);
        }),
    );
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await j.step('frame rate at 4× CPU throttle', { ...r, gpu: j.gpu });
    // software GL rasterises on the CPU too, and the throttle slows it: the 30 fps bar is for the real GPU (--gpu)
    if (j.gpu) j.expect(r.fps >= 30, `30 fps or more watching mid-game at 4× CPU throttle (${r.fps})`);
  },
  async title(j) {
    await j.page.goto(`${j.url}/`, { waitUntil: 'commit' });
    await j.shot('boot');
    await titleReady(j.page);
    const buttons = await j.page.$$eval('.fe-more [data-m]', (b) => b.map((x) => x.getAttribute('data-m')));
    await j.step('title drawn', { build: await j.page.textContent('.build-tag'), more: buttons });
    j.expect(['watch', 'replays', 'codex', 'settings', 'about'].every((m) => buttons.includes(m)), 'title lists watch, replays, codex, settings, about');
  },
  async 'start-battle'(j) {
    await JOURNEYS.title(j);
    await j.page.click('.go.start');
    await j.page.waitForFunction(() => window.game && window.game.time > 1, null, { timeout: 90_000 });
    const s = await j.page.evaluate(() => ({ url: location.search, time: window.game.time, me: window.game.players[0].faction, units: window.game.players[0].units.length, buildings: window.game.players[0].buildings.length }));
    await j.step('battle running', s);
    j.expect(s.url.includes('play=1') && s.units > 0 && s.buildings > 0, 'battle has your units and hall, and the URL names the match');
  },
  async 'menu-codex'(j) {
    await JOURNEYS['start-battle'](j);
    await j.page.keyboard.press('F10');
    await j.page.waitForSelector('[data-a=codex]', { state: 'visible' });
    await j.step('in-match menu open');
    await j.page.click('[data-a=codex]');
    await j.page.waitForSelector('.modal.codex', { state: 'visible', timeout: 15_000 });
    const head = await j.page.textContent('.modal.codex h2, .modal.codex .cx-title, .modal.codex');
    await j.step('codex open from the in-match menu');
    j.expect(/Codex/.test(head ?? ''), 'the codex dialog shows its title');
    await j.page.keyboard.press('Escape');
    await j.page.waitForSelector('.modal.codex', { state: 'detached', timeout: 5_000 }).catch(() => {});
    j.expect(!(await j.page.$('.modal.codex:visible')), 'Esc closes the codex');
    await j.step('codex closed');
  },
  async 'quit-to-title'(j) {
    await JOURNEYS['start-battle'](j);
    await j.page.keyboard.press('F10');
    await j.page.click('[data-a=quit]');
    await j.page.click('.modal.confirm .yes');
    await titleReady(j.page);
    await j.step('back on the title', { path: await j.page.evaluate(() => location.pathname + location.search) });
    j.expect(!(await j.page.evaluate(() => location.search.includes('play='))), 'URL no longer names the match');
  },
  async 'setup-cyclers'(j) {
    await JOURNEYS.title(j);
    const val = (sel) => j.page.textContent(`${sel} .val`).then((t) => t?.trim());
    const map0 = await val('.fe-cycle[data-k=map]');
    await j.page.click('.fe-cycle[data-k=map] .next');
    const map1 = await val('.fe-cycle[data-k=map]');
    const who0 = await val('.fe-seat[data-i="1"] .fe-cycle[data-k=who]');
    await j.page.click('.fe-seat[data-i="1"] .fe-cycle[data-k=who] .next');
    const who1 = await val('.fe-seat[data-i="1"] .fe-cycle[data-k=who]');
    await j.step('cyclers changed', { map: [map0, map1], seat2: [who0, who1] });
    j.expect(map0 !== map1, 'the map cycler changes the map');
    j.expect(who0 !== who1, "seat 2's who cycler changes who sits there");
  },
  async purse(j) {
    // Title → the Purse cycler walks Low, Default, High and keeps the choice → Start: every side opens with that purse
    const { page } = j;
    await JOURNEYS.title(j);
    const val = () => page.textContent('.fe-opt[data-o=purse] .fe-cycle .val').then((t) => t?.trim());
    const seen = [await val()];
    for (let i = 0; i < 3; i++) {
      await page.click('.fe-opt[data-o=purse] .fe-cycle .next');
      seen.push(await val());
    }
    await j.step('the Purse cycler walked', { seen });
    j.expect(seen.join(',') === 'Default,High,Low,Default', `Default, High, Low and round again (${seen})`);
    await page.click('.fe-opt[data-o=purse] .fe-cycle .prev');
    const low = await val();
    await page.click('.fe-opt[data-o=purse] .fe-cycle .prev');
    const high = await val();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('crown.match') ?? '{}').purse);
    await j.step('back two: Low, then High', { low, high, saved });
    j.expect(low === 'Low' && high === 'High' && saved === 'high', `‹ steps back through Low to High, and the setup keeps it (${low}, ${high}, ${saved})`);
    await page.click('.go.start');
    await page.waitForFunction(() => window.game && window.game.time > 0.2 && window.game.state === 'playing', null, { timeout: 90_000 });
    const s = await page.evaluate(() => ({ purse: window.game.opts.purse, sides: window.game.players.map((p) => ({ gold: Math.round(p.gold), oil: Math.round(p.oil) })), cell: document.querySelector('.res-gold')?.textContent?.trim() }));
    await j.step('battle on a High purse', s);
    // (a fraction of a second in, a worker may already have spent or brought in a little)
    j.expect(s.purse === 'high' && s.sides.every((p) => p.gold > 5000 && p.oil >= 290), `every side opens with about 6,000 gold and 300 aether (${JSON.stringify(s)})`);
    j.expect(/^6,?\d{3}/.test(s.cell ?? ''), `the gold cell shows it (${s.cell})`);
  },
  async 'pick-mode'(j) {
    // Title → walk the Mode cycler through every mode: each offers only its maps, shows its seats in team boxes,
    // and a preset's seat count is fixed; then Custom teams moves a seat to another team's box.
    await JOURNEYS.title(j);
    const read = () =>
      j.page.evaluate(() => ({
        mode: document.querySelector('.fe-cycle[data-k=mode] .val')?.textContent?.trim(),
        map: document.querySelector('.fe-cycle[data-k=map] .val')?.textContent?.trim(),
        players: document.querySelector('.fe-cycle[data-k=n] .val')?.textContent?.trim(),
        countFixed: document.querySelector('.fe-cycle[data-k=n]')?.classList.contains('fixed'),
        boxes: [...document.querySelectorAll('.fe-well .fe-box')].map((b) => ({ head: b.querySelector('.fe-box-head')?.textContent?.trim(), seats: b.querySelectorAll('.fe-seat').length })),
        teamColumn: !!document.querySelector('.fe-seat .fe-cycle[data-k=team]'),
        facts: Object.fromEntries([...document.querySelectorAll('.fe-facts > div')].map((d) => [d.querySelector('dt')?.textContent, d.querySelector('dd')?.textContent])),
        start: document.querySelector('.go.start')?.textContent?.trim(),
        disabled: document.querySelector('.go.start')?.disabled,
      }));
    const want = {
      '1 v 1': { n: 2, boxes: [1, 1] },
      '2 v 2': { n: 4, boxes: [2, 2] },
      '3 v 3': { n: 6, boxes: [3, 3] },
      '4 v 4': { n: 8, boxes: [4, 4] },
      'Custom teams': {},
      'Free for all': {},
    };
    const seen = [];
    for (let k = 0; k < 6; k++) {
      const r = await read();
      // the maps this mode offers: walk the map cycler round
      const maps = [r.map];
      for (let m = 0; m < 8; m++) {
        await j.page.click('.fe-cycle[data-k=map] .next').catch(() => {});
        const name = (await read()).map;
        if (name === maps[0]) break;
        maps.push(name);
      }
      const w = want[r.mode];
      await j.step(`mode ${r.mode}`, { ...r, maps });
      j.expect(!!w, `a known mode (${r.mode})`);
      j.expect(/players/.test(r.facts.Players ?? '') && /veins/.test(r.facts.Sites ?? '') && /256/.test(r.facts.Land ?? ''), `${r.map}'s facts show under its preview (${JSON.stringify(r.facts)})`);
      if (w?.n) {
        j.expect(Number(r.players) === w.n && r.countFixed, `${r.mode} seats exactly ${w.n} (${r.players})`);
        j.expect(JSON.stringify(r.boxes.map((b) => b.seats)) === JSON.stringify(w.boxes), `${r.mode} shows two team boxes of ${w.n / 2} (${JSON.stringify(r.boxes)})`);
      }
      if (r.mode === 'Free for all') {
        j.expect(r.boxes.length === 1 && !r.teamColumn, 'free for all is one box with no team column');
        j.expect(maps.every((m) => /Ring|Hearthmouth/.test(m)), `free for all offers only the free-for-all maps (${maps.join(', ')})`);
      }
      if (r.mode === '1 v 1') j.expect(!maps.some((m) => /Ring|Moot|Tithe/.test(m)), `1 v 1 offers only duel maps (${maps.join(', ')})`);
      if (r.mode === '4 v 4') j.expect(maps.every((m) => /Tithefields|Wheelfen|Ring/.test(m)), `4 v 4 offers the eight-seat team maps (${maps.join(', ')})`);
      j.expect(!r.disabled, `${r.mode} can start (${r.start})`);
      seen.push(r.mode);
      if (r.mode === 'Custom teams') {
        // seat 2 to the next team: it leaves Team 1's box for another
        const before = r.boxes;
        await j.page.click('.fe-seat[data-i="1"] .fe-cycle[data-k=team] .next');
        const after = (await read()).boxes;
        await j.step('custom teams: seat 2 moved to another team', { before, after });
        j.expect(JSON.stringify(before) !== JSON.stringify(after) && r.teamColumn, 'a seat changes box when its team changes');
        await j.page.click('.fe-seat[data-i="1"] .fe-cycle[data-k=team] .prev');
      }
      await j.page.click('.fe-cycle[data-k=mode] .next');
    }
    j.expect(Object.keys(want).every((m) => seen.includes(m)), `the cycler walks every mode (${seen.join(', ')})`);
  },
  async 'start-4v4'(j) {
    // Title → 4 v 4 → Start Battle: eight sides, you and three computer allies against four, every computer building.
    await JOURNEYS.title(j);
    const mode = () => j.page.textContent('.fe-cycle[data-k=mode] .val').then((t) => t?.trim());
    for (let i = 0; i < 8 && (await mode()) !== '4 v 4'; i++) await j.page.click('.fe-cycle[data-k=mode] .next');
    const map = await j.page.textContent('.fe-cycle[data-k=map] .val');
    await j.step('4 v 4 set', { mode: await mode(), map: map?.trim() });
    j.expect((await mode()) === '4 v 4', 'the mode cycler reaches 4 v 4');
    await j.page.click('.go.start');
    await j.page.waitForFunction(() => window.game && window.game.time > 1 && window.game.state === 'playing', null, { timeout: 120_000 });
    const s0 = await j.page.evaluate(() => ({ url: location.search, sides: window.game.players.length, alliance: window.game.alliance, ai: window.game.opts.ai, local: window.game.localTeam, map: window.game.opts.map }));
    await j.step('the 4 v 4 battle', s0);
    j.expect(s0.sides === 8, `eight sides (${s0.sides})`);
    j.expect(s0.alliance.slice(0, 4).every((a) => a === s0.alliance[0]) && s0.alliance.slice(4).every((a) => a === s0.alliance[4]) && s0.alliance[0] !== s0.alliance[4], `four against four (${s0.alliance})`);
    j.expect(s0.ai[s0.local] === null && s0.ai.filter(Boolean).length === 7, 'you, and seven computer seats');
    // scaffolding: three minutes of the match without drawing, to see every computer, ally and foe, at work
    const s1 = await j.page.evaluate(() => {
      const g = window.game;
      for (let i = 0, n = Math.round(180 / g.constructor.STEP); i < n; i++) g.step();
      return g.players.map((p) => ({ team: p.team, alliance: g.alliance[p.team], units: p.units.filter((u) => !u.dead).length, buildings: p.buildings.filter((b) => !b.dead).length }));
    });
    await j.step('three minutes in (fast-forwarded, scaffolding)', { sides: s1 });
    j.expect(s1.filter((p) => p.team !== s0.local).every((p) => p.units > 5 && p.buildings > 1), `every computer side has grown (${s1.map((p) => `${p.units}u/${p.buildings}b`).join(' ')})`);
  },
  async restart(j) {
    await JOURNEYS['start-battle'](j);
    await j.page.evaluate(() => { const g = window.game; for (let i = 0; i < 300; i++) g.step(); });
    const before = await j.page.evaluate(() => window.game.time);
    await j.page.keyboard.press('F10');
    await j.page.click('[data-a=restart]');
    await j.page.click('.modal.confirm .yes');
    await j.page.waitForFunction((t) => window.game && window.game.time < t && window.game.time > 0.5, before, { timeout: 90_000 });
    await j.step('battle restarted', { before, after: await j.page.evaluate(() => window.game.time) });
  },
  async surrender(j) {
    await JOURNEYS['start-battle'](j);
    await j.page.keyboard.press('F10');
    await j.page.click('[data-a=surrender]');
    await j.page.click('.modal.confirm .yes');
    await j.page.waitForSelector('[data-a=again]', { state: 'visible', timeout: 30_000 });
    await j.step('end screen after surrender', { state: await j.page.evaluate(() => window.game?.state) });
    await j.page.click('[data-a=menu]');
    await titleReady(j.page);
    await j.step('back on the title from the end screen');
  },
  async room(j) {
    await JOURNEYS.title(j);
    const who = '.fe-seat[data-i="1"] .fe-cycle[data-k=who]';
    for (let i = 0; i < 8 && (await j.page.textContent(`${who} .val`))?.trim() !== 'Open seat'; i++) await j.page.click(`${who} .next`);
    const label = (await j.page.textContent('.go.start'))?.trim();
    j.expect(label === 'Open the Room', `an open seat makes the button "Open the Room" (was "${label}")`);
    await j.step('seat 2 open');
    const mode = (await j.page.textContent('.fe-cycle[data-k=mode] .val'))?.trim();
    const map = (await j.page.textContent('.fe-cycle[data-k=map] .val'))?.trim();
    await j.page.click('.go.start');
    await j.page.waitForFunction(() => location.search.includes('room='), null, { timeout: 30_000 });
    // the room is the council the title showed: its mode and map, and seat 2 open
    await j.page.waitForFunction(() => window.net?.isHost() && document.querySelector('.fe.room .fe-seat[data-i="1"]'), null, { timeout: 30_000 });
    const room = await j.page.evaluate(() => ({ url: location.search, mode: document.querySelector('.fe.room .fe-cycle[data-k=mode] .val')?.textContent?.trim(), map: document.querySelector('.fe.room .fe-cycle[data-k=map] .val')?.textContent?.trim(), seat2: document.querySelector('.fe.room .fe-seat[data-i="1"] .fe-cycle[data-k=who] .val')?.textContent?.trim(), watchers: document.querySelector('.fe.room .fe-watchers .fe-box-head')?.textContent?.trim() }));
    await j.step('room opened', room);
    j.expect(room.mode === mode && room.map === map && room.seat2 === 'Open seat', `the room keeps the title's ${mode} on ${map}, seat 2 open (${JSON.stringify(room)})`);
    await j.page.goBack();
    await titleReady(j.page);
    await j.step('Back leaves the room for the title', { url: await j.page.evaluate(() => location.pathname + location.search) });
  },
  async 'open-games'(j) {
    // A host opens a room; the title's Open Games lists it with its open seat, and a visitor takes the seat by the
    // list. A minute into their match the visitor reloads and comes back to its own side; then this page finds the
    // match under way and watches it (a late watcher re-runs it), and every machine's hash agrees.
    const { page } = j;
    const code = 'G' + Math.random().toString(36).slice(2, 7).toUpperCase();
    const other = async () => (await page.context().browser().newContext({ viewport: { width: 1280, height: 800 } })).newPage();
    const host = await other();
    const visitor = await other();
    // (three pages each running the match: a loaded box needs longer than the default for a click)
    for (const p of [host, visitor]) p.setDefaultTimeout(90_000);
    try {
      await host.goto(`${j.url}/?room=${code}`, { waitUntil: 'commit' });
      await host.waitForFunction(() => window.net?.isHost() && document.querySelector('.fe-seat[data-i="1"]'), null, { timeout: 60_000 });
      const listed = (await host.textContent('.fe-opt[data-o=listed] .val'))?.trim();
      j.expect(listed === 'Open Games', `a room is listed by default (${listed})`);
      await JOURNEYS.title(j);
      await page.click('.fe-more [data-m=games]');
      await page.waitForSelector(`.open-games .og-row[data-room="${code}"]`, { timeout: 30_000 });
      const row = await page.$eval(`.open-games .og-row[data-room="${code}"]`, (r) => ({ text: r.textContent, act: r.querySelector('button')?.textContent }));
      await j.shot('open-games');
      await j.step('Open Games lists the room', row);
      j.expect(row.act === 'Join' && /1 of 2 seats · 1 open/.test(row.text), `the room offers its open seat (${JSON.stringify(row)})`);
      await page.keyboard.press('Escape');
      j.expect(!(await page.$('.open-games')), 'Esc closes Open Games');
      // the visitor takes the seat by the list
      await visitor.goto(`${j.url}/`, { waitUntil: 'commit' });
      await titleReady(visitor);
      await visitor.click('.fe-more [data-m=games]');
      await visitor.waitForSelector(`.open-games .og-row[data-room="${code}"] button`, { timeout: 90_000 });
      await visitor.click(`.open-games .og-row[data-room="${code}"] button`);
      await visitor.waitForFunction((c) => location.search.includes(`room=${c}`) && document.querySelector('.fe.room .fe-seat.me'), code, { timeout: 60_000 });
      await host.waitForFunction(() => window.net.slots.filter((s) => s.kind === 'human').length === 2, null, { timeout: 30_000 });
      await j.step('the visitor joined by the list');
      await visitor.click('.fe.room .go.ready');
      await host.waitForSelector('.fe.room .start:not([disabled])', { timeout: 30_000 });
      await host.click('.fe.room .start');
      await visitor.waitForFunction(() => window.game?.lockstep && window.game.time > 1, null, { timeout: 240_000, polling: 1000 });
      await j.step('the host started; the visitor plays');
      const side = await visitor.evaluate(() => window.game.localTeam);
      // a minute in (waited on the real clock: the match is lockstep), the visitor reloads, and is back on its own side
      // (before the late watcher comes: a third page re-running the match would slow its return past the minute a
      // silent player is held for on a loaded box)
      await host.waitForFunction(() => window.game.frameNo > 3700, null, { timeout: 240_000, polling: 1000 });
      await visitor.reload({ waitUntil: 'commit' });
      // (the page boots and builds its world again before the re-run, which is the quick part)
      const ok = await visitor.waitForFunction(() => window.game?.lockstep && !window.net.resuming, null, { timeout: 300_000, polling: 1000 }).then(() => true, () => false);
      if (!ok) {
        // a page that takes over a minute to boot and say hello has been dropped (its side yielded), as any player silent that long
        const why = await visitor.evaluate(() => document.querySelector('.fe.room .fe-status')?.textContent ?? null).catch(() => null);
        throw new Error(`the reloaded visitor never got back (its room says: ${why}); on a loaded box a page that boots past a minute is dropped`);
      }
      await frames(visitor, 6);
      const back = await visitor.evaluate(() => ({ side: window.game.localTeam, spectate: !!window.game.opts.spectate, f: window.game.frameNo, note: [...document.querySelectorAll('.messages .msg')].map((m) => m.textContent).find((t) => /back in the battle/.test(t)) }));
      await visitor.screenshot({ path: `${j.dir}/rejoined.png` }).catch(() => {});
      await j.step('the visitor back after a reload', back);
      j.expect(back.side === side && !back.spectate && !!back.note, `the reloaded visitor is back on side ${side} (${JSON.stringify(back)})`);
      // still listed: under way, to watch
      await page.click('.fe-more [data-m=games]', { timeout: 60_000 });
      await page.waitForFunction((c) => /Under way/.test(document.querySelector(`.open-games .og-row[data-room="${c}"]`)?.textContent ?? ''), code, { timeout: 30_000 });
      const act = await page.textContent(`.open-games .og-row[data-room="${code}"] button`);
      j.expect(act === 'Watch', `a match under way offers Watch (${act})`);
      await page.click(`.open-games .og-row[data-room="${code}"] button`);
      await page.waitForFunction(() => window.game?.opts.spectate && window.net && !window.net.resuming && window.game.frameNo > 3600, null, { timeout: 300_000, polling: 1000 });
      await frames(page, 6);
      await j.shot('late-watcher');
      await j.step('a late watcher re-ran the match and watches it', await page.evaluate(() => ({ f: window.game.frameNo })));
      await host.waitForTimeout(5000);
      const all = [host, visitor, page];
      const f = Math.floor(Math.min(...(await Promise.all(all.map((p) => p.evaluate(() => window.game.frameNo))))) / 60) * 60;
      const hs = await Promise.all(all.map((p) => p.evaluate((f) => window.net.hashAt(f), f)));
      await j.step('hashes after the rejoin', { f, hs });
      j.expect(hs[0] !== undefined && hs.every((h) => h === hs[0]), `the host, the visitor and the watcher agree at frame ${f} (${hs})`);
    } finally {
      await visitor.context().close();
      await host.context().close();
    }
  },
  async 'click-units'(j) {
    await j.page.goto(`${j.url}/?hitboxes`, { waitUntil: 'commit' });
    await battleAs(j, 'Empire');
    // foot, ranged, mounted, the champion, a caster, siege; a flyer and the scout (air) a row south; a hare
    const kinds = [['melee', -21, 0], ['ranged', -15, 0], ['cavalry', -9, 0], ['lionknight', -2, 0], ['caster', 5, 0], ['siege', 11, 0], ['air', -12, 12], ['scout', 0, 12], ['critter', 12, 12, true]];
    const st = await stage(j.page, kinds);
    await frames(j.page, 8);
    await j.step('staged: one of each kind at the default zoom (scaffolding)', { scale: st.scale });
    // Renderer.scale's rule: 3x at 1600x900, 4x at 1920x1080 (--size)
    const { width: w, height: h } = j.page.viewportSize();
    const want = Math.max(2, Math.min(5, Math.round(Math.min(h / 270, w / 480))));
    j.expect(st.scale === want, `the default zoom at ${w}x${h} is scale ${want} (${st.scale})`);
    const results = [];
    for (const id of st.ids) {
      for (const part of ['head', 'left', 'right', 'middle']) {
        await j.page.mouse.click(40, 120); // empty ground: nothing selected
        const d = await drawn(j.page, id);
        await j.page.mouse.click(d.pts[part].x, d.pts[part].y);
        const sel = await selected(j.page);
        const ok = sel.length === 1 && sel[0] === id;
        results.push({ key: d.key, part, at: d.pts[part], ok, oldPickHeld: d.old[part] });
        j.expect(ok, `clicking the ${d.key}'s ${part} selects it (got ${sel.join(',') || 'nothing'})`);
      }
    }
    const missedBefore = results.filter((r) => !r.oldPickHeld).map((r) => `${r.key}:${r.part}`);
    await j.page.mouse.move(results[12].at.x, results[12].at.y);
    await frames(j.page, 3);
    await j.step('every kind selected by head, both sides and middle', { results, missedBefore });
  },
  async 'box-select'(j) {
    await j.page.goto(`${j.url}/?hitboxes`, { waitUntil: 'commit' });
    await battleAs(j, 'Empire');
    const st = await stage(j.page, [['lionknight', -6, 0], ['air', 2, 1], ['melee', 10, 0]]);
    await frames(j.page, 8);
    const [tall, fly, foot] = await Promise.all(st.ids.map((id) => drawn(j.page, id)));
    // a box over the champion's head and the flyer's wings only: above both their old centre points, clear of the footman
    const x0 = tall.box.x0 + 4,
      x1 = Math.min(fly.box.x1 - 4, foot.box.x0 - 4),
      y0 = Math.min(tall.box.y0, fly.box.y0) - 8,
      y1 = Math.max(tall.box.y0 + (tall.box.y1 - tall.box.y0) * 0.3, fly.box.y0 + (fly.box.y1 - fly.box.y0) * 0.2);
    const held = (q) => q.x >= x0 && q.x <= x1 && q.y >= y0 && q.y <= y1;
    await j.page.mouse.move(x0, y0);
    await j.page.mouse.down();
    await j.page.mouse.move(x1, y1, { steps: 6 });
    await j.step('dragging a box over the heads', { box: { x0, y0, x1, y1 }, oldPointsInBox: { tall: held(tall.oldPoint), fly: held(fly.oldPoint) } });
    j.expect(!held(tall.oldPoint) && !held(fly.oldPoint), 'the box misses both old centre points (the old box-select took neither)');
    await j.page.mouse.up();
    const sel = await selected(j.page);
    await j.step('box released', { selected: sel });
    j.expect(sel.includes(st.ids[0]) && sel.includes(st.ids[1]), 'a box over the champion\'s head and the flyer takes both');
    j.expect(!sel.includes(st.ids[2]), 'the footman outside the box is left out');
    // a box over open ground takes nothing
    await j.page.mouse.move(60, 140);
    await j.page.mouse.down();
    await j.page.mouse.move(160, 220, { steps: 4 });
    await j.page.mouse.up();
    j.expect((await selected(j.page)).length === 0, 'a box over open ground selects nothing');
  },
  async 'input-audit'(j) {
    const page = j.page;
    await page.goto(`${j.url}/?hitboxes`, { waitUntil: 'commit' });
    await battleAs(j, 'Empire');
    // scaffolding: a halberdier in front of the hall (over its art), a serf inside its footprint (under it), a finished barracks
    const st = await page.evaluate(() => {
      const g = window.game, p = g.players[g.localTeam];
      p.gold = p.oil = 20000;
      const hall = p.buildings.find((b) => b.key === 'hall');
      const front = g.spawnUnit('melee', g.localTeam, p.faction, hall.cx + 1, (hall.tz + hall.size) * 2 + 0.6);
      const under = g.spawnUnit('worker', g.localTeam, p.faction, hall.cx - 2, hall.cz - 1);
      const bar = g.spawnBuilding('barracks', g.localTeam, p.faction, hall.tx + 8, hall.tz + 1, true);
      g.rig.jumpTo(hall.cx + 4, hall.cz + 2);
      return { hall: hall.id, front: front.id, under: under.id, bar: bar.id, bx: bar.cx, bz: bar.cz };
    });
    await frames(page, 6);
    const f = await drawn(page, st.front),
      u = await drawn(page, st.under);
    await page.mouse.click(f.pts.head.x, f.pts.head.y);
    j.expect((await selected(page)).join() === String(st.front), 'clicking the halberdier where he stands over the hall selects him');
    await page.mouse.click(u.pts.middle.x, u.pts.middle.y);
    j.expect((await selected(page)).join() === String(st.hall), 'clicking the hall where a serf is hidden under its art selects the hall');
    await j.step('a unit over a building, and one under it', { front: f.pts.head, under: u.pts.middle, selected: await selected(page) });

    // the minimap: right-click moves, Shift queues, an aimed attack-move lands, a barracks rallies
    const mini = await page.$eval('canvas.minimap', (c) => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    const onMini = (x, z) => ({ x: mini.x + (x / 512) * mini.w, y: mini.y + (z / 512) * mini.h });
    const fp = await page.evaluate((id) => { const e = window.game.entityById(id); return { x: e.pos.x, z: e.pos.z }; }, st.front);
    const f2 = await drawn(page, st.front);
    await page.mouse.click(f2.pts.middle.x, f2.pts.middle.y);
    let m = onMini(fp.x + 40, fp.z);
    await page.mouse.click(m.x, m.y, { button: 'right' });
    await page.keyboard.down('Shift');
    m = onMini(fp.x + 40, fp.z - 40);
    await page.mouse.click(m.x, m.y, { button: 'right' });
    await page.keyboard.up('Shift');
    const order = () => page.evaluate((id) => { const e = window.game.entityById(id); return [e.order.type, ...e.orderQueue.map((o) => o.type)].join(','); }, st.front);
    const q = await order();
    j.expect(q === 'move,move', `minimap right-click moves and Shift + right-click queues a second leg (${q})`);
    await page.click('.card .cmd[data-cmd="Attack"]');
    m = onMini(fp.x + 20, fp.z + 20);
    await page.mouse.click(m.x, m.y);
    const am = await page.evaluate((id) => window.game.entityById(id).order, st.front);
    j.expect(am.type === 'attackMove', `an attack-move aimed from the card lands on the minimap (${am.type})`);
    const bs = await page.evaluate(([x, z]) => { const v = window.input.toScreen(new window.game.camera.position.constructor(x, 0, z)); return { x: Math.round(v.x), y: Math.round(v.y) }; }, [st.bx, st.bz]);
    await page.mouse.click(bs.x, bs.y);
    j.expect((await selected(page)).join() === String(st.bar), 'clicking the barracks selects it');
    m = onMini(fp.x - 30, fp.z + 30);
    await page.mouse.click(m.x, m.y, { button: 'right' });
    const rally = await page.evaluate((id) => window.game.entityById(id).rally, st.bar);
    j.expect(!!rally && Math.abs(rally.x - (fp.x - 30)) < 3 && Math.abs(rally.z - (fp.z + 30)) < 3, `minimap right-click with a barracks selected sets its rally point (${rally ? `${rally.x.toFixed(0)},${rally.z.toFixed(0)}` : 'none'})`);
    await j.step('minimap orders and rally', { queue: q, attack: am.type, rally });

    // Shift-placing farms: one overlapping the last is refused, one beside it is queued
    const w = await page.evaluate(() => { const g = window.game, p = g.players[g.localTeam]; const hall = p.buildings.find((b) => b.key === 'hall'); const u = g.spawnUnit('worker', g.localTeam, p.faction, hall.cx + 10, hall.cz + 10); return u.id; });
    await frames(page, 3);
    const wd = await drawn(page, w);
    await page.mouse.click(wd.pts.middle.x, wd.pts.middle.y);
    const spot = await page.evaluate(([id]) => {
      const g = window.game, t = g.localTeam, u = g.entityById(id);
      const ok = (tx, tz) => g.canPlace(t, 'farm', tx, tz) && g.fog.isExplored(tx * 2 + 1, tz * 2 + 1);
      for (let r = 2; r < 12; r++) for (let dz = -r; dz <= r; dz++) { const tx = Math.floor(u.pos.x / 2) + r, tz = Math.floor(u.pos.z / 2) + dz; if (ok(tx, tz) && ok(tx + 1, tz) && ok(tx + 2, tz)) return { tx, tz }; }
      return null;
    }, [w]);
    j.expect(!!spot, 'found room for two farms side by side');
    if (spot) {
      await page.click('.card .cmd[data-cmd="Build Basic Structure"]');
      await page.click('.card .cmd[data-cmd="Build House"]'); // the Empire's farm
      const at = (tx) => page.evaluate(([x, z]) => { const v = window.input.toScreen(new window.game.camera.position.constructor(x, 0, z)); return { x: Math.round(v.x), y: Math.round(v.y) }; }, [(tx + 1) * 2, (spot.tz + 1) * 2]);
      await page.keyboard.down('Shift');
      for (const tx of [spot.tx, spot.tx + 1, spot.tx + 2]) {
        const c = await at(tx);
        await page.mouse.move(c.x, c.y);
        await frames(page, 2);
        await page.mouse.click(c.x, c.y);
      }
      await page.keyboard.up('Shift');
      await page.keyboard.press('Escape');
      const builds = await page.evaluate((id) => { const u = window.game.entityById(id); return [u.order, ...u.orderQueue].filter((o) => o.type === 'build').map((o) => `${o.key}@${o.tx},${o.tz}`); }, w);
      j.expect(builds.join() === `farm@${spot.tx},${spot.tz},farm@${spot.tx + 2},${spot.tz}`, `Shift-placed farms: the overlapping one refused, the one beside queued (${builds.join(' ')})`);
      await j.step('Shift-placed farms', { builds });
    }
  },
  async 'wall-line'(j) {
    await j.page.goto(`${j.url}/`, { waitUntil: 'commit' });
    for (const w of WALLS) await wallLine(j, w);
    await titleReady(j.page);
  },
  async 'replay-export'(j) {
    await JOURNEYS.replays(j);
    await j.page.keyboard.press('F10');
    await j.page.click('[data-a=quit]');
    await j.page.click('.modal.confirm .yes').catch(() => {});
    await titleReady(j.page);
    await j.page.click('.fe-more [data-m=replays]');
    await j.page.waitForSelector('.ar-row', { timeout: 15_000 });
    const [dl] = await Promise.all([j.page.waitForEvent('download', { timeout: 15_000 }), j.page.click('.ar-row [data-a=export]')]);
    const name = dl.suggestedFilename();
    await j.step('replay exported', { file: name });
    j.expect(name.endsWith('.crownreplay'), 'the export is a .crownreplay file');
  },
  async watch(j) {
    await JOURNEYS.title(j);
    await j.page.click('.fe-more [data-m=watch]');
    await j.page.waitForFunction(() => window.game && window.game.time > 1, null, { timeout: 90_000 });
    const s = await j.page.evaluate(() => ({ url: location.search, sides: window.game.players.length }));
    await j.step('spectating two computers', s);
    j.expect(s.url.includes('spectate=1'), 'URL marks a watched battle');
    // SC2's observer: a middle drag pans the field, a left drag boxes units of either side to look at
    const c0 = await cam(j.page);
    await j.page.mouse.move(900, 400);
    await j.page.mouse.down({ button: 'middle' });
    await j.page.mouse.move(600, 300, { steps: 8 });
    await j.page.mouse.up({ button: 'middle' });
    await frames(j.page, 4);
    const c1 = await cam(j.page);
    await j.step('middle-dragged the view', { before: c0, after: c1, selected: await selected(j.page) });
    j.expect(c1.x > c0.x + 3 && (await selected(j.page)).length === 0, `a middle drag pans the camera and selects nothing (${c0.x} → ${c1.x})`);
    // scaffolding: a knot of each side's soldiers in the open, the camera on them
    const knot = await j.page.evaluate(() => {
      const g = window.game, x = 256, z = 256;
      const ids = [0, 1].flatMap((t) => [0, 1, 2].map((i) => g.spawnUnit('melee', t, g.players[t].faction, x - 4 + t * 8 + i * 1.4, z).id));
      g.rig.jumpTo(x, z);
      return { x, z, ids };
    });
    await frames(j.page, 8);
    const r = await j.page.evaluate(({ x, z }) => {
      const a = window.input.toScreen({ x: x - 8, y: 0, z: z - 4 }),
        b = window.input.toScreen({ x: x + 10, y: 0, z: z + 2 });
      return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
    }, knot);
    const c2 = await cam(j.page);
    await j.page.mouse.move(r.x0, r.y0);
    await j.page.mouse.down();
    await j.page.mouse.move(r.x1, r.y1, { steps: 8 });
    await j.step('dragging a box over both sides', { box: r });
    await j.page.mouse.up();
    await frames(j.page, 4);
    const sel = await selected(j.page),
      c3 = await cam(j.page);
    await j.step('boxed both sides', { selected: sel, staged: knot.ids });
    j.expect(knot.ids.every((id) => sel.includes(id)), `a left drag boxes the soldiers of both sides (${sel.length} selected)`);
    j.expect(Math.hypot(c3.tx - c2.tx, c3.tz - c2.tz) < 1, 'a left drag leaves the view where it was');
    // the card holds a button per side: the second one (or key 2) watches the second side
    await j.page.click('.card .cmd[data-cmd^="Watch the"] >> nth=1');
    await frames(j.page, 12);
    const on = await j.page.evaluate(() => [...document.querySelectorAll('.card .cmd.on')].map((b) => b.dataset.cmd));
    await j.step("the card's second side button", { on });
    j.expect(on.length === 1, `one side lit on the card (${on})`);
    await j.page.keyboard.press('1');
    await frames(j.page, 12);
    const on1 = await j.page.evaluate(() => document.querySelector('.card .cmd.on')?.dataset.cmd);
    j.expect(on1 !== on[0], `key 1 moves the watch to the first side (${on[0]} → ${on1})`);
  },
  async grid(j) {
    // The Wellwrought's grid (docs/factions/wellwrought.md): lay a conduit chain, build at the edge of
    // its reach, cut the chain, watch the building go dark, raise the conduit again, watch it come back.
    const { page } = j;
    await page.goto(`${j.url}/?play=1&f=well&e=crown&d=normal`, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.game && window.game.time > 1, null, { timeout: 90_000 });
    const TILE = 2;
    const ff = (s) => page.evaluate((s) => { const g = window.game; for (let i = 0, n = Math.round(s / g.constructor.STEP); i < n; i++) g.step(); }, s);
    // scaffolding: the camera jumps where a player would scroll (the minimap is dark in software GL)
    const look = async (x, z) => (await page.evaluate(([x, z]) => window.game.rig.jumpTo(x, z), [x, z]), page.waitForTimeout(350));
    const screen = (x, z, h = 0) => page.evaluate(([x, z, h]) => { const g = window.game; return g.hud.input.toScreen(g.camera.position.clone().set(x, g.map.heightAt(x, z) + h, z)); }, [x, z, h]);
    const notices = () => page.$$eval('.msg', (m) => m.map((x) => x.textContent));
    const cmd = (title) => page.click(`button.cmd[data-cmd="${title}"]`);
    const tender = async () => {
      await page.evaluate(() => window.input.setSelection([])); // (the last build's Tender may still be selected: prove this one)
      const ids = await page.evaluate(() => { const g = window.game; return g.players[0].units.filter((u) => u.key === 'worker' && !u.dead && !u.hidden && g.view.shown(u)).map((u) => u.id); });
      // a point on a Tender nothing else is drawn over (one in front of the Wellhouse is drawn over it); the game runs
      // between finding the point and clicking it, and a Tender may walk off it: look again, as a player would
      let p = null;
      for (let tries = 0; tries < 3 && !(await page.evaluate(() => window.game.selection.some((e) => e.key === 'worker'))); tries++) {
        p = await clearPointOf(page, ids);
        if (!p) break;
        await page.mouse.click(p.x, p.y);
        await page.waitForTimeout(200);
      }
      if (!p) {
        // every Tender stands in front of a building: a player boxes them, and a box over workers and a building takes the workers
        const w = await drawn(page, ids[0]);
        await page.mouse.move(w.box.x0 - 4, w.box.y0 - 4);
        await page.mouse.down();
        await page.mouse.move(w.box.x1 + 4, w.box.y1 + 4, { steps: 4 });
        await page.mouse.up();
        await page.waitForTimeout(200);
      }
      j.expect(await page.evaluate(() => window.game.selection.length > 0 && window.game.selection.every((e) => e.key === 'worker')), `a Tender is selected (${p ? 'clicked' : 'boxed off the Wellhouse'})`);
    };
    // pick the tile, then click it: a building's ghost centres on the cursor
    const place = async (name, tx, tz, size) => {
      await tender();
      await look((tx + size / 2) * TILE, (tz + size / 2) * TILE + 4);
      await cmd('Build Basic Structure');
      await cmd(`Build ${name}`);
      const p = await screen((tx + size / 2) * TILE, (tz + size / 2) * TILE);
      await page.mouse.move(p.x - 4, p.y);
      await page.mouse.move(p.x, p.y);
      await page.waitForTimeout(150);
      const at = await page.evaluate(() => { const i = window.game.hud.input; return { tx: i.placeTx, tz: i.placeTz, ok: i.placeOk }; });
      return { at, click: () => page.mouse.click(p.x, p.y).then(() => page.waitForTimeout(200)) };
    };
    const until = async (what, test, s = 40) => {
      for (let t = 0; t < s && !(await page.evaluate(test)); t++) await ff(1);
      j.expect(await page.evaluate(test), what);
    };
    // the spots: read-only queries of the map (canPlace is what the ghost itself asks)
    const spot = (kind, near, lo, hi, avoid) => page.evaluate(([kind, near, lo, hi, avoid]) => {
      const g = window.game;
      const size = kind === 'barracks' ? 3 : 1;
      const gap = (a, x, z) => Math.max(x - (a.tx + a.size), a.tx - (x + size), 0) ** 2 + Math.max(z - (a.tz + a.size), a.tz - (z + size), 0) ** 2;
      const n = g.byId.get(near);
      const others = avoid.map((id) => g.byId.get(id));
      let best = null;
      for (let z = n.tz - 12; z <= n.tz + 12; z++)
        for (let x = n.tx - 12; x <= n.tx + 12; x++) {
          const d = gap(n, x, z);
          if (d <= lo * lo || d > hi * hi || others.some((o) => gap(o, x, z) <= hi * hi)) continue;
          if (!g.canPlace(0, kind, x, z) || !g.fog.isExplored(x * 2 + 1, z * 2 + 1)) continue;
          const score = d * 100 - Math.hypot(x - 128, z - 128);
          if (!best || score > best.score) best = { tx: x, tz: z, score };
        }
      return best;
    }, [kind, near, lo, hi, avoid]);
    const hallId = await page.evaluate(() => window.game.players[0].buildings.find((b) => b.key === 'hall').id);
    const built = (tx, tz, key) => `() => window.game.players[0].buildings.some((b) => b.key === '${key}' && b.tx === ${tx} && b.tz === ${tz} && b.built && !b.dead)`;
    const idAt = (tx, tz, key) => page.evaluate(([tx, tz, key]) => window.game.players[0].buildings.find((b) => b.key === key && b.tx === tx && b.tz === tz && !b.dead)?.id, [tx, tz, key]);

    // 1. a conduit 7-8 tiles out from the hall: the ghost shows where it links and what it would power
    const s1 = await spot('conduit', hallId, 6, 8, []);
    j.expect(!!s1, 'there is open ground for a conduit within 8 tiles of the hall');
    let c = await place('Conduit', s1.tx, s1.tz, 1);
    await j.step('placing a conduit: the grid field and the new conduit\'s reach on the ground', c.at);
    j.expect(c.at.ok, 'a conduit within reach of the hall may be laid');
    await c.click();
    await ff(1);
    await until('the first conduit stands', new Function(`return (${built(s1.tx, s1.tz, 'conduit')})()`));
    const c1 = await idAt(s1.tx, s1.tz, 'conduit');

    // 2. a second conduit linked only through the first
    const s2 = await spot('conduit', c1, 6, 8, [hallId]);
    j.expect(!!s2, 'there is open ground for a conduit linked only through the first');
    c = await place('Conduit', s2.tx, s2.tz, 1);
    j.expect(c.at.ok, 'a conduit 8 tiles from the first may be laid');
    await c.click();
    await ff(1);
    await until('the second conduit stands', new Function(`return (${built(s2.tx, s2.tz, 'conduit')})()`));
    const c2 = await idAt(s2.tx, s2.tz, 'conduit');
    await page.evaluate(() => window.game.players[0].gold = Math.max(window.game.players[0].gold, 2000));

    // 3. a Wrighting Floor at the edge of the second conduit's reach (scaffolding: gold topped up above)
    const s3 = await spot('barracks', c2, 4, 6, [hallId, c1]);
    j.expect(!!s3, 'there is open ground for a Wrighting Floor only the second conduit reaches');
    c = await place('Wrighting Floor', s3.tx, s3.tz, 3);
    await j.step('placing a Wrighting Floor at the edge of the reach', c.at);
    j.expect(c.at.ok, 'a building at the edge of the reach may be placed');
    await c.click();
    await ff(1);
    await until('the Wrighting Floor stands', new Function(`return (${built(s3.tx, s3.tz, 'barracks')})()`), 90);
    const br = await idAt(s3.tx, s3.tz, 'barracks');
    const brAt = await page.evaluate((id) => { const b = window.game.byId.get(id); return [b.cx, b.cz]; }, br);
    // a building past the reach is refused, and the notice says why
    const past = await page.evaluate(([c2, br]) => { const g = window.game, n = g.byId.get(c2), b = g.byId.get(br); return [b.tx + Math.sign(b.tx - n.tx) * 2, b.tz + Math.sign(b.tz - n.tz) * 2]; }, [c2, br]);
    c = await place('Wrighting Floor', past[0], past[1], 3);
    await c.click();
    const refused = (await notices()).filter((t) => t.startsWith('Off the grid') || t.includes('unexplored') || t === 'Cannot build there');
    await j.step('a Wrighting Floor past the reach is refused', { at: c.at, notices: refused });
    j.expect(!c.at.ok, 'a building past the reach is refused');
    await page.keyboard.press('Escape');

    // 4. it trains while powered
    await look(brAt[0], brAt[1] + 4);
    let p = await screen(brAt[0], brAt[1], 1);
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(200);
    const train = await (await page.waitForSelector('button.cmd[data-cmd^="Train"]:not(.disabled)', { timeout: 10_000 })).getAttribute('data-cmd');
    await cmd(train);
    const prog = () => page.evaluate((id) => window.game.byId.get(id).queue[0]?.progress ?? -1, br);
    const p0 = await prog();
    await ff(2);
    const p1 = await prog();
    j.expect(p1 > p0, `the Wrighting Floor trains while on the grid (${p0.toFixed(3)} → ${p1.toFixed(3)})`);
    await j.step('the Wrighting Floor training on the grid', { train, progress: [p0, p1] });

    // 5. the first conduit falls: power is cut downstream, through the second conduit to the building
    // (scaffolding: a raid's blow stands in for the foe; the cut itself is what's under test)
    await page.evaluate((id) => window.game.byId.get(id).damage(1e6, null), c1);
    await ff(0.5);
    await page.waitForTimeout(600);
    const cutNotes = await notices();
    p = await screen(brAt[0], brAt[1], 1);
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(300);
    const line = await page.$$eval('.off-grid', (e) => e.map((x) => x.textContent));
    const q0 = await prog();
    await ff(3);
    const q1 = await prog();
    await j.step('the first conduit cut: the Wrighting Floor dark, marked and paused', { notices: cutNotes, hud: line, progress: [q0, q1] });
    j.expect(cutNotes.some((t) => t.endsWith('is off the grid') || t.endsWith('are off the grid')), 'a notice says the cut took the building off the grid');
    j.expect(line.length === 1 && line[0].startsWith('Off the grid'), 'the selected building says "Off the grid" in the HUD');
    j.expect(q1 === q0, 'training pauses off the grid');
    j.expect(await page.evaluate((id) => !!window.game.byId.get(id), c2), 'the second conduit still stands, unlinked');

    // 6. a Tender raises the first conduit again: the grid is whole and training resumes
    c = await place('Conduit', s1.tx, s1.tz, 1);
    j.expect(c.at.ok, 'the fallen conduit\'s tile can be built on again');
    await c.click();
    await ff(1);
    await until('the conduit is raised again', new Function(`return (${built(s1.tx, s1.tz, 'conduit')})()`));
    await ff(0.5);
    await page.waitForTimeout(600);
    const backNotes = await notices();
    await look(brAt[0], brAt[1] + 4);
    p = await screen(brAt[0], brAt[1], 1);
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(300);
    const r0 = await prog();
    await ff(2);
    const r1 = await prog();
    const after = await page.$$eval('.off-grid', (e) => e.map((x) => x.textContent));
    await j.step('the conduit raised again: the Wrighting Floor lit and training', { notices: backNotes, hud: after, progress: [r0, r1] });
    j.expect(backNotes.includes('The grid is whole again'), 'a notice says the grid is whole again');
    j.expect(after.length === 0, 'the HUD no longer says "Off the grid"');
    j.expect(r1 > r0 || r0 === -1, 'training resumes on the grid');
  },
  async gnash(j) {
    // The Brotherhood of the Gnash (docs/factions/tuskborn.md): the Yurt's sidebar buys a Power Drum and it is
    // placed whole within reach (and refused past it), the power cell counts it, a Drudge's card offers only the
    // blossom, a Hogvester hauls Bitterium, and the Yurt packs into a Mobile Construction Yak.
    const { page } = j;
    await page.goto(`${j.url}/?play=1&f=horn&e=crown&d=normal`, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.game && window.game.time > 1, null, { timeout: 90_000 });
    const ff = (s) => page.evaluate((s) => { const g = window.game; for (let i = 0, n = Math.round(s / g.constructor.STEP); i < n; i++) g.step(); }, s);
    // scaffolding: the camera jumps where a player would scroll (the minimap is dark in software GL)
    const look = async (x, z) => (await page.evaluate(([x, z]) => window.game.rig.jumpTo(x, z), [x, z]), page.waitForTimeout(350));
    const screen = (x, z, h = 0) => page.evaluate(([x, z, h]) => { const g = window.game; return g.hud.input.toScreen(g.camera.position.clone().set(x, g.map.heightAt(x, z) + h, z)); }, [x, z, h]);
    const cmd = (title) => page.click(`button.cmd[data-cmd="${title}"]`);
    const power = () => page.$eval('.res-power', (e) => e.textContent.trim());
    const clickOn = async (id) => {
      const at = await page.evaluate((id) => { const e = window.game.byId.get(id); return [e.pos.x, e.pos.z]; }, id);
      await look(at[0], at[1] + 3);
      const p = await page.evaluate((id) => { const g = window.game, e = g.byId.get(id); return g.hud.input.toScreen(e.pos.clone().setY(e.pos.y + e.height * 0.45)); }, id);
      await page.mouse.click(p.x, p.y);
      await page.waitForTimeout(250);
    };
    const ids = await page.evaluate(() => {
      const p = window.game.players[0];
      const of = (k) => p.buildings.find((b) => b.key === k && !b.dead)?.id ?? p.units.find((u) => u.key === k && !u.dead)?.id;
      return { hall: of('hall'), blossom: of('mineworks'), refinery: of('refinery'), hog: of('hogvester'), drudge: of('worker') };
    });
    j.expect(!!(ids.hall && ids.blossom && ids.refinery && ids.hog), 'the Gnash start with a Yurt, a Bitter Blossom, a Refinery and a Hogvester');
    await look(...(await page.evaluate((id) => { const b = window.game.byId.get(id); return [b.cx, b.cz]; }, ids.blossom)));
    await ff(20);
    await page.waitForTimeout(500);
    await j.step('the Bitterium field round the home blossom, a Hogvester working it', { ids });
    const p0 = await power();
    j.expect(/^0 \/ 6$/.test(p0), `the power cell reads drawn over made: 0 / 6 (${p0})`);

    // 1. the Yurt's sidebar: Build Basic → Power Drum, then it builds at the seat
    await clickOn(ids.hall);
    j.expect(await page.evaluate((id) => window.game.selection.some((e) => e.id === id), ids.hall), 'a click on the Yurt selects it');
    await cmd('Build Basic Structure');
    const sidebar = await page.$$eval('button.cmd[data-cmd^="Build "]', (b) => b.map((x) => x.dataset.cmd));
    await j.step('the Yurt\'s sidebar, basic', { sidebar });
    j.expect(!sidebar.includes('Build Bitter Blossom'), 'the blossom is not on the sidebar (a Drudge seeds it)');
    await cmd('Build Power Drum');
    await page.waitForTimeout(200);
    j.expect(await page.evaluate(() => !!window.game.gnash.slots[0]?.some((s) => s?.key === 'farm')), 'the Power Drum is building at the Yurt');
    const cancel = await page.$$eval('button.cmd[data-cmd^="Cancel Power Drum"]', (b) => b.map((x) => x.dataset.cmd));
    j.expect(cancel.length === 1, `the card shows it building, with its progress (${cancel[0]})`);
    for (let t = 0; t < 40 && !(await page.evaluate(() => window.game.gnash.ready(0))); t++) await ff(1);
    await page.waitForTimeout(300);
    await clickOn(ids.hall);
    await j.step('the Power Drum ready to place', { ready: await page.evaluate(() => window.game.gnash.ready(0)) });

    // 2. place it: refused past the reach, put down whole within it
    const spots = await page.evaluate((hid) => {
      const g = window.game, h = g.byId.get(hid);
      let near = null, far = null;
      for (let r = 5; r < 30 && !(near && far); r++)
        for (let dz = -r; dz <= r; dz++)
          for (const dx of [-r, r]) {
            const x = h.tx + dx, z = h.tz + dz;
            if (!g.canPlace(0, 'farm', x, z) || !g.fog.isExplored(x * 2 + 1, z * 2 + 1)) continue;
            if (!near && g.gnash.inReach(0, 'farm', x, z)) near = { tx: x, tz: z };
            if (!far && r > 12 && !g.gnash.inReach(0, 'farm', x, z)) far = { tx: x, tz: z };
          }
      return { near, far };
    }, ids.hall);
    j.expect(!!spots.near, 'there is open ground in reach of the Gnash buildings');
    await cmd('Place Power Drum');
    const ghost = async (s) => {
      await look((s.tx + 1) * 2, (s.tz + 1) * 2 + 4);
      const p = await screen((s.tx + 1) * 2, (s.tz + 1) * 2);
      await page.mouse.move(p.x - 4, p.y);
      await page.mouse.move(p.x, p.y);
      await page.waitForTimeout(150);
      return { p, at: await page.evaluate(() => { const i = window.game.hud.input; return { tx: i.placeTx, tz: i.placeTz, ok: i.placeOk }; }) };
    };
    if (spots.far) {
      const f = await ghost(spots.far);
      await j.step('the ghost past the reach is red', f.at);
      j.expect(!f.at.ok, 'a Power Drum far from every Gnash building is refused');
    }
    const n = await ghost(spots.near);
    await j.step('the ghost in reach', n.at);
    j.expect(n.at.ok, 'a Power Drum in reach may be placed');
    await page.mouse.click(n.p.x, n.p.y);
    await page.waitForTimeout(300);
    const drum = await page.evaluate(() => window.game.players[0].buildings.filter((b) => b.key === 'farm' && !b.dead).map((b) => ({ built: b.built, full: b.hp === b.maxHp })));
    await ff(1);
    await page.waitForTimeout(400);
    const p1 = await power();
    await j.step('the Power Drum stands whole; the power cell counts it', { drum, power: p1 });
    j.expect(drum.length === 1 && drum[0].built && drum[0].full, 'the Power Drum is put down built and whole');
    j.expect(/^0 \/ 16$/.test(p1), `the power cell reads 0 / 16 (${p1})`);

    // 3. a Drudge's card: the blossom, no Build buttons
    await clickOn(ids.drudge);
    const card = await page.$$eval('button.cmd[data-cmd]', (b) => b.map((x) => x.dataset.cmd));
    await j.step('a Drudge\'s card', { card });
    j.expect(card.includes('Seed a Bitter Blossom'), 'a Drudge offers to seed a Bitter Blossom');
    j.expect(!card.some((c) => c.startsWith('Build Basic')), 'a Drudge has no Build button');

    // 4. a Hogvester hauls: its load in the panel, gold coming in
    const g0 = await page.evaluate(() => window.game.players[0].stats.gold);
    await ff(40);
    const g1 = await page.evaluate(() => window.game.players[0].stats.gold);
    await clickOn(ids.hog);
    // (the panel fills on the HUD's next refresh, not on the click)
    await page.waitForFunction(() => /Bitterium aboard/.test(document.body.textContent ?? ''), null, { timeout: 3000 }).catch(() => {});
    const aboard = await page.evaluate(() => [...document.querySelectorAll('.hud, body')].map((e) => e.textContent).join(' ').match(/Bitterium aboard[^\n]{0,12}/)?.[0] ?? null);
    await j.step('a Hogvester selected: its load', { aboard, mined: [g0, g1] });
    j.expect(!!aboard, 'the panel says how much Bitterium the Hogvester carries');
    j.expect(g1 - g0 >= 300, `the Hogvesters brought loads in (${Math.round(g1 - g0)} in 40 s, the hall's tax included)`);

    // 5. the Yurt packs into a Mobile Construction Yak
    await clickOn(ids.hall);
    await cmd('Pack into a Yak');
    await ff(7);
    await page.waitForTimeout(400);
    const yak = await page.evaluate(() => window.game.players[0].units.filter((u) => u.key === 'camp' && !u.dead).length);
    await j.step('the Yurt packed into a Mobile Construction Yak', { yak });
    j.expect(yak === 1, 'a Mobile Construction Yak stands where the Yurt was');
  },
  async 'night-elms'(j) {
    // The Night Elms (docs/factions/thornwild.md): their names on the HUD, the seat uprooting into a walking
    // ancient and rooting again where the player sends it, and a Whisp's Detonate.
    const { page } = j;
    await page.goto(`${j.url}/?play=1&f=wild&e=crown&d=normal`, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.game && window.game.time > 1, null, { timeout: 90_000 });
    const ff = (s) => page.evaluate((s) => { const g = window.game; for (let i = 0, n = Math.round(s / g.constructor.STEP); i < n; i++) g.step(); }, s);
    // scaffolding: the camera jumps where a player would scroll (the minimap is dark in software GL)
    const look = async (x, z) => (await page.evaluate(([x, z]) => window.game.rig.jumpTo(x, z), [x, z]), page.waitForTimeout(350));
    const screen = (x, z, h = 0) => page.evaluate(([x, z, h]) => { const g = window.game; return g.hud.input.toScreen(g.camera.position.clone().set(x, g.map.heightAt(x, z) + h, z)); }, [x, z, h]);
    const cmds = () => page.$$eval('.card button.cmd', (b) => b.map((x) => x.dataset.cmd));
    const until = async (what, test, s = 30) => {
      for (let t = 0; t < s && !(await page.evaluate(test)); t++) await ff(1);
      j.expect(await page.evaluate(test), what);
    };

    // 1. H selects the seat: the Tree of Strife, training Whisps, and it can uproot
    await page.mouse.move(800, 400);
    await page.keyboard.press('h');
    await page.waitForTimeout(300);
    const hallCmds = await cmds();
    const hall = await page.evaluate(() => { const b = window.game.selection[0]; return b && { id: b.id, name: b.name, tx: b.tx, tz: b.tz, cx: b.cx, cz: b.cz }; });
    await j.step('the seat selected: the Tree of Strife', { hall, cmds: hallCmds });
    j.expect(hall?.name === 'Tree of Strife', `the seat is the Tree of Strife (${hall?.name})`);
    j.expect(hallCmds.includes('Train Whisp'), 'it trains Whisps');
    j.expect(hallCmds.includes('Uproot'), 'it can uproot');

    // 2. Uproot: two seconds later an ancient walks, selected, carrying the Tree of Strife
    await page.click('.card button.cmd[data-cmd="Uproot"]');
    await ff(2.5);
    await page.waitForTimeout(400);
    const walker = await page.evaluate(() => { const g = window.game; const u = g.players[0].units.find((u) => u.key === 'ancient' && !u.dead); return u && { id: u.id, name: u.name, selected: g.selection.includes(u), x: u.pos.x, z: u.pos.z, cargo: g.companies.cargo(u) }; });
    const walkCmds = await cmds();
    await j.step('uprooted: the ancient walks', { walker, cmds: walkCmds });
    j.expect(!!walker && walker.cargo === 'hall', 'an ancient carries the seat');
    j.expect(walker?.selected, 'the ancient is selected in its place');
    j.expect(walkCmds.includes('Root the Tree of Strife'), 'it offers to root again');
    j.expect(walkCmds.includes('Eat a Tree'), 'it can eat a tree');

    // 3. Root the Tree of Strife a few tiles off: the walker goes there and the seat stands again
    const spot = await page.evaluate(([tx, tz]) => {
      const g = window.game;
      for (let r = 6; r < 16; r++) for (let dz = -r; dz <= r; dz++) for (const dx of [-r, r]) if (g.canPlace(0, 'hall', tx + dx, tz + dz, g.players[0].units.find((u) => u.key === 'ancient')) && g.fog.isExplored((tx + dx) * 2 + 1, (tz + dz) * 2 + 1)) return { tx: tx + dx, tz: tz + dz };
      return null;
    }, [hall.tx, hall.tz]);
    j.expect(!!spot, 'there is open, explored ground for the seat nearby');
    await look((spot.tx + 2) * 2, (spot.tz + 2) * 2 + 4);
    await page.click('.card button.cmd[data-cmd="Root the Tree of Strife"]');
    const p = await screen((spot.tx + 2) * 2, (spot.tz + 2) * 2);
    await page.mouse.move(p.x - 4, p.y);
    await page.mouse.move(p.x, p.y);
    await page.waitForTimeout(150);
    const at = await page.evaluate(() => { const i = window.game.hud.input; return { tx: i.placeTx, tz: i.placeTz }; });
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(200);
    await until('the Tree of Strife stands again', () => window.game.players[0].buildings.some((b) => b.key === 'hall' && b.built && !b.dead), 60);
    const rooted = await page.evaluate(() => { const b = window.game.players[0].buildings.find((b) => b.key === 'hall' && !b.dead); return { tx: b.tx, tz: b.tz }; });
    await j.step('rooted again where it was sent', { aimed: at, rooted });
    j.expect(rooted.tx === at.tx && rooted.tz === at.tz, `it rooted where it was sent (${JSON.stringify(rooted)} vs ${JSON.stringify(at)})`);

    // 4. A Whisp, clicked, offers Detonate; it spends itself
    const wid = await page.evaluate(() => { const g = window.game; const u = g.players[0].units.find((u) => u.key === 'worker' && !u.dead && !u.hidden && g.view.shown(u)); g.rig.jumpTo(u.pos.x, u.pos.z); return u.id; });
    await page.waitForTimeout(400);
    const wp = await page.evaluate((id) => { const g = window.game, u = g.byId.get(id); return g.hud.input.toScreen(u.pos.clone().setY(u.pos.y + u.height * 0.45)); }, wid);
    await page.mouse.click(wp.x, wp.y);
    await page.waitForTimeout(300);
    const wcmds = await cmds();
    const sel = await page.evaluate(() => window.game.selection.map((e) => e.name));
    await j.step('a Whisp selected', { sel, cmds: wcmds });
    j.expect(sel.includes('Whisp'), `a click selects a Whisp (${sel})`);
    j.expect(wcmds.includes('Detonate'), 'it offers Detonate');
    const id = await page.evaluate(() => window.game.selection.find((e) => e.key === 'worker' && e.spellList().includes('detonate'))?.id);
    await page.click('.card button.cmd[data-cmd="Detonate"]');
    await ff(0.5);
    await page.waitForTimeout(300);
    j.expect(await page.evaluate((id) => window.game.byId.get(id)?.dead ?? true, id), 'the Whisp is spent');
    await j.step('the Whisp detonated', {});
  },
  async swarm(j) {
    // The Rimeswarm (docs/factions/rimebound.md, src/core/Swarm.ts): select the Maw and read its larvae, hatch three
    // cocoons side by side, an Overlorn lifting the supply cap, a Drain spent on the Spawning Floe it lays out, then
    // Rimelings two to a larva and one spun into a Brineling.
    const { page } = j;
    await page.goto(`${j.url}/?play=1&f=rime&e=crown&d=normal`, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.game && window.game.time > 1, null, { timeout: 90_000 });
    const TILE = 2;
    const ff = (s) => page.evaluate((s) => { const g = window.game; for (let i = 0, n = Math.round(s / g.constructor.STEP); i < n; i++) g.step(); }, s);
    const look = async (x, z) => (await page.evaluate(([x, z]) => window.game.rig.jumpTo(x, z), [x, z]), page.waitForTimeout(350));
    const screen = (x, z, h = 0) => page.evaluate(([x, z, h]) => { const g = window.game; return g.hud.input.toScreen(g.camera.position.clone().set(x, g.map.heightAt(x, z) + h, z)); }, [x, z, h]);
    const cmd = (title) => page.click(`button.cmd[data-cmd="${title}"]`);
    const has = (title) => page.$(`button.cmd[data-cmd="${title}"]`).then((e) => !!e);
    const state = () => page.evaluate(() => {
      const g = window.game, p = g.players[0];
      const maw = p.buildings.find((b) => b.def.seat && !b.dead);
      const n = (k) => p.units.filter((u) => !u.dead && u.key === k).length;
      return { t: Math.round(g.time), larvae: maw.larvae, cocoons: maw.queue.filter((q) => q.started).length, food: `${p.foodUsed}/${p.foodCap}`, cap: p.foodCap, drains: n('worker'), rimelings: n('melee'), brinelings: n('sapper'), overlorns: n('scout'), floe: p.buildings.some((b) => b.key === 'barracks' && !b.dead), floeBuilt: p.buildings.some((b) => b.key === 'barracks' && b.built && !b.dead) };
    });
    const clickMaw = async () => {
      const at = await page.evaluate(() => { const b = window.game.players[0].buildings.find((b) => b.def.seat && !b.dead); return [b.cx, b.cz]; });
      await look(at[0], at[1] + 4);
      const p = await screen(at[0], at[1], 1.5);
      await page.mouse.click(p.x, p.y);
      await page.waitForTimeout(300);
      j.expect(await page.evaluate(() => window.game.selection.some((e) => e.def?.seat)), 'a click on the Maw selects it');
    };
    const until = async (what, test, s = 60) => {
      for (let t = 0; t < s && !(await page.evaluate(test)); t++) await ff(1);
      j.expect(await page.evaluate(test), what);
    };
    const clearPoint = (ids) => clearPointOf(page, ids);

    // 1. the Maw: its panel counts its larvae, and its card has Hatch beside the Drain and the Overlorn
    await ff(40); // scaffolding: time for the Maw's larvae to grow to three
    await clickMaw();
    const panel = await page.$eval('.info', (e) => e.textContent ?? '');
    const s0 = await state();
    await j.step('the Maw selected: its larvae on the panel', { panel: panel.slice(0, 200), ...s0 });
    j.expect(/Larvae\s*3\s*\/\s*3/.test(panel), 'the panel says three larvae wait');
    j.expect((await has('Train Drain')) && (await has('Train Overlorn')) && (await has('Hatch')), 'the Maw card hatches Drains and Overlorns and opens Hatch');

    // 2. three cocoons at once, one larva each
    await cmd('Train Drain');
    await cmd('Train Drain');
    await cmd('Train Overlorn');
    await ff(1);
    const s1 = await state();
    await j.step('three cocoons on three larvae at once', s1);
    j.expect(s1.cocoons === 3 && s1.larvae === 0, `three cocoons hatch side by side (${s1.cocoons} cocoons, ${s1.larvae} larvae left)`);
    await until('the Overlorn hatches', () => window.game.players[0].units.some((u) => u.key === 'scout' && !u.dead));
    const s2 = await state();
    await j.step('the Overlorn out: the supply cap is up by eight', s2);
    j.expect(s2.cap === s0.cap + 8, `an Overlorn carries eight supply (${s0.cap} → ${s2.cap})`);

    // 3. a Drain spent on the Spawning Floe it lays out
    const drains = await page.evaluate(() => { const g = window.game, maw = g.players[0].buildings.find((b) => b.def.seat && !b.dead); return g.players[0].units.filter((u) => u.key === 'worker' && !u.dead && !u.hidden && u.order.type === 'idle' && u.distTo(maw.cx, maw.cz) < 24).map((u) => u.id); });
    let p;
    // the game runs between finding a clear point and clicking it, and a Drain may step off it: look again, as a player would
    for (let tries = 0; tries < 3; tries++) {
      p = await clearPoint(drains);
      if (!p) break;
      await page.mouse.click(p.x, p.y);
      await page.waitForTimeout(200);
      if (await page.evaluate(() => window.game.selection.some((e) => e.key === 'worker'))) break;
    }
    j.expect(!!p, 'an idle Drain by the Maw stands clear enough to click');
    const drainId = await page.evaluate(() => window.game.selection.find((e) => e.key === 'worker')?.id ?? 0);
    j.expect(await page.evaluate(() => window.game.selection.some((e) => e.key === 'worker')), 'a click on a Drain selects it');
    const spot = await page.evaluate(() => {
      const g = window.game, maw = g.players[0].buildings.find((b) => b.def.seat && !b.dead);
      let best = null;
      for (let z = maw.tz - 8; z <= maw.tz + 10; z++) for (let x = maw.tx - 8; x <= maw.tx + 10; x++) {
        if (!g.canPlace(0, 'barracks', x, z) || !g.fog.isExplored(x * 2 + 1, z * 2 + 1)) continue;
        const d = Math.hypot(x + 1.5 - maw.tx - 2, z + 1.5 - maw.tz - 2);
        if (d > 3.5 && (!best || d < best.d)) best = { tx: x, tz: z, d };
      }
      return best;
    });
    j.expect(!!spot, 'there is rime beside the Maw for a Spawning Floe');
    await look((spot.tx + 1.5) * TILE, (spot.tz + 1.5) * TILE + 4);
    await cmd('Build Basic Structure');
    await cmd('Build Spawning Floe');
    p = await screen((spot.tx + 1.5) * TILE, (spot.tz + 1.5) * TILE);
    await page.mouse.move(p.x - 4, p.y);
    await page.mouse.move(p.x, p.y);
    await page.waitForTimeout(150);
    await page.mouse.click(p.x, p.y);
    const d0 = (await state()).drains;
    await until('the Drain reaches its site and is spent on it', new Function(`return window.game.players[0].buildings.some((b) => b.key === 'barracks' && !b.dead) && !window.game.players[0].units.some((u) => u.id === ${drainId} && !u.dead)`), 30);
    const s3 = await state();
    await j.step('the Drain is gone into the Spawning Floe, which grows by itself', { ...s3, drainsBefore: d0 });
    await until('the Spawning Floe grows by itself', () => window.game.players[0].buildings.some((b) => b.key === 'barracks' && b.built && !b.dead), 60);

    // 4. Rimelings two to a larva, and one spun into a Brineling
    await page.evaluate(() => window.game.players[0].gold = Math.max(window.game.players[0].gold, 2000)); // scaffolding: gold for the hatch and the morph
    await clickMaw();
    await cmd('Hatch');
    j.expect(await has('Train Rimeling'), 'the Hatch card offers Rimelings once the Spawning Floe stands');
    const r0 = (await state()).rimelings;
    await cmd('Train Rimeling');
    await until('two Rimelings hatch from one larva', new Function(`return window.game.players[0].units.filter((u) => u.key === 'melee' && !u.dead).length >= ${r0 + 2}`), 40);
    await page.waitForTimeout(350);
    const rimes = await page.evaluate(() => window.game.players[0].units.filter((u) => u.key === 'melee' && !u.dead).map((u) => u.id));
    p = await clearPoint(rimes);
    if (p) await page.mouse.click(p.x, p.y);
    else {
      // they hatch into the knot of Drains at the Maw's lip: a player boxes them, and a box over an army and its workers takes just the army
      const w = await drawn(page, rimes[0]);
      await page.mouse.move(w.box.x0 - 4, w.box.y0 - 4);
      await page.mouse.down();
      await page.mouse.move(w.box.x1 + 4, w.box.y1 + 4, { steps: 4 });
      await page.mouse.up();
    }
    await page.waitForTimeout(250);
    j.expect(await page.evaluate(() => window.game.selection.length > 0 && window.game.selection.every((e) => e.key === 'melee')), `a Rimeling is selected (${p ? 'clicked' : 'boxed out of the Drains'})`);
    j.expect(await has('Morph into Brineling'), 'a Rimeling offers Morph into Brineling');
    await cmd('Morph into Brineling');
    await ff(0.5);
    await j.step('a Rimeling in its cocoon', await state());
    await until('it comes out a Brineling', () => window.game.players[0].units.some((u) => u.key === 'sapper' && !u.dead), 20);
    await j.step('the Brineling', await state());
  },
  async 'hud-feedback'(j) {
    // tooltips, can't-afford and supply feedback, notices that count up, and the tray (idle workers, groups)
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    // scaffolding: workers up to the supply cap, so the next one waits on it (the opening leaves room for more)
    await page.evaluate(() => {
      const g = window.game, p = g.players[g.localTeam], hall = p.buildings.find((b) => b.key === 'hall');
      for (let i = 0; p.foodUsed < p.foodCap && i < 24; i++, p.foodStale = true) g.spawnUnit('worker', g.localTeam, p.faction, hall.cx - 6 + (i % 4) * 1.4, hall.cz + 7 + Math.floor(i / 4) * 1.4);
    });
    await page.mouse.move(800, 400);
    await frames(page, 10);
    await page.keyboard.press('h');
    await frames(page, 10);
    const hall = await page.evaluate(() => window.game.selection[0]?.key);
    j.expect(hall === 'hall', `H with nothing selected selects the hall (${hall})`);
    const train = page.locator('.card .cmd[data-cmd^="Train"]').first();
    await train.hover();
    await frames(page, 6);
    const tip = await page.evaluate(() => ({ show: document.querySelector('.status')?.classList.contains('show'), text: document.querySelector('.status')?.textContent?.trim(), costs: document.querySelectorAll('.status .cost .c').length, short: document.querySelectorAll('.status .cost .c.short').length }));
    await j.step('tooltip over Train', tip);
    j.expect(tip.show && /^Train/.test(tip.text ?? ''), 'hovering a command shows its tooltip');
    j.expect(tip.costs >= 2, 'the tooltip lists the gold cost and the supply it takes');
    j.expect(tip.short >= 1, 'supply already at the cap shows the supply cost in red');
    // a worker queued at 4/4 waits for supply: the queue says so and the top bar's supply pulses
    await train.click();
    await frames(page, 20);
    const blocked = await page.evaluate(() => ({ cell: document.querySelector('.res-food')?.classList.contains('blocked'), label: document.querySelector('.sel-side small')?.textContent }));
    await j.step('queued at the supply cap', blocked);
    j.expect(blocked.cell, 'the supply cell pulses while training waits on supply');
    j.expect(/supply/i.test(blocked.label ?? ''), `the queue says it needs supply (${blocked.label})`);
    // scaffolding: an empty purse, so the next order can't be afforded
    await page.evaluate(() => { const p = window.game.players[window.game.localTeam]; p.gold = 0; p.oil = 0; });
    await frames(page, 12);
    const poor = await page.evaluate(() => {
      const b = document.querySelector('.card .cmd[data-cmd^="Train"]');
      const img = b?.querySelector('img');
      return { poor: b?.classList.contains('poor'), need: b?.querySelector('.need')?.textContent ?? '', filter: img ? getComputedStyle(img).filter : '', kbd: b ? getComputedStyle(b.querySelector('kbd')).backgroundColor : '' };
    });
    await j.step('purse emptied (scaffolding)', poor);
    j.expect(poor.poor, 'a command you cannot afford is marked poor');
    j.expect(/\d/.test(poor.need), `it shows the price it lacks on the button (${poor.need})`);
    // drained, not erased (HUD round 6): desaturated and darkened, the shape still readable
    j.expect(/grayscale\(1\)|saturate\(0?\.[0-4]\d*\)/.test(poor.filter), `its art is drained (${poor.filter})`);
    j.expect(/^rgb\(138, 36, 22/.test(poor.kbd), `its hotkey sits on a red tab (${poor.kbd})`);
    await train.click();
    await train.click();
    await frames(page, 4);
    const msgs = await page.evaluate(() => [...document.querySelectorAll('.messages .msg')].map((m) => ({ text: m.textContent, n: m.dataset.n ?? '' })));
    await j.step("can't afford, twice", { msgs });
    const gold = msgs.filter((m) => /gold/i.test(m.text ?? ''));
    j.expect(gold.length === 1 && gold[0].n === '×2', `the same notice twice is one line counting ×2 (${JSON.stringify(gold)})`);
    // notices wait under a dialog: eight seconds with the menu open, and the gold notice is still there
    await page.keyboard.press('F10');
    await page.waitForTimeout(8000);
    await page.keyboard.press('Escape');
    await frames(page, 4);
    const held = await page.evaluate(() => [...document.querySelectorAll('.messages .msg:not(.fade)')].some((m) => /gold/i.test(m.textContent ?? '')));
    await j.step('notices held under the menu', { held });
    j.expect(held, 'a notice does not fade away while the menu is open');
    // control group 1 from the hall, then a tab for it in the tray; Esc, then the tab selects it again
    await page.keyboard.press('Control+1');
    await frames(page, 12);
    await page.keyboard.press('Escape');
    await frames(page, 12);
    const tab = page.locator('.tray .tray-group[data-g="1"]');
    j.expect((await tab.count()) === 1, 'a control group gets a tab in the tray');
    await tab.click();
    await frames(page, 4);
    const back = await page.evaluate(() => window.game.selection.map((e) => e.key));
    await j.step('group tab clicked', { back });
    j.expect(back.length === 1 && back[0] === 'hall', `the group's tab selects the group (${back})`);
  },
  async 'opening-crew'(j) {
    // the opening's dead end: every worker sent into the works, the hall waits on supply, and no worker is outside
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    const crew = () => page.evaluate(() => {
      const g = window.game, p = g.players[g.localTeam], w = p.buildings.find((b) => b.key === 'mineworks');
      return { inside: w?.inside, outside: p.units.filter((u) => u.isWorker && !u.dead && !u.hidden).length, food: `${p.foodUsed}/${p.foodCap}`, sel: g.selection.map((e) => e.key) };
    });
    // the player's path: the idle key, then a right-click on the works, until no one is idle
    for (let i = 0; i < 4; i++) {
      const idle = await page.evaluate(() => window.game.hud.input.idleWorkers().length);
      if (!idle) break;
      await page.keyboard.press('Period');
      await frames(page, 6);
      await page.evaluate(() => {
        const g = window.game, w = g.players[g.localTeam].buildings.find((b) => b.key === 'mineworks');
        g.rig.jumpTo(w.cx, w.cz + 4);
      });
      await frames(page, 6);
      const pt = await page.evaluate(() => {
        const g = window.game, w = g.players[g.localTeam].buildings.find((b) => b.key === 'mineworks');
        const s = window.input.toScreen({ x: w.cx, y: w.baseY + 1, z: w.cz });
        return { x: Math.round(s.x), y: Math.round(s.y) };
      });
      await page.mouse.click(pt.x, pt.y, { button: 'right' });
      await frames(page, 6);
    }
    for (let i = 0; i < 60 && (await crew()).outside > 0; i++) await page.waitForTimeout(500);
    const allIn = await crew();
    await j.step('every worker in the works', allIn);
    j.expect(allIn.outside === 0 && allIn.inside >= 4, `no worker is outside (${JSON.stringify(allIn)})`);
    // the hall: Train waits on supply, and its queue names the remedy
    await page.mouse.move(800, 400);
    await page.keyboard.press('h');
    await frames(page, 6);
    await page.locator('.card .cmd[data-cmd^="Train"]').first().click();
    await frames(page, 20);
    const label = await page.evaluate(() => document.querySelector('.sel-side small')?.textContent ?? '');
    await j.step('Train at the supply cap', { label });
    j.expect(/build a House/i.test(label), `the stalled queue says what to build (${label})`);
    // nothing selected (a click on open ground: Esc would cancel the order), the card offers Build;
    // B calls a worker out of the works and opens its build card
    await page.evaluate(() => {
      const g = window.game, h = g.players[g.localTeam].buildings.find((b) => b.key === 'hall');
      g.rig.jumpTo(h.cx - 14, h.cz + 10);
    });
    await frames(page, 6);
    await page.mouse.click(960, 450);
    await frames(page, 10);
    j.expect((await crew()).sel.length === 0, 'a click on open ground leaves nothing selected');
    const card = await page.evaluate(() => [...document.querySelectorAll('.card .cmd[data-cmd]')].map((b) => b.dataset.cmd));
    j.expect(card.includes('Build Basic Structure'), `with nothing selected the card offers Build Basic Structure (${card})`);
    await j.step('nothing selected: the card', { card });
    await page.keyboard.press('b');
    await frames(page, 12);
    const out = await crew();
    const build = await page.evaluate(() => [...document.querySelectorAll('.card .cmd[data-cmd]')].map((b) => b.dataset.cmd));
    await j.step('B: a worker called out, its build card open', { ...out, build });
    j.expect(out.outside === 1 && out.sel.length === 1 && out.sel[0] === 'worker', `B called one worker out and selected it (${JSON.stringify(out)})`);
    j.expect(build.some((t) => /^Build House/.test(t)), `the build card is open with the House (${build})`);
    // placing a House (no Shift): the card goes back to the worker's own; with Shift held it stays on the build card
    const spot = (n) => page.evaluate((n) => {
      const g = window.game, w = g.selection[0], f = g.players[g.localTeam].faction;
      const ok = [];
      for (let r = 4; r < 14 && ok.length < n; r++)
        for (let dz = -r; dz <= r && ok.length < n; dz += 3)
          for (let dx = -r; dx <= r && ok.length < n; dx += 3) {
            const tx = Math.floor(w.pos.x / 2) + dx, tz = Math.floor(w.pos.z / 2) + dz;
            if (ok.some((o) => Math.abs(o.tx - tx) < 4 && Math.abs(o.tz - tz) < 4)) continue;
            if (g.canPlace(g.localTeam, 'farm', tx, tz, w) && g.canPlace(g.localTeam, 'farm', tx - 1, tz - 1, w) && g.canPlace(g.localTeam, 'farm', tx + 1, tz + 1, w) && g.fog.isExplored(tx * 2 + 1, tz * 2 + 1)) ok.push({ tx, tz });
          }
      g.rig.jumpTo(w.pos.x, w.pos.z);
      return { f, ok };
    }, n);
    const state = () => page.evaluate(() => ({ card: [...document.querySelectorAll('.card .cmd[data-cmd]')].map((b) => b.dataset.cmd), sel: window.game.selection.map((e) => e.key), workerIn: window.__ocWorker?.inside?.key ?? null, mode: window.input.mode?.kind ?? null, ghost: !!window.input.ghost, sites: window.game.players[window.game.localTeam].buildings.filter((b) => b.key === 'farm').length + window.game.players[window.game.localTeam].units.filter((u) => u.order.type === 'build' || u.orderQueue.some((o) => o.type === 'build')).length }));
    // (with Shift, the state is read while it is still held, then again once it is let go)
    const place = async (t, shift) => {
      await frames(page, 6);
      const pt = await page.evaluate(({ tx, tz }) => { const s = window.input.toScreen({ x: (tx + 1) * 2, y: 0, z: (tz + 1) * 2 }); return { x: Math.round(s.x), y: Math.round(s.y) }; }, t);
      await page.mouse.move(pt.x, pt.y);
      await frames(page, 6);
      if (shift) await page.keyboard.down('Shift');
      await page.mouse.click(pt.x, pt.y);
      await frames(page, 10);
      const held = await state();
      if (!shift) return held;
      await page.keyboard.up('Shift');
      await frames(page, 6);
      return { ...held, released: await state() };
    };
    const spots = await spot(3);
    j.expect(spots.ok.length >= 3, `three open spots near the worker (${spots.ok.length})`);
    // (Shift first: once at its site the worker goes inside to build, and out of the selection)
    await page.locator('.card .cmd[data-cmd="Build House"]').click();
    const queued = await place(spots.ok[0], true);
    await j.step('a House Shift-placed: the card', queued);
    j.expect(queued.card.includes('Build House') && queued.mode === 'build', `with Shift held, the build card and the placement stay (${queued.card}, ${queued.mode})`);
    j.expect(queued.released.mode === null && !queued.released.ghost && !queued.released.card.includes('Build House'), `Shift let go, the placement ends: no ghost, the worker's own card (${queued.released.card}, ${queued.released.mode})`);
    await page.locator('.card .cmd[data-cmd="Build Basic Structure"]').click();
    await page.locator('.card .cmd[data-cmd="Build House"]').click();
    await page.evaluate(() => { window.__ocWorker = window.game.selection[0]; });
    const placed = await place(spots.ok[1], false);
    await j.step('a second House placed without Shift: the card', placed);
    // (by now the worker may have reached its first site and gone inside, out of the selection: then the card is the empty one)
    const own = placed.workerIn ? placed.sel.length === 0 : placed.card.includes('Build Basic Structure') && placed.card.includes('Move');
    j.expect(placed.mode === null && !placed.ghost && !placed.card.includes('Build House') && own, `after placing, the card is the worker's own, or the empty one once it went inside its site (${placed.card}, inside ${placed.workerIn})`);
  },
  async 'notice-stack'(j) {
    // at most three notices over the field, no holes as they run out, and the docked tip off the field's middle
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    const stack = () => page.evaluate(() => {
      const els = [...document.querySelectorAll('.messages .msg')];
      const rects = els.map((e) => e.getBoundingClientRect());
      const gaps = rects.slice(1).map((r, i) => Math.round(r.top - rects[i].bottom));
      const tip = document.querySelector('.shell-modal.tut-dock .panel');
      const t = tip?.offsetParent ? tip.getBoundingClientRect() : null;
      return { texts: els.map((e) => e.textContent), faded: els.filter((e) => e.classList.contains('fade')).length, gaps, tip: t && { left: Math.round(t.left), top: Math.round(t.top), right: Math.round(t.right), bottom: Math.round(t.bottom) }, vw: innerWidth, vh: innerHeight };
    });
    // scaffolding: five notices at once, the second and fourth short-lived (an info line lasts 2.2 s, a warning 5)
    await page.evaluate(() => {
      const h = window.game.hud;
      h.message('A pedlar rolls in', 'warn');
      h.message('Night falls', 'info');
      h.message('A ley storm gathers', 'warn');
      h.message('The storm breaks', 'info');
      h.message('Our stake is down', 'bad');
    });
    await frames(page, 6);
    const five = await stack();
    await j.step('five notices raised at once (scaffolding)', five);
    j.expect(five.texts.length === 3, `three notices at most (${five.texts.length}: ${five.texts})`);
    j.expect(five.texts.at(-1) === 'Our stake is down', 'the newest is kept, at the foot');
    // the info line in the middle runs out first (2.2 s of frames, slow under software GL): the stack closes up behind it
    for (let i = 0; i < 60 && (await stack()).texts.includes('The storm breaks'); i++) await page.waitForTimeout(500);
    await page.waitForTimeout(400);
    const later = await stack();
    await j.step('the short notice spent', later);
    j.expect(later.texts.length === 2 && !later.texts.includes('The storm breaks'), `the spent notice is gone (${later.texts})`);
    j.expect(later.gaps.every((g) => g < 12), `no hole in the stack (${later.gaps})`);
    // the supply tip (H, then Train at the opening's full supply): docked at the bottom left, clear of the field's middle
    await page.mouse.move(800, 400);
    await page.keyboard.press('h');
    await frames(page, 6);
    await page.locator('.card .cmd[data-cmd^="Train"]').first().click();
    for (let i = 0; i < 40 && !(await stack()).tip; i++) await page.waitForTimeout(500);
    const t = (await stack());
    await j.step('the docked tip', t);
    if (!t.tip) j.expect(false, 'a tip showed in the opening');
    else {
      j.expect(t.tip.right < t.vw / 3 && t.tip.top > t.vh / 2, `the tip sits in the bottom left (${JSON.stringify(t.tip)})`);
    }
  },
  async starfell(j) {
    // a Priestess channelling Starfell stands on an idle order: her status line says she is channelling, not Idle
    const { page } = j;
    await page.goto(`${j.url}/?play=1&f=wild&e=crown&d=normal`, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.game && window.game.time > 1, null, { timeout: 90_000 });
    await page.mouse.move(800, 400);
    // scaffolding: a Priestess with her aether, by the seat
    const { ids } = await stage(page, [['priestess', 0, 0]]);
    await page.evaluate((id) => { window.game.entityById(id).mana = 200; }, ids[0]);
    const pt = await clearPointOf(page, ids);
    j.expect(!!pt, 'the Priestess can be clicked');
    await page.mouse.click(pt.x, pt.y);
    await frames(page, 10);
    const before = await page.evaluate(() => document.querySelector('.sel-side .doing')?.textContent ?? '');
    await j.step('the Priestess selected', { doing: before });
    await page.locator('.card .cmd[data-cmd="Starfell"]').click();
    await frames(page, 4);
    await page.mouse.click(pt.x + 40, pt.y + 60);
    await frames(page, 10);
    const states = [];
    for (let i = 0; i < 4; i++) {
      states.push(await page.evaluate((id) => {
        const g = window.game, u = g.entityById(id);
        return { t: +g.time.toFixed(1), order: u.order.type, falling: g.elms.falling(u), doing: document.querySelector('.sel-side .doing')?.textContent ?? '' };
      }, ids[0]));
      await page.waitForTimeout(1200);
    }
    await j.step('Starfell called: her status line while the stars fall', { states });
    j.expect(states.some((s) => s.falling && s.order === 'idle'), `she channels on an idle order (${JSON.stringify(states)})`);
    j.expect(states.filter((s) => s.falling).every((s) => /Channelling Starfell/.test(s.doing)), `while channelling her status says so, not Idle (${states.map((s) => s.doing)})`);
  },
  async 'watch-director'(j) {
    // watching, the camera goes to a fight on its own; once the viewer moves the view, it stays where they put it
    const { page } = j;
    await JOURNEYS.title(j);
    await page.click('.fe-more [data-m=watch]');
    await page.waitForFunction(() => window.game && window.game.time > 1, null, { timeout: 90_000 });
    await page.mouse.move(960, 400);
    // scaffolding: two squads at each other far from the view (the map's quarter across from the camera)
    const fight = (far) => page.evaluate((far) => {
      const g = window.game, f = g.rig.focus;
      const x = far ? (f.x < 256 ? 400 : 110) : f.x + (f.x < 256 ? 140 : -140), z = f.z < 256 ? 380 : 130;
      for (let i = 0; i < 12; i++) {
        g.spawnUnit('melee', 0, g.players[0].faction, x - 3 + (i % 4) * 1.2, z + Math.floor(i / 4) * 1.2);
        g.spawnUnit('melee', 1, g.players[1].faction, x + 3 + (i % 4) * 1.2, z + Math.floor(i / 4) * 1.2);
      }
      return { x, z };
    }, far);
    const near = (c, at, r) => Math.hypot(c.tx - at.x, c.tz - at.z) < r;
    const at = await fight(true);
    const c0 = await cam(page);
    await j.step('a fight staged far from the view (scaffolding)', { at, cam: c0 });
    let c1 = c0;
    for (let i = 0; i < 30 && !near(c1, at, 30); i++) {
      await page.waitForTimeout(500);
      c1 = await cam(page);
    }
    await j.step('the camera went to the fight', { at, cam: c1 });
    j.expect(!near(c0, at, 60), `the fight began well off the view (${JSON.stringify(c0)})`);
    j.expect(near(c1, at, 30), `the camera went to the fight by itself (${JSON.stringify(c1)} for ${JSON.stringify(at)})`);
    // the viewer drags the view away (a middle drag); a second fight elsewhere doesn't take it back
    await page.mouse.move(900, 400);
    await page.mouse.down({ button: 'middle' });
    await page.mouse.move(500, 300, { steps: 8 });
    await page.mouse.up({ button: 'middle' });
    await frames(page, 6);
    const held = await cam(page);
    const at2 = await fight(false);
    await page.waitForTimeout(7000);
    const c2 = await cam(page);
    await j.step('the viewer moved it: a second fight does not pull it back', { held, at2, cam: c2 });
    j.expect(Math.hypot(c2.tx - held.tx, c2.tz - held.tz) < 4, `the camera stays where the viewer put it (${JSON.stringify(held)} → ${JSON.stringify(c2)})`);
  },
  async 'selection-grid'(j) {
    // SC2's wireframes: a box-selected mix, its chips by kind, Tab moves the card on, Ctrl, Shift and
    // Ctrl+Shift clicks on a chip, and a caster's spell sweeping while its aether gathers
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    // scaffolding: a mixed squad in the open beside the seat, and the camera on it
    const at = await page.evaluate(() => {
      const g = window.game;
      const p = g.players[g.localTeam];
      const seat = p.buildings.find((b) => b.def.seat);
      const x = seat.cx + 12,
        z = seat.cz + 10;
      ['melee', 'melee', 'melee', 'ranged', 'ranged', 'caster'].forEach((k, i) => g.spawnUnit(k, p.team, p.faction, x + (i % 3) * 1.6, z + Math.floor(i / 3) * 1.6));
      g.rig.jumpTo(x + 1.6, z + 0.8);
      return { x, z };
    });
    await j.step('a mixed squad staged (scaffolding)', at);
    await frames(page, 20);
    const box = async () => {
      const r = await page.evaluate(({ x, z }) => {
        const a = window.input.toScreen({ x: x - 1.5, y: 0, z: z - 2.5 }),
          b = window.input.toScreen({ x: x + 4.7, y: 0, z: z + 3.2 });
        return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
      }, at);
      await page.mouse.move(r.x0, r.y0);
      await page.mouse.down();
      await page.mouse.move((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, { steps: 4 });
      await page.mouse.move(r.x1, r.y1, { steps: 4 });
      await page.mouse.up();
      await frames(page, 12);
    };
    const read = () =>
      page.evaluate(() => {
        const g = window.game;
        const kind = (id) => g.entities.find((e) => e.id === id)?.key;
        const chips = [...document.querySelectorAll('.info .chip')].map((c) => ({ k: kind(Number(c.dataset.id)), on: c.classList.contains('active') }));
        return { sel: g.selection.map((e) => e.key), chips, head: document.querySelector('.multi-head')?.textContent?.trim() ?? '', card: [...document.querySelectorAll('.card .cmd[data-cmd]')].map((b) => b.dataset.cmd) };
      });
    await box();
    let s = await read();
    await j.step('box-selected', s);
    j.expect(s.sel.length === 6, `the box takes the six (${s.sel})`);
    const runs = s.chips.map((c) => c.k).filter((k, i, a) => i === 0 || a[i - 1] !== k);
    j.expect(new Set(runs).size === runs.length, `each kind's chips sit together (${s.chips.map((c) => c.k)})`);
    j.expect(s.chips[0].k === 'melee' && s.chips.filter((c) => c.on).length === 3, 'the biggest kind comes first and has the card');
    j.expect(/6 selected/.test(s.head) && /3 /.test(s.head) && /Tab/.test(s.head), `the head names the kind with the card and the key (${s.head})`);
    // Tab: the card moves to the next kind, its chips lit
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await frames(page, 12);
    s = await read();
    await j.step('Tab twice', s);
    const lit = s.chips.filter((c) => c.on).map((c) => c.k);
    j.expect(lit.length === 1 && lit[0] === 'caster', `two Tabs on, the caster has the card (${lit})`);
    j.expect(s.card.some((t) => /Hymn|Mercy|Shepherd/.test(t)), `the card is the caster's: its spells (${s.card})`);
    // Ctrl-click an archer's chip: only the archers
    await page.click('.info .chip:nth-child(4)', { modifiers: ['Control'] });
    await frames(page, 8);
    s = await read();
    await j.step('Ctrl-click an archer chip', s);
    j.expect(s.sel.length === 2 && s.sel.every((k) => k === 'ranged'), `Ctrl keeps only that kind (${s.sel})`);
    // Shift-click drops one; Ctrl+Shift drops the kind
    await box();
    await page.click('.info .chip:nth-child(1)', { modifiers: ['Shift'] });
    await frames(page, 8);
    s = await read();
    await j.step('Shift-click a chip', s);
    j.expect(s.sel.length === 5, `Shift drops that one (${s.sel.length})`);
    await page.click('.info .chip:nth-child(1)', { modifiers: ['Control', 'Shift'] });
    await frames(page, 8);
    s = await read();
    await j.step('Ctrl+Shift-click a chip', s);
    j.expect(s.sel.length === 3 && !s.sel.includes('melee'), `Ctrl+Shift drops the kind (${s.sel})`);
    // a plain click: that one alone; then the caster's spell sweeps while its aether gathers (scaffolding: drained)
    await page.locator('.info .chip').last().click();
    await frames(page, 8);
    await page.evaluate(() => { for (const u of window.game.selection) u.mana = 10; });
    await frames(page, 12);
    const sweep = await page.evaluate(() => {
      const b = [...document.querySelectorAll('.card .cmd.cooling')][0];
      return { sel: window.game.selection.map((e) => e.key), cooling: b?.dataset.cmd ?? null, cd: b ? Number(b.dataset.cd) : 0, sweep: b ? getComputedStyle(b, '::before').backgroundImage : '' };
    });
    await j.step('the caster, drained (scaffolding)', sweep);
    j.expect(sweep.sel.length === 1 && sweep.sel[0] === 'caster', 'a plain click on a chip selects that one');
    j.expect(sweep.cooling && sweep.cd > 0.5 && /conic-gradient/.test(sweep.sweep), `a spell short of aether sweeps (${sweep.cooling} ${sweep.cd})`);
    await page.hover(`.card .cmd[data-cmd="${sweep.cooling}"]`);
    await frames(page, 6);
    const tip = await page.evaluate(() => ({ text: document.querySelector('.status')?.textContent ?? '', short: document.querySelectorAll('.status .cost .c.short').length }));
    await j.step('its tooltip', tip);
    j.expect(tip.short === 1, 'the tooltip shows the aether it costs, in red while short');
  },
  async alerts(j) {
    // SC2's alerts: an attack and finished work in the log over the minimap, a ping, Space and a click to look;
    // and a resource's hover panel with its income a minute and its crews
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    await page.hover('.res-gold');
    await frames(page, 4);
    const tip = await page.evaluate(() => ({ show: document.querySelector('.res-tip')?.classList.contains('show'), text: document.querySelector('.res-tip')?.textContent ?? '' }));
    await j.step('hover the gold cell', tip);
    j.expect(tip.show && /a minute/.test(tip.text) && /worker/.test(tip.text), `the gold cell says what comes in a minute and who works it (${tip.text})`);
    await page.mouse.move(900, 400);
    // scaffolding: the camera away, foes at a worker, and a few seconds of play
    const spot = await page.evaluate(() => {
      const g = window.game;
      const p = g.players[g.localTeam];
      const foe = g.players.find((q) => q.team !== p.team);
      const w = p.units.find((u) => u.isWorker && !u.hidden);
      for (let i = 0; i < 4; i++) g.spawnUnit('melee', foe.team, foe.faction, w.pos.x + 1 + i * 0.5, w.pos.z + 1);
      g.rig.jumpTo(w.pos.x + 60, w.pos.z + 60);
      for (let i = 0; i < 240; i++) g.step();
      return { x: Math.round(w.pos.x), z: Math.round(w.pos.z) };
    });
    await frames(page, 20);
    const log = () => page.evaluate(() => [...document.querySelectorAll('.alert-log button')].map((b) => b.className));
    let l = await log();
    await j.step('an attack (scaffolding)', { spot, log: l });
    j.expect(l.some((c) => /attack/.test(c)), `the attack is in the alert log (${l})`);
    const space = async () => {
      await page.keyboard.press('Space');
      await frames(page, 30);
      return cam(page);
    };
    let c = await space();
    await j.step('Space', c);
    j.expect(Math.abs(c.tx - spot.x) < 12 && Math.abs(c.tz - spot.z) < 20, `Space looks at the attack (${c.tx}, ${c.tz} for ${spot.x}, ${spot.z})`);
    // scaffolding: the raid ended (the foes chase on and would keep raising fresh alerts), and a farm finished
    const farm = await page.evaluate(() => {
      const g = window.game;
      const p = g.players[g.localTeam];
      for (const q of g.players) if (q.team !== p.team) for (const u of q.units) if (u.key === 'melee' && !u.dead) u.damage(1e6, null);
      const seat = p.buildings.find((b) => b.def.seat);
      const b = g.startConstruction('farm', p.team, seat.tx + 8, seat.tz - 8);
      b.progress = 1;
      b.finish();
      b.hp = b.maxHp;
      for (let i = 0; i < 30; i++) g.step();
      g.rig.jumpTo(seat.cx - 60, seat.cz - 60);
      return { built: b.built, x: Math.round(b.pos.x), z: Math.round(b.pos.z) };
    });
    await frames(page, 20);
    l = await log();
    await j.step('a farm finished (scaffolding)', { farm, log: l });
    j.expect(farm.built && l.some((c) => /done/.test(c)), `finished work is in the log (${l})`);
    // the log is newest first (a fight still going moves back to the front), and Space looks at the newest.
    // The raid moved on before it ended (it hits what's next, a fresh fight with an alert of its own), so the
    // newest is read from the log, not assumed. A second press within 3 s steps back one: wait that out.
    await page.waitForTimeout(3100);
    const { newest, strip } = await page.evaluate(() => {
      const a = window.game.hud.input.alerts.list.at(-1);
      return { newest: { kind: a.kind, x: Math.round(a.x), z: Math.round(a.z) }, strip: document.querySelector('.alert-log button')?.className ?? '' };
    });
    j.expect(strip.includes(newest.kind), `the strip shows the newest first (${strip}, newest ${newest.kind})`);
    c = await space();
    await j.step('Space again', { c, newest });
    j.expect(Math.abs(c.tx - newest.x) < 12 && Math.abs(c.tz - newest.z) < 20, `Space looks at the newest alert (${c.tx}, ${c.tz} for ${newest.kind} at ${newest.x}, ${newest.z})`);
    await page.click('.alert-log button.done');
    await frames(page, 30);
    c = await cam(page);
    await j.step('click the finished farm in the log', c);
    j.expect(Math.abs(c.tx - farm.x) < 12 && Math.abs(c.tz - farm.z) < 20, `a click on an alert looks at it (${c.tx}, ${c.tz})`);
  },
  async 'production-tab'(j) {
    // SC2's production tab under the top bar: what's being made and the army by kind, up whatever is
    // selected; a click selects the building, a right-click cancels its last order; the head folds it
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    // scaffolding: gold, and three workers queued at the seat
    const seat = await page.evaluate(() => {
      const g = window.game;
      const p = g.players[g.localTeam];
      p.gold = 5000;
      const b = p.buildings.find((x) => x.def.seat && x.built);
      for (let i = 0; i < 3; i++) g.issue({ k: 'queue', b: b.id, kind: 'unit', key: b.def.trains[0] });
      return b.id;
    });
    await frames(page, 20);
    const read = () =>
      page.evaluate(() => {
        const t = document.querySelector('.prod-tab');
        const g = window.game;
        const seat = g.players[g.localTeam].buildings.find((x) => x.def.seat && x.built);
        return {
          shown: !!t && getComputedStyle(t).display !== 'none',
          folded: t?.classList.contains('folded') ?? false,
          rows: [...document.querySelectorAll('.prod-tab .pt-row > i')].map((i) => i.textContent),
          tiles: document.querySelectorAll('.prod-tab .pt-t[data-b]').length,
          queue: seat.queue.length,
          sel: g.selection.map((e) => e.key),
        };
      });
    let s = await read();
    await j.step('three workers queued (scaffolding)', s);
    j.expect(s.shown && s.rows.includes('Making') && s.tiles >= 1, `the tab shows the job (${JSON.stringify(s)})`);
    // a unit selected: the tab stays up
    await page.evaluate(() => { const g = window.game; window.input.setSelection([g.players[g.localTeam].units.find((u) => !u.hidden)]); });
    await frames(page, 10);
    s = await read();
    await j.step('a worker selected', s);
    j.expect(s.shown && s.tiles >= 1, 'the tab stays up with a selection');
    await page.click(`.prod-tab .pt-t[data-b="${seat}"]`);
    await frames(page, 8);
    s = await read();
    await j.step('click the job', s);
    j.expect(s.sel.length === 1 && s.sel[0] === (await page.evaluate((id) => window.game.entities.find((e) => e.id === id).key, seat)), `a click selects its building (${s.sel})`);
    const before = s.queue;
    await page.click(`.prod-tab .pt-t[data-b="${seat}"]`, { button: 'right' });
    await frames(page, 10);
    s = await read();
    await j.step('right-click the job', s);
    j.expect(s.queue === before - 1, `a right-click cancels the last order (${before} to ${s.queue})`);
    await page.click('.prod-tab .pt-head');
    await frames(page, 6);
    s = await read();
    await j.step('fold it', s);
    j.expect(s.folded && s.tiles === 0, 'the head folds the tab to its head');
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('crown.settings.v1') ?? '{}').prodTab);
    j.expect(kept === false, 'folded stays folded (a setting)');
    await page.click('.prod-tab .pt-head');
    await frames(page, 6);
    s = await read();
    j.expect(!s.folded && s.tiles >= 1, 'and opens again');
    await page.keyboard.press('F4');
    await frames(page, 6);
    const f4 = (await read()).folded;
    await page.keyboard.press('F4');
    await frames(page, 6);
    s = await read();
    await j.step('F4 twice', { f4, after: s.folded });
    j.expect(f4 && !s.folded, 'F4 folds and opens it');
  },
  async 'building-queues'(j) {
    // several of our buildings selected: a row each with its whole queue, and a click on an order cancels it
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    // scaffolding: two barracks beside the seat, each with two orders
    const ids = await page.evaluate(() => {
      const g = window.game;
      const p = g.players[g.localTeam];
      p.gold = 5000;
      const seat = p.buildings.find((b) => b.def.seat);
      const bs = [0, 1].map((i) => g.spawnBuilding('barracks', p.team, p.faction, seat.tx - 8 + i * 4, seat.tz + 8, true));
      for (const b of bs) for (let i = 0; i < 2; i++) g.issue({ k: 'queue', b: b.id, kind: 'unit', key: 'melee' });
      for (let i = 0; i < 4; i++) g.step();
      window.input.setSelection(bs);
      return bs.map((b) => b.id);
    });
    await frames(page, 20);
    const read = () =>
      page.evaluate((ids) => {
        const g = window.game;
        return { rows: document.querySelectorAll('.info .q-row').length, items: document.querySelectorAll('.info .q-it').length, queues: ids.map((id) => g.entities.find((e) => e.id === id).queue.length) };
      }, ids);
    let s = await read();
    await j.step('two barracks selected (scaffolding)', s);
    j.expect(s.rows === 2 && s.items === 4, `a row each, every order shown (${JSON.stringify(s)})`);
    await page.click(`.info .q-it[data-b="${ids[1]}"][data-i="1"]`);
    await frames(page, 10);
    s = await read();
    await j.step('click the second barracks\' last order', s);
    j.expect(s.queues[0] === 2 && s.queues[1] === 1, `that order is cancelled, the other building's kept (${s.queues})`);
    await page.click(`.info .q-b[data-b="${ids[0]}"]`);
    await frames(page, 8);
    const sel = await page.evaluate(() => window.game.selection.map((e) => e.id));
    j.expect(sel.length === 1 && sel[0] === ids[0], 'a click on the building selects it alone');
  },
  async 'stand-ground'(j) {
    // Stand Ground reaches every fighter selected, as Stop does, not only the kind the card follows
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    // scaffolding: three soldiers and three archers in the open beside the seat
    const at = await page.evaluate(() => {
      const g = window.game;
      const p = g.players[g.localTeam];
      const seat = p.buildings.find((b) => b.def.seat);
      const x = seat.cx + 12,
        z = seat.cz + 10;
      ['melee', 'melee', 'melee', 'ranged', 'ranged', 'ranged'].forEach((k, i) => g.spawnUnit(k, p.team, p.faction, x + (i % 3) * 1.6, z + Math.floor(i / 3) * 1.6));
      g.rig.jumpTo(x + 1.6, z + 0.8);
      return { x, z };
    });
    await frames(page, 20);
    const r = await page.evaluate(({ x, z }) => {
      const a = window.input.toScreen({ x: x - 1.5, y: 0, z: z - 2.5 }),
        b = window.input.toScreen({ x: x + 4.7, y: 0, z: z + 3.2 }),
        c = window.input.toScreen({ x: x + 1.6, y: 0, z: z + 9 });
      return { x0: a.x, y0: a.y, x1: b.x, y1: b.y, cx: c.x, cy: c.y };
    }, at);
    await page.mouse.move(r.x0, r.y0);
    await page.mouse.down();
    await page.mouse.move((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, { steps: 4 });
    await page.mouse.move(r.x1, r.y1, { steps: 4 });
    await page.mouse.up();
    await frames(page, 12);
    const read = () =>
      page.evaluate(() => {
        const g = window.game;
        return { orders: g.selection.map((u) => `${u.key}:${u.order?.type}`), active: document.querySelector('.info .chip.active') && g.entities.find((e) => e.id === Number(document.querySelector('.info .chip.active').dataset.id))?.key, card: [...document.querySelectorAll('.card .cmd[data-cmd]')].map((b) => b.dataset.cmd) };
      });
    let s = await read();
    await j.step('a mixed selection, box-selected', s);
    j.expect(s.orders.length === 6 && s.card.includes('Stand Ground'), `six selected, Stand Ground on the card (${JSON.stringify(s)})`);
    // Patrol for everyone: P, then a click on the ground south of them
    await page.keyboard.press('p');
    await frames(page, 4);
    await page.mouse.click(r.cx, r.cy);
    await frames(page, 10);
    s = await read();
    await j.step('P and a click: all patrol', s);
    j.expect(s.orders.every((o) => o.endsWith(':patrol')), `every unit patrols (${s.orders})`);
    await page.keyboard.press('h');
    await frames(page, 10);
    s = await read();
    await j.step('H: Stand Ground', s);
    j.expect(s.orders.every((o) => o.endsWith(':standGround')), `every fighter stands its ground, archers too, with ${s.active} on the card (${s.orders})`);
  },
  async 'pause-key'(j) {
    // Pause/Break stops a single-player battle under a banner; the menu over it and closed again keeps it paused; the key again plays on
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    await page.mouse.move(800, 400);
    const read = () => page.evaluate(() => ({ state: window.game.state, time: window.game.time, banner: !!document.querySelector('.pause-banner:not(.hidden)'), text: document.querySelector('.pause-banner')?.textContent ?? '' }));
    await page.keyboard.press('Pause');
    await frames(page, 6);
    const a = await read();
    await page.waitForTimeout(1500);
    const b = await read();
    await j.step('Pause pressed', { a, b });
    j.expect(a.state === 'paused' && a.banner && /Paused/.test(a.text), `the battle pauses under a Paused banner (${JSON.stringify(a)})`);
    j.expect(b.time === a.time, `game time stands still (${a.time} then ${b.time})`);
    await page.keyboard.press('F10');
    await frames(page, 6);
    await page.keyboard.press('Escape');
    await frames(page, 6);
    const c = await read();
    await j.step('the menu opened and closed over it', c);
    j.expect(c.state === 'paused' && c.banner && c.time === a.time, `closing the menu leaves the player's pause (${JSON.stringify(c)})`);
    await page.keyboard.press('Pause');
    await page.waitForTimeout(1500);
    const d = await read();
    await j.step('Pause again', d);
    j.expect(d.state === 'playing' && !d.banner && d.time > a.time, `the battle plays on, the banner gone (${JSON.stringify(d)})`);
    // the in-game list of keys names it
    await page.keyboard.press('F1');
    await frames(page, 6);
    const listed = await page.evaluate(() => /Pause the game/.test(document.querySelector('.modal:not(.hidden)')?.textContent ?? ''));
    await j.step('the field manual', { listed });
    j.expect(listed, 'the field manual lists the pause key');
    await page.keyboard.press('Escape');
    // chat is online only: Enter in a single-player battle says so and opens no box
    await frames(page, 4);
    await page.keyboard.press('Enter');
    await frames(page, 6);
    const chat = await page.evaluate(() => ({ box: !!document.querySelector('.chat-bar:not(.hidden)'), note: [...document.querySelectorAll('.messages .msg')].some((m) => /Chat is for online games/.test(m.textContent ?? '')) }));
    await j.step('Enter in a single-player battle', chat);
    j.expect(!chat.box && chat.note, `no chat box, a note that chat is for online games (${JSON.stringify(chat)})`);
  },
  async 'esc-cancel'(j) {
    // Esc runs the card's [Esc] button: Cancel last order twice, then (nothing left to cancel) it deselects;
    // a construction site's Esc cancels it
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    await page.mouse.move(800, 400);
    // scaffolding: a deep purse and two orders at the seat
    await page.evaluate(() => {
      const g = window.game;
      const p = g.players[g.localTeam];
      p.gold = p.oil = 5000;
      const seat = p.buildings.find((b) => b.def.seat);
      for (let i = 0; i < 2; i++) g.issue({ k: 'queue', b: seat.id, kind: 'unit', key: seat.def.trains[0] });
    });
    await frames(page, 6);
    await page.keyboard.press('h');
    await frames(page, 10);
    const read = () =>
      page.evaluate(() => {
        const g = window.game;
        const seat = g.players[g.localTeam].buildings.find((b) => b.def.seat);
        return { queue: seat.queue.length, selected: g.selection.map((e) => e.key), menu: !document.querySelector('.game-menu')?.closest('.modal')?.classList.contains('hidden'), esc: [...document.querySelectorAll('.card .cmd')].filter((b) => /Esc/.test(b.textContent ?? '')).map((b) => b.dataset.cmd) };
      });
    let s = await read();
    await j.step('the seat selected with two orders (scaffolding)', s);
    j.expect(s.queue === 2 && s.esc.includes('Cancel last order'), `two orders, Cancel last order on [Esc] (${JSON.stringify(s)})`);
    await page.keyboard.press('Escape');
    await frames(page, 8);
    s = await read();
    await j.step('Esc', s);
    j.expect(s.queue === 1 && s.selected.length === 1, `Esc cancels the last order and keeps the selection (${JSON.stringify(s)})`);
    await page.keyboard.press('Escape');
    await frames(page, 8);
    s = await read();
    await j.step('Esc again', s);
    j.expect(s.queue === 0 && s.selected.length === 1, `a second Esc cancels the other (${JSON.stringify(s)})`);
    await page.keyboard.press('Escape');
    await frames(page, 8);
    s = await read();
    await j.step('Esc with nothing to cancel', s);
    j.expect(s.selected.length === 0 && !s.menu, `then Esc deselects, menu still closed (${JSON.stringify(s)})`);
    // scaffolding: a fresh construction site beside the seat, selected
    const site = await page.evaluate(() => {
      const g = window.game;
      const p = g.players[g.localTeam];
      const seat = p.buildings.find((b) => b.def.seat);
      const b = g.spawnBuilding('farm', p.team, p.faction, seat.tx - 6, seat.tz + 8, false);
      window.input.setSelection([b]);
      return b.id;
    });
    await frames(page, 10);
    const siteState = () => page.evaluate((id) => { const b = window.game.entityById(id); return { standing: !!b && !b.dead, built: b?.built, esc: [...document.querySelectorAll('.card .cmd')].filter((x) => /Esc/.test(x.textContent ?? '')).map((x) => x.dataset.cmd) }; }, site);
    let t = await siteState();
    await j.step('a construction site selected (scaffolding)', t);
    j.expect(t.standing && !t.built && t.esc.includes('Cancel construction'), `the site stands, Cancel construction on [Esc] (${JSON.stringify(t)})`);
    await page.keyboard.press('Escape');
    await frames(page, 10);
    t = await siteState();
    await j.step('Esc on the site', t);
    j.expect(!t.standing, `Esc cancels the construction (${JSON.stringify(t)})`);
    await page.keyboard.press('Escape');
    await frames(page, 8);
    const menu = await page.evaluate(() => !document.querySelector('.game-menu')?.closest('.modal')?.classList.contains('hidden'));
    await j.step('Esc with nothing selected', { menu });
    j.expect(menu, 'Esc with nothing selected opens the menu');
  },
  async 'order-cues'(j) {
    // SC2's order feedback: a ring shrinks onto a spot sent to (green a move, red an attack-move), a right-clicked foe
    // blinks red, and the selection's ellipses are drawn in one batch
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    const at = await page.evaluate(() => {
      const g = window.game, p = g.players[g.localTeam], seat = p.buildings.find((b) => b.def.seat);
      const x = seat.cx + 10, z = seat.cz + 6;
      window.__army = ['melee', 'melee', 'ranged'].map((k, i) => g.spawnUnit(k, p.team, p.faction, x + i * 1.6, z));
      window.__foe = g.spawnUnit('melee', 1, 'horn', x + 9, z - 2);
      window.__foe.order = { type: 'hold' };
      window.input.setSelection(window.__army);
      g.rig.jumpTo(x + 4, z);
      return { x, z };
    });
    await frames(page, 12);
    const screen = (x, z) => page.evaluate(([x, z]) => window.input.toScreen({ x, y: window.game.map.heightAt(x, z), z }), [x, z]);
    const cues = () => page.evaluate(() => window.game.view.looks.marks.cues.filter((c) => c.t >= 0).map((c) => c.kind));
    const m = await screen(at.x + 4, at.z + 7);
    await page.mouse.click(m.x, m.y, { button: 'right' });
    const moved = await cues();
    await j.step('right-click on the ground', { moved });
    j.expect(moved.includes(0), `a green ring shrinks onto the spot (${moved})`);
    const life = await page.evaluate(() => new Promise((r) => { const mk = window.game.view.looks.marks, t0 = performance.now(); const f = () => (mk.cues.some((c) => c.t >= 0) ? requestAnimationFrame(f) : r(performance.now() - t0)); requestAnimationFrame(f); }));
    j.expect(life > 250 && life < 900, `it lasts about half a second (${Math.round(life)} ms)`);
    const foe = await page.evaluate(() => window.__foe.pos);
    const f = await screen(foe.x, foe.z);
    await page.mouse.click(f.x, f.y - 8, { button: 'right' });
    await frames(page, 2);
    const blink = await page.evaluate(() => ({ at: window.game.view.looks.blink.e === window.__foe, kind: window.game.view.looks.blink.kind, attacking: window.__army.some((u) => u.order.type === 'attack') }));
    await j.step('right-click on a foe', blink);
    j.expect(blink.at && blink.kind === 'enemy' && blink.attacking, `the foe blinks red and is attacked (${JSON.stringify(blink)})`);
    await page.keyboard.press('a');
    const a = await screen(at.x - 4, at.z + 6);
    await page.mouse.click(a.x, a.y);
    const amove = await cues();
    await j.step('attack-move', { amove });
    j.expect(amove.includes(2), `a red ring marks an attack-move (${amove})`);
  },
  async 'war-table'(j) {
    // the war table: the wheel rolled out past the widest view opens it; unexplored land on it, and on the minimap,
    // reads as unexplored (blank vellum, near black), as on the field; a wheel back in over unknown ground returns to where the camera was, over known ground it
    // descends there; either way, and on Esc, at the zoom the player held before wheeling out (the battle's
    // default, 3x at 1600x900 and 4x at 1920x1080), not at 1x
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    const { w, h } = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    const zoom0 = Math.max(2, Math.min(5, Math.round(Math.min(h / 270, w / 480))));
    await page.mouse.move(w / 2, h / 3);
    await page.waitForTimeout(1200);
    const open = () => page.evaluate(() => !!window.game.hud.warTable?.open);
    // the steps run in the page, 150 ms apart: driven one round trip at a time, a loaded box spaced them over a
    // second apart, so the game took 1x as the zoom the player rested at (CameraRig.restView) and the checks failed
    const wheelOut = () =>
      page.evaluate(
        ([x, y]) =>
          new Promise((done) => {
            let i = 0;
            const step = () => {
              if (window.game.hud.warTable?.open || i++ >= 12) return done();
              document.elementFromPoint(x, y)?.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, clientX: x, clientY: y, bubbles: true, cancelable: true }));
              setTimeout(step, 150);
            };
            step();
          }),
        [w / 2, h / 3],
      );
    const at = await cam(page);
    j.expect(at.scale === zoom0, `the battle opens at its default zoom (${at.scale}, want ${zoom0} at ${w}x${h})`);
    // the minimap: home bright, a block far from home (unexplored) near black, as the field shows it
    for (let i = 0; i < 40 && !(await page.evaluate(() => window.game.view?.terrain.painted >= 1)); i++) await page.waitForTimeout(500);
    await page.waitForTimeout(2500);
    const mini = await page.evaluate(() => {
      const c = document.querySelector('canvas.minimap');
      const g = window.game, seat = g.players[g.localTeam].buildings.find((b) => b.def.seat);
      const lum = (fx, fz) => {
        const n = Math.max(4, Math.round(c.width * 0.08));
        const d = c.getContext('2d').getImageData(Math.round(c.width * fx - n / 2), Math.round(c.height * fz - n / 2), n, n).data;
        let s = 0;
        for (let i = 0; i < d.length; i += 4) s += 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
        return Math.round(s / (d.length / 4));
      };
      const hx = seat.cx / 512, hz = seat.cz / 512, fx = hx < 0.5 ? 0.82 : 0.18, fz = hz < 0.5 ? 0.82 : 0.18;
      return { home: lum(hx, hz + 0.04), far: lum(fx, fz), farExplored: g.fog.isExplored(fx * 512, fz * 512) };
    });
    await j.step('the minimap: home and unexplored ground', mini);
    j.expect(!mini.farExplored && mini.far < 30, `unexplored ground on the minimap is near black (${mini.far})`);
    j.expect(mini.home > mini.far * 2, `home is plain beside it (${mini.home} against ${mini.far})`);
    await wheelOut();
    await frames(page, 6);
    // a block of the sheet far from home is blank vellum: next to no contrast, against the inked land at home
    const sheet = await page.evaluate(() => {
      const c = document.querySelector('canvas.war-table');
      const g = window.game, seat = g.players[g.localTeam].buildings.find((b) => b.def.seat);
      const s = Math.min((c.width - 40) / 256, (c.height - 40) / 256), ox = (c.width - s * 256) / 2, oy = (c.height - s * 256) / 2;
      const spread = (fx, fz) => {
        const d = c.getContext('2d').getImageData(Math.round(ox + s * 256 * fx), Math.round(oy + s * 256 * fz), Math.round(s * 24), Math.round(s * 24)).data;
        let a = 0, b = 0, n = d.length / 4;
        for (let i = 0; i < d.length; i += 4) { const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; a += l; b += l * l; }
        return Math.round(Math.sqrt(Math.max(0, b / n - (a / n) ** 2)) * 10) / 10;
      };
      const fx = seat.cx < 256 ? 0.7 : 0.1, fz = seat.cz < 256 ? 0.7 : 0.1;
      return { blank: spread(fx, fz), home: spread(seat.cx / 512 - 0.05, seat.cz / 512 - 0.05), far: { x: ox + s * 256 * (fx + 0.12), y: oy + s * 256 * (fz + 0.12) }, explored: g.fog.isExplored(256 * 2 * (fx + 0.12), 256 * 2 * (fz + 0.12)) };
    });
    await j.step('zoomed out past the widest view: the war table', { from: at, scale: (await cam(page)).scale, contrast: { blank: sheet.blank, home: sheet.home } });
    j.expect(await open(), 'rolling the wheel out past the widest view opens the war table');
    j.expect(sheet.blank * 3 < sheet.home, `unexplored land is blank vellum: its contrast ${sheet.blank} against ${sheet.home} at home`);
    j.expect(!sheet.explored, 'the block sampled is unexplored');
    await page.mouse.move(sheet.far.x, sheet.far.y);
    await page.mouse.wheel(0, -120);
    await frames(page, 6);
    const back = await cam(page);
    await j.step('wheeled back in over unexplored ground', { back, was: at });
    j.expect(!(await open()), 'the wheel back in closes the table');
    j.expect(Math.abs(back.tx - at.tx) < 2 && Math.abs(back.tz - at.tz) < 2, `the camera returns to where it was (${at.tx},${at.tz} → ${back.tx},${back.tz}), not into the black`);
    j.expect(back.scale === zoom0, `at the zoom it had before the wheel-out (${back.scale}, want ${zoom0}), not 1x`);
    // over known ground: it descends where the cursor points
    const home = await page.evaluate(() => {
      const g = window.game, seat = g.players[g.localTeam].buildings.find((b) => b.def.seat);
      // a little way from the seat toward the middle, where the camera can centre at the widest view
      return { x: seat.cx + Math.sign(256 - seat.cx) * 16, z: seat.cz + Math.sign(256 - seat.cz) * 10 };
    });
    // (scaffolding: the camera looks at the middle of the map first, so a descent home is told apart from a return)
    await page.evaluate(() => window.game.rig.jumpTo(256, 256));
    await frames(page, 4);
    await page.waitForTimeout(1200);
    await wheelOut();
    const p = await page.evaluate(({ x, z }) => {
      const c = document.querySelector('canvas.war-table').getBoundingClientRect();
      const s = Math.min((c.width - 40) / 256, (c.height - 40) / 256), ox = (c.width - s * 256) / 2, oy = (c.height - s * 256) / 2;
      return { x: c.left + ox + (x / 2) * s, y: c.top + oy + (z / 2) * s, explored: window.game.fog.isExplored(x, z) };
    }, home);
    await page.mouse.move(p.x, p.y);
    await page.mouse.wheel(0, -120);
    await frames(page, 6);
    const down = await cam(page);
    // where the camera can centre on that point at this zoom: it stops at the map's edge (and the south edge may run under the bar)
    const fit = await page.evaluate(({ x, z }) => {
      const { w, h } = window.game.renderer.viewSize;
      return { x: Math.min(Math.max(x, w / 2), 512 - w / 2), z0: Math.min(Math.max(z, h / 2), 512 - h / 2), z1: Math.min(Math.max(z, h / 2), 512 - h / 2 + 30) };
    }, home);
    await j.step('wheeled back in over our own ground', { to: home, fit, cam: down });
    j.expect(p.explored && Math.abs(down.tx - fit.x) < 2 && down.tz > fit.z0 - 2 && down.tz < fit.z1 + 2, `over known ground it descends where the cursor points (${home.x},${home.z} → ${down.tx},${down.tz}, as near as the map's edge lets it: ${fit.x},${fit.z0}–${fit.z1})`);
    j.expect(down.scale === zoom0, `the descent lands at the zoom held before the wheel-out (${down.scale}, want ${zoom0})`);
    // Esc folds the table back to the field as it was: the spot and the zoom
    await page.mouse.move(w / 2, h / 3);
    await page.waitForTimeout(1200);
    await wheelOut();
    const out = await cam(page);
    await page.keyboard.press('Escape');
    await frames(page, 6);
    const esc = await cam(page);
    await j.step('wheeled out, then Esc', { out: out.scale, esc });
    j.expect(out.scale === 1 && !(await open()) && esc.scale === zoom0 && Math.abs(esc.tx - down.tx) < 2 && Math.abs(esc.tz - down.tz) < 2, `Esc closes the table back to the view and zoom before the wheel-out (${esc.tx},${esc.tz} at ${esc.scale}, want ${down.tx},${down.tz} at ${zoom0})`);
  },
  async 'hotkeys'(j) {
    // the default keys are the modern standard: A attacks, S stops, H holds, P patrols; the arrows pan and WASD don't;
    // the card and the field manual show the live keys; Settings' WASD preset moves the camera to WASD (F, X, T), and back
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    const preset = async (v) => {
      await page.keyboard.press('F10');
      await page.click('[data-a=settings]');
      await page.waitForSelector('.shell-modal.settings', { state: 'visible' });
      const was = await page.getAttribute('.shell-modal.settings [data-seg=preset] button[aria-pressed=true]', 'data-v');
      if (v) await page.click(`.shell-modal.settings [data-seg=preset] button[data-v=${v}]`);
      const note = await page.textContent('.shell-modal.settings .preset-note');
      await page.click('.shell-modal.settings .close');
      await page.waitForSelector('.shell-modal.settings', { state: 'detached', timeout: 5_000 }).catch(() => {});
      await page.keyboard.press('Escape').catch(() => {});
      await frames(page, 4);
      return { was, note };
    };
    const first = await preset();
    await page.evaluate(() => {
      const g = window.game, p = g.players[g.localTeam], seat = p.buildings.find((b) => b.def.seat);
      window.__army = [0, 1, 2].map((i) => g.spawnUnit('melee', p.team, p.faction, seat.cx + 8 + i * 1.5, seat.cz + 8));
      window.input.setSelection(window.__army);
      g.rig.jumpTo(seat.cx + 8, seat.cz + 6);
    });
    await frames(page, 6);
    const keys = () => page.$$eval('button.cmd[data-cmd]', (bs) => Object.fromEntries(bs.map((b) => [b.dataset.cmd, b.querySelector('kbd')?.textContent ?? ''])));
    const card = await keys();
    await j.step('the default keys', { ...first, card });
    j.expect(first.was === 'standard' && /A attacks, S stops, H holds/.test(first.note ?? ''), `Settings opens on Standard and says what it means (${first.was}: ${first.note})`);
    j.expect(card.Attack === 'A' && card.Stop === 'S' && card['Stand Ground'] === 'H' && card.Patrol === 'P', `the card shows A, S, H and P (${JSON.stringify(card)})`);
    await page.keyboard.press('a');
    const mode = await page.evaluate(() => window.input.mode?.kind);
    await page.keyboard.press('Escape');
    await page.keyboard.press('h');
    await frames(page, 2);
    const held = await page.evaluate(() => window.__army.every((u) => u.order.type === 'standGround'));
    // a right-click sends them off, and S stops them
    const to = await page.evaluate(() => { const u = window.__army[0]; return window.input.toScreen({ x: u.pos.x + 10, y: 0, z: u.pos.z }); });
    await page.mouse.click(to.x, to.y, { button: 'right' });
    await frames(page, 2);
    const moving = await page.evaluate(() => window.__army.every((u) => u.order.type === 'move'));
    await page.keyboard.press('s');
    await frames(page, 2);
    const stopped = moving && (await page.evaluate(() => window.__army.every((u) => u.order.type === 'idle')));
    await j.step('A, H and S pressed', { mode, held, moving, stopped });
    j.expect(mode === 'attack', `A takes an attack order (${mode})`);
    j.expect(held, 'H holds them');
    j.expect(stopped, 'S stops them');
    // the camera: W held does nothing, the up arrow pans
    const hold = async (key) => {
      const c0 = await cam(page);
      await page.keyboard.down(key);
      await page.waitForTimeout(400);
      await page.keyboard.up(key);
      return c0.tz - (await cam(page)).tz;
    };
    const w = await hold('w'), up = await hold('ArrowUp');
    await j.step('W and the up arrow held', { w, up });
    j.expect(Math.abs(w) < 0.5, `W doesn't pan (${w})`);
    j.expect(up > 2, `the up arrow pans (${up})`);
    await page.keyboard.press('F1');
    await page.waitForSelector('.modal.help:not(.hidden)', { state: 'visible' });
    const manual = await page.textContent('.modal.help');
    await page.keyboard.press('Escape');
    j.expect(/M \/ S \/ A \/ P \/ H/.test(manual) && /Arrows, screen edge/.test(manual) && !/WASD/.test(manual), 'the field manual lists the standard keys');
    // the WASD preset: the camera on WASD, the orders on F, X and T
    const wasd = await preset('wasd');
    await page.evaluate(() => window.input.setSelection([]));
    const w2 = await hold('w');
    await page.evaluate(() => window.input.setSelection(window.__army));
    await frames(page, 4);
    const card2 = await keys();
    await j.step('the WASD preset', { note: wasd.note, card: card2, w: w2 });
    j.expect(/F attacks/.test(wasd.note ?? '') && card2.Attack === 'F' && card2.Stop === 'X' && card2['Stand Ground'] === 'T', `F, X and T on the card (${JSON.stringify(card2)})`);
    j.expect(w2 > 2, `W pans (${w2})`);
    await preset('standard');
    await frames(page, 4);
    const card3 = await keys();
    await j.step('Standard again', { card: card3 });
    j.expect(card3.Attack === 'A' && card3.Stop === 'S', `back to A and S (${JSON.stringify(card3)})`);
  },
  async 'field-bars'(j) {
    // the field's bars: a crowd's selection marked by thin bars, not a box each; the setting's four choices;
    // and the cast and "not here" cursors
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    const crowd = await page.evaluate(() => {
      const g = window.game;
      const p = g.players[g.localTeam];
      const seat = p.buildings.find((b) => b.def.seat);
      const us = [];
      for (let i = 0; i < 30; i++) us.push(g.spawnUnit('melee', p.team, p.faction, seat.cx + 10 + (i % 6) * 1.4, seat.cz + 8 + Math.floor(i / 6) * 1.4));
      us[0].hp = us[0].maxHp * 0.4;
      window.input.setSelection(us);
      g.rig.jumpTo(seat.cx + 14, seat.cz + 11);
      return us.length;
    });
    await frames(page, 12);
    const marks = await page.evaluate(() => {
      const g = window.game;
      // (the marks' batch: render/SelectMarks.ts)
      return { compact: g.view.looks.compact, marks: g.view.looks.marks.batch.n, mode: JSON.parse(localStorage.getItem('crown.settings.v1') ?? '{}').healthBars ?? 'damaged' };
    });
    await j.step('thirty selected (scaffolding)', { crowd, ...marks });
    j.expect(marks.compact && marks.marks >= 30, `a crowd is marked by thin bars and one batch of ellipses (${marks.marks} marks)`);
    j.expect(marks.mode === 'damaged', `the default shows the selected and the wounded (${marks.mode})`);
    // the overlay draws something over the selection: sample its pixels over the crowd
    const inked = await page.evaluate(() => {
      const c = document.querySelector('canvas.overlay');
      const ctx = c.getContext('2d');
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
      return n;
    });
    j.expect(inked > 30 * 20, `the bars are drawn on the overlay (${inked} px)`);
    await page.keyboard.press('F10');
    await page.click('[data-a=settings]');
    await page.waitForSelector('.shell-modal.settings', { state: 'visible' });
    const opts = await page.evaluate(() => [...document.querySelectorAll('.shell-modal.settings [data-seg="healthBars"] button')].map((b) => b.textContent));
    await j.step('settings: health bars', { opts });
    j.expect(opts.length === 4, `four choices (${opts})`);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await frames(page, 6);
    // cursors: a spell's sigil while choosing its target; "not here" over a site that won't take a building
    const curs = await page.evaluate(() => {
      const i = window.input;
      i.setMode({ kind: 'cast', spell: 'heal' });
      i.update();
      const cast = document.querySelector('canvas.cur-cast') !== null;
      i.setMode(null);
      return { cast };
    });
    await page.evaluate(() => {
      const g = window.game;
      const p = g.players[g.localTeam];
      const w = p.units.find((u) => u.isWorker && !u.hidden);
      window.input.setSelection([w]);
      window.input.setMode({ kind: 'build', key: 'farm' });
    });
    // over the seat itself: no room
    const s = await page.evaluate(() => { const g = window.game; const seat = g.players[g.localTeam].buildings.find((b) => b.def.seat); return window.input.toScreen({ x: seat.cx, y: 0, z: seat.cz }); });
    await page.mouse.move(s.x, s.y);
    await frames(page, 6);
    curs.no = await page.evaluate(() => document.querySelector('canvas.cur-no') !== null);
    await j.step('cursors', curs);
    j.expect(curs.cast, 'choosing a spell\'s target shows the cast cursor');
    j.expect(curs.no, 'a site that won\'t take the building shows "not here"');
    await page.keyboard.press('Escape');
  },
  async 'menu-dialogs'(j) {
    // the menu's Field Manual, About and Settings on a 1280×720 screen: each fits and closes; Quit asks first
    const { page } = j;
    await page.setViewportSize({ width: 1280, height: 720 });
    await JOURNEYS['start-battle'](j);
    const fits = (sel) => page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1; });
    await page.keyboard.press('F10');
    await page.click('[data-a=help]');
    await page.waitForSelector('.modal.help:not(.hidden) .close', { state: 'visible' });
    await j.step('field manual at 1280×720');
    j.expect(await fits('.modal.help .panel'), 'the field manual fits the screen');
    j.expect(await fits('.modal.help .close'), 'its Close button is on screen');
    const scrolls = await page.$eval('.modal.help .cols', (e) => e.scrollHeight > e.clientHeight && getComputedStyle(e).overflowY === 'auto');
    j.expect(scrolls, 'what does not fit scrolls inside the columns');
    await page.click('.modal.help .close');
    j.expect(await page.$eval('.modal.help', (e) => e.classList.contains('hidden')), 'Close closes it');
    await page.click('[data-a=about]');
    await page.waitForTimeout(1500);
    await j.step('about from the menu');
    j.expect(await fits('.about .close'), "About's Done button is on screen");
    await page.keyboard.press('Escape');
    await frames(page, 4);
    await page.click('[data-a=settings]');
    await page.waitForSelector('.shell-modal.settings', { state: 'visible' });
    await j.step('settings from the menu');
    j.expect(await fits('.shell-modal.settings .panel'), 'settings fits the screen');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.shell-modal.settings', { state: 'detached', timeout: 5_000 });
    await page.click('[data-a=quit]');
    await page.waitForSelector('.modal.confirm', { state: 'visible' });
    const c = await page.evaluate(() => ({ title: document.querySelector('.modal.confirm h2')?.textContent, body: document.querySelector('.modal.confirm .confirm-body')?.textContent, focus: document.activeElement?.textContent }));
    await j.step('quit asks first', c);
    j.expect(/\?$/.test(c.title ?? '') && !!c.body, 'the confirmation asks a short question, with the cost below it');
    j.expect(c.focus === 'Cancel', 'focus starts on Cancel');
    j.expect(await fits('.modal.confirm .panel'), 'the confirmation fits the screen');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.modal.confirm', { state: 'detached', timeout: 5_000 });
  },
  async 'menu-toggles'(j) {
    // F10 → Game Speed, Music and Voices each change and say so; then Settings from the battle rebinds
    // the menu key, the Menu button relabels, and the new key opens the menu
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    await page.keyboard.press('F10');
    await page.waitForSelector('[data-a=speed]', { state: 'visible' });
    const read = () => page.evaluate(() => ({ speed: window.game.speed, sp: document.querySelector('[data-a=speed] .sp')?.textContent, mu: document.querySelector('[data-a=music] .mu')?.textContent, vo: document.querySelector('[data-a=voice] .vo')?.textContent, voice: window.game.voice }));
    const s0 = await read();
    await page.click('[data-a=speed]');
    await page.click('[data-a=music]');
    await page.click('[data-a=voice]');
    const s1 = await read();
    await j.step('speed, music and voices toggled', { before: s0, after: s1 });
    j.expect(s1.speed !== s0.speed && s1.sp !== s0.sp, `Game Speed steps on (${s0.sp} → ${s1.sp})`);
    j.expect(s0.mu === 'On' && s1.mu === 'Off', `Music turns off (${s0.mu} → ${s1.mu})`);
    j.expect(s0.vo === 'On' && s1.vo === 'Off' && s1.voice === false, `Voices turn off (${s0.vo} → ${s1.vo})`);
    await page.click('[data-a=music]');
    await page.click('[data-a=voice]');
    const s2 = await read();
    j.expect(s2.mu === 'On' && s2.vo === 'On' && s2.voice === true, 'and back on');
    // the menu key rebound from inside the battle
    await page.click('[data-a=settings]');
    await page.waitForSelector('.shell-modal.settings', { state: 'visible' });
    await page.click('.key-list button.key[data-id=menu]');
    await page.waitForSelector('.key-capture', { state: 'visible' });
    await page.keyboard.press('KeyJ');
    await page.waitForSelector('.key-capture', { state: 'detached' });
    await j.step('menu key rebound to J in the battle', { key: (await page.textContent('.key-list button.key[data-id=menu]'))?.trim() });
    await page.click('.shell-modal.settings .close');
    await page.waitForSelector('.shell-modal.settings', { state: 'detached' });
    await page.click('[data-a=resume]');
    await frames(page, 4);
    const label = (await page.textContent('.menu-btn small'))?.trim();
    j.expect(label === 'J', `the Menu button shows the new key (${label})`);
    await page.keyboard.press('KeyJ');
    await page.waitForSelector('[data-a=resume]', { state: 'visible', timeout: 5_000 });
    await j.step('J opens the menu');
    await page.keyboard.press('KeyJ');
    await frames(page, 4);
    j.expect(!(await page.isVisible('[data-a=resume]')), 'and J closes it again');
  },
  async 'settings-panel'(j) {
    // title → Settings: interface size (Auto by default) resizes the chrome, a key rebinds and resets, a checkbox ticks
    const { page } = j;
    await JOURNEYS.title(j);
    await page.click('.fe-more [data-m=settings]');
    await page.waitForSelector('.shell-modal.settings', { state: 'visible' });
    const auto = await page.getAttribute('[data-seg=uiScale] button[data-v="0"]', 'aria-pressed');
    j.expect(auto === 'true', 'interface size starts on Auto');
    await page.click('[data-seg=uiScale] button[data-v="1.25"]');
    const scale = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ui-scale').trim());
    await j.step('interface size 125%', { scale });
    j.expect(scale === '1.25', `125% sets the chrome's scale (${scale})`);
    await page.click('[data-seg=uiScale] button[data-v="0"]');
    const key = '.key-list button.key[data-id=army]';
    const before = (await page.textContent(key))?.trim();
    await page.click(key);
    await page.waitForSelector('.key-capture', { state: 'visible' });
    await page.keyboard.press('KeyJ');
    await page.waitForSelector('.key-capture', { state: 'detached' });
    const after = (await page.textContent(key))?.trim();
    await j.step('select army rebound', { before, after, note: await page.textContent('.key-note') });
    j.expect(after === 'J' && after !== before, `a key rebinds (${before} → ${after})`);
    await page.click('.key-reset');
    j.expect((await page.textContent(key))?.trim() === before, 'Reset keys puts it back');
    const cb = 'input[data-k=colourBlind]';
    await page.click(cb);
    const on = await page.isChecked(cb);
    await j.step('colour-blind ticked', { on, note: await page.isVisible('.cb-note') });
    j.expect(on && (await page.isVisible('.cb-note')), 'the checkbox ticks and says when it applies');
    await page.click(cb);
    await page.click('.shell-modal.settings .close');
    await page.waitForSelector('.shell-modal.settings', { state: 'detached' });
  },
  async 'end-screen'(j) {
    // surrender after a minute: the end screen, every graph tab by click and by arrow key, then Play Again
    const { page } = j;
    await JOURNEYS['start-battle'](j);
    await page.evaluate(() => { const g = window.game; for (let i = 0, n = Math.round(65 / g.constructor.STEP); i < n; i++) g.step(); });
    await j.step('battle fast-forwarded past one minute (scaffolding)');
    await page.keyboard.press('F10');
    await page.click('[data-a=surrender]');
    await page.click('.modal.confirm .yes');
    await page.waitForSelector('.modal.end [data-a=again]', { state: 'visible', timeout: 30_000 });
    const tabs = await page.$$eval('.end-tabs [role=tab]', (t) => t.map((x) => x.dataset.tab));
    await j.step('end screen', { tabs, title: await page.textContent('.modal.end h1') });
    j.expect(tabs.length >= 2 && tabs[0] === 'tally', 'the end screen opens on the tally with graph tabs beside it');
    const hero = await page.evaluate(() => ({
      raised: document.querySelector('.modal.end .end-ban.raised figcaption')?.textContent,
      fallen: document.querySelector('.modal.end .end-ban.fallen figcaption')?.textContent,
      drawn: [...document.querySelectorAll('.modal.end .end-ban img')].every((i) => i.complete && i.naturalWidth > 0),
      moments: [...document.querySelectorAll('.modal.end .end-moments li')].map((l) => l.textContent),
    }));
    hero.orders = await page.evaluate(() => [...document.querySelectorAll('.modal.end .end-tally tr')].find((r) => /Orders a minute/.test(r.textContent))?.textContent ?? null);
    await j.step('banners and key moments', hero);
    j.expect(!!hero.orders, `the tally counts orders a minute from the command log (${hero.orders})`);
    j.expect(hero.raised && hero.fallen && hero.drawn, `the winner's banner is raised and the fallen's lowered (${hero.raised}, ${hero.fallen})`);
    j.expect(hero.moments.length >= 1 && /held by/.test(hero.moments.at(-1) ?? ''), `the key moments end with who holds the field (${hero.moments.at(-1)})`);
    const heights = new Set([Math.round(await page.$eval('.modal.end .panel', (e) => e.getBoundingClientRect().height))]);
    for (const t of tabs.slice(1)) {
      await page.click(`.end-tabs [data-tab=${t}]`);
      const s = await page.evaluate((t) => ({ sel: document.querySelector(`.end-tabs [data-tab=${t}]`)?.getAttribute('aria-selected'), canvas: getComputedStyle(document.querySelector('.modal.end .end-graph')).visibility === 'visible' && !!document.querySelector('.modal.end canvas')?.offsetParent, h: Math.round(document.querySelector('.modal.end .panel').getBoundingClientRect().height) }), t);
      j.expect(s.sel === 'true' && s.canvas, `the ${t} tab shows its graph`);
      heights.add(s.h);
    }
    j.expect(heights.size === 1, `the panel keeps one height across the tabs (${[...heights]})`);
    await j.step('last tab');
    await page.keyboard.press('ArrowLeft');
    const stepped = await page.$eval('.end-tabs [aria-selected=true]', (e) => e.dataset.tab);
    await j.step('an arrow key steps the tabs', { stepped });
    j.expect(stepped === tabs.at(-2), `Left steps back a tab (${stepped})`);
    await page.click('.modal.end [data-a=again]');
    await page.waitForFunction(() => window.game && window.game.state === 'playing' && window.game.time > 0.5 && !document.querySelector('.modal.end'), null, { timeout: 90_000 });
    await j.step('play again: a fresh battle');
  },
  async replays(j) {
    await JOURNEYS['start-battle'](j);
    // scaffolding: a replay is kept only once a battle has run a minute. Fast-forward with the real
    // fixed step (game.step counts frames as play does; game.simulate does not, and isn't recorded).
    await j.page.evaluate(() => {
      const g = window.game;
      for (let i = 0, n = Math.round(65 / g.constructor.STEP); i < n; i++) g.step();
    });
    await j.step('battle fast-forwarded past one minute (scaffolding)');
    await j.page.keyboard.press('F10');
    await j.page.click('[data-a=quit]');
    await j.page.click('.modal.confirm .yes');
    await titleReady(j.page);
    await j.page.click('.fe-more [data-m=replays]');
    await j.page.waitForSelector('.ar-row', { timeout: 15_000 });
    const rows = await j.page.$$eval('.ar-row .ar-what', (r) => r.map((x) => x.textContent?.trim()));
    await j.step('replay list', { rows });
    j.expect(rows.length >= 1, 'the battle just left is listed');
    await j.page.click('.ar-row [data-a=watch]');
    await j.page.waitForFunction(() => location.search.includes('replay=') && window.game && window.game.time > 0.5, null, { timeout: 60_000 });
    await j.step('replay playing', { url: await j.page.evaluate(() => location.search) });
  },
};

async function drive(d, name, flags) {
  const { dir, url } = runDir(d);
  const journey = JOURNEYS[name];
  if (!journey) die(`unknown journey "${name}"; one of: ${Object.keys(JOURNEYS).join(', ')}`);
  // the mobile journeys run on a device (--device, default the iPhone upright); each device keeps its own proof
  const device = name.startsWith('mobile-') ? (flags.includes('--device') ? flags[flags.indexOf('--device') + 1] : 'iphone') : null;
  if (device && !DEVICES[device]) die(`unknown device "${device}"; one of: ${Object.keys(DEVICES).join(', ')}`);
  if (flags.includes('--engine')) engine = flags[flags.indexOf('--engine') + 1];
  if (!['chromium', 'firefox', 'webkit'].includes(engine)) die(`unknown engine "${engine}"; one of: chromium, firefox, webkit`);
  const size = flags.includes('--size') ? flags[flags.indexOf('--size') + 1].split('x').map(Number) : undefined;
  if (size && !(size[0] > 0 && size[1] > 0)) die('--size is WxH, e.g. 1920x1080');
  const tag = [device, engine !== 'chromium' && engine, size && size.join('x')].filter(Boolean).join('@');
  const out = join(dir, 'artifacts', tag ? `${name}@${tag}` : name);
  mkdirSync(out, { recursive: true });
  const gpu = flags.includes('--gpu');
  const { browser, page, errors, loads } = await browserPage(gpu, device, size);
  const log = { journey: name, url, started: new Date().toISOString(), steps: [], failures: [] };
  let n = 0;
  const shot = async (label) => {
    const file = join(out, `${String(++n).padStart(2, '0')}-${label.replace(/[^a-z0-9]+/gi, '-')}.png`);
    await page.screenshot({ path: file });
    return file;
  };
  const j = {
    page,
    url,
    device,
    gpu,
    shot,
    /** This journey's artifacts folder (a second page's screenshots go here too). */
    dir: out,
    async step(label, state = {}) {
      log.steps.push({ label, state, pageLoads: loads(), at: page.url(), screenshot: await shot(label) });
    },
    expect(ok, what) {
      if (!ok) log.failures.push(what);
    },
  };
  try {
    await journey(j);
  } catch (e) {
    log.failures.push(`threw: ${e.message.split('\n')[0]}`);
    await shot('failure').catch(() => {});
  }
  if (loads() > 1) log.failures.push(`${loads()} page loads: the game must swap screens in place`);
  if (errors.length) log.failures.push(`page errors: ${errors.join(' | ')}`);
  log.finished = new Date().toISOString();
  writeFileSync(join(out, 'journey.json'), JSON.stringify(log, null, 2));
  await browser.close();
  console.log(`${log.failures.length ? 'FAIL' : 'ok'} ${name}: ${log.steps.length} steps, ${loads()} page load(s) · ${out}`);
  for (const f of log.failures) console.log(`FAIL ${f}`);
  process.exit(log.failures.length ? 1 : 0);
}

function stop(d) {
  const { dir, pid } = runDir(d);
  if (alive(pid)) {
    try {
      process.kill(-pid, 'SIGTERM'); // vite was started detached, so it leads its own process group
    } catch {
      process.kill(pid, 'SIGTERM');
    }
  }
  console.log(`ok stop pid ${pid}; artifacts kept in ${join(dir, 'artifacts')}`);
}

if (cmd === 'launch') await launch(arg);
else if (cmd === 'doctor') await doctor(arg);
else if (cmd === 'drive') await drive(arg, rest[0], rest.slice(1));
else if (cmd === 'stop') stop(arg);
else die('usage: crown-verify.mjs launch [run-id] | doctor <run-dir> | drive <run-dir> <journey> [--gpu] | stop <run-dir>');
