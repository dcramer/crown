#!/usr/bin/env node
/**
 * Each people's deaths as drawn, at 3×: per unit its standing frame and its death frames, head-on (S) and side-on
 * (E), labelled with the seconds each death frame is first shown (src/pixel/sprites.ts DEATH_FALL, where the build
 * has it). For a before/after pair, run it on both builds and lay the sheets side by side.
 *
 *   node tools/audit/fall-strips.mjs out/ --url http://localhost:5461 [--f crown,horn]
 *
 * Writes `<people>-fall.png`.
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
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5461');
const only = opt('--f', 'crown,horn,wild,well,coin,rime');
const out = args[0] ?? 'audit/fall';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage();
p.on('pageerror', (err) => console.error('pageerror:', err.message));
await p.goto(`${base}/?gallery=pixel`);
await p.waitForTimeout(2500);
const sheets = await p.evaluate(async (only) => {
  const S = await import('/src/pixel/sprites.ts');
  const A = await import('/src/pixel/artcheck.ts');
  const Z = 3,
    ROWS = [0, 2];
  const out = {};
  for (const f of only.split(',')) {
    const all = A.drawnRoster(f, (f, k, v) => S.unitFrames(f, k, 1, v));
    const keys = Object.keys(all).filter((k) => f !== 'crown' || !/:(2)$/.test(k));
    const cw = Math.max(...keys.map((k) => all[k].frames[0][0].w)) * Z,
      ch = Math.max(...keys.map((k) => all[k].frames[0][0].h)) * Z;
    const c = document.createElement('canvas');
    c.width = 150 + 2 * 4 * cw + 20;
    c.height = 26 + keys.length * ch;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#26281f';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.font = '13px monospace';
    const fall = S.DEATH_FALL;
    ctx.fillStyle = '#e8e0c8';
    ctx.fillText(`${f}: standing, then each death frame, S | E, 3x. ${fall ? `Frames at 0, ${fall / 2}, ${fall} s` : 'Frames at 0, 0.2, 0.4 s'} (a titan's every 0.5 s).`, 6, 17);
    keys.forEach((k, i) => {
      const d = all[k],
        st = A.strips(d),
        y = 26 + i * ch;
      ctx.fillStyle = '#f0d890';
      ctx.fillText(k, 6, y + ch / 2);
      ROWS.forEach((r, ri) => {
        const fr = [d.frames[r][st.idle.start], ...Array.from({ length: st.die.n }, (_, j) => d.frames[r][st.die.start + j])];
        fr.forEach((q, j) => {
          const x = 150 + ri * (4 * cw + 20) + j * cw;
          ctx.fillStyle = j ? '#3d3d47' : '#4d5a40';
          ctx.fillRect(x, y, cw - 2, ch - 2);
          ctx.drawImage(q.toCanvas(0, Z), x, y);
        });
      });
    });
    out[f] = c.toDataURL('image/png');
  }
  return out;
}, only);
await b.close();
for (const [f, url] of Object.entries(sheets)) {
  writeFileSync(`${out}/${f}-fall.png`, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`${out}/${f}-fall.png`);
}
