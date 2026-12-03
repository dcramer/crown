#!/usr/bin/env node
/**
 * Can a people's units be told apart, and do they move? Every people's roster, at 1×, measured with
 * src/pixel/artcheck.ts:
 *
 *  - roles: each pair of a people's units, idle, in every look seen in play (the Empire's Age kits), laid at their
 *    feet and judged in the facing where they're closest. `sil` is the silhouette distance (1 − overlap / union),
 *    `read` adds where both are drawn in colours far apart. A pair is flagged under the bar (--sil, --read).
 *  - buildings: each pair of a people's buildings as built, stood on their footprints (--bsil, --bread), and their
 *    shapes with size taken out (--bshape).
 *  - motion: each unit's attack (its distinct poses, at least wind-up, strike and recovery, and the furthest it strays
 *    from rest), its death (its first frame off the standing pose, wherever it's moved, and at least two poses) and
 *    its idle (does it move at all), in the worst facing.
 *
 *   node tools/audit/rolecheck.mjs --url http://localhost:5433 [--f crown,horn] [--json out.json] [--md out.md]
 *     [--sheet out.png]   each people's roster side by side, idle, in four facings, at 3× (and out-buildings.png: its buildings at 2×)
 *     [--anim out.png]    each unit's idle, attack and death strips, in its side facing, at 3×
 */
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5433');
const only = opt('--f', '');
// the bar's defaults are src/pixel/artcheck.ts BAR (held by tests/art.test.ts); --sil 0.35 etc. try another
const bar = {};
for (const k of ['sil', 'read', 'poses', 'reach', 'first', 'idle', 'bsil', 'bread', 'bshape']) if (opt(`--${k}`, null) !== null) bar[k] = Number(opt(`--${k}`, null));
const sheet = opt('--sheet', ''),
  anim = opt('--anim', '');

const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage();
p.on('pageerror', (err) => console.error('pageerror:', err.message));
await p.routeWebSocket(/./, () => {});
await p.goto(`${base}/?gallery=pixel&u=worker&f=crown`);
await p.waitForFunction(() => document.querySelectorAll('#app canvas').length > 0, null, { timeout: 120000 });

const out = await p.evaluate(
  async ([only, bar, wantSheet, wantAnim]) => {
    const S = await import('/src/pixel/sprites.ts');
    const A = await import('/src/pixel/artcheck.ts');
    const BAR = { ...A.BAR, ...bar };
    const judged = (label, why) => why.length && !A.PASSED_BY_EYE.has(label);
    const { ROSTER } = A;
    const { UNITS } = await import('/src/core/defs.ts');
    const peoples = only ? only.split(',') : Object.keys(ROSTER);
    const res = { roles: [], builds: [], motion: [], flagged: [] };
    const drawn = {},
      buildings = {};
    for (const f of peoples) {
      drawn[f] = A.drawnRoster(f, (f, k, v) => S.unitFrames(f, k, 0, v));
      const ks = Object.keys(drawn[f]);
      for (let i = 0; i < ks.length; i++)
        for (let j = i + 1; j < ks.length; j++) {
          if (!A.compared(f, ks[i], ks[j])) continue;
          const d = A.roleDistance(drawn[f][ks[i]], drawn[f][ks[j]]);
          const why = [];
          if (d.sil < BAR.sil) why.push(`sil ${d.sil.toFixed(2)}`);
          if (d.read < BAR.read) why.push(`read ${d.read.toFixed(2)}`);
          const row = { f, a: ks[i], b: ks[j], sil: +d.sil.toFixed(3), read: +d.read.toFixed(3), why };
          res.roles.push(row);
          if (judged(`${f} ${ks[i]} ~ ${ks[j]}`, why)) res.flagged.push(`${f} ${ks[i]} ~ ${ks[j]}: ${why.join(', ')}`);
        }
      // its buildings as built (the Empire's in its first Age), each pair
      const { BUILD_MENU } = await import('/src/core/defs.ts');
      const { BUILDING_STAGES } = await import('/src/pixel/mwBuildings.ts');
      const own = [...new Set([...BUILD_MENU[f].basic, ...BUILD_MENU[f].advanced, ...(BUILD_MENU[f].basic.includes('hall') ? ['keep', 'castle'] : [])])].filter((k) => k !== 'wall' && k !== 'wonder');
      const built = {};
      for (const k of own)
        try {
          built[k] = S.buildingFrames(f, k, 0)[BUILDING_STAGES(k, f).indexOf('built')];
        } catch {
          // not drawn for this people
        }
      buildings[f] = built;
      const bs = Object.keys(built);
      for (let i = 0; i < bs.length; i++)
        for (let j = i + 1; j < bs.length; j++) {
          const d = A.buildingDistance(built[bs[i]], built[bs[j]]);
          const why = [];
          if (d.sil < BAR.bsil) why.push(`sil ${d.sil.toFixed(2)}`);
          if (d.read < BAR.bread) why.push(`read ${d.read.toFixed(2)}`);
          if (d.shape < BAR.bshape) why.push(`shape ${d.shape.toFixed(2)}`);
          res.builds.push({ f, a: bs[i], b: bs[j], sil: +d.sil.toFixed(3), read: +d.read.toFixed(3), shape: +d.shape.toFixed(3), why });
          if (judged(`${f} building ${bs[i]} ~ ${bs[j]}`, why)) res.flagged.push(`${f} building ${bs[i]} ~ ${bs[j]}: ${why.join(', ')}`);
          else if (why.length) why.push('passed by eye');
        }
      for (const k of ks) {
        const d = drawn[f][k];
        const st = A.strips(d);
        const worst = (action, key, lo) => {
          let v = Infinity,
            at = -1;
          for (let r = 0; r < d.frames.length; r++) {
            const m = A.motion(d, r, action);
            if (m && m[key] < v) (v = m[key]), (at = r);
          }
          return { v: v === Infinity ? null : +v.toFixed(3), at };
        };
        const row = {
          f,
          k,
          idle: st.idle?.n ?? 0,
          attack: st.attack?.n ?? 0,
          die: st.die?.n ?? 0,
          idleReach: worst('idle', 'reach'),
          atkPoses: worst('attack', 'poses'),
          atkReach: worst('attack', 'reach'),
          dieFirst: worst('die', 'first'),
          diePoses: worst('die', 'poses'),
        };
        const why = [];
        // (a flyer is never drawn idle: it's always on the wing)
        if (st.idle && UNITS[k.split(':')[0]].domain !== 'air' && (row.idleReach.v ?? 0) < BAR.idle) why.push(`idle still (${row.idleReach.v})`);
        if (st.attack && row.atkPoses.v < Math.min(BAR.poses, st.attack.n)) why.push(`attack ${row.atkPoses.v} poses (facing ${row.atkPoses.at})`);
        if (st.attack && row.atkReach.v < BAR.reach) why.push(`attack reach ${row.atkReach.v} (facing ${row.atkReach.at})`);
        if (st.die && row.dieFirst.v < BAR.first) why.push(`death starts at rest ${row.dieFirst.v} (facing ${row.dieFirst.at})`);
        if (st.die && row.diePoses.v < Math.min(2, st.die.n)) why.push(`death ${row.diePoses.v} pose (facing ${row.diePoses.at})`);
        row.why = why;
        res.motion.push(row);
        if (why.length) res.flagged.push(`${f} ${k}: ${why.join(', ')}`);
      }
    }
    const png = (c) => c.toDataURL('image/png');
    const label = (ctx, t, x, y) => {
      ctx.fillStyle = '#e8e0c8';
      ctx.font = '12px monospace';
      ctx.fillText(t, x, y);
    };
    if (wantSheet) {
      const Z = 3,
        CW = 40 * Z,
        rowsOf = peoples.map((f) => Object.keys(drawn[f]));
      const W = 90 + Math.max(...rowsOf.map((r) => r.length)) * CW,
        H = peoples.length * (4 * 44 * Z + 20);
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#4a5a3a';
      ctx.fillRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = false;
      peoples.forEach((f, pi) => {
        const y0 = pi * (4 * 44 * Z + 20);
        label(ctx, f, 6, y0 + 16);
        rowsOf[pi].forEach((k, i) => {
          const d = drawn[f][k];
          label(ctx, k, 90 + i * CW, y0 + 14);
          const idle = A.strips(d).idle?.start ?? 0;
          [0, 2, 4, 6].forEach((r, ri) => {
            const fr = d.frames[Math.min(r, d.frames.length - 1)][idle];
            const cv = fr.toCanvas(0, Z);
            ctx.drawImage(cv, 90 + i * CW + CW / 2 - d.spec.ax * Z, y0 + 20 + (ri + 1) * 44 * Z - 6 * Z - d.spec.ay * Z);
          });
        });
      });
      res.sheet = png(c);
      // and each people's buildings as built, at 2×
      const Zb = 2,
        bw = 70 * Zb,
        bh = 110 * Zb,
        most = Math.max(...peoples.map((f) => Object.keys(buildings[f]).length));
      const cb = document.createElement('canvas');
      cb.width = 90 + Math.min(most, 12) * bw;
      cb.height = peoples.reduce((n, f) => n + Math.ceil(Object.keys(buildings[f]).length / 12) * (bh + 16), 0);
      const xb = cb.getContext('2d');
      xb.fillStyle = '#4a5a3a';
      xb.fillRect(0, 0, cb.width, cb.height);
      let yb = 0;
      for (const f of peoples) {
        label(xb, f, 6, yb + 16);
        Object.entries(buildings[f]).forEach(([k, pix], i) => {
          const x = 90 + (i % 12) * bw,
            y = yb + Math.floor(i / 12) * (bh + 16);
          label(xb, k, x, y + 12);
          xb.drawImage(pix.toCanvas(0, Zb), x + (bw - pix.w * Zb) / 2, y + 16 + bh - pix.h * Zb);
        });
        yb += Math.ceil(Object.keys(buildings[f]).length / 12) * (bh + 16);
      }
      res.bsheet = png(cb);
    }
    if (wantAnim) {
      const Z = 3,
        all = peoples.flatMap((f) => Object.keys(drawn[f]).map((k) => [f, k]));
      const cols = Math.max(...all.map(([f, k]) => drawn[f][k].frames[0].length));
      const cell = Math.max(...all.map(([f, k]) => Math.max(drawn[f][k].spec.w, drawn[f][k].spec.h))) * Z;
      const c = document.createElement('canvas');
      c.width = 140 + cols * cell;
      c.height = all.length * (cell + 4);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#4a5a3a';
      ctx.fillRect(0, 0, c.width, c.height);
      all.forEach(([f, k], i) => {
        const d = drawn[f][k];
        label(ctx, `${f} ${k}`, 4, i * (cell + 4) + 16);
        const st = A.strips(d);
        label(ctx, (d.spec.frames ?? []).map((s) => `${s.action}${s.n}`).join(' '), 4, i * (cell + 4) + 32);
        // the side facing (east), where an attack's swing shows most
        const row = d.frames[Math.min(2, d.frames.length - 1)];
        row.forEach((fr, j) => {
          const act = Object.entries(st).find(([, s]) => j >= s.start && j < s.start + s.n)?.[0];
          ctx.fillStyle = { idle: '#56664a', walk: '#4a5a3a', attack: '#665040', die: '#3e3e48' }[act] ?? '#4a5a3a';
          ctx.fillRect(140 + j * cell, i * (cell + 4), cell - 2, cell);
          ctx.drawImage(fr.toCanvas(0, Z), 140 + j * cell, i * (cell + 4));
        });
      });
      res.anim = png(c);
    }
    res.bar = BAR;
    return res;
  },
  [only, bar, !!sheet, !!anim],
);
await b.close();

const save = (path, url) => writeFileSync(path, Buffer.from(url.split(',')[1], 'base64'));
if (sheet) save(sheet, out.sheet), save(sheet.replace(/\.png$/, '-buildings.png'), out.bsheet), console.log(sheet);
if (anim) save(anim, out.anim), console.log(anim);
delete out.sheet;
delete out.bsheet;
delete out.anim;
if (opt('--json', '')) writeFileSync(opt('--json', ''), JSON.stringify(out, null, 1));
const BAR = out.bar;
const md = [
  `# Roles and motion (bar: sil ≥ ${BAR.sil}, read ≥ ${BAR.read}; attack poses ≥ ${BAR.poses}, reach ≥ ${BAR.reach}; death first ≥ ${BAR.first}; idle ≥ ${BAR.idle})`,
  '',
  '| people | pair | sil | read | |',
  '|---|---|---|---|---|',
  ...out.roles.map((r) => `| ${r.f} | ${r.a} ~ ${r.b} | ${r.sil} | ${r.read} | ${r.why.length ? 'FLAG' : ''} |`),
  '',
  `Buildings (bar: sil ≥ ${BAR.bsil}, read ≥ ${BAR.bread}, shape ≥ ${BAR.bshape})`,
  '',
  '| people | pair | sil | read | shape | |',
  '|---|---|---|---|---|---|',
  ...out.builds.map((r) => `| ${r.f} | ${r.a} ~ ${r.b} | ${r.sil} | ${r.read} | ${r.shape} | ${r.why.length ? 'FLAG' : ''} |`),
  '',
  '| people | unit | frames (idle/attack/die) | idle reach | attack poses | attack reach | death first | death poses | |',
  '|---|---|---|---|---|---|---|---|---|',
  ...out.motion.map((m) => `| ${m.f} | ${m.k} | ${m.idle}/${m.attack}/${m.die} | ${m.idleReach.v} | ${m.atkPoses.v} | ${m.atkReach.v} | ${m.dieFirst.v} | ${m.diePoses.v} | ${m.why.length ? 'FLAG' : ''} |`),
].join('\n');
if (opt('--md', '')) writeFileSync(opt('--md', ''), md);
console.log(out.flagged.join('\n'));
console.log(`${out.roles.length} unit pairs, ${out.builds.length} building pairs and ${out.motion.length} units checked, ${out.flagged.length} flagged`);
process.exit(0);
