#!/usr/bin/env node
/**
 * Two peoples' palettes as drawn, side by side, and what a recolour would do to them (round 13: the Night Elms read
 * as the Rimeswarm). For each people, every unit of its roster (artcheck.ts ROSTER) at all eight facings, standing in
 * the open on a real map, drawn by the real pipeline (unit shader, screen grade) at 1×, team paint left out (the
 * frame's alpha tags it: pixel/unitBatch.ts), ink (L* under 12) counted apart:
 *
 *  - the hue histogram in 30° bins (HSV hue; L*C* chroma under 5 counts as neutral), by area;
 *  - CIELAB lightness and chroma, median and quartiles;
 *  - the overlap: the share of each army's pixels in hue × chroma × lightness cells the other fills (≥ 0.5% of it);
 *  - the sprites' own colours (idle frames, before the grade) by area, each named by the palette constant that holds
 *    it (a `const NAME = [0x…]` in src/pixel), and which of them fill the shared cells.
 *
 * A variant recolours the sprites in the page before anything is baked (a palette remap, no code changed): each of
 * its constants' entries to a new hex, and colours derived from them (a lit hat, an outline) by the same CIELAB step.
 * It is measured and drawn the same way, so "overlap after" is as drawn. --sheet draws each palette strip and a mock
 * of three units a people at 3× on the Vale by day and at night.
 *
 *   node tools/audit/palette-split.mjs out/ --url http://localhost:5471 [--pair wild,rime] [--variants now,A,B,C]
 *     [--scenes vale-day,vale-night,vale-meld,winter-night] [--sheet sheet.png] [--md table.md]
 *
 * Scenes: vale-day, vale-night (the Elms in plain sight), vale-meld (the Elms in Shademeld, as their owner sees
 * them), winter-night. Writes `<out>/numbers.json` (everything) and `<out>/<scene>-<variant>.png` (each capture).
 */
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5471');
const [A, B] = opt('--pair', 'wild,rime').split(',');
const sheetPath = opt('--sheet', null);
const mdPath = opt('--md', null);
const SCENES = opt('--scenes', 'vale-day,vale-night,vale-meld,winter-night').split(',');
const out = args[0] ?? 'audit/palette-split';
mkdirSync(out, { recursive: true });

// ---------------------------------------------------------------- the proposals
// Each variant: per people, constant (`file:NAME`, as `scanConstants` keys them) → how its ramp moves, step by step:
// `h` a CIELAB hue in degrees, `c` a chroma or `cs` a scale on it, `dl` a lightness step or `ls` a scale on it; an
// array gives each step its own (null keeps it). Chroma comes off any colour the bake would repaint. `shade`
// recolours Shademeld (pixel/unitBatch.ts): [rim, body tint], 0–1.
const ASHEN = { h: 80, c: 5 };
const VARIANTS = {
  now: { label: 'Today (main)', wild: {}, rime: {} },
  // DISTINCTNESS.md rule 3: value parts them. The Elms pale and warm, the Swarm graphite with its violet in the mouth
  A: {
    label: 'A. Value: the Elms pale bark, moss, ash, silver; the Swarm graphite, violet only from a mouth',
    wild: {
      'elms/kit.ts:ASH': { ...ASHEN, dl: 8 },
      'elms/kit.ts:STONE': { h: 75, c: 5, dl: 6 },
      'elms/kit.ts:SKIN': { h: 60, c: 9, dl: 4 },
      'elms/kit.ts:LEATHER': { dl: 8 },
      // silver on an edge, lavender only in the deepest step
      'elms/kit.ts:MOON': [null, { h: 250, c: 4, dl: 14 }, { h: 250, c: 4, dl: 6 }, { h: 250, c: 3 }, { h: 250, c: 2 }],
      // the Mountain Gaunt: bark and moss, not grey stone
      'elms/beasts.ts:HIDE': { h: 65, c: 12, dl: 14 },
      'elms/beasts.ts:BOULDER': { h: 105, c: 8, dl: 6 },
      'elms/beasts.ts:OWL': { dl: 8 },
      'elms/foot.ts:GLOAM': { h: 60, c: 10, dl: 10 },
      'elms/foot.ts:DUSK': { ...ASHEN, dl: 22 },
      'elms/foot.ts:FELT': { ...ASHEN, dl: 16 },
      'elms/foot.ts:ROBE': { h: 70, c: 8, dl: 12 },
      'elms/foot.ts:COWL': { dl: 14 },
      'elms/foot.ts:BEARSKIN': { dl: 6 },
      'elms/riders.ts:GLOAM': { h: 110, c: 12, dl: 10 },
      'elms/riders.ts:SILVER': { h: 250, c: 2 },
      'elms/foot.ts:SILVER': { h: 250, c: 2 },
      'elms/folk.ts:SILVER': { h: 250, c: 2 },
      'elms/folk.ts:HOOD': { h: 105, c: 14, dl: 6 },
      'elms/folk.ts:BREECH': { h: 60, c: 8, dl: 6 },
      'elms/foot.ts:BREECH': { h: 60, c: 8, dl: 6 },
    },
    rime: {
      // graphite: the violet cast halved, a step darker; the bone plates a step down with it, ice and the glow kept
      'rimeUnits.ts:HIDE': { cs: 0.5, ls: 0.75 },
      'rimeKit.ts:CHITIN': { cs: 0.5, ls: 0.75 },
      'rimeUnits.ts:BONEW_HAND': { cs: 0.5, ls: 0.75 },
      'rimeUnits.ts:DEAD_HAND': { cs: 0.5, ls: 0.75 },
      'rimeUnits.ts:BONE': { cs: 0.6, ls: 0.8 },
      'rimeUnits.ts:FROST': { cs: 0.6, ls: 0.82 },
    },
    shade: [
      [0.8, 0.84, 0.86],
      [0.14, 0.17, 0.11],
    ],
  },
  // A's hues for the Elms at today's values, the Swarm as it is: is hue alone enough?
  B: {
    label: "B. Hue only: A's warm hues for the Elms at today's values; the Swarm unchanged",
    wild: {},
    rime: {},
  },
  // the other way round: the Elms keep the violet-greys and lavender, the Swarm goes slate, ice and bone
  C: {
    label: 'C. The Elms keep violet; the Swarm goes slate, ice and bone',
    wild: {},
    rime: {
      'rimeUnits.ts:HIDE': { h: 245, cs: 0.8 },
      'rimeKit.ts:CHITIN': { h: 245, cs: 0.8 },
      'rimeUnits.ts:BONEW_HAND': { h: 245, cs: 0.8 },
      'rimeUnits.ts:DEAD_HAND': { h: 245, cs: 0.8 },
      'rimeUnits.ts:BONE': { h: 90, c: 3 },
      'rimeUnits.ts:FROST': { h: 245 },
      'rimeUnits.ts:COLD': { h: 235 },
      'rimeKit.ts:GLOW': { h: 235 },
      'rimeKit.ts:SINEW': { h: 245, cs: 0.6 },
    },
  },
};
for (const [k, v] of Object.entries(VARIANTS.A.wild)) if (!Array.isArray(v) && v.h !== undefined) VARIANTS.B.wild[k] = { h: v.h, c: v.c };
const VAR = opt('--variants', Object.keys(VARIANTS).join(',')).split(',');

// ---------------------------------------------------------------- colour
const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const unlin = (c) => Math.round(255 * Math.max(0, Math.min(1, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)));
const fL = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
const fLi = (t) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
function lab(v) {
  const r = lin((v >> 16) & 255),
    g = lin((v >> 8) & 255),
    b = lin(v & 255);
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047,
    y = r * 0.2126 + g * 0.7152 + b * 0.0722,
    z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  return [116 * fL(y) - 16, 500 * (fL(x) - fL(y)), 200 * (fL(y) - fL(z))];
}
function fromLab([L, a, bb]) {
  const fy = (L + 16) / 116,
    x = fLi(fy + a / 500) * 0.95047,
    y = fLi(fy),
    z = fLi(fy - bb / 200) * 1.08883;
  const r = x * 3.2406 - y * 1.5372 - z * 0.4986,
    g = -x * 0.9689 + y * 1.8758 + z * 0.0415,
    b = x * 0.0557 - y * 0.204 + z * 1.057;
  return (unlin(r) << 16) | (unlin(g) << 8) | unlin(b);
}
const labC = new Map();
const labOf = (v) => {
  let l = labC.get(v);
  if (!l) labC.set(v, (l = lab(v)));
  return l;
};
const chroma = (v) => Math.hypot(labOf(v)[1], labOf(v)[2]);
function hue(v) {
  const r = (v >> 16) & 255,
    g = (v >> 8) & 255,
    b = v & 255,
    mx = Math.max(r, g, b),
    mn = Math.min(r, g, b),
    d = mx - mn;
  if (!d) return 0;
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
const hex = (v) => '#' + v.toString(16).padStart(6, '0');
// ink: the bake's outline (mwUnits teamOutline) and anything near black, which carries no hue a reader can use
const INK_L = 12;
const OUTLINE = 0x2a2018;
const NEUTRAL_C = 5;
// a cell: hue bin (12 of 30°, or neutral), chroma band, lightness band
const cell = (v) => {
  const L = labOf(v)[0],
    C = chroma(v);
  const h = C < NEUTRAL_C ? 'n' : Math.floor(hue(v) / 30);
  const cb = C < NEUTRAL_C ? 0 : C < 12 ? 1 : C < 25 ? 2 : 3;
  const lb = L < 25 ? 0 : L < 45 ? 1 : L < 65 ? 2 : 3;
  return `${h}|${cb}|${lb}`;
};

/** Pixel counts (Map colour → n) to the measures. */
function measure(counts, inkC = OUTLINE) {
  const isInk = (v) => {
    if (labOf(v)[0] < INK_L || v === inkC) return true;
    if (inkC < 0) return false;
    const p = labOf(v),
      q = labOf(inkC);
    return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 5;
  };
  let n = 0,
    ink = 0;
  const body = [];
  for (const [v, k] of counts) {
    if (isInk(v)) ink += k;
    else {
      body.push([v, k]);
      n += k;
    }
  }
  const hist = Array(13).fill(0);
  for (const [v, k] of body) hist[chroma(v) < NEUTRAL_C ? 12 : Math.floor(hue(v) / 30)] += k / n;
  const q = (f) => {
    const s = body.map(([v, k]) => [f(v), k]).sort((a, b) => a[0] - b[0]);
    const at = (p) => {
      let acc = 0;
      for (const [x, k] of s) if ((acc += k) >= p * n) return x;
      return s.at(-1)?.[0] ?? 0;
    };
    return {
      p25: +at(0.25).toFixed(1),
      med: +at(0.5).toFixed(1),
      p75: +at(0.75).toFixed(1),
    };
  };
  const cells = new Map();
  for (const [v, k] of body) cells.set(cell(v), (cells.get(cell(v)) ?? 0) + k / n);
  return {
    n,
    inkShare: ink / (n + ink),
    hist,
    L: q((v) => labOf(v)[0]),
    C: q(chroma),
    cells,
    body,
  };
}
const FLOOR = 0.005;
/** The share of a's pixels in cells b fills, and the histogram intersection. */
function overlap(a, b) {
  let ab = 0,
    ba = 0,
    inter = 0;
  for (const [c, s] of a.cells) if ((b.cells.get(c) ?? 0) >= FLOOR) ab += s;
  for (const [c, s] of b.cells) if ((a.cells.get(c) ?? 0) >= FLOOR) ba += s;
  for (const [c, s] of a.cells) inter += Math.min(s, b.cells.get(c) ?? 0);
  return { [`${A}In${B}`]: ab, [`${B}In${A}`]: ba, inter };
}

// ---------------------------------------------------------------- the palette constants, from the source
function scanConstants() {
  const byColour = new Map();
  const ramps = {};
  const walk = (d) =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.ts') ? [join(d, e.name)] : []));
  for (const file of walk('src/pixel')) {
    const src = readFileSync(file, 'utf8');
    const short = file.replace('src/pixel/', '');
    const re = /(?:\/\*\*((?:(?!\*\/)[^])*)\*\/\s*)?(?:export )?const ([A-Z][A-Z0-9_]*)(?:: Ramp)? = (\[[^\]]*\]|0x[0-9a-fA-F]{6})/g;
    for (const m of src.matchAll(re)) {
      const hexes = [...m[3].matchAll(/0x([0-9a-fA-F]{6})/g)].map((h) => parseInt(h[1], 16));
      if (!hexes.length || hexes.length !== (m[3].match(/,/g)?.length ?? 0) + 1) continue;
      const name = `${short}:${m[2]}`;
      const note = (m[1] ?? '')
        .replace(/\s*\*\s*/g, ' ')
        .trim()
        .split(/[.:(]/)[0]
        .slice(0, 70);
      ramps[name] = { hexes, note };
      hexes.forEach((v, i) => {
        if (!byColour.has(v)) byColour.set(v, []);
        byColour.get(v).push(`${name}[${i}]`);
      });
    }
  }
  return { byColour, ramps };
}
const { byColour, ramps } = scanConstants();
const owner = (f) => (f === 'wild' ? /^(elms\/|wildUnits|dollUnits|doll\.)/ : f === 'rime' ? /^rime/ : new RegExp(`^${f}`));
/** The constant a colour comes from, preferring the people's own files. */
function nameOf(v, f) {
  const all = byColour.get(v) ?? [];
  const mine = all.filter((n) => owner(f).test(n));
  return (mine.length ? mine : all).slice(0, 2).join(', ') || null;
}

/** Inside the bake's repaints (ART-BIBLE "Pipeline rules"): no strong red (side 0 turns it cyan), no saturated blue-teal (sides 2–7 dye it). */
function bakeSafe(v) {
  const r = (v >> 16) & 255,
    g = (v >> 8) & 255,
    b = v & 255,
    mx = Math.max(r, g, b),
    sat = mx ? (mx - Math.min(r, g, b)) / mx : 0,
    h = hue(v);
  return !(r > 1.45 * g && r > 1.45 * b && r > 90) && !(sat >= 0.3 && mx >= 31 && h >= 165 && h <= 245);
}
/** A constant's new ramp under a variant's spec. */
function moved(hexes, spec) {
  return hexes.map((v, i) => {
    const sp = Array.isArray(spec) ? spec[i] : spec;
    if (!sp) return v;
    const [L, a, b] = labOf(v);
    const L1 = Math.max(2, Math.min(98, (sp.ls ?? 1) * L + (sp.dl ?? 0)));
    let C1 = sp.c ?? Math.hypot(a, b) * (sp.cs ?? 1);
    const h1 = sp.h === undefined ? Math.atan2(b, a) : (sp.h * Math.PI) / 180;
    let out = fromLab([L1, C1 * Math.cos(h1), C1 * Math.sin(h1)]);
    while (!bakeSafe(out) && C1 > 0.5) out = fromLab([L1, (C1 *= 0.9) * Math.cos(h1), C1 * Math.sin(h1)]);
    return out;
  });
}
/** Every constant a variant changes, with its old and new ramp. */
function changes(variant) {
  const res = [];
  for (const f of [A, B])
    for (const [name, spec] of Object.entries(VARIANTS[variant]?.[f] ?? {})) {
      const r = ramps[name];
      if (!r) throw new Error(`no constant ${name}`);
      res.push({
        f,
        name,
        note: r.note,
        from: r.hexes,
        to: moved(r.hexes, spec),
      });
    }
  return res;
}
/** A variant's remap for one people: every colour its sprites use → its new colour. */
function remapFor(variant, f, colours) {
  const exact = new Map();
  for (const c of changes(variant)) if (c.f === f) c.from.forEach((v, i) => exact.set(v, c.to[i]));
  if (!exact.size) return [];
  // a derived colour (a lit edge, a tinted outline, a dither's blend) follows the step of the nearest of this
  // people's constant colours, if that one moved
  const own = [...byColour].filter(([, ns]) => ns.some((n) => owner(f).test(n))).map(([v]) => v);
  const map = [];
  for (const v of colours) {
    if (exact.has(v)) {
      map.push([v, exact.get(v)]);
      continue;
    }
    if (byColour.has(v)) continue;
    let best = null,
      bd = 10;
    const p = labOf(v);
    for (const u of own) {
      const q = labOf(u),
        d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      if (d < bd) ((bd = d), (best = u));
    }
    if (best === null || !exact.has(best)) continue;
    const q = labOf(best),
      t = labOf(exact.get(best));
    map.push([v, fromLab([p[0] + t[0] - q[0], p[1] + t[1] - q[1], p[2] + t[2] - q[2]])]);
  }
  return map;
}

// the eight seats' paint (pixel/palette.ts TEAM_RAMPS, the four middle steps), and the colour-blind set's own five
const SEATS = [
  ['blue', ['#24386a', '#38569a', '#5072b8', '#6e8ed0']],
  ['red', ['#5c0d0b', '#8c1712', '#b8261b', '#d9482f']],
  ['lemon', ['#6a580a', '#a08a10', '#cdb41a', '#ead436']],
  ['emerald', ['#145e30', '#208644', '#30b660', '#54d27e']],
  ['violet', ['#34165e', '#4e2288', '#6a34b0', '#8c56cc']],
  ['amber', ['#6e3b00', '#a35900', '#d07c00', '#e9a31c']],
  ['magenta', ['#5e1448', '#8c206e', '#b63494', '#d85cb6']],
  ['teal', ['#0a424a', '#106a76', '#18a4b0', '#3cc4cc']],
  ['cb lime', ['#516c39', '#7fa95a', '#a7da79', '#bcea92']],
  ['cb violet', ['#341467', '#491999', '#5b20bd', '#9d61f1']],
  ['cb rose', ['#754245', '#b4656b', '#e5848a', '#ffa6ab']],
  ['cb wine', ['#4a0d30', '#6c0a47', '#860c58', '#c25a90']],
  ['cb cyan', ['#1d7174', '#2bb0b4', '#46e3e8', '#71f1f6']],
];
/**
 * teamcheck's ΔE, before the grade: for each unit, the body colours making up at least 3% of it, and how near any comes
 * to a seat's paint. The worst unit per seat (teamcheck's bar is 20, judged graded: run it on any real change).
 */
function teamRisk(per, map) {
  const m = new Map(map);
  const out = {};
  for (const [seat, steps] of SEATS) {
    let worst = { dE: 1e9 };
    for (const [k, cs] of Object.entries(per)) {
      const body = Object.entries(cs)
        .map(([c, n]) => [m.get(+c) ?? +c, n])
        .filter(([v]) => v !== OUTLINE && labOf(v)[0] >= INK_L);
      const tot = body.reduce((s, [, n]) => s + n, 0);
      for (const [v, n] of body) {
        if (n < tot * 0.03) continue;
        for (const t of steps) {
          const p = labOf(v),
            q = labOf(parseInt(t.slice(1), 16)),
            d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
          if (d < worst.dE) worst = { dE: +d.toFixed(1), unit: k, colour: hex(v) };
        }
      }
    }
    out[seat] = worst;
  }
  return out;
}

// ---------------------------------------------------------------- the page
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const browser = await chromium.launch({
  executablePath: exe,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'],
});

async function open(map) {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (err) => console.error('pageerror:', err.message));
  await p.routeWebSocket(/./, () => {});
  // a match neither people is in, so none of their sprites is baked before the remap
  await p.goto(`${base}/?play=1&f=crown&e=horn&d=easy&seed=7&map=${map}`);
  await p.waitForFunction(() => window.game && window.game.hud, null, {
    timeout: 120000,
  });
  return p;
}

/** The sprites' own colours: idle frames at every facing (by area), and every colour any frame uses. */
async function inventory(p) {
  return p.evaluate(
    async (peoples) => {
      const S = await import('/src/pixel/sprites.ts');
      const { ROSTER } = await import('/src/pixel/artcheck.ts');
      const { isTeam } = await import('/src/pixel/Pix.ts');
      const { FRAMES } = await import('/src/pixel/mwUnits.ts');
      const res = {};
      for (const f of peoples) {
        const idle = {},
          any = new Set(),
          per = {};
        for (const k of ROSTER[f]) {
          const e0 = S.unitFrames(f, k, 0),
            e1 = S.unitFrames(f, k, 1);
          let col = 0;
          for (const s of e0.spec.frames ?? FRAMES) {
            if (s.action === 'idle') break;
            col += s.n;
          }
          const mine = (per[k] = {});
          e0.frames.forEach((row, r) =>
            row.forEach((px, i) => {
              const q = e1.frames[r]?.[i];
              for (let j = 0; j < px.px.length; j++) {
                const v = px.px[j];
                if (!v || isTeam(v & 0xffffff) || (q && q.px[j] !== v)) continue;
                const c = v & 0xffffff;
                any.add(c);
                if (i === col) {
                  idle[c] = (idle[c] ?? 0) + 1;
                  mine[c] = (mine[c] ?? 0) + 1;
                }
              }
            }),
          );
        }
        res[f] = { idle, any: [...any], per };
      }
      return res;
    },
    [A, B],
  );
}

/** Recolour the sprites (seats 0 and 1, every frame) before they're baked; team paint untouched. */
async function recolour(p, maps) {
  return p.evaluate(
    async ([maps]) => {
      const S = await import('/src/pixel/sprites.ts');
      const { ROSTER } = await import('/src/pixel/artcheck.ts');
      const { isTeam } = await import('/src/pixel/Pix.ts');
      let n = 0;
      for (const [f, pairs] of Object.entries(maps)) {
        if (!pairs.length) continue;
        const m = new Map(pairs);
        // side 0's baked sheet, in place: its team paint is the texels at alpha 254 and stays as it is (recolouring
        // the frames instead would part them from the copies the bake compares to find that paint)
        for (const k of ROSTER[f]) {
          const sh = S.unitSheet(f, k, 0);
          const ctx = sh.canvas.getContext('2d'),
            id = ctx.getImageData(0, 0, sh.canvas.width, sh.canvas.height),
            d = id.data;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] !== 255) continue;
            const to = m.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
            if (to === undefined) continue;
            d[i] = (to >> 16) & 255;
            d[i + 1] = (to >> 8) & 255;
            d[i + 2] = to & 255;
            n++;
          }
          ctx.putImageData(id, 0, 0);
          sh.tex.needsUpdate = true;
        }
      }
      return n;
    },
    [maps],
  );
}

/**
 * One scene: each people's roster in a block of 8 facings × its units on open ground, all on side 0, drawn at 1×;
 * the frame's unit pixels (alpha 0: the body; team paint is tagged ≈12) read back as graded. With `mock`, three units
 * a people side by side at 3×.
 */
async function scene(p, light, meld, mock, shade) {
  const info = await p.evaluate(
    async ([peoples, light, meld, mock]) => {
      const { ROSTER } = await import('/src/pixel/artcheck.ts');
      const g = game;
      g.revealMap(true);
      if (light === 'night') {
        g.time = 360 + 45 + 60;
        g.weather.tick(0);
      }
      g.rig.r.setScale(1);
      g.rig.zoom = 1;
      const N = g.map.w ?? 256;
      const W = (t) => t * 2 + 1;
      const halls = g.entities.filter((e) => e.kind === 'building' && e.team < 8).map((b) => [b.tx, b.tz]);
      // an open block of tiles, away from every building and from blocks already taken
      const taken = [];
      const spot = (TW, TH) => {
        let best = null;
        for (let tz = 8; tz + TH < N - 8; tz += 3)
          for (let tx = 8; tx + TW < N - 8; tx += 3) {
            const cx = tx + TW / 2,
              cz = tz + TH / 2;
            if (halls.some(([x, z]) => Math.abs(x - cx) < TW / 2 + 16 && Math.abs(z - cz) < TH / 2 + 16)) continue;
            if (taken.some(([x, z]) => Math.abs(x - cx) < 130 && Math.abs(z - cz) < 75)) continue;
            let bad = 0;
            for (let z = 0; z < TH; z += 1) for (let x = 0; x < TW; x += 1) if (!g.map.landFree(tx + x, tz + z)) bad++;
            if (!best || bad < best.bad) best = { tx, tz, bad, cx, cz };
          }
        taken.push([best.cx, best.cz]);
        return best;
      };
      const mine = new Set();
      const blocks = {};
      // each unit on a clear tile (no tree or rock a tile either side, two behind, one in front: nothing hides it
      // or shades it as a crown would), the nearest ones to the block's middle, 3 × 3.5 tiles apart, all in one view
      const clear = (tx, tz) => {
        for (let dz = -2; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!g.map.landFree(tx + dx, tz + dz)) return false;
        return true;
      };
      for (const f of peoples) {
        const keys = ROSTER[f];
        const b = spot(56, 32);
        const cand = [];
        for (let dz = -28; dz <= 28; dz++)
          for (let dx = -50; dx <= 50; dx++) if (clear(Math.round(b.cx + dx), Math.round(b.cz + dz))) cand.push([Math.round(b.cx + dx), Math.round(b.cz + dz)]);
        cand.sort((p, q) => Math.hypot(p[0] - b.cx, (p[1] - b.cz) * 1.6) - Math.hypot(q[0] - b.cx, (q[1] - b.cz) * 1.6));
        const at = [];
        for (const c of cand) {
          if (at.length >= keys.length * 8) break;
          if (at.some(([x, z]) => Math.abs(x - c[0]) < 3 && Math.abs(z - c[1]) < 3.5)) continue;
          at.push(c);
        }
        blocks[f] = { ...b, ids: [], placed: at.length };
        keys.forEach((k, i) => {
          for (let r = 0; r < 8; r++) {
            const t = at[i * 8 + r];
            if (!t) continue;
            const u = g.spawnUnit(k, 0, f, W(t[0]), W(t[1]), (r * Math.PI) / 4);
            mine.add(u);
            blocks[f].ids.push(u.id);
          }
        });
      }
      let trio = null;
      if (mock) {
        const b = spot(24, 8);
        trio = { ...b, ids: [] };
        mock.forEach(([f, k], i) => {
          const u = g.spawnUnit(k, 0, f, W(b.tx + 3 + i * 3 + (i >= mock.length / 2 ? 1 : 0)), W(b.tz + 5), Math.PI * 0.25);
          mine.add(u);
          trio.ids.push(u.id);
        });
      }
      // everyone else off the field (the hall's workers, critters)
      for (const e of g.entities) if (e.kind === 'unit' && !mine.has(e)) ((e.pos.x = 3), (e.pos.z = 3));
      window.__blocks = blocks;
      window.__trio = trio;
      window.__meld = meld;
      return {
        blocks: Object.fromEntries(
          Object.entries(blocks).map(([f, b]) => [
            f,
            {
              tx: b.tx,
              tz: b.tz,
              bad: b.bad,
              placed: b.placed,
              wanted: ROSTER[f].length * 8,
            },
          ]),
        ),
        trio: trio && { tx: trio.tx, tz: trio.tz, bad: trio.bad },
      };
    },
    [[A, B], light, meld, mock],
  );
  // a moment for them to stand, then held still; in plain sight unless it's the Shademeld scene
  await p.waitForTimeout(600);
  let now = false;
  // a few frames run (a unit spawned while paused is never posed, so never drawn), then held still
  const hold = (melded) => {
    now = melded;
    return p.evaluate(
      async ([shade, melded]) => {
        const g = game;
        // (Shademeld and woods cover both read revealUntil: a blow's moment in plain sight)
        for (const e of g.entities)
          if (e.kind === 'unit' && e.faction === 'wild') {
            e.stillAt = melded ? -1e6 : g.time + 1e6;
            e.revealUntil = melded ? -1 : g.time + 1e6;
          }
        g.setPaused(false);
        await new Promise((ok) => {
          let n = 0;
          const tick = () => (++n >= 12 ? ok() : requestAnimationFrame(tick));
          requestAnimationFrame(tick);
        });
        g.setPaused(true);
        // a variant's Shademeld: the unit shader's rim and body tint swapped in its source
        if (shade) {
          const v3 = (c) => `vec3(${c.map((x) => x.toFixed(2)).join(', ')})`;
          g.renderer.scene.traverse((o) => {
            const m = o.material;
            if (!m?.fragmentShader?.includes('vec4(0.62, 0.54, 0.86, 1.0)')) return;
            m.fragmentShader = m.fragmentShader
              .replace('vec4(0.62, 0.54, 0.86, 1.0)', `vec4(${v3(shade[0]).slice(5, -1)}, 1.0)`)
              .replace('vec3(0.12, 0.10, 0.22)', v3(shade[1]));
            m.needsUpdate = true;
          });
        }
      },
      [shade, melded],
    );
  };
  await hold(false);
  // (mode 'record' keeps where the team paint is, for a Shademeld capture, which draws the paint untagged: 'use')
  const grab = async (ids, scale, pad, f = '', mode = '') => {
    await p.evaluate(
      ([ids, scale]) => {
        const g = game;
        const us = g.entities.filter((e) => ids.includes(e.id));
        const x = us.reduce((s, u) => s + u.pos.x, 0) / us.length,
          z = us.reduce((s, u) => s + u.pos.z, 0) / us.length;
        g.rig.r.setScale(scale);
        g.rig.zoom = scale;
        g.view.terrain.paintAll();
        g.rig.jumpTo(x, z);
      },
      [ids, scale],
    );
    for (let tries = 0; ; tries++) {
      await p.waitForTimeout(1500);
      const r = await p.evaluate(
        async ([ids, pad, f, mode]) => {
          const g = game,
            R = g.renderer,
            gl = R.renderer,
            THREE = await import(
              performance
                .getEntriesByType('resource')
                .map((e) => e.name)
                .find((n) => /deps\/three\.js/.test(n))
            );
          const w = R.rtW,
            h = R.rtH,
            s = R.scale;
          const rt = new Uint8Array(w * h * 4);
          gl.readRenderTargetPixels(R.rt, 0, 0, w, h, rt);
          // the blit, vignette off, into a target of our own
          const W = w * s,
            H = h * s;
          const tgt = new THREE.WebGLRenderTarget(W, H, {
            magFilter: THREE.NearestFilter,
            minFilter: THREE.NearestFilter,
          });
          const u = R.blitMat.uniforms,
            vig = u.uVig.value;
          u.uVig.value = 0;
          gl.setRenderTarget(tgt);
          gl.render(R.blitScene, R.blitCam);
          const gr = new Uint8Array(W * H * 4);
          gl.readRenderTargetPixels(tgt, 0, 0, W, H, gr);
          gl.setRenderTarget(null);
          u.uVig.value = vig;
          tgt.dispose();
          // where the units stand on screen (art px, top-down)
          const v = g.camera.position.clone();
          const at = g.entities
            .filter((e) => ids.includes(e.id))
            .map((e) => {
              v.set(e.pos.x, e.pos.y, e.pos.z).project(g.camera);
              return [Math.round((v.x * 0.5 + 0.5) * w), Math.round((-v.y * 0.5 + 0.5) * h)];
            });
          const x0 = Math.max(0, Math.min(...at.map((a) => a[0])) - pad[0]),
            x1 = Math.min(w, Math.max(...at.map((a) => a[0])) + pad[0]),
            y0 = Math.max(0, Math.min(...at.map((a) => a[1])) - pad[1]),
            y1 = Math.min(h, Math.max(...at.map((a) => a[1])) + pad[2]);
          const counts = {},
            ground = {},
            ring = {};
          let team = 0;
          window.__tm ??= {};
          if (mode === 'record') __tm[f] = new Set();
          const unitAt = (x, y) => x >= 0 && y >= 0 && x < w && y < h && rt[((h - 1 - y) * w + x) * 4 + 3] <= 16;
          for (let y = y0; y < y1; y++)
            for (let x = x0; x < x1; x++) {
              const j = ((h - 1 - y) * w + x) * 4,
                a = rt[j + 3];
              if (a > 16) {
                // the open ground they stand on (one art pixel in three), for how far each army stands off it
                if (a === 255 && (x + y) % 3 === 0) {
                  const k = ((H - 1 - (y * s + (s >> 1))) * W + x * s + (s >> 1)) * 4;
                  const c = (gr[k] << 16) | (gr[k + 1] << 8) | gr[k + 2];
                  ground[c] = (ground[c] ?? 0) + 1;
                }
                continue;
              }
              if (mode === 'record' && a >= 9) __tm[f].add(j);
              if (a >= 9 || (mode === 'use' && __tm[f].has(j))) {
                team++;
                continue;
              }
              // the graded colour at this art pixel's centre
              const k = ((H - 1 - (y * s + (s >> 1))) * W + x * s + (s >> 1)) * 4;
              const c = (gr[k] << 16) | (gr[k + 1] << 8) | gr[k + 2];
              counts[c] = (counts[c] ?? 0) + 1;
              // the silhouette's edge, where the outline is: its commonest colour is this light's ink
              if (!unitAt(x - 1, y) || !unitAt(x + 1, y) || !unitAt(x, y - 1) || !unitAt(x, y + 1)) ring[c] = (ring[c] ?? 0) + 1;
            }
          // the region as shown, graded, top-down RGBA (for the capture PNG and the mock)
          const cw = (x1 - x0) * s,
            ch = (y1 - y0) * s;
          const img = new Uint8ClampedArray(cw * ch * 4);
          for (let y = 0; y < ch; y++)
            for (let x = 0; x < cw; x++) {
              const k = ((H - 1 - (y0 * s + y)) * W + x0 * s + x) * 4,
                d = (y * cw + x) * 4;
              img[d] = gr[k];
              img[d + 1] = gr[k + 1];
              img[d + 2] = gr[k + 2];
              img[d + 3] = 255;
            }
          const cv = document.createElement('canvas');
          cv.width = cw;
          cv.height = ch;
          cv.getContext('2d').putImageData(new ImageData(img, cw, ch), 0, 0);
          let anyUnit = 0;
          for (let i = 3; i < rt.length; i += 4) if (rt[i] <= 16) anyUnit++;
          const dbg = { n: at.length, x0, x1, y0, y1, w, h, s, anyUnit, dead: g.entities.filter((e) => ids.includes(e.id) && e.dead).length };
          return { counts, ground, ring, team, dbg, png: cv.toDataURL() };
        },
        [ids, pad, f, mode],
      );
      // (a frame read before the units are drawn comes back empty: wait for the next)
      if (Object.keys(r.counts).length || tries >= 4) return r;
      await hold(now);
      console.error(`  empty capture (${f || "mock"} ${mode}), again`, JSON.stringify(r.dbg));
    }
  };
  const res = {};
  for (const f of [A, B]) {
    const ids = await p.evaluate((f) => __blocks[f].ids, f);
    if (meld) {
      await grab(ids, 1, [30, 70, 10], f, 'record');
      await hold(true);
      res[f] = await grab(ids, 1, [30, 70, 10], f, 'use');
      // (the rim is the meld's edge, not ink: only the near-black counts as ink here)
      res[f].ring = { [-1]: 1 };
      await hold(false);
    } else res[f] = await grab(ids, 1, [30, 70, 10]);
  }
  if (mock) res.mock = await grab(await p.evaluate(() => __trio.ids), 3, [24, 52, 8]);
  return { info, res };
}

const pngOut = (path, dataUrl) => writeFileSync(path, Buffer.from(dataUrl.split(',')[1], 'base64'));
const SCENE = {
  'vale-day': ['vale', 'day', false],
  'vale-night': ['vale', 'night', false],
  'vale-meld': ['vale', 'night', true],
  'winter-night': ['winter', 'night', false],
};
// the mock's three units a people
const MOCK = [
  [A, 'melee'],
  [A, 'cavalry'],
  [A, 'caster'],
  [B, 'melee'],
  [B, 'ranged'],
  [B, 'cavalry'],
];

const numbers = { pair: [A, B], raw: {}, scenes: {}, variants: {} };
let inv = null;
for (const variant of VAR) {
  numbers.variants[variant] = { label: VARIANTS[variant].label, scenes: {} };
  for (const sc of SCENES) {
    const [map, light, meld] = SCENE[sc];
    let p, info, res, changed, maps;
    // (a page whose frames stop coming back, as under a busy GPU, is loaded again)
    for (let tries = 0; ; tries++) {
      p = await open(map);
      if (!inv) {
        inv = await inventory(p);
        for (const f of [A, B]) numbers.raw[f] = inv[f];
      }
      maps = Object.fromEntries([A, B].map((f) => [f, remapFor(variant, f, inv[f].any)]));
      changed = await recolour(p, maps);
      const mock = sc === 'vale-day' || sc === 'vale-night' ? MOCK : null;
      ({ info, res } = await scene(p, light, meld, mock, VARIANTS[variant].shade ?? null));
      const ok = [A, B].every((f) => Object.keys(res[f].counts).length) && (!mock || Object.keys(res.mock.counts).length);
      if (ok || tries >= 2) break;
      console.error(`  ${variant} ${sc}: an empty capture, loading again`);
      await p.close();
    }
    if (variant === 'now' || changed) numbers.variants[variant].maps = maps;
    numbers.variants[variant].scenes[sc] = {
      info,
      counts: Object.fromEntries([A, B].map((f) => [f, res[f].counts])),
      ink: Object.fromEntries([A, B].map((f) => [f, Number(Object.entries(res[f].ring).sort((a, b) => b[1] - a[1])[0][0])])),
      team: Object.fromEntries([A, B].map((f) => [f, res[f].team])),
      ground: Object.fromEntries([A, B].map((f) => [f, res[f].ground])),
    };
    for (const f of [A, B]) pngOut(join(out, `${sc}-${variant}-${f}.png`), res[f].png);
    if (res.mock) pngOut(join(out, `mock-${sc}-${variant}.png`), res.mock.png);
    console.log(
      `${variant} ${sc}: recoloured ${changed} px; ${[A, B].map((f) => `${f} ${Object.values(res[f].counts).reduce((s, n) => s + n, 0)} px (team ${res[f].team})`).join(', ')}`,
    );
    await p.close();
  }
}

// ---------------------------------------------------------------- the numbers
const toMap = (o) => new Map(Object.entries(o).map(([k, n]) => [Number(k), n]));
const BIN = [...Array(12)].map((_, i) => `${i * 30}°`).concat('grey');
const pct = (x) => `${(x * 100).toFixed(0)}%`;
/** Idle colour counts under a remap, each new colour remembering the constant its first source came from. */
function remapped(counts, map, f) {
  const m = new Map(map),
    o = new Map(),
    src = new Map();
  for (const [c, n] of Object.entries(counts)) {
    const v = m.get(+c) ?? +c;
    o.set(v, (o.get(v) ?? 0) + n);
    if (!src.has(v)) src.set(v, nameOf(+c, f) ?? `(derived, ${hex(+c)})`);
  }
  return { counts: o, src };
}
const summary = {};
const lines = [
  '# Palette split: the numbers',
  '',
  `Made by tools/audit/palette-split.mjs. Overlap: the share of one army's non-ink pixels in hue (30°) × chroma × lightness cells the other fills with at least ${FLOOR * 100}% of its own.`,
  '',
];
const drawn = [
  '## As drawn (1×, real grade, team paint and ink left out)',
  '',
  `| variant | scene | ${A} in ${B}'s cells | ${B} in ${A}'s | intersection | ${A} L* (C*) | ${B} L* (C*) | ground L* | ${A} sinks | ${B} sinks |`,
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
];
const hist = [
  '## Hue histograms (% of non-ink pixels, HSV hue in 30° bins; grey is chroma under 5)',
  '',
  `| variant | where | people | ${BIN.join(' | ')} |`,
  `| --- | --- | --- | ${BIN.map(() => '---').join(' | ')} |`,
];
const sprite = [];
const consts = [];
const risk = [
  '## Team colour, before the grade',
  '',
  "Each unit's body colours of 3% or more against each seat's paint, ungraded: the nearest (CIELAB ΔE76). teamcheck judges the same graded with a bar of 20, and today's art passes it, so today's numbers are the baseline: what matters is a seat a proposal brings nearer.",
  '',
  '| variant | people | seats under 20, ungraded | brought nearer than today |',
  '| --- | --- | --- | --- |',
];
for (const [variant, V] of Object.entries(numbers.variants)) {
  const maps = V.maps ?? { [A]: [], [B]: [] };
  const S = (summary[variant] = {
    label: V.label,
    raw: {},
    scenes: {},
    risk: {},
    changes: changes(variant).map((c) => ({
      ...c,
      from: c.from.map(hex),
      to: c.to.map(hex),
    })),
  });
  const raw = {};
  for (const f of [A, B]) {
    const r = remapped(numbers.raw[f].idle, maps[f], f);
    raw[f] = { ...measure(r.counts), src: r.src };
  }
  const rawO = overlap(raw[A], raw[B]);
  S.raw.overlap = rawO;
  sprite.push(
    `### ${V.label}`,
    '',
    `Sprite colours (idle frames, every facing, before the grade): ${A} in ${B}'s cells ${pct(rawO[`${A}In${B}`])}, ${B} in ${A}'s ${pct(rawO[`${B}In${A}`])}.`,
    '',
  );
  for (const f of [A, B]) {
    const m = raw[f],
      o = raw[f === A ? B : A];
    const top = m.body
      .slice()
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
    const cul = m.body
      .filter(([v]) => (o.cells.get(cell(v)) ?? 0) >= FLOOR)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
    S.raw[f] = {
      L: m.L,
      C: m.C,
      hist: m.hist,
      strip: m.body.map(([v, k]) => [v, k / m.n]),
      top: top.map(([v, k]) => [hex(v), k / m.n, m.src.get(v)]),
      culprits: cul.map(([v, k]) => [hex(v), k / m.n, m.src.get(v)]),
    };
    sprite.push(`**${f}**: L* ${m.L.med} (${m.L.p25}–${m.L.p75}), C* ${m.C.med} (${m.C.p25}–${m.C.p75})`, '');
    sprite.push(`- top 8 by area: ${top.map(([v, k]) => `\`${hex(v)}\` ${pct(k / m.n)} ${m.src.get(v)}`).join('; ')}`);
    sprite.push(`- in the other's cells, worst: ${cul.map(([v, k]) => `\`${hex(v)}\` ${((k / m.n) * 100).toFixed(1)}% ${m.src.get(v)}`).join('; ')}`, '');
    hist.push(`| ${variant} | sprites | ${f} | ${m.hist.map((x) => (x * 100).toFixed(0)).join(' | ')} |`);
    const t = teamRisk(numbers.raw[f].per, maps[f]);
    S.risk[f] = t;
    // what a proposal brings nearer a seat than today, under the bar (today's art passes teamcheck graded, so the
    // ungraded nearness of today is the baseline, not a failure)
    const was = summary.now?.risk[f];
    const nearer = was ? Object.entries(t).filter(([s, x]) => x.dE < 20 && x.dE < was[s].dE - 1) : [];
    risk.push(
      `| ${variant} | ${f} | ${
        Object.entries(t)
          .filter(([, x]) => x.dE < 20)
          .map(([s, x]) => `${s} ${x.dE}`)
          .join(', ') || 'none'
      } | ${variant === 'now' ? '(today)' : nearer.map(([s, x]) => `${s} ${was[s].dE} → ${x.dE} (${x.unit} \`${x.colour}\`)`).join(', ') || 'none'} |`,
    );
  }
  for (const [sc, Sc] of Object.entries(V.scenes)) {
    const m = Object.fromEntries([A, B].map((f) => [f, measure(toMap(Sc.counts[f]), Sc.ink[f])]));
    const o = overlap(m[A], m[B]);
    // how far each army stands off the ground it's on: the ground's median L*, and the share of the army's pixels
    // within 8 L* of it (what sinks into the ground by value)
    const gr = Object.fromEntries([A, B].map((f) => [f, measure(toMap(Sc.ground?.[f] ?? {}), -1).L.med]));
    const sinks = (f) => m[f].body.reduce((s, [v, k]) => s + (Math.abs(labOf(v)[0] - gr[f]) < 8 ? k : 0), 0) / m[f].n;
    S.scenes[sc] = {
      overlap: o,
      ...Object.fromEntries([A, B].map((f) => [f, { L: m[f].L, C: m[f].C, hist: m[f].hist, inkShare: m[f].inkShare, groundL: gr[f], sinks: sinks(f) }])),
    };
    drawn.push(
      `| ${variant} | ${sc} | ${pct(o[`${A}In${B}`])} | ${pct(o[`${B}In${A}`])} | ${pct(o.inter)} | ${m[A].L.med} (${m[A].C.med}) | ${m[B].L.med} (${m[B].C.med}) | ${gr[A]}, ${gr[B]} | ${pct(sinks(A))} | ${pct(sinks(B))} |`,
    );
    for (const f of [A, B]) hist.push(`| ${variant} | ${sc} | ${f} | ${m[f].hist.map((x) => (x * 100).toFixed(0)).join(' | ')} |`);
  }
  if (S.changes.length) {
    consts.push(`### ${V.label}`, '', '| people | constant | what it paints | today | proposed |', '| --- | --- | --- | --- | --- |');
    for (const c of S.changes) consts.push(`| ${c.f} | \`${c.name}\` | ${c.note} | ${c.from.join(' ')} | ${c.to.join(' ')} |`);
    if (VARIANTS[variant].shade)
      consts.push(
        `| ${A} | \`unitBatch.ts\` Shademeld rim, body tint | the owner's view of a hidden Elm | vec3(0.62, 0.54, 0.86), vec3(0.12, 0.10, 0.22) | ${VARIANTS[variant].shade.map((c) => `vec3(${c.join(', ')})`).join(', ')} |`,
      );
    consts.push('');
  }
}
const md = [
  ...lines,
  ...drawn,
  '',
  ...risk,
  '',
  '## Sprite colours by variant',
  '',
  ...sprite,
  '## Constants each variant moves',
  '',
  ...consts,
  ...hist,
  '',
].join('\n');
writeFileSync(
  join(out, 'numbers.json'),
  JSON.stringify(
    {
      summary,
      raw: numbers.raw,
      // each scene's drawn colours (colour → pixels) and its ink, to see which cells the overlap sits in
      drawn: Object.fromEntries(
        Object.entries(numbers.variants).map(([k, v]) => [k, Object.fromEntries(Object.entries(v.scenes).map(([s, x]) => [s, { counts: x.counts, ink: x.ink }]))]),
      ),
      maps: Object.fromEntries(
        Object.entries(numbers.variants).map(([k, v]) => [
          k,
          v.maps && Object.fromEntries(Object.entries(v.maps).map(([f, m]) => [f, m.map(([a, b]) => [hex(a), hex(b)])])),
        ]),
      ),
      info: Object.fromEntries(
        Object.entries(numbers.variants).map(([k, v]) => [k, Object.fromEntries(Object.entries(v.scenes).map(([s, x]) => [s, x.info]))]),
      ),
    },
    null,
    1,
  ),
);
if (mdPath) writeFileSync(mdPath, md);
console.log(drawn.join('\n') + '\n\n' + risk.join('\n'));

// ---------------------------------------------------------------- the sheet
if (sheetPath) {
  const rows = Object.entries(summary).map(([variant, S]) => {
    const img = (n) => {
      try {
        return 'data:image/png;base64,' + readFileSync(join(out, `mock-${n}-${variant}.png`)).toString('base64');
      } catch {
        return null;
      }
    };
    const ov = Object.entries(S.scenes)
      .map(([sc, x]) => `${sc} ${pct(x.overlap[`${A}In${B}`])} / ${pct(x.overlap[`${B}In${A}`])}`)
      .join('   ');
    const strip = (f) =>
      S.raw[f].strip
        .slice()
        .sort((a, b) => b[1] - a[1])
        .slice(0, 40)
        .sort((a, b) => labOf(a[0])[0] - labOf(b[0])[0])
        .map(([v, s]) => [hex(v), s]);
    return {
      label: S.label,
      ov,
      L: [A, B].map((f) => `${f} L* ${S.scenes['vale-day']?.[f].L.med ?? S.raw[f].L.med}`).join(', '),
      strips: [A, B].map((f) => [f, strip(f)]),
      day: img('vale-day'),
      night: img('vale-night'),
    };
  });
  const p = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  const url = await p.evaluate(
    async ([rows, A, B]) => {
      const load = (src) =>
        new Promise((ok) => {
          if (!src) return ok(null);
          const i = new Image();
          i.onload = () => ok(i);
          i.src = src;
        });
      for (const r of rows) [r.dayI, r.nightI] = await Promise.all([load(r.day), load(r.night)]);
      const W = 1960,
        PAD = 16,
        half = (W - PAD * 3) / 2;
      const fit = (i) => (i ? Math.min(1, half / i.width) : 1);
      const rowH = rows.map((r) => 64 + 2 * 34 + 12 + Math.max(...[r.dayI, r.nightI].map((i) => (i ? i.height * fit(i) : 0))) + 28);
      const cv = document.createElement('canvas');
      cv.width = W;
      cv.height = 70 + rowH.reduce((s, h) => s + h, 0);
      const c = cv.getContext('2d');
      c.fillStyle = '#14110e';
      c.fillRect(0, 0, cv.width, cv.height);
      c.fillStyle = '#d6be82';
      c.font = 'bold 22px sans-serif';
      c.fillText(`Palette split: the Night Elms (${A}) and the Rimeswarm (${B})`, PAD, 30);
      c.font = '14px sans-serif';
      c.fillStyle = '#b8aa8a';
      c.fillText(
        `Strips: each army's 40 commonest sprite colours (idle, every facing, team paint and ink left out), width by area, dark to light. Mocks: ${A} Clause Druid, Hauntress, Talion | ${B} Rimeling, Hydrolisk, Lurcher, at 3× on the Vale; day left, night right. Overlap: ${A} in ${B}'s cells / ${B} in ${A}'s.`,
        PAD,
        54,
      );
      let y = 70;
      rows.forEach((r, ri) => {
        c.fillStyle = '#d6be82';
        c.font = 'bold 17px sans-serif';
        c.fillText(r.label, PAD, y + 22);
        c.font = '13px sans-serif';
        c.fillStyle = '#b8aa8a';
        c.fillText(`overlap as drawn: ${r.ov}`, PAD, y + 44);
        let sy = y + 56;
        for (const [f, strip] of r.strips) {
          c.fillStyle = '#b8aa8a';
          c.fillText(f, PAD, sy + 20);
          const x0 = PAD + 50,
            sw = W - x0 - PAD,
            tot = strip.reduce((s, [, k]) => s + k, 0);
          let x = x0;
          for (const [h, k] of strip) {
            const w = (k / tot) * sw;
            c.fillStyle = h;
            c.fillRect(Math.round(x), sy, Math.ceil(w), 28);
            x += w;
          }
          sy += 34;
        }
        sy += 12;
        [r.dayI, r.nightI].forEach((i, k) => {
          if (!i) return;
          c.imageSmoothingEnabled = false;
          const s = fit(i);
          c.drawImage(i, PAD + k * (half + PAD), sy, i.width * s, i.height * s);
        });
        y += rowH[ri];
        c.fillStyle = '#3a3226';
        c.fillRect(PAD, y - 10, W - 2 * PAD, 1);
      });
      return cv.toDataURL();
    },
    [rows, A, B],
  );
  pngOut(sheetPath, url);
  console.log(sheetPath);
}
await browser.close();
