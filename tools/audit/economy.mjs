#!/usr/bin/env node
/**
 * The economy as it looks: an AI game watched from a people's home, its vein's works (the Gnash's Refinery, the
 * Company's nearest linked stake) and its seat in one 3× view, around minute four, frame by frame a second apart.
 * Writes `<f>-strip.png` (the first eight frames side by side) and prints, per frame, how many pixels changed
 * in the corridor between the works and the seat (anything moving: haulers, workers, smoke).
 *
 *   node tools/audit/economy.mjs out/ --url http://localhost:5281 [--peoples crown,wild] [--frames 60] [--at 240] [--scale 3] [--night]
 *   node tools/audit/economy.mjs out/ --analyse      (the numbers and strips again from frames already shot)
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const base = opt('--url', 'http://localhost:5281');
const peoples = opt('--peoples', 'crown,horn,wild,well,rime,coin').split(',');
const frames = Number(opt('--frames', '60'));
const at = Number(opt('--at', '240'));
const scale = Number(opt('--scale', '3'));
const seed = opt('--seed', '11');
const night = args.includes('--night'),
  analyse = args.includes('--analyse');
const out = args.filter((a) => !a.startsWith('--'))[0] ?? 'audit/economy';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const foe = {
  crown: 'horn',
  horn: 'crown',
  wild: 'well',
  well: 'wild',
  rime: 'coin',
  coin: 'rime',
};

if (!analyse) await capture();
// moving pixels per frame in each corridor, and the strip
const py = execFileSync('python3', ['-I', '-c', PY(), out, String(frames), ...peoples]).toString();
console.log(py);
writeFileSync(`${out}/moving.txt`, py);

async function capture() {
  const b = await chromium.launch({
    executablePath: exe,
    args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'],
  });
  const report = {};
  await Promise.all(
    peoples.map(async (f) => {
      const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
      p.on('pageerror', (err) => console.error(f, 'pageerror:', err.message));
      await p.routeWebSocket(/./, () => {});
      await p.goto(`${base}/?play=1&spectate=1&f=${f}&e=${foe[f]}&d=normal&seed=${seed}`);
      await p.waitForFunction(() => window.game && window.game.hud, null, {
        timeout: 120000,
      });
      await p.addStyleTag({
        content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}',
      });
      const box = await p.evaluate(
        ([at, scale, night]) => {
          const g = game;
          g.simulate(at);
          if (night) {
            g.time = 360 + 45 + 60;
            g.weather.tick(0);
          }
          const P = g.players[0];
          const seat = P.buildings.find((x) => !x.dead && (x.key === 'hall' || x.key === 'keep' || x.key === 'castle'));
          let site = null;
          if (P.faction === 'horn') site = P.buildings.find((x) => !x.dead && x.key === 'refinery');
          else if (P.faction === 'coin') {
            const st = g.companies.company.stakes.filter((s) => s.team === 0 && s.linked);
            st.sort((a, b) => Math.hypot(a.site.cx - seat.cx, a.site.cz - seat.cz) - Math.hypot(b.site.cx - seat.cx, b.site.cz - seat.cz));
            site = st[0]?.site;
          } else {
            const ms = P.buildings.filter((x) => !x.dead && x.key === 'mineworks');
            ms.sort((a, b) => Math.hypot(a.cx - seat.cx, a.cz - seat.cz) - Math.hypot(b.cx - seat.cx, b.cz - seat.cz));
            site = ms[0];
          }
          site ??= seat;
          g.rig.r.setScale(scale);
          g.rig.zoom = scale;
          const mx = (site.cx + seat.cx) / 2,
            mz = (site.cz + seat.cz) / 2;
          g.rig.jumpTo(mx, mz);
          // the corridor in screen pixels: both buildings' footprints and the ground between (z is screen y here)
          const px = 8 * scale; // screen pixels per world unit (8 art pixels; a tile is two)
          const sx = (x) => 960 + (x - mx) * px,
            sy = (z) => 540 + (z - mz) * px;
          const pad = 3;
          const x0 = Math.min(site.cx, seat.cx) - pad - Math.max(site.size, seat.size),
            x1 = Math.max(site.cx, seat.cx) + pad + Math.max(site.size, seat.size);
          const z0 = Math.min(site.cz, seat.cz) - pad - 6 - Math.max(site.size, seat.size),
            z1 = Math.max(site.cz, seat.cz) + pad + Math.max(site.size, seat.size);
          return {
            site: site.key,
            inside: site.inside,
            gold: site.gold,
            dist: Math.hypot(site.cx - seat.cx, site.cz - seat.cz).toFixed(1),
            rect: [Math.max(0, sx(x0)), Math.max(0, sy(z0)), Math.min(1920, sx(x1)), Math.min(1080, sy(z1))].map(Math.round),
          };
        },
        [at, scale, night],
      );
      await p.waitForTimeout(2500);
      for (let i = 0; i < frames; i++) {
        await p.screenshot({
          path: `${out}/${f}-${String(i).padStart(2, '0')}.png`,
        });
        await p.waitForTimeout(1000);
      }
      report[f] = box;
      await p.close();
    }),
  );
  await b.close();
  writeFileSync(`${out}/boxes.json`, JSON.stringify(report, null, 1));
}

function PY() {
  return `
import sys, json
from PIL import Image, ImageChops
out, n, peoples = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
boxes = json.load(open(out + '/boxes.json'))
for f in peoples:
    bx = boxes[f]; r = bx['rect']
    ims = [Image.open('%s/%s-%02d.png' % (out, f, i)).convert('RGB') for i in range(n)]
    counts = []
    for a, b in zip(ims, ims[1:]):
        d = ImageChops.difference(a.crop(r), b.crop(r)).convert('L').point(lambda v: 255 if v > 24 else 0)
        counts.append(sum(1 for v in d.getdata() if v))
    s = sorted(counts) or [0]
    mean = sum(s) / len(s)
    quiet = sum(1 for c in s if c < 300)
    print('%-6s site=%-9s inside=%s dist=%s  moving px/frame mean=%d median=%d p10=%d min=%d max=%d  still frames (<300 px)=%d/%d' % (f, bx['site'], bx['inside'], bx['dist'], mean, s[len(s) // 2], s[len(s) // 10], s[0], s[-1], quiet, len(counts)))
    w, h = r[2] - r[0], r[3] - r[1]
    k = 8
    strip = Image.new('RGB', (w * k, h))
    for i in range(min(k, n)):
        strip.paste(ims[i].crop(r), (i * w, 0))
    strip.save('%s/%s-strip.png' % (out, f))
`;
}
