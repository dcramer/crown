// Bake-off scenes: a real game at 24 screen px per world unit (scale 3), daylight, fog off, on a meadow.
// Spawns a lineup and a 2x2-vs-2x2 melee of Halberdiers and Marauders, lets the melee start, freezes it,
// then shoots it as the game draws it (today's sprites), and again with the unit bodies hidden (rings and
// terrain kept) with each bake drawn at the units' projected feet, through the CPU copy of the screen grade
// (palette.ts grade) and the units' lift. The game renders the world at 8 px/unit, so an HD sprite can't go
// through the renderer as it stands: compositing is the stand-in for a renderer that drew units at 24.
//   node tools/bakeoff/scene.mjs [--url http://localhost:5371] [--extra name=dir] → audit/tripo/scenes/*.png
// --extra adds a route whose atlases sit in dir as {halb,mar}-t{0,1}.png laid out like bake.mjs's, with
// dir/meta.json {"ppu": n, "cell": {"w","h","foot"}, "cols": {"idle": c, "walk": c, "strike": c, "raise": c}}.
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const url = arg('--url', 'http://localhost:5371');
const out = 'audit/tripo/scenes';
mkdirSync(out, { recursive: true });
const extra = arg('--extra', '');

const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (e) => console.error('page:', e.message));
await p.goto(`${url}/?play=1&f=crown&e=horn&d=normal&spectate=1&map=${arg('--map', '')}`);
await p.waitForFunction(() => window.game && window.game.hud, null, { timeout: 90000 });

const setup = await p.evaluate(() => {
  const g = game;
  g.revealMap(true);
  g.terrain.paintAll();
  g.renderer.setNight(0);
  g.renderer.setStorm(0);
  g.renderer.setNight = () => {};
  g.renderer.setStorm = () => {};
  document.querySelector('.hud').style.display = 'none';
  const m = g.map;
  const N = Math.round(Math.sqrt(m.ground.length));
  const G = (x, z) => m.ground[z * N + x];
  // open meadow: grass, no trees, no road or cliff, for 9 tiles each way
  let best = null;
  for (let z = 12; z < N - 12; z += 2)
    for (let x = 12; x < N - 12; x += 2) {
      let bad = 0;
      for (let dz = -5; dz <= 5; dz++) for (let dx = -9; dx <= 9; dx++) if (G(x + dx, z + dz) !== 0 || m.trees[(z + dz) * N + x + dx]) bad++;
      const d = Math.abs(x - N / 2) + Math.abs(z - N / 2);
      const s = bad * 1000 + d;
      if (!best || s < best.s) best = { x, z, s };
    }
  const cx = best.x * 2 + 1,
    cz = best.z * 2 + 1;
  // nobody else in the shot
  for (const e of [...g.entities])
    if (e.kind === 'unit' && !e.dead && Math.abs(e.pos.x - cx) < 24 && Math.abs(e.pos.z - cz) < 14) {
      e.hp = 0;
      e.dead = true;
      g.onDeath(e, null);
      e.dispose();
    }
  const E = Math.PI / 2,
    W = -Math.PI / 2,
    Q = Math.PI / 4;
  // role: what each unit is drawn doing in the bakes (today's sprites show what the sim has them doing)
  const plan = [
    // the lineup: both peoples, both sides, three-quarter on
    ['melee', 0, 'crown', cx - 7.5, cz, Q, 'idle'],
    ['melee', 1, 'crown', cx - 5.7, cz, -Q, 'idle'],
    ['melee', 1, 'horn', cx - 3.9, cz, Q, 'idle'],
    ['melee', 0, 'horn', cx - 2.1, cz, -Q, 'idle'],
    // the melee: two ranks each, a step apart
    ['melee', 0, 'crown', cx + 3.3, cz - 0.7, E, 'raise'],
    ['melee', 0, 'crown', cx + 3.3, cz + 0.7, E, 'strike'],
    ['melee', 0, 'crown', cx + 1.9, cz - 0.7, E, 'walk'],
    ['melee', 0, 'crown', cx + 1.9, cz + 0.7, E, 'idle'],
    ['melee', 1, 'horn', cx + 4.5, cz - 0.7, W, 'strike'],
    ['melee', 1, 'horn', cx + 4.5, cz + 0.7, W, 'raise'],
    ['melee', 1, 'horn', cx + 5.9, cz - 0.7, W, 'idle'],
    ['melee', 1, 'horn', cx + 5.9, cz + 0.7, W, 'walk'],
  ];
  window.__units = plan.map(([k, t, f, x, z, h, role]) => {
    const u = g.spawnUnit(k, t, f, x, z, h);
    u.__role = role;
    // the lineup turns to face the melee before the shot; the bakes show it three-quarter on, as it was spawned
    u.__face = role === 'idle' && x < cx ? h : null;
    return u;
  });
  for (const u of window.__units) u.command({ type: 'standGround' });
  g.rig.r.setScale(3);
  g.rig.zoom = 3;
  g.rig.jumpTo(cx, cz - 1);
  return { cx, cz };
});
// let the melee open, then freeze it
await p.evaluate(() => {
  game.simulate(1.2);
  game.setPaused(true);
});
await p.waitForTimeout(800);
// the crop: x from cx-9 to cx+8, a band of world rows around cz, at 24 px per world unit
const crop = await p.evaluate(() => {
  const cam = game.renderer.camera;
  const at = (x, y, z) => {
    const v = game.__v ?? (game.__v = game.view.look(window.__units[0]).model.root.position.clone());
    v.set(x, y, z).project(cam);
    return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
  };
  const u0 = window.__units[0];
  const [x0, y0] = at(u0.pos.x - 1.4, 0, u0.pos.z - 4.4);
  const [x1, y1] = at(u0.pos.x + 15.4, 0, u0.pos.z + 1.6);
  return { x: Math.round(x0), y: Math.round(y0), width: Math.round(x1 - x0), height: Math.round(y1 - y0) };
});
await p.screenshot({ path: `${out}/today.png`, clip: crop });
await p.evaluate(() => {
  for (const u of window.__units) game.view.look(u).model.body.visible = false;
});
await p.waitForTimeout(500);
const bare = await p.screenshot({ clip: crop });
writeFileSync(`${out}/bare.png`, bare);

// each unit: where its feet land in the crop, its row of the atlas, what it's doing
const units = await p.evaluate((crop) => {
  const cam = game.renderer.camera;
  return window.__units.map((u) => {
    const v = game.view.look(u).model.root.position.clone().project(cam);
    const d = Math.round((u.__face ?? u.heading) / (Math.PI / 4));
    return { key: u.faction === 'crown' ? 'halb' : 'mar', team: u.team, dir: ((d % 8) + 8) % 8, role: u.__role, x: ((v.x + 1) / 2) * innerWidth - crop.x, y: ((1 - v.y) / 2) * innerHeight - crop.y, z: u.pos.z };
  });
}, crop);

// the routes to draw: Tripo (a) straight and (b) pixel at 24 and 12, and any extra (route B)
const tripoCols = { idle: 0, walk: 2, raise: 6, strike: 8 };
const routes = [
  { name: 'tripo-a32', ppu: 32, smooth: true, cell: { w: 4, h: 4, foot: 0.75 }, cols: tripoCols, path: '/audit/tripo/bakes/{k}-a32-t{t}.png' },
  { name: 'tripo-b24', ppu: 24, cell: { w: 4, h: 4, foot: 0.75 }, cols: tripoCols, path: '/audit/tripo/bakes/{k}-b24-t{t}.png' },
  { name: 'tripo-b12', ppu: 12, cell: { w: 4, h: 4, foot: 0.75 }, cols: tripoCols, path: '/audit/tripo/bakes/{k}-b12-t{t}.png' },
];
if (extra) {
  const [name, dir] = extra.split('=');
  if (existsSync(`${dir}/meta.json`)) {
    const meta = JSON.parse(readFileSync(`${dir}/meta.json`, 'utf8'));
    routes.push({ name, ...meta, data: Object.fromEntries(['halb-t0', 'halb-t1', 'mar-t0', 'mar-t1'].map((n) => [n, 'data:image/png;base64,' + readFileSync(`${dir}/${n}.png`).toString('base64')])) });
  }
}
for (const r of routes) {
  const png = await p.evaluate(
    async ({ r, units, bare }) => {
      const { grade } = await import('/src/pixel/palette.ts');
      const img = async (src) => {
        const i = new Image();
        i.src = src;
        await i.decode();
        return i;
      };
      const base = await img(bare);
      const c = document.createElement('canvas');
      c.width = base.width;
      c.height = base.height;
      const g = c.getContext('2d');
      g.drawImage(base, 0, 0);
      const Z = 24; // screen px per world unit
      const cw = r.cell.w * r.ppu,
        ch = r.cell.h * r.ppu;
      const atlases = {};
      for (const u of [...units].sort((a, b) => a.z - b.z)) {
        const name = `${u.key}-t${u.team}`;
        const src = r.data ? r.data[name] : r.path.replace('{k}', u.key).replace('{t}', u.team);
        const a = (atlases[name] ??= await img(src));
        // the cell, graded as the screen grades a unit (lifted 1.08 first, as sprites.ts does)
        const cell = document.createElement('canvas');
        cell.width = cw;
        cell.height = ch;
        const cg = cell.getContext('2d');
        cg.drawImage(a, r.cols[u.role] * cw, u.dir * ch, cw, ch, 0, 0, cw, ch);
        const id = cg.getImageData(0, 0, cw, ch);
        const px = id.data;
        for (let i = 0; i < px.length; i += 4) {
          if (!px[i + 3]) continue;
          const [R, G, B] = grade(Math.min(255, px[i] * 1.08), Math.min(255, px[i + 1] * 1.08), Math.min(255, px[i + 2] * 1.08));
          px[i] = R;
          px[i + 1] = G;
          px[i + 2] = B;
        }
        cg.putImageData(id, 0, 0);
        const k = Z / r.ppu;
        // snap so the art's pixels land on whole screen pixels
        const fx = Math.round((u.x - (r.cell.w / 2) * Z) / k) * k,
          fy = Math.round((u.y - (r.cell.h - r.cell.foot) * Z) / k) * k;
        g.imageSmoothingEnabled = !!r.smooth;
        g.imageSmoothingQuality = 'high';
        g.drawImage(cell, fx, fy, cw * k, ch * k);
      }
      return c.toDataURL('image/png');
    },
    { r, units, bare: 'data:image/png;base64,' + bare.toString('base64') },
  );
  writeFileSync(`${out}/${r.name}.png`, Buffer.from(png.split(',')[1], 'base64'));
  console.log(`${out}/${r.name}.png`);
}
writeFileSync(`${out}/units.json`, JSON.stringify({ crop, units, setup }, null, 1));
await b.close();
