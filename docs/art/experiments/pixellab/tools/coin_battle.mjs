// The Company of Zeroes (side 0, every look) against a line of the other five peoples (side 1), the same seed and the
// same spawns with and without ?anim=pl: an idle parade, then two moments of the fight. Needs a dev server on :5291 (or PORT).
//   node tools/coin_battle.mjs <outdir> <scale> <ours|pl>
import { chromium } from '/home/dcramer/src/rts-8557ab7852640d08/elastic-cartwright-0e53f1/node_modules/playwright-core/index.mjs';
const [out, sc, mode] = [process.argv[2], Number(process.argv[3] ?? 3), process.argv[4] ?? 'ours'];
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (e) => console.error('pageerror', e.message));
await p.goto(`http://localhost:${process.env.PORT ?? 5291}/?play=1&f=coin&e=crown&d=easy&seed=7&map=vale${mode === 'pl' ? '&anim=pl' : ''}`);
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
await p.evaluate((sc) => {
  const g = game;
  // (frozen: only simulate() moves the battle, so ours and ?anim=pl show the same moment)
  g.speed = 0;
  g.revealMap(true);
  g.rig.r.setScale(sc);
  g.rig.zoom = sc;
  const hall = g.players[g.localTeam].buildings.find((x) => x.key === 'hall');
  let best = null;
  for (let tz = hall.tz - 34; tz < hall.tz + 34; tz += 2)
    for (let tx = hall.tx - 34; tx < hall.tx + 34; tx += 2) {
      let bad = 0;
      for (let z = 0; z < 16; z++) for (let x = 0; x < 34; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
      const s = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.2;
      if (!best || s < best.s) best = { tx, tz, s };
    }
  const W = (t) => t * 2 + 1;
  const m = (window.__mid = { x: W(best.tx + 17), z: W(best.tz + 8) });
  const coin = [['worker', 3], ['melee', 5], ['ranged', 3], ['ribald', 3], ['siege', 2], ['sapper', 2], ['cavalry', 2], ['caster', 1], ['captain', 1]];
  let i = 0;
  for (const [k, n] of coin) for (let j = 0; j < n; j++, i++) g.spawnUnit(k, 0, 'coin', m.x + 6 + (i % 4) * 2.2, m.z - 9 + Math.floor(i / 4) * 2.2, 0);
  const foes = [['crown', 'melee'], ['crown', 'ranged'], ['horn', 'melee'], ['horn', 'ranged'], ['wild', 'melee'], ['wild', 'ranged'], ['well', 'melee'], ['well', 'ranged'], ['rime', 'melee'], ['rime', 'melee'], ['crown', 'cavalry'], ['horn', 'cavalry']];
  foes.forEach(([f, k], j) => g.spawnUnit(k, 1, f, m.x - 8 - (j % 3) * 2.4, m.z - 8 + Math.floor(j / 3) * 3, 0));
  g.simulate(0.2);
  g.rig.jumpTo(m.x, m.z);
}, sc);
// (at 1x the whole map is in view: wait for the background terrain painter)
await p.waitForTimeout(sc === 1 ? 50000 : 700);
await p.screenshot({ path: `${out}/${mode}-x${sc}-parade.png` });
await p.evaluate(() => {
  const m = __mid;
  for (const u of game.entities) if (u.kind === 'unit' && !u.dead && (u.team === 0 || u.team === 1) && Math.abs(u.pos.x - m.x) < 34 && Math.abs(u.pos.z - m.z) < 24)
    u.command({ type: 'attackMove', x: m.x + (u.team === 1 ? 16 : -16), z: m.z });
  game.simulate(1.6);
  game.rig.jumpTo(m.x, m.z);
});
await p.waitForTimeout(400);
await p.screenshot({ path: `${out}/${mode}-x${sc}-clash.png` });
await p.evaluate(() => { game.simulate(4); game.rig.jumpTo(__mid.x, __mid.z); });
await p.waitForTimeout(400);
await p.screenshot({ path: `${out}/${mode}-x${sc}-fight.png` });
await b.close();
console.log('ok', mode, sc);
