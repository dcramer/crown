#!/usr/bin/env node
/**
 * How bright is the field, and do the living stand off it, by day, at night and under the ley storm? Staged scenes on
 * the real GPU, the HUD hidden:
 *
 *   node tools/audit/night-read.mjs out/ --url http://localhost:5281 [--maps vale,march,winter] [--scale 4]
 *
 * Each map stages a mixed fight in the open beside each side's standing buildings, held still, and grades it calm,
 * at night, under a raging storm by day and at night, and at a lightning flash's peak by day and at night. Per frame it reports the
 * playfield's mean luma (0–255, the whole canvas, the vignette included) and the shares of it over 240 and 220 (`over240`, `over220`, %),
 * the ground's and the units' mean value, and
 * `figureDE`: each unit body pixel (ink aside) against the mean ground within four art pixels (CIE76 ΔE). Then the
 * local hall's yard by day, at night and in a night storm, at the same zoom.
 * `--bases` also shoots every people's hall and works at night at 4×, to judge its lamps by eye.
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const flag = (n) => {
  const i = args.indexOf(n);
  if (i < 0) return false;
  args.splice(i, 1);
  return true;
};
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5281');
const maps = opt('--maps', 'vale,march,winter').split(',').filter((m) => m && m !== 'none');
const scale = +opt('--scale', '4');
const bases = flag('--bases');
const out = args[0] ?? 'audit/night-read';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const SIDES = { vale: ['crown', 'horn'], march: ['coin', 'wild'], winter: ['rime', 'well'], waste: ['horn', 'crown'] };

async function open(map, f, e) {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (err) => console.error('pageerror:', err.message));
  await p.routeWebSocket(/./, () => {});
  await p.goto(`${base}/?play=1&f=${f}&e=${e}&d=easy&seed=7&map=${map}`);
  await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
  await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
  return p;
}

const save = (path, url) => writeFileSync(path, Buffer.from(url.split(',')[1], 'base64'));

async function stage(p, scale) {
  await p.evaluate((scale) => {
    const g = game;
    g.revealMap(true);
    g.rig.r.setScale(scale);
    g.rig.zoom = scale;
    g.ais.length = 0;
    const hall = g.players[g.localTeam].buildings[0];
    const FW = 24,
      FH = 12;
    let best = null;
    for (let tz = hall.tz - 50; tz < hall.tz + 50; tz += 2)
      for (let tx = hall.tx - 50; tx < hall.tx + 50; tx += 2) {
        let bad = 0;
        for (let z = -2; z < FH + 2; z++) for (let x = -8; x < FW + 8; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
        const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.05;
        if (!best || sc < best.sc) best = { tx, tz, sc };
      }
    const W = (t) => t * 2 + 1;
    const foe = g.teams().find((t) => t !== 0 && !g.allied(0, t)) ?? 1;
    const left = best.tx + 7,
      right = best.tx + FW - 7,
      z0 = best.tz + 2;
    const keys = ['melee', 'melee', 'melee', 'ranged', 'ranged', 'caster', 'cavalry', 'siege', 'worker'];
    const army = (team, x0, dir) => {
      let i = 0;
      for (const k of keys) {
        try {
          g.spawnUnit(k, team, g.players[team].faction, W(x0 + dir * Math.floor(i / 4) * 2), W(z0 + (i % 4) * 2 + (Math.floor(i / 4) % 2)), 0);
        } catch {}
        i++;
      }
    };
    army(0, left, -1);
    army(foe, right, 1);
    for (const team of [0, foe]) {
      const bx = team === 0 ? best.tx - 6 : best.tx + FW + 1;
      try {
        g.spawnBuilding('barracks', team, g.players[team].faction, bx, best.tz, true);
        g.spawnBuilding(['well', 'rime'].includes(g.players[team].faction) ? 'mill' : 'farm', team, g.players[team].faction, bx, best.tz + 6, true);
      } catch {}
    }
    for (const u of g.entities)
      if (u.kind === 'unit' && !u.dead && (u.team === 0 || u.team === foe) && !u.isWorker) u.command({ type: 'attackMove', x: W(u.team === 0 ? right : left), z: W(z0 + 3) });
    window.__mid = { x: W(best.tx + FW / 2), z: W(best.tz + FH / 2) };
    g.simulate(3.5);
    g.view.terrain.paintAll();
    g.rig.jumpTo(__mid.x, __mid.z);
    const sky = g.view.sky;
    sky.boltT = 1e9;
    g.setPaused(true);
  }, scale);
  await p.waitForTimeout(1500);
}

/** Sets the hour and the storm, lets the view settle, and measures the frame. */
async function measure(p, night, storm, flash, img) {
  await p.evaluate(
    ([night, storm]) => {
      const g = game;
      g.time = night ? 360 + 45 + 60 : 100;
      g.weather.tick(0);
      g.weather.storm = storm ? 'raging' : 'calm';
      const sky = g.view.sky;
      sky.stormVis = storm ? 1 : 0;
      sky.flash = 0;
      sky.boltT = 1e9;
      sky.lightT = 0;
    },
    [night, storm],
  );
  await p.waitForTimeout(900);
  return p.evaluate(
    ([storm, flash, img]) => {
      const g = game;
      const sky = g.view.sky;
      sky.stormVis = storm ? 1 : 0;
      sky.flash = flash;
      sky.boltT = 1e9;
      // (what the sky would set this frame: the storm eased in, a flash on top)
      g.renderer.setStorm((storm ? 1 : 0) + flash * 0.8);
      const r = g.renderer;
      const still = r.still();
      const w = r.rtW,
        h = r.rtH,
        s = r.scale;
      const raw = new Uint8Array(w * h * 4);
      r.renderer.readRenderTargetPixels(r.rt, 0, 0, w, h, raw);
      const W2 = still.width;
      const px = still.getContext('2d').getImageData(0, 0, still.width, still.height).data;
      const at = (x, y) => (Math.min(still.height - 1, y * s + (s >> 1)) * W2 + Math.min(W2 - 1, x * s + (s >> 1))) * 4;
      const isUnit = (x, y) => raw[((h - 1 - y) * w + x) * 4 + 3] < 128;
      const lab = (i) => {
        const f = (c) => {
          c /= 255;
          return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        };
        const r = f(px[i]),
          gg = f(px[i + 1]),
          bb = f(px[i + 2]);
        const X = (0.4124 * r + 0.3576 * gg + 0.1805 * bb) / 0.95047,
          Y = 0.2126 * r + 0.7152 * gg + 0.0722 * bb,
          Z = (0.0193 * r + 0.1192 * gg + 0.9505 * bb) / 1.08883;
        const t = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
        return [116 * t(Y) - 16, 500 * (t(X) - t(Y)), 200 * (t(Y) - t(Z))];
      };
      const luma = (i) => 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      let all = 0,
        hot = 0,
        warm = 0;
      for (let i = 0; i < px.length; i += 4) {
        const l = luma(i);
        all += l;
        if (l > 240) hot++;
        if (l > 220) warm++;
      }
      const S = [0, 1, 2, 3].map(() => new Float64Array((w + 1) * (h + 1)));
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const k = (y + 1) * (w + 1) + x + 1;
          const gnd = !isUnit(x, y);
          const L = gnd ? lab(at(x, y)) : [0, 0, 0];
          const v = [L[0], L[1], L[2], gnd ? 1 : 0];
          for (let c = 0; c < 4; c++) S[c][k] = v[c] + S[c][k - 1] + S[c][k - w - 1] - S[c][k - w - 2];
        }
      const box = (c, xa, ya, xb, yb) => S[c][yb * (w + 1) + xb] - S[c][ya * (w + 1) + xb] - S[c][yb * (w + 1) + xa] + S[c][ya * (w + 1) + xa];
      let fn = 0,
        fde = 0,
        un = 0,
        uv = 0,
        gn = 0,
        gv = 0;
      for (let y = 5; y < h - 5; y++)
        for (let x = 5; x < w - 5; x++) {
          const i = at(x, y);
          if (isUnit(x, y)) {
            un++;
            uv += luma(i);
            const A = lab(i);
            const cnt = box(3, x - 4, y - 4, x + 5, y + 5);
            if (A[0] > 14 && cnt >= 8) {
              fde += Math.hypot(A[0] - box(0, x - 4, y - 4, x + 5, y + 5) / cnt, A[1] - box(1, x - 4, y - 4, x + 5, y + 5) / cnt, A[2] - box(2, x - 4, y - 4, x + 5, y + 5) / cnt);
              fn++;
            }
          } else {
            gn++;
            gv += luma(i);
          }
        }
      return {
        mean: +(all / (px.length / 4)).toFixed(1),
        over240: +((100 * hot) / (px.length / 4)).toFixed(2),
        over220: +((100 * warm) / (px.length / 4)).toFixed(2),
        ground: +(gv / gn).toFixed(1),
        units: +(uv / (un || 1)).toFixed(1),
        figureDE: +(fde / (fn || 1)).toFixed(1),
        img: img ? still.toDataURL('image/png') : null,
      };
    },
    [storm, flash, img],
  );
}

const results = {};
const CONDS = [
  ['day', false, false, 0],
  ['night', true, false, 0],
  ['daystorm', false, true, 0],
  ['dayflash', false, true, 1],
  ['nightstorm', true, true, 0],
  ['nightflash', true, true, 1],
];
for (const map of maps) {
  const [f, e] = SIDES[map] ?? ['crown', 'horn'];
  const p = await open(map, f, e);
  await stage(p, scale);
  for (const [name, night, storm, flash] of CONDS) {
    const m = await measure(p, night, storm, flash, true);
    save(`${out}/${map}-${name}-${scale}x.png`, m.img);
    delete m.img;
    results[`${map}-${name}`] = m;
    console.log(map, name, JSON.stringify(m));
  }
  // the night and the night storm at 1×, the whole field
  await p.evaluate(() => {
    game.rig.r.setScale(1);
    game.rig.zoom = 1;
    game.rig.jumpTo(__mid.x, __mid.z);
  });
  await p.waitForTimeout(1200);
  for (const [name, night, storm] of [['night', true, false], ['nightstorm', true, true]]) {
    const m = await measure(p, night, storm, 0, true);
    save(`${out}/${map}-${name}-1x.png`, m.img);
    delete m.img;
    results[`${map}-${name}-1x`] = m;
    console.log(map, name, '1x', JSON.stringify(m));
  }
  // the local hall and its yard (roads, works, workers) at the battle's own zoom: a base, where the review's dark shots were
  await p.evaluate((scale) => {
    const g = game;
    g.rig.r.setScale(scale);
    g.rig.zoom = scale;
    const hall = g.players[g.localTeam].buildings[0];
    g.rig.jumpTo(hall.pos.x, hall.pos.z + 4);
  }, scale);
  await p.waitForTimeout(1200);
  for (const [name, night, storm] of [['day', false, false], ['night', true, false], ['nightstorm', true, true]]) {
    const m = await measure(p, night, storm, 0, true);
    save(`${out}/${map}-base-${name}-${scale}x.png`, m.img);
    delete m.img;
    results[`${map}-base-${name}`] = m;
    console.log(map, 'base', name, JSON.stringify(m));
  }
  await p.close();
}

if (bases)
  for (const [f, e] of [['crown', 'horn'], ['horn', 'crown'], ['wild', 'coin'], ['coin', 'wild'], ['well', 'rime'], ['rime', 'well']]) {
    const p = await open('vale', f, e);
    await p.evaluate(() => {
      const g = game;
      g.revealMap(true);
      g.ais.length = 0;
      const me = g.players[g.localTeam];
      const hall = me.buildings[0];
      const keys = ['barracks', ['well', 'rime'].includes(me.faction) ? 'mill' : 'farm', 'smith'];
      let i = 0;
      for (const k of keys) {
        try {
          g.spawnBuilding(k, g.localTeam, me.faction, hall.tx - 8 + i * 6, hall.tz + 7, true);
        } catch {}
        i++;
      }
      g.simulate(1);
      g.time = 360 + 45 + 60;
      g.weather.tick(0);
      g.view.terrain.paintAll();
      g.rig.jumpTo(hall.pos.x, hall.pos.z + 6);
    });
    await p.waitForTimeout(2500);
    await p.screenshot({ path: `${out}/base-${f}-night-4x.png` });
    console.log(`${out}/base-${f}-night-4x.png`);
    // and at 1×: each lamp should still read as a point with its pool
    await p.evaluate(() => {
      const hall = game.players[game.localTeam].buildings[0];
      game.rig.r.setScale(1);
      game.rig.zoom = 1;
      game.rig.jumpTo(hall.pos.x, hall.pos.z + 6);
    });
    await p.waitForTimeout(1500);
    await p.screenshot({ path: `${out}/base-${f}-night-1x.png` });
    await p.close();
  }

writeFileSync(`${out}/night-read.json`, JSON.stringify(results, null, 2));
await b.close();
