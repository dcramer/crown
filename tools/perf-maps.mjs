#!/usr/bin/env node
/**
 * The AGENTS.md budgets on a map, on the real GPU: startup to the first frame, the background terrain paint, then
 * about 600 soldiers (spread over every side) brought together to fight at the middle, watched there for 20 s:
 * frame rate, sim step, fog update and flow-field builds. Prints one line per map.
 *
 *   node tools/perf-maps.mjs [--maps vale,ring,tithe,wheel,hearth,sherds] [--units 600] [--url http://localhost:5206]
 *     [--size 1920x1080] [--scale n]   (the viewport, and a zoom to force instead of the default)
 *
 * Needs a server (it reaches into `window.game`): a production build (`npm run build && npx vite preview`) for
 * startup numbers that mean something. Run nothing else heavy alongside it.
 */
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const base = flag('--url', 'http://localhost:5206').replace(/\/$/, '');
const maps = flag('--maps', 'vale,ring,tithe,wheel,hearth,sherds').split(',');
const units = Number(flag('--units', 600));
const [vw, vh] = flag('--size', '1920x1080').split('x').map(Number);
const force = Number(flag('--scale', 0));
const SIDES = { vale: 2, winter: 2, ring: 8, tithe: 8, wheel: 8, hearth: 8, sherds: 6 };
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
for (const map of maps) {
  const p = await b.newPage({ viewport: { width: vw, height: vh } });
  p.on('pageerror', (e) => console.error(`[${map} pageerror] ${e.message}`));
  const t0 = Date.now();
  await p.goto(`${base}/?play=1&f=crown&e=horn&d=normal&spectate=1&map=${map}&n=${SIDES[map] ?? 2}`);
  await p.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 16 });
  const startup = Date.now() - t0;
  await p.waitForFunction(() => window.game.terrain.queue.length === 0, null, { timeout: 120000, polling: 100 });
  const painted = Date.now() - t0;
  const r = await p.evaluate(async ([n, force]) => {
    const g = window.game;
    if (force) g.rig.setZoom(force);
    const T = (o, k, into) => {
      const f = o[k].bind(o);
      o[k] = (...a) => {
        const s = performance.now();
        const v = f(...a);
        into.push(performance.now() - s);
        return v;
      };
    };
    // every side's soldiers in a ring round the middle, each band marching on the far side of it
    const sides = g.players.length;
    const C = 256; // world units: the middle of a 256-tile map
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
    const step = [],
      fog = [],
      flow = [],
      frame = [];
    T(g, 'tick', step);
    T(g.fog, 'update', fog);
    T(g, 'flowField', flow);
    let last = performance.now();
    await new Promise((done) => {
      const end = last + 20000;
      const tick = (now) => {
        frame.push(now - last);
        last = now;
        if (now < end) requestAnimationFrame(tick);
        else done();
      };
      requestAnimationFrame(tick);
    });
    const st = (a) => {
      const s = [...a].sort((x, y) => x - y);
      const q = (f) => (s.length ? s[Math.min(s.length - 1, Math.floor(s.length * f))] : 0);
      return { mean: s.reduce((x, y) => x + y, 0) / Math.max(1, s.length), p95: q(0.95), max: q(1), n: s.length };
    };
    return { units: g.entities.filter((e) => e.kind === 'unit' && !e.dead).length, step: st(step), fog: st(fog), flow: st(flow), frame: st(frame) };
  }, [units, force]);
  const f = (s) => `${s.mean.toFixed(2)}/${s.p95.toFixed(2)}/${s.max.toFixed(1)}`;
  console.log(`${map.padEnd(7)} startup ${startup} ms, painted ${painted} ms; ${r.units} units: ${(1000 / r.frame.mean).toFixed(0)} fps (frame p95 ${r.frame.p95.toFixed(1)} ms); step ${f(r.step)} ms; fog ${f(r.fog)} ms; flow ${f(r.flow)} ms (${r.flow.n} asked)  [mean/p95/max]`);
  await p.close();
}
await b.close();
