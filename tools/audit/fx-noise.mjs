#!/usr/bin/env node
/**
 * How much of a fight is effects: a staged fight on open ground (both sides attack-moving into each other, the HUD
 * hidden), stepped a fifth of a second at a time from first contact, and at each step
 *   - a capture of the frame, and the same frame with every effect hidden (fx/, the shots in flight, the gunsmoke;
 *     ground marks counted apart), so `fx-cover.py` can say what share of the fight's screen box effects cover;
 *   - the effect sprites alive (particles, atlas sprites, rings, one-off meshes, shots, ground marks);
 * and, over the whole window, every Effects call per second of game time by name (nested calls included).
 *
 *   node tools/audit/fx-noise.mjs out/ --url http://localhost:5281 [--scene big|small|mirror] [--f crown --e horn]
 *     [--map vale] [--scale 4] [--night] [--frames 8] [--lead s] [--extra 3] [--name tag]
 *
 * Scenes: `big` is the fourth review's 64 against 64 (three footmen, two archers, a rider, a caster and an engine in
 * every eight); `small` 10 against 10 of the same mix; `mirror` 24 a side, more archers and casters (an ordinary
 * fight); `coin` the same with Captain Nell calling her Last Contract as the lines meet (`--f coin`). The Empire's
 * Monks have their mending on. Writes `<name>-<i>.png`, `<name>-<i>-nofx.png`, `<name>-<i>-nomarks.png` and `<name>.json`.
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
const scene = opt('--scene', 'big');
const f = opt('--f', 'crown'),
  e = opt('--e', scene === 'mirror' ? 'crown' : 'horn'),
  map = opt('--map', 'vale'),
  seed = opt('--seed', '7');
const scale = Number(opt('--scale', '4'));
const frames = Number(opt('--frames', '8'));
const lead = Number(opt('--lead', scene === 'small' ? '4' : '6.5'));
const night = flag('--night');
const extra = Number(opt('--extra', '3'));
const out = args[0] ?? 'audit/fx-noise';
const name = opt('--name', `${scene}-${f}-${e}-${night ? 'night' : 'day'}-${scale}x`);
mkdirSync(out, { recursive: true });

const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (err) => console.error('pageerror:', err.message));
await p.routeWebSocket(/./, () => {});
await p.goto(`${base}/?play=1&f=${f}&e=${e}&d=easy&seed=${seed}&map=${map}`);
await p.waitForFunction(() => window.game && window.game.hud && window.game.frameNo > 0, null, { timeout: 120000 });
await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });

await p.evaluate(
  ([scene, night, scale]) => {
    const g = window.game;
    g.revealMap(true);
    g.view.terrain.paintAll();
    // only the world's canvas (the minimap is one too)
    for (const c of document.querySelectorAll('canvas')) if (c !== g.renderer.renderer.domElement) c.style.setProperty('visibility', 'hidden', 'important');
    if (night) {
      g.time = 360 + 45 + 60;
      g.weather.tick(0);
    }
    g.setPaused(true);
    const me = g.players[0];
    const foe = g.teams().find((t) => t !== 0 && !g.allied(0, t)) ?? 1;
    const hall = me.buildings[0];
    // the open ground nearest the hall big enough for the fight
    const FW = 26,
      FH = 14;
    let best = null;
    for (let tz = hall.tz - 50; tz < hall.tz + 50; tz += 2)
      for (let tx = hall.tx - 50; tx < hall.tx + 50; tx += 2) {
        let bad = 0;
        for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
        const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.05;
        if (!best || sc < best.sc) best = { tx, tz, sc };
      }
    const cx = (best.tx + FW / 2) * 2,
      cz = (best.tz + FH / 2) * 2;
    const mix = scene === 'mirror' || scene === 'coin' ? ['melee', 'ranged', 'melee', 'ranged', 'caster', 'melee', 'ranged', 'cavalry'] : ['melee', 'melee', 'melee', 'ranged', 'ranged', 'cavalry', 'caster', 'siege'];
    const n = scene === 'big' ? 64 : scene === 'small' ? 10 : 24;
    const army = (team, dir) => {
      const units = [];
      for (let i = 0; i < n; i++) {
        const k = mix[i % mix.length];
        units.push(g.spawnUnit(k, team, g.players[team].faction, cx - dir * (12 + (i % 8) * 1.6), cz - 6 + Math.floor(i / 8) * 1.6));
      }
      return units;
    };
    const a = army(0, 1),
      bb = army(foe, -1);
    // the Empire's Monks mend by themselves, as a player sets them (Sun's Mercy, its autocast on)
    for (const u of [...a, ...bb]) if (u.faction === 'crown' && u.key === 'caster') u.autocast.add('heal');
    // `coin`: Captain Nell in the middle of her company, to call the Last Contract as the lines meet
    if (scene === 'coin') {
      const nell = g.spawnUnit('captain', 0, g.players[0].faction, cx - 14, cz);
      nell.mana = nell.maxMana;
      a.push(nell);
      window.__nell = nell.id;
    }
    // ordered straight, as the director's fights are (a group's move waits on the frame loop, paused here)
    for (const u of a) u.command({ type: 'attackMove', x: cx + 14, z: cz });
    for (const u of bb) u.command({ type: 'attackMove', x: cx - 14, z: cz });
    window.__fight = { cx, cz, ids: [...a, ...bb].map((u) => u.id) };
    g.rig.setZoom(scale);
    g.rig.jumpTo(cx, cz);
    // every Effects call counted, nested ones too (hit's dust is a dust)
    const fx = g.view.fx;
    const calls = (window.__calls = {});
    for (const k of Object.getOwnPropertyNames(Object.getPrototypeOf(fx))) {
      if (k === 'constructor' || typeof fx[k] !== 'function' || ['update', 'view', 'light'].includes(k)) continue;
      const fn = fx[k];
      fx[k] = function (...args) {
        calls[k] = (calls[k] ?? 0) + 1;
        return fn.apply(this, args);
      };
    }
    // the effects' scene objects (not the lights: hiding those relights the frame), ground marks apart
    const walk = (o, d, outSet, seen) => {
      if (!o || typeof o !== 'object' || seen.has(o) || d > 5) return;
      seen.add(o);
      if (o.isLight) return;
      if (o.isObject3D) {
        if (o.parent) outSet.add(o);
        return;
      }
      if (ArrayBuffer.isView(o) || o.isTexture || o.isMaterial || o.isBufferGeometry || o.isCamera || o instanceof Node) return;
      if (Array.isArray(o)) {
        for (const x of o) walk(x, d + 1, outSet, seen);
        return;
      }
      if (o instanceof Map) {
        for (const x of o.values()) walk(x, d + 1, outSet, seen);
        return;
      }
      for (const k of Object.keys(o)) if (!['scene', 'map', 'camera', 'host', 'g', 'ambience', 'decals', 'crystal', 'textLayer'].includes(k)) walk(o[k], d + 1, outSet, seen);
    };
    window.__fxObjs = () => {
      const s = new Set();
      const seen = new Set();
      walk(g.view.fx, 0, s, seen);
      walk(g.view.shots, 0, s, seen);
      walk(g.view.gunsmoke, 0, s, seen);
      return [...s];
    };
    window.__markObjs = () => {
      const s = new Set();
      walk(g.view.fx.decals, 0, s, new Set());
      return [...s];
    };
    const live = (o) => (o ? (o.live ?? 0) : 0);
    const cnt = (o) => (o ? (o.count ?? 0) : 0);
    window.__alive = () => {
      const v = g.view,
        x = v.fx;
      const shots = v.shots?.shots?.count ?? v.shots?.shots?.n ?? 0;
      return {
        particles: cnt(x.glow) + cnt(x.smoke) + cnt(x.dirt) + cnt(x.powder) + cnt(x.flames),
        glow: cnt(x.glow),
        smoke: cnt(x.smoke),
        dirt: cnt(x.dirt),
        powder: cnt(x.powder),
        sprites: live(x.fsprites) + live(x.spells?.sprites),
        rings: live(x.spells?.rings),
        meshes: x.sfx?.length ?? 0,
        shots,
        marks: x.decals?.order?.length ?? 0,
      };
    };
  },
  [scene, night, scale],
);

const step = (s) =>
  p.evaluate((s) => {
    window.game.simulate(s);
    window.game.view.terrain.paintAll();
    window.game.rig.jumpTo(window.__fight.cx, window.__fight.cz);
  }, s);
const settle = () => p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));

await step(lead - 0.6);
await p.evaluate(() => {
  const nell = window.__nell && window.game.entityById(window.__nell);
  if (nell && !nell.dead) nell.command({ type: 'cast', spell: 'last' });
});
await step(0.6);
await p.evaluate(() => {
  for (const k in window.__calls) delete window.__calls[k];
});
const t0 = await p.evaluate(() => window.game.time);
const rows = [];
for (let i = 1; i <= frames; i++) {
  await step(0.2);
  await settle();
  await p.waitForTimeout(80);
  const box = await p.evaluate(() => {
    const g = window.game;
    const cam = g.camera,
      W = innerWidth,
      H = innerHeight;
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9;
    for (const id of window.__fight.ids) {
      const u = g.entityById(id);
      if (!u || u.dead) continue;
      const sx = ((u.pos.x - cam.cx) / cam.viewW) * W + W / 2,
        sy = ((u.pos.z - u.pos.y - cam.cz) / cam.viewH) * H + H / 2;
      x0 = Math.min(x0, sx);
      y0 = Math.min(y0, sy);
      x1 = Math.max(x1, sx);
      y1 = Math.max(y1, sy);
    }
    // a man's height above the highest foot, a little round the rest
    const k = (W / cam.viewW) * 1.0;
    return { x0: Math.max(0, Math.round(x0 - k)), y0: Math.max(0, Math.round(y0 - 2.5 * k)), x1: Math.min(W, Math.round(x1 + k)), y1: Math.min(H, Math.round(y1 + k)) };
  });
  const alive = await p.evaluate(() => window.__alive());
  await p.screenshot({ path: `${out}/${name}-${i}.png` });
  await p.evaluate(() => {
    for (const o of window.__fxObjs()) if (!('__v' in o.userData)) (o.userData.__v = o.layers.mask), (o.layers.mask = 0);
  });
  await settle();
  await p.screenshot({ path: `${out}/${name}-${i}-nofx.png` });
  await p.evaluate(() => {
    for (const o of window.__markObjs()) if (!('__v' in o.userData)) (o.userData.__v = o.layers.mask), (o.layers.mask = 0);
  });
  await settle();
  await p.screenshot({ path: `${out}/${name}-${i}-nomarks.png` });
  await p.evaluate(() => {
    for (const o of [...window.__fxObjs(), ...window.__markObjs()]) if ('__v' in o.userData) (o.layers.mask = o.userData.__v), delete o.userData.__v;
  });
  rows.push({ i, box, alive });
}
// and the fight goes on a while longer, counted but not shot
const more = [];
for (let k = 0; k < extra * 5; k++) {
  await step(0.2);
  more.push(await p.evaluate(() => window.__alive()));
}
const t1 = await p.evaluate(() => window.game.time);
const calls = await p.evaluate(() => window.__calls);
const perSec = Object.fromEntries(
  Object.entries(calls)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => [k, Math.round((v / (t1 - t0)) * 10) / 10]),
);
const left = await p.evaluate(() => window.game.players.map((q) => q.units.filter((u) => !u.dead).length));
const all = [...rows.map((r) => r.alive), ...more];
const sum = (a) => a.particles + a.sprites + a.rings + a.meshes + a.shots;
const alive = {};
for (const k of [...Object.keys(all[0]), 'total']) {
  const v = all.map((a) => (k === 'total' ? sum(a) : a[k]));
  alive[k] = { mean: Math.round(v.reduce((x, y) => x + y, 0) / v.length), max: Math.max(...v) };
}
writeFileSync(`${out}/${name}.json`, JSON.stringify({ scene, f, e, night, scale, seconds: t1 - t0, perSec, alive, frames: rows, left }, null, 1));
console.log(`${out}/${name}.json`);
console.log('calls/s', JSON.stringify(perSec));
console.log('alive', JSON.stringify(alive));
await b.close();
