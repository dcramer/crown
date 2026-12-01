#!/usr/bin/env node
/**
 * Bake-off route B: write the high-resolution pixel units' atlases ({halb,mar}-t{0,1}.png) and meta.json
 * from ?gallery=hd into a folder, in the shape tools/bakeoff/scene.mjs --extra expects.
 *   node tools/hires/export.mjs [--url http://localhost:5201] [--out audit/hires/routeb16]
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const url = arg('--url', 'http://localhost:5201');
const out = arg('--out', 'audit/hires/routeb16');
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage();
await p.goto(`${url}/?gallery=hd`);
await p.waitForFunction(() => window.hiAtlases, null, { timeout: 60000 });
const { atlases, meta } = await p.evaluate(() => window.hiAtlases);
for (const [k, d] of Object.entries(atlases)) writeFileSync(`${out}/${k}.png`, Buffer.from(d.split(',')[1], 'base64'));
writeFileSync(`${out}/meta.json`, JSON.stringify(meta, null, 1));
await b.close();
console.log(out, Object.keys(atlases).join(' '));
