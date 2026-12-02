#!/usr/bin/env node
/**
 * What a movement-speed change does, in a minute: the footman's walk (one screen at zoom 3, and hall to hall on
 * the Vale) and a few small fights on the same open ground and seed, so a before/after shows whether any role
 * flips (docs/TEMPO.md). Every fight is stepped with `game.step()` with the AIs removed; times are game seconds.
 *
 *   node tools/speed-fights.mjs [--url http://localhost:5206]
 *
 * Run it against a dev server of each side (main's and yours) and compare the lines.
 */
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';

const args = process.argv.slice(2);
const url = args.includes('--url') ? args[args.indexOf('--url') + 1] : (process.env.CROWN_URL ?? 'http://localhost:5206');
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const browser = await chromium.launch({ ...(existsSync(exe) ? { executablePath: exe } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
page.on('pageerror', (e) => console.error(e.message));

/** A fresh Vale on seed 7 with every unit and AI cleared, stopped so the page steps it. */
async function fresh(f, e) {
  await page.goto(`${url}/?play=1&f=${f}&e=${e}&d=easy&map=vale&seed=7`);
  await page.waitForFunction(() => window.game?.state === 'playing', null, { timeout: 120000 });
}

async function walk() {
  await fresh('crown', 'horn');
  return page.evaluate(() => {
    const g = window.game;
    g.stop();
    const [a, e] = g.players.map((pl) => pl.buildings.find((b) => b.def.seat));
    const f = g.spawnUnit('melee', 0, 'crown', a.cx + 6, a.cz + 6);
    const to = { x: e.cx - 6, z: e.cz - 6 };
    g.issueMove([f], to.x, to.z, 'move');
    let steps = 0;
    while (steps < 60 * 600 && (f.moving || Math.hypot(f.pos.x - to.x, f.pos.z - to.z) > 4)) {
      g.step();
      steps++;
    }
    const tiles = 40; // the view at zoom 3 and 1080p: 80 world units
    return { what: 'footman walk', speed: +f.def.speed.toFixed(3), screen: +(tiles / f.def.speed).toFixed(1), hallToHall: +(steps / 60).toFixed(1) };
  });
}

// the same open ground on seed 7, away from both bases
const SPOT = { x: 446, z: 166 };

async function fight(f, e, A, B, n, gap, mode) {
  await fresh(f, e);
  return page.evaluate(
    ({ f, e, A, B, n, gap, mode, SPOT }) => {
      const g = window.game;
      g.stop();
      g.ais = [];
      for (const u of g.entities) if (u.def?.speed !== undefined && !u.dead) u.damage(1e6, null);
      for (let i = 0; i < 5; i++) g.step();
      const { x: cx, z: cz } = SPOT;
      const sa = [],
        sb = [];
      for (let i = 0; i < n; i++) {
        sa.push(g.spawnUnit(A, 0, f, cx + (i % 5) * 2 - 4, cz - gap - Math.floor(i / 5) * 2));
        sb.push(g.spawnUnit(B, 1, e, cx + (i % 5) * 2 - 4, cz + gap + Math.floor(i / 5) * 2));
      }
      for (let i = 0; i < 2; i++) g.step();
      if (mode === 'charge') {
        g.issue({ k: 'move', u: sa.map((u) => u.id), x: cx, z: cz + gap, m: 'attackMove' });
        g.issue({ k: 'order', u: sb.map((u) => u.id), o: { type: 'standGround' } });
      } else {
        // B runs straight away, A gives chase
        g.issue({ k: 'move', u: sb.map((u) => u.id), x: cx, z: cz + gap + 60, m: 'move' });
        g.issue({ k: 'order', u: sa.map((u) => u.id), o: { type: 'attack', target: sb[0].id } });
      }
      let t = 0;
      while (t < 90 && sa.some((u) => !u.dead) && sb.some((u) => !u.dead)) {
        g.step();
        t += 1 / 60;
      }
      const hp = (s) => Math.round(s.reduce((a, u) => a + (u.dead ? 0 : u.hp), 0));
      return { what: `${n} ${f} ${A} ${mode} ${n} ${e} ${B}`, t: +t.toFixed(1), left: [sa.filter((u) => !u.dead).length, sb.filter((u) => !u.dead).length], hp: [hp(sa), hp(sb)] };
    },
    { f, e, A, B, n, gap, mode, SPOT },
  );
}

console.log(JSON.stringify(await walk()));
for (const args of [
  ['crown', 'horn', 'melee', 'ranged', 10, 8, 'charge'],
  ['horn', 'crown', 'melee', 'ranged', 10, 8, 'charge'],
  ['crown', 'crown', 'melee', 'ranged', 10, 8, 'charge'],
  ['crown', 'horn', 'cavalry', 'ranged', 6, 6, 'chase'],
  ['crown', 'horn', 'melee', 'ranged', 6, 6, 'chase'],
])
  console.log(JSON.stringify(await fight(...args)));
await browser.close();
