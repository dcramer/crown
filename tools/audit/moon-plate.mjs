#!/usr/bin/env node
/**
 * The Night Elms' moonlight and Shademeld, staged on the real GPU with the HUD hidden (round 13, the Elms / Rimeswarm
 * palette split). The game is paused and stepped by hand and Math.random seeded, so two builds stage the same scenes.
 *
 *  - meld:      at night, the Elms' roster in plain sight over the same roster in Shademeld, and three Elms side by
 *               side, one melded, one selected, one under the pointer (the owner must tell hidden from selected);
 *  - family:    the moonlight family: Whisps, a Moonwell, a Hauntress's glaive, a Whisp's Detonate, a glaive's leap
 *               and a wave of Starfell, caught as they burst;
 *  - starfell:  a Priestess calls Starfell over the Night Elms and the Rimeswarm at it, frames through the dark sky and
 *               the falling stars, on the Vale and the Winterfold.
 *
 *   node tools/audit/moon-plate.mjs <out dir> --url http://localhost:5463 [--only meld,family,starfell] [--scales 1,3]
 *
 * Writes `<scene>-<map>-<day|night>-<scale>x-f<n>.png` (1920×1080) and beside each a `.json`: where the scene's middle
 * is on screen, for cropping.
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { browserPath } from '../smoke/serve.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const base = opt('--url', 'http://localhost:5463');
const only = opt('--only', 'meld,family,starfell').split(',');
const scales = opt('--scales', '1,3').split(',').map(Number);
const out = args[0] ?? 'audit/moon-plate';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ executablePath: browserPath(), args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

/** A page on `map`, paused, the map revealed, at `scale`, by day or at night; an open patch of ground found near its middle. */
async function stage(map, night, scale) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));
  await page.routeWebSocket(/./, () => {});
  await page.goto(`${base}/?play=1&f=wild&e=rime&d=normal&map=${map}&seed=4242`);
  await page.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 50 });
  await page.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
  await page.evaluate(
    ([night, scale]) => {
      const g = window.game;
      g.revealMap(true);
      g.setPaused(true);
      g.ais.length = 0;
      g.terrain.paintAll();
      g.rig.setZoom(scale);
      if (night) {
        g.time = 360 + 45 + 60;
        g.weather.tick(0);
      }
      let s = 12345;
      Math.random = () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296;
      // an open block of 30 × 16 tiles nearest the map's middle, clear of every building
      const N = g.map.w ?? 256;
      const halls = g.entities.filter((e) => e.kind === 'building').map((b) => [b.tx, b.tz]);
      let best = null;
      for (let tz = 10; tz < N - 26; tz += 2)
        for (let tx = 10; tx < N - 40; tx += 2) {
          if (halls.some(([x, z]) => Math.abs(x - tx - 15) < 30 && Math.abs(z - tz - 8) < 22)) continue;
          let bad = 0;
          for (let z = 0; z < 16; z++) for (let x = 0; x < 30; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
          const d = bad * 1000 + Math.hypot(tx + 15 - N / 2, tz + 8 - N / 2);
          if (!best || d < best.d) best = { d, tx, tz };
        }
      // everyone else off the field
      for (const e of g.entities) if (e.kind === 'unit') ((e.pos.x = 3), (e.pos.z = 3));
      window.__C = { x: (best.tx + 15) * 2, z: (best.tz + 8) * 2 };
    },
    [night, scale],
  );
  return page;
}
/** A shot, and beside it where the staged scene's middle is on screen (for cropping a sheet). */
async function shot(page, name) {
  await page.screenshot({ path: `${out}/${name}.png` });
  const at = await page.evaluate(() => {
    const g = window.game,
      C = window.__C;
    const v = g.camera.position.clone().set(C.x, g.map.heightAt(C.x, C.z), C.z).project(g.camera);
    return [Math.round((v.x * 0.5 + 0.5) * innerWidth), Math.round((-v.y * 0.5 + 0.5) * innerHeight)];
  });
  writeFileSync(`${out}/${name}.json`, JSON.stringify(at));
}
const frame = (page, dt) =>
  page.evaluate(async (dt) => {
    if (dt) window.game.simulate(dt);
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
  }, dt);
/** A few frames run (a unit spawned while paused is never posed), then held still. */
const settle = (page) =>
  page.evaluate(async () => {
    const g = window.game;
    g.setPaused(false);
    await new Promise((ok) => {
      let n = 0;
      const tick = () => (++n >= 12 ? ok() : requestAnimationFrame(tick));
      requestAnimationFrame(tick);
    });
    g.setPaused(true);
  });

async function meld(scale) {
  const page = await stage('vale', true, scale);
  const hover = await page.evaluate(() => {
    const g = window.game,
      C = window.__C;
    const keys = ['worker', 'melee', 'ranged', 'caster', 'cavalry', 'siege', 'priestess', 'warden'];
    const plain = [],
      hidden = [];
    keys.forEach((k, i) => {
      const x = C.x - 21 + i * 6;
      plain.push(g.spawnUnit(k, 0, 'wild', x, C.z - 7, Math.PI * 0.25));
      hidden.push(g.spawnUnit(k, 0, 'wild', x, C.z, Math.PI * 0.25));
    });
    // the check: melded, selected, under the pointer, for a Sentinel and a Hauntress
    const trio = [];
    for (const [j, k] of ['ranged', 'cavalry'].entries())
      for (let i = 0; i < 3; i++) trio.push(g.spawnUnit(k, 0, 'wild', C.x - 9 + i * 5 + j * 18, C.z + 8, Math.PI * 0.25));
    const melded = [...hidden, trio[0], trio[3]];
    for (const u of g.entities.filter((e) => e.kind === 'unit' && e.faction === 'wild')) {
      const m = melded.includes(u);
      u.stillAt = m ? -1e6 : g.time + 1e6;
      u.revealUntil = m ? -1 : g.time + 1e6;
    }
    for (const u of [trio[1], trio[4]]) u.setSelected(true);
    g.selection = [trio[1], trio[4]];
    g.rig.jumpTo(C.x, C.z + 1);
    return [trio[2].id, trio[5].id];
  });
  await settle(page);
  await frame(page);
  // the pointer on the third of the first trio (its bars and name show), then the second's
  const at = async (id) =>
    page.evaluate((id) => {
      const g = window.game,
        u = g.entities.find((e) => e.id === id);
      const v = g.camera.position.clone().set(u.pos.x, u.pos.y + 0.8, u.pos.z).project(g.camera);
      return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight];
    }, id);
  for (const [n, id] of hover.entries()) {
    const [x, y] = await at(id);
    await page.mouse.move(x, y);
    await frame(page);
    await frame(page);
    await shot(page, `meld-vale-night-${scale}x-f${n}`);
  }
  await page.close();
}

async function family(scale, night) {
  const page = await stage('vale', night, scale);
  await page.evaluate(() => {
    const g = window.game,
      C = window.__C;
    g.spawnBuilding('farm', 0, 'wild', Math.floor((C.x - 18) / 2), Math.floor((C.z - 6) / 2), true);
    for (let i = 0; i < 3; i++) g.spawnUnit('worker', 0, 'wild', C.x - 6 + i * 2.5, C.z - 4 + (i % 2), Math.PI * (0.25 + i * 0.5));
    g.spawnUnit('cavalry', 0, 'wild', C.x + 3, C.z - 3, Math.PI * 0.5);
    g.spawnUnit('cavalry', 0, 'wild', C.x + 8, C.z - 3, Math.PI * 0.25);
    g.spawnUnit('priestess', 0, 'wild', C.x + 14, C.z - 3, Math.PI * 0.25);
    for (let i = 0; i < 4; i++) g.spawnUnit('melee', 1, 'rime', C.x - 6 + i * 3, C.z + 5, Math.PI);
    for (const u of g.entities) if (u.kind === 'unit') u.revealUntil = g.time + 1e6;
    g.rig.jumpTo(C.x, C.z);
  });
  await settle(page);
  await page.evaluate(() => {
    const g = window.game,
      C = window.__C;
    const p = (x, z, y = 1) => ({ x, y: g.map.heightAt(x, z) + y, z });
    g.fx.detonate(p(C.x - 4, C.z + 1));
    g.fx.glaiveLeap(p(C.x + 3, C.z - 3), p(C.x + 9, C.z + 5));
    g.fx.starOn(p(C.x + 13, C.z + 4, 0));
    g.fx.starfall(C.x + 2, C.z + 6, 4);
  });
  for (const [n, dt] of [0.08, 0.12, 0.2].entries()) {
    await frame(page, dt);
    await shot(page, `family-vale-${night ? 'night' : 'day'}-${scale}x-f${n}`);
  }
  await page.close();
}

async function starfell(map, night, scale) {
  const page = await stage(map, night, scale);
  await page.evaluate(() => {
    const g = window.game,
      C = window.__C;
    const army = (team, f, x0, dir) => {
      for (let i = 0; i < 12; i++) {
        const key = i % 3 === 2 ? 'ranged' : 'melee';
        const u = g.spawnUnit(key, team, f, x0 + dir * (Math.floor(i / 5) * 1.6 + (key === 'ranged' ? 2 : 0)), C.z - 4 + (i % 5) * 1.9, dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        u.command({ type: 'attackMove', x: C.x - dir * 8, z: u.pos.z });
      }
    };
    army(0, 'wild', C.x - 1.5, -1);
    army(1, 'rime', C.x + 1.5, 1);
    const pr = g.spawnUnit('priestess', 0, 'wild', C.x - 6, C.z, Math.PI / 2);
    pr.mana = 999;
    g.rig.jumpTo(C.x, C.z);
    g.simulate(1.2);
    const v = pr.pos.clone();
    v.y += 1;
    g.combat.cast(pr, 'starfell', v, null, pr.pos.x, pr.pos.z);
  });
  let t = 0;
  for (const [n, at] of [1.2, 2.4, 2.7, 3.2].entries()) {
    await frame(page, at - t);
    t = at;
    await shot(page, `starfell-${map}-${night ? 'night' : 'day'}-${scale}x-f${n}`);
  }
  await page.close();
}

for (const s of scales) {
  if (only.includes('meld')) await meld(s);
  if (only.includes('family')) for (const night of [false, true]) await family(s, night);
  if (only.includes('starfell')) for (const map of ['vale', 'winter']) for (const night of [false, true]) await starfell(map, night, s);
}
console.log(`${out}: ${only.join(', ')} at ${scales.join(', ')}×`);
await browser.close();
