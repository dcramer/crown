#!/usr/bin/env node
/**
 * Every unit's HUD portrait, as the player sees it: a skirmish per people, each unit it raises given to
 * the player (`game.gift`, so a Company squad comes whole), selected alone, and its `.portrait` canvas
 * read back at rest. One sheet per people (and one of them all) at 1× and 2×.
 *
 *   node tools/audit/portraits.mjs out/ [--url http://localhost:5271] [--f horn,rime,well,coin] [--team 0]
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
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5271');
const peoples = opt('--f', 'horn,rime,well,coin').split(',');
const team = Number(opt('--team', '0'));
const out = args[0] ?? 'audit/portraits';
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;

// what each people raises past its buildings' train lists (summoned, borrowed, packed, called down)
const EXTRA = { horn: ['borrowed'], rime: ['cavalry', 'sapper', 'hand'], well: ['colossus'], coin: [] };
// (buildingDef gives every people the base Refinery's and Castle's lists: those are the Gnash's and the Empire's alone)
const OWN = { hogvester: 'horn', longbow: 'crown' };

const browser = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const all = [];
for (const f of peoples) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.error(`[${f}] page error: ${e.message}`));
  await page.goto(`${base}/?play=1&f=${f}&e=crown&d=easy&seed=7`);
  await page.waitForFunction(() => window.game && window.input && document.querySelector('#hud, .hud'), null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  const shots = await page.evaluate(
    async ({ f, extra, own, team }) => {
      const D = await import('/src/core/defs.ts');
      const g = window.game;
      const keys = [];
      for (const b of Object.keys(D.BUILDINGS)) for (const k of D.buildingDef(f, b).trains ?? []) if (!keys.includes(k) && (own[k] ?? f) === f) keys.push(k);
      for (const k of extra) if (!keys.includes(k)) keys.push(k);
      const hall = g.players[team].buildings?.[0] ?? g.entities.find((e) => e.team === team && e.kind === 'building');
      const x = hall ? hall.pos.x + 6 : 128,
        z = hall ? hall.pos.z + 6 : 128;
      const res = [];
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      for (const k of keys) {
        let men;
        try {
          men = g.gift(k, team, x, z);
        } catch (e) {
          res.push({ key: k, err: String(e) });
          continue;
        }
        const u = men[0];
        // (a Company squad selects whole, and shows as tiles: the portrait shows its lead alone)
        if (men.length > 1) {
          for (const e of g.selection) e.setSelected(false);
          g.selection = [u];
          u.setSelected(true);
          window.input.onSelectionChange();
        } else window.input.setSelection([u]);
        await wait(450);
        const c = document.querySelector('.portrait canvas');
        res.push({ key: k, name: u.name, url: c ? c.toDataURL('image/png') : null });
        window.input.setSelection([]);
      }
      return res;
    },
    { f, extra: EXTRA[f] ?? [], own: OWN, team },
  );
  // and the whole HUD with the people's champion selected, as proof the portrait sits in the real panel
  await page.evaluate((f) => {
    const g = window.game;
    const champ = g.entities.find((e) => e.kind === 'unit' && e.team === g.localTeam && ['oldtusk', 'hild', 'councillor', 'captain', 'lionknight', 'warden'].includes(e.key));
    if (champ) window.input.setSelection([champ]);
  }, f);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${f}-hud.png` });
  for (const s of shots) {
    if (s.err || !s.url) console.error(`[${f}] ${s.key}: ${s.err ?? 'no portrait'}`);
    else writeFileSync(`${out}/${f}-${s.key}.png`, Buffer.from(s.url.split(',')[1], 'base64'));
  }
  all.push({ f, shots: shots.filter((s) => s.url) });
  await page.close();
}

// the sheets: a row per people, each portrait at 2× with its name under it
const page = await browser.newPage();
const sheet = await page.evaluate(async (rows) => {
  const S = 2,
    W = 112 * S,
    H = 104 * S,
    pad = 12,
    lab = 22;
  const cols = Math.max(...rows.map((r) => r.shots.length));
  const c = document.createElement('canvas');
  c.width = pad + cols * (W + pad);
  c.height = pad + rows.length * (H + lab + pad);
  const x = c.getContext('2d');
  x.fillStyle = '#16140f';
  x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingEnabled = false;
  x.font = '13px monospace';
  x.fillStyle = '#c8b890';
  for (let r = 0; r < rows.length; r++)
    for (let i = 0; i < rows[r].shots.length; i++) {
      const s = rows[r].shots[i];
      const img = new Image();
      img.src = s.url;
      await img.decode();
      const px = pad + i * (W + pad),
        py = pad + r * (H + lab + pad);
      x.drawImage(img, px, py, W, H);
      x.fillText(`${s.name}`.slice(0, 28), px, py + H + 15);
    }
  return c.toDataURL('image/png');
}, all);
writeFileSync(`${out}/sheet.png`, Buffer.from(sheet.split(',')[1], 'base64'));
console.log(`ok ${all.map((r) => `${r.f} ${r.shots.length}`).join(', ')} → ${out}/sheet.png`);
await browser.close();
