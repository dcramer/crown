#!/usr/bin/env node
/**
 * Print the 1× art size (opaque bounding box, px) of every unit's idle frame in its front and side
 * views, so proportion targets can be checked as numbers.  node tools/audit/measure.mjs
 */
import { chromium } from 'playwright-core';
const base = process.env.CROWN_URL ?? 'http://localhost:5201';
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage();
await p.goto(base + '/?gallery=pixel&u=worker&f=crown');
await p.waitForFunction(() => document.querySelectorAll('#app canvas').length > 0, null, { timeout: 60000 });
const rows = await p.evaluate(async () => {
  const { unitFrames } = await import('/src/pixel/sprites.ts');
  const keys = ['worker', 'melee', 'ranged', 'caster', 'sapper', 'cavalry', 'siege', 'air', 'scout', 'critter'];
  const box = (px) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) if (px.px[y * px.w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return `${x1 - x0 + 1}x${y1 - y0 + 1}`;
  };
  const out = [];
  for (const f of ['crown', 'horn']) for (const k of keys) {
    const e = unitFrames(f, k, f === 'crown' ? 0 : 1);
    out.push(`${f.padEnd(6)} ${k.padEnd(8)} front ${box(e.frames[0][0]).padEnd(6)} side ${box(e.frames[2][0])}`);
  }
  return out;
});
console.log(rows.join('\n'));
await b.close();
