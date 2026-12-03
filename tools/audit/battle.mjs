#!/usr/bin/env node
/**
 * Effects and projectiles at the default 3× zoom: two mixed armies (melee, archers, casters, siege)
 * meet on open ground beside a tower, shot at several moments of the fight. Captures for
 * docs/art-audit/world/.
 *
 *   node tools/audit/battle.mjs out/ [--url http://localhost:5271] [--f crown --e horn] [--map vale] [--night]
 *
 * Also shoots the player's base (base.png) before the fight. `--night` sets the clock to the middle of the night.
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
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5271');
const f = opt('--f', 'crown'),
  e = opt('--e', 'horn'),
  map = opt('--map', 'vale');
const night = args.includes('--night');
if (night) args.splice(args.indexOf('--night'), 1);
const out = args[0] ?? 'audit/battle';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (err) => console.error('pageerror:', err.message));
await p.goto(`${base}/?play=1&f=${f}&e=${e}&d=easy&seed=7&map=${map}`);
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 90000 });
await p.evaluate(
  ([f, e, night]) => {
    const g = game;
    g.revealMap(true);
    g.rig.r.setScale(3);
    g.rig.zoom = 3;
    if (night) {
      g.time = 360 + 45 + 60;
      g.weather.tick(0);
    }
    const hall = g.players[g.localTeam].buildings.find((x) => x.key === 'hall');
    // the most open 24×12 tiles near the hall
    let best = null;
    for (let tz = hall.tz - 30; tz < hall.tz + 30; tz += 2)
      for (let tx = hall.tx - 30; tx < hall.tx + 30; tx += 2) {
        let bad = 0;
        for (let z = 0; z < 12; z++) for (let x = 0; x < 24; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
        const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.2;
        if (!best || sc < best.sc) best = { tx, tz, sc };
      }
    const W = (t) => t * 2 + 1;
    const mk = (k, team, fac, tx, tz) => g.spawnUnit(k, team, fac, W(tx), W(tz), 0);
    const left = best.tx + 2,
      right = best.tx + 20,
      z0 = best.tz + 2;
    const army = (team, fac, x0, dir) => {
      const keys = ['melee', 'melee', 'melee', 'ranged', 'ranged', 'ranged', 'caster', 'caster', 'siege', 'cavalry'];
      keys.forEach((k, i) => mk(k, team, fac, x0 + dir * (i % 3), z0 + Math.floor(i / 3) * 2 + (i % 2)));
    };
    army(0, f, left, -1);
    army(1, e, right, 1);
    g.spawnBuilding('tower', 1, e, right + 2, z0 + 8, true);
    // charge each other
    for (const u of g.entities) if (u.kind === 'unit' && !u.dead && (u.team === 0 || u.team === 1) && !u.isWorker) u.command({ type: 'attackMove', x: W(u.team === 0 ? right : left), z: W(z0 + 3) });
    window.__mid = { x: W(best.tx + 11), z: W(best.tz + 5) };
    g.rig.jumpTo(__mid.x, __mid.z);
  },
  [f, e, night],
);
await p.evaluate(() => {
  const hall = game.players[game.localTeam].buildings.find((x) => x.key === 'hall');
  game.rig.jumpTo(hall.pos.x, hall.pos.z + 4);
});
await p.waitForTimeout(400);
await p.screenshot({ path: `${out}/base.png` });
console.log(`${out}/base.png`);
for (const [i, t] of [[1, 3.5], [2, 1.5], [3, 1.5], [4, 2]]) {
  await p.evaluate((t) => {
    game.simulate(t);
    game.rig.jumpTo(__mid.x, __mid.z);
  }, t);
  await p.waitForTimeout(120);
  await p.screenshot({ path: `${out}/battle-${i}.png` });
  console.log(`${out}/battle-${i}.png`);
}
await b.close();
