#!/usr/bin/env node
/**
 * AI check for a map: headless AI-vs-AI games on it, one page per pairing, and every few minutes how each side is
 * doing: mine works standing, distinct buildings, army, how many soldier-samples stood nearer a foe's hall than
 * their own (they went out and attacked), and how many stood on the map's shifting ground while it was open.
 *
 *   node tools/mapai.mjs --map winter [--pairs crown,horn;wild,rime] [--minutes 24] [--seed 100] [--url http://localhost:5241]
 *
 * For more than two sides, give a pairing as a,b,c,d (side order); the map's teams follow MapInfo.sides.
 */
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const flag = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const map = flag('--map', 'winter');
const pairs = flag('--pairs', 'crown,horn;wild,rime;well,coin').split(';').map((s) => s.split(','));
const minutes = Number(flag('--minutes', 24));
const seed = Number(flag('--seed', 100));
const url = flag('--url', process.env.CROWN_URL ?? 'http://localhost:5241');
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all(
  pairs.map(async (sides, k) => {
    const p = await b.newPage({ viewport: { width: 400, height: 300 } });
    p.on('pageerror', (e) => console.error('pageerror', e.message));
    await p.goto(`${url}/?gallery=none`);
    const rows = await p.evaluate(
      async ([sides, seed, map, minutes]) => {
        const { Game } = await import('/src/core/Game.ts');
        const { mapById } = await import('/src/world/maps.ts');
        const host = document.createElement('div');
        document.body.appendChild(host);
        const info = mapById(map);
        const n = sides.length;
        const alliances = info?.sides ? sides.map((_, i) => Math.floor((i * info.sides) / n)) : undefined;
        const g = new Game(host, { faction: sides[0], enemyFaction: sides[1], sides, alliances, ai: sides.map(() => 'normal'), difficulty: 'normal', spectate: true, headless: true, seed, map });
        const N = 256;
        const shift = new Set(g.map.shifts.flatMap((s) => s.tiles));
        const hall = g.map.starts.map((s) => ({ x: s.tx * 2 + 4, z: s.tz * 2 + 4 }));
        let onShift = 0;
        const out = g.players.map(() => 0);
        const rows = [];
        for (let min = 1; min <= minutes; min++) {
          for (let s = 0; s < 3600; s++) {
            g.step();
            if (s % 120) continue;
            for (const pl of g.players)
              for (const u of pl.units) {
                if (u.dead || u.isWorker) continue;
                const i = Math.floor(u.pos.z / 2) * N + Math.floor(u.pos.x / 2);
                if (shift.has(i) && g.map.isLandTile(i % N, (i / N) | 0)) onShift++;
                const own = Math.hypot(u.pos.x - hall[pl.team].x, u.pos.z - hall[pl.team].z);
                if (hall.some((h, t) => t !== pl.team && !g.allied(t, pl.team) && Math.hypot(u.pos.x - h.x, u.pos.z - h.z) < own)) out[pl.team]++;
              }
          }
          if (min % 4 === 0 || g.players.some((pl) => pl.defeated))
            rows.push({
              min,
              sides: g.players.map((pl) => `${pl.faction}:works ${pl.buildings.filter((b) => !b.dead && b.key === 'mineworks').length} kinds ${new Set(pl.buildings.filter((b) => !b.dead).map((b) => b.key)).size} army ${pl.units.filter((u) => !u.dead && !u.isWorker).length} out ${out[pl.team]}${pl.defeated ? ' DEFEATED' : ''}`),
              onShift,
            });
          if (g.players.filter((pl) => !pl.defeated).length < 2 || (alliances && new Set(g.players.filter((pl) => !pl.defeated).map((pl) => alliances[pl.team])).size < 2)) break;
        }
        return rows;
      },
      [sides, seed + k, map, minutes],
    );
    for (const r of rows) console.log(`${map} ${sides.join('-')} m${r.min} | ${r.sides.join(' | ')} | on shifting ground ${r.onShift}`);
  }),
);
await b.close();
