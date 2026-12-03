#!/usr/bin/env node
/**
 * Does a selected army read as selected? A packed crowd of N of your own units (the Empire's line: militia, archers,
 * longbows, riders, a monk, a gun team; from 24 up a flyer and a titan too) stands beside a Horn block on the real
 * GPU, all of it selected, and is measured:
 *
 *  - marked: how many selected units show a visible mark. Each unit's mark is drawn alone (the others unselected) and
 *    the frame compared with the frame of none selected; a screen pixel is a mark pixel when it moved by more than
 *    T = 60 (|dR| + |dG| + |dB|, a step the eye sees on grass, snow or sand). A unit is marked when at least
 *    k = 12 art pixels' worth (12·s² screen pixels at s×, --k to change) of its mark show: one whole bracket corner with
 *    its ink, or an arc of the ring about six pixels long with its rims. Fewer is a fleck between bodies, the size of a
 *    buckle or a glint, that the eye doesn't take for a drawn mark or tie to one man.
 *    (The selected soldier's one-pixel lift is held off for the measure: it is a pose, not a mark.)
 *  - loud: the share of the screen's pixels that every mark together moves (all selected against none), and the same
 *    share of the crowd's own box: how much of the picture the selection takes.
 *
 * Shots (--shot): the crowd with the HUD, all selected, at the scale given, and with --fight the Horn block thrown at
 * it for a few seconds first; --drag shoots mid box-drag over the squad (the real mouse). --damage wounds the crowd
 * (a capture-only nudge of hit points, so the bars show), --nosel shoots it unselected, --burrow digs in its Rime.
 * --stripes counts the field bars that touch or overlap a neighbour's, all selected (a crowd's bars run into a stripe).
 * --mix selects every other unit (a mixed crowd: selected beside unselected); --loo measures each unit's mark as what
 * changes when it alone leaves the whole selection, so a rule decided by the selection's crowding holds while measured
 * (the field bars on the HUD's overlay count as marks in either way).
 *
 *   node tools/audit/select-read.mjs out/ --url http://localhost:5461 [--n 12] [--scale 3] [--map vale] [--night]
 *     [--measure] [--shot name] [--fight] [--drag] [--json] [--keys f:key,…] [--damage] [--nosel] [--burrow] [--form] [--stripes] [--mix] [--loo]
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
const flag = (n) => {
  const i = args.indexOf(n);
  if (i < 0) return false;
  args.splice(i, 1);
  return true;
};
const base = opt('--url', 'http://localhost:5461');
const n = Number(opt('--n', '12'));
const scale = Number(opt('--scale', '3'));
const map = opt('--map', 'vale');
const shot = opt('--shot', '');
// --keys f:key,…: the crowd's units instead of the Empire's line (e.g. horn:tusker,well:colossus,crown:air)
const keys = opt('--keys', '');
const kArt = Number(opt('--k', '12'));
const night = flag('--night'),
  measure = flag('--measure'),
  fight = flag('--fight'),
  drag = flag('--drag'),
  json = flag('--json'),
  damage = flag('--damage'),
  nosel = flag('--nosel'),
  burrow = flag('--burrow'),
  form = flag('--form'),
  stripes = flag('--stripes'),
  mix = flag('--mix'),
  loo = flag('--loo');
const out = args[0] ?? 'audit/select';
mkdirSync(out, { recursive: true });

const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (err) => console.error('pageerror:', err.message));
await p.goto(`${base}/?play=1&f=crown&e=horn&d=easy&seed=7&map=${map}`);
await p.waitForFunction(() => window.game && window.game.hud && window.game.frameNo > 0, null, { timeout: 120000 });
await p.evaluate(
  ([n, scale, night, fight, keys, damage, burrow, form]) => {
    const g = window.game;
    g.revealMap(true);
    g.rig.setZoom(scale);
    if (night) {
      g.time = 360 + 45 + 60;
      g.weather.tick(0);
    }
    // a clear patch near home, 20 × 14 tiles
    const hall = g.players[g.localTeam].buildings[0];
    let best = null;
    for (let tz = hall.tz - 34; tz < hall.tz + 34; tz += 2)
      for (let tx = hall.tx - 34; tx < hall.tx + 34; tx += 2) {
        let bad = 0;
        for (let z = 0; z < 14; z++) for (let x = 0; x < 20; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
        const d = Math.hypot(tx + 10 - hall.tx, tz + 7 - hall.tz);
        const sc = bad * 10 + d * 0.2 + (d < 16 ? 500 : 0);
        if (!best || sc < best.sc) best = { tx, tz, sc };
      }
    const cx = best.tx * 2 + 16,
      cz = best.tz * 2 + 14;
    const line = ['melee', 'ranged', 'melee', 'longbow', 'cavalry', 'ranged', 'melee', 'caster', 'sapper', 'melee', 'ranged', 'cavalry'];
    const cols = Math.ceil(Math.sqrt(n * 1.4));
    const own = [];
    for (let i = 0; i < n; i++) {
      // from 24 up a flyer and a titan stand in the crowd, the two the mark must also hold for
      let key = n >= 24 && i === 5 ? 'air' : n >= 24 && i === Math.floor(n / 2) + 3 ? 'tusker' : line[i % line.length];
      let fac = key === 'tusker' ? 'horn' : 'crown';
      if (keys) [fac, key] = keys.split(',')[i % keys.split(',').length].split(':');
      own.push(g.spawnUnit(key, 0, fac, cx - 6 + (i % cols) * 1.3, cz - 4 + Math.floor(i / cols) * 1.3, 0));
    }
    // an army arriving: sent to one spot, it clumps as a real one does
    // (--form: a group's move, which forms it up in ranks)
    if (form) g.issueMove(own, cx, cz, 'move');
    else for (const u of own) u.command({ type: 'move', x: cx, z: cz });
    g.simulate(4);
    for (const u of own) u.command({ type: 'stop' });
    if (fight) {
      // a Horn block thrown at it, a few seconds in
      for (let i = 0; i < 12; i++) {
        const f = g.spawnUnit(['melee', 'ranged', 'cavalry'][i % 3], 1, 'horn', cx + 10 + (i % 3) * 1.0, cz - 2 + Math.floor(i / 3) * 1.1, Math.PI);
        f.command({ type: 'attackMove', x: cx - 3, z: cz });
      }
      g.simulate(4);
    }
    if (damage) own.forEach((u, i) => (u.hp = Math.max(1, Math.round(u.maxHp * [0.9, 0.6, 0.35, 0.75, 0.5][i % 5]))));
    if (burrow) for (const u of own) if (u.faction === 'rime' && u.def.domain === 'land') g.swarm.burrow(u);
    if (burrow) g.simulate(1.5);
    g.setPaused(true);
    window.__sel = { own, cx, cz };
    g.rig.jumpTo(cx + 1, cz + 1);
  },
  [n, scale, night, fight, keys, damage, burrow, form],
);
await p.waitForFunction(() => game.view.terrain.queue.length === 0, null, { timeout: 120000 }).catch(() => {});
await p.evaluate(() => game.rig.jumpTo(__sel.cx + 1, __sel.cz + 1));
await p.waitForTimeout(500);

// the crowd's box on screen: every own unit's sprite box, padded
const box = await p.evaluate(() => {
  const g = game,
    cam = g.rig.r.camera;
  cam.updateMatrixWorld();
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  for (const u of __sel.own) {
    if (u.dead) continue;
    for (const dy of [0, u.height + (u.def.domain === 'air' ? 4 : 0.6)]) {
      const v = cam.position.clone().set(u.pos.x, u.pos.y + dy, u.pos.z).project(cam);
      const x = ((v.x + 1) / 2) * innerWidth,
        y = ((1 - v.y) / 2) * innerHeight;
      x0 = Math.min(x0, x - 30);
      x1 = Math.max(x1, x + 30);
      y0 = Math.min(y0, y - 20);
      y1 = Math.max(y1, y + 20);
    }
  }
  return { x: Math.max(0, Math.round(x0)), y: Math.max(0, Math.round(y0)), w: Math.round(Math.min(innerWidth, x1) - Math.max(0, x0)), h: Math.round(Math.min(innerHeight, y1) - Math.max(0, y0)) };
});

const select = (all) =>
  p.evaluate(([all, mix]) => {
    const g = game;
    const own = __sel.own.filter((u, i) => !u.dead && (!mix || i % 2 === 0));
    for (const u of __sel.own) u.setSelected(false);
    g.hud.input?.setSelection ? g.hud.input.setSelection(all ? own : []) : null;
    for (const u of own) u.setSelected(all);
    g.selection = all ? own : [];
  }, [all, mix]);

if (shot) {
  await select(!nosel);
  await p.waitForTimeout(300);
  const pad = 60;
  const clip = { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), width: Math.min(1920 - Math.max(0, box.x - pad), box.w + 2 * pad), height: Math.min(1080 - Math.max(0, box.y - pad), box.h + 2 * pad) };
  await p.screenshot({ path: `${out}/${shot}.png`, clip });
  // (render/Looks.ts `crowded`: the selection drawn as a big army, its bars alone; undefined on builds before it)
  console.log(`${shot}: crowded ${await p.evaluate(() => `${game.view.looks.crowded} (${game.view.looks.clashing?.toFixed(2)} of tags clash)`)}`);
  if (drag) {
    await select(false);
    // (a paused game takes no clicks: the squad stands stopped, so a moment of play moves nothing)
    await p.evaluate(() => game.setPaused(false));
    await p.waitForTimeout(200);
    // a box-drag from above-left of the squad to its lower right, shot before the release
    await p.mouse.move(box.x + 10, box.y + 10);
    await p.mouse.down();
    await p.mouse.move(box.x + box.w * 0.6, box.y + box.h * 0.75, { steps: 8 });
    await p.waitForTimeout(250);
    await p.screenshot({ path: `${out}/${shot}-drag.png`, clip });
    await p.mouse.up();
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${out}/${shot}-dragged.png`, clip });
  }
}

if (stripes) {
  // the field bars of one drawn frame (ui/fieldBars.ts: each an ink rectangle first), all selected: how many touch or
  // overlap a neighbour's, the pairs that run on into a stripe
  await select(true);
  const r = await p.evaluate(
    () =>
      new Promise((ok) => {
        const C = CanvasRenderingContext2D.prototype,
          fill = C.fillRect,
          rects = [];
        C.fillRect = function (x, y, w, h) {
          // (a bar's outer rect: its ink, or a selected bar's frame in the mark's colour)
          if (['#0c0a08', '#7ee86a', '#6cd4e4', '#ff6a52', '#f0d070'].includes(this.fillStyle) && w >= 8 && h <= 6) rects.push([x, y, w, h]);
          return fill.call(this, x, y, w, h);
        };
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            C.fillRect = fill;
            const touch = (a, b) => a[0] <= b[0] + b[2] && b[0] <= a[0] + a[2] && a[1] <= b[1] + b[3] && b[1] <= a[1] + a[3];
            let pairs = 0;
            const joined = new Set();
            for (let i = 0; i < rects.length; i++)
              for (let j = i + 1; j < rects.length; j++)
                // (a caster's aether bar hangs under its own, the same breadth)
                if (touch(rects[i], rects[j]) && !(rects[i][0] === rects[j][0] && rects[i][2] === rects[j][2])) {
                  pairs++;
                  joined.add(i).add(j);
                }
            ok({ bars: rects.length, pairs, joined: joined.size });
          }),
        );
      }),
  );
  console.log(`${map}${night ? ' night' : ''} ${scale}x n=${n}: ${r.bars} bars, ${r.joined} touching a neighbour's (${r.pairs} pairs)`);
}

if (measure) {
  const T = 60,
    k = kArt * scale * scale;
  const r = await p.evaluate(
    async ([box, T, k, mix, loo]) => {
      const g = game;
      const own = __sel.own.filter((u, i) => !u.dead && g.view.shown(u) && (!mix || i % 2 === 0));
      // the pose's lift off: the measure is of the mark
      for (const u of own) {
        const m = g.view.look(u)?.model;
        if (m) m.setSelected = () => {};
      }
      const raf = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const grab = async () => {
        await raf();
        const c = g.renderer.still();
        // the field bars too (ui/fieldBars.ts, on the HUD's overlay)
        c.getContext('2d').drawImage(g.hud.overlay, 0, 0, c.width, c.height);
        return c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      };
      const setSel = (list) => {
        for (const u of own) u.setSelected(false);
        for (const u of list) u.setSelected(true);
        g.selection = list;
      };
      const W = innerWidth;
      const moved = (a, b, inBox) => {
        let c = 0;
        for (let y = 0; y < innerHeight; y++) {
          if (inBox && (y < box.y || y >= box.y + box.h)) continue;
          for (let x = 0; x < W; x++) {
            if (inBox && (x < box.x || x >= box.x + box.w)) continue;
            const i = (y * W + x) * 4;
            if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > T) c++;
          }
        }
        return c;
      };
      setSel([]);
      const none = await grab();
      const noise = moved(none, await grab(), false);
      const per = [];
      setSel(own);
      const all = await grab();
      for (const u of own) {
        setSel(loo ? own.filter((v) => v !== u) : [u]);
        per.push({ key: u.key, px: moved(loo ? all : none, await grab(), true) });
      }
      const loudScreen = moved(none, all, false) / (innerWidth * innerHeight);
      const loudBox = moved(none, all, true) / (box.w * box.h);
      return { units: own.length, marked: per.filter((q) => q.px >= k).length, noise, loudScreen, loudBox, per };
    },
    [box, T, k, mix, loo],
  );
  const line = `${map}${night ? ' night' : ''}${fight ? ' fight' : ''}${mix ? ' mixed' : ''}${loo ? ' (leave-one-out)' : ''} ${scale}x n=${n}: marked ${r.marked}/${r.units}, marks take ${(r.loudScreen * 100).toFixed(2)}% of the screen, ${(r.loudBox * 100).toFixed(1)}% of the crowd's box (k=${k}px, noise ${r.noise}px)`;
  console.log(line);
  if (json) writeFileSync(`${out}/measure-${map}${night ? '-night' : ''}${fight ? '-fight' : ''}${mix ? '-mix' : ''}${damage ? '-damage' : ''}-${scale}x-${n}.json`, JSON.stringify({ map, night, fight, scale, n, k, ...r }, null, 1));
}
await b.close();
