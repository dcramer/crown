// A dense Vale wood near home with units walking along both its edges, by day and at night, per URL variant.
//   node wood.mjs out/ http://localhost:5294/ "" "&trees=sprite"
import { chromium } from '/home/dcramer/src/rts-8557ab7852640d08/elastic-cartwright-0e53f1/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';

const [out, base, ...variants] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const scale = Number(process.env.SCALE ?? 4);
const map = process.env.MAP ?? 'vale';
for (const [vi, v] of variants.entries()) {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (err) => console.error('pageerror:', err.message));
  p.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
  await p.goto(`${base}?play=1&f=crown&e=horn&d=easy&seed=7&map=${map}${v}`);
  await p.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 100 });
  await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
  if (process.env.AT) await p.evaluate((a) => { const [tx, tz] = a.split(',').map(Number); globalThis.__at = { tx: tx - 5, tz: tz - 3 }; }, process.env.AT);
  const at = await p.evaluate(
    ([scale, pick]) => {
      const g = game,
        m = g.map,
        N = 256;
      g.revealMap(true);
      g.view.terrain.paintAll();
      const hall = g.players[g.localTeam].buildings.find((x) => x.key === 'hall');
      const tree = (x, z) => x >= 0 && z >= 0 && x < N && z < N && m.trees[z * N + x];
      const open = (x, z) => m.landFree(x, z);
      const cands = [];
      for (let tz = 4; tz < N - 14; tz++)
        for (let tx = 4; tx < N - 14; tx++) {
          let t = 0;
          for (let z = 0; z < 6; z++) for (let x = 0; x < 10; x++) if (tree(tx + x, tz + z)) t++;
          if (t < 46) continue;
          let o = 0;
          for (let x = 0; x < 10; x++) o += (open(tx + x, tz - 1) ? 1 : 0) + (open(tx + x, tz + 6) ? 1 : 0) + (open(tx + x, tz + 7) ? 1 : 0);
          if (o < 16) continue;
          cands.push({ tx, tz, sc: Math.hypot(tx - hall.tx, tz - hall.tz) });
        }
      cands.sort((a, b) => a.sc - b.sc);
      const w = globalThis.__at ?? cands[Math.min(pick, cands.length - 1)];
      // every unit dealt stood off out of view
      for (const u of g.entities) if (u.kind === 'unit') (u.pos.x = 3), (u.pos.z = 3);
      const W = (t) => t * 2 + 1;
      const keys = ['melee', 'ranged', 'cavalry', 'caster', 'melee', 'ranged'];
      const us = [];
      keys.forEach((k, i) => {
        // behind the wood's north row, walking east; in front of its south edge, walking west
        const a = g.spawnUnit(k, 0, 'crown', W(w.tx + i * 1.5), W(w.tz - 1) - 0.4, 0);
        a.command({ type: 'move', x: W(w.tx + 12), z: W(w.tz - 1) });
        const c = g.spawnUnit(k, 1, 'horn', W(w.tx + 9 - i * 1.5), W(w.tz + 6), 0);
        c.command({ type: 'move', x: W(w.tx - 2), z: W(w.tz + 6) });
        us.push(a, c);
      });
      g.simulate(1.2);
      g.setPaused(true);
      g.rig.r.setScale(scale);
      g.rig.zoom = scale;
      g.rig.jumpTo(W(w.tx + 5), W(w.tz + 3));
      return w;
    },
    [scale, Number(process.env.PICK ?? 0)],
  );
  console.log('wood at', at);
  // the 2x stamps fold into the tree atlas a few ms a frame after load: wait until it stops changing
  await p.waitForFunction(() => {
    const t = window.game.view?.trees ?? window.game.trees;
    if (!t) return true;
    const d = t.atlas.image.data;
    let s = 0, n = 0;
    for (let i = 0; i < d.length; i += 61) (s = (s * 31 + d[i]) | 0), (n += d[i] ? 1 : 0);
    const same = n > 0 && s === window.__atlasSum;
    window.__atlasSum = s;
    return same;
  }, null, { timeout: 90000, polling: 1500 });
  for (const night of [false, true]) {
    await p.evaluate((night) => {
      game.time = night ? 465 : 120;
      game.weather.tick(0);
    }, night);
    await p.waitForTimeout(600);
    const tag = `${vi}-${night ? 'night' : 'day'}`;
    await p.screenshot({ path: `${out}/${tag}.png` });
    console.log(tag);
  }
  await p.close();
}
await b.close();
