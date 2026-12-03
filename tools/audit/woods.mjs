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
  results[map] = { ...info, ...metric };
  console.log(map, JSON.stringify(metric));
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
          await p.screenshot({ path });
          console.log(path);
        }
    }
  await p.close();
}
writeFileSync(`${out}/woods.json`, JSON.stringify(results, null, 2));
await b.close();
