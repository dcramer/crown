#!/usr/bin/env node
/**
 * Every people's base side by side, in a real game under the real grade: its HQ as dealt (`start`) and one mid-game
 * plot laid out the same for all six (`mid`: the second-tier seat and six works), by day and at night, units hidden.
 * Each shot is taken again with the base's buildings lifted off (`-bare`), so tools/audit/base-sheet.py can measure
 * the buildings against the ground they stand on.
 *
 *   node tools/audit/base-plate.mjs out/ [--url http://localhost:5458] [--maps vale,mire] [--scales 1,3,4] [--only coin]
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
const base = opt('--url', 'http://localhost:5458');
const maps = opt('--maps', 'vale,mire').split(',');
const scales = opt('--scales', '1,3,4').split(',').map(Number);
const only = opt('--only', 'crown,horn,wild,well,rime,coin').split(',');
const out = args[0] ?? 'audit/base';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

/** The mid-game plot, in tiles from its corner: the same for every people, with a stand-in where one lacks a work. */
const PLOT = { w: 17, h: 10 };
const LAYOUT = [
  ['keep', 0, 1],
  ['barracks', 5, 0],
  ['smith', 9, 0],
  ['mill', 13, 0],
  ['tower', 0, 6],
  ['farm', 3, 6],
  ['farm', 5, 7],
  ['stables', 8, 5],
  ['workshop', 12, 5],
];
const STAND_IN = { well: { farm: 'conduit' }, rime: { farm: null }, wild: { workshop: 'aviary' } };
/** What to keep round each subject, in tiles: its centre and size. */
const VIEW = { start: { w: 9, h: 8 }, mid: { w: PLOT.w + 2, h: PLOT.h + 4 } };

for (const map of maps)
  for (const f of only) {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    p.on('pageerror', (err) => console.error('pageerror:', err.message));
    const foe = f === 'crown' ? 'horn' : 'crown';
    await p.goto(`${base}/?play=1&f=${f}&e=${foe}&d=easy&seed=7&map=${map}`);
    await p.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 100 });
    await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
    const at = await p.evaluate(
      ([f, LAYOUT, STAND_IN, PLOT]) => {
        const g = game;
        g.setPaused(true);
        g.revealMap(true);
        g.view.terrain.paintAll();
        const hall = g.players[g.localTeam].buildings.find((x) => x.key === 'hall');
        // the most open plot near home, clear of every building
        let best = null;
        for (let tz = hall.tz - 30; tz < hall.tz + 30; tz += 2)
          for (let tx = hall.tx - 30; tx < hall.tx + 30; tx += 2) {
            let bad = 0;
            for (let z = -2; z < PLOT.h; z++) for (let x = -1; x < PLOT.w + 1; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
            for (const o of g.entities) if (o.kind === 'building' && o.tx + o.size > tx - 3 && o.tx < tx + PLOT.w + 3 && o.tz + o.size > tz - 5 && o.tz < tz + PLOT.h + 3) bad += 400;
            const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.1;
            if (!best || sc < best.sc) best = { tx, tz, sc };
          }
        const mid = [];
        for (const [k0, x, z] of LAYOUT) {
          const k = STAND_IN[f]?.[k0] === undefined ? k0 : STAND_IN[f][k0];
          if (!k) continue;
          try {
            mid.push(g.spawnBuilding(k, g.localTeam, f, best.tx + x, best.tz + z, true));
          } catch (e) {
            console.warn(f, k, e.message);
          }
        }
        // (the fog takes the reveal on its next step)
        g.simulate(0.2);
        // every unit stood off in the far corner, out of the shots (a capture-only move: nothing steps after it)
        const far = { x: hall.tx < 128 ? 509 : 3, z: hall.tz < 128 ? 509 : 3 };
        for (const u of g.entities) if (u.kind === 'unit') (u.pos.x = far.x), (u.pos.z = far.z);
        window.__base = { start: [hall], mid };
        return {
          start: { x: hall.tx + 2, z: hall.tz + 2 },
          mid: { x: best.tx + PLOT.w / 2, z: best.tz + PLOT.h / 2 - 1 },
        };
      },
      [f, LAYOUT, STAND_IN, PLOT],
    );
    for (const night of [false, true]) {
      await p.evaluate((night) => {
        game.time = night ? 465 : 120;
        game.weather.tick(0);
      }, night);
      for (const s of scales)
        for (const scene of ['start', 'mid']) {
          const c = at[scene];
          await p.evaluate(
            ([s, c]) => {
              game.rig.r.setScale(s);
              game.rig.zoom = s;
              game.rig.jumpTo(c.x * 2, c.z * 2);
            },
            [s, c],
          );
          await p.waitForTimeout(400);
          const off = await p.evaluate((c) => ({ x: (c.x * 2 - game.rig.focus.x) * 8, y: (c.z * 2 - game.rig.focus.z) * 8 }), c);
          const v = VIEW[scene];
          const w = Math.min(1920, v.w * 16 * s),
            h = Math.min(1080, v.h * 16 * s);
          const clip = { x: Math.max(0, Math.min(1920 - w, 960 + off.x * s - w / 2)), y: Math.max(0, Math.min(1080 - h, 540 + off.y * s - h / 2 - 16 * s)), width: w, height: h };
          const tag = `${map}-${f}-${scene}-${s}x-${night ? 'night' : 'day'}`;
          await p.screenshot({ path: `${out}/${tag}.png`, clip });
          if (process.env.FULL) await p.screenshot({ path: `${out}/${tag}-full.png` });
          // the same view with the base's buildings lifted off the scene (their light pools stay on the ground)
          if (s === 3) {
            await p.evaluate((scene) => {
              window.__lifted = window.__base[scene].map((e) => {
                const r = game.view.look(e).model.root;
                const parent = r.parent;
                parent.remove(r);
                return [r, parent];
              });
            }, scene);
            await p.waitForTimeout(250);
            await p.screenshot({ path: `${out}/${tag}-bare.png`, clip });
            await p.evaluate(() => window.__lifted.forEach(([r, parent]) => parent.add(r)));
          }
          console.log(tag);
        }
    }
    await p.close();
  }
await b.close();
