#!/usr/bin/env node
/**
 * Meter the mix in headless Chromium: loads `/?audio=1` (src/audio/lab.ts), renders every scenario
 * offline (each sound alone, each people's calls, the score, the ambience, battles of 20 and 600 units)
 * and prints peak dBFS, BS.1770 loudness and brightness per scenario, how far each is off its target
 * (momentary max for single sounds and battles, integrated for calls, music and ambience), and a summary.
 *
 *   node tools/audio-mix.mjs [--url http://localhost:5206] [--only battle] [--json out.json]
 *   node tools/audio-mix.mjs --game [--units 600] [--gpu]
 *
 * `--game` instead spectates a real skirmish, spawns `--units` soldiers in two armies on the screen and
 * samples the live output's peak and RMS for 25 seconds: it fails if any sample reaches full scale.
 *
 * Needs a server: `npx vite --port 5206 --strictPort`.
 */
import { chromium } from 'playwright-core';
import { existsSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = args.indexOf(name);
  return i < 0 ? dflt : args[i + 1];
};
const base = flag('--url', process.env.CROWN_URL ?? 'http://localhost:5206');
const only = flag('--only', '');
const json = flag('--json', '');
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;

const gpu = args.includes('--gpu') ? ['--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] : ['--use-angle=swiftshader'];
const browser = await chromium.launch({ ...(existsSync(exe) ? { executablePath: exe } : {}), args: ['--ignore-gpu-blocklist', ...gpu, '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));

if (args.includes('--game')) {
  const units = Number(flag('--units', '600'));
  await page.goto(`${base}/?play=1&f=crown&e=horn&d=normal&spectate=1`);
  await page.waitForFunction(() => window.game?.sound, null, { timeout: 60000 });
  const r = await page.evaluate(async (units) => {
    const g = window.game;
    g.sound.init();
    const { x, z } = g.rig.focus;
    const per = units / 2,
      row = Math.ceil(Math.sqrt(per));
    for (let i = 0; i < per; i++)
      for (const [team, f, side] of [[0, 'crown', -1], [1, 'horn', 1]]) {
        const key = i % 3 === 2 ? 'ranged' : 'melee';
        g.spawnUnit(key, team, f, x + side * (3 + (i % row) * 0.9), z + (Math.floor(i / row) - row / 2) * 0.9);
      }
    const peaks = [],
      rms = [];
    const t0 = performance.now();
    while (performance.now() - t0 < 25000) {
      await new Promise((r) => setTimeout(r, 50));
      peaks.push(g.sound.peak());
      rms.push(g.sound.level());
    }
    const alive = g.entities.filter((e) => e.kind === 'unit' && !e.dead).length;
    return { peaks, rms, alive, mix: g.sound.mix };
  }, units);
  await browser.close();
  const db = (v) => (v > 0 ? (20 * Math.log10(v)).toFixed(1) : '-inf');
  const sorted = [...r.rms].sort((a, b) => a - b);
  const maxPeak = Math.max(...r.peaks);
  console.log(`${units} units spawned, ${r.alive} alive after 25 s; battle bed ${r.mix.battleBed.toFixed(2)}`);
  console.log(`peak ${db(maxPeak)} dBFS · RMS median ${db(sorted[sorted.length >> 1])} · p95 ${db(sorted[Math.floor(sorted.length * 0.95)])} dBFS`);
  if (maxPeak >= 0.999) {
    console.error('clipped');
    process.exit(1);
  }
  process.exit(0);
}
await page.goto(`${base}/?audio=1`);
await page.waitForFunction(() => window.audioMeasure, null, { timeout: 30000 });
const rows = await page.evaluate((only) => window.audioMeasure(only ? (s) => s.name.includes(only) || s.cat === only : undefined), only);
await browser.close();

const pad = (v, n) => String(v).padStart(n);
console.log(`${'scenario'.padEnd(28)} ${'cat'.padEnd(9)} ${pad('peak', 6)} ${pad('M max', 6)} ${pad('I', 6)} ${pad('hf', 6)} ${pad('target', 7)} ${pad('off', 5)} clip`);
for (const r of rows) console.log(`${r.name.padEnd(28)} ${r.cat.padEnd(9)} ${pad(r.pk, 6)} ${pad(r.M, 6)} ${pad(r.I, 6)} ${pad(r.hf, 6)} ${pad(r.target ?? '', 7)} ${pad(r.off ?? '', 5)} ${r.clipped || ''}`);
const cats = [...new Set(rows.map((r) => r.cat))];
console.log('\ncategory   M range (LUFS)      worst peak');
for (const c of cats) {
  const rs = rows.filter((r) => r.cat === c);
  const M = rs.map((r) => r.M);
  console.log(`${c.padEnd(10)} ${pad(Math.min(...M), 6)} … ${pad(Math.max(...M), 6)}     ${pad(Math.max(...rs.map((r) => r.pk)), 6)}`);
}
if (json) writeFileSync(json, JSON.stringify(rows, null, 2));
if (rows.some((r) => r.clipped)) {
  console.error('\nclipping in: ' + rows.filter((r) => r.clipped).map((r) => r.name).join(', '));
  process.exit(1);
}
