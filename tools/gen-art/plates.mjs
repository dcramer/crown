#!/usr/bin/env node
/**
 * The generated art's plates (docs/art/production/gen-<people>/): each scene staged twice on the same seed, main's build
 * on the left and this build on the right, under the real grade with the HUD hidden (the 1280×720 shot keeps it).
 *
 *   node tools/gen-art/plates.mjs [out/] --main http://localhost:5290 --url http://localhost:5277 [--people crown|horn|wild|well|rime|coin|neutral] [--only base,town,fight,fightnight,crowd,crowdnight,shot,teams] [--scale 3]
 *
 * Scenes: the people's base (the Empire's in each Age by day, Ages 0 and 3 at night too; the Gnash by day and night), every
 * building of theirs (the Empire's in Ages 1 and 3) over two plates, a fight of 24 a side against the other (the Empire
 * against the Gnash, the Gnash against the Empire), a crowd of the whole roster for role reading, and a 1280×720 shot.
 * `teams` (--url a dev server) stages that fight with the people in red, then teal, against a red foe.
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
const main = opt('--main', 'http://localhost:5290');
const ours = opt('--url', 'http://localhost:5277');
const only = opt('--only', 'base,town,fight,crowd,shot').split(',');
const people = opt('--people', 'crown');
// the camera's scale (the wheel's 1 to 5; the game's own when left out): the crowd read is judged at 3 and 4
const scale = opt('--scale', null);
const foe = people === 'crown' ? 'horn' : 'crown';
const out = args[0] ?? `docs/art/production/gen-${people}`;
mkdirSync(out, { recursive: true });
const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

/** Stages a scene in the page and returns the world point to centre on (orders given straight, as tools/audit/battle.mjs does: both sides are staged). Runs in the page: no closures. */
function stage([scene, age, night, f, foe]) {
  const g = window.game;
  g.revealMap(true);
  const me = g.players[g.localTeam];
  const hall = me.buildings.find((x) => x.key === 'hall');
  const W = (t) => t * 2 + 1;
  const mk = (k, team, f, tx, tz) => g.spawnUnit(k, team, f, W(tx), W(tz), 0);
  const ages = ['feudal', 'castleage', 'imperiousage'];
  for (let i = 0; i < age; i++) me.researched.add(ages[i]);
  if (age >= 2) hall.upgradeTo('keep');
  if (age >= 3) hall.upgradeTo('castle');
  // what each people fields: the town over two plates (the big ones at the back), the fight's front and back ranks, the roster
  const P = {
    crown: {
      towna: [['fortress', 'wonder'], ['arcane', 'chapel', 'stables']],
      townb: [['workshop', 'smith', 'mill'], ['barracks', 'farm', 'mineworks'], ['leywell', 'tower', 'guardtower', 'cannontower']],
      fore: ['melee', 'melee', 'melee', 'melee', 'cavalry', 'cavalry'],
      aft: ['ranged', 'ranged', 'longbow', 'ranged', 'caster', 'ranged'],
      roster: ['worker', 'melee', 'ranged', 'longbow', 'caster', 'cavalry', 'sapper', 'lionknight'],
    },
    horn: {
      towna: [['keep', 'castle', 'stables'], ['arcane', 'chapel', 'aviary']],
      townb: [['barracks', 'mill', 'workshop'], ['smith', 'refinery', 'mineworks']],
      townc: [['leywell', 'farm', 'farm'], ['tower', 'guardtower', 'cannontower']],
      fore: ['melee', 'melee', 'borrowed', 'melee', 'cavalry', 'tusker'],
      aft: ['ranged', 'ranged', 'caster', 'ranged', 'tankard', 'siege'],
      roster: ['worker', 'melee', 'ranged', 'caster', 'sapper', 'oldtusk', 'borrowed', 'cavalry', 'siege', 'tusker', 'hogvester', 'tankard', 'camp', 'air', 'scout'],
    },
    wild: {
      towna: [['hall', 'keep', 'castle'], ['barracks', 'arcane', 'aviary']],
      townb: [['mill', 'smith', 'stables'], ['chapel', 'tower', 'mineworks']],
      // the second row uproots and walks (an ancient's look is the building it was)
      townc: [['leywell', 'farm', 'farm'], ['hall', 'barracks', 'tower']],
      fore: ['melee', 'melee', 'bear', 'warden', 'cavalry', 'treant'],
      aft: ['ranged', 'ranged', 'caster', 'ranged', 'priestess', 'siege'],
      roster: ['worker', 'melee', 'bear', 'ranged', 'cavalry', 'siege', 'caster', 'air', 'scout', 'warden', 'priestess', 'treant'],
    },
    // the Council keeps no farm: the base's pair beside the hall are Cisterns; the second Mass Exactor is a Mark II
    well: {
      home: 'leywell',
      shift: 0, // (eleven keys: a row of 8 shifted 3 would start the roster over)
      towna: [['hall', 'keep', 'castle'], ['barracks', 'stables', 'workshop']],
      townb: [['mill', 'smith', 'arcane'], ['aviary', 'mineworks', 'mineworks']],
      townc: [['leywell', 'conduit', 'wardstone', 'conduit', 'tower'], ['leywell', 'tower', 'conduit']],
      fore: ['melee', 'melee', 'golem', 'melee', 'cavalry', 'colossus'],
      aft: ['ranged', 'ranged', 'caster', 'siege', 'ranged', 'councillor'],
      roster: ['worker', 'melee', 'ranged', 'cavalry', 'siege', 'caster', 'golem', 'air', 'scout', 'sapper', 'councillor'],
    },
    // the Rimeswarm keeps no farm: the base's pair beside the hall are Rime Tumours
    rime: {
      home: 'tumour',
      towna: [['hall', 'keep', 'castle'], ['barracks', 'stables', 'workshop']],
      townb: [['mill', 'smith', 'arcane'], ['aviary', 'mineworks', 'tower']],
      townc: [['tower', 'tumour', 'tumour', 'tower']],
      fore: ['melee', 'melee', 'cavalry', 'melee', 'wearer', 'siege'],
      aft: ['ranged', 'ranged', 'caster', 'ranged', 'hild', 'air'],
      roster: ['worker', 'melee', 'ranged', 'cavalry', 'siege', 'caster', 'air', 'scout', 'sapper', 'wearer', 'hild', 'hand'],
    },
    // the world's (played as the Empire): its sites over two plates in each state they show (`+` held by the player; a
    // vein rich, with a Bright Seam, thin, worked out; a Rockfall whole, cracked, near broken), its creatures in the crowd
    neutral: {
      towna: [['goldmine', 'goldmine:seam', 'goldmine:thin', 'goldmine:spent'], ['village', 'village+', 'lair']],
      townb: [['pumphouse', 'watchfire', 'mendinghouse+', 'leystone'], ['watchstone', 'crate', 'relic', 'watchstone']],
      townc: [['rocks', 'rocks:1', 'rocks:2']],
      roster: ['critter', 'troll', 'warg', 'pedlar', 'critter', 'warg'],
    },
    coin: {
      towna: [['hall', 'keep', 'castle'], ['barracks', 'stables', 'arcane']],
      townb: [['mill', 'smith', 'aviary'], ['workshop', 'mineworks', 'farm']],
      townc: [['tower', 'farm', 'farm', 'tower']],
      fore: ['melee', 'melee', 'cavalry', 'melee', 'shearman', 'siege'],
      aft: ['ranged', 'ranged', 'caster', 'ranged', 'ribald', 'air'],
      roster: ['worker', 'melee', 'ranged', 'cavalry', 'siege', 'caster', 'air', 'scout', 'sapper', 'lairbreaker', 'captain', 'camp', 'ribald', 'shearman'],
    },
  }[f];
  // the most open w×h tiles near the hall, clear of buildings
  const open = (w, h) => {
    let best = null;
    for (let tz = hall.tz - 30; tz < hall.tz + 30; tz += 2)
      for (let tx = hall.tx - 30; tx < hall.tx + 30; tx += 2) {
        let bad = 0;
        for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
        for (const o of g.entities) if (o.kind === 'building' && o.tx + o.size > tx - 2 && o.tx < tx + w + 2 && o.tz + o.size > tz - 2 && o.tz < tz + h + 2) bad += 400;
        const sc = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.2;
        if (!best || sc < best.sc) best = { tx, tz, sc };
      }
    return best;
  };
  let at;
  if (scene === 'base' || scene === 'shot') {
    g.spawnBuilding('barracks', g.localTeam, f, hall.tx - 6, hall.tz + 1, true);
    g.spawnBuilding(P.home ?? 'farm', g.localTeam, f, hall.tx + 5, hall.tz, true);
    g.spawnBuilding(P.home ?? 'farm', g.localTeam, f, hall.tx + 5, hall.tz + 3, true);
    for (let i = 0; i < 4; i++) mk('melee', g.localTeam, f, hall.tx - 1 + i, hall.tz + 6);
    for (let i = 0; i < 4; i++) mk('ranged', g.localTeam, f, hall.tx - 1 + i, hall.tz + 7);
    at = { x: hall.pos.x, z: hall.pos.z + 4 };
  } else if (scene.startsWith('town')) {
    // every building of the people (of the Age) over two plates, in rows with room for the roofs
    const rows = P[scene];
    const o = open(16, 16);
    let tz = o.tz + 2,
      works = 0;
    const walk = [];
    rows.forEach((row, ri) => {
      let tx = o.tx,
        h = 0;
      for (const e of row) {
        const [k, st] = e.replace('+', '').split(':'),
          world = f === 'neutral';
        const b = g.spawnBuilding(k, world && !e.endsWith('+') ? 8 : g.localTeam, world ? 'neutral' : f, tx, tz, true),
          s = b.size;
        if (k === 'goldmine') b.gold = st === 'thin' ? 40 : st === 'spent' ? 0 : 1e5;
        if (st === 'seam') g.map.seams.push({ tx: b.tx, tz: b.tz });
        if (k === 'rocks' && st) b.hp = (b.maxHp * (st === '1' ? 0.5 : 0.2)) | 0;
        // a works off a vein is drawn spent: give it a full one
        if (k === 'mineworks') (b.gold = 1e5), (b.mark2 = f === 'well' && works++ > 0);
        if (f === 'wild' && scene === 'townc' && ri === 1) walk.push(b);
        tx += s + 1;
        h = Math.max(h, s);
      }
      tz += h + 3;
    });
    // the Night Elms' ancients up on their roots, a step along
    if (walk.length) {
      for (const b of walk) g.companies.pack(b);
      g.simulate(3);
      for (const u of g.entities) if (u.kind === 'unit' && u.key === 'ancient') u.command({ type: 'move', x: u.pos.x + 8, z: u.pos.z + 3 });
    }
    at = { x: W(o.tx + 6), z: W(o.tz + (scene === 'townb' ? 9 : 7)) };
  } else if (scene === 'fight') {
    const o = open(26, 12);
    const left = o.tx + 9,
      right = o.tx + 17,
      z0 = o.tz + 1;
    // the people's line in front, its shooters behind; the foe a plain line and bows
    for (let i = 0; i < 24; i++) {
      const front = i < 12;
      mk((front ? P.fore : P.aft)[i % 6], g.localTeam, f, left - (front ? 0 : 3) - (i % 3), z0 + (i % 12));
      mk(front ? 'melee' : 'ranged', 1, foe, right + (front ? 0 : 3) + (i % 3), z0 + (i % 12));
    }
    for (const u of g.entities)
      if (u.kind === 'unit' && !u.dead && !u.isWorker && Math.abs(u.pos.z - W(z0 + 6)) < 16)
        u.command({ type: 'attackMove', x: W(u.team === g.localTeam ? right : left), z: W(z0 + 6) });
    at = { x: W(o.tx + 13), z: W(o.tz + 6) };
  } else {
    // the crowd: the whole roster shuffled by a fixed pattern over rows of 8 (three of each for the Empire), every other one walking
    const o = open(16, 8);
    const keys = P.roster,
      n = Math.max(24, keys.length * 2);
    for (let i = 0; i < n; i++) {
      const x = o.tx + 2 + (i % 8) * 1.6,
        z = o.tz + 2 + Math.floor(i / 8) * 1.6;
      const u = f === 'neutral' ? mk(keys[i % keys.length], 8, 'neutral', x, z) : mk(keys[(i + Math.floor(i / 8) * (P.shift ?? 3)) % keys.length], g.localTeam, f, x, z);
      if (i % 2) u.command({ type: 'move', x: W(x + (i % 4 < 2 ? 3 : -3)), z: W(z + 2) });
    }
    at = { x: W(o.tx + 8), z: W(o.tz + 4) };
  }
  // a new Moonwell starts part empty, drawn waning: show them full
  if (f === 'wild') for (const o of g.entities) if (o.kind === 'building' && o.key === 'farm') g.elms.wells.set(o, 1e6);
  if (night) g.time = 360 + 45 + 60;
  g.weather.tick(0);
  return at;
}

async function shoot(base, scene, age, night, size, dye) {
  const p = await b.newPage({ viewport: size });
  p.on('pageerror', (err) => console.error('pageerror:', err.message));
  await p.goto(`${base}/?play=1&f=${people === 'neutral' ? 'crown' : people}&e=${foe}&d=easy&seed=7`);
  await p.waitForFunction(() => window.game?.hud && window.game.frameNo > 0, null, { timeout: 120000, polling: 100 });
  // `dye`: the Empire's seat wears another seat's colour (a dev server's own palette module, before any soldier is drawn)
  if (dye !== undefined)
    await p.evaluate(async (t) => {
      const pal = await import('/src/pixel/palette.ts');
      pal.TEAM_RAMPS[0].splice(0, 6, ...pal.TEAM_RAMPS[t]);
    }, dye);
  if (scene !== 'shot') await p.addStyleTag({ content: 'body *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}' });
  const at = await p.evaluate(stage, [scene, age, night, people, foe]);
  // a fight is shot once it has closed; a crowd mid-stride; everything else as it stands
  await p.evaluate((s) => {
    const g = window.game;
    g.simulate(s);
    g.speed = 0;
  }, scene === 'fight' ? 4 : 0.6);
  if (night) await p.evaluate(() => ((window.game.time = 360 + 45 + 60), window.game.weather.tick(0)));
  await p.evaluate(([at, k]) => (k && window.game.rig.r.setScale(Number(k)), window.game.rig.jumpTo(at.x, at.z)), [at, scale]);
  await p.waitForTimeout(800);
  const png = await p.screenshot();
  const info = await p.evaluate(() => ({ d: window.game.renderer.density, s: window.game.renderer.scale }));
  await p.close();
  return { png, info };
}

/** Main left, this build right, at 1:1, each cropped to its middle `cw` columns, a label over each. */
async function plate(name, l, r, size, cw, labels = ['main', 'generated (2× density)']) {
  const p = await b.newPage({ viewport: { width: cw * 2, height: size.height } });
  const src = (x) => `data:image/png;base64,${x.png.toString('base64')}`;
  const half = (x, label) =>
    `<div style="position:relative;width:${cw}px;height:${size.height}px;overflow:hidden"><img src="${src(x)}" style="position:absolute;left:${(cw - size.width) / 2}px;top:0;image-rendering:pixelated">` +
    `<span style="position:absolute;left:8px;top:6px;font:600 14px sans-serif;color:#e8dcc0;background:#000a;padding:2px 6px">${label}</span></div>`;
  await p.setContent(`<body style="margin:0;display:flex">${half(l, labels[0])}${half(r, labels[1])}</body>`);
  await p.waitForTimeout(200);
  await p.screenshot({ path: `${out}/${name}.png` });
  await p.close();
  console.log(name, JSON.stringify({ main: l.info, gen: r.info }));
}

const HD = { width: 1920, height: 1080 };
const jobs = [];
// the Empire's look changes by Age; the other peoples' doesn't
const ageless = people !== 'crown';
const baseAges = ageless ? [[0, false], [0, true]] : [[0, false], [0, true], [1, false], [2, false], [3, false], [3, true]];
const townAges = ageless ? [[0, false], [0, true]] : [[1, false], [3, false], [3, true]];
const tag = (age, night) => `${ageless ? '' : `-age${age}`}-${night ? 'night' : 'day'}`;
if (only.includes('base')) for (const [age, night] of baseAges) jobs.push([`base${tag(age, night)}`, 'base', age, night, HD, 960]);
if (only.includes('town')) for (const t of ageless ? ['towna', 'townb', 'townc'] : ['towna', 'townb']) for (const [age, night] of townAges) jobs.push([`${t}${tag(age, night)}`, t, age, night, HD, 960]);
if (only.includes('fight')) jobs.push(['fight', 'fight', ageless ? 0 : 2, false, HD, 1440]);
// (`fightnight`: the same clash under the night grade, where a people must stay as dark as its owner rules)
if (only.includes('fightnight')) jobs.push(['fight-night', 'fight', ageless ? 0 : 2, true, HD, 1440]);
if (only.includes('crowd')) jobs.push(['crowd', 'crowd', ageless ? 0 : 2, false, HD, 960]);
if (only.includes('crowdnight')) jobs.push(['crowd-night', 'crowd', ageless ? 0 : 2, true, HD, 960]);
if (only.includes('shot')) jobs.push(['shot-1280x720', 'shot', 0, false, { width: 1280, height: 720 }, 1280]);
// the team colour test (on --url, a dev server): the people in red against a red foe, and in teal
if (only.includes('teams')) {
  const age = ageless ? 0 : 2,
    nm = { crown: 'Empire', horn: 'Gnash', wild: 'Night Elms', well: 'Council', rime: 'Rimeswarm' },
    [a, b] = [nm[people], nm[foe]];
  const [l, r] = [await shoot(ours, 'fight', age, false, HD, 1), await shoot(ours, 'fight', age, false, HD, 7)];
  await plate('fight-teams', l, r, HD, 1440, [`${a} red vs ${b} red`, `${a} teal vs ${b} red`]);
}
for (const [name, scene, age, night, size, cw] of jobs) {
  const [l, r] = [await shoot(main, scene, age, night, size), await shoot(ours, scene, age, night, size)];
  await plate(name, l, r, size, cw);
}
await b.close();
