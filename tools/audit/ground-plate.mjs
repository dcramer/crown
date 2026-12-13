#!/usr/bin/env node
/**
 * The ground as a player sees it mid-game, on every theme: one seeded AI-vs-AI game (the Empire against the Gnash)
 * played to the same minute on each build, then shot at the same spots, by day and at night. The spots are the
 * Empire's base (its yards and paths), the Gnash base (its Bitterium), the most open meadow near the middle, the
 * thickest crystal on the map, and on request the first bridge and the longest south-facing cliff. The sim doesn't change with the painter, so a build's game is the same game: before and
 * after differ only in how it is drawn.
 *
 *   node tools/audit/ground-plate.mjs out/ --urls http://localhost:5292,http://localhost:5291 [--labels before,after]
 *        [--maps vale,tithe,wheel,waste,hearth,winter] [--scales 4,6] [--minutes 12] [--seed 7] [--spots base,gnash,meadow,crystal,bridge,cliff,shore,range,wood,village]
 *        [--at map:name:x:z,...] (spots of your own, in world units, on the named map)
 *   python3 tools/audit/compare.py out/before out/after out/compare
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const urls = opt('--urls', 'http://localhost:5201').split(',');
const labels = opt('--labels', urls.length === 2 ? 'before,after' : urls.map((_, i) => `b${i}`).join(',')).split(',');
// one map a theme: forest, autumn, swamp, wasteland, volcanic, winter
const maps = opt('--maps', 'vale,tithe,wheel,waste,hearth,winter').split(',');
const scales = opt('--scales', '4,6').split(',').map(Number);
const minutes = Number(opt('--minutes', '12'));
const seed = Number(opt('--seed', '7'));
const want = opt('--spots', 'base,gnash,meadow,crystal').split(',');
const at = opt('--at', '')
  .split(',')
  .filter(Boolean)
  .map((a) => a.split(':'));
const out = args[0] ?? 'audit/ground';
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

for (const [ui, url] of urls.entries()) {
  const dir = `${out}/${labels[ui]}`;
  mkdirSync(dir, { recursive: true });
  for (const map of maps) {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    p.on('pageerror', (err) => console.error('pageerror:', err.message));
    await p.goto(`${url}/?play=1&f=crown&e=horn&d=normal&spectate=1&seed=${seed}&map=${map}`);
    await p.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 100 });
    await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
    const t0 = Date.now();
    const spots = await p.evaluate(async (minutes) => {
      const g = game;
      g.setPaused(true);
      // at the live loop's own step, to the same frame on every build (a few live frames run before the pause, so at
      // another step each build played a different game), a minute at a time, yielding so the page stays alive
      const target = minutes * 3600;
      while (g.frameNo < target) {
        const n = Math.min(3600, target - g.frameNo);
        for (let i = 0; i < n; i++) g.simulate(1 / 120, 1 / 60);
        await new Promise((r) => setTimeout(r, 0));
      }
      // the whole map in sight: offline the shroud is the sim's own fog, which updates on a timer, so update it now (the
      // game plays no further, so this changes nothing the plates show but the shroud: unexplored woods under it read
      // as a bare dark floor)
      g.revealMap(true);
      g.fog.update(g.visionSources(g.viewTeam));
      // the day's own light, no storm (a raging ley storm's cast and rain hide the ground the plates are for)
      g.renderer.setStorm(0);
      g.renderer.setStorm = () => {};
      const m = g.map;
      const N = 256;
      const hall = (t) => g.players[t].buildings.find((x) => !x.dead && x.size >= 4) ?? g.players[t].buildings[0];
      const at = (b) => (b ? { x: b.cx, z: b.cz + 2 } : null);
      // the most open stretch of sward, 14 by 9 tiles, nearest the middle
      let best = null;
      for (let tz = 8; tz < N - 17; tz += 3)
        for (let tx = 8; tx < N - 22; tx += 3) {
          let bad = 0;
          for (let z = 0; z < 9 && bad < 6; z++)
            for (let x = 0; x < 14; x++) {
              const i = (tz + z) * N + tx + x;
              if (m.ground[i] !== 0 || m.trees[i] || m.occupied[i]) bad++;
            }
          if (bad >= 6) continue;
          const sc = bad * 40 + Math.hypot(tx + 7 - N / 2, tz + 4 - N / 2);
          if (!best || sc < best.sc) best = { sc, x: (tx + 7) * 2, z: (tz + 4.5) * 2 };
        }
      // the thickest crystal
      let cr = null;
      const c = g.gnash?.crystal;
      if (c)
        for (let tz = 3; tz < N - 3; tz++)
          for (let tx = 3; tx < N - 3; tx++) {
            if (!c[tz * N + tx]) continue;
            let s = 0;
            for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) s += c[(tz + z) * N + tx + x] > 0 ? 1 : 0;
            if (!cr || s > cr.s) cr = { s, x: tx * 2 + 1, z: tz * 2 + 1 };
          }
      // the first bridge, and the longest south-facing cliff (high ground just north of a run of cliff tiles), the face
      // this camera sees
      const br = m.crossings.find((c) => c.kind === 'bridge');
      let cl = null;
      for (let tz = 2; tz < N - 2; tz++)
        for (let tx = 4; tx < N - 4; tx++) {
          let s = 0;
          for (let x = -4; x <= 4; x++) {
            const i = tz * N + tx + x;
            if (m.ground[i] === 5 && m.level[i - N] && m.ground[i - N] !== 5) s++;
          }
          if (s && (!cl || s > cl.s)) cl = { s, x: tx * 2 + 1, z: tz * 2 + 1 };
        }
      // a shore: the 15 by 9 tiles nearest half water, nearest the middle (a lake's or a river's bank)
      let sh = null;
      for (let tz = 6; tz < N - 15; tz += 3)
        for (let tx = 6; tx < N - 21; tx += 3) {
          let w = 0;
          for (let z = 0; z < 9; z++) for (let x = 0; x < 15; x++) w += m.ground[(tz + z) * N + tx + x] === 3 ? 1 : 0;
          if (w < 30 || w > 105) continue;
          const sc = Math.abs(w - 67) * 2 + Math.hypot(tx + 7 - N / 2, tz + 4 - N / 2);
          if (!sh || sc < sh.sc) sh = { sc, x: (tx + 7.5) * 2, z: (tz + 4.5) * 2 };
        }
      // a range: the 15 by 9 tiles deepest in rock
      let rg = null;
      const rd = g.view.terrain.rockDist;
      if (rd)
        for (let tz = 4; tz < N - 13; tz += 2)
          for (let tx = 4; tx < N - 19; tx += 2) {
            let n = 0;
            for (let z = 0; z < 9; z++) for (let x = 0; x < 15; x++) n += Math.min(3, rd[(tz + z) * N + tx + x]);
            if (n > 60 && (!rg || n > rg.n)) rg = { n, x: (tx + 7.5) * 2, z: (tz + 4.5) * 2 };
          }
      // a wood's south edge (trees with open ground below them, where their shadows fall), nearest the middle
      let wd = null;
      for (let tz = 6; tz < N - 10; tz++)
        for (let tx = 8; tx < N - 8; tx++) {
          let n = 0;
          for (let x = -6; x <= 6; x++) {
            const i = tz * N + tx + x;
            if (m.trees[i] && !m.trees[i + N] && !m.trees[i + 2 * N] && m.ground[i + N] === 0 && m.ground[i + 2 * N] === 0) n++;
          }
          if (n < 6) continue;
          const sc = -n * 6 + Math.hypot(tx - N / 2, tz - N / 2);
          if (!wd || sc < wd.sc) wd = { sc, x: tx * 2 + 1, z: tz * 2 + 3 };
        }
      // the first village
      const vl = m.villages[0] ? { x: (m.villages[0].tx + 1.5) * 2, z: (m.villages[0].tz + 2) * 2 } : null;
      return { village: vl, base: at(hall(0)), gnash: at(hall(1)), meadow: best, crystal: cr, bridge: br ? { x: br.x * 2, z: br.z * 2 } : null, cliff: cl, shore: sh, range: rg, wood: wd };
    }, minutes);
    // the painter fills the map a chunk at a time in the frames' spare time, and a fast-forward leaves most of it on its
    // underpaint (the woods a bare floor, no trees): let it finish, paused (the view paints on), as a player's minute would
    // (all at once: on a map with a tide the edits never run out)
    await p.evaluate(() => game.view.terrain.paintAll());
    console.log(map, labels[ui], `${minutes} min, painted, in ${((Date.now() - t0) / 1000).toFixed(0)} s`, JSON.stringify(spots));
    for (const night of [false, true]) {
      // forward to the next day's noon or midnight (630 s a day: core/Weather.ts DAY), never back: the trees' batch
      // rebuilds only as the clock moves on (render/TreeSprites.ts), and set back it left the woods bare
      await p.evaluate((night) => {
        game.time = Math.ceil(game.time / 630) * 630 + (night ? 495 : 120);
        game.weather.tick(0);
      }, night);
      for (const s of scales)
        for (const spot of [...want, ...at.filter((a) => a[0] === map).map((a) => a[1])]) {
          const own = at.find((a) => a[0] === map && a[1] === spot);
          const c = own ? { x: +own[2], z: +own[3] } : spots[spot];
          if (!c) continue;
          await p.evaluate(
            ([s, c]) => {
              game.rig.r.setScale(s);
              game.rig.zoom = s;
              game.rig.jumpTo(c.x, c.z);
            },
            [s, c],
          );
          await p.waitForTimeout(900);
          await p.screenshot({ path: `${dir}/${map}-${spot}-${s}x-${night ? 'night' : 'day'}.png` });
        }
    }
    await p.close();
  }
}
await b.close();
