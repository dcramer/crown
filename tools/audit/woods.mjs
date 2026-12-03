#!/usr/bin/env node
/**
 * Woods: how a wood's edge reads. Finds the biggest wood's south edge and its west or east edge on each map, stands
 * a few men on the open ground beside it for scale, and shoots each at 4×, 3× and 1×, by day and at night, the
 * world only. Then measures the drawn edge over the whole map (the canopy mask the painter keeps, 2px cells):
 *
 *   straight4 / straight8: the share of the woods' drawn boundary that runs within ±4px (±8px) of one straight
 *   line along the tile grid for three tiles (48px) or more. A wood painted as a tiled band scores high; a ragged edge, with
 *   crowns stepping out and gaps between them, scores low. Lone trees and specks (under 40 cells) are left out.
 *
 *   lattice: how regular a wood's inside is, over the painted terrain (1 px a pixel at 1×) of every tile deep in a
 *   wood (all eight neighbours trees), by luminance. r16x / r16y are its autocorrelation at the tile's period, 16px,
 *   across and down; h16x / h16y the power at that period against what noise would give (1 is none; crowns in tile
 *   rows run far above it). A quilt of one crown to a tile scores high on both.
 *
 *   tone (the 1× shots): over the wood's pixels on screen (found by painting the canopy magenta for a second frame),
 *   mean L*, the darkest 5% (p5 L*), and the share snow-valued (L* within 12 of the open snow's median, or above).
 *
 *   node tools/audit/woods.mjs out/ --url http://localhost:5281 [--maps winter,vale,march] [--scales 4,3,1] [--no-shots]
 *
 * Writes `<map>-<spot>-<scale>x-<day|night>.png` and `woods.json` (the numbers per map).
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
const maps = opt('--maps', 'winter,vale,march').split(',');
const scales = opt('--scales', '4,3,1').split(',').map(Number);
const noShots = flag('--no-shots');
const out = args[0] ?? 'audit/woods';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const results = {};
for (const map of maps) {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (err) => console.error('pageerror:', err.message));
  await p.routeWebSocket(/./, () => {});
  await p.goto(`${base}/?play=1&f=crown&e=horn&d=easy&seed=7&map=${map}`);
  await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
  await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
  const info = await p.evaluate(() => {
    const g = game;
    g.revealMap(true);
    g.ais.length = 0;
    const m = g.map;
    const N = Math.round(Math.sqrt(m.trees.length));
    const T = (x, z) => x >= 0 && z >= 0 && x < N && z < N && !!m.trees[z * N + x];
    const open = (x, z) => x >= 0 && z >= 0 && x < N && z < N && m.landFree(x, z);
    // a wood's edge facing (dx, dz): trees behind it, open land in front, the longer and deeper the better
    const edge = (dx, dz) => {
      let best = null;
      for (let z = 8; z < N - 8; z++)
        for (let x = 8; x < N - 8; x++) {
          if (!T(x, z) || T(x + dx, z + dz)) continue;
          let s = 0;
          for (let a = -6; a <= 6; a++)
            for (let d = 0; d < 6; d++) {
              // along the edge (a), into the wood (−d) and out of it (+d)
              const ax = dz ? a : 0,
                az = dx ? a : 0;
              if (T(x + ax - dx * d, z + az - dz * d)) s++;
              if (open(x + ax + dx * (d + 1), z + az + dz * (d + 1))) s++;
            }
          if (!best || s > best.s) best = { x, z, s };
        }
      return best;
    };
    const south = edge(0, 1),
      west = edge(-1, 0),
      east = edge(1, 0);
    const spots = { south: { ...south, dx: 0, dz: 1 }, side: west.s >= east.s ? { ...west, dx: -1, dz: 0 } : { ...east, dx: 1, dz: 0 } };
    // a few men on the open ground in front of each edge, for scale and for whether a walkable tile reads as one
    const W = (t) => t * 2 + 1;
    for (const s of Object.values(spots)) {
      let k = 0;
      for (let a = -3; a <= 3 && k < 4; a += 2) {
        const tx = s.x + (s.dz ? a : 0) + s.dx * 2,
          tz = s.z + (s.dx ? a : 0) + s.dz * 2;
        if (!open(tx, tz)) continue;
        try {
          g.spawnUnit(k % 2 ? 'ranged' : 'melee', 0, g.players[0].faction, W(tx), W(tz), 0);
          k++;
        } catch {}
      }
    }
    // (a step so the fog takes the reveal: paused at once, the field stayed black)
    g.simulate(0.5);
    g.view.terrain.paintAll();
    g.setPaused(true);
    // the world only: the minimap and the portrait are canvases too
    for (const c of document.querySelectorAll('canvas')) if (c.width < innerWidth / 2) c.style.setProperty('visibility', 'hidden', 'important');
    return { spots: Object.fromEntries(Object.entries(spots).map(([k, s]) => [k, { x: s.x, z: s.z, dx: s.dx, dz: s.dz }])) };
  });
  // the drawn edge, measured over the whole map
  const metric = await p.evaluate(() => {
    const t = game.view.terrain;
    const can = t.canopy;
    const C2 = Math.round(Math.sqrt(can.length));
    // 4px cells: covered if any crown pixel falls in it
    const CS = C2 >> 1;
    const M = new Uint8Array(CS * CS);
    for (let y = 0; y < C2; y++) for (let x = 0; x < C2; x++) if (can[y * C2 + x]) M[(y >> 1) * CS + (x >> 1)] = 1;
    // connected regions of one value, with their sizes
    const label = (want) => {
      const comp = new Int32Array(CS * CS).fill(-1);
      const sizes = [];
      const stack = [];
      for (let i = 0; i < M.length; i++) {
        if (M[i] !== want || comp[i] >= 0) continue;
        const id = sizes.length;
        let n = 0;
        stack.push(i);
        comp[i] = id;
        while (stack.length) {
          const j = stack.pop();
          n++;
          const x = j % CS,
            y = (j / CS) | 0;
          for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const X = x + ax,
              Y = y + ay;
            if (X < 0 || Y < 0 || X >= CS || Y >= CS) continue;
            const k = Y * CS + X;
            if (M[k] === want && comp[k] < 0) {
              comp[k] = id;
              stack.push(k);
            }
          }
        }
        sizes.push(n);
      }
      return { comp, sizes };
    };
    // the gaps between crowns inside a wood are part of the wood: open land is a free region of four tiles or more
    const F = label(0);
    for (let i = 0; i < M.length; i++) if (!M[i] && F.sizes[F.comp[i]] < 64) M[i] = 1;
    const W = label(1);
    const OPEN = label(0);
    const inb = (x, y) => x >= 0 && y >= 0 && x < CS && y < CS;
    // a wood is a mass of three tiles or more (lone trees and specks are left out)
    const wood = (x, y) => inb(x, y) && M[y * CS + x] && W.sizes[W.comp[y * CS + x]] >= 48;
    const free = (x, y) => inb(x, y) && !M[y * CS + x] && OPEN.sizes[OPEN.comp[y * CS + x]] >= 64;
    const L = 12; // three tiles, in 4px cells
    // `TOL` cells either side: 1 is ±4px (the crowns' own line), 2 is ±8px (the wood's outline)
    const measure = (TOL) => {
    let all = 0,
      straight = 0;
    const per = {};
    // each facing: the edge cells (wood with open land beyond), then windows of L cells along the edge in which
    // every step has an edge cell within ±TOL of the window's first
    for (const [name, dx, dy] of [['S', 0, 1], ['N', 0, -1], ['E', 1, 0], ['W', -1, 0]]) {
      const isEdge = (x, y) => wood(x, y) && free(x + dx, y + dy);
      // along: the axis the edge runs on; across: the axis it faces
      const at = (a, c) => (dy ? [a, c] : [c, a]);
      const marked = new Uint8Array(CS * CS);
      let n = 0;
      for (let c = 0; c < CS; c++)
        for (let a = 0; a < CS; a++) {
          const [x, y] = at(a, c);
          if (!isEdge(x, y)) continue;
          n++;
          // a straight run starting here?
          let ok = true;
          const cells = [];
          for (let s = 0; s < L && ok; s++) {
            let found = -1;
            for (let d = -TOL; d <= TOL; d++) {
              const [X, Y] = at(a + s, c + d);
              if (isEdge(X, Y)) {
                found = Y * CS + X;
                break;
              }
            }
            if (found < 0) ok = false;
            else cells.push(found);
          }
          if (ok) for (const k of cells) marked[k] = 1;
        }
      let sN = 0;
      for (let i = 0; i < marked.length; i++) sN += marked[i];
      per[name] = { edge: n, straight: sN, share: n ? +(sN / n).toFixed(3) : 0 };
      all += n;
      straight += sN;
    }
    return { straight: +(straight / all).toFixed(3), edgeCells: all, per };
    };
    const [a, b] = [measure(1), measure(2)];
    return { straight4: a.straight, straight8: b.straight, edgeCells: a.edgeCells, per4: a.per, per8: b.per };
  });
  const lattice = await p.evaluate(() => {
    const t = game.view.terrain;
    const m = game.map;
    const N = Math.round(Math.sqrt(m.trees.length));
    const S = Math.round(Math.sqrt(t.data.length / 4));
    const P = S / N;
    const T = (x, z) => x >= 0 && z >= 0 && x < N && z < N && !!m.trees[z * N + x];
    const deep = new Uint8Array(S * S);
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        let all = true;
        for (let dz = -1; dz <= 1 && all; dz++) for (let dx = -1; dx <= 1 && all; dx++) all = T(x + dx, z + dz);
        if (!all) continue;
        for (let y = z * P; y < (z + 1) * P; y++) deep.fill(1, y * S + x * P, y * S + (x + 1) * P);
      }
    const L = new Float32Array(S * S);
    let sum = 0,
      n = 0;
    for (let i = 0; i < S * S; i++)
      if (deep[i]) {
        const o = i * 4;
        L[i] = 0.3 * t.data[o] + 0.59 * t.data[o + 1] + 0.11 * t.data[o + 2];
        sum += L[i];
        n++;
      }
    const mu = sum / n;
    let v = 0;
    for (let i = 0; i < S * S; i++) if (deep[i]) v += (L[i] - mu) ** 2;
    v /= n;
    const auto = (dx, dy) => {
      let c = 0,
        k = 0;
      for (let y = 0; y + dy < S; y++)
        for (let x = 0; x + dx < S; x++) {
          const i = y * S + x,
            j = i + dy * S + dx;
          if (deep[i] && deep[j]) {
            c += (L[i] - mu) * (L[j] - mu);
            k++;
          }
        }
      return c / k / v;
    };
    // the period-16 component of every run of 64px or more inside, against its share under noise
    const harmonic = (across) => {
      let pw = 0,
        ref = 0;
      for (let a = 0; a < S; a++) {
        let run = [];
        const flush = () => {
          if (run.length >= 64) {
            let re = 0,
              im = 0,
              e = 0;
            for (let k = 0; k < run.length; k++) {
              const d = run[k] - mu;
              re += d * Math.cos((2 * Math.PI * k) / 16);
              im += d * Math.sin((2 * Math.PI * k) / 16);
              e += d * d;
            }
            pw += (re * re + im * im) / run.length;
            ref += e / run.length;
          }
          run = [];
        };
        for (let b = 0; b < S; b++) {
          const i = across ? a * S + b : b * S + a;
          if (deep[i]) run.push(L[i]);
          else flush();
        }
        flush();
      }
      return pw / ref;
    };
    const f = (x) => +x.toFixed(3);
    return { deepPx: n, r16x: f(auto(16, 0)), r16y: f(auto(0, 16)), h16x: f(harmonic(true)), h16y: f(harmonic(false)) };
  });
  results[map] = { ...info, ...metric, lattice, tone: {} };
  console.log(map, JSON.stringify({ straight4: metric.straight4, straight8: metric.straight8, lattice }));
  if (!noShots)
    for (const night of [false, true]) {
      await p.evaluate((night) => {
        game.time = night ? 360 + 45 + 60 : 100;
        game.weather.tick(0);
      }, night);
      for (const [name, s] of Object.entries(info.spots))
        for (const sc of scales) {
          await p.evaluate(
            ([s, sc]) => {
              game.rig.r.setScale(sc);
              game.rig.zoom = sc;
              // the edge a little below the middle of the frame, the wood filling the top
              game.rig.jumpTo(s.x * 2 + 1 - s.dx * 4, s.z * 2 + 1 - s.dz * 4);
            },
            [s, sc],
          );
          await p.waitForTimeout(800);
          const path = `${out}/${map}-${name}-${sc}x-${night ? 'night' : 'day'}.png`;
          const shot = await p.screenshot({ path });
          console.log(path);
          if (sc === 1) {
            // the wood's pixels: a second frame with the canopy painted magenta
            await p.evaluate(() => {
              const t = game.view.terrain;
              const C2 = Math.round(Math.sqrt(t.canopy.length)),
                S = C2 * 2;
              window.__kept = t.data.slice();
              for (let y = 0; y < S; y++)
                for (let x = 0; x < S; x++)
                  if (t.canopy[(y >> 1) * C2 + (x >> 1)]) {
                    const o = (y * S + x) * 4;
                    t.data[o] = 255;
                    t.data[o + 1] = 0;
                    t.data[o + 2] = 255;
                  }
              t.tex.needsUpdate = true;
            });
            await p.waitForTimeout(500);
            const masked = await p.screenshot();
            await p.evaluate(() => {
              const t = game.view.terrain;
              t.data.set(window.__kept);
              t.tex.needsUpdate = true;
            });
            await p.waitForTimeout(300);
            const stats = await p.evaluate(
              async ([a, b]) => {
                const px = async (s) => {
                  const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
                  const c = new OffscreenCanvas(bm.width, bm.height);
                  const g = c.getContext('2d');
                  g.drawImage(bm, 0, 0);
                  return g.getImageData(0, 0, bm.width, bm.height).data;
                };
                const A = await px(a),
                  B = await px(b);
                const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
                const Lstar = (o, d) => {
                  const Y = 0.2126 * lin(d[o]) + 0.7152 * lin(d[o + 1]) + 0.0722 * lin(d[o + 2]);
                  return Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y;
                };
                const wood = [],
                  open = [];
                for (let o = 0; o < A.length; o += 4) {
                  const d = Math.abs(A[o] - B[o]) + Math.abs(A[o + 1] - B[o + 1]) + Math.abs(A[o + 2] - B[o + 2]);
                  (d > 60 ? wood : open).push(Lstar(o, A));
                }
                wood.sort((x, y) => x - y);
                open.sort((x, y) => x - y);
                const snow = open[Math.floor(open.length * 0.5)];
                const mean = wood.reduce((s, x) => s + x, 0) / wood.length;
                const lit = wood.filter((x) => x >= snow - 12).length / wood.length;
                const f = (x) => +x.toFixed(1);
                return { woodPx: wood.length, meanL: f(mean), p5L: f(wood[Math.floor(wood.length * 0.05)]), openMedianL: f(snow), snowShare: +lit.toFixed(3) };
              },
              [shot.toString('base64'), masked.toString('base64')],
            );
            results[map].tone[`${name}-${night ? 'night' : 'day'}`] = stats;
            console.log(map, name, night ? 'night' : 'day', JSON.stringify(stats));
          }
        }
    }
  await p.close();
}
writeFileSync(`${out}/woods.json`, JSON.stringify(results, null, 2));
await b.close();
