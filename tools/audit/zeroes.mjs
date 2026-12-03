#!/usr/bin/env node
/**
 * The Company of Zeroes in a real battle (docs/art/production/zeroes/): two Company armies mustered as squads (each
 * man his own look), standing loose, then fighting, so the volleys' smoke, the Ribald Guns' pins (men prone) and
 * the crewed guns show. Shots at 2× by default.
 *
 *   node tools/audit/zeroes.mjs out/ [--url http://localhost:5263] [--map vale] [--night] [--scale 2] [--e coin]
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5263');
const map = opt('--map', 'vale'),
  scale = Number(opt('--scale', '2')),
  e = opt('--e', 'coin');
const night = args.includes('--night');
if (night) args.splice(args.indexOf('--night'), 1);
const out = args[0] ?? 'audit/zeroes';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (err) => console.error('pageerror:', err.message));
await p.goto(`${base}/?play=1&f=coin&e=${e}&d=easy&seed=7&map=${map}`);
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 90000 });
await p.evaluate(
  ([e, night, scale]) => {
    const g = game;
    g.revealMap(true);
    g.rig.r.setScale(scale);
    g.rig.zoom = scale;
    if (night) {
      g.time = 360 + 45 + 60;
      g.weather.tick(0);
    }
    const hall = g.players[g.localTeam].buildings.find((x) => x.key === 'hall');
    let best = null;
    for (let tz = hall.tz - 30; tz < hall.tz + 30; tz += 2)
      for (let tx = hall.tx - 30; tx < hall.tx + 30; tx += 2) {
        let bad = 0;
        for (let z = 0; z < 14; z++) for (let x = 0; x < 30; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
        const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.2;
        if (!best || sc < best.sc) best = { tx, tz, sc };
      }
    const W = (t) => t * 2 + 1;
    const co = g.companies.company;
    const squad = (k, team, fac, tx, tz) => {
      const u = g.spawnUnit(k, team, fac, W(tx), W(tz), team ? Math.PI * 1.5 : Math.PI / 2);
      co.muster(u, null);
      return u;
    };
    const army = (team, fac, x0, dir) => {
      const keys = ['melee', 'melee', 'ranged', 'worker', 'ribald', 'siege', 'cavalry', 'sapper', 'caster'];
      keys.forEach((k, i) => squad(k, team, fac, x0 + dir * (i % 3) * 3, best.tz + 2 + Math.floor(i / 3) * 4));
    };
    army(0, 'coin', best.tx + 3, -1);
    army(1, e, best.tx + 27, 1);
    window.__mid = { x: W(best.tx + 15), z: W(best.tz + 7) };
    window.__charge = () => {
      for (const u of g.entities) if (u.kind === 'unit' && !u.dead && (u.team === 0 || u.team === 1) && !u.isWorker) u.command({ type: 'attackMove', x: W(u.team === 0 ? best.tx + 27 : best.tx + 3), z: W(best.tz + 7) });
    };
    g.rig.jumpTo(__mid.x, __mid.z);
  },
  [e, night, scale],
);
const shoot = async (name) => {
  await p.evaluate(() => game.rig.jumpTo(__mid.x, __mid.z));
  await p.waitForTimeout(150);
  await p.screenshot({ path: `${out}/${name}.png` });
  console.log(`${out}/${name}.png`);
};
await p.evaluate(() => game.simulate(1.5));
await shoot('loose');
await p.evaluate(() => __charge());
for (const [i, t] of [[1, 4], [2, 1.2], [3, 1.6], [4, 2.5], [5, 4]]) {
  await p.evaluate((t) => game.simulate(t), t);
  await shoot(`fight-${i}`);
}
const pinned = await p.evaluate(() => game.entities.filter((u) => u.kind === 'unit' && !u.dead && game.companies.company.pinned(u)).length);
console.log('pinned men at the end:', pinned);
// a capture-only nudge: the near side's surviving squads pinned flat, as a Ribald Gun's sixth volley leaves them
// (writes the sim's private suppression record, so this game is no longer a fair one: it's for the picture)
await p.evaluate(() => {
  const co = game.companies.company;
  for (const sq of co.squads) if (sq.team === 0) for (const m of sq.men) co.sup.set(m, { until: game.time + 30, heat: 9, pinned: true });
  game.simulate(0.2);
});
await shoot('pinned');
await b.close();
