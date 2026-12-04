/**
 * Every seat's colour on every people, side by side: eight columns (sides 0–7), a row per people, each cell a
 * soldier and an archer, on open ground of any map, by day or night, at 3× with the HUD hidden. The game is held at
 * speed 0 (sides past the map's own have no player), so nothing moves.
 *
 * --heroes: the hero ground ring (render/HeroRings.ts) instead, two shots cropped to the field, the screen at 640×360
 * art pixels whatever the scale (so 4× is 2560×1440): `<name>-seats`, a row per hero (the six peoples' champions and
 * the Elms' Priestess) in sides 0–7; `<name>-scenes`, each people's champion in a mixed crowd of its own with two foes,
 * then own Isolde selected and hovered beside a selected own rider, a selected neutral warg beside a foe's Oldtusk
 * and a selected foe's Nell, the two titans, and the Night Elms' Warden and Priestess left still (by night own ones
 * meld and show their rim, a foe's melded Priestess and archer are not seen at all). --cb: the colour-blind seats.
 *
 *   node tools/audit/seats.mjs out/ --url http://localhost:5281 [--map vale] [--night] [--name tag] [--scale 3] [--heroes] [--cb]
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
const heroes = args.includes('--heroes');
const cb = args.includes('--cb');
const scale = Number(opt('--scale', '3'));
const name = opt('--name', `${heroes ? 'heroes' : 'seats'}-${map}${night ? '-night' : ''}${cb ? '-cb' : ''}-${scale}x`);
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: heroes ? { width: 640 * scale, height: 360 * scale } : { width: 1920, height: 1080 } });
p.on('pageerror', (err) => console.error('pageerror:', err.message));
p.on('console', (m) => m.type() === 'error' && console.error('console:', m.text().slice(0, 400)));
await p.routeWebSocket(/./, () => {});
// (the colour-blind side colours, read by pixel/palette.ts once per page load)
if (cb) await p.addInitScript(() => localStorage.setItem('crown.settings.v1', JSON.stringify({ colourBlind: true })));
await p.goto(`${base}/?play=1&f=crown&e=horn&d=easy&seed=7&map=${map}`);
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
// (the field bars stay: they are a canvas, and a hovered hero's bar is part of the read)
await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
const errs = await p.evaluate(
  ([night, scale, heroes]) => {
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
    const FW = heroes ? 40 : 38,
      FH = heroes ? 21 : 22;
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
    g.rig.r.setScale(scale);
    g.rig.zoom = scale;
    g.rig.jumpTo((best.tx + FW / 2) * 2, (best.tz + FH / 2) * 2 - 1);
    if (!heroes) {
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
      return errs;
    }
    // a unit at (x, z) in tiles from the field's corner, held still (a Night Elm melds only if `meld`)
    const put = (k, s, f, x, z, meld = false) => {
      try {
        const u = g.spawnUnit(k, s, f, (best.tx + x) * 2, (best.tz + z) * 2);
        u.stillAt = meld ? -1e9 : g.time;
        return u;
      } catch (err) {
        errs.push(`${f} ${k} side ${s}: ${err.message}`);
      }
    };
    const champs = [
      ['crown', 'lionknight'],
      ['horn', 'oldtusk'],
      ['wild', 'warden'],
      ['wild', 'priestess'],
      ['well', 'councillor'],
      ['coin', 'captain'],
      ['rime', 'hild'],
    ];
    window.__heroPlate = {
      seats() {
        champs.forEach(([f, k], r) => {
          for (let s = 0; s < 8; s++) put(k, s, f, 3 + s * 4.7, 2.2 + r * 2.95);
        });
      },
      scenes() {
        for (const e of g.entities) if (e.kind === 'unit' && e.pos.x > best.tx * 2 - 4 && e.pos.x < (best.tx + FW) * 2 + 4 && e.pos.z > best.tz * 2 - 4 && e.pos.z < (best.tz + FH) * 2 + 4) e.removed = true;
        // each champion packed in a crowd of its own people, two foes of the next people pressing in
        const ring = [[-1.2, -0.7], [0, -1.1], [1.2, -0.7], [-1.5, 0.4], [1.5, 0.4], [-0.7, 1.1], [0.7, 1.1]];
        const kinds = ['melee', 'ranged', 'cavalry', 'melee', 'ranged', 'melee', 'cavalry'];
        ['lionknight', 'oldtusk', 'warden', 'councillor', 'captain', 'hild'].forEach((k, i) => {
          const f = peoples[i],
            cx = 3.5 + i * 6.4,
            cz = 3.5;
          put(k, 0, f, cx, cz);
          ring.forEach(([dx, dz], j) => put(kinds[j], 0, f, cx + dx, cz + dz));
          put('melee', 1, peoples[(i + 1) % 6], cx + 2.5, cz - 0.3);
          put('melee', 1, peoples[(i + 1) % 6], cx + 2.5, cz + 0.8);
        });
        const sel = [];
        const isolde = put('lionknight', 0, 'crown', 3, 10.5);
        sel.push(isolde, put('cavalry', 0, 'crown', 6, 10.5));
        sel.push(put('warg', 8, 'neutral', 10, 10.5));
        put('oldtusk', 1, 'horn', 12.5, 10.5);
        sel.push(put('captain', 1, 'coin', 15, 10.5));
        put('colossus', 0, 'well', 20, 10.5);
        put('tusker', 1, 'horn', 26, 10.5);
        put('warden', 0, 'wild', 30.5, 10.5, true);
        put('priestess', 0, 'wild', 33, 10.5, true);
        put('priestess', 1, 'wild', 35.5, 10.5, true);
        put('ranged', 1, 'wild', 37.5, 10.5, true);
        // and each at the front of its crowd, as it leads a charge: the near arc clear of the bodies behind (the Elms
        // a column on, clear of the Vale's wood, where they would hide)
        [0, 1, 3, 2, 4, 5].forEach((j, i) => {
          const f = peoples[j],
            k = ['lionknight', 'oldtusk', 'warden', 'councillor', 'captain', 'hild'][j],
            cx = 3.5 + i * 6.4,
            cz = 16;
          put(k, 2 + i, f, cx, cz + 1.2);
          ring.forEach(([dx, dz], j) => put(kinds[j], 2 + i, f, cx + dx, cz + dz - 0.8));
        });
        for (const u of sel) if (u) u.setSelected(true);
        g.selection = sel.filter(Boolean);
        const at = g.hud.input.toScreen({ x: isolde.pos.x, y: isolde.pos.y + 1.2, z: isolde.pos.z });
        return { x: at.x, y: at.y, errs: errs.splice(0) };
      },
      // the field on screen, in CSS pixels
      box() {
        const a = g.hud.input.toScreen({ x: best.tx * 2, y: 0, z: best.tz * 2 - 2 }),
          c = g.hud.input.toScreen({ x: (best.tx + FW) * 2, y: 0, z: (best.tz + FH) * 2 + 1 });
        const x = Math.max(0, Math.round(a.x)),
          y = Math.max(0, Math.round(a.y));
        return { x, y, width: Math.min(innerWidth, Math.round(c.x)) - x, height: Math.min(innerHeight, Math.round(c.y)) - y };
      },
    };
    return errs;
  },
  [night, scale, heroes],
);
if (errs.length) console.error(errs.join('\n'));
await p.evaluate(() => game.view.terrain.paintAll());
if (heroes) await p.evaluate(() => document.querySelectorAll('canvas').forEach((c) => c.getBoundingClientRect().width < innerWidth / 2 && (c.style.cssText += ';visibility:hidden !important')));
if (!heroes) {
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/${name}.png` });
  console.log(`${out}/${name}.png`);
} else {
  await p.evaluate(() => __heroPlate.seats());
  await p.waitForTimeout(1500);
  const clip = await p.evaluate(() => __heroPlate.box());
  await p.screenshot({ path: `${out}/${name}-seats.png`, clip });
  const hover = await p.evaluate(() => __heroPlate.scenes());
  if (hover.errs.length) console.error(hover.errs.join('\n'));
  await p.mouse.move(hover.x, hover.y);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/${name}-scenes.png`, clip });
  console.log(`${out}/${name}-{seats,scenes}.png`);
}
await b.close();
