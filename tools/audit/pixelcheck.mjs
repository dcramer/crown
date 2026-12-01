#!/usr/bin/env node
/**
 * Pixel-error scan: bakes every unit (all frames) and every building (all stages) of every faction
 * for each team, and reports pixels that should never survive baking:
 *   - raw team placeholder magenta (TEAM_KEY lost its swap: tinted or recoloured),
 *   - pure white (#ffffff) and pure black (#000000), which the art direction bans,
 *   - unit art touching its frame's top or sides (or, lying dead, its floor): a tail, blade or pool cut
 *     flat by the canvas, with no outline.
 *
 *   node tools/audit/pixelcheck.mjs
 */
import { chromium } from 'playwright-core';
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage();
await p.goto((process.env.CROWN_URL ?? 'http://localhost:5201') + '/?gallery=pixel&u=worker&f=crown');
await p.waitForFunction(() => document.querySelectorAll('#app canvas').length > 0, null, { timeout: 60000 });
const report = await p.evaluate(async () => {
  const { unitFrames, buildingFrames } = await import('/src/pixel/sprites.ts');
  const units = ['worker', 'melee', 'ranged', 'cavalry', 'siege', 'caster', 'sapper', 'air', 'scout', 'tanker', 'destroyer', 'transport', 'battleship', 'submarine', 'critter', 'wagon', 'troll', 'warg', 'warden', 'treant'];
  const blds = ['hall', 'keep', 'castle', 'farm', 'barracks', 'mill', 'smith', 'stables', 'arcane', 'aviary', 'shipyard', 'oilrig', 'tower', 'guardtower', 'cannontower', 'wall', 'workshop', 'chapel', 'refinery', 'foundry', 'goldmine', 'mineworks', 'leywell', 'leystone', 'village', 'crate', 'relic', 'lair', 'bridge', 'grove', 'thicket'];
  const out = [];
  // the top and sides; the bottom only for the lying dead (a standing figure's feet are on its frame's floor)
  // (the sealing ink, mw.ts sealed(), is the intended close of a cut; any other colour there is art cut flat)
  const art = (v) => v && (v & 0xffffff) !== 0x2a2018;
  const edges = (pix, label, floor) => {
    let n = 0;
    for (let x = 0; x < pix.w; x++) n += (art(pix.px[x]) ? 1 : 0) + (floor && art(pix.px[(pix.h - 1) * pix.w + x]) ? 1 : 0);
    for (let y = 1; y < pix.h - 1; y++) n += (art(pix.px[y * pix.w]) ? 1 : 0) + (art(pix.px[y * pix.w + pix.w - 1]) ? 1 : 0);
    if (n) out.push(`${label}: edge ${n}`);
  };
  const scan = (pix, team, label) => {
    // bake the way the renderer does (placeholder → team ramp), then look at the colours
    const c = pix.toCanvas(team);
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let mag = 0, white = 0, black = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const r = d[i], g = d[i + 1], bl = d[i + 2];
      if (r > 240 && g < 16 && bl > 225) mag++;
      else if (r === 255 && g === 255 && bl === 255) white++;
      else if (r === 0 && g === 0 && bl === 0) black++;
    }
    if (mag || white || black) out.push(`${label}: magenta ${mag}, white ${white}, black ${black}`);
  };
  for (const f of ['crown', 'horn', 'wild', 'well', 'rime', 'coin'])
    for (const team of [0, 1, 2]) {
      for (const k of units) {
        let e;
        try { e = unitFrames(f, k, team); } catch (err) { out.push(`${f}/${k}/t${team}: no art (${err.message})`); continue; }
        e.frames.forEach((row, dir) =>
          row.forEach((px, i) => {
            scan(px, team, `${f}/${k}/t${team} dir${dir} frame${i}`);
            if (team === 0) edges(px, `${f}/${k} dir${dir} frame${i}`, i >= row.length - 2);
          }),
        );
      }
      for (const k of blds) {
        let fr;
        try { fr = buildingFrames(f, k, team); } catch (err) { out.push(`${f}/${k}/t${team}: building error (${err.message})`); continue; }
        fr.forEach((px, i) => scan(px, team, `${f}/${k}/t${team} stage${i}`));
      }
    }
  return out;
});
// collapse per-frame noise to one line per sprite
const seen = new Map();
for (const line of report) {
  const key = line.replace(/ dir\d+ frame\d+| stage\d+/, '').split(':')[0];
  if (!seen.has(key)) seen.set(key, line);
}
console.log(seen.size ? [...seen.values()].join('\n') : 'clean');
await b.close();
