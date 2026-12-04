#!/usr/bin/env node
/**
 * How light is each people's army, and does it stand off the ground? Every people's whole roster (artcheck `ROSTER`,
 * the core kinds doubled or tripled as roster-fight stages it) drawn up on the same spot of the same map, under the
 * same camera and at the same hour, in seat 0 (blue) and then seat 1 (red), on the real GPU with the HUD hidden, at
 * 3× and 1×, and measured from the screen:
 *
 *  - the units' pixels only: each shot is taken twice, the army's bodies drawn and not (a filter on the view's
 *    unit batch; team bases hidden in both), and the pixels that differ are the bodies, given to the unit in front;
 *  - L* (CIELAB, D65): the median and the 10th / 90th percentiles over all the army's pixels; lit = the mean of the
 *    top half of each unit's values, averaged over the units; ink = the share of pixels under L* 12;
 *  - figure/ground: per unit, the mean ΔE76 between its pixels and the mean of the bare ground in a ring three art
 *    pixels wide around it (from the shot without bodies); and its lit L* against that ground's;
 *  - team share: of the sprite cells each unit shows, the opaque pixels that change with the seat, of all and of
 *    the lit ones (L* ≥ 30), as teamcheck and crowd.mjs count it (ungraded).
 *
 * Every army faces east and stands as roster-fight draws up one side; Shademeld and the woods' cover are held off (a
 * fighting Elm is seen).
 *
 * Writes army-value.json, army-value.md (the tables, a people flagged where it lies more than one spread from the
 * other five on lit L* or ΔE) and strip-<map>-<day|night>-<1x|3x>.png: the six armies side by side, crops of one size
 * from one spot, blue above red (the 1× strip also enlarged 3×, nearest).
 *
 *   node tools/audit/army-value.mjs out/ --url http://localhost:5471 [--maps vale,winter] [--times day,night] [--f crown,wild]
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
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5471');
const maps = opt('--maps', 'vale,winter').split(',');
const times = opt('--times', 'day,night').split(',');
const peoples = opt('--f', 'crown,horn,wild,well,coin,rime').split(',');
const out = args[0] ?? 'audit/army-value';
mkdirSync(out, { recursive: true });
const SCALES = [3, 1];

const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

// ---- the measure, in a blank page of its own (canvas decodes the PNGs) ----
const ana = await b.newPage();
await ana.evaluate(() => {
  const LIN = new Float64Array(256).map((_, c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const lab = (d, i) => {
    const r = LIN[d[i]],
      g = LIN[d[i + 1]],
      bl = LIN[d[i + 2]];
    const x = (0.4124 * r + 0.3576 * g + 0.1805 * bl) / 0.95047,
      y = 0.2126 * r + 0.7152 * g + 0.0722 * bl,
      z = (0.0193 * r + 0.1192 * g + 0.9505 * bl) / 1.08883;
    const fy = f(y);
    return [116 * fy - 16, 500 * (f(x) - fy), 200 * (fy - f(z))];
  };
  const imgs = new Map();
  window.load = async (id, b64) => {
    const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
    const c = new OffscreenCanvas(bm.width, bm.height),
      x = c.getContext('2d');
    x.drawImage(bm, 0, 0);
    imgs.set(id, x.getImageData(0, 0, bm.width, bm.height));
  };
  window.drop = (ids) => ids.forEach((id) => imgs.delete(id));
  const q = (a, p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
  /** Which pixels are bodies, and whose (the unit in front where boxes overlap). */
  window.mask = (aId, bId, units) => {
    const A = imgs.get(aId),
      B = imgs.get(bId),
      W = A.width,
      H = A.height;
    const who = new Int16Array(W * H).fill(-1);
    const order = units.map((u, i) => i).sort((i, j) => units[j].fy - units[i].fy);
    for (const i of order) {
      const u = units[i];
      for (let y = Math.max(0, u.y0); y < Math.min(H, u.y1); y++)
        for (let x = Math.max(0, u.x0); x < Math.min(W, u.x1); x++) {
          const p = y * W + x;
          if (who[p] >= 0) continue;
          const o = p * 4;
          if (Math.max(Math.abs(A.data[o] - B.data[o]), Math.abs(A.data[o + 1] - B.data[o + 1]), Math.abs(A.data[o + 2] - B.data[o + 2])) > 6) who[p] = i;
        }
    }
    return who;
  };
  /** The army's numbers from its shot (A), the bare ground (B) and the per-pixel owner. */
  window.measure = (aId, bId, units, k) => {
    const A = imgs.get(aId),
      B = imgs.get(bId),
      W = A.width,
      H = A.height;
    const who = window.mask(aId, bId, units);
    // the ground two shots apart, where no body is: how much of a frame changes on its own (water, grass)
    const all = [],
      per = units.map(() => []);
    for (let p = 0; p < W * H; p++) if (who[p] >= 0) per[who[p]].push(p);
    const r = 3 * k;
    const res = { units: [] };
    for (let i = 0; i < units.length; i++) {
      const px = per[i];
      if (px.length < 4 * k * k) continue;
      const L = px.map((p) => lab(A.data, p * 4));
      const Ls = L.map((l) => l[0]).sort((a, b) => a - b);
      for (const l of Ls) all.push(l);
      const med = q(Ls, 0.5);
      const top = Ls.slice(Math.floor(Ls.length / 2));
      const lit = top.reduce((a, b) => a + b, 0) / top.length;
      // the ring: bare ground within r of this unit's pixels (Chebyshev), no one's body
      let x0 = 1e9,
        y0 = 1e9,
        x1 = -1,
        y1 = -1;
      for (const p of px) {
        const x = p % W,
          y = (p / W) | 0;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
      x0 = Math.max(0, x0 - r);
      y0 = Math.max(0, y0 - r);
      x1 = Math.min(W - 1, x1 + r);
      y1 = Math.min(H - 1, y1 + r);
      const bw = x1 - x0 + 1,
        bh = y1 - y0 + 1;
      const m = new Uint8Array(bw * bh);
      for (const p of px) m[(((p / W) | 0) - y0) * bw + (p % W) - x0] = 1;
      const h = new Uint8Array(bw * bh);
      for (let y = 0; y < bh; y++) {
        let last = -1e9;
        for (let x = 0; x < bw; x++) {
          if (m[y * bw + x]) last = x;
          if (x - last <= r) h[y * bw + x] = 1;
        }
        last = 1e9;
        for (let x = bw - 1; x >= 0; x--) {
          if (m[y * bw + x]) last = x;
          if (last - x <= r) h[y * bw + x] = 1;
        }
      }
      const dil = new Uint8Array(bw * bh);
      for (let x = 0; x < bw; x++) {
        let last = -1e9;
        for (let y = 0; y < bh; y++) {
          if (h[y * bw + x]) last = y;
          if (y - last <= r) dil[y * bw + x] = 1;
        }
        last = 1e9;
        for (let y = bh - 1; y >= 0; y--) {
          if (h[y * bw + x]) last = y;
          if (last - y <= r) dil[y * bw + x] = 1;
        }
      }
      let n = 0,
        gL = 0,
        ga = 0,
        gb = 0;
      for (let y = 0; y < bh; y++)
        for (let x = 0; x < bw; x++) {
          if (!dil[y * bw + x]) continue;
          const p = (y + y0) * W + x + x0;
          if (who[p] >= 0) continue;
          const c = lab(B.data, p * 4);
          gL += c[0];
          ga += c[1];
          gb += c[2];
          n++;
        }
      if (!n) continue;
      gL /= n;
      ga /= n;
      gb /= n;
      let de = 0;
      for (const c of L) de += Math.hypot(c[0] - gL, c[1] - ga, c[2] - gb);
      de /= L.length;
      const u = { key: units[i].key, n: px.length, med, lit, ground: gL, dE: de };
      res.units.push(u);
    }
    all.sort((a, b) => a - b);
    const U = res.units,
      avg = (f) => U.reduce((a, u) => a + f(u), 0) / U.length;
    const px = all.length;
    Object.assign(res, {
      px,
      med: q(all, 0.5),
      p10: q(all, 0.1),
      p90: q(all, 0.9),
      ink: all.filter((l) => l < 12).length / px,
      lit: avg((u) => u.lit),
      ground: avg((u) => u.ground),
      dE: avg((u) => u.dE),
      litVsGround: avg((u) => u.lit - u.ground),
    });
    // the foot line alone (melee, ranged, caster): most of an army in a fight, and where r11 saw the Elms sink
    const inf = U.filter((u) => ['melee', 'ranged', 'caster'].includes(u.key));
    if (inf.length) {
      const a = (f) => inf.reduce((s, u) => s + f(u), 0) / inf.length;
      res.inf = { med: a((u) => u.med), lit: a((u) => u.lit), dE: a((u) => u.dE) };
    }
    return res;
  };
  /** Crops of one size laid side by side (rows of cells), labelled, as a PNG. */
  window.strip = async (rows, rect, labels, title, enlarge) => {
    const cw = rect.w * enlarge,
      ch = rect.h * enlarge,
      pad = 6,
      head = 22,
      top = 26;
    const cols = rows[0].length;
    const c = new OffscreenCanvas(pad + cols * (cw + pad), top + rows.length * (ch + head + pad)),
      x = c.getContext('2d');
    x.fillStyle = '#16130f';
    x.fillRect(0, 0, c.width, c.height);
    x.imageSmoothingEnabled = false;
    x.font = '14px monospace';
    x.fillStyle = '#e8dcc0';
    x.fillText(title, pad, 17);
    rows.forEach((row, ri) =>
      row.forEach((id, ci) => {
        const I = imgs.get(id);
        const cv = new OffscreenCanvas(I.width, I.height);
        cv.getContext('2d').putImageData(I, 0, 0);
        const ox = pad + ci * (cw + pad),
          oy = top + ri * (ch + head + pad);
        x.fillStyle = '#e8dcc0';
        x.fillText(labels[ri][ci], ox, oy + 15);
        x.drawImage(cv, rect.x, rect.y, rect.w, rect.h, ox, oy + head, cw, ch);
      }),
    );
    const blob = await c.convertToBlob({ type: 'image/png' });
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(s);
  };
});

const results = [];
for (const map of maps)
  for (const time of times) {
    const night = time === 'night';
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    p.on('pageerror', (err) => console.error('pageerror:', err.message));
    await p.routeWebSocket(/./, () => {});
    await p.goto(`${base}/?play=1&f=crown&e=horn&d=easy&seed=7&map=${map}`);
    await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
    await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
    // one spot for every army: open ground near the first hall, as roster-fight picks it
    await p.evaluate(
      ([night]) => {
        const g = game;
        g.revealMap(true);
        if (night) {
          g.time = 360 + 45 + 60;
          g.weather.tick(0);
        }
        const hall = g.players[g.localTeam].buildings[0];
        const FW = 30,
          FH = 14;
        let best = null;
        for (let tz = hall.tz - 50; tz < hall.tz + 50; tz += 2)
          for (let tx = hall.tx - 50; tx < hall.tx + 50; tx += 2) {
            let bad = 0;
            for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
            const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.05;
            if (!best || sc < best.sc) best = { tx, tz, sc };
          }
        window.__spot = best;
        // one camera for every army (from the spot, not the army: a pixel's shift and the seats no longer line up)
        window.__mid = { x: (best.tx + 17) * 2 + 1, z: (best.tz + 6) * 2 };
        window.__foe = g.teams().find((t) => t !== 0 && !g.allied(0, t)) ?? 1;
        // the view's unit batch drawn through a filter: the army's bodies on or off, the team bases off
        const sp = g.view.sprites,
          build = sp.build.bind(sp);
        window.__hideArmy = false;
        window.__noBases = false;
        window.__army = new Set();
        sp.build = (cam) => {
          const all = sp.list;
          if (__hideArmy) sp.list = all.filter((s) => !__army.has(s.root));
          build(cam);
          sp.list = all;
          if (__noBases) for (const bb of sp.bases.values()) bb.mesh.visible = false;
        };
      },
      [night],
    );
    const shots = {}; // `${f}/${seat}/${k}` -> { units, noise }
    const teams = {}; // `${f}/${seat}` -> { team, teamLit }
    for (const f of peoples)
      for (const seat of ['blue', 'red']) {
        const errs = await p.evaluate(
          async ([f, seat]) => {
            const { ROSTER } = await import('/src/pixel/artcheck.ts');
            const g = game,
              s = __spot;
            const W = (t) => t * 2 + 1;
            const team = seat === 'blue' ? 0 : __foe;
            const COUNT = { melee: 3, ranged: 3, cavalry: 2, caster: 2, sapper: 2 };
            const RANK = { melee: 0, cavalry: 0, sapper: 1, worker: 1, scout: 1, ranged: 2, caster: 3, air: 3, siege: 4 };
            const keys = ROSTER[f].flatMap((k) => Array(COUNT[k] ?? 1).fill(k));
            keys.sort((a, b) => (RANK[a] ?? 2) - (RANK[b] ?? 2));
            const x0 = s.tx + 18,
              errs = [];
            // (both seats face east: one camera, one pose)
            window.__units = [];
            keys.forEach((k, i) => {
              try {
                __units.push(g.spawnUnit(k, team, f, W(x0 - Math.floor(i / 6) * 1.5), W(s.tz + 2 + (i % 6) * 1.6 + (Math.floor(i / 6) % 2) * 0.8), Math.PI / 2));
              } catch (err) {
                errs.push(`${k}: ${err.message}`);
              }
            });
            g.setPaused(false);
            g.simulate(0.3);
            g.setPaused(true);
            // no Shademeld and no hiding in the wood: a hidden Elm is left out for the foe and rimmed for its owner, and
            // a fighting army is seen in the open (both held while paused: the clock doesn't run)
            for (const u of __units) {
              u.stillAt = g.time;
              u.revealUntil = g.time + 1e3;
            }
            return errs;
          },
          [f, seat],
        );
        if (errs.length) console.error(f, seat, errs.join('; '));
        for (const k of SCALES) {
          const units = await p.evaluate(async (k) => {
            const g = game;
            g.rig.r.setScale(k);
            g.rig.zoom = k;
            g.view.terrain.paintAll();
            g.rig.jumpTo(__mid.x, __mid.z);
            await new Promise((r) => setTimeout(r, 500));
            __army = new Set(__units.map((u) => g.view.look(u)?.model.root).filter(Boolean));
            const r = g.renderer,
              v = g.camera.position.clone();
            const sc = r.scale;
            return __units.map((u) => {
              const sh = g.view.look(u).model.sprite.sheet;
              v.set(u.pos.x, u.pos.y, u.pos.z).project(g.camera);
              const x = Math.round((v.x * 0.5 + 0.5) * r.rtW * sc),
                y = Math.round((-v.y * 0.5 + 0.5) * r.rtH * sc);
              // the frame's box on screen about its anchor, two art pixels to spare
              return { key: u.key, fx: x, fy: y, x0: x - (sh.fw / 2 + 2) * sc, x1: x + (sh.fw / 2 + 2) * sc, y0: y - (sh.ay + 4) * sc, y1: y + (sh.fh - sh.ay + 4) * sc };
            });
          }, k);
          const snap = async (hideArmy, noBases) => {
            await p.evaluate(
              ([h, n]) => {
                __hideArmy = h;
                __noBases = n;
              },
              [hideArmy, noBases],
            );
            await p.waitForTimeout(150);
            return (await p.screenshot()).toString('base64');
          };
          const id = `${f}/${seat}/${k}`;
          const look = await snap(false, false),
            meas = await snap(false, true),
            bare = await snap(true, true),
            bare2 = await snap(true, true);
          await ana.evaluate(async ([id, a, m, bb, b2]) => Promise.all([load(id + '/look', a), load(id + '/meas', m), load(id + '/bare', bb), load(id + '/bare2', b2)]), [id, look, meas, bare, bare2]);
          // the frame's own flicker where nothing changed: any of it inside the army's boxes is counted as body
          const noise = await ana.evaluate(([id, units]) => {
            const who = mask(id + '/bare', id + '/bare2', units);
            let n = 0;
            for (const w of who) if (w >= 0) n++;
            drop([id + '/bare2']);
            return n;
          }, [id, units]);
          shots[id] = { units, noise };
          await p.evaluate(() => {
            __hideArmy = false;
            __noBases = false;
          });
        }
        // (once the view has drawn the army: a unit's sprite and the cell it shows exist only after a frame)
        const ts = await p.evaluate(
          async (f) => {
            const g = game;
            // team share from the sprite cells on screen, as teamcheck and crowd.mjs count it: the opaque pixels that
            // change with the seat (this cell against the same cell drawn for the other seat), of all and of the lit
            const S = await import('/src/pixel/sprites.ts');
            const team = __units[0].team,
              other = team === 0 ? __foe : 0;
            const cell = (sh, col, row) => sh.canvas.getContext('2d').getImageData(col * sh.fw, row * sh.fh, sh.fw, sh.fh).data;
            const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
            const Lof = (d, o) => {
              const y = 0.2126 * lin(d[o]) + 0.7152 * lin(d[o + 1]) + 0.0722 * lin(d[o + 2]);
              return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
            };
            let N = 0,
              T = 0,
              NL = 0,
              TL = 0,
              skipped = 0;
            for (const u of __units) {
              const sp = g.view.look(u)?.model.sprite;
              if (!sp) {
                skipped++;
                continue;
              }
              const a = cell(sp.sheet, sp.col, sp.row),
                o = S.unitSheet(f, u.key, other),
                bb = o.fw === sp.sheet.fw && o.fh === sp.sheet.fh ? cell(o, sp.col, sp.row) : null;
              let n = 0,
                same = 0;
              if (bb) for (let i = 3; i < a.length; i += 4) if (a[i] > 128) n++, (same += bb[i] > 128 ? 1 : 0);
              // (a unit in another look than the plain one: its cells don't line up with the other seat's)
              if (!bb || same < n * 0.97) {
                skipped++;
                continue;
              }
              for (let i = 0; i < a.length; i += 4) {
                if (a[i + 3] <= 128) continue;
                const t = Math.abs(a[i] - bb[i]) + Math.abs(a[i + 1] - bb[i + 1]) + Math.abs(a[i + 2] - bb[i + 2]) > 24,
                  lit = Lof(a, i) >= 30;
                N++;
                if (t) T++;
                if (lit) NL++;
                if (lit && t) TL++;
              }
            }
            return { team: T / N, teamLit: TL / NL, skipped };
          },
          f,
        );
        if (ts.skipped) console.error(f, seat, `${ts.skipped} units left out of the team share (cells don't match the other seat's)`);
        teams[`${f}/${seat}`] = ts;
        await p.evaluate(() => {
          game.setPaused(false);
          for (const u of __units) u.dispose();
          game.simulate(0.05);
        });
      }
    // measure: each seat's shot against the bare ground
    const rows = [];
    for (const f of peoples)
      for (const seat of ['blue', 'red'])
        for (const k of SCALES) {
          const id = `${f}/${seat}/${k}`;
          const m = await ana.evaluate(([id, units, k]) => measure(id + '/meas', id + '/bare', units, k), [id, shots[id].units, k]);
          const { units, ...army } = m;
          const { team, teamLit } = teams[`${f}/${seat}`];
          Object.assign(army, { team, teamLit });
          rows.push({ map, time, f, seat, scale: k, noise: shots[id].noise, ...army, perUnit: units });
          console.log(`${map} ${time} ${k}x ${f} ${seat}: med ${army.med.toFixed(1)} lit ${army.lit.toFixed(1)} ink ${(army.ink * 100).toFixed(1)}% dE ${army.dE.toFixed(1)} team ${(army.team * 100).toFixed(1)}% noise ${shots[id].noise}`);
        }
    results.push(...rows);
    // the strips: one rect around every army's boxes, the same for all six
    for (const k of SCALES) {
      let x0 = 1e9,
        y0 = 1e9,
        x1 = -1e9,
        y1 = -1e9;
      for (const f of peoples)
        for (const seat of ['blue', 'red'])
          for (const u of shots[`${f}/${seat}/${k}`].units) {
            x0 = Math.min(x0, u.x0);
            y0 = Math.min(y0, u.y0);
            x1 = Math.max(x1, u.x1);
            y1 = Math.max(y1, u.y1);
          }
      const m = 4 * k;
      const rect = { x: Math.max(0, x0 - m), y: Math.max(0, y0 - m), w: Math.min(1920, x1 + m) - Math.max(0, x0 - m), h: Math.min(1080, y1 + m) - Math.max(0, y0 - m) };
      const grid = ['blue', 'red'].map((seat) => peoples.map((f) => `${f}/${seat}/${k}/look`));
      const labels = ['blue', 'red'].map((seat) => peoples.map((f) => `${f} ${seat}`));
      for (const en of k === 1 ? [1, 3] : [1]) {
        const png = await ana.evaluate(([g, r, l, t, e]) => strip(g, r, l, t, e), [grid, rect, labels, `${map}, ${time}, ${k}x${en > 1 ? ' (enlarged 3x, nearest)' : ''}`, en]);
        const file = `${out}/strip-${map}-${time}-${k}x${en > 1 ? '-big' : ''}.png`;
        writeFileSync(file, Buffer.from(png, 'base64'));
        console.log(file);
      }
    }
    await ana.evaluate((ids) => drop(ids), Object.keys(shots).flatMap((id) => ['look', 'meas', 'bare'].map((s) => `${id}/${s}`)));
    await p.close();
  }
await b.close();
writeFileSync(`${out}/army-value.json`, JSON.stringify(results, null, 1));

// ---- the tables: a people is flagged where it lies more than one spread (sd) from the other five ----
const fx = (v, n = 1) => v.toFixed(n);
for (const r of results) r.footLit = r.inf?.lit ?? r.lit;
const pc = (v) => `${(v * 100).toFixed(1)}%`;
let md = '';
for (const map of maps)
  for (const time of times)
    for (const k of SCALES)
      for (const seat of ['blue', 'red']) {
        const rs = results.filter((r) => r.map === map && r.time === time && r.scale === k && r.seat === seat);
        const off = (r, key) => {
          const o = rs.filter((x) => x !== r).map((x) => x[key]);
          const m = o.reduce((a, b) => a + b, 0) / o.length,
            sd = Math.sqrt(o.reduce((a, b) => a + (b - m) ** 2, 0) / o.length);
          return (r[key] - m) / (sd || 1);
        };
        md += `\n### ${map}, ${time}, ${k}×, ${seat}\n\n| people | L* p10 | median | p90 | lit | ink (<12) | ground | lit − ground | ΔE fig/ground | foot: median / lit / ΔE | team | team (lit) | flag |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
        for (const r of rs) {
          const z = (key, name) => {
            const v = off(r, key);
            return Math.abs(v) > 1 ? `${name} ${v > 0 ? '+' : ''}${fx(v)}σ` : '';
          };
          const flag = [z('lit', 'lit'), z('dE', 'ΔE'), z('footLit', 'foot lit')].filter(Boolean).join(', ');
          const foot = r.inf ? `${fx(r.inf.med)} / ${fx(r.inf.lit)} / ${fx(r.inf.dE)}` : '';
          md += `| ${r.f} | ${fx(r.p10)} | ${fx(r.med)} | ${fx(r.p90)} | ${fx(r.lit)} | ${pc(r.ink)} | ${fx(r.ground)} | ${fx(r.litVsGround)} | ${fx(r.dE)} | ${foot} | ${pc(r.team)} | ${pc(r.teamLit)} | ${flag} |\n`;
        }
      }
writeFileSync(`${out}/army-value.md`, md);
console.log(`${out}/army-value.md`);
