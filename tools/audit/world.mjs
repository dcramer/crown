#!/usr/bin/env node
/**
 * World art in a real game scene at the default 3× zoom: each people's buildings (built, site,
 * frame, damaged), the neutral features, and a cropped close-up of every one, with units beside
 * them for scale. Captures for docs/art-audit/world/.
 *
 *   node tools/audit/world.mjs out/ [--only crown,neutral,terrain] [--crop] [--url http://localhost:5271]
 *
 * Writes `<scene>.png` (full 1920×1080 frames) and, with --crop, `<scene>-<key>.png` per object.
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
const crop = args.includes('--crop');
if (crop) args.splice(args.indexOf('--crop'), 1);
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5271');
const only = opt('--only', '');
// `--keys goldmine,crown:hall,horn:farm:site`: just these objects, on one scene (fast iteration)
const keys = opt('--keys', '');
const out = args[0] ?? 'audit/world';
mkdirSync(out, { recursive: true });
const want = (n) => !only || only.split(',').some((o) => n.startsWith(o));

const FACTIONS = ['crown', 'horn', 'wild', 'well', 'rime', 'coin'];
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

async function open(path) {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (e) => console.error('pageerror:', e.message));
  await p.goto(base + path + (path.includes('seed=') ? '' : '&seed=7'));
  await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 90000 });
  await p.evaluate(() => {
    game.revealMap(true);
    game.rig.r.setScale(3);
    game.rig.zoom = 3;
  });
  return p;
}

/**
 * Lay `items` ({key, team, faction, stage?}) out in rows on the most open ground near the local
 * hall, with a soldier beside every row for scale. Returns each placed building's screen box per view.
 */
async function layout(p, items) {
  return p.evaluate(async (items) => {
    const { BUILDINGS } = await import('/src/core/defs.ts');
    const g = game;
    const me = g.players[g.localTeam];
    const hall = me.buildings.find((b) => b.key === 'hall') ?? me.buildings[0];
    // clear the player's own start so the hall doesn't crowd the rows
    for (const u of [...g.entities]) if (u.kind === 'unit' && !u.dead) u.dispose?.();
    const W = 34,
      H = 26;
    let best = null;
    const N = Math.round(Math.sqrt(g.map.ground.length));
    for (let tz = Math.max(1, hall.tz - 50); tz < Math.min(N - H, hall.tz + 50); tz += 2)
      for (let tx = Math.max(1, hall.tx - 50); tx < Math.min(N - W, hall.tx + 50); tx += 2) {
        let bad = 0;
        for (let z = 0; z < H; z += 1) for (let x = 0; x < W; x += 1) if (!g.map.landFree(tx + x, tz + z)) bad += g.map.isLandTile(tx + x, tz + z) ? 1 : 30;
        const score = bad * 100 + Math.hypot(tx - hall.tx, tz - hall.tz);
        if (!best || score < best.score) best = { tx, tz, score };
      }
    // rows across the area, 1-tile gaps
    let x = best.tx + 1,
      z = best.tz + 1,
      rowH = 0;
    const placed = [];
    for (const it of items) {
      const s = BUILDINGS[it.key]?.size ?? 2;
      if (x + s > best.tx + W - 1) {
        x = best.tx + 1;
        z += rowH + 2;
        rowH = 0;
      }
      const b = g.spawnBuilding(it.key, it.team ?? 0, it.faction, x, z, it.stage === undefined || it.stage === 'built' || it.stage === 'damaged' || it.stage === 'burning');
      if (it.stage === 'site') b.progress = 0.2;
      if (it.stage === 'frame') b.progress = 0.55;
      if (it.stage === 'site' || it.stage === 'frame') b.applyProgress();
      if (it.stage === 'damaged') b.hp = b.maxHp * 0.45;
      if (it.stage === 'burning') b.hp = b.maxHp * 0.15;
      placed.push({ b, name: it.name ?? `${it.key}${it.stage ? '-' + it.stage : ''}`, tx: x, tz: z, s });
      x += s + 1;
      rowH = Math.max(rowH, s);
    }
    // the Wellwrought's buildings sit dark off the grid: string conduits through the gaps between
    // rows (and to the hall) so every one is powered, as it would be in a real base
    if (items[0].faction === 'well') {
      const rowsZ = [...new Set(placed.map((q) => q.tz + q.s))];
      for (let tx = best.tx + 1; tx < best.tx + W - 1; tx += 5) for (const rz of rowsZ) if (g.map.landFree(tx, rz)) g.spawnBuilding('conduit', 0, 'well', tx, rz, true);
      for (let k = 1; k < 8; k++) {
        const tx = Math.round(hall.tx + ((best.tx - hall.tx) * k) / 8),
          tz = Math.round(hall.tz + ((best.tz - hall.tz) * k) / 8);
        if (g.map.landFree(tx, tz)) g.spawnBuilding('conduit', 0, 'well', tx, tz, true);
      }
    }
    // a worker and a soldier of the faction at the end of every row, for scale
    const f = items[0].faction;
    const rows = [...new Set(placed.map((q) => q.tz))];
    for (const rz of rows) {
      const last = placed.filter((q) => q.tz === rz).at(-1);
      const ux = (last.tx + last.s) * 2 + 1,
        uz = rz * 2 + 2;
      for (const [k, dx] of [['worker', 0], ['melee', 1.6]]) {
        const u = g.spawnUnit(k, 0, f === 'neutral' ? 'crown' : f, ux + dx, uz, 0);
        u?.command?.({ type: 'standGround' });
      }
    }
    g.simulate(0.4);
    g.setPaused(true);
    window.__placed = placed;
    window.__area = best;
    return { area: best, n: placed.length };
  }, items);
}

async function shoot(p, name, views) {
  let i = 0;
  for (const [vx, vz] of views) {
    await p.evaluate(([x, z]) => game.rig.jumpTo(x, z), [vx, vz]);
    await p.waitForTimeout(700);
    const file = `${out}/${name}${views.length > 1 ? '-' + ++i : ''}.png`;
    await p.screenshot({ path: file });
    console.log(file);
  }
  if (!crop) return;
  // one close-up per object: centre the camera on it and clip around the middle of the screen
  const n = await p.evaluate(() => __placed.length);
  for (let k = 0; k < n; k++) {
    const q = await p.evaluate((k) => {
      const q = __placed[k];
      game.rig.jumpTo((q.tx + q.s / 2) * 2, (q.tz + q.s / 2) * 2);
      return { name: q.name, s: q.s, k };
    }, k);
    await p.waitForTimeout(250);
    // where the footprint's corners landed on screen once the camera settled
    const r = await p.evaluate((k) => {
      const q = __placed[k],
        V = game.camera.position.constructor;
      const a = game.hud.input.toScreen(new V(q.tx * 2, 0, q.tz * 2)),
        b = game.hud.input.toScreen(new V((q.tx + q.s) * 2, 0, (q.tz + q.s) * 2));
      return { a, b };
    }, k);
    const fw = r.b.x - r.a.x;
    const x = Math.max(0, r.a.x - 40),
      y = Math.max(0, r.a.y - fw * 1.25 - 20),
      w = Math.min(1920 - x, fw + 80),
      h = Math.min(1080 - y, r.b.y + 30 - y);
    await p.screenshot({ path: `${out}/${name}-${q.name}.png`, clip: { x: Math.round(x), y: Math.round(y), width: Math.round(w), height: Math.round(h) } });
  }
}

/** Camera views covering the laid-out objects (each 3× view is 80×45 world units). */
async function views(p) {
  return p.evaluate(() => {
    const x0 = Math.min(...__placed.map((q) => q.tx)) * 2,
      x1 = Math.max(...__placed.map((q) => q.tx + q.s)) * 2,
      z0 = Math.min(...__placed.map((q) => q.tz)) * 2 - 8,
      z1 = Math.max(...__placed.map((q) => q.tz + q.s)) * 2 + 4;
    const res = [];
    // the HUD covers the bottom ~160px: step 34 world units down, 76 across
    for (let z = z0 + 17; z - 17 < z1; z += 34) for (let x = x0 + 38; x - 38 < x1; x += 76) res.push([x, z]);
    return res;
  });
}

const BUILD = {
  crown: ['hall', 'keep', 'castle', 'farm', 'barracks', 'mill', 'smith', 'tower', 'guardtower', 'cannontower', 'wardstone', 'stables', 'arcane', 'aviary', 'workshop', 'chapel', 'wall'],
  horn: ['hall', 'keep', 'castle', 'farm', 'barracks', 'mill', 'smith', 'tower', 'guardtower', 'cannontower', 'stables', 'arcane', 'aviary', 'workshop', 'chapel', 'wall'],
  wild: ['hall', 'keep', 'castle', 'farm', 'barracks', 'mill', 'smith', 'tower', 'grove', 'stables', 'arcane', 'aviary', 'workshop', 'chapel', 'wall', 'thicket'],
  well: ['hall', 'keep', 'castle', 'conduit', 'barracks', 'mill', 'smith', 'tower', 'stables', 'arcane', 'aviary', 'workshop', 'wall'],
  rime: ['hall', 'keep', 'castle', 'farm', 'barracks', 'mill', 'smith', 'tower', 'stables', 'arcane', 'aviary', 'workshop', 'wall'],
  coin: ['hall', 'keep', 'castle', 'farm', 'barracks', 'mill', 'smith', 'tower', 'stables', 'arcane', 'aviary', 'workshop'],
};
const ENEMY = { crown: 'horn', horn: 'crown', wild: 'crown', well: 'horn', rime: 'crown', coin: 'horn' };

for (const f of FACTIONS) {
  if (!want(f)) continue;
  const p = await open(`/?play=1&f=${f}&e=${ENEMY[f]}&d=easy`);
  const items = BUILD[f].map((key) => ({ key, faction: f }));
  for (const key of ['hall', 'barracks', 'farm']) for (const stage of ['site', 'frame', 'damaged', 'burning']) if (f !== 'well' || key !== 'farm') items.push({ key, faction: f, stage });
  await layout(p, items);
  await shoot(p, f, await views(p));
  await p.close();
}

if (want('neutral')) {
  const p = await open('/?play=1&f=crown&e=horn&d=easy');
  const items = ['goldmine', 'mineworks', 'leystone', 'leywell', 'village', 'crate', 'relic', 'lair', 'bridge'].map((key) => ({ key, faction: 'crown', team: key === 'mineworks' || key === 'leywell' ? 0 : 8 }));
  items.push({ key: 'mineworks', faction: 'horn', team: 0, name: 'mineworks-horn' }, { key: 'mineworks', faction: 'wild', team: 0, name: 'mineworks-wild' }, { key: 'mineworks', faction: 'well', team: 0, name: 'mineworks-well' }, { key: 'mineworks', faction: 'rime', team: 0, name: 'mineworks-rime' }, { key: 'mineworks', faction: 'coin', team: 0, name: 'mineworks-coin' });
  await layout(p, items);
  await shoot(p, 'neutral', await views(p));
  await p.close();
}

// a forest edge near the start on each terrain theme, with a few soldiers among the trees
for (const map of ['vale', 'winter', 'march', 'waste', 'tithe']) {
  if (!want('terrain-' + map) && !(only === 'terrain')) continue;
  const p = await open(`/?play=1&f=crown&e=horn&d=easy&map=${map}`);
  await p.evaluate(() => {
    const g = game,
      me = g.players[g.localTeam];
    const hall = me.buildings.find((b) => b.key === 'hall') ?? me.buildings[0];
    let best = null;
    for (let tz = hall.tz - 30; tz < hall.tz + 30; tz += 2)
      for (let tx = hall.tx - 30; tx < hall.tx + 30; tx += 2) {
        let trees = 0,
          free = 0;
        for (let z = 0; z < 12; z++) for (let x = 0; x < 20; x++) g.map.hasTree(tx + x, tz + z) ? trees++ : g.map.landFree(tx + x, tz + z) && free++;
        const score = Math.min(trees, free) - Math.hypot(tx - hall.tx, tz - hall.tz) * 0.5;
        if (!best || score > best.score) best = { tx, tz, score };
      }
    const cx = (best.tx + 10) * 2,
      cz = (best.tz + 6) * 2;
    // soldiers on the open tiles nearest the middle
    let n = 0;
    for (let r = 0; r < 8 && n < 4; r++)
      for (let dx = -r; dx <= r && n < 4; dx++) {
        const tx = best.tx + 10 + dx,
          tz = best.tz + 6 + r - 2;
        if (g.map.landFree(tx, tz)) {
          g.spawnUnit(['melee', 'worker', 'ranged', 'cavalry'][n], 0, 'crown', tx * 2 + 1, tz * 2 + 1, 0)?.command?.({ type: 'standGround' });
          n++;
        }
      }
    g.simulate(0.4);
    g.setPaused(true);
    g.rig.jumpTo(cx, cz);
  });
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/terrain-${map}.png` });
  console.log(`${out}/terrain-${map}.png`);
  await p.close();
}

// every people's wall: a run with a corner and a stub, so the joins show
if (want('walls')) {
  const p = await open('/?play=1&f=crown&e=horn&d=easy');
  await p.evaluate(() => {
    const g = game;
    const hall = g.players[g.localTeam].buildings.find((b) => b.key === 'hall');
    // the most open 10×20 tiles near the hall
    let best = null;
    for (let tz = hall.tz - 30; tz < hall.tz + 30; tz++)
      for (let tx = hall.tx - 30; tx < hall.tx + 30; tx++) {
        let bad = 0;
        for (let z = 0; z < 20; z++) for (let x = 0; x < 10; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
        const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz);
        if (!best || sc < best.sc) best = { tx, tz, sc };
      }
    const x0 = best.tx + 1,
      z0 = best.tz + 1;
    ['crown', 'horn', 'wild', 'well', 'rime'].forEach((f, i) => {
      const z = z0 + i * 4;
      for (let k = 0; k < 7; k++) g.spawnBuilding('wall', 0, f, x0 + k, z, true);
      g.spawnBuilding('wall', 0, f, x0 + 6, z + 1, true);
      g.spawnBuilding('wall', 0, f, x0 + 6, z + 2, true);
    });
    g.spawnUnit('melee', 0, 'crown', (x0 + 8) * 2 + 1, z0 * 2 + 1, 0)?.command?.({ type: 'standGround' });
    g.simulate(0.3);
    g.setPaused(true);
    g.rig.jumpTo((x0 + 4) * 2, (z0 + 9) * 2);
    g.hud.root?.style && (g.hud.root.style.display = 'none');
  });
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${out}/walls.png`, clip: { x: 480, y: 40, width: 960, height: 1020 } });
  console.log(`${out}/walls.png`);
  await p.close();
}

if (keys) {
  const items = keys.split(',').map((k) => {
    const [a, b, c] = k.split(':');
    const f = b ? a : 'crown',
      key = b ?? a;
    return { key, faction: f, stage: c, team: ['goldmine', 'leystone', 'village', 'crate', 'relic', 'lair', 'bridge'].includes(key) ? 8 : 0, name: `${f}-${key}${c ? '-' + c : ''}` };
  });
  const p = await open(`/?play=1&f=${items[0].faction}&e=${ENEMY[items[0].faction]}&d=easy`);
  await layout(p, items);
  await shoot(p, 'keys', await views(p));
  await p.close();
}

await browser.close();
