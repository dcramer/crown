// Bake-off route A: bakes the Tripo units (tools/bakeoff/tripo.ts) into atlases under audit/tripo/bakes/.
//   node tools/bakeoff/bake.mjs --url http://localhost:5371 [--probe]
// --probe saves a strip of each unit's slash clip, to pick the attack frames.
// An atlas is 8 rows (headings, dir*45deg, dir 0 facing the viewer) by the POSES columns; each cell is
// CELL_W x CELL_H world units with the feet FOOT units above its bottom, centred.
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const url = arg('--url', 'http://localhost:5371');
const probe = process.argv.includes('--probe');
const out = 'audit/tripo/bakes';
mkdirSync(out, { recursive: true });

export const UNITS = {
  halb: { glb: '/audit/tripo/halb-anim.glb', height: 2.75, hand: 'hand_r', tilt: 0.22, slide: 0.85 },
  mar: { glb: '/audit/tripo/mar-anim.glb', height: 2.3, hand: 'hand_l', tilt: 0.45, slide: 0.45 },
};
const CELL = { w: 4, h: 4, foot: 0.75 };
const picks = JSON.parse(arg('--slash', '{}'));

const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('page:', e.message));
page.on('console', (m) => console.log('page:', m.text()));
await page.goto(`${url}/tools/bakeoff/index.html`);
await page.waitForFunction(() => window.tripoReady, null, { timeout: 60000 });

const t0 = Date.now();
const res = await page.evaluate(
  async ({ UNITS, CELL, probe, picks }) => {
    const T = window.tripo;
    const files = {};
    const save = (name, cv) => (files[name] = cv.toDataURL('image/png'));
    for (const [key, spec] of Object.entries(UNITS)) {
      const u = await T.loadUnit(spec.glb, spec.height, spec.hand);
      const durs = Object.fromEntries(Object.entries(u.clips).map(([k, c]) => [k, c.duration]));
      if (probe) {
        const n = 16,
          strip = document.createElement('canvas');
        strip.width = n * CELL.w * 32;
        strip.height = CELL.h * 32;
        const g = strip.getContext('2d');
        for (let i = 0; i < n; i++) {
          T.pose(u, 'slash', (i / n) * durs.slash);
          const [f] = T.bakeFrame(u, Math.PI / 2, CELL.w, CELL.h, CELL.foot, [1]);
          g.drawImage(f.a32, i * CELL.w * 32, 0);
          g.fillStyle = '#fff';
          g.fillText(((i / n) * durs.slash).toFixed(2), i * CELL.w * 32 + 4, 12);
        }
        save(`${key}-slash-probe`, strip);
        continue;
      }
      const slash = picks[key] ?? [1.23, 1.6, 1.85, 2.06];
      const poses = [['idle', 0], ...[0, 1, 2, 3].map((i) => ['walk', (i / 4) * durs.walk]), ...slash.map((t) => ['slash', t])];
      const atlases = {};
      for (let dir = 0; dir < 8; dir++)
        for (let p = 0; p < poses.length; p++) {
          T.pose(u, poses[p][0], poses[p][1]);
          if (poses[p][0] !== 'slash') T.carry(u, spec.tilt, spec.slide);
          for (const f of T.bakeFrame(u, (dir * Math.PI) / 4, CELL.w, CELL.h, CELL.foot, [0, 1]))
            for (const style of ['a32', 'b24', 'b12']) {
              const ppu = T.STYLE_PPU[style];
              const name = `${key}-${style}-t${f.team}`;
              let a = atlases[name];
              if (!a) {
                a = atlases[name] = document.createElement('canvas');
                a.width = poses.length * CELL.w * ppu;
                a.height = 8 * CELL.h * ppu;
              }
              a.getContext('2d').drawImage(f[style], p * CELL.w * ppu, dir * CELL.h * ppu);
            }
        }
      for (const [n, a] of Object.entries(atlases)) save(n, a);
      files[`${key}-meta`] = JSON.stringify({ poses, cell: CELL, durs });
    }
    return files;
  },
  { UNITS, CELL, probe, picks },
);
for (const [n, v] of Object.entries(res)) {
  if (n.endsWith('-meta')) writeFileSync(`${out}/${n}.json`, v);
  else writeFileSync(`${out}/${n}.png`, Buffer.from(v.split(',')[1], 'base64'));
}
console.log(`baked ${Object.keys(res).length} files in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
await browser.close();
