#!/usr/bin/env node
/**
 * The generated-art pilot's plates (docs/art/production/pilot-gen/): each scene staged twice on the same seed, our art
 * on the left and `?art=gen` on the right, under the real grade with the HUD hidden (the 1280×720 shot keeps it).
 *
 *   node tools/gen-art/plates.mjs [out/] [--url http://localhost:5277] [--only base,fight,crowd,shot]
 *
 * Scenes: the Empire's base in each Age by day (Ages 0 and 3 at night too), an Empire vs Gnash fight of 24 a side,
 * a crowd of Villeins, Militia and Archers mixed for role reading, and a 1280×720 shot of play.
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
const base = opt('--url', 'http://localhost:5277');
const only = opt('--only', 'base,fight,crowd,shot').split(',');
const out = args[0] ?? 'docs/art/production/pilot-gen';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

/** Stages a scene in the page and returns the world point to centre on (orders given straight, as tools/audit/battle.mjs does: both sides are staged). Runs in the page: no closures. */
function stage([scene, age, night]) {
  const g = window.game;
  g.revealMap(true);
  const me = g.players[g.localTeam];
  const hall = me.buildings.find((x) => x.key === 'hall');
  const W = (t) => t * 2 + 1;
  const mk = (k, team, f, tx, tz) => g.spawnUnit(k, team, f, W(tx), W(tz), 0);
  const ages = ['feudal', 'castleage', 'imperiousage'];
  for (let i = 0; i < age; i++) me.researched.add(ages[i]);
  if (age >= 2) hall.upgradeTo('keep');
  if (age >= 3) hall.upgradeTo('castle');
  // the most open w×h tiles near the hall, clear of buildings
  const open = (w, h) => {
    let best = null;
    for (let tz = hall.tz - 30; tz < hall.tz + 30; tz += 2)
      for (let tx = hall.tx - 30; tx < hall.tx + 30; tx += 2) {
        let bad = 0;
        for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
        for (const o of g.entities) if (o.kind === 'building' && o.tx + o.size > tx - 2 && o.tx < tx + w + 2 && o.tz + o.size > tz - 2 && o.tz < tz + h + 2) bad += 400;
        const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.2;
        if (!best || sc < best.sc) best = { tx, tz, sc };
      }
    return best;
  };
  let at;
  if (scene === 'base' || scene === 'shot') {
    g.spawnBuilding('barracks', g.localTeam, 'crown', hall.tx - 6, hall.tz + 1, true);
    g.spawnBuilding('farm', g.localTeam, 'crown', hall.tx + 5, hall.tz, true);
    g.spawnBuilding('farm', g.localTeam, 'crown', hall.tx + 5, hall.tz + 3, true);
    for (let i = 0; i < 4; i++) mk('melee', g.localTeam, 'crown', hall.tx - 1 + i, hall.tz + 6);
    for (let i = 0; i < 4; i++) mk('ranged', g.localTeam, 'crown', hall.tx - 1 + i, hall.tz + 7);
    at = { x: hall.pos.x, z: hall.pos.z + 4 };
  } else if (scene === 'fight') {
    const o = open(26, 12);
    const left = o.tx + 9,
      right = o.tx + 17,
      z0 = o.tz + 1;
    for (let i = 0; i < 24; i++) {
      mk(i < 12 ? 'melee' : 'ranged', g.localTeam, 'crown', left - (i < 12 ? 0 : 3) - (i % 3), z0 + (i % 12));
      mk(i < 12 ? 'melee' : 'ranged', 1, 'horn', right + (i < 12 ? 0 : 3) + (i % 3), z0 + (i % 12));
    }
    for (const u of g.entities)
      if (u.kind === 'unit' && !u.dead && !u.isWorker && Math.abs(u.pos.z - W(z0 + 6)) < 16)
        u.command({ type: 'attackMove', x: W(u.team === g.localTeam ? right : left), z: W(z0 + 6) });
    at = { x: W(o.tx + 13), z: W(o.tz + 6) };
  } else {
    // the crowd: eight of each, shuffled by a fixed pattern over a 6×4 block, every other one walking
    const o = open(12, 8);
    const keys = ['worker', 'melee', 'ranged'];
    for (let i = 0; i < 24; i++) {
      const x = o.tx + 2 + (i % 6) * 1.5,
        z = o.tz + 2 + Math.floor(i / 6) * 1.2;
      const u = mk(keys[(i + Math.floor(i / 6)) % 3], g.localTeam, 'crown', x, z);
      if (i % 2) u.command({ type: 'move', x: W(x + (i % 4 < 2 ? 3 : -3)), z: W(z + 2) });
    }
    at = { x: W(o.tx + 6), z: W(o.tz + 4) };
  }
  if (night) g.time = 360 + 45 + 60;
  g.weather.tick(0);
  return at;
}

async function shoot(url, scene, age, night, size) {
  const p = await b.newPage({ viewport: size });
  p.on('pageerror', (err) => console.error('pageerror:', err.message));
  await p.goto(`${base}/?play=1&f=crown&e=horn&d=easy&seed=7&${url}`);
  await p.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 100 });
  if (scene !== 'shot') await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
  const at = await p.evaluate(stage, [scene, age, night]);
  // a fight is shot once it has closed; a crowd mid-stride; everything else as it stands
  await p.evaluate((s) => {
    const g = window.game;
    g.simulate(s);
    g.speed = 0;
  }, scene === 'fight' ? 4 : 0.6);
  if (night) await p.evaluate(() => ((window.game.time = 360 + 45 + 60), window.game.weather.tick(0)));
  await p.evaluate((at) => window.game.rig.jumpTo(at.x, at.z), at);
  await p.waitForTimeout(800);
  const png = await p.screenshot();
  const info = await p.evaluate(() => ({ d: window.game.renderer.density, s: window.game.renderer.scale }));
  await p.close();
  return { png, info };
}

/** Our art left, the pilot right, at 1:1, each cropped to its middle `cw` columns, a label over each. */
async function plate(name, l, r, size, cw) {
  const p = await b.newPage({ viewport: { width: cw * 2, height: size.height } });
  const src = (x) => `data:image/png;base64,${x.png.toString('base64')}`;
  const half = (x, label) =>
    `<div style="position:relative;width:${cw}px;height:${size.height}px;overflow:hidden"><img src="${src(x)}" style="position:absolute;left:${(cw - size.width) / 2}px;top:0;image-rendering:pixelated">` +
    `<span style="position:absolute;left:8px;top:6px;font:600 14px sans-serif;color:#e8dcc0;background:#000a;padding:2px 6px">${label}</span></div>`;
  await p.setContent(`<body style="margin:0;display:flex">${half(l, 'main')}${half(r, '?art=gen (2× density)')}</body>`);
  await p.waitForTimeout(200);
  await p.screenshot({ path: `${out}/${name}.png` });
  await p.close();
  console.log(name, JSON.stringify({ main: l.info, gen: r.info }));
}

const HD = { width: 1920, height: 1080 };
const jobs = [];
if (only.includes('base'))
  for (const [age, night] of [[0, false], [0, true], [1, false], [2, false], [3, false], [3, true]]) jobs.push([`base-age${age}-${night ? 'night' : 'day'}`, 'base', age, night, HD, 960]);
if (only.includes('fight')) jobs.push(['fight', 'fight', 0, false, HD, 1440]);
if (only.includes('crowd')) jobs.push(['crowd', 'crowd', 0, false, HD, 960]);
if (only.includes('shot')) jobs.push(['shot-1280x720', 'shot', 0, false, { width: 1280, height: 720 }, 1280]);
for (const [name, scene, age, night, size, cw] of jobs) {
  const [l, r] = [await shoot('', scene, age, night, size), await shoot('art=gen', scene, age, night, size)];
  await plate(name, l, r, size, cw);
}
await b.close();
