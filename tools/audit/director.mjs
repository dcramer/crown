#!/usr/bin/env node
/**
 * The art director's battle captures: a real mixed fight between two peoples (melee, ranged, casters,
 * cavalry, siege, a flyer) beside each side's buildings (one built, one rising, one burning), on any map,
 * by day or night, at 3× and 1×, with the HUD hidden so only the world is judged.
 *
 *   node tools/audit/director.mjs out/ --url http://localhost:5281 [--f crown --e coin] [--map vale] [--night] [--name tag] [--late]
 *
 * `--late` makes it a big late fight: three times the armies. `--base` also shoots the local base after
 * a spectated four-minute AI start. Writes `<name>-3x-{1,2,3}.png` and `<name>-1x.png`.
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
const flag = (n) => {
  const i = args.indexOf(n);
  if (i < 0) return false;
  args.splice(i, 1);
  return true;
};
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5281');
const f = opt('--f', 'crown'),
  e = opt('--e', 'horn'),
  map = opt('--map', 'vale'),
  seed = opt('--seed', '7');
const night = flag('--night'),
  late = flag('--late'),
  shootBase = flag('--base');
const name = opt('--name', `${map}-${f}-${e}${night ? '-night' : ''}`);
const out = args[0] ?? 'audit/director';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (err) => console.error('pageerror:', err.message));
await p.goto(`${base}/?play=1&f=${f}&e=${e}&d=easy&seed=${seed}&map=${map}`);
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
// only the world: hide every overlay but the canvas
await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });

if (shootBase) {
  await p.evaluate(() => {
    game.revealMap(true);
    game.simulate(240);
    game.rig.r.setScale(3);
    game.rig.zoom = 3;
    const hall = game.players[game.localTeam].buildings.find((x) => x.key === 'hall' || x.def?.seat) ?? game.players[game.localTeam].buildings[0];
    game.rig.jumpTo(hall.pos.x, hall.pos.z + 4);
  });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/${name}-base.png` });
  console.log(`${out}/${name}-base.png`);
}

const info = await p.evaluate(
  ([night, late]) => {
    const g = game;
    g.revealMap(true);
    g.rig.r.setScale(3);
    g.rig.zoom = 3;
    if (night) {
      g.time = 360 + 45 + 60;
      g.weather.tick(0);
    }
    const me = g.players[g.localTeam];
    const hall = me.buildings[0];
    const FW = late ? 40 : 28,
      FH = late ? 20 : 14;
    let best = null;
    for (let tz = hall.tz - 50; tz < hall.tz + 50; tz += 2)
      for (let tx = hall.tx - 50; tx < hall.tx + 50; tx += 2) {
        let bad = 0;
        for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
        const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.05;
        if (!best || sc < best.sc) best = { tx, tz, sc };
      }
    const W = (t) => t * 2 + 1;
    const errs = [];
    const mk = (k, team, tx, tz) => {
      try {
        return g.spawnUnit(k, team, g.players[team].faction, W(tx), W(tz), 0);
      } catch (err) {
        errs.push(`${k}/${g.players[team].faction}: ${err.message}`);
      }
    };
    const bld = (k, team, tx, tz, done) => {
      try {
        return g.spawnBuilding(k, team, g.players[team].faction, tx, tz, done);
      } catch (err) {
        errs.push(`bld ${k}/${g.players[team].faction}: ${err.message}`);
      }
    };
    const left = best.tx + 4,
      right = best.tx + FW - 4,
      z0 = best.tz + 3;
    const keys = ['melee', 'melee', 'melee', 'melee', 'ranged', 'ranged', 'ranged', 'caster', 'cavalry', 'cavalry', 'siege', 'air', 'worker'];
    const reps = late ? 3 : 1;
    const army = (team, x0, dir) => {
      let i = 0;
      for (let r = 0; r < reps; r++) for (const k of keys) {
        mk(k, team, x0 + dir * (Math.floor(i / 5) * 2), z0 + (i % 5) * 2 + (Math.floor(i / 5) % 2));
        i++;
      }
    };
    army(0, left, -1);
    army(1, right, 1);
    // each side's buildings at the field's edge: one standing, one rising, one burning
    const bk = ['barracks', 'farm', 'tower'];
    for (const team of [0, 1]) {
      const bx = team === 0 ? best.tx - 6 : best.tx + FW + 2;
      const a = bld('barracks', team, bx, best.tz, true);
      const s = bld('farm', team, bx, best.tz + 5, false);
      if (s) s.progress = 0.45;
      const t = bld('barracks', team, bx, best.tz + 9, true);
      if (t) t.hp = Math.max(1, t.maxHp * 0.25);
    }
    for (const u of g.entities)
      if (u.kind === 'unit' && !u.dead && (u.team === 0 || u.team === 1) && !u.isWorker)
        u.command({ type: 'attackMove', x: W(u.team === 0 ? right : left), z: W(z0 + 4) });
    window.__mid = { x: W(best.tx + FW / 2), z: W(best.tz + FH / 2) };
    g.rig.jumpTo(__mid.x, __mid.z);
    return { best, errs };
  },
  [night, late],
);
if (info.errs.length) console.error(info.errs.join('\n'));
let i = 0;
for (const t of [3.2, 1.8, 2.5]) {
  i++;
  await p.evaluate((t) => {
    game.simulate(t);
    game.rig.r.setScale(3);
    game.rig.zoom = 3;
    game.rig.jumpTo(__mid.x, __mid.z);
  }, t);
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/${name}-3x-${i}.png` });
  console.log(`${out}/${name}-3x-${i}.png`);
}
await p.evaluate(() => {
  game.rig.r.setScale(1);
  game.rig.zoom = 1;
  game.rig.jumpTo(__mid.x, __mid.z);
});
await p.waitForTimeout(2500);
await p.screenshot({ path: `${out}/${name}-1x.png` });
console.log(`${out}/${name}-1x.png`);
await b.close();
