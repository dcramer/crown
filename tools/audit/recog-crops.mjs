#!/usr/bin/env node
/**
 * Crops for a blind read of who's who in a fight, as a player sees it (round 13's shared format,
 * docs/art/production/director/r13/recognition/measure/README.md): two peoples, blue against red, ten a side with
 * every role (worker, melee, ranged, caster, cavalry, siege, the hero), spawned in loose blobs facing every way and
 * sent at each other on open ground, shot on the real GPU at the game's own zoom with the HUD hidden, a moment after
 * they meet and again in the melee. For each target, a crop centred on the midpoint of its feet and head, other
 * units left in, no mark on it: the crop at 1:1 and the same enlarged 3× (nearest) side by side, under an opaque
 * name. A crop is 160 px, or 1.3 times the target's drawn height with its ground ring (a hero's, or the selection
 * mark's) where that's more, and holds its head, feet and whole ring 8 px clear of its edges (a 4× Dame Isolde,
 * 172 px tall, lost her feet and ring from a 160 px crop); the enlarged panel is capped at 480 px.
 *
 * Writes, in the out dir:
 *  - crops/c0001.png …   the only folder a blind reader is given;
 *  - key.json            crop id → people, role, unit key, team, hour, map, zoom, height on screen, scene;
 *  - crowd.json          every unit of every shot as the screen drew it (its window of rendered pixels about its
 *                        feet, at one sample per art pixel, and its own mask): `rolecheck.mjs --crowd` reads it;
 *  - frames/             the full shots (for plates; never for the reader).
 *
 * Every people × role × hour × map gets a crop, then the rest are drawn at random up to --count; then shuffled.
 * The capture is a function of the seed: each scene is paused the moment it loads and stepped to a fixed frame,
 * every move is fixed sim steps with the page paused, and the draw is from sim state (units in id order, kept or
 * left by where their feet land), so two builds crop the same units at the same moments.
 * `--target crown` centres crops on that people's units only (the crowd around them as ever), dealt evenly over
 * its roles and the hours, and a unit may be cropped once at each moment.
 * A unit mostly hidden is never a target: more than half its drawn pixels covered by a unit drawn in front of it or
 * by an effect (the shot again with it alone left out: where nothing changes, something else is drawn there). The
 * two shots that measure it draw every unit in its facing's first frame: the poses the view's clock had reached
 * differ between runs, and moved who was half hidden.
 *
 *   node tools/audit/recog-crops.mjs out/ --url http://localhost:5201
 *     [--res 1080|1440|2160|WxH] [--zoom 1..5]   the screen, and a zoom other than the game's own (as the wheel sets it)
 *     [--maps vale] [--times day,night] [--pairs crown-horn,horn-crown,…]   the grid of scenes
 *     [--extra winter:night:crown-horn,…]    scenes besides the grid (map:hour:blue-red)
 *     [--count 120] [--seed 1] [--crop 160] [--query '&x=1']   (--query is added to the play URL: a prototype's switch)
 *     [--target crown]                       crops on one people's units only
 *     [--covered 0.5]                        leave out a target with more than this share of it covered (1: keep all)
 *     [--exclude a/key.json,b/key.json]      leave out the targets those runs found covered too (the same scenes and
 *                                            seed: a before and an after each covering different units, the two sets
 *                                            weren't paired; with --covered 1, exactly their union is left out)
 */
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5201');
const RES = { 1080: [1920, 1080], 1440: [2560, 1440], 2160: [3840, 2160] };
const resArg = opt('--res', '1080');
const [width, height] = RES[resArg] ?? resArg.split('x').map(Number);
// a zoom other than the game's own, set as the wheel sets it (the rig, 1 to 5)
const zoom = opt('--zoom', opt('--scale', null));
const maps = opt('--maps', 'vale').split(',');
const times = opt('--times', 'day,night').split(',');
const pairs = opt('--pairs', 'crown-horn,horn-crown,wild-rime,rime-wild,well-coin,coin-well').split(',');
const extra = opt('--extra', 'winter:night:crown-horn').split(',').filter(Boolean);
const count = Number(opt('--count', '120'));
const seed = Number(opt('--seed', '1'));
const SIZE = Number(opt('--crop', '160'));
// the least room round a target's head, feet and ring, and the enlarged panel's cap
const MARGIN = 8,
  BIG = 480;
const query = opt('--query', '');
const target = opt('--target', null);
const COVERED = Number(opt('--covered', '0.5'));
const exclude = new Set(
  (opt('--exclude', '') || '')
    .split(',')
    .filter(Boolean)
    .flatMap((f) => JSON.parse(readFileSync(f, 'utf8')).coveredUnits ?? []),
);
const out = args[0] ?? 'audit/recog';
rmSync(`${out}/crops`, { recursive: true, force: true });
mkdirSync(`${out}/crops`, { recursive: true });
mkdirSync(`${out}/frames`, { recursive: true });

// one seeded stream for layouts and the draw, so a set can be made again
let st = seed >>> 0 || 1;
const rnd = () => {
  st = (st + 0x6d2b79f5) >>> 0;
  let t = st;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const scenes = [];
for (const map of maps) for (const time of times) for (const pair of pairs) scenes.push({ map, time, pair });
for (const e of extra) {
  const [map, time, pair] = e.split(':');
  scenes.push({ map, time, pair });
}

const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

// the window of art pixels kept about each unit's feet for crowd.json (x and y from the anchor)
const WIN = { x0: -40, y0: -64, w: 80, h: 76 };

// ---- crops and patches, in a blank page of its own (canvas decodes the PNGs) ----
const ana = await b.newPage();
await ana.evaluate(() => {
  const imgs = new Map();
  window.load = async (id, b64) => {
    const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
    const c = new OffscreenCanvas(bm.width, bm.height);
    c.getContext('2d').drawImage(bm, 0, 0);
    imgs.set(id, c);
  };
  window.drop = (id) => imgs.delete(id);
  const png = async (c) => {
    const buf = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(s);
  };
  /** The crop at 1:1 and enlarged 3× (nearest; under 3× past `big` px), side by side on a neutral grey, nothing else. */
  window.crop = async (id, x, y, n, big) => {
    const e = Math.min(n * 3, big),
      c = new OffscreenCanvas(n + 16 + e, e),
      g = c.getContext('2d');
    g.fillStyle = '#202020';
    g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(imgs.get(id), x, y, n, n, 0, e - n, n, n);
    g.drawImage(imgs.get(id), x, y, n, n, n + 16, 0, e, e);
    return png(c);
  };
  /** One sample per art pixel (its centre) over a window about a unit's feet: RGB bytes, base64. */
  window.patch = (id, ox, oy, k, win) => {
    const c = imgs.get(id),
      d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const o = new Uint8Array(win.w * win.h * 3);
    for (let y = 0; y < win.h; y++)
      for (let x = 0; x < win.w; x++) {
        const sx = Math.floor((ox + win.x0 + x + 0.5) * k),
          sy = Math.floor((oy + win.y0 + y + 0.5) * k);
        if (sx < 0 || sy < 0 || sx >= c.width || sy >= c.height) continue;
        const s = (sy * c.width + sx) * 4,
          t = (y * win.w + x) * 3;
        o[t] = d[s];
        o[t + 1] = d[s + 1];
        o[t + 2] = d[s + 2];
      }
    let s = '';
    for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode(...o.subarray(i, i + 0x8000));
    return btoa(s);
  };
  /**
   * The share of a unit's own drawn pixels (its mask about its feet, one sample per art pixel) that shot `a` shows
   * and shot `b`, the same view with the unit left out (a clip from bx, by), doesn't: where the two agree, a unit
   * drawn in front of it or an effect covers it. (A small tolerance: night's grade and the water shimmer by the clock.)
   */
  window.seen = (a, b, bx, by, ox, oy, k, win, mask) => {
    const A = imgs.get(a),
      B = imgs.get(b),
      da = A.getContext('2d').getImageData(0, 0, A.width, A.height).data,
      db = B.getContext('2d').getImageData(0, 0, B.width, B.height).data,
      m = atob(mask);
    let all = 0,
      shown = 0;
    for (let y = 0; y < win.h; y++)
      for (let x = 0; x < win.w; x++) {
        if (m.charCodeAt(y * win.w + x) !== 1) continue;
        const sx = Math.floor((ox + win.x0 + x + 0.5) * k),
          sy = Math.floor((oy + win.y0 + y + 0.5) * k);
        if (sx < bx || sy < by || sx >= bx + B.width || sy >= by + B.height || sx >= A.width || sy >= A.height) continue;
        all++;
        const i = (sy * A.width + sx) * 4,
          j = ((sy - by) * B.width + (sx - bx)) * 4;
        if (Math.abs(da[i] - db[j]) + Math.abs(da[i + 1] - db[j + 1]) + Math.abs(da[i + 2] - db[j + 2]) > 24) shown++;
      }
    return all ? shown / all : 0;
  };
});

const ROLES7 = ['worker', 'melee', 'ranged', 'caster', 'cavalry', 'siege', 'hero'];
const candidates = [];
const crowd = [];
// targets left out as mostly covered, and as another run's
const coveredUnits = [];
let excluded = 0;
let shotNo = 0;
for (const [si, sc] of scenes.entries()) {
  const [blue, red] = sc.pair.split('-');
  const p = await b.newPage({ viewport: { width, height } });
  p.on('pageerror', (err) => console.error('pageerror:', err.message));
  await p.routeWebSocket(/./, () => {});
  await p.goto(`${base}/?play=1&f=${blue}&e=${red}&d=easy&seed=7&map=${sc.map}${query}`);
  // paused the moment it's up, then stepped to a fixed frame: the frame loop runs the sim in real time until then,
  // and how far it got was the page's load time (two runs on one seed cropped different units)
  await p.waitForFunction(() => window.game?.hud && (game.setPaused(true), true), null, { timeout: 120000, polling: 'raf' });
  const START = 240;
  const late = await p.evaluate(
    ([n, seed]) => {
      const g = game;
      if (g.frameNo > n) return g.frameNo;
      while (g.frameNo < n) g.step();
      // the view's own randomness (where sparks, dust and blood land) seeded afresh before each run of steps, whose
      // effects are let off in the steps: an effect over a unit is part of what covers it, and the frames drawn
      // between (their count is the page's timing) draw from it too
      let st = 1;
      window.__reseed = (k) => (st = (seed + k * 7919) >>> 0 || 1);
      __reseed(0);
      // and the view's clock held still through a run of steps (a firelight let off at most every 120 ms of the
      // page's time drew from the stream or didn't)
      window.__held = (k, run) => {
        const now = performance.now;
        performance.now = () => 1e7 + k * 1e5;
        try {
          run();
        } finally {
          performance.now = now;
        }
      };
      Math.random = () => {
        st = (st + 0x6d2b79f5) >>> 0;
        let t = st;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      return 0;
    },
    [START, seed * 1000 + si],
  );
  if (late) throw new Error(`${sc.pair}: the game ran ${late} frames before it was paused (START is ${START})`);
  // the HUD hidden, its overlay canvas (field bars) and the minimap with it
  await p.addStyleTag({ content: 'body *{visibility:hidden !important} #app > canvas:first-child{visibility:visible !important}' });
  // the layout drawn here, from the seeded stream: positions and headings for twenty
  const lay = Array.from({ length: 20 }, () => ({ dx: (rnd() * 2 - 1) * 2.2, dz: (rnd() * 2 - 1) * 2.6, h: (rnd() * 2 - 1) * Math.PI }));
  const scale = await p.evaluate(
    async ([sc, lay, zoom]) => {
      const { HERO } = await import('/src/pixel/artcheck.ts');
      const g = game;
      if (zoom) g.rig.setZoom(Number(zoom));
      g.revealMap(true);
      if (sc.time === 'night') {
        g.time = 360 + 45 + 60;
        g.weather.tick(0);
      }
      // open ground near the hall (as crowd.mjs picks it)
      const hall = g.players[g.localTeam].buildings[0];
      const FW = 30,
        FH = 20;
      let best = null;
      for (let tz = hall.tz - 50; tz < hall.tz + 50; tz += 2)
        for (let tx = hall.tx - 50; tx < hall.tx + 50; tx += 2) {
          let bad = 0;
          for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
          const s = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.05;
          if (!best || s < best.s) best = { tx, tz, s };
        }
      const cx = (best.tx + FW / 2) * 2,
        cz = (best.tz + FH / 2) * 2;
      const foe = g.teams().find((t) => t !== 0 && !g.allied(0, t)) ?? 1;
      const KINDS = (f) => ['worker', 'melee', 'melee', 'melee', 'ranged', 'ranged', 'caster', 'cavalry', 'siege', HERO[f]];
      window.__crowd = [];
      [
        [0, g.players[0].faction, -1],
        [foe, g.players[foe].faction, 1],
      ].forEach(([team, f, side], si) =>
        KINDS(f).forEach((k, i) => {
          const L = lay[si * 10 + i];
          // (the siege stands back, at its range)
          const x = cx + side * (k === 'siege' ? 6.5 : 3.2) + L.dx,
            z = cz + L.dz;
          __crowd.push({ u: g.spawnUnit(k, team, f, x, z, L.h), f, team, side, kind: k });
        }),
      );
      __reseed(1);
      __held(1, () => g.simulate(0.1));
      for (const c of __crowd) {
        const tx = cx - c.side * 3,
          tz = c.u.pos.z;
        c.u.command(c.kind === 'worker' ? { type: 'move', x: cx + c.side * 1.5, z: tz } : { type: 'attackMove', x: tx, z: tz });
      }
      window.__mid = { x: cx, z: cz };
      window.__foe = foe;
      // the view's unit batch through a filter: one unit left out, and (__still) every unit of the fight in its
      // facing's first frame, unflashed
      const sp = g.view.sprites,
        build = sp.build.bind(sp);
      window.__hide = null;
      window.__still = false;
      sp.build = (cam) => {
        const all = sp.list;
        sp.list = all.filter((s) => s.root !== __hide);
        const roots = __still ? new Set(__crowd.map((c) => g.view.look(c.u)?.model.root)) : null,
          held = roots ? sp.list.filter((s) => roots.has(s.root)).map((s) => [s, s.col, s.flash]) : [];
        for (const [s] of held) (s.col = 0), (s.flash = 0);
        build(cam);
        for (const [s, col, flash] of held) (s.col = col), (s.flash = flash);
        sp.list = all;
      };
      return g.renderer.scale;
    },
    [sc, lay, zoom],
  );
  for (const [mi, dt] of [0.9, 1.6].entries()) {
    const units = await p.evaluate(async ([dt, win, mi]) => {
      const g = game;
      // (stepped while paused: the frame loop adds no steps of its own)
      __reseed(2 + mi);
      __held(2 + mi, () => g.simulate(dt));
      const live = __crowd.filter((c) => !c.u.dead).sort((a, b) => a.u.id - b.u.id);
      const mx = live.reduce((s, c) => s + c.u.pos.x, 0) / live.length,
        mz = live.reduce((s, c) => s + c.u.pos.z, 0) / live.length;
      g.rig.jumpTo(mx, mz);
      // frames for the view to pose everyone and the camera to come to rest, the sim held still
      await new Promise((r) => {
        let last = '',
          still = 0,
          n = 0;
        const f = () => {
          const at = `${g.camera.cx.toFixed(4)},${g.camera.cz.toFixed(4)}`;
          still = at === last ? still + 1 : 0;
          last = at;
          if ((still >= 6 && n >= 8) || ++n > 600) r();
          else requestAnimationFrame(f);
        };
        f();
      });
      const { ROLE } = await import('/src/pixel/artcheck.ts');
      const r = g.renderer,
        k = r.scale,
        v = g.camera.position.clone();
      return live.map((c) => {
        const s = g.view.look(c.u)?.model.sprite;
        if (!s) return null;
        const sh = s.sheet,
          d = sh.canvas.getContext('2d', { willReadFrequently: true }).getImageData(s.col * sh.fw, s.row * sh.fh, sh.fw, sh.fh).data;
        // feet-to-head from the facing's first frame, not the one the view's clock has reached (a stride or a
        // swing moved the crop's centre between two runs of one seed)
        const d0 = sh.canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, s.row * sh.fh, sh.fw, sh.fh).data;
        let y0 = 1e9,
          y1 = -1,
          x0 = 1e9,
          x1 = -1;
        for (let y = 0; y < sh.fh; y++)
          for (let x = 0; x < sh.fw; x++)
            if (d0[(y * sh.fw + x) * 4 + 3] > 128) (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y)), (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x));
        // the ground ring about its feet, in art px (render/HeroRings.ts `put`, render/Looks.ts's selection mark): a
        // hero's grown four clear of the selection line, either with its ink
        const hero = !!c.u.def.hero,
          rx = (s.baseW + 8) / 2 + (hero ? 5 : 1),
          ry = 6 + (hero ? 5 : 1);
        const p = s.root.getWorldPosition(v.clone());
        v.set(p.x + s.dx, p.y + s.dy, p.z).project(g.camera);
        // the anchor in art pixels on the render target, put on its grid as the cell's origin lands
        const ax = Math.round((v.x * 0.5 + 0.5) * r.rtW - sh.ax) + sh.ax,
          ay = Math.round((-v.y * 0.5 + 0.5) * r.rtH - sh.ay) + sh.ay;
        // and the ground ring's centre (the selection mark's and a hero's sit at the root, not the sprite's anchor)
        v.set(p.x + 0.1, p.y - 0.05, p.z).project(g.camera);
        const gx = (v.x * 0.5 + 0.5) * r.rtW,
          gy = (-v.y * 0.5 + 0.5) * r.rtH;
        // its own pixels in the window about its feet (1 where the cell is drawn)
        const m = new Uint8Array(win.w * win.h);
        for (let y = 0; y < win.h; y++)
          for (let x = 0; x < win.w; x++) {
            const cx = sh.ax + win.x0 + x,
              cy = sh.ay + win.y0 + y;
            if (cx >= 0 && cy >= 0 && cx < sh.fw && cy < sh.fh && d[(cy * sh.fw + cx) * 4 + 3] > 128) m[y * win.w + x] = 1;
          }
        let mask = '';
        for (let i = 0; i < m.length; i += 0x8000) mask += String.fromCharCode(...m.subarray(i, i + 0x8000));
        // and in the facing's first frame, as the cover is measured
        const m0 = new Uint8Array(win.w * win.h);
        for (let y = 0; y < win.h; y++)
          for (let x = 0; x < win.w; x++) {
            const cx = sh.ax + win.x0 + x,
              cy = sh.ay + win.y0 + y;
            if (cx >= 0 && cy >= 0 && cx < sh.fw && cy < sh.fh && d0[(cy * sh.fw + cx) * 4 + 3] > 128) m0[y * win.w + x] = 1;
          }
        let mask0 = '';
        for (let i = 0; i < m0.length; i += 0x8000) mask0 += String.fromCharCode(...m0.subarray(i, i + 0x8000));
        return {
          id: c.u.id,
          f: c.f,
          team: c.team === 0 ? 'blue' : 'red',
          k: c.kind,
          role: ROLE[c.kind] ?? 'other',
          ax,
          ay,
          // the feet on screen (sim state: where the unit stands), and feet-to-head, the cell's drawn rows
          feetX: ax * k,
          feetY: ay * k,
          top: (ay - sh.ay + y0) * k,
          bottom: (ay - sh.ay + y1 + 1) * k,
          cx: ax * k,
          // what the crop must hold: the body's box and the ring's, on the screen
          box: [Math.min(ax - sh.ax + x0, gx - rx) * k, Math.min(ay - sh.ay + y0, gy - ry) * k, Math.max(ax - sh.ax + x1 + 1, gx + rx) * k, Math.max(ay - sh.ay + y1 + 1, gy + ry) * k],
          mask: btoa(mask),
          mask0: btoa(mask0),
        };
      });
    }, [dt, WIN, mi]);
    const name = `s${String(si + 1).padStart(2, '0')}-${sc.map}-${sc.time}-${sc.pair}-m${mi + 1}`;
    const buf = await p.screenshot();
    writeFileSync(`${out}/frames/${name}.png`, buf);
    const id = `f${shotNo++}`;
    await ana.evaluate(([id, b64]) => load(id, b64), [id, buf.toString('base64')]);
    // the measure's own shot of everyone held in a first frame
    const redraw = (hideId, still) =>
      p.evaluate(
        ([uid, still]) =>
          new Promise((r) => {
            window.__hide = uid === null ? null : (game.view.look(__crowd.find((c) => c.u.id === uid).u)?.model.root ?? null);
            window.__still = still;
            requestAnimationFrame(() => requestAnimationFrame(r));
          }),
        [hideId, still],
      );
    if (COVERED < 1) {
      await redraw(null, true);
      await ana.evaluate(([b64]) => load('held', b64), [(await p.screenshot()).toString('base64')]);
    }
    for (const u of units.filter(Boolean)) {
      const rgb = await ana.evaluate(([id, ox, oy, k, win]) => patch(id, ox, oy, k, win), [id, u.ax, u.ay, scale, WIN]);
      const { mask, mask0, ...rest } = u;
      crowd.push({ scene: name, map: sc.map, time: sc.time, pair: sc.pair, moment: mi + 1, scale, ...rest, mask, rgb });
      // kept or left by where its feet land (a head a few pixels taller mustn't change who's drawn), then centred
      // on feet and head, held on the screen
      if (u.feetX < SIZE / 2 || u.feetX > width - SIZE / 2 || u.feetY < SIZE * 0.75 || u.feetY > height - SIZE / 4) continue;
      if (!ROLES7.includes(u.role) || (target && u.f !== target)) continue;
      // (a unit at a moment, as two runs of the same scenes name it)
      const cover = `${si}/${u.id}/${mi + 1}`;
      if (exclude.has(cover)) {
        excluded++;
        continue;
      }
      if (COVERED < 1) {
        // the scene again without it, clipped to its window (two frames drawn, the sim and the effects held still)
        const clip = { x: Math.max(0, Math.floor((u.ax + WIN.x0) * scale)), y: Math.max(0, Math.floor((u.ay + WIN.y0) * scale)) };
        clip.width = Math.min(width, Math.ceil((u.ax + WIN.x0 + WIN.w) * scale)) - clip.x;
        clip.height = Math.min(height, Math.ceil((u.ay + WIN.y0 + WIN.h) * scale)) - clip.y;
        await redraw(u.id, true);
        const without = await p.screenshot({ clip });
        await ana.evaluate(([b64]) => load('without', b64), [without.toString('base64')]);
        const shown = await ana.evaluate(([bx, by, ox, oy, k, win, mask]) => seen('held', 'without', bx, by, ox, oy, k, win, mask), [clip.x, clip.y, u.ax, u.ay, scale, WIN, mask0]);
        if (1 - shown > COVERED) {
          console.log(`  left out: ${u.team} ${u.k} #${u.id} at ${Math.round(u.feetX)},${Math.round(u.feetY)}, ${Math.round(shown * 100)}% shown`);
          coveredUnits.push(cover);
          continue;
        }
      }
      const [bx0, by0, bx1, by1] = u.box,
        n = Math.max(SIZE, Math.ceil(1.3 * (by1 - by0)), Math.ceil(bx1 - bx0) + 2 * MARGIN, Math.ceil(by1 - by0) + 2 * MARGIN);
      // centred on the body, then moved as little as holds the box with its margin, then held on the screen
      const hold = (c, lo, hi) => Math.min(Math.floor(lo) - MARGIN, Math.max(Math.ceil(hi) + MARGIN - n, c));
      const x = Math.min(width - n, Math.max(0, hold(Math.round(u.cx) - n / 2, bx0, bx1))),
        y = Math.min(height - n, Math.max(0, hold(Math.round((u.top + u.bottom) / 2) - n / 2, by0, by1)));
      candidates.push({ shot: id, x, y, n, scene: name, si, map: sc.map, time: sc.time, pair: sc.pair, moment: mi + 1, scale, unitId: u.id, people: u.f, role: u.role, unit: u.k, team: u.team, heightPx: Math.round(u.bottom - u.top) });
    }
    // (every unit drawn again, as it stands, before the next moment's shot)
    await p.evaluate(() => ((window.__hide = null), (window.__still = false)));
    console.log(`${name}: ${units.filter(Boolean).length} units, scale ${scale}`);
  }
  await p.close();
  // (the shots stay loaded in the measure's page for the crops below)
}

// ---- the draw: one of every people × role × hour × map, then at random to the count, one crop per unit at most ----
// (in sim order, scene, moment and unit id, before the seeded shuffle)
candidates.sort((a, b) => a.si - b.si || a.moment - b.moment || a.unitId - b.unitId);
const pool = shuffle(candidates);
const picked = [],
  used = new Set();
const unitKey = (c) => (target ? `${c.si}/${c.unitId}/${c.moment}` : `${c.si}/${c.unitId}`);
const groups = new Map();
for (const c of pool) {
  const g = `${c.people}/${c.role}/${c.time}/${c.map}`;
  if (!groups.has(g)) groups.set(g, c);
}
for (const c of groups.values()) picked.push(c), used.add(unitKey(c));
// (one people's crops dealt round each role and hour in turn: drawn at random, a target's melee and ranged, five
// a side, took most of the count and its hero a handful)
const deal = target ? [...Map.groupBy(pool, (c) => `${c.role}/${c.time}`).values()] : [pool];
for (let more = true; more && picked.length < count; ) {
  more = false;
  for (const g of deal) {
    const c = g.find((c) => !used.has(unitKey(c)));
    if (!c || picked.length >= count) continue;
    picked.push(c);
    used.add(unitKey(c));
    more = true;
    if (!target) break;
  }
}
shuffle(picked);
const key = { made: new Date().toISOString(), url: base, query, target, res: `${width}x${height}`, zoom: zoom ? Number(zoom) : 'default', scale: candidates[0]?.scale, crop: SIZE, seed, scenes: scenes.length, candidates: candidates.length, covered: coveredUnits.length, coveredBar: COVERED, coveredUnits, excluded, items: {} };
for (const [i, c] of picked.entries()) {
  const id = `c${String(i + 1).padStart(4, '0')}`;
  const png = await ana.evaluate(([s, x, y, n, big]) => crop(s, x, y, n, big), [c.shot, c.x, c.y, c.n, BIG]);
  writeFileSync(`${out}/crops/${id}.png`, Buffer.from(png, 'base64'));
  key.items[id] = { unitId: c.unitId, moment: c.moment, people: c.people, role: c.role, unit: c.unit, team: c.team, time: c.time, map: c.map, scale: c.scale, heightPx: c.heightPx, scene: c.scene, pair: c.pair, crop: c.n, at: [c.x + c.n / 2, c.y + c.n / 2] };
}
await b.close();
writeFileSync(`${out}/key.json`, JSON.stringify(key, null, 1));
writeFileSync(`${out}/crowd.json`, JSON.stringify({ win: WIN, units: crowd }));
const missing = [];
for (const f of new Set(scenes.flatMap((s) => s.pair.split('-')).filter((f) => !target || f === target)))
  for (const role of ROLES7)
    for (const s of new Set(scenes.map((s) => `${s.time}/${s.map}`))) {
      const [time, map] = s.split('/');
      if (!scenes.some((x) => x.time === time && x.map === map && x.pair.split('-').includes(f))) continue;
      if (!groups.has(`${f}/${role}/${time}/${map}`)) missing.push(`${f} ${role} ${time} ${map}`);
    }
console.log(`${coveredUnits.length} of ${candidates.length + coveredUnits.length + excluded} candidates left out as more than ${COVERED * 100}% covered, ${excluded} more as covered in --exclude's runs`);
console.log(`${picked.length} crops in ${out}/crops, key in ${out}/key.json, ${crowd.length} units in ${out}/crowd.json${missing.length ? `; no crop for: ${missing.join(', ')}` : ''}`);
