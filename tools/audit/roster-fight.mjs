#!/usr/bin/env node
/**
 * One people's whole roster (src/pixel/artcheck.ts ROSTER: the nine kinds and its champions and specials) in a real
 * fight against another's, on the real GPU with the HUD hidden: the two armies drawn up (with `<name>-lineup.json`,
 * every unit's key and where it stands on screen, for a labelled key), then contact and the melee at 3×, and the
 * melee at 1×. For judging each unit's silhouette, its read at 1× and its team colour in a fight.
 *
 *   node tools/audit/roster-fight.mjs out/ --url http://localhost:5461 --f wild --e well [--map vale] [--night] [--seq n]
 *
 * Writes `<f>-<e>[-night]-{lineup,contact,melee}-3x.png`, `-melee-1x.png`, `-lineup.json`, `-mid.json` (the field's
 * middle on screen in each shot) and with --seq n,
 * n more 3× frames a tenth of a second apart (the melee in motion).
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
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5461');
const f = opt('--f', 'crown'),
  e = opt('--e', 'horn'),
  map = opt('--map', 'vale');
const seq = Number(opt('--seq', '0'));
const night = flag('--night');
const out = args[0] ?? 'audit/roster-fight';
const name = `${f}-${e}${night ? '-night' : ''}`;
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (err) => console.error('pageerror:', err.message));
await p.routeWebSocket(/./, () => {});
await p.goto(`${base}/?play=1&f=${f}&e=${e}&d=easy&seed=7&map=${map}`);
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });

const info = await p.evaluate(
  async ([night]) => {
    const { ROSTER } = await import('/src/pixel/artcheck.ts');
    const g = game;
    g.revealMap(true);
    g.rig.r.setScale(3);
    g.rig.zoom = 3;
    if (night) {
      g.time = 360 + 45 + 60;
      g.weather.tick(0);
    }
    const hall = g.players[g.localTeam].buildings[0];
    const FW = 30,
      FH = 14;
    let best = null;
    for (let tz = hall.tz - 50; tz < hall.tz + 50; tz += 2)
      for (let tx = hall.tx - 50; tx < hall.tx + 50; tx += 2) {
        let bad = 0;
        for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
        const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.05;
        if (!best || sc < best.sc) best = { tx, tz, sc };
      }
    const W = (t) => t * 2 + 1;
    const foe = g.teams().find((t) => t !== 0 && !g.allied(0, t)) ?? 1;
    // the line in front, the shot behind it, the engines at the back; the core kinds doubled or tripled
    const COUNT = { melee: 3, ranged: 3, cavalry: 2, caster: 2, sapper: 2 };
    const RANK = { melee: 0, cavalry: 0, sapper: 1, worker: 1, scout: 1, ranged: 2, caster: 3, air: 3, siege: 4 };
    const errs = [];
    const army = (team, x0, dir) => {
      const keys = ROSTER[g.players[team].faction].flatMap((k) => Array(COUNT[k] ?? 1).fill(k));
      keys.sort((a, b) => (RANK[a] ?? 2) - (RANK[b] ?? 2));
      keys.forEach((k, i) => {
        try {
          g.spawnUnit(k, team, g.players[team].faction, W(x0 - dir * Math.floor(i / 6) * 1.5), W(best.tz + 2 + (i % 6) * 1.6 + (Math.floor(i / 6) % 2) * 0.8), dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        } catch (err) {
          errs.push(`${k}: ${err.message}`);
        }
      });
    };
    const left = best.tx + 9,
      right = best.tx + FW - 9;
    army(0, left, 1);
    army(foe, right, -1);
    g.simulate(0.3);
    window.__mid = { x: W(best.tx + FW / 2), z: W(best.tz + FH / 2) - 1 };
    window.__foe = foe;
    g.rig.jumpTo(__mid.x, __mid.z);
    return { errs, foe };
  },
  [night],
);
if (info.errs.length) console.error(info.errs.join('\n'));

const settle = async () => {
  await p.evaluate(() => {
    game.view.terrain.paintAll();
    game.rig.jumpTo(__mid.x, __mid.z);
  });
  await p.waitForTimeout(400);
};
// where the field's middle lands on screen in each shot (the camera stops at the map's edge, most at 1×)
const at = {};
const shot = async (tag) => {
  at[tag] = await p.evaluate(() => {
    const g = game,
      r = g.renderer,
      v = g.camera.position.clone().set(__mid.x, 0, __mid.z).project(g.camera);
    return { x: Math.round((v.x * 0.5 + 0.5) * r.rtW * r.scale), y: Math.round((-v.y * 0.5 + 0.5) * r.rtH * r.scale) };
  });
  await p.screenshot({ path: `${out}/${name}-${tag}.png` });
  console.log(`${out}/${name}-${tag}.png`);
};
await settle();
await shot('lineup-3x');
// every unit's key and where it stands on screen, for the sheet's labels
const lineup = await p.evaluate(() => {
  const g = game,
    r = g.renderer,
    v = g.camera.position.clone();
  return g.entities
    .filter((u) => u.kind === 'unit' && !u.dead && (u.team === 0 || u.team === __foe))
    .map((u) => {
      v.set(u.pos.x, u.pos.y, u.pos.z).project(g.camera);
      return { key: u.key, team: u.team, x: Math.round((v.x * 0.5 + 0.5) * r.rtW * r.scale), y: Math.round((-v.y * 0.5 + 0.5) * r.rtH * r.scale) };
    });
});
writeFileSync(`${out}/${name}-lineup.json`, JSON.stringify(lineup));
await p.evaluate(() => {
  const W = (t) => t;
  for (const u of game.entities)
    if (u.kind === 'unit' && !u.dead && (u.team === 0 || u.team === __foe) && !u.isWorker) u.command({ type: 'attackMove', x: W(__mid.x + (u.team === 0 ? 30 : -30)), z: W(__mid.z) });
});
for (const [t, tag] of [
  [3.4, 'contact-3x'],
  [2.2, 'melee-3x'],
]) {
  await p.evaluate((t) => game.simulate(t), t);
  await settle();
  await shot(tag);
}
// the same moment at 1×: held still (the frame loop poses nothing while paused, and the fight doesn't run on)
await p.evaluate(() => {
  game.setPaused(true);
  game.rig.r.setScale(1);
  game.rig.zoom = 1;
});
await settle();
await p.waitForTimeout(2000);
await shot('melee-1x');
await p.evaluate(() => {
  game.setPaused(false);
  game.rig.r.setScale(3);
  game.rig.zoom = 3;
});
for (let j = 1; j <= seq; j++) {
  await p.evaluate(() => game.simulate(0.1));
  await settle();
  await shot(`seq-${String(j).padStart(2, '0')}`);
}
writeFileSync(`${out}/${name}-mid.json`, JSON.stringify(at));
await b.close();
