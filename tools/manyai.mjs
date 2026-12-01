#!/usr/bin/env node
/**
 * Many-sided AI runs in headless Chromium: every side an AI, on a map for many players, without drawing. For each
 * game it prints who fell when, and per side: buildings, workers, soldiers, gold mined, kills, how many workers
 * and soldiers stood idle, and how many movers were stuck (a move or attack-move order that went nowhere in 20 s).
 * It also prints the sim's mean and worst step time. Exits non-zero on a page error.
 *
 *   node tools/manyai.mjs --map hearth [--games 2] [--max 30] [--seed0 300] [--d normal] [--teams 0,0,1,1,...]
 *                         [--url http://localhost:5206]
 *
 * Peoples rotate by seat and by seed, so a few games put every people on every seat. `--teams` gives the
 * alliances in seat order; absent, every side stands alone. `--mirror` gives every team the same peoples on twin
 * seats (seat i and seat i + sides/teams), so a team's wins measure the map, not the peoples. Needs a dev server
 * (it imports the sources).
 */
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';

const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const base = flag('--url', 'http://localhost:5206').replace(/\/$/, '');
const map = flag('--map', 'hearth');
const games = Number(flag('--games', 2));
const max = Number(flag('--max', 30));
const seed0 = Number(flag('--seed0', 300));
const diff = flag('--d', 'normal');
const teams = flag('--teams', null)?.split(',').map(Number) ?? null;
const sides = Number(flag('--sides', teams?.length ?? 8));
const per = args.includes('--mirror') && teams ? sides / new Set(teams).size : sides;
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;

const browser = await chromium.launch({ ...(existsSync(exe) ? { executablePath: exe } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = false;
try {
  for (let gi = 0; gi < games; gi++) {
    const page = await browser.newPage();
    page.on('pageerror', (e) => {
      failed = true;
      console.error(`[pageerror] ${e.message}\n${e.stack ?? ''}`);
    });
    // any page on the server will do: the game is built from its sources
    await page.goto(`${base}/@vite/client`, { timeout: 180000 });
    // the first import on a fresh server may make Vite optimise a dependency and reload: warm it up first
    for (let k = 0; k < 3; k++) {
      const ok = await page.evaluate(() => import('/src/core/Game.ts').then(() => true)).catch(() => false);
      if (ok) break;
      await page.waitForTimeout(2000);
    }
    const r = await page.evaluate(
      async ({ map, gi, max, seed, diff, teams, sides, per }) => {
        const { Game } = await import('/src/core/Game.ts');
        const { ALL_FACTIONS } = await import('/src/core/defs.ts');
        const host = document.createElement('div');
        host.style.cssText = 'position:absolute;width:320px;height:200px;left:-10000px';
        document.body.appendChild(host);
        const peoples = Array.from({ length: sides }, (_, i) => ALL_FACTIONS[((i % per) + seed) % ALL_FACTIONS.length]);
        const g = new Game(host, { faction: peoples[0], enemyFaction: peoples[1], sides: peoples, alliances: teams ?? undefined, ai: peoples.map(() => diff), difficulty: diff, spectate: true, headless: true, seed, map });
        const S = g.players.map(() => ({ idleW: 0, idleS: 0, n: 0, stuck: 0, fell: null }));
        const last = new Map();
        let worst = 0,
          total = 0,
          steps = 0;
        const frames = Math.round((max * 60) / Game.STEP);
        const standing = () => new Set(g.players.filter((p) => !p.defeated).map((p) => g.alliance[p.team])).size;
        while (g.frameNo < frames && standing() > 1) {
          for (let k = 0; k < 30 / Game.STEP && g.frameNo < frames; k++) {
            const t0 = performance.now();
            g.step();
            const dt = performance.now() - t0;
            total += dt;
            steps++;
            if (g.time > 30) worst = Math.max(worst, dt);
            if (g.frameNo % Math.round(10 / Game.STEP)) continue;
            g.players.forEach((p, t) => {
              if (p.defeated) {
                S[t].fell ??= Math.round(g.time / 6) / 10;
                return;
              }
              S[t].n++;
              for (const u of p.units) {
                if (u.dead || u.hidden) continue;
                const o = u.order.type;
                if (o === 'idle') u.isWorker ? S[t].idleW++ : S[t].idleS++;
                const moving = o === 'move' || o === 'attackMove';
                const was = last.get(u);
                if (moving && was && was.o === o && Math.hypot(u.pos.x - was.x, u.pos.z - was.z) < 2) {
                  if (g.time - was.t >= 20) S[t].stuck++, last.set(u, { o, x: u.pos.x, z: u.pos.z, t: g.time });
                } else last.set(u, { o, x: u.pos.x, z: u.pos.z, t: g.time });
              }
            });
          }
          await new Promise((r) => setTimeout(r, 0));
        }
        const out = {
          minutes: Math.round(g.time / 6) / 10,
          stepMs: Math.round((total / steps) * 100) / 100,
          worstMs: Math.round(worst * 10) / 10,
          units: g.players.reduce((a, p) => a + p.units.filter((u) => !u.dead).length, 0),
          sides: g.players.map((p, t) => ({
            people: p.faction,
            team: g.alliance[t],
            halls: p.buildings.filter((b) => !b.dead).length,
            workers: p.units.filter((u) => !u.dead && u.isWorker).length,
            soldiers: p.units.filter((u) => !u.dead && !u.isWorker).length,
            gold: Math.round(p.stats.gold ?? 0),
            kills: p.stats.kills ?? 0,
            idleW: Math.round((S[t].idleW / Math.max(1, S[t].n)) * 10) / 10,
            idleS: Math.round((S[t].idleS / Math.max(1, S[t].n)) * 10) / 10,
            stuck: S[t].stuck,
            fell: S[t].fell,
          })),
        };
        g.dispose();
        return out;
      },
      { map, gi, max, seed: seed0 + gi, diff, teams, sides, per },
    );
    const standing = new Set(r.sides.filter((s) => s.fell === null).map((s) => s.team));
    console.log(`\n${map} game ${gi} seed ${seed0 + gi}: ${r.minutes} min, ${standing.size === 1 ? `team ${[...standing][0]} won` : `${standing.size} teams standing`}; step ${r.stepMs} ms mean, ${r.worstMs} worst; ${r.units} units at the end`);
    console.log('seat people  team bldg wrk sold    gold kills idleW idleS stuck fell');
    r.sides.forEach((s, i) =>
      console.log(`${String(i).padStart(4)} ${s.people.padEnd(7)} ${String(s.team).padStart(4)} ${String(s.halls).padStart(4)} ${String(s.workers).padStart(3)} ${String(s.soldiers).padStart(4)} ${String(s.gold).padStart(7)} ${String(s.kills).padStart(5)} ${String(s.idleW).padStart(5)} ${String(s.idleS).padStart(5)} ${String(s.stuck).padStart(5)} ${s.fell ?? '-'}`),
    );
    console.log(`RESULT ${JSON.stringify({ map, seed: seed0 + gi, minutes: r.minutes, won: standing.size === 1 ? [...standing][0] : null, fell: r.sides.map((s) => s.fell), stuck: r.sides.map((s) => s.stuck) })}`);
    await page.close();
  }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
