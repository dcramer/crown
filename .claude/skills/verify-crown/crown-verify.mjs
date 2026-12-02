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
      const id = await page.evaluate(() => { const g = window.game; const u = g.players[0].units.find((u) => u.key === 'worker' && !u.dead && !u.hidden && u.model.root.visible); g.rig.jumpTo(u.pos.x, u.pos.z); return u.id; });
      await page.waitForTimeout(350);
      // where a click picks the unit: its body, not its feet
      const p = await page.evaluate((id) => { const g = window.game, u = g.byId.get(id); return g.hud.input.toScreen(u.pos.clone().setY(u.pos.y + u.model.height * 0.45)); }, id);
      await page.mouse.click(p.x, p.y);
      await page.waitForTimeout(200);
      j.expect(await page.evaluate(() => window.game.selection.some((e) => e.key === 'worker')), 'a click on a Tender selects it');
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
