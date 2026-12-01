#!/usr/bin/env node
/**
 * Visual audit capture: drives Crown in headless Chromium and saves a screenshot of every visual
 * surface (unit and building contact sheets, HUD states, menus, battle effects, zoom levels).
 *
 *   node tools/audit/capture.mjs [outDir] [--only name,name] [--url http://localhost:5201]
 *
 * Needs a dev server (npx vite --port 5201 --strictPort). See tools/audit/README.md.
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = args.indexOf(name);
  if (i < 0) return dflt;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const base = flag('--url', process.env.CROWN_URL ?? 'http://localhost:5201');
const only = flag('--only', '')
  .split(',')
  .filter(Boolean);
const out = args[0] ?? 'audit/shots';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;

const browser = await chromium.launch({
  executablePath: exe,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'],
});
const want = (name) => !only.length || only.some((o) => name.startsWith(o));
const saved = [];

async function page(path, viewport = { width: 1920, height: 1080 }) {
  const p = await browser.newPage({ viewport });
  p.on('pageerror', (e) => console.error(`  [pageerror ${path}] ${e.message}`));
  await p.goto(base + path);
  return p;
}
async function shot(p, name, opts = {}) {
  const file = join(out, `${name}.png`);
  await p.screenshot({ path: file, ...opts });
  saved.push(file);
  console.log('  ' + file);
}

// ---------------------------------------------------------------------------
// Galleries (no game running): every unit frame and every building stage

const galleries = [
  ['units-crown', '/?gallery=pixel&sheet&all8&f=crown&scale=2'],
  ['units-horn', '/?gallery=pixel&sheet&all8&f=horn&scale=2'],
  ['units-idle-3x', '/?gallery=pixel&f=both&u=all&all8&scale=3'],
  ['units-idle-1x', '/?gallery=pixel&f=both&u=all&all8&scale=1'],
  ['buildings', '/?gallery=pixel&f=both&b=all&stages&scale=2'],
  // units, trees (trees.ts stamps, a wood), props and buildings on one ground line at 1×/2×/3×
  ['proportions', '/?gallery=pixel&proportions'],
];
for (const [name, path] of galleries) {
  if (!want(name)) continue;
  const p = await page(path);
  await p.waitForFunction(() => document.querySelectorAll('#app canvas').length > 2, null, { timeout: 60000 });
  // the game stylesheet pins the page to the viewport: let it grow, then size the viewport to fit
  const size = await p.evaluate(() => {
    for (const el of [document.documentElement, document.body, document.getElementById('app')]) el.style.cssText += ';overflow:visible;height:auto;position:static';
    const a = document.getElementById('app');
    return { width: Math.max(1920, Math.ceil(a.scrollWidth) + 20), height: Math.ceil(a.scrollHeight) + 20 };
  });
  await p.setViewportSize(size);
  await p.waitForTimeout(300);
  await shot(p, name);
  await p.close();
}

// ---------------------------------------------------------------------------
// Main menu

if (want('menu')) {
  const p = await page('/');
  await p.waitForSelector('.title .start', { timeout: 60000 });
  await p.waitForTimeout(2500);
  await shot(p, 'menu');
  await p.close();
}

// ---------------------------------------------------------------------------
// In-game scenes on one skirmish

/** In-page helpers, installed once per game page. */
function installHelpers() {
  const g = window.game;
  const W = (t) => t * 2 + 1;
  const h = {
    /** The most open w×h tile rectangle (fewest trees/buildings/water), nearest the local hall. */
    openArea(w, hh) {
      const hall = g.players[g.localTeam].buildings.find((b) => b.key === 'hall');
      let best = null;
      // map side in tiles (96 here, 256 on main), searched within 40 tiles of the hall
      const N = Math.round(Math.sqrt(g.map.ground.length));
      for (let tz = Math.max(1, hall.tz - 40); tz < Math.min(N - hh, hall.tz + 40); tz++)
        for (let tx = Math.max(1, hall.tx - 40); tx < Math.min(N - w, hall.tx + 40); tx++) {
          let bad = 0;
          for (let z = 0; z < hh; z++) for (let x = 0; x < w; x++) if (!g.map.landFree(tx + x, tz + z)) bad += g.map.isLandTile(tx + x, tz + z) ? 1 : 50;
          const score = bad * 100 + Math.hypot(tx - hall.tx, tz - hall.tz);
          if (!best || score < best.score) best = { tx, tz, score };
        }
      return best;
    },
    clear() {
      g.hud.input.setSelection([]);
      // quietly remove every army unit (polymorph-style: dead, counted, disposed)
      for (const e of [...g.entities])
        if (e.kind === 'unit' && !e.dead && !e.isWorker && e.key !== 'critter' && e.team !== 2) {
          e.hp = 0;
          e.dead = true;
          g.onDeath(e, null);
          e.dispose();
        }
    },
    /** Every land unit of both factions in two rows, facing the viewer. */
    lineup() {
      const keys = ['worker', 'melee', 'ranged', 'cavalry', 'caster', 'sapper', 'siege'];
      const a = h.openArea(keys.length * 2 + 2, 7);
      const us = [];
      keys.forEach((k, i) => {
        us.push(g.spawnUnit(k, 0, 'crown', W(a.tx + 1 + i * 2), W(a.tz + 1), 0));
        us.push(g.spawnUnit(k, 1, 'horn', W(a.tx + 1 + i * 2), W(a.tz + 4), 0));
      });
      return { x: W(a.tx + keys.length), z: W(a.tz + 3), us };
    },
  };
  window.audit = h;
}

const gameScenes = [
  'game-idle',
  'scale-1x',
  'scale-2x',
  'scale-3x',
  'lineup-1x',
  'lineup-2x',
  'lineup-3x',
  'hud-single-unit',
  'hud-single-enemy',
  'hud-multi',
  'hud-group',
  'hud-building-queue',
  'hud-build-basic',
  'hud-build-advanced',
  'hud-tooltip',
  'hud-construction',
  'menu-f10',
  'help-f1',
  'end-victory',
  'end-defeat',
];
if (gameScenes.some(want)) {
  const p = await page('/?play=1&f=crown&e=horn&d=normal');
  await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 60000 });
  await p.evaluate(installHelpers);
  await p.waitForTimeout(800);
  const step = async (name, fn, opts) => {
    if (!want(name)) return;
    await p.evaluate(fn);
    await p.waitForTimeout(opts?.wait ?? 400);
    await shot(p, name);
  };
  await step('game-idle', () => {});
  await p.evaluate(() => {
    game.revealMap(true);
    game.simulate(0.2);
  });
  // proportions in game: a soldier and a knight beside a farm, the town hall and the nearest trees
  if (['scale-1x', 'scale-2x', 'scale-3x'].some(want)) {
    await p.evaluate(() => {
      const me = game.players[game.localTeam];
      const hall = me.buildings.find((b) => b.key === 'hall');
      // the open spot nearest the hall that also borders a tree
      let spot = null;
      for (let r = 4; r < 20 && !spot; r++)
        for (let dz = -r; dz <= r && !spot; dz++)
          for (let dx = -r; dx <= r && !spot; dx++) {
            const tx = hall.tx + dx,
              tz = hall.tz + dz;
            let ok = true;
            for (let z = 0; z < 2 && ok; z++) for (let x = 0; x < 5 && ok; x++) ok = game.map.landFree(tx + x, tz + z);
            if (ok && (game.map.hasTree(tx + 5, tz) || game.map.hasTree(tx + 5, tz + 1))) spot = { tx, tz };
          }
      spot ??= audit.openArea(5, 2);
      const farm = game.spawnBuilding('farm', 0, 'crown', spot.tx, spot.tz, true);
      const u1 = game.spawnUnit('melee', 0, 'crown', (spot.tx + 2) * 2 + 1, (spot.tz + 1) * 2 + 1, 0);
      const u2 = game.spawnUnit('cavalry', 0, 'crown', (spot.tx + 3) * 2 + 2, (spot.tz + 1) * 2 + 1, Math.PI / 2);
      for (const u of [u1, u2]) u.command({ type: 'standGround' });
      game.simulate(0.2);
      window.__scale = { x: (spot.tx + hall.tx) + 3, z: (spot.tz + hall.tz) + 3, farm, us: [u1, u2] };
      game.setPaused(true);
    });
    for (const s of [1, 2, 3])
      await step(`scale-${s}x`, `game.rig.r.setScale(${s}); game.rig.zoom = ${s}; game.rig.jumpTo(__scale.x, __scale.z);`);
    await p.evaluate(() => {
      for (const u of __scale.us) u.dispose();
      game.setPaused(false);
    });
  }
  // the same lineup at every zoom level
  await p.evaluate(() => {
    game.revealMap(true);
    const l = audit.lineup();
    for (const u of l.us) u.command({ type: 'standGround' });
    // one short tick so the fog and visibility catch up, then freeze so the rows never fight
    game.simulate(0.2);
    game.rig.jumpTo(l.x, l.z + 2);
    window.__lineup = l;
    game.setPaused(true);
  });
  for (const s of [1, 2, 3])
    await step(`lineup-${s}x`, `game.rig.r.setScale(${s}); game.rig.zoom = ${s}; game.rig.jumpTo(__lineup.x, __lineup.z + 4);`);
  await p.evaluate(() => {
    game.rig.r.setScale(2);
    game.rig.zoom = 2;
    game.rig.jumpTo(__lineup.x, __lineup.z + 4);
  });
  // still paused, so the two rows don't fight
  await step('hud-single-unit', () => game.hud.input.setSelection([__lineup.us.find((u) => u.key === 'cavalry' && u.team === 0)]));
  await step('hud-single-enemy', () => game.hud.input.setSelection([__lineup.us.find((u) => u.key === 'melee' && u.team === 1)]));
  await step('hud-multi', () => game.hud.input.setSelection(__lineup.us.filter((u) => u.team === 0)));
  await p.evaluate(() => {
    audit.clear();
    for (const u of __lineup.us) if (!u.dead) u.dispose();
    // farms' worth of food, so the food counter and warnings stay calm in later shots
    Object.defineProperty(game.players[game.localTeam], 'foodCap', { get: () => 200 });
    game.setPaused(false);
  });
  await step('hud-group', () => {
    const a = audit.openArea(8, 5);
    const us = [];
    const keys = ['melee', 'melee', 'melee', 'ranged', 'ranged', 'cavalry', 'caster', 'worker'];
    for (let i = 0; i < 32; i++) us.push(game.spawnUnit(keys[i % keys.length], 0, 'crown', (a.tx + (i % 8)) * 2 + 1, (a.tz + Math.floor(i / 8)) * 2 + 1, 0));
    game.hud.input.setSelection(us);
    game.rig.jumpTo((a.tx + 4) * 2, (a.tz + 3) * 2);
  });
  await step(
    'hud-building-queue',
    () => {
      const me = game.players[game.localTeam];
      me.gold = me.lumber = me.oil = 20000;
      const a = audit.openArea(4, 4);
      const b = game.spawnBuilding('barracks', 0, 'crown', a.tx, a.tz, true);
      for (const k of ['melee', 'ranged', 'melee', 'cavalry']) b.enqueue('unit', k);
      game.simulate(3);
      game.hud.input.setSelection([b]);
      game.rig.jumpTo(b.cx, b.cz + 3);
    },
    { wait: 600 },
  );
  await p.evaluate(() => {
    const w = game.players[game.localTeam].units.find((u) => u.key === 'worker');
    game.hud.input.setSelection([w]);
    game.rig.jumpTo(w.pos.x, w.pos.z);
  });
  if (want('hud-build-basic')) {
    await p.keyboard.press('b');
    await p.waitForTimeout(400);
    await shot(p, 'hud-build-basic');
  }
  if (want('hud-build-advanced')) {
    await p.keyboard.press('Escape');
    await p.keyboard.press('v');
    await p.waitForTimeout(400);
    await shot(p, 'hud-build-advanced');
  }
  if (want('hud-tooltip')) {
    const btn = p.locator('.card .cmd:not(.empty)').nth(1);
    await btn.hover();
    await p.waitForTimeout(400);
    await shot(p, 'hud-tooltip');
    await p.mouse.move(900, 400);
  }
  await step('hud-construction', () => {
    const a = audit.openArea(3, 3);
    const b = game.startConstruction('farm', 0, a.tx, a.tz);
    b.progress = 0.4;
    game.hud.input.setSelection([b]);
    game.rig.jumpTo(b.cx, b.cz + 3);
  });
  if (want('menu-f10')) {
    await p.evaluate(() => game.hud.input.setSelection([]));
    await p.keyboard.press('F10');
    await p.waitForTimeout(400);
    await shot(p, 'menu-f10');
    await p.keyboard.press('F10');
  }
  if (want('help-f1')) {
    await p.keyboard.press('F1');
    await p.waitForTimeout(400);
    await shot(p, 'help-f1');
    await p.keyboard.press('F1');
  }
  await step('end-victory', () => game.hud.showEnd(true));
  await step('end-defeat', () => {
    document.querySelectorAll('.modal.end').forEach((e) => e.remove());
    game.hud.showEnd(false);
  });
  await p.close();
}

// ---------------------------------------------------------------------------
// Two armies meet in the open, at 1920 and 1280 wide. Game time drives it (`simulate`), not the
// wall clock: on a loaded machine wall-clock waits once shot the loading card and a blank page.

/** A real game frame: game time past a few seconds and a frame that isn't one flat colour. */
async function guard(p, name, png) {
  const t = await p.evaluate(() => window.game?.time ?? 0);
  if (t < 3) throw new Error(`${name}: game time ${t.toFixed(1)}s, the fight never started`);
  const spread = await p.evaluate(async (b64) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const c = new OffscreenCanvas(96, 54);
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, 96, 54);
    const d = g.getImageData(0, 0, 96, 54).data;
    let sum = 0,
      sq = 0;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
      sum += l;
      sq += l * l;
    }
    const n = d.length / 4;
    return Math.sqrt(sq / n - (sum / n) ** 2);
  }, png.toString('base64'));
  if (spread < 12) throw new Error(`${name}: near-uniform frame (luminance spread ${spread.toFixed(1)})`);
}

if (want('battle')) {
  for (const [w, h, tag] of [
    [1920, 1080, ''],
    [1280, 720, '-1280'],
  ]) {
    const p = await page('/?play=1&f=crown&e=horn&d=normal', { width: w, height: h });
    await p.waitForFunction(() => window.game?.hud && window.game.state === 'playing' && !document.querySelector('.curtain, #boot'), null, { timeout: 120000 });
    await p.evaluate(installHelpers);
    const frames = (n = 8) =>
      p.evaluate(
        (n) =>
          new Promise((r) => {
            let i = 0;
            const f = () => (++i >= n ? r() : requestAnimationFrame(f));
            requestAnimationFrame(f);
          }),
        n,
      );
    await p.evaluate(() => {
      game.renderer.setNight(0);
      game.renderer.setStorm(0);
      game.renderer.setNight = () => {};
      game.renderer.setStorm = () => {};
      game.simulate(4); // past the opening
      audit.clear();
      const a = audit.openArea(14, 10);
      const at = (tx, tz) => [(a.tx + tx) * 2 + 1, (a.tz + tz) * 2 + 1];
      const army = (team, faction, row, dir) => {
        const keys = ['melee', 'melee', 'melee', 'melee', 'ranged', 'ranged', 'ranged', 'cavalry', 'cavalry', 'caster', 'siege', 'sapper'];
        return keys.map((k, i) => game.spawnUnit(k, team, faction, ...at(1 + i, row + (i % 2)), dir));
      };
      const A = army(0, 'crown', 1, 0),
        B = army(1, 'horn', 8, Math.PI);
      window.armies = [...A, ...B];
      game.issueMove(A, (a.tx + 7) * 2, (a.tz + 9) * 2, 'attackMove');
      game.issueMove(B, (a.tx + 7) * 2, (a.tz + 1) * 2, 'attackMove');
      game.rig.jumpTo((a.tx + 7) * 2, (a.tz + 5) * 2);
      // march until the lines meet: the first wound, or 30 s
      for (let t = 0; t < 30 && !armies.some((u) => u.hp < u.maxHp); t += 0.25) game.simulate(0.25);
    });
    for (const [i, dt] of [
      [1, 1],
      [2, 2],
      [3, 2],
    ]) {
      await p.evaluate((dt) => game.simulate(dt), dt);
      await frames();
      // a tip card would cover the fight
      await p.evaluate(() => document.querySelectorAll('.tut-dock').forEach((e) => e.remove()));
      const name = `battle${tag}-${i}`;
      const png = await p.screenshot();
      await guard(p, name, png);
      const file = join(out, `${name}.png`);
      writeFileSync(file, png);
      saved.push(file);
      const st = await p.evaluate(() => ({ t: game.time, hurt: armies.filter((u) => u.hp < u.maxHp).length, dead: armies.filter((u) => u.dead).length }));
      console.log(`  ${file} · ${st.t.toFixed(1)}s game time, ${st.hurt} hurt, ${st.dead} dead`);
    }
    await p.close();
  }
}

// ---------------------------------------------------------------------------
// The AI playing itself: a mid-game base and army at 2× and 1×

if (want('spectate')) {
  const p = await page('/?play=1&f=crown&e=horn&d=normal&spectate=1');
  await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 60000 });
  await p.evaluate(() => {
    game.simulate(420);
    // audits compare like with like: pin daylight and calm weather
    game.renderer.setNight(0);
    game.renderer.setStorm(0);
    game.renderer.setNight = () => {};
    game.renderer.setStorm = () => {};
    game.terrain.paintAll?.();
  });
  // a selection while spectating: the panels must stay solid (an opacity fade once washed them out)
  if (want('spectate-select')) {
    await p.evaluate(() => {
      const hall = game.players[0].buildings.find((b) => ['hall', 'keep', 'castle'].includes(b.key)) ?? game.players[0].buildings[0];
      hall.enqueue('unit', 'worker');
      game.simulate(2);
      game.hud.input.setSelection([hall]);
      game.rig.jumpTo(hall.cx, hall.cz - 6);
      game.rig.r.setScale(2);
    });
    await p.waitForTimeout(600);
    await shot(p, 'spectate-select');
    await p.evaluate(() => game.hud.input.setSelection([]));
  }
  for (const s of [2, 1]) {
    await p.evaluate((s) => {
      const me = game.players[0];
      const hall = me.buildings.find((b) => ['hall', 'keep', 'castle'].includes(b.key)) ?? me.buildings[0];
      game.rig.jumpTo(hall.cx + 6, hall.cz - 4);
      game.rig.r.setScale(s);
      game.rig.zoom = s;
    }, s);
    await p.waitForTimeout(600);
    await shot(p, `spectate-${s}x`);
  }
  await p.close();
}

await browser.close();
console.log(`${saved.length} captures in ${out}`);
