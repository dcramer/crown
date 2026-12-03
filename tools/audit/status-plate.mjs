#!/usr/bin/env node
/**
 * Every status a unit can carry, from the moment it lands to just after it ends: a knot of four units of mixed
 * peoples for each (frozen by a real Long Winter, chilled, rooted, dazed, routed, stampeding, bloodraged, drummed,
 * warded, striding, slapped) with two untouched units standing among them for the crowd, caught at eight moments.
 * The game is paused and stepped by hand and Math.random seeded, so two builds draw the same plate.
 *
 *   node tools/audit/status-plate.mjs <out dir> [--url http://localhost:5441] [--night] [--scale 3]
 *
 * Writes `<status>-<scale>x-<i>.png`, one crop per status and moment, and `field-<scale>x-<i>.png`, the whole
 * screen. tools/audit/status-sheet.py lays them out as strips, before over after.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { serveDist, browserPath } from '../smoke/serve.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const night = args.includes('--night');
if (night) args.splice(args.indexOf('--night'), 1);
const url = opt('--url', null);
const scale = Number(opt('--scale', '3'));
const out = args[0];
mkdirSync(out, { recursive: true });
const served = url ? null : await serveDist();
const base = served ? served.url : url;

/** Seconds after the cast: the landing, its course, its last moment, and just after it ends (3 s; a slap lasts 5). */
const MOMENTS = [0.05, 0.4, 1.0, 1.6, 2.2, 2.8, 3.15, 3.6];
const STATUSES = ['frozen', 'chill', 'rooted', 'dazed', 'rout', 'stampede', 'bloodrage', 'drummed', 'ward', 'stride', 'slap'];

const browser = await chromium.launch({ executablePath: browserPath(), args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));
await page.routeWebSocket(/./, () => {});
await page.goto(`${base}/?play=1&f=crown&e=horn&d=normal&spectate=1&map=vale&seed=4242`);
await page.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 50 });
await page.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
await page.evaluate(() => window.game.terrain.paintAll());
const spots = await page.evaluate(
  ([STATUSES, scale, night]) => {
    const g = window.game;
    g.revealMap(true);
    g.setPaused(true);
    g.ais.length = 0;
    g.rig.setZoom(scale);
    if (night) {
      g.time = 360 + 45 + 60;
      g.weather.tick(0);
    }
    let s = 12345;
    Math.random = () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296;
    const C = { x: 258, z: 222 };
    g.rig.jumpTo(C.x, C.z);
    const spots = {};
    const knots = {};
    STATUSES.forEach((st, i) => {
      const x = C.x - 28.5 + (i % 4) * 19,
        z = C.z - 13 + Math.floor(i / 4) * 13;
      spots[st] = { x, z };
      const make = st === 'slap' ? ['rime', 'rime', 'rime', 'rime'] : ['crown', 'horn', 'well', 'coin'];
      const keys = st === 'stampede' ? ['tusker', 'tusker', 'tusker', 'tusker'] : st === 'slap' ? ['melee', 'ranged', 'melee', 'ranged'] : ['melee', 'ranged', 'melee', 'cavalry'];
      const knot = [];
      [[-1, -0.6], [1, -0.5], [-0.6, 0.9], [1.2, 1]].forEach(([dx, dz], k) => knot.push(g.spawnUnit(keys[k], 1, make[k], x + dx * (st === 'stampede' ? 2 : 1), z + dz * (st === 'stampede' ? 2 : 1), Math.PI)));
      // the crowd: two untouched soldiers standing in the knot
      for (const [dx, dz] of [[0.1, 0.3], [2.6, 0]]) g.spawnUnit('melee', 1, 'wild', x + dx, z + dz, Math.PI);
      knots[st] = knot;
    });
    window.__knots = knots;
    g.simulate(1 / 30);
    const t = g.time,
      D = 3;
    for (const st of STATUSES) {
      const knot = knots[st];
      const { x, z } = spots[st];
      for (const u of knot) {
        if (st === 'chill') {
          u.chill = 3;
          u.chillUntil = t + D;
        } else if (st === 'rooted') {
          u.rootedUntil = t + D;
          u.rootsUntil = t + D;
        } else if (st === 'dazed') u.stun(D, true);
        else if (st === 'rout') {
          // (the order first: a routed unit is deaf to orders)
          u.command({ type: 'move', x: u.pos.x + 30, z: u.pos.z });
          u.routUntil = t + D;
        } else if (st === 'stampede') {
          u.stampedeUntil = t + D;
          u.command({ type: 'move', x: u.pos.x - 30, z: u.pos.z + 4 });
        } else if (st === 'bloodrage') u.bloodrageUntil = t + D;
        else if (st === 'drummed') u.drummedUntil = t + D;
        else if (st === 'ward') {
          u.ward = 40;
          u.wardUntil = t + D;
        } else if (st === 'stride') {
          u.strideUntil = t + D;
          u.command({ type: 'move', x: u.pos.x + 30, z: u.pos.z });
        } else if (st === 'slap') {
          g.rime.slap(u);
          u.command({ type: 'move', x: u.pos.x + 30, z: u.pos.z });
        }
      }
      if (st === 'frozen') {
        const hild = g.spawnUnit('hild', 0, 'rime', x - 3.5, z + 0.2, 0);
        const from = hild.pos.clone();
        from.y += 1;
        g.combat.cast(hild, 'longwinter', from, null, hild.pos.x, hild.pos.z);
      }
    }
    return spots;
  },
  [STATUSES, scale, night],
);
writeFileSync(`${out}/spots.json`, JSON.stringify(spots));
let t = 0;
for (let i = 0; i < MOMENTS.length; i++) {
  const ms = MOMENTS[i];
  const boxes = await page.evaluate(
    async ([dt, spots]) => {
      const g = window.game;
      // (a knot on the move is cropped where it stands now: its units' middle)
      g.simulate(dt);
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      const cam = g.camera;
      const W = innerWidth,
        H = innerHeight;
      const out = {};
      for (const [st, p0] of Object.entries(spots)) {
        const live = window.__knots[st].filter((u) => !u.dead);
        const p = live.length ? { x: live.reduce((a, u) => a + u.pos.x, 0) / live.length, z: live.reduce((a, u) => a + u.pos.z, 0) / live.length } : p0;
        const sx = W / 2 + ((p.x - cam.cx) * W) / cam.viewW,
          sy = H / 2 + ((p.z - g.map.heightAt(p.x, p.z) - cam.cz) * H) / cam.viewH;
        out[st] = { sx, sy, k: W / cam.viewW };
      }
      return out;
    },
    [ms - t, spots],
  );
  t = ms;
  await page.screenshot({ path: `${out}/field-${scale}x-${i}.png` });
  for (const [st, b] of Object.entries(boxes)) {
    // the knot and a little room round it: 9 world units across, from 5.5 above its feet to 2.5 below
    const w = Math.round(9 * b.k),
      h = Math.round(8 * b.k);
    const clip = { x: Math.max(0, Math.round(b.sx - w / 2)), y: Math.max(0, Math.round(b.sy - 5.5 * b.k)), width: w, height: h };
    await page.screenshot({ path: `${out}/${st}-${scale}x-${i}.png`, clip });
  }
}
await browser.close();
served?.server.close();
