#!/usr/bin/env node
/**
 * Every HUD icon on the command card's own slot, in each state a player sees it: every glyph ready, disabled
 * (a reason in the tooltip), short of gold and charging; then each people's units as card buttons and as
 * selection chips (lg and sm). One screen per page, so a weak glyph or a sliver of a unit shows at a glance.
 *
 *   node tools/audit/icon-sheet.mjs http://127.0.0.1:5272 <out dir> [crown horn …]
 *
 * Writes `<out>/glyphs.png` and `<out>/units-<people>.png`.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
const [url, out, ...peoples] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader'] });
const all = peoples.length ? peoples : ['crown', 'horn', 'wild', 'well', 'rime', 'coin'];

for (const [i, f] of all.entries()) {
  const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  page.on('pageerror', (e) => console.error(`${f}: ${e.message}`));
  await page.goto(`${url}/?play=1&f=${f}&e=crown&d=easy`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.game && window.game.time > 0.5, null, { timeout: 120_000 });
  const shot = async (name, html) => {
    await page.evaluate((html) => {
      document.querySelector('.icon-sheet')?.remove();
      const d = document.createElement('div');
      d.className = 'hud icon-sheet';
      d.style.cssText = 'position:fixed;inset:0;z-index:9999;overflow:hidden;padding:16px;background:var(--board,#2a2018);display:flex;flex-wrap:wrap;gap:10px 14px;align-content:flex-start;font:14px "Alegreya Sans",sans-serif;color:#d8ccaa';
      d.innerHTML = html;
      document.body.appendChild(d);
    }, html);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/${name}.png` });
  };
  const data = await page.evaluate(async (f) => {
    const icons = await import('/src/ui/icons.ts');
    const D = await import('/src/core/defs.ts');
    const team = window.game.localTeam;
    const units = [];
    const add = (k) => {
      for (const u of D.buildingDef(f, k).trains ?? []) if (!units.includes(u)) units.push(u);
      for (const u of D.buildingDef(f, k).upgradesTo ?? []) add(u);
    };
    for (const k of ['hall', ...D.BUILD_MENU[f].basic, ...D.BUILD_MENU[f].advanced]) add(k);
    return {
      glyphs: icons.glyphNames().map((n) => [n, icons.glyph(n)]),
      units: units.map((k) => [D.UNIT_NAMES[f][k], icons.cmdIcon('unit', k, f, team, 'lg'), icons.cmdIcon('unit', k, f, team, 'sm')]),
    };
  }, f);
  const cell = (label, body) => `<div style="display:flex;flex-direction:column;align-items:center;gap:3px;width:${body.w}px"><div style="display:flex;gap:8px">${body.html}</div><small style="max-width:${body.w}px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${label}</small></div>`;
  const btn = (src, cls = '', extra = '') => `<button class="cmd ${cls}" style="width:72px;height:72px;--cd:${cls.includes('cooling') ? 0.4 : 0}"><img src="${src}"/><kbd>K</kbd>${extra}</button>`;
  if (i === 0)
    await shot(
      'glyphs',
      data.glyphs.map(([n, src]) => cell(n, { w: 236, html: btn(src) + btn(src, 'disabled') + btn(src, 'cooling') })).join(''),
    );
  await shot(
    `units-${f}`,
    data.units
      .map(([n, lg, sm]) =>
        cell(n, {
          w: 290,
          html:
            btn(lg) +
            btn(lg, 'disabled') +
            `<div class="chip" style="height:76px"><img src="${lg}"/><div class="bar chip-hp"><i style="width:70%;background:#6a9a3a"></i></div></div>` +
            `<div class="chip" style="width:36px;height:40px"><img src="${sm}" style="width:32px;height:32px"/></div>`,
        }),
      )
      .join(''),
  );
  await page.context().close();
}
await browser.close();
