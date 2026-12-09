#!/usr/bin/env node
/**
 * Crops for a blind read of who's who in a fight, as a player sees it (round 13's shared format,
 * docs/art/production/director/r13/recognition/measure/README.md): two peoples, blue against red, ten a side with
 * every role (worker, melee, ranged, caster, cavalry, siege, the hero), spawned in loose blobs facing every way and
 * sent at each other on open ground, shot on the real GPU at the game's own zoom with the HUD hidden, a moment after
 * they meet and again in the melee. For each target, a crop centred on the midpoint of its feet and head, other
 * units left in, no mark on it: the crop at 1:1 and the same enlarged 3× (nearest) side by side, under an opaque
 * name. A crop is 160 px, or 1.3 times the target's drawn height with its ground ring (a hero's, or the selection
 * mark's) where that's more, and holds its head, feet and whole ring 8 px clear of its edges (a 4× Dame Isolde,
 * 172 px tall, lost her feet and ring from a 160 px crop); the enlarged panel is capped at 480 px.
 *
 * Writes, in the out dir:
 *  - crops/c0001.png …   the only folder a blind reader is given;
 *  - key.json            crop id → people, role, unit key, team, hour, map, zoom, height on screen, scene;
 *  - crowd.json          every unit of every shot as the screen drew it (its window of rendered pixels about its
 *                        feet, at one sample per art pixel, and its own mask): `rolecheck.mjs --crowd` reads it;
 *  - frames/             the full shots (for plates; never for the reader).
 *
 * Every people × role × hour × map gets a crop, then the rest are drawn at random up to --count; then shuffled.
 * The capture is a function of the seed: each scene is paused the moment it loads and stepped to a fixed frame,
 * every move is fixed sim steps with the page paused, and the draw is from sim state (units in id order, kept or
 * left by where their feet land), so two builds crop the same units at the same moments.
 * `--target crown` centres crops on that people's units only (the crowd around them as ever), dealt evenly over
 * its roles and the hours, and a unit may be cropped once at each moment.
 * A unit mostly hidden is never a target: more than half its drawn pixels covered by a unit drawn in front of it or
 * by an effect (the shot again with it alone left out: where nothing changes, something else is drawn there). The
 * two shots that measure it draw every unit in its facing's first frame: the poses the view's clock had reached
 * differ between runs, and moved who was half hidden.
 * Two strata of unit crops (2026-12-07): `clear`, under a third covered and at most six other units' feet in the crop
 * square; `scrum`, a third to a half covered or more than six in the square. Only the clear crops gate a read; the
 * scrum's are reported beside them. key.json gives each crop its `stratum`, `cover` and `crowd`, and every target's
 * in `measured`; a run given --exclude classes a unit by the stricter of its own and those runs' (scrumUnits).
 *
 *   node tools/audit/recog-crops.mjs out/ --url http://localhost:5201
 *     [--res 1080|1440|2160|WxH] [--zoom 1..5]   the screen, and a zoom other than the game's own (as the wheel sets it)
 *     [--maps vale] [--times day,night] [--pairs crown-horn,horn-crown,…]   the grid of scenes
 *     [--extra winter:night:crown-horn,…]    scenes besides the grid (map:hour:blue-red)
 *     [--count 120] [--seed 1] [--crop 160] [--query '&x=1']   (--query is added to the play URL: a prototype's switch)
 *     [--target crown]                       crops on one people's units only
 *     [--covered 0.5]                        leave out a target with more than this share of it covered (1: keep all)
 *     [--scrum 40]                           (units) scrum crops besides the --count clear ones (default a third of it)
 *     [--exclude a/key.json,b/key.json]      leave out the targets those runs found covered too (the same scenes and
 *                                            seed: a before and an after each covering different units, the two sets
 *                                            weren't paired; with --covered 1, exactly their union is left out, and
 *                                            a unit either classed scrum is scrum in both)
 *     [--kind building]                      buildings instead of units (below)
 *     [--each]                               (buildings) one crop per people × building × hour, not --count
 *     [--laden]                              (units) every worker drawn hauling, its load on and walking (below)
 *     [--extra-unit horn:tankard:siege]      (units, repeatable) one more of that unit in each crowd of that people,
 *                                            behind its line, cropped as that role
 *
 * `--laden` draws every worker in the crowd as a porter is drawn coming home from the works (render/Haulage.ts): its
 * people's haul sheet (pixel/haul.ts: the load, and the Whisp's laden drift) in a walk frame (the frame by its id; a
 * porter is only ever seen walking, and a paused page poses every unit at rest). View only: the page's look of each
 * worker is made from the haul sheet, the sim untouched. A people with no load (the Gnash, the Company: their works
 * send no porters) keeps its plain sheet, walking. key.json says `laden: true`, and on each worker crop whether it
 * carried a load.
 *
 * `--kind building` crops each people's buildings, as the building read needs them (round 13: tell every people's
 * hall, barracks, tower … apart at a glance). Each scene is a match on the seed with both sides' bases filled out:
 * one of everything the people can raise or upgrade to (BUILD_MENU and every `upgradesTo`, the wall a run of three
 * cropped on its middle), each put up by the game's own `startConstruction` and finished as the starting works is,
 * the ley well on the nearest ley stones; the AIs taken out so the base stands still, the Empire in the Castle Age
 * (its buildings change with the Age; mid-game). Not targets: the gold mine and every neutral site (the mine pass),
 * the Colossus (it never stands finished: it rises into the unit) and the spell-made Thicket and Rime Tumour. Every
 * target is shot with the camera on it and every building held in its standing frame (no work frames), its crop
 * the drawn body's box 8 px clear, max(160, 1.3 × its height) a side, beside the same enlarged 2× (≤480 px; 1:1
 * past that). The key gives each crop's people, building key, role class (`BUILDING_ROLE` below), name, team, hour,
 * map, zoom and drawn size. Default scenes: every pair of peoples once (blue and red dealt evenly), by day and at night
 * on the Vale, and the Winterfold at night; `--pairs` and `--extra` as for units. Its frames/ holds one shot per base.
 * The read's sets are the game's own zoom (4× at 1080p) and `--zoom 3`, as the unit studies. `--each` stratifies:
 * one crop for every people × building × hour, its scene drawn by the seed among those where it stood uncovered.
 */
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const base = opt('--url', process.env.CROWN_URL ?? 'http://localhost:5201');
const RES = { 1080: [1920, 1080], 1440: [2560, 1440], 2160: [3840, 2160] };
const resArg = opt('--res', '1080');
const [width, height] = RES[resArg] ?? resArg.split('x').map(Number);
// a zoom other than the game's own, set as the wheel sets it (the rig, 1 to 5)
const zoom = opt('--zoom', opt('--scale', null));
const KIND = opt('--kind', 'unit');
if (KIND !== 'unit' && KIND !== 'building') throw new Error(`--kind is unit or building, not ${KIND}`);
const EACH = args.includes('--each');
if (EACH) args.splice(args.indexOf('--each'), 1);
if (EACH && KIND !== 'building') throw new Error('--each is for --kind building');
const LADEN = args.includes('--laden');
if (LADEN) args.splice(args.indexOf('--laden'), 1);
if (LADEN && KIND !== 'unit') throw new Error('--laden is for --kind unit');
const ROLES7 = ['worker', 'melee', 'ranged', 'caster', 'cavalry', 'siege', 'hero'];
// (units) one more unit in each crowd of that people, cropped as the given role: --extra-unit horn:tankard:siege
const EXTRA_UNITS = [];
for (let v; (v = opt('--extra-unit', null)) !== null; ) {
  const [f, key, role] = v.split(':');
  if (KIND !== 'unit' || !key || !ROLES7.includes(role)) throw new Error(`--extra-unit is people:unitKey:role (${ROLES7.join(', ')}), for --kind unit: not ${v}`);
  EXTRA_UNITS.push({ f, key, role });
}
const PEOPLES = ['crown', 'horn', 'wild', 'well', 'rime', 'coin'];
// (buildings: every two peoples once, each blue in about half its pairings)
const allPairs = PEOPLES.flatMap((a, i) => PEOPLES.slice(i + 1).map((b, j) => ((i + j) % 2 ? `${b}-${a}` : `${a}-${b}`)));
const maps = opt('--maps', 'vale').split(',');
const times = opt('--times', 'day,night').split(',');
const pairs = opt('--pairs', KIND === 'building' ? allPairs.join(',') : 'crown-horn,horn-crown,wild-rime,rime-wild,well-coin,coin-well').split(',');
const extra = opt('--extra', 'winter:night:crown-horn').split(',').filter(Boolean);
const count = Number(opt('--count', '120'));
const seed = Number(opt('--seed', '1'));
const SIZE = Number(opt('--crop', '160'));
// the least room round a target's head, feet and ring, and the enlarged panel's cap and blow-up (a building's crop
// is already 160 to 400 px at the game's zoom: 2×, so the cap still shows a 240 px one whole)
const MARGIN = 8,
  BIG = 480,
  BLOW = KIND === 'building' ? 2 : 3;

/**
 * Every building key in defs.ts, by people, to one role class of the building read's ten (hall, barracks, range,
 * stable, siege, tower, research, supply, gather, special), from what defs.ts has it train or do: what it trains
 * first; a tech building that trains nothing, by the units that `requires` it (the barracks trains the archer, the
 * Archery Range opens it); then its weapon, its research, its supply, its yield. `null`: not a people's building.
 * Judgment calls, written down:
 *  - smith: research for all, though siege `requires` it too: its six upgrades are its work, and siege is trained
 *    at the barracks (or hatched) and needs the keep or workshop as well;
 *  - stables: stable for all; the Empire's opens nothing in defs (its Scout Cavalry come with the Feudal Age), but
 *    the Paladin Order and the Imperious Age need it; the Gnash's trains the Flame Tankard first (a war boar);
 *  - workshop: siege for the Empire (its Siege Workshop trains the Powder Sappers, building-breakers) and the
 *    Rimeswarm (the Maw Pit opens the Cold Maw); special for the Gnash and the Company (a flying scout first) and
 *    the Council (the Golem, a walking factory);
 *  - aviary: special (fliers: no class makes them);
 *  - fortress (the Empire's Castle): range, as it trains the Longbowman first, though it shoots;
 *  - the Council's Cistern (leywell): supply, as it feeds eight and the Council has no farms; it gathers aether
 *    only with a crew. Everyone else's ley well: gather;
 *  - wall: special (no class names a plain wall).
 */
const NEUTRAL_KEYS = ['goldmine', 'leystone', 'crate', 'relic', 'bridge', 'lair', 'village', 'pumphouse', 'watchfire', 'mendinghouse', 'watchstone', 'rocks'];
const ROLE_SHARED = {
  hall: 'hall',
  keep: 'hall',
  castle: 'hall',
  barracks: 'barracks',
  mill: 'range',
  arcane: 'range',
  fortress: 'range',
  stables: 'stable',
  workshop: 'siege',
  tower: 'tower',
  guardtower: 'tower',
  cannontower: 'tower',
  smith: 'research',
  chapel: 'research',
  farm: 'supply',
  mineworks: 'gather',
  leywell: 'gather',
  refinery: 'gather',
  aviary: 'special',
  wall: 'special',
  conduit: 'special',
  wardstone: 'special',
  colossus: 'special',
  wonder: 'special',
  thicket: 'special',
  tumour: 'special',
  ...Object.fromEntries(NEUTRAL_KEYS.map((k) => [k, null])),
};
const BUILDING_ROLE = Object.fromEntries(
  PEOPLES.map((f) => [f, { ...ROLE_SHARED, ...{ horn: { workshop: 'special' }, well: { workshop: 'special', leywell: 'supply' }, coin: { workshop: 'special' } }[f] }]),
);
/** Built for the read but never a target: it never stands finished, or a spell makes it. */
const NOT_SHOWN = ['colossus', 'thicket', 'tumour'];
const query = opt('--query', '');
const target = opt('--target', null);
const COVERED = Number(opt('--covered', '0.5'));
// (units) the strata: clear gates a read; scrum (a third to a half covered, or more than six others' feet in the
// crop) is captured and reported beside it, ungated
const SCRUM_COVER = 1 / 3,
  SCRUM_CROWD = 6;
const SCRUM = Number(opt('--scrum', String(Math.round(count / 3))));
const priors = (opt('--exclude', '') || '')
  .split(',')
  .filter(Boolean)
  .map((f) => JSON.parse(readFileSync(f, 'utf8')));
const exclude = new Set(priors.flatMap((k) => k.coveredUnits ?? []));
// what those runs measured of each target, and which they classed scrum: the stricter of the builds holds in both
const priorScrum = new Set(priors.flatMap((k) => k.scrumUnits ?? []));
const prior = (u, f) => Math.max(-1, ...priors.map((k) => k.measured?.[u]?.[f] ?? -1));
const out = args[0] ?? 'audit/recog';
rmSync(`${out}/crops`, { recursive: true, force: true });
mkdirSync(`${out}/crops`, { recursive: true });
mkdirSync(`${out}/frames`, { recursive: true });

// one seeded stream for layouts and the draw, so a set can be made again
let st = seed >>> 0 || 1;
const rnd = () => {
  st = (st + 0x6d2b79f5) >>> 0;
  let t = st;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const scenes = [];
for (const map of maps) for (const time of times) for (const pair of pairs) scenes.push({ map, time, pair });
for (const e of extra) {
  const [map, time, pair] = e.split(':');
  scenes.push({ map, time, pair });
}

const exe = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const b = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });

// the window of art pixels kept about each unit's feet for crowd.json (x and y from the anchor)
// (render-target texels: at density 2, a generated sheet's own grid, twice our art's: Renderer.density)
const WIN = { x0: -80, y0: -128, w: 160, h: 152 };

// ---- crops and patches, in a blank page of its own (canvas decodes the PNGs) ----
const ana = await b.newPage();
await ana.evaluate(() => {
  const imgs = new Map();
  window.load = async (id, b64) => {
    const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
    const c = new OffscreenCanvas(bm.width, bm.height);
    c.getContext('2d').drawImage(bm, 0, 0);
    imgs.set(id, c);
  };
  window.drop = (id) => imgs.delete(id);
  const png = async (c) => {
    const buf = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(s);
  };
  /** The crop at 1:1 and enlarged `blow`× (nearest; less past `big` px), side by side on a neutral grey, nothing else. */
  window.crop = async (id, x, y, n, big, blow) => {
    // (a crop past `big` itself, a Hivemaw's at 4×, is shown again at 1:1 rather than shrunk)
    const e = Math.min(n * blow, Math.max(big, n)),
      H = Math.max(n, e),
      c = new OffscreenCanvas(n + 16 + e, H),
      g = c.getContext('2d');
    g.fillStyle = '#202020';
    g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(imgs.get(id), x, y, n, n, 0, H - n, n, n);
    g.drawImage(imgs.get(id), x, y, n, n, n + 16, H - e, e, e);
    return png(c);
  };
  /** One sample per art pixel (its centre) over a window about a unit's feet: RGB bytes, base64. */
  window.patch = (id, ox, oy, k, win) => {
    const c = imgs.get(id),
      d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const o = new Uint8Array(win.w * win.h * 3);
    for (let y = 0; y < win.h; y++)
      for (let x = 0; x < win.w; x++) {
        const sx = Math.floor((ox + win.x0 + x + 0.5) * k),
          sy = Math.floor((oy + win.y0 + y + 0.5) * k);
        if (sx < 0 || sy < 0 || sx >= c.width || sy >= c.height) continue;
        const s = (sy * c.width + sx) * 4,
          t = (y * win.w + x) * 3;
        o[t] = d[s];
        o[t + 1] = d[s + 1];
        o[t + 2] = d[s + 2];
      }
    let s = '';
    for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode(...o.subarray(i, i + 0x8000));
    return btoa(s);
  };
  /**
   * The share of a unit's own drawn pixels (its mask about its feet, one sample per art pixel) that shot `a` shows
   * and shot `b`, the same view with the unit left out (a clip from bx, by), doesn't: where the two agree, a unit
   * drawn in front of it or an effect covers it. (A small tolerance: night's grade and the water shimmer by the clock.)
   */
  window.seen = (a, b, bx, by, ox, oy, k, win, mask) => {
    const A = imgs.get(a),
      B = imgs.get(b),
      da = A.getContext('2d').getImageData(0, 0, A.width, A.height).data,
      db = B.getContext('2d').getImageData(0, 0, B.width, B.height).data,
      m = atob(mask);
    let all = 0,
      shown = 0;
    for (let y = 0; y < win.h; y++)
      for (let x = 0; x < win.w; x++) {
        if (m.charCodeAt(y * win.w + x) !== 1) continue;
        const sx = Math.floor((ox + win.x0 + x + 0.5) * k),
          sy = Math.floor((oy + win.y0 + y + 0.5) * k);
        if (sx < bx || sy < by || sx >= bx + B.width || sy >= by + B.height || sx >= A.width || sy >= A.height) continue;
        all++;
        const i = (sy * A.width + sx) * 4,
          j = ((sy - by) * B.width + (sx - bx)) * 4;
        if (Math.abs(da[i] - db[j]) + Math.abs(da[i + 1] - db[j + 1]) + Math.abs(da[i + 2] - db[j + 2]) > 24) shown++;
      }
    return all ? shown / all : 0;
  };
  /** `seen` for a building: its drawn cell (fw × fh, `mask` 1 where drawn) laid on two clips of one place, from
   * (ox, oy) at (sx, sy) screen px a cell pixel. */
  window.seenCell = (a, b, ox, oy, sx, sy, fw, fh, mask) => {
    const A = imgs.get(a),
      B = imgs.get(b),
      da = A.getContext('2d').getImageData(0, 0, A.width, A.height).data,
      db = B.getContext('2d').getImageData(0, 0, B.width, B.height).data,
      m = atob(mask);
    let all = 0,
      shown = 0;
    for (let y = 0; y < fh; y++)
      for (let x = 0; x < fw; x++) {
        if (m.charCodeAt(y * fw + x) !== 1) continue;
        const px = Math.floor(ox + (x + 0.5) * sx),
          py = Math.floor(oy + (y + 0.5) * sy);
        if (px < 0 || py < 0 || px >= A.width || py >= A.height) continue;
        all++;
        const i = (py * A.width + px) * 4;
        if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 24) shown++;
      }
    return all ? shown / all : 0;
  };
});

const candidates = [];
const crowd = [];
// targets left out as mostly covered, and as another run's; (units) each target's cover and crowd, and the scrum's
const coveredUnits = [],
  scrumUnits = [],
  measured = {};
let excluded = 0;
let shotNo = 0;
// (buildings: what each people can raise, and how many of them the scenes cropped)
const roster = {},
  seenKeys = {};

/** A building scene: both bases filled out, then each building shot with the camera on it (`--kind building`). */
async function buildingScene(p, sc, si) {
  const name = `s${String(si + 1).padStart(2, '0')}-${sc.map}-${sc.time}-${sc.pair}`;
  const setup = await p.evaluate(
    async ([sc, zoom, ROLE, NOT_SHOWN]) => {
      const { BUILDINGS, BUILD_MENU, buildingDef } = await import('/src/core/defs.ts');
      const g = game;
      const unmapped = Object.keys(BUILDINGS).filter((k) => !(k in ROLE.crown));
      if (unmapped.length) throw new Error(`BUILDING_ROLE has no class for ${unmapped.join(', ')}`);
      if (zoom) g.rig.setZoom(Number(zoom));
      g.revealMap(true);
      g.view.terrain.paintAll();
      if (sc.time === 'night') {
        g.time = 360 + 45 + 60;
        g.weather.tick(0);
      }
      // a base that stands still: no AI raising or sending anything
      g.ais.length = 0;
      const foe = g.teams().find((t) => t !== 0 && !g.allied(0, t)) ?? 1;
      const roster = {};
      const targets = [];
      for (const team of [0, foe]) {
        const pl = g.players[team],
          f = pl.faction;
        // (the Empire's buildings are drawn by its Age: the Castle Age, mid-game)
        if (f === 'crown') for (const r of ['feudal', 'castleage']) pl.researched.add(r);
        const menu = [...BUILD_MENU[f].basic, ...BUILD_MENU[f].advanced];
        for (let i = 0; i < menu.length; i++) for (const u of buildingDef(f, menu[i]).upgradesTo ?? []) if (!menu.includes(u)) menu.push(u);
        roster[f] = menu.filter((k) => ROLE[f][k]);
        const hall = pl.buildings.find((b) => b.key === 'hall');
        const raise = (k, tx, tz) => {
          const b = g.startConstruction(k, team, tx, tz);
          b.progress = 1;
          b.finish();
          b.hp = b.maxHp;
          return b;
        };
        // free ground a tile clear all round (as the AI keeps a ring free), nobody standing on it, and no building
        // within `GAP` rows north or south in its columns: a tall one drawn in front hid most of a Moonwell. (Not the
        // Rimeswarm's rime rule: its rime spreads under each building as the scene settles.)
        const GAP = 3;
        const fits = (tx, tz, w, h) => {
          const lv = g.map.level[tz * 256 + tx];
          for (let z = tz - 1; z <= tz + h; z++)
            for (let x = tx - 1; x <= tx + w; x++) {
              if (!g.map.landFree(x, z)) return false;
              if (x >= tx && x < tx + w && z >= tz && z < tz + h && (!g.map.buildable(x, z) || g.map.level[z * 256 + x] !== lv)) return false;
            }
          for (let x = tx; x < tx + w; x++)
            for (let z = tz - 1 - GAP; z <= tz + h + GAP; z++) if (z >= 0 && z < 256 && g.map.occupied[z * 256 + x]) return false;
          return !g.entities.some((e) => e.kind === 'unit' && !e.dead && e.pos.x > tx * 2 - 1 && e.pos.x < (tx + w) * 2 + 1 && e.pos.z > tz * 2 - 1 && e.pos.z < (tz + h) * 2 + 1);
        };
        // rings out from the hall, in a fixed order
        const spot = (w, h) => {
          const cx = hall.tx + 2,
            cz = hall.tz + 2;
          for (let r = 4; r < 48; r++)
            for (let dz = -r; dz <= r; dz++)
              for (let dx = -r; dx <= r; dx++) {
                if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
                const tx = cx + dx - (w >> 1),
                  tz = cz + dz - (h >> 1);
                if (fits(tx, tz, w, h)) return [tx, tz];
              }
          return null;
        };
        // (what stands already: the start's hall and works; an AI's site from before it was taken out is a neighbour)
        const have = new Set(pl.buildings.filter((b) => b.built).map((b) => b.key));
        const put = menu.filter((k) => ROLE[f][k] && !NOT_SHOWN.includes(k) && !have.has(k) && k !== 'mineworks');
        // the biggest first, so the seats and the Castle find room
        put.sort((a, b) => buildingDef(f, b).size - buildingDef(f, a).size);
        for (const k of put) {
          if (k === 'leywell') {
            const stones = g.entities
              .filter((e) => e.kind === 'building' && e.key === 'leystone' && !e.dead)
              .sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz) || a.id - b.id)[0];
            if (stones && stones.distTo(hall.cx, hall.cz) < 90) targets.push(raise(k, stones.tx, stones.tz));
            continue;
          }
          const s = buildingDef(f, k).size;
          // (a wall is a run of three, cropped on its middle)
          const at = k === 'wall' ? spot(3, 1) : spot(s, s);
          if (!at) continue;
          if (k === 'wall') {
            raise(k, at[0], at[1]);
            targets.push(raise(k, at[0] + 1, at[1]));
            raise(k, at[0] + 2, at[1]);
          } else targets.push(raise(k, at[0], at[1]));
        }
        for (const b of pl.buildings) if (!b.dead && b.built && ROLE[f][b.key] && b.key !== 'wall' && !targets.includes(b)) targets.push(b);
      }
      // settled: rime and power spread, the Wonder's burst gone
      __reseed(1);
      __held(1, () => g.simulate(20));
      // every building held in its standing frame while __still (no work frames: a mill's sails turned by the page's clock)
      window.__still = true;
      window.__holdAll = () => {
        for (const e of g.entities) {
          const l = e.kind === 'building' && g.view.look(e);
          if (!l || l.model.__held) continue;
          const m = l.model,
            run = m.animate;
          // (squared to the camera as animate does: a farm's sim facing is not for its quad)
          m.animate = (dt, a) => (window.__still ? (m.root.rotation.set(0, 0, 0), m.setStage(l.stage)) : run(dt, a));
          m.__held = true;
        }
      };
      window.__targets = targets.filter((b) => !b.dead && b.built).sort((a, b) => a.id - b.id);
      return { roster, targets: __targets.map((b) => ({ id: b.id, f: b.faction, key: b.key, team: b.team === 0 ? 'blue' : 'red', name: b.name, cx: b.cx, cz: b.cz })) };
    },
    [sc, zoom, BUILDING_ROLE, NOT_SHOWN],
  );
  for (const [f, keys] of Object.entries(setup.roster)) roster[f] = keys;
  const shotTeams = new Set();
  for (const t of setup.targets) {
    if (target && t.f !== target) continue;
    // the camera on it, come to rest, everything posed; then where its drawn body landed
    const geo = await p.evaluate(async (id) => {
      const g = game,
        b = __targets.find((x) => x.id === id);
      g.rig.jumpTo(b.cx, b.cz);
      await __rest(__holdAll);
      const body = g.view.look(b)?.model.body;
      if (!body) return null;
      body.updateWorldMatrix(true, false);
      const r = g.renderer,
        k = r.scale;
      const at = (x, y) => {
        const v = g.camera.position.clone().set(x, y, 0).applyMatrix4(body.matrixWorld).project(g.camera);
        return [(v.x * 0.5 + 0.5) * r.rtW * k, (-v.y * 0.5 + 0.5) * r.rtH * k];
      };
      // the quad's top-left and bottom-right on the screen, and the cell it shows
      const [ax, ay] = at(-0.5, 0.5),
        [bx, by] = at(0.5, -0.5);
      const tex = body.material.map,
        img = tex.image;
      const cols = Math.round(1 / tex.repeat.x),
        rows = Math.round(1 / tex.repeat.y),
        fw = img.width / cols,
        fh = img.height / rows,
        col = Math.round(tex.offset.x * cols),
        row = rows - 1 - Math.round(tex.offset.y * rows);
      const d = img.getContext('2d', { willReadFrequently: true }).getImageData(col * fw, row * fh, fw, fh).data;
      const m = new Uint8Array(fw * fh);
      let x0 = 1e9,
        y0 = 1e9,
        x1 = -1,
        y1 = -1;
      for (let y = 0; y < fh; y++)
        for (let x = 0; x < fw; x++)
          if (d[(y * fw + x) * 4 + 3] > 128) {
            m[y * fw + x] = 1;
            (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y));
          }
      let mask = '';
      for (let i = 0; i < m.length; i += 0x8000) mask += String.fromCharCode(...m.subarray(i, i + 0x8000));
      const sx = (bx - ax) / fw,
        sy = (by - ay) / fh;
      const X = [ax + x0 * sx, ax + (x1 + 1) * sx].sort((a, b) => a - b),
        Y = [ay + y0 * sy, ay + (y1 + 1) * sy].sort((a, b) => a - b);
      return { scale: k, ox: ax, oy: ay, sx, sy, fw, fh, mask: btoa(mask), box: [X[0], Y[0], X[1], Y[1]] };
    }, t.id);
    if (!geo) {
      console.log(`  not drawn: ${t.team} ${t.f} ${t.key} #${t.id}`);
      continue;
    }
    const [bx0, by0, bx1, by1] = geo.box;
    const h = by1 - by0,
      w = bx1 - bx0;
    if (!shotTeams.has(t.team) && t.key === 'hall') {
      shotTeams.add(t.team);
      writeFileSync(`${out}/frames/${name}-${t.team}.png`, await p.screenshot());
    }
    // the whole of it on the screen, or no crop
    if (bx0 < MARGIN || by0 < MARGIN || bx1 > width - MARGIN || by1 > height - MARGIN) {
      console.log(`  off the screen: ${t.team} ${t.f} ${t.key} #${t.id}, ${geo.box.map(Math.round)}`);
      continue;
    }
    const cover = `${si}/${t.id}/1`;
    if (exclude.has(cover)) {
      excluded++;
      continue;
    }
    const n = Math.max(SIZE, Math.ceil(1.3 * h), Math.ceil(w) + 2 * MARGIN, Math.ceil(h) + 2 * MARGIN);
    const hold = (c, lo, hi) => Math.min(Math.floor(lo) - MARGIN, Math.max(Math.ceil(hi) + MARGIN - n, c));
    const x = Math.min(width - n, Math.max(0, hold(Math.round((bx0 + bx1) / 2 - n / 2), bx0, bx1))),
      y = Math.min(height - n, Math.max(0, hold(Math.round((by0 + by1) / 2 - n / 2), by0, by1)));
    const clip = { x, y, width: n, height: n };
    const id = `b${shotNo++}`;
    await ana.evaluate(([id, b64]) => load(id, b64), [id, (await p.screenshot({ clip })).toString('base64')]);
    if (COVERED < 1) {
      // the same place again without it (its root folded away: body, shadow and glow)
      const without = (hide) =>
        p.evaluate(
          ([id, hide]) => {
            game.view.look(__targets.find((x) => x.id === id)).model.root.scale.setScalar(hide ? 0 : 1);
            return __redraw();
          },
          [t.id, hide],
        );
      await without(true);
      await ana.evaluate(([b64]) => load('without', b64), [(await p.screenshot({ clip })).toString('base64')]);
      await without(false);
      const shown = await ana.evaluate(([id, g]) => seenCell(id, 'without', g.ox, g.oy, g.sx, g.sy, g.fw, g.fh, g.mask), [id, { ...geo, ox: geo.ox - x, oy: geo.oy - y }]);
      if (1 - shown > COVERED) {
        console.log(`  left out: ${t.team} ${t.f} ${t.key} #${t.id}, ${Math.round(shown * 100)}% shown`);
        coveredUnits.push(cover);
        await ana.evaluate((id) => drop(id), id);
        continue;
      }
    }
    const png = await ana.evaluate(([s, n, big, blow]) => crop(s, 0, 0, n, big, blow), [id, n, BIG, BLOW]);
    await ana.evaluate((id) => drop(id), id);
    candidates.push({ png: Buffer.from(png, 'base64'), x, y, n, scene: name, si, map: sc.map, time: sc.time, pair: sc.pair, moment: 1, scale: geo.scale, unitId: t.id, people: t.f, role: BUILDING_ROLE[t.f][t.key], unit: t.key, name: t.name, team: t.team, heightPx: Math.round(h), widthPx: Math.round(w) });
    (seenKeys[t.f] ??= new Set()).add(t.key);
  }
  console.log(`${name}: ${setup.targets.length} buildings`);
}

for (const [si, sc] of scenes.entries()) {
  const [blue, red] = sc.pair.split('-');
  const p = await b.newPage({ viewport: { width, height } });
  p.on('pageerror', (err) => console.error('pageerror:', err.message));
  await p.routeWebSocket(/./, () => {});
  await p.goto(`${base}/?play=1&f=${blue}&e=${red}&d=easy&seed=7&map=${sc.map}${query}`);
  // paused the moment it's up, then stepped to a fixed frame: the frame loop runs the sim in real time until then,
  // and how far it got was the page's load time (two runs on one seed cropped different units)
  await p.waitForFunction(() => window.game?.hud && (game.setPaused(true), true), null, { timeout: 120000, polling: 'raf' });
  const START = 240;
  const late = await p.evaluate(
    ([n, seed]) => {
      const g = game;
      if (g.frameNo > n) return g.frameNo;
      while (g.frameNo < n) g.step();
      // the view's own randomness (where sparks, dust and blood land) seeded afresh before each run of steps, whose
      // effects are let off in the steps: an effect over a unit is part of what covers it, and the frames drawn
      // between draw from it too
      let st = 1;
      window.__reseed = (k) => (st = (seed + k * 7919) >>> 0 || 1);
      __reseed(0);
      // and every frame from here drawn by the capture, on a clock of its own: set for a run of steps (a firelight
      // let off at most every 120 ms drew from the stream or didn't), a frame's worth on in each frame drawn. Left to
      // the page's loop and clock, effects, shake and hit flashes moved by however long a screenshot took, and one
      // unit's cover measured 0.20 in one run and 0.12 in the next
      g.stop();
      // the leaves, birds and critters made afresh in the first seeded step: their timers had run on the page's frames
      // before the pause, and a leaf let off in one run's first step and not the other's moved every draw after it
      const amb = g.view.fx.ambience;
      for (const list of Object.values(amb ?? {})) if (Array.isArray(list)) for (const sp of list) sp.m?.removeFromParent();
      g.view.fx.ambience = null;
      let T = 1e7;
      performance.now = () => T;
      window.__held = (k, run) => {
        T = 1e7 + k * 1e5;
        run();
      };
      const shown = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      // frames until the camera comes to rest (`each` before every one), then on the screen
      window.__rest = (each) => {
        let last = '',
          still = 0,
          n = 0;
        for (;;) {
          each?.();
          T += 1000 / 60;
          g.frame(1 / 60);
          const at = `${g.camera.cx.toFixed(4)},${g.camera.cz.toFixed(4)}`;
          still = at === last ? still + 1 : 0;
          last = at;
          if ((still >= 6 && n >= 8) || ++n > 600) break;
        }
        return shown();
      };
      // one frame drawn again as it stands (the clock held), and on the screen
      window.__redraw = () => (g.frame(0), shown());
      const loose = Math.random;
      Math.random = () => {
        st = (st + 0x6d2b79f5) >>> 0;
        let t = st;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      // the audio kept off the stream: it draws by the audio clock (a call kept to its gap), which ran on through
      // every screenshot, and the effects after it drew different numbers in each run
      const snd = g.view.sound;
      for (const k of Object.getOwnPropertyNames(Object.getPrototypeOf(snd))) {
        const f = snd[k];
        if (k === 'constructor' || typeof f !== 'function') continue;
        snd[k] = (...a) => {
          const seeded = Math.random;
          Math.random = loose;
          try {
            return f.apply(snd, a);
          } finally {
            Math.random = seeded;
          }
        };
      }
      return 0;
    },
    [START, seed * 1000 + si],
  );
  if (late) throw new Error(`${sc.pair}: the game ran ${late} frames before it was paused (START is ${START})`);
  // the HUD hidden, its overlay canvas (field bars) and the minimap with it
  await p.addStyleTag({ content: 'body *{visibility:hidden !important} #app > canvas:first-child{visibility:visible !important}' });
  if (KIND === 'building') {
    await buildingScene(p, sc, si);
    await p.close();
    continue;
  }
  // the layout drawn here, from the seeded stream: positions and headings for twenty
  const lay = Array.from({ length: 20 }, () => ({ dx: (rnd() * 2 - 1) * 2.2, dz: (rnd() * 2 - 1) * 2.6, h: (rnd() * 2 - 1) * Math.PI }));
  const scale = await p.evaluate(
    async ([sc, lay, zoom, laden, extraUnits]) => {
      const { HERO } = await import('/src/pixel/artcheck.ts');
      const g = game;
      if (zoom) g.rig.setZoom(Number(zoom));
      g.revealMap(true);
      // (the ground painted whole: the painter's frames, as many as the page's load left, drew from the view's stream)
      g.view.terrain.paintAll();
      if (sc.time === 'night') {
        g.time = 360 + 45 + 60;
        g.weather.tick(0);
      }
      // open ground near the hall (as crowd.mjs picks it)
      const hall = g.players[g.localTeam].buildings[0];
      const FW = 30,
        FH = 20;
      let best = null;
      for (let tz = hall.tz - 50; tz < hall.tz + 50; tz += 2)
        for (let tx = hall.tx - 50; tx < hall.tx + 50; tx += 2) {
          let bad = 0;
          for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) if (!g.map.landFree(tx + x, tz + z)) bad++;
          const s = bad * 10 + Math.hypot(tx - hall.tx, tz - hall.tz) * 0.05;
          if (!best || s < best.s) best = { tx, tz, s };
        }
      const cx = (best.tx + FW / 2) * 2,
        cz = (best.tz + FH / 2) * 2;
      const foe = g.teams().find((t) => t !== 0 && !g.allied(0, t)) ?? 1;
      const KINDS = (f) => ['worker', 'melee', 'melee', 'melee', 'ranged', 'ranged', 'caster', 'cavalry', 'siege', HERO[f]];
      window.__crowd = [];
      // (--laden) a crowd worker's look made from its haul sheet as the view makes it, and posed walking
      window.__hauls = new Set();
      window.__laden = laden;
      if (laden) {
        const looks = g.view.looks,
          art = g.view.art,
          make = looks.make.bind(looks),
          plain = art.unit.bind(art);
        let worker = null;
        looks.make = (e) => {
          worker = e.key === 'worker' && __crowd.some((c) => c.u === e) ? e : null;
          try {
            return make(e);
          } finally {
            worker = null;
          }
        };
        art.unit = (k, f, team, variant) => {
          if (!worker) return plain(k, f, team, variant);
          let m;
          try {
            m = plain(k, f, team, 'haul');
            __hauls.add(worker.id);
          } catch {
            // (no load for its people: pixel/haul.ts has none, and there's no haul sheet)
            m = plain(k, f, team, variant);
          }
          const s = m.sprite,
            run = m.animate,
            sets = s.sheet.spec.frames,
            w = sets.findIndex((x) => x.action === 'walk'),
            col = sets.slice(0, w).reduce((n, x) => n + x.n, 0) + (worker.id % sets[w].n);
          m.animate = (dt, a) => {
            run(dt, a);
            if (!(a.dead > 0) && a.attack < 0 && a.work < 0) s.col = col;
          };
          return m;
        };
      }
      // (seeded before the spawns: each unit's animation phase is drawn from the view's stream as it's made, and the
      // page's own timers had drawn from it a different number of times in each run)
      __reseed(1);
      [
        [0, g.players[0].faction, -1],
        [foe, g.players[foe].faction, 1],
      ].forEach(([team, f, side], si) =>
        KINDS(f).forEach((k, i) => {
          const L = lay[si * 10 + i];
          // (the siege stands back, at its range)
          const x = cx + side * (k === 'siege' ? 6.5 : 3.2) + L.dx,
            z = cz + L.dz;
          __crowd.push({ u: g.spawnUnit(k, team, f, x, z, L.h), f, team, side, kind: k });
        }),
      );
      // (--extra-unit) spawned after both sides, so no one else's id moves: two paces behind the siege, a fixed offset
      for (const [team, side] of [[0, -1], [foe, 1]]) {
        const f = g.players[team].faction;
        extraUnits.filter((e) => e.f === f).forEach((e, j) => __crowd.push({ u: g.spawnUnit(e.key, team, f, cx + side * 8.5, cz + 2 * j, 0), f, team, side, kind: e.key, role: e.role }));
      }
      __held(1, () => g.simulate(0.1));
      for (const c of __crowd) {
        const tx = cx - c.side * 3,
          tz = c.u.pos.z;
        c.u.command(c.kind === 'worker' ? { type: 'move', x: cx + c.side * 1.5, z: tz } : { type: 'attackMove', x: tx, z: tz });
      }
      window.__mid = { x: cx, z: cz };
      window.__foe = foe;
      // the view's unit batch through a filter: one unit left out, and (__still) every unit of the fight in its
      // facing's first frame, unflashed
      const sp = g.view.sprites,
        build = sp.build.bind(sp);
      window.__hide = null;
      window.__still = false;
      sp.build = (cam) => {
        const all = sp.list;
        sp.list = all.filter((s) => s.root !== __hide);
        const roots = __still ? new Set(__crowd.map((c) => g.view.look(c.u)?.model.root)) : null,
          held = roots ? sp.list.filter((s) => roots.has(s.root)).map((s) => [s, s.col, s.flash]) : [];
        for (const [s] of held) (s.col = 0), (s.flash = 0);
        build(cam);
        for (const [s, col, flash] of held) (s.col = col), (s.flash = flash);
        sp.list = all;
      };
      // screen px a render-target texel (the art's texel at density 2, not our 1× pixel: positions were twice off)
      return g.renderer.scale / g.renderer.density;
    },
    [sc, lay, zoom, LADEN, EXTRA_UNITS],
  );
  for (const [mi, dt] of [0.9, 1.6].entries()) {
    const units = await p.evaluate(async ([dt, win, mi]) => {
      const g = game;
      // (stepped while paused: the frame loop adds no steps of its own)
      __reseed(2 + mi);
      __held(2 + mi, () => g.simulate(dt));
      const live = __crowd.filter((c) => !c.u.dead).sort((a, b) => a.u.id - b.u.id);
      const mx = live.reduce((s, c) => s + c.u.pos.x, 0) / live.length,
        mz = live.reduce((s, c) => s + c.u.pos.z, 0) / live.length;
      g.rig.jumpTo(mx, mz);
      // frames for the view to pose everyone and the camera to come to rest, the sim held still
      await __rest();
      const { ROLE } = await import('/src/pixel/artcheck.ts');
      const r = g.renderer,
        k = r.scale / r.density,
        v = g.camera.position.clone();
      return live.map((c) => {
        const s = g.view.look(c.u)?.model.sprite;
        if (!s) return null;
        const sh = s.sheet,
          d = sh.canvas.getContext('2d', { willReadFrequently: true }).getImageData(s.col * sh.fw, s.row * sh.fh, sh.fw, sh.fh).data;
        // feet-to-head from the facing's first frame, not the one the view's clock has reached (a stride or a
        // swing moved the crop's centre between two runs of one seed)
        const d0 = sh.canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, s.row * sh.fh, sh.fw, sh.fh).data;
        let y0 = 1e9,
          y1 = -1,
          x0 = 1e9,
          x1 = -1;
        for (let y = 0; y < sh.fh; y++)
          for (let x = 0; x < sh.fw; x++)
            if (d0[(y * sh.fw + x) * 4 + 3] > 128) (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y)), (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x));
        // the ground ring about its feet, in art px (render/HeroRings.ts `put`, render/Looks.ts's selection mark): a
        // hero's grown four clear of the selection line, either with its ink
        const hero = !!c.u.def.hero,
          rx = (s.baseW + 8) / 2 + (hero ? 5 : 1),
          ry = 6 + (hero ? 5 : 1);
        const p = s.root.getWorldPosition(v.clone());
        v.set(p.x + s.dx, p.y + s.dy, p.z).project(g.camera);
        // the anchor in art pixels on the render target, put on its grid as the cell's origin lands
        const ax = Math.round((v.x * 0.5 + 0.5) * r.rtW - sh.ax) + sh.ax,
          ay = Math.round((-v.y * 0.5 + 0.5) * r.rtH - sh.ay) + sh.ay;
        // and the ground ring's centre (the selection mark's and a hero's sit at the root, not the sprite's anchor)
        v.set(p.x + 0.1, p.y - 0.05, p.z).project(g.camera);
        const gx = (v.x * 0.5 + 0.5) * r.rtW,
          gy = (-v.y * 0.5 + 0.5) * r.rtH;
        // its own pixels in the window about its feet (1 where the cell is drawn)
        const m = new Uint8Array(win.w * win.h);
        for (let y = 0; y < win.h; y++)
          for (let x = 0; x < win.w; x++) {
            const cx = sh.ax + win.x0 + x,
              cy = sh.ay + win.y0 + y;
            if (cx >= 0 && cy >= 0 && cx < sh.fw && cy < sh.fh && d[(cy * sh.fw + cx) * 4 + 3] > 128) m[y * win.w + x] = 1;
          }
        let mask = '';
        for (let i = 0; i < m.length; i += 0x8000) mask += String.fromCharCode(...m.subarray(i, i + 0x8000));
        // and in the facing's first frame, as the cover is measured
        const m0 = new Uint8Array(win.w * win.h);
        for (let y = 0; y < win.h; y++)
          for (let x = 0; x < win.w; x++) {
            const cx = sh.ax + win.x0 + x,
              cy = sh.ay + win.y0 + y;
            if (cx >= 0 && cy >= 0 && cx < sh.fw && cy < sh.fh && d0[(cy * sh.fw + cx) * 4 + 3] > 128) m0[y * win.w + x] = 1;
          }
        let mask0 = '';
        for (let i = 0; i < m0.length; i += 0x8000) mask0 += String.fromCharCode(...m0.subarray(i, i + 0x8000));
        return {
          id: c.u.id,
          f: c.f,
          team: c.team === 0 ? 'blue' : 'red',
          k: c.kind,
          role: c.role ?? ROLE[c.kind] ?? 'other',
          // (--laden: whether it was drawn with a load)
          ...(__laden && c.kind === 'worker' && { laden: __hauls.has(c.u.id) }),
          ax,
          ay,
          // the feet on screen (sim state: where the unit stands), and feet-to-head, the cell's drawn rows
          feetX: ax * k,
          feetY: ay * k,
          top: (ay - sh.ay + y0) * k,
          bottom: (ay - sh.ay + y1 + 1) * k,
          cx: ax * k,
          // what the crop must hold: the body's box and the ring's, on the screen
          box: [Math.min(ax - sh.ax + x0, gx - rx) * k, Math.min(ay - sh.ay + y0, gy - ry) * k, Math.max(ax - sh.ax + x1 + 1, gx + rx) * k, Math.max(ay - sh.ay + y1 + 1, gy + ry) * k],
          mask: btoa(mask),
          mask0: btoa(mask0),
        };
      });
    }, [dt, WIN, mi]);
    const name = `s${String(si + 1).padStart(2, '0')}-${sc.map}-${sc.time}-${sc.pair}-m${mi + 1}`;
    const buf = await p.screenshot();
    writeFileSync(`${out}/frames/${name}.png`, buf);
    const id = `f${shotNo++}`;
    await ana.evaluate(([id, b64]) => load(id, b64), [id, buf.toString('base64')]);
    // the measure's own shot of everyone held in a first frame
    const redraw = (hideId, still) =>
      p.evaluate(
        ([uid, still]) => {
          window.__hide = uid === null ? null : (game.view.look(__crowd.find((c) => c.u.id === uid).u)?.model.root ?? null);
          window.__still = still;
          return __redraw();
        },
        [hideId, still],
      );
    if (COVERED < 1) {
      await redraw(null, true);
      await ana.evaluate(([b64]) => load('held', b64), [(await p.screenshot()).toString('base64')]);
    }
    for (const u of units.filter(Boolean)) {
      const rgb = await ana.evaluate(([id, ox, oy, k, win]) => patch(id, ox, oy, k, win), [id, u.ax, u.ay, scale, WIN]);
      const { mask, mask0, ...rest } = u;
      crowd.push({ scene: name, map: sc.map, time: sc.time, pair: sc.pair, moment: mi + 1, scale, ...rest, mask, rgb });
      // kept or left by where its feet land (a head a few pixels taller mustn't change who's drawn), then centred
      // on feet and head, held on the screen
      if (u.feetX < SIZE / 2 || u.feetX > width - SIZE / 2 || u.feetY < SIZE * 0.75 || u.feetY > height - SIZE / 4) continue;
      if (!ROLES7.includes(u.role) || (target && u.f !== target)) continue;
      // (a unit at a moment, as two runs of the same scenes name it)
      const cover = `${si}/${u.id}/${mi + 1}`;
      if (exclude.has(cover)) {
        excluded++;
        continue;
      }
      // (no measure with --covered 1: the cover is --exclude's runs', or unknown)
      let covered = null;
      if (COVERED < 1) {
        // the scene again without it, clipped to its window (two frames drawn, the sim and the effects held still)
        const clip = { x: Math.max(0, Math.floor((u.ax + WIN.x0) * scale)), y: Math.max(0, Math.floor((u.ay + WIN.y0) * scale)) };
        clip.width = Math.min(width, Math.ceil((u.ax + WIN.x0 + WIN.w) * scale)) - clip.x;
        clip.height = Math.min(height, Math.ceil((u.ay + WIN.y0 + WIN.h) * scale)) - clip.y;
        await redraw(u.id, true);
        const without = await p.screenshot({ clip });
        await ana.evaluate(([b64]) => load('without', b64), [without.toString('base64')]);
        const shown = await ana.evaluate(([bx, by, ox, oy, k, win, mask]) => seen('held', 'without', bx, by, ox, oy, k, win, mask), [clip.x, clip.y, u.ax, u.ay, scale, WIN, mask0]);
        covered = Math.round((1 - shown) * 1000) / 1000;
        if (1 - shown > COVERED) {
          console.log(`  left out: ${u.team} ${u.k} #${u.id} at ${Math.round(u.feetX)},${Math.round(u.feetY)}, ${Math.round(shown * 100)}% shown`);
          coveredUnits.push(cover);
          measured[cover] = { cover: covered };
          continue;
        }
      }
      const [bx0, by0, bx1, by1] = u.box,
        n = Math.max(SIZE, Math.ceil(1.3 * (by1 - by0)), Math.ceil(bx1 - bx0) + 2 * MARGIN, Math.ceil(by1 - by0) + 2 * MARGIN);
      // centred on the body, then moved as little as holds the box with its margin, then held on the screen
      const hold = (c, lo, hi) => Math.min(Math.floor(lo) - MARGIN, Math.max(Math.ceil(hi) + MARGIN - n, c));
      const x = Math.min(width - n, Math.max(0, hold(Math.round(u.cx) - n / 2, bx0, bx1))),
        y = Math.min(height - n, Math.max(0, hold(Math.round((u.top + u.bottom) / 2) - n / 2, by0, by1)));
      // how many other units stand in the crop (their feet in its square)
      const crowded = units.filter((o) => o && o.id !== u.id && o.feetX >= x && o.feetX < x + n && o.feetY >= y && o.feetY < y + n).length;
      measured[cover] = { cover: covered, crowd: crowded };
      // the stricter of this build's and --exclude's
      const cv = Math.max(covered ?? -1, prior(cover, 'cover')),
        cr = Math.max(crowded, prior(cover, 'crowd'));
      const stratum = priorScrum.has(cover) || cv >= SCRUM_COVER || cr > SCRUM_CROWD ? 'scrum' : 'clear';
      if (stratum === 'scrum') scrumUnits.push(cover);
      candidates.push({ shot: id, x, y, n, scene: name, si, map: sc.map, time: sc.time, pair: sc.pair, moment: mi + 1, scale, unitId: u.id, people: u.f, role: u.role, unit: u.k, team: u.team, heightPx: Math.round(u.bottom - u.top), laden: u.laden, stratum, cover: cv < 0 ? null : cv, crowd: cr });
    }
    // (every unit drawn again, as it stands, before the next moment's shot)
    await p.evaluate(() => ((window.__hide = null), (window.__still = false)));
    console.log(`${name}: ${units.filter(Boolean).length} units, scale ${scale}`);
  }
  await p.close();
  // (the shots stay loaded in the measure's page for the crops below)
}

// ---- the draw: one of every people × role × hour × map, then at random to the count, one crop per unit at most ----
// (in sim order, scene, moment and unit id, before the seeded shuffle)
candidates.sort((a, b) => a.si - b.si || a.moment - b.moment || a.unitId - b.unitId);
const pool = shuffle(candidates);
const picked = [],
  used = new Set();
const unitKey = (c) => (target ? `${c.si}/${c.unitId}/${c.moment}` : `${c.si}/${c.unitId}`);
const groupsOf = (pool) => {
  const groups = new Map();
  for (const c of pool) {
    const g = `${c.people}/${c.role}/${c.time}/${c.map}`;
    if (!groups.has(g)) groups.set(g, c);
  }
  return groups;
};
/** (units) `n` crops from a stratum's pool: one of every people × role × hour × map it has (past `n` only if `all`),
 * then the rest at random. */
const draw = (pool, n, all) => {
  const got = [];
  for (const c of groupsOf(pool).values()) if ((all || got.length < n) && !used.has(unitKey(c))) got.push(c), used.add(unitKey(c));
  // (one people's crops dealt round each role and hour in turn: drawn at random, a target's melee and ranged, five
  // a side, took most of the count and its hero a handful)
  const deal = target ? [...Map.groupBy(pool, (c) => `${c.role}/${c.time}`).values()] : [pool];
  for (let more = true; more && got.length < n; ) {
    more = false;
    for (const g of deal) {
      const c = g.find((c) => !used.has(unitKey(c)));
      if (!c || got.length >= n) continue;
      got.push(c);
      used.add(unitKey(c));
      more = true;
      if (!target) break;
    }
  }
  return got;
};
const groups = groupsOf(pool.filter((c) => c.stratum !== 'scrum'));
// the clear crops first, the count of them; then the scrum's, of units not cropped already
if (KIND === 'unit') for (const s of ['clear', 'scrum']) picked.push(...draw(pool.filter((c) => c.stratum === s), s === 'clear' ? count : SCRUM, s === 'clear'));
if (EACH)
  // one of each people × building × hour, from a scene the seed picks among those it stood uncovered in
  for (const g of Map.groupBy(pool, (c) => `${c.people}/${c.unit}/${c.time}`).values()) picked.push(g[Math.floor(rnd() * g.length)]);
else if (KIND === 'building') {
  // every people's every building in turn, in a seeded order, each turn at the hour and map it was shown at least
  const shownAt = new Map(),
    at = (c) => shownAt.get(`${c.people}/${c.unit}/${c.time}/${c.map}`) ?? 0;
  const turns = [...Map.groupBy(pool, (c) => `${c.people}/${c.unit}`).values()];
  for (let more = true; more && picked.length < count; ) {
    more = false;
    for (const g of turns) {
      const free = g.filter((c) => !used.has(unitKey(c)));
      if (!free.length || picked.length >= count) continue;
      const c = free.reduce((a, b) => (at(b) < at(a) ? b : a));
      picked.push(c);
      used.add(unitKey(c));
      shownAt.set(`${c.people}/${c.unit}/${c.time}/${c.map}`, at(c) + 1);
      more = true;
    }
  }
}
shuffle(picked);
const key = { made: new Date().toISOString(), kind: KIND, each: EACH, ...(LADEN && { laden: true }), url: base, query, target, res: `${width}x${height}`, zoom: zoom ? Number(zoom) : 'default', scale: candidates[0]?.scale, crop: SIZE, seed, scenes: scenes.length, candidates: candidates.length, covered: coveredUnits.length, coveredBar: COVERED, coveredUnits, excluded, items: {} };
if (KIND === 'unit') {
  // (only the clear crops gate a read; the scrum's are reported beside them)
  const by = (s, a) => a.filter((c) => c.stratum === s).length;
  Object.assign(key, { strata: { scrumCover: SCRUM_COVER, scrumCrowd: SCRUM_CROWD, scrum: SCRUM, candidates: { clear: by('clear', candidates), scrum: by('scrum', candidates) }, crops: { clear: by('clear', picked), scrum: by('scrum', picked) } }, scrumUnits, measured });
}
if (KIND === 'building')
  // what each people can raise (with its class), and which of those the scenes gave a crop to
  key.peoples = Object.fromEntries(
    Object.entries(roster).map(([f, keys]) => [f, { inDefs: keys.length, cropped: seenKeys[f]?.size ?? 0, notCropped: keys.filter((k) => !seenKeys[f]?.has(k)), roles: Object.fromEntries(keys.map((k) => [k, BUILDING_ROLE[f][k]])) }]),
  );
for (const [i, c] of picked.entries()) {
  const id = `c${String(i + 1).padStart(4, '0')}`;
  const png = c.png ?? (await ana.evaluate(([s, x, y, n, big, blow]) => crop(s, x, y, n, big, blow), [c.shot, c.x, c.y, c.n, BIG, BLOW]));
  writeFileSync(`${out}/crops/${id}.png`, Buffer.from(png, 'base64'));
  key.items[id] =
    KIND === 'building'
      ? { buildingId: c.unitId, people: c.people, building: c.unit, role: c.role, name: c.name, team: c.team, time: c.time, map: c.map, zoom: c.scale, heightPx: c.heightPx, widthPx: c.widthPx, scene: c.scene, pair: c.pair, crop: c.n, at: [c.x + c.n / 2, c.y + c.n / 2] }
      : { unitId: c.unitId, moment: c.moment, people: c.people, role: c.role, unit: c.unit, team: c.team, time: c.time, map: c.map, scale: c.scale, heightPx: c.heightPx, scene: c.scene, pair: c.pair, crop: c.n, at: [c.x + c.n / 2, c.y + c.n / 2], stratum: c.stratum, cover: c.cover, crowd: c.crowd, ...(c.laden !== undefined && { laden: c.laden }) };
}
await b.close();
writeFileSync(`${out}/key.json`, JSON.stringify(key, null, 1));
if (KIND === 'unit') writeFileSync(`${out}/crowd.json`, JSON.stringify({ win: WIN, units: crowd }));
const missing = [];
if (KIND === 'building')
  for (const [f, p] of Object.entries(key.peoples)) {
    if (target && f !== target) continue;
    for (const k of Object.keys(p.roles))
      for (const t of times) if (!NOT_SHOWN.includes(k) && !picked.some((c) => c.people === f && c.unit === k && c.time === t)) missing.push(`${f} ${k} ${t}`);
  }
if (KIND === 'unit')
  for (const f of new Set(scenes.flatMap((s) => s.pair.split('-')).filter((f) => !target || f === target)))
    for (const role of ROLES7)
      for (const s of new Set(scenes.map((s) => `${s.time}/${s.map}`))) {
        const [time, map] = s.split('/');
        if (!scenes.some((x) => x.time === time && x.map === map && x.pair.split('-').includes(f))) continue;
        if (!groups.has(`${f}/${role}/${time}/${map}`)) missing.push(`${f} ${role} ${time} ${map}`);
      }
console.log(`${coveredUnits.length} of ${candidates.length + coveredUnits.length + excluded} candidates left out as more than ${COVERED * 100}% covered, ${excluded} more as covered in --exclude's runs`);
if (KIND === 'unit') console.log(`strata: ${key.strata.candidates.clear} clear and ${key.strata.candidates.scrum} scrum candidates; crops ${key.strata.crops.clear} clear (of --count ${count}), ${key.strata.crops.scrum} scrum (of --scrum ${SCRUM})`);
if (KIND === 'building')
  for (const [f, p] of Object.entries(key.peoples))
    console.log(`  ${f}: ${p.cropped} of its ${p.inDefs} buildings cropped; crops by hour: ${times.map((t) => `${t} ${picked.filter((c) => c.people === f && c.time === t).length}`).join(', ')}`);
if (LADEN)
  console.log(`laden: ${[...Map.groupBy(crowd.filter((u) => u.laden !== undefined), (u) => u.f)].map(([f, us]) => `${f} ${us.some((u) => u.laden) ? 'with its load' : 'no load (its plain sheet)'}`).join(', ')}`);
console.log(`${picked.length} crops in ${out}/crops, key in ${out}/key.json${KIND === 'unit' ? `, ${crowd.length} units in ${out}/crowd.json` : ''}${missing.length ? `; no crop for: ${missing.join(', ')}` : ''}`);
