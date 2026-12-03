#!/usr/bin/env node
/**
 * The frame-time budget (AGENTS.md: 60 fps with 600 units fighting on screen at 1080p) as one fixed scene:
 * the Sundered Vale on a fixed seed, two AIs spectated, and 600 soldiers (300 a side) brought together in the
 * middle, watched there. Reports the frame rate, frame-time percentiles, and where a frame's main-thread work
 * goes (sim steps, AI think, fog, flow fields, looks and sprite batching, effects, HUD, terrain, the
 * render call) plus the GPU's time for the render where the driver exposes a timer.
 *
 *   node tools/perf-scene.mjs [--url http://localhost:5206[,http://localhost:5207]] [--runs 1] [--secs 12]
 *     [--size 1920x1080] [--scale n] [--units 600] [--map vale] [--night] [--uncapped] [--swiftshader]
 *     [--startup] [--json] [--min-fps n] [--max-draws n] [--fa crown,horn]
 *
 * Without --url it serves dist/ (run `npm run build` first). Give two urls (a production build of each side:
 * `npx vite preview --port …`) for an A/B: runs alternate between them, so whatever else loads the machine falls
 * on both. `--uncapped` lifts vsync and the frame-rate cap, so the number is the headroom rather than 60. Prints
 * the load average: on a busy machine, compare A/B runs rather than numbers across hours.
 *
 * `--startup` measures startup instead, cold (a fresh profile) and warm (a reload): when the boot loader's
 * stages began, when the title was up and usable (the War Council over its running battle, the loader lifted),
 * and the worst frame in the 1.5 s after it. CI gates startup on CPU time in the smoke test (SMOKE_STARTUP_MS).
 *
 * Gates: `--min-fps n` (the real GPU only: on CI's software GL a frame is ~120 ms of software rasterising and
 * the rate swings by a fifth between runs) and `--max-draws n`, the most draw calls in any sampled frame, which
 * holds steady anywhere: CI runs it (--swiftshader --night) to catch per-unit meshes creeping back.
 */
import os from 'node:os';
import { chromium } from 'playwright-core';
import { serveDist, browserPath } from './smoke/serve.mjs';

const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const served = args.includes('--url') ? null : await serveDist();
const urls = (served ? served.url : flag('--url', '')).split(',').map((u) => u.replace(/\/$/, ''));
const runs = Number(flag('--runs', 1));
const secs = Number(flag('--secs', 12));
const units = Number(flag('--units', 600));
const map = flag('--map', 'vale');
// --fa a,b: the two peoples fighting (a people's art on the hot path is measured in its own fight)
const [fa, fb] = flag('--fa', 'crown,horn').split(',');
const [vw, vh] = flag('--size', '1920x1080').split('x').map(Number);
const scale = Number(flag('--scale', 0));
const uncapped = args.includes('--uncapped');
const night = args.includes('--night');
const json = args.includes('--json');
const minFps = Number(flag('--min-fps', 0));
const maxDraws = Number(flag('--max-draws', 0));
// the real GPU, or CI's software GL (--swiftshader)
const gpu = args.includes('--swiftshader') ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'];
const browser = await chromium.launch({ executablePath: browserPath(), args: [...gpu, ...(uncapped ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] });

async function measure(base) {
  const page = await browser.newPage({ viewport: { width: vw, height: vh } });
  page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));
  await page.goto(`${base}/?play=1&f=${fa}&e=${fb}&d=normal&spectate=1&map=${map}&seed=4242`);
  await page.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 50 });
  // the whole map painted now, rather than waiting on the background painter (minutes on CI's software GL)
  await page.evaluate(() => window.game.terrain.paintAll());
  const r = await page.evaluate(
    async ([n, scale, secs, night]) => {
      const g = window.game;
      // every unit drawn: the fog would hide whatever the spectator hasn't seen yet
      g.revealMap(true);
      if (scale) g.rig.setZoom(scale);
      // the middle of the night: the light map, torchlit rims and the night grade all at work
      if (night) {
        g.time = 360 + 45 + 60;
        g.weather.tick(0);
      }
      // the fight: every side's soldiers in a ring round the middle, each band marching on the far side of it
      const sides = g.players.length;
      const C = 256;
      const keys = ['melee', 'ranged', 'melee', 'cavalry'];
      for (let t = 0; t < sides; t++) {
        const a = (t / sides) * Math.PI * 2;
        const bx = C + Math.cos(a) * 40,
          bz = C + Math.sin(a) * 40;
        const band = [];
        for (let i = 0; i < n / sides; i++) {
          const q = g.landNear(bx + ((i % 10) - 5) * 1.5, bz + (Math.floor(i / 10) - 4) * 1.5, 30);
          if (q) band.push(g.spawnUnit(keys[i % 4], t, g.players[t].faction, q.x, q.z));
        }
        g.issueMove(band, C - Math.cos(a) * 30, C - Math.sin(a) * 30, 'attackMove');
      }
      g.rig.jumpTo(C, C);
      // the armies close in a few seconds: measure from first contact
      await new Promise((ok) => setTimeout(ok, 3000));

      // time spent per frame in each part, summed between two drawn frames
      const parts = {};
      const acc = {};
      const wrap = (o, k, name) => {
        if (!o || typeof o[k] !== 'function') return;
        const f = o[k];
        parts[name] = [];
        acc[name] = 0;
        o[k] = function (...a) {
          const s = performance.now();
          const v = f.apply(this, a);
          acc[name] += performance.now() - s;
          return v;
        };
      };
      wrap(g, 'tick', 'sim step');
      for (const ai of g.ais) wrap(ai, 'update', 'AI think');
      wrap(g.fog, 'update', 'fog');
      wrap(g, 'flowField', 'flow fields');
      // the drawing half lives on the view (render/GameView.ts) since the sim/view split; older builds kept it on the game
      const v = g.view ?? g;
      wrap(v.sky ?? g.weather, 'frame', 'weather & lights');
      wrap(v.fx, 'update', 'effects');
      wrap(v.fx, 'view', 'effects');
      // the effects, sounds and paint the steps asked for, played back before the frame draws (core/outbox.ts)
      wrap(g.outbox, 'drain', 'effects');
      wrap(v.terrain, 'update', 'terrain');
      wrap(v.fogView, 'refresh', 'fog view');
      wrap(g.hud, 'update', 'HUD & minimap');
      wrap(v.sound, 'update', 'sound');
      // every entity's look posed for the frame (render/Looks.ts; a build before it posed units in Unit.draw)
      wrap(v.looks, 'frame', 'looks');
      const someUnit = g.entities.find((e) => e.kind === 'unit');
      if (someUnit) wrap(Object.getPrototypeOf(someUnit), 'draw', 'looks');
      wrap(v.sprites, 'build', 'sprite batches');
      wrap(g.renderer, 'render', 'render call');
      // the GPU's time for the render call, where the driver offers a timer
      const gl = g.renderer.renderer.getContext();
      const tq = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      const gpuMs = [];
      const pending = [];
      if (tq) {
        const render = g.renderer.render;
        g.renderer.render = function (...a) {
          const q = gl.createQuery();
          gl.beginQuery(tq.TIME_ELAPSED_EXT, q);
          const v = render.apply(this, a);
          gl.endQuery(tq.TIME_ELAPSED_EXT);
          pending.push(q);
          while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
            const q0 = pending.shift();
            if (!gl.getParameter(tq.GPU_DISJOINT_EXT)) gpuMs.push(gl.getQueryParameter(q0, gl.QUERY_RESULT) / 1e6);
            gl.deleteQuery(q0);
          }
          return v;
        };
      }
      const frame = g.frame;
      const work = [];
      g.frame = function (...a) {
        const s = performance.now();
        const v = frame.apply(this, a);
        const f = performance.now() - s;
        // this frame's draw plus the sim steps run since the last one
        work.push(f + acc['sim step']);
        for (const k in acc) {
          parts[k].push(acc[k]);
          acc[k] = 0;
        }
        return v;
      };
      const iv = [];
      const unitsOnScreen = [];
      const draws = [];
      let last = performance.now();
      await new Promise((done) => {
        const end = last + secs * 1000;
        const tick = (now) => {
          iv.push(now - last);
          last = now;
          if (iv.length % 30 === 0) draws.push(g.renderer.renderer.info.render.calls);
          if (iv.length % 30 === 0) unitsOnScreen.push(g.entities.filter((e) => e.kind === 'unit' && !e.dead && (g.view.shown ? g.view.shown(e) : e.model.root.visible) && Math.abs(e.pos.x - g.camera.cx) < g.camera.viewW / 2 && Math.abs(e.pos.z - g.camera.cz) < g.camera.viewH / 2).length);
          if (now < end) requestAnimationFrame(tick);
          else done();
        };
        requestAnimationFrame(tick);
      });
      const pct = (a, f) => {
        const s = [...a].sort((x, y) => x - y);
        return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * f))] : 0;
      };
      const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
      iv.shift();
      const breakdown = {};
      for (const k in parts) breakdown[k] = mean(parts[k]);
      return {
        frames: iv.length,
        fps: 1000 / mean(iv),
        p50: pct(iv, 0.5),
        p95: pct(iv, 0.95),
        p99: pct(iv, 0.99),
        work: mean(work),
        workP95: pct(work, 0.95),
        gpu: gpuMs.length ? mean(gpuMs) : null,
        breakdown,
        units: g.entities.filter((e) => e.kind === 'unit' && !e.dead).length,
        onScreen: Math.round(mean(unitsOnScreen)),
        scale: g.renderer.scale,
        draws: Math.max(...draws),
      };
    },
    [units, scale, secs, night],
  );
  await page.close();
  return r;
}

/** The title from a cold profile, then a reload: the boot loader's marks (ms from navigation) and the frame after. */
async function startup(base) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));
  const out = {};
  for (const run of ['cold', 'warm']) {
    if (run === 'cold') await page.goto(`${base}/`);
    else await page.reload();
    await page.waitForFunction(() => window.crownBoot?.marks?.done, null, { timeout: 60000, polling: 20 });
    const worst = await page.evaluate(
      () =>
        new Promise((ok) => {
          let last = performance.now(),
            w = 0;
          const end = last + 1500;
          const f = (t) => {
            w = Math.max(w, t - last);
            last = t;
            if (t < end) requestAnimationFrame(f);
            else ok(w);
          };
          requestAnimationFrame(f);
        }),
    );
    out[run] = { ...(await page.evaluate(() => window.crownBoot.marks)), worst: Math.round(worst) };
  }
  await ctx.close();
  return out;
}

if (args.includes('--startup')) {
  const all = new Map(urls.map((u) => [u, []]));
  for (let i = 0; i < runs; i++)
    for (const u of urls) {
      const r = await startup(u);
      all.get(u).push(r);
      if (!json) for (const k of ['cold', 'warm']) console.log(`${u} ${k}: title usable at ${r[k].done} ms (art ${r[k].art}, building the battle ${r[k].vale ?? '-'}), worst frame after ${r[k].worst} ms; load ${os.loadavg()[0].toFixed(0)}`);
    }
  await browser.close();
  served?.server.close();
  if (json) console.log(JSON.stringify(Object.fromEntries(all), null, 1));
  else
    for (const [u, rs] of all)
      if (rs.length > 1) for (const k of ['cold', 'warm']) console.log(`${u} ${k}: mean of ${rs.length}, title usable at ${Math.round(rs.reduce((a, r) => a + r[k].done, 0) / rs.length)} ms`);
  process.exit(0);
}

const results = new Map(urls.map((u) => [u, []]));
for (let i = 0; i < runs; i++)
  for (const u of urls) {
    const load = os.loadavg()[0];
    const r = { ...(await measure(u)), load };
    results.get(u).push(r);
    if (!json) {
      const f = (v) => v.toFixed(1);
      const parts = Object.entries(r.breakdown)
        .filter(([, v]) => v >= 0.05)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k} ${v.toFixed(2)}`)
        .join(', ');
      console.log(
        `${u} ${map}${night ? ' night' : ''} ${vw}x${vh}@${r.scale}x: ${f(r.fps)} fps (frame p50 ${f(r.p50)} p95 ${f(r.p95)} p99 ${f(r.p99)} ms); main-thread work ${f(r.work)} ms (p95 ${f(r.workP95)})` +
          `${r.gpu !== null ? `, GPU ${r.gpu.toFixed(2)} ms` : ''}; ${r.units} units, ~${r.onScreen} on screen, up to ${r.draws} draws; load ${load.toFixed(0)}\n    ms/frame: ${parts}`,
      );
    }
  }
await browser.close();
served?.server.close();
if (json) console.log(JSON.stringify(Object.fromEntries(results), null, 1));
let fail = false;
for (const [u, rs] of results) {
  const fps = rs.reduce((a, r) => a + r.fps, 0) / rs.length;
  const work = rs.reduce((a, r) => a + r.work, 0) / rs.length;
  if (!json && rs.length > 1) console.log(`${u}: mean of ${rs.length} runs ${fps.toFixed(1)} fps, main-thread work ${work.toFixed(1)} ms`);
  if (minFps && fps < minFps) {
    console.error(`${u}: ${fps.toFixed(1)} fps is under the ${minFps} fps floor`);
    fail = true;
  }
  const draws = Math.max(...rs.map((r) => r.draws));
  if (maxDraws && draws > maxDraws) {
    console.error(`${u}: ${draws} draw calls in a frame, over the ${maxDraws} ceiling (a mesh per unit, lantern or effect again?)`);
    fail = true;
  }
}
process.exit(fail ? 1 : 0);
