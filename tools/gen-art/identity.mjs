#!/usr/bin/env node
/**
 * The identity checks (docs/factions/IDENTITY.md §7) for one people's generated art, read from public/gen/ through the
 * game's own loaders on a dev server:
 *
 *   node tools/gen-art/identity.mjs --people coin [--url http://localhost:5317] [out/]
 *
 * Writes to out/ (default docs/art/production/identity/<people>/):
 * - `units.png`: every unit's first look (a squad's first man, a crewed gun's gun) on one ground line at true screen
 *   size at camera scale 4 (each 1× pixel 4 screen pixels), facing south and side-on, with its ladder row;
 * - `buildings.png`, `icons.png`: the buildings on one ground line, and the command-card icons as the HUD draws them;
 * - `report.md`: the ladder table (step, target and measured height × length and mass at 1×, pass or fail) and the
 *   silhouette pairs over 70% (idle filled black, aligned at the feet, intersection over union).
 * Targets come from IDENTITY.md itself (§1's table for units, each sheet's building table), so it stays their one owner.
 */
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const people = opt('--people', 'coin');
const url = opt('--url', 'http://localhost:5317');
const out = args[0] ?? `docs/art/production/identity/${people}`;
mkdirSync(out, { recursive: true });

// ---- the targets, from IDENTITY.md
const here = new URL('.', import.meta.url).pathname;
const doc = readFileSync(`${here}../../docs/factions/IDENTITY.md`, 'utf8').split('\n');
const PEOPLE = { Empire: 'crown', Company: 'coin', Gnash: 'horn', 'Night Elms': 'wild', Council: 'well', Rimeswarm: 'rime' };
const cells = (l) => l.split('|').slice(1, -1).map((c) => c.trim());
const ladder = []; // { name, step, h, l }
// each step's band: every people's rows of that step on the §1 ladder, widened by a tenth (the coordinator's ruling,
// 2026-12-09: the sheet's own H × L is guidance; the band and the step order are the gate)
const band = {};
const sheetUnits = {}; // name -> key
const sheetBuildings = {}; // key -> { w, h, archetype }
{
  let i = doc.findIndex((l) => /^\| People \| S \| M \| L \| XL \| H \|/.test(l));
  const steps = cells(doc[i]).slice(1);
  for (i += 2; doc[i]?.startsWith('|'); i++) {
    const [who, ...cols] = cells(doc[i]);
    cols.forEach((c, s) => {
      for (const m of c.matchAll(/([^,]+?)\s+(\d+)×(\d+)/g)) {
        const b = (band[steps[s]] ??= { h0: 1e9, h1: 0, l0: 1e9, l1: 0 });
        (b.h0 = Math.min(b.h0, +m[2])), (b.h1 = Math.max(b.h1, +m[2])), (b.l0 = Math.min(b.l0, +m[3])), (b.l1 = Math.max(b.l1, +m[3]));
        if (PEOPLE[who] === people) ladder.push({ name: m[1].trim(), step: steps[s], h: +m[2], l: +m[3] });
      }
    });
  }
  let f = null, table = null;
  for (const l of doc) {
    const h = /^## .*\(`(\w+)`\)/.exec(l);
    if (h) f = h[1];
    if (l.startsWith('### ')) table = l.slice(4);
    if (f !== people || !l.startsWith('| ') || l.startsWith('| Unit') || l.startsWith('| Building')) continue;
    const c = cells(l);
    const key = /\(`(\w+)`/.exec(c[0])?.[1];
    if (!key) continue;
    if (table === 'Units') sheetUnits[c[0].split(' (`')[0].trim()] = key;
    if (table === 'Buildings') {
      const m = /(\d+)\s*×\s*(\d+)/.exec(c[3]);
      if (m) sheetBuildings[key] = { w: +m[1], h: +m[2], archetype: c[1] };
    }
  }
}

const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
await p.goto(`${url}/?gallery=pixel`);
const r = await p.evaluate(measure, { people, ladder, band, sheetUnits, sheetBuildings });
await b.close();
for (const [k, v] of Object.entries(r.png)) writeFileSync(`${out}/${k}.png`, Buffer.from(v.split(',')[1], 'base64'));
writeFileSync(`${out}/report.md`, r.md);
console.log(r.md);
console.log(`wrote ${out}/{units,buildings,icons}.png and report.md`);

/** Runs in the page: no closures. */
async function measure({ people, ladder, band, sheetUnits, sheetBuildings }) {
  const G = await import('/src/pixel/genArt.ts');
  const { Pix } = await import('/src/pixel/Pix.ts');
  const D = await import('/src/core/defs.ts');
  const I = await import('/src/ui/icons.ts');
  await G.preloadGen();
  await I.bakeGlyphs?.();
  const base = `/gen/${people}/`;
  const meta = await (await fetch(base + 'meta.json')).json();
  const norm = (s) => s.toLowerCase().replace(/[^a-z ]/g, '').trim();
  const nameOf = (k) => D.UNIT_NAMES[people]?.[k] ?? k;

  // ---- units: each key's first look (a crewed gun's gun, else the squad's first man)
  const looks = {};
  for (const u of Object.values(meta.units)) (looks[u.key] ??= []).push(u.variant);
  const FACE = ['gun', 'gun0', '', 'm0', '1'];
  const face = (vs) => FACE.find((v) => vs.includes(v)) ?? vs[0];
  // a ladder row's key: by the sheet's own name for it, else the game's
  const keyOf = (name) => {
    const n = norm(name);
    for (const [s, k] of Object.entries(sheetUnits)) if (norm(s).startsWith(n) || n.startsWith(norm(s))) return k;
    for (const [k, s] of Object.entries(D.UNIT_NAMES[people] ?? {})) if (norm(s).includes(n) || n.includes(norm(s))) return k;
    return null;
  };
  const target = {};
  for (const t of ladder) {
    const k = keyOf(t.name);
    if (k && !target[k]) target[k] = t;
  }
  const RANK = { S: 0, M: 1, L: 2, XL: 3, H: 4 };
  const mask = (px, w, h) => {
    let x0 = w, x1 = -1, y0 = h, y1 = -1, n = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (px[y * w + x]) (n++, x < x0 && (x0 = x), x > x1 && (x1 = x), y < y0 && (y0 = y), y > y1 && (y1 = y));
    // the body's top: the first row at least 5 texels across (2.5 px at 1×). A held weapon above the head, a bow's
    // stave or a lance, is reach, not height (the coordinator, 2026-12-09, on the Empire's Longbowman)
    let yb = y0;
    for (let y = y0, k = 0; y <= y1; y++, k = 0) {
      for (let x = x0; x <= x1; x++) k += px[y * w + x] ? 1 : 0;
      if (k >= 5) break;
      yb = y + 1;
    }
    return { x0, x1, y0, y1, n, w: x1 - x0 + 1, h: y1 - y0 + 1, body: y1 - yb + 1, px, W: w };
  };
  // giants on two legs, measured like a man (the coordinator's ruling on the Galvanic Colossus, 2026-12-10; the Woken Oak)
  const ON_FOOT = { well: ['colossus'], wild: ['treant'] }[people] ?? [];
  // a flier the sheet draws front-on, its wings out flat, measured by its span and its front (the Night Owl, 2026-12-10)
  const FRONT_ON = { wild: ['scout'] }[people] ?? [];
  const units = [];
  for (const [k, vs] of Object.entries(looks)) {
    const v = face(vs);
    const g = G.genUnit(people, k, v);
    if (!g) continue;
    let c = 0, idle = 0;
    for (const s of g.sets) (s.action === 'idle' && (idle = c)), (c += s.n);
    const fr = (row) => g.frames[row][idle];
    const S = mask(fr(0).px, fr(0).w, fr(0).h), E = mask(fr(2).px, fr(2).w, fr(2).h);
    units.push({ k, v, name: nameOf(k), t: target[k], S, E, pS: fr(0), pE: fr(2), crew: vs.filter((x) => x !== v) });
  }
  units.sort((a, b) => (RANK[a.t?.step] ?? 9) - (RANK[b.t?.step] ?? 9) || (a.t?.h ?? 0) * (a.t?.l ?? 0) - (b.t?.h ?? 0) * (b.t?.l ?? 0));
  // at 1×: the gen art is 2× density
  for (const u of units) {
    u.h = Math.max(u.S.body, u.E.body) / 2;
    u.reach = Math.max(u.S.h, u.E.h) / 2;
    const side = FRONT_ON.includes(u.k) ? u.S : u.E;
    u.l = side.w / 2;
    u.mass = Math.round(side.n / 4);
    const t = u.t;
    u.fails = [];
    if (!t) u.fails.push('no ladder row');
    else if (band[t.step] && t.step !== 'H') {
      const b = band[t.step];
      const lo = (v) => Math.floor(v * 0.9),
        hi = (v) => Math.ceil(v * 1.1);
      if (u.h < lo(b.h0) || u.h > hi(b.h1)) u.fails.push(`height ${u.h} outside ${t.step}'s ${lo(b.h0)}–${hi(b.h1)}`);
      // (a man on foot is graded by height alone: his length is whatever his weapon reaches; so is a walking giant)
      if (t.step !== 'S' && !ON_FOOT.includes(u.k) && (u.l < lo(b.l0) || u.l > hi(b.l1))) u.fails.push(`length ${u.l} outside ${t.step}'s ${lo(b.l0)}–${hi(b.l1)}`);
    }
  }
  // the step is the size: nothing of a lower step outsizes (in mass) anything of a higher one; heroes stand apart
  for (const a of units)
    for (const b of units) {
      const ra = RANK[a.t?.step], rb = RANK[b.t?.step];
      if (ra === undefined || rb === undefined || ra >= rb || ra === 4 || rb === 4) continue;
      if (a.mass > b.mass) a.fails.push(`outweighs ${b.name} (${a.t.step} ${a.mass} > ${b.t.step} ${b.mass})`);
    }

  // ---- silhouette overlap: idle filled, aligned at the feet and the figure's middle
  const iou = (a, b) => {
    const ax = (a.x0 + a.x1) / 2, bx = (b.x0 + b.x1) / 2;
    let inter = 0;
    for (let y = a.y0; y <= a.y1; y++)
      for (let x = a.x0; x <= a.x1; x++) {
        if (!a.px[y * a.W + x]) continue;
        const by = y - a.y1 + b.y1, bxx = Math.round(x - ax + bx);
        if (by >= b.y0 && by <= b.y1 && bxx >= b.x0 && bxx <= b.x1 && b.px[by * b.W + bxx]) inter++;
      }
    return inter / (a.n + b.n - inter);
  };
  const pairs = (items, facings) => {
    const o = [];
    for (let i = 0; i < items.length; i++)
      for (let j = i + 1; j < items.length; j++) {
        let best = 0, at = '';
        for (const f of facings) {
          const v = iou(items[i][f], items[j][f]);
          if (v > best) (best = v), (at = f);
        }
        o.push({ a: items[i].name, b: items[j].name, v: best, at });
      }
    return o.sort((x, y) => y.v - x.v);
  };
  const uPairs = pairs(units, ['S', 'E']);

  // ---- buildings: each key's first look
  const bl = [];
  for (const [id, m] of Object.entries(meta.buildings)) {
    const [k, n, stage] = id.split('-');
    if (n !== '0' && bl.some((x) => x.k === k)) continue;
    if (stage) continue;
    const im = new Image();
    im.src = `${base}${id}.png`;
    await im.decode();
    const c = document.createElement('canvas');
    (c.width = m.w), (c.height = m.h);
    const x = c.getContext('2d');
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, m.w, m.h).data;
    const pix = new Pix(m.w, m.h);
    for (let j = 0; j < m.w * m.h; j++) if (d[j * 4 + 3] > 127) pix.px[j] = 0x1000000 | (d[j * 4] << 16) | (d[j * 4 + 1] << 8) | d[j * 4 + 2];
    const M = mask(pix.px, m.w, m.h);
    const t = sheetBuildings[k];
    const w1 = M.w / (m.d ?? 2), h1 = M.h / (m.d ?? 2);
    const fails = [];
    if (!t) fails.push('no sheet row');
    else {
      if (Math.abs(w1 - t.w) > Math.max(3, t.w * 0.1)) fails.push(`width ${w1} (${t.w})`);
      if (Math.abs(h1 - t.h) > Math.max(3, t.h * 0.12)) fails.push(`height ${h1} (${t.h})`);
    }
    bl.push({ k, name: D.BUILDING_NAMES[people]?.[k] ?? k, pix, M, B: M, t, w: w1, h: h1, fails });
  }
  const ORDER = ['hall', 'keep', 'castle', 'farm', 'mineworks', 'refinery', 'leywell', 'barracks', 'stables', 'workshop', 'aviary', 'smith', 'mill', 'arcane', 'chapel', 'tower', 'guardtower', 'cannontower', 'wall'];
  bl.sort((a, b) => (ORDER.indexOf(a.k) + 99) % 99 - (ORDER.indexOf(b.k) + 99) % 99);
  const bPairs = pairs(bl, ['B']);

  // ---- plates
  const font = '12px sans-serif';
  const plate = (w, h) => {
    const c = document.createElement('canvas');
    (c.width = w), (c.height = h);
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.fillStyle = '#404e2c';
    x.fillRect(0, 0, w, h);
    x.font = font;
    return [c, x];
  };
  const K = 2; // gen px -> screen px: 4 per 1× pixel, camera scale 4
  const crop = (pix, M) => {
    const c = pix.toCanvas(0);
    const o = document.createElement('canvas');
    (o.width = M.w), (o.height = M.h);
    o.getContext('2d').drawImage(c, -M.x0, -M.y0);
    return o;
  };
  const lineup = (items, draw, label) => {
    const gap = 28;
    const W = 40 + items.reduce((s, it) => s + Math.max(draw(it).reduce((a, c) => a + c.width * K + 6, 0), 110) + gap, 0);
    const Hmax = Math.max(...items.map((it) => Math.max(...draw(it).map((c) => c.height)))) * K;
    const [c, x] = plate(W, Hmax + 100);
    const base = Hmax + 40;
    // a man's height (18 px at 1×) and a house's (26)
    x.strokeStyle = '#6e7850';
    x.setLineDash([6, 6]);
    for (const hh of [18, 26]) (x.beginPath(), x.moveTo(0, base - hh * 4), x.lineTo(W, base - hh * 4), x.stroke());
    x.setLineDash([]);
    x.fillStyle = '#9aa07a';
    x.fillText('a man (18)', 4, base - 18 * 4 - 4);
    x.fillText('a house (26)', 4, base - 26 * 4 - 4);
    let at = 40;
    for (const it of items) {
      const cs = draw(it);
      let xx = at;
      for (const cv of cs) (x.drawImage(cv, xx, base - cv.height * K, cv.width * K, cv.height * K), (xx += cv.width * K + 6));
      const lines = label(it);
      lines.forEach(([t, col], i) => ((x.fillStyle = col), x.fillText(t, at, base + 18 + i * 15)));
      at += Math.max(xx - at, 110) + gap;
    }
    return c.toDataURL('image/png');
  };
  const ok = '#d8e8b0', bad = '#ff8a6a', dim = '#c8bc98';
  const unitsPng = lineup(
    units,
    (u) => [crop(u.pS, u.S), crop(u.pE, u.E)],
    (u) => [
      [`${u.name}`, '#f0e6c8'],
      [`${u.t?.step ?? '?'} ${u.h}${u.reach - u.h >= 1 ? '↑' + u.reach : ''}×${u.l} (${u.t ? u.t.h + '×' + u.t.l : '–'}) m${u.mass}`, dim],
      [u.fails.length ? u.fails[0] : 'pass', u.fails.length ? bad : ok],
    ],
  );
  const buildingsPng = lineup(
    bl,
    (b) => [crop(b.pix, b.M)],
    (b) => [
      [b.name, '#f0e6c8'],
      [`${b.w}×${b.h} (${b.t ? b.t.w + '×' + b.t.h : '–'})`, dim],
      [b.fails.length ? b.fails[0] : 'pass', b.fails.length ? bad : ok],
    ],
  );
  // icons as the command card draws them, on the HUD's own ground
  const ikeys = [...units.map((u) => ['unit', u.k, u.name]), ...bl.map((b) => ['building', b.k, b.name])];
  const per = 10, cw = 96, ch = 104;
  const [ic, ix] = plate(per * cw + 16, Math.ceil(ikeys.length / per) * ch + 16);
  ix.fillStyle = '#1b1712';
  ix.fillRect(0, 0, ic.width, ic.height);
  for (let i = 0; i < ikeys.length; i++) {
    const [kind, k, name] = ikeys[i];
    const im = new Image();
    im.src = I.cmdIcon(kind, k, people, 0, 'lg');
    await im.decode();
    const x0 = 8 + (i % per) * cw, y0 = 8 + Math.floor(i / per) * ch;
    ix.drawImage(im, x0 + (cw - 64) / 2, y0);
    ix.fillStyle = '#d8c9a3';
    ix.font = '10px sans-serif';
    ix.fillText(name.slice(0, 16), x0 + 2, y0 + 80);
  }

  // ---- the report
  const pct = (v) => `${Math.round(v * 100)}%`;
  let md = `# Identity checks: \`${people}\`\n\nMeasured at 1× from \`public/gen/${people}/\` by \`tools/gen-art/identity.mjs\`; targets from IDENTITY.md.\n\n`;
  md += `## Units on the ladder\n\nHeight is the taller of the south and side-on idle, measured on the body: a held weapon above the head (a bow's stave, a lance) is reach, shown apart; length and mass (pixels at 1×) side-on. Pass: height (and, off foot, length) inside its step's band (every people's rows of that step on the ladder, a tenth either side; heroes stand apart), and no outweighing a higher step. The sheet's own H × L is guidance, not a gate.\n\n`;
  md += `| Unit | Look | Step | Target H × L | Measured H × L | Mass | Result |\n|---|---|---|---|---|---|---|\n`;
  for (const u of units)
    md += `| ${u.name} | \`${u.k}${u.v ? '-' + u.v : ''}\` | ${u.t?.step ?? '–'} | ${u.t ? u.t.h + ' × ' + u.t.l : '–'} | ${u.h} × ${u.l}${u.reach - u.h >= 1 ? ` (reach ${u.reach})` : ''} | ${u.mass} | ${u.fails.length ? '**fail**: ' + u.fails.join('; ') : 'pass'} |\n`;
  md += `\n## Buildings\n\nPass: width within 10% (3 px) of the sheet's, height within 12%.\n\n| Building | Archetype | Target W × H | Measured W × H | Result |\n|---|---|---|---|---|\n`;
  for (const b of bl) md += `| ${b.name} | ${b.t?.archetype ?? '–'} | ${b.t ? b.t.w + ' × ' + b.t.h : '–'} | ${b.w} × ${b.h} | ${b.fails.length ? '**fail**: ' + b.fails.join('; ') : 'pass'} |\n`;
  const over = (ps) => ps.filter((x) => x.v > 0.7);
  const listPairs = (ps) => ps.map((x) => `| ${x.a} | ${x.b} | ${pct(x.v)} | ${x.at === 'S' ? 'south' : x.at === 'E' ? 'side-on' : ''} |`).join('\n');
  md += `\n## Silhouettes\n\nIdle filled black, aligned at the feet and the figure's middle; intersection over union, the worse of facing south and side-on. A squad's other men aren't compared with its first.\n\n`;
  md += `**Units over 70%:** ${over(uPairs).length || 'none'}. Closest pairs:\n\n| A | B | Overlap | Facing |\n|---|---|---|---|\n${listPairs(uPairs.slice(0, Math.max(5, over(uPairs).length)))}\n\n`;
  md += `**Buildings over 70%:** ${over(bPairs).length || 'none'}. Closest pairs:\n\n| A | B | Overlap | |\n|---|---|---|---|\n${listPairs(bPairs.slice(0, Math.max(5, over(bPairs).length)))}\n`;
  const uf = units.filter((u) => u.fails.length).length, bf = bl.filter((b) => b.fails.length).length;
  md += `\n**Summary:** units ${units.length - uf}/${units.length} on the ladder, buildings ${bl.length - bf}/${bl.length}; silhouette pairs over 70%: ${over(uPairs).length} units, ${over(bPairs).length} buildings.\n`;
  return { md, png: { units: unitsPng, buildings: buildingsPng, icons: ic.toDataURL('image/png') } };
}
