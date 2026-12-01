#!/usr/bin/env node
/**
 * Print the on-screen boxes of the HUD's main parts, to check alignment as numbers.
 *   node tools/audit/layout.mjs [1920x1080] [--eval 'js']
 */
import { chromium } from 'playwright-core';
const args = process.argv.slice(2);
const ei = args.indexOf('--eval');
const js = ei >= 0 ? args.splice(ei, 2)[1] : '';
const [w, h] = (args[0] ?? '1920x1080').split('x').map(Number);
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage({ viewport: { width: w, height: h } });
await p.goto((process.env.CROWN_URL ?? 'http://localhost:5201') + '/?play=1&f=crown&e=horn');
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 60000 });
if (js) await p.evaluate(js);
await p.waitForTimeout(500);
const rows = await p.evaluate(() => {
  const sel = ['.console', '.mm-frame', '.minimap', '.info', '.production', '.card', '.cmd', '.topbar', '.tb-clock', '.res', '.menu-btn', '.single', '.portrait', '.who', '.sel-side', '.status'];
  const out = [];
  for (const s of sel) {
    const el = document.querySelector(s);
    if (!el || !(el instanceof HTMLElement) || el.offsetParent === null) continue;
    const r = el.getBoundingClientRect();
    out.push(`${s.padEnd(12)} x ${Math.round(r.left)}..${Math.round(r.right)} (w ${Math.round(r.width)})  y ${Math.round(r.top)}..${Math.round(r.bottom)} (h ${Math.round(r.height)})`);
  }
  return out;
});
console.log(rows.join('\n'));
await b.close();
