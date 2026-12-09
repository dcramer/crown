#!/usr/bin/env node
/**
 * Can a side be told by its colour? Every people's units and buildings, baked for all eight seats at their idle
 * facings, run through the game's own screen grade (the real shader, by day and at full night), and measured at 1×:
 *
 *  - share: the team-coloured part of the sprite's opaque pixels (team = what changes with the seat);
 *  - 3×3:   whether the team colour holds a solid 3×3 patch (in at least a quarter of the facings);
 *  - ΔE:    how far the team colour sits from the sprite's own body ramp once graded (CIELAB ΔE76, the median over
 *           team pixels of the distance to the nearest of the colours making up the body, ink left out);
 *  - hue:   whether the seat's colour on the sprite is the seat's colour everywhere else (the lobby chip, HUD,
 *           minimap: TEAM_CSS), as the CIELAB hue of its team pixels' mean against the chip's, graded by day; and
 *           whether any two seats wear colours too close to tell apart on that sprite (ΔE of the two means).
 *
 * A sprite is flagged when any seat, by day or night, falls under the bar. The bar was tuned by eye on the worst
 * cases (docs/ART-AUDIT.md §20, round 6): a unit's share 10%, a 3×3 patch, a ΔE of 20. A building is many times a
 * unit's size and carries its side as WC2's did, in a banner, so its bar is size, not share: 2%, and one connected
 * patch of 24 px or more at 1× (the Crown's hall, two 3×8 banners, read at a glance; a 1% pennant on a mill did not). Only each people's own roster and
 * build list are judged; the world's creatures and sites are measured and listed.
 *
 *   node tools/audit/teamcheck.mjs --url http://localhost:5281 [--json out.json] [--md out.md] [--f crown,horn]
 *     [--looks]                         every Empire look on its own (each Age's kit, the Trebuchet's poses)
 *     [--cb]                            the colour-blind side colours (Settings) instead of the usual ones
 *     [--gen]                           a people's generated units (pixel/genArt.ts GEN) as play draws them, halved to 1×
 *     [--sheet out.png [--buildings]]   a contact sheet: each sprite's eight seats by day, then at night (units at 3×, buildings at 2×)
 */
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5281');
const only = opt('--f', '');
const BAR = { share: Number(opt('--share', '0.1')), bshare: Number(opt('--bshare', '0.02')), banner: Number(opt('--banner', '24')), dE: Number(opt('--de', '20')), hue: Number(opt('--hue', '30')), apart: Number(opt('--apart', '15')) };

const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 800, height: 600 } });
p.on('pageerror', (err) => console.error('pageerror:', err.message));
await p.routeWebSocket(/./, () => {});
// --cb: the colour-blind side colours (Settings), read by pixel/palette.ts once per page load
if (args.includes('--cb')) await p.addInitScript(() => localStorage.setItem('crown.settings.v1', JSON.stringify({ colourBlind: true })));
await p.goto(`${base}/?play=1&f=crown&e=horn&d=easy&seed=7`);
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });

const out = await p.evaluate(
  async ([only, BAR, wantSheet, looks, gen]) => {
    const threeUrl = performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .find((n) => /deps\/three\.js/.test(n));
    const THREE = await import(threeUrl);
    const S = await import('/src/pixel/sprites.ts');
    const { STATURE } = await import('/src/core/stature.ts');
    const { FRAMES } = await import('/src/pixel/mwUnits.ts');
    const { isTeam } = await import('/src/pixel/Pix.ts');
    const G = await import('/src/pixel/genArt.ts');
    const R = game.renderer;
    const gl = R.renderer;

    const { BUILD_MENU } = await import('/src/core/defs.ts');
    const { BUILDING_STAGES } = await import('/src/pixel/mwBuildings.ts');
    // each people's own: the nine kinds every people fields, its champions, and what its workers raise (a wall
    // is a wall: WC2's carried no side either); the world's (mines, villages, lairs, sheep, trolls) are reported, not judged
    const CORE = ['worker', 'melee', 'ranged', 'cavalry', 'siege', 'caster', 'air', 'sapper', 'scout'];
    const OWN_U = { crown: ['lionknight', 'longbow'], horn: ['oldtusk', 'borrowed', 'camp', 'hogvester'], wild: ['warden', 'priestess'], well: ['councillor'], rime: ['wearer', 'hand', 'hild'], coin: ['lairbreaker', 'captain', 'ribald', 'camp'] };
    const ownU = (f, k) => CORE.includes(k) || OWN_U[f]?.includes(k);
    const ownB = (f, k) => k !== 'wall' && k !== 'wonder' && (['keep', 'castle'].includes(k) ? BUILD_MENU[f].basic.includes('hall') || BUILD_MENU[f].advanced.includes('hall') : BUILD_MENU[f].basic.includes(k) || BUILD_MENU[f].advanced.includes(k));
    const peoples = (only ? only.split(',') : ['crown', 'horn', 'wild', 'well', 'rime', 'coin']).filter((f) => STATURE[f]);

    // ---- the real grade, on an atlas of sprite pixels ----
    // a unit's body is written as the unit batch leaves it in the frame (alpha 0), its tagged team paint as
    // ≈12/255 (pixel/unitBatch.ts), a building's pixels opaque (it is drawn as land)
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
      // off the map, where no lamp burns
      u.uView.value.set(-9000, -9000, 1, 1);
      u.uPx.value = 1;
      const prev = gl.getRenderTarget();
      gl.setRenderTarget(rt);
      gl.render(R.blitScene, R.blitCam);
      const out = new Uint8Array(W * H * 4);
      gl.readRenderTargetPixels(rt, 0, 0, W, H, out);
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
      return out;
    }

    const lab = (r, g, b) => {
      const f = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      const R_ = f(r),
        G = f(g),
        B = f(b);
      const x = (R_ * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047,
        y = R_ * 0.2126 + G * 0.7152 + B * 0.0722,
        z = (R_ * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
      const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
      return [116 * h(y) - 16, 500 * (h(x) - h(y)), 200 * (h(y) - h(z))];
    };

    // one sprite at one seat: its facings' pixels, which are team (differ from another seat's), which are tagged
    function rgbaOf(pix, team) {
      const o = new Uint8ClampedArray(pix.w * pix.h * 4);
      pix.writeRGBA(o, pix.w, 0, 0, team);
      return o;
    }
    function sample(kind, f, k, seat, look = '') {
      const other = seat === 0 ? 1 : 0;
      const out = [];
      // --gen: a generated look's sheet (our grid, the 2× art halved, as play reads it); team is what seat 0 and 1 differ in
      if (kind === 'unit' && gen && G.genUnit(f, k, look)) {
        const sh = (t) => S.unitSheet(f, k, t, look);
        const e = sh(seat),
          px = (s, r, c) => s.canvas.getContext('2d').getImageData(c * s.fw, r * s.fh, s.fw, s.fh).data;
        let col = 0;
        for (const s of e.spec.frames ?? FRAMES) {
          if (s.action === 'idle') break;
          col += s.n;
        }
        for (let r = 0; r < e.rows; r++) {
          const a = px(e, r, col),
            c = px(sh(other), r, col),
            d0 = px(sh(0), r, col),
            d1 = px(sh(1), r, col);
          const tag = new Uint8Array(e.fw * e.fh);
          for (let j = 0; j < tag.length; j++) if (a[j * 4 + 3] && (d0[j * 4] !== d1[j * 4] || d0[j * 4 + 1] !== d1[j * 4 + 1] || d0[j * 4 + 2] !== d1[j * 4 + 2])) tag[j] = 1;
          out.push({ w: e.fw, h: e.fh, a: new Uint8ClampedArray(a), c: new Uint8ClampedArray(c), tag });
        }
      } else if (kind === 'unit') {
        const e = S.unitFrames(f, k, seat, look),
          o = S.unitFrames(f, k, other, look),
          t0 = S.unitFrames(f, k, 0, look),
          t1 = S.unitFrames(f, k, 1, look);
        let col = 0;
        for (const s of e.spec.frames ?? FRAMES) {
          if (s.action === 'idle') break;
          col += s.n;
        }
        e.frames.forEach((row, r) => {
          const px = row[col],
            a = rgbaOf(px, seat),
            c = rgbaOf(o.frames[r][col], other);
          const tag = new Uint8Array(px.w * px.h);
          const p0 = t0.frames[r]?.[col],
            p1 = t1.frames[r]?.[col];
          for (let j = 0; j < tag.length; j++) if (px.px[j] && (isTeam(px.px[j] & 0xffffff) || (p0 && p1 && p0.px[j] !== p1.px[j]))) tag[j] = 1;
          out.push({ w: px.w, h: px.h, a, c, tag });
        });
      } else {
        // the standing building (a Company camp's last frames are its packing: hero/strike.ts)
        const fr = S.buildingFrames(f, k, seat),
          bi = BUILDING_STAGES(k, f).indexOf('built'),
          n = bi >= 0 ? bi : fr.length - 1,
          px = fr[n];
        const ot = S.buildingFrames(f, k, other),
          p0 = S.buildingFrames(f, k, 0)[n],
          p1 = S.buildingFrames(f, k, 1)[n];
        const tag = new Uint8Array(px.w * px.h);
        for (let j = 0; j < tag.length; j++) if (px.px[j] && (isTeam(px.px[j] & 0xffffff) || p0.px[j] !== p1.px[j])) tag[j] = 1;
        out.push({ w: px.w, h: px.h, a: rgbaOf(px, seat), c: rgbaOf(ot[n], other), tag });
      }
      return out;
    }

    const { TEAM_CSS } = await import('/src/pixel/palette.ts');
    const CHIP = TEAM_CSS.slice(0, 8).map((css) => {
      const n = parseInt(css.slice(1), 16);
      return lab((n >> 16) & 255, (n >> 8) & 255, n & 255);
    });
    // a chip's chroma: a near-grey side (the colour-blind black) has no hue to hold
    const CHIP_C = CHIP.map((L) => Math.hypot(L[1], L[2]));
    const results = [];
    const sheetRows = [];
    for (const f of peoples) {
      const jobs = [];
      // --looks: every look the Empire's units wear in play (its Age kits, the Trebuchet's poses), each judged on its own
      const LOOKS = looks && f === 'crown' ? (await import('/src/pixel/empireUnits.ts')).EMPIRE_LOOKS : {};
      for (const k of Object.keys(STATURE[f].units))
        for (const { look } of LOOKS[k] ?? [{ look: '' }]) jobs.push(['unit', k, !ownU(f, k), String(look)]);
      for (const k of Object.keys(STATURE[f].buildings)) jobs.push(['building', k, !ownB(f, k)]);
      for (const [kind, k0, world, look = ''] of jobs) {
        const k = look ? `${k0}:${look}` : k0;
        const seats = [];
        let ok = true;
        for (let seat = 0; seat < 8; seat++) {
          let fr;
          try {
            fr = sample(kind, f, k0, seat, look);
          } catch {
            ok = false;
            break;
          }
          seats.push(fr);
        }
        if (!ok) continue;
        // the atlas: every facing of every seat side by side
        const W = seats.flat().reduce((s, x) => s + x.w + 1, 0),
          H = Math.max(...seats.flat().map((x) => x.h));
        const data = new Uint8Array(W * H * 4);
        let x0 = 0;
        const place = [];
        for (const fr of seats)
          for (const x of fr) {
            for (let y = 0; y < x.h; y++)
              for (let i = 0; i < x.w; i++) {
                const s = (y * x.w + i) * 4,
                  d = ((H - 1 - y) * W + x0 + i) * 4;
                data[d] = x.a[s];
                data[d + 1] = x.a[s + 1];
                data[d + 2] = x.a[s + 2];
                data[d + 3] = x.tag[y * x.w + i] ? 12 : kind === 'building' ? 255 : 0;
              }
            place.push(x0);
            x0 += x.w + 1;
          }
        const graded = [grade(data, W, H, 0), grade(data, W, H, 1)];
        // the contact sheet keeps each seat's first facing, graded
        if (kind === (wantSheet === 'buildings' ? 'building' : 'unit') && !world) {
          let at = 0;
          const cells = seats.map((fr) => {
            const x = fr[0],
              c = { w: x.w, h: x.h, a: x.a, X: place[at], g: graded };
            at += fr.length;
            return c;
          });
          sheetRows.push({ f, k, W, H, cells });
        }
        const per = [];
        let pi = 0;
        for (let seat = 0; seat < 8; seat++) {
          const fr = seats[seat];
          const res = {};
          ['day', 'night'].forEach((light, li) => {
            const G = graded[li];
            let N = 0,
              T = 0,
              sq = 0,
              big = 0;
            const tl = [],
              bl = [];
            fr.forEach((x, fi) => {
              const X = place[pi + fi];
              const team = new Uint8Array(x.w * x.h);
              for (let j = 0; j < team.length; j++) {
                if (!x.a[j * 4 + 3]) continue;
                N++;
                const diff = Math.abs(x.a[j * 4] - x.c[j * 4]) + Math.abs(x.a[j * 4 + 1] - x.c[j * 4 + 1]) + Math.abs(x.a[j * 4 + 2] - x.c[j * 4 + 2]);
                const y = (j / x.w) | 0,
                  i = j % x.w;
                const d = ((H - 1 - y) * W + X + i) * 4;
                const L = lab(G[d], G[d + 1], G[d + 2]);
                if (diff > 24) {
                  team[j] = 1;
                  T++;
                  tl.push(L);
                } else if (L[0] > 14) bl.push(L);
              }
              // a solid 3×3 of team colour anywhere in this facing
              let has = false;
              for (let y = 0; y + 2 < x.h && !has; y++)
                for (let i = 0; i + 2 < x.w && !has; i++) {
                  let all = true;
                  for (let v = 0; v < 3 && all; v++) for (let u = 0; u < 3 && all; u++) if (!team[(y + v) * x.w + i + u]) all = false;
                  has = all;
                }
              if (has) sq++;
              // the largest connected patch
              const seen = new Uint8Array(team.length);
              for (let j = 0; j < team.length; j++) {
                if (!team[j] || seen[j]) continue;
                let n = 0;
                const st = [j];
                seen[j] = 1;
                while (st.length) {
                  const q = st.pop();
                  n++;
                  const qx = q % x.w;
                  for (const nb of [q - 1, q + 1, q - x.w, q + x.w]) {
                    if (nb < 0 || nb >= team.length || seen[nb] || !team[nb]) continue;
                    if ((nb === q - 1 && qx === 0) || (nb === q + 1 && qx === x.w - 1)) continue;
                    seen[nb] = 1;
                    st.push(nb);
                  }
                }
                big = Math.max(big, n);
              }
            });
            // ΔE: each team pixel to the nearest of the body's own ramp, the median. The ramp is the colours that
            // make up the body (each at least 3% of its pixels, binned 5 apart): against any stray pixel, one
            // yellowish rivet sank a lemon seat that read plainly by eye
            const bins = new Map();
            for (const L of bl) {
              const key = L.map((v) => Math.round(v / 5)).join();
              const e = bins.get(key);
              if (e) e.n++;
              else bins.set(key, { L, n: 1 });
            }
            const body = [...bins.values()].filter((e) => e.n >= bl.length * 0.03).map((e) => e.L);
            const dE = tl
              .map((t) => {
                let m = 1e9;
                for (const L of body) m = Math.min(m, Math.hypot(t[0] - L[0], t[1] - L[1], t[2] - L[2]));
                return m;
              })
              .sort((a, b) => a - b);
            // the team pixels' mean, the median-lightness half (the colour a glance takes, not its ink or glint)
            const mid = tl.slice().sort((a, b) => a[0] - b[0]).slice(tl.length >> 2, tl.length - (tl.length >> 2));
            const mean = mid.length ? [0, 1, 2].map((c) => mid.reduce((s, L) => s + L[c], 0) / mid.length) : null;
            res[light] = { share: N ? T / N : 0, sq, facings: fr.length, big, dE: dE.length ? dE[dE.length >> 1] : 0, mean };
          });
          pi += fr.length;
          per.push(res);
        }
        // the worst seat by each measure, day and night
        const worst = {};
        for (const light of ['day', 'night'])
          worst[light] = {
            share: Math.min(...per.map((r) => r[light].share)),
            sq: Math.min(...per.map((r) => r[light].sq / r[light].facings)),
            big: Math.min(...per.map((r) => r[light].big)),
            dE: Math.min(...per.map((r) => r[light].dE)),
            dEseat: per.map((r) => r[light].dE).indexOf(Math.min(...per.map((r) => r[light].dE))),
          };
        // the seats' colours on this sprite: each against its chip, and the closest two against each other
        const hueOff = (L, ref) => {
          if (!L) return null;
          const h = (v) => (Math.atan2(v[2], v[1]) * 180) / Math.PI;
          return Math.round(((h(L) - h(ref) + 540) % 360) - 180);
        };
        const hues = per.map((r, seat) => (seat < 8 ? hueOff(r.day.mean, CHIP[seat]) : null));
        let near = { dE: 1e9, a: -1, b: -1 };
        for (const light of ['day', 'night'])
          for (let a = 0; a < 8; a++)
            for (let b2 = a + 1; b2 < 8; b2++) {
              const A = per[a][light].mean,
                B = per[b2][light].mean;
              if (!A || !B) continue;
              const d = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
              if (d < near.dE) near = { dE: d, a, b: b2, light };
            }
        worst.hues = hues;
        worst.near = near;
        const why = [];
        if (!world)
          for (const light of ['day', 'night']) {
            const w = worst[light];
            if (light === 'day' && w.share < (kind === 'unit' ? BAR.share : BAR.bshare)) why.push(`share ${(w.share * 100).toFixed(0)}%`);
            if (light === 'day' && w.sq < 0.25) why.push('no 3×3');
            if (light === 'day' && kind === 'building' && w.big < BAR.banner) why.push(`banner ${w.big} px`);
            if (w.dE < BAR.dE) why.push(`${light} ΔE ${w.dE.toFixed(0)} (seat ${w.dEseat})`);
          }
        if (!world) {
          const off = hues.map((h, seat) => [h, seat]).filter(([h, seat]) => h !== null && Math.abs(h) > BAR.hue && CHIP_C[seat] > 20);
          if (off.length) why.push(`hue off its chip: ${off.map(([h, seat]) => `seat ${seat} ${h > 0 ? '+' : ''}${h}°`).join(', ')}`);
          if (near.dE < BAR.apart) why.push(`seats ${near.a} and ${near.b} alike (${near.light} ΔE ${near.dE.toFixed(0)})`);
        }
        results.push({ f, kind, k, world, worst, per, flag: why });
      }
    }
    // a contact sheet: a row per unit, the eight seats across, by day on sward then at night on moonlit ground, at 3×
    let sheet = null;
    if (wantSheet) {
      const Z = wantSheet === 'buildings' ? 2 : 3,
        cw = Math.max(...sheetRows.flatMap((r) => r.cells.map((c) => c.w))) * Z + 4,
        ch = Math.max(...sheetRows.map((r) => r.H)) * Z + 4;
      const cv = document.createElement('canvas');
      cv.width = cw * 16 + 160;
      cv.height = ch * sheetRows.length;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#0c0a08';
      ctx.fillRect(0, 0, cv.width, cv.height);
      const id = ctx.getImageData(0, 0, cv.width, cv.height);
      const BG = [
        [70, 92, 72],
        [34, 40, 62],
      ];
      sheetRows.forEach((r, ri) =>
        [0, 1].forEach((li) =>
          r.cells.forEach((c, si) => {
            const ox = 160 + (li * 8 + si) * cw,
              oy = ri * ch;
            for (let y = 0; y < ch - 2; y++)
              for (let x = 0; x < cw - 2; x++) {
                const o = ((oy + y) * cv.width + ox + x) * 4;
                id.data[o] = BG[li][0];
                id.data[o + 1] = BG[li][1];
                id.data[o + 2] = BG[li][2];
                id.data[o + 3] = 255;
              }
            for (let y = 0; y < c.h; y++)
              for (let x = 0; x < c.w; x++) {
                if (!c.a[(y * c.w + x) * 4 + 3]) continue;
                const d = ((r.H - 1 - y) * r.W + c.X + x) * 4,
                  G = c.g[li];
                for (let v = 0; v < Z; v++)
                  for (let u = 0; u < Z; u++) {
                    const o = ((oy + 2 + y * Z + v) * cv.width + ox + 2 + x * Z + u) * 4;
                    id.data[o] = G[d];
                    id.data[o + 1] = G[d + 1];
                    id.data[o + 2] = G[d + 2];
                  }
              }
          }),
        ),
      );
      ctx.putImageData(id, 0, 0);
      ctx.font = '12px sans-serif';
      ctx.fillStyle = '#d6be82';
      sheetRows.forEach((r, ri) => ctx.fillText(`${r.f} ${r.k}`, 6, ri * ch + 16));
      sheet = cv.toDataURL();
    }
    return { results, sheet };
  },
  [only, BAR, opt('--sheet', null) ? (args.includes('--buildings') ? 'buildings' : 'units') : null, args.includes('--looks'), args.includes('--gen')],
);
if (out.sheet) writeFileSync(opt('--sheet'), Buffer.from(out.sheet.split(',')[1], 'base64'));
const rows = out.results;
await b.close();

// Named exemptions from the share and 3×3 bars, each with the decision that granted it (reported, not flagged)
const EXEMPT = {
  // the Villein: his mattock and sack cover his cross, and his straw hat's band is his floor
  'crown unit worker': 'DISTINCTNESS.md 9b492e33',
  // the Archers and the Longbowman: the head band is the Villein's alone, so the cross is their only dye, its arms
  // under the bow arm and the quiver (the 4c ruling, the outline pass), down to a floor of 6.5%
  'crown unit ranged': ['DISTINCTNESS.md 4c, bowmen', 0.065],
  'crown unit longbow': ['DISTINCTNESS.md 4c, bowmen', 0.065],
  // the Council: the side is one square plate under the slot, no wider than half the block's face or 1.5× its height,
  // with stone round it; a plate of that shape can't reach 10% without becoming a panel, so its floor is 8%
  // (DISTINCTNESS.md "At night", 8deb8351)
  ...Object.fromEntries(
    ['worker', 'melee', 'ranged', 'cavalry', 'siege', 'caster', 'councillor', 'golem', 'colossus', 'sapper'].map((k) => [`well unit ${k}`, ['DISTINCTNESS.md 8deb8351, the Council plate', 0.08]]),
  ),
};
for (const r of rows) {
  const ex = EXEMPT[`${r.f} ${r.kind} ${r.k.replace(/:.*/, '')}`];
  if (!ex) continue;
  const [why, floor = 0] = [ex].flat();
  const kept = r.flag.filter((w) => !(w.startsWith('share') && r.worst.day.share >= floor) && w !== 'no 3×3');
  if (kept.length < r.flag.length) r.flag = kept.length ? kept : [];
  r.exempt = `exempt from share and 3×3 (${why})`;
}
const own = rows.filter((r) => !r.world);
const flagged = own.filter((r) => r.flag.length);
const line = (r) =>
  `| ${r.f} | ${r.kind} | ${r.k} | ${(r.worst.day.share * 100).toFixed(0)}% | ${r.worst.day.big} | ${(r.worst.day.sq * 100).toFixed(0)}% | ${r.worst.day.dE.toFixed(0)} | ${r.worst.night.dE.toFixed(0)} | ${r.flag.join(', ') || r.exempt || 'ok'} |`;
const md = [
  `Bar: a unit's team colour ≥ ${BAR.share * 100}% of its opaque pixels (a building's ≥ ${BAR.bshare * 100}%, with one connected patch of ≥ ${BAR.banner} px), a solid 3×3 in at least a quarter of the facings, ΔE ≥ ${BAR.dE} by day and at night; each the worst of the eight seats.`,
  '',
  `${own.length} sprites checked, ${flagged.length} flagged.`,
  '',
  '| people | kind | key | share | largest patch | facings with 3×3 | ΔE day | ΔE night | verdict |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ...own.map(line),
].join('\n');
if (opt('--md', null)) writeFileSync(opt('--md'), md + '\n');
if (opt('--json', null)) writeFileSync(opt('--json'), JSON.stringify(rows, null, 1));
console.log(`${own.length} sprites checked, ${flagged.length} flagged`);
// each seat across every sprite: how far its colour sits from its chip (median and the worst), day
for (let seat = 0; seat < 8; seat++) {
  const hs = own.map((r) => [r.worst.hues[seat], r]).filter(([h]) => h !== null);
  const sorted = hs.map(([h]) => h).sort((a, b) => a - b);
  const w = hs.reduce((m, x) => (Math.abs(x[0]) > Math.abs(m[0]) ? x : m), [0, null]);
  console.log(`  seat ${seat}: hue from its chip, median ${sorted[sorted.length >> 1]}°, worst ${w[0]}°${w[1] ? ` (${w[1].f} ${w[1].kind} ${w[1].k})` : ''}`);
}
for (const r of flagged) console.log(`  ${r.f} ${r.kind} ${r.k}: ${r.flag.join(', ')}`);
for (const r of own.filter((r) => r.exempt && !r.flag.length)) console.log(`  ${r.f} ${r.kind} ${r.k}: ${r.exempt}`);
