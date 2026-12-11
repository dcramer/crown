// node rings.mjs <url> <out-prefix> [map]: each people's wall laid as a ring with a cross, T joints, a spur and a lone post,
// two by two on open ground; shots at scale 6 (SC), two peoples a shot, day (and night with NIGHT=1)
import { chromium } from '/home/dcramer/src/rts-8557ab7852640d08/elastic-cartwright-0e53f1/node_modules/playwright-core/index.mjs';
const [url, out, map = 'vale'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (e) => console.error('pageerror', e.message));
await p.goto(`${url}/?play=1&f=crown&e=horn&d=easy&spectate=1&seed=7&map=${map}`, { timeout: 120000 });
await p.waitForFunction(() => window.game && window.game.time > 4, null, { timeout: 240000 });
const PAT = ['#######', '#..#..#', '####..#', '#..#..#', '#######', '...#..#'];
const at = await p.evaluate((PAT) => {
  const g = window.game, m = g.map, N = 256, W = 16, H = 14;
  const ents = [...(g.entities?.values?.() ?? g.entities ?? [])];
  const near = (x, z) => ents.some((e) => Math.abs(e.pos.x / 2 - x) < 6 && Math.abs(e.pos.z / 2 - z) < 6);
  // (no patch this size is buildable or treeless on every tile: the most open one on one level)
  const bad = (x0, z0) => {
    const lv = m.level[z0 * N + x0];
    let n = 0;
    for (let z = z0; z < z0 + H; z++) for (let x = x0; x < x0 + W; x++) {
      if (m.level[z * N + x] !== lv) return 1e9;
      n += (m.buildable(x, z) ? 0 : 1) + (m.trees[z * N + x] ? 2 : 0);
    }
    return n + (near(x0 + W / 2, z0 + H / 2) ? 50 : 0);
  };
  let spot = null, bd = 1e9;
  for (let z = 6; z + H < N - 6; z += 2)
    for (let x = 6; x + W < N - 6; x += 2) {
      const d = bad(x, z);
      if (d < bd) (spot = [x, z]), (bd = d);
    }
  if (!spot) return null;
  ['wild', 'rime', 'well', 'coin'].forEach((f, i) => {
    PAT.forEach((row, dz) => [...row].forEach((c, dx) => c === '#' && g.spawnBuilding('wall', 0, f, spot[0] + (i % 2) * 8 + dx, spot[1] + (i >> 1) * 7 + dz, true)));
  });
  g.revealMap(true);
  return spot;
}, PAT);
console.log('spot', at);
const shot = async (tag, row, night) => {
  await p.evaluate(async ([x, z, night, sc]) => {
    const g = window.game;
    if (night) { g.time = 360 + 45 + 60; g.weather.tick(0); }
    g.rig.r.setScale(sc); g.rig.jumpTo(x * 2, z * 2);
    await new Promise((res) => setTimeout(res, 1500));
    g.rig.jumpTo(x * 2, z * 2);
    await new Promise((res) => setTimeout(res, 3000));
  }, [at[0] + 7.5, at[1] + 3 + row * 7, night, +(process.env.SC ?? 6)]);
  await p.screenshot({ path: `${out}-${tag}.png` });
};
await shot('wild-rime', 0, false);
await shot('well-coin', 1, false);
if (process.env.NIGHT) { await shot('wild-rime-night', 0, true); await shot('well-coin-night', 1, true); }
await b.close();
