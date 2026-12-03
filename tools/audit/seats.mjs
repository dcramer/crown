/**
 * Every seat's colour on every people, side by side: eight columns (sides 0–7), a row per people, each cell a
 * soldier and an archer, on open ground of any map, by day or night, at 3× with the HUD hidden. The game is held at
 * speed 0 (sides past the map's own have no player), so nothing moves.
 *
 *   node tools/audit/seats.mjs out/ --url http://localhost:5281 [--map vale] [--night] [--name tag] [--scale 3]
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const out = args[0] ?? 'seats';
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5281');
const map = opt('--map', 'vale');
const night = args.includes('--night');
const scale = Number(opt('--scale', '3'));
const name = opt('--name', `seats-${map}${night ? '-night' : ''}-${scale}x`);
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (err) => console.error('pageerror:', err.message));
p.on('console', (m) => m.type() === 'error' && console.error('console:', m.text().slice(0, 400)));
await p.routeWebSocket(/./, () => {});
await p.goto(`${base}/?play=1&f=crown&e=horn&d=easy&seed=7&map=${map}`);
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
const errs = await p.evaluate(
  ([night, scale]) => {
    const g = game;
    g.revealMap(true);
    g.simulate(2);
    if (night) {
      g.time = 360 + 45 + 60;
      g.weather.tick(0);
    }
    g.speed = 0;
    // sides past the map's own get a stand-in player (held at speed 0: no rule steps)
    const p0 = g.players[0];
    for (let s = g.players.length; s < 8; s++) g.players[s] = Object.assign(Object.create(Object.getPrototypeOf(p0)), p0, { team: s, units: [], buildings: [] });
    const peoples = ['crown', 'horn', 'wild', 'well', 'coin', 'rime'];
    const FW = 38,
      FH = 22;
    const hall = g.players[g.localTeam].buildings[0];
    let best = null;
    for (let tz = hall.tz - 60; tz < hall.tz + 60; tz += 2)
      for (let tx = hall.tx - 60; tx < hall.tx + 60; tx += 2) {
        let bad = 0;
        for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
        const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.02;
        if (!best || sc < best.sc) best = { tx, tz, sc };
      }
    // clear the field of anything already standing there
    for (const e of g.entities) if (e.kind === 'unit' && e.pos.x > best.tx * 2 - 4 && e.pos.x < (best.tx + FW) * 2 + 4 && e.pos.z > best.tz * 2 - 4 && e.pos.z < (best.tz + FH) * 2 + 4) e.removed = true;
    const errs = [];
    peoples.forEach((f, r) =>
      ['melee', 'ranged'].forEach((k, j) => {
        for (let s = 0; s < 8; s++) {
          try {
            g.spawnUnit(k, s, f, (best.tx + 2 + s * 4.6 + j * 1.8) * 2, (best.tz + 3 + r * 3.4) * 2);
          } catch (err) {
            errs.push(`${f} ${k} side ${s}: ${err.message}`);
          }
        }
      }),
    );
    g.rig.r.setScale(scale);
    g.rig.zoom = scale;
    g.rig.jumpTo((best.tx + FW / 2) * 2, (best.tz + FH / 2) * 2 - 1);
    return errs;
  },
  [night, scale],
);
if (errs.length) console.error(errs.join('\n'));
await p.evaluate(() => game.view.terrain.paintAll());
await p.waitForTimeout(1500);
await p.screenshot({ path: `${out}/${name}.png` });
console.log(`${out}/${name}.png`);
await b.close();
