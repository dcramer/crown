#!/usr/bin/env node
/**
 * A sheet of baked building sprites, weathered as the game bakes them, on a flat ground colour:
 * every variant side by side, for looking at form without the terrain.
 *
 *   node tools/audit/sprites.mjs out.png crown:farm:0-5 horn:farm:0-5,horn:hall [--scale 4] [--bg 3a4634]
 *
 * Each argument is a row; commas put several specs on one row. A spec is people:key[:variants[:stage]].
 */
import { chromium } from 'playwright-core';
const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const scale = Number(opt('--scale', '4'));
const bg = '#' + opt('--bg', '3a4634');
const base = process.env.CROWN_URL ?? 'http://localhost:5271';
const [out, ...specs] = args;
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
await p.goto(base + '/?gallery=pixel&u=worker&f=crown');
await p.waitForFunction(() => document.querySelectorAll('#app canvas').length > 0, null, { timeout: 60000 });
const url = await p.evaluate(
  async ({ specs, scale, bg }) => {
    const { paintMW } = await import('/src/pixel/mwBuildings.ts');
    const rows = specs.map((row) =>
      row.split(',').flatMap((s) => {
        const [f, k, r = '0', stage = 'built'] = s.split(':');
        const [a, z = a] = r.split('-').map(Number);
        const out = [];
        for (let v = a; v <= z; v++) out.push(paintMW(f, k, stage, 0, v).pix.toCanvas(0, scale));
        return out;
      }),
    );
    const W = Math.max(...rows.map((r) => r.reduce((s, c) => s + c.width + 8, 8))),
      H = rows.reduce((s, r) => s + Math.max(...r.map((c) => c.height)) + 8, 8);
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    let y = 8;
    for (const r of rows) {
      let x = 8;
      const rh = Math.max(...r.map((s) => s.height));
      for (const s of r) {
        // bottoms aligned: every footprint on one ground line
        g.drawImage(s, x, y + rh - s.height);
        x += s.width + 8;
      }
      y += Math.max(...r.map((s) => s.height)) + 8;
    }
    return c.toDataURL();
  },
  { specs, scale, bg },
);
const fs = await import('node:fs');
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await b.close();
console.log(out);
