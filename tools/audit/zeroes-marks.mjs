#!/usr/bin/env node
/**
 * The Company of Zeroes' marks over squads on the real field (docs/art/production/zeroes/): one row of chevron
 * badges (ranks 1–3 and the captain's coin), one of the state marks alone (suppressed, pinned, cover, the run
 * home), one of each state beside a badge. The game is paused with the states forced on (a capture-only nudge of
 * the sim's private records: not a fair game), and the shot is cropped to the squads.
 *
 *   node tools/audit/zeroes-marks.mjs out/ [--url http://localhost:5267] [--map vale] [--night] [--scale 1] [--name marks]
 *   (FULL=1 also keeps the whole screen as <name>-full.png)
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
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5267');
const map = opt('--map', 'vale'),
  scale = Number(opt('--scale', '1')),
  name = opt('--name', 'marks');
const night = args.includes('--night');
if (night) args.splice(args.indexOf('--night'), 1);
const out = args[0] ?? 'audit/zeroes';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (err) => console.error('pageerror:', err.message));
await p.goto(`${base}/?play=1&f=coin&e=coin&d=easy&seed=7&map=${map}`);
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 90000 });
await p.evaluate(
  ([night, scale]) => {
    const g = game;
    g.revealMap(true);
    g.rig.r.setScale(scale);
    g.rig.zoom = scale;
    if (night) {
      g.time = 360 + 45 + 60;
      g.weather.tick(0);
    }
    // a clear patch near home, 26 × 16 tiles
    const hall = g.players[g.localTeam].buildings.find((x) => x.key === 'hall');
    let best = null;
    for (let tz = hall.tz - 30; tz < hall.tz + 30; tz += 2)
      for (let tx = hall.tx - 30; tx < hall.tx + 30; tx += 2) {
        let bad = 0;
        for (let z = 0; z < 16; z++) for (let x = 0; x < 26; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
        const d = Math.hypot(tx + 13 - hall.tx, tz + 8 - hall.tz);
        const sc = bad * 10 + d * 0.2 + (d < 20 ? 500 : 0);
        if (!best || sc < best.sc) best = { tx, tz, sc };
      }
    const W = (t) => t * 2 + 1;
    const co = g.companies.company;
    const squads = [];
    const at = (col, row, rank, state) => {
      const u = g.spawnUnit('melee', 0, 'coin', W(best.tx + 3 + col * 6), W(best.tz + 3 + row * 5), Math.PI / 2);
      const sq = co.muster(u, null, Math.min(3, rank));
      for (const m of sq.men) m.rank = rank;
      squads.push({ sq, state });
    };
    [1, 2, 3, 4].forEach((r, i) => at(i, 0, r, null));
    ['suppressed', 'pinned', 'cover', 'retreat'].forEach((s, i) => at(i, 1, 0, s));
    ['suppressed', 'pinned', 'cover', 'retreat'].forEach((s, i) => at(i, 2, [3, 1, 2, 4][i], s));
    g.simulate(0.5);
    for (const { sq, state } of squads)
      for (const m of sq.men) {
        m.command({ type: 'stop' });
        if (state === 'suppressed' || state === 'pinned') co.sup.set(m, { until: g.time + 600, heat: state === 'pinned' ? 9 : 2, pinned: state === 'pinned' });
        if (state === 'cover') co.covered.add(m);
        if (state === 'retreat') {
          const o = { x: m.pos.x + 60, z: m.pos.z };
          m.command({ type: 'move', x: o.x, z: o.z });
          co.running.set(m, o);
        }
      }
    g.setPaused(true);
    window.__mid = { x: W(best.tx + 12), z: W(best.tz + 8) };
    g.rig.jumpTo(__mid.x, __mid.z);
  },
  [night, scale],
);
// the terrain painted all round (it paints in the background, nearest the view first)
await p.waitForFunction(() => game.view.terrain.queue.length === 0, null, { timeout: 120000 });
await p.evaluate(() => game.rig.jumpTo(__mid.x, __mid.z));
await p.waitForTimeout(400);
// the squads' block, a little over 24 × 14 tiles, round where its middle lands on screen (the view clamps at the map's edge)
const mid = await p.evaluate(() => {
  const cam = game.rig.r.camera;
  cam.updateMatrixWorld();
  const v = cam.position.clone().set(__mid.x, game.map.heightAt(__mid.x, __mid.z), __mid.z).project(cam);
  return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
});
const w = 26 * 16 * scale,
  h = 17 * 16 * scale;
const path = `${out}/${name}.png`;
if (process.env.FULL) await p.screenshot({ path: `${out}/${name}-full.png` });
await p.screenshot({ path, clip: { x: Math.round(mid.x - w / 2), y: Math.round(mid.y - h / 2 - 2 * 16 * scale), width: w, height: h } });
console.log(path);
await b.close();
