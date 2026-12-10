#!/usr/bin/env node
/**
 * A networked match between headless Chromium pages, over real WebRTC through the dev server's
 * signaling API (in memory). Each page's side is played by the scripted player (`&bot=1`,
 * src/core/ScriptBot.ts) through the command layer, exactly as a person's clicks are. Both machines
 * report their state hash every second of game time; the host compares them as it would in any match,
 * and this script compares every hash the two pages have in common at the end. At the start the host
 * pings the map, and only the host, its allies and observers may show it.
 *
 *   node tools/online-test.mjs [--minutes 5] [--players 2] [--ai normal,hard] [--teams 1,2,1,2] [--mode 4v4] [--map tithe]
 *                              [--observers 1] [--delay 60] [--purse low|high] [--drop] [--shots dir] [--size 1600x900] [--engines chromium,firefox]
 *                              [--url http://localhost:5206] [--net bc]
 *
 * `--ai` adds computer seats after the players (one per difficulty listed, `hard:coin` to set its people); `--teams` puts slot i on team n
 * (a custom split). Every machine runs the computer seats in lockstep. The room's mode (src/world/modes.ts) is `--mode`, else custom
 * teams with `--teams`, 1 v 1 for two seats and free for all for more; `--map` picks one the mode plays. Every guest says it's ready.
 *
 * `--observers N` joins N watchers once the seats are set; `--delay S` sets the room's watch delay (seconds), and checks the watchers
 * run that far behind the players.
 *
 * `--purse` sets the room's opening purse; every machine must start the match with it.
 *
 * Every run also checks chat: the host's line, typed with the real keys, shows on every machine as text, its
 * `/t ` line only on its allies' (never a foe's or a watcher's), and the pause key online only says no. With
 * `--delay`, the watchers hear the lines only once their view reaches the frame they were said at.
 *
 * `--engines` gives the pages browser engines in turn (the first named hosts), so a Chrome player and a
 * Firefox player share a match over real WebRTC.
 *
 * `--drop` closes the last guest a minute in and checks the others wait, then drop it and play on; with
 * `--observers`, it closes an observer instead and checks the players never wait at all.
 * `--rejoin` reloads the first guest a minute in, as a refresh would, and checks it comes back to its own side: the host holds
 * the match while it re-runs the battle so far, then the hashes agree. `--late N` has N watchers join the match a minute in;
 * they re-run it too and play on in step (behind the watch delay, with `--delay`).
 *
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
const rejoin = args.includes('--rejoin');
const late = Number(flag('--late', 0));
const ais = flag('--ai', '').split(',').filter(Boolean);
const teams = flag('--teams', '').split(',').filter(Boolean).map(Number);
// people who join to watch after the seats are set (the host closes the open seats first)
const observers = Number(flag('--observers', 0));
const delay = Number(flag('--delay', 0));
const purse = flag('--purse', '');
// the players' window (`--size 1600x900`; small by default, so many fit on one test machine)
const [vw, vh] = flag('--size', '640x400').split('x').map(Number);
const viewport = { width: vw, height: vh };
const seats = players + ais.length;
const mode = flag('--mode', teams.length ? 'teams' : seats === 2 ? '1v1' : 'ffa');
const mapId = flag('--map', '');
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
const shared = net ? await (await browserFor(engines[0])).newContext({ viewport }) : null;
const pages = [];
for (let i = 0; i < players; i++) {
  const engine = engines[i % engines.length];
  const ctx = shared ?? (await (await browserFor(engine)).newContext({ viewport }));
  const p = await ctx.newPage();
  const name = `${i ? `guest${i}` : 'host'}${engines.length > 1 ? ` (${engine})` : ''}`;
  p.on('pageerror', (e) => log(name, 'pageerror', e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' || m.text().startsWith('[net]')) log(name, m.text());
  });
  await p.goto(`${base}/?room=${room}${net}&bot=1`);
  // the first page must be hosting before the next arrives
  await p.waitForFunction(() => document.querySelector('.fe.room .fe-seat.me'), null, { timeout: 30000 });
  // a fresh room is a 1 v 1: the host sets the mode and seats, and opens one for each player to come
  if (!i) {
    await p.evaluate(({ mode, n, map, delay, purse }) => window.net.setSettings({ mode, n, delay, ...(map ? { map } : {}), ...(purse ? { purse } : {}) }), { mode, n: seats, map: mapId, delay, purse });
    const set = await p.evaluate(() => window.net.settings);
    if (set.mode !== mode || set.n !== seats || (mapId && set.map !== mapId) || (purse && set.purse !== purse)) throw new Error(`the room would not take ${mode} with ${seats} seats${mapId ? ` on ${mapId}` : ''}: ${JSON.stringify(set)}`);
    await p.evaluate((n) => { for (let k = 1; k < n; k++) window.net.setSlot(k, { kind: 'open' }); }, players);
  }
  pages.push(p);
}
const host = pages[0];
await host.waitForFunction((n) => window.net?.slots.filter((s) => s.kind === 'human').length === n, players, { timeout: 30000 });
// every guest says it's ready (the host starts only then)
for (const p of pages.slice(1)) await p.evaluate(() => window.net.ready(true));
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
    // (a watcher draws every side: a small window keeps sixteen of them from starving the players on one test machine)
    const ctx = await (await browserFor(engines[(players + k) % engines.length])).newContext({ viewport: { width: 400, height: 250 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => log(`observer${k}`, 'pageerror', e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' || m.text().startsWith('[net]')) log(`observer${k}`, m.text());
    });
    await p.goto(`${base}/?room=${room}${net}`, { waitUntil: 'commit', timeout: 120000 });
    pages.push(p);
  }
  await host.waitForFunction((n) => window.net.observers.length === n, observers, { timeout: 180000 });
  log(`${observers} observer(s) watching`);
}
log(`room ${room}: ${players} players${ais.length ? ` and ${ais.length} AI` : ''} seated${teams.length ? `, teams ${teams.join(',')}` : ''}, starting`);
const t0 = Date.now();
await host.locator('.fe.room .start').click();
for (const p of pages) await p.waitForFunction(() => window.game?.lockstep, null, { timeout: 60000 });
for (const p of pages) await p.evaluate(() => (window.game.rig.edgeScroll = false));
if (purse) {
  const got = await Promise.all(pages.map((p) => p.evaluate(() => window.game.opts.purse ?? 'default')));
  if (got.some((x) => x !== purse)) throw new Error(`the room's purse is ${purse}, the machines started with ${got}`);
  log(`purse: every machine started on ${purse}`);
}
// the host's load: what it sends (bytes and messages over every link), how long its update takes, and how much
// waits unsent in its busiest data channel (a link that can't keep up shows here first)
await host.evaluate(() => {
  const n = window.net, t = n.t, send = t.send.bind(t), upd = n.update.bind(n);
  const m = (window.__meter = { bytes: 0, msgs: 0, ms: 0, max: 0, updates: 0, send: 0, buffered: 0, t0: performance.now() });
  const open = () => [...(t.links?.values() ?? [])].filter((l) => l.ch?.readyState === 'open');
  t.send = (d, to) => {
    const k = to ? 1 : open().length;
    m.bytes += JSON.stringify(d).length * k;
    m.msgs += k;
    const a = performance.now();
    send(d, to);
    m.send += performance.now() - a;
  };
  n.update = (dt) => {
    const a = performance.now();
    upd(dt);
    const e = performance.now() - a;
    m.ms += e;
    m.max = Math.max(m.max, e);
    m.updates++;
    for (const l of open()) m.buffered = Math.max(m.buffered, l.ch.bufferedAmount);
  };
});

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
// machines that came in after the start: a guest back from a reload, watchers who joined late
let rejoined = false;
const lates = [];
const watchPage = (p, name) => {
  p.on('pageerror', (e) => log(name, 'pageerror', e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' || m.text().startsWith('[net]')) log(name, m.text());
  });
};
/** Once the match is a minute old: reload a guest, and bring in the late watchers; each must re-run the battle and play on in step. */
async function comeBack() {
  rejoined = true;
  const guest = pages[1];
  const before = rejoin ? await guest.evaluate(() => ({ team: game.localTeam, f: game.frameNo })) : null;
  const t = Date.now();
  if (rejoin) {
    log(`reloading guest1 at frame ${before.f}`);
    await guest.reload({ waitUntil: 'commit' });
  }
  for (let k = 0; k < late; k++) {
    const ctx = await (await browserFor(engines[k % engines.length])).newContext({ viewport: { width: 400, height: 250 } });
    const p = await ctx.newPage();
    watchPage(p, `late${k}`);
    await p.goto(`${base}/?room=${room}${net}`, { waitUntil: 'commit', timeout: 120000 });
    lates.push(p);
  }
  // the host holds for the returning player, saying who it waits for, until it's back
  let held = null;
  for (let k = 0; rejoin && k < 720; k++) {
    held ??= await host.evaluate(() => net.view.waiting?.who.find((w) => /catching up/.test(w)) ?? null);
    if (await guest.evaluate(() => !!window.game?.lockstep && !window.net.resuming).catch(() => false)) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  for (const p of [...(rejoin ? [guest] : []), ...lates]) await p.waitForFunction(() => window.game?.lockstep && !window.net.resuming, null, { timeout: 180000, polling: 500 });
  const back = rejoin ? await guest.evaluate(() => ({ team: game.localTeam, f: game.frameNo, watching: !!game.opts.spectate })) : null;
  if (rejoin && (back.team !== before.team || back.watching)) return `the reloaded guest came back as ${JSON.stringify(back)}, it played side ${before.team}`;
  if (rejoin && !held) return 'the host never held the match for the returning guest';
  for (const p of [...(rejoin ? [guest] : []), ...lates]) await p.evaluate(() => (window.game.rig.edgeScroll = false));
  log(`${rejoin ? `guest1 back on side ${back.team} at frame ${back.f} (the host showed "${held}")` : ''}${rejoin && late ? '; ' : ''}${late ? `${late} late watcher(s) in` : ''}, ${Math.round((Date.now() - t) / 1000)} s after the reload`);
  // a few seconds of play, then the newest hash every machine holds must agree
  await new Promise((r) => setTimeout(r, 8000));
  const all = [...pages, ...lates];
  const fs = await Promise.all(all.map((p) => p.evaluate(() => game.frameNo)));
  const f = Math.floor(Math.min(...fs) / 60) * 60;
  const hs = await Promise.all(all.map((p) => p.evaluate((f) => net.hashAt(f), f)));
  if (hs.some((h) => h === undefined) || new Set(hs).size !== 1) return `after the rejoin, hashes at frame ${f}: ${hs.join(' ')}`;
  log(`after the rejoin every machine agrees at frame ${f}`);
  return '';
}

// a ping from the host travels the lockstep stream: the host, its allies and the observers show it, its foes never do
// every machine counts the pings it shows (a ping fades in a few seconds, so count rather than look)
for (const p of pages)
  await p.evaluate(() => {
    const ps = input.pings, add = ps.add.bind(ps);
    window.__pinged = 0;
    ps.add = (t, x, z) => {
      const n = ps.shown;
      add(t, x, z);
      if (ps.shown > n) window.__pinged++;
    };
  });
const pinger = await host.evaluate(() => {
  input.ping(128, 128);
  return game.localTeam;
});
// (a slow machine, a watcher still building its world, takes a moment to reach the ping's frame)
let pinged = [];
const pingF = (await host.evaluate(() => game.frameNo)) + 120;
for (let k = 0; k < 90; k++) {
  await new Promise((r) => setTimeout(r, 1000));
  pinged = await Promise.all(pages.map((p) => p.evaluate((t) => ({ team: game.localTeam, f: game.frameNo, shown: window.__pinged, want: game.opts.spectate || game.allied(game.localTeam, t) ? 1 : 0 }), pinger)));
  if (pinged.every((x) => x.f > pingF)) break;
}
// judged where the ping's frame has been played: a watcher that slow is behind, not wrong (its hashes are still compared)
const reached = pinged.filter((x) => x.f > pingF);
if (reached.some((x) => x.shown !== x.want)) failed = `ping from side ${pinger} shown wrong: ${JSON.stringify(pinged)}`;
else log(`ping from side ${pinger}: shown on ${reached.filter((x) => x.shown).length} of ${reached.length} machines that reached it, as it should be${reached.length < pinged.length ? ` (${pinged.length - reached.length} still behind)` : ''}`);
// chat: the host types a line with the real keys (Enter, the text, Enter); every machine shows it as text, with
// the host's name, and no machine's sim sees it (the hashes are compared below as ever). Then a `/t ` line, which
// only the host's allies (and never its foes or the watchers) show, and a guest's line, relayed by the host.
// And the pause key, which online only says no. With a watch delay, the watchers hear nothing yet: every line
// they're given is checked at the end to have come once their view reached the frame it was said at.
// every machine logs each line it shows, with the frame its view was at (a line fades in eight seconds)
for (const p of pages)
  await p.evaluate(() => {
    const on = net.onChat;
    window.__chat = [];
    net.onChat = (l) => {
      window.__chat.push({ text: l.text, team: l.team, f: game.frameNo });
      on(l);
    };
  });
const delayed = (h) => h.watcher && delay > 0;
let saidAt = 0;
if (!failed) {
  const said = 'Hold the <b>ford</b> & wait';
  saidAt = await host.evaluate(() => game.frameNo);
  const lines = (p) => p.evaluate(() => [...document.querySelectorAll('.messages .chat-line')].map((l) => ({ text: l.textContent, bold: l.querySelectorAll('b').length, team: l.classList.contains('team') })));
  await host.keyboard.press('Enter');
  const opened = await host.evaluate(() => !document.querySelector('.chat-bar')?.classList.contains('hidden') && document.activeElement?.classList.contains('chat-in'));
  await host.keyboard.type(said);
  if (shots) {
    const { mkdirSync } = await import('node:fs');
    mkdirSync(shots, { recursive: true });
    await host.screenshot({ path: `${shots}/chat-box.png` });
  }
  await host.keyboard.press('Enter');
  await host.keyboard.press('Enter');
  await host.keyboard.type('/t only for my allies');
  await host.keyboard.press('Enter');
  // a guest's line goes by the host, which relays it
  const guest = pages[1];
  await guest.keyboard.press('Enter');
  await guest.keyboard.type('a guest speaks');
  await guest.keyboard.press('Enter');
  await new Promise((r) => setTimeout(r, 1500));
  if (shots) await pages[1].screenshot({ path: `${shots}/chat-lines.png` });
  // shown as text: the markup typed is in the words, and the only bold is the speaker's name
  const asText = (await lines(guest)).some((l) => l.text.endsWith(said) && l.bold === 1);
  // judged where each machine's view has passed the lines (a watcher catching up shows them when it gets there)
  const lastF = (await host.evaluate(() => game.frameNo)) + 60;
  let heard = [];
  for (let k = 0; k < 60; k++) {
    heard = await Promise.all(pages.map((p) => p.evaluate((t) => ({ team: game.localTeam, f: game.frameNo, watcher: !!game.opts.spectate, ally: game.allied(game.localTeam, t), lines: window.__chat }), pinger)));
    if (heard.every((h) => delayed(h) || h.f > lastF)) break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  const bad = heard.filter((h) => {
    if (delayed(h)) return h.lines.length !== 0;
    const all = h.lines.filter((l) => !l.team);
    const team = h.lines.filter((l) => l.team);
    const wantTeam = h.ally && !h.watcher ? 1 : 0;
    return all.length !== 2 || !all.some((l) => l.text === said) || !all.some((l) => l.text === 'a guest speaks') || team.length !== wantTeam;
  });
  if (!opened) failed = 'Enter did not open the chat box on the host';
  else if (!asText) failed = `a chat line was not shown as text: ${JSON.stringify(await lines(guest))}`;
  else if (bad.length) failed = `chat shown wrong: ${JSON.stringify(heard)}`;
  else log(`chat: the host's line and a guest's shown as text on all ${heard.length} machines; its allies' line on ${heard.filter((h) => h.lines.some((l) => l.team)).length}, never a foe's or a watcher's${heard.some(delayed) ? `; the delayed watchers none yet` : ''}`);
  if (!failed) {
    await host.keyboard.press('Pause');
    await new Promise((r) => setTimeout(r, 300));
    const p = await host.evaluate(() => ({ state: game.state, note: [...document.querySelectorAll('.messages .msg')].some((m) => /cannot be paused/.test(m.textContent)), banner: !!document.querySelector('.pause-banner:not(.hidden)') }));
    if (p.state !== 'playing' || !p.note || p.banner) failed = `the pause key online: ${JSON.stringify(p)}`;
    else log('pause key online: the match plays on, with a notice');
  }
}
while (!failed) {
  await new Promise((r) => setTimeout(r, 5000));
  const live = [...(dropped ? pages.slice(0, -1) : pages), ...lates];
  const s = await Promise.all(live.map(state));
  log(s.map((x) => `team ${x.team}: frame ${x.f} ${x.state} units ${x.units} gold ${x.gold}${x.waiting ? ` waiting ${x.waiting.who}` : ''}`).join(' | '));
  if (s.some((x) => x.desync)) {
    failed = `desync ${JSON.stringify(s.find((x) => x.desync).desync)}`;
    break;
  }
  if (delay && observers && !dropped) {
    // the watchers run the delay behind (and no further than a few seconds past it, unless their machine is slow)
    const want = await host.evaluate(() => net.delayFrames);
    const lag = s[0].f - s[players].f;
    log(`watcher ${lag} frames behind (delay ${want})`);
    if (s[0].f > want + 600 && lag < want * 0.95) {
      failed = `a watcher is only ${lag} frames behind, the delay is ${want}`;
      break;
    }
  }
  if ((rejoin || late) && !rejoined && s[0].f > 3600) {
    failed = await comeBack();
    if (failed) break;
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

// a delayed watcher heard the lines at last, and only once its view had reached the frame they were said at
if (!failed && delay > 0 && observers) {
  for (const p of (dropped ? pages.slice(0, -1) : pages).slice(players)) {
    const w = await p.evaluate(() => ({ f: game.frameNo, chat: window.__chat }));
    if (w.f <= saidAt) continue;
    if (w.chat.length !== 2 || w.chat.some((l) => l.team || l.f < saidAt)) failed = `a watcher heard chat wrong (said at frame ${saidAt}): ${JSON.stringify(w)}`;
  }
  if (!failed) log(`chat said at frame ${saidAt} reached the watchers at frames ${(await Promise.all(pages.slice(players, dropped ? -1 : undefined).map((p) => p.evaluate(() => window.__chat.map((l) => l.f))))).flat().join(', ')}, the delay behind`);
}
// every hash the pages share, compared
const live = [...(dropped ? pages.slice(0, -1) : pages), ...lates];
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
const meter = await host.evaluate(() => {
  const m = window.__meter, s = (performance.now() - m.t0) / 1000;
  return { kbps: +(m.bytes / 1024 / s).toFixed(1), msgs: Math.round(m.msgs / s), mean: +(m.ms / m.updates).toFixed(2), max: +m.max.toFixed(1), send: +((m.send / s) * 100 / 1000).toFixed(2), buffered: m.buffered, links: [...net.t.links?.values() ?? []].length };
});
// (the update holds the host's own sim steps; sending is the part each link adds)
log(`host: ${meter.links} links, sends ${meter.kbps} KB/s in ${meter.msgs} messages/s, ${meter.send}% of its time sending; update ${meter.mean} ms mean, ${meter.max} ms max; at most ${meter.buffered} bytes waiting in a channel`);
for (const b of Object.values(browsers)) await b.close();
log(failed ? `FAIL ${failed}` : `PASS ${players} players${engines.length > 1 ? ` (${engines.join(', ')})` : ''}, ${(end / 3600).toFixed(1)} min of game time in ${Math.round((Date.now() - t0) / 1000)} s, ${compared} hashes compared, no desync`);
process.exit(failed ? 1 : 0);
