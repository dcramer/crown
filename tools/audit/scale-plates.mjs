// A grown base (AI vs AI, MINS minutes) with every people's fight staged beside it, at each zoom, per build.
//   node scale.mjs out/ url SPACE ZOOMS [query]      (ZOOMS: 0 = the opening zoom)
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [out, base, space, zs, q = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (e) => console.error('pageerror', e.message));
p.on('console', (m) => m.type() === 'error' && console.error('console:', m.text().slice(0, 200)));
await p.goto(`${base}?play=1&f=crown&e=horn&d=hard&spectate=1&seed=4242${q}`);
await p.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 180000 });
await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
const at = await p.evaluate(([mins, k, night]) => {
  const g = game;
  g.simulate(mins * 60);
  g.view.terrain.paintAll?.();
  g.revealMap(true);
  const me = g.players[0];
  const hall = me.buildings.find((x) => x.key === 'hall' && !x.dead) ?? me.buildings[0];
  // the fight east of the hall, on its side of the base
  const fs = ['crown', 'horn', 'wild', 'well', 'rime', 'coin'], keys = ['melee', 'ranged', 'cavalry', 'caster', 'siege'];
  const cx = hall.pos.x + 16, cz = hall.pos.z + 4;
  fs.forEach((f, i) => keys.forEach((kk, j) => {
    const a = g.spawnUnit(kk, 0, f, cx - (4 + j * 1.8) * k, cz + (-7 + i * 2.4) * k, 0);
    const c = g.spawnUnit(kk, 1, fs[(i + 3) % 6], cx + (4 + j * 1.8) * k, cz + (-7 + i * 2.4) * k, Math.PI);
    a.command({ type: 'move', x: cx, z: a.pos.z });
    c.command({ type: 'move', x: cx, z: c.pos.z });
  }));
  g.simulate(1.2);
  g.setPaused(true);
  g.time = night ? 465 + Math.floor(g.time / 600) * 600 : g.time;
  g.weather?.tick?.(0);
  return { open: g.rig.r.scale, cx: hall.pos.x + 9, cz: hall.pos.z + 2, t: g.time };
}, [Number(process.env.MINS ?? 6), Number(space), !!process.env.NIGHT]);
console.log(JSON.stringify(at));
await p.waitForTimeout(2500);
for (const z of zs.split(',').map(Number)) {
  const s = z || at.open;
  await p.evaluate(([s, x, zz]) => { game.rig.r.setScale(s); game.rig.zoom = s; game.rig.jumpTo(x, zz); }, [s, at.cx, at.cz]);
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${out}/${z || 'open'}.png` });
  console.log(` ${z || 'open'} at ${s}x`);
}
await b.close();
