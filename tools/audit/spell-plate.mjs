#!/usr/bin/env node
/**
 * Every spell of every people, cast on an open field and caught as it lands: a row of casters of one people, each
 * casting one of its spells at a knot of foes (or friends, for a boon) five units north, shot at a few moments after
 * the cast. The game is paused and stepped by hand and Math.random seeded, so two builds draw the same plate.
 *
 *   node tools/audit/spell-plate.mjs <out dir> [--url http://localhost:5441] [--night] [--people crown,horn] [--scale 3]
 *
 * Writes `<people>-<scale>x-t<ms>.png` (1920×1080, world only) for each moment, and `all-1x-t<ms>.png` with every
 * people's row on one screen at 1×. Pair two runs with tools/audit/compare.py.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { serveDist, browserPath } from '../smoke/serve.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const night = args.includes('--night');
if (night) args.splice(args.indexOf('--night'), 1);
const url = opt('--url', null);
const only = opt('--people', null)?.split(',');
const scale = Number(opt('--scale', '3'));
const out = args[0];
mkdirSync(out, { recursive: true });
const served = url ? null : await serveDist();
const base = served ? served.url : url;

// caster key, what it is aimed at: a foe, a friend, the ground at the foes, the caster itself, a foe building
const SPELLS = {
  crown: [['convert', 'caster', 'enemy'], ['heal', 'cavalry', 'ally'], ['polymorph', 'caster', 'enemy'], ['breach', 'lionknight', 'building']],
  horn: [['kesksloan', 'caster', 'corpse'], ['bloodrage', 'caster', 'ally'], ['plague', 'caster', 'ground'], ['runes', 'cavalry', 'ground'], ['blooddrum', 'oldtusk', 'self']],
  wild: [['entangle', 'caster', 'ground'], ['thicket', 'caster', 'ground'], ['wildgrowth', 'caster', 'ally'], ['starfell', 'priestess', 'self'], ['detonate', 'worker', 'self'], ['eattree', 'siege', 'ground']],
  well: [['ward', 'caster', 'ally'], ['siphon', 'caster', 'ground'], ['undertow', 'caster', 'ground'], ['sluice', 'councillor', 'ground'], ['callstorm', 'councillor', 'self']],
  rime: [['stealwarmth', 'caster', 'enemy'], ['whiteout', 'caster', 'ground'], ['opensky', 'caster', 'ground'], ['longwinter', 'hild', 'self'], ['spawnlarvae', 'hild', 'ground'], ['tumour', 'hild', 'ground'], ['consume', 'caster', 'ling']],
  coin: [['appraise', 'caster', 'enemy'], ['paywounded', 'caster', 'ally'], ['writ', 'caster', 'building'], ['doublepay', 'captain', 'self'], ['charge', 'captain', 'enemy'], ['watch', 'captain', 'self'], ['last', 'captain', 'self']],
  neutral: [['fireball', 'caster', 'ground'], ['blizzard', 'caster', 'ground'], ['awaken', 'warden', 'ground']],
};
const FOE = { crown: 'horn', horn: 'crown', wild: 'coin', well: 'rime', rime: 'well', coin: 'wild', neutral: 'crown' };
const MOMENTS = [70, 200, 400, 700, 1100];
const peoples = only ?? Object.keys(SPELLS);

const browser = await chromium.launch({ executablePath: browserPath(), args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

async function plate(rows, zoom, name) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', (e) => console.error(`[pageerror] ${e.message}`));
  await page.routeWebSocket(/./, () => {});
  await page.goto(`${base}/?play=1&f=crown&e=horn&d=normal&spectate=1&map=vale&seed=4242`);
  await page.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 50 });
  await page.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
  await page.evaluate(() => window.game.terrain.paintAll());
  await page.evaluate(
    ([rows, zoom, night, FOE]) => {
      const g = window.game;
      g.revealMap(true);
      g.setPaused(true);
      // no generals: the plate's armies do only what it tells them
      g.ais.length = 0;
      g.rig.setZoom(zoom);
      if (night) {
        g.time = 360 + 45 + 60;
        g.weather.tick(0);
      }
      let s = 12345;
      Math.random = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
      const C = { x: 258, z: 220 };
      g.rig.jumpTo(C.x, C.z + (rows.length > 1 ? 0 : 0));
      const casts = [];
      rows.forEach(([people, spells], r) => {
        const z0 = C.z + 6 - (rows.length > 1 ? (rows.length - 1) * 7 - r * 14 : 0);
        spells.forEach(([spell, key, aim], i) => {
          const x = C.x - ((spells.length - 1) * 11) / 2 + i * 11;
          const mine = people === 'neutral' ? 'crown' : people;
          const cast = g.spawnUnit(key, 0, key === 'warden' ? 'wild' : mine, x, z0, Math.PI);
          const foe = FOE[people];
          const tz = z0 - 5;
          const foes = [];
          for (const [dx, dz] of [[-1, -0.6], [1, -0.4], [0, 0.6], [-0.4, 1.4]]) foes.push(g.spawnUnit('melee', 1, foe, x + dx, tz + dz));
          const allies = [];
          for (const [dx, dz] of [[2, 0.2], [2.6, 1.4]]) {
            const a = g.spawnUnit('melee', 0, mine, x + dx, tz + dz);
            a.hp = Math.round(a.maxHp * 0.4);
            allies.push(a);
          }
          let target = null;
          let tx = x,
            tzz = tz;
          if (aim === 'enemy') target = foes[0];
          else if (aim === 'ally') target = allies[0];
          else if (aim === 'self') tzz = z0;
          else if (aim === 'ling') target = g.spawnUnit('melee', 0, 'rime', x + 1, z0 - 1);
          else if (aim === 'building') {
            const b = g.spawnBuilding('farm', 1, foe, Math.floor(x / 2) - 1, Math.floor((tz - 2) / 2) - 1, true);
            b.hp = Math.round(b.maxHp * 0.2);
            tx = b.cx;
            tzz = b.cz;
          } else if (aim === 'corpse') for (const f of foes.slice(0, 2)) f.damage(9999, cast);
          casts.push({ cast, spell, target, tx, tz: tzz });
        });
      });
      // a step for the dead to be laid out, then every cast at once
      g.simulate(1 / 30);
      for (const c of casts) {
        const from = c.cast.pos.clone();
        from.y += 1;
        try {
          g.combat.cast(c.cast, c.spell, from, c.target, c.tx, c.tz);
        } catch (e) {
          console.error(c.spell, e.message);
        }
      }
      window.__t = 0;
    },
    [rows, zoom, night, FOE],
  );
  let t = 0;
  for (const ms of MOMENTS) {
    await page.evaluate(async (dt) => {
      const g = window.game;
      g.simulate(dt / 1000);
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    }, ms - t);
    t = ms;
    await page.screenshot({ path: `${out}/${name}-t${ms}.png` });
  }
  await page.close();
}

for (const p of peoples) await plate([[p, SPELLS[p]]], scale, `${p}-${scale}x`);
if (!only) await plate(peoples.map((p) => [p, SPELLS[p]]), 1, 'all-1x');
await browser.close();
served?.server.close();
