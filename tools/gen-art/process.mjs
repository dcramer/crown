// The generated art's one processing step: PixelLab's downloads (tools/gen-art/<people>/raw/, from the calls in
// <people>/prompts.json) -> the sheets the game loads (public/gen/<people>/<id>.png + meta.json, pixel/genArt.ts).
//
// Units: each facing's idle (the character's rotation, or an edited start frame in raw/<unit>/start/<dir>.png) and
// its walk, attack and death clips, laid out as our sheet is (8 rows S, SE, E, NE, N, NW, W, SW; the west half
// mirrored from the east) at twice our cell, each facing placed so its idle stands where ours does (feet on our foot
// row, centred on our figure), walk and attack held on that foot row. Buildings: the finished look, standing on
// our sprite's foot row at twice its canvas. Every pixel is snapped to the colours of our own sprite (the kit's
// palette, tools/gen-art/export.mjs) and the prompts' magenta keyed to the team placeholder (TEAM_KEY).
//   PEOPLE=horn node tools/gen-art/process.mjs [id ...]   (PEOPLE defaults to crown)
import { chromium } from 'playwright-core';
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';

const here = new URL('.', import.meta.url).pathname;
const people = process.env.PEOPLE ?? 'crown';
const OURS = `${here}${people}/ours`,
  RAW = `${here}${people}/raw`,
  OUT = `${here}../../public/gen/${people}`;
mkdirSync(OUT, { recursive: true });
const prompts = JSON.parse(readFileSync(`${here}${people}/prompts.json`, 'utf8'));
const ours = JSON.parse(readFileSync(`${OURS}/meta.json`, 'utf8'));
const only = process.argv.slice(2);
const url = (p) => 'data:image/png;base64,' + readFileSync(p).toString('base64');
const DIRS = ['south', 'south-east', 'east', 'north-east', 'north'];

// what each asset brings to the page: our sprite (side 1 and side 0: where they differ is team paint) and its takes
const jobs = [];
for (const [id, p] of Object.entries(prompts.units)) {
  if (only.length && !only.includes(id)) continue;
  const dir = `${RAW}/${id}`;
  const clip = (action, d) => {
    const name = p.anims[action];
    const f = `${dir}/animations/${name}/${d}`;
    if (!existsSync(f)) return null;
    const fr = readdirSync(f).filter((n) => n.endsWith('.png')).sort();
    // `hold`: these frames (by file, 0 the start pose) show the next one instead (a streak drawn in one frame of a blow that's otherwise good)
    for (const i of p.hold?.[`${action}/${d}`] ?? []) fr[i] = fr[i + 1];
    return fr.map((n) => url(`${f}/${n}`));
  };
  jobs.push({
    kind: 'unit',
    id,
    meta: ours.units[id],
    dye: p.dye ?? [280, 335],
    // `teamUp`: lift the look's team paint this many steps (an edit that drew its cross on the dye's dark steps, where the line's sits mid)
    teamUp: p.teamUp ?? 0,
    // `islands`: a stride keeps only the figure (the Sapper's walk throws arcs; others' lance tips and halos are islands too, and his blow lets go of the barrow)
    islands: !!p.islands,
    // `rubble`: in a blow, loose pieces under this many texels go (the Mountain Gaunt's throw scatters pebbles at its feet)
    rubble: p.rubble ?? 20,
    ours: url(`${OURS}/${id}.png`),
    ours0: url(`${OURS}/${id}-t0.png`),
    dirs: DIRS.map((d) => ({
      idle: url(existsSync(`${dir}/start/${d}.png`) ? `${dir}/start/${d}.png` : `${dir}/rotations/${d}.png`),
      walk: clip('walk', d),
      attack: clip('attack', d),
      die: clip('die', d),
    })),
  });
}
for (const [id, p] of Object.entries(prompts.buildings)) {
  if ((only.length && !only.includes(id)) || !existsSync(`${RAW}/${id}.png`)) continue;
  jobs.push({ kind: 'building', id, meta: ours.buildings[id], ours: url(`${OURS}/${id}.png`), ours0: url(`${OURS}/${id}-t0.png`), take: url(`${RAW}/${id}.png`), lift: p.lift ?? 0, panes: p.panes ?? null, tint: prompts.tint ?? 0.5 });
}

const b = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome` });
const page = await b.newPage();
await page.setContent('<html></html>');
const metaPath = `${OUT}/meta.json`;
const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, 'utf8')) : { units: {}, buildings: {} };
for (const job of jobs) {
  const r = await page.evaluate(run, job);
  writeFileSync(`${OUT}/${job.id}.png`, Buffer.from(r.png.split(',')[1], 'base64'));
  meta[job.kind === 'unit' ? 'units' : 'buildings'][job.id] = r.meta;
  console.log(job.id, JSON.stringify(r.report));
}
writeFileSync(metaPath, JSON.stringify(meta, null, 1));
await b.close();

/** In the page: one asset's sheet. Pixels are [r, g, b, a] in ImageData. */
async function run(job) {
  const load = async (src) => {
    const im = new Image();
    im.src = src;
    await im.decode();
    const c = document.createElement('canvas');
    c.width = im.width;
    c.height = im.height;
    const x = c.getContext('2d');
    x.drawImage(im, 0, 0);
    return x.getImageData(0, 0, c.width, c.height);
  };
  const blank = (w, h) => new ImageData(w, h);
  const at = (im, x, y) => (y * im.width + x) * 4;
  // TEAM_KEY's six steps (#ff00f0..f5), darkest first; the prompts' magentas are keyed onto them step for step
  const KEY = [0, 1, 2, 3, 4, 5].map((i) => [255, 0, 240 + i]);
  const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  // (`dye`, a look's hue range in prompts.json, where an edit drifted the cross off magenta, crimson the Imperious line's)
  const [h0, h1] = job.dye ?? [280, 335];
  const magenta = (r, g, b) => {
    const mx = Math.max(r, g, b),
      mn = Math.min(r, g, b);
    if (mx < 60 || (mx - mn) / mx < 0.45) return false;
    const h = mx === r ? (((g - b) / (mx - mn)) * 60 + 360) % 360 : mx === b ? ((r - g) / (mx - mn)) * 60 + 240 : 0;
    return h > h0 && h < h1;
  };

  // our palette: every colour of our sprite that isn't team paint (side 1 against side 0)
  const o1 = await load(job.ours),
    o0 = await load(job.ours0);
  const pal = new Map();
  for (let i = 0; i < o1.data.length; i += 4)
    if (o1.data[i + 3] && o1.data[i] === o0.data[i] && o1.data[i + 1] === o0.data[i + 1] && o1.data[i + 2] === o0.data[i + 2]) pal.set((o1.data[i] << 16) | (o1.data[i + 1] << 8) | o1.data[i + 2], [o1.data[i], o1.data[i + 1], o1.data[i + 2]]);
  const P = [...pal.values()];
  // a grey stays among our greys: a pale warm stone highlight snapped to our one gilt colour speckles a wall with gold
  const sat = (r, g, b) => (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(1, r, g, b);
  const PG = P.filter((q) => sat(q[0], q[1], q[2]) < 0.4);
  const memo = new Map();
  const nearest = (r, g, b) => {
    const k = (r << 16) | (g << 8) | b;
    let c = memo.get(k);
    if (c) return c;
    let best = 1e12;
    for (const q of sat(r, g, b) < 0.32 && PG.length ? PG : P) {
      const rm = (r + q[0]) / 2,
        dr = r - q[0],
        dg = g - q[1],
        db = b - q[2];
      const d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
      if (d < best) (best = d), (c = q);
    }
    memo.set(k, c);
    return c;
  };
  // snap a take to our colours, its magenta to the placeholder: each magenta to the step of the nearest of the six the
  // prompts' palettes carry (dark to light), so a cross painted #d800c8 is the dye's middle step in every take
  const MAG = [0x500048, 0x800074, 0xb000a0, 0xd800c8, 0xf030e0, 0xff80f4].map((v) => [v >> 16, (v >> 8) & 255, v & 255]);
  const step = (r, g, b) => {
    let best = 0,
      bd = 1e12;
    MAG.forEach((q, i) => {
      const d = (r - q[0]) ** 2 + (g - q[1]) ** 2 + (b - q[2]) ** 2;
      if (d < bd) (bd = d), (best = i);
    });
    return best;
  };
  // A building's stone, plaster and slate (its greys and creams, not its gold, wood or dye) take our sprite's values:
  // each grey pixel's rank among the take's greys gives the value at that rank among ours (or its own, if darker), so
  // a broad wall lands on our wall's step, not the highlight's, and no more of the take is near-white than of ours. Takes drift pale and
  // cream (the late Ages most); a per-sheet darkening chased that one sheet at a time. Greyed too: a cream kept warm
  // snaps to tan rather than the Empire's stone, and lights like a lamp under the night grade. (`tint` in a people's
  // prompts.json: how much of a grey's tint it keeps; the Gnash's hide keeps all of its tan.)
  const stony = (d, i) => {
    const mx = Math.max(d[i], d[i + 1], d[i + 2]),
      mn = Math.min(d[i], d[i + 1], d[i + 2]);
    return d[i + 3] > 127 && mx && (mx - mn) / mx < 0.3 && !magenta(d[i], d[i + 1], d[i + 2]);
  };
  const matchValues = (im) => {
    const d = im.data,
      od = o1.data,
      ours = [],
      take = [];
    for (let i = 0; i < od.length; i += 4) if (stony(od, i) && od[i] === o0.data[i]) ours.push(luma(od[i], od[i + 1], od[i + 2]));
    for (let i = 0; i < d.length; i += 4) if (stony(d, i)) take.push(i);
    if (!ours.length || !take.length) return;
    ours.sort((x, y) => x - y);
    const L = take.map((i) => luma(d[i], d[i + 1], d[i + 2]));
    const order = take.map((_, k) => k).sort((x, y) => L[x] - L[y]);
    order.forEach((k, rank) => {
      const i = take[k],
        l = L[k],
        // (a step under ours: fine 2× grain over a broad wall reads paler than our 1× blocks at the same mean; and
        // darkened only, so a slit or a doorway the take drew darker than ours stays dark)
        to = Math.min(l, 0.9 * ours[Math.min(ours.length - 1, Math.floor((rank / take.length) * ours.length))]);
      for (let c = 0; c < 3; c++) d[i + c] = Math.max(0, Math.min(255, Math.round(to + (d[i + c] - l) * job.tint)));
    });
  };
  const snap = (im, up = 0) => {
    const out = blank(im.width, im.height),
      d = im.data;
    let team = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] <= 127) continue;
      const c = magenta(d[i], d[i + 1], d[i + 2]) ? (team++, KEY[Math.min(5, step(d[i], d[i + 1], d[i + 2]) + up)]) : nearest(d[i], d[i + 1], d[i + 2]);
      out.data.set([c[0], c[1], c[2], 255], i);
    }
    return { im: out, team };
  };
  // the figure: its largest 8-connected cluster; specks, pale puffs and grey dust apart from it (v3 draws smoke and swooshes) go
  const clean = (im, least = 6) => {
    const w = im.width,
      h = im.height,
      seen = new Uint8Array(w * h),
      comps = [];
    for (let s = 0; s < w * h; s++) {
      if (seen[s] || !im.data[s * 4 + 3]) continue;
      const st = [s],
        comp = [];
      seen[s] = 1;
      while (st.length) {
        const q = st.pop();
        comp.push(q);
        const x = q % w,
          y = (q / w) | 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const X = x + dx,
              Y = y + dy,
              n = Y * w + X;
            if (X >= 0 && Y >= 0 && X < w && Y < h && !seen[n] && im.data[n * 4 + 3]) (seen[n] = 1), st.push(n);
          }
      }
      comps.push(comp);
    }
    comps.sort((a, b) => b.length - a.length);
    let dropped = 0;
    for (const comp of comps.slice(1)) {
      const share = (f) => comp.filter((q) => f(im.data[q * 4], im.data[q * 4 + 1], im.data[q * 4 + 2])).length / comp.length;
      const pale = share((r, g, b) => luma(r, g, b) > 150);
      const dust = share((r, g, b) => luma(r, g, b) > 50 && Math.max(r, g, b) - Math.min(r, g, b) < 16); // grey puffs off the feet
      // a piece a quarter the figure's size is part of it, come loose by a texel (a Hogvester's grey iron sledge off its chain)
      const big = comp.length * 4 >= comps[0].length;
      if (comp.length < least || (!big && (pale > 0.5 || dust > 0.5))) for (const q of comp) (im.data[q * 4 + 3] = 0), dropped++;
    }
    return dropped;
  };
  const bbox = (im) => {
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1,
      y1 = -1;
    for (let y = 0; y < im.height; y++)
      for (let x = 0; x < im.width; x++)
        if (im.data[at(im, x, y) + 3]) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y));
    return x1 < 0 ? null : { x0, y0, x1, y1 };
  };
  const blit = (dst, src, ox, oy, flip = false) => {
    for (let y = 0; y < src.height; y++)
      for (let x = 0; x < src.width; x++) {
        const s = at(src, flip ? src.width - 1 - x : x, y);
        if (!src.data[s + 3]) continue;
        const X = ox + x,
          Y = oy + y;
        if (X >= 0 && Y >= 0 && X < dst.width && Y < dst.height) dst.data.set(src.data.subarray(s, s + 4), at(dst, X, Y));
      }
  };
  const crop = (im, x0, y0, w, h) => {
    const out = blank(w, h);
    blit(out, im, -x0, -y0);
    return out;
  };
  // our sheet with its team paint (where side 1 differs from side 0) back on the placeholder, darkest to lightest, for
  // the sets the takes don't draw
  const own = (() => {
    const out = blank(o1.width, o1.height),
      d = o1.data,
      tc = new Map();
    out.data.set(d);
    for (let i = 0; i < d.length; i += 4)
      if (d[i + 3] && (d[i] !== o0.data[i] || d[i + 1] !== o0.data[i + 1] || d[i + 2] !== o0.data[i + 2])) tc.set((d[i] << 16) | (d[i + 1] << 8) | d[i + 2], luma(d[i], d[i + 1], d[i + 2]));
    const ranked = [...tc.entries()].sort((x, y) => x[1] - y[1]).map((e) => e[0]);
    for (let i = 0; i < d.length; i += 4) {
      const r = ranked.indexOf((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      if (d[i + 3] && tc.has((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]) && (d[i] !== o0.data[i] || d[i + 1] !== o0.data[i + 1] || d[i + 2] !== o0.data[i + 2]))
        out.data.set(KEY[Math.min(5, Math.floor((r / Math.max(1, ranked.length - 1)) * 5.99))], i);
    }
    return out;
  })();
  const doubled = (im) => {
    const out = blank(im.width * 2, im.height * 2);
    for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) out.data.set(im.data.subarray(at(im, x >> 1, y >> 1), at(im, x >> 1, y >> 1) + 4), at(out, x, y));
    return out;
  };
  const sheet = (cells, w, h) => {
    const c = document.createElement('canvas');
    c.width = w * cells[0].length;
    c.height = h * cells.length;
    const x = c.getContext('2d');
    cells.forEach((row, r) => row.forEach((im, i) => x.putImageData(im, i * w, r * h)));
    return c.toDataURL('image/png');
  };

  /** Our sprite's windows: the bounding boxes of its glass (lighting.ts PANE's two colours), 4-connected. */
  const ourPanes = (im) => {
    const { width: w, height: h, data: d } = im,
      glass = (j) => d[j * 4 + 3] && ((d[j * 4] === 0x3a && d[j * 4 + 1] === 0x3a && d[j * 4 + 2] === 0x52) || (d[j * 4] === 0x5a && d[j * 4 + 1] === 0x5a && d[j * 4 + 2] === 0x78)),
      seen = new Uint8Array(w * h),
      out = [];
    for (let j = 0; j < w * h; j++) {
      if (seen[j] || !glass(j)) continue;
      let [x0, y0, x1, y1] = [w, h, 0, 0];
      const st = [j];
      seen[j] = 1;
      while (st.length) {
        const k = st.pop(),
          x = k % w,
          y = (k / w) | 0;
        (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y));
        for (const n of [k - 1, k + 1, k - w, k + w])
          if (n >= 0 && n < w * h && Math.abs((n % w) - x) <= 1 && !seen[n] && glass(n)) (seen[n] = 1), st.push(n);
      }
      out.push([x0, y0, x1 - x0 + 1, y1 - y0 + 1]);
    }
    return out;
  };
  const isKey = (d, i) => d[i] === 255 && d[i + 1] === 0 && d[i + 2] >= 240 && d[i + 2] <= 245;
  if (job.kind === 'building') {
    const m = job.meta,
      W = m.w * 2,
      H = m.h * 2;
    const take = await load(job.take);
    matchValues(take);
    const { im, team } = snap(take);
    clean(im);
    // a one-texel ink line round the outer silhouette, as ours has (a take's edge is often lit stone against the ground)
    const ink = P.reduce((a, q) => (luma(q[0], q[1], q[2]) < luma(a[0], a[1], a[2]) ? q : a));
    const edge = [];
    for (let y = 0; y < im.height; y++)
      for (let x = 0; x < im.width; x++) {
        const i = at(im, x, y);
        if (!im.data[i + 3] || isKey(im.data, i)) continue;
        const open = (X, Y) => X < 0 || Y < 0 || X >= im.width || Y >= im.height || !im.data[at(im, X, Y) + 3];
        if (open(x - 1, y) || open(x + 1, y) || open(x, y - 1) || open(x, y + 1)) edge.push(i);
      }
    for (const i of edge) im.data.set([ink[0], ink[1], ink[2], 255], i);
    const g = bbox(im),
      ob = bbox(o1);
    // standing on our sprite's foot row, centred on its footprint (`lift` raises art drawn with ground under it)
    const out = blank(W, H),
      dx = Math.round(W / 2 - (g.x0 + g.x1 + 1) / 2),
      dy = ob.y1 * 2 + 1 - g.y1 + job.lift;
    blit(out, im, dx, dy);
    // A take's windows snap to dark stone and never glow at night, so they are re-leaded in our glass, a diamond
    // lattice, and light as ours do (lighting.ts PANE): the panes a building lists (prompts.json, x y w h on the sheet,
    // for a take drawn fresh), else our own sprite's, doubled (a take redrawn from ours keeps our layout)
    const panes = job.panes ?? ourPanes(o1).map(([x, y, w, h]) => [x * 2 + dx, y * 2 + dy, w * 2, h * 2]);
    for (const [x0, y0, w, h] of panes)
      for (let y = y0; y < y0 + h; y++)
        for (let x = x0; x < x0 + w; x++) {
          const i = (y * W + x) * 4,
            lead = (x + y) % 3 === 0 || (x - y + 99) % 3 === 0;
          if (out.data[i + 3] > 127 && !isKey(out.data, i)) [out.data[i], out.data[i + 1], out.data[i + 2]] = lead ? [0x3a, 0x3a, 0x52] : [0x5a, 0x5a, 0x78];
        }
    return { png: sheet([[out]], W, H), meta: { w: W, h: H }, report: { team, panes: panes.length, px: [g.x1 - g.x0 + 1, g.y1 - g.y0 + 1], ours: [ob.x1 - ob.x0 + 1, ob.y1 - ob.y0 + 1] } };
  }

  // a unit: rows S, SE, E, NE, N drawn, NW, W, SW mirrored; idle 1 | walk 4 | attack 4 | die 3 (| our other sets, doubled)
  const m = job.meta,
    fw = m.w,
    fh = m.h,
    W = fw * 2,
    H = fh * 2;
  const sets = m.sets.map((s) => (s.action === 'idle' ? { ...s, n: 1 } : s));
  const col0 = {};
  let c = 0;
  for (const s of m.sets) (col0[s.action] = c), (c += s.n);
  const report = {};
  const rows = [];
  for (let r = 0; r < 5; r++) {
    const D = job.dirs[r];
    const ours = crop(o1, 0, r * fh, fw, fh),
      ob = bbox(ours);
    const { im: idle0 } = snap(await load(D.idle), job.teamUp);
    clean(idle0);
    const gb = bbox(idle0);
    // where this facing's takes sit in the cell: the idle's feet on our foot row, centred on our figure
    const dx = Math.round(ob.x0 + ob.x1 + 1 - (gb.x0 + gb.x1 + 1) / 2),
      dy = ob.y1 * 2 + 1 - gb.y1;
    const foot = gb.y1 + dy;
    // (ox, oy): a clip's canvas against the idle's (v3 stores clips on a larger canvas, the start pose as frame 0)
    const place = (im, hold, ox = 0, oy = 0) => {
      const out = blank(W, H),
        b = bbox(im);
      blit(out, im, dx + ox, hold && b ? foot - b.y1 : dy + oy);
      return out;
    };
    const row = [];
    for (const s of sets) {
      if (s.action === 'idle') row.push(place(idle0, false));
      else if (['walk', 'attack', 'die'].includes(s.action) && D[s.action]) {
        const fr = D[s.action];
        const { im: f0 } = snap(await load(fr[0]), job.teamUp);
        clean(f0);
        const fb = bbox(f0),
          ox = Math.round((gb.x0 + gb.x1 - fb.x0 - fb.x1) / 2),
          oy = gb.y1 - fb.y1;
        // a v3 clip keeps its start pose as frame 0: walk and attack take the four after it, the death its last three
        const pick = s.action === 'die' ? [fr.length - 3, fr.length - 2, fr.length - 1] : [1, 2, 3, 4].map((i) => Math.min(fr.length - 1, i));
        let fx = 0;
        for (const i of pick.slice(0, s.n)) {
          const { im } = snap(await load(fr[i]), job.teamUp);
          fx += clean(im, s.action === 'die' ? 6 : job.islands && s.action === 'walk' ? Infinity : s.action === 'attack' ? job.rubble : 20); // loose arrows and rings in a stride or a shot go (the game shoots its own)
          row.push(place(im, s.action !== 'die', ox, oy));
        }
        report[`${s.action} ${r}`] = fx;
      } else
        for (let i = 0; i < s.n; i++) {
          // a set the takes didn't draw (or a missing clip): ours, doubled, on the same cell
          const mine = crop(own, (col0[s.action] + (s.action === 'idle' ? 0 : i)) * fw, r * fh, fw, fh);
          row.push(doubled(mine));
          report[`${s.action} ${r}`] = 'ours';
        }
    }
    rows.push(row);
  }
  // NW, W, SW: NE, E, SE mirrored
  for (const k of [3, 2, 1])
    rows.push(
      rows[k].map((im) => {
        const out = blank(W, H);
        blit(out, im, 0, 0, true);
        return out;
      }),
    );
  return { png: sheet(rows, W, H), meta: { key: m.key ?? job.id, variant: m.variant, fw: W, fh: H, cols: rows[0].length, rows: 8, sets }, report };
}
