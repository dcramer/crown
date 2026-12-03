#!/usr/bin/env node
/**
 * The Company of Zeroes' camp up close (docs/art/production/zeroes/), in a real game under the real grade: the
 * Counting House, a Pavise line with its corners, the camp wagon with each load in four facings, and Fortified Camps
 * caught at each stage of striking to pack. Each subject shot at 1×, 2× and 3×, by day and by night.
 *
 *   node tools/audit/camp.mjs out/ [--url http://localhost:5265] [--scales 1,2,3]
 *
 * Writes out/<subject>-<scale>x-<day|night>.png and out/scene-<scale>x-<day|night>.png.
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
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5265');
const scales = opt('--scales', '1,2,3').split(',').map(Number);
const out = args[0] ?? 'audit/camp';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({
  executablePath: exe,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'],
});
/** Each subject: its centre in tiles from the scene's corner, and the art pixels to keep round it (at 1×). */
const SUBJECTS = {
  'counting-house': { at: [2, 1.2], w: 110, h: 130 },
  pavise: { at: [7, 7.6], w: 250, h: 90 },
  'wagon-loads': { at: [20.5, 8.5], w: 230, h: 170 },
  packup: { at: [13, 1.4], w: 300, h: 120 },
};
for (const night of [false, true]) {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (err) => console.error('pageerror:', err.message));
  await p.goto(`${base}/?play=1&f=coin&e=coin&d=easy&seed=7&map=vale`);
  await p.waitForFunction(() => window.game && window.game.hud, null, {
    timeout: 90000,
  });
  const struck = await p.evaluate((night) => {
    const g = game;
    // (held still, so the camps stay mid-strike between shots; the light set before anything packs)
    g.setPaused(true);
    g.time = night ? 465 : 120;
    g.weather.tick(0);
    g.revealMap(true);
    const hall = g.players[g.localTeam].buildings.find((x) => x.key === 'hall');
    // the most open 28×16 tiles near home, clear of every building
    let best = null;
    for (let tz = hall.tz - 34; tz < hall.tz + 34; tz += 2)
      for (let tx = hall.tx - 34; tx < hall.tx + 34; tx += 2) {
        let bad = 0;
        for (let z = 0; z < 16; z++) for (let x = 0; x < 28; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
        for (const o of g.entities)
          if (o.kind === 'building' && o.tx + o.size > tx - 2 && o.tx < tx + 30 && o.tz + o.size > tz - 3 && o.tz < tz + 18) bad += 400;
        const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.1;
        if (!best || sc < best.sc) best = { tx, tz, sc };
      }
    const { tx, tz } = best;
    for (const u of g.entities) if (u.kind === 'unit' && Math.abs(u.pos.x / 2 - tx - 14) < 24 && Math.abs(u.pos.z / 2 - tz - 8) < 16) u.hidden = true;
    const B = (k, x, z) => g.spawnBuilding(k, 0, 'coin', tx + x, tz + z, true);
    B('castle', 0, 0);
    // three Fortified Camps (the hall packs as the HQ) and a Cook Tent, to strike at different moments
    const strike = [B('hall', 5, 0), B('hall', 10, 0), B('hall', 15, 0), B('farm', 20, 2)];
    // a Pavise line with a corner running south at each end
    for (let x = 0; x <= 13; x++) B('wall', x, 6);
    for (let z = 7; z < 10; z++) (B('wall', 0, z), B('wall', 13, z));
    // camp wagons: a row per load (the HQ's, the Cook Tent's, any other's), a column per facing
    const W = (t) => t * 2 + 1;
    ['hall', 'farm', 'barracks'].forEach((k, i) =>
      [1e-6, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach((h, j) => {
        g.companies.wagon(0, 'coin', k, W(tx + 16 + j * 3), W(tz + 6 + i * 2.5)).heading = h;
      }),
    );
    // each camp packed at a different moment (a capture-only nudge), so the strike shows its stages side by side
    const [a, b2, c, d] = strike;
    g.companies.pack(a);
    g.simulate(1.6);
    g.companies.pack(b2);
    g.companies.pack(d);
    g.simulate(1.6);
    g.companies.pack(c);
    g.simulate(0.8);
    window.__scene = { tx, tz };
    return strike.map((s) => (g.time - s.packAt).toFixed(1));
  }, night);
  console.log('striking for', struck.join(', '), 's');
  // the camera stops at the map's edge, so a subject near it sits off the screen's centre: where it landed, in px
  const look = async (s, at) => {
    await p.evaluate(
      ([s, at]) => {
        game.rig.r.setScale(s);
        game.rig.zoom = s;
        game.rig.jumpTo((__scene.tx + at[0]) * 2, (__scene.tz + at[1]) * 2);
      },
      [s, at],
    );
    await p.waitForTimeout(250);
    return p.evaluate(
      ([s, at]) => ({
        x: ((__scene.tx + at[0]) * 2 - game.rig.focus.x) * 8 * s,
        y: ((__scene.tz + at[1]) * 2 - game.rig.focus.z) * 8 * s,
      }),
      [s, at],
    );
  };
  const tag = night ? 'night' : 'day';
  for (const s of scales) {
    await look(s, [14, 6]);
    await p.screenshot({ path: `${out}/scene-${s}x-${tag}.png` });
    for (const [name, sub] of Object.entries(SUBJECTS)) {
      const off = await look(s, sub.at);
      const w = Math.min(1920, sub.w * s),
        h = Math.min(1080, sub.h * s);
      const path = `${out}/${name}-${s}x-${tag}.png`;
      const x = Math.max(0, Math.min(1920 - w, 960 + off.x - w / 2)),
        y = Math.max(0, Math.min(1080 - h, 540 + off.y - h / 2));
      await p.screenshot({ path, clip: { x, y, width: w, height: h } });
      console.log(path);
    }
  }
  await p.close();
}
await b.close();
