#!/usr/bin/env node
/**
 * The art director's battle captures: a real mixed fight between two peoples (melee, ranged, casters,
 * cavalry, siege, a flyer) beside each side's buildings (one built, one rising, one burning), on any map,
 * by day or night, at 3× and 1×, with the HUD hidden so only the world is judged.
 *
 *   node tools/audit/director.mjs out/ --url http://localhost:5281 [--f crown --e coin] [--map vale] [--night] [--name tag] [--late]
 *
 * `--late` makes it a big late fight: three times the armies. `--seq n` adds n frames of the melee, 0.2 s apart. `--select` selects the local army and a barracks. `--base` also shoots the local base after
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
// `--seq n`: after the three shots, n more at 3× a fifth of a second apart (the melee frame by frame)
const seq = Number(opt('--seq', '0'));
const night = flag('--night'),
  late = flag('--late'),
  select = flag('--select'),
  shootBase = flag('--base');
let name = opt('--name', null);
const out = args[0] ?? 'audit/director';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (err) => console.error('pageerror:', err.message));
// a dev server's hot reload restarts the page when anyone saves a file: hold its socket open and silent
await p.routeWebSocket(/./, () => {});
await p.goto(`${base}/?play=1&f=${f}&e=${e}&d=easy&seed=${seed}&map=${map}`);
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
// only the world: hide every overlay but the canvas
await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });

// named from the peoples actually fighting: a map of more seats deals its own
const named = (sides) => name ?? `${map}-${sides[0]}-${sides[1]}${night ? '-night' : ''}`;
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
  const sides = await p.evaluate(() => [game.players[0].faction, game.players.find((q, t) => t && !game.allied(0, t))?.faction]);
  await p.screenshot({ path: `${out}/${named(sides)}-base.png` });
  console.log(`${out}/${named(sides)}-base.png`);
}

const info = await p.evaluate(
  ([night, late, select]) => {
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
    // on a map of more seats, side 1 may be an ally: fight the first foe instead
    const foe = g.teams().find((t) => t !== 0 && !g.allied(0, t)) ?? 1;
    army(0, left, -1);
    army(foe, right, 1);
    // each side's buildings at the field's edge: one standing, one rising, one burning
    for (const team of [0, foe]) {
      const bx = team === 0 ? best.tx - 6 : best.tx + FW + 2;
      const a = bld('barracks', team, bx, best.tz, true);
      // (a people's own: the Rimeswarm and the Council raise no farm, and a farm spawned for them drew a stranger's)
      const s = bld(['well', 'rime'].includes(g.players[team].faction) ? 'mill' : 'farm', team, bx, best.tz + 5, false);
      if (s) s.progress = 0.45;
      const t = bld('barracks', team, bx, best.tz + 9, true);
      if (t) t.hp = Math.max(1, t.maxHp * 0.25);
    }
    for (const u of g.entities)
      if (u.kind === 'unit' && !u.dead && (u.team === 0 || u.team === foe) && !u.isWorker)
        u.command({ type: 'attackMove', x: W(u.team === 0 ? right : left), z: W(z0 + 4) });
    // `--select`: the local army and its standing barracks selected, as a player's box-drag leaves them
    if (select) {
      const own = g.entities.filter((e) => e.team === 0 && !e.dead && (e.kind === 'unit' || e.key === 'barracks'));
      g.selection = own;
      for (const e of own) e.setSelected(true);
    }
    window.__mid = { x: W(best.tx + FW / 2), z: W(best.tz + FH / 2) };
    g.rig.jumpTo(__mid.x, __mid.z);
    return { best, errs, sides: [g.players[0].faction, g.players[foe].faction] };
  },
  [night, late, select],
);
if (info.errs.length) console.error(info.errs.join('\n'));
name = named(info.sides);
let i = 0;
// (the approach, first contact, and the melee joined)
for (const t of [3.2, 3.3, 3.5]) {
  i++;
  await p.evaluate((t) => {
    game.simulate(t);
    // a jump of seconds outruns the painter's per-frame share (a mere freezing over showed as a ruled
    // square of fresh ice); real frames keep up within a second, so let it catch up as they would
    game.view.terrain.paintAll();
    game.rig.r.setScale(3);
    game.rig.zoom = 3;
    game.rig.jumpTo(__mid.x, __mid.z);
  }, t);
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/${name}-3x-${i}.png` });
  console.log(`${out}/${name}-3x-${i}.png`);
}
for (let j = 1; j <= seq; j++) {
  await p.evaluate(() => {
    game.simulate(0.2);
    game.view.terrain.paintAll();
    game.rig.jumpTo(__mid.x, __mid.z);
  });
  await p.waitForTimeout(150);
  await p.screenshot({ path: `${out}/${name}-seq-${j}.png` });
}
if (seq) console.log(`${out}/${name}-seq-1..${seq}.png`);
await p.evaluate(() => {
  game.rig.r.setScale(1);
  game.rig.zoom = 1;
  game.rig.jumpTo(__mid.x, __mid.z);
});
await p.waitForTimeout(2500);
await p.screenshot({ path: `${out}/${name}-1x.png` });
console.log(`${out}/${name}-1x.png`);
await b.close();
