#!/usr/bin/env node
/** Bake-off route B: pixelcheck's tests (raw team key, pure white or black, art cut by the frame) on the high-res units. */
import { chromium } from 'playwright-core';
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage();
await p.goto((process.env.CROWN_URL ?? 'http://localhost:5201') + '/?gallery=pixel&u=worker&f=crown');
await p.waitForFunction(() => document.querySelectorAll('#app canvas').length > 0, null, { timeout: 60000 });
const r = await p.evaluate(async () => {
  const { hiFrames } = await import('/src/pixel/hires/figure.ts');
  const { HALB_SPEC, MAR_SPEC } = await import('/src/pixel/hires/units.ts');
  const out = [];
  let n = 0;
  for (const [k, s] of Object.entries({ halb: HALB_SPEC, mar: MAR_SPEC }))
    for (const team of [0, 1])
      hiFrames(s, team).forEach((row, dir) =>
        row.forEach((px, i) => {
          n++;
          const c = px.toCanvas(team);
          const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
          let mag = 0, white = 0, black = 0, edge = 0;
          for (let j = 0; j < d.length; j += 4) {
            if (!d[j + 3]) continue;
            const R = d[j], G = d[j + 1], B = d[j + 2];
            if (R > 240 && G < 16 && B > 225) mag++;
            else if (R === 255 && G === 255 && B === 255) white++;
            else if (R === 0 && G === 0 && B === 0) black++;
            const q = j / 4, x = q % c.width, y = Math.floor(q / c.width);
            if (x === 0 || y === 0 || x === c.width - 1) edge++;
          }
          if (mag || white || black || edge) out.push(`${k} t${team} dir${dir} f${i}: magenta ${mag} white ${white} black ${black} edge ${edge}`);
        }),
      );
  return { n, out };
});
console.log(`${r.n} frames;`, r.out.length ? '\n' + r.out.join('\n') : 'clean');
await b.close();
