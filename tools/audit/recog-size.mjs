#!/usr/bin/env node
/**
 * How big is a unit on the screen? Every roster kind of the six peoples (artcheck `ROSTER`) stood on open Vale ground
 * at the game's own zoom (Renderer `scale`: 4 at 1080p, 5 at 1440p and at 4K), HUD hidden, real GPU, and measured
 * from the screen: each shot taken with the bodies drawn and not (a filter on the view's unit batch, team bases off
 * in both), so the pixels that differ are the body alone. Height is feet to the top of the head (or banner, or wing),
 * width the widest drawn column, in screen pixels, standing three-quarter on (as a unit that has never turned stands)
 * and in profile. The main buildings (each people's hall, barracks and tower, the gold mine, the trees) from their
 * built frames, which the oblique camera draws one art pixel to `scale` screen pixels like the units (a check on
 * screen: the local hall and a gold mine shot with and without their bodies).
 *
 * Writes sizes.json (raw, keep it in the out dir), sizes.md (the tables) and plate-<res>.png: one people's roster in a
 * line beside its hall and a gold mine, crops of the real screen at true 1:1, feet on one baseline, with a ruler in
 * shares of the screen's height.
 *
 *   node tools/audit/recog-size.mjs out/ --url http://localhost:5201 [--res 1080,1440,2160] [--f crown,horn] [--plate crown] [--map vale]
 *
 * --lineup crown,horn: plates for redrawing one people (the first) against another, at 1080p and true `--zooms 4,3`:
 * lineup-<z>x-<day|night>.png (the first people's roster in a row at each of its ages, the second's beside it),
 * silhouette-<z>x.png (the same rows and a mixed group of ten filled solid black on the ground) and fight-<z>x.png (the
 * two mixed in a melee). With `--before <url>` every row is shot on that build too, before above and after below.
 *
 * --strip: role-strip-<z>x-<day|night>.png at the first zoom, one of each role in a row (the Empire's at the Castle Age; the
 * Elms' with the Bear and both heroes: `KEYS`), on open ground and then each in a packed fight. A people other than the
 * Empire has one look, so one row a build.
 *
 * side-by-side-<z>x.png, at the first zoom by day: the first and last Ages' ground roster cropped tight, before over
 * after, then a row for each people of `--beside coin,horn`, to read the redraw against the others at a glance.
 *   node tools/audit/recog-size.mjs out/ --url http://localhost:5522 --lineup crown,horn --before http://localhost:5523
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
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5201');
const RES = { 1080: [1920, 1080], 1440: [2560, 1440], 2160: [3840, 2160] };
const resList = opt('--res', '1080,1440,2160').split(',');
const peoples = opt('--f', 'crown,horn,wild,well,coin,rime').split(',');
const platePeople = opt('--plate', 'crown');
const map = opt('--map', 'vale');
// the lineup plates (one people redrawn, against another): see `lineups` below
const lineupOf = opt('--lineup', null)?.split(',');
const beforeUrl = opt('--before', null);
const zooms = opt('--zooms', '4,3').split(',').map(Number);
// the side-by-side plate's other peoples (default the lineup's second)
const beside = opt('--beside', null)?.split(',');
// the role strip plates: the people's roles in one row, on open ground and in a packed fight (see `strip` below)
const roleStrip = args.includes('--strip') ? (args.splice(args.indexOf('--strip'), 1), true) : false;
const out = args[0] ?? 'audit/recog-size';
mkdirSync(out, { recursive: true });

const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

// ---- the measure, in a blank page of its own (canvas decodes the PNGs) ----
const ana = await b.newPage();
await ana.evaluate(() => {
  const imgs = new Map();
  window.load = async (id, b64) => {
    const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
    const c = new OffscreenCanvas(bm.width, bm.height),
      x = c.getContext('2d');
    x.drawImage(bm, 0, 0);
    imgs.set(id, x.getImageData(0, 0, bm.width, bm.height));
  };
  window.drop = (ids) => ids.forEach((id) => imgs.delete(id));
  const differs = (A, B, o) => Math.max(Math.abs(A.data[o] - B.data[o]), Math.abs(A.data[o + 1] - B.data[o + 1]), Math.abs(A.data[o + 2] - B.data[o + 2])) > 6;
  /** The box of the pixels that differ between two shots inside a rect, where two bare shots agree. */
  window.diffBox = (aId, bId, nId, r) => {
    const A = imgs.get(aId),
      B = imgs.get(bId),
      N = imgs.get(nId),
      W = A.width,
      H = A.height;
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1,
      y1 = -1,
      n = 0;
    for (let y = Math.max(0, r.y0); y < Math.min(H, r.y1); y++)
      for (let x = Math.max(0, r.x0); x < Math.min(W, r.x1); x++) {
        const o = (y * W + x) * 4;
        if (!differs(A, B, o) || differs(B, N, o)) continue;
        n++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    return n ? { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, n } : null;
  };
  /** A copy of shot `aId` as `id`, the body pixels inside each rect (as `diffBox` finds them) filled solid black. */
  window.blacken = (aId, bId, nId, rects, id) => {
    const A = imgs.get(aId),
      B = imgs.get(bId),
      N = imgs.get(nId),
      O = new ImageData(new Uint8ClampedArray(A.data), A.width, A.height);
    for (const r of rects)
      for (let y = Math.max(0, r.y0); y < Math.min(A.height, r.y1); y++)
        for (let x = Math.max(0, r.x0); x < Math.min(A.width, r.x1); x++) {
          const o = (y * A.width + x) * 4;
          if (!differs(A, B, o) || differs(B, N, o)) continue;
          // (the batch's soft drop shadow darkens the ground by one factor in every channel: not the body)
          const k = [0, 1, 2].map((c) => (A.data[o + c] + 1) / (B.data[o + c] + 1));
          if (Math.max(...k) < 0.95 && Math.max(...k) - Math.min(...k) < 0.08) continue;
          O.data[o] = O.data[o + 1] = O.data[o + 2] = 0;
        }
    imgs.set(id, O);
  };
  /** Keep only a rect of a shot (a plate holds dozens of crops, not dozens of screens). */
  window.cropTo = (id, r) => {
    const A = imgs.get(id),
      w = r.x1 - r.x0,
      h = r.y1 - r.y0,
      O = new ImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const sx = x + r.x0,
          sy = y + r.y0,
          o = (y * w + x) * 4;
        if (sx < 0 || sy < 0 || sx >= A.width || sy >= A.height) continue;
        const so = (sy * A.width + sx) * 4;
        for (let k = 0; k < 4; k++) O.data[o + k] = A.data[so + k];
      }
    imgs.set(id, O);
  };
  /**
   * A plate of rows: each row's crops side by side at 1:1, feet on the row's baseline, a label over each.
   * rows: [{ label, pieces: [{ id, x0, x1, y0, y1, foot, label }] }] in shot pixels.
   */
  window.rowsPlate = async (rows, title) => {
    const pad = 16,
      head = 20,
      left = 190;
    const geo = rows.map((r) => ({ up: Math.max(...r.pieces.map((p) => p.foot - p.y0)), down: Math.max(...r.pieces.map((p) => p.y1 - p.foot)), w: r.pieces.reduce((s, p) => s + p.x1 - p.x0 + pad, 0) }));
    const W = left + Math.max(...geo.map((g) => g.w)) + pad,
      H = 34 + geo.reduce((s, g) => s + head + g.up + g.down + pad, 0);
    const c = new OffscreenCanvas(W, H),
      x = c.getContext('2d');
    x.fillStyle = '#16130f';
    x.fillRect(0, 0, W, H);
    x.font = '14px monospace';
    x.fillStyle = '#e8dcc0';
    x.fillText(title, pad, 20);
    let y = 34;
    rows.forEach((r, i) => {
      const g = geo[i],
        base = y + head + g.up;
      x.fillStyle = '#e8dcc0';
      x.fillText(r.label, pad, base - g.up / 2);
      let ox = left;
      for (const p of r.pieces) {
        const I = imgs.get(p.id);
        const cv = new OffscreenCanvas(I.width, I.height);
        cv.getContext('2d').putImageData(I, 0, 0);
        const w = p.x1 - p.x0,
          h = p.y1 - p.y0;
        x.drawImage(cv, p.x0, p.y0, w, h, ox, base - (p.foot - p.y0), w, h);
        x.fillStyle = '#b8ac90';
        if (p.label) x.fillText(p.label, ox, y + 14);
        ox += w + pad;
      }
      y += head + g.up + g.down + pad;
    });
    const blob = await c.convertToBlob({ type: 'image/png' });
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(s);
  };
  /**
   * The plate: crops of real shots, feet on one baseline, each with its label, and a ruler of the screen's height.
   * pieces: [{ id, x0, x1, y0, foot, label }] in shot pixels.
   */
  window.plate = async (pieces, screenH, title) => {
    const pad = 16,
      head = 22,
      rule = 70;
    const up = Math.max(...pieces.map((p) => p.foot - p.y0)),
      down = Math.max(...pieces.map((p) => p.y1 - p.foot));
    const W = rule + pieces.reduce((s, p) => s + p.x1 - p.x0 + pad, pad),
      H = 30 + head + up + down + pad;
    const c = new OffscreenCanvas(W, H),
      x = c.getContext('2d');
    x.fillStyle = '#16130f';
    x.fillRect(0, 0, W, H);
    x.font = '14px monospace';
    x.fillStyle = '#e8dcc0';
    x.fillText(title, pad, 18);
    const base = 30 + head + up;
    // the ruler: 1 %, 2 %, 5 % and 10 % of the screen's height, up from the baseline
    x.fillStyle = '#8a7e66';
    x.fillRect(rule - 12, base - Math.min(up, screenH * 0.1), 2, Math.min(up, screenH * 0.1));
    for (const s of [0.01, 0.02, 0.05, 0.1]) {
      const h = Math.round(screenH * s);
      if (h > up) continue;
      x.fillRect(rule - 20, base - h, 10, 2);
      x.fillText(`${s * 100}%`, 4, base - h + 5);
    }
    let ox = rule;
    for (const p of pieces) {
      const I = imgs.get(p.id);
      const cv = new OffscreenCanvas(I.width, I.height);
      cv.getContext('2d').putImageData(I, 0, 0);
      const w = p.x1 - p.x0,
        h = p.y1 - p.y0;
      x.drawImage(cv, p.x0, p.y0, w, h, ox, base - (p.foot - p.y0), w, h);
      x.fillStyle = '#e8dcc0';
      x.fillText(p.label, ox, 30 + 14);
      ox += w + pad;
    }
    const blob = await c.convertToBlob({ type: 'image/png' });
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(s);
  };
});

/** The game page: a skirmish of `f`, the HUD hidden (its overlay canvas too), the map seen, paused. */
async function open(width, height, f, url = base) {
  const p = await b.newPage({ viewport: { width, height } });
  p.on('pageerror', (err) => console.error('pageerror:', err.message));
  await p.routeWebSocket(/./, () => {});
  await p.goto(`${url}/?play=1&f=${f}&e=${f === 'horn' ? 'crown' : 'horn'}&d=easy&seed=7&map=${map}`);
  await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 120000 });
  await p.addStyleTag({ content: 'body *{visibility:hidden !important} #app > canvas:first-child{visibility:visible !important}' });
  await p.evaluate(async () => {
    const g = game;
    g.revealMap(true);
    g.setPaused(true);
    // the art as drawn: no canopy x-ray, and no Elm hidden in the woods (a unit on a tree tile drew in the veil's dark
    // tint and pale rim, and a plate read the Elms as graphite)
    const { setCanopyTexture } = await import('/src/pixel/unitBatch.ts');
    // open ground near the hall (as roster-fight picks it)
    const hall = g.players[g.localTeam].buildings[0];
    const FW = 56,
      FH = 18;
    let best = null;
    for (let tz = hall.tz - 60; tz < hall.tz + 60; tz += 2)
      for (let tx = hall.tx - 60; tx < hall.tx + 60; tx += 2) {
        let bad = 0;
        for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
        const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.05;
        if (!best || sc < best.sc) best = { tx, tz, sc };
      }
    window.__spot = best;
    // the view's unit batch through a filter: chosen bodies off, team bases off
    const sp = g.view.sprites,
      build = sp.build.bind(sp);
    window.__hide = new Set();
    window.__noBases = true;
    sp.build = (cam) => {
      const all = sp.list;
      if (__hide.size) sp.list = all.filter((s) => !__hide.has(s.root));
      setCanopyTexture(null);
      for (const e of g.entities) if (e.kind === 'unit') e.revealUntil = 1e12;
      build(cam);
      sp.list = all;
      if (__noBases) for (const bb of sp.bases.values()) bb.mesh.visible = false;
    };
    /** Where a world point lands on the screen, in screen pixels. */
    window.__screen = (x, y, z) => {
      const r = g.renderer,
        v = g.camera.position.clone().set(x, y, z).project(g.camera);
      return { x: (v.x * 0.5 + 0.5) * r.rtW * r.scale, y: (-v.y * 0.5 + 0.5) * r.rtH * r.scale };
    };
    /** A unit's drawn box on screen from the cell it shows (its opaque pixels about its anchor). */
    const cells = new Map();
    window.__cellBox = (u) => {
      const s = g.view.look(u)?.model.sprite;
      if (!s) return null;
      const sh = s.sheet;
      let ctx = cells.get(sh.canvas);
      if (!ctx) cells.set(sh.canvas, (ctx = sh.canvas.getContext('2d', { willReadFrequently: true })));
      const d = ctx.getImageData(s.col * sh.fw, s.row * sh.fh, sh.fw, sh.fh).data;
      let x0 = 1e9,
        y0 = 1e9,
        x1 = -1,
        y1 = -1;
      for (let y = 0; y < sh.fh; y++)
        for (let x = 0; x < sh.fw; x++)
          if (d[(y * sh.fw + x) * 4 + 3] > 128) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
      const p = s.root.getWorldPosition(g.camera.position.clone());
      const a = __screen(p.x + s.dx, p.y + s.dy, p.z),
        k = g.renderer.scale;
      return { ax: a.x, ay: a.y, x0: a.x + (x0 - sh.ax) * k, x1: a.x + (x1 + 1 - sh.ax) * k, y0: a.y + (y0 - sh.ay) * k, y1: a.y + (y1 + 1 - sh.ay) * k, artH: y1 - y0 + 1, artW: x1 - x0 + 1, fw: sh.fw, fh: sh.fh };
    };
  });
  return p;
}
const frame = async (p, n = 2) => {
  await p.evaluate((n) => new Promise((r) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); }), n);
  await p.waitForTimeout(120);
};
/** Frames until the camera has come to rest (a jump can ease in) and the view has drawn what's there. */
const settle = (p) =>
  p.evaluate(
    () =>
      new Promise((r) => {
        let last = '',
          still = 0,
          n = 0;
        const f = () => {
          const c = game.camera,
            at = `${c.cx.toFixed(3)},${c.cz.toFixed(3)}`;
          still = at === last ? still + 1 : 0;
          last = at;
          if (still >= 6 || ++n > 600) r();
          else requestAnimationFrame(f);
        };
        f();
      }),
  );
const shot = async (p) => (await p.screenshot()).toString('base64');
let seq = 0;
const loadShot = async (p) => {
  const id = `s${seq++}`;
  await ana.evaluate(([id, b64]) => load(id, b64), [id, await shot(p)]);
  return id;
};

// ---- --lineup: one people redrawn, against another ----
if (lineupOf) {
  const [f, foe] = lineupOf;
  // the Empire's rows go by Age; every other people has one look, one row
  const AGES =
    f === 'crown'
      ? [
          ['Dim Age', []],
          ['Castle Age', ['feudal', 'castleage']],
          ['Imperious Age', ['feudal', 'castleage', 'imperiousage', 'ranger', 'paladin']],
        ]
      : [['', []]];
  const MID = AGES[Math.min(1, AGES.length - 1)][1];
  // who stands in the mixed group, the fight's near line and the role strip, by people (the Elms: the Bear beside the
  // Clause, the two heroes in the strip)
  const KEYS = {
    crown: {
      group: ['melee', 'ranged', 'cavalry', 'caster', 'worker', 'longbow', 'melee', 'sapper', 'ranged', 'lionknight'],
      mine: ['melee', 'melee', 'ranged', 'cavalry', 'longbow', 'caster'],
      strip: ['melee', 'ranged', 'longbow', 'worker', 'caster', 'cavalry', 'siege', 'sapper'],
    },
    wild: {
      group: ['melee', 'ranged', 'cavalry', 'caster', 'worker', 'bear', 'melee', 'siege', 'ranged', 'warden'],
      mine: ['melee', 'melee', 'ranged', 'cavalry', 'bear', 'caster'],
      strip: ['worker', 'melee', 'bear', 'ranged', 'caster', 'cavalry', 'siege', 'warden', 'priestess'],
    },
    horn: {
      group: ['melee', 'ranged', 'cavalry', 'caster', 'worker', 'siege', 'melee', 'sapper', 'ranged', 'oldtusk'],
      mine: ['melee', 'melee', 'ranged', 'cavalry', 'sapper', 'caster'],
      strip: ['worker', 'melee', 'ranged', 'caster', 'sapper', 'cavalry', 'siege', 'hogvester', 'camp', 'oldtusk'],
    },
  }[f] ?? {
    group: ['melee', 'ranged', 'cavalry', 'caster', 'worker', 'siege', 'melee', 'ranged', 'melee', 'worker'],
    mine: ['melee', 'melee', 'ranged', 'cavalry', 'ranged', 'caster'],
    strip: ['worker', 'melee', 'ranged', 'caster', 'cavalry', 'siege'],
  };
  const tagged = (tag, age) => (age ? `${tag} · ${age}` : tag);
  const builds = beforeUrl ? [['before', beforeUrl], ['after', base]] : [['now', base]];
  /** The units in `__units`, shot with and without them: the crop in colour and filled black, about the lot. */
  const shootSet = async (p, label) => {
    const scale = await p.evaluate(() => game.renderer.scale);
    await settle(p);
    await frame(p, 6);
    const lb = await p.evaluate(() => __units.map(({ u, k }) => ({ k, ...__cellBox(u) })));
    const A = await loadShot(p);
    await p.evaluate(() => (window.__hide = new Set(__units.map(({ u }) => game.view.look(u)?.model.root))));
    await frame(p);
    const B = await loadShot(p),
      N = await loadShot(p);
    await p.evaluate(() => (window.__hide = new Set()));
    const m = 3 * scale,
      rects = lb.filter((bx) => bx.x0 != null).map((bx) => ({ x0: Math.floor(bx.x0 - m), x1: Math.ceil(bx.x1 + m), y0: Math.floor(bx.y0 - m), y1: Math.ceil(bx.y1 + m) }));
    const box = { x0: 1e9, x1: -1, y0: 1e9, y1: -1 };
    for (const r of rects) {
      const d = await ana.evaluate(([A, B, N, r]) => diffBox(A, B, N, r), [A, B, N, r]);
      if (d) (box.x0 = Math.min(box.x0, d.x0)), (box.x1 = Math.max(box.x1, d.x1)), (box.y0 = Math.min(box.y0, d.y0)), (box.y1 = Math.max(box.y1, d.y1));
    }
    if (box.x1 < 0) throw new Error(`${label}: nothing found on screen`);
    const foot = Math.round(Math.max(...lb.filter((bx) => !['air', 'scout'].includes(bx.k) && bx.ay != null).map((bx) => bx.ay)));
    const S = `s${seq++}`;
    await ana.evaluate(([A, B, N, rects, S]) => blacken(A, B, N, rects, S), [A, B, N, rects, S]);
    await ana.evaluate((ids) => drop(ids), [B, N]);
    const g = 4 * scale,
      r = { x0: box.x0 - g, x1: box.x1 + 1 + g, y0: Math.min(box.y0, foot - 1) - g, y1: Math.max(box.y1 + 1, foot) + g };
    await ana.evaluate(([ids, r]) => ids.forEach((id) => cropTo(id, r)), [[A, S], r]);
    const at = { x0: 0, y0: 0, x1: r.x1 - r.x0, y1: r.y1 - r.y0, foot: foot - r.y0, label };
    return { colour: { id: A, ...at }, black: { id: S, ...at } };
  };
  const clear = (p) =>
    p.evaluate(() => {
      game.setPaused(false);
      for (const { u } of __units) u.dispose();
      game.simulate(0.05);
      game.setPaused(true);
      window.__hide = new Set();
    });
  /** A people's roster in a row on the open ground, with `ages` researched (and the Hymn sung, at the last Age). */
  const line = (p, f, ages, hymn, ground = false) =>
    p.evaluate(
      async ([f, ages, hymn, ground]) => {
        const { ROSTER } = await import('/src/pixel/artcheck.ts');
        const S = await import('/src/pixel/sprites.ts');
        const g = game,
          s = __spot,
          r = g.players[0].researched;
        r.clear();
        for (const a of ages) r.add(a);
        const keys = ROSTER[f].filter((k) => {
          if (ground && (k === 'air' || k === 'scout')) return false;
          try {
            return S.unitSheet(f, k, 0);
          } catch {
            return false;
          }
        });
        // packed by the widest drawn frame (its cell's width spaced a line of men out past the open ground)
        const drawn = (k) => {
          let w = 0;
          for (const d of S.unitFrames(f, k, 0).frames.slice(0, 5)) {
            const pix = d[0];
            let x0 = 1e9,
              x1 = -1;
            for (let i = 0; i < pix.w * pix.h; i++) if (pix.px[i]) (x0 = Math.min(x0, i % pix.w)), (x1 = Math.max(x1, i % pix.w));
            w = Math.max(w, x1 - x0 + 1);
          }
          return w / 8;
        };
        let x = s.tx * 2 + 4;
        const z = s.tz * 2 + 12;
        window.__units = keys.map((k) => {
          const w = drawn(k);
          const u = g.spawnUnit(k, 0, f, x + w / 2, z, 0);
          x += w + 1;
          return { u, k };
        });
        g.setPaused(false);
        g.simulate(0.05);
        g.setPaused(true);
        if (hymn) for (const { u, k } of __units) if (k === 'caster') u.hymnOn = u;
        g.rig.jumpTo((s.tx * 2 + 4 + x) / 2, z - 2);
      },
      [f, ages, hymn, ground],
    );
  /** Ten of a people's men mixed in a loose group, at the last Age. */
  const group = (p, f, ages) =>
    p.evaluate(
      ([f, ages, keys]) => {
        const g = game,
          s = __spot,
          r = g.players[0].researched;
        r.clear();
        for (const a of ages) r.add(a);
        const x0 = s.tx * 2 + 10,
          z0 = s.tz * 2 + 10;
        window.__units = keys.map((k, i) => ({ u: g.spawnUnit(k, 0, f, x0 + (i % 4) * 3.4 + ((i >> 2) % 2) * 1.6, z0 + (i >> 2) * 2.6, 0), k }));
        g.setPaused(false);
        g.simulate(0.05);
        g.setPaused(true);
        g.rig.jumpTo(x0 + 6, z0 + 1);
      },
      [f, ages, KEYS.group],
    );
  /** Six of each side sent into each other on the open ground, a moment after the lines meet. */
  const fight = (p, f, foe, ages) =>
    p.evaluate(
      ([f, foe, ages, mine]) => {
        const g = game,
          s = __spot,
          r = g.players[0].researched;
        r.clear();
        for (const a of ages) r.add(a);
        const theirs = ['melee', 'melee', 'ranged', 'cavalry', 'melee', 'ranged'];
        const x0 = s.tx * 2 + 10,
          z0 = s.tz * 2 + 10;
        window.__units = [
          ...mine.map((k, i) => ({ u: g.spawnUnit(k, 0, f, x0 + i * 2.4, z0, 0), k })),
          ...theirs.map((k, i) => ({ u: g.spawnUnit(k, 1, foe, x0 + 1.2 + i * 2.4, z0 + 5, Math.PI), k })),
        ];
        g.setPaused(false);
        g.simulate(2.5);
        g.setPaused(true);
        g.rig.jumpTo(x0 + 6, z0 + 2.5);
      },
      [f, foe, ages, KEYS.mine],
    );
  /**
   * The role strip: one of each role in a row at `ages` (packed by drawn width, as `line`), alone or each in a packed
   * fight: a foe's line pressed against it and a second of the foe's behind, a moment after they close.
   */
  const strip = (p, f, foe, ages, packed) =>
    p.evaluate(
      async ([f, foe, ages, packed, keys]) => {
        const S = await import('/src/pixel/sprites.ts');
        const g = game,
          s = __spot,
          r = g.players[0].researched;
        r.clear();
        for (const a of ages) r.add(a);
        const drawn = (k) => {
          let w = 0;
          for (const d of S.unitFrames(f, k, 0).frames.slice(0, 5)) {
            const pix = d[0];
            let x0 = 1e9,
              x1 = -1;
            for (let i = 0; i < pix.w * pix.h; i++) if (pix.px[i]) (x0 = Math.min(x0, i % pix.w)), (x1 = Math.max(x1, i % pix.w));
            w = Math.max(w, x1 - x0 + 1);
          }
          return w / 8;
        };
        let x = s.tx * 2 + 4;
        const z = s.tz * 2 + 12;
        window.__units = [];
        for (const k of keys) {
          const w = drawn(k) + (packed ? 1.5 : 0);
          __units.push({ u: g.spawnUnit(k, 0, f, x + w / 2, z, 0), k });
          if (packed) for (const [dx, dz] of [[0, 1.1], [0.9, 1.6], [-0.9, 1.6]]) __units.push({ u: g.spawnUnit('melee', 1, foe, x + w / 2 + dx, z + dz, Math.PI), k: 'melee' });
          x += w + 1;
        }
        g.setPaused(false);
        g.simulate(packed ? 1.5 : 0.05);
        g.setPaused(true);
        g.rig.jumpTo((s.tx * 2 + 4 + x) / 2, z - 1);
      },
      [f, foe, ages, packed, KEYS.strip],
    );
  const light = (p, l) =>
    p.evaluate((l) => {
      const g = game;
      window.__day ??= g.time;
      g.time = l === 'night' ? 360 + 45 + 60 : __day;
      g.weather.tick(0);
    }, l);

  const plates = {};
  const add = (name, row) => (plates[name] ??= []).push(row);
  for (const [tag, url] of builds) {
    const p = await open(1920, 1080, f, url);
    await frame(p, 30);
    await p.waitForTimeout(1500);
    for (const z of zooms) {
      await p.evaluate((z) => game.rig.setZoom(z), z);
      for (const l of ['day', 'night']) {
        await light(p, l);
        for (const [i, [age, ages]] of AGES.entries()) {
          await line(p, f, ages, i === AGES.length - 1);
          const own = await shootSet(p, `${f}, ${age}`);
          await clear(p);
          const pieces = [own.colour],
            black = [own.black];
          // the other people beside the first row, at the same scale
          if (i === 0) {
            await line(p, foe, [], false);
            const them = await shootSet(p, foe);
            await clear(p);
            pieces.push(them.colour);
            black.push(them.black);
          }
          add(`lineup-${z}x-${l}`, { label: tagged(tag, age), pieces });
          // the side-by-side: the first and last Ages on the ground, tight, ordered age then build below
          if (z === zooms[0] && l === 'day' && i !== 1) {
            await line(p, f, ages, false, true);
            const tight = await shootSet(p, `${f}, ${age}`);
            await clear(p);
            await ana.evaluate((ids) => drop(ids), [tight.black.id]);
            add(`side-by-side-${z}x`, { label: age ? `${age.replace(' Age', '')} · ${tag}` : tag, pieces: [tight.colour], order: i * 10 + builds.findIndex(([t]) => t === tag) });
          }
          if (l === 'day') add(`silhouette-${z}x`, { label: tagged(tag, age), pieces: black });
          else await ana.evaluate((ids) => drop(ids), black.map((pc) => pc.id));
        }
        // the mixed group, in colour and black, by day
        if (l === 'day') {
          await group(p, f, AGES[AGES.length - 1][1]);
          const grp = await shootSet(p, `${f}, ten mixed`);
          await clear(p);
          add(`silhouette-${z}x`, { label: `${tag} · group`, pieces: [grp.colour, grp.black] });
        }
        if (z === zooms[0] && l === 'day' && tag === builds[builds.length - 1][0])
          for (const [n, o] of (beside ?? [foe]).entries()) {
            await line(p, o, [], false, true);
            const them = await shootSet(p, o);
            await clear(p);
            await ana.evaluate((ids) => drop(ids), [them.black.id]);
            add(`side-by-side-${z}x`, { label: o, pieces: [them.colour], order: 100 + n });
          }
        if (z === zooms[0]) {
          await fight(p, f, foe, MID);
          const ft = await shootSet(p, `${f} against ${foe}, ${l}`);
          await clear(p);
          await ana.evaluate((ids) => drop(ids), [ft.black.id]);
          add(`fight-${z}x`, { label: `${tag} · ${l}`, pieces: [ft.colour] });
        }
        if (roleStrip && z === zooms[0])
          for (const packed of [false, true]) {
            await strip(p, f, foe, MID, packed);
            const st = await shootSet(p, `${f} roles${packed ? ', packed' : ''}`);
            await clear(p);
            await ana.evaluate((ids) => drop(ids), [st.black.id]);
            add(`role-strip-${z}x-${l}`, { label: `${tag} · ${packed ? 'packed fight' : 'open ground'}`, pieces: [st.colour] });
          }
      }
      await light(p, 'day');
      console.log(`${tag} ${z}x shot`);
    }
    await p.close();
  }
  for (const [name, rows] of Object.entries(plates)) {
    // before above after: the builds' rows in order of shooting (the side-by-side's by its own order)
    if (rows[0].order !== undefined) rows.sort((a, b) => a.order - b.order);
    const png = await ana.evaluate(([rows, t]) => rowsPlate(rows, t), [rows, `${name}: ${f} (${builds.map(([t, u]) => `${t} ${u}`).join(', ')}), 1080p, real screen pixels 1:1`]);
    writeFileSync(`${out}/${name}.png`, Buffer.from(png, 'base64'));
    console.log(`${out}/${name}.png`);
    await ana.evaluate((ids) => drop(ids), rows.flatMap((r) => r.pieces.map((pc) => pc.id)));
  }
  await b.close();
  process.exit(0);
}

const results = { res: {}, units: [], buildings: [] };
for (const res of resList) {
  const [width, height] = RES[res] ?? res.split('x').map(Number);
  const p = await open(width, height, platePeople);
  const { scale, minZoom, maxZoom } = await p.evaluate(() => ({ scale: game.renderer.scale, minZoom: game.rig.minZoom, maxZoom: game.rig.maxZoom }));
  // (the first shots of a fresh page can come before the view has drawn a unit: let it settle)
  await frame(p, 30);
  await p.waitForTimeout(1500);
  results.res[res] = { width, height, scale, minZoom, maxZoom };
  console.log(`${res}: ${width}x${height}, scale ${scale}`);

  // ---- every unit, two facings: three-quarter (as never turned) and profile ----
  for (const f of peoples)
    for (const [facing, heading] of [['3/4', 0], ['side', Math.PI / 2]]) {
      const units = await p.evaluate(
        async ([f, heading]) => {
          const { ROSTER, ROLE } = await import('/src/pixel/artcheck.ts');
          const S = await import('/src/pixel/sprites.ts');
          const g = game,
            s = __spot,
            PPU = 8;
          const maxW = (g.renderer.rtW - 40) / PPU;
          const x0 = s.tx * 2 + 4;
          let x = x0,
            z = s.tz * 2 + 10;
          window.__units = [];
          for (const k of ROSTER[f]) {
            let sh;
            try {
              sh = S.unitSheet(f, k, 0);
            } catch {
              continue;
            }
            const w = sh.fw / PPU + 1;
            if (x + w - x0 > maxW) (x = x0), (z += 10);
            const u = g.spawnUnit(k, 0, f, x + w / 2, z, heading);
            __units.push({ u, k, role: ROLE[k] ?? 'other' });
            x += w;
          }
          g.setPaused(false);
          g.simulate(0.05);
          g.setPaused(true);
          const mid = __units.reduce((a, { u }) => ({ x: a.x + u.pos.x / __units.length, z: a.z + u.pos.z / __units.length }), { x: 0, z: 0 });
          g.rig.jumpTo(mid.x, mid.z);
          return __units.length;
        },
        [f, heading],
      );
      // (a fresh page's first lineup can be shot before the view draws it: once more if most of it isn't found)
      for (let tries = 0; tries < 3; tries++) {
        await settle(p);
        await frame(p, 4 + tries * 30);
        const boxes = await p.evaluate(() => __units.map(({ u, k, role }) => ({ k, role, ...__cellBox(u) })));
        const A = await loadShot(p);
        await p.evaluate(() => (window.__hide = new Set(__units.map(({ u }) => game.view.look(u)?.model.root))));
        await frame(p);
        const B = await loadShot(p),
          N = await loadShot(p);
        await p.evaluate(() => (window.__hide = new Set()));
        const found = [];
        for (const bx of boxes) {
          const m = 3 * scale;
          found.push(await ana.evaluate(([A, B, N, r]) => diffBox(A, B, N, r), [A, B, N, { x0: Math.floor(bx.x0 - m), x1: Math.ceil(bx.x1 + m), y0: Math.floor(bx.y0 - m), y1: Math.ceil(bx.y1 + m) }]));
        }
        await ana.evaluate((ids) => drop(ids), [A, B, N]);
        if (found.filter(Boolean).length < boxes.length / 2 && tries < 2) continue;
        boxes.forEach((bx, i) => {
          const d = found[i];
          if (!d) console.error(`${res} ${f} ${bx.k} ${facing}: not found on screen`);
          // the cell's opaque box × scale, which the screen must agree with (a flyer beats its wings between the
          // shots: its box on screen is the union of two frames)
          const h = bx.artH * scale,
            w = bx.artW * scale,
            ok = !!d && Math.abs(d.h - h) <= scale && Math.abs(d.w - w) <= scale;
          if (d && !ok && !['air', 'scout'].includes(bx.role)) console.error(`${res} ${f} ${bx.k} ${facing}: screen ${d.w}x${d.h} against the cell's ${w}x${h}`);
          results.units.push({ res, scale, f, k: bx.k, role: bx.role, facing, h, w, screen: d && { h: d.h, w: d.w, ok }, artH: bx.artH, artW: bx.artW, share: h / height });
        });
        break;
      }
      await p.evaluate(() => {
        game.setPaused(false);
        for (const { u } of __units) u.dispose();
        game.simulate(0.05);
        game.setPaused(true);
        window.__hide = new Set();
      });
      console.log(`${res} ${f} ${facing}: ${units} units`);
    }

  // ---- buildings from their built frames, art pixels × scale ----
  const builds = await p.evaluate(async (peoples) => {
    const S = await import('/src/pixel/sprites.ts');
    const { BUILDING_STAGES } = await import('/src/pixel/mwBuildings.ts');
    const T = await import('/src/pixel/trees.ts');
    const box = (pix, skip) => {
      let x0 = 1e9,
        y0 = 1e9,
        x1 = -1,
        y1 = -1;
      for (let y = 0; y < pix.h; y++)
        for (let x = 0; x < pix.w; x++) {
          const v = pix.px[y * pix.w + x];
          if (!v || (skip && (v & 0xffffff) === skip)) continue;
          (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
        }
      return { artH: y1 - y0 + 1, artW: x1 - x0 + 1 };
    };
    const out = [];
    for (const f of peoples)
      for (const [k, kind] of [['hall', 'HQ'], ['barracks', 'barracks'], ['tower', 'tower'], ['mineworks', 'mine works']])
        try {
          out.push({ f, k, kind, ...box(S.buildingFrames(f, k, 0)[BUILDING_STAGES(k, f).indexOf('built')]) });
        } catch {
          // not this people's
        }
    out.push({ f: 'neutral', k: 'goldmine', kind: 'gold mine', ...box(S.buildingFrames('crown', 'goldmine', 0)[BUILDING_STAGES('goldmine', 'crown').indexOf('built')]) });
    T.treeStamps(false).forEach((st, i) => out.push({ f: 'neutral', k: `tree${i}`, kind: 'tree', ...box(st.pix, T.SHADOW) }));
    return out;
  }, peoples);
  for (const bd of builds) results.buildings.push({ res, scale, ...bd, h: bd.artH * scale, w: bd.artW * scale, share: (bd.artH * scale) / height });

  // ---- the plate: the roster in a line, three-quarter on, beside the hall and a bare gold mine ----
  const pieces = [];
  // the hall (and on screen, its body against the bare ground: a check on art px × scale)
  const hallBox = await p.evaluate(() => {
    const g = game,
      hall = g.players[g.localTeam].buildings[0];
    g.rig.jumpTo(hall.cx, hall.cz);
    window.__b = g.view.look(hall).model;
    return { cx: hall.cx, cz: hall.cz, size: hall.size };
  });
  const bodyShot = async (label) => {
    await settle(p);
    await frame(p, 4);
    const geom = await p.evaluate(() => {
      const m = __b,
        k = game.renderer.scale;
      const o = m.body.getWorldPosition(game.camera.position.clone());
      // (a unit quad scaled to the sheet's frame, in world units)
      const c = __screen(o.x, o.y, o.z);
      const w = m.body.scale.x * 8 * k,
        h = m.body.scale.y * 8 * k;
      return { x0: c.x - w / 2, x1: c.x + w / 2, y0: c.y - h / 2, y1: c.y + h / 2 };
    });
    const A = await loadShot(p);
    await p.evaluate(() => (__b.body.visible = false));
    await frame(p);
    const B = await loadShot(p),
      N = await loadShot(p);
    await p.evaluate(() => (__b.body.visible = true));
    const m = 8 * scale;
    const d = await ana.evaluate(([A, B, N, r]) => diffBox(A, B, N, r), [A, B, N, { x0: Math.floor(geom.x0 - m), x1: Math.ceil(geom.x1 + m), y0: Math.floor(geom.y0 - m), y1: Math.ceil(geom.y1 + m) }]);
    await ana.evaluate((ids) => drop(ids), [B, N]);
    if (!d) throw new Error(`${label}: not found on screen`);
    const g = 6 * scale;
    pieces.push({ id: A, x0: d.x0 - g, x1: d.x1 + 1 + g, y0: d.y0 - g, y1: d.y1 + 1 + g, foot: d.y1 + 1, label: `${label} ${d.h}px` });
    return d;
  };
  const hd = await bodyShot(`${platePeople} hall`);
  results.res[res].hallOnScreen = { h: hd.h, w: hd.w };
  // the roster on open ground, feet on one line, packed by their drawn widths
  const lineup = await p.evaluate(async (f) => {
    const { ROSTER } = await import('/src/pixel/artcheck.ts');
    const S = await import('/src/pixel/sprites.ts');
    const g = game,
      s = __spot,
      PPU = 8;
    const keys = ROSTER[f].filter((k) => {
      try {
        return S.unitSheet(f, k, 0);
      } catch {
        return false;
      }
    });
    let x = s.tx * 2 + 4;
    const z = s.tz * 2 + 12;
    window.__units = keys.map((k) => {
      const sh = S.unitSheet(f, k, 0);
      const w = sh.fw / PPU;
      const u = g.spawnUnit(k, 0, f, x + w / 2, z, 0);
      x += w + 0.25;
      return { u, k };
    });
    g.setPaused(false);
    g.simulate(0.05);
    g.setPaused(true);
    g.rig.jumpTo((s.tx * 2 + 4 + x) / 2, z - 2);
    return keys.length;
  }, platePeople);
  await settle(p);
  await frame(p, 4);
  const lb = await p.evaluate(() => __units.map(({ u, k }) => ({ k, ...__cellBox(u) })));
  const LA = await loadShot(p);
  await p.evaluate(() => (window.__hide = new Set(__units.map(({ u }) => game.view.look(u)?.model.root))));
  await frame(p);
  const LB = await loadShot(p),
    LN = await loadShot(p);
  let lx0 = 1e9,
    lx1 = -1,
    ly0 = 1e9,
    ly1 = -1;
  for (const bx of lb) {
    const d = await ana.evaluate(([A, B, N, r]) => diffBox(A, B, N, r), [LA, LB, LN, { x0: Math.floor(bx.x0 - 8), x1: Math.ceil(bx.x1 + 8), y0: Math.floor(bx.y0 - 8), y1: Math.ceil(bx.y1 + 8) }]);
    if (!d) continue;
    (lx0 = Math.min(lx0, d.x0)), (lx1 = Math.max(lx1, d.x1)), (ly0 = Math.min(ly0, d.y0)), (ly1 = Math.max(ly1, d.y1));
  }
  const foot = Math.round(Math.max(...lb.filter((bx) => !['air', 'scout'].includes(bx.k)).map((bx) => bx.ay)));
  const g6 = 6 * scale;
  pieces.splice(0, 0, { id: LA, x0: lx0 - g6, x1: lx1 + 1 + g6, y0: Math.min(ly0, foot - 1) - g6, y1: Math.max(ly1 + 1, foot) + g6, foot, label: `${platePeople} roster (${lineup})` });
  await ana.evaluate((ids) => drop(ids), [LB, LN]);
  await p.evaluate(() => {
    game.setPaused(false);
    for (const { u } of __units) u.dispose();
    game.simulate(0.05);
    game.setPaused(true);
    window.__hide = new Set();
  });
  // the nearest gold mine with no works on it
  await p.evaluate(() => {
    const g = game,
      hall = g.players[g.localTeam].buildings[0];
    const mines = [...g.entities.values()].filter((e) => e.key === 'goldmine' && !e.dead).sort((a, c) => Math.hypot(a.cx - hall.cx, a.cz - hall.cz) - Math.hypot(c.cx - hall.cx, c.cz - hall.cz));
    const bare = mines.find((m) => ![...g.entities.values()].some((e) => e.key === 'mineworks' && Math.abs(e.cx - m.cx) < 4 && Math.abs(e.cz - m.cz) < 4)) ?? mines[0];
    g.rig.jumpTo(bare.cx, bare.cz);
    window.__b = g.view.look(bare).model;
  });
  const md = await bodyShot('gold mine');
  results.res[res].mineOnScreen = { h: md.h, w: md.w };
  const png = await ana.evaluate(([pc, H, t]) => plate(pc, H, t), [pieces, height, `${res}p (${width}x${height}), scale ${scale}: real screen pixels, 1:1`]);
  writeFileSync(`${out}/plate-${res}.png`, Buffer.from(png, 'base64'));
  console.log(`${out}/plate-${res}.png`);
  await ana.evaluate((ids) => drop(ids), pieces.map((pc) => pc.id));
  await p.close();
}
await b.close();
writeFileSync(`${out}/sizes.json`, JSON.stringify(results, null, 1));

// ---- the tables ----
const R = resList;
const pc = (v) => `${(v * 100).toFixed(2)}%`;
const med = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN;
};
const unitsAt = (res, pred) => results.units.filter((u) => u.res === res && u.facing === '3/4' && pred(u));
const ROLES = ['worker', 'melee', 'ranged', 'caster', 'cavalry', 'siege', 'hero', 'sapper', 'air', 'scout', 'special'];
const FOOT = ['worker', 'melee', 'ranged', 'caster'];
let md = `# On-screen size at the default zoom\n\nScreen pixels, feet to top, standing three-quarter on (height is the larger of three-quarter and profile in the per-unit table). Default zoom: ${R.map((r) => `${r}p ${results.res[r].scale}×`).join(', ')}. The wheel zooms from ${results.res[R[0]].minZoom}× to ${results.res[R[0]].maxZoom}× (past the widest it opens the war table); every size here scales with the zoom: at n×, a height is this one × n ÷ the default.\n\n## Headline\n\n| | ${R.map((r) => `${r}p (${results.res[r].scale}×)`).join(' | ')} |\n|---|${R.map(() => '---|').join('')}\n`;
const line = (name, f) => (md += `| ${name} | ${R.map(f).join(' | ')} |\n`);
const footH = (r) => med(unitsAt(r, (u) => FOOT.includes(u.role)).map((u) => u.h));
line('foot unit (worker, melee, ranged, caster), median height', (r) => `${footH(r)} px, ${pc(footH(r) / results.res[r].height)}`);
for (const role of ROLES) {
  const hs = (r) => unitsAt(r, (u) => u.role === role).map((u) => u.h);
  if (!hs(R[0]).length) continue;
  line(`${role}: median (range)`, (r) => `${med(hs(r))} px, ${pc(med(hs(r)) / results.res[r].height)} (${Math.min(...hs(r))}–${Math.max(...hs(r))})`);
}
const bAt = (r, kind) => results.buildings.filter((x) => x.res === r && x.kind === kind);
for (const kind of ['HQ', 'barracks', 'tower', 'mine works', 'gold mine', 'tree']) {
  const hs = (r) => bAt(r, kind).map((x) => x.h);
  line(`${kind}: median (range)`, (r) => `${med(hs(r))} px, ${pc(med(hs(r)) / results.res[r].height)} (${Math.min(...hs(r))}–${Math.max(...hs(r))})`);
}
line('HQ height ÷ foot unit height', (r) => (med(bAt(r, 'HQ').map((x) => x.h)) / footH(r)).toFixed(1));
line('gold mine height ÷ foot unit height', (r) => (med(bAt(r, 'gold mine').map((x) => x.h)) / footH(r)).toFixed(1));
line('HQ area ÷ foot unit area (drawn boxes)', (r) => {
  const fu = unitsAt(r, (u) => FOOT.includes(u.role));
  return ((med(bAt(r, 'HQ').map((x) => x.h * x.w)) / med(fu.map((u) => u.h * u.w))) | 0).toString();
});
line('units whose box on screen matches the cell × zoom (flyers beat their wings between shots)', (r) => {
  const us = results.units.filter((u) => u.res === r);
  return `${us.filter((u) => u.screen?.ok).length} of ${us.length}`;
});
line(`on screen: ${platePeople} hall / bare gold mine (checks art × scale)`, (r) => `${results.res[r].hallOnScreen.h} / ${results.res[r].mineOnScreen.h} px`);

md += `\n## Every unit\n\nHeight × width in screen pixels (three-quarter; profile width after the slash), and height as a share of the screen.\n\n| people | unit | role | art px (h×w) | ${R.map((r) => `${r}p`).join(' | ')} | ${R.map((r) => `${r}p %`).join(' | ')} |\n|---|---|---|---|${R.map(() => '---|---|').join('')}\n`;
for (const f of peoples)
  for (const u of results.units.filter((u) => u.res === R[0] && u.f === f && u.facing === '3/4')) {
    const at = (r, fc) => results.units.find((x) => x.res === r && x.f === f && x.k === u.k && x.facing === fc);
    md += `| ${f} | ${u.k} | ${u.role} | ${u.artH}×${u.artW} | ${R.map((r) => `${Math.max(at(r, '3/4')?.h ?? 0, at(r, 'side')?.h ?? 0)}×${at(r, '3/4')?.w}/${at(r, 'side')?.w}`).join(' | ')} | ${R.map((r) => pc(Math.max(at(r, '3/4')?.h ?? 0, at(r, 'side')?.h ?? 0) / results.res[r].height)).join(' | ')} |\n`;
  }
md += `\n## Buildings\n\nFrom the built frame: art pixels × the zoom.\n\n| people | building | art px (h×w) | ${R.map((r) => `${r}p`).join(' | ')} | ${R.map((r) => `${r}p %`).join(' | ')} | ÷ that people's foot unit (height) |\n|---|---|---|${R.map(() => '---|---|').join('')}---|\n`;
for (const bd of results.buildings.filter((x) => x.res === R[0])) {
  const fu = med(unitsAt(R[0], (u) => FOOT.includes(u.role) && (bd.f === 'neutral' || u.f === bd.f)).map((u) => u.h));
  md += `| ${bd.f} | ${bd.k} | ${bd.artH}×${bd.artW} | ${R.map((r) => {
    const x = results.buildings.find((y) => y.res === r && y.f === bd.f && y.k === bd.k);
    return `${x.h}×${x.w}`;
  }).join(' | ')} | ${R.map((r) => pc(results.buildings.find((y) => y.res === r && y.f === bd.f && y.k === bd.k).share)).join(' | ')} | ${(bd.h / fu).toFixed(1)} |\n`;
}
writeFileSync(`${out}/sizes.md`, md);
console.log(`${out}/sizes.md`);
