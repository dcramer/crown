#!/usr/bin/env node
/**
 * Each people's ground roster marching in a column across open ground, on the real GPU with the HUD hidden: the frame
 * loop stopped and stepped by hand, so every shot is exactly `--step` seconds of sim and view apart and the walk's
 * frames land as they would at that frame rate. The camera holds still, so a planted foot holds its place on the
 * ground and a sliding one drifts. Then the crowd: thirty of the line sent to one point, where they arrive and jostle,
 * and how many of them are drawn walking once they're there (a jostled crowd that shuffles reads as nervous).
 *
 *   node tools/audit/walk-seq.mjs out/ --url http://localhost:5461 [--f crown,horn] [--frames 8] [--step 0.0667] [--scale 3]
 *
 * Writes `<people>-walk-<batch>-NN.png`, `<people>-walk.json` (each unit's batch and place on screen) and prints the crowd's numbers.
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
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5461');
const only = opt('--f', 'crown,horn,wild,well,coin,rime');
const frames = Number(opt('--frames', '8'));
const step = Number(opt('--step', String(1 / 15)));
const scale = Number(opt('--scale', '3'));
const out = args[0] ?? 'audit/walk';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

for (const f of only.split(',')) {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (err) => console.error('pageerror:', err.message));
  await p.routeWebSocket(/./, () => {});
  await p.goto(`${base}/?play=1&f=${f}&e=${f === 'horn' ? 'crown' : 'horn'}&d=easy&seed=7&map=vale`);
  await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
  await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
  const info = await p.evaluate(
    async ([scale]) => {
      const { ROSTER } = await import('/src/pixel/artcheck.ts');
      const { UNITS } = await import('/src/core/defs.ts');
      const g = game;
      g.revealMap(true);
      g.rig.r.setScale(scale);
      g.rig.zoom = scale;
      g.stop();
      const hall = g.players[g.localTeam].buildings[0];
      const FW = 40,
        FH = 20;
      let best = null;
      for (let tz = hall.tz - 60; tz < hall.tz + 60; tz += 2)
        for (let tx = hall.tx - 60; tx < hall.tx + 60; tx += 2) {
          let bad = 0;
          for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
          const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.05;
          if (!best || sc < best.sc) best = { tx, tz, sc };
        }
      return { best, keys: ROSTER[g.players[0].faction].filter((k) => UNITS[k].domain !== 'air') };
    },
    [scale],
  );
  // five at a time, three and a half tiles apart, so no unit's cut holds its neighbour
  const at = [];
  for (let b0 = 0; b0 < info.keys.length; b0 += 5) {
    const keys = info.keys.slice(b0, b0 + 5);
    const placed = await p.evaluate(
      ([best, keys]) => {
        const g = game;
        const W = (t) => t * 2 + 1;
        for (const u of window.__units ?? []) u.dispose();
        const units = keys.map((k, i) => g.spawnUnit(k, 0, g.players[0].faction, W(best.tx + 2), W(best.tz + 2 + i * 3.5), Math.PI / 2));
        // every one at its own pace (a group move would march them at the slowest's)
        for (const u of units) u.command({ type: 'move', x: W(best.tx + 38), z: u.pos.z });
        g.simulate(1.4);
        const r = g.renderer;
        g.rig.jumpTo(W(best.tx + 2) + 7, W(best.tz + 2 + 7));
        for (let i = 0; i < 4; i++) g.frame(0);
        const v = g.camera.position.clone();
        window.__units = units;
        return units.map((u) => {
          v.set(u.pos.x, u.pos.y, u.pos.z).project(g.camera);
          return { key: u.key, x: Math.round((v.x * 0.5 + 0.5) * r.rtW * r.scale), y: Math.round((-v.y * 0.5 + 0.5) * r.rtH * r.scale) };
        });
      },
      [info.best, keys],
    );
    at.push(...placed.map((a) => ({ ...a, shot: b0 / 5 })));
    for (let j = 0; j < frames; j++) {
      await p.evaluate((step) => {
        game.simulate(step, step / 2);
        game.frame(step / 2);
        game.frame(step / 2);
      }, step);
      await p.screenshot({ path: `${out}/${f}-walk-${b0 / 5}-${String(j).padStart(2, '0')}.png` });
    }
  }
  writeFileSync(`${out}/${f}-walk.json`, JSON.stringify(at));
  // the crowd: thirty of the line sent to one point; after they arrive, how often each is drawn in a walk frame
  const crowd = await p.evaluate(async ([best]) => {
    const S = await import('/src/pixel/sprites.ts');
    const A = await import('/src/pixel/artcheck.ts');
    const g = game;
    for (const u of window.__units) u.dispose();
    g.simulate(1);
    const W = (t) => t * 2 + 1;
    const f = g.players[0].faction;
    const men = Array.from({ length: 30 }, (_, i) => g.spawnUnit('melee', 0, f, W(best.tx + 4 + (i % 6) * 1.2), W(best.tz + 4 + Math.floor(i / 6) * 1.2), Math.PI / 2));
    for (const u of men) u.command({ type: 'move', x: W(best.tx + 12), z: W(best.tz + 6) });
    const walk = A.strips(S.unitFrames(f, 'melee', 0)).walk;
    let walking = 0,
      flips = 0,
      samples = 0,
      simMoving = 0;
    const last = new Map();
    // arrive (about 6 s at a march), then watch them stand 4 s at 30 frames a second
    for (let t = 0; t < 10; t += 1 / 30) {
      g.simulate(1 / 30, 1 / 30);
      g.frame(1 / 30);
      if (t < 6) continue;
      for (const u of men) {
        const s = g.view.look(u)?.model.sprite;
        if (!s) continue;
        samples++;
        const w = s.col >= walk.start && s.col < walk.start + walk.n;
        if (w) walking++;
        if (u.anim.moving) simMoving++;
        if (last.has(u) && last.get(u) !== s.col) flips++;
        last.set(u, s.col);
      }
    }
    return { samples, walking, simMoving, flipsPerUnitSec: +(flips / 30 / 4).toFixed(2) };
  }, [info.best]);
  console.log(f, `crowd at rest: drawn walking ${((100 * crowd.walking) / crowd.samples).toFixed(1)}% of unit-frames (sim says moving ${((100 * crowd.simMoving) / crowd.samples).toFixed(1)}%), frame changes ${crowd.flipsPerUnitSec} a unit a second`);
  await p.close();
}
await b.close();
