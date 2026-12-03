#!/usr/bin/env node
/**
 * Does a fight stay readable through smoke and under the storm? Staged scenes, measured on the real GPU:
 *
 *   node tools/audit/battle-read.mjs out/ --url http://localhost:5281 [--only volley,grade,base]
 *
 * - `volley`: a late Company line (three handgun squads, two Ribald gun teams, two Outriders, a Powder Cart) fires on a building, by day and at night. Every tenth of a second the frame is
 *   drawn four times, with and without the smoke and with and without the men, which gives how much of each of the
 *   men's pixels shows through the smoke. `cover` is the share of their pixels less than half seen, `loss` the mean
 *   share of them lost, `touched` the share with any smoke over them. Reports the peak, the 90th percentile and the mean while smoke is up, and the
 *   smoke's own area at its peak (a volley should still read as one). Writes the thickest frame of each.
 * - `grade`: a mixed melee in the open, held still, graded calm, under the storm and in a lightning flash, by day
 *   and at night, at 3× (and the storm frames at 1×). Reports the units' mean saturation and value, the ground's
 *   value, the ΔE (CIE76) across every silhouette edge (a unit pixel against the ground pixel beside it), the ΔE of
 *   each body pixel (ink aside) against the mean ground within four pixels of it (`figureDE`, figure against
 *   ground) and the team paint's chroma. Writes each frame.
 * - `base`: a Company Cook Tent, HQ Camp and Armourer's Wagon at 3×, smoking for a few seconds.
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
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5281');
const only = opt('--only', 'volley,grade,base').split(',');
const out = args[0] ?? 'audit/battle-read';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const results = {};

async function open(f, e) {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (err) => console.error('pageerror:', err.message));
  await p.routeWebSocket(/./, () => {});
  await p.goto(`${base}/?play=1&f=${f}&e=${e}&d=easy&seed=7&map=vale`);
  await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
  if (process.env.POWDER_ONLY) await p.evaluate(() => (window.__powderOnly = true));
  await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
  await p.evaluate(() => {
    const g = game;
    g.revealMap(true);
    g.rig.r.setScale(3);
    g.rig.zoom = 3;
    // the most open ground near the local hall
    window.__open = (FW, FH) => {
      const hall = g.players[g.localTeam].buildings[0];
      let best = null;
      for (let tz = hall.tz - 50; tz < hall.tz + 50; tz += 2)
        for (let tx = hall.tx - 50; tx < hall.tx + 50; tx += 2) {
          let bad = 0;
          for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
          const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.05;
          if (!best || sc < best.sc) best = { tx, tz, sc };
        }
      return best;
    };
    window.__night = () => {
      g.time = 360 + 45 + 60;
      g.weather.tick(0);
    };
    // the low-res frame as drawn (alpha flags the living) and the graded screen, in one go
    window.__grab = () => {
      const r = g.renderer;
      const still = r.still();
      const w = r.rtW,
        h = r.rtH;
      const raw = new Uint8Array(w * h * 4);
      r.renderer.readRenderTargetPixels(r.rt, 0, 0, w, h, raw);
      return { still, raw, w, h, s: r.scale };
    };
    // the smoke layers: the shared smoke and any of its own the gunsmoke has
    window.__smokes = () => [g.view.fx.smoke.mesh, g.view.fx.powder?.mesh].filter(Boolean).slice(window.__powderOnly ? 1 : 0);
  });
  return p;
}

async function save(p, path, dataUrl) {
  writeFileSync(path, Buffer.from(dataUrl.split(',')[1], 'base64'));
  console.log(path);
}

// ---- volley ----------------------------------------------------------------------------------------------------
async function volley(night) {
  const p = await open('coin', 'crown');
  await p.evaluate((night) => {
    const g = game;
    if (night) __night();
    const best = __open(24, 12);
    const W = (t) => t * 2 + 1;
    const foe = g.teams().find((t) => t !== 0 && !g.allied(0, t)) ?? 1;
    // a target that never moves or bleeds unit pixels into the count: a building ten tiles off
    const target = g.spawnBuilding('barracks', foe, g.players[foe].faction, best.tx + 18, best.tz + 4, true);
    target.hp = target.maxHp = 1e6;
    // a late Company line: three handgun squads, two Ribald gun teams, two Outriders and a Powder Cart
    const line = [['melee', 6, 1], ['melee', 6, 5], ['melee', 6, 9], ['ribald', 3, 3], ['ribald', 3, 8], ['cavalry', 8, 3], ['cavalry', 8, 8], ['siege', 1, 6]];
    for (const [k, dx, dz] of line) g.gift(k, 0, W(best.tx + dx), W(best.tz + dz));
    for (const u of g.players[0].units) if (line.some(([k]) => k === u.key)) u.command({ type: 'attack', target });
    window.__mid = { x: W(best.tx + 9), z: W(best.tz + 6) };
    g.rig.jumpTo(__mid.x, __mid.z);
  }, night);
  await p.waitForTimeout(night ? 1500 : 500);
  const samples = [];
  let peak = null;
  for (let i = 0; i < 90; i++) {
    await p.waitForTimeout(100);
    const s = await p.evaluate((wantImg) => {
      const g = game;
      g.rig.jumpTo(__mid.x, __mid.z);
      const r = g.renderer;
      const smokes = __smokes();
      // every body batch (render/unitBatch.ts's material is the one with a team uniform)
      const bodies = [];
      g.view.scene.traverse((o) => o.material?.uniforms?.uTeamOn && o.visible && bodies.push(o));
      const w = r.rtW,
        h = r.rtH;
      const draw = (smoke, men) => {
        for (const m of smokes) m.visible = smoke;
        for (const m of bodies) m.visible = men;
        r.render(0);
        const d = new Uint8Array(w * h * 4);
        r.renderer.readRenderTargetPixels(r.rt, 0, 0, w, h, d);
        return d;
      };
      // with and without the smoke, each with and without the men: how much of a man shows through is
      // (with smoke: men − bare) / (clear: men − bare), exactly 1 − the smoke's opacity over him
      const A = draw(false, true),
        D = draw(false, false),
        C = draw(true, false),
        B = draw(true, true);
      const { still } = __grab();
      let unit = 0,
        hid = 0,
        touched = 0,
        loss = 0,
        smoke = 0;
      for (let k = 0; k < w * h; k++) {
        const i = k * 4;
        const changed = A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2];
        if (changed || D[i] !== C[i] || D[i + 1] !== C[i + 1] || D[i + 2] !== C[i + 2]) smoke++;
        if (A[i + 3] >= 128) continue;
        const man = Math.abs(A[i] - D[i]) + Math.abs(A[i + 1] - D[i + 1]) + Math.abs(A[i + 2] - D[i + 2]);
        // (a man's pixel the colour of the ground under him tells nothing either way)
        if (man < 24) continue;
        unit++;
        if (!changed) continue;
        touched++;
        const seen = Math.min(1, (Math.abs(B[i] - C[i]) + Math.abs(B[i + 1] - C[i + 1]) + Math.abs(B[i + 2] - C[i + 2])) / man);
        loss += 1 - seen;
        // hidden: less than half of him shows through
        if (seen < 0.5) hid++;
      }
      return { unit, hid, touched, loss, smoke, img: wantImg ? still.toDataURL('image/png') : null };
    }, true);
    const cover = s.unit ? s.hid / s.unit : 0;
    samples.push({ cover, touched: s.unit ? s.touched / s.unit : 0, loss: s.unit ? s.loss / s.unit : 0, smoke: s.smoke, unit: s.unit });
    if (!peak || cover > peak.cover) peak = { cover, img: s.img, i };
    // the volley in motion: a frame every half second from the first shots
    if (i >= 10 && i <= 35 && i % 5 === 0) await save(p, `${out}/volley${night ? '-night' : ''}-seq-${(i - 10) / 5 + 1}.png`, s.img);
  }
  await save(p, `${out}/volley${night ? '-night' : ''}-thickest.png`, peak.img);
  await p.close();
  const up = samples.filter((x) => x.smoke > 0);
  const covers = up.map((x) => x.cover).sort((a, b) => a - b);
  const pct = (q) => (covers.length ? covers[Math.min(covers.length - 1, Math.floor(q * covers.length))] : 0);
  return {
    frames: samples.length,
    smokeFrames: up.length,
    unitPx: Math.round(samples.reduce((a, x) => a + x.unit, 0) / samples.length),
    peakCover: +peak.cover.toFixed(3),
    p90Cover: +pct(0.9).toFixed(3),
    meanCover: +(covers.reduce((a, x) => a + x, 0) / (covers.length || 1)).toFixed(3),
    peakTouched: +Math.max(...samples.map((x) => x.touched)).toFixed(3),
    peakLoss: +Math.max(...samples.map((x) => x.loss)).toFixed(3),
    peakSmokePx: Math.max(...samples.map((x) => x.smoke)),
  };
}

// ---- grade -----------------------------------------------------------------------------------------------------
async function grade() {
  const p = await open('crown', 'coin');
  await p.evaluate(() => {
    const g = game;
    const FW = 28,
      FH = 14;
    const best = __open(FW, FH);
    const W = (t) => t * 2 + 1;
    const foe = g.teams().find((t) => t !== 0 && !g.allied(0, t)) ?? 1;
    // (the computer keeps out of it: it marched its side's men off to its own errands)
    g.ais.length = 0;
    const left = best.tx + 8,
      right = best.tx + FW - 8,
      z0 = best.tz + 3;
    const keys = ['melee', 'melee', 'melee', 'melee', 'ranged', 'ranged', 'ranged', 'caster', 'cavalry', 'cavalry', 'siege'];
    const army = (team, x0, dir) => {
      let i = 0;
      for (let r = 0; r < 2; r++)
        for (const k of keys) {
          g.spawnUnit(k, team, g.players[team].faction, W(x0 + dir * Math.floor(i / 5) * 2), W(z0 + (i % 5) * 2 + (Math.floor(i / 5) % 2)), 0);
          i++;
        }
    };
    army(0, left, -1);
    army(foe, right, 1);
    for (const u of g.entities)
      if (u.kind === 'unit' && !u.dead && (u.team === 0 || u.team === foe) && !u.isWorker)
        u.command({ type: 'attackMove', x: W(u.team === 0 ? right : left), z: W(z0 + 4) });
    window.__mid = { x: W(best.tx + FW / 2), z: W(best.tz + FH / 2) };
    g.simulate(4.5);
    g.view.terrain.paintAll();
    g.rig.jumpTo(__mid.x, __mid.z);
    // no bolts of its own: the flash is set by hand
    const sky = g.view.sky;
    if (sky) sky.boltT = 1e9;
    // the smoke and sparks of the moment held out: the grade is what is judged here
    for (const m of __smokes()) m.visible = false;
    g.setPaused(true);
  });
  await p.waitForTimeout(800);
  const measure = (storm, img) =>
    p.evaluate(
      ([storm, img]) => {
        const g = game;
        for (const m of __smokes()) m.visible = false;
        g.renderer.setStorm(storm);
        const { still, raw, w, h, s } = __grab();
        const W2 = still.width;
        const px = still.getContext('2d').getImageData(0, 0, still.width, still.height).data;
        // the graded colour of art pixel (x, y from the top), and whether the living drew it
        const at = (x, y) => (Math.min(still.height - 1, y * s + (s >> 1)) * W2 + Math.min(W2 - 1, x * s + (s >> 1))) * 4;
        const isUnit = (x, y) => raw[((h - 1 - y) * w + x) * 4 + 3] < 128;
        const isPaint = (x, y) => {
          const a = raw[((h - 1 - y) * w + x) * 4 + 3];
          return a > 9 && a < 16;
        };
        const lab = (i) => {
          const f = (c) => {
            c /= 255;
            return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
          };
          const r = f(px[i]),
            gg = f(px[i + 1]),
            bb = f(px[i + 2]);
          const X = (0.4124 * r + 0.3576 * gg + 0.1805 * bb) / 0.95047,
            Y = 0.2126 * r + 0.7152 * gg + 0.0722 * bb,
            Z = (0.0193 * r + 0.1192 * gg + 0.9505 * bb) / 1.08883;
          const t = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
          return [116 * t(Y) - 16, 500 * (t(X) - t(Y)), 200 * (t(Y) - t(Z))];
        };
        const hsv = (i) => {
          const r = px[i] / 255,
            gg = px[i + 1] / 255,
            bb = px[i + 2] / 255;
          const mx = Math.max(r, gg, bb),
            mn = Math.min(r, gg, bb);
          return [mx ? (mx - mn) / mx : 0, mx];
        };
        let n = 0,
          sat = 0,
          val = 0,
          gn = 0,
          gval = 0,
          en = 0,
          de = 0,
          pn = 0,
          chroma = 0;
        // the middle of the screen, clear of the vignette's edge
        const x0 = Math.floor(w * 0.15),
          x1 = Math.floor(w * 0.85),
          y0 = Math.floor(h * 0.15),
          y1 = Math.floor(h * 0.85);
        // the ground's mean Lab colour round every pixel (a 9×9 window, ground pixels only), from summed tables
        const S = [0, 1, 2, 3].map(() => new Float64Array((w + 1) * (h + 1)));
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const k = (y + 1) * (w + 1) + x + 1;
            const gnd = !isUnit(x, y);
            const L = gnd ? lab(at(x, y)) : [0, 0, 0];
            const v = [L[0], L[1], L[2], gnd ? 1 : 0];
            for (let c = 0; c < 4; c++) S[c][k] = v[c] + S[c][k - 1] + S[c][k - w - 1] - S[c][k - w - 2];
          }
        const box = (c, xa, ya, xb, yb) => S[c][yb * (w + 1) + xb] - S[c][ya * (w + 1) + xb] - S[c][yb * (w + 1) + xa] + S[c][ya * (w + 1) + xa];
        let fn = 0,
          fde = 0;
        for (let y = y0; y < y1; y++)
          for (let x = x0; x < x1; x++) {
            const i = at(x, y);
            if (isUnit(x, y)) {
              // figure against ground: a body pixel (not the ink outline) against the ground round it
              const A = lab(i);
              const cnt = box(3, x - 4, y - 4, x + 5, y + 5);
              if (A[0] > 14 && cnt >= 8) {
                fde += Math.hypot(A[0] - box(0, x - 4, y - 4, x + 5, y + 5) / cnt, A[1] - box(1, x - 4, y - 4, x + 5, y + 5) / cnt, A[2] - box(2, x - 4, y - 4, x + 5, y + 5) / cnt);
                fn++;
              }
              const [sv, vv] = hsv(i);
              n++;
              sat += sv;
              val += vv;
              if (isPaint(x, y)) {
                const L = lab(i);
                pn++;
                chroma += Math.hypot(L[1], L[2]);
              }
              for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                if (isUnit(x + dx, y + dy)) continue;
                const A = lab(i),
                  B = lab(at(x + dx, y + dy));
                de += Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
                en++;
              }
            } else {
              gn++;
              gval += hsv(i)[1];
            }
          }
        return {
          unitPx: n,
          unitSat: +(sat / n).toFixed(3),
          unitVal: +(val / n).toFixed(3),
          groundVal: +(gval / gn).toFixed(3),
          edgeDE: +(de / en).toFixed(2),
          figureDE: +(fde / fn).toFixed(2),
          paintChroma: +(chroma / (pn || 1)).toFixed(1),
          img: img ? still.toDataURL('image/png') : null,
        };
      },
      [storm, img],
    );
  const res = {};
  const run = async (tag) => {
    for (const [name, storm] of [['calm', 0], ['storm', 1], ['flash', 1.8]]) {
      const m = await measure(storm, true);
      await save(p, `${out}/grade-${tag}-${name}-3x.png`, m.img);
      delete m.img;
      res[`${tag}-${name}`] = m;
    }
    // the storm at 1×
    await p.evaluate(() => {
      game.rig.r.setScale(1);
      game.rig.zoom = 1;
      game.rig.jumpTo(__mid.x, __mid.z);
    });
    await p.waitForTimeout(1200);
    const m = await measure(1, true);
    await save(p, `${out}/grade-${tag}-storm-1x.png`, m.img);
    delete m.img;
    res[`${tag}-storm-1x`] = m;
    await p.evaluate(() => {
      game.rig.r.setScale(3);
      game.rig.zoom = 3;
      game.rig.jumpTo(__mid.x, __mid.z);
    });
    await p.waitForTimeout(800);
  };
  await run('day');
  await p.evaluate(() => __night());
  await p.waitForTimeout(1500);
  await run('night');
  await p.close();
  return res;
}

// ---- base ------------------------------------------------------------------------------------------------------
async function camp() {
  const p = await open('coin', 'crown');
  await p.evaluate(() => {
    const g = game;
    const best = __open(20, 12);
    for (const [k, dx, dz] of [['farm', 2, 2], ['farm', 8, 2], ['smith', 14, 2], ['farm', 4, 8]]) g.spawnBuilding(k, 0, 'coin', best.tx + dx, best.tz + dz, true);
    window.__mid = { x: (best.tx + 10) * 2, z: (best.tz + 6) * 2 };
    g.rig.jumpTo(__mid.x, __mid.z);
  });
  const shots = [];
  for (const t of [3500, 600, 600]) {
    await p.waitForTimeout(t);
    const img = await p.evaluate(() => {
      game.rig.jumpTo(__mid.x, __mid.z);
      return __grab().still.toDataURL('image/png');
    });
    shots.push(img);
  }
  for (let i = 0; i < shots.length; i++) await save(p, `${out}/base-${i + 1}.png`, shots[i]);
  await p.close();
}

if (only.includes('volley')) {
  results.volleyDay = await volley(false);
  results.volleyNight = await volley(true);
}
if (only.includes('grade')) results.grade = await grade();
if (only.includes('base')) await camp();
writeFileSync(`${out}/numbers.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
await b.close();
