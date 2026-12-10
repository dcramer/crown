#!/usr/bin/env node
/**
 * The frame-time budget (AGENTS.md: 60 fps with 600 units fighting on screen at 1080p) as one fixed scene:
 * the Sundered Vale on a fixed seed, two AIs spectated, and 600 soldiers (300 a side, footmen, archers and
 * riders) in two close-ranked blocks locked on the open ground nearest the middle, all in the camera's view at
 * 4x (--scale: the widest zoom that draws units as sprites, not blips; the game opens at 10x at 1080p, which shows
 * fewer); the fallen and anyone chased off the screen are replaced from the rear ranks, so 600 stay in
 * view all through the window. Reports the frame rate, frame-time percentiles, where a frame's main-thread work
 * goes (sim steps, AI think, fog, flow fields, looks and sprite batching, effects, HUD, terrain, the render
 * call), the GPU's time for the render where the driver exposes a timer, and the units on screen (mean and
 * fewest sampled); it fails when the fewest falls under 95% of --units, a scene no longer showing its claim.
 *
 *   node tools/perf-scene.mjs [--url http://localhost:5206[,http://localhost:5207]] [--runs 1] [--secs 12]
 *     [--size 1920x1080] [--scale n] [--units 600] [--map vale] [--night] [--storm] [--uncapped] [--swiftshader]
 *     [--startup] [--json] [--min-fps n] [--max-draws n] [--fa crown,horn] [--statuses] [--select] [--wood]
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
// (3x by default, not the game's 4x: the budget is 600 fighting on one 1080p screen, which 4x can't hold)
const scale = Number(flag('--scale', 4));
const uncapped = args.includes('--uncapped');
const night = args.includes('--night');
// --storm: a ley storm raging all through the window (its rain, cast and lightning on the frame's bill)
const storm = args.includes('--storm');
// --statuses: seven soldiers in eight carry a status for the whole fight (Frozen, chilled, rooted, dazed, bloodraged,
// warded, striding: render/statusLook.ts), so their looks are on the frame's bill
const statuses = args.includes('--statuses');
// --select: the first side's whole army selected all through the fight (render/SelectMarks.ts: rings and brackets)
const select = args.includes('--select');
// --wood: the field half dense wood, the fight on its open half and in its edge (render/TreeSprites.ts on the bill)
const wood = args.includes('--wood');
const json = args.includes('--json');
const minFps = Number(flag('--min-fps', 0));
const maxDraws = Number(flag('--max-draws', 0));
// the real GPU, or CI's software GL (--swiftshader)
const gpu = args.includes('--swiftshader') ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'];
const browser = await chromium.launch({ executablePath: browserPath(), args: [...gpu, ...(uncapped ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] });

async function measure(base) {
  const page = await browser.newPage({ viewport: { width: vw, height: vh } });
  page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));
  // (a url may carry a query of its own, A/B'd against the same build without it)
  const [origin, q] = base.split('?');
  await page.goto(`${origin.replace(/\/$/, '')}/?${q ? q + '&' : ''}play=1&f=${fa}&e=${fb}&d=normal&spectate=1&map=${map}&seed=4242`);
  await page.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 50 });
  // the whole map painted now, rather than waiting on the background painter (minutes on CI's software GL)
  await page.evaluate(() => window.game.terrain.paintAll());
  const r = await page.evaluate(
    async ([n, scale, secs, night, statuses, storm, select, wood]) => {
      const g = window.game;
      // every unit drawn: the fog would hide whatever the spectator hasn't seen yet
      g.revealMap(true);
      if (scale) g.rig.setZoom(scale);
      // the middle of the night: the light map, torchlit rims and the night grade all at work
      if (night) {
        g.time = 360 + 45 + 60;
        g.weather.tick(0);
      }
      if (storm) {
        g.weather.storm = 'raging';
        g.weather.stormT = 1e9;
      }
      // the field: the screen-sized stretch of open ground (fewest trees, rocks and water) within 60 of the map's
      // middle, so the whole fight fits one screen at this zoom (the Vale's very middle is the river)
      const N = 256;
      const { w: vw, h: vh } = g.renderer.viewSize;
      const W = Math.ceil(vw / 2),
        H = Math.ceil(vh / 2);
      const P = new Int32Array((N + 1) * (N + 1)),
        T = new Int32Array((N + 1) * (N + 1));
      for (let z = 0; z < N; z++)
        for (let x = 0; x < N; x++) {
          P[(z + 1) * (N + 1) + x + 1] = (g.map.landFree(x, z) ? 0 : 1) + P[z * (N + 1) + x + 1] + P[(z + 1) * (N + 1) + x] - P[z * (N + 1) + x];
          T[(z + 1) * (N + 1) + x + 1] = (g.map.trees[z * N + x] ? 1 : 0) + T[z * (N + 1) + x + 1] + T[(z + 1) * (N + 1) + x] - T[z * (N + 1) + x];
        }
      const sum = (A, x, z) => A[(z + H) * (N + 1) + x + W] - A[z * (N + 1) + x + W] - A[(z + H) * (N + 1) + x] + A[z * (N + 1) + x];
      let C = { x: N, z: N, blocked: Infinity };
      for (let z = 0; z + H <= N; z++)
        for (let x = 0; x + W <= N; x++) {
          const cx = (x + W / 2) * 2,
            cz = (z + H / 2) * 2;
          if (Math.hypot(cx - N, cz - N) > (wood ? 160 : 60)) continue;
          // (--wood: trees on about half the field and little else in the way)
          const blocked = wood ? Math.abs(sum(T, x, z) - W * H * 0.45) + (sum(P, x, z) - sum(T, x, z)) * 4 : sum(P, x, z);
          if (blocked < C.blocked) C = { x: cx, z: cz, blocked };
        }
      // the fight: each side's soldiers in a close-ranked block, its front line at the middle of the field facing
      // the foe's (two sides: left and right), at the separation distance, on open ground only. Mixed arms:
      // footmen, archers, riders.
      const sides = g.players.length;
      const keys = ['melee', 'ranged', 'melee', 'cavalry'];
      const per = Math.ceil(n / sides);
      const gap = 0.95; // two footmen's separation (Unit.move: (ra + rb) * 2) plus a little
      const files = Math.floor((vh - 6) / gap);
      const inView = (x, z) => Math.abs(x - C.x) < vw / 2 - 1 && Math.abs(z - C.z) < vh / 2 - 1;
      const bands = [];
      for (let t = 0; t < sides; t++) {
        const a = (t / sides) * Math.PI * 2;
        const ax = Math.cos(a),
          az = Math.sin(a);
        // rank r back from the front line (2 from the foe's), file f across it; a slot on a tree or water is skipped
        const slots = [];
        for (let r = 0; slots.length < per && r < 60; r++)
          for (let f = 0; f < files && slots.length < per; f++) {
            const o = (f - (files - 1) / 2) * gap,
              x = C.x + ax * (1 + r * gap) - az * o,
              z = C.z + az * (1 + r * gap) + ax * o;
            if (inView(x, z) && g.map.landFree(Math.floor(x / 2), Math.floor(z / 2))) slots.push({ x, z });
          }
        bands.push({ t, slots, next: 0 });
      }
      let made = 0;
      const spawn = (b, i) => {
        const s = b.slots[i % b.slots.length];
        const u = g.spawnUnit(keys[i % 4], b.t, g.players[b.t].faction, s.x, s.z);
        if (select && b.t === 0) {
          u.setSelected(true);
          g.selection.push(u);
        }
        if (statuses) {
          const k = made++ % 8,
            end = g.time + 1e4;
          if (k === 0) u.frozenUntil = end;
          else if (k === 1) {
            u.chill = 3;
            u.chillUntil = end;
          } else if (k === 2) u.rootedUntil = u.rootsUntil = end;
          else if (k === 3) u.stun(1e4, true);
          else if (k === 4) u.bloodrageUntil = end;
          else if (k === 5) {
            u.ward = 1e6;
            u.wardUntil = end;
          } else if (k === 6) u.strideUntil = end;
        }
        return u;
      };
      // each side closes on the middle; a group's move forms it up there (Game.issueMove), so the blocks lock
      for (const b of bands) g.issueMove(b.slots.map((_, i) => spawn(b, i)), C.x, C.z, 'attackMove');
      g.rig.jumpTo(C.x, C.z);
      // the camera stays on the field: a watched game's director (ui/director.ts) would take it to the thickest
      // fight, wherever that drifts, unless it caught this jump as the viewer's; off it, the rear ranks pour in
      const director = g.hud?.input?.observer?.director;
      if (director) director.update = () => {};
      // units in the camera's view, drawn (in sight) and alive, and seen[t] of each side's. The HUD's bar covers
      // the bottom 156 px of the view, but what stands under it is drawn all the same.
      const seen = new Array(sides).fill(0);
      const onScreen = () => {
        const cam = g.camera,
          hw = cam.viewW / 2,
          hh = cam.viewH / 2;
        seen.fill(0);
        let k = 0;
        for (const e of g.entities) {
          if (e.kind !== 'unit' || e.dead || !(g.view?.shown ? g.view.shown(e) : e.model.root.visible)) continue;
          // the screen's y is depth less height (render/Renderer.ts PixelCamera)
          if (Math.abs(e.pos.x - cam.cx) < hw && Math.abs(e.pos.z - e.pos.y - cam.cz) < hh) {
            k++;
            if (e.team < sides) seen[e.team]++;
          }
        }
        return k;
      };
      // reinforcements: whoever falls or is chased off the screen is replaced from the rear ranks, a few a frame,
      // so n stay in view all through the window (a long fight's middle, not its last thinning seconds). Each is sent
      // on alone: a group of three or more lays a flow field, and a slower build, losing more men a frame, would lay
      // more of them and look slower still
      const reinforce = () => {
        onScreen();
        for (const b of bands)
          for (let k = 0; k < Math.min(8, per - seen[b.t]); k++) g.issueMove([spawn(b, b.slots.length - 1 - (b.next++ % (2 * files)))], C.x, C.z, 'attackMove');
      };
      // the blocks meet within a second or two: measure from when the lines are locked
      await new Promise((ok) => {
        const end = performance.now() + 3000;
        const f = (now) => {
          reinforce();
          if (now < end) requestAnimationFrame(f);
          else ok();
        };
        requestAnimationFrame(f);
      });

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
      // sim steps a frame: a frame that ran long runs two or more the next time, so a spike can feed itself
      let steps = 0;
      const step = g.tick;
      g.tick = function (...a) {
        steps++;
        return step.apply(this, a);
      };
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
      const stepsN = [];
      g.frame = function (...a) {
        const s = performance.now();
        const v = frame.apply(this, a);
        const f = performance.now() - s;
        // this frame's draw plus the sim steps run since the last one
        work.push(f + acc['sim step']);
        stepsN.push(steps);
        steps = 0;
        for (const k in acc) {
          parts[k].push(acc[k]);
          acc[k] = 0;
        }
        return v;
      };
      const iv = [];
      const unitsOnScreen = [];
      // effect sprites alive: particles, atlas sprites (blows, falls, spells), rings, one-off meshes, shots in flight
      const fxAlive = [];
      const alive = () => {
        const x = v.fx;
        const n = (o, k) => (o && typeof o[k] === 'number' ? o[k] : 0);
        return ['glow', 'smoke', 'dirt', 'powder', 'flames'].reduce((a, k) => a + n(x[k], 'count'), 0) + n(x.fsprites, 'live') + n(x.spells?.sprites, 'live') + n(x.spells?.rings, 'live') + (x.sfx?.length ?? 0) + n(v.shots?.shots, 'n');
      };
      const draws = [];
      let last = performance.now();
      await new Promise((done) => {
        const end = last + secs * 1000;
        const tick = (now) => {
          iv.push(now - last);
          last = now;
          reinforce();
          if (iv.length % 30 === 0) draws.push(g.renderer.renderer.info.render.calls);
          if (iv.length % 10 === 0) unitsOnScreen.push(onScreen());
          if (iv.length % 10 === 5) fxAlive.push(alive());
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
      // the slowest 5% of frames by work, part by part: what a dropped frame is made of
      const cut = pct(work, 0.95);
      const slowAt = work.map((w, i) => (w >= cut ? i : -1)).filter((i) => i >= 0);
      const slow = { steps: mean(slowAt.map((i) => stepsN[i])) };
      for (const k in parts) slow[k] = mean(slowAt.map((i) => parts[k][i]));
      return {
        frames: iv.length,
        fps: 1000 / mean(iv),
        p50: pct(iv, 0.5),
        p95: pct(iv, 0.95),
        p99: pct(iv, 0.99),
        work: mean(work),
        workP95: pct(work, 0.95),
        workMax: Math.max(0, ...work),
        gpu: gpuMs.length ? mean(gpuMs) : null,
        breakdown,
        slow,
        steps: mean(stepsN),
        units: g.entities.filter((e) => e.kind === 'unit' && !e.dead).length,
        onScreen: Math.round(mean(unitsOnScreen)),
        onScreenMin: Math.min(...unitsOnScreen),
        fx: Math.round(mean(fxAlive)),
        fxMax: Math.max(...fxAlive),
        scale: g.renderer.scale,
        draws: Math.max(...draws),
      };
    },
    [units, scale, secs, night, statuses, storm, select, wood],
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
      const list = (b) =>
        Object.entries(b)
          .filter(([k, v]) => v >= 0.05 && k !== 'steps')
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => `${k} ${v.toFixed(2)}`)
          .join(', ');
      console.log(
        `${u} ${map}${night ? ' night' : ''}${storm ? ' storm' : ''} ${vw}x${vh}@${r.scale}x: ${f(r.fps)} fps (frame p50 ${f(r.p50)} p95 ${f(r.p95)} p99 ${f(r.p99)} ms); main-thread work ${f(r.work)} ms (p95 ${f(r.workP95)}, worst ${f(r.workMax)})` +
          `${r.gpu !== null ? `, GPU ${r.gpu.toFixed(2)} ms` : ''}; ${r.units} units, ${r.onScreen} on screen (fewest ${r.onScreenMin}), up to ${r.draws} draws, ${r.fx} effect sprites alive (most ${r.fxMax}); load ${load.toFixed(0)}\n    ms/frame (${r.steps.toFixed(2)} sim steps): ${list(r.breakdown)}` +
          `\n    slowest 5% by work (${r.slow.steps.toFixed(2)} sim steps): ${list(r.slow)}`,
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
  // the scene has to show what it claims: n units in view all through the window, not a fight half off the screen
  const fewest = Math.min(...rs.map((r) => r.onScreenMin));
  if (fewest < units * 0.95) {
    console.error(`${u}: as few as ${fewest} units on screen, not the ${units} the scene is meant to show`);
    fail = true;
  }
}
process.exit(fail ? 1 : 0);
