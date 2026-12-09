// The references for the generated art, from our own kit (one owner of the art and its colours):
// each unit look's frames and each building's Age looks, raw (the team placeholder TEAM_KEY still in),
// plus the people's palette: every colour those sprites use. Needs a dev server.
//   PORT=5277 PEOPLE=horn node tools/gen-art/export.mjs   ->  tools/gen-art/horn/ours/   (PEOPLE defaults to crown)
// (PEOPLE=neutral: the world's creatures and sites, drawn as play draws them, from the Empire's table: defs.ts tableOf)
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { ROSTERS } from './roster.mjs';

const people = process.env.PEOPLE ?? 'crown';

const out = new URL(`./${people}/ours/`, import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome` });
const p = await b.newPage();
p.on('pageerror', (e) => console.error('pageerror', e.message));
await p.goto(`http://localhost:${process.env.PORT ?? 5173}/?gallery=pixel`);
await p.waitForTimeout(4000);
const res = await p.evaluate(async ([f, roster]) => {
  const { unitFrames } = await import('/src/pixel/sprites.ts');
  const { paintMW, MW_TOP } = await import('/src/pixel/mwBuildings.ts');
  const { BUILDINGS } = await import('/src/core/defs.ts');
  const pal = new Set();
  // a grid of raw Pix, the placeholder kept as drawn
  const png = (grid, keep = true) => {
    const w = grid[0][0].w, h = grid[0][0].h;
    const c = document.createElement('canvas');
    c.width = w * grid[0].length;
    c.height = h * grid.length;
    const ctx = c.getContext('2d'), id = ctx.createImageData(c.width, c.height);
    grid.forEach((row, r) => row.forEach((q, i) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const v = q.px[y * w + x];
        if (!v) continue;
        const o = ((r * h + y) * c.width + i * w + x) * 4;
        id.data[o] = (v >> 16) & 255; id.data[o + 1] = (v >> 8) & 255; id.data[o + 2] = v & 255; id.data[o + 3] = 255;
        if (keep) pal.add(v & 0xffffff);
      }
    }));
    ctx.putImageData(id, 0, 0);
    return c.toDataURL('image/png');
  };
  const o = { units: {}, buildings: {} };
  for (const u of roster.units) {
    const e = unitFrames(f, u.key, 1, u.variant);
    // (side 0's frames too: where they differ from side 1's is the team paint)
    o.units[u.id + '-t0'] = { url: png(unitFrames(f, u.key, 0, u.variant).frames, false) };
    o.units[u.id] = { url: png(e.frames), key: u.key, variant: u.variant, w: e.frames[0][0].w, h: e.frames[0][0].h, ax: e.spec.ax, ay: e.spec.ay, sets: e.spec.frames };
  }
  for (const bl of roster.buildings) {
    const st = bl.stage ?? 'built', q = paintMW(f, bl.key, st, 1, (bl.age << 4) | (bl.v ?? 0)).pix;
    o.buildings[bl.id + '-t0'] = { url: png([[paintMW(f, bl.key, st, 0, (bl.age << 4) | (bl.v ?? 0)).pix]], false) };
    o.buildings[bl.id] = { url: png([[q]]), w: q.w, h: q.h, size: BUILDINGS[bl.key].size, top: MW_TOP(f, bl.key) };
  }
  o.palette = [...pal].sort((a, b) => a - b).map((c) => '#' + c.toString(16).padStart(6, '0'));
  return o;
}, [people === 'neutral' ? 'crown' : people, ROSTERS[people]]);
const meta = { units: {}, buildings: {}, palette: res.palette };
for (const [kind, set] of [['units', res.units], ['buildings', res.buildings]])
  for (const [id, v] of Object.entries(set)) {
    writeFileSync(`${out}/${id}.png`, Buffer.from(v.url.split(',')[1], 'base64'));
    delete v.url;
    meta[kind][id] = v;
  }
writeFileSync(`${out}/meta.json`, JSON.stringify(meta, null, 1));
for (const k of Object.keys(meta.units)) if (k.endsWith('-t0')) delete meta.units[k];
for (const k of Object.keys(meta.buildings)) if (k.endsWith('-t0')) delete meta.buildings[k];
writeFileSync(`${out}/meta.json`, JSON.stringify(meta, null, 1));
console.log(JSON.stringify(meta.units), Object.entries(meta.buildings).map(([k, v]) => `${k} ${v.w}x${v.h}`).join(', '), `${meta.palette.length} colours`);
await b.close();
