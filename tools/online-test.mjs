#!/usr/bin/env node
/**
 * A networked match between headless Chromium pages, over real WebRTC through the dev server's
 * signaling API (in memory). Each page's side is played by the scripted player (`&bot=1`,
 * src/core/ScriptBot.ts) through the command layer, exactly as a person's clicks are. Both machines
 * report their state hash every second of game time; the host compares them as it would in any match,
 * and this script compares every hash the two pages have in common at the end. At the start the host
 * pings the map, and only the host, its allies and observers may show it.
 *
 *   node tools/online-test.mjs [--minutes 5] [--players 2] [--ai normal,hard] [--teams 1,2,1,2] [--observers 1] [--drop] [--shots dir]
 *                              [--engines chromium,firefox] [--url http://localhost:5206] [--net bc]
 *
 * `--ai` adds computer seats after the players (one per difficulty listed, `hard:coin` to set its people); `--teams` puts slot i on team n
 * (0: on its own). Every machine runs the computer seats in lockstep.
 *
 * `--engines` gives the pages browser engines in turn (the first named hosts), so a Chrome player and a
 * Firefox player share a match over real WebRTC.
 *
 * `--drop` closes the last guest a minute in and checks the others wait, then drop it and play on; with
 * `--observers`, it closes an observer instead and checks the players never wait at all.
 * Needs a dev server (`npx vite --port 5206 --strictPort`) or `vite preview` (same API).
 */
import { chromium, firefox, webkit } from 'playwright-core';

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = args.indexOf(name);
  return i < 0 ? dflt : args[i + 1] ?? true;
};
const base = flag('--url', process.env.CROWN_URL ?? 'http://localhost:5206');
const minutes = Number(flag('--minutes', '5'));
const players = Number(flag('--players', '2'));
const drop = args.includes('--drop');
const ais = flag('--ai', '').split(',').filter(Boolean);
const teams = flag('--teams', '').split(',').filter(Boolean).map(Number);
// people who join to watch after the seats are set (the host closes the open seats first)
const observers = Number(flag('--observers', 0));
const shots = flag('--shots', '');
const net = flag('--net', '') === 'bc' ? '&net=bc' : '';
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const room = 'T' + Math.random().toString(36).slice(2, 8).toUpperCase();
const frames = Math.round(minutes * 3600);
const log = (...a) => console.log(`[${new Date().toISOString().slice(11, 19)}]`, ...a);

const engines = flag('--engines', 'chromium').split(',');
const { existsSync } = await import('node:fs');
const browsers = {};
const browserFor = async (engine) =>
  (browsers[engine] ??=
    engine === 'chromium'
      ? await chromium.launch({ ...(existsSync(exe) ? { executablePath: exe } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
      : await { firefox, webkit }[engine].launch());
// one context per player, so each has its own sessionStorage peer id; BroadcastChannel needs one context
const shared = net ? await (await browserFor(engines[0])).newContext({ viewport: { width: 640, height: 400 } }) : null;
const pages = [];
for (let i = 0; i < players; i++) {
  const engine = engines[i % engines.length];
  const ctx = shared ?? (await (await browserFor(engine)).newContext({ viewport: { width: 640, height: 400 } }));
  const p = await ctx.newPage();
  const name = `${i ? `guest${i}` : 'host'}${engines.length > 1 ? ` (${engine})` : ''}`;
  p.on('pageerror', (e) => log(name, 'pageerror', e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' || m.text().startsWith('[net]')) log(name, m.text());
  });
  await p.goto(`${base}/?room=${room}${net}&bot=1`);
  // the first page must be hosting before the next arrives
  await p.waitForFunction(() => document.querySelector('.fe.room .fe-seat.me'), null, { timeout: 30000 });
  // a fresh room opens one seat (the Vale's two): the host opens one for each player to come
  if (!i) await p.evaluate((n) => { for (let k = 1; k < n; k++) window.net.setSlot(k, { kind: 'open' }); }, players);
  pages.push(p);
}
const host = pages[0];
await host.waitForFunction((n) => window.net?.slots.filter((s) => s.kind === 'human').length === n, players, { timeout: 30000 });
// computer seats after the people, then teams
await host.evaluate(
  ({ ais, teams, players }) => {
    ais.forEach((spec, k) => {
      const [d, faction] = spec.split(':');
      window.net.setSlot(players + k, { kind: 'ai', ai: d, ...(faction ? { faction } : {}) });
    });
    teams.forEach((t, i) => window.net.setSlot(i, { alliance: t ? 100 + t : i }));
  },
  { ais, teams, players },
);
await host.waitForFunction(() => window.net.readiness?.() === true || document.querySelector('.fe.room .start:not([disabled])'), null, { timeout: 30000 });
if (observers) {
  // a room the map fills: close the open seats, so whoever joins now watches
  await host.evaluate(() => window.net.slots.forEach((sl, i) => sl.kind === 'open' && window.net.setSlot(i, { kind: 'closed' })));
  for (let k = 0; k < observers; k++) {
    const ctx = await (await browserFor(engines[(players + k) % engines.length])).newContext({ viewport: { width: 640, height: 400 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => log(`observer${k}`, 'pageerror', e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' || m.text().startsWith('[net]')) log(`observer${k}`, m.text());
    });
    await p.goto(`${base}/?room=${room}${net}`);
    pages.push(p);
  }
  await host.waitForFunction((n) => window.net.observers.length === n, observers, { timeout: 30000 });
  log(`${observers} observer(s) watching`);
}
log(`room ${room}: ${players} players${ais.length ? ` and ${ais.length} AI` : ''} seated${teams.length ? `, teams ${teams.join(',')}` : ''}, starting`);
const t0 = Date.now();
await host.locator('.fe.room .start').click();
for (const p of pages) await p.waitForFunction(() => window.game?.lockstep, null, { timeout: 60000 });
for (const p of pages) await p.evaluate(() => (window.game.rig.edgeScroll = false));

const state = (p) =>
  p.evaluate(() => ({
    f: game.frameNo,
    team: game.localTeam,
    state: game.state,
    desync: net.view.desync,
    waiting: net.view.waiting,
    units: game.entities.filter((e) => e.kind === 'unit' && !e.dead && e.team === game.localTeam).length,
    gold: Math.round(game.players[game.localTeam].gold),
  }));

let dropped = false;
let failed = '';

// a ping from the host travels the lockstep stream: the host, its allies and the observers show it, its foes never do
const pinger = await host.evaluate(() => {
  input.ping(128, 128);
  return game.localTeam;
});
await new Promise((r) => setTimeout(r, 1500));
const pinged = await Promise.all(pages.map((p) => p.evaluate((t) => ({ team: game.localTeam, shown: input.pings.shown, want: game.opts.spectate || game.allied(game.localTeam, t) ? 1 : 0 }), pinger)));
if (pinged.some((x) => x.shown !== x.want)) failed = `ping from side ${pinger} shown wrong: ${JSON.stringify(pinged)}`;
else log(`ping from side ${pinger}: shown on ${pinged.filter((x) => x.shown).length} of ${pinged.length} machines, as it should be`);
while (!failed) {
  await new Promise((r) => setTimeout(r, 5000));
  const live = dropped ? pages.slice(0, -1) : pages;
  const s = await Promise.all(live.map(state));
  log(s.map((x) => `team ${x.team}: frame ${x.f} ${x.state} units ${x.units} gold ${x.gold}${x.waiting ? ` waiting ${x.waiting.who}` : ''}`).join(' | '));
  if (s.some((x) => x.desync)) {
    failed = `desync ${JSON.stringify(s.find((x) => x.desync).desync)}`;
    break;
  }
  if (drop && !dropped && s[0].f > 3600 && observers) {
    // an observer leaving must never hold the players up
    log('closing an observer');
    await pages.at(-1).close();
    dropped = true;
    const f0 = await host.evaluate(() => game.frameNo);
    await new Promise((r) => setTimeout(r, 8000));
    const [f1, waiting] = await host.evaluate(() => [game.frameNo, net.view.waiting]);
    if (waiting || f1 - f0 < 240) {
      failed = `players stalled after an observer left (${f1 - f0} frames in 8 s, waiting ${JSON.stringify(waiting)})`;
      break;
    }
    log(`players played on: ${f1 - f0} frames in 8 s after the observer left`);
  } else if (drop && !dropped && s[0].f > 3600) {
    log('closing the last guest');
    await pages.at(-1).close();
    dropped = true;
    const w = await host.waitForFunction(() => net.view.waiting, null, { timeout: 15000 }).then(() => true, () => false);
    if (!w) {
      failed = 'host never waited for the closed guest';
      break;
    }
    log('host is waiting; the drop comes after a minute');
  }
  if (s.every((x) => x.f >= frames) || s.some((x) => x.state !== 'playing')) break;
  if (Date.now() - t0 > (minutes * 60 + 300) * 1000) {
    failed = 'too slow: the match did not reach its length in time';
    break;
  }
}

// every hash the pages share, compared
const live = dropped ? pages.slice(0, -1) : pages;
const end = Math.min(...(await Promise.all(live.map(state))).map((x) => x.f));
let compared = 0;
for (let f = 60; f <= end && !failed; f += 60) {
  const hs = await Promise.all(live.map((p) => p.evaluate((f) => net.hashAt(f), f)));
  if (hs.some((h) => h === undefined)) continue;
  compared++;
  if (new Set(hs).size !== 1) failed = `hash mismatch at frame ${f}: ${hs.join(' ')}`;
}
if (shots) {
  const { mkdirSync } = await import('node:fs');
  mkdirSync(shots, { recursive: true });
  for (const [i, p] of live.entries()) {
    // each side's own base, as its player sees it
    await p.evaluate(() => {
      const h = game.players[game.localTeam].buildings[0];
      if (h) game.rig.jumpTo(h.cx, h.cz + 4);
    });
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${shots}/side${i}.png` });
  }
}
for (const b of Object.values(browsers)) await b.close();
log(failed ? `FAIL ${failed}` : `PASS ${players} players${engines.length > 1 ? ` (${engines.join(', ')})` : ''}, ${(end / 3600).toFixed(1)} min of game time in ${Math.round((Date.now() - t0) / 1000)} s, ${compared} hashes compared, no desync`);
process.exit(failed ? 1 : 0);
