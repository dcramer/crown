#!/usr/bin/env node
/**
 * Does a packed army read as men, or as one mass of its colour? One people's foot army packed shoulder to shoulder
 * against another's, shot on the real GPU at 4×, 3× and 1× (by day, and at night with --night), and measured:
 *
 *  - team share: the team-coloured part of the crowd's pixels (what differs between two seats), units overlapped as
 *    they stand;
 *    and of its lit pixels alone (L* ≥ 30): what the eye takes the men to be made of, ink and shadow left out;
 *  - merged: the share of that paint lying in a mass of it shared by two or more men, a one-pixel outline between two
 *    patches bridged (at 1× a line doesn't part two fields of one red): where a neighbour's colour runs on into the
 *    next man's, the army reads as one blob; where bone, hide and bronze part every patch, as men;
 *  - largest: the most men in one such mass;
 *  - lines: of the edges where one man lies on a neighbour, the share drawn as a line the eye sees (darker by 12 L*
 *    than both sides).
 *
 * The measure lays each unit's idle frame at the packed army's real positions (after the crowd has pushed itself
 * apart), head-on, in profile and from behind, at 1×, in seat 1 (red) against seat 0. It is a guide, not a bar: it
 * cannot see value (a team dye that is the lightest thing on a dark body reads as the body), so judge the shots.
 *
 *   node tools/audit/crowd.mjs out/ --url http://localhost:5281 [--f horn --e crown] [--map winter] [--night] [--name tag] [--no-shots]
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
const f = opt('--f', 'horn'),
  e = opt('--e', 'crown'),
  map = opt('--map', 'vale');
const night = flag('--night'),
  noShots = flag('--no-shots');
const name = opt('--name', `${f}-${e}${night ? '-night' : ''}`);
const out = args[0] ?? 'audit/crowd';
mkdirSync(out, { recursive: true });

const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (err) => console.error('pageerror:', err.message));
await p.routeWebSocket(/./, () => {});
// (the measured people is the foe, seat 1, red: as the review saw them)
await p.goto(`${base}/?play=1&f=${e}&e=${f}&d=easy&seed=7&map=${map}`);
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });

// the army: the line and its rockets the bulk, as an army is, with a few of everything else on foot
const ARMY = ['melee', 'melee', 'ranged', 'melee', 'ranged', 'worker', 'melee', 'ranged', 'melee', 'sapper', 'melee', 'ranged', 'caster', 'melee', 'ranged', 'melee', 'worker', 'ranged', 'melee', 'sapper', 'melee', 'ranged', 'melee', 'caster', 'ranged', 'melee', 'worker', 'melee', 'ranged', 'melee'];
const placed = await p.evaluate(
  ([ARMY, night]) => {
    const g = game;
    g.revealMap(true);
    g.setPaused?.(false);
    if (night) {
      g.time = 360 + 45 + 60;
      g.weather.tick(0);
    }
    const me = g.players[g.localTeam];
    const hall = me.buildings[0];
    const FW = 30,
      FH = 14;
    let best = null;
    for (let tz = hall.tz - 50; tz < hall.tz + 50; tz += 2)
      for (let tx = hall.tx - 50; tx < hall.tx + 50; tx += 2) {
        let bad = 0;
        for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
        const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.05;
        if (!best || sc < best.sc) best = { tx, tz, sc };
      }
    const W = (t) => t * 2 + 1;
    const foe = g.teams().find((t) => t !== 0 && !g.allied(0, t)) ?? 1;
    const ox = W(best.tx + 6),
      oz = W(best.tz + 5);
    const mine = [];
    // six abreast, a body apart: the crowd then pushes itself to how it really stands
    ARMY.forEach((k, i) => mine.push(g.spawnUnit(k, foe, g.players[foe].faction, ox + (i % 6) * 0.9, oz + Math.floor(i / 6) * 0.9, 0)));
    const theirs = [];
    ['melee', 'melee', 'melee', 'ranged', 'ranged', 'melee', 'melee', 'ranged', 'caster', 'melee'].forEach((k, i) => theirs.push(g.spawnUnit(k, 0, g.players[0].faction, ox + 30 + (i % 4) * 1.2, oz + Math.floor(i / 4) * 1.2, 0)));
    g.simulate(0.6);
    window.__crowd = { mine, theirs, ox, oz, foe };
    return { pos: mine.filter((u) => !u.dead).map((u) => ({ k: u.key, x: u.pos.x, z: u.pos.z })) };
  },
  [ARMY, night],
);

// ---- the measure, in the page from the sprites themselves ----
const metric = await p.evaluate(
  async ([f, pos]) => {
    const S = await import('/src/pixel/sprites.ts');
    const { FRAMES } = await import('/src/pixel/mwUnits.ts');
    const PPU = 8;
    const idleOf = (e) => {
      let col = 0;
      for (const s of e.spec.frames ?? FRAMES) {
        if (s.action === 'idle') break;
        col += s.n;
      }
      return col;
    };
    const units = {};
    const per = {};
    const res = {};
    for (const [view, row] of [['front', 0], ['side', 2], ['back', 4]]) {
      let x0 = 1e9,
        y0 = 1e9,
        x1 = -1e9,
        y1 = -1e9;
      const lay = pos
        .map((u, id) => {
          const a = S.unitFrames(f, u.k, 1),
            c = S.unitFrames(f, u.k, 0),
            col = idleOf(a);
          const px = a.frames[row][col],
            po = c.frames[row][col];
          const sx = Math.round(u.x * PPU) - a.spec.ax,
            sy = Math.round(u.z * PPU) - a.spec.ay;
          x0 = Math.min(x0, sx);
          y0 = Math.min(y0, sy);
          x1 = Math.max(x1, sx + px.w);
          y1 = Math.max(y1, sy + px.h);
          return { id, k: u.k, z: u.z, px, po, sx, sy };
        })
        .sort((a, b) => a.z - b.z);
      const W = x1 - x0,
        H = y1 - y0;
      const rgb = new Uint8ClampedArray(W * H * 4),
        alt = new Uint8ClampedArray(W * H * 4),
        id = new Int32Array(W * H).fill(-1);
      for (const L of lay) {
        const a = new Uint8ClampedArray(L.px.w * L.px.h * 4),
          o = new Uint8ClampedArray(L.px.w * L.px.h * 4);
        L.px.writeRGBA(a, L.px.w, 0, 0, 1);
        L.po.writeRGBA(o, L.po.w, 0, 0, 0);
        for (let y = 0; y < L.px.h; y++)
          for (let x = 0; x < L.px.w; x++) {
            const s = (y * L.px.w + x) * 4;
            if (!a[s + 3]) continue;
            const d = (y + L.sy - y0) * W + x + L.sx - x0;
            for (let c = 0; c < 4; c++) {
              rgb[d * 4 + c] = a[s + c];
              alt[d * 4 + c] = o[s + c];
            }
            id[d] = L.id;
          }
      }
      const team = (d) => Math.abs(rgb[d * 4] - alt[d * 4]) + Math.abs(rgb[d * 4 + 1] - alt[d * 4 + 1]) + Math.abs(rgb[d * 4 + 2] - alt[d * 4 + 2]) > 24;
      // (and of the lit part alone: what the eye takes a figure to be made of, the dark of ink and shadow left out)
      const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      const Lstar = (d) => {
        const y = 0.2126 * lin(rgb[d * 4]) + 0.7152 * lin(rgb[d * 4 + 1]) + 0.0722 * lin(rgb[d * 4 + 2]);
        return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
      };
      let N = 0,
        T = 0,
        NL = 0,
        TL = 0;
      for (let d = 0; d < W * H; d++)
        if (id[d] >= 0) {
          N++;
          const t = team(d),
            lit = Lstar(d) >= 30;
          if (t) T++;
          if (lit) NL++;
          if (lit && t) TL++;
        }
      // the red masses: team paint with a one-pixel line between two patches bridged (at 1× an outline doesn't part
      // two fields of the same red), then each connected patch, and how many men it spans
      const tm = new Uint8Array(W * H);
      for (let d = 0; d < W * H; d++) if (id[d] >= 0 && team(d)) tm[d] = 1;
      const M = tm.slice();
      for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
          const d = y * W + x;
          if (!tm[d] && id[d] >= 0 && ((tm[d - 1] && tm[d + 1]) || (tm[d - W] && tm[d + W]))) M[d] = 1;
        }
      // the lines between men: where one man's edge lies on a neighbour, is the edge a line the eye sees? Darker by
      // 12 L* or more than the man's own stuff just inside it and the neighbour's just past it
      let seams = 0,
        lines = 0;
      for (let y = 2; y < H - 2; y++)
        for (let x = 2; x < W - 2; x++) {
          const d = y * W + x;
          if (id[d] < 0) continue;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const q = d + dy * W + dx;
            if (id[q] < 0 || id[q] === id[d] || id[d - dy * W - dx] !== id[d]) continue;
            seams++;
            const l = Lstar(d);
            if (Lstar(d - dy * W - dx) - l >= 12 && Lstar(q) - l >= 12) lines++;
          }
        }
      const seen = new Uint8Array(W * H);
      let merged = 0,
        largest = 0;
      for (let s = 0; s < W * H; s++) {
        if (!M[s] || seen[s]) continue;
        const st = [s],
          men = new Set();
        let n = 0;
        seen[s] = 1;
        while (st.length) {
          const q = st.pop();
          if (tm[q]) n++;
          men.add(id[q]);
          const qx = q % W;
          for (const nb of [qx > 0 ? q - 1 : -1, qx < W - 1 ? q + 1 : -1, q - W, q + W]) if (nb >= 0 && nb < W * H && M[nb] && !seen[nb]) (seen[nb] = 1), st.push(nb);
        }
        if (men.size > 1) merged += n;
        largest = Math.max(largest, men.size);
      }
      res[view] = { share: T / N, lit: TL / NL, lines: lines / seams, merged: merged / Math.max(1, T), largest };
    }
    // each unit alone: its team share over its eight idle facings, seat 1
    for (const k of [...new Set(pos.map((u) => u.k))]) {
      const a = S.unitFrames(f, k, 1),
        c = S.unitFrames(f, k, 0),
        col = idleOf(a);
      let N = 0,
        T = 0;
      a.frames.forEach((row, r) => {
        const px = row[col],
          po = c.frames[r][col];
        const A = new Uint8ClampedArray(px.w * px.h * 4),
          O = new Uint8ClampedArray(px.w * px.h * 4);
        px.writeRGBA(A, px.w, 0, 0, 1);
        po.writeRGBA(O, po.w, 0, 0, 0);
        for (let j = 0; j < px.w * px.h; j++) {
          if (!A[j * 4 + 3]) continue;
          N++;
          if (Math.abs(A[j * 4] - O[j * 4]) + Math.abs(A[j * 4 + 1] - O[j * 4 + 1]) + Math.abs(A[j * 4 + 2] - O[j * 4 + 2]) > 24) T++;
        }
      });
      per[k] = T / N;
    }
    return { views: res, per };
  },
  [f, placed.pos],
);
const avg = (k) => (metric.views.front[k] + metric.views.side[k] + metric.views.back[k]) / 3;
const summary = { f, e, units: placed.pos.length, share: avg('share'), lit: avg('lit'), lines: avg('lines'), merged: avg('merged'), largest: Math.max(...Object.values(metric.views).map((v) => v.largest)), views: metric.views, per: metric.per };
writeFileSync(`${out}/${name}.json`, JSON.stringify(summary, null, 1));
const pc = (v) => `${(v * 100).toFixed(0)}%`;
console.log(`${f} crowd of ${summary.units}: team share ${pc(summary.share)} (of its lit pixels ${pc(summary.lit)}), team paint in masses shared by two or more men ${pc(summary.merged)}, the largest mass ${summary.largest} men, edges between men that show as a line ${pc(summary.lines)}`);
console.log('  by view (share / of lit): ' + Object.entries(metric.views).map(([v, r]) => `${v} ${pc(r.share)} / ${pc(r.lit)}`).join(', '));
console.log('  per unit (team share, 8 facings): ' + Object.entries(metric.per).map(([k, v]) => `${k} ${pc(v)}`).join(', '));

if (!noShots) {
  // march on the foe and shoot as the lines meet
  await p.evaluate(() => {
    const { mine, theirs, ox, oz } = __crowd;
    for (const u of mine) if (!u.dead && !u.isWorker) u.command({ type: 'attackMove', x: ox + 30, z: oz + 2 });
    for (const u of theirs) if (!u.dead) u.command({ type: 'attackMove', x: ox, z: oz + 2 });
  });
  for (const [t, tag] of [[0, 'packed'], [6, 'clash']]) {
    await p.evaluate((t) => {
      if (t) game.simulate(t);
      game.view.terrain.paintAll();
    }, t);
    for (const z of [4, 3, 1]) {
      await p.evaluate((z) => {
        const live = __crowd.mine.filter((u) => !u.dead);
        const cx = live.reduce((s, u) => s + u.pos.x, 0) / live.length,
          cz = live.reduce((s, u) => s + u.pos.z, 0) / live.length;
        game.rig.setZoom(z);
        game.rig.jumpTo(cx + (z === 1 ? 0 : 2), cz);
      }, z);
      await p.waitForTimeout(z === 1 ? 1500 : 600);
      await p.screenshot({ path: `${out}/${name}-${tag}-${z}x.png` });
    }
  }
  console.log(`${out}/${name}-{packed,clash}-{4,3,1}x.png`);
}
await b.close();
