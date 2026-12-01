#!/usr/bin/env node
/**
 * Drive the real Crown game in headless Chromium and keep the proof.
 *
 *   node .claude/skills/verify-crown/crown-verify.mjs launch [run-id]   # start a dev server for this run
 *   node .claude/skills/verify-crown/crown-verify.mjs doctor  <run-dir>  # is it worth driving?
 *   node .claude/skills/verify-crown/crown-verify.mjs drive   <run-dir> <journey> [--gpu]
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

async function browserPage(gpu) {
  const { chromium } = await import('playwright-core');
  const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
  if (!existsSync(exe)) die(`no Chromium at ${exe} (set CHROME)`);
  const flags = gpu ? ['--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] : ['--use-angle=swiftshader'];
  const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', ...flags, '--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errors = [];
  let loads = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('load', () => loads++);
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

/** A journey is a list of named steps; each records what was done and what state followed. */
const JOURNEYS = {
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
    await j.page.click('.go.start');
    await j.page.waitForFunction(() => location.search.includes('room='), null, { timeout: 30_000 });
    await j.step('room opened', { url: await j.page.evaluate(() => location.search) });
    await j.page.goBack();
    await titleReady(j.page);
    await j.step('Back leaves the room for the title', { url: await j.page.evaluate(() => location.pathname + location.search) });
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
  const out = join(dir, 'artifacts', name);
  mkdirSync(out, { recursive: true });
  const { browser, page, errors, loads } = await browserPage(flags.includes('--gpu'));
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
    shot,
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
