// The same staged fight (every people, both sides, by the home hall) at the opening zoom and at 2x, 5x and 8x, per build.
// (sets the scale directly, past a build's own wheel limit, so an old build shows what 8x would look like)
//   node tools/audit/zoom-plates.mjs out/ http://localhost:5297/,http://localhost:5294/   [NIGHT=1] [MAP=vale] [ZOOMS=0,2,5,8] (0: the opening zoom)
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [out, urls] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const zooms = (process.env.ZOOMS ?? '0,2,5,8').split(',').map(Number);
for (const [vi, base] of urls.split(',').entries()) {
  const p = await b.newPage({ viewport: { width: Number(process.env.W ?? 1920), height: Number(process.env.H ?? 1080) } });
  p.on('pageerror', (err) => console.error('pageerror:', err.message));
  p.on('console', (m) => m.type() === 'error' && console.error('console:', m.text().slice(0, 300)));
  await p.goto(`${base}?play=1&f=crown&e=horn&d=easy&seed=7&map=${process.env.MAP ?? 'vale'}${process.env.Q ?? ''}`);
  await p.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 100 });
  await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
  const info = await p.evaluate((night) => {
    const g = game;
    g.revealMap(true);
    g.view.terrain.paintAll?.();
    const open0 = g.rig.r.scale;
    const hall = g.players[g.localTeam].buildings.find((x) => x.key === 'hall');
    const fs = ['crown', 'horn', 'wild', 'well', 'rime', 'coin'];
    const keys = ['melee', 'ranged', 'cavalry', 'caster'];
    const cx = hall.pos.x + 12, cz = hall.pos.z + 2;
    fs.forEach((f, i) => keys.forEach((k, j) => {
      const a = g.spawnUnit(k, 0, f, cx - 4 - j * 1.8, cz - 7 + i * 2.4, 0);
      const c = g.spawnUnit(k, 1, fs[(i + 3) % 6], cx + 4 + j * 1.8, cz - 7 + i * 2.4, Math.PI);
      a.command({ type: 'move', x: cx + 2, z: a.pos.z });
      c.command({ type: 'move', x: cx - 2, z: c.pos.z });
    }));
    g.simulate(0.9);
    g.setPaused(true);
    g.time = night ? 465 : 120;
    g.weather.tick(0);
    return { open: open0, max: g.rig.maxZoom, cx, cz: cz - 1 };
  }, !!process.env.NIGHT);
  console.log(vi, base, JSON.stringify(info));
  await p.waitForTimeout(2500);
  for (const z of zooms) {
    const s = await p.evaluate(([z, x, zz]) => { game.rig.r.setScale(z); game.rig.zoom = z; game.rig.jumpTo(x, zz); return game.rig.r.scale; }, [z || info.open, info.cx, info.cz]);
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${out}/${vi}-${z || 'open'}.png` });
    console.log(` ${vi}-${z || 'open'} at ${s}x`);
  }
  await p.close();
}
await b.close();
