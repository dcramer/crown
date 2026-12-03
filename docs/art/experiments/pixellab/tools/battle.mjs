// A Rimeswarm-vs-Company battle at play scale, with our Hild and Pikeneers placed at known spots, and their screen positions.
import { chromium } from '/home/dcramer/src/rts-8557ab7852640d08/elastic-cartwright-0e53f1/node_modules/playwright-core/index.mjs';
import { writeFileSync } from 'node:fs';
const out = process.argv[2], scale = Number(process.argv[3] ?? 3), base = 'http://localhost:5291';
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (e) => console.error('pageerror', e.message));
await p.goto(`${base}/?play=1&f=rime&e=coin&d=easy&seed=7&map=vale`);
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
const info = await p.evaluate((scale) => {
  const g = game;
  g.revealMap(true);
  g.rig.r.setScale(scale);
  g.rig.zoom = scale;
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
  window.__mid = { x: W(best.tx + 15), z: W(best.tz + 7) };
  g.rig.jumpTo(__mid.x, __mid.z);
  return { best };
}, scale);
await p.waitForTimeout(600);
await p.screenshot({ path: `${out}/empty-x${scale}.png` });
// a row of rime (left) and a squad of pikeneers (right), facing each other, idle
const units = await p.evaluate(() => {
  const g = game, b = window.__mid;
  const mk = (k, team, fac, x, z, v) => g.spawnUnit(k, team, fac, b.x + x, b.z + z, 0);
  const made = [];
  made.push(['hild', mk('hild', 0, 'rime', -14, 0)]);
  for (let i = 0; i < 4; i++) made.push(['rmelee', mk('melee', 0, 'rime', -18 - (i % 2) * 2, -3 + i * 2)]);
  for (let i = 0; i < 6; i++) made.push(['pike', mk('worker', 1, 'coin', 10 + (i % 2) * 2, -4 + i * 1.6)]);
  game.simulate(0.2);
  return made.map(([n, u]) => ({ n, id: u.id, x: u.pos.x, z: u.pos.z }));
});
await p.waitForTimeout(400);
await p.screenshot({ path: `${out}/ours-x${scale}.png` });
// a melee: charge
await p.evaluate(() => {
  for (const u of game.entities) if (u.kind === 'unit' && !u.dead && (u.team === 0 || u.team === 1) && u.pos && Math.abs(u.pos.x - __mid.x) < 30 && Math.abs(u.pos.z - __mid.z) < 20)
    u.command({ type: 'attackMove', x: __mid.x + (u.team === 0 ? 14 : -14), z: __mid.z });
  game.simulate(4.5);
  game.rig.jumpTo(__mid.x, __mid.z);
});
await p.waitForTimeout(300);
await p.screenshot({ path: `${out}/fight-x${scale}.png` });
writeFileSync(`${out}/battle-x${scale}.json`, JSON.stringify({ info, units }, null, 1));
await b.close();
