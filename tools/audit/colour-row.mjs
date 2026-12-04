#!/usr/bin/env node
/**
 * A people's roster in colour, idle, one row each for S and E at 4× on one ground line, through the game's own
 * screen grade (the real shader, as teamcheck.mjs runs it) by day and at full night: the colour twin of
 * anim-strips.mjs's `--row` silhouette plate, on the same light ground. `--before <url>` draws that build's rows
 * above this one's (main above, the branch below). Seat 0's colours.
 *
 *   node tools/audit/colour-row.mjs out/ --url http://localhost:5272 [--before http://localhost:5271] [--f wild]
 *
 * Writes `<out>/colour-row-4x.png` (day) and `<out>/colour-row-4x-night.png`.
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};
const out = args[0];
const url = opt('--url', 'http://localhost:5461'),
  before = opt('--before', ''),
  f = opt('--f', 'wild');
mkdirSync(out, { recursive: true });

const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

async function page(base) {
  const p = await b.newPage({ viewport: { width: 800, height: 600 } });
  p.on('pageerror', (err) => console.error('pageerror:', err.message));
  await p.routeWebSocket(/./, () => {});
  await p.goto(`${base}/?play=1&f=crown&e=horn&d=easy&seed=7`);
  await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
  return p;
}

/** Each unit's idle S and E frames: coverage, and the colours graded by day and at night. */
const grab = (p) =>
  p.evaluate(async (f) => {
    const threeUrl = performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .find((n) => /deps\/three\.js/.test(n));
    const THREE = await import(threeUrl);
    const S = await import('/src/pixel/sprites.ts');
    const { STATURE } = await import('/src/core/stature.ts');
    const { FRAMES } = await import('/src/pixel/mwUnits.ts');
    const { isTeam } = await import('/src/pixel/Pix.ts');
    const R = game.renderer,
      gl = R.renderer;
    // a people's own roster, as teamcheck judges it
    const CORE = ['worker', 'melee', 'ranged', 'cavalry', 'siege', 'caster', 'air', 'sapper', 'scout'];
    const OWN = { crown: ['lionknight', 'longbow'], horn: ['oldtusk', 'borrowed', 'camp', 'hogvester', 'tankard'], wild: ['warden', 'priestess'], well: ['councillor'], rime: ['wearer', 'hand', 'hild'], coin: ['lairbreaker', 'captain', 'ribald'] };
    const keys = Object.keys(STATURE[f].units).filter((k) => CORE.includes(k) || OWN[f]?.includes(k));
    // the grade as teamcheck runs it: body alpha 0, tagged team paint 12/255 (pixel/unitBatch.ts), off any lamp
    function grade(data, W, H, night) {
      const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
      tex.magFilter = tex.minFilter = THREE.NearestFilter;
      tex.colorSpace = THREE.NoColorSpace;
      tex.needsUpdate = true;
      const rt = new THREE.WebGLRenderTarget(W, H, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
      const u = R.blitMat.uniforms;
      const keep = { map: u.map.value, vig: u.uVig.value, night: u.uNight.value, storm: u.uStorm.value, view: u.uView.value.clone(), px: u.uPx.value };
      const q = R.blitScene.children[0];
      const qs = q.scale.clone(),
        qp = q.position.clone();
      q.scale.set(1, 1, 1);
      q.position.set(0, 0, 0);
      u.map.value = tex;
      u.uVig.value = 0;
      u.uNight.value = night;
      u.uStorm.value = 0;
      u.uView.value.set(-9000, -9000, 1, 1);
      u.uPx.value = 1;
      const prev = gl.getRenderTarget();
      gl.setRenderTarget(rt);
      gl.render(R.blitScene, R.blitCam);
      const o = new Uint8Array(W * H * 4);
      gl.readRenderTargetPixels(rt, 0, 0, W, H, o);
      gl.setRenderTarget(prev);
      u.map.value = keep.map;
      u.uVig.value = keep.vig;
      u.uNight.value = keep.night;
      u.uStorm.value = keep.storm;
      u.uView.value.copy(keep.view);
      u.uPx.value = keep.px;
      q.scale.copy(qs);
      q.position.copy(qp);
      rt.dispose();
      tex.dispose();
      return o;
    }
    return keys.map((k) => {
      const d = S.unitFrames(f, k, 0),
        t1 = S.unitFrames(f, k, 1);
      let col = 0;
      for (const s of d.spec.frames ?? FRAMES) {
        if (s.action === 'idle') break;
        col += s.n;
      }
      const frames = [0, 2].map((r) => {
        const px = d.frames[r][col],
          other = t1.frames[r][col];
        const { w, h } = px;
        const a = new Uint8ClampedArray(w * h * 4);
        px.writeRGBA(a, w, 0, 0, 0);
        const data = new Uint8Array(w * h * 4);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const s = (y * w + x) * 4,
              t = ((h - 1 - y) * w + x) * 4,
              j = y * w + x;
            data.set(a.subarray(s, s + 3), t);
            data[t + 3] = px.px[j] && (isTeam(px.px[j] & 0xffffff) || px.px[j] !== other.px[j]) ? 12 : 0;
          }
        const lit = [0, 1].map((night) => {
          const g = grade(data, w, h, night),
            o = [];
          for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++) {
              const s = ((h - 1 - y) * w + x) * 4;
              o.push(a[(y * w + x) * 4 + 3] ? (g[s] << 16) | (g[s + 1] << 8) | g[s + 2] : -1);
            }
          return o;
        });
        return { w, h, lit };
      });
      return { key: k, ax: d.spec.ax, ay: d.spec.ay, frames };
    });
  }, f);

const now = await grab(await page(url));
const was = before ? await grab(await page(before)) : null;
const p = await b.newPage();
const png = await p.evaluate(
  ([now, was, f, title]) => {
    const Z = 4,
      gap = 8,
      LABEL = 70,
      GROUND = '#e9e5d9';
    const sets = was ? [['main', was], ['branch', now]] : [['', now]];
    // per unit: the drawn extent about its anchor, over every frame drawn (so main and branch share one cell)
    const ext = now.map((u) => {
      let x0 = 1e9,
        x1 = -1e9,
        up = 0,
        down = 0;
      for (const [, set] of sets) {
        const v = set.find((o) => o.key === u.key);
        if (!v) continue;
        for (const fr of v.frames)
          for (let y = 0; y < fr.h; y++)
            for (let x = 0; x < fr.w; x++)
              if (fr.lit[0][y * fr.w + x] >= 0) {
                x0 = Math.min(x0, x - v.ax);
                x1 = Math.max(x1, x - v.ax);
                up = Math.max(up, v.ay - y);
                down = Math.max(down, y - v.ay);
              }
      }
      return { x0, x1, up, down };
    });
    const up = Math.max(...ext.map((e) => e.up)),
      down = Math.max(...ext.map((e) => e.down));
    const rowH = (up + down + 2) * Z;
    // (a cell wide enough for its label)
    const cw = (e) => Math.max((e.x1 - e.x0 + 1) * Z, 96),
      pad = (e) => Math.floor((cw(e) - (e.x1 - e.x0 + 1) * Z) / 2);
    return [0, 1].map((li) => {
      const c = document.createElement('canvas');
      c.width = LABEL + ext.reduce((n, e) => n + cw(e) + gap, gap);
      c.height = 30 + sets.length * (2 * rowH + 12) + 24;
      const ctx = c.getContext('2d');
      ctx.fillStyle = GROUND;
      ctx.fillRect(0, 0, c.width, c.height);
      const text = (s, x, y, size = 12, col = '#111') => {
        ctx.font = `${size}px monospace`;
        ctx.fillStyle = col;
        ctx.fillText(s, x, y);
      };
      text(`${title}, ${li ? 'night' : 'day'}: idle, S over E, at 4x, the game's grade${was ? '; main above, the branch below' : ''}`, 6, 18, 13);
      sets.forEach(([name, set], si) =>
        [0, 1].forEach((fi) => {
          const y0 = 30 + si * (2 * rowH + 12) + fi * rowH;
          text(`${name} ${fi ? 'E' : 'S'}`, 6, y0 + rowH / 2, 12, '#555');
          let x = LABEL + gap;
          now.forEach((u, i) => {
            const e = ext[i],
              v = set.find((o) => o.key === u.key);
            const fr = v?.frames[fi];
            if (fr)
              for (let y = 0; y < fr.h; y++)
                for (let xx = 0; xx < fr.w; xx++) {
                  const col = fr.lit[li][y * fr.w + xx];
                  if (col < 0) continue;
                  ctx.fillStyle = `#${col.toString(16).padStart(6, '0')}`;
                  ctx.fillRect(x + pad(e) + (xx - v.ax - e.x0) * Z, y0 + (up + (y - v.ay)) * Z, Z, Z);
                }
            if (si === sets.length - 1 && fi === 1) text(`${f} ${u.key}`, x, c.height - 8, 11);
            x += cw(e) + gap;
          });
        }),
      );
      return c.toDataURL('image/png');
    });
  },
  [now, was, f, `${f} roster in colour`],
);
writeFileSync(`${out}/colour-row-4x.png`, Buffer.from(png[0].split(',')[1], 'base64'));
writeFileSync(`${out}/colour-row-4x-night.png`, Buffer.from(png[1].split(',')[1], 'base64'));
console.log(`${out}/colour-row-4x.png`);
console.log(`${out}/colour-row-4x-night.png`);
await b.close();
