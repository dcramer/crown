#!/usr/bin/env node
/**
 * Every people's Ultimate (and the big spells beside it) in a staged fight: two armies already at it on open ground,
 * the Ultimate fired through its own rule, then eight frames of what follows. The game is paused and stepped by hand
 * and Math.random seeded, so two builds stage the same fight (the view's own randomness still differs run to run).
 *
 *   node tools/audit/ultimate-plate.mjs <out dir> [--url http://localhost:5441] [--night] [--scale 3] [--only starfell,hand]
 *
 * Writes `<id>-<scale>x-<day|night>-f<n>.png` (1920×1080, world only). tools/audit/ult-sheet.py pairs two runs.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { serveDist, browserPath } from '../smoke/serve.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const night = args.includes('--night');
if (night) args.splice(args.indexOf('--night'), 1);
const url = opt('--url', null);
const scale = Number(opt('--scale', '3'));
const only = opt('--only', null)?.split(',');
const out = args[0];
mkdirSync(out, { recursive: true });
const served = url ? null : await serveDist();
const base = served ? served.url : url;

/** Seconds after the trigger at which each frame is taken. */
const ULTS = {
  starfell: [0.4, 1.6, 2.15, 2.4, 2.7, 3.2, 3.9, 7],
  hand: [0.4, 2, 4, 4.9, 5.1, 5.4, 6, 8],
  tusker: [0.3, 0.8, 1.3, 1.8, 2.3, 2.8, 3.3, 4],
  wonder: [0.05, 0.2, 0.4, 0.7, 1.1, 1.6, 2.4, 4],
  breach: [0.1, 0.5, 1.5, 2.95, 3.05, 3.2, 3.5, 4.5],
  colossus: [2.7, 2.9, 3.1, 3.3, 3.5, 3.8, 4.2, 4.8],
  callstorm: [0.05, 0.2, 0.4, 0.7, 1.1, 1.6, 2.4, 4],
  last: [0.05, 0.2, 0.5, 1, 2, 4, 7, 9.5],
  doublepay: [0.05, 0.2, 0.5, 1, 2, 4, 7, 12],
  callin: [0.2, 0.6, 1, 1.5, 2, 3, 4, 6],
};
/** The two peoples: the Ultimate's own (side 0, whose rules check its player's people), and its foe. */
const PEOPLE = { starfell: ['wild', 'crown'], hand: ['rime', 'well'], tusker: ['horn', 'crown'], wonder: ['crown', 'horn'], breach: ['crown', 'horn'], colossus: ['well', 'crown'], callstorm: ['well', 'rime'], last: ['coin', 'wild'], doublepay: ['coin', 'wild'], callin: ['coin', 'wild'] };
const ids = only ?? Object.keys(ULTS);

const browser = await chromium.launch({ executablePath: browserPath(), args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

async function plate(id) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && console.error(`[console] ${m.text()}`));
  await page.routeWebSocket(/./, () => {});
  const [me, foe] = PEOPLE[id];
  await page.goto(`${base}/?play=1&f=${me}&e=${foe}&d=normal&spectate=1&map=vale&seed=4242`);
  await page.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 50 });
  await page.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
  await page.evaluate(() => window.game.terrain.paintAll());
  const err = await page.evaluate(
    ([id, zoom, night, me, foe]) => {
      const g = window.game;
      g.revealMap(true);
      g.setPaused(true);
      g.ais.length = 0;
      g.rig.setZoom(zoom);
      if (night) {
        g.time = 360 + 45 + 60;
        g.weather.tick(0);
      }
      let s = 12345;
      Math.random = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
      const C = { x: 258, z: 220 };
      const TILE = 2;
      // the fight: a line of each side's soldiers and archers, a few paces apart, already engaged
      const army = (team, f, x0, n, dir) => {
        const out = [];
        for (let i = 0; i < n; i++) {
          const key = i % 3 === 2 ? 'ranged' : 'melee';
          const u = g.spawnUnit(key, team, f, x0 + dir * (Math.floor(i / 5) * 1.6 + (key === 'ranged' ? 2 : 0)), C.z - 4 + (i % 5) * 1.9, dir > 0 ? Math.PI / 2 : -Math.PI / 2);
          out.push(u);
        }
        return out;
      };
      const fight = (dx = 0, n = 12) => {
        const a = army(0, me, C.x - 1.5 + dx, n, -1),
          b = army(1, foe, C.x + 1.5 + dx, n, 1);
        for (const u of a) u.command({ type: 'attackMove', x: C.x + 8, z: u.pos.z });
        for (const u of b) u.command({ type: 'attackMove', x: C.x - 8, z: u.pos.z });
        return [a, b];
      };
      const from = (u) => {
        const v = u.pos.clone();
        v.y += 1;
        return v;
      };
      let trigger = () => {};
      let look = { x: C.x, z: C.z };
      if (id === 'starfell') {
        fight(0, 14);
        const pr = g.spawnUnit('priestess', 0, 'wild', C.x - 6, C.z, Math.PI / 2);
        pr.mana = 999;
        trigger = () => g.combat.cast(pr, 'starfell', from(pr), null, pr.pos.x, pr.pos.z);
      } else if (id === 'hand') {
        const spire = g.spawnBuilding('tower', 0, 'rime', Math.floor(C.x / TILE) - 1, Math.floor((C.z - 14) / TILE), true);
        const lz = spire.cz + spire.size * TILE * 0.5 + 3 * TILE;
        C.z = lz;
        look = { x: C.x, z: lz - 4 };
        fight(0, 10);
        g.rime.favour[0] = 100;
        trigger = () => {
          const e = g.rime.callHand(0, spire);
          if (e) throw new Error(e);
        };
      } else if (id === 'tusker') {
        fight(0, 10);
        const t = g.spawnUnit('tusker', 0, 'horn', C.x - 1, C.z, Math.PI / 2);
        t.command({ type: 'attackMove', x: C.x + 10, z: C.z });
      } else if (id === 'wonder') {
        const b = g.spawnBuilding('wonder', 0, 'crown', Math.floor(C.x / TILE) - 2, Math.floor((C.z - 10) / TILE), false);
        b.progress = 0.99;
        b.hp = b.maxHp * 0.9;
        for (let i = 0; i < 4; i++) g.spawnUnit('worker', 0, 'crown', b.cx - 3 + i * 2, b.cz + 5.5, Math.PI);
        fight(0, 10);
        look = { x: C.x, z: C.z - 5 };
        trigger = () => b.finish();
      } else if (id === 'breach') {
        const b = g.spawnBuilding('barracks', 1, 'horn', Math.floor((C.x + 8) / TILE), Math.floor((C.z - 2) / TILE), true);
        fight(-4, 10);
        // at the wall, inside the charge's reach
        const k = g.spawnUnit('lionknight', 0, 'crown', b.cx - (b.size * TILE) / 2 - 1, b.cz + 1, Math.PI / 2);
        k.mana = 999;
        trigger = () => g.combat.cast(k, 'breach', from(k), null, b.cx, b.cz);
      } else if (id === 'colossus') {
        fight(0, 12);
        g.spawnUnit('colossus', 0, 'well', C.x - 1, C.z, Math.PI / 2).command({ type: 'attackMove', x: C.x + 10, z: C.z });
      } else if (id === 'callstorm') {
        fight(0, 10);
        const a = g.spawnUnit('councillor', 0, 'well', C.x - 6, C.z, Math.PI / 2);
        a.mana = 999;
        trigger = () => g.combat.cast(a, 'callstorm', from(a), null, a.pos.x, a.pos.z);
      } else if (id === 'last' || id === 'doublepay') {
        fight(0, 12);
        const n = g.spawnUnit('captain', 0, 'coin', C.x - 3, C.z, Math.PI / 2);
        n.mana = 999;
        // (the rule's own path: Combat.cast doesn't route Nell's skills, see the r8 ultimates README)
        trigger = () => {
          if (!g.companies.cast(n, id, null, n.pos.x, n.pos.z)) throw new Error('cast refused');
          g.fx.spellCast(id, from(n), from(n));
        };
      } else if (id === 'callin') {
        // the Powder Battery's barrage: the Siege Contract's call-in, the one that lands in a fight
        fight(0, 12);
        const co = g.companies.company;
        g.spawnBuilding('hall', 0, 'coin', Math.floor((C.x - 30) / TILE), Math.floor(C.z / TILE), true);
        co.contract[0] = 'siege';
        co.renown[0] = 999;
        trigger = () => {
          const e = co.callIn(0, C.x + 3, C.z);
          if (e) throw new Error(e);
        };
      }
      g.rig.jumpTo(look.x, look.z);
      // the armies close and the fight starts before the moment
      g.simulate(1.2);
      try {
        trigger();
      } catch (e) {
        return `${id}: ${e.message}`;
      }
      if (id === 'callin') g.simulate(9.6);
      return null;
    },
    [id, scale, night, me, foe],
  );
  if (err) console.error(err);
  let t = 0;
  let n = 0;
  for (const at of ULTS[id]) {
    await page.evaluate(async (dt) => {
      window.game.simulate(dt);
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    }, at - t);
    t = at;
    const path = `${out}/${id}-${scale}x-${night ? 'night' : 'day'}-f${n++}.png`;
    await page.screenshot({ path });
  }
  await page.close();
}

for (const id of ids) await plate(id);
console.log(`${out}: ${ids.length} ultimates at ${scale}x ${night ? 'night' : 'day'}`);
await browser.close();
served?.server.close();
